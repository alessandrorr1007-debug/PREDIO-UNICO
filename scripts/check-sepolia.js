import { readFile } from "node:fs/promises";
import { loadEnvFile } from "node:process";
import { FetchRequest, formatEther, getAddress, isAddress, JsonRpcProvider } from "ethers";
import { output, validateSettings } from "./deployment-checks.js";

try {
  loadEnvFile(new URL("../.env", import.meta.url));
} catch (error) {
  if (error.code !== "ENOENT") throw new Error("No se pudo cargar la configuración local.");
}

const chainId = 11155111n;
const fallback = "https://ethereum-sepolia-rpc.publicnode.com";

async function checkRpc(label, endpoint, allowedHost) {
  if (!endpoint) {
    console.log(`${label}: pendiente de configuración.`);
    return null;
  }
  let provider;
  try {
    const uri = new URL(endpoint);
    if (uri.protocol !== "https:" || uri.hostname !== allowedHost || uri.username || uri.password) {
      throw new Error("Endpoint inválido.");
    }
    const request = new FetchRequest(uri.href);
    request.timeout = 10000;
    provider = new JsonRpcProvider(request);
    if (BigInt(await provider.send("eth_chainId", [])) !== chainId) {
      throw new Error("Cadena incorrecta.");
    }
    const [latest, fees] = await Promise.all([provider.getBlock("latest"), provider.getFeeData()]);
    if (!latest || latest.baseFeePerGas === null || fees.maxFeePerGas === null
      || Math.abs(Date.now() / 1000 - latest.timestamp) > 600) {
      throw new Error("Respuesta de cabecera o tarifa no vigente.");
    }
    console.log(`${label}: Sepolia ${chainId}, bloque ${latest.number} ${latest.hash}, tarifa máxima orientativa ${fees.maxFeePerGas} wei/gas.`);
    const accounts = {
      initializer: process.env.SEPOLIA_INITIALIZER_ADDRESS,
      admin: process.env.SEPOLIA_ADMIN_ADDRESS,
      attestationSigner: process.env.SEPOLIA_ATTESTATION_SIGNER_ADDRESS,
      acceptanceSigner: process.env.SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS,
      validator: process.env.SEPOLIA_VALIDATOR_ADDRESS,
      seller: process.env.SEPOLIA_SELLER_ADDRESS,
      buyer: process.env.SEPOLIA_BUYER_ADDRESS,
    };
    const valid = Object.entries(accounts).filter(([, address]) => isAddress(address));
    if (valid.length === Object.keys(accounts).length) {
      try {
        validateSettings({ ...accounts, adminDelay: Number(process.env.SEPOLIA_ADMIN_DELAY ?? 3600),
          metadataBaseURI: process.env.SEPOLIA_METADATA_BASE_URI });
        const addresses = valid.map(([, address]) => getAddress(address));
        if (new Set(addresses).size !== addresses.length || addresses.includes("0x0000000000000000000000000000000000000000")) {
          throw new Error("Roles no separados.");
        }
        console.log("Direcciones y metadatos de Sepolia pasan la validación sintáctica. Control de billeteras pendiente.");
      } catch {
        console.log("La separación de roles o la configuración pública de metadatos y demora requiere revisión.");
      }
    } else {
      console.log("Faltan direcciones públicas válidas para comprobar todos los roles.");
    }
    const manifest = await readFile(new URL("localhost.json", output), "utf8").then(JSON.parse).catch(() => null);
    const gas = manifest && [manifest.contracts.PredioNFT.gasUsed, manifest.contracts.PredioMarketplace.gasUsed,
      manifest.binding.gasUsed].reduce((total, used) => total + BigInt(used), 0n);
    const feeBudget = gas && (gas * 120n + 99n) / 100n * fees.maxFeePerGas;
    if (feeBudget) {
      console.log(`Presupuesto orientativo despliegue y enlace: ${formatEther(feeBudget)} ETH de prueba, con un 20 % adicional de gas sobre recibos locales.`);
    }
    for (const role of ["initializer", "admin", "validator", "seller", "buyer"]) {
      const address = accounts[role];
      if (!isAddress(address)) continue;
      const balance = await provider.getBalance(address);
      console.log(`${role} ${getAddress(address)}: ${formatEther(balance)} ETH de prueba.`);
      if (role === "initializer" && feeBudget) console.log(`Saldo orientativo del inicializador: ${balance >= feeBudget ? "suficiente" : "insuficiente"}.`);
    }
    return latest;
  } catch {
    console.log(`${label}: comprobación incompleta por endpoint, cadena, respuesta o conectividad.`);
    return null;
  } finally {
    provider?.destroy();
  }
}

const results = await Promise.all([
  checkRpc("Alchemy", process.env.SEPOLIA_RPC_URL, "eth-sepolia.g.alchemy.com"),
  checkRpc("PublicNode", process.env.SEPOLIA_RPC_FALLBACK_URL || fallback, "ethereum-sepolia-rpc.publicnode.com"),
]);
if (!results.some(Boolean)) process.exitCode = 1;
