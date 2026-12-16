import test from "node:test";
import assert from "node:assert/strict";
import {Wallet} from "ethers";
import {challenges} from "../../scripts/sepolia-control.js";

test("T-024 verifica cuatro firmas efímeras y rechaza repetición, cuenta errónea, sustitución y vencimiento",async()=>{
  let clock=0;
  const accounts=Object.fromEntries(["ADMIN","VALIDATOR","SELLER","BUYER"].map(role=>[role,Wallet.createRandom()]));
  const proof=challenges(Object.fromEntries(Object.entries(accounts).map(([r,w])=>[r,w.address])),()=>clock);
  for(const [role,wallet] of Object.entries(accounts)){
    const challenge=proof.issue(role);
    const sig=await wallet.signMessage(challenge.message);
    assert.equal(proof.verify(role,sig),wallet.address);
    assert.throws(()=>proof.verify(role,sig));
  }
  const wrong=await accounts.BUYER.signMessage(proof.issue("ADMIN").message);
  assert.throws(()=>proof.verify("ADMIN",wrong));
  const previous=await accounts.ADMIN.signMessage(proof.issue("ADMIN").message);
  proof.issue("ADMIN");
  assert.throws(()=>proof.verify("ADMIN",previous));
  const late=await accounts.SELLER.signMessage(proof.issue("SELLER").message);
  clock=300000;
  assert.throws(()=>proof.verify("SELLER",late));
  assert.throws(()=>proof.issue("INITIALIZER"));
});
