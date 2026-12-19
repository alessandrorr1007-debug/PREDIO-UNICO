import { createHash, createHmac, randomUUID } from "node:crypto";
import { mkdir, open, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Router } from "express";
import multer from "multer";
import { audit, one, rows, transaction } from "../db.js";
import { buffer, hex, opaque, requireThat, text, version } from "../http.js";
import { auth, lockUser, role } from "../services/auth.js";

import { freeze } from "../services/integrity.js";
import { findOverlaps, geometryHash, normalizePolygon } from "../services/geometry.js";

const checklistItems = ["documental", "geografica", "identidad", "colindancias"];
const lookup = `SELECT p.id,p.owner_id,p.property_key,p.current_version,v.version_ref,v.state,v.validator_id,
 v.recipient,v.title,v.summary,v.area,v.zone,v.possible_alias,v.geometry,v.geometry_hash,v.area_calc FROM properties p JOIN property_versions v
 ON v.property_id=p.id AND v.version=p.current_version`;
const kinds = ["titulo", "plano", "memoria", "identidad", "colindancias"];
const documentQuery = `SELECT d.id,d.version,d.bytes,d.kind,LOWER(HEX(d.sha256)) sha256,r.actor,r.decision,r.reason
 FROM property_documents d LEFT JOIN document_reviews r ON r.id=(
 SELECT MAX(id) FROM document_reviews WHERE document_id=d.id) WHERE d.property_id=?`;
const limit = 10 * 1024 * 1024;
const jurisdictions = new Set(["TRUJILLO-DEMO", "LIMA-DEMO", "PIURA-DEMO"]);

function normalize(value, max) {
  return text(value, max).normalize("NFKC").trim().toUpperCase();
}

function identify(input, secret) {
  requireThat(Array.isArray(input) && input.length >= 1 && input.length <= 2, 400, "INVALID_CODES", "Ingresa uno o dos identificadores.");
  const ids = input.map((item) => {
    const kind = item?.kind;
    const format = { registry: ["REG-DEMO", /^REG-\d{8}$/], cadastre: ["CAT-DEMO", /^CAT-\d{8}$/] };
    requireThat(kind === "registry" || kind === "cadastre", 400, "INVALID_CODE", "Clase de identificador inválida.");
    const authority = normalize(item.authority, 40);
    const jurisdiction = normalize(item.jurisdiction, 40);
    const code = normalize(item.code, 128);
    requireThat(authority === format[kind][0] && jurisdictions.has(jurisdiction) && format[kind][1].test(code),
      400, "INVALID_CODE", "Código, autoridad o jurisdicción académica inválidos.");
    return { kind, authority, jurisdiction, code };
  });
  requireThat(new Set(ids.map((item) => item.kind)).size === ids.length, 400, "INVALID_CODES", "Cada clase admite un solo código.");
  ids.sort((a, b) => a.kind === "registry" ? -1 : b.kind === "registry" ? 1 : 0);
  function digest(domain, { kind, authority, jurisdiction, code }) {
    return createHmac("sha256", secret).update(JSON.stringify([domain, kind, authority, jurisdiction, code])).digest();
  }
  return { key: digest("property-v1", ids[0]), aliases: ids.map((item) => ({ ...item, digest: digest("lookup-v1", item) })) };
}

function card(body) {
  const area = String(body.area ?? "");
  requireThat(/^\d{1,10}(\.\d{1,2})?$/.test(area) && Number(area) > 0,
    400, "INVALID_AREA", "Área inválida.");
  return [text(body.title, 120), text(body.summary, 1000), area, text(body.zone, 80)];
}

async function current(db, id, lock = false) {
  const found = await one(db, lookup + " WHERE p.id=?" + (lock ? " FOR UPDATE" : ""), [id]);
  requireThat(found, 404, "NOT_FOUND", "Expediente no disponible.");
  return found;
}

function owner(property, user) {
  requireThat(property.owner_id === user.id, 404, "NOT_FOUND", "Expediente no disponible.");
}

function reviewer(property, user) {
  requireThat(user.role === "validator" && property.validator_id === user.id && property.owner_id !== user.id,
    404, "NOT_FOUND", "Expediente no asignado.");
}

function checkVersion(property, expected) {
  requireThat(property.current_version === version(expected), 409, "STALE_VERSION", "La versión cambió.");
}

function view(property) {
  const { property_key, version_ref, geometry_hash, owner_id, validator_id, ...data } = property;
  return data;
}

function pdf(file) {
  requireThat(file && file.mimetype === "application/pdf" && /^%PDF-[12]\.\d[\r\n]/.test(file.buffer.subarray(0, 12).toString("latin1"))
    && /%%EOF\s*$/.test(file.buffer.subarray(-1024).toString("latin1")),
  400, "INVALID_PDF", "Adjunta un PDF válido.");
  return file.buffer;
}

export function propertyRoutes(pool, config, chain) {
  const router = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: limit, files: 1, fields: 2, parts: 4 } });
  router.use(auth, (req, res, next) => {
    if (req.method === "GET" && req.path === "/mine") return role("buyer", "seller")(req, res, next);
    if (req.method === "GET") return role("seller", "validator")(req, res, next);
    return role("seller")(req, res, next);
  });

  router.post("/", async (req, res) => {
    const { key, aliases } = identify(req.body.identifiers, config.propertySecret);
    const fields = card(req.body);
    const id = randomUUID();
    await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      await db.execute("INSERT INTO properties(id,owner_id,property_key) VALUES(?,?,?)", [id, actor.id, key]);
      for (const item of aliases) {
        await db.execute("INSERT INTO property_identifiers VALUES(?,?,?,?,?,?)",
          [item.digest, id, item.kind, item.authority, item.jurisdiction, item.code]);
      }
      await db.execute(`INSERT INTO property_versions(property_id,version,version_ref,title,summary,area,zone)
        VALUES(?,1,?,?,?,?,?)`, [id, buffer(opaque()), ...fields]);
      await audit(db, actor.id, "property.create", id);
    });
    res.status(201).json({ id, version: 1 });
  });

  router.get("/mine", async (req, res) => {
    const state = await chain.state(pool);
    const owned = req.user.role !== "seller" ? [] : await rows(pool, lookup + " WHERE p.owner_id=? ORDER BY p.id LIMIT 100", [req.user.id]);
    const tokens = Object.entries(state.projection.tokens).filter(([, token]) => req.user.wallet && token.owner === req.user.wallet);
    const titles = [];
    for (const [tokenId, token] of tokens.slice(0, 100)) {
      const property = await one(pool, `SELECT p.id,v.title,v.summary,v.area,v.zone FROM properties p
        JOIN property_versions v ON v.property_id=p.id WHERE p.property_key=? AND v.version_ref=?`,
      [buffer(token.propertyKey), buffer(token.versionRef)]);
      if (property) titles.push({ ...property, tokenId });
    }
    res.json({ properties: owned.map(view), tokens: titles, stale: !state.fresh || !state.recent });
  });

  router.get("/:id", async (req, res) => {
    const property = await current(pool, req.params.id);
    const isOwner = req.user.role === "seller" && property.owner_id === req.user.id;
    const state = await chain.state(pool);
    if (!isOwner) {
      reviewer(property, req.user);
      requireThat(state.fresh && state.recent && state.projection.validators[req.user.wallet]?.active,
        403, "REVIEW_UNAVAILABLE", "Acceso de revisión sin vigencia verificable.");
    }
    const [documents, decisions] = await Promise.all([
      rows(pool, documentQuery, [property.id]),
      rows(pool, "SELECT version,decision,reason,created_at FROM reviews WHERE property_id=? ORDER BY id", [property.id]),
    ]);
    const key = hex(property.property_key);
    const approval = state.projection.approvals[key];
    const validator = approval && state.projection.validators[approval.validator];
    const approvedOnChain = Boolean(validator?.active && approval.epoch === validator.epoch &&
      approval.versionRef === hex(property.version_ref) && approval.recipient === property.recipient);
    res.json({ ...view(property), approvedOnChain, tokenId: state.projection.properties[key] ?? null,
      stale: !state.fresh || !state.recent,
      documents: documents.filter(doc => isOwner || doc.version === property.current_version).map(({ actor, ...doc }) => doc), decisions });
  });

  router.patch("/:id/draft", async (req, res) => {
    const fields = card(req.body);
    await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      const property = await current(db, req.params.id, true);
      owner(property, actor);
      checkVersion(property, req.body.version);
      requireThat(property.state === "draft", 409, "INVALID_STATE", "El expediente no está en borrador.");
      await db.execute(`UPDATE property_versions SET title=?,summary=?,area=?,zone=? WHERE property_id=? AND version=?`,
        [...fields, property.id, property.current_version]);
      await audit(db, actor.id, "property.edit", property.id);
    });
    res.sendStatus(204);
  });

  router.post("/:id/documents", upload.single("document"), async (req, res) => {
    const data = pdf(req.file);
    const { kind } = req.body;
    requireThat(kinds.includes(kind), 400, "INVALID_KIND", "Indica el tipo de documento.");
    const digest = createHash("sha256").update(data).digest();
    const expected = Number(req.body.version);
    const id = randomUUID();
    const key = randomUUID();
    const pathname = join(config.storage, key);
    const temp = pathname + ".tmp";
    await mkdir(config.storage, { recursive: true });
    try {
      await transaction(pool, async (db) => {
        const actor = await lockUser(db, req);
        const property = await current(db, req.params.id, true);
        owner(property, actor);
        checkVersion(property, expected);
        requireThat(property.state === "draft", 409, "INVALID_STATE", "El expediente no está en borrador.");
        const { count } = await one(db, "SELECT COUNT(*) AS count FROM property_documents WHERE property_id=? AND version=?",
          [property.id, expected]);
        requireThat(count < 5, 409, "DOCUMENT_LIMIT", "El expediente admite hasta cinco PDF.");
        const previous = await one(db, documentQuery + " AND d.version=? AND d.kind=?", [property.id, expected - 1, kind]);
        if (previous?.decision === "observado") requireThat(previous.sha256 !== digest.toString("hex"),
          409, "DOCUMENT_UNCHANGED", "Reemplaza el documento observado.");
        requireThat(!await one(db, documentQuery + " AND d.version=? AND d.kind=?", [property.id, expected, kind]),
          409, "DUPLICATE_KIND", "Ya se adjuntó este tipo.");
        await writeFile(temp, data, { flag: "wx", mode: 0o600 });
        await rename(temp, pathname);
        await db.execute("INSERT INTO property_documents(id,property_id,version,storage_key,bytes,kind,sha256) VALUES(?,?,?,?,?,?,?)",
          [id, property.id, expected, key, data.length, kind, digest]);
        if (previous?.decision === "observado") await db.execute(
          "INSERT INTO document_reviews(document_id,actor,decision,reason) VALUES(?,?,'subsanado',?)",
          [id, actor.id, "Reemplaza el documento observado de la versión anterior."]);
        await audit(db, actor.id, "document.upload", property.id);
      });
    } catch (error) {
      await unlink(temp).catch(() => {});
      const committed = await one(pool, "SELECT id FROM property_documents WHERE id=?", [id]).catch(() => ({ unknown: true }));
      if (!committed) await unlink(pathname).catch(() => {});
      throw error;
    }
    res.status(201).json({ id, kind, sha256: digest.toString("hex") });
  });

  router.post("/:id/submit", async (req, res) => {
    await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      await one(db, "SELECT id FROM chain_state WHERE id=1 FOR UPDATE");
      const property = await current(db, req.params.id, true);
      owner(property, actor);
      checkVersion(property, req.body.version);
      requireThat(property.state === "draft" && actor.wallet, 409, "INVALID_STATE", "Vincula una billetera y prepara el borrador.");
      const documents = await rows(db, documentQuery + " AND d.version=?", [property.id, property.current_version]);
      requireThat(kinds.every(kind => documents.some(doc => doc.kind === kind)), 409, "DOCUMENT_REQUIRED", "Adjunta los cinco tipos de PDF.");
      await freeze(db, config.storage, property);
      const possible = await one(db, `SELECT p.id FROM properties p JOIN property_versions v
        ON v.property_id=p.id AND v.version=p.current_version
        WHERE p.id<>? AND v.state IN ('review','approved') AND v.area=? AND v.zone=? LIMIT 1`,
      [property.id, property.area, property.zone]);
      await db.execute(`UPDATE property_versions SET state='review',recipient=?,possible_alias=? WHERE property_id=? AND version=?`,
        [actor.wallet, Boolean(possible), property.id, property.current_version]);
      await audit(db, actor.id, "property.submit", property.id);
    });
    res.json({ state: "review" });
  });

  router.post("/:id/revise", async (req, res) => {
    const next = await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      const property = await current(db, req.params.id, true);
      owner(property, actor);
      checkVersion(property, req.body.version);
      requireThat(property.state === "observed", 409, "INVALID_STATE", "Solo un expediente observado admite subsanación.");
      const next = property.current_version + 1;
      await db.execute(`INSERT INTO property_versions(property_id,version,version_ref,title,summary,area,zone)
        VALUES(?,?,?,?,?,?,?)`, [property.id, next, buffer(opaque()), property.title, property.summary, property.area, property.zone]);
      await db.execute("UPDATE properties SET current_version=? WHERE id=?", [next, property.id]);
      await audit(db, actor.id, "property.revise", property.id);
      return next;
    });
    res.status(201).json({ version: next });
  });
  return router;
}

export function documentRoutes(pool, config, chain) {
  const router = Router();
  router.get("/:id", auth, async (req, res, next) => {
    const doc = await one(pool, `SELECT d.*,p.owner_id,v.validator_id FROM property_documents d JOIN properties p ON p.id=d.property_id
      JOIN property_versions v ON v.property_id=d.property_id AND v.version=d.version WHERE d.id=?`, [req.params.id]);
    requireThat(doc && ((req.user.role === "seller" && doc.owner_id === req.user.id) || (req.user.role === "validator" && doc.validator_id === req.user.id)),
      404, "NOT_FOUND", "Documento no disponible.");
    if (doc.owner_id !== req.user.id) {
      const state = await chain.state(pool);
      requireThat(state.fresh && state.recent && state.projection.validators[req.user.wallet]?.active,
        403, "REVIEW_UNAVAILABLE", "Acceso de revisión sin vigencia verificable.");
    }
    let handle;
    try { handle = await open(join(config.storage, doc.storage_key), "r"); } catch (error) {
      if (error.code !== "ENOENT") throw error;
      requireThat(false, 404, "NOT_FOUND", "Documento no disponible.");
    }
    res.attachment("documento.pdf").type("application/pdf").set("Cache-Control", "private, no-store");
    const stream = handle.createReadStream();
    res.on("close", () => stream.destroy());
    stream.on("error", next).pipe(res);
  });
  return router;
}

async function activeReview(db, chain, req) {
  const actor = await lockUser(db, req);
  const state = await chain.state(db, true);
  const property = await current(db, req.params.id, true);
  reviewer(property, actor);
  if (req.method !== "GET") checkVersion(property, req.body.version);
  requireThat(state.fresh && state.recent && state.projection.validators[actor.wallet]?.active,
    403, "REVIEW_UNAVAILABLE", "Validador sin vigencia.");
  requireThat(property.state === "review", 409, "INVALID_STATE", "Expediente fuera de revisión.");
  return { actor, property };
}

async function checklist(db, property) {
  const args = [property.id, property.current_version];
  const saved = await rows(db, "SELECT item,checked,note FROM review_checklist WHERE property_id=? AND version=? AND actor=?",
    [...args, property.validator_id]);
  const docs = await rows(db, documentQuery + " AND d.version=?", args);
  const accepted = docs.filter(doc => doc.decision === "aceptado" && doc.actor === property.validator_id).map(doc => doc.kind);
  const items = checklistItems.map(item => {
    const entry = saved.find(row => row.item === item);
    return { item, checked: Boolean(entry?.checked), note: entry?.note ?? "" };
  });
  return { version: property.current_version, items, accepted,
    complete: items.every(entry => entry.checked) && kinds.every(kind => accepted.includes(kind)) };
}

async function requireApproval(db, property, actor, body) {
  requireThat((await checklist(db, property)).complete, 409, "CHECKLIST_INCOMPLETE", "Completa la lista y acepta los cinco documentos.");
  const valid = property.geometry && Number(property.area_calc) > 0 && property.geometry_hash?.equals(
    geometryHash(normalizePolygon(property.geometry)));
  requireThat(valid, 409, "GEO_OVERLAP_UNRESOLVED", "Falta una delimitación válida.");
  const overlaps = await findOverlaps(db, property.id, normalizePolygon(property.geometry));
  for (const { propertyId } of overlaps) {
    const resolution = body.geoResolutions?.[propertyId];
    requireThat(typeof resolution === "string" && resolution.trim(), 409, "GEO_OVERLAP_UNRESOLVED",
      "Resuelve cada superposición.", overlaps);
    await db.execute("INSERT INTO reviews(property_id,version,actor,decision,reason) VALUES(?,?,?,'geo_resolved',?)",
      [property.id, property.current_version, actor.id, propertyId + " " + text(resolution, 963)]);
  }
}

export function reviewRoutes(pool, chain) {
  const router = Router();
  router.use(auth, role("validator"));
  router.get("/queue", async (req, res) => {
    const state = await chain.state(pool);
    requireThat(state.fresh && state.recent && state.projection.validators[req.user.wallet]?.active,
      403, "REVIEW_UNAVAILABLE", "Acceso de revisión sin vigencia verificable.");
    res.json((await rows(pool, lookup +
      " WHERE v.validator_id=? AND v.state IN ('review','approved') ORDER BY p.id LIMIT 100", [req.user.id])).map(view));
  });

  router.route("/:id/checklist").get(handleChecklist).put(handleChecklist);
  async function handleChecklist(req, res) {
    const result = await transaction(pool, async db => {
      const { actor, property } = await activeReview(db, chain, req);
      if (req.method === "PUT") {
        const { items } = req.body;
        requireThat(Array.isArray(items) && items.length && items.length <= checklistItems.length,
          400, "INVALID_CHECKLIST", "Indica los controles revisados.");
        for (const entry of items) {
          requireThat(checklistItems.includes(entry?.item) && typeof entry.checked === "boolean",
            400, "INVALID_CHECKLIST", "Control inválido.");
          const values = [entry.checked, text(entry.note ?? "", 500, 0), actor.id];
          await db.execute(`INSERT INTO review_checklist(property_id,version,item,checked,note,actor)
            VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE checked=?,note=?,actor=?`,
          [property.id, property.current_version, entry.item, ...values, ...values]);
        }
        await audit(db, actor.id, "review.checklist", property.id);
      }
      return checklist(db, property);
    });
    res.json(result);
  }

  router.post("/:id/documents/:documentId", async (req, res) => {
    const { decision } = req.body;
    requireThat(["observado", "aceptado"].includes(decision), 400, "INVALID_DECISION", "Decisión inválida.");
    const reason = decision === "aceptado" && !req.body.reason ? "" : text(req.body.reason, 1000);
    await transaction(pool, async db => {
      const { actor, property } = await activeReview(db, chain, req);
      const doc = await one(db, documentQuery + " AND d.version=? AND d.id=?",
        [property.id, property.current_version, req.params.documentId]);
      requireThat(doc, 404, "NOT_FOUND", "Documento no disponible.");
      await db.execute("INSERT INTO document_reviews(document_id,actor,decision,reason) VALUES(?,?,?,?)",
        [doc.id, actor.id, decision, reason]);
      await audit(db, actor.id, "document." + decision, property.id);
    });
    res.sendStatus(204);
  });

  router.post("/:id/decision", async (req, res) => {
    const reason = text(req.body.reason, 1000);
    const { decision } = req.body;
    requireThat(["observed", "rejected", "approved"].includes(decision), 400, "INVALID_DECISION", "Decisión inválida.");
    await transaction(pool, async (db) => {
      const { actor, property } = await activeReview(db, chain, req);
      if (decision === "approved") await requireApproval(db, property, actor, req.body);
      const candidate = decision === "approved" && await one(db, `SELECT p.id FROM properties p
        JOIN property_versions v ON v.property_id=p.id AND v.version=p.current_version
        WHERE p.id<>? AND v.state IN ('review','approved') AND v.area=? AND v.zone=? LIMIT 1`,
      [property.id, property.area, property.zone]);
      if (decision === "approved" && (property.possible_alias || candidate)) {
        const resolution = text(req.body.aliasResolution, 1000);
        await db.execute("INSERT INTO reviews(property_id,version,actor,decision,reason) VALUES(?,?,?,?,?)",
          [property.id, property.current_version, actor.id, "alias_distinct", resolution]);
      }
      await db.execute("UPDATE property_versions SET state=? WHERE property_id=? AND version=?",
        [decision, property.id, property.current_version]);
      await db.execute("INSERT INTO reviews(property_id,version,actor,decision,reason) VALUES(?,?,?,?,?)",
        [property.id, property.current_version, actor.id, decision, reason]);
      await audit(db, actor.id, "review." + decision, property.id);
    });
    res.json({ state: decision });
  });

  router.post("/:id/approval-permit", async (req, res) => {
    const result = await transaction(pool, async (db) => {
      const actor = await lockUser(db, req);
      const state = await chain.state(db, true);
      const property = await current(db, req.params.id, true);
      reviewer(property, actor);
      checkVersion(property, req.body.version);
      const validator = state.projection.validators[actor.wallet];
      const propertyKey = hex(property.property_key);
      requireThat(property.state === "approved" && validator?.active && !state.projection.properties[propertyKey],
        409, "APPROVAL_UNAVAILABLE", "Aprobación no disponible.");
      const recorded = state.projection.approvals[propertyKey];
      if (recorded) {
        const author = state.projection.validators[recorded.validator];
        requireThat(recorded.versionRef === hex(property.version_ref) && recorded.recipient === property.recipient
          && author?.active && author.epoch === recorded.epoch, 409, "APPROVAL_UNAVAILABLE", "La aprobación registrada debe revisarse.");
        return { approvedOnChain: true, terms: { propertyKey, versionRef: recorded.versionRef, recipient: recorded.recipient },
          chainId: chain.chainId, verifyingContract: chain.nft };
      }
      const terms = { propertyKey, versionRef: hex(property.version_ref), recipient: property.recipient,
        validator: actor.wallet, epoch: validator.epoch, sigExpiry: Number(state.block_time) + 300, nonce: opaque() };
      const signature = await chain.signApproval(terms);
      await audit(db, actor.id, "review.permit", property.id);
      return { terms, signature, chainId: chain.chainId, verifyingContract: chain.nft };
    });
    res.json(result);
  });

  return router;
}

export function reviewAdmin(pool, chain) {
  const router = Router();
  router.get("/reviews", async (_req, res) => {
    const queue = await rows(pool, `SELECT p.id,p.current_version,v.state,v.zone,v.validator_id FROM properties p
      JOIN property_versions v ON v.property_id=p.id AND v.version=p.current_version
      WHERE v.state IN ('review','approved') ORDER BY p.id LIMIT 100`);
    res.json(queue);
  });
  router.get("/validators", async (_req, res) => {
    const state = await chain.state(pool);
    const users = await rows(pool, "SELECT id,wallet,active FROM users WHERE role='validator' LIMIT 100");
    res.json(users.map((user) => ({ ...user, onChain: state.projection.validators[user.wallet] ?? null })));
  });
  router.post("/reviews/:id/assignment", async (req, res) => {
    await transaction(pool, async (db) => {
      const admin = await lockUser(db, req);
      requireThat(admin.role === "admin", 403, "FORBIDDEN", "Rol sin permiso.");
      const id = text(req.body.validatorId, 36);
      const assigned = await one(db, "SELECT id,wallet,active,role FROM users WHERE id=? FOR UPDATE", [id]);
      const state = await chain.state(db, true);
      requireThat(assigned?.active && assigned.role === "validator" && state.projection.validators[assigned.wallet]?.active,
        409, "VALIDATOR_NOT_CONFIRMED", "Validador sin permiso vigente.");
      const property = await current(db, req.params.id, true);
      checkVersion(property, req.body.version);
      const propertyKey = hex(property.property_key);
      const former = state.projection.approvals[propertyKey];
      const previous = property.validator_id
        ? await one(db, "SELECT wallet FROM users WHERE id=?", [property.validator_id]) : null;
      const revalidate = property.state === "approved" && !state.projection.properties[propertyKey]
        && !former && !state.projection.validators[previous?.wallet]?.active;
      requireThat((property.state === "review" || revalidate) && property.owner_id !== id,
        409, "INVALID_ASSIGNMENT", "El expediente no admite la asignación.");
      await db.execute("UPDATE property_versions SET validator_id=?,state='review' WHERE property_id=? AND version=?",
        [id, property.id, property.current_version]);
      await audit(db, admin.id, "review.assign", property.id);
    });
    res.sendStatus(204);
  });
  return router;
}
