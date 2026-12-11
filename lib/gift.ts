/**
 * Buying gold for someone else: the swap sends its gold straight to the recipient's own gold
 * account, which this file finds or, if they have never held the token, has the buyer open for
 * them in the same transaction. Server only; never signs.
 *
 * The buyer pays for everything (USDC, network fee and, for a first gift, the account's
 * deposit of about 0.002 SOL), and the simulation in lib/simulate.ts checks that the gold lands
 * in an account the recipient owns.
 */
import {
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  type AddressLookupTableAccount,
  type Connection,
} from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM, associatedTokenAddress, TOKEN_2022_PROGRAM, TOKEN_PROGRAM } from "./simulate";
import { SwapRejected, UnsafeSwapError } from "./swap";
import type { JupiterQuote, SwapTransaction } from "./jupiter";

const COMPUTE_BUDGET_PROGRAM = new PublicKey("ComputeBudget111111111111111111111111111111");

/** Opens `owner`'s associated account for `mint`, or does nothing if it already exists. */
export function createAccountIdempotent(
  payer: PublicKey,
  owner: PublicKey,
  mint: PublicKey,
  program: PublicKey,
): TransactionInstruction {
  return new TransactionInstruction({
    programId: ASSOCIATED_TOKEN_PROGRAM,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: associatedTokenAddress(owner, mint, program), isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: false, isWritable: false },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: program, isSigner: false, isWritable: false },
    ],
    data: Buffer.from([1]),
  });
}

/**
 * The same transaction with the recipient's account opened first, right after the compute-budget
 * settings. Keeps the blockhash, the fee payer and the lookup tables.
 */
export function withAccountCreation(
  base64: string,
  tables: AddressLookupTableAccount[],
  create: TransactionInstruction,
): string {
  const tx = VersionedTransaction.deserialize(Buffer.from(base64, "base64"));
  const message = TransactionMessage.decompile(tx.message, { addressLookupTableAccounts: tables });
  const at = message.instructions.findIndex((ix) => !ix.programId.equals(COMPUTE_BUDGET_PROGRAM));
  message.instructions.splice(at === -1 ? message.instructions.length : at, 0, create);
  try {
    return Buffer.from(new VersionedTransaction(message.compileToV0Message(tables)).serialize()).toString("base64");
  } catch {
    throw new SwapRejected(409, "That gift didn't fit in one transaction right now. Try again in a minute.");
  }
}

export interface GiftDeps {
  connection: Pick<Connection, "getMultipleAccountsInfo" | "getAddressLookupTable">;
  build(quote: JupiterQuote, userPublicKey: string, destinationTokenAccount: string): Promise<SwapTransaction>;
}

/**
 * Builds the buyer's swap with the gold going to `recipient`. Refuses an address that is
 * something other than a personal wallet, such as a token account or a program.
 */
export async function buildGift(
  quote: JupiterQuote,
  payer: string,
  recipient: string,
  deps: GiftDeps,
): Promise<SwapTransaction> {
  const owner = new PublicKey(recipient);
  const mint = new PublicKey(quote.outputMint);
  const [recipientInfo, mintInfo] = await deps.connection.getMultipleAccountsInfo([owner, mint], "confirmed");
  if (recipientInfo && !recipientInfo.owner.equals(SystemProgram.programId)) {
    throw new SwapRejected(400, "That address isn't a personal wallet. Ask them for their Solana wallet address.");
  }
  const program = mintInfo?.owner;
  if (!program || !(program.equals(TOKEN_PROGRAM) || program.equals(TOKEN_2022_PROGRAM))) {
    throw new UnsafeSwapError("The gold's token program couldn't be read");
  }
  const account = associatedTokenAddress(owner, mint, program);
  const [existing] = await deps.connection.getMultipleAccountsInfo([account], "confirmed");
  if (existing && !existing.owner.equals(program)) throw new UnsafeSwapError("The recipient's gold account isn't a token account");

  const tx = await deps.build(quote, payer, account.toBase58());
  if (existing) return tx;

  const parsed = VersionedTransaction.deserialize(Buffer.from(tx.swapTransaction, "base64"));
  const tables = await Promise.all(
    parsed.message.addressTableLookups.map(async (lookup) => {
      const table = (await deps.connection.getAddressLookupTable(lookup.accountKey)).value;
      if (!table) throw new UnsafeSwapError("The transaction uses an address table that couldn't be read");
      return table;
    }),
  );
  const create = createAccountIdempotent(new PublicKey(payer), owner, mint, program);
  return { ...tx, swapTransaction: withAccountCreation(tx.swapTransaction, tables, create) };
}
