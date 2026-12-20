import type Konva from 'konva';
import { SLIDE_SIZES, type Layer, type Project } from './model';

export interface Rect { x: number; y: number; width: number; height: number }

export function sliceRects(p: Project): Rect[] {
  const { w, h } = SLIDE_SIZES[p.aspect];
  return Array.from({ length: p.slides }, (_, i) => ({ x: i * w, y: 0, width: w, height: h }));
}

export function fileName(name: string, i: number, ext = 'jpg'): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'yrll';
  return `${slug}-${String(i + 1).padStart(2, '0')}.${ext}`;
}

// Axis-aligned bounds of a layer; Konva rotates clockwise around the top-left corner.
export function bounds(l: Layer): Rect {
  const a = (l.rotation * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const pts = [[0, 0], [l.width, 0], [0, l.height], [l.width, l.height]].map(([dx, dy]) => [l.x + dx * c - dy * s, l.y + dx * s + dy * c]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// Slides that export as MP4: every slide a filled video layer touches.
export function videoSlides(p: Project): number[] {
  const vids = p.layers.filter(l => l.type === 'photo' && l.video && l.blobId).map(bounds);
  return sliceRects(p).flatMap((r, i) => (vids.some(v => overlaps(v, r)) ? [i] : []));
}

// Renders each slide on its own canvas. Never render the full strip and cut it:
// 20 slides of 4:5 = 29M px, over iOS Safari's ~16.7M px canvas limit (blank output).
// Renders at scale 1 so slide sizes are exact integers: at a display scale, Konva's
// floor(width * scale * 1/scale) lands on 1079 for ~14% of viewport sizes.
export async function exportSlides(stage: Konva.Stage, p: Project, onProgress: (msg: string) => void = () => {}): Promise<File[]> {
  const prevScale = stage.scale();
  const hidden = [...stage.find('.guides'), ...stage.find('Transformer')].filter(n => n.visible());
  hidden.forEach(n => n.hide());
  try {
    await document.fonts.ready;
    // Photos load async from IndexedDB; wait (max 5 s) so no slide exports blank.
    for (let t = 0; t < 50 && stage.find('Image').some(n => !(n as Konva.Image).image()); t++) {
      await new Promise(r => setTimeout(r, 100));
    }
    stage.scale({ x: 1, y: 1 });
    const files: File[] = [];
    const vids = videoSlides(p);
    const { exportVideoSlide } = vids.length ? await import('./videoExport') : { exportVideoSlide: null };
    for (const [i, r] of sliceRects(p).entries()) {
      if (exportVideoSlide && vids.includes(i)) {
        files.push(await exportVideoSlide(stage, p, i, f => onProgress(`Membuat video slide ${i + 1}… ${Math.round(f * 100)}%`)));
        continue;
      }
      onProgress(`Mengekspor slide ${i + 1}…`);
      const canvas = stage.toCanvas({ ...r, pixelRatio: 1 });
      if (canvas.width !== r.width || canvas.height !== r.height) throw new Error(`Ukuran slide ${i + 1} salah`);
      const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', 0.92));
      if (!blob) throw new Error(`Slide ${i + 1} gagal dirender`);
      files.push(new File([blob], fileName(p.name, i), { type: 'image/jpeg' }));
      canvas.width = canvas.height = 0; // free memory early on mobile
    }
    return files;
  } finally {
    stage.scale(prevScale);
    hidden.forEach(n => n.show());
  }
}
