import { describe, expect, it } from "vitest";
import { checkRelayRequest, MAX_BATCH, RelayRejected } from "@/lib/rpc-relay";

const call = (method: string) => ({ jsonrpc: "2.0", id: 1, method, params: [] });

describe("checkRelayRequest", () => {
  it("passes what a wallet needs to send and confirm a trade", () => {
    for (const m of ["sendTransaction", "getSignatureStatuses", "getLatestBlockhash", "getBlockHeight", "getTransaction"]) {
      expect(() => checkRelayRequest(call(m))).not.toThrow();
    }
    expect(() => checkRelayRequest([call("getSlot"), call("getBlockHeight")])).not.toThrow();
  });

  it("refuses methods that would turn the relay into a free general RPC", () => {
    for (const m of ["getProgramAccounts", "getTokenAccountsByOwner", "getSignaturesForAddress", "requestAirdrop"]) {
      expect(() => checkRelayRequest(call(m))).toThrow(RelayRejected);
    }
    // One bad call refuses the whole batch.
    expect(() => checkRelayRequest([call("getSlot"), call("getProgramAccounts")])).toThrow("isn't available");
  });

  it("refuses malformed requests and oversized batches", () => {
    expect(() => checkRelayRequest(null)).toThrow(RelayRejected);
    expect(() => checkRelayRequest({ method: "getSlot" })).toThrow("JSON-RPC 2.0");
    expect(() => checkRelayRequest([])).toThrow(RelayRejected);
    expect(() => checkRelayRequest(Array.from({ length: MAX_BATCH + 1 }, () => call("getSlot")))).toThrow(RelayRejected);
  });
});
