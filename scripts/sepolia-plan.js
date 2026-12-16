import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {parseEnv} from "node:util";
import {resolve} from "node:path";
import {execFileSync} from "node:child_process";
import {getAddress,getCreateAddress,parseEther,formatEther,toQuantity,keccak256,toUtf8Bytes} from "ethers";
import {issues} from "./sepolia-config.js";
import {databaseOptions} from "../backend/db.js";
import {appPermissions} from "./migrate.js";
import mysql from "mysql2/promise";

export const chainId=11155111;
export const origin="https://prediounico-sepolia.alessandrorr1007.workers.dev";
export const finalFile="deployments/sepolia.json";
export const lockFile="storage/private/sepolia/deployment.lock";
export const gasCaps=[28000000n,23000000n,250000n];
export const feeLimit=100000000n; // 0.1 gwei, no automatic increase.
export const maximum=gasCaps.reduce((sum,n)=>sum+n,0n)*feeLimit;
const roles={initializer:"INITIALIZER",admin:"ADMIN",attestationSigner:"ATTESTATION_SIGNER",
  acceptanceSigner:"ACCEPTANCE_SIGNER",validator:"VALIDATOR",seller:"SELLER",buyer:"BUYER"};

export function configuration(){
  const files=[".env",".env.sepolia"];
  assert(!execFileSync("git",["ls-files","--",...files],{encoding:"utf8"}).trim());
  assert.equal(execFileSync("git",["check-ignore","--",...files],{encoding:"utf8"}).trim().split("\n").length,2);
  const env=Object.assign({},...files.map(file=>parseEnv(readFileSync(file,"utf8"))));
  assert.equal(issues(env).length,0,"Configuración incompleta");
  assert(env.PUBLIC_BASE_URL===origin && env.SEPOLIA_METADATA_BASE_URI===origin+"/metadata/");
  assert(env.APP_CHAIN_ID===String(chainId) && env.CHAIN_MANIFEST===finalFile && env.PORT==="13007");
  assert(env.PRIVATE_STORAGE_DIR==="storage/private/sepolia" && env.PROPERTY_HMAC_SECRET?.length>=32);
  const accounts=Object.fromEntries(Object.entries(roles).map(([role,key])=>[role,getAddress(env["SEPOLIA_"+key+"_ADDRESS"])]));
  const {initializer,admin,attestationSigner,acceptanceSigner}=accounts;
  const settings={initializer,admin,attestationSigner,acceptanceSigner,adminDelay:3600,metadataBaseURI:origin+"/metadata/"};
  return {env,accounts,settings};
}

export async function isolation(env){
  assert(env.DB_HOST==="127.0.0.1" && env.DB_PORT==="33317" && env.DB_NAME==="predio_unico_sepolia");
  assert(env.DB_USER==="predio_sep_app" && !env.DB_PROVISION_PASSWORD && !env.DB_MIGRATION_PASSWORD);
  assert(env.DB_SERVER_PUBLIC_KEY==="storage/private/mysql-sepolia/data/public_key.pem");
  const db=await mysql.createConnection(databaseOptions(env));
  try{
    const [[r]]=await db.query("SELECT @@port port,@@datadir dir,DATABASE() db");
    assert(r.port===33317 && resolve(r.dir)===resolve("storage/private/mysql-sepolia/data") && r.db===env.DB_NAME);
    for(const table of Object.keys(appPermissions)){
      const [[{n}]]=await db.query("SELECT COUNT(*) n FROM "+mysql.escapeId(table));
      assert.equal(n,0,"El esquema de destino ya contiene datos");
    }
    const [grants]=await db.query("SHOW GRANTS");
    assert(grants.every(g=>{const s=Object.values(g)[0];return s.includes("GRANT USAGE") ||
      (s.includes("predio_unico_sepolia") && !/GRANT OPTION|CREATE|ALTER|DROP|ALL PRIVILEGES/.test(s));}));
  }finally{await db.end();}
  const local=parseEnv(readFileSync(".cache/phase6/server.env","utf8"));
  assert(local.DB_NAME!==env.DB_NAME && local.DB_PORT!==env.DB_PORT && local.CHAIN_MANIFEST!==env.CHAIN_MANIFEST);
  assert(local.PRIVATE_STORAGE_DIR!==env.PRIVATE_STORAGE_DIR && local.PROPERTY_HMAC_SECRET!==env.PROPERTY_HMAC_SECRET);
  assert(local.APPROVAL_SIGNER_PRIVATE_KEY!==env.APPROVAL_SIGNER_PRIVATE_KEY &&
    local.ACCEPTANCE_SIGNER_PRIVATE_KEY!==env.ACCEPTANCE_SIGNER_PRIVATE_KEY);
  assert.equal(JSON.parse(readFileSync(local.CHAIN_MANIFEST)).chainId,31337);
  assert.equal(JSON.parse(readFileSync("worker/public.json")),null);
  for(const path of ["/metadata/1","/api/v1/admin","/history/1","/qr/1","/.env"]){
    const r=await fetch(origin+path,{redirect:"error",signal:AbortSignal.timeout(12000)});
    assert(r.status===404 && r.headers.get("x-content-type-options")==="nosniff" && (await r.arrayBuffer()).byteLength===0);
  }
}

const reads=new Set(["eth_chainId","eth_blockNumber","eth_getBlockByNumber","eth_getCode",
  "eth_getBalance","eth_getTransactionCount","eth_gasPrice","eth_estimateGas","eth_simulateV1","eth_getTransactionReceipt"]);
export function rpc(url){
  return async(method,params=[])=>{
    assert(reads.has(method),"Método RPC no permitido");
    const r=await fetch(url,{method:"POST",redirect:"error",signal:AbortSignal.timeout(15000),
      headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
    assert(r.ok);
    const {result}=await r.json();
    assert(result!=null,"RPC sin resultado: "+method);
    return result;
  };
}

export async function inspect({env,accounts}){
  const readers=[rpc(env.SEPOLIA_RPC_URL),rpc(env.SEPOLIA_RPC_FALLBACK_URL)];
  const both=(method,...args)=>Promise.all(readers.map(read=>read(method,args)));
  const same=async(method,...args)=>{
    const [x,y]=await both(method,...args);
    assert.equal(x,y,"Los RPC discrepan en "+method);
    return x;
  };
  assert.equal(Number(await same("eth_chainId")),chainId);
  const height=Math.min(...(await both("eth_blockNumber")).map(Number));
  const tag=toQuantity(height);
  async function block(at){
    const [a,b]=await both("eth_getBlockByNumber",at,false);
    assert(a.hash===b.hash && a.number===at && b.number===at);
    return a;
  }
  const genesisHash=(await block("0x0")).hash;
  const head=await block(tag);
  assert(Math.abs(Number(head.timestamp)-Date.now()/1000)<300);
  assert(head.blockAccessListHash && BigInt(head.gasLimit)>=gasCaps.reduce((a,b)=>a+b)+1650000n);
  console.log("Gas de bloque",Number(head.gasLimit));
  const scan=new URL("https://api.etherscan.io/v2/api");
  scan.search=new URLSearchParams({chainid:String(chainId),module:"proxy",action:"eth_blockNumber",apikey:env.ETHERSCAN_API_KEY});
  const response=await fetch(scan,{redirect:"error",signal:AbortSignal.timeout(15000)});
  const scanHeight=Number((await response.json()).result);
  assert(response.ok && Math.abs(scanHeight-height)<=20,"Etherscan V2 no disponible");
  const gasPrice=BigInt(Math.max(...(await both("eth_gasPrice")).map(Number)));
  assert(gasPrice>0n && gasPrice<=feeLimit);
  const needs={initializer:maximum,admin:2500000n*feeLimit,validator:6500000n*feeLimit,
    seller:8500000n*feeLimit,buyer:parseEther("0.125")+2500000n*feeLimit};
  const balances={};
  for(const [role,address] of Object.entries(accounts)){
    const amount=BigInt(await same("eth_getBalance",address,tag));
    assert(amount>=(needs[role]??0n),"Saldo insuficiente: "+role);
    balances[role]=formatEther(amount);
  }
  const nonce=Number(await same("eth_getTransactionCount",accounts.initializer,"pending"));
  assert.equal(Number(await same("eth_getTransactionCount",accounts.initializer,tag)),nonce);
  assert.equal(await same("eth_getCode",accounts.initializer,tag),"0x");
  const addresses=[0,1].map(i=>getCreateAddress({from:accounts.initializer,nonce:nonce+i}));
  for(const addr of addresses){
    assert.equal(await same("eth_getCode",addr,"latest"),"0x");
    assert.equal(Number(await same("eth_getTransactionCount",addr,"latest")),0);
  }
  assert.equal((await block(tag)).hash,head.hash);
  console.log({chainId,height,hash:head.hash,utc:new Date(Number(head.timestamp)*1000).toISOString(),scanHeight,
    gasPriceWei:String(gasPrice),balances,nonce,addresses});
  return {genesisHash,nonce,addresses,readers,gasPrice,tag,blockHash:head.hash};
}

export function fingerprint(plan){
  return keccak256(toUtf8Bytes(JSON.stringify(plan)));
}
export function guard(plan,approval){
  assert(!existsSync(finalFile) && !existsSync(lockFile),"Ya hay un manifiesto o un intento pendiente");
  assert(approval===fingerprint(plan),"Falta autorización específica para este plan");
}
