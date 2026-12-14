"use client";

import { formatUsd } from "@/lib/pick/copy";
import { explorerToken } from "@/lib/explorer";
import { ATTRIBUTION, POLICY } from "@/lib/constants";
import { useShop } from "./ShopContext";
import type { Rejection } from "@/lib/pick/types";

/**
 * How close a rejected token is to passing, for the rules a market can change. Policy
 * rejections are choices and never "close"; look-alikes have no issuer and never pass.
 */
function nextInLine(row: Rejection): { share: number; text: string } | null {
  if (row.stage !== "depth" || row.liquidityUsd === null) return null;
  const share = Math.max(0, Math.min(1, row.liquidityUsd / POLICY.minLiquidityUsd));
  if (share >= 1) return null;
  return {
    share,
    text: `${formatUsd(row.liquidityUsd, { cents: false })} of the ${formatUsd(POLICY.minLiquidityUsd, { cents: false })} of liquidity it needs`,
  };
}

const STAGE_TAG: Record<Rejection["stage"], string> = {
  priced: "Price",
  tracking: "Price",
  issuer: "Issuer",
  policy: "Policy",
  depth: "Liquidity",
  review: "New",
};

/** Every token called gold, and the rule each one failed, in the policy's order. */
export function WhichGold() {
  const { data } = useShop();
  if (!data) return null;
  const { pick } = data;
  const passing = pick.survivors.length;

  return (
    <section id="which-gold" className="section" aria-labelledby="which-gold-title">
      <p className="eyebrow">Which gold?</p>
      <h2 id="which-gold-title" className="section-title">
        {pick.candidates} Solana tokens call themselves gold.{" "}
        {passing === 0 ? "None passes today." : passing === 1 ? "One passes." : `${passing} pass.`}
      </h2>
      <p className="section-sub">
        {pick.dust.line} The rest are listed by name, with the rule each one failed.
      </p>

      <ol className="numbered">
        {pick.rejected.map((row) => (
          <li key={row.mint} className="numbered-item">
            <span className="tag">{STAGE_TAG[row.stage]}</span>
            <div>
              <h3 className="numbered-title">
                {row.name} <span className="numbered-symbol">{row.symbol}</span>
              </h3>
              <p className="numbered-text">{row.reason}</p>
              <NextInLine row={row} />
              <p className="numbered-meta">
                {row.issuer && <>{row.issuer} · </>}
                {row.priceUsd !== null && <>{formatUsd(row.priceUsd)} · </>}
                <a href={explorerToken(row.mint)} target="_blank" rel="noreferrer">
                  mint
                </a>
              </p>
            </div>
          </li>
        ))}
        {pick.survivors.map((s) => (
          <li key={s.mint} className="numbered-item numbered-pass">
            <span className="tag tag-pass">Chosen</span>
            <div>
              <h3 className="numbered-title">
                {s.name} <span className="numbered-symbol">{s.symbol}</span>
              </h3>
              <p className="numbered-text">
                {pick.winner?.mint === s.mint
                  ? pick.rankingIdle
                    ? "The only one left standing."
                    : "The most gold for your money."
                  : "Passes every check."}
              </p>
              <p className="numbered-meta">
                {s.issuer} · {formatUsd(s.priceUsd)} · {formatUsd(s.liquidityUsd)} of liquidity ·{" "}
                <a href={explorerToken(s.mint)} target="_blank" rel="noreferrer">
                  mint
                </a>
              </p>
            </div>
          </li>
        ))}
      </ol>

      <p className="section-note">
        The check runs again before every purchase. A token that gains enough liquidity, or loses it, changes the
        answer here and in what Aurly buys.
      </p>

      {pick.rankingIdle && (
        <p className="section-note">
          If more than one token passed, the one giving the most gold per dollar would win. Today only one passes, so
          that rule decided nothing.
        </p>
      )}

      <p className="section-note">
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
          {ATTRIBUTION}
        </a>
      </p>
    </section>
  );
}

function NextInLine({ row }: { row: Rejection }) {
  const next = nextInLine(row);
  if (!next) return null;
  return (
    <div className="next-in-line">
      <div className="next-in-line-bar" aria-hidden="true">
        <span style={{ width: `${next.share * 100}%` }} />
      </div>
      <p className="next-in-line-text">{next.text}</p>
    </div>
  );
}
