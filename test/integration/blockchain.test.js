import { expect } from "chai";
import { describe, it } from "mocha";
import { network } from "hardhat";
import { deployLocal } from "../../scripts/deployment-checks.js";

const connection = await network.create("hardhat");
const { ethers, networkHelpers } = connection;
const { time, loadFixture } = networkHelpers;
const price = ethers.parseEther("0.075");

const approvalType = {
  PropertyApproval: [
    { name: "propertyKey", type: "bytes32" }, { name: "versionRef", type: "bytes32" },
    { name: "recipient", type: "address" }, { name: "validator", type: "address" },
    { name: "epoch", type: "uint64" }, { name: "sigExpiry", type: "uint64" },
    { name: "nonce", type: "bytes32" },
  ],
};
const acceptanceType = {
  Acceptance: [
    { name: "tokenId", type: "uint256" }, { name: "seller", type: "address" },
    { name: "buyer", type: "address" }, { name: "priceWei", type: "uint256" },
    { name: "requestRef", type: "bytes32" }, { name: "listingRevision", type: "uint256" },
    { name: "nonce", type: "bytes32" }, { name: "sigExpiry", type: "uint64" },
  ],
};

async function fixture() {
  const deployed = await deployLocal(connection);
  const [initializer, admin, attestation, permit, validator, seller, buyer, observer] = await ethers.getSigners();
  await deployed.nft.connect(admin).setValidator(validator.address, true);
  return { ...deployed, initializer, admin, attestation, permit, validator, seller, buyer, observer };
}

function domain(name, address) {
  return { name, version: "1", chainId: 31337n, verifyingContract: address };
}

async function measure(actor, method, ...args) {
  const estimate = await actor[method].estimateGas(...args);
  const receipt = await (await actor[method](...args)).wait();
  expect(receipt.status).to.equal(1);
  return { estimate, receipt, gas: receipt.gasUsed };
}

function events(receipt, contract, name) {
  return receipt.logs
    .filter(({ address }) => address === contract.target)
    .map((log) => contract.interface.parseLog(log))
    .filter((event) => event?.name === name);
}

async function mint(f, id) {
  const terms = {
    propertyKey: ethers.id(`fictitious-property-${id}`), versionRef: ethers.id(`version-${id}`),
    recipient: f.seller.address, validator: f.validator.address, epoch: 1n,
    sigExpiry: BigInt(await time.latest()) + 300n, nonce: ethers.id(`approval-${id}`),
  };
  const signature = await f.attestation.signTypedData(domain("PredioNFT", f.nft.target), approvalType, terms);
  const validator = f.nft.connect(f.validator);
  const approval = await measure(validator, "approveProperty", terms.propertyKey, terms.versionRef,
    terms.recipient, terms.epoch, terms.sigExpiry, terms.nonce, signature);
  const mint = await measure(validator, "mintProperty", terms.propertyKey, terms.versionRef, terms.recipient);
  expect(events(approval.receipt, f.nft, "PropertyApproved")[0].args.propertyKey).to.equal(terms.propertyKey);
  expect(events(mint.receipt, f.nft, "PropertyMinted")[0].args.tokenId).to.equal(BigInt(id));
  expect(await f.nft.ownerOf(id)).to.equal(f.seller.address);
  expect(await f.nft.tokenURI(id)).to.equal(f.deployment.settings.metadataBaseURI + id);
  return { approval, mint };
}

async function accept(f, tokenId, revision, buyer) {
  const terms = {
    tokenId, seller: f.seller.address, buyer, priceWei: price,
    requestRef: ethers.id(`request-${tokenId}-${revision}`), listingRevision: revision,
    nonce: ethers.id(`acceptance-${tokenId}-${revision}`), sigExpiry: BigInt(await time.latest()) + 300n,
  };
  const signature = await f.permit.signTypedData(domain("PredioMarketplace", f.market.target), acceptanceType, terms);
  const result = await measure(f.market.connect(f.seller), "accept", terms, signature);
  const accepted = events(result.receipt, f.market, "AgreementAccepted")[0].args;
  expect(accepted.requestRef).to.equal(terms.requestRef);
  expect(accepted.buyer).to.equal(buyer);
  expect(accepted.priceWei).to.equal(price);
  expect(accepted.expiresAt).to.equal(BigInt((await result.receipt.getBlock()).timestamp) + 86400n);
  return { ...result, id: accepted.agreementId, expiry: accepted.expiresAt };
}

async function checkWithdrawal(f, actor) {
  const before = await ethers.provider.getBalance(actor.address);
  const result = await measure(f.market.connect(actor), "withdraw", price);
  expect(await ethers.provider.getBalance(actor.address) - before + result.receipt.fee).to.equal(price);
  const event = events(result.receipt, f.market, "CreditWithdrawn")[0].args;
  expect(event.beneficiary).to.equal(actor.address);
  expect(event.amountWei).to.equal(price);
  expect(await f.market.claimableWei(actor.address)).to.equal(0n);
  return result;
}

function report(rows) {
  for (const [label, { gas, estimate }] of Object.entries(rows)) {
    console.log(`      GAS ${label} estimado=${estimate} usado=${gas}`);
  }
}

describe("Integración blockchain local", function () {
  it("verifica runtime, roles y enlace irreversible de los contratos desplegados", async function () {
    const f = await loadFixture(fixture);
    expect(await f.market.nft()).to.equal(f.nft.target);
    expect(await f.nft.marketplace()).to.equal(f.market.target);
    await expect(f.nft.connect(f.initializer).bindMarketplace(f.market.target))
      .to.be.revertedWithCustomError(f.nft, "MarketplaceAlreadyBound");
    await expect(f.nft.connect(f.admin).marketTransfer(f.seller.address, f.buyer.address, 1))
      .to.be.revertedWithCustomError(f.nft, "MarketplaceOnly");
  });

  it("devuelve el depósito del acuerdo 2 sin transferir el NFT 2", async function () {
    const f = await loadFixture(fixture);
    await mint(f, 1);
    await mint(f, 2);
    await accept(f, 1, 1, f.buyer.address);
    const sale = await accept(f, 2, 1, f.buyer.address);
    expect(sale.id).to.equal(2n);
    const buyer = f.market.connect(f.buyer);
    await expect(buyer.deposit(2, { value: price })).to.emit(f.market, "DepositReceived").withArgs(2n, f.buyer.address, price);
    await expect(buyer.expire(2)).to.be.revertedWithCustomError(f.market, "DeadlinePending");
    await time.increaseTo(sale.expiry);
    await expect(buyer.expire(2)).to.emit(f.market, "AgreementExpired").withArgs(2n, 2n)
      .and.to.emit(f.market, "CreditAccrued").withArgs(2n, f.buyer.address, price);
    expect(await f.market.claimableWei(f.buyer.address)).to.equal(price);
    await checkWithdrawal(f, f.buyer);
    expect(await f.nft.ownerOf(2)).to.equal(f.seller.address);
    expect(await ethers.provider.getBalance(f.market.target)).to.equal(0n);
  });

  it("emite, vende y devuelve depósitos con recibos conciliables y mide el primer uso y la repetición", async function () {
    const f = await loadFixture(fixture);
    for (const id of [1, 2]) {
      const issuance = await mint(f, id * 2 - 1);
      // En la primera propiedad se vuelve a aceptar el mismo NFT después de cancelar.
      const initial = await accept(f, id * 2 - 1, 1, f.buyer.address);
      if (id === 1) {
        const trace = await ethers.provider.send("debug_traceTransaction", [
          initial.receipt.hash, { disableMemory: true, disableStack: true, disableStorage: true },
        ]);
        const stores = trace.structLogs.filter(({ op }) => op === "SSTORE");
        const gas = stores.reduce((total, step) => total + Number(step.gasCost), 0);
        expect(stores.length).to.be.greaterThan(0);
        console.log(`      TRACE accept SSTORE operaciones=${stores.length} costo bruto=${gas} gas`);
      }
      const cancellation = await measure(f.market.connect(f.seller), "cancel", initial.id);
      const sale = await accept(f, id * 2 - 1, 2, f.buyer.address);
      const depositSale = await measure(f.market.connect(f.buyer), "deposit", sale.id, { value: price });
      const settlement = await measure(f.market.connect(f.seller), "settle", sale.id);
      expect(events(settlement.receipt, f.nft, "Transfer")[0].args.to).to.equal(f.buyer.address);
      expect(events(settlement.receipt, f.market, "AgreementSettled")[0].args.agreementId).to.equal(sale.id);
      const sellerCredit = events(settlement.receipt, f.market, "CreditAccrued")[0].args;
      expect(sellerCredit.beneficiary).to.equal(f.seller.address);
      expect(sellerCredit.amountWei).to.equal(price);
      expect(await f.nft.ownerOf(id * 2 - 1)).to.equal(f.buyer.address);
      expect(await ethers.provider.getBalance(f.market.target)).to.equal(price);
      const sellerWithdrawal = await checkWithdrawal(f, f.seller);

      const property = id * 2;
      await mint(f, property);
      const refund = await accept(f, property, 1, f.buyer.address);
      const depositRefund = await measure(f.market.connect(f.buyer), "deposit", refund.id, { value: price });
      await time.increaseTo(refund.expiry);
      const expiration = await measure(f.market.connect(f.observer), "expire", refund.id);
      expect(events(expiration.receipt, f.market, "AgreementExpired")[0].args.agreementId).to.equal(refund.id);
      const buyerCredit = events(expiration.receipt, f.market, "CreditAccrued")[0].args;
      expect(buyerCredit.beneficiary).to.equal(f.buyer.address);
      expect(buyerCredit.amountWei).to.equal(price);
      expect(await f.nft.ownerOf(property)).to.equal(f.seller.address);
      expect(await ethers.provider.getBalance(f.market.target)).to.equal(price);
      const buyerWithdrawal = await checkWithdrawal(f, f.buyer);
      expect(await ethers.provider.getBalance(f.market.target)).to.equal(0n);
      report(Object.fromEntries(Object.entries({
        ...issuance, initial, cancellation, sale, depositSale, settlement, sellerWithdrawal,
        depositRefund, expiration, buyerWithdrawal,
      }).map(([key, value]) => [`${key}[${id}]`, value])));
    }
  });

  it("preserva titular, custodia y reserva ante un receptor que rechaza y devuelve al vencer", async function () {
    const f = await loadFixture(fixture);
    await mint(f, 1);
    const receiver = await ethers.deployContract("SaleReceiver", [f.market.target]);
    await receiver.configure(true, false, false);
    const sale = await accept(f, 1, 1, receiver.target);
    await receiver.deposit(sale.id, { value: price });
    await expect(f.market.connect(f.seller).settle(sale.id)).to.be.revertedWith("NFT rejected");
    expect(await f.nft.ownerOf(1)).to.equal(f.seller.address);
    expect(await f.market.activeByToken(1)).to.equal(sale.id);
    expect(await f.market.claimableWei(f.seller.address)).to.equal(0n);
    expect(await ethers.provider.getBalance(f.market.target)).to.equal(price);
    await time.setNextBlockTimestamp(sale.expiry);
    await f.market.connect(f.observer).expire(sale.id);
    expect(await f.market.claimableWei(receiver.target)).to.equal(price);
    await receiver.withdraw(price);
    expect(await ethers.provider.getBalance(f.market.target)).to.equal(0n);
  });
});
