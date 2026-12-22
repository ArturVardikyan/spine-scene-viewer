import type { SkeletonJson } from '../files/skeleton';

/** Spine 4.1 JSON, written by hand. Container bones have scaleY -1: see the `container-orientation` check. */
const skeleton = { spine: '4.1.24' };

const image = (width: number, height: number, settings = {}) => ({ width, height, ...settings });
const placeholder = { placeholder: image(8, 8) };

/** Keys of a smooth wave that ends where it starts, so it can be looped. */
function wave(seconds: number, value: (sine: number) => object): object[] {
  const steps = 16;
  return Array.from({ length: steps + 1 }, (_, step) => ({
    time: (seconds * step) / steps,
    ...value(Math.sin((step / steps) * Math.PI * 2)),
  }));
}

const scaled = (amount: number) => (sine: number) => ({ x: 1 + sine * amount, y: 1 + sine * amount });

export const panel: SkeletonJson = {
  skeleton,
  bones: [
    { name: 'root' },
    { name: 'body', parent: 'root' },
    { name: 'ribbon', parent: 'body', y: 140 },
    { name: 'icon', parent: 'body', y: 40, scaleY: -1 },
    { name: 'button', parent: 'body', y: -80, scaleY: -1 },
  ],
  slots: [
    { name: 'plate', bone: 'body', attachment: 'plate' },
    { name: 'ribbon', bone: 'ribbon', attachment: 'ribbon' },
    { name: '_iconContainer', bone: 'icon', attachment: 'placeholder' },
    { name: '_buttonContainer', bone: 'button', attachment: 'placeholder' },
  ],
  skins: [
    {
      name: 'default',
      attachments: {
        plate: { plate: image(520, 300) },
        ribbon: { ribbon: image(360, 64) },
        _iconContainer: placeholder,
        _buttonContainer: placeholder,
      },
    },
  ],
  animations: {
    show: {
      bones: {
        body: {
          scale: [
            { time: 0, x: 0, y: 0 },
            { time: 0.25, x: 1.12, y: 1.12 },
            { time: 0.4, x: 1, y: 1 },
          ],
        },
      },
    },
    idle: { bones: { ribbon: { rotate: wave(2, (sine) => ({ value: sine * 2 })) } } },
  },
};

export const button: SkeletonJson = {
  skeleton,
  bones: [
    { name: 'root' },
    { name: 'face', parent: 'root' },
    { name: 'arrow', parent: 'face' },
    { name: 'badge', parent: 'face', x: 96, y: 30, scaleY: -1 },
  ],
  slots: [
    { name: 'face', bone: 'face', attachment: 'face' },
    { name: 'arrow', bone: 'arrow', attachment: 'arrow' },
    { name: '_badgeContainer', bone: 'badge', attachment: 'placeholder' },
  ],
  skins: [
    { name: 'default', attachments: { arrow: { arrow: image(40, 44) }, _badgeContainer: placeholder } },
    { name: 'green', attachments: { face: { face: image(220, 84, { path: 'green' }) } } },
    { name: 'gold', attachments: { face: { face: image(220, 84, { path: 'gold' }) } } },
  ],
  animations: {
    idle: { bones: { arrow: { translate: wave(1.2, (sine) => ({ x: sine * 6, y: 0 })) } } },
    pulse: { bones: { face: { scale: wave(0.8, scaled(0.06)) } } },
    press: {
      bones: {
        face: {
          scale: [
            { time: 0, x: 1, y: 1 },
            { time: 0.08, x: 0.9, y: 0.9 },
            { time: 0.25, x: 1, y: 1 },
          ],
        },
      },
    },
  },
};

export const star: SkeletonJson = {
  skeleton,
  bones: [{ name: 'root' }, { name: 'rays', parent: 'root' }, { name: 'star', parent: 'root' }],
  slots: [
    { name: 'rays', bone: 'rays', attachment: 'rays' },
    { name: 'star', bone: 'star', attachment: 'star' },
  ],
  skins: [{ name: 'default', attachments: { rays: { rays: image(120, 120) }, star: { star: image(90, 90) } } }],
  animations: {
    spin: {
      bones: {
        rays: {
          rotate: [
            { time: 0, value: 0 },
            { time: 4, value: -360 },
          ],
        },
        star: { scale: wave(2, scaled(0.08)) },
      },
    },
  },
};

/** Loads and plays, but the checks find what would break in a game. */
export const mistakes: SkeletonJson = {
  skeleton,
  bones: [{ name: 'root' }, { name: 'text', parent: 'root' }],
  slots: [
    { name: 'plate', bone: 'root', attachment: 'plate' },
    // The first letter of "Content" is Cyrillic.
    { name: '\u0421ontent', bone: 'root' },
    { name: 'iconContainer', bone: 'root' },
    { name: '_textContainer', bone: 'text' },
  ],
  skins: [{ name: 'default', attachments: { plate: { plate: image(200, 100) } } }],
  animations: { idle: { bones: { root: { scale: wave(1.5, scaled(0.03)) } } } },
};
