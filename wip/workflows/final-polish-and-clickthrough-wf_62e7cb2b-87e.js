export const meta = {
  name: 'final-polish-and-clickthrough',
  description: 'Fix the faults the audits reported across files, make the game smooth, click through every place and control, and write the README with licences',
  phases: [
    { title: 'Reported faults and README' },
    { title: 'Smoothness' },
    { title: 'Click-through' },
    { title: 'Last fixes' },
  ],
}

const ROOT = '/home/user/TestCarr'
const SCRATCH = '/tmp/claude-0/s/589719084790/scratchpad'

const common = (job, files, report) => `You are working on a browser driving game, "Đường Chiều": chill self-driving through real places with music, built with Three.js into one self-contained index.html that opens from disk. Repository: ${ROOT} (branch already checked out; do not commit, push or open a pull request - the lead does that). The user wants it to look real and very high quality, never toy-like or patchy, very smooth, and each place true to its own country and culture.

Build: OUT=${SCRATCH}/r3/${job}/game.html node build.js (never build over index.html).
Screenshots: node wip/harness/shot.cjs <game.html> <outDir> '[["name","place=vn-dalat&s=1500&wx=spring&time=3&cam=1"]]' 9000 640 360 (software WebGL, 15-90 s a shot; it waits for one of 3 shared render slots; it prints console errors).
Contact sheet: node wip/harness/montage.cjs out.jpg a.png b.png ...
Original twelve scenes: ?map=usa|europe|japan|iceland&scene=0|1|2&s=<metres>. time: 0 sunset, 1 night, 2 dawn, 3 day, 4 dusk.
Reference photos (.cache/refs/<id>/sheet.jpg) are for looking at only: never embed, trace or copy them. Original content only: no real brands, logos, trademarks, real people's likeness or copies of specific car models.

Your files: ${files}. ${report ? `Keep ${report} up to date as you go (done, still weak), so nothing is lost if you are cut off.` : ''}

Usage quota is tight, so be economical without lowering quality: grep and read the parts of big files you need; batch shots into one shot.cjs call run in the foreground with a long timeout instead of polling; review shots as contact sheets. Earlier reports are in wip/reports/.`

const REPORT = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'at most 150 words' },
    sharedFaults: { type: 'array', items: { type: 'string' }, description: 'faults that need a change outside your files: place, view, what is wrong, likely file and line. Empty if none.' },
  },
  required: ['summary', 'sharedFaults'],
}

phase('Reported faults and README')
const first = await parallel([
  () => agent(`${common('shared', 'src/facades-variants.js, src/facades-street.js, src/vegetation.js, src/scans.js, src/places/engine.js, src/places/kit.js, src/places/host.js, src/world.js, src/roadsurface.js, src/lighting*.js, src/ground*.js', 'wip/reports/shared-faults.md')}
Other helpers are editing signs, props and the place packs at the same time.

Task: earlier audits reported these faults in shared code. Reproduce each, fix it, and confirm by screenshot.
1. src/facades-variants.js variant() drops draw groups after signs, so multi-material houses in packs likely break.
2. src/vegetation.js redraws the pv_lav* lavender; from the drone camera Provence shows thin dotted rows.
3. src/scans.js: the 'dryrock' scan floats off steep cliffs (it-amalfi s=1700).
4. biomeAt is zero on destination routes, so destinations get no street bounce light.
5. src/places/kit.js: the 'shop' texture reads as shelves; the 'rock' material darkens pale stone; the warm rock photo makes Krabi limestone brownish.
6. src/facades-street.js has no back-row style for bk_old / bk_shopb.
7. places/host.js gives the original scenes no events, so japan&scene=0 (Shonan) has no coast tram. Add an original-design small coastal tram beside the road there.
8. Iceland hill scene: dark boulders look like molehills (fewer, smaller, lighter).
9. A sharp terrain change between route segments can show as a huge wall from 700 m back; and the far riverbank in some destinations is plain and flat.
10. japan and usa scene 0 around s=1734: walkers sink into a porch (src/roadsurface.js about line 32 gives the verge height).`, { label: 'fix:shared', schema: REPORT }),
  () => agent(`${common('content', 'src/signs*.js, assets/signs/, tools/*signs*, src/props*.js, src/places/americas.js, src/places/europe-north.js, src/places/southasia-mideast.js, src/places/vietnam.js', 'wip/reports/content-faults.md')}
Another helper is editing shared engine, world, vegetation and facade code at the same time.

Task: earlier audits reported these faults. Fix each and confirm by screenshot.
1. Remove roadside billboards from the Europe coast and hill scenes and from rural Iceland.
2. Mexico, Brazil and Peru road signs fall back to the European (Vienna) forms; give them the forms those countries really use.
3. us-newyork: the far shore seen from the bridge is a bare flat tan strip (its range vegetation colour '#5a4a2e' reads brown; try a dark green such as '#3a4a34' and add low buildings or trees). br-rio paragliders read as dark specks.
4. gb-highlands: vegetated moorland mountain ranges should have no trees (trees: 0).
5. tr-istanbul skyline needs roofs: 'pitched'. in-agra near s=4962 a gardener is sunk 0.35 m into the ground. A few stools sit on the kerb.
6. vn-dalat greenhouses are all identical.
7. On the Mediterranean (europe) coast scene there is an unidentified brown object on the road shoulder: find what it is and remove or fix it (report it if it is not in your files).`, { label: 'fix:content', schema: REPORT }),
  () => agent(`${common('readme', 'README.md and CREDITS.md (new)', null)}

Task: write README.md in Vietnamese for a non-programmer: what the game is, how to open it (just open index.html in a recent desktop browser), controls actually present in the UI (read the code), the list of destinations by country (from src/places), weather and times, vehicles, how to rebuild (npm install, node build.js), and honest limits (frame rate on real graphics hardware not measured; music not reviewed by ear). Write CREDITS.md listing every third-party asset that ships inside index.html with source and licence: textures, sky HDRs, 3D models, photo scans, fonts, libraries. Verify each against tools/fetch-*.mjs, tools/process-*.mjs, assets/, licence files and wip/reports; anything whose origin or licence you cannot establish goes in sharedFaults, not in the file as a guess. No personal data, no model names.`, { label: 'docs:readme', schema: REPORT }),
])

phase('Smoothness')
const perf = await agent(`${common('perf', 'all of src/ and build.js (you are the only one editing now)', 'wip/reports/perf.md')}

Task: the user asked for the game to be very smooth. Find and fix the real costs without making anything look worse. Measure first, with a script, on heavy places (vn-saigon, us-newyork, kr-seoul, cz-prague, ae-dubai, japan&scene=1, ch-lauterbrunnen): main-pass triangles and draw calls (aim at no more than about 1.5 million triangles), JavaScript long tasks while driving and when a chunk or a new destination is built, time from opening the file to first frame (it is about 54 MB, so decode only what the current place needs), and memory or geometry growth across several destination transitions (dispose what is left behind). Check the adaptive quality setting really lowers cost when frames are slow. This machine renders in software, so compare before and after rather than trusting absolute frame times. Say what you measured and what stayed unmeasured.`, { label: 'perf:smooth', schema: REPORT })

phase('Click-through')
const SWEEPS = [
  { job: 'sweep-a', files: 'src/places/vietnam.js, src/places/example.js', places: 'the twelve original scenes, vn-halong vn-sapa vn-danang vn-saigon vn-dalat vn-haivan vn-hoian', extra: 'Also click through the interface as a player would (write a small Playwright script): open the file with no parameters, start, open the chooser, pick a destination, change vehicle, weather, time of day and camera, toggle music and any other control; every control must work with no console error.' },
  { job: 'sweep-b', files: 'src/places/asia.js, src/places/europe-north.js, src/places/europe-south.js', places: 'cn-greatwall cn-guilin cn-shanghai kr-seoul th-krabi th-bangkok id-bali sg-marina gb-london gb-highlands nl-tulips no-fjord ch-lauterbrunnen cz-prague it-amalfi it-toscana gr-santorini fr-provence pt-lisboa hr-dalmacija es-barcelona', extra: 'Also let two routes run past their end (start with s near the route length) and check the automatic change to the next destination is smooth and error free.' },
  { job: 'sweep-c', files: 'src/places/southasia-mideast.js, src/places/americas.js, src/places/africa-oceania.js', places: 'in-agra in-jaipur in-kerala np-pokhara tr-cappadocia tr-istanbul jo-wadirum ae-dubai cu-havana mx-guanajuato br-rio pe-cusco ca-rockies ar-patagonia us-newyork tz-serengeti eg-cairo ma-marrakech za-capetown au-sydney nz-southisland au-uluru pf-borabora', extra: 'Also try a few weather and time combinations (rain at night, snow, fog at dawn) in different places.' },
]
const sweeps = await parallel(SWEEPS.map(s => () => agent(`${common(s.job, s.files, `wip/reports/${s.job}.md`)}
Two other helpers are sweeping other places at the same time.

Task: final check before the file goes to the user. Visit every one of these at a mid-route point with cam=1 and collect console errors: ${s.places}. Review one shot of each on contact sheets, including whether road signs read correctly. Fix console errors and blatant faults (something on the road, floating, buried, black or blank surfaces, a missing landmark) in your files, then re-shoot those. ${s.extra}`, { label: `check:${s.job}`, schema: REPORT })))

phase('Last fixes')
const open = [...first, perf, ...sweeps].filter(Boolean).flatMap(r => r.sharedFaults || [])
let last = null
if (open.length) {
  last = await agent(`${common('last', 'all of src/, README.md and CREDITS.md (you are the only one editing now)', 'wip/reports/last-fixes.md')}

Task: these faults were reported by other helpers as outside their files. Some may already be fixed. Check each, fix the ones a player would notice (and any licence or attribution gap), skip and list the trivial or unconfirmable ones, then confirm the game builds and the affected places show no console errors.
${open.map((f, i) => `${i + 1}. ${f}`).join('\n')}`, { label: 'fix:last', schema: REPORT })
}

return { first: first.map(r => r && r.summary), perf: perf && perf.summary, sweeps: sweeps.map(r => r && r.summary), open, last }
