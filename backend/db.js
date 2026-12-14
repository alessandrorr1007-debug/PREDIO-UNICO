import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";

export function databaseOptions(env = process.env) {
  return {
    host: env.DB_HOST || "127.0.0.1", port: Number(env.DB_PORT || 3306),
    database: env.DB_NAME || "predio_unico", user: env.DB_USER || "prediounico_app",
    password: env.DB_PASSWORD, timezone: "Z", decimalNumbers: false, dateStrings: true,
    serverPublicKey: env.DB_SERVER_PUBLIC_KEY ? readFileSync(env.DB_SERVER_PUBLIC_KEY) : undefined,
  };
}

export function makePool(env = process.env) {
  const options = databaseOptions(env);
  if (!options.password) throw new Error("DB_PASSWORD es obligatorio.");
  return mysql.createPool({ ...options, connectionLimit: 10 });
}

export async function one(db, sql, args = []) {
  const [rows] = await db.execute(sql, args);
  return rows[0];
}

export async function rows(db, sql, args = []) {
  return (await db.execute(sql, args))[0];
}

export async function transaction(pool, work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export function audit(db, actor, action, entity = null) {
  return db.execute("INSERT INTO audit_log(actor,action,entity) VALUES(?,?,?)", [actor, action, entity]);
}
