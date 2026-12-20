import type Konva from 'konva';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent as RMouseEvent, type PointerEvent as RPointerEvent, type RefObject } from 'react';
import { MAX_SLIDES } from './model';

// The photobox strip: one numbered cut per slide with a live thumbnail of the canvas.
// Tapping a cut scrolls the canvas there and makes it the slide new items land on.
export function SlideStrip({ stageRef, slides, ratio, current, onPick, onAdd, onMove }: {
  stageRef: RefObject<Konva.Stage | null>;
  slides: number;
  ratio: number; // slide width / height
  current: number;
  onPick: (i: number) => void;
  onAdd: () => void;
  onMove: (from: number, to: number) => void;
}) {
  const thumb = useCanvasThumb(stageRef);
  const { olRef, drag, handlers } = useReorder(slides, onMove);
  return (
    <nav className={drag ? 'strip dragging' : 'strip'} aria-label="Slide" style={{ ['--cut-ratio' as string]: ratio }}>
      <ol ref={olRef}>
        {Array.from({ length: slides }, (_, i) => (
          <li key={i} className={drag && drag.to === i && drag.from !== i ? (drag.to > drag.from ? 'drop after' : 'drop') : undefined}>
            <button className={[ 'cut', i === current && 'on', drag?.from === i && 'lifted'].filter(Boolean).join(' ')}
              {...handlers(i, () => onPick(i))} aria-current={i === current} aria-label={`Slide ${i + 1}`}>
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
      <span className="where">{drag ? 'Lepas untuk memindah slide' : <>{slides} slide{slides > 20 && ' · IG maks. 20'} · tahan & geser untuk mengurutkan</>}</span>
    </nav>
  );
}

// Small image of the content layer: captured right away, then at most every 700 ms after
// Konva redraws (photo loads, edits, video frames). The capture itself also draws, so it is guarded.
function useCanvasThumb(stageRef: RefObject<Konva.Stage | null>) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let layer: Konva.Layer | undefined;
    let timer = 0, last = -Infinity, capturing = false, stopped = false;
    const capture = () => {
      timer = 0;
      const stage = stageRef.current;
      if (!stage || !layer || stopped) return;
      capturing = true;
      last = performance.now();
      try { setUrl(layer.toDataURL({ pixelRatio: Math.min(1, 72 / stage.height()), mimeType: 'image/jpeg', quality: 0.7 })); }
      finally { capturing = false; }
    };
    const onDraw = () => {
      if (!capturing && !timer) timer = window.setTimeout(capture, Math.max(16, 700 - (performance.now() - last)));
    };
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

// Drag a cut to reorder slides. Mouse: drag starts after a few pixels. Touch: hold still
// for a moment first, so a normal swipe still scrolls the strip.
function useReorder(slides: number, onMove: (from: number, to: number) => void) {
  const olRef = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const g = useRef<{ from: number; x: number; y: number; timer: number; active: boolean; to: number } | null>(null);
  const dragged = useRef(0);

  // While a touch drag is active, stop the page/strip from scrolling under the finger.
  useEffect(() => {
    const ol = olRef.current;
    const block = (e: TouchEvent) => { if (g.current?.active) e.preventDefault(); };
    ol?.addEventListener('touchmove', block, { passive: false });
    return () => ol?.removeEventListener('touchmove', block);
  }, []);

  // Slide index the dragged cut would land on, for a pointer at clientX.
  const target = (x: number, from: number) => {
    const cuts = [...(olRef.current?.querySelectorAll<HTMLElement>('.cut:not(.add)') ?? [])];
    let k = cuts.findIndex(c => { const r = c.getBoundingClientRect(); return x < r.left + r.width / 2; });
    if (k < 0) k = cuts.length;
    return Math.min(slides - 1, k > from ? k - 1 : k);
  };
  const start = (from: number) => {
    if (!g.current) return;
    g.current.active = true;
    g.current.to = from;
    setDrag({ from, to: from });
    navigator.vibrate?.(15);
  };
  const end = (commit: boolean) => {
    const s = g.current;
    g.current = null;
    if (!s) return;
    clearTimeout(s.timer);
    if (s.active) {
      dragged.current = Date.now();
      setDrag(null);
      if (commit && s.to !== s.from) onMove(s.from, s.to);
    }
  };

  const handlers = (i: number, onTap: () => void) => ({
    onClick: () => { if (Date.now() - dragged.current > 300) onTap(); },
    onPointerDown: (e: RPointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 || slides < 2) return;
      const touch = e.pointerType !== 'mouse';
      g.current = { from: i, x: e.clientX, y: e.clientY, active: false, to: i, timer: touch ? window.setTimeout(() => start(i), 350) : 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: RPointerEvent<HTMLButtonElement>) => {
      const s = g.current;
      if (!s) return;
      const moved = Math.hypot(e.clientX - s.x, e.clientY - s.y);
      if (!s.active) {
        if (e.pointerType === 'mouse' && moved > 6) start(s.from);
        else if (e.pointerType !== 'mouse' && moved > 10) end(false); // a swipe: let the strip scroll
        return;
      }
      const to = target(e.clientX, s.from);
      if (to !== s.to) { s.to = to; setDrag({ from: s.from, to }); }
    },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
    onContextMenu: (e: RMouseEvent) => { if (g.current) e.preventDefault(); },
  });

  return { olRef, drag, handlers };
}
