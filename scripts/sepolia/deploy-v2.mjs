// Explicitly authorized Sepolia deployment. Replays only confirmed receipts from the journal.
import assert from "node:assert/strict";
import { readFileSync, existsSync, writeFileSync, appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { parseEnv } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import { Contract, ContractFactory, JsonRpcProvider, Wallet, getAddress, keccak256, formatEther } from "ethers";
import { verifiedArtifacts } from "./verify-build.mjs";
import { planFor } from "../sepolia-pair.js";
import { chainId, fingerprint, gasCaps, feeLimit, origin } from "../sepolia-plan.js";
import { verifyPair, receiptRecord, names } from "../deployment-checks.js";

const file = "deployments/sepolia-v2.json";
const lock = "storage/private/sepolia-v2/deployment.lock";
const read = path => readFileSync(path, "utf8");
const providers = [];
let stage = "authorization";
async function run() {
  const approved = process.env.PREDIO_APPROVED_PLAN;
  assert(/^0x[0-9a-f]{64}$/.test(approved) && !existsSync(file));
  const env = parseEnv(read(".env")), profile = parseEnv(read(".env.sepolia-v2"));
  const { genesisHash } = JSON.parse(read("deployments/sepolia.json"));
  const settings = { initializer:getAddress(profile.SEPOLIA_INITIALIZER_ADDRESS),
    admin:getAddress(env.SEPOLIA_ADMIN_ADDRESS),
    attestationSigner:getAddress(profile.SEPOLIA_ATTESTATION_SIGNER_ADDRESS),
    acceptanceSigner:getAddress(profile.SEPOLIA_ACCEPTANCE_SIGNER_ADDRESS),
    adminDelay:3600, metadataBaseURI:origin+"/metadata/" };
  const resume = existsSync(lock);
  const journal = resume ? read(lock).trim().split("\n").map(line=>JSON.parse(line)) : [];
  assert.equal(resume, process.argv.includes("--resume"));
  if (resume) assert.equal(journal[0].id,approved);
  else execFileSync(process.execPath, ["scripts/sepolia/plan-v2.mjs"], {stdio:"inherit"});
  execFileSync(process.execPath, ["scripts/sepolia/keys.mjs","--require-v2"], {stdio:"ignore"});
  stage = "network";
  const hosts = new Set();
  for (const url of [env.SEPOLIA_RPC_URL,env.SEPOLIA_RPC_FALLBACK_URL]) {
    const endpoint = new URL(url);
    assert(endpoint.protocol==="https:" && /sepolia/i.test(endpoint.hostname) && !/mainnet/i.test(endpoint.hostname));
    hosts.add(endpoint.hostname);
    const p = new JsonRpcProvider(url,chainId,{staticNetwork:true,cacheTimeout:-1,batchMaxCount:4});
    providers.push(p);
    assert.equal(Number(await p.send("eth_chainId",[])),11155111);
    assert.equal((await p.getBlock(0)).hash,genesisHash);
  }
  assert.equal(hosts.size,2);
  const [p] = providers;
  const signer = new Wallet(profile.SEPOLIA_DEPLOYER_PRIVATE_KEY || env.SEPOLIA_DEPLOYER_PRIVATE_KEY);
  assert.equal(signer.address,settings.initializer);
  const nonce = resume ? journal[0].nonce : await p.getTransactionCount(signer.address,"pending");
  const manifest = planFor(settings,verifiedArtifacts,nonce,genesisHash);
  assert.equal(fingerprint(manifest),approved);
  if (!resume) writeFileSync(lock,JSON.stringify({id:approved,nonce})+"\n",{flag:"wx",mode:0o600,flush:true});
  let total = 0n;
  async function submit(i,label,request) {
    stage = label+" checks";
    const next = nonce+i;
    let saved = journal[i+1];
    if (!saved) {
      for (const provider of providers) {
        assert.equal(Number(await provider.send("eth_chainId",[])),11155111);
        assert.equal(await provider.getTransactionCount(signer.address,"pending"),next);
        if (i<2) assert.equal(await provider.getCode(manifest.contracts[label].address),"0x");
      }
      const estimate = await p.estimateGas({...request,from:signer.address});
      const fees = await p.getFeeData();
      assert(estimate>0n && estimate<=gasCaps[i]);
      assert(fees.maxFeePerGas>0n && fees.maxFeePerGas<=feeLimit && fees.maxPriorityFeePerGas!=null);
      assert(await p.getBalance(signer.address)>=gasCaps[i]*fees.maxFeePerGas);
      const raw = await signer.signTransaction({type:2,chainId,nonce:next,value:0n,
        data:request.data,to:request.to??null,gasLimit:gasCaps[i],
        maxFeePerGas:fees.maxFeePerGas,maxPriorityFeePerGas:fees.maxPriorityFeePerGas});
      saved = {label,hash:keccak256(raw),estimate:String(estimate)};
      appendFileSync(lock,JSON.stringify(saved)+"\n",{flush:true});
      stage = label+" broadcast";
      console.log(label,saved.hash);
      assert.equal(await p.send("eth_sendRawTransaction",[raw]),saved.hash);
    }
    assert.equal(saved.label,label);
    stage = label+" confirmations";
    let receipt;
    for(let attempt=0;attempt<50;attempt++) {
      receipt = await p.getTransactionReceipt(saved.hash);
      if (receipt && await receipt.confirmations()>=3) break;
      await wait(5000);
    }
    assert(receipt && receipt.status===1 && await receipt.confirmations()>=3);
    assert.equal(receipt.from,signer.address);
    for(const provider of providers) {
      const [tx,r,block] = await Promise.all([provider.getTransaction(saved.hash),
        provider.getTransactionReceipt(saved.hash),provider.getBlock(receipt.blockNumber)]);
      assert(r.status===1 && r.blockHash===receipt.blockHash && block.hash===receipt.blockHash);
      assert(tx.nonce===next && tx.data===request.data && tx.value===0n && tx.to===(request.to??null));
    }
    total+=receipt.fee;
    console.log(label,"confirmed",receipt.blockNumber,formatEther(receipt.fee));
    return {receipt,record:{...receiptRecord(receipt),estimatedGas:saved.estimate}};
  }
  const contracts=[];
  for (const [i,name] of names.entries()) {
    const info=manifest.contracts[name],{artifact}=verifiedArtifacts[name];
    const factory=new ContractFactory(artifact.abi,artifact.bytecode);
    const {receipt,record}=await submit(i,name,await factory.getDeployTransaction(...info.args));
    assert.equal(receipt.contractAddress,info.address);
    stage=name+" code";
    const code=await p.getCode(info.address,receipt.blockNumber);
    assert.equal(code,await providers[1].getCode(info.address,receipt.blockNumber));
    const runtime=Buffer.from(code.slice(2),"hex");
    for(const {start,length} of Object.values(artifact.immutableReferences).flat()) runtime.fill(0,start,start+length);
    assert.equal(keccak256(runtime),keccak256(artifact.deployedBytecode));
    Object.assign(info,record,{runtimeHash:keccak256(code)});
    contracts.push(new Contract(info.address,artifact.abi,p));
  }
  const [nft,market]=contracts;
  stage="authorities";
  if (!journal[3]) await verifyPair(null,nft,market,settings,false,BigInt(chainId));
  const {receipt,record}=await submit(2,"binding",await nft.bindMarketplace.populateTransaction(market.target));
  const logs=receipt.logs.filter(l=>l.address===nft.target).map(l=>nft.interface.parseLog(l));
  assert(logs.some(event=>event?.name==="MarketplaceBound" && event.args.market===market.target));
  manifest.binding=record;
  stage="final verification";
  for(const provider of providers) await verifyPair(null,nft.connect(provider),market.connect(provider),settings,true,BigInt(chainId));
  writeFileSync(file,JSON.stringify(manifest,null,2)+"\n",{flag:"wx",flush:true});
  console.log("Verified",file,"total SepoliaETH",formatEther(total));
}
run().catch(error=>{
  console.error("Stopped",stage,error.code||error.name,error.stack?.match(/deploy-v2\.mjs:\d+:\d+/)?.[0]);
  process.exitCode=1;
}).finally(()=>providers.forEach(p=>p.destroy()));
