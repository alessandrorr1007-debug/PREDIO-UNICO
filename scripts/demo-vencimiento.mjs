import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import express from "express";
import { network } from "hardhat";
import { acceptanceTypes, approvalTypes } from "../backend/chain/sync.js";

// Solo EDR en memoria. El navegador no elige red, dirección, importe ni método RPC.
const local = await network.create("hardhat");
const { ethers, networkHelpers: { time, takeSnapshot } } = local;
assert.equal(local.networkConfig.type, "edr-simulated");
assert.equal((await ethers.provider.getNetwork()).chainId, 31337n);
const [initializer, admin, approver, signer, validator, seller, buyer] = await ethers.getSigners();
const price = ethers.parseEther("0.075");
const nft = await ethers.deployContract("PredioNFT", [
  admin.address, 3600, approver.address, "https://predios.example/metadata/",
]);
const market = await ethers.deployContract("PredioMarketplace", [
  nft.target, admin.address, 3600, signer.address,
]);
const domain = (name, contract) => ({ name, version:"1", chainId:31337, verifyingContract:contract.target });
const mine = async tx => (await tx).wait();
await mine(nft.connect(initializer).bindMarketplace(market.target));
await mine(nft.connect(admin).setValidator(validator.address,true));
const p = {
  propertyKey:ethers.id("parcela-demo"), versionRef:ethers.id("version-demo"),
  recipient:seller.address, validator:validator.address, epoch:1n,
  sigExpiry:await time.latest()+300, nonce:ethers.id("aprobacion-demo"),
};
const approval = await approver.signTypedData(domain("PredioNFT",nft),approvalTypes,p);
await mine(nft.connect(validator).approveProperty(p.propertyKey,p.versionRef,p.recipient,p.epoch,p.sigExpiry,p.nonce,approval));
await mine(nft.connect(validator).mintProperty(p.propertyKey,p.versionRef,p.recipient));
const terms = {
  tokenId:1n, seller:seller.address, buyer:buyer.address, priceWei:price,
  requestRef:ethers.id("solicitud-demo"), listingRevision:1n, nonce:ethers.id("venta-demo"),
  sigExpiry:await time.latest()+300,
};
const acceptance = await signer.signTypedData(domain("PredioMarketplace",market),acceptanceTypes,terms);
await mine(market.connect(seller).accept(terms,acceptance));
const client = market.connect(buyer);
const deposit = await mine(client.deposit(1,{value:price}));
const expiry = Number((await market.getAgreement(1)).expiresAt);
const first = await time.latest();
const last = expiry + 7 * 86400;
const start = await takeSnapshot();
let receipts = [deposit.hash];
let withdrawal;
let stage = 0;

// Solo se vuelve atrás en la cadena efímera y antes del cierre.
async function setClock(target) {
  let now = await time.latest();
  if (target < now) {
    await start.restore();
    now = first;
  }
  if (target > now) await time.increaseTo(target);
  assert.equal(await time.latest(),target);
  if (target < expiry) {
    await assert.rejects(client.expire.staticCall(1), error =>
      error.data === market.interface.getError("DeadlinePending").selector);
    return 1;
  }
  await client.expire.staticCall(1);
  return 2;
}

const steps = [
  ["Financiado", "Ir a un segundo antes", () => setClock(expiry-1)],
  ["Cierre anticipado rechazado", "Avanzar al vencimiento", () => setClock(expiry)],
  ["Plazo cumplido", "Cerrar por vencimiento", async () => {
    receipts.push((await mine(client.expire(1))).hash);
  }],
  ["Crédito disponible", "Retirar crédito", async () => {
    const before = await ethers.provider.getBalance(buyer.address);
    const receipt = await mine(client.withdraw(price));
    receipts.push(receipt.hash);
    const after = await ethers.provider.getBalance(buyer.address);
    assert.equal(after,before+price-receipt.fee);
    withdrawal = {before:ethers.formatEther(before), after:ethers.formatEther(after),
      gas:ethers.formatEther(receipt.fee), amount:ethers.formatEther(price)};
  }],
  ["Devolución completada", "Repetir demostración", async () => {
    await start.restore();
    withdrawal = undefined;
    receipts = [deposit.hash];
  }],
];

async function status(index) {
  const agreement = await market.getAgreement(1);
  const owner = await nft.ownerOf(1);
  const credit = await market.claimableWei(buyer.address);
  const balance = await ethers.provider.getBalance(market.target);
  const now = await time.latest();
  assert.equal(owner,seller.address);
  assert.equal(agreement.state,index<3 ? 2n : 5n);
  assert.equal(credit,index===3 ? price : 0n);
  assert.equal(balance,index===4 ? 0n : price);
  return { stage:index, title:steps[index][0], action:steps[index][1], now, expiry, first, last, owner, withdrawal,
    credit:ethers.formatEther(credit), balance:ethers.formatEther(balance), receipts };
}

const app = express();
const port = process.argv.includes("--fechas") ? 13012 : 13010;
const host = "127.0.0.1:"+port;
const html = readFileSync(new URL("./vencimiento.html",import.meta.url),"utf8");
let busy = false;
app.use((req,res,next)=>{
  res.set("Cache-Control","no-store").set("X-Frame-Options","DENY");
  if(req.headers.host!==host) return res.sendStatus(403);
  next();
});
app.get("/",(_,res)=>res.send(html));
app.get("/main.css",(_,res)=>res.sendFile("frontend/css/main.css",{root:process.cwd()}));
app.get("/estado",async (_,res)=>busy ? res.sendStatus(409) : res.json(await status(stage)));
app.post(["/paso/:index","/reloj/:index/:timestamp"],async (req,res)=>{
  if(req.headers.origin!=="http://"+host) return res.sendStatus(403);
  if(busy || req.params.index!==String(stage)) return res.sendStatus(409);
  const manual = req.params.timestamp !== undefined;
  const target = Number(req.params.timestamp);
  if(manual && (stage>2 || !/^\d+$/.test(req.params.timestamp) ||
      !Number.isSafeInteger(target) || target<first || target>last)) return res.sendStatus(400);
  busy=true;
  try {
    let next;
    if(manual) next=await setClock(target);
    else {
      await steps[stage][2]();
      next=(stage+1)%steps.length;
    }
    const result=await status(next);
    stage=next;
    res.json(result);
  } finally { busy=false; }
});
app.use((error,req,res,next)=>{
  console.error(error.message);
  res.status(500).send("No se pudo comprobar la operación local.");
});
await status(0);
app.listen(port,"127.0.0.1",error=>{
  if(error) throw error;
  console.log("Demostración Hardhat · http://"+host+" · Ctrl+C para terminar");
});
