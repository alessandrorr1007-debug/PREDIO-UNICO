import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseEnv } from "node:util";
import { execFileSync } from "node:child_process";
import { getAddress } from "ethers";
import { vault, unseal } from "../../backend/sepolia-signers.js";

try {
  for (const file of [vault, ".env.sepolia-v2", ".env"]) {
    execFileSync("git", ["check-ignore", "--", file], { stdio: "ignore" });
  }
  const profile = parseEnv(readFileSync(".env.sepolia-v2", "utf8"));
  const local = parseEnv(readFileSync(".env", "utf8"));
  const encrypted = JSON.parse(readFileSync(0, "utf8"));
  const keys = unseal(encrypted, profile);
  for (const field of ["SEPOLIA_ATTESTATION_SIGNER_ADDRESS", "SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS"]) {
    if (getAddress(profile[field]) !== getAddress(local[field])) throw new Error();
  }
  for (const key of Object.values(keys)) {
    if ([local.APPROVAL_SIGNER_PRIVATE_KEY, local.ACCEPTANCE_SIGNER_PRIVATE_KEY,
      local.SEPOLIA_DEPLOYER_PRIVATE_KEY].includes(key)) throw new Error();
  }
  mkdirSync(dirname(vault), { recursive: true });
  writeFileSync(vault, JSON.stringify(encrypted), { flag: "wx", mode: 0o600 });
  console.log("Ambos firmantes coinciden con sus direcciones y quedaron cifrados en Windows.");
} catch {
  console.error("No se guardaron los firmantes. Revisa las cuentas, el orden, el perfil y la existencia de una copia previa.");
  process.exitCode = 1;
}
