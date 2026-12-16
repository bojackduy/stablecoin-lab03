// [Extension] shared helpers for the live demo scripts (local anvil chain)
import { formatEther, parseAbiItem } from "viem";
import { getPublicClient, getWalletClients } from "../simulate/accounts.js";
import { getContract } from "../simulate/contractHelper.js";

export const PRECISION = 10n ** 18n;
export const publicClient = getPublicClient();
const wallets = getWalletClients();

// Demo cast (anvil accounts 0..3). Do not run `yarn simulate` at the same time: it uses 0..4 too.
export const cast = {
  Alice: wallets[0],
  Bob: wallets[1],
  Carol: wallets[2],
  Keeper: wallets[3], // arbitrageur + liquidation bot
};

export const engine = getContract("MyUSDEngine");
export const myUSD = getContract("MyUSD");
export const dex = getContract("DEX");
export const oracle = getContract("Oracle");

export const read = (c, functionName, args = []) =>
  publicClient.readContract({ address: c.address, abi: c.abi, functionName, args });

export async function write(client, c, functionName, args = [], value) {
  const hash = await client.writeContract({ address: c.address, abi: c.abi, functionName, args, value });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${functionName} reverted (${hash})`);
  return receipt;
}

export const usd = (x, d = 2) =>
  Number(formatEther(x)).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export function pct(ratio) {
  if (ratio >= 2n ** 255n) return "∞";
  return `${(Number(formatEther(ratio)) * 100).toFixed(1)}%`;
}

const DEPLOYER = wallets[9].account.address; // SE-2 foundry deployer = protocol's DEX liquidity position
export const nameOf = addr => {
  for (const [n, w] of Object.entries(cast)) if (w.account.address.toLowerCase() === addr.toLowerCase()) return n;
  if (addr.toLowerCase() === DEPLOYER.toLowerCase()) return "Protocol LP";
  return addr.slice(0, 8) + "…";
};

/** All addresses that ever deposited collateral (from CollateralAdded events) */
export async function knownUsers() {
  const logs = await publicClient.getLogs({
    address: engine.address,
    event: parseAbiItem("event CollateralAdded(address indexed user, uint256 indexed amount, uint256 price)"),
    fromBlock: engine.deployedBlock,
    toBlock: "latest",
  });
  return [...new Set(logs.map(l => l.args.user))];
}

export async function prices() {
  const ethUsd = await read(oracle, "getETHUSDPrice");
  const ethMyUSD = await read(oracle, "getETHMyUSDPrice"); // DEX spot price
  const myUSDinUSD = (ethUsd * PRECISION) / ethMyUSD;
  return { ethUsd, ethMyUSD, myUSDinUSD };
}

export async function printStatus(title = "Status") {
  const { ethUsd, ethMyUSD, myUSDinUSD } = await prices();
  console.log(`\n=== ${title} ===`);
  console.log(
    `ETH/USD (feed) $${usd(ethUsd)} | ETH/MyUSD (DEX) ${usd(ethMyUSD)} | 1 MyUSD = $${usd(myUSDinUSD, 4)}`,
  );
  const rows = [];
  let totalCollValue = 0n;
  for (const u of await knownUsers()) {
    const coll = await read(engine, "s_userCollateral", [u]);
    const debt = await read(engine, "getCurrentDebtValue", [u]);
    if (coll === 0n && debt === 0n) continue;
    const collValue = await read(engine, "calculateCollateralValue", [u]);
    const ratio = await read(engine, "calculatePositionRatio", [u]);
    const liq = await read(engine, "isLiquidatable", [u]);
    totalCollValue += collValue;
    rows.push({
      user: nameOf(u),
      "collateral ETH": usd(coll),
      "value (MyUSD)": usd(collValue),
      "debt MyUSD": usd(debt),
      ratio: pct(ratio),
      state: liq ? (collValue < debt ? "BAD DEBT" : "LIQUIDATABLE") : "safe",
    });
  }
  console.table(rows);
  const supply = await read(myUSD, "totalSupply");
  console.log(
    `System: MyUSD supply ${usd(supply)} | total collateral ${usd(totalCollValue)} MyUSD | system ratio ${pct(
      (totalCollValue * PRECISION) / (supply || 1n),
    )}`,
  );
}
