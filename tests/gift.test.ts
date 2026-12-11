import { describe, expect, it } from "vitest";
import {
  ComputeBudgetProgram,
  Keypair,
  PublicKey,
  SystemProgram,
  TransactionMessage,
  VersionedTransaction,
  type AccountInfo,
} from "@solana/web3.js";
import { buildGift, createAccountIdempotent, withAccountCreation } from "@/lib/gift";
import { ASSOCIATED_TOKEN_PROGRAM, associatedTokenAddress, TOKEN_PROGRAM } from "@/lib/simulate";
import { prepareSwap } from "@/lib/swap";
import type { JupiterQuote } from "@/lib/jupiter";
import { XAUT0, deps, fairBuy, unsignedTx, wallet } from "./fixtures/swap-fakes";

const BLOCKHASH = "11111111111111111111111111111111";
const friend = Keypair.generate().publicKey;
const mint = new PublicKey(XAUT0);

function swapTx(payer: PublicKey): string {
  const message = new TransactionMessage({
    payerKey: payer,
    recentBlockhash: BLOCKHASH,
    instructions: [
      ComputeBudgetProgram.setComputeUnitLimit({ units: 200_000 }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 1 }),
      SystemProgram.transfer({ fromPubkey: payer, toPubkey: Keypair.generate().publicKey, lamports: 1 }),
    ],
  }).compileToV0Message();
  return Buffer.from(new VersionedTransaction(message).serialize()).toString("base64");
}

const account = (owner: PublicKey): AccountInfo<Buffer> => ({ owner, lamports: 1, data: Buffer.alloc(0), executable: false, rentEpoch: 0 });

function fakeConnection(state: Map<string, AccountInfo<Buffer> | null>) {
  return {
    getMultipleAccountsInfo: async (keys: PublicKey[]) => keys.map((k) => state.get(k.toBase58()) ?? null),
    getAddressLookupTable: async () => ({ context: { slot: 0 }, value: null }),
  } as never;
}

const quote = { outputMint: XAUT0 } as JupiterQuote;

describe("opening the recipient's gold account", () => {
  it("uses the associated token program's create-if-missing instruction, paid by the buyer", () => {
    const ix = createAccountIdempotent(wallet, friend, mint, TOKEN_PROGRAM);
    expect(ix.programId.equals(ASSOCIATED_TOKEN_PROGRAM)).toBe(true);
    expect([...ix.data]).toEqual([1]);
    expect(ix.keys[0]).toMatchObject({ isSigner: true, isWritable: true });
    expect(ix.keys[0]!.pubkey.equals(wallet)).toBe(true);
    expect(ix.keys[1]!.pubkey.equals(associatedTokenAddress(friend, mint, TOKEN_PROGRAM))).toBe(true);
    expect(ix.keys[2]!.pubkey.equals(friend)).toBe(true);
  });

  it("goes right after the compute-budget settings and keeps the payer and blockhash", () => {
    const out = VersionedTransaction.deserialize(
      Buffer.from(withAccountCreation(swapTx(wallet), [], createAccountIdempotent(wallet, friend, mint, TOKEN_PROGRAM)), "base64"),
    );
    const programs = out.message.compiledInstructions.map((ix) => out.message.staticAccountKeys[ix.programIdIndex]!.toBase58());
    expect(programs).toEqual([
      ComputeBudgetProgram.programId.toBase58(),
      ComputeBudgetProgram.programId.toBase58(),
      ASSOCIATED_TOKEN_PROGRAM.toBase58(),
      SystemProgram.programId.toBase58(),
    ]);
    expect(out.message.staticAccountKeys[0]!.equals(wallet)).toBe(true);
    expect(out.message.recentBlockhash).toBe(BLOCKHASH);
    expect(out.message.header.numRequiredSignatures).toBe(1);
  });
});

describe("buildGift", () => {
  const destination = associatedTokenAddress(friend, mint, TOKEN_PROGRAM).toBase58();

  it("sends the gold to the recipient's account and opens it when it doesn't exist", async () => {
    let asked = "";
    const tx = await buildGift(quote, wallet.toBase58(), friend.toBase58(), {
      connection: fakeConnection(new Map([[XAUT0, account(TOKEN_PROGRAM)]])),
      build: async (_q, _u, dest) => {
        asked = dest;
        return { swapTransaction: swapTx(wallet), lastValidBlockHeight: 7 };
      },
    });
    expect(asked).toBe(destination);
    const parsed = VersionedTransaction.deserialize(Buffer.from(tx.swapTransaction, "base64"));
    expect(parsed.message.compiledInstructions).toHaveLength(4);
    expect(tx.lastValidBlockHeight).toBe(7);
  });

  it("leaves Jupiter's transaction alone when the recipient already holds the gold", async () => {
    const original = swapTx(wallet);
    const tx = await buildGift(quote, wallet.toBase58(), friend.toBase58(), {
      connection: fakeConnection(new Map([[XAUT0, account(TOKEN_PROGRAM)], [destination, account(TOKEN_PROGRAM)]])),
      build: async () => ({ swapTransaction: original, lastValidBlockHeight: 7 }),
    });
    expect(tx.swapTransaction).toBe(original);
  });

  it("refuses an address that is a token account or program rather than a wallet", async () => {
    const request = buildGift(quote, wallet.toBase58(), friend.toBase58(), {
      connection: fakeConnection(new Map([[friend.toBase58(), account(TOKEN_PROGRAM)], [XAUT0, account(TOKEN_PROGRAM)]])),
      build: async () => ({ swapTransaction: swapTx(wallet), lastValidBlockHeight: 7 }),
    });
    await expect(request).rejects.toMatchObject({ status: 400, message: expect.stringMatching(/isn't a personal wallet/) });
  });
});

describe("prepareSwap: gifts", () => {
  it("passes the recipient to the builder and the simulation, and says who gets the gold", async () => {
    const seen: { recipient?: string; simulated?: string; maxAccounts?: number } = {};
    const swap = await prepareSwap(
      { wallet: wallet.toBase58(), direction: "buy", usd: 10, recipient: friend.toBase58() },
      deps({
        outFor: fairBuy,
        quote: async (inputMint, outputMint, amount, options) => {
          seen.maxAccounts = options?.maxAccounts;
          const out = fairBuy(amount);
          return { inputMint, outputMint, inAmount: amount.toString(), outAmount: out.toString(), otherAmountThreshold: ((out * 9_950n) / 10_000n).toString(), slippageBps: 50, priceImpactPct: "0", routePlan: [] } as JupiterQuote;
        },
        build: async (_q, _u, recipient) => {
          seen.recipient = recipient;
          return { swapTransaction: unsignedTx(wallet), lastValidBlockHeight: 1 };
        },
        simulate: async (_b, _w, expect) => {
          seen.simulated = expect.recipient;
        },
      }),
    );
    expect(swap.recipient).toBe(friend.toBase58());
    expect(seen).toEqual({ recipient: friend.toBase58(), simulated: friend.toBase58(), maxAccounts: 48 });
  });

  it("buys for the buyer when no recipient is given", async () => {
    const swap = await prepareSwap({ wallet: wallet.toBase58(), direction: "buy", usd: 10, recipient: "" }, deps({ outFor: fairBuy }));
    expect(swap.recipient).toBeNull();
  });

  it.each([
    ["the buyer's own wallet", () => wallet.toBase58(), /your own wallet/],
    ["text that isn't an address", () => "my-sister", /isn't a Solana wallet address/],
    ["a program-owned address", () => PublicKey.findProgramAddressSync([Buffer.from("vault")], SystemProgram.programId)[0].toBase58(), /regular Solana wallet/],
  ])("refuses a gift to %s", async (_label, recipient, message) => {
    await expect(
      prepareSwap({ wallet: wallet.toBase58(), direction: "buy", usd: 10, recipient: recipient() }, deps({ outFor: fairBuy })),
    ).rejects.toMatchObject({ status: 400, message: expect.stringMatching(message) });
  });

  it("refuses a sell with a recipient", async () => {
    await expect(
      prepareSwap({ wallet: wallet.toBase58(), direction: "sell", mint: XAUT0, amount: "1000", recipient: friend.toBase58() }, deps()),
    ).rejects.toMatchObject({ status: 400 });
  });
});
