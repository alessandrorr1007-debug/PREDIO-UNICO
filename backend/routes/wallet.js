import { getAddress, verifyMessage } from "ethers";
import { Router } from "express";
import { audit, one, rows, transaction } from "../db.js";
import { decimal, hash, hashPattern, hex, object, opaque, requireThat } from "../http.js";
import { auth, lockUser, rateLimit, verifyPassword } from "../services/auth.js";

export function address(value) {
  try { return getAddress(value).toLowerCase(); } catch {
    requireThat(false, 400, "INVALID_WALLET", "Dirección de billetera inválida.");
  }
}

async function consume(db, user, chainId, purpose, input) {
  requireThat(typeof input?.nonce === "string" && hashPattern.test(input.nonce)
    && typeof input.signature === "string" && /^0x[0-9a-f]{130}$/i.test(input.signature),
  400, "INVALID_PROOF", "Desafío o firma inválidos.");
  const id = hash(input.nonce);
  const row = await one(db, `SELECT * FROM challenges WHERE id_hash=? AND user_id=? AND chain_id=? AND purpose=?
    AND expires_at>UTC_TIMESTAMP(6) AND consumed=FALSE FOR UPDATE`, [id, user.id, chainId, purpose]);
  requireThat(row, 409, "CHALLENGE_UNAVAILABLE", "Desafío vencido, consumido o ajeno al contexto.");
  let recovered;
  try { recovered = verifyMessage(row.message, input.signature).toLowerCase(); } catch { /* Firma no válida. */ }
  requireThat(recovered === row.wallet, 403, "INVALID_SIGNATURE", "La firma no corresponde a la dirección.");
  await db.execute("UPDATE challenges SET consumed=TRUE WHERE id_hash=?", [id]);
  return row.wallet;
}

async function checkObligations(db, user, chain) {
  const state = await chain.state(db, true);
  const projection = object(state.projection);
  const wallet = user.wallet;
  const blockedOnChain = Object.values(projection.tokens).some((item) => item.owner === wallet)
    || Object.values(projection.approvals).some((item) => item.recipient === wallet || item.validator === wallet)
    || Object.values(projection.sales).some((item) => ["waiting", "funded"].includes(item.state)
      && [item.seller, item.buyer].includes(wallet))
    || BigInt(projection.credits[wallet] || "0") > 0n;
  const reviews = await rows(db, `SELECT p.property_key,v.state FROM property_versions v JOIN properties p ON p.id=v.property_id
    WHERE v.version=p.current_version AND v.state IN ('review','approved') AND (p.owner_id=? OR v.validator_id=?)`,
  [user.id, user.id]);
  const reviewPending = reviews.some((item) => item.state === "review" || !projection.properties[hex(item.property_key)]);
  const openRequests = await rows(db, `SELECT l.id,l.token_id,l.anchor_hash,l.anchor_height,u.wallet AS seller_wallet
    FROM purchase_requests r JOIN listings l ON l.id=r.listing_id JOIN users u ON u.id=l.seller_id
    WHERE r.buyer_id=? AND r.state='pending' AND r.revision=l.revision AND l.closed=FALSE`, [user.id]);
  let requestPending = false;
  for (const item of openRequests) {
    const permits = await rows(db, "SELECT nonce FROM acceptance_permits WHERE listing_id=?", [item.id]);
    const anchor = await one(db, "SELECT hash FROM chain_blocks WHERE height=?", [item.anchor_height]);
    if (anchor?.hash === item.anchor_hash && projection.tokens[decimal(item.token_id)]?.owner === item.seller_wallet
      && !permits.some((permit) => projection.accepted[hex(permit.nonce)])) {
      requestPending = true;
      break;
    }
  }
  const permits = await rows(db, `SELECT nonce FROM acceptance_permits WHERE expires_epoch>?
    AND (JSON_UNQUOTE(JSON_EXTRACT(terms,'$.seller'))=? OR JSON_UNQUOTE(JSON_EXTRACT(terms,'$.buyer'))=?)`,
  [state.block_time, wallet, wallet]);
  const signaturePending = permits.some((item) => !projection.accepted[hex(item.nonce)]);
  const pending = await chain.pendingHints(db, user.id);
  requireThat(!blockedOnChain && !reviewPending && !requestPending && !signaturePending && !pending, 409, "WALLET_OBLIGATIONS",
    "La billetera tiene acciones u obligaciones pendientes.");
}

export function walletRoutes(pool, config, chain) {
  const router = Router();
  router.use(auth, rateLimit(35, 60000));
  router.post("/challenges", async (req, res) => {
    const wallet = address(req.body.address);
    const { chainId, purpose } = req.body;
    requireThat(chainId === config.chainId && ["link", "change-old", "change-new"].includes(purpose),
      400, "INVALID_CONTEXT", "Red o propósito inválidos.");
    const result = await transaction(pool, async (db) => {
      const user = await lockUser(db, req);
      requireThat(purpose === "link" ? !user.wallet : user.wallet && ((purpose === "change-old") === (wallet === user.wallet)),
        409, "INVALID_WALLET_STATE", "La billetera no coincide con el propósito.");
      const nonce = opaque();
      const expiresAt = new Date(Date.now() + 300000).toISOString();
      const message = [
        "PredioÚnico · Verificación de control de billetera", config.uiOrigin ?? config.origin, `Cuenta: ${user.id}`,
        `Dirección: ${wallet}`, `Red: ${chainId}`, `Propósito: ${purpose}`, `Nonce: ${nonce}`,
        `Vence: ${expiresAt}`,
      ].join("\n");
      await db.execute(`INSERT INTO challenges(id_hash,user_id,wallet,chain_id,purpose,message,expires_at)
        VALUES(?,?,?,?,?,?,?)`, [hash(nonce), user.id, wallet, chainId, purpose, message, new Date(expiresAt)]);
      return { nonce, message, expiresAt };
    });
    res.status(201).json(result);
  });
  router.post("/link", async (req, res) => {
    const wallet = await transaction(pool, async (db) => {
      const user = await lockUser(db, req);
      requireThat(!user.wallet, 409, "ALREADY_LINKED", "La cuenta ya tiene una billetera.");
      const verified = await consume(db, user, config.chainId, "link", req.body);
      await db.execute("UPDATE users SET wallet=? WHERE id=?", [verified, user.id]);
      await audit(db, user.id, "wallet.link", user.id);
      return verified;
    });
    res.json({ wallet });
  });
  router.post("/change", rateLimit(8, 60000), async (req, res) => {
    const wallet = await transaction(pool, async (db) => {
      const user = await lockUser(db, req);
      requireThat(await verifyPassword(req.body.password, user.password_hash),
        401, "REAUTH_REQUIRED", "Reautenticación inválida.");
      requireThat(user.wallet, 409, "NO_WALLET", "Vincula una primera billetera.");
      const oldWallet = await consume(db, user, config.chainId, "change-old", req.body.old);
      const newWallet = await consume(db, user, config.chainId, "change-new", req.body.next);
      requireThat(oldWallet === user.wallet && oldWallet !== newWallet, 409, "WALLET_CHANGED", "La billetera ya cambió.");
      await checkObligations(db, user, chain);
      await db.execute("UPDATE users SET wallet=? WHERE id=?", [newWallet, user.id]);
      await audit(db, user.id, "wallet.change", user.id);
      return newWallet;
    });
    res.json({ wallet });
  });
  return router;
}
