// Illustrated placeholders for empty template slots: they hint what photo fits
// there, and a panorama scene spanning several slides shows the seamless effect.
// Drawn with plain canvas calls (no stock photos to license or download).

export const SCENES = ['sunset', 'beach', 'mountain', 'city', 'food', 'portrait', 'flowers', 'cafe', 'night', 'forest'] as const;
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
