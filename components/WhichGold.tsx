"use client";

import { formatUsd } from "@/lib/pick/copy";
import { explorerToken } from "@/lib/explorer";
import { useShop } from "./ShopContext";

/** Every token called gold, and the rule each one failed. Numbered, in the policy's order. */
export function WhichGold() {
  const { data } = useShop();
  if (!data) return null;
  const { pick } = data;
  const passing = pick.survivors.length;
  const n = (i: number) => `[${String(i).padStart(3, "0")}]`;

  return (
    <section id="which-gold" className="section" aria-labelledby="which-gold-title">
      <p className="label">[ which gold? ]</p>
      <h2 id="which-gold-title" className="section-title">
        {pick.candidates} Solana tokens call themselves gold.{" "}
        {passing === 0 ? "None passes today." : passing === 1 ? "One passes." : `${passing} pass.`}
      </h2>
      <p className="section-sub">
        {pick.dust.line} The rest are listed by name, with the rule each one failed.
      </p>

      <ol className="numbered">
        {pick.rejected.map((row, i) => (
          <li key={row.mint} className="numbered-item">
            <span className="label numbered-index">{n(i + 1)}</span>
            <div>
              <h3 className="numbered-title">
                {row.name} <span className="numbered-symbol">{row.symbol}</span>
              </h3>
              <p className="numbered-text">{row.reason}</p>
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
            <span className="label numbered-index">[ ✓ ]</span>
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

      {pick.rankingIdle && (
        <p className="section-note">
          If more than one token passed, the one giving the most gold per dollar would win. Today only one passes, so
          that rule decided nothing.
        </p>
      )}
    </section>
  );
}
