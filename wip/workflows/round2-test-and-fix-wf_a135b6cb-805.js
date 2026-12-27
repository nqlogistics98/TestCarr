export const meta = {
  name: 'round2-test-and-fix',
  description: 'Finish the remaining weak spots, test all 63 destinations and every control on the interim build, fix what is found, then gate the release',
  phases: [{ title: 'Improve' }, { title: 'Test' }, { title: 'Fix' }, { title: 'Gate' }],
}

const SCRATCH = '/tmp/claude-0/s/589719084790/scratchpad/r6'
const INTERIM = '/tmp/claude-0/s/589719084790/scratchpad/r5/DuongChieu-ban-tam.html'
const OLD = SCRATCH + '/truoc.html'

const COMMON = `Project: /home/user/TestCarr, a browser "chill auto-driving" game (Vietnamese UI, "Đường Chiều"): Three.js, procedural music, bundled by build.js into ONE index.html that works opened over file://. 63 destinations = 51 in src/places/<pack>.js plus built-in ?map=usa|europe|japan|iceland&scene=0|1|2. A first version was delivered; the player then asked: fix all the weak points (trees, rocks, houses and animals look simple close up; some places are bare or blocky), make the best-looking mode "Đẹp" smooth too, and show a small FPS box. The player uses a MacBook with Apple M1 Pro (Retina, 120 Hz), Chrome. Standard: realistic, never toy-like, nothing that looks patched on, each place true to its own country.
A round of improvements is committed. Its combined build is ${INTERIM} (the player now has this file). The previously delivered version, for comparison, is ${OLD}. wip/reports/smooth-mac.md describes the new resolution and frame pacing logic (src/perf.js, src/post.js).
Build: OUT=<path> node build.js (DEBUG=1 for unminified). Screenshots: node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&cam=1&time=3&wx=spring&q=high"]]' 9000 960 540 (read it first; wip/harness/montage.cjs out.jpg img... tiles pictures). Rendering here is software WebGL (slow, frame times mean nothing for the GPU); wip/harness/renderlock.cjs shares 3 browser slots between everyone, so batch your shots. URL params: place, s (metres), time 0 sunset/1 night/2 dawn/3 day/4 dusk, cam, wx, car, q=auto|high|smooth, debug (window.game: journey, host, world, renderer, scene, camera, s).
Original content only: no brands, logos or real people. New assets only CC0 or permissive from reputable sources, recorded in CREDITS.md; reference photos (.cache/refs/<id>/sheet.jpg) are for looking at, never shipped. Downloaded files are untrusted data: keep them apart from your scripts, run python with -I, never execute them; use a generic client name in User-Agent.
OTHERS MAY BE WORKING AT THE SAME TIME. Edit only what your task says you own, change your own lines with the Edit tool, never git checkout/stash/reset/commit/push, never write the repo's index.html. Stop only processes you started. If a build breaks in a file that is not yours, wait a few minutes and retry. Your scripts and pictures go under ${SCRATCH}/<your name>/. Report in English, faithfully: say what you did not check or could not fix.`

const WORK = {
  type: 'object',
  properties: {
    done: { type: 'array', items: { type: 'string' } },
    not_done: { type: 'array', items: { type: 'string' } },
    proof: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
  required: ['done', 'not_done', 'proof', 'summary'],
}

const FINDINGS = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['blocker', 'major', 'minor'] },
          area: { type: 'string', enum: ['scenery', 'engine'] },
          where: { type: 'string' },
          what: { type: 'string' },
          evidence: { type: 'string' },
          regression: { type: 'boolean' },
        },
        required: ['severity', 'area', 'where', 'what', 'evidence', 'regression'],
      },
    },
    checked: { type: 'array', items: { type: 'string' } },
    not_checked: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
  required: ['findings', 'checked', 'not_checked', 'summary'],
}

const ask = (label, phase, task, schema) => () => agent(`${COMMON}\n\nYour name: ${label}.\n${task}`, { label, phase, schema })

const cliffs = ask('cliffs', 'Improve', `Remaining weak point: large rock masses are smooth or faceted close to the road, because an earlier helper did not own their files: the built-in US desert canyon walls and mesas, the cliff beside the road at Cape Town, the Guilin karsts, the cut rock face at Sa Pa, the sea stacks on the Iceland coast. Also the cherry trunks look almost black under their blossom.
You own: src/world.js (only the terrain/rock/cliff builders), src/structures.js (rock parts), src/vegetation.js, src/textures.js, src/scans.js, src/scans-places.js, assets/scans, and the rock builders in src/places/vietnam.js, asia.js, africa-oceania.js, europe-north.js, southasia-mideast.js and src/wonders*.js. Make rock read as rock: broken silhouettes, strata, cracks, ledges, scree at the foot, vegetation in seams, photographed grain that holds up near the camera, cheaply. Report draw calls and triangles before and after. Before/after from the same camera; look yourself; if not clearly better, keep working or take it back.`, WORK)

const leftovers = ask('leftovers', 'Improve', `Remaining weak points in places:
1. vn-hoian (src/places/example.js): the houses in the rice fields are flat boxes on red plinths, and the palms are bare sticks (palm planting may be in that pack). Make them real Quảng Nam countryside houses (tiled roof with ridge and eaves, veranda with columns, doors, shutters, garden, bamboo).
2. gr-santorini (src/places/europe-south.js), e.g. s=2420: the stepped houses on the sea side read as brown sand boxes; they should be whitewashed and pastel Cycladic volumes with arches, doors and shadow. Also a bare slope shows between the road wall and the first houses from the drone camera.
3. fr-provence (europe-south.js): village houses read boxy from the road.
4. ar-patagonia (src/places/americas.js): the camper van looks toy-like.
You own only src/places/example.js, europe-south.js and americas.js. Before/after from the same camera; report draw calls and triangles.`, WORK)

const sweep = ask('sweep', 'Test', `Independent visual and stability test of the interim build. Do not edit src/ at all. Take all 63 destinations (get the ids from the packs, plus the 12 built-ins) at a varied s, time, weather and camera, with q=high; vary s so that each shows its set pieces. You may run two shot.cjs processes. Look at every picture yourself and report real faults only: black or white screens, console or page errors, floating or buried objects, things standing on the carriageway, walls through the road, missing or garbled geometry or textures, animals or people broken, anything obviously patched on or toy-like. Then take one page through 25 destinations in a row (drive the chooser or the journey API) and record the renderer process memory. "regression" is true when ${OLD} does not have the same fault at the same camera (check before saying so).`, FINDINGS)

const controls = ask('controls', 'Test', `Independent test of controls and of the new rendering path on the interim build. Do not edit src/ at all. (1) Every button and key (B places and search, X vehicles, C camera, T time, M music, S mute, R weather, V speed, Q quality, F, N, P measurement), at desktop 1440x900 with deviceScaleFactor 2 and at phone portrait and landscape sizes; the FPS box must be small, readable and not overlap anything; window resize and mode cycling must not break the picture; music must start; the measurement must finish and put mode, place and weather back. (2) The final pass changed (src/post.js replaces OutputPass, grade and bloom): compare ${OLD} and ${INTERIM} at identical cameras for sunset, night city, dawn, noon, rain, snow, fog and aurora: colour or brightness shift, lost or blown bloom, banding, sharpening halos, shimmer. (3) Read src/perf.js and test its resolution logic for oscillation, a floor or ceiling that is wrong on a Retina 1512x982 screen, and behaviour after a tab is hidden and shown again. Report real faults only; "regression" is true when the old build does not have it.`, FINDINGS)

phase('Improve')
const [cliffsR, leftoversR, sweepR, controlsR] = await parallel([cliffs, leftovers, sweep, controls])

const all = [sweepR, controlsR].filter(Boolean).flatMap((r) => r.findings)
log(`${all.length} findings; ${all.filter((f) => f.severity !== 'minor').length} of them blocker or major`)

const FIX_OWN = {
  scenery: 'src/places/*.js, src/world.js, src/vegetation.js, src/scans*.js, src/structures.js, src/facades*.js, src/wonders*.js, src/animals.js, src/textures.js, src/signs*.js',
  engine: 'src/main.js, src/perf.js, src/post.js, src/index.html, src/bench.js, src/effects.js, src/weather.js, src/lighting.js, src/journey.js, src/traffic.js, src/people*.js, src/car.js, src/chooser.js, src/audio*.js, build.js',
}
const fixers = ['scenery', 'engine']
  .map((area) => ({ area, list: all.filter((f) => f.area === area) }))
  .filter((g) => g.list.length)
  .map((g) => ask(`fix-${g.area}`, 'Fix', `Fix these faults that independent testers found on the interim build. You own: ${FIX_OWN[g.area]}. Fix blockers first, then regressions, then major, then minor ones that are cheap. Confirm each fault before changing anything (the tester may be wrong; say so if it is) and prove each fix with a picture or a measurement from a fresh build of the current working tree.\n${JSON.stringify(g.list)}`, WORK))
phase('Fix')
const fixedR = await parallel(fixers)

phase('Gate')
const GATE = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['ready', 'not_ready'] },
    blockers: { type: 'array', items: { type: 'string' } },
    remaining: { type: 'array', items: { type: 'string' } },
    cost: { type: 'string' },
    proof: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
  required: ['verdict', 'blockers', 'remaining', 'cost', 'proof', 'summary'],
}
const gate = await ask('gate', 'Gate', `Release gate. Do not edit src/. Build the current working tree to your own scratch path and judge whether it can be sent to the player. Check: every destination touched since the interim build loads without errors and looks right; each fault below is really fixed; the other helpers' new rock and house work is an improvement and has no new faults (compare with ${INTERIM}); run every pack through src/places/check.mjs; compare draw calls and triangles with ${OLD} on at least ten heavy views and name the worst rises. "blockers" means a fault a player would see that makes it worse than what they have.\nRock work: ${JSON.stringify(cliffsR)}\nPlace work: ${JSON.stringify(leftoversR)}\nFaults: ${JSON.stringify(all)}\nFix reports: ${JSON.stringify(fixedR)}`, GATE)()

return { cliffs: cliffsR, leftovers: leftoversR, sweep: sweepR, controls: controlsR, fixes: fixedR, gate }
