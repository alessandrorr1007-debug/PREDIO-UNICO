// Read-only. No account is connected to a provider, even when every check passes.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { execFileSync } from "node:child_process";
import { getAddress, formatEther, toQuantity, ZeroAddress } from "ethers";
import { verifiedArtifacts } from "./verify-build.mjs";
import { vault } from "../../backend/sepolia-signers.js";
import { planFor } from "../sepolia-pair.js";
import { chainId, rpc, maximum, origin, fingerprint, feeLimit } from "../sepolia-plan.js";

const read = path => readFileSync(path, "utf8");
const previous = JSON.parse(read("deployments/sepolia.json"));
const pending = [];
let stage = "perfiles privados";
async function main() {
  const profile = ".env.sepolia-v2";
  execFileSync("git", ["check-ignore", "--", profile], { stdio: "ignore" });
  const env = parseEnv(read(".env"));
  const v2 = parseEnv(read(profile));
  assert(!existsSync("deployments/sepolia-v2.json") && !existsSync("storage/private/sepolia-v2/deployment.lock"));
  const settings = {
    initializer: getAddress(v2.SEPOLIA_INITIALIZER_ADDRESS),
    admin: getAddress(env.SEPOLIA_ADMIN_ADDRESS),
    attestationSigner: getAddress(v2.SEPOLIA_ATTESTATION_SIGNER_ADDRESS),
    acceptanceSigner: getAddress(v2.SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS),
    adminDelay: 3600, metadataBaseURI: origin + "/metadata/",
  };
  const roles = ["VALIDATOR", "SELLER", "BUYER"].map(role => getAddress(env["SEPOLIA_" + role + "_ADDRESS"]));
  const addresses = [settings.initializer, settings.admin, settings.attestationSigner, settings.acceptanceSigner, ...roles];
  assert.equal(new Set(addresses).size, 7);
  assert(!addresses.includes(ZeroAddress));
  if (v2.SEPOLIA_SIGNER_SOURCE !== "backend-dpapi") {
    assert.equal(settings.attestationSigner, getAddress(env.SEPOLIA_ATTESTATION_SIGNER_ADDRESS));
    assert.equal(settings.acceptanceSigner, getAddress(env.SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS));
  }
  if (!existsSync(vault)) pending.push("Configura los dos firmantes protegidos con npm run sepolia:protect.");
  else try {
    execFileSync(process.execPath, ["scripts/sepolia/keys.mjs", "--require-v2"], { stdio: "ignore" });
  } catch { pending.push("Verifica las claves técnicas con npm run sepolia:keys."); }
  stage = "red Sepolia y génesis";
  const hosts = new Set();
  const readers = [env.SEPOLIA_RPC_URL, env.SEPOLIA_RPC_FALLBACK_URL].map(url => {
    const endpoint = new URL(url);
    assert(endpoint.protocol === "https:" && /sepolia/i.test(endpoint.hostname) && !/mainnet/i.test(endpoint.hostname));
    hosts.add(endpoint.hostname);
    return rpc(url);
  });
  assert.equal(hosts.size, 2);
  const both = (method, ...args) => Promise.all(readers.map(query => query(method, args)));
  async function same(method, ...args) {
    const [a,b] = await both(method, ...args);
    assert.equal(a,b);
    return a;
  }
  assert.equal(Number(await same("eth_chainId")), chainId);
  for (const block of await both("eth_getBlockByNumber","0x0",false)) assert.equal(block.hash, previous.genesisHash);
  const height = Math.min(...(await both("eth_blockNumber")).map(Number));
  const tag = toQuantity(height);
  const [a,b] = await both("eth_getBlockByNumber",tag,false);
  assert.equal(a.hash,b.hash);
  assert(Math.abs(Number(a.timestamp) - Date.now()/1000) < 300);
  stage = "cuenta de despliegue y direcciones previstas";
  const from = settings.initializer;
  const nonce = Number(await same("eth_getTransactionCount",from,tag));
  assert.equal(Number(await same("eth_getTransactionCount",from,"pending")),nonce);
  assert.equal(await same("eth_getCode",from,tag),"0x");
  const balance = BigInt(await same("eth_getBalance",from,tag));
  const plan = planFor(settings,verifiedArtifacts,nonce,previous.genesisHash);
  for (const item of Object.values(plan.contracts)) {
    assert(!addresses.includes(item.address));
    assert(!Object.values(previous.contracts).some(old => old.address === item.address));
    assert.equal(await same("eth_getCode",item.address,tag),"0x");
    assert.equal(Number(await same("eth_getTransactionCount",item.address,tag)),0);
  }
  if (balance < maximum) pending.push("Fondos insuficientes para cubrir el límite de gas del plan.");
  if ((await both("eth_gasPrice")).some(value => BigInt(value) > feeLimit)) pending.push("Tarifa superior al límite.");
  for (const block of await both("eth_getBlockByNumber",tag,false)) assert.equal(block.hash,a.hash);
  console.log(JSON.stringify({
    chainId, height, nonce, from, balance:formatEther(balance), maxSepoliaETH:formatEther(maximum),
    admin:settings.admin, metadata:settings.metadataBaseURI,
    predicted:Object.fromEntries(Object.entries(plan.contracts).map(([k,v])=>[k,v.address])),
    fingerprint:fingerprint(plan), pending,
  },null,2));
  if (pending.length) process.exitCode = 2;
}
main().catch(() => {
  console.error("Verificación incompleta en la etapa de " + stage);
  process.exitCode = 1;
});
