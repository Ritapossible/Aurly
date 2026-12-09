import { ATTRIBUTION } from "@/lib/constants";
import { formatUsd } from "@/lib/pick/copy";

/** The announcement strip: gold's live price and where it comes from. */
export function Ticker({
  usdPerTroyOunce,
  usdPerGram,
  checkedAt,
  stale,
}: {
  usdPerTroyOunce: number | null;
  usdPerGram: number | null;
  checkedAt: string | null;
  stale: boolean;
}) {
  return (
    <div className="ticker" role="status">
      <span className={stale ? "ticker-dot ticker-dot-stale" : "ticker-dot"} aria-hidden="true" />
      {usdPerTroyOunce === null || usdPerGram === null ? (
        <span>Checking gold&apos;s price…</span>
      ) : (
        <span>
          Gold {formatUsd(usdPerTroyOunce)} an ounce · {formatUsd(usdPerGram)} a gram
          {stale && checkedAt ? ` · checked ${minutesAgo(checkedAt)}` : " · live"}
        </span>
      )}
      <a className="ticker-source" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
        {ATTRIBUTION}
      </a>
    </div>
  );
}

function minutesAgo(iso: string): string {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return minutes === 1 ? "a minute ago" : `${minutes} minutes ago`;
}
