# Houses and buildings (src/facades*.js)

## Hook (already in src/places/kit.js; nothing else to wire)
```js
import { upgradeKit } from '../facades.js';
// in makeKit, instead of `const material = surfaceMaterial(surfaceLibrary(assets.tex));`
const library = surfaceLibrary(assets.tex), material = surfaceMaterial(library);
upgradeKit(Builder, material, NAMES, LAYERS, library);
```
`build.js` already loads `.jpg`/`.webp`. The module wraps `Builder.quad/box/opening/part/facade` and the kit
material's shader, so a rename of those in kit.js needs the same rename in `facades-geometry.js`.

## What it does (all destination packs)
- 14 CC0 Poly Haven scans (`assets/facade/`, tools/fetch-facades.mjs, process-facades.mjs), pack colours still tint.
- Weathering that differs per building (some freshly painted, some old), baked corner shade, street bounce light
  on walls so shaded fronts do not go black.
- Rooms, curtains, blinds behind glass; sky reflection; lit windows, lattice and louvre slits at night.
- Shutters, timber doors (upper lattice, lower boards), ribbed roller doors, arch windows set in the wall material.
- Window frames and hoods, AC units, striped awnings and washing that stir.
- Shop shelf blocks become jars, tins, cartons, sacks, produce trays, hanging packets.

## Fixed in the second (critic) pass
- Saigon colonial blocks had NO visible windows or doors: the pack's solid wall box hid every recess. The box face
  is now pushed back behind the pane (`unbury`), generic for any pack that does this.
- Slot to see through at both ends of tube-house ground floors (return walls added).
- Black window panes (corner occlusion was spread over the whole pane); walls over-grimed into grey concrete.
- Pictogram-like silhouettes in windows and shops removed; coloured slat "clothes"; waffle-like lattice.
- White sparkle at the foot of windows under lamps; lattice windows invisible at night.
- Load cost: baked shade rewritten (about 3x faster), fewer added triangles.

## Measured (snapshot without / with the module, SwiftShader on a loaded 4-core machine, one run each)
| place | kit build ms | triangles of all part variants | building triangles in the loaded scene |
|---|---|---|---|
| vn-saigon | 261 -> 417 | 106k -> 124k | 685k -> 790k |
| cn-shanghai | 113 -> 295 | 57k -> 101k | 334k -> 477k |
| vn-sapa | 130 -> 199 | 45k -> 52k | 255k -> 391k |
| th-bangkok | 163 -> 254 | 80k -> 98k | 385k -> 879k |
| kr-seoul | 188 -> 450 | 99k -> 125k | 776k -> 887k |
| sg-marina | 274 -> 364 | 141k -> 146k | not measured |
| vn-hoian | 94 -> 123 | 36k -> 39k | not measured |
- No new meshes, materials or draw calls for buildings (mesh counts identical).
- th-bangkok is the outlier (2.3x): every open shop gets stocked shelves and is instanced about 40 times. To save,
  remove entries from GOODS in facades-geometry.js (blocks come back) or draw goods for near chunks only.
- Largest single part stall under 100 ms (once, at destination load). HTML +1.95 MB.
- No real-GPU frame-rate measurement.
- A console error `THREE.Object3D.add: object not an instance of THREE.Object3D` shows in the current tree
  (seen at sg-marina) also with `upgradeKit` switched off: it is not from this module.

## Still looks fake
- Set by the packs: identical rows and roof lines, one repeated sign per house variant (Bangkok gold shops,
  Da Nang), blank party walls on tube houses, flat open ground behind the single row of houses.
- Open shop interiors are interior mapping: chairs, tables and stock are flat shapes seen close up.
- Shaded Shanghai lanes are still very dark, and black at night (no lane lamps; lighting and pack).
- Faceted lanterns (Hoi An), triangle-leaf trees: not buildings.
- src/structures.js (the four built-in regions) is not touched: it has its own atlas, rooms, shade and grime and
  looked reasonable in the city scenes checked (USA downtown, Paris, Tokyo, Reykjavik). No hook offered.
- Not checked close up: Krabi, Bali, Guilin, Hai Van houses; vn-halong shophouses; dawn; weather other than rain.
