# hero af5c12

## summary

The new road and verge module is written and copied into the repo, but nothing imports it yet: the game only changes once the wiring patch is applied. I applied the patch to a copy of the current tree; it applies cleanly and builds, and integrated screenshots show no shader errors.

What it draws:
- **Asphalt:** anti-tiled scanned surface, wheel tracks, drip and oil stains, repair patches, sealed cracks, alligator cracking, lane joints, and manhole and valve covers.
- **Markings:** analytic worn paint with per-country conventions. These include Japan's left-hand traffic, orange centre line and warning diamonds, French dashed edge lines and US rumble strips. Towns have zebra crossings, stop lines and lane arrows.
- **Road studs:** reflective, and glint at night.
- **Towns:** gutters, drain grates, kerbs with joints (some painted in the US), and region-specific paving, including Japan's yellow tactile strip.
- **Country:** ragged asphalt edge, gravel shoulder, Japan's covered side ditch, turf and grass tufts, pebbles, and leaf, petal or sand litter.

All 12 region and scenery combinations were viewed at least once during development. Chunk build took a median of 0.6 to 2.5 ms (max about 10 ms) and one-off map generation 150 to 180 ms. Those timings were taken before the last small shader and instance-order edits. GPU frame rate was not measured, since rendering here is software only.

## files

[
 "/home/user/TestCarr/src/roadsurface.js",
 "/home/user/TestCarr/src/textures.js",
 "/home/user/TestCarr/assets/road/asphalt_d.jpg",
 "/home/user/TestCarr/assets/road/asphalt_n.jpg",
 "/home/user/TestCarr/assets/road/gravel_d.jpg",
 "/home/user/TestCarr/assets/road/gravel_n.jpg",
 "/home/user/TestCarr/assets/road/concrete_d.jpg",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/wiring.patch"
]

## integration

**Apply the wiring:** `cd /home/user/TestCarr && git apply /tmp/claude-0/s/589719084790/scratchpad/roadsurface/wiring.patch`. It touches only `src/world.js` and `src/weather.js`. If either file has changed since, make these edits by hand.

**`src/world.js`**
1. Import `{ createRoadSurface, lift }` from `./roadsurface.js` and drop `roadTexture` from the textures import.
2. In `build()`: set `surface = createRoadSurface()` and `M.road = surface.road`. Delete the `asphalt`, `roads` and `asphaltNor/Rough.repeat` lines.
3. In `buildChunk`, replace the road `addMesh(ribbon(..., M.road))` with `const paved = surface.chunk({ k, s0, length: CHUNK })`. Then add `paved.meshes` to `group`, `paved.owned` to `owned` and `paved.detail` to `detail`. Keep the ground ribbon.
4. `surfaceY` returns its old value `+ (Math.abs(d) > ROAD_HALF ? lift(s) : 0)`.
5. In `put`, return early for names matching `/^(grass|fern|lupine|poppy|daisy|yellow)/` when `lift(s) > 0.15 && Math.abs(d) < 26.2`. Skip `bush` shrubs under the same condition.
6. Skip the delineator posts when `lift(s) > 0.15`.
7. Pass `roadY: (s) => roadY(s) + lift(s)` to `structures.populate`.
8. Lamp pool: `y: roadY(s) + 0.04 + lift(s) * 0.17`, otherwise the paving hides it.
9. `reset()`: delete the three `M.road.map` lines.
10. `setNight`: replace the `M.road.normalScale` line with `surface.setNight(n)`. Keep the `metalness` line.
11. Keep `weatherize(o.material, o.material === M.road)` unchanged.

**`src/weather.js`**, `WX_ROAD`: replace the four fixed `wxTrack` lines (u = .17, .33, .67, .83, which fall in the wrong places on four lanes) with:
`float wxLane = clamp(floor(wxR.x / 3.5), 0., 3.) * 3.5 + 1.75;`
`wxTrack = 1. - smoothstep(.25, .6, abs(abs(wxR.x - wxLane) - .85));`

**API for other helpers** (from `src/roadsurface.js`):
- `createRoadSurface()` returns `{ road, materials, chunk, setNight }`.
- `cityBlend(s)`, `lift(s)`, `walkY(s, d)`, `crossingsBetween(s0, s1)`.
- `KERB_D = 7`, `PAVEMENT_Y = 0.075`, `PAVEMENT_D = 26`.

**Placing things in towns:** people, props and parked vehicles beyond |d| = 7 should use `walkY(s, d)`, since the pavement top is `roadY + 0.075`. The kerb face is at |d| = 7 and the gutter is at 6.6 to 7.0.

Nothing needs changing in `assets.js` or `build.js`; the module imports its own JPGs through the existing dataurl loader.

## licences

All photo textures are from Poly Haven under CC0 1.0, resized and re-encoded, about 0.8 MB in total:
- `asphalt_pit_lane` (Dimitrios Savva): `asphalt_d.jpg`, `asphalt_n.jpg`
- `gravel_floor_02` (Jenelle van Heerden, Dimitrios Savva): `gravel_d.jpg`, `gravel_n.jpg`
- `concrete_floor_worn_001` (Dimitrios Savva, Rico Cilliers): `concrete_d.jpg`

Everything else (wear map, manhole covers, noise, markings, stud, pebble and grass geometry) is generated in code, with no brands or text. The raw downloads are in `/home/user/TestCarr/.cache/roadsurface/`.

## open_issues

1. **Not wired in yet:** the patch above must be applied. Nothing is committed.
2. **Wet road brightness:** in rain under an overcast sky the road can read almost white at grazing angles. That comes from the wet roughness in `weather.js`; raising it slightly would help.
3. **`src/places/engine.js`:** it draws its own road texture and kerbs, so those extra places do not get this surface. The 12 region and scenery maps do.
4. **Performance on real hardware:** unmeasured. The road shader takes roughly 15 to 20 texture samples per pixel, and near chunks add pebbles and grass tufts. Check frame rate on a mid-range GPU, especially in the low-power mode.
5. **Scenery transitions:** in the cycling mode, kerb and paving rise out of the verge over roughly 70 m. I tuned that after the last transition screenshot and did not look at it mid-rise again.
6. **Texture loading:** the textures decode asynchronously from data URLs, so the first frame or two could show the surfaces untextured behind the start screen.
7. **`roadTexture` and `facadeTextures`:** both are still exported by `textures.js` so the unpatched build keeps working. They are unused after the patch and can be deleted.

## screenshots

[
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/r4/eu_city.png",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/r4/jp_city.png",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/r6/jp_top.png",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/r9/is_city.png",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/r3/us_canyon.png",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/r3/jp_lids.png",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/r2/eu_edge.png",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/r9/is_hills.png",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/i1/jp_hills.png",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/i3/usa_coast.png",
 "/tmp/claude-0/s/589719084790/scratchpad/roadsurface/view/i2/us_city_night.png"
]