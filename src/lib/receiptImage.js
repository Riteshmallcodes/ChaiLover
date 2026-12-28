// Draws the daily receipt as a shareable PNG on a canvas.
// 1080px wide so it stays sharp on WhatsApp and Instagram.
// Every receipt takes one of twenty built-in designs at random (see
// receiptDesigns.js) and, when the user adds a photo, the cut-out photo
// sits in the design's frame. The card size is fixed by the layout alone —
// a portrait photo and a landscape photo give the same size receipt,
// because the photo is always fitted into the same fixed frame box.

import { designById } from './receiptDesigns.js';
import { coverCrop, fitWithin } from './photoCutout.js';

const W = 1080;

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

function framePath(ctx, shape, x, y, w, h) {
  ctx.beginPath();
  if (shape === 'circle' || shape === 'oval') {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (shape === 'arch') {
    const r = w / 2;
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.arc(x + r, y + r, r, Math.PI, 0);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
  } else if (shape === 'hex') {
    const pts = [[0.5, 0], [1, 0.22], [1, 0.78], [0.5, 1], [0, 0.78], [0, 0.22]];
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(x + px * w, y + py * h);
      else ctx.lineTo(x + px * w, y + py * h);
    });
    ctx.closePath();
  } else if (shape === 'blob') {
    ctx.moveTo(x + w * 0.5, y);
    ctx.bezierCurveTo(x + w * 0.95, y + h * 0.02, x + w, y + h * 0.45, x + w * 0.9, y + h * 0.78);
    ctx.bezierCurveTo(x + w * 0.8, y + h * 1.02, x + w * 0.3, y + h, x + w * 0.14, y + h * 0.86);
    ctx.bezierCurveTo(x - w * 0.02, y + h * 0.68, x + w * 0.02, y + h * 0.3, x + w * 0.2, y + h * 0.12);
    ctx.bezierCurveTo(x + w * 0.3, y + h * 0.02, x + w * 0.4, y, x + w * 0.5, y);
    ctx.closePath();
  } else if (shape === 'ticket') {
    const r = 26;
    const notch = 22;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h / 2 - notch);
    ctx.arc(x + w, y + h / 2, notch, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + h / 2 + notch);
    ctx.arc(x, y + h / 2, notch, Math.PI / 2, Math.PI * 1.5, true);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  } else {
    // rounded / squircle
    const r = shape === 'squircle' ? Math.min(w, h) * 0.32 : 36;
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}

// Photo box per layout. The box is fixed for the design, so the receipt
// height never depends on the photo's own shape.
function photoBox(layout, paperX, paperW, paperY) {
  if (layout === 'banner') return { x: paperX + 56, y: paperY + 44, w: paperW - 112, h: 372 };
  if (layout === 'badge') return { x: W / 2 - 185, y: paperY + 40, w: 370, h: 386 };
  if (layout === 'side') return { x: paperX + 64, y: paperY + 40, w: 392, h: 396 };
  return { x: W / 2 - 245, y: paperY + 40, w: 490, h: 396 }; // hero
}

function drawPhoto(ctx, photo, design, box) {
  const { x, y, w, h } = box;
  // Soft design-coloured shape behind the photo, a little larger than the
  // frame, so a transparent cut-out sits on the card instead of floating.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 12;
  framePath(ctx, design.frame, x - 10, y - 10, w + 20, h + 20);
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, design.badge);
  grad.addColorStop(1, design.accent2);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  ctx.save();
  if (photo.cutout) {
    // Whole person, fitted inside the fixed box whatever the aspect is.
    const fit = fitWithin(photo.aspect, w, h);
    const dx = x + (w - fit.w) / 2;
    const dy = y + (h - fit.h); // feet on the frame's base line
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(photo.image, dx, dy, fit.w, fit.h);
  } else {
    // Background could not be lifted: cover-crop inside the frame shape,
    // biased to the top so faces stay in.
    framePath(ctx, design.frame, x, y, w, h);
    ctx.clip();
    const crop = coverCrop(photo.width, photo.height, w, h);
    ctx.drawImage(photo.image, crop.sx, crop.sy, crop.sw, crop.sh, x, y, w, h);
  }
  ctx.restore();

  // Frame outline on top, hiding any rough cut edge.
  ctx.save();
  framePath(ctx, design.frame, x, y, w, h);
  ctx.strokeStyle = design.accent;
  ctx.lineWidth = 6;
  ctx.stroke();
  framePath(ctx, design.frame, x - 16, y - 16, w + 32, h + 32);
  ctx.strokeStyle = design.accent2;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 3;
  ctx.setLineDash([4, 14]);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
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
 *         design (id or design object), photo (processed photo or null) }
 * Returns a Promise<Blob>. Height depends only on the row count and
 * whether a photo is present — never on the photo's aspect.
 */
export function createReceiptImage(data) {
  const design = typeof data.design === 'string' || !data.design
    ? designById(data.design)
    : data.design;
  const photo = data.photo || null;
  const rows = (data.rows || []).filter((r) => r.count > 0);
  const rowHeight = 74;
  const paperX = 90;
  const paperW = W - paperX * 2;
  const contentX = paperX + 70;
  const contentW = paperW - 140;
  const headerH = photo ? 612 : 430;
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

  if (photo) {
    const box = photoBox(design.layout, paperX, paperW, paperY);
    drawPhoto(ctx, photo, design, box);
    if (design.layout === 'side') {
      drawKulhad(ctx, paperX + paperW - 205, paperY + 250, 1.05, design);
    }
    ctx.fillStyle = design.ink;
    ctx.font = '800 72px Sora, Inter, sans-serif';
    ctx.fillText('CHAI LOVER', W / 2, paperY + 512);
    ctx.fillStyle = design.accent;
    ctx.font = '700 34px Inter, sans-serif';
    ctx.fillText('DAILY RECEIPT', W / 2, paperY + 566);
  } else {
    drawKulhad(ctx, W / 2, paperY + 196, 0.92, design);
    ctx.fillStyle = design.ink;
    ctx.font = '800 76px Sora, Inter, sans-serif';
    ctx.fillText('CHAI LOVER', W / 2, paperY + 330);
    ctx.fillStyle = design.accent;
    ctx.font = '700 34px Inter, sans-serif';
    ctx.fillText('DAILY RECEIPT', W / 2, paperY + 386);
  }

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
