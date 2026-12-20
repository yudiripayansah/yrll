import { createStore, del, delMany, get, getMany, keys, set } from 'idb-keyval';
import { fitPixels, uid, type Project } from './model';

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
  const id = uid();
  await set(`blob:${id}`, blob, db);
  return id;
}
export const getBlob = (id: string) => get<Blob>(`blob:${id}`, db);

// Phone photos can be 48MP+: shrink on import so storage and canvas memory stay sane.
// 'from-image' applies EXIF rotation, matching how <img> (and so Konva) shows the photo.
export async function downscaleImage(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { w, h } = fitPixels(bmp.width, bmp.height);
  if (w === bmp.width) { bmp.close(); return file; }
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'; // keep sticker transparency
  const out = await new Promise<Blob | null>(r => c.toBlob(r, type, 0.92));
  if (!out) throw new Error('Gagal memperkecil foto');
  return out;
}

// Deletes photo blobs no saved project points at (removed layers, swapped photos,
// half-failed imports). Run when no editor is open so unsaved edits are not at risk.
export async function gcBlobs(): Promise<void> {
  const all = await keys(db);
  const projects = await getMany<Project>(all.filter(k => String(k).startsWith('project:')), db);
  const used = new Set(projects.flatMap(p => p?.layers.flatMap(l => (l.type === 'photo' ? [`blob:${l.blobId}`] : [])) ?? []));
  await delMany(all.filter(k => String(k).startsWith('blob:') && !used.has(String(k))), db);
}

export const requestPersist = async () => (await navigator.storage?.persist?.()) ?? false;
