import { expect, test } from 'vitest';
import { canvasSize, coverCrop, MAX_SLIDES } from './model';
import { SCENES } from './scenes';
import { fromTemplate, photoCount, searchTemplates, TEMPLATES } from './templates';

test('116 templates: 20 basics + 96 across 16 categories of 6, unique names', () => {
  expect(TEMPLATES).toHaveLength(116);
  expect(new Set(TEMPLATES.map(t => t.name)).size).toBe(116);
  const byCat = new Map<string, typeof TEMPLATES>();
  for (const t of TEMPLATES) byCat.set(t.category, [...(byCat.get(t.category) ?? []), t]);
  expect(byCat.get('Dasar')).toHaveLength(20);
  expect(byCat.size).toBe(17);
  for (const [cat, list] of byCat) if (cat !== 'Dasar') {
    expect(list).toHaveLength(6);
    expect(list.some(t => t.slides >= 10)).toBe(true); // every category has a long carousel
  }
  expect(Math.max(...TEMPLATES.map(t => t.slides))).toBeGreaterThan(20); // TikTok-length (IG stops at 20)
  for (const c of ['Jalan-jalan', 'Jualan sepatu', 'Jualan baju', 'Jualan makanan', 'Action figure', 'Masa kecil', 'Ulang tahun', 'Anniversary', 'Bareng teman', 'Review film', 'Marketing'])
    expect(byCat.has(c)).toBe(true);
});

test('every empty slot has an illustration and a hint', () => {
  for (const t of TEMPLATES)
    for (const l of t.layers)
      if (l.type === 'photo') {
        expect(SCENES).toContain(l.scene);
        expect(l.hint?.length).toBeGreaterThan(2);
      }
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

test('template search: name, category and content words, any case, every word must match', () => {
  const names = (q: string, cat: string | null = null) => searchTemplates(q, cat).map(t => t.name);
  expect(names('')).toHaveLength(TEMPLATES.length);
  expect(names('', 'Wisuda').every(n => TEMPLATES.find(t => t.name === n)!.category === 'Wisuda')).toBe(true);
  expect(searchTemplates('SEPATU').length).toBeGreaterThanOrEqual(6); // the whole Jualan sepatu category at least
  expect(searchTemplates('sepatu').every(t => JSON.stringify(t).toLowerCase().includes('sepatu'))).toBe(true);
  expect(names('zzz-tidak-ada')).toEqual([]);
  const two = searchTemplates('jualan sepatu');
  expect(two.length).toBeGreaterThan(0);
  expect(two.length).toBeLessThanOrEqual(searchTemplates('jualan').length);
});

test('photoCount counts the photo frames a template asks for', () => {
  for (const t of TEMPLATES) expect(photoCount(t)).toBe(t.layers.filter(l => l.type === 'photo').length);
  expect(TEMPLATES.some(t => photoCount(t) > 0)).toBe(true);
});
