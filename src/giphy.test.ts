import { expect, test } from 'vitest';
import { giphyUrl, parseGiphy } from './giphy';

test('search and trending URLs carry the key, query and paging', () => {
  expect(giphyUrl('k', 'kucing lucu', 24)).toBe('https://api.giphy.com/v1/gifs/search?api_key=k&limit=24&offset=24&rating=pg&q=kucing+lucu');
  expect(giphyUrl('k', '  ', 0)).toBe('https://api.giphy.com/v1/gifs/trending?api_key=k&limit=24&offset=0&rating=pg');
});

test('keeps GIFs that have an MP4, with a small preview and the real size', () => {
  const json = { data: [
    { id: 'a', title: 'Cat', images: { original: { mp4: 'https://m/a.mp4', width: '480', height: '270' }, fixed_width_small: { webp: 'https://p/a.webp', url: 'https://p/a.gif' } } },
    { id: 'b', title: 'No video', images: { original: { width: '10', height: '10' }, fixed_width_small: { url: 'https://p/b.gif' } } },
  ] };
  expect(parseGiphy(json)).toEqual([{ id: 'a', title: 'Cat', preview: 'https://p/a.webp', mp4: 'https://m/a.mp4', w: 480, h: 270 }]);
});
