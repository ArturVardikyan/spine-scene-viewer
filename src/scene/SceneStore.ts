import { makeAutoObservable } from 'mobx';
import type { SkeletonInfo } from '../files/skeleton';

/** A container slot of another node. */
export interface Host {
  node: string;
  slot: string;
}

/** One Spine on the scene. Coordinates are relative to the scene centre or to the host slot. */
export interface SceneNode {
  id: string;
  /** Name of the file. The node stays in the scene even while that file is not loaded. */
  pack: string;
  host: Host | null;
  x: number;
  y: number;
  scale: number;
  /** Spine's Y axis points up, so content of an ordinary slot is upside down in Pixi. */
  flipped: boolean;
  skin: string | null;
  animation: string | null;
  loop: boolean;
  speed: number;
  playing: boolean;
  visible: boolean;
}

export interface Frame {
  width: number;
  height: number;
}

export interface SceneData {
  frame: Frame;
  nodes: SceneNode[];
}

export type NodeSettings = Partial<Omit<SceneNode, 'id' | 'pack' | 'host'>>;

/** The scene as data. It knows nothing about Pixi: the view follows it. */
export class SceneStore {
  frame: Frame = { width: 960, height: 540 };
  /** Drawing order: later nodes are in front of earlier ones in the same place. */
  nodes: SceneNode[] = [];
  selectedId: string | null = null;
  /** The slot being filled. It stays chosen while the user sets up the Spines inside it. */
  activeSlot: Host | null = null;

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  get selected(): SceneNode | null {
    return this.find(this.selectedId);
  }

  find(id: string | null): SceneNode | null {
    return this.nodes.find((node) => node.id === id) ?? null;
  }

  childrenOf(host: Host | null): SceneNode[] {
    return this.nodes.filter((node) => sameHost(node.host, host));
  }

  add(pack: string, info: SkeletonInfo, host: Host | null = null, x = 0, y = 0): SceneNode {
    this.nodes.push({
      id: this.freeId(pack),
      pack,
      host,
      x,
      y,
      scale: 1,
      flipped: false,
      ...startingLook(info),
      loop: true,
      speed: 1,
      playing: true,
      visible: true,
    });
    const node = this.nodes[this.nodes.length - 1]!;
    this.select(node.id);
    return node;
  }

  update(id: string, settings: NodeSettings): void {
    const node = this.find(id);
    if (node) Object.assign(node, settings);
  }

  /** Removes the node and everything placed inside it. */
  remove(id: string): void {
    const removed = new Set([id, ...this.descendants(id)]);
    this.nodes = this.nodes.filter((node) => !removed.has(node.id));
    if (this.selectedId && removed.has(this.selectedId)) this.selectedId = null;
    if (this.activeSlot && removed.has(this.activeSlot.node)) this.activeSlot = null;
  }

  select(id: string | null): void {
    this.selectedId = this.find(id)?.id ?? null;
    if (!this.belongsToSlot(this.selectedId, this.activeSlot)) this.activeSlot = null;
  }

  /** Chooses a slot together with the Spine that owns it. */
  selectSlot(host: Host | null): void {
    if (host && !this.find(host.node)) return;
    this.activeSlot = host;
    if (host) this.selectedId = host.node;
  }

  isActiveSlot(host: Host): boolean {
    return this.activeSlot !== null && sameHost(this.activeSlot, host);
  }

  /** A Spine cannot be placed inside itself, directly or through other nodes. */
  canPlace(id: string, host: Host | null): boolean {
    return host === null || (host.node !== id && !this.descendants(id).includes(host.node));
  }

  /** Moves a node to another place, to its origin: old offsets mean nothing there. */
  place(id: string, host: Host | null): void {
    const node = this.find(id);
    if (!node || sameHost(node.host, host) || !this.canPlace(id, host)) return;
    node.host = host;
    node.x = 0;
    node.y = 0;
  }

  /** Swaps the node with its neighbour in the same place. */
  reorder(id: string, direction: 1 | -1): void {
    const node = this.find(id);
    if (!node) return;
    const siblings = this.childrenOf(node.host);
    const neighbour = siblings[siblings.indexOf(node) + direction];
    if (!neighbour) return;
    const from = this.nodes.indexOf(node);
    const to = this.nodes.indexOf(neighbour);
    this.nodes[from] = neighbour;
    this.nodes[to] = node;
  }

  setFrame(frame: Frame): void {
    this.frame = frame;
  }

  load({ frame, nodes }: SceneData): void {
    this.frame = frame;
    this.nodes = nodes;
    this.selectedId = null;
    this.activeSlot = null;
  }

  /** True for the owner of the slot and for everything inside the slot, at any depth. */
  private belongsToSlot(id: string | null, slot: Host | null): boolean {
    if (!id || !slot) return false;
    if (id === slot.node) return true;
    return this.childrenOf(slot).some((child) => child.id === id || this.descendants(child.id).includes(id));
  }

  private descendants(id: string): string[] {
    const inside = this.nodes.filter((node) => node.host?.node === id).map((node) => node.id);
    return inside.flatMap((child) => [child, ...this.descendants(child)]);
  }

  private freeId(pack: string): string {
    for (let number = 1; ; number += 1) {
      const id = number === 1 ? pack : `${pack} ${number}`;
      if (!this.find(id)) return id;
    }
  }
}

function sameHost(a: Host | null, b: Host | null): boolean {
  return a === b || (a !== null && b !== null && a.node === b.node && a.slot === b.slot);
}

/** Most exports keep only shared parts in "default", so the first real skin shows more. */
function startingLook({ skins, animations }: SkeletonInfo): Pick<SceneNode, 'skin' | 'animation'> {
  return {
    skin: skins.find((name) => name !== 'default') ?? skins[0] ?? null,
    animation: animations.find((name) => name.toLowerCase() === 'idle') ?? animations[0] ?? null,
  };
}
