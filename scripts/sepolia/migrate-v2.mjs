import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import mysql from "mysql2/promise";
import { databaseOptions } from "../../backend/db.js";
import { migrate } from "../migrate.js";

export function migrationOptions(app, profile) {
  const { DB_MIGRATION_USER:user, DB_MIGRATION_PASSWORD:password } = profile;
  if (app.DB_NAME !== "predio_unico_sepolia_v2" || app.DB_HOST !== "127.0.0.1" ||
      ["DB_HOST","DB_PORT","DB_NAME","DB_USER"].some(key => profile[key] !== app[key]) ||
      !user || user === app.DB_USER || user.toLowerCase() === "root" ||
      !password || password === app.DB_PASSWORD) throw Error("Perfil de migración incompatible.");
  return {...databaseOptions(app), user, password};
}

export async function migrateV2(app) {
  try {
    const profile = parseEnv(readFileSync("storage/private/sepolia-v2/migrate.env","utf8"));
    const options = migrationOptions(app, profile);
    const db = await mysql.createConnection(options);
    try { await migrate(db, options.database, app.PRIVATE_STORAGE_DIR); } finally { await db.end(); }
    console.log("Migraciones MySQL V2 verificadas.");
  } catch (error) {
    console.error("Revisa MySQL, el esquema V2 y migrate.env.", error.code ?? "");
    throw error;
  }
}
