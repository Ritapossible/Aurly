/** Helpers shared by the API route handlers. Server only. */
import { NextResponse } from "next/server";
import { clientKey, createRateLimiter, type RateLimitResult } from "./rate-limit";
import type { ApiError } from "./api";

export function fail(status: number, error: string, headers?: Record<string, string>) {
  return NextResponse.json<ApiError>({ error }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/** Builds a per-client limiter for a route; returns a 429 response when the client is over it. */
export function routeLimiter(limit: number, windowMs: number) {
  const check = createRateLimiter({ limit, windowMs });
  return (request: Request): NextResponse | null => {
    const result: RateLimitResult = check(clientKey(request.headers));
    if (result.ok) return null;
    return fail(429, "Too many requests. Try again in a moment.", { "Retry-After": String(result.retryAfterSeconds) });
  };
}
