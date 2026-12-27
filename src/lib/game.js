// Game layer for Chai Lover: Snapchat-style streak flame with a weekly
// freeze, achievement badges, and the 10-second kulhad tap game challenge
// links. Pure logic only (no DOM), so every rule is unit tested in Node.
//
// The chai history itself stays in chaiStore.js state ({ days, log }).
// This module owns a small "meta" record kept next to it:
//
// {
//   frozenDays: ['2026-12-26'],          // missed days a freeze saved
//   bestStreak: 12,                      // longest run ever (never shrinks)
//   badges: { 'pehli-chai': '2026-12-27' }, // badge id -> earned date
//   milestones: { '7:2026-12-21': true },   // celebrated streak milestones
//   earlyBird: true, nightOwl: false,    // time-of-day chai flags
//   tapBest: 86,                         // best tap-game score
// }

import { TYPE_IDS, dateKey, dayTotal, shiftKey } from './chaiStore.js';

export const STREAK_MILESTONES = [3, 7, 15, 30, 100];
export const TAP_GAME_SECONDS = 10;
export const TAP_SCORE_MAX = 400;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function emptyGameMeta() {
  return {
    frozenDays: [],
    bestStreak: 0,
    badges: {},
    milestones: {},
    earlyBird: false,
    nightOwl: false,
    tapBest: 0,
  };
}

function cleanInt(value, min, max) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

/** Accept anything from localStorage, return a safe meta record. */
export function normalizeGameMeta(raw) {
  const meta = emptyGameMeta();
  if (!raw || typeof raw !== 'object') return meta;
  if (Array.isArray(raw.frozenDays)) {
    meta.frozenDays = [...new Set(raw.frozenDays.filter((d) => DATE_RE.test(d)))].sort().slice(-60);
  }
  meta.bestStreak = cleanInt(raw.bestStreak, 0, 3650);
  if (raw.badges && typeof raw.badges === 'object') {
    for (const [id, day] of Object.entries(raw.badges)) {
      if (BADGE_IDS.has(id) && DATE_RE.test(day)) meta.badges[id] = day;
    }
  }
  if (raw.milestones && typeof raw.milestones === 'object') {
    for (const key of Object.keys(raw.milestones)) {
      if (/^\d+:\d{4}-\d{2}-\d{2}$/.test(key)) meta.milestones[key] = true;
    }
  }
  meta.earlyBird = Boolean(raw.earlyBird);
  meta.nightOwl = Boolean(raw.nightOwl);
  meta.tapBest = cleanInt(raw.tapBest, 0, TAP_SCORE_MAX);
  return meta;
}

// ---------------------------------------------------------------------------
// Streak flame + weekly freeze
// ---------------------------------------------------------------------------

/** Monday of the week a date key belongs to (freeze resets every Monday). */
export function weekStartKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const sinceMonday = (date.getDay() + 6) % 7;
  return shiftKey(key, -sinceMonday);
}

function hasChai(state, key) {
  return dayTotal(state.days[key]) > 0;
}

/** A day keeps the streak alive if chai was counted or a freeze saved it. */
function dayAlive(state, meta, key) {
  return hasChai(state, key) || meta.frozenDays.includes(key);
}

/** Freeze token for the week of `key`: one per week, Monday to Sunday. */
export function freezeAvailable(meta, key) {
  const week = weekStartKey(key);
  return !meta.frozenDays.some((d) => weekStartKey(d) === week);
}

/**
 * Current run length. Today still empty does not break the streak until
 * the day is over, so counting may start from yesterday. Frozen days
 * count as alive days inside the run.
 */
export function currentStreak(state, meta, today = dateKey()) {
  let cursor = dayAlive(state, meta, today) ? today : shiftKey(today, -1);
  let count = 0;
  while (dayAlive(state, meta, cursor)) {
    count += 1;
    cursor = shiftKey(cursor, -1);
  }
  return count;
}

/** First day of the current run (for milestone celebration keys). */
export function streakRunStart(state, meta, today = dateKey()) {
  const count = currentStreak(state, meta, today);
  if (count === 0) return null;
  const end = dayAlive(state, meta, today) ? today : shiftKey(today, -1);
  return shiftKey(end, -(count - 1));
}

/** Longest run anywhere in history, frozen days included. */
export function longestStreak(state, meta) {
  const alive = new Set([
    ...Object.keys(state.days).filter((k) => hasChai(state, k)),
    ...meta.frozenDays,
  ]);
  let best = 0;
  for (const key of alive) {
    if (alive.has(shiftKey(key, -1))) continue; // only count from run starts
    let count = 0;
    let cursor = key;
    while (alive.has(cursor)) {
      count += 1;
      cursor = shiftKey(cursor, 1);
    }
    best = Math.max(best, count);
  }
  return best;
}

/**
 * Auto-apply the weekly freeze when exactly yesterday was missed but the
 * run before it was alive and this week's freeze is still unused. Only
 * yesterday is ever frozen — old history is never rewritten, so existing
 * users keep exactly the streak they had, plus this safety net.
 * Returns { meta, frozeDay } where frozeDay is the saved date or null.
 */
export function reconcileFreeze(state, meta, today = dateKey()) {
  const yesterday = shiftKey(today, -1);
  const dayBefore = shiftKey(today, -2);
  const shouldFreeze =
    !hasChai(state, yesterday) &&
    !meta.frozenDays.includes(yesterday) &&
    hasChai(state, dayBefore) &&
    freezeAvailable(meta, yesterday);
  if (!shouldFreeze) return { meta, frozeDay: null };
  return {
    meta: { ...meta, frozenDays: [...meta.frozenDays, yesterday].sort().slice(-60) },
    frozeDay: yesterday,
  };
}

/**
 * Everything the streak card needs to render, in one place.
 * status: 'lit' (chai done today), 'waiting' (not yet, plenty of day
 * left), 'at-risk' (evening, flame dimming), 'frozen' (yesterday was
 * saved by the freeze and today is still open), 'zero' (no run).
 */
export function streakInfo(state, meta, today = dateKey(), now = new Date()) {
  const current = currentStreak(state, meta, today);
  const best = Math.max(meta.bestStreak, longestStreak(state, meta), current);
  const todayDone = hasChai(state, today);
  const yesterday = shiftKey(today, -1);
  const frozeYesterday = meta.frozenDays.includes(yesterday);
  const hour = now.getHours();
  const hoursLeft = Math.max(0, Math.ceil(24 - hour - now.getMinutes() / 60));

  let status = 'zero';
  if (current > 0 && todayDone) status = 'lit';
  else if (current > 0 && frozeYesterday) status = 'frozen';
  else if (current > 0 && hour >= 17) status = 'at-risk';
  else if (current > 0) status = 'waiting';

  const nextMilestone = STREAK_MILESTONES.find((m) => m > current) || null;
  return {
    current,
    best,
    todayDone,
    frozeYesterday,
    freezeReady: freezeAvailable(meta, today),
    status,
    hoursLeft,
    nextMilestone,
    runStart: streakRunStart(state, meta, today),
  };
}

/**
 * If today's first chai just landed the streak exactly on a milestone
 * that has not been celebrated for this run, return that milestone.
 */
export function milestoneToCelebrate(state, meta, today = dateKey()) {
  if (!hasChai(state, today)) return null;
  const current = currentStreak(state, meta, today);
  if (!STREAK_MILESTONES.includes(current)) return null;
  const runStart = streakRunStart(state, meta, today);
  const key = `${current}:${runStart}`;
  return meta.milestones[key] ? null : { milestone: current, key };
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------

/** Numbers every badge rule reads from, derived from history + meta. */
export function badgeStats(state, meta, today = dateKey()) {
  const typeTotals = Object.fromEntries(TYPE_IDS.map((id) => [id, 0]));
  let total = 0;
  let bestDay = 0;
  for (const day of Object.values(state.days)) {
    const t = dayTotal(day);
    total += t;
    bestDay = Math.max(bestDay, t);
    for (const id of TYPE_IDS) typeTotals[id] += day[id] || 0;
  }
  const info = streakInfo(state, meta, today);
  return {
    total,
    bestDay,
    typeTotals,
    streakCurrent: info.current,
    streakBest: info.best,
    earlyBird: meta.earlyBird,
    nightOwl: meta.nightOwl,
    tapBest: meta.tapBest,
  };
}

// icon: key into the badge icon set in the UI. shart = the condition
// shown on locked badges, in the same polished English as the site.
export const BADGES = [
  { id: 'pehli-chai', name: 'The First Kulhad', shart: 'Count your very first chai', icon: 'kulhad',
    line: 'The journey begins. The first kulhad is always the dearest.',
    earned: (s) => s.total >= 1 },
  { id: 'streak-3', name: 'Three Days of Fire', shart: 'Keep a 3-day streak', icon: 'flame',
    line: 'Three days in a row — the flame has caught.',
    earned: (s) => s.streakBest >= 3 },
  { id: 'streak-7', name: 'A Week of Flame', shart: 'Keep a 7-day streak', icon: 'flame7',
    line: 'A whole week, not a day missed. Even the stall keeper is impressed.',
    earned: (s) => s.streakBest >= 7 },
  { id: 'streak-15', name: 'Fifteen & Faithful', shart: 'Keep a 15-day streak', icon: 'flame15',
    line: 'Fifteen days of ritual. This is no longer a habit — it is a signature.',
    earned: (s) => s.streakBest >= 15 },
  { id: 'streak-30', name: 'Sovereign of the Month', shart: 'Keep a 30-day streak', icon: 'crown',
    line: 'Thirty days, thirty kulhad tales. Long live the sovereign of chai.',
    earned: (s) => s.streakBest >= 30 },
  { id: 'din-5', name: 'The Five-Cup Day', shart: 'Drink 5 chai in one day', icon: 'cups5',
    line: 'Five cups in a day. The kettle itself salutes you.',
    earned: (s) => s.bestDay >= 5 },
  { id: 'din-10', name: 'Ten-Cup Thunder', shart: 'Drink 10 chai in one day', icon: 'cups10',
    line: 'Ten cups in one day — that is not a habit, that is thunder.',
    earned: (s) => s.bestDay >= 10 },
  { id: 'din-15', name: 'Limit Legend', shart: 'Reach the full 15-cup limit in a day', icon: 'legend',
    line: 'You touched the very limit. A legend, certainly — now drink some water.',
    earned: (s) => s.bestDay >= 15 },
  { id: 'adrak-25', name: 'Ginger Devotee', shart: 'Drink 25 ginger chai in all', icon: 'adrak',
    line: 'The warm bite of ginger is your signature now.',
    earned: (s) => s.typeTotals.adrak >= 25 },
  { id: 'masala-25', name: 'Masala Maestro', shart: 'Drink 25 masala chai in all', icon: 'masala',
    line: 'Without masala, chai is unfinished — you have proved it.',
    earned: (s) => s.typeTotals.masala >= 25 },
  { id: 'total-50', name: 'The Fifty Kulhad Club', shart: 'Reach 50 chai in all', icon: 'club50',
    line: 'Fifty kulhads deep. Your membership is sealed in clay.',
    earned: (s) => s.total >= 50 },
  { id: 'total-100', name: 'Hundred Kulhad Sovereign', shart: 'Reach 100 chai in all', icon: 'club100',
    line: 'One hundred kulhads. Your name belongs on the stall wall.',
    earned: (s) => s.total >= 100 },
  { id: 'subah-ki-chai', name: 'Sentinel of Dawn', shart: 'Count a chai before 8 in the morning', icon: 'sun',
    line: 'A kulhad before the sun. The morning now fears you.',
    earned: (s) => s.earlyBird },
  { id: 'raat-ki-chai', name: 'Midnight Wanderer', shart: 'Count a chai after 10 at night', icon: 'moon',
    line: 'Deep night, strong chai. Sleep can wait until tomorrow.',
    earned: (s) => s.nightOwl },
];

const BADGE_IDS = new Set(BADGES.map((b) => b.id));

export function badgeById(id) {
  return BADGES.find((b) => b.id === id) || null;
}

/** Badge ids whose condition is met right now. */
export function earnedBadgeIds(stats) {
  return BADGES.filter((b) => b.earned(stats)).map((b) => b.id);
}

/**
 * Badges newly earned compared to what meta already recorded. The caller
 * decides whether to celebrate them or record them silently (first load
 * with old history records silently, so nobody gets 10 popups at once).
 */
export function newlyEarnedBadges(state, meta, today = dateKey()) {
  const stats = badgeStats(state, meta, today);
  return earnedBadgeIds(stats).filter((id) => !meta.badges[id]);
}

/** Record badges as earned on `today`; returns the updated meta. */
export function recordBadges(meta, ids, today = dateKey()) {
  if (!ids.length) return meta;
  const badges = { ...meta.badges };
  for (const id of ids) if (BADGE_IDS.has(id) && !badges[id]) badges[id] = today;
  return { ...meta, badges };
}

// ---------------------------------------------------------------------------
// Tap game challenge links (#tap=...), same encoding family as score links
// ---------------------------------------------------------------------------

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
    + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function normalizeChallenge(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.name || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const score = cleanInt(raw.score, 0, TAP_SCORE_MAX);
  if (!name || score <= 0) return null;
  return { name, score };
}

export function encodeChallenge(challenge) {
  const clean = normalizeChallenge(challenge);
  if (!clean) return '';
  return toBase64Url(JSON.stringify({ n: clean.name, s: clean.score }));
}

export function decodeChallenge(value) {
  if (typeof value !== 'string' || !value || value.length > 256) return null;
  try {
    const raw = JSON.parse(fromBase64Url(value));
    return normalizeChallenge({ name: raw.n, score: raw.s });
  } catch {
    return null;
  }
}

export function buildTapUrl(baseUrl, challenge) {
  const encoded = encodeChallenge(challenge);
  if (!encoded) return '';
  const base = String(baseUrl || '').split('#')[0];
  return `${base}#tap=${encoded}`;
}

export function parseTapHash(hash) {
  if (typeof hash !== 'string') return null;
  const match = hash.match(/[#&]tap=([A-Za-z0-9_-]+)/);
  return match ? decodeChallenge(match[1]) : null;
}
