import type Konva from 'konva';
import {
  ArrowLeft, ChevronLeft, ChevronRight, CopyPlus, Download, GalleryHorizontal, Image as ImageIcon, ImagePlus, PenLine, Plus, Redo2, Send, Shapes, Share2, Sticker, Trash2, Type, Undo2, X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from './Canvas';
import { Colors, LayerPanel, ShapePicker, Tool } from './LayerPanel';
import type { ShapeKind } from './shapes';
import { SlideStrip } from './SlideStrip';
import { GifPicker } from './GifPicker';
import { downloadGif, type Gif } from './giphy';
import {
  bounds, coverCrop, deleteSlide, duplicateSlide, IG_MAX_SLIDES, MAX_SLIDES, fillShapeWithMedia, moveLayer, moveSlide, uid, removeLayer, setAspect, setBackgroundMedia, setSlides, SLIDE_SIZES,
  type Aspect, type Layer, type Project,
} from './model';
import { canShareFiles, downloadAll, shareOrDownload } from './share';
import { canRedo, canUndo, initHistory, record, redo, undo, type History } from './history';
import { exportSlides } from './slice';
import { downscaleImage, loadProject, putBlob, saveProject } from './store';
import { pushSoon } from './sync';

// Photos are shrunk to <= 8MP; videos are kept as-is (their size is checked by mediabunny).
const STICKERS = '❤️ ⭐ ✨ 🔥 🎉 🎂 🎈 📍 ✈️ 🌴 📸 🍜 ☕ 👟 👕 🛍️ 💸 🏷️ 🐾 🏆 🎬 🍿 💯 👉 ✅ 😍 😂 🥹'.split(' ');

// A PNG/WebP with see-through pixels is a cut-out (sticker, product photo without background).
function hasAlpha(bmp: ImageBitmap): boolean {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, 64, 64);
  const d = ctx.getImageData(0, 0, 64, 64).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}

async function importMedia(f: File): Promise<{ blob: Blob; w: number; h: number; video: boolean; cutout?: boolean }> {
  if (f.type.startsWith('video/')) {
    const { videoInfo, MAX_VIDEO_SECONDS } = await import('./videoExport');
    const info = await videoInfo(f);
    if (info.duration > MAX_VIDEO_SECONDS) alert(`Video ${Math.round(info.duration)} detik. Instagram hanya menerima ${MAX_VIDEO_SECONDS} detik per slide, jadi hasil ekspor dipotong di detik ${MAX_VIDEO_SECONDS}.`);
    return { blob: f, w: info.width, h: info.height, video: true };
  }
  const blob = await downscaleImage(f);
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const out = { blob, w: bmp.width, h: bmp.height, video: false, cutout: /png|webp/.test(blob.type) && hasAlpha(bmp) };
  bmp.close();
  return out;
}

// After export: the strip as printed, one obvious way out, and plain steps for posting it.
function ExportDialog({ files, onClose }: { files: File[]; onClose: () => void }) {
  const urls = useMemo(() => files.map(f => URL.createObjectURL(f)), [files]);
  const close = () => { urls.forEach(u => URL.revokeObjectURL(u)); onClose(); };
  const share = canShareFiles(files);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="export-title">
      <div className="dialog">
        <header className="sheet-head">
          <h2 id="export-title">Strip kamu sudah jadi!</h2>
          <button className="icon" onClick={close} aria-label="Kembali edit"><X size={22} /></button>
        </header>
        <ol className="print">
          {urls.map((u, i) => (
            <li key={u}>
              {files[i].type.startsWith('video/')
                ? <video src={u} muted loop autoPlay playsInline aria-label={`Slide ${i + 1} (video)`} />
                : <img src={u} alt={`Slide ${i + 1}`} />}
              <b>{String(i + 1).padStart(2, '0')}</b>
            </li>
          ))}
        </ol>
        {files.length > IG_MAX_SLIDES && (
          <p className="warn">Instagram maksimal {IG_MAX_SLIDES} slide per post. Bagi jadi dua post, atau kirim ke TikTok (maks. {MAX_SLIDES}).</p>
        )}
        <div className="actions">
          {share && <button className="primary big" onClick={() => shareOrDownload(files)}><Share2 size={20} />Bagikan ke Instagram / TikTok</button>}
          <button className={share ? 'big' : 'primary big'} onClick={() => downloadAll(files)}><Download size={20} />Simpan {files.length} file</button>
        </div>
        <ol className="howto">
          <li>{share ? 'Ketuk Bagikan, pilih Instagram atau TikTok.' : 'Simpan file, lalu buka Instagram atau TikTok.'}</li>
          <li>Buat postingan baru dan pilih <strong>beberapa foto</strong>.</li>
          <li>Ketuk foto sesuai nomor: 01, 02, 03… supaya sambungannya pas.</li>
        </ol>
      </div>
    </div>
  );
}

export function EditorPage({ projectId }: { projectId: string }) {
  const [hist, setHist] = useState<History<Project> | null | undefined>(undefined);
  const project = hist && hist.present;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const busyRef = useRef('');
  useEffect(() => { busyRef.current = busy; }, [busy]); // the key handler must not undo while an export/import reads the project
  const [stickerTab, setStickerTab] = useState<'emoji' | 'gif'>('emoji');
  const [sheet, setSheet] = useState<'sticker' | 'slide' | 'shape' | null>(null);
  const [focus, setFocus] = useState(0); // the slide new items land on, highlighted in the strip
  const lastActivate = useRef(0);
  const [exported, setExported] = useState<File[] | null>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const bgRef = useRef<HTMLInputElement>(null);
  const bgScope = useRef<number | 'all'>('all');

  // Autosave: 500 ms after the last change, when the tab is hidden, and when the
  // editor closes (leaving within 500 ms must not lose the last edit).
  // Only unsaved changes are written, so merely opening a project keeps its date.
  const latest = useRef<Project | null | undefined>(undefined);
  const saved = useRef<Project | null | undefined>(undefined);
  const flush = useCallback(() => {
    const p = latest.current;
    if (!p || p === saved.current) return;
    saved.current = p;
    saveProject({ ...p, updatedAt: Date.now() }).then(() => pushSoon(p.id), e => {
      saved.current = undefined; // retry on the next change
      alert(`Gagal menyimpan (penyimpanan penuh?): ${(e as Error).message}`);
    });
  }, []);

  useEffect(() => {
    loadProject(projectId).then(p => {
      saved.current = latest.current = p ?? null;
      setHist(p ? initHistory(p) : null);
    });
  }, [projectId]);
  useEffect(() => {
    latest.current = project;
    const t = setTimeout(flush, 500);
    return () => clearTimeout(t);
  }, [project, flush]);
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [flush]);

  // Cmd/Ctrl+Z undo, Shift+Cmd/Ctrl+Z or Ctrl+Y redo. Text fields keep their own undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || busyRef.current || (e.target as HTMLElement).closest('input:not([type=range]), textarea, select')) return;
      const k = e.key.toLowerCase();
      if (k === 'z' || k === 'y') {
        e.preventDefault();
        setHist(h => h && (k === 'y' || e.shiftKey ? redo(h) : undo(h)));
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (project === undefined) return <div className="center">Memuat…</div>;
  if (project === null) return <div className="center">Proyek tidak ditemukan. <a href="#/">Kembali</a></div>;

  const slide = SLIDE_SIZES[project.aspect];
  const update = (f: (p: Project) => Project) =>
    setHist(h => {
      if (!h) return h;
      const next = f(h.present);
      return next === h.present ? h : record(h, next, Date.now());
    });
  const step = (dir: 'undo' | 'redo') => { setHist(h => h && (dir === 'undo' ? undo(h) : redo(h))); setSelectedId(null); };
  const changeLayer = (id: string, patch: Partial<Layer>) =>
    update(p => ({ ...p, layers: p.layers.map(l => (l.id === id ? ({ ...l, ...patch } as Layer) : l)) }));
  const selected = project.layers.find(l => l.id === selectedId);

  const cur = Math.min(focus, project.slides - 1);
  const slideOf = (l: Layer) => { const b = bounds(l); return Math.min(project.slides - 1, Math.max(0, Math.floor((b.x + b.width / 2) / slide.w))); };
  const visibleSlide = () => cur;
  const select = (id: string | null) => {
    setSelectedId(id);
    setSheet(null);
    const l = id && project.layers.find(x => x.id === id);
    if (l) setFocus(slideOf(l));
  };
  // Scroll the canvas so slide i sits in the middle of the view.
  const goTo = (i: number) => {
    setFocus(i);
    const stage = stageRef.current, wrap = stage?.container().parentElement;
    if (stage && wrap) wrap.scrollTo({ left: (i + 0.5) * slide.w * stage.scaleX() - wrap.clientWidth / 2, behavior: 'smooth' });
  };
  // One tap on an empty template frame opens the photo picker straight away.
  const activate = (id: string) => {
    const l = project.layers.find(x => x.id === id);
    if (l?.type !== 'photo' || l.blobId || Date.now() - lastActivate.current < 500) return;
    lastActivate.current = Date.now();
    setSelectedId(id);
    replaceRef.current?.click();
  };
  const emptySlots = project.layers.filter(l => l.type === 'photo' && !l.blobId).length;

  // `sticker`: GIFs and the like land half a slide wide on the current slide, looping silently.
  const addPhotos = async (files: Iterable<File>, opts: { sticker?: boolean } = {}) => {
    setBusy('Mengimpor…');
    try {
      const start = visibleSlide();
      const layers: Layer[] = [];
      for (const [k, f] of [...files].entries()) {
        const media = await importMedia(f);
        const { blob, w: bw, h: bh, video } = media, cutout = media.cutout || opts.sticker;
        // Panorama (much wider than one slide): cover the whole strip — the seamless case.
        // Otherwise cover one slide, one photo per slide (photo dump).
        const pano = !cutout && bw / bh >= 1.5 * (slide.w / slide.h);
        const area = pano ? { x: 0, w: slide.w * project.slides } : { x: Math.min(project.slides - 1, start + k) * slide.w, w: slide.w };
        // Cut-outs land as a sticker: half a slide wide, centred, not stretched to cover.
        const cover = cutout ? (slide.w * 0.5) / Math.max(bw, bh) : Math.max(area.w / bw, slide.h / bh);
        const width = bw * cover, height = bh * cover;
        layers.push({
          id: uid(), type: 'photo', blobId: await putBlob(blob), rotation: 0, ...(video && { video }), ...(opts.sticker && { muted: true }),
          width, height, x: area.x + (area.w - width) / 2, y: (slide.h - height) / 2,
        });
      }
      update(p => ({ ...p, layers: [...p.layers, ...layers] }));
      select(layers.at(-1)?.id ?? null);
    } catch (e) {
      alert(`Gagal mengimpor: ${(e as Error).message}. Format HEIC hanya didukung di Safari.`);
    } finally {
      setBusy('');
    }
  };

  const addText = (text = 'Teks', fontSize = 120, width = 800) => {
    const i = visibleSlide();
    const layer: Layer = {
      id: uid(), type: 'text', text, fontFamily: 'Poppins', fontSize,
      fill: '#111111', align: 'center', rotation: 0, width, height: fontSize * 1.25,
      x: i * slide.w + (slide.w - width) / 2, y: (slide.h - fontSize * 1.25) / 2,
    };
    update(p => ({ ...p, layers: [...p.layers, layer] }));
    setSelectedId(layer.id);
    setSheet(null);
  };

  // Fill a template slot (or swap a photo) keeping the frame; crop the new photo to cover it.
  const replacePhoto = async (file: File) => {
    const target = project.layers.find(l => l.id === selectedId);
    if (!target || target.type === 'text') return;
    setBusy('Mengimpor…');
    try {
      const { blob, w, h, video } = await importMedia(file);
      if (target.type === 'shape') { // a shape filled with a photo/video: cut to that shape
        const blobId = await putBlob(blob);
        update(p => fillShapeWithMedia(p, target.id, { blobId, w, h, video }));
        return;
      }
      const crop = coverCrop(w, h, target.width, target.height);
      const blobId = await putBlob(blob);
      changeLayer(target.id, { blobId, crop, video, media: { w, h } });
    } catch (e) {
      alert(`Gagal mengimpor: ${(e as Error).message}. Format HEIC hanya didukung di Safari.`);
    } finally {
      setBusy('');
    }
  };

  const addGif = async (g: Gif) => {
    setBusy('Mengunduh GIF…');
    try {
      const f = await downloadGif(g);
      setBusy('');
      await addPhotos([f], { sticker: true });
    } catch (e) {
      alert(`Gagal menambah GIF: ${(e as Error).message}`);
    } finally {
      setBusy('');
    }
  };

  // Photo/video background for the current slide or the whole strip.
  const pickBackground = (scope: number | 'all') => { bgScope.current = scope; bgRef.current?.click(); };
  const setBackground = async (file: File) => {
    setBusy('Mengimpor…');
    try {
      const { blob, w, h, video } = await importMedia(file);
      const blobId = await putBlob(blob);
      update(p => setBackgroundMedia(p, bgScope.current, { blobId, w, h, video }));
      setSheet(null);
    } catch (e) {
      alert(`Gagal mengimpor: ${(e as Error).message}. Format HEIC hanya didukung di Safari.`);
    } finally {
      setBusy('');
    }
  };
  const shiftSlide = (from: number, to: number) => {
    if (to < 0 || to >= project.slides || from === to) return;
    update(p => moveSlide(p, from, to));
    goTo(to);
  };

  const doExport = async () => {
    setSelectedId(null);
    setBusy('Mengekspor…');
    try {
      setExported(await exportSlides(stageRef.current!, project, setBusy));
    } catch (e) {
      alert(`Ekspor gagal: ${(e as Error).message}`);
    } finally {
      setBusy('');
    }
  };

  const addShape = (s: { kind: ShapeKind; r?: number; w: number; h: number }) => {
    const i = visibleSlide();
    const layer: Layer = {
      id: uid(), type: 'shape', shape: s.kind, fill: '#ff2d78', cornerRadius: s.r, rotation: 0,
      width: s.w, height: s.h, x: i * slide.w + (slide.w - s.w) / 2, y: (slide.h - s.h) / 2,
    };
    update(p => ({ ...p, layers: [...p.layers, layer] }));
    setSelectedId(layer.id);
    setSheet(null);
  };

  const remove = (l: Layer) => {
    update(p => removeLayer(p, l.id));
    setSelectedId(null);
  };

  const addSlide = () => { update(p => setSlides(p, p.slides + 1)); goTo(project.slides); };
  const hint = selected ? null
    : emptySlots ? `Ketuk kotak bergaris untuk isi foto · ${emptySlots} kotak lagi`
    : project.layers.length ? 'Semua kotak terisi. Rapikan, lalu ketuk Kirim.'
    : 'Mulai dengan menambah foto, teks, atau stiker di bawah.';

  return (
    <div className="app editor">
      <header className="bar">
        <a href="#/" className="icon" aria-label="Kembali ke daftar proyek"><ArrowLeft size={22} /></a>
        <label className="name">
          <PenLine size={14} aria-hidden="true" />
          <input value={project.name} onChange={e => update(p => ({ ...p, name: e.target.value }))} aria-label="Nama proyek" />
        </label>
        <button className="icon" onClick={() => step('undo')} disabled={!canUndo(hist!)} aria-label="Urungkan" title="Urungkan (⌘Z)"><Undo2 size={20} /></button>
        <button className="icon" onClick={() => step('redo')} disabled={!canRedo(hist!)} aria-label="Ulangi" title="Ulangi (⇧⌘Z)"><Redo2 size={20} /></button>
        <button className="primary send" onClick={doExport}><Send size={18} />Kirim</button>
      </header>

      <main className="booth">
        <Canvas project={project} selectedId={selectedId} onSelect={select} onActivate={activate} onViewSlide={setFocus} onChange={changeLayer} stageRef={stageRef} />
        <p className="hint" aria-live="polite">{hint ?? '\u00a0'}</p>
      </main>

      <SlideStrip stageRef={stageRef} slides={project.slides} ratio={slide.w / slide.h} current={cur} onPick={goTo} onAdd={addSlide} onMove={shiftSlide} />

      <footer className="bottom">
        {selected ? (
          <LayerPanel
            key={selected.id}
            layer={selected}
            onChange={patch => changeLayer(selected.id, patch)}
            onMove={dir => update(p => moveLayer(p, selected.id, dir))}
            onRemove={() => remove(selected)}
            onReplacePhoto={() => replaceRef.current?.click()}
            onDone={() => setSelectedId(null)}
          />
        ) : sheet === 'shape' ? (
          <section className="sheet" aria-label="Bentuk">
            <header className="sheet-head">
              <span className="badge" data-tone="shape"><Shapes size={18} strokeWidth={2.4} /></span>
              <strong>Tambah bentuk</strong>
              <button className="done" onClick={() => setSheet(null)}><X size={18} />Tutup</button>
            </header>
            <ShapePicker onPick={s => s.kind !== 'none' && addShape({ ...s, kind: s.kind })} />
            <p className="muted">Setelah ditambah, ketuk <b>Isi foto/video</b> untuk mengisi bentuknya dengan foto.</p>
          </section>
        ) : sheet === 'sticker' ? (
          <section className="sheet" aria-label="Stiker">
            <header className="sheet-head">
              <span className="badge" data-tone="sticker"><Sticker size={18} strokeWidth={2.4} /></span>
              <strong>Stiker</strong>
              <button className="done" onClick={() => setSheet(null)}><X size={18} />Tutup</button>
            </header>
            <div className="segmented tabs" role="tablist" aria-label="Jenis stiker">
              <button role="tab" aria-selected={stickerTab === 'emoji'} className={stickerTab === 'emoji' ? 'on' : ''} onClick={() => setStickerTab('emoji')}>Emoji</button>
              <button role="tab" aria-selected={stickerTab === 'gif'} className={stickerTab === 'gif' ? 'on' : ''} onClick={() => setStickerTab('gif')}>GIF</button>
            </div>
            {stickerTab === 'emoji' ? <>
              <div className="emoji">
                {STICKERS.map(e => <button key={e} onClick={() => addText(e, 220, 300)} aria-label={`Stiker ${e}`}>{e}</button>)}
              </div>
              <button className="wide" onClick={() => fileRef.current?.click()}><ImagePlus size={20} />Gambar PNG tanpa latar dari galeri</button>
            </> : <GifPicker onPick={addGif} />}
          </section>
        ) : sheet === 'slide' ? (
          <section className="sheet" aria-label="Slide">
            <header className="sheet-head">
              <span className="badge" data-tone="slide"><GalleryHorizontal size={18} strokeWidth={2.4} /></span>
              <strong>Slide {cur + 1} dari {project.slides}</strong>
              <button className="done" onClick={() => setSheet(null)}><X size={18} />Tutup</button>
            </header>
            <div className="tools-row">
              <Tool icon={Plus} label="Tambah" tone="slide" onClick={addSlide} disabled={project.slides >= MAX_SLIDES} />
              <Tool icon={CopyPlus} label="Duplikat" onClick={() => { update(p => duplicateSlide(p, cur)); goTo(cur + 1); }} disabled={project.slides >= MAX_SLIDES} />
              <Tool icon={ChevronLeft} label="Ke kiri" onClick={() => shiftSlide(cur, cur - 1)} disabled={cur === 0} />
              <Tool icon={ChevronRight} label="Ke kanan" onClick={() => shiftSlide(cur, cur + 1)} disabled={cur >= project.slides - 1} />
              <Tool icon={Trash2} label="Hapus" danger disabled={project.slides <= 1} onClick={() => {
                if (confirm(`Hapus slide ${cur + 1} beserta isinya?`)) { update(p => deleteSlide(p, cur)); setFocus(Math.max(0, cur - 1)); }
              }} />
            </div>
            <div className="pane">
              <div className="field">
                <span>Ukuran slide</span>
                <div className="segmented" role="radiogroup" aria-label="Ukuran slide">
                  {(Object.keys(SLIDE_SIZES) as Aspect[]).map(a => (
                    <button key={a} role="radio" aria-checked={project.aspect === a} className={project.aspect === a ? 'on' : ''} onClick={() => update(p => setAspect(p, a))}>
                      <i style={{ aspectRatio: `${SLIDE_SIZES[a].w} / ${SLIDE_SIZES[a].h}` }} />{a}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span>Latar</span>
                <div className="bg-pick">
                  <button className="ghost" onClick={() => pickBackground(cur)}><ImagePlus size={18} />Foto / video untuk slide {cur + 1}</button>
                  <button className="ghost" onClick={() => pickBackground('all')}><GalleryHorizontal size={18} />Foto / video menyambung semua slide</button>
                </div>
                <Colors value={project.background} onChange={background => update(p => ({ ...p, background }))} />
              </div>
            </div>
          </section>
        ) : (
          <nav className="dock" aria-label="Tambah">
            <Tool icon={ImageIcon} label="Foto" tone="photo" onClick={() => fileRef.current?.click()} />
            <Tool icon={Type} label="Teks" tone="text" onClick={() => addText()} />
            <Tool icon={Sticker} label="Stiker" tone="sticker" onClick={() => setSheet('sticker')} />
            <Tool icon={Shapes} label="Bentuk" tone="shape" onClick={() => setSheet('shape')} />
            <Tool icon={GalleryHorizontal} label="Slide" tone="slide" onClick={() => setSheet('slide')} />
          </nav>
        )}
        <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={e => { if (e.target.files?.length) addPhotos(e.target.files); e.target.value = ''; }} />
        <input ref={bgRef} type="file" accept="image/*,video/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) setBackground(f); e.target.value = ''; }} />
        <input ref={replaceRef} type="file" accept="image/*,video/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) replacePhoto(f); e.target.value = ''; }} />
      </footer>
      {exported && <ExportDialog files={exported} onClose={() => setExported(null)} />}
      {busy && <div className="overlay busy" role="status"><span className="spinner" aria-hidden="true" />{busy}</div>}
    </div>
  );
}
