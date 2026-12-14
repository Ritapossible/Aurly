# Architecture

Status: **built (9 Dec 2026).** Analyst key verified 9 Dec: `/rwas/gold/tickers` returns exchange markets keyed by
`coin_id`; `lib/coingecko.ts` maps those ids to Solana mints through `/coins/list`.

## Overview

```
Browser (Next.js client)                     Server (Next.js route handlers)            External
─────────────────────────                    ───────────────────────────────            ────────
First screen ─────── GET /api/pick ────────▶ lib/pick (cached ~60 s) ─────────────────▶ CoinGecko Pro API
  paperclip, sentence  ◀── pick + log ──────                                            (key server-side)
                                                                                    ┌─▶ Jupiter quote API
Fill it ───────────── POST /api/swap ──────▶ re-check depth at amount, build tx ───┘
  wallet adapter  ◀── unsigned tx ──────────
  Phantom signs ─────────────────────────────────────────────────────────────────────▶ Solana RPC
Owned state ───────── GET /api/holdings ───▶ getParsedTokenAccountsByOwner ─────────▶ Solana RPC
  + localStorage purchase record (amount, price paid, signature)
```

`scripts/pick.ts` imports the same `lib/pick` and prints the log to the terminal. That is the
judges' verify command, and it needs no wallet.

## Stack
- **Next.js (App Router) + TypeScript**, Tailwind for styling.
- **@solana/wallet-adapter** (Phantom first), **@solana/web3.js** to send signed transactions.
- **Jupiter Swap API** (`https://lite-api.jup.ag/swap/v1/quote` and `/swap`) for routing.
  A quote for USDC → XAUt0 was confirmed working on 2026-12-08.
- **CoinGecko Pro API** for every price, candidate, issuer and holding.
- No database. No accounts.

## The pick (`lib/pick/`)
Deterministic. Same inputs, same output. Each stage returns survivors plus log entries.

| Stage | Input | Rule | Log entry for rejects |
| --- | --- | --- | --- |
| 1. Candidates | `/coins/list?include_platform=true` (tokens with a Solana address and "gold" in name or symbol) ∪ `/rwas/gold/tickers` (**unverified**) | — | — |
| 2. Priced like gold | `/onchain/networks/solana/tokens/multi/{addresses}` and `/rwas/markets?ids=gold` | Unit price within **2%** of one troy ounce or one gram of gold | Counted, not listed: "N tokens called gold aren't priced like gold." |
| 3. Issuer | `/rwas/issuers/{id}` (**unverified**) | Maps to the `gold` RWA through a listed issuer | "Priced like gold, but no issuer behind it." |
| 4. Policy | `data/gold-policy.json` | One fixed weight of allocated gold, **no programme attached** | Fund share: "A share of a gold fund, not a gram of gold." Programme: "One ounce of allocated gold, and the issuer also runs a yield programme. We buy the ounce with nothing attached. This was a choice, not a price." |
| 5. Depth | Jupiter quote at the user's amount, both directions; pool liquidity | $10 in and straight back out each cost **≤ 1%** against CoinGecko's gold price; liquidity **≥ $100K** | "Real gold, too thin to sell back." |
| 6. Choose | Survivors | Most gold per dollar after impact. **Idle today: one survivor.** | — |

Stage 2 tests prices only against an ounce and a gram. Fund shares (GLDx, GLDon) don't match
either, so the issuer stage and the policy file must bring them back as named rejections. The
log lists by name only tokens that look real (issuer-backed or priced like gold); everything
else is the dust count.

### `data/gold-policy.json`
The API doesn't say how much gold one token represents or whether a programme is attached.
That is policy data, committed openly, one entry per issuer-backed token:

```json
{
  "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P": {
    "name": "Tether Gold (XAUt0)", "unit": "troy_oz", "programme": null,
    "source": "<issuer page URL>"
  },
  "GoLDppdjB1vDTPSGxyMJFqdnj134yH6Prg9eqsGDiw6A": {
    "name": "ORO GOLD", "unit": "troy_oz", "programme": "optional staking and leasing for yield",
    "source": "<ORO docs URL>"
  }
}
```

A token missing from the file isn't guessed at. It's logged as "Unknown gold product: not
bought" and flagged in the verify output, so a new issuer is noticed rather than silently
bought.

### Caching
`/api/pick` caches the result for about 60 seconds per process and keeps the last good result:
pages may show it for up to 15 minutes when sources fail (marked `stale`), trades only within 2
minutes, and a failed refresh backs off 20 seconds before retrying (`lib/pick/live.ts`). The depth stage always re-runs
against a fresh quote at the user's actual amount, just before the transaction is built.

## Buying and selling
1. The client calls `POST /api/swap` with `{ wallet, usdAmount, direction }`.
2. The server re-runs depth for that amount, gets a Jupiter quote (USDC → XAUt0, or back), and
   asks Jupiter's `/swap` for an unsigned versioned transaction for the user's public key.
3. It returns the transaction plus the computed figures: grams received, fill percentage, price
   per gram.
4. The wallet signs and sends. The client confirms over RPC, then stores
   `{ signature, grams, usdPaid, pricePerGram, time }` in localStorage, keyed by wallet.

## Owned state
- **Amount held:** Solana RPC `getParsedTokenAccountsByOwner` (Token and Token-2022) → grams.
  The CoinGecko wallet endpoint was dropped: RPC is exact, free and needs no key.
- **What you paid:** the localStorage record only. Wallet PnL isn't shown, because it covers
  the wallet's whole history.
- **Worth now:** grams × the current gram price.

## Server routes
| Route | Purpose |
| --- | --- |
| `GET /api/pick` | The current pick plus the full log, and the gram price |
| `POST /api/swap` | Fresh depth check and an unsigned swap transaction |
| `GET /api/holdings?wallet=` | Gold tokens, USDC and SOL for the wallet |
| `GET /api/health` | Sources in use and pick-cache status |

Shapes: `docs/API.md`. Swap checks (`lib/swap.ts`): quote matches the request; transaction is
unsigned, paid for by the user, one signer; sell decimals read server-side.

`/proof` is a server-rendered page, not an API route.

## Environment variables (`.env.example`)
| Name | Purpose |
| --- | --- |
| `COINGECKO_API_KEY` | Analyst-plan key. Server only. |
| `COINGECKO_API_PLAN` | `demo` for a Demo key; empty for Pro. No key at all → public API + GeckoTerminal |
| `SOLANA_RPC_URL` | Mainnet RPC (the public endpoint is rate-limited; use a free-tier provider). Server only: the browser reaches it through `/api/rpc` |

## File layout (planned; the built layout is under Reference below)
```
app/            pages: / (paperclip), /proof
app/api/        pick, swap, holdings, proof
lib/coingecko/  typed client; the key is read only here
lib/pick/       stages 1–6, shared by app and script
lib/jupiter/    quote and swap
data/           gold-policy.json, proof-transactions.json
scripts/        pick.ts (npm run verify)
docs/           pitch, plan, architecture, decisions, research
```

## Security and honesty
- Keys stay server-side; `.env.local` is git-ignored.
- The server never signs; it only builds unsigned transactions.
- On the first screen and nowhere else: no tickers, scores or freeze warnings. The authority
  sentence lives in the drawer: "The company that issues this can freeze stolen tokens. A
  token nobody can freeze isn't backed by anything."
- Geography notice and "not investment advice" in the footer.

## Reference

Moved here from the README so the README stays short for judges.

### Routes

| Route | Purpose |
| --- | --- |
| `/` | The landing page: what Aurly is, which gold and why, goals. "Launch app" opens the app |
| `/app` | The app: buy ($1–$500, with $10/$25/$50/$100 shortcuts) or sell (25%, 50%, all) with a live preview, and your gold beside it. `?demo=1` shows the sample wallet; `?tab=sell` opens on selling |
| `GET /api/pick` | Current pick, full log, gram price, drawer facts. Readable from any site |
| `POST /api/swap` | Buy `{ wallet, direction: "buy", usd }` or sell `{ wallet, direction: "sell", mint, amount, decimals }` → unsigned, simulated transaction and figures |
| `GET`, `POST /api/actions/buy` | The buy as a standard Solana Action endpoint. GET: the card with the live pick, $5/$10/$25 and a custom amount. POST `{ account }` with `?amount=`: the same unsigned, simulated transaction as `/api/swap` |
| `/actions.json`, `/buy` | Maps the site's `/buy` path to the Action; a browser opening `/buy?amount=N` is sent to `/app` with that amount preselected |
| `GET /api/quote/sell?mint=&amount=` | A live sell quote with no transaction (the sample wallet's sell screen) |
| `GET /api/holdings?wallet=` | Gold tokens, USDC and SOL held |
| `GET /api/fx` | Units of each supported currency per US dollar, from CoinGecko |
| `GET /api/health` | Data sources in use and the pick cache's age; no outside calls |
| `GET /api/test-run` | The buy path (pick, quote, guard, checks, mainnet simulation) for a public stand-in wallet; nothing signed or sent |
| `POST /api/rpc` | The browser's Solana RPC: a short list of JSON-RPC methods relayed to `SOLANA_RPC_URL`, so its key stays on the server |

Full request and response shapes: [docs/API.md](docs/API.md).

### Scripts

| Command | What it does |
| --- | --- |
| `npm run verify` | The live pick and rejection log (`--json` for machine output) |
| `npm run probe` | Status and latency of every data source; shows whether a CoinGecko key unlocks the RWA issuer check |
| `npm run proof:add -- <signature>` | Reads a confirmed swap from Solana and records it for /proof (`--note "…"`, `--dry-run`) |
| `npm run check` | Type check and tests |

### Project layout

```
app/              pages (/, /proof, /share) and API routes (pick, swap, actions/buy, quote/sell, holdings, fx, health)
components/       Hero, WhichGold, Goals, Paperclip, Collapse, Drawer, RefusalRoom, ShopContext, …
lib/pick/         engine, policy, copy (shared by the site and scripts/pick.ts)
lib/coingecko.ts  CoinGecko and GeckoTerminal client
lib/jupiter.ts    quotes and swap transactions
lib/swap.ts       swap preparation and safety checks
lib/simulate.ts   mainnet simulation and balance-change check
lib/actions.ts    the buy as a Solana Action, on the same swap path
lib/blink.ts      buy links (/buy?amount=, the Action URL)
lib/solana.ts     balances
lib/goals.ts      goals, milestones, calendar reminder, share cards
lib/currency.ts   local currencies (with lib/fx.ts)
lib/proof.ts      reads a confirmed swap's balance changes for /proof
lib/rate-limit.ts per-client limits
lib/client/       browser purchase record, goal, signing and confirmation
data/             gold-policy.json, proof-transactions.json
scripts/          pick.ts (verify), probe.ts, proof-add.ts
tests/            vitest, including a real mainnet transaction fixture
```

