/** GET /api/holdings?wallet= — SOL, USDC and allocated gold held by a wallet, read from Solana. */
import { NextResponse, type NextRequest } from "next/server";
import { currentPick } from "@/lib/pick/live";
import { goldPolicy } from "@/lib/pick/policy";
import { getWalletBalances, parsePublicKey } from "@/lib/solana";
import { fromBaseUnits, gramsPerUnit } from "@/lib/units";
import type { ApiError, HoldingsResponse } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const wallet = parsePublicKey(request.nextUrl.searchParams.get("wallet"));
  if (!wallet) return NextResponse.json<ApiError>({ error: "That isn't a Solana wallet address." }, { status: 400 });

  try {
    const gold = goldPolicy.tokens.filter((t) => t.kind === "allocated_gold" && t.unit);
    const [balances, pick] = await Promise.all([
      getWalletBalances(wallet, gold.map((t) => t.mint)),
      currentPick(),
    ]);
    const usdPerGram = pick.reference.usdPerGram;
    const rows: HoldingsResponse["gold"] = [];
    for (const entry of gold) {
      const balance = balances.tokens.get(entry.mint);
      if (!balance || balance.amount === "0") continue;
      const grams = fromBaseUnits(balance.amount, balance.decimals) * gramsPerUnit(entry.unit!);
      rows.push({
        mint: entry.mint,
        symbol: entry.symbol,
        name: entry.name,
        amount: balance.amount,
        decimals: balance.decimals,
        grams,
        worthUsd: grams * usdPerGram,
      });
    }
    return NextResponse.json<HoldingsResponse>(
      { wallet: wallet.toBase58(), sol: balances.sol, usdc: balances.usdc, gold: rows, usdPerGram },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("holdings failed", error);
    return NextResponse.json<ApiError>({ error: "Couldn't read the wallet right now." }, { status: 503 });
  }
}
