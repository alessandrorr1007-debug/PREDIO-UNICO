import { Contract, FetchRequest, Interface, JsonRpcProvider, Wallet, keccak256, toQuantity } from "ethers";
import { readFile } from "node:fs/promises";
import { one, rows, transaction } from "../db.js";
import { object, requireThat } from "../http.js";
import { applyEvent, emptyProjection } from "./projection.js";

const events = new Set([
  "ValidatorChanged", "PropertyApproved", "ApprovalInvalidated", "PropertyMinted", "Transfer",
  "AgreementAccepted", "DepositReceived", "AgreementSettled", "AgreementCancelled", "AgreementExpired",
  "CreditAccrued", "CreditWithdrawn", "DurationChanged",
]);

export const approvalTypes = { PropertyApproval: [
  ["propertyKey", "bytes32"], ["versionRef", "bytes32"], ["recipient", "address"], ["validator", "address"],
  ["epoch", "uint64"], ["sigExpiry", "uint64"], ["nonce", "bytes32"],
].map(([name, type]) => ({ name, type })) };

export const acceptanceTypes = { Acceptance: [
  ["tokenId", "uint256"], ["seller", "address"], ["buyer", "address"], ["priceWei", "uint256"],
  ["requestRef", "bytes32"], ["listingRevision", "uint256"], ["nonce", "bytes32"], ["sigExpiry", "uint64"],
].map(([name, type]) => ({ name, type })) };

function scalar(value) {
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "string" && /^0x/i.test(value)) return value.toLowerCase();
  return value;
}

function rpc(url, chainId) {
  const endpoint = new URL(url);
  const allowed = chainId === 31337
    ? endpoint.protocol === "http:" && endpoint.hostname === "127.0.0.1"
    : endpoint.protocol === "https:" && !endpoint.hostname.includes("mainnet");
  if (!allowed || endpoint.username || endpoint.password) throw new Error("Transporte RPC inválido.");
  const request = new FetchRequest(endpoint.href);
  request.timeout = 6000;
  // Try the independent provider on throttling instead of holding the DB lock through repeated retries.
  request.retryFunc = () => false;
  return new JsonRpcProvider(request, chainId, {
    staticNetwork: true, cacheTimeout: -1, batchMaxCount: chainId === 11155111 ? 6 : 1,
  });
}

// MetaMask can route a call through a delegation manager. A successful
// outer receipt alone does not prove that a Predio contract executed.
export function matchesIndexedEvent(receipt, indexed, interfaces) {
  return receipt.status === "0x1" && receipt.logs.some(log => {
    const address = log.address.toLowerCase();
    if (!Object.hasOwn(interfaces, address) || log.removed ||
        log.transactionHash !== receipt.transactionHash || log.blockHash !== receipt.blockHash) return false;
    const parsed = interfaces[address].parseLog({ topics: log.topics, data: log.data });
    return parsed && events.has(parsed.name) && indexed.some(row =>
      row.address === address && row.log_index === Number(BigInt(log.logIndex)) && row.kind === parsed.name);
  });
}

export async function createChain(pool, config) {
  const manifest = JSON.parse(await readFile(config.manifest, "utf8"));
  if (![31337, 11155111].includes(config.chainId) || manifest.chainId !== config.chainId) {
    throw new Error("La red del manifiesto es incompatible.");
  }
  const deployments = new URL("../../deployments/", import.meta.url);
  const nftABI = JSON.parse(await readFile(new URL("abi/PredioNFT.json", deployments), "utf8"));
  const marketABI = JSON.parse(await readFile(new URL("abi/PredioMarketplace.json", deployments), "utf8"));
  const nftInfo = manifest.contracts.PredioNFT;
  const marketInfo = manifest.contracts.PredioMarketplace;
  const nft = nftInfo.address.toLowerCase();
  const market = marketInfo.address.toLowerCase();
  const deploymentBlock = Math.min(nftInfo.blockNumber, marketInfo.blockNumber);
  const bindingBlock = manifest.binding.blockNumber;
  const identity = [config.chainId, manifest.genesisHash, nft, market, manifest.binding.blockHash].join(":");
  const interfaces = { [nft]: new Interface(nftABI), [market]: new Interface(marketABI) };
  const providers = [config.rpc, config.fallback].filter(Boolean).map((url) => rpc(url, config.chainId));
  const approvalSigner = config.approvalKey && new Wallet(config.approvalKey);
  const acceptanceSigner = config.acceptanceKey && new Wallet(config.acceptanceKey);
  if (!providers.length) throw new Error("No hay RPC configurado.");
  await pool.execute(`INSERT IGNORE INTO chain_state(id,identity,projection) VALUES(1,?,?)`, [identity, JSON.stringify(emptyProjection())]);
  if ((await one(pool, "SELECT identity FROM chain_state WHERE id=1")).identity !== identity) {
    throw new Error("El esquema ya pertenece a otro despliegue. Usa un esquema distinto.");
  }

  async function block(provider, height) {
    const result = await provider.send("eth_getBlockByNumber", [typeof height === "number" ? toQuantity(height) : height, false]);
    return result && { height: Number(BigInt(result.number)), hash: result.hash,
      parent: result.parentHash, time: Number(BigInt(result.timestamp)), transactions: result.transactions };
  }

  async function inspect(provider) {
    if (BigInt(await provider.send("eth_chainId", [])) !== BigInt(config.chainId)) throw new Error("Red RPC incorrecta.");
    const head = await block(provider, "latest");
    if (!head || head.height < bindingBlock) throw new Error("RPC retrasado.");
    if (config.chainId === 11155111 && Math.abs(Date.now() / 1000 - head.time) > 180) throw new Error("RPC desfasado.");
    const [genesis, binding] = await Promise.all([block(provider, 0), block(provider, bindingBlock)]);
    if (genesis?.hash !== manifest.genesisHash || binding?.hash !== manifest.binding.blockHash) {
      throw new Error("RPC de otro despliegue.");
    }
    return { provider, head };
  }

  async function source(minHeight = bindingBlock, preferFallback = false) {
    const checks = await Promise.allSettled(providers.map(inspect));
    const reachable = checks.filter((item) => item.status === "fulfilled").map((item) => item.value);
    if (!reachable.length) throw new Error("RPC no verificable.");
    if (reachable.length > 1) {
      const common = Math.min(...reachable.map(({ head }) => head.height));
      const blocks = await Promise.all(reachable.map(({ provider, head }) =>
        head.height === common ? head : block(provider, common)));
      if (!blocks[0] || blocks.some((entry) => entry?.hash !== blocks[0].hash)) throw new Error("RPC discrepantes.");
    }
    const ready = preferFallback ? reachable.find(({ provider, head }) => provider === providers[1] && head.height >= minHeight)
      : reachable.find(({ head }) => head.height >= minHeight);
    if (!ready) throw new Error("RPC detrás del cursor.");
    return ready;
  }

  async function verifyContracts(provider) {
    const nftContract = new Contract(nft, nftABI, provider);
    const marketContract = new Contract(market, marketABI, provider);
    const [nftCode, marketCode, linkedMarket, linkedNFT, signerA, signerB] = await Promise.all([
      provider.getCode(nft), provider.getCode(market), nftContract.marketplace(), marketContract.nft(),
      nftContract.attestationSigner(), marketContract.acceptanceSigner(),
    ]);
    if (keccak256(nftCode) !== nftInfo.runtimeHash || keccak256(marketCode) !== marketInfo.runtimeHash
      || linkedMarket.toLowerCase() !== market || linkedNFT.toLowerCase() !== nft
      || (config.chainId === 11155111 && (signerA !== manifest.settings.attestationSigner
        || signerB !== manifest.settings.acceptanceSigner))
      || (approvalSigner && signerA.toLowerCase() !== approvalSigner.address.toLowerCase())
      || (acceptanceSigner && signerB.toLowerCase() !== acceptanceSigner.address.toLowerCase())) {
      throw new Error("Contratos o autoridades no coinciden con el manifiesto.");
    }
  }

  const verifiedBindings = new WeakSet();
  async function walletInfo(address, useFallback = false) {
    // The linked address comes from the authenticated session, never a query parameter.
    const { provider, head } = await source(bindingBlock, useFallback);
    // inspect() checks the canonical binding block on every request. Its receipt cannot
    // change while the block hash remains the one pinned in the deployment manifest.
    if (!verifiedBindings.has(provider)) {
      await verifyContracts(provider);
      const binding = await provider.getTransactionReceipt(manifest.binding.hash);
      if (binding?.status !== 1 || binding.blockHash !== manifest.binding.blockHash ||
          binding.to?.toLowerCase() !== nft || binding.hash !== manifest.binding.hash) {
        throw new Error("Vinculación no verificable.");
      }
      verifiedBindings.add(provider);
    }
    const at = { blockTag: head.height };
    const token = new Contract(nft, nftABI, provider);
    const exchange = new Contract(market, marketABI, provider);
    const [balance, nftAdmin, marketAdmin, validator] = await Promise.all([
      provider.getBalance(address, head.height), token.defaultAdmin(at), exchange.defaultAdmin(at),
      token.validatorStatus(address, at),
    ]);
    if ((await block(provider, head.height))?.hash !== head.hash) {
      throw new Error("Bloque no verificable.");
    }
    return {
      address, chainId: config.chainId, height: head.height, balanceWei: balance.toString(),
      nftAdmin: nftAdmin.toLowerCase() === address.toLowerCase(),
      marketAdmin: marketAdmin.toLowerCase() === address.toLowerCase(),
      validator: validator.active, bindingHash: manifest.binding.hash,
    };
  }

  async function readEvents(provider, entry) {
    const result = [];
    let nextIndex = 0;
    // Recorrer los recibos completos prueba ausencia de aceptación incluso si getLogs es incompleto.
    // Se usa el método de bloque cuando el proveedor lo ofrece, y recibos individuales en Hardhat.
    let receipts;
    if (entry.transactions.length > 0) {
      receipts = await provider.send("eth_getBlockReceipts", [toQuantity(entry.height)]).catch(() => null);
    }
    if (!receipts && config.chainId === 11155111 && entry.transactions.length) {
      throw new Error("Recibos de bloque no disponibles en Sepolia.");
    }
    if (!receipts) {
      receipts = [];
      for (const hash of entry.transactions) receipts.push(await provider.send("eth_getTransactionReceipt", [hash]));
    }
    if (receipts.length !== entry.transactions.length) throw new Error("Recibos incompletos.");
    for (const [position, receipt] of receipts.entries()) {
      const hash = entry.transactions[position];
      if (!receipt || receipt.transactionHash !== hash || receipt.blockHash !== entry.hash
        || Number(BigInt(receipt.transactionIndex)) !== position || !["0x0", "0x1"].includes(receipt.status)
        || !Array.isArray(receipt.logs) || (receipt.status === "0x0" && receipt.logs.length)) {
        throw new Error("Recibo no verificable.");
      }
      for (const log of receipt.logs) {
        if (log.blockHash !== entry.hash || log.transactionHash !== hash || Number(BigInt(log.logIndex)) !== nextIndex++) {
          throw new Error("Orden o procedencia de eventos no verificable.");
        }
        const address = log.address.toLowerCase();
        const parsed = interfaces[address]?.parseLog({ topics: log.topics, data: log.data });
        if (!parsed || !events.has(parsed.name)) continue;
        result.push({ address, hash, index: Number(BigInt(log.logIndex)), kind: parsed.name,
          payload: Object.fromEntries(parsed.fragment.inputs.map(({ name }, index) => [name, scalar(parsed.args[index])])) });
      }
    }
    return result;
  }

  let running;
  async function reconcile(preferFallback = false) {
    return transaction(pool, async (db) => {
      const cursor = await one(db, "SELECT * FROM chain_state WHERE id=1 FOR UPDATE");
      const { provider, head } = await source(cursor.height ?? bindingBlock, preferFallback);
      await verifyContracts(provider);
      let height = cursor.height ?? deploymentBlock - 1;
      let current = await block(provider, height);
      if (!current) throw new Error("Bloque base no disponible.");
      let projection = object(cursor.projection);
      if (cursor.height !== null && current.hash !== cursor.block_hash) {
        while (height >= deploymentBlock) {
          const known = await one(db, "SELECT hash FROM chain_blocks WHERE height=?", [height]);
          if (known?.hash === current.hash) break;
          current = await block(provider, --height);
          if (!current) throw new Error("No se pudo reconstruir el ancestro.");
        }
        await db.execute("DELETE FROM chain_blocks WHERE height>?", [height]);
        projection = emptyProjection();
        for (const event of await rows(db, "SELECT kind,payload FROM chain_events ORDER BY height,log_index")) {
          applyEvent(projection, { ...event, payload: object(event.payload) });
        }
      }
      const stop = Math.min(head.height, height + 64);
      while (height < stop) {
        // Prefetch only on Sepolia. Commit in canonical order after checking every receipt.
        const count = Math.min(config.chainId === 11155111 ? 6 : 1, stop - height);
        const pending = await Promise.all(Array.from({length: count}, async (_, i) => {
          const next = await block(provider, height + i + 1);
          if (!next || next.height !== height + i + 1) throw new Error("Altura de bloque incorrecta.");
          return { next, discovered: await readEvents(provider, next) };
        }));
        for (const { next, discovered } of pending) {
          if (next.parent !== current.hash) throw new Error("La cadena cambió durante el recorrido.");
          height = next.height;
          await db.execute("INSERT INTO chain_blocks VALUES(?,?,?,?)", [height, next.hash, next.parent, next.time]);
          for (const event of discovered) {
            await db.execute("INSERT INTO chain_events VALUES(?,?,?,?,?,?,?)",
              [config.chainId, event.hash, event.index, height, event.address, event.kind, JSON.stringify(event.payload)]);
            applyEvent(projection, event);
          }
          current = next;
        }
      }
      if ((await block(provider, height))?.hash !== current.hash) throw new Error("La punta cambió durante el recorrido.");
      await db.execute(`UPDATE chain_state SET fresh=?,height=?,block_hash=?,block_time=?,projection=?,updated_at=UTC_TIMESTAMP(6)
        WHERE id=1`, [height === head.height, height, current.hash, current.time, JSON.stringify(projection)]);
      return height === head.height;
    });
  }

  async function markStale() {
    await pool.execute("UPDATE chain_state SET fresh=FALSE WHERE id=1");
    return false;
  }

  function sync() {
    if (!running) running = reconcile().catch(() => providers.length > 1 ? reconcile(true).catch(markStale) : markStale())
      .finally(() => { running = undefined; });
    return running;
  }

  async function state(db, lock = false) {
    const row = await one(db, `SELECT *, (updated_at > UTC_TIMESTAMP(6)-INTERVAL 30 SECOND) AS recent
      FROM chain_state WHERE id=1${lock ? " FOR UPDATE" : ""}`);
    row.projection = object(row.projection);
    if (lock) {
      requireThat(row?.fresh && row.recent, 503, "CHAIN_STALE", "La cadena aún no está reconciliada.");
      let canonical;
      try {
        const { provider, head } = await source(row.height);
        canonical = head.height === row.height && (await block(provider, row.height))?.hash === row.block_hash;
      } catch { /* Una lectura fallida conserva las reservas. */ }
      requireThat(canonical, 503, "CHAIN_STALE", "La cadena aún no está reconciliada.");
    }
    return row;
  }

  async function transactionStatus(db, txHash, wallet) {
    const cursor = await state(db);
    if (!cursor.fresh || !cursor.recent) return "unverified";
    try {
      const { provider } = await source(cursor.height);
      const tx = await provider.send("eth_getTransactionByHash", [txHash]);
      if (!tx) return "pending";
      if (tx.from.toLowerCase() !== wallet) return "unrelated";
      const direct = [nft, market].includes(tx.to?.toLowerCase());
      if (!direct && config.chainId !== 11155111) return "unrelated";
      const receipt = await provider.send("eth_getTransactionReceipt", [txHash]);
      if (!receipt) return "pending";
      const height = Number(BigInt(receipt.blockNumber));
      const known = await one(db, "SELECT hash FROM chain_blocks WHERE height=?", [height]);
      if (known?.hash !== receipt.blockHash || (await block(provider, height))?.hash !== receipt.blockHash) return "unverified";
      if (receipt.transactionHash !== txHash || receipt.blockHash !== tx.blockHash ||
          tx.hash !== txHash || !["0x0", "0x1"].includes(receipt.status)) return "unverified";
      if (!direct) {
        if (receipt.from?.toLowerCase() !== wallet || receipt.to !== tx.to) return "unverified";
        const indexed = await rows(db, `SELECT address,log_index,kind FROM chain_events
          WHERE chain_id=? AND tx_hash=? AND height=?`, [config.chainId, txHash, height]);
        if (!matchesIndexedEvent(receipt, indexed, interfaces)) return "unrelated";
      }
      return receipt.status === "0x1" ? "confirmed" : "failed";
    } catch { return "unverified"; }
  }

  return {
    nft, market, chainId: config.chainId, sync, state, transactionStatus,
    async walletInfo(address) {
      try { return await walletInfo(address); }
      catch (error) {
        if (providers.length === 1) throw error;
        await new Promise(resolve => setTimeout(resolve, 800));
        return walletInfo(address, true);
      }
    },
    async pendingHints(db, userId) {
      for (const hint of await rows(db, "SELECT tx_hash,wallet FROM transaction_hints WHERE user_id=?", [userId])) {
        if (["pending", "unverified"].includes(await transactionStatus(db, hint.tx_hash, hint.wallet))) return true;
      }
      return false;
    },
    signApproval(terms) {
      requireThat(approvalSigner, 503, "SIGNER_UNAVAILABLE", "Firmante de constancias no configurado.");
      return approvalSigner.signTypedData({ name: "PredioNFT", version: "1", chainId: config.chainId, verifyingContract: nft },
        approvalTypes, terms);
    },
    signAcceptance(terms) {
      requireThat(acceptanceSigner, 503, "SIGNER_UNAVAILABLE", "Firmante de permisos no configurado.");
      return acceptanceSigner.signTypedData({ name: "PredioMarketplace", version: "1", chainId: config.chainId, verifyingContract: market },
        acceptanceTypes, terms);
    },
    close() { providers.forEach((provider) => provider.destroy()); },
  };
}
