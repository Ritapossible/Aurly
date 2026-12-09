import { describe, expect, it } from "vitest";
import fixture from "./fixtures/xaut0-buy-tx.json";
import { ProofError, summarizeTransaction, upsertProof, type ParsedTxLike } from "@/lib/proof";

const XAUT0 = "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P";
const USDT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const gold = [{ mint: XAUT0, symbol: "XAUt0", unit: "troy_oz" as const }];
const tx = fixture.result as unknown as ParsedTxLike;

describe("summarizeTransaction (real mainnet XAUt0 buy)", () => {
  it("reads the signer's gold received and stablecoin spent", () => {
    const entry = summarizeTransaction(tx, { gold, stableMints: [USDT] });
    expect(entry.type).toBe("buy");
    expect(entry.signature).toBe(tx.transaction.signatures[0]);
    // 4,013,887 − 4,006,883 = 7,004 base units = 0.007004 oz.
    expect(entry.grams).toBeCloseTo(0.007004 * 31.1034768, 9);
    // 35,438,711,596 − 35,412,330,993 = 26,380,603 base units = $26.380603.
    expect(entry.usd).toBeCloseTo(26.380603, 6);
    expect(entry.date).toBe(new Date(fixture.result.blockTime * 1000).toISOString());
    expect(entry.symbol).toBe("XAUt0");
  });

  it("refuses when the stablecoin it expects didn't move", () => {
    expect(() => summarizeTransaction(tx, { gold, stableMints: [USDC] })).toThrow(ProofError);
  });

  it("refuses when no listed gold moved", () => {
    expect(() =>
      summarizeTransaction(tx, { gold: [{ mint: USDC, symbol: "X", unit: "gram" }], stableMints: [USDT] }),
    ).toThrow("No allocated gold moved");
  });

  it("refuses a failed transaction", () => {
    const failed = { ...tx, meta: { ...tx.meta!, err: { InstructionError: [2, "Custom"] } } };
    expect(() => summarizeTransaction(failed, { gold, stableMints: [USDT] })).toThrow("failed onchain");
  });
});

describe("upsertProof", () => {
  it("replaces by signature and keeps date order", () => {
    const a = { signature: "a", type: "buy" as const, usd: 10, grams: 0.08, date: "2026-12-10T00:00:00.000Z" };
    const b = { ...a, signature: "b", date: "2026-12-09T00:00:00.000Z" };
    const file = upsertProof(upsertProof({ transactions: [] }, a), b);
    expect(file.transactions.map((t) => t.signature)).toEqual(["b", "a"]);
    const again = upsertProof(file, { ...a, usd: 5 });
    expect(again.transactions).toHaveLength(2);
    expect(again.transactions[1]!.usd).toBe(5);
  });
});
