import { loadEnvFile } from "node:process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createApp } from "./app.js";
import { configuration } from "./config.js";
import { createChain } from "./chain/sync.js";
import { makePool } from "./db.js";

let pool;
let chain;
try {
  if (process.argv.includes("--sepolia")) {
    // Import only RPC endpoints. Local signing keys and credentials stay in the development profile.
    const local = parseEnv(readFileSync(".env", "utf8"));
    const env = process.env;
    if (env.APP_CHAIN_ID !== "11155111" || env.PORT !== "13007" ||
        env.DB_HOST !== "127.0.0.1" || env.DB_PORT !== "3306" ||
        env.PUBLIC_BASE_URL !== "http://127.0.0.1:13007" ||
        env.DB_NAME !== "predio_unico_sepolia" || env.DB_USER === local.DB_USER ||
        env.CHAIN_MANIFEST !== "deployments/sepolia.json" || !env.PRIVATE_STORAGE_DIR ||
        env.PRIVATE_STORAGE_DIR === local.PRIVATE_STORAGE_DIR) throw new Error("Perfil incompatible.");
    env.SEPOLIA_RPC_URL = local.SEPOLIA_RPC_URL;
    env.SEPOLIA_RPC_FALLBACK_URL = local.SEPOLIA_RPC_FALLBACK_URL || "";
    for (const url of [env.SEPOLIA_RPC_URL, env.SEPOLIA_RPC_FALLBACK_URL || env.SEPOLIA_RPC_URL]) {
      const endpoint = new URL(url);
      if (endpoint.protocol !== "https:" || /mainnet/i.test(endpoint.hostname) || !/sepolia/i.test(endpoint.hostname)) {
        throw new Error("Se requiere un RPC HTTPS de Sepolia.");
      }
    }
  } else {
    try { loadEnvFile(); } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  const config = configuration();
  if (!process.argv.includes("--sepolia") && config.chainId !== 31337) throw new Error("Perfil incorrecto.");
  if (config.chainId === 11155111 && process.env.PORT === "13007") {
    config.uiOrigin = "http://127.0.0.1:13007";
  }
  pool = makePool();
  chain = await createChain(pool, config);
  await chain.sync();
  const app = createApp({ pool, config: { ...config, onError: ({ requestId, code }) => console.error(requestId, code) }, chain });
  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, "127.0.0.1", () => console.log(`PredioÚnico API en http://127.0.0.1:${port}`));
  const timer = setInterval(() => chain.sync().catch(() => {}), 4000);
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => {
    clearInterval(timer);
    server.close(async () => {
      chain.close();
      await pool.end();
    });
  });
} catch {
  console.error("No se pudo iniciar la API. Revisa configuración privada, migraciones y manifiesto.");
  chain?.close();
  await pool?.end();
  process.exitCode = 1;
}
