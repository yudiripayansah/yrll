import { describe, expect, test, vi } from 'vitest';
import { panZoomCrop, cropParams, coverCrop, snapOffset, cssFilter, FILTER_PRESETS, canvasSize, displayPixelRatio, fitPixels, uid, moveLayer, newProject, removeLayer, setAspect, setSlides, duplicateSlide, deleteSlide, type Layer, type Project } from './model';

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

  test('setSlides clamps to 1..35 (TikTok photo mode)', () => {
    const p = newProject();
    expect(setSlides(p, 0).slides).toBe(1);
    expect(setSlides(p, 99).slides).toBe(35);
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

const at = (id: string, x: number, width = 200): Layer => ({ id, type: 'shape', shape: 'rect', fill: '#000', x, y: 100, width, height: 200, rotation: 0 });

describe('duplicateSlide', () => {
  test('copies layers inside the slide into a new slide right after it, with new ids', () => {
    const p = { ...newProject(), layers: [at('a', 1200), at('b', 100)] };
    const q = duplicateSlide(p, 1);
    expect(q.slides).toBe(4);
    const copies = q.layers.filter(l => l.id !== 'a' && l.id !== 'b');
    expect(copies).toHaveLength(1);
    expect(copies[0].x).toBe(1200 + 1080);
  });
  test('layers after the slide move one slide right; earlier ones stay', () => {
    const p = { ...newProject(), layers: [at('a', 100), at('c', 2200)] };
    const q = duplicateSlide(p, 0);
    expect(q.layers.find(l => l.id === 'a')!.x).toBe(100);
    expect(q.layers.find(l => l.id === 'c')!.x).toBe(2200 + 1080);
  });
  test('a panorama crossing the seam is not copied and does not move', () => {
    const p = { ...newProject(), layers: [at('pano', 0, 3240)] };
    const q = duplicateSlide(p, 1);
    expect(q.layers).toEqual(p.layers);
    expect(q.slides).toBe(4);
  });
  test('does nothing at the slide limit', () => {
    const p = setSlides(newProject(), 35);
    expect(duplicateSlide(p, 3)).toBe(p);
  });
});

describe('deleteSlide', () => {
  test('removes layers inside the slide and pulls later layers one slide left', () => {
    const p = { ...newProject(), layers: [at('a', 100), at('b', 1200), at('c', 2200)] };
    const q = deleteSlide(p, 1);
    expect(q.slides).toBe(2);
    expect(q.layers.map(l => [l.id, l.x])).toEqual([['a', 100], ['c', 2200 - 1080]]);
  });
  test('keeps the last slide', () => {
    const p = setSlides(newProject(), 1);
    expect(deleteSlide(p, 0)).toBe(p);
  });
});

describe('cssFilter', () => {
  test('no filter or default values give none', () => {
    expect(cssFilter(undefined)).toBe('none');
    expect(cssFilter({ brightness: 100, sepia: 0 })).toBe('none');
  });
  test('only changed values are written, in a fixed order', () => {
    expect(cssFilter({ sepia: 30, brightness: 110 })).toBe('brightness(110%) sepia(30%)');
  });
  test('presets are valid filters', () => {
    for (const p of FILTER_PRESETS) expect(cssFilter(p.filter)).not.toMatch(/NaN|undefined/);
  });
});

describe('snapOffset', () => {
  const p = newProject('x'); // 3 slides of 1080x1350
  test('left edge near a slide edge snaps onto it', () => {
    expect(snapOffset(p, { x: 1086, y: 300, width: 200, height: 200 }, 10)).toEqual({ dx: -6, dy: 0 });
  });
  test('centre snaps to the slide centre, both axes', () => {
    expect(snapOffset(p, { x: 437, y: 578, width: 200, height: 200 }, 10)).toEqual({ dx: 3, dy: -3 });
  });
  test('nothing within tolerance: no move', () => {
    expect(snapOffset(p, { x: 300, y: 300, width: 100, height: 100 }, 10)).toEqual({ dx: 0, dy: 0 });
  });
});

describe('panZoomCrop', () => {
  const media = { w: 2000, h: 1000 }, frame = { w: 500, h: 500 };
  test('zoom 1 centred equals coverCrop', () => {
    expect(panZoomCrop(media, frame, { zoom: 1, fx: 0.5, fy: 0.5 })).toEqual(coverCrop(2000, 1000, 500, 500));
  });
  test('zoom 2 pinned to the left bottom', () => {
    expect(panZoomCrop(media, frame, { zoom: 2, fx: 0, fy: 1 })).toEqual({ x: 0, y: 500, width: 500, height: 500 });
  });
  test('cropParams reads the sliders back from a crop', () => {
    const v = { zoom: 1.5, fx: 0.25, fy: 0.8 };
    const back = cropParams(media, panZoomCrop(media, frame, v));
    expect(back.zoom).toBeCloseTo(1.5); expect(back.fx).toBeCloseTo(0.25); expect(back.fy).toBeCloseTo(0.8);
  });
  test('an axis with no room to move reads as centred', () => {
    expect(cropParams(media, coverCrop(2000, 1000, 500, 500)).fy).toBe(0.5);
  });
});
