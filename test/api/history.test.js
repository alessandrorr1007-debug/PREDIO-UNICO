import test from "node:test";
import assert from "node:assert/strict";
import { publicEvents } from "../../backend/routes/passports.js";
import { renderPassport } from "../../frontend/js/history.js";
import { passportFields } from "../../backend/services/metadata.js";

test("solo Sepolia enlaza el hash exacto del evento y se descartan contratos y tokens ajenos",()=>{
  const chain={chainId:11155111,nft:"0x"+"1".repeat(40),market:"0x"+"2".repeat(40)};
  const event={kind:"PropertyMinted",chain_id:chain.chainId,address:chain.nft,tx_hash:"0x"+"3".repeat(64),
    payload:{tokenId:"4",recipient:"oculto"},height:8,block_time:1700000000,log_index:1};
  const events=publicEvents([event,{...event,address:chain.market},{...event,chain_id:31337},
    {...event,payload:{tokenId:"3"}},{...event,tx_hash:"otro"}],chain,"4");
  assert.equal(events.length,1);
  assert.equal(events[0].explorer,"https://sepolia.etherscan.io/tx/"+event.tx_hash);
  const html=renderPassport({...passportFields({title:"Prueba",zone:"Moche",area:100,summary:"Ensayo"},chain,"4","https://predio.example",false),events});
  assert(html.includes('href="'+events[0].explorer+'"'));
  assert(!html.includes("oculto"));
  const first="0x"+"a".repeat(40),last="0x"+"b".repeat(40);
  const holders=publicEvents([{...event,payload:{tokenId:"4",recipient:first}},
    {...event,kind:"Transfer",payload:{tokenId:"4",from:first,to:last}}],chain,"4");
  assert.deepEqual(holders.map(e=>e.holder),["0xaaaaaa…aaaaaa","0xbbbbbb…bbbbbb"]);
  assert(!JSON.stringify(holders).includes(first));
  assert(!JSON.stringify(holders).includes(last));
  assert.match(html,/download="predio-11155111-4.png"/);
  assert.equal(publicEvents([{...event,chain_id:31337}],{...chain,chainId:31337},"4")[0].explorer,null);
});
