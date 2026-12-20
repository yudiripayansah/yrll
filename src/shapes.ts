// Shape outlines in a w×h box (top-left origin). One trace feeds Konva (canvas + export),
// photo masks, and the SVG thumbnails. Shapes are drawn in a unit box (0..1) and stretched.
export type ShapeKind = string;

export interface PathSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void;
  closePath(): void;
}

type Pt = [number, number];
// Unit-box pen: coordinates 0..1, scaled to the layer's box. `k` = h / w, for round notches.
interface Pen {
  m(x: number, y: number): void; l(x: number, y: number): void; q(a: number, b: number, x: number, y: number): void;
  c(a: number, b: number, c: number, d: number, x: number, y: number): void; z(): void; k: number;
}
const pen = (p: PathSink, w: number, h: number): Pen => ({
  m: (x, y) => p.moveTo(x * w, y * h),
  l: (x, y) => p.lineTo(x * w, y * h),
  q: (a, b, x, y) => p.quadraticCurveTo(a * w, b * h, x * w, y * h),
  c: (a, b, c, d, x, y) => p.bezierCurveTo(a * w, b * h, c * w, d * h, x * w, y * h),
  z: () => p.closePath(),
  k: h / w,
});

// ---- building blocks ----
const poly = (u: Pen, pts: Pt[]) => { pts.forEach(([x, y], i) => (i ? u.l(x, y) : u.m(x, y))); u.z(); };
const TAU = Math.PI * 2, rad = (d: number) => (d * Math.PI) / 180;
const radial = (n: number, r: (i: number) => number, rot = -Math.PI / 2): Pt[] =>
  Array.from({ length: n }, (_, i) => { const a = rot + (i * TAU) / n; return [0.5 + r(i) * Math.cos(a), 0.5 + r(i) * Math.sin(a)]; });
// Closed Catmull-Rom curve through the points: blobs, flowers, scallops.
const smooth = (u: Pen, pts: Pt[]) => {
  const n = pts.length, at = (i: number) => pts[(i + n) % n];
  u.m(...pts[0]);
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    u.c(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  u.z();
};
// Elliptical arc from angle a0 to a1 (radians, either direction) as bezier pieces of ≤ 90°.
const arc = (u: Pen, cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, move = false) => {
  const pt = (a: number): Pt => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  if (move) u.m(...pt(a0)); else u.l(...pt(a0));
  const segs = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2))), d = (a1 - a0) / segs, t = (4 / 3) * Math.tan(d / 4);
  for (let s = 0; s < segs; s++) {
    const a = a0 + s * d, b = a + d;
    u.c(cx + rx * (Math.cos(a) - t * Math.sin(a)), cy + ry * (Math.sin(a) + t * Math.cos(a)),
      cx + rx * (Math.cos(b) + t * Math.sin(b)), cy + ry * (Math.sin(b) - t * Math.cos(b)), ...pt(b));
  }
};
const circle = (u: Pen, cx: number, cy: number, rx: number, ry = rx) => { arc(u, cx, cy, rx, ry, 0, TAU, true); u.z(); };
const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [1 - x, y]);
const swap = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [y, x]);
// Deterministic "random" so a blob looks the same on every device and in the export.
const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rotate = (pts: Pt[], deg: number, s = 1): Pt[] => {
  const a = rad(deg), c = Math.cos(a), si = Math.sin(a);
  return pts.map(([x, y]) => [0.5 + s * ((x - 0.5) * c - (y - 0.5) * si), 0.5 + s * ((x - 0.5) * si + (y - 0.5) * c)]);
};

// Rounded rectangle in real pixels (corner radius r px); optional tail points (px) along the bottom.
const rounded = (p: PathSink, w: number, h: number, r: number, tail: Pt[] = []) => {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  p.moveTo(r, 0);
  p.lineTo(w - r, 0);
  p.quadraticCurveTo(w, 0, w, r);
  p.lineTo(w, h - r);
  p.quadraticCurveTo(w, h, w - r, h);
  tail.forEach(([x, y]) => p.lineTo(x, y));
  p.lineTo(r, h);
  p.quadraticCurveTo(0, h, 0, h - r);
  p.lineTo(0, r);
  p.quadraticCurveTo(0, 0, r, 0);
  p.closePath();
};

const PLUS: Pt[] = [[0.35, 0], [0.65, 0], [0.65, 0.35], [1, 0.35], [1, 0.65], [0.65, 0.65], [0.65, 1], [0.35, 1], [0.35, 0.65], [0, 0.65], [0, 0.35], [0.35, 0.35]];
const ARROW: Pt[] = [[0, 0.32], [0.6, 0.32], [0.6, 0], [1, 0.5], [0.6, 1], [0.6, 0.68], [0, 0.68]];
const ARROW2: Pt[] = [[0, 0.5], [0.3, 0], [0.3, 0.32], [0.7, 0.32], [0.7, 0], [1, 0.5], [0.7, 1], [0.7, 0.68], [0.3, 0.68], [0.3, 1]];
const CHEVRON: Pt[] = [[0, 0], [0.55, 0], [1, 0.5], [0.55, 1], [0, 1], [0.45, 0.5]];
const star = (n: number, inner: number) => radial(2 * n, i => (i % 2 ? inner : 0.5));
const polygon = (n: number) => radial(n, () => 0.5, n % 2 ? -Math.PI / 2 : -Math.PI / 2 + Math.PI / n);
const blob = (seed: number, n = 8) => { const r = rng(seed * 7919); return radial(n, () => 0.34 + 0.16 * r(), r() * TAU); };
const gear = (n: number, ri = 0.4): Pt[] => {
  const step = TAU / n, out: Pt[] = [], P = (r: number, a: number): Pt => [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
  for (let k = 0; k < n; k++) { const a = k * step; out.push(P(ri, a), P(0.5, a + step * 0.1), P(0.5, a + step * 0.4), P(ri, a + step * 0.5)); }
  return out;
};
// Round petals: one cubic per petal from valley to valley, bulging out to radius 0.5.
const flower = (n: number, inner: number): Def['draw'] => u => {
  const step = TAU / n, off = step * 0.32, cr = (0.5 - 0.25 * inner) / (0.75 * Math.cos(off));
  const P = (r: number, a: number): Pt => [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + k * step, v0 = P(inner, a - step / 2), v1 = P(inner, a + step / 2);
    if (!k) u.m(...v0);
    u.c(...P(cr, a - off), ...P(cr, a + off), ...v1);
  }
  u.z();
};
const edge = (u: Pen, n: number, top: (t: number) => number, bottom: (t: number) => number) => {
  u.m(0, top(0));
  for (let i = 1; i <= n; i++) u.l(i / n, top(i / n));
  for (let i = n; i >= 0; i--) u.l(i / n, bottom(i / n));
  u.z();
};

// Stamp: round bites all along the edge. Bites stay round whatever the box's proportions.
const perforated = (u: Pen, n: number) => {
  const rx = 0.3 / n, ry = rx / u.k, m = Math.max(2, Math.round(n * u.k)), ryv = 0.3 / m, rxv = ryv * u.k;
  u.m(0, 0);
  for (let i = 0; i < n; i++) arc(u, (i + 0.5) / n, 0, rx, ry, Math.PI, 0);
  u.l(1, 0);
  for (let j = 0; j < m; j++) arc(u, 1, (j + 0.5) / m, rxv, ryv, -Math.PI / 2, -Math.PI * 1.5);
  u.l(1, 1);
  for (let i = n - 1; i >= 0; i--) arc(u, (i + 0.5) / n, 1, rx, ry, 0, -Math.PI);
  u.l(0, 1);
  for (let j = m - 1; j >= 0; j--) arc(u, 0, (j + 0.5) / m, rxv, ryv, Math.PI / 2, -Math.PI / 2);
  u.z();
};

type Group = 'Dasar' | 'Poligon' | 'Bintang & lencana' | 'Bunga & gerigi' | 'Blob' | 'Panah' | 'Gelembung' | 'Simbol' | 'Label & tepi';
export const SHAPE_GROUPS: Group[] = ['Dasar', 'Poligon', 'Bintang & lencana', 'Bunga & gerigi', 'Blob', 'Panah', 'Gelembung', 'Simbol', 'Label & tepi'];

interface Def { label: string; group: Group; aspect?: number; draw: (u: Pen, p: PathSink, w: number, h: number, r: number) => void }
const P = (pts: Pt[]): Def['draw'] => u => poly(u, pts);
const S = (pts: Pt[]): Def['draw'] => u => smooth(u, pts);

const DEFS: Record<ShapeKind, Def> = {
  // Dasar
  rect: { label: 'Kotak', group: 'Dasar', aspect: 4 / 3, draw: (_, p, w, h, r) => rounded(p, w, h, r) },
  ellipse: { label: 'Lingkaran', group: 'Dasar', draw: u => circle(u, 0.5, 0.5, 0.5) },
  semicircle: { label: 'Setengah lingkaran', group: 'Dasar', aspect: 2, draw: u => { arc(u, 0.5, 1, 0.5, 1, Math.PI, TAU, true); u.z(); } },
  quarter: { label: 'Seperempat', group: 'Dasar', draw: u => { u.m(0, 1); arc(u, 0, 1, 1, 1, -Math.PI / 2, 0); u.z(); } },
  arch: { label: 'Lengkung', group: 'Dasar', aspect: 3 / 4, draw: u => { const ry = Math.min(1, 0.5 / u.k); u.m(0, 1); arc(u, 0.5, ry, 0.5, ry, Math.PI, TAU); u.l(1, 1); u.z(); } },
  egg: { label: 'Telur', group: 'Dasar', aspect: 4 / 5, draw: u => { u.m(0.5, 0); u.c(0.82, 0, 1, 0.5, 1, 0.66); u.c(1, 0.88, 0.78, 1, 0.5, 1); u.c(0.22, 1, 0, 0.88, 0, 0.66); u.c(0, 0.5, 0.18, 0, 0.5, 0); u.z(); } },
  triangle: { label: 'Segitiga', group: 'Dasar', aspect: 1.1, draw: P([[0.5, 0], [1, 1], [0, 1]]) },
  'right-triangle': { label: 'Segitiga siku', group: 'Dasar', draw: P([[0, 0], [1, 1], [0, 1]]) },
  parallelogram: { label: 'Jajar genjang', group: 'Dasar', aspect: 1.6, draw: P([[0.22, 0], [1, 0], [0.78, 1], [0, 1]]) },
  trapezoid: { label: 'Trapesium', group: 'Dasar', aspect: 1.5, draw: P([[0.2, 0], [0.8, 0], [1, 1], [0, 1]]) },
  'trapezoid-down': { label: 'Trapesium terbalik', group: 'Dasar', aspect: 1.5, draw: P([[0, 0], [1, 0], [0.8, 1], [0.2, 1]]) },
  diamond: { label: 'Belah ketupat', group: 'Dasar', draw: P([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]) },
  kite: { label: 'Layang-layang', group: 'Dasar', aspect: 0.75, draw: P([[0.5, 0], [1, 0.35], [0.5, 1], [0, 0.35]]) },
  plus: { label: 'Plus', group: 'Dasar', draw: P(PLUS) },
  cross: { label: 'Silang', group: 'Dasar', draw: P(rotate(PLUS, 45, 0.92)) },
  // Poligon
  pentagon: { label: 'Segi lima', group: 'Poligon', draw: P(polygon(5)) },
  hexagon: { label: 'Segi enam', group: 'Poligon', aspect: 1.15, draw: P([[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]]) },
  heptagon: { label: 'Segi tujuh', group: 'Poligon', draw: P(polygon(7)) },
  octagon: { label: 'Segi delapan', group: 'Poligon', draw: P(polygon(8)) },
  nonagon: { label: 'Segi sembilan', group: 'Poligon', draw: P(polygon(9)) },
  decagon: { label: 'Segi sepuluh', group: 'Poligon', draw: P(polygon(10)) },
  dodecagon: { label: 'Segi dua belas', group: 'Poligon', draw: P(polygon(12)) },
  'hexagon-tall': { label: 'Segi enam tegak', group: 'Poligon', aspect: 0.87, draw: P(swap([[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]])) },
  // Bintang & lencana
  star: { label: 'Bintang', group: 'Bintang & lencana', draw: P(star(5, 0.2)) },
  'star-4': { label: 'Bintang 4', group: 'Bintang & lencana', draw: P(star(4, 0.18)) },
  'star-6': { label: 'Bintang 6', group: 'Bintang & lencana', draw: P(star(6, 0.27)) },
  'star-7': { label: 'Bintang 7', group: 'Bintang & lencana', draw: P(star(7, 0.27)) },
  'star-8': { label: 'Bintang 8', group: 'Bintang & lencana', draw: P(star(8, 0.3)) },
  'star-10': { label: 'Bintang 10', group: 'Bintang & lencana', draw: P(star(10, 0.33)) },
  'star-12': { label: 'Bintang 12', group: 'Bintang & lencana', draw: P(star(12, 0.36)) },
  'star-fat': { label: 'Bintang gendut', group: 'Bintang & lencana', draw: P(star(5, 0.32)) },
  'star-round': { label: 'Bintang bulat', group: 'Bintang & lencana', draw: S(star(5, 0.26)) },
  'star-thin': { label: 'Bintang tajam', group: 'Bintang & lencana', draw: P(star(5, 0.12)) },
  sparkle: { label: 'Kilau', group: 'Bintang & lencana', draw: u => { u.m(0.5, 0); u.q(0.56, 0.44, 1, 0.5); u.q(0.56, 0.56, 0.5, 1); u.q(0.44, 0.56, 0, 0.5); u.q(0.44, 0.44, 0.5, 0); u.z(); } },
  'burst-12': { label: 'Ledakan 12', group: 'Bintang & lencana', draw: P(star(12, 0.4)) },
  'burst-16': { label: 'Ledakan 16', group: 'Bintang & lencana', draw: P(star(16, 0.42)) },
  'burst-20': { label: 'Lencana diskon', group: 'Bintang & lencana', draw: P(star(20, 0.44)) },
  'burst-24': { label: 'Segel', group: 'Bintang & lencana', draw: P(star(24, 0.45)) },
  'burst-32': { label: 'Segel halus', group: 'Bintang & lencana', draw: P(star(32, 0.46)) },
  'burst-wild': { label: 'Ledakan liar', group: 'Bintang & lencana', draw: u => { const r = rng(42); poly(u, radial(22, i => (i % 2 ? 0.26 + 0.08 * r() : 0.42 + 0.08 * r()))); } },
  // Bunga & gerigi
  'flower-4': { label: 'Bunga 4', group: 'Bunga & gerigi', draw: flower(4, 0.20) },
  'flower-5': { label: 'Bunga 5', group: 'Bunga & gerigi', draw: flower(5, 0.22) },
  'flower-6': { label: 'Bunga 6', group: 'Bunga & gerigi', draw: flower(6, 0.26) },
  'flower-8': { label: 'Bunga 8', group: 'Bunga & gerigi', draw: flower(8, 0.30) },
  'flower-10': { label: 'Bunga 10', group: 'Bunga & gerigi', draw: flower(10, 0.34) },
  'flower-12': { label: 'Bunga 12', group: 'Bunga & gerigi', draw: flower(12, 0.36) },
  'scallop-16': { label: 'Renda', group: 'Bunga & gerigi', draw: flower(16, 0.43) },
  'scallop-24': { label: 'Renda halus', group: 'Bunga & gerigi', draw: flower(24, 0.45) },
  'gear-8': { label: 'Gerigi', group: 'Bunga & gerigi', draw: P(gear(8)) },
  'gear-12': { label: 'Gerigi rapat', group: 'Bunga & gerigi', draw: P(gear(12, 0.42)) },
  'gear-6': { label: 'Gerigi besar', group: 'Bunga & gerigi', draw: P(gear(6, 0.36)) },
  clover: { label: 'Semanggi', group: 'Bunga & gerigi', draw: flower(3, 0.1) },
  'clover-4': { label: 'Semanggi 4', group: 'Bunga & gerigi', draw: flower(4, 0.1) },
  // Blob
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`blob-${i + 1}`, { label: `Blob ${i + 1}`, group: 'Blob' as Group, aspect: [1, 1.2, 0.85, 1.1][i % 4], draw: S(blob(i + 1, 6 + (i % 4))) }])),
  // Panah
  arrow: { label: 'Panah kanan', group: 'Panah', aspect: 1.9, draw: P(ARROW) },
  'arrow-left': { label: 'Panah kiri', group: 'Panah', aspect: 1.9, draw: P(mirror(ARROW)) },
  'arrow-up': { label: 'Panah atas', group: 'Panah', aspect: 1 / 1.9, draw: P(swap(mirror(ARROW))) },
  'arrow-down': { label: 'Panah bawah', group: 'Panah', aspect: 1 / 1.9, draw: P(swap(ARROW)) },
  'arrow-both': { label: 'Panah dua arah', group: 'Panah', aspect: 2.2, draw: P(ARROW2) },
  'arrow-vert': { label: 'Panah atas-bawah', group: 'Panah', aspect: 1 / 2.2, draw: P(swap(ARROW2)) },
  'arrow-thin': { label: 'Panah ramping', group: 'Panah', aspect: 3, draw: P([[0, 0.42], [0.8, 0.42], [0.8, 0.2], [1, 0.5], [0.8, 0.8], [0.8, 0.58], [0, 0.58]]) },
  chevron: { label: 'Chevron', group: 'Panah', aspect: 0.9, draw: P(CHEVRON) },
  'chevron-left': { label: 'Chevron kiri', group: 'Panah', aspect: 0.9, draw: P(mirror(CHEVRON)) },
  'tag-arrow': { label: 'Panah label', group: 'Panah', aspect: 2.2, draw: P([[0, 0], [0.78, 0], [1, 0.5], [0.78, 1], [0, 1]]) },
  // Gelembung
  bubble: { label: 'Gelembung', group: 'Gelembung', aspect: 1.35, draw: (_, p, w, h) => { const bh = h * 0.8; rounded(p, w, bh, Math.min(w, bh) * 0.25, [[w * 0.42, bh], [w * 0.2, h], [w * 0.24, bh]]); } },
  'bubble-right': { label: 'Gelembung kanan', group: 'Gelembung', aspect: 1.35, draw: (_, p, w, h) => { const bh = h * 0.8; rounded(p, w, bh, Math.min(w, bh) * 0.25, [[w * 0.76, bh], [w * 0.8, h], [w * 0.58, bh]]); } },
  'bubble-square': { label: 'Gelembung kotak', group: 'Gelembung', aspect: 1.35, draw: (_, p, w, h) => { const bh = h * 0.8; rounded(p, w, bh, Math.min(w, bh) * 0.06, [[w * 0.55, bh], [w * 0.5, h], [w * 0.4, bh]]); } },
  'bubble-round': { label: 'Gelembung bulat', group: 'Gelembung', aspect: 1.2, draw: u => { arc(u, 0.5, 0.42, 0.5, 0.42, rad(125), rad(460), true); u.l(0.18, 1); u.z(); } },
  'bubble-think': { label: 'Gelembung pikiran', group: 'Gelembung', aspect: 1.2, draw: u => {
    smooth(u, radial(14, i => (i % 2 ? 0.36 : 0.42)).map(([x, y]) => [x, y * 0.78]));
    circle(u, 0.2, 0.84, 0.07, 0.07 / u.k); circle(u, 0.1, 0.95, 0.04, 0.04 / u.k);
  } },
  'bubble-shout': { label: 'Gelembung teriak', group: 'Gelembung', aspect: 1.2, draw: u => { const r = rng(7); poly(u, radial(18, i => (i === 6 ? 0.62 : i % 2 ? 0.34 + 0.05 * r() : 0.45 + 0.05 * r())).map(([x, y]) => [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))])); } },
  // Simbol
  heart: { label: 'Hati', group: 'Simbol', aspect: 1.1, draw: u => {
    u.m(0.5, 0.22); u.c(0.5, 0.08, 0.38, 0, 0.26, 0); u.c(0.1, 0, 0, 0.13, 0, 0.3); u.c(0, 0.58, 0.3, 0.78, 0.5, 1);
    u.c(0.7, 0.78, 1, 0.58, 1, 0.3); u.c(1, 0.13, 0.9, 0, 0.74, 0); u.c(0.62, 0, 0.5, 0.08, 0.5, 0.22); u.z();
  } },
  drop: { label: 'Tetes', group: 'Simbol', aspect: 0.75, draw: u => { u.m(0.5, 0); u.c(0.5, 0, 1, 0.5, 1, 0.7); u.c(1, 0.88, 0.78, 1, 0.5, 1); u.c(0.22, 1, 0, 0.88, 0, 0.7); u.c(0, 0.5, 0.5, 0, 0.5, 0); u.z(); } },
  leaf: { label: 'Daun', group: 'Simbol', draw: u => { u.m(0, 1); u.c(0, 0.4, 0.4, 0, 1, 0); u.c(1, 0.6, 0.6, 1, 0, 1); u.z(); } },
  cloud: { label: 'Awan', group: 'Simbol', aspect: 1.5, draw: u => {
    u.m(0.2, 0.96); u.c(0.04, 0.96, 0, 0.72, 0.14, 0.62); u.c(0.1, 0.4, 0.3, 0.3, 0.42, 0.38); u.c(0.46, 0.06, 0.84, 0.06, 0.82, 0.4);
    u.c(0.98, 0.42, 1, 0.62, 0.96, 0.74); u.c(1, 0.92, 0.9, 0.96, 0.8, 0.96); u.z();
  } },
  moon: { label: 'Bulan sabit', group: 'Simbol', draw: u => {
    const A = rad(-60), B = rad(60), cx2 = 0.78;
    const ax = 0.5 + 0.5 * Math.cos(A), ay = 0.5 + 0.5 * Math.sin(A), r2 = Math.hypot(ax - cx2, ay - 0.5);
    arc(u, 0.5, 0.5, 0.5, 0.5, A, B - TAU, true);
    arc(u, cx2, 0.5, r2, r2, Math.atan2(0.5 + 0.5 * Math.sin(B) - 0.5, 0.5 + 0.5 * Math.cos(B) - cx2), Math.atan2(ay - 0.5, ax - cx2) + TAU);
    u.z();
  } },
  lightning: { label: 'Petir', group: 'Simbol', aspect: 0.7, draw: P([[0.6, 0], [0.12, 0.56], [0.46, 0.56], [0.34, 1], [0.88, 0.4], [0.54, 0.4], [0.76, 0]]) },
  shield: { label: 'Perisai', group: 'Simbol', aspect: 0.85, draw: u => { u.m(0.5, 0); u.l(1, 0.12); u.c(1, 0.6, 0.8, 0.85, 0.5, 1); u.c(0.2, 0.85, 0, 0.6, 0, 0.12); u.z(); } },
  house: { label: 'Rumah', group: 'Simbol', draw: P([[0.5, 0], [1, 0.45], [0.86, 0.45], [0.86, 1], [0.14, 1], [0.14, 0.45], [0, 0.45]]) },
  crown: { label: 'Mahkota', group: 'Simbol', aspect: 1.3, draw: P([[0, 0.2], [0.25, 0.55], [0.5, 0.05], [0.75, 0.55], [1, 0.2], [0.9, 1], [0.1, 1]]) },
  gem: { label: 'Permata', group: 'Simbol', aspect: 1.2, draw: P([[0.2, 0], [0.8, 0], [1, 0.32], [0.5, 1], [0, 0.32]]) },
  bell: { label: 'Lonceng', group: 'Simbol', aspect: 0.9, draw: u => { u.m(0.5, 0); u.c(0.78, 0, 0.84, 0.3, 0.84, 0.55); u.c(0.84, 0.7, 0.92, 0.78, 1, 0.84); u.l(1, 0.9); u.l(0, 0.9); u.l(0, 0.84); u.c(0.08, 0.78, 0.16, 0.7, 0.16, 0.55); u.c(0.16, 0.3, 0.22, 0, 0.5, 0); u.z(); circle(u, 0.5, 0.94, 0.08, 0.06); } },
  pin: { label: 'Penanda lokasi', group: 'Simbol', aspect: 0.75, draw: u => { arc(u, 0.5, 0.38, 0.5, 0.38, rad(150), rad(390), true); u.l(0.5, 1); u.z(); } },
  // Label & tepi
  tag: { label: 'Label harga', group: 'Label & tepi', aspect: 1.8, draw: P([[0, 0.5], [0.22, 0], [1, 0], [1, 1], [0.22, 1]]) },
  ticket: { label: 'Tiket', group: 'Label & tepi', aspect: 2, draw: u => {
    const nr = 0.16, nx = nr * u.k;
    u.m(0, 0); u.l(1, 0); u.l(1, 0.5 - nr); arc(u, 1, 0.5, nx, nr, -Math.PI / 2, -Math.PI * 1.5); u.l(1, 1); u.l(0, 1);
    u.l(0, 0.5 + nr); arc(u, 0, 0.5, nx, nr, Math.PI / 2, -Math.PI / 2); u.z();
  } },
  bookmark: { label: 'Pembatas buku', group: 'Label & tepi', aspect: 0.6, draw: P([[0, 0], [1, 0], [1, 1], [0.5, 0.76], [0, 1]]) },
  ribbon: { label: 'Pita', group: 'Label & tepi', aspect: 3.2, draw: P([[0, 0], [1, 0], [0.9, 0.5], [1, 1], [0, 1], [0.1, 0.5]]) },
  flag: { label: 'Bendera', group: 'Label & tepi', aspect: 1.5, draw: u => { u.m(0, 0.12); u.c(0.33, 0, 0.66, 0.24, 1, 0.12); u.l(1, 0.88); u.c(0.66, 1, 0.33, 0.76, 0, 0.88); u.z(); } },
  wavy: { label: 'Kotak bergelombang', group: 'Label & tepi', aspect: 1.5, draw: u => {
    const n = 4; u.m(0, 0.08);
    for (let i = 0; i < n; i++) u.q((i + 0.5) / n, i % 2 ? 0.16 : 0, (i + 1) / n, 0.08);
    u.l(1, 0.92);
    for (let i = n; i > 0; i--) u.q((i - 0.5) / n, i % 2 ? 0.84 : 1, (i - 1) / n, 0.92);
    u.z();
  } },
  zigzag: { label: 'Tepi gerigi', group: 'Label & tepi', aspect: 1.5, draw: u => edge(u, 20, t => (Math.round(t * 20) % 2 ? 0 : 0.06), t => (Math.round(t * 20) % 2 ? 1 : 0.94)) },
  torn: { label: 'Kertas sobek', group: 'Label & tepi', aspect: 1.4, draw: u => { const r = rng(99); edge(u, 24, () => 0, () => 0.86 + 0.14 * r()); } },
  stamp: { label: 'Perangko', group: 'Label & tepi', aspect: 0.8, draw: u => perforated(u, 8) },
  frame: { label: 'Sudut terpotong', group: 'Label & tepi', aspect: 1.3, draw: P([[0.1, 0], [0.9, 0], [1, 0.12], [1, 0.88], [0.9, 1], [0.1, 1], [0, 0.88], [0, 0.12]]) },
  sticky: { label: 'Kertas tempel', group: 'Label & tepi', draw: P([[0, 0], [1, 0], [1, 0.8], [0.8, 1], [0, 1]]) },
};
const FALLBACK = DEFS.rect;
export function tracePath(p: PathSink, kind: ShapeKind, w: number, h: number, r = 0): void {
  (DEFS[kind] ?? FALLBACK).draw(pen(p, w, h), p, w, h, r);
}

export function svgPath(kind: ShapeKind, w: number, h: number, r = 0): string {
  const n = (v: number) => String(Math.round(v * 100) / 100);
  let d = '';
  tracePath({
    moveTo: (x, y) => { d += `M${n(x)} ${n(y)}`; },
    lineTo: (x, y) => { d += `L${n(x)} ${n(y)}`; },
    quadraticCurveTo: (a, b, x, y) => { d += `Q${n(a)} ${n(b)} ${n(x)} ${n(y)}`; },
    bezierCurveTo: (a, b, c, e, x, y) => { d += `C${n(a)} ${n(b)} ${n(c)} ${n(e)} ${n(x)} ${n(y)}`; },
    closePath: () => { d += 'Z'; },
  }, kind, w, h, r);
  return d;
}

// What the "Bentuk" picker offers: every shape at a sensible size, plus a few rect variants.
export interface ShapePreset { label: string; kind: ShapeKind; group: Group; w: number; h: number; r?: number }
const size = (aspect = 1) => (aspect >= 1 ? { w: 560, h: Math.round(560 / aspect) } : { w: Math.round(560 * aspect), h: 560 });
export const SHAPE_PRESETS: ShapePreset[] = [
  ...Object.entries(DEFS).map(([kind, d]) => ({ label: d.label, kind, group: d.group, ...size(d.aspect) })),
  { label: 'Kotak bulat', kind: 'rect', group: 'Dasar', ...size(4 / 3), r: 70 },
  { label: 'Pil', kind: 'rect', group: 'Dasar', ...size(2.4), r: 9999 },
  { label: 'Garis', kind: 'rect', group: 'Dasar', w: 700, h: 16, r: 8 },
];
export const SHAPE_KINDS = Object.keys(DEFS);
