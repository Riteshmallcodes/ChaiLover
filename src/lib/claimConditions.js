// Simple client-side conditions before the free-chai claim unlocks.
// Purpose: make people actually use the website, not just take money.
// These are NOT security — the server RPC (fingerprint/IP/mobile/UPI,
// hidden first-5 cap) is what stops duplicate claims.

export const CHAI_GOAL = 5;
export const RECEIPT_FLAG_KEY = 'chai-lover:receipt-shared:v1';

export function claimConditions({ todayCount = 0, receiptDone = false } = {}) {
  const count = Math.max(0, Math.floor(Number(todayCount) || 0));
  const chai = {
    done: count >= CHAI_GOAL,
    progress: Math.min(count, CHAI_GOAL),
    goal: CHAI_GOAL,
  };
  const receipt = { done: Boolean(receiptDone) };
  return { chai, receipt, unlocked: chai.done && receipt.done };
}

export function readReceiptDone(storage) {
  try {
    const store = storage || window.localStorage;
    return store.getItem(RECEIPT_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function markReceiptDone(storage) {
  try {
    const store = storage || window.localStorage;
    store.setItem(RECEIPT_FLAG_KEY, '1');
  } catch {
    // Private mode: condition still counts for this visit via React state.
  }
}
