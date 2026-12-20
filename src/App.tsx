import { useEffect, useState } from 'react';
import { EditorPage } from './EditorPage';
import { newProject } from './model';
import { listProjects, saveProject } from './store';

// Temporary (Task 5): opens the newest project. Replaced by hash routing in Task 7.
export default function App() {
  const [id, setId] = useState<string>();
  useEffect(() => {
    listProjects().then(async ps => {
      if (ps[0]) return setId(ps[0].id);
      const p = newProject();
      await saveProject(p);
      setId(p.id);
    });
  }, []);
  return id ? <EditorPage projectId={id} /> : null;
}
