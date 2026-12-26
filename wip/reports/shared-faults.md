# Shared-code faults (helper pass, 2026-12-25)

## Done (screenshots checked unless noted)
1. facades-variants `variant()` keeps every draw group and attribute (walls stretched; boards and leaf cards
   moved whole). Unit-tested; it-toscana s 4850 houses with flower pots and signs render correctly.
2. vegetation.js lavender: closed domes, near and far; rows read as purple bands from the drone camera
   (near rows about 2x the old triangles; frame rate not measured).
3. scans.js: pack stones on steep faces are laid back against the slope (it-amalfi s 1700); brown rock scans
   are greyed where the place's stone is limestone, granite or basalt.
4. Street bounce light on destinations (engine `streetAt`, lighting.js adds it to the hemisphere light).
5. kit.js: `shop` layer repainted as a shop front (seen only before the facade scans load); `rock` layer is
   pale neutral grain, so the pack's colour decides (Krabi karst now grey-white).
6. facades-street.js: bk_shopb and bk_old get the Thai back rows and variants.
7. Shonan coast train: src/places/tram.js (own design), single track on a sea wall, halts, wire, lit at night;
   host.js drives it, world.js keeps rocks, plants and beach huts out of the corridor.
8. Iceland highland stones: fewer, smaller, paler (world.js, scans-places.js volcanic).
9. Big height changes between segments ramp in far from the road with a ragged edge (engine `farMix`); far
   banks of rivers and lakes get wet edges, green tongues and clumps of scrub (engine `shore`, `farBank`).
10. Walkers "in a porch" at japan s 1734: it is not a porch, see the first item below (not fixed).

## Still weak / needs files outside this pass
- props.js ~1091: the seaside picnic table (`models.picnic` at d -10.2) stands in the walkers' lane `sea2`
  (people.js ~1036, d -10.15), so they walk through it (japan s 1734). Move the table to about d -11.65.
- asia.js Li River: the far-bank trees are one evenly spaced row (cn-guilin s 700, cam 1).
- asia.js `bkShop` (th-bangkok old town, side camera): the open bays still read as walls of shelves.
