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

const raw = process.env.NEXT_PUBLIC_DEMO_WALLET?.trim() ?? "";

/** A real wallet to show in the example, or null. Base58, 32 to 44 characters. */
export const DEMO_WALLET: string | null = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw) ? raw : null;
