// Reproduce the original Sepolia creation code without deploying or using a signer.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { keccak256 } from "ethers";

const json = file => JSON.parse(readFileSync(file, "utf8"));
const original = json("deployments/sepolia.json");
export const verifiedArtifacts = {};
const compiler = process.env.SOLC_BIN || (process.platform === "win32"
  ? ".cache/hardhat/hardhat-nodejs/Cache/compilers-v3/windows-amd64/solc-windows-amd64-v0.8.34+commit.80d5c536.exe"
  : "solc");
assert.match(execFileSync(compiler, ["--version"], { encoding: "utf8" }), /Version: 0\.8\.34\+commit\.80d5c536/);
for (const [name, record] of Object.entries(original.contracts)) {
  const path = "contracts/" + name + ".sol";
  const artifact = json("artifacts/" + path + "/" + name + ".json");
  const { input } = json("artifacts/build-info/" + artifact.buildInfoId + ".json");
  const source = input.sources["project/" + path];
  const normalize = text => text.replaceAll("\r\n", "\n");
  assert.equal(normalize(source.content), normalize(readFileSync(path, "utf8")), "Recompila el proyecto");
  source.content = normalize(source.content);
  // The verified Marketplace source ends with a single CRLF, even on Linux.
  if (name === "PredioMarketplace") source.content = source.content.replace(/\n$/, "\r\n");
  const output = JSON.parse(execFileSync(compiler, ["--standard-json"], {
    input: JSON.stringify(input), maxBuffer: 32 * 1024 * 1024,
  }));
  const contract = output.contracts["project/" + path][name];
  assert.deepEqual(contract.abi, json("deployments/" + record.abi));
  const code = "0x" + contract.evm.bytecode.object;
  assert.equal(keccak256(code), record.creationBytecodeHash);
  verifiedArtifacts[name] = {
    compiler: original.compiler,
    artifact: { abi: contract.abi, bytecode: code, buildInfoId: record.buildInfoId,
      deployedBytecode: "0x" + contract.evm.deployedBytecode.object,
      immutableReferences: contract.evm.deployedBytecode.immutableReferences },
  };
  console.log(name, "ABI y código de creación verificados", keccak256(code));
}
