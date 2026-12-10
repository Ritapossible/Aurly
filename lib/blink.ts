/**
 * Links to the weekly buy. Client-safe: no server imports.
 *
 * `/api/actions/buy` is a standard Solana Action endpoint, and /actions.json maps the site's `/buy`
 * path to it. In a browser, `/buy` opens Aurly's own app with the amount set, and the user's wallet
 * signs there. No link depends on a third-party Blink host.
 */
import { MAX_BUY_USD, MIN_BUY_USD } from "./constants";

/** The Action endpoint, optionally preset to an amount in USD. */
export function actionUrl(siteUrl: string, usd?: number): string {
  const base = `${siteUrl}/api/actions/buy`;
  return usd === undefined ? base : `${base}?amount=${encodeURIComponent(String(usd))}`;
}

/** Aurly's own buy page, optionally with an amount in USD preselected. */
export function buyPageUrl(siteUrl: string, usd?: number): string {
  const base = `${siteUrl}/buy`;
  return usd === undefined ? base : `${base}?amount=${encodeURIComponent(String(usd))}`;
}

/** An `amount` query value as a buy in USD, or null unless it is a plain number in the allowed range. */
export function parseBuyAmount(raw: string | null | undefined): number | null {
  if (typeof raw !== "string" || !/^\d+(\.\d{1,2})?$/.test(raw)) return null;
  const usd = Number(raw);
  return usd >= MIN_BUY_USD && usd <= MAX_BUY_USD ? usd : null;
}
