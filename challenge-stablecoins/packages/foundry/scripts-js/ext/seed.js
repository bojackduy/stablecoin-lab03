// [Extension] yarn demo:seed — open 3 demo positions at different safety levels
//   Alice 300% (very safe) | Bob 200% | Carol 160% (close to the 150% limit)
import { parseEther } from "viem";
import { cast, engine, oracle, read, write, printStatus, PRECISION, usd } from "./common.js";

const COLLATERAL = parseEther("10");
const targets = { Alice: 300n, Bob: 200n, Carol: 160n };

const ethMyUSD = await read(oracle, "getETHMyUSDPrice");
for (const [name, ratio] of Object.entries(targets)) {
  const client = cast[name];
  const value = (COLLATERAL * ethMyUSD) / PRECISION;
  const mint = (value * 100n) / ratio;
  await write(client, engine, "addCollateral", [], COLLATERAL);
  await write(client, engine, "mintMyUSD", [mint]);
  console.log(`${name}: deposited 10 ETH, minted ${usd(mint)} MyUSD (target ratio ${ratio}%)`);
}
await printStatus("After seeding");
