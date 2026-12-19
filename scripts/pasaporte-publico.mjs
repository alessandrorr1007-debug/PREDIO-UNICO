import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { wifiServer } from "./pasaporte-wifi.mjs";

// Arranca un servidor de solo lectura en loopback y UN único túnel ngrok hacia él. El mismo túnel
// sirve las fichas públicas de todos los terrenos: cada token se registra por demanda con link(token).
// Devuelve { link, page, origin, close }. link/page usan el origen HTTPS de ngrok una vez disponible.
export async function startPublicTunnel() {
  const service = await wifiServer("127.0.0.1", 0);
  const upstream = "http://127.0.0.1:" + service.server.address().port;
  const agent = spawn("ngrok", ["http", upstream, "--inspect=false", "--log=stdout", "--log-format=json"],
    { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  let current, errorCode, settled = false;
  const close = () => {
    if (agent?.pid && agent.exitCode === null) agent.kill();
    service.server.close();
    service.server.closeAllConnections?.();
  };
  return await new Promise((resolve, reject) => {
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) { close(); reject(error); }
    };
    const timer = setTimeout(() => finish(new Error("ngrok no devolvió una URL HTTPS. " + (errorCode || ""))), 30000);
    agent.once("error", () => finish(new Error("No se pudo ejecutar ngrok. Comprueba que esté instalado, en PATH y autenticado.")));
    agent.once("close", () => finish(new Error("ngrok se cerró. Revisa la cuenta y la configuración. " + (errorCode || ""))));
    for (const input of [agent.stdout, agent.stderr]) {
      createInterface({ input }).on("line", (line) => {
        errorCode = line.match(/ERR_NGROK_\d+/)?.[0] || errorCode;
        let event;
        try { event = JSON.parse(line); } catch { return; }
        if (event.msg !== "started tunnel" || !event.url?.startsWith("https://")) return;
        try {
          const origin = new URL(event.url).origin;
          if (origin === current) return;
          service.setPublicOrigin(origin); // también actualiza el dominio si ngrok lo reanuncia
          current = origin;
          if (!settled) { settled = true; clearTimeout(timer); resolve({ link: service.link, page: service.page, get origin() { return current; }, close }); }
        } catch { /* dominio no compatible: se ignora y se espera otro anuncio */ }
      });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const token = process.argv[2] ?? "1";
  let tunnel;
  const stop = () => { tunnel?.close(); process.exit(0); };
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, stop);
  try {
    tunnel = await startPublicTunnel();
    await tunnel.page(token); // valida que el terreno exista en la API V2 local
    console.log("Pasaporte público de solo lectura · NFT", token);
    console.log("Enlace HTTPS (compártelo o escanéalo con datos móviles):", tunnel.link(token));
    console.log("El QR del terreno dentro de PredioÚnico también apunta a este túnel.");
    console.log("Recarga la ficha si cambia el dominio. Ctrl+C para cerrar el túnel.");
  } catch (error) {
    tunnel?.close();
    console.error(error.message || "Comprueba el NFT, la API de Sepolia V2 en 13007 y la instalación de ngrok.");
    process.exitCode = 1;
  }
}
