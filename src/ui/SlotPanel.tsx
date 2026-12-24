import { observer } from 'mobx-react-lite';
import type { AppStore } from '../app/AppStore';
import type { Host } from '../scene/SceneStore';
import type { SceneView } from '../view/SceneView';
import { UndrawnNote, useDropTarget } from './SceneTree';

interface Props {
  store: AppStore;
  view: SceneView | null;
}

/** Choosing a container slot and filling it with one or more Spines. */
export const SlotPanel = observer(function SlotPanel({ store, view }: Props) {
  const { scene } = store;
  const owners = scene.nodes
    .map((node) => ({ id: node.id, slots: store.openSlots(node.id) }))
    .filter(({ slots }) => slots.length > 0);
  if (scene.nodes.length === 0) return null;

  return (
    <section className="slot-panel" aria-label="Slots">
      <h2>Slots</h2>
      {owners.length === 0 ? (
        <p className="note">
          No slots for other Spines here. Name a slot like <code>_iconContainer</code> to use it.
        </p>
      ) : (
        <select
          aria-label="Slot"
          value={scene.activeSlot ? slotKey(scene.activeSlot) : ''}
          onChange={({ target }) => scene.selectSlot(target.value ? (JSON.parse(target.value) as Host) : null)}
        >
          <option value="">Choose a slot</option>
          {owners.map(({ id, slots }) => (
            <optgroup key={id} label={id}>
              {slots.map((slot) => {
                const host = { node: id, slot };
                const count = scene.childrenOf(host).length;
                return (
                  <option key={slot} value={slotKey(host)}>
                    {slot}
                    {count > 0 && ` (${count})`}
                  </option>
                );
              })}
            </optgroup>
          ))}
        </select>
      )}
      {scene.activeSlot ? (
        <ChosenSlot store={store} view={view} host={scene.activeSlot} />
      ) : (
        owners.length > 0 && <p className="note">Or click a slot on the stage.</p>
      )}
    </section>
  );
});

const ChosenSlot = observer(function ChosenSlot({ store, view, host }: Props & { host: Host }) {
  const { scene, packs } = store;
  const drop = useDropTarget(store, host);
  const inside = scene.childrenOf(host);
  const files = packs.list.filter((pack) => pack.data);
  const over = store.isFileOver(host) ? 'drop-over' : drop.className;
  return (
    <>
      <div className={`slot-drop ${over}`} data-node={host.node} data-slot={host.slot} {...drop.handlers}>
        Drop Spines here
        <span className="note">From the Files list or your computer</span>
      </div>
      {files.length > 0 && (
        <details>
          <summary>Add from Files</summary>
          <ul className="rows">
            {files.map(({ name }) => (
              <li key={name}>
                <button className="row" onClick={() => store.addToScene(name, host)}>
                  <span className="name">{name}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      <h3>In this slot ({inside.length})</h3>
      {inside.length > 0 && <UndrawnNote view={view} host={host} />}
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
    </>
  );
});

const slotKey = ({ node, slot }: Host) => JSON.stringify({ node, slot });
