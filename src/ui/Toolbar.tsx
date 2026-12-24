import { toJS } from 'mobx';
import { observer } from 'mobx-react-lite';
import { useRef, type ChangeEvent } from 'react';
import type { AppStore } from '../app/AppStore';
import { createExample } from '../example/createExample';
import { readFileList } from '../files/readDrop';
import { writeScene } from '../scene/sceneFile';
import type { SceneView } from '../view/SceneView';
import { saveFile } from './saveFile';

const FRAMES = ['960×540', '540×960', '1920×1080', '1080×1920'];

export const Toolbar = observer(function Toolbar({ store, view }: { store: AppStore; view: SceneView | null }) {
  const files = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const { scene } = store;
  const frame = `${scene.frame.width}×${scene.frame.height}`;

  const open = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const list = readFileList(target.files!);
    // Lets the same files be opened again after they were changed.
    target.value = '';
    void store.openFiles(list);
  };

  return (
    <header className="toolbar">
      <h1>Spine Scene Viewer</h1>
      <input ref={files} type="file" multiple hidden onChange={open} />
      <input ref={folder} type="file" hidden onChange={open} {...{ webkitdirectory: '' }} />
      <button onClick={() => files.current!.click()}>Open files</button>
      <button onClick={() => folder.current!.click()}>Open folder</button>
      <button onClick={() => void createExample().then(store.openFiles)}>Load example</button>
      <span className="spacer" />
      <label className="inline">
        <input type="checkbox" checked={store.showSlots} onChange={store.toggleSlots} />
        Show slots
      </label>
      <label className="inline">
        Frame
        <select
          value={frame}
          onChange={({ target }) => {
            const [width, height] = target.value.split('×').map(Number);
            scene.setFrame({ width: width!, height: height! });
            view?.showFrame();
          }}
        >
          {[...new Set([...FRAMES, frame])].map((size) => (
            <option key={size}>{size}</option>
          ))}
        </select>
      </label>
      <button onClick={() => view?.showAll()}>Show all</button>
      <button
        disabled={scene.nodes.length === 0}
        onClick={() => saveFile('scene.json', writeScene(toJS({ frame: scene.frame, nodes: scene.nodes })))}
      >
        Save scene
      </button>
    </header>
  );
});
