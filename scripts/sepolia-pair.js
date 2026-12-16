import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {getCreateAddress,keccak256,toQuantity} from "ethers";
import {constructorArgs,names,output,receiptRecord,validateSettings,verifyPair} from "./deployment-checks.js";
import {chainId,feeLimit,gasCaps} from "./sepolia-plan.js";

export function planFor(settings,artifacts,nonce,genesisHash) {
  validateSettings(settings);
  const addresses=names.map((_,i)=>getCreateAddress({from:settings.initializer,nonce:nonce+i}));
  const args=constructorArgs(settings,addresses[0]);
  const compiler={profile:"production",...artifacts.PredioNFT.compiler};
  const contracts={};
  for(const [i,name] of names.entries()){
    const {artifact}=artifacts[name];
    const abi="abi/"+name+".json";
    assert.deepEqual(artifact.abi,JSON.parse(readFileSync(new URL(abi,output))));
    contracts[name]={address:addresses[i],abi,buildInfoId:artifact.buildInfoId,
      creationBytecodeHash:keccak256(artifact.bytecode),args:args[name]};
  }
  return {network:"sepolia",chainId,genesisHash,nonce,compiler,settings,contracts,
    gasCaps:gasCaps.map(String),maxFeePerGas:feeLimit.toString()};
}

export function verificationJobs(plan){
  return names.map(name=>({address:plan.contracts[name].address,constructorArgs:plan.contracts[name].args,
    contract:"contracts/"+name+".sol:"+name,provider:"etherscan"}));
}

export async function pair(connection,artifacts,plan,signer,options){
  const {ethers}=connection;
  const provider=ethers.provider;
  const {settings,nonce}=plan;
  const local=connection.networkName==="hardhat" && connection.networkConfig.type==="edr-simulated";
  assert(local || (connection.networkName==="sepolia" && connection.networkConfig.type==="http" && options.authorized===true));
  assert.equal(await signer.getAddress(),settings.initializer);
  const manifest=structuredClone(plan);
  if(local)manifest.network="simulation";
  async function submit(label,request,i){
    const next=nonce+i;
    assert.equal(Number(await provider.send("eth_chainId",[])),chainId);
    assert.equal(await provider.getTransactionCount(settings.initializer,"pending"),next);
    const gas=await provider.estimateGas({...request,from:settings.initializer});
    assert(gas>0n && gas<=gasCaps[i],"Gas superior al máximo aprobado");
    const overrides={nonce:next,gasLimit:local?gas*12n/10n:gasCaps[i],chainId};
    if(!local){
      const fees=await provider.getFeeData();
      assert(fees.maxFeePerGas>0n && fees.maxFeePerGas<=feeLimit && fees.maxPriorityFeePerGas!=null,"Tarifa fuera del plan");
      overrides.maxFeePerGas=fees.maxFeePerGas;
      overrides.maxPriorityFeePerGas=fees.maxPriorityFeePerGas;
      assert(await provider.getBalance(settings.initializer)>=overrides.gasLimit*overrides.maxFeePerGas);
    }
    const tx=await signer.sendTransaction({...request,...overrides});
    options.record?.(label,tx.hash);
    const receipt=await tx.wait(local?1:3,180000);
    assert(receipt?.status===1 && receipt.from===settings.initializer && receipt.hash===tx.hash);
    assert.equal((await provider.getBlock(receipt.blockNumber)).hash,receipt.blockHash);
    const included=await provider.getTransaction(tx.hash);
    assert.equal(included.nonce,next);
    assert.equal(included.data,request.data);
    assert.equal(included.value,0n);
    assert.equal(included.to,request.to??null);
    return {receipt,record:{...receiptRecord(receipt),estimatedGas:gas.toString()}};
  }
  const deployed=[];
  for(const [i,name] of names.entries()){
    const info=manifest.contracts[name];
    const factory=artifacts[name].factory.connect(signer);
    const request=await factory.getDeployTransaction(...info.args);
    const {receipt,record}=await submit(name,request,i);
    assert.equal(receipt.contractAddress,info.address);
    const code=await provider.getCode(info.address,receipt.blockNumber);
    assert.notEqual(code,"0x");
    const runtimeHash=keccak256(code);
    if(!local)assert.equal(runtimeHash,options.simulation.contracts[name].runtimeHash);
    Object.assign(info,record,{runtimeHash});
    deployed.push(factory.attach(info.address));
  }
  const [nft,market]=deployed;
  await verifyPair(ethers,nft,market,settings,false,BigInt(chainId));
  await nft.bindMarketplace.staticCall(market.target);
  const {receipt,record}=await submit("binding",await nft.bindMarketplace.populateTransaction(market.target),2);
  const events=receipt.logs.filter(l=>l.address===nft.target).map(l=>nft.interface.parseLog(l)).filter(e=>e?.name==="MarketplaceBound");
  assert(events.length===1 && events[0].args.market===market.target);
  manifest.binding=record;
  await verifyPair(ethers,nft,market,settings,true,BigInt(chainId));
  await assert.rejects(nft.bindMarketplace.staticCall(market.target),e=>e.data===nft.interface.encodeErrorResult("MarketplaceAlreadyBound",[]));
  return {nft,market,manifest};
}

export async function rehearse(connection,artifacts,plan,accounts){
  assert(connection.networkName==="hardhat" && connection.networkConfig.type==="edr-simulated");
  const {ethers}=connection;
  const p=ethers.provider;
  assert.equal(await p.getBlockNumber(),0);
  assert.notEqual((await p.getBlock(0)).hash,plan.genesisHash);
  const signer=async address=>{
    await p.send("hardhat_setBalance",[address,toQuantity(10n**18n)]);
    return ethers.getImpersonatedSigner(address);
  };
  const initializer=await signer(accounts.initializer);
  if(plan.nonce)await p.send("hardhat_setNonce",[accounts.initializer,toQuantity(plan.nonce)]);
  const {nft,market,manifest}=await pair(connection,artifacts,plan,initializer,{});
  manifest.genesisHash=(await p.getBlock(0)).hash;
  for(const [role,address] of Object.entries(accounts)){
    const actor=await signer(address);
    for(const contract of [nft,market]){
      assert.equal(await contract.hasRole(await contract.DEFAULT_ADMIN_ROLE(),address),role==="admin");
    }
    assert.equal((await nft.validatorStatus(address)).active,false);
    if(role!=="admin"){
      for(const action of [()=>nft.connect(actor).setValidator.staticCall(accounts.validator,true),
        ()=>market.connect(actor).setDuration.staticCall(3600)]){
        await assert.rejects(action,e=>e.data===nft.interface.encodeErrorResult("AccessControlUnauthorizedAccount",[address,"0x"+"00".repeat(32)]));
      }
    }
  }
  const admin=await signer(accounts.admin);
  const grant=await (await nft.connect(admin).setValidator(accounts.validator,true)).wait();
  assert.equal((await nft.validatorStatus(accounts.validator)).active,true);
  await market.connect(admin).setDuration.staticCall(3600);
  console.log("Autorización de validador simulada por el administrador, gas",grant.gasUsed.toString());
  return manifest;
}

export async function simulateRpc(plan,artifacts,state){
  const from=plan.settings.initializer;
  const [nft,market]=state.addresses;
  const iface=artifacts.PredioNFT.factory.interface;
  const calls=await Promise.all(names.map(async name=>{
    const {data}=await artifacts[name].factory.getDeployTransaction(...plan.contracts[name].args);
    return {from,data};
  }));
  calls.push({from,to:nft,data:iface.encodeFunctionData("bindMarketplace",[market])});
  const checks=[];
  const add=(i,key,expected)=>{
    const abi=artifacts[names[i]].factory.interface;
    calls.push({from,to:state.addresses[i],data:abi.encodeFunctionData(key)});
    checks.push(data=>{
      const result=abi.decodeFunctionResult(key,data);
      if(key==="eip712Domain"){
        assert.equal(result.chainId,BigInt(chainId));
        assert.equal(result.verifyingContract,state.addresses[i]);
      }else assert.equal(result[0],expected);
    });
  };
  for(const i of [0,1]){
    add(i,"defaultAdmin",plan.settings.admin);
    add(i,"defaultAdminDelay",BigInt(plan.settings.adminDelay));
    add(i,"eip712Domain");
  }
  add(0,"attestationSigner",plan.settings.attestationSigner);
  add(1,"acceptanceSigner",plan.settings.acceptanceSigner);
  add(1,"defaultDuration",86400n);
  add(0,"marketplace",market);
  add(1,"nft",nft);
  const replay=async read=>{
    const params={blockStateCalls:[{calls:calls.map((tx,i)=>({...tx,gas:toQuantity(gasCaps[i]??150000n),maxFeePerGas:toQuantity(feeLimit),maxPriorityFeePerGas:"0x2",nonce:toQuantity(plan.nonce+i)}))}],validation:true};
    const [block]=await read("eth_simulateV1",[params,state.tag]);
    assert.equal(block.calls.length,calls.length);
    checks.forEach((check,i)=>{
      const result=block.calls[i+3];
      assert.equal(result.status,"0x1");
      check(result.returnData);
    });
    const gas=block.calls.slice(0,3).map((result,i)=>{
      const used=BigInt(result.gasUsed);
      assert(result.status==="0x1" && used>0n && used*12n<=gasCaps[i]*10n);
      return used;
    });
    const logs=block.calls[2].logs;
    assert.equal(logs.length,1);
    const event=iface.parseLog(logs[0]);
    assert(event.name==="MarketplaceBound" && event.args.market===market && logs[0].address.toLowerCase()===nft.toLowerCase());
    const runtime=block.calls.slice(0,2).map((c,i)=>{
      const {deployedBytecode,immutableReferences}=artifacts[names[i]].artifact;
      const bytes=Buffer.from(c.returnData.slice(2),"hex");
      for(const {start,length} of Object.values(immutableReferences).flat()){
        bytes.fill(0,start,start+length);
      }
      assert.equal(keccak256(bytes),keccak256(deployedBytecode));
      return keccak256(c.returnData);
    });
    // Advance CREATE nonce and supply the preceding runtime for isolated estimates.
    // Full constructor storage and binding are checked by the sequential replay above.
    const overrides={};
    const estimates=[];
    for(let i=0;i<3;i++){
      const params=[calls[i],state.tag];
      if(i){
        overrides[from.toLowerCase()]={nonce:toQuantity(plan.nonce+i)};
        overrides[state.addresses[i-1].toLowerCase()]={nonce:"0x1",code:block.calls[i-1].returnData};
        params.push(overrides);
      }
      const estimate=BigInt(await read("eth_estimateGas",params));
      assert(estimate>=gas[i] && estimate<=gasCaps[i]);
      estimates.push(estimate);
    }
    console.log("Estimaciones individuales",estimates.map(String));
    assert.equal((await read("eth_getBlockByNumber",[state.tag,false])).hash,state.blockHash);
    return {runtime,gas};
  };
  const [primary,backup]=await Promise.all(state.readers.map(replay));
  assert.deepEqual(primary,backup);
  return primary;
}
