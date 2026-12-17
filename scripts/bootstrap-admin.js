import { loadEnvFile } from "node:process";
import { audit, makePool, one } from "../backend/db.js";
import { randomUUID } from "node:crypto";
import { emailAddress, passwordHash } from "../backend/services/auth.js";

let pool;
try {
  try { loadEnvFile(); } catch (error) { if (error.code !== "ENOENT") throw error; }
  const email = emailAddress(process.env.BOOTSTRAP_ADMIN_EMAIL);
  const encoded = await passwordHash(process.env.BOOTSTRAP_ADMIN_PASSWORD);
  const id = randomUUID();
  pool = makePool();
  const connection = await pool.getConnection();
  try {
    const result = await one(connection, "SELECT GET_LOCK('prediounico:bootstrap-admin', 10) AS acquired");
    if (result.acquired !== 1) throw new Error("Bootstrap ocupado.");
    // Una sola cuenta inicial, sin perfil comercial.
    await connection.beginTransaction();
    try {
      const existing = await one(connection, "SELECT id FROM users WHERE role='admin' LIMIT 1 FOR UPDATE");
      if (existing) throw new Error("Ya existe un administrador.");
      await connection.execute("INSERT INTO users(id,email,password_hash,role) VALUES(?,?,?,'admin')", [id,email,encoded]);
      await audit(connection, id, "admin.bootstrap", id);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  } finally {
    await connection.execute("SELECT RELEASE_LOCK('prediounico:bootstrap-admin')");
    connection.release();
  }
  console.log("Cuenta administrativa inicial habilitada.");
} catch {
  console.error("No se pudo habilitar el administrador inicial. Revisa la cuenta y la configuración privada.");
  process.exitCode = 1;
} finally {
  await pool?.end();
}
