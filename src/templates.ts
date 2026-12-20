import { newProject, uid, type Project } from './model';
import { box, each, slot, txt, W, type Template } from './templateKit';
import { PACKS } from './templatePacks';

export type { Template } from './templateKit';

const t = (name: string, aspect: Template['aspect'], slides: number, background: string, layers: Template['layers']): Template =>
  ({ category: 'Dasar', name, aspect, slides, background, layers });

const BASICS: Template[] = [
  t('Panorama 3 slide', '4:5', 3, '#ffffff', [slot(0, 0, 3 * W, 1350, 'mountain', 'Foto pemandangan lebar, dari ujung ke ujung')]),
  t('Panorama 5 slide', '4:5', 5, '#ffffff', [slot(0, 0, 5 * W, 1350, 'beach', 'Panorama pantai / garis pantai yang panjang')]),
  t('Panorama 10 slide', '4:5', 10, '#ffffff', [slot(0, 0, 10 * W, 1350, 'city', 'Panorama skyline kota (mode Pano di kamera HP)')]),
  t('Photo dump 5', '4:5', 5, '#ffffff', each(0, 5, (x, i) => [slot(x, 0, W, 1350, (['portrait', 'food', 'sunset', 'friends', 'cafe'] as const)[i], ['Selfie favorit', 'Makanan minggu ini', 'Langit sore', 'Bareng teman', 'Momen random'][i])])),
  t('Photo dump 10', '4:5', 10, '#ffffff', each(0, 10, (x, i) => [slot(x, 0, W, 1350, (['portrait', 'food', 'sunset', 'friends', 'cafe', 'pet', 'night', 'flowers', 'city', 'beach'] as const)[i], `Momen ${i + 1} bulan ini`)])),
  t('Judul + panorama', '4:5', 4, '#111111', [
    txt('JUDUL\nKAMU', 90, 470, 900, 190, { fill: '#ffffff', fontFamily: 'Bebas Neue', align: 'left' }),
    txt('geser →', 90, 1180, 900, 48, { fill: '#aaaaaa', align: 'left' }),
    slot(W, 0, 3 * W, 1350, 'sunset', 'Panorama yang membentang 3 slide'),
  ]),
  t('Travel diary', '4:5', 4, '#f4efe6', [
    slot(90, 140, 1500, 1000, 'mountain', 'Foto pemandangan pertama'),
    txt('Day 1', 90, 1180, 800, 80, { fontFamily: 'Caveat', align: 'left' }),
    slot(1740, 380, 820, 820, 'food', 'Kuliner lokal', 2),
    slot(2700, 120, 1200, 900, 'beach', 'Spot favorit', -2),
    txt('see you soon', 3330, 1120, 900, 80, { fontFamily: 'Caveat', align: 'right' }),
  ]),
  t('Grid 2×2', '4:5', 3, '#ffffff', each(0, 3, x => [
    slot(x + 20, 20, 510, 645, 'portrait', 'Foto 1'), slot(x + 550, 20, 510, 645, 'food', 'Foto 2'),
    slot(x + 20, 685, 510, 645, 'cafe', 'Foto 3'), slot(x + 550, 685, 510, 645, 'flowers', 'Foto 4'),
  ])),
  t('Kolase seamless', '4:5', 3, '#efe9e1', [
    slot(80, 120, 700, 900, 'portrait', 'Potret', -4), slot(820, 300, 600, 760, 'cafe', 'Detail kecil', 3), slot(1500, 80, 640, 820, 'flowers', 'Warna-warni', -2),
    slot(1980, 520, 700, 700, 'sunset', 'Langit', 4), slot(2600, 160, 560, 760, 'night', 'Malam', -3),
    txt('memories', 1500, 1080, 900, 120, { fontFamily: 'Playfair Display', fontStyle: 'italic' }),
  ]),
  t('Before / After', '1:1', 2, '#ffffff', [
    slot(0, 0, W, 1080, 'portrait', 'Sebelum'), slot(W, 0, W, 1080, 'portrait', 'Sesudah'),
    txt('BEFORE', 40, 40, 400, 80, { fill: '#ffffff', fontFamily: 'Bebas Neue', align: 'left' }),
    txt('AFTER', W + 40, 40, 400, 80, { fill: '#ffffff', fontFamily: 'Bebas Neue', align: 'left' }),
  ]),
  t('Recap tahun ini', '4:5', 6, '#ff2d78', [
    txt('2026\nRECAP', 90, 400, 900, 220, { fill: '#ffffff', fontFamily: 'Bebas Neue' }),
    ...each(1, 6, (x, i) => [
      slot(x + 60, 60, 960, 1080, (['beach', 'friends', 'food', 'city', 'sunset'] as const)[i - 1], `Momen terbaik #${i}`),
      txt(String(i).padStart(2, '0'), x + 60, 1160, 960, 110, { fill: '#ffffff', fontFamily: 'Bebas Neue', align: 'left' }),
    ]),
  ]),
  t('Quote + foto', '1:1', 2, '#1c1c1e', [
    txt('"Tulis kutipan\nfavoritmu di sini."', 90, 380, 900, 84, { fill: '#ffffff', fontFamily: 'Playfair Display', fontStyle: 'italic' }),
    slot(W, 0, W, 1080, 'sunset', 'Foto yang cocok dengan kutipannya'),
  ]),
  t('Film strip', '4:5', 4, '#000000', each(0, 4, (x, i) => [
    slot(x + 70, 150, 940, 1050, (['city', 'portrait', 'night', 'cafe'] as const)[i], `Frame ${i + 1}`),
    txt(`${i + 1}A`, x + 70, 1230, 300, 48, { fill: '#f5c400', fontFamily: 'Space Mono', align: 'left' }),
  ])),
  t('Foto + caption', '4:5', 3, '#e9e4dc', each(0, 3, (x, i) => [
    slot(x + 110, 140, 860, 860, (['food', 'flowers', 'cafe'] as const)[i], 'Foto persegi'),
    txt('tulis caption', x + 110, 1060, 860, 72, { fontFamily: 'Caveat' }),
  ])),
  t('Cover majalah', '4:5', 3, '#ffffff', [
    slot(0, 0, W, 1350, 'portrait', 'Potret full badan / setengah badan'),
    txt('WEEKEND', 40, 60, 1000, 230, { fill: '#ffffff', fontFamily: 'Bebas Neue' }),
    txt('edisi 01 · cerita lengkap →', 40, 1240, 1000, 44, { fill: '#ffffff', align: 'left' }),
    slot(W, 0, 2 * W, 1350, 'city', 'Panorama 2 slide untuk ceritanya'),
  ]),
  t('Bingkai minimal', '4:5', 3, '#ffffff', each(0, 3, (x, i) => [slot(x + 90, 90, 900, 1170, (['flowers', 'portrait', 'forest'] as const)[i], 'Foto dengan banyak ruang kosong')])),
  t('Besar + kecil', '3:4', 3, '#f6f6f6', [
    slot(0, 0, 2 * W, 1440, 'mountain', 'Foto utama, membentang 2 slide'),
    slot(2 * W + 60, 60, 960, 650, 'food', 'Detail 1'), slot(2 * W + 60, 730, 960, 650, 'cafe', 'Detail 2'),
  ]),
  t('TikTok photo mode', '9:16', 3, '#000000', [
    slot(0, 0, 3 * W, 1920, 'night', 'Foto vertikal panjang / panorama tinggi'),
    txt('JUDUL', 90, 220, 900, 170, { fill: '#ffffff', fontFamily: 'Bebas Neue' }),
  ]),
  t('Moodboard', '1:1', 2, '#f3efe8', [
    slot(40, 40, 620, 620, 'flowers', 'Warna utama'), slot(700, 40, 340, 300, 'cafe', 'Tekstur'), slot(700, 380, 660, 660, 'portrait', 'Gaya / outfit'),
    slot(40, 700, 620, 340, 'beach', 'Suasana'), slot(1400, 40, 720, 560, 'sunset', 'Cahaya'), slot(1400, 640, 320, 400, 'food', 'Detail'), slot(1760, 640, 360, 400, 'forest', 'Alam'),
  ]),
  t('Intro + photo dump', '4:5', 6, '#fff8e7', [
    box(90, 520, 900, 300, '#ffd166', { cornerRadius: 40 }),
    txt('photo dump ✨', 90, 590, 900, 130, { fontFamily: 'Pacifico' }),
    ...each(1, 6, (x, i) => [slot(x, 0, W, 1350, (['portrait', 'food', 'friends', 'sunset', 'pet'] as const)[i - 1], 'Foto random minggu ini')]),
  ]),
];

export const TEMPLATES: Template[] = [...BASICS, ...PACKS];
export const CATEGORIES = [...new Set(TEMPLATES.map(t => t.category))];

export function fromTemplate(tpl: Template): Project {
  return {
    ...newProject(tpl.name), aspect: tpl.aspect, slides: tpl.slides, background: tpl.background,
    layers: tpl.layers.map(l => ({ ...l, id: uid() })),
  };
}

export const photoCount = (t: Template) => t.layers.filter(l => l.type === 'photo').length;

// Words a person might type: name, category, photo hints and the template's own text.
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const haystack = new Map(TEMPLATES.map(t => [t, fold([t.name, t.category, ...t.layers.map(l =>
  l.type === 'photo' ? l.hint ?? '' : l.type === 'text' ? l.text : '')].join(' '))]));

export function searchTemplates(q: string, cat: string | null = null): Template[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return TEMPLATES.filter(t => (!cat || t.category === cat) && words.every(w => haystack.get(t)!.includes(w)));
}
