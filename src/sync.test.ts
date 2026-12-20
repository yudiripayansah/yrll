import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { clear, createStore } from 'idb-keyval';
import { newProject, type Project } from './model';
import { deleteProject, getBlob, loadProject, putBlob, saveProject } from './store';
import { syncOnce, type Remote, type RemoteRow } from './sync';

const photo = (blobId: string) => ({ id: blobId + '-l', type: 'photo' as const, blobId, x: 0, y: 0, width: 10, height: 10, rotation: 0 });

// In-memory stand-in for the Supabase table + storage bucket.
function fakeRemote(account = 'akun-1') {
  const rows = new Map<string, RemoteRow & { data: Project | null }>();
  const files = new Map<string, Blob>();
  const uploads: string[] = [];
  let failUpload: string | null = null;
  const r: Remote = {
    account,
    list: async () => [...rows.values()].map(({ id, updatedAt, deleted }) => ({ id, updatedAt, deleted })),
    get: async id => rows.get(id)?.data ?? null,
    put: async p => { rows.set(p.id, { id: p.id, updatedAt: p.updatedAt, deleted: false, data: structuredClone(p) }); },
    remove: async (id, at, blobs) => { rows.set(id, { id, updatedAt: at, deleted: true, data: null }); blobs.forEach(b => files.delete(b)); },
    upload: async (id, blob) => { if (id === failUpload) throw new Error('too big'); uploads.push(id); files.set(id, blob); },
    download: async id => { const f = files.get(id); if (!f) throw new Error('missing'); return f; },
  };
  return { r, rows, files, uploads, failOn: (id: string | null) => { failUpload = id; } };
}

beforeEach(() => clear(createStore('yrll', 'kv')));

test('pushes a local-only project together with its photos', async () => {
  const b = await putBlob(new Blob(['img']));
  const p: Project = { ...newProject('lokal'), layers: [photo(b)] };
  await saveProject(p);
  const f = fakeRemote();
  const res = await syncOnce(f.r);
  expect(f.rows.get(p.id)?.data).toEqual(p);
  expect(await f.files.get(b)?.text()).toBe('img');
  expect(res).toMatchObject({ pushed: 1, pulled: 0, errors: [] });
});

test('pulls a project that only exists on the server, photos included', async () => {
  const f = fakeRemote();
  const p: Project = { ...newProject('dari HP'), layers: [photo('b1')] };
  await f.r.put(p);
  f.files.set('b1', new Blob(['hp']));
  const res = await syncOnce(f.r);
  expect(await loadProject(p.id)).toEqual(p);
  expect(await (await getBlob('b1'))?.text()).toBe('hp');
  expect(res).toMatchObject({ pulled: 1, pushed: 0 });
});

test('the newer copy wins in both directions', async () => {
  const f = fakeRemote();
  const a: Project = { ...newProject('a'), updatedAt: 100 };
  const b: Project = { ...newProject('b'), updatedAt: 100 };
  await saveProject({ ...a, name: 'a lokal baru', updatedAt: 200 });
  await saveProject({ ...b, name: 'b lokal lama', updatedAt: 50 });
  await f.r.put({ ...a, name: 'a server lama' });
  await f.r.put({ ...b, name: 'b server baru' });
  await syncOnce(f.r);
  expect(f.rows.get(a.id)?.data?.name).toBe('a lokal baru');
  expect((await loadProject(b.id))?.name).toBe('b server baru');
});

test('a project already in sync is not sent or fetched again', async () => {
  const b = await putBlob(new Blob(['x']));
  await saveProject({ ...newProject('sama'), layers: [photo(b)] });
  const f = fakeRemote();
  await syncOnce(f.r);
  const again = await syncOnce(f.r);
  expect(again).toMatchObject({ pushed: 0, pulled: 0 });
  expect(f.uploads).toEqual([b]);
});

test('an edited project re-uploads only photos the server does not have yet', async () => {
  const old = await putBlob(new Blob(['old']));
  const p: Project = { ...newProject('edit'), layers: [photo(old)], updatedAt: 1 };
  await saveProject(p);
  const f = fakeRemote();
  await syncOnce(f.r);
  const added = await putBlob(new Blob(['new']));
  await saveProject({ ...p, layers: [photo(old), photo(added)], updatedAt: 2 });
  await syncOnce(f.r);
  expect(f.uploads).toEqual([old, added]);
});

test('deleting on this device deletes on the server, photos included', async () => {
  const b = await putBlob(new Blob(['x']));
  const p: Project = { ...newProject('hapus'), layers: [photo(b)] };
  await saveProject(p);
  const f = fakeRemote();
  await syncOnce(f.r);
  await deleteProject(p.id);
  await syncOnce(f.r);
  expect(f.rows.get(p.id)?.deleted).toBe(true);
  expect(f.files.has(b)).toBe(false);
});

test('a project deleted on another device is deleted here', async () => {
  const p: Project = { ...newProject('dihapus di HP'), updatedAt: 1 };
  await saveProject(p);
  const f = fakeRemote();
  await syncOnce(f.r);
  await f.r.remove(p.id, 5, []);
  await syncOnce(f.r);
  expect(await loadProject(p.id)).toBeUndefined();
});

test('editing after another device deleted it brings the project back', async () => {
  const p: Project = { ...newProject('hidup lagi'), updatedAt: 1 };
  const f = fakeRemote();
  await saveProject(p);
  await syncOnce(f.r);
  await f.r.remove(p.id, 5, []);
  await saveProject({ ...p, updatedAt: 9 });
  await syncOnce(f.r);
  expect(f.rows.get(p.id)).toMatchObject({ deleted: false, updatedAt: 9 });
});

test('a failed photo upload keeps that project off the server and syncs the rest', async () => {
  const big = await putBlob(new Blob(['video besar']));
  const bad: Project = { ...newProject('gagal'), layers: [photo(big)] };
  const ok: Project = newProject('aman');
  await saveProject(bad);
  await saveProject(ok);
  const f = fakeRemote();
  f.failOn(big);
  const res = await syncOnce(f.r);
  expect(f.rows.has(bad.id)).toBe(false); // never a server row pointing at a photo it lacks
  expect(f.rows.has(ok.id)).toBe(true);
  expect(res.errors).toEqual([expect.stringContaining('gagal')]);
  f.failOn(null);
  await syncOnce(f.r); // retried next time
  expect(f.rows.has(bad.id)).toBe(true);
});

test('only: pushes just that project and never pulls or deletes', async () => {
  const f = fakeRemote();
  const mine: Project = newProject('dibuka');
  const other: Project = newProject('lain');
  await saveProject(mine);
  await saveProject(other);
  const theirs: Project = newProject('di server');
  await f.r.put(theirs);
  await syncOnce(f.r, { only: mine.id });
  expect(f.rows.has(mine.id)).toBe(true);
  expect(f.rows.has(other.id)).toBe(false);
  expect(await loadProject(theirs.id)).toBeUndefined();
});

test('photos marked as uploaded for one account are still uploaded to another account', async () => {
  const b = await putBlob(new Blob(['x']));
  await saveProject({ ...newProject('pindah akun'), layers: [photo(b)] });
  await syncOnce(fakeRemote('akun-tes').r);
  const real = fakeRemote('akun-asli');
  await syncOnce(real.r);
  expect(real.files.has(b)).toBe(true);
});
