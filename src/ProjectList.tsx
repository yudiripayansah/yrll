import {
  Archive, Baby, Bot, Cake, Clapperboard, Dumbbell, Footprints, GraduationCap, Heart, ImagePlus, LayoutGrid, Megaphone, PawPrint, Plane,
  Plus, Search, Send, Shirt, Store, Trash2, TrendingUp, Upload, Users, Utensils, type LucideIcon,
} from 'lucide-react';
import { svgPath } from './shapes';
import { Account } from './Account';
import { useEffect, useRef, useState } from 'react';
import { canvasSize, newProject, SLIDE_SIZES, type Project } from './model';
import { CATEGORIES, fromTemplate, photoCount, searchTemplates, TEMPLATES, type Template } from './templates';
import { sceneCanvas, type Scene } from './scenes';
import { downloadAll } from './share';
import { deleteProject, exportBackup, gcBlobs, importBackup, listProjects, loadProject, requestPersist, saveProject } from './store';
import { useAuth } from './auth';
import { exclusive, syncNow, useSyncState } from './sync';

type Meta = Pick<Project, 'id' | 'name' | 'updatedAt'>;

async function openNew(p: Project) {
  await saveProject(p);
  requestPersist(); // ask the browser not to evict our storage (Safari)
  location.hash = `#/p/${p.id}`;
}

// Preview drawn straight from the template data: shapes, scene illustrations, text, slide guides.
const thumbCache = new Map<Scene, string>();
const sceneThumb = (sc: Scene) => {
  if (!thumbCache.has(sc)) thumbCache.set(sc, sceneCanvas(sc, 240, 240).toDataURL('image/jpeg', 0.7));
  return thumbCache.get(sc)!;
};

function TemplateThumb({ t }: { t: Template }) {
  const { w, h } = canvasSize({ ...newProject(), aspect: t.aspect, slides: t.slides });
  const sw = SLIDE_SIZES[t.aspect].w;
  return (
    // Long carousels: preview the first 4 slides so they stay readable.
    <svg viewBox={`0 0 ${Math.min(w, 4 * sw)} ${h}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect width={w} height={h} fill={t.background} />
      {t.layers.map((l, i) => {
        const rot = `rotate(${l.rotation} ${l.x} ${l.y})`;
        if (l.type === 'photo')
          return <image key={i} href={sceneThumb(l.scene ?? 'sunset')} x={l.x} y={l.y} width={l.width} height={l.height} preserveAspectRatio="xMidYMid slice" transform={rot} />;
        if (l.type === 'shape')
          return <path key={i} d={svgPath(l.shape, l.width, l.height, l.cornerRadius)} fill={l.fill} opacity={l.opacity ?? 1} stroke={l.stroke} strokeWidth={l.strokeWidth} transform={`${rot} translate(${l.x} ${l.y})`} />;
        return (
          <text key={i} x={l.x + (l.align === 'center' ? l.width / 2 : l.align === 'right' ? l.width : 0)} y={l.y + l.fontSize}
            fontSize={l.fontSize} fontFamily={l.fontFamily} fontStyle={l.fontStyle === 'italic' ? 'italic' : undefined}
            fontWeight={l.fontStyle === 'bold' ? 700 : undefined} fill={l.fill} transform={rot}
            textAnchor={l.align === 'center' ? 'middle' : l.align === 'right' ? 'end' : 'start'}>{l.text.split('\n')[0]}</text>
        );
      })}
      {Array.from({ length: t.slides - 1 }, (_, i) => (
        <line key={i} x1={(i + 1) * sw} x2={(i + 1) * sw} y1={0} y2={h} stroke="#ff2d78" strokeWidth={w / 300} strokeDasharray={`${w / 100} ${w / 150}`} />
      ))}
    </svg>
  );
}

const CAT_ICON: Record<string, LucideIcon> = {
  'Dasar': LayoutGrid, 'Jalan-jalan': Plane, 'Kuliner': Utensils, 'Jualan makanan': Store, 'Jualan sepatu': Footprints,
  'Jualan baju': Shirt, 'Promosi produk': Megaphone, 'Action figure': Bot, 'Masa kecil': Baby, 'Ulang tahun': Cake,
  'Anniversary': Heart, 'Bareng teman': Users, 'Review film': Clapperboard, 'Marketing': TrendingUp, 'Wisuda': GraduationCap,
  'Hewan peliharaan': PawPrint, 'Olahraga': Dumbbell,
};

const when = (t: number) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function ProjectList() {
  const [items, setItems] = useState<Meta[] | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const refresh = () => listProjects().then(setItems);
  const userId = useAuth().user?.id;
  const synced = useSyncState().at;
  // No editor is open here, so orphaned photo blobs can be cleaned safely (after any sync in flight).
  useEffect(() => { refresh(); exclusive(gcBlobs); }, []);
  useEffect(() => { if (userId) syncNow(); }, [userId]);
  useEffect(() => { if (synced) refresh(); }, [synced]);
  const shown = searchTemplates(q, cat);

  return (
    <div className="home">
      <header className="home-head">
        <h1 className="logo"><img src="/favicon.svg" alt="" width={40} height={40} />yrll</h1>
        <label className="button ghost" aria-label="Impor backup">
          <Upload size={18} />Impor<span className="hide-sm">&nbsp;backup</span>
          {/* no accept filter: iOS greys out unknown extensions; the file's magic bytes are checked instead */}
          <input type="file" hidden onChange={async e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try { location.hash = `#/p/${(await importBackup(f)).id}`; } catch (err) { alert((err as Error).message); }
          }} />
        </label>
        <Account />
      </header>

      <section className="start">
        <h2>Mau bikin post apa hari ini?</h2>
        {items && !items.length && (
          <ol className="steps">
            <li data-tone="slide"><span className="badge"><LayoutGrid size={20} /></span><span><b>Pilih template</b><small>{TEMPLATES.length} desain siap pakai</small></span></li>
            <li data-tone="photo"><span className="badge"><ImagePlus size={20} /></span><span><b>Isi foto &amp; video</b><small>Ketuk kotak bergaris di kanvas</small></span></li>
            <li data-tone="sticker"><span className="badge"><Send size={20} /></span><span><b>Kirim</b><small>Ke Instagram atau TikTok</small></span></li>
          </ol>
        )}
        <div className="start-actions">
          <a className="button primary big" href="#templates" onClick={e => {
            e.preventDefault();
            document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth' });
            searchRef.current?.focus({ preventScroll: true });
          }}><LayoutGrid size={20} />Pilih template</a>
          <button className="big" onClick={() => openNew(newProject())}><Plus size={20} />Mulai dari kosong</button>
        </div>
      </section>

      {!!items?.length && (
        <section>
          <h2>Lanjutkan</h2>
          <ul className="projects">
            {items.map(p => (
              <li key={p.id}>
                <a href={`#/p/${p.id}`}>
                  <strong>{p.name || 'Tanpa judul'}</strong>
                  <span className="muted">{when(p.updatedAt)}</span>
                </a>
                <div className="row">
                  <button className="mini" title="Simpan proyek + foto/video ke satu file .yrll (untuk pindah device)"
                    onClick={async () => { const full = await loadProject(p.id); if (full) downloadAll([await exportBackup(full)]); }}>
                    <Archive size={16} />Backup
                  </button>
                  <button className="mini danger" aria-label={`Hapus ${p.name}`} onClick={async () => {
                    if (!confirm(`Hapus "${p.name}"? Foto di dalamnya ikut terhapus.`)) return;
                    await deleteProject(p.id);
                    refresh();
                    syncNow();
                  }}>
                    <Trash2 size={16} />Hapus
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="templates">
        <h2>Template</h2>
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <input ref={searchRef} type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cari: sepatu, ultah, liburan…" aria-label="Cari template" />
        </label>
        <div className="chips" role="group" aria-label="Kategori template">
          <button className={cat ? '' : 'on'} aria-pressed={!cat} onClick={() => setCat(null)}>Semua <small>{TEMPLATES.length}</small></button>
          {CATEGORIES.map(c => {
            const Icon = CAT_ICON[c] ?? LayoutGrid;
            return <button key={c} className={cat === c ? 'on' : ''} aria-pressed={cat === c} onClick={() => setCat(c)}><Icon size={16} />{c}</button>;
          })}
        </div>
        {!shown.length && (
          <p className="empty">Belum ada template untuk “{q}”{cat && ` di ${cat}`}. Coba kata lain{cat && <>, atau <button className="link" onClick={() => setCat(null)}>cari di semua kategori</button></>}.</p>
        )}
        <ul className="templates">
          {shown.map(t => (
            <li key={t.name}>
              <button onClick={() => openNew(fromTemplate(t))}>
                <TemplateThumb t={t} />
                <strong>{t.name}</strong>
                <span className="muted">{t.slides} slide · {photoCount(t) ? `${photoCount(t)} foto` : 'tanpa foto'} · {t.aspect}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
