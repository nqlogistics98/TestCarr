# hero a9d57c

## verdict

Not acceptable yet: needs another pass. By day and at sunset, the front three-quarter view reads well (clear-coat highlights, see-through glass with a visible driver, good static wheels). While driving it breaks down: tail lamps and body twitch with frame-timing noise, the headlights barely light the road, spinning wheels become dark discs, and two cameras are unusable (roadside pass-by, and the drone at torii gates).

How I tested: a snapshot of b22f9f5 with the author's car.js, camera.js, assets and wiring patch (fill light x8), plus test hooks in my copy only. Software rendering at 960x540 with no page errors; frame rate not measured. I changed no repo source files. All screenshots are in /tmp/claude-0/s/589719084790/scratchpad/crit-herocar/shots/ (S/ below); simulation and test scripts are in the parent folder.

## findings

[
 {
  "severity": "critical",
  "title": "Tail/brake lamps flicker and the body twitches at constant speed on real hardware",
  "detail": "src/car.js step() derives speed and acceleration from performance.now() at render time, but the position was advanced with main.js's rAF dt. accel is about 8*(estimated - smoothed speed) and brake fires below -2.5, so under 1 ms of timing noise triggers it at 60 fps. Software screenshots cannot show this because both dt values clamp at 0.05.\n\nIn-game test with emulated 60 Hz rAF and a jittered clock (crit-herocar/brake.cjs), dry day, constant speed, steady tail emissive should be 0.45:\n- 1 ms jitter: 0.58 to 1.32, reversing direction on 29 of 51 frames.\n- 3 ms jitter: 0.96 to 1.53.\n\nA copy of the same maths in Node (sim/brake.cjs, sim/pitch.cjs):\n- 0.5 ms jitter: brake lit 64% of frames, about 5 flashes/s.\n- A 30 ms hitch (chunk build, probe PMREM): body pitches up to 1.2 deg, about 5.7 cm of bumper travel while the wheels stay put.\n\nThis is already live, because the live main.js calls the new makeCar.",
  "fix_hint": "Do not differentiate wall-clock time. Add hero.drive(dt, speed, yawRate) and call it from main.js with the same dt that moved the car. Light the brake only from setBrake() (or from state.v deceleration low-passed over at least 0.3 s). Drive body pitch and roll from the same clean values."
 },
 {
  "severity": "high",
  "title": "Headlights barely light the road, verge or scenery at night",
  "detail": "A/B with the spot colour set to black, Europe mountains night with no street lamps (map=europe&scene=2&time=1). Mean road brightness on a 0-255 scale:\n- 8-15 m ahead: 51 with the beam, 32 without.\n- 20-35 m ahead: 56 with, 46 without.\n- Verge: 26.2 with, 26.1 without.\n\nFrom above, the beam is a faint wedge about 3 m wide and 12 m long. Fences, posts, trees and signs get nothing. In the chase view the car appears to drive blind.\n\nScreenshots: S/b_night_beam_on.png, S/b_night_beam_off.png, S/b_night_top.png, S/a_night_headroad.png.",
  "fix_hint": "In beamTexture, widen the azimuth Gaussians (11 to about 22 deg, 25 to about 45 deg). Raise spot.angle to about 0.65 and intensity by 3-4x with a hot spot at 30-50 m, keeping the cut-off so nothing blows out near the car. If that still reads weak on dark asphalt, add a beam term in the road/ground shader and make post reflectors glint."
 },
 {
  "severity": "high",
  "title": "Wheels turn into dark swirling discs whenever the car moves",
  "detail": "Standing still, the alloy with its silver star looks excellent (S/a_day_wheel_still.png). At 26 m/s (S/a_day_wheel_moving.png) the spokes and silver vanish. What remains is a near-black hole with smoky concentric grain, like a vinyl record.\n\nThis is what every side, low, roadside and front view shows: S/a_day_profile.png, S/us_day_side.png, S/b_sunset_profile.png, S/c_roadside_level.png. It is a strong toy-like or missing-wheel cue.",
  "fix_hint": "Cap the blur arc at about 0.3-0.4 rad (currently about 1.2 rad from a 1/55 s exposure) so spokes stay as soft streaks, or cross-fade the disc at partial alpha over the real spokes. Give the disc a brighter, lower-roughness silver and a bright outer lip. Remove the sin() rings and reduce the per-pixel jitter noise."
 },
 {
  "severity": "high",
  "title": "Roadside pass-by camera whip-pans and cuts every 3 seconds",
  "detail": "Frame-by-frame simulation of camera.js (sim/sim.js):\n- Peak pan: 185 deg/s at 17 m/s, about 285-300 deg/s at the default 26 m/s, 440-460 deg/s at 40 m/s.\n- On a near-verge pass the car spans NDC x from -1.42 to +1.23, overflowing the frame by about a third, because the fov spring lags.\n- Each take lasts about 3.2 s.\n- With 'Ven đường' selected that is 93 hard cuts in 5 minutes (104 at fast speed).\n- AUTO mode includes this shot twice in every 12.\n\nThere is no motion blur, so the pan strobes. This is nauseating for a chill game.\n\nRepro: cam=6.",
  "fix_hint": "End the take while the car is still approaching (gap about 10-12 m), or keep a long lens and cap aim angular speed at about 40-60 deg/s. In the chosen mode, spawn the next pass much later (chase in between) so there is not a cut every 3 s. Do not let fov lag behind distance near closest approach."
 },
 {
  "severity": "high",
  "title": "Drone crane flies through torii gates, filling the screen with red",
  "detail": "Japan mountains, Flycam (map=japan&scene=2&cam=3, car at s about 855, camera at s about 840). The high crane sits at 10.2 +/- 1.2 m and the torii beams occupy about 9.4-12.6 m. S/b_torii_drone3.png shows the bottom of the frame as a solid red slab.\n\nThe gate-tunnel chunks (k % 17 == 6 in structures.js) place gates every 5 m for 80 m with beams at 8.2-10.9 m, so the camera would clip through them repeatedly. Obstacle avoidance only looks at vehicles.",
  "fix_hint": "Give CineCamera a list of overhead structures (or a query from structures.js) and cut away or drop before reaching one. Alternatively keep the crane above 14 m, or below 7.5 m with lateral limited to about +/-5 m so it also clears the lamp heads at 7.9 m."
 },
 {
  "severity": "high",
  "title": "Live game is not integrated and the CC BY credit is shown nowhere",
  "detail": "The live src/main.js still only calls makeCar. It has no CineCamera, loadCar await, setWet, reflect or new fill light. It still spins wheels with radius 0.41 (about 6% slip against 0.385) and still adds the sin(t*17) bob. CAR_CREDIT is defined in car.js and used by nothing, so the model's CC BY 4.0 attribution requirement is unmet in the build. The author flagged integration; it remains undone.",
  "fix_hint": "Apply the author's integration steps 1-14 by hand to the current main.js (do not copy merged2/src/main.js over it). Show CAR_CREDIT on the start screen or credits panel. Fix findings 1, 4 and 5 before enabling the new cameras."
 },
 {
  "severity": "medium",
  "title": "Diffuser fins pierce the licence plate; rear details look stuck on",
  "detail": "The two inner strakes (x = +/-0.08, reaching y about 0.30 at z about 1.90) poke through the plate (x +/-0.179, y 0.264-0.366, z 1.884-1.917), as black bars over 'CHIỀU · 26': S/b_plate_close.png, S/z_plate.png, S/b_rain_rear.png.\n\nThe exhaust tips read as two white O-shaped stickers floating on a featureless black void. The black rear panel and light bar look like a flat decal.",
  "fix_hint": "In addDetails(), delete the fins at +/-0.08 or end them below y 0.25. Give the exhausts visible tube depth with a darker, rougher metal and a surround. Give the diffuser enough albedo to show its shape, and give the rear panel some relief or lamp internals."
 },
 {
  "severity": "medium",
  "title": "Rain beads render as black-and-white pixel blocks and the wipers never move",
  "detail": "On the glass the drops are 2x2 black/white squares that read as dirt or dead pixels (S/z_beads.png, S/b_rain_glass.png). On the paint they are tiny specks (S/b_rain_flank.png). The likely cause is that beadNormal takes screen-space derivatives of a pixel-sized dome.\n\nThe three wiper blades stay parked in heavy rain, directly in front of the hood camera (S/b_rain_hood.png). car.js and camera.js contain no wiper animation.",
  "fix_hint": "Compute the bead normal analytically from the 3D sphere centre and fade a drop once its radius is under about 2 px. Use fewer, larger drops with a highlight and some streaking at speed. Put the wipers on a pivot and sweep them when wet > 0.2, with beads cleared in the swept arc."
 },
 {
  "severity": "medium",
  "title": "Nose and lower body still read as a toy shell",
  "detail": "Two black pyramid prongs hang below a smooth, featureless bumper with a flat slot and no intake mesh (S/b_nose_close.png, S/us_day_low.png, S/z_fang.png).\n\nThe black lower cladding between the wheels has no form at all and merges with tyres and shadow into one black hole (S/a_day_profile.png, S/b_sunset_profile.png). In daylight the shaded side of the paint is nearly a silhouette.",
  "fix_hint": "Join or remove the prongs with a continuous splitter lip and add dark mesh intakes. Raise the cladding albedo (about 0.02-0.04) and give it a sill highlight. Add ground bounce or more envMapIntensity to the paint on the shaded side."
 },
 {
  "severity": "medium",
  "title": "Hood camera shows the windscreen and wipers instead of a bonnet",
  "detail": "About the bottom quarter of the frame is glass with three overlapping flat wiper blades, and blocky low-resolution reflections of buildings and trees from the 256 px probe (S/us_day_hood.png, S/z_hood.png, S/b_rain_hood.png). It reads as a broken dashboard.",
  "fix_hint": "Move the eye forward and lower (about y 1.05, z -1.45) so only bonnet and wing tops are in frame, or hide wipers and windscreen for this shot."
 },
 {
  "severity": "low",
  "title": "Night tail-light glow is a large red flood on the road",
  "detail": "The additive 2.7 x 2.4 m plane behind the car looks like neon underglow rather than tail-lamp spill (S/a_night_rear34.png, S/a_night_front34.png). With finding 1 it also pulses, because its opacity includes brake.",
  "fix_hint": "Cut the base opacity from 0.16 to about 0.05 and shrink the plane to about 1.8 x 1.2 m, close to the tail."
 },
 {
  "severity": "low",
  "title": "Smaller risks: chase cam behind trucks, reflection popping, driver hands, paint grain",
  "detail": "- Chase camera behind a following truck (7-16 m): it bobs between 1.9 and 4.9 m at up to 7.4 m/s, about 8 times a minute (sim/_sim3 run). This matters only if the Traffic class lets trucks follow the hero.\n- Reflection probe: a full cube takes 12 frames, about 5 m of travel at 26 m/s, so reflections step at about 5 Hz with a PMREM refilter each cycle. This is from reading the code; I did not see or measure it.\n- Driver: from the front-left the hands appear to float with no visible wheel rim (S/z_hands.png), and the pose never changes.\n- Close up, the flake paint looks like coarse glitter (S/a_day_wheel_still.png).",
  "fix_hint": "Cut to another shot instead of craning over a follower. Update the probe more often at 128 px, or blend between captures. Lighten the steering-wheel rim so the grip reads. Lower the flake normalScale from 0.22 to about 0.1."
 }
]