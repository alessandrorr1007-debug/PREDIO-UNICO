import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { one, rows } from "../db.js";
import { hash, hex, requireThat } from "../http.js";
import { geometryHash, normalizePolygon } from "./geometry.js";

async function compute(db, storage, row) {
  const files = await rows(db, `SELECT kind,storage_key,sha256 FROM property_documents
    WHERE property_id=? AND version=? ORDER BY CAST(kind AS BINARY)`, [row.property_id, row.version]);
  const documents = [];
  let valid = files.length === 5;
  for (const file of files) {
    const digest = hash(await readFile(join(storage, file.storage_key)));
    valid &&= Boolean(file.kind && digest.equals(file.sha256));
    documents.push({ kind: file.kind, sha256: digest.toString("hex") });
  }
  const geometry = row.geometry ? geometryHash(normalizePolygon(row.geometry)) : null;
  valid &&= geometry ? geometry.equals(row.geometry_hash ?? Buffer.alloc(0)) : !row.geometry_hash;
  const { title, summary, area, zone } = row;
  const json = JSON.stringify({ title, summary, area: String(area), zone,
    geometryHash: geometry?.toString("hex") ?? null, documents });
  return { json, digest: hash(json), valid };
}

export async function freeze(db, storage, property) {
  const { id, current_version: version } = property;
  const result = await compute(db, storage, { ...property, property_id: id, version });
  requireThat(result.valid, 409, "INTEGRITY_MISMATCH", "Revisa los PDF y la geometría del expediente.");
  try {
    await db.execute("UPDATE property_versions SET version_ref=? WHERE property_id=? AND version=?",
      [result.digest, id, version]);
  } catch (error) {
    if (error.code !== "ER_DUP_ENTRY") throw error;
    requireThat(false, 409, "DUPLICATE_MANIFEST", "Ya existe una versión con contenido idéntico.");
  }
  await db.execute("INSERT INTO integrity_manifest(property_id,version,canonical_json) VALUES(?,?,?)",
    [id, version, result.json]);
}

export async function integrity(db, storage, row, token, chain, id) {
  const manifest = await one(db, "SELECT canonical_json FROM integrity_manifest WHERE property_id=? AND version=?",
    [row.property_id, row.version]);
  if (!manifest) {
    const legacy = chain.chainId === 11155111 && chain.nft.toLowerCase() === "0x08b4a11ef292ae7eea62f3316ae7dbcb3f8d21ef"
      && ["1", "2"].includes(id);
    return { legacy, verifiable: false, matches: legacy ? null : false };
  }
  try {
    const result = await compute(db, storage, row);
    // La proyección recoge versionRef de PropertyMinted en la cadena canónica.
    return { legacy: false, verifiable: true, matches: result.valid &&
      result.json === manifest.canonical_json && hex(result.digest) === token.versionRef };
  } catch (error) {
    if (!["ENOENT", "INVALID_GEOMETRY"].includes(error.code)) throw error;
    return { legacy: false, verifiable: false, matches: false };
  }
}
