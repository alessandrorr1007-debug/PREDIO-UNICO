// Actualiza un esquema V2 YA aprovisionado a las migraciones nuevas (006-009) y concede a la cuenta
// de la aplicación los permisos de las tablas nuevas. A diferencia de provision-v2, no crea cuentas ni
// base: solo migra y concede sobre lo existente. Necesita la contraseña de root local, entregada de
// forma segura por DPAPI desde upgrade-v2.ps1 (igual que provision-v2). No escribe la contraseña a disco.
import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import mysql from "mysql2/promise";
import { databaseOptions } from "../../backend/db.js";
import { appPermissions, migrate } from "../migrate.js";

function identifier(value) {
  if (typeof value !== "string" || !/^[a-zA-Z][a-zA-Z0-9_]{1,47}$/.test(value)) throw new Error("Nombre MySQL inválido.");
  return "`" + value + "`";
}

let root;
try {
  const app = parseEnv(readFileSync(".env.sepolia-v2", "utf8"));
  if (app.DB_HOST !== "127.0.0.1" || app.DB_PORT !== "3306" ||
      app.DB_NAME !== "predio_unico_sepolia_v2" || app.DB_USER !== "predio_v2_app") {
    throw new Error("Perfil V2 inesperado.");
  }
  const options = databaseOptions(app);
  const schema = identifier(options.database);
  const appUser = `${identifier(app.DB_USER)}@'localhost'`;

  // Handoff seguro de la contraseña de root por DPAPI (idéntico a provision-v2.mjs).
  const encrypted = readFileSync(0, "utf8").trim();
  if (!/^[a-f0-9]{128,8192}$/i.test(encrypted)) throw new Error("Entrada de root inválida.");
  const ps = join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe");
  const result = spawnSync(ps, ["-NonInteractive", "-NoProfile", "-Command", `
    $ErrorActionPreference = 'Stop'
    $s = ConvertTo-SecureString -String ([Console]::In.ReadToEnd())
    $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    try { [Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p); $s.Dispose() }
  `], { input: encrypted, windowsHide: true, timeout: 15000 });
  try {
    if (result.status !== 0 || !result.stdout.length) throw new Error("No se pudo descifrar la contraseña de root.");
    root = await mysql.createConnection({ host: options.host, port: options.port, user: "root",
      password: result.stdout.toString("utf8"), serverPublicKey: options.serverPublicKey });
  } finally { result.stdout?.fill(0); result.stderr?.fill(0); }

  const [[server]] = await root.query("SELECT @@port port, CURRENT_USER() account");
  if (server.account !== "root@localhost" || server.port !== 3306) throw new Error("La conexión no es root@localhost:3306.");
  const [schemas] = await root.query("SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?", [options.database]);
  if (!schemas.length) throw new Error("No existe el esquema V2. Usa db:provision:v2 primero.");

  // Root aplica 006-009. La 007 rellena el sha256 de los PDFs históricos (requiere UPDATE, que root tiene).
  await root.query("USE " + schema);
  await migrate(root, options.database, app.PRIVATE_STORAGE_DIR);

  // Concede a la aplicación los permisos por tabla (idempotente). Cubre review_checklist,
  // integrity_manifest y document_reviews, que antes no existían.
  for (const [table, permissions] of Object.entries(appPermissions)) {
    await root.query(`GRANT ${permissions} ON ${schema}.${identifier(table)} TO ${appUser}`);
  }

  // Verifica el acceso de lectura como la propia aplicación.
  const check = await mysql.createConnection(options);
  try {
    for (const sql of ["SELECT sha256,kind FROM property_documents LIMIT 1",
      "SELECT 1 FROM review_checklist LIMIT 1", "SELECT 1 FROM integrity_manifest LIMIT 1",
      "SELECT 1 FROM document_reviews LIMIT 1"]) await check.query(sql);
  } finally { await check.end(); }
  console.log("V2 actualizado: migraciones 006-009 aplicadas y permisos concedidos a la aplicación.");
} catch (error) {
  console.error("No se pudo actualizar V2.", error.message || error.code || "");
  process.exitCode = 1;
} finally {
  await root?.end();
}
