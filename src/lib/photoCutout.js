// Photo handling for the receipt card. Everything runs in the browser:
// the photo is never uploaded anywhere and its background is never
// removed — the photo goes behind the whole receipt (Cinema Gradient),
// cover-cropped to the fixed 1080x1526 card, so a tall portrait photo
// and a wide one produce exactly the same receipt size.

/**
 * Source rectangle for filling a box with an image (cover crop). Portrait
 * photos are cropped from the upper part, where the face usually is, so
 * the receipt never cuts the head off. Landscape photos crop from the
 * centre, keeping the subject in the middle of the card.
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

/**
 * Turn a captured/uploaded photo into a receipt-ready image. The photo is
 * kept exactly as it is — no background removal, no cut-out — only scaled
 * down enough to stay sharp behind the 1080px-wide receipt.
 * Returns { image (canvas), width, height, aspect }.
 */
export function processPhotoImage(img) {
  const maxSide = 1600;
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(srcW * scale));
  canvas.height = Math.max(1, Math.round(srcH * scale));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return {
    image: canvas,
    width: canvas.width,
    height: canvas.height,
    aspect: canvas.width / canvas.height,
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
