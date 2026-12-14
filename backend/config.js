import { resolve } from "node:path";

export function configuration(env = process.env) {
  const chainId = Number(env.APP_CHAIN_ID || 31337);
  if (![31337, 11155111].includes(chainId)) throw new Error("Cadena no admitida.");
  const origin = new URL(env.PUBLIC_BASE_URL || "http://127.0.0.1:3000").origin;
  if (!origin.startsWith("https:") && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) {
    throw new Error("Se requiere un origen HTTPS o loopback.");
  }
  if (!env.PROPERTY_HMAC_SECRET || Buffer.byteLength(env.PROPERTY_HMAC_SECRET) < 32) {
    throw new Error("Falta configurar un secreto HMAC de al menos 32 bytes.");
  }
  return {
    chainId, origin, propertySecret: env.PROPERTY_HMAC_SECRET,
    storage: resolve(env.PRIVATE_STORAGE_DIR || "storage/private"),
    manifest: resolve(env.CHAIN_MANIFEST || (chainId === 31337 ? "deployments/localhost.json" : "deployments/sepolia.json")),
    rpc: chainId === 31337 ? (env.LOCAL_RPC_URL || "http://127.0.0.1:8545") : env.SEPOLIA_RPC_URL,
    fallback: chainId === 11155111 ? env.SEPOLIA_RPC_FALLBACK_URL : undefined,
    approvalKey: env.APPROVAL_SIGNER_PRIVATE_KEY, acceptanceKey: env.ACCEPTANCE_SIGNER_PRIVATE_KEY,
  };
}
