import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import type { AppStore } from '../app/AppStore';
import { readDrop } from '../files/readDrop';
import type { Host } from '../scene/SceneStore';
import type { SceneView } from '../view/SceneView';
import { ChecksPanel } from './ChecksPanel';
import { Inspector } from './Inspector';
import { PlaybackBar } from './PlaybackBar';
import { Library } from './Library';
import { SlotPanel } from './SlotPanel';
import { SceneTree } from './SceneTree';
import { Stage } from './Stage';
import { Toolbar } from './Toolbar';

export const App = observer(function App({ store }: { store: AppStore }) {
  const [view, setView] = useState<SceneView | null>(null);
  const [tab, setTab] = useState<'inspector' | 'checks'>('inspector');
  const { fileDrag } = store;
  useFileDrop(store);

  return (
    <div className="app" data-dragging={store.dragged ? '' : undefined} data-files={fileDrag ? '' : undefined}>
      <Toolbar store={store} view={view} />
      <aside className="side" aria-label="Files and scene">
        <Library store={store} />
        <SceneTree store={store} view={view} />
      </aside>
      <Stage store={store} view={view} onView={setView} />
      <aside className="side" aria-label="Details">
        <SlotPanel store={store} view={view} />
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'inspector'} onClick={() => setTab('inspector')}>
            Selected Spine
          </button>
          <button role="tab" aria-selected={tab === 'checks'} onClick={() => setTab('checks')}>
            Checks
          </button>
        </div>
        {tab === 'inspector' ? <Inspector store={store} /> : <ChecksPanel store={store} />}
      </aside>
      <PlaybackBar store={store} view={view} />
      <footer className="license" role="note">
        <strong>Spine Editor license required.</strong> This page contains the Spine Runtimes by Esoteric Software. You need
        your own <a href="https://esotericsoftware.com/spine-purchase">Spine Editor license</a> to use it.{' '}
        <a href="licenses/SPINE-RUNTIMES-LICENSE.txt">Runtimes license</a>
      </footer>
      {fileDrag && (
        <div className="drop-files">
          {fileDrag.host ? `Drop to place in ${fileDrag.host.slot}` : 'Drop to open, or drop on a slot to place there'}
        </div>
      )}
    </div>
  );
});

/**
 * Files from the computer can be dropped anywhere on the page. Over an element
 * with `data-slot` they also go into that slot.
 */
function useFileDrop(store: AppStore): void {
  useEffect(() => {
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;
    const hostUnder = ({ target }: DragEvent): Host | null => {
      const { node, slot } = (target instanceof Element && target.closest<HTMLElement>('[data-slot]')?.dataset) || {};
      return node && slot ? { node, slot } : null;
    };
    const over = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      store.setFileDrag({ host: hostUnder(event) });
    };
    const leave = (event: DragEvent) => {
      if (event.relatedTarget === null) store.setFileDrag(null);
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      store.setFileDrag(null);
      const host = hostUnder(event);
      void readDrop(event.dataTransfer!).then((files) => store.openFiles(files, host));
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
}
