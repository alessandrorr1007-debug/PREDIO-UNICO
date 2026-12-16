import hre from "hardhat";
import {ContractFactory,formatEther} from "ethers";
import {getContracts,names} from "./deployment-checks.js";
import {configuration,inspect,maximum} from "./sepolia-plan.js";
import {planFor,simulateRpc} from "./sepolia-pair.js";

async function audit(){
  const cfg=configuration();
  const artifacts=await getContracts(hre,{getContractFactory:async name=>{
    const {abi,bytecode}=await hre.artifacts.readArtifact(name);
    return new ContractFactory(abi,bytecode);
  }});
  const state=await inspect(cfg);
  const plan=planFor(cfg.settings,artifacts,state.nonce,state.genesisHash);
  console.log(names.map(n=>plan.contracts[n].creationBytecodeHash));
  const {gas,runtime}=await simulateRpc(plan,artifacts,state);
  console.log({gas,runtime,cost:formatEther(gas.reduce((a,b)=>a+b)*state.gasPrice),maximum:formatEther(maximum)});
}
audit().catch(error=>{
  console.error("Auditoría incompleta",String(error.stack).match(/[\w-]+\.js:\d+:\d+/g));
  process.exitCode=1;
});
