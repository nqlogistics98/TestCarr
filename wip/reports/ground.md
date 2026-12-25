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

## Second pass (critic + fixes)
- `ground-cover.js`: new middle-distance layer `ground-scrub` (bush, heather and tussock cards, 9..230 m, one
  THREE.LOD per chunk), shrubs clinging to rock faces, a sward of very small tufts beside the road, no planting
  through buildings (`solids`), dimmer flowers and straw, tint saturation capped. `coverChunk` now also returns
  `far` (add to the chunk group, not to `detail`).
- `ground.js`: coarse second reading of each scan at distance, heather stands and tussock dots on green hills,
  beds and stains on rock faces, gravel pans and wind streaks on flat sand, clumped turf.
- `ground-terrain.js`: `stepped()` no longer takes a cliff with a flat top for a terrace (it had left such
  faces without relief or crags); relief starts nearer the road on steep faces.
- Atlas is 6x6 (bush domes from Poly Haven shrub_01..04 and wild_rooibos_bush, CC0).

## Measured (software GL, 960x540, day, clear; first pass -> second pass)
- land triangles / draws in a frame: Scotland 151k/28 -> 208k/35, Jaipur 149k/28 -> 176k/35, Iceland
  148k/27 -> 202k/34, Wadi Rum 111k/26 -> 140k/34, Amalfi 116k/25 -> 134k/32
- atlas 1536x1024 -> 1536x1536: about +4 MB of texture memory
- cover build per chunk (node, loaded 4-core machine, warm): about 22 ms (near cover 11, sward 7, scrub 5);
  the first chunks much more. This is the main cost added: spread it over frames if a hitch shows.
- frames per second not measured (software GL); shimmer in motion not checked (stills only)

## Third-party assets (all CC0)
- polyhaven.com textures: forrest_ground_03, forest_leaves_02, brown_mud_dry, rocks_ground_02, coast_sand_02,
  rock_face_03, snow_02, concrete_pavement
- ambientcg.com textures: Grass004, Ground003, Rock023
- polyhaven.com models (baked to cards / simplified): grass_medium_01, grass_medium_02, weed_plant_02, dandelion_01,
  nettle_plant, periwinkle_plant, celandine_01, flower_heliophila, flower_empodium, flower_ursinia,
  namaqualand_stones_01, shrub_01, shrub_02, shrub_03, shrub_04, wild_rooibos_bush

## Still looks fake
- Ground: hillsides are textured now but still softer than a photograph; flat meadows, lake verges and snow
  read as smooth sheets; desert floors are very flat; big rock faces are one rock scan with shallow relief.
- Bushes are crossed cards: flat when close, no shadows of their own.
- Not the ground (other owners): green faceted crags (Amalfi, europe-south.js), terraces as flat colour quads
  (Sa Pa, vietnam.js), low-poly boulders/karst (Sa Pa, Guilin), bright tufts and rice clumps (place plants),
  backdrop mountains and mesas (backdrop.js: smooth, painted look), some flat-triangle trees.
- Occasional glowing balls in daylight from `places-surface` materials (kit.js).

## Possible cleanup
- `assets.js` still loads `meadow_diff.jpg` and `ground_nor.jpg`, which nothing uses now.
