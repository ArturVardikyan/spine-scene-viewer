import { KTX2Parser, loadKTX2BufferToTexture } from 'pixi-basis-ktx2';
import { Assets, BaseTexture } from 'pixi.js';
import { TextureAtlas, type ISkeletonData } from 'pixi-spine';
// The package does not export its transcoder files, so they are taken by path.
import transcoderJs from '../../node_modules/pixi-basis-ktx2/assets/basis_transcoder.js?url';
import transcoderWasm from '../../node_modules/pixi-basis-ktx2/assets/basis_transcoder.wasm?url';
import type { SourceFile } from '../files/group';
import type { SkeletonJson } from '../files/skeleton';

let transcoder: Promise<unknown> | null = null;

export async function loadTexture({ path, file }: SourceFile): Promise<BaseTexture> {
  if (!/\.ktx2$/i.test(path)) return loadImage(file);

  transcoder ??= KTX2Parser.loadTranscoder(absolute(transcoderJs), absolute(transcoderWasm));
  await transcoder;
  const texture = await loadKTX2BufferToTexture(new Uint8Array(await file.arrayBuffer()), path, Assets.loader);
  if (!texture) throw new Error(`"${path}" is not a readable KTX2 texture.`);
  return texture.baseTexture;
}

/** `pages` holds a texture for every page named in the atlas. */
export async function buildSkeletonData(
  json: SkeletonJson,
  atlasText: string,
  pages: Map<string, BaseTexture>,
): Promise<ISkeletonData> {
  const atlas = await new Promise<TextureAtlas>((resolve, reject) => {
    new TextureAtlas(
      atlasText,
      (name, onLoad) => onLoad(pages.get(name) as BaseTexture),
      (loaded) => (loaded ? resolve(loaded) : reject(new Error('The atlas could not be read.'))),
    );
  });

  // pixi-spine picks the runtime for the file's version inside its Pixi asset
  // parser and exports no other way to do that, so the parser is called directly.
  const asset = { src: 'skeleton.json', data: { spineAtlas: atlas } };
  for (const parser of Assets.loader.parsers) {
    if (parser.testParse && (await parser.testParse(json, asset, Assets.loader))) {
      const { spineData } = (await parser.parse!(json, asset, Assets.loader)) as { spineData: ISkeletonData };
      return spineData;
    }
  }
  throw new Error('No Spine parser is installed.');
}

async function loadImage(file: File): Promise<BaseTexture> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return new BaseTexture(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The transcoder is fetched from a worker, where relative addresses do not work. */
function absolute(url: string): string {
  return new URL(url, document.baseURI).href;
}
