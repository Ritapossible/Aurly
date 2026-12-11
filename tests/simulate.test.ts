import { describe, expect, it } from "vitest";
import {
  AddressLookupTableAccount,
  Keypair,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import { accountsToWatch, checkBalanceChanges, decodeTokenAccount, writableAccounts, explainSimulationError, MAX_SOL_SPEND_LAMPORTS, TOKEN_PROGRAM, type RawAccount } from "@/lib/simulate";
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

describe("which accounts are watched", () => {
  const program = Keypair.generate().publicKey;
  const direct = Keypair.generate().publicKey;
  const viaTable = Keypair.generate().publicKey;
  const readOnly = Keypair.generate().publicKey;
  const table = new AddressLookupTableAccount({
    key: Keypair.generate().publicKey,
    state: { deactivationSlot: BigInt("18446744073709551615"), lastExtendedSlot: 0, lastExtendedSlotStartIndex: 0, addresses: [viaTable, readOnly] },
  });
  const ix = new TransactionInstruction({
    programId: program,
    keys: [
      { pubkey: wallet, isSigner: true, isWritable: true },
      { pubkey: direct, isSigner: false, isWritable: true },
      { pubkey: viaTable, isSigner: false, isWritable: true },
      { pubkey: readOnly, isSigner: false, isWritable: false },
    ],
  });
  const message = new TransactionMessage({ payerKey: wallet, recentBlockhash: "11111111111111111111111111111111", instructions: [ix] }).compileToV0Message([table]);
  const tx = new VersionedTransaction(message);

  it("resolves lookup tables and keeps only accounts the transaction can write to", () => {
    expect(tx.message.addressTableLookups).toHaveLength(1);
    const writable = writableAccounts(tx, [table]);
    expect(writable.has(direct.toBase58())).toBe(true);
    expect(writable.has(viaTable.toBase58())).toBe(true);
    expect(writable.has(readOnly.toBase58())).toBe(false);
  });

  it("watches every writable token account of the wallet's, with no cap", () => {
    const many = Array.from({ length: 120 }, () => Keypair.generate().publicKey.toBase58());
    const writable = new Set([...many, direct.toBase58()]);
    const watched = accountsToWatch(wallet.toBase58(), ["tradeA", "tradeB"], [...many, direct.toBase58(), readOnly.toBase58()], writable);
    expect(watched.slice(0, 3)).toEqual([wallet.toBase58(), "tradeA", "tradeB"]);
    expect(watched).toHaveLength(3 + 121);
    expect(watched).not.toContain(readOnly.toBase58());
  });
});

describe("fundsShortfall", async () => {
  const { fundsShortfall } = await import("@/lib/simulate");
  const owner = wallet.toBase58();
  const sol = (lamports: number): RawAccount => ({ lamports, owner: SystemProgram.programId.toBase58(), data: Buffer.alloc(0) });
  const expectBuy = { inMint: USDC.toBase58(), inAmount: 10_000_000n, outMint: GOLD.toBase58(), minOut: 1n };
  const addrs = [owner, "a", "b"];

  it("says plainly when the wallet has no USDC, too little, or no SOL", () => {
    expect(fundsShortfall(owner, addrs, [sol(1e9), null, null], expectBuy, "buy")?.message).toMatch(/no USDC on Solana yet/);
    expect(fundsShortfall(owner, addrs, [sol(1e9), tokenAccount(USDC, 5_000_000n), null], expectBuy, "buy")?.message).toMatch(/enough USDC/);
    expect(fundsShortfall(owner, addrs, [sol(0), tokenAccount(USDC, 10_000_000n), null], expectBuy, "buy")?.message).toMatch(/little SOL/);
    expect(fundsShortfall(owner, addrs, [null, tokenAccount(USDC, 10_000_000n), null], expectBuy, "buy")?.message).toMatch(/little SOL/);
  });

  it("passes a funded wallet and ignores tokens it doesn't own", () => {
    expect(fundsShortfall(owner, addrs, [sol(1e9), tokenAccount(USDC, 10_000_000n), null], expectBuy, "buy")).toBeNull();
    expect(fundsShortfall(owner, addrs, [sol(1e9), tokenAccount(USDC, 10_000_000n, { owner: thief }), null], expectBuy, "buy")?.status).toBe(409);
  });
});

describe("associated token accounts", () => {
  it("derives the same account addresses the chain uses, from a recorded mainnet buy", async () => {
    const { associatedTokenAddress } = await import("@/lib/simulate");
    const { PublicKey } = await import("@solana/web3.js");
    const recorded = (await import("./fixtures/xaut0-buy-tx.json")).default.result;
    const keys = recorded.transaction.message.accountKeys.map((k: { pubkey: string }) => k.pubkey);
    for (const balance of recorded.meta.postTokenBalances) {
      const derived = associatedTokenAddress(new PublicKey(balance.owner), new PublicKey(balance.mint), new PublicKey(balance.programId));
      if (balance.owner === keys[0]) expect(derived.toBase58()).toBe(keys[balance.accountIndex]);
    }
  });
});

describe("gifts", async () => {
  const { fundsShortfall } = await import("@/lib/simulate");
  const friend = Keypair.generate().publicKey;
  const giftAddresses = [wallet.toBase58(), "usdcAta", "goldAta", "friendGold"];
  const gift = { ...expectation, recipient: friend.toBase58() };
  const giftPre = [walletAccount(50_000_000), tokenAccount(USDC, 25_000_000n), null, null];
  const giftPost = () => [walletAccount(47_900_000), tokenAccount(USDC, 15_000_000n), null, tokenAccount(GOLD, 2_600n, { owner: friend })];
  const runGift = (post: Array<RawAccount | null>, before = giftPre) =>
    checkBalanceChanges(wallet.toBase58(), giftAddresses, before, post, gift);

  it("accepts gold landing in a new account the recipient owns", () => {
    expect(() => runGift(giftPost())).not.toThrow();
  });

  it("counts only what the recipient gains when they already hold gold", () => {
    const before = [...giftPre];
    before[3] = tokenAccount(GOLD, 1_000_000n, { owner: friend });
    const post = giftPost();
    post[3] = tokenAccount(GOLD, 1_000_000n + 2_600n, { owner: friend });
    expect(() => runGift(post, before)).not.toThrow();
    post[3] = tokenAccount(GOLD, 1_000_000n + 2_499n, { owner: friend });
    expect(() => runGift(post, before)).toThrow(/recipient would receive/);
  });

  it("refuses a gift whose gold lands in the buyer's own wallet instead", () => {
    const post = giftPost();
    post[2] = tokenAccount(GOLD, 2_600n);
    post[3] = null;
    expect(() => runGift(post)).toThrow(/recipient would receive 0/);
  });

  it("refuses a gift that gives anyone a hold over the recipient's gold", () => {
    const post = giftPost();
    post[3] = tokenAccount(GOLD, 2_600n, { owner: friend, delegate: thief });
    expect(() => runGift(post)).toThrow(/new authority/);
  });

  it("refuses a gift that also takes the buyer's own gold", () => {
    const before = [...giftPre];
    before[2] = tokenAccount(GOLD, 5_000n);
    const post = giftPost();
    post[2] = tokenAccount(GOLD, 4_000n);
    expect(() => runGift(post, before)).toThrow(/isn't part of the trade/);
  });

  it("asks for a little SOL when the recipient's gold account has to be opened", () => {
    const sol = (lamports: number): RawAccount => ({ lamports, owner: SystemProgram.programId.toBase58(), data: Buffer.alloc(0) });
    const usdc = tokenAccount(USDC, 10_000_000n);
    expect(fundsShortfall(wallet.toBase58(), giftAddresses, [sol(1_000_000), usdc, null, null], gift, "buy")?.message).toMatch(/0\.0021 SOL/);
    expect(fundsShortfall(wallet.toBase58(), giftAddresses, [sol(5_000_000), usdc, null, null], gift, "buy")).toBeNull();
    const held = tokenAccount(GOLD, 1n, { owner: friend });
    expect(fundsShortfall(wallet.toBase58(), giftAddresses, [sol(1_000_000), usdc, null, held], gift, "buy")).toBeNull();
  });
});
