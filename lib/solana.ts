/** Read-only Solana RPC: balances for a wallet. Server only. */
import { Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { solanaRpcUrl } from "./env";
import { USDC_MINT } from "./constants";

const TOKEN_PROGRAM = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022_PROGRAM = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");

let connection: Connection | null = null;
export function rpc(): Connection {
  connection ??= new Connection(solanaRpcUrl(), "confirmed");
  return connection;
}

/**
 * A Solana address from user input. By default only a plain wallet (an address on the ed25519
 * curve) is accepted; with `allowOffCurve`, program-owned addresses such as smart wallets are too.
 */
export function parsePublicKey(value: unknown, options: { allowOffCurve?: boolean } = {}): PublicKey | null {
  if (typeof value !== "string" || value.length < 32 || value.length > 44) return null;
  try {
    const key = new PublicKey(value);
    return options.allowOffCurve || PublicKey.isOnCurve(key.toBytes()) ? key : null;
  } catch {
    return null;
  }
}

export interface TokenBalance {
  mint: string;
  /** Base units as a decimal string. */
  amount: string;
  decimals: number;
}

export interface WalletBalances {
  sol: number;
  usdc: number;
  tokens: Map<string, TokenBalance>;
}

/** SOL, USDC and every SPL / Token-2022 balance of the given mints. */
export async function getWalletBalances(owner: PublicKey, mints: string[]): Promise<WalletBalances> {
  const wanted = new Set([...mints, USDC_MINT]);
  const [lamports, classic, t22] = await Promise.all([
    rpc().getBalance(owner),
    rpc().getParsedTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM }),
    rpc().getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM }),
  ]);
  const tokens = new Map<string, TokenBalance>();
  for (const { account } of [...classic.value, ...t22.value]) {
    const info = account.data.parsed?.info as
      | { mint: string; tokenAmount: { amount: string; decimals: number } }
      | undefined;
    if (!info || !wanted.has(info.mint)) continue;
    const previous = tokens.get(info.mint);
    const amount = BigInt(info.tokenAmount.amount) + BigInt(previous?.amount ?? "0");
    tokens.set(info.mint, { mint: info.mint, amount: amount.toString(), decimals: info.tokenAmount.decimals });
  }
  const usdc = tokens.get(USDC_MINT);
  tokens.delete(USDC_MINT);
  return {
    sol: lamports / LAMPORTS_PER_SOL,
    usdc: usdc ? Number(BigInt(usdc.amount)) / 10 ** usdc.decimals : 0,
    tokens,
  };
}

/**
 * A mint's decimals read from the mint account itself (byte 44 of the layout both token programs
 * share). Returns null when the account isn't a token mint.
 */
export function decimalsFromMintAccount(info: { owner: PublicKey; data: Buffer } | null): number | null {
  if (!info || info.data.length < 82) return null;
  if (!info.owner.equals(TOKEN_PROGRAM) && !info.owner.equals(TOKEN_2022_PROGRAM)) return null;
  return info.data[44] ?? null;
}

const mintDecimalsCache = new Map<string, number>();

/**
 * A mint's decimals: from the chain first, then Jupiter's token list if the RPC can't answer.
 * Decimals never change, so an answer is cached for good.
 */
export async function tokenDecimals(
  mint: string,
  fallback: (mint: string) => Promise<number | null>,
  connection: Pick<Connection, "getAccountInfo"> = rpc(),
): Promise<number | null> {
  const hit = mintDecimalsCache.get(mint);
  if (hit !== undefined) return hit;
  let decimals: number | null = null;
  try {
    decimals = decimalsFromMintAccount(await connection.getAccountInfo(new PublicKey(mint), "confirmed"));
  } catch {
    decimals = null;
  }
  decimals ??= await fallback(mint);
  if (decimals !== null) mintDecimalsCache.set(mint, decimals);
  return decimals;
}
