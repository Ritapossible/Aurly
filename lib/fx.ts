/** Exchange rates from CoinGecko's `/exchange_rates`, cached for ten minutes. Server only. */
import { cgHeaders, cgUrl } from "./coingecko";
import { CURRENCIES } from "./currency";
import { fetchJson } from "./http";

interface ExchangeRates {
  rates: Record<string, { value: number; type: string }>;
}

const TTL_MS = 10 * 60_000;
let cache: { at: number; rates: Record<string, number> } | null = null;

/**
 * CoinGecko quotes every rate against bitcoin; dividing by the US-dollar rate gives units of
 * each currency per dollar. Only the currencies in the picker are returned.
 */
export function ratesPerUsd(body: ExchangeRates): Record<string, number> {
  const usd = body.rates?.usd?.value;
  if (!(typeof usd === "number" && usd > 0)) throw new Error("CoinGecko returned no US-dollar rate");
  const out: Record<string, number> = { USD: 1 };
  for (const { code } of CURRENCIES) {
    const value = body.rates[code.toLowerCase()]?.value;
    if (typeof value === "number" && value > 0) out[code] = value / usd;
  }
  return out;
}

export async function getFxRates(): Promise<{ rates: Record<string, number>; at: number }> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache;
  try {
    const body = await fetchJson<ExchangeRates>(cgUrl("/exchange_rates"), { headers: cgHeaders() });
    cache = { at: Date.now(), rates: ratesPerUsd(body) };
    return cache;
  } catch (error) {
    // Rates move slowly; an hour-old rate is better than none.
    if (cache && Date.now() - cache.at < 60 * 60_000) return cache;
    throw error;
  }
}
