import { observer } from 'mobx-react-lite';
import type { AppStore } from '../app/AppStore';

export const Library = observer(function Library({ store }: { store: AppStore }) {
  const { list, findings } = store.packs;
  const { activeSlot } = store.scene;
  return (
    <section>
      <h2>Files</h2>
      {list.length === 0 && <p className="note">Drop a folder with Spine files anywhere on the page.</p>}
      <ul className="rows">
        {list.map((pack) => {
          const problems = findings.get(pack.name)!.filter(({ level }) => level !== 'info');
          return (
            <li key={pack.name}>
              <button
                className="row draggable"
                disabled={!pack.data}
                draggable={pack.data !== null}
                title={pack.problem ?? `Drag to the scene or into a slot. Click to add to ${activeSlot?.slot ?? 'the centre'}.`}
                onDragStart={(event) => {
                  event.dataTransfer.setData('text/plain', pack.name);
                  store.startDrag({ kind: 'pack', name: pack.name });
                }}
                onDragEnd={store.endDrag}
                onClick={() => store.addToScene(pack.name, activeSlot)}
              >
                <span className="name">{pack.name}</span>
                {pack.data ? <span className="tag">{pack.info.version}</span> : <span className="tag bad">Not loaded</span>}
                {problems.length > 0 && (
                  <span className={`tag ${problems.some(({ level }) => level === 'error') ? 'bad' : 'warn'}`}>{problems.length} to check</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
});
