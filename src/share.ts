export function canShareFiles(files: File[]): boolean {
  return typeof navigator.canShare === 'function' && navigator.canShare({ files });
}

// Call straight from a click handler: Safari drops user activation after any
// slow await, so files must already be exported before this runs.
export async function shareOrDownload(files: File[]): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (canShareFiles(files)) {
    try {
      await navigator.share({ files });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      // NotAllowedError etc.: fall through to download
    }
  }
  await downloadAll(files);
  return 'downloaded';
}

// Desktop app (Tauri): the webview cannot download, so ask for a folder once and write the files there.
async function saveToFolder(files: File[]): Promise<void> {
  const [{ open }, { writeFile }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs')]);
  const dir = await open({ directory: true, title: 'Simpan ke folder' });
  if (!dir) return;
  for (const f of files) await writeFile(`${dir}/${f.name}`, new Uint8Array(await f.arrayBuffer()));
  alert(`${files.length} file disimpan di ${dir}`);
}

export async function downloadAll(files: File[]): Promise<void> {
  if ('__TAURI_INTERNALS__' in globalThis) return saveToFolder(files);
  for (const [i, f] of files.entries()) {
    if (i) await new Promise(r => setTimeout(r, 200)); // Chrome blocks bursts of downloads
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }
}
