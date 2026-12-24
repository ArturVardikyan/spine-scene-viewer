import { observer } from 'mobx-react-lite';
import type { AppStore } from '../app/AppStore';
import { isSlotDrawn } from '../files/skeleton';
import { useDropTarget } from './SceneTree';

/** The chosen slot: a place to drop Spines into it and the list of those already inside. */
export const SlotPanel = observer(function SlotPanel({ store }: { store: AppStore }) {
  const { scene, packs } = store;
  const { activeSlot } = scene;
  const drop = useDropTarget(store, activeSlot);
  const owner = scene.find(activeSlot?.node ?? null);
  if (!activeSlot || !owner) return null;

  const inside = scene.childrenOf(activeSlot);
  const json = packs.packs.get(owner.pack)?.json;
  return (
    <section className="slot-panel" aria-label="Chosen slot">
      <div className="row-line">
        <h2 className="name">{activeSlot.slot}</h2>
        <button onClick={() => scene.selectSlot(null)}>Close</button>
      </div>
      <p className="note">
        In{' '}
        <button className="link" onClick={() => scene.select(owner.id)}>
          {owner.id}
        </button>
      </p>
      <div className={`slot-drop ${drop.className}`} data-slot-drop {...drop.handlers}>
        Drop Spines here
        <span className="note">Files from your computer or from the Files list, several at once</span>
      </div>
      {json && !isSlotDrawn(json, activeSlot.slot, owner.skin) && (
        <p className="tag bad">Not drawn: no image in this skin</p>
      )}
      {inside.length > 0 && (
        <ul className="rows">
          {inside.map((node) => (
            <li key={node.id} className="row-line">
              <button className="row" aria-pressed={scene.selectedId === node.id} onClick={() => scene.select(node.id)}>
                <span className="name">{node.id}</span>
              </button>
              <button className="icon" aria-label={`Remove ${node.id}`} title="Remove" onClick={() => scene.remove(node.id)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
});
