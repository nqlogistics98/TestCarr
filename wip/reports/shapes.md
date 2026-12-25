# Shapes of houses and buildings

## NEEDED: patch in src/places/engine.js (without it the destinations get no new shapes)
```diff
 import { coverChunk } from '../ground-cover.js';
+import { dressStreet } from '../facades.js';
@@ makeChunk(k)
     this.made.populate?.(f);
+    dressStreet(f);
     this.plant(f);
```
Everything else is wired already (`upgradeKit` in kit.js now also records storeys).

## What it does
Destinations (src/facades-street.js, -variants.js, -pieces.js; no pack edited):
- Every house part gets a second build made from its own geometry: mirrored, and in VN tube houses,
  Bangkok, Istanbul and Pokhara a storey more or less. A chunk uses one build per house (no extra draw).
- Per house: own height, setback (VN, SEA, Med), wall colour (shader, `fex.z`).
- Roofs by place: VN/Nepal/Thai roof rooms under tin, steel tanks, solar heaters, parapets or rails, pots,
  washing, aerials; India black tanks and stair rooms; Arab tanks and dishes; London tall party-wall stacks
  and slate attics with dormers; Med/Prague/Dutch chimneys.
- Exposed party walls (only where the neighbour is lower or there is a gap): whole-wall render or bare brick,
  slab edges, columns of small windows, ACs, pipes. Front downpipes; sagging wires.
- A second row (sometimes third) of plain local houses behind, kept off water, slopes, reservations.
- Styles are chosen by part name in `STYLES` (facades-street.js). A new pack part needs one line there.

Four original regions (src/structures.js):
- Paris, Mediterranean, Japan and Reykjavik house types have an alternative height, never twice in a row.
- Lean-tos built against houses (Japan, Iceland, Med).
- Tokyo dark blotches: the concrete tile was a stained photo repeated every 3 m, and baked occlusion from
  ACs and pipes smeared across 3 m wall cells. Both fixed.

## Cost (same machine, SwiftShader; draw calls and triangles of one frame)
| scene | calls before -> after | triangles |
|---|---|---|
| vn-saigon s=3900 | 595 -> 629 | 2.24M -> 2.36M |
| gb-london s=330 | 497 -> 448 | 1.16M -> 1.29M |
| sg-marina s=1500 | 375 -> 487 | 1.00M -> 1.30M |
Single frames of a moving scene: traffic and people differ between runs (hence London's fewer calls).
- Per chunk: 2 extra meshes (roofs and backs; small things, hidden far off) and 0.3k-14k triangles
  (Da Nang highest). No new materials or textures.
- Dressing a chunk: 1-7 ms average in node; the first chunk (builds all pieces) 25-110 ms, at load.

## Not done / still looks fake
- Set pieces (events) are not dressed; Bali compounds, Hanok height, Kerala/H'Mong rural houses barely vary.
- Amalfi and Santorini are not mirrored (packs hang pots and vines on fixed spots of those walls).
- London terraces and Haussmann Paris stay near-uniform from the street (true of the places, mostly).
- Party walls are still large flat planes from close up; shop interiors are flat (interior mapping).
- Back houses are simple boxes: good between roofs and from the drone camera, plain if seen from a side road.
- No real-GPU frame-rate measurement.
