/**
 * /buy is the shareable buy link. /actions.json maps it to the Solana Action at /api/actions/buy;
 * a browser lands here and goes on to the app, keeping a valid `?amount=` so it is preselected.
 */
import { redirect } from "next/navigation";
import { parseBuyAmount } from "@/lib/blink";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function BuyPage({ searchParams }: Props): Promise<never> {
  const raw = (await searchParams).amount;
  const usd = parseBuyAmount(Array.isArray(raw) ? raw[0] : raw);
  redirect(usd === null ? "/app" : `/app?amount=${usd}`);
}
