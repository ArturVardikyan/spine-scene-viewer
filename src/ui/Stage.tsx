import { observer } from 'mobx-react-lite';
import { useEffect, useRef } from 'react';
import type { AppStore } from '../app/AppStore';
import { SceneView, type Rect, type SlotMarker } from '../view/SceneView';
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
      {view && <SlotArea store={store} view={view} />}
      {view && <Markers store={store} view={view} />}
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

/** Highlights the chosen slot. Files from the computer can be dropped on it, see `useFileDrop`. */
const SlotArea = observer(function SlotArea({ store, view }: { store: AppStore; view: SceneView }) {
  const { activeSlot } = store.scene;
  if (!view.slotArea || !activeSlot) return null;
  const { x, y, width, height } = view.slotArea;
  return (
    <div className="slot-area" data-slot-drop style={{ transform: `translate(${x}px, ${y}px)`, width, height }}>
      <span>{activeSlot.slot}</span>
    </div>
  );
});

const Markers = observer(function Markers({ store, view }: { store: AppStore; view: SceneView }) {
  return (
    <>
      {view.markers.map((marker) => (
        <Marker key={`${marker.host.node}/${marker.host.slot}`} store={store} marker={marker} />
      ))}
    </>
  );
});

function Marker({ store, marker: { host, x, y } }: { store: AppStore; marker: SlotMarker }) {
  const drop = useDropTarget(store, host);
  return (
    <div className={`marker ${drop.className}`} style={{ left: x, top: y }} {...drop.handlers}>
      {host.slot}
    </div>
  );
}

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
