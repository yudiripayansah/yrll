import type Konva from 'konva';
import { Plus } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent as RMouseEvent, type PointerEvent as RPointerEvent, type RefObject } from 'react';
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
  const { olRef, drag, settling, handlers } = useReorder(slides, onMove);
  return (
    <nav className={drag ? 'strip dragging' : settling ? 'strip settling' : 'strip'} aria-label="Slide" style={{ ['--cut-ratio' as string]: ratio }}>
      <ol ref={olRef}>
        {Array.from({ length: slides }, (_, i) => (
          <li key={i} style={drag ? shiftStyle(drag, i) : undefined} className={drag?.from === i ? 'held' : undefined}>
            <button className={i === current ? 'cut on' : 'cut'}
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

interface Drag { from: number; to: number; dx: number; slot: number }

// While dragging: the held cut follows the finger; the cuts between its old and new place
// slide one slot over to make room.
function shiftStyle(d: Drag, i: number): React.CSSProperties {
  if (i === d.from) return { transform: `translateX(${d.dx}px)`, transition: 'none', zIndex: 2 };
  const shift = d.from < d.to && i > d.from && i <= d.to ? -d.slot : d.to < d.from && i >= d.to && i < d.from ? d.slot : 0;
  return { transform: shift ? `translateX(${shift}px)` : undefined };
}

// Drag a cut to reorder slides. Mouse: drag starts after a few pixels. Touch: hold still
// for a moment first, so a normal swipe still scrolls the strip.
function useReorder(slides: number, onMove: (from: number, to: number) => void) {
  const olRef = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const g = useRef<{ from: number; x: number; y: number; scroll: number; timer: number; active: boolean; to: number; slot: number } | null>(null);
  const dragged = useRef(0);
  const settle = useRef<{ i: number; off: number } | null>(null);
  // The frame the new order lands in must not animate: the shifted cuts already show
  // their new slides in place, so a transition back to 0 would slide them the wrong way.
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (!settling) return;
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setSettling(false)));
    return () => cancelAnimationFrame(raf);
  }, [settling]);

  // While a touch drag is active, stop the page/strip from scrolling under the finger.
  useEffect(() => {
    const ol = olRef.current;
    const block = (e: TouchEvent) => { if (g.current?.active) e.preventDefault(); };
    ol?.addEventListener('touchmove', block, { passive: false });
    return () => ol?.removeEventListener('touchmove', block);
  }, []);

  // After a drop the slides are already in their new order; glide the dropped cut from
  // where the finger let go into its slot instead of jumping.
  useLayoutEffect(() => {
    const st = settle.current;
    settle.current = null;
    const li = st && olRef.current?.children[st.i];
    if (st && li instanceof HTMLElement && Math.abs(st.off) > 1 && li.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      li.animate([{ transform: `translateX(${st.off}px) scale(1.06)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
  });

  const start = (from: number) => {
    const s = g.current, ol = olRef.current;
    if (!s || !ol) return;
    const a = ol.children[0] as HTMLElement, b = ol.children[1] as HTMLElement;
    s.slot = b.offsetLeft - a.offsetLeft; // cut width + gap
    s.active = true;
    s.to = from;
    setDrag({ from, to: from, dx: 0, slot: s.slot });
    navigator.vibrate?.(15);
  };
  const end = (commit: boolean) => {
    const s = g.current;
    g.current = null;
    if (!s) return;
    clearTimeout(s.timer);
    if (s.active) {
      dragged.current = Date.now();
      if (commit && s.to !== s.from) {
        settle.current = { i: s.to, off: (drag?.dx ?? 0) - (s.to - s.from) * s.slot };
        onMove(s.from, s.to);
      } else if (drag) {
        settle.current = { i: s.from, off: drag.dx };
      }
      setSettling(true);
      setDrag(null);
    }
  };

  const handlers = (i: number, onTap: () => void) => ({
    onClick: () => { if (Date.now() - dragged.current > 300) onTap(); },
    onPointerDown: (e: RPointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 || slides < 2) return;
      const touch = e.pointerType !== 'mouse';
      g.current = {
        from: i, x: e.clientX, y: e.clientY, scroll: olRef.current?.scrollLeft ?? 0, active: false, to: i, slot: 0,
        timer: touch ? window.setTimeout(() => start(i), 320) : 0,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: RPointerEvent<HTMLButtonElement>) => {
      const s = g.current, ol = olRef.current;
      if (!s || !ol) return;
      if (!s.active) {
        const moved = Math.hypot(e.clientX - s.x, e.clientY - s.y);
        if (e.pointerType === 'mouse' && moved > 6) start(s.from);
        else if (e.pointerType !== 'mouse' && moved > 10) end(false); // a swipe: let the strip scroll
        return;
      }
      // Near an edge: scroll the strip so far slides can be reached.
      const r = ol.getBoundingClientRect();
      if (e.clientX < r.left + 36) ol.scrollLeft -= 10;
      else if (e.clientX > r.right - 36) ol.scrollLeft += 10;
      const dx = e.clientX - s.x + (ol.scrollLeft - s.scroll);
      s.to = Math.max(0, Math.min(slides - 1, Math.round(s.from + dx / s.slot)));
      setDrag({ from: s.from, to: s.to, dx, slot: s.slot });
    },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
    onContextMenu: (e: RMouseEvent) => { if (g.current) e.preventDefault(); },
  });

  return { olRef, drag, settling, handlers };
}
