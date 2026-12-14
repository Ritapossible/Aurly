"use client";

import Link from "next/link";
import { ATTRIBUTION } from "@/lib/constants";
import { useState, type FormEvent } from "react";
import {
  GOAL_PRESETS,
  MAX_GOAL_GRAMS,
  MIN_GOAL_GRAMS,
  WEEKDAYS,
  chainFills,
  customGoal,
  formatGrams,
  goalProgress,
  milestoneFor,
  milestoneSentence,
  presetGoal,
  shareQuery,
  weeklyReminderIcs,
  weeksLeft,
  type Goal,
  type Weekday,
} from "@/lib/goals";
import { formatPercent } from "@/lib/pick/copy";
import { DEMO_NAME, DEMO_PLACE } from "@/lib/demo";
import { SITE_URL } from "@/lib/site";
import { buyPageUrl } from "@/lib/blink";
import { Paperclip } from "./Paperclip";
import { useShop } from "./ShopContext";

function weeksPhrase(weeks: number, stepUsd: number): string {
  if (weeks === 0) return "Reached";
  return `About ${weeks} ${weeks === 1 ? "week" : "weeks"} at $${stepUsd} a week`;
}

/** Save toward a weight of gold: pick a goal, watch a chain of paperclips fill, set a saving day. */
export function Goals() {
  const shop = useShop();
  const { data, goal, demo, money, stepUsd } = shop;
  if (!data) return null;
  const usdPerGram = data.pick.reference.usdPerGram;

  return (
    <section id="goals" className="section" aria-labelledby="goals-title">
      <p className="eyebrow">Save toward something</p>
      <h2 id="goals-title" className="section-title">
        Save for something gold, a few dollars a week.
      </h2>
      <p className="section-sub">
        {DEMO_NAME} in {DEMO_PLACE} puts ${stepUsd} into gold every Friday
        {shop.currency !== "USD" && <>, about {money(stepUsd)} at today&apos;s rate</>}. Her goal is a ring: about 4
        grams, or four paperclips. You own the gold from the first week, and you
        can sell it back any day.
      </p>
      {!demo && (
        <div className="goal-intro-actions">
          <button type="button" className="button button-outline" onClick={shop.startDemo}>
            See {DEMO_NAME}&apos;s savings
          </button>
        </div>
      )}

      {goal ? <GoalPanel goal={goal} usdPerGram={usdPerGram} /> : <GoalPicker usdPerGram={usdPerGram} />}
      <p className="section-note">
        Prices at gold&apos;s price today ·{" "}
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
          {ATTRIBUTION}
        </a>
      </p>
    </section>
  );
}

function GoalPicker({ usdPerGram }: { usdPerGram: number }) {
  const { setGoal, money, stepUsd } = useShop();
  const [grams, setGrams] = useState("2");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = Number(grams);
    if (Number.isFinite(value) && value >= MIN_GOAL_GRAMS && value <= MAX_GOAL_GRAMS) setGoal(customGoal(value));
  };

  return (
    <div className="goal-grid">
      {GOAL_PRESETS.map((preset) => {
        const weeks = Math.ceil((preset.grams * usdPerGram) / stepUsd);
        return (
          <article key={preset.item} className="goal-option">
            <p className="goal-option-weight">{formatGrams(preset.grams)}</p>
            <h3 className="goal-option-title">{preset.label}</h3>
            <p className="goal-option-note">{preset.note}</p>
            <dl className="goal-option-facts">
              <div>
                <dt>Today</dt>
                <dd>{money(preset.grams * usdPerGram)}</dd>
              </div>
              <div>
                <dt>At ${stepUsd} a week</dt>
                <dd>About {weeks} weeks</dd>
              </div>
            </dl>
            <button type="button" className="button button-white" onClick={() => setGoal(presetGoal(preset.item))}>
              Save for this
            </button>
          </article>
        );
      })}
      <form className="goal-option goal-option-custom" onSubmit={submit}>
        <p className="goal-option-weight">Your number</p>
        <h3 className="goal-option-title">Any weight</h3>
        <p className="goal-option-note">
          Between {MIN_GOAL_GRAMS} and {MAX_GOAL_GRAMS} grams. One paperclip is about a gram.
        </p>
        <label className="field">
          <span className="field-label">Grams</span>
          <input
            className="field-input"
            type="number"
            inputMode="decimal"
            min={MIN_GOAL_GRAMS}
            max={MAX_GOAL_GRAMS}
            step="0.5"
            value={grams}
            onChange={(e) => setGrams(e.target.value)}
          />
        </label>
        <button type="submit" className="button button-white">
          Save for this
        </button>
      </form>
    </div>
  );
}

function GoalPanel({ goal, usdPerGram }: { goal: Goal; usdPerGram: number }) {
  const shop = useShop();
  const { owned, demo, money, stepUsd } = shop;
  const grams = owned?.grams ?? 0;
  const progress = goalProgress(grams, goal);
  const fills = chainFills(grams, goal.grams);
  const weeks = weeksLeft(grams, goal, usdPerGram, stepUsd);
  const remaining = Math.max(0, goal.grams - grams);
  const milestone = milestoneFor(progress);
  const whose = demo ? (shop.demoWallet ? "Sample goal" : `${DEMO_NAME}'s goal`) : "Your goal";

  return (
    <div className="goal-panel">
      <div className="goal-head">
        <div>
          <p className="goal-whose">{whose}</p>
          <h3 className="goal-title">
            {goal.label} <span className="goal-weight">{formatGrams(goal.grams)}</span>
          </h3>
        </div>
        <p className="goal-progress-figure" aria-label={`${formatPercent(progress)} saved`}>
          {formatPercent(progress)}
        </p>
      </div>

      <div className="goal-bar" aria-hidden="true">
        <span style={{ width: `${progress * 100}%` }} />
      </div>

      <ol className="chain" aria-label={`${formatGrams(grams)} of ${formatGrams(goal.grams)} saved`}>
        {fills.map((fill, i) => (
          <li key={i} className="chain-link">
            <Paperclip share={fill} label={`Paperclip ${i + 1}: ${formatPercent(fill)} full`} />
          </li>
        ))}
      </ol>

      <dl className="goal-facts">
        <div>
          <dt>Saved</dt>
          <dd>
            {formatGrams(grams)} <span className="goal-fact-sub">worth {money(grams * usdPerGram)}</span>
          </dd>
        </div>
        <div>
          <dt>Still to go</dt>
          <dd>
            {formatGrams(remaining)} <span className="goal-fact-sub">{money(remaining * usdPerGram)} today</span>
          </dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{weeksPhrase(weeks, stepUsd)}</dd>
        </div>
      </dl>

      {demo && (
        <p className="goal-demo-note">
          {shop.demoWallet
            ? "A real wallet, shown read-only with a sample goal. Gold and prices are live."
            : `${DEMO_NAME} is an example: the grams are illustrative, the prices are live.`}
        </p>
      )}

      <div className="goal-tools">
        <SavingDay goal={goal} />
        <BuyLink />
        {milestone && <ShareProgress goal={goal} grams={grams} sentence={milestoneSentence(milestone, goal)} />}
      </div>

      <div className="goal-actions">
        {demo ? (
          <>
            <button type="button" className="button button-white" onClick={shop.connectWallet}>
              Start your own
            </button>
            <button type="button" className="button button-outline" onClick={shop.endDemo}>
              Close the example
            </button>
          </>
        ) : (
          <>
            <Link className="button button-white" href="/app">
              Add ${stepUsd} now
            </Link>
            <button type="button" className="button button-outline" onClick={() => shop.setGoal(null)}>
              Change goal
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function SavingDay({ goal }: { goal: Goal }) {
  const { setGoal, demo, stepUsd } = useShop();
  const [day, setDay] = useState<Weekday>(goal.day ?? "Friday");

  const download = () => {
    if (!demo) setGoal({ ...goal, day });
    const ics = weeklyReminderIcs(day, goal, SITE_URL, stepUsd);
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "aurly-saving-day.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="tool">
      <p className="tool-title">Saving day</p>
      <p className="tool-text">
        A weekly reminder in your own calendar. Its link opens the buy with the amount already set: one tap, your
        wallet signs. Nothing is bought without you.
      </p>
      <div className="tool-row">
        <label className="field field-inline">
          <span className="sr-only">Day of the week</span>
          <select className="field-input" value={day} onChange={(e) => setDay(e.target.value as Weekday)}>
            {WEEKDAYS.map((d) => (
              <option key={d} value={d}>
                Every {d}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="button button-outline button-small" onClick={download}>
          Add to calendar
        </button>
      </div>
    </div>
  );
}

/** A link to Aurly's own buy page with the step amount set, signed in the opener's wallet. */
function BuyLink() {
  const { stepUsd } = useShop();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(buyPageUrl(SITE_URL, stepUsd));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Clipboard blocked; the buy page is still one tap away on the other button. */
    }
  };

  return (
    <div className="tool">
      <p className="tool-title">Buy in one tap</p>
      <p className="tool-text">
        A link that opens the buy with the amount set. It runs the same live check and asks your own wallet to sign.
      </p>
      <div className="tool-row">
        <a className="button button-outline button-small" href={buyPageUrl(SITE_URL, stepUsd)}>
          Open the buy
        </a>
        <button type="button" className="button button-outline button-small" onClick={() => void copy()}>
          {copied ? "Link copied" : "Copy buy link"}
        </button>
      </div>
    </div>
  );
}

function ShareProgress({ goal, grams, sentence }: { goal: Goal; grams: number; sentence: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${SITE_URL}/share?${shareQuery({ grams: Math.min(grams, goal.grams), goal: goal.grams, item: goal.item })}`;
  const post = `https://x.com/intent/post?${new URLSearchParams({ text: sentence, url }).toString()}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Clipboard blocked; the link is still on the X button. */
    }
  };

  return (
    <div className="tool">
      <p className="tool-title">Share your progress</p>
      <p className="tool-text">&ldquo;{sentence}&rdquo; Only the grams are shared, never your wallet.</p>
      <div className="tool-row">
        <a className="button button-outline button-small" href={post} target="_blank" rel="noreferrer">
          Post on X
        </a>
        <button type="button" className="button button-outline button-small" onClick={() => void copy()}>
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}
