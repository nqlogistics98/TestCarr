# Signboards (area: src/signs*.js, assets/signs/, tools/make-signs.mjs, signs-page.js, signs-places.js, signs-neon.js)

## Done and wired (structures.js calls initSigns, places/engine.js calls addRoadSigns)
- Region kit (USA / Europe / Japan / Iceland): shopfronts, blade and hanging signs, neon, A-boards, posters,
  billboards, street plates, road signs. src/signs.js, signs-kinds.js, signs-geo.js, signs-content.js.
- Destination road signs for every destination in src/places, one atlas per country (36):
  - East and South East Asia, London, Agra, Jaipur: src/signs-places-content.js.
  - The other 33 (Europe, Africa, Oceania, the Americas, Middle East, Nepal, Kerala): signs-places-world.js.
- National forms: warning triangle or diamond (yellow ground for Greece and Cuba), speed limit plates of
  each style (mph for USA and UK, MAXIMUM in Canada, Arabic digits in Egypt), guide boards in the national
  colours with route numbers, entry signs, brown (blue in Mexico) tourist signs, street plates, milestones
  (PK posts in Bora Bora, hectometre plates, French bornes), Swiss hiking arms, Dutch mushroom and cycle
  posts, Scottish passing places, New York one-way and parking plates.
- Scripts: Arabic, Malayalam, Devanagari, Greek, Latin with diacritics; the bake fails on a missing glyph.

## How they stand (signs-road.js)
- Driver's side; planting is kept clear round each sign, and for boards also in the strip between the road
  and the board for 18 m on the approach.
- A speed limit sign slides on by 36 m if another sign already stands where the zone begins.
- `beside: {near, far}` on a place moves boards past something running along the road (Dutch cycle track).
- On a bridge segment a sign is pulled in so that it stands on the deck.

## Adding or changing wording
Edit the content file, then `node tools/make-signs.mjs` (behind a proxy add `NODE_USE_ENV_PROXY=1`;
`--preview DIR` writes PNG sheets). A destination id with no entry keeps the engine's own signs.

## Left / limits
- Signs are placed by distance only. A pack that moves a landmark or adds street furniture can end up
  behind or in front of one.
- No Spanish, French or Italian route shields beyond a plain number box; no overhead gantries.
- Shop signs inside destination packs (kit.sign, system fonts) belong to the pack owners.
- Place atlases are about 2.6 MB of WebP (1.1 MB before). Frame rate on a real GPU unmeasured.
  Destinations: 1 draw call per visible sign. Only the current country's atlas is uploaded.
- it-amalfi logs `unknown part "am_gozzo-1"` (the pack's, not the signs).
- Fonts: Google Fonts, SIL OFL; licences in assets/signs/fonts/licences/. No other third-party assets.
