// GIPHY search. GIFs come in as their MP4 rendition: they then play, loop and export like any
// other video layer. Needs a free API key (developers.giphy.com): VITE_GIPHY_API_KEY at build
// time, or pasted once in the app (kept in this browser only).
export interface Gif { id: string; title: string; preview: string; mp4: string; w: number; h: number }

const KEY_STORE = 'yrll.giphyKey';
export const giphyKey = (): string =>
  (import.meta.env.VITE_GIPHY_API_KEY as string | undefined) || localStorage.getItem(KEY_STORE) || '';
export const setGiphyKey = (k: string) => localStorage.setItem(KEY_STORE, k.trim());

export const PAGE = 24;
export function giphyUrl(key: string, q: string, offset: number): string {
  const params = new URLSearchParams({ api_key: key, limit: String(PAGE), offset: String(offset), rating: 'pg' });
  if (q.trim()) params.set('q', q.trim());
  return `https://api.giphy.com/v1/gifs/${q.trim() ? 'search' : 'trending'}?${params}`;
}

interface Raw { id: string; title?: string; images?: { original?: { mp4?: string; width?: string; height?: string }; fixed_width_small?: { webp?: string; url?: string } } }
export function parseGiphy(json: { data?: Raw[] }): Gif[] {
  return (json.data ?? []).flatMap(g => {
    const o = g.images?.original, s = g.images?.fixed_width_small;
    const preview = s?.webp || s?.url;
    return o?.mp4 && preview ? [{ id: g.id, title: g.title ?? '', preview, mp4: o.mp4, w: Number(o.width), h: Number(o.height) }] : [];
  });
}

export async function searchGifs(q: string, offset = 0): Promise<Gif[]> {
  const res = await fetch(giphyUrl(giphyKey(), q, offset));
  if (res.status === 401 || res.status === 403) throw new Error('API key GIPHY tidak valid');
  if (!res.ok) throw new Error(`GIPHY error ${res.status}`);
  return parseGiphy(await res.json());
}

export async function downloadGif(g: Gif): Promise<File> {
  const res = await fetch(g.mp4);
  if (!res.ok) throw new Error(`Gagal mengunduh GIF (${res.status})`);
  return new File([await res.blob()], `giphy-${g.id}.mp4`, { type: 'video/mp4' });
}
