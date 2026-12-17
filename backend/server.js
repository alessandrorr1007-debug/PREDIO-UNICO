import { loadEnvFile } from "node:process";
import { createApp } from "./app.js";
import { configuration } from "./config.js";
import { createChain } from "./chain/sync.js";
import { makePool } from "./db.js";

let pool;
let chain;
try {
  try { loadEnvFile(); } catch (error) { if (error.code !== "ENOENT") throw error; }
  const config = configuration();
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
