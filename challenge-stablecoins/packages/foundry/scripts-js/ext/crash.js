// [Extension] yarn demo:crash <newEthUsdPrice> [--no-liquidate]
// 1. The real-world ETH/USD price moves (Oracle.setETHUSDPrice)
// 2. An arbitrageur trades on the DEX until ETH/MyUSD matches it (MyUSD back to ~$1)
// 3. A liquidation bot scans every position and liquidates the unsafe ones it can profit from
import { parseEther } from "viem";
import {
  cast,
  engine,
  myUSD,
  dex,
  oracle,
  read,
  write,
  publicClient,
  knownUsers,
  nameOf,
  printStatus,
  prices,
  usd,
  PRECISION,
} from "./common.js";

const arg = process.argv[2];
if (!arg) {
  console.error("usage: yarn demo:crash <newEthUsdPrice> [--no-liquidate]   e.g. yarn demo:crash 1700");
  process.exit(1);
}
const target = parseEther(arg);
const liquidateToo = !process.argv.includes("--no-liquidate");
const keeper = cast.Keeper;
const me = keeper.account.address;

const sqrt = n => {
  if (n < 2n) return n;
  let x = n, y = (x + 1n) / 2n;
  while (y < x) [x, y] = [y, (y + n / y) / 2n];
  return x;
};

await printStatus("Before");

// 1) price feed moves
const before = await read(oracle, "getETHUSDPrice");
await write(keeper, oracle, "setETHUSDPrice", [target]);
console.log(`\n[feed] ETH/USD ${usd(before)} -> ${usd(target)}`);
let p = await prices();
console.log(`[feed] DEX not updated yet: 1 MyUSD now trades at $${usd(p.myUSDinUSD, 4)} -> arbitrage opportunity`);

// 2) arbitrage the DEX to the new price (x*y=k, x' = sqrt(k / target))
const ethRes = await publicClient.getBalance({ address: dex.address });
const tokRes = await read(myUSD, "balanceOf", [dex.address]);
const newEthRes = sqrt(((ethRes * tokRes) / target) * PRECISION);
if (newEthRes > ethRes) {
  const ethIn = newEthRes - ethRes;
  await write(keeper, dex, "swap", [ethIn], ethIn);
  console.log(`[arb] sold ${usd(ethIn)} ETH for MyUSD on the DEX`);
} else if (newEthRes < ethRes) {
  const newTokRes = (ethRes * tokRes) / newEthRes;
  const tokIn = newTokRes - tokRes;
  let bal = await read(myUSD, "balanceOf", [me]);
  if (bal < tokIn) {
    // borrow the missing MyUSD against ETH (at 300%) to be able to buy back ETH
    const need = tokIn - bal;
    const eth = (need * 3n * PRECISION) / (await read(oracle, "getETHMyUSDPrice"));
    await write(keeper, engine, "addCollateral", [], eth);
    await write(keeper, engine, "mintMyUSD", [need]);
  }
  await write(keeper, myUSD, "approve", [dex.address, tokIn]);
  await write(keeper, dex, "swap", [tokIn]);
  console.log(`[arb] sold ${usd(tokIn)} MyUSD for ETH on the DEX`);
}
p = await prices();
console.log(`[arb] DEX price ${usd(p.ethMyUSD)} MyUSD/ETH -> 1 MyUSD = $${usd(p.myUSDinUSD, 4)}`);

// 3) liquidation bot
if (liquidateToo) {
  console.log("\n[bot] scanning positions...");
  for (const u of await knownUsers()) {
    if (u.toLowerCase() === me.toLowerCase()) continue;
    if (!(await read(engine, "isLiquidatable", [u]))) continue;
    const debt = await read(engine, "getCurrentDebtValue", [u]);
    const collValue = await read(engine, "calculateCollateralValue", [u]);
    if (collValue < debt) {
      console.log(
        `[bot] ${nameOf(u)} BAD DEBT: collateral worth ${usd(collValue)} < debt ${usd(debt)} -> skip (would lose ${usd(
          debt - collValue,
        )})`,
      );
      continue;
    }
    const bal = await read(myUSD, "balanceOf", [me]);
    if (bal < debt) {
      const ethIn = ((debt - bal) * 105n * PRECISION) / (100n * p.ethMyUSD);
      await write(keeper, dex, "swap", [ethIn], ethIn); // buy the MyUSD needed
    }
    const ethBefore = await publicClient.getBalance({ address: me });
    await write(keeper, myUSD, "approve", [engine.address, debt]);
    const rc = await write(keeper, engine, "liquidate", [u]);
    const gas = rc.gasUsed * rc.effectiveGasPrice;
    const got = (await publicClient.getBalance({ address: me })) + gas - ethBefore;
    const gotValue = (got * p.ethMyUSD) / PRECISION;
    console.log(
      `[bot] LIQUIDATED ${nameOf(u)}: repaid ${usd(debt)} MyUSD, seized ${usd(got)} ETH (= ${usd(
        gotValue,
      )}) -> profit ${usd(gotValue - debt)} MyUSD`,
    );
  }
}

await printStatus("After");
