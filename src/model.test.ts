import { describe, expect, test, vi } from 'vitest';
import { canvasSize, displayPixelRatio, fitPixels, uid, moveLayer, newProject, removeLayer, setAspect, setSlides, type Layer, type Project } from './model';

const text = (id: string, x = 0): Layer => ({
  id, type: 'text', x, y: 0, width: 100, height: 50, rotation: 0,
  text: id, fontFamily: 'system-ui', fontSize: 40, fill: '#000', align: 'left',
});
const withLayers = (...layers: Layer[]): Project => ({ ...newProject(), layers });

describe('model', () => {
  test('new project defaults to 3 slides of 4:5', () => {
    const p = newProject();
    expect(p.aspect).toBe('4:5');
    expect(p.slides).toBe(3);
    expect(p.background).toBe('#ffffff');
    expect(canvasSize(p)).toEqual({ w: 3240, h: 1350 });
  });

  test('setSlides clamps to 1..20', () => {
    const p = newProject();
    expect(setSlides(p, 0).slides).toBe(1);
    expect(setSlides(p, 99).slides).toBe(20);
    expect(setSlides(p, 2.7).slides).toBe(2);
  });

  test('shrinking then growing slides keeps off-canvas layers', () => {
    const p = withLayers(text('a', 3000));
    const back = setSlides(setSlides(p, 2), 3);
    expect(back.layers).toEqual([text('a', 3000)]);
  });

  test('setAspect changes canvas height', () => {
    expect(canvasSize(setAspect(newProject(), '9:16'))).toEqual({ w: 3240, h: 1920 });
  });

  test('moveLayer swaps order and stops at the ends', () => {
    const p = withLayers(text('a'), text('b'), text('c'));
    expect(moveLayer(p, 'a', 'up').layers.map(l => l.id)).toEqual(['b', 'a', 'c']);
    expect(moveLayer(p, 'c', 'up').layers.map(l => l.id)).toEqual(['a', 'b', 'c']);
    expect(moveLayer(p, 'a', 'down').layers.map(l => l.id)).toEqual(['a', 'b', 'c']);
  });

  test('removeLayer drops the layer and does not mutate input', () => {
    const p = withLayers(text('a'), text('b'));
    expect(removeLayer(p, 'a').layers.map(l => l.id)).toEqual(['b']);
    expect(p.layers).toHaveLength(2);
  });
});

test('uid works without crypto.randomUUID (plain http on a LAN IP)', () => {
  vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => { a.forEach((_, i) => { a[i] = Math.floor(Math.random() * 256); }); return a; } });
  try {
    const a = uid(), b = uid();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(a).not.toBe(b);
    expect(newProject().id).toMatch(/^[0-9a-f]{32}$/);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('displayPixelRatio keeps each layer canvas under the iOS ~16.7M px limit', () => {
  expect(displayPixelRatio(3, 390, 487)).toBe(3); // small canvas: full sharpness
  const pr = displayPixelRatio(3, 6630, 414); // 20 slides on a phone
  expect(6630 * pr * 414 * pr).toBeLessThanOrEqual(16e6);
  expect(pr).toBeGreaterThan(1);
});

test('fitPixels caps area at 8 MP without upscaling', () => {
  expect(fitPixels(1000, 800)).toEqual({ w: 1000, h: 800 });
  const r = fitPixels(4032, 3024);
  expect(r.w * r.h).toBeLessThanOrEqual(8e6);
  expect(Math.abs(r.w / r.h - 4032 / 3024)).toBeLessThan(0.01);
  const pano = fitPixels(16000, 2000); // wide panoramas keep their width as far as the cap allows
  expect(pano.w).toBe(8000);
});
