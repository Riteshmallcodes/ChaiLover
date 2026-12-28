// WebAudio sound, synthesized in code. No audio files, nothing copyrighted.
// Short effects (clink, coin, whistle) plus five background ambience
// options the user can pick from. Everything is created lazily after a
// user gesture, so the page stays silent until the user asks for sound.

let ctx = null;

function audioContext() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone({ freq, endFreq, type = 'sine', start = 0, duration = 0.15, gain = 0.08, destination }) {
  const ac = audioContext();
  if (!ac) return null;
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(amp).connect(destination || ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
  return osc;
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

/**
 * 10-second pour scene sound: original synthesized chai dhun (no copyrighted
 * song) timed to the animation, pour noise while chai flows, clink at end.
 * Background music ducks low underneath and comes back after.
 */
export function playPourScene(muted) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  if (music && ctx) {
    const target = music.master.gain.value;
    music.master.gain.cancelScheduledValues(ac.currentTime);
    music.master.gain.linearRampToValueAtTime(target * 0.25, ac.currentTime + 0.6);
    music.master.gain.setValueAtTime(target * 0.25, ac.currentTime + 9.2);
    music.master.gain.linearRampToValueAtTime(target, ac.currentTime + 10.2);
  }
  // Pour noise 2.4s -> 7s, band-passed like liquid into clay.
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, 2);
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(700, ac.currentTime + 2.4);
  filter.frequency.linearRampToValueAtTime(1250, ac.currentTime + 6.8);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(0, ac.currentTime + 2.4);
  amp.gain.linearRampToValueAtTime(0.05, ac.currentTime + 3);
  amp.gain.setValueAtTime(0.05, ac.currentTime + 6.6);
  amp.gain.linearRampToValueAtTime(0, ac.currentTime + 7.2);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(ac.currentTime + 2.4);
  src.stop(ac.currentTime + 7.4);
  // Cheerful original dhun, one phrase across the 10 seconds.
  const notes = [392, 440, 523.25, 587.33, 523.25, 440, 392, 440, 493.88, 587.33, 659.25, 587.33, 523.25, 440];
  notes.forEach((freq, i) => {
    tone({ freq, type: 'triangle', start: 0.4 + i * 0.62, duration: 0.58, gain: 0.045 });
    tone({ freq: freq / 2, type: 'sine', start: 0.4 + i * 0.62, duration: 0.58, gain: 0.02 });
  });
  playClink(false);
  tone({ freq: 2093, duration: 0.3, gain: 0.04, start: 8.6 });
}

// ---------------------------------------------------------------------------
// Background ambience. Four gentle synthesized scenes plus silence.
// A master gain keeps everything quiet; volume is user controlled.
// ---------------------------------------------------------------------------

let music = null; // { id, master, nodes: [], timers: [] }

function noiseBuffer(ac, seconds = 2, brown = false) {
  const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    } else {
      data[i] = white;
    }
  }
  return buffer;
}

function loopedNoise(ac, destination, { brown = false, filterType = 'lowpass', freq = 900, gain = 0.4 }) {
  const source = ac.createBufferSource();
  source.buffer = noiseBuffer(ac, 2, brown);
  source.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(destination);
  source.start();
  return [source];
}

function drone(ac, destination, freq, gain, type = 'sine') {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  osc.connect(amp).connect(destination);
  osc.start();
  return osc;
}

/** Schedule fn now and then every intervalMs (with optional jitter). */
function every(session, intervalMs, jitterMs, fn) {
  fn();
  const id = window.setInterval(() => {
    if (jitterMs && Math.random() < 0.35) return; // breathing room
    fn();
  }, intervalMs);
  session.timers.push(id);
}

const SCENES = {
  'rainy-tapri'(ac, session) {
    session.nodes.push(
      ...loopedNoise(ac, session.master, { freq: 1100, gain: 0.34 }),
      ...loopedNoise(ac, session.master, { brown: true, freq: 420, gain: 0.5 }),
    );
    // Occasional droplet plink on the tin roof.
    every(session, 2600, 1, () => {
      tone({
        freq: 1400 + Math.random() * 900,
        endFreq: 900,
        duration: 0.14,
        gain: 0.018,
        destination: session.master,
      });
    });
  },
  'morning-raga'(ac, session) {
    // Tanpura-like drone: Sa, Pa, Sa.
    session.nodes.push(
      drone(ac, session.master, 146.83, 0.055, 'triangle'),
      drone(ac, session.master, 220, 0.03, 'sine'),
      drone(ac, session.master, 293.66, 0.022, 'sine'),
    );
    // Slow plucked notes from a calm pentatonic set.
    const notes = [293.66, 329.63, 369.99, 440, 493.88, 587.33];
    let step = 0;
    every(session, 2400, 1, () => {
      step = Math.max(0, Math.min(notes.length - 1, step + (Math.random() < 0.5 ? -1 : 1)));
      tone({
        freq: notes[step],
        type: 'triangle',
        duration: 1.9,
        gain: 0.05,
        destination: session.master,
      });
    });
  },
  'lofi-evening'(ac, session) {
    // Vinyl crackle, kept very low.
    session.nodes.push(
      ...loopedNoise(ac, session.master, { filterType: 'highpass', freq: 3200, gain: 0.012 }),
    );
    // Warm seventh chords, one every few seconds.
    const chords = [
      [220, 261.63, 329.63, 392], // Am7
      [174.61, 220, 261.63, 329.63], // Fmaj7
      [261.63, 329.63, 392, 493.88], // Cmaj7
      [196, 246.94, 293.66, 329.63], // G6
    ];
    let index = 0;
    every(session, 3400, 0, () => {
      const chord = chords[index % chords.length];
      index += 1;
      chord.forEach((freq) => {
        tone({ freq, type: 'triangle', duration: 3.6, gain: 0.026, destination: session.master });
      });
    });
  },
  'street-sounds'(ac, session) {
    session.nodes.push(
      ...loopedNoise(ac, session.master, { brown: true, freq: 320, gain: 0.62 }),
      ...loopedNoise(ac, session.master, { freq: 2400, gain: 0.03 }),
    );
    // A distant cycle bell now and then.
    every(session, 9000, 1, () => {
      tone({ freq: 2093, duration: 0.5, gain: 0.02, destination: session.master });
      tone({ freq: 2093, duration: 0.5, gain: 0.016, start: 0.22, destination: session.master });
    });
  },
};

function volumeToGain(volume) {
  const v = Math.min(100, Math.max(0, Number(volume) || 0)) / 100;
  return v * v * 0.55; // gentle curve, ambience should never shout
}

/**
 * Start one ambience scene. 'silent' (or an unknown id) stops everything.
 * Returns true when sound is actually playing.
 */
export function startMusic(id, volume = 50) {
  stopMusic();
  if (!id || id === 'silent' || !SCENES[id]) return false;
  const ac = audioContext();
  if (!ac) return false;
  const master = ac.createGain();
  master.gain.setValueAtTime(0, ac.currentTime);
  master.gain.linearRampToValueAtTime(volumeToGain(volume), ac.currentTime + 0.8);
  master.connect(ac.destination);
  const session = { id, master, nodes: [], timers: [] };
  music = session;
  SCENES[id](ac, session);
  return true;
}

export function setMusicVolume(volume) {
  if (!music || !ctx) return;
  music.master.gain.cancelScheduledValues(ctx.currentTime);
  music.master.gain.linearRampToValueAtTime(volumeToGain(volume), ctx.currentTime + 0.15);
}

export function stopMusic() {
  if (!music) return;
  const session = music;
  music = null;
  session.timers.forEach((id) => window.clearInterval(id));
  if (ctx) {
    const now = ctx.currentTime;
    session.master.gain.cancelScheduledValues(now);
    session.master.gain.setValueAtTime(session.master.gain.value, now);
    session.master.gain.linearRampToValueAtTime(0, now + 0.35);
    window.setTimeout(() => {
      session.nodes.forEach((node) => {
        try { node.stop(); } catch { /* already stopped */ }
        try { node.disconnect(); } catch { /* already gone */ }
      });
      try { session.master.disconnect(); } catch { /* already gone */ }
    }, 450);
  }
}

export function currentMusic() {
  return music ? music.id : 'silent';
}
