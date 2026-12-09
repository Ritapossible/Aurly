import { describe, expect, it } from "vitest";
import { dustLine, formatPercent, gapSentence, offerSentence, ownedSentence } from "@/lib/pick/copy";
import { fromBaseUnits, toBaseUnits, usdcBaseUnits, usdPerGram } from "@/lib/units";
import { goldPolicy, parsePolicy } from "@/lib/pick/policy";
import { collectSolanaAddresses } from "@/lib/coingecko";

describe("copy", () => {
  it("formats percentages at a readable precision", () => {
    expect(formatPercent(0.0827)).toBe("8.3%");
    expect(formatPercent(0.21)).toBe("21%");
    expect(formatPercent(0.0048)).toBe("0.48%");
    expect(formatPercent(0.000048)).toBe("0.0048%");
    expect(formatPercent(0)).toBe("0%");
  });

  it("writes the offer from live figures only", () => {
    expect(offerSentence(120.9, 10, 0.0827)).toBe("A gram of gold is $121 right now. Ten dollars fills a paperclip to 8.3%.");
    expect(offerSentence(120.9, 25, 0.2068)).toBe("A gram of gold is $121 right now. $25.00 fills a paperclip to 21%.");
  });

  it("describes holdings below and above one paperclip", () => {
    expect(ownedSentence(0)).toBe("You don't own any gold here yet.");
    expect(ownedSentence(0.0827)).toBe("You own 8.3% of a paperclip of gold.");
    expect(ownedSentence(1.0)).toBe("You own a whole paperclip of gold.");
    expect(ownedSentence(1.42)).toBe("You own 1.4 paperclips of gold.");
  });

  it("counts dust in one line", () => {
    expect(dustLine(32)).toBe("32 tokens called gold aren't priced like gold.");
    expect(dustLine(1)).toBe("1 token called gold isn't priced like gold.");
  });

  it("states the gap to gold", () => {
    expect(gapSentence(-0.0004)).toBe("0.04% below gold's price right now.");
    expect(gapSentence(0.012)).toBe("1.2% above gold's price right now.");
  });
});

describe("units", () => {
  it("round-trips base units", () => {
    expect(fromBaseUnits("2661", 6)).toBeCloseTo(0.002661, 9);
    expect(fromBaseUnits(123456789012n, 9)).toBeCloseTo(123.456789012, 9);
    expect(toBaseUnits(0.002661, 6)).toBe(2661n);
    expect(usdcBaseUnits(10)).toBe(10_000_000n);
  });

  it("rejects invalid amounts", () => {
    expect(() => toBaseUnits(-1, 6)).toThrow(RangeError);
    expect(() => toBaseUnits(Number.NaN, 6)).toThrow(RangeError);
  });

  it("converts the ounce price to grams", () => {
    expect(usdPerGram(3110.34768)).toBeCloseTo(100, 6);
  });
});

describe("policy file", () => {
  it("is valid and buys only Tether Gold-style plain gold", () => {
    expect(goldPolicy.tokens.length).toBeGreaterThan(5);
    const buyable = goldPolicy.tokens.filter((t) => t.kind === "allocated_gold" && t.programme === null);
    expect(buyable.map((t) => t.symbol)).toContain("XAUt0");
    expect(goldPolicy.tokens.find((t) => t.symbol === "GOLD")?.programme).toBeTruthy();
  });

  it("refuses malformed entries", () => {
    const base = { version: 1, updated: "x" };
    expect(() => parsePolicy({ ...base, tokens: [{ mint: "a" }] })).toThrow();
    const entry = { mint: "m", name: "n", symbol: "s", issuer: "i", kind: "allocated_gold", unit: "troy_oz", programme: null, source: "https://x/" };
    expect(() => parsePolicy({ ...base, tokens: [entry, entry] })).toThrow(/duplicated/);
    expect(() => parsePolicy({ ...base, tokens: [{ ...entry, unit: null }] })).toThrow(/unit/);
    expect(() => parsePolicy({ ...base, tokens: [{ ...entry, source: "http://x/" }] })).toThrow(/https/);
  });
});

describe("collectSolanaAddresses", () => {
  it("finds addresses anywhere in a document", () => {
    const found = collectSolanaAddresses({
      tickers: [{ base: "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P", market: { name: "Orca" } }],
      nested: { deep: ["0xa9299c296d7830a99414d1e5546f5171fa01e9c8", "dg1dmo6NZNagkwB6EAfUeaco6CFXFLRhb1KCrsqXTVz"] },
    });
    expect([...found].sort()).toEqual(["AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P", "dg1dmo6NZNagkwB6EAfUeaco6CFXFLRhb1KCrsqXTVz"]);
  });
});

describe("authorityFlag", async () => {
  const { authorityFlag } = await import("@/lib/coingecko");
  it("reads yes/no and addresses", () => {
    expect(authorityFlag("yes")).toBe(true);
    expect(authorityFlag("no")).toBe(false);
    expect(authorityFlag("BQcdHdAQW1hczDbBi9hiegXAR7A98Q9jx3X3iBBBDiq4")).toBe(true);
    expect(authorityFlag(null)).toBeNull();
  });
});

describe("collectSolanaAddresses", () => {
  it("finds Solana mints anywhere in a tickers-like response, ignoring other strings", async () => {
    const { collectSolanaAddresses } = await import("@/lib/coingecko");
    const body = {
      tickers: [
        { base: "XAUT0", platform: "solana", contract_address: "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P" },
        { base: "PAXG", platform: "ethereum", contract_address: "0x45804880de22913dafe09f4980848ece6ecbaf78" },
        { nested: [["5aLhp9VnUEKcsdtkfsf2DUgpJfomx7GmYVny24dHUZoB"]], name: "Tether Gold" },
      ],
    };
    expect([...collectSolanaAddresses(body)].sort()).toEqual([
      "5aLhp9VnUEKcsdtkfsf2DUgpJfomx7GmYVny24dHUZoB",
      "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P",
    ]);
  });
});

describe("mintsForCoinIds", () => {
  it("maps CoinGecko coin ids from the gold tickers to their Solana addresses", async () => {
    const { mintsForCoinIds } = await import("@/lib/coingecko");
    const coins: import("@/lib/coingecko").CoinListItem[] = [
      { id: "tether-gold", symbol: "xaut", name: "Tether Gold", platforms: { ethereum: "0x68749665ff8d2d112fa859aa293f07a622782f38" } },
      { id: "tether-gold-tokens", symbol: "xaut0", name: "Tether Gold Tokens", platforms: { solana: "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P" } },
      { id: "gold-11", symbol: "gold", name: "ORO GOLD", platforms: { solana: "GoLDppdjB1vDTPSGxyMJFqdnj134yH6Prg9eqsGDiw6A" } },
    ];
    expect([...mintsForCoinIds(new Set(["tether-gold", "tether-gold-tokens"]), coins)]).toEqual([
      "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P",
    ]);
  });
});
