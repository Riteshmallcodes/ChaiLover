import { useEffect, useRef } from 'react';

// Hand-drawn tapri (tea stall) scene on a 2D canvas: brass kettle on a blue
// gas flame, steaming kulhad, wooden counter, string lights, optional rain
// and evening mode. No image assets, everything is vector shapes + particles.

const W = 800;
const H = 520;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export default function TapriCanvas({ rain, evening, burstKey, reducedMotion }) {
  const canvasRef = useRef(null);
  const propsRef = useRef({ rain, evening, reducedMotion });
  propsRef.current = { rain, evening, reducedMotion };
  const burstRef = useRef({ key: burstKey, at: -10 });
  const stateRef = useRef(null);

  useEffect(() => {
    if (burstKey !== burstRef.current.key) {
      burstRef.current = { key: burstKey, at: performance.now() / 1000 };
      const s = stateRef.current;
      if (s) {
        for (let i = 0; i < 26; i += 1) {
          s.sparks.push({
            x: 560 + (Math.random() - 0.5) * 90,
            y: 300,
            vx: (Math.random() - 0.5) * 130,
            vy: -60 - Math.random() * 130,
            life: 0,
            ttl: 0.9 + Math.random() * 0.7,
            size: 2 + Math.random() * 3.5,
            hue: Math.random() < 0.7 ? '#f0a832' : '#5fae6e',
          });
        }
        for (let i = 0; i < 30; i += 1) {
          s.steam.push(makeSteam(560, 292, true));
        }
      }
    }
  }, [burstKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');

    const state = {
      steam: [],
      kettleSteam: [],
      sparks: [],
      drops: Array.from({ length: 110 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        speed: 520 + Math.random() * 380,
        len: 12 + Math.random() * 16,
      })),
      leaves: Array.from({ length: 9 }, (_, i) => ({
        x: 90 + i * 82 + Math.random() * 30,
        y: 120 + Math.random() * 190,
        phase: Math.random() * Math.PI * 2,
        size: 5 + Math.random() * 5,
      })),
      last: performance.now(),
    };
    stateRef.current = state;

    let raf = 0;
    let running = true;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.width * (H / W) * dpr));
    }
    resize();
    const observer = new ResizeObserver(() => {
      resize();
      if (propsRef.current.reducedMotion) draw(performance.now() / 1000, 0);
    });
    observer.observe(canvas);

    function draw(now, dt) {
      const { rain: isRain, evening: isEvening } = propsRef.current;
      const scale = canvas.width / W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, W, H);

      drawBackdrop(ctx, now, isEvening, isRain);
      drawStringLights(ctx, now, isEvening);
      drawSign(ctx, isEvening);
      drawCounter(ctx, isEvening);
      drawStoveAndKettle(ctx, now, dt, state, isEvening);
      drawKulhad(ctx, now, dt, state, burstRef.current, isEvening);
      drawExtras(ctx, now, isEvening);
      drawLeaves(ctx, now, state);
      drawSparks(ctx, dt, state);
      if (isRain) drawRain(ctx, dt, state);
      drawVignette(ctx, isEvening);
    }

    function frame(nowMs) {
      if (!running) return;
      const dt = Math.min(0.05, (nowMs - state.last) / 1000);
      state.last = nowMs;
      draw(nowMs / 1000, dt);
      raf = requestAnimationFrame(frame);
    }

    if (reducedMotion) {
      draw(12.5, 0);
    } else {
      raf = requestAnimationFrame(frame);
    }

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      stateRef.current = null;
    };
    // Scene reads live props through propsRef; only motion preference restarts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="block aspect-[800/520] w-full"
      role="img"
      aria-label="Illustration of a chai stall with a brass kettle on a blue flame and a steaming clay kulhad"
    />
  );
}

function makeSteam(x, y, burst = false) {
  return {
    x: x + (Math.random() - 0.5) * 26,
    y,
    vy: burst ? 55 + Math.random() * 45 : 26 + Math.random() * 22,
    sway: Math.random() * Math.PI * 2,
    life: 0,
    ttl: 2.2 + Math.random() * 1.6,
    size: 7 + Math.random() * 10,
  };
}

function stepSteam(ctx, list, dt, spawnX, spawnY, rate) {
  if (dt > 0 && Math.random() < rate) list.push(makeSteam(spawnX, spawnY));
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.life += dt;
    if (p.life >= p.ttl) {
      list.splice(i, 1);
      continue;
    }
    p.y -= p.vy * dt;
    p.x += Math.sin(p.sway + p.life * 2.4) * 14 * dt;
    const fade = Math.sin((p.life / p.ttl) * Math.PI);
    const r = p.size * (0.7 + (p.life / p.ttl) * 1.5);
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    grad.addColorStop(0, `rgba(255,250,240,${0.34 * fade})`);
    grad.addColorStop(1, 'rgba(255,250,240,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBackdrop(ctx, now, evening, rain) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  if (evening) {
    sky.addColorStop(0, '#141126');
    sky.addColorStop(0.55, '#241a33');
    sky.addColorStop(1, '#33202b');
  } else {
    sky.addColorStop(0, '#2b3448');
    sky.addColorStop(0.55, '#3a3a44');
    sky.addColorStop(1, '#4a382c');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Distant rooftops and a water tank silhouette.
  ctx.fillStyle = evening ? 'rgba(10,8,22,0.85)' : 'rgba(24,26,38,0.8)';
  ctx.beginPath();
  ctx.moveTo(0, 330);
  ctx.lineTo(0, 250); ctx.lineTo(70, 250); ctx.lineTo(70, 218); ctx.lineTo(150, 218);
  ctx.lineTo(150, 262); ctx.lineTo(235, 262); ctx.lineTo(235, 232); ctx.lineTo(330, 232);
  ctx.lineTo(330, 330); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(520, 330);
  ctx.lineTo(520, 240); ctx.lineTo(610, 240); ctx.lineTo(610, 205); ctx.lineTo(700, 205);
  ctx.lineTo(700, 255); ctx.lineTo(800, 255); ctx.lineTo(800, 330); ctx.closePath(); ctx.fill();
  ellipse(ctx, 655, 192, 34, 14, evening ? 'rgba(10,8,22,0.9)' : 'rgba(24,26,38,0.85)');
  ctx.fillRect(632, 192, 46, 16);

  // Tiny lit windows.
  ctx.fillStyle = evening ? 'rgba(240,168,50,0.85)' : 'rgba(240,200,120,0.4)';
  const windows = [[38, 272], [102, 238], [188, 282], [272, 252], [566, 264], [742, 278], [646, 222]];
  windows.forEach(([x, y], i) => {
    const flicker = evening ? 0.75 + 0.25 * Math.sin(now * 1.7 + i * 2.3) : 1;
    ctx.globalAlpha = flicker;
    ctx.fillRect(x, y, 9, 12);
  });
  ctx.globalAlpha = 1;

  // Moon in evening, soft sun glow in the day.
  if (evening) {
    const glow = ctx.createRadialGradient(708, 74, 4, 708, 74, 70);
    glow.addColorStop(0, 'rgba(255,240,200,0.5)');
    glow.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(620, 0, 180, 160);
    ellipse(ctx, 708, 74, 24, 24, '#f5e9c8');
    ellipse(ctx, 698, 68, 20, 20, '#1a1530');
  } else {
    const glow = ctx.createRadialGradient(96, 70, 6, 96, 70, 120);
    glow.addColorStop(0, 'rgba(255,205,110,0.55)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 260, 220);
    ellipse(ctx, 96, 70, 26, 26, '#ffd98a');
  }

  if (rain) {
    ctx.fillStyle = 'rgba(30,40,60,0.28)';
    ctx.fillRect(0, 0, W, H);
  }
}

function drawStringLights(ctx, now, evening) {
  const rows = [
    { y: 26, sag: 46, bulbs: 11 },
    { y: 66, sag: 38, bulbs: 9 },
  ];
  rows.forEach((row, rowIndex) => {
    ctx.strokeStyle = 'rgba(12,10,16,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 10) {
      const t = (x + 10) / (W + 20);
      const y = row.y + Math.sin(t * Math.PI) * row.sag;
      if (x === -10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < row.bulbs; i += 1) {
      const t = (i + 0.5) / row.bulbs;
      const x = t * W;
      const y = row.y + Math.sin(t * Math.PI) * row.sag + 9;
      const warm = i % 3 !== 1;
      const color = warm ? '#ffb84d' : '#7fd08a';
      const flicker = 0.82 + 0.18 * Math.sin(now * 3 + i * 1.9 + rowIndex * 4);
      const glowR = evening ? 30 : 18;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, glowR);
      glow.addColorStop(0, warm ? `rgba(255,184,77,${0.5 * flicker})` : `rgba(127,208,138,${0.42 * flicker})`);
      glow.addColorStop(1, 'rgba(255,184,77,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(12,10,16,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 9);
      ctx.lineTo(x, y - 3);
      ctx.stroke();
      ellipse(ctx, x, y, 4.6, 6, color);
      ellipse(ctx, x - 1.4, y - 2, 1.6, 2.2, 'rgba(255,255,255,0.85)');
    }
  });
}

function drawSign(ctx, evening) {
  const x = 288;
  const y = 96;
  const w = 224;
  const h = 52;
  ctx.strokeStyle = 'rgba(12,10,16,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 26, y - 22); ctx.lineTo(x + 26, y);
  ctx.moveTo(x + w - 26, y - 22); ctx.lineTo(x + w - 26, y);
  ctx.stroke();
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = evening ? '#1d1428' : '#23202c';
  ctx.fill();
  ctx.strokeStyle = '#f0a832';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#f7c05c';
  ctx.font = '700 27px Fraunces, Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = evening ? 'rgba(240,168,50,0.9)' : 'rgba(240,168,50,0.35)';
  ctx.shadowBlur = evening ? 16 : 6;
  ctx.fillText('CHAI LOVER', x + w / 2, y + h / 2 + 1);
  ctx.shadowBlur = 0;
}

function drawCounter(ctx, evening) {
  // Counter top surface.
  ctx.beginPath();
  ctx.moveTo(52, 356);
  ctx.lineTo(748, 356);
  ctx.lineTo(782, 398);
  ctx.lineTo(18, 398);
  ctx.closePath();
  const top = ctx.createLinearGradient(0, 356, 0, 398);
  top.addColorStop(0, evening ? '#7a5230' : '#96683c');
  top.addColorStop(1, evening ? '#5d3d22' : '#7a5230');
  ctx.fillStyle = top;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,12,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 7; i += 1) {
    const x = 52 + i * 99;
    ctx.beginPath();
    ctx.moveTo(x, 357);
    ctx.lineTo(x - 12, 397);
    ctx.stroke();
  }

  // Counter front with planks.
  ctx.fillStyle = evening ? '#4a3018' : '#5f4022';
  ctx.fillRect(18, 398, 764, 122);
  for (let i = 0; i < 9; i += 1) {
    const x = 18 + i * 86;
    ctx.fillStyle = i % 2 ? 'rgba(255,220,170,0.05)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(x, 398, 86, 122);
    ctx.strokeStyle = 'rgba(30,18,8,0.55)';
    ctx.strokeRect(x + 0.5, 398.5, 85, 121);
  }
  ctx.fillStyle = 'rgba(240,168,50,0.9)';
  ctx.font = '600 15px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CUTTING  •  GINGER  •  CARDAMOM  •  MASALA', W / 2, 470);
}

function drawStoveAndKettle(ctx, now, dt, state, evening) {
  const cx = 238;
  const baseY = 356;

  // Stove body.
  rr(ctx, cx - 86, baseY - 26, 172, 26, 6);
  ctx.fillStyle = '#2e3138';
  ctx.fill();
  ctx.fillStyle = '#434854';
  ctx.fillRect(cx - 86, baseY - 26, 172, 5);
  ellipse(ctx, cx, baseY - 27, 62, 9, '#1c1e24');

  // Blue flame ring, flickering.
  for (let i = 0; i < 13; i += 1) {
    const t = i / 12;
    const x = cx - 52 + t * 104;
    const flicker = 0.75 + 0.35 * Math.sin(now * 13 + i * 2.1) + 0.15 * Math.sin(now * 29 + i);
    const h = 20 * flicker;
    const grad = ctx.createLinearGradient(x, baseY - 26, x, baseY - 26 - h);
    grad.addColorStop(0, 'rgba(70,150,255,0.95)');
    grad.addColorStop(0.6, 'rgba(90,190,255,0.75)');
    grad.addColorStop(1, 'rgba(160,225,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 6, baseY - 26);
    ctx.quadraticCurveTo(x, baseY - 26 - h - 8, x + 6, baseY - 26);
    ctx.closePath();
    ctx.fill();
  }
  const flameGlow = ctx.createRadialGradient(cx, baseY - 34, 4, cx, baseY - 34, 105);
  flameGlow.addColorStop(0, evening ? 'rgba(90,170,255,0.34)' : 'rgba(90,170,255,0.20)');
  flameGlow.addColorStop(1, 'rgba(90,170,255,0)');
  ctx.fillStyle = flameGlow;
  ctx.fillRect(cx - 115, baseY - 140, 230, 130);

  // Brass kettle body.
  const bob = Math.sin(now * 2.2) * 1.2;
  const ky = baseY - 34 + bob;
  const bodyGrad = ctx.createLinearGradient(cx - 78, ky - 120, cx + 78, ky);
  bodyGrad.addColorStop(0, '#8a5a1e');
  bodyGrad.addColorStop(0.32, '#d99a35');
  bodyGrad.addColorStop(0.52, '#f4c15c');
  bodyGrad.addColorStop(0.78, '#b97c26');
  bodyGrad.addColorStop(1, '#7c4f18');
  ctx.beginPath();
  ctx.moveTo(cx - 72, ky);
  ctx.bezierCurveTo(cx - 84, ky - 52, cx - 58, ky - 96, cx - 26, ky - 108);
  ctx.lineTo(cx + 26, ky - 108);
  ctx.bezierCurveTo(cx + 58, ky - 96, cx + 84, ky - 52, cx + 72, ky);
  ctx.closePath();
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,42,10,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Belly bands and shine.
  ctx.strokeStyle = 'rgba(90,55,14,0.5)';
  ctx.lineWidth = 3;
  [-38, -62].forEach((dy) => {
    ctx.beginPath();
    ctx.ellipse(cx, ky + dy, 74 + dy * 0.18, 12, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx - 34, ky - 66, 11, 34, 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Lid and knob.
  ellipse(ctx, cx, ky - 108, 34, 9, '#a87324');
  ellipse(ctx, cx, ky - 111, 26, 7, '#e0a83e');
  ellipse(ctx, cx, ky - 121, 8, 8, '#5d3d22');
  ellipse(ctx, cx - 2.5, ky - 124, 2.6, 2.6, 'rgba(255,240,210,0.8)');

  // Handle.
  ctx.strokeStyle = '#4a3018';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, ky - 104, 52, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, ky - 106, 52, Math.PI * 1.15, Math.PI * 1.7);
  ctx.stroke();

  // Spout.
  ctx.beginPath();
  ctx.moveTo(cx + 52, ky - 72);
  ctx.quadraticCurveTo(cx + 104, ky - 92, cx + 116, ky - 128);
  ctx.lineTo(cx + 132, ky - 120);
  ctx.quadraticCurveTo(cx + 112, ky - 72, cx + 66, ky - 44);
  ctx.closePath();
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,42,10,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ellipse(ctx, cx + 124, ky - 124, 10, 5.5, '#6e4714');

  // Boiling froth peeking at the lid edge.
  ctx.fillStyle = 'rgba(255,246,226,0.9)';
  for (let i = 0; i < 5; i += 1) {
    const x = cx - 24 + i * 12;
    const r = 3.4 + Math.sin(now * 6 + i * 1.8) * 1.1;
    ctx.beginPath();
    ctx.arc(x, ky - 106, Math.max(1.6, r), 0, Math.PI * 2);
    ctx.fill();
  }

  stepSteam(ctx, state.kettleSteam, dt, cx + 126, ky - 132, 0.5);
}

function drawKulhad(ctx, now, dt, state, burst, evening) {
  const cx = 560;
  const baseY = 392;
  const sinceBurst = now - burst.at;
  const bounce = sinceBurst < 0.7 ? Math.sin((sinceBurst / 0.7) * Math.PI) * 9 : 0;
  const y = baseY - bounce;

  // Saucer and shadow.
  ellipse(ctx, cx, baseY + 4, 86, 13, 'rgba(0,0,0,0.32)');
  ellipse(ctx, cx, y + 2, 80, 12, evening ? '#8a4a26' : '#a85a30');
  ellipse(ctx, cx, y - 1, 66, 9, evening ? '#a85a30' : '#c06a38');

  // Clay cup body.
  const cupGrad = ctx.createLinearGradient(cx - 58, y - 92, cx + 58, y);
  cupGrad.addColorStop(0, '#8a4520');
  cupGrad.addColorStop(0.35, '#c4622d');
  cupGrad.addColorStop(0.58, '#d97c42');
  cupGrad.addColorStop(1, '#7c3c1a');
  ctx.beginPath();
  ctx.moveTo(cx - 58, y - 92);
  ctx.bezierCurveTo(cx - 56, y - 46, cx - 42, y - 12, cx - 30, y);
  ctx.lineTo(cx + 30, y);
  ctx.bezierCurveTo(cx + 42, y - 12, cx + 56, y - 46, cx + 58, y - 92);
  ctx.closePath();
  ctx.fillStyle = cupGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,38,14,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Clay ridges.
  ctx.strokeStyle = 'rgba(90,42,16,0.45)';
  ctx.lineWidth = 2.4;
  [-66, -48, -30].forEach((dy) => {
    ctx.beginPath();
    ctx.ellipse(cx, y + dy, 54 + dy * 0.22, 9, 0, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(255,226,190,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx - 30, y - 56, 8, 28, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Rim and chai surface with a slow swirl.
  ellipse(ctx, cx, y - 92, 58, 13, '#a34f24');
  ellipse(ctx, cx, y - 93, 50, 10.5, '#b96a1e');
  ellipse(ctx, cx, y - 94, 42, 8.5, '#d18a2e');
  ctx.strokeStyle = 'rgba(255,230,180,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, y - 94, 26 + Math.sin(now * 1.6) * 3, 5.2, 0, now % (Math.PI * 2), (now % (Math.PI * 2)) + 3.6);
  ctx.stroke();
  ellipse(ctx, cx - 16, y - 96, 9, 2.6, 'rgba(255,244,214,0.75)');

  stepSteam(ctx, state.steam, dt, cx, y - 104, 0.42);

  // Expanding steam ring on a tap.
  if (sinceBurst < 0.9) {
    const t = sinceBurst / 0.9;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.55;
    ctx.strokeStyle = '#f7c05c';
    ctx.lineWidth = 3.5 * (1 - t) + 1;
    ctx.beginPath();
    ctx.ellipse(cx, y - 92, 58 + t * 130, 15 + t * 44, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Floating +1 after a tap.
  if (sinceBurst < 1.15) {
    const t = sinceBurst / 1.15;
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = '#f7c05c';
    ctx.font = '800 40px Fraunces, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(240,168,50,0.8)';
    ctx.shadowBlur = 14;
    ctx.fillText('+1', cx + 74, y - 108 - t * 64);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

function drawExtras(ctx, now, evening) {
  // Sugar bowl.
  const sx = 692;
  const sy = 392;
  ellipse(ctx, sx, sy + 2, 44, 8, 'rgba(0,0,0,0.3)');
  ctx.beginPath();
  ctx.moveTo(sx - 40, sy - 34);
  ctx.bezierCurveTo(sx - 38, sy - 8, sx - 22, sy, sx, sy);
  ctx.bezierCurveTo(sx + 22, sy, sx + 38, sy - 8, sx + 40, sy - 34);
  ctx.closePath();
  ctx.fillStyle = evening ? '#cfd4dc' : '#eef1f5';
  ctx.fill();
  ellipse(ctx, sx, sy - 34, 40, 8, '#ffffff');
  ellipse(ctx, sx, sy - 35, 31, 6, '#f7f3e8');
  ctx.strokeStyle = '#9aa3ae';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx + 8, sy - 38);
  ctx.lineTo(sx + 34, sy - 58);
  ctx.stroke();
  ellipse(ctx, sx + 6, sy - 37, 8, 4.5, '#c8ced6');

  // Ginger pieces.
  ctx.fillStyle = '#d9b078';
  [[452, 386, 17, 10, 0.4], [478, 390, 13, 8, -0.3], [464, 376, 12, 8, 0.9]].forEach(([x, y, rx, ry, rot]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,100,50,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });

  // Elaichi pods.
  [[416, 390], [432, 394], [424, 382]].forEach(([x, y], i) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.6 + i * 0.55);
    ellipse(ctx, 0, 0, 11, 4.6, '#5fae6e');
    ctx.strokeStyle = 'rgba(30,80,40,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
    ctx.restore();
  });

  // Biscuit plate.
  ellipse(ctx, 128, 392, 56, 10, 'rgba(0,0,0,0.3)');
  ellipse(ctx, 128, 388, 54, 10, evening ? '#b9c0ca' : '#dfe4ea');
  [[104, 380], [130, 374], [152, 382]].forEach(([x, y]) => {
    rr(ctx, x - 17, y - 8, 34, 15, 4);
    ctx.fillStyle = '#d9a45c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,95,40,0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(140,95,40,0.8)';
    [-8, 0, 8].forEach((dx) => {
      ctx.beginPath();
      ctx.arc(x + dx, y, 1.7, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  // Coins near the kulhad, glinting.
  [[640, 394], [658, 398], [649, 388]].forEach(([x, y], i) => {
    ellipse(ctx, x, y, 10, 4, '#c99327');
    ellipse(ctx, x, y - 2, 10, 4, '#f0c24d');
    const glint = 0.35 + 0.35 * Math.sin(now * 2.4 + i * 2);
    ellipse(ctx, x - 3, y - 3.4, 3, 1.2, `rgba(255,252,230,${glint})`);
  });
}

function drawLeaves(ctx, now, state) {
  state.leaves.forEach((leaf) => {
    const x = leaf.x + Math.sin(now * 0.5 + leaf.phase) * 16;
    const y = leaf.y + Math.cos(now * 0.4 + leaf.phase) * 12;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(now * 0.7 + leaf.phase) * 0.8);
    ctx.fillStyle = 'rgba(95,174,110,0.75)';
    ctx.beginPath();
    ctx.ellipse(0, 0, leaf.size, leaf.size * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawSparks(ctx, dt, state) {
  for (let i = state.sparks.length - 1; i >= 0; i -= 1) {
    const p = state.sparks[i];
    p.life += dt;
    if (p.life >= p.ttl) {
      state.sparks.splice(i, 1);
      continue;
    }
    p.vy += 260 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.globalAlpha = 1 - p.life / p.ttl;
    ellipse(ctx, p.x, p.y, p.size, p.size, p.hue);
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, dt, state) {
  ctx.strokeStyle = 'rgba(180,205,235,0.5)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  state.drops.forEach((drop) => {
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.16 * dt;
    if (drop.y > H + 20) {
      drop.y = -20;
      drop.x = Math.random() * (W + 120);
    }
    ctx.beginPath();
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - drop.len * 0.16, drop.y + drop.len);
    ctx.stroke();
  });
  // Puddle ripples on the counter.
  ctx.strokeStyle = 'rgba(190,215,240,0.35)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i += 1) {
    const x = 90 + i * 122;
    const phase = (performance.now() / 900 + i * 0.37) % 1;
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath();
    ctx.ellipse(x, 384 + (i % 2) * 8, 6 + phase * 20, 2 + phase * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawVignette(ctx, evening) {
  const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, evening ? 'rgba(5,3,12,0.42)' : 'rgba(10,8,14,0.3)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}
