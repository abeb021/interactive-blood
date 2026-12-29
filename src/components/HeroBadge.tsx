/**
 * Minimal rotating study-book badge for the cover.
 * Circular text and pulsing rings — no external assets or dependencies.
 */
export function HeroBadge() {
  return (
    <div className="hero-badge" aria-hidden="true">
      <svg viewBox="0 0 240 240" className="hero-badge-svg">
        <defs>
          <path
            id="blood-badge-circle"
            d="M120,120 m-91,0 a91,91 0 1,1 182,0 a91,91 0 1,1 -182,0"
          />
        </defs>
        <g className="hero-badge-ring">
          <text className="hero-badge-text">
            <textPath href="#blood-badge-circle" startOffset="0">
              Blood · Study book · From Go to Blood · Blood · Study book · From Go to Blood ·
            </textPath>
          </text>
        </g>
        <g className="hero-badge-pulses">
          <circle cx="120" cy="120" r="3.5" className="hero-badge-core" />
          <circle cx="120" cy="120" r="9" className="hero-badge-pulse p1" />
          <circle cx="120" cy="120" r="9" className="hero-badge-pulse p2" />
          <circle cx="120" cy="120" r="9" className="hero-badge-pulse p3" />
          <circle cx="120" cy="120" r="9" className="hero-badge-pulse p4" />
        </g>
      </svg>
    </div>
  );
}
