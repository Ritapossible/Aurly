/** Conversions between base units, grams and dollars. Pure functions; safe on client and server. */
import { GRAMS_PER_TROY_OUNCE, USDC_DECIMALS } from "./constants";

export type GoldUnit = "troy_oz" | "gram";

export function gramsPerUnit(unit: GoldUnit): number {
  return unit === "troy_oz" ? GRAMS_PER_TROY_OUNCE : 1;
}

export function usdPerGram(usdPerTroyOunce: number): number {
  return usdPerTroyOunce / GRAMS_PER_TROY_OUNCE;
}

/** Whole-token amount from base units, e.g. "2661" with 6 decimals → 0.002661. */
export function fromBaseUnits(amount: string | bigint, decimals: number): number {
  const value = typeof amount === "bigint" ? amount : BigInt(amount);
  const scale = 10n ** BigInt(decimals);
  const whole = value / scale;
  const fraction = value % scale;
  return Number(whole) + Number(fraction) / Number(scale);
}

/** Base units from a whole-token amount, rounded down. */
export function toBaseUnits(amount: number, decimals: number): bigint {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError(`Invalid amount: ${amount}`);
  const [whole = "0", fraction = ""] = amount.toFixed(decimals).split(".");
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, "0") || "0");
}

export function usdcBaseUnits(usd: number): bigint {
  return toBaseUnits(usd, USDC_DECIMALS);
}

export function tokensToGrams(tokens: number, unit: GoldUnit): number {
  return tokens * gramsPerUnit(unit);
}

export function gramsToTokens(grams: number, unit: GoldUnit): number {
  return grams / gramsPerUnit(unit);
}
