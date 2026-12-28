// 10-second transparent pour scene on +1 Chai: a brass kettle comes in,
// pours chai into a clay kulhad under tapri lights, then leaves; the
// kulhad bobs toward the viewer and out of frame. Touch is blocked while
// it plays (overlay captures all pointer events), as in the original.
export default function PourAnimation({ pourKey }) {
  if (!pourKey) return null;
  return (
    <div className="pour-overlay" key={pourKey} role="presentation" aria-hidden="true">
      <div className="pour-lights">
        {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 0.22}s` }} />)}
      </div>
      <svg className="pour-scene" viewBox="0 0 400 520">
        <defs>
          <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6d488" />
            <stop offset=".35" stopColor="#c99327" />
            <stop offset=".62" stopColor="#8a5a12" />
            <stop offset="1" stopColor="#e8b64c" />
          </linearGradient>
          <linearGradient id="clay" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d97c42" />
            <stop offset=".55" stopColor="#b95524" />
            <stop offset="1" stopColor="#7c3c1a" />
          </linearGradient>
          <linearGradient id="chaiStream" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e8a33d" />
            <stop offset="1" stopColor="#9c5a14" />
          </linearGradient>
          <radialGradient id="pourGlow" cx=".5" cy=".45" r=".55">
            <stop offset="0" stopColor="rgba(240,168,50,.5)" />
            <stop offset="1" stopColor="rgba(240,168,50,0)" />
          </radialGradient>
        </defs>

        <ellipse cx="200" cy="270" rx="190" ry="230" fill="url(#pourGlow)" className="pour-glow" />

        {/* Chai stream from spout to kulhad */}
        <path className="pour-stream" d="M238 168 C252 230 238 300 212 356" fill="none"
          stroke="url(#chaiStream)" strokeWidth="7" strokeLinecap="round" />
        <path className="pour-stream pour-stream-thin" d="M238 168 C252 230 238 300 212 356" fill="none"
          stroke="#f7c05c" strokeWidth="2.5" strokeLinecap="round" />

        {/* Brass kettle, tilted to pour */}
        <g className="pour-kettle">
          <path d="M96 92 C70 60 128 34 162 58" fill="none" stroke="#6e4a10" strokeWidth="9" strokeLinecap="round" />
          <ellipse cx="140" cy="150" rx="76" ry="66" fill="url(#brass)" stroke="rgba(90,58,10,.65)" strokeWidth="2" />
          <ellipse cx="112" cy="122" rx="26" ry="38" fill="rgba(255,244,205,.55)" transform="rotate(-18 112 122)" />
          <path d="M196 118 L244 158 L232 176 L188 150 Z" fill="url(#brass)" stroke="rgba(90,58,10,.65)" strokeWidth="2" />
          <ellipse cx="140" cy="88" rx="34" ry="10" fill="#a8741c" />
          <circle cx="140" cy="76" r="11" fill="#5e3d0c" />
          <path d="M78 176 C110 196 172 196 204 172" fill="none" stroke="rgba(90,58,10,.45)" strokeWidth="3" />
          <path d="M84 196 C114 212 168 212 198 192" fill="none" stroke="rgba(90,58,10,.35)" strokeWidth="3" />
        </g>

        {/* Clay kulhad filling up */}
        <g className="pour-kulhad">
          <ellipse cx="200" cy="452" rx="92" ry="14" fill="rgba(0,0,0,.28)" />
          <path d="M126 356 C130 412 150 444 172 452 L228 452 C250 444 270 412 274 356 Z"
            fill="url(#clay)" stroke="rgba(80,38,14,.6)" strokeWidth="2" />
          <path d="M134 392 C168 404 232 404 266 392" fill="none" stroke="rgba(90,42,16,.45)" strokeWidth="3" />
          <path d="M142 420 C172 430 228 430 258 420" fill="none" stroke="rgba(90,42,16,.4)" strokeWidth="3" />
          <ellipse cx="160" cy="402" rx="10" ry="30" fill="rgba(255,226,190,.4)" transform="rotate(8 160 402)" />
          <ellipse cx="200" cy="356" rx="74" ry="15" fill="#a34f24" />
          <ellipse className="pour-fill" cx="200" cy="356" rx="64" ry="12" fill="#c47a24" />
          <ellipse className="pour-froth" cx="186" cy="352" rx="22" ry="4.5" fill="rgba(255,244,214,.85)" />
        </g>

        {/* Splash + steam */}
        <g className="pour-splash" fill="#e8a33d">
          <circle cx="186" cy="348" r="4" /><circle cx="212" cy="344" r="3" /><circle cx="200" cy="340" r="2.6" />
        </g>
        <g className="pour-steam" fill="none" stroke="rgba(255,255,255,.9)" strokeWidth="6" strokeLinecap="round">
          <path d="M172 330 C160 300 184 282 172 250" />
          <path d="M202 326 C192 292 216 274 204 240" />
          <path d="M230 330 C220 302 242 284 232 254" />
        </g>
      </svg>
      <p className="pour-plus">+1 ☕</p>
    </div>
  );
}
