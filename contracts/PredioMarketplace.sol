// SPDX-License-Identifier: MIT
pragma solidity 0.8.34;

import {AccessControlDefaultAdminRules} from "@openzeppelin/contracts/access/extensions/AccessControlDefaultAdminRules.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IPredioSaleNFT {
    function marketplace() external view returns (address);
    function ownerOf(uint256 tokenId) external view returns (address);
    function marketTransfer(address from, address to, uint256 tokenId) external;
}

/// @notice Custodia ETH de prueba y liquida compraventas académicas de PredioNFT.
contract PredioMarketplace is AccessControlDefaultAdminRules, EIP712, ReentrancyGuard {
    enum SaleState { None, AwaitingDeposit, Funded, Settled, Cancelled, Expired }

    struct Acceptance {
        uint256 tokenId;
        address seller;
        address buyer;
        uint256 priceWei;
        bytes32 requestRef;
        uint256 listingRevision;
        bytes32 nonce;
        uint64 sigExpiry;
    }

    struct Agreement {
        uint256 tokenId;
        address seller;
        address buyer;
        uint256 priceWei;
        uint64 expiresAt;
        bytes32 requestRef;
        SaleState state;
    }

    bytes32 public constant ACCEPTANCE_TYPEHASH = keccak256(
        "Acceptance(uint256 tokenId,address seller,address buyer,uint256 priceWei,bytes32 requestRef,uint256 listingRevision,bytes32 nonce,uint64 sigExpiry)"
    );
    uint64 public constant MAX_PERMIT_WINDOW = 300 seconds;
    uint64 public constant MIN_DURATION = 1 hours;
    uint64 public constant MAX_DURATION = 168 hours;

    IPredioSaleNFT public immutable nft;
    address public immutable acceptanceSigner;
    uint64 public defaultDuration = 24 hours;
    uint256 public nextAgreementId = 1;

    mapping(uint256 => Agreement) private _agreements;
    mapping(uint256 => uint256) public activeByToken;
    mapping(bytes32 => bool) public consumedAcceptance;
    mapping(address => uint256) public claimableWei;

    error InvalidConfiguration();
    error InvalidDuration();
    error MarketplaceNotBound();
    error InvalidTerms();
    error SellerOnly();
    error SellerNotOwner();
    error PermitExpired();
    error PermitWindowTooLong();
    error PermitConsumed();
    error InvalidPermitSigner();
    error TokenReserved();
    error InvalidState();
    error BuyerOnly();
    error PartyOnly();
    error InvalidDeposit();
    error DeadlineReached();
    error DeadlinePending();
    error InvalidWithdrawal();
    error ETHTransferFailed();

    event DurationChanged(uint64 previousDuration, uint64 newDuration);
    event AgreementAccepted(
        uint256 indexed agreementId, uint256 indexed tokenId, bytes32 indexed requestRef,
        address seller, address buyer, uint256 priceWei, uint64 expiresAt,
        uint256 listingRevision, bytes32 nonce
    );
    event DepositReceived(uint256 indexed agreementId, address indexed buyer, uint256 priceWei);
    event AgreementSettled(uint256 indexed agreementId, uint256 indexed tokenId);
    event AgreementCancelled(uint256 indexed agreementId, uint256 indexed tokenId);
    event AgreementExpired(uint256 indexed agreementId, uint256 indexed tokenId);
    event CreditAccrued(uint256 indexed agreementId, address indexed beneficiary, uint256 amountWei);
    event CreditWithdrawn(address indexed beneficiary, uint256 amountWei);

    constructor(address nftAddress, address initialAdmin, uint48 adminDelay, address signer)
        AccessControlDefaultAdminRules(adminDelay, initialAdmin)
        EIP712("PredioMarketplace", "1")
    {
        if (nftAddress.code.length == 0 || signer == address(0) || signer == initialAdmin) {
            revert InvalidConfiguration();
        }
        nft = IPredioSaleNFT(nftAddress);
        acceptanceSigner = signer;
    }

    function setDuration(uint64 duration) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (duration < MIN_DURATION || duration > MAX_DURATION) revert InvalidDuration();
        emit DurationChanged(defaultDuration, duration);
        defaultDuration = duration;
    }

    /// @dev La autoridad emite el permiso desde el tiempo de un bloque canónico.
    ///      La transacción de aceptación debe provenir de la billetera titular.
    function accept(Acceptance calldata terms, bytes calldata signature)
        external nonReentrant returns (uint256 agreementId)
    {
        if (nft.marketplace() != address(this)) revert MarketplaceNotBound();
        if (msg.sender != terms.seller) revert SellerOnly();
        if (
            terms.buyer == address(0) || terms.buyer == terms.seller || terms.priceWei == 0
                || terms.requestRef == bytes32(0) || terms.nonce == bytes32(0)
        ) revert InvalidTerms();
        if (block.timestamp >= terms.sigExpiry) revert PermitExpired();
        if (terms.sigExpiry - block.timestamp > MAX_PERMIT_WINDOW) revert PermitWindowTooLong();
        if (consumedAcceptance[terms.nonce]) revert PermitConsumed();
        if (activeByToken[terms.tokenId] != 0) revert TokenReserved();

        bytes32 digest = _hashTypedDataV4(keccak256(abi.encode(ACCEPTANCE_TYPEHASH, terms)));
        if (ECDSA.recover(digest, signature) != acceptanceSigner) revert InvalidPermitSigner();
        if (nft.ownerOf(terms.tokenId) != msg.sender) revert SellerNotOwner();

        agreementId = nextAgreementId++;
        uint64 expiresAt = uint64(block.timestamp) + defaultDuration;
        consumedAcceptance[terms.nonce] = true;
        activeByToken[terms.tokenId] = agreementId;
        _agreements[agreementId] = Agreement(
            terms.tokenId, terms.seller, terms.buyer, terms.priceWei,
            expiresAt, terms.requestRef, SaleState.AwaitingDeposit
        );
        emit AgreementAccepted(
            agreementId, terms.tokenId, terms.requestRef, terms.seller, terms.buyer,
            terms.priceWei, expiresAt, terms.listingRevision, terms.nonce
        );
    }

    function deposit(uint256 agreementId) external payable nonReentrant {
        Agreement storage agreement = _agreements[agreementId];
        if (agreement.state != SaleState.AwaitingDeposit) revert InvalidState();
        if (msg.sender != agreement.buyer) revert BuyerOnly();
        _requireBeforeDeadline(agreement);
        if (msg.value != agreement.priceWei) revert InvalidDeposit();
        agreement.state = SaleState.Funded;
        emit DepositReceived(agreementId, agreement.buyer, msg.value);
    }

    function settle(uint256 agreementId) external nonReentrant {
        Agreement storage agreement = _agreements[agreementId];
        if (agreement.state != SaleState.Funded) revert InvalidState();
        _requireParty(agreement);
        _requireBeforeDeadline(agreement);
        if (nft.ownerOf(agreement.tokenId) != agreement.seller) revert SellerNotOwner();

        _close(agreement, SaleState.Settled);
        _credit(agreementId, agreement.seller, agreement.priceWei);
        nft.marketTransfer(agreement.seller, agreement.buyer, agreement.tokenId);
        emit AgreementSettled(agreementId, agreement.tokenId);
    }

    function cancel(uint256 agreementId) external nonReentrant {
        Agreement storage agreement = _agreements[agreementId];
        if (agreement.state != SaleState.AwaitingDeposit) revert InvalidState();
        _requireParty(agreement);
        _requireBeforeDeadline(agreement);
        _close(agreement, SaleState.Cancelled);
        emit AgreementCancelled(agreementId, agreement.tokenId);
    }

    function expire(uint256 agreementId) external nonReentrant {
        Agreement storage agreement = _agreements[agreementId];
        bool funded = agreement.state == SaleState.Funded;
        if (!funded && agreement.state != SaleState.AwaitingDeposit) revert InvalidState();
        if (block.timestamp < agreement.expiresAt) revert DeadlinePending();
        _close(agreement, SaleState.Expired);
        if (funded) _credit(agreementId, agreement.buyer, agreement.priceWei);
        emit AgreementExpired(agreementId, agreement.tokenId);
    }

    function withdraw(uint256 amountWei) external nonReentrant {
        uint256 credit = claimableWei[msg.sender];
        if (amountWei == 0 || amountWei > credit) revert InvalidWithdrawal();
        claimableWei[msg.sender] = credit - amountWei;
        (bool sent,) = payable(msg.sender).call{value: amountWei}("");
        if (!sent) revert ETHTransferFailed();
        emit CreditWithdrawn(msg.sender, amountWei);
    }

    function getAgreement(uint256 agreementId) external view returns (Agreement memory) {
        return _agreements[agreementId];
    }

    function _requireParty(Agreement storage agreement) private view {
        if (msg.sender != agreement.seller && msg.sender != agreement.buyer) revert PartyOnly();
    }

    function _requireBeforeDeadline(Agreement storage agreement) private view {
        if (block.timestamp >= agreement.expiresAt) revert DeadlineReached();
    }

    function _close(Agreement storage agreement, SaleState state) private {
        agreement.state = state;
        delete activeByToken[agreement.tokenId];
    }

    function _credit(uint256 agreementId, address beneficiary, uint256 amountWei) private {
        claimableWei[beneficiary] += amountWei;
        emit CreditAccrued(agreementId, beneficiary, amountWei);
    }
}
