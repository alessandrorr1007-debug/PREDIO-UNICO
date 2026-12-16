import { parseEnv } from "node:util";
import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Wallet, getAddress, ZeroAddress } from "ethers";

const pairs = [
  ["SEPOLIA_INITIALIZER_ADDRESS", "SEPOLIA_DEPLOYER_PRIVATE_KEY"],
  ["SEPOLIA_ATTESTATION_SIGNER_ADDRESS", "APPROVAL_SIGNER_PRIVATE_KEY"],
  ["SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS", "ACCEPTANCE_SIGNER_PRIVATE_KEY"]
];
const roles = ["ADMIN","VALIDATOR","SELLER","BUYER"].map(role => "SEPOLIA_"+role+"_ADDRESS");

export function generate(source) {
  const lines = source.split("\n");
  for (const [address, key] of pairs) {
    const account = Wallet.createRandom();
    for (const [name, value] of [[address,account.address],[key,account.privateKey]]) {
      const indexes = lines.flatMap((line,i) => line.trim().replace(/^export\s+/,"").split("=")[0].trim() === name ? [i] : []);
      if (indexes.length !== 1 || lines[indexes[0]].trim() !== name+"=") {
        throw new Error("Campos ocupados, duplicados o ausentes");
      }
      lines[indexes[0]] = name+"="+value+(lines[indexes[0]].endsWith("\r")?"\r":"");
    }
  }
  return lines.join("\n");
}

export function issues(env) {
  const errors = [];
  const seen = new Set();
  for (const [name,key] of [...pairs,...roles.map(role=>[role])]) {
    try {
      const address = getAddress(env[name]);
      if (address === ZeroAddress || seen.has(address)) throw new Error();
      seen.add(address);
      if (key && new Wallet(env[key]).address !== address) throw new Error();
    } catch { errors.push(key ? name+" / "+key : name); }
  }
  if (!/^https:\/\/eth-sepolia\.g\.alchemy\.com\/v2\/[\w-]+$/.test(env.SEPOLIA_RPC_URL)) errors.push("SEPOLIA_RPC_URL");
  if (env.SEPOLIA_RPC_FALLBACK_URL !== "https://ethereum-sepolia-rpc.publicnode.com") errors.push("SEPOLIA_RPC_FALLBACK_URL");
  if (!env.ETHERSCAN_API_KEY?.trim()) errors.push("ETHERSCAN_API_KEY");
  if (env.SEPOLIA_ADMIN_DELAY !== "3600") errors.push("SEPOLIA_ADMIN_DELAY");
  try {
    const {origin,hostname,protocol} = new URL(env.PUBLIC_BASE_URL);
    if (protocol !== "https:" || !hostname.includes(".") || /(^|\.)(example|local|localhost|test|invalid|trycloudflare\.com|lhr\.life|example\.com)$|^\d+\.\d+\.\d+\.\d+$/i.test(hostname)
      || origin !== env.PUBLIC_BASE_URL || ![origin+"/metadata/",origin+"/api/v1/metadata/"].includes(env.SEPOLIA_METADATA_BASE_URI)) throw new Error();
  } catch { errors.push("PUBLIC_BASE_URL / SEPOLIA_METADATA_BASE_URI"); }
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const cwd = fileURLToPath(new URL("../",import.meta.url));
    const file = new URL("../.env",import.meta.url);
    const tmp = new URL("../.env.sepolia-tmp",import.meta.url);
    const git = (...args)=>execFileSync("git",args,{cwd,encoding:"utf8",stdio:["ignore","pipe","ignore"]});
    if (git("ls-files","--",".env",".env.sepolia-tmp") ||
        git("check-ignore","--",".env",".env.sepolia-tmp").trim().split("\n").length!==2) throw new Error();
    const original = readFileSync(file,"utf8");
    if (process.argv[2] === "--generar" && process.argv.length===3) {
      const next = generate(original);
      writeFileSync(tmp,next,{flag:"wx",mode:0o600});
      if (readFileSync(file,"utf8") !== original) throw new Error();
      renameSync(tmp,file);
      console.log("Tres pares de prueba guardados en .env. Conserva una copia privada y segura.");
    } else {
      const profile = new URL("../.env.sepolia",import.meta.url);
      const env = parseEnv(original);
      if (existsSync(profile)) {
        if (git("ls-files","--",".env.sepolia") || !git("check-ignore","--",".env.sepolia").trim()) throw new Error();
        Object.assign(env,parseEnv(readFileSync(profile,"utf8")));
        if (env.APP_CHAIN_ID !== "11155111") throw new Error();
      }
      const missing = issues(env);
      console.log("Git excluye los perfiles revisados. Solo se revisó la configuración local.");
      if (missing.length) {
        console.log("Pendiente o incorrecto",missing.join(", "));
        process.exitCode=1;
      } else console.log("Formato correcto. Faltan comprobar servicios, dominio, permisos y saldos.");
    }
  } catch {
    console.error("Operación detenida. Revisa la exclusión de Git, la plantilla y los campos de firma. No sobrescribas claves existentes.");
    process.exitCode=1;
  }
}
