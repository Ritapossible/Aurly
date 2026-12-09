/**
 * The Aurly mark: a capital A bent from one paperclip wire (the curl at its foot is the clip's
 * bend), dark on a gold tile. The paperclip is the unit the shop sells; the tile is the gold.
 */

export const MARK_WIRE =
  "M 13 40 L 21.6 13.6 Q 24 7 26.4 13.6 L 34.4 38.2 Q 35.4 42.6 31.6 42.6 Q 29.6 42.6 28.9 40.4 L 26.2 31.5 L 18.6 31.5";

export function LogoMark({ size = 32, title }: { size?: number; title?: string }) {
  const id = "aurly-mark-gold";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className="logo-mark"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f7dc8a" />
          <stop offset="50%" stopColor="#d9ab33" />
          <stop offset="100%" stopColor="#a87a12" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill={`url(#${id})`} />
      <path d={MARK_WIRE} fill="none" stroke="#0b0b0b" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      <span className="logo-word">Aurly</span>
    </span>
  );
}
