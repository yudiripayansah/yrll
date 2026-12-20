import type Konva from 'konva';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from './Canvas';
import { LayerPanel } from './LayerPanel';
import {
  bounds, coverCrop, deleteSlide, duplicateSlide, IG_MAX_SLIDES, MAX_SLIDES, moveLayer, uid, removeLayer, setAspect, setSlides, SLIDE_SIZES,
  type Aspect, type Layer, type Project,
} from './model';
import { canShareFiles, downloadAll, shareOrDownload } from './share';
import { canRedo, canUndo, initHistory, record, redo, undo, type History } from './history';
import { exportSlides } from './slice';
import { downscaleImage, loadProject, putBlob, saveProject } from './store';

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

function ExportDialog({ files, onClose }: { files: File[]; onClose: () => void }) {
  const urls = useMemo(() => files.map(f => URL.createObjectURL(f)), [files]);
  const close = () => { urls.forEach(u => URL.revokeObjectURL(u)); onClose(); };
  return (
    <div className="overlay" role="dialog" aria-label="Hasil ekspor">
      <div className="dialog">
        <div className="thumbs">
          {urls.map((u, i) => files[i].type.startsWith('video/')
            ? <video key={u} src={u} muted loop autoPlay playsInline controls aria-label={`Slide ${i + 1} (video)`} />
            : <img key={u} src={u} alt={`Slide ${i + 1}`} />)}
        </div>
        <p>{files.length} file siap. Urutannya sudah sesuai slide.</p>
        {files.length > IG_MAX_SLIDES && (
          <p className="hint">⚠️ Instagram maksimal {IG_MAX_SLIDES} slide per post. Untuk Instagram, bagi jadi 2 post; TikTok menerima sampai {MAX_SLIDES}.</p>
        )}
        <div className="row tools">
          {canShareFiles(files) && <button className="primary" onClick={() => shareOrDownload(files)}>Bagikan</button>}
          <button onClick={() => downloadAll(files)}>Unduh semua</button>
          <button onClick={close}>Tutup</button>
        </div>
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
  const [stickers, setStickers] = useState(false);
  const [exported, setExported] = useState<File[] | null>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<HTMLInputElement>(null);

  // Autosave: 500 ms after the last change, when the tab is hidden, and when the
  // editor closes (leaving within 500 ms must not lose the last edit).
  // Only unsaved changes are written, so merely opening a project keeps its date.
  const latest = useRef<Project | null | undefined>(undefined);
  const saved = useRef<Project | null | undefined>(undefined);
  const flush = useCallback(() => {
    const p = latest.current;
    if (!p || p === saved.current) return;
    saved.current = p;
    saveProject({ ...p, updatedAt: Date.now() }).catch(e => {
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

  // Slide actions target the selected layer's slide; otherwise the one in the middle of the view.
  const currentSlide = () => {
    const sel = project.layers.find(l => l.id === selectedId);
    if (!sel) return visibleSlide();
    const b = bounds(sel);
    return Math.min(project.slides - 1, Math.max(0, Math.floor((b.x + b.width / 2) / slide.w)));
  };

  // The slide in the middle of the visible scroll area: new items land where the user is looking.
  const visibleSlide = () => {
    const stage = stageRef.current;
    const wrap = stage?.container().parentElement;
    if (!stage || !wrap) return 0;
    const i = Math.floor((wrap.scrollLeft + wrap.clientWidth / 2) / (slide.w * stage.scaleX()));
    return Math.min(project.slides - 1, Math.max(0, i));
  };

  const addPhotos = async (files: FileList) => {
    setBusy('Mengimpor…');
    try {
      const start = visibleSlide();
      const layers: Layer[] = [];
      for (const [k, f] of [...files].entries()) {
        const { blob, w: bw, h: bh, video, cutout } = await importMedia(f);
        // Panorama (much wider than one slide): cover the whole strip — the seamless case.
        // Otherwise cover one slide, one photo per slide (photo dump).
        const pano = !cutout && bw / bh >= 1.5 * (slide.w / slide.h);
        const area = pano ? { x: 0, w: slide.w * project.slides } : { x: Math.min(project.slides - 1, start + k) * slide.w, w: slide.w };
        // Cut-outs land as a sticker: half a slide wide, centred, not stretched to cover.
        const cover = cutout ? (slide.w * 0.5) / Math.max(bw, bh) : Math.max(area.w / bw, slide.h / bh);
        const width = bw * cover, height = bh * cover;
        layers.push({
          id: uid(), type: 'photo', blobId: await putBlob(blob), rotation: 0, ...(video && { video }),
          width, height, x: area.x + (area.w - width) / 2, y: (slide.h - height) / 2,
        });
      }
      update(p => ({ ...p, layers: [...p.layers, ...layers] }));
      setSelectedId(layers.at(-1)?.id ?? null);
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
  };

  // Fill a template slot (or swap a photo) keeping the frame; crop the new photo to cover it.
  const replacePhoto = async (file: File) => {
    const target = project.layers.find(l => l.id === selectedId);
    if (target?.type !== 'photo') return;
    setBusy('Mengimpor…');
    try {
      const { blob, w, h, video } = await importMedia(file);
      const crop = coverCrop(w, h, target.width, target.height);
      const blobId = await putBlob(blob);
      changeLayer(target.id, { blobId, crop, video, media: { w, h } });
    } catch (e) {
      alert(`Gagal mengimpor: ${(e as Error).message}. Format HEIC hanya didukung di Safari.`);
    } finally {
      setBusy('');
    }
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

  const addShape = () => {
    const i = visibleSlide();
    const layer: Layer = {
      id: uid(), type: 'shape', shape: 'rect', fill: '#ff2d78', cornerRadius: 40, rotation: 0,
      width: 600, height: 300, x: i * slide.w + (slide.w - 600) / 2, y: slide.h / 2 - 150,
    };
    update(p => ({ ...p, layers: [...p.layers, layer] }));
    setSelectedId(layer.id);
  };

  const remove = (l: Layer) => {
    update(p => removeLayer(p, l.id));
    setSelectedId(null);
  };

  return (
    <div className="app">
      <header className="bar">
        <a href="#/" className="back" aria-label="Kembali ke daftar proyek">←</a>
        <button onClick={() => step('undo')} disabled={!canUndo(hist!)} aria-label="Urungkan" title="Urungkan (⌘Z)">↶</button>
        <button onClick={() => step('redo')} disabled={!canRedo(hist!)} aria-label="Ulangi" title="Ulangi (⇧⌘Z)">↷</button>
        <input className="name" value={project.name} onChange={e => update(p => ({ ...p, name: e.target.value }))} aria-label="Nama proyek" />
        <select value={project.aspect} onChange={e => update(p => setAspect(p, e.target.value as Aspect))} aria-label="Rasio">
          {Object.keys(SLIDE_SIZES).map(a => <option key={a}>{a}</option>)}
        </select>
        <span className="stepper">
          <button onClick={() => update(p => setSlides(p, p.slides - 1))} disabled={project.slides <= 1} aria-label="Kurangi slide">−</button>
          <span>{project.slides} slide</span>
          <button onClick={() => update(p => setSlides(p, p.slides + 1))} disabled={project.slides >= MAX_SLIDES} aria-label="Tambah slide">+</button>
        </span>
        <input type="color" value={project.background} onChange={e => update(p => ({ ...p, background: e.target.value }))} aria-label="Warna background" />
      </header>

      <Canvas project={project} selectedId={selectedId} onSelect={setSelectedId} onChange={changeLayer} stageRef={stageRef} />

      <footer className="bottom">
        {selected && (
          <LayerPanel
            layer={selected}
            onChange={patch => changeLayer(selected.id, patch)}
            onMove={dir => update(p => moveLayer(p, selected.id, dir))}
            onRemove={() => remove(selected)}
            onReplacePhoto={() => replaceRef.current?.click()}
          />
        )}
        {stickers && (
          <div className="row chips stickers" role="group" aria-label="Stiker">
            {STICKERS.map(e => <button key={e} onClick={() => { addText(e, 220, 300); setStickers(false); }}>{e}</button>)}
          </div>
        )}
        <div className="row tools">
          <button onClick={() => fileRef.current?.click()}>+ Foto/Video</button>
          <button onClick={() => addText()}>+ Teks</button>
          <button onClick={() => setStickers(v => !v)} aria-expanded={stickers}>+ Stiker</button>
          <button onClick={addShape}>+ Bentuk</button>
          <button onClick={() => { update(p => duplicateSlide(p, currentSlide())); setSelectedId(null); }} disabled={project.slides >= MAX_SLIDES}>⧉ Duplikat slide</button>
          <button onClick={() => {
            const i = currentSlide();
            if (confirm(`Hapus slide ${i + 1} beserta isinya?`)) { update(p => deleteSlide(p, i)); setSelectedId(null); }
          }} disabled={project.slides <= 1}>Hapus slide</button>
          <button className="primary" onClick={doExport}>Ekspor</button>
        </div>
        <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={e => { if (e.target.files?.length) addPhotos(e.target.files); e.target.value = ''; }} />
        <input ref={replaceRef} type="file" accept="image/*,video/*" hidden onChange={e => { const f = e.target.files?.[0]; if (f) replacePhoto(f); e.target.value = ''; }} />
      </footer>
      {exported && <ExportDialog files={exported} onClose={() => setExported(null)} />}
      {busy && <div className="overlay">{busy}</div>}
    </div>
  );
}
