import { beforeEach, describe, expect, it } from 'vitest';
import { button, panel, star } from '../src/example/skeletons';
import { describeSkeleton } from '../src/files/skeleton';
import { readScene, writeScene } from '../src/scene/sceneFile';
import { SceneStore } from '../src/scene/SceneStore';

const ids = (scene: SceneStore) => scene.nodes.map((node) => node.id);

let scene: SceneStore;
beforeEach(() => {
  scene = new SceneStore();
  scene.add('panel', describeSkeleton(panel));
  scene.add('button', describeSkeleton(button), { node: 'panel', slot: '_buttonContainer' });
  scene.add('star', describeSkeleton(star), { node: 'button', slot: '_badgeContainer' });
});

describe('SceneStore', () => {
  it('selects a new node and starts with a visible skin and the idle animation', () => {
    scene.add('button', describeSkeleton(button));
    expect(scene.selected).toMatchObject({ id: 'button 2', skin: 'green', animation: 'idle' });
  });

  it('removes a node with everything inside it', () => {
    scene.remove('button');
    expect(ids(scene)).toEqual(['panel']);
    expect(scene.selected).toBeNull();
  });

  it('does not place a node inside itself', () => {
    const inside = { node: 'star', slot: '_x' };
    expect(scene.canPlace('panel', inside)).toBe(false);
    expect(scene.canPlace('panel', { node: 'panel', slot: '_x' })).toBe(false);
    scene.place('panel', inside);
    expect(scene.find('panel')!.host).toBeNull();
  });

  it('moves a node to the origin of its new place', () => {
    scene.update('star', { x: 30, y: 40 });
    scene.place('star', { node: 'panel', slot: '_iconContainer' });
    expect(scene.find('star')).toMatchObject({ x: 0, y: 0, host: { node: 'panel', slot: '_iconContainer' } });
  });

  it('reorders only among nodes in the same place', () => {
    scene.add('front', describeSkeleton(star));
    scene.reorder('panel', 1);
    expect(ids(scene)).toEqual(['front', 'button', 'star', 'panel']);
    scene.reorder('panel', 1);
    scene.reorder('star', -1);
    expect(ids(scene)).toEqual(['front', 'button', 'star', 'panel']);
  });
});

describe('chosen slot', () => {
  const slot = { node: 'panel', slot: '_buttonContainer' };

  it('selects the first Spine inside, or the owner when the slot is empty', () => {
    scene.selectSlot(slot);
    expect(scene.selectedId).toBe('button');
    expect(scene.isActiveSlot({ ...slot })).toBe(true);
    scene.selectSlot({ node: 'panel', slot: '_iconContainer' });
    expect(scene.selectedId).toBe('panel');
  });

  it('follows the selected Spine', () => {
    scene.selectSlot(slot);
    scene.select('star');
    expect(scene.activeSlot).toEqual({ node: 'button', slot: '_badgeContainer' });
    scene.place('star', { node: 'panel', slot: '_iconContainer' });
    expect(scene.activeSlot).toEqual({ node: 'panel', slot: '_iconContainer' });
  });

  it('stays chosen while several Spines are added and set up', () => {
    scene.selectSlot(slot);
    scene.add('star', describeSkeleton(star), slot);
    scene.add('button', describeSkeleton(button), slot);
    expect(scene.childrenOf(slot).map(({ id }) => id)).toEqual(['button', 'star 2', 'button 2']);
    for (const id of ['star 2', 'button', 'button 2', 'panel']) {
      scene.select(id);
      expect(scene.activeSlot).toEqual(slot);
    }
  });

  it('closes when something else is selected', () => {
    scene.add('front', describeSkeleton(star));
    for (const other of ['front', null]) {
      scene.selectSlot(slot);
      scene.select(other);
      expect(scene.activeSlot).toBeNull();
    }
  });

  it('closes when its owner is removed, but not when its content is', () => {
    scene.selectSlot(slot);
    scene.remove('button');
    expect(scene.activeSlot).toEqual(slot);
    scene.remove('panel');
    expect(scene.activeSlot).toBeNull();
  });

  it('ignores a slot of a Spine that is not in the scene', () => {
    scene.selectSlot(slot);
    scene.selectSlot({ node: 'gone', slot: '_x' });
    expect(scene.activeSlot).toEqual(slot);
  });
});

describe('scene file', () => {
  it('restores what was saved', () => {
    scene.update('star', { x: -5, scale: 0.5, animation: null, flipped: true });
    const copy = readScene(JSON.parse(writeScene(scene)));
    expect(copy.nodes).toEqual(scene.nodes.map((node) => ({ ...node })));
    expect(copy.frame).toEqual({ width: 960, height: 540 });
  });

  const saved = () => JSON.parse(writeScene(scene));
  it.each<[string, (file: ReturnType<typeof saved>) => void, string]>([
    ['another format', (file) => (file.format = 'x'), 'not a scene file'],
    ['a newer version', (file) => (file.version = 2), 'version 2'],
    ['a wrong value', (file) => (file.nodes[0].x = '1'), '"x" must be a number'],
    ['an empty frame', (file) => (file.frame.width = 0), 'must be positive'],
    ['equal ids', (file) => (file.nodes[1].id = 'panel'), 'same id'],
    ['a missing host', (file) => file.nodes.shift(), 'is not in the scene'],
    ['a circle', (file) => (file.nodes[0].host = { node: 'star', slot: '_x' }), 'inside itself'],
  ])('rejects %s', (_, damage, message) => {
    const file = saved();
    damage(file);
    expect(() => readScene(file)).toThrow(message);
  });
});
