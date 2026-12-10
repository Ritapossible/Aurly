/** Choosing how much gold to sell. Pure; safe anywhere. */

/** Parts of a holding the seller can choose. */
export const SELL_FRACTIONS = [0.25, 0.5, 1] as const;
export type SellFraction = (typeof SELL_FRACTIONS)[number];

/** Base units for a fraction of a holding, rounded down; all of it is exact. */
export function sellAmount(row: { amount: string }, fraction: SellFraction): bigint {
  const all = BigInt(row.amount);
  return fraction === 1 ? all : (all * BigInt(Math.round(fraction * 100))) / 100n;
}
