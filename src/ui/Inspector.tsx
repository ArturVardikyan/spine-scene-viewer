import { observer } from 'mobx-react-lite';
import type { AppStore } from '../app/AppStore';
import type { SkeletonInfo } from '../files/skeleton';
import type { Host, SceneNode } from '../scene/SceneStore';
import type { SceneView } from '../view/SceneView';
import { NumberField } from './NumberField';

interface Props {
  store: AppStore;
  view: SceneView | null;
}

export const Inspector = observer(function Inspector({ store, view }: Props) {
  const { scene, packs } = store;
  const node = scene.selected;
  if (!node) return <p className="note padded">Click a Spine on the stage or in the scene list.</p>;

  const info = packs.packs.get(node.pack)?.info;
  const siblings = scene.childrenOf(node.host);
  const index = siblings.indexOf(node);
  const set = (settings: Parameters<typeof scene.update>[1]) => scene.update(node.id, settings);

  return (
    <div className="padded" key={node.id}>
      <h2 className="name">{node.id}</h2>
      {!info && <p className="note">The files of “{node.pack}” are not loaded. Drop them on the page.</p>}
      {info && (
        <>
          <Choices title="Skins" names={info.skins} current={node.skin} onChoose={(skin) => set({ skin })} />
          <Choices
            title="Animations"
            names={info.animations}
            current={node.animation}
            onChoose={(animation) => {
              view?.seek(node.id, 0);
              set({ animation, playing: true });
            }}
          />
          {view && <Playback store={store} view={view} node={node} />}
          <SlotSelect store={store} node={node} info={info} />
        </>
      )}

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

/** Choosing a slot highlights it on the stage and opens its drop area. */
const SlotSelect = observer(function SlotSelect(props: { store: AppStore; node: SceneNode; info: SkeletonInfo }) {
  const { store, node, info } = props;
  const { scene } = store;
  const others = info.slots.filter((slot) => !info.containers.includes(slot));
  const current = scene.activeSlot?.node === node.id ? scene.activeSlot.slot : '';
  const choose = (slot: string) => scene.selectSlot(slot ? { node: node.id, slot } : null);
  return (
    <section>
      <h3>Slots ({info.slots.length})</h3>
      {info.containers.length > 0 && (
        <div className="choices">
          {info.containers.map((slot) => {
            const count = scene.childrenOf({ node: node.id, slot }).length;
            return (
              <button key={slot} aria-pressed={slot === current} onClick={() => choose(slot === current ? '' : slot)}>
                {slot}
                {count > 0 && ` (${count})`}
              </button>
            );
          })}
        </div>
      )}
      {others.length > 0 && (
        <label className="field">
          Other slots
          <select value={others.includes(current) ? current : ''} onChange={({ target }) => choose(target.value)}>
            <option value="">Choose a slot</option>
            {others.map((slot) => (
              <option key={slot}>{slot}</option>
            ))}
          </select>
        </label>
      )}
    </section>
  );
});

function Choices(props: { title: string; names: string[]; current: string | null; onChoose: (name: string) => void }) {
  const { title, names, current, onChoose } = props;
  return (
    <section>
      <h3>
        {title} ({names.length})
      </h3>
      <div className="choices">
        {names.map((name) => (
          <button key={name} aria-pressed={name === current} onClick={() => onChoose(name)}>
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}

const Playback = observer(function Playback({ store, view, node }: Props & { view: SceneView; node: SceneNode }) {
  const { time, duration } = view.playback;
  const { update } = store.scene;
  return (
    <section>
      <h3>Playback</h3>
      <div className="buttons">
        <button onClick={() => update(node.id, { playing: !node.playing })}>{node.playing ? 'Pause' : 'Play'}</button>
        <button
          onClick={() => {
            view.seek(node.id, 0);
            update(node.id, { playing: true });
          }}
        >
          Restart
        </button>
        <label className="check">
          <input type="checkbox" checked={node.loop} onChange={() => update(node.id, { loop: !node.loop })} />
          Loop
        </label>
      </div>
      <label className="slider">
        <span>
          Time <output>{`${time.toFixed(2)} / ${duration.toFixed(2)} s`}</output>
        </span>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.01}
          value={time}
          disabled={duration === 0}
          onChange={({ target }) => {
            update(node.id, { playing: false });
            view.seek(node.id, Number(target.value));
          }}
        />
      </label>
      <label className="slider">
        <span>
          Speed <output>×{node.speed}</output>
        </span>
        <input
          type="range"
          min={0.1}
          max={3}
          step={0.1}
          value={node.speed}
          onChange={({ target }) => update(node.id, { speed: Number(target.value) })}
        />
      </label>
    </section>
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
