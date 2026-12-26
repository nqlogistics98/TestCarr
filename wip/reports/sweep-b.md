# Sweep B: final check of the 21 Asia and Europe destinations

## Checked
- All 21 shot at mid-route with cam 1 (software WebGL): no console errors or page errors (only the
  SwiftShader KHR_parallel_shader_compile warning). Road signs seen (London street plate, Thai town board
  at Krabi) read the right way round.
- Two routes run past the end (gr-santorini to tr-istanbul, th-bangkok to th-krabi): leaving, map,
  arrival and drive all clean.
- `check.mjs` passes for the three packs after the edits.

## Fixed (re-shot)
- no-fjord: no grass or guard stones inside the road tunnel.
- cn-shanghai: side windows of the Bund banks, Customs House and Broadway Mansions were hidden behind a
  solid wall (blank tan slabs).
- cn-greatwall: the reservoir Wall now follows the near shore before diving, so it is seen from the road.
- th-bangkok: three huge grey prangs replaced by a row of five small glazed ones.
- pt-lisboa: Baixa has a house frontage beside the road; hill houses have window surrounds, balconies and
  uneven heights; lawns at Belem and under the bridge instead of bare paving.
- hr-dalmacija: smooth pale "tarp" rocks replaced by grained limestone blocks.

## Still weak
- no-fjord tunnel lamps float below the lining (wonders-road.js, not a pack file).
- Great Wall is beside or behind the chase camera for part of its "passing" banner.
- gr-santorini cliff top and the Lisbon riverside quay are wide and bare.
- fr-provence perched village looks blocky from the valley road.
