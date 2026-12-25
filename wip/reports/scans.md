# Roadside scans (src/scans.js, src/scans-places.js)

## Checked (before / after, wx=spring time=3 cam=1 unless said)
vn-dalat 300/1500/2400/3600, cn-greatwall 1200 (also snow), usa&scene=2 600, japan&scene=2 900 (also night),
gb-highlands 900, vn-sapa 1235/1500, au-uluru 900/3000, ch-lauterbrunnen 700/900, iceland&scene=2 900,
usa/europe&scene=0 700 (europe also rain). No console errors in the final four views.

## Fixed
- US canyon: rock floating in front of the cliff. All pack stones are now scans drawn per stone (culled, two
  detail levels) and bedded into the ground they rest on.
- Great Wall persimmons: 17 cm faceted "balls" -> 8 cm round fruit in small clusters by the twigs; real bark.
- Sa Pa tree fern looked like a coconut palm -> own shape (dark trunk, flat crown of fine fronds, dead skirt).
- US canyon planting used the Wadi Rum mix -> "canyon" biome (sagebrush-like shrub, bunch grass, red stones).
- River and lake edges: stones and pebbles scattered along the waterline (not paddies or mown towns).
- Frame cost (main-pass triangles, before -> after): japan 3.8M->1.46M, sapa 2.3->1.5, wall 2.3->1.04,
  dalat 2.2->1.22, lauterbrunnen 2.1->1.52, usa canyon 2.1->1.18, highlands 1.8->1.44.
  How: shorter full-detail ranges for scans; scans left out of the car's reflection cube; trees LOD0 to 32 m,
  billboards from 92 m, near shadows drawn with the light tree, out-of-view trees drawn in the shadow pass
  only; light twin for the coast barrier; fewer old model ferns.
- Chunk build: planting is time-sliced; longest single step about 10 ms, pool refill up to 28 ms on first
  fill (software browser), about 1 ms typically.

## Still weak
- Frames that refresh a reflection cube cost 0.25-0.55M more (car.js / perf.js, not these files).
- Far mountains (backdrop.js) cost about 170k in Japan.
- river/shore: far bank is still a plain sand strip (terrain splat in places/engine.js).
- Da Lat greenhouses are very uniform and white (places pack).
- Coast shoulder is a flat brown gravel strip with a small unidentified brown object (road-surface.js area).
- The rooibos scan stands in for sagebrush, rosemary and saltbush (no scans of those fetched).
- Highlands boulders in the open field still read as dropped, round blocks.
- Real-GPU frame time and hitching not measured (software WebGL only).

## Sources and licence
All scans: Poly Haven, CC0 1.0 (https://polyhaven.com/license), page https://polyhaven.com/a/<id>.
Downloaded by tools/fetch-scans.mjs, packed by tools/process-scans.mjs into assets/scans/.
Plants: grass_medium_01, grass_medium_02, weed_plant_02, nettle_plant, dandelion_01, celandine_01,
periwinkle_plant, shrub_sorrel_01, flower_gazania, flower_ursinia, flower_empodium, flower_heliophila,
fern_02, calathea_orbifolia_01, anthurium_botany_01, shrub_02, shrub_03, shrub_04, wild_rooibos_bush,
othonna_cerarioides, cheiridopsis_succulent, crystalline_iceplant, searsia_lucida.
Rocks: boulder_01, rock_07, rock_09, rock_face_01, rock_face_02, rock_moss_set_01, rock_moss_set_02,
stone_01, namaqualand_boulder_02, namaqualand_boulder_04, namaqualand_rocks_01, namaqualand_stones_01,
namaqualand_cliff_01.
Dead wood: tree_stump_01, tree_stump_02, dead_tree_trunk, dead_tree_trunk_02, dry_branches_medium_01,
single_root, dead_quiver_branch_01.
