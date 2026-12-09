"use client";

import { useEffect } from "react";

/** Plain answers to the questions a careful first-time buyer (or judge) asks. */

const ITEMS: Array<{ id: string; q: string; a: React.ReactNode }> = [
  {
    id: "faq-real",
    q: "Is this real gold?",
    a: (
      <>
        Aurly buys the one Solana token that passes every check today: Tether Gold (XAUt0). Each token stands for one
        troy ounce of allocated physical gold, according to its issuer, Tether (TG Commodities). Aurly buys fractions of
        it, so ten dollars buys a few hundredths of a gram. The issuer, the mint and who can freeze it are listed under{" "}
        <a href="#transparency">Show the facts</a>.
      </>
    ),
  },
  {
    id: "faq-who-holds",
    q: "Who holds my gold?",
    a: (
      <>
        You do. Aurly prepares the swap; your own wallet signs it, and the gold lands in that wallet. There is no Aurly
        account and no Aurly balance, so there is nothing here for anyone to freeze, lose or move. The token&apos;s
        issuer can freeze tokens, as most real-asset issuers can; Aurly shows that fact rather than hiding it.
      </>
    ),
  },
  {
    id: "faq-sell",
    q: "Can I sell any time?",
    a: (
      <>
        Yes. Sell sends the gold back to USDC through Jupiter in one transaction. Selling is never blocked; if the price
        on offer is noticeably below gold&apos;s, Aurly says so before you sign.
      </>
    ),
  },
  {
    id: "faq-usdc",
    q: "I don't have USDC yet. How do I start?",
    a: (
      <>
        You need USDC on the Solana network, plus a little SOL (about a dollar) for network fees. Two common ways: buy
        both inside a wallet app such as Phantom or Solflare, where card purchases are offered in your country; or
        withdraw USDC and SOL from an exchange you already use, choosing the Solana network. Then connect that wallet
        here.
      </>
    ),
  },
  {
    id: "faq-goal",
    q: "Where is my goal kept?",
    a: (
      <>
        Only in this browser. Your goal, saving day and currency never leave your device. Your gold is read from
        Solana, so it is always right on any device; only the goal needs setting again.
      </>
    ),
  },
  {
    id: "faq-oro",
    q: "Why not ORO GOLD?",
    a: (
      <>
        ORO GOLD is real, allocated gold, and its issuer also runs optional staking and leasing for yield. Aurly buys
        the ounce with nothing attached. That is a choice, not a price, and the list below says so.
      </>
    ),
  },
  {
    id: "faq-change",
    q: "What if Tether Gold stops passing the checks?",
    a: (
      <>
        Then Aurly stops buying it and buys whichever token passes, or nothing if none does. The check runs again before
        every purchase. Gold you already own stays yours and can still be sold here.
      </>
    ),
  },
  {
    id: "faq-physical",
    q: "Can I get the physical gold?",
    a: (
      <>
        Redeeming for metal is handled by the issuer, for large amounts and verified customers. At paperclip sizes, the
        way out is selling back to USDC.
      </>
    ),
  },
  {
    id: "faq-advice",
    q: "Is this investment advice?",
    a: (
      <>
        No. Gold&apos;s price goes down as well as up, and you can get back less than you put in. Tokenized gold may not
        be offered where you live; check the issuer&apos;s terms.
      </>
    ),
  },
];

/** Opens the answer a link points at (for example "How to get USDC" → #faq-usdc). */
function useOpenFromHash() {
  useEffect(() => {
    const open = () => {
      const target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
      if (target instanceof HTMLDetailsElement) target.open = true;
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
}

export function Faq() {
  useOpenFromHash();
  return (
    <section id="faq" className="section" aria-labelledby="faq-title">
      <p className="eyebrow">A few things worth knowing</p>
      <h2 id="faq-title" className="section-title">
        Questions, answered plainly.
      </h2>
      <div className="faq">
        {ITEMS.map((item) => (
          <details key={item.id} id={item.id} className="faq-item">
            <summary className="faq-question">{item.q}</summary>
            <div className="faq-answer">{item.a}</div>
          </details>
        ))}
      </div>
    </section>
  );
}
