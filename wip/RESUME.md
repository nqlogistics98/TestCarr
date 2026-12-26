# Resume notes (updated 2026-12-26 ~19:15 UTC)

Branch: `claude/chill-driving-game-vlsm6s`. No pull request. Never commit `index.html` until the final build
(`git add -A -- . ':!index.html'`). Talk to the user in Vietnamese. Original content only; reference photos are
for looking at, never put into the game.

## What the user asked for (all still active)
Chill, realistic, very good looking auto-driving + music game in one `index.html`. Many countries and vehicles,
realistic scale and speed, smooth transitions, never dull, each place true to its own culture. Weather and lighting
believable (incl. aurora, gentle sunny spring). Real-looking trees, sakura, terrain on both sides, buildings, signs,
people doing daily things, two-way traffic. No patchwork anywhere. Compare with real photos, not memory.
Finish everything, optimise to be smooth, then send the file. Show before/after screenshots when asked or promised.

## Round 2 (user: "fix all the weak points, make the Đẹp mode smooth too")
First final was delivered 2026-12-26 12:23 UTC. User's machine: Mac M1 Pro (Retina, 120 Hz). They asked for a small FPS
tag (done, d278a50) and were sent a build with FPS + "Đo độ mượt máy bạn" (src/bench.js); they may paste its report:
use those numbers.

## Running now
**wf_0b3d8c6f-943** (script: wip/workflows/smooth-and-closeup-realism-wf_0b3d8c6f-943.js): helpers smooth (Đẹp mode +
memory), places (Santorini, Lisbon, Provence, Perito Moreno, Inca, Bangkok) then animals, nature (trees, rocks),
buildings. Cut off by quota: relaunch with `Workflow({scriptPath, resumeFromRunId:"wf_0b3d8c6f-943"})`. Never two copies.

## After that workflow
1. gen-index, check.mjs on every pack, build to scratch, screenshot check; commit source (not index.html), push.
2. Send the user an interim build. 3. Second workflow: independent release test (63 destinations, controls, memory sweep,
before/after quality and cost, the M1 report if pasted), then fix. 4. node build.js, commit with index.html, push, send
with screenshots and an honest report. 5. Disable trig_018KdLtHjU9qsnP3zEdR9Kj7.

Screenshots: `node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&wx=spring&time=3"]]' 9000 960 540`
(software WebGL, 15-90+ s a shot, 3 shared render slots). Before/after sheet: `node wip/harness/sheet.cjs`.
