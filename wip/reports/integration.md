# Integration (src/main.js and friends)
Work copy: scratchpad/integ2/game (screenshots harness scratchpad/integ2/drive.cjs).

## Done (copied into repo)
1. Cameras (src/camera.js CineCamera) + hero car hooks, CAR_CREDIT on start screen, headlight beam that lights the road
   (car.js dippedBeam), brake flicker / glow / diffuser / wheel blur fixes.

2. Two-way traffic + parking (main.js, effects.js lane, world.js posts skip bays). Verified in screenshots, no console errors.

3. Destination engine: src/places/host.js (12 built-in scenes + 15 destinations, all with routes), journey.js transitions,
   route card HUD, traffic profile per destination (Traffic.setProfile: lanes, keep, mix, local vehicles), trees go into
   the vegetation Forest. All packs pass check.mjs. Tested jumps between places and route-end hand-over.

4. Wonders: nothing to wire, the engine already imports WONDERS.
5. Chooser (src/chooser.js) is the only menu now (places, vehicles with 3D turntable, sky/time/pace/quality).
   src/fleet.js imports the three garage packs defensively (38 vehicles), steering side follows the country.
   car.js: the player's concept car has its own material copies (probe), builds at once when the model is loaded.
6. journey.js is the one transition system (built-ins and destinations).
7. Road surface: roadsurface.js wired, pavement steps round parking bays; destinations use the clean asphalt scan
   (no more ruled crack lines). water.js wired for the four first regions (sky.js exports skyForWater); destinations
   keep the ocean sheet. perf.js wired (auto/high/smooth: button, Q, settings tab). effects.js takes each vehicle's
   lamp and wheel positions.
8. props.js (StreetProps, with roadsurface's walkY/crossings) and people.js wired; world.js no longer places the old
   street lamps.
9. Signs: only the engine.js half of signs-hook.py is applied (destination road signs).
10. Click-through in the built game (place, vehicle, Go, weather, time, camera, flight, route end and hand-over):
    no console errors.

## Left
- Run `python3 -I wip/reports/signs-hook.py` once structures.js is free (it skips the part already applied).
- Not wired, no hook notes from their owners yet: src/lighting*.js, src/facades*.js.
- index.html at the root is not rebuilt by me: `npm run build`.
- Seen, not fixed: Miami shows a red suspension bridge (backdrop.js) and a FALLING ROCKS sign (props.js);
  Sa Pa rain capes look self-lit at night (people); autumn trees at the Great Wall look low-poly; chooser place
  cards have painted stand-ins, no photos of the scenes; perf.jobs (chunk building spread over frames) not ported.
- Frame rate never measured on a real GPU.
