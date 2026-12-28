import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXPLORE_KEY,
  EXPLORE_MIN_ACTIVE_MS,
  EXPLORE_SECTIONS,
  clearExplore,
  emptyExplore,
  explorePercent,
  normalizeExplore,
  readExplore,
  saveExplore,
  withActiveMs,
  withDepth,
  withSection,
} from '../src/lib/exploreGate.js';

const allSections = (state) =>
  EXPLORE_SECTIONS.reduce((s, id) => withSection(s, id), state);

test('fast scroll to bottom alone does not reach 100', () => {
  let s = { ...emptyExplore(), started: true };
  s = withDepth(s, 1);
  s = allSections(s);
  // Whole page seen in 3 seconds: depth+sections full, time is not.
  s = withActiveMs(s, 3000);
  assert.equal(s.done, false);
  assert.ok(explorePercent(s) < 100, `got ${explorePercent(s)}`);
  assert.equal(explorePercent(s), 82);
});

test('100 needs depth, every section and minimum active time', () => {
  let s = { ...emptyExplore(), started: true };
  s = withDepth(s, 1);
  s = withActiveMs(s, EXPLORE_MIN_ACTIVE_MS);
  assert.equal(s.done, false); // sections missing
  s = allSections(s);
  assert.equal(explorePercent(s), 100);
  assert.equal(s.done, true);
});

test('missing bottom or one section stays below 100', () => {
  let s = { ...emptyExplore(), started: true };
  s = withDepth(s, 0.9);
  s = allSections(s);
  s = withActiveMs(s, EXPLORE_MIN_ACTIVE_MS);
  assert.equal(s.done, false);
  assert.equal(explorePercent(s), 96);

  let t = { ...emptyExplore(), started: true };
  t = withDepth(t, 1);
  t = EXPLORE_SECTIONS.slice(0, -1).reduce((x, id) => withSection(x, id), t);
  t = withActiveMs(t, EXPLORE_MIN_ACTIVE_MS);
  assert.equal(t.done, false);
  assert.equal(explorePercent(t), 92);
});

test('progress only moves forward and clamps junk input', () => {
  let s = { ...emptyExplore(), started: true };
  s = withDepth(s, 0.6);
  s = withDepth(s, 0.2);
  assert.equal(s.maxDepth, 0.6);
  s = withSection(s, 'counter');
  s = withSection(s, 'counter');
  s = withSection(s, 'not-a-section');
  assert.deepEqual(s.sections, ['counter']);
  s = withActiveMs(s, -5000);
  assert.equal(s.activeMs, 0);
  assert.equal(explorePercent(null), 0);
  assert.equal(explorePercent({ maxDepth: 9, sections: EXPLORE_SECTIONS, activeMs: 9e9 }), 100);
});

test('saved progress round-trips and normalize drops junk', () => {
  const store = new Map();
  const fake = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  };
  let s = { ...emptyExplore(), started: true };
  s = withDepth(s, 0.5);
  s = withSection(s, 'hero');
  saveExplore(s, fake);
  const back = readExplore(fake);
  assert.equal(back.started, true);
  assert.equal(back.maxDepth, 0.5);
  assert.deepEqual(back.sections, ['hero']);
  clearExplore(fake);
  assert.equal(store.has(EXPLORE_KEY), false);

  const junk = normalizeExplore({ started: 1, maxDepth: 'x', sections: ['hero', 'nope'], activeMs: -1 });
  assert.equal(junk.maxDepth, 0);
  assert.deepEqual(junk.sections, ['hero']);
  assert.equal(junk.activeMs, 0);
  assert.equal(normalizeExplore('garbage').started, false);
});
