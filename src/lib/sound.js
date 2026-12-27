// Tiny WebAudio sound effects, synthesized in code. No audio files.
// Everything is created lazily after a user gesture, so browsers never
// block it and the page stays silent until the first tap.

let ctx = null;

function audioContext() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone({ freq, endFreq, type = 'sine', start = 0, duration = 0.15, gain = 0.08 }) {
  const ac = audioContext();
  if (!ac) return;
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

/** Ceramic kulhad clink: two bright partials, very short. */
export function playClink(muted) {
  if (muted) return;
  tone({ freq: 2093, duration: 0.18, gain: 0.05 });
  tone({ freq: 3136, duration: 0.12, gain: 0.03, start: 0.01 });
}

/** Coin drop in the till: quick metallic ping pair. */
export function playCoin(muted) {
  if (muted) return;
  tone({ freq: 1568, type: 'triangle', duration: 0.09, gain: 0.06 });
  tone({ freq: 2093, type: 'triangle', duration: 0.22, gain: 0.06, start: 0.07 });
}

/** Soft kettle whistle that rises and fades, kept gentle. */
export function playWhistle(muted) {
  if (muted) return;
  tone({ freq: 1400, endFreq: 2100, duration: 0.45, gain: 0.025 });
  tone({ freq: 2100, endFreq: 1900, duration: 0.3, gain: 0.02, start: 0.42 });
}

/** Full "+1 chai" moment: clink, coin, then a happy whistle. */
export function playChaiAdded(muted) {
  if (muted) return;
  playClink(false);
  playCoin(false);
  playWhistle(false);
}
