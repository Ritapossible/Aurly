import type { PickResponse } from "@/lib/api";
import { formatUsd, gapSentence } from "@/lib/pick/copy";
import { explorerToken } from "@/lib/explorer";

const UNIT_TEXT = { troy_oz: "one troy ounce (31.1 g)", gram: "one gram" } as const;

/** "What you're actually buying": the facts behind the pick, as a definition list. */
export function DrawerFacts({ data }: { data: PickResponse }) {
  const { pick, winnerInfo } = data;
  const winner = pick.winner;
  if (!winner) return null;
  const canFreeze = winnerInfo?.canFreeze ?? null;

  return (
    <dl className="facts-list">
      <div>
        <dt>Token</dt>
        <dd>
          {winner.name} ({winner.symbol}), issued by {winner.issuer}.{" "}
          <a href={winner.source} target="_blank" rel="noreferrer">
            Issuer
          </a>
        </dd>
      </div>
      <div>
        <dt>One token is</dt>
        <dd>{UNIT_TEXT[winner.unit]} of allocated gold.</dd>
      </div>
      <div>
        <dt>Solana mint</dt>
        <dd>
          <a className="mono" href={explorerToken(winner.mint)} target="_blank" rel="noreferrer">
            {winner.mint}
          </a>
        </dd>
      </div>
      <div>
        <dt>Against gold</dt>
        <dd>
          {gapSentence(winner.trackingGap)} Gold is {formatUsd(pick.reference.usdPerTroyOunce)} an ounce.
        </dd>
      </div>
      <div>
        <dt>Control</dt>
        <dd>
          {canFreeze === false
            ? "Nobody can freeze this token, including its issuer."
            : canFreeze === true
              ? "The company that issues this can freeze stolen tokens. Most regulated gold issuers keep that power; Aurly shows it rather than hiding it."
              : "Most regulated gold issuers keep the power to freeze stolen tokens; Aurly shows this rather than hiding it."}
        </dd>
      </div>
    </dl>
  );
}
