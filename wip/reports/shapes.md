# Shapes of houses and buildings

## NEEDED: patch in src/places/engine.js (still not applied: without it no destination gets any of this)
```diff
 import { coverChunk } from '../ground-cover.js';
+import { dressStreet } from '../facades.js';
@@ makeChunk(k)
     this.made.populate?.(f);
+    dressStreet(f);
     this.plant(f);
```
`upgradeKit` in kit.js already records storeys. `src/structures.js` (four original regions) is live without it.

## What it does
Destinations (src/facades-street.js, -variants.js, -pieces.js; no pack edited):
- A second build of each house part (mirrored; VN tube houses, Bangkok, Istanbul, Pokhara also a storey
  more or less), own height, setback and wall colour per house; roofs by place; side walls, pipes, wires.
- Styles are chosen by part name in `STYLES` (facades-street.js). A new pack part needs one line there.

Added by the critic pass:
- **Rows are closed.** The packs left slots of sky or whole bare plots (Saigon: a 4 m house every 10 m).
  Gaps under about 3 m are built into the two neighbours (front stretched up to 1.3x); a bigger plot
  (up to 16 m) gets a house of the chunk, of a different design. Also across chunk borders. Event areas,
  bridges, water and alleys (5%) stay open.
- The same design twice running is swapped for another of the same width.
- **Depth:** the back row now touches as the fronts do, and behind it a loose town of small houses goes
  25-110 m back (style `town`), so a city no longer ends at its own back doors. Flat roofs have stair rooms,
  tin sheds and tanks; walls are dusty.
- Hoi An: each house its own mix of the yellow (ochre, faded, near white, mossy). Shutters differ in
  colour along painted streets (Bangkok, Saigon).
- Styles added for Havana, Sydney, Bo-Kaap, Cairo, Marrakech, Brooklyn, Guanajuato, Rio and Cusco.
- London back roofs no longer black.

Four original regions (src/structures.js): alternative heights, lean-tos, Tokyo blotches fixed; Reykjavik
houses now stand at different depths and angles with slightly different heights, and two more rows of
houses lie behind.

## Cost (SwiftShader, one frame, shadow passes included; first version of this module -> now)
| scene | draw calls | triangles |
|---|---|---|
| vn-saigon s=3900 | 399 -> 417 | 1.52M -> 2.27M |
| gb-london s=330 | 311 -> 324 | 0.85M -> 1.01M |
- Saigon's increase is mostly the filled plots themselves (pack houses 0.58M -> 1.17M); houses behind
  0.14M -> 0.31M. To save there: fill only every other plot, or give `sg_house` lighter geometry.
- Per chunk: 3 extra meshes (roof things; houses behind, no shadows; small things, hidden far off).
  No new materials or textures.
- Dressing a chunk in the browser: 4-17 ms typical, worst 80-120 ms (first chunk, builds the pieces).
- No real-GPU frame-rate measurement.

## Verified
- Headless dressStreet over every destination (51): no failures (on the current tree only vn-haivan fails,
  in `tourers()` of a vietnam.js that was being edited at that moment; not this module).
- Screenshots, close/mid/high: Saigon (day, night, rain), Hoi An, London, Havana, Sydney, Cape Town,
  Cairo, Brooklyn, Bangkok, Istanbul, Dubai, Jaipur, Prague, Pokhara, Paris, Tokyo, Med coast, Shonan,
  Reykjavik. Other destinations are headless only.

## Still looks fake
- Flat bare brown ground beyond the town to the horizon, and plain white towers of the far skyline
  (ground and backdrop, not buildings).
- Hoi An fronts are one design in different yellows: the pack needs more variants.
- Houses behind are simple boxes; rear walls of front houses are blank (seen only from high or behind).
- Istanbul's Bosphorus stretch: lone tall narrow houses on grass. Market events leave open squares in rows.
- Reykjavik still evenly spaced; Paris uniform (true of the place). Shop interiors flat up close.
- Rural houses (Bali, Kerala, H'Mong, Hanok) and set pieces are not dressed.

## For the lead (not my files)
- world.js: `group.add(...paved.meshes)` / `group.add(...cover.meshes, ...cover.far)` log
  `THREE.Object3D.add: object not an instance` when the arrays are empty (seen Paris, Tokyo, Reykjavik).
  Guard with a length check.
