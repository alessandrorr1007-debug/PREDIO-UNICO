import assert from 'node:assert/strict';
import hre from 'hardhat';
import {createServer} from 'node:http';
import {readFileSync, writeFileSync, renameSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const file=resolve('storage/private/t020-chain.json');
export async function openChain(data) {
  const connection=await hre.network.create({network:'hardhat',override:{
    initialDate:new Date(data.start*1000),accounts:[],throwOnTransactionFailures:false
  }});
  const rpc=(method,...params)=>connection.provider.request({method,params});
  assert.equal(await rpc('eth_chainId'),'0x7a69');
  const head=()=>rpc('eth_getBlockByNumber','latest',false);
  const genesis=(await head()).hash;
  if(data.genesis) assert.equal(genesis,data.genesis);
  data.genesis=genesis;
  for(const [address,value] of Object.entries(data.balances)) await rpc('hardhat_setBalance',address,value);
  async function mine(time,raw) {
    const before=await head();
    let result;
    if(raw){
      await rpc('evm_setNextBlockTimestamp',time);
      result=await rpc('eth_sendRawTransaction',raw);
    }else await rpc('evm_mine',time);
    const block=await head();
    assert.equal(block.parentHash,before.hash);
    assert.deepEqual(block.transactions,raw?[result]:[]);
    return {time,raw,hash:block.hash};
  }
  for(const entry of data.blocks) assert.deepEqual(await mine(entry.time,entry.raw),entry);
  return {rpc,head,mine,close:()=>connection.close()};
}

async function main(){
  const data=JSON.parse(readFileSync(file));
  const {rpc,head,mine,close}=await openChain(data);
  console.log('Hardhat 31337 verificado',data.blocks.length,(await head()).hash);
  if(process.argv.includes('--check')) return close();
  const reads=/^(eth_(get[A-Za-z]+|chainId|blockNumber|call|estimateGas|gasPrice|feeHistory|maxPriorityFeePerGas|accounts|syncing|createAccessList|blobBaseFee)|net_version|net_listening|web3_clientVersion)$/;
  async function commit(raw){
    const last=await head();
    const time=Math.max(Math.floor(Date.now()/1000),Number(last.timestamp)+1);
    try{
      const entry=await mine(time,raw);
      data.blocks.push(entry);
      writeFileSync(file+'.tmp',JSON.stringify(data),{flush:true});
      renameSync(file+'.tmp',file);
      return (await head()).transactions[0]??'0x0';
    }catch(error){
      // Never serve an advanced tip if persistence failed.
      if((await head()).hash!==last.hash) process.exit(2);
      throw error;
    }
  }
  let queue=Promise.resolve();
  function serial(fn){
    const next=queue.then(fn);
    queue=next.catch(()=>{});
    return next;
  }
  async function answer(item){
    const base={jsonrpc:'2.0',id:item?.id??null};
    try{
      const {method,params=[]}=item;
      if(method==='eth_sendRawTransaction')return {...base,result:await commit(params[0])};
      if(method==='evm_mine' && !params.length)return {...base,result:await commit(null)};
      if(!reads.test(method))return {...base,error:{code:-32601,message:'Método no disponible'}};
      return {...base,result:await rpc(method,...params)};
    }catch(e){return {...base,error:{code:Number.isInteger(e.code)?e.code:-32000,message:e.message,data:e.data}}}
  }
  createServer(async(req,res)=>{
    if(req.headers.host!=='127.0.0.1:8545'||req.method!=='POST'||(req.headers.origin&&!/^(chrome-extension:\/\/[a-z]+|http:\/\/127\.0\.0\.1:3000)$/.test(req.headers.origin))){
      res.writeHead(403).end();return;
    }
    try{
      let body='';
      for await(const chunk of req){body+=chunk;if(body.length>2000000)throw Error();}
      const input=JSON.parse(body);
      const output=await serial(async()=>{
        if(!Array.isArray(input))return answer(input);
        const results=[];
        for(const item of input) results.push(await answer(item));
        return results;
      });
      res.setHeader('Content-Type','application/json');
      res.end(JSON.stringify(output));
    }catch{res.writeHead(400).end()}
  }).listen(8545,'127.0.0.1');
  // Keep five-minute permits usable after idle periods.
  setInterval(()=>serial(async()=>{
    if(Date.now()/1000-Number((await head()).timestamp)>60)await commit(null);
  }),30000);
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
