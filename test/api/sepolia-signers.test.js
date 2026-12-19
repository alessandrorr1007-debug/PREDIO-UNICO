import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { Wallet } from "ethers";
import { unseal } from "../../backend/sepolia-signers.js";

test("V2 rechaza contenedores incompletos", () => {
  for (const value of [undefined, [], ["a", "b"], [null, null]]) {
    assert.throws(() => unseal(value, {}), /firmantes privados/);
  }
});

test("Windows protege ambos firmantes y detecta claves cruzadas o duplicadas", {
  skip: process.platform !== "win32",
}, () => {
  const a = Wallet.createRandom(), b = Wallet.createRandom();
  const profile = {
    SEPOLIA_ATTESTATION_SIGNER_ADDRESS: a.address,
    SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS: b.address,
  };
  const result = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    `foreach ($v in [Console]::In.ReadToEnd().Split(',')) {
      ConvertFrom-SecureString (ConvertTo-SecureString -String $v -AsPlainText -Force)
    }`], { input: [a.privateKey, b.privateKey.slice(2)].join(","), windowsHide:true,
      // Use Windows PowerShell's bundled security module even when launched from pwsh.
      env: {...process.env, PSModulePath: process.env.SystemRoot + "\\System32\\WindowsPowerShell\\v1.0\\Modules"} });
  assert.equal(result.status, 0);
  const pair = result.stdout.toString().trim().split(/\r?\n/);
  const keys = unseal(pair, profile);
  assert(new Wallet(keys.APPROVAL_SIGNER_PRIVATE_KEY).address === a.address);
  assert(new Wallet(keys.ACCEPTANCE_SIGNER_PRIVATE_KEY).address === b.address);
  assert.throws(() => unseal([...pair].reverse(), profile), /firmantes privados/);
  assert.throws(() => unseal([pair[0],pair[0]], {
    ...profile, SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS:a.address,
  }), /firmantes privados/);
});
