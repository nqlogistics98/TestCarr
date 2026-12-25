# europe-north pack (src/places/europe-north.js)

Parts: /tmp/claude-0/s/589719084790/scratchpad/place-europe-north/parts, concatenated by assemble.sh;
test snapshot beside it (snap/), screenshot tool shots.cjs. src/places/europe-north.js is the assembled
file and is complete on its own.

## Places
- gb-london, gb-highlands, nl-tulips, no-fjord, ch-lauterbrunnen, cz-prague

## People wanted (dress / activity)
- gb-london: light coats, trench coats, office wear, caps / walking, waiting for buses, pavement cafes,
  watching buskers, Portobello market shopping.
- gb-highlands: waterproof jackets, wool jumpers, beanies, walking boots; kilts at the games and the
  piper / hill walking, photographing, fishing, herding with a collie.
- nl-tulips: windbreakers, jumpers, jeans, scarves / cycling (most traffic), strolling the bulb fields,
  photographing, selling flowers, cheese sellers, organ grinder.
- no-fjord: windbreakers, patterned knit sweaters, wool hats, hiking boots / hiking, photographing,
  salmon fishing, kayaking, camping.
- ch-lauterbrunnen: hiking jackets and boots, edelweiss shirts, herdsmen in red jackets and black hats /
  hiking with poles, flag throwing, alphorn playing, haymaking, sitting on inn terraces.
- cz-prague: trench coats, leather jackets, scarves / sightseeing, waiting for trams, drinking beer,
  painting, busking.
- Set pieces (guards, piper, musicians, flag throwers, stall holders, visitors) are simple built-in
  figures; swap them for real avatars if the people library grows an API for posed figures.

## Signs and local language
- gb-london: uk style; "LONDON / City of Westminster"; 20 and 25 mph; street plates with postcode district
  (PORTOBELLO ROAD W11, SHAFTESBURY AVE. W1, TRAFALGAR SQUARE SW1, WHITEHALL SW1).
- gb-highlands: uk style; "GLEN COE / Gleann Comhann"; 40 and 30 mph; PASSING PLACE; brown tourist signs;
  Gaelic + English place names.
- nl-tulips: vienna style, blue boards; "LISSE / Bollenstreek"; 50, 30, 60; FIETSPAD plates; white finger
  posts to Keukenhof / Haarlem / Leiden.
- no-fjord: nordic style (yellow-ground warning and limit signs); "GUDVANGEN", "Lærdal", FERJE, tunnel
  signs with name and length; brown tourist route signs.
- ch-lauterbrunnen: vienna style, white place boards "LAUTERBRUNNEN"; 60, 30, 50; yellow hiking finger
  posts (built in the pack); German (Bernese Oberland).
- cz-prague: vienna style; red street plates with district (Praha 1, Praha 2); 50 and 30; tram stop flags;
  Czech (POZOR TRAMVAJ).

## Engine notes
- Traffic `local` parts must use a single material: a kit.sign board on the part adds a second material and
  the engine then drops it ("traffic part missing"). Bus lettering is therefore geometry only.
- Each f.build costs one draw call per material; repeated small things must be parts placed with f.put.

## Species wanted (vegetation.js)
- London plane, silver birch, rowan, open-crowned Scots pine, gorse, heather, poplar, linden, mountain
  spruce, larch, Arolla pine. (Pollard willow and vines are built inside the pack.)

## Verified
- check.mjs passes for all six; game builds; each place loaded and screenshotted at several points
  (day, some sunset; night only for London). Sampled views after fixes: draw calls about 230-600.

## Weak points
- No reference photographs arrived; nothing was compared against photos.
- Most events were not looked at one by one (e.g. Highland games, distillery, corso float, ferry, stave
  church close up, alphorn players, cable car, saints close up, Dancing House). Staubbach fall not clearly
  seen in the village screenshots.
- Norway valley (s~110) measured 1.65M triangles, then plant density was lowered and not re-measured.
  Highlands moor (s~1800) sits at the 1.5M limit.
- Fjord, Lauterbrunnen cliffs and Highland slopes are smooth terrain: little rock texture or strata.
- Prague and Dutch street walls repeat from six / five house types; Prague's far bank is plain at dusk.
- Charles Bridge is seen from a neighbouring crossing on purpose (it is pedestrian only).
- Built-in figures are simple next to the people library.
