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

// icon: key into the badge icon set in the UI. shart = the condition shown
// on locked badges, in the same Hinglish the rest of the site speaks.
export const BADGES = [
  { id: 'pehli-chai', name: 'Pehla Kulhad', shart: 'Pehli chai count karo', icon: 'kulhad',
    line: 'Safar shuru. Pehla kulhad hamesha khaas hota hai.',
    earned: (s) => s.total >= 1 },
  { id: 'streak-3', name: 'Teen Din ki Aag', shart: '3 din ki streak banao', icon: 'flame',
    line: 'Teen din lagatar — flame jal uthi hai.',
    earned: (s) => s.streakBest >= 3 },
  { id: 'streak-7', name: 'Hafta Bhar Flame', shart: '7 din ki streak banao', icon: 'flame7',
    line: 'Poora hafta, ek bhi din khaali nahi. Tapri wala bhi hairaan hai.',
    earned: (s) => s.streakBest >= 7 },
  { id: 'streak-15', name: 'Pandrah Din Pakke', shart: '15 din ki streak banao', icon: 'flame15',
    line: 'Pandrah din ki pakki aadat. Ye ab shauk nahi, pehchan hai.',
    earned: (s) => s.streakBest >= 15 },
  { id: 'streak-30', name: 'Mahina Bhar Maharaja', shart: '30 din ki streak banao', icon: 'crown',
    line: 'Tees din, tees kulhad ki kahani. Chai ke maharaja.',
    earned: (s) => s.streakBest >= 30 },
  { id: 'din-5', name: 'Paanch Cup Wala Din', shart: 'Ek din me 5 chai piyo', icon: 'cups5',
    line: 'Ek din, paanch cup. Kettle ne bhi salaam kiya hoga.',
    earned: (s) => s.bestDay >= 5 },
  { id: 'din-10', name: 'Das Cup Dhamaka', shart: 'Ek din me 10 chai piyo', icon: 'cups10',
    line: 'Das cup ek din me — ye dhamaka hai, aadat nahi.',
    earned: (s) => s.bestDay >= 10 },
  { id: 'din-15', name: 'Limit Legend', shart: 'Ek din me 15 chai (poori limit)', icon: 'legend',
    line: 'Poori 15 ki limit chhoo li. Legend likha jayega, paani bhi piyo.',
    earned: (s) => s.bestDay >= 15 },
  { id: 'adrak-25', name: 'Adrakbaaz', shart: 'Kul 25 adrak chai piyo', icon: 'adrak',
    line: 'Adrak ki teekhi maar hi tumhari pehchan hai.',
    earned: (s) => s.typeTotals.adrak >= 25 },
  { id: 'masala-25', name: 'Masala Maharaj', shart: 'Kul 25 masala chai piyo', icon: 'masala',
    line: 'Masala bina chai adhoori — tumne saabit kar diya.',
    earned: (s) => s.typeTotals.masala >= 25 },
  { id: 'total-50', name: 'Pachaas Kulhad Club', shart: 'Kul 50 chai poori karo', icon: 'club50',
    line: 'Pachaas kulhad ka club. Entry mil gayi.',
    earned: (s) => s.total >= 50 },
  { id: 'total-100', name: 'Sau Kulhad Sartaj', shart: 'Kul 100 chai poori karo', icon: 'club100',
    line: 'Sau kulhad! Tapri ki deewar par naam likhne layak.',
    earned: (s) => s.total >= 100 },
  { id: 'subah-ki-chai', name: 'Subah ka Sipahi', shart: 'Subah 8 baje se pehle chai count karo', icon: 'sun',
    line: 'Suraj se pehle kulhad. Subah tumse darti hai.',
    earned: (s) => s.earlyBird },
  { id: 'raat-ki-chai', name: 'Raat ka Raahi', shart: 'Raat 10 baje ke baad chai count karo', icon: 'moon',
    line: 'Raat gehri, chai kadak. Neend kal dekhenge.',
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
