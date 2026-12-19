import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import mysql from "mysql2/promise";
import { databaseOptions } from "../../backend/db.js";
import { provision } from "../provision-db.js";

let root;
try {
  const app = parseEnv(readFileSync(".env.sepolia-v2", "utf8"));
  const migration = parseEnv(readFileSync("storage/private/sepolia-v2/migrate.env", "utf8"));
  for (const profile of [app, migration]) {
    if (profile.DB_HOST !== "127.0.0.1" || profile.DB_PORT !== "3306" ||
        profile.DB_NAME !== "predio_unico_sepolia_v2" || profile.DB_USER !== "predio_v2_app" ||
        profile.DB_SERVER_PUBLIC_KEY !== "storage/private/config/public_key.pem") throw new Error();
  }
  if (migration.DB_MIGRATION_USER !== "predio_v2_mig" || !migration.DB_MIGRATION_PASSWORD ||
      !app.DB_PASSWORD || app.DB_PASSWORD === migration.DB_MIGRATION_PASSWORD) throw new Error();
  const options = databaseOptions(app);
  const encrypted = readFileSync(0,"utf8").trim();
  if (!/^[a-f0-9]{128,8192}$/i.test(encrypted)) throw new Error();
  const ps = join(process.env.SystemRoot,"System32/WindowsPowerShell/v1.0/powershell.exe");
  const result = spawnSync(ps, ["-NonInteractive","-NoProfile","-Command",`
    $ErrorActionPreference = 'Stop'
    $s = ConvertTo-SecureString -String ([Console]::In.ReadToEnd())
    $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    try { [Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p); $s.Dispose() }
  `], {input:encrypted, windowsHide:true, timeout:15000});
  try {
    if (result.status !== 0 || !result.stdout.length) throw new Error();
    root = await mysql.createConnection({host:options.host, port:options.port, user:"root",
      password:result.stdout.toString("utf8"), serverPublicKey:options.serverPublicKey});
  } finally { result.stdout?.fill(0); result.stderr?.fill(0); }
  const [[server]] = await root.query("SELECT VERSION() version, @@port port, CURRENT_USER() account");
  if (server.account !== "root@localhost" || server.port !== 3306 || !server.version.startsWith("8.4.")) throw new Error();
  const [prior] = await root.query("SELECT User FROM mysql.user WHERE User IN ('predio_v2_app','predio_v2_mig')");
  const [schemas] = await root.query("SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?", [options.database]);
  if (prior.length || schemas.length) throw new Error("V2_EXISTS");
  await provision(root, options, {user:migration.DB_MIGRATION_USER,password:migration.DB_MIGRATION_PASSWORD});
  console.log("MySQL V2 aprovisionado. Migraciones y lectura de la aplicación verificadas.");
} catch (error) {
  console.error(error.message === "V2_EXISTS" ? "V2 ya existe total o parcialmente. Revisa antes de continuar."
    : "Revisa la conexión local, las cuentas y los perfiles de V2.");
  process.exitCode = 1;
} finally { await root?.end(); }
