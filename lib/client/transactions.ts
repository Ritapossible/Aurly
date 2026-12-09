/** Sign with the user's wallet, send, and wait for confirmation. Browser only. */
import { VersionedTransaction, type Connection } from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";

export function decodeTransaction(base64: string): VersionedTransaction {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return VersionedTransaction.deserialize(bytes);
}

/** Ask the wallet to sign and send. Returns the signature as soon as the network accepts it. */
export async function signAndSend(
  wallet: WalletContextState,
  connection: Connection,
  base64: string,
): Promise<{ signature: string; blockhash: string }> {
  const transaction = decodeTransaction(base64);
  const signature = await wallet.sendTransaction(transaction, connection, { maxRetries: 3, skipPreflight: false });
  return { signature, blockhash: transaction.message.recentBlockhash };
}

/** Wait until the transaction is confirmed, or throw if it failed or expired. */
export async function confirm(
  connection: Connection,
  sent: { signature: string; blockhash: string },
  lastValidBlockHeight: number,
): Promise<void> {
  const result = await connection.confirmTransaction(
    { signature: sent.signature, blockhash: sent.blockhash, lastValidBlockHeight },
    "confirmed",
  );
  if (result.value.err) throw new Error("The transaction failed on Solana. Nothing changed hands.");
}

/** Turn wallet and RPC errors into one plain sentence. */
export function explainError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/reject|declin|cancel/i.test(message)) return "You cancelled in your wallet. Nothing was sent.";
  if (/insufficient|0x1\b|debit an account/i.test(message)) return "There isn't enough USDC or SOL in this wallet for that.";
  if (/block height exceeded|expired/i.test(message)) return "That took too long and expired. Nothing was sent; try again.";
  return message.length < 160 ? message : "Something went wrong. Nothing was sent; try again.";
}

