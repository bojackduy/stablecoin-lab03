import { useScaffoldEventHistory, useScaffoldReadContract } from "~~/hooks/scaffold-eth";

/**
 * [Extension] ETH/USD is no longer fixed (Oracle.setETHUSDPrice), so charts must use the
 * price that was valid *when each event happened*, not today's price.
 * Rebuilds that history from Oracle's ETHUSDPriceUpdated(oldPrice, newPrice) events.
 */
export const useEthUsdHistory = () => {
  const { data: currentPrice } = useScaffoldReadContract({
    contractName: "Oracle",
    functionName: "getETHUSDPrice",
  });

  const { data: events, isLoading } = useScaffoldEventHistory({
    contractName: "Oracle",
    eventName: "ETHUSDPriceUpdated",
    watch: true,
    blockData: false,
    transactionData: false,
    receiptData: false,
  });

  const sorted = [...(events || [])].sort(
    (a, b) => Number(a.blockNumber - b.blockNumber) || Number(a.logIndex) - Number(b.logIndex),
  );

  // Price at deploy time = oldPrice of the first update, or the current price if it never changed
  const initialPrice: bigint | undefined = sorted.length ? sorted[0].args.oldPrice : currentPrice;

  /** ETH/USD that was in force at (blockNumber, logIndex) */
  const priceAt = (blockNumber: bigint, logIndex: number): bigint | undefined => {
    let price = initialPrice;
    for (const e of sorted) {
      const before = e.blockNumber < blockNumber || (e.blockNumber === blockNumber && Number(e.logIndex) <= logIndex);
      if (!before) break;
      price = e.args.newPrice;
    }
    return price;
  };

  return { isLoading: isLoading || events === undefined, events: sorted, initialPrice, priceAt };
};
