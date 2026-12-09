"use client";

import { formatPercent, formatUsd, ownedSentence, paperclipShare } from "@/lib/pick/copy";
import { explorerTx } from "@/lib/explorer";
import { Collapse } from "./Collapse";
import { Paperclip } from "./Paperclip";
import { phaseLabel, useShop, type Phase } from "./ShopContext";

export function Hero() {
  const shop = useShop();
  const { data, owned, hasGold, phase, busy, stepUsd, connected, lowUsdc, lowSol, loadError } = shop;
  const winner = data?.pick.winner ?? null;

  // The headline never carries a number, so it can't go stale; live figures sit in the stats row.
  let headline: string;
  let sub: string;
  if (!data && loadError) {
    headline = "Real gold, one paperclip at a time.";
    sub = loadError;
  } else if (hasGold && owned) {
    headline = ownedSentence(owned.grams);
    sub =
      `That's ${owned.grams.toFixed(4)} g, worth ${formatUsd(owned.worth)} right now.` +
      (owned.paid !== null ? ` You paid ${formatUsd(owned.paid)}.` : "");
  } else if (data && !winner) {
    headline = "No gold token passes every check right now.";
    sub = "Nothing can be bought until one does. The list below says why each was turned down.";
  } else {
    headline = "Real gold, one paperclip at a time.";
    sub =
      "A paperclip weighs about a gram. Fill one with real, allocated gold, ten dollars at a time, and sell it back whenever you like.";
  }

  const share = hasGold && owned ? paperclipShare(owned.grams) : 0;

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow">Tokenized gold on Solana</p>
        <h1 id="hero-title" className="hero-title">
          {headline}
        </h1>
        <p className="hero-sub">{sub}</p>

        <div className="hero-actions">
          {data ? (
            <>
              <button
                type="button"
                className="button button-primary button-large"
                disabled={!winner || busy || (connected && lowUsdc)}
                onClick={() => void shop.trade("buy")}
              >
                <span className="button-kicker">{hasGold ? "Add to it" : `Start with $${stepUsd}`}</span>
                <span className="button-main">{phaseLabel(phase, "buy") ?? (hasGold ? `Add $${stepUsd}` : "Fill it")}</span>
              </button>
              {hasGold ? (
                <button
                  type="button"
                  className="button button-dark button-large"
                  disabled={busy}
                  onClick={() => void shop.trade("sell")}
                >
                  <span className="button-kicker">Back to USDC</span>
                  <span className="button-main">{phaseLabel(phase, "sell") ?? "Sell it"}</span>
                </button>
              ) : (
                <a className="button button-dark button-large" href="#which-gold">
                  <span className="button-kicker">How we choose</span>
                  <span className="button-main">Which gold?</span>
                </a>
              )}
            </>
          ) : (
            loadError && (
              <button type="button" className="button button-primary button-large" onClick={() => void shop.refreshPick()}>
                <span className="button-main">Try again</span>
              </button>
            )
          )}
        </div>

        {data && winner && (
          <dl className="stats">
            <div>
              <dt>Gold, per gram</dt>
              <dd>{formatUsd(data.pick.reference.usdPerGram, { cents: false })}</dd>
            </div>
            <div>
              <dt>${stepUsd} fills</dt>
              <dd>{formatPercent(paperclipShare(winner.step.gramsOut))}</dd>
            </div>
            <div>
              <dt>Tokens checked</dt>
              <dd>{data.pick.candidates}</dd>
            </div>
          </dl>
        )}

        <PhaseNote phase={phase} />
        {connected && lowUsdc && phase.kind !== "done" && (
          <p className="note">You need ${stepUsd} of USDC on Solana in this wallet.</p>
        )}
        {connected && lowSol && <p className="note">You also need a little SOL in this wallet for network fees.</p>}
        {data && loadError && <p className="note">{loadError}</p>}

        {data && winner && <Collapse pick={data.pick} active={shop.collapseActive} />}
      </div>

      <div className="hero-visual">
        <div className="hero-glow" aria-hidden="true" />
        <Paperclip share={share} label={hasGold && owned ? ownedSentence(owned.grams) : "A paperclip, about a gram"} />
        <p className="hero-visual-caption">
          {hasGold && owned ? `${owned.grams.toFixed(4)} g of 1 g` : "1 paperclip ≈ 1 gram"}
        </p>
      </div>
    </section>
  );
}

function PhaseNote({ phase }: { phase: Phase }) {
  if (phase.kind === "error") {
    return (
      <p className="note note-error" role="alert">
        {phase.message}
      </p>
    );
  }
  if (phase.kind !== "done") return null;
  const verb = phase.direction === "buy" ? "Bought" : "Sold";
  return (
    <p className="note note-success" role="status">
      {verb} {phase.grams.toFixed(4)} g of gold for {formatUsd(phase.usd)}.{" "}
      <a href={explorerTx(phase.signature)} target="_blank" rel="noreferrer">
        View transaction
      </a>
      {phase.warning && <span className="note-warning"> {phase.warning}</span>}
    </p>
  );
}
