/** GET /api/holdings?wallet= — SOL, USDC and allocated gold held by a wallet, read from Solana. */
import { NextResponse, type NextRequest } from "next/server";
import { pickForDisplay } from "@/lib/pick/live";
import { goldPolicy } from "@/lib/pick/policy";
import { fail, routeLimiter } from "@/lib/route";
import { getWalletBalances, parsePublicKey } from "@/lib/solana";
import { fromBaseUnits, gramsPerUnit } from "@/lib/units";
import type { HoldingsResponse } from "@/lib/api";

export const dynamic = "force-dynamic";

const limited = routeLimiter("holdings", 60, 60_000);

export async function GET(request: NextRequest) {
  const tooMany = await limited(request);
  if (tooMany) return tooMany;
  const wallet = parsePublicKey(request.nextUrl.searchParams.get("wallet"), { allowOffCurve: true });
  if (!wallet) return fail(400, "That isn't a Solana wallet address.");

  try {
    const gold = goldPolicy.tokens.filter((t) => t.kind === "allocated_gold" && t.unit);
    const [balances, snapshot] = await Promise.all([
      getWalletBalances(wallet, gold.map((t) => t.mint)),
      pickForDisplay(),
    ]);
    const usdPerGram = snapshot.result.reference.usdPerGram;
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
    return fail(503, "Couldn't read the wallet right now.");
  }
}
