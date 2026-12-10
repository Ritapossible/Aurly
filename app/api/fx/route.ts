/** GET /api/fx — units of each supported currency per US dollar, from CoinGecko. */
import { NextResponse, type NextRequest } from "next/server";
import { ATTRIBUTION } from "@/lib/constants";
import { getFxRates } from "@/lib/fx";
import { fail, routeLimiter } from "@/lib/route";
import type { FxResponse } from "@/lib/currency";

export const dynamic = "force-dynamic";

const limited = routeLimiter("fx", 60, 60_000);

export async function GET(request: NextRequest) {
  const tooMany = await limited(request);
  if (tooMany) return tooMany;
  try {
    const { rates, at } = await getFxRates();
    return NextResponse.json<FxResponse>(
      { rates, fetchedAt: new Date(at).toISOString(), attribution: ATTRIBUTION },
      { headers: { "Cache-Control": "public, max-age=300" } },
    );
  } catch (error) {
    console.error("fx failed", error);
    return fail(503, "Couldn't load exchange rates right now.");
  }
}
