import type { Host, SceneData, SceneNode } from './SceneStore';

const FORMAT = 'spine-scene';
const VERSION = 1;

export function writeScene({ frame, nodes }: SceneData): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, frame, nodes }, null, 2);
}

export function isSceneFile(value: unknown): boolean {
  return isRecord(value) && value.format === FORMAT;
}

/** Checks every field: the file may be edited by hand or come from another person. */
export function readScene(value: unknown): SceneData {
  if (!isRecord(value) || value.format !== FORMAT) throw new Error('This is not a scene file.');
  if (value.version !== VERSION) throw new Error(`Scene version ${String(value.version)} is not supported.`);
  if (!isRecord(value.frame) || !Array.isArray(value.nodes)) throw new Error('The scene file is damaged.');

  const frame = { width: number(value.frame, 'width'), height: number(value.frame, 'height') };
  if (frame.width <= 0 || frame.height <= 0) throw new Error('The scene size must be positive.');

  const nodes = value.nodes.map(readNode);
  checkTree(nodes);
  return { frame, nodes };
}

function readNode(value: unknown): SceneNode {
  if (!isRecord(value)) throw new Error('The scene file is damaged.');
  return {
    id: text(value, 'id'),
    pack: text(value, 'pack'),
    host: readHost(value.host),
    x: number(value, 'x'),
    y: number(value, 'y'),
    scale: number(value, 'scale'),
    flipped: flag(value, 'flipped'),
    skin: value.skin === null ? null : text(value, 'skin'),
    animation: value.animation === null ? null : text(value, 'animation'),
    loop: flag(value, 'loop'),
    speed: number(value, 'speed'),
    playing: flag(value, 'playing'),
    visible: flag(value, 'visible'),
  };
}

function readHost(value: unknown): Host | null {
  if (value === null) return null;
  if (!isRecord(value)) throw new Error('The scene file is damaged.');
  return { node: text(value, 'node'), slot: text(value, 'slot') };
}

/** Every host must exist, and following hosts must end at the scene. */
function checkTree(nodes: SceneNode[]): void {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  if (byId.size !== nodes.length) throw new Error('Two nodes of the scene have the same id.');
  for (const node of nodes) {
    const visited = new Set<string>();
    for (let current = node; current.host; ) {
      if (visited.has(current.id)) throw new Error(`"${node.id}" is placed inside itself.`);
      visited.add(current.id);
      const next = byId.get(current.host.node);
      if (!next) throw new Error(`"${current.id}" is placed in "${current.host.node}", which is not in the scene.`);
      current = next;
    }
  }
}

type Fields = Record<string, unknown>;

function isRecord(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(fields: Fields, key: string): string {
  const value = fields[key];
  if (typeof value !== 'string') throw new Error(`"${key}" must be text.`);
  return value;
}

function number(fields: Fields, key: string): number {
  const value = fields[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`"${key}" must be a number.`);
  return value;
}

function flag(fields: Fields, key: string): boolean {
  const value = fields[key];
  if (typeof value !== 'boolean') throw new Error(`"${key}" must be true or false.`);
  return value;
}
