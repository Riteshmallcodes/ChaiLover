// Doston wala leaderboard — no server, no account.
//
// The site is static (GitHub Pages), so there is no global board. Instead a
// score travels inside a share link: the sender's name, today's chai count,
// streak and all-time total are encoded into the URL hash. When a friend
// opens that link, the entry is saved into THEIR browser's localStorage
// board, next to their own score. Every board is real entries only —
// people whose links you actually opened — never dummy users.
//
// Entry shape: { name, count, streak, total, date: 'YYYY-MM-DD' }
// `date` is the day `count` belongs to, so yesterday's cups never pose as
// today's: stale entries sink below today's rows and show their date.

import { DAILY_LIMIT } from './chaiStore.js';

const MAX_NAME = 24;
const MAX_BOARD = 50;

function cleanName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
}

function clampInt(value, min, max) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function isDateKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** Validate anything (link payload or localStorage) into a safe entry. */
export function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = cleanName(raw.name);
  if (!name || !isDateKey(raw.date)) return null;
  return {
    ...(typeof raw.id === 'string' && raw.id ? { id: raw.id } : {}),
    name,
    count: clampInt(raw.count, 0, DAILY_LIMIT),
    streak: clampInt(raw.streak, 0, 3650),
    total: clampInt(raw.total, 0, 100000),
    date: raw.date,
  };
}

function nameKey(name) {
  return cleanName(name).toLowerCase();
}

/** Which of two entries for the same person is fresher. */
function fresher(a, b) {
  if (a.date !== b.date) return a.date > b.date ? a : b;
  if (a.count !== b.count) return a.count > b.count ? a : b;
  return a.total >= b.total ? a : b;
}

/** Clean a stored board: valid entries only, one row per person. */
export function normalizeBoard(raw) {
  const byName = new Map();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const entry = normalizeEntry(item);
      if (!entry) continue;
      const key = nameKey(entry.name);
      byName.set(key, byName.has(key) ? fresher(byName.get(key), entry) : entry);
    }
  }
  return [...byName.values()].slice(0, MAX_BOARD);
}

/** Add or refresh one person's entry. Same name updates, never duplicates. */
export function upsertEntry(board, rawEntry) {
  const entry = normalizeEntry(rawEntry);
  const clean = normalizeBoard(board);
  if (!entry) return clean;
  const key = nameKey(entry.name);
  const existing = clean.find((e) => nameKey(e.name) === key);
  const winner = existing ? fresher(existing, entry) : entry;
  // The newest link also carries the newest spelling of the name.
  const merged = { ...winner, name: entry.name };
  return [...clean.filter((e) => nameKey(e.name) !== key), merged].slice(0, MAX_BOARD);
}

export function removeEntry(board, name) {
  const key = nameKey(name);
  return normalizeBoard(board).filter((e) => nameKey(e.name) !== key);
}

/**
 * Ranked rows for display. Today's entries rank by today's cups (then
 * streak, then all-time total). Entries from earlier days keep their
 * streak but sink below every today row, flagged `isToday: false` so the
 * UI can grey them out with their date.
 */
export function rankBoard(board, today) {
  return rankEntries(normalizeBoard(board), today);
}

/**
 * Same ranking for global rows, where two people may share a name, so
 * rows are kept as-is (keyed by their anonymous id) instead of being
 * deduped by name.
 */
export function rankEntries(entries, today) {
  const rows = (Array.isArray(entries) ? entries : [])
    .map((entry) => normalizeEntry(entry))
    .filter(Boolean)
    .map((entry) => ({
    ...entry,
    isToday: entry.date === today,
  }));
  rows.sort((a, b) => {
    if (a.isToday !== b.isToday) return a.isToday ? -1 : 1;
    if (a.isToday && a.count !== b.count) return b.count - a.count;
    if (!a.isToday && a.date !== b.date) return a.date > b.date ? -1 : 1;
    if (a.streak !== b.streak) return b.streak - a.streak;
    if (a.total !== b.total) return b.total - a.total;
    return a.name.localeCompare(b.name);
  });
  return rows;
}

// ---------------------------------------------------------------------------
// Score link encoding: JSON -> UTF-8 -> base64url, safe inside a URL hash
// and safe for Hindi names.
// ---------------------------------------------------------------------------

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
    + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeScore(entry) {
  const clean = normalizeEntry(entry);
  if (!clean) return '';
  return toBase64Url(JSON.stringify({
    n: clean.name,
    c: clean.count,
    s: clean.streak,
    t: clean.total,
    d: clean.date,
  }));
}

export function decodeScore(value) {
  if (typeof value !== 'string' || !value || value.length > 512) return null;
  try {
    const raw = JSON.parse(fromBase64Url(value));
    return normalizeEntry({
      name: raw.n,
      count: raw.c,
      streak: raw.s,
      total: raw.t,
      date: raw.d,
    });
  } catch {
    return null;
  }
}

/** Full share link for an entry, built on the page's own URL. */
export function buildScoreUrl(baseUrl, entry) {
  const encoded = encodeScore(entry);
  if (!encoded) return '';
  const base = String(baseUrl || '').split('#')[0];
  return `${base}#score=${encoded}`;
}

/** Pull a score entry out of a location.hash like '#score=abc...'. */
export function parseScoreHash(hash) {
  if (typeof hash !== 'string') return null;
  const match = hash.match(/[#&]score=([A-Za-z0-9_-]+)/);
  return match ? decodeScore(match[1]) : null;
}
