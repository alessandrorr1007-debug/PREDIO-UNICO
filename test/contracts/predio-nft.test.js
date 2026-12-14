import { expect } from "chai";
import { describe, it } from "mocha";
import { network } from "hardhat";

const METADATA_BASE = "https://predios.example/metadata/";
const APPROVAL_TYPES = {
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

const { ethers, networkHelpers } = await network.create("hardhat");

async function deployFixture() {
  const [initializer, admin, signer, validator, secondValidator, owner, buyer, outsider] =
    await ethers.getSigners();
  const nft = await ethers.deployContract("PredioNFT", [admin.address, 3600, signer.address, METADATA_BASE]);
  const nftAddress = await nft.getAddress();
  const market = await ethers.deployContract("PredioNFTMarketplaceMock", [nftAddress]);
  const marketAddress = await market.getAddress();
  const domain = { name: "PredioNFT", version: "1", chainId: 31337n, verifyingContract: nftAddress };
  return { initializer, admin, signer, validator, secondValidator, owner, buyer, outsider,
    nft, market, marketAddress, domain };
}

async function validatorFixture() {
  const fixture = await deployFixture();
  await fixture.nft.connect(fixture.admin).setValidator(fixture.validator.address, true);
  return fixture;
}

async function buildApproval(f, changes = {}) {
  return {
    propertyKey: ethers.id("predio-academico-A"),
    versionRef: ethers.id("expediente-A-v1"),
    recipient: f.owner.address,
    validator: f.validator.address,
    epoch: 1n,
    sigExpiry: BigInt(await networkHelpers.time.latest()) + 300n,
    nonce: ethers.id("constancia-1"),
    ...changes,
  };
}

function signApproval(f, approval, signer = f.signer, domain = f.domain) {
  return signer.signTypedData(domain, APPROVAL_TYPES, approval);
}

function submitApproval(f, approval, signature, caller = f.validator) {
  const { propertyKey, versionRef, recipient, epoch, sigExpiry, nonce } = approval;
  return f.nft.connect(caller).approveProperty(propertyKey, versionRef, recipient, epoch, sigExpiry, nonce, signature);
}

async function approvedFixture() {
  const f = await validatorFixture();
  const approval = await buildApproval(f);
  const signature = await signApproval(f, approval);
  await submitApproval(f, approval, signature);
  return { ...f, approval, signature };
}

function mint(f, approval = f.approval, caller = f.validator) {
  return f.nft.connect(caller).mintProperty(approval.propertyKey, approval.versionRef, approval.recipient);
}

async function mintedFixture() {
  const f = await approvedFixture();
  await mint(f);
  return f;
}

describe("PredioNFT", function () {
  describe("despliegue y gobierno", function () {
    it("expone ERC-721, metadatos, administración y el estado inicial", async function () {
      const f = await networkHelpers.loadFixture(deployFixture);
      expect(await f.nft.name()).to.equal("PredioUnico");
      expect(await f.nft.symbol()).to.equal("PREDIO");
      expect(await f.nft.defaultAdmin()).to.equal(f.admin.address);
      expect(await f.nft.attestationSigner()).to.equal(f.signer.address);
      expect(await f.nft.nextTokenId()).to.equal(1n);
      expect(await f.nft.marketplace()).to.equal(ethers.ZeroAddress);
      for (const interfaceId of ["0x01ffc9a7", "0x80ac58cd", "0x5b5e139f", "0x7965db0b"]) {
        expect(await f.nft.supportsInterface(interfaceId)).to.equal(true);
      }
      expect(await f.nft.supportsInterface("0xffffffff")).to.equal(false);
      expect((await f.nft.getApproval(ethers.id("desconocido"))).state).to.equal(0n);
    });

    it("rechaza una autoridad de constancias inválida y un prefijo incompleto", async function () {
      const f = await networkHelpers.loadFixture(deployFixture);
      const deploy = (signer, baseURI) => ethers.deployContract("PredioNFT", [f.admin.address, 3600, signer, baseURI]);
      await expect(deploy(ethers.ZeroAddress, METADATA_BASE)).to.be.revertedWithCustomError(f.nft, "InvalidConfiguration");
      await expect(deploy(f.admin.address, METADATA_BASE)).to.be.revertedWithCustomError(f.nft, "InvalidConfiguration");
      await expect(ethers.deployContract("PredioNFT", [f.initializer.address, 3600, f.signer.address, METADATA_BASE]))
        .to.be.revertedWithCustomError(f.nft, "InvalidConfiguration");
      await expect(deploy(f.signer.address, "https://predios.example/metadata"))
        .to.be.revertedWithCustomError(f.nft, "InvalidConfiguration");
    });

    it("incrementa la generación solo en cambios efectivos de autorización", async function () {
      const f = await networkHelpers.loadFixture(deployFixture);
      const { nft, admin, validator } = f;
      expect(await nft.validatorStatus(validator.address)).to.deep.equal([false, 0n]);
      await expect(nft.connect(admin).setValidator(validator.address, true))
        .to.emit(nft, "ValidatorChanged").withArgs(validator.address, true, 1n);
      await expect(nft.connect(admin).setValidator(validator.address, true)).not.to.emit(nft, "ValidatorChanged");
      await expect(nft.connect(admin).setValidator(validator.address, false))
        .to.emit(nft, "ValidatorChanged").withArgs(validator.address, false, 2n);
      await expect(nft.connect(admin).setValidator(validator.address, true))
        .to.emit(nft, "ValidatorChanged").withArgs(validator.address, true, 3n);
      expect(await nft.validatorStatus(validator.address)).to.deep.equal([true, 3n]);
    });

    it("limita la gestión de validadores y mantiene separada la autoridad de constancias", async function () {
      const f = await networkHelpers.loadFixture(deployFixture);
      await expect(f.nft.connect(f.outsider).setValidator(f.validator.address, true))
        .to.be.revertedWithCustomError(f.nft, "AccessControlUnauthorizedAccount");
      await expect(f.nft.connect(f.admin).setValidator(f.signer.address, true))
        .to.be.revertedWithCustomError(f.nft, "InvalidValidator");
      await expect(f.nft.connect(f.admin).setValidator(ethers.ZeroAddress, true))
        .to.be.revertedWithCustomError(f.nft, "InvalidValidator");
    });

    it("exige un contrato que apunte al NFT y permite enlazarlo una sola vez", async function () {
      const f = await networkHelpers.loadFixture(deployFixture);
      const wrongMarket = await ethers.deployContract("PredioNFTMarketplaceMock", [f.owner.address]);
      await expect(f.nft.connect(f.admin).bindMarketplace(f.marketAddress))
        .to.be.revertedWithCustomError(f.nft, "UnauthorizedInitializer");
      for (const target of [ethers.ZeroAddress, f.buyer.address, f.domain.verifyingContract, await wrongMarket.getAddress()]) {
        await expect(f.nft.bindMarketplace(target)).to.be.revertedWithCustomError(f.nft, "InvalidMarketplace");
      }
      await expect(f.nft.bindMarketplace(f.marketAddress)).to.emit(f.nft, "MarketplaceBound").withArgs(f.marketAddress);
      expect(await f.nft.marketplace()).to.equal(f.marketAddress);
      await expect(f.nft.bindMarketplace(f.marketAddress)).to.be.revertedWithCustomError(f.nft, "MarketplaceAlreadyBound");
    });

    it("mantiene la separación del enlace inicial durante una sucesión administrativa", async function () {
      const f = await networkHelpers.loadFixture(deployFixture);
      await f.nft.connect(f.admin).beginDefaultAdminTransfer(f.initializer.address);
      await networkHelpers.time.increase(3601);
      await f.nft.acceptDefaultAdminTransfer();
      await expect(f.nft.bindMarketplace(f.marketAddress)).to.be.revertedWithCustomError(f.nft, "UnauthorizedInitializer");
      expect(await f.nft.marketplace()).to.equal(ethers.ZeroAddress);
    });
  });

  describe("aprobaciones y emisión", function () {
    it("registra la versión, el destinatario, la generación y el evento de aprobación", async function () {
      const f = await networkHelpers.loadFixture(validatorFixture);
      const a = await buildApproval(f);
      await expect(submitApproval(f, a, await signApproval(f, a)))
        .to.emit(f.nft, "PropertyApproved").withArgs(a.propertyKey, a.versionRef, a.recipient, a.validator, a.epoch);
      expect(await f.nft.getApproval(a.propertyKey)).to.deep.equal([a.versionRef, a.recipient, a.validator, a.epoch, 1n]);
      expect(await f.nft.usedAttestations(a.nonce)).to.equal(true);
    });

    it("rechaza constancias de remitentes no autorizados y emisiones sin aprobación", async function () {
      const f = await networkHelpers.loadFixture(validatorFixture);
      const a = await buildApproval(f);
      await expect(submitApproval(f, a, await signApproval(f, a), f.outsider))
        .to.be.revertedWithCustomError(f.nft, "UnauthorizedValidator");
      await expect(mint(f, a, f.admin)).to.be.revertedWithCustomError(f.nft, "UnauthorizedValidator");
      await expect(mint(f, a)).to.be.revertedWithCustomError(f.nft, "ApprovalNotCurrent");
    });

    it("rechaza referencias cero, una constancia alterada y otro firmante", async function () {
      const f = await networkHelpers.loadFixture(validatorFixture);
      const a = await buildApproval(f);
      const signature = await signApproval(f, a);
      for (const key of ["propertyKey", "versionRef", "nonce"]) {
        await expect(submitApproval(f, { ...a, [key]: ethers.ZeroHash }, signature))
          .to.be.revertedWithCustomError(f.nft, "InvalidApprovalData");
      }
      await expect(submitApproval(f, { ...a, recipient: f.buyer.address }, signature))
        .to.be.revertedWithCustomError(f.nft, "InvalidAttestationSigner");
      await expect(submitApproval(f, a, await signApproval(f, a, f.outsider)))
        .to.be.revertedWithCustomError(f.nft, "InvalidAttestationSigner");
      expect(await f.nft.usedAttestations(a.nonce)).to.equal(false);
    });

    it("vincula la firma al validador, la cadena y el contrato", async function () {
      const f = await networkHelpers.loadFixture(validatorFixture);
      const a = await buildApproval(f);
      await f.nft.connect(f.admin).setValidator(f.secondValidator.address, true);
      await expect(submitApproval(f, a, await signApproval(f, a), f.secondValidator))
        .to.be.revertedWithCustomError(f.nft, "InvalidAttestationSigner");
      for (const domain of [{ ...f.domain, chainId: 1n }, { ...f.domain, verifyingContract: f.marketAddress }]) {
        await expect(submitApproval(f, a, await signApproval(f, a, f.signer, domain)))
          .to.be.revertedWithCustomError(f.nft, "InvalidAttestationSigner");
      }
    });

    it("rechaza la constancia en el instante exacto de vencimiento", async function () {
      const f = await networkHelpers.loadFixture(validatorFixture);
      const a = await buildApproval(f);
      const signature = await signApproval(f, a);
      await networkHelpers.time.setNextBlockTimestamp(a.sigExpiry);
      await expect(submitApproval(f, a, signature)).to.be.revertedWithCustomError(f.nft, "AttestationExpired");
    });

    it("exige invalidar antes de reemplazar y no permite reutilizar un nonce consumido", async function () {
      const f = await networkHelpers.loadFixture(approvedFixture);
      const { approval: a } = f;
      const replacement = await buildApproval(f, {
        versionRef: ethers.id("expediente-A-v2"), nonce: ethers.id("constancia-2"),
      });
      const signature = await signApproval(f, replacement);
      await expect(submitApproval(f, replacement, signature)).to.be.revertedWithCustomError(f.nft, "ApprovalAlreadyRegistered");
      await expect(f.nft.connect(f.outsider).invalidateApproval(a.propertyKey, a.versionRef))
        .to.be.revertedWithCustomError(f.nft, "UnauthorizedInvalidation");
      await expect(f.nft.connect(f.validator).invalidateApproval(a.propertyKey, replacement.versionRef))
        .to.be.revertedWithCustomError(f.nft, "ApprovalMismatch");
      await expect(f.nft.connect(f.validator).invalidateApproval(a.propertyKey, a.versionRef))
        .to.emit(f.nft, "ApprovalInvalidated").withArgs(a.propertyKey, a.versionRef, a.validator);
      await expect(mint(f)).to.be.revertedWithCustomError(f.nft, "ApprovalNotCurrent");
      await expect(submitApproval(f, a, f.signature)).to.be.revertedWithCustomError(f.nft, "AttestationUsed");
      await submitApproval(f, replacement, signature);
      await mint(f, replacement);
      expect(await f.nft.tokenByProperty(a.propertyKey)).to.equal(1n);
    });

    it("emite solo para el destinatario y versión aprobados y publica Transfer", async function () {
      const f = await networkHelpers.loadFixture(approvedFixture);
      const { approval: a } = f;
      for (const changed of [{ recipient: f.buyer.address }, { versionRef: ethers.id("otra-version") }]) {
        await expect(mint(f, { ...a, ...changed })).to.be.revertedWithCustomError(f.nft, "ApprovalMismatch");
      }
      await expect(mint(f)).to.emit(f.nft, "PropertyMinted").withArgs(a.propertyKey, a.versionRef, 1n, a.recipient)
        .and.to.emit(f.nft, "Transfer").withArgs(ethers.ZeroAddress, a.recipient, 1n);
      expect(await f.nft.ownerOf(1n)).to.equal(a.recipient);
      expect(await f.nft.balanceOf(a.recipient)).to.equal(1n);
      expect(await f.nft.tokenByProperty(a.propertyKey)).to.equal(1n);
      expect(await f.nft.propertyByToken(1n)).to.equal(a.propertyKey);
      expect((await f.nft.getApproval(a.propertyKey)).state).to.equal(3n);
    });

    it("evita doble emisión de la misma identidad aunque cambie la versión", async function () {
      const f = await networkHelpers.loadFixture(mintedFixture);
      await f.nft.connect(f.admin).setValidator(f.secondValidator.address, true);
      await expect(mint(f, f.approval, f.secondValidator)).to.be.revertedWithCustomError(f.nft, "PropertyAlreadyMinted");
      const replacement = await buildApproval(f, {
        versionRef: ethers.id("expediente-A-v2"), nonce: ethers.id("constancia-2"),
      });
      await expect(submitApproval(f, replacement, await signApproval(f, replacement)))
        .to.be.revertedWithCustomError(f.nft, "PropertyAlreadyMinted");
      await expect(f.nft.connect(f.admin).invalidateApproval(f.approval.propertyKey, f.approval.versionRef))
        .to.be.revertedWithCustomError(f.nft, "ApprovalNotCurrent");
      expect(await f.nft.nextTokenId()).to.equal(2n);
    });

    it("bloquea aprobaciones y firmas antiguas incluso al reautorizar al validador", async function () {
      const f = await networkHelpers.loadFixture(approvedFixture);
      const { nft, admin, validator, secondValidator, approval: a } = f;
      const pending = await buildApproval(f, { propertyKey: ethers.id("predio-B"), nonce: ethers.id("constancia-B") });
      const pendingSignature = await signApproval(f, pending);
      await nft.connect(admin).setValidator(secondValidator.address, true);
      await nft.connect(admin).setValidator(validator.address, false);
      await expect(mint(f)).to.be.revertedWithCustomError(nft, "UnauthorizedValidator");
      await expect(mint(f, a, secondValidator)).to.be.revertedWithCustomError(nft, "ApprovalNotCurrent");
      await nft.connect(admin).setValidator(validator.address, true);
      await expect(mint(f, a, secondValidator)).to.be.revertedWithCustomError(nft, "ApprovalNotCurrent");
      await expect(submitApproval(f, pending, pendingSignature)).to.be.revertedWithCustomError(nft, "InvalidValidatorEpoch");
      await expect(nft.connect(admin).invalidateApproval(a.propertyKey, a.versionRef))
        .to.emit(nft, "ApprovalInvalidated").withArgs(a.propertyKey, a.versionRef, admin.address);
      const fresh = await buildApproval(f, {
        epoch: 1n, validator: secondValidator.address, nonce: ethers.id("constancia-revalidada"),
      });
      await submitApproval(f, fresh, await signApproval(f, fresh), secondValidator);
      await mint(f, fresh, validator);
      expect(await nft.ownerOf(1n)).to.equal(a.recipient);
    });

    it("revierte la reserva de identidad si el destinatario rechaza el NFT", async function () {
      const f = await networkHelpers.loadFixture(validatorFixture);
      const a = await buildApproval(f, { recipient: f.marketAddress });
      await submitApproval(f, a, await signApproval(f, a));
      await expect(mint(f, a)).to.be.revertedWithCustomError(f.nft, "ERC721InvalidReceiver");
      expect(await f.nft.tokenByProperty(a.propertyKey)).to.equal(0n);
      expect(await f.nft.propertyByToken(1n)).to.equal(ethers.ZeroHash);
      expect((await f.nft.getApproval(a.propertyKey)).state).to.equal(1n);
      expect(await f.nft.nextTokenId()).to.equal(1n);
    });

    it("impide que un receptor autorizado emita otro predio durante la entrega", async function () {
      const f = await networkHelpers.loadFixture(approvedFixture);
      const nested = await buildApproval(f, {
        propertyKey: ethers.id("predio-anidado"), versionRef: ethers.id("expediente-anidado"),
        nonce: ethers.id("constancia-anidada"),
      });
      const receiver = await ethers.deployContract("PredioNFTReentrantReceiver", [
        await f.nft.getAddress(), nested.propertyKey, nested.versionRef,
      ]);
      const recipient = await receiver.getAddress();
      await f.nft.connect(f.admin).setValidator(recipient, true);
      nested.recipient = recipient;
      await submitApproval(f, nested, await signApproval(f, nested));
      const outer = await buildApproval(f, {
        propertyKey: ethers.id("predio-exterior"), recipient, nonce: ethers.id("constancia-exterior"),
      });
      await submitApproval(f, outer, await signApproval(f, outer));
      await mint(f, outer);
      expect(await receiver.nestedError()).to.equal(ethers.id("ReentrancyGuardReentrantCall()").slice(0, 10));
      expect(await f.nft.tokenByProperty(nested.propertyKey)).to.equal(0n);
      expect(await f.nft.tokenByProperty(outer.propertyKey)).to.equal(1n);
    });
  });

  describe("metadatos y transferencias", function () {
    it("devuelve la URI pública por token y rechaza identificadores inexistentes", async function () {
      const f = await networkHelpers.loadFixture(mintedFixture);
      expect(await f.nft.tokenURI(1n)).to.equal(METADATA_BASE + "1");
      await expect(f.nft.tokenURI(2n)).to.be.revertedWithCustomError(f.nft, "ERC721NonexistentToken").withArgs(2n);
    });

    it("bloquea las tres rutas ERC-721 al titular, operadores y administrador", async function () {
      const f = await networkHelpers.loadFixture(mintedFixture);
      await f.nft.bindMarketplace(f.marketAddress);
      await f.nft.connect(f.owner).approve(f.outsider.address, 1n);
      await f.nft.connect(f.owner).setApprovalForAll(f.admin.address, true);
      for (const caller of [f.owner, f.outsider, f.admin]) {
        const token = f.nft.connect(caller);
        const args = [f.owner.address, f.buyer.address, 1n];
        await expect(token.transferFrom(...args)).to.be.revertedWithCustomError(f.nft, "TransferRestricted");
        await expect(token["safeTransferFrom(address,address,uint256)"](...args))
          .to.be.revertedWithCustomError(f.nft, "TransferRestricted");
        await expect(token["safeTransferFrom(address,address,uint256,bytes)"](...args, "0x"))
          .to.be.revertedWithCustomError(f.nft, "TransferRestricted");
      }
      expect(await f.nft.ownerOf(1n)).to.equal(f.owner.address);
    });

    it("limita incluso el marketplace a la vía estrecha de transferencia", async function () {
      const f = await networkHelpers.loadFixture(mintedFixture);
      await expect(f.market.transfer(f.owner.address, f.buyer.address, 1n))
        .to.be.revertedWithCustomError(f.nft, "MarketplaceOnly");
      await f.nft.bindMarketplace(f.marketAddress);
      await expect(f.nft.connect(f.admin).marketTransfer(f.owner.address, f.buyer.address, 1n))
        .to.be.revertedWithCustomError(f.nft, "MarketplaceOnly");
      await f.nft.connect(f.owner).approve(f.marketAddress, 1n);
      await expect(f.market.transferDirect(f.owner.address, f.buyer.address, 1n))
        .to.be.revertedWithCustomError(f.nft, "TransferRestricted");
      await f.nft.connect(f.owner).approve(ethers.ZeroAddress, 1n);
      await expect(f.market.transfer(f.owner.address, f.buyer.address, 1n))
        .to.emit(f.nft, "Transfer").withArgs(f.owner.address, f.buyer.address, 1n);
      expect(await f.nft.ownerOf(1n)).to.equal(f.buyer.address);
      expect(await f.nft.balanceOf(f.owner.address)).to.equal(0n);
      expect(await f.nft.balanceOf(f.buyer.address)).to.equal(1n);
    });

    it("comprueba titular, existencia y receptor sin alterar la propiedad si falla", async function () {
      const f = await networkHelpers.loadFixture(mintedFixture);
      await f.nft.bindMarketplace(f.marketAddress);
      await expect(f.market.transfer(f.buyer.address, f.outsider.address, 1n))
        .to.be.revertedWithCustomError(f.nft, "ERC721IncorrectOwner");
      await expect(f.market.transfer(f.owner.address, f.buyer.address, 2n))
        .to.be.revertedWithCustomError(f.nft, "ERC721NonexistentToken");
      await expect(f.market.transfer(f.owner.address, ethers.ZeroAddress, 1n))
        .to.be.revertedWithCustomError(f.nft, "ERC721InvalidReceiver");
      await expect(f.market.transfer(f.owner.address, f.marketAddress, 1n))
        .to.be.revertedWithCustomError(f.nft, "ERC721InvalidReceiver");
      expect(await f.nft.ownerOf(1n)).to.equal(f.owner.address);
    });
  });
});
