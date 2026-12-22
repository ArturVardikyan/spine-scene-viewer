export interface AtlasRegion {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AtlasPage {
  name: string;
  premultiplied: boolean;
  regions: AtlasRegion[];
}

/**
 * Reads the names and rectangles of a Spine atlas, both the 3.x (`xy` + `size`)
 * and the 4.x (`bounds`) layout. Used for checks; drawing uses the runtime's parser.
 */
export function parseAtlas(text: string): AtlasPage[] {
  const pages: AtlasPage[] = [];
  let page: AtlasPage | null = null;
  let region: AtlasRegion | null = null;

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim();
    if (line === '') {
      page = null;
      region = null;
      continue;
    }
    const field = /^([a-z]+):(.*)$/i.exec(line);
    if (!field) {
      if (!page) {
        page = { name: line, premultiplied: false, regions: [] };
        pages.push(page);
      } else {
        region = { name: line, x: 0, y: 0, width: 0, height: 0 };
        page.regions.push(region);
      }
      continue;
    }
    const key = field[1]!.toLowerCase();
    const values = field[2]!.split(',').map((value) => value.trim());
    const [a = 0, b = 0, c = 0, d = 0] = values.map(Number);
    if (!region) {
      if (page && key === 'pma') page.premultiplied = values[0] === 'true';
    } else if (key === 'bounds') Object.assign(region, { x: a, y: b, width: c, height: d });
    else if (key === 'xy') Object.assign(region, { x: a, y: b });
    else if (key === 'size') Object.assign(region, { width: a, height: b });
  }
  return pages;
}
