// T-025. Solo lectura del acuerdo 2 de Las Palmeras en Sepolia V2.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import { Interface, formatEther } from "ethers";
import { makePool, one, rows } from "../../backend/db.js";

const read=file=>readFileSync(file,"utf8");
const manifest=JSON.parse(read("deployments/sepolia-v2.json"));
const {PredioNFT:nft,PredioMarketplace:market}=manifest.contracts;
const abi=record=>new Interface(JSON.parse(read("deployments/"+record.abi)));
const token=abi(nft), exchange=abi(market);
const price=75000000000000000n;
const acceptHash="0x171ff9f52a6f20283880d95b63f296c833c5e00b193be8ae7acbc52f41762ae3";
const depositHash="0xa84c9987ac9e1d3ec535375f71c0dd91c2f49c39626c740abab52a60a9f54014";
// La aceptación histórica pasó por un intermediario. El evento debe proceder del marketplace V2.
const acceptanceTarget="0xdb9b1e94b5b69df7e401ddbede43491141047db3";
const deadline=BigInt(Date.parse("2026-12-20T09:41:00Z")/1000);
let env;

// Este modo no usa direcciones de roles de otra instalación ni requiere firmantes.
async function chainOnly() {
  const urls=[env.SEPOLIA_RPC_URL,env.SEPOLIA_RPC_FALLBACK_URL].map(raw=>new URL(raw));
  assert.notEqual(urls[0].hostname,urls[1].hostname);
  const providers=urls.map(url=>{
    assert(url.protocol==="https:" && /sepolia/i.test(url.hostname) && !/mainnet/i.test(url.hostname));
    return async (method,params)=>{
      const res=await fetch(url,{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),
        headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
      const {result}=await res.json();
      assert(res.ok && result);
      return result;
    };
  });
  const heights=await Promise.all(providers.map(async rpc=>Number(await rpc("eth_blockNumber",[]))));
  assert(Math.abs(heights[0]-heights[1])<=5);
  const tag="0x"+Math.min(...heights).toString(16);
  async function check(rpc) {
    async function event(hash,name) {
      const receipt=await rpc("eth_getTransactionReceipt",[hash]);
      assert.equal(receipt.status,"0x1");
      assert.equal(receipt.transactionHash,hash);
      assert.equal(receipt.to.toLowerCase(),hash===acceptHash ? acceptanceTarget : market.address.toLowerCase());
      assert(BigInt(receipt.blockNumber)<=BigInt(tag));
      const log=receipt.logs.find(l=>l.address.toLowerCase()===market.address.toLowerCase()
        && l.topics[0]===exchange.getEvent(name).topicHash);
      const args=exchange.parseLog(log).args;
      assert.equal(args.agreementId,2n);
      return args;
    }
    async function call(record,iface,method,arg) {
      const data=iface.encodeFunctionData(method,[arg]);
      return iface.decodeFunctionResult(method,await rpc("eth_call",[{to:record.address,data},tag]))[0];
    }
    assert.equal(BigInt(await rpc("eth_chainId",[])),11155111n);
    const header=await rpc("eth_getBlockByNumber",[tag,false]);
    assert.equal(BigInt(header.number),BigInt(tag));
    const age=Date.now()/1000-Number(header.timestamp);
    assert(age>=-30 && age<180);
    const accepted=await event(acceptHash,"AgreementAccepted");
    const deposited=await event(depositHash,"DepositReceived");
    const a=await call(market,exchange,"getAgreement",2);
    for (const key of ["buyer","seller","tokenId","priceWei","expiresAt"]) assert.equal(a[key],accepted[key]);
    assert.equal(deposited.buyer,a.buyer);
    assert.equal(deposited.priceWei,price);
    assert.equal(a.priceWei,price);
    assert.equal(a.tokenId,2n);
    assert([2n,5n].includes(a.state));
    assert.equal(await call(nft,token,"ownerOf",2),a.seller);
    const credit=await call(market,exchange,"claimableWei",a.buyer);
    assert.equal(a.expiresAt,deadline);
    assert(a.state===2n ? credit===0n : credit===price || credit===0n,"Crédito inesperado");
    return {hash:header.hash,time:Number(header.timestamp),buyer:a.buyer,seller:a.seller,
      deadline:Number(a.expiresAt),state:a.state,credit};
  }
  const [a,b]=await Promise.all(providers.map(check));
  assert.deepEqual(a,b);
  console.log("Dos RPC coinciden en el bloque",Number(tag),"· Depósito de 0,075 SepoliaETH confirmado.");
  console.log("Titular vendedor",a.seller,"· Comprador",a.buyer,"· Crédito total",formatEther(a.credit));
  console.log("Vencimiento UTC",new Date(a.deadline*1000).toISOString());
  if (a.state===2n) console.log(a.time<a.deadline ? "Aún no vence. No liquidar." :
    "Vencido. Solicitar autorización para cerrar por vencimiento el acuerdo 2.");
  else console.log("Acuerdo cerrado por vencimiento. Verificar los recibos de crédito y retiro antes de actuar.");
  console.log("Solo cadena. No se comprobaron MySQL ni Etherscan. No se enviaron transacciones.");
}

async function inspect(url,block,sale,events){
  const endpoint=new URL(url);
  assert(endpoint.protocol==="https:" && /sepolia/i.test(endpoint.href) && !/mainnet/i.test(endpoint.href));
  async function rpc(method,params){
    const response=await fetch(endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),
      headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
    const {result}=await response.json();
    assert(result,"RPC sin resultado");
    return result;
  }
  const tag="0x"+Number(block.height).toString(16);
  async function call(address,iface,method,args){
    const data=iface.encodeFunctionData(method,args);
    const raw=await rpc("eth_call",[{to:address,data},tag]);
    return iface.decodeFunctionResult(method,raw)[0];
  }
  assert.equal(BigInt(await rpc("eth_chainId",[])),11155111n);
  const header=await rpc("eth_getBlockByNumber",[tag,false]);
  assert.equal(header.hash,block.block_hash);
  const latest=Number(await rpc("eth_blockNumber",[]));
  assert(latest>=Number(block.height) && latest-Number(block.height)<=5,"Proyección atrasada");
  const age=Date.now()/1000-Number(header.timestamp);
  assert(age>=-30 && age<180,"Bloque desactualizado");
  assert.equal(Number(header.timestamp),Number(block.block_time));
  const a=await call(market.address,exchange,"getAgreement",[2]);
  assert.equal(a.tokenId,2n);
  assert.equal(a.priceWei,price);
  assert.equal(a.expiresAt,BigInt(sale.expiresAt));
  assert.equal(a.buyer.toLowerCase(),sale.buyer);
  assert.equal(a.seller.toLowerCase(),sale.seller);
  assert.equal(a.state,sale.state==="funded"?2n:5n);
  const owner=await call(nft.address,token,"ownerOf",[2]);
  assert.equal(owner.toLowerCase(),sale.seller);
  const credit=await call(market.address,exchange,"claimableWei",[sale.buyer]);
  assert.equal(credit,BigInt(block.projection.credits[sale.buyer]||0));
  for(const e of events){
    const receipt=await rpc("eth_getTransactionReceipt",[e.tx_hash]);
    assert.equal(receipt.status,"0x1");
    assert.equal(receipt.blockHash,e.hash);
    assert.equal(receipt.transactionHash,e.tx_hash);
    if(e.tx_hash===acceptHash || e.tx_hash===depositHash) {
      assert.equal(receipt.to.toLowerCase(),e.tx_hash===acceptHash ? acceptanceTarget : market.address.toLowerCase());
      assert.equal(receipt.from.toLowerCase(),e.tx_hash===acceptHash ? sale.seller : sale.buyer);
    }
    assert.equal(Number(receipt.blockNumber),Number(e.height));
    const log=receipt.logs.find(l=>Number(l.logIndex)===e.log_index);
    assert.equal(log.address.toLowerCase(),market.address.toLowerCase());
    const parsed=exchange.parseLog(log);
    assert.equal(parsed.name,e.kind);
    for(const field of parsed.fragment.inputs){
      assert.equal(String(parsed.args[field.name]).toLowerCase(),String(e.payload[field.name]).toLowerCase());
    }
  }
}

async function verify(db){
  const b=await one(db,"SELECT * FROM chain_state WHERE id=1 AND fresh=1 AND updated_at>UTC_TIMESTAMP(6)-INTERVAL 30 SECOND");
  assert(b,"Espera a que se sincronice la API");
  const s=b.projection.sales["2"];
  assert(s && ["funded","expired"].includes(s.state));
  assert.equal(s.tokenId,"2");
  assert.equal(BigInt(s.priceWei),price);
  assert.equal(b.projection.tokens["2"].owner,s.seller);
  assert.equal(s.buyer,env.SEPOLIA_BUYER_ADDRESS.toLowerCase());
  assert.equal(s.seller,env.SEPOLIA_SELLER_ADDRESS.toLowerCase());
  const events=await rows(db,`SELECT e.height,e.kind,e.payload,e.tx_hash,e.log_index,c.hash FROM chain_events e
    JOIN chain_blocks c ON c.height=e.height WHERE e.height<=? AND e.address=? AND e.chain_id=11155111
    AND ((e.kind IN ('AgreementAccepted','DepositReceived','AgreementExpired','CreditAccrued')
    AND e.payload->>'$.agreementId'='2') OR (e.kind='CreditWithdrawn' AND e.payload->>'$.beneficiary'=?))
    ORDER BY e.height,e.log_index`,[b.height,market.address.toLowerCase(),s.buyer]);
  const kinds=events.map(e=>e.kind);
  const accepted=events.find(e=>e.kind==="AgreementAccepted");
  assert.equal(accepted?.tx_hash,acceptHash);
  assert.equal(BigInt(s.expiresAt),deadline);
  for(const field of ["buyer","seller","priceWei","tokenId","expiresAt"]) {
    assert.equal(String(accepted.payload[field]),String(s[field]));
  }
  const deposit=events.find(e=>e.kind==="DepositReceived");
  assert.equal(deposit?.tx_hash,depositHash);
  assert(Number(accepted.height)<=Number(deposit.height));
  const credit=BigInt(b.projection.credits[s.buyer]||0);
  const withdrawals=events.filter(e=>e.kind==="CreditWithdrawn" && e.height>=deposit.height);
  assert.equal(kinds.filter(k=>k==="DepositReceived").length,1);
  assert(deposit && deposit.payload.buyer===s.buyer && BigInt(deposit.payload.priceWei)===price);
  if(s.state==="expired"){
    const accrued=events.find(e=>e.kind==="CreditAccrued");
    assert(accrued && accrued.payload.beneficiary===s.buyer && BigInt(accrued.payload.amountWei)===price);
    const expired=events.find(e=>e.kind==="AgreementExpired");
    assert.equal(expired?.tx_hash,accrued.tx_hash);
    assert.equal(String(expired.payload.tokenId),"2");
    assert(Number(b.block_time)>=Number(deadline));
    assert.equal(withdrawals.length,credit===0n ? 1 : 0);
    if(credit===0n) {
      assert(events.indexOf(withdrawals[0])>events.indexOf(expired));
      assert.equal(BigInt(withdrawals[0].payload.amountWei),price);
    } else assert.equal(credit,price);
  } else {
    assert.equal(credit,0n);
    assert(!withdrawals.length && !kinds.includes("AgreementExpired") && !kinds.includes("CreditAccrued"));
  }
  const urls=[env.SEPOLIA_RPC_URL,env.SEPOLIA_RPC_FALLBACK_URL];
  assert.notEqual(new URL(urls[0]).hostname,new URL(urls[1]).hostname);
  await Promise.all(urls.map(url=>inspect(url,b,s,events)));
  console.log("MySQL y dos RPC coinciden al bloque",b.height,"· NFT 2 en poder del vendedor");
  const remaining=Number(s.expiresAt)-Number(b.block_time);
  console.log("Crédito total del comprador:",formatEther(credit),"SepoliaETH");
  if(s.state==="funded") console.log(remaining>0 ? "Financiado. Faltan "+remaining+" segundos de bloque. No liquidar." : "Plazo cumplido. Falta cerrar por vencimiento.");
  else if(credit>0n) console.log("Acuerdo vencido. Queda crédito por retirar.");
  else {
    console.log("Reembolso de 0,075 SepoliaETH acreditado y retirado.");
  }
  assert(env.ETHERSCAN_API_KEY);
  for(const hash of new Set(events.map(e=>e.tx_hash))){
    const url=new URL("https://api.etherscan.io/v2/api");
    url.search=new URLSearchParams({chainid:11155111,module:"transaction",action:"gettxreceiptstatus",txhash:hash,apikey:env.ETHERSCAN_API_KEY});
    const data=await (await fetch(url,{redirect:"error",signal:AbortSignal.timeout(12000)})).json();
    assert(data.status==="1" && data.result.status==="1","Recibo pendiente de verificar en Etherscan");
    console.log("Confirmada https://sepolia.etherscan.io/tx/"+hash);
    await wait(550);
  }
}

try {
  if (process.argv.includes("--cadena")) {
    env=parseEnv(read(process.env.PREDIO_RPC_PROFILE || ".env"));
    await chainOnly();
  } else {
    env=parseEnv(read(".env"));
    const profile=parseEnv(read(".env.sepolia-v2"));
    assert(profile.DB_HOST==="127.0.0.1" && profile.DB_NAME==="predio_unico_sepolia_v2");
    const db=makePool(profile);
    try { await verify(db); } finally { await db.end(); }
  }
} catch(error) {
  console.error("Comprobación incompleta.",error.code || error.name,error.stack?.match(/devolucion\.mjs:\d+/)?.[0]);
  process.exitCode=1;
}
