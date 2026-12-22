import { toJS } from 'mobx';
import { observer } from 'mobx-react-lite';
import type { AppStore } from '../app/AppStore';
import { CHECK_IDS, CHECK_TITLES } from '../checks/config';
import { saveFile } from './saveFile';

const LEVELS = { error: 'Error', warning: 'Warning', info: 'Note' };

export const ChecksPanel = observer(function ChecksPanel({ store: { packs } }: { store: AppStore }) {
  const { list, findings, checks } = packs;
  return (
    <div className="padded">
      {list.length === 0 && <p className="note">Open Spine files to check them.</p>}
      {list.map((pack) => {
        const found = findings.get(pack.name)!;
        return (
          <section key={pack.name}>
            <h3>{pack.name}</h3>
            {pack.problem && <p className="problem">Not loaded: {pack.problem}</p>}
            {found.length === 0 && !pack.problem && <p className="note">No problems found.</p>}
            <ul className="findings">
              {found.map(({ check, level, message }) => (
                <li key={check + message} className={level}>
                  <strong>{LEVELS[level]}</strong> {message}
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section>
        <h3>Rules</h3>
        {CHECK_IDS.map((id) => (
          <label key={id} className="check">
            <input type="checkbox" checked={checks.enabled[id]} onChange={() => packs.toggleCheck(id)} />
            {CHECK_TITLES[id]}
          </label>
        ))}
        <p className="note">
          Required skins, animations and slots are set in a rules file. Save it, edit “expected” and drop it on the page.
        </p>
        <button onClick={() => saveFile('project.checks.json', JSON.stringify(toJS(checks), null, 2))}>
          Save rules
        </button>
      </section>
    </div>
  );
});
