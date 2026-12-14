/**
 * The browser's Solana RPC, relayed through Aurly so the server's keyed RPC address never ships in
 * page code. Only the methods a wallet needs to send and confirm a trade are passed on. Server only.
 */

/** What the browser may ask for: send a signed transaction, then watch it land. */
export const RELAYED_METHODS = new Set([
  "sendTransaction",
  "simulateTransaction",
  "getSignatureStatuses",
  "getTransaction",
  "getLatestBlockhash",
  "isBlockhashValid",
  "getBlockHeight",
  "getEpochInfo",
  "getSlot",
  "getBalance",
  "getFeeForMessage",
  "getMinimumBalanceForRentExemption",
  "getHealth",
  "getVersion",
  "getGenesisHash",
]);

/** A batch larger than this isn't something a wallet sends. */
export const MAX_BATCH = 10;

export class RelayRejected extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "RelayRejected";
  }
}

/** Checks a JSON-RPC request (or batch) before it is passed on; throws RelayRejected if it may not be. */
export function checkRelayRequest(body: unknown): void {
  const calls = Array.isArray(body) ? body : [body];
  if (calls.length === 0 || calls.length > MAX_BATCH) throw new RelayRejected(400, "Send one JSON-RPC request, or a small batch.");
  for (const call of calls) {
    if (!call || typeof call !== "object") throw new RelayRejected(400, "Send a JSON-RPC request.");
    const { jsonrpc, method } = call as { jsonrpc?: unknown; method?: unknown };
    if (jsonrpc !== "2.0" || typeof method !== "string") throw new RelayRejected(400, "Send a JSON-RPC 2.0 request.");
    if (!RELAYED_METHODS.has(method)) throw new RelayRejected(403, `${method} isn't available through Aurly's relay.`);
  }
}
