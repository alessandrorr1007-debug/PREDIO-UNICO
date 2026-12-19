import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { wifiServer } from "./pasaporte-wifi.mjs";

const token=process.argv[2] ?? "1";
const service=await wifiServer("127.0.0.1",0);
let agent, timer, stopped=false, current, errorCode;
function stop(message) {
  if(stopped) return;
  stopped=true;
  clearTimeout(timer);
  if(message) { console.error(message); process.exitCode=1; }
  if(agent?.pid && agent.exitCode===null) agent.kill();
  service.server.close();
  service.server.closeAllConnections();
}
for(const signal of ["SIGINT","SIGTERM"]) process.once(signal,()=>stop());
try {
  // El único identificador registrado se elige al iniciar, nunca a partir de la petición pública.
  const preview=service.link(token);
  await service.page(token);
  const upstream=new URL(preview).origin;
  agent=spawn("ngrok",["http",upstream,"--inspect=false","--log=stdout","--log-format=json"],{
    windowsHide:true,stdio:["ignore","pipe","pipe"]
  });
  agent.once("error",()=>stop("No se pudo ejecutar ngrok. Comprueba que esté instalado y en PATH."));
  agent.once("close",()=>stop("Ngrok se cerró. Revisa ngrok config check y la cuenta. "+(errorCode||"")));
  timer=setTimeout(()=>stop("No se recibió una URL HTTPS de ngrok. "+(errorCode||"")),30000);
  for(const input of [agent.stdout,agent.stderr]){
    createInterface({input}).on("line",line=>{
      // No imprimir registros del agente, rutas privadas o credenciales.
      errorCode=line.match(/ERR_NGROK_\d+/)?.[0] || errorCode;
      let event;
      try { event=JSON.parse(line); } catch { return; }
      if(stopped || event.msg!=="started tunnel" || !event.url?.startsWith("https://"))return;
      try {
        const origin=new URL(event.url).origin;
        if(origin===current) return;
        service.setPublicOrigin(origin);
        current=origin;
        clearTimeout(timer);
        console.log("Pasaporte público de solo lectura · NFT",token);
        console.log("Mostrar QR en la PC:",preview);
        console.log("Enlace HTTPS:",service.link(token));
        console.log("Recarga la ficha si cambia el dominio. Ctrl+C para cerrar el túnel.");
      } catch {stop("La URL anunciada por ngrok no es compatible.");}
    });
  }
} catch { stop("Comprueba el NFT, la API de Sepolia V2 en 13007 y la instalación de ngrok."); }
