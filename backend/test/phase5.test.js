import jsQR from "jsqr";
import { PNG } from "pngjs";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createServer } from "node:http";
import { once } from "node:events";
import { createHash, randomBytes } from "node:crypto";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ContractFactory, JsonRpcProvider, Wallet, keccak256, parseEther } from "ethers";
import mysql from "mysql2/promise";
import { createApp } from "../app.js";
import { integrity } from "../services/integrity.js";
import { createChain } from "../chain/sync.js";
import { one, transaction } from "../db.js";
import { migrate } from "../../scripts/migrate.js";
import { provision } from "../../scripts/provision-db.js";

const suffix = randomBytes(5).toString("hex");
const dbName = "predio_test_" + suffix;
const appUser = "predio_app_" + suffix;
const migrator = { user: "predio_mig_" + suffix, password: randomBytes(32).toString("hex") };
const port = Number(process.env.TEST_MYSQL_PORT || 33316);
const rpc = process.env.TEST_LOCAL_RPC || "http://127.0.0.1:8545";
const password = "frase de prueba 2026";
const origin = "http://127.0.0.1:3000";
const price = parseEther("0.05").toString();
let root, db, pool, provider, directory, base, server, chain, config, nft, market, governor;
let admin, seller, buyer, validator, other, property, baseline;
const send = async (tx) => (await tx).wait();
const tempKey = () => Wallet.createRandom();

async function setupChain() {
  provider = new JsonRpcProvider(rpc, undefined, { cacheTimeout: -1 });
  assert.equal(new URL(rpc).hostname, "127.0.0.1");
  assert.equal((await provider.getNetwork()).chainId, 31337n);
  baseline = await provider.send("evm_snapshot", []);
  const [initializer, gov] = await Promise.all([provider.getSigner(0), provider.getSigner(1)]);
  governor = gov;
  const approval = tempKey();
  const acceptance = tempKey();
  const uri = "https://predios.example/metadata/";
  const contracts = {};
  for (const [name, args] of [
    ["PredioNFT", () => [governor.address, 3600, approval.address, uri]],
    ["PredioMarketplace", () => [nft.target, governor.address, 3600, acceptance.address]],
  ]) {
    const artifact = JSON.parse(await readFile(new URL(`../../artifacts/contracts/${name}.sol/${name}.json`, import.meta.url), "utf8"));
    const contract = await new ContractFactory(artifact.abi, artifact.bytecode, initializer).deploy(...args());
    const receipt = await contract.deploymentTransaction().wait();
    contracts[name] = { address: contract.target, blockNumber: receipt.blockNumber,
      runtimeHash: keccak256(await provider.getCode(contract.target)) };
    if (name === "PredioNFT") nft = contract;
    else market = contract;
  }
  const binding = await send(nft.bindMarketplace(market.target));
  const manifest = join(directory, "manifest.json");
  await writeFile(manifest, JSON.stringify({
    chainId: 31337, genesisHash: (await provider.getBlock(0)).hash, contracts,
    binding: { blockNumber: binding.blockNumber, blockHash: binding.blockHash },
  }));
  config = { origin, chainId: 31337, rpc, manifest, storage: join(directory, "pdf"),
    propertySecret: randomBytes(32), approvalKey: approval.privateKey, acceptanceKey: acceptance.privateKey,
    onError: ({ code }) => console.error("Código de error de API:", code) };
  chain = await createChain(pool, config);
  await sync();
}

async function sync() {
  for (let i = 0; i < 5; i++) if (await chain.sync()) return;
  assert.fail("La proyección no alcanzó la punta local.");
}

async function api(method, path, body, user, expected = 200, custom = {}) {
  const headers = { "X-Predio-Request": "1", Origin: origin };
  if (user?.cookie) headers.Cookie = user.cookie;
  if (body && !(body instanceof FormData)) headers["Content-Type"] = "application/json";
  const response = await fetch(base + "/api/v1" + path, {
    method, headers: { ...headers, ...custom }, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const data = response.headers.get("content-type")?.includes("application/json") ? await response.json() : await response.text();
  assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
  return { data, response };
}

async function account(label) {
  const email = `${label}@example.test`;
  const { data } = label==="admin" ? {data:await one(pool,"SELECT id FROM users WHERE email=?",[email])}
    : label==="validator" ? await api("POST","/admin/validators",{email,password},admin,201)
    : await api("POST", "/auth/register", { email, password, role: label === "seller" ? "seller" : "buyer" }, null, 201);
  const { response } = await api("POST", "/auth/login", { email, password });
  return { id: data.id, email, cookie: response.headers.get("set-cookie").split(";")[0], wallet: tempKey().connect(provider) };
}

async function proof(user, purpose, signer = user.wallet) {
  const { data } = await api("POST", "/wallet/challenges", { purpose, address: signer.address, chainId: 31337 }, user, 201);
  return { nonce: data.nonce, signature: await signer.signMessage(data.message) };
}

async function link(user) {
  const signed = await proof(user, "link");
  await api("POST", "/wallet/link", signed, user);
  return signed;
}

async function fund(wallet) {
  await provider.send("hardhat_setBalance", [wallet.address, "0x8ac7230489e80000"]);
}

function card(code, zone = "Sector ficticio norte") {
  return { title: "Terreno de prueba", summary: "Ficha académica", area: "150.00", zone,
    identifiers: [{ kind: "registry", authority: "REG-DEMO", jurisdiction: "TRUJILLO-DEMO", code }] };
}

function document(content = "%PDF-1.7\n%%EOF", version = 1, kind = "titulo") {
  const form = new FormData();
  form.set("kind", kind);
  form.set("version", version.toString());
  form.set("document", new Blob([content], { type: "application/pdf" }), "archivo.pdf");
  return form;
}

before(async () => {
  assert(process.env.TEST_MYSQL_PASSWORD, "Configura TEST_MYSQL_PASSWORD para un MySQL local de pruebas.");
  const serverPublicKey = process.env.TEST_MYSQL_PUBLIC_KEY ? await readFile(process.env.TEST_MYSQL_PUBLIC_KEY) : undefined;
  const options = { host: "127.0.0.1", port, serverPublicKey, timezone: "Z", dateStrings: true };
  directory = await mkdtemp(join(tmpdir(), "predio-fase5-"));
  root = await mysql.createConnection({ ...options, user: process.env.TEST_MYSQL_USER || "root", password: process.env.TEST_MYSQL_PASSWORD });
  db = { ...options, database: dbName, user: appUser, password: randomBytes(32).toString("hex") };
  await provision(root, db, migrator);
  pool = mysql.createPool(db);
  await setupChain();
  server = createApp({ pool, config, chain }).listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  chain?.close();
  if (baseline) await provider.send("evm_revert", [baseline]);
  provider?.destroy();
  await pool?.end();
  if (root) {
    await root.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
    await root.query("DROP USER IF EXISTS ?@'localhost', ?@'localhost'", [appUser, migrator.user]);
    await root.end();
  }
  if (directory) await rm(directory, { recursive: true, force: true });
});

test("migra PDF históricos sin inventar clasificación ni modificar referencias", async () => {
  const name = dbName + "_legacy";
  await root.query("CREATE DATABASE " + name);
  const legacy = await mysql.createConnection({ ...db, database: name, user: process.env.TEST_MYSQL_USER || "root",
    password: process.env.TEST_MYSQL_PASSWORD });
  try {
    const migrations = new URL("../../database/migrations/", import.meta.url);
    for (const file of (await readdir(migrations)).filter(f => /^00[1-5]_/.test(f)).sort()) {
      const content = await readFile(new URL(file, migrations), "utf8");
      for (const sql of content.split(";").map(s => s.trim()).filter(Boolean)) await legacy.query(sql);
    }
    const ref = randomBytes(32);
    await legacy.query("INSERT INTO users(id,email,password_hash) VALUES('u','legacy@example.test','test')");
    await legacy.query("INSERT INTO properties(id,owner_id,property_key) VALUES('p','u',?)", [randomBytes(32)]);
    await legacy.query("INSERT INTO property_versions(property_id,version,version_ref,title,summary,area,zone,state) VALUES('p',1,?,'T','S',1,'Z','approved')", [ref]);
    const pdf = Buffer.from("%PDF-1.7\n%%EOF");
    await legacy.query("INSERT INTO property_documents VALUES('d','p',1,'legacy-test',?)", [pdf.length]);
    await assert.rejects(migrate(legacy, name, directory), { code: "ENOENT" });
    await writeFile(join(directory, "legacy-test"), pdf);
    await migrate(legacy, name, directory);
    const result = await one(legacy, "SELECT * FROM property_documents JOIN property_versions USING(property_id,version)");
    assert.equal(result.kind, null);
    assert.deepEqual(result.sha256, createHash("sha256").update(pdf).digest());
    assert.deepEqual(result.version_ref, ref);
    const v2 = JSON.parse(await readFile(new URL("../../deployments/sepolia-v2.json", import.meta.url), "utf8"));
    for (const id of ["1", "2"]) {
      const status = await integrity(legacy, directory, result, {}, { chainId: 11155111, nft: v2.contracts.PredioNFT.address }, id);
      assert.deepEqual(status, { legacy: true, verifiable: false, matches: null });
    }
  } finally {
    await legacy.end();
    await root.query("DROP DATABASE " + name);
  }
});

test("MySQL 8.4: migración idempotente, checksum, permisos mínimos y rollback", async () => {
  const version = await one(root, "SELECT VERSION() AS version");
  assert.match(version.version, /^8\.4\./);
  console.log("MySQL de ensayo:", version.version);
  const migration = await mysql.createConnection({ ...db, ...migrator });
  try {
    await migrate(migration, dbName);
    await root.execute(`DELETE FROM \`${dbName}\`.schema_migrations WHERE version=?`, ["004_chain.sql"]);
    await migrate(migration, dbName);
    const first = await one(migration, "SELECT version,checksum FROM schema_migrations ORDER BY version LIMIT 1");
    await root.execute(`UPDATE \`${dbName}\`.schema_migrations SET checksum=? WHERE version=?`, [Buffer.alloc(32), first.version]);
    try { await assert.rejects(migrate(migration, dbName), /Checksum incompatible/); } finally {
      await root.execute(`UPDATE \`${dbName}\`.schema_migrations SET checksum=? WHERE version=?`, [first.checksum, first.version]);
    }
  } finally { await migration.end(); }
  await assert.rejects(pool.query("CREATE TABLE forbidden_probe (id INT)"), { code: "ER_TABLEACCESS_DENIED_ERROR" });
  await assert.rejects(pool.query("SELECT User FROM mysql.user"), { code: "ER_TABLEACCESS_DENIED_ERROR" });
  await assert.rejects(transaction(pool, async (connection) => {
    await connection.execute("INSERT INTO audit_log(action) VALUES(?)", ["rollback.probe"]);
    throw new Error("rollback");
  }), /rollback/);
  assert.equal((await one(pool, "SELECT COUNT(*) AS n FROM audit_log WHERE action='rollback.probe'")).n, 0);
});

test("registra usuarios, protege sesión, errores y privilegios", async () => {
  const initialize = (email,secret) => promisify(execFile)(process.execPath, ["scripts/bootstrap-admin.js"], {
    env: { ...process.env, DB_HOST: db.host, DB_PORT: String(db.port), DB_NAME: db.database,
      DB_USER: db.user, DB_PASSWORD: db.password, DB_SERVER_PUBLIC_KEY: process.env.TEST_MYSQL_PUBLIC_KEY || "",
      BOOTSTRAP_ADMIN_EMAIL: email, BOOTSTRAP_ADMIN_PASSWORD: secret },
  });
  await assert.rejects(initialize("admin@example.test","short"));
  seller = await account("seller");
  await assert.rejects(initialize(seller.email,password));
  assert.equal((await api("GET","/me",null,seller)).data.role,"seller");
  const bootstrap = await initialize("admin@example.test",password);
  await assert.rejects(initialize("another@example.test",password));
  assert.match(bootstrap.stdout, /administrativa inicial habilitada/);
  admin = await account("admin");
  buyer = await account("buyer");
  validator = await account("validator");
  other = await account("other");
  await api("POST","/admin/validators",{email:"anon@example.test",password},null,401);
  for(const user of [admin,validator]){
    await api("POST","/auth/profile",{role:"seller"},user,403);
    await api("POST","/properties",{},user,403);
    await api("GET","/agreements",null,user,403);
  }
  for (const role of ["admin","validator"]) {
    await api("POST","/auth/register",{email:"intruso@example.test",password,role},null,400);
  }
  for(const user of [seller,buyer,validator]){
    await api("POST","/admin/validators",{email:"intruso@example.test",password},user,403);
    await api("GET","/admin/users",null,user,403);
  }
  await api("POST","/admin/validators",{email:buyer.email,password},admin,409);
  await api("POST","/admin/validators",{email:"intruso@example.test",password,role:"admin"},admin,400);
  await api("PATCH","/admin/validators/"+buyer.id,{enabled:true},admin,404);
  assert.equal(Number((await one(pool,"SELECT COUNT(*) n FROM commercial_profiles c JOIN users u ON c.user_id=u.id WHERE u.role IN ('admin','validator')")).n),0);
  await api("POST", "/auth/register", { email: " SELLER@example.test ", password, role:"seller" }, null, 409);
  await api("POST", "/auth/login", { email: seller.email, password: "' OR 1=1 --" }, null, 401);
  await api("POST", "/auth/logout", null, buyer, 403, { Origin: "https://third-party.example" });
  await api("GET", "/me", null, buyer, 200);
  await api("GET", "/admin/users", null, buyer, 403);
  await api("GET", "/admin/users", null, admin);
  await api("POST", "/auth/logout", null, other, 204);
  await api("GET", "/me", null, other, 401);
  const relog = await api("POST", "/auth/login", { email: other.email, password });
  other.cookie = relog.response.headers.get("set-cookie").split(";")[0];
});

test("una cuenta anterior sin historial elige perfil una sola vez", async () => {
  const prior = await one(pool, "SELECT id FROM users WHERE email=?", [other.email]);
  await root.execute(`DELETE FROM \`${dbName}\`.commercial_profiles WHERE user_id=?`, [prior.id]);
  const session = other;
  assert.equal((await api("GET","/me",null,session)).data.role,"unassigned");
  await api("GET","/requests/mine",null,session,403);
  await api("POST","/auth/profile",{role:"validator"},session,400);
  await api("POST","/auth/profile",{role:"buyer"},session,204);
  assert.equal((await api("GET","/me",null,session)).data.role,"buyer");
  await api("POST","/auth/profile",{role:"seller"},session,403);
});

test("valida contexto, firma, expiración y consumo concurrente de desafíos", async () => {
  await api("POST", "/wallet/challenges", { purpose: "link", address: seller.wallet.address, chainId: 11155111 }, seller, 400);
  const permit = await proof(seller, "link");
  await api("POST", "/wallet/link", permit, buyer, 409);
  await api("POST", "/wallet/link", { ...permit, signature: await buyer.wallet.signMessage("mensaje ajeno") }, seller, 403);
  const replay = await Promise.all(Array.from({ length: 2 }, () =>
    fetch(base + "/api/v1/wallet/link", { method: "POST", headers: {
      "Content-Type": "application/json", "X-Predio-Request": "1", Cookie: seller.cookie,
    }, body: JSON.stringify(permit) })));
  assert.deepEqual(replay.map(({ status }) => status).sort(), [200, 409]);
  const expired = await proof(buyer, "link");
  await pool.execute("UPDATE challenges SET expires_at=UTC_TIMESTAMP()-INTERVAL 1 SECOND WHERE user_id=?", [buyer.id]);
  await api("POST", "/wallet/link", expired, buyer, 409);
  await link(buyer);
  await link(validator);
  await link(other);
  const next = tempKey().connect(provider);
  const old = await proof(other, "change-old");
  const nextProof = await proof(other, "change-new", next);
  await api("POST", "/wallet/change", { password, old, next: nextProof }, other);
  other.wallet = next;
  await Promise.all([validator, seller, buyer, other].map(({ wallet }) => fund(wallet)));
});

test("expedientes, PDF privado, subsanación, aprobación firmada y emisión real", async () => {
  await send(nft.connect(governor).setValidator(validator.wallet.address, true));
  await sync();
  assert.equal((await api("GET","/me",null,validator)).data.role,"validator");
  property = (await api("POST", "/properties", card("REG-00000001"), seller, 201)).data;
  await api("POST", "/properties", card(" ｒｅｇ-０００００００１ "), seller, 409);
  await api("POST", `/properties/${property.id}/submit`, { version: 1 }, seller, 409);
  await api("POST", `/properties/${property.id}/documents`, document("<html>"), seller, 400);
  const doc = (await api("POST", `/properties/${property.id}/documents`, document(), seller, 201)).data;
  assert.equal(doc.sha256, createHash("sha256").update("%PDF-1.7\n%%EOF").digest("hex"));
  await api("POST", `/properties/${property.id}/submit`, { version: 1 }, seller, 409);
  await api("POST", `/properties/${property.id}/documents`, document(), seller, 409);
  await api("POST", `/properties/${property.id}/documents`, document(undefined, 1, "otro"), seller, 400);
  for (const kind of ["plano","memoria","identidad","colindancias"]) {
    await api("POST", `/properties/${property.id}/documents`, document(undefined, 1, kind), seller, 201);
  }
  await api("GET", `/documents/${doc.id}`, null, buyer, 404);
  await api("GET", `/documents/${doc.id}`, null, admin, 404);
  await api("POST", `/properties/${property.id}/submit`, { version: 1 }, seller);
  await api("POST", `/admin/reviews/${property.id}/assignment`, { validatorId: validator.id, version: 1 }, admin, 204);
  const downloaded = await api("GET", `/documents/${doc.id}`, null, validator);
  assert.equal(downloaded.data, "%PDF-1.7\n%%EOF");
  assert.match(downloaded.response.headers.get("content-disposition"), /^attachment/);
  const firstReview = `/review/${property.id}`;
  const before = (await api("GET", firstReview + "/checklist", null, validator)).data;
  await api("PUT", firstReview + "/checklist", { version: 1, items: before.items.map(entry => ({ ...entry, checked: true })) }, validator);
  for (const file of (await api("GET", `/properties/${property.id}`, null, validator)).data.documents) {
    await api("POST", firstReview + "/documents/" + file.id, { version: 1, decision: "aceptado" }, validator, 204);
  }
  const missing = await api("POST", firstReview + "/decision", { version: 1, decision: "approved", reason: "Sin mapa" }, validator, 409);
  assert.equal(missing.data.error.code, "GEO_OVERLAP_UNRESOLVED");
  await api("POST", `/review/${property.id}/documents/${doc.id}`, { version: 1, decision: "observado", reason: "Aclarar área" }, validator, 204);
  await api("POST", `/review/${property.id}/decision`, { version: 1, decision: "observed", reason: "Aclarar área." }, validator);
  const revised = await api("POST", `/properties/${property.id}/revise`, { version: 1 }, seller, 201);
  assert.equal(revised.data.version, 2);
  await api("PATCH", `/properties/${property.id}/draft`, { ...card("REG-00000001"), version: 1 }, seller, 409);
  await api("POST", `/properties/${property.id}/documents`, document(undefined, 2), seller, 409);
  for (const kind of ["titulo","plano","memoria","identidad","colindancias"]) {
    await api("POST", `/properties/${property.id}/documents`, document("%PDF-1.7\n" + kind + "\n%%EOF", 2, kind), seller, 201);
  }
  const geometry = { type: "Polygon", coordinates: [[[-79,-8],[-79,-8.001],[-79.001,-8.001],[-79,-8]]] };
  await api("PUT", `/geometry/${property.id}`, { version: 2, geometry }, seller);
  await api("POST", `/properties/${property.id}/submit`, { version: 2 }, seller);
  await api("POST", `/admin/reviews/${property.id}/assignment`, { validatorId: validator.id, version: 2 }, admin, 204);
  const route = `/review/${property.id}`;
  const approve = { version: 2, decision: "approved", reason: "Verificado" };
  await api("GET", route + "/checklist", null, seller, 403);
  const items = (await api("GET", route + "/checklist", null, validator)).data.items;
  assert.equal((await api("POST", route + "/decision", approve, validator, 409)).data.error.code, "CHECKLIST_INCOMPLETE");
  await api("PUT", route + "/checklist", { version: 2, items: items.map(entry => ({ ...entry, checked: true })) }, validator);
  await api("POST", route + "/decision", approve, validator, 409);
  const docs = (await api("GET", `/properties/${property.id}`, null, validator)).data.documents;
  assert.equal(docs.find(d => d.kind === "titulo").decision, "subsanado");
  for (const d of docs) await api("POST", route + "/documents/" + d.id, { version: 2, decision: "aceptado" }, validator, 204);
  const otherProperty = (await api("POST", "/properties", card("REG-00000002", "Otro sector"), seller, 201)).data;
  await api("PUT", `/geometry/${otherProperty.id}`, { version: 1, geometry }, seller);
  for (const d of docs) await api("POST", `/properties/${otherProperty.id}/documents`, document(undefined, 1, d.kind), seller, 201);
  await api("POST", `/properties/${otherProperty.id}/submit`, { version: 1 }, seller);
  assert.equal((await api("POST", route + "/decision", approve, validator, 409)).data.error.code, "GEO_OVERLAP_UNRESOLVED");
  await api("POST", `/review/${property.id}/decision`, { geoResolutions: { [otherProperty.id]: "Deslinde académico comprobado" }, version: 2, decision: "approved", reason: "Reglas académicas satisfechas." }, validator);
  const { terms, signature } = (await api("POST", `/review/${property.id}/approval-permit`, { version: 2 }, validator)).data;
  await send(nft.connect(validator.wallet).approveProperty(terms.propertyKey, terms.versionRef, terms.recipient,
    terms.epoch, terms.sigExpiry, terms.nonce, signature));
  await send(nft.connect(validator.wallet).mintProperty(terms.propertyKey, terms.versionRef, terms.recipient));
  await sync();
  assert.equal((await api("GET", "/properties/mine", null, seller)).data.tokens[0].tokenId, "1");
  await api("POST", `/review/${property.id}/approval-permit`, { version: 2 }, validator, 409);
});

test("pasaporte anónimo, QR, metadatos y ficha inexistente", async () => {
  const {data:p}=await api("GET","/passports/1");
  assert.equal(p.geometry.type, "Polygon");
  assert(p.areaCalc > 0 && p.perimeter > 0 && p.requirements.complete && p.integrity.matches);
  assert.equal(p.requirements.accepted.length, 5);
  assert(!JSON.stringify(p).includes('"note"'));
  await api("GET", "/admin/observations", null, buyer, 403);
  const observations = (await api("GET", "/admin/observations", null, admin)).data;
  assert.deepEqual(observations.map(o => o.kind), [null, "titulo"]);
  const verify = async () => (await api("GET", "/passports/1/integrity")).data;
  assert.deepEqual(await verify(), { stale: false, legacy: false, verifiable: true, matches: true });
  const file = await one(pool, "SELECT storage_key FROM property_documents WHERE property_id=? AND version=2 LIMIT 1", [property.id]);
  const path = join(config.storage, file.storage_key);
  const original = await readFile(path);
  try {
    await writeFile(path, "alterado");
    assert.equal((await verify()).matches, false);
  } finally { await writeFile(path, original); }
  assert.equal(p.contract,nft.target.toLowerCase());
  assert.equal(p.stale,false);
  assert.equal(p.url,origin+"/pasaporte/31337/"+p.contract+"/1");
  const image=await fetch(base+"/api/v1/passports/1/qr");
  assert.equal(image.headers.get("content-type"),"image/png");
  const {width,height,data}=PNG.sync.read(Buffer.from(await image.arrayBuffer()));
  assert.equal(jsQR(new Uint8ClampedArray(data),width,height).data,p.url);
  const html=await fetch(base+new URL(p.url).pathname);
  assert.equal(html.status,200);
  assert.equal(html.headers.get("set-cookie"),null);
  const meta=await (await fetch(base+"/metadata/1")).json();
  assert.equal(meta.external_url,p.url);
  const text=JSON.stringify([p,meta,await html.text(),(await api("GET","/passports/1/history")).data]);
  for(const secret of [seller.email,seller.wallet.address.toLowerCase(),property.id,"REG-00000001","versionRef","storage_key",".pdf","recipient","requestRef"]) assert(!text.includes(secret),secret);
  for(const path of ["/passports/999","/passports/999/history","/passports/999/qr","/metadata/999"]) await api("GET",path,null,null,404);
  for(const path of ["/passports/0","/passports/01","/passports/-1"]) await api("GET",path,null,null,400);
  assert.equal((await fetch(base+"/pasaporte/31337/"+p.contract+"/999")).status,404);
});

test("publicación, solicitudes, reserva durable, aceptación tardía y proyección de venta", async () => {
  const listing = (await api("POST", "/listings", { tokenId: "1", priceWei: price }, seller, 201)).data;
  await api("POST", `/listings/${listing.id}/requests`, { revision: 1 }, seller, 403);
  const old = (await api("POST", `/listings/${listing.id}/requests`, { revision: 1 }, buyer, 201)).data;
  await api("PATCH", `/listings/${listing.id}`, { revision: 1, priceWei: price }, seller, 204);
  await api("POST", `/requests/${old.id}/acceptance-permit`, {}, seller, 409);
  const request = (await api("POST", `/listings/${listing.id}/requests`, { revision: 2 }, buyer, 201)).data;
  const competing = (await api("POST", `/listings/${listing.id}/requests`, { revision: 2 }, other, 201)).data;
  await api("POST", `/listings/${listing.id}/requests`, { revision: 2 }, buyer, 409);
  const permit = (await api("POST", `/requests/${request.id}/acceptance-permit`, {}, seller)).data;
  const recovered = (await api("POST", `/requests/${request.id}/acceptance-permit`, {}, seller)).data;
  assert.deepEqual(recovered, permit);
  await api("POST", `/requests/${competing.id}/acceptance-permit`, {}, seller, 409);
  await api("POST", `/requests/${request.id}/withdraw`, {}, buyer, 409);
  await api("DELETE", `/listings/${listing.id}`, undefined, seller, 409);
  const issued = await send(market.connect(seller.wallet).accept(permit.terms, permit.signature));
  await provider.send("evm_setNextBlockTimestamp", [permit.terms.sigExpiry]);
  await provider.send("evm_mine", []);
  await sync();
  const accepted = (await api("GET", "/requests/mine", null, buyer)).data.requests.find(({ id }) => id === request.id);
  assert.equal(accepted.state, "accepted");
  await api("POST", "/transactions", { hash: issued.hash }, seller, 202);
  assert.equal((await api("GET", `/transactions/${issued.hash}`, null, seller)).data.state, "confirmed");
  await api("GET", `/transactions/${issued.hash}`, null, buyer, 404);

  const passportURL=(await api("GET","/passports/1")).data.url;
  const publicHistory=async()=> (await api("GET","/passports/1/history")).data;
  const branch = await provider.send("evm_snapshot", []);
  await send(market.connect(buyer.wallet).deposit(accepted.agreementId, { value: price }));
  await send(market.connect(seller.wallet).settle(accepted.agreementId));
  await sync();
  await sync();
  const detail = () => api("GET", `/agreements/${accepted.agreementId}`, null, seller);
  assert.equal((await detail()).data.creditWei, price);
  assert.equal((await api("GET", "/properties/mine", null, buyer)).data.tokens[0].tokenId, "1");
  const soldHistory=await publicHistory();
  assert.equal((await api("GET","/passports/1")).data.url,passportURL);
  assert.deepEqual(soldHistory.events.map(e=>e.kind),["PropertyMinted","AgreementAccepted","DepositReceived","Transfer","AgreementSettled"]);
  assert.equal(soldHistory.events[3].hash,soldHistory.events[4].hash);
  assert(soldHistory.events[3].index<soldHistory.events[4].index);
  const candidate = tempKey();
  await api("POST", "/wallet/change", {
    password, old: await proof(seller, "change-old"), next: await proof(seller, "change-new", candidate),
  }, seller, 409);
  assert(await provider.send("evm_revert", [branch]));
  // El respaldo o la punta reducida no deben confundirse con una bifurcación verificada.
  assert.equal(await chain.sync(), false);
  assert.equal((await api("GET", "/health")).data.stale, true);
  assert.deepEqual(await publicHistory(),{...soldHistory,stale:true});
  assert((await api("GET","/metadata/1")).data.stale);
  await provider.send("evm_mine", []);
  await provider.send("evm_mine", []);
  await sync();
  assert.equal((await detail()).data.state, "waiting");
  const canonical=await publicHistory();
  assert.equal(canonical.stale,false);
  assert.deepEqual(canonical.events.map(e=>e.kind),["PropertyMinted","AgreementAccepted"]);
  assert(!JSON.stringify(canonical).includes(soldHistory.events[4].hash));
  assert.equal((await detail()).data.creditWei, "0");
  assert.equal((await api("GET", "/properties/mine", null, buyer)).data.tokens.length, 0);
});

test("expiración canónica sin aceptación, reinicio y suspensión de sesiones", async () => {
  // Cierra el acuerdo huérfano de depósito por vencimiento y vuelve a publicar el NFT.
  const { data } = await api("GET", "/agreements/1", null, buyer);
  await provider.send("evm_setNextBlockTimestamp", [Number(data.expiresAt)]);
  await send(market.expire(1));
  await sync();
  async function offer() {
    const listing = (await api("POST", "/listings", { tokenId: "1", priceWei: price }, seller, 201)).data;
    const request = (await api("POST", "/listings/"+listing.id+"/requests", { revision: 1 }, buyer, 201)).data;
    return { listing, request };
  }
  let {listing, request} = await offer();
  const headers = { Cookie: seller.cookie, Origin: origin, "X-Predio-Request":"1", "Content-Type":"application/json" };
  const path = "/requests/"+request.id+"/acceptance-permit";
  const [sign, close] = await Promise.all([
    fetch(base+"/api/v1"+path,{method:"POST",headers,body:"{}"}),
    fetch(base+"/api/v1/listings/"+listing.id,{method:"DELETE",headers})
  ]);
  let permit;
  if (sign.status === 200) {
    assert.equal(close.status,409);
    permit = await sign.json();
    assert.deepEqual((await api("POST",path,{},seller)).data,permit);
  } else {
    assert.equal(close.status,204);
    assert.equal(sign.status,409);
    await api("POST",path,{},seller,409);
    ({request} = await offer());
    permit = (await api("POST","/requests/"+request.id+"/acceptance-permit",{},seller)).data;
  }
  const restarted = await createChain(pool, config);
  try { assert(await restarted.sync()); } finally { restarted.close(); }
  await api("POST", `/requests/${request.id}/withdraw`, {}, buyer, 409);
  await provider.send("evm_setNextBlockTimestamp", [permit.terms.sigExpiry]);
  await provider.send("evm_mine", []);
  await api("POST", `/requests/${request.id}/withdraw`, {}, buyer, 503);
  await sync();
  await api("POST", `/requests/${request.id}/withdraw`, {}, buyer);
  await api("PATCH", `/admin/users/${other.id}/status`, { active: false }, admin, 204);
  await api("GET", "/me", null, other, 401);
});

test("reorganización de la aceptación rearma la reserva y el reembolso canónico se contabiliza una vez", async () => {
  const catalog = (await api("GET", "/listings")).data.listings;
  assert.equal(catalog.length, 1);
  const listing = catalog[0];
  await api("PATCH", `/listings/${listing.id}`, { revision: listing.revision, priceWei: price }, seller, 204);
  const request = (await api("POST", `/listings/${listing.id}/requests`, { revision: listing.revision + 1 }, buyer, 201)).data;
  const permit = (await api("POST", `/requests/${request.id}/acceptance-permit`, {}, seller)).data;
  const snapshot = await provider.send("evm_snapshot", []);
  await send(market.connect(seller.wallet).accept(permit.terms, permit.signature));
  await sync();
  const requestStatus = async () => (await api("GET", "/requests/mine", null, buyer)).data.requests.find(({ id }) => id === request.id);
  assert.equal((await requestStatus()).state, "accepted");
  assert(await provider.send("evm_revert", [snapshot]));
  await provider.send("evm_mine", []);
  await sync();
  assert.equal((await requestStatus()).state, "signing");
  const retried = (await api("POST", `/requests/${request.id}/acceptance-permit`, {}, seller)).data;
  assert.deepEqual(retried, permit);
  await send(market.connect(seller.wallet).accept(retried.terms, retried.signature));
  await sync();
  const agreement = (await requestStatus()).agreementId;
  const detail = async () => (await api("GET", `/agreements/${agreement}`, null, buyer)).data;
  await send(market.connect(buyer.wallet).deposit(agreement, { value: price }));
  const expiry = (await detail()).expiresAt;
  await provider.send("evm_setNextBlockTimestamp", [Number(expiry)]);
  await send(market.expire(agreement));
  await sync();
  await sync();
  assert.equal((await detail()).creditWei, price);
  assert.equal((await detail()).state, "expired");
  await send(market.connect(buyer.wallet).withdraw(price));
  await sync();
  assert.equal((await detail()).creditWei, "0");
  assert.equal(await nft.ownerOf(1), seller.wallet.address);
});

test("un RPC con recibos incompletos congela la proyección y el respaldo válido la recupera", async () => {
  const faulty = createServer(async (req, res) => {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const call = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (call.method === "eth_getBlockReceipts") {
        res.setHeader("content-type", "application/json").end(JSON.stringify({ jsonrpc: "2.0", id: call.id, result: [] }));
      } else {
        const upstream = await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify(call) });
        res.setHeader("content-type", "application/json").end(await upstream.text());
      }
    } catch { res.writeHead(502).end(); }
  }).listen(0, "127.0.0.1");
  await once(faulty, "listening");
  const faultyUrl = `http://127.0.0.1:${faulty.address().port}`;
  const bad = await createChain(pool, { ...config, rpc: faultyUrl });
  const backup = await createChain(pool, { ...config, rpc: faultyUrl, fallback: rpc });
  try {
    await send(market.connect(governor).setDuration(3600));
    assert.equal(await bad.sync(), false);
    assert.equal((await api("GET", "/health")).data.stale, true);
    assert.equal(await backup.sync(), true);
    const projected = await chain.state(pool);
    assert.equal(projected.projection.duration, 3600);
    assert.equal(projected.fresh, 1);
  } finally {
    bad.close();
    backup.close();
    await new Promise((resolve) => faulty.close(resolve));
  }
});


test("una revocación en cadena retira el acceso de revisión y bloquea nuevas constancias", async () => {
  await send(nft.connect(governor).setValidator(validator.wallet.address, false));
  await sync();
  const historical = (await api("GET", `/properties/${property.id}`, null, seller)).data.documents.find((doc) => doc.version === 2);
  await api("GET", `/documents/${historical.id}`, null, validator, 403);
  await api("GET", "/review/queue", null, validator, 403);
  await api("POST", `/review/${property.id}/approval-permit`, { version: 2 }, validator, 409);
});



test("los perfiles comerciales son obligatorios y exclusivos", async () => {
  for (const role of [undefined, "admin"]) {
    await api("POST", "/auth/register", { email:"fake@example.test", password, role }, null, 400);
  }
  for (const [actor, expected] of [[buyer,"buyer"], [seller,"seller"]]) {
    assert.equal((await api("GET","/me",null,actor)).data.role, expected);
    await api("POST","/auth/profile",{role:expected==="buyer"?"seller":"buyer"},actor,403);
  }
  for(const path of ["/properties","/listings","/requests/unknown/acceptance-permit","/requests/unknown/reject"]) {
    await api("POST",path,{role:"seller"},buyer,403);
  }
  await api("GET","/listings/mine",null,buyer,403);
  await api("POST","/requests/unknown/withdraw",{},seller,403);
  await api("POST","/listings/unknown/requests",{},seller,403);
  await api("POST","/properties",{},admin,403);
});


