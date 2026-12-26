# Resume notes (updated 2026-12-26 ~12:25 UTC)

Branch: `claude/chill-driving-game-vlsm6s`. No pull request. Never commit `index.html` until the final build
(`git add -A -- . ':!index.html'`). Talk to the user in Vietnamese. Original content only; reference photos are
for looking at, never put into the game.

## What the user asked for (all still active)
Chill, realistic, very good looking auto-driving + music game in one `index.html`. Many countries and vehicles,
realistic scale and speed, smooth transitions, never dull, each place true to its own culture. Weather and lighting
believable (incl. aurora, gentle sunny spring). Real-looking trees, sakura, terrain on both sides, buildings, signs,
people doing daily things, two-way traffic. No patchwork anywhere. Compare with real photos, not memory.
Finish everything, optimise to be smooth, then send the file. Show before/after screenshots when asked or promised.

## State: DELIVERED
The final file was built, pushed (85870ab, index.html included) and sent to the user on 2026-12-26 ~12:23 UTC.
The hourly auto-resume task is disabled. Nothing is running. Next work only on the user's feedback.

Open points, if asked: real GPU / phone frame rate never measured; sound never checked by ear; renderer memory can
reach several GB when many destinations are visited in one page; still weak: Santorini clifftop, Lisbon quay,
Provence hill village, Perito Moreno, dim Bangkok shop rooms and Inca walls; unused far builders in
src/places/africa-oceania.js P.lod calls.

Screenshots: `node wip/harness/shot.cjs <html> <outDir> '[["name","place=vn-dalat&s=1500&wx=spring&time=3"]]' 9000 960 540`
(software WebGL, 15-90+ s a shot, 3 shared render slots). Before/after sheet: `node wip/harness/sheet.cjs`.
