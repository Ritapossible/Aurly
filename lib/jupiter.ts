/** Jupiter: routable liquidity, quotes and unsigned swap transactions. Server only. */
import { fetchJson, HttpError } from "./http";
import { SLIPPAGE_BPS } from "./constants";

/**
 * With JUPITER_API_KEY set (a free key from portal.jup.ag), calls go to api.jup.ag with the key and
 * its higher rate limits; without it, to the keyless lite-api, which is shared and rate-limits sooner.
 */
export function jupiterPlan(env: NodeJS.ProcessEnv = process.env): "keyed" | "keyless" {
  return env.JUPITER_API_KEY?.trim() ? "keyed" : "keyless";
}
function jupiterHost(): string {
  return jupiterPlan() === "keyed" ? "https://api.jup.ag" : "https://lite-api.jup.ag";
}
function jupiterHeaders(): Record<string, string> {
  const key = process.env.JUPITER_API_KEY?.trim();
  return key ? { "x-api-key": key } : {};
}
const SWAP_PATH = "/swap/v1";
const TOKENS_PATH = "/tokens/v2";
const SEARCH_BATCH = 50;

export interface JupiterToken {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  liquidityUsd: number | null;
  verified: boolean;
  tags: string[];
}

export interface JupiterQuote {
  inputMint: string;
  outputMint: string;
  /** Base units, as decimal strings. */
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  slippageBps: number;
  priceImpactPct: string;
  routePlan: Array<{ swapInfo: { label?: string } }>;
  [key: string]: unknown;
}

export interface SwapTransaction {
  /** Base64 serialized versioned transaction, unsigned. */
  swapTransaction: string;
  lastValidBlockHeight: number;
}

export class NotTradableError extends Error {
  constructor(readonly mint: string, detail: string) {
    super(detail);
    this.name = "NotTradableError";
  }
}

/** Token metadata and Jupiter's routable liquidity for many mints. Unknown mints are absent. */
export async function getJupiterTokens(mints: string[]): Promise<Map<string, JupiterToken>> {
  const result = new Map<string, JupiterToken>();
  for (let i = 0; i < mints.length; i += SEARCH_BATCH) {
    const batch = mints.slice(i, i + SEARCH_BATCH);
    const rows = await fetchJson<
      Array<{
        id: string;
        symbol: string;
        name: string;
        decimals: number;
        liquidity?: number | null;
        isVerified?: boolean;
        tags?: string[];
      }>
    >(`${jupiterHost()}${TOKENS_PATH}/search?query=${batch.join(",")}`, { headers: jupiterHeaders() });
    for (const row of rows) {
      result.set(row.id, {
        mint: row.id,
        symbol: row.symbol,
        name: row.name,
        decimals: row.decimals,
        liquidityUsd: typeof row.liquidity === "number" ? row.liquidity : null,
        verified: row.isVerified === true,
        tags: row.tags ?? [],
      });
    }
  }
  return result;
}

const decimalsCache = new Map<string, number>();

/** A mint's decimals from Jupiter's token list. Decimals never change, so they're cached for good. */
export async function getTokenDecimals(mint: string): Promise<number | null> {
  const hit = decimalsCache.get(mint);
  if (hit !== undefined) return hit;
  const token = (await getJupiterTokens([mint])).get(mint);
  if (!token || !Number.isInteger(token.decimals)) return null;
  decimalsCache.set(mint, token.decimals);
  return token.decimals;
}

/** An exact-in quote. Throws NotTradableError when Jupiter has no route. */
export async function getQuote(
  inputMint: string,
  outputMint: string,
  amount: bigint,
  options: { maxAccounts?: number } = {},
): Promise<JupiterQuote> {
  const url =
    `${jupiterHost()}${SWAP_PATH}/quote?inputMint=${inputMint}&outputMint=${outputMint}` +
    `&amount=${amount.toString()}&slippageBps=${SLIPPAGE_BPS}&restrictIntermediateTokens=true` +
    (options.maxAccounts ? `&maxAccounts=${options.maxAccounts}` : "");
  try {
    const quote = await fetchJson<JupiterQuote & { error?: string }>(url, { headers: jupiterHeaders() });
    if (quote.error || !quote.outAmount) throw new NotTradableError(outputMint, quote.error ?? "No route");
    return quote;
  } catch (error) {
    if (error instanceof HttpError && error.status === 400) {
      const detail = safeErrorMessage(error.body) ?? "No route";
      throw new NotTradableError(inputMint === outputMint ? inputMint : outputMint, detail);
    }
    throw error;
  }
}

/**
 * An unsigned swap transaction for the user's wallet to sign. The server never signs.
 * `destinationTokenAccount` sends the output to that (existing) token account instead: a gift.
 */
export async function buildSwapTransaction(
  quote: JupiterQuote,
  userPublicKey: string,
  destinationTokenAccount?: string,
): Promise<SwapTransaction> {
  return fetchJson<SwapTransaction>(`${jupiterHost()}${SWAP_PATH}/swap`, {
    method: "POST",
    headers: jupiterHeaders(),
    body: {
      quoteResponse: quote,
      userPublicKey,
      ...(destinationTokenAccount ? { destinationTokenAccount } : {}),
      dynamicComputeUnitLimit: true,
      dynamicSlippage: false,
      prioritizationFeeLamports: {
        priorityLevelWithMaxLamports: { maxLamports: 1_000_000, priorityLevel: "medium" },
      },
    },
    retries: 1,
  });
}

function safeErrorMessage(body: string): string | null {
  try {
    const parsed = JSON.parse(body) as { error?: string };
    return parsed.error ?? null;
  } catch {
    return null;
  }
}
