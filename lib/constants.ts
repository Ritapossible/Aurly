/** Mints, units and the pick policy's thresholds. Change a threshold here and in docs/DECISIONS.md. */

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDC_DECIMALS = 6;

/** CoinGecko's real-world-asset id for gold. Its price is USD per troy ounce. */
export const GOLD_RWA_ID = "gold";

export const GRAMS_PER_TROY_OUNCE = 31.1034768;

/** A paperclip weighs about a gram. The maths uses exactly one gram. */
export const PAPERCLIP_GRAMS = 1;

/** The smallest and largest buy the server prepares, in USD. */
export const MIN_BUY_USD = 1;
export const MAX_BUY_USD = 500;

/** The amount one tap of "Fill it" spends, in USD. */
export const STEP_USD = 10;

export const POLICY = {
  /** A token's price per unit must be within this fraction of the gold reference. */
  trackingTolerance: 0.02,
  /** All-in cost of buying, against the reference price, must not exceed this fraction. */
  maxBuyCost: 0.01,
  /** All-in loss of selling the same amount straight back must not exceed this fraction. */
  maxSellCost: 0.01,
  /** Jupiter's routable liquidity for the token must be at least this, in USD. */
  minLiquidityUsd: 100_000,
} as const;

export const SLIPPAGE_BPS = 50;

export const ATTRIBUTION = "Data by CoinGecko API";

/** Jupiter routes for gifts use fewer accounts, leaving room to open the recipient's gold account. */
export const GIFT_MAX_ACCOUNTS = 48;
