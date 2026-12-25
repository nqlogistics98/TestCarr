# wonders (src/wonders.js, src/wonders-*.js)

## state: finished and in the tree
Every kind listed in src/places/check.mjs is registered and was rendered in isolation, plus tunnel,
viaduct, arch, festival, flowerfield, cablecar and the route scheduler `fillRoute` (wonders-schedule.js).
rainbow and aurora only set a uniform of celestial.js (the sky draws them), so they were not rendered.
The engine already imports WONDERS and calls release(); nothing else to wire.

## changed in this pass
- animals: camel neck/head/hump, llama/alpaca neck and head, cow head, coats of yak/bison/buffalo/
  moose/sheep, yak skirt, penguin flippers, zebra grey patch, moose antlers; long-necked species
  mostly stand head up.
- waterfall, tunnel mountain, lighthouse islet: smooth per-pixel rock material (`cragMaterial`/`cragged`)
  and leaf shrubs (`shrub`) in wonders-core.js; no more black or faceted rock.
- tunnel: built over several frames, portal normals outward, lamps visible.
- tube(): cross-section carried along the path (no twisted necks); flamingo body smoother.

## test bench
scratchpad/wonders2 (session scratchpad): viewer/build.mjs, view.cjs, run.sh list.json sheet.png,
go.sh species,list sheet.png. It renders one wonder on a flat test ground, not the game.

## not checked
- Not seen inside a real destination route in the game (wonders were still being wired at the time).
- Frame rate on a real GPU.
