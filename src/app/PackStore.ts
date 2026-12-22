import { makeAutoObservable, observable, runInAction } from 'mobx';
import type { BaseTexture } from 'pixi.js';
import type { ISkeletonData } from 'pixi-spine';
import { createDefaultChecks, type CheckId, type ChecksConfig } from '../checks/config';
import { runChecks, type Finding } from '../checks/runChecks';
import { parseAtlas, type AtlasPage } from '../files/atlas';
import { fileNameOf, findPage, type PackFiles, type SourceFile } from '../files/group';
import { describeSkeleton, type SkeletonInfo, type SkeletonJson } from '../files/skeleton';
import { buildSkeletonData, loadTexture } from '../spine/loadSpine';

/** One loaded Spine file. It never changes: opening the file again makes a new pack. */
export interface Pack {
  name: string;
  info: SkeletonInfo;
  json: SkeletonJson;
  atlas: AtlasPage[] | null;
  missingPages: string[];
  textures: BaseTexture[];
  /** `null` when the file cannot be shown; `problem` says why. */
  data: ISkeletonData | null;
  problem: string | null;
}

export class PackStore {
  readonly packs = observable.map<string, Pack>({}, { deep: false });
  checks: ChecksConfig = createDefaultChecks();
  private replaced: Pack[] = [];

  constructor() {
    makeAutoObservable<this, 'replaced'>(this, { packs: false, replaced: false }, { autoBind: true });
  }

  get list(): Pack[] {
    return [...this.packs.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  get findings(): Map<string, Finding[]> {
    return new Map(
      this.list.map((pack) => [
        pack.name,
        runChecks(
          { file: fileNameOf(pack.name), skeleton: pack.json, atlas: pack.atlas, missingPages: pack.missingPages },
          this.checks,
        ),
      ]),
    );
  }

  /** Skeletons opened together share the textures of a common atlas. */
  async open(groups: { files: PackFiles; json: SkeletonJson }[]): Promise<Pack[]> {
    const loaded = new Map<SourceFile, Promise<BaseTexture>>();
    const load = (file: SourceFile) => {
      const texture = loaded.get(file) ?? loadTexture(file);
      loaded.set(file, texture);
      return texture;
    };
    const opened = await Promise.all(groups.map(({ files, json }) => readPack(files, json, load)));
    runInAction(() => {
      for (const pack of opened) {
        const previous = this.packs.get(pack.name);
        if (previous) this.replaced.push(previous);
        this.packs.set(pack.name, pack);
      }
    });
    return opened;
  }

  setChecks(checks: ChecksConfig): void {
    this.checks = checks;
  }

  toggleCheck(id: CheckId): void {
    this.checks.enabled[id] = !this.checks.enabled[id];
  }

  /** Called by the view once nothing on the stage uses the replaced files any more. */
  releaseReplaced(): void {
    if (this.replaced.length === 0) return;
    const used = new Set(this.list.flatMap((pack) => pack.textures));
    const unused = new Set(this.replaced.flatMap((pack) => pack.textures).filter((texture) => !used.has(texture)));
    for (const texture of unused) texture.destroy();
    this.replaced = [];
  }
}

async function readPack(
  { name, atlas: atlasFile, images }: PackFiles,
  json: SkeletonJson,
  load: (file: SourceFile) => Promise<BaseTexture>,
): Promise<Pack> {
  const atlasText = atlasFile ? await atlasFile.file.text() : null;
  const atlas = atlasText === null ? null : parseAtlas(atlasText);
  const pageNames = (atlas ?? []).map((page) => page.name);
  const missingPages = pageNames.filter((page) => !findPage(page, images));
  const pages = new Map<string, BaseTexture>();
  let data: ISkeletonData | null = null;
  let problem: string | null = null;

  try {
    if (atlasText === null) throw new Error('The atlas file is missing. Drop it together with the JSON.');
    if (missingPages.length > 0) throw new Error(`Atlas images are missing: ${missingPages.join(', ')}.`);
    await Promise.all(
      pageNames.map(async (page) => {
        pages.set(page, await load(findPage(page, images)!));
      }),
    );
    data = await buildSkeletonData(json, atlasText, pages);
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
  }

  return {
    name,
    info: describeSkeleton(json),
    json,
    atlas,
    missingPages,
    textures: [...pages.values()],
    data,
    problem,
  };
}
