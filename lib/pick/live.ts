/**
 * The live pick: real data sources wired into the engine, behind a cache that keeps the last good
 * result. Showing a pick a few minutes old is fine; trading on one is not, so each caller states
 * how old a result it will accept.
 */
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

/** Recompute when the cached result is older than this. */
export const REFRESH_AFTER_MS = 60_000;
/** Pages may show a result this old when a refresh fails (with "checked N minutes ago"). */
export const DISPLAY_MAX_AGE_MS = 15 * 60_000;
/** A trade is only prepared against a result at most this old. */
export const TRADE_MAX_AGE_MS = 2 * 60_000;
/** After a failed refresh, wait this long before trying again, serving the last good result. */
export const RETRY_AFTER_FAILURE_MS = 20_000;

export interface PickSnapshot {
  result: PickResult;
  /** When the result was computed, in epoch ms. */
  at: number;
  /** True when a refresh was due but failed, so this is the last good result. */
  stale: boolean;
}

export interface PickCacheStatus {
  lastGoodAt: number | null;
  lastFailureAt: number | null;
  lastError: string | null;
}

export class PickUnavailableError extends Error {
  constructor(readonly reason: unknown) {
    super("The live gold check is unavailable");
    this.name = "PickUnavailableError";
  }
}

interface Good {
  at: number;
  result: PickResult;
}

/** A cache around any pick computation. Exported for tests; the app uses the shared instance below. */
export function createPickCache(compute: () => Promise<PickResult>, now: () => number = Date.now) {
  let good: Good | null = null;
  let inFlight: Promise<Good> | null = null;
  let lastFailureAt: number | null = null;
  let lastError: string | null = null;

  function refresh(): Promise<Good> {
    inFlight ??= compute()
      .then((result) => {
        good = { at: now(), result };
        lastError = null;
        return good;
      })
      .catch((error: unknown) => {
        lastFailureAt = now();
        lastError = error instanceof Error ? error.message : String(error);
        throw error;
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  }

  function lastGood(maxAgeMs: number): PickSnapshot | null {
    return good && now() - good.at <= maxAgeMs ? { ...good, stale: true } : null;
  }

  async function get(options: { maxAgeMs: number; fresh?: boolean }): Promise<PickSnapshot> {
    const t = now();
    if (!options.fresh && good && t - good.at < REFRESH_AFTER_MS) return { ...good, stale: false };

    // Failed a moment ago: don't hammer the APIs; serve the last good result if it's young enough.
    const coolingDown = lastFailureAt !== null && t - lastFailureAt < RETRY_AFTER_FAILURE_MS;
    const fallback = lastGood(options.maxAgeMs);
    if (coolingDown && !options.fresh && fallback) return fallback;

    try {
      return { ...(await refresh()), stale: false };
    } catch (error) {
      const after = lastGood(options.maxAgeMs);
      if (after) return after;
      throw new PickUnavailableError(error);
    }
  }

  function status(): PickCacheStatus {
    return { lastGoodAt: good?.at ?? null, lastFailureAt, lastError };
  }

  return { get, status };
}

const shared = createPickCache(() => runPick(liveSources(), goldPolicy));

/** The pick for showing on a page or in the API. Up to 15 minutes old when sources are failing. */
export function pickForDisplay(): Promise<PickSnapshot> {
  return shared.get({ maxAgeMs: DISPLAY_MAX_AGE_MS });
}

/** The pick for preparing a trade. Never older than two minutes. */
export function pickForTrade(): Promise<PickSnapshot> {
  return shared.get({ maxAgeMs: TRADE_MAX_AGE_MS });
}

export function pickCacheStatus(): PickCacheStatus {
  return shared.status();
}
