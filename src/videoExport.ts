// MP4 export for slides that contain video, fully in the browser (WebCodecs via mediabunny).
// Loaded lazily: projects without video never download it.
import type Konva from 'konva';
import {
  ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, canEncodeAudio, canEncodeVideo,
  CanvasSink, CanvasSource, Input, Mp4OutputFormat, Output, QUALITY_HIGH, QUALITY_MEDIUM,
} from 'mediabunny';
import { bounds, type PhotoLayer, type Project } from './model';
import { fileName, overlaps, sliceRects } from './slice';
import { getBlob } from './store';

export const MAX_VIDEO_SECONDS = 60; // Instagram carousel limit per video
const FPS = 30;

// Duration of a video blob, for the import warning and the slide length.
export async function videoInfo(blob: Blob): Promise<{ width: number; height: number; duration: number }> {
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('File ini tidak berisi video');
  return { width: track.displayWidth, height: track.displayHeight, duration: await input.computeDuration() };
}

// Slide i as MP4: every frame, each video layer in the slide gets the decoded frame for
// that moment (synchronised across slides, so a panorama video stays seamless), then the
// slide is rendered like a JPG. Shorter videos loop to the longest one (max 60 s).
// Guides must already be hidden (exportSlides does this). `atScale1` puts the stage back at
// scale 1 before every frame: the UI may rewrite the display scale while frames encode.
export async function exportVideoSlide(
  stage: Konva.Stage, p: Project, i: number, onProgress: (f: number) => void, atScale1: () => void = () => {},
): Promise<File> {
  const r = sliceRects(p)[i];
  if (!(await canEncodeVideo('avc', { width: r.width, height: r.height }))) {
    throw new Error('Browser ini belum bisa membuat video MP4. Pakai Chrome, Edge, atau Safari versi terbaru.');
  }
  const layers = p.layers.filter((l): l is PhotoLayer => l.type === 'photo' && !!l.video && !!l.blobId && overlaps(bounds(l), r));
  const srcs = await Promise.all(layers.map(async l => {
    const blob = await getBlob(l.blobId);
    if (!blob) throw new Error('Video tidak ditemukan di penyimpanan');
    const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error('File ini tidak berisi video');
    const node = stage.findOne((n: Konva.Node) => n.id() === l.id) as Konva.Image | undefined;
    if (!node) throw new Error('Layer video tidak ditemukan');
    return { l, input, track, node, duration: Math.max(1 / FPS, await input.computeDuration()) };
  }));
  const duration = Math.min(MAX_VIDEO_SECONDS, Math.max(...srcs.map(s => s.duration)));
  const n = Math.max(1, Math.round(duration * FPS));

  const canvas = Object.assign(document.createElement('canvas'), { width: r.width, height: r.height });
  const ctx = canvas.getContext('2d')!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const video = new CanvasSource(canvas, { codec: 'avc', bitrate: QUALITY_HIGH });
  output.addVideoTrack(video, { frameRate: FPS });

  // Sound comes from the longest video that is not muted (if the browser can encode AAC).
  const voice = srcs.filter(s => !s.l.muted).sort((a, b) => b.duration - a.duration)[0];
  const audioTrack = voice ? await voice.input.getPrimaryAudioTrack() : null;
  const audio = audioTrack && (await canEncodeAudio('aac', { numberOfChannels: audioTrack.numberOfChannels, sampleRate: audioTrack.sampleRate }))
    ? new AudioBufferSource({ codec: 'aac', bitrate: QUALITY_MEDIUM })
    : null;
  if (audio) output.addAudioTrack(audio);

  await output.start();
  const prev = srcs.map(s => s.node.image());
  try {
    const frames = srcs.map(s =>
      new CanvasSink(s.track, { poolSize: 2 }).canvasesAtTimestamps(Array.from({ length: n }, (_, k) => (k / FPS) % s.duration)),
    );
    for (let k = 0; k < n; k++) {
      const got = await Promise.all(frames.map(f => f.next()));
      got.forEach((g, j) => { if (!g.done && g.value) srcs[j].node.image(g.value.canvas as HTMLCanvasElement); });
      // ponytail: a fresh slide canvas per frame (~1800 for 60 s); render into one reused canvas if export is too slow.
      atScale1();
      ctx.drawImage(stage.toCanvas({ ...r, pixelRatio: 1 }), 0, 0);
      await video.add(k / FPS, 1 / FPS);
      onProgress(k / n);
    }
    if (audio && audioTrack) {
      for await (const b of new AudioBufferSink(audioTrack).buffers(0, duration)) await audio.add(b.buffer);
    }
    await output.finalize();
  } catch (e) {
    await output.cancel();
    throw e;
  } finally {
    srcs.forEach((s, j) => s.node.image(prev[j]));
  }
  return new File([output.target.buffer!], fileName(p.name, i, 'mp4'), { type: 'video/mp4' });
}
