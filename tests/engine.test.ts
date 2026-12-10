import { describe, expect, it } from "vitest";
import { runPick, pricedLikeGold } from "@/lib/pick/engine";
import { parsePolicy, type GoldPolicy } from "@/lib/pick/policy";
import type { CoinRow, LiquidityRow, OnchainRow, PickSources, QuoteRow } from "@/lib/pick/types";
import { GRAMS_PER_TROY_OUNCE, USDC_MINT } from "@/lib/constants";

const OZ = 3_000; // USD per troy ounce in these fixtures
const GRAM = OZ / GRAMS_PER_TROY_OUNCE;

const MINTS = {
  plain: "PLAiN1111111111111111111111111111111111111",
  plain2: "PLAiN2222222222222222222222222222222222222",
  yieldy: "YiELD1111111111111111111111111111111111111",
  fund: "FUND11111111111111111111111111111111111111",
  thin: "THiN11111111111111111111111111111111111111",
  offPeg: "oFFPEG111111111111111111111111111111111111",
  lookAlike: "LooK11111111111111111111111111111111111111",
  dust: "DUST11111111111111111111111111111111111111",
};

function policyWith(tokens: Array<Partial<GoldPolicy["tokens"][number]> & { mint: string }>): GoldPolicy {
  return parsePolicy({
    version: 1,
    updated: "2026-12-09",
    tokens: tokens.map((t) => ({
      name: t.mint.slice(0, 5),
      symbol: t.mint.slice(0, 5),
      issuer: "Issuer",
      kind: "allocated_gold",
      unit: "troy_oz",
      programme: null,
      source: "https://example.com/",
      ...t,
    })),
  });
}

interface Fixture {
  coins?: CoinRow[];
  prices?: Record<string, number>;
  liquidity?: Record<string, number>;
  decimals?: Record<string, number>;
  /** Grams bought per $10, per mint. Missing → not tradable. */
  gramsPerTen?: Record<string, number>;
  /** Fraction lost when selling straight back. */
  sellLoss?: Record<string, number>;
  tickerMints?: Set<string> | null;
  /** Onchain name and symbol, per mint. Missing → the mint is used for both. */
  names?: Record<string, { name: string; symbol: string }>;
}

class NotTradableError extends Error {
  override name = "NotTradableError";
}

function sources(f: Fixture): PickSources {
  const decimals = (mint: string) => f.decimals?.[mint] ?? 6;
  return {
    onchainSource: "geckoterminal",
    coinsList: async () => f.coins ?? [],
    goldReference: async () => ({ usdPerTroyOunce: OZ, lastUpdated: null }),
    goldTickerMints: async () => f.tickerMints ?? null,
    onchainTokens: async (mints) => {
      const map = new Map<string, OnchainRow>();
      for (const mint of mints) {
        const price = f.prices?.[mint];
        if (price !== undefined) {
          const named = f.names?.[mint] ?? { name: mint, symbol: mint };
          map.set(mint, { address: mint, ...named, priceUsd: price, reserveUsd: null });
        }
      }
      return map;
    },
    liquidity: async (mints) => {
      const map = new Map<string, LiquidityRow>();
      for (const mint of mints) {
        if (f.liquidity?.[mint] !== undefined) map.set(mint, { mint, decimals: decimals(mint), liquidityUsd: f.liquidity[mint]! });
      }
      return map;
    },
    quote: async (input, output, amount): Promise<QuoteRow> => {
      if (input === USDC_MINT) {
        const grams = f.gramsPerTen?.[output];
        if (grams === undefined) throw new NotTradableError("not tradable");
        const tokens = grams / GRAMS_PER_TROY_OUNCE;
        return { inAmount: amount.toString(), outAmount: BigInt(Math.round(tokens * 10 ** decimals(output))).toString() };
      }
      const tokens = Number(amount) / 10 ** decimals(input);
      const usd = tokens * OZ * (1 - (f.sellLoss?.[input] ?? 0));
      return { inAmount: amount.toString(), outAmount: BigInt(Math.round(usd * 1e6)).toString() };
    },
  };
}

const fairGrams = 10 / GRAM;

describe("pricedLikeGold", () => {
  it("recognises an ounce and a gram, and nothing else", () => {
    expect(pricedLikeGold(OZ, GRAM, 0.02)).toBe("troy_oz");
    expect(pricedLikeGold(GRAM * 1.01, GRAM, 0.02)).toBe("gram");
    expect(pricedLikeGold(OZ * 0.09, GRAM, 0.02)).toBeNull();
    expect(pricedLikeGold(0.0000238, GRAM, 0.02)).toBeNull();
  });
});

describe("runPick", () => {
  it("picks the one plain, deep gold token and reports the ranking as idle", async () => {
    const policy = policyWith([{ mint: MINTS.plain }]);
    const result = await runPick(
      sources({ prices: { [MINTS.plain]: OZ }, liquidity: { [MINTS.plain]: 500_000 }, gramsPerTen: { [MINTS.plain]: fairGrams * 0.999 } }),
      policy,
    );
    expect(result.winner?.mint).toBe(MINTS.plain);
    expect(result.rankingIdle).toBe(true);
    expect(result.checks.issuer).toBe("policy-file");
    expect(result.winner?.step.gramsOut).toBeCloseTo(fairGrams * 0.999, 4);
  });

  it("names a programme as a choice, not a fault", async () => {
    const policy = policyWith([{ mint: MINTS.yieldy, programme: "optional staking for yield" }]);
    const result = await runPick(sources({ prices: { [MINTS.yieldy]: OZ } }), policy);
    expect(result.winner).toBeNull();
    expect(result.rejected[0]?.stage).toBe("policy");
    expect(result.rejected[0]?.reason).toContain("This was a choice, not a price.");
    expect(result.rejected[0]?.reason).toContain("optional staking for yield");
  });

  it("rejects fund shares", async () => {
    const policy = policyWith([{ mint: MINTS.fund, kind: "fund_share", unit: null }]);
    const result = await runPick(sources({ prices: { [MINTS.fund]: 340 } }), policy);
    expect(result.rejected[0]?.reason).toBe("A share of a gold fund, not a gram of gold.");
  });

  it("rejects thin or untradable gold at the depth stage", async () => {
    const policy = policyWith([{ mint: MINTS.thin }, { mint: MINTS.plain }]);
    const result = await runPick(
      sources({
        prices: { [MINTS.thin]: OZ, [MINTS.plain]: OZ },
        liquidity: { [MINTS.thin]: 40_000, [MINTS.plain]: 900_000 },
      }),
      policy,
    );
    expect(result.rejected.map((r) => [r.mint, r.stage])).toEqual([
      [MINTS.thin, "depth"],
      [MINTS.plain, "depth"],
    ]);
    expect(result.winner).toBeNull();
    expect(result.warnings.join(" ")).toContain("Nothing can be bought");
  });

  it("rejects gold priced too far from the reference", async () => {
    const policy = policyWith([{ mint: MINTS.offPeg }]);
    const result = await runPick(sources({ prices: { [MINTS.offPeg]: OZ * 1.05 } }), policy);
    expect(result.rejected[0]?.stage).toBe("tracking");
    expect(result.rejected[0]?.reason).toBe("Priced 5% above gold right now.");
  });

  it("rejects a round trip that costs too much", async () => {
    const policy = policyWith([{ mint: MINTS.plain }]);
    const result = await runPick(
      sources({
        prices: { [MINTS.plain]: OZ },
        liquidity: { [MINTS.plain]: 900_000 },
        gramsPerTen: { [MINTS.plain]: fairGrams * 0.999 },
        sellLoss: { [MINTS.plain]: 0.03 },
      }),
      policy,
    );
    expect(result.winner).toBeNull();
    expect(result.rejected[0]?.reason).toMatch(/straight back out would cost/);
  });

  it("counts dust and names unknown look-alikes priced like gold", async () => {
    const coins: CoinRow[] = [
      { id: "a", name: "Gold Inu", symbol: "goldinu", platforms: { solana: MINTS.dust } },
      { id: "b", name: "Shiny", symbol: "GOLD", platforms: { solana: MINTS.lookAlike } },
      { id: "c", name: "Gold on Ethereum", symbol: "geth", platforms: { ethereum: "0xabc" } },
      { id: "d", name: "Silver", symbol: "slv", platforms: { solana: "SiLVER1111111111111111111111111111111111111" } },
    ];
    const result = await runPick(
      sources({ coins, prices: { [MINTS.dust]: 0.0000238, [MINTS.lookAlike]: OZ * 1.004 } }),
      policyWith([]),
    );
    expect(result.candidates).toBe(2);
    expect(result.dust).toEqual({ count: 1, line: "1 token called gold isn't priced like gold." });
    expect(result.rejected).toHaveLength(1);
    expect(result.rejected[0]?.mint).toBe(MINTS.lookAlike);
    expect(result.rejected[0]?.reason).toContain("not a gold product we know");
  });

  it("ranks several survivors by grams per dollar", async () => {
    const policy = policyWith([{ mint: MINTS.plain }, { mint: MINTS.plain2 }]);
    const result = await runPick(
      sources({
        prices: { [MINTS.plain]: OZ, [MINTS.plain2]: OZ },
        liquidity: { [MINTS.plain]: 500_000, [MINTS.plain2]: 500_000 },
        gramsPerTen: { [MINTS.plain]: fairGrams * 0.995, [MINTS.plain2]: fairGrams * 0.999 },
      }),
      policy,
    );
    expect(result.survivors.map((s) => s.mint)).toEqual([MINTS.plain2, MINTS.plain]);
    expect(result.rankingIdle).toBe(false);
  });

  it("uses CoinGecko's tickers for the issuer check when they cover known gold", async () => {
    const policy = policyWith([{ mint: MINTS.plain }, { mint: MINTS.plain2 }]);
    const result = await runPick(
      sources({
        tickerMints: new Set([MINTS.plain]),
        prices: { [MINTS.plain]: OZ, [MINTS.plain2]: OZ },
        liquidity: { [MINTS.plain]: 500_000 },
        gramsPerTen: { [MINTS.plain]: fairGrams * 0.999 },
      }),
      policy,
    );
    expect(result.checks.issuer).toBe("coingecko-rwa-tickers");
    expect(result.rejected.find((r) => r.mint === MINTS.plain2)?.reason).toBe("CoinGecko's gold markets don't include this token.");
    expect(result.winner?.mint).toBe(MINTS.plain);
  });

  it("keeps the policy reason for programme and fund tokens that CoinGecko's tickers skip", async () => {
    const policy = policyWith([
      { mint: MINTS.plain },
      { mint: MINTS.yieldy, programme: "optional staking" },
      { mint: MINTS.fund, kind: "fund_share", unit: null },
    ]);
    const result = await runPick(
      sources({
        tickerMints: new Set([MINTS.plain]),
        prices: { [MINTS.plain]: OZ, [MINTS.yieldy]: OZ },
        liquidity: { [MINTS.plain]: 500_000 },
        gramsPerTen: { [MINTS.plain]: fairGrams * 0.999 },
      }),
      policy,
    );
    expect(result.checks.issuer).toBe("coingecko-rwa-tickers");
    const reason = (mint: string) => result.rejected.find((r) => r.mint === mint)?.reason;
    expect(reason(MINTS.yieldy)).toContain("This was a choice, not a price.");
    expect(reason(MINTS.fund)).toBe("A share of a gold fund, not a gram of gold.");
    expect(result.winner?.mint).toBe(MINTS.plain);
  });

  it("follows the data: when today's pick loses its depth, the next token that passes wins", async () => {
    const policy = policyWith([{ mint: MINTS.plain }, { mint: MINTS.plain2 }]);
    const market = (deepMint: string) =>
      sources({
        prices: { [MINTS.plain]: OZ, [MINTS.plain2]: OZ },
        liquidity: { [deepMint]: 500_000, [deepMint === MINTS.plain ? MINTS.plain2 : MINTS.plain]: 20_000 },
        gramsPerTen: { [MINTS.plain]: fairGrams * 0.999, [MINTS.plain2]: fairGrams * 0.999 },
      });
    expect((await runPick(market(MINTS.plain), policy)).winner?.mint).toBe(MINTS.plain);
    const after = await runPick(market(MINTS.plain2), policy);
    expect(after.winner?.mint).toBe(MINTS.plain2);
    expect(after.rejected.find((r) => r.mint === MINTS.plain)?.reason).toBe("Real gold, too thin to sell back.");
  });

  it("buys nothing when no token passes, rather than falling back to a favourite", async () => {
    const policy = policyWith([{ mint: MINTS.plain }]);
    const result = await runPick(sources({ prices: { [MINTS.plain]: OZ * 1.05 } }), policy);
    expect(result.winner).toBeNull();
    expect(result.warnings).toContain("No gold token passed every check. Nothing can be bought right now.");
  });

  it("finds new gold from CoinGecko's gold markets, tests its depth, and holds it for review", async () => {
    const coins: CoinRow[] = [
      { id: "n", name: "New Gold", symbol: "ngld", platforms: { solana: MINTS.lookAlike } },
      { id: "t", name: "Thin New Gold", symbol: "tgld", platforms: { solana: MINTS.thin } },
    ];
    const policy = policyWith([{ mint: MINTS.plain }]);
    const result = await runPick(
      sources({
        coins,
        tickerMints: new Set([MINTS.plain, MINTS.lookAlike, MINTS.thin]),
        prices: { [MINTS.plain]: OZ, [MINTS.lookAlike]: OZ, [MINTS.thin]: OZ },
        liquidity: { [MINTS.plain]: 500_000, [MINTS.lookAlike]: 900_000, [MINTS.thin]: 5_000 },
        gramsPerTen: { [MINTS.plain]: fairGrams * 0.999 },
      }),
      policy,
    );
    const row = (mint: string) => result.rejected.find((r) => r.mint === mint);
    expect(row(MINTS.lookAlike)?.stage).toBe("review");
    expect(row(MINTS.lookAlike)?.reason).toContain("New gold");
    expect(row(MINTS.thin)?.stage).toBe("depth");
    expect(result.winner?.mint).toBe(MINTS.plain);
  });

  it("names new gold found only in the gold markets from onchain data, never by its address", async () => {
    const policy = policyWith([{ mint: MINTS.plain }]);
    const result = await runPick(
      sources({
        tickerMints: new Set([MINTS.plain, MINTS.lookAlike, MINTS.thin]),
        prices: { [MINTS.plain]: OZ, [MINTS.lookAlike]: OZ, [MINTS.thin]: OZ },
        names: { [MINTS.lookAlike]: { name: "Fresh Gold", symbol: "fgld" }, [MINTS.thin]: { name: " ", symbol: "" } },
        liquidity: { [MINTS.plain]: 500_000, [MINTS.lookAlike]: 900_000, [MINTS.thin]: 900_000 },
        gramsPerTen: { [MINTS.plain]: fairGrams * 0.999 },
      }),
      policy,
    );
    const row = (mint: string) => result.rejected.find((r) => r.mint === mint);
    expect(row(MINTS.lookAlike)).toMatchObject({ name: "Fresh Gold", symbol: "FGLD", stage: "review" });
    expect(row(MINTS.thin)).toMatchObject({ name: "Unnamed token", symbol: "?" });
  });

  it("falls back to the policy file when the tickers cover no known gold", async () => {
    const policy = policyWith([{ mint: MINTS.plain }]);
    const result = await runPick(
      sources({
        tickerMints: new Set(["SoMETHiNG111111111111111111111111111111111"]),
        prices: { [MINTS.plain]: OZ },
        liquidity: { [MINTS.plain]: 500_000 },
        gramsPerTen: { [MINTS.plain]: fairGrams * 0.999 },
      }),
      policy,
    );
    expect(result.checks.issuer).toBe("policy-file");
    expect(result.warnings[0]).toContain("used the policy file");
    expect(result.winner?.mint).toBe(MINTS.plain);
  });
});
