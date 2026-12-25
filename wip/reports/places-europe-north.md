# europe-north pack (src/places/europe-north.js)

src/places/europe-north.js is the source of truth (wip/places/europe-north/ holds only the first
writer's parts and is out of date).

Places: gb-london, gb-highlands, nl-tulips, no-fjord, ch-lauterbrunnen, cz-prague.

## Audit and repair pass (25 Dec)

General
- Figures rebuilt as smooth lofted bodies; most near-road figures removed (the people library fills
  the pavements).
- Sheep, cows, goats, deer, horses use the anatomical skins of wonders-animals.js, painted per part.
- Boulders: four broken-faced variants per place, in the light 'stone' surface.
- Banded rock faces (ground.at) on the Norwegian and Swiss walls.
- Waterfalls face the driving seat.

London: Horse Guards building and mounted sentries (the guard that stood on the carriageway is gone);
Big Ben and Parliament open to view from Whitehall (new segment 'parliament'); Nelson's Column seen
coming; bus stop in a lay-by (the parked bus overlapped the player's lane); taller and varied West End
rows, bay windows, end-wall windows; antiques stalls and South Bank book market replace stick buskers.

Highlands: rounded green massifs; olive and heather ground; lochans at road level; Scots pine and
birch; viewpoint parking sign instead of a single-track 'passing place'; Games crowd in knots.

Netherlands: water visible in ditches and canal (level 1.45); quay walls, brick street, bicycles,
poplar windbreaks; balloons event replaced (the wonder refuses NL).

Norway: narrower fjord (far wall and seven falls now stand over the water).

Lauterbrunnen: milky river visible; Staubbach and rim falls; firs on the cliff edges; valley floor can
no longer flood below the climb.

Prague: ten house types with oriels, balconies, attics; framed arched shopfronts; castle and Lesser
Town roofs across the river, visible from the quay; cafe terraces and Hus memorial on the square;
houses up to the bridge; city roofs below the castle road.

## Verified
- check.mjs passes; no console errors in the screenshot runs.
- Real screenshots after the main changes: London, Highlands, NL, Norway, Lauterbrunnen; Prague with
  part of the changes. Night: London, Lauterbrunnen.
- NOT seen in the real renderer (only in a software geometry render): Prague terraces, Hus memorial,
  castle-road roofs, far-bank castle from the chase camera; lighter boulders; West End shop windows;
  lower street nameplates; Dutch brick street and sea-wall stones; green poplars.
- Triangles of the pack's own geometry in an 8-9 chunk window: at most about 0.96 M (computed in node;
  forest trees, ground cover, traffic and people come on top).

## Weak points
- Drone camera flies inside the Tower Bridge towers (camera.js).
- Whitehall fronts are still two repeated designs.
- Far terrain at the end of Rannoch Moor can read as a bare grey cone.
- Lion, piper, alphorn players and other posed figures are plain compared with the people library.
- London init takes about 1.1 s in an unoptimised node run (animal skins); spread over parts with
  kit.breathe, but each skin is a 0.1-0.2 s step.
