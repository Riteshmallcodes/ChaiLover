// Streak flame card, badge shelf, tap game and celebration popup.
// Sab kulhad style me: mitti, cream, chai-amber — index.css ke tokens par.

import { useEffect, useMemo, useRef, useState } from 'react';
import { BADGES, TAP_GAME_SECONDS } from '../lib/game.js';
import { playCelebrate, playCoin, playTap } from '../lib/sound.js';

// ---------------------------------------------------------------------------
// Badi flame (streak card + celebration)
// ---------------------------------------------------------------------------

export function BigFlame({ status = 'lit', size = 92, popKey = 0 }) {
  const cls =
    status === 'lit' || status === 'frozen'
      ? 'flame-lit'
      : status === 'at-risk'
        ? 'flame-risk'
        : status === 'zero'
          ? 'flame-zero'
          : 'flame-waiting';
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      {(status === 'lit' || status === 'frozen') &&
        [0, 1, 2, 3].map((i) => (
          <span
            key={i}
            aria-hidden="true"
            className="ember absolute rounded-full"
            style={{
              width: 5,
              height: 5,
              left: `${38 + i * 9}%`,
              bottom: '16%',
              background: i % 2 ? '#f0a832' : '#d97c42',
              animationDelay: `${i * 0.45}s`,
              '--drift': `${(i - 1.5) * 9}px`,
            }}
          />
        ))}
      <svg
        key={popKey}
        className={`${cls} ${popKey ? 'flame-pop' : ''}`}
        width={size}
        height={size}
        viewBox="0 0 100 100"
        role="img"
        aria-label="Streak flame"
      >
        <defs>
          <linearGradient id="flame-outer" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#93420f" />
            <stop offset="45%" stopColor="#d97c42" />
            <stop offset="100%" stopColor="#f0a832" />
          </linearGradient>
          <linearGradient id="flame-inner" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#e8a33d" />
            <stop offset="100%" stopColor="#ffe3a3" />
          </linearGradient>
        </defs>
        <path
          d="M50 4c3 14-6 21-12.5 28C30.5 39.5 26 46 26 56a24 24 0 0 0 48 0c0-7.5-3.2-13.5-7.5-19-1.8 4.5-4.6 7.8-8.8 10C60 36 57 17 50 4Z"
          fill="url(#flame-outer)"
        />
        <path
          d="M50 38c2 8-3.4 11.6-7 15.4C39.6 57 37.5 60.4 37.5 65a12.5 12.5 0 0 0 25 0c0-4-1.7-7.2-4-10.2-1 2.4-2.5 4.2-4.7 5.4C55 54.4 53.6 45 50 38Z"
          fill="url(#flame-inner)"
        />
        <ellipse cx="50" cy="70" rx="7" ry="9" fill="#fff3d6" opacity="0.9" />
      </svg>
    </span>
  );
}

const STREAK_LINES = {
  lit: 'Today\'s chai is counted — the flame burns bright. Keep it so.',
  waiting: 'The first cup of the day still awaits. One kulhad, and the flame leaps again.',
  'at-risk': 'The flame is fading. One cup now, and the streak survives.',
  frozen: 'A freeze saved yesterday. Count today\'s chai and light the flame anew.',
  zero: 'Count your first chai, and your flame will be lit.',
};

export function StreakCard({ info, popKey }) {
  const { current, best, status, hoursLeft, freezeReady, frozeYesterday, nextMilestone } = info;
  return (
    <div className="card streak-card mt-6 p-5" aria-label={`Chai streak, ${current} days`}>
      <div className="flex items-center gap-4 sm:gap-5">
        <BigFlame status={status} size={86} popKey={popKey} />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Chai streak</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span key={current} className="count-pop tabular font-display text-5xl font-extrabold leading-none" style={{ color: 'var(--terracotta)' }}>
              {current}
            </span>
            <span className="font-display text-lg font-bold">days of fire</span>
            {status === 'at-risk' && (
              <span
                className="tabular rounded-full border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide"
                style={{ borderColor: 'var(--terracotta)', color: 'var(--terracotta)', background: 'var(--accent-soft)' }}
                role="status"
              >
                {hoursLeft}h left
              </span>
            )}
          </p>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            {STREAK_LINES[status]}
          </p>
          <p className="tabular mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            <span>Best streak: {best} days</span>
            <span aria-hidden="true">·</span>
            <span style={{ color: freezeReady ? 'var(--green)' : 'var(--muted)' }}>
              {frozeYesterday
                ? 'Freeze saved yesterday'
                : freezeReady
                  ? 'This week\'s freeze is ready'
                  : 'This week\'s freeze is spent'}
            </span>
          </p>
          {nextMilestone && current > 0 && (
            <div className="mt-3">
              <div
                className="h-2 overflow-hidden rounded-full"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                role="progressbar"
                aria-valuenow={current}
                aria-valuemin={0}
                aria-valuemax={nextMilestone}
                aria-label={`Next milestone ${nextMilestone} days, currently ${current} days`}
              >
                <div
                  className="bar-fill h-full rounded-full"
                  style={{
                    width: `${Math.min(100, (current / nextMilestone) * 100)}%`,
                    background: 'linear-gradient(90deg, var(--terracotta), var(--accent))',
                  }}
                />
              </div>
              <p className="tabular mt-1.5 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                Next milestone: {nextMilestone} days ({nextMilestone - current} to go)
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Badge icons + shelf
// ---------------------------------------------------------------------------

function BadgeIcon({ icon, size = 30 }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };
  switch (icon) {
    case 'kulhad':
      return (
        <svg {...common}>
          <path d="M5 8h14l-1.8 10.2A2.6 2.6 0 0 1 14.6 20H9.4a2.6 2.6 0 0 1-2.6-1.8Z" />
          <ellipse cx="12" cy="8" rx="7" ry="1.6" />
          <path d="M9.5 4.6c0-1 .8-1.2.8-2.1M13.8 4.6c0-1 .8-1.2.8-2.1" />
        </svg>
      );
    case 'flame':
    case 'flame7':
    case 'flame15':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M12 2.5c.9 3-1.1 4.6-2.4 6C8.2 10 7.2 11.3 7.2 13.1A4.9 4.9 0 0 0 17 13c0-1.5-.7-2.8-1.6-4-.4.9-1 1.6-1.8 2.1.4-2.7-.2-6-1.6-8.6Zm0 19a7 7 0 0 1-7-7c0-2.7 1.4-4.7 2.9-6.3C9.5 6.4 11.2 4.6 11 1.2c3.2 1.8 5 4.7 5.2 7.7.7-.5 1.2-1.3 1.6-2.2 1.3 1.7 2.2 3.6 2.2 6A7 7 0 0 1 12 21.5Z" transform="scale(0.94) translate(0.8 0)" />
        </svg>
      );
    case 'crown':
      return (
        <svg {...common}>
          <path d="M4 18.5 2.8 7.5 8.5 11 12 5l3.5 6 5.7-3.5L20 18.5Z" />
          <path d="M5 21h14" />
        </svg>
      );
    case 'cups5':
    case 'cups10':
      return (
        <svg {...common}>
          <path d="M4 10h9v4.5A4.5 4.5 0 0 1 8.5 19h-0A4.5 4.5 0 0 1 4 14.5Z" />
          <path d="M13 11.5h1.6a2.4 2.4 0 0 1 0 4.8H13" />
          <path d="M16.5 5.5h3M18 3.8v3.4" />
          <path d="M6.8 6.8c0-.9.7-1.1.7-2M10 6.8c0-.9.7-1.1.7-2" />
        </svg>
      );
    case 'legend':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="m12 2.6 2.8 5.9 6.5.8-4.8 4.4 1.3 6.4L12 17l-5.8 3.1 1.3-6.4L2.7 9.3l6.5-.8Z" />
        </svg>
      );
    case 'adrak':
      return (
        <svg {...common}>
          <path d="M12 21c-4 0-7-2.6-7-6 0-2 1.2-3.4 2.6-4.4C7 8.6 8.4 6.5 10.6 6c.6-1.7 2-3 3.9-3-.2 1.6.3 3 1.4 4.1 2 .3 3.6 2 3.6 4.1 0 1.4-.7 2.6-1.7 3.4.4.7.7 1.5.7 2.4 0 2.2-2.9 4-6.5 4Z" />
          <path d="M9.5 14.5c1.2.8 2.8 1 4.3.5" />
        </svg>
      );
    case 'masala':
      return (
        <svg {...common}>
          <path d="M4 12h16a8 8 0 0 1-16 0Z" />
          <path d="M8 21h8" />
          <circle cx="9" cy="8.5" r="1" fill="currentColor" />
          <circle cx="13" cy="6.8" r="1" fill="currentColor" />
          <circle cx="16" cy="9" r="1" fill="currentColor" />
          <path d="M6.5 9.5c1-1.6 3-2.4 5-2.2" />
        </svg>
      );
    case 'club50':
    case 'club100':
      return (
        <svg {...common}>
          <circle cx="12" cy="10" r="6.5" />
          <path d="m8.6 15.4-1.8 5.6 5.2-2.7 5.2 2.7-1.8-5.6" />
          <path d="m12 6.8 1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'sun':
      return (
        <svg {...common}>
          <circle cx="12" cy="13" r="4" />
          <path d="M12 4v2M4.9 6.9l1.4 1.4M19.1 6.9l-1.4 1.4M3 19h18M7 16.5c1.6-1 3.2-1 4.8 0s3.2 1 4.8 0" />
        </svg>
      );
    case 'moon':
      return (
        <svg {...common}>
          <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />
          <path d="M17.5 3.5v3M16 5h3" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

const BADGE_NUMBER = { flame7: '7', flame15: '15', cups5: '5', cups10: '10', club50: '50', club100: '100' };

export function BadgeMedal({ badge, size = 68, earned = true }) {
  return (
    <span className="relative inline-block shrink-0" aria-hidden="true">
      <span className="badge-medal" style={{ width: size, height: size }}>
        <span className="relative z-[1] grid place-items-center">
          <BadgeIcon icon={badge.icon} size={Math.round(size * 0.46)} />
        </span>
      </span>
      {BADGE_NUMBER[badge.icon] && earned && (
        <span
          className="tabular absolute -bottom-1 -right-1 grid place-items-center rounded-full font-display font-extrabold"
          style={{
            minWidth: Math.round(size * 0.36),
            height: Math.round(size * 0.36),
            padding: '0 4px',
            fontSize: Math.round(size * 0.22),
            background: 'linear-gradient(180deg, #f3cd6b, #d9a521)',
            color: '#4a2c04',
            border: '2px solid var(--surface)',
            boxShadow: '0 4px 10px -4px rgba(90,52,16,0.6)',
          }}
        >
          {BADGE_NUMBER[badge.icon]}
        </span>
      )}
    </span>
  );
}

export function BadgeShelf({ earnedDates, onShareBadge, sharingBadgeId = null }) {
  const earnedCount = BADGES.filter((b) => earnedDates[b.id]).length;
  return (
    <>
      <p className="tabular mt-3 text-sm font-semibold" style={{ color: 'var(--muted)' }}>
        {earnedCount} of {BADGES.length} badges earned
        {earnedCount === BADGES.length
          ? ' — the shelf is complete. Sovereign of chai!'
          : ' — each new honour will shine here.'}
      </p>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {BADGES.map((badge, i) => {
          const earnedOn = earnedDates[badge.id];
          const earned = Boolean(earnedOn);
          return (
            <article
              key={badge.id}
              className={`card badge-tile lb-row p-4 text-center ${earned ? '' : 'badge-locked'}`}
              style={{ animationDelay: `${i * 40}ms` }}
              aria-label={earned ? `${badge.name} badge earned` : `${badge.name} badge locked: ${badge.shart}`}
            >
              <div className={`mx-auto w-fit ${earned ? 'badge-shine rounded-full' : ''}`}>
                <BadgeMedal badge={badge} earned={earned} />
              </div>
              <h3 className="mt-3 font-display text-[15px] font-bold leading-tight">{badge.name}</h3>
              {earned ? (
                <>
                  <p className="tabular mt-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--green)' }}>
                    Earned · {earnedOn}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {badge.line}
                  </p>
                  <button
                    type="button"
                    onClick={() => onShareBadge(badge)}
                    disabled={sharingBadgeId === badge.id}
                    aria-busy={sharingBadgeId === badge.id}
                    className="btn-ghost mt-3 min-h-[40px] px-4 text-xs font-bold disabled:opacity-60"
                  >
                    {sharingBadgeId === badge.id ? 'Making image…' : 'Share this badge'}
                  </button>
                </>
              ) : (
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {badge.shart}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Tap game: 10 second, kulhad par tap, chai chhalke
// ---------------------------------------------------------------------------

function TapKulhad({ fill, bounceKey, running }) {
  // fill 0..1: chai ka level tap ke saath upar chadhta hai.
  const surfaceY = 118 - fill * 46;
  return (
    <svg
      key={bounceKey}
      className={bounceKey ? 'tap-bounce' : ''}
      width="190"
      height="190"
      viewBox="0 0 190 190"
      role="img"
      aria-label="The tappable kulhad"
    >
      <defs>
        <linearGradient id="tap-clay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cf7434" />
          <stop offset="55%" stopColor="#a44a1e" />
          <stop offset="100%" stopColor="#7c3315" />
        </linearGradient>
        <linearGradient id="tap-chai" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e8a33d" />
          <stop offset="100%" stopColor="#9c5c07" />
        </linearGradient>
        <clipPath id="tap-clip">
          <path d="M38 62h114l-11 88a16 16 0 0 1-16 13H65a16 16 0 0 1-16-13Z" />
        </clipPath>
      </defs>
      <ellipse cx="95" cy="172" rx="52" ry="9" fill="rgba(60,32,8,0.28)" />
      {running && (
        <>
          <path className="lb-steam" d="M76 44c0-7 5-8 5-15" fill="none" stroke="var(--muted)" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
          <path className="lb-steam" style={{ animationDelay: '0.6s' }} d="M97 44c0-7 5-8 5-15" fill="none" stroke="var(--muted)" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
          <path className="lb-steam" style={{ animationDelay: '1.1s' }} d="M116 44c0-7 5-8 5-15" fill="none" stroke="var(--muted)" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
        </>
      )}
      <path d="M38 62h114l-11 88a16 16 0 0 1-16 13H65a16 16 0 0 1-16-13Z" fill="url(#tap-clay)" />
      <g clipPath="url(#tap-clip)">
        <rect x="30" y={surfaceY} width="130" height="120" fill="url(#tap-chai)" opacity="0.92" />
        <path d="M34 96c18 8 40 11 61 11s43-3 61-11" fill="none" stroke="#fff3d6" strokeWidth="4" strokeLinecap="round" opacity="0.4" />
        <path d="M42 126c16 7 34 10 53 10s37-3 53-10" fill="none" stroke="#5d2c0c" strokeWidth="4" strokeLinecap="round" opacity="0.35" />
        <rect x="30" y="52" width="130" height="16" fill="#000" opacity="0.16" />
      </g>
      <ellipse cx="95" cy="62" rx="57" ry="10" fill="#f3d9ae" stroke="#93420f" strokeWidth="4" />
      <ellipse cx="95" cy="62" rx="46" ry="7" fill="url(#tap-chai)" />
      <ellipse cx="78" cy="60" rx="16" ry="3" fill="#fff3d6" opacity="0.65" />
    </svg>
  );
}

export function TapGame({ best, muted, challenge, onFinish, onShareChallenge }) {
  const [phase, setPhase] = useState('idle'); // idle | running | done
  const [taps, setTaps] = useState(0);
  const [remainingMs, setRemainingMs] = useState(TAP_GAME_SECONDS * 1000);
  const [bounceKey, setBounceKey] = useState(0);
  const [drops, setDrops] = useState([]);
  const [finalScore, setFinalScore] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const tapsRef = useRef(0);
  const endRef = useRef(0);
  const timerRef = useRef(null);
  const dropId = useRef(0);

  useEffect(() => () => window.clearInterval(timerRef.current), []);

  const finish = () => {
    window.clearInterval(timerRef.current);
    const score = tapsRef.current;
    setFinalScore(score);
    setPhase('done');
    setRemainingMs(0);
    const beatBest = score > best;
    setIsNewBest(beatBest);
    if (challenge && score > challenge.score) playCelebrate(muted);
    else playCoin(muted);
    onFinish(score);
  };

  const start = () => {
    tapsRef.current = 0;
    setTaps(0);
    setDrops([]);
    setIsNewBest(false);
    setPhase('running');
    endRef.current = Date.now() + TAP_GAME_SECONDS * 1000;
    setRemainingMs(TAP_GAME_SECONDS * 1000);
    window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      const left = endRef.current - Date.now();
      if (left <= 0) finish();
      else setRemainingMs(left);
    }, 31);
  };

  const handleTap = (event) => {
    event.preventDefault();
    if (phase !== 'running') return;
    if (Date.now() >= endRef.current) return;
    tapsRef.current += 1;
    const count = tapsRef.current;
    setTaps(count);
    setBounceKey(count);
    playTap(muted, count % 25);
    // Chai ki boondein: har tap par 3 boond chhalakti hain.
    const burst = [0, 1, 2].map(() => ({
      id: (dropId.current += 1),
      sx: `${Math.round((Math.random() - 0.5) * 130)}px`,
      sy: `${-Math.round(34 + Math.random() * 52)}px`,
      left: `${44 + Math.random() * 12}%`,
    }));
    setDrops((prev) => [...prev.slice(-14), ...burst]);
    window.setTimeout(() => {
      setDrops((prev) => prev.filter((d) => !burst.some((b) => b.id === d.id)));
    }, 480);
  };

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const timerShare = phase === 'idle' ? 100 : (remainingMs / (TAP_GAME_SECONDS * 1000)) * 100;
  const fill = Math.min(1, taps / 90);
  const beatChallenge = challenge && finalScore > challenge.score;

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-5 pt-5 sm:px-6">
        <div>
          <p className="font-display text-base font-bold">Ten seconds. How many taps?</p>
          <p className="tabular text-xs" style={{ color: 'var(--muted)' }}>
            Your best: {best} taps
            {challenge ? ` · ${challenge.name} dares you: beat ${challenge.score} taps` : ''}
          </p>
        </div>
        <div className="tabular ml-auto text-right" aria-live="polite">
          <p className="font-display text-4xl font-extrabold leading-none" style={{ color: 'var(--terracotta)' }}>
            {phase === 'done' ? finalScore : taps}
          </p>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
            {phase === 'running' ? `${secondsLeft}s left` : 'tap score'}
          </p>
        </div>
      </div>

      <div className="px-5 pt-4 sm:px-6">
        <div
          className="h-2.5 overflow-hidden rounded-full"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
          role="progressbar"
          aria-valuenow={Math.round(timerShare)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tap game time remaining"
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${timerShare}%`,
              background: remainingMs < 3000 && phase === 'running'
                ? 'var(--terracotta)'
                : 'linear-gradient(90deg, var(--terracotta), var(--accent))',
              transition: 'width 40ms linear',
            }}
          />
        </div>
      </div>

      <div
        className="tap-stage relative mx-4 mb-4 mt-4 grid min-h-[300px] place-items-center rounded-[18px] border sm:mx-5"
        style={{ borderColor: 'var(--border)' }}
        onPointerDown={handleTap}
        onContextMenu={(e) => e.preventDefault()}
        role={phase === 'running' ? 'button' : undefined}
        aria-label={phase === 'running' ? 'Tap the kulhad' : undefined}
      >
        <div className="relative">
          <TapKulhad fill={fill} bounceKey={bounceKey} running={phase === 'running'} />
          {drops.map((d) => (
            <span
              key={d.id}
              aria-hidden="true"
              className="splash-drop"
              style={{ left: d.left, top: '24%', '--sx': d.sx, '--sy': d.sy }}
            />
          ))}
          {phase === 'running' && taps > 0 && (
            <span
              key={taps}
              aria-hidden="true"
              className="score-float tabular absolute left-1/2 top-[8%] -translate-x-1/2 font-display text-xl font-extrabold"
              style={{ color: 'var(--accent-strong)' }}
            >
              +1
            </span>
          )}
        </div>

        {phase !== 'running' && (
          <div
            className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2.5 rounded-b-[18px] px-4 pb-5 pt-10 text-center"
            style={{ background: 'linear-gradient(180deg, transparent, color-mix(in srgb, var(--surface) 92%, transparent) 45%)' }}
          >
            {phase === 'done' ? (
              <>
                <p className="font-display text-lg font-extrabold" role="status">
                  {beatChallenge
                    ? `You beat ${challenge.name}! ${finalScore} taps`
                    : isNewBest
                      ? `A new personal best! ${finalScore} taps`
                      : `${finalScore} taps — your best still stands at ${Math.max(best, finalScore)}`}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    className="btn-primary min-h-[48px] px-5"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onShareChallenge(finalScore)}
                  >
                    Challenge a friend
                  </button>
                  <button
                    type="button"
                    className="btn-ghost min-h-[48px] px-5 font-bold"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={start}
                  >
                    Play again
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="max-w-sm text-sm" style={{ color: 'var(--muted)' }}>
                  {challenge
                    ? `${challenge.name} set the mark at ${challenge.score} taps. Press start and tap the kulhad like the kettle is boiling over.`
                    : 'Press start, then tap the kulhad as fast as you can. Chai will splash, and so will your score.'}
                </p>
                <button
                  type="button"
                  className="btn-primary min-h-[52px] px-8 font-display text-lg"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={start}
                >
                  Start the game
                </button>
                {best > 0 && (
                  <button
                    type="button"
                    className="btn-ghost min-h-[44px] px-4 text-sm font-bold"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onShareChallenge(best)}
                  >
                    Challenge with your best ({best})
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Celebration popup
// ---------------------------------------------------------------------------

const CONFETTI_COLORS = ['#bc5a28', '#e8b53a', '#f0a832', '#3f8a4f', '#fff3d6'];

export function Celebration({ item, onClose, onShare, sharing = false }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 38 }, (_, i) => ({
        id: i,
        left: `${(i * 97) % 100}%`,
        delay: `${((i * 37) % 90) / 100}s`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotate: `${(i * 53) % 180}deg`,
      })),
    [item],
  );
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!item) return null;
  const isBadge = item.kind === 'badge';

  return (
    <div className="celebrate-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={isBadge ? 'A new honour' : 'Streak milestone'}>
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {pieces.map((p) => (
          <span
            key={p.id}
            className="confetti-piece"
            style={{ left: p.left, background: p.color, animationDelay: p.delay, transform: `rotate(${p.rotate})` }}
          />
        ))}
      </div>
      <div
        className="card celebrate-card relative w-full max-w-sm p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="eyebrow justify-center">{isBadge ? 'A new honour' : 'Streak milestone'}</p>
        <div className="mt-5 flex justify-center">
          {isBadge ? (
            <span className="medal-in inline-block">
              <BadgeMedal badge={item.badge} size={104} />
            </span>
          ) : (
            <BigFlame status="lit" size={104} popKey={item.milestone} />
          )}
        </div>
        <h3 className="mt-5 font-display text-2xl font-extrabold">
          {isBadge ? item.badge.name : `${item.milestone} days of fire!`}
        </h3>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
          {isBadge
            ? item.badge.line
            : `${item.milestone} days of chai, without a miss. The flame has become a torch — may it burn on.`}
        </p>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn-primary min-h-[48px] px-4 disabled:opacity-60"
            onClick={() => onShare(item)}
            disabled={sharing}
            aria-busy={sharing}
          >
            {sharing ? 'Making image…' : 'Share it'}
          </button>
          <button type="button" className="btn-ghost min-h-[48px] px-4 font-bold" onClick={onClose} autoFocus>
            Lovely, close
          </button>
        </div>
      </div>
    </div>
  );
}
