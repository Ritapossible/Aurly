/**
 * POST /api/rpc — the browser's Solana RPC. Passes a short list of JSON-RPC methods (lib/rpc-relay.ts)
 * to the server's own RPC, so its keyed address stays on the server.
 */
import { NextResponse, type NextRequest } from "next/server";
import { solanaRpcUrl } from "@/lib/env";
import { fail, routeLimiter } from "@/lib/route";
import { checkRelayRequest, RelayRejected } from "@/lib/rpc-relay";

export const dynamic = "force-dynamic";

/** Sending and confirming one trade takes a few dozen calls; this leaves room for several. */
const limited = routeLimiter("rpc", 240, 60_000);
const MAX_BODY_BYTES = 16_384;

export async function POST(request: NextRequest) {
  const tooMany = await limited(request);
  if (tooMany) return tooMany;

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return fail(413, "Request too large.");
    body = JSON.parse(text);
  } catch {
    return fail(400, "Send JSON.");
  }
  try {
    checkRelayRequest(body);
  } catch (error) {
    if (error instanceof RelayRejected) return fail(error.status, error.message);
    throw error;
  }

  try {
    const upstream = await fetch(solanaRpcUrl(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: { "content-type": "application/json", "Cache-Control": "no-store" },
    });
  } catch {
    return fail(502, "Solana didn't answer in time. Try again.");
  }
}
