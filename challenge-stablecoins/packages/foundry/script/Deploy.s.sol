//SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./DeployHelpers.s.sol";
import { DeployMyUSD } from "./DeployMyUSD.s.sol";
import { DeployFiatUSD } from "./DeployFiatUSD.s.sol";

/**
 * @notice Main deployment script for all contracts
 * @dev Run this when you want to deploy multiple contracts at once
 *
 * Example: yarn deploy # runs this script(without`--file` flag)
 */
contract DeployScript is ScaffoldETHDeploy {
  function run() external {
    // Deploys all your contracts sequentially
    // Add new deployments here when needed

    
    DeployMyUSD deployMyUSD = new DeployMyUSD();
    deployMyUSD.run();

    // [Extension] USDC/USDT-style fiat-backed coin, for comparison on /debug
    DeployFiatUSD deployFiatUSD = new DeployFiatUSD();
    deployFiatUSD.run();


    // Deploy another contract
    // DeployMyContract myContract = new DeployMyContract();
    // myContract.run();
  }
}