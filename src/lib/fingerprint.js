// Small own device fingerprint for the free-chai claim.
// Signals are chosen to survive browser change, incognito and clear-data
// on the SAME device: canvas rendering, WebGL renderer, screen, timezone,
// language, platform, CPU/memory class, touch support and font metrics.
// The full user-agent string is deliberately NOT used (it changes between
// browsers). Only a hash ever leaves the device; raw signals never do.

// cyrb53-style double hash -> 32 hex chars. Pure and synchronous so the
// same signals always produce the same fingerprint (unit-testable).
export function hashSignals(signals) {
  const text = Object.keys(signals)
    .sort()
    .map((k) => `${k}=${signals[k] ?? ''}`)
    .join('|');
  const mix = (seed) => {
    let h1 = 0xdeadbeef ^ seed;
    let h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  };
  return mix(0x9e3779b9) + mix(0x85ebca6b);
}

function canvasSignal(doc) {
  try {
    const canvas = doc.createElement('canvas');
    canvas.width = 220;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.textBaseline = 'top';
    ctx.font = '16px Arial';
    ctx.fillStyle = '#c97b12';
    ctx.fillRect(4, 4, 60, 24);
    ctx.fillStyle = '#221a12';
    ctx.fillText('Chai ☕ 12345', 8, 10);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgba(63,138,79,0.7)';
    ctx.beginPath();
    ctx.arc(150, 30, 18, 0, Math.PI * 2);
    ctx.fill();
    return canvas.toDataURL();
  } catch {
    return '';
  }
}

function webglSignal(doc) {
  try {
    const canvas = doc.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return `${vendor}~${renderer}~${gl.getParameter(gl.MAX_TEXTURE_SIZE)}`;
  } catch {
    return '';
  }
}

function fontSignal(doc) {
  // Measure a few common fonts against a monospace baseline.
  try {
    const canvas = doc.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const probe = 'mmmmmmmmmmlli';
    const widths = ['monospace', 'Arial', 'Georgia', 'Verdana', 'Times New Roman', 'Courier New', 'Roboto'].map(
      (font) => {
        ctx.font = `20px ${font}`;
        return Math.round(ctx.measureText(probe).width * 100);
      },
    );
    return widths.join(',');
  } catch {
    return '';
  }
}

export function collectSignals(win = globalThis.window, nav = globalThis.navigator) {
  const doc = win?.document;
  const screen = win?.screen ?? {};
  let timezone = '';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    timezone = '';
  }
  return {
    canvas: doc ? hashSignals({ c: canvasSignal(doc) }) : '',
    webgl: doc ? webglSignal(doc) : '',
    fonts: doc ? fontSignal(doc) : '',
    screen: `${screen.width ?? ''}x${screen.height ?? ''}x${screen.colorDepth ?? ''}`,
    timezone,
    language: nav?.language ?? '',
    platform: nav?.platform ?? '',
    cores: nav?.hardwareConcurrency ?? '',
    memory: nav?.deviceMemory ?? '',
    touch: nav?.maxTouchPoints ?? '',
  };
}

export async function deviceFingerprint() {
  const signals = collectSignals();
  const base = hashSignals(signals);
  // Stretch with SHA-256 when available so the stored value is a proper
  // one-way hash of the signal hash, never anything reversible.
  try {
    if (globalThis.crypto?.subtle) {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(base));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    /* fall through to base hash */
  }
  return base;
}
