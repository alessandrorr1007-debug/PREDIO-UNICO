import assert from 'node:assert/strict';
import {chromium} from '../../.cache/browser/node_modules/playwright-core/index.mjs';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:800}});
 let state='pending';
 await page.route('**/api/v1/transactions/*',route=>route.fulfill({json:{state}}));
 await page.route('**/api/v1/wallet/challenges',route=>route.fulfill({json:{nonce:'test',message:'simulated'}}));
 await page.goto(process.env.PREDIO_TEST_ORIGIN||'http://127.0.0.1:3000/');
 const results=await page.evaluate(async()=>{
  const w=await import('/ui/js/web3.js'),events={},user='0x'+'1'.repeat(40);
  let account=user,chain='0x7a69';
  const attempt=async fn=>{try{await fn();return 'ok'}catch(e){return w.friendlyError(e)}};
  const missing=await attempt(w.connect);
  window.ethereum={isMetaMask:true,on:(name,fn)=>events[name]=fn,request:async({method})=>{
   if(['eth_requestAccounts','eth_accounts'].includes(method))return [account];
   if(method==='eth_chainId')return chain;
   if(method==='personal_sign')throw Object.assign(Error('cancel'),{code:4001});
   throw Error(method);
  }};
  await w.connect();
  const rejected=await attempt(()=>w.walletProof('link',user));
  events.accountsChanged([account='0x'+'2'.repeat(40)]);
  const wrongAccount=await attempt(()=>w.assertWallet(user));
  events.accountsChanged([account=user]);events.chainChanged(chain='0x1');
  const wrongChain=await attempt(()=>w.assertWallet(user));
  events.disconnect();
  return [missing,rejected,wrongAccount,wrongChain,w.walletState().connected];
 });
 console.log(results);
 assert.match(results[0],/no está disponible/);assert.match(results[1],/Cancelaste/);
 assert.match(results[2],/billetera vinculada/);assert.match(results[3],/Hardhat local/);assert.equal(results[4],false);
 await page.evaluate(()=>localStorage.setItem('predio-tx-test',JSON.stringify([{hash:'0x'+'a'.repeat(64),state:'pending'}])));
 for(const [rpc,expected] of [['pending','pending'],['confirmed','confirmed'],['pending','reorganized'],['failed','failed']]){
  state=rpc;
  const actual=await page.evaluate(async()=> (await (await import('/ui/js/transactions.js')).refreshHistory({id:'test'}))[0].state);
  assert.equal(actual,expected);console.log(actual);
 }
}finally{await browser.close()}
