import { readFile } from "node:fs/promises";
import hre from "hardhat";
import { exportContracts, output, requireLocal } from "./deployment-checks.js";

const connection = await hre.network.create();
try {
  await requireLocal(connection);
  const deployment = JSON.parse(await readFile(new URL("localhost.json", output), "utf8"));
  await exportContracts(connection, deployment);
  console.log("Manifiesto, recibos, bytecode, enlaces y ABI locales verificados.");
} finally {
  await connection.close();
}
