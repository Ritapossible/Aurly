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
}

export interface SwapResponse {
  direction: "buy" | "sell";
  mint: string;
  symbol: string;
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
  usdPerGram: number;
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
