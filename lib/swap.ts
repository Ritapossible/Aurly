/**
 * Prepares an unsigned USDC ↔ gold swap for the user's wallet. Server only; never signs.
 *
 * Nothing from the client is trusted beyond the wallet address, the direction and the amount:
 * the mint to buy comes from the live pick, token decimals come from Jupiter's token list, and
 * Jupiter's quote and transaction are both checked before they are returned.
 */
import { VersionedTransaction, type PublicKey } from "@solana/web3.js";
import { POLICY, SLIPPAGE_BPS, USDC_DECIMALS, USDC_MINT } from "./constants";
import { formatPercent } from "./pick/copy";
import { goldPolicy } from "./pick/policy";
import type { PickSnapshot } from "./pick/live";
import { parsePublicKey } from "./solana";
import { fromBaseUnits, gramsPerUnit, usdcBaseUnits } from "./units";
import type { JupiterQuote, SwapTransaction } from "./jupiter";
import type { SwapResponse } from "./api";

export { MIN_BUY_USD, MAX_BUY_USD } from "./constants";
import { GIFT_MAX_ACCOUNTS, MIN_BUY_USD, MAX_BUY_USD } from "./constants";

export interface SwapDeps {
  /** The pick to trade against; must be recent. */
  pick(): Promise<PickSnapshot>;
  quote(inputMint: string, outputMint: string, amount: bigint, options?: { maxAccounts?: number }): Promise<JupiterQuote>;
  /** With `recipient`, the gold goes to that wallet instead of the buyer's (lib/gift.ts). */
  build(quote: JupiterQuote, userPublicKey: string, recipient?: string): Promise<SwapTransaction>;
  /** The mint's decimals from a trusted source, or null if unknown. */
  decimals(mint: string): Promise<number | null>;
  /**
   * Runs the transaction in a simulation and refuses it unless the wallet's balances change
   * exactly as quoted (lib/simulate.ts). Throws SwapRejected or UnsafeSwapError.
   */
  simulate(
    base64: string,
    wallet: PublicKey,
    expect: { inMint: string; inAmount: bigint; outMint: string; minOut: bigint; recipient?: string },
    direction: "buy" | "sell",
  ): Promise<void>;
}

/** A request the server refuses, with the HTTP status and a sentence for the user. */
export class SwapRejected extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "SwapRejected";
  }
}

/** Jupiter returned something other than what was asked for. Never shown to the user as a trade. */
export class UnsafeSwapError extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "UnsafeSwapError";
  }
}

/** The quote must be exactly the trade requested, with no looser slippage than ours. */
export function checkQuote(quote: JupiterQuote, inputMint: string, outputMint: string, amount: bigint): void {
  if (quote.inputMint !== inputMint) throw new UnsafeSwapError(`Quote input mint ${quote.inputMint}, expected ${inputMint}`);
  if (quote.outputMint !== outputMint) throw new UnsafeSwapError(`Quote output mint ${quote.outputMint}, expected ${outputMint}`);
  if (quote.inAmount !== amount.toString()) throw new UnsafeSwapError(`Quote in amount ${quote.inAmount}, expected ${amount}`);
  if (!/^\d+$/.test(quote.outAmount) || BigInt(quote.outAmount) <= 0n) throw new UnsafeSwapError("Quote out amount is empty");
  if (!(quote.slippageBps <= SLIPPAGE_BPS)) throw new UnsafeSwapError(`Quote slippage ${quote.slippageBps} bps`);
  // The minimum the chain will accept must be the quote less our slippage, never lower.
  if (typeof quote.otherAmountThreshold !== "string" || !/^\d+$/.test(quote.otherAmountThreshold)) {
    throw new UnsafeSwapError("Quote minimum is missing");
  }
  const out = BigInt(quote.outAmount);
  const min = BigInt(quote.otherAmountThreshold);
  if (min <= 0n || min > out || min < (out * BigInt(10_000 - SLIPPAGE_BPS)) / 10_000n) {
    throw new UnsafeSwapError(`Quote minimum ${min} doesn't match ${out} less ${SLIPPAGE_BPS} bps`);
  }
}

/**
 * The transaction must be unsigned, paid for by the user's wallet, and need no signature but
 * theirs. Anything else would mean a third party is part of the trade.
 */
export function checkTransaction(base64: string, wallet: PublicKey): void {
  let tx: VersionedTransaction;
  try {
    tx = VersionedTransaction.deserialize(Buffer.from(base64, "base64"));
  } catch {
    throw new UnsafeSwapError("Swap transaction does not deserialize");
  }
  const { header, staticAccountKeys } = tx.message;
  if (!staticAccountKeys[0]?.equals(wallet)) throw new UnsafeSwapError("Fee payer is not the user's wallet");
  if (header.numRequiredSignatures !== 1) {
    throw new UnsafeSwapError(`Transaction needs ${header.numRequiredSignatures} signatures`);
  }
  if (tx.signatures.some((sig) => sig.some((byte) => byte !== 0))) {
    throw new UnsafeSwapError("Transaction arrived already signed");
  }
}

function field(body: unknown, key: string): unknown {
  return body && typeof body === "object" ? (body as Record<string, unknown>)[key] : undefined;
}

/**
 * The wallet a gift goes to, or null for a normal buy. Only a regular wallet address is accepted,
 * and never the buyer's own.
 */
function parseRecipient(value: unknown, wallet: PublicKey): PublicKey | null {
  if (value === undefined || value === null || value === "") return null;
  const recipient = parsePublicKey(value);
  if (!recipient) {
    if (parsePublicKey(value, { allowOffCurve: true })) {
      throw new SwapRejected(400, "Gold can only be sent to a regular Solana wallet address, not a program or smart wallet.");
    }
    throw new SwapRejected(400, "The recipient isn't a Solana wallet address. Check it and try again.");
  }
  if (recipient.equals(wallet)) throw new SwapRejected(400, "That's your own wallet. Turn off the gift to buy for yourself.");
  return recipient;
}

export async function prepareSwap(body: unknown, deps: SwapDeps): Promise<SwapResponse> {
  const wallet = parsePublicKey(field(body, "wallet"));
  if (!wallet) {
    if (parsePublicKey(field(body, "wallet"), { allowOffCurve: true })) {
      throw new SwapRejected(400, "Smart wallets aren't supported yet. Connect a regular Solana wallet such as Phantom or Solflare.");
    }
    throw new SwapRejected(400, "That isn't a Solana wallet address.");
  }
  const direction = field(body, "direction");
  if (direction !== "buy" && direction !== "sell") throw new SwapRejected(400, "direction must be buy or sell.");

  const recipient = parseRecipient(field(body, "recipient"), wallet);
  if (recipient && direction !== "buy") throw new SwapRejected(400, "Only buys can be sent to someone else.");

  if (direction === "buy") {
    const usd = Number(field(body, "usd"));
    if (!Number.isFinite(usd) || usd < MIN_BUY_USD || usd > MAX_BUY_USD) {
      throw new SwapRejected(400, `Buy between $${MIN_BUY_USD} and $${MAX_BUY_USD}.`);
    }
    const { result: pick } = await deps.pick();
    const winner = pick.winner;
    if (!winner) throw new SwapRejected(409, "No gold token passes every check right now, so nothing can be bought.");
    // The client never chooses what to buy. Naming any other token is refused, not quietly replaced.
    const asked = field(body, "mint");
    if (asked !== undefined && asked !== winner.mint) {
      throw new SwapRejected(409, `Aurly only buys the token that passes every check: ${winner.name}.`);
    }
    const usdPerGram = pick.reference.usdPerGram;

    const amount = usdcBaseUnits(usd);
    const quote = recipient
      ? await deps.quote(USDC_MINT, winner.mint, amount, { maxAccounts: GIFT_MAX_ACCOUNTS })
      : await deps.quote(USDC_MINT, winner.mint, amount);
    checkQuote(quote, USDC_MINT, winner.mint, amount);
    const grams = fromBaseUnits(quote.outAmount, winner.decimals) * gramsPerUnit(winner.unit);
    const cost = usd / (grams * usdPerGram) - 1;
    // Guard on the worst fill the chain will accept (the quote less slippage), so "at most 1% over
    // gold" holds for what actually executes, not just for the quote.
    const minGrams = fromBaseUnits(quote.otherAmountThreshold, winner.decimals) * gramsPerUnit(winner.unit);
    const maxCost = usd / (minGrams * usdPerGram) - 1;
    if (maxCost > POLICY.maxBuyCost) {
      throw new SwapRejected(
        409,
        `Buying $${usd} right now could cost up to ${formatPercent(maxCost)} more than gold's price. Try a smaller amount.`,
      );
    }
    const tx = recipient
      ? await deps.build(quote, wallet.toBase58(), recipient.toBase58())
      : await deps.build(quote, wallet.toBase58());
    checkTransaction(tx.swapTransaction, wallet);
    await deps.simulate(
      tx.swapTransaction,
      wallet,
      {
        inMint: USDC_MINT,
        inAmount: amount,
        outMint: winner.mint,
        minOut: BigInt(quote.otherAmountThreshold),
        ...(recipient ? { recipient: recipient.toBase58() } : {}),
      },
      "buy",
    );
    return {
      direction,
      mint: winner.mint,
      symbol: winner.symbol,
      unit: winner.unit,
      transaction: tx.swapTransaction,
      lastValidBlockHeight: tx.lastValidBlockHeight,
      usdIn: usd,
      usdOut: 0,
      tokensIn: quote.inAmount,
      tokensOut: quote.outAmount,
      grams,
      cost,
      maxCost,
      usdPerGram,
      warning: null,
      recipient: recipient?.toBase58() ?? null,
    };
  }

  // Sell: any allocated-gold product in the policy file, so holdings stay sellable if the pick changes.
  const { entry, quote, usdOut, grams, cost, usdPerGram } = await quoteSell(
    field(body, "mint"),
    field(body, "amount"),
    deps,
  );
  const tx = await deps.build(quote, wallet.toBase58());
  checkTransaction(tx.swapTransaction, wallet);
  await deps.simulate(
    tx.swapTransaction,
    wallet,
    { inMint: entry.mint, inAmount: BigInt(quote.inAmount), outMint: USDC_MINT, minOut: BigInt(quote.otherAmountThreshold) },
    "sell",
  );
  return {
    direction,
    mint: entry.mint,
    symbol: entry.symbol,
    unit: entry.unit,
    transaction: tx.swapTransaction,
    lastValidBlockHeight: tx.lastValidBlockHeight,
    usdIn: 0,
    usdOut,
    tokensIn: quote.inAmount,
    tokensOut: quote.outAmount,
    grams,
    cost,
    maxCost: 1 - fromBaseUnits(quote.otherAmountThreshold, USDC_DECIMALS) / (grams * usdPerGram),
    usdPerGram,
    recipient: null,
    // Selling is never blocked (you can always leave), but a poor price is said plainly.
    warning:
      cost > POLICY.maxSellCost
        ? `Selling this right now returns ${formatPercent(cost)} less than gold's price.`
        : null,
  };
}

/** What selling a gold amount would return, from a live quote. Shared by the swap and the preview. */
async function quoteSell(mintValue: unknown, rawAmount: unknown, deps: Pick<SwapDeps, "pick" | "quote" | "decimals">) {
  const entry = goldPolicy.tokens.find((t) => t.mint === mintValue && t.kind === "allocated_gold" && t.unit);
  if (!entry || !entry.unit) throw new SwapRejected(400, "That token can't be sold here.");
  if (typeof rawAmount !== "string" || !/^[1-9]\d{0,24}$/.test(rawAmount)) {
    throw new SwapRejected(400, "amount must be a positive whole number of base units.");
  }
  const decimals = await deps.decimals(entry.mint);
  if (decimals === null) throw new SwapRejected(409, "There's no route for that trade right now.");

  const { result: pick } = await deps.pick();
  const usdPerGram = pick.reference.usdPerGram;
  const amount = BigInt(rawAmount);
  const quote = await deps.quote(entry.mint, USDC_MINT, amount);
  checkQuote(quote, entry.mint, USDC_MINT, amount);
  const usdOut = fromBaseUnits(quote.outAmount, USDC_DECIMALS);
  const grams = fromBaseUnits(amount, decimals) * gramsPerUnit(entry.unit);
  const cost = 1 - usdOut / (grams * usdPerGram);
  return { entry: { ...entry, unit: entry.unit }, amount, quote, usdOut, grams, cost, usdPerGram };
}

export interface SellPreview {
  mint: string;
  symbol: string;
  grams: number;
  usdOut: number;
  /** Shortfall against CoinGecko's gold price, as a fraction (negative means above it). */
  cost: number;
  usdPerGram: number;
  warning: string | null;
}

/**
 * What selling would return right now, with no wallet and no transaction: for the sample
 * wallet, so a visitor can see the sell screen without connecting anything.
 */
export async function previewSell(
  mint: unknown,
  amount: unknown,
  deps: Pick<SwapDeps, "pick" | "quote" | "decimals">,
): Promise<SellPreview> {
  const q = await quoteSell(mint, amount, deps);
  return {
    mint: q.entry.mint,
    symbol: q.entry.symbol,
    grams: q.grams,
    usdOut: q.usdOut,
    cost: q.cost,
    usdPerGram: q.usdPerGram,
    warning: q.cost > POLICY.maxSellCost ? `Selling this right now returns ${formatPercent(q.cost)} less than gold's price.` : null,
  };
}
