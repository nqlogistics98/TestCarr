# Performance pass (smoothness)

All numbers come from a software-rendered 4-core VM, so only before/after comparisons mean anything.
Scripts (not in the repo): `/tmp/claude-0/s/589719084790/scratchpad/r3/perf/` (`measure.cjs` per-pass
triangles, CPU per frame, long tasks, CPU profile; `trans.cjs` memory across journeys; `load.cjs`, `auto.cjs`).
`DEBUG=1 OUT=x.html node build.js` now builds unminified, for readable profiles.

## Measured first
- Main pass under 1.5 M triangles in 51 of 57 places. Over: Serengeti 2.53 M (wildebeest), Tuscany 1.66,
  New Zealand 1.65 (lupins), Cappadocia 1.59 (grass), Guanajuato 1.57, Guilin 1.54. Draw calls at most ~580 (Prague).
- JavaScript per frame while driving 4-7 ms median; spikes 20-60 ms when a stretch was built (world build,
  crowd placement and first upload all in one frame). "Long tasks" seen at first were software GPU time.
- Memory steady over repeated journeys (no leak). Heap 430-570 MB.
- Adaptive quality was wired and working, but rain/snow/leaf counts ignored it and so did the destinations' plants.

## Done
- Crowds: placed a few ms per frame after a stretch is built, not in the same frame (`people.js`).
- A new stretch is first drawn one frame after it is built (`world.js`). Scans field sampling yields.
- Worst frame: Tokyo scene 46 -> 33 ms, Prague 43 -> 23 ms.
- Serengeti: simple 350-triangle model for the far herds, lighter models for farther standing and walking
  animals, herds culled when off screen. Main 2.53 -> 1.35-1.71 M, shadow 0.75 -> 0.24-0.5, mirror 0.81 -> 0.35-0.64.
- Knee-high plants end (or go light) two stretches ahead; set pieces use light models when far.
  NZ 1.65 -> 1.16 M, Cappadocia 1.59 -> 1.38, Tuscany 1.66 -> 1.43.
- Quality tiers: particles, mist/dust banks and destination plants now scale down; car mirror renewed less
  often on the middle tier. Saigon low tiers: main 1.11 -> 0.87 M, mirror 0.57 -> 0 M; live test with
  simulated slow frames stepped high -> low (1120x630 -> 800x450) and recovered resolution afterwards.
- Loading: built-in rock/cliff models made on first use, leaf-atlas mipmaps faster (byte-identical),
  shore water made only for the four built-in regions, shader log checks only in tests/`?debug`.
  Open -> first frame: Prague 7.4 -> 6.9 s, Miami and Santorini unchanged at about 6.3 and 5.8 s (stubbed
  draws, 2 runs each; earlier gains on Miami went to the atlas priming).
- Upload hitch: the scanned-plant atlases (4096x3072) reached the card a few seconds into a drive, and the
  crowd atlas after arrival. Now sent up behind the start screen or the world map. Santorini worst frame
  253 -> 19 ms (software).
- Before/after screenshots of the changed places look the same. Sweep of all 57 places: no console errors;
  main pass over 1.5 M only Serengeti 1.71, Guanajuato 1.57, Guilin 1.51.

## Still weak / not measured
- No real GPU or phone: true frame rate, fill cost (MSAA, bloom, pixel ratio) and upload stalls unmeasured.
- Serengeti at a double migration is still ~1.7 M; Guanajuato ~1.55 M.
- A stretch build is still one 10-25 ms piece (built-in cities most); a few set pieces are one-off 30-70 ms
  (Shanghai Broadway-style street 65 ms, horses in Prague, lupins in NZ). Splitting them means making
  the builders incremental.
- If Start is clicked within a second of becoming available, the crowd atlas still uploads on the move
  (~50 ms once).
- Draw calls unchanged (up to ~580 in Prague).
- Loading is dominated by shader compiling, tree and leaf-atlas generation, and parsing the 54 MB file.
- The car's mirror still draws about half a main pass every second frame on the top tier.
- Not measured: night and storms frame time, weather changes (full sky photo upload), world-map flight,
  garage turntable, hour-long sessions.
- Seen once in a baseline shot (US canyon, s=1500): the car roof rendered white. Not reproduced; possibly
  the mirror probe.
