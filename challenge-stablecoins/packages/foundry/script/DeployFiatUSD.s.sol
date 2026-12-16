//SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "../contracts/FiatUSD.sol";
import "./DeployHelpers.s.sol";

/// [Extension] Deploys the USDC/USDT-style FiatUSD so it can be played with on /debug
contract DeployFiatUSD is ScaffoldETHDeploy {
    function run() external ScaffoldEthDeployerRunner {
        FiatUSD fiatUSD = new FiatUSD();
        // The deployer acts as the issuer's "bank desk" minter, allowed to mint up to 1,000,000 fUSD
        fiatUSD.configureMinter(deployer, 1_000_000e6);
        console.logString(string.concat("FiatUSD deployed at: ", vm.toString(address(fiatUSD))));
    }
}
