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
    <details><summary>Comprobar transacción</summary>
    <dl><dt>Hash</dt><dd><code>${h(event.hash)}</code></dd>
    <dt>Contrato emisor</dt><dd><code>${h(event.contract)}</code></dd></dl>${link}</details></li>`;
}

export function renderPassport(p) {
  if (!p) return '<section class="empty"><h1>Pasaporte no disponible</h1><p>No se encontró un NFT emitido para esta ficha.</p><a href="/#explorar">Volver al catálogo</a></section>';
  const base = "/api/v1/passports/"+p.tokenId;
  return `<div class="passport-body" data-id="${h(p.id)}">
    <p class="feedback pending" role="status" id="delayed" ${p.stale?"":"hidden"}>Verificación pendiente. Se muestra la última lectura guardada. Los eventos pueden cambiar.</p>
    <section class="passport-card">
      <div class="passport-info">
        <p class="eyebrow">Pasaporte digital · NFT ${p.tokenId}</p>
        <h1>${h(p.title)}</h1><p>${h(p.summary)}</p>
        <dl class="facts"><div><dt>Zona</dt><dd>${h(p.zone)}</dd></div>
        <div><dt>Área</dt><dd>${h(p.area)} m²</dd></div>
        <div><dt>Red</dt><dd>${p.network} · ${p.chainId}</dd></div>
        <div><dt>Contrato ERC-721</dt><dd><code>${h(p.contract)}</code></dd></div></dl>
      </div>
      <aside><img src="${base}/qr" width="192" height="192" alt="Código QR del pasaporte del NFT ${p.tokenId}">
        <strong>Escanea para abrir</strong>
        <a href="/metadata/${p.tokenId}">Metadatos ERC-721</a></aside>
    </section>
    <section class="panel timeline"><h2>Historial del NFT</h2>
      <p class="subtle">Hora de Lima · Orden de bloque y evento.${p.chainId===31337?" Red local sin explorador público.":""}</p>
      <ol>${p.events.map(eventRow).join("")}</ol>
    </section></div>`;
}
