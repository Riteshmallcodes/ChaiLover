import assert from 'node:assert/strict';
import test from 'node:test';
import {
  claimOutcome,
  normalizeMobile,
  spotsAvailable,
  validateClaim,
} from '../src/lib/chaiClaim.js';

// In-memory mirror of the SQL RPC rules (advisory lock = serialized calls,
// unique mobile/UPI, first-5 cap) to prove the logic the SQL implements.
function makeClaimStore() {
  const rows = [];
  return {
    rows,
    claim({ mobile, upiId }) {
      const check = validateClaim({ mobile, upiId });
      if (!check.ok) return { status: 'invalid', message: check.error };
      const v = check.value;
      if (rows.some((r) => r.mobile === v.mobile || r.upiId === v.upiId)) {
        return { status: 'already_claimed' };
      }
      if (rows.length >= 5) return { status: 'full' };
      const row = { ...v, position: rows.length + 1, status: 'pending' };
      rows.push(row);
      return { status: 'accepted', position: row.position };
    },
  };
}

const person = (i) => ({
  mobile: `98765432${String(i).padStart(2, '0')}`,
  upiId: `user${i}@okhdfc`,
});

test('first 5 accepted with positions 1-5, 6th is full', () => {
  const store = makeClaimStore();
  for (let i = 1; i <= 5; i += 1) {
    assert.deepEqual(store.claim(person(i)), { status: 'accepted', position: i });
  }
  assert.deepEqual(store.claim(person(6)), { status: 'full' });
  assert.equal(store.rows.length, 5);
});

test('duplicate mobile or UPI cannot claim twice', () => {
  const store = makeClaimStore();
  assert.equal(store.claim(person(1)).status, 'accepted');
  assert.equal(
    store.claim({ mobile: person(1).mobile, upiId: 'other@okaxis' }).status,
    'already_claimed',
  );
  assert.equal(
    store.claim({ mobile: '9812345678', upiId: person(1).upiId }).status,
    'already_claimed',
  );
  // +91 / 0 prefixes normalize to the same mobile.
  assert.equal(
    store.claim({ mobile: `+91 ${person(1).mobile}`, upiId: 'x1@okaxis' }).status,
    'already_claimed',
  );
});

test('invalid inputs are rejected with a clear field error', () => {
  assert.equal(validateClaim({ mobile: '9876543210', upiId: 'aa@okhdfc' }).ok, true, 'name is not required');
  assert.equal(validateClaim({ mobile: '12345', upiId: 'asha@okhdfc' }).field, 'mobile');
  assert.equal(validateClaim({ mobile: '5876543210', upiId: 'asha@okhdfc' }).field, 'mobile');
  assert.equal(validateClaim({ mobile: '9876543210', upiId: 'not-an-upi' }).field, 'upiId');
  assert.equal(validateClaim(person(1)).ok, true);
});

test('normalizeMobile strips country code and trunk zero', () => {
  assert.equal(normalizeMobile('+91 98765 43210'), '9876543210');
  assert.equal(normalizeMobile('09876543210'), '9876543210');
  assert.equal(normalizeMobile('9876543210'), '9876543210');
});

test('spotsAvailable is boolean-only and hides when full', () => {
  assert.equal(spotsAvailable(0), true);
  assert.equal(spotsAvailable(4), true);
  assert.equal(spotsAvailable(5), false);
  assert.equal(spotsAvailable(9), false);
  assert.equal(spotsAvailable(null), null);
});

test('outcomes map to honest messages', () => {
  assert.equal(claimOutcome({ status: 'accepted', position: 2 }).message, '₹10 will reach your UPI.');
  assert.match(claimOutcome({ status: 'already_claimed' }).message, /Already claimed/);
  assert.equal(claimOutcome({ status: 'full' }).message, 'Offer khatm ho gaya.');
  assert.equal(claimOutcome(null).kind, 'error');
  assert.equal(claimOutcome({ status: 'weird' }).kind, 'error');
});

test('public claim copy never reveals the cap or asks for a name', async () => {
  const { readFile } = await import('node:fs/promises');
  const files = [
    '../src/components/ClaimCard.jsx',
    '../src/components/FreeChaiClaim.jsx',
    '../src/lib/chaiClaim.js',
  ];
  for (const file of files) {
    const source = await readFile(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /First 5|spots left|of 5 spots|spot \d|Welcome|Your name|Full name/);
  }
});
