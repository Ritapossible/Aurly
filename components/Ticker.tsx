import type { ReactNode } from "react";
import { ATTRIBUTION } from "@/lib/constants";
import { formatUsd } from "@/lib/pick/copy";

/** The announcement strip: gold's live price and where it comes from. */
export function Ticker({
  usdPerTroyOunce,
  usdPerGram,
  checkedAt,
  stale,
  localGram = null,
  extra = null,
}: {
  usdPerTroyOunce: number | null;
  usdPerGram: number | null;
  checkedAt: string | null;
  stale: boolean;
  /** The gram price in the visitor's currency, when it isn't US dollars. */
  localGram?: string | null;
  extra?: ReactNode;
}) {
  return (
    <aside className="ticker" aria-label="Gold price">
      <span className={stale ? "ticker-dot ticker-dot-stale" : "ticker-dot"} aria-hidden="true" />
      {usdPerTroyOunce === null || usdPerGram === null ? (
        <span role="status">Checking gold&apos;s price…</span>
      ) : (
        <span role="status">
          Gold {formatUsd(usdPerTroyOunce)} an ounce · {formatUsd(usdPerGram)} a gram
          {localGram && ` (${localGram})`}
          {stale && checkedAt ? ` · checked ${minutesAgo(checkedAt)}` : " · live"}
        </span>
      )}
      {extra}
      <a className="ticker-source" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
        {ATTRIBUTION}
      </a>
    </aside>
  );
}

function minutesAgo(iso: string): string {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return minutes === 1 ? "a minute ago" : `${minutes} minutes ago`;
}
