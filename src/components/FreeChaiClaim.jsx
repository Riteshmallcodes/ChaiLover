import { useEffect, useRef, useState } from 'react';
import {
  CLAIM_AMOUNT_INR,
  checkFingerprintClaimed,
  claimOutcome,
  claimsConfigured,
  fetchOfferAvailable,
  submitClaim,
  validateClaim,
} from '../lib/chaiClaim.js';
import {
  clearClaimedMarkers,
  decideCard,
  markClaimed,
  readMarkers,
  snoozeCard,
} from '../lib/claimCard.js';
import { deviceFingerprint } from '../lib/fingerprint.js';
import ClaimCard, { ClaimConditions } from './ClaimCard.jsx';
import { claimConditions } from '../lib/claimConditions.js';
import TransferAnimation from './TransferAnimation.jsx';
import { TRANSFER_MS, demoFrameOffset, skipTransfer, transferPhaseFor } from '../lib/transfer.js';

// Preview helper: ?claimDemo=card|accepted|already|full|form
function demoState() {
  try {
    return new URLSearchParams(window.location.search).get('claimDemo');
  } catch {
    return null;
  }
}
function demoFrame() {
  try {
    return new URLSearchParams(window.location.search).get('frame');
  } catch {
    return null;
  }
}
function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export default function FreeChaiClaim({ todayCount = 0, receiptDone = false }) {
  const demo = demoState();
  const [offerAvailable, setOfferAvailable] = useState(
    demo ? demo !== 'full' : null,
  );
  const [form, setForm] = useState({ mobile: '', upiId: '' });
  const [fieldError, setFieldError] = useState(null);
  const [outcome, setOutcome] = useState(() => {
    if (demo === 'accepted') return claimOutcome({ status: 'accepted' });
    if (demo === 'already') return claimOutcome({ status: 'already_claimed' });
    if (demo === 'full') return claimOutcome({ status: 'full' });
    return null;
  });
  const [sending, setSending] = useState(false);
  const [cardOpen, setCardOpen] = useState(['card', 'locked', 'unlocked'].includes(demo));
  const [transferPhase, setTransferPhase] = useState(() => {
    if (demo === 'transfer') {
      return demoFrame() === 'final' ? 'done' : 'playing';
    }
    if (demo === 'accepted') return 'done';
    return null;
  });
  const [alreadyClaimed, setAlreadyClaimed] = useState(demo === 'already');
  const [honeypot, setHoneypot] = useState('');
  const conditions = claimConditions(
    demo === 'locked'
      ? { todayCount: 3, receiptDone: false }
      : demo === 'unlocked'
        ? { todayCount: 5, receiptDone: true }
        : { todayCount, receiptDone },
  );
  const [justUnlocked, setJustUnlocked] = useState(demo === 'unlocked');
  const wasUnlocked = useRef(conditions.unlocked);
  useEffect(() => {
    if (conditions.unlocked && !wasUnlocked.current) {
      setJustUnlocked(true);
      const t = setTimeout(() => setJustUnlocked(false), 1600);
      wasUnlocked.current = true;
      return () => clearTimeout(t);
    }
    wasUnlocked.current = conditions.unlocked;
    return undefined;
  }, [conditions.unlocked]);
  const formStartedAt = useRef(Date.now());
  const fingerprintRef = useRef('');

  useEffect(() => {
    if (demo || !claimsConfigured()) return undefined;
    let alive = true;
    let timer;
    (async () => {
      const [markers, fingerprint, available] = await Promise.all([
        readMarkers().catch(() => ({ claimedLocal: false, snoozedUntil: null })),
        deviceFingerprint().catch(() => ''),
        fetchOfferAvailable().catch(() => null),
      ]);
      if (!alive) return;
      fingerprintRef.current = fingerprint;
      setOfferAvailable(available);

      // Server is the source of truth: always ask, even when a local
      // marker exists. false = no claim on server (e.g. after a reset)
      // so stale local markers are cleared and the card shows again.
      // null = unknown (offline/error/no fingerprint): trust local.
      let claimedServer = null;
      if (fingerprint) {
        claimedServer = await checkFingerprintClaimed(fingerprint).catch(() => null);
      }
      if (!alive) return;
      const decision = decideCard({
        configured: true,
        spotsAvailable: available,
        claimedLocal: markers.claimedLocal,
        claimedServer,
        snoozedUntil: markers.snoozedUntil,
      });
      if (decision.reason === 'already_claimed') {
        setAlreadyClaimed(true);
        if (claimedServer === true && !markers.claimedLocal) markClaimed();
        return;
      }
      if (decision.clearStaleMarkers) {
        await clearClaimedMarkers().catch(() => {});
        if (!alive) return;
      }
      if (decision.show) {
        timer = setTimeout(() => alive && setCardOpen(true), 900);
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [demo]);

  useEffect(() => {
    if (transferPhase !== 'playing' || demo === 'transfer') return undefined;
    const timer = setTimeout(() => setTransferPhase('done'), TRANSFER_MS);
    return () => clearTimeout(timer);
  }, [transferPhase, demo]);

  async function onSubmit(e) {
    e.preventDefault();
    if (!conditions.unlocked) {
      setFieldError({ error: 'Pehle dono shartein poori karo.' });
      return;
    }
    const check = validateClaim(form);
    if (!check.ok) {
      setFieldError(check);
      setOutcome(null);
      return;
    }
    setFieldError(null);
    setSending(true);
    try {
      if (!fingerprintRef.current) {
        fingerprintRef.current = await deviceFingerprint().catch(() => '');
      }
      const result = demo
        ? claimOutcome({ status: 'accepted' })
        : await submitClaim(check.value, {
            fingerprint: fingerprintRef.current,
            honeypot,
            fillMs: Date.now() - formStartedAt.current,
          });
      setOutcome(result);
      const phase = transferPhaseFor(result, prefersReducedMotion());
      if (phase) {
        setCardOpen(false);
        setTransferPhase(phase);
      }
      if (result.kind === 'accepted' || result.kind === 'already_claimed') {
        setAlreadyClaimed(true);
        markClaimed();
      }
      if (result.kind === 'accepted') {
        setForm({ mobile: '', upiId: '' });
      }
      if (result.kind === 'full') {
        setOfferAvailable(false);
      }
    } catch {
      setOutcome(claimOutcome(null));
    } finally {
      setSending(false);
    }
  }

  const goTo = (selector) => {
    setCardOpen(false);
    document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const onGoChai = () => goTo('#counter');
  const onGoReceipt = () => goTo('#receipt');
  const showForm = offerAvailable === true && !alreadyClaimed && outcome?.kind !== 'accepted';
  const showStatus = Boolean(outcome) && !cardOpen && !transferPhase;

  return (
    <>
      {showForm && (
        <section id="free-chai" className="reveal scroll-mt-24 pt-14">
          <h2 className="font-display text-3xl font-bold tracking-tight">
            ₹{CLAIM_AMOUNT_INR} free chai
          </h2>
          <form onSubmit={onSubmit} noValidate className="card mt-5 p-5 sm:p-6">
            <ClaimConditions conditions={conditions} onGoChai={onGoChai} onGoReceipt={onGoReceipt} />
            <input
              type="text" name="website" value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1} autoComplete="off" aria-hidden="true"
              style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
            />
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <input
                id="claim-mobile" aria-label="Mobile number"
                className="field min-h-[50px] w-full px-4 text-base"
                value={form.mobile} disabled={!conditions.unlocked}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                inputMode="tel" autoComplete="tel" placeholder="Mobile number"
              />
              <input
                id="claim-upi" aria-label="UPI id"
                className="field min-h-[50px] w-full px-4 text-base"
                value={form.upiId} disabled={!conditions.unlocked}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                autoComplete="off" placeholder="UPI id"
              />
              <button
                type="submit" disabled={sending || !conditions.unlocked}
                className={`btn-primary inline-flex min-h-[50px] items-center justify-center px-6 text-base font-bold${!conditions.unlocked ? ' claim-locked-btn' : ''}${justUnlocked ? ' claim-just-unlocked' : ''}`}
              >
                {sending ? 'Claiming…' : !conditions.unlocked ? `🔒 Claim ₹${CLAIM_AMOUNT_INR}` : `Claim ₹${CLAIM_AMOUNT_INR}`}
              </button>
            </div>
            {fieldError && (
              <p className="mt-3 text-sm font-semibold" style={{ color: 'var(--terracotta)' }} role="alert">
                {fieldError.error}
              </p>
            )}
            {outcome && (
              <p className="mt-3 text-sm font-semibold" style={{ color: 'var(--terracotta)' }} role="alert">
                {outcome.message}
              </p>
            )}
          </form>
        </section>
      )}

      {showStatus && !showForm && (
        <p className="pt-10 text-base font-semibold" role="status">
          {outcome.kind === 'accepted' ? `Done ☕ ${outcome.message}` : outcome.message}
        </p>
      )}

      {cardOpen && offerAvailable && !alreadyClaimed && (
        <ClaimCard
          outcome={outcome}
          form={form}
          setForm={setForm}
          fieldError={fieldError}
          sending={sending}
          honeypot={honeypot}
          setHoneypot={setHoneypot}
          onSubmit={onSubmit}
          conditions={conditions}
          justUnlocked={justUnlocked}
          onGoChai={onGoChai}
          onGoReceipt={onGoReceipt}
          onClose={() => {
            setCardOpen(false);
            if (outcome?.kind !== 'accepted') snoozeCard();
          }}
        />
      )}
      {transferPhase && (
        <TransferAnimation
          phase={transferPhase}
          freezeAt={demo === 'transfer' ? demoFrameOffset(demoFrame()) ?? null : null}
          onSkip={() => setTransferPhase((phase) => skipTransfer(phase))}
          onDone={() => setTransferPhase(null)}
        />
      )}
    </>
  );
}
