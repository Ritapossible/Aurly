/** Loads and validates data/gold-policy.json. */
import raw from "@/data/gold-policy.json";
import type { GoldUnit } from "../units";

export type GoldKind = "allocated_gold" | "fund_share";

export interface PolicyEntry {
  mint: string;
  name: string;
  symbol: string;
  issuer: string;
  kind: GoldKind;
  unit: GoldUnit | null;
  programme: string | null;
  source: string;
}

export interface GoldPolicy {
  version: number;
  updated: string;
  tokens: PolicyEntry[];
}

export function parsePolicy(input: unknown): GoldPolicy {
  if (!input || typeof input !== "object") throw new Error("Policy must be an object");
  const doc = input as Record<string, unknown>;
  if (typeof doc.version !== "number" || typeof doc.updated !== "string" || !Array.isArray(doc.tokens)) {
    throw new Error("Policy needs version, updated and tokens");
  }
  const seen = new Set<string>();
  const tokens = doc.tokens.map((value, index): PolicyEntry => {
    const t = value as Record<string, unknown>;
    const where = `tokens[${index}]`;
    for (const field of ["mint", "name", "symbol", "issuer", "source"] as const) {
      if (typeof t[field] !== "string" || t[field] === "") throw new Error(`${where}.${field} is required`);
    }
    if (t.kind !== "allocated_gold" && t.kind !== "fund_share") throw new Error(`${where}.kind is invalid`);
    if (t.kind === "allocated_gold" && t.unit !== "troy_oz" && t.unit !== "gram") {
      throw new Error(`${where}.unit must be troy_oz or gram for allocated gold`);
    }
    if (t.programme !== null && typeof t.programme !== "string") throw new Error(`${where}.programme is invalid`);
    if (!String(t.source).startsWith("https://")) throw new Error(`${where}.source must be an https URL`);
    const mint = t.mint as string;
    if (seen.has(mint)) throw new Error(`${where}.mint is duplicated`);
    seen.add(mint);
    return {
      mint,
      name: t.name as string,
      symbol: t.symbol as string,
      issuer: t.issuer as string,
      kind: t.kind,
      unit: (t.unit as GoldUnit | null) ?? null,
      programme: (t.programme as string | null) ?? null,
      source: t.source as string,
    };
  });
  return { version: doc.version, updated: doc.updated, tokens };
}

export const goldPolicy: GoldPolicy = parsePolicy(raw);
