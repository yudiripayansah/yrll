import { expect, test } from 'vitest';
import { canRedo, canUndo, initHistory, record, redo, undo } from './history';

test('undo returns the previous state, redo brings it back', () => {
  let h = initHistory('a');
  h = record(h, 'b', 0);
  h = record(h, 'c', 1000);
  h = undo(h);
  expect(h.present).toBe('b');
  h = undo(h);
  expect(h.present).toBe('a');
  expect(canUndo(h)).toBe(false);
  h = redo(h);
  expect(h.present).toBe('b');
  expect(canRedo(h)).toBe(true);
});

test('changes within 500 ms merge into one step (typing, slider drags)', () => {
  let h = initHistory('a');
  h = record(h, 'ab', 0);
  h = record(h, 'abc', 200);
  h = record(h, 'abcd', 600); // 400 ms after the previous change: same burst
  expect(undo(h).present).toBe('a');
});

test('a new change after undo drops the redo branch', () => {
  let h = record(record(initHistory('a'), 'b', 0), 'c', 1000);
  h = record(undo(h), 'x', 2000);
  expect(canRedo(h)).toBe(false);
  expect(undo(h).present).toBe('b');
});

test('history keeps at most 100 steps', () => {
  let h = initHistory(0);
  for (let i = 1; i <= 150; i++) h = record(h, i, i * 1000);
  expect(h.past).toHaveLength(100);
});

test('undo and redo at the ends are no-ops', () => {
  const h = initHistory('a');
  expect(undo(h)).toBe(h);
  expect(redo(h)).toBe(h);
});
