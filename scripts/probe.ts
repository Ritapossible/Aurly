/**
 * npm run probe — which data sources this setup can reach, and how fast.
 *
 * Run it after adding COINGECKO_API_KEY to .env.local to see whether the key unlocks the RWA
 * endpoints the pick can use (it switches from the policy-file issuer check to CoinGecko's own).
 * Prints status codes only; never prints the key.
 */
import { existsSync } from "node:fs";
import { Connection } from "@solana/web3.js";
import { cgHeaders, cgUrl, onchainSource } from "../lib/coingecko";
import { coinGeckoConfig, solanaRpcUrl } from "../lib/env";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const XAUT0 = "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P";
const GT = "https://api.geckoterminal.com/api/v2";

interface Probe {
  name: string;
  purpose: string;
  run(): Promise<string>;
}

async function http(url: string, headers: Record<string, string> = {}): Promise<string> {
  const response = await fetch(url, { headers: { accept: "application/json", ...headers } });
  if (!response.ok) return `HTTP ${response.status}`;
  const body = (await response.json()) as unknown;
  const size = Array.isArray(body) ? `${body.length} rows` : "ok";
  return `HTTP ${response.status}, ${size}`;
}

const cg = (path: string) => () => http(cgUrl(path), cgHeaders());
const onchain = (path: string) => () =>
  onchainSource() === "coingecko" ? http(cgUrl(`/onchain${path}`), cgHeaders()) : http(`${GT}${path}`);

const probes: Probe[] = [
  { name: "/coins/list?include_platform=true", purpose: "candidates", run: cg("/coins/list?include_platform=true") },
  { name: "/rwas/markets?ids=gold", purpose: "gold reference", run: cg("/rwas/markets?vs_currency=usd&ids=gold") },
  { name: "/rwas/gold/tickers", purpose: "issuer check (paid plans)", run: cg("/rwas/gold/tickers") },
  { name: "/onchain/.../tokens/multi", purpose: "onchain prices", run: onchain(`/networks/solana/tokens/multi/${XAUT0}`) },
  { name: "/onchain/.../tokens/{mint}/info", purpose: "drawer facts", run: onchain(`/networks/solana/tokens/${XAUT0}/info`) },
  {
    name: "Jupiter quote",
    purpose: "depth and swaps",
    run: () =>
      http(
        `https://lite-api.jup.ag/swap/v1/quote?inputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&outputMint=${XAUT0}&amount=10000000&slippageBps=50`,
      ),
  },
  {
    name: "Solana RPC",
    purpose: "balances and /proof",
    run: async () => `slot ${await new Connection(solanaRpcUrl(), "confirmed").getSlot()}`,
  },
];

async function main() {
  const config = coinGeckoConfig();
  console.log(`CoinGecko plan: ${config.plan}${config.key ? " (key set)" : " (no key)"}`);
  console.log(`Onchain data:   ${onchainSource() === "coingecko" ? "CoinGecko onchain API" : "GeckoTerminal"}`);
  console.log(`Solana RPC:     ${process.env.SOLANA_RPC_URL?.trim() ? "custom" : "public mainnet endpoint"}\n`);
  for (const probe of probes) {
    const started = Date.now();
    let result: string;
    try {
      result = await probe.run();
    } catch (error) {
      result = `error: ${error instanceof Error ? error.message : String(error)}`;
    }
    console.log(`${probe.name.padEnd(36)} ${result.padEnd(22)} ${String(Date.now() - started).padStart(5)} ms  (${probe.purpose})`);
  }
}

void main();
