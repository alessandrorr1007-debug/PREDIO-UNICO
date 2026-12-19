import { randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Router } from "express";
import { audit, one, rows, transaction } from "../db.js";
import { hash, requireThat, text } from "../http.js";

const scrypt = promisify(scryptCallback);
const options = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const dummy = `${"00".repeat(16)}:${"00".repeat(64)}`;

export async function passwordHash(password) {
  requireThat(typeof password === "string" && password.length >= 12 && password.length <= 128,
    400, "INVALID_PASSWORD", "La contraseña debe tener entre 12 y 128 caracteres.");
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scrypt(password, salt, 64, options)).toString("hex")}`;
}

export async function verifyPassword(password, stored = dummy) {
  if (typeof password !== "string" || password.length > 128) return false;
  const [salt, expected] = stored.split(":").map((value) => Buffer.from(value, "hex"));
  return timingSafeEqual(await scrypt(password, salt, 64, options), expected);
}

export function emailAddress(value) {
  const email = text(value, 254).toLowerCase();
  requireThat(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 400, "INVALID_EMAIL", "Correo inválido.");
  return email;
}

function sessionToken(req, cookie) {
  const value = req.headers.cookie?.split(/;\s*/).find(pair => pair.startsWith(cookie + "="))?.slice(cookie.length + 1);
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
}

const effectiveRole = "CASE WHEN u.role='user' THEN COALESCE(c.profile,'unassigned') ELSE u.role END AS role";
const profileJoin = " LEFT JOIN commercial_profiles c ON c.user_id=u.id ";
function commercialRole(input) {
  requireThat(["buyer", "seller"].includes(input), 400, "INVALID_ROLE", "Selecciona comprador o vendedor.");
  return input;
}

export function loadSession(pool, cookie = "predio_session") {
  return async (req, _res, next) => {
    const token = sessionToken(req, cookie);
    if (token) {
      req.sessionHash = hash(token);
      req.user = await one(pool, `SELECT u.id,u.email,${effectiveRole},u.wallet FROM sessions s JOIN users u ON u.id=s.user_id ${profileJoin}
        WHERE s.id_hash=? AND s.expires_at>UTC_TIMESTAMP(6) AND u.active=TRUE`, [req.sessionHash]);
    }
    next();
  };
}

export function auth(req, _res, next) {
  requireThat(req.user, 401, "AUTH_REQUIRED", "Inicia sesión.");
  next();
}

export function role(...expected) {
  return (req, _res, next) => {
    requireThat(expected.includes(req.user?.role), 403, "FORBIDDEN", "Rol sin permiso.");
    next();
  };
}

export async function lockUser(db, req) {
  const user = await one(db, "SELECT * FROM users WHERE id=? FOR UPDATE", [req.user.id]);
  const session = await one(db, "SELECT user_id FROM sessions WHERE id_hash=? AND expires_at>UTC_TIMESTAMP(6)", [req.sessionHash]);
  requireThat(user?.active && session?.user_id === user.id, 401, "AUTH_REQUIRED", "La sesión ya no está activa.");
  const current = user.role === "user" ? (await one(db, "SELECT profile FROM commercial_profiles WHERE user_id=?", [user.id]))?.profile ?? "unassigned" : user.role;
  requireThat(current === req.user.role, 403, "FORBIDDEN", "Los permisos cambiaron. Actualiza la sesión.");
  return user;
}

export function rateLimit(limit, windowMs, keyFor = req => req.ip) {
  const entries = new Map();
  let sweepAt = 0;
  return (req, _res, next) => {
    const now = Date.now();
    if (now >= sweepAt) {
      for (const [key, item] of entries) if (item.until <= now) entries.delete(key);
      sweepAt = now + windowMs;
    }
    const key = keyFor(req);
    let item = entries.get(key);
    if (!item || item.until <= now) {
      item = { count: 0, until: now + windowMs };
      entries.set(key, item);
    }
    requireThat(++item.count <= limit, 429, "RATE_LIMIT", "Demasiados intentos. Intenta más tarde.");
    next();
  };
}

export function authRoutes(pool, secure, cookie = "predio_session") {
  const router = Router();
  const credentialsLimit = rateLimit(15, 60000);
  const attributes = { httpOnly: true, sameSite: "lax", secure, path: "/api/v1" };
  router.post("/register", credentialsLimit, async (req, res) => {
    const profile = commercialRole(req.body.role);
    const email = emailAddress(req.body.email);
    const encoded = await passwordHash(req.body.password);
    const id = randomUUID();
    await transaction(pool, async (db) => {
      await db.execute("INSERT INTO users(id,email,password_hash) VALUES(?,?,?)", [id, email, encoded]);
      await db.execute("INSERT INTO commercial_profiles VALUES(?,?)", [id, profile]);
      await audit(db, id, "account.register", id);
    });
    res.status(201).json({ id });
  });
  router.post("/profile", auth, role("unassigned"), async (req, res) => {
    const profile = commercialRole(req.body.role);
    await transaction(pool, async (db) => {
      const user = await lockUser(db, req);
      await db.execute("INSERT INTO commercial_profiles VALUES(?,?)", [user.id, profile]);
      await audit(db, user.id, "profile." + profile, user.id);
    });
    res.sendStatus(204);
  });
  router.post("/login", credentialsLimit, async (req, res) => {
    const user = await one(pool, "SELECT * FROM users WHERE email=?", [emailAddress(req.body.email)]);
    const valid = await verifyPassword(req.body.password, user?.password_hash);
    requireThat(valid && user?.active, 401, "INVALID_CREDENTIALS", "Credenciales inválidas.");
    const token = randomBytes(32).toString("base64url");
    const account = await transaction(pool, async (db) => {
      const current = await one(db, "SELECT u.id,u.email,u.active,u.wallet," + effectiveRole + ",u.password_hash FROM users u" + profileJoin + "WHERE u.id=? FOR UPDATE OF u", [user.id]);
      requireThat(current?.active && current.password_hash === user.password_hash, 401, "INVALID_CREDENTIALS", "Credenciales inválidas.");
      if (req.sessionHash) await db.execute("DELETE FROM sessions WHERE id_hash=?", [req.sessionHash]);
      await db.execute("INSERT INTO sessions VALUES(?,?,UTC_TIMESTAMP(6)+INTERVAL 8 HOUR)", [hash(token), user.id]);
      await audit(db, user.id, "session.login", user.id);
      return { id: current.id, email: current.email, role: current.role, wallet: current.wallet };
    });
    res.cookie(cookie, token, { ...attributes, maxAge: 8 * 3600000 }).json(account);
  });
  router.post("/logout", auth, async (req, res) => {
    await transaction(pool, async (db) => {
      await db.execute("DELETE FROM sessions WHERE id_hash=?", [req.sessionHash]);
      await audit(db, req.user.id, "session.logout", req.user.id);
    });
    res.clearCookie(cookie, attributes).sendStatus(204);
  });
  return router;
}

export function accountAdmin(pool) {
  const router = Router();
  router.post("/validators", auth, role("admin"), rateLimit(10, 60000), async (req, res) => {
    requireThat(Object.keys(req.body).every(key => ["email", "password"].includes(key)),
      400, "INVALID_FIELDS", "Solo se admiten correo y contraseña.");
    const email = emailAddress(req.body.email);
    const encoded = await passwordHash(req.body.password);
    const id = randomUUID();
    await transaction(pool, async db => {
      const admin = await lockUser(db, req);
      requireThat(admin.role === "admin", 403, "FORBIDDEN", "Rol sin permiso.");
      await db.execute("INSERT INTO users(id,email,password_hash,role) VALUES(?,?,?,'validator')", [id,email,encoded]);
      await audit(db, admin.id, "validator.create", id);
    });
    res.status(201).json({ id });
  });
  router.get("/users", async (_req, res) => res.json(await rows(pool,
    "SELECT u.id,u.email,u.wallet," + effectiveRole + ",u.active FROM users u" + profileJoin + "ORDER BY u.created_at DESC LIMIT 100")));
  router.patch("/users/:id/status", async (req, res) => {
    const { active } = req.body;
    requireThat(typeof active === "boolean" && req.params.id !== req.user.id, 400, "INVALID_STATUS", "Estado inválido.");
    await transaction(pool, async (db) => {
      const admin = await lockUser(db, req);
      requireThat(admin.role === "admin", 403, "FORBIDDEN", "Rol sin permiso.");
      const user = await one(db, "SELECT role FROM users WHERE id=? FOR UPDATE", [req.params.id]);
      requireThat(user && user.role !== "admin", 404, "NOT_FOUND", "Cuenta no disponible.");
      await db.execute("UPDATE users SET active=? WHERE id=?", [active, req.params.id]);
      if (!active) await db.execute("DELETE FROM sessions WHERE user_id=?", [req.params.id]);
      await audit(db, admin.id, active ? "account.enable" : "account.suspend", req.params.id);
    });
    res.sendStatus(204);
  });
  router.get("/audit", async (_req, res) => res.json(await rows(pool,
    "SELECT actor,action,entity,created_at FROM audit_log ORDER BY id DESC LIMIT 100")));
  return router;
}

