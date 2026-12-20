import { KeyRound, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { giphyKey, PAGE, searchGifs, setGiphyKey, type Gif } from './giphy';

// GIPHY search inside the sticker sheet. Empty query = trending.
export function GifPicker({ onPick }: { onPick: (g: Gif) => void }) {
  const [key, setKey] = useState(giphyKey);
  const [q, setQ] = useState('');
  const [gifs, setGifs] = useState<Gif[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [error, setError] = useState('');
  const [more, setMore] = useState(false);

  const load = async (query: string, offset: number, signal?: { stale: boolean }) => {
    setState('loading');
    try {
      const page = await searchGifs(query, offset);
      if (signal?.stale) return;
      setGifs(g => (offset ? [...g, ...page] : page));
      setMore(page.length >= PAGE - 4); // GIPHY drops items without an MP4, so a page can be a bit short
      setState('idle');
    } catch (e) {
      if (signal?.stale) return;
      setError((e as Error).message);
      setState('error');
    }
  };

  // Search as the person types, after a short pause.
  useEffect(() => {
    if (!key) return;
    const signal = { stale: false };
    const t = setTimeout(() => load(q, 0, signal), q ? 400 : 0);
    return () => { signal.stale = true; clearTimeout(t); };
  }, [q, key]);

  if (!key) return <KeyForm onSave={k => { setGiphyKey(k); setKey(giphyKey()); }} />;

  return (
    <div className="gifs">
      <label className="search">
        <Search size={18} aria-hidden="true" />
        <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cari GIF… (kosong = lagi tren)" aria-label="Cari GIF" />
      </label>
      {state === 'error' && (
        <p className="muted">
          {error}.{' '}
          {/key/i.test(error) ? <button className="link" onClick={() => { setGiphyKey(''); setKey(''); }}>Ganti API key</button>
            : <button className="link" onClick={() => load(q, 0)}>Coba lagi</button>}
        </p>
      )}
      <ul className="gif-grid">
        {gifs.map(g => (
          <li key={g.id}>
            <button onClick={() => onPick(g)} aria-label={g.title || 'GIF'}>
              <img src={g.preview} alt="" loading="lazy" style={{ aspectRatio: `${g.w} / ${g.h}` }} />
            </button>
          </li>
        ))}
      </ul>
      {state === 'idle' && !gifs.length && <p className="muted">Tidak ada GIF untuk “{q}”.</p>}
      {more && <button className="wide" disabled={state === 'loading'} onClick={() => load(q, gifs.length)}>{state === 'loading' ? 'Memuat…' : 'Muat lagi'}</button>}
      <p className="powered">Powered by GIPHY</p>
    </div>
  );
}

function KeyForm({ onSave }: { onSave: (k: string) => void }) {
  const [k, setK] = useState('');
  return (
    <form className="gif-key" onSubmit={e => { e.preventDefault(); if (k.trim()) onSave(k); }}>
      <p>
        GIF diambil dari GIPHY dan butuh <b>API key gratis</b>. Buat di{' '}
        <a href="https://developers.giphy.com/dashboard/" target="_blank" rel="noreferrer">developers.giphy.com</a>{' '}
        (Create an App → API), lalu tempel di sini. Disimpan di perangkat ini saja.
      </p>
      <label className="search">
        <KeyRound size={18} aria-hidden="true" />
        <input value={k} onChange={e => setK(e.target.value)} placeholder="Tempel API key GIPHY" aria-label="API key GIPHY" autoComplete="off" />
      </label>
      <button className="primary wide" type="submit" disabled={!k.trim()}>Simpan</button>
    </form>
  );
}
