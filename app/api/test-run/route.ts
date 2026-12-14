/**
 * GET /api/test-run?usd=10&gift=1 — the whole buy path a real trade takes, run for a public mainnet
 * wallet that already holds USDC: live pick, Jupiter quote, transaction checks and a mainnet
 * simulation. Nothing is signed or sent. For people and agents who want to see Aurly work without
 * connecting a wallet. Logic in lib/test-run.ts; this handler only adapts HTTP.
 */
import { NextResponse, type NextRequest } from "next/server";
import { NotTradableError } from "@/lib/jupiter";
import { PickUnavailableError } from "@/lib/pick/live";
import { BUSY_MESSAGE, isRateLimited } from "@/lib/http";
import { fail, routeLimiter } from "@/lib/route";
import { SwapRejected, UnsafeSwapError } from "@/lib/swap";
import { liveSwapDeps } from "@/lib/swap-deps";
import { parseTestRunAmount, runTestBuy, type TestRunResponse } from "@/lib/test-run";

export const dynamic = "force-dynamic";
/** Quote, build and parallel simulations, the same as a real buy. */
export const maxDuration = 60;

/** Each run quotes and simulates on mainnet, so fewer per minute than reads. */
const limited = routeLimiter("test-run", 10, 60_000);

export async function GET(request: NextRequest) {
  const tooMany = await limited(request);
  if (tooMany) return tooMany;
  const params = request.nextUrl.searchParams;
  try {
    const usd = parseTestRunAmount(params.get("usd"));
    const gift = params.get("gift") === "1" || params.get("gift") === "true";
    const run = await runTestBuy(usd, { gift, deps: liveSwapDeps() });
    return NextResponse.json<TestRunResponse>(run, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof SwapRejected) return fail(error.status, error.message);
    if (error instanceof NotTradableError) return fail(409, "There's no route for that trade right now.");
    if (error instanceof PickUnavailableError) {
      return fail(503, "The live gold check is unavailable right now. Try again in a minute.");
    }
    if (error instanceof UnsafeSwapError) {
      console.error("test run refused: unexpected quote or transaction", error.message);
      return fail(502, "The swap route returned something unexpected, and the checks refused it. Try again.");
    }
    if (isRateLimited(error)) return fail(503, BUSY_MESSAGE, { "Retry-After": "30" });
    console.error("test run failed", error);
    return fail(503, "Couldn't run the test right now. Try again in a moment.");
  }
}
