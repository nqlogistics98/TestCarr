export const meta = {
  name: 'last-two-faults',
  description: 'Fix the buried camel caravans and houses hanging over water at bridge approaches, then check independently',
  phases: [{ title: 'Fix' }, { title: 'Check' }],
}

const SCRATCH = '/tmp/claude-0/s/589719084790/scratchpad/r7'

const COMMON = `Project: /home/user/TestCarr, a browser "chill auto-driving" game (Three.js, bundled by build.js into one index.html opened over file://). 63 destinations = 51 in src/places/<pack>.js plus built-in ?map=usa|europe|japan|iceland&scene=0|1|2. The current committed version passed its release check and has been sent to the player; only the small fixes below remain.
Build: OUT=<path> node build.js. Screenshots: node wip/harness/shot.cjs <html> <outDir> '[["name","place=jo-wadirum&s=1500&time=3&q=high"]]' 9000 960 540 (read it first). Software WebGL, slow; wip/harness/renderlock.cjs shares 3 browser slots. URL params: place, s (metres), time 0 sunset/1 night/2 dawn/3 day/4 dusk, cam, wx, q, debug (window.game: journey, host, world, renderer, scene, camera, s).
Never git commit/checkout/stash/reset/push, never write the repo's index.html. Your scripts and pictures go under ${SCRATCH}/<your name>/. Report in English, faithfully.`

const WORK = {
  type: 'object',
  properties: {
    done: { type: 'array', items: { type: 'string' } },
    not_done: { type: 'array', items: { type: 'string' } },
    proof: { type: 'array', items: { type: 'string' } },
    files: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
  required: ['done', 'not_done', 'proof', 'files', 'summary'],
}

const GATE = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['ready', 'not_ready'] },
    blockers: { type: 'array', items: { type: 'string' } },
    remaining: { type: 'array', items: { type: 'string' } },
    proof: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
  required: ['verdict', 'blockers', 'remaining', 'proof', 'summary'],
}

phase('Fix')
const fix = await agent(`${COMMON}\n\nYour name: fixer. Keep changes small and safe.
1. Walking camel caravans never show: in src/places/southasia-mideast.js, caravan(f) (around lines 5745 and 6253; Wadi Rum has 4 set pieces, Dubai 2) places camels through floaters(), which puts them at water level, so they are buried. Put them on the ground beside the road (never on the carriageway), still walking.
2. Houses hang over water at bridge approaches (seen in Sydney; New York and Istanbul bridges were not re-checked). Find the cause and stop houses (and other ground objects) being placed over water there, without emptying the shore.
3. wip/reports/smooth-mac.md is out of date on the MSAA rule and the large-screen resolution floor: read src/perf.js and correct those statements only.
Prove 1 and 2 with before and after pictures from the same camera, and run src/places/check.mjs on the packs you touch.`, { label: 'fixer', phase: 'Fix', schema: WORK })

phase('Check')
const gate = await agent(`${COMMON}\n\nYour name: checker. Do not edit src/. Build the working tree to your own scratch path and check the fix below with your own screenshots: camel caravans visible, on the ground, off the carriageway, in Wadi Rum and Dubai; no houses hanging over water at the Sydney, New York and Istanbul bridges; nothing new broken around them; no console or page errors on those destinations. See git diff for what changed. "blockers" means something worse than the committed version.\n${JSON.stringify(fix)}`, { label: 'checker', phase: 'Check', schema: GATE })

return { fix, gate }
