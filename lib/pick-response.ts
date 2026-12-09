/** Builds the /api/pick payload. Shared by the route and the server-rendered page. Server only. */
import { ATTRIBUTION, STEP_USD } from "./constants";
import { getOnchainTokenInfo } from "./coingecko";
import { offerSentence } from "./pick/copy";
import { pickForDisplay } from "./pick/live";
import type { PickResponse, WinnerInfo } from "./api";

const infoCache = new Map<string, { at: number; info: WinnerInfo }>();
const INFO_TTL_MS = 10 * 60_000;

async function winnerInfo(mint: string): Promise<WinnerInfo | null> {
  const hit = infoCache.get(mint);
  if (hit && Date.now() - hit.at < INFO_TTL_MS) return hit.info;
  try {
    const info = await getOnchainTokenInfo(mint);
    const value = { canMint: info.canMint, canFreeze: info.canFreeze, holders: info.holders };
    infoCache.set(mint, { at: Date.now(), info: value });
    return value;
  } catch {
    return null;
  }
}

export async function buildPickResponse(): Promise<PickResponse> {
  const snapshot = await pickForDisplay();
  const pick = snapshot.result;
  const winner = pick.winner;
  return {
    pick,
    offer: winner ? offerSentence(pick.reference.usdPerGram, STEP_USD, winner.step.gramsOut) : null,
    stepUsd: STEP_USD,
    winnerInfo: winner ? await winnerInfo(winner.mint) : null,
    attribution: ATTRIBUTION,
    checkedAt: new Date(snapshot.at).toISOString(),
    stale: snapshot.stale,
  };
}

