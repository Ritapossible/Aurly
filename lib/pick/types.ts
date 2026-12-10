/** Types shared by the pick engine, the API routes and the client. All results are JSON-safe. */
import type { GoldKind } from "./policy";
import type { GoldUnit } from "../units";

export interface CoinRow {
  id: string;
  symbol: string;
  name: string;
  platforms: Record<string, string | null>;
}

export interface OnchainRow {
  address: string;
  name: string;
  symbol: string;
  priceUsd: number | null;
  reserveUsd: number | null;
}

export interface LiquidityRow {
  mint: string;
  decimals: number;
  liquidityUsd: number | null;
}

export interface QuoteRow {
  inAmount: string;
  outAmount: string;
}

/** Everything the pick reads from the outside world. Injected so the engine is testable. */
export interface PickSources {
  onchainSource: "coingecko" | "geckoterminal";
  coinsList(): Promise<CoinRow[]>;
  goldReference(): Promise<{ usdPerTroyOunce: number; lastUpdated: string | null }>;
  /** Solana addresses CoinGecko's RWA tickers map to gold, or null when unavailable. */
  goldTickerMints(): Promise<Set<string> | null>;
  onchainTokens(mints: string[]): Promise<Map<string, OnchainRow>>;
  liquidity(mints: string[]): Promise<Map<string, LiquidityRow>>;
  /** Exact-in quote; must throw NotTradableError-like errors (name "NotTradableError") when no route exists. */
  quote(inputMint: string, outputMint: string, amount: bigint): Promise<QuoteRow>;
}

export type Stage = "priced" | "issuer" | "policy" | "tracking" | "depth" | "review";

export interface Rejection {
  mint: string;
  name: string;
  symbol: string;
  stage: Stage;
  reason: string;
  issuer: string | null;
  source: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
}

export interface Survivor {
  mint: string;
  name: string;
  symbol: string;
  issuer: string;
  source: string;
  kind: GoldKind;
  unit: GoldUnit;
  decimals: number;
  priceUsd: number;
  liquidityUsd: number;
  /** Signed: token price per gram against the reference, as a fraction. */
  trackingGap: number;
  step: {
    usdIn: number;
    tokensOut: number;
    gramsOut: number;
    buyCost: number;
    sellCost: number;
  };
}

export interface PickResult {
  generatedAt: string;
  reference: {
    usdPerTroyOunce: number;
    usdPerGram: number;
    lastUpdated: string | null;
  };
  candidates: number;
  dust: { count: number; line: string };
  /** Named rejections, in a stable order: issuer-backed tokens first, then unknown look-alikes. */
  rejected: Rejection[];
  survivors: Survivor[];
  winner: Survivor | null;
  /** True when one or no token survived, so the "most gold per dollar" rule decided nothing. */
  rankingIdle: boolean;
  checks: {
    issuer: "coingecko-rwa-tickers" | "policy-file";
    onchain: "coingecko" | "geckoterminal";
    policyVersion: number;
  };
  warnings: string[];
}
