# street ad1247

## verdict

Not good enough on looks. The behaviour and streaming logic mostly holds up, but up close the vehicles still read as toys, and the parked ones sit on the pavement.

What I measured, in my own headless run (4 regions x 3 scenes x speeds 17/26/40, 3 min each):
- 0 vehicle overlaps, 0 wrong-side cases, 0 pop-in or vanish in view under 400 m, 0 sideways slides, 0 position jumps.
- Two-way traffic is clearly visible. Cities average about 4 oncoming and 3-4 same-way vehicles in view within 150 m; coast and hills average 1-3. No moving vehicle is in view 1-11% of the time.
- Cost in the Europe city chase view: +49-50 draw calls and +290-300k triangles including shadows, on a base of 660-780k triangles and 200-245 calls. The simulated peak was about 425k. GPU frame rate was not measured.

It is still not wired into /home/user/TestCarr/src/main.js, so the player sees none of it yet. I changed no source files; the wiring and test hooks are only in my snapshot under /tmp/claude-0/s/589719084790/scratchpad/crit-traffic/.

## findings

[
 {
  "severity": "high",
  "title": "Parked cars stand on the pavement, behind the bollards",
  "detail": "Parked vehicles are centred at |d| = 9.45 (Japan 9.2) on ground 0.25 m below the road. The road edge is at 7, and the marker posts at 7.6 stand between the road and the cars. In every city scene they read as cars dumped on the sidewalk. They also fill the strip where pedestrians are supposed to go, which works against the 'people on both sides' request.\n\nAt night the street-lamp light plane (roadY+0.04) cuts through their wheels, which then look see-through (cu_jp_night_kei.png).\n\nRepro: map=europe&scene=1&s=900, any camera. Also see cu_eu_parked_side.png, eu_sunset_chase.png and cu_jp_kei_side.png in the same folder.",
  "fix_hint": "Draw a real parking bay at road height from 7.0 to about 10.2 with a kerb behind it; traffic.js can own that ribbon. In world.js, drop the 'post' instances at ±7.6 in city chunks and keep pedestrians beyond about 10.6. Set parked y to roadY. If that cannot be done, ship with parked:false.",
  "screenshot": "/tmp/claude-0/s/589719084790/scratchpad/crit-traffic/shots/cu_eu_suv_fq.png"
 },
 {
  "severity": "high",
  "title": "Car bodies and details look like toy or clay models",
  "detail": "- Head lamps are flat white axis-aligned slabs stuck on a smooth nose, and the grille is a black rectangle with no bumper volume.\n- Wheel-arch lips read as thin faceted wire outlines.\n- Shut lines are hard black strokes, and mirrors are eggs on stalks.\n- Flanks are uniform matte-looking colour with no crease or reflection.\n- Vans have two flat rectangles as rear windows (flat olive at sunset, see eu_sunset_van.png) and painted black dashes along the side.\n- The lifted 4x4 tyres and rims are featureless black discs, like a toy monster truck (cu_is_lifted.png).\n\nThis is the player's main complaint, and it shows at any range under about 30 m. Also see cu_eu_van_rear.png and cu_eu_parked_side.png.",
  "fix_hint": "Start with the front and rear ends:\n- Make tapered lamp shapes that follow the fender, recessed in a dark bezel with an inner reflector.\n- Add a protruding bumper with a split line and lower intake.\n- Fix arch lips with smooth normals and more segments, or remove the proud ring on painted arches.\n- Add a shoulder crease in the loft section and stronger environment reflection on paint.\n- Make shut lines thinner and lighter.\n- Give off-road wheels a visible steel or alloy rim and tread.",
  "screenshot": "/tmp/claude-0/s/589719084790/scratchpad/crit-traffic/shots/cu_eu_sedan_fq.png"
 },
 {
  "severity": "high",
  "title": "Riders and two-wheelers look like Lego mannequins",
  "detail": "- Riders have no face, a ball head, and separate tube limbs with visible joints.\n- The motorbike engine is a plain grey box and its panniers are red boxes.\n- The scooter rider's hips and legs read as flat black slabs merged into the rear body.\n- Parked scooters stand upright on no stand.\n\nThey ride at the road edge, right next to the camera in the low and side shots. See cu_jp_scooter_rider.png, cu_eu_bicycle.png and cu_eu_scooter.png.",
  "fix_hint": "There is triangle budget to spare: the bicycle is about 1.4k and the motorbike 2.2k at LOD0, and there are only a few of them. Use continuous skinned-looking torso and limb meshes with shoulders, hips, a neck and a face or a full-face helmet. Replace the box engine and panniers with rounded, detailed forms. Ideally reuse whatever human meshes the pedestrian work uses.",
  "screenshot": "/tmp/claude-0/s/589719084790/scratchpad/crit-traffic/shots/cu_us_moto.png"
 },
 {
  "severity": "medium",
  "title": "Glass is so clear that buses are see-through shells",
  "detail": "Cars parked on the far side of a bus are plainly visible through its body, and the interior is a few tiny flat seats. Cars show the shopfront through both side windows (cu_jp_night_kei.png, cu_is_lifted.png). The same is visible in the normal chase view when a bus is alongside (usa_city_chase_a.png).",
  "fix_hint": "In vehicles.js patch(), raise the glass base alpha from 0.6 to about 0.85. Give the bus dark interior walls and a floor mass up to the sill, plus a darker far-side glazing. Keep strong sky reflection on the outer face.",
  "screenshot": "/tmp/claude-0/s/589719084790/scratchpad/crit-traffic/shots/cu_eu_bus.png"
 },
 {
  "severity": "medium",
  "title": "Side camera is often blocked by traffic, and can still enter vehicles",
  "detail": "- In city scenes the hero's centre is completely hidden in 4-13% of side-shot frames (up to 8% in some coast and hill runs). A near car or bus often fills a third or more of the screen.\n- The author reports 0% camera-inside-vehicle. I got 0.1-0.6% of all frames strictly inside a vehicle's box below roof height, mostly the side shot hitting parked cars at 'Nhanh'.\n- The likely cause is that camPos.x is smoothed in world x, so on curves at 40 m/s it lags the road by up to about 2 m (my estimate from road slope and stiffness 5).",
  "fix_hint": "In placeCamera, smooth the offset from roadX (camPos.x - roadX(s+ds)), not world x. During shot 4, keep the camera-side outer lane clear around the hero (extend keepInner to traffic), or raise the camera to about 3 m, or skip the shot while a vehicle is alongside.",
  "screenshot": "/tmp/claude-0/s/589719084790/scratchpad/crit-traffic/shots/jp_city_side.png"
 },
 {
  "severity": "medium",
  "title": "Obvious LOD switch at 30 m: wheels become grey octagons",
  "detail": "Parked vehicles leave LOD0 at only 30 m, and moving ones at 55 m. Spoked alloys turn into solid silver octagon discs, mirrors, handles and shut lines vanish, and see-through windows turn solid. LOD1 also casts no shadow (castShadow = lod === 0). Most parked cars on screen are past 30 m, so they are mostly seen in this state. Compare lod_parked_28m.png with lod_parked_34m.png.",
  "fix_hint": "Raise the parked LOD0 limit in traffic.js draw() from 30 to about 60 m. In buildWheel LOD1, use at least 12 segments with a dark disc, rim ring and a few spokes instead of a solid silver fan. Match LOD1 window darkness to the LOD0 glass.",
  "screenshot": "/tmp/claude-0/s/589719084790/scratchpad/crit-traffic/shots/lod_parked_34m.png"
 },
 {
  "severity": "medium",
  "title": "Sun glints make cars look like their lights are on by day",
  "detail": "Head lamps (metalness 0.6, roughness 0.14, clearcoat 1) and glossy roofs hit the bloom threshold and become white orbs. Parked, unlit vehicles appear to have a headlight blazing in daytime. Also visible in eu_sunset_van.png, cu_eu_bus.png (bus roof and hatch roof) and eu_hills_chase.png (oncoming car).",
  "fix_hint": "In the vehicles.js TABLE, set the head lamp to about roughness 0.35, metalness 0.2, clearcoat 0.3 with a darker base. Raise clearcoatRoughness from 0.12 to about 0.22, or clamp vehicle specular below the bloom threshold.",
  "screenshot": "/tmp/claude-0/s/589719084790/scratchpad/crit-traffic/shots/cu_is_lifted.png"
 },
 {
  "severity": "low",
  "title": "Cyclists are passed much too close",
  "detail": "The sim logged the hero passing cyclists with a 0.25-0.32 m body gap at up to 37 m/s. Other outer-lane cars get only about 0.4-0.5 m, because clearance() moves them over just 0.36 m.",
  "fix_hint": "Have outer-lane vehicles change to the inner lane, or wait behind, when a cyclist is ahead, so there is at least 1.2 m. The hero should do the same.",
  "screenshot": "/tmp/claude-0/s/589719084790/scratchpad/crit-traffic/shots/is_coast_chase_b.png"
 },
 {
  "severity": "low",
  "title": "Player overtakes on the kerb side",
  "detail": "The hero lives in the lane next to the centre line and 'overtakes' by moving to the outer lane. That is passing on the right in the USA, Europe and Iceland, and on the left in Japan. In the japan/coast/17 run it spent 57% of the time in the outer lane.",
  "fix_hint": "Make the outer lane the hero's cruising lane and the inner lane the passing lane, or have it slow and follow instead of undertaking.",
  "screenshot": ""
 },
 {
  "severity": "low",
  "title": "Japan steering wheel on the wrong side; bus doors on both sides",
  "detail": "From the code, not visually confirmed. In cabinInterior the steering-wheel torus is added before soup.driver is set, so in left-hand traffic the driver moves right but the wheel stays left. In classify(), s.doors applies to both mirrored halves, so buses have passenger doors on the traffic side too.",
  "fix_hint": "Add the torus inside the soup.driver block. Apply bus doors to the kerb side only, mirrored by uLeft or by a per-region geometry variant.",
  "screenshot": ""
 }
]