import type { SkeletonJson } from '../files/skeleton';

/** A region without an image: Pixi draws nothing for it but keeps the slot on its bone. `0` is the region type. */
const EMPTY_ATTACHMENT = { name: 'empty', type: 0, region: null, color: { r: 1, g: 1, b: 1, a: 1 } };

/** The part of a pixi-spine object this needs. Its own types leave out the animation of a track. */
interface SpineLike {
  skeleton: { slots: { getAttachment(): unknown }[] };
  state: { tracks: (object | null)[] };
}

/**
 * Pixi hides a slot without an attachment, with everything placed inside it. Games
 * give such slots an empty attachment in code, and so does this function. A slot
 * stays hidden while the playing animation itself switches its image off.
 */
export function fillEmptySlots(spine: SpineLike, { slots = [], animations = {} }: SkeletonJson, names: string[]): void {
  for (const name of names) {
    const slot = spine.skeleton.slots[slots.findIndex((entry) => entry.name === name)];
    if (!slot) continue;
    const own = slot.getAttachment.bind(slot);
    const isSwitched = () => {
      const track = spine.state.tracks[0] as { animation?: { name: string } } | null | undefined;
      return Boolean(animations[track?.animation?.name ?? '']?.slots?.[name]?.attachment?.length);
    };
    slot.getAttachment = () => own() ?? (isSwitched() ? null : EMPTY_ATTACHMENT);
  }
}
