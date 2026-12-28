// When the first-visit glass card may show, and the local "already
// claimed / snoozed" markers kept in three places (localStorage, cookie,
// IndexedDB) so clearing one does not bring the card back. The server
// fingerprint check is the real guard; these markers only avoid nagging.

export const SNOOZE_DAYS = 7;
const CLAIMED_KEY = 'chai-claimed-v1';
const SNOOZE_KEY = 'chai-claim-snooze-v1';

// Pure decision matrix (unit-tested).
// claimedServer is tri-state: true = server has this device's claim,
// false = server definitively has NO claim for this device (source of
// truth — e.g. claims were reset, so stale local markers are cleared
// and the card shows again), null/undefined = unknown (offline/error,
// fall back to the local marker).
export function decideCard({
  configured,
  spotsAvailable,
  claimedLocal,
  claimedServer,
  snoozedUntil,
  now = Date.now(),
}) {
  if (!configured) return { show: false, reason: 'not_configured' };
  if (claimedServer === true) return { show: false, reason: 'already_claimed' };
  const staleLocal = Boolean(claimedLocal && claimedServer === false && spotsAvailable === true);
  if (claimedLocal && !staleLocal) return { show: false, reason: 'already_claimed' };
  if (spotsAvailable === null || spotsAvailable === undefined) {
    return { show: false, reason: 'unknown_availability' };
  }
  if (!spotsAvailable) return { show: false, reason: 'full' };
  if (!staleLocal && snoozedUntil && now < snoozedUntil) {
    return { show: false, reason: 'snoozed' };
  }
  return { show: true, reason: 'first_visit', clearStaleMarkers: staleLocal };
}

function readLocal(key) {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function writeLocal(key, value) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    /* private mode etc. — cookie/IndexedDB still cover us */
  }
}
function removeLocal(key) {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    /* ignore */
  }
}

function readCookie(key) {
  try {
    const match = globalThis.document?.cookie
      ?.split('; ')
      .find((row) => row.startsWith(`${key}=`));
    return match ? decodeURIComponent(match.slice(key.length + 1)) : null;
  } catch {
    return null;
  }
}
function writeCookie(key, value, days) {
  try {
    const maxAge = Math.floor(days * 24 * 60 * 60);
    globalThis.document.cookie = `${key}=${encodeURIComponent(value)}; max-age=${maxAge}; path=/; SameSite=Lax`;
  } catch {
    /* ignore */
  }
}
function deleteCookie(key) {
  try {
    globalThis.document.cookie = `${key}=; max-age=0; path=/; SameSite=Lax`;
  } catch {
    /* ignore */
  }
}

function idb(op, key, value) {
  return new Promise((resolve) => {
    try {
      const open = globalThis.indexedDB?.open('chai-lover-claim', 1);
      if (!open) return resolve(null);
      open.onupgradeneeded = () => open.result.createObjectStore('markers');
      open.onerror = () => resolve(null);
      open.onsuccess = () => {
        try {
          const db = open.result;
          const tx = db.transaction('markers', op === 'get' ? 'readonly' : 'readwrite');
          const store = tx.objectStore('markers');
          const req =
            op === 'get' ? store.get(key) : op === 'delete' ? store.delete(key) : store.put(value, key);
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

export async function readMarkers() {
  const claimedLocal = Boolean(
    readLocal(CLAIMED_KEY) || readCookie(CLAIMED_KEY) || (await idb('get', CLAIMED_KEY)),
  );
  const snoozeRaw =
    readLocal(SNOOZE_KEY) || readCookie(SNOOZE_KEY) || (await idb('get', SNOOZE_KEY));
  const snoozedUntil = snoozeRaw ? Number(snoozeRaw) || null : null;
  return { claimedLocal, snoozedUntil };
}

export async function markClaimed() {
  const value = String(Date.now());
  writeLocal(CLAIMED_KEY, value);
  writeCookie(CLAIMED_KEY, value, 3650);
  await idb('put', CLAIMED_KEY, value);
}

// Server says this device has no claim (e.g. claims were reset) but
// local markers still say claimed: wipe them from all three stores so
// the card can show again. Display only — the claim RPC still rejects
// real duplicates server-side.
export async function clearClaimedMarkers() {
  for (const key of [CLAIMED_KEY, SNOOZE_KEY]) {
    removeLocal(key);
    deleteCookie(key);
    await idb('delete', key);
  }
}

export async function snoozeCard(now = Date.now()) {
  const until = now + SNOOZE_DAYS * 24 * 60 * 60 * 1000;
  writeLocal(SNOOZE_KEY, String(until));
  writeCookie(SNOOZE_KEY, String(until), SNOOZE_DAYS);
  await idb('put', SNOOZE_KEY, String(until));
  return until;
}
