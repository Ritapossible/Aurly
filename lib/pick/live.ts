/** The live pick: real data sources wired into the engine, with a short in-process cache. */
import {
  getCoinsList,
  getGoldReference,
  getGoldTickerMints,
  getOnchainTokens,
  onchainSource,
} from "../coingecko";
import { getJupiterTokens, getQuote } from "../jupiter";
import { runPick } from "./engine";
import { goldPolicy } from "./policy";
import type { LiquidityRow, PickResult, PickSources } from "./types";

export function liveSources(): PickSources {
  return {
    onchainSource: onchainSource(),
    coinsList: getCoinsList,
    goldReference: getGoldReference,
    goldTickerMints: getGoldTickerMints,
    onchainTokens: getOnchainTokens,
    async liquidity(mints) {
      const tokens = await getJupiterTokens(mints);
      const rows = new Map<string, LiquidityRow>();
      for (const [mint, t] of tokens) rows.set(mint, { mint, decimals: t.decimals, liquidityUsd: t.liquidityUsd });
      return rows;
    },
    quote: getQuote,
  };
}

const TTL_MS = 60_000;
let cached: { at: number; result: PickResult } | null = null;
let inFlight: Promise<PickResult> | null = null;

/** The current pick, recomputed at most once a minute per server process. */
export async function currentPick(options: { fresh?: boolean } = {}): Promise<PickResult> {
  if (!options.fresh && cached && Date.now() - cached.at < TTL_MS) return cached.result;
  if (inFlight) return inFlight;
  inFlight = runPick(liveSources(), goldPolicy)
    .then((result) => {
      cached = { at: Date.now(), result };
      return result;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}
