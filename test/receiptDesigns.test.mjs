import test from 'node:test';
import assert from 'node:assert/strict';
import { RECEIPT_DESIGNS, pickRandomDesign, designById } from '../src/lib/receiptDesigns.js';
import { coverCrop } from '../src/lib/photoCutout.js';
import { cinemaReceiptLayout, PHOTO_RECEIPT_WIDTH, PHOTO_RECEIPT_HEIGHT } from '../src/lib/receiptImage.js';

test('there are exactly twenty receipt designs, all complete', () => {
  assert.equal(RECEIPT_DESIGNS.length, 20);
  const ids = new Set(RECEIPT_DESIGNS.map((d) => d.id));
  assert.equal(ids.size, 20);
  RECEIPT_DESIGNS.forEach((d) => {
    ['bg', 'paper', 'ink', 'muted', 'accent', 'accent2', 'badge', 'pattern', 'frame', 'layout']
      .forEach((key) => assert.ok(d[key], `${d.id} missing ${key}`));
  });
});

test('random design never repeats the previous one and covers all twenty', () => {
  let seed = 42;
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const seen = new Set();
  let prev = null;
  for (let i = 0; i < 600; i += 1) {
    const design = pickRandomDesign(prev, random);
    assert.notEqual(design.id, prev);
    seen.add(design.id);
    prev = design.id;
  }
  assert.equal(seen.size, 20);
  assert.equal(designById('no-such-design').id, RECEIPT_DESIGNS[0].id);
});

test('photo receipt is always 1080x1526, whatever the rows', () => {
  assert.equal(PHOTO_RECEIPT_WIDTH, 1080);
  assert.equal(PHOTO_RECEIPT_HEIGHT, 1526);
  [0, 1, 2, 3, 4].forEach((n) => {
    const layout = cinemaReceiptLayout(n);
    assert.equal(layout.width, 1080);
    assert.equal(layout.height, 1526);
    assert.equal(layout.rowYs.length, Math.max(1, n));
    // Text block stays on the card and in order, face area stays clear.
    assert.ok(layout.dailyY > 560, 'daily label below the face area');
    assert.ok(layout.dailyY < layout.nameY);
    assert.ok(layout.nameY < layout.rowsTopDashedY);
    assert.ok(layout.rowYs[layout.rowYs.length - 1] < layout.rowsBottomDashedY);
    assert.ok(layout.rowsBottomDashedY < layout.totalY);
    assert.ok(layout.totalY < layout.badgeY);
    assert.ok(layout.badgeY < layout.moodY);
    assert.ok(layout.urlY < layout.height - 30);
  });
});

test('cover crop fills the whole card and keeps the face in', () => {
  const card = { w: PHOTO_RECEIPT_WIDTH, h: PHOTO_RECEIPT_HEIGHT };
  // Tall portrait: cropped from the upper part, face stays in.
  const portrait = coverCrop(900, 1600, card.w, card.h);
  assert.ok(portrait.sy < 1600 * 0.2, 'crop starts near the top, face stays in');
  assert.ok(Math.abs(portrait.sw / portrait.sh - card.w / card.h) < 0.001);
  // Landscape: full height used, sides cropped from the centre.
  const wide = coverCrop(1600, 900, card.w, card.h);
  assert.equal(wide.sh, 900);
  assert.ok(Math.abs(wide.sw / wide.sh - card.w / card.h) < 0.001);
  assert.ok(Math.abs(wide.sx - (1600 - wide.sw) / 2) < 0.001);
  // Square selfie also fills the card.
  const square = coverCrop(1000, 1000, card.w, card.h);
  assert.ok(Math.abs(square.sw / square.sh - card.w / card.h) < 0.001);
});
