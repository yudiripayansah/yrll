import { createStore, del, delMany, get, getMany, keys, set } from 'idb-keyval';
import { fitPixels, SLIDE_SIZES, uid, type Project } from './model';

const db = createStore('yrll', 'kv');
type Meta = Pick<Project, 'id' | 'name' | 'updatedAt'>;

export const saveProject = (p: Project) => set(`project:${p.id}`, p, db);
export const loadProject = (id: string) => get<Project>(`project:${id}`, db);

export async function listProjects(): Promise<Meta[]> {
  const ks = (await keys(db)).filter(k => String(k).startsWith('project:'));
  const ps = await getMany<Project>(ks, db);
  return ps.filter(p => !!p).map(({ id, name, updatedAt }) => ({ id, name, updatedAt })).sort((a, b) => b.updatedAt - a.updatedAt);
}

export const allProjects = async () =>
  (await getMany<Project>((await keys(db)).filter(k => String(k).startsWith('project:')), db)).filter(p => !!p);

export const blobIds = (p: Project) => [...new Set(p.layers.flatMap(l => (l.type === 'photo' && l.blobId ? [l.blobId] : [])))];

// A deleted project leaves a tombstone so sync can delete it on the server (and its photos) too.
export interface Tombstone { at: number; blobs: string[] }

export async function deleteProject(id: string, opts: { tombstone?: boolean } = {}): Promise<void> {
  const p = await loadProject(id);
  if (!p) return;
  const blobs = blobIds(p);
  await delMany(blobs.map(b => `blob:${b}`), db);
  await del(`project:${id}`, db);
  if (opts.tombstone !== false) await set(`gone:${id}`, { at: Date.now(), blobs } satisfies Tombstone, db);
}

export async function tombstones(): Promise<Map<string, Tombstone>> {
  const ks = (await keys(db)).filter(k => String(k).startsWith('gone:'));
  const vs = await getMany<Tombstone>(ks, db);
  return new Map(ks.map((k, i) => [String(k).slice(5), vs[i]!]));
}
export const dropTombstone = (id: string) => del(`gone:${id}`, db);

// Photo/video ids are random and never change content, so "uploaded once" stays true —
// per account: signing in with another account must upload them again.
export const isUploaded = async (account: string, id: string) => !!(await get(`up:${account}:${id}`, db));
export const markUploaded = (account: string, id: string) => set(`up:${account}:${id}`, 1, db);
export const putBlobAs = (id: string, blob: Blob) => set(`blob:${id}`, blob, db);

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

// Backup file (.yrll): "YRLL1" + u32 header length + JSON header + the raw photo/video bytes.
// Raw bytes, not base64, so a video backup is not a third bigger.
const MAGIC = 'YRLL1';

export async function exportBackup(p: Project): Promise<File> {
  const ids = blobIds(p);
  const blobs = (await Promise.all(ids.map(async id => ({ id, blob: await getBlob(id) })))).filter(b => b.blob) as { id: string; blob: Blob }[];
  const header = new TextEncoder().encode(JSON.stringify({ project: p, blobs: blobs.map(b => ({ id: b.id, type: b.blob.type, size: b.blob.size })) }));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, header.length, true);
  const name = (p.name.replace(/[^\w\- ]+/g, '').trim() || 'proyek') + '.yrll';
  return new File([MAGIC, len, header, ...blobs.map(b => b.blob)], name, { type: 'application/octet-stream' });
}

export async function importBackup(file: Blob): Promise<Project> {
  const head = new Uint8Array(await file.slice(0, 9).arrayBuffer());
  if (head.length < 9 || new TextDecoder().decode(head.slice(0, 5)) !== MAGIC) throw new Error('Bukan file backup yrll');
  const broken = new Error('File backup rusak atau tidak lengkap');
  const n = new DataView(head.buffer).getUint32(5, true);
  if (n > file.size - 9) throw broken;
  let parsed: { project: Project; blobs: { id: string; type: string; size: number }[] };
  try { parsed = JSON.parse(await file.slice(9, 9 + n).text()); } catch { throw broken; }
  const { project, blobs } = parsed;
  if (!project || !Array.isArray(project.layers) || !(project.aspect in SLIDE_SIZES) || !Array.isArray(blobs)
    || blobs.reduce((sum, b) => sum + b.size, 0) !== file.size - 9 - n) throw broken;
  // New ids everywhere: the copy must not share blobs with an original still on this device.
  const map = new Map<string, string>();
  let at = 9 + n;
  for (const b of blobs) {
    map.set(b.id, await putBlob(file.slice(at, at + b.size, b.type)));
    at += b.size;
  }
  const copy: Project = {
    ...project, id: uid(), updatedAt: Date.now(),
    layers: project.layers.map(l => (l.type === 'photo' && l.blobId ? { ...l, blobId: map.get(l.blobId) ?? '' } : l)),
  };
  await saveProject(copy);
  return copy;
}
