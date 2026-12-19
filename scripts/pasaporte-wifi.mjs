import { networkInterfaces } from "node:os";
import { isIPv4 } from "node:net";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import QRCode from "qrcode";
import { renderPassport } from "../frontend/js/history.js";

const local = "http://127.0.0.1:13007";
const read = path => readFileSync(new URL("../"+path,import.meta.url));
const nft = JSON.parse(read("deployments/sepolia-v2.json")).contracts.PredioNFT.address;
const template = read("frontend/pages/pasaporte.html").toString()
  .replace(/<script[^>]+><\/script>/g,"")
  .replace('href="/"','href="#ficha"')
  .replace(/<a [^>]+href="\/#explorar".*?<\/a>/,'<a class="button ghost" href="">Actualizar ficha</a>');

export function validAddress(ip) {
  return isIPv4(ip) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}

export async function sharePassport(ip, token) {
  if (!validAddress(ip) && ip!=="127.0.0.1") throw Error("Usa una IPv4 privada.");
  if (!/^[1-9]\d{0,77}$/.test(token) || BigInt(token)>=2n**256n) throw Error("NFT inválido.");
  const base="/api/v1/passports/"+token;
  const host=ip+":13011";
  const route="/ficha/"+randomUUID();
  const url="http://"+host+route;
  const assets=new Map([[route+"/qr",["image/png",await QRCode.toBuffer(url,{width:480,margin:4})]]]);
  for (const file of ["css/main.css","css/workspace.css","css/passport.css","assets/valle.webp"]) {
    assets.set("/ui/"+file,[file.endsWith(".css")?"text/css; charset=utf-8":"image/webp",read("frontend/"+file)]);
  }
  async function page(){
    const [p,history]=await Promise.all([base,base+"/history"].map(async path=>{
      const res=await fetch(local+path,{redirect:"error",signal:AbortSignal.timeout(5000)});
      if (!res.ok) throw Error("Pasaporte no disponible en Sepolia V2.");
      return res.json();
    }));
    if (p.chainId!==11155111 || p.contract.toLowerCase()!==nft.toLowerCase() || p.tokenId!==token || history.id!==p.id)
      throw Error("El pasaporte no coincide con el NFT de Sepolia V2.");
    return template.replace("<!--passport-->",()=>renderPassport({...p,url,events:history.events,stale:p.stale||history.stale},{wifi:true}));
  }
  await page();
  const server=createServer(async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Content-Security-Policy","default-src 'none'; img-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader("Referrer-Policy","no-referrer");
    res.setHeader("X-Content-Type-Options","nosniff");
    if(req.headers.host!==host || req.method!=="GET") return res.writeHead(403).end();
    const asset=assets.get(req.url);
    if(asset) return res.writeHead(200,{"Content-Type":asset[0]}).end(asset[1]);
    if(req.url!==route) return res.writeHead(404).end();
    try {
      const html=await page();
      res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(html);
    } catch {
      res.writeHead(503,{"Content-Type":"text/plain; charset=utf-8"}).end("Ficha no disponible. Comprueba la API local.");
    }
  });
  await new Promise((resolve,reject)=>server.once("error",reject).listen(13011,ip,resolve));
  return {server,url};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const ips=Object.values(networkInterfaces()).flat().filter(x=>!x.internal&&validAddress(x.address)).map(x=>x.address);
  const ip=process.argv[3] || (ips.length===1 ? ips[0] : "");
  if(!ips.includes(ip)){
    console.error("Indica la IPv4 de tu Wi-Fi con npm run demo:qr -- 1 <IPv4>. Disponibles:",ips.join(", ")||"ninguna");
    process.exitCode=1;
  } else {
    const {url}=await sharePassport(ip,process.argv[2]||"1");
    console.log("Abre esta ficha en la PC para mostrar el QR Wi-Fi:",url);
    console.log("Solo lectura. Ctrl+C para dejar de compartir.");
  }
}
