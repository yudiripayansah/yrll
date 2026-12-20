// Illustrated placeholders for empty template slots: they hint what photo fits
// there, and a panorama scene spanning several slides shows the seamless effect.
// Drawn with plain canvas calls (no stock photos to license or download).

export const SCENES = [
  'sunset', 'beach', 'mountain', 'city', 'food', 'portrait', 'flowers', 'cafe', 'night', 'forest',
  'product', 'shoe', 'shirt', 'figure', 'cake', 'pet', 'gym', 'movie', 'grad', 'chart', 'couple', 'friends', 'kid',
] as const;
export type Scene = (typeof SCENES)[number];

type Ctx = CanvasRenderingContext2D;

const grad = (c: Ctx, y0: number, y1: number, stops: string[]) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
};
const rect = (c: Ctx, fill: string | CanvasGradient, x: number, y: number, w: number, h: number) => {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
};
const circle = (c: Ctx, fill: string, x: number, y: number, r: number) => {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};
// Rolling ridge line across the full width (deterministic, no randomness).
const ridge = (c: Ctx, fill: string, w: number, h: number, base: number, amp: number, freq: number, phase: number) => {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, h);
  for (let x = 0; x <= w; x += w / 200) {
    const t = (x / w) * freq + phase;
    c.lineTo(x, base - amp * (Math.sin(t * 6.283) * 0.6 + Math.sin(t * 15.7 + 1) * 0.25 + Math.sin(t * 37 + 2) * 0.15));
  }
  c.lineTo(w, h);
  c.closePath();
  c.fill();
};

const poly = (c: Ctx, fill: string, pts: number[]) => {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
};
const rrect = (c: Ctx, fill: string, x: number, y: number, w: number, h: number, r: number) => {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
const heart = (c: Ctx, fill: string, x: number, y: number, s: number) => {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(x, y + s * 0.3);
  c.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  c.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  c.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  c.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  c.fill();
};
// Soft studio backdrop + floor shadow used by the product-style scenes.
const studio = (c: Ctx, w: number, h: number, top: string, bottom: string) => {
  rect(c, grad(c, 0, h, [top, bottom]), 0, 0, w, h);
  c.fillStyle = 'rgba(0,0,0,0.12)';
  c.beginPath();
  c.ellipse(w / 2, h * 0.8, Math.min(w, h) * 0.3, Math.min(w, h) * 0.05, 0, 0, Math.PI * 2);
  c.fill();
};

const draw: Record<Scene, (c: Ctx, w: number, h: number) => void> = {
  sunset(c, w, h) {
    rect(c, grad(c, 0, h, ['#2b1055', '#d53369', '#fd8d3c', '#ffd166']), 0, 0, w, h);
    circle(c, '#fff3c4', w * 0.5, h * 0.62, Math.min(w, h) * 0.16);
    ridge(c, '#5b2a6e', w, h, h * 0.7, h * 0.08, Math.max(1, w / h), 0.1);
    ridge(c, '#2d1b3d', w, h, h * 0.82, h * 0.06, Math.max(1, w / h) * 1.7, 0.4);
  },
  beach(c, w, h) {
    rect(c, grad(c, 0, h * 0.55, ['#4fc3f7', '#b3e5fc']), 0, 0, w, h * 0.55);
    rect(c, grad(c, h * 0.55, h * 0.75, ['#0288d1', '#4dd0e1']), 0, h * 0.55, w, h * 0.2);
    rect(c, grad(c, h * 0.75, h, ['#ffe0b2', '#f6c28b']), 0, h * 0.75, w, h * 0.25);
    circle(c, '#fff59d', w * 0.8, h * 0.18, Math.min(w, h) * 0.08);
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = h * 0.006;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(0, h * (0.74 + i * 0.012));
      for (let x = 0; x <= w; x += w / 100) c.lineTo(x, h * (0.74 + i * 0.012) + Math.sin(x / (h * 0.05) + i) * h * 0.004);
      c.stroke();
    }
  },
  mountain(c, w, h) {
    rect(c, grad(c, 0, h, ['#a1c4fd', '#c2e9fb', '#e0f7fa']), 0, 0, w, h);
    ridge(c, '#90a4ae', w, h, h * 0.5, h * 0.18, Math.max(1, w / h) * 0.8, 0.2);
    ridge(c, '#607d8b', w, h, h * 0.62, h * 0.14, Math.max(1, w / h) * 1.3, 0.7);
    ridge(c, '#2e7d32', w, h, h * 0.8, h * 0.06, Math.max(1, w / h) * 2, 0.3);
  },
  city(c, w, h) {
    rect(c, grad(c, 0, h, ['#ff9a8b', '#ff6a88', '#ff99ac']), 0, 0, w, h);
    const n = Math.max(6, Math.round((w / h) * 9));
    for (let i = 0; i < n; i++) {
      const bw = w / n, bh = h * (0.3 + ((i * 37) % 10) / 22);
      rect(c, i % 2 ? '#3d2c5e' : '#2a1f45', i * bw, h - bh, bw * 0.92, bh);
      c.fillStyle = 'rgba(255,214,102,0.8)';
      for (let y = h - bh + bw * 0.2; y < h - bw * 0.2; y += bw * 0.35)
        for (let x = i * bw + bw * 0.15; x < i * bw + bw * 0.8; x += bw * 0.3) if ((x + y) % 3 > 1) c.fillRect(x, y, bw * 0.12, bw * 0.15);
    }
  },
  food(c, w, h) {
    rect(c, '#f3e5d8', 0, 0, w, h);
    const r = Math.min(w, h) * 0.32;
    circle(c, '#ffffff', w / 2, h / 2, r);
    circle(c, '#f5f5f5', w / 2, h / 2, r * 0.8);
    circle(c, '#e76f51', w / 2 - r * 0.25, h / 2 - r * 0.1, r * 0.28);
    circle(c, '#2a9d8f', w / 2 + r * 0.25, h / 2 + r * 0.05, r * 0.24);
    circle(c, '#e9c46a', w / 2, h / 2 + r * 0.32, r * 0.2);
  },
  portrait(c, w, h) {
    rect(c, grad(c, 0, h, ['#fbc2eb', '#a6c1ee']), 0, 0, w, h);
    const s = Math.min(w, h);
    circle(c, '#ffffffcc', w / 2, h * 0.42, s * 0.18);
    c.fillStyle = '#ffffffcc';
    c.beginPath();
    c.ellipse(w / 2, h * 0.42 + s * 0.48, s * 0.32, s * 0.26, 0, Math.PI, 0);
    c.fill();
  },
  flowers(c, w, h) {
    rect(c, grad(c, 0, h, ['#fff1eb', '#ace0f9']), 0, 0, w, h);
    const s = Math.min(w, h) * 0.07, cols = ['#ff6b9d', '#ffd93d', '#c77dff', '#ff8fab'];
    for (let i = 0; i < Math.max(8, (w / h) * 10); i++) {
      const x = ((i * 0.618) % 1) * w, y = h * (0.35 + ((i * 0.37) % 1) * 0.55);
      for (let p = 0; p < 5; p++) circle(c, cols[i % 4], x + Math.cos(p * 1.257) * s, y + Math.sin(p * 1.257) * s, s * 0.7);
      circle(c, '#fff3b0', x, y, s * 0.5);
    }
  },
  cafe(c, w, h) {
    rect(c, grad(c, 0, h, ['#d7ccc8', '#a1887f']), 0, 0, w, h);
    const s = Math.min(w, h);
    c.fillStyle = '#ffffff';
    c.fillRect(w / 2 - s * 0.16, h * 0.42, s * 0.32, s * 0.3);
    c.strokeStyle = '#ffffff';
    c.lineWidth = s * 0.035;
    c.beginPath();
    c.arc(w / 2 + s * 0.2, h * 0.42 + s * 0.13, s * 0.07, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    circle(c, '#6d4c41', w / 2, h * 0.43, s * 0.15);
  },
  night(c, w, h) {
    rect(c, grad(c, 0, h, ['#0f2027', '#203a43', '#2c5364']), 0, 0, w, h);
    for (let i = 0; i < (w / h) * 60; i++) circle(c, '#ffffffaa', ((i * 0.618) % 1) * w, ((i * 0.414) % 1) * h * 0.7, Math.min(w, h) * 0.004);
    circle(c, '#fdf6e3', w * 0.75, h * 0.25, Math.min(w, h) * 0.08);
    ridge(c, '#0b1418', w, h, h * 0.85, h * 0.05, Math.max(1, w / h) * 1.5, 0.5);
  },
  forest(c, w, h) {
    rect(c, grad(c, 0, h, ['#d4fc79', '#96e6a1']), 0, 0, w, h);
    const n = Math.max(5, Math.round((w / h) * 7));
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * (w / n), th = h * (0.45 + ((i * 29) % 10) / 40);
      c.fillStyle = i % 2 ? '#2d6a4f' : '#40916c';
      c.beginPath();
      c.moveTo(x, h - th);
      c.lineTo(x - (w / n) * 0.45, h * 0.92);
      c.lineTo(x + (w / n) * 0.45, h * 0.92);
      c.fill();
    }
    rect(c, '#1b4332', 0, h * 0.92, w, h * 0.08);
  },
  product(c, w, h) {
    studio(c, w, h, '#e3f2fd', '#bbdefb');
    const s = Math.min(w, h);
    rrect(c, '#ffffff', w / 2 - s * 0.14, h * 0.3, s * 0.28, s * 0.46, s * 0.04);
    rrect(c, '#90caf9', w / 2 - s * 0.14, h * 0.42, s * 0.28, s * 0.12, 0);
    rrect(c, '#1e88e5', w / 2 - s * 0.05, h * 0.24, s * 0.1, s * 0.07, s * 0.02);
  },
  shoe(c, w, h) {
    studio(c, w, h, '#fff3e0', '#ffe0b2');
    const s = Math.min(w, h) * 0.5, x = w / 2 - s * 0.6, y = h * 0.5;
    poly(c, '#ff5722', [x, y + s * 0.5, x, y + s * 0.15, x + s * 0.35, y, x + s * 0.55, y + s * 0.2, x + s * 1.1, y + s * 0.3, x + s * 1.2, y + s * 0.5]);
    rect(c, '#ffffff', x - s * 0.02, y + s * 0.5, s * 1.24, s * 0.12);
    c.strokeStyle = '#ffffff';
    c.lineWidth = s * 0.03;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x + s * (0.3 + i * 0.08), y + s * 0.08); c.lineTo(x + s * (0.42 + i * 0.08), y + s * 0.2); c.stroke(); }
  },
  shirt(c, w, h) {
    studio(c, w, h, '#fce4ec', '#f8bbd0');
    const s = Math.min(w, h) * 0.55, x = w / 2, y = h * 0.25;
    poly(c, '#ffffff', [x - s * 0.2, y, x - s * 0.55, y + s * 0.15, x - s * 0.45, y + s * 0.4, x - s * 0.32, y + s * 0.33, x - s * 0.32, y + s * 1.0,
      x + s * 0.32, y + s * 1.0, x + s * 0.32, y + s * 0.33, x + s * 0.45, y + s * 0.4, x + s * 0.55, y + s * 0.15, x + s * 0.2, y]);
    c.fillStyle = '#f8bbd0';
    c.beginPath();
    c.ellipse(x, y, s * 0.14, s * 0.1, 0, 0, Math.PI);
    c.fill();
  },
  figure(c, w, h) {
    studio(c, w, h, '#263238', '#37474f');
    const s = Math.min(w, h) * 0.5, x = w / 2, y = h * 0.22;
    rrect(c, '#ffca28', x - s * 0.18, y, s * 0.36, s * 0.3, s * 0.06);
    rect(c, '#263238', x - s * 0.1, y + s * 0.1, s * 0.2, s * 0.06);
    rrect(c, '#e53935', x - s * 0.28, y + s * 0.34, s * 0.56, s * 0.5, s * 0.06);
    rrect(c, '#e53935', x - s * 0.48, y + s * 0.36, s * 0.16, s * 0.42, s * 0.06);
    rrect(c, '#e53935', x + s * 0.32, y + s * 0.2, s * 0.16, s * 0.42, s * 0.06);
    rrect(c, '#1e88e5', x - s * 0.26, y + s * 0.86, s * 0.22, s * 0.5, s * 0.05);
    rrect(c, '#1e88e5', x + s * 0.04, y + s * 0.86, s * 0.22, s * 0.5, s * 0.05);
  },
  cake(c, w, h) {
    rect(c, grad(c, 0, h, ['#ffe5ec', '#ffc2d1']), 0, 0, w, h);
    const s = Math.min(w, h) * 0.55, x = w / 2;
    rrect(c, '#ffffff', x - s * 0.5, h * 0.55, s, s * 0.35, s * 0.05);
    rrect(c, '#ff8fab', x - s * 0.5, h * 0.55, s, s * 0.08, s * 0.04);
    rrect(c, '#ffffff', x - s * 0.35, h * 0.55 - s * 0.28, s * 0.7, s * 0.3, s * 0.05);
    for (let i = -1; i <= 1; i++) {
      rect(c, '#7b2cbf', x + i * s * 0.18 - s * 0.015, h * 0.55 - s * 0.42, s * 0.03, s * 0.14);
      circle(c, '#ffb703', x + i * s * 0.18, h * 0.55 - s * 0.45, s * 0.03);
    }
    for (let i = 0; i < 30; i++) circle(c, ['#ff4d6d', '#ffd60a', '#4cc9f0', '#80ed99'][i % 4], ((i * 0.618) % 1) * w, ((i * 0.37) % 1) * h * 0.45, Math.min(w, h) * 0.01);
  },
  pet(c, w, h) {
    rect(c, grad(c, 0, h, ['#fff7ed', '#fed7aa']), 0, 0, w, h);
    const s = Math.min(w, h) * 0.45, x = w / 2, y = h * 0.5;
    circle(c, '#fb923c', x, y, s * 0.4);
    poly(c, '#fb923c', [x - s * 0.38, y - s * 0.15, x - s * 0.3, y - s * 0.6, x - s * 0.05, y - s * 0.35]);
    poly(c, '#fb923c', [x + s * 0.38, y - s * 0.15, x + s * 0.3, y - s * 0.6, x + s * 0.05, y - s * 0.35]);
    circle(c, '#3b1d0b', x - s * 0.14, y - s * 0.05, s * 0.05);
    circle(c, '#3b1d0b', x + s * 0.14, y - s * 0.05, s * 0.05);
    circle(c, '#7c2d12', x, y + s * 0.08, s * 0.04);
  },
  gym(c, w, h) {
    rect(c, grad(c, 0, h, ['#1a1a1a', '#333333']), 0, 0, w, h);
    const s = Math.min(w, h) * 0.6, x = w / 2, y = h * 0.5;
    rect(c, '#bdbdbd', x - s * 0.4, y - s * 0.03, s * 0.8, s * 0.06);
    for (const d of [-1, 1]) {
      rrect(c, '#c6ff00', x + d * s * 0.42 - s * 0.06, y - s * 0.22, s * 0.12, s * 0.44, s * 0.03);
      rrect(c, '#9ccc00', x + d * s * 0.3 - s * 0.05, y - s * 0.16, s * 0.1, s * 0.32, s * 0.03);
    }
  },
  movie(c, w, h) {
    rect(c, grad(c, 0, h, ['#141414', '#2b2b2b']), 0, 0, w, h);
    const s = Math.min(w, h) * 0.5, x = w / 2 - s * 0.5, y = h * 0.4;
    rrect(c, '#f5f5f5', x, y, s, s * 0.62, s * 0.04);
    c.save();
    c.translate(x, y);
    c.rotate(-0.25);
    rrect(c, '#f5f5f5', 0, -s * 0.2, s, s * 0.16, s * 0.02);
    for (let i = 0; i < 5; i++) poly(c, '#141414', [s * (0.05 + i * 0.2), -s * 0.2, s * (0.15 + i * 0.2), -s * 0.2, s * (0.08 + i * 0.2), -s * 0.04, s * (-0.02 + i * 0.2), -s * 0.04]);
    c.restore();
    for (let i = 0; i < 5; i++) circle(c, '#f5c518', ((i * 0.618 + 0.1) % 1) * w, h * 0.15, Math.min(w, h) * 0.015);
  },
  grad(c, w, h) {
    rect(c, grad(c, 0, h, ['#dbeafe', '#bfdbfe']), 0, 0, w, h);
    const s = Math.min(w, h) * 0.6, x = w / 2, y = h * 0.42;
    poly(c, '#1e2a5a', [x - s * 0.5, y, x, y - s * 0.2, x + s * 0.5, y, x, y + s * 0.2]);
    rrect(c, '#1e2a5a', x - s * 0.25, y + s * 0.05, s * 0.5, s * 0.25, s * 0.05);
    c.strokeStyle = '#d4a017';
    c.lineWidth = s * 0.02;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * 0.4, y + s * 0.1); c.lineTo(x + s * 0.4, y + s * 0.35); c.stroke();
    circle(c, '#d4a017', x + s * 0.4, y + s * 0.37, s * 0.03);
  },
  chart(c, w, h) {
    rect(c, grad(c, 0, h, ['#eef2ff', '#e0e7ff']), 0, 0, w, h);
    const s = Math.min(w, h), n = 5, bw = (w * 0.7) / n;
    for (let i = 0; i < n; i++) rrect(c, i === n - 1 ? '#6366f1' : '#a5b4fc', w * 0.15 + i * bw + bw * 0.15, h * (0.75 - 0.1 * (i + 1)), bw * 0.7, h * 0.1 * (i + 1), s * 0.015);
    c.strokeStyle = '#111827';
    c.lineWidth = s * 0.012;
    c.beginPath(); c.moveTo(w * 0.12, h * 0.2); c.lineTo(w * 0.12, h * 0.76); c.lineTo(w * 0.88, h * 0.76); c.stroke();
  },
  couple(c, w, h) {
    rect(c, grad(c, 0, h, ['#ffd6e0', '#ffadc6']), 0, 0, w, h);
    const s = Math.min(w, h) * 0.32;
    heart(c, '#c9184a', w / 2 - s * 0.28, h / 2 - s * 0.5, s);
    heart(c, '#ff758f', w / 2 + s * 0.28, h / 2 - s * 0.35, s * 0.8);
  },
  friends(c, w, h) {
    rect(c, grad(c, 0, h, ['#d8f3dc', '#95d5b2']), 0, 0, w, h);
    const s = Math.min(w, h) * 0.13, cols = ['#ffb703', '#fb8500', '#219ebc', '#8338ec'];
    for (let i = 0; i < 4; i++) {
      const x = w / 2 + (i - 1.5) * s * 2.2;
      circle(c, cols[i], x, h * 0.45, s);
      c.fillStyle = cols[i];
      c.beginPath();
      c.ellipse(x, h * 0.45 + s * 2.3, s * 1.1, s * 1.1, 0, Math.PI, 0);
      c.fill();
    }
  },
  kid(c, w, h) {
    rect(c, grad(c, 0, h, ['#caf0f8', '#fff3b0']), 0, 0, w, h);
    const s = Math.min(w, h);
    for (const [x, y, col] of [[0.3, 0.3, '#ff595e'], [0.5, 0.22, '#ffca3a'], [0.7, 0.32, '#1982c4']] as const) {
      c.strokeStyle = '#555';
      c.lineWidth = s * 0.004;
      c.beginPath(); c.moveTo(w * x, h * y + s * 0.1); c.lineTo(w * 0.5, h * 0.85); c.stroke();
      c.fillStyle = col;
      c.beginPath(); c.ellipse(w * x, h * y, s * 0.08, s * 0.1, 0, 0, Math.PI * 2); c.fill();
    }
    rect(c, '#8ac926', 0, h * 0.85, w, h * 0.15);
  },
};

const cache = new Map<string, HTMLCanvasElement>();

// Cached low-res render (long side <= 1600 px) — it is only a placeholder.
export function sceneCanvas(scene: Scene, w: number, h: number): HTMLCanvasElement {
  const k = Math.min(1, 1600 / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
  const key = `${scene}:${cw}x${ch}`;
  let c = cache.get(key);
  if (!c) {
    c = Object.assign(document.createElement('canvas'), { width: cw, height: ch });
    draw[scene](c.getContext('2d')!, cw, ch);
    cache.set(key, c);
  }
  return c;
}
