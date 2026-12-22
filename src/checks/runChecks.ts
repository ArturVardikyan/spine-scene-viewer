import type { AtlasPage } from '../files/atlas';
import { CONTAINER_SLOT, listSkins, type AttachmentJson, type SkeletonJson } from '../files/skeleton';
import type { CheckId, ChecksConfig } from './config';

export interface CheckInput {
  /** Name of the file without its extension. */
  file: string;
  skeleton: SkeletonJson;
  /** `null` when no atlas was found for the skeleton. */
  atlas: AtlasPage[] | null;
  /** Pages named in the atlas that have no image file. */
  missingPages: string[];
}

export interface Finding {
  check: CheckId;
  /** `error`: the file does not load or looks wrong in a game. `warning`: likely a mistake. */
  level: 'error' | 'warning' | 'info';
  message: string;
}

type Problem = Omit<Finding, 'check'>;
type Check = (input: CheckInput, config: ChecksConfig) => Problem[];

const error = (message: string): Problem => ({ level: 'error', message });
const warning = (message: string): Problem => ({ level: 'warning', message });
const info = (message: string): Problem => ({ level: 'info', message });

const CHECKS: Record<CheckId, Check> = {
  version: ({ skeleton }, { versions }) => {
    const version = skeleton.skeleton?.spine ?? '';
    const supported = versions.some((prefix) => version === prefix || version.startsWith(`${prefix}.`));
    if (supported) return [];
    return [error(`Exported from Spine ${version || 'of an unknown version'}. Supported: ${versions.join(', ')}.`)];
  },

  names: ({ skeleton }) => {
    const names = [
      ...(skeleton.bones ?? []).map(({ name }) => ['Bone', name]),
      ...(skeleton.slots ?? []).map(({ name }) => ['Slot', name]),
      ...listSkins(skeleton).map(({ name }) => ['Skin', name]),
      ...Object.keys(skeleton.animations ?? {}).map((name) => ['Animation', name]),
    ];
    // A Cyrillic "С" looks like a Latin "C", but code will never find such a name.
    return names
      .filter(([, name]) => /[^\x20-\x7e]/.test(name!))
      .map(([kind, name]) => {
        const bad = [...new Set(name!.match(/[^\x20-\x7e]/g))].join(' ');
        return error(`${kind} "${name}" has non-Latin characters: ${bad}`);
      });
  },

  references: ({ skeleton }) => {
    const bones = new Set((skeleton.bones ?? []).map(({ name }) => name));
    const slots = new Set((skeleton.slots ?? []).map(({ name }) => name));
    return Object.entries(skeleton.animations ?? {}).flatMap(([animation, timelines]) => [
      ...Object.keys(timelines.bones ?? {})
        .filter((name) => !bones.has(name))
        .map((name) => error(`Animation "${animation}" moves a bone that does not exist: "${name}".`)),
      ...Object.keys(timelines.slots ?? {})
        .filter((name) => !slots.has(name))
        .map((name) => error(`Animation "${animation}" changes a slot that does not exist: "${name}".`)),
    ]);
  },

  'container-names': ({ skeleton }) =>
    (skeleton.slots ?? [])
      .filter(({ name }) => /container/i.test(name) && !CONTAINER_SLOT.test(name))
      .map(({ name }) => warning(`Slot "${name}" looks like a container. Expected a name like "_buttonContainer".`)),

  'container-attachments': ({ skeleton }) =>
    containers(skeleton).flatMap(({ name, attachment }) => {
      const found = listSkins(skeleton).flatMap((skin) => skin.attachments?.[name]?.[attachment ?? ''] ?? []);
      if (found.length === 0) return [error(`Container "${name}" has no attachment, so its content is not drawn.`)];
      if (found.every(({ type = 'region' }) => type === 'region')) return [];
      return [warning(`Container "${name}" does not hold a plain image, so its content will not follow the bone.`)];
    }),

  'container-orientation': ({ skeleton }) => {
    const bones = new Map((skeleton.bones ?? []).map((bone) => [bone.name, bone]));
    // Spine's Y axis points up and Pixi's points down.
    const isFlipped = (name: string | undefined): boolean => {
      const bone = name === undefined ? undefined : bones.get(name);
      if (!bone) return false;
      const own = (bone.scaleY ?? 1) < 0;
      return own !== isFlipped(bone.parent);
    };
    return containers(skeleton)
      .filter(({ bone }) => !isFlipped(bone))
      .map(({ name, bone }) =>
        warning(`Container "${name}" shows content upside down in Pixi. Set scaleY to -1 on bone "${bone}".`),
      );
  },

  'atlas-pages': ({ atlas, missingPages }) => {
    if (!atlas) return [error('No atlas file was found for this skeleton.')];
    return missingPages.map((name) => error(`Atlas page "${name}" is missing.`));
  },

  'atlas-regions': ({ skeleton, atlas }) => {
    if (!atlas) return [];
    const available = new Set(atlas.flatMap((page) => page.regions.map((region) => region.name)));
    const missing = new Set(usedImages(skeleton).filter((name) => !available.has(name)));
    return [...missing].map((name) => error(`Image "${name}" is not in the atlas.`));
  },

  'atlas-duplicates': ({ atlas }) => {
    const seen = new Set<string>();
    const repeated = new Set<string>();
    for (const { name } of (atlas ?? []).flatMap((page) => page.regions)) {
      if (seen.has(name)) repeated.add(name);
      seen.add(name);
    }
    return [...repeated].map((name) => warning(`Image "${name}" is in the atlas more than once.`));
  },

  'atlas-unused': ({ skeleton, atlas }) => {
    const used = new Set(usedImages(skeleton));
    const unused = (atlas ?? []).flatMap((page) => page.regions).filter(({ name }) => !used.has(name));
    if (unused.length === 0) return [];
    const names = unused.slice(0, 5).map(({ name }) => `"${name}"`).join(', ');
    const rest = unused.length > 5 ? ` and ${unused.length - 5} more` : '';
    return [info(`This skeleton does not use ${names}${rest}. This is normal when several skeletons share an atlas.`)];
  },

  expected: ({ file, skeleton }, { expected }) => {
    const present = {
      skins: new Set(listSkins(skeleton).map(({ name }) => name)),
      animations: new Set(Object.keys(skeleton.animations ?? {})),
      slots: new Set((skeleton.slots ?? []).map(({ name }) => name)),
    };
    const kinds = [
      ['skins', 'Skin'],
      ['animations', 'Animation'],
      ['slots', 'Slot'],
    ] as const;
    return expected
      .filter((rule) => matches(file, rule.file))
      .flatMap((rule) =>
        kinds.flatMap(([key, title]) =>
          (rule[key] ?? [])
            .filter((name) => !present[key].has(name))
            .map((name) => error(`${title} "${name}" is required and missing.`)),
        ),
      );
  },
};

const LEVELS = ['error', 'warning', 'info'];

/** Most serious findings first. */
export function runChecks(input: CheckInput, config: ChecksConfig): Finding[] {
  return (Object.keys(CHECKS) as CheckId[])
    .filter((id) => config.enabled[id])
    .flatMap((check) => CHECKS[check](input, config).map((finding) => ({ check, ...finding })))
    .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
}

function containers(skeleton: SkeletonJson) {
  return (skeleton.slots ?? []).filter(({ name }) => CONTAINER_SLOT.test(name));
}

/** Atlas names used by all skins. A sequence attachment uses one image per frame. */
function usedImages(skeleton: SkeletonJson): string[] {
  return listSkins(skeleton)
    .flatMap((skin) => Object.values(skin.attachments ?? {}))
    .flatMap((slot) => Object.entries(slot))
    .filter(([, { type = 'region' }]) => type === 'region' || type === 'mesh' || type === 'linkedmesh')
    .flatMap(([key, attachment]) => imageNames(key, attachment));
}

function imageNames(key: string, { path, name, sequence }: AttachmentJson): string[] {
  const image = path ?? name ?? key;
  if (!sequence) return [image];
  const { count, start = 1, digits = 0 } = sequence;
  return Array.from({ length: count }, (_, index) => `${image}${String(start + index).padStart(digits, '0')}`);
}

function matches(file: string, pattern: string): boolean {
  const source = pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`^${source.join('.*')}$`).test(file);
}
