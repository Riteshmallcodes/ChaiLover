// Pure chai-counting logic. No DOM, no localStorage here, so every rule
// (daily limit, day rollover, streak, totals, undo, health estimates,
// settings cleanup) can be unit tested in Node.
//
// State shape:
// {
//   days: { '2026-12-27': { cutting: 1, adrak: 2, elaichi: 0, masala: 0 } },
//   log:  [ { d: '2026-12-27', t: 'adrak' } ]   // newest last, for undo
// }

export const CHAI_TYPES = [
  { id: 'cutting', label: 'Cutting', hint: 'Small half glass' },
  { id: 'adrak', label: 'Ginger', hint: 'Fresh ginger kick' },
  { id: 'elaichi', label: 'Cardamom', hint: 'Calm and fragrant' },
  { id: 'masala', label: 'Masala', hint: 'Full spice blend' },
];

export const TYPE_IDS = CHAI_TYPES.map((t) => t.id);

/** Hard daily cap: nobody logs more than 15 cups in one day. */
export const DAILY_LIMIT = 15;

const LOG_LIMIT = 500;

export function emptyDay() {
  return { cutting: 0, adrak: 0, elaichi: 0, masala: 0 };
}

export function emptyState() {
  return { days: {}, log: [] };
}

/** Local calendar date as YYYY-MM-DD (not UTC, so the day flips at local midnight). */
export function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Shift a YYYY-MM-DD key by whole days, staying in local time. */
export function shiftKey(key, deltaDays) {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d + deltaDays);
  return dateKey(date);
}

function isValidType(type) {
  return TYPE_IDS.includes(type);
}

function cleanCount(value) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function dayTotal(day) {
  if (!day) return 0;
  return TYPE_IDS.reduce((sum, id) => sum + (day[id] || 0), 0);
}

/**
 * Trim one day down to the daily limit. Excess cups come off the last
 * types first, so the cups a person logged first are the ones that stay.
 */
function capDay(day) {
  const capped = { ...day };
  let excess = dayTotal(capped) - DAILY_LIMIT;
  for (let i = TYPE_IDS.length - 1; i >= 0 && excess > 0; i -= 1) {
    const id = TYPE_IDS[i];
    const cut = Math.min(capped[id], excess);
    capped[id] -= cut;
    excess -= cut;
  }
  return capped;
}

/**
 * Accept anything that came out of localStorage and return a safe state.
 * Old data above the 15-cup limit is capped to 15 per day (history is
 * kept, only the excess test taps are trimmed) and the undo log is
 * trimmed to match, so Undo always brings the count below the limit.
 */
export function normalizeState(raw) {
  const state = emptyState();
  if (!raw || typeof raw !== 'object') return state;
  if (raw.days && typeof raw.days === 'object') {
    for (const [key, day] of Object.entries(raw.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !day || typeof day !== 'object') continue;
      const clean = emptyDay();
      for (const id of TYPE_IDS) clean[id] = cleanCount(day[id]);
      const capped = capDay(clean);
      if (dayTotal(capped) > 0) state.days[key] = capped;
    }
  }
  if (Array.isArray(raw.log)) {
    // Keep only log entries that still have a matching cup in the
    // (capped) day counts, so undo can never remove a phantom cup.
    const remaining = {};
    for (const [key, day] of Object.entries(state.days)) remaining[key] = { ...day };
    for (const entry of raw.log) {
      if (!entry || typeof entry.d !== 'string' || !isValidType(entry.t)) continue;
      const left = remaining[entry.d];
      if (!left || left[entry.t] <= 0) continue;
      left[entry.t] -= 1;
      state.log.push({ d: entry.d, t: entry.t });
    }
    state.log = state.log.slice(-LOG_LIMIT);
  }
  return state;
}

/** Cups still allowed today (0 once the limit is reached). */
export function remainingToday(state, today = dateKey()) {
  return Math.max(0, DAILY_LIMIT - dayTotal(state.days[today]));
}

export function canAddChai(state, today = dateKey()) {
  return remainingToday(state, today) > 0;
}

export function addChai(state, type, today = dateKey()) {
  if (!isValidType(type)) return state;
  if (!canAddChai(state, today)) return state; // 15-cup daily limit
  const day = { ...(state.days[today] || emptyDay()) };
  day[type] += 1;
  return {
    days: { ...state.days, [today]: day },
    log: [...state.log, { d: today, t: type }].slice(-LOG_LIMIT),
  };
}

/** Remove the most recent chai, even if it was logged on an earlier day. */
export function undoChai(state) {
  if (state.log.length === 0) return state;
  const last = state.log[state.log.length - 1];
  const days = { ...state.days };
  const day = { ...(days[last.d] || emptyDay()) };
  day[last.t] = Math.max(0, day[last.t] - 1);
  if (dayTotal(day) === 0) delete days[last.d];
  else days[last.d] = day;
  return { days, log: state.log.slice(0, -1) };
}

export function resetState() {
  return emptyState();
}

/**
 * Totals for the stat cards.
 * week = last 7 days including today, month = current calendar month.
 */
export function totals(state, today = dateKey()) {
  let week = 0;
  let month = 0;
  let all = 0;
  const monthPrefix = today.slice(0, 7);
  const weekKeys = new Set();
  for (let i = 0; i < 7; i += 1) weekKeys.add(shiftKey(today, -i));
  for (const [key, day] of Object.entries(state.days)) {
    const total = dayTotal(day);
    all += total;
    if (weekKeys.has(key)) week += total;
    if (key.startsWith(monthPrefix)) month += total;
  }
  return { today: dayTotal(state.days[today]), week, month, all };
}

/** Last 7 days, oldest first, ready for the bar graph. */
export function lastSevenDays(state, today = dateKey()) {
  const rows = [];
  for (let i = 6; i >= 0; i -= 1) {
    const key = shiftKey(today, -i);
    const [y, m, d] = key.split('-').map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short' });
    rows.push({ key, label, total: dayTotal(state.days[key]), isToday: i === 0 });
  }
  return rows;
}

/**
 * Consecutive days with at least one chai. A zero today does not break the
 * streak until the day is over, so counting may start from yesterday.
 */
export function streak(state, today = dateKey()) {
  let cursor = dayTotal(state.days[today]) > 0 ? today : shiftKey(today, -1);
  let count = 0;
  while (dayTotal(state.days[cursor]) > 0) {
    count += 1;
    cursor = shiftKey(cursor, -1);
  }
  return count;
}

const TITLES = [
  { min: 8, title: 'Chai Legend', line: 'The stall owner starts your order before you ask.' },
  { min: 5, title: 'Tapri Regular', line: 'Your stool at the stall is basically reserved.' },
  { min: 3, title: 'Chai Lover', line: 'A proper chai person. The kettle respects you.' },
  { min: 1, title: 'Just Started', line: 'First cup of the day. The day has officially begun.' },
  { min: 0, title: 'Still Sleeping', line: 'No chai yet today. The kettle is waiting.' },
];

export function titleFor(todayCount) {
  return TITLES.find((t) => todayCount >= t.min) || TITLES[TITLES.length - 1];
}

export function moodFor(todayCount) {
  if (todayCount === 0) return 'sleepy';
  if (todayCount <= 2) return 'warming up';
  if (todayCount <= 4) return 'feeling great';
  if (todayCount <= 7) return 'full power';
  return 'unstoppable';
}

/** Plain-text receipt for the share / copy button. */
export function receiptText(state, pricePerChai, today = dateKey(), name = '') {
  const day = state.days[today] || emptyDay();
  const total = dayTotal(day);
  const price = Math.max(0, Math.round(Number(pricePerChai) || 0));
  const cleanName = String(name || '').trim().slice(0, 24);
  const lines = CHAI_TYPES.filter((t) => day[t.id] > 0).map(
    (t) => `${t.label} x ${day[t.id]}  Rs ${day[t.id] * price}`,
  );
  const { title } = titleFor(total);
  return [
    'CHAI LOVER - DAILY RECEIPT',
    ...(cleanName ? [`For: ${cleanName}`] : []),
    `Date: ${today}`,
    '--------------------------',
    ...(lines.length ? lines : ['No chai yet today']),
    '--------------------------',
    `Total: ${total} chai  |  Rs ${total * price}`,
    `Title: ${title}  |  Mood: ${moodFor(total)}`,
    'Counted with Chai Lover',
  ].join('\n');
}

export const CHAI_LINES = [
  'Chai first, everything else can wait.',
  'A bad day with chai beats a good day without it.',
  'Rain outside, ginger chai inside. Perfect plan.',
  'Meetings end. Chai breaks are forever.',
  'One cutting chai can fix almost any mood.',
  'The kettle whistles, the whole street wakes up.',
  'Chai is not a drink, it is a daily ritual.',
  'First the chai, then the decisions.',
  'Cardamom in the cup, calm in the head.',
  'Some people count calories. We count chai.',
  'Masala chai: a winter jacket for your soul.',
  'A clay cup of chai, a minute of peace.',
];

export function randomLine(random = Math.random) {
  return CHAI_LINES[Math.floor(random() * CHAI_LINES.length) % CHAI_LINES.length];
}

// ---------------------------------------------------------------------------
// Health estimates. General, commonly cited figures only:
// a cup of chai carries roughly 30-50 mg of caffeine depending on size and
// strength; up to about 400 mg a day is the commonly cited reference for
// most healthy adults. One teaspoon of sugar is about 4 g.
// ---------------------------------------------------------------------------

export const CUP_SIZES = [
  { id: 'small', label: 'Small', detail: 'Cutting glass, ~90 ml', caffeineMg: 30, baseKcal: 45 },
  { id: 'regular', label: 'Regular', detail: 'Normal cup, ~150 ml', caffeineMg: 45, baseKcal: 75 },
  { id: 'large', label: 'Large', detail: 'Big mug, ~240 ml', caffeineMg: 70, baseKcal: 120 },
];

export const SUGAR_LEVELS = [
  { id: 'none', label: 'No sugar', teaspoons: 0 },
  { id: 'less', label: 'Less sugar', teaspoons: 1 },
  { id: 'regular', label: 'Regular sugar', teaspoons: 2 },
];

export const CAFFEINE_REFERENCE_MG = 400;

export const HEALTH_ZONES = [
  {
    id: 'light',
    range: '1-2 cups',
    min: 1,
    max: 2,
    title: 'Gentle lift',
    summary: 'Enough caffeine to feel alert and lift your mood, with little downside for most people.',
    points: [
      'Sleep is usually fine, especially if your last cup is well before bedtime.',
      'Stomach acidity is rarely a problem at this level.',
      'Tea still counts towards your daily fluids.',
    ],
  },
  {
    id: 'steady',
    range: '3-4 cups',
    min: 3,
    max: 4,
    title: 'Noticeable buzz',
    summary: 'Focus stays high, but caffeine is now clearly present in your system for hours.',
    points: [
      'An evening cup can delay sleep or make it lighter.',
      'Sensitive people may feel restless or notice mild acidity on an empty stomach.',
      'Sugar starts to add up — check your sugar total above.',
    ],
  },
  {
    id: 'heavy',
    range: '5-7 cups',
    min: 5,
    max: 7,
    title: 'Body starts complaining',
    summary: 'This is where the side effects usually show up, even in regular chai drinkers.',
    points: [
      'Jitters, a faster heartbeat or anxiety become more likely.',
      'Acidity, reflux and frequent trips to the bathroom are common.',
      'Sleep quality drops, and the next morning often starts with a headache until the first cup.',
    ],
  },
  {
    id: 'over',
    range: '8-15 cups',
    min: 8,
    max: DAILY_LIMIT,
    title: 'Too much for most people',
    summary: 'Caffeine can pass the commonly cited 400 mg daily reference for healthy adults.',
    points: [
      'Insomnia, palpitations, anxiety and stomach irritation are real risks.',
      'Skipping a day can bring withdrawal headaches and low mood.',
      'Swap later cups for water or a caffeine-free drink, and eat something with your chai.',
    ],
  },
];

function pickOption(options, id, fallbackId) {
  return options.find((o) => o.id === id) || options.find((o) => o.id === fallbackId);
}

/** Which health zone a cup count falls in (null before the first cup). */
export function healthZoneFor(count) {
  if (count <= 0) return null;
  return HEALTH_ZONES.find((z) => count >= z.min && count <= z.max) || HEALTH_ZONES[HEALTH_ZONES.length - 1];
}

/**
 * Estimated caffeine, sugar and calories for today's cups, based on the
 * user's cup size and sugar choice. Estimates, not measurements.
 */
export function healthFor(count, { cupSize = 'regular', sugar = 'regular' } = {}) {
  const cups = Math.max(0, Math.floor(Number(count) || 0));
  const size = pickOption(CUP_SIZES, cupSize, 'regular');
  const sugarLevel = pickOption(SUGAR_LEVELS, sugar, 'regular');
  const sugarGramsPerCup = sugarLevel.teaspoons * 4; // 1 tsp sugar ≈ 4 g
  const kcalPerCup = size.baseKcal + sugarLevel.teaspoons * 16; // 1 tsp sugar ≈ 16 kcal
  const caffeineMg = cups * size.caffeineMg;
  return {
    cups,
    caffeineMg,
    caffeinePerCup: size.caffeineMg,
    caffeineShare: Math.min(100, Math.round((caffeineMg / CAFFEINE_REFERENCE_MG) * 100)),
    overCaffeineReference: caffeineMg > CAFFEINE_REFERENCE_MG,
    sugarGrams: cups * sugarGramsPerCup,
    teaspoons: cups * sugarLevel.teaspoons,
    calories: cups * kcalPerCup,
    zone: healthZoneFor(cups),
  };
}

// ---------------------------------------------------------------------------
// User settings (customize options), cleaned before use or saving.
// ---------------------------------------------------------------------------

export const MUSIC_OPTIONS = [
  { id: 'meri-chai-ki-tapri', label: 'Meri Chai Ki Tapri Pe', detail: 'Tapri song, on loop' },
  { id: 'silent', label: 'Silent', detail: 'No background music' },
  { id: 'rainy-tapri', label: 'Rainy Tapri', detail: 'Soft rain on the stall roof' },
  { id: 'morning-raga', label: 'Morning Raga', detail: 'Slow drone and gentle notes' },
  { id: 'lofi-evening', label: 'Lo-fi Evening', detail: 'Warm chords, vinyl crackle' },
  { id: 'street-sounds', label: 'Street Sounds', detail: 'Distant street, cycle bells' },
];

export const DEFAULT_SETTINGS = {
  theme: null, // null = follow system
  muted: false,
  rain: false,
  evening: false,
  price: 20,
  type: 'adrak',
  name: '',
  goal: 4,
  sugar: 'regular',
  cupSize: 'regular',
  music: 'meri-chai-ki-tapri',
  musicVolume: 50,
};

function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeSettings(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    theme: s.theme === 'dark' || s.theme === 'light' ? s.theme : null,
    muted: Boolean(s.muted),
    rain: Boolean(s.rain),
    evening: Boolean(s.evening),
    price: clampInt(s.price, 0, 1000, DEFAULT_SETTINGS.price),
    type: isValidType(s.type) ? s.type : DEFAULT_SETTINGS.type,
    name: String(s.name || '').trim().slice(0, 24),
    goal: clampInt(s.goal, 1, DAILY_LIMIT, DEFAULT_SETTINGS.goal),
    sugar: pickOption(SUGAR_LEVELS, s.sugar, DEFAULT_SETTINGS.sugar).id,
    cupSize: pickOption(CUP_SIZES, s.cupSize, DEFAULT_SETTINGS.cupSize).id,
    music: pickOption(MUSIC_OPTIONS, s.music, DEFAULT_SETTINGS.music).id,
    musicVolume: clampInt(s.musicVolume, 0, 100, DEFAULT_SETTINGS.musicVolume),
  };
}
