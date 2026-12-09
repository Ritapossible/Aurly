/** A paperclip drawn as one wire. Gold runs along the wire from its inner end as `share` grows. */

const WIRE =
  "M 50 80 L 50 230 A 20 20 0 0 0 90 230 L 90 55 A 32.5 32.5 0 0 0 25 55 L 25 245 A 40 40 0 0 0 105 245 L 105 110";

export function Paperclip({ share, label }: { share: number; label: string }) {
  const filled = Math.max(0, Math.min(1, share)) * 100;
  return (
    <svg className="paperclip" viewBox="0 0 130 300" role="img" aria-label={label}>
      <defs>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f6d77a" />
          <stop offset="45%" stopColor="#d4a72c" />
          <stop offset="100%" stopColor="#a8790f" />
        </linearGradient>
      </defs>
      <path d={WIRE} className="paperclip-wire" pathLength={100} />
      <path
        d={WIRE}
        className="paperclip-gold"
        pathLength={100}
        stroke="url(#gold)"
        strokeDasharray={`${filled} 100`}
        style={{ opacity: filled > 0 ? 1 : 0 }}
      />
    </svg>
  );
}
