import { installPassports } from "./routes/passports.js";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import express from "express";
import { one, transaction } from "./db.js";
import { hashPattern, HttpError, requireThat } from "./http.js";
import { accountAdmin, auth, authRoutes, loadSession, lockUser, rateLimit, role } from "./services/auth.js";
import { walletRoutes } from "./routes/wallet.js";
import { documentRoutes, propertyRoutes, reviewAdmin, reviewRoutes } from "./routes/properties.js";
import { agreementRoutes, listingRoutes, requestRoutes } from "./routes/market.js";
import { geometryRoutes } from "./routes/geometry.js";

const projectFile = (path) => fileURLToPath(new URL("../" + path, import.meta.url));

export function createApp({ pool, config, chain }) {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.set({ "X-Request-ID": req.requestId, "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store", "X-Frame-Options": "DENY" });
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      const origin = req.get("Origin");
      requireThat(req.get("X-Predio-Request") === "1" && (!origin || origin === (config.uiOrigin ?? config.origin)), 403,
        "CSRF", "Solicitud sin protección de origen.");
    }
    next();
  });
  for (const directory of ["css", "js", "assets"]) {
    app.use("/ui/" + directory, express.static(projectFile("frontend/" + directory), { index: false, redirect: false }));
  }
  app.get("/ui/vendor/ethers.js", (_req, res) => res.sendFile(projectFile("node_modules/ethers/dist/ethers.min.js")));
  app.use("/ui/vendor/leaflet", express.static(projectFile("node_modules/leaflet/dist"), { index: false, redirect: false }));
  app.get("/ui/vendor/turf.js", (_req, res) => res.sendFile(projectFile("node_modules/@turf/turf/turf.min.js")));
  app.get("/", (_req, res) => res.sendFile(projectFile("frontend/pages/index.html")));
  // All local users share loopback. Keep a ceiling before session lookup
  // and separate authenticated budgets using only server-verified IDs.
  const requests = rateLimit(300, 60000, req => req.user ? "user:"+req.user.id : "ip:"+req.ip);
  app.use(rateLimit(1200, 60000), express.json({ limit: "32kb" }), (req, _res, next) => {
    req.body ??= {};
    next();
  });
  app.use(["/pasaporte","/metadata","/api/v1/passports","/api/v1/metadata"], requests);
  installPassports(app, pool, config, chain);
  const api = express.Router();
  const cookie = config.sepoliaV2 ? "predio_sepolia_v2_session" :
    chain.chainId === 11155111 ? "predio_sepolia_session" : "predio_session";
  api.use(loadSession(pool, cookie), requests);
  api.use("/auth", authRoutes(pool, (config.uiOrigin ?? config.origin).startsWith("https:"), cookie));
  api.get("/me", auth, (req, res) => res.json(req.user));
  api.use("/wallet", walletRoutes(pool, config, chain));
  api.use("/properties", propertyRoutes(pool, config, chain));
  api.use("/geometry", geometryRoutes(pool, config, chain));
  api.use("/documents", documentRoutes(pool, config, chain));
  api.use("/review", reviewRoutes(pool, chain));
  api.use("/listings", listingRoutes(pool, chain));
  api.use("/requests", requestRoutes(pool, chain));
  api.use("/agreements", agreementRoutes(pool, chain));
  api.use("/admin", auth, role("admin"), accountAdmin(pool), reviewAdmin(pool, chain));
  api.get("/admin/sync", auth, role("admin"), async (_req, res) => {
    const state = await chain.state(pool);
    res.json({ stale: !state.fresh || !state.recent, height: state.height, blockHash: state.block_hash });
  });
  api.get("/chain/config", (_req, res) => res.json({ chainId: chain.chainId, nft: chain.nft, market: chain.market }));
  api.get("/chain/wallet", auth, async (req, res) => {
    requireThat(chain.chainId === 11155111 && req.user.wallet, 409, "WALLET_REQUIRED", "Vincula una cuenta de Sepolia.");
    res.json(await chain.walletInfo(req.user.wallet));
  });
  for (const name of ["PredioNFT", "PredioMarketplace"]) {
    api.get("/chain/abi/" + name, (_req, res) => res.sendFile(projectFile("deployments/abi/" + name + ".json")));
  }
  api.get("/health", async (_req, res) => {
    const state = await chain.state(pool);
    const stale = !state.fresh || !state.recent;
    res.json({ database: "ok", chainId: chain.chainId, stale, height: state.height });
  });
  api.post("/transactions", auth, async (req, res) => {
    const { hash } = req.body;
    requireThat(typeof hash === "string" && hashPattern.test(hash), 400, "INVALID_HASH", "Hash inválido.");
    await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      requireThat(actor.wallet, 409, "WALLET_REQUIRED", "Vincula una billetera.");
      await db.execute("INSERT IGNORE INTO transaction_hints(tx_hash,user_id,wallet) VALUES(?,?,?)",
        [hash.toLowerCase(), actor.id, actor.wallet]);
    });
    res.status(202).json({ hash: hash.toLowerCase() });
  });
  api.get("/transactions/:hash", auth, async (req, res) => {
    const hint = await one(pool, "SELECT tx_hash,wallet FROM transaction_hints WHERE tx_hash=? AND user_id=?",
      [req.params.hash.toLowerCase(), req.user.id]);
    requireThat(hint, 404, "NOT_FOUND", "Transacción no disponible.");
    res.json({ hash: hint.tx_hash, state: await chain.transactionStatus(pool, hint.tx_hash, hint.wallet) });
  });
  app.use("/api/v1", api);
  app.use((_req, _res, next) => next(new HttpError(404, "NOT_FOUND", "Ruta no disponible.")));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    let safe = error instanceof HttpError ? error : null;
    if (!safe && (error.code === "LIMIT_FILE_SIZE" || error.type === "entity.too.large")) {
      safe = new HttpError(413, "TOO_LARGE", "La carga excede el tamaño permitido.");
    }
    if (!safe && (error.name === "MulterError" || error.type === "entity.parse.failed")) {
      safe = new HttpError(400, "INVALID_BODY", "Cuerpo de solicitud inválido.");
    }
    if (!safe && error.code === "ER_DUP_ENTRY") safe = new HttpError(409, "DUPLICATE", "El registro ya existe.");
    if (!safe && ["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"].includes(error.code)) {
      safe = new HttpError(409, "CONCURRENT_CHANGE", "La operación cambió concurrentemente. Reintenta.");
    }
    if (!safe) {
      config.onError?.({ requestId: req.requestId, code: String(error.code || "INTERNAL") });
      safe = new HttpError(503, "SERVICE_ERROR", "Servicio temporalmente no disponible.");
    }
    res.status(safe.status).json({ error: { code: safe.code, message: safe.message,
      requestId: req.requestId, ...(safe.details && { details: safe.details }) } });
  });
  return app;
}
