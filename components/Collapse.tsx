"use client";

import { useEffect, useState } from "react";
import type { PickResult } from "@/lib/pick/types";

const SEEN_KEY = "aurly.collapse.v1";
/** About eight seconds in all, however many tokens are named; never slower than 900 ms a line. */
const TOTAL_MS = 8_000;
const MAX_STEP_MS = 900;

/**
 * "Which gold?" — the dust in one counted line, then each real-looking product with the rule it
 * failed, then the survivor. Plays in full the first time a browser sees a given pick (about
 * eight seconds); after that it says "Still <name>." with the full list one tap away.
 * It never blocks the wallet prompt: it's shown beside the transaction being prepared.
 */
export function Collapse({ pick, active }: { pick: PickResult; active: boolean }) {
  const winner = pick.winner;
  const [mode, setMode] = useState<"full" | "short" | null>(null);

  useEffect(() => {
    if (!active || !winner) return;
    const seen = window.localStorage.getItem(SEEN_KEY);
    setMode(seen === winner.mint ? "short" : "full");
    window.localStorage.setItem(SEEN_KEY, winner.mint);
  }, [active, winner]);

  if (!active || !winner || mode === null) return null;

  if (mode === "short") {
    return (
      <div className="collapse collapse-short" aria-live="polite">
        <p>
          Still {winner.name}.{" "}
          <button type="button" className="link" onClick={() => setMode("full")}>
            Why
          </button>
        </p>
      </div>
    );
  }

  const rows = pick.rejected;
  const step = Math.min(MAX_STEP_MS, TOTAL_MS / (rows.length + 2));
  return (
    <div className="collapse" aria-live="polite">
      <p className="label collapse-title">[ which gold? ]</p>
      <ol className="collapse-list">
        <li className="collapse-row collapse-dust" style={{ animationDelay: "0ms" }}>
          {pick.dust.line}
        </li>
        {rows.map((row, i) => (
          <li key={row.mint} className="collapse-row" style={{ animationDelay: `${Math.round((i + 1) * step)}ms` }}>
            <span className="collapse-name">{row.name}</span>
            <span className="collapse-reason">{row.reason}</span>
          </li>
        ))}
        <li className="collapse-row collapse-winner" style={{ animationDelay: `${Math.round((rows.length + 1) * step)}ms` }}>
          <span className="collapse-name">{winner.name}</span>
          <span className="collapse-reason">
            {pick.rankingIdle ? "The only one left standing." : "The most gold for your money."}
          </span>
        </li>
      </ol>
    </div>
  );
}
