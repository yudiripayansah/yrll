# yrll — Rencana Kerja

> **Untuk agen yang mengerjakan:** pakai superpowers:subagent-driven-development atau superpowers:executing-plans, task per task. Tiap langkah memakai checkbox (`- [ ]`).

**Goal:** Editor carousel Instagram yang "seamless" (seperti SCRL) untuk pemakaian pribadi. Bisa dibuka di web dan di-install di macOS, Windows, Android, dan iOS dari satu basis kode.

**Architecture:** Web app statis tanpa backend. Satu kanvas Konva selebar N slide; saat ekspor, tiap slide dirender terpisah menjadi JPEG. Data proyek dan foto disimpan di IndexedDB. Fase 1 dirilis sebagai PWA. Fase berikutnya membungkus frontend yang sama dengan Tauri 2 (Rust) untuk aplikasi native.

**Tech Stack:** Vite + React + TypeScript, Konva.js via react-konva, idb-keyval, vite-plugin-pwa, Vitest (+ fake-indexeddb). Tauri 2 mulai Fase 3.

**Spec:** bagian "Ruang lingkup" di dokumen ini (belum ada spec terpisah).

---

## Analisa singkat SCRL (acuan)

Sumber: scrl.com, halaman App Store (SCRL – Photo Collage Maker, rating 4.8 dari 132K). Halaman Play Store tidak bisa dibaca otomatis karena dirender dengan JS.

| Fitur SCRL | Di yrll |
|---|---|
| Carousel seamless: satu gambar lebar dipotong per slide; elemen boleh melewati batas slide | **Fase 1** (inti aplikasi) |
| Kanvas bebas: drag, resize, rotate, layer foto | **Fase 1** |
| Teks | **Fase 1** |
| Rasio 1:1 / 4:5 / 3:4 / 9:16, sampai 20 slide | **Fase 1** |
| Kirim langsung ke Instagram/TikTok | **Fase 1** lewat share sheet (Web Share API), bukan API Instagram |
| Editor foto (exposure, warna, filter) | Fase 2 (filter bawaan Konva) |
| Sticker & overlay | Fase 2 (impor PNG transparan = layer foto) |
| Template (collage, carousel, photo dump) | Fase 2 (file JSON) |
| Snap ke grid / layout grid | Fase 2 |
| Undo/redo | Fase 2 |
| Efek AI satu ketuk, layer video, akun, template komunitas, langganan | **Tidak dikerjakan** (tidak dibutuhkan untuk pribadi) |

Keluhan pengguna SCRL yang perlu dihindari: memori/penyimpanan HP penuh, dan kualitas hasil simpan yang turun. Keduanya masuk Review Focus di bawah.

## Ruang lingkup Fase 1 (MVP)

1. Daftar proyek: buat, buka, hapus. Simpan otomatis.
2. Pengaturan proyek: nama, rasio, jumlah slide (1–20), warna background.
3. Kanvas: garis pemisah antar-slide (tidak ikut diekspor); tambah foto dan teks; drag/resize/rotate; atur urutan layer; hapus layer.
4. Ekspor: N file JPEG berukuran persis sesuai rasio, lalu "Bagikan" (share sheet) atau "Unduh".
5. PWA: bisa di-install dan dibuka offline.

## Global Constraints

- Ukuran slide (px): `1:1` = 1080×1080, `4:5` = 1080×1350, `3:4` = 1080×1440, `9:16` = 1080×1920. Default `4:5`.
- Jumlah slide: minimal 1, maksimal 20. Default 3.
- Koordinat layer disimpan dalam piksel ekspor (bukan piksel layar). Skala tampilan hanya diatur di stage Konva.
- Ekspor: JPEG, kualitas 0.92, nama file `<nama-proyek>-01.jpg` … `-20.jpg`.
- Foto diperkecil saat diimpor: sisi terpanjang maksimal 4096 px.
- Tanpa backend, tanpa akun, tanpa analytics. Semua data tetap di perangkat.
- Dependensi runtime hanya `react`, `react-dom`, `konva`, `react-konva`, dan `idb-keyval`. Dependensi lain hanya untuk dev/build. Tidak pakai router, state library, atau UI kit.
- State proyek: `useState<Project>` di `EditorPage`, diubah hanya lewat fungsi murni dari `model.ts` (`setProject(p => setSlides(p, n))`).
- Target browser: Safari iOS 16+, Chrome Android, Chrome/Edge/Safari desktop versi terbaru.

## Review Focus

1. **Batas ukuran kanvas iOS (~16,7 juta px).** 20 × 1080×1350 = 29 juta px. Jadi ekspor TIDAK boleh merender satu kanvas penuh lalu memotongnya. Setiap slide dirender sendiri lewat `stage.toCanvas({x, y, width, height, pixelRatio})` → test di Task 2.
2. **Elemen yang melewati batas slide** harus muncul utuh di kedua slide, tanpa celah atau tumpang-tindih 1 px → test `sliceRects` di Task 2.
3. **Jumlah slide dikurangi lalu ditambah lagi** tidak boleh menghapus layer yang berada di luar area → test `setSlides` di Task 1.
4. **Safari memblokir `navigator.share`** kalau terlalu lama sejak klik (activation hilang selama ekspor async). Karena itu ekspor dulu, lalu tampilkan tombol "Bagikan" yang memanggil share secara sinkron. Kalau share tidak didukung, fallback ke unduh → test di Task 6.
5. **Data hilang:** Safari bisa menghapus storage situs yang jarang dibuka, dan foto besar memenuhi storage. Panggil `navigator.storage.persist()`, perkecil foto saat impor, dan hapus blob saat proyek dihapus → test di Task 4.

## Struktur file

```
yrll/
├─ index.html
├─ public/icons/            icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
├─ src/
│  ├─ model.ts              tipe Project/Layer + fungsi murni (tanpa DOM)
│  ├─ model.test.ts
│  ├─ slice.ts              sliceRects (murni) + exportSlides (Konva → File[])
│  ├─ slice.test.ts
│  ├─ store.ts              IndexedDB: proyek + blob foto, impor & perkecil foto
│  ├─ store.test.ts
│  ├─ share.ts              shareOrDownload
│  ├─ share.test.ts
│  ├─ main.tsx              mount React
│  ├─ App.tsx               routing hash: #/ → ProjectList, #/p/<id> → EditorPage
│  ├─ ProjectList.tsx       daftar proyek: buat, buka, hapus
│  ├─ EditorPage.tsx        state Project, toolbar, bar pengaturan, autosave, dialog ekspor
│  ├─ Canvas.tsx            <Stage> react-konva: layer, transformer, guides
│  ├─ LayerPanel.tsx        properti layer terpilih
│  └─ style.css
├─ vite.config.ts           + vite-plugin-pwa
└─ package.json
```

---

## Fase 1 — Web + PWA (detail)

### Task 1: Scaffold + model data

**Files:** Create `package.json`, `vite.config.ts`, `index.html`, `src/model.ts`, `src/model.test.ts`

**Interfaces — Produces:**
```ts
export type Aspect = '1:1' | '4:5' | '3:4' | '9:16';
export const SLIDE_SIZES: Record<Aspect, { w: number; h: number }>;
export const MAX_SLIDES = 20;
interface Base { id: string; x: number; y: number; width: number; height: number; rotation: number }
export interface PhotoLayer extends Base { type: 'photo'; blobId: string }
export interface TextLayer extends Base { type: 'text'; text: string; fontFamily: string; fontSize: number; fill: string; align: 'left' | 'center' | 'right' }
export type Layer = PhotoLayer | TextLayer;
export interface Project { id: string; name: string; aspect: Aspect; slides: number; background: string; layers: Layer[]; updatedAt: number }
export function newProject(name?: string): Project;            // aspect '4:5', slides 3, background '#ffffff', layers []
export function canvasSize(p: Project): { w: number; h: number }; // w = slides * slideW
export function setSlides(p: Project, n: number): Project;      // clamp 1..20, layers tidak diubah
export function setAspect(p: Project, a: Aspect): Project;      // layers tidak diubah
export function moveLayer(p: Project, id: string, dir: 'up' | 'down'): Project;
export function removeLayer(p: Project, id: string): Project;
```
Semua fungsi mengembalikan objek baru (immutable), supaya autosave dan undo (Fase 2) gampang.

- [ ] **Step 1:** `git init`, `npm create vite@latest . -- --template react-ts`, `npm i konva react-konva idb-keyval`, `npm i -D vitest fake-indexeddb vite-plugin-pwa`. Tambah script `"test": "vitest run"`.
- [ ] **Step 2: Tulis test yang gagal** di `src/model.test.ts`:
  - `canvasSize(newProject())` → `{ w: 3240, h: 1350 }`
  - `setSlides(p, 0).slides === 1`, `setSlides(p, 99).slides === 20`
  - proyek dengan layer di `x: 3000`; `setSlides(p, 2)` lalu `setSlides(..., 3)` → layer masih ada dengan `x: 3000` (Review Focus 3)
  - `setAspect(p, '9:16')` → `canvasSize` = `{ w: 3240, h: 1920 }`
  - `moveLayer` mengubah urutan array; `moveLayer` layer teratas ke `'up'` → urutan tetap
- [ ] **Step 3:** `npm test` → FAIL (modul belum ada).
- [ ] **Step 4:** Implementasi `src/model.ts`. `id` dari `crypto.randomUUID()`.
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6:** Commit `feat: scaffold + project model`.

### Task 2: Potong & ekspor slide

**Files:** Create `src/slice.ts`, `src/slice.test.ts`

**Interfaces:**
- Consumes: `Project`, `SLIDE_SIZES` (Task 1)
- Produces:
```ts
export interface Rect { x: number; y: number; width: number; height: number }
export function sliceRects(p: Project): Rect[];   // dalam piksel ekspor
export function exportSlides(stage: Konva.Stage, p: Project): Promise<File[]>;
```

- [ ] **Step 1: Test gagal** untuk `sliceRects`:
  - proyek 4:5, 3 slide → `[{x:0,y:0,width:1080,height:1350},{x:1080,…},{x:2160,…}]`
  - untuk setiap slide i: `rects[i].x + rects[i].width === rects[i+1].x` (tidak ada celah atau overlap, Review Focus 2)
  - 20 slide → 20 rect, rect terakhir berakhir di `canvasSize(p).w`
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementasi `sliceRects`. Implementasi `exportSlides`:
  - `const s = stage.scaleX()`; sembunyikan layer bernama `'guides'` dan transformer selama ekspor, lalu tampilkan lagi di `finally`.
  - `await document.fonts.ready` sebelum render.
  - Per rect: `stage.toCanvas({ x: r.x*s, y: r.y*s, width: r.width*s, height: r.height*s, pixelRatio: 1/s })` → `toBlob('image/jpeg', 0.92)` → `new File([blob], \`${slug(p.name)}-${String(i+1).padStart(2,'0')}.jpg\`, { type: 'image/jpeg' })`.
  - Jangan pernah membuat satu kanvas selebar total (Review Focus 1). Beri komentar di kode tentang alasannya.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: slice + per-slide export`.

### Task 3: Kanvas (react-konva)

**Files:** Create `src/Canvas.tsx`, `src/main.tsx`, `src/App.tsx` (sementara langsung merender `Canvas` dengan proyek dummy)

**Interfaces:**
- Consumes: `Project`, `Layer`, `canvasSize`, `sliceRects`, `getBlob` (Task 4; sampai Task 4 selesai, pakai teks saja)
- Produces:
```tsx
export interface CanvasProps {
  project: Project;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChange: (layerId: string, patch: Partial<Layer>) => void; // saat dragend/transformend
  stageRef: React.RefObject<Konva.Stage | null>;             // dipakai exportSlides
}
export function Canvas(props: CanvasProps): JSX.Element;
```

Keputusan:
- Tiga `<Layer>`: `content` (background `<Rect>` + layer foto/teks dari `project.layers`), `guides` (`name="guides"`, garis putus-putus di tiap batas slide, `listening={false}`), `ui` (satu `<Transformer>` yang menempel ke node terpilih lewat ref).
- Skala stage = lebar container ÷ `canvasSize(p).w`. Hitung ulang dengan `ResizeObserver` di `useEffect`. Model tetap dalam piksel ekspor.
- Area kanvas bisa di-scroll horizontal di HP (container `overflow-x: auto`), dengan tinggi kanvas mengikuti tinggi layar.
- Saat `onTransformEnd`: ubah `scaleX/scaleY` node menjadi `width/height`, lalu reset scale ke 1 sebelum memanggil `onChange`.
- Teks: `<Text>`, dan transformer hanya mengubah `width` (font tidak ikut tergencet).
- Foto: komponen `PhotoNode` dengan hook `usePhoto(blobId)` → `getBlob` → `URL.createObjectURL` → `HTMLImageElement`. `revokeObjectURL` saat unmount. Tidak perlu library `use-image`.
- Klik area kosong → `onSelect(null)`.

- [ ] **Step 1:** Implementasi. Untuk sementara `App.tsx` merender `Canvas` dengan proyek dummy berisi 1 teks yang melewati batas slide.
- [ ] **Step 2: Cek manual** (`npm run dev`): garis pemisah terlihat; teks bisa digeser, di-resize, dan di-rotate; ukuran jendela berubah → posisi tetap proporsional; tidak ada error di console.
- [ ] **Step 3: Cek manual ekspor**: panggil `exportSlides`, lalu buka file → 3 JPEG 1080×1350, garis pemisah dan transformer tidak ikut, teks yang melewati batas tersambung rapi.
- [ ] **Step 4:** Commit `feat: konva editor`.

### Task 4: Penyimpanan + impor foto

**Files:** Create `src/store.ts`, `src/store.test.ts`

**Interfaces — Produces:**
```ts
export function saveProject(p: Project): Promise<void>;
export function loadProject(id: string): Promise<Project | undefined>;
export function listProjects(): Promise<Pick<Project, 'id' | 'name' | 'updatedAt'>[]>; // terbaru dulu
export function deleteProject(id: string): Promise<void>;   // ikut menghapus blob foto miliknya
export function putBlob(blob: Blob): Promise<string>;       // return blobId
export function getBlob(id: string): Promise<Blob | undefined>;
export function downscaleImage(file: Blob, maxSide?: number): Promise<Blob>; // default 4096, JPEG 0.92
export function requestPersist(): Promise<boolean>;         // navigator.storage.persist()
```
Kunci idb-keyval: `project:<id>` dan `blob:<id>`. Gunakan `createStore('yrll', 'kv')`.

- [ ] **Step 1: Test gagal** (`import 'fake-indexeddb/auto'`):
  - `saveProject` lalu `loadProject` → objek sama
  - `listProjects` urut berdasarkan `updatedAt` menurun
  - `deleteProject` pada proyek dengan 2 photo layer → `getBlob` untuk kedua blobId mengembalikan `undefined` (Review Focus 5)
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementasi. `downscaleImage`: `createImageBitmap(file)` → kalau sisi terpanjang ≤ maxSide, kembalikan file apa adanya; kalau lebih, gambar ke canvas dengan ukuran yang diperkecil lalu `toBlob`. (Tidak dites di Vitest karena jsdom tidak punya canvas; cek manual di Task 7.)
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: indexeddb storage`.

### Task 5: Halaman editor + panel properti layer

**Files:** Create `src/EditorPage.tsx`, `src/LayerPanel.tsx`. Modify `src/Canvas.tsx` (lengkapi `PhotoNode`, karena `getBlob` sudah ada dari Task 4), `src/App.tsx`, `src/style.css`

**Interfaces — Produces:**
```tsx
export function EditorPage(props: { projectId: string }): JSX.Element;
export function LayerPanel(props: { layer: Layer; onChange: (patch: Partial<Layer>) => void; onMove: (dir: 'up' | 'down') => void; onRemove: () => void }): JSX.Element;
```

Keputusan:
- Toolbar: `+ Foto` (`<input type="file" accept="image/*" multiple>`), `+ Teks`, `Ekspor`.
- Panel layer terpilih:
  - Teks: `<textarea>` untuk isi (tidak edit langsung di kanvas; lebih mudah di HP), `<select>` font, `<input type="number">` ukuran, `<input type="color">` warna, dan tombol align.
  - Semua layer: tombol `Naik`, `Turun`, `Hapus`.
- Font: daftar font sistem (`system-ui`, `Georgia`, `Courier New`, `Impact`). Self-host Google Fonts ditunda ke Fase 2.
- Foto baru: tinggi disamakan dengan tinggi slide, diletakkan di slide yang sedang terlihat.

- [ ] **Step 1:** Implementasi.
- [ ] **Step 2: Cek manual:** tambah 3 foto dan 2 teks, ubah semua properti, ubah urutan layer, hapus layer → kanvas selalu sinkron dengan panel.
- [ ] **Step 3:** Commit `feat: layer properties panel`.

### Task 6: Bagikan / unduh

**Files:** Create `src/share.ts`, `src/share.test.ts`

**Interfaces — Produces:**
```ts
export function canShareFiles(files: File[]): boolean;
export function shareOrDownload(files: File[]): Promise<'shared' | 'downloaded' | 'cancelled'>;
```
Alur di UI: klik `Ekspor` → `exportSlides` (dengan indikator loading) → muncul dialog berisi thumbnail serta tombol `Bagikan` (hanya kalau `canShareFiles`) dan `Unduh semua`. Tombol `Bagikan` langsung memanggil `navigator.share({ files })` tanpa `await` lain sebelumnya (Review Focus 4).

- [ ] **Step 1: Test gagal** dengan stub `navigator`:
  - tanpa `navigator.canShare` → `canShareFiles` false
  - `share` melempar `AbortError` → hasil `'cancelled'`
  - `share` melempar `NotAllowedError` → jatuh ke unduh → `'downloaded'`
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementasi. Unduh = `<a download>` + `URL.createObjectURL` untuk tiap file, beri jeda 200 ms antar-file (Chrome memblokir banyak unduhan serentak), lalu `revokeObjectURL`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: share or download`.

### Task 7: Halaman daftar proyek + autosave

**Files:** Create `src/ProjectList.tsx`. Modify `src/App.tsx`, `src/EditorPage.tsx`, `src/style.css`

Keputusan:
- Routing pakai hash di `App.tsx`: `#/` = `ProjectList`, `#/p/<id>` = `EditorPage`. Baca `location.hash` + listener `hashchange`. Tidak perlu react-router.
- `EditorPage` diberi `key={projectId}` supaya state ter-reset saat pindah proyek.
- Autosave: debounce 500 ms setelah perubahan, plus `saveProject` saat `visibilitychange` → hidden.
- Pengaturan proyek (nama, rasio, jumlah slide, background) ada di bar atas editor.
- `requestPersist()` dipanggil saat proyek pertama dibuat.

- [ ] **Step 1:** Implementasi.
- [ ] **Step 2: Cek manual:** buat 2 proyek, isi, reload → semua kembali. Hapus 1 proyek → hilang dari daftar. Impor foto 48 MP dari HP → ukuran tersimpan ≤ 4096 px dan tidak crash.
- [ ] **Step 3:** Commit `feat: project list + autosave`.

### Task 8: PWA + deploy

**Files:** Modify `vite.config.ts`, `index.html`. Create ikon di `public/icons/`.

Keputusan:
- `vite-plugin-pwa` dengan `registerType: 'autoUpdate'`. Manifest: `name: 'yrll'`, `display: 'standalone'`, `orientation: 'any'`, ikon 192/512 + maskable.
- `<link rel="apple-touch-icon">` dan `<meta name="apple-mobile-web-app-capable" content="yes">` untuk iOS.
- Deploy ke Cloudflare Pages (gratis). Build command `npm run build`, output `dist`.

- [ ] **Step 1:** Implementasi + `npm run build && npm run preview`.
- [ ] **Step 2: Cek:** Lighthouse → kategori PWA "installable"; matikan jaringan lalu reload → aplikasi tetap terbuka.
- [ ] **Step 3: Cek install di 4 platform** (lewat URL deploy, perlu HTTPS):
  - macOS: Chrome "Install" / Safari "Add to Dock"
  - Windows: Edge "Install this site as an app"
  - Android: Chrome "Install app" → buat carousel → Bagikan → Instagram
  - iOS: Safari "Add to Home Screen" → buat carousel → Bagikan → Instagram
- [ ] **Step 4:** Commit `feat: pwa`.

**Selesai Fase 1 = aplikasi sudah bisa dipakai di semua platform yang diminta.**

---

## Status (20 Des 2026)

- **Fase 1 selesai** (Task 1–8), plus **20 template** (diminta di tengah jalan): `src/templates.ts`. Slot foto kosong = `PhotoLayer` dengan `blobId: ''`; tombol Isi/Ganti foto memakai `coverCrop`.
- **116 template** dalam 17 kategori, tiap kategori punya gaya visual sendiri; 16 template panjang (10–31 slide). Batas slide **35** (Instagram 20, TikTok lebih); tombol Duplikat/Hapus slide.
- **Fase 1.6 selesai:** video di kanvas dan slot; slide berisi video diekspor jadi MP4 (sinkron, dengan audio).
- **Fase 2 selesai:** undo/redo, filter foto/video (6 preset + slider), snap ke tepi/tengah slide, zoom/geser foto di bingkai template, stiker emoji + PNG transparan, backup/impor `.yrll`. Font self-host sudah ada sejak template.
- **Fase 3 selesai (macOS):** `npm run tauri build` → `src-tauri/target/release/bundle/macos/yrll.app` dan `.dmg`. Mode dev: `npm run tauri dev`. Di aplikasi desktop, "Unduh semua"/Backup menyimpan ke folder yang kamu pilih. Build Windows butuh mesin Windows atau CI.
- **Logo & ikon:** tiga slide yang membentuk wajah tersenyum (senyumnya menyambung melewati batas slide). Sumber: `public/favicon.svg`, `src-tauri/app-icon.svg`.
- **Ditunda atas permintaan kamu (dikerjakan paling akhir):** Fase 1.5 (Vercel), 1.7 (login + sync), 4 (Android), 5 (iOS).
- Keputusan selama pengerjaan dicatat di `.superpowers/sdd/RENCANA-KERJA/progress.md` (baris `Ruling:`).

## Fase berikutnya (garis besar — tiap fase dibuat rencana detailnya sendiri saat akan dimulai)

### Fase 1.5 — Deploy ke Vercel (±0,5 hari)
- Hubungkan repo ke Vercel: build `npm run build`, output `dist`. Routing pakai hash, jadi tidak perlu rewrite.
- Dengan HTTPS: tombol "Bagikan" (share sheet) dan install PWA aktif di HP; tes install di 4 platform (Task 8 Step 3).

### Fase 1.6 — Video di slot dan kanvas ✅
- `VideoLayer` (blob video di IndexedDB) diputar di kanvas lewat `Konva.Image` dengan elemen `<video>`; bisa mengisi slot template seperti foto.
- Ekspor: slide tanpa video → JPG; slide yang berisi video → MP4 per slide (WebCodecs + muxer MP4, tanpa server). Video panorama yang melewati batas slide dipotong per slide dengan frame yang sinkron.
- Batas: maksimal 60 detik per slide (aturan Instagram); audio diambil dari video asli; Safari dan Chrome perlu dites terpisah (dukungan encoder berbeda).

### Fase 1.7 — Login Google/email + sync ✅ (kode selesai; butuh setup Supabase, lihat `supabase/schema.sql`)
- Supabase: Auth (Google + magic link email), Postgres untuk data `Project`, Storage untuk foto/video.
- Lapisan sync di `store.ts` (satu-satunya pintu akses data); offline tetap jalan, sync saat online.
- Dikerjakan sebelum Tauri, karena login di aplikasi native butuh setup deep link.
- Hasil: login Google + link email (`src/auth.ts`, `src/Account.tsx`); sync di `src/sync.ts`.
  - Sync jalan saat halaman depan dibuka, saat masuk, setelah hapus proyek, 4 detik setelah edit di editor, dan lewat tombol "Sinkronkan sekarang".
  - Aturan: salinan dengan `updatedAt` terbaru menang (per proyek). Hapus tercatat sebagai tombstone, jadi ikut terhapus di perangkat lain.
  - Foto/video diunggah sekali (id acak, isinya tidak pernah berubah); baris proyek baru dikirim setelah semua fotonya terunggah.
  - Batas: dua perangkat mengedit proyek yang sama saat offline → yang tersimpan terakhir menang. Aplikasi desktop (Tauri) belum ikut login.

### Fase 2 — Editor lebih lengkap ✅
- Filter foto: `Konva.Filters.Brighten / Contrast / HSL`, disimpan di `PhotoLayer.filters`.
- Atur ulang crop foto di dalam frame secara manual (crop otomatis "cover" sudah ada).
- Sticker = impor PNG transparan (memakai photo layer yang sudah ada).
- Template tambahan (20 template pertama sudah ada di `src/templates.ts`).
- Snap ke grid dan ke batas slide.
- Undo/redo: stack snapshot `Project` (model sudah immutable).
- Self-host beberapa Google Fonts (`@fontsource/*`).
- Ekspor/impor proyek sebagai file `.yrll` (zip JSON + foto) untuk backup dan pindah perangkat.

### Fase 3 — Aplikasi desktop dengan Tauri 2 ✅ (macOS)
- Install Rust (`rustup`), `npm i -D @tauri-apps/cli`, `npx tauri init` → folder `src-tauri/`.
- Buat `src/platform.ts`: kalau `'__TAURI_INTERNALS__' in window`, simpan file lewat `@tauri-apps/plugin-dialog` + `plugin-fs`; kalau tidak, pakai `shareOrDownload`.
- Build `.dmg` (macOS) dan `.msi` (Windows). Build Windows perlu mesin Windows atau CI GitHub Actions (`tauri-action`).
- Tanpa code signing: macOS → klik kanan → Open; Windows → SmartScreen "Run anyway".

### Fase 4 — Android dengan Tauri (±1–2 hari)
- Android Studio + SDK/NDK, `npx tauri android init`, `npx tauri android build --apk`.
- Bagikan ke Instagram lewat plugin share Tauri, dan simpan ke galeri.
- Sideload APK ke HP.

### Fase 5 — iOS dengan Tauri (±1–2 hari)
- Butuh Mac + Xcode. `npx tauri ios init`, lalu jalankan di iPhone.
- Apple ID gratis → aplikasi harus di-install ulang tiap 7 hari. Apple Developer Program ($99/tahun) → permanen / TestFlight.
- Kalau PWA di iOS sudah cukup, fase ini boleh dilewati.

## Estimasi

| Fase | Estimasi (Claude mengerjakan, kamu tes) |
|---|---|
| Fase 1 (Task 1–8) + 20 template | ✅ selesai |
| Fase 1.5 Vercel | 0,5 hari |
| Fase 1.6 Video | ✅ selesai |
| Fase 1.7 Login + sync | 3–4 hari |
| Fase 2 | ✅ selesai |
| Fase 3 | ✅ selesai (macOS) |
| Fase 4 | 1–2 hari |
| Fase 5 | 1–2 hari |

### Tambahan (20 Des 2026)
- ✅ Slide bisa diurutkan dengan drag & drop di strip (tahan & geser di HP), plus tombol Ke kiri / Ke kanan.
- ✅ Latar bisa foto/video: untuk satu slide atau menyambung semua slide.
- ✅ 106 bentuk dalam 9 kategori; bentuk bisa diisi foto/video (foto terpotong mengikuti bentuk).
- ✅ GIF dari GIPHY di sheet Stiker (butuh API key gratis dari developers.giphy.com).
- ✅ Perbaikan: slide hasil ekspor hitam bila ada layer terpilih saat menekan Kirim.

