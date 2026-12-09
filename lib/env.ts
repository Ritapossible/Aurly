/**
 * Server-side configuration. Never import this from a client component: the CoinGecko key
 * must not reach the browser.
 */

export type CoinGeckoPlan = "pro" | "demo" | "public";

export interface CoinGeckoConfig {
  plan: CoinGeckoPlan;
  baseUrl: string;
  /** Header carrying the key, or null for keyless public access. */
  keyHeader: string | null;
  key: string | null;
}

function read(name: string): string | null {
  const value = process.env[name];
  return value && value.trim() !== "" ? value.trim() : null;
}

export function coinGeckoConfig(): CoinGeckoConfig {
  const key = read("COINGECKO_API_KEY");
  const declared = read("COINGECKO_API_PLAN");
  if (!key) {
    return { plan: "public", baseUrl: "https://api.coingecko.com/api/v3", keyHeader: null, key: null };
  }
  const plan: CoinGeckoPlan = declared === "demo" ? "demo" : "pro";
  return plan === "pro"
    ? { plan, baseUrl: "https://pro-api.coingecko.com/api/v3", keyHeader: "x-cg-pro-api-key", key }
    : { plan, baseUrl: "https://api.coingecko.com/api/v3", keyHeader: "x-cg-demo-api-key", key };
}

export function solanaRpcUrl(): string {
  return read("SOLANA_RPC_URL") ?? "https://api.mainnet-beta.solana.com";
}
