import { describe, expect, test } from 'vitest';
import { SHAPE_KINDS, SHAPE_PRESETS, svgPath } from './shapes';

describe('shape outlines', () => {
  test('triangle sits in its box', () => {
    expect(svgPath('triangle', 100, 80)).toBe('M50 0L100 80L0 80Z');
  });
  test('more than 100 shapes to pick, each with its own name', () => {
    expect(SHAPE_PRESETS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(SHAPE_PRESETS.map(s => s.label)).size).toBe(SHAPE_PRESETS.length);
  });
  test('every kind draws a closed outline that stays inside its box (bezier handles of round petals may poke out)', () => {
    for (const k of SHAPE_KINDS) for (const [w, h] of [[200, 100], [100, 300]]) {
      const d = svgPath(k, w, h, 20);
      expect(d.startsWith('M') && d.endsWith('Z'), k).toBe(true);
      expect(d, k).not.toMatch(/NaN|Infinity/);
      const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
      const xs = nums.filter((_, i) => i % 2 === 0), ys = nums.filter((_, i) => i % 2 === 1);
      expect(Math.min(...xs), k).toBeGreaterThanOrEqual(-0.35 * w);
      expect(Math.max(...xs), k).toBeLessThanOrEqual(1.35 * w);
      expect(Math.min(...ys), k).toBeGreaterThanOrEqual(-0.35 * h);
      expect(Math.max(...ys), k).toBeLessThanOrEqual(1.35 * h);
    }
  });
  test('an unknown kind falls back to a rectangle instead of crashing', () => {
    expect(svgPath('nope', 10, 10)).toBe(svgPath('rect', 10, 10));
  });
  test('a rect corner radius never exceeds half the short side', () => {
    expect(svgPath('rect', 100, 40, 999)).toBe(svgPath('rect', 100, 40, 20));
  });
});
