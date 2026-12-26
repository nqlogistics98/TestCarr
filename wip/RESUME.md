# Resume notes (updated 2026-12-26 ~04:00 UTC)

Branch: `claude/chill-driving-game-vlsm6s`. No pull request. Never commit `index.html` until the final build
(`git add -A -- . ':!index.html'`). Talk to the user in Vietnamese. Original content only; reference photos are
for looking at, never put into the game.

## What the user asked for (all still active)
Chill, realistic, very good looking auto-driving + music game in one `index.html`. Many countries and vehicles,
realistic scale and speed, smooth transitions, never dull, each place true to its own culture. Weather and lighting
believable (incl. aurora, gentle sunny spring). Real-looking trees, sakura, terrain on both sides, buildings, signs,
people doing daily things, two-way traffic. No patchwork anywhere. Compare with real photos, not memory.
Finish everything, optimise to be smooth, then send the file. Show before/after screenshots when asked or promised.

## Running now
**wf_5683a58d-2e8** (script: wip/workflows/final-release-verify-wf_5683a58d-2e8.js): independent release test of the
built file (all 63 destinations, controls, arrivals) + adversarial review of the last changes, then one fixer.
Cut off by the quota: relaunch with `Workflow({scriptPath, resumeFromRunId:"wf_5683a58d-2e8"})`. Do not start a second
copy while it runs. Everything before it is done, committed and pushed (8a18ba9).

## After that workflow
1. check.mjs on every pack, `node build.js` (writes index.html), one screenshot check.
2. Fix the header comment of src/places/africa-oceania.js (wip/places is deleted). Commit including index.html, push.
3. Send index.html to the user with SendUserFile (if too large, give the GitHub path), with a few screenshots and an
   honest report (real GPU frame rate never measured; music never listened to; known weak points from wip/reports).
4. Then disable the auto-resume scheduled task (update_trigger trig_018KdLtHjU9qsnP3zEdR9Kj7 enabled=false).

Screenshots: `node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&wx=spring&time=3"]]' 9000 960 540`
(software WebGL, 15-90+ s a shot, 3 shared render slots). Before/after sheet: `node wip/harness/sheet.cjs`.
