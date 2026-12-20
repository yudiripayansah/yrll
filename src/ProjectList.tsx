import { useEffect, useState } from 'react';
import { newProject, type Project } from './model';
import { deleteProject, listProjects, requestPersist, saveProject } from './store';

type Meta = Pick<Project, 'id' | 'name' | 'updatedAt'>;

async function openNew(p: Project) {
  await saveProject(p);
  requestPersist(); // ask the browser not to evict our storage (Safari)
  location.hash = `#/p/${p.id}`;
}

export function ProjectList() {
  const [items, setItems] = useState<Meta[] | null>(null);
  const refresh = () => listProjects().then(setItems);
  useEffect(() => { refresh(); }, []);

  return (
    <div className="home">
      <header className="home-head">
        <h1>yrll</h1>
        <button className="primary" onClick={() => openNew(newProject())}>+ Proyek kosong</button>
      </header>
      <section>
        <h2>Proyek kamu</h2>
        {items?.length === 0 && <p className="muted">Belum ada proyek. Mulai dari proyek kosong atau template.</p>}
        <ul className="projects">
          {items?.map(p => (
            <li key={p.id}>
              <a href={`#/p/${p.id}`}>
                <strong>{p.name || 'Untitled'}</strong>
                <span className="muted">{new Date(p.updatedAt).toLocaleString()}</span>
              </a>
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
    </div>
  );
}
