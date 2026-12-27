import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addChai,
  dateKey,
  dayTotal,
  emptyState,
  lastSevenDays,
  normalizeState,
  receiptText,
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
  assert.equal(titleFor(8).title, 'Chai Pagal');
  assert.equal(titleFor(20).title, 'Chai Pagal');
});

test('receipt lists types, money and title', () => {
  let s = emptyState();
  s = addChai(s, 'adrak', TODAY);
  s = addChai(s, 'adrak', TODAY);
  s = addChai(s, 'cutting', TODAY);
  const text = receiptText(s, 20, TODAY);
  assert.match(text, /Adrak x 2 {2}Rs 40/);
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
