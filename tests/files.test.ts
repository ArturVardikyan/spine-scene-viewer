import { describe, expect, it } from 'vitest';
import { parseAtlas } from '../src/files/atlas';
import { findPage, groupPacks, type SourceFile } from '../src/files/group';
import { CONTAINER_SLOT, describeSkeleton, isSkeletonJson, slotAttachments, type SkeletonJson } from '../src/files/skeleton';

const source = (path: string): SourceFile => ({ path, file: new File([], path) });
const group = (...paths: string[]) => {
  const files = paths.map(source);
  return groupPacks(files.filter(({ path }) => path.endsWith('.json')), files);
};

describe('parseAtlas', () => {
  it('reads the 4.x layout with several pages', () => {
    const text = 'a.png\nsize: 64,64\nfilter: Linear,Linear\npma: true\nicon\nbounds: 2,4,10,12\nrotate: 90\n\nb.png\nsize: 8,8\nui/dot\nbounds: 0,0,8,8\n';
    expect(parseAtlas(text)).toEqual([
      { name: 'a.png', premultiplied: true, regions: [{ name: 'icon', x: 2, y: 4, width: 10, height: 12 }] },
      { name: 'b.png', premultiplied: false, regions: [{ name: 'ui/dot', x: 0, y: 0, width: 8, height: 8 }] },
    ]);
  });

  it('reads the 3.x layout with Windows line ends and a leading empty line', () => {
    const text = '\r\na.png\r\nsize: 64,64\r\nformat: RGBA8888\r\nicon\r\n  rotate: false\r\n  xy: 2, 4\r\n  size: 10, 12\r\n  orig: 10, 12\r\n  index: -1\r\n';
    expect(parseAtlas(text)[0]!.regions).toEqual([{ name: 'icon', x: 2, y: 4, width: 10, height: 12 }]);
  });
});

describe('groupPacks', () => {
  it('pairs files by name', () => {
    const packs = group('ui/a.json', 'ui/a.atlas', 'ui/a.png', 'ui/b.json', 'ui/b.atlas');
    expect(packs.map(({ name, atlas }) => [name, atlas?.path])).toEqual([
      ['a', 'ui/a.atlas'],
      ['b', 'ui/b.atlas'],
    ]);
    expect(packs[0]!.images.map(({ path }) => path)).toEqual(['ui/a.png']);
  });

  it('gives a shared atlas to every skeleton in the folder', () => {
    const packs = group('ui/a.json', 'ui/b.json', 'ui/common.atlas.txt');
    expect(packs.map(({ atlas }) => atlas?.path)).toEqual(['ui/common.atlas.txt', 'ui/common.atlas.txt']);
  });

  it('does not guess between several atlases', () => {
    expect(group('a.json', 'x.atlas', 'y.atlas')[0]!.atlas).toBeNull();
  });

  it('keeps equal names from different folders apart', () => {
    const packs = group('web/a.json', 'web/a.atlas', 'mobile/a.json', 'mobile/a.atlas');
    expect(packs.map(({ name, atlas }) => [name, atlas?.path])).toEqual([
      ['web/a', 'web/a.atlas'],
      ['mobile/a', 'mobile/a.atlas'],
    ]);
  });
});

describe('findPage', () => {
  it('prefers the exact name and accepts a converted page', () => {
    const png = source('ui/a.png');
    const ktx2 = source('ui/a.ktx2');
    expect(findPage('a.png', [ktx2, png])).toBe(png);
    expect(findPage('a.png', [ktx2])).toBe(ktx2);
    expect(findPage('a2.png', [ktx2, png])).toBeNull();
  });
});

describe('skeleton', () => {
  it.each([
    ['_buttonContainer', true],
    ['_textContainer2', true],
    ['buttonContainer', false],
    ['_Container', false],
    ['_buttonContainerBack', false],
  ])('container slot %s: %s', (name, expected) => {
    expect(CONTAINER_SLOT.test(name)).toBe(expected);
  });

  it('describes both skin formats', () => {
    expect(describeSkeleton({ skins: { default: {}, red: {} } }).skins).toEqual(['default', 'red']);
    expect(describeSkeleton({ skins: [{ name: 'red' }] }).skins).toEqual(['red']);
  });

  it('finds every attachment a slot can show', () => {
    const json: SkeletonJson = {
      slots: [
        { name: '_startContainer', bone: 'root', attachment: 'empty' },
        { name: '_animatedContainer', bone: 'root' },
        { name: '_unusedContainer', bone: 'root' },
      ],
      skins: [
        { name: 'default', attachments: { _animatedContainer: { box: { width: 1 } }, _unusedContainer: { box: {} } } },
        { name: 'wide', attachments: { _startContainer: { empty: { width: 2 } } } },
      ],
      animations: { idle: { slots: { _animatedContainer: { attachment: [{ name: null }, { name: 'box' }] } } } },
    };
    expect(slotAttachments(json, '_startContainer')).toEqual([{ width: 2 }]);
    expect(slotAttachments(json, '_animatedContainer')).toEqual([{ width: 1 }]);
    expect(slotAttachments(json, '_unusedContainer')).toEqual([]);
  });

  it('tells a skeleton from other JSON', () => {
    expect(isSkeletonJson({ skeleton: {}, bones: [] })).toBe(true);
    expect(isSkeletonJson({ frames: {} })).toBe(false);
    expect(isSkeletonJson(null)).toBe(false);
  });
});
