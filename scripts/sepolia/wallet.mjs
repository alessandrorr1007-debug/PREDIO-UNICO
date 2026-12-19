// Run explicitly against the local Sepolia server. No Ethereum signing or writes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { getAddress, keccak256, Interface, formatEther } from "ethers";
import mysql from "mysql2/promise";
import { databaseOptions } from "../../backend/db.js";

const origin = process.argv.includes("--preview") ? "http://127.0.0.1:13009" : "http://127.0.0.1:13007";
const checkDevelopment = process.argv.includes("--check-hardhat");
const local = "http://127.0.0.1:3000";
const v2 = !process.argv.includes("--v1");
const manifest = JSON.parse(readFileSync(v2 ? "deployments/sepolia-v2.json" : "deployments/sepolia.json", "utf8"));
const rpc = new URL(parseEnv(readFileSync(".env", "utf8")).SEPOLIA_RPC_URL);
assert(rpc.protocol === "https:" && !rpc.hostname.includes("mainnet"), "Revisa el RPC de Sepolia.");
async function read(method, params = []) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(rpc, {
      method: "POST", headers: { "Content-Type": "application/json" },
      redirect: "error", signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    if (response.status === 429 && attempt < 3) {
      await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
      continue;
    }
    assert(response.ok, `RPC HTTP ${response.status}`);
    const reply = await response.json();
    assert(reply.result != null, method);
    return reply.result;
  }
}

async function contractRead(name, method, args, block) {
  const abi = new Interface(JSON.parse(readFileSync("deployments/abi/" + name + ".json", "utf8")));
  const data = abi.encodeFunctionData(method, args);
  const output = await read("eth_call", [{ to: manifest.contracts[name].address, data }, block]);
  return abi.decodeFunctionResult(method, output)[0];
}

async function api(host, path, cookie = "", body) {
  return fetch(host + "/api/v1/" + path, {
    redirect: "error", method: body ? "POST" : "GET",
    headers: { Cookie: cookie, Origin: host, "X-Predio-Request": "1", "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
}

async function checkHistory() {
  const env = parseEnv(readFileSync(v2 ? ".env.sepolia-v2" : ".env.sepolia", "utf8"));
  assert.equal(env.DB_NAME, v2 ? "predio_unico_sepolia_v2" : "predio_unico_sepolia");
  assert.equal(env.DB_HOST, "127.0.0.1");
  const db = await mysql.createConnection(databaseOptions(env));
  try {
    const [[state]] = await db.query(`SELECT s.height,s.block_hash,s.fresh,
      (SELECT MIN(height) FROM chain_blocks) AS start,
      (SELECT MAX(height) FROM chain_blocks) AS end_height,
      (SELECT COUNT(*) FROM chain_blocks) AS total,
      (SELECT COUNT(*) FROM chain_blocks b JOIN chain_blocks a ON b.height=a.height+1
       WHERE b.parent_hash<>a.hash) AS gaps,
      (SELECT COUNT(*) FROM chain_events WHERE chain_id<>11155111) AS foreign_events
      FROM chain_state s WHERE s.id=1`);
    assert.equal(state.start, manifest.contracts.PredioNFT.blockNumber);
    assert.equal(state.total, state.height - state.start + 1);
    assert.equal(state.end_height, state.height);
    assert.equal(state.gaps, 0);
    assert.equal(state.foreign_events, 0);
    assert.equal(state.fresh, 1);
    const head = await read("eth_getBlockByNumber", ["0x" + state.height.toString(16), false]);
    assert.equal(head.hash, state.block_hash);
    const [[tip]] = await db.execute("SELECT hash FROM chain_blocks WHERE height=?", [state.height]);
    assert.equal(tip.hash, head.hash);
    console.log("Historial continuo", state.start, state.height, state.total);
  } finally {
    await db.end();
  }
}

async function check() {
  assert.equal(Number(await read("eth_chainId")), 11155111);
  assert.equal((await read("eth_getBlockByNumber", ["0x0", false])).hash, manifest.genesisHash);
  if (checkDevelopment) assert.equal((await (await api(local, "chain/config")).json()).chainId, 31337);
  const config = await (await api(origin, "chain/config")).json();
  assert.equal(config.chainId, 11155111);
  const health = await (await api(origin, "health")).json();
  assert.equal(health.database, "ok");
  assert.equal(health.stale, false);
  await checkHistory();
  for (const [name, field] of [["PredioNFT", "nft"], ["PredioMarketplace", "market"]]) {
    const record = manifest.contracts[name];
    assert.equal(getAddress(config[field]), record.address);
    assert.equal(keccak256(await read("eth_getCode", [record.address, "latest"])), record.runtimeHash);
    const receipt = await read("eth_getTransactionReceipt", [record.hash]);
    assert.equal(receipt.blockHash, record.blockHash);
    assert.equal(receipt.status, "0x1");
  }
  assert.equal((await api(origin, "chain/wallet")).status, 401);
  const { TEST_EMAIL: email, TEST_PASSWORD: password } = process.env;
  assert(email && password, "Se requieren TEST_EMAIL y TEST_PASSWORD de una cuenta vinculada.");
  const response = await api(origin, "auth/login", "", { email, password });
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie").split(";")[0];
  try {
    assert(cookie.startsWith(v2 ? "predio_sepolia_v2_session=" : "predio_sepolia_session="));
    if (checkDevelopment) assert.equal((await api(local, "me", cookie)).status, 401);
    const account = await response.json();
    const info = await (await api(origin, "chain/wallet", cookie)).json();
    assert.equal(info.chainId, 11155111);
    assert.equal(info.address, account.wallet);
    assert.equal(info.bindingHash, manifest.binding.hash);
    const block = "0x" + info.height.toString(16);
    const balance = await read("eth_getBalance", [info.address, block]);
    assert.equal(BigInt(balance).toString(), info.balanceWei);
    for (const [name, field] of [["PredioNFT", "nftAdmin"], ["PredioMarketplace", "marketAdmin"]]) {
      const admin = await contractRead(name, "defaultAdmin", [], block);
      assert.equal(info[field], admin === getAddress(account.wallet));
    }
    assert.equal(info.validator, await contractRead("PredioNFT", "validatorStatus", [account.wallet], block));
    const access = {
      admin: { "admin/users": 200, "admin/sync": 200, "listings/mine": 403 },
      validator: { "admin/users": 403, "review/queue": info.validator ? 200 : 403, "requests/mine": 403 },
      seller: { "admin/users": 403, "listings/mine": 200, "requests/mine": 200, agreements: 200 },
      buyer: { "admin/users": 403, "listings/mine": 403, "requests/mine": 200, agreements: 200 },
    };
    for (const [path, status] of Object.entries(access[account.role])) {
      const result = await api(origin, path, cookie);
      assert.equal(result.status, status, path);
      if (path === "review/queue" && status === 403) {
        assert.equal((await result.json()).error.code, "REVIEW_UNAVAILABLE");
      }
    }
    console.log("Sepolia OK", account.role, "bloque", info.height, formatEther(balance), "SepoliaETH");
  } finally {
    await api(origin, "auth/logout", cookie, {});
  }
}

check().catch(error => {
  // Never print full RPC failures, headers, session cookies or request bodies.
  console.error("Verificación fallida", error.code ?? error.name, error.stack?.match(/wallet\.mjs:\d+:\d+/)?.[0]);
  process.exitCode = 1;
});
