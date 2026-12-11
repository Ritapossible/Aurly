/**
 * The last check before a transaction reaches the user's wallet: run it in a simulation and
 * compare every account the wallet owns before and after. Server only.
 *
 * The quote says what should happen; this proves what the transaction would actually do. It is
 * refused unless:
 *   - the token spent drops by exactly the amount quoted, and nothing else is spent;
 *   - the token bought rises by at least the quote's minimum, in the wallet or, for a gift, in an
 *     account the recipient owns (and the wallet's own gold never goes down);
 *   - no other token the wallet holds goes down;
 *   - every token account keeps its owner, delegate and close authority;
 *   - the wallet stays a plain wallet (owned by the System Program) and spends at most a little SOL
 *     on fees and a new token account's deposit.
 *
 * Which accounts are watched: a transaction can only change accounts it marks writable, so every
 * token account of the wallet's that the transaction can write to (lookup tables included) is
 * watched, plus the trade's own token accounts. There is no cap: a transaction that writes to more
 * of the wallet's accounts simply takes more simulation runs, and they run in parallel.
 */
import {
  PublicKey,
  SystemProgram,
  VersionedTransaction,
  type AddressLookupTableAccount,
  type Connection,
} from "@solana/web3.js";
import { UnsafeSwapError, SwapRejected } from "./swap";

export const TOKEN_PROGRAM = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const TOKEN_2022_PROGRAM = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
export const ASSOCIATED_TOKEN_PROGRAM = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");

/** Network fee, priority fee (capped at 0.001 SOL) and one token account's deposit, with room to spare. */
export const MAX_SOL_SPEND_LAMPORTS = 10_000_000;
/** Simulations return at most 18 accounts on public mainnet RPC: the wallet plus 17 per run. */
const PER_SIMULATION = 17;

export interface SimExpectation {
  inMint: string;
  inAmount: bigint;
  outMint: string;
  minOut: bigint;
  /** For a gift: the wallet the gold goes to. */
  recipient?: string;
}

/** One account's state, before or after. `null` when the account doesn't exist. */
export interface RawAccount {
  lamports: number;
  owner: string;
  data: Buffer;
}

export interface TokenState {
  mint: string;
  owner: string;
  amount: bigint;
  /** COption<Pubkey> bytes: compared as-is. */
  delegate: string;
  closeAuthority: string;
}

/** The base token-account layout, shared by both token programs: 165 bytes. */
export function decodeTokenAccount(data: Buffer): TokenState | null {
  if (data.length < 165) return null;
  return {
    mint: new PublicKey(data.subarray(0, 32)).toBase58(),
    owner: new PublicKey(data.subarray(32, 64)).toBase58(),
    amount: data.readBigUInt64LE(64),
    delegate: data.readUInt32LE(72) === 0 ? "none" : new PublicKey(data.subarray(76, 108)).toBase58(),
    closeAuthority: data.readUInt32LE(129) === 0 ? "none" : new PublicKey(data.subarray(133, 165)).toBase58(),
  };
}

function isTokenProgram(owner: string): boolean {
  return owner === TOKEN_PROGRAM.toBase58() || owner === TOKEN_2022_PROGRAM.toBase58();
}

export function associatedTokenAddress(wallet: PublicKey, mint: PublicKey, program: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync([wallet.toBuffer(), program.toBuffer(), mint.toBuffer()], ASSOCIATED_TOKEN_PROGRAM)[0];
}

/**
 * Compares the wallet and its token accounts before and after. `accounts[0]` is the wallet.
 * Throws UnsafeSwapError when the transaction would do anything but the quoted trade.
 */
export function checkBalanceChanges(
  wallet: string,
  addresses: string[],
  pre: Array<RawAccount | null>,
  post: Array<RawAccount | null>,
  expect: SimExpectation,
): void {
  const walletPost = post[0];
  const walletPre = pre[0];
  if (!walletPost || walletPost.owner !== SystemProgram.programId.toBase58()) {
    throw new UnsafeSwapError("The wallet would no longer be a plain System Program account");
  }
  const solChange = walletPost.lamports - (walletPre?.lamports ?? 0);
  if (solChange < -MAX_SOL_SPEND_LAMPORTS) {
    throw new UnsafeSwapError(`The wallet would spend ${-solChange} lamports of SOL`);
  }

  const change = new Map<string, bigint>();
  const add = (mint: string, delta: bigint) => change.set(mint, (change.get(mint) ?? 0n) + delta);

  let gifted = 0n;
  for (let i = 1; i < addresses.length; i++) {
    const before = pre[i] && isTokenProgram(pre[i]!.owner) ? decodeTokenAccount(pre[i]!.data) : null;
    const after = post[i] && isTokenProgram(post[i]!.owner) ? decodeTokenAccount(post[i]!.data) : null;
    if (expect.recipient && (before ?? after)?.owner === expect.recipient) {
      // The recipient's gold account: it must stay theirs, hold only the gold, and gain no delegate.
      if (!after || after.owner !== expect.recipient || after.mint !== expect.outMint) {
        throw new UnsafeSwapError(`The recipient's account ${addresses[i]} would change hands`);
      }
      if (after.delegate !== (before?.delegate ?? "none") || after.closeAuthority !== (before?.closeAuthority ?? "none")) {
        throw new UnsafeSwapError(`The recipient's account ${addresses[i]} would get a new authority`);
      }
      gifted += after.amount - (before?.amount ?? 0n);
      continue;
    }
    if (before && before.owner !== wallet) continue; // not the user's account (cannot happen for listed ones)
    if (after) {
      if (after.owner !== wallet) throw new UnsafeSwapError(`Token account ${addresses[i]} would change owner`);
      if (after.delegate !== (before?.delegate ?? "none")) {
        throw new UnsafeSwapError(`Token account ${addresses[i]} would get a new delegate`);
      }
      if (after.closeAuthority !== (before?.closeAuthority ?? "none")) {
        throw new UnsafeSwapError(`Token account ${addresses[i]} would get a new close authority`);
      }
    }
    if (before) add(before.mint, -before.amount);
    if (after) add(after.mint, after.amount);
  }

  const spent = -(change.get(expect.inMint) ?? 0n);
  if (spent !== expect.inAmount) {
    throw new UnsafeSwapError(`Would spend ${spent} of ${expect.inMint}, quoted ${expect.inAmount}`);
  }
  const received = expect.recipient ? gifted : (change.get(expect.outMint) ?? 0n);
  if (received < expect.minOut) {
    const who = expect.recipient ? "The recipient would receive" : "Would receive";
    throw new UnsafeSwapError(`${who} ${received} of ${expect.outMint}, quoted at least ${expect.minOut}`);
  }
  for (const [mint, delta] of change) {
    if (mint !== expect.inMint && (expect.recipient || mint !== expect.outMint) && delta < 0n) {
      throw new UnsafeSwapError(`Would take ${-delta} of ${mint}, which isn't part of the trade`);
    }
  }
}

/** Enough lamports for a network fee; below this the transaction can't even be tried. */
const MIN_FEE_LAMPORTS = 10_000;
/** The refundable deposit a new token account holds (165 bytes, rent-exempt), rounded up. */
const ACCOUNT_DEPOSIT_LAMPORTS = 2_100_000;

/**
 * What the wallet is missing for this trade, read from its accounts before any simulation, so an
 * empty wallet gets a plain sentence instead of a failed test run. Null when it has enough.
 */
export function fundsShortfall(
  owner: string,
  addresses: string[],
  before: Array<RawAccount | null>,
  expect: SimExpectation,
  direction: "buy" | "sell",
): SwapRejected | null {
  let held = 0n;
  addresses.forEach((_, i) => {
    const info = before[i];
    const token = info && i > 0 ? decodeTokenAccount(info.data) : null;
    if (token && token.owner === owner && token.mint === expect.inMint) held += token.amount;
  });
  if (held < expect.inAmount) {
    return new SwapRejected(
      409,
      direction === "buy"
        ? held === 0n
          ? "This wallet has no USDC on Solana yet. Add some, then try again."
          : "This wallet doesn't have enough USDC for that. Try a smaller amount."
        : "This wallet doesn't hold that much gold.",
    );
  }
  const wallet = before[0];
  if (!wallet || wallet.lamports < MIN_FEE_LAMPORTS) {
    return new SwapRejected(409, "This wallet needs a little SOL for the network fee.");
  }
  if (expect.recipient) {
    const hasAccount = before.some((info, i) => {
      const token = info && i > 0 ? decodeTokenAccount(info.data) : null;
      return token !== null && token.owner === expect.recipient && token.mint === expect.outMint;
    });
    if (!hasAccount && wallet.lamports < ACCOUNT_DEPOSIT_LAMPORTS + MIN_FEE_LAMPORTS) {
      return new SwapRejected(
        409,
        "They've never held this gold, so your wallet opens a gold account for them, which needs about 0.0021 SOL. Add a little SOL and try again.",
      );
    }
  }
  return null;
}

/** A refusal the user can act on, from a failed simulation's logs. */
export function explainSimulationError(logs: string[] | null, direction: "buy" | "sell", err: unknown = null): SwapRejected {
  const text = `${(logs ?? []).join("\n")}\n${JSON.stringify(err)}`.toLowerCase();
  if (text.includes("insufficient funds") || text.includes("insufficient lamports")) {
    return new SwapRejected(
      409,
      direction === "buy"
        ? "This wallet doesn't have enough USDC for that, or enough SOL for the network fee."
        : "This wallet doesn't hold that much gold, or enough SOL for the network fee.",
    );
  }
  if (text.includes("attempt to debit an account but found no record of a prior credit") || text.includes("accountnotfound") || text.includes("invalidaccountforfee")) {
    return new SwapRejected(409, "This wallet needs a little SOL for the network fee.");
  }
  return new SwapRejected(409, "The transaction failed a test run, so it wasn't sent to your wallet. Try again.");
}

function toRaw(info: { lamports: number; owner: PublicKey | string; data: Buffer | string[] } | null): RawAccount | null {
  if (!info) return null;
  const data = Array.isArray(info.data) ? Buffer.from(info.data[0] ?? "", "base64") : info.data;
  return { lamports: info.lamports, owner: typeof info.owner === "string" ? info.owner : info.owner.toBase58(), data };
}

/** Every account `tx` can write to, with address lookup tables resolved. */
export function writableAccounts(tx: VersionedTransaction, tables: AddressLookupTableAccount[]): Set<string> {
  const keys = tx.message.getAccountKeys({ addressLookupTableAccounts: tables });
  const writable = new Set<string>();
  for (let i = 0; i < keys.length; i++) {
    if (tx.message.isAccountWritable(i)) writable.add(keys.get(i)!.toBase58());
  }
  return writable;
}

/**
 * The accounts to compare before and after: the wallet first, then the trade's own token accounts,
 * then every other token account of the wallet's that the transaction can write to.
 */
export function accountsToWatch(owner: string, tradeAccounts: string[], walletTokenAccounts: string[], writable: Set<string>): string[] {
  const addresses = [owner];
  const push = (address: string) => {
    if (!addresses.includes(address)) addresses.push(address);
  };
  tradeAccounts.forEach(push);
  for (const address of walletTokenAccounts) if (writable.has(address)) push(address);
  return addresses;
}

async function lookupTables(connection: Connection, tx: VersionedTransaction): Promise<AddressLookupTableAccount[]> {
  return Promise.all(
    tx.message.addressTableLookups.map(async (lookup) => {
      const table = (await connection.getAddressLookupTable(lookup.accountKey)).value;
      if (!table) throw new UnsafeSwapError("The transaction uses an address table that couldn't be read");
      return table;
    }),
  );
}

/**
 * Simulates `base64` for `wallet` and checks it against `expect`. Throws SwapRejected for a trade
 * the wallet can't afford, UnsafeSwapError for one that does something other than quoted.
 */
export async function simulateAndCheck(
  connection: Connection,
  base64: string,
  wallet: PublicKey,
  expect: SimExpectation,
  direction: "buy" | "sell",
): Promise<void> {
  const tx = VersionedTransaction.deserialize(Buffer.from(base64, "base64"));
  const owner = wallet.toBase58();

  // Every token account the wallet has, and every account the transaction can write to.
  const [classic, t22, tables] = await Promise.all([
    connection.getTokenAccountsByOwner(wallet, { programId: TOKEN_PROGRAM }),
    connection.getTokenAccountsByOwner(wallet, { programId: TOKEN_2022_PROGRAM }),
    lookupTables(connection, tx),
  ]);
  const walletTokenAccounts = [...classic.value, ...t22.value].map(({ pubkey }) => pubkey.toBase58());
  const tradeAccounts: string[] = [];
  for (const mint of [expect.inMint, expect.outMint]) {
    for (const program of [TOKEN_PROGRAM, TOKEN_2022_PROGRAM]) {
      tradeAccounts.push(associatedTokenAddress(wallet, new PublicKey(mint), program).toBase58());
    }
  }
  if (expect.recipient) {
    for (const program of [TOKEN_PROGRAM, TOKEN_2022_PROGRAM]) {
      tradeAccounts.push(associatedTokenAddress(new PublicKey(expect.recipient), new PublicKey(expect.outMint), program).toBase58());
    }
  }
  const addresses = accountsToWatch(owner, tradeAccounts, walletTokenAccounts, writableAccounts(tx, tables));

  const keys = addresses.map((a) => new PublicKey(a));
  const before = await connection.getMultipleAccountsInfo(keys, "confirmed");
  const shortfall = fundsShortfall(owner, addresses, before.map((info) => toRaw(info)), expect, direction);
  if (shortfall) throw shortfall;

  // The same transaction, simulated once per batch of accounts, in parallel; the wallet is in every batch.
  const tokenAddresses = addresses.slice(1);
  const starts: number[] = [];
  for (let start = 0; start === 0 || start < tokenAddresses.length; start += PER_SIMULATION) starts.push(start);
  const runs = await Promise.all(
    starts.map(async (start) => {
      const batch = [owner, ...tokenAddresses.slice(start, start + PER_SIMULATION)];
      const result = await connection.simulateTransaction(tx, {
        sigVerify: false,
        replaceRecentBlockhash: true,
        commitment: "confirmed",
        accounts: { encoding: "base64", addresses: batch },
      });
      return { start, batch, value: result.value };
    }),
  );
  const after: Array<RawAccount | null> = new Array(addresses.length).fill(null);
  for (const { start, batch, value } of runs) {
    if (value.err) {
      console.warn("simulation failed", JSON.stringify(value.err), (value.logs ?? []).slice(-3));
      throw explainSimulationError(value.logs ?? null, direction, value.err);
    }
    if (!value.accounts || value.accounts.length !== batch.length) {
      throw new UnsafeSwapError("The simulation didn't return the wallet's accounts");
    }
    const states = value.accounts.map((info) => toRaw(info as never));
    if (start === 0) after[0] = states[0]!;
    states.slice(1).forEach((state, i) => (after[1 + start + i] = state));
  }

  checkBalanceChanges(owner, addresses, before.map((info) => toRaw(info)), after, expect);
}
