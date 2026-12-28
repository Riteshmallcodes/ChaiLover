// Explore-the-website gate before the free-chai claim unlocks.
// Purpose: make people actually see the whole website, not just take
// money. This is NOT security — the server RPC (fingerprint/IP/
// mobile/UPI, hidden first-5 cap) is what stops duplicate claims.
//
// Progress mixes three signals so a fast scroll alone cannot finish:
//   max scroll depth 40% + main sections seen 40% + active time 20%.
// 100% needs all three: bottom reached, every section seen, and at
// least EXPLORE_MIN_ACTIVE_MS spent with the tab visible.

export const EXPLORE_SECTIONS = ['hero', 'counter', 'health', 'customize', 'faq'];
export const EXPLORE_MIN_ACTIVE_MS = 25000;
export const EXPLORE_KEY = 'chai-lover:explore:v1';

const DEPTH_WEIGHT = 40;
const SECTION_WEIGHT = 40;
const TIME_WEIGHT = 20;

export function emptyExplore() {
  return { started: false, maxDepth: 0, sections: [], activeMs: 0, done: false };
}

function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

export function normalizeExplore(raw) {
  const base = emptyExplore();
  if (!raw || typeof raw !== 'object') return base;
  const sections = Array.isArray(raw.sections)
    ? EXPLORE_SECTIONS.filter((id) => raw.sections.includes(id))
    : [];
  const state = {
    started: Boolean(raw.started),
    maxDepth: clamp01(raw.maxDepth),
    sections,
    activeMs: Math.min(
      EXPLORE_MIN_ACTIVE_MS,
      Math.max(0, Math.floor(Number(raw.activeMs) || 0)),
    ),
    done: false,
  };
  state.done = explorePercent(state) >= 100;
  return state;
}

// Whole percent 0..100. 100 only when depth, sections and time are
// all complete — 99.6 rounds down so the last bit is real.
export function explorePercent(state) {
  const s = state || emptyExplore();
  const depth = clamp01(s.maxDepth) * DEPTH_WEIGHT;
  const seen = EXPLORE_SECTIONS.filter((id) => (s.sections || []).includes(id)).length;
  const sections = (seen / EXPLORE_SECTIONS.length) * SECTION_WEIGHT;
  const time =
    Math.min(1, Math.max(0, Number(s.activeMs) || 0) / EXPLORE_MIN_ACTIVE_MS) * TIME_WEIGHT;
  const total = depth + sections + time;
  if (total >= 100) return 100;
  return Math.min(99, Math.floor(total));
}

export function withDepth(state, depth) {
  const next = { ...state, sections: [...state.sections] };
  next.maxDepth = Math.max(state.maxDepth, clamp01(depth));
  next.done = explorePercent(next) >= 100;
  return next;
}

export function withSection(state, id) {
  if (!EXPLORE_SECTIONS.includes(id) || state.sections.includes(id)) return state;
  const next = { ...state, sections: [...state.sections, id] };
  next.done = explorePercent(next) >= 100;
  return next;
}

export function withActiveMs(state, addMs) {
  const add = Math.max(0, Math.floor(Number(addMs) || 0));
  if (!add) return state;
  const next = {
    ...state,
    sections: [...state.sections],
    activeMs: Math.min(EXPLORE_MIN_ACTIVE_MS, state.activeMs + add),
  };
  next.done = explorePercent(next) >= 100;
  return next;
}

export function readExplore(storage) {
  try {
    const store = storage || window.localStorage;
    return normalizeExplore(JSON.parse(store.getItem(EXPLORE_KEY) || 'null'));
  } catch {
    return emptyExplore();
  }
}

export function saveExplore(state, storage) {
  try {
    const store = storage || window.localStorage;
    store.setItem(EXPLORE_KEY, JSON.stringify(state));
  } catch {
    // Private mode: progress still counts for this visit via React state.
  }
}

export function clearExplore(storage) {
  try {
    const store = storage || window.localStorage;
    store.removeItem(EXPLORE_KEY);
  } catch {
    /* ignore */
  }
}
