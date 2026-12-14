# Aurly: project memory

Read this first in every session. Keep it short and current: when a decision changes, update
this file and add a line to `docs/DECISIONS.md`.

## What this is
A consumer web app on Solana: **own a real paperclip of gold, ten dollars at a time.** One
object, one sentence, one button. Before each purchase, CoinGecko data picks the one genuine
gold token out of the dozens on Solana that use the name, and shows why the others were
rejected. Entry for **Long Tail** (CoinGecko API × Superteam), **Consumer Apps** track.

- Full pitch: `docs/PITCH.md`
- Day-by-day plan and submission checklist: `docs/PLAN.md`
- System design: `docs/ARCHITECTURE.md`
- Decision log: `docs/DECISIONS.md`
- Live data snapshots and the competitive field: `docs/RESEARCH.md`

## Hard deadline
Submit on Superteam Earn before **15 Dec 2026, 23:59 UTC**. Results on 22 Dec.

## Rules that are never broken
1. **Never commit an API key.** Keys live in `.env.local` (git-ignored). `.env.example` holds
   names only. A leaked key disqualifies the entry.
2. **The CoinGecko key never reaches the browser.** Every CoinGecko call goes through a server
   route.
3. **"Data by CoinGecko API"** appears beside every price shown.
4. **No number is written into user-facing copy.** Prices, percentages ("8%"), token counts
   ("32 tokens") and the gram price are computed from live data.
5. **No LLM in the pick.** The pick is deterministic, and every step appears in the log.
6. **Non-custodial.** The app never holds user funds or keys. Swaps go wallet to wallet.
7. **Product voice, timeless headline.** The header carries the Aurly logo (Rita's call, 9 Dec;
   replaces the earlier no-brand rule). The headline holds no number ("Real gold, one paperclip at
   a time."); live figures go in the stats row under the buttons. No developer-style `[ ]` labels.
8. **A recipe with a new skin is disqualified.** Don't drift toward the starter recipes
   (wallet viewer, market agent, screener, issuer comparison table).

## Current pick policy (see `docs/ARCHITECTURE.md`)
A token survives only if it is (1) priced like gold, (2) backed by an issuer CoinGecko maps to
the `gold` RWA, (3) one fixed weight of allocated gold with **no programme attached** (no fund
shares, no yield or leasing), and (4) deep enough to buy and sell back at the user's amount.
Today only **XAUt0 (Tether Gold)** is known to survive, so the "most gold per dollar" ranking
is idle. Say so honestly; don't claim the ranking made the pick. **Open item:** DGLD (Gold Token
SA) hasn't been assessed yet (see `docs/RESEARCH.md`); if it survives, the ranking runs.

## Key facts
- Gold reference: CoinGecko RWA id `gold`, `/rwas/markets` → `tokenized_market_data.current_price`
  (USD per troy ounce).
- 1 troy ounce = 31.1034768 g. A paperclip is "about a gram"; the maths uses exactly 1 g.
- XAUt0 mint: `AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P` (6 decimals, 1 token = 1 troy oz).
- USDC mint: `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` (6 decimals).
- CoinGecko Pro base: `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`.
  Solana network id `solana`. Analyst plan is free for registered builders until 31 Dec.
- `/rwas/{id}/tickers`, `/rwas/issuers/{id}` and `/rwas/{id}/market_chart` return 401 on the
  free tier. **Unverified until the Analyst key is in hand.**

## Status
- 2026-12-08: pitch final (v5). Repo created with planning docs.
- 2026-12-09: Days 1–5 built: pick engine, verify script, API routes, wallet, Jupiter swap,
  collapse, owned state, drawer, /proof. Runs without a key (public API + GeckoTerminal).
  Still needed: Analyst key, RPC URL, real mainnet buys for /proof, video, submission.
- 2026-12-09: backend hardened (stale-tolerant pick cache, swap checks, rate limits), /api/health,
  `npm run probe`, `npm run proof:add`, CI, docs/API.md. 69 tests. Front-end redesign next, from
  the user's UI design; keep the API shapes in docs/API.md.
- 2026-12-09: Analyst key active (saved as a proxy credential in the cloud environment; in this sandbox run
  Node with NODE_USE_ENV_PROXY=1 COINGECKO_API_KEY=proxy-injected). Issuer check now uses CoinGecko's gold markets.
- 2026-12-09: front-end rebuilt: KoboX-style layout in e2e-style colours (Space Grotesk + JetBrains Mono,
  self-hosted). Shop state lives in components/ShopContext.tsx.
- 2026-12-09: logo (components/Logo.tsx, app/icon.svg), neutral headline + stats row, product labels.
- 2026-12-09: live at https://aurly.vercel.app (no env vars yet). Launch polish: share image
  (app/opengraph-image.tsx), PWA manifest and icons, 404 and error pages, robots and sitemap,
  axe audit clean on /, /proof and 404. Submission kit in docs/SUBMISSION.md.
- 2026-12-09: saving features: gold goals in grams (components/Goals.tsx, lib/goals.ts), weekly
  calendar reminder, shareable progress cards (/share, /share/card), local currency from CoinGecko
  (/api/fx, lib/currency.ts), example saver at /?demo=1 (lib/demo.ts), FAQ, "next in line" bars,
  /proof refusal room; buys naming another token now 409.
- 2026-12-09: "Try without a wallet" header button; sample wallet with a live sell quote
  (/api/quote/sell, no transaction); /?wallet=<address> read-only; NEXT_PUBLIC_DEMO_WALLET makes the
  sample a real wallet. 89 tests.
- 2026-12-10: every swap simulated before it is returned (lib/simulate.ts: balance changes must match
  the quote; batches of 17 token accounts because public RPC caps simulation at 18); rate limit keyed
  on x-real-ip, not the spoofable first x-forwarded-for. 101 tests.
- 2026-12-10: JUDGE.md (claims with links, limits), docs/ROADMAP.md; /api/pick sends
  Access-Control-Allow-Origin: * so other apps can read the check.
- 2026-12-10: no fixed winner anywhere: FAQ and /proof name the live pick; tokens in CoinGecko's gold
  markets but not in the policy file are depth-tested and shown as "New gold" (stage "review"). 104 tests.
- 2026-12-10: audit fixes: worst-fill cost guard (maxCost), post-sign status (confirmed / failed /
  unknown with "Check again"), ledger from the confirmed transaction, sell panel (quarter/half/all,
  token choice, live quote), one canBuy rule, names for new gold, health `pick.scope`, simulation
  watches every writable wallet account (lookup tables, no cap, parallel), Upstash shared limits,
  strict ticker parsing, production CSP (wallet styles vendored in app/wallet-adapter.css),
  smart-wallet message, decimals from the mint account, 1.5 s bounded first render. 124 tests.
- 2026-12-10: "Launch app" on the landing page opens /app (components/AppScreen.tsx): Buy/Sell tabs,
  amount picker ($1–$500), live preview, holdings card. Empty wallets get a plain "no USDC yet" before
  the test run. Privy dropped (not needed). 126 tests.
- 2026-12-10: the buy as a Solana Action (lib/actions.ts, app/api/actions/buy, /actions.json, /buy):
  same prepareSwap path as /api/swap; "Buy in one tap" tool beside the goals.
- 2026-12-10: dial.to removed everywhere (Dialect shut it down; Phantom dropped Blinks). The calendar
  reminder links to Aurly's own /buy?amount=10, which opens /app with $10 preselected. Judges buy in /app.
- 2026-12-14: real mainnet trades on /proof from a $1.50 test wallet: $1 buy, sell half, sell the rest,
  $1 gift to a second wallet. `proof:add` records gifts (recipient shown on /proof). $1 trades are
  the proof; no $10 buy planned.
- 2026-12-14: `/api/rpc` relay (Helius key out of page code; rotate it), attribution beside every
  price block, four README screenshots, "Onchain evidence" section. 180 tests.
- Next: video, X post, submit by 15 Dec 23:59 UTC.

## Working conventions
- **Rita is the only contributor.** Every commit is authored and committed as
  `Rita <124313160+Ritapossible@users.noreply.github.com>`, with no `Co-Authored-By`,
  `Claude-Session` or other AI attribution lines in commit messages, pull requests or files.
- Next.js (App Router) + TypeScript. One shared pick module used by both the app and the
  command-line verify script.
- Mark anything not yet confirmed against live data as **unverified** in docs.
- Keep `README.md` judge-ready at all times: setup, "For judges: check it in 5 minutes", "How
  CoinGecko API is used", "How Solana is used".
