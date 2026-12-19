import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseEnv } from "node:util";
import { Wallet } from "ethers";
import { unseal, vault } from "../../backend/sepolia-signers.js";

// Generate only before deployment. No RPC, no signing and no wallet extension.
try {
  const file = ".env.sepolia-v2";
  for (const path of [file, vault]) execFileSync("git", ["check-ignore", "--", path], { stdio:"ignore" });
  if (process.platform !== "win32" || existsSync(vault) ||
      existsSync("deployments/sepolia-v2.json") || existsSync(join(dirname(vault),"deployment.lock"))) {
    throw new Error();
  }
  const original = readFileSync(file, "utf8");
  const profile = parseEnv(original);
  if (profile.APP_CHAIN_ID !== "11155111" || profile.APPROVAL_SIGNER_PRIVATE_KEY ||
      profile.ACCEPTANCE_SIGNER_PRIVATE_KEY || profile.SEPOLIA_SIGNER_SOURCE) throw new Error();
  const wallets = [Wallet.createRandom(), Wallet.createRandom()];
  let updated = original;
  for (const [i, field] of ["SEPOLIA_ATTESTATION_SIGNER_ADDRESS","SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS"].entries()) {
    const pattern = new RegExp("^" + field + "=0x[0-9a-fA-F]{40}$", "gm");
    if (updated.match(pattern)?.length !== 1) throw new Error();
    updated = updated.replace(pattern, field + "=" + wallets[i].address);
  }
  updated += "\nSEPOLIA_SIGNER_SOURCE=backend-dpapi\n";
  const { SystemRoot, USERPROFILE, APPDATA, LOCALAPPDATA, TEMP, TMP } = process.env;
  const ps = join(SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe");
  const result = spawnSync(ps, ["-NoProfile","-NonInteractive","-Command",`
    $ErrorActionPreference = 'Stop'
    foreach ($item in [Console]::In.ReadToEnd().Split(',')) {
      $secret = ConvertTo-SecureString -String $item -AsPlainText -Force
      try { ConvertFrom-SecureString -SecureString $secret } finally { $secret.Dispose() }
    }`], {
    input: wallets.map(w => w.privateKey).join(","), windowsHide:true, timeout:15000,
    env: { SystemRoot, USERPROFILE, APPDATA, LOCALAPPDATA, TEMP, TMP },
  });
  if (result.status !== 0) throw new Error();
  const encrypted = result.stdout.toString().trim().split(/\r?\n/);
  unseal(encrypted, parseEnv(updated));
  mkdirSync(dirname(vault), { recursive: true });
  if (readFileSync(file, "utf8") !== original) throw new Error();
  writeFileSync(vault, JSON.stringify(encrypted), {flag:"wx", mode:0o600});
  writeFileSync(file, updated, {flag:"r+"});
  console.log("Firmantes protegidos. Aprobación y aceptación:", ...wallets.map(w=>w.address));
} catch {
  console.error("No se pudo preparar el par. Revisa Windows, el perfil V2 y los archivos existentes.");
  process.exitCode = 1;
}
