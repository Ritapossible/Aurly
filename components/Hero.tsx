"use client";

import { formatPercent, ownedSentence, paperclipShare } from "@/lib/pick/copy";
import { formatGrams } from "@/lib/goals";
import { DEMO_NAME, DEMO_PLACE } from "@/lib/demo";
import { explorerAccount, explorerTx } from "@/lib/explorer";
import { Collapse } from "./Collapse";
import { Paperclip } from "./Paperclip";
import { phaseLabel, useShop, type Phase } from "./ShopContext";

export function Hero() {
  const shop = useShop();
  const { data, owned, hasGold, phase, busy, stepUsd, connected, lowUsdc, lowSol, loadError, demo, demoWallet, goal, money } =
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
                disabled={!hasGold || shop.sellPreview.kind === "loading"}
                onClick={() => void shop.previewSell()}
              >
                <span className="button-kicker">Live quote, nothing signed</span>
                <span className="button-main">{shop.sellPreview.kind === "loading" ? "Getting a price…" : "Sell it"}</span>
              </button>
            </>
          ) : data ? (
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

        {demo && <SellPreviewNote />}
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
      {verb} {formatGrams(phase.grams)} of gold for ${phase.usd.toFixed(2)}.{" "}
      <a href={explorerTx(phase.signature)} target="_blank" rel="noreferrer">
        View transaction
      </a>
      {phase.warning && <span className="note-warning"> {phase.warning}</span>}
    </p>
  );
}

/** The sell screen for the sample wallet: a live quote and what would happen, with no transaction. */
function SellPreviewNote() {
  const { sellPreview, money, connectWallet } = useShop();
  if (sellPreview.kind === "idle" || sellPreview.kind === "loading") return null;
  if (sellPreview.kind === "error") {
    return (
      <p className="note note-error" role="alert">
        {sellPreview.message}
      </p>
    );
  }
  const p = sellPreview.preview;
  const gap = p.cost > 0.00005 ? `${formatPercent(p.cost)} below gold's price` : "at gold's price";
  return (
    <div className="sell-preview" role="status">
      <p className="sell-preview-title">
        Selling {formatGrams(p.grams)} now returns {money(p.usdOut)}
      </p>
      <p className="sell-preview-text">
        ${p.usdOut.toFixed(2)} in USDC, {gap}, from a live Jupiter quote. In your own wallet this is one transaction
        you sign; Aurly never holds the gold or the money.
      </p>
      {p.warning && <p className="note-warning">{p.warning}</p>}
      <button type="button" className="link-button" onClick={connectWallet}>
        Connect a wallet to do it for real
      </button>
    </div>
  );
}
