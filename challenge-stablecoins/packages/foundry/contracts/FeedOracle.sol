// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title FeedOracle — [Extension] manipulation-resistant price source
 * @notice Drop-in replacement for Oracle.sol (same two view functions), modelled on how
 *         Maker/Sky and Liquity value collateral:
 *         - The price comes from an off-chain feed (Chainlink-style reporter), NOT from the
 *           spot price of a single on-chain pool, so a whale or a flash loan that moves the
 *           DEX price cannot move the collateral valuation.
 *         - Collateral is valued at the *target* price of the stablecoin (1 MyUSD = $1),
 *           so getETHMyUSDPrice() == getETHUSDPrice().
 *         - Stale data is rejected (heartbeat), like consumers of Chainlink are advised to do.
 */
contract FeedOracle {
    error FeedOracle__NotReporter();
    error FeedOracle__InvalidPrice();
    error FeedOracle__StalePrice(uint256 updatedAt, uint256 nowTs);

    address public immutable reporter;
    uint256 public immutable heartbeat; // max age of a price, in seconds

    uint256 public price; // USD per ETH, 1e18 precision
    uint256 public updatedAt;
    uint80 public roundId;

    event PriceUpdated(uint80 indexed roundId, uint256 price, uint256 updatedAt);

    constructor(uint256 initialPrice, uint256 heartbeatSeconds) {
        if (initialPrice == 0) revert FeedOracle__InvalidPrice();
        reporter = msg.sender;
        heartbeat = heartbeatSeconds;
        _update(initialPrice);
    }

    function updatePrice(uint256 newPrice) external {
        if (msg.sender != reporter) revert FeedOracle__NotReporter();
        if (newPrice == 0) revert FeedOracle__InvalidPrice();
        _update(newPrice);
    }

    /// @notice Chainlink AggregatorV3-like read (answer in 1e18 instead of 1e8 for simplicity)
    function latestRoundData() external view returns (uint80, int256, uint256, uint256, uint80) {
        return (roundId, int256(price), updatedAt, updatedAt, roundId);
    }

    function getETHUSDPrice() public view returns (uint256) {
        if (block.timestamp - updatedAt > heartbeat) revert FeedOracle__StalePrice(updatedAt, block.timestamp);
        return price;
    }

    /// @notice Collateral is valued at the peg target: 1 MyUSD = 1 USD
    function getETHMyUSDPrice() external view returns (uint256) {
        return getETHUSDPrice();
    }

    function _update(uint256 newPrice) internal {
        price = newPrice;
        updatedAt = block.timestamp;
        roundId++;
        emit PriceUpdated(roundId, newPrice, block.timestamp);
    }
}
