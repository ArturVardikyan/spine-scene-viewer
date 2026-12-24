import { observer } from 'mobx-react-lite';
import type { AppStore } from '../app/AppStore';
import type { SceneNode } from '../scene/SceneStore';
import type { SceneView } from '../view/SceneView';

/** The look of the selected Spine, the same for one on the scene and one inside a slot. */
export const PlaybackBar = observer(function PlaybackBar({ store, view }: { store: AppStore; view: SceneView | null }) {
  const node = store.scene.selected;
  const info = node && store.packs.packs.get(node.pack)?.info;
  if (!node || !info || !view) {
    return (
      <section className="playback" aria-label="Animation">
        <p className="note">Click a Spine to change its skin and animation.</p>
      </section>
    );
  }
  const set = (settings: Parameters<typeof store.scene.update>[1]) => store.scene.update(node.id, settings);
  return (
    <section className="playback" aria-label="Animation" key={node.id}>
      <h2 className="name">{node.id}</h2>
      <Choice label="Skin" names={info.skins} current={node.skin} onChoose={(skin) => set({ skin })} />
      <Choice
        label="Animation"
        names={info.animations}
        current={node.animation}
        onChoose={(animation) => {
          view.seek(node.id, 0);
          set({ animation, playing: true });
        }}
      />
      <button className="play" onClick={() => set({ playing: !node.playing })}>
        {node.playing ? 'Pause' : 'Play'}
      </button>
      <button
        onClick={() => {
          view.seek(node.id, 0);
          set({ playing: true });
        }}
      >
        Restart
      </button>
      <Timeline store={store} view={view} node={node} />
      <label className="check">
        <input type="checkbox" checked={node.loop} onChange={() => set({ loop: !node.loop })} />
        Loop
      </label>
      <label className="slider speed">
        <span>
          Speed <output>×{node.speed}</output>
        </span>
        <input
          type="range"
          min={0.1}
          max={3}
          step={0.1}
          value={node.speed}
          onChange={({ target }) => set({ speed: Number(target.value) })}
        />
      </label>
    </section>
  );
});

function Choice(props: { label: string; names: string[]; current: string | null; onChoose: (name: string) => void }) {
  const { label, names, current, onChoose } = props;
  return (
    <label className="field">
      {label} ({names.length})
      <select value={current ?? ''} disabled={names.length === 0} onChange={({ target }) => onChoose(target.value)}>
        {current === null && <option value="">None</option>}
        {names.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
    </label>
  );
}

const Timeline = observer(function Timeline(props: { store: AppStore; view: SceneView; node: SceneNode }) {
  const { store, view, node } = props;
  const { time, duration } = view.playback;
  return (
    <label className="slider timeline">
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
          store.scene.update(node.id, { playing: false });
          view.seek(node.id, Number(target.value));
        }}
      />
    </label>
  );
});
