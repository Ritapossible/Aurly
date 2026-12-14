# Aurly: a paperclip of gold

> Target: **Long Tail**, a Solana hackathon by CoinGecko API × Superteam. Build window
> 1–15 Dec 2026; submissions close **15 Dec 2026, 23:59 UTC**. Entry track:
> **Consumer Apps**, one project in one track.
>
> Pitch version 5, 2026-12-08: **the build version.** Live checks were made against the public
> CoinGecko API, the GeckoTerminal API (CoinGecko's onchain data), Jupiter's quote and token
> APIs and Solana mint accounts, by Claude and by Grok as a cross-check. **Every price,
> percentage and count shown to users is computed live; none is written into the page.**
> Figures below are examples from those checks and will have moved. Anything marked
> **unverified** has not been checked.

## Name
**Aurly**, from *aurum*, Latin for gold (chemical symbol Au). The repo and the Superteam listing
use it. The logo is a capital A bent from one paperclip wire, dark on a gold tile. The headline is
**"Real gold, one paperclip at a time."**; the live gram price and fill percentage sit just below it.

Checked on 2026-12-08: no CoinGecko token uses it, and the only GitHub repositories with the
name are empty. Not checked: X, or trademarks.

Names ruled out:
- **Paperclip**: [paperclipai/paperclip](https://github.com/paperclipai/paperclip) is a well-known
  AI-agent app (about 120K GitHub stars), and CoinGecko lists a "Paperclip AI" token on Solana.
- **Touchstone**: Touchstone Intel (touchstoneintel.com) labels Solana token rugs, and
  touchstone.gold already uses the "tells gold from brass" line.
- **Gram**: the name of Telegram's abandoned 2019 token (the chain became TON).
- **Sliver**: a well-known red-team attack framework (BishopFox/sliver, about 12.5K stars).
- **Latch**: CoinGecko lists "Latch Staked USDT".
- **Gilt, Glint, Gild, Auro**: already tokens or tokenized stocks on CoinGecko.

## What changed in version 5
- **ORO's GOLD is excluded by stated policy, not called fake or "not plain gold".** It is
  one ounce of allocated gold whose issuer also runs a yield programme. The policy is
  to buy the ounce with nothing attached.
- **The ranking rule is idle, and the README says so.** With that policy, Tether Gold is the
  only survivor today. "Most gold per dollar" no longer claims to make the pick.
- **Matrixdock's XAUm is added to the log**, so the list isn't only tokens someone already
  named.
- **The collapse takes about 8 seconds, grouped, and never blocks the button.** The full version
  plays once per browser. After that: "Still Tether Gold."
- **Cut as decorative:** the second-paperclip rollover, and wallet PnL next to the browser's
  record of what you paid (two "you paid" numbers).

## Pitch
Someone paid in USDC can own a real paperclip of gold on Solana, a few dollars at a time, because
CoinGecko data picks the one genuine gold token out of the dozens that use the name.

## Demo moment
**0–10 seconds: the object.** An empty screen and one paperclip:
*"A gram of gold is $121 right now. Ten dollars fills a paperclip to 8%."* Both figures come
from the live quote. The **Fill it** button is on screen.

**10–20 seconds: "Which gold?"** Tap **Fill it**. Phantom's prompt is being prepared, and the
sign button never waits on the animation. Beside it, about 8 seconds, grouped:
- One line for the dust: *"32 tokens called gold aren't priced like gold."* (Computed live;
  32 is Grok's example count.)
- Then the ones that look real, one line each:
  - **ORO GOLD**: *"One ounce of allocated gold, and the issuer also runs a yield programme.
    We buy the ounce with nothing attached. This was a choice, not a price."*
  - **GLDx**: *"A share of a gold fund, not a gram of gold."*
  - **VNX Gold**: *"Real gold, too thin to sell back."*
  - **PAXG**: *"Real gold, too thin to sell back."*
  - **XAUm (Matrixdock)**: *"Real gold, too thin to sell back."*
  - **GLDon (Ondo)**: *"A share of a gold fund, and too thin."*
- Left standing: **Tether Gold**.

**20–40 seconds: yours.** Sign once. The paperclip fills:
*"You own 8% of a paperclip of gold. Worth $10.04. You paid $10.00."* Then **Sell back to
USDC**, one tap, to show the loop closes.

**On later visits** the full fall doesn't replay. One line: *"Still Tether Gold."*, with the
full log one tap away. If the pick ever changes, the full fall plays again.

## Who it's for
A freelancer or remote worker who already gets paid in USDC on Solana. They want some savings in
something their family recognises as real. They won't open a brokerage account and won't use
Dexscreener, where a search for gold returns dozens of look-alikes. They spend small amounts on
purpose: ten dollars, not rent.

This is the same person as 10kobo's user, who won NEAR's Real World track: someone who earns in
stablecoins and is poorly served by both banks and crypto apps.

## What they see
**Before buying:** one paperclip, one computed sentence, one button. No tickers, charts, scores,
menus or freeze warnings.

**After buying:** *"You own 8% of a paperclip of gold. Worth $10.04. You paid $10.00."* Two
buttons: **Add $10** and **Sell back to USDC**.

**The fill meter.** $121 of XAUt0 is about 1.003 g (both checks agree). That breaks "ten
dollars, not rent", so the paperclip is the goal and $10 is the step. The $121 and the $10
always appear in the same sentence.

## How the pick works
No LLM. The same inputs give the same pick, and every step is in the log.

1. **Candidates.** Every Solana token that claims to be gold: CoinGecko's coin list (Solana
   platform addresses) plus `/rwas/gold/tickers` (Analyst plan; **unverified**, 401 on the
   free tier).
2. **Priced like gold.** Price per ounce within 2% of CoinGecko's reference
   (`/rwas/markets` → `tokenized_market_data.current_price`). Everything else is counted in
   one line, not listed.
3. **What it is.** It must map to the CoinGecko RWA `gold` through an issuer in
   `/rwas/issuers/{id}`, and **one token must be a fixed weight of allocated gold with no
   programme attached.** This is a stated policy:
   - Fund shares (GLDx, GLDon) are out: a share of a fund, not a weight of gold.
   - **ORO's `GOLD` (`GoLDppdj…`) is out by choice.** It is real: Jupiter lists it as
     verified, tagged `rwa` and `commodities`, at about $3,772, with about $331K of liquidity
     and 12,432 holders (*checked*). ORO's own documentation describes one ounce of
     allocated, redeemable gold, with optional staking and leasing for yield (as reported by
     Grok; ORO's site mentions yield and leasing). The log says exactly that, and calls it a
     choice.
4. **Deep enough to sell back.** A live Jupiter quote for *this* purchase must show price impact
   under 0.5%, and the token must have enough liquidity to sell back at that size. VNX Gold
   (about $42K on Jupiter), XAUm (about $44K, *checked*), PAXG (about $886) and GLDon fail here.
5. **If more than one survives, take the one that gives the most gold per dollar** by the live
   quote. **Today only Tether Gold survives, so this rule doesn't run.** The README says so:
   the rule is there for the day a second plain ounce is liquid enough.
6. **Swap.** One USDC → XAUt0 swap through Jupiter, signed in the user's own wallet.
   Sell-back is a swap to USDC.
7. **What you paid.** Each purchase is recorded in the browser: amount, price and transaction
   signature. CoinGecko's `/onchain/wallets/{address}/balances` gives the current amount held.
   Wallet PnL isn't shown, because it covers the wallet's whole history and would give a
   second "you paid" figure.

## The authority finding
Real-world-asset issuers keep control of their tokens. This is on-chain fact, confirmed in both
checks:

| Token | Real? | Mint authority | Freeze authority |
| --- | --- | --- | --- |
| XAUt0 (Tether Gold) | yes | set | set |
| VNX Gold | yes | set | set |
| AAPLx, SPYx, GLDx | yes | set | set |
| Fake "Gold" `Eh36…hsX9N` | no | none | none |
| Fake AAPLx `2JGpa…pump` | no | none | none |

So the memecoin-scanner rule "reject anything that can be frozen" is backwards for
real-world assets: it would rank the fakes above the real tokens. The pick never
rejects on authority and keeps it off the main screen. It goes in the drawer as one sentence:

*"The company that issues this can freeze stolen tokens. A token nobody can freeze isn't
backed by anything."*

## Under "What you're actually buying"
This panel is collapsed by default:
- Issuer, mint address with an explorer link, and what one token is (1 troy oz).
- Price against gold, with the gap computed: *"0.04% below gold's price right now."*
- The authority sentence above.
- **The full log**: the dust count, every named rejection with its reason, and the policy line.
- "Data by CoinGecko API" beside every price.

## The field
From Grok's scan of public posts; the submission list itself is private. **Unverified by
Claude:** the links weren't opened.

The Consumer track has about **137 entries**, with 5 winners per track. A generic "find and
trade tokenized stocks" app is one of the organisers' own prompts, so that version is crowded.

| Project | What it is | How this differs |
| --- | --- | --- |
| [Unwrap](https://x.com/heistruthX/status/2129803087212589477) | Gift Bitcoin, gold, Apple or the S&P 500, priced in naira, locked on Solana until a date. | A present from a menu of assets. This is one object you keep, add to and sell back. |
| [Snap-a-product](https://x.com/SrinivasSi78619/status/2130093687485141286) | Photograph a product, buy that company's stock. | Same "ordinary thing → asset" instinct. Here the unit is a weight, and the point is choosing the real token. |
| [SolStock Board](https://x.com/Ethanoshi/status/2130293230671704525) | Which stocks have a Solana token. | A board to read. This is a purchase. |
| [Oja](https://x.com/2d4rc/status/2130310151856931021) | Backtester and xStock spreads for traders. | For traders. This is for people who never want to see a spread. |
| [Chênh](https://x.com/duongngdev/status/2129522329822871727) | See a Vietnamese gold shop's premium over world gold. No buying. | Measures gold; this buys it. |

**What nobody has posted:** a paperclip's weight as the unit, no ticker anywhere, and buying
and selling back that one object.

## Why this isn't one of the starter recipes
The organisers say *"A recipe with a new skin won't be considered for prizes."* The four
recipes (*checked*, from the Builder Kit's `shared/recipes.js`):

| Recipe | Track | Difference |
| --- | --- | --- |
| Wallet interface | Consumer Apps | It reads a wallet. This makes the first purchase. |
| 24/7 market agent | AI Agents | No agent, no news. |
| Screener with a decision log | Trading | No scores. One choice, its reasons shown once, at the moment of purchase. |
| Tokenized stocks on Solana | Analytics | It shows issuers side by side. This uses that data to choose, then hides the comparison. |

## Build plan for 7 days (9–15 Dec)
| Day | Work |
| --- | --- |
| **9 Dec** | Claim the Analyst key; confirm `/rwas/gold/tickers` and `/rwas/issuers/{id}` return Solana mints and issuers. Write the pick as a command-line script that prints the log: dust count, named rejections, survivor. **This script is the judges' verify command.** |
| **10 Dec** | Next.js app with server routes for all CoinGecko calls (the key never reaches the browser); Phantom wallet connection; the first screen: one paperclip, the computed sentence, **Fill it**. |
| **11 Dec** | USDC → XAUt0 swap through Jupiter; real mainnet buys of $1 to $10; the fill meter from the quote; sell-back. |
| **12 Dec** | The 8-second grouped collapse beside the sign button; full version once per browser, "Still Tether Gold" after. |
| **13 Dec** | Owned state from the browser record plus `/balances`; the drawer; `/proof` page linking every real transaction, with the log live. |
| **14 Dec** | README: "For judges: check it in 5 minutes", `env.example`, "How CoinGecko API is used", "How Solana is used", the policy and idle-ranking notes, and the field section. Record the video. |
| **15 Dec** | Rehearse judging: give the README alone to a fresh AI agent twice and fix what it trips on (vault pattern P21). Post on X, then submit before 23:59 UTC. |

**Cut list, in order:** "worth now vs paid" → the replay logic (always show the short version)
→ sell-back in-app (link to Jupiter). **Never cut:** the paperclip as the opening, the live
log, and the computed fill meter.

## Why this wins
No scoring criteria are published, so this checks the stated requirements first, then the
vault's patterns.

| Requirement or pattern | How it meets it |
| --- | --- |
| "CoinGecko API data is a core part of the product" | The candidates, the reference price, the issuer check and the rejection reasons all come from CoinGecko. Without it there's no way to tell which gold is gold (**P1: build what only the sponsor's technology makes possible**). |
| "It uses Solana" | Wallet connection, mainnet swaps both ways, onchain wallet data. |
| "A judge can run it from the README" | The verify script needs no wallet and prints the live log from raw API calls (**P20**). |
| A crowded track (~137 entries) | One object and one sentence where others show menus and boards (**P4: a one-sentence claim beats an impressive system**). |
| Consumer | Small, repeat purchases by people outside crypto (**P8**). |
| Precedent | **Endline** placed 3rd in NEAR's DeFi track by rewriting options as "BTC Up $81,000 by tomorrow, pay $5". This does the same for tokenized gold. |
| Claim | **P3: name who can't touch the money.** "We never hold your money. The swap goes from your wallet to your wallet." |
| Honesty | **P6:** the log names a real gold token it chose not to buy and says why, and the README admits the ranking rule is idle. |

## Lineage
The idea came from the user and Grok. Vault entries it was checked against and borrows from:

| Role | Source entry | What was taken |
| --- | --- | --- |
| Spine (closest precedent) | `ideas/near-hackathon-2026-endline.md` | A consumer sentence instead of a professional market |
| Donor | `ideas/okx-ai-genesis-2026-leapsy.md` | Select only from instruments that really exist (P13) |
| Donor | `ideas/okx-ai-genesis-2026-understand.md` | Every claim carries its source (P18): the drawer |
| Donor | `ideas/near-hackathon-2026-10kobo.md` | The stablecoin-paid user, and a `/proof` page |

## Known weaknesses
1. **"You could hard-code the token address."** Today, yes: one token survives. The answer is
   that the check runs on every purchase, and the full fall replays the day the result
   changes. Say this plainly in the README rather than claim the pick moves.
2. **The ORO exclusion is a policy.** A judge may prefer ORO. The log line says it is a choice
   and why, so the disagreement is about the policy, not about accuracy.
3. **One object can look thin** next to entries with menus. The log is the work a menu hides.
   Say "one object on purpose" in the README.
4. **A crowded track.** About 137 Consumer entries for 5 places. The first ten seconds have to
   be unmistakable.
5. **Regulation.** A geography notice and "not investment advice". Tether Gold's terms still
   need reading (**unverified**).
6. **Fees.** The user needs SOL as well as USDC. Gasless swaps are **unverified** for XAUt0.
7. **The reference price is CoinGecko's tokenized-market price**, not an exchange or LBMA
   quote. Check whether the Analyst plan gives an underlying reference (**unverified**).
8. **A paperclip is "about a gram"** (small ones weigh roughly 0.5–1 g). The copy says
   "about"; the maths uses exactly 1 g.

## After the hackathon
- **Gifts.** Send a paperclip of gold by link: a new keypair per gift, the key after the `#`,
  a `mailto:` link, and plain warnings on the recipient's screen ("the sender keeps a copy of
  this key until you move it"; "this link can't become money in your bank"). Its line against
  Unwrap: a paperclip you can add to, not a locked present.
- **More objects**: the S&P 500 (deepest stock pools), then Apple (shallower; near the depth
  gate on a $10 quote), each with its own collapse.
