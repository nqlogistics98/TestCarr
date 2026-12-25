# Trees and bushes

Owned: src/vegetation.js, tools/impostor*.mjs + impostor-page.js, assets/foliage/, src/places/kit.js,
vietnam.js, asia.js. Hooks into other files: none (engine.js and world.js are not touched).

## Done (2nd round: no more flat-triangle trees)
- Atlas is now 4096x2048 (atlas.json has width/height). Right half: autumn maple (red, gold), plane,
  ginkgo, flamboyant, osmanthus, bamboo, acacia, lemon, frangipani, bougainvillea, birch, pipal,
  willow, banana leaf, rice, tussock. Leaf scans: ambientCG LeafSet004/010/013/022/024/027/028 (CC0).
- vegetation.js grows about 30 more kinds, only when a place first plants them (billboard sheet grows).
- Packs ask for them with a "stand-in" part: standIn({species, h, w, tint}) or {clump, h, w} for grass;
  sprouts on a geometry (userData.sprouts) grow trees on karst peaks, far banks, cliffs.
- asia.js and vietnam.js use these for every tree, bush, grass, rice and reed.
- Packs that are not ours are adopted by part name (ADOPT in vegetation.js): jp_khejri, jp_scrub,
  kl_banana, np_banana, ag_bouga, eut_willow, am_lemon, am_ginestra. Add new names there.

## Cherry (1st round, kept unchanged)
- Somei Yoshino builder with blossom cards, bark shader, petal fall; near 9-11k triangles.

## Left
- See the report of the last run; billboards have one view angle and no shadows.
