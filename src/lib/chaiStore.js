// Pure chai-counting logic. No DOM, no localStorage here, so every rule
// (day rollover, streak, totals, undo, reset) can be unit tested in Node.
//
// State shape:
// {
//   days: { '2026-12-27': { cutting: 1, adrak: 2, elaichi: 0, masala: 0 } },
//   log:  [ { d: '2026-12-27', t: 'adrak' } ]   // newest last, for undo
// }

export const CHAI_TYPES = [
  { id: 'cutting', label: 'Cutting', hint: 'Half glass, full mood' },
  { id: 'adrak', label: 'Adrak', hint: 'Ginger kick' },
  { id: 'elaichi', label: 'Elaichi', hint: 'Cardamom calm' },
  { id: 'masala', label: 'Masala', hint: 'Full spice mode' },
];

export const TYPE_IDS = CHAI_TYPES.map((t) => t.id);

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

/** Accept anything that came out of localStorage and return a safe state. */
export function normalizeState(raw) {
  const state = emptyState();
  if (!raw || typeof raw !== 'object') return state;
  if (raw.days && typeof raw.days === 'object') {
    for (const [key, day] of Object.entries(raw.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !day || typeof day !== 'object') continue;
      const clean = emptyDay();
      for (const id of TYPE_IDS) clean[id] = cleanCount(day[id]);
      if (dayTotal(clean) > 0) state.days[key] = clean;
    }
  }
  if (Array.isArray(raw.log)) {
    for (const entry of raw.log) {
      if (entry && typeof entry.d === 'string' && isValidType(entry.t) && state.days[entry.d]) {
        state.log.push({ d: entry.d, t: entry.t });
      }
    }
    state.log = state.log.slice(-LOG_LIMIT);
  }
  return state;
}

export function dayTotal(day) {
  if (!day) return 0;
  return TYPE_IDS.reduce((sum, id) => sum + (day[id] || 0), 0);
}

export function addChai(state, type, today = dateKey()) {
  if (!isValidType(type)) return state;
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
 * Totals for the four stat cards.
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
  { min: 8, title: 'Chai Pagal', line: 'The tapri owner knows your order by heart now.' },
  { min: 5, title: 'Tapri Regular', line: 'Your stool at the stall is basically reserved.' },
  { min: 3, title: 'Chai Lover', line: 'Proper chai person. The kettle respects you.' },
  { min: 1, title: 'Just Started', line: 'First sip of the day. The day has officially begun.' },
  { min: 0, title: 'Still Sleeping', line: 'No chai yet today. The kettle is waiting.' },
];

export function titleFor(todayCount) {
  return TITLES.find((t) => todayCount >= t.min) || TITLES[TITLES.length - 1];
}

export function moodFor(todayCount) {
  if (todayCount === 0) return 'sleepy';
  if (todayCount <= 2) return 'warming up';
  if (todayCount <= 4) return 'mast';
  if (todayCount <= 7) return 'full power';
  return 'unstoppable';
}

/** Plain-text receipt for the share / copy button. */
export function receiptText(state, pricePerChai, today = dateKey()) {
  const day = state.days[today] || emptyDay();
  const total = dayTotal(day);
  const price = Math.max(0, Math.round(Number(pricePerChai) || 0));
  const lines = CHAI_TYPES.filter((t) => day[t.id] > 0).map(
    (t) => `${t.label} x ${day[t.id]}  Rs ${day[t.id] * price}`,
  );
  const { title } = titleFor(total);
  return [
    'CHAI LOVER - DAILY RECEIPT',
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
  'Rain outside, adrak chai inside. Perfect plan.',
  'Meetings end. Chai breaks are forever.',
  'One cutting chai can fix almost any mood.',
  'The kettle whistles, the whole street wakes up.',
  'Chai is not a drink, it is a daily ritual.',
  'First the chai, then the decisions.',
  'Elaichi in the cup, calm in the head.',
  'Some people count calories. We count chai.',
  'Masala chai: winter jacket for your soul.',
  'A kulhad of chai, a minute of peace.',
];

export function randomLine(random = Math.random) {
  return CHAI_LINES[Math.floor(random() * CHAI_LINES.length) % CHAI_LINES.length];
}
