/** GET /api/pick — the current pick, the full rejection log, and the offer sentence. */
import { NextResponse } from "next/server";
import { buildPickResponse } from "@/lib/pick-response";
import { fail } from "@/lib/route";
import type { PickResponse } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const body = await buildPickResponse();
    return NextResponse.json<PickResponse>(body, {
      headers: {
        "Cache-Control": body.stale ? "no-store" : "public, max-age=15, s-maxage=30, stale-while-revalidate=60",
        // Public data: any wallet or app may ask which Solana gold is real.
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    console.error("pick failed", error);
    return fail(503, "The live gold check is unavailable right now. Try again in a minute.");
  }
}
