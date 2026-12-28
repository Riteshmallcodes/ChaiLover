import { CLAIM_AMOUNT_INR } from '../lib/chaiClaim.js';

// Floating transparent kulhad orb card, three short stages:
// offer (details visible; field tap -> instruction) -> explore -> form (after 100%).
function Steam() {
  return (
    <span className="claim-steam" aria-hidden="true">
      <i /><i /><i />
    </span>
  );
}

function Kulhad() {
  return (
    <svg className="claim-kulhad" viewBox="0 0 120 96" aria-hidden="true">
      <ellipse cx="60" cy="88" rx="42" ry="6" fill="rgba(90,50,15,.22)" />
      <path d="M22 30 C24 58 34 80 44 86 L76 86 C86 80 96 58 98 30 Z" fill="url(#kulhadGrad)" />
      <path d="M26 48 C40 54 80 54 94 48" stroke="rgba(90,42,16,.45)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M31 64 C44 69 76 69 89 64" stroke="rgba(90,42,16,.4)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="60" cy="30" rx="38" ry="9" fill="#a34f24" />
      <ellipse cx="60" cy="29" rx="31" ry="7" fill="#d18a2e" />
      <ellipse cx="48" cy="27.5" rx="10" ry="2.4" fill="rgba(255,244,214,.8)" />
      <defs>
        <linearGradient id="kulhadGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c4622d" />
          <stop offset=".55" stopColor="#d97c42" />
          <stop offset="1" stopColor="#8a4520" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export default function ClaimCard({
  stage = 'form',
  outcome, form, setForm, fieldError, sending,
  honeypot, setHoneypot, onSubmit, onClose,
  onFieldFocus, onStartExploring,
}) {
  const accepted = outcome?.kind === 'accepted';

  return (
    <div className="claim-overlay" role="dialog" aria-modal="true" aria-label="Free chai claim">
      <div className={`claim-card claim-design-1${stage === 'instruction' ? ' claim-card-small' : ''}`} key={stage}>
        <button type="button" aria-label="Close" onClick={onClose} className="claim-cut">×</button>
        <span className="claim-sparks" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
        <div className="claim-orb-art" aria-hidden="true">
          <Steam />
          <Kulhad />
          <span className="claim-coin"><span>₹{CLAIM_AMOUNT_INR}</span></span>
        </div>
        <h3 className="claim-title">
          <span className="claim-amount">₹{CLAIM_AMOUNT_INR}</span> free chai
        </h3>

        {accepted ? (
          <div className="claim-done" role="status">
            <p className="claim-done-title">Done ☕</p>
            <p className="claim-sub">{outcome.message}</p>
            <button type="button" onClick={onClose} className="claim-submit">Done</button>
          </div>
        ) : stage === 'instruction' ? (
          <div className="claim-stage">
            <p className="claim-instruction">Explore the full website, then claim ☕</p>
            <button type="button" onClick={onStartExploring} className="claim-submit">
              Start exploring
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="claim-form">
            <input
              type="text" name="website" value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1} autoComplete="off" aria-hidden="true"
              style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
            />
            <input
              id="card-mobile" aria-label="Mobile number" value={form.mobile}
              onFocus={stage === 'offer' ? onFieldFocus : undefined}
              inputMode="tel" autoComplete="tel" placeholder="Mobile number"
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            />
            <input
              id="card-upi" aria-label="UPI id" value={form.upiId}
              onFocus={stage === 'offer' ? onFieldFocus : undefined}
              autoComplete="off" placeholder="UPI id"
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
            />
            {fieldError && <p className="claim-error" role="alert">{fieldError.error}</p>}
            {outcome && <p className="claim-error" role="alert">{outcome.message}</p>}
            <button type="submit" disabled={sending} className="claim-submit">
              {sending ? 'Claiming…' : `Claim ₹${CLAIM_AMOUNT_INR}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
