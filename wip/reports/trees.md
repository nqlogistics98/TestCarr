# Trees (cherry blossom and sway)

Files: src/vegetation.js, tools/impostor-page.js, tools/impostors.mjs, assets/foliage/cards.webp, atlas.json.
cards.webp/atlas.json and vegetation.js must be committed together (new cell names cherry_a/b/c/t/u).
No wiring needed: same Forest / plant() API, `wind.uWind` as before. No new third-party assets.

## Done
- New cherry blossom cards (twig strings with 5-petal umbels, buds, dark wood) replace blossom_a/b.
- New Somei Yoshino builder, 6 different trees: short dark ridged trunk, heavy limbs, wide flat
  umbrella, twigs; same skeleton at both mesh levels; billboards mirrored half the time.
- plant(): for 'sakura' only, size, lean and position along the row vary.
- Shader: light through petals, no purple in shade or at night, edge-on cards fade out.
- Wind for all plants: travelling gusts, position-based limb swing (leaves stay on branches),
  per-cluster flutter, billboards nod; visible also in calm air.
- Petals fall from the nearest 20 cherries in any weather (in addition to the effects.js ones).

## Cost
Cherry: about 12k triangles near (was leaves-heavy cards), 1.9k middle, 2 far. Petals: 1400 x 10 tris.
Not measured on a real GPU (software WebGL only); more alpha overdraw than before near the trees.

## Left
- Far billboards have one view angle and no shadows.
- City at night: blossom is pearl grey; real yozakura there is often warm-lit from below (lamps: lighting modules).
- world.js avenue() still uses an even 9 m / 14 m step; plant() jitter hides most of it.
