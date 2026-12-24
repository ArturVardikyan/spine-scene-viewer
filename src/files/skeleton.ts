/** The parts of a Spine JSON export this tool reads. Everything is optional: files may be broken. */
export interface SkeletonJson {
  skeleton?: { spine?: string };
  bones?: BoneJson[];
  slots?: SlotJson[];
  skins?: SkinJson[] | Record<string, SkinAttachments>;
  animations?: Record<string, AnimationJson>;
}

export interface BoneJson {
  name: string;
  parent?: string;
  x?: number;
  y?: number;
  scaleY?: number;
}

export interface SlotJson {
  name: string;
  bone: string;
  attachment?: string | null;
}

export interface AttachmentJson {
  type?: string;
  name?: string;
  path?: string;
  width?: number;
  height?: number;
  sequence?: { count: number; start?: number; digits?: number } | null;
}

export type SkinAttachments = Record<string, Record<string, AttachmentJson>>;

export interface SkinJson {
  name: string;
  attachments?: SkinAttachments;
}

export interface AnimationJson {
  slots?: Record<string, { attachment?: { name?: string | null }[] }>;
  bones?: Record<string, unknown>;
}

export interface SkeletonInfo {
  version: string;
  bones: string[];
  slots: string[];
  skins: string[];
  animations: string[];
  /** Slots made to hold other content, see `CONTAINER_SLOT`. */
  containers: string[];
}

/** `_buttonContainer`, `_textContainer2`: a slot that another Spine can be placed into. */
export const CONTAINER_SLOT = /^_[A-Za-z][A-Za-z0-9]*Container\d*$/;

export function isSkeletonJson(value: unknown): value is SkeletonJson {
  return typeof value === 'object' && value !== null && 'skeleton' in value && 'bones' in value;
}

/** Spine 3.7 and older store skins as an object, newer versions as a list. */
export function listSkins({ skins }: SkeletonJson): SkinJson[] {
  if (!skins) return [];
  if (Array.isArray(skins)) return skins;
  return Object.entries(skins).map(([name, attachments]) => ({ name, attachments }));
}

export function describeSkeleton(json: SkeletonJson): SkeletonInfo {
  const slots = (json.slots ?? []).map((slot) => slot.name);
  return {
    version: json.skeleton?.spine ?? 'unknown',
    bones: (json.bones ?? []).map((bone) => bone.name),
    slots,
    skins: listSkins(json).map((skin) => skin.name),
    animations: Object.keys(json.animations ?? {}),
    containers: slots.filter((name) => CONTAINER_SLOT.test(name)),
  };
}

/** Every attachment a slot can show: the one it starts with and those that animations switch on. */
export function slotAttachments(json: SkeletonJson, slotName: string): AttachmentJson[] {
  const names = new Set([
    json.slots?.find(({ name }) => name === slotName)?.attachment,
    ...Object.values(json.animations ?? {}).flatMap(
      ({ slots }) => slots?.[slotName]?.attachment?.map(({ name }) => name) ?? [],
    ),
  ]);
  return listSkins(json).flatMap(({ attachments }) =>
    [...names].flatMap((name) => (name && attachments?.[slotName]?.[name]) || []),
  );
}
