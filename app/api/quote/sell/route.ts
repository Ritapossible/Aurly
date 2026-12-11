/**
 * GET /api/quote/sell?mint=&amount= — what selling a gold amount would return right now. No
 * wallet, no transaction: it lets the sample wallet show the sell screen read-only.
 */
import { NextResponse, type NextRequest } from "next/server";
import { tokenDecimals } from "@/lib/solana";
import { getQuote, getTokenDecimals, NotTradableError } from "@/lib/jupiter";
import { pickForDisplay } from "@/lib/pick/live";
import { BUSY_MESSAGE, isRateLimited } from "@/lib/http";
import { fail, routeLimiter } from "@/lib/route";
import { previewSell, SwapRejected, UnsafeSwapError, type SellPreview } from "@/lib/swap";

export const dynamic = "force-dynamic";

const limited = routeLimiter("quote-sell", 30, 60_000);

export async function GET(request: NextRequest) {
  const tooMany = await limited(request);
  if (tooMany) return tooMany;
  const params = request.nextUrl.searchParams;
  try {
    const preview = await previewSell(params.get("mint"), params.get("amount"), {
      pick: pickForDisplay,
      quote: getQuote,
      decimals: (mint) => tokenDecimals(mint, getTokenDecimals),
    });
    return NextResponse.json<SellPreview>(preview, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof SwapRejected) return fail(error.status, error.message);
    if (error instanceof NotTradableError) return fail(409, "There's no route for that trade right now.");
    if (error instanceof UnsafeSwapError) return fail(502, "The quote came back different from the request, so it wasn't used.");
    if (isRateLimited(error)) return fail(503, BUSY_MESSAGE, { "Retry-After": "30" });
    console.error("sell preview failed", error);
    return fail(503, "Couldn't get a price right now. Try again in a moment.");
  }
}
