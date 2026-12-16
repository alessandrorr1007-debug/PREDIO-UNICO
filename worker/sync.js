import {readFile,writeFile,rename} from "node:fs/promises";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import {validate} from "./validate.js";

export async function collect(api,manifest,ids,request=fetch) {
  const u=new URL(api);
  assert(u.origin===api && u.protocol==="http:" && u.hostname==="127.0.0.1" && u.port && u.port!=="3000");
  assert(manifest.chainId===11155111);
  const nft=manifest.contracts.PredioNFT.address.toLowerCase();
  const market=manifest.contracts.PredioMarketplace.address.toLowerCase();
  const base=new URL(manifest.settings.metadataBaseURI);
  const origin=base.origin;
  assert(base.href===origin+"/metadata/");
  async function get(path){
    const response=await request(api+"/api/v1/"+path,{redirect:"error",signal:AbortSignal.timeout(10000)});
    assert(response.status===200,"Lectura incompleta. Se conserva la versión anterior.");
    return response.json();
  }
  const health=await get("health");
  assert(health.chainId===11155111 && health.database==="ok" && health.stale===false);
  const {height,chainId}=health;
  const config=await get("chain/config");
  assert(config.chainId===chainId && config.nft===nft && config.market===market);
  const snapshot={chainId,origin,nft,market,height,tokens:[]};
  validate(snapshot);
  assert(ids.length>0);
  for(const tokenId of ids){
    assert(/^[1-9]\d{0,77}$/.test(tokenId));
    const path="passports/"+tokenId;
    const p=await get(path);
    const h=await get(path+"/history");
    const id=chainId+"/"+nft+"/"+tokenId;
    assert(p.id===id && p.tokenId===tokenId && p.chainId===chainId && p.contract===nft &&
      p.url===origin+"/pasaporte/"+id && p.stale===false && h.id===id && h.stale===false);
    const {title,summary,area,zone}=p;
    const events=h.events.map(({kind,contract,hash,block,index,timestamp})=>({kind,contract,hash,block,index,timestamp}));
    snapshot.tokens.push({tokenId,title,summary,area,zone,events});
  }
  validate(snapshot);
  assert.deepEqual(await get("health"),health,"La proyección cambió. Reintenta.");
  return snapshot;
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [api,...ids]=process.argv.slice(2);
  const manifest=JSON.parse(await readFile(new URL("../deployments/sepolia.json",import.meta.url),"utf8"));
  const data=await collect(api,manifest,ids);
  const file=new URL("public.json",import.meta.url);
  const tmp=new URL("public.json.tmp",import.meta.url);
  await writeFile(tmp,JSON.stringify(data,null,2)+"\n",{flag:"wx"});
  await rename(tmp,file);
  console.log("Copia completa de Sepolia actualizada. Revisa el diff antes de publicar.");
}
