/**
 * CoinGecko API client. Server only.
 *
 * With COINGECKO_API_KEY set, every call goes to CoinGecko (Pro by default, or the Demo plan
 * when COINGECKO_API_PLAN=demo). Without a key, CoinGecko's keyless public API serves the coin
 * list and the gold reference, and onchain token data comes from GeckoTerminal, CoinGecko's own
 * public onchain API, which returns the same JSON:API documents.
 */
import { GOLD_RWA_ID } from "./constants";
import { coinGeckoConfig } from "./env";
import { fetchJson, isAccessDenied } from "./http";

const GECKOTERMINAL_BASE = "https://api.geckoterminal.com/api/v2";
const ONCHAIN_BATCH = 30;

export type OnchainSource = "coingecko" | "geckoterminal";

export interface CoinListItem {
  id: string;
  symbol: string;
  name: string;
  platforms: Record<string, string | null>;
}

export interface GoldReference {
  usdPerTroyOunce: number;
  lastUpdated: string | null;
}

export interface OnchainToken {
  address: string;
  name: string;
  symbol: string;
  priceUsd: number | null;
  reserveUsd: number | null;
}

export interface OnchainTokenInfo {
  address: string;
  /** Whether someone can still mint or freeze the token; null when the API doesn't say. */
  canMint: boolean | null;
  canFreeze: boolean | null;
  holders: number | null;
  gtScore: number | null;
}

interface JsonApiList<A> {
  data: Array<{ id: string; attributes: A }>;
}
interface JsonApiOne<A> {
  data: { id: string; attributes: A };
}

export function cgHeaders(): Record<string, string> {
  const config = coinGeckoConfig();
  return config.keyHeader && config.key ? { [config.keyHeader]: config.key } : {};
}

export function cgUrl(path: string): string {
  return `${coinGeckoConfig().baseUrl}${path}`;
}

export function onchainSource(): OnchainSource {
  return coinGeckoConfig().plan === "public" ? "geckoterminal" : "coingecko";
}

function onchainUrl(path: string): string {
  return onchainSource() === "coingecko" ? cgUrl(`/onchain${path}`) : `${GECKOTERMINAL_BASE}${path}`;
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

let coinsListCache: { at: number; items: CoinListItem[] } | null = null;
const COINS_LIST_TTL_MS = 60 * 60 * 1000;

/** Every coin CoinGecko tracks, with its contract address on each platform. Cached for an hour. */
export async function getCoinsList(): Promise<CoinListItem[]> {
  if (coinsListCache && Date.now() - coinsListCache.at < COINS_LIST_TTL_MS) return coinsListCache.items;
  const items = await fetchJson<CoinListItem[]>(cgUrl("/coins/list?include_platform=true"), {
    headers: cgHeaders(),
    timeoutMs: 30_000,
  });
  coinsListCache = { at: Date.now(), items };
  return items;
}

/** CoinGecko's reference price for gold, in USD per troy ounce. */
export async function getGoldReference(): Promise<GoldReference> {
  const rows = await fetchJson<
    Array<{ id: string; tokenized_market_data?: { current_price?: number; last_updated?: string } }>
  >(cgUrl(`/rwas/markets?vs_currency=usd&ids=${GOLD_RWA_ID}`), { headers: cgHeaders() });
  const gold = rows.find((row) => row.id === GOLD_RWA_ID);
  const price = toNumber(gold?.tokenized_market_data?.current_price);
  if (price === null || price <= 0) throw new Error("CoinGecko returned no gold reference price");
  return { usdPerTroyOunce: price, lastUpdated: gold?.tokenized_market_data?.last_updated ?? null };
}

const TICKER_PAGE_LIMIT = 10;

interface GoldTicker {
  coin_id?: string | null;
  is_anomaly?: boolean;
  is_stale?: boolean;
}

/**
 * Solana addresses of the coins CoinGecko's RWA tickers trade as gold. The tickers are exchange
 * markets keyed by CoinGecko coin id, so each id is mapped to its Solana address through
 * `/coins/list`. Returns null when the plan in use can't call the endpoint (it needs a paid plan),
 * so callers can say which check was used.
 */
export async function getGoldTickerMints(): Promise<Set<string> | null> {
  if (coinGeckoConfig().plan === "public") return null;
  const coinIds = new Set<string>();
  const addresses = new Set<string>();
  try {
    for (let page = 1; page <= TICKER_PAGE_LIMIT; page++) {
      const body = await fetchJson<{ tickers?: GoldTicker[] }>(cgUrl(`/rwas/${GOLD_RWA_ID}/tickers?page=${page}`), {
        headers: cgHeaders(),
      });
      const tickers = body.tickers ?? [];
      for (const t of tickers) if (t.coin_id && !t.is_anomaly) coinIds.add(t.coin_id);
      // If CoinGecko ever adds contract addresses to tickers, take them directly too.
      collectSolanaAddresses(tickers, addresses);
      if (tickers.length < 100) break;
    }
  } catch (error) {
    if (isAccessDenied(error)) return null;
    throw error;
  }
  return mintsForCoinIds(coinIds, await getCoinsList(), addresses);
}

/** Solana addresses of the given CoinGecko coin ids, added to `into`. */
export function mintsForCoinIds(coinIds: Set<string>, coins: CoinListItem[], into = new Set<string>()): Set<string> {
  for (const coin of coins) {
    const mint = coin.platforms?.solana;
    if (mint && coinIds.has(coin.id)) into.add(mint);
  }
  return into;
}

const BASE58_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Every string in a JSON document that looks like a Solana address. Independent of the shape. */
export function collectSolanaAddresses(value: unknown, found = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    if (BASE58_ADDRESS.test(value)) found.add(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectSolanaAddresses(item, found);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) collectSolanaAddresses(item, found);
  }
  return found;
}

/** Price and pool reserves for many Solana tokens. Addresses with no data are absent. */
export async function getOnchainTokens(addresses: string[]): Promise<Map<string, OnchainToken>> {
  const result = new Map<string, OnchainToken>();
  for (let i = 0; i < addresses.length; i += ONCHAIN_BATCH) {
    const batch = addresses.slice(i, i + ONCHAIN_BATCH);
    const body = await fetchJson<
      JsonApiList<{
        address: string;
        name: string;
        symbol: string;
        price_usd: string | null;
        total_reserve_in_usd: string | null;
      }>
    >(onchainUrl(`/networks/solana/tokens/multi/${batch.join(",")}`), { headers: onchainHeaders() });
    for (const row of body.data) {
      const a = row.attributes;
      result.set(a.address, {
        address: a.address,
        name: a.name,
        symbol: a.symbol,
        priceUsd: toNumber(a.price_usd),
        reserveUsd: toNumber(a.total_reserve_in_usd),
      });
    }
  }
  return result;
}

/** Mint and freeze authority, holders and GT Score for one token. */
export async function getOnchainTokenInfo(address: string): Promise<OnchainTokenInfo> {
  const body = await fetchJson<
    JsonApiOne<{
      address: string;
      mint_authority: string | null;
      freeze_authority: string | null;
      holders?: { count?: number } | null;
      gt_score?: number | null;
    }>
  >(onchainUrl(`/networks/solana/tokens/${address}/info`), { headers: onchainHeaders() });
  const a = body.data.attributes;
  return {
    address: a.address,
    canMint: authorityFlag(a.mint_authority),
    canFreeze: authorityFlag(a.freeze_authority),
    holders: toNumber(a.holders?.count),
    gtScore: toNumber(a.gt_score),
  };
}

/** The onchain API reports authority as "yes"/"no", or as an address. Normalise to a boolean. */
export function authorityFlag(value: string | null | undefined): boolean | null {
  if (value === null || value === undefined || value === "") return null;
  const v = value.trim().toLowerCase();
  if (v === "no" || v === "none" || v === "false") return false;
  return true;
}

function onchainHeaders(): Record<string, string> {
  return onchainSource() === "coingecko" ? cgHeaders() : {};
}
