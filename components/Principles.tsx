"use client";

import { useRef } from "react";

const ITEMS = [
  {
    title: "Your wallet, your gold",
    text: "Every trade goes from your wallet to your wallet. The server builds the transaction; only you sign it.",
    tag: "Ownership",
    tone: "principle-dark",
  },
  {
    title: "The same answer every time",
    text: "No AI picks your gold. Fixed rules, live data, and the full log of what was turned down.",
    tag: "Method",
    tone: "principle-green",
  },
  {
    title: "Priced by CoinGecko",
    text: "Gold's price, every candidate token, CoinGecko's own gold markets and every pool come from the CoinGecko API.",
    tag: "Data",
    tone: "principle-ink",
  },
  {
    title: "Settled on Solana",
    text: "Swaps are routed by Jupiter and settle on Solana mainnet in seconds. Sell back to USDC whenever you like.",
    tag: "Settlement",
    tone: "principle-blue",
  },
];

/** A row of tall cards with the shop's rules, scrolled sideways. */
export function Principles() {
  const track = useRef<HTMLDivElement>(null);
  const scroll = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>(".principle");
    el.scrollBy({ left: direction * ((card?.offsetWidth ?? 300) + 16), behavior: "smooth" });
  };

  return (
    <section className="section" aria-labelledby="principles-title">
      <p className="eyebrow">Why Aurly</p>
      <h2 id="principles-title" className="section-title">
        Gold you can check, in a wallet you control.
      </h2>
      <div className="principles" ref={track} tabIndex={0} aria-label="Principles, scroll sideways">
        {ITEMS.map((item) => (
          <article key={item.title} className={`principle ${item.tone}`}>
            <p className="eyebrow">{item.tag}</p>
            <div className="principle-foot">
              <h3 className="principle-title">{item.title}</h3>
              <p className="principle-text">{item.text}</p>
            </div>
          </article>
        ))}
      </div>
      <div className="principles-nav">
        <button type="button" className="icon-button" aria-label="Previous" onClick={() => scroll(-1)}>
          ←
        </button>
        <button type="button" className="icon-button" aria-label="Next" onClick={() => scroll(1)}>
          →
        </button>
      </div>
    </section>
  );
}
