// What really grows and lies beside the road of every destination, for src/scans.js.
//
// A country is a mix of plants for each kind of ground (read from the same grid the ground is drawn
// from), drifts of flowers, and scattered things (rocks, bushes, dead wood) by the hundred square metres.
// Plant and rock names are those of tools/process-scans.mjs.

// colours laid over the scans (the pictures are true to their plants; these only lean them)
const HEATHER = [1.25, 0.8, 1.05], BRACKEN = [1.5, 0.95, 0.55], HUMMOCK = [1.15, 1.2, 0.85], DUSTY = [1.12, 1.04, 0.92];
const RED = [1.5, 0.86, 0.62], BASALT = [0.5, 0.52, 0.56], GRANITE = [1.25, 1.18, 1.1], LIME = [1.45, 1.38, 1.22];

// extras: [kind, per 100 m2, from, to (metres beyond the road edge), options]
//   scale [least, most]; herd: how many lie together; on: 'wood' | 'steep' | 'rock' | 'green'; sink: share of its
//   height under ground; tint; lie: tilts to the ground (default) or stands upright
const stones = (n, to = 9, o = {}) => ['stone', n, 0, to, { scale: [0.5, 1.9], herd: 4, ...o }];
const rocks = (kind, n, from, to, o = {}) => [kind, n, from, to, { scale: [0.25, 1.1], herd: 3, sink: 0.22, ...o }];

export const BIOMES = {
  // lowland temperate meadow
  meadow: {
    lush: { tuft: 5, lush: 2, turf: 3, tall: 1, weeds: 0.8, clover: 1.2 },
    dry: { straw: 3, drytuft: 2, dryturf: 2, tuft: 1.5 },
    bare: { turf: 2, weeds: 1, dryturf: 1 },
    wood: { fern: 2, turf: 1.5, tuft: 1, weeds: 1 },
    flowers: { share: 0.2, kinds: ['daisy', 'yellow', 'daisy', 'blue', 'clover'] },
    extras: [stones(2.5, 4), ['shrublet', 0.25, 3, 34], ['lowbush', 0.35, 3, 34], ['bush', 0.08, 9, 40],
      ['nettles', 0.25, 4, 24, { herd: 3 }], rocks('mossrock', 0.06, 4, 40), ['twigs', 0.15, 4, 30, { on: 'wood' }], ['stump', 0.06, 6, 40, { on: 'wood' }]],
    rock: 'mossrock',
  },
  // mountain pasture and forest edge
  alpine: {
    lush: { tuft: 4, turf: 4, lush: 1, clover: 1.5, weeds: 0.5, tall: 0.6 },
    dry: { turf: 2, straw: 2, drytuft: 2 },
    bare: { dryturf: 2, turf: 1 },
    wood: { fern: 3, turf: 1, tuft: 1 },
    flowers: { share: 0.34, kinds: ['daisy', 'yellow', 'skyflower', 'daisy', 'yellow', 'blue', 'pink'] },
    extras: [stones(5, 7), rocks('mossrock', 0.55, 1.5, 40, { scale: [0.15, 1.1] }), ['shrublet', 0.35, 3, 30], ['lowbush', 0.3, 3, 30],
      ['fern', 0.6, 5, 30, { on: 'wood' }], ['stump', 0.12, 5, 35, { on: 'wood' }], ['log', 0.06, 6, 35, { on: 'wood' }], rocks('cliff', 0.12, 9, 40, { on: 'steep', scale: [0.4, 1], herd: 2, sink: 0.35 })],
    rock: 'mossrock',
  },
  // Highland and northern moor: heather, bracken, moor grass and weathered stone
  moor: {
    lush: { turf: 4, tuft: 2, drytuft: 1.6, straw: 1, heather: 0.6 },
    dry: { straw: 3, drytuft: 3, dryturf: 2 },
    bare: { dryturf: 2, turf: 1.5 },
    wood: { fern: 3, turf: 1 },
    tints: { heather: HEATHER, fern: BRACKEN, drytuft: [1.1, 0.92, 0.75], straw: [1.05, 0.95, 0.8] },
    flowers: { share: 0.05, kinds: ['yellow', 'lavender', 'star'] },
    drifts: { share: 0.46, kinds: ['heather'], scale: 1.2 },
    extras: [stones(6, 9), rocks('mossrock', 0.9, 1.2, 40, { scale: [0.15, 1.25], herd: 4 }), ['fern', 0.8, 4, 34, { tint: BRACKEN, herd: 4 }],
      ['heather', 0.9, 2.5, 30, { tint: HEATHER, scale: [0.7, 1.2], herd: 5 }]],
    rock: 'mossrock',
  },
  // Iceland: moss and sparse grass over black rock, lupins run wild
  volcanic: {
    lush: { turf: 5, tuft: 1.5, dryturf: 1.5, drytuft: 1 },
    dry: { drytuft: 3, dryturf: 3 },
    bare: { dryturf: 2, drytuft: 0.5 },
    wood: { turf: 1 },
    flowers: { share: 0.14, kinds: ['lavender', 'lavender', 'star'] },
    extras: [stones(9, 12, { tint: BASALT }), rocks('mossrock', 0.55, 1, 40, { scale: [0.1, 0.75], herd: 4, tint: [0.98, 1.08, 0.82] }),
      rocks('dryrock', 0.08, 6, 40, { tint: [0.8, 0.82, 0.84], scale: [0.15, 0.7] })],
    rock: 'mossrock', rockTint: [0.92, 0.98, 0.84], density: 0.8,
  },
  // a black sand shore: lyme grass in clumps and nothing else
  blacksand: {
    lush: { drytuft: 2, turf: 1 }, dry: { drytuft: 1 }, bare: { drytuft: 0.25 }, wood: {},
    flowers: null, extras: [stones(9, 14, { tint: BASALT }), rocks('dryrock', 0.25, 3, 40, { tint: BASALT, herd: 4 })],
    rock: 'dryrock', rockTint: BASALT, density: 0.45,
  },
  // Mediterranean roadside: parched grass, poppies and daisies, rosemary and broom, limestone
  med: {
    lush: { tuft: 2, straw: 2.5, drytuft: 1.5, turf: 1.5, weeds: 0.6 },
    dry: { straw: 4, drytuft: 2.5, dryturf: 2, tall: 0.3 },
    bare: { dryturf: 2.5, drytuft: 1, weeds: 0.3 },
    wood: { turf: 1, straw: 1, fern: 0.4 },
    flowers: { share: 0.16, kinds: ['poppy', 'daisy', 'yellow', 'poppy', 'lavender'] },
    extras: [stones(6, 8, { tint: LIME }), rocks('dryrock', 0.3, 3, 40, { tint: LIME, scale: [0.15, 0.8] }),
      ['rooibos', 0.7, 3, 36, { tint: [0.85, 1.0, 0.82], herd: 3 }], ['scrub', 0.3, 5, 40, { herd: 2 }], ['shrublet', 0.2, 3, 30]],
    rock: 'dryrock', rockTint: LIME,
  },
  tuscany: {
    lush: { tuft: 3, straw: 3, turf: 1.5, lush: 0.6, weeds: 0.5 },
    dry: { straw: 5, drytuft: 2, tall: 0.6, dryturf: 1 },
    bare: { dryturf: 2, drytuft: 1 },
    wood: { turf: 1, straw: 1 },
    flowers: { share: 0.22, kinds: ['poppy', 'poppy', 'daisy', 'yellow'] },
    extras: [stones(3, 5), ['shrublet', 0.2, 3, 30], ['scrub', 0.15, 6, 40], rocks('dryrock', 0.04, 5, 40)],
    rock: 'dryrock',
  },
  provence: {
    lush: { tuft: 3, straw: 3, turf: 1.5, weeds: 0.5 },
    dry: { straw: 4, drytuft: 2, dryturf: 1.5 },
    bare: { dryturf: 2, drytuft: 1 },
    wood: { turf: 1, straw: 1 },
    flowers: { share: 0.42, kinds: ['lavender', 'poppy', 'lavender', 'daisy', 'lavender', 'yellow'] },
    extras: [stones(4, 7, { tint: LIME }), rocks('dryrock', 0.12, 4, 40, { tint: LIME }), ['rooibos', 0.4, 3, 30, { tint: [0.9, 0.95, 1.0], herd: 3 }], ['shrublet', 0.2, 3, 30]],
    rock: 'dryrock', rockTint: LIME,
  },
  // Santorini: pumice, ash and a few tough plants
  aegean: {
    lush: { drytuft: 2, straw: 2, dryturf: 1 }, dry: { drytuft: 2, dryturf: 2, straw: 1 }, bare: { dryturf: 1.5, drytuft: 0.6 }, wood: { straw: 1 },
    flowers: { share: 0.07, kinds: ['poppy', 'yellow', 'daisy'] },
    extras: [stones(10, 12, { tint: DUSTY }), rocks('dryrock', 0.4, 2, 40, { tint: [0.85, 0.72, 0.64] }), ['rooibos', 0.6, 2, 30, { tint: DUSTY, herd: 3, scale: [0.5, 0.9] }],
      ['succulent', 0.3, 3, 20]],
    rock: 'dryrock', rockTint: [0.9, 0.76, 0.66], density: 0.6,
  },
  // dry mountain country of North Africa and the like: thorn, stones, a little grass
  drymed: {
    lush: { straw: 2, drytuft: 2, dryturf: 2, tuft: 0.8 }, dry: { drytuft: 2, dryturf: 2, straw: 1.5 }, bare: { dryturf: 1, drytuft: 0.7 }, wood: { straw: 1 },
    flowers: { share: 0.06, kinds: ['orange', 'yellow', 'poppy'] },
    extras: [stones(12, 14, { tint: [1.15, 0.92, 0.72] }), rocks('dryrock', 0.45, 2, 40, { tint: [1.2, 0.86, 0.66] }),
      ['rooibos', 0.5, 2.5, 36, { tint: DUSTY, herd: 3 }], ['scrub', 0.18, 6, 40], ['twigs', 0.15, 2, 30]],
    rock: 'dryrock', rockTint: [1.2, 0.9, 0.7], density: 0.6,
  },
  // Mexican high country in the season of the dead: dry grass thick with orange flowers
  mexico: {
    lush: { straw: 3, tuft: 2, drytuft: 1.5, weeds: 0.6 }, dry: { straw: 3, drytuft: 2, dryturf: 1.5 }, bare: { dryturf: 2, drytuft: 1 }, wood: { straw: 1, turf: 1 },
    flowers: { share: 0.3, kinds: ['orange', 'orange', 'yellow', 'pink'] },
    extras: [stones(6, 9), rocks('dryrock', 0.2, 3, 40), ['scrub', 0.3, 5, 40], ['rooibos', 0.3, 3, 30, { tint: DUSTY }]],
    rock: 'dryrock',
  },
  // golden steppe and tussock: Patagonia, the Andes, Anatolia, Central Otago
  steppe: {
    lush: { straw: 3, drytuft: 3, dryturf: 1.5, tuft: 0.8 }, dry: { drytuft: 4, straw: 3, dryturf: 2 }, bare: { dryturf: 2, drytuft: 1 }, wood: { straw: 1, turf: 1 },
    tints: { drytuft: [1.18, 1.05, 0.78], straw: [1.14, 1.02, 0.8] },
    flowers: { share: 0.06, kinds: ['yellow', 'star', 'orange'] },
    extras: [stones(9, 12), rocks('dryrock', 0.4, 2, 40, { scale: [0.15, 1] }), ['rooibos', 0.55, 3, 36, { tint: [1.05, 0.98, 0.78], herd: 4 }],
      ['scrub', 0.15, 6, 40], ['twigs', 0.12, 3, 30]],
    rock: 'dryrock',
  },
  // East African savanna: tall red-oat grass
  savanna: {
    lush: { tall: 3, straw: 4, drytuft: 2, dryturf: 1 }, dry: { tall: 3, straw: 4, drytuft: 2 }, bare: { dryturf: 2, drytuft: 1 }, wood: { straw: 2, tall: 1 },
    tints: { tall: [1.55, 1.2, 0.62], straw: [1.2, 1.02, 0.72], drytuft: [1.2, 1.0, 0.7] },
    flowers: { share: 0.03, kinds: ['yellow', 'star'] },
    extras: [stones(3, 6, { tint: GRANITE }), rocks('dryrock', 0.12, 4, 40, { tint: GRANITE }), ['scrub', 0.2, 6, 40], ['twigs', 0.2, 3, 30], ['snag', 0.04, 8, 40]],
    rock: 'dryrock', rockTint: GRANITE, density: 1.15,
  },
  // red desert of Jordan, Egypt and the Gulf: bare sand, broom and dry tufts far apart
  desert: {
    lush: { drytuft: 2, dryturf: 2 }, dry: { drytuft: 2, dryturf: 1 }, bare: { drytuft: 0.32, dryturf: 0.24 }, wood: { drytuft: 0.5 },
    flowers: null,
    extras: [stones(13, 20, { tint: [1.35, 0.85, 0.62] }), rocks('dryrock', 0.45, 2, 40, { tint: RED, scale: [0.12, 1.1], herd: 5 }),
      ['rooibos', 0.6, 2.5, 38, { tint: [1.2, 1.1, 0.85], herd: 4, scale: [0.6, 1.4] }], ['twigs', 0.35, 2, 34, { tint: DUSTY }], ['snag', 0.05, 6, 36]],
    rock: 'dryrock', rockTint: RED, density: 0.8,
  },
  // the canyon country of the American West: grey-green sagebrush, rabbitbrush and bunch grass on red ground
  canyon: {
    lush: { drytuft: 3, straw: 1.5, dryturf: 1.5, tuft: 0.4 }, dry: { drytuft: 3, straw: 2, dryturf: 1 }, bare: { drytuft: 1, dryturf: 0.6, straw: 0.4 }, wood: { drytuft: 1, straw: 1 },
    tints: { drytuft: [1.1, 1.02, 0.82], straw: [1.14, 1.02, 0.78] },
    flowers: { share: 0.035, kinds: ['yellow', 'yellow', 'orange'] },
    extras: [stones(11, 16, { tint: [1.35, 0.85, 0.62] }), rocks('dryrock', 0.4, 2, 40, { tint: RED, scale: [0.12, 1], herd: 5 }),
      ['rooibos', 1.3, 2.2, 38, { tint: [0.92, 1.04, 1.04], herd: 4, scale: [0.5, 1.15] }], ['twigs', 0.25, 2, 34, { tint: DUSTY }], ['snag', 0.04, 8, 36]],
    rock: 'dryrock', rockTint: RED, density: 0.9,
  },
  // central Australia: spinifex hummocks on red sand
  outback: {
    lush: { drytuft: 3, straw: 2, dryturf: 1 }, dry: { drytuft: 3, straw: 2 }, bare: { drytuft: 1.1, dryturf: 0.5, straw: 0.4 }, wood: { straw: 1 },
    tints: { drytuft: HUMMOCK, straw: [1.2, 1.05, 0.75] },
    flowers: { share: 0.03, kinds: ['yellow', 'orange'] },
    extras: [stones(7, 14, { tint: RED }), rocks('dryrock', 0.2, 4, 40, { tint: RED }), ['rooibos', 0.5, 4, 38, { tint: [1.05, 1.1, 0.85], herd: 3 }],
      ['twigs', 0.45, 2, 34], ['snag', 0.08, 6, 36], ['log', 0.04, 8, 36]],
    rock: 'dryrock', rockTint: RED, density: 0.75,
  },
  // the Cape: fynbos full of flowers, sandstone and granite
  fynbos: {
    lush: { tuft: 2, turf: 2, straw: 1.5, rooibos: 0.7, succulent: 0.4 }, dry: { straw: 2, drytuft: 2, rooibos: 0.6 }, bare: { dryturf: 1.5, succulent: 0.6, drytuft: 0.6 }, wood: { fern: 1, turf: 1 },
    flowers: { share: 0.3, kinds: ['orange', 'daisy', 'yellow', 'pink', 'star'] },
    extras: [stones(6, 9, { tint: GRANITE }), rocks('boulder', 0.3, 3, 40, { tint: GRANITE }), ['rooibos', 1.1, 2.5, 38, { herd: 4 }], ['scrub', 0.6, 4, 40, { herd: 3 }],
      ['succulent', 0.7, 1.5, 24, { herd: 4 }], ['lowbush', 0.3, 3, 30]],
    rock: 'boulder', rockTint: GRANITE,
  },
  // the wet tropics: thick, broad-leaved and deep green
  tropical: {
    lush: { lush: 3, tuft: 3, turf: 2, broadleaf: 1.4, fern: 0.8, tall: 0.5 }, dry: { straw: 1, tuft: 2, turf: 2 }, bare: { turf: 2, weeds: 1 }, wood: { fern: 3, broadleaf: 2, turf: 1 },
    flowers: { share: 0.1, kinds: ['pink', 'orange', 'yellow', 'daisy'] },
    extras: [['broadleaf', 1.6, 2.5, 34, { herd: 3 }], ['fern', 1.0, 3, 34, { herd: 3 }], ['bush', 0.25, 6, 40], ['lowbush', 0.4, 3, 30],
      stones(2, 4), rocks('mossrock', 0.1, 4, 40)],
    rock: 'mossrock', density: 1.15,
  },
  // tropical shore and town gardens
  tropicaltown: {
    lush: { turf: 4, tuft: 2, weeds: 0.6, broadleaf: 0.3 }, dry: { turf: 2, drytuft: 1, dryturf: 1 }, bare: { dryturf: 1, turf: 0.5 }, wood: { fern: 2, turf: 1 },
    flowers: { share: 0.1, kinds: ['pink', 'orange', 'yellow'] },
    extras: [['broadleaf', 0.5, 3, 30, { herd: 3 }], ['lowbush', 0.25, 3, 30]],
    rock: 'mossrock', density: 0.75,
  },
  // paddy country: the road banks are thick with grass and weeds
  rice: {
    lush: { tuft: 4, lush: 3, turf: 2, weeds: 1.2, tall: 1 }, dry: { tuft: 2, straw: 2, turf: 1 }, bare: { turf: 2, weeds: 1 }, wood: { fern: 3, broadleaf: 1.5, tuft: 1 },
    flowers: { share: 0.07, kinds: ['pink', 'yellow', 'daisy', 'blue'] },
    extras: [['broadleaf', 0.45, 2, 12, { herd: 3 }], ['fern', 0.4, 2, 20, { on: 'wood' }], ['fern', 0.3, 2, 14, { herd: 3 }], stones(1.5, 3)],
    rock: 'mossrock', fields: true,
  },
  // Sapa and the Himalayan middle hills: rice banks in cool mist
  hillrice: {
    lush: { tuft: 4, lush: 2, turf: 3, weeds: 1, fern: 0.5 }, dry: { straw: 2, tuft: 2, turf: 1 }, bare: { turf: 2, weeds: 1 }, wood: { fern: 3, tuft: 1, broadleaf: 0.5 },
    flowers: { share: 0.1, kinds: ['daisy', 'yellow', 'pink', 'blue'] },
    extras: [['fern', 0.8, 2, 30, { herd: 3 }], rocks('mossrock', 0.35, 2, 40), stones(4, 6), ['shrublet', 0.35, 3, 30], ['lowbush', 0.3, 3, 30]],
    rock: 'mossrock', fields: true,
  },
  // temperate woodland in autumn: fading grass, fern turned rust, fallen wood
  autumnwood: {
    lush: { tuft: 3, straw: 2, turf: 3, weeds: 0.6 }, dry: { straw: 3, drytuft: 2, dryturf: 1 }, bare: { dryturf: 2, turf: 1 }, wood: { fern: 3, turf: 1.5, straw: 1 },
    tints: { fern: [1.45, 1.0, 0.55] },
    flowers: { share: 0.08, kinds: ['daisy', 'blue', 'yellow'] },
    extras: [['fern', 0.6, 3, 30, { herd: 3, tint: [1.45, 1.0, 0.55] }], ['shrublet', 0.35, 3, 30], ['lowbush', 0.3, 3, 30], rocks('mossrock', 0.3, 2, 40),
      stones(4, 6), ['twigs', 0.4, 2, 30], ['stump', 0.08, 5, 35, { on: 'wood' }], ['log', 0.04, 6, 35, { on: 'wood' }]],
    rock: 'mossrock',
  },
  // Japan's coast and hills
  japan: {
    lush: { tuft: 3, turf: 3, lush: 1.5, weeds: 0.6, clover: 0.8 }, dry: { straw: 2, tuft: 1, turf: 1 }, bare: { turf: 2, weeds: 1 }, wood: { fern: 3, turf: 1 },
    flowers: { share: 0.12, kinds: ['daisy', 'yellow', 'blue', 'pink'] },
    extras: [['fern', 0.7, 3, 34, { on: 'wood', herd: 3 }], ['lowbush', 0.4, 3, 30], ['shrublet', 0.3, 3, 30], rocks('mossrock', 0.15, 3, 40), stones(2, 4)],
    rock: 'mossrock',
  },
  // the Đà Lạt highlands: pine country that lives by its flowers
  dalat: {
    lush: { tuft: 3, turf: 2, lush: 1, weeds: 0.6 }, dry: { straw: 2, tuft: 2 }, bare: { turf: 2, weeds: 1 }, wood: { fern: 2, turf: 1, tuft: 1 },
    flowers: { share: 0.34, kinds: ['orange', 'pink', 'blue', 'daisy', 'yellow'] },
    extras: [['fern', 0.5, 3, 34, { herd: 3 }], ['shrublet', 0.35, 3, 30], ['bush', 0.15, 6, 40], rocks('mossrock', 0.1, 3, 40), stones(2, 4)],
    rock: 'mossrock',
  },
  // a flower village or flower field: bloom everywhere
  flowers: {
    lush: { tuft: 1, turf: 1 }, dry: { tuft: 1, turf: 1 }, bare: { turf: 1 }, wood: { turf: 1 },
    flowers: { share: 0.88, kinds: ['poppy', 'yellow', 'pink', 'daisy', 'orange', 'lavender', 'blue', 'skyflower'], run: 7 },
    extras: [['shrublet', 0.2, 4, 30]], rock: 'mossrock', density: 1.25,
  },
  // the banks between the bulb fields
  bulbs: {
    lush: { tuft: 3, turf: 2, lush: 1, clover: 0.6 }, dry: { tuft: 2, turf: 1 }, bare: { turf: 2, weeds: 0.5 }, wood: { turf: 1 },
    flowers: { share: 0.46, kinds: ['yellow', 'daisy', 'poppy', 'pink', 'yellow', 'blue'], run: 10 },
    extras: [['shrublet', 0.1, 4, 30]], rock: 'mossrock',
  },
  // northern pasture with lupins (New Zealand's Mackenzie country in December, Norway's June)
  lupins: {
    lush: { tuft: 3, straw: 2, drytuft: 1.5, turf: 2 }, dry: { drytuft: 3, straw: 2 }, bare: { dryturf: 2, drytuft: 1 }, wood: { turf: 1, fern: 1 },
    flowers: { share: 0.55, kinds: ['lavender', 'skyflower', 'lavender', 'pink', 'blue'], run: 9 },
    extras: [stones(6, 9), rocks('mossrock', 0.25, 2, 40), ['shrublet', 0.2, 4, 30]],
    rock: 'mossrock', density: 1.1,
  },
  // towns: what is green is mown, with a daisy or two
  city: {
    lush: { turf: 5, clover: 2, tuft: 0.5, weeds: 0.4 }, dry: { turf: 2, dryturf: 1 }, bare: { turf: 0.4, weeds: 0.2 }, wood: { turf: 2, fern: 0.5 },
    flowers: { share: 0.08, kinds: ['daisy', 'yellow', 'clover'] },
    extras: [['lowbush', 0.12, 4, 30]], rock: 'mossrock', density: 0.6, mown: true,
  },
  drytown: {
    lush: { dryturf: 2, turf: 1, drytuft: 0.5 }, dry: { dryturf: 1 }, bare: { dryturf: 0.25 }, wood: { dryturf: 1 },
    flowers: null, extras: [stones(2, 5)], rock: 'dryrock', density: 0.4, mown: true,
  },
};

// destination -> biome; a list gives one for each stretch of its road, in order
const PLACE = {
  // the four first regions, by what the chunk is (world.js)
  'usa-coast': 'tropicaltown', 'usa-city': 'city', 'usa-hills': 'canyon',
  'europe-coast': 'med', 'europe-city': 'city', 'europe-hills': 'alpine',
  'japan-coast': 'japan', 'japan-city': 'city', 'japan-hills': 'japan',
  'iceland-coast': 'blacksand', 'iceland-city': 'city', 'iceland-hills': 'volcanic',
  'tz-serengeti': 'savanna',
  'eg-cairo': ['drytown', 'drytown', 'drytown', 'rice', 'desert'],
  'ma-marrakech': ['drytown', 'drytown', 'drymed', 'drymed', 'drymed', 'drymed'],
  'za-capetown': ['city', 'fynbos', 'fynbos', 'fynbos', 'fynbos', 'fynbos'],
  'au-sydney': ['city', 'city', 'city', 'city', 'meadow', 'meadow'],
  'nz-southisland': ['meadow', 'lupins', 'lupins', 'steppe', 'meadow', 'alpine'],
  'au-uluru': 'outback',
  'pf-borabora': 'tropical',
  'cu-havana': ['tropicaltown', 'tropicaltown', 'tropicaltown', 'tropicaltown', 'tropicaltown', 'tropicaltown'],
  'mx-guanajuato': 'mexico',
  'br-rio': ['tropicaltown', 'tropicaltown', 'tropicaltown', 'tropical', 'tropical'],
  'pe-cusco': ['steppe', 'steppe', 'steppe', 'steppe', 'drytown', 'drytown'],
  'ca-rockies': 'alpine',
  'ar-patagonia': ['steppe', 'steppe', 'steppe', 'autumnwood', 'autumnwood'],
  'us-newyork': ['city', 'city', 'city', 'autumnwood', 'city', 'autumnwood'],
  'cn-greatwall': 'autumnwood',
  'cn-guilin': ['rice', 'rice', 'rice', 'tropicaltown', 'rice'],
  'cn-shanghai': 'city',
  'kr-seoul': ['city', 'city', 'city', 'city', 'autumnwood'],
  'th-krabi': ['tropical', 'tropical', 'tropical', 'tropical', 'tropicaltown'],
  'th-bangkok': 'tropicaltown',
  'id-bali': ['tropical', 'rice', 'tropical', 'tropical', 'tropical'],
  'sg-marina': 'tropicaltown',
  'gb-london': 'city',
  'gb-highlands': ['moor', 'moor', 'moor', 'moor', 'meadow'],
  'nl-tulips': ['bulbs', 'meadow', 'meadow', 'meadow', 'flowers'],
  'no-fjord': ['lupins', 'alpine', 'alpine', 'alpine', 'moor'],
  'ch-lauterbrunnen': 'alpine',
  'cz-prague': ['city', 'city', 'city', 'city', 'city', 'city', 'meadow'],
  'it-amalfi': 'med',
  'it-toscana': ['tuscany', 'tuscany', 'tuscany', 'med', 'tuscany', 'med'],
  'gr-santorini': 'aegean',
  'fr-provence': 'provence',
  'pt-lisboa': ['city', 'city', 'city', 'drytown', 'med'],
  'hr-dalmacija': 'med',
  'es-barcelona': ['drytown', 'city', 'city', 'city', 'city', 'med'],
  'vn-hoian': ['rice', 'rice', 'tropicaltown', 'tropicaltown', 'rice', 'rice'],
  'in-agra': ['rice', 'drytown', 'meadow', 'rice', 'rice'],
  'in-jaipur': ['drymed', 'drymed', 'drymed', 'drytown', 'drytown', 'meadow'],
  'in-kerala': ['tropical', 'tropical', 'rice', 'tropical', 'tropical'],
  'np-pokhara': ['hillrice', 'hillrice', 'hillrice', 'hillrice', 'alpine'],
  'tr-cappadocia': 'steppe',
  'tr-istanbul': ['meadow', 'meadow', 'city', 'city', 'city', 'flowers'],
  'jo-wadirum': 'desert',
  'ae-dubai': ['drytown', 'drytown', 'drytown', 'drytown', 'desert'],
  'vn-halong': 'tropicaltown',
  'vn-sapa': ['city', 'hillrice', 'hillrice', 'hillrice', 'hillrice', 'hillrice'],
  'vn-danang': 'tropicaltown',
  'vn-saigon': 'tropicaltown',
  'vn-dalat': ['dalat', 'flowers', 'dalat', 'dalat', 'dalat', 'city'],
  'vn-haivan': ['tropical', 'tropical', 'tropical', 'tropical', 'tropical', 'tropicaltown'],
};

const CONTINENT = { africa: 'drymed', oceania: 'meadow', 'north-america': 'meadow', 'south-america': 'steppe', asia: 'rice', europe: 'meadow', 'middle-east': 'desert' };

export function biomeFor(place, segment = 0, continent = 'europe') {
  const entry = PLACE[place];
  const name = Array.isArray(entry) ? entry[Math.min(segment, entry.length - 1)] : entry;
  return name || CONTINENT[continent] || 'meadow';
}

// places far enough from the equator that their season shows on the grass
export const SEASONAL = new Set(['meadow', 'bulbs', 'alpine', 'moor', 'volcanic', 'tuscany', 'provence', 'autumnwood', 'japan', 'lupins', 'city', 'med']);
