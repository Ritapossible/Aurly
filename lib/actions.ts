/**
 * The weekly buy as a Solana Action (https://solana.com/docs/advanced/actions): GET describes the
 * buy, POST returns an unsigned transaction for the caller's wallet. Server only; never signs.
 *
 * POST goes through exactly the same path as /api/swap (prepareSwap: the live pick, checkQuote,
 * the transaction checks and the mainnet simulation that must match the quote). Only the HTTP
 * shapes differ: the Actions spec names the wallet `account` and wants errors as `{ message }`.
 */
import { NotTradableError } from "./jupiter";
import { BUSY_MESSAGE, isRateLimited } from "./http";
import { PickUnavailableError, type PickSnapshot } from "./pick/live";
import { offerSentence } from "./pick/copy";
import { formatGrams } from "./goals";
import { ATTRIBUTION, MAX_BUY_USD, MIN_BUY_USD, STEP_USD } from "./constants";
import { prepareSwap, SwapRejected, UnsafeSwapError, type SwapDeps } from "./swap";

/** Solana mainnet, as a CAIP-2 chain id. */
export const SOLANA_MAINNET = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";
export const ACTION_VERSION = "2.4";

/** Preset buttons, in USD. Each must sit inside the server's buy limits. */
export const BLINK_AMOUNTS = [5, 10, 25] as const;

/** Sent on every Action response, OPTIONS included, as the spec asks. */
export const ACTIONS_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Action-Version, X-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": ACTION_VERSION,
  "X-Blockchain-Ids": SOLANA_MAINNET,
};

export interface LinkedAction {
  type: "transaction";
  label: string;
  href: string;
  parameters?: Array<{ type: "number"; name: string; label: string; required: boolean; min: number; max: number }>;
}

export interface ActionGetResponse {
  type: "action";
  icon: string;
  title: string;
  description: string;
  label: string;
  disabled?: boolean;
  error?: { message: string };
  links: { actions: LinkedAction[] };
}

export interface ActionPostResponse {
  type: "transaction";
  transaction: string;
  message: string;
}

export interface ActionError {
  message: string;
}

const MAX_BODY_BYTES = 2_048;
const PATH = "/api/actions/buy";

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...ACTIONS_CORS_HEADERS, ...extra },
  });
}

export function actionError(status: number, message: string, extra: Record<string, string> = {}): Response {
  return json({ message } satisfies ActionError, status, extra);
}

export function actionOptions(): Response {
  return new Response(null, { status: 204, headers: ACTIONS_CORS_HEADERS });
}

/** What the Action shows: the live pick and gold's price, or a disabled card when the check is down. */
export function describeBuy(snapshot: PickSnapshot | null, origin: string): ActionGetResponse {
  const winner = snapshot?.result.winner ?? null;
  const actions: LinkedAction[] = [
    ...BLINK_AMOUNTS.map((usd) => ({ type: "transaction" as const, label: `$${usd}`, href: `${PATH}?amount=${usd}` })),
    {
      type: "transaction",
      label: "Buy gold",
      href: `${PATH}?amount={amount}`,
      parameters: [
        { type: "number", name: "amount", label: `Amount in USD ($${MIN_BUY_USD} to $${MAX_BUY_USD})`, required: true, min: MIN_BUY_USD, max: MAX_BUY_USD },
      ],
    },
  ];
  const base = {
    type: "action" as const,
    icon: `${origin}/icons/icon-512.png`,
    title: "Aurly: add gold to your paperclip",
    label: "Buy gold",
    links: { actions },
  };
  if (!snapshot || !winner) {
    const message = snapshot
      ? "No gold token passes every check right now, so nothing can be bought."
      : "The live gold check is unavailable, so nothing can be traded right now. Try again in a minute.";
    return { ...base, description: `${message} ${ATTRIBUTION}.`, disabled: true, error: { message } };
  }
  const offer = offerSentence(snapshot.result.reference.usdPerGram, STEP_USD, winner.step.gramsOut);
  return {
    ...base,
    description:
      `Real, allocated gold from your own wallet. Today's check picks ${winner.name} (${winner.symbol}). ` +
      `${offer} Aurly never holds your funds; your wallet signs. ${ATTRIBUTION}.`,
  };
}

function field(body: unknown, key: string): unknown {
  return body && typeof body === "object" ? (body as Record<string, unknown>)[key] : undefined;
}

/** The amount comes from the URL (the spec's buttons) or, failing that, the JSON body. */
function amountOf(url: URL, body: unknown): number {
  const raw = url.searchParams.get("amount") ?? field(body, "amount");
  if (typeof raw === "number") return raw;
  if (typeof raw !== "string" || !/^\d+(\.\d{1,2})?$/.test(raw.trim())) return Number.NaN;
  return Number(raw.trim());
}

/** Builds the buy for `{ account }` through the same path as /api/swap. */
export async function postBuy(request: Request, deps: SwapDeps): Promise<Response> {
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return actionError(413, "Request too large.");
    body = JSON.parse(text);
  } catch {
    return actionError(400, "Send JSON.");
  }
  const usd = amountOf(new URL(request.url), body);
  try {
    const swap = await prepareSwap({ wallet: field(body, "account"), direction: "buy", usd }, deps);
    const response: ActionPostResponse = {
      type: "transaction",
      transaction: swap.transaction,
      message: `About ${formatGrams(swap.grams)} of gold (${swap.symbol}) for $${usd}. Your wallet signs; Aurly holds nothing. ${ATTRIBUTION}.`,
    };
    return json(response);
  } catch (error) {
    if (error instanceof SwapRejected) return actionError(error.status, error.message);
    if (error instanceof NotTradableError) return actionError(409, "There's no route for that trade right now.");
    if (error instanceof PickUnavailableError) {
      return actionError(503, "The live gold check is unavailable, so nothing can be traded right now. Try again in a minute.");
    }
    if (error instanceof UnsafeSwapError) {
      console.error("action refused: unexpected quote or transaction", error.message);
      return actionError(502, "The swap route returned something unexpected, so it wasn't used. Try again.");
    }
    if (isRateLimited(error)) return actionError(503, BUSY_MESSAGE, { "Retry-After": "30" });
    console.error("action failed", error);
    return actionError(503, "Couldn't prepare the transaction. Try again in a moment.");
  }
}

/** Turns the shared limiter's 429 into the Action error shape, keeping Retry-After. */
export async function limitAction(
  request: Request,
  limit: (request: Request) => Promise<Response | null>,
): Promise<Response | null> {
  const tooMany = await limit(request);
  if (!tooMany) return null;
  const retry = tooMany.headers.get("Retry-After");
  return actionError(429, "Too many requests. Try again in a moment.", retry ? { "Retry-After": retry } : {});
}

/** /actions.json: maps the site's /buy path to the Action, per the Solana Actions spec. */
export const ACTIONS_JSON = {
  rules: [
    { pathPattern: "/buy", apiPath: PATH },
    { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
  ],
};
