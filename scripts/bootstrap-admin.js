import { loadEnvFile } from "node:process";
import { audit, makePool, one } from "../backend/db.js";
import { emailAddress } from "../backend/services/auth.js";

let pool;
try {
  try { loadEnvFile(); } catch (error) { if (error.code !== "ENOENT") throw error; }
  const email = emailAddress(process.env.BOOTSTRAP_ADMIN_EMAIL);
  pool = makePool();
  const connection = await pool.getConnection();
  try {
    const result = await one(connection, "SELECT GET_LOCK('prediounico:bootstrap-admin', 10) AS acquired");
    if (result.acquired !== 1) throw new Error("Bootstrap ocupado.");
    // Una sola cuenta inicial, creada previamente mediante registro.
    await connection.beginTransaction();
    try {
      const existing = await one(connection, "SELECT id FROM users WHERE role='admin' LIMIT 1 FOR UPDATE");
      const target = await one(connection, "SELECT id,active FROM users WHERE email=? FOR UPDATE", [email]);
      if (existing || !target?.active) throw new Error("Cuenta no disponible para bootstrap.");
      await connection.execute("UPDATE users SET role='admin' WHERE id=?", [target.id]);
      await audit(connection, target.id, "admin.bootstrap", target.id);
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
