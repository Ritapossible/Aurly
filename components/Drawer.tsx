import type { PickResponse } from "@/lib/api";
import { formatUsd, gapSentence } from "@/lib/pick/copy";
import { explorerToken } from "@/lib/explorer";

const UNIT_TEXT = { troy_oz: "one troy ounce (31.1 g)", gram: "one gram" } as const;

/** "What you're actually buying" — collapsed by default. The evidence behind the pick. */
export function Drawer({ data }: { data: PickResponse }) {
  const { pick, winnerInfo } = data;
  const winner = pick.winner;
  if (!winner) return null;
  const canFreeze = winnerInfo?.canFreeze ?? null;

  return (
    <details className="drawer">
      <summary>What you&apos;re actually buying</summary>
      <dl className="drawer-facts">
        <dt>Token</dt>
        <dd>
          {winner.name} ({winner.symbol}), issued by {winner.issuer}.{" "}
          <a href={winner.source} target="_blank" rel="noreferrer">
            Issuer
          </a>
        </dd>
        <dt>One token is</dt>
        <dd>{UNIT_TEXT[winner.unit]} of allocated gold.</dd>
        <dt>Solana mint</dt>
        <dd>
          <a className="mono" href={explorerToken(winner.mint)} target="_blank" rel="noreferrer">
            {winner.mint}
          </a>
        </dd>
        <dt>Against gold</dt>
        <dd>
          {gapSentence(winner.trackingGap)} Gold is {formatUsd(pick.reference.usdPerTroyOunce)} an ounce.
        </dd>
        <dt>Control</dt>
        <dd>
          {canFreeze === false
            ? "Nobody can freeze this token, including its issuer."
            : canFreeze === true
              ? "The company that issues this can freeze stolen tokens. A token nobody can freeze isn't backed by anything."
              : "Regulated gold issuers can freeze stolen tokens. A token nobody can freeze isn't backed by anything."}
        </dd>
      </dl>

      <div className="drawer-log">
        <p className="drawer-log-title">Every token called gold, checked just now</p>
        <ul>
          <li>{pick.dust.line}</li>
          {pick.rejected.map((row) => (
            <li key={row.mint}>
              <strong>{row.name}</strong>: {row.reason}
            </li>
          ))}
          {pick.survivors.map((s) => (
            <li key={s.mint}>
              <strong>{s.name}</strong>: passes every check.
            </li>
          ))}
        </ul>
        {pick.rankingIdle && (
          <p className="muted">
            If more than one token passed, the one giving the most gold per dollar would win. Today only one passes,
            so that rule decided nothing.
          </p>
        )}
        <p className="muted">
          <a href="/proof">Full log and transactions</a>
        </p>
      </div>
    </details>
  );
}
