import Konva from 'konva';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Group, Image as KImage, Layer as KLayer, Line, Rect, Shape, Stage, Text, Transformer } from 'react-konva';
import { fontsReady } from './fonts';
import { canvasSize, cssFilter, displayPixelRatio, SLIDE_SIZES, snapOffset, type Layer, type PhotoLayer, type Project, type ShapeLayer } from './model';
import { sceneCanvas } from './scenes';
import { tracePath } from './shapes';
import { getBlob } from './store';

function usePhoto(blobId: string): HTMLImageElement | undefined {
  const [loaded, setLoaded] = useState<{ id: string; img: HTMLImageElement }>();
  useEffect(() => {
    let alive = true;
    let url: string | undefined;
    getBlob(blobId).then(b => {
      if (!b || !alive) return;
      url = URL.createObjectURL(b);
      const i = new window.Image();
      i.onload = () => alive && setLoaded({ id: blobId, img: i });
      i.src = url;
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [blobId]);
  return loaded?.id === blobId ? loaded.img : undefined; // never show the old photo with a new crop
}

// Konva has no CSS filter or masks: draw the image with ctx.filter set and clipped to the layer's
// shape. Also applies in the export, which swaps frames into the same node.
const photoScene = (l: PhotoLayer) => {
  const css = cssFilter(l.filter), mask = l.mask;
  if (css === 'none' && !mask) return undefined;
  return (ctx: Konva.Context, shape: Konva.Shape) => {
    ctx.save();
    if (mask) {
      ctx.beginPath();
      tracePath(ctx, mask.kind, shape.width(), shape.height(), mask.r);
      ctx._context.clip();
    }
    if (css !== 'none') ctx._context.filter = css;
    (shape as unknown as { _sceneFunc: (c: Konva.Context) => void })._sceneFunc(ctx);
    ctx.restore();
  };
};

function PhotoNode({ layer, ...props }: { layer: PhotoLayer } & Record<string, unknown>) {
  const img = usePhoto(layer.blobId);
  return <KImage {...props} height={layer.height} image={img} crop={layer.crop} sceneFunc={photoScene(layer)} />;
}

// Video layer: a muted, looping <video> drawn by Konva; an animation redraws the layer each frame.
// The export decodes its own frames (videoExport.ts), so playback here is preview only.
function useVideo(blobId: string): HTMLVideoElement | undefined {
  const [loaded, setLoaded] = useState<{ id: string; v: HTMLVideoElement }>();
  useEffect(() => {
    let alive = true;
    let url: string | undefined;
    const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, autoplay: true });
    getBlob(blobId).then(b => {
      if (!b || !alive) return;
      url = URL.createObjectURL(b);
      v.onloadeddata = () => alive && setLoaded({ id: blobId, v });
      v.src = url;
      v.play().catch(() => {}); // autoplay may wait for a tap on some phones; the first frame still shows
    });
    return () => {
      alive = false;
      v.pause();
      v.removeAttribute('src');
      v.load();
      if (url) URL.revokeObjectURL(url);
    };
  }, [blobId]);
  return loaded?.id === blobId ? loaded.v : undefined;
}

function VideoNode({ layer, ...props }: { layer: PhotoLayer } & Record<string, unknown>) {
  const v = useVideo(layer.blobId);
  const ref = useRef<Konva.Image>(null);
  useEffect(() => {
    const layerNode = ref.current?.getLayer();
    if (!v || !layerNode) return;
    const anim = new Konva.Animation(() => {}, layerNode);
    anim.start();
    return () => { anim.stop(); };
  }, [v]);
  return <KImage ref={ref} {...props} height={layer.height} image={v} crop={layer.crop} sceneFunc={photoScene(layer)} />;
}

// Empty template slot: an illustration of what fits there plus a hint pill.
function SlotNode({ layer, ...props }: { layer: PhotoLayer } & Record<string, unknown>) {
  return (
    <Shape
      {...props}
      height={layer.height}
      fill="#d1d1d6"
      sceneFunc={(ctx, shape) => {
        const w = shape.width(), h = shape.height();
        ctx.drawImage(sceneCanvas(layer.scene ?? 'sunset', w, h), 0, 0, w, h);
        // Dashed frame: "kotak bergaris" in the hints — this is where a photo goes.
        const c = ctx._context, lw = Math.max(4, Math.min(w, h) * 0.012), i = lw * 1.5;
        c.save();
        c.lineWidth = lw * 2.2; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.strokeRect(i, i, w - 2 * i, h - 2 * i);
        c.lineWidth = lw; c.strokeStyle = '#1c1530'; c.setLineDash([lw * 4, lw * 3]); c.strokeRect(i, i, w - 2 * i, h - 2 * i);
        c.restore();
        const label = `+ ${layer.hint ?? 'Isi foto'}`;
        const fs = Math.max(26, Math.min(w, h) * 0.045);
        ctx.setAttr('font', `600 ${fs}px Poppins, system-ui, sans-serif`);
        const tw = Math.min(ctx.measureText(label).width, w * 0.86);
        const pw = tw + fs * 1.4, ph = fs * 1.9, px = (w - pw) / 2, py = (h - ph) / 2; // centred: template titles usually sit at the top or bottom of a photo
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, ph / 2);
        ctx.setAttr('fillStyle', 'rgba(255,255,255,0.88)');
        ctx.fill();
        ctx.setAttr('fillStyle', '#1c1c1e');
        ctx.setAttr('textAlign', 'center');
        ctx.setAttr('textBaseline', 'middle');
        ctx.fillText(label, w / 2, py + ph / 2, w * 0.86);
      }}
      hitFunc={(ctx, shape) => {
        ctx.beginPath();
        ctx.rect(0, 0, shape.width(), shape.height());
        ctx.fillStrokeShape(shape);
      }}
    />
  );
}

function ShapeNode({ layer, ...props }: { layer: ShapeLayer } & Record<string, unknown>) {
  return (
    <Shape {...props} height={layer.height} fill={layer.fill} stroke={layer.stroke} strokeWidth={layer.strokeWidth} opacity={layer.opacity ?? 1}
      sceneFunc={(ctx, shape) => {
        ctx.beginPath();
        tracePath(ctx, layer.shape, shape.width(), shape.height(), layer.cornerRadius);
        ctx.fillStrokeShape(shape);
      }} />
  );
}

// Phones: a finger on an unselected layer must scroll the strip, not drag the layer.
const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export interface CanvasProps {
  project: Project;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onActivate?: (id: string) => void; // a tap/click without a drag (opens the picker on an empty slot)
  onViewSlide?: (i: number) => void; // the slide in the middle of the view after a scroll
  onChange: (layerId: string, patch: Partial<Layer>) => void;
  stageRef: RefObject<Konva.Stage | null>;
}

export function Canvas({ project, selectedId, onSelect, onActivate, onViewSlide, onChange, stageRef }: CanvasProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [fontTick, setFontTick] = useState(0);
  useEffect(() => { fontsReady.then(() => setFontTick(1)); }, []);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(wrapRef.current!);
    return () => ro.disconnect();
  }, []);

  const { w, h } = canvasSize(project);
  const slide = SLIDE_SIZES[project.aspect];
  // Fit the whole strip if each slide stays readable (>= 320px or 85% of the
  // viewport); otherwise show one slide ~85% wide and scroll horizontally (phones).
  const fitAll = Math.min(box.w / w, box.h / h);
  const oneSlide = Math.min(box.h / h, (box.w * 0.85) / slide.w);
  const scale = (fitAll * slide.w >= Math.min(320, box.w * 0.85) ? fitAll : oneSlide) || 0.0001;

  // Keep the same slide in view when the scale changes (e.g. the layer panel opens).
  const prevScale = useRef(scale);
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (wrap && prevScale.current !== scale) wrap.scrollLeft *= scale / prevScale.current;
    prevScale.current = scale;
  }, [scale]);

  // iOS blanks canvases over ~16.7M px: cap each layer's pixel ratio for long strips.
  useEffect(() => {
    const pr = displayPixelRatio(window.devicePixelRatio || 1, w * scale, h * scale);
    stageRef.current?.getLayers().forEach(l => {
      if (l.getCanvas().getPixelRatio() !== pr) {
        l.getCanvas().setPixelRatio(pr);
        l.batchDraw();
      }
    });
  }, [w, h, scale, stageRef]);

  const selected = project.layers.find(l => l.id === selectedId);
  useEffect(() => {
    const tr = trRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    const node = selectedId ? stage.findOne((n: Konva.Node) => n.id() === selectedId) : undefined;
    tr.nodes(node ? [node] : []);
  }, [selectedId, project, stageRef, fontTick]);

  const common = (l: Layer) => ({
    id: l.id, x: l.x, y: l.y, width: l.width, rotation: l.rotation,
    // Backgrounds stay put; on touch they must not swallow the scroll either.
    draggable: !isBg(l) && (!coarse || l.id === selectedId),
    preventDefault: !isBg(l) && (!coarse || l.id === selectedId),
    onMouseDown: () => onSelect(l.id),
    onTap: () => { onSelect(l.id); onActivate?.(l.id); },
    onClick: () => onActivate?.(l.id),
    onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => {
      const n = e.target;
      const { dx, dy } = snapOffset(project, n.getClientRect({ relativeTo: n.getStage()! }), 8 / scale);
      if (dx || dy) n.position({ x: n.x() + dx, y: n.y() + dy });
    },
    onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => onChange(l.id, { x: e.target.x(), y: e.target.y() }),
    onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
      const n = e.target;
      const patch = {
        x: n.x(), y: n.y(), rotation: n.rotation(),
        width: Math.max(20, n.width() * n.scaleX()), height: Math.max(20, n.height() * n.scaleY()),
      };
      n.scale({ x: 1, y: 1 });
      onChange(l.id, patch);
    },
  });

  return (
    <div ref={wrapRef} className="canvas-wrap" onScroll={e => {
      const el = e.currentTarget;
      if (el.scrollWidth > el.clientWidth) onViewSlide?.(Math.min(project.slides - 1, Math.floor((el.scrollLeft + el.clientWidth / 2) / (slide.w * scale))));
    }}>
      <Stage
        ref={stageRef}
        width={w * scale}
        height={h * scale}
        scaleX={scale}
        scaleY={scale}
        onMouseDown={e => e.target === e.target.getStage() && onSelect(null)}
      >
        <KLayer>
          {/* preventDefault off so a finger on the background still scrolls the wrapper */}
          <Rect width={w} height={h} fill={project.background} preventDefault={false} onMouseDown={() => onSelect(null)} onTap={() => onSelect(null)} />
          {project.layers.map(l =>
            l.type === 'text' ? (
              <Text key={`${l.id}-${fontTick}`} {...common(l)} text={l.text} fontFamily={l.fontFamily} fontSize={l.fontSize}
                fontStyle={l.fontStyle ?? 'normal'} letterSpacing={l.letterSpacing ?? 0} fill={l.fill} align={l.align} />
            ) : l.type === 'shape' ? (
              <ShapeNode key={l.id} {...common(l)} layer={l} />
            ) : l.blobId && l.video ? (
              <VideoNode key={l.id} {...common(l)} layer={l} />
            ) : l.blobId ? (
              <PhotoNode key={l.id} {...common(l)} layer={l} />
            ) : (
              <SlotNode key={l.id} {...common(l)} layer={l} />
            ),
          )}
        </KLayer>
        {/* guides + transformer share one layer: one canvas fewer on phones */}
        <KLayer>
          <Group name="guides" listening={false}>
            {Array.from({ length: project.slides - 1 }, (_, i) => (
              <Line key={i} points={[(i + 1) * slide.w, 0, (i + 1) * slide.w, h]} stroke="#ff2d78" strokeWidth={2 / scale} dash={[8 / scale, 6 / scale]} />
            ))}
          </Group>
          <Transformer
            ref={trRef}
            rotationSnaps={[0, 90, 180, 270]}
            anchorSize={14}
            keepRatio={selected?.type === 'photo' && !!selected.blobId}
            rotateEnabled={!(selected && isBg(selected))}
            enabledAnchors={selected && isBg(selected) ? [] : selected?.type === 'text'
              ? ['middle-left', 'middle-right']
              : ['top-left', 'top-right', 'bottom-left', 'bottom-right']}
            boundBoxFunc={(oldBox, newBox) => (newBox.width < 20 || newBox.height < 20 ? oldBox : newBox)}
          />
        </KLayer>
      </Stage>
    </div>
  );
}

const isBg = (l: Layer) => l.type === 'photo' && !!l.background;
