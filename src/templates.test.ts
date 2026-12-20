import { expect, test } from 'vitest';
import { canvasSize, coverCrop, MAX_SLIDES } from './model';
import { fromTemplate, TEMPLATES } from './templates';

test('there are exactly 20 templates with unique names', () => {
  expect(TEMPLATES).toHaveLength(20);
  expect(new Set(TEMPLATES.map(t => t.name)).size).toBe(20);
});

test.each(TEMPLATES.map(t => [t.name, t] as const))('%s builds a valid project', (_, t) => {
  const p = fromTemplate(t);
  expect(p.slides).toBeGreaterThanOrEqual(1);
  expect(p.slides).toBeLessThanOrEqual(MAX_SLIDES);
  expect(p.layers.some(l => l.type === 'photo' && l.blobId === '')).toBe(true); // has photo slots
  const { w, h } = canvasSize(p);
  for (const l of p.layers) {
    // every layer is at least partly on the canvas
    expect(l.x).toBeLessThan(w);
    expect(l.x + l.width).toBeGreaterThan(0);
    expect(l.y).toBeLessThan(h);
  }
});

test('fromTemplate gives fresh ids every time', () => {
  const a = fromTemplate(TEMPLATES[0]), b = fromTemplate(TEMPLATES[0]);
  expect(a.id).not.toBe(b.id);
  expect(a.layers[0].id).not.toBe(b.layers[0].id);
});

test('coverCrop fills a frame without distortion, centered', () => {
  // 4000x2000 photo into a square frame: crop the middle 2000x2000
  expect(coverCrop(4000, 2000, 500, 500)).toEqual({ x: 1000, y: 0, width: 2000, height: 2000 });
  // tall photo into a wide frame: crop the middle band
  expect(coverCrop(1000, 3000, 1000, 500)).toEqual({ x: 0, y: 1250, width: 1000, height: 500 });
});
