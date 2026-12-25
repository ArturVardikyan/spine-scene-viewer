import { describe, expect, it } from 'vitest';
import { createDefaultChecks, parseChecksConfig, type ChecksConfig } from '../src/checks/config';
import { runChecks, type CheckInput } from '../src/checks/runChecks';
import { button, mistakes, panel, star } from '../src/example/skeletons';
import type { AtlasPage } from '../src/files/atlas';
import type { SkeletonJson } from '../src/files/skeleton';

const atlas = (...names: string[]): AtlasPage[] => [
  { name: 'page.png', premultiplied: false, regions: names.map((name) => ({ name, x: 0, y: 0, width: 1, height: 1 })) },
];

/** Findings as "check: message" for a skeleton without other problems. */
function check(skeleton: SkeletonJson, input: Partial<CheckInput> = {}, config: ChecksConfig = createDefaultChecks()) {
  const whole = { skeleton: { spine: '4.1.24' }, ...skeleton };
  return runChecks({ file: 'ui', skeleton: whole, atlas: atlas(), missingPages: [], ...input }, config).map(
    (finding) => `${finding.check}: ${finding.message}`,
  );
}

const root = { name: 'root' };
const flipped = { name: 'text', parent: 'root', scaleY: -1 };

describe('runChecks', () => {
  it('finds nothing in the correct examples', () => {
    expect(check(panel, { atlas: atlas('plate', 'ribbon', 'placeholder') })).toEqual([]);
    expect(check(button, { atlas: atlas('green', 'gold', 'arrow', 'placeholder') })).toEqual([]);
    expect(check(star, { atlas: atlas('rays', 'star') })).toEqual([]);
  });

  it('finds every mistake of the broken example, errors first', () => {
    const findings = runChecks(
      { file: 'ui', skeleton: mistakes, atlas: atlas('plate', 'forgotten'), missingPages: [] },
      createDefaultChecks(),
    );
    expect(findings.map(({ level, check: id }) => [level, id])).toEqual([
      ['error', 'names'],
      ['warning', 'container-names'],
      ['warning', 'container-attachments'],
      ['warning', 'container-orientation'],
      ['info', 'atlas-unused'],
    ]);
  });

  it('compares versions by their numbers, not by their first characters', () => {
    expect(check({ skeleton: { spine: '4.1.24' } })).toEqual([]);
    expect(check({ skeleton: { spine: '4.10.0' } })[0]).toContain('4.10.0');
    expect(check({ skeleton: {} })[0]).toContain('unknown version');
  });

  it('reports animations of missing bones and slots', () => {
    const animations = { idle: { bones: { root: {}, arm: {} }, slots: { hat: {} } } };
    expect(check({ bones: [root], animations })).toEqual([
      'references: Animation "idle" moves a bone that does not exist: "arm".',
      'references: Animation "idle" changes a slot that does not exist: "hat".',
    ]);
  });

  it('counts flips along the whole chain of bones', () => {
    const slots = [{ name: '_textContainer', bone: 'text', attachment: 'box' }];
    const skins = [{ name: 'default', attachments: { _textContainer: { box: {} } } }];
    const input = { atlas: atlas('box') };
    expect(check({ bones: [root, flipped], slots, skins }, input)).toEqual([]);
    expect(check({ bones: [{ ...root, scaleY: -1 }, flipped], slots, skins }, input)).toHaveLength(1);
  });

  it('accepts a container whose image is switched on by an animation', () => {
    const slots = [{ name: '_reelsContainer', bone: 'reels' }];
    const skins = [{ name: 'default', attachments: { _reelsContainer: { empty: {} } } }];
    const found = (animations: SkeletonJson['animations']) =>
      check({ bones: [root, { ...flipped, name: 'reels' }], slots, skins, animations }, { atlas: atlas('empty') });
    expect(found({ idle: { slots: { _reelsContainer: { attachment: [{ name: 'empty' }] } } } })).toEqual([]);
    expect(found({ idle: {} })).toEqual([expect.stringContaining('container-attachments')]);
  });

  it('warns about a container that holds a mesh', () => {
    const slots = [{ name: '_textContainer', bone: 'text', attachment: 'box' }];
    const skins = [{ name: 'default', attachments: { _textContainer: { box: { type: 'mesh' } } } }];
    expect(check({ bones: [root, flipped], slots, skins }, { atlas: atlas('box') })[0]).toContain('follow the bone');
  });

  it('looks for images by path, by name and by sequence frames', () => {
    const attachments = {
      face: {
        a: { path: 'ui/a' },
        b: { name: 'real-b' },
        run: { path: 'run', sequence: { count: 2, start: 1, digits: 2 } },
        area: { type: 'clipping' },
      },
    };
    const skins = [{ name: 'default', attachments }];
    expect(check({ skins }, { atlas: atlas('ui/a', 'run01') })).toEqual([
      'atlas-regions: Image "real-b" is not in the atlas.',
      'atlas-regions: Image "run02" is not in the atlas.',
    ]);
  });

  it('reports a missing atlas, missing pages and repeated images', () => {
    expect(check({}, { atlas: null })).toEqual(['atlas-pages: No atlas file was found for this skeleton.']);
    expect(check({}, { missingPages: ['ui.png'] })).toEqual(['atlas-pages: Atlas page "ui.png" is missing.']);
    const skins = [{ name: 'default', attachments: { face: { a: {} } } }];
    expect(check({ skins }, { atlas: atlas('a', 'a') })).toEqual([
      'atlas-duplicates: Image "a" is in the atlas more than once.',
    ]);
  });

  it('applies project requirements only to matching files', () => {
    const config = parseChecksConfig({ expected: [{ file: 'ui*', skins: ['web'], animations: ['win'], slots: ['_x'] }] });
    expect(check({}, { file: 'ui-bar' }, config)).toHaveLength(3);
    expect(check({}, { file: 'my-ui' }, config)).toEqual([]);
  });

  it('skips disabled checks', () => {
    const config = parseChecksConfig({ enabled: { version: false } });
    expect(check({ skeleton: { spine: '2.1' } }, {}, config)).toEqual([]);
  });
});

describe('parseChecksConfig', () => {
  it('reads back what "Save rules" writes', () => {
    const config = createDefaultChecks();
    expect(parseChecksConfig(JSON.parse(JSON.stringify(config)))).toEqual(config);
  });

  it.each([
    [[], 'must contain an object'],
    [{ enabled: { spelling: true } }, 'Unknown check "spelling"'],
    [{ enabled: { version: 'no' } }, 'must be true or false'],
    [{ versions: '4.1' }, '"versions" must be a list'],
    [{ expected: [{ skins: [] }] }, '"expected[0].file" is required'],
    [{ expected: [{ file: 'a', skins: [1] }] }, '"expected[0].skins" must be a list'],
  ])('rejects %j', (value, message) => {
    expect(() => parseChecksConfig(value)).toThrow(message);
  });
});
