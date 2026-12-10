import { describe, expect, it } from "vitest";
import {
  cardProgress,
  chainFills,
  customGoal,
  formatGrams,
  goalProgress,
  milestoneFor,
  milestoneSentence,
  parseShareCard,
  presetGoal,
  sampleGoalFor,
  shareQuery,
  weeklyReminderIcs,
  weeksLeft,
} from "@/lib/goals";
import { currencyForLocales, formatMoney, isCurrency } from "@/lib/currency";
import { ratesPerUsd } from "@/lib/fx";

const ring = presetGoal("ring", new Date("2026-12-09T10:00:00Z"));

describe("goals", () => {
  it("measures progress and clamps it", () => {
    expect(goalProgress(1, ring)).toBeCloseTo(0.25);
    expect(goalProgress(9, ring)).toBe(1);
    expect(goalProgress(-1, ring)).toBe(0);
  });

  it("draws one paperclip per gram, the last one partial", () => {
    expect(chainFills(1.5, 4)).toEqual([1, 0.5, 0, 0]);
    const coin = chainFills(31.1034768, 31.1034768);
    expect(coin).toHaveLength(32);
    expect(coin.every((f) => f === 1)).toBe(true);
  });

  it("counts the weeks left at today's price", () => {
    // 2.5 g left at $120 a gram is $300: thirty weeks of $10.
    expect(weeksLeft(1.5, ring, 120, 10)).toBe(30);
    expect(weeksLeft(4, ring, 120, 10)).toBe(0);
  });

  it("names milestones only once they are reached", () => {
    expect(milestoneFor(0.2)).toBeNull();
    expect(milestoneFor(0.25)).toBe("quarter");
    expect(milestoneFor(0.6)).toBe("half");
    expect(milestoneFor(1)).toBe("done");
    expect(milestoneSentence("half", ring)).toBe("Halfway to a gold ring in real gold.");
  });

  it("keeps custom goals inside 1 to 50 grams", () => {
    expect(customGoal(0.2).grams).toBe(1);
    expect(customGoal(500).grams).toBe(50);
    expect(customGoal(7).label).toBe("7 g of gold");
  });

  it("formats grams without false precision", () => {
    expect(formatGrams(31.1034768)).toBe("31.1 g");
    expect(formatGrams(4)).toBe("4 g");
    expect(formatGrams(0.0827)).toBe("0.083 g");
  });
});

describe("sample goals for a real wallet", () => {
  it("picks the smallest goal still ahead of the wallet", () => {
    expect(sampleGoalFor(0.2)?.item).toBe("ring");
    expect(sampleGoalFor(6)?.item).toBe("chain");
    expect(sampleGoalFor(12)?.item).toBe("coin");
    expect(sampleGoalFor(33)?.grams).toBe(35);
    expect(sampleGoalFor(156)).toBeNull();
  });
});

describe("share cards", () => {
  it("round-trips through the URL", () => {
    const card = { grams: 1.6, goal: 4, item: "ring" as const };
    expect(parseShareCard(new URLSearchParams(shareQuery(card)))).toEqual(card);
  });

  it("shows progress against the goal, not the grams saved", () => {
    expect(cardProgress({ grams: 1.6, goal: 4, item: "ring" })).toBeCloseTo(0.4);
  });

  it("rejects edited or junk parameters", () => {
    expect(parseShareCard(new URLSearchParams("g=1&of=4&item=yacht"))).toBeNull();
    expect(parseShareCard(new URLSearchParams("g=1&of=9000&item=ring"))).toBeNull();
    expect(parseShareCard(new URLSearchParams("g=99&of=4&item=ring"))).toBeNull();
    expect(parseShareCard(new URLSearchParams("g=abc&of=4&item=ring"))).toBeNull();
  });
});

describe("saving-day reminder", () => {
  it("is a weekly event on the chosen day whose link is Aurly's own buy page, buying nothing itself", () => {
    // Wednesday 9 Dec 2026, 10:00 local: the next Friday is 11 Dec.
    const raw = weeklyReminderIcs("Friday", ring, "https://aurly.vercel.app", 10, new Date(2026, 11, 9, 10, 0));
    // RFC 5545: no line longer than 75 octets; long ones are folded with CRLF and a space.
    for (const line of raw.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
    const ics = raw.replace(/\r\n /g, "");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=FR");
    expect(ics).toContain("DTSTART:20261211T090000");
    const url = new URL(/^URL:(.+)$/m.exec(ics)![1]!.trim());
    expect(url.origin).toBe("https://aurly.vercel.app");
    expect(url.pathname).toBe("/buy");
    expect(url.searchParams.get("amount")).toBe("10");
    expect(ics).toContain("Add $10 in one tap: https://aurly.vercel.app/buy?amount=10");
    expect(ics).not.toMatch(/dial\.to|dialect\.to/);
    expect(ics).toContain("SUMMARY:Add $10 of gold to your paperclip");
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });

  it("preselects whatever step amount it is given", () => {
    const ics = weeklyReminderIcs("Monday", ring, "https://aurly.vercel.app", 25, new Date(2026, 11, 9, 10, 0)).replace(/\r\n /g, "");
    expect(/^URL:(.+)$/m.exec(ics)![1]!.trim()).toBe("https://aurly.vercel.app/buy?amount=25");
  });

  it("moves to next week when today's reminder time has passed", () => {
    const ics = weeklyReminderIcs("Wednesday", ring, "https://aurly.vercel.app", 10, new Date(2026, 11, 9, 10, 0));
    expect(ics).toContain("DTSTART:20261216T090000");
  });
});

describe("currency", () => {
  it("picks the currency from the browser's region", () => {
    expect(currencyForLocales(["en-NG"])).toBe("NGN");
    expect(currencyForLocales(["fr-SN", "fr"])).toBe("XOF");
    expect(currencyForLocales(["en"])).toBe("USD");
    expect(isCurrency("GHS")).toBe(true);
    expect(isCurrency("XYZ")).toBe(false);
  });

  it("formats local amounts without cents, dollars with cents", () => {
    expect(formatMoney(10, "NGN", 1365.2)).toBe("₦13,652");
    expect(formatMoney(10, "USD", 1)).toBe("$10.00");
    expect(formatMoney(121.4, "USD", 1)).toBe("$121");
  });

  it("converts CoinGecko's bitcoin-based rates to units per dollar", () => {
    const rates = ratesPerUsd({
      rates: {
        usd: { value: 100_000, type: "fiat" },
        ngn: { value: 136_500_000, type: "fiat" },
        eth: { value: 30, type: "crypto" },
      },
    });
    expect(rates.USD).toBe(1);
    expect(rates.NGN).toBeCloseTo(1365);
    expect(rates.ETH).toBeUndefined();
  });
});
