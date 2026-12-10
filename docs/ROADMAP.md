# Roadmap

Aurly's bet: on Solana, buying gold is easy and knowing which gold is hard. The check is the
product. Saving toward a goal is why people come back. Each stage below either gets more people
to their first gram or makes the check useful beyond Aurly.

Nothing here is built yet unless it is under "Shipped".

## Shipped (8–10 Dec 2026)

- The check: about fifty Solana tokens called gold, tested against CoinGecko data and a sourced
  policy file before every purchase, every rejection explained. `npm run verify` reproduces it.
- Non-custodial buy and sell through Jupiter: unsigned transactions, cost guard, mainnet
  simulation that must match the quote, the user's wallet signs.
- Saving: goals in grams (ring, chain, coin), a weekly saving day in the calendar, progress cards,
  prices in 19 local currencies.
- Proof: every trade on /proof, live refusals, a read-only view of any wallet.
- Reminders that act: the weekly calendar reminder links to Aurly's own buy page with the amount
  preselected (`/buy?amount=10`), so the saving day is one tap, still signed by the user. The same
  buy is a standard Solana Action endpoint (`/api/actions/buy`). Next: measure
  the week-4 return rate on /proof.

## Next: the first gram without USDC (January 2027)

The hardest step today is the first one: a saver in Lagos has naira, not USDC and SOL.

| Build | Why | Done when |
| --- | --- | --- |
| **Email sign-in** with an embedded Solana wallet (Privy) | No seed phrase, no extension | Sign-in to first quote in under a minute on a phone |
| **Local on-ramp**: pay by bank transfer or mobile money, receive USDC in that wallet | Naira, cedis and shillings in; gold out | A first $10 buy with no exchange account |
| **Network fees covered** for the first purchases | "Needs a little SOL" stops most first buys | A new wallet buys with zero SOL |

## Then: save together (Q1 2027)

People across West Africa already save in rotating circles: *ajo*, *esusu*, *susu*. Members pay in
every week and take turns receiving the pot. Inflation eats the pot while it waits.

- **Gold circles:** a circle's contributions buy gold through the same check; each member's grams
  are visible to the circle and nobody, including Aurly, can move them. A program holds the pot
  with rules members agree to up front: amount, day, order of payout.
- **Shared goals:** a family saving for a wedding set, each member's paperclips in one chain.
- **Done when:** ten real circles have each completed a full rotation in gold.

## The check as a public service (Q1–Q2 2027)

The check shouldn't be locked inside one shop.

- **Public API, already open:** [`/api/pick`](https://aurly.vercel.app/api/pick) returns the pick
  and every rejection with its reason, readable from any site. Next: a versioned, documented
  `/v1/check?mint=` that answers "is this token a real gram of gold, and why not?" for any mint.
- **A warning for wallets:** a small widget or browser extension that marks a look-alike gold
  token before someone buys it.
- **Signed results:** each day's check published with a signature and a hash of its inputs, so a
  wallet can show it without trusting Aurly's server.
- **Beyond gold:** the same four tests (priced like the asset, real issuer, structure, depth) for
  tokenized silver and other real-world assets CoinGecko tracks.

## Further out

- **Redeem toward the real thing:** partner jewellers accept Aurly gold toward a ring or a chain,
  so a 4 g goal can end in the shop it was named after.
- **Phone-first:** Aurly in the Solana dApp Store, for Seeker and other Android phones.
- **More gold, safely:** when a second token passes every test, the ranking picks the most gold
  per dollar on its own. No code change, just a better market.

## How Aurly pays for itself

- A small platform fee on each buy (Jupiter's referral fee), shown on screen before signing. The
  cost guard counts it, so the 1% ceiling still holds.
- Paid tiers of the check API for wallets and exchanges with heavy use; the public answer stays
  free.
- Never: a cut of the gold, custody, lending the gold out, or a yield product.

## What we measure

| Measure | Why it matters |
| --- | --- |
| First buy within a day of sign-up | Is the first step solved? |
| Buyers still saving in week 4 and week 12 | Is the goal working? |
| Grams held, not grams bought | Saving, not trading |
| Look-alike buys prevented (API and widget) | Is the check protecting people outside Aurly? |
