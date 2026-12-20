import { useEffect, useState } from 'react';
import { canvasSize, newProject, SLIDE_SIZES, type Project } from './model';
import { CATEGORIES, fromTemplate, TEMPLATES, type Template } from './templates';
import { sceneCanvas, type Scene } from './scenes';
import { downloadAll } from './share';
import { deleteProject, exportBackup, gcBlobs, importBackup, listProjects, loadProject, requestPersist, saveProject } from './store';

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
          return l.shape === 'ellipse'
            ? <ellipse key={i} cx={l.x + l.width / 2} cy={l.y + l.height / 2} rx={l.width / 2} ry={l.height / 2} fill={l.fill} opacity={l.opacity ?? 1} stroke={l.stroke} strokeWidth={l.strokeWidth} transform={rot} />
            : <rect key={i} x={l.x} y={l.y} width={l.width} height={l.height} rx={l.cornerRadius} fill={l.fill} opacity={l.opacity ?? 1} stroke={l.stroke} strokeWidth={l.strokeWidth} transform={rot} />;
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

export function ProjectList() {
  const [items, setItems] = useState<Meta[] | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const refresh = () => listProjects().then(setItems);
  // No editor is open here, so orphaned photo blobs can be cleaned safely.
  useEffect(() => { refresh(); gcBlobs(); }, []);

  return (
    <div className="home">
      <header className="home-head">
        <h1 className="logo"><img src="/favicon.svg" alt="" width={40} height={40} />yrll</h1>
        <label className="button">
          Impor backup
          {/* no accept filter: iOS greys out unknown extensions; the file's magic bytes are checked instead */}
          <input type="file" hidden onChange={async e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try { location.hash = `#/p/${(await importBackup(f)).id}`; } catch (err) { alert((err as Error).message); }
          }} />
        </label>
        <button className="primary" onClick={() => openNew(newProject())}>+ Proyek kosong</button>
      </header>
      {!!items?.length && (
      <section>
        <h2>Proyek kamu</h2>
        <ul className="projects">
          {items?.map(p => (
            <li key={p.id}>
              <a href={`#/p/${p.id}`}>
                <strong>{p.name || 'Untitled'}</strong>
                <span className="muted">{new Date(p.updatedAt).toLocaleString()}</span>
              </a>
              <button
                aria-label={`Backup ${p.name}`}
                title="Simpan proyek + foto/video ke satu file .yrll (untuk pindah device)"
                onClick={async () => { const full = await loadProject(p.id); if (full) downloadAll([await exportBackup(full)]); }}
              >
                Backup
              </button>
              <button
                className="danger"
                aria-label={`Hapus ${p.name}`}
                onClick={async () => {
                  if (!confirm(`Hapus "${p.name}"? Foto di dalamnya ikut terhapus.`)) return;
                  await deleteProject(p.id);
                  refresh();
                }}
              >
                Hapus
              </button>
            </li>
          ))}
        </ul>
      </section>
      )}
      <section>
        <h2>Mulai dari template</h2>
        <div className="chips">
          <button className={cat ? '' : 'on'} onClick={() => setCat(null)}>Semua ({TEMPLATES.length})</button>
          {CATEGORIES.map(c => (
            <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <ul className="templates">
          {TEMPLATES.filter(t => !cat || t.category === cat).map(t => (
            <li key={t.name}>
              <button onClick={() => openNew(fromTemplate(t))}>
                <TemplateThumb t={t} />
                <strong>{t.name}</strong>
                <span className="muted">{t.slides} slide · {t.aspect}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
