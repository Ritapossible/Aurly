/**
 * Gold goals: saving toward a weight of gold, one paperclip (about a gram) at a time. Pure
 * functions, safe on client and server. The goal itself is kept in the browser (lib/client/goal.ts).
 */
import { GRAMS_PER_TROY_OUNCE, PAPERCLIP_GRAMS } from "./constants";
import { buyPageUrl } from "./blink";

export type GoalItem = "ring" | "chain" | "coin" | "custom";

export interface GoalPreset {
  item: Exclude<GoalItem, "custom">;
  label: string;
  grams: number;
  note: string;
}

/** Typical weights, rounded. The copy always says "about". */
export const GOAL_PRESETS: GoalPreset[] = [
  { item: "ring", label: "A gold ring", grams: 4, note: "A plain band weighs about 3 to 5 grams." },
  { item: "chain", label: "A gold chain", grams: 10, note: "A light chain weighs about 8 to 15 grams." },
  { item: "coin", label: "A one-ounce coin", grams: GRAMS_PER_TROY_OUNCE, note: "The standard bullion coin: one troy ounce." },
];

export const MIN_GOAL_GRAMS = 1;
export const MAX_GOAL_GRAMS = 50;

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export interface Goal {
  item: GoalItem;
  label: string;
  grams: number;
  /** The weekly saving day, or null for none. */
  day: Weekday | null;
  createdAt: string;
}

export function clampGoalGrams(grams: number): number {
  if (!Number.isFinite(grams)) return MIN_GOAL_GRAMS;
  return Math.min(MAX_GOAL_GRAMS, Math.max(MIN_GOAL_GRAMS, grams));
}

export function presetGoal(item: GoalPreset["item"], now = new Date()): Goal {
  const preset = GOAL_PRESETS.find((p) => p.item === item)!;
  return { item, label: preset.label, grams: preset.grams, day: null, createdAt: now.toISOString() };
}

export function customGoal(grams: number, now = new Date()): Goal {
  const g = clampGoalGrams(grams);
  return { item: "custom", label: `${formatGrams(g)} of gold`, grams: g, day: null, createdAt: now.toISOString() };
}

/** "4 g", "31.1 g", "0.083 g". */
export function formatGrams(grams: number): string {
  if (grams >= 10) return `${Number(grams.toFixed(1))} g`;
  if (grams >= 1) return `${Number(grams.toFixed(2))} g`;
  return `${Number(grams.toFixed(3))} g`;
}

/** Share of the goal reached, 0 to 1. */
export function goalProgress(ownedGrams: number, goal: Goal): number {
  if (goal.grams <= 0) return 0;
  return Math.max(0, Math.min(1, ownedGrams / goal.grams));
}

/** How full each paperclip in the goal's chain is, one entry per paperclip (about a gram each). */
export function chainFills(ownedGrams: number, goalGrams: number): number[] {
  const count = Math.max(1, Math.ceil(goalGrams / PAPERCLIP_GRAMS - 1e-9));
  return Array.from({ length: count }, (_, i) => {
    const size = Math.min(PAPERCLIP_GRAMS, goalGrams - i * PAPERCLIP_GRAMS);
    const inThis = ownedGrams - i * PAPERCLIP_GRAMS;
    return Math.max(0, Math.min(1, inThis / size));
  });
}

/** Weeks of saving `stepUsd` a week to cover the rest, at today's price. Zero when reached. */
export function weeksLeft(ownedGrams: number, goal: Goal, usdPerGram: number, stepUsd: number): number {
  const remaining = Math.max(0, goal.grams - ownedGrams);
  if (remaining === 0 || stepUsd <= 0) return 0;
  return Math.ceil((remaining * usdPerGram) / stepUsd - 1e-9);
}

export type Milestone = "quarter" | "half" | "three-quarters" | "done";

const MILESTONES: Array<[number, Milestone]> = [
  [1, "done"],
  [0.75, "three-quarters"],
  [0.5, "half"],
  [0.25, "quarter"],
];

/** The highest milestone reached, or null before a quarter. */
export function milestoneFor(progress: number): Milestone | null {
  for (const [at, name] of MILESTONES) if (progress >= at - 1e-9) return name;
  return null;
}

export function milestoneSentence(milestone: Milestone, goal: Goal): string {
  const what = goal.label.replace(/^A /, "a ").replace(/^An /, "an ");
  switch (milestone) {
    case "done":
      return `I saved ${what} in real gold, a few dollars at a time.`;
    case "three-quarters":
      return `Three quarters of the way to ${what} in real gold.`;
    case "half":
      return `Halfway to ${what} in real gold.`;
    case "quarter":
      return `A quarter of the way to ${what} in real gold.`;
  }
}

const ICS_DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;

function icsDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
}

function icsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

/** RFC 5545 folding: lines over 75 octets continue on the next line after a space. Text here is ASCII. */
function foldIcsLine(line: string): string {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) parts.push(" " + line.slice(i, i + 74));
  return parts.join("\r\n");
}

/**
 * A weekly calendar reminder at 09:00 on the saving day, as an .ics file. Its link is Aurly's own
 * buy page with the step amount preselected (lib/blink.ts): one tap opens it and the user's own
 * wallet signs. Nothing is bought automatically.
 */
export function weeklyReminderIcs(day: Weekday, goal: Goal, siteUrl: string, stepUsd: number, now = new Date()): string {
  const index = WEEKDAYS.indexOf(day);
  const start = new Date(now);
  start.setHours(9, 0, 0, 0);
  // JavaScript's getDay() is 0 for Sunday; WEEKDAYS starts on Monday.
  const today = (start.getDay() + 6) % 7;
  let add = (index - today + 7) % 7;
  if (add === 0 && now.getTime() > start.getTime()) add = 7;
  start.setDate(start.getDate() + add);
  const end = new Date(start.getTime() + 15 * 60_000);
  const buyLink = buyPageUrl(siteUrl, stepUsd);
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aurly//Saving day//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:aurly-saving-day-${stamp}@aurly`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${ICS_DAYS[index]}`,
    `SUMMARY:${icsText(`Add $${stepUsd} of gold to your paperclip`)}`,
    `DESCRIPTION:${icsText(`Saving toward ${goal.label.toLowerCase()} (${formatGrams(goal.grams)}). Add $${stepUsd} in one tap: ${buyLink}`)}`,
    `URL:${buyLink}`,
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText("Your gold saving day")}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

/** Parameters of a shared progress card. Validated: these come from a URL anyone can edit. */
export interface ShareCard {
  grams: number;
  goal: number;
  item: GoalItem;
}

const ITEMS = new Set<GoalItem>(["ring", "chain", "coin", "custom"]);

export function parseShareCard(params: { get(name: string): string | null }): ShareCard | null {
  const grams = Number(params.get("g"));
  const goal = Number(params.get("of"));
  const item = params.get("item") as GoalItem | null;
  if (!Number.isFinite(grams) || !Number.isFinite(goal) || !item || !ITEMS.has(item)) return null;
  if (goal < MIN_GOAL_GRAMS || goal > MAX_GOAL_GRAMS || grams < 0 || grams > goal * 1.5) return null;
  return { grams: Number(grams.toFixed(3)), goal: Number(goal.toFixed(3)), item };
}

/** Share of the goal a shared card shows, 0 to 1. */
export function cardProgress(card: ShareCard): number {
  return card.goal > 0 ? Math.max(0, Math.min(1, card.grams / card.goal)) : 0;
}

export function shareQuery(card: ShareCard): string {
  return new URLSearchParams({
    g: String(Number(card.grams.toFixed(3))),
    of: String(Number(card.goal.toFixed(3))),
    item: card.item,
  }).toString();
}

export function itemLabel(item: GoalItem, goalGrams: number): string {
  if (item === "custom") return `${formatGrams(goalGrams)} of gold`;
  return GOAL_PRESETS.find((p) => p.item === item)!.label;
}

/**
 * A sample goal that fits a real wallet shown read-only: the smallest preset still ahead of what
 * it holds, else a round number up to the maximum, else none.
 */
export function sampleGoalFor(grams: number, now = new Date()): Goal | null {
  const preset = GOAL_PRESETS.find((p) => grams < p.grams);
  if (preset) return presetGoal(preset.item, now);
  if (grams < MAX_GOAL_GRAMS) return customGoal(Math.min(MAX_GOAL_GRAMS, Math.ceil((grams + 1) / 5) * 5), now);
  return null;
}
