# API and front-end contract

Everything the front-end needs from the server, and the client helpers it can reuse. The UI can
be redesigned freely; these shapes stay stable. Types live in `lib/api.ts` and
`lib/pick/types.ts`.

All responses are JSON. Errors are always `{ "error": "<a sentence you can show the user>" }`
with an HTTP status from the table at the end.

## `GET /api/pick`
The live pick, the full rejection log, and the first-screen sentence. Cached 15 s at the edge. Readable from any site (`Access-Control-Allow-Origin: *`): other wallets and apps may use it.

```ts
interface PickResponse {
  pick: PickResult;          // see below
  offer: string | null;      // "A gram of gold is $121 right now. Ten dollars fills a paperclip to 8.3%."
  stepUsd: number;           // 10: what one "Fill it" tap spends
  winnerInfo: { canMint: boolean | null; canFreeze: boolean | null; holders: number | null } | null;
  attribution: string;       // "Data by CoinGecko API": show it wherever the data appears
  checkedAt: string;         // ISO time the pick was computed
  stale: boolean;            // true: sources are failing; this is the last good result (≤ 15 min old)
}
```

`PickResult` fields the UI uses:

| Field | Meaning |
| --- | --- |
| `reference.usdPerGram`, `reference.usdPerTroyOunce` | CoinGecko's gold price |
| `candidates` | How many Solana tokens were checked |
| `dust.count`, `dust.line` | "36 tokens called gold aren't priced like gold." (show as one line) |
| `rejected[]` | Named rejections in display order: `name`, `symbol`, `reason` (a ready sentence), `stage`, `issuer`, `priceUsd`, `liquidityUsd`, `mint`, `source` |
| `winner` | The survivor or `null`: `name`, `symbol`, `issuer`, `mint`, `decimals`, `unit` (`troy_oz` or `gram`), `trackingGap` (signed fraction), `step.gramsOut` (grams per $10), `step.buyCost`, `step.sellCost` |
| `rankingIdle` | `true` when one or no token passed, so "most gold per dollar" decided nothing. Say so. |
| `checks.issuer` | `coingecko-rwa-tickers` or `policy-file` |
| `warnings[]` | Non-fatal notes from the run |

When `winner` is `null`, nothing can be bought: show the log and say no token passes right now.
When `stale` is `true`, show "Checked N minutes ago" from `checkedAt`. Buying still works only
while the server can refresh (see 503 below).

## `POST /api/swap`
An **unsigned** versioned transaction for the user's wallet to sign. The server never signs.

Buy (the server always buys the live pick's mint; `mint` is optional, and naming any other token is
refused with 409):
```json
{ "wallet": "<base58 address>", "direction": "buy", "usd": 10 }
```
`usd` must be 1–500.

Gift (the same buy, with the gold sent to another wallet):
```json
{ "wallet": "<buyer>", "direction": "buy", "usd": 10, "recipient": "<their base58 address>" }
```
`recipient` must be a regular wallet (not a program, token account or smart wallet) and not the
buyer's own. If they have never held the pick, the transaction also opens their gold account,
paid by the buyer (about 0.0021 SOL, refused with 409 if the buyer has less). The simulation checks
that the recipient's own account receives at least the quote's minimum and the buyer's gold doesn't
move. Only buys take a recipient.

Sell (any allocated-gold mint in `data/gold-policy.json`, so holdings stay sellable if the pick
changes):
```json
{ "wallet": "<base58 address>", "direction": "sell", "mint": "<mint>", "amount": "2661" }
```
`amount` is a string of base units, e.g. the `amount` from `/api/holdings`. Decimals are read on
the server from the mint account (Jupiter's token list if RPC can't answer); a `decimals` field
is ignored.

Response:
```ts
interface SwapResponse {
  direction: "buy" | "sell";
  mint: string; symbol: string;
  transaction: string;           // base64 VersionedTransaction, unsigned
  lastValidBlockHeight: number;  // for confirmation
  usdIn: number; usdOut: number; // dollars in (buy) or out (sell)
  tokensIn: string; tokensOut: string; // base units
  unit: "troy_oz" | "gram";      // what one whole token is
  grams: number;                 // grams bought or sold
  cost: number;                  // all-in cost vs CoinGecko's gold price, fraction (0.0005 = 0.05%)
  maxCost: number;               // the same at the worst fill the transaction accepts
  usdPerGram: number;
  warning: string | null;        // sell only: a sentence when it returns noticeably less than gold
  recipient: string | null;      // a gift's recipient; null when the gold goes to the buyer
}
```

Before returning, the server checks that:
- the wallet is a regular wallet (a smart wallet gets 400 "Smart wallets aren't supported yet");
- the buy's worst accepted fill costs at most 1% over gold (409 "…could cost up to X more than
  gold's price. Try a smaller amount.");
- Jupiter's quote is exactly the requested trade with 0.5% slippage;
- the transaction's fee payer is the user's wallet, it needs no other signature, and it isn't
  already signed;
- a simulation of the transaction on mainnet moves exactly the quoted amount out of the wallet,
  brings in at least the quote's minimum, takes no other token and at most 0.01 SOL, and changes
  no token account's owner, delegate or close authority. Every token account of the wallet's that
  the transaction can write to is checked, address lookup tables included (409 with the reason if the test run fails,
  502 if it moves anything else).

Selling is never blocked on price, so the user can always leave; a poor price comes back as
`warning`.

Limit: 20 requests a minute per client.

## `GET /api/test-run?usd=10&gift=1`

The whole buy path a real trade takes, run for a large public mainnet wallet that already holds
USDC: the live pick, a Jupiter quote, the price guard, the transaction checks and a mainnet
simulation. **Nothing is signed or sent**: Aurly has no key to the stand-in wallet, and the
transaction is discarded. For people and agents who want to see a buy work without a wallet.

- `usd`: 1 to 500, default 10. `gift=1`: simulate a gift to a second public wallet.
- 10 runs a minute per client.
- Answers `simulationOnly: true, signed: false, sent: false`, the stand-in (and recipient),
  the gold bought (`name`, `symbol`, `mint`), `candidates`, `grams`, `tokensOut`, `usdPerGram`,
  `cost`, `maxCost`, `maxCostAllowed`, and `steps`: one plain sentence per check, in order.
- Errors use the same shape and codes as `/api/swap`.

```sh
curl "https://aurly.vercel.app/api/test-run?usd=10"
```

## `GET /api/holdings?wallet=<address>`
Read from Solana RPC. Limit: 60 requests a minute per client.

```ts
interface HoldingsResponse {
  wallet: string;
  sol: number;    // for fees; warn if very low
  usdc: number;
  gold: Array<{ mint; symbol; name; amount: string; decimals; grams; worthUsd }>;
  usdPerGram: number;
}
```

## `GET /api/fx`
Units of each supported currency per US dollar, from CoinGecko's `/exchange_rates` (cached ten
minutes; an hour-old rate is served if CoinGecko is unreachable). Currencies are listed in
`lib/currency.ts`.

```json
{ "rates": { "USD": 1, "NGN": 1364.8, "GHS": 11.9, "KES": 130.1 }, "fetchedAt": "…", "attribution": "Data by CoinGecko API" }
```

## `GET /api/quote/sell?mint=<mint>&amount=<base units>`
What selling that amount would return right now, from a live Jupiter quote. No wallet and no
transaction: it powers the sample wallet's sell screen. Same rules as a sell (policy gold only).

```json
{ "mint": "…", "symbol": "XAUt0", "grams": 1.6, "usdOut": 195.92, "cost": -0.00004, "usdPerGram": 122.45, "warning": null }
```

## `GET /share/card?g=1.6&of=4&item=ring`
A 1200 × 630 PNG of a saver's progress toward a goal (`item` is `ring`, `chain`, `coin` or
`custom`; `of` is 1–50 grams). It holds grams only: no wallet, no money. `/share` with the same
query is the page that uses it as its link preview.

## `GET /api/health`
Configuration and pick-cache status; calls no outside service. `200` when healthy, `503` when
the pick has failed and nothing recent can be shown. The `pick` numbers belong to the server instance
that answered (`scope: "instance"`); on Vercel another instance can report a different age.

```json
{ "ok": true, "coingeckoPlan": "public", "onchainSource": "geckoterminal", "rpc": "public", "jupiter": "keyless",
  "policyVersion": 1, "pick": { "scope": "instance", "lastGoodAt": "…", "ageSeconds": 12, "lastFailureAt": null, "lastError": null } }
```

## `GET`, `POST`, `OPTIONS /api/actions/buy` (Solana Action)
Follows the [Solana Actions spec](https://solana.com/docs/advanced/actions). Every response,
OPTIONS included, carries `Access-Control-Allow-Origin: *`, the Actions methods and headers,
`X-Action-Version` and `X-Blockchain-Ids: solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp` (mainnet).

- **GET** → `{ type: "action", icon, title, description, label, links: { actions } }`. The
  description names the live pick and gold's gram price and ends "Data by CoinGecko API." Actions:
  `$5`, `$10`, `$25` (`/api/actions/buy?amount=N`) and one custom `amount` parameter (number, 1–500).
  When the check is down or nothing passes, the card is `disabled` with `error.message`.
- **POST** `{ "account": "<wallet>" }` to `/api/actions/buy?amount=10` (an `amount` in the body is
  used when the URL has none) → `{ type: "transaction", transaction, message }`. Built by
  `prepareSwap` exactly as `POST /api/swap` builds a buy: live pick under 2 minutes old,
  `checkQuote`, cost guard, `checkTransaction`, mainnet simulation that must match the quote.
- **Errors** → `{ "message": "<the same sentence /api/swap gives>" }` with the same status codes.
  Rate limits: GET 60 a minute, POST 20 a minute per client (the swap budget).

`/actions.json` maps `/buy` to this route; `/buy` itself redirects a browser to `/app`, passing a
valid `?amount=` (1–500) through so it is preselected.
Links are built in `lib/blink.ts`; the handlers are in `lib/actions.ts`.

## Status codes
| Status | When | Show |
| --- | --- | --- |
| 400 | Bad wallet, direction, amount or mint | The `error` sentence |
| 409 | Buy would cost > 1% over gold; no token passes; a buy names another token; no route; the test run failed (not enough USDC, gold or SOL) | The `error` sentence; offer a smaller amount for cost |
| 413 | Body over 2 KB | — |
| 429 | Rate limit per client (`x-real-ip`, else the last `x-forwarded-for` hop); `Retry-After` header in seconds | "Too many requests" |
| 502 | Jupiter returned an unexpected quote or transaction; it was not used | Ask to try again |
| 503 | Live data unavailable (for a trade: no pick under 2 minutes old) | Ask to try again in a minute |

## Buying from the client
```ts
import { signAndSend, confirm, explainError } from "@/lib/client/transactions";
import { recordBuy, recordSell, readLedger, costBasisFor } from "@/lib/client/ledger";

const res = await fetch("/api/swap", {
  method: "POST",
  body: JSON.stringify({ wallet: publicKey.toBase58(), direction: "buy", usd: 10 }),
});
const swap: SwapResponse = await res.json();                        // on !res.ok: show swap.error
const sent = await signAndSend(wallet, connection, swap.transaction); // phase: signing
await confirm(connection, sent, swap.lastValidBlockHeight);           // phase: confirming
recordBuy(publicKey.toBase58(), {
  signature: sent.signature, mint: swap.mint, grams: swap.grams, usd: swap.usdIn, at: new Date().toISOString(),
});
// On any thrown error: show explainError(error).
```

`components/Shop.tsx` is the working reference for the whole flow: phases, errors, the low
USDC/SOL notes, and refreshing holdings after confirmation.

## Copy helpers (`lib/pick/copy.ts`)
`formatUsd`, `formatPercent`, `offerSentence`, `ownedSentence`, `dustLine`, `gapSentence`,
`unitPhrase`, `paperclipShare` (grams → 0–1 fill for the paperclip). Use them so numbers read
the same everywhere.

## Explorer links (`lib/explorer.ts`)
`explorerTx(signature)`, `explorerToken(mint)`: Solscan.
