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
