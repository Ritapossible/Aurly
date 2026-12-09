"use client";

import Link from "next/link";
import { formatPercent, formatUsd, paperclipShare } from "@/lib/pick/copy";
import { DrawerFacts } from "./Drawer";
import { Paperclip } from "./Paperclip";
import { phaseLabel, useShop } from "./ShopContext";

/** "How it works": four large cards, each one thing the shop does, with its action. */
export function Features() {
  const shop = useShop();
  const { data, hasGold, busy, connected, stepUsd, phase } = shop;
  const winner = data?.pick.winner ?? null;
  if (!data) return null;

  return (
    <section id="how" className="section" aria-labelledby="how-title">
      <h2 id="how-title" className="section-title section-title-center">
        How it works
      </h2>

      <div className="cards">
        <article className="card card-dark">
          <div className="card-body">
            <p className="label">[001]</p>
            <h3 className="card-title">Fill a paperclip</h3>
            <p className="card-text">
              Ten dollars of USDC buys real, allocated gold. Your wallet signs every trade; this site never holds your
              money.
            </p>
            <div className="card-actions">
              <button
                type="button"
                className="button button-primary"
                disabled={!winner || busy}
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: "smooth" });
                  void shop.trade("buy");
                }}
              >
                {phaseLabel(phase, "buy") ?? (hasGold ? `Add $${stepUsd}` : "Fill it")}
              </button>
            </div>
          </div>
          <div className="card-visual card-visual-clip">
            {winner && (
              <>
                <Paperclip share={paperclipShare(winner.step.gramsOut)} label="One ten-dollar fill" />
                <p className="label">[ ${stepUsd} = {winner.step.gramsOut.toFixed(4)} g ]</p>
              </>
            )}
          </div>
        </article>

        <article className="card card-green">
          <div className="card-body">
            <p className="label label-dark">[002]</p>
            <h3 className="card-title">Sell back any time</h3>
            <p className="card-text">
              Straight back to USDC in one tap. Selling is never blocked, and if the price is poor, you&apos;re told
              plainly.
            </p>
            <div className="card-actions">
              <button
                type="button"
                className="button button-black"
                disabled={busy || (connected && !hasGold)}
                onClick={() => void shop.trade("sell")}
              >
                {phaseLabel(phase, "sell") ?? (!connected ? "Connect wallet" : hasGold ? "Sell it" : "Nothing to sell yet")}
              </button>
            </div>
          </div>
          {winner && (
            <div className="card-visual card-visual-figures">
              <p>
                <span className="figure">{formatPercent(Math.max(0, winner.step.buyCost))}</span>
                <span className="figure-label">to buy, over gold&apos;s price</span>
              </p>
              <p>
                <span className="figure">{formatPercent(Math.max(0, winner.step.sellCost))}</span>
                <span className="figure-label">to sell straight back</span>
              </p>
            </div>
          )}
        </article>

        <article className="card card-ink">
          <div className="card-body">
            <p className="label">[003]</p>
            <h3 className="card-title">What you&apos;re actually buying</h3>
            <p className="card-text">
              {winner
                ? `${winner.name}, issued by ${winner.issuer}. Gold is ${formatUsd(data.pick.reference.usdPerTroyOunce)} an ounce right now.`
                : "No token passes every check right now."}
            </p>
            {winner && (
              <details className="card-details">
                <summary className="button button-outline">Show the facts</summary>
                <DrawerFacts data={data} />
              </details>
            )}
          </div>
        </article>

        <article className="card card-blue">
          <div className="card-body">
            <p className="label label-light">[004]</p>
            <h3 className="card-title">Every claim, checked</h3>
            <p className="card-text">
              The proof page lists every token checked and every real trade made here, with its status on Solana. The
              same check runs from a terminal.
            </p>
            <div className="card-actions">
              <Link className="button button-white" href="/proof">
                Open the proof
              </Link>
            </div>
          </div>
          <div className="card-visual card-visual-terminal" aria-hidden="true">
            <pre>
              <span className="terminal-prompt">$</span> npm run verify{"\n"}
              <span className="terminal-dim">{data.pick.candidates} tokens called gold</span>
              {"\n"}
              <span className="terminal-dim">{data.pick.rejected.length} named and turned down</span>
              {"\n"}
              {winner ? (
                <span className="terminal-ok">✓ {winner.symbol} {winner.name}</span>
              ) : (
                <span className="terminal-dim">no token passes</span>
              )}
            </pre>
          </div>
        </article>
      </div>
    </section>
  );
}
