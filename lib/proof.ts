/**
 * Proof transactions: real mainnet buys and sells made through Aurly, listed on /proof.
 * `summarizeTransaction` reads what a confirmed transaction actually did to the signer's balances,
 * so a recorded entry can't claim more than the chain shows.
 */
import { USDC_DECIMALS } from "./constants";
import { fromBaseUnits, gramsPerUnit, type GoldUnit } from "./units";

export interface ProofTx {
  signature: string;
  type: "buy" | "sell";
  /** USD spent (buy) or received (sell), from the stablecoin balance change. */
  usd: number;
  grams: number;
  /** ISO date-time of the block. */
  date: string;
  mint?: string;
  symbol?: string;
  note?: string;
  /** For a gift: the wallet the gold was sent to. The signer paid; this wallet received the gold. */
  recipient?: string;
}

export interface ProofFile {
  $comment?: string;
  transactions: ProofTx[];
}

/** The parts of a jsonParsed `getTransaction` result this module reads. */
export interface ParsedTxLike {
  blockTime?: number | null;
  meta: {
    err: unknown;
    preTokenBalances?: TokenBalanceLike[] | null;
    postTokenBalances?: TokenBalanceLike[] | null;
  } | null;
  transaction: {
    signatures: string[];
    message: { accountKeys: Array<{ pubkey: unknown; signer?: boolean } | string> };
  };
}

interface TokenBalanceLike {
  mint: string;
  owner?: string;
  uiTokenAmount: { amount: string; decimals: number };
}

export interface GoldMint {
  mint: string;
  symbol: string;
  unit: GoldUnit;
}

export class ProofError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProofError";
  }
}

function keyString(key: { pubkey: unknown } | string): string {
  if (typeof key === "string") return key;
  const pubkey = key.pubkey as { toBase58?: () => string } | string;
  return typeof pubkey === "string" ? pubkey : (pubkey.toBase58?.() ?? String(pubkey));
}

/** Net change in base units of one mint across all of `owner`'s token accounts. */
function ownerDelta(tx: ParsedTxLike, owner: string, mint: string): { delta: bigint; decimals: number | null } {
  let delta = 0n;
  let decimals: number | null = null;
  for (const [list, sign] of [
    [tx.meta?.postTokenBalances ?? [], 1n],
    [tx.meta?.preTokenBalances ?? [], -1n],
  ] as const) {
    for (const b of list) {
      if (b.mint !== mint || b.owner !== owner) continue;
      delta += sign * BigInt(b.uiTokenAmount.amount);
      decimals = b.uiTokenAmount.decimals;
    }
  }
  return { delta, decimals };
}

/**
 * What a swap did for its fee payer: which gold mint moved, in which direction, how many grams,
 * and how many dollars of stablecoin went the other way.
 */
export function summarizeTransaction(
  tx: ParsedTxLike,
  options: { gold: GoldMint[]; stableMints: string[] },
): ProofTx {
  if (!tx.meta) throw new ProofError("The transaction has no status metadata.");
  if (tx.meta.err) throw new ProofError("The transaction failed onchain.");
  const signature = tx.transaction.signatures[0];
  const first = tx.transaction.message.accountKeys[0];
  if (!signature || !first) throw new ProofError("The transaction is missing its signature or fee payer.");
  const payer = keyString(first);

  const moved = options.gold
    .map((g) => ({ g, ...ownerDelta(tx, payer, g.mint) }))
    .filter((x) => x.delta !== 0n && x.decimals !== null);
  if (moved.length === 0) return summarizeGift(tx, payer, signature, options);
  if (moved.length !== 1) {
    throw new ProofError(
      moved.length === 0 ? "No allocated gold moved in the signer's wallet." : "More than one gold token moved.",
    );
  }
  const gold = moved[0]!;
  const type = gold.delta > 0n ? "buy" : "sell";
  const grams = fromBaseUnits(gold.delta < 0n ? -gold.delta : gold.delta, gold.decimals!) * gramsPerUnit(gold.g.unit);

  let usd = 0;
  for (const mint of options.stableMints) {
    const { delta, decimals } = ownerDelta(tx, payer, mint);
    if (delta === 0n) continue;
    if ((type === "buy" && delta > 0n) || (type === "sell" && delta < 0n)) {
      throw new ProofError("The stablecoin moved the same way as the gold, so this isn't a simple swap.");
    }
    usd += fromBaseUnits(delta < 0n ? -delta : delta, decimals ?? USDC_DECIMALS);
  }
  if (usd === 0) throw new ProofError("No stablecoin moved in the signer's wallet.");

  return {
    signature,
    type,
    usd: Math.round(usd * 1e6) / 1e6,
    grams,
    date: new Date((tx.blockTime ?? 0) * 1000).toISOString(),
    mint: gold.g.mint,
    symbol: gold.g.symbol,
  };
}

/**
 * A gift: the signer's stablecoin paid for gold that landed in one other wallet. Exactly one owner
 * other than the signer may gain gold (the pools a route passes through only give it out).
 */
function summarizeGift(
  tx: ParsedTxLike,
  payer: string,
  signature: string,
  options: { gold: GoldMint[]; stableMints: string[] },
): ProofTx {
  const gains: { g: GoldMint; owner: string; delta: bigint; decimals: number }[] = [];
  for (const g of options.gold) {
    const owners = new Set(
      [...(tx.meta?.preTokenBalances ?? []), ...(tx.meta?.postTokenBalances ?? [])]
        .filter((b) => b.mint === g.mint && b.owner && b.owner !== payer)
        .map((b) => b.owner!),
    );
    for (const owner of owners) {
      const { delta, decimals } = ownerDelta(tx, owner, g.mint);
      if (delta > 0n && decimals !== null) gains.push({ g, owner, delta, decimals });
    }
  }
  if (gains.length !== 1) {
    throw new ProofError(
      gains.length === 0 ? "No allocated gold moved in the signer's wallet." : "Gold arrived in more than one other wallet.",
    );
  }
  const gift = gains[0]!;
  let usd = 0;
  for (const mint of options.stableMints) {
    const { delta, decimals } = ownerDelta(tx, payer, mint);
    if (delta > 0n) throw new ProofError("The signer received stablecoin, so this isn't a gift.");
    usd += fromBaseUnits(-delta, decimals ?? USDC_DECIMALS);
  }
  if (usd === 0) throw new ProofError("No stablecoin moved in the signer's wallet.");
  return {
    signature,
    type: "buy",
    usd: Math.round(usd * 1e6) / 1e6,
    grams: fromBaseUnits(gift.delta, gift.decimals) * gramsPerUnit(gift.g.unit),
    date: new Date((tx.blockTime ?? 0) * 1000).toISOString(),
    mint: gift.g.mint,
    symbol: gift.g.symbol,
    recipient: gift.owner,
  };
}

/** Adds or replaces an entry (by signature) and keeps the list in date order. */
export function upsertProof(file: ProofFile, entry: ProofTx): ProofFile {
  const rest = file.transactions.filter((t) => t.signature !== entry.signature);
  const transactions = [...rest, entry].sort((a, b) => a.date.localeCompare(b.date));
  return { ...file, transactions };
}
