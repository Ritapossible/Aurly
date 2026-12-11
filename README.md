<p align="center">
  <img src="docs/assets/logo.svg" alt="Aurly logo: a black A on a gold tile" width="120">
</p>

<h1 align="center">Aurly</h1>

<p align="center">
  <a href="https://github.com/Ritapossible/Aurly/actions/workflows/ci.yml"><img src="https://github.com/Ritapossible/Aurly/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-d9ab33" alt="MIT license"></a>
  <a href="https://aurly.vercel.app"><img src="https://img.shields.io/badge/live-aurly.vercel.app-0b0b0b" alt="Live site"></a>
  <img src="https://img.shields.io/badge/Solana-mainnet-9945FF?logo=solana&logoColor=white" alt="Solana mainnet">
  <img src="https://img.shields.io/badge/data-CoinGecko%20API-8dc63f" alt="Data by CoinGecko API">
</p>

<p align="center"><b>Know which gold is real, then own it, ten dollars at a time.</b></p>

About fifty Solana tokens are called gold. Most aren't priced like gold, some are shares of a
fund, and some are real gold too thin to sell back. **Aurly checks every one with CoinGecko data
before every purchase, shows why each was rejected, and lets you buy the survivor with USDC.** A
paperclip weighs about a gram, so the paperclip on screen fills as you save, toward a goal you
choose: a ring, a chain, a coin.

Today the survivor is Tether Gold (XAUt0). In Tether's words, each token is "one fine troy ounce of
gold on a gold bar that meets the LBMA's Good Delivery standard"
([Tether Gold FAQ](https://gold.tether.to/faq)): the London Bullion Market Association's rule for what counts as a
bar in the wholesale gold market.

Aurly holds nothing: the server builds an unsigned transaction, checks it, test-runs it on Solana,
and your own wallet signs it.

Built for **Long Tail**, a Solana hackathon by CoinGecko API × Superteam (Consumer Apps track).

| | |
| --- | --- |
| **Website** | [aurly.vercel.app](https://aurly.vercel.app) · [Try without a wallet](https://aurly.vercel.app/app?demo=1) |
| **Proof** | [aurly.vercel.app/proof](https://aurly.vercel.app/proof): every trade on Solana, and live refusals |
| **For judges** | [JUDGE.md](JUDGE.md): three claims, each proved by a link, plus Aurly's limits |
| **Roadmap** | [docs/ROADMAP.md](docs/ROADMAP.md) |
| **Public API** | [`/api/pick`](https://aurly.vercel.app/api/pick): the pick and every rejection, readable from any site |
| **Licence** | [MIT](LICENSE) |

## Contents

- [How it works](#how-it-works)
- [For judges: check it in 5 minutes](#for-judges-check-it-in-5-minutes)
- [What it does](#what-it-does)
- [The pick](#the-pick)
- [How CoinGecko API is used](#how-coingecko-api-is-used)
- [How Solana is used](#how-solana-is-used)
- [Safety](#safety)
- [How Aurly makes money](#how-aurly-makes-money)
- [Setup](#setup)
- [Project layout](#project-layout)
- [Docs](#docs)

## How it works

### 1. The check: which gold is real?

Runs before every purchase, with no AI in it: the same inputs always give the same pick.

```mermaid
flowchart LR
    CG[("CoinGecko API")] --> C["Candidates<br/>every Solana token called gold<br/>(about 50)"]
    P[("Policy file<br/>sourced facts per issuer")] --> C
    C --> T1{"Priced like gold?<br/>within 2%"}
    T1 -- no --> R1["Rejected: not priced like gold"]
    T1 -- yes --> T2{"Real issuer?<br/>CoinGecko gold markets"}
    T2 -- no --> R2["Rejected: no issuer behind it"]
    T2 -- yes --> T3{"Plain allocated gold?<br/>no fund share, no yield"}
    T3 -- no --> R3["Rejected: fund share or programme"]
    T3 -- yes --> T4{"Deep enough?<br/>$100K liquidity, $10 round trip within 1%"}
    T4 -- no --> R4["Rejected: too thin to sell back"]
    T4 -- yes --> W["Pick: most gold per dollar<br/>today: Tether Gold"]
    J[("Jupiter")] -.-> T4
```

### 2. The trade: your wallet signs, Aurly holds nothing

```mermaid
sequenceDiagram
    actor U as You
    participant A as Aurly server
    participant J as Jupiter
    participant S as Solana
    U->>A: Buy $10 of gold
    A->>A: Run the check (pick under 2 minutes old)
    A->>J: Quote and build the swap, USDC to the pick
    A->>A: Check the quote: right tokens, amount, 0.5% slippage, worst fill at most 1% over gold
    A->>S: Simulate the unsigned transaction
    S-->>A: Balance changes
    A->>A: Exactly $10 out, at least the quoted gold in, nothing else touched
    A-->>U: Unsigned transaction and the figures
    U->>S: Your wallet signs and sends
    S-->>U: Confirmed: the paperclip fills
```

Selling works the same way in reverse: choose a quarter, half or all of a holding, see a live
price in your currency, then sign. It is never blocked on price: a poor price is stated, so you
can always leave. After signing, the screen shows the result the chain reports: confirmed, failed,
or still unknown with a link and a "Check again" button, and the ledger records the grams that
actually arrived, not the quote.

### 3. Why come back

```mermaid
flowchart LR
    G["Pick a goal<br/>ring 4 g · chain 10 g · coin 31 g"] --> D["Weekly saving day<br/>in your own calendar"]
    D --> B["Buy $10<br/>the check runs again"]
    B --> F["Chain of paperclips fills<br/>priced in your currency"]
    F --> M["Milestone card to share<br/>grams only, never the wallet"]
    M --> D
```

## For judges: check it in 5 minutes

**Start with [JUDGE.md](JUDGE.md).** Then:

```bash
git clone https://github.com/Ritapossible/Aurly.git && cd Aurly
npm install
npm run verify        # the live pick and rejection log, in the terminal. No wallet, no key.
npm run check         # type check + unit tests
npm run probe         # which data sources this setup reaches (CoinGecko, GeckoTerminal, Jupiter, RPC)
npm run build && npm start   # then open http://localhost:3000 and http://localhost:3000/proof
```

**No wallet?** Press **Try without a wallet** in the header (or open
[aurly.vercel.app/app?demo=1](https://aurly.vercel.app/app?demo=1)). The sample wallet shows the filled
paperclip, a goal's paperclip chain and the **sell screen with a live Jupiter quote**, with nothing
to connect or sign. Any wallet can be viewed the same way, read-only:
`https://aurly.vercel.app/?wallet=<address>`.

**The buy as a Solana Action.** `/api/actions/buy` is a standard
[Solana Action](https://solana.com/docs/advanced/actions) endpoint, and `/actions.json` maps the
site's `/buy` path to it. GET returns the card: the live pick and gold's gram price with $5, $10, $25
and a custom amount. POST `{ account }` runs the same server path as the app (live pick, quote
checks, mainnet simulation) and returns an unsigned transaction for the wallet to sign.
`curl https://aurly.vercel.app/api/actions/buy` shows the raw card. In a browser,
[aurly.vercel.app/buy?amount=10](https://aurly.vercel.app/buy?amount=10) opens `/app` with $10
preselected; the weekly calendar reminder links there, so the saving day is one tap.

**Try to break it.** Press **Run these against the live server** on
[/proof](https://aurly.vercel.app/proof) to watch the server refuse a look-alike token, a non-gold
sell and an oversized buy.

`npm run verify` runs the same code as the website. A run on 10 Dec 2026 (abridged):

```
Gold reference: $3,755 per troy ounce, $121 per gram
Candidates: 50 Solana tokens called gold or listed in the policy file
  · 39 tokens called gold aren't priced like gold.
  ✗ GOLD    ORO GOLD          One ounce of allocated gold, and the issuer also runs optional
                              staking and leasing for yield. We buy the ounce with nothing
                              attached. This was a choice, not a price.
  ✗ DGLD    DGLD              Real gold, too thin to sell back.
  ✗ XAUm    Matrixdock Gold   Real gold, too thin to sell back.
  ✗ GLDx    Gold xStock       A share of a gold fund, not a gram of gold.
  …
  ✓ XAUt0   Tether Gold       $10 buys 0.0828 g; cost to buy 0.072%; liquidity $308,424

Pick: Tether Gold (XAUt0)
Ranking: idle. Only one token passed every check, so "most gold per dollar" decided nothing.
```

Add `--json` for the full machine-readable result. Every number is fetched live; the only fixed
input is the policy file's facts about each issuer, each with a source link.

## What it does

| # | Feature | What you see |
| --- | --- | --- |
| 1 | **First screen** | *"Real gold, one paperclip at a time."*, the paperclip, **Fill it**, and a live row: gold per gram, how much of a paperclip $10 fills, how many tokens were checked |
| 2 | **"Which gold?"** | About 8 seconds: the count of tokens not priced like gold, then each real-looking token by name with its reason, then the survivor. Plays in full once per browser; the sign button never waits on it |
| 3 | **Next in line** | Bars showing how far each rejected real-gold token is from passing |
| 4 | **Buy** | An unsigned Jupiter transaction (USDC → the pick), checked and simulated; your wallet signs |
| 5 | **Own it** | The paperclip fills to your grams, with what you paid and what it's worth now. **Sell back** returns it to USDC |
| 6 | **What you're buying** | Issuer, mint with explorer link, gap to gold's price, and who can freeze the token |
| 7 | **Save for a goal** | A ring (about 4 g), a chain (about 10 g), a one-ounce coin or any weight, shown as a chain of paperclips with what's left in today's money and the weeks it takes at $10 a week |
| 8 | **Saving day** | A weekly reminder in your own calendar (`.ics`); nothing is bought without you |
| 9 | **Progress cards** | At a quarter, half, three quarters and the whole goal: a card to share, grams only |
| 10 | **Your currency** | Prices in naira, cedis, shillings, rupees and 15 more from CoinGecko's exchange rates, chosen from your browser's region. Buying stays in USDC |
| 11 | **/proof** | The live log as a table, real mainnet trades in plain sentences with their status, and "Try to break it" |
| 12 | **Install** | Add to Home Screen from the browser; shared links show a preview card on X, Telegram and Discord |

## The pick

Deterministic, no LLM. Code: `lib/pick/engine.ts`.

| Stage | Rule | Rejection line |
| --- | --- | --- |
| Candidates | Every CoinGecko coin with a Solana address and "gold" in its name or symbol, plus every product in `data/gold-policy.json` | — |
| Priced like gold | Unit price within **2%** of one troy ounce or one gram of gold | Counted: "N tokens called gold aren't priced like gold." |
| Issuer | A listed issuer behind it (CoinGecko RWA tickers with an Analyst key; the policy file otherwise) | "Priced like gold, but no issuer behind it." |
| Policy | One fixed weight of allocated gold, nothing attached, as the issuer states it (Tether Gold: one troy ounce on an LBMA Good Delivery bar) | Fund share / programme lines |
| Depth | Jupiter liquidity **≥ $100K**; $10 in and straight back out each within **1%** of gold's price | "Real gold, too thin to sell back." |
| New gold | Listed in CoinGecko's gold markets and priced like gold, but not yet in the policy file: depth tested, held for review | "New gold: … Aurly buys it once its issuer and structure are reviewed." |
| Choose | Most gold per dollar | — |

### What is live and what is fixed

Nothing names the winner in code. Every run fetches the data again; change the market and the pick
changes (tests: "follows the data", "buys nothing when no token passes").

| Input | Where it comes from | Live? |
| --- | --- | --- |
| Which tokens are called gold | CoinGecko `/coins/list` | Every run |
| Gold's price | CoinGecko `/rwas/markets?ids=gold` | Every run |
| Each token's price and pools | CoinGecko onchain `/tokens/multi` | Every run |
| Which tokens have real gold markets (issuer) | CoinGecko `/rwas/gold/tickers` | Every run |
| Depth and the $10 round trip | Jupiter quotes | Every run |
| What a token *is*: allocated gold or a fund share, ounce or gram, yield programme attached | `data/gold-policy.json`, one sourced line per issuer | Reviewed by hand |
| The thresholds: 2%, $100K, 1% | `lib/constants.ts` | Fixed rules, printed by `npm run verify` |

The policy file holds only facts no API gives. It is also a safety net, not a gate on discovery:
when CoinGecko's gold markets list a token the file doesn't know, and it is priced like gold, Aurly
tests its depth and shows it as **New gold** waiting for review. It isn't bought until its issuer
and structure are reviewed, because a token can be priced like gold without being gold.

- **The ranking is idle today.** Only Tether Gold passes every check, so "most gold per dollar"
  decides nothing. The site and this README say so rather than claim the ranking made the pick.
- **ORO GOLD is excluded by policy, not by price.** It is real, verified gold whose issuer also
  runs optional yield programmes. Aurly buys the ounce with nothing attached; the log calls that a
  choice.
- **Mint and freeze authority never cause a rejection.** The real gold tokens keep both; the
  look-alikes checked have neither. The drawer states the fact plainly instead.

## How CoinGecko API is used

CoinGecko is the source of every price and every candidate.

| Endpoint | Used for |
| --- | --- |
| `/coins/list?include_platform=true` | Every token called gold that has a Solana address |
| `/rwas/markets?ids=gold` | The gold reference price per ounce and per gram |
| `/rwas/gold/tickers` | Issuer-backed Solana mints (Analyst plan; the policy file is used without it) |
| `/onchain/networks/solana/tokens/multi/{addresses}` | Onchain price and pool reserves for every candidate |
| `/onchain/networks/solana/tokens/{address}/info` | Holders, mint and freeze authority for the drawer |
| `/exchange_rates` | Prices in the visitor's own currency (naira, cedis, rupees and more) |

The key is read only on the server (`lib/env.ts`, `lib/coingecko.ts`). Without a key, Aurly uses
the public CoinGecko API and, for onchain data, **GeckoTerminal** (CoinGecko's public onchain
API, same response shape). `npm run verify` prints which one it used.

"Data by CoinGecko API" appears wherever the data does.

## How Solana is used

- **Wallets:** `@solana/wallet-adapter` with Wallet Standard (Phantom, Solflare, Backpack and
  others are detected automatically).
- **Swaps:** Jupiter (`lite-api.jup.ag/swap/v1`) quotes and builds a versioned transaction for
  the user's public key; the user's wallet signs and sends it to mainnet.
- **Simulation:** every transaction is simulated on mainnet before it is returned, and its balance
  changes are compared with the quote.
- **Balances:** Solana RPC (`getParsedTokenAccountsByOwner`, both token programs) for gold held,
  USDC, and SOL for fees.
- **Proof:** `/proof` reads the status of each recorded transaction from RPC.

## Safety

| Guard | What it means |
| --- | --- |
| **Non-custodial** | The server only builds unsigned transactions; the user's wallet signs |
| **The client chooses nothing that matters** | A buy always goes to the live pick's mint (naming any other is refused, 409); sells are limited to allocated gold in the policy file; token decimals come from the server |
| **Jupiter is checked, not trusted** | The quote must match the requested mints and amount at 0.5% slippage; the transaction must be unsigned, paid for by the user's wallet and need no other signature (else 502) |
| **Simulated before you see it** | It must take exactly the quoted USDC or gold, bring in at least the quoted minimum, touch no other token, spend at most 0.01 SOL and leave every token account's owner, delegate and close authority as they were. Every token account of the wallet's that the transaction can write to is watched (lookup tables resolved), with no cap |
| **Cost guard** | A buy is refused unless even its worst accepted fill (the quote's minimum after slippage) is within 1% of CoinGecko's gold price; a poor sell price is never blocked but is stated |
| **Smart wallets** | Swaps need a regular wallet; a program-owned address gets a plain "not supported yet" instead of a failed transaction |
| **Content-Security-Policy** | In production, scripts, styles and fonts load only from Aurly itself; no framing |
| **Stale data** | If CoinGecko or Jupiter fail, pages show the last good pick (up to 15 minutes, marked as such). Trades need a pick under 2 minutes old |
| **Rate limits** | Per client on `/api/swap` (20/min), `/api/quote/sell` (30/min), `/api/holdings` and `/api/fx` (60/min) and `/share/card` (30/min), keyed on the address the host sets (`x-real-ip`), never on one the caller can write. Shared across server instances when Upstash Redis is configured, else per instance |
| **Proof can't overclaim** | `proof:add` records what the chain shows the signer's balances did, and refuses failed or non-USDC transactions |

## How Aurly makes money

Today it charges nothing: the swap carries no Aurly fee, only Jupiter's route and Solana's network
fee. The plan ([roadmap](docs/ROADMAP.md#how-aurly-pays-for-itself)) is a small fee on each buy
through Jupiter's built-in platform fee, shown before signing and counted by the cost guard, so a
buy still lands within 1% of gold's price. Heavy users of the check API (wallets, exchanges) would
pay; the public answer stays free. Never a cut of the gold, custody, lending or yield.

## Setup

Requires Node 20.9+.

```bash
cp .env.example .env.local
npm install
npm run dev                 # development
npm run build && npm start  # production
```

| Variable | Needed? | Purpose |
| --- | --- | --- |
| `COINGECKO_API_KEY` | Optional | Pro/Analyst key. Turns on the RWA tickers issuer check |
| `COINGECKO_API_PLAN` | Optional | Set to `demo` if the key is a Demo key |
| `SOLANA_RPC_URL` | Recommended | Server-side mainnet RPC for balances, simulation and /proof. The public endpoint rate-limits |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Recommended | RPC the wallet uses to send and confirm |
| `NEXT_PUBLIC_DEMO_WALLET` | Optional | A real wallet shown read-only by "Try without a wallet" |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional | Share rate limits across all server instances |
| `JUPITER_API_KEY` | Recommended | A free key from portal.jup.ag: higher rate limits than the keyless endpoint. `/api/health` shows `"jupiter": "keyed"` |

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

Full request and response shapes: [docs/API.md](docs/API.md).

### Scripts

| Command | What it does |
| --- | --- |
| `npm run verify` | The live pick and rejection log (`--json` for machine output) |
| `npm run probe` | Status and latency of every data source; shows whether a CoinGecko key unlocks the RWA issuer check |
| `npm run proof:add -- <signature>` | Reads a confirmed swap from Solana and records it for /proof (`--note "…"`, `--dry-run`) |
| `npm run check` | Type check and tests |

## Project layout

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

## Docs

| Doc | What's in it |
| --- | --- |
| [JUDGE.md](JUDGE.md) | Three claims with links, what changed, Aurly's limits |
| [Roadmap](docs/ROADMAP.md) | First gram without USDC, gold savings circles, the check as a public service |
| [Pitch](docs/PITCH.md) | The idea in one page |
| [Architecture](docs/ARCHITECTURE.md) | How the parts fit |
| [API](docs/API.md) | Request and response shapes, status codes |
| [Decisions](docs/DECISIONS.md) | Every decision and its reason |
| [Research](docs/RESEARCH.md) | The gold tokens on Solana and their sources |
| [Plan](docs/PLAN.md) | The build plan |
| [Submission kit](docs/SUBMISSION.md) | Submission text, X post, video script |

## License

[MIT](LICENSE) © 2026 Rita

---

Data by CoinGecko API. Not investment advice. Tokenized gold may not be offered where you live.
