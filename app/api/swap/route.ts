/**
 * POST /api/swap — an unsigned USDC ↔ gold swap transaction for the user's wallet.
 * Logic and safety checks live in lib/swap.ts; this handler only adapts HTTP.
 */
import { NextResponse, type NextRequest } from "next/server";
import { buildSwapTransaction, getQuote, getTokenDecimals, NotTradableError } from "@/lib/jupiter";
import { pickForTrade, PickUnavailableError } from "@/lib/pick/live";
import { BUSY_MESSAGE, isRateLimited } from "@/lib/http";
import { fail, routeLimiter } from "@/lib/route";
import { prepareSwap, SwapRejected, UnsafeSwapError } from "@/lib/swap";
import { simulateAndCheck } from "@/lib/simulate";
import { buildGift } from "@/lib/gift";
import { rpc, tokenDecimals } from "@/lib/solana";
import type { SwapResponse } from "@/lib/api";

export const dynamic = "force-dynamic";
/** Quote, build and several parallel simulations; the browser gives up at 55 seconds. */
export const maxDuration = 60;

const limited = routeLimiter("swap", 20, 60_000);
const MAX_BODY_BYTES = 2_048;

export async function POST(request: NextRequest) {
  const tooMany = await limited(request);
  if (tooMany) return tooMany;

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return fail(413, "Request too large.");
    body = JSON.parse(text);
  } catch {
    return fail(400, "Send JSON.");
  }

  try {
    const swap = await prepareSwap(body, {
      pick: pickForTrade,
      quote: getQuote,
      build: (quote, user, recipient) =>
        recipient
          ? buildGift(quote, user, recipient, { connection: rpc(), build: buildSwapTransaction })
          : buildSwapTransaction(quote, user),
      decimals: (mint) => tokenDecimals(mint, getTokenDecimals),
      simulate: (base64, wallet, expect, direction) => simulateAndCheck(rpc(), base64, wallet, expect, direction),
    });
    return NextResponse.json<SwapResponse>(swap, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof SwapRejected) return fail(error.status, error.message);
    if (error instanceof NotTradableError) return fail(409, "There's no route for that trade right now.");
    if (error instanceof PickUnavailableError) {
      return fail(503, "The live gold check is unavailable, so nothing can be traded right now. Try again in a minute.");
    }
    if (error instanceof UnsafeSwapError) {
      console.error("swap refused: unexpected quote or transaction", error.message);
      return fail(502, "The swap route returned something unexpected, so it wasn't used. Try again.");
    }
    if (isRateLimited(error)) return fail(503, BUSY_MESSAGE, { "Retry-After": "30" });
    console.error("swap failed", error);
    return fail(503, "Couldn't prepare the transaction. Try again in a moment.");
  }
}
