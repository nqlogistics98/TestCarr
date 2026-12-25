# Land: ground material, terrain shape, ground cover

State: working and wired into both the four built-in regions and every destination; verified in screenshots.

## What it is
- `src/ground.js`: 12 scanned surfaces in two texture arrays (768 px colour, 512 px normal + height) and the material:
  height blending, no-repeat sampling, triplanar rock on steep ground, ragged gravel shoulder, slope furrows,
  outcrops and ribs, scrub on dry hills, large-scale colour variation. Weather and night patches chain on as before.
  Places keep saying [layer, tint]; the tint picks the scan and then tints it.
- `src/ground-terrain.js`: one grid for both engines (32 rows per chunk, ~40 columns a side), relief on slopes
  (spurs, gullies, ledges), seamless normals, `surfaceY` on the drawn triangles, rows prepared ahead of time.
  Relief is off under paving, on dunes and beaches, near water, beside the road and on stepped terraces.
  A segment can override with `ground.relief` (0..1), `ground.forest` (0..1).
- `src/ground-cover.js`: grass, straw, weeds, flower drifts (cards cut from plant scans), stones, fallen boulders.
- Quality tiers: fine texture sampling distance and cover density follow `quality` from perf.js.
- Tools: `tools/fetch-ground.mjs` (+ `fetch-ground.list.mjs`), `tools/process-ground.mjs`, `tools/bake-ground-cover.mjs`.

## Measured (software GL, 960x540, day, clear)
- texture memory: +35..38 MB everywhere (Scotland 352 -> 389, Jaipur 360 -> 397)
- the land's own share of a frame: Scotland about 175k triangles / 33 draws, Alps about 330k / 55
  (old ground about 20k triangles). Frame totals swing more than that with traffic and people.
- chunk build once warm: terrain under 1 ms (rows prepared), cover about 6 ms; first chunks 20..45 ms
- no console errors; switching Ha Long -> canyon -> Toscana -> black sand works

## Third-party assets (all CC0)
- polyhaven.com textures: forrest_ground_03, forest_leaves_02, brown_mud_dry, rocks_ground_02, coast_sand_02,
  rock_face_03, snow_02, concrete_pavement
- ambientcg.com textures: Grass004, Ground003, Rock023
- polyhaven.com models (baked to cards / simplified): grass_medium_01, grass_medium_02, weed_plant_02, dandelion_01,
  nettle_plant, periwinkle_plant, celandine_01, flower_heliophila, flower_empodium, flower_ursinia,
  namaqualand_stones_01

## Still looks fake
- Ground: long hillsides at 100..300 m are still softer than a photograph; no plants of our own beyond ~70 m.
- Not the ground (other owners): flat-triangle trees and bushes and spiky toy tufts (Great Wall, Guilin, Seoul:
  place packs / vegetation); green faceted crags (Amalfi, `crag()` in europe-south.js); karst blobs (Guilin,
  asia.js); Sa Pa terraces drawn as flat colour quads (vietnam.js); backdrop mountains (backdrop.js).
- Occasional glowing balls in daylight: HDR spikes from thin far triangles of `places-surface` materials under
  multisampling (kit.js): `centroid` varyings, or clamping before bloom, would cure them.

## Possible cleanup
- `assets.js` still loads `meadow_diff.jpg` and `ground_nor.jpg`, which nothing uses now.
