/**
 * GET/POST /api/actions/buy — the weekly buy as a standard Solana Action endpoint.
 * GET describes the buy from the live pick; POST returns the same unsigned, simulated transaction
 * as /api/swap. Logic lives in lib/actions.ts and lib/swap.ts; this handler only wires real sources.
 */
import { buildSwapTransaction, getQuote, getTokenDecimals } from "@/lib/jupiter";
import { pickForDisplay, pickForTrade } from "@/lib/pick/live";
import { routeLimiter } from "@/lib/route";
import { simulateAndCheck } from "@/lib/simulate";
import { rpc, tokenDecimals } from "@/lib/solana";
import { actionOptions, describeBuy, limitAction, postBuy, ACTIONS_CORS_HEADERS } from "@/lib/actions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const limitedGet = routeLimiter("action-get", 60, 60_000);
// Same budget as /api/swap: each POST quotes, builds and simulates.
const limitedPost = routeLimiter("swap", 20, 60_000);

export async function GET(request: Request) {
  const tooMany = await limitAction(request, limitedGet);
  if (tooMany) return tooMany;
  const snapshot = await pickForDisplay().catch(() => null);
  return new Response(JSON.stringify(describeBuy(snapshot, new URL(request.url).origin)), {
    headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=15, s-maxage=30", ...ACTIONS_CORS_HEADERS },
  });
}

export async function POST(request: Request) {
  const tooMany = await limitAction(request, limitedPost);
  if (tooMany) return tooMany;
  return postBuy(request, {
    pick: pickForTrade,
    quote: getQuote,
    build: buildSwapTransaction,
    decimals: (mint) => tokenDecimals(mint, getTokenDecimals),
    simulate: (base64, wallet, expect, direction) => simulateAndCheck(rpc(), base64, wallet, expect, direction),
  });
}

export function OPTIONS() {
  return actionOptions();
}
