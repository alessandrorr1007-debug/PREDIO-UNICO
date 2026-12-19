import { test } from "node:test";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { wifiAddress, wifiServer } from "../../scripts/pasaporte-wifi.mjs";
import { migrationOptions } from "../../scripts/sepolia/migrate-v2.mjs";
import { migrate } from "../../scripts/migrate.js";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

test("selecciona Wi-Fi, valida la selección manual y evita adaptadores virtuales", () => {
  const interfaces = {"Wi-Fi":[{address:"192.168.3.9"}], vEthernet:[{address:"172.22.0.1"}]};
  assert.equal(wifiAddress(interfaces, ""), "192.168.3.9");
  assert.equal(wifiAddress({Ethernet:interfaces["Wi-Fi"], "vEthernet (WSL)":interfaces.vEthernet}, ""), "192.168.3.9");
  assert.equal(wifiAddress(interfaces, "172.22.0.1"), "172.22.0.1");
  assert.throws(() => wifiAddress(interfaces, "10.0.0.1"));
});

test("el QR se decodifica al enlace temporal de cada ficha y la API queda privada", async t => {
  const {server, link} = await wifiServer("127.0.0.1", 0);
  t.after(() => server.close());
  assert.throws(() => link("0"));
  const url = link("1");
  assert.equal(url,link(1));
  assert.notEqual(url,link("2"));
  const png = PNG.sync.read(Buffer.from(await (await fetch(url+"/qr")).arrayBuffer()));
  assert.equal(jsQR(new Uint8ClampedArray(png.data),png.width,png.height).data,url);
  for (const path of ["/api/v1/me","/.env","/metadata/1","/ficha/1"])
    assert.equal((await fetch(new URL(path,url))).status,404);
  assert.equal((await fetch(url,{method:"POST"})).status,403);
});

test("el migrador exige un perfil V2 separado", () => {
  const app = {DB_NAME:"predio_unico_sepolia_v2",DB_HOST:"127.0.0.1",DB_PORT:"3306",DB_USER:"app",DB_PASSWORD:randomUUID()};
  const profile = {...app, DB_MIGRATION_USER:"mig",DB_MIGRATION_PASSWORD:randomUUID()};
  assert.equal(migrationOptions(app,profile).user,"mig");
  for (const changes of [{DB_NAME:"otro"},{DB_MIGRATION_USER:"app"},{DB_MIGRATION_USER:"root"},{DB_MIGRATION_PASSWORD:app.DB_PASSWORD}])
    assert.throws(() => migrationOptions(app,{...profile,...changes}));
});

test("no repite migraciones al cambiar CRLF y rechaza SQL modificado", async () => {
  let changed = false;
  const db = {
    async query(sql) { assert.match(sql,/CREATE TABLE IF NOT EXISTS schema_migrations/); },
    async execute(sql,[file]) {
      if (sql.includes("GET_LOCK")) return [[{acquired:1}]];
      if (sql.includes("RELEASE_LOCK")) return [[]];
      assert.match(sql,/SELECT checksum/);
      const source = await readFile(new URL("../../database/migrations/"+file,import.meta.url),"utf8");
      const other = source.includes("\r\n") ? source.replaceAll("\r\n","\n") : source.replaceAll("\n","\r\n");
      return [[{checksum:createHash("sha256").update(changed ? other+" " : other).digest()}]];
    }
  };
  await migrate(db,"test");
  changed = true;
  await assert.rejects(migrate(db,"test"),/Checksum incompatible/);
});
