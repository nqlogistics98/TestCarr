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

## Status 2026-12-27 ~15:25 UTC: tuning from the player's measurement
The player pasted their M1 Pro report: **100 Hz screen**, Đẹp mode 40-57 fps, scene at the resolution floor, CPU ~3 ms.
Running **wf_3dee73b8-31e** (wip/workflows/pace-100hz-wf_3dee73b8-31e.js): pace to 50 at 100 Hz, governor aims at
the paced interval, lower floor only if needed, cost breakdown in the measurement; then review and fix.
After it: verify, node build.js, commit with index.html, push, send to the user, ask them to run the measurement
again, disable trig_018KdLtHjU9qsnP3zEdR9Kj7 (re-enabled for this work).
Still open from before: houses over water at some bridge ends (see wip/reports/bridge-approach-rejected.patch).

Screenshots: `node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&wx=spring&time=3"]]' 9000 960 540`
(software WebGL, 15-90+ s a shot, 3 shared render slots). Before/after sheet: `node wip/harness/sheet.cjs`.
