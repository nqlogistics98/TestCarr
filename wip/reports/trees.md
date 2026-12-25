# Trees and bushes

Owned: src/vegetation.js, tools/impostor*.mjs + impostor-page.js, assets/foliage/, src/places/kit.js,
vietnam.js, asia.js. No edits to engine.js, world.js or other packs; no wiring needed.

## Done (2nd round: photographic foliage instead of flat triangles)
- Atlas 4096x2048 (atlas.json has width/height). Right half: autumn maple (red, gold), plane, ginkgo,
  flamboyant, osmanthus, bamboo, acacia, lemon, frangipani, bougainvillea, birch, pipal, willow,
  banana leaf, rice, tussock. Leaf scans: ambientCG LeafSet004/010/013/022/024/027/028 (CC0),
  downloaded by tools/impostors.mjs into .cache/veg/acg/.
- About 40 more kinds in vegetation.js (LATER), grown only when a place first plants them; the
  billboard sheet grows with them (pictures 192x288, at most 10x12; baked through a small MSAA target).
- asia.js and vietnam.js use them for every tree, bush, grass, rice and reed.
- Packs that are not ours are adopted by part name (ADOPT in vegetation.js): southasia, europe-south,
  europe-north willow, Hội An (example.js).
- Shrubs grow on any rock geometry with a 'veg' attribute; asia karsts and banyans carry real trees.

## For pack authors
- Kinds palm broad olive airy bush fir pine cypress sakura already draw from the forest.
- Any other tree: parts.x = { geometry: standIn({ species: 'birch', h: 9 }), material: kit.material }
  (import { standIn } from '../vegetation.js'), then put()/plant it as usual. h = metres at scale 1.
  Grass/crops: standIn({ clump: 'tussock' | 'rice' | 'grass_a' | 'daisy', h, w, tint }).
- Species: see LATER in vegetation.js (maple ginkgo camphor plane flame raintree tamarind sao pipal
  banyan acacia lemon osman birch poplar blossom jacaranda willow bamboo banana traveller areca
  datepalm treefern nypa frangipani mangrove casuarina redpine dalatpine persimmon azalea
  autumnbush prickly agave; 'autumn' picks maple/ginkgo/camphor from the planting colour).

## Cherry (1st round, unchanged)
- Somei Yoshino builder with blossom cards, bark shader, petal fall.

## Measured (software WebGL 960x540, s=900, same tree with/without these files; triangles M / draw calls)
great wall 1.62/423 -> 1.11/439, seoul 1.54/397 -> 1.57/471, guilin 1.16/324 -> 1.23/356,
halong 0.95/537 -> 1.12/515, jaipur 2.61/368 -> 2.11/377, hoian 1.92/441 -> 1.53/394,
amalfi 1.43/551 -> 1.13/391, dalat 1.57/293 -> 1.51/352. Sorting the plants costs up to 1.6 ms a frame.
Growing a kind takes 5-25 ms once. GPU memory: card atlas +22 MB, billboard sheets much smaller
(no MSAA on them any more; estimated, not measured).

## Left
- Billboards: one view angle, no shadows. Dithered swap between detail levels as before.
- Still flat (not ours or not trees): tulip/sunflower/lavender/vine fields, Europe cliffs and green
  mounds (rock shapes; they only got shrubs), europe-north one-off flower shrubs.
- Frame rate not measured on a real GPU.
