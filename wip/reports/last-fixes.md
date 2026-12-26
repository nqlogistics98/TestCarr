# Last fixes (faults reported as outside other helpers' files)

Build checked: `OUT=... node build.js`; the shots taken of the touched places showed no console errors.

## Done
1. Japan seaside picnic table moved clear of the walkers and the rail (d -11.5, scale 0.7). props.js.
2. Bangkok shophouses (bkShop): deep open bays (partition walls, one cabinet, counter, sacks or crates, hanging
   goods, folding steel gate) replace the wall of shelves. asia.js `shopfront({ deep: true })`, `deepBay`.
3. Guilin: the Li River far bank now has uneven groves and bamboo brakes, not one row. asia.js.
4. Europe coast "brown objects": waterline stones are skipped within 4 m of the road edge. scans.js.
5. Kerb stools kept at least half + 1.0 from the centre. people-places.js.
7/13. B and X no longer type their letter into the chooser. main.js.
8/16. New York is under 'Mỹ'. americas.js.
9. build.js writes the MIT notices (three.js, meshoptimizer, Rocketbox), CC BY, NASA and CC0 lines at the head
   of the bundle.
10. CREDITS.md records the source of assets/road/*.jpg and assets/journey/earth.jpg.
14. The "where next" list sits above a two- or three-row toolbar (journey.js sets `--jn-ui`).
15/22. The route card steps back while the arrival title is up (windows up to 1200 px wide or 760 px high).
17. New York gantry reads Midtown / Uptown (`us_g_nyc`).
18. No palms on New York pavements. world.js.
19. Swiss Alps: German chalet fronts, Swiss direction and village boards. signs-content.js, signs.js,
    tools/signs-page.js (`swiss` name board); europe and usa atlases re-baked (`node tools/make-signs.mjs`).
20. Road seams now open and close along the road; sealed cracks are shorter and scattered. roadsurface.js,
    textures.js.
21. Tunnel lamps hang just under the lining. wonders-road.js.

## Skipped
- 6 (white burn on the hero car at europe s 400): not reproduced, the paint looks right in the current build.
- 11 (playwright missing from devDependencies): minor, asset rebuild only; it is installed globally here.
- 12 (tools/perf.mjs does not wrap multi-draw): developer tool only, not visible to a player.
- 23 (fog cap hides very far set pieces on low tiers): not confirmed beyond the two already handled. Backdrop
  landmarks do not use scene fog; the nearest candidate is the Shanghai skyline (about 500-1000 m).

## Still weak
- Bangkok shop rooms are dim at the shaded time of day.
- Re-baking the signs changes a few pixels in the rd_ch, rd_fr, rd_nl and rd_no atlases with no content change;
  those four were restored to the committed files.
- Bus shelter posters in the European scenes are French, the Swiss scene included.
