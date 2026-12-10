# Aurly

**Own a real paperclip of gold on Solana, ten dollars at a time.**

A paperclip weighs about a gram. Aurly prices that gram live, lets you fill it with USDC $10 at
a time, and lets you sell it back. Before every purchase it uses CoinGecko data to pick the one
genuine gold token out of the dozens on Solana that use the name, and shows why the others were
rejected.

Built for **Long Tail**, a Solana hackathon by CoinGecko API × Superteam (Consumer Apps track).

**Live:** https://aurly.vercel.app · **Proof:** https://aurly.vercel.app/proof

It installs as an app from the browser menu ("Add to Home Screen"), and links shared on X,
Telegram or Discord show a preview card.

## For judges: check it in 5 minutes

**Start with [JUDGE.md](JUDGE.md):** three claims, each proved by a link, plus what Aurly does
not claim. Where it goes next: [docs/ROADMAP.md](docs/ROADMAP.md).

```bash
git clone https://github.com/Ritapossible/Aurly.git && cd Aurly
npm install
npm run verify        # the live pick and rejection log, in the terminal. No wallet, no key.
npm run check         # type check + unit tests
npm run probe         # which data sources this setup reaches (CoinGecko, GeckoTerminal, Jupiter, RPC)
npm run build && npm start   # then open http://localhost:3000 and http://localhost:3000/proof
```

No wallet? Press **Try without a wallet** in the header (or open
**https://aurly.vercel.app/?demo=1**). The sample wallet shows the filled paperclip, a goal's
paperclip chain and the **sell screen with a live Jupiter quote**, with nothing to connect or sign.
Any real wallet can be viewed the same way, read-only: `https://aurly.vercel.app/?wallet=<address>`.
Then press **Run these against the live server** on
**https://aurly.vercel.app/proof** to watch the server refuse a look-alike token, a non-gold sell
and an oversized buy.

`npm run verify` runs the same code as the website and prints every Solana token called gold,
why each was rejected, and the one that survived. A run on 9 Dec 2026 (abridged):

```
Gold reference: $3,756 per troy ounce, $121 per gram
Candidates: 47 Solana tokens called gold or listed in the policy file
  · 36 tokens called gold aren't priced like gold.
  ✗ GOLD    ORO GOLD          One ounce of allocated gold, and the issuer also runs optional
                              staking and leasing for yield. We buy the ounce with nothing
                              attached. This was a choice, not a price.
  ✗ DGLD    DGLD              Real gold, too thin to sell back.
  ✗ XAUm    Matrixdock Gold   Real gold, too thin to sell back.
  ✗ GLDx    Gold xStock       A share of a gold fund, not a gram of gold.
  …
  ✓ XAUt0   Tether Gold       The only one left standing.
```

Add `--json` for the full machine-readable result. Every number is fetched live; the only fixed
input is the policy file's facts about each issuer, each with a source link.

## What it does
1. **First screen:** *"Real gold, one paperclip at a time."*, the paperclip, **Fill it**, and a
   live row: gold per gram, how much of a paperclip $10 fills, and how many tokens were checked.
2. **Fill it:** about 8 seconds of "Which gold?": the dust count, then each real-looking token
   by name with the reason it was rejected, then the survivor. The full version plays once per
   browser; after that it says "Still Tether Gold." with the log one tap away. The sign button
   never waits on it.
3. **Buy:** the server builds an unsigned Jupiter transaction (USDC → the picked token) for your
   wallet; your wallet signs it. Aurly never holds funds or keys.
4. **Own it:** the paperclip fills to your grams, with what you paid (from this browser's record)
   and what it's worth now. **Sell back** returns it to USDC the same way.
5. **What you're actually buying:** issuer, mint with explorer link, gap to gold's price, and who
   can freeze the token.
6. **/proof:** the live log as a table, real mainnet transactions in plain sentences with their
   onchain status, and "Try to break it": live requests the server must refuse.
7. **Save for a goal:** pick a ring (about 4 g), a chain (about 10 g), a one-ounce coin, or any
   weight. The goal shows as a chain of paperclips, one per gram, with what's left in today's
   money and the weeks it takes at $10 a week. A **saving day** adds a weekly reminder to your own
   calendar; nothing is bought without you. At a quarter, half, three quarters and the whole goal,
   a **progress card** can be shared (grams only, never the wallet).
8. **Your currency:** prices in naira, cedis, shillings, rupees and 15 more, from CoinGecko's
   exchange rates, chosen from your browser's region. Buying stays in USDC.

## The pick
Deterministic, no LLM. Same inputs, same output. Code: `lib/pick/engine.ts`.

| Stage | Rule | Rejection line |
| --- | --- | --- |
| Candidates | Every CoinGecko coin with a Solana address and "gold" in its name or symbol, plus every product in `data/gold-policy.json` | — |
| Priced like gold | Unit price within **2%** of one troy ounce or one gram of gold | Counted: "N tokens called gold aren't priced like gold." |
| Issuer | A listed issuer behind it (CoinGecko RWA tickers with an Analyst key; the policy file otherwise) | "Priced like gold, but no issuer behind it." |
| Policy | One fixed weight of allocated gold, nothing attached | Fund share / programme lines |
| Depth | Jupiter liquidity **≥ $100K**; $10 in and straight back out each within **1%** of gold's price | "Real gold, too thin to sell back." |
| Choose | Most gold per dollar | — |

**The ranking is idle today.** Only Tether Gold passes every check, so "most gold per dollar"
decides nothing. The site and this README say so rather than claim the ranking made the pick.

**ORO GOLD is excluded by policy, not by price.** It is real, verified gold whose issuer also
runs optional yield programmes. Aurly buys the ounce with nothing attached; the log calls that a
choice.

**Mint and freeze authority never cause a rejection.** The real gold tokens keep both; the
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
  the user's public key; the user's wallet signs and sends it to mainnet. The server re-checks
  the quote against gold's price before building it and refuses (HTTP 409) if it costs too much.
- **Balances:** Solana RPC (`getParsedTokenAccountsByOwner`, both token programs) for gold held,
  USDC, and SOL for fees.
- **Proof:** `/proof` reads the status of each recorded transaction from RPC.

## Setup

Requires Node 20.9+.

```bash
cp .env.example .env.local
```

| Variable | Needed? | Purpose |
| --- | --- | --- |
| `COINGECKO_API_KEY` | Optional | Pro/Analyst key. Turns on the RWA tickers issuer check. |
| `COINGECKO_API_PLAN` | Optional | Set to `demo` if the key is a Demo key |
| `SOLANA_RPC_URL` | Recommended | Server-side mainnet RPC for balances and /proof. The public endpoint rate-limits. |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Recommended | RPC the wallet uses to send and confirm. Use a free-tier provider. |

```bash
npm run dev      # development
npm run build && npm start
```

### Routes
| Route | Purpose |
| --- | --- |
| `GET /api/pick` | Current pick, full log, gram price, drawer facts |
| `POST /api/swap` | Buy `{ wallet, direction: "buy", usd }` or sell `{ wallet, direction: "sell", mint, amount, decimals }` → unsigned transaction and figures |
| `GET /api/holdings?wallet=` | Gold tokens, USDC and SOL held |
| `GET /api/health` | Data sources in use and the pick cache's age; no outside calls |

Full request and response shapes: [docs/API.md](docs/API.md).

### Scripts
| Command | What it does |
| --- | --- |
| `npm run verify` | The live pick and rejection log (`--json` for machine output) |
| `npm run probe` | Status and latency of every data source; shows whether a CoinGecko key unlocks the RWA issuer check |
| `npm run proof:add -- <signature>` | Reads a confirmed swap from Solana and records it for /proof (`--note "…"`, `--dry-run`) |
| `npm run check` | Type check and tests |

## Safety
- **Non-custodial.** The server only builds unsigned transactions; the user's wallet signs.
- **The client chooses nothing that matters.** A buy always goes to the live pick's mint; sells
  are limited to allocated gold in the policy file; token decimals come from the server.
- **Jupiter is checked, not trusted.** The quote must match the requested mints and amount at
  0.5% slippage, and the transaction must be unsigned, paid for by the user's wallet, and need no
  other signature. Anything else is refused (HTTP 502).
- **Simulated before you see it.** Each transaction is run on mainnet first. It must take exactly
  the quoted USDC or gold, bring in at least the quoted minimum, touch no other token, spend at most
  0.01 SOL and leave every token account's owner, delegate and close authority as they were.
- **Cost guard.** A buy costing more than 1% over CoinGecko's gold price is refused; a poor sell
  price is never blocked but is stated.
- **Stale data.** If CoinGecko or Jupiter fail, pages show the last good pick (up to 15 minutes,
  marked as such). Trades need a pick under 2 minutes old.
- **Rate limits** per client on `/api/swap` (20/min) and `/api/holdings` (60/min), keyed on the
  address the host sets (`x-real-ip`), never on one the caller can write.
- **Proof can't overclaim.** `proof:add` records what the chain shows the signer's balances did,
  and refuses failed or non-USDC transactions.

## Layout
```
app/              / (paperclip), /proof, api/pick, api/swap, api/holdings
components/       Paperclip, Collapse, Shop, Drawer, WalletButton
lib/pick/         engine, policy, copy (shared by the site and scripts/pick.ts)
lib/coingecko.ts  CoinGecko and GeckoTerminal client
lib/jupiter.ts    quotes and swap transactions
lib/solana.ts     balances
lib/swap.ts       swap preparation and safety checks
lib/proof.ts      reads a confirmed swap's balance changes for /proof
lib/rate-limit.ts per-client limits
lib/client/       browser purchase record, signing and confirmation
data/             gold-policy.json, proof-transactions.json
scripts/          pick.ts (verify), probe.ts, proof-add.ts
tests/            vitest, including a real mainnet transaction fixture
```

## Docs
- [For judges](JUDGE.md)
- [Roadmap](docs/ROADMAP.md)
- [Pitch](docs/PITCH.md)
- [Plan](docs/PLAN.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API and front-end contract](docs/API.md)
- [Decisions](docs/DECISIONS.md)
- [Research](docs/RESEARCH.md)
- [Submission kit](docs/SUBMISSION.md)

Data by CoinGecko API. Not investment advice. Tokenized gold may not be offered where you live.
