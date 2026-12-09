# Plan

Build window ends **15 Dec 2026, 23:59 UTC**. Track: **Consumer Apps**. Tick boxes as work lands.

## Day by day

### Day 1, Tue 9 Dec: data and the pick script
- [ ] Claim free Analyst access through the form linked from the Superteam Earn listing; put the
      key in `.env.local`.
- [ ] Confirm `/rwas/gold/tickers` and `/rwas/issuers/{id}` return Solana mints and issuers.
      Record the real response shapes in `docs/RESEARCH.md`.
- [ ] Confirm whether `/rwas/gold/market_chart` gives an underlying gold reference, or only the
      tokenized-market price.
- [x] `lib/pick/` module: candidates → priced like gold → issuer → policy → depth → choose.
- [x] `scripts/pick.ts`: prints the log (dust count, named rejections with reasons, survivor).
      Runs with `npm run verify`. **This is the judges' check.**
- [x] Commit `data/gold-policy.json` (unit and programme facts per issuer-backed token, each
      with a source link).

### Day 2, Wed 10 Dec: the app shell and the first screen
- [x] Next.js + TypeScript + plain CSS (no Tailwind) scaffold; server routes for CoinGecko calls.
- [x] Solana wallet adapter (Phantom).
- [x] First screen: one paperclip, the computed sentence ("A gram of gold is $X right now. Ten
      dollars fills a paperclip to Y%."), **Fill it**.

### Day 3, Thu 11 Dec: the swap
- [x] Jupiter quote and swap transaction (server builds it, the wallet signs it).
- [ ] Real mainnet buys of $1 to $10; save the signatures for `/proof`.
- [x] Fill meter computed from the quote; sell-back to USDC.

### Day 4, Fri 12 Dec: the collapse
- [x] About 8 seconds, grouped: one dust line with the live count, then one line for each named
      rejection, then the survivor.
- [x] The sign button never waits on the animation.
- [x] Full version once per browser; afterwards "Still Tether Gold", log one tap away. Replay
      the full version if the pick changes.

### Day 5, Sat 13 Dec: owned state, drawer and proof
- [x] Browser record of each purchase (amount, price paid, signature), keyed by wallet.
- [x] Holdings from Solana RPC (changed from the CoinGecko wallet endpoint). No wallet PnL on screen.
- [x] "What you're actually buying" drawer: issuer, mint with explorer link, gap to gold, the
      authority sentence, full log, CoinGecko attribution.
- [x] `/proof` page: every real transaction plus the live log.

### Day 6, Sun 14 Dec: README and video
- [x] README sections: setup, `env.example`, "For judges: check it in 5 minutes", "How CoinGecko
      API is used", "How Solana is used", the pick policy, "the ranking is idle today", the field.
- [ ] Demo video under 3 minutes, viewable by anyone with the link.

### Day 7, Mon 15 Dec: rehearse and submit
- [ ] Give the README alone to a fresh AI agent, twice; fix whatever it trips on.
- [x] Fresh-eyes attack review: try to make the pick buy the wrong token. (9 Dec: client mint ignored, sell decimals
      server-side, Jupiter quote and transaction checked, rate limits; see DECISIONS.)
- [ ] Post on X tagging @coingecko_api and @superteam.
- [ ] Submit on Superteam Earn, Consumer Apps track, **before 23:59 UTC**.

## Cut list, in order
1. "Worth now vs paid".
2. The replay logic (always show the short version).
3. In-app sell-back (link to Jupiter instead).

**Never cut:** the paperclip as the opening, the live log, the computed fill meter.

## Submission checklist (from the organisers' "Before you submit")
- [ ] Works end to end; a judge can run it from the README.
- [ ] CoinGecko API data is a core part of the product.
- [x] Uses Solana (wallet connection, transactions, onchain data).
- [ ] Public GitHub repo with setup steps, `.env.example` (no real keys), "How CoinGecko API is
      used", "How Solana is used".
- [ ] Demo video under 3 minutes, viewable by anyone with the link.
- [x] "Data by CoinGecko API" wherever the data appears.
- [ ] Post on X tagging @coingecko_api and @superteam.
- [ ] Submitted through the hackathon listing on Superteam Earn.

## After the hackathon
- Gifts by link (design in `docs/PITCH.md`).
- More objects: the S&P 500, then Apple, each with its own collapse.
