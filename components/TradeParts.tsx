"use client";

/** Trade status and the sell form, shared by the app screen. */
import { useState } from "react";
import { formatPercent } from "@/lib/pick/copy";
import { formatGrams } from "@/lib/goals";
import { explorerTx } from "@/lib/explorer";
import { phaseLabel, SELL_FRACTIONS, useShop, type Phase } from "./ShopContext";

export function PhaseNote({ phase }: { phase: Phase }) {
  const { money, recheck } = useShop();
  if (phase.kind === "error") {
    return (
      <p className="note note-error" role="alert">
        {phase.message}
        {phase.signature && (
          <>
            {" "}
            <a href={explorerTx(phase.signature)} target="_blank" rel="noreferrer">
              View transaction
            </a>
          </>
        )}
      </p>
    );
  }
  if (phase.kind === "unknown") {
    return (
      <p className="note note-pending" role="status">
        Sent, but Solana hasn&apos;t confirmed it yet. It may still go through, so check before trying again.{" "}
        <a href={explorerTx(phase.signature)} target="_blank" rel="noreferrer">
          View transaction
        </a>{" "}
        <button type="button" className="link-button" disabled={phase.checking} onClick={() => void recheck()}>
          {phase.checking ? "Checking…" : "Check again"}
        </button>
      </p>
    );
  }
  if (phase.kind !== "done") return null;
  if (phase.recipient) return <GiftSent phase={phase} recipient={phase.recipient} />;
  const verb = phase.direction === "buy" ? "Bought" : "Sold";
  return (
    <p className="note note-success" role="status">
      {verb} {formatGrams(phase.grams)} of gold for {money(phase.usd)}.{" "}
      <a href={explorerTx(phase.signature)} target="_blank" rel="noreferrer">
        View transaction
      </a>
      {phase.warning && <span className="note-warning"> {phase.warning}</span>}
    </p>
  );
}

/** A gift landed: say where, and offer a link the recipient can open to see their gold. */
function GiftSent({ phase, recipient }: { phase: Extract<Phase, { kind: "done" }>; recipient: string }) {
  const { money } = useShop();
  const [copied, setCopied] = useState(false);
  const link = `/app?wallet=${recipient}`;
  const copy = () => {
    void navigator.clipboard
      ?.writeText(`${window.location.origin}${link}`)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  };
  return (
    <p className="note note-success" role="status">
      Sent about {formatGrams(phase.grams)} of gold to {shortAddress(recipient)} for {money(phase.usd)}.{" "}
      <a href={explorerTx(phase.signature)} target="_blank" rel="noreferrer">
        View transaction
      </a>{" "}
      · <a href={link}>See their gold</a> ·{" "}
      <button type="button" className="link-button" onClick={copy}>
        {copied ? "Link copied" : "Copy link to send them"}
      </button>
    </p>
  );
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

const FRACTION_LABEL: Record<(typeof SELL_FRACTIONS)[number], string> = { 0.25: "25%", 0.5: "50%", 1: "All" };

/**
 * Selling: choose which gold and how much, see a live quote for exactly that, then confirm.
 * Nothing is sold by the first tap. In the sample, confirming asks for a wallet instead.
 */
export function SellForm() {
  const { sell, sellRows, setSell, trade, demo, connectWallet, money, busy, phase } = useShop();
  if (sellRows.length === 0) {
    return (
      <div className="trade-empty">
        <p className="trade-empty-title">No gold to sell yet</p>
        <p className="trade-empty-text">Gold you buy here shows up in this tab, ready to sell back to USDC at any time.</p>
      </div>
    );
  }
  if (!sell) return <p className="trade-muted">Getting a live price…</p>;
  const row = sellRows.find((r) => r.mint === sell.mint);
  const q = sell.quote;
  const signing = phaseLabel(phase, "sell");
  return (
    <>
      {sellRows.length > 1 && (
        <div className="trade-field">
          <span className="trade-label">Gold</span>
          <div className="chip-row" role="group" aria-label="Which gold">
            {sellRows.map((r) => (
              <button
                key={r.mint}
                type="button"
                className={`chip${r.mint === sell.mint ? " chip-on" : ""}`}
                aria-pressed={r.mint === sell.mint}
                disabled={busy}
                onClick={() => setSell({ mint: r.mint })}
              >
                {r.symbol} · {formatGrams(r.grams)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="trade-box">
        <div className="trade-box-head">
          <span className="trade-label">You sell</span>
          {row && <span className="trade-balance">Holding {formatGrams(row.grams)}</span>}
        </div>
        <p className="trade-amount">{row ? formatGrams(row.grams * sell.fraction) : "—"}</p>
        <div className="chip-row" role="group" aria-label="How much">
          {SELL_FRACTIONS.map((f) => (
            <button
              key={f}
              type="button"
              className={`chip${f === sell.fraction ? " chip-on" : ""}`}
              aria-pressed={f === sell.fraction}
              disabled={busy}
              onClick={() => setSell({ fraction: f })}
            >
              {FRACTION_LABEL[f]}
            </button>
          ))}
        </div>
      </div>

      <div className="trade-box trade-box-out">
        <span className="trade-label">You get</span>
        <p className="trade-amount" aria-live="polite">
          {q.kind === "ready" ? `$${q.preview.usdOut.toFixed(2)}` : q.kind === "loading" ? "…" : "—"}
          <span className="trade-unit">USDC</span>
        </p>
        {q.kind === "ready" && <p className="trade-sub">About {money(q.preview.usdOut)}</p>}
      </div>

      {q.kind === "error" && (
        <p className="note note-error" role="alert">
          {q.message}
        </p>
      )}
      {q.kind === "ready" && (
        <dl className="trade-details">
          <div>
            <dt>Price vs gold</dt>
            <dd>{q.preview.cost > 0.00005 ? `${formatPercent(q.preview.cost)} below` : "At gold's price"}</dd>
          </div>
          <div>
            <dt>Route</dt>
            <dd>Jupiter, live quote</dd>
          </div>
        </dl>
      )}
      {q.kind === "ready" && q.preview.warning && <p className="note-warning">{q.preview.warning}</p>}

      {demo ? (
        <button type="button" className="button button-primary trade-submit" onClick={connectWallet}>
          Connect a wallet to sell
        </button>
      ) : (
        <button
          type="button"
          className="button button-primary trade-submit"
          disabled={q.kind !== "ready" || busy}
          onClick={() => void trade("sell")}
        >
          {signing ?? (q.kind === "ready" ? `Sell ${formatGrams(q.preview.grams)}` : "Sell")}
        </button>
      )}
    </>
  );
}
