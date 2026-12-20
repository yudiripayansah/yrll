import type { Layer, TextLayer } from './model';

const FONTS = ['system-ui', 'Georgia', 'Times New Roman', 'Arial', 'Helvetica', 'Courier New', 'Impact'];

export function LayerPanel(props: {
  layer: Layer;
  onChange: (patch: Partial<Layer>) => void;
  onMove: (dir: 'up' | 'down') => void;
  onRemove: () => void;
  onReplacePhoto: () => void;
}) {
  const { layer, onChange, onMove, onRemove, onReplacePhoto } = props;
  const t = (patch: Partial<TextLayer>) => onChange(patch);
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
            {(['left', 'center', 'right'] as const).map(a => (
              <button key={a} className={layer.align === a ? 'on' : ''} onClick={() => t({ align: a })}>
                {a === 'left' ? '⇤' : a === 'center' ? '↔' : '⇥'}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="row">
        {layer.type === 'photo' && (
          <button className="primary" onClick={onReplacePhoto}>{layer.blobId ? 'Ganti foto' : 'Isi foto'}</button>
        )}
        <button onClick={() => onMove('up')}>Naik</button>
        <button onClick={() => onMove('down')}>Turun</button>
        <button className="danger" onClick={onRemove}>Hapus</button>
      </div>
    </div>
  );
}
