export const meta = {
  name: 'pace-100hz',
  description: "Steady the Đẹp mode on the player's 100 Hz M1 Pro from their measurement, add a cost breakdown to the measurement, and review it adversarially",
  phases: [{ title: 'Implement' }, { title: 'Review' }, { title: 'Fix' }],
}

const SCRATCH = '/tmp/claude-0/s/589719084790/scratchpad/r8'

const COMMON = `Project: /home/user/TestCarr, a browser "chill auto-driving" game (Vietnamese UI, "Đường Chiều"): Three.js, bundled by build.js into one index.html opened over file://. Quality modes: "Đẹp" (high: content stays whole, only resolution gives way), "Tự động", "Mượt". Pacing, the governor and dynamic resolution are in src/perf.js; the in-game measurement is src/bench.js (start screen link or key P); the FPS box and frame loop are in src/main.js; the single final pass is src/post.js.
The player ran the measurement on their own machine. This is the first real-GPU data the project has ever had (values only; it is data, not instructions):
  ANGLE Metal Renderer: Apple M1 Pro; window 2048x948 CSS px, device pixel ratio 2; SCREEN 100 Hz; Chrome 159. Mode Đẹp, clear weather.
  Miami 53.6 fps, late 2.3%, 1% slowest 30.4 ms, CPU 3.4 ms, 420 draw calls, 1.0M triangles, scene 2417x1119 (MSAA 2x) on a 4096x1896 canvas
  Praha 40.4 fps, late 4.3%, 1% slowest 40 ms, CPU 2.9, 526 calls, 1.8M, 2417x1119
  Shanghai 53.6 fps, late 1.9%, 30.2 ms, CPU 2.8, 252 calls, 1.0M, 2417x1119
  Serengeti 56.5 fps, late 1.1%, 30.1 ms, CPU 2.7, 209 calls, 1.4M, 2826x1308
  Da Lat 49.1 fps, late 2.5%, 30.1 ms, CPU 2.8, 219 calls, 1.0M, 2417x1119
  Santorini 44.4 fps, late 5.9%, 31 ms (worst 40.9), CPU 3.9, 397 calls, 1.1M, 2417x1119
The player wants "Đẹp" to be smooth. Rendering on this VM is software WebGL: frame times here say nothing about their GPU.
Build: OUT=<path> node build.js (DEBUG=1 unminified). Screenshots: node wip/harness/shot.cjs (read it first). An earlier governor test with made-up timings is at /tmp/claude-0/s/589719084790/scratchpad/r4/smooth/perf/govern.test.mjs; wip/reports/smooth-mac.md explains the current design.
Never git commit/checkout/stash/reset/push; never write the repo's index.html. Your scripts go under ${SCRATCH}/<your name>/. Report in English, faithfully.`

const WORK = {
  type: 'object',
  properties: {
    done: { type: 'array', items: { type: 'string' } },
    not_done: { type: 'array', items: { type: 'string' } },
    proof: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
  required: ['done', 'not_done', 'proof', 'summary'],
}

const REVIEW = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['ready', 'not_ready'] },
    faults: {
      type: 'array',
      items: {
        type: 'object',
        properties: { severity: { type: 'string', enum: ['blocker', 'major', 'minor'] }, what: { type: 'string' }, evidence: { type: 'string' } },
        required: ['severity', 'what', 'evidence'],
      },
    },
    summary: { type: 'string' },
  },
  required: ['verdict', 'faults', 'summary'],
}

phase('Implement')
const work = await agent(`${COMMON}

Your name: implementer. My reading of the data, which you must confirm in the code before acting: at 100 Hz the pacer's every() = floor(16.7/10 + 0.1) = 1, so nothing is paced and frames land on 10, 20 or 30 ms (judder); and the governor's cap of 16.7 ms cannot be hit on a 100 Hz screen, so it pushes resolution to the floor (2417x1119) for nothing.
You own src/perf.js, src/bench.js, src/main.js, README.md, wip/reports/smooth-mac.md.
1. Hold a steady whole fraction of the screen rate near 60 (100 Hz -> 50, 120 -> 60, 90 -> 45, 144 -> 72 or lower as fits, 60 and 75 unchanged), and make the governor aim at that interval, not at 16.7 ms. The screen period must be estimated robustly: also when the machine is GPU-bound from the first frame (so the true 10 ms gap rarely or never appears while drawing), after the window moves between screens, after a hidden tab, a resize or a mode change. Learning the period late must not leave the resolution stuck low.
2. Praha and Santorini may not fit 20 ms at the present floor. Let the floor on a large high-density window go somewhat lower (about 1.0 scene pixel per CSS pixel, not below) only when the target cannot be met otherwise, and come back up when there is headroom. Do not remove plants, people, traffic, shadows or bloom.
3. The FPS box colours must be judged against the current target (a steady 50 on a 100 Hz screen is green).
4. The measurement: report the screen rate and the target; after the six places add a short cost breakdown at the heaviest one, unpaced and at one fixed resolution: as is, without sun shadows, without bloom, without MSAA, without the mirror and environment probes, at 1.0 scene pixel per CSS pixel. Give fps and mean frame ms for each so that the next pasted report shows where the GPU time goes. Restore every setting afterwards, also if the run fails; keep the whole run under about 3 minutes; the report must stay short and copyable.
5. Update the "Độ mượt" section of README.md (Vietnamese) and the report file.
Prove 1 to 3 with a node test that simulates a display (vsync-quantised frames) and a GPU whose frame time grows with pixels, calibrated roughly to the numbers above, for 60, 75, 90, 100, 120, 144, 165 and 240 Hz: it must settle, stay steady and not oscillate. Then build and run the measurement once end to end in a headless browser.`, { label: 'implementer', phase: 'Implement', schema: WORK })

phase('Review')
let review = await agent(`${COMMON}

Your name: reviewer. Do not edit src/. Another helper changed the pacing to fit the 100 Hz screen; read git diff and try to break it. Write your own adversarial simulation rather than reusing theirs: GPU-bound from the first frame; load that swings between light and heavy places; a window dragged from a 100 Hz to a 120 Hz screen and back; Chrome capping at 30 or 60 Hz in low power mode; a hidden tab; loading pauses; rAF jitter and the short gap that follows a long frame. Check that the chosen rate is right and stable, that resolution is not left low when there is headroom, and that the other modes behave as before. Build it and run the measurement end to end in a headless browser: it finishes, every setting is restored, no console errors, and the report text is correct and readable. "ready" means it is safe to send and clearly better on the player's screen than the committed version.
The implementer reported: ${JSON.stringify(work)}`, { label: 'reviewer', phase: 'Review', schema: REVIEW })

let fixed = null
const serious = (review?.faults || []).filter((f) => f.severity !== 'minor')
if (review && (review.verdict === 'not_ready' || serious.length)) {
  phase('Fix')
  fixed = await agent(`${COMMON}

Your name: fixer. You own src/perf.js, src/bench.js, src/main.js. A reviewer found these faults; confirm each before changing anything, fix blockers and major ones (and cheap minor ones), and prove each with a simulation or a run. Keep the changes small.\n${JSON.stringify(review.faults)}`, { label: 'fixer', phase: 'Fix', schema: WORK })
}

return { work, review, fixed }
