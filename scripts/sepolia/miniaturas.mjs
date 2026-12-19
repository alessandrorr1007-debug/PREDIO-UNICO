import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { nftReader } from "./leer-nft.mjs";
import { coverPath } from "../../backend/services/metadata.js";

const manifest = JSON.parse(readFileSync(new URL("../../deployments/sepolia-v2.json", import.meta.url)));
const base = new URL(manifest.settings.metadataBaseURI);
const images = new Map(["1","2","3"].map(id => {
  const path = coverPath(id);
  return [path,readFileSync(new URL("../../frontend/"+path.slice(4),import.meta.url))];
}));

// Servidor independiente. No monta la API ni abre el almacenamiento privado.
export function thumbnailServer(readToken) {
  return createServer(async (req,res) => {
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Cache-Control","no-store");
    if (req.headers.host !== base.host || !["GET","HEAD"].includes(req.method))
      return res.writeHead(403).end();
    const image = images.get(req.url);
    if (image) return res.writeHead(200,{"Content-Type":"image/webp"}).end(image);
    const id = /^\/metadata\/([12])$/.exec(req.url)?.[1];
    if (!id) return res.writeHead(404).end();
    try {
      const {uri} = await readToken(id);
      if (uri !== base.href+id) return res.writeHead(409).end();
      res.writeHead(200,{"Content-Type":"application/json; charset=utf-8"}).end(JSON.stringify({
        name:"PredioÚnico · NFT "+id,
        description:"Sepolia V2 · Portada ilustrativa. Expediente local no conectado.",
        image:new URL(coverPath(id),base).href,
        external_url:"https://sepolia.etherscan.io/nft/"+manifest.contracts.PredioNFT.address+"/"+id
      }));
    } catch { res.writeHead(503).end(); }
  });
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const server=thumbnailServer(nftReader());
    server.on("error",()=>{console.error("Puerto ocupado. Si la demo está abierta, usa sus metadatos.");process.exitCode=1;});
    server.listen(Number(base.port),"127.0.0.1",()=>console.log("Solo miniaturas de los NFT 1 y 2 en",base.href,"· Ctrl+C para salir."));
  } catch {
    console.error("Comprueba .env o PREDIO_RPC_PROFILE y los RPC HTTPS de Sepolia.");
    process.exitCode=1;
  }
}
