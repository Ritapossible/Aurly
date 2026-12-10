import { describe, expect, it } from "vitest";
import { Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { decimalsFromMintAccount, parsePublicKey, tokenDecimals } from "@/lib/solana";

const TOKEN_PROGRAM = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");

function mintData(decimals: number): Buffer {
  const data = Buffer.alloc(82);
  data[44] = decimals;
  return data;
}

describe("token decimals", () => {
  it("reads decimals from a mint account owned by a token program", () => {
    expect(decimalsFromMintAccount({ owner: TOKEN_PROGRAM, data: mintData(6) })).toBe(6);
    expect(decimalsFromMintAccount({ owner: SystemProgram.programId, data: mintData(6) })).toBeNull();
    expect(decimalsFromMintAccount({ owner: TOKEN_PROGRAM, data: Buffer.alloc(10) })).toBeNull();
    expect(decimalsFromMintAccount(null)).toBeNull();
  });

  it("asks the chain first and the fallback only when the chain can't answer", async () => {
    const onChain = Keypair.generate().publicKey.toBase58();
    let fallbackCalls = 0;
    const fallback = async () => {
      fallbackCalls++;
      return 8;
    };
    const chain = { getAccountInfo: async () => ({ owner: TOKEN_PROGRAM, data: mintData(6) }) } as never;
    expect(await tokenDecimals(onChain, fallback, chain)).toBe(6);
    expect(fallbackCalls).toBe(0);

    const offline = Keypair.generate().publicKey.toBase58();
    const down = {
      getAccountInfo: async () => {
        throw new Error("429");
      },
    } as never;
    expect(await tokenDecimals(offline, fallback, down)).toBe(8);
    expect(fallbackCalls).toBe(1);
    // Cached: neither source is asked again.
    expect(await tokenDecimals(offline, fallback, down)).toBe(8);
    expect(fallbackCalls).toBe(1);
  });
});

describe("parsePublicKey", () => {
  it("accepts plain wallets by default and program-owned addresses only when asked", () => {
    const plain = Keypair.generate().publicKey.toBase58();
    const [smart] = PublicKey.findProgramAddressSync([Buffer.from("vault")], SystemProgram.programId);
    expect(parsePublicKey(plain)?.toBase58()).toBe(plain);
    expect(parsePublicKey(smart.toBase58())).toBeNull();
    expect(parsePublicKey(smart.toBase58(), { allowOffCurve: true })?.toBase58()).toBe(smart.toBase58());
    expect(parsePublicKey("nope")).toBeNull();
  });
});
