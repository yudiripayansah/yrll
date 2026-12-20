// 80 themed templates: 16 categories × 5. Every category has its own visual world
// (passport stamps, receipts, comic panels, notebooks, race bibs…) and no layout is
// shared between categories, so each one looks different at a glance.
import type { Scene } from './scenes';
import { box, dot, H, slot, txt, W, type Spec, type Template } from './templateKit';

const T = (cat: string, name: string, slides: number, background: string, layers: Spec[]): Template =>
  ({ category: cat, name, aspect: '4:5', slides, background, layers });
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const CLEAR = 'rgba(0,0,0,0)';

// ---------- drawing helpers (only shapes, text and slots) ----------

// Konva rotates around the top-left corner; these keep the centre where you put it.
const turn = (cx: number, cy: number, w: number, h: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: cx - (w / 2) * Math.cos(a) + (h / 2) * Math.sin(a), y: cy - (w / 2) * Math.sin(a) - (h / 2) * Math.cos(a) };
};
type BoxOpts = Parameters<typeof box>[5];
type TxtOpts = Parameters<typeof txt>[5];
const rbox = (cx: number, cy: number, w: number, h: number, deg: number, fill: string, o: BoxOpts = {}): Spec => {
  const p = turn(cx, cy, w, h, deg);
  return box(p.x, p.y, w, h, fill, { rotation: deg, ...o });
};
const rtxt = (text: string, cx: number, cy: number, w: number, size: number, deg: number, o: TxtOpts = {}): Spec => {
  const p = turn(cx, cy, w, size * 1.3, deg);
  return { ...txt(text, p.x, p.y, w, size, o), rotation: deg } as Spec;
};
const rslot = (cx: number, cy: number, w: number, h: number, deg: number, scene: Scene, hint: string): Spec => {
  const p = turn(cx, cy, w, h, deg);
  return slot(p.x, p.y, w, h, scene, hint, deg);
};
const line = (x1: number, y1: number, x2: number, y2: number, fill: string, t = 6): Spec =>
  rbox((x1 + x2) / 2, (y1 + y2) / 2, Math.hypot(x2 - x1, y2 - y1), t, (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI, fill);
const dashed = (x1: number, y1: number, x2: number, y2: number, fill: string, t = 8, seg = 34, gap = 22): Spec[] => {
  const len = Math.hypot(x2 - x1, y2 - y1), n = Math.floor(len / (seg + gap));
  return range(n).map(k => {
    const f0 = (k * (seg + gap)) / len, f1 = (k * (seg + gap) + seg) / len;
    return line(x1 + (x2 - x1) * f0, y1 + (y2 - y1) * f0, x1 + (x2 - x1) * f1, y1 + (y2 - y1) * f1, fill, t);
  });
};
const ring = (cx: number, cy: number, r: number, stroke: string, sw = 8): Spec => dot(cx, cy, r, CLEAR, { stroke, strokeWidth: sw });
const frame = (x: number, y: number, w: number, h: number, stroke: string, sw = 12, r = 0): Spec =>
  box(x, y, w, h, CLEAR, { stroke, strokeWidth: sw, cornerRadius: r });
const barcode = (x: number, y: number, w: number, h: number, ink: string): Spec[] =>
  range(Math.floor(w / 16)).map(k => box(x + k * 16, y, k % 3 === 0 ? 9 : 4, h, ink));
// Passport/postmark stamp: double ring + text.
const stamp = (cx: number, cy: number, r: number, ink: string, top: string, mid: string): Spec[] => [
  ring(cx, cy, r, ink, 7), ring(cx, cy, r * 0.8, ink, 3),
  txt(top, cx - r, cy - r * 0.55, 2 * r, r * 0.22, { fill: ink, fontFamily: 'Space Mono', fontStyle: 'bold' }),
  txt(mid, cx - r, cy - r * 0.2, 2 * r, r * 0.36, { fill: ink, fontFamily: 'Bebas Neue' }),
];
// Comic "POW" burst: three squares turned 0/30/60°.
const burst = (cx: number, cy: number, s: number, fill: string, word: string, ink: string): Spec[] => [
  ...[0, 30, 60].map(d => rbox(cx, cy, s, s, d, fill, { stroke: ink, strokeWidth: 6 })),
  rtxt(word, cx, cy, s * 1.2, s * 0.42, -8, { fill: ink, fontFamily: 'Bebas Neue' }),
];
const bubble = (x: number, y: number, w: number, h: number, fill: string, text: string, ink: string, right = false, size = 40): Spec[] => [
  rbox(right ? x + w - 40 : x + 40, y + h - 4, 44, 44, 45, fill),
  box(x, y, w, h, fill, { cornerRadius: 36 }),
  ...(text ? [txt(text, x + 34, y + h / 2 - size * 0.65, w - 68, size, { fill: ink, align: 'left' })] : []),
];
const tape = (cx: number, cy: number, deg: number, w = 220): Spec => rbox(cx, cy, w, 64, deg, '#fff6c9', { opacity: 0.75 });
const sticky = (cx: number, cy: number, deg: number, color: string, text: string): Spec[] => [
  rbox(cx + 8, cy + 12, 420, 420, deg, '#000000', { opacity: 0.12 }),
  rbox(cx, cy, 420, 420, deg, color),
  rtxt(text, cx, cy, 360, 52, deg, { fontFamily: 'Caveat', fill: '#2b2b2b' }),
];
const checkbox = (x: number, y: number, size: number, ink: string, done: boolean): Spec[] => [
  frame(x, y, size, size, ink, 6, 8),
  ...(done ? [txt('✓', x - 6, y - size * 0.15, size + 12, size, { fill: ink, fontStyle: 'bold' })] : []),
];
// Table rows: label left, value right, hairline under each.
const rows = (x: number, y: number, w: number, items: (readonly [string, string])[], ink: string, rule: string, size = 44, gap = 96, font = 'Poppins'): Spec[] =>
  items.flatMap(([a, b], k) => [
    txt(a, x, y + k * gap, w * 0.6, size, { fill: ink, align: 'left', fontFamily: font }),
    txt(b, x + w * 0.4, y + k * gap, w * 0.6, size, { fill: ink, align: 'right', fontFamily: font, fontStyle: 'bold' }),
    box(x, y + k * gap + size * 1.5, w, 3, rule),
  ]);
const stars = (n: number, x: number, y: number, w: number, size: number, fill: string, align: 'left' | 'center' = 'center') =>
  txt('★'.repeat(n) + '☆'.repeat(5 - n), x, y, w, size, { fill, align });

// =====================================================================
// JALAN-JALAN — paper travel documents: passport, map route, postcard, luggage tag, boarding pass
// =====================================================================
const J = 'Jalan-jalan';
const travel: Template[] = [
  T(J, 'Paspor & cap imigrasi', 3, '#e8e2d4', [
    box(140, 160, 800, 1030, '#1d3557', { cornerRadius: 30 }),
    ring(540, 560, 150, '#d4a73c', 8), dot(540, 560, 60, '#d4a73c'),
    txt('PASPOR', 140, 300, 800, 96, { fontFamily: 'Bebas Neue', fill: '#d4a73c', letterSpacing: 14 }),
    txt('PERJALANAN 2026', 140, 790, 800, 44, { fontFamily: 'Space Mono', fill: '#d4a73c' }),
    txt('Nama kamu', 140, 1050, 800, 40, { fill: '#e8e2d4', fontFamily: 'Space Mono' }),
    box(W + 60, 90, 2 * W - 120, 1170, '#fbf7ee', { cornerRadius: 20 }),
    ...range(14).map(k => box(W + 60, 160 + k * 80, 2 * W - 120, 2, '#e6dcc6')),
    rslot(W + 420, 470, 560, 620, -4, 'beach', 'Foto destinasi pertama'),
    rslot(2 * W + 640, 820, 560, 620, 5, 'mountain', 'Foto destinasi kedua'),
    ...stamp(2 * W, 330, 150, '#c0392b', 'ARRIVAL', 'BALI'),
    ...stamp(W + 380, 1050, 130, '#2a6f97', 'DEPART', 'CGK'),
    ...stamp(2 * W + 840, 260, 110, '#2d6a4f', 'VISA', 'OK'),
  ]),
  T(J, 'Rute di peta', 4, '#dfe9e2', [
    ...range(4).flatMap(k => [box(k * W + 80, 0, 6, H, '#c8d8cd'), box(0, 220 + k * 300, 4 * W, 4, '#c8d8cd')]),
    txt('RUTE KAMI', 70, 70, 900, 110, { fontFamily: 'Bebas Neue', fill: '#1b4332', align: 'left' }),
    ...dashed(300, 1050, 1350, 420, '#e63946'), ...dashed(1350, 420, 2450, 980, '#e63946'), ...dashed(2450, 980, 3600, 380, '#e63946'),
    ...([[300, 1050, 'Jakarta', 'city'], [1350, 420, 'Bandung', 'forest'], [2450, 980, 'Yogyakarta', 'food'], [3600, 380, 'Bromo', 'mountain']] as const)
      .flatMap(([x, y, city, sc], i) => [
        slot(x - 200, y < 700 ? y + 90 : y - 560, 400, 400, sc, `Foto di ${city}`),
        dot(x, y, 46, '#e63946'), dot(x, y, 18, '#ffffff'),
        txt(`${i + 1}. ${city}`, x - 260, y < 700 ? y - 120 : y + 70, 520, 48, { fontFamily: 'Space Mono', fontStyle: 'bold', fill: '#1b4332' }),
      ]),
  ]),
  T(J, 'Kartu pos', 2, '#c9b79c', [
    box(60, 120, 2 * W - 120, 1110, '#fffdf7', { cornerRadius: 12 }),
    slot(100, 160, 1240, 1030, 'beach', 'Foto pemandangan paling ikonik'),
    txt('Salam dari\nLabuan Bajo!', 130, 900, 1100, 96, { fontFamily: 'Pacifico', fill: '#ffffff', align: 'left' }),
    box(1440, 200, 4, 920, '#d9cdb8'),
    frame(1700, 180, 300, 360, '#c1121f', 10), slot(1725, 205, 250, 310, 'sunset', 'Foto kecil (perangko)'),
    ...stamp(1640, 470, 120, '#555555', 'POS', '20.12'),
    ...range(4).map(k => box(1500, 700 + k * 120, 520, 4, '#b8a98f')),
    txt('Untuk: kamu yang di rumah', 1500, 640, 520, 36, { fontFamily: 'Caveat', fill: '#333333', align: 'left' }),
    txt('Cuaca cerah, laut biru,\nhati senang. Sampai jumpa!', 1500, 760, 520, 40, { fontFamily: 'Caveat', fill: '#333333', align: 'left' }),
  ]),
  T(J, 'Label koper & checklist', 3, '#f6bd60', [
    line(470, 240, 600, 20, '#6d4c41', 14),
    rbox(540, 700, 620, 1000, -6, '#fff8e7', { cornerRadius: 50 }), dot(470, 280, 40, '#f6bd60'),
    rslot(540, 640, 460, 460, -6, 'beach', 'Foto kamu dengan koper'),
    rtxt('TRIP KE\nJEPANG', 560, 1030, 520, 80, -6, { fontFamily: 'Bebas Neue', fill: '#3d405b' }),
    txt('Wajib dibawa', W + 80, 100, 920, 90, { fontFamily: 'Pacifico', fill: '#3d405b', align: 'left' }),
    ...['Paspor & tiket', 'Adaptor colokan', 'Power bank', 'Obat pribadi', 'Kamera', 'Jaket tipis'].flatMap((s, k) => [
      ...checkbox(W + 90, 300 + k * 150, 70, '#3d405b', k < 4), txt(s, W + 200, 305 + k * 150, 800, 52, { fill: '#3d405b', align: 'left' }),
    ]),
    slot(2 * W + 80, 90, 920, 760, 'product', 'Flat lay isi koper'),
    txt('Packing beres, tinggal berangkat ✈️', 2 * W + 80, 920, 920, 56, { fill: '#3d405b', fontStyle: 'bold' }),
  ]),
  T(J, 'Boarding pass', 3, '#264653', [
    box(60, 260, 2 * W - 120, 830, '#ffffff', { cornerRadius: 48 }),
    box(60, 260, 2 * W - 120, 150, '#e76f51', { cornerRadius: 48 }), box(60, 350, 2 * W - 120, 60, '#e76f51'),
    txt('BOARDING PASS · YRLL AIR', 120, 292, 1400, 64, { fontFamily: 'Bebas Neue', fill: '#ffffff', align: 'left', letterSpacing: 6 }),
    txt('CGK', 120, 470, 860, 200, { fontFamily: 'Bebas Neue', fill: '#264653', align: 'left' }),
    txt('Jakarta', 120, 700, 860, 44, { fill: '#264653', align: 'left' }),
    txt('DPS', W + 100, 470, 860, 200, { fontFamily: 'Bebas Neue', fill: '#264653', align: 'right' }),
    txt('Bali', W + 100, 700, 860, 44, { fill: '#264653', align: 'right' }),
    ...range(9).map(k => dot(W, 450 + k * 72, 12, '#264653')),
    txt('20 DES 2026 · GATE 7 · SEAT 14A', 120, 900, 900, 40, { fontFamily: 'Space Mono', fill: '#264653', align: 'left' }),
    ...barcode(W + 420, 880, 520, 140, '#264653'),
    slot(2 * W + 60, 60, 960, 1050, 'beach', 'Foto pertama begitu sampai'),
    txt('akhirnya sampai juga!', 2 * W + 60, 1160, 960, 72, { fontFamily: 'Caveat', fill: '#ffffff' }),
  ]),
];

// =====================================================================
// KULINER — food-lover diary: receipts, top-down plate, spice meter, recipe cards, snack bingo
// =====================================================================
const K = 'Kuliner';
const kuliner: Template[] = [
  T(K, 'Struk jajan hari ini', 3, '#f1e3d3', [
    ...range(3).flatMap(k => {
      const x = k * W + 190;
      return [
        box(x, 60, 700, 1230, '#ffffff'),
        ...range(18).map(j => rbox(x + 20 + j * 39, 1290, 28, 28, 45, '#ffffff')),
        slot(x + 50, 110, 600, 440, (['food', 'cafe', 'cake'] as const)[k], ['Foto makanan pertama', 'Foto minuman', 'Foto dessert'][k]),
        txt(['WARUNG BU SRI', 'KOPI SENJA', 'MANIS MANJA'][k], x, 590, 700, 54, { fontFamily: 'Space Mono', fontStyle: 'bold', fill: '#222222' }),
        ...dashed(x + 40, 680, x + 660, 680, '#999999', 4, 14, 10),
        ...rows(x + 50, 720, 600, [['Menu utama', '25.000'], ['Minum', '8.000'], ['Tambahan', '5.000']], '#222222', '#eeeeee', 34, 76, 'Space Mono'),
        ...dashed(x + 40, 980, x + 660, 980, '#999999', 4, 14, 10),
        txt('TOTAL', x + 50, 1010, 300, 46, { fontFamily: 'Space Mono', fontStyle: 'bold', fill: '#222222', align: 'left' }),
        txt('38.000', x + 350, 1010, 300, 46, { fontFamily: 'Space Mono', fontStyle: 'bold', fill: '#222222', align: 'right' }),
        txt('rasa: ★★★★☆', x, 1130, 700, 40, { fontFamily: 'Space Mono', fill: '#d35400' }),
      ];
    }),
  ]),
  T(K, 'Piring dari atas', 2, '#2f3e46', [
    dot(W, H / 2, 560, '#e9ecef'), dot(W, H / 2, 470, '#ffffff'),
    slot(W - 330, H / 2 - 330, 660, 660, 'food', 'Foto makanan dari atas, piring di tengah'),
    rbox(170, H / 2 + 80, 40, 640, 0, '#adb5bd', { cornerRadius: 20 }), ...range(4).map(k => rbox(130 + k * 27, H / 2 - 300, 14, 160, 0, '#adb5bd', { cornerRadius: 7 })),
    rbox(2 * W - 170, H / 2, 70, 760, 0, '#adb5bd', { cornerRadius: 35 }),
    txt('menu\nmalam ini', 280, 100, 600, 76, { fontFamily: 'DM Serif Display', fill: '#ffffff', align: 'left' }),
    txt('Sup buntut · Rp 55K', W + 200, 1180, 700, 46, { fill: '#ffffff' }),
  ]),
  T(K, 'Level pedas', 3, '#fff1e6', [
    slot(0, 0, W, H, 'food', 'Foto makanan pedasnya, close-up'),
    box(0, 1000, W, 350, '#d00000', { opacity: 0.9 }),
    txt('BERANI\nCOBA?', 60, 1020, 960, 130, { fontFamily: 'Bebas Neue', fill: '#ffffff', align: 'left' }),
    txt('LEVEL PEDAS', W + 80, 120, 920, 110, { fontFamily: 'Bebas Neue', fill: '#d00000', align: 'left' }),
    ...range(5).flatMap(k => [
      box(W + 80 + k * 186, 420, 160, 460, '#d00000', { cornerRadius: 80, opacity: 0.2 + k * 0.18 }),
      txt('🌶️', W + 80 + k * 186, 560, 160, 90),
      txt(String(k + 1), W + 80 + k * 186, 900, 160, 60, { fontFamily: 'Bebas Neue', fill: '#370617' }),
    ]),
    txt('Aku sanggup sampai level 4 😭', W + 80, 1080, 920, 50, { fill: '#370617', fontStyle: 'bold' }),
    txt('SKOR', 2 * W + 80, 120, 920, 110, { fontFamily: 'Bebas Neue', fill: '#d00000', align: 'left' }),
    ...([['Rasa', 9], ['Pedas', 10], ['Harga', 7], ['Porsi', 8]] as const).flatMap(([a, v], k) => [
      txt(a, 2 * W + 80, 330 + k * 200, 300, 48, { fill: '#370617', align: 'left', fontStyle: 'bold' }),
      box(2 * W + 80, 400 + k * 200, 920, 40, '#f8d7da', { cornerRadius: 20 }),
      box(2 * W + 80, 400 + k * 200, 92 * v, 40, '#d00000', { cornerRadius: 20 }),
      txt(`${v}/10`, 2 * W + 700, 330 + k * 200, 300, 48, { fill: '#d00000', align: 'right', fontFamily: 'Bebas Neue' }),
    ]),
  ]),
  T(K, 'Kartu resep', 3, '#a3b18a', [
    ...range(3).flatMap(k => [
      rbox(k * W + 540, 690, 920, 1180, [-2, 1.5, -1][k], '#fffdf5'),
      ...range(12).map(j => box(k * W + 100, 330 + j * 76, 880, 3, '#a8dadc')),
      box(k * W + 200, 140, 4, 1100, '#e5989b'),
    ]),
    txt('Resep:\nAyam Bakar Madu', 240, 150, 760, 76, { fontFamily: 'Caveat', fill: '#344e41', align: 'left' }),
    slot(240, 420, 720, 600, 'food', 'Foto hasil masakan'),
    txt('⏱ 45 menit · 🍽 4 porsi', 240, 1080, 720, 44, { fontFamily: 'Caveat', fill: '#344e41', align: 'left' }),
    txt('Bahan', W + 240, 160, 700, 80, { fontFamily: 'Caveat', fill: '#344e41', align: 'left' }),
    txt('• 1 ekor ayam\n• 4 sdm madu\n• 3 sdm kecap\n• bawang putih\n• jeruk nipis\n• garam, merica', W + 240, 330, 720, 58, { fontFamily: 'Caveat', fill: '#344e41', align: 'left' }),
    slot(W + 600, 900, 360, 300, 'food', 'Foto bahan-bahan'),
    txt('Cara masak', 2 * W + 240, 160, 700, 80, { fontFamily: 'Caveat', fill: '#344e41', align: 'left' }),
    txt('1. Marinasi ayam 30 menit\n2. Ungkep sampai empuk\n3. Bakar sambil dioles madu\n4. Sajikan dengan sambal', 2 * W + 240, 330, 720, 56, { fontFamily: 'Caveat', fill: '#344e41', align: 'left' }),
    slot(2 * W + 240, 820, 720, 400, 'food', 'Foto proses membakar'),
  ]),
  T(K, 'Bingo jajanan', 2, '#ffd166', [
    txt('BINGO\nJAJANAN', 60, 60, 960, 170, { fontFamily: 'Bebas Neue', fill: '#073b4c', align: 'left' }),
    txt('Udah coba berapa? Centang yang pernah kamu makan!', 60, 460, 760, 50, { fill: '#073b4c', align: 'left' }),
    dot(860, 1100, 150, '#ef476f'), txt('3/9', 710, 1050, 300, 90, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
    ...['Seblak', 'Cilok', 'Martabak', 'Batagor', 'Es kepal', 'Cimol', 'Sate taichan', 'Pisang ijo', 'Corndog'].flatMap((s, k) => {
      const x = W + 60 + (k % 3) * 330, y = 120 + Math.floor(k / 3) * 380;
      return [
        box(x, y, 300, 350, '#ffffff', { cornerRadius: 20 }),
        slot(x + 20, y + 20, 260, 240, 'food', `Foto ${s.toLowerCase()}`),
        txt(s, x, y + 280, 300, 40, { fill: '#073b4c', fontStyle: 'bold' }),
        ...(k % 4 === 0 ? [ring(x + 150, y + 175, 160, '#ef476f', 12)] : []),
      ];
    }),
  ]),
];

// =====================================================================
// JUALAN MAKANAN — shop signage: chalkboard, combo maths, order form, countdown, delivery tracking
// =====================================================================
const M = 'Jualan makanan';
const makanan: Template[] = [
  T(M, 'Papan menu kapur', 2, '#6f4e37', [
    box(50, 50, 2 * W - 100, H - 100, '#2d3a2e', { cornerRadius: 16 }),
    frame(50, 50, 2 * W - 100, H - 100, '#8b5a2b', 30, 16),
    txt('Menu Hari Ini', 120, 120, 900, 110, { fontFamily: 'Pacifico', fill: '#f8f9fa', align: 'left' }),
    ...([['Nasi Goreng Kampung', '22K'], ['Mie Ayam Bakso', '20K'], ['Soto Lamongan', '18K'], ['Es Teh Manis', '5K'], ['Es Jeruk', '7K']] as const).flatMap(([a, b], k) => [
      txt(a, 140, 340 + k * 160, 640, 56, { fontFamily: 'Caveat', fill: '#ffffff', align: 'left' }),
      ...dashed(140, 420 + k * 160, 860, 420 + k * 160, '#9aa59b', 4, 8, 12),
      txt(b, 700, 340 + k * 160, 260, 60, { fontFamily: 'Caveat', fill: '#ffd166', align: 'right' }),
    ]),
    slot(W + 100, 120, 860, 760, 'food', 'Foto menu andalan'),
    rtxt('Andalan!', W + 820, 160, 340, 72, 12, { fontFamily: 'Caveat', fill: '#ffd166' }),
    txt('Buka 10.00 – 21.00 · Jl. Melati 12', W + 100, 960, 860, 50, { fontFamily: 'Caveat', fill: '#ffffff' }),
    txt('Bisa pesan antar 🛵', W + 100, 1060, 860, 50, { fontFamily: 'Caveat', fill: '#ffffff' }),
  ]),
  T(M, 'Paket combo hemat', 3, '#ffbe0b', [
    txt('PAKET HEMAT', 60, 60, 2000, 160, { fontFamily: 'Bebas Neue', fill: '#3a0ca3', align: 'left' }),
    dot(540, 700, 360, '#ffffff'), slot(290, 450, 500, 500, 'food', 'Foto burger / menu utama'),
    txt('BURGER', 240, 1090, 600, 70, { fontFamily: 'Bebas Neue', fill: '#3a0ca3' }),
    dot(W, 700, 110, '#fb5607'), txt('+', W - 110, 590, 220, 180, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
    dot(W + 540, 700, 360, '#ffffff'), slot(W + 290, 450, 500, 500, 'cafe', 'Foto minuman'),
    txt('ES KOPI', W + 240, 1090, 600, 70, { fontFamily: 'Bebas Neue', fill: '#3a0ca3' }),
    dot(2 * W, 700, 110, '#fb5607'), txt('=', 2 * W - 110, 590, 220, 180, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
    rbox(2 * W + 540, 640, 760, 520, -6, '#3a0ca3', { cornerRadius: 40 }),
    rtxt('35K', 2 * W + 540, 600, 700, 300, -6, { fontFamily: 'Bebas Neue', fill: '#ffbe0b' }),
    rtxt('hemat 12 ribu!', 2 * W + 560, 830, 600, 60, -6, { fill: '#ffffff', fontStyle: 'bold' }),
    txt('Berlaku setiap hari jam 11–14', 2 * W + 80, 1120, 920, 44, { fill: '#3a0ca3' }),
  ]),
  T(M, 'Formulir pre-order', 3, '#fefae0', [
    slot(0, 0, W, 820, 'cake', 'Foto kue / produk pre-order'),
    box(0, 820, W, 530, '#bc6c25'),
    txt('OPEN\nPRE-ORDER', 60, 860, 960, 160, { fontFamily: 'Bebas Neue', fill: '#fefae0', align: 'left' }),
    txt('Cara pesan', W + 80, 100, 920, 90, { fontFamily: 'DM Serif Display', fill: '#283618', align: 'left' }),
    ...['Isi format di slide berikut', 'Kirim lewat WhatsApp', 'Transfer DP 50%', 'Kue dikirim sesuai tanggal'].flatMap((s, k) => [
      ...(k < 3 ? [box(W + 137, 400 + k * 230, 6, 110, '#dda15e')] : []),
      dot(W + 140, 340 + k * 230, 60, '#bc6c25'), txt(String(k + 1), W + 80, 305 + k * 230, 120, 60, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
      txt(s, W + 230, 315 + k * 230, 780, 46, { fill: '#283618', align: 'left' }),
    ]),
    txt('Format order', 2 * W + 80, 100, 920, 90, { fontFamily: 'DM Serif Display', fill: '#283618', align: 'left' }),
    ...['Nama', 'No. WA', 'Menu & jumlah', 'Tanggal kirim', 'Alamat'].flatMap((s, k) => [
      txt(s, 2 * W + 80, 250 + k * 190, 920, 38, { fill: '#606c38', align: 'left', fontStyle: 'bold' }),
      box(2 * W + 80, 305 + k * 190, 920, 90, '#ffffff', { cornerRadius: 16, stroke: '#dda15e', strokeWidth: 4 }),
    ]),
    txt('PO ditutup 20 Maret', 2 * W + 80, 1240, 920, 44, { fill: '#bc6c25', fontStyle: 'bold' }),
  ]),
  T(M, 'Flash sale hitung mundur', 2, '#111111', [
    txt('FLASH SALE', 60, 80, 960, 190, { fontFamily: 'Bebas Neue', fill: '#ffea00', align: 'left' }),
    txt('berakhir dalam', 60, 330, 960, 50, { fill: '#ffffff', align: 'left' }),
    ...['02', '15', '30'].flatMap((d, k) => [
      box(60 + k * 330, 430, 290, 330, '#ff006e', { cornerRadius: 24 }), box(60 + k * 330, 593, 290, 4, '#111111'),
      txt(d, 60 + k * 330, 460, 290, 240, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
      txt(['JAM', 'MENIT', 'DETIK'][k], 60 + k * 330, 790, 290, 40, { fill: '#ffffff', fontStyle: 'bold' }),
    ]),
    txt('Rp 45.000', 60, 960, 700, 80, { fill: '#888888', align: 'left' }), line(60, 1012, 420, 1012, '#ff006e', 10),
    txt('Rp 25.000', 60, 1070, 960, 140, { fontFamily: 'Bebas Neue', fill: '#ffea00', align: 'left' }),
    slot(W + 80, 80, 920, 1000, 'food', 'Foto menu yang didiskon'),
    rbox(W + 880, 160, 300, 120, 20, '#ffea00', { cornerRadius: 20 }), rtxt('-45%', W + 880, 160, 300, 80, 20, { fontFamily: 'Bebas Neue', fill: '#111111' }),
    txt('Stok terbatas · khusus hari ini', W + 80, 1150, 920, 46, { fill: '#ffffff' }),
  ]),
  T(M, 'Lacak pesanan', 2, '#e9f5ec', [
    box(240, 80, 600, 1190, '#1b1b1b', { cornerRadius: 70 }), box(270, 140, 540, 1070, '#ffffff', { cornerRadius: 40 }),
    box(470, 100, 140, 24, '#333333', { cornerRadius: 12 }),
    txt('Pesanan kamu', 300, 180, 480, 44, { fontStyle: 'bold', fill: '#1b4332' }),
    slot(310, 260, 460, 380, 'food', 'Foto makanan dalam kemasan'),
    ...['Pesanan diterima', 'Sedang dimasak', 'Dalam perjalanan', 'Sampai!'].flatMap((s, k) => [
      ...(k < 3 ? [box(337, 744 + k * 120, 6, 96, k < 2 ? '#2a9d8f' : '#cccccc')] : []),
      dot(340, 720 + k * 120, 24, k < 3 ? '#2a9d8f' : '#cccccc'),
      txt(s, 390, 700 + k * 120, 380, 38, { fill: k < 3 ? '#1b4332' : '#999999', align: 'left' }),
    ]),
    txt('Pesan antar\nsampai depan\nrumah 🛵', W + 80, 140, 920, 110, { fontFamily: 'Bebas Neue', fill: '#1b4332', align: 'left' }),
    slot(W + 80, 620, 920, 460, 'city', 'Foto kurir / kemasan siap kirim'),
    box(W + 80, 1140, 920, 120, '#2a9d8f', { cornerRadius: 60 }),
    txt('Order: GoFood · GrabFood · WA', W + 80, 1176, 920, 44, { fill: '#ffffff', fontStyle: 'bold' }),
  ]),
];

// =====================================================================
// JUALAN SEPATU — sneaker culture: drops, shoebox label, anatomy, size chart, colourways
// =====================================================================
const S = 'Jualan sepatu';
const sepatu: Template[] = [
  T(S, 'Drop sneakers', 3, '#0a0a0a', [
    txt('DROP', -40, 120, 2300, 900, { fontFamily: 'Bebas Neue', fill: '#1f1f1f', align: 'left' }),
    rslot(W, 680, 1000, 700, -14, 'shoe', 'Foto sepatu melayang, background polos'),
    txt('RUNNER X1', 80, 1080, 900, 130, { fontFamily: 'Bebas Neue', fill: '#ffffff', align: 'left' }),
    box(W + 400, 1100, 480, 110, '#ff3d00'), txt('25.12 · 19:00 WIB', W + 400, 1128, 480, 50, { fontFamily: 'Space Mono', fill: '#ffffff', fontStyle: 'bold' }),
    txt('LIMITED\n200 PAIRS', 2 * W + 80, 160, 920, 170, { fontFamily: 'Bebas Neue', fill: '#ff3d00', align: 'left' }),
    txt('Rp 1.299.000', 2 * W + 80, 620, 920, 90, { fontFamily: 'Bebas Neue', fill: '#ffffff', align: 'left' }),
    txt('Raffle di link bio.\nSatu akun satu pasang.', 2 * W + 80, 780, 920, 50, { fill: '#bbbbbb', align: 'left' }),
    ...range(6).map(k => box(2 * W + 80 + k * 150, 1160, 120, 120, k === 2 ? '#ff3d00' : '#222222', { cornerRadius: 12 })),
  ]),
  T(S, 'Label kotak sepatu', 2, '#c49a6c', [
    box(40, 140, 2 * W - 80, 1070, '#e8c39e', { cornerRadius: 10 }),
    box(40, 140, 2 * W - 80, 140, '#d4a373'), box(40, 1070, 2 * W - 80, 140, '#d4a373'),
    txt('MADE FOR WALKING', 40, 170, 2 * W - 80, 80, { fontFamily: 'Bebas Neue', fill: '#7f5539', letterSpacing: 20 }),
    slot(120, 340, 1100, 680, 'shoe', 'Foto sepatu di atas kotaknya'),
    box(1320, 330, 740, 700, '#ffffff'),
    txt('ART. RX1-OR', 1360, 360, 660, 44, { fontFamily: 'Space Mono', fill: '#000000', align: 'left', fontStyle: 'bold' }),
    ...rows(1360, 450, 660, [['SIZE', 'EU 42'], ['US', '8.5'], ['CM', '27'], ['COLOR', 'ORANGE/WHT']], '#000000', '#dddddd', 36, 90, 'Space Mono'),
    ...barcode(1380, 860, 600, 120, '#000000'),
  ]),
  T(S, 'Anatomi sepatu', 2, '#f4f4f4', [
    txt('ANATOMI', 60, 60, 2000, 140, { fontFamily: 'Bebas Neue', fill: '#111111', align: 'left' }),
    slot(W - 520, 360, 1040, 640, 'shoe', 'Foto sepatu dari samping, di tengah'),
    ...([[W - 300, 500, 100, 300, 'Upper mesh', 'adem & ringan'], [W - 80, 930, 100, 1120, 'Outsole karet', 'anti licin'], [W + 160, 470, 1660, 300, 'Tali bulat', 'tidak mudah lepas'], [W + 360, 860, 1660, 1100, 'Insole memory foam', 'empuk seharian']] as const)
      .flatMap(([px, py, lx, ly, a, b]) => [
        line(px, py, lx < W ? lx + 400 : lx, ly + 30, '#ff3d00', 4), dot(px, py, 18, '#ff3d00'),
        txt(a, lx, ly, 400, 46, { fontStyle: 'bold', fill: '#111111', align: lx < W ? 'right' : 'left' }),
        txt(b, lx, ly + 60, 400, 34, { fill: '#666666', align: lx < W ? 'right' : 'left' }),
      ]),
  ]),
  T(S, 'Tabel ukuran sepatu', 2, '#ffffff', [
    txt('SIZE\nCHART', 60, 80, 960, 200, { fontFamily: 'Bebas Neue', fill: '#111111', align: 'left' }),
    slot(60, 620, 960, 620, 'shoe', 'Foto cara mengukur kaki di atas kertas'),
    box(W + 60, 100, 960, 120, '#111111'),
    ...['EU', 'US', 'CM'].map((h, k) => txt(h, W + 60 + k * 320, 130, 320, 56, { fontFamily: 'Bebas Neue', fill: '#ffffff' })),
    ...range(8).flatMap(r => [
      box(W + 60, 220 + r * 120, 960, 120, r % 2 ? '#f2f2f2' : '#ffffff'),
      ...[String(38 + r), String(5.5 + r * 0.5), String(24 + r * 0.5)].map((v, k) => txt(v, W + 60 + k * 320, 252 + r * 120, 320, 48, { fontFamily: 'Space Mono', fill: '#111111' })),
    ]),
    txt('Ragu? DM ukuran panjang kakimu.', W + 60, 1230, 960, 40, { fill: '#ff3d00', fontStyle: 'bold' }),
  ]),
  T(S, 'Pilihan colorway', 4, '#f2f2f2', [
    txt('4 COLORWAY', 80, 80, 920, 150, { fontFamily: 'Bebas Neue', fill: '#111111', align: 'left' }),
    ...([['#ff3d00', 'Blaze'], ['#1d3557', 'Navy'], ['#2a9d8f', 'Teal'], ['#111111', 'Shadow']] as const).flatMap(([c, n], k) => [
      dot(k * W + 540, 720, 420, c),
      slot(k * W + 190, 470, 700, 500, 'shoe', `Foto varian ${n}`),
      txt(n.toUpperCase(), k * W + 80, 1170, 920, 100, { fontFamily: 'Bebas Neue', fill: c }),
      dot(k * W + 980, 120, 50, c),
    ]),
  ]),
];

// =====================================================================
// JUALAN BAJU — boutique: hang tags on a rail, arch mirror, size guide, fabric swatches, editorial
// =====================================================================
const B = 'Jualan baju';
const baju: Template[] = [
  T(B, 'Gantungan hang tag', 3, '#f8f1ec', [
    box(0, 150, 3 * W, 20, '#8d6e63', { cornerRadius: 10 }),
    ...range(3).flatMap(k => {
      const cx = k * W + 540, d = [-5, 3, -2][k];
      return [
        line(cx, 170, cx, 300, '#8d6e63', 4),
        rslot(cx, 640, 640, 700, d, 'shirt', ['Foto atasan di hanger', 'Foto outer di hanger', 'Foto dress di hanger'][k]),
        line(cx + 120, 960, cx + 230, 900, '#8d6e63', 3),
        rbox(cx + 260, 1060, 300, 380, 8, '#c08497', { cornerRadius: 24 }), dot(cx + 230, 900, 20, '#f8f1ec'),
        rtxt(['Linen Shirt', 'Knit Outer', 'Midi Dress'][k], cx + 260, 1020, 280, 40, 8, { fontFamily: 'Playfair Display', fill: '#ffffff' }),
        rtxt(['189K', '229K', '259K'][k], cx + 255, 1110, 280, 76, 8, { fontFamily: 'Playfair Display', fill: '#ffffff', fontStyle: 'bold' }),
      ];
    }),
  ]),
  T(B, 'Cermin OOTD', 2, '#e9d8c4', [
    dot(540, 440, 350, '#b08968'), box(190, 440, 700, 820, '#b08968', { cornerRadius: 20 }),
    dot(540, 440, 320, '#fdf8f2'), box(220, 440, 640, 790, '#fdf8f2', { cornerRadius: 12 }),
    slot(250, 340, 580, 860, 'portrait', 'Foto mirror selfie full badan'),
    txt('OOTD', W + 80, 140, 920, 160, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#6f4518', align: 'left' }),
    ...([['Atasan', 'Linen Shirt · Sand'], ['Bawahan', 'Wide Pants · Cream'], ['Tas', 'Mini Bag · Brown'], ['Sepatu', 'Loafers · Black']] as const).flatMap(([a, b], k) => [
      txt(a.toUpperCase(), W + 80, 440 + k * 190, 920, 34, { fill: '#b08968', align: 'left', letterSpacing: 6, fontStyle: 'bold' }),
      txt(b, W + 80, 490 + k * 190, 920, 50, { fontFamily: 'Playfair Display', fill: '#432818', align: 'left' }),
    ]),
    txt('semua tersedia di toko ↗', W + 80, 1200, 920, 40, { fill: '#6f4518', align: 'left' }),
  ]),
  T(B, 'Panduan ukuran badan', 2, '#ffffff', [
    slot(60, 60, 960, 1230, 'portrait', 'Foto model dengan tinggi badan diketahui'),
    box(60, 1100, 960, 190, '#000000', { opacity: 0.5 }),
    txt('Model: 165 cm · pakai M', 60, 1160, 960, 50, { fill: '#ffffff' }),
    txt('Size Guide', W + 80, 80, 920, 110, { fontFamily: 'Playfair Display', fill: '#2b2b2b', align: 'left' }),
    ...range(5).flatMap(r => range(3).flatMap(c => [
      box(W + 80 + c * 307, 280 + r * 150, 300, 140, r === 0 ? '#2b2b2b' : r % 2 ? '#f8f1ec' : '#ffffff'),
      txt([['Size', 'Dada', 'Panjang'], ['S', '96', '68'], ['M', '102', '70'], ['L', '108', '72'], ['XL', '114', '74']][r][c], W + 80 + c * 307, 325 + r * 150, 300, 46,
        { fill: r === 0 ? '#ffffff' : '#2b2b2b', fontFamily: r === 0 ? 'Poppins' : 'Space Mono', fontStyle: r === 0 ? 'bold' : 'normal' }),
    ])),
    txt('dalam cm · toleransi ±2 cm', W + 80, 1080, 920, 38, { fill: '#999999', align: 'left' }),
  ]),
  T(B, 'Swatch bahan', 3, '#efe6dd', [
    txt('Kenalan sama\nbahannya', 80, 100, 920, 110, { fontFamily: 'Playfair Display', fill: '#3e3e3e', align: 'left' }),
    ...([['Linen', 'adem, makin lembut setelah dicuci'], ['Katun rayon', 'jatuh & tidak mudah kusut'], ['Knit', 'hangat tapi tetap ringan'], ['Denim', 'tebal, awet bertahun-tahun']] as const)
      .flatMap(([a, b], k) => {
        const cx = 700 + k * 620, cy = k % 2 ? 900 : 640, d = [-4, 5, -3, 4][k];
        return [rbox(cx + 10, cy + 14, 460, 460, d, '#000000', { opacity: 0.1 }), rbox(cx, cy, 460, 460, d, '#ffffff'),
          rslot(cx, cy - 30, 400, 360, d, 'shirt', `Close-up bahan ${a.toLowerCase()}`), dot(cx, cy - 210, 18, '#c08497'),
          txt(a, cx - 260, cy + 250, 520, 52, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#3e3e3e' }),
          txt(b, cx - 260, cy + 320, 520, 32, { fill: '#6b6b6b' })];
      }),
  ]),
  T(B, 'Editorial lookbook', 3, '#fbfaf8', [
    slot(0, 0, 680, H, 'portrait', 'Look 01 — foto full badan'),
    txt('01', 720, 100, 340, 260, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#c08497', align: 'left' }),
    txt('THE\nSOFT\nSEASON', 720, 520, 340, 90, { fontFamily: 'Playfair Display', fill: '#1a1a1a', align: 'left' }),
    slot(W + 400, 0, 680, H, 'portrait', 'Look 02 — foto full badan'),
    txt('02', W + 60, 100, 340, 260, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#c08497', align: 'left' }),
    txt('Kemeja linen\ndipadukan rok\nplisket.', W + 60, 900, 340, 44, { fontFamily: 'Playfair Display', fill: '#1a1a1a', align: 'left' }),
    slot(2 * W, 0, 680, H, 'portrait', 'Look 03 — foto full badan'),
    txt('03', 2 * W + 720, 100, 340, 260, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#c08497', align: 'left' }),
    txt('Shop the\nlook →', 2 * W + 720, 1050, 340, 60, { fontFamily: 'Playfair Display', fill: '#1a1a1a', align: 'left' }),
  ]),
];

// =====================================================================
// PROMOSI PRODUK — product marketing: callouts, chat testimonials, spec sheet, bundle, 3-2-1 reveal
// =====================================================================
const P = 'Promosi produk';
const produk: Template[] = [
  T(P, 'Fitur dengan penunjuk', 2, '#eef4ff', [
    dot(W, 680, 470, '#dbe6ff'),
    txt('Serum Glow', 60, 60, 2000, 120, { fontFamily: 'DM Serif Display', fill: '#0b1f4d' }),
    ...([[W - 250, 470, 120, 330, 'Niacinamide 10%'], [W - 300, 900, 120, 1000, 'Tekstur ringan'], [W + 250, 470, 1600, 330, 'Bebas alkohol'], [W + 300, 900, 1600, 1000, 'Sudah BPOM']] as const)
      .flatMap(([px, py, lx, ly, s]) => [
        line(px, py, lx < W ? lx + 440 : lx, ly + 30, '#2f6bff', 4),
        box(lx, ly - 20, 440, 100, '#ffffff', { cornerRadius: 50 }),
        txt(s, lx, ly + 5, 440, 42, { fill: '#0b1f4d', fontStyle: 'bold' }),
      ]),
    slot(W - 360, 320, 720, 720, 'product', 'Foto produk di tengah, background polos'),
    ...([[W - 250, 470], [W - 300, 900], [W + 250, 470], [W + 300, 900]] as const).map(([x, y]) => dot(x, y, 16, '#2f6bff')),
  ]),
  T(P, 'Testimoni chat', 3, '#e5ddd5', [
    box(0, 0, 3 * W, 140, '#075e54'),
    txt('Testimoni pembeli 💬', 80, 40, 1500, 56, { fill: '#ffffff', fontStyle: 'bold', align: 'left' }),
    ...([['Kak, serumnya bagus banget! Bekas jerawat aku memudar 😍', 0, 260], ['Udah repeat order ke-3, nggak bikin breakout 🙏', 0, 680], ['Pengiriman cepat, packing aman!', W, 260], ['Kulitku jadi lebih cerah dalam 2 minggu ✨', W, 680]] as const)
      .flatMap(([s, x, y]) => [
        dot(x + 120, y + 70, 60, '#b0bec5'), slot(x + 70, y + 20, 100, 100, 'portrait', 'Avatar'),
        ...bubble(x + 210, y, 790, 260, '#ffffff', s, '#222222', false, 40),
        stars(5, x + 210, y + 290, 400, 40, '#f4b400', 'left'),
      ]),
    ...bubble(W + 210, 1080, 790, 150, '#dcf8c6', 'Terima kasih kak! 🙏', '#222222', true, 44),
    slot(2 * W + 80, 200, 920, 700, 'product', 'Foto produk + paket siap kirim'),
    txt('4.9 / 5', 2 * W + 80, 960, 920, 150, { fontFamily: 'Bebas Neue', fill: '#075e54' }),
    txt('dari 2.300+ ulasan', 2 * W + 80, 1140, 920, 46, { fill: '#075e54' }),
  ]),
  T(P, 'Lembar spesifikasi', 2, '#0b1f4d', [
    slot(60, 60, 960, 960, 'product', 'Foto produk dari depan'),
    txt('Model YR-01', 60, 1070, 960, 90, { fontFamily: 'DM Serif Display', fill: '#ffffff', align: 'left' }),
    txt('SPESIFIKASI', W + 80, 90, 920, 60, { fontFamily: 'Space Mono', fill: '#7aa2ff', align: 'left', letterSpacing: 8 }),
    ...rows(W + 80, 220, 920, [['Berat', '220 g'], ['Ukuran', '15 × 7 cm'], ['Baterai', '5.000 mAh'], ['Pengisian', 'USB-C 20 W'], ['Warna', '3 pilihan'], ['Garansi', '1 tahun']], '#ffffff', '#24386b', 44, 150, 'Space Mono'),
    box(W + 80, 1150, 920, 110, '#2f6bff', { cornerRadius: 55 }),
    txt('Cek harga di link bio', W + 80, 1180, 920, 46, { fill: '#ffffff', fontStyle: 'bold' }),
  ]),
  T(P, 'Bundle hemat', 3, '#fff0f3', [
    box(0, 980, 3 * W, 200, '#ff4d6d'),
    txt('BUNDLE HEMAT 30%  ·  BUNDLE HEMAT 30%  ·  BUNDLE HEMAT 30%', 0, 1030, 3 * W, 90, { fontFamily: 'Bebas Neue', fill: '#ffffff', letterSpacing: 6 }),
    ...range(3).flatMap(k => [
      box(k * W + 140, 180, 800, 740, '#ffffff', { cornerRadius: 40 }),
      slot(k * W + 190, 230, 700, 560, 'product', ['Produk 1: cleanser', 'Produk 2: serum', 'Produk 3: moisturizer'][k]),
      txt(['Cleanser', 'Serum', 'Moisturizer'][k], k * W + 140, 820, 800, 56, { fontFamily: 'DM Serif Display', fill: '#590d22' }),
    ]),
    ...range(2).flatMap(k => [dot((k + 1) * W, 550, 80, '#ff4d6d'), txt('+', (k + 1) * W - 80, 480, 160, 120, { fontFamily: 'Bebas Neue', fill: '#ffffff' })]),
    txt('Rp 399.000 → Rp 279.000', 2 * W + 80, 1220, 920, 56, { fill: '#590d22', fontStyle: 'bold' }),
  ]),
  T(P, 'Hitung mundur peluncuran', 4, '#000000', [
    ...['3', '2', '1'].flatMap((n, k) => [
      ring(k * W + 540, 640, 400, '#2f6bff', 18 - k * 4),
      txt(n, k * W + 40, 240, 1000, 700, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
      txt(['siap?', 'sebentar lagi…', 'geser!'][k], k * W + 40, 1150, 1000, 50, { fill: '#7aa2ff' }),
    ]),
    slot(3 * W + 80, 80, 920, 920, 'product', 'Foto produk baru (reveal)'),
    txt('INTRODUCING', 3 * W + 80, 1050, 920, 44, { fill: '#7aa2ff', letterSpacing: 10, fontStyle: 'bold' }),
    txt('Nama Produk', 3 * W + 80, 1120, 920, 110, { fontFamily: 'DM Serif Display', fill: '#ffffff' }),
  ]),
];

// =====================================================================
// ACTION FIGURE — collector & comic: panels, trading card, blister pack, spotlight diorama, checklist
// =====================================================================
const A = 'Action figure';
const halftone = (x: number, y: number, cols: number, rowsN: number, step: number, fill: string): Spec[] =>
  range(cols * rowsN).map(k => dot(x + (k % cols) * step, y + Math.floor(k / cols) * step, step * (0.12 + 0.3 * ((k % cols) / cols)), fill));
const figure: Template[] = [
  T(A, 'Panel komik', 3, '#fff3b0', [
    ...halftone(1700, 60, 9, 5, 46, '#f4a261'),
    slot(40, 40, 1000, 640, 'figure', 'Pose aksi #1'), frame(40, 40, 1000, 640, '#111111', 16),
    slot(40, 720, 480, 590, 'figure', 'Close-up wajah'), frame(40, 720, 480, 590, '#111111', 16),
    slot(560, 720, 1040, 590, 'figure', 'Pose melompat (melewati batas slide)'), frame(560, 720, 1040, 590, '#111111', 16),
    slot(1120, 40, 540, 640, 'figure', 'Pose menyerang'), frame(1120, 40, 540, 640, '#111111', 16),
    slot(1640, 720, 1480, 590, 'figure', 'Pose kemenangan (panorama)'), frame(1640, 720, 1480, 590, '#111111', 16),
    slot(2200, 40, 920, 640, 'figure', 'Musuh / figure kedua'), frame(2200, 40, 920, 640, '#111111', 16),
    ...burst(1080, 700, 260, '#ffd60a', 'POW!', '#d62828'),
    ...bubble(110, 80, 520, 150, '#ffffff', 'Saatnya beraksi!', '#111111', false, 44),
    ...burst(2160, 260, 200, '#e63946', 'BOOM', '#ffffff'),
  ]),
  T(A, 'Kartu karakter', 2, '#1d1d3f', [
    box(120, 80, 840, 1190, '#f2aa4c', { cornerRadius: 40 }),
    box(160, 120, 760, 1110, '#101820', { cornerRadius: 28 }),
    ...range(6).map(k => rbox(540, 300 + k * 60, 700, 18, -30, ['#ff006e', '#8338ec', '#3a86ff', '#06d6a0', '#ffbe0b', '#fb5607'][k], { opacity: 0.3 })),
    slot(200, 220, 680, 680, 'figure', 'Foto figure, background gelap'),
    txt('RANGER MERAH', 160, 140, 760, 60, { fontFamily: 'Bebas Neue', fill: '#f2aa4c' }),
    txt('★★★★★  LEGENDARY', 160, 940, 760, 44, { fill: '#f2aa4c', fontStyle: 'bold' }),
    txt('Skala 1/12 · #027', 160, 1030, 760, 40, { fontFamily: 'Space Mono', fill: '#ffffff' }),
    txt('STATS', W + 80, 100, 920, 120, { fontFamily: 'Bebas Neue', fill: '#f2aa4c', align: 'left' }),
    ...([['ARTIKULASI', 9], ['DETAIL CAT', 8], ['AKSESORIS', 6], ['POSE-ABILITY', 10], ['HARGA', 7]] as const).flatMap(([a, v], k) => [
      txt(a, W + 80, 300 + k * 180, 600, 42, { fontFamily: 'Space Mono', fill: '#ffffff', align: 'left', fontStyle: 'bold' }),
      ...range(10).map(j => box(W + 80 + j * 92, 360 + k * 180, 80, 44, j < v ? '#f2aa4c' : '#2c2c54', { cornerRadius: 6 })),
    ]),
  ]),
  T(A, 'Kemasan blister', 2, '#e63946', [
    box(80, 60, 920, 1230, '#1d3557', { cornerRadius: 30 }), dot(540, 120, 34, '#e63946'),
    txt('HERO SERIES', 80, 190, 920, 110, { fontFamily: 'Bebas Neue', fill: '#ffd166', letterSpacing: 8 }),
    slot(240, 370, 600, 740, 'figure', 'Foto figure masih di dalam kemasan'),
    box(200, 330, 680, 820, '#ffffff', { cornerRadius: 120, opacity: 0.25 }),
    txt('AGES 15+ · 1/12', 80, 1180, 920, 40, { fontFamily: 'Space Mono', fill: '#ffffff' }),
    txt('Unboxing!', W + 80, 100, 920, 130, { fontFamily: 'Bebas Neue', fill: '#ffffff', align: 'left' }),
    slot(W + 80, 300, 920, 700, 'figure', 'Foto figure sudah keluar dari kemasan'),
    ...barcode(W + 80, 1080, 480, 150, '#ffffff'),
    txt('Isi: figure, 3 tangan,\npedang, stand', W + 600, 1080, 420, 36, { fill: '#ffffff', align: 'left' }),
  ]),
  T(A, 'Diorama lampu sorot', 3, '#05070a', [
    slot(0, 300, 3 * W, 1050, 'figure', 'Panorama diorama dengan beberapa figure'),
    ...[540, 1620, 2700].map((cx, k) => rbox(cx, 700, 520, 900, [-12, 0, 12][k], '#fff6d5', { opacity: 0.16 })),
    box(0, 0, 3 * W, 300, '#05070a'),
    ...[540, 1620, 2700].map(cx => dot(cx, 260, 60, '#fff6d5')),
    txt('THE LAST STAND', 80, 90, 2900, 130, { fontFamily: 'Bebas Neue', fill: '#ffffff', letterSpacing: 12, align: 'left' }),
    txt('diorama 1/12 · 3 bulan pengerjaan', 2 * W + 80, 1260, 920, 40, { fontFamily: 'Space Mono', fill: '#bbbbbb', align: 'right' }),
  ]),
  T(A, 'Checklist koleksi', 2, '#2b2d42', [
    txt('KOLEKSI\nSERI 1', 60, 80, 960, 160, { fontFamily: 'Bebas Neue', fill: '#edf2f4', align: 'left' }),
    txt('6/9 terkumpul', 60, 480, 960, 60, { fill: '#ef233c', fontStyle: 'bold', align: 'left' }),
    box(60, 580, 960, 40, '#3d405b', { cornerRadius: 20 }), box(60, 580, 640, 40, '#ef233c', { cornerRadius: 20 }),
    slot(60, 700, 960, 560, 'figure', 'Foto semua koleksi berjajar'),
    ...range(9).flatMap(k => {
      const x = W + 60 + (k % 3) * 330, y = 80 + Math.floor(k / 3) * 410, has = k < 6;
      return [
        box(x, y, 300, 380, has ? '#edf2f4' : '#3d405b', { cornerRadius: 20 }),
        has ? slot(x + 20, y + 20, 260, 280, 'figure', `Figure #${k + 1}`) : txt('?', x, y + 80, 300, 160, { fontFamily: 'Bebas Neue', fill: '#8d99ae' }),
        txt(`#0${k + 1}`, x, y + 315, 300, 44, { fontFamily: 'Bebas Neue', fill: has ? '#2b2d42' : '#8d99ae' }),
        ...(has ? [dot(x + 270, y + 30, 34, '#ef233c'), txt('✓', x + 236, y, 68, 48, { fill: '#ffffff', fontStyle: 'bold' })] : []),
      ];
    }),
  ]),
];

// =====================================================================
// MASA KECIL — childhood: school notebook, report card, CRT TV, crayon doodles, sticker album
// =====================================================================
const C = 'Masa kecil';
const kecil: Template[] = [
  T(C, 'Buku tulis SD', 3, '#fffef5', [
    ...range(15).map(k => box(0, 160 + k * 80, 3 * W, 3, '#a9d6e5')), box(150, 0, 5, H, '#f28482'),
    txt('Kenangan masa kecilku', 200, 60, 1600, 90, { fontFamily: 'Caveat', fill: '#1d3557', align: 'left' }),
    ...([[560, 680, -5, 'Foto bayi / balita'], [1660, 560, 4, 'Foto hari pertama sekolah'], [2620, 740, -3, 'Foto main bareng teman kecil']] as const).flatMap(([cx, cy, d, h], k) => [
      rbox(cx, cy, 680, 760, d, '#ffffff'), rslot(cx, cy - 20, 620, 640, d, 'kid', h),
      tape(cx - 250, cy - 380, -30), tape(cx + 250, cy - 380, 30),
      rtxt(['umur 2 tahun', 'kelas 1 SD', 'liburan 2005'][k], cx, cy + 330, 600, 56, d, { fontFamily: 'Caveat', fill: '#1d3557' }),
    ]),
  ]),
  T(C, 'Rapor SD', 2, '#e9edc9', [
    box(60, 60, 2 * W - 120, H - 120, '#ffffff'), frame(80, 80, 2 * W - 160, H - 160, '#606c38', 6),
    txt('LAPORAN HASIL BELAJAR', 80, 120, 2 * W - 160, 64, { fontFamily: 'Space Mono', fill: '#283618', fontStyle: 'bold' }),
    slot(160, 260, 600, 760, 'kid', 'Foto pas pakai seragam SD'),
    txt('Nama: ........\nKelas: 3 B\nTahun: 2004', 160, 1060, 700, 44, { fontFamily: 'Space Mono', fill: '#283618', align: 'left' }),
    ...rows(960, 280, 1060, [['Main petak umpet', 'A'], ['Jajan di kantin', 'A+'], ['Bangun pagi', 'C'], ['Mengerjakan PR', 'B-'], ['Menonton kartun', 'A+'], ['Tidur siang', 'D']], '#283618', '#dde5b6', 48, 130, 'Caveat'),
    ...stamp(1880, 1080, 120, '#bc4749', 'SD NEGERI', 'LULUS'),
  ]),
  T(C, 'TV jadul', 2, '#ffcb77', [
    line(420, 240, 300, 80, '#5c3a1e', 10), line(540, 240, 660, 60, '#5c3a1e', 10),
    rbox(330, 1060, 60, 160, 0, '#5c3a1e'), rbox(750, 1060, 60, 160, 0, '#5c3a1e'),
    box(100, 240, 880, 760, '#8d5524', { cornerRadius: 60 }), box(150, 290, 620, 520, '#222222', { cornerRadius: 50 }),
    slot(180, 320, 560, 460, 'kid', 'Foto masa kecil (layar TV)'),
    dot(860, 380, 44, '#c68b59'), dot(860, 500, 44, '#c68b59'), ...range(6).map(k => box(820, 600 + k * 30, 80, 12, '#5c3a1e')),
    txt('Acara TV\nfavorit dulu', W + 80, 120, 920, 110, { fontFamily: 'Pacifico', fill: '#5c3a1e', align: 'left' }),
    ...['Kartun Minggu pagi', 'Sinetron jam 7', 'Kuis keluarga', 'Film kartun robot'].map((s, k) =>
      txt(`📺 ${s}`, W + 80, 470 + k * 140, 920, 52, { fill: '#5c3a1e', align: 'left' })),
    txt('Kamu tim yang mana?', W + 80, 1100, 920, 56, { fontFamily: 'Pacifico', fill: '#e76f51', align: 'left' }),
  ]),
  T(C, 'Coretan krayon', 3, '#ffffff', [
    dot(220, 220, 120, '#ffd60a'), ...range(8).map(k => rbox(220 + Math.cos(k * 0.785) * 190, 220 + Math.sin(k * 0.785) * 190, 90, 18, k * 45, '#ffd60a', { cornerRadius: 9 })),
    ...range(3).map(k => rbox(1600 + k * 30, 180 + k * 20, 600, 120, -8, '#a0c4ff', { cornerRadius: 60, opacity: 0.6 })),
    box(0, 1200, 3 * W, 150, '#80ed99'),
    ...range(14).map(k => rbox(120 + k * 230, 1190, 20, 90, k % 2 ? 12 : -12, '#38b000', { cornerRadius: 10 })),
    rslot(700, 700, 640, 640, -6, 'kid', 'Foto lucu waktu kecil'),
    ...range(4).map(k => rbox(700, 700, 700 - k * 4, 700 - k * 4, -6 + k, CLEAR, { stroke: ['#ff595e', '#ffca3a', '#8ac926', '#1982c4'][k], strokeWidth: 10 })),
    rslot(2300, 640, 640, 640, 5, 'kid', 'Foto bareng keluarga'), rbox(2300, 640, 700, 700, 5, CLEAR, { stroke: '#6a4c93', strokeWidth: 14 }),
    txt('waktu aku\nmasih kecil', 1150, 380, 900, 110, { fontFamily: 'Pacifico', fill: '#ff595e' }),
    txt('❤️', 1500, 860, 200, 140),
  ]),
  T(C, 'Album stiker', 2, '#4cc9f0', [
    box(40, 40, 2 * W - 80, H - 80, '#ffffff', { cornerRadius: 30 }),
    txt('Album Stiker 2003', 80, 80, 1900, 100, { fontFamily: 'Pacifico', fill: '#f72585' }),
    ...range(6).flatMap(k => {
      const x = 120 + (k % 3) * 660, y = 260 + Math.floor(k / 3) * 520;
      return [box(x, y, 560, 460, '#f1faee', { cornerRadius: 20, stroke: '#a8dadc', strokeWidth: 4 }), slot(x + 30, y + 30, 500, 400, 'kid', `Kenangan #${k + 1}`)];
    }),
    ...([['⭐', 640, 250, '#ffd60a'], ['🌈', 1340, 760, '#ffffff'], ['🦖', 1980, 260, '#80ed99'], ['🍭', 500, 1220, '#ffc8dd'], ['🚲', 1200, 1220, '#ffffff']] as const)
      .flatMap(([e, cx, cy, c]) => [dot(cx, cy, 90, c, { stroke: '#ffffff', strokeWidth: 10 }), txt(e, cx - 90, cy - 60, 180, 100)]),
  ]),
];

// =====================================================================
// ULANG TAHUN — party paper: invitation, balloon letters, candles, tear-off calendar, sticky-note wishes
// =====================================================================
const U = 'Ulang tahun';
const ultah: Template[] = [
  T(U, 'Kartu undangan', 2, '#3d0c4f', [
    box(90, 90, 900, 1170, '#fff4e6', { cornerRadius: 20 }), frame(130, 130, 820, 1090, '#d4a017', 6, 10), frame(150, 150, 780, 1050, '#d4a017', 2, 8),
    txt('You are invited', 130, 220, 820, 80, { fontFamily: 'Pacifico', fill: '#3d0c4f' }),
    txt('PESTA ULANG TAHUN\nKE-25', 130, 420, 820, 70, { fontFamily: 'Playfair Display', fill: '#3d0c4f' }),
    ...rows(220, 700, 640, [['Tanggal', 'Sabtu, 20 Des'], ['Jam', '19.00 WIB'], ['Tempat', 'Rumah kami'], ['Dress code', 'Pink & ungu']], '#3d0c4f', '#ead7c3', 40, 100),
    txt('RSVP ke nomor ini ya!', 130, 1120, 820, 36, { fill: '#d4a017', fontStyle: 'bold' }),
    slot(W + 80, 80, 920, 1000, 'portrait', 'Foto yang berulang tahun'),
    txt('Datang ya! 💜', W + 80, 1140, 920, 80, { fontFamily: 'Pacifico', fill: '#ffffff' }),
  ]),
  T(U, 'Balon huruf', 3, '#ffe5ec', [
    ...['H', 'B', 'D'].flatMap((l, k) => {
      const cx = k * W + 540, cy = [360, 300, 420][k], c = ['#ff4d6d', '#4cc9f0', '#ffd60a'][k];
      return [
        line(cx, cy + 300, cx + [-60, 40, -20][k], 1300, '#8d99ae', 4),
        box(cx - 230, cy - 290, 460, 580, c, { cornerRadius: 230 }), rbox(cx, cy + 300, 50, 50, 45, c),
        dot(cx - 110, cy - 160, 40, '#ffffff', { opacity: 0.5 }),
        txt(l, cx - 230, cy - 200, 460, 380, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
      ];
    }),
    slot(W + 180, 820, 720, 470, 'cake', 'Foto tiup lilin'),
    txt('Selamat ulang tahun!', 2 * W + 80, 900, 920, 60, { fontFamily: 'Pacifico', fill: '#3d0c4f' }),
  ]),
  T(U, 'Lilin di kue', 2, '#2b2d42', [
    slot(0, 500, 2 * W, 850, 'cake', 'Panorama kue ulang tahun dari samping'),
    ...range(10).flatMap(k => {
      const x = 260 + k * 170;
      return [box(x, 280, 34, 240, ['#ff4d6d', '#ffd60a', '#4cc9f0', '#80ed99'][k % 4], { cornerRadius: 10 }),
        box(x, 330 + (k % 2) * 30, 34, 14, '#ffffff', { opacity: 0.6 }),
        box(x + 2, 170, 30, 90, '#ffb703', { cornerRadius: 15 }), box(x + 9, 205, 16, 45, '#fff3b0', { cornerRadius: 8 })];
    }),
    txt('25 lilin, 1 permohonan', 60, 60, 2000, 90, { fontFamily: 'Pacifico', fill: '#ffffff' }),
  ]),
  T(U, 'Kalender sobek', 4, '#ffc2d1', [
    ...['H-3', 'H-2', 'H-1', 'HARI INI'].flatMap((d, k) => {
      const x = k * W + 140;
      return [
        box(x, 140, 800, 1060, '#ffffff', { cornerRadius: 30 }), box(x, 140, 800, 220, '#ff4d6d', { cornerRadius: 30 }), box(x, 300, 800, 60, '#ff4d6d'),
        ...range(6).map(j => dot(x + 120 + j * 112, 140, 22, '#3d0c4f')),
        txt('DESEMBER', x, 200, 800, 80, { fontFamily: 'Bebas Neue', fill: '#ffffff', letterSpacing: 10 }),
        txt(String(17 + k), x, 380, 800, k === 3 ? 260 : 420, { fontFamily: 'Bebas Neue', fill: '#3d0c4f' }),
        txt(d, x, k === 3 ? 680 : 860, 800, 90, { fontFamily: 'Bebas Neue', fill: '#ff4d6d' }),
        ...(k === 3 ? [slot(x + 100, 800, 600, 360, 'cake', 'Foto di hari ulang tahun')] : [txt(['siapin kado 🎁', 'dekor balon 🎈', 'pesan kue 🎂'][k], x, 1020, 800, 50, { fill: '#3d0c4f' })]),
      ];
    }),
  ]),
  T(U, 'Ucapan sticky note', 3, '#cdb4db', [
    slot(0, 0, W, H, 'friends', 'Foto bareng teman saat pesta'),
    txt('pesan dari\nkalian 💌', 60, 1020, 960, 110, { fontFamily: 'Pacifico', fill: '#ffffff', align: 'left' }),
    ...sticky(W + 300, 340, -6, '#fff3b0', 'Semoga makin sukses\n& bahagia! — Rina'),
    ...sticky(W + 780, 760, 5, '#ffc8dd', 'Traktirannya ditunggu\nya 😆 — Dimas'),
    ...sticky(W + 330, 1060, 3, '#bde0fe', 'Sehat selalu, bestie!\n— Sari'),
    ...sticky(2 * W + 420, 360, 4, '#caffbf', 'Panjang umur dan\nmakin cakep — Budi'),
    slot(2 * W + 160, 700, 760, 560, 'cake', 'Foto kado / kue'),
  ]),
];

// =====================================================================
// ANNIVERSARY — romance keepsakes: envelope letter, calendar, day counter, vinyl song, where we met
// =====================================================================
const N = 'Anniversary';
const anniv: Template[] = [
  T(N, 'Surat cinta', 3, '#f9d5dd', [
    box(120, 380, 840, 600, '#ffffff', { cornerRadius: 10 }),
    rbox(540, 470, 600, 600, 45, '#f1c0cb'), box(120, 680, 840, 300, '#ffffff'),
    dot(540, 700, 80, '#c9184a'), txt('❤', 460, 645, 160, 90, { fill: '#ffffff' }),
    txt('untuk kamu', 120, 1060, 840, 72, { fontFamily: 'Caveat', fill: '#5a1a2b' }),
    box(W + 100, 80, 2 * W - 200, 1190, '#fffaf5'),
    ...range(13).map(k => box(W + 160, 260 + k * 76, 2 * W - 320, 2, '#f1c0cb')),
    txt('Sayang,', W + 180, 140, 1600, 80, { fontFamily: 'Caveat', fill: '#5a1a2b', align: 'left' }),
    txt('Lima tahun lalu kita cuma dua orang asing\nyang kebetulan duduk di kafe yang sama.\nSekarang kamu rumah tempatku pulang.\nTerima kasih sudah sabar, sudah lucu,\ndan sudah memilih aku setiap hari.', W + 180, 300, 1100, 54, { fontFamily: 'Caveat', fill: '#5a1a2b', align: 'left' }),
    rslot(2 * W + 560, 960, 560, 420, 6, 'couple', 'Foto berdua favorit'), tape(2 * W + 560, 750, -8),
    txt('— aku', W + 180, 1140, 600, 64, { fontFamily: 'Caveat', fill: '#c9184a', align: 'left' }),
  ]),
  T(N, 'Kalender tanggal jadian', 2, '#fbeff2', [
    txt('Februari 2021', 80, 80, 920, 90, { fontFamily: 'Playfair Display', fill: '#5a1a2b', align: 'left' }),
    ...['S', 'S', 'R', 'K', 'J', 'S', 'M'].map((d, k) => txt(d, 80 + k * 132, 240, 132, 40, { fill: '#c9184a', fontStyle: 'bold' })),
    ...range(28).flatMap(k => {
      const x = 80 + (k % 7) * 132, y = 330 + Math.floor(k / 7) * 150;
      return [txt(String(k + 1), x, y, 132, 52, { fill: '#5a1a2b', fontFamily: 'Space Mono' }), ...(k === 13 ? [ring(x + 66, y + 32, 70, '#c9184a', 8)] : [])];
    }),
    txt('14 Februari — hari kita dimulai', 80, 1000, 920, 48, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#c9184a', align: 'left' }),
    slot(W + 80, 80, 920, 1190, 'couple', 'Foto berdua di hari jadian'),
  ]),
  T(N, 'Hitungan hari bersama', 3, '#5a1a2b', [
    txt('1.826', 60, 300, 2 * W - 120, 640, { fontFamily: 'Bebas Neue', fill: '#ffccd5' }),
    txt('hari bersamamu', 60, 960, 2 * W - 120, 90, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#ffffff' }),
    ...([['5', 'tahun'], ['60', 'bulan'], ['∞', 'kenangan']] as const).flatMap(([a, b], k) => [
      txt(a, 160 + k * 640, 1100, 480, 90, { fontFamily: 'Bebas Neue', fill: '#ff8fa3' }), txt(b, 160 + k * 640, 1210, 480, 36, { fill: '#ffffff' }),
    ]),
    slot(2 * W + 80, 80, 920, 1190, 'couple', 'Foto berdua terbaru'),
  ]),
  T(N, 'Lagu kita', 2, '#1b1b1e', [
    dot(W, H / 2, 600, '#111111'), ...range(6).map(k => ring(W, H / 2, 560 - k * 60, '#2a2a2e', 3)),
    dot(W, H / 2, 230, '#c9184a'), slot(W - 160, H / 2 - 160, 320, 320, 'couple', 'Foto berdua (label piringan)'), dot(W, H / 2, 16, '#1b1b1e'),
    txt('lagu kita', 60, 80, 700, 80, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#ffffff', align: 'left' }),
    txt('Judul Lagu', W + 400, 1040, 640, 64, { fontFamily: 'Playfair Display', fill: '#ffffff', align: 'right' }),
    txt('Nama Penyanyi', W + 400, 1120, 640, 40, { fill: '#aaaaaa', align: 'right' }),
    box(W + 400, 1200, 640, 8, '#444444', { cornerRadius: 4 }), box(W + 400, 1200, 380, 8, '#ff8fa3', { cornerRadius: 4 }), dot(W + 780, 1204, 16, '#ffffff'),
    txt('◀◀   ❚❚   ▶▶', 60, 1160, 700, 56, { fill: '#ffffff', align: 'left' }),
  ]),
  T(N, 'Tempat pertama bertemu', 3, '#fdf0d5', [
    ...range(9).flatMap(k => [box(k * 360, 0, 3, H, '#eadcc0'), box(0, k * 160, 3 * W, 3, '#eadcc0')]),
    box(0, 820, 3 * W, 60, '#a8dadc'), box(1400, 0, 50, H, '#f4e3c1'), box(0, 380, 3 * W, 40, '#f4e3c1'),
    txt('di sinilah\nsemuanya dimulai', 80, 80, 900, 90, { fontFamily: 'Playfair Display', fill: '#5a1a2b', align: 'left' }),
    ...dashed(300, 1100, 1600, 600, '#c9184a', 6),
    rbox(1600, 560, 80, 80, 45, '#c9184a'), dot(1600, 490, 80, '#c9184a'), dot(1600, 490, 30, '#ffffff'),
    rslot(560, 640, 640, 480, -4, 'cafe', 'Foto tempat pertama ketemu'),
    rslot(2500, 640, 820, 900, 3, 'couple', 'Foto berdua di tempat yang sama, sekarang'),
    txt('Kafe Senja, 2019', 1300, 1180, 800, 56, { fontFamily: 'Caveat', fill: '#5a1a2b' }),
  ]),
];

// =====================================================================
// BARENG TEMAN — friendship: group chat, photobooth strips, squad awards, activity bingo, member cards
// =====================================================================
const F = 'Bareng teman';
const teman: Template[] = [
  T(F, 'Grup chat geng', 2, '#ece5dd', [
    box(0, 0, 2 * W, 170, '#128c7e'),
    dot(110, 85, 55, '#ffffff'), slot(60, 35, 100, 100, 'friends', 'Foto grup kecil'),
    txt('GENG RUSUH 🔥 (6)', 200, 50, 1600, 56, { fill: '#ffffff', fontStyle: 'bold', align: 'left' }),
    ...([['Dimas', 'Weekend ini jadi ke pantai?', false], ['Rina', 'JADIII 🏖️', true], ['Sari', 'Aku bawa kamera ya', false], ['Budi', 'Jemput aku dong 🥲', false]] as const)
      .flatMap(([who, s, me], k) => [
        txt(who, me ? 560 : 60, 220 + k * 270, 460, 32, { fill: ['#e76f51', '#2a9d8f', '#8338ec', '#fb5607'][k], fontStyle: 'bold', align: me ? 'right' : 'left' }),
        ...bubble(me ? 360 : 60, 270 + k * 270, 660, 150, me ? '#dcf8c6' : '#ffffff', s, '#222222', me, 42),
      ]),
    ...bubble(W + 60, 220, 760, 760, '#ffffff', '', '#222222', false),
    slot(W + 100, 260, 680, 640, 'beach', 'Foto hasil liburan yang dikirim ke grup'),
    txt('Sari mengirim foto 📷', W + 100, 920, 680, 36, { fill: '#777777', align: 'left' }),
    ...bubble(W + 260, 1060, 760, 150, '#dcf8c6', 'KITA KEREN BANGET 😭🔥', '#222222', true, 42),
  ]),
  T(F, 'Strip photobox', 2, '#ffafcc', [
    ...range(2).flatMap(s => {
      const cx = s * W + 540, d = s ? 4 : -4, a = (d * Math.PI) / 180;
      return [rbox(cx, H / 2, 500, 1290, d, '#111111'),
        ...range(4).map(k => rslot(cx - Math.sin(a) * (k * 300 - 450), H / 2 + Math.cos(a) * (k * 300 - 450), 420, 270, d, 'friends', `Pose ${s * 4 + k + 1}`))];
    }),
    txt('photobox\nnight ✨', 30, 1100, 260, 50, { fontFamily: 'Caveat', fill: '#3a0ca3', align: 'left' }),
  ]),
  T(F, 'Penghargaan geng', 4, '#ffd166', [
    txt('THE SQUAD\nAWARDS', 80, 300, 920, 190, { fontFamily: 'Bebas Neue', fill: '#073b4c', align: 'left' }),
    txt('🏆', 700, 900, 300, 260),
    ...['Si Paling Telat', 'Si Tukang Foto', 'Si Paling Lapar'].flatMap((a, k) => {
      const x = (k + 1) * W;
      return [
        rbox(x + 400, 960, 120, 300, 20, '#ef476f'), rbox(x + 680, 960, 120, 300, -20, '#ef476f'),
        dot(x + 540, 520, 380, '#ffffff'), ring(x + 540, 520, 380, '#ef476f', 20),
        slot(x + 290, 270, 500, 500, 'portrait', `Foto ${a.toLowerCase()}`),
        box(x + 160, 880, 760, 140, '#073b4c', { cornerRadius: 20 }),
        txt(a.toUpperCase(), x + 160, 912, 760, 76, { fontFamily: 'Bebas Neue', fill: '#ffd166' }),
      ];
    }),
  ]),
  T(F, 'Bingo kegiatan geng', 2, '#06d6a0', [
    txt('BINGO\nGENG KITA', 60, 80, 960, 170, { fontFamily: 'Bebas Neue', fill: '#073b4c', align: 'left' }),
    txt('Yang udah kita lakuin tahun ini ✓', 60, 520, 960, 48, { fill: '#073b4c', align: 'left' }),
    slot(60, 640, 960, 640, 'friends', 'Foto geng paling chaos'),
    ...['Nonton konser', 'Begadang', 'Road trip', 'Karaoke', 'Camping', 'Nyasar', 'Kulineran', 'Foto aib', 'Ultah kejutan'].flatMap((s, k) => {
      const x = W + 60 + (k % 3) * 320, y = 140 + Math.floor(k / 3) * 380;
      return [box(x, y, 300, 350, '#ffffff', { cornerRadius: 16 }),
        ...(k % 2 === 0 ? [dot(x + 150, y + 175, 140, '#ef476f', { opacity: 0.2 }), txt('✓', x + 190, y + 10, 110, 90, { fill: '#ef476f', fontStyle: 'bold' })] : []),
        txt(s, x + 10, y + 145, 280, 44, { fontStyle: 'bold', fill: '#073b4c' })];
    }),
  ]),
  T(F, 'Kartu anggota geng', 4, '#14213d', [
    txt('MEMBER\nCARD', 80, 340, 920, 220, { fontFamily: 'Bebas Neue', fill: '#fca311', align: 'left' }),
    txt('edisi geng kos 2026', 80, 860, 920, 44, { fontFamily: 'Space Mono', fill: '#e5e5e5', align: 'left' }),
    ...['Dimas', 'Rina', 'Sari'].flatMap((nm, k) => {
      const x = (k + 1) * W + 90;
      return [
        box(x, 240, 900, 860, '#e5e5e5', { cornerRadius: 40 }), box(x, 240, 900, 160, '#fca311', { cornerRadius: 40 }), box(x, 340, 900, 60, '#fca311'),
        txt(`GENG KOS · NO. 00${k + 1}`, x + 40, 280, 820, 50, { fontFamily: 'Space Mono', fill: '#14213d', fontStyle: 'bold', align: 'left' }),
        slot(x + 50, 450, 340, 420, 'portrait', `Foto ${nm}`),
        ...rows(x + 430, 470, 420, [['Nama', nm], ['Peran', ['Sopir', 'Bendahara', 'Fotografer'][k]], ['Hobi', ['Ngebut', 'Nagih', 'Jepret'][k]]], '#14213d', '#c9c9c9', 34, 110),
        ...barcode(x + 430, 870, 420, 110, '#14213d'),
      ];
    }),
  ]),
];

// =====================================================================
// REVIEW FILM — cinephile: credits poster, clapperboard, monthly diary, seat map, tier list
// =====================================================================
const R = 'Review film';
const film: Template[] = [
  T(R, 'Poster dengan kredit', 2, '#0d0d0d', [
    slot(0, 0, W, 1000, 'movie', 'Poster / still film'),
    txt('JUDUL FILM', 40, 1010, 1000, 150, { fontFamily: 'Bebas Neue', fill: '#ffffff', letterSpacing: 10 }),
    txt('DISUTRADARAI OLEH NAMA · PEMERAN NAMA NAMA NAMA · MUSIK NAMA · SINEMATOGRAFI NAMA · PRODUKSI STUDIO', 60, 1190, 960, 22, { fontFamily: 'Bebas Neue', fill: '#999999', letterSpacing: 2 }),
    txt('8.5', W + 80, 120, 920, 360, { fontFamily: 'Bebas Neue', fill: '#f5c518', align: 'left' }),
    stars(4, W + 80, 520, 920, 90, '#f5c518', 'left'),
    txt('“Visualnya juara, ceritanya bikin\nmikir berhari-hari.”', W + 80, 720, 920, 54, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#ffffff', align: 'left' }),
    txt('Tonton kalau suka: film misteri, plot twist', W + 80, 1100, 920, 38, { fill: '#999999', align: 'left' }),
  ]),
  T(R, 'Clapperboard', 2, '#f5f5f5', [
    box(80, 200, 920, 130, '#ffffff', { stroke: '#111111', strokeWidth: 10 }),
    ...range(6).map(k => rbox(160 + k * 150, 265, 70, 150, 30, '#111111')),
    box(80, 360, 920, 860, '#111111'),
    ...rows(130, 420, 820, [['FILM', 'Judul Film'], ['SUTRADARA', 'Nama'], ['TAHUN', '2026'], ['GENRE', 'Thriller'], ['DURASI', '2j 18m'], ['NONTON DI', 'Bioskop']], '#ffffff', '#444444', 40, 128, 'Space Mono'),
    slot(W + 80, 80, 920, 800, 'movie', 'Adegan favorit / foto di bioskop'),
    txt('TAKE 1: kesan pertama', W + 80, 940, 920, 50, { fontFamily: 'Space Mono', fill: '#111111', fontStyle: 'bold', align: 'left' }),
    txt('Tulis pendapat singkatmu di sini.', W + 80, 1020, 920, 44, { fill: '#444444', align: 'left' }),
  ]),
  T(R, 'Diary film bulan ini', 2, '#14181c', [
    txt('DIARY · DESEMBER', 60, 70, 2000, 70, { fontFamily: 'Space Mono', fill: '#00e054', align: 'left', letterSpacing: 6 }),
    ...range(8).flatMap(k => {
      const x = (k < 4 ? 0 : W) + 60, y = 200 + (k % 4) * 280;
      return [
        box(x, y + 250, 960, 2, '#2c3440'),
        txt(String(2 + k * 3).padStart(2, '0'), x, y + 60, 110, 90, { fontFamily: 'Bebas Neue', fill: '#99aabb', align: 'left' }),
        slot(x + 130, y, 160, 230, 'movie', `Poster film #${k + 1}`),
        txt(`Judul Film ${k + 1}`, x + 320, y + 40, 640, 48, { fill: '#ffffff', fontStyle: 'bold', align: 'left' }),
        stars(5 - (k % 3), x + 320, y + 120, 640, 40, '#00e054', 'left'),
        ...(k % 3 === 0 ? [txt('♥', x + 900, y + 110, 60, 50, { fill: '#ff8000' })] : []),
      ];
    }),
  ]),
  T(R, 'Denah kursi bioskop', 2, '#1a1a2e', [
    box(160, 120, 760, 40, '#e0e0e0', { cornerRadius: 20 }), txt('LAYAR', 160, 180, 760, 36, { fill: '#e0e0e0', letterSpacing: 12 }),
    ...range(8 * 7).map(k => {
      const r = Math.floor(k / 8), c = k % 8, mine = r === 4 && c === 3;
      return box(140 + c * 102 + (c > 3 ? 20 : 0), 320 + r * 110, 80, 80, mine ? '#e94560' : (r * c) % 5 === 1 ? '#555577' : '#2e2e4e', { cornerRadius: 14 });
    }),
    txt('F12 = kursiku', 140, 1150, 800, 50, { fill: '#e94560', fontStyle: 'bold', align: 'left' }),
    slot(W + 80, 80, 920, 760, 'movie', 'Foto tiket / poster di bioskop'),
    txt('Studio 3 · 19:30', W + 80, 900, 920, 80, { fontFamily: 'Bebas Neue', fill: '#ffffff', align: 'left' }),
    txt('Nonton sama siapa hayo? 👀', W + 80, 1020, 920, 50, { fill: '#e0e0e0', align: 'left' }),
  ]),
  T(R, 'Tier list film', 2, '#111111', [
    txt('TIER LIST FILM 2026', 40, 30, 2000, 80, { fontFamily: 'Bebas Neue', fill: '#ffffff', align: 'left' }),
    ...([['S', '#ff7f7f'], ['A', '#ffbf7f'], ['B', '#ffdf7f'], ['C', '#bfff7f']] as const).flatMap(([t, c], r) => [
      box(40, 140 + r * 300, 220, 280, c), txt(t, 40, 200 + r * 300, 220, 150, { fontFamily: 'Bebas Neue', fill: '#111111' }),
      box(270, 140 + r * 300, 2 * W - 310, 280, '#1f1f1f'),
      ...range(5 - r).map(j => slot(290 + j * 330, 155 + r * 300, 180, 250, 'movie', `Poster tier ${t} #${j + 1}`)),
    ]),
  ]),
];

// =====================================================================
// MARKETING — content marketing: myth vs fact, funnel, dashboard, checklist, quote card
// =====================================================================
const G = 'Marketing';
const marketing: Template[] = [
  T(G, 'Mitos vs fakta', 3, '#ffffff', [
    txt('MITOS\nvs FAKTA', 80, 300, 920, 170, { fontFamily: 'DM Serif Display', fill: '#111827', align: 'left' }),
    txt('soal jualan online', 80, 700, 920, 50, { fill: '#6366f1', align: 'left', fontStyle: 'bold' }),
    slot(80, 820, 920, 440, 'chart', 'Foto kamu / brand'),
    ...([['MITOS', '“Posting tiap hari\npasti laris.”', '#fee2e2', '#dc2626', '✕'], ['FAKTA', 'Konsistensi + konten yang\nmenjawab masalah pembeli\njauh lebih penting.', '#dcfce7', '#16a34a', '✓']] as const)
      .flatMap(([h, s, bg, c, mark], k) => {
        const x = (k + 1) * W + 80;
        return [box(x, 140, 920, 1070, bg, { cornerRadius: 40 }),
          dot(x + 460, 380, 150, c), txt(mark, x + 310, 290, 300, 170, { fill: '#ffffff', fontStyle: 'bold' }),
          txt(h, x, 600, 920, 110, { fontFamily: 'Bebas Neue', fill: c, letterSpacing: 10 }),
          txt(s, x + 60, 760, 800, 52, { fill: '#111827' })];
      }),
  ]),
  T(G, 'Funnel penjualan', 2, '#eef2ff', [
    txt('Konversi 1,2%. Bisa naik kalau…', 60, 60, 2000, 60, { fill: '#4338ca', fontStyle: 'bold' }),
    ...([['Lihat', '10.000', 900], ['Tertarik', '2.400', 720], ['Klik', '800', 540], ['Beli', '120', 360]] as const).flatMap(([a, b, w], k) => [
      box(W - w, 160 + k * 270, 2 * w, 230, ['#c7d2fe', '#a5b4fc', '#818cf8', '#6366f1'][k], { cornerRadius: 30 }),
      txt(a, W - w + 40, 210 + k * 270, 500, 60, { fontFamily: 'DM Serif Display', fill: '#111827', align: 'left' }),
      txt(b, W + w - 540, 180 + k * 270, 500, 120, { fontFamily: 'Bebas Neue', fill: '#111827', align: 'right' }),
    ]),
    slot(W - 260, 1240, 520, 90, 'chart', 'Logo kecil'),
  ]),
  T(G, 'Dashboard statistik', 2, '#0f172a', [
    txt('Laporan Bulan Ini', 60, 60, 2000, 80, { fontFamily: 'DM Serif Display', fill: '#ffffff', align: 'left' }),
    ...([['Reach', '+128%'], ['Follower', '+2.1K'], ['Penjualan', 'Rp 48jt']] as const).flatMap(([a, b], k) => [
      box(60 + k * 650, 200, 610, 260, '#1e293b', { cornerRadius: 30 }),
      txt(a, 100 + k * 650, 230, 530, 40, { fill: '#94a3b8', align: 'left' }),
      txt(b, 100 + k * 650, 300, 530, 120, { fontFamily: 'Bebas Neue', fill: '#a5b4fc', align: 'left' }),
    ]),
    box(60, 520, 1300, 760, '#1e293b', { cornerRadius: 30 }),
    ...[30, 45, 38, 60, 52, 75, 68, 90, 84, 100].map((v, k) => box(120 + k * 122, 1220 - v * 6.2, 80, v * 6.2, k === 9 ? '#6366f1' : '#334155', { cornerRadius: 12 })),
    slot(1420, 520, 640, 760, 'chart', 'Screenshot insight / foto tim'),
  ]),
  T(G, 'Checklist konten', 3, '#fef3c7', [
    txt('Checklist\nsebelum\nposting', 80, 160, 920, 140, { fontFamily: 'DM Serif Display', fill: '#111827', align: 'left' }),
    txt('Simpan biar nggak lupa 📌', 80, 900, 920, 50, { fill: '#b45309', fontStyle: 'bold', align: 'left' }),
    ...['Hook di 3 detik pertama', 'Satu pesan utama per post', 'Visual konsisten dengan brand', 'Caption menjawab "kenapa harus beli"', 'Ada ajakan (CTA) yang jelas', 'Jadwal posting di jam ramai'].flatMap((s, k) => {
      const x = W + 80 + Math.floor(k / 3) * W, y = 160 + (k % 3) * 330;
      return [box(x, y, 920, 290, '#ffffff', { cornerRadius: 30 }), ...checkbox(x + 50, y + 90, 110, '#111827', k < 4),
        txt(s, x + 210, y + 100, 680, 46, { fill: '#111827', align: 'left', fontStyle: 'bold' })];
    }),
    slot(2 * W + 80, 1150, 920, 160, 'chart', 'Logo / handle akun'),
  ]),
  T(G, 'Kartu kutipan', 2, '#6366f1', [
    txt('“', 40, 0, 600, 500, { fontFamily: 'DM Serif Display', fill: '#a5b4fc', align: 'left' }),
    txt('Orang tidak membeli\nproduk. Mereka membeli\nversi lebih baik dari\ndiri mereka.', 80, 400, 1900, 90, { fontFamily: 'DM Serif Display', fill: '#ffffff', align: 'left' }),
    dot(1500, 1100, 110, '#ffffff'), slot(1420, 1020, 160, 160, 'portrait', 'Foto kamu'),
    txt('Nama Kamu\n@handle', 1640, 1040, 440, 40, { fill: '#ffffff', align: 'left' }),
    box(80, 1260, 600, 8, '#a5b4fc', { cornerRadius: 4 }),
  ]),
];

// =====================================================================
// WISUDA — academic: diploma, mortarboard toss, yearbook, thesis cover, semester progress
// =====================================================================
const D = 'Wisuda';
const wisuda: Template[] = [
  T(D, 'Ijazah', 2, '#1e2a5a', [
    box(60, 100, 2 * W - 120, 1150, '#fdfaf0'), frame(100, 140, 2 * W - 200, 1070, '#d4a017', 10), frame(130, 170, 2 * W - 260, 1010, '#d4a017', 3),
    txt('Sertifikat Kelulusan', 130, 230, 2 * W - 260, 100, { fontFamily: 'Playfair Display', fill: '#1e2a5a' }),
    txt('dengan ini menyatakan bahwa', 130, 380, 2 * W - 260, 40, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#555555' }),
    txt('Nama Lengkap, S.Kom', 130, 470, 2 * W - 260, 110, { fontFamily: 'Pacifico', fill: '#1e2a5a' }),
    txt('telah menyelesaikan studi dengan predikat Cum Laude', 130, 640, 2 * W - 260, 44, { fill: '#333333' }),
    slot(260, 760, 420, 380, 'grad', 'Foto pakai toga'),
    rbox(W - 60, 1130, 60, 160, 20, '#c1121f'), rbox(W + 60, 1130, 60, 160, -20, '#c1121f'),
    dot(W, 940, 160, '#d4a017'), dot(W, 940, 120, '#e9c46a'), txt('2026', W - 120, 905, 240, 60, { fontFamily: 'Bebas Neue', fill: '#1e2a5a' }),
    box(1400, 1080, 500, 4, '#1e2a5a'), txt('Ayah & Ibu', 1400, 1100, 500, 36, { fontFamily: 'Caveat', fill: '#1e2a5a' }),
  ]),
  T(D, 'Lempar toga', 3, '#87bfff', [
    slot(0, 500, 3 * W, 850, 'grad', 'Panorama momen lempar toga bareng teman'),
    ...([[400, 200, -15], [1500, 150, 20], [2600, 260, -8]] as const).flatMap(([cx, cy, d]) => [
      rbox(cx, cy + 110, 160, 90, d, '#1e2a5a'), rbox(cx, cy, 300, 300, 45 + d, '#1e2a5a'),
      line(cx, cy, cx + 120, cy + 180, '#d4a017', 8), dot(cx + 125, cy + 190, 18, '#d4a017'),
    ]),
    txt('WE DID IT!', 900, 330, 1400, 160, { fontFamily: 'Bebas Neue', fill: '#ffffff', letterSpacing: 12 }),
  ]),
  T(D, 'Halaman buku tahunan', 2, '#f0f4ff', [
    txt('Buku Tahunan · Angkatan 2022', 60, 50, 2000, 60, { fontFamily: 'Playfair Display', fill: '#1e2a5a', align: 'left' }),
    ...['“Tidur adalah koentji”', '“Skripsi? besok aja”', '“Ke kantin dulu”', '“Asdos favorit”', '“Si paling rajin”', '“Datang telat, pulang cepat”', '“Ketua kelas abadi”', '“Fotografer angkatan”'].flatMap((q, k) => {
      const x = 60 + (k % 4) * 510, y = 170 + Math.floor(k / 4) * 590;
      return [slot(x, y, 450, 420, 'portrait', `Foto teman #${k + 1}`),
        txt(`Nama ${k + 1}`, x, y + 435, 450, 40, { fontStyle: 'bold', fill: '#1e2a5a' }),
        txt(q, x, y + 490, 450, 32, { fontFamily: 'Caveat', fill: '#555555' })];
    }),
  ]),
  T(D, 'Sampul skripsi', 2, '#2b4a8b', [
    box(110, 60, 860, 1230, '#ffffff'),
    txt('JUDUL SKRIPSI YANG\nPANJANG SEKALI DAN\nPENUH ISTILAH ILMIAH', 150, 140, 780, 50, { fontFamily: 'Playfair Display', fill: '#111111', fontStyle: 'bold' }),
    txt('SKRIPSI', 150, 430, 780, 40, { fill: '#111111', letterSpacing: 10 }),
    dot(540, 680, 160, '#2b4a8b'), slot(430, 570, 220, 220, 'grad', 'Logo kampus'),
    txt('Disusun oleh:\nNama Lengkap\nNIM 2022xxxxx', 150, 900, 780, 40, { fill: '#111111' }),
    txt('UNIVERSITAS NAMA KAMPUS\n2026', 150, 1140, 780, 36, { fill: '#111111', fontStyle: 'bold' }),
    txt('akhirnya\nselesai juga 😮‍💨', W + 80, 140, 920, 110, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#ffffff', align: 'left' }),
    slot(W + 80, 480, 920, 780, 'grad', 'Foto bareng dosen pembimbing / sidang'),
  ]),
  T(D, 'Perjalanan semester', 3, '#fffbea', [
    txt('8 semester\ndalam 1 geseran', 80, 80, 1500, 100, { fontFamily: 'Playfair Display', fill: '#1e2a5a', align: 'left' }),
    box(150, 700, 3 * W - 300, 16, '#d4a017', { cornerRadius: 8 }),
    ...(['kid', 'friends', 'city', 'forest', 'chart', 'friends', 'chart', 'grad'] as const).flatMap((sc, k) => {
      const x = 150 + k * ((3 * W - 300) / 7), up = k % 2 === 1;
      return [dot(x, 708, 40, '#1e2a5a'), txt(String(k + 1), x - 40, 685, 80, 40, { fill: '#ffffff', fontStyle: 'bold' }),
        txt(['maba', 'adaptasi', 'organisasi', 'magang', 'KKN', 'galau', 'skripsi', 'WISUDA'][k], x - 180, up ? 590 : 770, 360, 44, { fontFamily: 'Caveat', fill: '#1e2a5a' }),
        slot(x - 170, up ? 260 : 860, 340, 300, sc, `Foto semester ${k + 1}`)];
    }),
    txt('IPK 3.62', 2 * W + 600, 1230, 420, 80, { fontFamily: 'Bebas Neue', fill: '#d4a017', align: 'right' }),
  ]),
];

// =====================================================================
// HEWAN PELIHARAAN — pet life: ID card, WANTED poster, daily schedule, paw trail, food bowl
// =====================================================================
const H2 = 'Hewan peliharaan';
const paw = (cx: number, cy: number, s: number, fill: string, deg = 0): Spec[] => {
  const a = (deg * Math.PI) / 180;
  return [
    rbox(cx, cy, s, s * 0.85, deg, fill, { cornerRadius: s * 0.4 }),
    ...[[-0.55, -0.65], [-0.2, -0.9], [0.2, -0.9], [0.55, -0.65]].map(([dx, dy]) =>
      dot(cx + s * (dx * Math.cos(a) - dy * Math.sin(a)), cy + s * (dx * Math.sin(a) + dy * Math.cos(a)), s * 0.18, fill)),
  ];
};
const pet: Template[] = [
  T(H2, 'KTP anabul', 2, '#fed7aa', [
    box(80, 280, 2 * W - 160, 800, '#e0f2fe', { cornerRadius: 40 }), box(80, 280, 2 * W - 160, 140, '#0369a1', { cornerRadius: 40 }), box(80, 360, 2 * W - 160, 60, '#0369a1'),
    txt('KARTU TANDA ANABUL', 80, 310, 2 * W - 160, 70, { fontFamily: 'Bebas Neue', fill: '#ffffff', letterSpacing: 12 }),
    slot(1500, 470, 460, 560, 'pet', 'Foto wajah anabul, menghadap kamera'),
    ...rows(160, 470, 1200, [['NIK', '3171-MEOW-0001'], ['Nama', 'Mochi'], ['Jenis', 'Kucing oren'], ['Tgl lahir', '01-01-2024'], ['Pekerjaan', 'Tidur profesional'], ['Status', 'Belum kawin']], '#0c4a6e', '#bae6fd', 40, 92, 'Space Mono'),
    ...paw(1330, 980, 110, '#0369a1', -15),
  ]),
  T(H2, 'Poster buronan', 2, '#d4a373', [
    box(100, 60, 880, 1230, '#f3e0c1'), frame(130, 90, 820, 1170, '#6b4226', 6),
    txt('WANTED', 130, 120, 820, 200, { fontFamily: 'Bebas Neue', fill: '#6b4226', letterSpacing: 16 }),
    slot(220, 360, 640, 560, 'pet', 'Foto anabul dengan wajah "bersalah"'), frame(220, 360, 640, 560, '#6b4226', 8),
    txt('PENCURI HATI', 130, 960, 820, 90, { fontFamily: 'Bebas Neue', fill: '#6b4226' }),
    txt('HADIAH: 1 KALENG TUNA', 130, 1100, 820, 56, { fontFamily: 'Space Mono', fill: '#9c2c13', fontStyle: 'bold' }),
    txt('Kejahatannya:', W + 80, 120, 920, 90, { fontFamily: 'Bebas Neue', fill: '#3d2412', align: 'left' }),
    ...['Menjatuhkan gelas dari meja', 'Tidur di atas laptop', 'Minta makan jam 4 pagi', 'Terlalu menggemaskan'].map((s, k) =>
      txt(`${k + 1}. ${s}`, W + 80, 300 + k * 130, 920, 46, { fontFamily: 'Space Mono', fill: '#3d2412', align: 'left' })),
    slot(W + 80, 860, 920, 400, 'pet', 'Foto bukti kejahatan 😼'),
  ]),
  T(H2, 'Jadwal harian anabul', 2, '#fff7ed', [
    txt('Jadwal Mochi', 60, 60, 960, 110, { fontFamily: 'Pacifico', fill: '#7c2d12', align: 'left' }),
    ...([['06.00', 'Bangunin manusia', '⏰'], ['07.00', 'Sarapan', '🍗'], ['09.00', 'Tidur', '😴'], ['13.00', 'Tidur lagi', '💤'], ['17.00', 'Zoomies', '⚡'], ['22.00', 'Tidur di kasurmu', '🛏️']] as const)
      .flatMap(([t, s, e], k) => [
        box(60, 260 + k * 170, 960, 140, k % 2 ? '#ffedd5' : '#fed7aa', { cornerRadius: 24 }),
        txt(t, 90, 300 + k * 170, 220, 56, { fontFamily: 'Space Mono', fill: '#7c2d12', fontStyle: 'bold', align: 'left' }),
        txt(s, 320, 302 + k * 170, 560, 50, { fill: '#7c2d12', align: 'left' }), txt(e, 880, 290 + k * 170, 120, 70),
      ]),
    slot(W + 80, 80, 920, 560, 'pet', 'Foto anabul bangun pagi'),
    slot(W + 80, 700, 920, 560, 'pet', 'Foto anabul tidur pulas'),
  ]),
  T(H2, 'Jejak kaki', 3, '#fef3c7', [
    ...range(14).flatMap(k => paw(150 + k * 220, 1150 - Math.sin(k * 0.6) * 60 - (k % 2) * 70, 60, '#fb923c', 80)),
    txt('ikutin jejaknya →', 80, 80, 1200, 90, { fontFamily: 'Pacifico', fill: '#7c2d12', align: 'left' }),
    rslot(560, 600, 560, 560, -5, 'pet', 'Foto anabul jalan-jalan'),
    rslot(1650, 520, 560, 560, 4, 'pet', 'Foto anabul mengendus'),
    rslot(2720, 620, 560, 560, -3, 'pet', 'Foto anabul ketemu kamu'),
  ]),
  T(H2, 'Mangkuk makan', 2, '#fb923c', [
    dot(540, 760, 420, '#ffffff', { opacity: 0.3 }),
    ...range(14).map(k => dot(220 + (k % 7) * 105, 700 - Math.floor(k / 7) * 55 - (k % 3) * 12, 36, ['#a16207', '#854d0e', '#ca8a04'][k % 3])),
    box(140, 720, 800, 350, '#7c2d12', { cornerRadius: 170 }), box(100, 700, 880, 80, '#9a3412', { cornerRadius: 40 }),
    txt('MOCHI', 140, 860, 800, 100, { fontFamily: 'Bebas Neue', fill: '#fed7aa', letterSpacing: 16 }),
    txt('jam makan!', 60, 120, 960, 130, { fontFamily: 'Pacifico', fill: '#ffffff' }),
    box(W + 60, 60, 960, 1230, '#fff7ed', { cornerRadius: 40 }),
    txt('Menu harian', W + 120, 120, 840, 80, { fontFamily: 'Pacifico', fill: '#7c2d12', align: 'left' }),
    ...rows(W + 120, 300, 840, [['Pagi', 'Dry food 30 g'], ['Siang', 'Wet food ½ sachet'], ['Malam', 'Dry food 30 g'], ['Camilan', 'Treat 2 butir']], '#7c2d12', '#fed7aa', 44, 120),
    slot(W + 120, 820, 840, 420, 'pet', 'Foto anabul lagi makan'),
  ]),
];

// =====================================================================
// OLAHRAGA — athletic: race bib, activity rings, workout log, scoreboard, 30-day streak
// =====================================================================
const O = 'Olahraga';
const gym: Template[] = [
  T(O, 'Nomor dada lari', 2, '#0b132b', [
    box(90, 230, 900, 760, '#ffffff', { cornerRadius: 20 }), box(90, 230, 900, 150, '#ff4d00', { cornerRadius: 20 }), box(90, 320, 900, 60, '#ff4d00'),
    ...[[140, 280], [940, 280], [140, 940], [940, 940]].map(([x, y]) => dot(x, y, 18, '#cccccc')),
    txt('JAKARTA MARATHON 2026', 90, 265, 900, 56, { fontFamily: 'Bebas Neue', fill: '#ffffff', letterSpacing: 6 }),
    txt('2048', 90, 380, 900, 420, { fontFamily: 'Bebas Neue', fill: '#0b132b' }),
    txt('FULL MARATHON · 42K', 90, 870, 900, 48, { fontFamily: 'Space Mono', fill: '#ff4d00', fontStyle: 'bold' }),
    slot(W + 80, 80, 920, 880, 'gym', 'Foto saat melewati garis finish'),
    ...([['WAKTU', '4:38:12'], ['PACE', '6:35'], ['RANK', '1.204']] as const).flatMap(([a, b], k) => [
      txt(a, W + 80 + k * 307, 1030, 300, 34, { fill: '#8d99ae', fontStyle: 'bold' }),
      txt(b, W + 80 + k * 307, 1080, 300, 90, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
    ]),
  ]),
  T(O, 'Cincin aktivitas', 2, '#000000', [
    ring(540, 560, 380, '#fa114f', 70), ring(540, 560, 290, '#92e82a', 70), ring(540, 560, 200, '#1eeaef', 70),
    ...([['GERAK', '820/600 KAL', '#fa114f'], ['LATIHAN', '75/30 MNT', '#92e82a'], ['BERDIRI', '12/12 JAM', '#1eeaef']] as const).flatMap(([a, b, c], k) => [
      txt(a, 60 + k * 330, 1040, 300, 36, { fill: c, fontStyle: 'bold' }), txt(b, 60 + k * 330, 1100, 300, 36, { fill: '#ffffff', fontFamily: 'Space Mono' }),
    ]),
    slot(W + 80, 80, 920, 1000, 'gym', 'Foto selfie habis olahraga'),
    txt('Semua ring penuh hari ini ✅', W + 80, 1140, 920, 50, { fill: '#ffffff', fontStyle: 'bold' }),
  ]),
  T(O, 'Catatan latihan', 3, '#111111', [
    txt('WORKOUT\nLOG', 80, 140, 920, 220, { fontFamily: 'Bebas Neue', fill: '#c6ff00', align: 'left' }),
    txt('Selasa · Push day · 62 menit', 80, 640, 920, 46, { fontFamily: 'Space Mono', fill: '#ffffff', align: 'left' }),
    slot(80, 760, 920, 520, 'gym', 'Foto di gym'),
    box(W + 60, 100, 2 * W - 120, 110, '#c6ff00'),
    ...['LATIHAN', 'SET', 'REPS', 'BEBAN'].map((h, k) => txt(h, W + 80 + [0, 900, 1260, 1620][k], 128, k ? 340 : 860, 52, { fontFamily: 'Bebas Neue', fill: '#111111', align: k ? 'center' : 'left' })),
    ...[['Bench press', '4', '8', '60 kg'], ['Incline dumbbell', '3', '10', '22 kg'], ['Shoulder press', '3', '10', '35 kg'], ['Lateral raise', '3', '15', '8 kg'], ['Tricep dips', '3', '12', 'BW'], ['Push up', '2', 'max', 'BW']]
      .flatMap((r, i) => [
        box(W + 60, 220 + i * 170, 2 * W - 120, 160, i % 2 ? '#1a1a1a' : '#222222'),
        ...r.map((v, k) => txt(v, W + 80 + [0, 900, 1260, 1620][k], 270 + i * 170, k ? 340 : 860, 50, { fontFamily: k ? 'Space Mono' : 'Poppins', fill: '#ffffff', align: k ? 'center' : 'left' })),
      ]),
  ]),
  T(O, 'Papan skor', 2, '#0d1b2a', [
    box(60, 160, 2 * W - 120, 640, '#000000', { cornerRadius: 30, stroke: '#415a77', strokeWidth: 12 }),
    txt('HOME', 140, 220, 780, 70, { fontFamily: 'Bebas Neue', fill: '#e0e1dd', letterSpacing: 10 }),
    txt('AWAY', W + 220, 220, 780, 70, { fontFamily: 'Bebas Neue', fill: '#e0e1dd', letterSpacing: 10 }),
    txt('3', 140, 300, 780, 440, { fontFamily: 'Bebas Neue', fill: '#ff4d00' }), txt('1', W + 220, 300, 780, 440, { fontFamily: 'Bebas Neue', fill: '#ff4d00' }),
    box(W - 150, 380, 300, 140, '#1b263b', { cornerRadius: 20 }), txt('FT', W - 150, 400, 300, 100, { fontFamily: 'Bebas Neue', fill: '#ffd60a' }),
    slot(60, 860, 960, 430, 'friends', 'Foto tim kamu'),
    slot(W + 60, 860, 960, 430, 'gym', 'Foto momen gol / pertandingan'),
  ]),
  T(O, 'Tantangan 30 hari', 2, '#c6ff00', [
    txt('30 HARI\nTANPA\nBOLOS', 60, 80, 960, 220, { fontFamily: 'Bebas Neue', fill: '#111111', align: 'left' }),
    txt('hari ke-24 🔥', 60, 1000, 960, 90, { fontFamily: 'Bebas Neue', fill: '#111111', align: 'left' }),
    ...range(30).flatMap(k => {
      const x = W + 70 + (k % 5) * 190, y = 60 + Math.floor(k / 5) * 180;
      return [box(x, y, 170, 160, k < 24 ? '#111111' : '#ffffff', { cornerRadius: 24 }),
        txt(k < 24 ? '✓' : String(k + 1), x, y + 35, 170, 80, { fontFamily: 'Bebas Neue', fill: k < 24 ? '#c6ff00' : '#111111' })];
    }),
    slot(W + 70, 1160, 930, 150, 'gym', 'Foto progres hari ini'),
  ]),
];


// =====================================================================
// LONG CAROUSELS — one per category, 10 to 31 slides (Instagram takes 20, TikTok up to 35).
// Each repeats its category's motif per slide, with a thread running through the strip.
// =====================================================================
const pick = <X,>(xs: readonly X[], k: number) => xs[k % xs.length];
const LONG: Template[] = [
  T(J, 'Jurnal trip 12 hari', 13, '#e8e2d4', [
    txt('12 HARI\nDI JEPANG', 80, 300, 920, 200, { fontFamily: 'Bebas Neue', fill: '#1d3557', align: 'left' }),
    txt('jurnal perjalanan · geser →', 80, 800, 920, 46, { fontFamily: 'Space Mono', fill: '#e76f51', align: 'left' }),
    ...dashed(200, 1230, 13 * W - 200, 1230, '#1d3557', 6, 40, 30),
    ...range(12).flatMap(k => {
      const x = (k + 1) * W;
      return [
        rslot(x + 540, 600, 820, 860, k % 2 ? 3 : -3, pick(['city', 'food', 'mountain', 'night', 'forest', 'cafe'] as const, k), `Foto hari ke-${k + 1}`),
        ...stamp(x + 900, 190, 110, pick(['#c0392b', '#2a6f97', '#2d6a4f'], k), 'DAY', String(k + 1)),
        dot(x + 540, 1230, 26, '#e76f51'),
        txt(`hari ${k + 1}: tulis cerita singkat`, x + 80, 1110, 920, 56, { fontFamily: 'Caveat', fill: '#1d3557' }),
      ];
    }),
  ]),
  T(K, 'Food tour 15 tempat', 16, '#f1e3d3', [
    txt('FOOD\nTOUR', 80, 200, 920, 260, { fontFamily: 'Bebas Neue', fill: '#d35400', align: 'left' }),
    txt('15 tempat dalam 1 akhir pekan', 80, 820, 920, 50, { fill: '#3e2723', align: 'left' }),
    ...range(15).flatMap(k => {
      const x = (k + 1) * W + 190;
      return [
        box(x, 80, 700, 1190, '#ffffff'), ...range(9).map(j => rbox(x + 39 + j * 78, 1270, 56, 56, 45, '#ffffff')),
        txt(`#${String(k + 1).padStart(2, '0')}`, x, 110, 700, 90, { fontFamily: 'Space Mono', fontStyle: 'bold', fill: '#d35400' }),
        slot(x + 50, 240, 600, 560, pick(['food', 'cafe', 'cake'] as const, k), `Foto tempat makan ke-${k + 1}`),
        ...dashed(x + 40, 850, x + 660, 850, '#999999', 4, 14, 10),
        txt('Nama tempat', x, 890, 700, 50, { fontFamily: 'Space Mono', fontStyle: 'bold', fill: '#222222' }),
        txt('± Rp 30.000 · ★★★★☆', x, 980, 700, 34, { fontFamily: 'Space Mono', fill: '#222222' }),
        ...barcode(x + 150, 1080, 400, 100, '#222222'),
      ];
    }),
  ]),
  T(M, 'Katalog menu 12 item', 13, '#2d3a2e', [
    box(0, 0, 13 * W, 36, '#8b5a2b'), box(0, H - 36, 13 * W, 36, '#8b5a2b'),
    txt('Menu\nLengkap', 80, 300, 920, 160, { fontFamily: 'Pacifico', fill: '#ffffff', align: 'left' }),
    txt('12 menu favorit · geser untuk lihat semua', 80, 820, 920, 52, { fontFamily: 'Caveat', fill: '#ffd166', align: 'left' }),
    ...range(12).flatMap(k => {
      const x = (k + 1) * W;
      return [
        dot(x + 540, 560, 380, '#3b4a3c'), slot(x + 260, 280, 560, 560, 'food', `Foto menu ke-${k + 1}`),
        txt(`Menu ke-${k + 1}`, x + 60, 1000, 960, 80, { fontFamily: 'Caveat', fill: '#ffffff' }),
        dot(x + 880, 230, 120, '#ffd166'), txt(`${15 + k * 2}K`, x + 760, 190, 240, 80, { fontFamily: 'Bebas Neue', fill: '#2d3a2e' }),
        txt('deskripsi singkat rasa & isi', x + 60, 1110, 960, 44, { fontFamily: 'Caveat', fill: '#9aa59b' }),
      ];
    }),
  ]),
  T(S, 'Katalog 20 pasang', 21, '#f2f2f2', [
    box(0, 1290, 21 * W, 24, '#ff3d00'),
    txt('CATALOG\nSS26', 80, 260, 920, 300, { fontFamily: 'Bebas Neue', fill: '#111111', align: 'left' }),
    txt('20 pasang · ukuran 36–45', 80, 960, 920, 50, { fontFamily: 'Space Mono', fill: '#ff3d00', align: 'left' }),
    ...range(20).flatMap(k => {
      const x = (k + 1) * W, c = pick(['#ff3d00', '#1d3557', '#2a9d8f', '#111111', '#e9c46a'], k);
      return [
        dot(x + 540, 600, 400, c, { opacity: 0.18 }),
        slot(x + 140, 300, 800, 600, 'shoe', `Foto sepatu #${k + 1}, dari samping`),
        txt(`ART. ${String(k + 1).padStart(3, '0')}`, x + 80, 100, 600, 50, { fontFamily: 'Space Mono', fill: '#111111', align: 'left', fontStyle: 'bold' }),
        txt(`Rp ${(399 + k * 50).toLocaleString('id-ID')}.000`, x + 80, 980, 920, 100, { fontFamily: 'Bebas Neue', fill: '#111111', align: 'left' }),
        ...range(5).map(j => box(x + 80 + j * 130, 1130, 110, 80, j === 2 ? c : '#ffffff', { cornerRadius: 12, stroke: '#111111', strokeWidth: 3 })),
        ...range(5).map(j => txt(String(39 + j), x + 80 + j * 130, 1148, 110, 38, { fontFamily: 'Space Mono', fill: j === 2 ? '#ffffff' : '#111111' })),
      ];
    }),
  ]),
  T(B, 'Lookbook 15 look', 16, '#fbfaf8', [
    txt('15\nLOOKS', 80, 240, 920, 300, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#c08497', align: 'left' }),
    txt('koleksi musim ini', 80, 900, 920, 56, { fontFamily: 'Playfair Display', fill: '#1a1a1a', align: 'left' }),
    ...range(15).flatMap(k => {
      const x = (k + 1) * W, left = k % 2 === 0;
      return [
        slot(x + (left ? 0 : 400), 0, 680, H, 'portrait', `Look ${String(k + 1).padStart(2, '0')} — full badan`),
        txt(String(k + 1).padStart(2, '0'), x + (left ? 700 : 40), 100, 340, 220, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#c08497', align: 'left' }),
        txt('Atasan · Bawahan\nSepatu', x + (left ? 700 : 40), 960, 340, 38, { fontFamily: 'Playfair Display', fill: '#1a1a1a', align: 'left' }),
      ];
    }),
  ]),
  T(P, 'Katalog 10 produk', 11, '#eef4ff', [
    txt('Katalog\nProduk', 80, 260, 920, 160, { fontFamily: 'DM Serif Display', fill: '#0b1f4d', align: 'left' }),
    txt('10 produk · harga & keunggulan', 80, 800, 920, 50, { fill: '#2f6bff', align: 'left', fontStyle: 'bold' }),
    ...range(10).flatMap(k => {
      const x = (k + 1) * W;
      return [
        dot(x + 540, 520, 380, '#dbe6ff'), slot(x + 250, 230, 580, 580, 'product', `Foto produk #${k + 1}`),
        txt(`Produk ${k + 1}`, x + 60, 930, 960, 80, { fontFamily: 'DM Serif Display', fill: '#0b1f4d' }),
        ...['Ringan', 'Awet', 'Garansi'].flatMap((f, j) => [box(x + 120 + j * 290, 1060, 260, 70, '#ffffff', { cornerRadius: 35 }), txt(f, x + 120 + j * 290, 1078, 260, 34, { fill: '#0b1f4d', fontStyle: 'bold' })]),
        box(x + 340, 1170, 400, 90, '#2f6bff', { cornerRadius: 45 }), txt(`Rp ${99 + k * 20}.000`, x + 340, 1190, 400, 44, { fill: '#ffffff', fontStyle: 'bold' }),
      ];
    }),
  ]),
  T(A, 'Koleksi lengkap 20 figure', 21, '#1d1d3f', [
    txt('FULL\nCOLLECTION', 80, 280, 920, 220, { fontFamily: 'Bebas Neue', fill: '#f2aa4c', align: 'left' }),
    txt('20 figure · geser sampai habis', 80, 820, 920, 46, { fontFamily: 'Space Mono', fill: '#ffffff', align: 'left' }),
    ...range(20).flatMap(k => {
      const x = (k + 1) * W;
      return [
        box(x + 120, 80, 840, 1190, '#f2aa4c', { cornerRadius: 40 }), box(x + 160, 120, 760, 1110, '#101820', { cornerRadius: 28 }),
        ...range(3).map(j => rbox(x + 540, 420 + j * 70, 700, 18, -30, pick(['#ff006e', '#3a86ff', '#06d6a0'], j + k), { opacity: 0.3 })),
        slot(x + 200, 220, 680, 680, 'figure', `Figure #${k + 1}`),
        txt(`#${String(k + 1).padStart(3, '0')}`, x + 160, 140, 760, 60, { fontFamily: 'Bebas Neue', fill: '#f2aa4c' }),
        stars(1 + (k % 5), x + 160, 950, 760, 60, '#f2aa4c'),
        txt('Nama karakter', x + 160, 1060, 760, 50, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
      ];
    }),
  ]),
  T(C, 'Album umur 0–17', 18, '#fffef5', [
    ...range(15).map(k => box(0, 160 + k * 80, 18 * W, 3, '#a9d6e5')), box(150, 0, 5, H, '#f28482'),
    ...range(18).flatMap(k => {
      const x = k * W, d = k % 2 ? 4 : -4;
      return [
        txt(k === 0 ? 'baru lahir' : `umur ${k}`, x + 200, 60, 800, 90, { fontFamily: 'Pacifico', fill: pick(['#e76f51', '#2a9d8f', '#8338ec'], k), align: 'left' }),
        rbox(x + 580, 700, 700, 820, d, '#ffffff'), rslot(x + 580, 670, 640, 700, d, 'kid', `Foto umur ${k}`),
        tape(x + 580, 300, d * 3),
        rtxt('tulis kenangan kecil di sini', x + 580, 1180, 640, 44, d, { fontFamily: 'Caveat', fill: '#1d3557' }),
      ];
    }),
  ]),
  T(U, 'Ucapan 20 sahabat', 21, '#cdb4db', [
    slot(0, 0, W, H, 'cake', 'Foto yang berulang tahun dengan kue'),
    box(0, 1000, W, 350, '#3d0c4f', { opacity: 0.7 }),
    txt('20 ucapan\nuntukmu 💌', 60, 1020, 960, 110, { fontFamily: 'Pacifico', fill: '#ffffff', align: 'left' }),
    ...range(20).flatMap(k => {
      const x = (k + 1) * W, d = pick([-5, 4, -3, 6], k);
      return [
        rslot(x + 540, 380, 460, 460, -d, 'friends', `Foto sahabat #${k + 1}`),
        ...sticky(x + 560, 960, d, pick(['#fff3b0', '#ffc8dd', '#bde0fe', '#caffbf'], k), `Ucapan dari\nsahabat #${k + 1}`),
      ];
    }),
  ]),
  T(N, '12 bulan bersama', 13, '#fbeff2', [
    txt('setahun\nbersamamu', 80, 300, 920, 170, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#5a1a2b', align: 'left' }),
    txt('12 bulan · 12 kenangan', 80, 800, 920, 50, { fill: '#c9184a', align: 'left' }),
    ...range(12).flatMap(k => {
      const x = (k + 1) * W;
      return [
        box(x + 100, 100, 880, 1150, '#ffffff', { cornerRadius: 30 }), box(x + 100, 100, 880, 180, '#c9184a', { cornerRadius: 30 }), box(x + 100, 220, 880, 60, '#c9184a'),
        txt(['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][k], x + 100, 140, 880, 90, { fontFamily: 'Playfair Display', fill: '#ffffff' }),
        slot(x + 160, 330, 760, 700, 'couple', `Foto berdua bulan ke-${k + 1}`),
        txt('❤ momen bulan ini', x + 160, 1090, 760, 56, { fontFamily: 'Caveat', fill: '#5a1a2b' }),
      ];
    }),
  ]),
  T(F, 'Hall of fame 15 anggota', 16, '#14213d', [
    txt('HALL OF\nFAME', 80, 300, 920, 240, { fontFamily: 'Bebas Neue', fill: '#fca311', align: 'left' }),
    txt('15 anggota, 15 gelar 🏆', 80, 900, 920, 50, { fill: '#e5e5e5', align: 'left' }),
    ...range(15).flatMap(k => {
      const x = (k + 1) * W;
      return [
        box(x + 170, 120, 740, 900, '#fca311', { cornerRadius: 12 }), box(x + 200, 150, 680, 840, '#7a5c00'),
        slot(x + 220, 170, 640, 800, 'portrait', `Foto anggota #${k + 1}`),
        box(x + 240, 1070, 600, 170, '#e5e5e5', { cornerRadius: 16 }),
        txt('Nama', x + 240, 1085, 600, 50, { fontFamily: 'Bebas Neue', fill: '#14213d' }),
        txt(pick(['Si Paling Telat', 'Si Tukang Foto', 'Si Paling Lapar', 'Si Penengah', 'Si Paling Sibuk'], k), x + 240, 1155, 600, 40, { fill: '#14213d', fontStyle: 'bold' }),
      ];
    }),
  ]),
  T(R, 'Maraton 20 film', 21, '#0d0d0d', [
    ...range(21).flatMap(s => range(5).flatMap(j => [box(s * W + 60 + j * 210, 24, 110, 56, '#2a2a2a', { cornerRadius: 10 }), box(s * W + 60 + j * 210, H - 80, 110, 56, '#2a2a2a', { cornerRadius: 10 })])),
    txt('MARATON\n20 FILM', 80, 300, 920, 240, { fontFamily: 'Bebas Neue', fill: '#f5c518', align: 'left' }),
    txt('ranking versi aku · dari #20 ke #1', 80, 900, 920, 46, { fill: '#ffffff', align: 'left' }),
    ...range(20).flatMap(k => {
      const x = (k + 1) * W;
      return [
        slot(x + 240, 140, 600, 860, 'movie', `Poster film peringkat #${20 - k}`),
        txt(`#${20 - k}`, x + 40, 120, 220, 140, { fontFamily: 'Bebas Neue', fill: '#f5c518', align: 'left' }),
        txt('Judul Film', x + 60, 1030, 960, 70, { fontFamily: 'Bebas Neue', fill: '#ffffff' }),
        stars(1 + Math.floor(k / 4), x + 60, 1120, 960, 56, '#f5c518'),
      ];
    }),
  ]),
  T(G, 'Thread edukasi 10 poin', 12, '#ffffff', [
    txt('10 hal yang\nbikin konten\nkamu laris', 80, 240, 920, 120, { fontFamily: 'DM Serif Display', fill: '#111827', align: 'left' }),
    txt('Simpan & bagikan →', 80, 900, 920, 50, { fill: '#6366f1', align: 'left', fontStyle: 'bold' }),
    box(0, 0, 12 * W, 16, '#eef2ff'),
    ...range(10).flatMap(k => {
      const x = (k + 1) * W;
      return [
        box(x, 0, W * ((k + 1) / 10), 16, '#6366f1'),
        txt(String(k + 1).padStart(2, '0'), x + 80, 120, 400, 220, { fontFamily: 'DM Serif Display', fill: '#6366f1', align: 'left' }),
        txt(`Poin ke-${k + 1}`, x + 80, 420, 920, 70, { fontFamily: 'DM Serif Display', fill: '#111827', align: 'left' }),
        txt('Penjelasan singkat 1–2 kalimat yang langsung bisa dipraktikkan.', x + 80, 540, 920, 44, { fill: '#374151', align: 'left' }),
        slot(x + 80, 760, 920, 480, 'chart', `Contoh visual poin ${k + 1}`),
      ];
    }),
    txt('Follow untuk\ntips berikutnya', 11 * W + 80, 300, 920, 120, { fontFamily: 'DM Serif Display', fill: '#111827', align: 'left' }),
    dot(11 * W + 540, 900, 180, '#6366f1'), slot(11 * W + 410, 770, 260, 260, 'portrait', 'Foto profil kamu'),
  ]),
  T(D, 'Terima kasih 15 orang', 16, '#1e2a5a', [
    txt('Terima kasih\nuntuk kalian', 80, 300, 920, 120, { fontFamily: 'Playfair Display', fill: '#ffffff', align: 'left' }),
    txt('yang menemani sampai wisuda 🎓', 80, 800, 920, 50, { fill: '#d4a017', align: 'left' }),
    ...range(15).flatMap(k => {
      const x = (k + 1) * W;
      return [
        box(x + 80, 120, 920, 1110, '#fdfaf0'), frame(x + 110, 150, 860, 1050, '#d4a017', 6),
        slot(x + 240, 230, 600, 600, pick(['grad', 'friends', 'portrait'] as const, k), `Foto bareng orang ke-${k + 1}`),
        txt('Untuk', x + 110, 880, 860, 40, { fontFamily: 'Playfair Display', fontStyle: 'italic', fill: '#555555' }),
        txt('Nama', x + 110, 940, 860, 80, { fontFamily: 'Pacifico', fill: '#1e2a5a' }),
        dot(x + 860, 1110, 60, '#d4a017'),
      ];
    }),
  ]),
  T(H2, 'Anabul 12 bulan', 13, '#fef3c7', [
    ...range(26).flatMap(k => paw(200 + k * 520, 1240 - (k % 2) * 60, 46, '#fb923c', 90)),
    txt('setahun\nbareng Mochi', 80, 300, 920, 130, { fontFamily: 'Pacifico', fill: '#7c2d12', align: 'left' }),
    txt('dari kecil sampai sekarang 🐾', 80, 760, 920, 50, { fill: '#7c2d12', align: 'left' }),
    ...range(12).flatMap(k => {
      const x = (k + 1) * W, d = k % 2 ? 4 : -4;
      return [
        txt(`BULAN ${k + 1}`, x + 80, 70, 920, 110, { fontFamily: 'Bebas Neue', fill: '#fb923c', align: 'left' }),
        rbox(x + 540, 640, 760, 820, d, '#ffffff', { cornerRadius: 30 }), rslot(x + 540, 610, 680, 700, d, 'pet', `Foto anabul bulan ke-${k + 1}`),
        txt(`berat: ${(0.5 + k * 0.3).toFixed(1)} kg`, x + 80, 1100, 920, 50, { fontFamily: 'Space Mono', fill: '#7c2d12' }),
      ];
    }),
  ]),
  T(O, 'Tantangan 30 hari (TikTok)', 31, '#111111', [
    txt('30 DAYS\nCHALLENGE', 80, 300, 920, 220, { fontFamily: 'Bebas Neue', fill: '#c6ff00', align: 'left' }),
    txt('1 slide = 1 hari · 31 slide untuk TikTok', 80, 860, 920, 44, { fontFamily: 'Space Mono', fill: '#ffffff', align: 'left' }),
    box(0, H - 40, 31 * W, 40, '#222222'),
    ...range(30).flatMap(k => {
      const x = (k + 1) * W;
      return [
        box(x, H - 40, W, 40, '#c6ff00', { opacity: 0.25 + (0.75 * (k + 1)) / 30 }),
        txt(`DAY ${k + 1}`, x + 80, 70, 920, 170, { fontFamily: 'Bebas Neue', fill: '#c6ff00', align: 'left' }),
        slot(x + 80, 300, 920, 700, 'gym', `Foto / video latihan hari ke-${k + 1}`),
        txt(`${k + 1}/30`, x + 80, 1060, 920, 90, { fontFamily: 'Bebas Neue', fill: '#ffffff', align: 'right' }),
        txt('latihan hari ini: …', x + 80, 1080, 600, 44, { fontFamily: 'Space Mono', fill: '#bbbbbb', align: 'left' }),
      ];
    }),
  ]),
];

export const PACKS: Template[] = [
  ...travel, ...kuliner, ...makanan, ...sepatu, ...baju, ...produk, ...figure, ...kecil,
  ...ultah, ...anniv, ...teman, ...film, ...marketing, ...wisuda, ...pet, ...gym, ...LONG,
];
