# places/europe-south - progress note

Pack: `src/places/europe-south.js` (edit it directly).

## Status
All seven audited against `.cache/refs/<id>/sheet.jpg` and screenshots; `check.mjs` passes; no console errors or part warnings at the spots loaded. Shots: scratchpad `r2/europe-south/{before,after}`.

| id | checked | fixed |
|---|---|---|
| all houses | | mirrored house builds had white sign boards and solid pink/white squares for leaves (see facades-variants below); the pack now supplies its own `~v` twins |
| it-amalfi | town, Furore, lemons, Positano | `am_gozzo-1` (negative grid index); duomo flanks and angle to the driver; broken, lower Positano front with stairs |
| it-toscana | fields, avenue, gate, Pienza | town gate rebuilt (gatehouse, wall, houses); stronger hill folds; grove and hill town in view |
| gr-santorini | Pyrgos, Fira, Imerovigli, Oia | village houses vary in place, turn and size; dusty vines on pale ash, grey walls |
| fr-provence | lavender, abbey, Luberon, village | abbey turns its apses and tower to the road; greener wooded valleys; no wild scatter in lavender |
| pt-lisboa | Belém, square, Alfama | pavement waves were zebra-sized: now a narrow band on the river square only |
| hr-dalmacija | salt pans, coast, village, old town | Ston pans with different brine, few heaps; green maquis; lower uneven guard stones |
| es-barcelona | beach, Gòtic, Eixample, park | dark canyon streets widened; framed shop windows instead of shelf texture; gardens round the basilica |

## Outside this pack (not changed)
- `src/facades-variants.js` `variant()` keeps only two draw groups and treats any part without `userData.signStart` as all wall: other packs' multi-material house parts will show white boards and solid leaf squares.
- `src/vegetation.js` redraws `pv_lav*`: from the drone camera the rows read as thin dotted lines; real rows are wide, closed domes.
- `src/scans.js` scanned `dryrock` sticks out in the air from steep cliffs (it-amalfi s 1700, right side).
- Places get no street bounce light (`biomeAt` is zero on routes, so the city term in `main.js` hemi light never applies): shaded streets are very dark.

## Still weak
- Santorini: Oia and Fira still read as lines along a flat road; the caldera cliff is hardly seen from the chase camera.
- Amalfi: Amalfi/Positano hillsides do not stack as densely as the photos; crags faceted.
- Toscana: relief is still gentle from the chase camera; no clay badlands.
- Barcelona: ground floors repeat; basilica base is hidden by trees from the road.
- it-venezia was not built.

## Wanted in src/vegetation.js
lemon, jacaranda, mottled plane tree, fig, holm oak, oleander, prickly pear.

## People
Each place object carries `people.dress` and `people.activities` (see people.md).
