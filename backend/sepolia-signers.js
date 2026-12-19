import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Wallet, getAddress } from "ethers";

export const vault = "storage/private/sepolia-v2/signers.dpapi";
const fields = [
  ["APPROVAL_SIGNER_PRIVATE_KEY", "SEPOLIA_ATTESTATION_SIGNER_ADDRESS"],
  ["ACCEPTANCE_SIGNER_PRIVATE_KEY", "SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS"],
];

// Only the Windows account that saved these secrets should run the local backend.
// No secret is passed as a command-line argument or inherited through the environment.
export function unseal(ciphertext, profile) {
  const invalid = new Error("No se pudieron validar los firmantes privados de Sepolia V2.");
  if (process.platform !== "win32" || !Array.isArray(ciphertext) || ciphertext.length !== 2 ||
      !ciphertext.every(value => typeof value === "string" && /^[a-f0-9]{128,4096}$/i.test(value))) throw invalid;
  const ps = join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe");
  const script = `
    $ErrorActionPreference = 'Stop'
    foreach ($line in [Console]::In.ReadToEnd().Trim().Split(',')) {
      $secret = ConvertTo-SecureString -String $line
      $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
      try { [Console]::Out.WriteLine([Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)) }
      finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p); $secret.Dispose() }
    }`;
  const { SystemRoot, USERPROFILE, APPDATA, LOCALAPPDATA, TEMP, TMP } = process.env;
  const result = spawnSync(ps, ["-NoProfile", "-NonInteractive", "-Command", script], {
    env: { SystemRoot, USERPROFILE, APPDATA, LOCALAPPDATA, TEMP, TMP },
    input: ciphertext.join(","), windowsHide: true, timeout: 15000, maxBuffer: 8192,
  });
  try {
    if (result.status !== 0) throw invalid;
    const values = result.stdout.toString("utf8").trim().split(/\r?\n/);
    if (values.length !== 2) throw invalid;
    const keys = {};
    const addresses = new Set();
    for (const [i, [key, target]] of fields.entries()) {
      const raw = values[i].trim().replace(/^0x/i, "");
      if (!/^[a-f0-9]{64}$/i.test(raw) || profile[key]) throw invalid;
      const wallet = new Wallet("0x" + raw);
      if (wallet.address !== getAddress(profile[target]) || addresses.has(wallet.address)) throw invalid;
      addresses.add(wallet.address);
      keys[key] = wallet.privateKey;
    }
    return keys;
  } catch { throw invalid; }
  finally { result.stdout?.fill(0); result.stderr?.fill(0); }
}

export function protectedProfile(profile) {
  if (!existsSync(vault)) return profile;
  const keys = unseal(JSON.parse(readFileSync(vault, "utf8")), profile);
  return { ...profile, ...keys };
}
