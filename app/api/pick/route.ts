import { NextResponse } from "next/server";
import { buildPickResponse } from "@/lib/pick-response";
import type { ApiError, PickResponse } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const body = await buildPickResponse();
    return NextResponse.json<PickResponse>(body, {
      headers: { "Cache-Control": "public, max-age=15, stale-while-revalidate=45" },
    });
  } catch (error) {
    console.error("pick failed", error);
    return NextResponse.json<ApiError>({ error: "The live gold check is unavailable right now. Try again in a minute." }, { status: 503 });
  }
}
