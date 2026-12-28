import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHAI_GOAL,
  RECEIPT_FLAG_KEY,
  claimConditions,
  markReceiptDone,
  readReceiptDone,
} from '../src/lib/claimConditions.js';

test('locked until 5 chai today and receipt shared', () => {
  assert.equal(claimConditions({ todayCount: 0, receiptDone: false }).unlocked, false);
  assert.equal(claimConditions({ todayCount: 3, receiptDone: true }).unlocked, false);
  assert.equal(claimConditions({ todayCount: 5, receiptDone: false }).unlocked, false);
  assert.equal(claimConditions({ todayCount: 5, receiptDone: true }).unlocked, true);
});

test('chai progress clamps at goal, existing 5+ count ticks immediately', () => {
  const c = claimConditions({ todayCount: 12, receiptDone: false });
  assert.equal(c.chai.done, true);
  assert.equal(c.chai.progress, CHAI_GOAL);
  assert.equal(claimConditions({ todayCount: -2 }).chai.progress, 0);
  assert.equal(claimConditions({}).chai.progress, 0);
});

test('receipt flag round-trips through storage', () => {
  const store = new Map();
  const fake = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  assert.equal(readReceiptDone(fake), false);
  markReceiptDone(fake);
  assert.equal(store.get(RECEIPT_FLAG_KEY), '1');
  assert.equal(readReceiptDone(fake), true);
});
