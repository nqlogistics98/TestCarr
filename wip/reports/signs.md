# Signboards (area: src/signs*.js, assets/signs/, tools/make-signs.mjs, signs-page.js, signs-places.js, signs-neon.js)

## Done (in the repo, not yet imported by the game until the hooks below are run)
- Region kit (USA / Europe / Japan / Iceland): shopfronts, blade and hanging signs, neon, A-boards, posters,
  billboards, street plates, road signs. src/signs.js, signs-kinds.js, signs-geo.js, signs-content.js.
- Destination road signs, baked per country (vn cn kr th id sg in gb): place board, guide boards, speed
  limits, warnings, brown tourist signs, street-name blades, kilometre stones (VN, IN). 252 plates for 18
  destinations. src/signs-road.js, signs-places-content.js, tools/signs-places.js, assets/signs/rd_*.webp.
- wip/signs/ is now superseded and can be deleted.

## Wiring (one command)

    python3 -I wip/reports/signs-hook.py

Safe to run twice; it edits by exact text and stops with the name of a missing anchor.
- src/structures.js: `initSigns()`, `signs.setNight(night)`, and in populate
  `const dressed = signs.begin(gathered); regions[..]?.(dressed, ..); dressed.end();`.
  It also deletes the old system-font signs (H_SIGNS/V_SIGNS, signBox, roof boards st_board*, noren,
  plaque and lobby lettering, column bills, bare izakaya lanterns).
- src/places/engine.js: import `addRoadSigns` and `if (addRoadSigns(this)) return;` at the top of autoSigns().
  Nothing else: it adds its own parts and events, follows night through kit.update and disposes with the kit.

main.js and world.js need nothing.

## Verified (software WebGL stills, own snapshots in scratchpad/signs2, no page errors)
- structures.js as of 2026-12-25 03:39 (props version) + hook: USA, Europe, Japan (day, night), Iceland.
- Destinations: run in the older places host (scratchpad/signs2/phost, current vietnam.js / asia.js):
  Ha Long, Sa Pa, Shanghai, Great Wall, Seoul, Bangkok, Krabi. NOT in the integrator's build yet.
- London, Agra, Jaipur: artwork baked and checked on the atlas only (packs still in wip/places). Their ids
  must stay gb-london, in-agra, in-jaipur. Bali, Singapore, Guilin, Hoi An and the other VN routes: atlas only.

## Adding or changing wording
Edit src/signs-places-content.js (destinations) or signs-content.js (regions), then
`node tools/make-signs.mjs` (behind a proxy add `NODE_USE_ENV_PROXY=1`; `--preview DIR` writes PNG sheets).
The build fails if a font lacks a character. A destination id with no entry keeps the engine's own signs.

## Left / limits
- Shop signs inside destination packs (kit.sign in places/kit.js, system fonts) belong to the pack owners
  and were not replaced.
- Frame rate on a real GPU unmeasured. Region kit: 2 draw calls per chunk. Destinations: 1 per visible sign.
- Fonts: Google Fonts, SIL OFL; licences in assets/signs/fonts/licences/. No other third-party assets.
