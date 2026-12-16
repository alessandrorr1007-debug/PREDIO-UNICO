import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { Wallet } from "ethers";
import { generate, issues } from "../../scripts/sepolia-config.js";

const template=readFileSync(new URL("../../.env.example",import.meta.url),"utf8");
test("Sepolia genera pares solo en campos vacíos y conserva el resto de la plantilla",()=>{
  const result=generate(template);
  assert.throws(()=>generate(result));
  assert.throws(()=>generate(template+"\nSEPOLIA_DEPLOYER_PRIVATE_KEY=\n"));
  assert.equal(parseEnv(result).APP_CHAIN_ID,"31337");
  assert(issues(parseEnv(result)).includes("ETHERSCAN_API_KEY"));
});
test("Sepolia comprueba firmas, roles, origen y red antes de usar servicios",()=>{
  const env=parseEnv(generate(template));
  for (const role of ["ADMIN","VALIDATOR","SELLER","BUYER"]) env["SEPOLIA_"+role+"_ADDRESS"]=Wallet.createRandom().address;
  Object.assign(env,{PUBLIC_BASE_URL:"https://nft.universidad.edu.pe",SEPOLIA_METADATA_BASE_URI:"https://nft.universidad.edu.pe/metadata/",
    SEPOLIA_RPC_URL:"https://eth-sepolia.g.alchemy.com/v2/fixture",ETHERSCAN_API_KEY:"fixture"});
  assert.deepEqual(issues(env),[]);
  for (const changes of [
    {SEPOLIA_BUYER_ADDRESS:env.SEPOLIA_SELLER_ADDRESS},
    {APPROVAL_SIGNER_PRIVATE_KEY:env.ACCEPTANCE_SIGNER_PRIVATE_KEY},
    {SEPOLIA_RPC_URL:"https://eth-mainnet.g.alchemy.com/v2/fixture"},
    {PUBLIC_BASE_URL:"https://demo.app.lhr.life",SEPOLIA_METADATA_BASE_URI:"https://demo.app.lhr.life/metadata/"}
  ]) assert(issues({...env,...changes}).length);
});
