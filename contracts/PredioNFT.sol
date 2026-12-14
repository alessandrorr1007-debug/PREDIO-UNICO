// SPDX-License-Identifier: MIT
pragma solidity 0.8.34;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {AccessControlDefaultAdminRules} from "@openzeppelin/contracts/access/extensions/AccessControlDefaultAdminRules.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @dev El marketplace debe exponer el NFT que administra.
interface IPredioMarketplaceBinding {
    function nft() external view returns (address);
}

/// @title PredioNFT
/// @notice Representa predios aprobados en el prototipo académico PredioÚnico.
/// @dev propertyKey y versionRef son referencias opacas. No contienen el expediente.
contract PredioNFT is ERC721, AccessControlDefaultAdminRules, EIP712, ReentrancyGuard {
    enum ApprovalState { None, Approved, Invalidated, Minted }

    struct Validator {
        bool active;
        uint64 epoch;
    }

    struct PropertyApproval {
        bytes32 versionRef;
        address recipient;
        address validator;
        uint64 epoch;
        ApprovalState state;
    }

    bytes32 private constant APPROVAL_TYPEHASH = keccak256(
        "PropertyApproval(bytes32 propertyKey,bytes32 versionRef,address recipient,address validator,uint64 epoch,uint64 sigExpiry,bytes32 nonce)"
    );

    address public immutable attestationSigner;
    address private immutable _marketplaceInitializer;
    string private _metadataBaseURI;

    address public marketplace;
    uint256 public nextTokenId = 1;
    mapping(address => Validator) private _validators;
    mapping(bytes32 => PropertyApproval) private _approvals;
    mapping(bytes32 => uint256) public tokenByProperty;
    mapping(uint256 => bytes32) public propertyByToken;
    mapping(bytes32 => bool) public usedAttestations;

    error InvalidConfiguration();
    error UnauthorizedInitializer();
    error MarketplaceAlreadyBound();
    error InvalidMarketplace();
    error MarketplaceOnly();
    error UnauthorizedValidator();
    error InvalidValidator();
    error InvalidApprovalData();
    error InvalidValidatorEpoch();
    error AttestationExpired();
    error AttestationUsed();
    error InvalidAttestationSigner();
    error ApprovalAlreadyRegistered();
    error ApprovalNotCurrent();
    error UnauthorizedInvalidation();
    error ApprovalMismatch();
    error PropertyAlreadyMinted();
    error TransferRestricted();

    event MarketplaceBound(address indexed market);
    event ValidatorChanged(address indexed account, bool active, uint64 epoch);
    event PropertyApproved(
        bytes32 indexed propertyKey, bytes32 indexed versionRef, address indexed recipient, address validator, uint64 epoch
    );
    event ApprovalInvalidated(bytes32 indexed propertyKey, bytes32 indexed versionRef, address indexed actor);
    event PropertyMinted(
        bytes32 indexed propertyKey, bytes32 indexed versionRef, uint256 indexed tokenId, address recipient
    );

    modifier onlyActiveValidator() {
        if (!_validators[_msgSender()].active) revert UnauthorizedValidator();
        _;
    }

    modifier onlyMarketplace() {
        if (_msgSender() != marketplace) revert MarketplaceOnly();
        _;
    }

    /// @param initialAdmin Gobierno de validadores y aprobaciones pendientes, distinto del inicializador.
    /// @param adminDelay Demora de la sucesión administrativa en segundos.
    /// @param signer Autoridad EIP-712 independiente que firma constancias.
    /// @param metadataBaseURI Prefijo público terminado en / para los metadatos.
    constructor(address initialAdmin, uint48 adminDelay, address signer, string memory metadataBaseURI)
        ERC721("PredioUnico", "PREDIO")
        AccessControlDefaultAdminRules(adminDelay, initialAdmin)
        EIP712("PredioNFT", "1")
    {
        bytes memory uri = bytes(metadataBaseURI);
        if (
            signer == address(0) || signer == initialAdmin || signer == _msgSender()
                || initialAdmin == _msgSender() || uri.length == 0 || uri[uri.length - 1] != bytes1("/")
        ) revert InvalidConfiguration();
        attestationSigner = signer;
        _marketplaceInitializer = _msgSender();
        _metadataBaseURI = metadataBaseURI;
    }

    /// @notice Vincula una sola vez el marketplace desplegado para este NFT.
    function bindMarketplace(address market) external {
        if (_msgSender() != _marketplaceInitializer || hasRole(DEFAULT_ADMIN_ROLE, _msgSender())) {
            revert UnauthorizedInitializer();
        }
        if (marketplace != address(0)) revert MarketplaceAlreadyBound();
        if (market == address(this) || market.code.length == 0) revert InvalidMarketplace();
        try IPredioMarketplaceBinding(market).nft() returns (address target) {
            if (target != address(this)) revert InvalidMarketplace();
        } catch {
            revert InvalidMarketplace();
        }
        marketplace = market;
        emit MarketplaceBound(market);
    }

    /// @notice Cambia el estado de un validador y avanza su generación si cambia el permiso.
    function setValidator(address account, bool active) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (account == address(0) || account == attestationSigner) revert InvalidValidator();
        Validator storage validator = _validators[account];
        if (validator.active == active) return;
        validator.active = active;
        ++validator.epoch;
        emit ValidatorChanged(account, active, validator.epoch);
    }

    /// @notice Registra la aprobación de una versión mediante una constancia EIP-712 de un solo uso.
    /// @dev El vencimiento limita el uso de la constancia, no una aprobación ya registrada.
    function approveProperty(
        bytes32 propertyKey,
        bytes32 versionRef,
        address recipient,
        uint64 epoch,
        uint64 sigExpiry,
        bytes32 nonce,
        bytes calldata signature
    ) external onlyActiveValidator {
        if (propertyKey == bytes32(0) || versionRef == bytes32(0) || recipient == address(0) || nonce == bytes32(0)) {
            revert InvalidApprovalData();
        }
        address validator = _msgSender();
        if (_validators[validator].epoch != epoch) revert InvalidValidatorEpoch();
        if (block.timestamp >= sigExpiry) revert AttestationExpired();
        if (usedAttestations[nonce]) revert AttestationUsed();

        ApprovalState state = _approvals[propertyKey].state;
        if (state == ApprovalState.Minted) revert PropertyAlreadyMinted();
        if (state == ApprovalState.Approved) revert ApprovalAlreadyRegistered();

        bytes32 structHash = keccak256(
            abi.encode(APPROVAL_TYPEHASH, propertyKey, versionRef, recipient, validator, epoch, sigExpiry, nonce)
        );
        if (ECDSA.recover(_hashTypedDataV4(structHash), signature) != attestationSigner) {
            revert InvalidAttestationSigner();
        }

        usedAttestations[nonce] = true;
        _approvals[propertyKey] = PropertyApproval(versionRef, recipient, validator, epoch, ApprovalState.Approved);
        emit PropertyApproved(propertyKey, versionRef, recipient, validator, epoch);
    }

    /// @notice Invalida la versión pendiente por decisión del autor aún autorizado o del gobierno.
    function invalidateApproval(bytes32 propertyKey, bytes32 versionRef) external {
        PropertyApproval storage approval = _approvals[propertyKey];
        if (approval.state != ApprovalState.Approved) revert ApprovalNotCurrent();
        if (approval.versionRef != versionRef) revert ApprovalMismatch();
        address actor = _msgSender();
        if (!hasRole(DEFAULT_ADMIN_ROLE, actor) && (actor != approval.validator || !_isCurrent(approval))) {
            revert UnauthorizedInvalidation();
        }
        approval.state = ApprovalState.Invalidated;
        emit ApprovalInvalidated(propertyKey, versionRef, actor);
    }

    /// @notice Emite al destinatario aprobado y consume definitivamente la identidad del predio.
    function mintProperty(bytes32 propertyKey, bytes32 versionRef, address recipient)
        external onlyActiveValidator nonReentrant returns (uint256 tokenId)
    {
        PropertyApproval storage approval = _approvals[propertyKey];
        if (approval.state == ApprovalState.Minted) revert PropertyAlreadyMinted();
        if (approval.state != ApprovalState.Approved || !_isCurrent(approval)) revert ApprovalNotCurrent();
        if (approval.versionRef != versionRef || approval.recipient != recipient) revert ApprovalMismatch();

        tokenId = nextTokenId++;
        approval.state = ApprovalState.Minted;
        tokenByProperty[propertyKey] = tokenId;
        propertyByToken[tokenId] = propertyKey;
        _safeMint(recipient, tokenId);
        emit PropertyMinted(propertyKey, versionRef, tokenId, recipient);
    }

    /// @notice Transfiere el NFT cuando el marketplace autorizado liquida un acuerdo.
    function marketTransfer(address from, address to, uint256 tokenId) external onlyMarketplace nonReentrant {
        _safeTransfer(from, to, tokenId);
    }

    /// @notice Consulta la aprobación almacenada. El estado Approved puede haber perdido vigencia.
    function getApproval(bytes32 propertyKey) external view returns (PropertyApproval memory) {
        return _approvals[propertyKey];
    }

    /// @notice Consulta la actividad y generación actual de una dirección.
    function validatorStatus(address account) external view returns (bool active, uint64 epoch) {
        Validator storage validator = _validators[account];
        return (validator.active, validator.epoch);
    }

    /// @inheritdoc ERC721
    function supportsInterface(bytes4 interfaceId)
        public view override(ERC721, AccessControlDefaultAdminRules) returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }

    function _baseURI() internal view override returns (string memory) {
        return _metadataBaseURI;
    }

    /// @dev auth es cero en la transferencia interna. Las rutas públicas pasan al llamador como auth.
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        if (_ownerOf(tokenId) != address(0) && (to == address(0) || _msgSender() != marketplace || auth != address(0))) {
            revert TransferRestricted();
        }
        return super._update(to, tokenId, auth);
    }

    function _isCurrent(PropertyApproval storage approval) private view returns (bool) {
        Validator storage validator = _validators[approval.validator];
        return validator.active && validator.epoch == approval.epoch;
    }
}
