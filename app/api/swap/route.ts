/**
 * POST /api/swap — an unsigned USDC ↔ gold swap transaction for the user's wallet.
 * The server re-checks the price against CoinGecko's gold reference at the user's exact amount
 * just before building, and never signs anything.
 */
import { NextResponse, type NextRequest } from "next/server";
import { POLICY, USDC_DECIMALS, USDC_MINT } from "@/lib/constants";
import { buildSwapTransaction, getQuote, NotTradableError } from "@/lib/jupiter";
import { currentPick } from "@/lib/pick/live";
import { goldPolicy } from "@/lib/pick/policy";
import { formatPercent } from "@/lib/pick/copy";
import { parsePublicKey } from "@/lib/solana";
import { fromBaseUnits, gramsPerUnit, usdcBaseUnits } from "@/lib/units";
import type { ApiError, SwapResponse } from "@/lib/api";

export const dynamic = "force-dynamic";

const MIN_BUY_USD = 1;
const MAX_BUY_USD = 500;

function fail(status: number, error: string) {
  return NextResponse.json<ApiError>({ error }, { status });
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail(400, "Send JSON.");
  }

  const wallet = parsePublicKey(body.wallet);
  if (!wallet) return fail(400, "That isn't a Solana wallet address.");
  const direction = body.direction;
  if (direction !== "buy" && direction !== "sell") return fail(400, "direction must be buy or sell.");

  try {
    const pick = await currentPick();
    const usdPerGram = pick.reference.usdPerGram;

    if (direction === "buy") {
      const usd = Number(body.usd);
      if (!Number.isFinite(usd) || usd < MIN_BUY_USD || usd > MAX_BUY_USD) {
        return fail(400, `Buy between $${MIN_BUY_USD} and $${MAX_BUY_USD}.`);
      }
      const winner = pick.winner;
      if (!winner) return fail(409, "No gold token passes every check right now, so nothing can be bought.");

      const quote = await getQuote(USDC_MINT, winner.mint, usdcBaseUnits(usd));
      const tokens = fromBaseUnits(quote.outAmount, winner.decimals);
      const grams = tokens * gramsPerUnit(winner.unit);
      const cost = usd / (grams * usdPerGram) - 1;
      if (cost > POLICY.maxBuyCost) {
        return fail(409, `Buying $${usd} right now would cost ${formatPercent(cost)} more than gold's price. Try a smaller amount.`);
      }
      const tx = await buildSwapTransaction(quote, wallet.toBase58());
      return NextResponse.json<SwapResponse>({
        direction,
        mint: winner.mint,
        symbol: winner.symbol,
        transaction: tx.swapTransaction,
        lastValidBlockHeight: tx.lastValidBlockHeight,
        usdIn: usd,
        usdOut: 0,
        tokensIn: quote.inAmount,
        tokensOut: quote.outAmount,
        grams,
        cost,
        usdPerGram,
      });
    }

    // Sell: any allocated-gold product in the policy file, so holdings stay sellable if the pick changes.
    const entry = goldPolicy.tokens.find((t) => t.mint === body.mint && t.kind === "allocated_gold" && t.unit);
    if (!entry || !entry.unit) return fail(400, "That token can't be sold here.");
    if (typeof body.amount !== "string" || !/^[1-9]\d{0,24}$/.test(body.amount)) {
      return fail(400, "amount must be a positive whole number of base units.");
    }
    const decimals = Number(body.decimals);
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 12) return fail(400, "decimals is invalid.");

    const quote = await getQuote(entry.mint, USDC_MINT, BigInt(body.amount));
    const usdOut = fromBaseUnits(quote.outAmount, USDC_DECIMALS);
    const grams = fromBaseUnits(body.amount, decimals) * gramsPerUnit(entry.unit);
    const cost = 1 - usdOut / (grams * usdPerGram);
    const tx = await buildSwapTransaction(quote, wallet.toBase58());
    return NextResponse.json<SwapResponse>({
      direction,
      mint: entry.mint,
      symbol: entry.symbol,
      transaction: tx.swapTransaction,
      lastValidBlockHeight: tx.lastValidBlockHeight,
      usdIn: 0,
      usdOut,
      tokensIn: quote.inAmount,
      tokensOut: quote.outAmount,
      grams,
      cost,
      usdPerGram,
    });
  } catch (error) {
    if (error instanceof NotTradableError) return fail(409, "There's no route for that trade right now.");
    console.error("swap failed", error);
    return fail(503, "Couldn't prepare the transaction. Try again in a moment.");
  }
}
