import { makeAutoObservable, runInAction } from 'mobx';
import { parseChecksConfig } from '../checks/config';
import { fileNameOf, groupPacks, type SourceFile } from '../files/group';
import { isSkeletonJson, type SkeletonJson } from '../files/skeleton';
import { SceneStore, sameHost, type Host } from '../scene/SceneStore';
import { isSceneFile, readScene } from '../scene/sceneFile';
import { PackStore } from './PackStore';

/** What the user is dragging inside the page. */
export type Dragged = { kind: 'pack'; name: string } | { kind: 'node'; id: string };

export class AppStore {
  readonly packs = new PackStore();
  readonly scene = new SceneStore();
  dragged: Dragged | null = null;
  /** Files from the computer are over the page, or over the slot in `host`. */
  fileDrag: { host: Host | null } | null = null;
  /** Outlines of container slots on the stage. */
  showSlots = true;
  messages: string[] = [];
  loading = false;

  constructor() {
    makeAutoObservable(this, { packs: false, scene: false }, { autoBind: true });
  }

  /**
   * Accepts any mix of Spine files, scene files and check rules, in one drop.
   * With a `host` every opened Spine is also placed into that slot.
   */
  async openFiles(files: SourceFile[], host: Host | null = null): Promise<void> {
    if (files.length === 0) return;
    this.loading = true;
    this.messages = [];
    const messages: string[] = [];
    const skeletons = new Map<SourceFile, SkeletonJson>();
    let scene: unknown = null;

    for (const source of files) {
      const name = fileNameOf(source.path);
      if (/\.skel(\.bytes)?$/i.test(name)) messages.push(`${name}: binary export is not supported, export it as JSON.`);
      if (!/\.json$/i.test(name)) continue;
      try {
        const value: unknown = JSON.parse(await source.file.text());
        if (isSkeletonJson(value)) skeletons.set(source, value);
        else if (isSceneFile(value)) scene = value;
        else if (/\.checks\.json$/i.test(name)) this.packs.setChecks(parseChecksConfig(value));
        else messages.push(`${name}: not a Spine export, a scene or check rules.`);
      } catch (error) {
        messages.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    const groups = groupPacks([...skeletons.keys()], files);
    const opened = await this.packs.open(groups.map((group) => ({ files: group, json: skeletons.get(group.json)! })));
    messages.push(...opened.filter((pack) => pack.problem).map((pack) => `${pack.name}: ${pack.problem}`));
    if (opened.length === 0 && scene === null && messages.length === 0 && !files.some(isRules)) {
      messages.push('No Spine JSON among these files. Drop the .json, .atlas and images together.');
    }

    const replace = this.scene.nodes.length === 0 || scene === null || window.confirm('Replace the current scene?');
    runInAction(() => {
      if (scene !== null && replace) {
        try {
          this.scene.load(readScene(scene));
          const missing = [...new Set(this.scene.nodes.map((node) => node.pack))].filter(
            (name) => !this.packs.packs.has(name),
          );
          if (missing.length > 0) messages.push(`Drop the Spine files this scene uses: ${missing.join(', ')}.`);
        } catch (error) {
          messages.push(error instanceof Error ? error.message : String(error));
        }
      } else if (host && this.scene.find(host.node)) {
        for (const pack of opened) if (pack.data) this.addToScene(pack.name, host);
      } else if (scene === null && this.scene.nodes.length === 0 && opened.length === 1 && opened[0]!.data) {
        this.addToScene(opened[0]!.name);
      }
      this.messages = messages;
      this.loading = false;
    });
  }

  addToScene(name: string, host: Host | null = null, x = 0, y = 0): void {
    const pack = this.packs.packs.get(name);
    if (pack) this.scene.add(name, pack.info, host, x, y);
  }

  /** Slots of a node offered as places: containers, and any slot a scene file already uses. */
  openSlots(id: string): string[] {
    const node = this.scene.find(id);
    const info = node && this.packs.packs.get(node.pack)?.info;
    if (!info) return [];
    return info.slots.filter(
      (slot) => info.containers.includes(slot) || this.scene.childrenOf({ node: id, slot }).length > 0,
    );
  }

  setFileDrag(fileDrag: { host: Host | null } | null): void {
    this.fileDrag = fileDrag;
  }

  isFileOver(host: Host): boolean {
    return this.fileDrag !== null && sameHost(this.fileDrag.host, host);
  }

  toggleSlots(): void {
    this.showSlots = !this.showSlots;
  }

  startDrag(dragged: Dragged): void {
    this.dragged = dragged;
  }

  endDrag(): void {
    this.dragged = null;
  }

  canDrop(host: Host | null): boolean {
    if (!this.dragged) return false;
    return this.dragged.kind === 'pack' || this.scene.canPlace(this.dragged.id, host);
  }

  drop(host: Host | null, x = 0, y = 0): void {
    const { dragged } = this;
    if (!dragged || !this.canDrop(host)) return;
    if (dragged.kind === 'pack') {
      this.addToScene(dragged.name, host, x, y);
    } else {
      this.scene.place(dragged.id, host);
      this.scene.update(dragged.id, { x, y });
      this.scene.select(dragged.id);
    }
    this.dragged = null;
  }

  dismissMessages(): void {
    this.messages = [];
  }
}

const isRules = ({ path }: SourceFile) => /\.checks\.json$/i.test(path);
