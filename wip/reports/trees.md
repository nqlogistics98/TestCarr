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

## 3rd round: critic and fixer (fields, flower beds, creepers, weak trees)
- Field crops are rebuilt from new cards by part name (CROPS in vegetation.js; atlas now 4096x2560,
  +11 MB GPU): sunflowers, lavender rows and blocks, wheat, vines (posts kept), tulip beds and clumps
  (cups take the planting colour), heather, Amalfi's ivy and bougainvillea tumbles.
- Jacaranda has its own lilac card (the green leaves no longer turn neon); willows no longer show black
  bough arcs; Hoi An's water coconut rises in thickets from the water instead of floating V shapes;
  acacia fuller; karst and 'veg' rock carry more, lower scrub; flower and rice tufts of the South Asian
  packs use photo clumps; Tuscan rose bushes and Cappadocia vine shrubs are real shrubs.
- The cherry box in the leaf shader now follows the atlas height. Crops get a lighter snow dusting.

Measured, same tree with the previous vegetation files / these (software WebGL 960x540, s=900, one
frame, triangles M / draw calls; traffic and shadow timing make single figures noisy):
toscana 2.30/450 -> 1.70/386, tulips 1.11/355 -> 0.92/360, hoian 1.51/365 -> 1.24/294, amalfi
1.34/505 -> 1.09/411, greatwall 1.21/464 -> 0.84/356, jaipur 1.48/306 -> 1.45/298, guilin 0.80/281 ->
0.80/280, lisboa 0.97/408 -> 0.95/401, provence 1.16/279 -> 1.36/344 (a per-object count of the same
view shows the lavender and sunflower parts themselves going from 84 calls to 68 with fewer
triangles, so the rise is not from them). Not measured on a real GPU.
Snow, rain and night checked on the new fields.

## Wiring wanted (not my file)
- world.js, where `lists` become InstancedMeshes: add `mesh.name = name;`. Then the flat-triangle
  juniper and prickly pear of the built-in desert (structures.js, st_juniper0..2 / st_pear) are replaced
  by leaf-card plants (tested in a snapshot). Without it nothing changes there.

## Seen, not mine
- europe/scene=1 logs "THREE.Object3D.add: object not an instance of THREE.Object3D" every few frames
  (also in a build from before this round).
- The new mid-distance bushes in ground-cover.js read as grey-brown stones (Jaipur, Highlands).
- Dry tufts in the Highlands and on verges (ground-cover.js) are pale and evenly spaced.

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
- Still fake: green mounds and cliffs are low-poly rock under their shrubs; Guilin's karst towers show
  dark facets and pompom crowns; rows of trees on far banks (Pokhara, Kerala) are evenly spaced
  lollipops (pack planting); paddy rice is separate tufts; Jaipur's thorn trees stay thin; europe-north
  one-off window boxes and hanging flowers are still triangles.
- Americas and Africa/Oceania packs (new) not judged.
- Frame rate not measured on a real GPU.
