# Asia pack (src/places/asia.js): visual audit

All eight places were shot (software WebGL 640x360); `node src/places/check.mjs src/places/asia.js`
is ok for all eight. No console errors in any shot, including sg-marina (the error seen earlier did
not come back).

## Fixed
An earlier helper (stopped by a usage limit) did the first round: vertex-painted karst with clinging
scrub, Guilin farmhouses and hamlets, Great Wall ranges with a distant wall, cableway/toboggan shapes,
lighter far building LODs, and many small items (see git diff).

This round:
- cn-greatwall: the Wall was invisible on the high ridges. Sharper crest with hollow flanks, forest
  cut back below it, wall 7.4 m. It now shows clearly around s=1200.
- cn-shanghai: the Bund at night was grey; it now has warm floodlight.
- kr-seoul: Banpo fountain jets looked like solid pink bars; now a close curtain of thin streams.
- th-krabi: Railay face repainted paler; floating bush leaves in front of it removed.
- th-bangkok: unsigned shophouses (old town, riverside) were flat tall blocks; now two or three
  storey cream terraces with terracotta roofs.
- id-bali: ceremonial umbrellas got gilt braid, ribs and a scalloped fringe.
- sg-marina: removed a name board standing on top of the road-sign pack's Boat Quay sign; glazed the
  blank flanks of the tower podiums.

## Still weak
- Great Wall around s=2000 and s=3400: hidden most of the time by the roadside slope and orchard trees.
- Krabi limestone still reads browner than the real pale cliffs (the rock photo in kit.js is warm
  brown); the far karst peaks look a little like cut-outs.
- Banpo fountain is partly behind the screen card and reads thinner than the real one.
- Singapore financial district pavements are wide and plain; Lau Pa Sat is easy to miss behind trees.

## Outside this pack
- Town back rows (src/facades-street.js) have no style entry for `bk_old` or `bk_shopb`; only
  `bk_shop<n>` is matched.
