# Smooth "Đẹp" on the M1 Pro, and memory

Everything here was measured with software WebGL on a 4-core VM. **No real GPU was used, so no frame
rate on the M1 Pro is known.** Press `P` while driving (the in-game measurement) on the player's machine
to get it: the report now lists the screen's refresh rate, late frames, render size and MSAA.

## What "Đẹp" does now (content unchanged)
- **Resolution only gives way.** A governor moves the 3D scene's resolution, never the content. Ceiling:
  3.7 M scene pixels, at most 1.75 per CSS pixel. Floor: 1.2 per CSS pixel on Retina (density 1.5 or more),
  0.75 on 1x screens. On a large Retina window (over about 1.86 M CSS pixels) the floor comes down, to 85% of
  the density the pixel budget allows, never below 40% of the canvas density (0.8 on a 2x screen):
  1.14 at 1920x1080 @2, 0.86 at 2560x1440 @2.

  | window (CSS, density) | scene pixels before (fixed) | now |
  |---|---|---|
  | 1512x860 @2 (14") | 3.98 M | 1.87 – 3.67 M |
  | 1728x1000 @2 (16") | 5.29 M | 2.49 – 3.68 M |
  | 1512x982 @2 (full screen) | 4.55 M | 2.14 – 3.71 M |

- **Canvas at the screen's own density (2x)**; the last pass scales up with contrast-adaptive sharpening.
- **One last pass** (`src/post.js`) instead of OutputPass + grade; it also adds the bloom, so the
  multisampled scene is resolved once, not twice. Bloom keeps one size when the resolution moves.
- **2x MSAA** on Retina at every render resolution, also when the governor lowers it; on other screens 4x
  below 1.35 scene pixels per CSS pixel and 2x from there up. Palm fronds compared side by side: no worse
  than before.
- **Steady 60** on a 120 Hz screen (Đẹp and Tự động; Mượt runs at screen rate). The FPS tag counts
  drawn frames only.
- Sky drawn after the solid scene (only visible pixels are shaded); shadow box moves in whole texels;
  rain streak width follows the render buffer.

## Hitches
Simulated drive, 1.5 m per call, 2.4 km, longest single call (`scratchpad .../perf/drive.cjs`):

| | set pieces before | after | stretches: calls over 33 ms before | after |
|---|---|---|---|---|
| Prague | 344 ms | 4 ms | 0 | 1 |
| Shanghai | 97 ms | 3 ms | 0 | 0 |
| Guanajuato | 112 ms | 12 ms | 0 | 0 |
| Tokyo (built-in) | – | – | 1 | 0 |
| New York (built-in) | – | – | 15 | 5 |
| Paris (built-in) | – | – | 0 | 1 |

- Set pieces of a route are now built behind the loading map (one a frame, at most 120 MB held, freed on
  leaving). Loading takes longer by the time they take (about 1 s of JavaScript in Prague here).
- Stretches are built a stage per frame while driving, and their new shaders compiled before they show
  (set pieces too). A destination's `populate` is still one piece (up to 18 ms in Prague).
- The car's mirror probe is primed behind the map, so its shader change no longer lands mid-drive.

## Draw calls and triangles
Same view, all passes of a drawn frame averaged over four (`perf/count.cjs`). "Control" is the current tree
(other helpers' content changes included) with this work's files put back to HEAD, so the last two columns
show this work's own effect: none beyond traffic noise. Stretch geometry in Prague is identical
(1162 k in both, `perf/cover.cjs`).

| view | HEAD: calls / k triangles | control | final |
|---|---|---|---|
| Miami s=1200 | 546 / 1188 | 535 / 1172 | 546 / 1199 |
| Prague s=1500 | 634 / 1738 | 644 / 1945 | 645 / 1954 |
| Hội An s=1500 | 425 / 1336 | 443 / 1390 | 425 / 1382 |
| Santorini s=2400 | 532 / 1193 | 506 / 1198 | 494 / 1192 |

Screenshots before/after from the same cameras (Miami day and rain at night, Tokyo night, Santorini,
Prague) are in the scratch folder `r4/smooth/shots/`.

## Memory
One page taken through all 51 pack destinations (`mem/sweep.cjs`, same kind of sweep as before):

| renderer process | before | after |
|---|---|---|
| start | 1103 MB | 1107 MB |
| peak | 4682 MB (48th) | 1464 MB (29th) |
| after the 40th | 3980 MB | 1255 MB |
| ArrayBuffers, peak | 1517 MB | 655 MB |

No console errors in either. **Cause:** crowd casts (about 80 MB each) were freed only when a cast
arrived while still the latest one wanted; changing destination faster than casts load piled them up, and
each pending load held its whole route. Now casts are built one at a time, unwanted ones are skipped or
freed at once. A test with three quick changes still gets its crowd.

## Tests
- `perf/govern.test.mjs` (made-up timings, no browser): 17 checks of the budget, governor and 60 pacing
  pass (hitches do not lower resolution, a 30 Hz screen is not chased, it recovers when load goes).

## Not done / still weak
- Draw calls are unchanged (houses are many instanced meshes; merging them touches people, lighting and
  planting code).
- A few materials shared by instanced and plain meshes make three.js recompute a program key about ten
  times a frame in cities (small cost; needs changes in set-piece code).
- At start-up the crowd still arrives a moment after the first view, as before.
