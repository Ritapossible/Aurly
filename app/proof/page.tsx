import { Connection } from "@solana/web3.js";
import proofData from "@/data/proof-transactions.json";
import { Footer } from "@/components/Footer";
import { RefusalRoom } from "@/components/RefusalRoom";
import { SiteHeader } from "@/components/SiteHeader";
import { Ticker } from "@/components/Ticker";
import { ATTRIBUTION, POLICY, STEP_USD } from "@/lib/constants";
import { formatPercent, formatUsd } from "@/lib/pick/copy";
import { solanaRpcUrl } from "@/lib/env";
import { explorerToken, explorerTx } from "@/lib/explorer";
import { buildPickResponse } from "@/lib/pick-response";
import { goldPolicy } from "@/lib/pick/policy";
import type { ProofFile } from "@/lib/proof";
import { TestRun } from "@/components/TestRun";

export const dynamic = "force-dynamic";
export const metadata = { title: "Proof", description: "Every token called gold on Solana, checked live, and every real trade made through Aurly." };

async function statuses(signatures: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (signatures.length === 0) return result;
  try {
    const connection = new Connection(solanaRpcUrl(), "confirmed");
    const { value } = await connection.getSignatureStatuses(signatures, { searchTransactionHistory: true });
    value.forEach((status, i) => {
      result.set(
        signatures[i]!,
        status === null ? "not found" : status.err ? "failed" : (status.confirmationStatus ?? "confirmed"),
      );
    });
  } catch {
    /* Status is a bonus; the explorer link is the proof. */
  }
  return result;
}

export default async function ProofPage() {
  const transactions = (proofData as ProofFile).transactions ?? [];
  const [data, txStatus] = await Promise.all([
    buildPickResponse().catch(() => null),
    statuses(transactions.map((t) => t.signature)),
  ]);
  const pick = data?.pick;

  return (
    <>
      <Ticker
        usdPerTroyOunce={pick?.reference.usdPerTroyOunce ?? null}
        usdPerGram={pick?.reference.usdPerGram ?? null}
        checkedAt={data?.checkedAt ?? null}
        stale={data?.stale ?? false}
      />
      <SiteHeader />
      <main className="proof">
        <p className="eyebrow">Transparency</p>
        <h1>Proof</h1>
        <p className="lede">
          Everything the shop claims, checked live. The same check runs from a terminal with <code>npm run verify</code>
          .
        </p>

        <section>
          <h2>The pick, right now</h2>
          {!pick ? (
            <p className="note error">The live check is unavailable right now. Try again in a minute.</p>
          ) : (
            <>
              <ul className="facts">
                <li>
                  Gold: {formatUsd(pick.reference.usdPerTroyOunce)} per troy ounce,{" "}
                  {formatUsd(pick.reference.usdPerGram)} per gram (CoinGecko, real-world asset <code>gold</code>).
                </li>
                <li>
                  {pick.candidates} Solana tokens checked: every token CoinGecko lists with &quot;gold&quot; in its name
                  or symbol, plus every product in the policy file.
                </li>
                <li>
                  Issuer check:{" "}
                  {pick.checks.issuer === "coingecko-rwa-tickers"
                    ? "CoinGecko's RWA tickers for gold."
                    : `the policy file (data/gold-policy.json, version ${pick.checks.policyVersion}).`}{" "}
                  Onchain prices and pools:{" "}
                  {pick.checks.onchain === "coingecko" ? "CoinGecko onchain API" : "GeckoTerminal"}.
                </li>
                <li>
                  Rules: within {formatPercent(POLICY.trackingTolerance)} of gold&apos;s price; allocated gold with
                  nothing attached; at least {formatUsd(POLICY.minLiquidityUsd)} of Jupiter liquidity; ${STEP_USD} in
                  and straight back out each within {formatPercent(POLICY.maxBuyCost)} of gold&apos;s price.
                </li>
              </ul>

              <div className="table-wrap">
                <table className="log">
                  <thead>
                    <tr>
                      <th>Token</th>
                      <th>Result</th>
                      <th>Price</th>
                      <th>Liquidity</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan={4}>{pick.dust.line}</td>
                    </tr>
                    {pick.rejected.map((row) => (
                      <tr key={row.mint}>
                        <td>
                          <a href={explorerToken(row.mint)} target="_blank" rel="noreferrer">
                            {row.name}
                          </a>{" "}
                          <span className="muted">{row.symbol}</span>
                        </td>
                        <td>{row.reason}</td>
                        <td>{row.priceUsd === null ? "—" : formatUsd(row.priceUsd)}</td>
                        <td>{row.liquidityUsd === null ? "—" : formatUsd(row.liquidityUsd)}</td>
                      </tr>
                    ))}
                    {pick.survivors.map((s) => (
                      <tr key={s.mint} className="winner-row">
                        <td>
                          <a href={explorerToken(s.mint)} target="_blank" rel="noreferrer">
                            {s.name}
                          </a>{" "}
                          <span className="muted">{s.symbol}</span>
                        </td>
                        <td>
                          Passes. ${s.step.usdIn} buys {s.step.gramsOut.toFixed(4)} g; buying costs{" "}
                          {formatPercent(Math.max(0, s.step.buyCost))} over gold, selling straight back{" "}
                          {formatPercent(Math.max(0, s.step.sellCost))}.
                        </td>
                        <td>{formatUsd(s.priceUsd)}</td>
                        <td>{formatUsd(s.liquidityUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted">
                {pick.rankingIdle
                  ? "Only one token passes, so the tie-break (most gold per dollar) decided nothing today."
                  : `${pick.survivors.length} tokens pass; the one giving the most gold per dollar wins.`}{" "}
                Checked {new Date(pick.generatedAt).toUTCString()}.
              </p>
              {pick.warnings.map((w) => (
                <p key={w} className="note">
                  {w}
                </p>
              ))}
            </>
          )}
        </section>

        <section>
          <h2>Real transactions</h2>
          {transactions.length === 0 ? (
            <p className="muted">No trades recorded yet. Each real buy and sell made through Aurly is added here.</p>
          ) : (
            <div className="table-wrap">
              <table className="log">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Trade</th>
                    <th>Status</th>
                    <th>Transaction</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t) => (
                    <tr key={t.signature}>
                      <td>{formatDate(t.date)}</td>
                      <td>
                        {tradeSentence(t)}
                        {t.note ? <span className="muted"> · {t.note}</span> : null}
                      </td>
                      <td>{statusLabel(txStatus.get(t.signature))}</td>
                      <td>
                        <a className="mono" href={explorerTx(t.signature)} target="_blank" rel="noreferrer">
                          {t.signature.slice(0, 8)}…{t.signature.slice(-8)}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section id="test-run">
          <h2>Try a buy without a wallet</h2>
          <TestRun />
        </section>

        <section>
          <h2>Try to break it</h2>
          <p className="muted">
            Requests the server must refuse. Run them yourself: nothing is bought, and no wallet is needed.
          </p>
          <RefusalRoom />
        </section>

        <p className="muted">
          <a href="/">← Back to the paperclip</a> · {ATTRIBUTION}
        </p>
      </main>
      <Footer />
    </>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`;
}

function tradeSentence(t: ProofFile["transactions"][number]): string {
  const name = goldPolicy.tokens.find((entry) => entry.mint === t.mint || entry.symbol === t.symbol)?.name ?? t.symbol ?? "gold";
  const grams = t.grams >= 1 ? t.grams.toFixed(2) : t.grams.toFixed(3);
  if (t.type === "buy" && t.recipient) {
    return `Sent ${grams} g of ${name} as a gift to ${t.recipient.slice(0, 4)}…${t.recipient.slice(-4)}, paid ${formatUsd(t.usd)}`;
  }
  return t.type === "buy"
    ? `Bought ${grams} g of ${name} for ${formatUsd(t.usd)}`
    : `Sold ${grams} g of ${name} back for ${formatUsd(t.usd)}`;
}

function statusLabel(status: string | undefined): string {
  if (status === "finalized" || status === "confirmed") return "Confirmed on Solana";
  if (status === "processed") return "Processing";
  if (status === "failed") return "Failed";
  if (status === "not found") return "Not found";
  return "Unknown";
}
