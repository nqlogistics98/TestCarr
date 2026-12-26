# Final check, sweep A (the twelve original scenes, the seven Vietnam places, the interface)

## Places (cam=1, mid-route beside a road sign; software WebGL 960x540)
No console errors or page errors in any of the 19. Road signs read correctly (wording faults listed below).

## Fixed (vietnam.js, example.js), re-shot; check.mjs passes on both
- Hội An, Chùa Cầu: the bridge stood on a flat plaza, its canal hidden. Now a stone-lined canal (quay, walls,
  posts) with water under the bridge that shows from the road; bridge abutments reach the water.
- Saigon / Đà Nẵng swarm: twin riders side by side. Neighbouring lanes now use different bikes and each lane
  keeps one pace (no riding through each other).
- Market stalls (Hạ Long, Hải Vân, Saigon): goods baskets floated; they sit on a plank table now.
- Hải Vân: surf was a zigzag of white diamonds; now a thin soft band with flecks.
- Saigon centre and Đà Nẵng streets: bare soil lots beyond the pavement are paving or lawn.
- Saigon poles: the cable coil was two floating hoops; now a small lashed coil.

## Interface (built file opened with no parameters)
Start, chooser (search, continents, favourites, world tour, pick), vehicles (categories, colours, turntable,
drive, random), all sky / time / pace / quality chips, every toolbar button and key, fullscreen, N, route-card
"Đổi" list, phone layout: no console errors.

## Still to fix (files outside this sweep)
- main.js:458: B opens the chooser and types "b" into its search box (needs e.preventDefault()).
- journey.css:40: the "next destination" list sits on top of the toolbar when the toolbar wraps.
- journey.css:114: on narrow windows the arrival title overlaps the route card.
- americas.js:5342: New York's country is "United States" (own group in the chooser); should be "Mỹ".
- signs-content.js:294: the New York scene shows "Miami Beach 4 / Downtown 7".
- world.js:225: palms on the New York scene's pavements.
- signs-content.js:317-322: the Swiss scene has French signs (Chamonix, Col des Aravis).
- roadsurface.js:~317: long ruled crack lines on the four first regions' roads.

## Still weak
- Chùa Cầu's water only shows from about 30 m before it (quay edge hides it further off).
- Hải Vân summit boulders look smooth and rounded close up.
- Frame rate on a real GPU and the music were not checked (software renderer, no audio output).
