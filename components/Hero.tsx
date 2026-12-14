"use client";

import { formatPercent, ownedSentence, paperclipShare } from "@/lib/pick/copy";
import { formatGrams } from "@/lib/goals";
import { DEMO_NAME, DEMO_PLACE } from "@/lib/demo";
import Link from "next/link";
import { explorerAccount } from "@/lib/explorer";
import { Collapse } from "./Collapse";
import { Paperclip } from "./Paperclip";
import { useShop } from "./ShopContext";

export function Hero() {
  const shop = useShop();
  const { data, owned, hasGold, stepUsd, connected, loadError, demo, demoWallet, goal, money } = shop;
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
      "A paperclip weighs about a gram. Fill one with real, allocated gold, a few dollars at a time, and sell it back whenever you like.";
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
          {data ? (
            <>
              <Link className="button button-primary button-large" href={demo ? "/app?demo=1" : "/app"}>
                <span className="button-kicker">{hasGold ? "Add to it or sell" : "Start from $1"}</span>
                <span className="button-main">Launch app</span>
              </Link>
              <a className="button button-dark button-large" href="#which-gold">
                <span className="button-kicker">How we choose</span>
                <span className="button-main">Which gold?</span>
              </a>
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
            <a className="link-button" href="/app?demo=1">
              See it with a sample wallet
            </a>{" "}
            or{" "}
            <a className="link-button" href="/proof#test-run">
              run a test buy on mainnet
            </a>{" "}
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
