// SPDX-License-Identifier: MIT
pragma solidity 0.8.34;

import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {PredioMarketplace} from "../PredioMarketplace.sol";

contract SaleReceiver is IERC721Receiver {
    PredioMarketplace private immutable _market;

    bool private _rejectNFT;
    bool private _rejectETH;
    bool private _checkGuard;
    bytes4 public callbackError;

    constructor(PredioMarketplace market) {
        _market = market;
    }

    function configure(bool rejectNFT, bool rejectETH, bool checkGuard) external {
        _rejectNFT = rejectNFT;
        _rejectETH = rejectETH;
        _checkGuard = checkGuard;
        delete callbackError;
    }

    function deposit(uint256 id) external payable {
        _market.deposit{value: msg.value}(id);
    }

    function withdraw(uint256 amount) external {
        _market.withdraw(amount);
    }

    function onERC721Received(address, address, uint256, bytes calldata) external returns (bytes4) {
        require(!_rejectNFT, "NFT rejected");
        if (_checkGuard) _checkCallbackGuard();
        return IERC721Receiver.onERC721Received.selector;
    }

    receive() external payable {
        require(!_rejectETH, "ETH rejected");
        if (_checkGuard) _checkCallbackGuard();
    }

    function _checkCallbackGuard() private {
        try _market.withdraw(0) {
            revert("Callback unexpectedly allowed");
        } catch (bytes memory reason) {
            callbackError = bytes4(reason);
        }
    }
}
