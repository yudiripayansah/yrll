// Undo/redo stack. Changes closer than MERGE_MS merge into one step,
// so typing a word or dragging a slider is one undo, not fifty.
export interface History<T> { past: T[]; present: T; future: T[]; at: number }

const MERGE_MS = 500;
const LIMIT = 100;

export const initHistory = <T>(present: T): History<T> => ({ past: [], present, future: [], at: -Infinity });

export function record<T>(h: History<T>, next: T, now: number): History<T> {
  if (now - h.at < MERGE_MS) return { ...h, present: next, future: [], at: now };
  return { past: [...h.past, h.present].slice(-LIMIT), present: next, future: [], at: now };
}

export const canUndo = <T>(h: History<T>) => h.past.length > 0;
export const canRedo = <T>(h: History<T>) => h.future.length > 0;

export function undo<T>(h: History<T>): History<T> {
  if (!canUndo(h)) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future], at: -Infinity };
}

export function redo<T>(h: History<T>): History<T> {
  if (!canRedo(h)) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1), at: -Infinity };
}
