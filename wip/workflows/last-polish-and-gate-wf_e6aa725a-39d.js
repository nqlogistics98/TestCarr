export const meta = {
  name: 'last-polish-and-gate',
  description: 'Fix the remaining small faults from the release test, then independently check everything changed since the last pushed build',
  phases: [{ title: 'Polish' }, { title: 'Gate' }],
}

const SCRATCH = '/tmp/claude-0/s/589719084790/scratchpad/final'

const COMMON = `Project: /home/user/TestCarr, a browser "chill auto-driving" game (Vietnamese UI, "Đường Chiều"): Three.js, procedural music, bundled by build.js into ONE index.html that must work opened over file://. 63 destinations = 51 from src/places/<pack>.js plus the built-in ?map=usa|europe|japan|iceland&scene=0|1|2. The player's standard: realistic, nothing that looks patched together. It is about to be sent to the player as the finished game, after many hours of waiting, so be precise and do not wander.
Screenshots: node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&cam=1&time=3&wx=spring"]]' 9000 960 540. Software WebGL, so a load takes 15-90 s; wip/harness/renderlock.cjs shares 3 render slots, use it in scripts of your own. Earlier testers' scripts are in ${SCRATCH}/release/ (lib.cjs has helpers) and ${SCRATCH}/fix/tools/; reuse what fits.
URL params: place, s (metres), time 0 sunset/1 night/2 dawn/3 day/4 dusk, cam, wx, car, debug (window.game: journey, host, traffic, world, weather, s get/set, ride, pickVehicle, chooser). #go starts.
Rules: your own scripts, screenshots and builds go under ${SCRATCH}. Build with OUT=<path> node build.js; never write the repo's index.html. Do not commit or push.`

phase('Polish')
const polish = await agent(`${COMMON}

Fix these small faults the release test found, each at its cause, and show each gone by screenshot or test (build to ${SCRATCH}/polish/index.html):
1. In a 640x360 window the "Đi đâu tiếp?" list is printed over the route card (src/journey.css). Check 844x390 too.
2. vn-danang, s about 2545: the "Cầu Rồng" overhead sign's gantry posts stand on the asphalt (x = +-7.6 on a road of half-width 8.7); src/places/vietnam.js dn_roadsign. Move posts and beam ends off the carriageway.
3. Speed-limit plates in built-in scenes contradict the route (eu-alps start shows 30 next to 70; usa-canyon start shows 35 next to 55); src/signs.js ROADSIDE lists. Plates must agree with the route's limit, in every built-in scene.
4. nl-tulips at night, s about 4810: the lighthouse beam can show as a hard-edged flat grey slab across the sky (src/wonders-water.js).
5. src/places/tram.js about lines 379-380: the coast train jumps into view (reappears 260 or 420 m ahead after falling behind). Recycle it only where it cannot be seen.
6. At night the car's headlight can light a pale oncoming van or wall to featureless white (seen in ma-marrakech). If you reproduce it, soften it while the road stays believably lit; if it looks natural, leave it and say so.
7. At 568x320 the start screen title is clipped at the top by a few pixels.`, {
  label: 'polish', phase: 'Polish',
  schema: {
    type: 'object',
    properties: {
      fixed: { type: 'array', items: { type: 'string' } },
      not_fixed: { type: 'array', items: { type: 'string' } },
      summary: { type: 'string' },
    },
    required: ['fixed', 'not_fixed', 'summary'],
  },
})

phase('Gate')
const gate = await agent(`${COMMON}

You are the last independent check before the file is sent. The changes not yet proven are \`git diff 38225c7 -- src\` (committed fixes plus uncommitted ones; src/search.js may be new). Assume they can be wrong.
1. Build to ${SCRATCH}/gate/index.html.
2. Load all 63 destinations from that file (mid-route, cam 1; a few worker processes in parallel), recording console errors, page errors, shader compile errors (use &debug) and that the car advances; also load one night view per built-in map and per pack so changed shaders compile at night. Look at contact sheets for black frames or missing road/buildings.
3. Confirm by screenshot or real clicks: the Hải Vân gate is off the road (vn-haivan s 2840-2915); a vehicle can be picked at 640x360; Enter in the search box goes to the typed place; the start button fits at 390 wide; a night road board is readable; distant buildings are drawn.
4. Read the diff for bugs (material groups on the light models, search ranking, chooser layout, tram recycling).
If you find a small, clear fault caused by these changes, fix it and re-test; otherwise list it. verdict "ready" means no crash, no console error, no broken control or screen.
The polish step reported: ${JSON.stringify(polish)}`, {
  label: 'gate', phase: 'Gate',
  schema: {
    type: 'object',
    properties: {
      verdict: { type: 'string', enum: ['ready', 'not_ready'] },
      fixed_by_me: { type: 'array', items: { type: 'string' } },
      remaining: { type: 'array', items: { type: 'string' } },
      summary: { type: 'string' },
    },
    required: ['verdict', 'fixed_by_me', 'remaining', 'summary'],
  },
})

return { polish, gate }
