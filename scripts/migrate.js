import { createHash } from "node:crypto";
import { join } from "node:path";
import { readdir, readFile } from "node:fs/promises";
import { loadEnvFile } from "node:process";
import { pathToFileURL } from "node:url";
import mysql from "mysql2/promise";
import { databaseOptions, one } from "../backend/db.js";

const directory = new URL("../database/migrations/", import.meta.url);
export const appPermissions = {
  review_checklist: "SELECT, INSERT, UPDATE",
  integrity_manifest: "SELECT, INSERT",
  document_reviews: "SELECT, INSERT",
  commercial_profiles: "SELECT, INSERT",
  users: "SELECT, INSERT, UPDATE", sessions: "SELECT, INSERT, DELETE", challenges: "SELECT, INSERT, UPDATE",
  audit_log: "SELECT, INSERT", properties: "SELECT, INSERT, UPDATE", property_identifiers: "SELECT, INSERT",
  property_versions: "SELECT, INSERT, UPDATE", property_documents: "SELECT, INSERT", reviews: "SELECT, INSERT",
  listings: "SELECT, INSERT, UPDATE", purchase_requests: "SELECT, INSERT, UPDATE",
  acceptance_permits: "SELECT, INSERT", chain_state: "SELECT, INSERT, UPDATE",
  chain_blocks: "SELECT, INSERT, DELETE", chain_events: "SELECT, INSERT", transaction_hints: "SELECT, INSERT",
};

export async function migrate(db, name, storage = process.env.PRIVATE_STORAGE_DIR) {
  const key = `prediounico:migrate:${name}`;
  if ((await one(db, "SELECT GET_LOCK(?, 15) AS acquired", [key])).acquired !== 1) throw new Error("Migración ocupada.");
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(80) CHARACTER SET ascii PRIMARY KEY, checksum BINARY(32) NOT NULL,
      applied_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP(6)) ENGINE=InnoDB`);
    for (const file of (await readdir(directory)).filter((name) => /^\d+_\w+\.sql$/.test(name)).sort()) {
      const content = await readFile(new URL(file, directory), "utf8");
      const digest = createHash("sha256").update(content).digest();
      const previous = await one(db, "SELECT checksum FROM schema_migrations WHERE version=?", [file]);
      if (previous) {
        // Windows puede cambiar solo los finales de línea al clonar el repositorio.
        const lf = content.replaceAll("\r\n", "\n");
        if (![lf, lf.replaceAll("\n", "\r\n")].some(sql =>
          previous.checksum.equals(createHash("sha256").update(sql).digest()))) throw new Error(`Checksum incompatible: ${file}`);
        continue;
      }
      // MySQL confirma DDL por separado. CREATE IF NOT EXISTS permite reanudar una instalación interrumpida.
      for (const statement of content.split(";").map((item) => item.trim()).filter(Boolean)) {
        if (file === "007_documents.sql" && statement.startsWith("ALTER")) {
          const column = await one(db, "SELECT IS_NULLABLE nullableFlag FROM information_schema.columns WHERE table_schema=? AND table_name='property_documents' AND column_name='sha256'", [name]);
          if (statement.includes("ADD COLUMN") && column) continue;
          if (statement.includes("MODIFY")) {
            if (column?.nullableFlag === "NO") continue;
            // No inferir categorías para PDFs históricos. Reanudar si faltó un archivo o permiso.
            const [legacy] = await db.query("SELECT id,storage_key,bytes FROM property_documents WHERE sha256 IS NULL");
            for (const doc of legacy) {
              const data = await readFile(join(storage, doc.storage_key));
              if (data.length !== doc.bytes) throw new Error("PDF histórico incompleto");
              await db.execute("UPDATE property_documents SET sha256=? WHERE id=? AND sha256 IS NULL",
                [createHash("sha256").update(data).digest(), doc.id]);
            }
          }
        }
        await db.query(statement);
      }
      await db.execute("INSERT INTO schema_migrations(version,checksum) VALUES(?,?)", [file, digest]);
    }
  } finally {
    await db.execute("SELECT RELEASE_LOCK(?)", [key]);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    try { loadEnvFile(); } catch (error) { if (error.code !== "ENOENT") throw error; }
    const options = databaseOptions();
    if (!process.env.DB_MIGRATION_USER || !process.env.DB_MIGRATION_PASSWORD ||
      options.user === process.env.DB_MIGRATION_USER) throw new Error("DB_MIGRATION_CREDENTIALS");
    const connection = await mysql.createConnection({
      ...options, user: process.env.DB_MIGRATION_USER, password: process.env.DB_MIGRATION_PASSWORD,
    });
    try { await migrate(connection, options.database); } finally { await connection.end(); }
    console.log("Migraciones verificadas.");
  } catch (error) {
    console.error(error.code === "DB_MIGRATION_CREDENTIALS" || error.message === "DB_MIGRATION_CREDENTIALS"
      ? "Configura una cuenta de migración separada." : "No se pudieron aplicar o verificar las migraciones.");
    process.exitCode = 1;
  }
}
