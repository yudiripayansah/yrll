import type Konva from 'konva';
import { SLIDE_SIZES, type Project } from './model';

export interface Rect { x: number; y: number; width: number; height: number }

export function sliceRects(p: Project): Rect[] {
  const { w, h } = SLIDE_SIZES[p.aspect];
  return Array.from({ length: p.slides }, (_, i) => ({ x: i * w, y: 0, width: w, height: h }));
}

export function fileName(name: string, i: number): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'yrll';
  return `${slug}-${String(i + 1).padStart(2, '0')}.jpg`;
}

// Renders each slide on its own canvas. Never render the full strip and cut it:
// 20 slides of 4:5 = 29M px, over iOS Safari's ~16.7M px canvas limit (blank output).
// Renders at scale 1 so slide sizes are exact integers: at a display scale, Konva's
// floor(width * scale * 1/scale) lands on 1079 for ~14% of viewport sizes.
export async function exportSlides(stage: Konva.Stage, p: Project): Promise<File[]> {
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
    for (const [i, r] of sliceRects(p).entries()) {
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
