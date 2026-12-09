# Research

Snapshots of live data and the competitive field. Each section says when and how it was
checked. Prices move; the app computes everything live and never copies figures from here.

## The hackathon (checked 2026-12-08)
Sources: the Builder Kit (`faint-thicket-5vqq.here.now`), its `shared/recipes.js`, and the
Superteam Earn listing (`superteam.fun/earn/hackathon/long-tail`). Judging criteria and per-track
prizes didn't render and are unknown.

- Build window 1–15 Dec 2026; submit by **15 Dec, 23:59 UTC**; results 22 Dec.
- About $125K+ in prizes: $31,250 USDC, about $90K of CoinGecko API plans, 8 Seeker phones,
  across five tracks with five winners each.
- Free Analyst plan for registered builders until 31 Dec (form linked from the listing).
- Rules quoted: *"A recipe with a new skin won't be considered for prizes."* *"Never commit API
  keys."* *"Leaked keys take an entry out of the running."* *"Show 'Data by Coingecko API'
  wherever the data appears."*
- Starter recipes (one per track): **Wallet interface** (Consumer), **24/7 market agent**
  (AI Agents), **Screener with a decision log** (Trading & Financial Markets), **Tokenized stocks
  on Solana** (Analytics, Data & Media).

## Gold tokens on Solana (checked 2026-12-08, ~15:17 UTC, plus Grok's cross-check)
Sources: public CoinGecko API, GeckoTerminal API, Jupiter quote and token APIs.

- CoinGecko's coin list had **47 tokens with a Solana address and "gold" in the name or
  symbol** at the time. Jupiter's search caps at 20.
- Gold reference (`/rwas/markets`, `gold`): about **$3,756 per troy ounce** → about $120.77 per
  gram.

| Token | Mint | What it is | Liquidity (approx.) | Mint / freeze authority | Outcome under current policy |
| --- | --- | --- | --- | --- | --- |
| **XAUt0** (Tether Gold) | `AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P` | 1 troy oz | $870K (GeckoTerminal reserves) | set / set | **Survives** |
| ORO GOLD | `GoLDppdjB1vDTPSGxyMJFqdnj134yH6Prg9eqsGDiw6A` | 1 troy oz, optional yield programmes; Jupiter-verified, tags `rwa`, `commodities`; 12,432 holders | $331K (Jupiter) to $1.1M (GeckoTerminal) | set / not set | Excluded by policy |
| GLDx (Gold xStock) | `Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re` | Share of a gold ETF (~$346) | $972K | set / set | Fund share |
| GLDon (Ondo) | `hWfiw4mcxT8rnNFkk6fsCQSxoxgZ9yVhB6tyeVcondo` | Share of a gold ETF | $127 to ~$1,300 depending on source and time | — | Fund share, too thin |
| VNX Gold (VNXAU) | `9TPL8droGJ7jThsq4momaoz6uhTcvX2SeMqipoPmNa8R` | 1 gram | ~$42K (Jupiter) | set / set | Too thin |
| XAUm (Matrixdock) | `5aLhp9VnUEKcsdtkfsf2DUgpJfomx7GmYVny24dHUZoB` | 1 troy oz; Jupiter-verified, `rwa` | ~$44K (Jupiter) | — | Too thin |
| PAXG (on Solana) | `5GgRAEmv8ZxF2PR5hY72Qs5x1bnQ6UK2RbTPoqJ3wSwW` | 1 troy oz | $886 (Jupiter, Grok) to $176K (GeckoTerminal, Claude) | not reported | Too thin (re-check) |
| DGLD | `dg1dmo6NZNagkwB6EAfUeaco6CFXFLRhb1KCrsqXTVz` | 1 troy oz, allocated (Gold Token SA) | $604K reserves (GeckoTerminal) but ~$1K on Jupiter (9 Dec) | — | Too thin |
| "Gold" (XAU) | `Eh36AX4m5CwyCHHcAy95oWRop2EMYVJbLQq7q77hsX9N` | Look-alike at $0.0000238 | $9.9K | none / none | Dust |

**Resolved 9 Dec:** DGLD was added to the policy file and fails depth on Jupiter liquidity
(about $1K). Tether Gold stays the only survivor. Original note: DGLD (Gold Token SA) appeared in Claude's first scan priced like an ounce with
$604K of reserves, and neither review assessed it. Check it on Day 1. If it is plain allocated
gold and deep enough, Tether Gold is no longer the only survivor and the ranking rule runs.

### Jupiter quotes (2026-12-08)
- $10 USDC → 0.002661 oz XAUt0 (about 0.083 g, 8.3% of a gram). Negligible price impact.
- $121 USDC → 0.032198 oz XAUt0 (about 1.0015 g).

### The authority finding
Real issuer tokens (XAUt0, VNX Gold, AAPLx, SPYx, GLDx) keep mint and freeze authority. The
fakes checked (`Eh36…hsX9N` "Gold", a fake AAPLx `2JGpa…pump`, an "Apple" `Aw5S…pump`) have
neither.

## The field (Grok's scan of public posts, 2026-12-08; links not opened by Claude)
About 137 Consumer Apps entries. Five winners per track.

| Project | What it is |
| --- | --- |
| [Unwrap](https://x.com/heistruthX/status/2129803087212589477) | Gift Bitcoin, gold, Apple or the S&P 500, priced in naira, locked on Solana until a date |
| [Snap-a-product](https://x.com/SrinivasSi78619/status/2130093687485141286) | Photograph a product, buy that company's stock |
| [SolStock Board](https://x.com/Ethanoshi/status/2130293230671704525) | Which stocks have a Solana token |
| [Oja](https://x.com/2d4rc/status/2130310151856931021) | Backtester and xStock spreads for traders |
| [Chênh](https://x.com/duongngdev/status/2129522329822871727) | A Vietnamese gold shop's premium over world gold; no buying |

Other gift products: TipLink; Giftr (sendgiftr.fun).
