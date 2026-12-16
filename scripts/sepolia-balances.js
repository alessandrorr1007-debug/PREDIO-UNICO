import {readFileSync} from "node:fs";
import {parseEnv} from "node:util";
import {getAddress,formatEther,parseEther,ZeroAddress} from "ethers";
import assert from "node:assert/strict";

const accounts = [
  ["INITIALIZER","0.050",51250000, "0"],
  ["ADMIN","0.055",2500000,"0"],
  ["VALIDATOR","0.1025",6500000,"0"],
  ["SELLER","0.050",8500000,"0"],
  ["BUYER","0.170",2500000,"0.125"],
  ["ATTESTATION_SIGNER","0",0,"0"],
  ["ACCEPTANCE_SIGNER","0",0,"0"]
];

function reader(endpoint,host) {
  const url=new URL(endpoint);
  assert(url.origin==="https://"+host && !url.username && !url.password);
  return async (method,params=[])=>{
    const response=await fetch(url,{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),
      headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
    assert(response.ok);
    const {result}=await response.json();
    assert(result!=null);
    return result;
  };
}

try {
  const env=parseEnv(readFileSync(".env","utf8"));
  const addresses=accounts.map(([name])=>getAddress(env["SEPOLIA_"+name+"_ADDRESS"]));
  assert(new Set(addresses).size===7 && !addresses.includes(ZeroAddress));
  const rpc=[reader(env.SEPOLIA_RPC_URL,"eth-sepolia.g.alchemy.com"),
    reader(env.SEPOLIA_RPC_FALLBACK_URL,"ethereum-sepolia-rpc.publicnode.com")];
  const both=(method,params)=>Promise.all(rpc.map(call=>call(method,params)));
  assert((await both("eth_chainId")).every(id=>BigInt(id)===11155111n));
  const height=Math.min(...(await both("eth_blockNumber")).map(Number));
  const tag="0x"+height.toString(16);
  const block=async()=>both("eth_getBlockByNumber",[tag,false]);
  const [a,b]=await block();
  assert(a.hash===b.hash && Number(a.number)===height && Number(b.number)===height);
  assert(Math.abs(Date.now()/1000-Number(a.timestamp))<600);
  const fees=(await both("eth_gasPrice")).map(BigInt);
  const price=fees[0]>fees[1]?fees[0]:fees[1];
  assert(price>0n && price<=100000000n);
  let total=0n;
  const rows=[];
  for(const [i,[role,expected,gas,capital]] of accounts.entries()){
    const [one,two]=(await both("eth_getBalance",[addresses[i],tag])).map(BigInt);
    assert(one===two);
    total+=one;
    const budget=parseEther(capital)+BigInt(gas)*100000000n;
    rows.push([role,addresses[i],formatEther(one),formatEther(two),one===parseEther(expected),formatEther(budget),one>=budget]);
  }
  assert((await block()).every(h=>h.hash===a.hash));
  console.log(height,a.hash,new Date(Number(a.timestamp)*1000).toISOString(),fees.map(String));
  for(const row of rows)console.log(...row);
  console.log("Total",formatEther(total));
  if(rows.some(row=>!row[6]))process.exitCode=2;
} catch {
  console.error("Verificación incompleta. Revisa la configuración, los RPC y el bloque común.");
  process.exitCode=1;
}
