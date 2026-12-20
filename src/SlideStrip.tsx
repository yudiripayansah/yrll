import type Konva from 'konva';
import { Plus } from 'lucide-react';
import { useEffect, useState, type RefObject } from 'react';
import { MAX_SLIDES } from './model';

// The photobox strip: one numbered cut per slide with a live thumbnail of the canvas.
// Tapping a cut scrolls the canvas there and makes it the slide new items land on.
export function SlideStrip({ stageRef, slides, ratio, current, onPick, onAdd }: {
  stageRef: RefObject<Konva.Stage | null>;
  slides: number;
  ratio: number; // slide width / height
  current: number;
  onPick: (i: number) => void;
  onAdd: () => void;
}) {
  const thumb = useCanvasThumb(stageRef);
  return (
    <nav className="strip" aria-label="Slide" style={{ ['--cut-ratio' as string]: ratio }}>
      <ol>
        {Array.from({ length: slides }, (_, i) => (
          <li key={i}>
            <button className={i === current ? 'cut on' : 'cut'} onClick={() => onPick(i)} aria-current={i === current} aria-label={`Slide ${i + 1}`}>
              <span className="ph" style={thumb ? { backgroundImage: `url(${thumb})`, backgroundSize: `${slides * 100}% 100%`, backgroundPosition: `${slides > 1 ? (i / (slides - 1)) * 100 : 0}% 0` } : undefined} />
              <b>{String(i + 1).padStart(2, '0')}</b>
            </button>
          </li>
        ))}
        <li>
          <button className="cut add" onClick={onAdd} disabled={slides >= MAX_SLIDES} aria-label="Tambah slide">
            <span className="ph"><Plus size={22} strokeWidth={2.5} /></span>
            <b>Tambah</b>
          </button>
        </li>
      </ol>
      <span className="where">{slides} slide{slides > 20 && ' · IG maks. 20'}</span>
    </nav>
  );
}

// Small image of the content layer, refreshed at most every 700 ms after Konva redraws
// (photo loads, edits, video frames). The capture itself also draws, so it is guarded.
function useCanvasThumb(stageRef: RefObject<Konva.Stage | null>) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let layer: Konva.Layer | undefined;
    let timer = 0, capturing = false, stopped = false;
    const capture = () => {
      timer = 0;
      const stage = stageRef.current;
      if (!stage || !layer || stopped) return;
      capturing = true;
      try { setUrl(layer.toDataURL({ pixelRatio: Math.min(1, 72 / stage.height()), mimeType: 'image/jpeg', quality: 0.7 })); }
      finally { capturing = false; }
    };
    const onDraw = () => { if (!capturing && !timer) timer = window.setTimeout(capture, 700); };
    // The stage mounts in the same commit; wait a frame for its first layer.
    const raf = requestAnimationFrame(() => {
      layer = stageRef.current?.getLayers()[0];
      layer?.on('draw.thumb', onDraw);
      onDraw();
    });
    return () => { stopped = true; cancelAnimationFrame(raf); clearTimeout(timer); layer?.off('draw.thumb'); };
  }, [stageRef]);
  return url;
}
