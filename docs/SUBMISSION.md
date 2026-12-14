# Submission kit

Everything needed to submit Aurly to **Long Tail** (CoinGecko API × Superteam, Consumer Apps
track). Deadline: **15 Dec 2026, 23:59 UTC**.

- Live site: https://aurly.vercel.app
- Proof page: https://aurly.vercel.app/proof
- Code: https://github.com/Ritapossible/Aurly
- Video: https://x.com/RitaCryptoTips/status/2132356658223280565 (2:18)
- Superteam Earn form also asks for: team members' X handles (required) and optional feedback on
  building with CoinGecko API.

## Before you submit
1. On Vercel, set `COINGECKO_API_KEY` and `SOLANA_RPC_URL`, then redeploy. **Delete
   `NEXT_PUBLIC_SOLANA_RPC_URL`**: the browser now reaches the RPC through `/api/rpc`, and anything
   named `NEXT_PUBLIC_` is copied into page code. Because the old value (a Helius address with its
   key) was in page code, make a new Helius key, put it in `SOLANA_RPC_URL`, and delete the old one.
2. Open https://aurly.vercel.app/api/health and check that it shows `"coingeckoPlan": "pro"` and
   `"rpc": "custom"`. Done 14 Dec (pro, custom, Jupiter keyed).
3. ~~Real trades on /proof.~~ Done 14 Dec with $1 trades: a buy, two sells and a gift (README,
   "Onchain evidence"). No $10 buy is planned.
4. In Vercel, set `NEXT_PUBLIC_DEMO_WALLET` to the wallet you bought with, and redeploy. "Try
   without a wallet" then shows your real gold, read-only, instead of the illustrated example.
   That wallet is already public through /proof.
5. Check https://aurly.vercel.app/app?demo=1 (the example saver) and press "Run these against the
   live server" on /proof; both should work on the live site.
6. ~~Record the video and add the link above~~ Done: https://x.com/RitaCryptoTips/status/2132356658223280565
   and to the README.
7. Paste a link to the share image into https://www.opengraph.xyz to check the preview.
8. Run `curl https://aurly.vercel.app/api/actions/buy` and check that the card names the live
   pick. Open https://aurly.vercel.app/buy?amount=10 and check that it lands on /app with $10
   preselected.

## Superteam Earn submission

**Project name:** Aurly

**One line:** Own a real paperclip of gold on Solana, a few dollars at a time.

**Description:**

> Dozens of Solana tokens are called gold. Most aren't priced like gold, some have no issuer
> behind them, some are shares of a fund, and some are too thin to sell back. A normal person
> can't tell which one is real.
>
> Aurly answers that before every purchase. It takes every Solana token called gold from
> CoinGecko, checks its price against gold's, its issuer against CoinGecko's gold markets, its
> structure against a sourced policy file, and its depth with a $10 round trip quoted
> by Jupiter. It shows every rejection in plain words, then buys the survivor with USDC, from $1, a few
> dollars at a time. A paperclip weighs about a gram, so the paperclip on screen fills as you buy.
>
> People don't want to buy gold once; they want to save. So Aurly saves toward something real:
> a ring (about 4 g), a chain, a one-ounce coin. The goal shows as a chain of paperclips, priced
> in your own currency, with a weekly saving day in your calendar and a progress card to share
> at each milestone. A jeweller's savings plan holds your money for a year; with Aurly you own
> the gold from the first week and can sell it any day.
>
> Aurly never holds funds or keys: the server builds an unsigned Jupiter transaction, checks it,
> test-runs it on Solana to confirm it moves exactly what was quoted, and your own wallet signs it. You can sell back to USDC at any time.
>
> The pick is deterministic, with no AI in it. `npm run verify` prints the same log in a terminal
> with no wallet and no key, and /proof shows it live next to real $1 mainnet trades made through
> Aurly (a buy, a partial sell, a sell of the rest, a gift). No wallet? /proof#test-run runs the
> real buy path on mainnet for a public wallet and simulates it: nothing is signed or sent. Agents
> can call the same test at /api/test-run.

**How it uses CoinGecko API:**

> CoinGecko is the source of every price and every candidate.
> `/coins/list?include_platform=true` finds every token called gold with a Solana address.
> `/rwas/markets?ids=gold` gives the gold reference price. `/rwas/gold/tickers` (Analyst plan)
> shows which tokens have real gold markets behind them. `/onchain/networks/solana/tokens/multi`
> gives each candidate's onchain price and pool reserves, and `/onchain/.../tokens/{address}/info`
> gives holders and mint and freeze authority for the "What you're buying" panel. `/exchange_rates`
> prices everything in the visitor's own currency (naira, cedis, shillings, rupees and more).

**How it uses Solana:**

> Wallet Standard wallets (Phantom, Solflare, Backpack). Jupiter quotes and builds the swap;
> the server checks that the transaction is unsigned, paid by the user and costs no more than 1%
> over gold's price, then simulates it on mainnet and refuses it unless the balance changes match
> the quote exactly. Only then does the user's wallet sign it. Balances come from Solana RPC.
> The same buy is a standard Solana Action endpoint at /api/actions/buy, going through the same
> checks and simulation. The weekly saving-day reminder links to Aurly's own buy page with $10
> preselected, so saving is one tap from the calendar, still signed in the user's wallet.

**Links:** live site, proof page, GitHub, judge guide (https://github.com/Ritapossible/Aurly/blob/main/JUDGE.md), roadmap (https://github.com/Ritapossible/Aurly/blob/main/docs/ROADMAP.md), video (https://x.com/RitaCryptoTips/status/2132356658223280565).

## Post on X

> Dozens of Solana tokens are called "gold". Which one is real?
>
> I built Aurly: it checks every one with @coingecko_api data (price, issuer, structure, depth),
> shows why each was rejected, then lets you buy the real one, from $1.
>
> A paperclip weighs a gram. Fill yours 📎
>
> https://aurly.vercel.app
>
> No wallet? Run a test buy on mainnet: https://aurly.vercel.app/proof#test-run
>
> Built for Long Tail by @coingecko_api × @SuperteamEarn #Solana

Attach the share image (https://aurly.vercel.app/opengraph-image) or a short screen recording of
the "Which gold?" sequence. Reply to your own post with the GitHub link.

## Demo video, about 3 minutes

The video leads with the check, because the check is the product: CoinGecko data deciding, in the
open, which gold is real. Goals come late, as the reason to come back. Say the candidate count the
screen shows on the day (about fifty).

Record at 1280×800 or larger, browser zoom 110%, wallet funded with about $1.50 of USDC and
0.01 SOL. Buy $1 in the video (Aurly's minimum); $10 only appears as the default amount. Do one rehearsal first so the "Which gold?" sequence plays in full on the real take (it
plays in full once per browser; use a fresh profile or private window).

| Time | On screen | Say |
| --- | --- | --- |
| 0:00–0:12 | "Which gold?" section, the candidate list | "About fifty Solana tokens call themselves gold. Most of them aren't. Which one would you buy?" |
| 0:12–0:45 | Connect wallet, press **Fill it**; the sequence plays | "Aurly answers that before every purchase, with CoinGecko data. Most aren't even priced like gold. This one is real but too thin to sell back. This one is a share of a fund. This one is gold with a yield programme attached, and we chose not to buy that. One is left: Tether Gold." |
| 0:45–1:00 | "Next in line" bars | "And it's checked again before every purchase. If Tether Gold failed tomorrow, the next one would have to pass the same tests, and these bars show how far each is from passing." |
| 1:00–1:20 | Set $1, wallet approval, confirmation, paperclip fills | "Aurly never holds my money. The server builds the swap through Jupiter, test-runs it on Solana to make sure it takes exactly the dollar I chose and gives back the gold it quoted, and only then does my wallet sign. A paperclip weighs about a gram, and mine just started filling." |
| 1:20–1:50 | /proof: the trade log, then **Run these against the live server** | "Everything is checkable. Here's every trade made through Aurly, on Solana. And here's the live server refusing what it must: a look-alike gold token, selling something that isn't gold, a five-thousand-dollar buy." |
| 1:50–2:05 | Terminal: `npm run verify` | "The pick isn't AI. Same rules every time, and anyone can run them with no wallet and no key." |
| 2:05–2:30 | Home: "Save for a goal", pick the ring, the chain, prices in naira, Add to calendar | "Why come back? Because people save toward something. A ring is about four grams: four paperclips, priced in naira. Every Friday the calendar reminds you, and you own the gold from the first week, not after a jeweller's year-long plan." |
| 2:30–2:40 | Press **Sell**, sign | "And it's yours to sell back to USDC any day." |
| 2:40–2:52 | Home page, "How to get USDC" link | "Today you need USDC and a little SOL to start. Making that first step easier is next." |
| 2:52–3:00 | Header: **Try without a wallet** | "Judges: press Try without a wallet to see all of it with no wallet at all. Aurly. Know which gold is real, then own it." |

Keep the cursor still while talking, and cut any wait for the wallet popup in editing.
