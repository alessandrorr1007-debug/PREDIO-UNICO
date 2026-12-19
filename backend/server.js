import { loadEnvFile } from "node:process";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createApp } from "./app.js";
import { configuration } from "./config.js";
import { createChain } from "./chain/sync.js";
import { makePool } from "./db.js";
import { protectedProfile, vault } from "./sepolia-signers.js";
import { getAddress, Wallet } from "ethers";

let wifi;
let publicTunnel;
let pool;
let chain;
try {
  const v2 = process.argv.includes("--sepolia-v2");
  const sepolia = v2 || process.argv.includes("--sepolia");
  let env = process.env;
  if (sepolia) {
    // Import only RPC endpoints. Local signing keys and credentials stay in the development profile.
    const local = parseEnv(readFileSync(".env", "utf8"));
    if (v2) {
      if (!existsSync(vault)) throw new Error("Faltan firmantes protegidos.");
      env = protectedProfile(parseEnv(readFileSync(".env.sepolia-v2", "utf8")));
      const previous = existsSync(".env.sepolia") ? parseEnv(readFileSync(".env.sepolia", "utf8")) : {};
      const manifest = JSON.parse(readFileSync("deployments/sepolia-v2.json", "utf8"));
      const old = JSON.parse(readFileSync("deployments/sepolia.json", "utf8"));
      if (env.PRIVATE_STORAGE_DIR !== "storage/private/sepolia-v2/documents" ||
          !env.DB_USER || [previous.DB_USER, "root", env.DB_MIGRATION_USER].includes(env.DB_USER) ||
          [previous.PROPERTY_HMAC_SECRET, local.PROPERTY_HMAC_SECRET].includes(env.PROPERTY_HMAC_SECRET) ||
          manifest.network !== "sepolia" || manifest.genesisHash !== old.genesisHash ||
          manifest.settings.metadataBaseURI !== "http://127.0.0.1:13007/metadata/" ||
          manifest.settings.admin !== getAddress(local.SEPOLIA_ADMIN_ADDRESS) ||
          manifest.settings.attestationSigner !== new Wallet(env.APPROVAL_SIGNER_PRIVATE_KEY).address ||
          manifest.settings.acceptanceSigner !== new Wallet(env.ACCEPTANCE_SIGNER_PRIVATE_KEY).address ||
          ["PredioNFT","PredioMarketplace"].some(name =>
            getAddress(manifest.contracts[name].address) === getAddress(old.contracts[name].address))) {
        throw new Error("Perfil V2 incompatible.");
      }
    }
    if (env.APP_CHAIN_ID !== "11155111" || env.PORT !== "13007" ||
        env.DB_HOST !== "127.0.0.1" || env.DB_PORT !== "3306" ||
        env.PUBLIC_BASE_URL !== "http://127.0.0.1:13007" ||
        env.DB_NAME !== (v2 ? "predio_unico_sepolia_v2" : "predio_unico_sepolia") || env.DB_USER === local.DB_USER ||
        env.CHAIN_MANIFEST !== (v2 ? "deployments/sepolia-v2.json" : "deployments/sepolia.json") || !env.PRIVATE_STORAGE_DIR ||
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
  if (v2 && process.argv.includes("--preview")) {
    env.PORT = "13009";
    env.PUBLIC_BASE_URL = "http://127.0.0.1:13009";
  }
  const config = configuration(env);
  if (v2) config.sepoliaV2 = true;
  if (!sepolia && config.chainId !== 31337) throw new Error("Perfil incorrecto.");
  if (config.chainId === 11155111 && env.PORT === "13007") {
    config.uiOrigin = "http://127.0.0.1:13007";
  }
  const demo = v2 && process.argv.includes("--demo");
  if (demo) {
    const { migrateV2 } = await import("../scripts/sepolia/migrate-v2.mjs");
    await migrateV2(env);
  }
  pool = makePool(env);
  chain = await createChain(pool, config);
  await chain.sync();
  if (demo && process.argv.includes("--wifi")) {
    const { wifiServer, wifiAddress } = await import("../scripts/pasaporte-wifi.mjs");
    const ip = wifiAddress();
    if (ip) {
      wifi = await wifiServer(ip);
      config.wifiLink = wifi.link;
      console.log("QR públicos temporales en", ip, "puerto 13011. Ctrl+C para cerrar.");
    }
  }
  if (v2 && process.argv.includes("--publico")) {
    // Un único túnel ngrok de solo lectura para las fichas públicas. config.wifiLink hace que el QR de
    // cada terreno (y el del pasaporte dentro de la app) apunte al enlace HTTPS público, por demanda y
    // para cualquier NFT. Si ngrok no está disponible, la app sigue sirviendo en local y Wi-Fi.
    try {
      const { startPublicTunnel } = await import("../scripts/pasaporte-publico.mjs");
      publicTunnel = await startPublicTunnel();
      config.wifiLink = publicTunnel.link;
      console.log("Pasaporte público por Internet activo (ngrok). El QR de cada terreno abre su ficha pública.");
    } catch (error) {
      console.warn("Pasaporte público (ngrok) no disponible:", error.message, "La app sigue en local y Wi-Fi.");
    }
  }
  const app = createApp({ pool, config: { ...config, onError: ({ requestId, code }) => console.error(requestId, code) }, chain });
  const port = Number(env.PORT || 3000);
  const server = app.listen(port, "127.0.0.1", async () => {
    console.log(`PredioÚnico API en http://127.0.0.1:${port}`);
    if (demo && process.argv.includes("--browser")) {
      const { spawn } = await import("node:child_process");
      spawn("explorer.exe", [config.origin], { windowsHide:true }).on("error", () => console.warn("Abre", config.origin));
    }
  });
  const timer = setInterval(() => chain.sync().catch(() => {}), 4000);
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => {
    clearInterval(timer);
    wifi?.server.close();
    publicTunnel?.close();
    server.close(async () => {
      chain.close();
      await pool.end();
    });
  });
} catch {
  wifi?.server.close();
  console.error("No se pudo iniciar la API. Revisa configuración privada, migraciones y manifiesto.");
  chain?.close();
  await pool?.end();
  process.exitCode = 1;
}
