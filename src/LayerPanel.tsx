import { FONTS } from './fonts';
import { cropParams, FILTER_DEFAULTS, FILTER_PRESETS, panZoomCrop, type Filter, type PanZoom, type PhotoLayer, type Layer, type ShapeLayer, type TextLayer } from './model';

const SLIDERS: [keyof Filter, string, number][] = [['brightness', 'Kecerahan', 200], ['contrast', 'Kontras', 200], ['saturate', 'Saturasi', 200], ['sepia', 'Hangat', 100]];

export function LayerPanel(props: {
  layer: Layer;
  onChange: (patch: Partial<Layer>) => void;
  onMove: (dir: 'up' | 'down') => void;
  onRemove: () => void;
  onReplacePhoto: () => void;
}) {
  const { layer, onChange, onMove, onRemove, onReplacePhoto } = props;
  const t = (patch: Partial<TextLayer>) => onChange(patch);
  const sh = (patch: Partial<ShapeLayer>) => onChange(patch);
  return (
    <div className="panel">
      {layer.type === 'text' && (
        <>
          <textarea value={layer.text} rows={2} onChange={e => t({ text: e.target.value })} aria-label="Isi teks" />
          <div className="row">
            <select value={layer.fontFamily} onChange={e => t({ fontFamily: e.target.value })} aria-label="Font">
              {FONTS.map(f => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
            </select>
            <input key={layer.id} type="number" min={8} max={1000} defaultValue={layer.fontSize} onChange={e => { const v = Number(e.target.value); if (v >= 8) t({ fontSize: Math.min(1000, v) }); }} aria-label="Ukuran font" />
            <input type="color" value={layer.fill} onChange={e => t({ fill: e.target.value })} aria-label="Warna teks" />
            <button className={layer.fontStyle === 'bold' ? 'on' : ''} onClick={() => t({ fontStyle: layer.fontStyle === 'bold' ? 'normal' : 'bold' })} aria-label="Tebal"><b>B</b></button>
            {(['left', 'center', 'right'] as const).map(a => (
              <button key={a} className={layer.align === a ? 'on' : ''} onClick={() => t({ align: a })}>
                {a === 'left' ? '⇤' : a === 'center' ? '↔' : '⇥'}
              </button>
            ))}
          </div>
        </>
      )}
      {layer.type === 'shape' && (
        <div className="row">
          <label className="row">Warna <input type="color" value={layer.fill} onChange={e => sh({ fill: e.target.value })} /></label>
          <label className="row">Transparansi
            <input type="range" min={0.1} max={1} step={0.05} value={layer.opacity ?? 1} onChange={e => sh({ opacity: Number(e.target.value) })} />
          </label>
        </div>
      )}
      {layer.type === 'photo' && layer.blobId && (
        <>
          <div className="row chips" role="group" aria-label="Filter">
            {FILTER_PRESETS.map(p => (
              <button key={p.name} className={JSON.stringify(p.filter) === JSON.stringify(layer.filter ?? {}) ? 'on' : ''} onClick={() => onChange({ filter: p.filter })}>{p.name}</button>
            ))}
          </div>
          <details>
            <summary>Atur warna</summary>
            {SLIDERS.map(([k, label, max]) => (
              <label key={k} className="slider">
                {label}
                <input type="range" min={0} max={max} value={layer.filter?.[k] ?? FILTER_DEFAULTS[k]} onChange={e => onChange({ filter: { ...layer.filter, [k]: Number(e.target.value) } })} />
              </label>
            ))}
          </details>
          {layer.crop && layer.media && <CropSliders layer={layer} onChange={onChange} />}
        </>
      )}
      {layer.type === 'photo' && !layer.blobId && layer.hint && <p className="hint">💡 {layer.hint}</p>}
      <div className="row">
        {layer.type === 'photo' && (
          <button className="primary" onClick={onReplacePhoto}>{!layer.blobId ? 'Isi foto/video' : layer.video ? 'Ganti video' : 'Ganti foto'}</button>
        )}
        {layer.type === 'photo' && layer.video && (
          <button onClick={() => onChange({ muted: !layer.muted })} aria-label="Suara video di hasil ekspor">
            {layer.muted ? '🔇 Tanpa suara' : '🔊 Pakai suara'}
          </button>
        )}
        <button onClick={() => onMove('up')}>Naik</button>
        <button onClick={() => onMove('down')}>Turun</button>
        <button className="danger" onClick={onRemove}>Hapus</button>
      </div>
    </div>
  );
}

// Zoom and pan a photo inside its template frame.
function CropSliders({ layer, onChange }: { layer: PhotoLayer; onChange: (patch: Partial<PhotoLayer>) => void }) {
  const media = layer.media!;
  const v = cropParams(media, layer.crop!);
  const set = (patch: Partial<PanZoom>) => onChange({ crop: panZoomCrop(media, { w: layer.width, h: layer.height }, { ...v, ...patch }) });
  return (
    <details>
      <summary>Atur posisi foto di bingkai</summary>
      <label className="slider">Zoom<input type="range" min={1} max={3} step={0.01} value={v.zoom} onChange={e => set({ zoom: Number(e.target.value) })} /></label>
      <label className="slider">Kiri–kanan<input type="range" min={0} max={1} step={0.01} value={v.fx} onChange={e => set({ fx: Number(e.target.value) })} /></label>
      <label className="slider">Atas–bawah<input type="range" min={0} max={1} step={0.01} value={v.fy} onChange={e => set({ fy: Number(e.target.value) })} /></label>
    </details>
  );
}
