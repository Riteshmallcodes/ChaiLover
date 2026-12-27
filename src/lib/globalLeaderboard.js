// Global leaderboard client — GitHub ko hi server banaya hai.
//
// Padhna: ChaiLover-data repo ki main branch wali saaf leaderboard.json
// (raw.githubusercontent, public, koi token nahi). Ek GitHub Action
// scores branch ki kachchi files ko saaf karke ye file banata hai, isliye
// naya score dikhne me kuch minute lag sakte hain.
//
// Likhna: apni entry scores branch par scores/<uuid>.json ke roop me
// Contents API se, ek seemit token ke saath jo sirf data repo ke liye
// hai (dekho leaderboardConfig.js). Token khaali ho to likhna chup-chaap
// band; padhna aur share-link board chalta rehta hai.
//
// Rate-limit ka dhyan: ek hi score dobara nahi bhejte, din me seemit
// baar likhte hain, aur fail ho to entry localStorage queue me reh kar
// agli baar phir try hoti hai.

import { normalizeEntry } from './leaderboard.js';
import {
  GITHUB_DATA_OWNER,
  GITHUB_DATA_REPO,
  GITHUB_DATA_TOKEN,
  isScoreWritingConfigured,
} from './leaderboardConfig.js';

const PLAYER_ID_KEY = 'chai-lover:player-id:v1';
const WRITE_STATE_KEY = 'chai-lover:score-write:v1';
const TIMEOUT_MS = 8000;
const MAX_WRITES_PER_DAY = 40;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * This browser's anonymous player id, created once and kept in
 * localStorage. It names this browser's one score file, so the same
 * browser always updates the same row. Not an account, no personal data.
 */
export function getPlayerId() {
  try {
    const existing = window.localStorage.getItem(PLAYER_ID_KEY);
    if (existing && UUID_RE.test(existing)) return existing;
    const id = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
          const rand = Math.floor(Math.random() * 16);
          const value = ch === 'x' ? rand : (rand & 0x3) | 0x8;
          return value.toString(16);
        });
    window.localStorage.setItem(PLAYER_ID_KEY, id);
    return id;
  } catch {
    return null; // private mode: board stays read-only for this visit
  }
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Client-side mirror of the Action's sanitizer, so even a tampered
 * leaderboard.json cannot put junk on screen: uuid ids only, count
 * clamped 0-15, name cleaned/capped, future dates dropped, duplicates
 * merged, stale dates keep streak but lose their cup count.
 */
export function sanitizeScoreEntries(rawList, today) {
  const byId = new Map();
  for (const raw of Array.isArray(rawList) ? rawList : []) {
    if (!raw || typeof raw !== 'object') continue;
    const id = typeof raw.id === 'string' ? raw.id.trim().toLowerCase() : '';
    if (!UUID_RE.test(id)) continue;
    const entry = normalizeEntry({ ...raw, id });
    if (!entry || entry.date > today) continue;
    const clean = {
      ...entry,
      name: entry.name.replace(/[<>\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24),
      count: entry.date === today ? entry.count : 0,
    };
    if (!clean.name) continue;
    const prev = byId.get(id);
    if (!prev || clean.date > prev.date
      || (clean.date === prev.date && clean.count >= prev.count)) {
      byId.set(id, clean);
    }
  }
  return [...byId.values()].slice(0, 200);
}

/** Clean global rows from the data repo. Throws if unreachable. */
export async function fetchGlobalBoard(today) {
  // 5-minute cache bucket: fresh enough, kind to GitHub's raw CDN.
  const bucket = Math.floor(Date.now() / 300000);
  const url = `https://raw.githubusercontent.com/${GITHUB_DATA_OWNER}/${GITHUB_DATA_REPO}/main/leaderboard.json?t=${bucket}`;
  const response = await fetchWithTimeout(url);
  if (!response.ok) throw new Error(`leaderboard read failed: ${response.status}`);
  const data = await response.json();
  const entries = Array.isArray(data) ? data : data?.entries;
  return sanitizeScoreEntries(entries, today);
}

function loadWriteState() {
  try {
    return JSON.parse(window.localStorage.getItem(WRITE_STATE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveWriteState(state) {
  try {
    window.localStorage.setItem(WRITE_STATE_KEY, JSON.stringify(state));
  } catch { /* private mode: writes just are not remembered */ }
}

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

async function putScoreFile(playerId, entry) {
  const path = `scores/${playerId}.json`;
  const api = `https://api.github.com/repos/${GITHUB_DATA_OWNER}/${GITHUB_DATA_REPO}/contents/${path}`;
  const headers = {
    Authorization: `Bearer ${GITHUB_DATA_TOKEN.trim()}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
  const body = {
    message: `score: ${entry.name} ${entry.date}`,
    branch: 'scores',
    content: toBase64(JSON.stringify({ id: playerId, ...entry })),
  };
  for (let attempt = 0; attempt < 2; attempt += 1) {
    // Existing file needs its blob sha; a 404 means first write.
    let sha;
    const head = await fetchWithTimeout(`${api}?ref=scores`, { headers });
    if (head.ok) sha = (await head.json())?.sha;
    else if (head.status !== 404) throw new Error(`score read failed: ${head.status}`);
    const response = await fetchWithTimeout(api, {
      method: 'PUT',
      headers,
      body: JSON.stringify(sha ? { ...body, sha } : body),
    });
    if (response.ok) return true;
    // 409/422: someone wrote in between — refetch sha and retry once.
    if (response.status !== 409 && response.status !== 422) {
      throw new Error(`score write failed: ${response.status}`);
    }
  }
  throw new Error('score write conflict');
}

/**
 * Send this browser's score to the scores branch. No-ops quietly when
 * the token is not filled in yet, when nothing changed since the last
 * successful write, or when today's write budget is used up. Failures
 * queue the entry in localStorage for the next attempt.
 */
export async function pushGlobalScore(playerId, entry) {
  const clean = normalizeEntry(entry);
  if (!playerId || !clean || !isScoreWritingConfigured()) return false;
  const fingerprint = JSON.stringify(clean);
  const state = loadWriteState();
  const todayWrites = state.day === clean.date ? (state.writes || 0) : 0;
  if (state.lastSent === fingerprint && !state.pending) return true;
  if (todayWrites >= MAX_WRITES_PER_DAY) {
    saveWriteState({ ...state, pending: clean });
    return false;
  }
  try {
    await putScoreFile(playerId, clean);
    saveWriteState({ day: clean.date, writes: todayWrites + 1, lastSent: fingerprint, pending: null });
    return true;
  } catch {
    saveWriteState({ ...state, day: clean.date, writes: todayWrites, pending: clean });
    return false;
  }
}
