import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import type { AppStore } from '../app/AppStore';
import { readDrop } from '../files/readDrop';
import type { SceneView } from '../view/SceneView';
import { ChecksPanel } from './ChecksPanel';
import { Inspector } from './Inspector';
import { Library } from './Library';
import { SceneTree } from './SceneTree';
import { Stage } from './Stage';
import { Toolbar } from './Toolbar';

export const App = observer(function App({ store }: { store: AppStore }) {
  const [view, setView] = useState<SceneView | null>(null);
  const [tab, setTab] = useState<'inspector' | 'checks'>('inspector');
  const draggingFiles = useFileDrop(store);

  return (
    <div className="app">
      <Toolbar store={store} view={view} />
      <aside className="side" aria-label="Files and scene">
        <Library store={store} />
        <SceneTree store={store} />
      </aside>
      <Stage store={store} view={view} onView={setView} />
      <aside className="side" aria-label="Details">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'inspector'} onClick={() => setTab('inspector')}>
            Selected Spine
          </button>
          <button role="tab" aria-selected={tab === 'checks'} onClick={() => setTab('checks')}>
            Checks
          </button>
        </div>
        {tab === 'inspector' ? <Inspector store={store} view={view} /> : <ChecksPanel store={store} />}
      </aside>
      <footer className="license" role="note">
        <strong>Spine Editor license required.</strong> This page contains the Spine Runtimes by Esoteric Software. You need
        your own <a href="https://esotericsoftware.com/spine-purchase">Spine Editor license</a> to use it.{' '}
        <a href="licenses/SPINE-RUNTIMES-LICENSE.txt">Runtimes license</a>
      </footer>
      {draggingFiles && <div className="drop-files">Drop Spine files or a scene</div>}
    </div>
  );
});

/** Files from the computer can be dropped anywhere on the page. */
function useFileDrop(store: AppStore): boolean {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;
    const over = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setActive(true);
    };
    const leave = (event: DragEvent) => {
      if (event.relatedTarget === null) setActive(false);
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setActive(false);
      void readDrop(event.dataTransfer!).then(store.openFiles);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [store]);
  return active;
}
