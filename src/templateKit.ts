import type { Aspect, PhotoLayer, ShapeLayer, TextLayer } from './model';
import type { Scene } from './scenes';

export type Spec = Omit<PhotoLayer, 'id'> | Omit<TextLayer, 'id'> | Omit<ShapeLayer, 'id'>;
export interface Template { category: string; name: string; aspect: Aspect; slides: number; background: string; layers: Spec[] }

export const W = 1080; // slide width for every aspect
export const H = 1350; // 4:5 slide height (most templates)

export const slot = (x: number, y: number, width: number, height: number, scene: Scene, hint: string, rotation = 0): Spec =>
  ({ type: 'photo', blobId: '', x, y, width, height, rotation, scene, hint });

export const txt = (text: string, x: number, y: number, width: number, fontSize: number, o: Partial<TextLayer> = {}): Spec =>
  ({ type: 'text', text, x, y, width, height: fontSize * 1.3, rotation: 0, fontFamily: 'Poppins', fontSize, fill: '#111111', align: 'center', ...o });

export const box = (x: number, y: number, width: number, height: number, fill: string, o: Partial<ShapeLayer> = {}): Spec =>
  ({ type: 'shape', shape: 'rect', x, y, width, height, rotation: 0, fill, ...o });

export const dot = (cx: number, cy: number, r: number, fill: string, o: Partial<ShapeLayer> = {}): Spec =>
  ({ type: 'shape', shape: 'ellipse', x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, rotation: 0, fill, ...o });

// Layers for slides from..to-1; f gets the slide's left edge and its index.
export const each = (from: number, to: number, f: (x: number, i: number) => Spec[]) =>
  Array.from({ length: to - from }, (_, k) => f((from + k) * W, from + k)).flat();

// Konva rotates every layer around its own top-left corner. To keep a photo and
// caption inside a rotated frame, rotate their offsets the same way.
const at = (x: number, y: number, rot: number, dx: number, dy: number) => {
  const a = (rot * Math.PI) / 180;
  return [x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a)] as const;
};

// White instant-photo frame with a photo slot and a handwritten caption.
export function polaroid(x: number, y: number, size: number, rot: number, scene: Scene, hint: string, caption: string, ink = '#333333'): Spec[] {
  const pad = size * 0.06, bottom = size * 0.24;
  const [sx, sy] = at(x, y, rot, pad, pad);
  const [cx, cy] = at(x, y, rot, pad, pad + size + bottom * 0.12);
  return [
    box(x + 10, y + 14, size + 2 * pad, size + pad + bottom, '#000000', { rotation: rot, opacity: 0.12 }),
    box(x, y, size + 2 * pad, size + pad + bottom, '#ffffff', { rotation: rot }),
    slot(sx, sy, size, size, scene, hint, rot),
    { ...txt(caption, cx, cy, size, bottom * 0.55, { fontFamily: 'Caveat', fill: ink }), rotation: rot } as Spec,
  ];
}

// Thin line across the whole strip — the eye follows it from slide to slide.
export const rule = (slides: number, y: number, fill: string, thick = 8): Spec => box(0, y, slides * W, thick, fill);
