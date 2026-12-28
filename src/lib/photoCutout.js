// Photo handling for the receipt card. Everything runs in the browser:
// the photo is never uploaded anywhere. The background is lifted with a
// border flood-fill (the classic "magic wand from the edges"), the result
// is trimmed, and the receipt fits it into a fixed-size frame — so a tall
// portrait photo and a wide one produce exactly the same receipt size.

/** Fit an image of `aspect` (w/h) inside a box, keeping the whole image. */
export function fitWithin(aspect, boxW, boxH) {
  if (!aspect || aspect <= 0) return { w: boxW, h: boxH };
  const boxAspect = boxW / boxH;
  if (aspect >= boxAspect) return { w: boxW, h: boxW / aspect };
  return { w: boxH * aspect, h: boxH };
}

/**
 * Source rectangle for filling a box with an image (cover crop). Portrait
 * photos are cropped from the upper part, where the face usually is, so
 * the receipt frame never cuts the head off.
 */
export function coverCrop(imgW, imgH, boxW, boxH) {
  const scale = Math.max(boxW / imgW, boxH / imgH);
  const sw = boxW / scale;
  const sh = boxH / scale;
  const sx = (imgW - sw) / 2;
  const spareY = imgH - sh;
  const sy = imgH > imgW ? spareY * 0.18 : spareY / 2;
  return { sx, sy, sw, sh };
}

function colorDistance(data, i, j) {
  const dr = data[i] - data[j];
  const dg = data[i + 1] - data[j + 1];
  const db = data[i + 2] - data[j + 2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Flood-fill background removal from the image borders. A pixel joins the
 * background when it is close in colour to the background pixel it was
 * reached from, so gradients (walls, sky, stall lights) still lift away
 * while the person — a colour cliff away — stays. Returns the fraction of
 * pixels removed, or 0 when the result looks wrong and should be dropped.
 */
export function removeBackground(imageData) {
  const { data, width, height } = imageData;
  const total = width * height;
  const removed = new Uint8Array(total);
  const queue = [];
  // The background colour is the dominant colour along the borders. Only
  // border pixels near that colour seed the flood — a person touching the
  // edge of the frame (every selfie does) must never seed their own removal.
  const borderPixels = [];
  for (let x = 0; x < width; x += 1) { borderPixels.push(x); borderPixels.push((height - 1) * width + x); }
  for (let y = 0; y < height; y += 1) { borderPixels.push(y * width); borderPixels.push(y * width + width - 1); }
  const bins = new Map();
  borderPixels.forEach((p) => {
    const key = [0, 1, 2].map((c) => Math.round(data[p * 4 + c] / 32)).join(',');
    const bin = bins.get(key) || { count: 0, r: 0, g: 0, b: 0 };
    bin.count += 1;
    bin.r += data[p * 4]; bin.g += data[p * 4 + 1]; bin.b += data[p * 4 + 2];
    bins.set(key, bin);
  });
  const dominant = [...bins.values()].sort((a, b) => b.count - a.count)[0];
  const bg = [dominant.r / dominant.count, dominant.g / dominant.count, dominant.b / dominant.count];
  const distToBg = (p) => Math.hypot(
    data[p * 4] - bg[0], data[p * 4 + 1] - bg[1], data[p * 4 + 2] - bg[2],
  );
  borderPixels.forEach((p) => {
    if (!removed[p] && distToBg(p) < 64) {
      removed[p] = 1;
      queue.push(p);
    }
  });
  if (queue.length < borderPixels.length * 0.08) return 0;

  const borderCount = queue.length;
  let removedCount = queue.length;
  let head = 0;
  while (head < queue.length) {
    const p = queue[head];
    head += 1;
    const x = p % width;
    const y = (p / width) | 0;
    const neighbours = [
      x > 0 ? p - 1 : -1,
      x < width - 1 ? p + 1 : -1,
      y > 0 ? p - width : -1,
      y < height - 1 ? p + width : -1,
    ];
    neighbours.forEach((n) => {
      if (n < 0 || removed[n]) return;
      if (colorDistance(data, p * 4, n * 4) < 34 && distToBg(n) < 118) {
        removed[n] = 1;
        removedCount += 1;
        queue.push(n);
      }
    });
  }

  const fraction = removedCount / total;
  // Too little lifted beyond the border ring itself means a busy
  // background; too much means the flood ate the subject. Either way the
  // framed original looks better.
  if ((removedCount - borderCount) / total < 0.04 || fraction > 0.84) return 0;

  for (let p = 0; p < total; p += 1) {
    if (removed[p]) {
      data[p * 4 + 3] = 0;
    } else {
      // Soften the cut edge so it sits cleanly on the card.
      const x = p % width;
      const y = (p / width) | 0;
      const nearEdge = (x > 0 && removed[p - 1]) || (x < width - 1 && removed[p + 1])
        || (y > 0 && removed[p - width]) || (y < height - 1 && removed[p + width]);
      if (nearEdge) data[p * 4 + 3] = Math.round(data[p * 4 + 3] * 0.55);
    }
  }
  return fraction;
}

function trimCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let minX = width; let minY = height; let maxX = -1; let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return canvas;
  const pad = 6;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d').drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/**
 * Turn a captured/uploaded photo into a receipt-ready cutout.
 * Returns { image (canvas), width, height, aspect, cutout }.
 */
export function processPhotoImage(img) {
  const maxSide = 680;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  canvas.height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  let cutout = false;
  try {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const fraction = removeBackground(imageData);
    if (fraction > 0) {
      ctx.putImageData(imageData, 0, 0);
      cutout = true;
    }
  } catch {
    // If pixel access fails, the framed original is still a fine receipt.
  }

  const finalCanvas = cutout ? trimCanvas(canvas) : canvas;
  return {
    image: finalCanvas,
    width: finalCanvas.width,
    height: finalCanvas.height,
    aspect: finalCanvas.width / finalCanvas.height,
    cutout,
  };
}

export function loadPhotoFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(processPhotoImage(img));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that photo.'));
    };
    img.src = url;
  });
}
