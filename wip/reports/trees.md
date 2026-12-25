# Trees (cherry blossom and sway)

Commit together: src/vegetation.js, tools/impostor-page.js, tools/impostors.mjs,
assets/foliage/cards.webp, assets/foliage/atlas.json (cell names cherry_a/b/c/t/u), this note.
Hooks: none. Forest / plant() / wind.uWind are unchanged. No new third-party assets.

## Done
- Blossom cards: twig strings with 5-petal umbels and buds; flowers deep in a cluster are shaded
  pinkish so a card is not a flat white sheet.
- Somei Yoshino builder, 6 trees: short dark trunk forking into kinked limbs, wide umbrella,
  each bough lit on top and shaded underneath. Outer boughs are kept high (limbed up) so that
  roadside trees arch over the road instead of hanging into the camera.
- Cherry bark shader (lenticels, lichen, contrast); billboards photographed with the same dark bark.
- plant(): for 'sakura' only, size, lean and position along the row vary.
- Light through petals, no purple or glow at night, edge-on cards fade out.
- Wind for all plants (gusts, limb swing, cluster flutter, billboards nod), also in calm air.
- Petals fall from the nearest 20 cherries.

## Cost (cherry)
Triangles near 9-11k (old 3.9-4.3k), middle 1.8-2.1k (old 0.45-0.56k), billboard 2.
Frame totals in the mountain scene rose by about 0.4-0.55M triangles (old 1.4-1.6M);
draw calls +30 to +70 (6 variants instead of 3). Not measured on a real GPU.
If too slow: lower NEAR/MID, or CAPACITY[0], for sakura.

## Left
- Within about 10 m blossom clusters still read as soft cards, not single petals.
- Billboards: one view angle, no shadows, a little flatter than the mesh.
- City at night: blossom is pale grey where no lamp reaches.
- Other species: motion checked, look unchanged. Black pine needles merge into leaf-like blobs
  at mid distance and its trunk is too orange for a Japanese black pine.
