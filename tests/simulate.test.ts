import { describe, expect, it } from "vitest";
import { Keypair, SystemProgram } from "@solana/web3.js";
import { checkBalanceChanges, decodeTokenAccount, explainSimulationError, MAX_SOL_SPEND_LAMPORTS, TOKEN_PROGRAM, type RawAccount } from "@/lib/simulate";
import { UnsafeSwapError } from "@/lib/swap";

const wallet = Keypair.generate().publicKey;
const thief = Keypair.generate().publicKey;
const USDC = Keypair.generate().publicKey;
const GOLD = Keypair.generate().publicKey;
const OTHER = Keypair.generate().publicKey;

function tokenAccount(mint: typeof USDC, amount: bigint, opts: { owner?: typeof wallet; delegate?: typeof wallet } = {}): RawAccount {
  const data = Buffer.alloc(165);
  mint.toBuffer().copy(data, 0);
  (opts.owner ?? wallet).toBuffer().copy(data, 32);
  data.writeBigUInt64LE(amount, 64);
  if (opts.delegate) {
    data.writeUInt32LE(1, 72);
    opts.delegate.toBuffer().copy(data, 76);
  }
  data[108] = 1; // initialized
  return { lamports: 2_039_280, owner: TOKEN_PROGRAM.toBase58(), data };
}

const walletAccount = (lamports: number, owner = SystemProgram.programId.toBase58()): RawAccount => ({
  lamports,
  owner,
  data: Buffer.alloc(0),
});

const addresses = [wallet.toBase58(), "usdcAta", "goldAta", "otherAta"];
const expectation = { inMint: USDC.toBase58(), inAmount: 10_000_000n, outMint: GOLD.toBase58(), minOut: 2_500n };
const pre = [walletAccount(50_000_000), tokenAccount(USDC, 25_000_000n), null, tokenAccount(OTHER, 7n)];
const fairPost = () => [walletAccount(47_900_000), tokenAccount(USDC, 15_000_000n), tokenAccount(GOLD, 2_600n), tokenAccount(OTHER, 7n)];

const run = (post: Array<RawAccount | null>, before = pre) =>
  checkBalanceChanges(wallet.toBase58(), addresses, before, post, expectation);

describe("checkBalanceChanges", () => {
  it("accepts exactly the quoted trade, including a new gold account and its deposit", () => {
    expect(() => run(fairPost())).not.toThrow();
  });

  it("refuses spending more USDC than quoted", () => {
    const post = fairPost();
    post[1] = tokenAccount(USDC, 14_000_000n);
    expect(() => run(post)).toThrow(UnsafeSwapError);
  });

  it("refuses receiving less gold than the quote's minimum", () => {
    const post = fairPost();
    post[2] = tokenAccount(GOLD, 2_499n);
    expect(() => run(post)).toThrow(/quoted at least/);
  });

  it("refuses touching a token that isn't part of the trade", () => {
    const post = fairPost();
    post[3] = tokenAccount(OTHER, 0n);
    expect(() => run(post)).toThrow(/isn't part of the trade/);
  });

  it("refuses handing a token account to someone else", () => {
    const post = fairPost();
    post[1] = tokenAccount(USDC, 15_000_000n, { owner: thief });
    expect(() => run(post)).toThrow(/change owner/);
  });

  it("refuses adding a delegate who could spend later", () => {
    const post = fairPost();
    post[3] = tokenAccount(OTHER, 7n, { delegate: thief });
    expect(() => run(post)).toThrow(/delegate/);
  });

  it("refuses reassigning the wallet or draining its SOL", () => {
    const reassigned = fairPost();
    reassigned[0] = walletAccount(47_900_000, thief.toBase58());
    expect(() => run(reassigned)).toThrow(/plain System Program/);
    const drained = fairPost();
    drained[0] = walletAccount(50_000_000 - MAX_SOL_SPEND_LAMPORTS - 1);
    expect(() => run(drained)).toThrow(/lamports/);
  });

  it("reads the token-account layout both programs share", () => {
    const decoded = decodeTokenAccount(tokenAccount(GOLD, 42n, { delegate: thief }).data)!;
    expect(decoded).toMatchObject({ mint: GOLD.toBase58(), owner: wallet.toBase58(), amount: 42n, delegate: thief.toBase58(), closeAuthority: "none" });
  });

  it("tells an empty wallet it needs SOL for the fee", () => {
    expect(explainSimulationError([], "buy", "InvalidAccountForFee").message).toMatch(/needs a little SOL/);
    expect(explainSimulationError(["Program log: Error: insufficient funds"], "buy").message).toMatch(/enough USDC/);
    expect(explainSimulationError([], "sell", { InstructionError: [3, "Custom"] }).status).toBe(409);
  });
});
