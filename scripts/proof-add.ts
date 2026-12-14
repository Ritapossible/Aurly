/**
 * npm run proof:add -- <signature> [--note "text"] [--dry-run]
 *
 * Reads a confirmed mainnet transaction from Solana RPC, works out what it did to the signer's
 * balances (gold in or out, USDC the other way) and records it in data/proof-transactions.json
 * for /proof. Refuses failed transactions and anything that isn't a USDC ↔ allocated-gold swap.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { Connection } from "@solana/web3.js";
import { USDC_MINT } from "../lib/constants";
import { solanaRpcUrl } from "../lib/env";
import { goldPolicy } from "../lib/pick/policy";
import { formatUsd } from "../lib/pick/copy";
import { ProofError, summarizeTransaction, upsertProof, type ParsedTxLike, type ProofFile } from "../lib/proof";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const FILE = "data/proof-transactions.json";
const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const signature = process.argv.slice(2).find((a) => SIGNATURE.test(a));
  if (!signature) {
    console.error('Usage: npm run proof:add -- <transaction signature> [--note "text"] [--dry-run]');
    process.exit(2);
  }
  const connection = new Connection(solanaRpcUrl(), "confirmed");
  const tx = await connection.getParsedTransaction(signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
  if (!tx) throw new ProofError("RPC doesn't know this transaction yet. Wait for it to confirm, then try again.");

  const gold = goldPolicy.tokens
    .filter((t) => t.kind === "allocated_gold" && t.unit)
    .map((t) => ({ mint: t.mint, symbol: t.symbol, unit: t.unit! }));
  const entry = summarizeTransaction(tx as unknown as ParsedTxLike, { gold, stableMints: [USDC_MINT] });
  const note = arg("--note");
  if (note) entry.note = note;

  const verb = entry.recipient ? `Gifted (to ${entry.recipient})` : entry.type === "buy" ? "Bought" : "Sold";
  console.log(`${verb} ${entry.grams.toFixed(4)} g of ${entry.symbol} for ${formatUsd(entry.usd)} on ${entry.date}`);
  if (process.argv.includes("--dry-run")) return;

  const file = JSON.parse(readFileSync(FILE, "utf8")) as ProofFile;
  writeFileSync(FILE, `${JSON.stringify(upsertProof(file, entry), null, 2)}\n`);
  console.log(`Recorded in ${FILE}. Commit it to show on /proof.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof ProofError ? error.message : error);
  process.exit(1);
});
