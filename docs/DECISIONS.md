# Decisions

Newest last. Each entry: what was decided, and why. Change a decision by adding a new entry,
not by editing an old one.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-08 | Enter **Consumer Apps** | One project, one track. The pick is how the shop works, not a trading product. |
| 2026-12-08 | The unit is **a paperclip of gold** (about a gram), filled **$10 at a time** | A gram costs about $121, which breaks "ten dollars, not rent". The $121 and the $10 always appear in the same sentence. |
| 2026-12-08 | **Never reject a token for having mint or freeze authority** | Real gold and stock tokens all keep both; the fakes checked have neither. The memecoin-scanner rule would rank fakes above real gold. |
| 2026-12-08 | The authority fact goes in the drawer, not on the main screen | It alarms non-crypto users on the shop screen and reassures them in the drawer. |
| 2026-12-08 | **No LLM** in the pick | A choice that decides what someone's money buys must be the same every time and explainable line by line. |
| 2026-12-08 | All user-facing numbers are computed live | A hard-coded "47" or "8%" was the first thing the cross-check caught. |
| 2026-12-08 | **Exclude ORO GOLD by stated policy** (one ounce with nothing attached) | ORO is real, verified gold with optional yield programmes. Calling it fake or "not plain gold" overclaims. The log calls it a choice. |
| 2026-12-08 | "Most gold per dollar" is the tie-break, **and the README says it's idle** | With the policy, Tether Gold is the only survivor today. Claiming the ranking made the pick would be false. |
| 2026-12-08 | Collapse: about 8 seconds, grouped, never blocks the sign button; full version once per browser | A 30-second fall on every $10 loses the user it was written for. |
| 2026-12-08 | **Gold only** for the submission. S&P 500 and Apple come later | Unwrap, already in this hackathon, shows a Gold / Apple / S&P menu. One object is what nobody else has posted. |
| 2026-12-08 | **Gifts moved to after the hackathon** | Unwrap already gifts the same assets; a gift demo would read as a second Unwrap. |
| 2026-12-08 | Cost basis from the browser record only; no wallet PnL on screen | `/pnl` covers the wallet's whole history, which would give two "you paid" figures. |
| 2026-12-08 | Cut the second-paperclip rollover | A $10 buyer never reaches 100%. |
| 2026-12-08 | Repo and listing name **Aurly**; no brand on the first screen | Free on GitHub and CoinGecko at the time of checking. Paperclip, Touchstone, Gram, Sliver and Latch all collide. |
| 2026-12-09 | **Depth rule is all-in cost, not price impact**: $10 in and straight back out each within 1% of CoinGecko's gold price | Jupiter's price impact ignores pool fees and a premium the pool carries. Measuring against the reference catches both and says exactly what the user loses. |
| 2026-12-09 | **DGLD assessed: allocated gold, too thin** | Policy file lists it as one troy ounce of allocated gold (Gold Token SA, MKS PAMP). Jupiter liquidity was about $1K on 9 Dec, so it fails depth. Tether Gold stays the only survivor; the ranking stays idle. |
| 2026-12-09 | Holdings from Solana RPC, not `/onchain/wallets/{address}/balances` | Exact balances, both token programs, no key needed. |
| 2026-12-09 | Works without a key: public CoinGecko API + GeckoTerminal | Judges can run `npm run verify` with nothing set up. The Analyst key adds the RWA tickers issuer check. |
| 2026-12-09 | **Serve the last good pick when sources fail**: up to 15 min for display, 2 min for trades | A keyless deploy will hit CoinGecko rate limits during judging. Showing a slightly old, labelled price is better than an error; trading on one is not. |
| 2026-12-09 | **Check every Jupiter quote and transaction** before returning it | The server hands the user a transaction to sign. It must be exactly the trade asked for, paid by the user, with no other signer. |
| 2026-12-09 | Never block a sell on price; warn instead | The user must always be able to leave. |
| 2026-12-09 | /proof entries come from `npm run proof:add`, which reads the chain | Hand-typed amounts could overclaim. |
| 2026-12-09 | **Issuer check from CoinGecko's gold markets, mapped by coin id** | With the Analyst key, `/rwas/gold/tickers` returns exchange markets keyed by `coin_id` (no mints). Mapping ids through `/coins/list` gives the Solana mints of XAUt0, PAXG, XAUm, DGLD and VNXAU, which matches the policy file independently. |
| 2026-12-09 | Policy reasons are checked before the issuer check | ORO and the fund shares aren't in CoinGecko's gold markets; "not mapped to gold" would hide the true reason. |
| 2026-12-09 | **Front-end: KoboX-style layout, e2e-style colours** (Rita's choice) | Announcement strip, big tight hero with two-line buttons, word band, large rounded feature cards, a sideways row of tall cards, column footer; black and white with green mono labels and a blue-to-green bar. Gold appears only in the paperclip. No KoboX or e2e branding, images or copy is used. |
| 2026-12-09 | The header shows `[ a paperclip of gold ]`, not a logo | Keeps the earlier rule: no brand on the first screen. |
| 2026-12-09 | **Logo in the header; headline without a number** (Rita's call) | Supersedes "no brand on the first screen". A headline quoting the price reads as wrong the moment gold moves; "Real gold, one paperclip at a time." never does. Live figures move to a labelled stats row. |
| 2026-12-09 | Logo: a capital A bent from one paperclip wire, on a gold tile | Ties the name (aurum) to the unit (the paperclip); legible at 16 px as a favicon. |
| 2026-12-09 | Product voice: no `[ ]` or monospace labels except addresses | The site is a shop, not developer tooling. |
| 2026-12-09 | **Gold goals, set in grams** (a ring about 4 g, a chain about 10 g, a one-ounce coin, or 1–50 g) | The return reason is saving, not buying once. A goal in grams is what the saver actually wants; a dollar target drifts as the price moves. Each gram is one paperclip, so the goal is a chain of paperclips. |
| 2026-12-09 | Goal, saving day and currency live **only in the browser** | Keeps "no Aurly account". The gold is read from Solana, so progress is right on any device; only the goal needs setting again. |
| 2026-12-09 | Weekly reminder is a **calendar file**, not automatic buying | Jupiter's recurring orders allow $10 rounds, but the whole budget must first sit in a Jupiter-run vault, which breaks "from your wallet to your wallet", and the pick would not run before each round. Listed as later work. |
| 2026-12-09 | **Prices in the visitor's currency**, from CoinGecko's `/exchange_rates`; default from the browser's region | The person this is for thinks in naira, cedis or rupees. Buying stays in USDC; local figures are labelled as today's rate. |
| 2026-12-09 | **An example wallet (Ada in Lagos)** at `/?demo=1`, labelled as an example | Judges rarely fund a wallet with USDC and SOL. The example shows the owned state and a goal with live prices; `NEXT_PUBLIC_DEMO_WALLET` swaps in a real wallet, read-only. |
| 2026-12-09 | **A buy that names another token is refused (409)**, not silently replaced | Supersedes "any mint sent is ignored". A visible refusal is checkable: /proof sends it live. |
| 2026-12-09 | Progress cards share **grams only** | A shared link must never reveal a wallet or an amount of money. |
| 2026-12-09 | **"Try without a wallet"** in the header; a sample wallet with a **live sell quote** (`/api/quote/sell`) | After TillFX's one-click judge demo. The sell screen is real (a live Jupiter quote) but builds no transaction. `NEXT_PUBLIC_DEMO_WALLET` (Rita's wallet once it has bought through Aurly) makes the sample a real wallet; `?wallet=` views any wallet read-only. A real wallet gets a sample goal that fits what it holds. |
| 2026-12-10 | **Simulate every swap and compare balance changes with the quote** before returning it | Checking Jupiter's quote isn't checking its transaction. The simulation shows what signing would do: exact input, at least the minimum out, no other token taken, no owner, delegate or close-authority change. |
| 2026-12-10 | **Rate limit keyed on `x-real-ip`**, else the last `x-forwarded-for` hop | The first forwarded address is whatever the caller writes, so rotating it dodged the limit. |
| 2026-12-10 | **New gold is discovered, tested and held for review**, not silently dismissed | A token CoinGecko's gold markets list and that is priced like gold goes through the depth test and shows as "New gold". It isn't bought until its structure is reviewed: being priced like gold doesn't make a token gold. The FAQ and /proof now name the live pick instead of a fixed one. |
| 2026-12-10 | **Wallet balances from Solana RPC**, not CoinGecko | CoinGecko prices tokens; it doesn't report what a wallet holds. RPC is the source of truth for balances and for /proof. |
| 2026-12-10 | **Issuer check from `/rwas/gold/tickers`**, not `/rwas/issuers` | The tickers say which coins actually trade as gold, keyed by coin id, mapped to Solana addresses through `/coins/list`. Only `coin_id` is read and stale or anomalous tickers are skipped, so no other string in the response can become a mint. |
| 2026-12-10 | **First screen: one offer, one button, live figures beside it** | A saver decides on the first screen; the rejection log and proof sit below and on /proof for anyone who wants to check. |
| 2026-12-10 | **Cost guard on the worst accepted fill**, not only the quote | A quote within 1% with 0.5% slippage could still fill 1.5% over gold. The guard now uses the quote's minimum; the response reports `maxCost`. |
| 2026-12-10 | **Sell panel: a quarter, half or all, with a live quote, before signing** | Selling everything in one tap was too easy to do by mistake. The panel also picks between gold tokens when a wallet holds more than one, and shows the return in the visitor's currency. |
| 2026-12-10 | **After signing, report what the chain says** | A confirmation timeout isn't a failure: the status is checked, and if still unknown the screen says so with a link and "Check again". The ledger records grams read from the confirmed transaction. |
| 2026-12-10 | **Simulation watches every writable wallet account**, no cap | A transaction can only change accounts it marks writable, so those of the wallet's token accounts (lookup tables resolved) plus the trade's own are watched, in parallel batches of 17. |
| 2026-12-10 | **Shared rate limits through Upstash Redis when configured** | Per-instance memory limits are a brake, not a quota; with Redis every instance shares one count, falling back to memory if Redis doesn't answer. |
| 2026-12-10 | **Production CSP; wallet styles vendored without Google Fonts** | Everything the page runs or styles comes from Aurly. The wallet adapter's stylesheet imported a Google font, sending each visitor's IP to Google; Aurly already restyles the modal, so the import was dropped. |
| 2026-12-10 | **First render waits at most 1.5 s for the pick** | A cold pick can take seconds; the page is sent without it, the browser asks /api/pick, and the started computation fills the cache. /api/pick is cached 30 s at the CDN. |
| 2026-12-10 | **A separate app page (`/app`) behind "Launch app"**, replacing the buy button on the landing page (Rita's call) | The landing page explains and proves; the app only trades. One card with Buy and Sell tabs, a chosen amount ($1–$500) and a "you get" preview, with the wallet's gold beside it, reads as a professional product. |
