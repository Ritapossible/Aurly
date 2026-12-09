/**
 * The read-only example shown by "See an example" (and /?demo=1): Ada in Lagos, saving toward a
 * 4 g ring every Friday. Prices in it are live; the grams are an example unless
 * NEXT_PUBLIC_DEMO_WALLET names a real wallet, whose gold is then read from Solana.
 */
import type { Goal } from "./goals";

export const DEMO_NAME = "Ada";
export const DEMO_PLACE = "Lagos";

/** Example grams saved so far (an illustration, labelled as one on screen). */
export const DEMO_GRAMS = 1.6;

export const DEMO_GOAL: Goal = {
  item: "ring",
  label: "A gold ring",
  grams: 4,
  day: "Friday",
  createdAt: "2026-08-21T09:00:00.000Z",
};

/** Looks like a Solana address: base58, 32 to 44 characters. The server checks it properly. */
export function isWalletAddress(value: unknown): value is string {
  return typeof value === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);
}

const raw = process.env.NEXT_PUBLIC_DEMO_WALLET?.trim() ?? "";

/**
 * The sample wallet: a real wallet shown read-only, or null for the illustrated example. Set
 * NEXT_PUBLIC_DEMO_WALLET to a wallet that bought through Aurly (its trades are public on /proof).
 * Any wallet can also be viewed read-only with /?wallet=<address>.
 */
export const DEMO_WALLET: string | null = isWalletAddress(raw) ? raw : null;
