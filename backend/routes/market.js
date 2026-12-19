import { randomUUID } from "node:crypto";
import { Router } from "express";
import { audit, one, rows, transaction } from "../db.js";
import { buffer, decimal, hex, object, opaque, requireThat, uint256, version } from "../http.js";
import { auth, lockUser, role } from "../services/auth.js";

const listingQuery = `SELECT l.*,u.wallet AS seller_wallet,p.property_key,v.title,v.summary,v.area,v.zone,v.version_ref
  FROM listings l JOIN users u ON u.id=l.seller_id JOIN properties p ON p.id=l.property_id
  JOIN property_versions v ON v.property_id=p.id AND v.version=p.current_version`;

async function getListing(db, id, lock = false) {
  const found = await one(db, listingQuery + " WHERE l.id=?" + (lock ? " FOR UPDATE OF l" : ""), [id]);
  requireThat(found, 404, "NOT_FOUND", "Oferta no disponible.");
  return found;
}

async function getRequest(db, id) {
  const found = await one(db, "SELECT * FROM purchase_requests WHERE id=?", [id]);
  requireThat(found, 404, "NOT_FOUND", "Solicitud no disponible.");
  return found;
}

async function tokenReservation(db, token, state) {
  const permits = await rows(db, `SELECT a.nonce,a.listing_id,a.request_id,a.terms,a.signature,a.expires_epoch
    FROM acceptance_permits a JOIN listings l ON l.id=a.listing_id WHERE l.token_id=?
    ORDER BY a.expires_epoch DESC,a.nonce`, [token]);
  return permits.find((permit) => !state.projection.accepted[hex(permit.nonce)]
    && (!state.fresh || !state.recent || Number(permit.expires_epoch) > Number(state.block_time)));
}

async function status(db, listing, state) {
  const tokenId = decimal(listing.token_id);
  const permits = await rows(db, "SELECT nonce,request_id FROM acceptance_permits WHERE listing_id=?", [listing.id]);
  for (const permit of permits) {
    const agreement = state.projection.accepted[hex(permit.nonce)];
    if (agreement) return { state: "closed", agreement, requestId: permit.request_id };
  }
  const anchor = await one(db, "SELECT hash FROM chain_blocks WHERE height=?", [listing.anchor_height]);
  if (listing.closed || anchor?.hash !== listing.anchor_hash || state.projection.active[tokenId]
    || state.projection.tokens[tokenId]?.owner !== listing.seller_wallet) return { state: "closed" };
  // Un permiso no se invalida por una rama huérfana. Sigue bloqueando este NFT hasta vencer
  // en la cadena reconciliada, incluso si cambió la oferta efectiva.
  const reservation = await tokenReservation(db, listing.token_id, state);
  return reservation ? { state: "reserved", reservation } : { state: "available" };
}

function publicListing(listing, state, extra = {}) {
  return { id: listing.id, propertyId: listing.property_id, tokenId: decimal(listing.token_id),
    title: listing.title, summary: listing.summary, area: listing.area, zone: listing.zone,
    priceWei: decimal(listing.price_wei), revision: listing.revision, state, ...extra };
}

function available(current) {
  requireThat(current.state === "available", 409, current.state === "reserved" ? "LISTING_RESERVED" : "LISTING_CLOSED",
    current.state === "reserved" ? "Oferta reservada temporalmente." : "Oferta cerrada.",
    current.reservation && { expiresAt: Number(current.reservation.expires_epoch) });
}

function seller(listing, actor) {
  requireThat(listing.seller_id === actor.id && actor.wallet, 403, "SELLER_REQUIRED", "Solo el vendedor puede realizar esta acción.");
}

function revision(listing, expected) {
  requireThat(listing.revision === version(expected), 409, "STALE_REVISION", "El precio o la revisión cambiaron.");
}

export function listingRoutes(pool, chain) {
  const router = Router();
  router.get("/", async (req, res) => {
    const after = req.query.after ?? "";
    requireThat(typeof after === "string" && (!after || /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(after)),
      400, "INVALID_CURSOR", "Página de catálogo inválida.");
    const state = await chain.state(pool);
    const listings = await rows(pool, listingQuery + " WHERE l.closed=FALSE AND l.id>? ORDER BY l.id LIMIT 101", [after]);
    const next = listings.length > 100 ? listings[99].id : null;
    const catalog = [];
    for (const item of listings.slice(0,100)) {
      const current = await status(pool, item, state);
      if (current.state !== "closed") catalog.push(publicListing(item, current.state));
    }
    res.json({ listings: catalog, next, stale: !state.fresh || !state.recent });
  });
  router.get("/mine", auth, role("seller"), async (req, res) => {
    const state = await chain.state(pool);
    const listings = await rows(pool, listingQuery + " WHERE l.seller_id=? ORDER BY l.id LIMIT 100", [req.user.id]);
    const result = [];
    for (const item of listings) {
      const current = await status(pool, item, state);
      result.push(publicListing(item, current.state, { expiresAt: current.reservation ? Number(current.reservation.expires_epoch) : null }));
    }
    res.json({ listings: result, stale: !state.fresh || !state.recent });
  });

  router.get("/:id", async (req, res) => {
    const state = await chain.state(pool);
    const listing = await getListing(pool, req.params.id);
    const current = await status(pool, listing, state);
    requireThat(current.state !== "closed", 404, "NOT_FOUND", "Oferta no disponible.");
    res.json(publicListing(listing, current.state, { stale: !state.fresh || !state.recent }));
  });
  router.use(auth);

  router.post("/", role("seller"), async (req, res) => {
    const token = uint256(req.body.tokenId, true);
    const price = uint256(req.body.priceWei, true);
    const id = randomUUID();
    await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      const state = await chain.state(db, true);
      const tokenId = decimal(token);
      const canonical = state.projection.tokens[tokenId];
      requireThat(actor.wallet && canonical?.owner === actor.wallet && !state.projection.active[tokenId],
        409, "TOKEN_UNAVAILABLE", "El NFT no se puede publicar desde esta billetera.");
      const property = await one(db, `SELECT p.id FROM properties p JOIN property_versions v ON v.property_id=p.id
        AND v.version=p.current_version WHERE p.property_key=? AND v.version_ref=? AND v.state='approved'`,
      [buffer(canonical.propertyKey), buffer(canonical.versionRef)]);
      requireThat(property, 409, "PROPERTY_UNAVAILABLE", "El NFT no tiene una ficha aprobada.");
      const reservation = await tokenReservation(db, token, state);
      if (reservation) available({ state: "reserved", reservation });
      // El bloqueo de la proyección se comparte con todos los escritores y el sincronizador.
      // Una oferta anclada a un bloque huérfano pierde vigencia sin sobrescribir su historial.
      for (const former of await rows(db, "SELECT id FROM listings WHERE token_id=? AND closed=FALSE", [token])) {
        const old = await getListing(db, former.id, true);
        requireThat((await status(db, old, state)).state === "closed", 409, "LISTING_EXISTS", "Ya existe una oferta disponible.");
      }
      await db.execute(`INSERT INTO listings(id,property_id,token_id,seller_id,price_wei,anchor_height,anchor_hash)
        VALUES(?,?,?,?,?,?,?)`, [id, property.id, token, actor.id, price, state.height, state.block_hash]);
      await audit(db, actor.id, "listing.publish", id);
    });
    res.status(201).json({ id, revision: 1 });
  });

  async function mutate(req, res, close) {
    await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      const state = await chain.state(db, true);
      const listing = await getListing(db, req.params.id, true);
      seller(listing, actor);
      available(await status(db, listing, state));
      if (!close || req.body.revision !== undefined) revision(listing, req.body.revision);
      if (close) await db.execute("UPDATE listings SET closed=TRUE WHERE id=?", [listing.id]);
      else await db.execute("UPDATE listings SET price_wei=?,revision=revision+1 WHERE id=?",
        [uint256(req.body.priceWei, true), listing.id]);
      await db.execute(`UPDATE purchase_requests SET state='superseded' WHERE listing_id=? AND revision=? AND state='pending'`,
        [listing.id, listing.revision]);
      await audit(db, actor.id, close ? "listing.close" : "listing.price", listing.id);
    });
    res.sendStatus(204);
  }

  router.patch("/:id", role("seller"), (req, res) => mutate(req, res, false));
  router.delete("/:id", role("seller"), (req, res) => mutate(req, res, true));

  router.post("/:id/requests", role("buyer"), async (req, res) => {
    const id = randomUUID();
    await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      const state = await chain.state(db, true);
      const listing = await getListing(db, req.params.id, true);
      available(await status(db, listing, state));
      revision(listing, req.body.revision);
      requireThat(actor.wallet && listing.seller_wallet !== actor.wallet, 409, "INVALID_BUYER", "Vincula una billetera distinta del vendedor.");
      await db.execute(`INSERT INTO purchase_requests(id,request_ref,listing_id,revision,buyer_id,buyer_wallet)
        VALUES(?,?,?,?,?,?)`, [id, buffer(opaque()), listing.id, listing.revision, actor.id, actor.wallet]);
      await audit(db, actor.id, "request.create", id);
    });
    res.status(201).json({ id });
  });
  return router;
}

export function requestRoutes(pool, chain) {
  const router = Router();
  router.use(auth, role("buyer", "seller"));
  router.get("/mine", async (req, res) => {
    const state = await chain.state(pool);
    const requests = await rows(pool, `SELECT r.id,r.listing_id,r.buyer_id,r.revision,r.state,l.seller_id
      FROM purchase_requests r JOIN listings l ON l.id=r.listing_id
      WHERE ${req.user.role === "buyer" ? "r.buyer_id" : "l.seller_id"}=? ORDER BY r.id LIMIT 100`, [req.user.id]);
    for (const request of requests) {
      request.direction = request.buyer_id === req.user.id ? "buy" : "sell";
      if (request.state !== "pending") continue;
      const listing = await getListing(pool, request.listing_id);
      const current = await status(pool, listing, state);
      request.title = listing.title;
      if (current.agreement) {
        request.state = current.requestId === request.id ? "accepted" : "superseded";
        if (request.state === "accepted") request.agreementId = current.agreement;
      } else if (current.reservation?.request_id === request.id) {
        request.state = "signing";
        request.expiresAt = Number(current.reservation.expires_epoch);
      } else if (listing.closed || request.revision !== listing.revision) request.state = "superseded";
    }
    res.json({ requests, stale: !state.fresh || !state.recent });
  });

  for (const [event, next] of [["withdraw", "withdrawn"], ["reject", "rejected"]]) {
    router.post(`/:id/${event}`, role(event === "withdraw" ? "buyer" : "seller"), async (req, res) => {
      await transaction(pool, async (db) => {
        const actor = await lockUser(db, req);
        const state = await chain.state(db, true);
        const target = await getRequest(db, req.params.id);
        const listing = await getListing(db, target.listing_id, true);
        const fresh = await getRequest(db, target.id);
        if (event === "withdraw") requireThat(fresh.buyer_id === actor.id, 404, "NOT_FOUND", "Solicitud no disponible.");
        else seller(listing, actor);
        const current = await status(db, listing, state);
        if (current.state === "closed" || current.reservation?.request_id === fresh.id) available(current);
        requireThat(fresh.state === "pending" && fresh.revision === listing.revision,
          409, "REQUEST_UNAVAILABLE", "Solicitud no disponible.");
        await db.execute("UPDATE purchase_requests SET state=? WHERE id=?", [next, fresh.id]);
        await audit(db, actor.id, "request." + next, fresh.id);
      });
      res.json({ state: next });
    });
  }

  router.post("/:id/acceptance-permit", role("seller"), async (req, res) => {
    const result = await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      const state = await chain.state(db, true);
      const requested = await getRequest(db, req.params.id);
      const listing = await getListing(db, requested.listing_id, true);
      const target = await getRequest(db, requested.id);
      seller(listing, actor);
      const response = (terms, signature) => ({ terms, signature, chainId: chain.chainId, verifyingContract: chain.market });
      const current = await status(db, listing, state);
      if (current.reservation?.listing_id === listing.id && current.reservation.request_id === target.id) {
        return response(object(current.reservation.terms), current.reservation.signature);
      }
      available(current);
      requireThat(target.state === "pending" && target.revision === listing.revision,
        409, "REQUEST_UNAVAILABLE", "Solicitud cerrada u obsoleta.");
      const buyer = await one(db, "SELECT wallet,active FROM users WHERE id=?", [target.buyer_id]);
      requireThat(buyer?.active && buyer.wallet === target.buyer_wallet && buyer.wallet !== actor.wallet,
        409, "BUYER_UNAVAILABLE", "La cuenta compradora no puede operar.");
      const terms = { tokenId: decimal(listing.token_id), seller: actor.wallet, buyer: buyer.wallet,
        priceWei: decimal(listing.price_wei), requestRef: hex(target.request_ref),
        listingRevision: listing.revision, nonce: opaque(), sigExpiry: Number(state.block_time) + 300 };
      const signature = await chain.signAcceptance(terms);
      await db.execute("INSERT INTO acceptance_permits VALUES(?,?,?,?,?,?,?,?)",
        [buffer(terms.nonce), listing.id, target.id, state.height, state.block_hash, terms.sigExpiry, JSON.stringify(terms), signature]);
      await audit(db, actor.id, "request.reserve", target.id);
      return response(terms, signature);
    });
    res.json(result);
  });
  return router;
}

export function agreementRoutes(pool, chain) {
  const router = Router();
  router.use(auth, role("buyer", "seller"));
  router.get("/", async (req, res) => {
    const state = await chain.state(pool);
    const wallet = req.user.wallet;
    const agreements = wallet ? Object.entries(state.projection.sales)
      .filter(([, agreement]) => agreement[req.user.role] === wallet)
      .reverse().slice(0, 100).map(([id, agreement]) => ({ id, ...agreement })) : [];
    res.json({ agreements, creditWei: state.projection.credits[wallet] || "0", stale: !state.fresh || !state.recent });
  });
  router.get("/:id", auth, async (req, res) => {
    uint256(req.params.id, true);
    const state = await chain.state(pool);
    const agreement = state.projection.sales[req.params.id];
    requireThat(agreement && req.user.wallet && agreement[req.user.role] === req.user.wallet,
      404, "NOT_FOUND", "Acuerdo no disponible.");
    const fresh = state.fresh && state.recent;
    const expired = Number(state.block_time) >= Number(agreement.expiresAt);
    const actions = [];
    if (fresh) {
      if (agreement.state === "waiting" && !expired) {
        actions.push("cancel");
        if (req.user.wallet === agreement.buyer) actions.push("deposit");
      }
      if (agreement.state === "funded" && !expired) actions.push("settle");
      if (["waiting", "funded"].includes(agreement.state) && expired) actions.push("expire");
      if (BigInt(state.projection.credits[req.user.wallet] || "0") > 0n) actions.push("withdraw");
    }
    res.json({ ...agreement, blockTime: Number(state.block_time), creditWei: state.projection.credits[req.user.wallet] || "0", actions, stale: !fresh });
  });
  return router;
}
