// Sound for ChaiLover: synthesized WebAudio effects (clink, coin, whistle,
// the pour), gentle synthesized ambience scenes, and Pawan's two songs —
// "Meri Chai Ki Tapri Pe" looped as background music and "Baad mein chai
// thandi ho jati hai" over the ten-second kulhad pour. Song files are
// lazy-loaded data URIs, and everything starts after a user gesture, so
// the page stays silent until the user asks for sound.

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

/**
 * Tap-game kulhad tap: a soft clay thock whose pitch climbs a little as
 * the combo grows, so fast tapping sounds like it is going somewhere.
 */
export function playTap(muted, combo = 0) {
  if (muted) return;
  const step = Math.min(24, Math.max(0, combo));
  const freq = 620 * Math.pow(2, step / 24);
  tone({ freq, endFreq: freq * 0.72, type: 'triangle', duration: 0.09, gain: 0.055 });
  tone({ freq: freq * 2.4, duration: 0.05, gain: 0.018, start: 0.005 });
}

/** Badge / milestone celebration: a gentle rising arpeggio with a clink. */
export function playCelebrate(muted) {
  if (muted) return;
  [784, 988, 1175, 1568].forEach((freq, i) => {
    tone({ freq, type: 'triangle', duration: 0.32, gain: 0.05, start: i * 0.09 });
  });
  tone({ freq: 2093, duration: 0.25, gain: 0.035, start: 0.38 });
}

/** Full "+1 chai" moment: clink, coin, then a happy whistle. */
export function playChaiAdded(muted) {
  if (muted) return;
  playClink(false);
  playCoin(false);
  playWhistle(false);
}

/**
 * Sound for the ten-second kulhad pour animation, in sync with the picture:
 * a soft clink and kettle whistle as it appears, the stream pouring (the
 * pitch rises as the kulhad fills, like a bottle being filled), gentle
 * bubbles, a happy clink when the full kulhad stands alone, and a soft
 * whoosh as it drifts down out of the screen. All synthesized, kept gentle.
 */
export function playChaiPour(muted) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  const t0 = ac.currentTime;
  // Soft layer under the pour song, never over it.
  const master = ac.createGain();
  master.gain.value = 0.5;
  master.connect(ac.destination);

  // Kettle and kulhad arrive.
  tone({ freq: 2093, duration: 0.18, gain: 0.045, start: 0.05, destination: master});
  tone({ freq: 1400, endFreq: 2050, duration: 0.7, gain: 0.02, start: 0.45, destination: master});
  tone({ freq: 2050, endFreq: 1850, duration: 0.4, gain: 0.016, start: 1.1, destination: master});

  // The pour itself: filtered noise whose band rises as the kulhad fills.
  const pourSource = ac.createBufferSource();
  pourSource.buffer = noiseBuffer(ac, 2);
  pourSource.loop = true;
  const pourFilter = ac.createBiquadFilter();
  pourFilter.type = 'bandpass';
  pourFilter.Q.value = 1.1;
  pourFilter.frequency.setValueAtTime(520, t0 + 1.4);
  pourFilter.frequency.exponentialRampToValueAtTime(1650, t0 + 6.1);
  const pourGain = ac.createGain();
  pourGain.gain.setValueAtTime(0, t0 + 1.35);
  pourGain.gain.linearRampToValueAtTime(0.11, t0 + 1.8);
  pourGain.gain.setValueAtTime(0.11, t0 + 5.7);
  pourGain.gain.linearRampToValueAtTime(0, t0 + 6.5);
  pourSource.connect(pourFilter).connect(pourGain).connect(master);
  pourSource.start(t0 + 1.35);
  pourSource.stop(t0 + 6.6);

  // A low, warm body under the stream so it sounds like liquid, not static.
  const bodySource = ac.createBufferSource();
  bodySource.buffer = noiseBuffer(ac, 2, true);
  bodySource.loop = true;
  const bodyFilter = ac.createBiquadFilter();
  bodyFilter.type = 'lowpass';
  bodyFilter.frequency.value = 420;
  const bodyGain = ac.createGain();
  bodyGain.gain.setValueAtTime(0, t0 + 1.4);
  bodyGain.gain.linearRampToValueAtTime(0.05, t0 + 2);
  bodyGain.gain.linearRampToValueAtTime(0, t0 + 6.45);
  bodySource.connect(bodyFilter).connect(bodyGain).connect(master);
  bodySource.start(t0 + 1.4);
  bodySource.stop(t0 + 6.55);

  // Bubbles rising in the kulhad while it fills.
  for (let i = 0; i < 12; i += 1) {
    tone({
      freq: 320 + i * 46,
      endFreq: 520 + i * 60,
      duration: 0.09,
      gain: 0.014,
      start: 2 + i * 0.34, destination: master});
  }

  // Full kulhad alone on screen: clink and a soft coin of satisfaction.
  tone({ freq: 2093, duration: 0.22, gain: 0.05, start: 7.05, destination: master});
  tone({ freq: 3136, duration: 0.16, gain: 0.03, start: 7.12, destination: master});
  tone({ freq: 1568, type: 'triangle', duration: 0.1, gain: 0.04, start: 7.3, destination: master});
  tone({ freq: 2093, type: 'triangle', duration: 0.26, gain: 0.04, start: 7.42, destination: master});

  // Whoosh as the kulhad drifts down and out towards the viewer.
  const whooshSource = ac.createBufferSource();
  whooshSource.buffer = noiseBuffer(ac, 2);
  whooshSource.loop = true;
  const whooshFilter = ac.createBiquadFilter();
  whooshFilter.type = 'lowpass';
  whooshFilter.frequency.setValueAtTime(950, t0 + 8.2);
  whooshFilter.frequency.exponentialRampToValueAtTime(260, t0 + 9.9);
  const whooshGain = ac.createGain();
  whooshGain.gain.setValueAtTime(0, t0 + 8.2);
  whooshGain.gain.linearRampToValueAtTime(0.045, t0 + 8.9);
  whooshGain.gain.linearRampToValueAtTime(0, t0 + 10);
  whooshSource.connect(whooshFilter).connect(whooshGain).connect(master);
  whooshSource.start(t0 + 8.2);
  whooshSource.stop(t0 + 10.05);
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

function songVolume(volume) {
  const v = Math.min(100, Math.max(0, Number(volume) || 0)) / 100;
  return Math.pow(v, 1.5) * 0.9; // a song can sit a little prouder
}

export const TAPRI_SONG_ID = 'meri-chai-ki-tapri';

/**
 * Start background music: Pawan's tapri song on loop, or one synthesized
 * ambience scene. 'silent' (or an unknown id) stops everything.
 * Returns true when music is playing (the song chunk loads in a blink).
 */
export function startMusic(id, volume = 50) {
  stopMusic();
  if (!id || id === 'silent') return false;

  if (id === TAPRI_SONG_ID) {
    const session = {
      id, audio: null, volume, ducked: false, cancelled: false, fadeTimer: 0,
    };
    music = session;
    import('./bgmAudio.js')
      .then(({ BGM_SRC }) => {
        if (session.cancelled || music !== session) return;
        const audio = new Audio(BGM_SRC);
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = 0;
        session.audio = audio;
        audio.play().catch(() => {});
        // Fade in so the song never jumps on the listener.
        const target = () => songVolume(session.volume) * (session.ducked ? 0.22 : 1);
        session.fadeTimer = window.setInterval(() => {
          const goal = target();
          const step = 0.02;
          audio.volume = Math.abs(goal - audio.volume) <= step
            ? goal
            : audio.volume + Math.sign(goal - audio.volume) * step;
          if (audio.volume === goal) {
            window.clearInterval(session.fadeTimer);
            session.fadeTimer = 0;
          }
        }, 50);
      })
      .catch(() => {});
    return true;
  }

  if (!SCENES[id]) return false;
  const ac = audioContext();
  if (!ac) return false;
  const master = ac.createGain();
  master.gain.setValueAtTime(0, ac.currentTime);
  master.gain.linearRampToValueAtTime(volumeToGain(volume), ac.currentTime + 0.8);
  master.connect(ac.destination);
  const session = { id, master, nodes: [], timers: [], volume, ducked: false };
  music = session;
  SCENES[id](ac, session);
  return true;
}

export function setMusicVolume(volume) {
  if (!music) return;
  music.volume = volume;
  if (music.audio) {
    music.audio.volume = songVolume(volume) * (music.ducked ? 0.22 : 1);
  } else if (music.master && ctx) {
    music.master.gain.cancelScheduledValues(ctx.currentTime);
    music.master.gain.linearRampToValueAtTime(
      volumeToGain(volume) * (music.ducked ? 0.22 : 1),
      ctx.currentTime + 0.15,
    );
  }
}

/** Dip the background music while the pour song plays, then bring it back. */
export function duckMusic(ducked) {
  if (!music) return;
  music.ducked = ducked;
  setMusicVolume(music.volume ?? 50);
}

export function stopMusic() {
  if (!music) return;
  const session = music;
  music = null;
  session.cancelled = true;
  if (session.fadeTimer) window.clearInterval(session.fadeTimer);
  if (session.audio) {
    const audio = session.audio;
    const fade = window.setInterval(() => {
      audio.volume = Math.max(0, audio.volume - 0.04);
      if (audio.volume <= 0) {
        window.clearInterval(fade);
        audio.pause();
        audio.removeAttribute('src');
      }
    }, 40);
    return;
  }
  (session.timers || []).forEach((id) => window.clearInterval(id));
  if (ctx && session.master) {
    const now = ctx.currentTime;
    session.master.gain.cancelScheduledValues(now);
    session.master.gain.setValueAtTime(session.master.gain.value, now);
    session.master.gain.linearRampToValueAtTime(0, now + 0.35);
    window.setTimeout(() => {
      (session.nodes || []).forEach((node) => {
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

// ---------------------------------------------------------------------------
// The pour song: "Baad mein chai thandi ho jati hai" over the animation.
// The clip is about 11 seconds and the animation is exactly 10, so it is
// time-fitted: playbackRate = duration / 10 (about 1.1x) with pitch
// preserved — the whole line finishes exactly with the kulhad, nothing is
// cut, and the voice does not turn chipmunk. A short fade in and out keeps
// the edges soft, and the background music ducks underneath it.
// ---------------------------------------------------------------------------

let pourSongPromise = null;

export function loadPourSong() {
  if (!pourSongPromise) {
    pourSongPromise = import('./pourSongAudio.js')
      .then(({ POUR_SONG_SRC }) => POUR_SONG_SRC)
      .catch(() => null);
  }
  return pourSongPromise;
}

export function playPourSong(src, muted, seconds = 10) {
  if (muted || !src || typeof window === 'undefined') return () => {};
  const audio = new Audio(src);
  audio.preload = 'auto';
  audio.volume = 0;
  // Pitch stays natural while the 11-second clip fits the 10-second scene.
  audio.preservesPitch = true;
  audio.webkitPreservesPitch = true;
  const fitRate = () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.playbackRate = audio.duration / seconds;
    }
  };
  audio.addEventListener('loadedmetadata', fitRate);
  fitRate();

  duckMusic(true);
  const started = performance.now();
  const fadeTimer = window.setInterval(() => {
    const elapsed = (performance.now() - started) / 1000;
    const fadeIn = Math.min(1, elapsed / 0.18);
    const fadeOut = Math.min(1, Math.max(0, (seconds - elapsed) / 0.7));
    audio.volume = 0.95 * Math.min(fadeIn, fadeOut);
    if (elapsed >= seconds) window.clearInterval(fadeTimer);
  }, 40);
  audio.play().catch(() => {});

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(fadeTimer);
    audio.pause();
    audio.removeAttribute('src');
    duckMusic(false);
  };
}
