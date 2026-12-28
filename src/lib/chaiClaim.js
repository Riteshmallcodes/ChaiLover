// Free-chai claim: ₹10 on UPI, paid manually. The small internal cap
// is never shown in public copy or returned as a public count.
// The browser only talks to two Supabase RPCs. It can never read the
// claims table, so nobody's mobile number or UPI id is public.

export const CLAIM_AMOUNT_INR = 10;
export const CLAIM_SPOTS_TOTAL = 5;

const MOBILE_RE = /^[6-9]\d{9}$/;
const UPI_RE = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}[a-zA-Z0-9]*$/;

export function normalizeMobile(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function validateClaim({ mobile, upiId }) {
  const cleanMobile = normalizeMobile(mobile);
  const cleanUpi = String(upiId ?? '').trim().toLowerCase();
  if (!MOBILE_RE.test(cleanMobile)) {
    return { ok: false, field: 'mobile', error: 'Enter a valid 10-digit Indian mobile number.' };
  }
  if (!UPI_RE.test(cleanUpi) || cleanUpi.length > 80) {
    return { ok: false, field: 'upiId', error: 'Enter a valid UPI id, like yourname@okhdfc.' };
  }
  return { ok: true, value: { mobile: cleanMobile, upiId: cleanUpi } };
}

// Internal only: the UI receives a boolean, never a public count.
export function spotsAvailable(claimedCount) {
  if (claimedCount === null || claimedCount === undefined) return null;
  const n = Number(claimedCount);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.floor(n) < CLAIM_SPOTS_TOTAL;
}

// Map the RPC result to what the visitor sees. Unknown shapes stay honest.
export function claimOutcome(result) {
  const status = result?.status;
  if (status === 'accepted') {
    return {
      kind: 'accepted',
      position: result.position,
      message: `₹${CLAIM_AMOUNT_INR} will reach your UPI.`,
    };
  }
  if (status === 'already_claimed') {
    return {
      kind: 'already_claimed',
      message: 'Already claimed.',
    };
  }
  if (status === 'full') {
    return {
      kind: 'full',
      message: 'Offer khatm ho gaya.',
    };
  }
  if (status === 'rate_limited') {
    return { kind: 'rate_limited', message: 'Thodi der baad try karo.' };
  }
  if (status === 'invalid') {
    return { kind: 'invalid', message: result.message || 'Details check karo.' };
  }
  return { kind: 'error', message: 'Try again.' };
}

function supabaseConfig() {
  const url = import.meta.env?.VITE_SUPABASE_URL;
  const anonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url: url.replace(/\/$/, ''), anonKey };
}

export function claimsConfigured() {
  return supabaseConfig() !== null;
}

async function callRpc(fn, body) {
  const cfg = supabaseConfig();
  if (!cfg) throw new Error('claims_not_configured');
  const res = await fetch(`${cfg.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok) throw new Error(`rpc_${res.status}`);
  return res.json();
}

// Availability is boolean-only; no claim count reaches the browser.
export async function fetchOfferAvailable() {
  const data = await callRpc('chai_offer_available');
  return data === true;
}

export async function submitClaim(value, { fingerprint = '', honeypot = '', fillMs = 0 } = {}) {
  const data = await callRpc('claim_chai', {
    p_mobile: value.mobile,
    p_upi_id: value.upiId,
    p_fingerprint_hash: fingerprint,
    p_honeypot: honeypot,
    p_fill_ms: Math.round(fillMs),
  });
  return claimOutcome(Array.isArray(data) ? data[0] : data);
}

// Boolean only: has this device already claimed? No personal data returns.
export async function checkFingerprintClaimed(fingerprint) {
  if (!fingerprint) return false;
  const data = await callRpc('chai_fingerprint_claimed', { p_fingerprint_hash: fingerprint });
  return data === true;
}

// --- Mirror of the SQL rules, for tests ---------------------------------
// The database is the real enforcer; this pure version proves the logic:
// unique mobile/UPI/fingerprint/IP, internal cap, bot traps, rate limit.
export const RATE_LIMIT_PER_HOUR = 10;
export const MIN_FILL_MS = 1500;

export function evaluateClaimAttempt({ rows, attempts, candidate, now = Date.now() }) {
  const hourAgo = now - 60 * 60 * 1000;
  const recent = attempts.filter(
    (a) => a.at > hourAgo && (a.ipHash === candidate.ipHash || a.fingerprintHash === candidate.fingerprintHash),
  );
  if (recent.length >= RATE_LIMIT_PER_HOUR) return { status: 'rate_limited' };
  if (candidate.honeypot || candidate.fillMs < MIN_FILL_MS) {
    return { status: 'invalid', message: 'Please check your details and try again.' };
  }
  const dup = rows.some(
    (r) =>
      r.mobile === candidate.mobile ||
      r.upiId === candidate.upiId ||
      (candidate.fingerprintHash && r.fingerprintHash === candidate.fingerprintHash) ||
      (candidate.ipHash && r.ipHash === candidate.ipHash),
  );
  if (dup) return { status: 'already_claimed' };
  if (rows.length >= CLAIM_SPOTS_TOTAL) return { status: 'full' };
  return { status: 'accepted', position: rows.length + 1 };
}
