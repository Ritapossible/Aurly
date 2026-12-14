"use client";

import { useState } from "react";
import type { TestRunResponse } from "@/lib/test-run";
import { explorerAccount } from "@/lib/explorer";

const AMOUNTS = [1, 10, 25, 100];

type State =
  | { phase: "idle" }
  | { phase: "running" }
  | { phase: "done"; run: TestRunResponse }
  | { phase: "error"; message: string };

const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

/**
 * The whole buy path, run on mainnet for a public wallet that already holds USDC: no wallet to
 * connect, nothing signed or sent. The same request agents can make at GET /api/test-run.
 */
export function TestRun({ compact = false }: { compact?: boolean }) {
  const [usd, setUsd] = useState(10);
  const [gift, setGift] = useState(false);
  const [state, setState] = useState<State>({ phase: "idle" });

  const run = async () => {
    setState({ phase: "running" });
    try {
      const response = await fetch(`/api/test-run?usd=${usd}${gift ? "&gift=1" : ""}`, { cache: "no-store" });
      const json = (await response.json().catch(() => ({}))) as TestRunResponse & { error?: string };
      if (!response.ok) setState({ phase: "error", message: json.error ?? `The server answered ${response.status}.` });
      else setState({ phase: "done", run: json });
    } catch {
      setState({ phase: "error", message: "The request didn't reach the server. Try again." });
    }
  };

  return (
    <div className="refusals test-run">
      {!compact && (
        <p className="refusal-why">
          Runs everything a real buy does (the live pick, a Jupiter quote, the transaction checks and a simulation on
          Solana mainnet) for a large public wallet that already holds USDC. No wallet to connect: nobody signs, nothing
          is sent, no money moves.
        </p>
      )}
      <div className="chip-row" role="group" aria-label="Test amount">
        {AMOUNTS.map((amount) => (
          <button
            key={amount}
            type="button"
            className={`chip${usd === amount ? " chip-on" : ""}`}
            onClick={() => setUsd(amount)}
            disabled={state.phase === "running"}
          >
            ${amount}
          </button>
        ))}
      </div>
      <label className="test-run-gift">
        <input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} disabled={state.phase === "running"} />
        As a gift to a second wallet
      </label>
      <button type="button" className="button button-white" onClick={() => void run()} disabled={state.phase === "running"}>
        {state.phase === "running" ? "Running on mainnet…" : `Run a $${usd} test ${gift ? "gift" : "buy"}, no wallet`}
      </button>

      {state.phase === "error" && (
        <p className="refusal-result is-unexpected" role="status">
          {state.message}
        </p>
      )}

      {state.phase === "done" && (
        <div className="test-run-result" aria-live="polite">
          <ol className="refusal-list">
            {state.run.steps.map((step) => (
              <li key={step.name} className="refusal">
                <p className="refusal-title">{step.name}</p>
                <p className="refusal-result is-refused">{step.result}</p>
              </li>
            ))}
          </ol>
          <p className="refusal-why">
            Simulated for{" "}
            <a href={explorerAccount(state.run.standIn)} target="_blank" rel="noreferrer" className="mono">
              {short(state.run.standIn)}
            </a>
            {state.run.recipient && (
              <>
                {" "}
                with the gold going to{" "}
                <a href={explorerAccount(state.run.recipient)} target="_blank" rel="noreferrer" className="mono">
                  {short(state.run.recipient)}
                </a>
              </>
            )}
            , public wallets Aurly has no key to. Gold&apos;s price: Data by CoinGecko API.
          </p>
        </div>
      )}

      {!compact && (
        <p className="refusal-why">
          For agents: <code>GET /api/test-run?usd=10</code> (add <code>&amp;gift=1</code> for a gift) returns the same
          steps as JSON.
        </p>
      )}
    </div>
  );
}
