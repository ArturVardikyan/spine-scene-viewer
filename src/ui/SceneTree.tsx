import { observer } from 'mobx-react-lite';
import { useState, type DragEvent } from 'react';
import type { AppStore } from '../app/AppStore';
import { sameHost, type Host, type SceneNode } from '../scene/SceneStore';
import type { SceneView } from '../view/SceneView';

interface Props {
  store: AppStore;
  view: SceneView | null;
}

export const SceneTree = observer(function SceneTree({ store, view }: Props) {
  const drop = useDropTarget(store, null);
  const nodes = store.scene.childrenOf(null);
  return (
    <section className={`grow ${drop.className}`} {...drop.handlers}>
      <h2>Scene</h2>
      {nodes.length === 0 ? (
        <p className="note">Drag a file here or onto the stage.</p>
      ) : (
        <ul className="rows tree">
          {nodes.map((node) => (
            <TreeNode key={node.id} store={store} view={view} node={node} />
          ))}
        </ul>
      )}
    </section>
  );
});

const TreeNode = observer(function TreeNode({ store, view, node }: Props & { node: SceneNode }) {
  const { scene, packs } = store;
  const pack = packs.packs.get(node.pack);
  const slots = store.openSlots(node.id);
  return (
    <li>
      <div className="row-line">
        <button
          className="row draggable"
          aria-pressed={scene.selectedId === node.id}
          draggable
          onDragStart={(event) => {
            event.stopPropagation();
            event.dataTransfer.setData('text/plain', node.id);
            store.startDrag({ kind: 'node', id: node.id });
          }}
          onDragEnd={store.endDrag}
          onClick={() => scene.select(node.id)}
        >
          <span className="name">{node.id}</span>
          {!pack?.data && <span className="tag bad">File not loaded</span>}
        </button>
        <button
          className="icon"
          aria-label={node.visible ? `Hide ${node.id}` : `Show ${node.id}`}
          title={node.visible ? 'Hide' : 'Show'}
          onClick={() => scene.update(node.id, { visible: !node.visible })}
        >
          {node.visible ? '●' : '○'}
        </button>
      </div>
      {pack && slots.length > 0 && (
        <ul>
          {slots.map((slot) => (
            <TreeSlot key={slot} store={store} view={view} host={{ node: node.id, slot }} />
          ))}
        </ul>
      )}
    </li>
  );
});

const TreeSlot = observer(function TreeSlot({ store, view, host }: Props & { host: Host }) {
  const drop = useDropTarget(store, host);
  const nodes = store.scene.childrenOf(host);
  const active = store.scene.isActiveSlot(host);
  return (
    <li className={`slot ${drop.className}`} {...drop.handlers}>
      <button
        className="slot-name"
        aria-pressed={active}
        title="Choose this slot to fill it"
        onClick={() => store.scene.selectSlot(active ? null : host)}
      >
        {host.slot}
      </button>
      {nodes.length > 0 && <UndrawnNote view={view} host={host} />}
      {nodes.length > 0 && (
        <ul>
          {nodes.map((node) => (
            <TreeNode key={node.id} store={store} view={view} node={node} />
          ))}
        </ul>
      )}
    </li>
  );
});

/** Explains why the content of a slot is not on the stage. */
export const UndrawnNote = observer(function UndrawnNote({ view, host }: { view: SceneView | null; host: Host }) {
  if (!view?.undrawnSlots.some((slot) => sameHost(slot, host))) return null;
  return <p className="tag bad">Hidden now: the animation switches this slot off</p>;
});

/** Lets a file or a node be dropped into a slot, or into the scene when `host` is `null`. */
export function useDropTarget(store: AppStore, host: Host | null) {
  const [over, setOver] = useState(false);
  const handlers = {
    onDragOver: (event: DragEvent) => {
      if (!store.dragged) return;
      // The innermost slot under the cursor decides, even when it refuses the drop.
      event.stopPropagation();
      if (!store.canDrop(host)) return;
      event.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (event: DragEvent) => {
      if (!store.dragged) return;
      event.preventDefault();
      event.stopPropagation();
      setOver(false);
      store.drop(host);
    },
  };
  return { handlers, className: over ? 'drop-over' : '' };
}
