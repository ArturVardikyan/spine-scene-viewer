import { describe, expect, it } from 'vitest';
import type { SkeletonJson } from '../src/files/skeleton';
import { fillEmptySlots } from '../src/spine/fillEmptySlots';

describe('fillEmptySlots', () => {
  const image = { name: 'image' };
  const json: SkeletonJson = {
    slots: [{ name: 'plate', bone: 'root' }, { name: '_heroContainer', bone: 'root' }],
    animations: { idle: {}, close: { slots: { _heroContainer: { attachment: [{ name: null }] } } } },
  };
  const create = (attachment: object | null) => {
    const slot = () => ({ attachment, getAttachment() { return this.attachment; } });
    const spine = { skeleton: { slots: [slot(), slot()] }, state: { tracks: [{ animation: { name: 'idle' } }] } };
    fillEmptySlots(spine, json, ['_heroContainer']);
    return spine;
  };

  it('gives an empty container slot an attachment without an image', () => {
    const [plate, hero] = create(null).skeleton.slots;
    expect(hero!.getAttachment()).toMatchObject({ region: null });
    expect(plate!.getAttachment()).toBeNull();
  });

  it('keeps the image a slot already has', () => {
    expect(create(image).skeleton.slots[1]!.getAttachment()).toBe(image);
  });

  it('leaves a slot hidden while the animation switches it off', () => {
    const spine = create(null);
    spine.state.tracks[0]!.animation.name = 'close';
    expect(spine.skeleton.slots[1]!.getAttachment()).toBeNull();
  });
});
