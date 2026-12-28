import test from 'node:test';
import assert from 'node:assert/strict';
import { RECEIPT_DESIGNS, pickRandomDesign, designById } from '../src/lib/receiptDesigns.js';
import { coverCrop, fitWithin, removeBackground } from '../src/lib/photoCutout.js';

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

test('portrait and landscape photos fit the same fixed frame box', () => {
  const box = { w: 490, h: 396 };
  const portrait = fitWithin(0.5, box.w, box.h);
  const landscape = fitWithin(1.8, box.w, box.h);
  const square = fitWithin(1, box.w, box.h);
  [portrait, landscape, square].forEach((fit) => {
    assert.ok(fit.w <= box.w + 0.001);
    assert.ok(fit.h <= box.h + 0.001);
  });
  // Portrait is height-bound, landscape is width-bound: same box either way.
  assert.equal(portrait.h, box.h);
  assert.equal(landscape.w, box.w);
});

test('cover crop keeps the top of a portrait photo', () => {
  const crop = coverCrop(600, 1200, 490, 396);
  assert.ok(crop.sy < 1200 * 0.2, 'crop starts near the top, face stays in');
  assert.ok(Math.abs(crop.sw / crop.sh - 490 / 396) < 0.001);
  const wide = coverCrop(1600, 900, 490, 396);
  assert.ok(Math.abs(wide.sw / wide.sh - 490 / 396) < 0.001);
});

test('background flood-fill lifts a plain backdrop and keeps the subject', () => {
  const width = 60;
  const height = 80;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      // Subject touches the bottom edge, like a real selfie.
      const subject = x > 18 && x < 42 && y > 14;
      // Wall with a gentle gradient behind a dark subject.
      data[i] = subject ? 60 : 225 - y;
      data[i + 1] = subject ? 40 : 215 - y;
      data[i + 2] = subject ? 90 : 195 - y;
      data[i + 3] = 255;
    }
  }
  const fraction = removeBackground({ data, width, height });
  assert.ok(fraction > 0.3 && fraction < 0.84);
  const cornerAlpha = data[3];
  const subjectAlpha = data[(40 * width + 30) * 4 + 3];
  assert.equal(cornerAlpha, 0);
  assert.equal(subjectAlpha, 255);
});

test('background removal refuses a busy photo instead of eating it', () => {
  const width = 40;
  const height = 40;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let p = 0; p < width * height; p += 1) {
    // Checkerboard: no flood can spread, so nothing should be removed.
    const x = p % width;
    const y = Math.floor(p / width);
    const dark = (x + y) % 2 === 0;
    data[p * 4] = dark ? 10 : 245;
    data[p * 4 + 1] = dark ? 10 : 245;
    data[p * 4 + 2] = dark ? 10 : 245;
    data[p * 4 + 3] = 255;
  }
  assert.equal(removeBackground({ data, width, height }), 0);
  assert.equal(data[3], 255);
});
