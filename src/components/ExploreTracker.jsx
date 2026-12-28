// Small green glass % ring fixed at the side while exploring.
// At 100% it turns into a tick and the claim card comes back.
export default function ExploreTracker({ percent, done, onTap }) {
  const r = 26;
  const circumference = 2 * Math.PI * r;
  const filled = (Math.min(100, Math.max(0, percent)) / 100) * circumference;
  return (
    <button
      type="button"
      className={`explore-tracker${done ? ' done' : ''}`}
      onClick={onTap}
      aria-label={done ? 'Explored 100 percent. Claim your free chai' : `Explored ${percent} percent`}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle className="explore-ring-bg" cx="32" cy="32" r={r} />
        <circle
          className="explore-ring-fill"
          cx="32" cy="32" r={r}
          strokeDasharray={`${filled} ${circumference}`}
        />
      </svg>
      <span className="explore-tracker-text">{done ? '✓' : `${percent}%`}</span>
    </button>
  );
}
