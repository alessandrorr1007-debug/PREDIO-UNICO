import hre from "hardhat";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { getAddress, ZeroAddress } from "ethers";

export const names = ["PredioNFT", "PredioMarketplace"];
export const output = new URL("../deployments/", import.meta.url);
export const localChain = 31337n;

export function validateSettings(settings) {
  const accounts = ["initializer", "admin", "attestationSigner", "acceptanceSigner"]
    .map((key) => getAddress(settings[key]));
  assert(!accounts.includes(ZeroAddress) && new Set(accounts).size === accounts.length,
    "Inicializador, gobierno y firmantes deben ser cuentas distintas y no nulas.");
  assert(Number.isSafeInteger(settings.adminDelay) && settings.adminDelay >= 0
    && settings.adminDelay < 2 ** 48, "Demora administrativa fuera del rango uint48.");
  const uri = new URL(settings.metadataBaseURI);
  const local = settings.metadataBaseURI === "http://127.0.0.1:13007/metadata/";
  assert(local || (uri.protocol === "https:" && !uri.username && !uri.password && !uri.search && !uri.hash
    && uri.pathname.endsWith("/")), "Usa HTTPS terminado en / o la ruta local de metadatos de Sepolia.");
}

export function constructorArgs(settings, nftAddress) {
  return {
    PredioNFT: [settings.admin, settings.adminDelay, settings.attestationSigner, settings.metadataBaseURI],
    PredioMarketplace: [nftAddress, settings.admin, settings.adminDelay, settings.acceptanceSigner],
  };
}

export async function getContracts(hre, ethers) {
  const entries = await Promise.all(names.map(async (name) => {
    const artifact = await hre.artifacts.readArtifact(name);
    const file = await hre.artifacts.getBuildInfoPath(artifact.buildInfoId);
    const build = JSON.parse(await readFile(file, "utf8"));
    const { evmVersion, optimizer } = build.input.settings;
    assert.equal(build.solcVersion, "0.8.34");
    assert.equal(evmVersion, "prague");
    assert.equal(optimizer.enabled, true);
    assert.equal(optimizer.runs, 200);
    assert(artifact.bytecode.length > 2 && artifact.deployedBytecode.length > 2);
    assert((artifact.bytecode.length - 2) / 2 <= 49152);
    assert((artifact.deployedBytecode.length - 2) / 2 <= 24576);
    return [name, {
      artifact,
      factory: await ethers.getContractFactory(name),
      compiler: { version: build.solcVersion, evmVersion, optimizerRuns: optimizer.runs },
    }];
  }));
  return Object.fromEntries(entries);
}

export async function requireLocal(connection) {
  assert(["hardhat", "localhost"].includes(connection.networkName), "Escrituras habilitadas solo en Hardhat local.");
  if (connection.networkName === "localhost") {
    const endpoint = new URL(await connection.networkConfig.url.getUrl());
    assert(endpoint.protocol === "http:" && endpoint.hostname === "127.0.0.1" && endpoint.port === "8545",
      "localhost debe usar 127.0.0.1:8545.");
  }
  assert.equal(BigInt(await connection.ethers.provider.send("eth_chainId", [])), localChain);
}

export async function verifyPair(_ethers, nft, market, settings, bound, chainId = localChain) {
  const marketAddress = await market.getAddress();
  const nftAddress = await nft.getAddress();
  assert.equal(await market.nft(), nftAddress);
  assert.equal(await nft.marketplace(), bound ? marketAddress : ZeroAddress);
  assert.equal(await nft.attestationSigner(), settings.attestationSigner);
  assert.equal(await market.acceptanceSigner(), settings.acceptanceSigner);
  assert.equal((await nft.eip712Domain()).chainId, chainId);
  assert.equal((await market.eip712Domain()).chainId, chainId);
  assert.equal((await nft.eip712Domain()).verifyingContract, nftAddress);
  assert.equal((await market.eip712Domain()).verifyingContract, marketAddress);
  for (const contract of [nft, market]) {
    const role = await contract.DEFAULT_ADMIN_ROLE();
    assert.equal(await contract.defaultAdmin(), settings.admin);
    assert.equal(await contract.defaultAdminDelay(), BigInt(settings.adminDelay));
    for (const address of [settings.initializer, settings.attestationSigner, settings.acceptanceSigner]) {
      assert.equal(await contract.hasRole(role, address), false);
    }
  }
  assert.equal(await market.defaultDuration(), 86400n);
  assert.equal(await nft.supportsInterface("0x80ac58cd"), true);
  assert.equal(await nft.supportsInterface("0x5b5e139f"), true);
}

export function receiptRecord(receipt) {
  return {
    hash: receipt.hash, blockNumber: receipt.blockNumber, blockHash: receipt.blockHash,
    gasUsed: receipt.gasUsed.toString(),
  };
}

export async function verifyCreation(ethers, factory, args, initializer, record) {
  const provider = ethers.provider;
  const [tx, receipt, block] = await Promise.all([
    provider.getTransaction(record.hash),
    provider.getTransactionReceipt(record.hash),
    provider.getBlock(record.blockNumber),
  ]);
  assert(receipt?.status === 1 && tx?.to === null && tx.from === initializer);
  assert.equal(receipt.contractAddress, record.address);
  assert.equal(receipt.blockHash, record.blockHash);
  assert.equal(receipt.blockNumber, record.blockNumber);
  assert.equal(block?.hash, record.blockHash);
  assert.deepEqual(block.transactions, [record.hash], "El ensayo requiere autominado de una transacción por bloque.");
  assert.equal(tx.data, (await factory.getDeployTransaction(...args)).data);
  assert.equal(ethers.getCreateAddress({ from: initializer, nonce: tx.nonce }), record.address);
  // Reejecuta el constructor desde el estado anterior para incluir sus inmutables exactos.
  const simulated = await provider.send("eth_call", [
    { from: initializer, data: tx.data }, ethers.toQuantity(record.blockNumber - 1),
  ]);
  const actual = await provider.getCode(record.address, record.blockNumber);
  assert(actual !== "0x" && actual === simulated, "El runtime no coincide byte por byte con el constructor compilado.");
  assert.equal(await provider.getCode(record.address), actual);
  assert.equal(record.runtimeHash, ethers.keccak256(actual));
  assert.equal(record.gasUsed, receipt.gasUsed.toString());
}

export async function deployLocal(connection, authorities = {}) {
  const { ethers } = connection;
  await requireLocal(connection);
  const [initializer, admin, attestationSigner, acceptanceSigner] = await ethers.getSigners();
  const settings = {
    initializer: initializer.address, admin: admin.address,
    attestationSigner: authorities.attestationSigner ?? attestationSigner.address,
    acceptanceSigner: authorities.acceptanceSigner ?? acceptanceSigner.address,
    adminDelay: 3600, metadataBaseURI: "https://predios.example/metadata/",
  };
  validateSettings(settings);
  const contracts = await getContracts(hre, ethers);
  const provider = ethers.provider;
  const nonce = await provider.getTransactionCount(settings.initializer, "pending");
  const predictedNFT = ethers.getCreateAddress({ from: settings.initializer, nonce });
  const args = constructorArgs(settings, predictedNFT);
  async function deploy(name, expectedNonce) {
    const { factory, artifact } = contracts[name];
    const data = (await factory.getDeployTransaction(...args[name])).data;
    const estimate = await provider.estimateGas({ from: settings.initializer, data });
    const { maxFeePerGas } = await provider.getFeeData();
    assert(maxFeePerGas !== null && maxFeePerGas > 0n, "Falta estimación de tarifas EIP-1559.");
    assert(await provider.getBalance(settings.initializer) >= (estimate + 150000n) * maxFeePerGas,
      "Saldo local insuficiente para la creación y el margen de vinculación.");
    const contract = await factory.connect(initializer).deploy(...args[name], { nonce: expectedNonce });
    const receipt = await contract.deploymentTransaction().wait(1);
    const address = await contract.getAddress();
    const runtime = await provider.getCode(address, receipt.blockNumber);
    const record = {
      address, ...receiptRecord(receipt), runtimeHash: ethers.keccak256(runtime),
      creationBytecodeHash: ethers.keccak256(artifact.bytecode), buildInfoId: artifact.buildInfoId,
      estimatedGas: estimate.toString(),
      abi: `abi/${name}.json`,
    };
    const label = `${name} ${address} · ${receipt.hash}`;
    if (connection.networkName === "localhost") console.log(label);
    await verifyCreation(ethers, factory, args[name], settings.initializer, record);
    return { contract, record };
  }

  const nft = await deploy("PredioNFT", nonce);
  assert.equal(nft.record.address, predictedNFT);
  const market = await deploy("PredioMarketplace", nonce + 1);

  await requireLocal(connection);
  await verifyPair(ethers, nft.contract, market.contract, settings, false);
  await nft.contract.connect(initializer).bindMarketplace.staticCall(market.record.address);
  const estimate = await nft.contract.connect(initializer).bindMarketplace.estimateGas(market.record.address);
  const link = await (await nft.contract.connect(initializer).bindMarketplace(market.record.address)).wait(1);
  assert.equal(link.status, 1);
  const deployment = {
    network: connection.networkName, chainId: 31337, compiler: { ...contracts.PredioNFT.compiler, profile: hre.globalOptions.buildProfile }, settings,
    genesisHash: (await provider.getBlock(0)).hash,
    contracts: { PredioNFT: nft.record, PredioMarketplace: market.record },
    binding: { ...receiptRecord(link), estimatedGas: estimate.toString() },
  };
  await verifyPair(ethers, nft.contract, market.contract, settings, true);
  return { nft: nft.contract, market: market.contract, deployment };
}


export async function exportContracts(connection, deployment) {
  await requireLocal(connection);
  assert.equal(connection.networkName, "localhost", "El manifiesto localhost requiere un nodo HTTP persistente.");
  const { ethers } = connection;
  const provider = ethers.provider;
  assert.equal(deployment.chainId, 31337);
  assert.equal(deployment.network, "localhost");
  assert.equal(deployment.genesisHash, (await provider.getBlock(0)).hash);
  validateSettings(deployment.settings);
  const artifacts = await getContracts(hre, ethers);
  const { profile, ...compiler } = deployment.compiler;
  assert.equal(profile, hre.globalOptions.buildProfile);
  assert.deepEqual(compiler, artifacts.PredioNFT.compiler);

  const args = constructorArgs(deployment.settings, deployment.contracts.PredioNFT.address);
  const [nft, market] = await Promise.all(names.map(async (name) => {
    const record = deployment.contracts[name];
    const { artifact, factory } = artifacts[name];
    assert.equal(record.creationBytecodeHash, ethers.keccak256(artifact.bytecode));
    assert.equal(record.abi, `abi/${name}.json`);
    await verifyCreation(ethers, factory, args[name], deployment.settings.initializer, record);
    return factory.attach(record.address);
  }));
  const binding = await provider.getTransactionReceipt(deployment.binding.hash);
  assert.equal(binding?.status, 1);
  assert.equal(binding.blockHash, deployment.binding.blockHash);
  assert.equal(binding.blockNumber, deployment.binding.blockNumber);
  assert.equal(binding.gasUsed.toString(), deployment.binding.gasUsed);
  assert.equal(binding.from, deployment.settings.initializer);
  assert.equal(binding.to, await nft.getAddress());
  const events = binding.logs
    .filter((log) => log.address === binding.to)
    .map((log) => nft.interface.parseLog(log))
    .filter((log) => log?.name === "MarketplaceBound");
  assert.equal(events.length, 1);
  assert.equal(events[0].args.market, await market.getAddress());
  await verifyPair(ethers, nft, market, deployment.settings, true);

  await mkdir(new URL("abi/", output), { recursive: true });
  for (const name of names) {
    const file = new URL(deployment.contracts[name].abi, output);
    const { abi } = artifacts[name].artifact;
    await writeFile(file, JSON.stringify(abi, null, 2) + "\n");
    assert.deepEqual(JSON.parse(await readFile(file, "utf8")), abi);
  }
  await writeFile(new URL("localhost.json", output), JSON.stringify(deployment, null, 2) + "\n");
}
