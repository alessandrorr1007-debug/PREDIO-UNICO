import { loadEnvFile } from "node:process";
import { pathToFileURL } from "node:url";
import mysql from "mysql2/promise";
import { databaseOptions } from "../backend/db.js";
import { appPermissions, migrate } from "./migrate.js";

function identifier(value) {
  if (typeof value !== "string" || !/^[a-zA-Z][a-zA-Z0-9_]{1,47}$/.test(value)) throw new Error("Nombre MySQL inválido.");
  return `\`${value}\``;
}

export async function provision(root, options, migration) {
  const schema = identifier(options.database);
  if (options.host !== "127.0.0.1" || options.user === migration.user
    || options.user === "root" || migration.user === "root"
    || !options.password || !migration.password || options.password === migration.password) {
    throw new Error("Las cuentas locales de aplicación y migración deben ser distintas.");
  }
  const principals = [options, migration].map(({ user }) => `${identifier(user)}@'localhost'`);
  await root.query(`CREATE DATABASE IF NOT EXISTS ${schema} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  for (const [i, principal] of principals.entries()) {
    await root.query(`CREATE USER IF NOT EXISTS ${principal} IDENTIFIED BY ?`, [i ? migration.password : options.password]);
  }
  // Database-level grants treat underscores as wildcards unless partial_revokes is enabled.
  const [[{ literalNames }]] = await root.query("SELECT @@GLOBAL.partial_revokes AS literalNames");
  const grantSchema = Number(literalNames) ? schema : schema.replaceAll("_", "\\_");
  await root.query(`GRANT CREATE, ALTER, INDEX, REFERENCES, SELECT, INSERT ON ${grantSchema}.* TO ${principals[1]}`);
  const connection = await mysql.createConnection({ ...options, ...migration });
  try { await migrate(connection, options.database); } finally { await connection.end(); }
  for (const [table, permissions] of Object.entries(appPermissions)) {
    await root.query(`GRANT ${permissions} ON ${schema}.${identifier(table)} TO ${principals[0]}`);
  }
  const app = await mysql.createConnection(options);
  try { await app.query("SELECT id FROM users LIMIT 1"); } finally { await app.end(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let root;
  try {
    try { loadEnvFile(); } catch (error) { if (error.code !== "ENOENT") throw error; }
    const options = databaseOptions();
    if (options.host !== "127.0.0.1" || !process.env.DB_PROVISION_PASSWORD) throw new Error("Falta cuenta local de aprovisionamiento.");
    root = await mysql.createConnection({ host: options.host, port: options.port,
      user: process.env.DB_PROVISION_USER || "root", password: process.env.DB_PROVISION_PASSWORD,
      serverPublicKey: options.serverPublicKey });
    await provision(root, options, { user: process.env.DB_MIGRATION_USER, password: process.env.DB_MIGRATION_PASSWORD });
    console.log("Esquema y cuentas de MySQL verificados.");
  } catch (error) {
    console.error("No se pudo aprovisionar MySQL.", error.code || "CONFIGURATION");
    process.exitCode = 1;
  } finally {
    await root?.end();
  }
}
