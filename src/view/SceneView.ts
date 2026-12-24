import { makeObservable, observable, runInAction } from 'mobx';
import {
  Application,
  CompressedTextureResource,
  Container,
  INTERNAL_FORMAT_TO_BYTES_PER_PIXEL,
  type BaseTexture,
  type FederatedPointerEvent,
  type Renderer,
} from 'pixi.js';
import type { AppStore } from '../app/AppStore';
import type { Host } from '../scene/SceneStore';
import { SpineNode } from './SpineNode';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A container slot on the canvas. */
export interface SlotBox extends Rect {
  host: Host;
}

export interface Stats {
  fps: number;
  drawCalls: number;
  spines: number;
  bones: number;
  slots: number;
  textureBytes: number;
}

/** An empty container slot holds a tiny image, so its outline has a size of its own. */
const SLOT_BOX_SIZE = 56;
const FILLED_BOX_SIZE = 24;
const VIEW_MARGIN = 0.9;
const STATS_INTERVAL = 500;

/**
 * Draws the scene. Each tick it brings the Pixi objects in line with the store,
 * so every change, from a panel or from a scene file, takes the same path.
 * Outlines are drawn by the page on top of the canvas and do not
 * affect the draw call count.
 */
export class SceneView {
  frame: Rect = { x: 0, y: 0, width: 0, height: 0 };
  selection: Rect | null = null;
  /** Every slot that can hold a Spine, larger ones first, so smaller ones stay on top. */
  slotBoxes: SlotBox[] = [];
  /** Slots that Pixi does not draw at this moment, together with everything inside them. */
  undrawnSlots: Host[] = [];
  playback = { time: 0, duration: 0 };
  stats: Stats = { fps: 0, drawCalls: 0, spines: 0, bones: 0, slots: 0, textureBytes: 0 };

  private readonly app: Application;
  private readonly world = new Container();
  private readonly nodes = new Map<string, SpineNode>();
  /** The view follows the frame until the user moves or zooms it. */
  private followFrame = true;
  private drawCalls = 0;
  private framesCounted = 0;
  private sinceStats = 0;
  private stopDrag: (() => void) | null = null;

  constructor(
    private readonly element: HTMLElement,
    private readonly store: AppStore,
  ) {
    makeObservable(this, {
      frame: observable.ref,
      selection: observable.ref,
      slotBoxes: observable.ref,
      undrawnSlots: observable.ref,
      playback: observable.ref,
      stats: observable.ref,
    });
    this.app = new Application({
      resizeTo: element,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: window.devicePixelRatio,
    });
    element.appendChild(this.app.view as HTMLCanvasElement);
    this.app.stage.addChild(this.world);
    this.app.stage.eventMode = 'static';
    this.app.stage.hitArea = this.app.screen;
    this.app.stage.on('pointerdown', this.onBackgroundDown);
    // The parent also holds the slot outlines, and the wheel must work over them.
    element.parentElement!.addEventListener('wheel', this.onWheel, { passive: false });
    this.countDrawCalls();
    this.app.ticker.add(this.tick);
  }

  destroy(): void {
    this.stopDrag?.();
    this.element.parentElement!.removeEventListener('wheel', this.onWheel);
    this.app.ticker.remove(this.tick);
    for (const id of [...this.nodes.keys()]) this.removeNode(id);
    this.app.destroy(true);
  }

  showFrame(): void {
    this.followFrame = true;
  }

  /** Shows the frame and everything that sticks out of it. */
  showAll(): void {
    this.followFrame = false;
    const { width, height } = this.store.scene.frame;
    const content = this.world.getLocalBounds();
    const left = Math.min(content.left, -width / 2);
    const top = Math.min(content.top, -height / 2);
    const right = Math.max(content.right, width / 2);
    const bottom = Math.max(content.bottom, height / 2);
    this.showArea((left + right) / 2, (top + bottom) / 2, right - left, bottom - top);
  }

  seek(id: string, time: number): void {
    this.nodes.get(id)?.seek(time);
  }

  /** Page coordinates to scene coordinates. */
  toScene(clientX: number, clientY: number): { x: number; y: number } {
    const { left, top } = this.element.getBoundingClientRect();
    const { x, y } = this.world.toLocal({ x: clientX - left, y: clientY - top });
    return { x: Math.round(x), y: Math.round(y) };
  }

  private readonly tick = (): void => {
    const { frame } = this.store.scene;
    if (this.followFrame) this.showArea(0, 0, frame.width, frame.height);
    this.syncNodes();
    this.store.packs.releaseReplaced();
    const seconds = this.app.ticker.deltaMS / 1000;
    // The list is walked in order, and hosts must be updated before slot positions are read.
    for (const node of this.store.scene.nodes) this.nodes.get(node.id)?.update(node, seconds);
    this.attachNodes();
    runInAction(() => this.publish());
  };

  private syncNodes(): void {
    const { scene, packs } = this.store;
    for (const [id, view] of this.nodes) {
      const node = scene.find(id);
      if (!node || packs.packs.get(node.pack) !== view.pack) this.removeNode(id);
    }
    for (const node of scene.nodes) {
      const pack = packs.packs.get(node.pack);
      if (this.nodes.has(node.id) || !pack?.data) continue;
      const view = new SpineNode(node.id, pack);
      view.holder.on('pointerdown', (event) => this.onNodeDown(event, view));
      this.nodes.set(node.id, view);
    }
  }

  private removeNode(id: string): void {
    // Destroying a Spine destroys its slots, so other nodes leave them first.
    for (const node of this.store.scene.nodes) {
      if (node.host?.node === id) this.nodes.get(node.id)?.holder.removeFromParent();
    }
    this.nodes.get(id)?.destroy();
    this.nodes.delete(id);
  }

  /** Puts every node last in its parent, in scene order: above the images of the host slot. */
  private attachNodes(): void {
    const groups = new Map<Container, Container[]>();
    for (const node of this.store.scene.nodes) {
      const view = this.nodes.get(node.id);
      if (!view) continue;
      const parent = node.host ? this.nodes.get(node.host.node)?.slotContainer(node.host.slot) : this.world;
      if (!parent) {
        view.holder.removeFromParent();
        continue;
      }
      const group = groups.get(parent) ?? [];
      group.push(view.holder);
      groups.set(parent, group);
    }
    for (const [parent, holders] of groups) {
      const tail = parent.children.slice(-holders.length);
      if (holders.some((holder, index) => tail[index] !== holder)) parent.addChild(...holders);
    }
  }

  private showArea(centerX: number, centerY: number, width: number, height: number): void {
    const { screen } = this.app;
    const scale = Math.min(screen.width / width, screen.height / height) * VIEW_MARGIN;
    this.world.scale.set(scale);
    this.world.position.set(screen.width / 2 - centerX * scale, screen.height / 2 - centerY * scale);
  }

  private publish(): void {
    const { scene } = this.store;
    const { x, y, scale } = this.world;
    const width = scene.frame.width * scale.x;
    const height = scene.frame.height * scale.y;
    this.frame = keepEqual(this.frame, { x: x - width / 2, y: y - height / 2, width, height });

    const selected = scene.selected && this.nodes.get(scene.selected.id);
    const bounds = selected?.holder.worldVisible ? selected.holder.getBounds() : null;
    this.selection = bounds?.width
      ? keepEqual(this.selection, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height })
      : null;
    const boxes = this.findSlotBoxes().map((box, index) => keepEqual(this.slotBoxes[index] ?? null, box));
    if (boxes.length !== this.slotBoxes.length || boxes.some((box, index) => box !== this.slotBoxes[index])) {
      this.slotBoxes = boxes;
    }
    const undrawn = boxes.map(({ host }) => host).filter((host) => !this.isDrawn(host));
    if (undrawn.length !== this.undrawnSlots.length || undrawn.some((host, index) => host !== this.undrawnSlots[index])) {
      this.undrawnSlots = undrawn;
    }
    this.playback = keepEqual(this.playback, { time: selected?.time ?? 0, duration: selected?.duration ?? 0 });
    this.updateStats();
  }

  /** The runtime decides: an image may come from the skin, the starting pose or an animation. */
  private isDrawn({ node, slot }: Host): boolean {
    return this.nodes.get(node)?.slotContainer(slot)?.visible ?? false;
  }

  private findSlotBoxes(): SlotBox[] {
    return this.store.scene.nodes
      .flatMap(({ id }) => {
        const view = this.nodes.get(id);
        if (!view?.holder.worldVisible) return [];
        return this.store.openSlots(id).map((slot) => {
          const host = this.hostOf(id, slot);
          const filled = this.store.scene.childrenOf(host).length > 0;
          return { host, ...slotRect(view, slot, filled ? FILLED_BOX_SIZE : SLOT_BOX_SIZE) };
        });
      })
      .sort((a, b) => b.width * b.height - a.width * a.height);
  }

  /** The same object for the same slot, so unchanged boxes compare as equal. */
  private hostOf(node: string, slot: string): Host {
    const known = this.slotBoxes.find(({ host }) => host.node === node && host.slot === slot);
    return known?.host ?? { node, slot };
  }

  private updateStats(): void {
    this.framesCounted += 1;
    this.sinceStats += this.app.ticker.elapsedMS;
    if (this.sinceStats >= STATS_INTERVAL) {
      const views = [...this.nodes.values()];
      const textures = new Set(views.flatMap((view) => view.pack.textures));
      this.stats = {
        fps: Math.round((this.framesCounted * 1000) / this.sinceStats),
        drawCalls: this.drawCalls,
        spines: views.length,
        bones: sum(views.map((view) => view.pack.info.bones.length)),
        slots: sum(views.map((view) => view.pack.info.slots.length)),
        textureBytes: sum([...textures].map(textureBytes)),
      };
      this.framesCounted = 0;
      this.sinceStats = 0;
    }
    // The ticker runs this before rendering, so the counter holds the previous frame.
    this.drawCalls = 0;
  }

  private countDrawCalls(): void {
    const { gl } = this.app.renderer as Renderer;
    for (const name of ['drawElements', 'drawArrays'] as const) {
      const draw = gl[name].bind(gl) as (...values: number[]) => void;
      gl[name] = (...values: number[]) => {
        this.drawCalls += 1;
        draw(...values);
      };
    }
  }

  private onNodeDown(event: FederatedPointerEvent, view: SpineNode): void {
    // The innermost Spine gets the event first and keeps it from its hosts.
    event.stopPropagation();
    const { scene } = this.store;
    scene.select(view.id);
    const node = scene.selected;
    if (!node || event.button !== 0) return;
    const { parent } = view.holder;
    const start = parent.toLocal(event.global);
    const offset = { x: node.x - start.x, y: node.y - start.y };
    this.drag((move) => {
      if (view.holder.parent !== parent) return;
      const point = parent.toLocal(move.global);
      scene.update(view.id, { x: Math.round(point.x + offset.x), y: Math.round(point.y + offset.y) });
    });
  }

  private readonly onBackgroundDown = (event: FederatedPointerEvent): void => {
    this.store.scene.select(null);
    const start = { x: this.world.x - event.global.x, y: this.world.y - event.global.y };
    this.drag((move) => {
      this.followFrame = false;
      this.world.position.set(start.x + move.global.x, start.y + move.global.y);
    });
  };

  private drag(onMove: (event: FederatedPointerEvent) => void): void {
    const { stage } = this.app;
    this.stopDrag?.();
    this.stopDrag = () => {
      stage.off('globalpointermove', onMove);
      window.removeEventListener('pointerup', this.stopDrag!);
      this.stopDrag = null;
    };
    stage.on('globalpointermove', onMove);
    window.addEventListener('pointerup', this.stopDrag);
  }

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.followFrame = false;
    const { left, top } = this.element.getBoundingClientRect();
    const cursor = { x: event.clientX - left, y: event.clientY - top };
    const before = this.world.toLocal(cursor);
    const scale = Math.min(8, Math.max(0.05, this.world.scale.x * 1.0015 ** -event.deltaY));
    this.world.scale.set(scale);
    this.world.position.set(cursor.x - before.x * scale, cursor.y - before.y * scale);
  };
}

/** Covers what the slot shows, but is never smaller than `minSize`. A slot that shows nothing is outlined at its bone. */
function slotRect(view: SpineNode, slot: string, minSize: number): Rect {
  const container = view.slotContainer(slot);
  const bounds = container?.worldVisible ? container.getBounds() : null;
  const width = Math.max(bounds?.width ?? 0, minSize);
  const height = Math.max(bounds?.height ?? 0, minSize);
  const center = bounds?.width
    ? { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
    : view.slotPosition(slot);
  return { x: center.x - width / 2, y: center.y - height / 2, width, height };
}

function textureBytes({ realWidth, realHeight, resource }: BaseTexture): number {
  const pixels = realWidth * realHeight;
  // Uncompressed images take four bytes per pixel on the GPU, whatever the file size is.
  return resource instanceof CompressedTextureResource
    ? pixels * (INTERNAL_FORMAT_TO_BYTES_PER_PIXEL[resource.format] ?? 4)
    : pixels * 4;
}

/** Returns the old object when nothing changed, so the page does not render again. */
function keepEqual<T extends object>(before: T | null, after: T): T {
  if (!before) return after;
  return (Object.keys(after) as (keyof T)[]).every((key) => before[key] === after[key]) ? before : after;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
