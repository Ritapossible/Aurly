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

  it("keys on the first forwarded address", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientKey(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(clientKey(new Headers())).toBe("unknown");
  });
});
