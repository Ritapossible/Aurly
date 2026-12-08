# Aurly

**Own a real paperclip of gold on Solana, ten dollars at a time.**

A paperclip weighs about a gram. Aurly prices that gram live, lets you fill it with USDC $10 at
a time, and lets you sell it back. Before every purchase it uses CoinGecko data to pick the one
genuine gold token out of the dozens on Solana that use the name, and shows why the others were
rejected.

Built for **Long Tail**, a Solana hackathon by CoinGecko API × Superteam (Consumer Apps track).

> **Status: in development.** Submission due 15 Dec 2026. The sections below are filled in
> as each part ships.

## For judges: check it in 5 minutes
*Coming with Day 1: `npm run verify` prints the live pick and the rejection log, no wallet
needed.*

## Setup
*Coming with Day 2.* Copy `.env.example` to `.env.local` and add a CoinGecko API key.

## How CoinGecko API is used
*Planned:* candidate gold tokens, the gold reference price, issuer mapping, onchain prices and
liquidity, and wallet balances. See `docs/ARCHITECTURE.md`.

## How Solana is used
*Planned:* wallet connection, mainnet USDC ↔ gold swaps through Jupiter, signed by the user's own
wallet, and onchain balances.

## Docs
- [Pitch](docs/PITCH.md)
- [Plan](docs/PLAN.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Decisions](docs/DECISIONS.md)
- [Research](docs/RESEARCH.md)

Data by CoinGecko API. Not investment advice.
