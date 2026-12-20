import type { Scene } from './scenes';

export type Aspect = '1:1' | '4:5' | '3:4' | '9:16';

export const SLIDE_SIZES: Record<Aspect, { w: number; h: number }> = {
  '1:1': { w: 1080, h: 1080 },
  '4:5': { w: 1080, h: 1350 },
  '3:4': { w: 1080, h: 1440 },
  '9:16': { w: 1080, h: 1920 },
};
export const MAX_SLIDES = 35; // TikTok photo mode; Instagram stops at 20 (export warns)
export const IG_MAX_SLIDES = 20;

interface Base { id: string; x: number; y: number; width: number; height: number; rotation: number }
// blobId '' = empty slot from a template, drawn as `scene` with `hint` ("what goes here").
// crop = source-pixel area shown in the frame.
// video: the blob is a video (plays in the editor, exports as MP4); muted: leave its sound out of the export.
export interface PhotoLayer extends Base {
  type: 'photo'; blobId: string; crop?: Crop; scene?: Scene; hint?: string; video?: boolean; muted?: boolean; filter?: Filter; media?: Size;
}
export interface Crop { x: number; y: number; width: number; height: number }

// Photo/video adjustments, in CSS filter percent. Drawn with canvas ctx.filter (Safari 18+; older browsers show no filter).
export type Filter = Partial<Record<'brightness' | 'contrast' | 'saturate' | 'sepia' | 'grayscale', number>>;
export const FILTER_DEFAULTS = { brightness: 100, contrast: 100, saturate: 100, sepia: 0, grayscale: 0 } as const;
export const FILTER_PRESETS: { name: string; filter: Filter }[] = [
  { name: 'Normal', filter: {} },
  { name: 'Cerah', filter: { brightness: 112, saturate: 115 } },
  { name: 'Hangat', filter: { sepia: 25, saturate: 120 } },
  { name: 'Vintage', filter: { sepia: 45, contrast: 90, brightness: 105 } },
  { name: 'Dramatis', filter: { contrast: 135, saturate: 85 } },
  { name: 'Hitam putih', filter: { grayscale: 100, contrast: 110 } },
];
export function cssFilter(f: Filter | undefined): string {
  const parts = (Object.keys(FILTER_DEFAULTS) as (keyof typeof FILTER_DEFAULTS)[])
    .filter(k => f?.[k] !== undefined && f[k] !== FILTER_DEFAULTS[k])
    .map(k => `${k}(${f![k]}%)`);
  return parts.length ? parts.join(' ') : 'none';
}
export interface TextLayer extends Base {
  type: 'text'; text: string; fontFamily: string; fontSize: number; fill: string; align: 'left' | 'center' | 'right';
  fontStyle?: 'normal' | 'bold' | 'italic'; letterSpacing?: number;
}
// Colour blocks, frames, badges, price tags, timeline lines, confetti.
export interface ShapeLayer extends Base {
  type: 'shape'; shape: 'rect' | 'ellipse'; fill: string; cornerRadius?: number; stroke?: string; strokeWidth?: number; opacity?: number;
}
export type Layer = PhotoLayer | TextLayer | ShapeLayer;

// Coordinates are export pixels (slide width 1080), never screen pixels.
export interface Project {
  id: string; name: string; aspect: Aspect; slides: number; background: string; layers: Layer[]; updatedAt: number;
}

// crypto.randomUUID only exists in secure contexts; getRandomValues works on plain http too
// (testing from a phone via the Mac's LAN IP).
export function uid(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
}

export function newProject(name = 'Untitled'): Project {
  return { id: uid(), name, aspect: '4:5', slides: 3, background: '#ffffff', layers: [], updatedAt: Date.now() };
}

export function canvasSize(p: Project): { w: number; h: number } {
  const s = SLIDE_SIZES[p.aspect];
  return { w: s.w * p.slides, h: s.h };
}

// Layers are never touched here: reducing slides only hides what lies beyond.
export function setSlides(p: Project, n: number): Project {
  return { ...p, slides: Math.min(MAX_SLIDES, Math.max(1, Math.floor(n))) };
}

export function setAspect(p: Project, aspect: Aspect): Project {
  return { ...p, aspect };
}

// Axis-aligned bounds of a layer; Konva rotates clockwise around the top-left corner.
export function bounds(l: Layer): { x: number; y: number; width: number; height: number } {
  const a = (l.rotation * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const pts = [[0, 0], [l.width, 0], [0, l.height], [l.width, l.height]].map(([dx, dy]) => [l.x + dx * c - dy * s, l.y + dx * s + dy * c]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

// Where a layer sits relative to slide i: fully inside it, fully after it, or neither
// (before it, or crossing a seam — panoramas stay put).
function place(l: Layer, i: number, sw: number): 'in' | 'after' | 'other' {
  const b = bounds(l);
  if (b.x >= i * sw - 0.5 && b.x + b.width <= (i + 1) * sw + 0.5) return 'in';
  return b.x >= (i + 1) * sw - 0.5 ? 'after' : 'other';
}

// Copy slide i into a new slide right after it (extend a template's pattern to 20+ slides).
export function duplicateSlide(p: Project, i: number): Project {
  if (p.slides >= MAX_SLIDES) return p;
  const sw = SLIDE_SIZES[p.aspect].w;
  const moved = p.layers.map(l => (place(l, i, sw) === 'after' ? { ...l, x: l.x + sw } : l));
  const copies = p.layers.filter(l => place(l, i, sw) === 'in').map(l => ({ ...l, id: uid(), x: l.x + sw }));
  return { ...p, slides: p.slides + 1, layers: [...moved, ...copies] };
}

export function deleteSlide(p: Project, i: number): Project {
  if (p.slides <= 1) return p;
  const sw = SLIDE_SIZES[p.aspect].w;
  const layers = p.layers.filter(l => place(l, i, sw) !== 'in').map(l => (place(l, i, sw) === 'after' ? { ...l, x: l.x - sw } : l));
  return { ...p, slides: p.slides - 1, layers };
}

export function moveLayer(p: Project, id: string, dir: 'up' | 'down'): Project {
  const i = p.layers.findIndex(l => l.id === id);
  const j = dir === 'up' ? i + 1 : i - 1;
  if (i < 0 || j < 0 || j >= p.layers.length) return p;
  const layers = [...p.layers];
  [layers[i], layers[j]] = [layers[j], layers[i]];
  return { ...p, layers };
}

export function removeLayer(p: Project, id: string): Project {
  return { ...p, layers: p.layers.filter(l => l.id !== id) };
}

// Largest centered area of an iw x ih image with the frame's aspect ratio ("object-fit: cover").
export function coverCrop(iw: number, ih: number, fw: number, fh: number): Crop {
  const k = Math.min(iw / fw, ih / fh);
  const width = fw * k, height = fh * k;
  return { x: (iw - width) / 2, y: (ih - height) / 2, width, height };
}

export interface Size { w: number; h: number }
export interface PanZoom { zoom: number; fx: number; fy: number } // zoom >= 1 (1 = cover); fx/fy 0..1 = left/top .. right/bottom

// Manual crop inside a fixed frame: zoom in from the cover crop, then slide the window.
export function panZoomCrop(media: Size, frame: Size, { zoom, fx, fy }: PanZoom): Crop {
  const c = coverCrop(media.w, media.h, frame.w, frame.h);
  const width = c.width / zoom, height = c.height / zoom;
  return { x: (media.w - width) * fx, y: (media.h - height) * fy, width, height };
}
export function cropParams(media: Size, c: Crop): PanZoom {
  const cover = Math.min(media.w / c.width, media.h / c.height);
  const pos = (at: number, room: number) => (room > 0.5 ? at / room : 0.5);
  return { zoom: cover, fx: pos(c.x, media.w - c.width), fy: pos(c.y, media.h - c.height) };
}

// Per-layer canvas is (w*pr) x (h*pr); iOS Safari blanks canvases over ~16.7M px.
export function displayPixelRatio(dpr: number, w: number, h: number, maxPx = 16e6): number {
  return Math.min(dpr, Math.sqrt(maxPx / (w * h)));
}

// Import size cap by area (not side): wide panoramas keep more width, and decoded
// photos stay ~32 MB each so a phone survives a 20-photo dump.
export function fitPixels(w: number, h: number, maxPx = 8e6): { w: number; h: number } {
  const k = Math.min(1, Math.sqrt(maxPx / (w * h)));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

// Dragging: pull a layer's edges/centre onto slide edges and slide centres when within `tol` px.
export function snapOffset(p: Project, b: { x: number; y: number; width: number; height: number }, tol: number) {
  const { w, h } = SLIDE_SIZES[p.aspect];
  const xs = Array.from({ length: p.slides * 2 + 1 }, (_, k) => (k * w) / 2);
  const ys = [0, h / 2, h];
  const best = (start: number, size: number, lines: number[]) => {
    let d = 0, min = tol + 1;
    for (const at of [start, start + size / 2, start + size])
      for (const l of lines) if (Math.abs(l - at) < min) { min = Math.abs(l - at); d = l - at; }
    return min <= tol ? d : 0;
  };
  return { dx: best(b.x, b.width, xs), dy: best(b.y, b.height, ys) };
}
