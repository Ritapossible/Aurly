import { describe, expect, it } from "vitest";
import {
  createPickCache,
  DISPLAY_MAX_AGE_MS,
  PickUnavailableError,
  REFRESH_AFTER_MS,
  RETRY_AFTER_FAILURE_MS,
  TRADE_MAX_AGE_MS,
} from "@/lib/pick/live";
import type { PickResult } from "@/lib/pick/types";

const result = (n: number) => ({ generatedAt: String(n) }) as unknown as PickResult;

function setup() {
  let t = 1_000_000;
  let calls = 0;
  let failing = false;
  const cache = createPickCache(
    async () => {
      calls++;
      if (failing) throw new Error("CoinGecko 429");
      return result(calls);
    },
    () => t,
  );
  return {
    cache,
    advance: (ms: number) => (t += ms),
    fail: (on: boolean) => (failing = on),
    calls: () => calls,
  };
}

describe("pick cache", () => {
  it("computes once, then serves from cache until the refresh interval", async () => {
    const s = setup();
    const a = await s.cache.get({ maxAgeMs: DISPLAY_MAX_AGE_MS });
    s.advance(REFRESH_AFTER_MS - 1);
    const b = await s.cache.get({ maxAgeMs: DISPLAY_MAX_AGE_MS });
    expect(s.calls()).toBe(1);
    expect(a.stale).toBe(false);
    expect(b.result).toBe(a.result);
  });

  it("shares one computation between concurrent callers", async () => {
    const s = setup();
    await Promise.all([1, 2, 3].map(() => s.cache.get({ maxAgeMs: DISPLAY_MAX_AGE_MS })));
    expect(s.calls()).toBe(1);
  });

  it("serves the last good result, marked stale, when a refresh fails", async () => {
    const s = setup();
    await s.cache.get({ maxAgeMs: DISPLAY_MAX_AGE_MS });
    s.fail(true);
    s.advance(5 * 60_000);
    const snap = await s.cache.get({ maxAgeMs: DISPLAY_MAX_AGE_MS });
    expect(snap.stale).toBe(true);
    expect(snap.result.generatedAt).toBe("1");
    expect(s.cache.status().lastError).toBe("CoinGecko 429");
  });

  it("refuses a trade on a result older than the trade limit", async () => {
    const s = setup();
    await s.cache.get({ maxAgeMs: TRADE_MAX_AGE_MS });
    s.fail(true);
    s.advance(TRADE_MAX_AGE_MS + 1);
    await expect(s.cache.get({ maxAgeMs: TRADE_MAX_AGE_MS })).rejects.toBeInstanceOf(PickUnavailableError);
  });

  it("backs off after a failure instead of retrying on every request", async () => {
    const s = setup();
    await s.cache.get({ maxAgeMs: DISPLAY_MAX_AGE_MS });
    s.fail(true);
    s.advance(REFRESH_AFTER_MS);
    await s.cache.get({ maxAgeMs: DISPLAY_MAX_AGE_MS });
    const afterFailure = s.calls();
    s.advance(RETRY_AFTER_FAILURE_MS - 1);
    await s.cache.get({ maxAgeMs: DISPLAY_MAX_AGE_MS });
    expect(s.calls()).toBe(afterFailure);
    s.advance(2);
    s.fail(false);
    const recovered = await s.cache.get({ maxAgeMs: DISPLAY_MAX_AGE_MS });
    expect(recovered.stale).toBe(false);
    expect(s.calls()).toBe(afterFailure + 1);
  });

  it("throws when nothing good has ever been computed", async () => {
    const s = setup();
    s.fail(true);
    await expect(s.cache.get({ maxAgeMs: DISPLAY_MAX_AGE_MS })).rejects.toBeInstanceOf(PickUnavailableError);
  });
});
