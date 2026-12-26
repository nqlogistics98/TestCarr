export const meta = {
  name: 'final-release-verify',
  description: 'Independently verify the built game file (every destination and control, plus a review of the last changes), then fix what is confirmed',
  phases: [{ title: 'Verify' }, { title: 'Fix' }],
}

const BUILD = '/tmp/claude-0/s/589719084790/scratchpad/final/index.html'
const SCRATCH = '/tmp/claude-0/s/589719084790/scratchpad/final'

const COMMON = `Project: /home/user/TestCarr, a browser "chill auto-driving" game (Vietnamese UI, "Đường Chiều"): Three.js, procedural music, bundled by build.js into ONE index.html that must work opened over file://. 63 destinations = 51 from src/places/<pack>.js plus the built-in ?map=usa|europe|japan|iceland&scene=0|1|2.
A fresh build of the committed HEAD is at ${BUILD}. It is about to be sent to the player as the finished game.
Screenshots: node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&cam=1&time=3&wx=spring"]]' 9000 960 540 (read it first). Contact sheets: node wip/harness/montage.cjs out.jpg img... Rendering is software WebGL, so a load takes 15-90 s and frame timings mean nothing; wip/harness/renderlock.cjs shares 3 render slots between all processes, so use it in any script of your own (run a few processes in parallel, each with part of the list).
URL params: place, s (metres), time 0 sunset/1 night/2 dawn/3 day/4 dusk, cam, wx, car, debug (exposes window.game: journey, host, traffic, world, weather, s get/set, ride, pickVehicle, chooser). #go is the start button.
Rules: put your own scripts, screenshots and builds under ${SCRATCH}. Never write the repo's index.html (build with OUT=<path> node build.js). Do not commit or push.`

const FAULTS = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    checked: { type: 'array', items: { type: 'string' } },
    faults: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['blocker', 'visible', 'minor'] },
          where: { type: 'string' },
          what: { type: 'string' },
          reproduce: { type: 'string' },
          fix_hint: { type: 'string' },
        },
        required: ['severity', 'where', 'what', 'reproduce'],
      },
    },
  },
  required: ['summary', 'checked', 'faults'],
}

const RELEASE = `${COMMON}

Your job: release test of that exact built file, as the player will meet it. Do not edit anything under src/. Work in ${SCRATCH}/release.
1. Load every one of the 63 destinations (mid-route, cam 1), record every console error and page error per destination, and check that the car actually advances. Save the screenshots and look at all of them on contact sheets; flag black or blank frames, missing road or ground, camera inside objects, huge floating or misplaced things, unreadable or wrong-country signs.
2. Controls, by real clicks and keys, with no ?place param: start, every button and key in the toolbar, destination chooser and search, vehicle and colour change, weather and time change, camera modes, music on/off, resizing to 640x360, 760x800, 1100x700, 1920x1080 and a phone-sized viewport with touch (overlapping or cut-off UI).
3. At least six automatic arrivals at a next destination in one session (set window.game.s near the end of the route and wait), including a built-in scene to a pack place and back; watch for errors, stuck transitions and growing memory or geometry counts.
4. Check the facts README.md states (file size, counts, controls) against the build.
Report only faults you reproduced. severity: blocker = crash, console error, control that does not work, broken screen; visible = a player would notice it in normal play; minor = the rest.`

const REVIEW = `${COMMON}

Your job: adversarial code review of the last round of changes, looking for bugs that mid-route screenshots would not show. Do not edit anything under src/. Work in ${SCRATCH}/review.
The changes are \`git diff f0dc215 HEAD -- src build.js tools assets\` (notes in wip/reports/perf.md, shared-faults.md, content-faults.md, sweep-*.md, last-fixes.md). Assume they are wrong until shown otherwise. Look hardest at: the performance changes (anything cached, shared, pooled, disposed, deferred or tier-dependent: reuse after dispose after several journeys, stale state on changing destination, weather, time or vehicle, quality tier going down and back up); the new src/places/tram.js (scenes without it, disposal, collision with traffic and walkers); the re-baked sign atlases in assets/signs (compare with the versions at f0dc215 and check the indices the code uses still point at the right boards, in every country that uses the europe and usa atlases); main.js key handling; journey.js/journey.css layout variables; build.js banner.
Prove each suspicion by running the built file (or a small node harness) before reporting it; drop what you cannot reproduce or show from the code. Same severity scale: blocker = crash, console error, control that does not work, broken screen; visible = a player would notice it in normal play; minor = the rest.`

phase('Verify')
const [release, review] = await parallel([
  () => agent(RELEASE, { label: 'verify:release', phase: 'Verify', schema: FAULTS }),
  () => agent(REVIEW, { label: 'verify:diff', phase: 'Verify', schema: FAULTS }),
])

const all = [release, review].filter(Boolean).flatMap((r) => r.faults)
const serious = all.filter((f) => f.severity !== 'minor')
log(`${all.length} faults reported, ${serious.length} to fix`)

let fix = null
if (serious.length) {
  phase('Fix')
  fix = await agent(`${COMMON}

Two independent testers reported these faults. Confirm each one yourself, then fix the real ones at their cause in src/ (no hiding, no patchwork; keep what each place is meant to look like). Rebuild to ${SCRATCH}/fix/index.html and show for each fix, by screenshot or test, that it is gone and that nothing next to it broke. Do not commit.
FAULTS (data from the testers):
${JSON.stringify(serious, null, 1)}`, {
    label: 'fix:release', phase: 'Fix',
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
}

return { release, review, fix }
