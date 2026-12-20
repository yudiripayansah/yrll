import { newProject, uid, type Aspect, type PhotoLayer, type Project, type TextLayer } from './model';

type Spec = Omit<PhotoLayer, 'id'> | Omit<TextLayer, 'id'>;
export interface Template { name: string; aspect: Aspect; slides: number; background: string; layers: Spec[] }

const W = 1080; // slide width for every aspect
const slot = (x: number, y: number, width: number, height: number, rotation = 0): Spec =>
  ({ type: 'photo', blobId: '', x, y, width, height, rotation });
const txt = (text: string, x: number, y: number, width: number, fontSize: number, o: Partial<TextLayer> = {}): Spec =>
  ({ type: 'text', text, x, y, width, height: fontSize * 1.3, rotation: 0, fontFamily: 'system-ui', fontSize, fill: '#111111', align: 'center', ...o });
// Layers for slides from..to-1; f gets the slide's left edge and its index.
const each = (from: number, to: number, f: (x: number, i: number) => Spec[]) =>
  Array.from({ length: to - from }, (_, k) => f((from + k) * W, from + k)).flat();

const t = (name: string, aspect: Aspect, slides: number, background: string, layers: Spec[]): Template =>
  ({ name, aspect, slides, background, layers });

export const TEMPLATES: Template[] = [
  t('Panorama 3 slide', '4:5', 3, '#ffffff', [slot(0, 0, 3 * W, 1350)]),
  t('Panorama 5 slide', '4:5', 5, '#ffffff', [slot(0, 0, 5 * W, 1350)]),
  t('Panorama 10 slide', '4:5', 10, '#ffffff', [slot(0, 0, 10 * W, 1350)]),
  t('Photo dump 5', '4:5', 5, '#ffffff', each(0, 5, x => [slot(x, 0, W, 1350)])),
  t('Photo dump 10', '4:5', 10, '#ffffff', each(0, 10, x => [slot(x, 0, W, 1350)])),
  t('Judul + panorama', '4:5', 4, '#111111', [
    txt('JUDUL\nKAMU', 90, 470, 900, 170, { fill: '#ffffff', fontFamily: 'Impact', align: 'left' }),
    txt('geser →', 90, 1180, 900, 48, { fill: '#aaaaaa', align: 'left' }),
    slot(W, 0, 3 * W, 1350),
  ]),
  t('Travel diary', '4:5', 4, '#f4efe6', [
    slot(90, 140, 1500, 1000),
    txt('Day 1', 90, 1180, 800, 72, { fontFamily: 'Georgia', align: 'left' }),
    slot(1740, 380, 820, 820, 2),
    slot(2700, 120, 1200, 900, -2),
    txt('see you soon', 3330, 1120, 900, 72, { fontFamily: 'Georgia', align: 'right' }),
  ]),
  t('Grid 2×2', '4:5', 3, '#ffffff', each(0, 3, x => [
    slot(x + 20, 20, 510, 645), slot(x + 550, 20, 510, 645),
    slot(x + 20, 685, 510, 645), slot(x + 550, 685, 510, 645),
  ])),
  t('Kolase seamless', '4:5', 3, '#efe9e1', [
    slot(80, 120, 700, 900, -4), slot(820, 300, 600, 760, 3), slot(1500, 80, 640, 820, -2),
    slot(1980, 520, 700, 700, 4), slot(2600, 160, 560, 760, -3),
    txt('memories', 1500, 1080, 900, 110, { fontFamily: 'Georgia' }),
  ]),
  t('Before / After', '1:1', 2, '#ffffff', [
    slot(0, 0, W, 1080), slot(W, 0, W, 1080),
    txt('BEFORE', 40, 40, 400, 64, { fill: '#ffffff', fontFamily: 'Impact', align: 'left' }),
    txt('AFTER', W + 40, 40, 400, 64, { fill: '#ffffff', fontFamily: 'Impact', align: 'left' }),
  ]),
  t('Recap tahun ini', '4:5', 6, '#ff2d78', [
    txt('2026\nRECAP', 90, 420, 900, 190, { fill: '#ffffff', fontFamily: 'Impact' }),
    ...each(1, 6, (x, i) => [
      slot(x + 60, 60, 960, 1080),
      txt(String(i).padStart(2, '0'), x + 60, 1170, 960, 90, { fill: '#ffffff', fontFamily: 'Impact', align: 'left' }),
    ]),
  ]),
  t('Quote + foto', '1:1', 2, '#1c1c1e', [
    txt('"Tulis kutipan\nfavoritmu di sini."', 90, 380, 900, 84, { fill: '#ffffff', fontFamily: 'Georgia' }),
    slot(W, 0, W, 1080),
  ]),
  t('Film strip', '4:5', 4, '#000000', each(0, 4, (x, i) => [
    slot(x + 70, 150, 940, 1050),
    txt(`${i + 1}A`, x + 70, 1230, 300, 48, { fill: '#f5c400', fontFamily: 'Courier New', align: 'left' }),
  ])),
  t('Foto + caption', '4:5', 3, '#e9e4dc', each(0, 3, x => [
    slot(x + 110, 140, 860, 860),
    txt('tulis caption', x + 110, 1060, 860, 64, { fontFamily: 'Courier New' }),
  ])),
  t('Cover majalah', '4:5', 3, '#ffffff', [
    slot(0, 0, W, 1350),
    txt('WEEKEND', 40, 60, 1000, 200, { fill: '#ffffff', fontFamily: 'Impact' }),
    txt('edisi 01 · cerita lengkap →', 40, 1240, 1000, 44, { fill: '#ffffff', align: 'left' }),
    slot(W, 0, 2 * W, 1350),
  ]),
  t('Bingkai minimal', '4:5', 3, '#ffffff', each(0, 3, x => [slot(x + 90, 90, 900, 1170)])),
  t('Besar + kecil', '3:4', 3, '#f6f6f6', [
    slot(0, 0, 2 * W, 1440),
    slot(2 * W + 60, 60, 960, 650), slot(2 * W + 60, 730, 960, 650),
  ]),
  t('TikTok photo mode', '9:16', 3, '#000000', [
    slot(0, 0, 3 * W, 1920),
    txt('JUDUL', 90, 220, 900, 140, { fill: '#ffffff', fontFamily: 'Impact' }),
  ]),
  t('Moodboard', '1:1', 2, '#f3efe8', [
    slot(40, 40, 620, 620), slot(700, 40, 340, 300), slot(700, 380, 660, 660),
    slot(40, 700, 620, 340), slot(1400, 40, 720, 560), slot(1400, 640, 320, 400), slot(1760, 640, 360, 400),
  ]),
  t('Intro + photo dump', '4:5', 6, '#fff8e7', [
    txt('photo dump ✨', 90, 580, 900, 120, { fontFamily: 'Georgia' }),
    ...each(1, 6, x => [slot(x, 0, W, 1350)]),
  ]),
];

export function fromTemplate(tpl: Template): Project {
  return {
    ...newProject(tpl.name), aspect: tpl.aspect, slides: tpl.slides, background: tpl.background,
    layers: tpl.layers.map(l => ({ ...l, id: uid() })),
  };
}
