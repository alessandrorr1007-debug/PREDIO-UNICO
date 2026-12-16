import {createServer} from "node:http";
import {randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
import {parseEnv} from "node:util";
import {pathToFileURL} from "node:url";
import {getAddress,verifyMessage,ZeroAddress} from "ethers";

const roles={ADMIN:"Administrador",VALIDATOR:"Validador",SELLER:"Vendedor",BUYER:"Comprador"};
const origin="http://127.0.0.1:18324";

export function challenges(accounts,now=Date.now){
  const pending=new Map();
  function issue(role){
    if(!Object.hasOwn(roles,role))throw Error();
    const address=getAddress(accounts[role]);
    const until=now()+300000;
    const message=["PredioÚnico · T-024 · Prueba local de control",origin,"Ethereum Sepolia · 11155111",
      roles[role],address,"Sin autorización de pagos, contratos ni inicio de sesión.",
      "Vence "+new Date(until).toISOString(),"Reto "+randomBytes(32).toString("hex")].join("\n");
    pending.set(role,{message,until,address});
    return {message,address};
  }
  function verify(role,signature){
    const item=pending.get(role);
    pending.delete(role);
    if(!item||now()>=item.until||verifyMessage(item.message,signature)!==item.address)throw Error();
    return item.address;
  }
  return {issue,verify};
}

function client(){
  const status=document.querySelector("output");
  let provider;
  const rpc=(method,params=[])=>provider.request({method,params});
  const info=document.createElement("p");
  status.before(info);
  async function inspect(){
    if(!provider){info.textContent="MetaMask no detectado. Activa la extensión y recarga.";return;}
    try{
      const chain=Number(await rpc("eth_chainId"));
      const [a]=await rpc("eth_accounts");
      info.textContent="Red del sitio: "+chain+" · Cuenta: "+(a?a.slice(0,6)+"…"+a.slice(-4):"sin conectar");
    }catch{info.textContent="No se pudo leer la conexión de MetaMask.";}
  }
  function use(p){
    if(!p||provider===p)return;
    provider=p;
    p.on?.("chainChanged",inspect);
    p.on?.("accountsChanged",inspect);
    inspect();
  }
  window.addEventListener("eip6963:announceProvider",e=>{
    if(e.detail.info.rdns==="io.metamask")use(e.detail.provider);
  });
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  if(!provider&&window.ethereum?.isMetaMask)use(window.ethereum);
  window.addEventListener("focus",inspect);
  inspect();
  async function post(path,data){
    const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
    if(!r.ok)throw Error();
    return r.json();
  }
  const change=document.createElement("button");
  change.textContent="Cambiar este sitio a Ethereum Sepolia";
  info.after(change);
  change.onclick=async()=>{
    try{
      await rpc("wallet_switchEthereumChain",[{chainId:"0xaa36a7"}]);
      await inspect();
      status.textContent="Comprueba que la red sea 11155111 antes de firmar.";
    }catch(error){
      status.textContent="Cambio pendiente. Revisa MetaMask y habilita las redes de prueba."+(Number.isInteger(error.code)?" Código "+error.code:"");
    }
  };
  for(const button of document.querySelectorAll("button[value]")){
    button.onclick=async()=>{
      const role=button.value;
      button.disabled=true;
      status.textContent="Revisa la cuenta en MetaMask.";
      let step="Conecta MetaMask a este sitio.";
      try{
        if(!provider)throw Error();
        const [address]=await rpc("eth_requestAccounts");
        await inspect();
        step="Cambia la red de este sitio a Ethereum Sepolia (11155111).";
        if(Number(await rpc("eth_chainId"))!==11155111)throw Error();
        step="No se pudo obtener el reto del servidor local.";
        const proof=await post("/reto",{role});
        step="Selecciona en MetaMask la cuenta indicada en el botón y conéctala al sitio.";
        if(address.toLowerCase()!==proof.address.toLowerCase())throw Error();
        step="Revisa la solicitud de firma personal en MetaMask.";
        const hex="0x"+Array.from(new TextEncoder().encode(proof.message),x=>x.toString(16).padStart(2,"0")).join("");
        const signature=await rpc("personal_sign",[hex,address]);
        if(Number(await rpc("eth_chainId"))!==11155111)throw Error();
        step="Firma rechazada por el verificador. Reintenta con un reto nuevo.";
        await post("/verificar",{role,signature});
        button.textContent+=" · Verificada";
        status.textContent="Firma válida para "+proof.address;
      }catch(error){
        status.textContent="Sin verificar. "+step+(Number.isInteger(error.code)?" Código "+error.code:"");
        button.disabled=false;
      }
    };
  }
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const env=parseEnv(readFileSync(".env","utf8"));
  const accounts=Object.fromEntries(Object.keys(roles).map(role=>[role,getAddress(env["SEPOLIA_"+role+"_ADDRESS"])]));
  if(new Set(Object.values(accounts)).size!==4||Object.values(accounts).includes(ZeroAddress))throw Error("Revisa las cuentas.");
  const proof=challenges(accounts);
  const verified=new Set();
  const server=createServer(async(req,res)=>{
    const nonce=randomBytes(16).toString("hex");
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Content-Security-Policy","default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    try{
      if(req.headers.host!==new URL(origin).host)throw Error();
      if(req.method==="GET"&&req.url==="/"){
        const buttons=Object.entries(roles).map(([role,label])=>'<p><button value="'+role+'">'+label+'</button> '+accounts[role]+'</p>').join("");
        res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});
        return res.end('<!doctype html><html lang="es"><title>PredioÚnico · T-024</title><h1>Control de cuentas · Sepolia</h1><p>Selecciona la cuenta correspondiente en MetaMask. Firma solo el mensaje de control de T-024. No requiere gas.</p>'+buttons+'<output aria-live="polite"></output><script nonce="'+nonce+'">('+client.toString()+')()</script></html>');
      }
      if(req.method!=="POST"||req.headers.origin!==origin||req.headers["content-type"]!=="application/json")throw Error();
      let body="";
      for await(const chunk of req){body+=chunk;if(body.length>2048)throw Error();}
      const {role,signature}=JSON.parse(body);
      res.setHeader("Content-Type","application/json");
      if(req.url==="/reto")return res.end(JSON.stringify(proof.issue(role)));
      if(req.url!=="/verificar")throw Error();
      const address=proof.verify(role,signature);
      verified.add(role);
      console.log(new Date().toISOString(),role,address,verified.size+"/4");
      res.end('{"ok":true}');
    }catch{res.writeHead(400).end();}
  });
  server.listen(18324,"127.0.0.1",()=>console.log(origin,"· Ctrl+C para cerrar"));
}
