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

## Status 2026-12-27 ~03:10 UTC
**wf_0b3d8c6f-943 finished** (smooth, places, animals, nature, buildings). Combined build OK (54 MB), packs check ok.
Interim build: scratchpad/r5/DuongChieu-ban-tam.html. Left open by the helpers (give to the second round): large smooth
cliffs/karsts/sea stacks (US canyon, Cape Town, Guilin, Sa Pa cut face, Iceland), black cherry trunks, boxy Provence
houses, bare slope under Santorini road wall, toy-like Patagonia camper van, Bangkok/Provence triangle counts.
No real-GPU fps yet (user may paste the in-game measurement).

## Running now (since 2026-12-27 ~03:25 UTC)
Interim build sent to the user (~03:22 UTC). **wf_a135b6cb-805** (wip/workflows/round2-test-and-fix-wf_a135b6cb-805.js):
cliffs + leftovers (edit src) alongside sweep + controls testers (on the interim file), then fixers, then a release gate.
Cut off by quota: relaunch with resumeFromRunId "wf_a135b6cb-805". Never two copies.
Scratch: scratchpad/r6 (truoc.html = first delivered final, for comparison).

## After it
1. Read the gate verdict; fix blockers. gen-index, check.mjs all packs, node build.js (writes index.html),
   screenshot check, update README if needed, commit with index.html, push.
2. Send the user the final file with screenshots and an honest report (include their measurement if pasted).
3. Disable trig_018KdLtHjU9qsnP3zEdR9Kj7.

Screenshots: `node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&wx=spring&time=3"]]' 9000 960 540`
(software WebGL, 15-90+ s a shot, 3 shared render slots). Before/after sheet: `node wip/harness/sheet.cjs`.
