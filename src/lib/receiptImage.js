// Draws the daily receipt as a shareable PNG on a canvas.
// 1080px wide so it stays sharp on WhatsApp and Instagram.
// Thermal-print look: cream paper, torn edges, dashed lines, amber ink.

const W = 1080;
const PAPER = '#fff8ec';
const INK = '#2b1d0e';
const MUTED = '#8a7458';
const AMBER = '#c97b12';
const TERRACOTTA = '#c4622d';
const GREEN = '#3f8a4f';
const SLATE = '#141c28';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function dashedLine(ctx, x1, x2, y) {
  ctx.save();
  ctx.strokeStyle = '#d8c6a4';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function tornEdge(ctx, x, y, w, up) {
  // Zig-zag paper edge, like a receipt torn off the roll.
  ctx.beginPath();
  const teeth = 36;
  const step = w / teeth;
  ctx.moveTo(x, y);
  for (let i = 1; i <= teeth; i += 1) {
    ctx.lineTo(x + step * (i - 0.5), y + (up ? -16 : 16));
    ctx.lineTo(x + step * i, y);
  }
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
}

function drawKulhad(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // Steam curls.
  ctx.strokeStyle = 'rgba(201,123,18,0.75)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  [-34, 0, 34].forEach((dx) => {
    ctx.beginPath();
    ctx.moveTo(dx, -86);
    ctx.bezierCurveTo(dx - 16, -112, dx + 16, -128, dx, -156);
    ctx.stroke();
  });
  // Clay cup.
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
  // Rim and chai surface.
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
  // Saucer.
  ctx.beginPath();
  ctx.ellipse(0, 74, 96, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#c06a38';
  ctx.fill();
  ctx.restore();
}

/**
 * Build the receipt PNG.
 * data: { name, dateLabel, rows: [{label, count, amount}], total,
 *         totalAmount, title, mood, streakDays, goal }
 * Returns a Promise<Blob>.
 */
export function createReceiptImage(data) {
  const rows = (data.rows || []).filter((r) => r.count > 0);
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

  // Slate backdrop with a soft amber glow behind the paper.
  ctx.fillStyle = SLATE;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 340, 60, W / 2, 340, 640);
  glow.addColorStop(0, 'rgba(240,168,50,0.30)');
  glow.addColorStop(1, 'rgba(240,168,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Paper.
  const paperY = 90;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = PAPER;
  ctx.fillRect(paperX, paperY, paperW, paperH);
  ctx.restore();
  tornEdge(ctx, paperX, paperY, paperW, true);
  tornEdge(ctx, paperX, paperY + paperH, paperW, false);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Header: kulhad, name, date.
  drawKulhad(ctx, W / 2, paperY + 196, 0.92);
  ctx.fillStyle = INK;
  ctx.font = '800 76px Fraunces, Georgia, serif';
  ctx.fillText('CHAI LOVER', W / 2, paperY + 330);
  ctx.fillStyle = AMBER;
  ctx.font = '700 34px Outfit, sans-serif';
  ctx.fillText('DAILY RECEIPT', W / 2, paperY + 386);

  let y = paperY + headerH + 26;
  ctx.fillStyle = MUTED;
  ctx.font = '500 36px Outfit, sans-serif';
  const who = data.name ? `${data.name}  ·  ${data.dateLabel}` : data.dateLabel;
  ctx.fillText(who, W / 2, y);
  y += 52;
  dashedLine(ctx, contentX, contentX + contentW, y);
  y += 58;

  // Item rows.
  ctx.font = '600 42px ui-monospace, Menlo, monospace';
  if (rows.length === 0) {
    ctx.fillStyle = MUTED;
    ctx.fillText('No chai yet today', W / 2, y + 10);
    y += rowHeight;
  } else {
    rows.forEach((row) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = INK;
      ctx.fillText(`${row.label} x ${row.count}`, contentX, y);
      ctx.textAlign = 'right';
      ctx.fillText(`Rs ${row.amount}`, contentX + contentW, y);
      y += rowHeight;
    });
  }

  dashedLine(ctx, contentX, contentX + contentW, y - 22);
  y += 44;

  // Total.
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '800 52px Outfit, sans-serif';
  ctx.fillText(`Total · ${data.total} chai`, contentX, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = AMBER;
  ctx.fillText(`Rs ${data.totalAmount}`, contentX + contentW, y);
  y += 92;

  // Title badge.
  const badgeText = data.title || '';
  ctx.font = '800 44px Fraunces, Georgia, serif';
  const badgeW = Math.min(contentW, ctx.measureText(badgeText).width + 110);
  roundedRect(ctx, W / 2 - badgeW / 2, y - 44, badgeW, 88, 44);
  ctx.fillStyle = '#fbeed3';
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a86408';
  ctx.fillText(badgeText, W / 2, y + 2);
  y += 108;

  // Mood, streak, goal.
  ctx.fillStyle = INK;
  const facts = [
    `Mood: ${data.mood}`,
    data.streakDays > 0 ? `${data.streakDays}-day streak` : 'Streak starts today',
    data.goal ? `Goal: ${data.goal} cups` : null,
  ].filter(Boolean);
  const factsText = facts.join('   ·   ');
  let factsSize = 40;
  ctx.font = `600 ${factsSize}px Outfit, sans-serif`;
  while (ctx.measureText(factsText).width > contentW && factsSize > 26) {
    factsSize -= 2;
    ctx.font = `600 ${factsSize}px Outfit, sans-serif`;
  }
  ctx.fillText(factsText, W / 2, y);
  y += 84;

  dashedLine(ctx, contentX, contentX + contentW, y - 20);
  y += 40;
  ctx.fillStyle = MUTED;
  ctx.font = '500 34px Outfit, sans-serif';
  ctx.fillText('Count your chai, keep your streak', W / 2, y);
  y += 58;
  ctx.fillStyle = TERRACOTTA;
  ctx.font = '700 38px Outfit, sans-serif';
  ctx.fillText('riteshmallcodes.github.io/ChaiLover', W / 2, y);

  // Small green leaf dots either side of the footer line.
  ctx.fillStyle = GREEN;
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
      // Fall through to download if sharing failed for another reason.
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
