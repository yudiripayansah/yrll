import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { newProject, type Project } from './model';
import { deleteProject, gcBlobs, getBlob, listProjects, loadProject, putBlob, saveProject } from './store';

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
