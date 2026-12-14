"use client";

/**
 * The app: one card to buy or sell real gold, and a card with what the wallet holds. The landing
 * page explains and proves; this page only trades.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { formatPercent, paperclipShare } from "@/lib/pick/copy";
import { formatGrams } from "@/lib/goals";
import { DEMO_NAME, DEMO_PLACE } from "@/lib/demo";
import { explorerAccount } from "@/lib/explorer";
import { ATTRIBUTION, MAX_BUY_USD, MIN_BUY_USD } from "@/lib/constants";
import { TestRun } from "./TestRun";
import { parseBuyAmount } from "@/lib/blink";
import { Paperclip } from "./Paperclip";
import { phaseLabel, TRADE_STATUS_ID, useShop } from "./ShopContext";
import { PhaseNote, SellForm, shortAddress } from "./TradeParts";
import { isWalletAddress } from "@/lib/demo";
import { useNoWallet } from "./WalletButton";

const PRESETS = [10, 25, 50, 100];
type Tab = "buy" | "sell";

export function AppScreen() {
  const shop = useShop();
  const { data, loadError, demo, demoWallet, sellRows, sell, openSell, closeSell, phase } = shop;
  const [tab, setTab] = useState<Tab>("buy");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "sell") setTab("sell");
  }, []);

  // The sell tab always shows a live quote for the chosen gold.
  useEffect(() => {
    if (tab === "sell" && !sell && sellRows.length > 0) openSell();
    if (tab === "buy" && sell) closeSell();
  }, [tab, sell, sellRows, openSell, closeSell]);

  return (
    <div className="app-shell">
      {demo && (
        <div className="demo-banner app-banner" role="status">
          {demoWallet ? (
            <p>
              <strong>Sample wallet</strong>{" "}
              <a className="mono" href={explorerAccount(demoWallet)} target="_blank" rel="noreferrer">
                {demoWallet.slice(0, 4)}…{demoWallet.slice(-4)}
              </a>
              , read-only and live from Solana. Nothing can be signed here.
            </p>
          ) : (
            <p>
              <strong>Sample wallet.</strong> {DEMO_NAME} in {DEMO_PLACE}. Her grams are an example; prices and quotes are
              live. Nothing can be signed here.
            </p>
          )}
          <button type="button" className="link-button" onClick={shop.endDemo}>
            Close
          </button>
        </div>
      )}

      <div className="app-grid">
        <section className="trade-card" aria-labelledby="trade-title">
          <h1 id="trade-title" className="sr-only">
            Buy or sell gold
          </h1>
          <div className="trade-tabs" role="tablist" aria-label="Buy or sell">
            {(["buy", "sell"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                id={`tab-${t}`}
                aria-selected={tab === t}
                aria-controls="trade-panel"
                className={`trade-tab${tab === t ? " trade-tab-on" : ""}`}
                disabled={shop.busy}
                onClick={() => setTab(t)}
              >
                {t === "buy" ? "Buy" : "Sell"}
              </button>
            ))}
          </div>

          <div id="trade-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="trade-panel">
            {!data ? (
              loadError ? (
                <div className="trade-empty">
                  <p className="trade-empty-title">The gold check is unavailable</p>
                  <p className="trade-empty-text">{loadError}</p>
                  <button type="button" className="button button-outline" onClick={() => void shop.refreshPick()}>
                    Try again
                  </button>
                </div>
              ) : (
                <p className="trade-muted">Checking every Solana token called gold…</p>
              )
            ) : tab === "buy" ? (
              <BuyForm />
            ) : (
              <SellForm />
            )}
          </div>

          <div id={TRADE_STATUS_ID} className="trade-status">
            <PhaseNote phase={phase} />
          </div>
        </section>

        <HoldingCard />
      </div>

      <p className="app-footnote">
        Non-custodial: Aurly prepares each transaction, checks it in a test run, and your wallet signs it. Nothing is held
        here. <Link href="/proof">See the proof</Link>
      </p>
    </div>
  );
}

function BuyForm() {
  const shop = useShop();
  const { data, buyUsd, setBuyUsd, balances, connected, demo, money, busy, phase, stepUsd, giftTo, setGiftTo, walletAddress } = shop;
  const [text, setText] = useState(String(buyUsd));
  const [gifting, setGifting] = useState(false);
  const [giftText, setGiftText] = useState("");
  const winner = data?.pick.winner ?? null;

  // A link such as /buy?amount=10 (the calendar reminder's) arrives here with the amount preselected.
  useEffect(() => {
    const usd = parseBuyAmount(new URLSearchParams(window.location.search).get("amount"));
    if (usd === null) return;
    setText(String(usd));
    setBuyUsd(usd);
  }, [setBuyUsd]);

  if (!data || !winner) {
    return (
      <div className="trade-empty">
        <p className="trade-empty-title">Nothing can be bought right now</p>
        <p className="trade-empty-text">
          No gold token passes every check at the moment. <Link href="/#which-gold">See why</Link>
        </p>
      </div>
    );
  }

  const amount = Number(text);
  const valid = Number.isFinite(amount) && amount >= MIN_BUY_USD && amount <= MAX_BUY_USD;
  const tooMuch = valid && balances !== null && balances.usdc < amount;
  const grams = valid ? (winner.step.gramsOut * amount) / stepUsd : 0;
  const signing = phaseLabel(phase, "buy");
  const giftAddress = giftText.trim();
  const giftProblem = !gifting
    ? null
    : giftAddress === ""
      ? "empty"
      : !isWalletAddress(giftAddress)
        ? "That doesn't look like a Solana wallet address."
        : giftAddress === walletAddress
          ? "That's your own wallet. Turn off the gift to buy for yourself."
          : null;

  const chooseGift = (on: boolean, value = giftText) => {
    setGifting(on);
    setGiftText(value);
    const address = value.trim();
    setGiftTo(on && isWalletAddress(address) && address !== walletAddress ? address : null);
  };

  const choose = (value: string) => {
    const clean = value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    setText(clean);
    const n = Number(clean);
    if (Number.isFinite(n) && n >= MIN_BUY_USD && n <= MAX_BUY_USD) setBuyUsd(n);
  };

  let action: { label: string; onClick: () => void; disabled: boolean };
  if (demo) action = { label: "Connect a wallet to buy", onClick: shop.connectWallet, disabled: false };
  else if (!connected) action = { label: "Connect wallet", onClick: shop.connectWallet, disabled: false };
  else if (!valid) action = { label: `Enter $${MIN_BUY_USD} to $${MAX_BUY_USD}`, onClick: () => {}, disabled: true };
  else if (tooMuch) action = { label: "Not enough USDC", onClick: () => {}, disabled: true };
  else if (gifting && giftProblem) action = { label: "Add their wallet address", onClick: () => {}, disabled: true };
  else
    action = {
      label: signing ?? (gifting ? `Send ${formatGrams(grams)} of gold` : `Buy ${formatGrams(grams)} of gold`),
      onClick: () => void shop.trade("buy"),
      disabled: !shop.canBuy || busy || (gifting && giftTo === null),
    };

  return (
    <>
      <div className="trade-box">
        <div className="trade-box-head">
          <label className="trade-label" htmlFor="buy-amount">
            You pay
          </label>
          {balances && (
            <button
              type="button"
              className="trade-balance trade-balance-button"
              disabled={busy || balances.usdc < MIN_BUY_USD}
              onClick={() => choose(String(Math.min(MAX_BUY_USD, Math.floor(balances.usdc * 100) / 100)))}
            >
              Balance ${balances.usdc.toFixed(2)}
            </button>
          )}
        </div>
        <div className="trade-input-row">
          <span className="trade-currency" aria-hidden="true">
            $
          </span>
          <input
            id="buy-amount"
            className="trade-input"
            inputMode="decimal"
            size={6}
            autoComplete="off"
            value={text}
            disabled={busy}
            aria-describedby="buy-limits"
            onChange={(e) => choose(e.target.value)}
          />
          <span className="trade-unit">USDC</span>
        </div>
        <div className="chip-row" role="group" aria-label="Quick amounts">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={`chip${valid && amount === p ? " chip-on" : ""}`}
              aria-pressed={valid && amount === p}
              disabled={busy}
              onClick={() => choose(String(p))}
            >
              ${p}
            </button>
          ))}
        </div>
      </div>

      <div className="gift">
        <label className="gift-toggle">
          <input type="checkbox" checked={gifting} disabled={busy} onChange={(e) => chooseGift(e.target.checked)} />
          Send it to someone else
        </label>
        {gifting && (
          <div className="trade-field">
            <label className="trade-label" htmlFor="gift-address">
              Their Solana wallet address
            </label>
            <input
              id="gift-address"
              className="gift-input"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Paste their address"
              value={giftText}
              disabled={busy}
              aria-invalid={giftProblem !== null && giftProblem !== "empty"}
              aria-describedby="gift-help"
              onChange={(e) => chooseGift(true, e.target.value)}
            />
            {giftProblem && giftProblem !== "empty" ? (
              <p className="gift-error" role="alert">
                {giftProblem}
              </p>
            ) : (
              giftTo && <p className="gift-to">Sending to {shortAddress(giftTo)}. Check that it matches theirs.</p>
            )}
            <p id="gift-help" className="trade-muted">
              The gold goes straight to their wallet and is theirs to keep or sell. Gold sent to a wrong address can&apos;t
              be brought back. If they&apos;ve never held {winner.symbol}, your wallet also pays about 0.002 SOL to open their gold account.
            </p>
          </div>
        )}
      </div>

      <div className="trade-box trade-box-out">
        <span className="trade-label">{gifting ? "They get about" : "You get about"}</span>
        <p className="trade-amount" aria-live="polite">
          {valid ? formatGrams(grams) : "—"}
          <span className="trade-unit">of gold</span>
        </p>
        <p className="trade-sub">
          {winner.name} ({winner.symbol}) · worth about {money(valid ? amount : 0)}
        </p>
      </div>

      <dl className="trade-details">
        <div>
          <dt>Gold price</dt>
          <dd>
            {money(data.pick.reference.usdPerGram)} a gram ·{" "}
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
              {ATTRIBUTION}
            </a>
          </dd>
        </div>
        <div>
          <dt>Cost over gold</dt>
          <dd>{formatPercent(Math.max(0, winner.step.buyCost))} · never more than 1%</dd>
        </div>
        <div>
          <dt>Why this gold</dt>
          <dd>
            1 of {data.pick.candidates} passed every check · <Link href="/#which-gold">See</Link>
          </dd>
        </div>
      </dl>

      <button type="button" className="button button-primary trade-submit" disabled={action.disabled} onClick={action.onClick}>
        {action.label}
      </button>
      {!connected && !demo && <NoWalletHelp />}
      {!connected && <TestRunToggle />}
      <p id="buy-limits" className="trade-muted">
        ${MIN_BUY_USD} to ${MAX_BUY_USD} per buy, paid in USDC on Solana. You also need a little SOL for the network fee.
      </p>
      {connected && balances && balances.sol < 0.003 && (
        <p className="note">This wallet needs a little SOL for network fees.</p>
      )}
      {connected && balances && balances.usdc < MIN_BUY_USD && (
        <p className="note">
          This wallet has no USDC on Solana yet. <Link href="/#faq-usdc">How to get USDC</Link>
        </p>
      )}
    </>
  );
}

function NoWalletHelp() {
  const noWallet = useNoWallet();
  if (!noWallet) return null;
  return (
    <p className="trade-muted">
      No Solana wallet in this browser. <a href="/#faq-wallet">How to get one</a> or{" "}
      <a href="/app?demo=1">try without a wallet</a>.
    </p>
  );
}

function HoldingCard() {
  const { owned, hasGold, goal, money, connected, demo, connectWallet, data } = useShop();
  const grams = owned?.grams ?? 0;
  const progress = goal && goal.grams > 0 ? Math.min(1, grams / goal.grams) : null;
  const showing = connected || demo;
  return (
    <aside className="holding-card" aria-labelledby="holding-title">
      <div className="holding-head">
        <h2 id="holding-title" className="holding-title">
          {demo ? "Sample gold" : "Your gold"}
        </h2>
        {hasGold && <span className="holding-worth">{money(owned!.worth)}</span>}
      </div>
      <div className="holding-visual">
        <Paperclip share={hasGold ? paperclipShare(grams) : 0} label={hasGold ? `${formatGrams(grams)} of gold` : "An empty paperclip"} />
      </div>
      {!showing ? (
        <>
          <p className="holding-grams">Connect to see your gold</p>
          <p className="trade-muted">A paperclip weighs about a gram. Yours fills as you buy.</p>
          <button type="button" className="button button-outline holding-connect" onClick={connectWallet}>
            Connect wallet
          </button>
          <NoWalletHelp />
        </>
      ) : (
        <>
          <p className="holding-grams">{formatGrams(grams)}</p>
          <p className="trade-muted">
            {hasGold
              ? owned!.paid !== null
                ? `You paid ${money(owned!.paid)}`
                : grams >= 1
                  ? `About ${grams.toFixed(1)} paperclips of gold`
                  : `About ${formatPercent(paperclipShare(grams))} of a paperclip`
              : "Nothing yet. Your first buy starts filling the paperclip."}
          </p>
          {goal && progress !== null && (
            <div className="holding-goal">
              <div className="holding-goal-row">
                <span>{goal.label}</span>
                <span>
                  {formatGrams(grams)} / {formatGrams(goal.grams)}
                </span>
              </div>
              <div className="holding-bar" role="progressbar" aria-label="Goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                <span style={{ width: `${progress * 100}%` }} />
              </div>
            </div>
          )}
          {!goal && data && (
            <Link className="holding-link" href="/#goals">
              Set a saving goal
            </Link>
          )}
          {hasGold && (
            <p className="trade-muted">
              Worth at gold&apos;s price ·{" "}
              <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
                {ATTRIBUTION}
              </a>
            </p>
          )}
        </>
      )}
    </aside>
  );
}

/** No wallet? Run the whole buy on mainnet for a public wallet instead: nothing signed or sent. */
function TestRunToggle() {
  const [open, setOpen] = useState(false);
  return (
    <div className="test-run-toggle">
      <button type="button" className="link-button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {open ? "Hide the test run" : "No wallet? Run a test buy on mainnet"}
      </button>
      {open && (
        <>
          <p className="trade-muted">
            The same checks and simulation as a real buy, for a large public wallet that holds USDC. Nobody signs, nothing
            is sent.
          </p>
          <TestRun compact />
        </>
      )}
    </div>
  );
}
