"use client";

import { formatPercent, ownedSentence, paperclipShare } from "@/lib/pick/copy";
import { formatGrams } from "@/lib/goals";
import { DEMO_NAME, DEMO_PLACE } from "@/lib/demo";
import { explorerAccount, explorerTx } from "@/lib/explorer";
import { Collapse } from "./Collapse";
import { Paperclip } from "./Paperclip";
import { phaseLabel, SELL_FRACTIONS, TRADE_STATUS_ID, useShop, type Phase } from "./ShopContext";

export function Hero() {
  const shop = useShop();
  const { data, owned, hasGold, phase, busy, stepUsd, connected, lowUsdc, lowSol, loadError, demo, demoWallet, goal, money, canBuy } =
    shop;
  const owner = demoWallet ? "This wallet" : DEMO_NAME;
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
      `That's ${formatGrams(owned.grams)}, worth ${money(owned.worth)} right now.` +
      (owned.paid !== null ? ` You paid ${money(owned.paid)}.` : "") +
      (goal ? ` Goal: ${goal.label.toLowerCase()}, ${formatGrams(goal.grams)}.` : "");
    if (demo) headline = headline.replace(/^You own/, `${owner} owns`);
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
    <section id="top" className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        {demo && (
          <div className="demo-banner" role="status">
            {demoWallet ? (
              <p>
                <strong>Sample wallet</strong>{" "}
                <a className="mono" href={explorerAccount(demoWallet)} target="_blank" rel="noreferrer">
                  {demoWallet.slice(0, 4)}…{demoWallet.slice(-4)}
                </a>
                , read-only and live from Solana. Nothing can be bought or signed here.
              </p>
            ) : (
              <p>
                <strong>Sample wallet.</strong> {DEMO_NAME} in {DEMO_PLACE}, saving for a ring. Her grams are an example;
                prices and the sell quote are live. Nothing can be bought or signed here.
              </p>
            )}
            <button type="button" className="link-button" onClick={shop.endDemo}>
              Close
            </button>
          </div>
        )}
        <p className="eyebrow">Tokenized gold on Solana</p>
        <h1 id="hero-title" className="hero-title">
          {headline}
        </h1>
        <p className="hero-sub">{sub}</p>

        <div className="hero-actions">
          {data && demo ? (
            <>
              <button type="button" className="button button-primary button-large" onClick={shop.connectWallet}>
                <span className="button-kicker">Your own goal</span>
                <span className="button-main">Start yours</span>
              </button>
              <button
                type="button"
                className="button button-dark button-large"
                disabled={shop.sellRows.length === 0}
                onClick={() => shop.openSell()}
              >
                <span className="button-kicker">Live quote, nothing signed</span>
                <span className="button-main">Sell it</span>
              </button>
            </>
          ) : data ? (
            <>
              <button
                type="button"
                className="button button-primary button-large"
                disabled={!canBuy}
                onClick={() => void shop.trade("buy")}
              >
                <span className="button-kicker">{hasGold ? "Add to it" : `Start with $${stepUsd}`}</span>
                <span className="button-main">{phaseLabel(phase, "buy") ?? (hasGold ? `Add $${stepUsd}` : "Fill it")}</span>
              </button>
              {hasGold ? (
                <button
                  type="button"
                  className="button button-dark button-large"
                  disabled={busy || shop.sellRows.length === 0}
                  onClick={() => shop.openSell()}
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

        {data && !demo && !connected && !hasGold && (
          <p className="hero-alt">
            <button type="button" className="link-button" onClick={shop.startDemo}>
              See it with a sample wallet
            </button>{" "}
            · no wallet or money needed
          </p>
        )}

        <p className="hero-promise">
          No Aurly account. Nobody here can touch your gold: it goes from your wallet to your wallet.
        </p>

        {data && winner && (
          <dl className="stats">
            <div>
              <dt>Gold, per gram</dt>
              <dd>{money(data.pick.reference.usdPerGram)}</dd>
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

        {/* Every trade, from any button on the page, reports here; buttons scroll it into view. */}
        <div id={TRADE_STATUS_ID} className="trade-status">
          <SellPanelView />
          <PhaseNote phase={phase} />
          {connected && lowUsdc && phase.kind !== "done" && (
            <p className="note">
              You need ${stepUsd} of USDC on Solana in this wallet. <a href="#faq-usdc">How to get USDC</a>
            </p>
          )}
          {connected && lowSol && <p className="note">You also need a little SOL in this wallet for network fees.</p>}
          {data && loadError && <p className="note">{loadError}</p>}

          {data && winner && <Collapse pick={data.pick} active={shop.collapseActive} />}
        </div>
      </div>

      <div className="hero-visual">
        <div className="hero-glow" aria-hidden="true" />
        <Paperclip share={share} label={hasGold && owned ? ownedSentence(owned.grams) : "A paperclip, about a gram"} />
        <p className="hero-visual-caption">
          {hasGold && owned
            ? goal
              ? `${formatGrams(owned.grams)} of ${formatGrams(goal.grams)}`
              : `${formatGrams(owned.grams)} saved`
            : "1 paperclip ≈ 1 gram"}
        </p>
      </div>
    </section>
  );
}

function PhaseNote({ phase }: { phase: Phase }) {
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

const FRACTION_LABEL: Record<(typeof SELL_FRACTIONS)[number], string> = { 0.25: "A quarter", 0.5: "Half", 1: "All" };

/**
 * The sell screen: choose which gold and how much, see a live quote for exactly that, then
 * confirm. Nothing is sold by the first tap. In the sample, confirming asks for a wallet instead.
 */
function SellPanelView() {
  const { sell, sellRows, setSell, closeSell, trade, demo, connectWallet, money, busy, phase } = useShop();
  if (!sell) return null;
  const row = sellRows.find((r) => r.mint === sell.mint);
  const q = sell.quote;
  const signing = phaseLabel(phase, "sell");
  return (
    <div className="sell-panel" role="region" aria-label="Sell gold">
      <div className="sell-panel-head">
        <p className="sell-panel-title">Sell back to USDC</p>
        <button type="button" className="link-button" onClick={closeSell} disabled={busy}>
          Cancel
        </button>
      </div>
      {sellRows.length > 1 && (
        <div className="sell-choice" role="group" aria-label="Which gold">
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
      )}
      <div className="sell-choice" role="group" aria-label="How much">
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
            {row ? ` · ${formatGrams(row.grams * f)}` : ""}
          </button>
        ))}
      </div>
      {q.kind === "loading" && <p className="sell-panel-text">Getting a live price…</p>}
      {q.kind === "error" && (
        <p className="note note-error" role="alert">
          {q.message}
        </p>
      )}
      {q.kind === "ready" && (
        <>
          <p className="sell-panel-quote" aria-live="polite">
            {formatGrams(q.preview.grams)} returns about {money(q.preview.usdOut)}
          </p>
          <p className="sell-panel-text">
            ${q.preview.usdOut.toFixed(2)} in USDC,{" "}
            {q.preview.cost > 0.00005 ? `${formatPercent(q.preview.cost)} below gold's price` : "at gold's price"}, from a
            live Jupiter quote. You sign one transaction; the gold leaves your wallet and USDC arrives in it.
          </p>
          {q.preview.warning && <p className="note-warning">{q.preview.warning}</p>}
        </>
      )}
      <div className="sell-panel-actions">
        {demo ? (
          <button type="button" className="button button-white" onClick={connectWallet}>
            Connect a wallet to do it for real
          </button>
        ) : (
          <button
            type="button"
            className="button button-white"
            disabled={q.kind !== "ready" || busy}
            onClick={() => void trade("sell")}
          >
            {signing ?? `Sell ${q.kind === "ready" ? formatGrams(q.preview.grams) : ""}`}
          </button>
        )}
      </div>
    </div>
  );
}
