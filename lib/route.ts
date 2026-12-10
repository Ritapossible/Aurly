/** Helpers shared by the API route handlers. Server only. */
import { NextResponse } from "next/server";
import { clientKey, createRateLimiter, createSharedRateLimiter, sharedLimiterConfig } from "./rate-limit";
import type { ApiError } from "./api";

export function fail(status: number, error: string, headers?: Record<string, string>) {
  return NextResponse.json<ApiError>({ error }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/**
 * Builds a per-client limiter for a route; resolves to a 429 response when the client is over it.
 * Shared across instances when Upstash is configured, otherwise per instance.
 */
export function routeLimiter(name: string, limit: number, windowMs: number) {
  const local = createRateLimiter({ limit, windowMs });
  const config = sharedLimiterConfig();
  const shared = config ? createSharedRateLimiter({ name, limit, windowMs, ...config }) : null;
  return async (request: Request): Promise<NextResponse | null> => {
    const key = clientKey(request.headers);
    const result = (shared ? await shared(key) : null) ?? local(key);
    if (result.ok) return null;
    return fail(429, "Too many requests. Try again in a moment.", { "Retry-After": String(result.retryAfterSeconds) });
  };
}
