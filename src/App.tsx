import { useEffect, useState } from 'react';
import { EditorPage } from './EditorPage';
import { ProjectList } from './ProjectList';

// Hash routing: #/ = project list, #/p/<id> = editor.
export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const id = hash.match(/^#\/p\/(.+)$/)?.[1];
  return id ? <EditorPage key={id} projectId={id} /> : <ProjectList />;
}
