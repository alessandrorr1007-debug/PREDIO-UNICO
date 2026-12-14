import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import mysql from "mysql2/promise";
import { ContractFactory, JsonRpcProvider, Wallet, keccak256 } from "ethers";
import { provision } from "../../scripts/provision-db.js";

const path=resolve(process.env.PREDIO_TEST_DIR||".cache/phase6");
await mkdir(path,{recursive:true});
const rootPassword=process.env.TEST_MYSQL_PASSWORD;
const databasePort=Number(process.env.TEST_MYSQL_PORT||33316);
const publicKeyPath=resolve(process.env.TEST_MYSQL_PUBLIC_KEY||".cache/mysql-8.4.13/data-phase5/public_key.pem");
assert(rootPassword,"Configura TEST_MYSQL_PASSWORD en el entorno privado.");
const provider=new JsonRpcProvider(process.env.TEST_LOCAL_RPC||"http://127.0.0.1:8545",undefined,{cacheTimeout:-1});
assert.equal((await provider.getNetwork()).chainId,31337n);
const random=()=>randomBytes(32).toString("hex");
const label=randomBytes(5).toString("hex");
const accounts=Object.fromEntries(["admin","validator","seller","buyer"].map((role)=>[role,Wallet.createRandom().connect(provider)]));
const approval=Wallet.createRandom();
const acceptance=Wallet.createRandom();
const password=random();
const schema="predio_ui_"+label;
const db={host:"127.0.0.1",port:databasePort,database:schema,user:"predio_view_"+label,password:random(),
  serverPublicKey:await readFile(publicKeyPath)};
const migration={user:"predio_mig_"+label,password:random()};
const root=await mysql.createConnection({host:db.host,port:db.port,user:process.env.TEST_MYSQL_USER||"root",password:rootPassword,serverPublicKey:db.serverPublicKey});
try {await provision(root,db,migration);} finally {await root.end();}
const initializer=await provider.getSigner(0);
const artifacts={};
const objects={};
async function deploy(name,args) {
 const file=JSON.parse(await readFile(`artifacts/contracts/${name}.sol/${name}.json`,"utf8"));
 const contract=await new ContractFactory(file.abi,file.bytecode,initializer).deploy(...args);
 const receipt=await contract.deploymentTransaction().wait();
 artifacts[name]={address:contract.target,blockNumber:receipt.blockNumber,runtimeHash:keccak256(await provider.getCode(contract.target))};
 objects[name]=contract;
 return contract;
}
const nft=await deploy("PredioNFT",[accounts.admin.address,3600,approval.address,"https://predios.example/metadata/"]);
const market=await deploy("PredioMarketplace",[nft.target,accounts.admin.address,3600,acceptance.address]);
const linked=await (await nft.bindMarketplace(market.target)).wait();
for(const actor of Object.values(accounts))await provider.send("hardhat_setBalance",[actor.address,"0x8ac7230489e80000"]);
const manifest=resolve(path,"manifest.json");
await writeFile(manifest,JSON.stringify({chainId:31337,genesisHash:(await provider.getBlock(0)).hash,contracts:artifacts,
 binding:{blockNumber:linked.blockNumber,blockHash:linked.blockHash}}));
const serverEnv={DB_HOST:db.host,DB_PORT:db.port,DB_NAME:db.database,DB_USER:db.user,DB_PASSWORD:db.password,
 DB_SERVER_PUBLIC_KEY:publicKeyPath,PROPERTY_HMAC_SECRET:random(),APPROVAL_SIGNER_PRIVATE_KEY:approval.privateKey,
 ACCEPTANCE_SIGNER_PRIVATE_KEY:acceptance.privateKey,CHAIN_MANIFEST:manifest,PRIVATE_STORAGE_DIR:resolve(path,"documents"),
 PORT:process.env.PREDIO_TEST_ORIGIN?Number(new URL(process.env.PREDIO_TEST_ORIGIN).port):3000,PUBLIC_BASE_URL:process.env.PREDIO_TEST_ORIGIN||"http://127.0.0.1:3000"};
await writeFile(resolve(path,"server.env"),Object.entries(serverEnv).map(([key,value])=>`${key}=${JSON.stringify(String(value))}`).join("\n")+"\n",{mode:0o600});
await writeFile(resolve(path,"browser.json"),JSON.stringify({password,accounts:Object.fromEntries(Object.entries(accounts)
 .map(([role,wallet])=>[role,{email:`${role}@predio.example`,key:wallet.privateKey}]))}),{mode:0o600});
provider.destroy();
console.log("Entorno académico local preparado.");
