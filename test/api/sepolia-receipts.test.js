import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Interface } from "ethers";
import { matchesIndexedEvent } from "../../backend/chain/sync.js";

// Sepolia block 12367238, MetaMask delegated call, log 95.
const address = "0x08b4a11ef292ae7eea62f3316ae7dbcb3f8d21ef";
const interfaces = { [address]: new Interface(JSON.parse(readFileSync("deployments/abi/PredioNFT.json"))) };
const transactionHash = "0x8cf5f5e468d388316eed9d114892a3bd9fffcf46f854ab22273c9b38077c7aa7";
const blockHash = "0xdac20c42af5cd4661b2c9cb1c7c2e8b00e9a8d1c66dc24160940d94ff1955dd7";
const log = { address, transactionHash, blockHash, logIndex: "0x5f", topics: [
  "0x3c85b1f4ebf5167c9a3d3ab7167955e9764f4119f3c74ff274ae14e8db8263be",
  "0x0000000000000000000000006e7100b8dc93c0651848c6aec671b1e205c1a163",
], data: "0x" + "1".padStart(64, "0").repeat(2) };
const receipt = { transactionHash, blockHash, status: "0x1", logs: [log] };
const indexed = [{ address, log_index: 95, kind: "ValidatorChanged" }];

test("Sepolia reconoce ValidatorChanged con el recibo y evento indexado", () => {
  assert.equal(matchesIndexedEvent(receipt, indexed, interfaces), true);
});

test("Un intermediario sin evidencia coincidente no confirma una operación", () => {
  assert.equal(matchesIndexedEvent(receipt, [], interfaces), false);
  assert.equal(matchesIndexedEvent({ ...receipt, status: "0x0" }, indexed, interfaces), false);
  for (const change of [{ removed: true }, { address: "0xdead" }, { logIndex: "0x60" },
    { blockHash: "otro" }, { transactionHash: "otra" }]) {
    assert.equal(matchesIndexedEvent({ ...receipt, logs: [{ ...log, ...change }] }, indexed, interfaces), false);
  }
});
