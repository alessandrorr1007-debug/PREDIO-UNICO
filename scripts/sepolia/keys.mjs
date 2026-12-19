// Offline comparison. Never log errors from ethers or raw configuration values.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { Wallet, getAddress } from "ethers";
import { protectedProfile } from "../../backend/sepolia-signers.js";

function profile(path) {
  return existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {};
}
function address(value) {
  if (!value) return "ausente";
  try { return getAddress(value); } catch { return "inválida"; }
}
function derived(key) {
  if (!key) return "ausente";
  try { return new Wallet(key).address; } catch { return "inválida"; }
}
function compare(actual, expected) {
  return actual.startsWith("0x") && expected.startsWith("0x") && actual === expected;
}
function settings(path, chain) {
  if (!path || !existsSync(path)) return {};
  const data = JSON.parse(readFileSync(path, "utf8"));
  return data.chainId === chain ? data.settings : {};
}

try {
  const dev = profile(".env");
  const active = profile(".env.sepolia");
  const candidate = protectedProfile(profile(".env.sepolia-v2"));
  const local = settings(dev.CHAIN_MANIFEST, 31337);
  const live = settings(active.CHAIN_MANIFEST || "deployments/sepolia.json", 11155111);
  const rows = [
    ["Aprobación", "APPROVAL_SIGNER_PRIVATE_KEY", "ATTESTATION_SIGNER", "attestationSigner"],
    ["Aceptación", "ACCEPTANCE_SIGNER_PRIVATE_KEY", "ACCEPTANCE_SIGNER", "acceptanceSigner"],
    ["Despliegue", "SEPOLIA_DEPLOYER_PRIVATE_KEY", "INITIALIZER", "initializer"],
  ];
  const selected = [];
  for (const [role, key, name, field] of rows) {
    const target = address(dev["SEPOLIA_" + name + "_ADDRESS"]);
    const development = derived(dev[key]);
    const current = derived(active[key]);
    const next = derived(candidate[key] || (field === "initializer" ? dev[key] : undefined));
    const expected = address(candidate["SEPOLIA_" + name + "_ADDRESS"] || target);
    const hardhat = address(local[field]);
    const deployed = address(live[field]);
    console.log("\n" + role + " · " + key);
    console.log("Dirección indicada en .env      ", target);
    console.log("Dirección de la clave de .env   ", development);
    console.log("Manifiesto Hardhat              ", hardhat, compare(development, hardhat) ? "✓ coincide con .env" : "");
    console.log("Manifiesto Sepolia actual       ", deployed);
    console.log("Clave de .env.sepolia           ", current, compare(current, deployed) ? "✓ coincide con el contrato" : "");
    console.log("Dirección prevista para V2      ", expected);
    console.log("Clave disponible para V2        ", next, compare(next, expected) ? "✓ coincide" : "pendiente");
    selected.push(compare(next, expected) && next !== hardhat ? next : null);
  }
  const roles = ["ADMIN", "VALIDATOR", "SELLER", "BUYER"].map(name => address(dev["SEPOLIA_" + name + "_ADDRESS"]));
  const all = [...selected, ...roles];
  const ok = all.every(a => a?.startsWith("0x") && !/^0x0{40}$/.test(a)) && new Set(all).size === 7;
  console.log(ok ? "\nV2: siete direcciones distintas y claves técnicas verificadas." :
    "\nV2 pendiente. Revisa las direcciones, las claves y la separación de Hardhat.");
  if (!ok && process.argv.includes("--require-v2")) process.exitCode = 1;
} catch {
  console.error("No se pudieron verificar los perfiles y manifiestos locales.");
  process.exitCode = 1;
}
