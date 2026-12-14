import { expect } from "chai";
import { describe, it } from "mocha";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create("hardhat");
const { time, loadFixture } = networkHelpers;
const day = 86400n;
const price = ethers.parseEther("0.05");
const state = { waiting: 1n, funded: 2n, settled: 3n, cancelled: 4n, expired: 5n };
const acceptanceTypes = {
  Acceptance: [
    { name: "tokenId", type: "uint256" },
    { name: "seller", type: "address" },
    { name: "buyer", type: "address" },
    { name: "priceWei", type: "uint256" },
    { name: "requestRef", type: "bytes32" },
    { name: "listingRevision", type: "uint256" },
    { name: "nonce", type: "bytes32" },
    { name: "sigExpiry", type: "uint64" },
  ],
};
const approvalTypes = {
  PropertyApproval: [
    { name: "propertyKey", type: "bytes32" },
    { name: "versionRef", type: "bytes32" },
    { name: "recipient", type: "address" },
    { name: "validator", type: "address" },
    { name: "epoch", type: "uint64" },
    { name: "sigExpiry", type: "uint64" },
    { name: "nonce", type: "bytes32" },
  ],
};

function domain(name, address) {
  return { name, version: "1", chainId: 31337n, verifyingContract: address };
}

async function deployFixture() {
  const [initializer, admin, attestationSigner, signer, validator, issuer, seller, buyer, other] =
    await ethers.getSigners();
  const nft = await ethers.deployContract("PredioNFT", [
    admin.address, 3600, attestationSigner.address, "https://predios.example/metadata/",
  ]);
  const nftAddress = await nft.getAddress();
  const market = await ethers.deployContract("PredioMarketplace", [nftAddress, admin.address, 3600, signer.address]);
  const marketAddress = await market.getAddress();
  await nft.connect(admin).setValidator(validator.address, true);
  await nft.connect(admin).setValidator(issuer.address, true);

  // El emisor activo puede ser distinto del autor de una aprobación vigente.
  for (const id of [1, 2]) {
    const terms = {
      propertyKey: ethers.id(`property-${id}`),
      versionRef: ethers.id(`version-${id}`),
      recipient: seller.address,
      validator: validator.address,
      epoch: 1n,
      sigExpiry: BigInt(await time.latest()) + 300n,
      nonce: ethers.id(`attestation-${id}`),
    };
    const sig = await attestationSigner.signTypedData(domain("PredioNFT", nftAddress), approvalTypes, terms);
    await nft.connect(validator).approveProperty(
      terms.propertyKey, terms.versionRef, terms.recipient, terms.epoch, terms.sigExpiry, terms.nonce, sig,
    );
    await nft.connect(issuer).mintProperty(terms.propertyKey, terms.versionRef, terms.recipient);
  }
  return { initializer, admin, signer, seller, buyer, other, nft, market, marketAddress,
    domain: domain("PredioMarketplace", marketAddress) };
}

async function fixture() {
  const f = await deployFixture();
  await f.nft.connect(f.initializer).bindMarketplace(f.marketAddress);
  return f;
}

async function permit(f, changes = {}, signer = f.signer, signingDomain = f.domain) {
  const terms = {
    tokenId: 1n,
    seller: f.seller.address,
    buyer: f.buyer.address,
    priceWei: price,
    requestRef: ethers.id("request-1"),
    listingRevision: 1n,
    nonce: ethers.id("sale-permit-1"),
    sigExpiry: BigInt(await time.latest()) + 300n,
    ...changes,
  };
  return { terms, sig: await signer.signTypedData(signingDomain, acceptanceTypes, terms) };
}

async function accept(f, changes = {}) {
  const p = await permit(f, changes);
  const receipt = await (await f.market.connect(f.seller).accept(p.terms, p.sig)).wait();
  return { ...p, receipt };
}

async function acceptedFixture() {
  const f = await fixture();
  await accept(f);
  return f;
}

async function fundedFixture() {
  const f = await acceptedFixture();
  await f.market.connect(f.buyer).deposit(1, { value: price });
  return f;
}

describe("PredioMarketplace", function () {
  it("exige vinculación del NFT y un inicializador separado del gobierno", async function () {
    const f = await loadFixture(deployFixture);
    const { market, nft, admin, initializer, marketAddress } = f;
    const p = await permit(f);
    await expect(market.connect(f.seller).accept(p.terms, p.sig))
      .to.be.revertedWithCustomError(market, "MarketplaceNotBound");
    await expect(nft.connect(admin).bindMarketplace(marketAddress))
      .to.be.revertedWithCustomError(nft, "UnauthorizedInitializer");
    await expect(nft.connect(initializer).bindMarketplace(marketAddress))
      .to.emit(nft, "MarketplaceBound").withArgs(marketAddress);
    await expect(nft.connect(initializer).bindMarketplace(marketAddress))
      .to.be.revertedWithCustomError(nft, "MarketplaceAlreadyBound");
    expect(await market.nft()).to.equal(await nft.getAddress());
  });

  it("vincula cada campo del permiso y rechaza firmante, red y contrato ajenos", async function () {
    const f = await loadFixture(fixture);
    const { market, seller, other } = f;
    const p = await permit(f);
    const mutations = {
      tokenId: 2n, seller: other.address, buyer: other.address, priceWei: price + 1n,
      requestRef: ethers.id("different-request"), listingRevision: 2n,
      nonce: ethers.id("different-nonce"), sigExpiry: p.terms.sigExpiry - 1n,
    };
    for (const [field, value] of Object.entries(mutations)) {
      const caller = field === "seller" ? other : seller;
      await expect(market.connect(caller).accept({ ...p.terms, [field]: value }, p.sig))
        .to.be.revertedWithCustomError(market, "InvalidPermitSigner");
    }
    for (const signingDomain of [
      { ...f.domain, chainId: 11155111n },
      { ...f.domain, verifyingContract: await f.nft.getAddress() },
    ]) {
      const invalid = await permit(f, {}, f.signer, signingDomain);
      await expect(market.connect(seller).accept(invalid.terms, invalid.sig))
        .to.be.revertedWithCustomError(market, "InvalidPermitSigner");
    }
    const wrongSigner = await permit(f, {}, other);
    await expect(market.connect(seller).accept(wrongSigner.terms, wrongSigner.sig))
      .to.be.revertedWithCustomError(market, "InvalidPermitSigner");
    await expect(market.connect(seller).accept(p.terms, "0x"))
      .to.be.revertedWithCustomError(market, "ECDSAInvalidSignatureLength");
    expect(await market.consumedAcceptance(p.terms.nonce)).to.equal(false);
  });

  it("rechaza vendedor no titular, remitente ajeno y condiciones inválidas", async function () {
    const f = await loadFixture(fixture);
    const { market, seller, admin, other } = f;
    const p = await permit(f);
    await expect(market.connect(admin).accept(p.terms, p.sig)).to.be.revertedWithCustomError(market, "SellerOnly");
    const wrongOwner = await permit(f, { seller: other.address });
    await expect(market.connect(other).accept(wrongOwner.terms, wrongOwner.sig))
      .to.be.revertedWithCustomError(market, "SellerNotOwner");
    for (const change of [
      { buyer: seller.address }, { buyer: ethers.ZeroAddress }, { priceWei: 0 },
      { requestRef: ethers.ZeroHash }, { nonce: ethers.ZeroHash },
    ]) {
      const invalid = await permit(f, change);
      await expect(market.connect(seller).accept(invalid.terms, invalid.sig))
        .to.be.revertedWithCustomError(market, "InvalidTerms");
    }
  });

  it("acepta con 300 segundos restantes y rechaza con 301 o justo al vencimiento", async function () {
    const f = await loadFixture(fixture);
    const { market, seller } = f;
    const expiry = BigInt(await time.latest()) + 310n;
    const p = await permit(f, { sigExpiry: expiry });
    await time.setNextBlockTimestamp(expiry - 301n);
    await expect(market.connect(seller).accept(p.terms, p.sig)).to.be.revertedWithCustomError(market, "PermitWindowTooLong");
    await time.setNextBlockTimestamp(expiry - 300n);
    await expect(market.connect(seller).accept(p.terms, p.sig)).to.emit(market, "AgreementAccepted");
    const second = await permit(f, { tokenId: 2n, nonce: ethers.id("second"), sigExpiry: expiry });
    await time.setNextBlockTimestamp(expiry);
    await expect(market.connect(seller).accept(second.terms, second.sig)).to.be.revertedWithCustomError(market, "PermitExpired");
  });

  it("acepta hasta un segundo antes del límite, reserva un NFT y consume el nonce aun tras cancelar", async function () {
    const f = await loadFixture(fixture);
    const { market, seller, other } = f;
    const p = await permit(f);
    const competing = await permit(f, { buyer: other.address, nonce: ethers.id("competing") });
    await time.setNextBlockTimestamp(p.terms.sigExpiry - 1n);
    await expect(market.connect(seller).accept(p.terms, p.sig))
      .to.emit(market, "AgreementAccepted")
      .withArgs(1n, 1n, p.terms.requestRef, seller.address, f.buyer.address, price,
        p.terms.sigExpiry - 1n + day, 1n, p.terms.nonce);
    const fresh = await permit(f, { ...competing.terms, sigExpiry: p.terms.sigExpiry + 60n });
    await expect(market.connect(seller).accept(fresh.terms, fresh.sig)).to.be.revertedWithCustomError(market, "TokenReserved");
    expect(await market.consumedAcceptance(fresh.terms.nonce)).to.equal(false);
    expect(await market.activeByToken(1)).to.equal(1n);
    await market.connect(seller).cancel(1);
    const replay = await permit(f, { nonce: p.terms.nonce });
    await expect(market.connect(seller).accept(replay.terms, replay.sig)).to.be.revertedWithCustomError(market, "PermitConsumed");
    await expect(market.connect(seller).accept(fresh.terms, fresh.sig)).to.emit(market, "AgreementAccepted");
    expect(await market.activeByToken(1)).to.equal(2n);
  });

  it("mantiene uno de dos intentos concurrentes y bloquea la repetición exacta del permiso", async function () {
    const f = await loadFixture(fixture);
    const a = await permit(f);
    const b = await permit(f, { buyer: f.other.address, nonce: ethers.id("concurrent") });
    const { market, seller } = f;
    const attempts = await Promise.allSettled([a, b].map(async ({ terms, sig }) =>
      (await market.connect(seller).accept(terms, sig)).wait()));
    expect(attempts.filter(({ status }) => status === "fulfilled")).to.have.length(1);
    const rejected = attempts.findIndex(({ status }) => status === "rejected");
    expect(String(attempts[rejected].reason)).to.include("TokenReserved");
    const winner = [a, b][1 - rejected];
    await market.connect(seller).cancel(1);
    await expect(market.connect(seller).accept(winner.terms, winner.sig))
      .to.be.revertedWithCustomError(market, "PermitConsumed");
  });

  it("aplica cambios de plazo solo a acuerdos nuevos y dentro del rango de gobierno", async function () {
    const f = await loadFixture(fixture);
    const { market, admin, other } = f;
    const { receipt } = await accept(f);
    const block = await ethers.provider.getBlock(receipt.blockNumber);
    const original = BigInt(block.timestamp) + day;
    expect((await market.getAgreement(1)).expiresAt).to.equal(original);
    await expect(market.connect(other).setDuration(3600)).to.be.revertedWithCustomError(market, "AccessControlUnauthorizedAccount");
    for (const duration of [3599, 604801]) {
      await expect(market.connect(admin).setDuration(duration)).to.be.revertedWithCustomError(market, "InvalidDuration");
    }
    await expect(market.connect(admin).setDuration(604800)).to.emit(market, "DurationChanged").withArgs(day, 604800);
    await expect(market.connect(admin).setDuration(3600)).to.emit(market, "DurationChanged").withArgs(604800, 3600);
    const second = await accept(f, { tokenId: 2n, requestRef: ethers.id("req-2"), nonce: ethers.id("nonce-2") });
    const secondBlock = await ethers.provider.getBlock(second.receipt.blockNumber);
    expect((await market.getAgreement(2)).expiresAt).to.equal(BigInt(secondBlock.timestamp) + 3600n);
    expect((await market.getAgreement(1)).expiresAt).to.equal(original);
  });

  it("acepta un solo depósito exacto del comprador y solo lo permite antes del límite", async function () {
    const { market, buyer, seller, marketAddress } = await loadFixture(acceptedFixture);
    await expect(market.connect(seller).deposit(1, { value: price })).to.be.revertedWithCustomError(market, "BuyerOnly");
    for (const value of [0n, price - 1n, price + 1n]) {
      await expect(market.connect(buyer).deposit(1, { value })).to.be.revertedWithCustomError(market, "InvalidDeposit");
    }
    await time.setNextBlockTimestamp((await market.getAgreement(1)).expiresAt - 1n);
    await expect(market.connect(buyer).deposit(1, { value: price }))
      .to.emit(market, "DepositReceived").withArgs(1n, buyer.address, price);
    await expect(market.connect(buyer).deposit(1, { value: price })).to.be.revertedWithCustomError(market, "InvalidState");
    expect(await ethers.provider.getBalance(marketAddress)).to.equal(price);
  });

  it("bloquea depósito y cancelación exactamente al límite y cierra sin crédito", async function () {
    const { market, buyer, seller, other } = await loadFixture(acceptedFixture);
    const expiry = (await market.getAgreement(1)).expiresAt;
    await time.setNextBlockTimestamp(expiry);
    await expect(market.connect(buyer).deposit(1, { value: price })).to.be.revertedWithCustomError(market, "DeadlineReached");
    await expect(market.connect(seller).cancel(1)).to.be.revertedWithCustomError(market, "DeadlineReached");
    await expect(market.connect(other).expire(1)).to.emit(market, "AgreementExpired").withArgs(1n, 1n);
    expect(await market.claimableWei(buyer.address)).to.equal(0n);
    expect(await market.activeByToken(1)).to.equal(0n);
  });

  it("liquida atómicamente hasta el último segundo y solo el vendedor retira el precio", async function () {
    const { market, nft, seller, buyer, admin, marketAddress } = await loadFixture(fundedFixture);
    await expect(market.connect(admin).settle(1)).to.be.revertedWithCustomError(market, "PartyOnly");
    await expect(nft.connect(admin).marketTransfer(seller.address, admin.address, 1))
      .to.be.revertedWithCustomError(nft, "MarketplaceOnly");
    await expect(nft.connect(seller).transferFrom(seller.address, buyer.address, 1))
      .to.be.revertedWithCustomError(nft, "TransferRestricted");
    await time.setNextBlockTimestamp((await market.getAgreement(1)).expiresAt - 1n);
    await expect(market.connect(buyer).settle(1))
      .to.emit(nft, "Transfer").withArgs(seller.address, buyer.address, 1n)
      .and.to.emit(market, "CreditAccrued").withArgs(1n, seller.address, price)
      .and.to.emit(market, "AgreementSettled").withArgs(1n, 1n);
    expect(await nft.ownerOf(1)).to.equal(buyer.address);
    expect(await market.activeByToken(1)).to.equal(0n);
    expect((await market.getAgreement(1)).state).to.equal(state.settled);
    await expect(market.connect(seller).settle(1)).to.be.revertedWithCustomError(market, "InvalidState");
    await expect(market.connect(admin).withdraw(price)).to.be.revertedWithCustomError(market, "InvalidWithdrawal");
    await expect(market.connect(seller).withdraw(price)).to.changeEtherBalances(ethers, [marketAddress, seller], [-price, price]);
    await expect(market.connect(seller).withdraw(price)).to.be.revertedWithCustomError(market, "InvalidWithdrawal");
  });

  it("cancela únicamente por una parte, sin depósito y durante la vigencia", async function () {
    const { market, buyer, other } = await loadFixture(acceptedFixture);
    await expect(market.connect(other).cancel(1)).to.be.revertedWithCustomError(market, "PartyOnly");
    await expect(market.connect(buyer).cancel(1)).to.emit(market, "AgreementCancelled").withArgs(1n, 1n);
    await expect(market.connect(buyer).cancel(1)).to.be.revertedWithCustomError(market, "InvalidState");
    expect((await market.getAgreement(1)).state).to.equal(state.cancelled);
    expect(await market.activeByToken(1)).to.equal(0n);
    expect(await market.claimableWei(buyer.address)).to.equal(0n);
  });

  it("impide liquidar al vencer y devuelve íntegramente una sola vez", async function () {
    const { market, nft, seller, buyer, other, marketAddress } = await loadFixture(fundedFixture);
    const expiry = (await market.getAgreement(1)).expiresAt;
    await expect(market.connect(buyer).cancel(1)).to.be.revertedWithCustomError(market, "InvalidState");
    await time.setNextBlockTimestamp(expiry - 1n);
    await expect(market.connect(other).expire(1)).to.be.revertedWithCustomError(market, "DeadlinePending");
    await time.setNextBlockTimestamp(expiry);
    await expect(market.connect(seller).settle(1)).to.be.revertedWithCustomError(market, "DeadlineReached");
    const attempts = await Promise.allSettled([buyer, other].map(async (actor) =>
      (await market.connect(actor).expire(1)).wait()));
    expect(attempts.filter(({ status }) => status === "fulfilled")).to.have.length(1);
    expect(String(attempts.find(({ status }) => status === "rejected").reason)).to.include("InvalidState");
    expect(await nft.ownerOf(1)).to.equal(seller.address);
    expect((await market.getAgreement(1)).state).to.equal(state.expired);
    expect(await market.claimableWei(buyer.address)).to.equal(price);
    await expect(market.connect(buyer).withdraw(price)).to.changeEtherBalances(ethers, [marketAddress, buyer], [-price, price]);
    await expect(market.connect(buyer).withdraw(price)).to.be.revertedWithCustomError(market, "InvalidWithdrawal");
    await expect(market.connect(other).expire(1)).to.be.revertedWithCustomError(market, "InvalidState");
  });

  it("cierra con depósito en el instante exacto del vencimiento", async function () {
    const { market, buyer, other } = await loadFixture(fundedFixture);
    await time.setNextBlockTimestamp((await market.getAgreement(1)).expiresAt);
    await expect(market.connect(other).expire(1))
      .to.emit(market, "AgreementExpired").withArgs(1n, 1n)
      .and.to.emit(market, "CreditAccrued").withArgs(1n, buyer.address, price);
  });

  it("restaura la custodia si el comprador rechaza el NFT y protege callbacks de NFT y ETH", async function () {
    const f = await loadFixture(fixture);
    const { market, nft, seller, marketAddress } = f;
    const receiver = await ethers.deployContract("SaleReceiver", [marketAddress]);
    const receiverAddress = await receiver.getAddress();
    const blocked = ethers.id("ReentrancyGuardReentrantCall()").slice(0, 10);
    await accept(f, { buyer: receiverAddress });
    await receiver.deposit(1, { value: price });
    await receiver.configure(true, false, false);
    await expect(market.connect(seller).settle(1)).to.be.revertedWith("NFT rejected");
    expect(await nft.ownerOf(1)).to.equal(seller.address);
    expect(await market.activeByToken(1)).to.equal(1n);
    expect(await market.claimableWei(seller.address)).to.equal(0n);
    expect((await market.getAgreement(1)).state).to.equal(state.funded);
    expect(await ethers.provider.getBalance(marketAddress)).to.equal(price);
    await receiver.configure(false, false, true);
    await market.connect(seller).settle(1);
    expect(await receiver.callbackError()).to.equal(blocked);
    expect(await nft.ownerOf(1)).to.equal(receiverAddress);

    await accept(f, { tokenId: 2n, buyer: receiverAddress, nonce: ethers.id("refund-2") });
    await receiver.deposit(2, { value: price });
    await time.setNextBlockTimestamp((await market.getAgreement(2)).expiresAt);
    await market.expire(2);
    await receiver.configure(false, true, false);
    await expect(receiver.withdraw(price)).to.be.revertedWithCustomError(market, "ETHTransferFailed");
    expect(await market.claimableWei(receiverAddress)).to.equal(price);
    expect(await ethers.provider.getBalance(marketAddress)).to.equal(2n * price);
    await receiver.configure(false, false, true);
    await expect(receiver.withdraw(price)).to.emit(market, "CreditWithdrawn").withArgs(receiverAddress, price);
    expect(await receiver.callbackError()).to.equal(blocked);
    expect(await market.claimableWei(receiverAddress)).to.equal(0n);
    expect(await market.claimableWei(seller.address)).to.equal(price);
    expect(await ethers.provider.getBalance(marketAddress)).to.equal(price);
  });

  it("conserva depósitos y créditos de acuerdos independientes y excluye ETH excedente", async function () {
    const f = await loadFixture(fundedFixture);
    const { market, seller, buyer, other, admin, marketAddress } = f;
    await accept(f, { tokenId: 2n, buyer: other.address, nonce: ethers.id("independent") });
    await market.connect(other).deposit(2, { value: price });
    await expect(buyer.sendTransaction({ to: marketAddress, value: 1n })).to.be.revert(ethers);
    await networkHelpers.setBalance(marketAddress, 2n * price + 1n);
    expect(await ethers.provider.getBalance(marketAddress)).to.equal(2n * price + 1n);
    await market.connect(seller).settle(1);
    const part = price / 2n;
    await market.connect(seller).withdraw(part);
    expect(await market.claimableWei(seller.address)).to.equal(price - part);
    expect(await ethers.provider.getBalance(marketAddress)).to.equal(2n * price - part + 1n);
    await time.setNextBlockTimestamp((await market.getAgreement(2)).expiresAt);
    await market.expire(2);
    await market.connect(other).withdraw(price);
    await market.connect(seller).withdraw(price - part);
    expect(await ethers.provider.getBalance(marketAddress)).to.equal(1n);
    await expect(market.connect(admin).withdraw(1n)).to.be.revertedWithCustomError(market, "InvalidWithdrawal");
  });

  it("mide el gas de cotizaciones y recibos en el primer acuerdo y al reutilizar el token", async function () {
    const f = await loadFixture(fixture);
    const { market, seller, buyer } = f;
    const p = await permit(f);
    const estimate = await market.connect(seller).accept.estimateGas(p.terms, p.sig);
    const first = await (await market.connect(seller).accept(p.terms, p.sig)).wait();
    const cancel = await (await market.connect(seller).cancel(1)).wait();
    const secondPermit = await permit(f, { nonce: ethers.id("gas-reuse") });
    const reuseEstimate = await market.connect(seller).accept.estimateGas(secondPermit.terms, secondPermit.sig);
    const reuse = await (await market.connect(seller).accept(secondPermit.terms, secondPermit.sig)).wait();
    const deposit = await (await market.connect(buyer).deposit(2, { value: price })).wait();
    const settle = await (await market.connect(seller).settle(2)).wait();
    const withdraw = await (await market.connect(seller).withdraw(price)).wait();
    expect(estimate).to.be.at.least(first.gasUsed);
    expect(reuseEstimate).to.be.at.least(reuse.gasUsed);
    console.log(`      Gas estimado/usado accept inicial ${estimate}/${first.gasUsed}, reutilizado ${reuseEstimate}/${reuse.gasUsed}`);
    console.log(`      Gas usado cancel ${cancel.gasUsed}, deposit ${deposit.gasUsed}, settle ${settle.gasUsed}, withdraw ${withdraw.gasUsed}`);
  });
});
