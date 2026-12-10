import { describe, expect, it } from "vitest";
import { Keypair } from "@solana/web3.js";
import {
  actualTrade,
  explainError,
  settle,
  signatureOutcome,
  TransactionFailedError,
  TransactionUnknownError,
} from "@/lib/client/transactions";
import { sellAmount } from "@/lib/client/sell";
import { USDC_MINT } from "@/lib/constants";

const sent = { signature: "sig1", blockhash: "hash" };
type Status = { err: unknown; confirmationStatus?: string } | null;

function chain(opts: { confirm?: () => Promise<{ value: { err: unknown } }>; status?: Status | Error }) {
  return {
    confirmTransaction: opts.confirm ?? (async () => ({ value: { err: null } })),
    getSignatureStatuses: async () => {
      if (opts.status instanceof Error) throw opts.status;
      return { context: { slot: 1 }, value: [opts.status ?? null] };
    },
  } as never;
}

describe("settle: a failure to watch is not a failure to send", () => {
  it("resolves when confirmation succeeds", async () => {
    await expect(settle(chain({}), sent, 100)).resolves.toBeUndefined();
  });

  it("reports an onchain failure with its signature", async () => {
    const failed = chain({ confirm: async () => ({ value: { err: { InstructionError: [0, "x"] } } }) });
    await expect(settle(failed, sent, 100)).rejects.toBeInstanceOf(TransactionFailedError);
  });

  it("asks the chain when watching breaks, and succeeds if it landed", async () => {
    const landed = chain({
      confirm: async () => {
        throw new Error("websocket closed");
      },
      status: { err: null, confirmationStatus: "confirmed" },
    });
    await expect(settle(landed, sent, 100)).resolves.toBeUndefined();
  });

  it("says 'unknown', never 'nothing was sent', when the chain can't say yet", async () => {
    const unclear = chain({
      confirm: async () => {
        throw new Error("block height exceeded");
      },
      status: null,
    });
    const error = await settle(unclear, sent, 100).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TransactionUnknownError);
    expect((error as TransactionUnknownError).signature).toBe("sig1");
    expect(explainError(error)).not.toMatch(/Nothing was sent/);
  });
});

describe("signatureOutcome", () => {
  it("reads confirmed, failed and unknown", async () => {
    expect(await signatureOutcome(chain({ status: { err: null, confirmationStatus: "finalized" } }), "s")).toBe("confirmed");
    expect(await signatureOutcome(chain({ status: { err: "boom", confirmationStatus: "confirmed" } }), "s")).toBe("failed");
    expect(await signatureOutcome(chain({ status: { err: null, confirmationStatus: "processed" } }), "s")).toBe("unknown");
    expect(await signatureOutcome(chain({ status: new Error("rpc down") }), "s")).toBe("unknown");
  });
});

describe("actualTrade: the ledger records what the chain did, not the quote", () => {
  const payer = Keypair.generate().publicKey.toBase58();
  const GOLD = Keypair.generate().publicKey.toBase58();
  const bal = (mint: string, amount: string, decimals: number) => ({ mint, owner: payer, uiTokenAmount: { amount, decimals } });

  it("returns the executed grams and dollars", async () => {
    const tx = {
      blockTime: 1,
      meta: {
        err: null,
        preTokenBalances: [bal(USDC_MINT, "10000000", 6), bal(GOLD, "0", 6)],
        postTokenBalances: [bal(USDC_MINT, "0", 6), bal(GOLD, "2650", 6)],
      },
      transaction: { signatures: ["sig1"], message: { accountKeys: [{ pubkey: payer, signer: true }] } },
    };
    const connection = { getParsedTransaction: async () => tx } as never;
    const result = await actualTrade(connection, "sig1", { mint: GOLD, symbol: "G", unit: "troy_oz" });
    expect(result?.usd).toBe(10);
    expect(result?.grams).toBeCloseTo(0.00265 * 31.1034768, 9);
  });

  it("returns null when the transaction can't be read yet", async () => {
    const connection = { getParsedTransaction: async () => null } as never;
    expect(await actualTrade(connection, "sig1", { mint: GOLD, symbol: "G", unit: "troy_oz" })).toBeNull();
  });
});

describe("sellAmount", () => {
  it("sells exact fractions, rounding down, and all of it exactly", () => {
    expect(sellAmount({ amount: "1001" }, 1)).toBe(1001n);
    expect(sellAmount({ amount: "1001" }, 0.5)).toBe(500n);
    expect(sellAmount({ amount: "1001" }, 0.25)).toBe(250n);
    expect(sellAmount({ amount: "3" }, 0.25)).toBe(0n);
  });
});
