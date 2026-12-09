/**
 * Every user-facing sentence that contains a number. All numbers come from arguments, never
 * from literals, so nothing on screen can drift from live data. Safe on client and server.
 */
import { PAPERCLIP_GRAMS } from "../constants";
import type { GoldUnit } from "../units";

const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

export function formatUsd(value: number, options: { cents?: boolean } = {}): string {
  const cents = options.cents ?? value < 100;
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
}

/** 0.0832 → "8%", 0.0021 → "0.21%", 0.000004 → "0.0004%". */
export function formatPercent(fraction: number): string {
  const pct = fraction * 100;
  if (pct >= 10 || pct === 0) return `${Math.round(pct)}%`;
  if (pct >= 1) return `${Number(pct.toFixed(1))}%`;
  const digits = Math.max(2, 1 - Math.floor(Math.log10(pct)));
  return `${Number(pct.toFixed(digits))}%`;
}

export function amountWord(usd: number): string {
  return Number.isInteger(usd) && usd >= 0 && usd <= 10 ? NUMBER_WORDS[usd]! : formatUsd(usd);
}

export function unitPhrase(unit: GoldUnit): string {
  return unit === "troy_oz" ? "One ounce" : "One gram";
}

/** Share of one paperclip, as a fraction (can exceed 1). */
export function paperclipShare(grams: number): number {
  return grams / PAPERCLIP_GRAMS;
}

/** The offer as a headline and a subline, for layouts that set them apart. */
export function offerParts(usdPerGram: number, stepUsd: number, gramsPerStep: number): { headline: string; sub: string } {
  const amount = amountWord(stepUsd);
  const lead = amount.startsWith("$") ? amount : `${amount} dollars`;
  return {
    headline: `A gram of gold is ${formatUsd(usdPerGram, { cents: false })} right now.`,
    sub: `${lead} fills a paperclip to ${formatPercent(paperclipShare(gramsPerStep))}.`,
  };
}

/** "A gram of gold is $121 right now. Ten dollars fills a paperclip to 8%." */
export function offerSentence(usdPerGram: number, stepUsd: number, gramsPerStep: number): string {
  const { headline, sub } = offerParts(usdPerGram, stepUsd, gramsPerStep);
  return `${headline} ${sub}`;
}

/** "You own 8% of a paperclip of gold." / "You own 1.4 paperclips of gold." */
export function ownedSentence(grams: number): string {
  const share = paperclipShare(grams);
  if (share <= 0) return "You don't own any gold here yet.";
  if (share < 1) return `You own ${formatPercent(share)} of a paperclip of gold.`;
  const rounded = Number(share.toFixed(1));
  return rounded === 1 ? "You own a whole paperclip of gold." : `You own ${rounded} paperclips of gold.`;
}

export function dustLine(count: number): string {
  if (count === 0) return "Every token called gold is priced like gold.";
  return count === 1
    ? "1 token called gold isn't priced like gold."
    : `${count} tokens called gold aren't priced like gold.`;
}

export function gapSentence(gap: number): string {
  const direction = gap > 0 ? "above" : "below";
  return Math.abs(gap) < 0.00005
    ? "Priced exactly at gold's price right now."
    : `${formatPercent(Math.abs(gap))} ${direction} gold's price right now.`;
}
