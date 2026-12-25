# Resume notes (updated 2026-12-25 ~18:30 UTC, after the quota came back)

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
**wf_a127c142-e83** (script: wip/workflows/finish-after-quota-wf_a127c142-e83.js), three helpers at a time, in this order:
roadside critic (scans), original twelve scenes, audits of americas, europe-south, vietnam, asia, africa-oceania, far
mountains/skylines, audit of southasia-mideast, people. The audits use the reference sheets, so they are also the
photo comparison round. Cut off by the quota: relaunch with `Workflow({scriptPath, resumeFromRunId:"wf_a127c142-e83"})`
(finished jobs come from cache). Progress per job: wip/reports/{scans,builtin,places-<pack>,backdrop,people}.md.
Do not start a second copy while it is still running. The four older workflows are over: do not resume them.

Already done: signs for all 51 destinations, europe-north audit, display artefacts, scanned plants wired in
(scans-hook.py applied), reference sheets for every place.

## Faults reported across owners (fix after the running workflow, one helper)
- roadside billboards on the Europe coast/hills scenes and rural Iceland (signs*.js)
- Iceland hill scene: dark boulders look like molehills (world.js: fewer, smaller, lighter)
- Shonan has no coast tram: places/host.js gives built-in scenes no events
- Rio paragliders read as dark specks; Mexico, Brazil and Peru signs use the Vienna (European) fallback forms
- plain far riverbank (places/engine.js); Da Lat greenhouses all alike (vietnam.js);
  an unidentified brown object on the Mediterranean shoulder
Done: red bridge behind Miami removed (backdrop.js). Before/after roadside sheet sent to the user ~20:15 UTC.

## After that workflow
1. (sent) Before/after shots: before = scratchpad beforeland/a/{dalat,wall,usmt,japan}.png,
   after = scratchpad r2/roadside/after/ (same names; views vn-dalat s=1500, cn-greatwall s=1200, usa scene 2 s=600,
   japan scene 2 s=900, wx=spring). `node wip/harness/sheet.cjs beforeland/a r2/roadside/after out.jpg name:label ...`
2. Performance pass (triangle budget 1.5M, load only what the place needs, faster start, ground-cover chunk cost).
3. `node src/places/gen-index.mjs`, check.mjs on every pack, click through every place with no console errors (look
   at road signs too: the separate signs critic was skipped to save quota), README + licences/attribution (scans,
   fonts, textures), `node build.js`, commit index.html, push, send the file, honest report (real GPU frame rate never
   measured; music never listened to). Remove wip/ partial sources.
4. Then disable the auto-resume scheduled task (update_trigger enabled=false).

Screenshots: `node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&wx=spring&time=3"]]' 9000 960 540`
(software WebGL, 15-90+ s a shot, 3 shared render slots). Before/after sheet: `node wip/harness/sheet.cjs`.
