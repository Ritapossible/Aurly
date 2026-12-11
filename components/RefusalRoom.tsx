"use client";

import { useState } from "react";
import { USDC_MINT } from "@/lib/constants";

/** A fixed wallet address with no funds and no key held anywhere: refusals happen before any wallet matters. */
const SAMPLE_WALLET = "3angQAEigABCGEgGTq8MQnjz2mUT3qnxUNiLAXwcRweW";
/** A token named "Gold" on Solana, priced at a fraction of a cent: one of the look-alikes the pick rejects. */
const LOOKALIKE_GOLD = "Eh36AX4m5CwyCHHcAy95oWRop2EMYVJbLQq7q77hsX9N";

interface Attempt {
  id: string;
  title: string;
  why: string;
  body: Record<string, unknown>;
}

const ATTEMPTS: Attempt[] = [
  {
    id: "lookalike",
    title: "Buy a look-alike “Gold” token",
    why: "The client never chooses what to buy. Only the token that passed every check can be bought.",
    body: { wallet: SAMPLE_WALLET, direction: "buy", usd: 10, mint: LOOKALIKE_GOLD },
  },
  {
    id: "not-gold",
    title: "Sell something that isn't gold",
    why: "Sell accepts only the allocated-gold tokens in the policy file.",
    body: { wallet: SAMPLE_WALLET, direction: "sell", mint: USDC_MINT, amount: "1000000" },
  },
  {
    id: "too-big",
    title: "Buy $5,000 in one go",
    why: "Each buy is between $1 and $500, so one mistake can't empty a wallet.",
    body: { wallet: SAMPLE_WALLET, direction: "buy", usd: 5000 },
  },
];

type Result = { status: number; message: string } | { error: string };

/** Sends real requests the server must refuse, and shows exactly what it answered. */
export function RefusalRoom() {
  const [results, setResults] = useState<Record<string, Result>>({});
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    const next: Record<string, Result> = {};
    for (const attempt of ATTEMPTS) {
      try {
        const response = await fetch("/api/swap", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(attempt.body),
        });
        const json = (await response.json().catch(() => ({}))) as { error?: string };
        next[attempt.id] = { status: response.status, message: json.error ?? "(no message)" };
      } catch {
        next[attempt.id] = { error: "The request didn't reach the server." };
      }
      setResults({ ...next });
    }
    setRunning(false);
  };

  return (
    <div className="refusals">
      <ol className="refusal-list">
        {ATTEMPTS.map((attempt) => {
          const result = results[attempt.id];
          const refused = result && "status" in result && result.status >= 400 && result.status < 500;
          return (
            <li key={attempt.id} className="refusal">
              <div>
                <p className="refusal-title">{attempt.title}</p>
                <p className="refusal-why">{attempt.why}</p>
              </div>
              <p className={`refusal-result${result ? (refused ? " is-refused" : " is-unexpected") : ""}`} aria-live="polite">
                {!result
                  ? "Not run yet"
                  : "error" in result
                    ? result.error
                    : `${refused ? "Refused" : "Unexpected"} · HTTP ${result.status} · “${result.message}”`}
              </p>
            </li>
          );
        })}
      </ol>
      <button type="button" className="button button-white" onClick={() => void run()} disabled={running}>
        {running ? "Running…" : "Run these against the live server"}
      </button>
      <p className="muted">
        These are real requests to <code>/api/swap</code> from your browser, for a fixed, empty sample wallet. The checks
        that can&apos;t be triggered from outside (a transaction paid by someone else, a second signer, a pre-signed
        transaction, a quote that differs from the request) are covered by the tests in <code>tests/swap.test.ts</code>.
      </p>
    </div>
  );
}
