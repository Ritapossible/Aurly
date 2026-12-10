/**
 * Rate limits. With UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN set, every server
 * instance shares one count in Redis (a fixed window per route and client). Without them, or if
 * Redis doesn't answer within a moment, each instance keeps its own sliding-window count in memory:
 * a brake on abuse, not an exact quota.
 */

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  /** Seconds until another request is allowed, when not ok. */
  retryAfterSeconds: number;
}

export function createRateLimiter(options: { limit: number; windowMs: number; maxKeys?: number }, now: () => number = Date.now) {
  const { limit, windowMs, maxKeys = 10_000 } = options;
  const hits = new Map<string, number[]>();

  function prune(t: number) {
    for (const [key, times] of hits) {
      const kept = times.filter((x) => t - x < windowMs);
      if (kept.length === 0) hits.delete(key);
      else hits.set(key, kept);
    }
  }

  return function check(key: string): RateLimitResult {
    const t = now();
    if (hits.size >= maxKeys) prune(t);
    const recent = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      const retryAfterSeconds = Math.max(1, Math.ceil((recent[0]! + windowMs - t) / 1000));
      return { ok: false, remaining: 0, retryAfterSeconds };
    }
    recent.push(t);
    hits.set(key, recent);
    return { ok: true, remaining: limit - recent.length, retryAfterSeconds: 0 };
  };
}

/**
 * The caller's address for rate limiting. `x-real-ip` is set by the hosting platform (Vercel)
 * and can't be supplied by the caller. Without it, the last `x-forwarded-for` entry is the one
 * the nearest proxy added; the first entry is whatever the caller chose to send, so it is never used.
 */
export function clientKey(headers: Headers): string {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const hops = headers.get("x-forwarded-for")?.split(",").map((h) => h.trim()).filter(Boolean) ?? [];
  return hops.at(-1) || "unknown";
}

export interface SharedLimiterOptions {
  /** Names the route, so routes keep separate counts. */
  name: string;
  limit: number;
  windowMs: number;
  url: string;
  token: string;
}

/**
 * A fixed-window limit counted in Upstash Redis over its REST API. Resolves to null when Redis
 * can't be reached or answers oddly, so the caller can fall back to the in-memory limiter.
 */
export function createSharedRateLimiter(
  options: SharedLimiterOptions,
  fetcher: typeof fetch = fetch,
  now: () => number = Date.now,
) {
  const { name, limit, windowMs, token } = options;
  const url = options.url.replace(/\/+$/, "");
  return async function check(key: string): Promise<RateLimitResult | null> {
    const t = now();
    const window = Math.floor(t / windowMs);
    const redisKey = `aurly:rl:${name}:${window}:${key}`;
    try {
      const response = await fetcher(`${url}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify([
          ["INCR", redisKey],
          ["PEXPIRE", redisKey, String(windowMs)],
        ]),
        signal: AbortSignal.timeout(1_500),
      });
      if (!response.ok) return null;
      const body = (await response.json()) as Array<{ result?: unknown }>;
      const count = Number(Array.isArray(body) ? body[0]?.result : NaN);
      if (!Number.isFinite(count) || count < 1) return null;
      if (count > limit) {
        const retryAfterSeconds = Math.max(1, Math.ceil(((window + 1) * windowMs - t) / 1000));
        return { ok: false, remaining: 0, retryAfterSeconds };
      }
      return { ok: true, remaining: limit - count, retryAfterSeconds: 0 };
    } catch {
      return null;
    }
  };
}

/** Upstash settings from the environment, or null when the shared limiter isn't configured. */
export function sharedLimiterConfig(env: NodeJS.ProcessEnv = process.env): { url: string; token: string } | null {
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url && token && url.startsWith("https://") ? { url, token } : null;
}
