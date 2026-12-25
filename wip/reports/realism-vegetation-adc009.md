# realism adc009

## summary

Replaced the stiff tree cut-outs, old palms and blossom/cypress shapes with real 3D vegetation, all swaying in wind (shadows included).

What changed:
- Trees: procedural trunks and branches carrying leaf-cluster cards made from Poly Haven scanned or photographed leaves. There are 22 variants across 9 kinds: fir, pine, broadleaf, olive, airy, cherry (real 5-petal blossom clusters), cypress, palm (arching fronds, dead-frond skirt, coconuts, curved ringed trunk) and bush.
- Ground: grass clumps with seed heads now carpet verges and hillsides. Added wild flowers (lupine, poppy, daisy, yellow), and the scanned grass and ferns now sway.
- Detail levels: full tree up to about 46 m, light tree up to about 120 m, then a lit camera-facing image baked at runtime. Boulders also got a low-detail version.
- Placement: all 12 region/scenery combinations were re-planted. Structures integration and weatherize() are kept, and snow now settles in clumps through the whole crown.

Verification:
- Build succeeds; the game HTML is about 10.9 MB (other helpers' sky changes shrank it from about 14.5 MB).
- I viewed screenshots across all four regions, including snow, rain, night and dawn. Not every one was re-shot after the last edits.
- Triangles per frame including shadows stayed under 3 million in the sampled views. The heaviest were Iceland mountains at about 2.8M and US mountains at about 2.65M; draw calls were about 170 to 650.
- Wind motion was confirmed with two frames about 1 s apart and a still camera, in my species viewer, not in the game. Grass and flowers were not motion-tested separately.

## files

[
 "/home/user/TestCarr/src/vegetation.js",
 "/home/user/TestCarr/src/world.js",
 "/home/user/TestCarr/src/assets.js",
 "/home/user/TestCarr/tools/impostors.mjs",
 "/home/user/TestCarr/tools/impostor-page.js",
 "/home/user/TestCarr/assets/foliage/atlas.json",
 "/home/user/TestCarr/assets/foliage/cards.webp",
 "/home/user/TestCarr/assets/foliage/bark_broad_diff.jpg",
 "/home/user/TestCarr/assets/foliage/bark_broad_nor.jpg",
 "/home/user/TestCarr/assets/foliage/bark_pine_diff.jpg",
 "/home/user/TestCarr/assets/foliage/bark_pine_nor.jpg",
 "/home/user/TestCarr/assets/foliage/bark_sakura_diff.jpg",
 "/home/user/TestCarr/assets/foliage/bark_sakura_nor.jpg",
 "/home/user/TestCarr/assets/foliage/boulder_low.glb",
 "/home/user/TestCarr/assets/trees/ (deleted)"
]

## integration

One change is needed in main.js (not mine, not wired when I last checked):

    import { wind } from './vegetation.js';
    // every frame, after weather.update(...)
    wind.uWind.value = weather.state.wind;

- Without this, the plants use a steady default breeze of 0.35.
- Do not set wind.uWindTime; it advances by itself.
- World(scene, assets) has the same API. World now hooks scene.onBeforeRender to update tree detail levels and bake the far images. Any other code using that hook must chain the existing function, not overwrite it.
- world.details = false also shortens the tree detail distances.
- assets.trees and assets.treeAspects no longer exist. New: assets.foliage ({ cards, barks }) and assets.models.boulderLow.
- vegetation.js exports: wind, plantMaterial, depthMaterial, swayByHeight, atlasTexture, clumpGeometry, Forest. Only wind is needed outside world.js.
- To regenerate the foliage assets: NODE_USE_ENV_PROXY=1 node tools/impostors.mjs
- Nothing was committed.

## open_issues

- Frame rate is not measured on a real GPU; I only had software rendering. The new grass adds some overdraw that should be checked there.
- Wind strength does not follow the weather until main.js is wired as above.
- A speckled dissolve can be seen briefly where trees change detail level (about 46 m and 120 m).
- Very close up, leaf cards can look flat, and some broadleaf and cherry trunks look too smooth and curvy. Cherry blossom can look bright and flat in strong dawn light.
- Far tree images cast and receive no shadows, and each variant has only one viewing angle.
- Grass clumps and flowers are drawn only near the car, so they appear a few chunks ahead. Iceland lupine drifts look small and flat in colour at a distance.
- Cacti and other props built in structures.js are not mine and do not sway. The saguaros there still look smooth and toy-like.