/**
 * The saver's goal and currency, kept in this browser only. Nothing leaves the browser and there
 * is no account: clearing site data clears the goal, never the gold.
 */
import { WEEKDAYS, clampGoalGrams, type Goal } from "../goals";
import { isCurrency } from "../currency";

const GOAL_KEY = "aurly.goal.v1";
const CURRENCY_KEY = "aurly.currency.v1";

export function readGoal(): Goal | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GOAL_KEY);
    if (!raw) return null;
    const g = JSON.parse(raw) as Goal;
    if (typeof g.grams !== "number" || typeof g.label !== "string") return null;
    return {
      item: g.item ?? "custom",
      label: g.label.slice(0, 60),
      grams: clampGoalGrams(g.grams),
      day: g.day && (WEEKDAYS as readonly string[]).includes(g.day) ? g.day : null,
      createdAt: typeof g.createdAt === "string" ? g.createdAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeGoal(goal: Goal | null): void {
  if (goal) window.localStorage.setItem(GOAL_KEY, JSON.stringify(goal));
  else window.localStorage.removeItem(GOAL_KEY);
}

export function readCurrency(): string | null {
  if (typeof window === "undefined") return null;
  const code = window.localStorage.getItem(CURRENCY_KEY);
  return isCurrency(code) ? code : null;
}

export function writeCurrency(code: string): void {
  window.localStorage.setItem(CURRENCY_KEY, code);
}
