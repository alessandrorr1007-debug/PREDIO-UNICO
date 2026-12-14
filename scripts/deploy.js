import assert from "node:assert/strict";
import { Wallet } from "ethers";
import hre from "hardhat";
import { deployLocal, exportContracts } from "./deployment-checks.js";

const connection = await hre.network.create();
try {
  assert.equal(connection.networkName, "localhost", "Ejecuta con --network localhost.");
  const approvalKey = process.env.APPROVAL_SIGNER_PRIVATE_KEY;
  const acceptanceKey = process.env.ACCEPTANCE_SIGNER_PRIVATE_KEY;
  assert.equal(Boolean(approvalKey), Boolean(acceptanceKey), "Configura juntas las dos autoridades de firma.");
  let authorities;
  if (approvalKey && acceptanceKey) {
    try {
      authorities = { attestationSigner: new Wallet(approvalKey).address, acceptanceSigner: new Wallet(acceptanceKey).address };
    } catch {
      throw new Error("La configuración privada de autoridades no es válida.");
    }
  }
  const { deployment } = await deployLocal(connection, authorities);
  await exportContracts(connection, deployment);
  console.log(`Vinculación local verificada · ${deployment.binding.hash}`);
} finally {
  await connection.close();
}
