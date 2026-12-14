/**
 * GET /share/card?g=1.6&of=4&item=ring — a 1200 × 630 progress card for a saver's goal. It shows
 * only grams and the goal: no wallet, no money, no live price, so a cached copy can't be wrong.
 */
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { MARK_WIRE } from "@/components/Logo";
import { cardProgress, chainFills, formatGrams, itemLabel, milestoneFor, parseShareCard } from "@/lib/goals";
import { CLIP_WIRE, clipDash, ogFonts } from "@/lib/og";
import { formatPercent } from "@/lib/pick/copy";
import { routeLimiter } from "@/lib/route";

export const dynamic = "force-dynamic";

const limited = routeLimiter("share-card", 30, 60_000);

function headline(progress: number, what: string): string {
  const m = milestoneFor(progress);
  if (m === "done") return `Saved ${what} in real gold.`;
  if (m === "three-quarters") return `Three quarters of the way to ${what}.`;
  if (m === "half") return `Halfway to ${what}.`;
  if (m === "quarter") return `A quarter of the way to ${what}.`;
  return `Saving for ${what} in real gold.`;
}

export async function GET(request: NextRequest) {
  const tooMany = await limited(request);
  if (tooMany) return tooMany;
  const card = parseShareCard(request.nextUrl.searchParams) ?? { grams: 0, goal: 4, item: "ring" as const };
  const what = itemLabel(card.item, card.goal).replace(/^A /, "a ");
  const progress = cardProgress(card);
  const fills = chainFills(card.grams, card.goal);
  const clipHeight = fills.length <= 4 ? 210 : fills.length <= 10 ? 130 : fills.length <= 20 ? 92 : 70;
  const clipWidth = Math.round((clipHeight * 130) / 300);
  const fonts = await ogFonts();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#000",
          color: "#f4f4f4",
          fontFamily: "Space Grotesk",
          padding: "64px 72px",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            background:
              "radial-gradient(circle at 78% 35%, rgba(29,78,216,0.35), transparent 45%), radial-gradient(circle at 85% 80%, rgba(74,222,128,0.18), transparent 40%)",
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", width: 600, justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <svg width="56" height="56" viewBox="0 0 48 48">
              <defs>
                <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#f7dc8a" />
                  <stop offset="55%" stopColor="#d9ab33" />
                  <stop offset="100%" stopColor="#a87a12" />
                </linearGradient>
              </defs>
              <rect width="48" height="48" rx="12" fill="url(#g)" />
              <path d={MARK_WIRE} fill="none" stroke="#0b0b0b" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div style={{ fontSize: 40, fontWeight: 600, letterSpacing: -1.5 }}>Aurly</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: 3, color: "#4ade80" }}>SAVING IN REAL GOLD</div>
            <div style={{ marginTop: 16, fontSize: 64, fontWeight: 600, lineHeight: 1.04, letterSpacing: -3 }}>
              {headline(progress, what)}
            </div>
            <div style={{ marginTop: 24, fontSize: 30, color: "#a3a3a3" }}>
              {`${formatGrams(Math.min(card.grams, card.goal))} of ${formatGrams(card.goal)} · ${formatPercent(progress)}`}
            </div>
          </div>
          <div style={{ fontSize: 24, color: "#8e8e8e" }}>A few dollars at a time · aurly.vercel.app</div>
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignContent: "center",
            justifyContent: "center",
            gap: fills.length <= 10 ? 18 : 10,
            width: 456,
            marginLeft: 0,
          }}
        >
          {fills.map((fill, i) => (
            <svg key={i} width={clipWidth} height={clipHeight} viewBox="0 0 130 300">
              <defs>
                <linearGradient id={`c${i}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#f6d77a" />
                  <stop offset="45%" stopColor="#d4a72c" />
                  <stop offset="100%" stopColor="#a8790f" />
                </linearGradient>
              </defs>
              <path d={CLIP_WIRE} fill="none" stroke="#3a3a3a" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
              {fill > 0 && (
                <path
                  d={CLIP_WIRE}
                  fill="none"
                  stroke={`url(#c${i})`}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={clipDash(fill)}
                />
              )}
            </svg>
          ))}
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts,
      headers: { "Cache-Control": "public, max-age=86400, immutable" },
    },
  );
}
