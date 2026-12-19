import { test } from "node:test";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { wifiAddress, wifiServer } from "../../scripts/pasaporte-wifi.mjs";
import { migrationOptions } from "../../scripts/sepolia/migrate-v2.mjs";
import { migrate } from "../../scripts/migrate.js";
import { thumbnailServer } from "../../scripts/sepolia/miniaturas.mjs";
import { coverPath } from "../../backend/services/metadata.js";
import { request } from "node:http";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

test("el servidor de miniaturas solo publica portadas y rechaza rutas privadas", async t => {
  const server = thumbnailServer(() => assert.fail("No se debe consultar Sepolia"));
  await new Promise((resolve,reject) => server.once("error",reject).listen(0,"127.0.0.1",resolve));
  t.after(() => server.close());
  const get = (path,host="127.0.0.1:13007",method="GET") => new Promise((resolve,reject) => {
    request({hostname:"127.0.0.1",port:server.address().port,path,method,headers:{host}},res=>{
      const chunks=[];
      res.on("data",chunk=>chunks.push(chunk));
      res.on("end",()=>resolve({code:res.statusCode,body:Buffer.concat(chunks)}));
    }).on("error",reject).end();
  });
  for (const id of ["1","2"]) {
    const result=await get(coverPath(id));
    assert.equal(result.code,200);
    assert.equal(result.body.toString("ascii",8,12),"WEBP");
  }
  for (const path of ["/.env","/api/v1/me","/metadata/3","/storage/private/sepolia-v2/signers.dpapi"])
    assert.equal((await get(path)).code,404);
  assert.equal((await get("/metadata/1","example.org")).code,403);
  assert.equal((await get("/metadata/1",undefined,"POST")).code,403);
});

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

test("el QR público cambia de dominio sin exponer otras rutas ni alterar el modo Wi-Fi",async t=>{
  const {server,link,setPublicOrigin}=await wifiServer("127.0.0.1",0);
  t.after(()=>server.close());
  const preview=link("1");
  for(const origin of ["http://demo.ngrok.app","https://demo.ngrok.app.example.org","https://demo.ngrok.app/otro"])
    assert.throws(()=>setPublicOrigin(origin));
  for(const origin of ["https://demo.ngrok-free.app","https://otra.ngrok-free.dev"]){
    setPublicOrigin(origin);
    const png=PNG.sync.read(Buffer.from(await (await fetch(preview+"/qr")).arrayBuffer()));
    assert.equal(jsQR(new Uint8ClampedArray(png.data),png.width,png.height).data,origin+new URL(preview).pathname);
  }
  for(const path of ["/","/api/v1/me","/pasaporte/2","/storage/private/","/ficha/2/qr"])
    assert.equal((await fetch(new URL(path,preview))).status,404);
  assert.equal((await fetch(preview,{method:"POST"})).status,403);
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
