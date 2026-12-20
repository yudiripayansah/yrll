import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { newProject, type Project } from './model';
import { exportBackup, importBackup, deleteProject, gcBlobs, getBlob, listProjects, loadProject, putBlob, saveProject } from './store';

const photo = (blobId: string) => ({ id: blobId + '-l', type: 'photo' as const, blobId, x: 0, y: 0, width: 10, height: 10, rotation: 0 });

test('save then load returns the same project', async () => {
  const p = newProject('a');
  await saveProject(p);
  expect(await loadProject(p.id)).toEqual(p);
});

test('listProjects is newest first', async () => {
  const old: Project = { ...newProject('old'), updatedAt: 1 };
  const fresh: Project = { ...newProject('fresh'), updatedAt: 2 };
  await saveProject(old);
  await saveProject(fresh);
  const names = (await listProjects()).map(p => p.name);
  expect(names.indexOf('fresh')).toBeLessThan(names.indexOf('old'));
});

test('deleteProject removes the project and its photo blobs', async () => {
  const b1 = await putBlob(new Blob(['x']));
  const b2 = await putBlob(new Blob(['y']));
  const keep = await putBlob(new Blob(['z']));
  const p: Project = { ...newProject('del'), layers: [photo(b1), photo(b2)] };
  await saveProject(p);
  await deleteProject(p.id);
  expect(await loadProject(p.id)).toBeUndefined();
  expect(await getBlob(b1)).toBeUndefined();
  expect(await getBlob(b2)).toBeUndefined();
  expect(await getBlob(keep)).toBeDefined();
});

test('gcBlobs deletes only blobs no saved project references', async () => {
  const used = await putBlob(new Blob(['u']));
  const orphan = await putBlob(new Blob(['o']));
  await saveProject({ ...newProject('gc'), layers: [photo(used)] });
  await gcBlobs();
  expect(await getBlob(used)).toBeDefined();
  expect(await getBlob(orphan)).toBeUndefined();
});

test('backup round trip: a copy with its own blobs, so deleting one never breaks the other', async () => {
  const b = await putBlob(new Blob(['photo-bytes'], { type: 'image/jpeg' }));
  const p: Project = { ...newProject('trip'), layers: [photo(b), photo('')] };
  await saveProject(p);
  const file = await exportBackup(p);
  const copy = await importBackup(file);
  expect(copy.id).not.toBe(p.id);
  expect(copy.name).toBe('trip');
  const nb = (copy.layers[0] as { blobId: string }).blobId;
  expect(nb).not.toBe(b);
  expect((copy.layers[1] as { blobId: string }).blobId).toBe(''); // empty slot stays empty
  await deleteProject(p.id);
  const got = await getBlob(nb);
  expect(await got!.text()).toBe('photo-bytes');
  expect(got!.type).toBe('image/jpeg');
  expect(await loadProject(copy.id)).toEqual(copy);
});

test('importBackup rejects a file that is not a backup', async () => {
  await expect(importBackup(new Blob(['hello world']))).rejects.toThrow('Bukan file backup yrll');
});

test('importBackup rejects a truncated backup instead of saving broken photos', async () => {
  const b = await putBlob(new Blob(['0123456789'], { type: 'image/jpeg' }));
  const file = await exportBackup({ ...newProject('cut'), layers: [photo(b)] });
  await expect(importBackup(file.slice(0, file.size - 3))).rejects.toThrow('rusak');
  await expect(importBackup(new Blob(['YRLL'])) ).rejects.toThrow('Bukan file backup yrll');
});

test('importBackup rejects a header without a valid project', async () => {
  const head = new TextEncoder().encode(JSON.stringify({ project: { name: 'x', aspect: 'nope', layers: [] }, blobs: [] }));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, head.length, true);
  await expect(importBackup(new Blob(['YRLL1', len, head]))).rejects.toThrow('rusak');
});
