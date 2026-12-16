import assert from "node:assert/strict";
import {existsSync,readFileSync,writeFileSync,appendFileSync} from "node:fs";
import {formatEther,keccak256} from "ethers";
import hre from "hardhat";
import {getContracts,names} from "./deployment-checks.js";
import {configuration,inspect,isolation,guard,chainId,finalFile,lockFile,maximum,fingerprint,gasCaps} from "./sepolia-plan.js";
import {pair,planFor,rehearse,verificationJobs,simulateRpc} from "./sepolia-pair.js";

let stage="configuración";
async function main(){
  const live=hre.globalOptions.network==="sepolia";
  assert(live || hre.globalOptions.network==="hardhat");
  assert.equal(hre.globalOptions.buildProfile,"production");
  if(live)assert(process.env.PREDIO_APPROVED_PLAN,"Sin autorización para emitir");
  assert(!existsSync(finalFile) && !existsSync(lockFile),"Revisar despliegue anterior");
  const cfg=configuration();
  stage="aislamiento MySQL y Worker";
  await isolation(cfg.env);
  stage="lectura Alchemy, respaldo y Etherscan V2";
  const state=await inspect(cfg);
  stage="compilación y ABI";
  const simulator=await hre.network.create({network:"hardhat",override:{chainId}});
  let plan,simulation;
  try{
    const artifacts=await getContracts(hre,simulator.ethers);
    plan=planFor(cfg.settings,artifacts,state.nonce,state.genesisHash);
    stage="estimación NFT por RPC";
    const request=await artifacts.PredioNFT.factory.getDeployTransaction(...plan.contracts.PredioNFT.args);
    const estimate=BigInt(await state.readers[0]("eth_estimateGas",[{from:cfg.accounts.initializer,data:request.data}]));
    assert(estimate>0n && estimate<=gasCaps[0]);
    console.log("Estimación NFT por RPC",estimate.toString());
    stage="eth_simulateV1 con ambos RPC";
    const remote=await simulateRpc(plan,artifacts,state);
    const gas=remote.gas.reduce((sum,n)=>sum+n,0n);
    console.log("Sepolia simulada",remote.gas.map(String),remote.runtime);
    stage="ensayo EVM efímero";
    simulation=await rehearse(simulator,artifacts,plan,cfg.accounts);
    const records=[...names.map(n=>simulation.contracts[n]),simulation.binding];
    assert.deepEqual(records.slice(0,2).map(r=>r.runtimeHash),remote.runtime);
    console.log("Gas estimado / usado en simulación",records.map(r=>[r.estimatedGas,r.gasUsed]));
    console.log("Coste orientativo y techo absoluto en SepoliaETH",formatEther(gas*state.gasPrice),formatEther(maximum));
    console.log("Plan",fingerprint(plan));
    assert.equal(verificationJobs(plan).length,2);
  }finally{await simulator.close();}
  if(!live){
    console.log("Simulación terminada. Sin emisión en Sepolia ni escritura del manifiesto.");
    return;
  }

  stage="autorización específica";
  guard(plan,process.env.PREDIO_APPROVED_PLAN);
  const network=await hre.network.create("sepolia");
  try{
    const {ethers}=network;
    assert.equal(await network.networkConfig.url.getUrl(),cfg.env.SEPOLIA_RPC_URL);
    const [initializer]=await ethers.getSigners();
    assert.equal(initializer.address,cfg.accounts.initializer);
    assert.equal((await ethers.provider.getBlock(0)).hash,plan.genesisHash);
    const artifacts=await getContracts(hre,ethers);
    assert.deepEqual(planFor(cfg.settings,artifacts,state.nonce,state.genesisHash),plan);
    stage="reserva de despliegue";
    writeFileSync(lockFile,fingerprint(plan)+"\n",{flag:"wx",mode:0o600});
    const record=(name,hash)=>appendFileSync(lockFile,name+" "+hash+"\n");
    stage="emisión autorizada, consultar el registro antes de reintentar";
    const {manifest}=await pair(network,artifacts,plan,initializer,{authorized:true,simulation,record});
    stage="contraste final, conservar el registro si falla";
    for(const read of state.readers){
      for(const item of [...Object.values(manifest.contracts),manifest.binding]){
        const receipt=await read("eth_getTransactionReceipt",[item.hash]);
        assert(receipt.status==="0x1" && receipt.blockHash===item.blockHash);
        if(item.address)assert.equal(keccak256(await read("eth_getCode",[item.address,"latest"])),item.runtimeHash);
      }
    }
    writeFileSync(finalFile,JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});
    console.log("Manifiesto generado. Falta la verificación pública de fuentes.");
  }finally{await network.close();}
}
main().catch(error=>{
  const line=String(error.stack).split("\n").find(l=>l.includes("scripts/") && l.includes(".js:"));
  console.error("Se detuvo la etapa:",stage,line?.match(/[\w-]+\.js:\d+:\d+/)?.[0]??"");
  process.exitCode=1;
});
