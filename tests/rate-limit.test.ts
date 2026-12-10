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
