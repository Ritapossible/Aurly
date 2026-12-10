/**
 * Links to the weekly buy as a Solana Blink. Client-safe: no server imports.
 *
 * `/buy` on the site is mapped to the Action by /actions.json, so a Blink-aware client (a wallet,
 * X with a Blink extension) unfurls it as a buy button; a plain browser is sent on to /app.
 * dial.to renders any Action as a page, so its link is one tap from a calendar or a chat.
 */

/** The Action endpoint, optionally preset to an amount in USD. */
export function actionUrl(siteUrl: string, usd?: number): string {
  const base = `${siteUrl}/api/actions/buy`;
  return usd === undefined ? base : `${base}?amount=${encodeURIComponent(String(usd))}`;
}

/** The shareable site link that Blink clients unfurl through /actions.json. */
export function blinkShareUrl(siteUrl: string): string {
  return `${siteUrl}/buy`;
}

/** A link anyone can open in a browser: dial.to shows the Action and the user's wallet signs. */
export function dialToUrl(siteUrl: string, usd?: number): string {
  return `https://dial.to/?${new URLSearchParams({ action: `solana-action:${actionUrl(siteUrl, usd)}` }).toString()}`;
}
