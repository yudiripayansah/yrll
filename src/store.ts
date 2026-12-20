import { createStore, del, delMany, get, getMany, keys, set } from 'idb-keyval';
import type { Project } from './model';

const db = createStore('yrll', 'kv');
type Meta = Pick<Project, 'id' | 'name' | 'updatedAt'>;

export const saveProject = (p: Project) => set(`project:${p.id}`, p, db);
export const loadProject = (id: string) => get<Project>(`project:${id}`, db);

export async function listProjects(): Promise<Meta[]> {
  const ks = (await keys(db)).filter(k => String(k).startsWith('project:'));
  const ps = await getMany<Project>(ks, db);
  return ps.filter(p => !!p).map(({ id, name, updatedAt }) => ({ id, name, updatedAt })).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteProject(id: string): Promise<void> {
  const p = await loadProject(id);
  if (!p) return;
  const blobKeys = p.layers.flatMap(l => (l.type === 'photo' ? [`blob:${l.blobId}`] : []));
  await delMany(blobKeys, db);
  await del(`project:${id}`, db);
}

export async function putBlob(blob: Blob): Promise<string> {
  const id = crypto.randomUUID();
  await set(`blob:${id}`, blob, db);
  return id;
}
export const getBlob = (id: string) => get<Blob>(`blob:${id}`, db);
export const deleteBlob = (id: string) => del(`blob:${id}`, db);

// Phone photos can be 48MP+: shrink on import so storage and canvas memory stay sane.
export async function downscaleImage(file: Blob, maxSide = 4096): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = maxSide / Math.max(bmp.width, bmp.height);
  if (k >= 1) { bmp.close(); return file; }
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'; // keep sticker transparency
  const out = await new Promise<Blob | null>(r => c.toBlob(r, type, 0.92));
  if (!out) throw new Error('Gagal memperkecil foto');
  return out;
}

export const requestPersist = async () => (await navigator.storage?.persist?.()) ?? false;
