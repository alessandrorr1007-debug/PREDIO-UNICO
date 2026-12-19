// T-025. No signer is connected to a provider. Only public chain data is printed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { Contract, FetchRequest, JsonRpcProvider, Wallet, formatEther, getAddress, keccak256 } from "ethers";
import mysql from "mysql2/promise";
import { databaseOptions } from "../../backend/db.js";
import { protectedProfile } from "../../backend/sepolia-signers.js";

const read = file => readFileSync(file, "utf8");
const v2 = process.argv.includes("--v2");
const manifest = JSON.parse(read(v2 ? "deployments/sepolia-v2.json" : "deployments/sepolia.json"));

function keyStatus(key, expected) {
  if (!key) return "absent";
  try { return new Wallet(key).address === expected ? "match" : "mismatch"; }
  catch { return "invalid"; }
}

async function inspect(url, blockTag, wallets, changes) {
  const endpoint = new URL(url);
  assert.equal(endpoint.protocol, "https:");
  assert(endpoint.hostname.includes("sepolia") && !endpoint.hostname.includes("mainnet"));
  const request = new FetchRequest(url);
  request.timeout = 15000;
  const p = new JsonRpcProvider(request, 11155111, { staticNetwork: true, batchMaxCount: 5 });
  try {
    assert.equal(Number(await p.send("eth_chainId", [])), 11155111);
    const block = await p.getBlock(blockTag);
    assert.equal(block.number, blockTag);
    assert.equal((await p.getBlock(0)).hash, manifest.genesisHash);
    const at = { blockTag };
    const contracts = {};
    const result = { blockTag, hash: block.hash, time: block.date.toISOString() };
    for (const [name, record] of Object.entries(manifest.contracts)) {
      const abi = JSON.parse(read("deployments/abi/" + name + ".json"));
      const c = contracts[name] = new Contract(record.address, abi, p);
      const [code, admin, pending, delay, pendingDelay] = await Promise.all([
        p.getCode(record.address, blockTag), c.defaultAdmin(at), c.pendingDefaultAdmin(at),
        c.defaultAdminDelay(at), c.pendingDefaultAdminDelay(at),
      ]);
      assert.equal(keccak256(code), record.runtimeHash);
      const role = await c.DEFAULT_ADMIN_ROLE(at);
      assert(await c.hasRole(role, admin, at));
      result[name] = { admin, adminCode: (await p.getCode(admin, blockTag)) !== "0x",
        pending: pending.map(String), delay: Number(delay),
        pendingDelay: pendingDelay.map(String), requestedAdmin: await c.hasRole(role, wallets.admin, at) };
    }
    const { PredioNFT: nft, PredioMarketplace: market } = contracts;
    assert.equal(await nft.marketplace(at), market.target);
    assert.equal(await market.nft(at), nft.target);
    result.approval = await nft.attestationSigner(at);
    result.acceptance = await market.acceptanceSigner(at);
    result.duration = Number(await market.defaultDuration(at));
    result.changes = [];
    for (const { tx_hash, height, log_index, payload } of changes) {
      const receipt = await p.getTransactionReceipt(tx_hash);
      assert.equal(receipt.status, 1);
      assert.equal(receipt.blockNumber, height);
      assert.equal(receipt.blockHash, (await p.getBlock(height)).hash);
      const log = receipt.logs.find(item => item.index === log_index);
      assert.equal(log.address, nft.target);
      const event = nft.interface.parseLog(log);
      assert.equal(event.name, "ValidatorChanged");
      const { account, active, epoch } = event.args;
      assert.equal(account, getAddress(payload.account));
      assert.equal(active, payload.active);
      assert.equal(String(epoch), String(payload.epoch));
      const status = await nft.validatorStatus(account, at);
      result.changes.push({ tx_hash, height, log_index, account, active, epoch: String(epoch),
        currentActive: status[0], currentEpoch: String(status[1]) });
    }
    const deposits = 50000000000000000n + 75000000000000000n;
    result.wallets = {};
    for (const [role, address] of Object.entries(wallets)) {
      const [balance, validator, tokens, credit] = await Promise.all([
        p.getBalance(address, blockTag), nft.validatorStatus(address, at),
        nft.balanceOf(address, at), market.claimableWei(address, at),
      ]);
      result.wallets[role] = { address, balance: formatEther(balance), validator: validator[0],
        epoch: String(validator[1]), tokens: String(tokens), claimableWei: String(credit) };
      if (role === "buyer") result.depositShortfallExcludingGas = formatEther(balance < deposits ? deposits - balance : 0n);
    }
    assert.equal((await p.getBlock(blockTag)).hash, block.hash);
    return result;
  } finally { p.destroy(); }
}

async function main() {
  const env = parseEnv(read(".env"));
  const profile = v2 ? protectedProfile(parseEnv(read(".env.sepolia-v2"))) : parseEnv(read(".env.sepolia"));
  assert.equal(profile.APP_CHAIN_ID, "11155111");
  assert.equal(profile.DB_NAME, v2 ? "predio_unico_sepolia_v2" : "predio_unico_sepolia");
  assert.equal(profile.DB_HOST, "127.0.0.1");
  const db = await mysql.createConnection(databaseOptions(profile));
  try {
    const [[state]] = await db.query("SELECT height,block_hash,fresh,updated_at>UTC_TIMESTAMP(6)-INTERVAL 30 SECOND recent FROM chain_state WHERE id=1");
    assert(state.fresh && state.recent, "stale");
    const [rows] = await db.query(`SELECT COALESCE(c.profile,u.role) AS role,u.wallet
      FROM users u LEFT JOIN commercial_profiles c ON c.user_id=u.id
      WHERE u.active=1 AND u.wallet IS NOT NULL`);
    const wallets = {};
    for (const role of ["admin","validator","seller","buyer"]) {
      const address = getAddress(env["SEPOLIA_" + role.toUpperCase() + "_ADDRESS"]);
      assert(rows.some(r => r.role === role && getAddress(r.wallet) === address));
      wallets[role] = address;
    }
    assert.equal(new Set(Object.values(wallets)).size, 4);
    const [changes] = await db.execute(`SELECT tx_hash, height, log_index, payload
      FROM chain_events WHERE chain_id=11155111 AND address=? AND kind='ValidatorChanged'
      AND height<=? ORDER BY height,log_index`, [manifest.contracts.PredioNFT.address.toLowerCase(), state.height]);
    const a = await inspect(env.SEPOLIA_RPC_URL, state.height, wallets, changes);
    assert.equal(a.hash, state.block_hash);
    assert.equal(a.approval, manifest.settings.attestationSigner);
    assert.equal(a.acceptance, manifest.settings.acceptanceSigner);
    assert.notEqual(new URL(env.SEPOLIA_RPC_URL).hostname, new URL(env.SEPOLIA_RPC_FALLBACK_URL).hostname);
    assert.deepEqual(await inspect(env.SEPOLIA_RPC_FALLBACK_URL, state.height, wallets, changes), a);
    const keys = {};
    for (const [name, cfg] of Object.entries({ local: env, integration: profile })) {
      keys[name] = {
        approval: keyStatus(cfg.APPROVAL_SIGNER_PRIVATE_KEY, a.approval),
        acceptance: keyStatus(cfg.ACCEPTANCE_SIGNER_PRIVATE_KEY, a.acceptance),
        deployerVsInitializer: keyStatus(cfg.SEPOLIA_DEPLOYER_PRIVATE_KEY, manifest.settings.initializer),
        deployerVsNftAdmin: keyStatus(cfg.SEPOLIA_DEPLOYER_PRIVATE_KEY, a.PredioNFT.admin),
        deployerVsMarketAdmin: keyStatus(cfg.SEPOLIA_DEPLOYER_PRIVATE_KEY, a.PredioMarketplace.admin),
      };
    }
    if (v2) {
      assert.equal(keys.integration.approval, "match");
      assert.equal(keys.integration.acceptance, "match");
    }
    console.log(JSON.stringify({ ...a, keys }, null, 2));
  } finally { await db.end(); }
}

main().catch(error => {
  console.error("Auditoría incompleta", error.code || error.name, error.stack?.match(/authorities\.mjs:\d+:\d+/)?.[0]);
  process.exitCode = 1;
});
