# Vietnam pack: visual audit

## Done so far (checked by screenshot, software WebGL 640x360)
Earlier helper (stopped by a usage limit; edits are in the tree): parked-bike rows built from the traffic models,
boulder/outcrop shapes, Sa Pa terrace banks and cut ends, waterfall pools, Da Nang cranes, street poles/cables and
pavement trees, lighter motorbike swarm, Hai Van cliffs, Hoi An limits and rice scale.

- vn-hoian (example.js): house fronts were one design in yellows. Now six types (balconied yellow, all-timber
  merchant house, French arches + parapet + striped awning, low deep-roofed house, open silk shopfront, ochre house
  with stepped fire walls), never the same type twice running, slight per-house tint, two more shop boards.
- vn-sapa: forest road-cut crags moved down to the verge, smaller, lighter and mossier (the dark mass at top left
  near s=1500 is gone); roadside tree ferns removed/shrunk (they read as palms).
- vn-halong: Trong Mai rocks had a floating underside: wider base, seated deeper.
- vn-saigon / vn-danang (shared swarm): rows of riders in identical white shirts. Now 8 bikes with chosen clothing
  seeds and distinct helmets (incl. a delivery box), and no bike follows its twin in a lane.
- vn-haivan: Nam O and Lang Co were lined with city tube houses; now mostly one-storey tiled fishing-village houses
  (3 types) with a few two-storey ones. Cliff outcrops lighter and greener (flat black slab gone at s=1750, recheck).
- vn-dalat (s=300-3750): waterfall, greenhouses, lake, Thuy Ta, station read correctly; no change.
- vn-danang / vn-saigon street views and Cau Rong checked: no fault needing change.
- vn-hoian Chua Cau: stalls stood in front of it (moved beyond), bridge 1.2x; second-row and old-house end walls
  now have shuttered windows instead of blank plaster.
- Rechecked after edits: Sa Pa forest, Hoi An street and bridge, Hai Van cliff and villages, Saigon riders.

## Still weak (not fixed)
- Chua Cau is small and its canal is hidden from the road by the trench lip.
- Da Lat night market and Saigon/Da Nang streets repeat similar tube-house shop fronts.
- Trong Mai islets are mostly hidden behind the HUD panel from the road; not confirmed close up.
- Rider clothing and bike meshes come from src/vehicles.js; true per-instance clothing would need a change there.
- The vn-hoian-chuacau reference sheet holds unrelated photos (Japan), so the bridge was not compared to it.
