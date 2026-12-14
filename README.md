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

<p align="center"><b>Know which gold is real, then own it, a few dollars at a time.</b></p>

About fifty Solana tokens are called gold. Most aren't priced like gold, some are shares of a
fund, and some are real gold too thin to sell back. **Aurly checks every one with CoinGecko data
before every purchase, shows why each was rejected, and lets you buy the survivor with USDC.** A
paperclip weighs about a gram, so the paperclip on screen fills as you save, toward a goal you
choose: a ring, a chain, a coin.

Today the survivor is Tether Gold (XAUt0). In Tether's words, each token is "one fine troy ounce of
gold on a gold bar that meets the LBMA's Good Delivery standard"
([Tether Gold FAQ](https://gold.tether.to/faq)): the London Bullion Market Association's rule for what counts as a
bar in the wholesale gold market.

Aurly was built from scratch during the hackathon, from 8 December 2026.

Aurly holds nothing: the server builds an unsigned transaction, checks it, test-runs it on Solana,
and your own wallet signs it.

Built for **Long Tail**, a Solana hackathon by CoinGecko API × Superteam (Consumer Apps track).

| | |
| --- | --- |
| **Website** | [aurly.vercel.app](https://aurly.vercel.app) · [Try without a wallet](https://aurly.vercel.app/app?demo=1) |
| **Demo video** | [Watch on X](https://x.com/RitaCryptoTips/status/2132356658223280565) (2:18) |
| **Proof** | [aurly.vercel.app/proof](https://aurly.vercel.app/proof): every trade on Solana, and live refusals |
| **For judges** | [JUDGE.md](JUDGE.md): four claims, each proved by a link, plus Aurly's limits |
| **Roadmap** | [docs/ROADMAP.md](docs/ROADMAP.md) |
| **Public API** | [`/api/pick`](https://aurly.vercel.app/api/pick): the pick and every rejection, readable from any site |
| **Built** | From scratch during the hackathon: first commit 8 Dec 2026 |
| **Licence** | [MIT](LICENSE) |

## Screenshots

| | |
| --- | --- |
| ![Aurly home: "Real gold, one paperclip at a time." with gold's live price from CoinGecko](docs/screenshots/1-home.png) | ![Which gold? 45 Solana tokens call themselves gold, one passes, with the rule each one failed](docs/screenshots/2-which-gold.png) |
| **Home.** Gold's live price from CoinGecko in the top bar; a paperclip is about a gram. | **Which gold?** Every Solana token called gold, the rule each one failed, and the one that passed. |
| ![Try a buy without a wallet: a $10 test gift run on mainnet, with the pick, quote, price guard, transaction checks and simulation all passing, and nothing signed or sent](docs/screenshots/3-test-run.png) | ![/proof: four real mainnet trades, a buy, two sells and a gift, each confirmed on Solana](docs/screenshots/4-proof-trades.png) |
| **Test run, no wallet.** The real buy path on mainnet for a public wallet: pick, quote, price guard, checks, simulation. Nothing signed or sent. | **Proof.** Real mainnet trades with their live status; see [Onchain evidence](#onchain-evidence). |

## Contents

- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [For judges: check it in 3 minutes](#for-judges-check-it-in-3-minutes)
- [What it does](#what-it-does)
- [The pick](#the-pick)
- [How CoinGecko API is used](#how-coingecko-api-is-used)
- [How Solana is used](#how-solana-is-used)
- [Onchain evidence](#onchain-evidence)
- [Safety](#safety)
- [How Aurly makes money](#how-aurly-makes-money)
- [Setup](#setup)
- [Docs](#docs)

## How it works

```mermaid
flowchart LR
    U(["You"]) -->|"1. choose an amount"| A
    CG[("CoinGecko API")] -->|"2. every token called gold,<br/>gold's price, pools"| A
    subgraph A["Aurly server: no money, no keys"]
        PK["The check<br/>picks the real gold"] --> SW["The swap<br/>price guard and checks"]
    end
    SW <-->|"3. quote and transaction"| J[("Jupiter")]
    SW -->|"4. simulate on mainnet"| S[("Solana")]
    SW -->|"5. unsigned transaction"| WL["Your wallet<br/>Phantom, Solflare, Backpack"]
    WL -->|"6. you sign and send"| S
    S -->|"7. gold in your wallet"| U
```

No wallet? `/proof#test-run` runs steps 1 to 4 for a public wallet and stops before anything is signed.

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
    U->>A: Buy gold ($1 to $500)
    A->>A: Run the check (pick under 2 minutes old)
    A->>J: Quote and build the swap, USDC to the pick
    A->>A: Check the quote: right tokens, amount, 0.5% slippage, worst fill at most 1% over gold
    A->>S: Simulate the unsigned transaction
    S-->>A: Balance changes
    A->>A: Exactly that USDC out, at least the quoted gold in, nothing else touched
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
    D --> B["Buy a few dollars<br/>the check runs again"]
    B --> F["Chain of paperclips fills<br/>priced in your currency"]
    F --> M["Milestone card to share<br/>grams only, never the wallet"]
    M --> D
```

## For judges: check it in 3 minutes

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
`https://aurly.vercel.app/app?wallet=<address>`.

**The buy as a Solana Action.** `/api/actions/buy` is a standard
[Solana Action](https://solana.com/docs/advanced/actions) endpoint, and `/actions.json` maps the
site's `/buy` path to it. GET returns the card: the live pick and gold's gram price with $5, $10, $25
and a custom amount. POST `{ account }` runs the same server path as the app (live pick, quote
checks, mainnet simulation) and returns an unsigned transaction for the wallet to sign.
`curl https://aurly.vercel.app/api/actions/buy` shows the raw card. In a browser,
[aurly.vercel.app/buy?amount=10](https://aurly.vercel.app/buy?amount=10) opens `/app` with $10
preselected; the weekly calendar reminder links there, so the saving day is one tap.

**Try a buy without a wallet.** On [/proof](https://aurly.vercel.app/proof#test-run), pick an
amount and press **Run a test buy**: the live pick, Jupiter quote, price guard, transaction checks
and a mainnet simulation run for a large public wallet that holds USDC, and each result is shown.
Nobody signs and nothing is sent. Agents get the same as JSON from
`GET /api/test-run?usd=10` (add `&gift=1` for a gift); see [docs/API.md](docs/API.md).

**Try to break it.** Press **Run these against the live server** on
[/proof](https://aurly.vercel.app/proof) to watch the server refuse a look-alike token, a non-gold
sell and an oversized buy.

`npm run verify` runs the same code as the website. A run on 11 Dec 2026 with the Analyst key
(abridged: the issuer and mint line under each token is left out):

```
Gold reference: $3,708 per troy ounce, $119 per gram
Candidates: 47 Solana tokens called gold or listed in the policy file
  · 36 tokens called gold aren't priced like gold.
  ✗ GOLD    ORO GOLD
      One ounce of allocated gold, and the issuer also runs optional staking and leasing for yield. We buy the ounce with nothing attached. This was a choice, not a price.
  ✗ DGLD    DGLD
      Real gold, too thin to sell back.
  ✗ XAUm    Matrixdock Gold
      Real gold, but no Jupiter liquidity found to sell back.
  ✗ GLDx    Gold xStock
      A share of a gold fund, not a gram of gold.
  …
  ✓ XAUt0   Tether Gold (Tether (TG Commodities))
      $10 buys 0.0839 g; cost to buy 0%, cost to sell straight back 0.083%; liquidity $288,683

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
| 5 | **Send it to someone** | Tick *Send it to someone else*, paste their wallet address, and the gold goes straight to them with the same checks. Their account is opened if they've never held it (about 0.002 SOL), and you get a link that shows them their gold |
| 6 | **Own it** | The paperclip fills to your grams, with what you paid and what it's worth now. **Sell back** returns it to USDC |
| 7 | **What you're buying** | Issuer, mint with explorer link, gap to gold's price, and who can freeze the token |
| 8 | **Save for a goal** | A ring (about 4 g), a chain (about 10 g), a one-ounce coin or any weight, shown as a chain of paperclips with what's left in today's money and the weeks it takes at $10 a week |
| 9 | **Saving day** | A weekly reminder in your own calendar (`.ics`); nothing is bought without you |
| 10 | **Progress cards** | At a quarter, half, three quarters and the whole goal: a card to share, grams only |
| 11 | **Your currency** | Prices in naira, cedis, shillings, rupees and 15 more from CoinGecko's exchange rates, chosen from your browser's region. Buying stays in USDC |
| 12 | **/proof** | The live log as a table, real mainnet trades in plain sentences with their status, and "Try to break it" |
| 13 | **Install** | Add to Home Screen from the browser; shared links show a preview card on X, Telegram and Discord |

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
- **Gifts:** Jupiter's `destinationTokenAccount` sends the gold to the recipient's associated token
  account; if it doesn't exist, a create-if-missing instruction paid by the buyer is added, and the
  simulation checks the gold lands in an account the recipient owns.
- **Balances:** Solana RPC (`getParsedTokenAccountsByOwner`, both token programs) for gold held,
  USDC, and SOL for fees.
- **Proof:** `/proof` reads the status of each recorded transaction from RPC.
- **The wallet's RPC:** the browser sends and confirms through `/api/rpc`, a relay that passes only
  the methods a wallet needs (send, simulate, status, blockhash) to the server's own RPC.

## Onchain evidence

Real Solana mainnet trades made through the live server on 14 Dec 2026, from a new wallet funded
with 1.5 USDC and 0.012 SOL. They are $1 trades (Aurly's minimum), sent through the same path as
any amount from $1 to $500; no $10 trade has been made. Where this README says $10, it means the
default amount or the depth check's quote, not a trade. Each was built by `/api/swap`, test-run on Solana by the server,
signed by the wallet and confirmed. All four are listed with their live status on
[/proof](https://aurly.vercel.app/proof), recorded with `npm run proof:add` from what the chain
shows.

| # | Time (UTC) | Order | What the chain shows | Transaction |
| --- | --- | --- | --- | --- |
| 1 | 00:24 | Buy $1 | 1.000000 USDC out, 0.000268 XAUt0 in (0.0083 g); 0.30% over gold's price, worst allowed fill 0.67% (limit 1%) | [4bVTXgcG…Dm3RDCuT](https://solscan.io/tx/4bVTXgcGj2SepLAytRNPGrFX9kdcA5U7WGBV6WpsfeJJ4gZYPXnWPZBD27gVVTBi68UG2mzLCpYNxtreDm3RDCuT) |
| 2 | 00:24 | Sell half | 0.000134 XAUt0 out (0.0042 g), 0.498427 USDC in; the preview a moment before quoted 0.498414 | [26mFJke7…6LgJTHP9](https://solscan.io/tx/26mFJke76d7kPqm44rWKY43n9YPy2o7hjuQGDu7ZX4nFGeV9FU7DXpQbmY1R2CShVkRkow9CcS5YJfLz6LgJTHP9) |
| 3 | 00:28 | Sell the rest | 0.000134 XAUt0 out, 0.498117 USDC in | [GnTmd3wB…PrTZkgUr](https://solscan.io/tx/GnTmd3wBaseeUYcy1t3DH7N7wmTCFhsZPRwD4ooicA47DBBxSepCKtbd9RtgSo2XgmVoHPoWXyzF9kwPrTZkgUr) |
| 4 | 00:28 | Gift $1 | 1.000000 USDC out of the buyer; 0.000268 XAUt0 (0.0083 g) into a second wallet, whose gold account the buyer opened in the same transaction | [4B8vn2qr…gYAbpnQe](https://solscan.io/tx/4B8vn2qrNW69nmmbT6zj3Tc2kYKZ4kU7ouoLr1KEoDQAbGJDXVvNwx8yULNUJcWNzqBrf6bkBG4uPUbmgYAbpnQe) |

- Buyer: [`5Zs2dwrX3jmf9VTqiDJDbfgmjsCfntV3TwRkAFRMzeB9`](https://solscan.io/account/5Zs2dwrX3jmf9VTqiDJDbfgmjsCfntV3TwRkAFRMzeB9).
  Gift recipient: [`DaqVtY7fVd8QjMH3MhkbcSbEtt4UTRqSUELSk4SA4yTo`](https://solscan.io/account/DaqVtY7fVd8QjMH3MhkbcSbEtt4UTRqSUELSk4SA4yTo),
  which still holds the gift.
- Gold token: Tether Gold, mint `AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P` (1 token = 1 troy
  ounce). Gold's price that night, from CoinGecko: about $119.6 per gram.
- `/api/holdings` matched the chain after every step: 0.0083 g, then 0.0042 g, then none, and
  0.0083 g in the recipient's wallet after the gift.
- Network fees for all four came to under 0.0001 SOL. The rest of the SOL spent is the refundable
  deposit for the two new gold accounts.

The same wallet was used to check that the live server refuses what it must. Each request got
the answer shown and no transaction:

| Request | Answer |
| --- | --- |
| Buy $1 with no SOL in the wallet | "This wallet needs a little SOL for the network fee." |
| Buy $0.50 | "Buy between $1 and $500." |
| Buy with USDC named as the token | "Aurly only buys the token that passes every check: Tether Gold." |
| Gift to the buyer's own wallet | "That's your own wallet. Turn off the gift to buy for yourself." |
| Sell more gold than the wallet holds | "This wallet doesn't hold that much gold." |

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
| **No key in page code** | The browser's RPC goes through `/api/rpc` (240/min per client, a short list of methods), so the server's keyed RPC address stays on the server, like the CoinGecko key |
| **Proof can't overclaim** | `proof:add` records what the chain shows the signer's balances did (for a gift, the signer's USDC and the one other wallet that received the gold), and refuses failed or non-USDC transactions |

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
| `SOLANA_RPC_URL` | Recommended | Server-side mainnet RPC for balances, simulation and /proof. The browser reaches it only through Aurly's `/api/rpc` relay, so a keyed address never ships in page code. The public endpoint rate-limits |
| `NEXT_PUBLIC_DEMO_WALLET` | Optional | A real wallet shown read-only by "Try without a wallet" |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional | Share rate limits across all server instances |
| `JUPITER_API_KEY` | Recommended | A free key from portal.jup.ag: higher rate limits than the keyless endpoint. `/api/health` shows `"jupiter": "keyed"` |

Routes, scripts and the project layout: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#routes).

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
