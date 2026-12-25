# Resume notes (updated 2026-12-25 ~22:10 UTC)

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
**wf_62e7cb2b-87e** (script: wip/workflows/final-polish-and-clickthrough-wf_62e7cb2b-87e.js): cross-file faults +
README/CREDITS, then a performance pass, then click-through of every place in three sweeps, then last fixes.
Cut off by the quota: relaunch with `Workflow({scriptPath, resumeFromRunId:"wf_62e7cb2b-87e"})`. Do not start a second
copy while it runs. Everything before it (audits, photo comparison, people, signs, scans) is done and committed.

## After that workflow
1. `node src/places/gen-index.mjs`, check.mjs on every pack, `node build.js` (writes index.html), one screenshot check.
2. Delete the partial sources under wip/ (places, people, props, signs, lighting), commit including index.html, push.
3. Send index.html to the user with SendUserFile (if too large, give the GitHub path), with a few screenshots and an
   honest report (real GPU frame rate never measured; music never listened to; known weak points from wip/reports).
4. Then disable the auto-resume scheduled task (update_trigger trig_018KdLtHjU9qsnP3zEdR9Kj7 enabled=false).

Screenshots: `node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&wx=spring&time=3"]]' 9000 960 540`
(software WebGL, 15-90+ s a shot, 3 shared render slots). Before/after sheet: `node wip/harness/sheet.cjs`.
