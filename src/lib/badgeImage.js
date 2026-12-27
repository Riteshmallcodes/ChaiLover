// Draws a shareable badge honour card as a polished PNG on canvas.
// 1080x1350 (4:5) so it sits beautifully on WhatsApp and Instagram alike.
// Kulhad style throughout: mitti, terracotta, cream and chai-amber, with
// tapri string-light glow and the website link baked into the image, so
// wherever the picture travels, people can find their way to the site.
// This module is lazy-loaded on the first badge share, so the site's
// opening speed never pays for it.

export const BADGE_SITE_URL = 'https://riteshmallcodes.github.io/ChaiLover/';
export const BADGE_SITE_LABEL = 'riteshmallcodes.github.io/ChaiLover';
export const BADGE_IMAGE_WIDTH = 1080;
export const BADGE_IMAGE_HEIGHT = 1350;

const W = BADGE_IMAGE_WIDTH;
const H = BADGE_IMAGE_HEIGHT;
const CREAM = '#fff8ec';
const INK = '#2b1d0e';
const MUTED = '#8a7458';
const AMBER = '#c97b12';
const GOLD = '#d9a521';
const TERRACOTTA = '#bc5a28';
const CLAY = '#a44a1e';
const CLAY_DEEP = '#6e2f10';
const GREEN = '#3f8a4f';

const BADGE_NUMBER = {
  flame7: '7',
  flame15: '15',
  cups5: '5',
  cups10: '10',
  club50: '50',
  club100: '100',
};

/** Text that travels with the image in the share sheet / clipboard. */
export function badgeShareText(badge, name) {
  const who = name ? `${name} just earned` : 'I just earned';
  return (
    `${who} the "${badge.name}" badge on Chai Lover. ` +
    `${badge.shart} — come fill your own badge shelf: ${BADGE_SITE_URL}`
  );
}

export function badgeFileName(badge) {
  const slug = String(badge?.id || badge?.name || 'badge')
    .toLowerCase()
    .replace(/[^0-9a-z]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `chai-lover-badge-${slug || 'badge'}.png`;
}

/**
 * How a badge share should travel: the native share sheet with the image
 * file where the browser supports it, otherwise a download plus the link
 * copied for pasting. Pure, so the fallback logic is unit-testable.
 */
export function badgeShareMode({ canShareFiles = false } = {}) {
  return canShareFiles ? 'share-file' : 'download-copy';
}

/** Split text into lines that fit maxWidth under the given measurer. */
export function wrapLines(text, maxWidth, measure) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let line = words[0];
  for (const word of words.slice(1)) {
    const trial = `${line} ${word}`;
    if (measure(trial) <= maxWidth) {
      line = trial;
    } else {
      lines.push(line);
      line = word;
    }
  }
  lines.push(line);
  return lines;
}

// ---------------------------------------------------------------------------
// Canvas drawing helpers
// ---------------------------------------------------------------------------

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Deterministic pseudo-random so every badge card has the same grain. */
function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawBackdrop(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#3a2110');
  bg.addColorStop(0.55, '#2b1709');
  bg.addColorStop(1, '#1d0f05');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Tapri roshni: garam amber chamak upar se.
  const glow = ctx.createRadialGradient(W / 2, 210, 60, W / 2, 210, 760);
  glow.addColorStop(0, 'rgba(240,168,50,0.42)');
  glow.addColorStop(0.55, 'rgba(217,124,66,0.16)');
  glow.addColorStop(1, 'rgba(217,124,66,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // String lights: do latakti hui ladiyaan, halki bokeh chamak ke saath.
  const rand = seeded(20261228);
  for (let row = 0; row < 2; row += 1) {
    const baseY = row === 0 ? 26 : 74;
    const sag = row === 0 ? 54 : 40;
    ctx.strokeStyle = 'rgba(255,227,163,0.28)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-20, baseY);
    ctx.quadraticCurveTo(W / 2, baseY + sag * 2, W + 20, baseY);
    ctx.stroke();
    const bulbs = 13;
    for (let i = 0; i < bulbs; i += 1) {
      const t = (i + 0.5) / bulbs;
      const x = -20 + t * (W + 40);
      const y = baseY + 2 * sag * 2 * t * (1 - t) + 10;
      const r = 7 + rand() * 4;
      const halo = ctx.createRadialGradient(x, y, 1, x, y, r * 4.2);
      halo.addColorStop(0, 'rgba(255,214,140,0.85)');
      halo.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe3a3';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Mitti grain: bareek daane poori tasveer par.
  ctx.fillStyle = 'rgba(255,243,214,0.05)';
  for (let i = 0; i < 900; i += 1) {
    ctx.fillRect(rand() * W, rand() * H, 2.2, 2.2);
  }
}

function drawCard(ctx) {
  const x = 64;
  const y = 118;
  const w = W - x * 2;
  const h = H - y - 64;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 56;
  ctx.shadowOffsetY = 22;
  roundedRect(ctx, x, y, w, h, 56);
  const paper = ctx.createLinearGradient(0, y, 0, y + h);
  paper.addColorStop(0, '#fffaf0');
  paper.addColorStop(0.6, CREAM);
  paper.addColorStop(1, '#f7e8cd');
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.restore();

  roundedRect(ctx, x, y, w, h, 56);
  ctx.strokeStyle = 'rgba(217,165,33,0.75)';
  ctx.lineWidth = 3;
  ctx.stroke();
  roundedRect(ctx, x + 22, y + 22, w - 44, h - 44, 42);
  ctx.strokeStyle = 'rgba(188,90,40,0.45)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 9]);
  ctx.stroke();
  ctx.setLineDash([]);
  return { x, y, w, h };
}

function drawKulhadMark(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = 'rgba(201,123,18,0.85)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  [-26, 0, 26].forEach((dx) => {
    ctx.beginPath();
    ctx.moveTo(dx, -64);
    ctx.bezierCurveTo(dx - 13, -86, dx + 13, -100, dx, -122);
    ctx.stroke();
  });
  const grad = ctx.createLinearGradient(-62, -54, 62, 52);
  grad.addColorStop(0, '#a34f24');
  grad.addColorStop(0.5, '#d97c42');
  grad.addColorStop(1, '#8a4520');
  ctx.beginPath();
  ctx.moveTo(-62, -54);
  ctx.bezierCurveTo(-58, -2, -42, 36, -30, 50);
  ctx.lineTo(30, 50);
  ctx.bezierCurveTo(42, 36, 58, -2, 62, -54);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -54, 62, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#8a4520';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -56, 50, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d18a2e';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-14, -59, 16, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,244,214,0.85)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 60, 76, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#c06a38';
  ctx.fill();
  ctx.restore();
}

/**
 * Badge icon, drawn in the same line style as the site's medal icons.
 * Drawn inside a 24x24 box scaled to `size`, centred on (cx, cy).
 */
function drawBadgeIcon(ctx, icon, cx, cy, size) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = '#fff3d6';
  ctx.fillStyle = '#fff3d6';
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const stroke = (path) => {
    ctx.beginPath();
    path();
    ctx.stroke();
  };
  switch (icon) {
    case 'kulhad':
      stroke(() => {
        ctx.moveTo(5, 8);
        ctx.lineTo(19, 8);
        ctx.lineTo(17.2, 18.2);
        ctx.quadraticCurveTo(17, 20, 14.6, 20);
        ctx.lineTo(9.4, 20);
        ctx.quadraticCurveTo(7, 20, 6.8, 18.2);
        ctx.closePath();
        ctx.moveTo(5, 8);
        ctx.ellipse(12, 8, 7, 1.6, 0, 0, Math.PI * 2);
        ctx.moveTo(9.5, 4.6);
        ctx.quadraticCurveTo(10.3, 3.6, 10.3, 2.5);
        ctx.moveTo(13.8, 4.6);
        ctx.quadraticCurveTo(14.6, 3.6, 14.6, 2.5);
      });
      break;
    case 'flame':
    case 'flame7':
    case 'flame15': {
      ctx.beginPath();
      ctx.moveTo(12, 2.2);
      ctx.bezierCurveTo(13, 5.4, 11, 7, 9.6, 8.6);
      ctx.bezierCurveTo(8, 10.4, 7.2, 11.8, 7.2, 13.6);
      ctx.bezierCurveTo(7.2, 18, 9.4, 21.4, 12, 21.4);
      ctx.bezierCurveTo(14.6, 21.4, 16.8, 18, 16.8, 13.6);
      ctx.bezierCurveTo(16.8, 11.8, 16.1, 10.2, 15.2, 8.8);
      ctx.bezierCurveTo(14.7, 9.9, 14.1, 10.7, 13.3, 11.3);
      ctx.bezierCurveTo(13.7, 8.2, 13.2, 4.9, 12, 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(188,90,40,0.9)';
      ctx.beginPath();
      ctx.ellipse(12, 16.6, 2.5, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'crown':
      stroke(() => {
        ctx.moveTo(4, 18.5);
        ctx.lineTo(2.8, 7.5);
        ctx.lineTo(8.5, 11);
        ctx.lineTo(12, 5);
        ctx.lineTo(15.5, 11);
        ctx.lineTo(21.2, 7.5);
        ctx.lineTo(20, 18.5);
        ctx.closePath();
        ctx.moveTo(5, 21);
        ctx.lineTo(19, 21);
      });
      break;
    case 'cups5':
    case 'cups10':
      stroke(() => {
        ctx.moveTo(4, 10);
        ctx.lineTo(13, 10);
        ctx.lineTo(13, 14.5);
        ctx.quadraticCurveTo(13, 19, 8.5, 19);
        ctx.quadraticCurveTo(4, 19, 4, 14.5);
        ctx.closePath();
        ctx.moveTo(13, 11.5);
        ctx.lineTo(14.6, 11.5);
        ctx.quadraticCurveTo(17, 11.5, 17, 13.9);
        ctx.quadraticCurveTo(17, 16.3, 14.6, 16.3);
        ctx.lineTo(13, 16.3);
        ctx.moveTo(16.5, 5.5);
        ctx.lineTo(19.5, 5.5);
        ctx.moveTo(18, 3.8);
        ctx.lineTo(18, 7.2);
        ctx.moveTo(6.8, 6.8);
        ctx.quadraticCurveTo(7.5, 5.9, 7.5, 4.8);
        ctx.moveTo(10, 6.8);
        ctx.quadraticCurveTo(10.7, 5.9, 10.7, 4.8);
      });
      break;
    case 'legend': {
      ctx.beginPath();
      const pts = [
        [12, 2.6], [14.8, 8.5], [21.3, 9.3], [16.5, 13.7], [17.8, 20.1],
        [12, 17], [6.2, 20.1], [7.5, 13.7], [2.7, 9.3], [9.2, 8.5],
      ];
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'adrak':
      stroke(() => {
        ctx.moveTo(12, 21);
        ctx.bezierCurveTo(8, 21, 5, 18.4, 5, 15);
        ctx.bezierCurveTo(5, 13, 6.2, 11.6, 7.6, 10.6);
        ctx.bezierCurveTo(7, 8.6, 8.4, 6.5, 10.6, 6);
        ctx.bezierCurveTo(11.2, 4.3, 12.6, 3, 14.5, 3);
        ctx.bezierCurveTo(14.3, 4.6, 14.8, 6, 15.9, 7.1);
        ctx.bezierCurveTo(17.9, 7.4, 19.5, 9.1, 19.5, 11.2);
        ctx.bezierCurveTo(19.5, 12.6, 18.8, 13.8, 17.8, 14.6);
        ctx.bezierCurveTo(18.2, 15.3, 18.5, 16.1, 18.5, 17);
        ctx.bezierCurveTo(18.5, 19.2, 15.6, 21, 12, 21);
        ctx.closePath();
        ctx.moveTo(9.5, 14.5);
        ctx.quadraticCurveTo(11.7, 15.5, 13.8, 15);
      });
      break;
    case 'masala':
      stroke(() => {
        ctx.moveTo(4, 12);
        ctx.lineTo(20, 12);
        ctx.quadraticCurveTo(20, 20, 12, 20);
        ctx.quadraticCurveTo(4, 20, 4, 12);
        ctx.moveTo(8, 21.4);
        ctx.lineTo(16, 21.4);
        ctx.moveTo(6.5, 9.5);
        ctx.quadraticCurveTo(7.5, 7.9, 9.5, 7.3);
      });
      [[9, 8.5], [13, 6.8], [16, 9]].forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 1, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    case 'club50':
    case 'club100':
      stroke(() => {
        ctx.moveTo(18.5, 10);
        ctx.arc(12, 10, 6.5, 0, Math.PI * 2);
        ctx.moveTo(8.6, 15.4);
        ctx.lineTo(6.8, 21);
        ctx.lineTo(12, 18.3);
        ctx.lineTo(17.2, 21);
        ctx.lineTo(15.4, 15.4);
      });
      ctx.beginPath();
      const star = [
        [12, 6.8], [13, 8.8], [15.2, 9.1], [13.6, 10.6], [14, 12.8],
        [12, 11.7], [10, 12.8], [10.4, 10.6], [8.8, 9.1], [11, 8.8],
      ];
      star.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      ctx.fill();
      break;
    case 'sun':
      stroke(() => {
        ctx.moveTo(16, 13);
        ctx.arc(12, 13, 4, 0, Math.PI * 2);
        ctx.moveTo(12, 4);
        ctx.lineTo(12, 6);
        ctx.moveTo(4.9, 6.9);
        ctx.lineTo(6.3, 8.3);
        ctx.moveTo(19.1, 6.9);
        ctx.lineTo(17.7, 8.3);
        ctx.moveTo(3, 19);
        ctx.lineTo(21, 19);
        ctx.moveTo(7, 16.5);
        ctx.quadraticCurveTo(8.6, 15.5, 10.2, 16.5);
        ctx.quadraticCurveTo(11.8, 17.5, 13.4, 16.5);
        ctx.quadraticCurveTo(15, 15.5, 16.6, 16.5);
      });
      break;
    case 'moon':
      stroke(() => {
        ctx.moveTo(20, 14.5);
        ctx.bezierCurveTo(19.2, 18.6, 15.9, 21.5, 12, 21.5);
        ctx.bezierCurveTo(7.3, 21.5, 3.5, 17.7, 3.5, 13);
        ctx.bezierCurveTo(3.5, 9.1, 6.4, 5.8, 10.5, 5);
        ctx.bezierCurveTo(9.6, 6.4, 9.1, 8.1, 9.1, 10);
        ctx.bezierCurveTo(9.1, 13.9, 12.3, 17, 16.2, 17);
        ctx.bezierCurveTo(17.6, 17, 18.9, 16.7, 20, 14.5);
        ctx.closePath();
        ctx.moveTo(17.5, 3.5);
        ctx.lineTo(17.5, 6.5);
        ctx.moveTo(16, 5);
        ctx.lineTo(19, 5);
      });
      break;
    default:
      stroke(() => {
        ctx.moveTo(20, 12);
        ctx.arc(12, 12, 8, 0, Math.PI * 2);
      });
  }
  ctx.restore();
}

function drawMedal(ctx, badge, cx, cy, radius) {
  // Ribbons peeche, medal ke neeche latke hue.
  const ribbon = (dir, c1, c2) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(dir * 0.42);
    const grad = ctx.createLinearGradient(0, radius * 0.4, 0, radius * 1.75);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.34, radius * 0.35);
    ctx.lineTo(radius * 0.34, radius * 0.35);
    ctx.lineTo(radius * 0.34, radius * 1.56);
    ctx.lineTo(0, radius * 1.28);
    ctx.lineTo(-radius * 0.34, radius * 1.56);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  ribbon(-1, '#d97c42', '#93420f');
  ribbon(1, '#e8b53a', '#b07d10');

  // Chamak ka ghera medal ke chaaron or.
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 1.85);
  halo.addColorStop(0, 'rgba(240,168,50,0.38)');
  halo.addColorStop(1, 'rgba(240,168,50,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = 'rgba(90,52,16,0.5)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  const disc = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  disc.addColorStop(0, '#e0a458');
  disc.addColorStop(0.38, TERRACOTTA);
  disc.addColorStop(0.72, CLAY);
  disc.addColorStop(1, CLAY_DEEP);
  ctx.fillStyle = disc;
  ctx.fill();
  ctx.restore();

  // Sunehra kinara + andar dashed silai wala ghera, site ke medal jaisa.
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(243,205,107,0.95)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 30, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,243,214,0.6)';
  ctx.lineWidth = 4;
  ctx.setLineDash([13, 11]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Upar-bayein roshni ki chamak.
  const sheen = ctx.createRadialGradient(
    cx - radius * 0.42, cy - radius * 0.48, 10,
    cx - radius * 0.42, cy - radius * 0.48, radius * 1.05,
  );
  sheen.addColorStop(0, 'rgba(255,255,255,0.42)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 6, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = sheen;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.restore();

  drawBadgeIcon(ctx, badge.icon, cx, cy, radius * 1.12);

  // Number chip, site wale medal ki tarah neeche-dayein.
  const number = BADGE_NUMBER[badge.icon];
  if (number) {
    const chipR = radius * 0.3;
    const chipX = cx + radius * 0.74;
    const chipY = cy + radius * 0.74;
    ctx.save();
    ctx.shadowColor = 'rgba(90,52,16,0.55)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 7;
    ctx.beginPath();
    ctx.arc(chipX, chipY, chipR, 0, Math.PI * 2);
    const chipGrad = ctx.createLinearGradient(0, chipY - chipR, 0, chipY + chipR);
    chipGrad.addColorStop(0, '#f3cd6b');
    chipGrad.addColorStop(1, GOLD);
    ctx.fillStyle = chipGrad;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(chipX, chipY, chipR - 2, 0, Math.PI * 2);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#4a2c04';
    fitFont(ctx, number, chipR * 1.62, Math.round(chipR * 1.05), '900', 'Fraunces, Georgia, serif', 24);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(number, chipX, chipY + 3);
  }
}

function fitFont(ctx, text, maxWidth, startSize, weight, family, minSize = 30) {
  let size = startSize;
  ctx.font = `${weight} ${size}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && size > minSize) {
    size -= 4;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  return size;
}

async function ensureFonts() {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  const loads = [
    document.fonts.load('900 92px Fraunces'),
    document.fonts.load('italic 600 42px Fraunces'),
    document.fonts.load('800 38px Outfit'),
    document.fonts.load('600 36px Outfit'),
  ];
  // Font atak jaye to bhi image bane — zyada se zyada dedh second ruko.
  await Promise.race([
    Promise.allSettled(loads),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
}

/**
 * Build the badge honour-card PNG.
 * data: { badge, name, earnedOn, streakDays, totalChai,
 *         badgesEarned, badgesTotal }
 * Returns a Promise<Blob>.
 */
export async function createBadgeImage(data) {
  await ensureFonts();
  const badge = data.badge || {};
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  drawBackdrop(ctx);
  const card = drawCard(ctx);
  const cx = W / 2;
  const innerW = card.w - 150;

  // Upar: kulhad nishaan + branding.
  drawKulhadMark(ctx, cx, card.y + 82, 0.55);
  ctx.fillStyle = AMBER;
  ctx.font = '800 33px Outfit, sans-serif';
  ctx.fillText('C H A I   L O V E R', cx, card.y + 150);
  ctx.fillStyle = MUTED;
  ctx.font = '700 27px Outfit, sans-serif';
  ctx.fillText('B A D G E   O F   H O N O U R', cx, card.y + 192);

  // Beech me bada chamakta medal.
  const medalCy = card.y + 372;
  drawMedal(ctx, badge, cx, medalCy, 145);

  // Badge ka fancy naam.
  let y = medalCy + 262;
  const nameSize = fitFont(ctx, badge.name || 'Chai Badge', innerW, 92, '900', 'Fraunces, Georgia, serif', 52);
  const nameLines = wrapLines(badge.name || 'Chai Badge', innerW, (t) => ctx.measureText(t).width);
  ctx.fillStyle = INK;
  nameLines.slice(0, 2).forEach((line) => {
    ctx.fillText(line, cx, y);
    y += nameSize * 1.08;
  });

  // Neeche uski kahani wali line.
  y += 6;
  ctx.fillStyle = '#6d543a';
  ctx.font = 'italic 600 38px Fraunces, Georgia, serif';
  const lineLines = wrapLines(badge.line || badge.shart || '', innerW - 40, (t) => ctx.measureText(t).width);
  lineLines.slice(0, 2).forEach((line) => {
    ctx.fillText(line, cx, y);
    y += 42;
  });

  // Sajawat wali rekha, beech me chhota kulhad-bindu.
  y += 8;
  ctx.strokeStyle = 'rgba(201,123,18,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 210, y);
  ctx.lineTo(cx - 34, y);
  ctx.moveTo(cx + 34, y);
  ctx.lineTo(cx + 210, y);
  ctx.stroke();
  ctx.fillStyle = TERRACOTTA;
  ctx.beginPath();
  ctx.arc(cx, y, 9, 0, Math.PI * 2);
  ctx.fill();
  y += 44;

  // Kiska badge hai, kab mila.
  const owner = data.name ? `Earned by ${data.name}` : 'Earned with pride';
  fitFont(ctx, owner, innerW, 44, '800', 'Outfit, sans-serif', 30);
  ctx.fillStyle = INK;
  ctx.fillText(owner, cx, y);
  y += 44;
  if (data.earnedOn) {
    ctx.fillStyle = GREEN;
    ctx.font = '700 31px Outfit, sans-serif';
    ctx.fillText(`Earned on ${data.earnedOn}`, cx, y);
    y += 42;
  }

  // Garv wali sankhyaein: streak, kul kulhad, badges.
  const pills = [
    data.streakDays > 0 ? `${data.streakDays} days of fire` : null,
    data.totalChai > 0 ? `${data.totalChai} kulhads in all` : null,
    data.badgesTotal ? `${data.badgesEarned} of ${data.badgesTotal} badges` : null,
  ].filter(Boolean);
  if (pills.length) {
    const gap = 18;
    let pillSize = 32;
    ctx.font = `700 ${pillSize}px Outfit, sans-serif`;
    let widths = pills.map((p) => ctx.measureText(p).width + 52);
    let totalW = widths.reduce((a, b) => a + b, 0) + gap * (pills.length - 1);
    while (totalW > innerW && pillSize > 22) {
      pillSize -= 2;
      ctx.font = `700 ${pillSize}px Outfit, sans-serif`;
      widths = pills.map((p) => ctx.measureText(p).width + 44);
      totalW = widths.reduce((a, b) => a + b, 0) + gap * (pills.length - 1);
    }
    let px = cx - totalW / 2;
    pills.forEach((pill, i) => {
      roundedRect(ctx, px, y - 30, widths[i], 60, 30);
      ctx.fillStyle = '#fbeed3';
      ctx.fill();
      ctx.strokeStyle = 'rgba(201,123,18,0.65)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#a86408';
      ctx.fillText(pill, px + widths[i] / 2, y + 2);
      px += widths[i] + gap;
    });
    y += 78;
  }

  // Neeche terracotta patti: bulawa + website link, saaf aur bada.
  const bandH = 128;
  const bandY = card.y + card.h - bandH - 40;
  const bandX = card.x + 44;
  const bandW = card.w - 88;
  ctx.save();
  roundedRect(ctx, bandX, bandY, bandW, bandH, 36);
  ctx.clip();
  const band = ctx.createLinearGradient(bandX, bandY, bandX + bandW, bandY + bandH);
  band.addColorStop(0, '#cf7434');
  band.addColorStop(0.55, TERRACOTTA);
  band.addColorStop(1, CLAY_DEEP);
  ctx.fillStyle = band;
  ctx.fillRect(bandX, bandY, bandW, bandH);
  const bandGlow = ctx.createRadialGradient(cx, bandY, 20, cx, bandY, bandW * 0.62);
  bandGlow.addColorStop(0, 'rgba(255,227,163,0.35)');
  bandGlow.addColorStop(1, 'rgba(255,227,163,0)');
  ctx.fillStyle = bandGlow;
  ctx.fillRect(bandX, bandY, bandW, bandH);
  ctx.restore();
  roundedRect(ctx, bandX, bandY, bandW, bandH, 36);
  ctx.strokeStyle = 'rgba(243,205,107,0.8)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffe9c4';
  ctx.font = '600 33px Outfit, sans-serif';
  ctx.fillText('Count your chai. Keep your streak. Earn your badge.', cx, bandY + 40);
  fitFont(ctx, BADGE_SITE_LABEL, bandW - 70, 47, '800', 'Outfit, sans-serif', 32);
  ctx.fillStyle = '#fff8ec';
  ctx.fillText(BADGE_SITE_LABEL, cx, bandY + 92);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not create the badge image.'));
    }, 'image/png');
  });
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Share the badge image with the website link. Where file sharing works,
 * the phone share sheet opens with image + text; elsewhere the image
 * downloads and the link text is copied for pasting.
 * Returns 'shared', 'downloaded-copied', 'downloaded' or 'cancelled'.
 */
export async function shareBadgeImage(data) {
  const blob = await createBadgeImage(data);
  const file = new File([blob], badgeFileName(data.badge), { type: 'image/png' });
  const text = badgeShareText(data.badge, data.name);
  const canShareFiles = Boolean(
    navigator.canShare && navigator.canShare({ files: [file] }),
  );
  if (badgeShareMode({ canShareFiles }) === 'share-file') {
    try {
      await navigator.share({
        files: [file],
        title: `Chai Lover — ${data.badge.name}`,
        text,
      });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
      // Share sheet fail ho to download wala rasta pakdo.
    }
  }
  downloadBlob(blob, file.name);
  try {
    await navigator.clipboard.writeText(text);
    return 'downloaded-copied';
  } catch {
    return 'downloaded';
  }
}
