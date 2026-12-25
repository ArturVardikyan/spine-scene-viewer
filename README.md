# Spine Scene Viewer

A browser tool for people who need to look at Spine files without opening a game: view skins and animations, put several Spines together into a scene, and check files before they reach the code.

**[Open the demo](https://arturvardikyan.github.io/spine-scene-viewer/)** (you need your own Spine Editor license, see [License](#license))

Files are read in the browser. Nothing is uploaded.

## What it does

- **Opens** Spine JSON with its atlas and PNG, JPG, WebP or KTX2 textures. Drop a folder anywhere on the page. Several skeletons may share one atlas.
- **Plays** every skin and animation. The bar under the stage always controls the selected Spine: skin, animation, pause, time, loop and speed.
- **Assembles a scene.** Drag files onto the stage, move them, change their scale and order.
- **Fills slots.** Container slots are outlined on the stage. Click one, or choose it in the list, and it is highlighted. Drop one or more Spines on it, from the page or straight from your computer, or press “Add from Files”. Placed Spines can hold others.
- **Selects with a click.** A Spine inside a slot is set up the same way as any other.
- **Saves the scene** to a small JSON file. It keeps the layout only, so open it together with the Spine files.
- **Shows** FPS, draw calls, bones, slots and GPU texture memory.
- **Checks** files and explains each problem.

“Load example” opens small Spine files made in code, one of them with mistakes for the checks to find.

## Container slots

A slot named `_<name>Container` or `_<name>Container2` is a place for another Spine:

- It needs an attachment, usually an empty image. Pixi does not draw a slot without one, nor anything inside it. The image may come from the starting pose, a skin or an animation. A slot that has none gets an empty attachment from the page, so its content is always shown. The checks warn about it, because a game has to do the same in code. A slot stays hidden only while an animation switches its image off, and the page says so.
- Its bone needs `scaleY: -1`. Spine's Y axis points up and Pixi's points down, so content is upside down otherwise. “Flip vertically” helps while the file is not fixed.

## Checks

| Check | Finds |
| --- | --- |
| Spine version | Exports the runtime cannot read |
| Latin names | Letters that look right but are not Latin, such as a Cyrillic “С” |
| Animation targets | Animations of bones or slots that do not exist |
| Container naming, visibility, orientation | Breaks of the rules above |
| Atlas pages, missing, duplicate and unused images | Differences between the skeleton, the atlas and the files |
| Project requirements | Missing skins, animations or slots that your project expects |

Each check can be turned off. Project requirements are set in a file: press **Save rules**, edit it and drop it on the page.

```json
{
  "versions": ["4.1"],
  "enabled": { "atlas-unused": false },
  "expected": [
    { "file": "button*", "skins": ["green"], "animations": ["idle", "press"], "slots": ["_badgeContainer"] }
  ]
}
```

## Run

Node.js 22 or newer.

```sh
npm ci
npm run dev
npm run check
```

`npm run check` runs the tests, the type check and the production build.

## How it is built

React 18, MobX, PixiJS 7 and pixi-spine.

- `src/files`: reads dropped files and pairs skeletons with atlases
- `src/checks`: the rules, as functions over plain data
- `src/scene`: the scene as data, and its file format. It does not know about Pixi
- `src/view`: makes Pixi match the scene on every frame, so panels and scene files take the same path
- `src/ui`: the page

The files, checks and scene are covered by unit tests. The Pixi view and the page are checked by hand.

## Limits

- JSON exports from Spine 3.7 to 4.1. Binary `.skel` files are not supported. Checked with 4.1 exports.
- It does not edit or export skeletons.
- Texture memory is an estimate from size and format, without mipmaps.

## License

The code is under the [MIT license](LICENSE). It uses the Spine Runtimes, which have [their own license](THIRD_PARTY_NOTICES.md): **each user of this tool needs a Spine Editor license.** Spine is a trademark of Esoteric Software LLC. This project is not affiliated with it.
