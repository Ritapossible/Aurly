/**
 * The link preview shown when Aurly is shared (X, WhatsApp, Telegram, Slack). Static and
 * timeless on purpose: no live price, so a cached preview can never be wrong.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { MARK_WIRE } from "@/components/Logo";

export const alt = "Aurly: real gold, one paperclip at a time. Tokenized gold on Solana.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CLIP_WIRE =
  "M 50 80 L 50 230 A 20 20 0 0 0 90 230 L 90 55 A 32.5 32.5 0 0 0 25 55 L 25 245 A 40 40 0 0 0 105 245 L 105 110";

async function font(weight: 400 | 600) {
  const file = join(process.cwd(), "node_modules/@fontsource/space-grotesk/files", `space-grotesk-latin-${weight}-normal.woff`);
  return readFile(file);
}

export default async function Image() {
  const [regular, semibold] = await Promise.all([font(400), font(600)]);
  const bars = Array.from({ length: 122 }, (_, i) => i);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#000",
          color: "#f4f4f4",
          fontFamily: "Space Grotesk",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            width: 560,
            height: 630,
            display: "flex",
            background:
              "radial-gradient(circle at 40% 40%, rgba(29,78,216,0.45), transparent 55%), radial-gradient(circle at 65% 70%, rgba(74,222,128,0.25), transparent 50%)",
          }}
        />
        <div style={{ display: "flex", flex: 1, padding: "64px 72px 0" }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <svg width="64" height="64" viewBox="0 0 48 48">
                <defs>
                  <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#f7dc8a" />
                    <stop offset="50%" stopColor="#d9ab33" />
                    <stop offset="100%" stopColor="#a87a12" />
                  </linearGradient>
                </defs>
                <rect width="48" height="48" rx="12" fill="url(#g)" />
                <path d={MARK_WIRE} fill="none" stroke="#0b0b0b" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div style={{ fontSize: 44, fontWeight: 600, letterSpacing: -1.5 }}>Aurly</div>
            </div>
            <div style={{ marginTop: 48, fontSize: 22, fontWeight: 600, letterSpacing: 3, color: "#4ade80" }}>
              TOKENIZED GOLD ON SOLANA
            </div>
            <div
              style={{
                marginTop: 18,
                fontSize: 66,
                fontWeight: 600,
                lineHeight: 1.02,
                letterSpacing: -3.5,
                maxWidth: 780,
              }}
            >
              Real gold, one paperclip at a time.
            </div>
            <div style={{ marginTop: 28, fontSize: 28, color: "#8e8e8e", maxWidth: 640 }}>
              Ten dollars at a time. Every token called gold, checked first.
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 300 }}>
            <svg width="190" height="438" viewBox="0 0 130 300">
              <defs>
                <linearGradient id="clip" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#f6d77a" />
                  <stop offset="45%" stopColor="#d4a72c" />
                  <stop offset="100%" stopColor="#a8790f" />
                </linearGradient>
              </defs>
              <path d={CLIP_WIRE} fill="none" stroke="#3a3a3a" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
              <path
                d={CLIP_WIRE}
                fill="none"
                stroke="url(#clip)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={100}
                strokeDasharray="38 100"
              />
            </svg>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "0 72px 40px" }}>
          <svg width="620" height="34" viewBox="0 0 620 34">
            <defs>
              <linearGradient id="bar" x1="0" y1="0" x2="620" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#1d4ed8" />
                <stop offset="35%" stopColor="#3b82f6" />
                <stop offset="70%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#4ade80" />
              </linearGradient>
            </defs>
            {bars.map((i) => (
              <rect key={i} x={i * 5.1} y="0" width="2.6" height="34" fill="url(#bar)" />
            ))}
          </svg>
          <div style={{ fontSize: 22, color: "#8e8e8e", whiteSpace: "nowrap" }}>aurly.vercel.app · Data by CoinGecko API</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Space Grotesk", data: regular, weight: 400, style: "normal" },
        { name: "Space Grotesk", data: semibold, weight: 600, style: "normal" },
      ],
    },
  );
}
