# Backdrop (far mountains and skylines)

Lab (backdrop only, about 1 s a shot): /tmp/claude-0/s/589719084790/scratchpad/r2/backdrop/lab (build.mjs, run.cjs, lab.js).

## Checked and fixed (only src/backdrop.js changed)
- City night windows, snow couloirs, mesa strata: fine after the previous pass.
- City skylines by day: low-rise carpet and tree clumps under the towers, crown / round / slant towers,
  four facade types with glass tints and plant floors, darker albedo.
- Roofs: towns whose tallest block is 13 m or less (Prague, Lisse) default to pitched.
- Forest: no honeycomb; taller crowns, stands of different tone; Iceland is moss (look trees: 0).
- Pale outline on inner tree-line crests removed; softer, ragged cast shadows; less warp.
- Low sun: land haze gold towards the sun, mauve away (was khaki). Moonlit snow faintly visible.
- Weather (rain, snow, overcast) and times 0-4 checked on mountains and cities.

## Still weak
- Very close zoom (fov 12): forest looks lumpy, rock slightly wavy.
- Far ranges vanish completely in rain and snow.

## For the lead (files not mine)
- southasia-mideast.js tr-istanbul b.skyline: add roofs: 'pitched'.
- europe-north.js gb-highlands moorland ranges with veg: add trees: 0.
- americas.js us-newyork: from the bridge the far shore is a flat bare tan strip (ground of the
  Manhattan segments seen end-on); needs quay, buildings or trees along that shore.
- americas.js us-newyork b.range veg '#5a4a2e' reads brown; a green such as '#3a4a34' would sit better.
