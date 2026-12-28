import { CLAIM_AMOUNT_INR } from '../lib/chaiClaim.js';

// 10-second transparent transfer scene, shown only after a real
// accepted claim: a ₹10 coin rises out of the kulhad onto a phone,
// both ride the glowing arrow trail together, and the coin settles
// into a glass bank.
// Then everything fades and a tiny card says the money is on its way.
// Tap anywhere (or the ×) to skip to that final card.

function BankIcon() {
  return (
    <svg className="transfer-bank-svg" viewBox="0 0 120 96" aria-hidden="true">
      <path d="M60 6 L112 34 L8 34 Z" fill="url(#bankRoof)" />
      <circle cx="60" cy="24" r="6" fill="#ffe9ad" stroke="#a87324" strokeWidth="2" />
      <rect x="14" y="40" width="92" height="6" rx="3" fill="#e8a33d" />
      {[24, 46, 68, 90].map((x) => (
        <rect key={x} x={x} y="50" width="9" height="30" rx="4" fill="rgba(255,244,214,.96)" stroke="rgba(169,115,36,.5)" />
      ))}
      <rect x="10" y="82" width="100" height="7" rx="3.5" fill="url(#bankRoof)" />
      <defs>
        <linearGradient id="bankRoof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7c05c" />
          <stop offset="1" stopColor="#c97b12" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg className="transfer-phone-svg" viewBox="0 0 48 84" aria-hidden="true">
      <rect x="3" y="3" width="42" height="78" rx="10" fill="#e8a33d" stroke="rgba(146,96,32,.55)" strokeWidth="2" />
      <rect x="8" y="12" width="32" height="52" rx="5" fill="url(#phoneScreen)" />
      <circle cx="24" cy="73" r="3.4" fill="#c97b12" />
      <defs>
        <linearGradient id="phoneScreen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3d6" />
          <stop offset="1" stopColor="#f7c05c" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function KulhadArt() {
  return (
    <svg className="transfer-kulhad-svg" viewBox="0 0 120 96" aria-hidden="true">
      <ellipse cx="60" cy="88" rx="42" ry="6" fill="rgba(90,50,15,.25)" />
      <path d="M22 30 C24 58 34 80 44 86 L76 86 C86 80 96 58 98 30 Z" fill="url(#transferKulhad)" />
      <path d="M26 48 C40 54 80 54 94 48" stroke="rgba(90,42,16,.45)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M31 64 C44 69 76 69 89 64" stroke="rgba(90,42,16,.4)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="60" cy="30" rx="38" ry="9" fill="#a34f24" />
      <ellipse cx="60" cy="29" rx="31" ry="7" fill="#d18a2e" />
      <ellipse cx="48" cy="27.5" rx="10" ry="2.4" fill="rgba(255,244,214,.85)" />
      <defs>
        <linearGradient id="transferKulhad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c4622d" />
          <stop offset=".55" stopColor="#d97c42" />
          <stop offset="1" stopColor="#8a4520" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export default function TransferAnimation({ phase, onSkip, onDone, freezeAt = null }) {
  if (phase === 'done') {
    return (
      <div className="claim-overlay transfer-overlay" role="dialog" aria-modal="true" aria-label="Chai money on its way">
        <div className="transfer-final">
          <span className="claim-sparks" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
          <p className="transfer-final-line">₹{CLAIM_AMOUNT_INR} in 1 hour ☕</p>
          <button type="button" onClick={onDone} className="claim-submit">Done</button>
        </div>
      </div>
    );
  }

  const freezeStyle = freezeAt === null
    ? undefined
    : { '--transfer-freeze': `-${freezeAt}s` };

  return (
    <div
      className={`claim-overlay transfer-overlay${freezeAt === null ? '' : ' transfer-frozen'}`}
      role="dialog" aria-modal="true" aria-label="Sending your chai money"
      onClick={onSkip}
      style={freezeStyle}
    >
      <button
        type="button" aria-label="Skip" className="claim-cut transfer-skip"
        onClick={(e) => { e.stopPropagation(); onSkip(); }}
      >×</button>

      <div className="transfer-stage" aria-hidden="true">
        <span className="transfer-glow" />
        <span className="transfer-rays" />
        <span className="claim-sparks transfer-sparks"><i /><i /><i /><i /><i /><i /><i /><i /></span>

        <div className="transfer-bank">
          <span className="transfer-ring" />
          <span className="transfer-ring transfer-ring-2" />
          <BankIcon />
        </div>

        <svg className="transfer-arrow" viewBox="0 0 300 430" preserveAspectRatio="none">
          <defs>
            <linearGradient id="arrowGlow" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#f0a832" />
              <stop offset=".6" stopColor="#f7c05c" />
              <stop offset="1" stopColor="#5fae6e" />
            </linearGradient>
          </defs>
          <path
            className="transfer-arrow-path"
            d="M150 408 C 96 330, 208 286, 168 208 C 140 152, 150 104, 150 62"
            fill="none" stroke="url(#arrowGlow)" strokeWidth="5"
            strokeLinecap="round" strokeDasharray="2 14"
          />
          <path
            className="transfer-arrow-head"
            d="M150 34 L132 66 L168 66 Z" fill="#5fae6e"
          />
        </svg>

        <div className="transfer-phone">
          <PhoneIcon />
          <span className="transfer-tick">✓</span>
        </div>

        <div className="transfer-coin">
          <span>₹{CLAIM_AMOUNT_INR}</span>
          <i className="transfer-coin-shine" />
        </div>

        <div className="transfer-kulhad">
          <span className="claim-steam transfer-steam"><i /><i /><i /></span>
          <KulhadArt />
        </div>
      </div>
      <p className="sr-only" role="status">₹{CLAIM_AMOUNT_INR} is on its way to your UPI.</p>
    </div>
  );
}
