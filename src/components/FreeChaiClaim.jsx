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
import {
  EXPLORE_SECTIONS,
  clearExplore,
  emptyExplore,
  explorePercent,
  readExplore,
  saveExplore,
  withActiveMs,
  withDepth,
  withSection,
} from '../lib/exploreGate.js';
import { deviceFingerprint } from '../lib/fingerprint.js';
import ClaimCard from './ClaimCard.jsx';
import ExploreTracker from './ExploreTracker.jsx';
import TransferAnimation from './TransferAnimation.jsx';
import { TRANSFER_MS, demoFrameOffset, skipTransfer, transferPhaseFor } from '../lib/transfer.js';

// Preview helper: ?claimDemo=offer|instruction|tracker|card|accepted|already|full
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

function demoExplore(demo) {
  if (demo === 'tracker') {
    return { started: true, maxDepth: 0.85, sections: ['hero', 'counter', 'health'], activeMs: 9000, done: false };
  }
  if (demo === 'card') {
    return { started: true, maxDepth: 1, sections: [...EXPLORE_SECTIONS], activeMs: 25000, done: true };
  }
  return emptyExplore();
}

export default function FreeChaiClaim() {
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
  const [stage, setStage] = useState(
    demo === 'instruction' ? 'instruction' : demo === 'card' ? 'form' : 'offer',
  );
  const [cardOpen, setCardOpen] = useState(['offer', 'instruction', 'card'].includes(demo));
  const [explore, setExplore] = useState(() => (demo ? demoExplore(demo) : readExplore()));
  const [transferPhase, setTransferPhase] = useState(() => {
    if (demo === 'transfer') {
      return demoFrame() === 'final' ? 'done' : 'playing';
    }
    if (demo === 'accepted') return 'done';
    return null;
  });
  const [alreadyClaimed, setAlreadyClaimed] = useState(demo === 'already');
  const [honeypot, setHoneypot] = useState('');
  const formStartedAt = useRef(Date.now());
  const fingerprintRef = useRef('');
  const celebratedRef = useRef(explore.done);
  const percent = explorePercent(explore);
  const gateOpen = explore.done;
  const live = offerAvailable === true && !alreadyClaimed && outcome?.kind !== 'accepted';

  // Persist explore progress so a refresh keeps the %.
  useEffect(() => {
    if (!demo) saveExplore(explore);
  }, [explore, demo]);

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
        clearExplore();
        setExplore(emptyExplore());
        if (claimedServer === true && !markers.claimedLocal) markClaimed();
        return;
      }
      if (available === false) {
        // Offer over: website goes back to normal, nothing shows again.
        clearExplore();
        setExplore(emptyExplore());
        return;
      }
      if (decision.clearStaleMarkers) {
        await clearClaimedMarkers().catch(() => {});
        clearExplore();
        setExplore(emptyExplore());
        celebratedRef.current = false;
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

  // Explore tracking: scroll depth + sections seen + visible time.
  const tracking = live && explore.started && !explore.done && !cardOpen;
  useEffect(() => {
    if (demo || !tracking) return undefined;

    const onScroll = () => {
      const doc = document.documentElement;
      const height = Math.max(doc.scrollHeight, document.body?.scrollHeight || 0);
      const depth = height > 0 ? (window.scrollY + window.innerHeight) / height : 0;
      setExplore((prev) => withDepth(prev, depth));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    let observer;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const tall = entry.boundingClientRect.height > window.innerHeight;
            if (entry.intersectionRatio >= 0.2 || (tall && entry.isIntersecting)) {
              const id = entry.target.getAttribute('data-explore');
              if (id) setExplore((prev) => withSection(prev, id));
            }
          }
        },
        { threshold: [0, 0.2, 0.5] },
      );
      document.querySelectorAll('[data-explore]').forEach((el) => observer.observe(el));
    }

    let last = Date.now();
    const tick = setInterval(() => {
      const now = Date.now();
      if (document.visibilityState === 'visible') {
        setExplore((prev) => withActiveMs(prev, now - last));
      }
      last = now;
    }, 500);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      observer?.disconnect();
      clearInterval(tick);
    };
  }, [demo, tracking]);

  // 100%: small celebration on the ring, then the claim card returns.
  useEffect(() => {
    if (!explore.done || celebratedRef.current || !live) return undefined;
    celebratedRef.current = true;
    const timer = setTimeout(
      () => {
        setStage('form');
        setCardOpen(true);
        formStartedAt.current = Date.now();
      },
      prefersReducedMotion() ? 150 : 1100,
    );
    return () => clearTimeout(timer);
  }, [explore.done, live]);

  useEffect(() => {
    if (transferPhase !== 'playing' || demo === 'transfer') return undefined;
    const timer = setTimeout(() => setTransferPhase('done'), TRANSFER_MS);
    return () => clearTimeout(timer);
  }, [transferPhase, demo]);

  function startExploring() {
    setExplore((prev) => ({ ...prev, started: true }));
    setCardOpen(false);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!gateOpen) {
      setStage('instruction');
      setCardOpen(true);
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
        clearExplore();
        setExplore(emptyExplore());
      }
      if (result.kind === 'accepted') {
        setForm({ mobile: '', upiId: '' });
      }
      if (result.kind === 'full') {
        setOfferAvailable(false);
        clearExplore();
        setExplore(emptyExplore());
      }
    } catch {
      setOutcome(claimOutcome(null));
    } finally {
      setSending(false);
    }
  }

  const showForm = live;
  const showStatus = Boolean(outcome) && !cardOpen && !transferPhase;
  const showTracker = live && explore.started && !cardOpen && !transferPhase;

  return (
    <>
      {showForm && (
        <section id="free-chai" className="reveal scroll-mt-24 pt-14">
          <h2 className="font-display text-3xl font-bold tracking-tight">
            ₹{CLAIM_AMOUNT_INR} free chai
          </h2>
          <form onSubmit={onSubmit} noValidate className="card mt-5 p-5 sm:p-6">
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
                  value={form.mobile}
                  onFocus={!gateOpen ? () => { setStage('instruction'); setCardOpen(true); } : undefined}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  inputMode="tel" autoComplete="tel" placeholder="Mobile number"
                />
                <input
                  id="claim-upi" aria-label="UPI id"
                  className="field min-h-[50px] w-full px-4 text-base"
                  value={form.upiId}
                  onFocus={!gateOpen ? () => { setStage('instruction'); setCardOpen(true); } : undefined}
                  onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                  autoComplete="off" placeholder="UPI id"
                />
                <button
                  type="submit" disabled={sending}
                  className="btn-primary inline-flex min-h-[50px] items-center justify-center px-6 text-base font-bold"
                >
                  {sending ? 'Claiming…' : `Claim ₹${CLAIM_AMOUNT_INR}`}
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

      {showTracker && (
        <ExploreTracker
          percent={percent}
          done={explore.done}
          onTap={() => {
            if (explore.done) {
              setStage('form');
              setCardOpen(true);
              formStartedAt.current = Date.now();
            }
          }}
        />
      )}

      {cardOpen && live && (
        <ClaimCard
          stage={gateOpen && stage !== 'instruction' ? 'form' : stage}
          outcome={outcome}
          form={form}
          setForm={setForm}
          fieldError={fieldError}
          sending={sending}
          honeypot={honeypot}
          setHoneypot={setHoneypot}
          onSubmit={onSubmit}
          onFieldFocus={() => setStage('instruction')}
          onStartExploring={startExploring}
          onClose={() => {
            setCardOpen(false);
            if (outcome?.kind !== 'accepted' && !explore.started) snoozeCard();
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
