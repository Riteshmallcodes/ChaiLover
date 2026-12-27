import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_LIMIT,
  addChai,
  canAddChai,
  dateKey,
  dayTotal,
  emptyState,
  healthFor,
  healthZoneFor,
  lastSevenDays,
  normalizeSettings,
  normalizeState,
  receiptText,
  remainingToday,
  resetState,
  shiftKey,
  streak,
  titleFor,
  totals,
  undoChai,
} from '../src/lib/chaiStore.js';

const TODAY = '2026-12-27';

test('addChai counts per type for today only', () => {
  let s = emptyState();
  s = addChai(s, 'adrak', TODAY);
  s = addChai(s, 'adrak', TODAY);
  s = addChai(s, 'cutting', TODAY);
  assert.equal(s.days[TODAY].adrak, 2);
  assert.equal(s.days[TODAY].cutting, 1);
  assert.equal(dayTotal(s.days[TODAY]), 3);
  assert.equal(addChai(s, 'coffee', TODAY), s, 'unknown type is ignored');
});

test('day rollover: a new day starts at zero, old days stay for the graph', () => {
  let s = emptyState();
  s = addChai(s, 'masala', '2026-12-26');
  s = addChai(s, 'masala', '2026-12-26');
  // Next morning, before any chai: today is 0, yesterday still counted.
  assert.equal(totals(s, TODAY).today, 0);
  assert.equal(totals(s, TODAY).all, 2);
  const rows = lastSevenDays(s, TODAY);
  assert.equal(rows.length, 7);
  assert.equal(rows[6].key, TODAY);
  assert.equal(rows[6].total, 0);
  assert.equal(rows[5].total, 2);
  s = addChai(s, 'elaichi', TODAY);
  assert.equal(totals(s, TODAY).today, 1);
});

test('totals: last 7 days, calendar month and all time', () => {
  let s = emptyState();
  const add = (type, key, n) => { for (let i = 0; i < n; i += 1) s = addChai(s, type, key); };
  add('cutting', TODAY, 2);          // today
  add('adrak', '2026-12-21', 3);    // 6 days ago: inside last 7
  add('adrak', '2026-12-20', 4);    // 7 days ago: outside last 7, inside month
  add('masala', '2026-12-01', 5);   // inside month
  add('masala', '2026-11-30', 6);   // last month
  const t = totals(s, TODAY);
  assert.equal(t.today, 2);
  assert.equal(t.week, 5);
  assert.equal(t.month, 14);
  assert.equal(t.all, 20);
});

test('streak counts consecutive days and survives a zero today', () => {
  let s = emptyState();
  s = addChai(s, 'cutting', '2026-12-24');
  s = addChai(s, 'cutting', '2026-12-25');
  s = addChai(s, 'cutting', '2026-12-26');
  assert.equal(streak(s, TODAY), 3, 'today still empty, streak alive from yesterday');
  s = addChai(s, 'adrak', TODAY);
  assert.equal(streak(s, TODAY), 4);
  assert.equal(streak(s, '2026-12-29'), 0, 'a full missed day breaks it');
  assert.equal(streak(emptyState(), TODAY), 0);
});

test('undo removes the last chai, even across days, and cleans empty days', () => {
  let s = emptyState();
  s = addChai(s, 'cutting', '2026-12-26');
  s = addChai(s, 'adrak', TODAY);
  s = undoChai(s);
  assert.equal(s.days[TODAY], undefined);
  assert.equal(dayTotal(s.days['2026-12-26']), 1);
  s = undoChai(s);
  assert.deepEqual(s.days, {});
  assert.equal(undoChai(s), s, 'undo with empty log is a no-op');
});

test('reset clears everything', () => {
  let s = addChai(emptyState(), 'masala', TODAY);
  s = resetState();
  assert.deepEqual(s, { days: {}, log: [] });
  assert.equal(totals(s, TODAY).all, 0);
});

test('normalizeState survives corrupt localStorage data', () => {
  assert.deepEqual(normalizeState(null), { days: {}, log: [] });
  assert.deepEqual(normalizeState('junk'), { days: {}, log: [] });
  const s = normalizeState({
    days: {
      '2026-12-27': { adrak: 2.9, cutting: -3, coffee: 9 },
      'not-a-date': { adrak: 5 },
      '2026-12-26': { masala: 0 },
    },
    log: [
      { d: '2026-12-27', t: 'adrak' },
      { d: '2026-12-26', t: 'masala' },
      { d: '2026-12-27', t: 'coffee' },
      'junk',
    ],
  });
  assert.deepEqual(s.days, { '2026-12-27': { cutting: 0, adrak: 2, elaichi: 0, masala: 0 } });
  assert.deepEqual(s.log, [{ d: '2026-12-27', t: 'adrak' }]);
});

test('titles follow the daily count', () => {
  assert.equal(titleFor(0).title, 'Still Sleeping');
  assert.equal(titleFor(1).title, 'Just Started');
  assert.equal(titleFor(3).title, 'Chai Lover');
  assert.equal(titleFor(5).title, 'Tapri Regular');
  assert.equal(titleFor(8).title, 'Chai Legend');
  assert.equal(titleFor(15).title, 'Chai Legend');
});

test('receipt lists types, money and title', () => {
  let s = emptyState();
  s = addChai(s, 'adrak', TODAY);
  s = addChai(s, 'adrak', TODAY);
  s = addChai(s, 'cutting', TODAY);
  const text = receiptText(s, 20, TODAY);
  assert.match(text, /Ginger x 2 {2}Rs 40/);
  assert.match(text, /Cutting x 1 {2}Rs 20/);
  assert.match(text, /Total: 3 chai {2}\| {2}Rs 60/);
  assert.match(text, /Title: Chai Lover/);
  assert.match(receiptText(emptyState(), 20, TODAY), /No chai yet today/);
});

test('date helpers use local calendar days', () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(shiftKey('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftKey('2026-03-01', -1), '2026-02-28');
});


test('daily limit: 15 cups max, button logic and undo reopens it', () => {
  let s = emptyState();
  for (let i = 0; i < 20; i += 1) s = addChai(s, 'cutting', TODAY);
  assert.equal(dayTotal(s.days[TODAY]), DAILY_LIMIT, 'never above 15');
  assert.equal(canAddChai(s, TODAY), false);
  assert.equal(remainingToday(s, TODAY), 0);
  assert.equal(addChai(s, 'adrak', TODAY), s, 'add at limit is a no-op');
  s = undoChai(s);
  assert.equal(dayTotal(s.days[TODAY]), 14);
  assert.equal(canAddChai(s, TODAY), true, 'undo below limit allows adding again');
  s = addChai(s, 'masala', TODAY);
  assert.equal(dayTotal(s.days[TODAY]), 15);
  // Yesterday being full does not block today.
  assert.equal(canAddChai(s, '2026-12-28'), true);
});

test('old data above the limit is capped to 15, history kept', () => {
  const log = Array.from({ length: 37 }, () => ({ d: TODAY, t: 'cutting' }));
  const s = normalizeState({
    days: {
      [TODAY]: { cutting: 37, adrak: 0, elaichi: 0, masala: 0 },
      '2026-12-26': { cutting: 2, adrak: 1, elaichi: 0, masala: 0 },
    },
    log: [...log, { d: '2026-12-26', t: 'adrak' }],
  });
  assert.equal(dayTotal(s.days[TODAY]), 15, '37 test taps capped to 15');
  assert.equal(dayTotal(s.days['2026-12-26']), 3, 'other days untouched');
  assert.equal(s.log.length, 16, 'log trimmed to match capped counts');
  const afterUndo = undoChai({ ...s, log: s.log.filter((e) => e.d === TODAY) });
  assert.equal(dayTotal(afterUndo.days[TODAY]), 14, 'undo drops below the limit');
});

test('health estimates follow count, cup size and sugar', () => {
  const regular = healthFor(4, { cupSize: 'regular', sugar: 'regular' });
  assert.equal(regular.caffeineMg, 180);
  assert.equal(regular.sugarGrams, 32);
  assert.equal(regular.teaspoons, 8);
  assert.equal(regular.calories, 4 * (75 + 32));
  assert.equal(regular.zone.id, 'steady');

  const smallNoSugar = healthFor(4, { cupSize: 'small', sugar: 'none' });
  assert.equal(smallNoSugar.caffeineMg, 120);
  assert.equal(smallNoSugar.sugarGrams, 0);
  assert.ok(smallNoSugar.calories < regular.calories);

  const largeLess = healthFor(2, { cupSize: 'large', sugar: 'less' });
  assert.equal(largeLess.caffeineMg, 140);
  assert.equal(largeLess.sugarGrams, 8);

  const maxed = healthFor(15, { cupSize: 'regular', sugar: 'regular' });
  assert.equal(maxed.caffeineMg, 675);
  assert.equal(maxed.overCaffeineReference, true);
  assert.equal(maxed.zone.id, 'over');

  assert.equal(healthFor(0).zone, null);
  assert.equal(healthFor(0).caffeineMg, 0);
  assert.equal(healthZoneFor(1).id, 'light');
  assert.equal(healthZoneFor(7).id, 'heavy');
  assert.equal(healthFor(3, { cupSize: 'bucket', sugar: 'lots' }).caffeineMg, 135, 'bad options fall back');
});

test('settings are cleaned and clamped', () => {
  const s = normalizeSettings({
    name: '  Ritesh Kumar Mall Extra Long Name  ',
    goal: 99,
    price: -5,
    sugar: 'lots',
    cupSize: 'bucket',
    music: 'rainy-tapri',
    musicVolume: 250,
    theme: 'blue',
    type: 'coffee',
  });
  assert.equal(s.name.length, 24);
  assert.equal(s.goal, 15);
  assert.equal(s.price, 0);
  assert.equal(s.sugar, 'regular');
  assert.equal(s.cupSize, 'regular');
  assert.equal(s.music, 'rainy-tapri');
  assert.equal(s.musicVolume, 100);
  assert.equal(s.theme, null);
  assert.equal(s.type, 'adrak');
  assert.deepEqual(normalizeSettings(null).goal, 4);
  assert.equal(normalizeSettings({ goal: 0 }).goal, 1);
});

test('receipt carries the user name when set', () => {
  let s = addChai(emptyState(), 'elaichi', TODAY);
  const text = receiptText(s, 20, TODAY, 'Ritesh');
  assert.match(text, /For: Ritesh/);
  assert.match(text, /Cardamom x 1/);
  assert.doesNotMatch(receiptText(s, 20, TODAY), /For:/);
});

// ---- Leaderboard (share-link board + global ranking) ----
import {
  buildScoreUrl,
  decodeScore,
  encodeScore,
  normalizeBoard,
  parseScoreHash,
  rankBoard,
  rankEntries,
  removeEntry,
  upsertEntry,
} from '../src/lib/leaderboard.js';

test('score link round-trips, Hindi naam ke saath bhi', () => {
  const entry = { name: 'पवन कुमार', count: 5, streak: 12, total: 140, date: TODAY };
  const url = buildScoreUrl('https://example.github.io/ChaiLover/#old', entry);
  assert.match(url, /^https:\/\/example\.github\.io\/ChaiLover\/#score=/);
  assert.deepEqual(parseScoreHash(new URL(url).hash), entry);
  assert.deepEqual(decodeScore(encodeScore(entry)), entry);
  assert.equal(parseScoreHash('#counter'), null);
  assert.equal(decodeScore('not-a-score!!'), null);
});

test('score values are clamped to site rules', () => {
  const entry = decodeScore(encodeScore({ name: 'Cheater', count: 99, streak: -3, total: 5, date: TODAY }));
  assert.equal(entry.count, 15);
  assert.equal(entry.streak, 0);
  assert.equal(encodeScore({ name: '', count: 1, streak: 1, total: 1, date: TODAY }), '');
});

test('same dost update hota hai, duplicate nahi banta', () => {
  let board = upsertEntry([], { name: 'Rahul', count: 2, streak: 3, total: 20, date: TODAY });
  board = upsertEntry(board, { name: 'rahul', count: 4, streak: 3, total: 22, date: TODAY });
  board = upsertEntry(board, { name: 'Rahul', count: 1, streak: 2, total: 10, date: '2026-12-26' });
  assert.equal(board.length, 1);
  assert.equal(board[0].count, 4);
  assert.equal(normalizeBoard([{ name: 'X' }, null, 'junk']).length, 0);
  assert.equal(removeEntry(board, 'RAHUL').length, 0);
});

test('aaj wale upar rank karte hain, purana score neeche grey zone me', () => {
  const rows = rankBoard([
    { name: 'KalWala', count: 15, streak: 30, total: 500, date: '2026-12-26' },
    { name: 'AajKam', count: 1, streak: 1, total: 5, date: TODAY },
    { name: 'AajZyada', count: 6, streak: 2, total: 40, date: TODAY },
  ], TODAY);
  assert.deepEqual(rows.map((r) => r.name), ['AajZyada', 'AajKam', 'KalWala']);
  assert.equal(rows[2].isToday, false);
});

test('global board me same naam wale do log alag rows rahte hain', () => {
  const rows = rankEntries([
    { id: 'a', name: 'Pawan', count: 3, streak: 2, total: 10, date: TODAY },
    { id: 'b', name: 'Pawan', count: 7, streak: 9, total: 90, date: TODAY },
  ], TODAY);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, 'b');
});
