# Seen by the lead, to fix in the audit pass
- Japan, mountains: the torii gates ahead stack into one solid red wall with no visible opening or pillars.
- Europe coast, partly sunny: dark cloud-shadow blotches on the road read like stains.
- Road cracks repeat as long continuous lines (tiled look).
- USA coast: Miami art-deco street next to a San Francisco suspension bridge.
- Japan city: sakura looked purple at night.
- Destinations only auto-pick clear/overcast/rain/storm/snow/fog: let packs also use 'drizzle' and 'spring' where true to the place and season (e.g. Sa Pa, Ha Long in spring).
- Sakura (Fuji road): a low limb hangs over the car and blocks the chase camera; crowns need clearance over the carriageway (about 5 m, more on the kerb side).
- Destination trees are still flat coloured triangles: ginkgo in Seoul, autumn trees and grass tufts at the Great Wall, flame trees in Ha Long. Move them to the realistic card foliage of vegetation.js.
- Great Wall village houses and Seoul tower blocks repeat identically (facades not wired yet).
- Saigon: traffic motorbikes with cargo boxes are blocky dark toys (traffic.js / vehicles.js).
- Saigon Dong Khoi and similar streets: long blank walls with one sign repeated (pack geometry, asia/vietnam).
- Night: coconut palms in Hoi An look like flat cut-outs.
- kit.js must keep the facades hook (upgradeKit); re-apply if another edit drops it.
- Buildings after the facades upgrade: surfaces and windows are better, but shapes are still plain boxes in identical rows. Needs a shape pass (rooflines, heights, setbacks, eaves, cornices, balconies, downpipes, roof clutter, shop goods, per house variation) without cloned neighbours.
- London double-decker in traffic is a blocky toy with blank white windows (vehicles.js).
- sg-marina: page error 'THREE.Object3D.add: object not an instance of THREE.Object3D' (present without facades too).
- Lisse tulips: flower heads read as flat triangles in ruled rows (europe-north pack geometry).
- Naerøyfjord verge: identical round dark boulders in an evenly spaced row.
- Lisboa: the calçada wave pattern reads as thick black zigzags lying on the pavement; the 25 de Abril bridge shows as two bare stone columns (it is a red steel suspension bridge).
- Places of the second screenshot batch (pt-lisboa .. ae-dubai) log "computeBoundingSphere(): Computed radius is NaN" three times: find the pack geometry with NaN positions.
- Optimisation: startup to 'ready' takes about 32 s in software rendering while parsing the 42 MB file takes 1 s. Load and prepare only what the current place needs (people casts, sign atlases, vehicles, skies), so more content does not slow the start.

## Lead's queue (2026-12-25, about 11:45 UTC)
- Running: shapes critic; finish-new-destinations (signs, signs check, people, 5 pack audits); artifacts + Vietnam/Asia/backdrop audits.
- After the shapes critic: audit the 12 built-in scenes (Miami red bridge and FALLING ROCKS sign, repeated village houses and tower blocks, painted cliffs).
- Performance pass: triangle budget per place; load only what the current place needs; faster start; ground-cover chunk cost; frame rate is unmeasured on a real GPU.
- Then: gen-index, full click-through with no console errors, README and licences, build index.html, commit, send.
- Engine wish from europe-south: an engine call for trees planted by set pieces (the pack draws them itself).
