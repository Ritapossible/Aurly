"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import type { ApiError, HoldingsResponse, PickResponse, SwapResponse } from "@/lib/api";
import { formatUsd, ownedSentence, paperclipShare } from "@/lib/pick/copy";
import { costBasisFor, readLedger, recordBuy, recordSell, type Ledger } from "@/lib/client/ledger";
import { confirm, explainError, signAndSend } from "@/lib/client/transactions";
import { explorerTx } from "@/lib/explorer";
import { Paperclip } from "./Paperclip";
import { Collapse } from "./Collapse";
import { Drawer } from "./Drawer";

type Phase =
  | { kind: "idle" }
  | { kind: "preparing"; direction: "buy" | "sell" }
  | { kind: "signing"; direction: "buy" | "sell" }
  | { kind: "confirming"; direction: "buy" | "sell" }
  | { kind: "done"; direction: "buy" | "sell"; signature: string; grams: number; usd: number }
  | { kind: "error"; message: string };

const MIN_SOL_FOR_FEES = 0.003;
const REFRESH_MS = 60_000;

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = (await response.json()) as T | ApiError;
  if (!response.ok) throw new Error((body as ApiError).error ?? `Request failed (${response.status})`);
  return body as T;
}

export function Shop({ initial }: { initial: PickResponse | null }) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const { setVisible } = useWalletModal();
  const [data, setData] = useState<PickResponse | null>(initial);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [holdings, setHoldings] = useState<HoldingsResponse | null>(null);
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [collapseActive, setCollapseActive] = useState(false);

  const address = wallet.publicKey?.toBase58() ?? null;

  const refreshPick = useCallback(async () => {
    try {
      setData(await getJson<PickResponse>("/api/pick"));
      setLoadError(null);
    } catch (error) {
      setLoadError(explainError(error));
    }
  }, []);

  const refreshHoldings = useCallback(async () => {
    if (!address) return;
    try {
      setHoldings(await getJson<HoldingsResponse>(`/api/holdings?wallet=${address}`));
    } catch {
      /* Holdings are a convenience; the shop still works without them. */
    }
  }, [address]);

  useEffect(() => {
    if (!initial) void refreshPick();
    const timer = setInterval(() => void refreshPick(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [initial, refreshPick]);

  useEffect(() => {
    setHoldings(null);
    setLedger(address ? readLedger(address) : null);
    void refreshHoldings();
  }, [address, refreshHoldings]);

  const winner = data?.pick.winner ?? null;
  // The paperclip counts only gold this shop buys: today's pick, plus anything bought here before.
  const owned = useMemo(() => {
    if (!holdings) return null;
    const mints = new Set<string>(ledger?.entries.map((e) => e.mint) ?? []);
    if (winner) mints.add(winner.mint);
    const rows = holdings.gold.filter((row) => mints.has(row.mint));
    const grams = rows.reduce((sum, row) => sum + row.grams, 0);
    const worth = rows.reduce((sum, row) => sum + row.worthUsd, 0);
    return { rows, grams, worth, paid: ledger ? costBasisFor(ledger, grams) : null };
  }, [holdings, ledger, winner]);

  const busy = phase.kind === "preparing" || phase.kind === "signing" || phase.kind === "confirming";
  const stepUsd = data?.stepUsd ?? 10;
  const lowUsdc = holdings !== null && holdings.usdc < stepUsd;
  const lowSol = holdings !== null && holdings.sol < MIN_SOL_FOR_FEES;

  async function trade(direction: "buy" | "sell") {
    if (direction === "buy") setCollapseActive(true);
    if (!wallet.connected || !address) {
      setVisible(true);
      return;
    }
    setPhase({ kind: "preparing", direction });
    try {
      let request: Record<string, unknown>;
      if (direction === "buy") {
        request = { wallet: address, direction, usd: stepUsd };
      } else {
        const row = owned?.rows.find((g) => g.mint === winner?.mint) ?? owned?.rows[0];
        if (!row) throw new Error("There's no gold in this wallet to sell.");
        request = { wallet: address, direction, mint: row.mint, amount: row.amount, decimals: row.decimals };
      }
      const swap = await getJson<SwapResponse>("/api/swap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
      });
      setPhase({ kind: "signing", direction });
      const sent = await signAndSend(wallet, connection, swap.transaction);
      setPhase({ kind: "confirming", direction });
      await confirm(connection, sent, swap.lastValidBlockHeight);
      const signature = sent.signature;
      const entry = {
        signature,
        mint: swap.mint,
        grams: swap.grams,
        usd: direction === "buy" ? swap.usdIn : swap.usdOut,
        at: new Date().toISOString(),
      };
      setLedger(direction === "buy" ? recordBuy(address, entry) : recordSell(address, entry));
      setPhase({ kind: "done", direction, signature, grams: swap.grams, usd: entry.usd });
      await refreshHoldings();
    } catch (error) {
      setPhase({ kind: "error", message: explainError(error) });
    }
  }

  if (!data) {
    return (
      <section className="shop">
        <Paperclip share={0} label="An empty paperclip" />
        <p className="offer">{loadError ?? "Checking every token called gold…"}</p>
        {loadError && (
          <button type="button" className="primary" onClick={() => void refreshPick()}>
            Try again
          </button>
        )}
      </section>
    );
  }

  const share = owned ? paperclipShare(owned.grams) : 0;
  const hasGold = owned !== null && owned.grams > 0;

  return (
    <section className="shop">
      <Paperclip
        share={hasGold ? share : 0}
        label={hasGold ? ownedSentence(owned.grams) : "A paperclip, about a gram"}
      />

      {hasGold ? (
        <div className="owned">
          <p className="offer">{ownedSentence(owned.grams)}</p>
          <p className="owned-figures">
            Worth {formatUsd(owned.worth)}.
            {owned.paid !== null && <> You paid {formatUsd(owned.paid)}.</>}
          </p>
        </div>
      ) : (
        <p className="offer">{data.offer ?? "No gold token passes every check right now, so nothing can be bought."}</p>
      )}

      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={!winner || busy || (wallet.connected && lowUsdc)}
          onClick={() => void trade("buy")}
        >
          {phaseLabel(phase, "buy") ?? (hasGold ? `Add $${stepUsd}` : "Fill it")}
        </button>
        {hasGold && (
          <button type="button" className="secondary" disabled={busy} onClick={() => void trade("sell")}>
            {phaseLabel(phase, "sell") ?? "Sell back to USDC"}
          </button>
        )}
      </div>

      <Status phase={phase} />
      {wallet.connected && lowUsdc && phase.kind !== "done" && (
        <p className="note">You need ${stepUsd} of USDC on Solana in this wallet.</p>
      )}
      {wallet.connected && lowSol && <p className="note">You also need a little SOL in this wallet for network fees.</p>}
      {loadError && <p className="note">{loadError}</p>}

      {winner && <Collapse pick={data.pick} active={collapseActive} />}

      <Drawer data={data} />
    </section>
  );
}

function phaseLabel(phase: Phase, direction: "buy" | "sell"): string | null {
  if (!("direction" in phase) || phase.direction !== direction || phase.kind === "done") return null;
  if (phase.kind === "preparing") return "Checking the price…";
  if (phase.kind === "signing") return "Confirm in your wallet…";
  return "Settling on Solana…";
}

function Status({ phase }: { phase: Phase }) {
  if (phase.kind === "error") return <p className="note error" role="alert">{phase.message}</p>;
  if (phase.kind !== "done") return null;
  const what =
    phase.direction === "buy"
      ? `Bought ${phase.grams.toFixed(4)} g of gold for ${formatUsd(phase.usd)}.`
      : `Sold ${phase.grams.toFixed(4)} g of gold for ${formatUsd(phase.usd)}.`;
  return (
    <p className="note success" role="status">
      {what}{" "}
      <a href={explorerTx(phase.signature)} target="_blank" rel="noreferrer">
        View transaction
      </a>
    </p>
  );
}
