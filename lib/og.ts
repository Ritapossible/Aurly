/** Shared pieces for generated images (next/og). Server only. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** The paperclip wire, in a 130 × 300 box. Same path as components/Paperclip.tsx. */
export const CLIP_WIRE =
  "M 50 80 L 50 230 A 20 20 0 0 0 90 230 L 90 55 A 32.5 32.5 0 0 0 25 55 L 25 245 A 40 40 0 0 0 105 245 L 105 110";

/**
 * The wire's length in its own units: four straight runs and three half circles. The image
 * renderer ignores pathLength, so dashes must be measured in these units.
 */
export const CLIP_LENGTH = 150 + Math.PI * 20 + 175 + Math.PI * 32.5 + 190 + Math.PI * 40 + 135;

/** A dash array that fills `share` (0 to 1) of the wire with gold. */
export function clipDash(share: number): string {
  const filled = Math.max(0, Math.min(1, share)) * CLIP_LENGTH;
  return `${filled.toFixed(1)} ${Math.ceil(CLIP_LENGTH) + 10}`;
}

export async function loadFont(weight: 400 | 600): Promise<Buffer> {
  return readFile(
    join(process.cwd(), "node_modules/@fontsource/space-grotesk/files", `space-grotesk-latin-${weight}-normal.woff`),
  );
}

export async function ogFonts() {
  const [regular, semibold] = await Promise.all([loadFont(400), loadFont(600)]);
  return [
    { name: "Space Grotesk", data: regular, weight: 400 as const, style: "normal" as const },
    { name: "Space Grotesk", data: semibold, weight: 600 as const, style: "normal" as const },
  ];
}
