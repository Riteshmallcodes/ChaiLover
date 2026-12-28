import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TRANSFER_MS,
  demoFrameOffset,
  skipTransfer,
  transferPhaseFor,
} from '../src/lib/transfer.js';

test('transfer scene lasts 10 seconds', () => {
  assert.equal(TRANSFER_MS, 10_000);
});

test('only an accepted claim plays the transfer scene', () => {
  assert.equal(transferPhaseFor({ kind: 'accepted' }), 'playing');
  for (const kind of ['already_claimed', 'full', 'rate_limited', 'invalid', 'error']) {
    assert.equal(transferPhaseFor({ kind }), null, kind);
  }
  assert.equal(transferPhaseFor(null), null);
  assert.equal(transferPhaseFor(undefined), null);
});

test('reduced motion goes straight to the final card', () => {
  assert.equal(transferPhaseFor({ kind: 'accepted' }, true), 'done');
  assert.equal(transferPhaseFor({ kind: 'full' }, true), null);
});

test('skip jumps from playing to the final card only', () => {
  assert.equal(skipTransfer('playing'), 'done');
  assert.equal(skipTransfer('done'), 'done');
  assert.equal(skipTransfer(null), null);
});

test('demo frames freeze at known offsets', () => {
  assert.equal(demoFrameOffset('rise'), 4.2);
  assert.equal(demoFrameOffset('bank'), 7.2);
  assert.equal(demoFrameOffset('final'), null);
  assert.equal(demoFrameOffset('nope'), undefined);
  assert.equal(demoFrameOffset(null), undefined);
});
