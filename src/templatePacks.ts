// 80 themed templates: 16 categories × 5. Each category mixes different layout
// builders, its own palette, fonts and copy, so no two templates look alike.
import type { Scene } from './scenes';
import { box, dot, each, H, polaroid, rule, slot, txt, W, type Spec, type Template } from './templateKit';

interface Th { cat: string; bg: string; fg: string; accent: string; soft: string; head: string }
type Shot = [Scene, string];          // illustration, hint
type Cap = [Scene, string, string];   // illustration, hint, caption

const T = (th: Th, name: string, slides: number, layers: Spec[]): Template =>
  ({ category: th.cat, name, aspect: '4:5', slides, background: th.bg, layers });
const confetti = (th: Th, slides: number, n = 36): Spec[] =>
  Array.from({ length: n }, (_, i) => dot(((i * 0.618) % 1) * slides * W, 40 + ((i * 0.377) % 1) * (H - 80), 10 + (i % 3) * 6, [th.accent, th.soft, '#ffd60a', '#4cc9f0'][i % 4]));

// ---------- layout builders ----------

// One panorama across every slide, dark band with title, arrows hinting "swipe".
function hero(th: Th, name: string, o: { slides: number; title: string; sub: string; scene: Scene; hint: string }) {
  const n = o.slides;
  return T(th, name, n, [
    slot(0, 0, n * W, H, o.scene, o.hint),
    box(0, H - 360, n * W, 360, '#000000', { opacity: 0.38 }),
    txt(o.title, 70, H - 330, 940, 120, { fontFamily: th.head, fill: '#ffffff', align: 'left' }),
    txt(o.sub, 70, H - 120, 940, 38, { fill: '#ffffff', align: 'left' }),
    ...each(1, n, x => [dot(x - 110, H - 180, 40, th.accent), txt('→', x - 150, H - 212, 80, 56, { fill: '#ffffff', fontStyle: 'bold' })]),
  ]);
}

// Title slide, then one framed photo + caption per slide; a rule links them all.
function cover(th: Th, name: string, o: { kicker: string; title: string; sub: string; items: Cap[] }) {
  const n = 1 + o.items.length;
  return T(th, name, n, [
    rule(n, 90, th.accent, 10),
    txt(o.kicker, 80, 200, 920, 42, { fill: th.accent, align: 'left', fontStyle: 'bold', letterSpacing: 6 }),
    txt(o.title, 80, 300, 920, 140, { fontFamily: th.head, fill: th.fg, align: 'left' }),
    txt(o.sub, 80, 1010, 920, 42, { fill: th.fg, align: 'left' }),
    txt('geser →', 80, 1200, 400, 40, { fill: th.accent, align: 'left', fontStyle: 'bold' }),
    ...o.items.flatMap(([scene, hint, cap], k) => {
      const x = (k + 1) * W;
      return [box(x + 60, 160, 960, 960, th.soft, { cornerRadius: 36 }), slot(x + 90, 190, 900, 900, scene, hint), txt(cap, x + 60, 1160, 960, 60, { fontFamily: th.head, fill: th.fg })];
    }),
  ]);
}

// Instant photos scattered across the strip, crossing slide edges.
function polaroids(th: Th, name: string, o: { slides: number; title: string; shots: Cap[] }) {
  const n = o.slides, rots = [-6, 4, -3, 5, -5, 3], size = 540;
  const step = (n * W - 120) / o.shots.length;
  return T(th, name, n, [
    txt(o.title, 60, 60, 1500, 100, { fontFamily: th.head, fill: th.fg, align: 'left' }),
    ...o.shots.flatMap(([sc, hint, cap], i) => polaroid(60 + i * step + (step - size * 1.12) / 2, i % 2 ? 440 : 250, size, rots[i % 6], sc, hint, cap)),
  ]);
}

// Educational carousel: title slide, then numbered points with a photo each.
function tips(th: Th, name: string, o: { title: string; sub: string; items: [string, string, Scene, string][] }) {
  const n = 1 + o.items.length;
  return T(th, name, n, [
    rule(n, 140, th.accent, 6),
    ...each(0, n, x => [dot(x + W / 2, 143, 16, th.accent)]),
    txt(o.title, 80, 300, 920, 140, { fontFamily: th.head, fill: th.fg, align: 'left' }),
    txt(o.sub, 80, 1000, 920, 44, { fill: th.fg, align: 'left' }),
    box(80, 1150, 320, 90, th.accent, { cornerRadius: 45 }),
    txt('Geser →', 80, 1172, 320, 40, { fill: '#ffffff', fontStyle: 'bold' }),
    ...o.items.flatMap(([head, body, sc, hint], k) => {
      const x = (k + 1) * W;
      return [
        txt(String(k + 1).padStart(2, '0'), x + 80, 210, 400, 170, { fontFamily: 'Bebas Neue', fill: th.accent, align: 'left' }),
        txt(head, x + 80, 420, 920, 60, { fontStyle: 'bold', fill: th.fg, align: 'left' }),
        txt(body, x + 80, 530, 920, 40, { fill: th.fg, align: 'left' }),
        slot(x + 80, 760, 920, 500, sc, hint),
      ];
    }),
  ]);
}

// A ticket spanning slides 1–2 with the perforation exactly on the seam.
function ticket(th: Th, name: string, o: { label: string; from: [string, string]; to: [string, string]; date: string; scene: Scene; hint: string; caption: string }) {
  return T(th, name, 3, [
    box(60, 260, 2 * W - 120, 830, '#ffffff', { cornerRadius: 48 }),
    box(60, 260, 2 * W - 120, 150, th.accent, { cornerRadius: 48 }),
    box(60, 350, 2 * W - 120, 60, th.accent),
    txt(o.label, 120, 292, 1400, 64, { fontFamily: 'Bebas Neue', fill: '#ffffff', align: 'left', letterSpacing: 6 }),
    txt(o.from[0], 120, 470, 860, 200, { fontFamily: 'Bebas Neue', fill: th.fg, align: 'left' }),
    txt(o.from[1], 120, 700, 860, 44, { fill: th.fg, align: 'left' }),
    txt(o.to[0], W + 100, 470, 860, 200, { fontFamily: 'Bebas Neue', fill: th.fg, align: 'right' }),
    txt(o.to[1], W + 100, 700, 860, 44, { fill: th.fg, align: 'right' }),
    ...Array.from({ length: 9 }, (_, k) => dot(W, 450 + k * 72, 12, th.bg)),
    txt(o.date, 120, 900, 860, 44, { fontFamily: 'Space Mono', fill: th.fg, align: 'left' }),
    ...Array.from({ length: 22 }, (_, k) => box(W + 420 + k * 24, 880, k % 3 ? 8 : 14, 140, th.fg)),
    slot(2 * W + 60, 60, 960, 1050, o.scene, o.hint),
    txt(o.caption, 2 * W + 60, 1160, 960, 72, { fontFamily: 'Caveat', fill: th.fg }),
  ]);
}

// Shop post: hero product + price tag + badge, features, then call to action.
function product(th: Th, name: string, o: { name: string; price: string; badge: string; features: string[]; cta: string; contact: string; scene: Scene; hint: string; hint2: string }) {
  return T(th, name, 3, [
    dot(W / 2, 600, 440, th.soft),
    slot(W / 2 - 330, 270, 660, 660, o.scene, o.hint),
    dot(880, 230, 120, th.accent),
    txt(o.badge, 760, 200, 240, 56, { fill: '#ffffff', fontFamily: 'Bebas Neue' }),
    txt(o.name, 60, 1000, 960, 96, { fontFamily: th.head, fill: th.fg }),
    box(310, 1150, 460, 110, th.fg, { cornerRadius: 55 }),
    txt(o.price, 310, 1178, 460, 54, { fill: th.bg, fontStyle: 'bold' }),
    rule(3, 1320, th.accent, 10),
    txt('Kenapa pilih ini?', W + 80, 130, 920, 72, { fontFamily: th.head, fill: th.fg, align: 'left' }),
    ...o.features.flatMap((f, k) => [dot(W + 110, 330 + k * 120, 26, th.accent), txt(f, W + 160, 308 + k * 120, 860, 42, { fill: th.fg, align: 'left' })]),
    slot(W + 80, 720, 920, 540, o.scene, o.hint2),
    slot(2 * W + 140, 120, 800, 700, o.scene, 'Produk dipakai / dalam suasana nyata'),
    box(2 * W + 140, 900, 800, 150, th.accent, { cornerRadius: 75 }),
    txt(o.cta, 2 * W + 140, 945, 800, 60, { fill: '#ffffff', fontStyle: 'bold' }),
    txt(o.contact, 2 * W + 80, 1110, 920, 42, { fill: th.fg }),
  ]);
}

// Food menu: hero dish, then rows of dishes with prices.
function menu(th: Th, name: string, o: { title: string; sub: string; items: [string, string][]; scene: Scene }) {
  return T(th, name, 2, [
    slot(0, 0, W, 900, o.scene, 'Foto menu andalan dari atas'),
    box(0, 900, W, 450, th.accent),
    txt(o.title, 60, 940, 960, 120, { fontFamily: th.head, fill: '#ffffff', align: 'left' }),
    txt(o.sub, 60, 1220, 960, 40, { fill: '#ffffff', align: 'left' }),
    txt('MENU', W + 80, 90, 920, 120, { fontFamily: th.head, fill: th.fg, align: 'left' }),
    ...o.items.flatMap(([nm, price], k) => {
      const y = 280 + k * 240;
      return [
        slot(W + 80, y, 190, 190, 'food', `Foto ${nm.toLowerCase()}`),
        txt(nm, W + 300, y + 50, 460, 50, { fontStyle: 'bold', fill: th.fg, align: 'left' }),
        txt(price, W + 700, y + 50, 300, 54, { fontStyle: 'bold', fill: th.accent, align: 'right' }),
        box(W + 300, y + 200, 700, 4, th.soft),
      ];
    }),
  ]);
}

// Story along one line that runs through all slides; photos alternate below/above.
function timeline(th: Th, name: string, o: { slides: number; title: string; points: [string, string, Scene, string][] }) {
  const n = o.slides, x0 = W * 0.75, step = (n * W - x0 - 300) / Math.max(1, o.points.length - 1), mid = H / 2;
  return T(th, name, n, [
    txt(o.title, 70, 90, 620, 110, { fontFamily: th.head, fill: th.fg, align: 'left' }),
    box(0, mid - 5, n * W, 10, th.fg),
    ...o.points.flatMap(([label, cap, sc, hint], i) => {
      const cx = x0 + i * step, below = i % 2 === 0;
      return [
        dot(cx, mid, 30, th.accent), dot(cx, mid, 12, '#ffffff'),
        slot(cx - 230, below ? mid + 80 : mid - 540, 460, 460, sc, hint),
        txt(label, cx - 260, below ? mid - 150 : mid + 50, 520, 80, { fontFamily: 'Bebas Neue', fill: th.accent }),
        txt(cap, cx - 260, below ? mid + 560 : mid - 620, 520, 44, { fill: th.fg }),
      ];
    }),
  ]);
}

// Film / product review: poster, score + stars, verdict.
function review(th: Th, name: string, o: { title: string; stars: number; score: string; verdict: string; pros: string; cons: string; scene: Scene }) {
  return T(th, name, 3, [
    ...each(0, 3, x => Array.from({ length: 9 }, (_, j) => box(x + 30 + j * 120, 24, 60, 36, '#ffffff', { cornerRadius: 8, opacity: 0.2 }))),
    slot(140, 110, 800, 980, o.scene, 'Poster / foto utama'),
    txt(o.title, 60, 1130, 960, 76, { fontFamily: th.head, fill: th.fg }),
    dot(W + 540, 380, 230, th.accent),
    txt(o.score, W + 310, 290, 460, 170, { fontFamily: 'Bebas Neue', fill: th.bg }),
    txt('★'.repeat(o.stars) + '☆'.repeat(5 - o.stars), W + 80, 660, 920, 96, { fill: th.accent }),
    txt(`+ ${o.pros}`, W + 80, 820, 920, 46, { fill: th.fg, align: 'left' }),
    txt(`− ${o.cons}`, W + 80, 980, 920, 46, { fill: th.fg, align: 'left' }),
    slot(2 * W + 80, 90, 920, 760, o.scene, 'Adegan / detail favorit'),
    box(2 * W + 80, 900, 920, 340, th.soft, { cornerRadius: 30 }),
    txt('VERDICT', 2 * W + 120, 935, 840, 40, { fill: th.accent, fontStyle: 'bold', letterSpacing: 8, align: 'left' }),
    txt(o.verdict, 2 * W + 120, 1000, 840, 64, { fontFamily: th.head, fill: th.fg, align: 'left' }),
  ]);
}

// Giant number straddling the first seam, confetti, two photos at the end.
function bigNumber(th: Th, name: string, o: { num: string; size?: number; title: string; sub: string; shots: Shot[] }) {
  const size = o.size ?? 1000;
  return T(th, name, 3, [
    ...confetti(th, 3),
    txt(o.num, W - 980, 600 - size * 0.55, 1960, size, { fontFamily: 'Bebas Neue', fill: th.accent }),
    txt(o.title, 80, 1080, 2 * W - 160, 84, { fontFamily: th.head, fill: th.fg }),
    slot(2 * W + 80, 80, 920, 560, o.shots[0][0], o.shots[0][1]),
    slot(2 * W + 80, 680, 920, 520, o.shots[1][0], o.shots[1][1]),
    txt(o.sub, 2 * W + 80, 1230, 920, 40, { fill: th.fg }),
  ]);
}

// Side by side with an arrow on the seam, then the numbers.
function compare(th: Th, name: string, o: { left: string; right: string; l: Shot; r: Shot; stats: [string, string][] }) {
  return T(th, name, 3, [
    slot(0, 0, W, H, o.l[0], o.l[1]),
    slot(W, 0, W, H, o.r[0], o.r[1]),
    box(40, 40, 420, 110, '#000000', { cornerRadius: 55, opacity: 0.6 }),
    txt(o.left, 40, 64, 420, 60, { fill: '#ffffff', fontFamily: 'Bebas Neue' }),
    box(2 * W - 460, 40, 420, 110, th.accent, { cornerRadius: 55 }),
    txt(o.right, 2 * W - 460, 64, 420, 60, { fill: '#ffffff', fontFamily: 'Bebas Neue' }),
    dot(W, H / 2, 95, th.accent),
    txt('→', W - 90, H / 2 - 60, 180, 110, { fill: '#ffffff', fontStyle: 'bold' }),
    ...o.stats.flatMap(([v, label], k) => [
      txt(v, 2 * W + 80, 160 + k * 380, 920, 190, { fontFamily: 'Bebas Neue', fill: th.accent, align: 'left' }),
      txt(label, 2 * W + 80, 370 + k * 380, 920, 46, { fill: th.fg, align: 'left' }),
    ]),
  ]);
}

// Magazine cover, then a two-slide spread with a pull quote.
function magazine(th: Th, name: string, o: { mast: string; lines: string[]; quote: string; scene: Scene; hint: string; scene2: Scene; hint2: string }) {
  return T(th, name, 3, [
    slot(0, 0, W, H, o.scene, o.hint),
    txt(o.mast, 30, 20, 1020, 280, { fontFamily: th.head, fill: '#ffffff', letterSpacing: 4 }),
    ...o.lines.map((l, i) => txt(l, 60, 880 + i * 90, 700, 48, { fill: '#ffffff', fontStyle: 'bold', align: 'left' })),
    box(820, 1180, 200, 110, th.accent, { cornerRadius: 20 }),
    txt('01', 820, 1200, 200, 64, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
    slot(W, 0, 2 * W, H, o.scene2, o.hint2),
    box(2 * W + 120, 820, 840, 420, th.bg, { opacity: 0.92, cornerRadius: 20 }),
    txt(`“${o.quote}”`, 2 * W + 170, 870, 740, 54, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: th.fg, align: 'left' }),
  ]);
}

// Irregular grid across 3 slides with emoji stickers sitting on the seams.
function mosaic(th: Th, name: string, o: { title: string; shots: Shot[]; stickers: string[] }) {
  const r = [[40, 240, 640, 700], [720, 240, 760, 420], [720, 700, 540, 610], [1300, 700, 820, 610], [1520, 240, 600, 420], [2200, 240, 900, 520], [2200, 800, 900, 510]];
  return T(th, name, 3, [
    txt(o.title, 40, 60, 2000, 130, { fontFamily: th.head, fill: th.fg, align: 'left' }),
    ...r.map(([x, y, w, h], i) => slot(x, y, w, h, o.shots[i % o.shots.length][0], o.shots[i % o.shots.length][1])),
    ...o.stickers.flatMap((s, i) => {
      const [cx, cy] = [[W, 660], [2 * W, 760], [W + 540, 1250]][i % 3];
      return [dot(cx, cy, 95, '#ffffff'), txt(s, cx - 95, cy - 58, 190, 100)];
    }),
  ]);
}

// Each slide half colour block, half photo, alternating; outline rings on seams.
function split(th: Th, name: string, o: { words: string[]; shots: Shot[] }) {
  const n = o.shots.length;
  return T(th, name, n, [
    ...o.shots.flatMap(([sc, hint], i) => {
      const x = i * W, top = i % 2 === 0;
      return [
        box(x, top ? 0 : H / 2, W, H / 2, i % 2 ? th.fg : th.accent),
        slot(x, top ? H / 2 : 0, W, H / 2, sc, hint),
        txt(o.words[i] ?? '', x + 60, (top ? 0 : H / 2) + H / 4 - 90, W - 120, 170, { fontFamily: th.head, fill: i % 2 ? th.bg : '#ffffff' }),
      ];
    }),
    ...each(1, n, x => [dot(x, H / 2, 110, th.bg, { opacity: 0 , stroke: '#ffffff', strokeWidth: 10 })]),
  ]);
}

// ---------- categories ----------

const travel: Th = { cat: 'Jalan-jalan', bg: '#f4efe6', fg: '#1d3557', accent: '#e76f51', soft: '#e9dccb', head: 'Bebas Neue' };
const kuliner: Th = { cat: 'Kuliner', bg: '#fff3e0', fg: '#3e2723', accent: '#ff7043', soft: '#ffe0b2', head: 'DM Serif Display' };
const makanan: Th = { cat: 'Jualan makanan', bg: '#fff8e1', fg: '#4e342e', accent: '#ff5722', soft: '#ffe0b2', head: 'Bebas Neue' };
const sepatu: Th = { cat: 'Jualan sepatu', bg: '#f2f2f2', fg: '#111111', accent: '#ff3d00', soft: '#e0e0e0', head: 'Bebas Neue' };
const baju: Th = { cat: 'Jualan baju', bg: '#f8f1ec', fg: '#2b2b2b', accent: '#c08497', soft: '#eadbd2', head: 'Playfair Display' };
const produk: Th = { cat: 'Promosi produk', bg: '#eef4ff', fg: '#0b1f4d', accent: '#2f6bff', soft: '#dbe6ff', head: 'DM Serif Display' };
const figure: Th = { cat: 'Action figure', bg: '#101820', fg: '#f5f5f5', accent: '#f2aa4c', soft: '#1f2a36', head: 'Bebas Neue' };
const kecil: Th = { cat: 'Masa kecil', bg: '#fff5d6', fg: '#5c4033', accent: '#ff9f1c', soft: '#ffe8a3', head: 'Pacifico' };
const ultah: Th = { cat: 'Ulang tahun', bg: '#ffe5ec', fg: '#3d0c4f', accent: '#ff4d6d', soft: '#ffc2d1', head: 'Pacifico' };
const anniv: Th = { cat: 'Anniversary', bg: '#fbeff2', fg: '#5a1a2b', accent: '#c9184a', soft: '#f9d5dd', head: 'Playfair Display' };
const teman: Th = { cat: 'Bareng teman', bg: '#e9f5db', fg: '#1b4332', accent: '#f4a100', soft: '#d8f3dc', head: 'Bebas Neue' };
const film: Th = { cat: 'Review film', bg: '#0d0d0d', fg: '#f5f5f5', accent: '#f5c518', soft: '#1f1f1f', head: 'Bebas Neue' };
const marketing: Th = { cat: 'Marketing', bg: '#ffffff', fg: '#111827', accent: '#6366f1', soft: '#eef2ff', head: 'DM Serif Display' };
const wisuda: Th = { cat: 'Wisuda', bg: '#f0f4ff', fg: '#1e2a5a', accent: '#d4a017', soft: '#dde5ff', head: 'Playfair Display' };
const pet: Th = { cat: 'Hewan peliharaan', bg: '#fff7ed', fg: '#7c2d12', accent: '#fb923c', soft: '#fed7aa', head: 'Pacifico' };
const gym: Th = { cat: 'Olahraga', bg: '#111111', fg: '#fafafa', accent: '#c6ff00', soft: '#222222', head: 'Bebas Neue' };

export const PACKS: Template[] = [
  // Jalan-jalan
  hero(travel, 'Panorama liburan', { slides: 3, title: 'LABUAN BAJO\n2026', sub: 'Trip 4 hari 3 malam · geser untuk lanjut', scene: 'mountain', hint: 'Panorama pemandangan dari atas bukit' }),
  ticket(travel, 'Boarding pass', { label: 'BOARDING PASS', from: ['CGK', 'Jakarta'], to: ['DPS', 'Bali'], date: '20 DES 2026 · GATE 7', scene: 'beach', hint: 'Foto pertama begitu sampai', caption: 'akhirnya sampai juga!' }),
  polaroids(travel, 'Polaroid perjalanan', { slides: 3, title: 'trip notes', shots: [['beach', 'Pantai', 'day 1 ☀️'], ['food', 'Kuliner lokal', 'makan enak'], ['mountain', 'Pemandangan', 'sunrise hunt'], ['night', 'Malam di kota', 'last night']] }),
  timeline(travel, 'Itinerary harian', { slides: 4, title: 'ITINERARY', points: [['DAY 1', 'Sampai & check-in', 'city', 'Hotel / kota'], ['DAY 2', 'Island hopping', 'beach', 'Pantai / pulau'], ['DAY 3', 'Hiking pagi', 'mountain', 'Puncak bukit'], ['DAY 4', 'Oleh-oleh & pulang', 'food', 'Kuliner terakhir']] }),
  tips(travel, 'Tips liburan hemat', { title: 'TIPS\nLIBURAN\nHEMAT', sub: 'Simpan dulu biar nggak lupa!', items: [['Beli tiket H-60', 'Harga tiket paling murah biasanya 1–2 bulan sebelum berangkat.', 'city', 'Foto bandara / stasiun'], ['Menginap di homestay', 'Lebih murah dan lebih dekat dengan warga lokal.', 'forest', 'Foto penginapan'], ['Makan di warung lokal', 'Rasa autentik, harga bersahabat.', 'food', 'Foto makanan lokal']] }),

  // Kuliner
  cover(kuliner, 'Review tempat makan', { kicker: 'REVIEW JUJUR', title: 'Ramen\nterenak di\nkotaku?', sub: 'Harga, rasa, suasana — aku bahas semua.', items: [['food', 'Menu utama', 'Rasa: 9/10'], ['cafe', 'Suasana tempat', 'Suasana: 8/10'], ['food', 'Menu pendamping', 'Harga: worth it!']] }),
  polaroids(kuliner, 'Food diary', { slides: 3, title: 'food diary', shots: [['food', 'Sarapan', 'pagi ☕'], ['cafe', 'Ngopi siang', 'siang'], ['food', 'Makan malam', 'malam 🍜'], ['cake', 'Dessert', 'dessert!']] }),
  magazine(kuliner, 'Majalah kuliner', { mast: 'NYAM!', lines: ['10 kafe baru', 'Resep kilat 15 menit', 'Street food terbaik'], quote: 'Makanan enak itu yang dimakan bareng orang tersayang.', scene: 'food', hint: 'Foto makanan dari atas (flat lay)', scene2: 'cafe', hint2: 'Panorama suasana kafe' }),
  tips(kuliner, 'Resep step by step', { title: 'RESEP\nNASI\nGORENG', sub: 'Cuma 5 bahan, 15 menit!', items: [['Siapkan bahan', 'Nasi dingin, bawang, telur, kecap, cabai.', 'food', 'Foto bahan-bahan'], ['Tumis bumbu', 'Tumis bawang sampai harum, masukkan telur.', 'food', 'Foto proses menumis'], ['Sajikan', 'Tambahkan kerupuk dan acar. Selamat makan!', 'food', 'Foto hasil akhir']] }),
  compare(kuliner, 'Ekspektasi vs realita makanan', { left: 'EKSPEKTASI', right: 'REALITA', l: ['food', 'Foto menu di buku menu'], r: ['food', 'Foto yang datang ke meja'], stats: [['9/10', 'rasa'], ['7/10', 'porsi'], ['45K', 'harga']] }),

  // Jualan makanan
  product(makanan, 'Promo menu baru', { name: 'AYAM GEPREK KEJU', price: 'Rp 25.000', badge: 'BARU', features: ['Sambal level 1–5', 'Keju mozarella lumer', 'Porsi kenyang, nasi bisa nambah'], cta: 'Pesan sekarang', contact: 'Order via WA / ojol · buka 10.00–21.00', scene: 'food', hint: 'Foto menu dari dekat', hint2: 'Close-up keju lumer / detail' }),
  menu(makanan, 'Daftar menu & harga', { title: 'MENU\nKAMI', sub: 'Buka setiap hari 10.00–21.00', items: [['Nasi ayam bakar', '25K'], ['Mie goreng spesial', '20K'], ['Es teh jumbo', '8K'], ['Pisang keju', '15K']], scene: 'food' }),
  bigNumber(makanan, 'Diskon besar', { num: '50%', size: 900, title: 'DISKON SEMUA MENU', sub: 'Khusus Jumat–Minggu, dine-in & takeaway', shots: [['food', 'Menu promo 1'], ['food', 'Menu promo 2']] }),
  split(makanan, 'Menu harian', { words: ['SENIN', 'SELASA', 'RABU', 'KAMIS'], shots: [['food', 'Menu hari Senin'], ['food', 'Menu hari Selasa'], ['food', 'Menu hari Rabu'], ['food', 'Menu hari Kamis']] }),
  hero(makanan, 'Banner pre-order', { slides: 3, title: 'PRE-ORDER\nKUE LEBARAN', sub: 'PO ditutup 20 Maret · kirim ke seluruh kota', scene: 'cake', hint: 'Panorama kue-kue yang dijajarkan' }),

  // Jualan sepatu
  product(sepatu, 'Launching sneakers', { name: 'RUNNER X1', price: 'Rp 549.000', badge: 'NEW', features: ['Sol empuk, ringan 220 gram', 'Ukuran 36–45', 'Garansi lem 6 bulan'], cta: 'Order via DM', contact: 'Free ongkir dalam kota · bisa COD', scene: 'shoe', hint: 'Foto sepatu dari samping', hint2: 'Close-up sol / detail jahitan' }),
  compare(sepatu, 'Pilihan warna sepatu', { left: 'BLACK', right: 'WHITE', l: ['shoe', 'Varian warna 1'], r: ['shoe', 'Varian warna 2'], stats: [['36–45', 'ukuran tersedia'], ['3', 'pilihan warna'], ['COD', 'bayar di tempat']] }),
  tips(sepatu, 'Panduan ukuran sepatu', { title: 'CARA\nPILIH\nUKURAN', sub: 'Biar nggak salah size!', items: [['Ukur panjang kaki', 'Berdiri di atas kertas, tandai ujung tumit dan jempol.', 'shoe', 'Foto cara mengukur'], ['Cocokkan tabel', 'Panjang 24 cm = size 39, 25 cm = size 40.', 'chart', 'Foto tabel ukuran'], ['Sisakan 0,5 cm', 'Biar jari tetap nyaman saat jalan jauh.', 'shoe', 'Foto sepatu dipakai']] }),
  split(sepatu, 'Lookbook sneakers', { words: ['DAILY', 'RUN', 'STREET', 'WEEKEND'], shots: [['shoe', 'Dipakai harian'], ['gym', 'Dipakai lari'], ['city', 'Gaya jalanan'], ['portrait', 'Gaya akhir pekan']] }),
  magazine(sepatu, 'Katalog sepatu', { mast: 'SOLE', lines: ['Koleksi 2026', '12 model baru', 'Diskon member 10%'], quote: 'Langkah kecil, gaya besar.', scene: 'shoe', hint: 'Sepatu dipakai, foto dari bawah', scene2: 'shoe', hint2: 'Panorama deretan sepatu di rak' }),

  // Jualan baju
  magazine(baju, 'Lookbook koleksi baru', { mast: 'MODE', lines: ['Koleksi Lebaran', 'Bahan linen adem', 'Size S–XXL'], quote: 'Simpel, nyaman, tetap cantik.', scene: 'portrait', hint: 'Model memakai outfit, full badan', scene2: 'shirt', hint2: 'Panorama deretan baju di gantungan' }),
  product(baju, 'Produk best seller', { name: 'Kemeja Linen', price: 'Rp 189.000', badge: 'BEST', features: ['Linen premium, adem', '4 warna earth tone', 'Size S–XXL'], cta: 'Checkout sekarang', contact: 'Link di bio · bisa COD', scene: 'shirt', hint: 'Baju di gantungan / flat lay', hint2: 'Close-up tekstur kain' }),
  tips(baju, 'Mix & match outfit', { title: 'MIX &\nMATCH\n1 KEMEJA', sub: '3 gaya dari 1 kemeja', items: [['Kasual', 'Kemeja + jeans + sneakers putih.', 'portrait', 'Foto gaya kasual'], ['Kantor', 'Masukkan ke celana bahan, tambah blazer.', 'portrait', 'Foto gaya kantor'], ['Hangout', 'Pakai sebagai outer di atas kaos.', 'portrait', 'Foto gaya hangout']] }),
  bigNumber(baju, 'Flash sale baju', { num: '12.12', size: 640, title: 'FLASH SALE · DISKON s/d 70%', sub: 'Hanya 3 jam! 20.00–23.00', shots: [['shirt', 'Produk sale 1'], ['portrait', 'Produk sale 2 dipakai model']] }),
  polaroids(baju, 'OOTD minggu ini', { slides: 3, title: 'OOTD minggu ini', shots: [['portrait', 'Outfit Senin', 'senin'], ['portrait', 'Outfit Rabu', 'rabu'], ['portrait', 'Outfit Jumat', 'jumat'], ['portrait', 'Outfit akhir pekan', 'weekend ✨']] }),

  // Promosi produk
  product(produk, 'Produk unggulan', { name: 'Serum Glow', price: 'Rp 129.000', badge: 'NEW', features: ['Niacinamide 10%', 'Untuk semua jenis kulit', 'Sudah BPOM'], cta: 'Beli sekarang', contact: 'Link di bio · gratis ongkir', scene: 'product', hint: 'Produk di background polos', hint2: 'Tekstur produk di tangan' }),
  compare(produk, 'Before after produk', { left: 'BEFORE', right: 'AFTER 14 HARI', l: ['portrait', 'Foto sebelum pakai'], r: ['portrait', 'Foto sesudah 14 hari'], stats: [['92%', 'merasa kulit lebih cerah'], ['14', 'hari pemakaian'], ['4.9★', 'rating pembeli']] }),
  tips(produk, 'Cara pakai produk', { title: 'CARA\nPAKAI\nYANG BENAR', sub: '3 langkah, 1 menit', items: [['Bersihkan wajah', 'Pakai sabun muka lembut, lalu keringkan.', 'portrait', 'Foto langkah 1'], ['Teteskan 2–3 tetes', 'Ratakan dengan ujung jari.', 'product', 'Foto langkah 2'], ['Kunci dengan pelembap', 'Pagi hari wajib sunscreen.', 'product', 'Foto langkah 3']] }),
  hero(produk, 'Giveaway', { slides: 3, title: 'GIVEAWAY!\n3 PEMENANG', sub: 'Follow, like, tag 3 teman · berakhir 31 Des', scene: 'product', hint: 'Foto semua hadiah yang dijajarkan' }),
  split(produk, 'Keunggulan produk', { words: ['RINGAN', 'AWET', 'PRAKTIS', 'HEMAT'], shots: [['product', 'Foto produk 1'], ['product', 'Foto produk dipakai'], ['product', 'Foto kemasan'], ['chart', 'Foto perbandingan harga']] }),

  // Action figure
  hero(figure, 'Diorama panorama', { slides: 3, title: 'BATTLE\nSCENE', sub: 'Diorama 1/12 · geser untuk lihat semua pose', scene: 'figure', hint: 'Panorama diorama dengan beberapa figure' }),
  tips(figure, 'Pose guide figure', { title: 'POSE\nGUIDE', sub: '3 pose andalan untuk foto figure', items: [['Pose aksi', 'Kaki terbuka lebar, tangan ke depan — kesan bergerak.', 'figure', 'Foto pose aksi'], ['Low angle', 'Kamera rendah biar figure terlihat gagah.', 'figure', 'Foto dari bawah'], ['Efek & properti', 'Pakai kapas untuk asap atau ledakan.', 'figure', 'Foto dengan efek']] }),
  compare(figure, 'In box vs loose', { left: 'IN BOX', right: 'LOOSE', l: ['product', 'Figure masih di dus'], r: ['figure', 'Figure sudah dipajang'], stats: [['1/12', 'skala'], ['16 CM', 'tinggi'], ['30+', 'titik artikulasi']] }),
  magazine(figure, 'Showcase koleksi', { mast: 'COLLECT', lines: ['Koleksi #27', 'Edisi terbatas', 'Custom paint'], quote: 'Setiap figure punya cerita.', scene: 'figure', hint: 'Figure close-up dengan background gelap', scene2: 'figure', hint2: 'Panorama rak koleksi' }),
  review(figure, 'Review figure', { title: 'RANGER MERAH 1/12', stars: 4, score: '8.7', verdict: 'Worth it buat kolektor!', pros: 'Artikulasi luwes, cat rapi', cons: 'Aksesoris sedikit', scene: 'figure' }),

  // Masa kecil
  timeline(kecil, 'Tumbuh besar', { slides: 4, title: 'tumbuh\nbesar', points: [['1999', 'lahir 👶', 'kid', 'Foto bayi'], ['2004', 'masuk TK', 'kid', 'Foto TK'], ['2010', 'lulus SD', 'kid', 'Foto seragam SD'], ['2026', 'sekarang', 'portrait', 'Foto terbaru']] }),
  compare(kecil, 'Dulu vs sekarang', { left: 'DULU', right: 'SEKARANG', l: ['kid', 'Foto masa kecil'], r: ['portrait', 'Foto sekarang dengan pose yang sama'], stats: [['20', 'tahun berlalu'], ['1', 'pose yang sama'], ['∞', 'kenangan']] }),
  polaroids(kecil, 'Album masa kecil', { slides: 3, title: 'album lama', shots: [['kid', 'Foto ulang tahun kecil', 'ultah ke-5'], ['kid', 'Foto main di luar', 'main layangan'], ['kid', 'Foto bareng orang tua', 'sama ayah'], ['kid', 'Foto liburan keluarga', 'liburan pertama']] }),
  hero(kecil, 'Kampung halaman', { slides: 3, title: 'rumah\nnenek', sub: 'Tempat semua cerita masa kecil dimulai', scene: 'forest', hint: 'Panorama rumah / kampung halaman' }),
  tips(kecil, 'Mainan anak 90-an', { title: 'MAINAN\nANAK\n90-AN', sub: 'Siapa yang pernah punya?', items: [['Peliharaan digital', 'Dikasih makan tiap jam, mati kalau lupa.', 'kid', 'Foto mainan 1'], ['Gasing & kelereng', 'Main di halaman sampai sore.', 'kid', 'Foto mainan 2'], ['Layangan', 'Pulang-pulang dimarahin karena gosong.', 'kid', 'Foto mainan 3']] }),

  // Ulang tahun
  bigNumber(ultah, 'Angka ulang tahun', { num: '25', title: 'Happy birthday to me!', sub: 'Terima kasih untuk semua ucapannya 💖', shots: [['cake', 'Foto tiup lilin'], ['friends', 'Foto bareng yang datang']] }),
  polaroids(ultah, 'Birthday dump', { slides: 3, title: 'birthday dump 🎂', shots: [['cake', 'Kue ulang tahun', 'the cake'], ['friends', 'Foto bareng teman', 'the squad'], ['portrait', 'Foto yang ulang tahun', 'me!'], ['flowers', 'Kado / bunga', 'the gifts']] }),
  hero(ultah, 'Pesta panorama', { slides: 3, title: 'party\ntime!', sub: 'Surprise party · 20.12.2026', scene: 'cake', hint: 'Panorama meja pesta / dekorasi' }),
  cover(ultah, 'Ucapan untuk sahabat', { kicker: 'SPECIAL DAY', title: 'Selamat\nulang tahun,\nsahabat!', sub: 'Geser untuk lihat kenangan kita', items: [['friends', 'Foto lama berdua', 'Kenangan 2019'], ['portrait', 'Foto sahabat', 'Si paling ceria'], ['cake', 'Foto pesta', 'Doa terbaik untukmu']] }),
  split(ultah, 'Wishlist ulang tahun', { words: ['SEHAT', 'BAHAGIA', 'SUKSES', 'TRAVEL'], shots: [['portrait', 'Foto lagi olahraga'], ['friends', 'Foto paling bahagia'], ['chart', 'Foto kerja / belajar'], ['beach', 'Foto tempat impian']] }),

  // Anniversary
  timeline(anniv, 'Perjalanan cinta', { slides: 4, title: 'our\nstory', points: [['2019', 'pertama ketemu', 'couple', 'Foto pertama berdua'], ['2021', 'jadian ❤️', 'couple', 'Foto saat jadian'], ['2023', 'tunangan', 'couple', 'Foto lamaran'], ['2026', 'menikah', 'couple', 'Foto pernikahan']] }),
  bigNumber(anniv, 'Hitungan tahun bersama', { num: '5', title: 'tahun bersama, dan seterusnya', sub: 'Happy anniversary, sayang ❤️', shots: [['couple', 'Foto berdua terbaru'], ['couple', 'Foto berdua pertama']] }),
  polaroids(anniv, 'Kenangan berdua', { slides: 3, title: 'us ❤️', shots: [['couple', 'Kencan pertama', 'first date'], ['beach', 'Liburan berdua', 'honeymoon'], ['food', 'Makan malam', 'dinner date'], ['couple', 'Foto random berdua', 'just us']] }),
  magazine(anniv, 'Cover kisah cinta', { mast: 'AMOUR', lines: ['Edisi 5 tahun', 'Cerita kita', 'Janji selamanya'], quote: 'Aku memilihmu, hari ini dan setiap hari.', scene: 'couple', hint: 'Foto berdua close-up', scene2: 'sunset', hint2: 'Panorama tempat favorit berdua' }),
  tips(anniv, 'Alasan aku sayang kamu', { title: '3 ALASAN\nAKU SAYANG\nKAMU', sub: 'Untuk kamu yang selalu ada ❤️', items: [['Kamu sabar', 'Bahkan saat aku lagi ribet-ribetnya.', 'couple', 'Foto momen manis'], ['Kamu lucu', 'Selalu bisa bikin aku ketawa.', 'couple', 'Foto ekspresi lucu'], ['Kamu rumah', 'Ke mana pun pergi, pulangnya ke kamu.', 'couple', 'Foto berdua di rumah']] }),

  // Bareng teman
  mosaic(teman, 'Mosaik geng', { title: 'THE SQUAD', shots: [['friends', 'Foto grup'], ['portrait', 'Foto teman 1'], ['food', 'Makan bareng'], ['city', 'Jalan-jalan'], ['portrait', 'Foto teman 2'], ['night', 'Malam mingguan'], ['cafe', 'Nongkrong']], stickers: ['😂', '🔥', '✌️'] }),
  polaroids(teman, 'Hangout dump', { slides: 3, title: 'weekend hangout', shots: [['cafe', 'Nongkrong', 'ngopi dulu'], ['friends', 'Foto grup', 'full team'], ['food', 'Makan bareng', 'kalap'], ['night', 'Malam', 'pulang pagi']] }),
  hero(teman, 'Reuni sekolah', { slides: 3, title: 'REUNI\nSMA 2016', sub: '10 tahun kemudian, masih sama gilanya', scene: 'friends', hint: 'Panorama foto grup (mode pano)' }),
  cover(teman, 'Kenalan sama geng', { kicker: 'MEET THE SQUAD', title: 'Kenalan\nsama geng\nkami!', sub: 'Satu slide, satu orang', items: [['portrait', 'Foto teman 1', 'Si paling telat'], ['portrait', 'Foto teman 2', 'Si tukang foto'], ['portrait', 'Foto teman 3', 'Si paling lapar'], ['portrait', 'Foto teman 4', 'Si perencana']] }),
  split(teman, 'Road trip bareng', { words: ['JALAN', 'NYANYI', 'MAKAN', 'PULANG'], shots: [['city', 'Foto di jalan'], ['friends', 'Foto di mobil'], ['food', 'Foto mampir makan'], ['sunset', 'Foto perjalanan pulang']] }),

  // Review film
  review(film, 'Review film bioskop', { title: 'JUDUL FILM (2026)', stars: 4, score: '8.5', verdict: 'Wajib ditonton di bioskop!', pros: 'Visual dan musiknya juara', cons: 'Durasi agak panjang', scene: 'movie' }),
  tips(film, 'Top 3 film bulan ini', { title: 'TOP 3\nFILM\nBULAN INI', sub: 'Versi aku — setuju nggak?', items: [['#1 Judul film', 'Alasan singkat kenapa film ini nomor satu.', 'movie', 'Poster film #1'], ['#2 Judul film', 'Plot twist-nya nggak ketebak.', 'movie', 'Poster film #2'], ['#3 Judul film', 'Cocok ditonton bareng keluarga.', 'movie', 'Poster film #3']] }),
  ticket(film, 'Tiket nonton', { label: 'CINEMA TICKET', from: ['STUDIO 3', 'Baris F · Kursi 12'], to: ['19:30', 'Sabtu malam'], date: '20 DES 2026 · 2D', scene: 'movie', hint: 'Foto di depan poster bioskop', caption: 'nonton bareng siapa nih?' }),
  compare(film, 'Buku vs film', { left: 'BUKU', right: 'FILM', l: ['movie', 'Foto sampul buku'], r: ['movie', 'Poster filmnya'], stats: [['8/10', 'versi buku'], ['7/10', 'versi film'], ['?', 'pilihan kamu']] }),
  magazine(film, 'Poster ulasan', { mast: 'CINEMA', lines: ['Ulasan tanpa spoiler', 'Rating 8.5/10', 'Tayang di bioskop'], quote: 'Film yang bikin mikir berhari-hari.', scene: 'movie', hint: 'Poster / still film', scene2: 'night', hint2: 'Panorama adegan favorit' }),

  // Marketing
  tips(marketing, 'Tips konten jualan', { title: '3 TIPS\nKONTEN\nLARIS', sub: 'Simpan dan praktikkan!', items: [['Hook 3 detik pertama', 'Mulai dengan masalah yang dirasakan pembeli.', 'chart', 'Contoh konten'], ['Tunjukkan bukti', 'Testimoni dan before-after lebih dipercaya.', 'portrait', 'Screenshot testimoni'], ['Ajakan yang jelas', 'Akhiri dengan CTA: "DM sekarang", "cek link di bio".', 'product', 'Contoh CTA']] }),
  cover(marketing, 'Studi kasus', { kicker: 'STUDI KASUS', title: 'Omzet naik\n3x dalam\n30 hari', sub: 'Begini caranya — geser →', items: [['chart', 'Grafik penjualan', 'Minggu 1: riset audiens'], ['product', 'Foto produk', 'Minggu 2: konten rutin'], ['chart', 'Grafik hasil', 'Minggu 4: hasilnya!']] }),
  bigNumber(marketing, 'Milestone followers', { num: '10K', title: 'Terima kasih 10.000 followers!', sub: 'Kalian luar biasa 🙏', shots: [['chart', 'Screenshot insight'], ['friends', 'Foto tim']] }),
  compare(marketing, "Do vs don't", { left: "DON'T", right: 'DO', l: ['chart', 'Contoh konten yang kurang tepat'], r: ['chart', 'Contoh konten yang benar'], stats: [['80%', 'orang scroll < 3 detik'], ['2x', 'engagement pakai carousel'], ['1', 'pesan utama per post']] }),
  hero(marketing, 'Pengumuman launching', { slides: 3, title: 'COMING\nSOON', sub: '01.01.2027 · nyalakan notifikasi!', scene: 'city', hint: 'Panorama teaser produk / kantor' }),

  // Wisuda
  hero(wisuda, 'Wisuda panorama', { slides: 3, title: 'S.Kom,\n2026', sub: 'Terima kasih Ayah, Ibu, dan semua yang mendukung', scene: 'grad', hint: 'Panorama foto wisuda bareng keluarga' }),
  timeline(wisuda, 'Perjalanan kuliah', { slides: 4, title: 'perjalanan\nkuliah', points: [['2022', 'maba', 'grad', 'Foto ospek'], ['2023', 'organisasi', 'friends', 'Foto kegiatan kampus'], ['2025', 'skripsi 😵', 'chart', 'Foto begadang skripsi'], ['2026', 'wisuda!', 'grad', 'Foto pakai toga']] }),
  cover(wisuda, 'Terima kasih wisuda', { kicker: 'GRADUATION', title: 'Terima\nkasih untuk\nsemuanya', sub: 'Geser →', items: [['grad', 'Foto bareng orang tua', 'Untuk Ayah & Ibu'], ['friends', 'Foto bareng teman', 'Untuk sahabat'], ['portrait', 'Foto dosen pembimbing', 'Untuk dosen pembimbing']] }),
  polaroids(wisuda, 'Momen wisuda', { slides: 3, title: 'graduation day', shots: [['grad', 'Lempar toga', 'topi terbang!'], ['friends', 'Bareng teman seangkatan', 'kita lulus!'], ['flowers', 'Buket bunga', 'bunga dari mama'], ['portrait', 'Potret sendiri', 'officially graduated']] }),
  bigNumber(wisuda, 'Class of 2026', { num: '2026', size: 700, title: 'CLASS OF 2026', sub: 'Next chapter: dunia kerja!', shots: [['grad', 'Foto pakai toga'], ['friends', 'Foto satu angkatan']] }),

  // Hewan peliharaan
  cover(pet, 'Kenalan sama anabul', { kicker: 'MEET MY PET', title: 'Halo,\naku Mochi!', sub: 'Kucing oren, 2 tahun, hobi tidur', items: [['pet', 'Foto wajah lucu', 'Wajah bangun tidur'], ['pet', 'Foto lagi main', 'Mode aktif'], ['pet', 'Foto tidur', 'Mode hemat energi']] }),
  polaroids(pet, 'Pet dump', { slides: 3, title: 'pet dump 🐾', shots: [['pet', 'Pose andalan', 'model mode'], ['pet', 'Lagi makan', 'jam makan'], ['pet', 'Lagi tidur', 'zzz'], ['pet', 'Lagi main', 'zoomies!']] }),
  timeline(pet, 'Anabul tumbuh besar', { slides: 3, title: 'dari\nkecil', points: [['BULAN 1', 'baru datang', 'pet', 'Foto pertama'], ['BULAN 6', 'makin bandel', 'pet', 'Foto 6 bulan'], ['TAHUN 2', 'sekarang', 'pet', 'Foto terbaru']] }),
  compare(pet, 'Ekspektasi vs realita pet', { left: 'EKSPEKTASI', right: 'REALITA', l: ['pet', 'Foto pose cantik'], r: ['pet', 'Foto pose absurd'], stats: [['14 JAM', 'tidur sehari'], ['3x', 'minta makan'], ['100%', 'bikin bahagia']] }),
  hero(pet, 'Main di taman', { slides: 3, title: 'hari\ndi taman', sub: 'Lari-larian sampai capek', scene: 'forest', hint: 'Panorama taman / pantai tempat main' }),

  // Olahraga
  compare(gym, 'Transformasi badan', { left: 'DAY 1', right: 'DAY 90', l: ['portrait', 'Foto hari pertama'], r: ['portrait', 'Foto hari ke-90'], stats: [['-8 KG', 'berat badan'], ['90', 'hari konsisten'], ['3x', 'latihan seminggu']] }),
  tips(gym, 'Program latihan pemula', { title: 'PROGRAM\nFULL BODY\n3 HARI', sub: 'Untuk pemula, tanpa alat berat', items: [['Hari 1: Push', 'Push up 3×12, dips 3×10, plank 60 detik.', 'gym', 'Foto gerakan push'], ['Hari 2: Pull', 'Pull up 3×8, rows 3×12, superman 3×15.', 'gym', 'Foto gerakan pull'], ['Hari 3: Kaki', 'Squat 4×12, lunges 3×10, calf raise 3×20.', 'gym', 'Foto gerakan kaki']] }),
  bigNumber(gym, 'Finish marathon', { num: '42K', title: 'FIRST FULL MARATHON!', sub: '4 jam 38 menit · Jakarta 2026', shots: [['portrait', 'Foto saat finish'], ['chart', 'Screenshot hasil lari / medali']] }),
  hero(gym, 'Lari pagi', { slides: 3, title: 'MORNING\nRUN 10K', sub: 'Pace 6:12 · rute favorit', scene: 'city', hint: 'Panorama rute lari' }),
  split(gym, 'Rutinitas mingguan', { words: ['SENIN', 'RABU', 'JUMAT', 'MINGGU'], shots: [['gym', 'Latihan dada'], ['gym', 'Latihan punggung'], ['gym', 'Latihan kaki'], ['portrait', 'Lari santai / istirahat']] }),
];
