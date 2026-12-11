/**
 * The pick: which Solana token is a real, buyable gram of gold right now.
 *
 * Deterministic and model-free. Each stage either passes a token on or records why it stopped.
 *   1. Candidates   every Solana token CoinGecko lists with "gold" in its name or symbol,
 *                   plus every token in the policy file, plus CoinGecko's RWA ticker mints.
 *   2. Priced       tokens not in the policy file must not be priced like gold; if they are,
 *                   they're named as unknown products, otherwise counted as dust. One that
 *                   CoinGecko's gold markets also list is new gold: it is tested for depth too,
 *                   and waits for a structure review before Aurly will buy it.
 *   3. Issuer       when CoinGecko's RWA tickers are available, the token must appear in them.
 *   4. Policy       allocated gold only, with no programme attached.
 *   5. Tracking     price per gram within POLICY.trackingTolerance of CoinGecko's gold price.
 *   6. Depth        Jupiter liquidity at least POLICY.minLiquidityUsd, and a STEP_USD buy and
 *                   immediate sell-back each within their cost limits.
 * Survivors are ranked by grams per dollar; with one survivor the ranking is idle.
 */
import { GRAMS_PER_TROY_OUNCE, POLICY, STEP_USD, USDC_MINT } from "../constants";
import { fromBaseUnits, gramsPerUnit, usdcBaseUnits, type GoldUnit } from "../units";
import type { GoldPolicy, PolicyEntry } from "./policy";
import type { CoinRow, LiquidityRow, PickResult, PickSources, Rejection, Survivor } from "./types";
import { dustLine, formatPercent, unitPhrase } from "./copy";

interface Candidate {
  mint: string;
  name: string;
  symbol: string;
}

const GOLD_PATTERN = /gold/i;

export function isNotTradable(error: unknown): boolean {
  return error instanceof Error && error.name === "NotTradableError";
}

export function pricedLikeGold(priceUsd: number, usdPerGram: number, tolerance: number): GoldUnit | null {
  const units: GoldUnit[] = ["troy_oz", "gram"];
  for (const unit of units) {
    const expected = usdPerGram * gramsPerUnit(unit);
    if (Math.abs(priceUsd / expected - 1) <= tolerance) return unit;
  }
  return null;
}

export function collectCandidates(
  coins: CoinRow[],
  policy: GoldPolicy,
  tickerMints: Set<string> | null,
): Candidate[] {
  const byMint = new Map<string, Candidate>();
  for (const coin of coins) {
    const mint = coin.platforms?.solana;
    if (!mint) continue;
    if (!GOLD_PATTERN.test(coin.name) && !GOLD_PATTERN.test(coin.symbol)) continue;
    if (!byMint.has(mint)) byMint.set(mint, { mint, name: coin.name, symbol: coin.symbol.toUpperCase() });
  }
  for (const entry of policy.tokens) {
    byMint.set(entry.mint, { mint: entry.mint, name: entry.name, symbol: entry.symbol });
  }
  for (const mint of tickerMints ?? []) {
    if (!byMint.has(mint)) byMint.set(mint, { mint, name: "", symbol: "" });
  }
  return [...byMint.values()];
}

export async function runPick(sources: PickSources, policy: GoldPolicy, now = new Date()): Promise<PickResult> {
  const warnings: string[] = [];
  const [reference, coins, rawTickerMints] = await Promise.all([
    sources.goldReference(),
    sources.coinsList(),
    sources.goldTickerMints(),
  ]);
  const usdPerGram = reference.usdPerTroyOunce / GRAMS_PER_TROY_OUNCE;

  // Only trust the ticker list if it actually covers at least one known gold product.
  let tickerMints = rawTickerMints;
  if (tickerMints && !policy.tokens.some((entry) => tickerMints!.has(entry.mint))) {
    warnings.push("CoinGecko's gold tickers listed no known Solana gold product, so the issuer check used the policy file.");
    tickerMints = null;
  }

  const candidates = collectCandidates(coins, policy, tickerMints);
  const onchain = await sources.onchainTokens(candidates.map((c) => c.mint));
  const policyByMint = new Map(policy.tokens.map((entry) => [entry.mint, entry]));

  const rejected: Rejection[] = [];
  const unknownLookAlikes: Rejection[] = [];
  const inPlay: PolicyEntry[] = [];
  const discovered: Array<{ candidate: Candidate; price: number }> = [];
  let dust = 0;

  for (const candidate of candidates) {
    if (!candidate.name) {
      // Found only through CoinGecko's gold markets: name it from onchain data.
      const row = onchain.get(candidate.mint);
      candidate.name = row?.name?.trim() || "Unnamed token";
      candidate.symbol = row?.symbol?.trim().toUpperCase() || "?";
    }
    const entry = policyByMint.get(candidate.mint);
    const price = onchain.get(candidate.mint)?.priceUsd ?? null;
    if (entry) {
      inPlay.push(entry);
      continue;
    }
    if (price !== null && pricedLikeGold(price, usdPerGram, POLICY.trackingTolerance)) {
      if (tickerMints?.has(candidate.mint)) {
        discovered.push({ candidate, price });
        continue;
      }
      unknownLookAlikes.push({
        mint: candidate.mint,
        name: candidate.name,
        symbol: candidate.symbol,
        stage: "priced",
        reason: "Priced like gold, but not a gold product we know. Not bought.",
        issuer: null,
        source: null,
        priceUsd: price,
        liquidityUsd: onchain.get(candidate.mint)?.reserveUsd ?? null,
      });
    } else {
      dust++;
    }
  }

  // Stages 3–5 need no quotes, so they run before any liquidity or quote calls.
  const reject = (entry: PolicyEntry, stage: Rejection["stage"], reason: string, liquidityUsd: number | null = null) =>
    rejected.push({
      mint: entry.mint,
      name: entry.name,
      symbol: entry.symbol,
      stage,
      reason,
      issuer: entry.issuer,
      source: entry.source,
      priceUsd: onchain.get(entry.mint)?.priceUsd ?? null,
      liquidityUsd,
    });

  const toDepth: Array<{ entry: PolicyEntry; unit: GoldUnit; price: number; gap: number }> = [];
  for (const entry of inPlay) {
    // Policy first: these reasons are the true ones even when CoinGecko's gold tickers skip the token.
    if (entry.kind === "fund_share") {
      reject(entry, "policy", "A share of a gold fund, not a gram of gold.");
      continue;
    }
    const unit = entry.unit as GoldUnit;
    if (entry.programme) {
      reject(
        entry,
        "policy",
        `${unitPhrase(unit)} of allocated gold, and the issuer also runs ${entry.programme}. ` +
          `We buy the ${unit === "troy_oz" ? "ounce" : "gram"} with nothing attached. This was a choice, not a price.`,
      );
      continue;
    }
    if (tickerMints && !tickerMints.has(entry.mint)) {
      reject(entry, "issuer", "CoinGecko's gold markets don't include this token.");
      continue;
    }
    const price = onchain.get(entry.mint)?.priceUsd ?? null;
    if (price === null) {
      reject(entry, "tracking", "No live price, so it can't be checked against gold.");
      continue;
    }
    const gap = price / gramsPerUnit(unit) / usdPerGram - 1;
    if (Math.abs(gap) > POLICY.trackingTolerance) {
      reject(entry, "tracking", `Priced ${formatPercent(Math.abs(gap))} ${gap > 0 ? "above" : "below"} gold right now.`);
      continue;
    }
    toDepth.push({ entry, unit, price, gap });
  }

  const depthMints = [...toDepth.map((t) => t.entry.mint), ...discovered.map((d) => d.candidate.mint)];
  const liquidity = depthMints.length ? await sources.liquidity(depthMints) : new Map<string, LiquidityRow>();

  // New gold CoinGecko found that the policy file doesn't know yet: tested, never bought unreviewed.
  for (const { candidate, price } of discovered) {
    const liquidityUsd = liquidity.get(candidate.mint)?.liquidityUsd ?? null;
    const deep = liquidityUsd !== null && liquidityUsd >= POLICY.minLiquidityUsd;
    unknownLookAlikes.push({
      mint: candidate.mint,
      name: candidate.name,
      symbol: candidate.symbol,
      stage: deep ? "review" : "depth",
      reason: deep
        ? "New gold: CoinGecko's gold markets list it, and it is priced like gold and deep enough. Aurly buys it once its issuer and structure are reviewed."
        : "New gold that CoinGecko's gold markets list, but too thin to sell back.",
      issuer: null,
      source: null,
      priceUsd: price,
      liquidityUsd,
    });
  }
  const survivors: Survivor[] = [];
  const thin = "Real gold, too thin to sell back.";
  const unmeasured = "Real gold, but no Jupiter liquidity found to sell back.";

  for (const { entry, unit, price, gap } of toDepth) {
    const info = liquidity.get(entry.mint);
    const liquidityUsd = info?.liquidityUsd ?? null;
    if (!info || liquidityUsd === null) {
      reject(entry, "depth", unmeasured, null);
      continue;
    }
    if (liquidityUsd < POLICY.minLiquidityUsd) {
      reject(entry, "depth", thin, liquidityUsd);
      continue;
    }
    let tokensOut: number;
    let usdBack: number;
    try {
      const buy = await sources.quote(USDC_MINT, entry.mint, usdcBaseUnits(STEP_USD));
      tokensOut = fromBaseUnits(buy.outAmount, info.decimals);
      const sell = await sources.quote(entry.mint, USDC_MINT, BigInt(buy.outAmount));
      usdBack = fromBaseUnits(sell.outAmount, 6);
    } catch (error) {
      if (isNotTradable(error)) {
        reject(entry, "depth", thin, liquidityUsd);
        continue;
      }
      throw error;
    }
    const gramsOut = tokensOut * gramsPerUnit(unit);
    const fairValue = gramsOut * usdPerGram;
    const buyCost = fairValue > 0 ? STEP_USD / fairValue - 1 : Infinity;
    const sellCost = fairValue > 0 ? 1 - usdBack / fairValue : Infinity;
    if (buyCost > POLICY.maxBuyCost || sellCost > POLICY.maxSellCost) {
      const roundTrip = 1 - usdBack / STEP_USD;
      reject(entry, "depth", `Real gold, but $${STEP_USD} in and straight back out would cost ${formatPercent(roundTrip)}.`, liquidityUsd);
      continue;
    }
    survivors.push({
      mint: entry.mint,
      name: entry.name,
      symbol: entry.symbol,
      issuer: entry.issuer,
      source: entry.source,
      kind: entry.kind,
      unit,
      decimals: info.decimals,
      priceUsd: price,
      liquidityUsd,
      trackingGap: gap,
      step: { usdIn: STEP_USD, tokensOut, gramsOut, buyCost, sellCost },
    });
  }

  const policyOrder = new Map(policy.tokens.map((entry, index) => [entry.mint, index]));
  rejected.sort((a, b) => (policyOrder.get(a.mint) ?? 0) - (policyOrder.get(b.mint) ?? 0));
  unknownLookAlikes.sort((a, b) => a.mint.localeCompare(b.mint));
  survivors.sort((a, b) => b.step.gramsOut - a.step.gramsOut || a.mint.localeCompare(b.mint));
  if (survivors.length === 0) warnings.push("No gold token passed every check. Nothing can be bought right now.");

  return {
    generatedAt: now.toISOString(),
    reference: { usdPerTroyOunce: reference.usdPerTroyOunce, usdPerGram, lastUpdated: reference.lastUpdated },
    candidates: candidates.length,
    dust: { count: dust, line: dustLine(dust) },
    rejected: [...rejected, ...unknownLookAlikes],
    survivors,
    winner: survivors[0] ?? null,
    rankingIdle: survivors.length <= 1,
    checks: {
      issuer: tickerMints ? "coingecko-rwa-tickers" : "policy-file",
      onchain: sources.onchainSource,
      policyVersion: policy.version,
    },
    warnings,
  };
}
