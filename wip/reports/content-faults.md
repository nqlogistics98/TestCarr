# Content faults pass (signs, props, Americas, Europe north, South Asia and Middle East, Vietnam)

## Done, checked by screenshot (software WebGL), no console errors
1. signs.js: advertising boards removed from the French coast and hill roads; the map board removed from open
   Iceland (coast and highland).
2. Mexico, Brazil, Peru road signs: the baked atlases (rd_mx, rd_br, rd_pe) already hold the national forms
   (yellow diamond warnings; MX square plate with red ring, BR red-ring disc, PE upright plate with
   "VELOCIDAD MAXIMA") and they are what the game draws. The `signs: { style: 'vienna' }` line in the pack is
   only the engine's fallback and is never reached. No change needed.
3. us-newyork: the tan strip was the SoHo/Brooklyn ground standing up to 21 m high and empty out to 600 m beside
   the bridge approaches. The city now stays down beside the viaducts, both banks carry waterfront blocks
   (`nyShore`: windows, roof water tanks, quay, trees), far range green.
   br-rio paragliders: lower and nearer, five of them, canopy lets daylight through (pack event, no change to
   wonders-sky.js).
4. gb-highlands: both fell ranges `trees: 0`.
5. tr-istanbul: far city has pitched roofs, is denser, with a second taller row behind.
   in-agra: the charbagh gardens stand 3.5 m further back, so the field hand at s 4962 d 11 is outside them
   (checked by geometry and a flycam view, not by re-running the people audit).
6. vn-dalat: four greenhouse types (round tunnel with flower beds, three-bay gothic house, tall gable house
   under shade net, pair of low seedling tunnels), never the same side by side.
7. Europe coast "brown object": scanned stones, see below (not in these files).

## Outside these files (not fixed)
- src/scans.js, "where water meets the land" loop (about line 475-500): on map=europe&scene=0 it finds a
  "waterline" on the inland shoulder and lays four wet-tinted `stone` scans (45-70 cm) on the gravel
  (s about 700-720). Suggest requiring the crossing to be well off the road (e.g. `on < 4` skip).
- src/people-places.js:641 `this.stools(side, ... front - 0.25)`: front - 0.25 = half + pave - 0.4, which is the
  kerb on narrow pavements. Clamp the distance to at least half + 1.0 (the seats ring the table by 0.55 m).

## Still weak
- Rio: at a bank the canopies are seen nearly edge-on; the lines read more than the cloth.
- New York shore blocks are four designs; from the bridge's side view the horizon is open water.
- Istanbul far shore keeps a thin pale line at the waterline (foot of the backdrop hill).
- Signs atlas still carries the unused `is_b_map` cell.
