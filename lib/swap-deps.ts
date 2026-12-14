/**
 * The live dependencies of prepareSwap: the pick, Jupiter, the gift builder and mainnet simulation.
 * Shared by /api/swap and /api/test-run, so a test run goes through exactly the path a real trade
 * does. Server only.
 */
import { buildSwapTransaction, getQuote, getTokenDecimals } from "./jupiter";
import { pickForTrade } from "./pick/live";
import { simulateAndCheck } from "./simulate";
import { buildGift } from "./gift";
import { rpc, tokenDecimals } from "./solana";
import type { SwapDeps } from "./swap";

export function liveSwapDeps(): SwapDeps {
  return {
    pick: pickForTrade,
    quote: getQuote,
    build: (quote, user, recipient) =>
      recipient
        ? buildGift(quote, user, recipient, { connection: rpc(), build: buildSwapTransaction })
        : buildSwapTransaction(quote, user),
    decimals: (mint) => tokenDecimals(mint, getTokenDecimals),
    simulate: (base64, wallet, expect, direction) => simulateAndCheck(rpc(), base64, wallet, expect, direction),
  };
}
