/**
 * A per-key sliding-window rate limit kept in memory. On a serverless host each instance keeps
 * its own count, so this is a brake on abuse, not an exact quota.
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

/** The client's address as the host reports it. Falls back to one shared bucket. */
export function clientKey(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
