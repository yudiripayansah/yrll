import type Konva from 'konva';
import { useRef, useState } from 'react';
import { Canvas } from './Canvas';
import { newProject, type Layer, type Project } from './model';
import { exportSlides } from './slice';

// Temporary harness (Task 3): replaced by routing in Task 7.
const demo: Project = {
  ...newProject('demo'),
  layers: [{ id: 't1', type: 'text', x: 800, y: 600, width: 600, height: 100, rotation: 0, text: 'Seamless!', fontFamily: 'Georgia', fontSize: 120, fill: '#222', align: 'center' }],
};

export default function App() {
  const [project, setProject] = useState(demo);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const change = (id: string, patch: Partial<Layer>) =>
    setProject(p => ({ ...p, layers: p.layers.map(l => (l.id === id ? ({ ...l, ...patch } as Layer) : l)) }));

  return (
    <div className="app">
      <button
        onClick={async () => {
          const files = await exportSlides(stageRef.current!, project);
          (window as unknown as { __files: File[] }).__files = files;
          files.forEach(f => window.open(URL.createObjectURL(f)));
        }}
      >
        Ekspor
      </button>
      <Canvas project={project} selectedId={selectedId} onSelect={setSelectedId} onChange={change} stageRef={stageRef} />
    </div>
  );
}
