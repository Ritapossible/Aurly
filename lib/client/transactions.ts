/** Sign with the user's wallet, send, and wait for confirmation. Browser only. */
import { VersionedTransaction, type Connection } from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";
import { USDC_MINT } from "@/lib/constants";
import { summarizeTransaction, type GoldMint, type ParsedTxLike } from "@/lib/proof";

export function decodeTransaction(base64: string): VersionedTransaction {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return VersionedTransaction.deserialize(bytes);
}

export interface Sent {
  signature: string;
  blockhash: string;
}

/**
 * Ask the wallet to sign and send. Returns the signature as soon as the network accepts it.
 * Anything thrown here happened before the transaction left the wallet, so nothing was sent.
 */
export async function signAndSend(wallet: WalletContextState, connection: Connection, base64: string): Promise<Sent> {
  const transaction = decodeTransaction(base64);
  const signature = await wallet.sendTransaction(transaction, connection, { maxRetries: 3, skipPreflight: false });
  return { signature, blockhash: transaction.message.recentBlockhash };
}

/** The transaction reached Solana and failed there: nothing changed hands except the fee. */
export class TransactionFailedError extends Error {
  constructor(readonly signature: string) {
    super("The transaction failed on Solana. Nothing changed hands except the network fee.");
    this.name = "TransactionFailedError";
  }
}

/** Sent, but its outcome couldn't be read yet. It may still have gone through. */
export class TransactionUnknownError extends Error {
  constructor(readonly signature: string) {
    super("Sent, but Solana hasn't confirmed it yet. It may still go through: check it before trying again.");
    this.name = "TransactionUnknownError";
  }
}

/** Where a sent transaction stands right now, from the chain itself. */
export async function signatureOutcome(
  connection: Pick<Connection, "getSignatureStatuses">,
  signature: string,
): Promise<"confirmed" | "failed" | "unknown"> {
  try {
    const { value } = await connection.getSignatureStatuses([signature], { searchTransactionHistory: true });
    const status = value[0];
    if (!status) return "unknown";
    if (status.err) return "failed";
    return status.confirmationStatus === "confirmed" || status.confirmationStatus === "finalized" ? "confirmed" : "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * Wait until the transaction is confirmed. If waiting fails for any reason (a dropped connection,
 * an expired blockhash), ask the chain directly before saying anything: a failure to *watch* is
 * not a failure to *send*.
 */
export async function settle(
  connection: Pick<Connection, "confirmTransaction" | "getSignatureStatuses">,
  sent: Sent,
  lastValidBlockHeight: number,
): Promise<void> {
  try {
    const result = await connection.confirmTransaction(
      { signature: sent.signature, blockhash: sent.blockhash, lastValidBlockHeight },
      "confirmed",
    );
    if (result.value.err) throw new TransactionFailedError(sent.signature);
    return;
  } catch (error) {
    if (error instanceof TransactionFailedError) throw error;
    const outcome = await signatureOutcome(connection, sent.signature);
    if (outcome === "confirmed") return;
    if (outcome === "failed") throw new TransactionFailedError(sent.signature);
    throw new TransactionUnknownError(sent.signature);
  }
}

/**
 * What a confirmed trade actually did to the wallet, read from the chain: grams of gold and
 * dollars of USDC. Null if the transaction can't be read yet; callers then use the quote.
 */
export async function actualTrade(
  connection: Pick<Connection, "getParsedTransaction">,
  signature: string,
  gold: GoldMint,
): Promise<{ grams: number; usd: number } | null> {
  try {
    const tx = await connection.getParsedTransaction(signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
    if (!tx) return null;
    const summary = summarizeTransaction(tx as unknown as ParsedTxLike, { gold: [gold], stableMints: [USDC_MINT] });
    return { grams: summary.grams, usd: summary.usd };
  } catch {
    return null;
  }
}

/** Turn errors into one plain sentence. Only errors from before sending say "Nothing was sent". */
export function explainError(error: unknown): string {
  if (error instanceof TransactionFailedError || error instanceof TransactionUnknownError) return error.message;
  const message = error instanceof Error ? error.message : String(error);
  if (/reject|declin|cancel/i.test(message)) return "You cancelled in your wallet. Nothing was sent.";
  if (/insufficient|0x1\b|debit an account/i.test(message)) return "There isn't enough USDC or SOL in this wallet for that.";
  if (/block height exceeded|expired/i.test(message)) return "That took too long and expired. Nothing was sent; try again.";
  if (/abort|timed? ?out/i.test(message)) return "The server took too long to answer. Nothing was sent; try again.";
  return message.length < 160 ? message : "Something went wrong. Nothing was sent; try again.";
}
