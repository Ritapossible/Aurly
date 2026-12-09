# Submission kit

Everything needed to submit Aurly to **Long Tail** (CoinGecko API × Superteam, Consumer Apps
track). Deadline: **15 Dec 2026, 23:59 UTC**.

- Live site: https://aurly.vercel.app
- Proof page: https://aurly.vercel.app/proof
- Code: https://github.com/Ritapossible/Aurly
- Video: _add the link once recorded_

## Before you submit
1. On Vercel, set `COINGECKO_API_KEY`, `SOLANA_RPC_URL` and `NEXT_PUBLIC_SOLANA_RPC_URL`, then
   redeploy.
2. Open https://aurly.vercel.app/api/health and check that it shows `"plan": "pro"` and
   `"rpc": "custom"`.
3. Make two or three real $10 buys (and one sell) on the live site. For each, run
   `npm run proof:add -- <signature>`, commit and push. They will then appear on /proof.
4. Record the video (script below), upload it (YouTube unlisted or Loom), and add the link above
   and to the README.
5. Paste a link to the share image into https://www.opengraph.xyz to check the preview.

## Superteam Earn submission

**Project name:** Aurly

**One line:** Own a real paperclip of gold on Solana, ten dollars at a time.

**Description:**

> Dozens of Solana tokens are called gold. Most aren't priced like gold, some have no issuer
> behind them, some are shares of a fund, and some are too thin to sell back. A normal person
> can't tell which one is real.
>
> Aurly answers that before every purchase. It takes every Solana token called gold from
> CoinGecko, checks its price against gold's, its issuer against CoinGecko's gold markets, its
> structure against a sourced policy file, and its depth with a real $10 round trip through
> Jupiter. It shows every rejection in plain words, then buys the survivor with USDC, $10 at a
> time. A paperclip weighs about a gram, so the paperclip on screen fills as you buy.
>
> Aurly never holds funds or keys: the server builds an unsigned Jupiter transaction, checks it,
> and your own wallet signs it. You can sell back to USDC at any time.
>
> The pick is deterministic, with no AI in it. `npm run verify` prints the same log in a terminal
> with no wallet and no key, and /proof shows it live next to real mainnet trades.

**How it uses CoinGecko API:**

> CoinGecko is the source of every price and every candidate.
> `/coins/list?include_platform=true` finds every token called gold with a Solana address.
> `/rwas/markets?ids=gold` gives the gold reference price. `/rwas/gold/tickers` (Analyst plan)
> shows which tokens have real gold markets behind them. `/onchain/networks/solana/tokens/multi`
> gives each candidate's onchain price and pool reserves, and `/onchain/.../tokens/{address}/info`
> gives holders and mint and freeze authority for the "What you're buying" panel.

**How it uses Solana:**

> Wallet Standard wallets (Phantom, Solflare, Backpack). Jupiter quotes and builds the swap;
> the server checks that the transaction is unsigned, paid by the user and costs no more than 1%
> over gold's price, and the user's wallet signs it on mainnet. Balances come from Solana RPC.

**Links:** live site, proof page, GitHub, video (above).

## Post on X

> Dozens of Solana tokens are called "gold". Which one is real?
>
> I built Aurly: it checks every one with @coingecko_api data (price, issuer, structure, depth),
> shows why each was rejected, then lets you buy the real one $10 at a time.
>
> A paperclip weighs a gram. Fill yours 📎
>
> https://aurly.vercel.app
>
> Built for Long Tail by @coingecko_api × @SuperteamEarn #Solana

Attach the share image (https://aurly.vercel.app/opengraph-image) or a short screen recording of
the "Which gold?" sequence. Reply to your own post with the GitHub link.

## Demo video, about 3 minutes

Record at 1280×800 or larger, browser zoom 110%, wallet funded with about $25 of USDC and a little
SOL. Do one rehearsal first so the "Which gold?" sequence plays in full on the real take (it
plays in full once per browser; use a fresh profile or private window).

| Time | On screen | Say |
| --- | --- | --- |
| 0:00–0:15 | Home page, paperclip empty | "This is Aurly. A paperclip weighs about a gram. Aurly lets you own one in real gold on Solana, ten dollars at a time." |
| 0:15–0:35 | Scroll slowly to "Which gold?" | "The hard part isn't the buying. Dozens of Solana tokens are called gold, and most of them aren't." |
| 0:35–1:05 | Connect wallet, press **Fill it**; the sequence plays | "Before every purchase Aurly checks every one of them with CoinGecko data. Most aren't even priced like gold. This one is real but too thin to sell back. This one is a share of a fund. This one is real gold with a yield programme attached, and we chose not to buy that. One is left: Tether Gold." |
| 1:05–1:30 | Wallet approval, confirmation, paperclip fills | "Aurly never holds my money. The server builds the swap through Jupiter, checks it costs no more than one percent over gold's price, and my wallet signs it. And the paperclip fills." |
| 1:30–1:50 | Open "Show the facts" | "Here's exactly what I bought: the issuer, the mint, how far it is from gold's price, and who can freeze it, all from CoinGecko's onchain data." |
| 1:50–2:10 | Press **Sell**, sign | "And I can sell it back to USDC whenever I want, the same way." |
| 2:10–2:35 | /proof page | "Everything is checkable. The proof page shows the live log and every real trade made through Aurly, with its status on Solana." |
| 2:35–2:55 | Terminal: `npm run verify` | "And the pick isn't AI. It's the same rules every time. Anyone can run this command with no wallet and no key and get the same answer." |
| 2:55–3:00 | Back to the home page | "Aurly. Real gold, one paperclip at a time." |

Keep the cursor still while talking, and cut any wait for the wallet popup in editing.
