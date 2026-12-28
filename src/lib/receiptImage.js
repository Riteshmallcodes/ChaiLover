// Draws the daily receipt as a shareable PNG on a canvas.
// 1080px wide so it stays sharp on WhatsApp and Instagram.
// With a photo, the receipt is always the Cinema Gradient design: the
// photo fills the whole card behind a black gradient that rises from the
// bottom, and the receipt text sits straight on the photo. The photo is
// never cut out and its background is never removed. The card is always
// 1080x1526 — a portrait photo and a landscape photo give the same size
// receipt, because the photo is cover-cropped to the fixed card.
// Without a photo, the receipt takes one of twenty built-in designs at
// random (see receiptDesigns.js) on torn paper.

import { designById } from './receiptDesigns.js';
import { coverCrop } from './photoCutout.js';

const W = 1080;
export const PHOTO_RECEIPT_WIDTH = 1080;
export const PHOTO_RECEIPT_HEIGHT = 1526;

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function dashedLine(ctx, x1, x2, y, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function tornEdge(ctx, x, y, w, up, color) {
  ctx.beginPath();
  const teeth = 36;
  const step = w / teeth;
  ctx.moveTo(x, y);
  for (let i = 1; i <= teeth; i += 1) {
    ctx.lineTo(x + step * (i - 0.5), y + (up ? -16 : 16));
    ctx.lineTo(x + step * i, y);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawPattern(ctx, pattern, w, h, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (pattern === 'dots' || pattern === 'stars' || pattern === 'confetti') {
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 173) % 100) / 100 * w;
      const y = ((i * 311) % 100) / 100 * h;
      ctx.globalAlpha = 0.1 + ((i * 37) % 10) / 60;
      ctx.beginPath();
      if (pattern === 'confetti') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(i * 0.7);
        ctx.fillRect(-14, -4, 28, 8);
        ctx.restore();
      } else {
        ctx.arc(x, y, pattern === 'stars' ? 4 : 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'stripes' || pattern === 'grid' || pattern === 'checks') {
    ctx.globalAlpha = 0.09;
    ctx.lineWidth = 10;
    for (let x = -h; x < w + h; x += 74) {
      ctx.beginPath();
      if (pattern === 'stripes') { ctx.moveTo(x, h); ctx.lineTo(x + h * 0.5, 0); } else { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      ctx.stroke();
    }
    if (pattern !== 'stripes') {
      for (let y = 0; y < h; y += 74) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    }
  } else if (pattern === 'waves' || pattern === 'leaves') {
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = 6;
    for (let row = 0; row < 12; row += 1) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = row * (h / 11) + Math.sin(x / 90 + row) * 16;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (pattern === 'leaves') {
      for (let i = 0; i < 26; i += 1) {
        const x = ((i * 211) % 100) / 100 * w;
        const y = ((i * 157) % 100) / 100 * h;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(i * 0.9);
        ctx.globalAlpha = 0.16;
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  } else if (pattern === 'rays') {
    ctx.globalAlpha = 0.1;
    ctx.translate(w / 2, -120);
    for (let i = 0; i < 18; i += 1) {
      ctx.save();
      ctx.rotate((i / 18) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-34, h);
      ctx.lineTo(34, h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (pattern === 'rings') {
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = 7;
    [[120, 140], [w - 110, 220], [150, h - 160], [w - 140, h - 120]].forEach(([cx, cy]) => {
      [46, 86, 126].forEach((r) => {
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      });
    });
  }
  ctx.restore();
}

/**
 * Layout of the Cinema Gradient photo receipt. The card size is fixed;
 * more chai rows only move the text block up and tighten the row spacing,
 * so the receipt is 1080x1526 whatever the photo shape or row count.
 */
export function cinemaReceiptLayout(rowCount) {
  const n = Math.max(1, Math.min(4, rowCount || 1));
  const rowHeight = n <= 1 ? 74 : n === 2 ? 66 : 58;
  const badgeY = 1250;
  const totalY = 1160;
  const rowsBottomDashedY = 1096;
  const lastRowY = rowsBottomDashedY - 64;
  const rowYs = Array.from({ length: n }, (_, i) => lastRowY - (n - 1 - i) * rowHeight);
  const rowsTopDashedY = rowYs[0] - 60;
  const nameY = rowsTopDashedY - 54;
  const dailyY = nameY - 66;
  return {
    width: PHOTO_RECEIPT_WIDTH,
    height: PHOTO_RECEIPT_HEIGHT,
    rowHeight,
    rowYs,
    dailyY,
    nameY,
    rowsTopDashedY,
    rowsBottomDashedY,
    totalY,
    badgeY,
    moodY: 1352,
    footerDashedY: 1404,
    urlY: 1460,
  };
}

function cinemaText(ctx, text, x, y) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 2;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// Cinema Gradient: photo behind the whole receipt, black gradient rising
// from the bottom, receipt text straight on the photo.
function drawCinemaReceipt(ctx, data, rows) {
  const H = PHOTO_RECEIPT_HEIGHT;
  const photo = data.photo;
  const layout = cinemaReceiptLayout(rows.length);
  const contentX = 110;
  const contentW = W - contentX * 2;
  const amber = '#f5a623';
  const cream = 'rgba(255,242,222,0.92)';

  // The photo, exactly as taken, filling the whole card. Cover-crop is
  // biased to the top of portrait photos so the face stays in the clear
  // upper half, above the gradient and the text.
  ctx.fillStyle = '#17110b';
  ctx.fillRect(0, 0, W, H);
  const crop = coverCrop(photo.width, photo.height, W, H);
  ctx.drawImage(photo.image, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, W, H);

  // Black gradient from the bottom. It starts above the text block (higher
  // when there are more rows) and is near-solid where the text sits, so
  // every line stays readable on any photo.
  const gradTop = Math.max(0, layout.dailyY - 190);
  const grad = ctx.createLinearGradient(0, gradTop, 0, H);
  grad.addColorStop(0, 'rgba(5,3,2,0)');
  grad.addColorStop(0.38, 'rgba(5,3,2,0.55)');
  grad.addColorStop(0.68, 'rgba(5,3,2,0.88)');
  grad.addColorStop(1, 'rgba(5,3,2,0.97)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, gradTop, W, H - gradTop);
  // A whisper of shade at the very top so the brand pill always reads.
  const topGrad = ctx.createLinearGradient(0, 0, 0, 190);
  topGrad.addColorStop(0, 'rgba(5,3,2,0.34)');
  topGrad.addColorStop(1, 'rgba(5,3,2,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 190);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Brand pill, top-left.
  ctx.font = '800 40px Sora, Inter, sans-serif';
  const pillText = 'CHAI LOVER';
  const pillW = ctx.measureText(pillText).width + 92;
  roundedRect(ctx, 48, 44, pillW, 78, 39);
  ctx.fillStyle = 'rgba(12,9,6,0.88)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(pillText, 48 + pillW / 2, 85);

  // Receipt text on the gradient.
  ctx.fillStyle = amber;
  ctx.font = '800 40px Sora, Inter, sans-serif';
  try { ctx.letterSpacing = '14px'; } catch { /* older canvas: plain text */ }
  cinemaText(ctx, 'DAILY RECEIPT', W / 2 + 7, layout.dailyY);
  try { ctx.letterSpacing = '0px'; } catch { /* ignore */ }

  ctx.fillStyle = cream;
  ctx.font = '500 38px Inter, sans-serif';
  const who = data.name ? `${data.name}  ·  ${data.dateLabel}` : data.dateLabel;
  cinemaText(ctx, who, W / 2, layout.nameY);

  dashedLine(ctx, contentX, contentX + contentW, layout.rowsTopDashedY, cream);

  const rowFont = rows.length > 2 ? 38 : 42;
  ctx.font = `600 ${rowFont}px Inter, sans-serif`;
  if (rows.length === 0) {
    ctx.fillStyle = cream;
    cinemaText(ctx, 'No chai yet today', W / 2, layout.rowYs[0]);
  } else {
    rows.forEach((row, i) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      cinemaText(ctx, `${row.label} x ${row.count}`, contentX, layout.rowYs[i]);
      ctx.textAlign = 'right';
      cinemaText(ctx, `Rs ${row.amount}`, contentX + contentW, layout.rowYs[i]);
    });
  }

  dashedLine(ctx, contentX, contentX + contentW, layout.rowsBottomDashedY, cream);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px Inter, sans-serif';
  cinemaText(ctx, `Total · ${data.total} chai`, contentX, layout.totalY);
  ctx.textAlign = 'right';
  ctx.fillStyle = amber;
  cinemaText(ctx, `Rs ${data.totalAmount}`, contentX + contentW, layout.totalY);

  const badgeText = data.title || '';
  ctx.font = '800 44px Sora, Inter, sans-serif';
  const badgeW = Math.min(contentW, ctx.measureText(badgeText).width + 120);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  roundedRect(ctx, W / 2 - badgeW / 2, layout.badgeY - 44, badgeW, 88, 44);
  ctx.fillStyle = amber;
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2a1a05';
  ctx.fillText(badgeText, W / 2, layout.badgeY + 2);

  ctx.fillStyle = '#ffffff';
  const facts = [
    `Mood: ${data.mood}`,
    data.streakDays > 0 ? `${data.streakDays}-day streak` : 'Streak starts today',
    data.goal ? `Goal: ${data.goal} cups` : null,
  ].filter(Boolean);
  const factsText = facts.join('   ·   ');
  let factsSize = 40;
  ctx.font = `600 ${factsSize}px Inter, sans-serif`;
  while (ctx.measureText(factsText).width > contentW && factsSize > 26) {
    factsSize -= 2;
    ctx.font = `600 ${factsSize}px Inter, sans-serif`;
  }
  cinemaText(ctx, factsText, W / 2, layout.moodY);

  dashedLine(ctx, contentX, contentX + contentW, layout.footerDashedY, cream);
  ctx.fillStyle = amber;
  ctx.font = '700 40px Inter, sans-serif';
  cinemaText(ctx, 'riteshmallcodes.github.io/ChaiLover', W / 2, layout.urlY);
}

function drawKulhad(ctx, cx, cy, scale, design) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = design.accent;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  [-34, 0, 34].forEach((dx) => {
    ctx.beginPath();
    ctx.moveTo(dx, -86);
    ctx.bezierCurveTo(dx - 16, -112, dx + 16, -128, dx, -156);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  const grad = ctx.createLinearGradient(-78, -70, 78, 60);
  grad.addColorStop(0, '#a34f24');
  grad.addColorStop(0.5, '#d97c42');
  grad.addColorStop(1, '#8a4520');
  ctx.beginPath();
  ctx.moveTo(-78, -70);
  ctx.bezierCurveTo(-74, -6, -52, 44, -38, 62);
  ctx.lineTo(38, 62);
  ctx.bezierCurveTo(52, 44, 74, -6, 78, -70);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -70, 78, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#8a4520';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -72, 64, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d18a2e';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-18, -75, 20, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,244,214,0.8)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 74, 96, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#c06a38';
  ctx.fill();
  ctx.restore();
}

/**
 * Build the receipt PNG.
 * data: { name, dateLabel, rows: [{label, count, amount}], total,
 *         totalAmount, title, mood, streakDays, goal,
 *         design (id or design object, no-photo receipts only),
 *         photo (processed photo or null) }
 * Returns a Promise<Blob>. With a photo the card is always the fixed
 * 1080x1526 Cinema Gradient design; without one, height depends only on
 * the row count.
 */
export function createReceiptImage(data) {
  const design = typeof data.design === 'string' || !data.design
    ? designById(data.design)
    : data.design;
  const photo = data.photo || null;
  const rows = (data.rows || []).filter((r) => r.count > 0);

  if (photo) {
    const canvas = document.createElement('canvas');
    canvas.width = PHOTO_RECEIPT_WIDTH;
    canvas.height = PHOTO_RECEIPT_HEIGHT;
    drawCinemaReceipt(canvas.getContext('2d'), data, rows);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not create the receipt image.'));
      }, 'image/png');
    });
  }

  const rowHeight = 74;
  const paperX = 90;
  const paperW = W - paperX * 2;
  const contentX = paperX + 70;
  const contentW = paperW - 140;
  const headerH = 430;
  const rowsH = Math.max(1, rows.length) * rowHeight;
  const footerH = 660;
  const paperH = headerH + rowsH + footerH;
  const H = paperH + 180;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Design backdrop with its pattern and a soft glow behind the paper.
  ctx.fillStyle = design.bg;
  ctx.fillRect(0, 0, W, H);
  drawPattern(ctx, design.pattern, W, H, design.accent2);
  const glow = ctx.createRadialGradient(W / 2, 340, 60, W / 2, 340, 640);
  glow.addColorStop(0, 'rgba(240,168,50,0.26)');
  glow.addColorStop(1, 'rgba(240,168,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const paperY = 90;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = design.paper;
  ctx.fillRect(paperX, paperY, paperW, paperH);
  ctx.restore();
  tornEdge(ctx, paperX, paperY, paperW, true, design.paper);
  tornEdge(ctx, paperX, paperY + paperH, paperW, false, design.paper);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  drawKulhad(ctx, W / 2, paperY + 196, 0.92, design);
  ctx.fillStyle = design.ink;
  ctx.font = '800 76px Sora, Inter, sans-serif';
  ctx.fillText('CHAI LOVER', W / 2, paperY + 330);
  ctx.fillStyle = design.accent;
  ctx.font = '700 34px Inter, sans-serif';
  ctx.fillText('DAILY RECEIPT', W / 2, paperY + 386);

  let y = paperY + headerH + 26;
  ctx.fillStyle = design.muted;
  ctx.font = '500 36px Inter, sans-serif';
  const who = data.name ? `${data.name}  ·  ${data.dateLabel}` : data.dateLabel;
  ctx.fillText(who, W / 2, y);
  y += 52;
  dashedLine(ctx, contentX, contentX + contentW, y, design.muted);
  y += 58;

  ctx.font = '600 42px ui-monospace, Menlo, monospace';
  if (rows.length === 0) {
    ctx.fillStyle = design.muted;
    ctx.fillText('No chai yet today', W / 2, y + 10);
    y += rowHeight;
  } else {
    rows.forEach((row) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = design.ink;
      ctx.fillText(`${row.label} x ${row.count}`, contentX, y);
      ctx.textAlign = 'right';
      ctx.fillText(`Rs ${row.amount}`, contentX + contentW, y);
      y += rowHeight;
    });
  }

  dashedLine(ctx, contentX, contentX + contentW, y - 22, design.muted);
  y += 44;

  ctx.textAlign = 'left';
  ctx.fillStyle = design.ink;
  ctx.font = '800 52px Inter, sans-serif';
  ctx.fillText(`Total · ${data.total} chai`, contentX, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = design.accent;
  ctx.fillText(`Rs ${data.totalAmount}`, contentX + contentW, y);
  y += 92;

  const badgeText = data.title || '';
  ctx.font = '800 44px Sora, Inter, sans-serif';
  const badgeW = Math.min(contentW, ctx.measureText(badgeText).width + 110);
  roundedRect(ctx, W / 2 - badgeW / 2, y - 44, badgeW, 88, 44);
  ctx.fillStyle = design.badge;
  ctx.fill();
  ctx.strokeStyle = design.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = design.ink;
  ctx.fillText(badgeText, W / 2, y + 2);
  y += 108;

  ctx.fillStyle = design.ink;
  const facts = [
    `Mood: ${data.mood}`,
    data.streakDays > 0 ? `${data.streakDays}-day streak` : 'Streak starts today',
    data.goal ? `Goal: ${data.goal} cups` : null,
  ].filter(Boolean);
  const factsText = facts.join('   ·   ');
  let factsSize = 40;
  ctx.font = `600 ${factsSize}px Inter, sans-serif`;
  while (ctx.measureText(factsText).width > contentW && factsSize > 26) {
    factsSize -= 2;
    ctx.font = `600 ${factsSize}px Inter, sans-serif`;
  }
  ctx.fillText(factsText, W / 2, y);
  y += 84;

  dashedLine(ctx, contentX, contentX + contentW, y - 20, design.muted);
  y += 40;
  ctx.fillStyle = design.muted;
  ctx.font = '500 34px Inter, sans-serif';
  ctx.fillText('Count your chai, keep your streak', W / 2, y);
  y += 58;
  ctx.fillStyle = design.accent2;
  ctx.font = '700 38px Inter, sans-serif';
  ctx.fillText('riteshmallcodes.github.io/ChaiLover', W / 2, y);

  ctx.fillStyle = design.accent;
  [contentX + 10, contentX + contentW - 10].forEach((x) => {
    ctx.beginPath();
    ctx.ellipse(x, y - 58, 16, 8, x < W / 2 ? -0.6 : 0.6, 0, Math.PI * 2);
    ctx.fill();
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not create the receipt image.'));
    }, 'image/png');
  });
}

export function receiptFileName(dateLabel) {
  return `chai-lover-receipt-${String(dateLabel || '').replace(/[^0-9a-z-]/gi, '') || 'today'}.png`;
}

/** Save the receipt PNG to the device. */
export async function downloadReceiptImage(data) {
  const blob = await createReceiptImage(data);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = receiptFileName(data.dateLabel);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return blob;
}

/**
 * Share the receipt PNG through the phone share sheet when the browser
 * supports file sharing; otherwise download it. Returns 'shared',
 * 'downloaded' or 'cancelled'.
 */
export async function shareReceiptImage(data) {
  const blob = await createReceiptImage(data);
  const file = new File([blob], receiptFileName(data.dateLabel), { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'My Chai Lover receipt',
        text: `${data.total} chai today. Count yours at riteshmallcodes.github.io/ChaiLover`,
      });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
