/**
 * What this browser bought, per wallet. This is the only source of "You paid": wallet-wide PnL
 * would include gold bought anywhere else. Stored in localStorage; nothing leaves the browser.
 */

export interface LedgerEntry {
  signature: string;
  type: "buy" | "sell";
  mint: string;
  grams: number;
  usd: number;
  at: string;
}

export interface Ledger {
  /** Grams this browser believes the wallet holds through Aurly. */
  grams: number;
  /** Cost basis of those grams, in USD. */
  usdPaid: number;
  entries: LedgerEntry[];
}

const empty = (): Ledger => ({ grams: 0, usdPaid: 0, entries: [] });
const key = (wallet: string) => `aurly.ledger.v1.${wallet}`;

export function readLedger(wallet: string): Ledger {
  if (typeof window === "undefined") return empty();
  try {
    const raw = window.localStorage.getItem(key(wallet));
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Ledger;
    return typeof parsed.grams === "number" && typeof parsed.usdPaid === "number" && Array.isArray(parsed.entries)
      ? parsed
      : empty();
  } catch {
    return empty();
  }
}

function write(wallet: string, ledger: Ledger): Ledger {
  window.localStorage.setItem(key(wallet), JSON.stringify(ledger));
  return ledger;
}

export function recordBuy(wallet: string, entry: Omit<LedgerEntry, "type">): Ledger {
  const ledger = readLedger(wallet);
  return write(wallet, {
    grams: ledger.grams + entry.grams,
    usdPaid: ledger.usdPaid + entry.usd,
    entries: [...ledger.entries, { ...entry, type: "buy" as const }].slice(-200),
  });
}

/** Selling reduces the cost basis in proportion to the grams sold. */
export function recordSell(wallet: string, entry: Omit<LedgerEntry, "type">): Ledger {
  const ledger = readLedger(wallet);
  const fraction = ledger.grams > 0 ? Math.min(1, entry.grams / ledger.grams) : 1;
  return write(wallet, {
    grams: Math.max(0, ledger.grams * (1 - fraction)),
    usdPaid: Math.max(0, ledger.usdPaid * (1 - fraction)),
    entries: [...ledger.entries, { ...entry, type: "sell" as const }].slice(-200),
  });
}

/**
 * "You paid" is only shown when the browser's record matches what the wallet actually holds
 * (within 2%). Otherwise the wallet holds gold from elsewhere and the figure would mislead.
 */
export function costBasisFor(ledger: Ledger, chainGrams: number): number | null {
  if (ledger.grams <= 0 || chainGrams <= 0) return null;
  return Math.abs(ledger.grams / chainGrams - 1) <= 0.02 ? ledger.usdPaid : null;
}
