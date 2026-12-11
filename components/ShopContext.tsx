"use client";

/**
 * The shop's live state and actions, shared by every section of the page: the pick (refreshed
 * every minute), the wallet's holdings, the browser purchase record, and the buy / sell flow.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import type { ApiError, HoldingsResponse, PickResponse, SwapResponse } from "@/lib/api";
import { costBasisFor, readLedger, recordBuy, recordSell, type Ledger } from "@/lib/client/ledger";
import {
  actualTrade,
  explainError,
  settle,
  signAndSend,
  signatureOutcome,
  TransactionFailedError,
  TransactionUnknownError,
} from "@/lib/client/transactions";
import { readCurrency, readGoal, writeCurrency, writeGoal } from "@/lib/client/goal";
import { SELL_FRACTIONS, sellAmount, type SellFraction } from "@/lib/client/sell";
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
  | {
      kind: "done";
      direction: Direction;
      signature: string;
      grams: number;
      usd: number;
      warning: string | null;
      /** For a gift, the wallet the gold went to. */
      recipient: string | null;
    }
  /** Sent, but the outcome couldn't be read yet. Never reported as failed: it may still land. */
  | { kind: "unknown"; direction: Direction; signature: string; swap: SwapResponse; checking: boolean }
  | { kind: "error"; message: string; signature?: string };

export type QuoteState =
  | { kind: "loading" }
  | { kind: "ready"; preview: SellPreview }
  | { kind: "error"; message: string };

export type GoldRow = HoldingsResponse["gold"][number];

export { SELL_FRACTIONS, type SellFraction };

/** The sell screen: which gold, how much of it, and a live quote for exactly that. */
export interface SellPanel {
  mint: string;
  fraction: SellFraction;
  quote: QuoteState;
}

export interface Owned {
  rows: GoldRow[];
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
  /** One rule for every buy button on the page. */
  canBuy: boolean;
  collapseActive: boolean;
  /** The connected wallet's address, or null. */
  walletAddress: string | null;
  /** For a gift: the wallet the next buy sends its gold to; null buys for this wallet. */
  giftTo: string | null;
  setGiftTo(address: string | null): void;
  /** The amount the next buy spends, in USD (the app's amount picker; `stepUsd` elsewhere). */
  buyUsd: number;
  setBuyUsd(usd: number): void;
  /** The connected wallet's USDC and SOL, once read. */
  balances: { usdc: number; sol: number } | null;
  /** Buys `buyUsd` of the pick, or sells what the sell panel says. */
  trade(direction: Direction): Promise<void>;
  /** Asks the chain again about a transaction whose outcome wasn't known. */
  recheck(): Promise<void>;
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
  /** Gold that can be sold: the wallet's, or the sample's. */
  sellRows: GoldRow[];
  sell: SellPanel | null;
  openSell(mint?: string): void;
  setSell(change: { mint?: string; fraction?: SellFraction }): void;
  closeSell(): void;
  startDemo(): void;
  endDemo(): void;
  connectWallet(): void;
}

const MIN_SOL_FOR_FEES = 0.003;
const REFRESH_MS = 60_000;
const FX_REFRESH_MS = 10 * 60_000;
/** The server's own limit on preparing a swap is 60 s; give up a little before. */
const SWAP_TIMEOUT_MS = 55_000;
const READ_TIMEOUT_MS = 20_000;
/** Where trade progress, errors and the "Which gold?" sequence are shown. */
export const TRADE_STATUS_ID = "trade-status";

const ShopContext = createContext<ShopState | null>(null);

export function useShop(): ShopState {
  const value = useContext(ShopContext);
  if (!value) throw new Error("useShop must be used inside <ShopProvider>");
  return value;
}

async function getJson<T>(url: string, init?: RequestInit, timeoutMs = READ_TIMEOUT_MS): Promise<T> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  const body = (await response.json().catch(() => ({ error: `Request failed (${response.status})` }))) as T | ApiError;
  if (!response.ok) throw new Error((body as ApiError).error ?? `Request failed (${response.status})`);
  return body as T;
}

function showStatus() {
  document.getElementById(TRADE_STATUS_ID)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
  const [demoHoldings, setDemoHoldings] = useState<HoldingsResponse | null>(null);
  const [sell, setSellState] = useState<SellPanel | null>(null);
  const [buyUsdChoice, setBuyUsd] = useState<number | null>(null);
  const [giftTo, setGiftTo] = useState<string | null>(null);
  const quoteRequest = useRef(0);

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
    setSellState(null);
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
    setSellState(null);
    setLedger(address ? readLedger(address) : null);
    void refreshHoldings();
  }, [address, refreshHoldings]);

  const winner = data?.pick.winner ?? null;
  const usdPerGram = data?.pick.reference.usdPerGram ?? 0;

  // The example saver's gold, as a holding row, so the sample uses the same sell screen.
  const exampleRow = useMemo<GoldRow | null>(() => {
    if (!winner) return null;
    return {
      mint: winner.mint,
      symbol: winner.symbol,
      name: winner.name,
      amount: toBaseUnits(gramsToTokens(DEMO_GRAMS, winner.unit), winner.decimals).toString(),
      decimals: winner.decimals,
      grams: DEMO_GRAMS,
      worthUsd: DEMO_GRAMS * usdPerGram,
    };
  }, [winner, usdPerGram]);

  // The paperclip counts only gold this shop buys: today's pick, plus anything bought here before.
  const owned = useMemo<Owned | null>(() => {
    if (demo) {
      if (demoHoldings) {
        const rows = demoHoldings.gold;
        const grams = rows.reduce((sum, row) => sum + row.grams, 0);
        return { rows, grams, worth: grams * usdPerGram, paid: null };
      }
      if (demoWallet) return null; // still reading the real wallet
      return { rows: exampleRow ? [exampleRow] : [], grams: DEMO_GRAMS, worth: DEMO_GRAMS * usdPerGram, paid: null };
    }
    if (!holdings) return null;
    const mints = new Set<string>(ledger?.entries.map((e) => e.mint) ?? []);
    if (winner) mints.add(winner.mint);
    const rows = holdings.gold.filter((row) => mints.has(row.mint));
    const grams = rows.reduce((sum, row) => sum + row.grams, 0);
    const worth = rows.reduce((sum, row) => sum + row.worthUsd, 0);
    return { rows, grams, worth, paid: ledger ? costBasisFor(ledger, grams) : null };
  }, [holdings, ledger, winner, demo, demoWallet, demoHoldings, exampleRow, usdPerGram]);

  const sellRows = useMemo(() => owned?.rows.filter((row) => BigInt(row.amount) > 0n) ?? [], [owned]);

  const stepUsd = data?.stepUsd ?? 10;
  const buyUsd = buyUsdChoice ?? stepUsd;
  const busy = phase.kind === "preparing" || phase.kind === "signing" || phase.kind === "confirming";
  const lowUsdc = !demo && holdings !== null && holdings.usdc < buyUsd;
  const canBuy = winner !== null && !busy && !(wallet.connected && lowUsdc);

  const connectWallet = useCallback(() => {
    setDemo(false);
    setSellState(null);
    setVisible(true);
  }, [setVisible]);

  /** Fetches a live quote for the panel's choice; a newer choice wins over a slower older answer. */
  const loadQuote = useCallback(
    async (mint: string, fraction: SellFraction) => {
      const row = sellRows.find((r) => r.mint === mint);
      const id = ++quoteRequest.current;
      if (!row) {
        setSellState({ mint, fraction, quote: { kind: "error", message: "There's no gold in this wallet to sell." } });
        return;
      }
      const amount = sellAmount(row, fraction);
      if (amount <= 0n) {
        setSellState({ mint, fraction, quote: { kind: "error", message: "That's too little to sell." } });
        return;
      }
      setSellState({ mint, fraction, quote: { kind: "loading" } });
      try {
        const preview = await getJson<SellPreview>(`/api/quote/sell?mint=${mint}&amount=${amount}`);
        if (id === quoteRequest.current) setSellState({ mint, fraction, quote: { kind: "ready", preview } });
      } catch (error) {
        if (id === quoteRequest.current) setSellState({ mint, fraction, quote: { kind: "error", message: explainError(error) } });
      }
    },
    [sellRows],
  );

  const openSell = useCallback(
    (mint?: string) => {
      const row = sellRows.find((r) => r.mint === mint) ?? sellRows.find((r) => r.mint === winner?.mint) ?? sellRows[0];
      if (!row) return;
      void loadQuote(row.mint, 1);
      showStatus();
    },
    [sellRows, winner, loadQuote],
  );

  const setSell = useCallback(
    (change: { mint?: string; fraction?: SellFraction }) => {
      if (!sell) return;
      void loadQuote(change.mint ?? sell.mint, change.fraction ?? sell.fraction);
    },
    [sell, loadQuote],
  );

  const closeSell = useCallback(() => {
    quoteRequest.current++;
    setSellState(null);
  }, []);

  /** Records a confirmed trade from what the chain says happened, falling back to the quote. */
  const finish = useCallback(
    async (direction: Direction, signature: string, swap: SwapResponse) => {
      if (!address) return;
      const actual = await actualTrade(connection, signature, { mint: swap.mint, symbol: swap.symbol, unit: swap.unit });
      const usd = actual?.usd ?? (direction === "buy" ? swap.usdIn : swap.usdOut);
      if (swap.recipient) {
        // A gift's gold is the recipient's: it never enters this wallet's record or paperclip.
        setPhase({ kind: "done", direction, signature, grams: swap.grams, usd, warning: null, recipient: swap.recipient });
        await refreshHoldings();
        return;
      }
      const grams = actual?.grams ?? swap.grams;
      const entry = { signature, mint: swap.mint, grams, usd, at: new Date().toISOString() };
      setLedger(direction === "buy" ? recordBuy(address, entry) : recordSell(address, entry));
      setPhase({ kind: "done", direction, signature, grams, usd, warning: swap.warning, recipient: null });
      if (direction === "sell") setSellState(null);
      await refreshHoldings();
    },
    [address, connection, refreshHoldings],
  );

  const trade = useCallback(
    async (direction: Direction) => {
      if (demo) {
        connectWallet();
        return;
      }
      showStatus();
      if (direction === "buy") setCollapseActive(true);
      if (!wallet.connected || !address) {
        setVisible(true);
        return;
      }
      let request: Record<string, unknown>;
      if (direction === "buy") {
        request = { wallet: address, direction, usd: buyUsd, ...(giftTo ? { recipient: giftTo } : {}) };
      } else {
        const row = sell ? sellRows.find((r) => r.mint === sell.mint) : undefined;
        if (!sell || !row) {
          openSell();
          return;
        }
        request = { wallet: address, direction, mint: row.mint, amount: sellAmount(row, sell.fraction).toString() };
      }

      setPhase({ kind: "preparing", direction });
      let swap: SwapResponse | null = null;
      let signature: string;
      try {
        swap = await getJson<SwapResponse>(
          "/api/swap",
          { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request) },
          SWAP_TIMEOUT_MS,
        );
        setPhase({ kind: "signing", direction });
        const sent = await signAndSend(wallet, connection, swap.transaction);
        signature = sent.signature;
        setPhase({ kind: "confirming", direction });
        await settle(connection, sent, swap.lastValidBlockHeight);
      } catch (error) {
        // Errors after sending carry the signature and never say "nothing was sent".
        if (error instanceof TransactionUnknownError && swap) {
          setPhase({ kind: "unknown", direction, signature: error.signature, swap, checking: false });
        } else if (error instanceof TransactionFailedError) {
          setPhase({ kind: "error", message: explainError(error), signature: error.signature });
        } else {
          setPhase({ kind: "error", message: explainError(error) });
        }
        return;
      }
      await finish(direction, signature, swap);
    },
    [demo, connectWallet, wallet, address, setVisible, buyUsd, giftTo, sell, sellRows, openSell, connection, finish],
  );

  const recheck = useCallback(async () => {
    if (phase.kind !== "unknown") return;
    const { direction, signature, swap } = phase;
    setPhase({ ...phase, checking: true });
    const outcome = await signatureOutcome(connection, signature);
    if (outcome === "confirmed") await finish(direction, signature, swap);
    else if (outcome === "failed") setPhase({ kind: "error", message: new TransactionFailedError(signature).message, signature });
    else setPhase({ ...phase, checking: false });
  }, [phase, connection, finish]);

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
  const endDemo = useCallback(() => {
    setDemo(false);
    setSellState(null);
  }, []);

  const value: ShopState = {
    data,
    loadError,
    owned,
    hasGold: owned !== null && owned.grams > 0,
    phase,
    busy,
    stepUsd,
    walletAddress: address,
    giftTo,
    setGiftTo,
    buyUsd,
    setBuyUsd,
    balances: !demo && holdings ? { usdc: holdings.usdc, sol: holdings.sol } : null,
    connected: wallet.connected,
    lowUsdc,
    lowSol: !demo && holdings !== null && holdings.sol < MIN_SOL_FOR_FEES,
    canBuy,
    collapseActive,
    trade,
    recheck,
    refreshPick,
    goal: demo ? (demoWallet ? (owned ? sampleGoalFor(owned.grams) : null) : DEMO_GOAL) : goal,
    setGoal,
    currency: shownCurrency,
    setCurrency,
    fxReady: fx !== null,
    money,
    demo,
    demoWallet: demo ? demoWallet : null,
    sellRows,
    sell,
    openSell,
    setSell,
    closeSell,
    startDemo,
    endDemo,
    connectWallet,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function phaseLabel(phase: Phase, direction: Direction): string | null {
  if (!("direction" in phase) || phase.direction !== direction || phase.kind === "done" || phase.kind === "unknown") return null;
  if (phase.kind === "preparing") return "Checking the price…";
  if (phase.kind === "signing") return "Confirm in your wallet…";
  return "Settling on Solana…";
}
