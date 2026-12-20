import type { Scene } from './scenes';

export type Aspect = '1:1' | '4:5' | '3:4' | '9:16';

export const SLIDE_SIZES: Record<Aspect, { w: number; h: number }> = {
  '1:1': { w: 1080, h: 1080 },
  '4:5': { w: 1080, h: 1350 },
  '3:4': { w: 1080, h: 1440 },
  '9:16': { w: 1080, h: 1920 },
};
export const MAX_SLIDES = 20;

interface Base { id: string; x: number; y: number; width: number; height: number; rotation: number }
// blobId '' = empty slot from a template, drawn as `scene` with `hint` ("what goes here").
// crop = source-pixel area shown in the frame.
// video: the blob is a video (plays in the editor, exports as MP4); muted: leave its sound out of the export.
export interface PhotoLayer extends Base {
  type: 'photo'; blobId: string; crop?: Crop; scene?: Scene; hint?: string; video?: boolean; muted?: boolean;
}
export interface Crop { x: number; y: number; width: number; height: number }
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
