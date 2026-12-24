import { observer } from 'mobx-react-lite';
import type { AppStore } from '../app/AppStore';
import type { Host, SceneNode } from '../scene/SceneStore';
import { NumberField } from './NumberField';

/** Place and order of the selected Spine. Its look is set in the bar under the stage. */
export const Inspector = observer(function Inspector({ store }: { store: AppStore }) {
  const { scene, packs } = store;
  const node = scene.selected;
  if (!node) return <p className="note padded">Click a Spine on the stage or in the scene list.</p>;

  const isLoaded = packs.packs.has(node.pack);
  const siblings = scene.childrenOf(node.host);
  const index = siblings.indexOf(node);
  const set = (settings: Parameters<typeof scene.update>[1]) => scene.update(node.id, settings);

  return (
    <div className="padded" key={node.id}>
      <h2 className="name">{node.id}</h2>
      {!isLoaded && <p className="note">The files of “{node.pack}” are not loaded. Drop them on the page.</p>}
      <section>
        <h3>Position</h3>
        <div className="fields">
          <NumberField label="X" value={node.x} onChange={(x) => set({ x })} />
          <NumberField label="Y" value={node.y} onChange={(y) => set({ y })} />
          <NumberField label="Scale" value={node.scale} step={0.05} min={0.01} onChange={(scale) => set({ scale })} />
        </div>
        <label className="check">
          <input type="checkbox" checked={node.flipped} onChange={() => set({ flipped: !node.flipped })} />
          Flip vertically
        </label>
        <PlaceSelect store={store} node={node} />
        <div className="buttons">
          <button disabled={index <= 0} onClick={() => scene.reorder(node.id, -1)}>
            Move back
          </button>
          <button disabled={index === siblings.length - 1} onClick={() => scene.reorder(node.id, 1)}>
            Move forward
          </button>
          <button onClick={() => scene.remove(node.id)}>Remove</button>
        </div>
      </section>
    </div>
  );
});

/** The same as dragging the node in the scene list, for the keyboard. */
const PlaceSelect = observer(function PlaceSelect({ store, node }: { store: AppStore; node: SceneNode }) {
  const { scene } = store;
  const hosts: (Host | null)[] = [
    null,
    ...scene.nodes.flatMap((other) => store.openSlots(other.id).map((slot) => ({ node: other.id, slot }))),
  ].filter((host) => scene.canPlace(node.id, host));
  const current = hosts.findIndex((host) => title(host) === title(node.host));
  return (
    <label className="field">
      Placed in
      <select value={current} onChange={({ target }) => scene.place(node.id, hosts[Number(target.value)]!)}>
        {hosts.map((host, index) => (
          <option key={title(host)} value={index}>
            {title(host)}
          </option>
        ))}
      </select>
    </label>
  );
});

function title(host: Host | null): string {
  return host ? `${host.node} → ${host.slot}` : 'Scene';
}
