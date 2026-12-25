# Buildings, landmarks, roadside objects (original four regions)

## Done, in the repo
- src/structures.js: newer kit (scanned normal maps, baked AO, richer houses and shop fronts).
  Canyon: saguaros and barrel cacti replaced by what grows among red rock there (Utah juniper, dead
  juniper snags, yucca, prickly pear). Fuji road: the "tunnel" of torii across the highway is gone
  (one great gate every ~1.4 km instead). Small building parts drop out at 190 m (was 230).
- src/props.js (new): pavements, kerbs, crossings, signals, lamps, signs, street furniture, barriers,
  overhead lines. Footway in front of the seaside houses/hotels (Miami, Riviera, Shonan) instead of
  bare grass; Japanese tactile tiles; lifebuoy station; surfaced pad under roadside picnic tables;
  town pavement and furniture step back around parking bays; builds at most one piece per frame.
- src/props-assets.js + assets/props/ (CC0 Poly Haven, see assets/props/LICENSE.txt). NOTE:
  structures.js imports props-assets.js, so commit them together.
- tools/fetch-props.mjs, tools/process-props.mjs

## Wiring still needed (files I do not own). Tested on a copy of the tree, no console errors.
src/main.js
- import { StreetProps } from './props.js';
- after `const world = new World(scene, assets);`:   const props = new StreetProps(scene);
- after `world.update(s, origin);` in the frame loop: props.update(s, origin);
- after `world.setNight(lampsOn, wx.wet);`:           props.setNight(lampsOn, wx.wet);
- No reset call needed: props notices region/scenery changes and empties itself on destinations.
  (A jump with s far away fills in over the next ~20 frames; call props.update(s, origin, 99) next to
  world.update(s, origin, 99) if journey.js needs it complete at once.)
src/world.js (props.js owns the lamps now, otherwise there are two sets)
- delete the whole "street lamps only near towns" block (puts 'pole', 'lamp', 'pool')
- delineator posts loop: `for (let s = s0; city < 0.5 && s < s0 + CHUNK; s += 8)`

## If roadsurface.js gets wired (its wiring.patch)
It draws its own kerbs, paving and crossings, so construct props with
    new StreetProps(scene, { surface: { walkY, crossingsBetween } })   // from './roadsurface.js'
and props skips its own. Also pass roadY + lift(s) to structures.populate (item 7 of that report).
The option builds and runs without errors, but has not been seen together with roadsurface's own
drawing. roadsurface.js knows nothing about parking bays (src/parking.js):
its kerb and paving would cover them, so whoever wires it must handle bayEdge() there.

## Requests to other owners
- src/backdrop.js: the 'usBridge' layer is a red San Francisco style suspension bridge and it shows
  on "Bờ biển Miami". Remove it from SHOW (or make it a low flat causeway).
- src/world.js: "Phố chọc trời" (New York style) gets palms in its street-tree row; use broadleaf there.

## Not done
- Frame rate on a real GPU unmeasured. City views render about 1.0-1.8 M triangles (was 0.55-1.2 M)
  with the same or fewer draw calls. Per-frame cost of props streaming after the one-piece
  change: median 0 ms, p90 4-6 ms, worst 10 ms (world.js itself: worst about 40 ms; software machine).
- Canyon ground between road and cliff is still fairly bare.
