# Houses and buildings (src/facades*.js)

## Done
- `src/facades.js`, `facades-geometry.js`, `facades-shader.js`, `facades-textures.js`: upgrade for everything built with `places/kit.js`.
  - 14 scanned CC0 surfaces (colour, normal, roughness); pack colours still tint them.
  - Weathering: peeled render, mottling, rain streaks, dirty foot, moss on roofs and walls, per-building tint, baked corner occlusion.
  - Windows: frames/sills/hoods as geometry, rooms behind the glass, curtains and blinds, sky/street reflection, varied lit/unlit at night. Louvred shutters, lattice, doors, curtain walls.
  - Flat awning quads become striped scalloped awnings that stir; hanging quads become washing; AC boxes get fan grilles.
- `tools/fetch-facades.mjs`, `tools/process-facades.mjs`, `assets/facade/` (1.5 MB, licences in `assets/facade/LICENSE.txt`, all Poly Haven CC0).

## How to wire (kit.js, not applied in the repo)
`build.js` already loads `.jpg`/`.webp` as data URLs. No other file changes.

```diff
--- a/src/places/kit.js	2026-12-25 04:51:12.035117634 +0000
+++ b/src/places/kit.js	2026-12-25 04:51:12.048086217 +0000
@@ -4,6 +4,7 @@
 // instance colour.
 import * as THREE from 'three';
 import { hash, rng, noise } from './terrain.js';
+import { upgradeKit } from '../facades.js';
 
 /* ================================ surface layers ================================ */
 // name: [metres covered by one tile (0 = one image fitted to each quad), roughness, metalness]
@@ -695,7 +696,8 @@
 
 /* ================================ the kit ================================ */
 export function makeKit(assets) {
-  const material = surfaceMaterial(surfaceLibrary(assets.tex));
+  const library = surfaceLibrary(assets.tex), material = surfaceMaterial(library);
+  upgradeKit(Builder, material, NAMES, LAYERS, library);
   const signs = signAtlas();
   const own = [material, { dispose: signs.dispose }];
   let last = performance.now();
```

## Measured (working tree + patch, SwiftShader, vn-sapa s=200 / cn-shanghai s=2000)
- One HTML file: +1.95 MB.
- Kit part building: 133 -> 324 ms (Sa Pa), 125 -> 595 ms (Shanghai); one-off at destination load.
- Kit part triangles: 45k -> 58k and 58k -> 115k; frame triangles +18% / +5% (traffic varies).
- Click to ready: +1.6 s on the loaded software renderer. No GPU frame-rate measurement.

## Left / still looks fake
- Shaded facades with dark joinery (Shanghai lane houses) still read near black.
- Shop goods in Shanghai lanes are bright uniform blocks: real boxes built by `shopfront()` in `places/asia.js`, not reachable from the shader without pack-specific hacks. Sa Pa open fronts are pack geometry too.
- Pack-controlled: identical rows and roof lines, repeated shop signs, blank party walls, see-through gaps at some tube-house ground floors, leaf-triangle trees beside the houses.
- `src/structures.js` (original four regions) is NOT upgraded by this module: its owner's uncommitted rewrite already has its own atlas, rooms, AO and grime. Its Tokyo walls show large dark blotches that look like stains pasted on; worth softening there.
- Not checked close up: lattice, arched windows, doors by day, most places in other packs.
