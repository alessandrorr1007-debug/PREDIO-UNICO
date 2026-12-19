import { escape as h } from "./api.js";

async function explorerCard(address){
  const {create}=await import("./qrcode.vendor.js");
  const url="https://sepolia.etherscan.io/address/"+address;
  const {modules}=create(url,{errorCorrectionLevel:"M"});
  const canvas=document.createElement("canvas");
  const scale=12;
  canvas.width=canvas.height=(modules.size+8)*scale;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#fff";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#102639";
  for(let y=0;y<modules.size;y++)for(let x=0;x<modules.size;x++){
    if(modules.get(y,x))ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
  }
  const png=canvas.toDataURL("image/png");
  return `<aside class="wallet-qr"><strong>QR de mi billetera</strong>
    <a href="${url}" target="_blank" rel="noopener noreferrer"><img src="${png}" alt="Consultar mi dirección en Sepolia Etherscan"></a>
    <small>Escanea para ver el saldo y las transacciones públicas en Sepolia Etherscan.</small>
    <a class="button secondary" href="${png}" download="billetera-sepolia-${address.slice(-6)}.png">Descargar QR</a></aside>`;
}

export async function walletCodes(user,chainId,api){
  if(chainId!==11155111 || !/^0x[0-9a-f]{40}$/i.test(user.wallet))return "";
  const account=await explorerCard(user.wallet).catch(()=>'<p role="status">QR de billetera no disponible.</p>');
  if(!["seller","buyer"].includes(user.role))return account;
  const data=await api("/properties/mine").catch(()=>null);
  if(!data || data.stale || !data.tokens.length)return account;
  return account+`<section class="wallet-tokens"><h2>Pasaportes de mis NFT</h2><div class="grid">`+
    data.tokens.map(({tokenId,title})=>{
      const id=h(tokenId),src="/api/v1/passports/"+id+"/qr";
      return `<article class="wallet-qr"><strong>NFT #${id} · ${h(title)}</strong>
        <a href="/pasaporte/${id}"><img loading="lazy" src="${src}" alt="QR del pasaporte del NFT ${id}"></a>
        <a href="/pasaporte/${id}">Ver pasaporte</a>
        <a class="button secondary" href="${src}" download="pasaporte-${id}.png">Descargar QR del NFT</a></article>`;
    }).join("")+"</div></section>";
}
