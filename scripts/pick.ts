/**
 * npm run verify — recompute the pick from live data and print every step.
 * Needs no wallet. Uses COINGECKO_API_KEY from .env.local if present; works without one.
 * Pass --json for machine-readable output.
 */
import { existsSync } from "node:fs";
import { coinGeckoConfig } from "../lib/env";
import { formatPercent, formatUsd, offerSentence } from "../lib/pick/copy";
import { runPick } from "../lib/pick/engine";
import { liveSources } from "../lib/pick/live";
import { goldPolicy } from "../lib/pick/policy";
import { ATTRIBUTION, POLICY, STEP_USD } from "../lib/constants";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const asJson = process.argv.includes("--json");
const money = (n: number | null) => (n === null ? "n/a" : formatUsd(n));

async function main() {
  const started = Date.now();
  const result = await runPick(liveSources(), goldPolicy);

  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const plan = coinGeckoConfig().plan;
  console.log("\nAurly: which Solana token is a real gram of gold right now?\n");
  console.log(`CoinGecko plan: ${plan}${plan === "public" ? " (no key; onchain data from GeckoTerminal, CoinGecko's public onchain API)" : ""}`);
  console.log(`Gold reference: ${formatUsd(result.reference.usdPerTroyOunce)} per troy ounce, ${formatUsd(result.reference.usdPerGram)} per gram`);
  console.log(`Issuer check:   ${result.checks.issuer === "coingecko-rwa-tickers" ? "CoinGecko RWA tickers for gold" : `policy file (data/gold-policy.json, v${result.checks.policyVersion})`}`);
  console.log(`Rules:          within ${formatPercent(POLICY.trackingTolerance)} of gold; at least ${formatUsd(POLICY.minLiquidityUsd)} of Jupiter liquidity; $${STEP_USD} in and out each within ${formatPercent(POLICY.maxBuyCost)}\n`);

  console.log(`Candidates: ${result.candidates} Solana tokens called gold or listed in the policy file`);
  console.log(`  · ${result.dust.line}`);
  for (const r of result.rejected) {
    console.log(`  ✗ ${r.symbol.padEnd(7)} ${r.name}`);
    console.log(`      ${r.reason}`);
    const facts = [
      r.issuer && `issuer ${r.issuer}`,
      r.priceUsd !== null && `price ${money(r.priceUsd)}`,
      r.liquidityUsd !== null && `liquidity ${money(r.liquidityUsd)}`,
    ].filter(Boolean);
    if (facts.length) console.log(`      (${facts.join(", ")}; mint ${r.mint})`);
    else console.log(`      (mint ${r.mint})`);
  }
  for (const s of result.survivors) {
    console.log(`  ✓ ${s.symbol.padEnd(7)} ${s.name} (${s.issuer})`);
    console.log(
      `      $${s.step.usdIn} buys ${s.step.gramsOut.toFixed(4)} g; cost to buy ${formatPercent(Math.max(0, s.step.buyCost))}, ` +
        `cost to sell straight back ${formatPercent(Math.max(0, s.step.sellCost))}; liquidity ${money(s.liquidityUsd)}; mint ${s.mint}`,
    );
  }

  console.log("");
  if (result.winner) {
    console.log(`Pick: ${result.winner.name} (${result.winner.symbol})`);
    console.log(
      result.rankingIdle
        ? "Ranking: idle. Only one token passed every check, so \"most gold per dollar\" decided nothing."
        : `Ranking: most gold per dollar, among ${result.survivors.length} survivors.`,
    );
    console.log(`On screen: "${offerSentence(result.reference.usdPerGram, STEP_USD, result.winner.step.gramsOut)}"`);
  } else {
    console.log("Pick: none. Nothing can be bought right now.");
  }
  for (const w of result.warnings) console.log(`Warning: ${w}`);
  console.log(`\n${ATTRIBUTION}. Computed in ${((Date.now() - started) / 1000).toFixed(1)} s at ${result.generatedAt}.\n`);
}

main().catch((error) => {
  console.error(`verify failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
