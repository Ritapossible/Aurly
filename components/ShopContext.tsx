"use client";

/**
 * The shop's live state and actions, shared by every section of the page: the pick (refreshed
 * every minute), the wallet's holdings, the browser purchase record, and the buy / sell flow.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import type { ApiError, HoldingsResponse, PickResponse, SwapResponse } from "@/lib/api";
import { costBasisFor, readLedger, recordBuy, recordSell, type Ledger } from "@/lib/client/ledger";
import { confirm, explainError, signAndSend } from "@/lib/client/transactions";
import { readCurrency, readGoal, writeCurrency, writeGoal } from "@/lib/client/goal";
import { currencyForLocales, formatMoney, type FxResponse } from "@/lib/currency";
import { DEMO_GOAL, DEMO_GRAMS, DEMO_WALLET, isWalletAddress } from "@/lib/demo";
import { toBaseUnits, gramsToTokens } from "@/lib/units";
import type { SellPreview } from "@/lib/swap";
import { sampleGoalFor, type Goal } from "@/lib/goals";

export type Direction = "buy" | "sell";

export type Phase =
  | { kind: "idle" }
  | { kind: "preparing"; direction: Direction }
  | { kind: "signing"; direction: Direction }
  | { kind: "confirming"; direction: Direction }
  | { kind: "done"; direction: Direction; signature: string; grams: number; usd: number; warning: string | null }
  | { kind: "error"; message: string };

export type SellPreviewState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; preview: SellPreview }
  | { kind: "error"; message: string };

export interface Owned {
  rows: HoldingsResponse["gold"];
  grams: number;
  worth: number;
  paid: number | null;
}

interface ShopState {
  data: PickResponse | null;
  loadError: string | null;
  owned: Owned | null;
  hasGold: boolean;
  phase: Phase;
  busy: boolean;
  stepUsd: number;
  connected: boolean;
  lowUsdc: boolean;
  lowSol: boolean;
  collapseActive: boolean;
  trade(direction: Direction): Promise<void>;
  refreshPick(): Promise<void>;
  /** The saver's goal (Ada's in the example), or null. */
  goal: Goal | null;
  setGoal(goal: Goal | null): void;
  /** The display currency and its rate per US dollar (1 for USD, or while rates load). */
  currency: string;
  setCurrency(code: string): void;
  fxReady: boolean;
  /** A US-dollar amount in the display currency. */
  money(usd: number): string;
  /** True while showing the read-only example instead of a connected wallet. */
  demo: boolean;
  /** The real wallet shown read-only in the sample, or null for the illustrated example. */
  demoWallet: string | null;
  /** A live quote for selling the sample wallet's gold: the sell screen, without a transaction. */
  sellPreview: SellPreviewState;
  previewSell(): Promise<void>;
  startDemo(): void;
  endDemo(): void;
  connectWallet(): void;
}

const MIN_SOL_FOR_FEES = 0.003;
const REFRESH_MS = 60_000;
const FX_REFRESH_MS = 10 * 60_000;

const ShopContext = createContext<ShopState | null>(null);

export function useShop(): ShopState {
  const value = useContext(ShopContext);
  if (!value) throw new Error("useShop must be used inside <ShopProvider>");
  return value;
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = (await response.json().catch(() => ({ error: `Request failed (${response.status})` }))) as T | ApiError;
  if (!response.ok) throw new Error((body as ApiError).error ?? `Request failed (${response.status})`);
  return body as T;
}

export function ShopProvider({ initial, children }: { initial: PickResponse | null; children: ReactNode }) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const { setVisible } = useWalletModal();
  const [data, setData] = useState<PickResponse | null>(initial);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [holdings, setHoldings] = useState<HoldingsResponse | null>(null);
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [collapseActive, setCollapseActive] = useState(false);
  const [goal, setGoalState] = useState<Goal | null>(null);
  const [currency, setCurrencyState] = useState("USD");
  const [fx, setFx] = useState<FxResponse | null>(null);
  const [demo, setDemo] = useState(false);
  const [demoWallet, setDemoWallet] = useState<string | null>(DEMO_WALLET);
  const [sellPreview, setSellPreview] = useState<SellPreviewState>({ kind: "idle" });
  const [demoHoldings, setDemoHoldings] = useState<HoldingsResponse | null>(null);

  // Browser-only state, read after the first render so server and client markup match.
  useEffect(() => {
    setGoalState(readGoal());
    setCurrencyState(readCurrency() ?? currencyForLocales(navigator.languages ?? [navigator.language]));
    const params = new URLSearchParams(window.location.search);
    const asked = params.get("wallet");
    if (isWalletAddress(asked)) {
      setDemoWallet(asked);
      setDemo(true);
    } else if (params.get("demo") === "1") {
      setDemo(true);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const load = () =>
      getJson<FxResponse>("/api/fx")
        .then((body) => alive && setFx(body))
        .catch(() => {
          /* Prices fall back to US dollars. */
        });
    void load();
    const timer = setInterval(load, FX_REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    setSellPreview({ kind: "idle" });
    if (!demo || !demoWallet) return;
    getJson<HoldingsResponse>(`/api/holdings?wallet=${demoWallet}`)
      .then(setDemoHoldings)
      .catch(() => setDemoHoldings(null));
  }, [demo, demoWallet]);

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
  const owned = useMemo<Owned | null>(() => {
    if (demo) {
      const usdPerGram = data?.pick.reference.usdPerGram ?? 0;
      if (demoHoldings) {
        const rows = demoHoldings.gold;
        const grams = rows.reduce((sum, row) => sum + row.grams, 0);
        return { rows, grams, worth: grams * usdPerGram, paid: null };
      }
      if (demoWallet) return null; // still reading the real wallet
      return { rows: [], grams: DEMO_GRAMS, worth: DEMO_GRAMS * usdPerGram, paid: null };
    }
    if (!holdings) return null;
    const mints = new Set<string>(ledger?.entries.map((e) => e.mint) ?? []);
    if (winner) mints.add(winner.mint);
    const rows = holdings.gold.filter((row) => mints.has(row.mint));
    const grams = rows.reduce((sum, row) => sum + row.grams, 0);
    const worth = rows.reduce((sum, row) => sum + row.worthUsd, 0);
    return { rows, grams, worth, paid: ledger ? costBasisFor(ledger, grams) : null };
  }, [holdings, ledger, winner, demo, demoWallet, demoHoldings, data]);

  const stepUsd = data?.stepUsd ?? 10;
  const busy = phase.kind === "preparing" || phase.kind === "signing" || phase.kind === "confirming";

  const connectWallet = useCallback(() => {
    setDemo(false);
    setVisible(true);
  }, [setVisible]);

  const trade = useCallback(
    async (direction: Direction) => {
      if (demo) {
        connectWallet();
        return;
      }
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
          request = { wallet: address, direction, mint: row.mint, amount: row.amount };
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
        const entry = {
          signature: sent.signature,
          mint: swap.mint,
          grams: swap.grams,
          usd: direction === "buy" ? swap.usdIn : swap.usdOut,
          at: new Date().toISOString(),
        };
        setLedger(direction === "buy" ? recordBuy(address, entry) : recordSell(address, entry));
        setPhase({
          kind: "done",
          direction,
          signature: sent.signature,
          grams: swap.grams,
          usd: entry.usd,
          warning: swap.warning,
        });
        await refreshHoldings();
      } catch (error) {
        setPhase({ kind: "error", message: explainError(error) });
      }
    },
    [demo, connectWallet, wallet, address, setVisible, stepUsd, owned, winner, connection, refreshHoldings],
  );

  const setGoal = useCallback((next: Goal | null) => {
    writeGoal(next);
    setGoalState(next);
  }, []);

  const setCurrency = useCallback((code: string) => {
    writeCurrency(code);
    setCurrencyState(code);
  }, []);

  const rate = fx?.rates[currency];
  const shownCurrency = rate ? currency : "USD";
  const money = useCallback(
    (usd: number) => formatMoney(usd, shownCurrency, rate ?? 1),
    [shownCurrency, rate],
  );

  const startDemo = useCallback(() => {
    setDemo(true);
    document.getElementById("top")?.scrollIntoView({ behavior: "smooth" });
  }, []);
  const endDemo = useCallback(() => setDemo(false), []);

  const previewSell = useCallback(async () => {
    if (!winner) return;
    // The real wallet's own balance when there is one; otherwise the example's grams in base units.
    const row = demoHoldings?.gold.find((g) => g.mint === winner.mint) ?? demoHoldings?.gold[0];
    const mint = row?.mint ?? winner.mint;
    const amount = row
      ? row.amount
      : toBaseUnits(gramsToTokens(DEMO_GRAMS, winner.unit), winner.decimals).toString();
    setSellPreview({ kind: "loading" });
    try {
      const preview = await getJson<SellPreview>(`/api/quote/sell?mint=${mint}&amount=${amount}`);
      setSellPreview({ kind: "ready", preview });
    } catch (error) {
      setSellPreview({ kind: "error", message: explainError(error) });
    }
  }, [winner, demoHoldings]);

  const value: ShopState = {
    data,
    loadError,
    owned,
    hasGold: owned !== null && owned.grams > 0,
    phase,
    busy,
    stepUsd,
    connected: wallet.connected,
    lowUsdc: !demo && holdings !== null && holdings.usdc < stepUsd,
    lowSol: !demo && holdings !== null && holdings.sol < MIN_SOL_FOR_FEES,
    collapseActive,
    trade,
    refreshPick,
    goal: demo ? (demoWallet ? (owned ? sampleGoalFor(owned.grams) : null) : DEMO_GOAL) : goal,
    setGoal,
    currency: shownCurrency,
    setCurrency,
    fxReady: fx !== null,
    money,
    demo,
    demoWallet: demo ? demoWallet : null,
    sellPreview,
    previewSell,
    startDemo,
    endDemo,
    connectWallet,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function phaseLabel(phase: Phase, direction: Direction): string | null {
  if (!("direction" in phase) || phase.direction !== direction || phase.kind === "done") return null;
  if (phase.kind === "preparing") return "Checking the price…";
  if (phase.kind === "signing") return "Confirm in your wallet…";
  return "Settling on Solana…";
}
