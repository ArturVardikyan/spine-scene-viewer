export interface Picture {
  name: string;
  width: number;
  height: number;
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void;
}

const GAP = 4;

/** Draws the pictures one under another and describes them in Spine's atlas format. */
export async function drawAtlas(page: string, pictures: Picture[]): Promise<{ atlas: string; image: Blob }> {
  const canvas = document.createElement('canvas');
  // Sides divisible by four let the page be converted to a compressed texture.
  canvas.width = roundUp(Math.max(...pictures.map(({ width }) => width)) + GAP * 2);
  canvas.height = roundUp(pictures.reduce((total, { height }) => total + height + GAP, GAP));
  const context = canvas.getContext('2d')!;

  const lines = [page, `size: ${canvas.width},${canvas.height}`, 'filter: Linear,Linear'];
  let y = GAP;
  for (const { name, width, height, draw } of pictures) {
    context.save();
    context.translate(GAP, y);
    draw(context, width, height);
    context.restore();
    lines.push(name, `bounds: ${GAP},${y},${width},${height}`);
    y += height + GAP;
  }

  const image = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The canvas could not be saved as PNG.')))),
  );
  return { atlas: `${lines.join('\n')}\n`, image };
}

const roundUp = (size: number) => Math.ceil(size / 4) * 4;
