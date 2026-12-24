import { observer } from 'mobx-react-lite';
import { useEffect, useRef } from 'react';
import type { AppStore } from '../app/AppStore';
import { SceneView, type Rect, type SlotBox } from '../view/SceneView';
import { useDropTarget } from './SceneTree';

interface Props {
  store: AppStore;
  view: SceneView | null;
  onView: (view: SceneView | null) => void;
}

export const Stage = observer(function Stage({ store, view, onView }: Props) {
  const canvas = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const created = new SceneView(canvas.current!, store);
    onView(created);
    return () => {
      onView(null);
      created.destroy();
    };
  }, [store, onView]);

  return (
    <main
      className="stage"
      onDragOver={(event) => {
        if (store.canDrop(null)) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!store.dragged || !view) return;
        event.preventDefault();
        const { x, y } = view.toScene(event.clientX, event.clientY);
        store.drop(null, x, y);
      }}
    >
      {view && <Outline view={view} kind="frame" />}
      <div ref={canvas} className="canvas" />
      {view && <Outline view={view} kind="selection" />}
      {view && <SlotBoxes store={store} view={view} />}
      {store.scene.nodes.length === 0 && (
        <p className="hint">
          Drop a folder with Spine files here, or press “Load example”.
          <br />
          Files are read in this browser and are not sent anywhere.
        </p>
      )}
      {store.loading && <p className="hint">Loading…</p>}
      {store.messages.length > 0 && (
        <div className="messages" role="alert">
          <ul>
            {store.messages.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
          <button onClick={store.dismissMessages}>Close</button>
        </div>
      )}
      {view && <StatsLine view={view} />}
    </main>
  );
});

const Outline = observer(function Outline({ view, kind }: { view: SceneView; kind: 'frame' | 'selection' }) {
  const rect: Rect | null = view[kind];
  if (!rect) return null;
  const { x, y, width, height } = rect;
  return <div className={kind} style={{ transform: `translate(${x}px, ${y}px)`, width, height }} />;
});

/** Outlines the container slots. All of them show while something is dragged. */
const SlotBoxes = observer(function SlotBoxes({ store, view }: { store: AppStore; view: SceneView }) {
  const { dragged, fileDrag, showSlots, scene } = store;
  const boxes = view.slotBoxes.filter(({ host }) =>
    dragged ? store.canDrop(host) : fileDrag || showSlots || scene.isActiveSlot(host),
  );
  return (
    <>
      {boxes.map((box) => (
        <SlotOutline key={`${box.host.node}/${box.host.slot}`} store={store} box={box} />
      ))}
    </>
  );
});

/** A click chooses the slot, a drop fills it. In a filled slot only the name takes clicks: the Spine is under it. */
const SlotOutline = observer(function SlotOutline({ store, box }: { store: AppStore; box: SlotBox }) {
  const { host, x, y, width, height } = box;
  const { scene } = store;
  const drop = useDropTarget(store, host);
  const filled = scene.childrenOf(host).length > 0;
  const over = store.isFileOver(host) ? 'drop-over' : drop.className;
  return (
    <button
      className={`slot-box ${filled ? 'filled' : ''} ${over}`}
      aria-pressed={scene.isActiveSlot(host)}
      title={`${host.node} → ${host.slot}`}
      data-node={host.node}
      data-slot={host.slot}
      style={{ transform: `translate(${x}px, ${y}px)`, width, height }}
      onClick={() => scene.selectSlot(host)}
      {...drop.handlers}
    >
      <span>{host.slot}</span>
    </button>
  );
});

const StatsLine = observer(function StatsLine({ view }: { view: SceneView }) {
  const { fps, drawCalls, spines, bones, slots, textureBytes } = view.stats;
  const values: [string, string | number][] = [
    ['FPS', fps],
    ['Draw calls', drawCalls],
    ['Spines', spines],
    ['Bones', bones],
    ['Slots', slots],
    ['Textures', `${(textureBytes / 1024 / 1024).toFixed(1)} MB`],
  ];
  return (
    <dl className="stats">
      {values.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
});
