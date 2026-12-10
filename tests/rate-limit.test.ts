import { describe, expect, it } from "vitest";
import { clientKey, createRateLimiter } from "@/lib/rate-limit";

describe("rate limiter", () => {
  it("allows up to the limit per window, then reports when to retry", () => {
    let t = 0;
    const check = createRateLimiter({ limit: 3, windowMs: 10_000 }, () => t);
    expect([check("a").ok, check("a").ok, check("a").ok]).toEqual([true, true, true]);
    const blocked = check("a");
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(10);
    expect(check("b").ok).toBe(true);
    t = 10_000;
    expect(check("a").ok).toBe(true);
  });

  it("prunes idle keys so memory stays bounded", () => {
    let t = 0;
    const check = createRateLimiter({ limit: 1, windowMs: 1_000, maxKeys: 2 }, () => t);
    check("a");
    check("b");
    t = 5_000;
    expect(check("c").ok).toBe(true);
    expect(check("a").ok).toBe(true);
  });

  it("prefers the platform's x-real-ip, which the caller can't set", () => {
    expect(clientKey(new Headers({ "x-real-ip": "5.6.7.8", "x-forwarded-for": "9.9.9.9" }))).toBe("5.6.7.8");
  });

  it("never trusts the caller-supplied first x-forwarded-for entry", () => {
    // A caller rotating a fake first hop must still land on the same key: the hop the proxy added.
    expect(clientKey(new Headers({ "x-forwarded-for": "1.1.1.1, 10.0.0.1" }))).toBe("10.0.0.1");
    expect(clientKey(new Headers({ "x-forwarded-for": "2.2.2.2, 10.0.0.1" }))).toBe("10.0.0.1");
    expect(clientKey(new Headers())).toBe("unknown");
  });
});

describe("shared rate limiter", async () => {
  const { createSharedRateLimiter, sharedLimiterConfig } = await import("@/lib/rate-limit");
  const opts = { name: "swap", limit: 2, windowMs: 60_000, url: "https://redis.example/", token: "t" };

  function fakeRedis() {
    const counts = new Map<string, number>();
    const calls: Array<{ url: string; body: unknown; auth: string | null }> = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as string[][];
      calls.push({ url, body, auth: new Headers(init.headers).get("authorization") });
      const key = body[0]![1]!;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return new Response(JSON.stringify([{ result: counts.get(key) }, { result: 1 }]), { status: 200 });
    }) as unknown as typeof fetch;
    return { fetcher, calls };
  }

  it("counts in Redis per route, client and window, and refuses over the limit", async () => {
    const { fetcher, calls } = fakeRedis();
    const t = 30_000;
    const check = createSharedRateLimiter(opts, fetcher, () => t);
    expect((await check("1.2.3.4"))?.ok).toBe(true);
    expect((await check("1.2.3.4"))?.ok).toBe(true);
    const blocked = await check("1.2.3.4");
    expect(blocked).toEqual({ ok: false, remaining: 0, retryAfterSeconds: 30 });
    expect((await check("5.6.7.8"))?.ok).toBe(true);
    expect(calls[0]!.url).toBe("https://redis.example/pipeline");
    expect(calls[0]!.auth).toBe("Bearer t");
    expect(calls[0]!.body).toEqual([["INCR", "aurly:rl:swap:0:1.2.3.4"], ["PEXPIRE", "aurly:rl:swap:0:1.2.3.4", "60000"]]);
  });

  it("gives way to the in-memory limiter when Redis fails or answers oddly", async () => {
    const down = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
    const odd = (async () => new Response(JSON.stringify({ error: "x" }), { status: 200 })) as unknown as typeof fetch;
    const thrown = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    for (const fetcher of [down, odd, thrown]) expect(await createSharedRateLimiter(opts, fetcher)("k")).toBeNull();
  });

  it("is configured only by an https URL and a token", () => {
    expect(sharedLimiterConfig({ UPSTASH_REDIS_REST_URL: "https://r.upstash.io", UPSTASH_REDIS_REST_TOKEN: "x" } as never)).toEqual({ url: "https://r.upstash.io", token: "x" });
    expect(sharedLimiterConfig({ UPSTASH_REDIS_REST_URL: "http://r", UPSTASH_REDIS_REST_TOKEN: "x" } as never)).toBeNull();
    expect(sharedLimiterConfig({} as never)).toBeNull();
  });
});
