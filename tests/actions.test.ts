import { describe, expect, it } from "vitest";
import { Keypair, PublicKey, SystemProgram, VersionedTransaction } from "@solana/web3.js";
import {
  ACTIONS_CORS_HEADERS,
  ACTIONS_JSON,
  BLINK_AMOUNTS,
  SOLANA_MAINNET,
  actionOptions,
  describeBuy,
  limitAction,
  postBuy,
} from "@/lib/actions";
import { MAX_BUY_USD, MIN_BUY_USD } from "@/lib/constants";
import { actionUrl, buyPageUrl, parseBuyAmount } from "@/lib/blink";
import type { PickSnapshot } from "@/lib/pick/live";
import type { PickResult } from "@/lib/pick/types";
import { deps, fairBuy, GRAM, pick, unsignedTx, wallet } from "./fixtures/swap-fakes";

const ORIGIN = "https://aurly.vercel.app";
const snapshot: PickSnapshot = {
  result: { ...pick, winner: { ...pick.winner!, step: { gramsOut: 10 / GRAM } } } as unknown as PickResult,
  at: Date.now(),
  stale: false,
};

function post(body: unknown, query = "?amount=10"): Request {
  return new Request(`${ORIGIN}/api/actions/buy${query}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function expectCors(response: Response) {
  for (const [key, value] of Object.entries(ACTIONS_CORS_HEADERS)) expect(response.headers.get(key)).toBe(value);
  expect(response.headers.get("X-Blockchain-Ids")).toBe(SOLANA_MAINNET);
  expect(response.headers.get("X-Action-Version")).toBeTruthy();
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
}

describe("GET: the Action card", () => {
  const action = describeBuy(snapshot, ORIGIN);

  it("has the spec's shape", () => {
    expect(action.type).toBe("action");
    expect(action.icon).toMatch(/^https:\/\/aurly\.vercel\.app\/.+\.png$/);
    expect(action.title).toBeTruthy();
    expect(action.label).toBeTruthy();
    expect(action.disabled).toBeUndefined();
  });

  it("names the live pick and gold's price, and credits CoinGecko", () => {
    expect(action.description).toContain("Tether Gold (XAUt0)");
    expect(action.description).toMatch(/A gram of gold is \$\d+ right now\./);
    expect(action.description).toContain("Data by CoinGecko API");
  });

  it("offers $5, $10, $25 and one custom amount, all within the buy limits", () => {
    const links = action.links.actions;
    expect(links.map((l) => l.label).slice(0, 3)).toEqual(["$5", "$10", "$25"]);
    for (const usd of BLINK_AMOUNTS) {
      expect(usd).toBeGreaterThanOrEqual(MIN_BUY_USD);
      expect(usd).toBeLessThanOrEqual(MAX_BUY_USD);
    }
    const custom = links.filter((l) => l.parameters);
    expect(custom).toHaveLength(1);
    expect(custom[0]!.href).toBe("/api/actions/buy?amount={amount}");
    expect(custom[0]!.parameters![0]).toMatchObject({ name: "amount", type: "number", min: MIN_BUY_USD, max: MAX_BUY_USD, required: true });
    for (const link of links) expect(link.type).toBe("transaction");
  });

  it("is disabled, with the app's sentence, when the check is down or nothing passes", () => {
    const down = describeBuy(null, ORIGIN);
    expect(down.disabled).toBe(true);
    expect(down.error?.message).toMatch(/live gold check is unavailable/);
    const none = describeBuy({ ...snapshot, result: { ...snapshot.result, winner: null } }, ORIGIN);
    expect(none.disabled).toBe(true);
    expect(none.error?.message).toBe("No gold token passes every check right now, so nothing can be bought.");
  });
});

describe("POST: the transaction", () => {
  it("returns the same unsigned transaction as /api/swap, with a short message", async () => {
    const response = await postBuy(post({ account: wallet.toBase58() }), deps({ outFor: fairBuy }));
    expect(response.status).toBe(200);
    expectCors(response);
    const body = await response.json();
    expect(body.type).toBe("transaction");
    const tx = VersionedTransaction.deserialize(Buffer.from(body.transaction, "base64"));
    expect(tx.message.staticAccountKeys[0]!.equals(wallet)).toBe(true);
    expect(tx.signatures.every((sig) => sig.every((b) => b === 0))).toBe(true);
    expect(body.message).toMatch(/of gold \(XAUt0\) for \$10\./);
    expect(body.message).toContain("Data by CoinGecko API");
  });

  it("runs the simulation with the quoted amounts", async () => {
    let seen: { inAmount: bigint } | null = null;
    await postBuy(post({ account: wallet.toBase58() }, "?amount=25"), deps({ outFor: fairBuy, simulate: async (_b, _w, expect) => void (seen = expect) }));
    expect(seen!.inAmount).toBe(25_000_000n);
  });

  it.each([
    ["no account", {}],
    ["a bad account", { account: "not-a-wallet" }],
  ])("refuses %s with the app's sentence", async (_label, body) => {
    const response = await postBuy(post(body), deps({ outFor: fairBuy }));
    expect(response.status).toBe(400);
    expectCors(response);
    expect(await response.json()).toEqual({ message: "That isn't a Solana wallet address." });
  });

  it("tells a smart wallet it isn't supported yet", async () => {
    const [smart] = PublicKey.findProgramAddressSync([Buffer.from("vault")], SystemProgram.programId);
    const response = await postBuy(post({ account: smart.toBase58() }), deps({ outFor: fairBuy }));
    expect((await response.json()).message).toMatch(/Smart wallets aren't supported yet/);
  });

  it.each(["?amount=0", "?amount=0.5", "?amount=501", "?amount=ten", "?amount=", "", "?amount=1e2", "?amount=-5"])(
    "refuses the amount %s",
    async (query) => {
      const response = await postBuy(post({ account: wallet.toBase58() }, query), deps({ outFor: fairBuy }));
      expect(response.status).toBe(400);
      expectCors(response);
      expect(await response.json()).toEqual({ message: `Buy between $${MIN_BUY_USD} and $${MAX_BUY_USD}.` });
    },
  );

  it("accepts the limits themselves", async () => {
    for (const usd of [MIN_BUY_USD, MAX_BUY_USD]) {
      const response = await postBuy(post({ account: wallet.toBase58() }, `?amount=${usd}`), deps({ outFor: fairBuy }));
      expect(response.status).toBe(200);
    }
  });

  it("refuses when nothing passes the pick", async () => {
    const empty = { ...pick, winner: null } as PickResult;
    const response = await postBuy(post({ account: wallet.toBase58() }), deps({ pick: async () => ({ result: empty, at: 0, stale: false }) }));
    expect(response.status).toBe(409);
  });

  it("refuses a transaction that isn't the user's, and never returns it", async () => {
    const other = Keypair.generate().publicKey;
    const response = await postBuy(
      post({ account: wallet.toBase58() }),
      deps({ outFor: fairBuy, build: async () => ({ swapTransaction: unsignedTx(other), lastValidBlockHeight: 1 }) }),
    );
    expect(response.status).toBe(502);
    expect(await response.json()).not.toHaveProperty("transaction");
  });

  it("refuses what isn't JSON", async () => {
    const response = await postBuy(post("account="), deps());
    expect(response.status).toBe(400);
    expectCors(response);
  });
});

describe("CORS, limits and discovery", () => {
  it("answers OPTIONS with the Actions headers", () => {
    const response = actionOptions();
    expect(response.status).toBe(204);
    expectCors(response);
  });

  it("turns the rate limit into the Action error shape", async () => {
    const limited = async () => new Response("{}", { status: 429, headers: { "Retry-After": "7" } });
    const response = await limitAction(new Request(ORIGIN), limited);
    expect(response!.status).toBe(429);
    expect(response!.headers.get("Retry-After")).toBe("7");
    expectCors(response!);
    expect(await response!.json()).toEqual({ message: "Too many requests. Try again in a moment." });
    expect(await limitAction(new Request(ORIGIN), async () => null)).toBeNull();
  });

  it("maps /buy to the Action in actions.json", () => {
    expect(ACTIONS_JSON.rules).toContainEqual({ pathPattern: "/buy", apiPath: "/api/actions/buy" });
  });

  it("builds buy links on Aurly's own site", () => {
    expect(actionUrl(ORIGIN, 10)).toBe(`${ORIGIN}/api/actions/buy?amount=10`);
    expect(buyPageUrl(ORIGIN)).toBe(`${ORIGIN}/buy`);
    expect(buyPageUrl(ORIGIN, 10)).toBe(`${ORIGIN}/buy?amount=10`);
  });

  it("reads a buy amount from a link only when it is a plain number in range", () => {
    expect(parseBuyAmount("10")).toBe(10);
    expect(parseBuyAmount("12.5")).toBe(12.5);
    expect(parseBuyAmount("0")).toBeNull();
    expect(parseBuyAmount("501")).toBeNull();
    expect(parseBuyAmount("1e2")).toBeNull();
    expect(parseBuyAmount("-5")).toBeNull();
    expect(parseBuyAmount("abc")).toBeNull();
    expect(parseBuyAmount(null)).toBeNull();
  });
});

describe("when Jupiter is busy", () => {
  it("says to wait a minute, with Retry-After, instead of a generic failure", async () => {
    const { HttpError, BUSY_MESSAGE } = await import("@/lib/http");
    const busy = deps({
      quote: async () => {
        throw new HttpError(429, "https://lite-api.jup.ag/swap/v1/quote", "Too many requests");
      },
    });
    const response = await postBuy(post({ account: wallet.toBase58() }), busy);
    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("30");
    expect(((await response.json()) as { message: string }).message).toBe(BUSY_MESSAGE);
  });
});

describe("Jupiter API key", () => {
  it("is used only when JUPITER_API_KEY is set", async () => {
    const { jupiterPlan } = await import("@/lib/jupiter");
    expect(jupiterPlan({ JUPITER_API_KEY: "k" } as never)).toBe("keyed");
    expect(jupiterPlan({ JUPITER_API_KEY: "  " } as never)).toBe("keyless");
    expect(jupiterPlan({} as never)).toBe("keyless");
  });
});
