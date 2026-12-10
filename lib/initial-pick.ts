/** The pick for a page's first render, waiting at most a moment. Server only. */
import { buildPickResponse } from "./pick-response";
import type { PickResponse } from "./api";

/**
 * How long the first render waits for the pick. A warm cache answers at once; a cold one can take
 * several seconds, so the page is sent without it, the browser asks /api/pick, and the computation
 * that was started here keeps going and fills the cache for that request.
 */
const INITIAL_PICK_WAIT_MS = 1_500;

export async function initialPick(): Promise<PickResponse | null> {
  const pick = buildPickResponse().catch((error) => {
    console.error("initial pick failed", error);
    return null;
  });
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), INITIAL_PICK_WAIT_MS));
  return Promise.race([pick, timeout]);
}
