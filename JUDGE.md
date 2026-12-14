# For judges

## Check Aurly in three minutes

Each claim is checked by a link, not by reading on. The numbers are from the live check on
10 Dec 2026; the links show today's.

1. **About fifty Solana tokens are called gold. Aurly rejects all but one, and says why.**
   [aurly.vercel.app/#which-gold](https://aurly.vercel.app/#which-gold) or the raw log at
   [/api/pick](https://aurly.vercel.app/api/pick). On 10 Dec, live with the Analyst key: 47 candidates, 36 not priced
   like gold, 5 shares of a gold fund, 4 real gold too thin to sell back, 1 refused by choice (a yield
   programme attached), 1 passed: Tether Gold. Every number comes from CoinGecko, so the count
   moves as CoinGecko lists tokens (it read 50 earlier the same day).
2. **The server refuses what it must, live.** [/proof → Try to break it](https://aurly.vercel.app/proof):
   one press sends three real requests to the live server: buy a look-alike gold token (409), sell
   something that isn't gold (400), buy $5,000 (400). Every transaction it does build is test-run on
   Solana first and refused unless it moves exactly what was quoted.
3. **The pick isn't AI, and you can run it yourself.** `git clone https://github.com/Ritapossible/Aurly && cd Aurly && npm install && npm run verify`
   prints the same check in a terminal with no wallet. Without a CoinGecko key it uses the public API
   and GeckoTerminal, and says so; the issuer step then falls back to the policy file.
4. **It trades real gold on mainnet, both ways.** [/proof → Real transactions](https://aurly.vercel.app/proof):
   on 14 Dec, from a new wallet holding $1.50, a $1 buy of Tether Gold (0.3% over gold's price), a
   partial sell of half, a sell of the rest, and a $1 gift of gold to a second wallet. Each row shows
   its live status from Solana and links to the transaction.

**In one line:** buying gold on Solana is easy; knowing which gold is hard.
Aurly makes the knowing public, checkable and repeated before every purchase.

## No wallet? Two clicks

Press **Try without a wallet** in the header. You see an example saver (Ada in Lagos, 1.6 g,
labelled as an example) with live prices and a live Jupiter sell quote: the filled paperclip, a goal
as a chain of paperclips, and the sell tab. Nothing to install, nothing to sign. To see a real
wallet read-only instead, open `/app?wallet=<any Solana address>`.

To watch a real buy go through every check without a wallet, press **Run a $10 test buy** on
[/proof](https://aurly.vercel.app/proof#test-run) (or "No wallet? Run a test buy on mainnet" in the
app). It runs the live pick, the Jupiter quote, the price guard, the transaction checks and a
mainnet simulation for a large public wallet that holds USDC, and shows each result. Nobody signs
and nothing is sent. Agents: `curl "https://aurly.vercel.app/api/test-run?usd=10"`.

## The buy as a Solana Action

`/api/actions/buy` is a standard [Solana Action](https://solana.com/docs/advanced/actions)
endpoint; `/actions.json` maps the site's `/buy` path to it. `curl https://aurly.vercel.app/api/actions/buy`
shows the card: today's pick and gold's gram price from CoinGecko, with $5, $10, $25 and a custom
amount ($1 to $500). A POST goes through the same server path as the app: live pick, quote checks, a
mainnet simulation that must match the quote, then an unsigned transaction for the wallet to sign.
A bad wallet or amount gets the same plain sentence the app shows.

The buy to run is in the app, in your own wallet: open [aurly.vercel.app/app](https://aurly.vercel.app/app),
connect, and buy. The saving-day calendar reminder links to
[aurly.vercel.app/buy?amount=10](https://aurly.vercel.app/buy?amount=10), which opens the same app
with $10 preselected.

## What the check is

| Test | Source | A token fails if |
| --- | --- | --- |
| Priced like gold | CoinGecko `/rwas/markets?ids=gold`, `/onchain/.../tokens/multi` | its price is more than 2% from gold's |
| Real issuer | CoinGecko `/rwas/gold/tickers` (Analyst plan) | no gold market behind it |
| Structure | `data/gold-policy.json`, every entry sourced to the issuer (Tether Gold: "one fine troy ounce of gold on a gold bar that meets the LBMA's Good Delivery standard", [FAQ](https://gold.tether.to/faq)) | it is a fund share, or carries a yield programme |
| Depth | CoinGecko pool reserves, then a $10 round trip quoted by Jupiter (a quote, no trade) | under $100,000 of liquidity, or $10 in or out costs over 1% |

Price and depth are measured live; only what a token *is* comes from the sourced policy file.
Nothing names the winner in code: every input above is fetched again on each run, except what a
token *is* (allocated gold or a fund share, yield attached), which no API gives and the policy file
states with a source. New gold that CoinGecko's markets list is found and tested automatically, and
held for review before Aurly will buy it. Full table: [README → What is live and what is fixed](README.md#what-is-live-and-what-is-fixed).

If more than one token passes, the most gold per dollar wins. Today only one passes, so the
ranking is idle and the page says so.

## What changed during the build (8–10 Dec)

- **10 Dec:** every swap is simulated on mainnet before the wallet sees it; balance changes must
  match the quote exactly. Rate limits key on the host's address, not one the caller can write.
  Video and pitch lead with the check. `/api/pick` opened to other apps.
- **9 Dec:** "Try without a wallet"; gold goals in grams with a weekly saving day; prices in 19
  local currencies from CoinGecko `/exchange_rates`; progress cards; the refusal room on /proof;
  "next in line" bars showing how far each rejected token is from passing.
- **9 Dec:** the shop: pick engine, verify script, Jupiter swap, /proof, hardened backend, CI.
- **8 Dec:** pitch, plan, research, decisions.

173 tests. Decisions and their reasons: [docs/DECISIONS.md](docs/DECISIONS.md).

## Limits, stated plainly

- **No yield.** Gold sitting in your wallet earns nothing. Aurly refused the one candidate that
  offers yield, on purpose.
- **Tether Gold carries Tether's issuer risk.** Aurly checks that a token is real gold with real
  markets; it can't audit a vault. The LBMA Good Delivery backing is Tether's statement, cited, not
  something Aurly verifies. The issuer is named on screen before you buy.
- **You need USDC and a little SOL to start.** Getting them in naira or cedis is the hardest step
  for the person Aurly is for, and Aurly doesn't solve it yet ([roadmap](docs/ROADMAP.md)).
- **Aurly holds nothing.** No account, no custody, no keys: the gold goes from your wallet to your
  wallet. That also means Aurly can't recover a lost wallet.
- **No physical delivery.** You own a token backed by gold, not a bar in a drawer.
- **No fee yet, so no revenue yet.** The plan is a small fee on each buy, disclosed and kept inside
  the 1% cost guard ([README](README.md#how-aurly-makes-money)).

## Where it goes next

[docs/ROADMAP.md](docs/ROADMAP.md): the first step for people without USDC, saving circles in
gold, the check as a public service for other wallets, and how Aurly pays for itself.
