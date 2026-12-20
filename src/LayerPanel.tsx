import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Bold, Check, Crop, Image as ImageIcon, Italic, Layers, Palette,
  Replace, Shapes, SlidersHorizontal, Trash2, Type, Volume2, VolumeX, type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { FONTS } from './fonts';
import { SHAPE_GROUPS, SHAPE_PRESETS, svgPath, type ShapeKind } from './shapes';
import { cropParams, FILTER_DEFAULTS, FILTER_PRESETS, panZoomCrop, type Filter, type Layer, type PanZoom, type PhotoLayer, type ShapeLayer, type TextLayer } from './model';

const SLIDERS: [keyof Filter, string, number][] = [['brightness', 'Kecerahan', 200], ['contrast', 'Kontras', 200], ['saturate', 'Saturasi', 200], ['sepia', 'Hangat', 100]];

// A round tool chip in its tool colour with the label under it: the same shape for every action in the app.
export function Tool({ icon: Icon, label, tone, on, danger, ...rest }: {
  icon: LucideIcon; label: string; tone?: string; on?: boolean; danger?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={`tool${on ? ' on' : ''}${danger ? ' danger' : ''}`} data-tone={tone} aria-pressed={on} {...rest}>
      <span className="chip"><Icon size={22} strokeWidth={2.2} /></span>
      {label}
    </button>
  );
}

type Pane = 'filter' | 'crop' | 'order' | 'font' | 'color' | 'shape' | null;

// The sheet that replaces the dock while a layer is selected: what it is, its tools, one open pane.
export function LayerPanel({ layer, onChange, onMove, onRemove, onReplacePhoto, onDone }: {
  layer: Layer;
  onChange: (patch: Partial<Layer>) => void;
  onMove: (dir: 'up' | 'down') => void;
  onRemove: () => void;
  onReplacePhoto: () => void;
  onDone: () => void;
}) {
  const [pane, setPane] = useState<Pane>(null);
  const toggle = (p: Pane) => setPane(cur => (cur === p ? null : p));
  const t = (patch: Partial<TextLayer>) => onChange(patch);
  const sh = (patch: Partial<ShapeLayer>) => onChange(patch);
  const empty = layer.type === 'photo' && !layer.blobId;
  const bg = layer.type === 'photo' && !!layer.background;
  const [Icon, title, tone] = layer.type === 'text' ? [Type, 'Teks', 'text'] as const
    : layer.type === 'shape' ? [Shapes, 'Bentuk', 'shape'] as const
    : [ImageIcon, empty ? 'Kotak foto kosong' : `${bg ? 'Latar ' : ''}${layer.video ? 'video' : 'foto'}`.replace(/^./, c => c.toUpperCase()), 'photo'] as const;

  const order = <Tool key="order" icon={Layers} label="Urutan" on={pane === 'order'} onClick={() => toggle('order')} />;
  const del = <Tool key="del" icon={Trash2} label="Hapus" danger onClick={onRemove} />;

  return (
    <section className="sheet" aria-label={`Atur ${title.toLowerCase()}`}>
      <header className="sheet-head">
        <span className="badge" data-tone={tone}><Icon size={18} strokeWidth={2.4} /></span>
        <strong>{title}</strong>
        <button className="done" onClick={onDone}><Check size={18} strokeWidth={2.6} />Selesai</button>
      </header>

      {layer.type === 'text' && (
        <textarea className="text-edit" value={layer.text} rows={Math.min(5, Math.max(2, layer.text.split('\n').length))} onChange={e => t({ text: e.target.value })} aria-label="Isi teks" />
      )}
      {empty && (
        <div className="slot-call">
          {layer.hint && <p>{layer.hint}</p>}
          <button className="primary big" onClick={onReplacePhoto}><ImageIcon size={20} />Isi foto / video</button>
        </div>
      )}

      <div className="tools-row">
        {layer.type === 'photo' && !empty && <>
          <Tool icon={Replace} label={layer.video ? 'Ganti video' : 'Ganti foto'} tone="photo" onClick={onReplacePhoto} />
          <Tool icon={SlidersHorizontal} label="Filter" on={pane === 'filter'} onClick={() => toggle('filter')} />
          {layer.crop && layer.media && <Tool icon={Crop} label="Posisi" on={pane === 'crop'} onClick={() => toggle('crop')} />}
          {!bg && <Tool icon={Shapes} label="Bentuk" on={pane === 'shape'} onClick={() => toggle('shape')} />}
          {layer.video && <Tool icon={layer.muted ? VolumeX : Volume2} label={layer.muted ? 'Tanpa suara' : 'Pakai suara'} on={!layer.muted} onClick={() => onChange({ muted: !layer.muted })} />}
        </>}
        {layer.type === 'text' && <>
          <Tool icon={Type} label="Huruf" on={pane === 'font'} onClick={() => toggle('font')} />
          <Tool icon={Palette} label="Warna" on={pane === 'color'} onClick={() => toggle('color')} />
          <Tool icon={Bold} label="Tebal" on={layer.fontStyle === 'bold'} onClick={() => t({ fontStyle: layer.fontStyle === 'bold' ? 'normal' : 'bold' })} />
          <Tool icon={Italic} label="Miring" on={layer.fontStyle === 'italic'} onClick={() => t({ fontStyle: layer.fontStyle === 'italic' ? 'normal' : 'italic' })} />
          <Tool icon={layer.align === 'left' ? AlignLeft : layer.align === 'right' ? AlignRight : AlignCenter} label="Rata"
            onClick={() => t({ align: layer.align === 'left' ? 'center' : layer.align === 'center' ? 'right' : 'left' })} />
        </>}
        {layer.type === 'shape' && <>
          <Tool icon={ImageIcon} label="Isi foto/video" tone="photo" onClick={onReplacePhoto} />
          <Tool icon={Shapes} label="Bentuk" on={pane === 'shape'} onClick={() => toggle('shape')} />
          <Tool icon={Palette} label="Warna" on={pane === 'color'} onClick={() => toggle('color')} />
        </>}
        {!bg && order}
        {del}
      </div>

      {pane && (
        <div className="pane">
          {pane === 'order' && (
            <div className="row">
              <button onClick={() => onMove('up')}><ArrowUp size={18} />Ke depan</button>
              <button onClick={() => onMove('down')}><ArrowDown size={18} />Ke belakang</button>
            </div>
          )}
          {pane === 'filter' && layer.type === 'photo' && <FilterPane layer={layer} onChange={onChange} />}
          {pane === 'crop' && layer.type === 'photo' && layer.crop && layer.media && <CropPane layer={layer} onChange={onChange} />}
          {pane === 'font' && layer.type === 'text' && (
            <>
              <div className="swatches fonts">
                {FONTS.map(f => (
                  <button key={f} className={layer.fontFamily === f ? 'on' : ''} style={{ fontFamily: f }} onClick={() => t({ fontFamily: f })}>{f}</button>
                ))}
              </div>
              <Slider label="Ukuran" min={24} max={600} value={layer.fontSize} onChange={v => t({ fontSize: v })} />
            </>
          )}
          {pane === 'shape' && layer.type === 'shape' && (
            <ShapePicker value={layer.shape} r={layer.cornerRadius} onPick={s => s.kind !== 'none' && sh({ shape: s.kind, cornerRadius: s.r, height: Math.max(8, layer.width * s.h / s.w) })} />
          )}
          {pane === 'shape' && layer.type === 'photo' && (
            <ShapePicker value={layer.mask?.kind} r={layer.mask?.r} none onPick={s => onChange({ mask: s.kind === 'none' ? undefined : { kind: s.kind, r: s.r } })} />
          )}
          {pane === 'color' && layer.type === 'text' && <Colors value={layer.fill} onChange={fill => t({ fill })} />}
          {pane === 'color' && layer.type === 'shape' && (
            <>
              <Colors value={layer.fill} onChange={fill => sh({ fill })} />
              <Slider label="Tembus pandang" min={10} max={100} value={Math.round((layer.opacity ?? 1) * 100)} onChange={v => sh({ opacity: v / 100 })} />
            </>
          )}
        </div>
      )}
    </section>
  );
}

const PALETTE = ['#111111', '#ffffff', '#ff2d78', '#ff7eb6', '#ffe680', '#ff8a3d', '#2fbf71', '#9fd8ff', '#3b6cff', '#b9a7ff', '#6b4226', '#8e8e93'];

export function Colors({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="swatches">
      {PALETTE.map(c => (
        <button key={c} className={`swatch${value.toLowerCase() === c ? ' on' : ''}`} style={{ background: c }} onClick={() => onChange(c)} aria-label={`Warna ${c}`} />
      ))}
      <label className="swatch custom" aria-label="Warna lain">
        <input type="color" value={value} onChange={e => onChange(e.target.value)} />
      </label>
    </div>
  );
}

function Slider({ label, min, max, step = 1, value, onChange, children }: {
  label: string; min: number; max: number; step?: number; value: number; onChange: (v: number) => void; children?: ReactNode;
}) {
  return (
    <label className="slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} />
      {children}
    </label>
  );
}

function FilterPane({ layer, onChange }: { layer: PhotoLayer; onChange: (patch: Partial<PhotoLayer>) => void }) {
  return (
    <>
      <div className="presets">
        {FILTER_PRESETS.map(p => (
          <button key={p.name} className={JSON.stringify(p.filter) === JSON.stringify(layer.filter ?? {}) ? 'on' : ''} onClick={() => onChange({ filter: p.filter })}>{p.name}</button>
        ))}
      </div>
      {SLIDERS.map(([k, label, max]) => (
        <Slider key={k} label={label} min={0} max={max} value={layer.filter?.[k] ?? FILTER_DEFAULTS[k]} onChange={v => onChange({ filter: { ...layer.filter, [k]: v } })} />
      ))}
    </>
  );
}

// Zoom and pan a photo inside its template frame.
function CropPane({ layer, onChange }: { layer: PhotoLayer; onChange: (patch: Partial<PhotoLayer>) => void }) {
  const media = layer.media!;
  const v = cropParams(media, layer.crop!);
  const set = (patch: Partial<PanZoom>) => onChange({ crop: panZoomCrop(media, { w: layer.width, h: layer.height }, { ...v, ...patch }) });
  return (
    <>
      <Slider label="Zoom" min={1} max={3} step={0.01} value={v.zoom} onChange={zoom => set({ zoom })} />
      <Slider label="Kiri – kanan" min={0} max={1} step={0.01} value={v.fx} onChange={fx => set({ fx })} />
      <Slider label="Atas – bawah" min={0} max={1} step={0.01} value={v.fy} onChange={fy => set({ fy })} />
    </>
  );
}

// Shapes grouped by family, each drawn from the same outline the canvas uses. `none` adds "Tanpa" (no mask).
export function ShapePicker({ value, r, none, onPick }: {
  value?: ShapeKind; r?: number; none?: boolean;
  onPick: (s: { kind: ShapeKind | 'none'; r?: number; w: number; h: number }) => void;
}) {
  const presets = SHAPE_PRESETS.filter(s => !(none && s.label === 'Garis')); // a 16 px photo is useless
  const button = (s: (typeof presets)[number]) => {
    const scale = 36 / Math.max(s.w, s.h), w = s.w * scale, h = Math.max(4, s.h * scale);
    const on = value === s.kind && (s.kind !== 'rect' || (r ?? 0) === (s.r ?? 0));
    return (
      <button key={s.label} className={on ? 'on' : ''} aria-pressed={on} onClick={() => onPick({ kind: s.kind, r: s.r, w: s.w, h: s.h })}>
        <svg viewBox="0 0 44 44" aria-hidden="true">
          <path d={svgPath(s.kind, w, h, (s.r ?? 0) * scale)} transform={`translate(${(44 - w) / 2} ${(44 - h) / 2})`} />
        </svg>
        {s.label}
      </button>
    );
  };
  return (
    <div className="shape-groups">
      {SHAPE_GROUPS.map(g => (
        <section key={g}>
          <h3>{g}</h3>
          <div className="shapes" role="group" aria-label={g}>
            {g === 'Dasar' && none && (
              <button className={value ? '' : 'on'} aria-pressed={!value} onClick={() => onPick({ kind: 'none', w: 0, h: 0 })}>
                <svg viewBox="0 0 44 44" aria-hidden="true"><rect x="4" y="8" width="36" height="28" fill="none" strokeDasharray="4 3" /></svg>Tanpa
              </button>
            )}
            {presets.filter(s => s.group === g).map(button)}
          </div>
        </section>
      ))}
    </div>
  );
}
