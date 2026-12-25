
# places/europe-south - progress note

Pack: `src/places/europe-south.js`. It is assembled from the parts in the session scratchpad (`place-europe-south/parts/*.js`, `assemble.sh`, `view.cjs`); edit the pack file directly if the scratchpad is gone.

## Status
All seven are in the pack; `check.mjs` passes for each and each was opened on the current source with no console errors.
| id | name | rendered |
|---|---|---|
| it-amalfi | Amalfi · Positano | day, sunset, night |
| it-toscana | Toscana · Val d’Orcia | day, sunset |
| gr-santorini | Santorini | day, sunset, night, drone |
| fr-provence | Provence · Valensole | day, sunset, night |
| pt-lisboa | Lisboa · Sông Tejo | day, sunset, night, drone |
| hr-dalmacija | Bờ biển Dalmatia | day, sunset, drone |
| es-barcelona | Barcelona | day, sunset |

`plantTree()` (in the pack) draws the trees of set pieces from the forest's mid-distance models, because the engine only hands verge-rule plants to the forest. It reads `variant.lods` / `variant.buckets` of `src/vegetation.js`; an engine call for event trees would be the cleaner way.

## Measured (software WebGL, 640x360, stats include the host cars)
Spot checks: 330-600 draw calls, 0.6-1.5 M triangles. Over budget: it-amalfi lemon terraces (s 2300) about 1.85 M triangles before the last trim of the lemon trees (pergolas 340k, lemon trees 250k, hero car 245k).

## People (for whoever adds them; see people.md)
Each place object also carries `people.dress` and `people.activities`.
- it-amalfi: linen shirts, long flowered dresses, straw hats, white sailor shirts; selling lemons, painting ceramics, sunbathing, coffee on the terrace, fishing boats pulled up.
- it-toscana: linen, flowered dresses, straw hats, winemaker aprons, old wool cycling kit; gravel cycling, wine tasting, selling pecorino, pruning vines, sitting in the square, painting.
- gr-santorini: white and cobalt dresses, linen, wide straw hats, old men in black caps; photographing domes, watching the sunset (kastro bastion), kafeneio, leading donkeys, drying tomatoes, pruning basket vines.
- fr-provence: striped marine shirts, Provencal print dresses, straw hats, linen aprons, old men in berets; cutting lavender, bunching flowers, petanque, selling honey, cycling, baguette from the bakery.
- pt-lisboa: white shirts, flowered dresses, black fado shawl, fisher check shirts; grilling sardines, eating custard tarts, coffee at the counter, waiting for the tram, June dancing, hanging washing, Portuguese guitar, looking out from the miradouro.
- hr-dalmacija: blue-striped tees, white linen dresses, straw hats, swimwear, old women in black on doorsteps; kayaking, mending nets, raking salt, selling olive oil, ice cream on the quay, leading donkeys.
- es-barcelona: tees and shorts, summer dresses, espadrilles, tourist caps; beach volleyball, cycling, skateboarding, buying flowers, terrace coffee, sardana circle dance.

## Signs and language (see signs.md)
Vienna style everywhere; shop boards are already drawn in the pack.
- Italian (amalfi: AMALFI / POSITANO; toscana: PIENZA, brown tourist boards).
- Greek with Latin below (santorini: blue boards, OIA).
- French (provence: VALENSOLE).
- Portuguese (lisboa: ALFAMA).
- Croatian (dalmacija: yellow direction boards, STON / Dubrovnik).
- Catalan (barcelona: L'EIXAMPLE).

## Plants wanted in src/vegetation.js
- lemon tree (amalfi: pergolas built from leaf cards in the pack)
- jacaranda (lisboa: built in the pack)
- plane tree with mottled trunk (provence avenue, barcelona Eixample: `broad` used)
- fig, holm oak, oleander, prickly pear (built as card masses or close species)
- lavender, sunflower, vine (card rows in the pack; a real species would be cheaper and better)

## Still weak
- People are not placed (added by others).
- Reference photographs never arrived, so nothing was compared against photos.
- Draw calls and triangle counts were not examined numerically.
- amalfi: cathedral stair side reads as a plain block from the chase camera; crags a little faceted.
- toscana: hills gentle and flat-looking; the town gate is blocky.
- dalmacija: karst rocks still somewhat faceted; the walled old town is small and far to the left.
- barcelona: ground-floor shop fronts repeat; the basilica stands on a bare, open plot; park lodges are simple; the old-quarter street is dark in daytime.
- provence: the perched village is only seen from far away.
- it-venezia (lagoon causeway) was not built.
- santorini: cliff strata read mostly from drone or boat distance, little from the chase camera.
