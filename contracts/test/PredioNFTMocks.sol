// SPDX-License-Identifier: MIT
pragma solidity 0.8.34;

import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {PredioNFT} from "../PredioNFT.sol";

/// @dev Auxiliar sin reglas comerciales. Se usa exclusivamente en pruebas.
contract PredioNFTMarketplaceMock {
    PredioNFT public immutable nft;

    constructor(PredioNFT nft_) {
        nft = nft_;
    }

    function transfer(address from, address to, uint256 tokenId) external {
        nft.marketTransfer(from, to, tokenId);
    }

    function transferDirect(address from, address to, uint256 tokenId) external {
        nft.transferFrom(from, to, tokenId);
    }
}

/// @dev Receptor de prueba que intenta emitir durante la entrega de otro NFT.
contract PredioNFTReentrantReceiver is IERC721Receiver {
    PredioNFT private immutable _nft;
    bytes32 private immutable _nestedProperty;
    bytes32 private immutable _nestedVersion;
    bytes4 public nestedError;

    constructor(PredioNFT nft_, bytes32 property, bytes32 version) {
        _nft = nft_;
        _nestedProperty = property;
        _nestedVersion = version;
    }

    function onERC721Received(address, address, uint256, bytes calldata) external returns (bytes4) {
        try _nft.mintProperty(_nestedProperty, _nestedVersion, address(this)) {}
        catch (bytes memory reason) {
            nestedError = bytes4(reason);
        }
        return IERC721Receiver.onERC721Received.selector;
    }
}
