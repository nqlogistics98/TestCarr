# world a6158c

## summary

The destination plug-in is ready for pack authors. SPEC.md, the engine, kit, terrain helpers, validator and index generator are in /home/user/TestCarr/src/places/. Nothing was committed, and the current game build does not import these files yet.

Pack authors should copy /tmp/claude-0/s/589719084790/scratchpad/placehost/game, add src/places/<pack>.js, then run `node src/places/check.mjs`, `node build.js` and load `?place=<id>`. SPEC.md describes the whole work loop, including the Wonders API that src/wonders.js must implement.

One finished example is included, Hội An (vn-hoian): a 5.6 km route of about 7 minutes with 6 scenery segments and 31 named set pieces, none more than 220 m apart. It passes check.mjs and the last renders showed no errors. The end-of-route handover ran without errors, but only from Hội An back into itself because it is the only place.

## files

[
 "/home/user/TestCarr/src/places/SPEC.md",
 "/home/user/TestCarr/src/places/index.js",
 "/home/user/TestCarr/src/places/engine.js",
 "/home/user/TestCarr/src/places/kit.js",
 "/home/user/TestCarr/src/places/terrain.js",
 "/home/user/TestCarr/src/places/example.js",
 "/home/user/TestCarr/src/places/gen-index.mjs",
 "/home/user/TestCarr/src/places/check.mjs",
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/game",
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/game/src/places/host.js",
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/game/src/wonders.js",
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/hooks.py"
]

## items

[
 "vn-hoian"
]

## integration

The host is a snapshot of b22f9f5 with the hooks already applied; diff it against that commit. Other helpers have since changed several of the same files, so port the hooks by hand rather than copying host files over.

1. build.js: add `import './src/places/gen-index.mjs';` (or run it once after the packs land).
2. src/wonders.js does not exist in the repo yet, and engine.js imports `WONDERS` from it. It must export `WONDERS` and `registerWonder`. The host's wonders.js is a stub with birds only; do not copy it.
3. road.js: add `route`/`setRoute`, and delegate roadX, roadY, groundY and biomeAt. regions.js: add `place.custom`.
4. world.js: delegate reset, chunk building and setNight to the route; add `library()` and the LOD/detail swap in update.
5. engine.js: map species names (palm, broad, olive, airy, bush, fir, pine, cypress, sakura, grass, fern, flowers) onto vegetation.js.
6. backdrop.js: new exports, `setPlace`, `always` layers, `BELONGS[region]?.test`. sky.js or the new water: uTint, uTintMix, uAmp, plane height `route.level`, hidden when there is no water. weather.js: per-place `odds` override; its road tyre tracks assume 4 lanes.
7. main.js (move host.js logic here): speed = min(vehicle top speed, route.limitAt(s)), lane = route.playerLane, keep the side camera inside narrow streets, apply the place's air tint, HUD route.label(s), menu by continent, pickTime, preload 900 m before the end, fade and swap.
8. Replace the host's stand-in traffic with traffic.js, fed by def.traffic (mix, local parts, lanes, oneWay, keep). Feed def.people to the people library and the lit/glow materials to the lighting emitters.
9. Keep region-specific effects and ambience off for places unless a place asks for them.

## open_issues

- Budgets: triangles reach about 1.6-1.8M in the coconut and paddy stretches, over the 1.5M target. Draw calls peak near 560 of 600. On the software renderer the worst chunk build was 46 ms and the worst set piece 18 ms, so integration should watch for hitches.
- Visuals: the water coconut palms still read as a fairly even dark band in the middle distance. Their reference photos never arrived, and neither did the Covered Bridge sheet, so those two were not compared with reality.
- Old town compared with the one Hội An reference sheet: lanterns, yellow walls and lit shopfronts match. The real street is much denser with lanterns and people, and warmer from spill light.
- Not in the host: people and bicycle riders. Lanterns and shopfronts glow but do not light their surroundings. The water buffalo event shows nothing until wonders.js provides `animals`.
- Untested: switching between two different places, and the place menu.
- check.mjs only loosely checks that a plant kind matches one of the pack's own parts.
- SPEC.md gained a last section, "Look at real photographs first", that I did not write (it is labelled as added by the project lead). I left it in both copies. It relies on tools/fetch-refs.mjs and its download server.

## screenshots

[
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/shots/c_old_n.png",
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/shots/d_chua.png",
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/shots/d_paddy.png",
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/shots/d_coco.png",
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/shots/e_river.png",
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/shots/c_bridge.png",
 "/tmp/claude-0/s/589719084790/scratchpad/placehost/shots/f_end.png"
]