// [Extension] yarn demo:live [hours]   (default 8; the free public RPC only serves ~10 h of logs,
//                                      set MAINNET_RPC_URL to an archive RPC for longer windows)
// Read-only look at the REAL USDC and USDT contracts on Ethereum mainnet:
// supply, admin roles, pause state, and recent mints / burns / blacklistings.
// Answers "does the USDC supply on Ethereum go down?" with live data.
import { createPublicClient, http, parseAbi, parseAbiItem, formatUnits, zeroAddress } from "viem";
import { mainnet } from "viem/chains";

const RPC = process.env.MAINNET_RPC_URL || "https://ethereum-rpc.publicnode.com";
const hours = Number(process.argv[2] || 8);
const client = createPublicClient({ chain: mainnet, transport: http(RPC) });

const USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"; // FiatTokenProxy -> FiatTokenV2_2
const USDT = "0xdAC17F958D2ee523a2206206994597C13D831ec7"; // TetherToken

const usdcAbi = parseAbi([
  "function totalSupply() view returns (uint256)",
  "function paused() view returns (bool)",
  "function owner() view returns (address)",
  "function masterMinter() view returns (address)",
  "function blacklister() view returns (address)",
  "function pauser() view returns (address)",
]);
const usdtAbi = parseAbi([
  "function totalSupply() view returns (uint256)",
  "function paused() view returns (bool)",
  "function owner() view returns (address)",
  "function deprecated() view returns (bool)",
]);
const transfer = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
const usdcBlacklisted = parseAbiItem("event Blacklisted(address indexed _account)");
const usdtIssue = parseAbiItem("event Issue(uint256 amount)");
const usdtRedeem = parseAbiItem("event Redeem(uint256 amount)");
const usdtAddedBlackList = parseAbiItem("event AddedBlackList(address _user)");
const usdtDestroyed = parseAbiItem("event DestroyedBlackFunds(address _blackListedUser, uint256 _balance)");

const fmt = v => Number(formatUnits(v, 6)).toLocaleString("en-US", { maximumFractionDigits: 0 });
const sum = logs => logs.reduce((a, l) => a + (l.args.value ?? l.args.amount ?? l.args._balance ?? 0n), 0n);

async function logsChunked(params, from, to, step = 1_000n) {
  const out = [];
  for (let start = from; start <= to; start += step) {
    const end = start + step - 1n > to ? to : start + step - 1n;
    out.push(...(await client.getLogs({ ...params, fromBlock: start, toBlock: end })));
  }
  return out;
}

const latest = await client.getBlockNumber();
const block = await client.getBlock({ blockNumber: latest });
const from = latest - BigInt(Math.round((hours * 3600) / 12)); // ~12 s per block
console.log(`Ethereum mainnet via ${RPC}`);
console.log(`Block ${latest} (${new Date(Number(block.timestamp) * 1000).toISOString()}), window: last ${hours} hour(s)\n`);

const [usdcSupply, usdcPaused, usdcOwner, usdcMM, usdcBL, usdcPauser] = await Promise.all(
  ["totalSupply", "paused", "owner", "masterMinter", "blacklister", "pauser"].map(f =>
    client.readContract({ address: USDC, abi: usdcAbi, functionName: f }),
  ),
);
const [usdtSupply, usdtPaused, usdtOwner, usdtDeprecated] = await Promise.all(
  ["totalSupply", "paused", "owner", "deprecated"].map(f =>
    client.readContract({ address: USDT, abi: usdtAbi, functionName: f }),
  ),
);

console.log("USDC (Circle)");
console.log(`  totalSupply on Ethereum : ${fmt(usdcSupply)} USDC`);
console.log(`  paused                  : ${usdcPaused}`);
console.log(`  owner / masterMinter    : ${usdcOwner} / ${usdcMM}`);
console.log(`  blacklister / pauser    : ${usdcBL} / ${usdcPauser}`);
console.log("USDT (Tether)");
console.log(`  totalSupply on Ethereum : ${fmt(usdtSupply)} USDT`);
console.log(`  paused / deprecated     : ${usdtPaused} / ${usdtDeprecated}`);
console.log(`  owner                   : ${usdtOwner}\n`);

const [usdcMints, usdcBurns, usdcBlack, usdtIss, usdtRed, usdtBlack, usdtDestr] = await Promise.all([
  logsChunked({ address: USDC, event: transfer, args: { from: zeroAddress } }, from, latest),
  logsChunked({ address: USDC, event: transfer, args: { to: zeroAddress } }, from, latest),
  logsChunked({ address: USDC, event: usdcBlacklisted }, from, latest),
  logsChunked({ address: USDT, event: usdtIssue }, from, latest),
  logsChunked({ address: USDT, event: usdtRedeem }, from, latest),
  logsChunked({ address: USDT, event: usdtAddedBlackList }, from, latest),
  logsChunked({ address: USDT, event: usdtDestroyed }, from, latest),
]);

console.log(`Last ${hours} hour(s) on Ethereum:`);
console.table([
  {
    coin: "USDC",
    "minted (tx)": usdcMints.length,
    minted: fmt(sum(usdcMints)),
    "burned (tx)": usdcBurns.length,
    burned: fmt(sum(usdcBurns)),
    "net change": (sum(usdcMints) >= sum(usdcBurns) ? "+" : "-") + fmt(
      sum(usdcMints) >= sum(usdcBurns) ? sum(usdcMints) - sum(usdcBurns) : sum(usdcBurns) - sum(usdcMints),
    ),
    blacklisted: usdcBlack.length,
  },
  {
    coin: "USDT",
    "minted (tx)": usdtIss.length,
    minted: fmt(sum(usdtIss)),
    "burned (tx)": usdtRed.length + usdtDestr.length,
    burned: fmt(sum(usdtRed) + sum(usdtDestr)),
    "net change": (sum(usdtIss) >= sum(usdtRed) + sum(usdtDestr) ? "+" : "-") + fmt(
      sum(usdtIss) >= sum(usdtRed) + sum(usdtDestr)
        ? sum(usdtIss) - sum(usdtRed) - sum(usdtDestr)
        : sum(usdtRed) + sum(usdtDestr) - sum(usdtIss),
    ),
    blacklisted: usdtBlack.length,
  },
]);
console.log("Supply goes UP when the issuer mints for a deposit and DOWN when it burns on redemption");
console.log("(or when tokens are bridged to another chain via burn-and-mint, e.g. Circle CCTP).");
