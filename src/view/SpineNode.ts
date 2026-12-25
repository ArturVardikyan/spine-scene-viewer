import { Container } from 'pixi.js';
import { Spine } from 'pixi-spine';
import type { Pack } from '../app/PackStore';
import type { SceneNode } from '../scene/SceneStore';
import { fillEmptySlots } from '../spine/fillEmptySlots';

/** The Pixi side of one scene node: a holder with position and scale, and the Spine in it. */
export class SpineNode {
  readonly holder = new Container();
  readonly spine: Spine;
  private skin: string | null = null;
  private animation: string | null = null;

  constructor(
    readonly id: string,
    readonly pack: Pack,
  ) {
    this.spine = new Spine(pack.data!);
    this.spine.autoUpdate = false;
    fillEmptySlots(this.spine, pack.json, pack.info.slots);
    this.holder.addChild(this.spine);
    this.holder.eventMode = 'static';
    this.holder.cursor = 'move';
  }

  update(node: SceneNode, seconds: number): void {
    this.holder.visible = node.visible;
    this.holder.position.set(node.x, node.y);
    this.holder.scale.set(node.scale, node.flipped ? -node.scale : node.scale);
    this.applySkin(node.skin);
    this.applyAnimation(node.animation, node.loop);
    const { track } = this;
    if (track) track.loop = node.loop;
    this.spine.update(node.playing ? seconds * node.speed : 0);
  }

  get duration(): number {
    return this.track?.animationEnd ?? 0;
  }

  get time(): number {
    const { track } = this;
    if (!track || track.animationEnd === 0) return 0;
    return track.loop ? track.trackTime % track.animationEnd : Math.min(track.trackTime, track.animationEnd);
  }

  seek(time: number): void {
    if (this.track) this.track.trackTime = time;
  }

  /** The slot's container, created by pixi-spine for every slot of the skeleton. */
  slotContainer(slot: string): Container | null {
    return this.spine.slotContainers[this.pack.info.slots.indexOf(slot)] ?? null;
  }

  /** Position of the slot's bone on the canvas. Unlike the container it is known while the slot is hidden. */
  slotPosition(slot: string): { x: number; y: number } {
    const { matrix } = this.spine.skeleton.slots[this.pack.info.slots.indexOf(slot)]!.bone;
    return this.spine.toGlobal({ x: matrix.tx, y: matrix.ty });
  }

  destroy(): void {
    this.holder.removeFromParent();
    this.spine.destroy();
    this.holder.destroy();
  }

  private get track() {
    return this.spine.state.tracks[0] ?? null;
  }

  private applySkin(name: string | null): void {
    if (name === this.skin || name === null || !this.pack.info.skins.includes(name)) return;
    this.skin = name;
    this.spine.skeleton.setSkinByName(name);
    this.spine.skeleton.setSlotsToSetupPose();
  }

  private applyAnimation(name: string | null, loop: boolean): void {
    if (name === this.animation) return;
    if (name !== null && !this.pack.info.animations.includes(name)) return;
    this.animation = name;
    // Without this, whatever the previous animation changed would stay changed.
    this.spine.state.clearTracks();
    this.spine.skeleton.setToSetupPose();
    if (name !== null) this.spine.state.setAnimation(0, name, loop);
  }
}
