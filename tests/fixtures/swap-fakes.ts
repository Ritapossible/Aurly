/** Fakes for the swap path: a fixed pick, an echoing quote, an unsigned transaction. No network. */
import { Keypair, PublicKey, SystemProgram, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { GRAMS_PER_TROY_OUNCE } from "@/lib/constants";
import type { SwapDeps } from "@/lib/swap";
import type { JupiterQuote } from "@/lib/jupiter";
import type { PickResult } from "@/lib/pick/types";

export const XAUT0 = "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P";
export const OZ = 3_000;
export const GRAM = OZ / GRAMS_PER_TROY_OUNCE;
export const wallet = Keypair.generate().publicKey;
const BLOCKHASH = "11111111111111111111111111111111";

export function unsignedTx(payer: PublicKey, extraSigner?: PublicKey): string {
  const instructions = [SystemProgram.transfer({ fromPubkey: payer, toPubkey: Keypair.generate().publicKey, lamports: 1 })];
  if (extraSigner) {
    instructions.push(SystemProgram.transfer({ fromPubkey: extraSigner, toPubkey: payer, lamports: 1 }));
  }
  const message = new TransactionMessage({ payerKey: payer, recentBlockhash: BLOCKHASH, instructions }).compileToV0Message();
  return Buffer.from(new VersionedTransaction(message).serialize()).toString("base64");
}

export const pick = {
  reference: { usdPerTroyOunce: OZ, usdPerGram: GRAM, lastUpdated: null },
  winner: { mint: XAUT0, name: "Tether Gold", symbol: "XAUt0", decimals: 6, unit: "troy_oz" },
} as unknown as PickResult;

/** A quote that echoes the request; `outFor` sets the output for a given input. */
export function deps(overrides: Partial<SwapDeps> & { outFor?: (amount: bigint) => bigint } = {}): SwapDeps {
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
export const fairBuy = (usdBase: bigint) => BigInt(Math.floor((Number(usdBase) / 1e6 / OZ) * 1e6));

