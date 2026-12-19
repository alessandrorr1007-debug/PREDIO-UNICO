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

export function wifiAddress(interfaces = networkInterfaces(), override = process.env.PREDIO_WIFI_IP) {
  const candidates = Object.entries(interfaces).flatMap(([name, list]) =>
    list.filter(x => !x.internal && validAddress(x.address)).map(x => ({name, ip:x.address})));
  if (override) {
    if (!candidates.some(x => x.ip === override)) throw Error("PREDIO_WIFI_IP no está asignada a esta PC.");
    return override;
  }
  const wifi = candidates.filter(x => /wi[- ]?fi|wlan|wireless|inalámbr/i.test(x.name) &&
    !/virtual|vethernet|direct/i.test(x.name));
  if (wifi.length === 1) return wifi[0].ip;
  if (candidates.length === 1 && !/virtual|vethernet|vpn|docker|vmware|wsl|tun|tailscale/i.test(candidates[0].name))
    return candidates[0].ip;
  console.warn("QR local. Define PREDIO_WIFI_IP para elegir la red:", candidates.map(x=>x.name+" "+x.ip).join(", ") || "sin IPv4 privada");
}

export async function wifiServer(ip, port=13011) {
  if (!validAddress(ip) && ip!=="127.0.0.1") throw Error("Usa una IPv4 privada.");
  let host;
  const routes=new Map(), tokens=new Map(), assets=new Map();
  function link(token) {
    token=String(token);
    if (!/^[1-9]\d{0,77}$/.test(token) || BigInt(token)>=2n**256n) throw Error("NFT inválido.");
    if (!tokens.has(token)) {
      const route="/ficha/"+randomUUID();
      tokens.set(token,"http://"+host+route);
      routes.set(route,token);
    }
    return tokens.get(token);
  }
  for (const file of ["css/main.css","css/workspace.css","css/passport.css","assets/valle.webp"]) {
    assets.set("/ui/"+file,[file.endsWith(".css")?"text/css; charset=utf-8":"image/webp",read("frontend/"+file)]);
  }
  async function page(token){
    const url=link(token);
    const base="/api/v1/passports/"+token;
    const [p,history]=await Promise.all([base,base+"/history"].map(async path=>{
      const res=await fetch(local+path,{redirect:"error",signal:AbortSignal.timeout(5000)});
      if (!res.ok) throw Error("Pasaporte no disponible en Sepolia V2.");
      return res.json();
    }));
    if (p.chainId!==11155111 || p.contract.toLowerCase()!==nft.toLowerCase() || p.tokenId!==token || history.id!==p.id)
      throw Error("El pasaporte no coincide con el NFT de Sepolia V2.");
    return template.replace("<!--passport-->",()=>renderPassport({...p,url,events:history.events,stale:p.stale||history.stale},{wifi:true}));
  }

  const server=createServer(async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Content-Security-Policy","default-src 'none'; img-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader("Referrer-Policy","no-referrer");
    res.setHeader("X-Content-Type-Options","nosniff");
    if(req.headers.host!==host || req.method!=="GET") return res.writeHead(403).end();
    const asset=assets.get(req.url);
    if(asset) return res.writeHead(200,{"Content-Type":asset[0]}).end(asset[1]);
    const qr=req.url.endsWith("/qr");
    const token=routes.get(qr ? req.url.slice(0,-3) : req.url);
    if(!token) return res.writeHead(404).end();
    try {
      if(qr) return res.writeHead(200,{"Content-Type":"image/png"}).end(await QRCode.toBuffer(link(token),{width:480,margin:4}));
      const html=await page(token);
      res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(html);
    } catch {
      res.writeHead(503,{"Content-Type":"text/plain; charset=utf-8"}).end("Ficha no disponible. Comprueba la API local.");
    }
  });
  await new Promise((resolve,reject)=>server.once("error",reject).listen(port,ip,resolve));
  host=ip+":"+server.address().port;
  return {server,link,page};
}

export async function sharePassport(ip, token) {
  const wifi=await wifiServer(ip);
  try {
    await wifi.page(String(token));
    return {server:wifi.server,url:wifi.link(token)};
  } catch(error) { wifi.server.close(); throw error; }
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const ip=wifiAddress(networkInterfaces(),process.argv[3]);
  if(!ip) process.exitCode=1;
  else {
    const {url}=await sharePassport(ip,process.argv[2]||"1");
    console.log("Abre esta ficha en la PC para mostrar el QR Wi-Fi:",url);
    console.log("Solo lectura. Ctrl+C para dejar de compartir.");
  }
}
