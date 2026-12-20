import { expect, test, vi } from 'vitest';
import { canvasSize, newProject, setAspect, setSlides } from './model';
import { exportSlides, fileName, sliceRects, videoSlides } from './slice';
import type { Layer } from './model';

test('3 slides of 4:5 give three 1080x1350 rects side by side', () => {
  expect(sliceRects(newProject())).toEqual([
    { x: 0, y: 0, width: 1080, height: 1350 },
    { x: 1080, y: 0, width: 1080, height: 1350 },
    { x: 2160, y: 0, width: 1080, height: 1350 },
  ]);
});

test('20 slides tile the canvas with no gap or overlap', () => {
  const p = setSlides(newProject(), 20);
  const rects = sliceRects(p);
  expect(rects).toHaveLength(20);
  for (let i = 0; i < rects.length - 1; i++) expect(rects[i].x + rects[i].width).toBe(rects[i + 1].x);
  expect(rects[19].x + rects[19].width).toBe(canvasSize(p).w);
});

test('file names are slugged and zero-padded', () => {
  expect(fileName('Bali Trip 2026!', 0)).toBe('bali-trip-2026-01.jpg');
  expect(fileName('   ', 11)).toBe('yrll-12.jpg');
});

// Fake Konva stage mimicking Konva's canvas sizing: bitmap = floor(width * pixelRatio).
function fakeStage(scale: number, onRender?: () => void) {
  let s = scale;
  const sizes: number[][] = [];
  const scalesAtRender: number[] = [];
  const stage = {
    scaleX: () => s,
    scale: (v?: { x: number; y: number }) => (v ? (s = v.x) : { x: s, y: s }),
    find: () => [],
    toCanvas: (o: { width: number; height: number; pixelRatio?: number }) => {
      const pr = o.pixelRatio ?? 1;
      const c = { width: Math.floor(o.width * pr), height: Math.floor(o.height * pr), toBlob: (cb: (b: Blob) => void) => cb(new Blob(['x'])) };
      sizes.push([c.width, c.height]);
      scalesAtRender.push(s);
      if (onRender) onRender();
      return c;
    },
  };
  return { stage, sizes, scalesAtRender, scaleNow: () => s, setScale: (v: number) => { s = v; } };
}

test('export is exactly 1080 wide even at awkward display scales, and restores the scale', async () => {
  vi.stubGlobal('document', { fonts: { ready: Promise.resolve() } });
  try {
    const { stage, sizes, scaleNow } = fakeStage(0.23489583333333333); // gave 1079 before
    const p = setAspect(newProject(), '9:16');
    await exportSlides(stage as never, p);
    expect(sizes).toEqual([[1080, 1920], [1080, 1920], [1080, 1920]]);
    expect(scaleNow()).toBe(0.23489583333333333);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('every slide renders at scale 1 even if the UI resets the display scale mid-export', async () => {
  // Closing the layer sheet on "Kirim" resizes the canvas; React then writes the display
  // scale back onto the stage while the export is still running (slides 2+ came out black).
  vi.stubGlobal('document', { fonts: { ready: Promise.resolve() } });
  try {
    const f = fakeStage(0.25, () => f.setScale(0.25));
    await exportSlides(f.stage as never, newProject());
    expect(f.scalesAtRender).toEqual([1, 1, 1]);
    expect(f.scaleNow()).toBe(0.25);
  } finally {
    vi.unstubAllGlobals();
  }
});

const vid = (x: number, y: number, width: number, height: number, rotation = 0): Layer =>
  ({ id: 'v', type: 'photo', blobId: 'b', video: true, x, y, width, height, rotation });

test('videoSlides lists only slides a video touches', () => {
  const p = { ...newProject(), layers: [vid(1200, 100, 500, 500)] };
  expect(videoSlides(p)).toEqual([1]);
});

test('a panorama video crossing seams makes every touched slide a video slide', () => {
  const p = { ...newProject(), slides: 4, layers: [vid(500, 0, 1800, 1350)] };
  expect(videoSlides(p)).toEqual([0, 1, 2]);
});

test('photos, empty slots and videos fully off-canvas make no video slides', () => {
  const photo: Layer = { id: 'p', type: 'photo', blobId: 'b', x: 0, y: 0, width: 500, height: 500, rotation: 0 };
  const p = { ...newProject(), layers: [photo, vid(5000, 0, 400, 400), { ...vid(0, 0, 400, 400), blobId: '' }] };
  expect(videoSlides(p)).toEqual([]);
});

test('rotation is taken into account (Konva rotates around the top-left corner)', () => {
  // 400x200 rotated 90° clockwise around (1000, 100) spans x=800..1000: slide 0 only.
  const p = { ...newProject(), layers: [vid(1000, 100, 400, 200, 90)] };
  expect(videoSlides(p)).toEqual([0]);
});

test('fileName takes the extension', () => {
  expect(fileName('Trip', 0, 'mp4')).toBe('trip-01.mp4');
});
