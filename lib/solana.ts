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

export function parsePublicKey(value: unknown): PublicKey | null {
  if (typeof value !== "string" || value.length < 32 || value.length > 44) return null;
  try {
    const key = new PublicKey(value);
    return PublicKey.isOnCurve(key.toBytes()) ? key : null;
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
