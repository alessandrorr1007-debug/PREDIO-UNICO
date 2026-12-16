import {mkdir,readFile,writeFile,rm,lstat} from "node:fs/promises";
import {resolve,dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import QRCode from "qrcode";
import {validate} from "./validate.js";

const root=fileURLToPath(new URL(".",import.meta.url));
const labels={PropertyMinted:"Emisión",Transfer:"Transferencia",AgreementAccepted:"Acuerdo aceptado",
  DepositReceived:"Depósito recibido",AgreementSettled:"Venta liquidada",AgreementExpired:"Acuerdo vencido",AgreementCancelled:"Acuerdo cancelado"};
const esc=s=>s.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("'","&#39;");

export async function build(snapshot,dir) {
  validate(snapshot);
  await mkdir(dir,{recursive:true});
  async function emit(path,body){
    const file=join(dir,path);
    await mkdir(dirname(file),{recursive:true});
    await writeFile(file,body,{flag:"wx"});
  }
  // Keep the initial build valid without creating fictitious Sepolia tokens.
  await emit("404.html","<!doctype html><title>PredioÚnico</title>Ficha no disponible");
  if(!snapshot)return;
  const {origin,nft,chainId,height}=snapshot;
  for(const t of snapshot.tokens){
    const id=t.tokenId;
    const path="/pasaporte/"+chainId+"/"+nft+"/"+id;
    const external_url=origin+path;
    const events=t.events.map(e=>({...e,explorer:"https://sepolia.etherscan.io/tx/"+e.hash}));
    const attributes=Object.entries({"Área (m²)":t.area,Zona:t.zone,Red:"Sepolia",Contrato:nft,Token:id})
      .map(([trait_type,value])=>({trait_type,value}));
    await emit("metadata/"+id+".json",JSON.stringify({name:t.title,description:t.summary,
      image:origin+"/images/"+id,external_url,attributes}));
    await emit("history/"+id+".json",JSON.stringify({id:chainId+"/"+nft+"/"+id,height,events}));
    await emit("qr/"+id+".png",await QRCode.toBuffer(external_url,{width:480,margin:4,errorCorrectionLevel:"M"}));
    await emit("images/"+id+".svg",`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 480">
      <rect width="800" height="480" fill="#073b35"/><path d="M520 180l100-56 100 56-100 56zM520 222l100 56 100-56M520 264l100 56 100-56" fill="none" stroke="#94e0bc" stroke-width="10"/>
      <g fill="#fff" font-family="sans-serif"><text x="48" y="95" font-size="42">PredioÚnico</text>
      <text x="48" y="240" font-size="48">${t.area} m²</text>
      <text x="48" y="400" font-size="26">Sepolia · 11155111</text></g></svg>`);
    const rows=events.map(e=>`<li><b>${labels[e.kind]}</b> · Bloque ${e.block}, evento ${e.index}<br>
      <a href="${e.explorer}">${e.hash}</a></li>`).join("");
    await emit(path.slice(1)+".html",`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>PredioÚnico · NFT ${id}</title><style>body{max-width:48rem;margin:auto;padding:1.5rem;background:#f6f8f5;color:#073b35;font:1rem/1.6 system-ui;overflow-wrap:anywhere}a{color:#096451}li{margin:1rem 0}img{max-width:100%}</style>
      <header>PredioÚnico · Sepolia · NFT ${id}</header><h1>${esc(t.title)}</h1><p>${esc(t.summary)}</p>
      <p>${esc(t.zone)} · ${t.area} m²</p><p>Contrato ERC-721 · ${nft}</p>
      <img width="200" alt="QR del pasaporte" src="/qr/${id}"><p><a href="/metadata/${id}">Metadatos ERC-721</a> · <a href="/history/${id}">Historial JSON</a></p>
      <h2>Historial público</h2><p>Copia hasta el bloque ${height}. Puede haber cambios posteriores.</p><ol>${rows}</ol>
      <footer>Prototipo académico con datos ficticios. El NFT no acredita propiedad legal.</footer></html>`);
  }
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const dir=join(root,"dist");
  const current=await lstat(dir).catch(e=>{if(e.code!=="ENOENT")throw e;});
  if(current && !current.isDirectory())throw Error("Destino de compilación no válido");
  await rm(dir,{recursive:true,force:true});
  const data=JSON.parse(await readFile(join(root,"public.json"),"utf8"));
  await build(data,dir);
  console.log("NFT públicos de Sepolia:",data?.tokens.length??0);
}
