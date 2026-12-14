import { describe, expect, it } from "vitest";
import { Keypair, PublicKey } from "@solana/web3.js";
import { SwapRejected, type SwapDeps } from "@/lib/swap";
import { parseTestRunAmount, runTestBuy, STAND_IN_WALLETS } from "@/lib/test-run";
import { XAUT0, deps, fairBuy, unsignedTx } from "./fixtures/swap-fakes";

const a = Keypair.generate().publicKey.toBase58();
const b = Keypair.generate().publicKey.toBase58();

/** Fakes that build the transaction for whichever wallet asked, and record each simulation. */
function liveLike(simulate?: SwapDeps["simulate"]) {
  const simulated: { wallet: string; recipient?: string }[] = [];
  const d = deps({
    outFor: fairBuy,
    build: async (_quote, user) => ({ swapTransaction: unsignedTx(new PublicKey(user)), lastValidBlockHeight: 1 }),
    simulate: async (base64, wallet, expect, direction) => {
      simulated.push({ wallet: wallet.toBase58(), recipient: expect.recipient });
      if (simulate) await simulate(base64, wallet, expect, direction);
    },
  });
  return { d, simulated };
}

describe("runTestBuy", () => {
  it("runs the real buy path for a stand-in and says nothing was signed or sent", async () => {
    const { d, simulated } = liveLike();
    const run = await runTestBuy(10, { gift: false, deps: d, wallets: [a, b] });
    expect(run).toMatchObject({ simulationOnly: true, signed: false, sent: false, kind: "buy", usd: 10, standIn: a });
    expect(run.gold.mint).toBe(XAUT0);
    expect(run.grams).toBeGreaterThan(0);
    expect(run.steps.at(-1)?.result).toMatch(/nobody signed, nothing was sent/);
    expect(simulated).toEqual([{ wallet: a, recipient: undefined }]);
  });

  it("simulates a gift to the second stand-in", async () => {
    const { d, simulated } = liveLike();
    const run = await runTestBuy(5, { gift: true, deps: d, wallets: [a, b] });
    expect(run).toMatchObject({ kind: "gift", standIn: a, recipient: b });
    expect(simulated).toEqual([{ wallet: a, recipient: b }]);
  });

  it("moves on to the next stand-in when one can't cover the amount", async () => {
    const { d, simulated } = liveLike(async (_tx, wallet) => {
      if (wallet.toBase58() === a) throw new SwapRejected(409, "This wallet doesn't have enough USDC for that. Try a smaller amount.");
    });
    const run = await runTestBuy(10, { gift: false, deps: d, wallets: [a, b] });
    expect(run.standIn).toBe(b);
    expect(simulated.map((s) => s.wallet)).toEqual([a, b]);
  });

  it("passes any other refusal straight through instead of hiding it", async () => {
    const { d } = liveLike(async () => {
      throw new SwapRejected(409, "The transaction failed a test run, so it wasn't sent to your wallet. Try again.");
    });
    await expect(runTestBuy(10, { gift: false, deps: d, wallets: [a, b] })).rejects.toThrow("failed a test run");
  });

  it("uses regular public wallets as stand-ins", () => {
    for (const w of STAND_IN_WALLETS) expect(PublicKey.isOnCurve(new PublicKey(w).toBytes())).toBe(true);
  });
});

describe("parseTestRunAmount", () => {
  it("defaults to $10 and keeps to Aurly's limits", () => {
    expect(parseTestRunAmount(null)).toBe(10);
    expect(parseTestRunAmount("25")).toBe(25);
    expect(() => parseTestRunAmount("0.5")).toThrow(SwapRejected);
    expect(() => parseTestRunAmount("5000")).toThrow(SwapRejected);
    expect(() => parseTestRunAmount("abc")).toThrow(SwapRejected);
  });
});
