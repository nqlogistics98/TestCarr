# Land (ground material, terrain shape, ground cover)

State: implemented and wired; being verified in screenshots.

## Files
- `src/ground.js` (surfaces + material), `src/ground-terrain.js` (grid, relief, normals), `src/ground-cover.js` (grass, flowers, stones, boulders)
- hooks in `src/world.js` and `src/places/engine.js` (place data is read as before: [layer, tint])
- `assets/ground/` (generated), `tools/fetch-ground.mjs` + `fetch-ground.list.mjs`, `tools/process-ground.mjs`, `tools/bake-ground-cover.mjs`

## Third-party assets (all CC0)
- polyhaven.com textures: forrest_ground_03, forest_leaves_02, brown_mud_dry, rocks_ground_02, coast_sand_02, rock_face_03, snow_02, concrete_pavement
- ambientcg.com textures: Grass004, Ground003, Rock023
- polyhaven.com models (baked to cards / simplified): grass_medium_01, grass_medium_02, weed_plant_02, dandelion_01, nettle_plant, periwinkle_plant, celandine_01, flower_heliophila, flower_empodium, flower_ursinia, namaqualand_stones_01
