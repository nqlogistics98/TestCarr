export const meta = {
  name: 'finish-after-quota',
  description: 'Finish what the usage limit cut off (roadside, the twelve original scenes, every destination pack, people, far mountains), three helpers at a time and sparing quota',
  phases: [
    { title: 'Roadside and original scenes' },
    { title: 'Destinations' },
    { title: 'People and far landscape' },
  ],
}

const ROOT = '/home/user/TestCarr'
const SCRATCH = '/tmp/claude-0/s/589719084790/scratchpad'

const common = (job, files, report) => `You are finishing part of a browser driving game, "Đường Chiều": chill self-driving through real places with music, built with Three.js into one self-contained index.html. Repository: ${ROOT} (branch already checked out; do not commit, push or open a pull request - the lead does that). The user wants it to look real and very high quality, never toy-like or patchy, and each place true to its own country and culture, with nothing generic that does not belong there.

Build: OUT=${SCRATCH}/r2/${job}/game.html node build.js (never build over index.html).
Screenshots: node wip/harness/shot.cjs <game.html> <outDir> '[["name","place=vn-dalat&s=1500&wx=spring&time=3&cam=1"]]' 9000 640 360 (software WebGL, 15-90 s a shot; it waits for one of 3 shared render slots).
Contact sheet: node wip/harness/montage.cjs out.jpg a.png b.png ...
Original twelve scenes: ?map=usa|europe|japan|iceland&scene=0|1|2&s=<metres>. time: 0 sunset, 1 night, 2 dawn, 3 day, 4 dusk.
Reference photos: .cache/refs/<id>/sheet.jpg. They are real photographs for looking at only: never embed, trace or copy them into the game. No real brands, logos, trademarks, real people's likeness or copies of specific car models.

Your files: ${files}. Other helpers are editing other files in this same working tree right now, so edit only yours and describe anything that lives elsewhere in your report. A build that fails because of a file that is not yours is probably someone mid-edit: wait a minute and retry. A previous helper on this job was stopped by a usage limit part way; its edits are already in the tree (git diff a8f43aa -- <your files> shows them). Do not redo finished work: look at the current state and carry on.

Usage quota is tight, so be economical without lowering quality: grep and read the parts of big files you need, not whole files; batch shots into one shot.cjs call run in the foreground with a long timeout instead of polling; review shots as one contact sheet; about 4 views before and after per place; fix first the faults a driver would actually notice. Keep ${report} up to date after each place (checked, fixed, still weak) so nothing is lost if you are cut off. End with a reply of at most 150 words.`

const pack = (name, files, task) => ({
  label: `audit:${name}`,
  phase: 'Destinations',
  prompt: `${common(name, files, `wip/reports/places-${name}.md`)}

Task: audit every place in your pack by screenshot and against its reference photos, then fix what does not match the real place or looks fake: landmarks, house and roof shapes, ground and vegetation colour, people and vehicles, things floating, buried or on the carriageway, flat blank walls, identical copies in a row, console errors. Run node src/places/check.mjs on your pack at the end. ${task}`,
})

const JOBS = [
  {
    label: 'roadside:critic',
    phase: 'Roadside and original scenes',
    prompt: `${common('roadside', 'src/scans.js, src/scans-places.js, assets/scans/, tools/fetch-scans.mjs, tools/process-scans.mjs, src/world.js, src/places/engine.js, src/ground-cover.js, src/ground.js, src/vegetation.js', 'wip/reports/scans.md')}

Task: the user has said twice that the land on both sides still looks fake. CC0 photo-scanned plants and rocks (src/scans.js) have just been wired in and nobody has criticised them yet. Look at the roadside in very different places (vn-dalat s=1500, cn-greatwall s=1200, map=usa&scene=2 s=600, map=japan&scene=2 s=900, gb-highlands, vn-sapa s=1500, au-uluru, ch-lauterbrunnen): floating or buried pieces, wrong species for the country or climate, repetition, hard edges, flat brown soil (Da Lat verges read dry brown), polygon-blob foliage (leaves and fruit on the Great Wall), frame cost (keep a view under about 1.5 million triangles and no hitch while a chunk is built). Fix them. Record source and licence of every scan in the report for the README. Finally render four 960x540 views into ${SCRATCH}/r2/roadside/after named dalat.png, wall.png, usmt.png, japan.png: vn-dalat s=1500, cn-greatwall s=1200, map=usa&scene=2 s=600, map=japan&scene=2 s=900, each with wx=spring&time=3&cam=1.`,
  },
  {
    label: 'audit:original-scenes',
    phase: 'Roadside and original scenes',
    prompt: `${common('builtin', 'src/structures.js, src/facades*.js, src/regions.js, src/road.js, src/roadsurface.js, src/water.js, src/wonders*.js, src/props*.js, src/parking.js', 'wip/reports/builtin.md')}

Task: compare each of the twelve original scenes with its reference photos (usa-miami, usa-city, usa-canyon, europe-med, europe-paris and europe-paris-street, europe-alps, japan-shonan-road, japan-tokyo, japan-fuji, iceland-blacksand, iceland-reykjavik, iceland-highland) and fix what looks fake or wrong. The user complained that buildings look stiff and unreal. In usa-city ignore the disaster photo in the sheet. If wonders-water.js still draws stick figures, replace them with the people library.`,
  },
  pack('americas', 'src/places/americas.js', 'Places: cu-havana mx-guanajuato br-rio pe-cusco ca-rockies ar-patagonia us-newyork. Nobody has audited this pack yet.'),
  pack('europe-south', 'src/places/europe-south.js', 'Places: it-amalfi it-toscana gr-santorini fr-provence pt-lisboa hr-dalmacija es-barcelona. Nobody has audited this pack yet. it-amalfi logs unknown part "am_gozzo-1".'),
  pack('vietnam', 'src/places/vietnam.js, src/places/example.js', 'Places: vn-halong vn-sapa vn-danang vn-saigon vn-dalat (also sheet vn-dalat-hills) vn-haivan vn-hoian. Known faults: vn-sapa a dark boulder over the road at top left around s=1500 and a palm in mountain forest; vn-hoian house fronts are one design in different yellows.'),
  pack('asia', 'src/places/asia.js', 'Places: cn-greatwall cn-guilin cn-shanghai kr-seoul th-krabi th-bangkok id-bali sg-marina (some places have several sheets: cn-greatwall-autumn, cn-shanghai-bund, cn-shanghai-pudong, cn-yangshuo-town, cn-cormorant). A console error was once seen in sg-marina: check it.'),
  pack('africa-oceania', 'src/places/africa-oceania.js', 'Places: tz-serengeti eg-cairo ma-marrakech za-capetown au-sydney nz-southisland au-uluru pf-borabora. The previous helper was in the middle of a new Sphinx and of the Sydney fixes (far shores, The Rocks, towers, gardens, Bondi, Norfolk pines).'),
  {
    label: 'finish:far-landscape',
    phase: 'People and far landscape',
    prompt: `${common('backdrop', 'src/backdrop.js, src/sky.js, src/celestial.js', 'wip/reports/backdrop.md')}

Task: finish the far mountains and skylines. The previous helper had greatly improved the landforms and was fixing: distant city windows glowing like solid orange boxes at night, snow couloirs looking like dripping paint, swirly marble strata on mesas, slightly clumpy forest; then weather and times of day. Also check the flat brown or white tower skyline behind towns in the destinations.`,
  },
  pack('southasia-mideast', 'src/places/southasia-mideast.js', 'Places: in-agra in-jaipur in-kerala np-pokhara tr-cappadocia tr-istanbul jo-wadirum ae-dubai. The previous helper had worked through part of this pack.'),
  {
    label: 'finish:people',
    phase: 'People and far landscape',
    prompt: `${common('people', 'src/people*.js', 'wip/reports/people.md')}

Task: finish giving every destination the right local people (clothes, activities, props) true to that country, with nobody floating, sunk into the ground or standing on the carriageway. The previous helper had written new garments and was about to render them and the boat figures and to run a numeric audit for floating and road-standing people. Faults that need a pack file changed: report them with the exact place and line.`,
  },
]

const results = []
let next = 0
async function lane() {
  while (next < JOBS.length) {
    const job = JOBS[next++]
    const report = await agent(job.prompt, { label: job.label, phase: job.phase })
    log(`${job.label}: ${report ? 'finished' : 'no result'}`)
    results.push({ job: job.label, report })
  }
}
await parallel([lane, lane, lane])
return results
