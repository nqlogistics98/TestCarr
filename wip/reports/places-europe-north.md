# europe-north pack (src/places/europe-north.js)

Parts: scratchpad/place-europe-north/parts (concatenated by assemble.sh); test snapshot beside it (snap/),
screenshot tool shots.cjs.

## Done (checked, built, shot)
- gb-london, gb-highlands, nl-tulips

## Next
- Norway fjord, Swiss Alps, Prague, Paris, Bavaria

## People wanted (dress / activity)
- gb-london: light coats, trench coats, office wear, caps / walking, queuing for buses, pavement cafes,
  watching buskers, Portobello market shopping; horse guards are built in the pack.
- gb-highlands: waterproof jackets, wool jumpers, beanies, walking boots; kilts at the games and the piper
  (built in the pack as simple figures) / hill walking, photographing, fishing, shepherding with a collie.
- nl-tulips: windbreakers, jumpers, jeans, scarves / cycling (most traffic), strolling the bulb fields,
  photographing, selling flowers, cheese and organ grinder stalls.
- Simple built-in figures (guards, piper, caber thrower, stall holders, field visitors, parade watchers)
  should be swapped for real avatars if the people library grows an API for set pieces.

## Signs wanted (UK and Dutch road signs, local language)
- gb-london: uk style; place "LONDON / City of Westminster"; limit 20 and 25 mph; street plates with
  postcode district (PORTOBELLO ROAD W11, SHAFTESBURY AVE. W1, TRAFALGAR SQUARE SW1, WHITEHALL SW1).
- gb-highlands: uk style; "GLEN COE / Gleann Comhann"; 40 and 30 mph; PASSING PLACE; brown tourist signs
  (Glenfinnan Viaduct, castle, distillery); Gaelic + English place names.
- nl-tulips: vienna style, blue boards; "LISSE / Bollenstreek"; 50, 30, 60 km/h; red cycle route plates
  (FIETSPAD), ANWB-like white-on-red finger posts to Keukenhof / Haarlem / Leiden.

## Engine notes
- Traffic `local` parts must use a single material: a kit.sign board on the part adds a second material and
  the engine then drops it ("traffic part missing"). Bus lettering is therefore geometry only.

## Species wanted (vegetation.js)
- London plane, silver birch, rowan, Scots pine with an open crown, gorse, heather, poplar, pollard willow
  (built in the pack), linden.

## Weak points
- (filled in at the end)
