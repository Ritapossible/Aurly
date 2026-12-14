/**
 * A test run: the whole buy path a real trade takes (live pick, Jupiter quote, transaction checks,
 * mainnet simulation) for a public mainnet wallet that already holds USDC, so anyone, person or
 * agent, can watch it work without connecting a wallet. Nothing is signed or sent: Aurly has no key
 * to the stand-in, and the transaction is thrown away. Server only.
 */
import { MAX_BUY_USD, MIN_BUY_USD, POLICY } from "./constants";
import { prepareSwap, SwapRejected, type SwapDeps } from "./swap";
import type { SwapResponse } from "./api";

/**
 * Large public mainnet wallets that hold millions of USDC and plenty of SOL in plain System Program
 * accounts, each with a single USDC account. Read-only stand-ins: Aurly has no key to any of them.
 * Tried in order; one that can't cover the amount is skipped.
 */
export const STAND_IN_WALLETS = [
  "H8sMJSCQxfKiFTCfDR3DUMLPwcRbM61LGFJ8N4dK3WjS",
  "AC5RDfQFmDS1deWZos921JfqscXdByf8BKHs5ACWjtW2",
] as const;

export interface TestRunStep {
  name: string;
  result: string;
}

export interface TestRunResponse {
  /** Always true: this is a simulation, never a trade. */
  simulationOnly: true;
  signed: false;
  sent: false;
  kind: "buy" | "gift";
  usd: number;
  /** The public wallet the trade was simulated for. */
  standIn: string;
  /** For a gift: the second public wallet the gold would go to. */
  recipient: string | null;
  gold: { name: string; symbol: string; mint: string };
  candidates: number;
  grams: number;
  tokensOut: string;
  usdPerGram: number;
  cost: number;
  maxCost: number;
  maxCostAllowed: number;
  steps: TestRunStep[];
  checkedAt: string;
}

/** The amount from `?usd=`; $10 when absent. */
export function parseTestRunAmount(value: string | null): number {
  if (value === null || value.trim() === "") return 10;
  const usd = Number(value);
  if (!Number.isFinite(usd) || usd < MIN_BUY_USD || usd > MAX_BUY_USD) {
    throw new SwapRejected(400, `Pick an amount between $${MIN_BUY_USD} and $${MAX_BUY_USD}.`);
  }
  return Math.round(usd * 100) / 100;
}

/** A refusal that means this stand-in can't cover the trade, so the next one is tried. */
function isShortfall(error: unknown): boolean {
  return (
    error instanceof SwapRejected &&
    /little SOL|enough USDC|no USDC|doesn't hold/i.test(error.message)
  );
}

const pct = (x: number) => `${(Math.max(0, x) * 100).toFixed(2)}%`;

export async function runTestBuy(
  usd: number,
  options: { gift: boolean; deps: SwapDeps; wallets?: readonly string[]; now?: () => Date },
): Promise<TestRunResponse> {
  const wallets = options.wallets ?? STAND_IN_WALLETS;
  let candidates = 0;
  let goldName = "";
  const deps: SwapDeps = {
    ...options.deps,
    pick: async () => {
      const snapshot = await options.deps.pick();
      candidates = snapshot.result.candidates;
      goldName = snapshot.result.winner?.name ?? "";
      return snapshot;
    },
  };

  let lastError: unknown = new SwapRejected(503, "No stand-in wallet could cover this amount right now.");
  for (let i = 0; i < wallets.length; i++) {
    const standIn = wallets[i]!;
    const other = wallets[(i + 1) % wallets.length];
    const recipient = options.gift && other && other !== standIn ? other : null;
    let swap: SwapResponse;
    try {
      swap = await prepareSwap({ wallet: standIn, direction: "buy", usd, ...(recipient ? { recipient } : {}) }, deps);
    } catch (error) {
      lastError = error;
      if (isShortfall(error)) continue;
      throw error;
    }
    const gold = goldName || swap.symbol;
    return {
      simulationOnly: true,
      signed: false,
      sent: false,
      kind: swap.recipient ? "gift" : "buy",
      usd,
      standIn,
      recipient: swap.recipient,
      gold: { name: gold, symbol: swap.symbol, mint: swap.mint },
      candidates,
      grams: swap.grams,
      tokensOut: swap.tokensOut,
      usdPerGram: swap.usdPerGram,
      cost: swap.cost,
      maxCost: swap.maxCost,
      maxCostAllowed: POLICY.maxBuyCost,
      steps: [
        { name: "Pick", result: `${candidates} Solana tokens called gold checked with CoinGecko data; ${gold} passed.` },
        {
          name: "Quote",
          result: `Jupiter: $${usd} of USDC for ${swap.grams.toFixed(4)} g of ${swap.symbol}, ${pct(swap.cost)} over gold's price.`,
        },
        {
          name: "Price guard",
          result: `Worst fill the chain would accept: ${pct(swap.maxCost)} over gold's price (limit ${pct(POLICY.maxBuyCost)}).`,
        },
        { name: "Transaction", result: "Unsigned, paid by the buyer's own wallet, needing only that wallet's signature." },
        {
          name: "Mainnet simulation",
          result: swap.recipient
            ? `Passed: exactly $${usd} of USDC out of the buyer, at least the quoted gold into an account the recipient owns, nothing else touched.`
            : `Passed: exactly $${usd} of USDC out, at least the quoted gold in, nothing else touched.`,
        },
        { name: "Signed and sent", result: "No. This was a test run: nobody signed, nothing was sent, no money moved." },
      ],
      checkedAt: (options.now ?? (() => new Date()))().toISOString(),
    };
  }
  throw lastError;
}
