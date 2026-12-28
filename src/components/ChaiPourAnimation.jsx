import { useEffect, useRef } from 'react';
import { KETTLE_SRC, KULHAD_SRC } from '../lib/pourAssets.js';
import { loadPourSong, playChaiPour, playPourSong } from '../lib/sound.js';

// Ten-second transparent celebration that plays every time a chai is counted.
// The kettle and the kulhad are photorealistic cutouts (see pourAssets.js),
// animated on a transparent canvas with a drawn chai stream, splash, steam
// and sparkles — real objects, polished motion, no cartoon shapes.
//
//   0.0–0.8s   brass kettle and an empty mitti ka kulhad fade in
//   0.8–1.6s   the kettle lifts and tilts towards the kulhad
//   1.4–6.2s   golden chai streams from the spout, the kulhad fills,
//              splash droplets and rising steam
//   6.2–7.2s   the stream thins to last drops, the kettle straightens
//              and leaves — only the full kulhad stays on screen
//   7.2–8.2s   the kulhad comes to the centre, steaming, with a soft glow
//   8.2–10s    bobbing up and down it drifts down and grows, as if it is
//              coming out of the screen towards you, then fades away
//
// The overlay swallows every touch while it plays, so nothing can skip or
// interrupt the process; after exactly ten seconds it removes itself and
// the page is normal again. Sound starts with the picture, in sync.

export const POUR_DURATION_MS = 10000;

// Anchor points inside the cutout images, as fractions of their size.
// The spout point is the measured mouth of the kettle cutout (its tip sits
// at x≈0.99, y≈0.41 of the 660×638 image) — the stream starts a touch
// inside that mouth so it always leaves the metal, never the air beside it.
const KETTLE_ANCHOR = { x: 0.42, y: 0.55 };
const KETTLE_SPOUT = { x: 0.972, y: 0.414 };
const KULHAD_MOUTH = { x: 0.5, y: 0.28, rx: 0.415, ry: 0.165 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const easeOut = (v) => 1 - (1 - v) ** 3;
const easeInOut = (v) => (v < 0.5 ? 2 * v * v : 1 - ((-2 * v + 2) ** 2) / 2);
const lerp = (a, b, v) => a + (b - a) * v;

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

// The chai stream: a tapered ribbon of liquid, thin where it leaves the
// spout mouth and a little wider where gravity has stretched it into the
// kulhad, with a gentle travelling wave. It is drawn as one filled shape
// (not a stroked line with beads on it), so it reads as pouring chai.
function drawStream(ctx, from, to, width, alpha, t) {
  if (width <= 0.2 || alpha <= 0) return;
  // The stream first travels out along the spout's direction, then bends
  // down into the mouth of the kulhad.
  const ctrl = {
    x: from.x + (to.x - from.x) * 0.58 + Math.sin(t * 7) * width * 0.22,
    y: from.y + (to.y - from.y) * 0.1,
  };
  const pointAt = (p) => {
    const q = 1 - p;
    return {
      x: q * q * from.x + 2 * q * p * ctrl.x + p * p * to.x,
      y: q * q * from.y + 2 * q * p * ctrl.y + p * p * to.y,
      dx: 2 * q * (ctrl.x - from.x) + 2 * p * (to.x - ctrl.x),
      dy: 2 * q * (ctrl.y - from.y) + 2 * p * (to.y - ctrl.y),
    };
  };
  // Half-width along the stream: pinched at the spout, fuller at the fall,
  // with a soft ripple running down it.
  const halfAt = (p) => (width * (0.3 + 0.34 * p)) * (1 + 0.07 * Math.sin(t * 16 - p * 14));
  const ribbon = (scale, xOff) => {
    const steps = 26;
    const left = [];
    const right = [];
    for (let i = 0; i <= steps; i += 1) {
      const p = i / steps;
      const pt = pointAt(p);
      const len = Math.hypot(pt.dx, pt.dy) || 1;
      const nx = -pt.dy / len;
      const ny = pt.dx / len;
      const half = halfAt(p) * scale;
      left.push([pt.x + xOff + nx * half, pt.y + ny * half]);
      right.push([pt.x + xOff - nx * half, pt.y - ny * half]);
    }
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    left.forEach(([x, y]) => ctx.lineTo(x, y));
    right.reverse().forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
  };

  ctx.save();
  // Soft shadow under the stream gives it depth against the page.
  ribbon(1.12, width * 0.32);
  ctx.fillStyle = `rgba(60,32,4,${0.16 * alpha})`;
  ctx.fill();
  // The body of the chai, deeper at the spout and brighter as it falls.
  const body = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
  body.addColorStop(0, `rgba(150,84,20,${0.97 * alpha})`);
  body.addColorStop(0.55, `rgba(196,120,34,${0.97 * alpha})`);
  body.addColorStop(1, `rgba(222,152,58,${0.97 * alpha})`);
  ribbon(1, 0);
  ctx.fillStyle = body;
  ctx.fill();
  // A slim highlight running down one side, like light on moving liquid.
  ribbon(0.34, -width * 0.16);
  ctx.fillStyle = `rgba(255,220,160,${0.55 * alpha})`;
  ctx.fill();
  // A small pool where the stream meets the spout mouth, so the two are
  // visibly joined with no gap of air between metal and chai.
  ellipse(ctx, from.x, from.y, width * 0.42, width * 0.3, `rgba(170,98,26,${0.97 * alpha})`);
  // Foam where it lands in the kulhad.
  ellipse(ctx, to.x, to.y, width * 1.15, width * 0.34, `rgba(255,238,200,${0.8 * alpha})`);
  ellipse(ctx, to.x, to.y, width * 0.62, width * 0.2, `rgba(232,170,84,${0.9 * alpha})`);
  ctx.restore();
}

// Warm tapri lighting over the transparent scene: a soft amber wash, slow
// light rays from above, and twinkling string-light bokeh around the edges.
// It stays translucent so the page behind still shows through.
const BOKEH = Array.from({ length: 34 }, (_, i) => ({
  x: ((i * 173) % 100) / 100,
  y: ((i * 89) % 62) / 100,
  r: 3 + ((i * 37) % 14),
  phase: (i % 9) / 9,
  warm: i % 4 !== 0,
}));

function drawLighting(ctx, w, h, cx, cy, s, strength, t) {
  if (strength <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Amber wash centred on the scene, breathing very gently.
  const pulse = 0.92 + 0.08 * Math.sin(t * 1.6);
  const wash = ctx.createRadialGradient(cx, cy - 60 * s, 40 * s, cx, cy, Math.max(w, h) * 0.62);
  wash.addColorStop(0, `rgba(255,176,66,${0.30 * strength * pulse})`);
  wash.addColorStop(0.45, `rgba(240,140,40,${0.13 * strength})`);
  wash.addColorStop(1, 'rgba(240,140,40,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  // Slow god-rays fanning down from above the kettle and kulhad.
  ctx.translate(cx, cy - 330 * s);
  for (let i = 0; i < 7; i += 1) {
    const angle = -0.72 + i * 0.24 + Math.sin(t * 0.35 + i) * 0.035;
    ctx.save();
    ctx.rotate(angle);
    const ray = ctx.createLinearGradient(0, 0, 0, 640 * s);
    ray.addColorStop(0, `rgba(255,205,120,${0.16 * strength})`);
    ray.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(-13 * s, 0);
    ctx.lineTo(13 * s, 0);
    ctx.lineTo(58 * s, 640 * s);
    ctx.lineTo(-58 * s, 640 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.setTransform(ctx.getTransform().a, 0, 0, ctx.getTransform().d, 0, 0);

  // String-light bokeh twinkling in the upper half.
  BOKEH.forEach((b) => {
    const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + b.phase * Math.PI * 2));
    const x = b.x * w;
    const y = 24 + b.y * h;
    const r = b.r * s * 1.6;
    const dot = ctx.createRadialGradient(x, y, 0, x, y, r);
    const color = b.warm ? '255,190,90' : '190,230,170';
    dot.addColorStop(0, `rgba(${color},${0.75 * strength * tw})`);
    dot.addColorStop(0.35, `rgba(${color},${0.28 * strength * tw})`);
    dot.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

function drawFlare(ctx, x, y, s, strength, t) {
  if (strength <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flicker = 0.85 + 0.15 * Math.sin(t * 9);
  const core = ctx.createRadialGradient(x, y, 0, x, y, 74 * s);
  core.addColorStop(0, `rgba(255,240,200,${0.85 * strength * flicker})`);
  core.addColorStop(0.25, `rgba(255,190,90,${0.4 * strength})`);
  core.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, 74 * s, 0, Math.PI * 2);
  ctx.fill();
  // Thin cross streaks, like light catching the chai surface.
  ctx.strokeStyle = `rgba(255,230,180,${0.55 * strength * flicker})`;
  ctx.lineWidth = 2 * s;
  ctx.lineCap = 'round';
  [[-92, 0, 92, 0], [0, -56, 0, 56]].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x + x1 * s, y + y1 * s);
    ctx.lineTo(x + x2 * s, y + y2 * s);
    ctx.stroke();
  });
  ctx.restore();
}

function drawSteam(ctx, x, y, s, strength, t) {
  if (strength <= 0.02) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    const off = (i - 1.5) * 36 * s;
    const sway = Math.sin(t * 1.7 + i * 1.9) * 17 * s;
    const rise = (t * 0.55 + i * 0.27) % 1;
    ctx.beginPath();
    ctx.moveTo(x + off, y);
    ctx.bezierCurveTo(
      x + off - 24 * s + sway, y - 56 * s,
      x + off + 28 * s - sway, y - 112 * s,
      x + off + sway * 1.6, y - (160 + rise * 50) * s,
    );
    ctx.strokeStyle = `rgba(255,255,255,${0.52 * strength * (1 - rise * 0.55)})`;
    ctx.lineWidth = (7.5 - i) * s + 2.4;
    ctx.stroke();
  }
  ctx.restore();
}

export default function ChaiPourAnimation({ muted, onDone }) {
  const canvasRef = useRef(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');

    // The page must not scroll or react while the process runs.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const splash = Array.from({ length: 44 }, (_, i) => ({
      angle: -Math.PI / 2 + Math.sin(i * 91.7) * 0.85,
      speed: 60 + ((i * 53) % 95),
      phase: (i % 11) / 11,
      r: 1.6 + ((i * 31) % 10) / 4,
    }));
    const sparkles = Array.from({ length: 30 }, (_, i) => ({
      angle: (i / 30) * Math.PI * 2,
      dist: 140 + ((i * 67) % 95),
      phase: (i % 9) / 9,
      r: 1.8 + ((i * 41) % 10) / 3.4,
    }));

    let raf = 0;
    let timer = 0;
    let finished = false;
    let cancelled = false;
    let stopSong = () => {};

    const finish = () => {
      if (!finished) {
        finished = true;
        stopSong();
        doneRef.current?.();
      }
    };

    const load = (src) => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

    Promise.all([load(KETTLE_SRC), load(KULHAD_SRC), loadPourSong()])
      .then(([kettleImg, kulhadImg, pourSongSrc]) => {
        if (cancelled) return;
        // Sound and picture start together, exactly in sync. The pour song
        // is time-fitted to the ten seconds (see playPourSong); the soft
        // kettle/pour effects sit underneath it.
        stopSong = playPourSong(pourSongSrc, muted, POUR_DURATION_MS / 1000);
        playChaiPour(muted);
        const start = performance.now();
        timer = window.setTimeout(finish, POUR_DURATION_MS);

        const frame = (now) => {
          const t = (now - start) / 1000;
          if (t >= POUR_DURATION_MS / 1000) {
            finish();
            return;
          }
          ctx.clearRect(0, 0, w, h);

          const s = Math.min(w / 660, h / 720, 1.12);
          const cx = w / 2;
          const cy = h * 0.52;

          const enter = easeOut(seg(t, 0, 0.8));
          const tilt = 0.55 * easeInOut(seg(t, 0.8, 1.6)) * (1 - easeInOut(seg(t, 6.2, 7.0)));
          const pour = seg(t, 1.4, 1.75) * (1 - seg(t, 5.9, 6.45));
          const fill = easeInOut(seg(t, 1.55, 6.15));
          const kettleLeave = easeInOut(seg(t, 6.35, 7.25));
          const centre = easeInOut(seg(t, 7.0, 8.1));
          const exit = seg(t, 8.2, 10);
          const exitEase = exit * exit;

          // Kulhad: right of centre while pouring, centre once alone, then
          // it bobs up and down and drifts down out of the screen, growing
          // as if it is coming towards the viewer.
          const bob = t > 7 ? Math.sin((t - 7) * 4.4) * 13 * s * (1 - exit * 0.35) : 0;
          const kulhadX = lerp(cx + 105 * s, cx, centre);
          const kulhadY = cy + 95 * s + (1 - enter) * 46 * s + bob + exitEase * h * 0.62;
          const kulhadW = 255 * s * lerp(1, 1.22, centre) * (1 + exitEase * 0.55);
          const kulhadH = kulhadW * (kulhadImg.height / kulhadImg.width);
          const kulhadAlpha = enter * (1 - seg(t, 9.35, 10));
          const mouthX = kulhadX + (KULHAD_MOUTH.x - 0.5) * kulhadW;
          const mouthY = kulhadY + (KULHAD_MOUTH.y - 0.5) * kulhadH;
          const mouthRx = KULHAD_MOUTH.rx * kulhadW;
          const mouthRy = KULHAD_MOUTH.ry * kulhadH;

          // Tapri lighting over the whole scene.
          drawLighting(ctx, w, h, cx, cy, s, enter * (1 - seg(t, 9.2, 10)), t);

          // Warm glow behind the full kulhad while it stands alone.
          const glow = seg(t, 6.4, 7.6) * (1 - exit) * kulhadAlpha;
          if (glow > 0.01) {
            const g = ctx.createRadialGradient(kulhadX, kulhadY, 30 * s, kulhadX, kulhadY, 215 * s);
            g.addColorStop(0, `rgba(240,168,50,${0.36 * glow})`);
            g.addColorStop(1, 'rgba(240,168,50,0)');
            ctx.fillStyle = g;
            ctx.fillRect(kulhadX - 220 * s, kulhadY - 220 * s, 440 * s, 440 * s);
          }

          // Soft ground shadow so the kulhad sits in the scene.
          ellipse(
            ctx, kulhadX, kulhadY + kulhadH * 0.52,
            kulhadW * 0.36, 13 * s,
            `rgba(40,20,5,${0.26 * kulhadAlpha * (1 - exit)})`,
          );

          // The real kulhad. While it fills, the chai surface is covered by
          // the dark empty inside and revealed in a growing ellipse from
          // where the stream lands, with a foam edge at the spreading front.
          ctx.save();
          ctx.globalAlpha = kulhadAlpha;
          ctx.drawImage(kulhadImg, kulhadX - kulhadW / 2, kulhadY - kulhadH / 2, kulhadW, kulhadH);
          if (fill < 1) {
            ellipse(ctx, mouthX, mouthY, mouthRx, mouthRy, '#2e1507');
            const inner = ctx.createRadialGradient(
              mouthX, mouthY - mouthRy * 0.4, 4, mouthX, mouthY, mouthRx,
            );
            inner.addColorStop(0, 'rgba(120,62,28,0.55)');
            inner.addColorStop(1, 'rgba(0,0,0,0)');
            ellipse(ctx, mouthX, mouthY, mouthRx, mouthRy, inner);
            if (fill > 0.01) {
              ctx.save();
              ctx.beginPath();
              ctx.ellipse(mouthX, mouthY, mouthRx * fill, mouthRy * fill, 0, 0, Math.PI * 2);
              ctx.clip();
              ctx.drawImage(kulhadImg, kulhadX - kulhadW / 2, kulhadY - kulhadH / 2, kulhadW, kulhadH);
              ctx.restore();
              ctx.beginPath();
              ctx.ellipse(mouthX, mouthY, mouthRx * fill, mouthRy * fill, 0, 0, Math.PI * 2);
              ctx.strokeStyle = `rgba(255,238,200,${0.75 * pour})`;
              ctx.lineWidth = 3.2 * s;
              ctx.stroke();
            }
          }
          ctx.restore();

          // The real brass kettle: left and above, tilting in, then leaving.
          const kettleX = cx - 175 * s - (1 - enter) * 70 * s - kettleLeave * 320 * s;
          const kettleY = cy - 105 * s - kettleLeave * 180 * s + Math.sin(t * 2.1) * 3 * s;
          const kettleW = 340 * s;
          const kettleH = kettleW * (kettleImg.height / kettleImg.width);
          const kettleAlpha = enter * (1 - kettleLeave);
          if (kettleAlpha > 0.01) {
            ctx.save();
            ctx.globalAlpha = kettleAlpha;
            ctx.translate(kettleX, kettleY);
            ctx.rotate(tilt);
            ctx.shadowColor = 'rgba(50,28,4,0.35)';
            ctx.shadowBlur = 24 * s;
            ctx.shadowOffsetY = 10 * s;
            ctx.drawImage(
              kettleImg,
              -KETTLE_ANCHOR.x * kettleW,
              -KETTLE_ANCHOR.y * kettleH,
              kettleW,
              kettleH,
            );
            ctx.restore();
          }

          // Stream from the tilted spout tip into the kulhad mouth.
          if (pour > 0.01) {
            const dx = (KETTLE_SPOUT.x - KETTLE_ANCHOR.x) * kettleW;
            const dy = (KETTLE_SPOUT.y - KETTLE_ANCHOR.y) * kettleH;
            const cos = Math.cos(tilt);
            const sin = Math.sin(tilt);
            const from = {
              x: kettleX + dx * cos - dy * sin,
              y: kettleY + dx * sin + dy * cos,
            };
            const to = { x: mouthX, y: mouthY };
            drawStream(ctx, from, to, 10.5 * s * pour, pour, t);

            // Splash where the stream lands.
            splash.forEach((p) => {
              const life = (t * 2.4 + p.phase) % 1;
              const x = to.x + Math.cos(p.angle) * p.speed * s * life;
              const y = to.y + Math.sin(p.angle) * p.speed * s * life + 135 * s * life * life;
              ellipse(
                ctx, x, y, p.r * s, p.r * s * 1.25,
                `rgba(232,165,75,${0.88 * pour * (1 - life)})`,
              );
            });
          }

          // Steam grows as the kulhad fills and stays with it on the way out.
          const steam = seg(t, 2.2, 6.2) * kulhadAlpha;
          drawSteam(ctx, mouthX, mouthY - 14 * s, s * (kulhadW / (255 * s)), steam, t);

          // Light catching the chai surface while it pours and when full.
          drawFlare(ctx, mouthX, mouthY, s, Math.max(pour * 0.75, glow * 0.9), t);

          // Golden sparkles around the full kulhad while it is alone.
          const sparkleAlpha = seg(t, 7.1, 7.7) * (1 - seg(t, 8.6, 9.4));
          if (sparkleAlpha > 0.01) {
            sparkles.forEach((p) => {
              const tw = 0.5 + 0.5 * Math.sin(t * 5 + p.phase * Math.PI * 2);
              const x = kulhadX + Math.cos(p.angle + t * 0.24) * p.dist * s * 1.15;
              const y = kulhadY - 20 * s + Math.sin(p.angle + t * 0.24) * p.dist * 0.8 * s;
              ellipse(ctx, x, y, p.r * tw * s, p.r * tw * s, `rgba(240,168,50,${0.85 * sparkleAlpha * tw})`);
            });
          }

          // The +1 rises from the kulhad once it stands alone.
          const plus = seg(t, 7.15, 8.6);
          if (plus > 0 && plus < 1) {
            ctx.save();
            ctx.globalAlpha = Math.sin(plus * Math.PI) * kulhadAlpha;
            ctx.font = `800 ${Math.round(56 * s)}px Fraunces, Georgia, serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#c97b12';
            ctx.shadowColor = 'rgba(240,168,50,0.7)';
            ctx.shadowBlur = 18 * s;
            ctx.fillText('+1', kulhadX, mouthY - (120 + plus * 56) * s);
            ctx.restore();
          }

          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      })
      .catch(() => {
        // If the cutouts somehow fail to load, never trap the page.
        finish();
      });

    return () => {
      cancelled = true;
      stopSong();
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener('resize', resize);
      document.body.style.overflow = prevOverflow;
    };
  }, [muted]);

  return (
    <div
      className="chai-pour-overlay"
      aria-hidden="true"
      onPointerDown={(e) => e.preventDefault()}
      onTouchMove={(e) => e.preventDefault()}
      onWheel={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <canvas ref={canvasRef} />
    </div>
  );
}
