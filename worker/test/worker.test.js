import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import jsQR from "jsqr";
import {PNG} from "pngjs";
import {build} from "../build.js";
import {validate} from "../validate.js";
import {collect} from "../sync.js";
import worker from "../src/index.js";

const nft="0x"+"1".repeat(40),market="0x"+"2".repeat(40),chainId=11155111;
const origin="https://prediounico-sepolia.fixture.workers.dev",api="http://127.0.0.1:13007";
const manifest={chainId,contracts:{PredioNFT:{address:nft},PredioMarketplace:{address:market}},settings:{metadataBaseURI:origin+"/metadata/"}};
const id=chainId+"/"+nft+"/1";
const path="/pasaporte/"+id;
function fixture(){
  return {
    health:{chainId,database:"ok",height:20,stale:false},
    "chain/config":{chainId,nft,market},
    "passports/1":{id,chainId,contract:nft,tokenId:"1",url:origin+path,stale:false,
      title:"Parcela modelo",summary:"Ejemplo de ensayo",area:"150.00",zone:"Zona ficticia",email:"private@example.org"},
    "passports/1/history":{id,stale:false,events:[
      {kind:"PropertyMinted",block:10,index:1,contract:nft,hash:"0x"+"a".repeat(64),timestamp:1780000000,owner:"private"},
      {kind:"AgreementAccepted",block:15,index:0,contract:market,hash:"0x"+"b".repeat(64),timestamp:1780000100}
    ]}
  };
}
const read=data=>collect(api,manifest,["1"],async url=>Response.json(data[url.split("/api/v1/")[1]]));
test("la copia excluye datos de usuario y sustituye eventos huérfanos",async()=>{
  const data=fixture();
  const first=await read(data);
  assert(!JSON.stringify(first).includes("private"));
  data["passports/1/history"].events.pop();
  const next=await read(data);
  assert.equal(next.tokens[0].events.length,1);
  assert(!JSON.stringify(next).includes("b".repeat(64)));
});
test("rechaza proyecciones locales, antiguas, ajenas o incompletas",async()=>{
  for(const mutate of [d=>d.health.chainId=31337,d=>d.health.stale=true,d=>d["chain/config"].nft=market,
    d=>d["passports/1"].url="http://localhost",d=>d["passports/1/history"].stale=true,
    d=>d["passports/1/history"].events.reverse(),d=>d["passports/1/history"].events[0].contract=market]){
    const data=fixture();mutate(data);await assert.rejects(read(data));
  }
  await assert.rejects(collect(api,manifest,["1"],async()=>new Response(null,{status:404})));
  await assert.rejects(collect("http://127.0.0.1:3000",manifest,["1"]));
});
test("lista cerrada, textos sensibles, token duplicado y rutas manipuladas",async()=>{
  for(const extra of [{owner:"persona"},{zone:"a@example.org"},{title:"<script>"},{summary:"doc.pdf"},
    {summary:"-8.12345"},{tokenId:"../.env"},{zone:"CAT-12345678"}]){
    const s=await read(fixture());Object.assign(s.tokens[0],extra);assert.throws(()=>validate(s));
  }
  const s=await read(fixture());s.tokens.push(s.tokens[0]);assert.throws(()=>validate(s));
});
test("deniega operaciones de escritura y rutas privadas sin tocar ASSETS",async()=>{
  for(const route of ["/","/.env","/public.json","/wrangler.jsonc","/api/v1/admin","/api/v1/documents","/metadata/1.json",
    "/metadata/%2e%2e/x","/metadata/1%2fsecret","/storage/private/a.pdf","/pasaporte/31337/"+nft+"/1"]){
    assert.equal((await worker.fetch(new Request(origin+route),{})).status,404);
  }
  assert.equal((await worker.fetch(new Request(origin+"/metadata/1",{method:"POST"}),{})).status,405);
});
test("metadatos, imagen, QR, ficha e historial corresponden al mismo token",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"predio-assets-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await build(await read(fixture()),dir);
  const env={ASSETS:{async fetch(req){
    assert(!req.headers.has("cookie"));
    try{return new Response(await readFile(join(dir,new URL(req.url).pathname)));}
    catch{return new Response(null,{status:404});}
  }}};
  const get=(p,method="GET")=>worker.fetch(new Request(origin+p,{method,headers:{cookie:"example"}}),env);
  const meta=await (await get("/metadata/1")).json();
  assert.equal(meta.external_url,origin+path);
  assert.equal(meta.image,origin+"/images/1");
  assert.match(await (await get("/images/1")).text(),/<svg/);
  const png=PNG.sync.read(Buffer.from(await (await get("/qr/1")).arrayBuffer()));
  assert.equal(jsQR(new Uint8ClampedArray(png.data),png.width,png.height).data,meta.external_url);
  const history=await (await get("/history/1")).json();
  assert.equal(history.id,id);
  const html=await (await get(path)).text();
  assert(html.includes("https://sepolia.etherscan.io/tx/"+history.events[0].hash));
  assert.equal((await get("/metadata/2")).status,404);
  assert.equal((await get("/metadata/1","HEAD")).body,null);
});
