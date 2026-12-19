import { api } from "./api.js";

export function timeLeft(seconds) {
  const t = Math.max(0, Math.ceil(seconds));
  return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,"0")).join(":");
}

// El contador es orientativo. Solo el servidor habilita el cierre al vencer.
export function watchAgreement(node,id,busy,refresh) {
  let block = Number(node.dataset.blockTime), start = performance.now(), checking = false;
  const expiry = Number(node.dataset.expiry);
  const panel = node.closest("section");
  const actions = () => [...panel.querySelectorAll("[data-operation]")].map(x=>x.dataset.operation).join(",");
  let stale = node.dataset.stale === "true";
  function tick(){
    const left = expiry - block - (performance.now()-start)/1000;
    node.textContent = stale ? "Esperando sincronización con la cadena." :
      block >= expiry ? "Plazo vencido. Cierra el acuerdo para procesar el vencimiento." :
      left <= 0 ? "Esperando el bloque que confirme el vencimiento." :
      "Tiempo restante aproximado · " + timeLeft(left);
  }
  async function check(){
    if (busy() || checking || document.hidden) return;
    checking = true;
    try {
      const next = await api("/agreements/"+encodeURIComponent(id),"GET",undefined,AbortSignal.timeout(10000));
      if (!node.isConnected || busy()) return;
      if (next.state !== node.dataset.state || next.actions.join(",") !== actions() ||
          next.stale !== (node.dataset.stale==="true") || Number(next.expiresAt)!==expiry) return refresh();
      if (block !== next.blockTime) { block = next.blockTime; start = performance.now(); }
      stale = next.stale;
    } catch { stale = true; }
    finally { checking = false; tick(); }
  }
  tick();
  const interval = setInterval(tick,1000), poll = setInterval(check,12000);
  document.addEventListener("visibilitychange",check);
  return ()=>{clearInterval(interval);clearInterval(poll);document.removeEventListener("visibilitychange",check);};
}
