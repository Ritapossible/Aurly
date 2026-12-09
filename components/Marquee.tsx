const WORDS = ["One gram", "Ten dollars", "Real gold", "Your wallet", "Checked live", "Sell any time"];

/** A slow band of words between the hero and the rest. Still for anyone who prefers less motion. */
export function Marquee() {
  const run = WORDS.map((w) => `${w}`).join("  ·  ");
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        <span>{run}  ·  </span>
        <span>{run}  ·  </span>
      </div>
    </div>
  );
}
