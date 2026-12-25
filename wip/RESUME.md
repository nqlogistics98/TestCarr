# Resume notes (written 2026-12-25 ~16:10 UTC, session quota nearly used up)

Branch: `claude/chill-driving-game-vlsm6s`. No pull request. Never commit `index.html` until the final build
(`git add -A -- . ':!index.html'`). Talk to the user in Vietnamese. Original content only; reference photos are
for looking at, never put into the game.

## What the user asked for (all still active)
Chill, realistic, very good looking auto-driving + music game in one `index.html`. Many countries and vehicles,
realistic scale and speed, smooth transitions, never dull, each place true to its own culture. Weather and lighting
believable (incl. aurora, gentle sunny spring). Real-looking trees, sakura, terrain on both sides, buildings, signs,
people doing daily things, two-way traffic. No patchwork anywhere. Compare with real photos, not memory.
Finish everything, optimise to be smooth, then send the file. Show before/after screenshots when asked or promised.

## Workflows running when this was written
| run id | script (copy in wip/workflows/) | what | files it owns |
|---|---|---|---|
| wf_7a8e0f48-387 | finish-new-destinations | signs (done), people, pack audits (europe-north done) | signs*, people*, packs europe-north/south, southasia-mideast, americas, africa-oceania |
| wf_bbbc9d17-c13 | artifacts-and-remaining-audits | artefacts (done, 3 checks open: sg-marina error, NaN with drawing on, juniper look), Vietnam, Asia, backdrop audits | world, effects, kit, engine, ground*, vegetation, vietnam, example, asia, backdrop, sky, celestial |
| wf_4309a38b-7de | audit-built-in-scenes | the 12 original scenes | structures, facades*, regions, road*, water, wonders*, props*, parking |
| wf_cdb9d5bf-5d9 | scanned-roadside | CC0 photo-scanned plants/rocks beside the road | src/scans*, assets/scans, tools/*scans*, wip/reports/scans* |

To see how far one got: `journal.jsonl` under
`/root/.claude/projects/-home-user-TestCarr/6efaf9ea-f9e0-5b4d-b4d0-4ff0ec086f6a/subagents/workflows/<run id>/`.
A workflow cut off by the quota: relaunch with `Workflow({scriptPath, resumeFromRunId})` (finished agents come from
cache). If the container was reclaimed, the journals are gone: relaunch the copied script after reading
`git log`, `wip/reports/` so finished parts are not redone. Do not start a second copy of one that is still running.

## Then, in this order (at most 2 workflows at once, to spare quota)
1. `python3 -I wip/reports/scans-hook.py` (from repo root), `node build.js`, check, then send before/after shots at
   the same views as before: vn-dalat s=1500, cn-greatwall s=1200, usa scene 2 s=600, japan scene 2 s=900, wx=spring
   (promised to the user).
2. Photo comparison and fix round. Sheets: `.cache/refs/<id>/sheet.jpg` (if missing after a fresh container:
   `cp tools/ref-pages.txt .cache/refs/pages.txt && NODE_USE_ENV_PROXY=1 node tools/fetch-refs.mjs --pages`).
   Places: ar-patagonia au-sydney au-uluru br-rio ca-rockies cu-havana eg-cairo ma-marrakech mx-guanajuato
   nz-southisland pe-cusco pf-borabora tz-serengeti us-newyork za-capetown vn-dalat (+vn-dalat-hills) vn-haivan
   cn-shanghai kr-seoul th-bangkok th-krabi id-bali sg-marina fr-provence, and the built-in scenes
   (usa-miami usa-city usa-canyon europe-med europe-paris(+europe-paris-street) europe-alps japan-shonan-road
   japan-tokyo japan-fuji iceland-blacksand iceland-reykjavik iceland-highland).
3. Faults still to check: Da Lat flower clumps gone and soil dry brown; Great Wall foliage is polygon blobs;
   Sa Pa boulder over the road and palm in mountain forest; gb-highlands palm-like trees; Hoi An house fronts one
   design; Object3D.add / NaN errors. See wip/reports/audit-findings.md.
4. Performance pass (triangle budget 1.5M, load only what the place needs, faster start, ground-cover chunk cost).
5. `node src/places/gen-index.mjs`, `node src/places/check.mjs` on every pack, click through every place with no
   console errors, README + licences/attribution, `node build.js`, commit index.html, push, send the file, honest
   report (real GPU frame rate never measured; music never listened to). Remove wip/ partial sources.
6. Then disable the auto-resume scheduled task (update_trigger enabled=false).

Screenshots: `node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&wx=spring&time=3"]]' 9000 960 540`
(software WebGL, 15-90+ s a shot, 3 shared render slots). Before/after sheet: `node wip/harness/sheet.cjs`.
