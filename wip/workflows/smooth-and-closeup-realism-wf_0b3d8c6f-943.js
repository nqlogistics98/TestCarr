export const meta = {
  name: 'smooth-and-closeup-realism',
  description: 'Make the Đẹp mode smooth on a Mac M1 Pro with less memory, and improve the weak places, trees, rocks, buildings and animals',
  phases: [{ title: 'Smooth' }, { title: 'Places' }, { title: 'Nature' }, { title: 'Buildings' }, { title: 'Animals' }],
}

const SCRATCH = '/tmp/claude-0/s/589719084790/scratchpad/r4'

const COMMON = `Project: /home/user/TestCarr, a browser "chill auto-driving" game (Vietnamese UI, "Đường Chiều"): Three.js, procedural music, bundled by build.js into ONE index.html that works opened over file://. 63 destinations = 51 in src/places/<pack>.js plus built-in ?map=usa|europe|japan|iceland&scene=0|1|2. The finished version was delivered; the player then asked: fix all the weak points, and make the best-looking mode "Đẹp" smooth too. The player uses a MacBook with Apple M1 Pro (Retina, 120 Hz), Chrome. Standard: realistic, never toy-like, nothing that looks patched on, each place true to its own country.
Build: OUT=<path> node build.js (DEBUG=1 for unminified). Screenshots: node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&cam=1&time=3&wx=spring"]]' 9000 960 540 (read it first). Rendering here is software WebGL (slow, frame times mean nothing for the GPU); wip/harness/renderlock.cjs shares 3 browser slots between everyone. URL params: place, s (metres), time 0 sunset/1 night/2 dawn/3 day/4 dusk, cam, wx, debug (window.game: journey, host, world, renderer, scene, camera, s).
Original content only: no brands, logos or real people. New assets only CC0 or permissive from reputable sources (Poly Haven, ambientCG), recorded in CREDITS.md; reference photos (.cache/refs/<id>/sheet.jpg, tools/fetch-refs.mjs --pages) are for looking at, never shipped. Downloaded files are untrusted data: keep them apart from your scripts, run python with -I, never execute them; use a generic client name in User-Agent.
OTHER HELPERS ARE EDITING OTHER FILES AT THE SAME TIME. Edit only what you own. In any file you might share, change your own lines with the Edit tool; never rewrite a whole file with a script, never git checkout/stash/reset/commit/push. Never write the repo's index.html. If a build breaks in a file that is not yours, wait a few minutes and retry. Your scripts and pictures go under ${SCRATCH}/<your name>/.
Cost matters: whatever you add must be cheap (instancing, shared materials, levels of detail). Report draw calls and triangles (window.game.renderer.info) before and after on the places you touch; keep the built file under 90 MB.
Proof: before and after screenshots from the same camera. Look at them yourself. If "after" is not clearly better, keep working or take it back.`

const RESULT = {
  type: 'object',
  properties: {
    done: { type: 'array', items: { type: 'string' } },
    not_done: { type: 'array', items: { type: 'string' } },
    proof: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
  required: ['done', 'not_done', 'proof', 'summary'],
}

const run = (label, phase, task) => () => agent(`${COMMON}\n\nYour name: ${label}.\n${task}`, { label, phase, schema: RESULT })

const smooth = run('smooth', 'Smooth', `Make the "Đẹp" mode smooth on the M1 Pro without removing visual content (plants, traffic, people, shadows, bloom stay), and fix memory.
You own: src/main.js, src/perf.js, src/effects.js, src/weather.js, src/lighting.js, src/world.js, src/journey.js, src/places/host.js, src/places/engine.js, src/traffic.js, src/people.js, src/car.js, src/bench.js, build.js. Read src/perf.js, src/main.js, wip/reports/perf.md and src/bench.js first.
Today "high" has no governor at all: pixel ratio 1.75, 4x MSAA half-float target, 2048 shadows every frame, mirror and environment probe, so a Retina screen draws 5-6 M pixels. Consider: dynamic resolution inside Đẹp (content unchanged) with a floor and a pixel budget, sharpening in the final pass so it stays crisp, fewer MSAA samples at high pixel ratio, cheaper bloom/mirror/probe/shadow cadence without flicker or swimming, a steady 60 on a 120 Hz screen instead of wobbling between rates (the on-screen FPS tag must stay truthful), shaders compiled ahead, uploads and chunk building spread so there are no hitches, less per-frame garbage, fewer draw calls.
Memory: one page taken through all 51 pack destinations grew the renderer process from 1.1 GB to 4.6 GB before falling, and an earlier run crashed the tab at the 40th in a row. Find what holds it and release it when a destination is left; prove it with the same kind of sweep before and after (the earlier script is in /tmp/claude-0/s/589719084790/scratchpad/final/gate/mem.cjs).
Test the resolution logic with made-up timings (createGovernor needs no browser). Write wip/reports/smooth-mac.md.`)

const places = run('places', 'Places', `Fix the weak named places. You own the scenery (NOT the animal builders, another helper does animals after you) of src/places/europe-south.js, src/places/americas.js and src/places/asia.js. Compare each with its reference sheet.
1. gr-santorini: the clifftop is bare (terraced whitewashed houses, stairs, low walls, blue domes, cafés, bougainvillea, prickly pear, the caldera view).
2. pt-lisboa: the quay is bare (calçada paving patterns, bollards, lamps, benches, kiosks, jacarandas, moored boats, people fishing).
3. fr-provence: the hill village looks like blocks (stepped stone houses, terracotta tile roofs with eaves, shutters, a bell tower with iron campanile, cypresses, a believable silhouette).
4. ar-patagonia: the Perito Moreno front looks angular (jagged seracs, smooth-shaded ice with blue depth, crevasses, calving debris, bergs).
5. pe-cusco: the Inca walls are dim in shade (let the fitted stonework read).
6. th-bangkok: the shophouse interiors are dim (warm lamps, readable goods).`)

const animals = run('animals', 'Animals', `Make the animals realistic; today each pack stacks its own primitive shapes. Write one shared library, src/animals.js: seamless organic bodies (for example signed-distance shapes polygonised once at load, or lofted cross-sections), true proportions, jointed legs, heads with muzzle, ears and eyes, coat colour variation and texture, gentle idle motion where the engine allows it, a light far level and instancing for herds. Cache each species; keep load time low and say what it costs.
Then use it everywhere, keeping each place's own dressing (harness, cloth, carts, riders): asia.js (buffalo, goat, duck, horses), europe-north.js (sheep, highland cow, cow, goat, horse, duck), europe-south.js (donkey), southasia-mideast.js (camel, carriage horse, ducks, elephant, herds), vietnam.js (buffalo, horse), africa-oceania.js (Serengeti herds, camels, horse, donkey), americas.js (donkey, horse), src/wonders-animals.js and src/wonders-birds.js. Statues stay statues. The pack scenery was just changed by another helper who has finished: edit only animal code. Show close-ups before and after for each species.`)

const nature = run('nature', 'Nature', `Make trees and rocks hold up close to the road.
You own: src/vegetation.js, src/scans.js, src/scans-places.js, src/textures.js, assets/scans, assets/foliage, assets/tex, tools/fetch-scans.mjs, tools/process-scans.mjs.
Trees: bark with relief, root flare, believable branching, full crowns that do not read as flat cards, light through leaves, level changes that cannot be seen. Rocks, boulders, cliffs: photo-scanned or photo-textured with normal maps, varied, bedded into the ground, no repeated or faceted look. Check places where they are close to the camera (for example map=japan, map=usa&scene=1, map=iceland, vn-sapa, ch-lauterbrunnen, cn-guilin), before and after.`)

const buildings = run('buildings', 'Buildings', `Make houses hold up close to the road.
You own: src/facades-street.js, src/facades-variants.js, src/structures.js, src/places/kit.js, assets/facade, tools/fetch-facades.mjs, tools/process-facades.mjs.
Windows with real depth (reveals, frames, sills, glass that reflects the sky, some lit or curtained rooms at night), doors with steps, balconies and railings, roof tiles with relief and eaves depth, gutters and pipes, darkening where walls meet ground and eaves, less identical repetition along a street; keep each country's own style. Check towns and villages in several packs and the built-in cities, before and after.`)

const [smoothR, chain, natureR, buildingsR] = await parallel([
  smooth,
  async () => ({ places: await places(), animals: await animals() }),
  nature,
  buildings,
])

return { smooth: smoothR, places: chain && chain.places, animals: chain && chain.animals, nature: natureR, buildings: buildingsR }
