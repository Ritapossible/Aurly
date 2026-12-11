/** Response shapes shared by the API routes and the client. JSON-safe. */
import type { PickResult } from "./pick/types";

export interface WinnerInfo {
  canMint: boolean | null;
  canFreeze: boolean | null;
  holders: number | null;
}

export interface PickResponse {
  pick: PickResult;
  /** "A gram of gold is $121 right now. Ten dollars fills a paperclip to 8.3%." or null. */
  offer: string | null;
  stepUsd: number;
  winnerInfo: WinnerInfo | null;
  attribution: string;
  /** When the pick was computed (ISO). */
  checkedAt: string;
  /** True when live sources are failing and this is the last good result (at most 15 minutes old). */
  stale: boolean;
}

export interface SwapResponse {
  direction: "buy" | "sell";
  mint: string;
  symbol: string;
  /** What one token is, so the client can turn the chain's balance change into grams. */
  unit: "troy_oz" | "gram";
  /** Base64 unsigned versioned transaction. */
  transaction: string;
  lastValidBlockHeight: number;
  usdIn: number;
  usdOut: number;
  tokensIn: string;
  tokensOut: string;
  grams: number;
  /** All-in cost against CoinGecko's gold price, as a fraction. */
  cost: number;
  /** The same against the worst fill the chain will accept (the quote less slippage). */
  maxCost: number;
  usdPerGram: number;
  /** A plain sentence when a sell would return noticeably less than gold's price; otherwise null. */
  warning: string | null;
  /** For a gift, the wallet the gold goes to; null when it goes to the buyer. */
  recipient: string | null;
}

export interface HoldingsResponse {
  wallet: string;
  sol: number;
  usdc: number;
  gold: Array<{
    mint: string;
    symbol: string;
    name: string;
    amount: string;
    decimals: number;
    grams: number;
    worthUsd: number;
  }>;
  usdPerGram: number;
}

export interface ApiError {
  error: string;
}
