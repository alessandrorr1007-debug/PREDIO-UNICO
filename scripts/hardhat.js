import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Redirige los directorios que Hardhat usa en Windows para este proceso.
const cacheDirectory = fileURLToPath(new URL("../.cache/hardhat/", import.meta.url));
const tempDirectory = fileURLToPath(new URL("../.cache/hardhat-tmp/", import.meta.url));
mkdirSync(tempDirectory, { recursive: true });
process.env.APPDATA = cacheDirectory;
process.env.LOCALAPPDATA = cacheDirectory;
process.env.TEMP = tempDirectory;
process.env.TMP = tempDirectory;
process.env.HARDHAT_DISABLE_TELEMETRY = "true";

await import("../node_modules/hardhat/dist/src/cli.js");
