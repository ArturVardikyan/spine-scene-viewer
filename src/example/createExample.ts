import type { SourceFile } from '../files/group';
import { writeScene } from '../scene/sceneFile';
import type { SceneNode } from '../scene/SceneStore';
import { drawAtlas, type Picture } from './drawAtlas';
import { button, mistakes, panel, star } from './skeletons';

const PLACEHOLDER: Picture = { name: 'placeholder', width: 8, height: 8, draw: () => {} };

/**
 * Small Spine files made in code, so the page can be tried without any files.
 * They are opened the same way as dropped ones.
 */
export async function createExample(): Promise<SourceFile[]> {
  const spines = await Promise.all([
    spine('example-panel', panel, [
      { name: 'plate', width: 520, height: 300, draw: plate('#1f4e5f', '#8fd3c1') },
      { name: 'ribbon', width: 360, height: 64, draw: plate('#e4572e', '#ffd9a0') },
      PLACEHOLDER,
    ]),
    spine('example-button', button, [
      { name: 'green', width: 220, height: 84, draw: plate('#1f9d6b', '#c9f5df') },
      { name: 'gold', width: 220, height: 84, draw: plate('#d99a1c', '#fff0bf') },
      { name: 'arrow', width: 40, height: 44, draw: arrow },
      PLACEHOLDER,
    ]),
    spine('example-star', star, [
      { name: 'rays', width: 120, height: 120, draw: drawStar(12, 0.62, '#ffe08a') },
      { name: 'star', width: 90, height: 90, draw: drawStar(5, 0.45, '#ffb400') },
    ]),
    spine('example-with-mistakes', mistakes, [
      { name: 'plate', width: 200, height: 100, draw: plate('#7a4b8c', '#e8c9f2') },
      { name: 'forgotten', width: 40, height: 40, draw: drawStar(4, 0.5, '#cccccc') },
    ]),
  ]);

  const scene = writeScene({
    frame: { width: 960, height: 540 },
    nodes: [
      node('example-panel', { skin: 'default', animation: 'idle' }),
      node('example-button', {
        host: { node: 'example-panel', slot: '_buttonContainer' },
        skin: 'green',
        animation: 'idle',
      }),
      node('example-star', {
        host: { node: 'example-button', slot: '_badgeContainer' },
        scale: 0.6,
        skin: 'default',
        animation: 'spin',
      }),
    ],
  });
  return [...spines.flat(), textFile('example-scene.json', scene)];
}

function node(name: string, settings: Partial<SceneNode>): SceneNode {
  return {
    id: name,
    pack: name,
    host: null,
    x: 0,
    y: 0,
    scale: 1,
    flipped: false,
    skin: null,
    animation: null,
    loop: true,
    speed: 1,
    playing: true,
    visible: true,
    ...settings,
  };
}

async function spine(name: string, json: object, pictures: Picture[]): Promise<SourceFile[]> {
  const { atlas, image } = await drawAtlas(`${name}.png`, pictures);
  return [
    textFile(`${name}.json`, JSON.stringify(json)),
    textFile(`${name}.atlas`, atlas),
    { path: `${name}.png`, file: new File([image], `${name}.png`) },
  ];
}

function textFile(name: string, text: string): SourceFile {
  return { path: name, file: new File([text], name) };
}

function plate(fill: string, edge: string): Picture['draw'] {
  return (context, width, height) => {
    context.fillStyle = fill;
    context.strokeStyle = edge;
    context.lineWidth = 6;
    context.beginPath();
    context.roundRect(4, 4, width - 8, height - 8, 20);
    context.fill();
    context.stroke();
  };
}

function arrow(context: CanvasRenderingContext2D, width: number, height: number): void {
  context.fillStyle = '#ffffff';
  context.beginPath();
  context.moveTo(4, 4);
  context.lineTo(width - 4, height / 2);
  context.lineTo(4, height - 4);
  context.closePath();
  context.fill();
}

function drawStar(points: number, inner: number, fill: string): Picture['draw'] {
  return (context, width) => {
    const radius = width / 2 - 2;
    context.fillStyle = fill;
    context.beginPath();
    for (let corner = 0; corner < points * 2; corner += 1) {
      const length = corner % 2 === 0 ? radius : radius * inner;
      const angle = (corner * Math.PI) / points - Math.PI / 2;
      context.lineTo(width / 2 + Math.cos(angle) * length, width / 2 + Math.sin(angle) * length);
    }
    context.closePath();
    context.fill();
  };
}
