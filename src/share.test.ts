import { afterEach, expect, test, vi } from 'vitest';
import { canShareFiles, shareOrDownload } from './share';

const files = [new File(['a'], 'a-01.jpg', { type: 'image/jpeg' })];
const err = (name: string) => Object.assign(new Error(name), { name });

// Minimal DOM stand-ins for the download fallback (vitest runs in node).
function stubDom() {
  const clicks: string[] = [];
  vi.stubGlobal('document', { createElement: () => ({ click() { clicks.push((this as unknown as { download: string }).download); } }) });
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} });
  return clicks;
}

afterEach(() => vi.unstubAllGlobals());

test('canShareFiles is false without navigator.canShare', () => {
  vi.stubGlobal('navigator', {});
  expect(canShareFiles(files)).toBe(false);
});

test('user dismissing the share sheet is "cancelled", not a download', async () => {
  const clicks = stubDom();
  vi.stubGlobal('navigator', { canShare: () => true, share: () => Promise.reject(err('AbortError')) });
  expect(await shareOrDownload(files)).toBe('cancelled');
  expect(clicks).toEqual([]);
});

test('share blocked by the browser falls back to download', async () => {
  const clicks = stubDom();
  vi.stubGlobal('navigator', { canShare: () => true, share: () => Promise.reject(err('NotAllowedError')) });
  expect(await shareOrDownload(files)).toBe('downloaded');
  expect(clicks).toEqual(['a-01.jpg']);
});

test('no share support downloads every file', async () => {
  const clicks = stubDom();
  vi.stubGlobal('navigator', {});
  const two = [...files, new File(['b'], 'a-02.jpg')];
  expect(await shareOrDownload(two)).toBe('downloaded');
  expect(clicks).toEqual(['a-01.jpg', 'a-02.jpg']);
});
