import type { SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { supabase } from './auth';
import type { Project } from './model';
import {
  allProjects, blobIds, deleteProject, dropTombstone, getBlob, isUploaded, loadProject, markUploaded,
  putBlobAs, saveProject, tombstones,
} from './store';

// Sync between this device (IndexedDB) and the account (Supabase table + storage bucket).
// Whole projects, newest updatedAt wins. ponytail: last-writer-wins on device clocks; two
// devices editing the same project offline keep only the later save. Merge per layer if that bites.

export interface RemoteRow { id: string; updatedAt: number; deleted: boolean }

export interface Remote {
  account: string; // whose server this is: upload marks are kept per account
  list(): Promise<RemoteRow[]>;
  get(id: string): Promise<Project | null>;
  put(p: Project): Promise<void>;
  remove(id: string, at: number, blobs: string[]): Promise<void>; // tombstone row + delete its photos
  upload(id: string, blob: Blob): Promise<void>; // must succeed when the file already exists
  download(id: string): Promise<Blob>;
}

export interface SyncResult { pushed: number; pulled: number; deleted: number; errors: string[] }

async function push(r: Remote, p: Project, force: boolean) {
  for (const id of blobIds(p)) {
    if (!force && await isUploaded(r.account, id)) continue;
    const blob = await getBlob(id);
    if (!blob) continue; // already missing on this device: nothing to send
    await r.upload(id, blob);
    await markUploaded(r.account, id);
  }
  await r.put(p); // only after every photo is up: a server row never points at a missing photo
}

async function pull(r: Remote, id: string, errors: string[]) {
  const p = await r.get(id);
  if (!p) return false;
  for (const b of blobIds(p)) {
    if (await getBlob(b)) continue;
    try { await putBlobAs(b, await r.download(b)); await markUploaded(r.account, b); }
    catch (e) { errors.push(`${p.name}: foto ${b.slice(0, 6)} tidak terunduh (${(e as Error).message})`); }
  }
  await saveProject(p);
  await dropTombstone(id);
  return true;
}

// One pass over every project. `only` (the open editor) pushes that project alone and never
// pulls or deletes, so nothing changes under the editor's feet.
export async function syncOnce(r: Remote, opts: { only?: string } = {}): Promise<SyncResult> {
  const res: SyncResult = { pushed: 0, pulled: 0, deleted: 0, errors: [] };
  const local = new Map((await allProjects()).map(p => [p.id, p]));
  const gone = await tombstones();
  const remote = new Map((await r.list()).map(row => [row.id, row]));
  const ids = opts.only ? [opts.only] : [...new Set([...local.keys(), ...gone.keys(), ...remote.keys()])];

  for (const id of ids) {
    const L = local.get(id), T = gone.get(id), R = remote.get(id);
    try {
      if (L) {
        if (!R || L.updatedAt > R.updatedAt) { await push(r, L, !!R?.deleted); res.pushed++; }
        else if (opts.only || R.updatedAt === L.updatedAt) continue;
        else if (R.deleted) { await deleteProject(id, { tombstone: false }); res.deleted++; }
        else if (await pull(r, id, res.errors)) res.pulled++;
      } else if (opts.only) {
        continue;
      } else if (T) {
        if (R && !R.deleted && R.updatedAt > T.at) { if (await pull(r, id, res.errors)) res.pulled++; } // edited elsewhere after our delete
        else { if (R && !R.deleted) { await r.remove(id, T.at, T.blobs); res.deleted++; } await dropTombstone(id); }
      } else if (R && !R.deleted && await pull(r, id, res.errors)) res.pulled++;
    } catch (e) {
      res.errors.push(`${L?.name ?? (await loadProject(id))?.name ?? id}: ${(e as Error).message}`);
    }
  }
  return res;
}

// The Supabase side: table `projects` + private bucket `media`, both scoped to the user by RLS
// (see supabase/schema.sql). Files live at `<user id>/<blob id>`.
export function supabaseRemote(sb: SupabaseClient, userId: string): Remote {
  const path = (id: string) => `${userId}/${id}`;
  const media = () => sb.storage.from('media');
  const ok = <T>({ data, error }: { data: T; error: { message: string } | null }) => { if (error) throw new Error(error.message); return data; };
  return {
    account: userId,
    list: async () => (ok(await sb.from('projects').select('id, updated_at, deleted')) ?? [])
      .map((x: { id: string; updated_at: number; deleted: boolean }) => ({ id: x.id, updatedAt: Number(x.updated_at), deleted: x.deleted })),
    get: async id => (ok(await sb.from('projects').select('data').eq('id', id).maybeSingle()) as { data: Project | null } | null)?.data ?? null,
    put: async p => { ok(await sb.from('projects').upsert({ user_id: userId, id: p.id, data: p, updated_at: p.updatedAt, deleted: false })); },
    remove: async (id, at, blobs) => {
      ok(await sb.from('projects').upsert({ user_id: userId, id, data: null, updated_at: at, deleted: true }));
      if (blobs.length) await media().remove(blobs.map(path)); // ponytail: a failed delete leaves orphan files; sweep the bucket if storage fills
    },
    upload: async (id, blob) => {
      const { error } = await media().upload(path(id), blob, { contentType: blob.type || 'application/octet-stream', upsert: false });
      if (error && !/exists|duplicate/i.test(error.message)) throw new Error(error.message);
    },
    download: async id => ok(await media().download(path(id))) as Blob,
  };
}

// ---- Runtime: one sync at a time, state for the UI ----

export interface SyncState { status: 'idle' | 'syncing' | 'error'; at?: number; message?: string }
let state: SyncState = { status: 'idle' };
const subs = new Set<() => void>();
const setState = (s: SyncState) => { state = s; subs.forEach(f => f()); };
export const useSyncState = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state);

// Sync, blob GC and editor pushes run one after another: GC must never see a photo that a
// pull has downloaded but whose project is not saved yet.
let chain: Promise<unknown> = Promise.resolve();
export function exclusive<T>(f: () => Promise<T>): Promise<T> {
  const next = chain.then(f, f);
  chain = next.catch(() => {});
  return next;
}

const friendly = (m: string) => /schema cache|does not exist|bucket not found/i.test(m)
  ? 'Database sync belum disiapkan di Supabase (jalankan supabase/schema.sql).' : m;

export function syncNow(opts: { only?: string } = {}): Promise<SyncResult | null> {
  return exclusive(async () => {
    const user = supabase && (await supabase.auth.getSession()).data.session?.user;
    if (!supabase || !user || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null;
    if (!opts.only) setState({ ...state, status: 'syncing' });
    try {
      const res = await syncOnce(supabaseRemote(supabase, user.id), opts);
      setState(res.errors.length
        ? { status: 'error', at: Date.now(), message: friendly(res.errors.join(' · ')) }
        : { status: 'idle', at: Date.now() });
      return res;
    } catch (e) {
      setState({ ...state, status: 'error', message: friendly((e as Error).message) });
      return null;
    }
  });
}

// The editor saves every half second; send the open project a few seconds after the last save.
let timer: ReturnType<typeof setTimeout> | undefined;
export function pushSoon(id: string) {
  clearTimeout(timer);
  timer = setTimeout(() => syncNow({ only: id }), 4000);
}
