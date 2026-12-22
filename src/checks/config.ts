export type CheckId =
  | 'version'
  | 'names'
  | 'references'
  | 'container-names'
  | 'container-attachments'
  | 'container-orientation'
  | 'atlas-pages'
  | 'atlas-regions'
  | 'atlas-duplicates'
  | 'atlas-unused'
  | 'expected';

/** What a project requires from certain files. `file` may use `*`, for example `button*`. */
export interface Expectation {
  file: string;
  skins?: string[];
  animations?: string[];
  slots?: string[];
}

export interface ChecksConfig {
  enabled: Record<CheckId, boolean>;
  /** Major and minor Spine versions the game runtime can read. */
  versions: string[];
  expected: Expectation[];
}

export const CHECK_TITLES: Record<CheckId, string> = {
  version: 'Spine version',
  names: 'Latin names',
  references: 'Animation targets',
  'container-names': 'Container naming',
  'container-attachments': 'Container visibility',
  'container-orientation': 'Container orientation',
  'atlas-pages': 'Atlas pages',
  'atlas-regions': 'Missing images',
  'atlas-duplicates': 'Duplicate images',
  'atlas-unused': 'Unused images',
  expected: 'Project requirements',
};

export const CHECK_IDS = Object.keys(CHECK_TITLES) as CheckId[];

export function createDefaultChecks(): ChecksConfig {
  return {
    enabled: Object.fromEntries(CHECK_IDS.map((id) => [id, true])) as Record<CheckId, boolean>,
    versions: ['3.7', '3.8', '4.0', '4.1'],
    expected: [],
  };
}

/** Reads `*.checks.json`. Missing parts keep their defaults; a wrong type is an error. */
export function parseChecksConfig(value: unknown): ChecksConfig {
  const config = createDefaultChecks();
  if (!isRecord(value)) throw new Error('The checks file must contain an object.');

  if (value.versions !== undefined) config.versions = readNames(value.versions, 'versions');
  if (value.enabled !== undefined) {
    if (!isRecord(value.enabled)) throw new Error('"enabled" must be an object.');
    for (const [id, on] of Object.entries(value.enabled)) {
      if (!(id in config.enabled)) throw new Error(`Unknown check "${id}".`);
      if (typeof on !== 'boolean') throw new Error(`"enabled.${id}" must be true or false.`);
      config.enabled[id as CheckId] = on;
    }
  }
  if (value.expected !== undefined) {
    if (!Array.isArray(value.expected)) throw new Error('"expected" must be a list.');
    config.expected = value.expected.map((entry: unknown, index) => {
      if (!isRecord(entry) || typeof entry.file !== 'string') throw new Error(`"expected[${index}].file" is required.`);
      const expectation: Expectation = { file: entry.file };
      for (const key of ['skins', 'animations', 'slots'] as const) {
        if (entry[key] !== undefined) expectation[key] = readNames(entry[key], `expected[${index}].${key}`);
      }
      return expectation;
    });
  }
  return config;
}

function readNames(value: unknown, where: string): string[] {
  if (!Array.isArray(value) || !value.every((name) => typeof name === 'string')) {
    throw new Error(`"${where}" must be a list of names.`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
