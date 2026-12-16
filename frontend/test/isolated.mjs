import hre from "hardhat";
import {spawn} from "node:child_process";
import {mkdtempSync,mkdirSync} from "node:fs";
import {setTimeout as wait} from "node:timers/promises";
import {once} from "node:events";

mkdirSync(".cache",{recursive:true});
const dir=mkdtempSync(".cache/ui-");
const mobile=process.env.PREDIO_MOBILE==="1"; 
const origin=mobile?"http://127.0.0.1:13008":"http://127.0.0.1:13006";
const rpc=mobile?"http://127.0.0.1:18548":"http://127.0.0.1:18546";
// Hardhat loads .env before spawning children. Inherited values take precedence over --env-file.
const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>
  !/^(DB_|SEPOLIA_|ETHERSCAN_|APPROVAL_|ACCEPTANCE_|PROPERTY_|CHAIN_|PRIVATE_STORAGE_DIR$|PUBLIC_BASE_URL$|PORT$|BOOTSTRAP_)/i.test(key)));
Object.assign(env,{APP_CHAIN_ID:"31337",PREDIO_TEST_DIR:dir,PREDIO_TEST_ORIGIN:origin,TEST_LOCAL_RPC:rpc,LOCAL_RPC_URL:rpc});
const start=(...args)=>spawn(process.execPath,args,{env,stdio:"inherit"});
async function run(...args){
 const [code]=await once(start(...args),"exit");
 if(code!==0)throw Error("Falló "+args.at(-1));
}

const server=await hre.network.createServer("hardhat","127.0.0.1",Number(new URL(rpc).port));
await server.listen();
let api;
try {
 console.log("Entorno aislado",dir);
 await run("--env-file=.cache/mysql-8.4.13/.env.test","frontend/test/prepare-local.mjs");
 api=start("--env-file="+dir+"/server.env","backend/server.js");
 for(let i=0;i<60;i++){
   await wait(500);
   if(api.exitCode!==null)throw Error("La API de prueba no arrancó");
   const health=await fetch(origin+"/api/v1/health").then(r=>r.json()).catch(()=>null);
   if(health?.stale===false)break;
   if(i===59)throw Error("La API de prueba no se sincronizó");
 }
 await run("frontend/test/browser.mjs");
} finally {
 api?.kill();
 await server.close();
}

