import { expect, test } from 'vitest';
import { canvasSize, newProject, setSlides } from './model';
import { fileName, sliceRects } from './slice';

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
