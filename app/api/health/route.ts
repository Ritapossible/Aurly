/**
 * GET /api/health — configuration and pick-cache status, without calling any outside service.
 * Reports which data sources are in use, never keys or RPC URLs.
 * The pick fields describe the server instance that answered: on Vercel each instance keeps its own
 * cache, so another instance can show a different age. `pick.scope` says so in the response.
 */
import { NextResponse } from "next/server";
import { coinGeckoConfig } from "@/lib/env";
import { onchainSource } from "@/lib/coingecko";
import { jupiterPlan } from "@/lib/jupiter";
import { DISPLAY_MAX_AGE_MS, pickCacheStatus } from "@/lib/pick/live";
import { goldPolicy } from "@/lib/pick/policy";

export const dynamic = "force-dynamic";

export interface HealthResponse {
  ok: boolean;
  coingeckoPlan: "pro" | "demo" | "public";
  onchainSource: "coingecko" | "geckoterminal";
  rpc: "custom" | "public";
  jupiter: "keyed" | "keyless";
  policyVersion: number;
  pick: {
    /** Always "instance": these numbers come from the server instance that answered this request. */
    scope: "instance";
    lastGoodAt: string | null;
    ageSeconds: number | null;
    lastFailureAt: string | null;
    lastError: string | null;
  };
}

const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

export function GET() {
  const status = pickCacheStatus();
  const age = status.lastGoodAt === null ? null : Date.now() - status.lastGoodAt;
  // Healthy until a pick has been attempted and failed with nothing usable to show.
  const ok = status.lastFailureAt === null || (age !== null && age <= DISPLAY_MAX_AGE_MS);
  const body: HealthResponse = {
    ok,
    coingeckoPlan: coinGeckoConfig().plan,
    onchainSource: onchainSource(),
    rpc: process.env.SOLANA_RPC_URL?.trim() ? "custom" : "public",
    jupiter: jupiterPlan(),
    policyVersion: goldPolicy.version,
    pick: {
      scope: "instance",
      lastGoodAt: iso(status.lastGoodAt),
      ageSeconds: age === null ? null : Math.round(age / 1000),
      lastFailureAt: iso(status.lastFailureAt),
      lastError: status.lastError,
    },
  };
  return NextResponse.json(body, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
