import { describe, expect, it } from "vitest";
import { Keypair, PublicKey, SystemProgram, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { checkQuote, checkTransaction, prepareSwap, SwapRejected, UnsafeSwapError, type SwapDeps } from "@/lib/swap";
import { GRAMS_PER_TROY_OUNCE, USDC_MINT } from "@/lib/constants";
import type { JupiterQuote } from "@/lib/jupiter";
import type { PickResult } from "@/lib/pick/types";

const XAUT0 = "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P";
const OZ = 3_000;
const GRAM = OZ / GRAMS_PER_TROY_OUNCE;
const wallet = Keypair.generate().publicKey;
const BLOCKHASH = "11111111111111111111111111111111";

function unsignedTx(payer: PublicKey, extraSigner?: PublicKey): string {
  const instructions = [SystemProgram.transfer({ fromPubkey: payer, toPubkey: Keypair.generate().publicKey, lamports: 1 })];
  if (extraSigner) {
    instructions.push(SystemProgram.transfer({ fromPubkey: extraSigner, toPubkey: payer, lamports: 1 }));
  }
  const message = new TransactionMessage({ payerKey: payer, recentBlockhash: BLOCKHASH, instructions }).compileToV0Message();
  return Buffer.from(new VersionedTransaction(message).serialize()).toString("base64");
}

const pick = {
  reference: { usdPerTroyOunce: OZ, usdPerGram: GRAM, lastUpdated: null },
  winner: { mint: XAUT0, name: "Tether Gold", symbol: "XAUt0", decimals: 6, unit: "troy_oz" },
} as unknown as PickResult;

/** A quote that echoes the request; `outFor` sets the output for a given input. */
function deps(overrides: Partial<SwapDeps> & { outFor?: (amount: bigint) => bigint } = {}): SwapDeps {
  const outFor = overrides.outFor ?? ((amount) => amount);
  return {
    pick: async () => ({ result: pick, at: Date.now(), stale: false }),
    quote: async (inputMint, outputMint, amount) =>
      ({
        inputMint,
        outputMint,
        inAmount: amount.toString(),
        outAmount: outFor(amount).toString(),
        otherAmountThreshold: ((outFor(amount) * 9_950n) / 10_000n).toString(),
        slippageBps: 50,
        priceImpactPct: "0",
        routePlan: [],
      }) as JupiterQuote,
    build: async () => ({ swapTransaction: unsignedTx(wallet), lastValidBlockHeight: 1 }),
    decimals: async () => 6,
    simulate: async () => {},
    ...overrides,
  };
}

// $10 buys exactly $10 of gold at the reference price: 10 / OZ ounces, in 6-decimal base units.
const fairBuy = (usdBase: bigint) => BigInt(Math.floor((Number(usdBase) / 1e6 / OZ) * 1e6));

describe("prepareSwap: buy", () => {
  it("buys the live pick's mint and reports grams and cost", async () => {
    const swap = await prepareSwap({ wallet: wallet.toBase58(), direction: "buy", usd: 10 }, deps({ outFor: fairBuy }));
    expect(swap.mint).toBe(XAUT0);
    expect(swap.grams).toBeCloseTo(10 / GRAM, 3);
    expect(Math.abs(swap.cost)).toBeLessThan(0.001);
    expect(swap.warning).toBeNull();
  });

  it("tells a smart wallet it isn't supported yet, and rejects what isn't an address", async () => {
    const [smart] = PublicKey.findProgramAddressSync([Buffer.from("vault")], SystemProgram.programId);
    await expect(prepareSwap({ wallet: smart.toBase58(), direction: "buy", usd: 10 }, deps({ outFor: fairBuy }))).rejects.toMatchObject({
      status: 400,
      message: expect.stringMatching(/Smart wallets aren't supported yet/),
    });
    await expect(prepareSwap({ wallet: "not-a-wallet", direction: "buy", usd: 10 }, deps({ outFor: fairBuy }))).rejects.toMatchObject({
      status: 400,
      message: "That isn't a Solana wallet address.",
    });
  });

  it("refuses a buy that names any token but the pick", async () => {
    const request = prepareSwap({ wallet: wallet.toBase58(), direction: "buy", usd: 10, mint: USDC_MINT }, deps({ outFor: fairBuy }));
    await expect(request).rejects.toMatchObject({ name: "SwapRejected", status: 409 });
  });

  it("accepts a buy that names the pick itself", async () => {
    const swap = await prepareSwap({ wallet: wallet.toBase58(), direction: "buy", usd: 10, mint: XAUT0 }, deps({ outFor: fairBuy }));
    expect(swap.mint).toBe(XAUT0);
  });

  it("refuses when buying would cost more than 1% over gold", async () => {
    const pricey = (a: bigint) => (fairBuy(a) * 97n) / 100n;
    await expect(
      prepareSwap({ wallet: wallet.toBase58(), direction: "buy", usd: 10 }, deps({ outFor: pricey })),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("refuses when the quote is fine but its worst accepted fill costs more than 1%", async () => {
    // 0.7% over gold as quoted; with 0.5% slippage the worst fill is about 1.2% over.
    const close = (a: bigint) => (fairBuy(a) * 993n) / 1000n;
    await expect(
      prepareSwap({ wallet: wallet.toBase58(), direction: "buy", usd: 10 }, deps({ outFor: close })),
    ).rejects.toMatchObject({ status: 409, message: expect.stringContaining("up to") });
  });

  it("reports the worst-case cost alongside the quoted one", async () => {
    const swap = await prepareSwap({ wallet: wallet.toBase58(), direction: "buy", usd: 10 }, deps({ outFor: fairBuy }));
    expect(swap.maxCost).toBeGreaterThan(swap.cost);
    expect(swap.maxCost).toBeLessThan(0.01);
  });

  it("refuses a quote whose minimum is looser than our slippage", async () => {
    const loose = deps({
      outFor: fairBuy,
      quote: async (inputMint, outputMint, amount) =>
        ({
          inputMint,
          outputMint,
          inAmount: amount.toString(),
          outAmount: fairBuy(amount).toString(),
          otherAmountThreshold: ((fairBuy(amount) * 9_000n) / 10_000n).toString(),
          slippageBps: 50,
          priceImpactPct: "0",
          routePlan: [],
        }) as JupiterQuote,
    });
    await expect(prepareSwap({ wallet: wallet.toBase58(), direction: "buy", usd: 10 }, loose)).rejects.toBeInstanceOf(UnsafeSwapError);
  });

  it.each([0, 0.5, 501, "ten", null, Infinity])("refuses a buy of %s", async (usd) => {
    await expect(prepareSwap({ wallet: wallet.toBase58(), direction: "buy", usd }, deps())).rejects.toBeInstanceOf(SwapRejected);
  });

  it("refuses when nothing passes the pick", async () => {
    const empty = { ...pick, winner: null } as PickResult;
    await expect(
      prepareSwap(
        { wallet: wallet.toBase58(), direction: "buy", usd: 10 },
        deps({ pick: async () => ({ result: empty, at: 0, stale: false }) }),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("refuses a transaction whose fee payer isn't the user", async () => {
    const other = Keypair.generate().publicKey;
    await expect(
      prepareSwap(
        { wallet: wallet.toBase58(), direction: "buy", usd: 10 },
        deps({ outFor: fairBuy, build: async () => ({ swapTransaction: unsignedTx(other), lastValidBlockHeight: 1 }) }),
      ),
    ).rejects.toBeInstanceOf(UnsafeSwapError);
  });
});

describe("prepareSwap: sell", () => {
  const oneTenthOunce = "100000";
  const fairSell = (amount: bigint) => BigInt(Math.floor((Number(amount) / 1e6) * OZ * 1e6));

  it("sells a policy gold mint, using server-side decimals", async () => {
    const swap = await prepareSwap(
      { wallet: wallet.toBase58(), direction: "sell", mint: XAUT0, amount: oneTenthOunce, decimals: 0 },
      deps({ outFor: fairSell }),
    );
    expect(swap.grams).toBeCloseTo(0.1 * GRAMS_PER_TROY_OUNCE, 6); // client's decimals: 0 is ignored
    expect(swap.usdOut).toBeCloseTo(300, 6);
    expect(swap.warning).toBeNull();
  });

  it("never blocks a sell, but warns when it returns noticeably less than gold", async () => {
    const poor = (a: bigint) => (fairSell(a) * 95n) / 100n;
    const swap = await prepareSwap(
      { wallet: wallet.toBase58(), direction: "sell", mint: XAUT0, amount: oneTenthOunce },
      deps({ outFor: poor }),
    );
    expect(swap.warning).toMatch(/less than gold's price/);
  });

  it.each([
    ["an unlisted mint", { mint: USDC_MINT, amount: "1" }],
    ["a fund share", { mint: "Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re", amount: "1" }],
    ["a zero amount", { mint: XAUT0, amount: "0" }],
    ["a numeric amount", { mint: XAUT0, amount: 5 }],
    ["a negative amount", { mint: XAUT0, amount: "-5" }],
  ])("refuses %s", async (_label, extra) => {
    await expect(
      prepareSwap({ wallet: wallet.toBase58(), direction: "sell", ...extra }, deps()),
    ).rejects.toBeInstanceOf(SwapRejected);
  });
});

describe("request validation", () => {
  it.each([
    ["no body", null],
    ["a bad wallet", { wallet: "not-a-wallet", direction: "buy", usd: 10 }],
    ["a program-derived (off-curve) address", { wallet: PublicKey.findProgramAddressSync([Buffer.from("x")], SystemProgram.programId)[0].toBase58(), direction: "buy", usd: 10 }],
    ["a bad direction", { wallet: "", direction: "swap" }],
  ])("refuses %s", async (_label, body) => {
    await expect(prepareSwap(body, deps())).rejects.toBeInstanceOf(SwapRejected);
  });
});

describe("checkQuote", () => {
  const good = {
    inputMint: USDC_MINT,
    outputMint: XAUT0,
    inAmount: "10000000",
    outAmount: "2661",
    otherAmountThreshold: "2647",
    slippageBps: 50,
  } as JupiterQuote;

  it("accepts the quote that was asked for", () => {
    expect(() => checkQuote(good, USDC_MINT, XAUT0, 10_000_000n)).not.toThrow();
  });

  it.each([
    ["another output mint", { outputMint: USDC_MINT }],
    ["another input amount", { inAmount: "20000000" }],
    ["an empty output", { outAmount: "0" }],
    ["looser slippage", { slippageBps: 300 }],
  ])("rejects %s", (_label, change) => {
    expect(() => checkQuote({ ...good, ...change } as JupiterQuote, USDC_MINT, XAUT0, 10_000_000n)).toThrow(UnsafeSwapError);
  });
});

describe("checkTransaction", () => {
  it("accepts an unsigned transaction paid for and signed only by the user", () => {
    expect(() => checkTransaction(unsignedTx(wallet), wallet)).not.toThrow();
  });

  it("rejects one that needs a second signer", () => {
    expect(() => checkTransaction(unsignedTx(wallet, Keypair.generate().publicKey), wallet)).toThrow(/2 signatures/);
  });

  it("rejects one that is already signed", () => {
    const tx = VersionedTransaction.deserialize(Buffer.from(unsignedTx(wallet), "base64"));
    tx.signatures[0] = new Uint8Array(64).fill(7);
    expect(() => checkTransaction(Buffer.from(tx.serialize()).toString("base64"), wallet)).toThrow(/already signed/);
  });

  it("rejects garbage", () => {
    expect(() => checkTransaction("bm90IGEgdHJhbnNhY3Rpb24=", wallet)).toThrow(UnsafeSwapError);
  });
});

describe("previewSell", () => {
  it("quotes a sell with no wallet and no transaction", async () => {
    const { previewSell } = await import("@/lib/swap");
    // 0.01 oz in 6-decimal base units, sold at exactly gold's price.
    const preview = await previewSell(XAUT0, "10000", deps({ outFor: (amount) => BigInt(Math.round((Number(amount) / 1e6) * OZ * 1e6)) }));
    expect(preview.grams).toBeCloseTo(0.01 * GRAMS_PER_TROY_OUNCE, 6);
    expect(preview.usdOut).toBeCloseTo(30, 6);
    expect(Math.abs(preview.cost)).toBeLessThan(1e-6);
    expect(preview.warning).toBeNull();
    expect(preview).not.toHaveProperty("transaction");
  });

  it("refuses anything that isn't policy gold", async () => {
    const { previewSell } = await import("@/lib/swap");
    await expect(previewSell(USDC_MINT, "10000", deps())).rejects.toMatchObject({ status: 400 });
    await expect(previewSell(XAUT0, "-5", deps())).rejects.toMatchObject({ status: 400 });
  });
});

describe("simulation before the wallet sees it", () => {
  it("passes the quoted amounts to the simulation", async () => {
    const seen: unknown[] = [];
    await prepareSwap(
      { wallet: wallet.toBase58(), direction: "buy", usd: 10 },
      deps({ outFor: fairBuy, simulate: async (_b, _w, expect, direction) => void seen.push({ ...expect, direction }) }),
    );
    expect(seen).toEqual([{ inMint: USDC_MINT, inAmount: 10_000_000n, outMint: XAUT0, minOut: (fairBuy(10_000_000n) * 9_950n) / 10_000n, direction: "buy" }]);
  });

  it("returns nothing when the simulation refuses the transaction", async () => {
    const request = prepareSwap(
      { wallet: wallet.toBase58(), direction: "buy", usd: 10 },
      deps({
        outFor: fairBuy,
        simulate: async () => {
          throw new UnsafeSwapError("Would take 5 of some other token");
        },
      }),
    );
    await expect(request).rejects.toBeInstanceOf(UnsafeSwapError);
  });
});
