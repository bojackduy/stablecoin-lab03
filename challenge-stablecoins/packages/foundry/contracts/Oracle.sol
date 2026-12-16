// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./DEX.sol";

contract Oracle {
    /* ========== STATE VARIABLES ========== */

    DEX public dexAddress;
    uint256 public defaultPrice;

    // [Extension] In the original challenge ETH/USD is frozen at deploy time.
    // Real ETH moves, so we let the price be updated to simulate a market crash.
    // DEMO ONLY: like RateController, anyone can call it so scripts/the UI can drive it.
    // Production systems use a decentralised feed instead (see FeedOracle.sol).
    event ETHUSDPriceUpdated(uint256 oldPrice, uint256 newPrice);
    /* ========== CONSTRUCTOR ========== */

    constructor(address _dexAddress, uint256 _defaultPrice) {
        dexAddress = DEX(_dexAddress);
        defaultPrice = _defaultPrice;
    }

    /* ========== PUBLIC FUNCTIONS ========== */

    function getETHMyUSDPrice() public view returns (uint256) {
        // Oracle just returns price from DEX unless no liquidity is available
        uint256 _price = dexAddress.currentPrice();
        if (_price == 0) {
            _price = defaultPrice;
        }
        return _price;
    }

    function getETHUSDPrice() public view returns (uint256) {
        return defaultPrice;
    }

    /// @notice [Extension] Simulate the real-world ETH/USD price moving (e.g. a crash).
    function setETHUSDPrice(uint256 newPrice) external {
        require(newPrice > 0, "Oracle: price must be > 0");
        emit ETHUSDPriceUpdated(defaultPrice, newPrice);
        defaultPrice = newPrice;
    }
}
