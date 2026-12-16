// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import { Test, console2 } from "forge-std/Test.sol";
import { Math } from "@openzeppelin/contracts/utils/math/Math.sol";
import { MyUSD } from "../contracts/MyUSD.sol";
import { MyUSDEngine, Engine__NotLiquidatable } from "../contracts/MyUSDEngine.sol";
import { MyUSDStaking } from "../contracts/MyUSDStaking.sol";
import { DEX } from "../contracts/DEX.sol";
import { Oracle } from "../contracts/Oracle.sol";
import { FeedOracle } from "../contracts/FeedOracle.sol";
import { RateController } from "../contracts/RateController.sol";
import { FiatUSD } from "../contracts/FiatUSD.sol";

/**
 * [Extension] Scenario tests that go beyond the challenge.
 * Run with logs:  yarn foundry:test --match-contract Extension -vv
 *
 *  A. ETH crash  -> arbitrage moves the DEX -> unsafe position is liquidated (system stays solvent)
 *  B. ETH gap-down crash -> collateral < debt -> liquidation is unprofitable -> BAD DEBT
 *  C. DEX spot-price oracle is manipulable: attacker dumps ETH, liquidates a healthy whale, profits
 *  D. Same attack against an engine that uses FeedOracle (Chainlink-style) -> attack fails
 *  E. FiatUSD (USDC/USDT style): mint on deposit, burn on redeem, blacklist, freeze, pause,
 *     and a compromised minter key is capped by its minterAllowance
 */
contract ExtensionTest is Test {
    struct System {
        MyUSD myUSD;
        MyUSDEngine engine;
        MyUSDStaking staking;
        DEX dex;
        address oracle;
        RateController rateController;
    }

    uint256 constant ETH_PRICE = 2000 ether;
    uint256 constant DEX_ETH = 1000 ether; // pool: 1,000 ETH / 2,000,000 MyUSD

    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address keeper = makeAddr("keeper"); // arbitrageur + liquidator bot
    address attacker = makeAddr("attacker");
    address whale = makeAddr("whale");

    // ---------------------------------------------------------------- helpers

    /// Deploys the whole challenge system. useFeed=false -> original Oracle (DEX spot price)
    function _deploy(bool useFeed) internal returns (System memory s) {
        address me = address(this);
        uint64 nonce = vm.getNonce(me);
        // RateController(+0) MyUSD(+1) DEX(+2) Oracle(+3) Staking(+4) Engine(+5)
        address futureStaking = vm.computeCreateAddress(me, nonce + 4);
        address futureEngine = vm.computeCreateAddress(me, nonce + 5);

        s.rateController = new RateController(futureEngine, futureStaking);
        s.myUSD = new MyUSD(futureEngine, futureStaking);
        s.dex = new DEX(address(s.myUSD));
        s.oracle = useFeed ? address(new FeedOracle(ETH_PRICE, 1 hours)) : address(new Oracle(address(s.dex), ETH_PRICE));
        s.staking = new MyUSDStaking(address(s.myUSD), futureEngine, address(s.rateController));
        s.engine = new MyUSDEngine(s.oracle, address(s.myUSD), address(s.staking), address(s.rateController));
        require(address(s.engine) == futureEngine, "engine address");

        // Protocol seeds the DEX exactly like the deploy script (a big, very safe borrower)
        vm.deal(me, 100_000_000 ether);
        uint256 myUSDForDex = (ETH_PRICE * DEX_ETH) / 1e18;
        s.engine.addCollateral{ value: 10_000_000 ether }();
        s.engine.mintMyUSD(myUSDForDex);
        s.myUSD.approve(address(s.dex), myUSDForDex);
        s.dex.init{ value: DEX_ETH }(myUSDForDex);
    }

    function _openPosition(System memory s, address user, uint256 ethIn, uint256 mint) internal {
        vm.deal(user, user.balance + ethIn);
        vm.startPrank(user);
        s.engine.addCollateral{ value: ethIn }();
        s.engine.mintMyUSD(mint);
        vm.stopPrank();
    }

    /// ETH to sell into the x*y=k pool so its spot price reaches `target` (MyUSD per ETH, 1e18).
    /// x*y = k and y/x = target  =>  x' = sqrt(k / target)
    function _ethToSellForPrice(System memory s, uint256 target) internal view returns (uint256) {
        uint256 ethRes = address(s.dex).balance;
        uint256 tokRes = s.myUSD.balanceOf(address(s.dex));
        uint256 newEthRes = Math.sqrt(((ethRes * tokRes) / target) * 1e18);
        return newEthRes > ethRes ? newEthRes - ethRes : 0;
    }

    function _swapEthForMyUSD(DEX dex, address who, uint256 ethIn) internal returns (uint256 out) {
        vm.deal(who, who.balance + ethIn);
        vm.prank(who);
        out = dex.swap{ value: ethIn }(ethIn);
    }

    function _usd(uint256 x) internal pure returns (string memory) {
        uint256 cents = (x % 1e18) / 1e16;
        return string.concat(vm.toString(x / 1e18), ".", cents < 10 ? "0" : "", vm.toString(cents));
    }

    function _pct(uint256 ratio1e18) internal pure returns (string memory) {
        if (ratio1e18 == type(uint256).max) return "inf";
        return string.concat(_usd(ratio1e18 * 100), "%");
    }

    function _logPosition(System memory s, string memory name, address u) internal view {
        console2.log(
            string.concat(
                "   ",
                name,
                ": collateral ",
                _usd(s.engine.s_userCollateral(u)),
                " ETH (= $",
                _usd(s.engine.calculateCollateralValue(u)),
                "), debt ",
                _usd(s.engine.getCurrentDebtValue(u)),
                " MyUSD, ratio ",
                _pct(s.engine.calculatePositionRatio(u)),
                s.engine.isLiquidatable(u) ? "  <-- LIQUIDATABLE" : ""
            )
        );
    }

    // ------------------------------------------------- A. crash + liquidation

    function test_A_EthCrash_LiquidationKeepsSystemSolvent() public {
        System memory s = _deploy(false);
        Oracle oracle = Oracle(s.oracle);
        _openPosition(s, alice, 10 ether, 12_000 ether); // 166%
        _openPosition(s, bob, 10 ether, 8_000 ether); // 250%

        console2.log("== A. ETH/USD drops 2000 -> 1500 (-25%) ==");
        console2.log("Before:");
        _logPosition(s, "Alice", alice);
        _logPosition(s, "Bob  ", bob);

        // 1) Real-world price moves (feed)
        oracle.setETHUSDPrice(1500 ether);
        // 2) Arbitrage: on the DEX ETH is now "too expensive" -> keeper sells ETH until DEX ~ $1500
        uint256 ethIn = _ethToSellForPrice(s, 1500 ether);
        uint256 myUSDOut = _swapEthForMyUSD(s.dex, keeper, ethIn);
        console2.log(string.concat("Arbitrage: keeper sold ", _usd(ethIn), " ETH -> ", _usd(myUSDOut), " MyUSD"));
        console2.log(string.concat("DEX price now: ", _usd(oracle.getETHMyUSDPrice()), " MyUSD per ETH"));
        console2.log("After crash:");
        _logPosition(s, "Alice", alice);
        _logPosition(s, "Bob  ", bob);

        assertTrue(s.engine.isLiquidatable(alice), "Alice should be liquidatable");
        assertFalse(s.engine.isLiquidatable(bob), "Bob is still safe");

        // 3) Liquidation bot
        uint256 debt = s.engine.getCurrentDebtValue(alice);
        uint256 price = oracle.getETHMyUSDPrice();
        uint256 ethBefore = keeper.balance;
        vm.startPrank(keeper);
        s.myUSD.approve(address(s.engine), debt);
        s.engine.liquidate(alice);
        vm.stopPrank();
        uint256 seized = keeper.balance - ethBefore;
        uint256 seizedValue = (seized * price) / 1e18;

        console2.log(
            string.concat(
                "Liquidation: keeper burned ",
                _usd(debt),
                " MyUSD, received ",
                _usd(seized),
                " ETH (= $",
                _usd(seizedValue),
                ") -> profit $",
                _usd(seizedValue - debt)
            )
        );
        _logPosition(s, "Alice", alice);

        assertEq(s.engine.getCurrentDebtValue(alice), 0, "debt cleared");
        assertApproxEqRel(seizedValue, (debt * 110) / 100, 1e15, "10% bonus");
        assertGt(s.engine.s_userCollateral(alice), 0, "Alice keeps the rest");
        assertEq(s.myUSD.balanceOf(alice), 12_000 ether, "Alice still holds the MyUSD she minted");
    }

    // -------------------------------------------------------- B. bad debt

    function test_B_GapDownCrash_CreatesBadDebt() public {
        System memory s = _deploy(false);
        Oracle oracle = Oracle(s.oracle);
        _openPosition(s, alice, 10 ether, 13_000 ether); // 153%, close to the edge

        console2.log("== B. ETH gaps down 2000 -> 1200 (-40%) before any liquidator can act ==");
        _logPosition(s, "Alice", alice);

        oracle.setETHUSDPrice(1200 ether);
        _swapEthForMyUSD(s.dex, keeper, _ethToSellForPrice(s, 1200 ether));
        console2.log(string.concat("DEX price now: ", _usd(oracle.getETHMyUSDPrice())));
        _logPosition(s, "Alice", alice);

        uint256 debt = s.engine.getCurrentDebtValue(alice);
        uint256 collValue = s.engine.calculateCollateralValue(alice);
        assertLt(collValue, debt, "collateral is worth less than the debt");
        console2.log(string.concat("Bad debt (MyUSD not backed by anything): $", _usd(debt - collValue)));

        // A liquidator would have to burn `debt` MyUSD to get collateral worth less than that
        uint256 price = oracle.getETHMyUSDPrice();
        uint256 ethBefore = keeper.balance;
        vm.startPrank(keeper);
        s.myUSD.approve(address(s.engine), debt);
        s.engine.liquidate(alice);
        vm.stopPrank();
        uint256 got = ((keeper.balance - ethBefore) * price) / 1e18;
        console2.log(
            string.concat("If someone liquidates anyway: pays $", _usd(debt), ", gets $", _usd(got), " -> loses $", _usd(debt - got))
        );
        console2.log("=> rational liquidators stay away; the protocol is left holding the loss (cf. Maker, 12 Mar 2020)");
        assertLt(got, debt, "liquidation is unprofitable");
        assertEq(s.engine.s_userCollateral(alice), 0, "all collateral seized, still not enough");
    }

    // ----------------------------------------- C/D. oracle manipulation attack

    function _manipulationAttack(System memory s) internal returns (bool liquidated, int256 profitEth) {
        // Whale: 100 ETH collateral at 170% -> perfectly healthy at the real price
        _openPosition(s, whale, 100 ether, 117_000 ether);

        uint256 start = 300 ether;
        vm.deal(attacker, start);
        vm.startPrank(attacker);
        // 1) dump ETH to push the DEX spot price down ~20%
        uint256 dump = _ethToSellForPrice(s, 1580 ether);
        s.dex.swap{ value: dump }(dump);
        console2.log(string.concat("Attacker dumped ", _usd(dump), " ETH; DEX price now ", _usd(s.dex.currentPrice())));
        // 2) try to liquidate the whale with the MyUSD just received
        uint256 debt = s.engine.getCurrentDebtValue(whale);
        s.myUSD.approve(address(s.engine), debt);
        try s.engine.liquidate(whale) {
            liquidated = true;
            console2.log("Liquidated the whale at the manipulated price!");
        } catch (bytes memory err) {
            assertEq(bytes4(err), Engine__NotLiquidatable.selector, "unexpected revert");
            console2.log("liquidate() reverted: Engine__NotLiquidatable");
        }
        // 3) swap all remaining MyUSD back to ETH (price goes back up)
        uint256 rest = s.myUSD.balanceOf(attacker);
        s.myUSD.approve(address(s.dex), rest);
        s.dex.swap(rest);
        vm.stopPrank();
        profitEth = int256(attacker.balance) - int256(start);
    }

    function test_C_SpotPriceOracle_IsManipulable() public {
        System memory s = _deploy(false);
        console2.log("== C. Oracle = DEX spot price (as in the challenge) ==");
        (bool liquidated, int256 profit) = _manipulationAttack(s);
        console2.log(string.concat("Attacker profit in ONE transaction sequence: ", vm.toString(profit / 1e15), " finney (1e-3 ETH)"));
        _logPosition(s, "Whale", whale);
        assertTrue(liquidated, "healthy whale got liquidated");
        assertGt(profit, 10 ether, "attack is very profitable");
    }

    function test_D_FeedOracle_BlocksManipulation() public {
        System memory s = _deploy(true);
        console2.log("== D. Same attack, engine uses FeedOracle (Chainlink-style, valued at $1 target) ==");
        (bool liquidated, int256 profit) = _manipulationAttack(s);
        console2.log(string.concat("Attacker result: ", vm.toString(profit / 1e15), " finney"));
        _logPosition(s, "Whale", whale);
        assertFalse(liquidated, "whale is safe");
        assertLe(profit, 0, "attack does not pay");
    }

    function test_D2_FeedOracle_RejectsStalePrice() public {
        FeedOracle feed = new FeedOracle(ETH_PRICE, 1 hours);
        assertEq(feed.getETHMyUSDPrice(), ETH_PRICE);
        vm.warp(block.timestamp + 2 hours);
        vm.expectRevert();
        feed.getETHMyUSDPrice();
        feed.updatePrice(1900 ether);
        assertEq(feed.getETHMyUSDPrice(), 1900 ether);
        vm.prank(attacker);
        vm.expectRevert(FeedOracle.FeedOracle__NotReporter.selector);
        feed.updatePrice(1 ether);
    }

    // ------------------------------------------- F. bug found in the reference solution

    /// The README solution computes `ratio * 100` where ratio == type(uint256).max for a user
    /// with no debt -> arithmetic overflow -> isLiquidatable() reverts instead of returning false.
    function test_F_IsLiquidatable_UserWithoutDebt_ReturnsFalse() public {
        System memory s = _deploy(false);
        vm.deal(bob, 1 ether);
        vm.prank(bob);
        s.engine.addCollateral{ value: 1 ether }(); // collateral, no debt
        assertFalse(s.engine.isLiquidatable(bob));
        assertFalse(s.engine.isLiquidatable(makeAddr("nobody")));
    }

    /// AGENTS.md: interest must be accrued at the start of mint/repay/liquidate.
    /// Bob borrows 100 at 10%/yr. After 1 year Alice borrows (this accrues), after 2 years Bob owes
    /// 100 * 1.1 * 1.1 = 121 (compounded at each interaction), not 120 (simple interest since t0).
    function test_G_InterestCompoundsAtEachInteraction() public {
        System memory s = _deploy(false);
        s.rateController.setBorrowRate(1000); // 10%
        _openPosition(s, bob, 1 ether, 100 ether);
        vm.warp(block.timestamp + 365 days);
        _openPosition(s, alice, 1 ether, 100 ether); // triggers _accrueInterest
        vm.warp(block.timestamp + 365 days);
        uint256 bobDebt = s.engine.getCurrentDebtValue(bob);
        console2.log(string.concat("Bob's debt after 2 years: ", _usd(bobDebt)));
        assertApproxEqAbs(bobDebt, 121 ether, 0.01 ether);
    }

    // -------------------------------------------------- E. FiatUSD (USDC/USDT)

    function test_E_FiatUSD_IssuerLifecycle() public {
        FiatUSD usd = new FiatUSD(); // this contract = issuer (owner)
        address bankDesk = makeAddr("bankDesk"); // issuer's minter
        address hacker = makeAddr("hacker");
        console2.log("== E. FiatUSD: a USDC/USDT-style coin ==");

        // Only a configured minter can mint, and only within its allowance
        usd.configureMinter(bankDesk, 1_000_000e6);
        vm.prank(alice);
        vm.expectRevert(FiatUSD.FiatUSD__NotMinter.selector);
        usd.mint(alice, 1e6);

        // Alice wires $1,000 to the bank -> bank desk mints 1,000 fUSD
        vm.prank(bankDesk);
        usd.mint(alice, 1_000e6);
        usd.publishAttestation(1_000e6, "ipfs://reserve-report-2026-12");
        assertTrue(usd.isFullyBacked());
        console2.log("Alice deposited $1000 -> supply", usd.totalSupply() / 1e6, "fUSD, fully backed:", usd.isFullyBacked());

        // Alice pays Bob, Bob redeems $400: sends to the desk, desk burns -> supply goes DOWN
        vm.prank(alice);
        usd.transfer(bob, 400e6);
        vm.prank(bob);
        usd.transfer(bankDesk, 400e6);
        vm.prank(bankDesk);
        usd.burn(400e6);
        assertEq(usd.totalSupply(), 600e6);
        console2.log("Bob redeemed $400 -> supply", usd.totalSupply() / 1e6, "fUSD");

        // Stolen funds: issuer blacklists the hacker, the money is frozen, then destroyed (USDT-style)
        vm.prank(alice);
        usd.transfer(hacker, 100e6);
        usd.blacklist(hacker);
        vm.prank(hacker);
        vm.expectRevert(abi.encodeWithSelector(FiatUSD.FiatUSD__Blacklisted.selector, hacker));
        usd.transfer(bob, 100e6);
        usd.destroyBlackFunds(hacker);
        assertEq(usd.balanceOf(hacker), 0);
        console2.log("Hacker blacklisted, 100 fUSD frozen then destroyed -> supply", usd.totalSupply() / 1e6);

        // Pause: nobody can move tokens
        usd.pause();
        vm.prank(alice);
        vm.expectRevert();
        usd.transfer(bob, 1e6);
        usd.unpause();
        vm.prank(alice);
        usd.transfer(bob, 1e6);
        console2.log("Issuer paused/unpaused all transfers: centralised power MyUSD does not have");
    }

    function test_E2_FiatUSD_CompromisedMinterIsCapped() public {
        // "What if someone forges the issuer's signature?" -> damage is capped by minterAllowance
        FiatUSD usd = new FiatUSD();
        address minterKey = makeAddr("minterKey");
        usd.configureMinter(minterKey, 5_000_000e6);

        vm.startPrank(minterKey); // attacker controls this key
        usd.mint(attacker, 5_000_000e6);
        vm.expectRevert(abi.encodeWithSelector(FiatUSD.FiatUSD__ExceedsMinterAllowance.selector, 0, 1));
        usd.mint(attacker, 1);
        vm.stopPrank();

        // Issuer reacts: remove the minter, freeze and burn the fake money
        usd.removeMinter(minterKey);
        usd.blacklist(attacker);
        usd.destroyBlackFunds(attacker);
        assertEq(usd.totalSupply(), 0);
        console2.log("Compromised minter key: at most 5,000,000 fUSD minted, then frozen and burned by the issuer");
    }
}
