/**
 * The last check before a transaction reaches the user's wallet: run it in a simulation and
 * compare every account the wallet owns before and after. Server only.
 *
 * The quote says what should happen; this proves what the transaction would actually do. It is
 * refused unless:
 *   - the token spent drops by exactly the amount quoted, and nothing else is spent;
 *   - the token bought rises by at least the quote's minimum;
 *   - no other token the wallet holds goes down;
 *   - every token account keeps its owner, delegate and close authority;
 *   - the wallet stays a plain wallet (owned by the System Program) and spends at most a little SOL
 *     on fees and a new token account's deposit.
 */
import { PublicKey, SystemProgram, VersionedTransaction, type Connection } from "@solana/web3.js";
import { UnsafeSwapError, SwapRejected } from "./swap";

export const TOKEN_PROGRAM = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const TOKEN_2022_PROGRAM = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
const ASSOCIATED_TOKEN_PROGRAM = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xUJ25MPhNNWNRe8Wf");

/** Network fee, priority fee (capped at 0.001 SOL) and one token account's deposit, with room to spare. */
export const MAX_SOL_SPEND_LAMPORTS = 10_000_000;
/** Simulations return at most 18 accounts on public mainnet RPC: the wallet plus 17 per run. */
const PER_SIMULATION = 17;
/** At most four runs: the wallet and 68 token accounts, the trade's own first, then the largest. */
const MAX_SIMULATIONS = 4;
const MAX_ACCOUNTS = 1 + PER_SIMULATION * MAX_SIMULATIONS;

export interface SimExpectation {
  inMint: string;
  inAmount: bigint;
  outMint: string;
  minOut: bigint;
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

  for (let i = 1; i < addresses.length; i++) {
    const before = pre[i] && isTokenProgram(pre[i]!.owner) ? decodeTokenAccount(pre[i]!.data) : null;
    const after = post[i] && isTokenProgram(post[i]!.owner) ? decodeTokenAccount(post[i]!.data) : null;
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
  const received = change.get(expect.outMint) ?? 0n;
  if (received < expect.minOut) {
    throw new UnsafeSwapError(`Would receive ${received} of ${expect.outMint}, quoted at least ${expect.minOut}`);
  }
  for (const [mint, delta] of change) {
    if (mint !== expect.inMint && mint !== expect.outMint && delta < 0n) {
      throw new UnsafeSwapError(`Would take ${-delta} of ${mint}, which isn't part of the trade`);
    }
  }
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

  // Every token account the wallet has, largest first, plus the trade's own token accounts.
  const [classic, t22] = await Promise.all([
    connection.getParsedTokenAccountsByOwner(wallet, { programId: TOKEN_PROGRAM }),
    connection.getParsedTokenAccountsByOwner(wallet, { programId: TOKEN_2022_PROGRAM }),
  ]);
  const trade = new Set([expect.inMint, expect.outMint]);
  const listed = [...classic.value, ...t22.value].map(({ pubkey, account }) => {
    const info = account.data.parsed?.info as { mint?: string; tokenAmount?: { amount?: string } } | undefined;
    return { address: pubkey.toBase58(), mint: info?.mint ?? "", amount: BigInt(info?.tokenAmount?.amount ?? "0") };
  });
  listed.sort((a, b) => Number(trade.has(b.mint)) - Number(trade.has(a.mint)) || (b.amount > a.amount ? 1 : b.amount < a.amount ? -1 : 0));

  const addresses = [owner];
  const push = (address: string) => {
    if (!addresses.includes(address) && addresses.length < MAX_ACCOUNTS) addresses.push(address);
  };
  for (const mint of trade) {
    for (const program of [TOKEN_PROGRAM, TOKEN_2022_PROGRAM]) push(associatedTokenAddress(wallet, new PublicKey(mint), program).toBase58());
  }
  for (const row of listed) push(row.address);

  const keys = addresses.map((a) => new PublicKey(a));
  const before = await connection.getMultipleAccountsInfo(keys, "confirmed");

  // The same transaction, simulated once per batch of accounts; the wallet is in every batch.
  const tokenAddresses = addresses.slice(1);
  const after: Array<RawAccount | null> = new Array(addresses.length).fill(null);
  for (let start = 0; start === 0 || start < tokenAddresses.length; start += PER_SIMULATION) {
    const batch = [owner, ...tokenAddresses.slice(start, start + PER_SIMULATION)];
    const result = await connection.simulateTransaction(tx, {
      sigVerify: false,
      replaceRecentBlockhash: true,
      commitment: "confirmed",
      accounts: { encoding: "base64", addresses: batch },
    });
    const value = result.value;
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
