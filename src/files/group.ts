/** A dropped file and where it was inside the dropped folder. */
export interface SourceFile {
  path: string;
  file: File;
}

/** One skeleton with the atlas and textures that belong to it. */
export interface PackFiles {
  name: string;
  json: SourceFile;
  atlas: SourceFile | null;
  /** Files that may be atlas pages: the images next to the atlas. */
  images: SourceFile[];
}

const IMAGE = /\.(png|jpe?g|webp|ktx2)$/i;
const ATLAS = /\.atlas(\.txt)?$/i;

export const folderOf = (path: string) => path.slice(0, path.lastIndexOf('/') + 1);
export const fileNameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/**
 * Finds the atlas of every skeleton: the one with the same name, otherwise the
 * only atlas in the folder (several skeletons often share one), otherwise the
 * only atlas dropped at all.
 */
export function groupPacks(skeletons: SourceFile[], files: SourceFile[]): PackFiles[] {
  const atlases = files.filter(({ path }) => ATLAS.test(path));
  const baseNames = skeletons.map(({ path }) => fileNameOf(path).replace(/\.json$/i, ''));

  return skeletons.map((json, index) => {
    const base = baseNames[index]!;
    const folder = folderOf(json.path);
    const nearby = atlases.filter(({ path }) => folderOf(path) === folder);
    const sameName = nearby.find(({ path }) => fileNameOf(path).replace(ATLAS, '') === base);
    const atlas = sameName ?? only(nearby) ?? (nearby.length === 0 ? only(atlases) : null);
    const imageFolder = folderOf((atlas ?? json).path);

    return {
      // "web/button" and "mobile/button" in one drop must stay two different packs.
      name: baseNames.filter((other) => other === base).length > 1 ? `${folder}${base}` : base,
      json,
      atlas,
      images: files.filter(({ path }) => IMAGE.test(path) && folderOf(path) === imageFolder),
    };
  });
}

/** Exact name first. An atlas may still say `.png` after its page was converted to `.ktx2`. */
export function findPage(pageName: string, images: SourceFile[]): SourceFile | null {
  const stem = (name: string) => name.replace(IMAGE, '');
  return (
    images.find(({ path }) => fileNameOf(path) === pageName) ??
    images.find(({ path }) => stem(fileNameOf(path)) === stem(pageName)) ??
    null
  );
}

function only<T>(list: T[]): T | null {
  return list.length === 1 ? list[0]! : null;
}
