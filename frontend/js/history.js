import {escape as h} from "./api.js";

const names = {
  PropertyMinted:"Emisión del NFT", AgreementAccepted:"Acuerdo aceptado",
  DepositReceived:"Depósito recibido", AgreementSettled:"Compraventa liquidada",
  Transfer:"Transferencia del NFT", AgreementCancelled:"Acuerdo cancelado",
  AgreementExpired:"Acuerdo vencido"
};
const date = new Intl.DateTimeFormat("es-PE", {timeZone:"America/Lima",dateStyle:"medium",timeStyle:"medium"});

function eventRow(event) {
  const instant = new Date(event.timestamp*1000);
  const link = event.explorer
    ? `<a href="${h(event.explorer)}" target="_blank" rel="noopener noreferrer">Ver en Etherscan ↗</a>` : "";
  return `<li><div class="section-head"><h3>${h(names[event.kind])}</h3>
    <time datetime="${instant.toISOString()}">${date.format(instant)}</time></div>
    <p>Bloque ${event.block} · Evento ${event.index}</p>
    ${event.holder ? `<p>Titular tras la operación <code>${h(event.holder)}</code></p>` : ""}
    <details><summary>Comprobar transacción</summary>
    <dl><dt>Hash</dt><dd><code>${h(event.hash)}</code></dd>
    <dt>Contrato emisor</dt><dd><code>${h(event.contract)}</code></dd></dl>${link}</details></li>`;
}

export function renderPassport(p,{wifi=false,publicQR=false}={}) {
  if (!p) return '<section class="empty"><h1>Pasaporte no disponible</h1><p>No se encontró un NFT emitido para esta ficha.</p><a href="/#explorar">Volver al catálogo</a></section>';
  const base = wifi ? new URL(p.url).pathname : "/api/v1/passports/"+p.tokenId;
  const owner = p.events.findLast(event => event.holder)?.holder;
  return `<div class="passport-body" data-id="${h(p.id)}">
    <p class="feedback pending" role="status" id="delayed" ${p.stale?"":"hidden"}>Verificación pendiente. Se muestra la última lectura guardada. Los eventos pueden cambiar.</p>
    <section class="passport-card">
      <div class="passport-info">
        <p class="eyebrow">Pasaporte digital · NFT ${p.tokenId}</p>
        <h1>${h(p.title)}</h1><p>${h(p.summary)}</p>
        <dl class="facts"><div><dt>Zona</dt><dd>${h(p.zone)}</dd></div>
        <div><dt>Área</dt><dd>${h(p.area)} m²</dd></div>
        <div><dt>Red</dt><dd>${p.network} · ${p.chainId}</dd></div>
        <div><dt>Contrato ERC-721</dt><dd><code>${h(p.contract)}</code></dd></div>
        ${owner ? `<div><dt>${p.stale ? "Último titular registrado" : "Titular actual del NFT"}</dt><dd><code>${h(owner)}</code></dd></div>` : ""}</dl>
        ${p.chainId===11155111 && !wifi ? `<details><summary>Ver el NFT en MetaMask</summary>
        <p>Selecciona Sepolia y la cuenta titular. En NFT, elige importar, pega el contrato ERC-721 de esta ficha e introduce el identificador ${h(p.tokenId)}. La ficha y sus metadatos solo se sirven en esta PC.</p>
        <a href="https://sepolia.etherscan.io/nft/${h(p.contract)}/${h(p.tokenId)}" target="_blank" rel="noopener noreferrer">Ver NFT en Sepolia Etherscan</a></details>` : ""}
      </div>
      <aside><img src="${base}/qr" width="192" height="192" alt="Código QR del pasaporte del NFT ${p.tokenId}">
        <strong>Escanea para abrir</strong>
        <a class="button secondary" href="${base}/qr" download="predio-${p.chainId}-${p.tokenId}.png">Descargar QR</a>
        ${p.wifiQR ? "<small>Escanea desde la misma red Wi-Fi mientras la demo esté abierta.</small>" : /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(p.url) ? "<small>Este QR abre la ficha en la PC que ejecuta PredioÚnico.</small>" : ""}
        ${!wifi && !p.wifiQR && p.url.startsWith("http://127.0.0.1:13007/") ? `<details><summary>Compartir por Wi-Fi</summary>
        <p>En la carpeta del proyecto ejecuta <code>npm run demo:qr -- ${h(p.tokenId)}</code> y abre el enlace temporal para mostrar el QR al celular. Detén el acceso con Ctrl+C.</p></details>` : ""}
        ${publicQR ? "<small>QR público temporal. Escanea con Wi-Fi o datos móviles mientras el túnel esté activo.</small>" :
          wifi ? "<small>QR temporal para la misma red Wi-Fi. Actualiza la ficha para consultar cambios.</small>" :
          `<a href="/metadata/${p.tokenId}">Metadatos ERC-721</a>`}</aside>
    </section>
    ${p.geometry ? `<section class="panel"><h2>Ubicación y límites del terreno</h2>
      <div id="estate-map" class="estate-map" data-geometry='${h(JSON.stringify(p.geometry))}'></div>
      <p class="subtle">Superficie calculada: ${h(p.areaCalc ?? p.area)} m²${p.perimeter ? ` · Perímetro ${h(p.perimeter)} m` : ""}. Vista satelital referencial.</p>
      <link rel="stylesheet" href="/ui/vendor/leaflet/leaflet.css"><link rel="stylesheet" href="/ui/css/map.css">
      <script src="/ui/vendor/leaflet/leaflet.js"></script><script src="/ui/js/ficha-map.js"></script></section>` : ""}
    <section class="panel timeline"><h2>Historial del NFT</h2>
      <p class="subtle">Hora de Lima · Orden de bloque y evento.${p.chainId===31337?" Red local sin explorador público.":""}</p>
      <ol>${p.events.map(eventRow).join("")}</ol>
    </section></div>`;
}
