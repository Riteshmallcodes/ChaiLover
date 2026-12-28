import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateClaimAttempt, RATE_LIMIT_PER_HOUR } from '../src/lib/chaiClaim.js';
import { decideCard, SNOOZE_DAYS } from '../src/lib/claimCard.js';
import { hashSignals } from '../src/lib/fingerprint.js';

const signals = {
  canvas: 'abc',
  webgl: 'vendor~renderer~8192',
  fonts: '100,120,110',
  screen: '1080x2400x24',
  timezone: 'Asia/Calcutta',
  language: 'en-IN',
  platform: 'Linux armv8l',
  cores: 8,
  memory: 8,
  touch: 5,
};

test('fingerprint is stable for same signals, key order irrelevant', () => {
  const shuffled = Object.fromEntries(Object.entries(signals).reverse());
  assert.equal(hashSignals(signals), hashSignals(shuffled));
  assert.match(hashSignals(signals), /^[a-f0-9]{32}$/);
});

test('fingerprint changes when device signals change', () => {
  assert.notEqual(
    hashSignals(signals),
    hashSignals({ ...signals, screen: '1440x900x24', platform: 'Win32' }),
  );
});

test('card decision matrix', () => {
  const base = {
    configured: true,
    spotsAvailable: true,
    claimedLocal: false,
    claimedServer: false,
    snoozedUntil: null,
    now: 1_000_000,
  };
  assert.deepEqual(decideCard(base), {
    show: true,
    reason: 'first_visit',
    clearStaleMarkers: false,
  });
  // Server definitively has no claim (e.g. after reset): stale local
  // markers are cleared and the card shows again.
  assert.deepEqual(decideCard({ ...base, claimedLocal: true, claimedServer: false }), {
    show: true,
    reason: 'first_visit',
    clearStaleMarkers: true,
  });
  // ...even if the card was also snoozed before the reset.
  assert.equal(
    decideCard({
      ...base,
      claimedLocal: true,
      claimedServer: false,
      snoozedUntil: base.now + SNOOZE_DAYS * 24 * 60 * 60 * 1000,
    }).show,
    true,
  );
  // Server confirms the claim: hide, whatever local says.
  assert.equal(decideCard({ ...base, claimedLocal: true, claimedServer: true }).reason, 'already_claimed');
  assert.equal(decideCard({ ...base, claimedServer: true }).reason, 'already_claimed');
  // Offline/unknown server answer: fall back to the local marker.
  assert.equal(decideCard({ ...base, claimedLocal: true, claimedServer: null }).reason, 'already_claimed');
  assert.equal(decideCard({ ...base, claimedLocal: true, claimedServer: undefined }).reason, 'already_claimed');
  // Stale marker but offer full: stay hidden, do not clear/show.
  assert.equal(
    decideCard({ ...base, claimedLocal: true, claimedServer: false, spotsAvailable: false }).reason,
    'already_claimed',
  );
  assert.equal(decideCard({ ...base, spotsAvailable: false }).reason, 'full');
  assert.equal(decideCard({ ...base, spotsAvailable: null }).reason, 'unknown_availability');
  assert.equal(decideCard({ ...base, configured: false }).reason, 'not_configured');
  const snoozed = base.now + SNOOZE_DAYS * 24 * 60 * 60 * 1000;
  assert.equal(decideCard({ ...base, snoozedUntil: snoozed }).reason, 'snoozed');
  assert.equal(decideCard({ ...base, snoozedUntil: base.now - 1 }).show, true);
});

const candidate = (over = {}) => ({
  mobile: '9876543210',
  upiId: 'user@okhdfc',
  fingerprintHash: 'f'.repeat(64),
  ipHash: 'a'.repeat(64),
  honeypot: '',
  fillMs: 5000,
  ...over,
});

test('duplicate fingerprint or IP is already_claimed even with new mobile/UPI', () => {
  const rows = [candidate()];
  const fresh = { mobile: '9123456780', upiId: 'new@okaxis' };
  assert.equal(
    evaluateClaimAttempt({ rows, attempts: [], candidate: candidate(fresh) }).status,
    'already_claimed',
  );
  assert.equal(
    evaluateClaimAttempt({
      rows,
      attempts: [],
      candidate: candidate({ ...fresh, fingerprintHash: 'e'.repeat(64) }),
    }).status,
    'already_claimed',
    'same IP alone blocks',
  );
  assert.equal(
    evaluateClaimAttempt({
      rows,
      attempts: [],
      candidate: candidate({
        ...fresh,
        fingerprintHash: 'e'.repeat(64),
        ipHash: 'b'.repeat(64),
      }),
    }).status,
    'accepted',
    'genuinely different device/IP/mobile/UPI passes (honest limit)',
  );
});

test('honeypot and too-fast fill are rejected as invalid', () => {
  assert.equal(
    evaluateClaimAttempt({ rows: [], attempts: [], candidate: candidate({ honeypot: 'x' }) }).status,
    'invalid',
  );
  assert.equal(
    evaluateClaimAttempt({ rows: [], attempts: [], candidate: candidate({ fillMs: 300 }) }).status,
    'invalid',
  );
});

test('rate limit: 10 attempts in an hour per IP/fingerprint', () => {
  const now = Date.now();
  const attempts = Array.from({ length: RATE_LIMIT_PER_HOUR }, (_, i) => ({
    at: now - i * 1000,
    ipHash: 'a'.repeat(64),
    fingerprintHash: 'z'.repeat(64),
  }));
  assert.equal(
    evaluateClaimAttempt({ rows: [], attempts, candidate: candidate(), now }).status,
    'rate_limited',
  );
  const old = attempts.map((a) => ({ ...a, at: now - 2 * 60 * 60 * 1000 }));
  assert.equal(
    evaluateClaimAttempt({ rows: [], attempts: old, candidate: candidate(), now }).status,
    'accepted',
  );
});
