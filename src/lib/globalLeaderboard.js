// Global leaderboard client — Supabase PostgREST over plain fetch, so no
// extra dependency ships to the browser. Reads are public; writes go
// through the upsert_chai_score() RPC (see supabase/leaderboard.sql),
// which is the only write path the database allows for anon users.

import { normalizeEntry } from './leaderboard.js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './leaderboardConfig.js';

const PLAYER_ID_KEY = 'chai-lover:player-id:v1';
const TIMEOUT_MS = 8000;

/**
 * This browser's anonymous player id, created once and kept in
 * localStorage. It is the leaderboard row's identity: same browser,
 * same row, never a duplicate. It is not an account and holds no
 * personal data.
 */
export function getPlayerId() {
  try {
    const existing = window.localStorage.getItem(PLAYER_ID_KEY);
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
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
    return null; // private mode: global board stays read-only for this visit
  }
}

function headers() {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
  };
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}${path}`, {
      ...options,
      headers: { ...headers(), ...(options.headers || {}) },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`leaderboard request failed: ${response.status}`);
    return response;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Top rows from the global board, newest scores first. */
export async function fetchGlobalBoard(limit = 100) {
  const query = new URLSearchParams({
    select: 'id,name,count,streak,total,score_date',
    order: 'score_date.desc,count.desc,streak.desc,total.desc',
    limit: String(limit),
  });
  const response = await request(`/rest/v1/chai_leaderboard?${query}`);
  const rows = await response.json();
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => normalizeEntry({
      id: row.id,
      name: row.name,
      count: row.count,
      streak: row.streak,
      total: row.total,
      date: row.score_date,
    }))
    .filter(Boolean);
}

/** Create or refresh this browser's one row on the global board. */
export async function pushGlobalScore(playerId, entry) {
  const clean = normalizeEntry(entry);
  if (!playerId || !clean) return false;
  await request('/rest/v1/rpc/upsert_chai_score', {
    method: 'POST',
    body: JSON.stringify({
      p_id: playerId,
      p_name: clean.name,
      p_count: clean.count,
      p_streak: clean.streak,
      p_total: clean.total,
      p_date: clean.date,
    }),
  });
  return true;
}
