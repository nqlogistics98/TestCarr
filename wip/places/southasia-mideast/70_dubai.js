
/* ====================================================================================
   DUBAI: dhows and abras on the Creek, the wind towers of Al Fahidi, the spice and gold souk, the
   glass boulevard with its needle tower and fountains, and the red dunes outside the city.
   ==================================================================================== */
// coral-stone courtyard house with its barjeel wind tower and mangrove-pole spouts
function windHouse(b, v, r) {
  const tone = ['#dcc4a0', '#d4b48c', '#e6d4b4'][v], wall = `plaster${tone}`, trim = 'plaster#ecdcc0', W = [9, 7.5, 11][v], H = [4.6, 6.4, 3.9][v];
  const wood = 'wood#4a2e18';
  b.box(-W / 2 - 0.2, -1, -6, W / 2 + 0.2, 0.3, 2.3, 'stone#c4ac88');
  b.box(-W / 2, 0.3, -5.8, W / 2, H, 2, wall, { top: false });
  b.box(-W / 2, H, -5.8, W / 2, H + 0.12, 2, 'plaster#c8b08c');
  // coral-rag footing where the plaster has worn away
  b.box(-W / 2 - 0.02, 0.3, 1.98, W / 2 + 0.02, 0.95, 2.03, 'rubble#c2a882', { top: true });
  parapet(b, -W / 2, W / 2, H + 0.12, 1.95, { mat: wall, trim, merlon: 'square', step: [0.8, 1.1, 0.65][v], h: 0.55 });
  // the tall blind niches that relieve these walls
  const niche = (x, y0, y1, w = 0.62) => archBay(b, { x0: x - w / 2 - 0.08, x1: x + w / 2 + 0.08, y0, y1: y1 + 0.1, z: 2.035, type: 'pointed', w, sill: y0 + 0.06, apex: y1, depth: 0.09, wall, fill: `plaster${['#c2a882', '#bc9c76', '#ccb896'][v]}`, trim, trimW: 0.05, seg: 8 });
  const lattice = (x, y, w = 1, h = 1.3) => b.opening(x - w / 2, y, x + w / 2, y + h, 2.01, 'lattice#4a2e18', { wall, frame: wood, depth: 0.18 });
  if (v === 0) {
    archBay(b, { x0: -1.3, x1: 1.3, y0: 0.3, y1: 3.6, z: 2.02, type: 'pointed', w: 1.6, sill: 0.32, apex: 3.2, depth: 0.3, wall, fill: 'door#5a3418', trim, trimW: 0.2 });
    for (const x of [-W / 2 + 1.1, W / 2 - 1.1]) {
      lattice(x, 1.5);
      archBay(b, { x0: x - 0.6, x1: x + 0.6, y0: 3.0, y1: H - 0.1, z: 2.02, type: 'round', w: 0.7, sill: 3.1, apex: Math.min(H - 0.3, 3.9), depth: 0.16, wall, fill: 'lattice#c8a878', trim });
    }
    for (const x of [-2.05, 2.05]) niche(x, 1.2, 3.5);
  } else if (v === 1) {
    // two floors, with a screened timber balcony over an off-centre door
    archBay(b, { x0: -2.9, x1: -0.7, y0: 0.3, y1: 3.0, z: 2.02, type: 'round', w: 1.35, sill: 0.32, apex: 2.75, depth: 0.28, wall, fill: 'door#3a5a5a', trim, trimW: 0.16 });
    for (const x of [0.7, 2.4]) lattice(x, 1.3, 0.8, 1.1);
    b.box(-2.7, 3.45, 2, 1.1, 3.62, 2.75, wood, { bottom: true });
    for (let x = -2.6; x <= 1.05; x += 0.73) { b.box(x - 0.05, 3.62, 2.66, x + 0.05, 5.45, 2.76, wood); b.beam(V(x, 2.95, 2.02), V(x, 3.45, 2.62), 0.08, wood); }
    for (let x = -2.6; x < 0.9; x += 0.73) b.quad(V(x + 0.05, 3.62, 2.7), V(x + 0.68, 3.62, 2.7), V(x + 0.68, 5.3, 2.7), V(x + 0.05, 5.3, 2.7), 'lattice#6a4424');
    b.quad(V(-2.95, 5.3, 3.0), V(1.35, 5.3, 3.0), V(1.35, 5.65, 2.02), V(-2.95, 5.65, 2.02), 'wood#6a4426', { double: true });
    for (const x of [2.1, 3.0]) niche(x, 3.5, 5.6, 0.55);
    b.box(-W / 2 - 0.05, 3.15, 1.95, -2.75, 3.3, 2.12, trim).box(1.15, 3.15, 1.95, W / 2 + 0.05, 3.3, 2.12, trim);
  } else {
    // a long low courtyard front: a great studded gate between niches, small high windows
    archBay(b, { x0: -1.7, x1: 1.7, y0: 0.3, y1: H - 0.05, z: 2.02, type: 'flat', w: 2.5, sill: 0.32, apex: 3.15, depth: 0.34, wall, fill: 'door#6a3c1c', trim, trimW: 0.24 });
    b.box(-0.05, 0.3, 1.66, 0.05, 3.15, 1.74, wood);
    for (let y = 0.8; y < 3; y += 0.55) for (let x = -1.05; x < 1.1; x += 0.42) ball(b, x, y, 1.72, 0.035, 0.035, 0.03, 'metal#b8903a', { seg: 5, rings: 3 });
    for (const x of [-4.4, -3.3, -2.2, 2.2, 3.3, 4.4]) { niche(x, 1.15, 2.75, 0.55); lattice(x, 3.05, 0.34, 0.45); }
  }
  for (let x = -W / 2 + 0.5; x < W / 2; x += 0.75) tube(b, [V(x, H - 0.35, 1.9), V(x, H - 0.4, 2.55)], [0.06, 0.055], 'wood#4a3320', { seg: 6 });
  // the lane walls: a few high screened windows and the roof spouts
  for (const sd of [-1, 1]) b.at(sd * (W / 2 + 0.012), 0, -1.6, sd * HALF_PI, () => { for (const x of [-2.6, -0.4, 1.8]) b.opening(x, H - 2.0, x + 0.6, H - 1.15, 0, 'lattice#4a2e18', { wall, frame: wood, depth: 0.03 }); for (const x of [-1.5, 0.8]) b.beam(V(x, H - 0.3, 0), V(x, H - 0.36, 0.55), 0.09, wood); });
  // the barjeel: four open faces split by crossed baffles, poles poking out
  const tx = (v === 1 ? -1 : 1) * (W / 2 - [1.8, 1.7, 3.4][v]), tz = [-2.6, -1.2, -3.4][v], y = H + 0.1, t = [1.45, 1.25, 1.6][v], top = y + [6.2, 5.2, 6.8][v], tw = `paint${tone}`;
  // (painted render, not the wall layer: the street dresser must read the house's roof, not the tower's top, as its roof)
  b.box(tx - t, y, tz - t, tx + t, y + 2.2, tz + t, tw);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(tx + dx * t - 0.22, y + 2.2, tz + dz * t - 0.22, tx + dx * t + 0.22, top, tz + dz * t + 0.22, tw);
  for (let k = 0; k < 4; k++) b.at(tx, 0, tz, k * HALF_PI, () => {
    b.box(-0.09, y + 2.2, -0.05, 0.09, top - 0.6, t + 0.05, tw);
    for (const x of [-t * 0.55, t * 0.55]) b.box(x - 0.09, y + 2.2, t - 0.16, x + 0.09, top - 0.9, t, tw);
    archBay(b, { x0: -t + 0.1, x1: 0, y0: top - 1.3, y1: top - 0.25, z: t, type: 'pointed', w: t - 0.45, sill: top - 1.29, apex: top - 0.45, depth: 0.14, wall: tw, fill: 'paint#2a1c10' });
    archBay(b, { x0: 0, x1: t - 0.1, y0: top - 1.3, y1: top - 0.25, z: t, type: 'pointed', w: t - 0.45, sill: top - 1.29, apex: top - 0.45, depth: 0.14, wall: tw, fill: 'paint#2a1c10' });
    for (const x of [-0.8, 0.8]) for (const h of [y + 2.4, top - 1.5]) tube(b, [V(x, h, t), V(x, h, t + 0.55)], [0.05, 0.045], 'wood#4a3320', { seg: 5 });
  });
  b.box(tx - t - 0.15, top - 0.25, tz - t - 0.15, tx + t + 0.15, top, tz + t + 0.15, trim);
  parapet(b, tx - t, tx + t, top, tz + t + 0.1, { mat: tw, trim, merlon: 'square', step: 0.6, h: 0.4 });
  // bougainvillea tumbling over one corner: many small sprays, not balls
  if (v !== 1) for (let i = 0; i < 130; i++) { const u = r(), x = W / 2 - 0.2 - u * u * 1.9, yy = 0.5 + Math.pow(r(), 0.7) * (H - 0.6) * (1 - u * 0.6), z = 2.1 + r() * 0.32; leaf(b, V(x, yy, z), V(r() - 0.5, r() * 0.5 - 0.3, r() * 0.5).normalize().multiplyScalar(0.2 + r() * 0.12), 0.14, r() < 0.45 ? 'leaf#3a6a2c' : r() < 0.6 ? 'leaf#e0448c' : 'leaf#c82a70'); }
  else for (const x of [-W / 2 + 0.6, W / 2 - 0.6]) { turned(b, x, 0.3, 2.55, [[0.22, 0], [0.34, 0.35], [0.28, 0.55], [0.3, 0.6]], 'paint#a8623a', { seg: 10 }); for (let i = 0; i < 40; i++) leaf(b, V(x + (r() - 0.5) * 0.3, 0.9 + r() * 0.5, 2.55 + (r() - 0.5) * 0.3), V(r() - 0.5, 0.3 + r(), r() - 0.5).normalize().multiplyScalar(0.3), 0.12, 'leaf#4a7a30'); }
}

// wooden cargo dhow moored along the Creek with its load under tarpaulin
function dhow(b, seed) {
  const r = rng(seed);
  const rim = ['paint#2a6a8a', 'paint#8a2a1c', 'paint#2a6a4a'][seed % 3];
  b.hull(0, -0.3, 0, 26, 7.2, 3.2, 'wood#8a5830', { sheer: 2.6, stern: 0.3, seg: 24, rim, deck: 'wood#8a6a48' });
  // the planking: strakes following the curve of the hull, a painted wale, the high curved stem and sternpost
  const side = (u, k, sg) => {
    const e = Math.abs(u * 2 - 1), wide = 3.6 * (u < 0.5 ? 0.3 + 0.7 * Math.sin(u * Math.PI) : Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.7));
    const top = 3.2 + 2.6 * Math.pow(e, 2.4), mid = 3.2 * 0.35 + 2.6 * e ** 4 * 0.6;
    return V((u - 0.5) * 26, -0.3 + lerp(mid, top, k), sg * (wide * lerp(0.82, 1, k) + 0.04));
  };
  for (const sg of [-1, 1]) for (const [k, m, w] of [[0.02, 'wood#5a3618', 0.1], [0.3, 'wood#5a3618', 0.07], [0.55, 'wood#6a421e', 0.07], [0.8, rim, 0.34]]) for (let i = 0; i < 24; i++) b.beam(side(i / 24, k, sg), side((i + 1) / 24, k, sg), w, m);
  tube(b, [V(12.6, 4.6, 0), V(13.9, 6.4, 0), V(14.6, 7.9, 0)], [0.28, 0.2, 0.09], 'wood#5a3618', { seg: 7 });
  tube(b, [V(-12.6, 4.6, 0), V(-13.3, 5.9, 0), V(-13.3, 6.7, 0)], [0.3, 0.22, 0.14], 'wood#5a3618', { seg: 7 });
  b.railing(V(-12.2, 5.0, -1.3), V(-12.2, 5.0, 1.3), 0.8, rim, { gap: 0.35 });
  b.box(-10.5, 2.6, -2.6, -6, 5.0, 2.6, 'wood#9a6a3a').box(-10.8, 5.0, -2.9, -5.6, 5.2, 2.9, 'paint#e8e0cc', { bottom: true });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.quad(V(-9.8 + i * 1.3, 3.4, s * 2.62), V(-8.9 + i * 1.3, 3.4, s * 2.62), V(-8.9 + i * 1.3, 4.4, s * 2.62), V(-9.8 + i * 1.3, 4.4, s * 2.62), 'window', { double: true });
  b.beam(V(2, 2, 0), V(3, 13, 0), 0.3, 'wood#6a4420').beam(V(-4, 9, 0), V(9, 12.5, 0), 0.14, 'wood#6a4420');
  b.beam(V(3, 13, 0), V(12, 3.4, 0), 0.03, 'fabric#d8d0c0').beam(V(3, 13, 0), V(-8, 5.2, 0), 0.03, 'fabric#d8d0c0');
  for (let i = 0; i < 26; i++) { const x = -4.5 + r() * 12, z = (r() - 0.5) * 3.8, s = 0.45 + r() * 0.55, y = 2.0 + (i > 17 ? 1 : 0); b.box(x - s, y, z - s * 0.7, x + s, y + s * 1.2, z + s * 0.7, pick(r, ['paint#b8904c', 'fabric#2a5a9a', 'fabric#c8c0a8', 'paint#8a6a40', 'fabric#3a7a5a', 'paint#d8d4c8'])); }
  b.quad(V(-10.6, 5.2, 0), V(-9, 5.2, 0), V(-9, 6.4, 0), V(-10.6, 6.4, 0), 'fabric#c8202a', { double: true });
  person(b, { x: 9, y: 2.3, z: 1, ry: 0.4, outfit: 'shirt', top: '#3a5a8a', bottom: '#6a6a72', head: 'cap', skin: SKIN.south[seed % 4], seed });
}
function abra(b, seed) {
  b.hull(0, -0.12, 0, 9.5, 3.0, 0.9, 'wood#8a5428', { sheer: 0.7, stern: 0.55, seg: 16, rim: 'wood#5a3418', deck: 'wood#9a7a52' });
  b.box(-2.4, 0.66, -0.55, 2.4, 1.0, 0.55, 'wood#7a4a26');
  for (const x of [-2.7, 2.7]) for (const z of [-0.9, 0.9]) b.beam(V(x, 0.6, z), V(x, 2.35, z), 0.07, 'metal#8a8a90');
  b.box(-3.1, 2.35, -1.2, 3.1, 2.48, 1.2, seed % 2 ? 'fabric#2a5a9a' : 'fabric#1f6a5a', { bottom: true });
  const r = rng(seed);
  for (let i = 0; i < 9; i++) { const x = -2 + (i % 5), s = i % 2 ? 1 : -1; if (r() < 0.8) person(b, { x, y: 0.56, z: s * 0.5, ry: s > 0 ? 0 : Math.PI, pose: 'sit', outfit: pick(r, ['shirt', 'kandura', 'abaya', 'shirt']), top: pick(r, ['#e8e4da', '#2a3a5a', '#8a3a3a', '#1c1c22', '#4a6a4a']), head: pick(r, ['hair', 'ghutra', 'hijab', 'cap']), headColor: '#e8e4da', skin: pick(r, [...SKIN.arab, ...SKIN.south]), seed: seed * 10 + i }); }
  person(b, { x: -3.7, y: 0.45, pose: 'sit', ry: HALF_PI, outfit: 'kurta', top: '#c8c0b0', bottom: '#4a4a50', head: 'cap', skin: SKIN.south[1], beard: '#2a2420', hold: true, seed: seed + 3 });
}

// covered souk bay: timber roof on arches with shopfronts, lamps hanging
function soukBay(b, v, sign, r) {
  const wall = 'plaster#d8bc94';
  b.box(-4, -0.8, -3.4, 4, 0.12, 1.6, 'stone#b89c78');
  b.box(-4, 0.12, -3.4, 4, 4.8, -0.6, wall, { top: false });
  b.quad(V(-3.2, 0.14, -0.57), V(3.2, 0.14, -0.57), V(3.2, 2.9, -0.57), V(-3.2, 2.9, -0.57), 'shop');
  b.sign(sign, 0, 3.4, -0.5, { width: 4.2 });
  for (const x of [-3.9, 3.9]) b.box(x - 0.16, 0.1, 1.2, x + 0.16, 4.4, 1.5, 'wood#5a3a20');
  b.box(-4, 4.4, 1.15, 4, 4.65, 1.55, 'wood#5a3a20');
  for (let x = -3.75; x <= 3.8; x += 0.75) b.box(x - 0.07, 4.65, -0.7, x + 0.07, 4.82, 2.2, 'wood#6a4426');
  b.box(-4, 4.82, -3.4, 4, 4.92, 2.0, 'thatch#b89460', { bottom: true });
  parapet(b, -4, 4, 4.92, -0.65, { mat: wall, trim: 'plaster#ecdcc0', merlon: 'square', step: 0.9, h: 0.5 });
  for (const x of [-2, 2]) { b.beam(V(x, 4.6, 0.5), V(x, 3.7, 0.5), 0.015, 'metal#8a6a30'); turned(b, x, 3.2, 0.5, [[0.03, 0], [0.18, 0.12], [0.2, 0.34], [0.08, 0.48]], 'metal#b8903a', { seg: 8 }); ball(b, x, 3.45, 0.5, 0.11, 0.15, 0.11, { l: 'paint', c: '#ffc060', glow: 2 }, { seg: 6, rings: 4 }); }
  if (v === 0) { const cols = ['#c82a18', '#e8a81a', '#8a5a1a', '#5a6a2a', '#d8661a', '#e8d8b0', '#7a1c2a']; cols.forEach((c, i) => { const x = -2.6 + i * 0.86; turned(b, x, 0.12, 0.25, [[0.3, 0], [0.4, 0.35], [0.36, 0.5]], 'fabric#c8a878', { seg: 10 }); turned(b, x, 0.55, 0.25, [[0.35, 0], [0.22, 0.2], [0.02, 0.4]], `fabric${c}`, { seg: 10 }); }); }
  else if (v === 1) { b.box(-2.9, 0.12, -0.1, 2.9, 1.0, 0.45, 'wood#3a2414'); for (let i = 0; i < 46; i++) { const x = -2.7 + (i % 23) * 0.245, y = 1.04 + Math.floor(i / 23) * 0.05, z = 0.05 + Math.floor(i / 23) * 0.22; for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, c = ((k + 1) / 8) * TAU; b.beam(V(x + Math.cos(a) * 0.09, y, z + Math.sin(a) * 0.09), V(x + Math.cos(c) * 0.09, y, z + Math.sin(c) * 0.09), 0.022, 'metal#f0c040'); } } for (let i = 0; i < 16; i++) { const x = -2.6 + i * 0.35; b.beam(V(x, 2.7, -0.45), V(x, 2.05 - (i % 3) * 0.2, -0.45), 0.05, 'metal#ffd060'); ball(b, x, 1.95 - (i % 3) * 0.2, -0.45, 0.1, 0.1, 0.04, 'metal#f8c848', { seg: 8, rings: 4 }); } }
  else if (v === 2) { for (let i = 0; i < 12; i++) b.quad(V(-3.1 + i * 0.52, 1.0, 0.3), V(-2.7 + i * 0.52, 1.0, 0.3), V(-2.7 + i * 0.52, 3.0, 0.05), V(-3.1 + i * 0.52, 3.0, 0.05), `fabric${pick(r, ['#8a1c4a', '#c8761c', '#1f5a7a', '#d8c8a8', '#4a2a6a', '#1f6a4a'])}`, { double: true }); for (let i = 0; i < 7; i++) b.at(-2.7 + i * 0.9, 0.25, 0.8, HALF_PI, () => tube(b, [V(-0.4, 0, 0), V(0.4, 0, 0)], [0.13, 0.13], `fabric${pick(r, ['#8a1c4a', '#c8761c', '#1f5a7a', '#a82a2a'])}`, { seg: 8 })); }
  else { for (let i = 0; i < 11; i++) { const x = -2.8 + i * 0.56; turned(b, x, 1.0, 0.1, [[0.1, 0], [0.19, 0.14], [0.08, 0.34], [0.05, 0.5], [0.09, 0.56], [0.02, 0.7]], 'metal#c8963c', { seg: 10 }); } b.box(-3, 0.12, -0.15, 3, 1.0, 0.35, 'wood#5a3a20'); }
}

// glass towers: floor bands of windows around a plan that steps and turns as it rises
function tower(b, kind, seed) {
  const r = rng(seed), floors = [38, 46, 30, 54][kind], fh = 3.6;
  const skin = ['glass#5a86a8', 'glass#a89068', 'glass#4a8a86', 'glass#8a96a8'][kind];
  const plan = (i) => { const t = i / floors; if (kind === 0) return { w: 14, d: 14, a: t * 1.1 }; if (kind === 1) return { w: 17 - (t > 0.55 ? 3.5 : 0) - (t > 0.82 ? 3.5 : 0), d: 13 - (t > 0.7 ? 3 : 0), a: 0 }; if (kind === 2) return { w: 20 * (0.55 + 0.45 * Math.sin(Math.PI * (0.18 + t * 0.78))), d: 10, a: 0 }; return { w: 15 * (1 - t * 0.55), d: 15 * (1 - t * 0.55), a: Math.PI / 4 * (i % 2 === 0 ? 0 : 0) }; };
  for (let i = 0; i < floors; i++) {
    const { w, d, a } = plan(i);
    b.at(0, i * fh, 0, a, () => {
      const c = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
      for (let k = 0; k < 4; k++) {
        const [x0, z0] = c[k], [x1, z1] = c[(k + 1) % 4], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 4.6));
        for (let j = 0; j < n; j++) {
          const ax = lerp(x0, x1, j / n), az = lerp(z0, z1, j / n), bx = lerp(x0, x1, (j + 1) / n), bz = lerp(z0, z1, (j + 1) / n);
          b.quad(V(ax, 0.5, az), V(bx, 0.5, bz), V(bx, fh, bz), V(ax, fh, az), r() < 0.55 ? 'window' : skin);
        }
        b.quad(V(x0 * 1.02, 0, z0 * 1.02), V(x1 * 1.02, 0, z1 * 1.02), V(x1 * 1.02, 0.5, z1 * 1.02), V(x0 * 1.02, 0.5, z0 * 1.02), 'metal#d8dce0');
      }
    });
  }
  const { w, d, a } = plan(floors - 1), top = floors * fh;
  b.at(0, top, 0, a, () => { b.box(-w / 2, 0, -d / 2, w / 2, 1.4, d / 2, 'metal#c8ccd4'); if (kind === 1) b.pyramid(0, 1.4, 0, w * 0.7, d * 0.7, 9, 'metal#d8b868'); else turned(b, 0, 1.4, 0, [[0.7, 0], [0.35, 8], [0.05, 20]], 'metal#d0d4dc', { seg: 8 }); });
  // a glazed podium of lobbies and shops under a flat canopy
  b.box(-13, -1, -11, 13, 0.3, 11, 'concrete#b8b0a4').box(-12, 0.3, -10, 12, 5, 10, 'glass#3a5a70');
  for (const [ry, half, off] of [[0, 12, 10], [HALF_PI, 10, 12], [Math.PI, 12, 10], [-HALF_PI, 10, 12]]) b.at(0, 0, 0, ry, () => { for (let x = -half + 0.3; x < half - 2; x += 3) { b.quad(V(x, 0.5, off + 0.03), V(x + 2.6, 0.5, off + 0.03), V(x + 2.6, 3.6, off + 0.03), V(x, 3.6, off + 0.03), 'shop'); b.box(x + 2.65, 0.3, off - 0.1, x + 2.95, 5, off + 0.2, 'metal#c8ccd4'); } });
  b.box(-13.5, 4.9, -11.5, 13.5, 5.3, 11.5, 'metal#e0e2e6', { bottom: true });
}
// the needle: three buttressed wings stepping back in a spiral up to a single spire
function needle(b) {
  const wings = 3, H = 330, steps = 9;
  turned(b, 0, -2, 0, [[10, 0], [8, 120], [5.5, 230], [3.4, 290]], 'glass#8aa0b8', { seg: 18, color: (i, j) => col(i % 2 ? '#a8bccc' : '#7890a8') });
  for (let w = 0; w < wings; w++) b.at(0, 0, 0, (w / wings) * TAU, () => {
    for (let k = 0; k < steps; k++) {
      const top = (k + 1 + w / wings) / (steps + 1) * H * 0.82, out = 30 * (1 - k / steps), x = 5.5 - k * 0.28, zz = 6 + out;
      for (let y = k ? (k + w / wings) / (steps + 1) * H * 0.82 - 6 : -2; y < top; y += 4.2) {
        const y1 = Math.min(top, y + 4.2);
        for (const s of [-1, 1]) b.quad(V(s * x, y + 0.5, s > 0 ? zz : 2), V(s * x, y + 0.5, s > 0 ? 2 : zz), V(s * x, y1, s > 0 ? 2 : zz), V(s * x, y1, s > 0 ? zz : 2), hash(y * 3 + s + w + k) < 0.4 ? 'window' : 'glass#8aa4bc');
        b.quad(V(-x, y + 0.5, zz), V(x, y + 0.5, zz), V(x, y1, zz), V(-x, y1, zz), hash(y * 7 + w) < 0.5 ? 'window' : 'glass#9ab4c8');
        b.quad(V(-x, y, zz + 0.1), V(x, y, zz + 0.1), V(x, y + 0.5, zz + 0.1), V(-x, y + 0.5, zz + 0.1), 'metal#e0e4ea');
      }
      b.box(-x, top, 2, x, top + 1, zz, 'metal#d8dce4');
    }
  });
  turned(b, 0, 288, 0, [[3.4, 0], [2.6, 22], [1.4, 34], [1.0, 62], [0.25, 96], [0.05, 112]], 'metal#c8d0da', { seg: 12 });
  ball(b, 0, 401, 0, 0.6, 0.9, 0.6, { l: 'paint', c: '#ff5040', glow: 3 }, { seg: 6, rings: 4 });
}

function fountains(b) {
  for (let i = 0; i < 44; i++) {
    const u = i / 43, x = -34 + 68 * u, z = Math.sin(u * Math.PI * 3) * 6, h = 5 + 16 * Math.pow(Math.sin(u * Math.PI), 2) * (0.6 + 0.4 * Math.abs(Math.sin(u * 17)));
    const lean = Math.sin(u * Math.PI * 6) * 2.4;
    tube(b, [V(x, 0, z), V(x + lean * 0.25, h * 0.5, z), V(x + lean * 0.7, h * 0.85, z), V(x + lean, h, z)], [0.34, 0.2, 0.1, 0.02], { l: 'paint', c: '#e8f4ff', glow: 0.7 }, { seg: 6 });
    for (let k = 0; k < 9; k++) ball(b, x + lean + (hash(i * 11 + k) - 0.5) * 2.4, h - hash(i * 5 + k * 3) * h * 0.3, z + (hash(k + i) - 0.5) * 1.6, 0.11, 0.2, 0.11, { l: 'paint', c: '#dcecff', glow: 0.6 }, { seg: 5, rings: 3 });
    ball(b, x, 0.1, z, 0.6, 0.18, 0.6, { l: 'paint', c: '#ffd890', glow: 1.8 }, { seg: 7, rings: 3 });
  }
}

function dubaiSigns(kit) {
  const s = boards(kit);
  return {
    souk: [s('سوق التوابل', 'SPICE SOUK', '#6a2410'), s('سوق الذهب', 'GOLD SOUK', '#3a2a10', '#ffe28a'), s('الأقمشة', 'TEXTILE SOUK', '#1c3a5a'), s('التحف', 'ANTIQUES', '#2a4a3a')],
    abra: s('محطة العبرة', 'ABRA STATION', '#10513a', '#ffffff', 3.8), coffee: s('قهوة عربية', 'ARABIC COFFEE · DATES', '#4a2a14'), heritage: s('حي الفهيدي التاريخي', 'AL FAHIDI HISTORICAL', '#5a3418', '#fff0d0', 4.6), falcon: s('الصقارة', 'FALCONRY', '#5a3418'),
  };
}

async function dubaiInit(assets, kit) {
  const { parts, make, small, lod } = partsFor(kit, 'du');
  const sg = dubaiSigns(kit);
  for (let v = 0; v < 3; v++) make(`house${v}`, (b) => windHouse(b, v, rng(150 + v)));
  await kit.breathe();
  for (let v = 0; v < 3; v++) make(`dhow${v}`, (b) => dhow(b, 3 + v));
  make('abra0', (b) => abra(b, 2)); make('abra1', (b) => abra(b, 5));
  for (let v = 0; v < 4; v++) make(`souk${v}`, (b) => soukBay(b, v, sg.souk[v], rng(160 + v)));
  await kit.breathe();
  for (let k = 0; k < 4; k++) make(`tower${k}`, (b) => tower(b, k, 170 + k));
  await kit.breathe();
  make('needle', needle);
  make('fountains', fountains);
  await kit.breathe();
  lod('date', (b) => datePalm(b, rng(3)), (b) => datePalm(b, rng(3), 1));
  lod('ghaf', (b) => ghaf(b, rng(4)), (b) => ghaf(b, rng(4), 1));
  small('dry', (b) => drybush(b, rng(12), 0.75, '#b09868'));
  make('fence', (b) => {
    for (const x of [-2, 0]) b.beam(V(x, -0.3, 0), V(x, 1.15, 0), 0.08, 'wood#8a7456');
    for (const y of [0.45, 0.8, 1.08]) b.beam(V(-2, y, 0), V(2, y, 0), 0.015, 'metal#8a8478');
  });
  small('tuft', (b) => drybush(b, rng(6), 0.5, '#b0a070'));
  make('lamp', (b) => lamp(b, 'modern', 7));
  make('lantern', (b) => lamp(b, 'old', 3.4));
  make('soukbeam', (b) => {
    const wood = 'wood#6a4426', dk = 'wood#4a2e18';
    for (const s of [-1, 1]) {
      b.box(s * 6.45 - 0.16, -0.2, -0.16, s * 6.45 + 0.16, 6.9, 0.16, wood);
      b.beam(V(s * 6.4, 5.0, 0), V(s * 4.9, 6.45, 0), 0.16, dk);
    }
    for (const y of [6.55, 7.25]) b.box(-6.75, y, -0.13, 6.75, y + 0.2, 0.13, wood, { bottom: true });
    for (let x = -5.6; x < 5.7; x += 1.4) b.beam(V(x, 6.75, 0), V(x + 0.7, 7.25, 0), 0.07, dk).beam(V(x + 0.7, 7.25, 0), V(x + 1.4, 6.75, 0), 0.07, dk);
    for (let x = -6.6; x <= 6.65; x += 0.66) b.box(x - 0.06, 7.45, -0.55, x + 0.06, 7.55, 0.55, dk, { bottom: true });
    for (const x of [-3.2, 0, 3.2]) {
      b.beam(V(x, 6.55, 0), V(x, 6.05, 0), 0.02, 'metal#8a6a30');
      turned(b, x, 5.55, 0, [[0.03, 0], [0.17, 0.12], [0.19, 0.32], [0.07, 0.5]], 'metal#b8903a', { seg: 8 });
      ball(b, x, 5.8, 0, 0.11, 0.14, 0.11, { l: 'paint', c: '#ffc060', glow: 2 }, { seg: 6, rings: 4 });
    }
  });
  make('abrastop', (b) => {
    for (let i = 0; i < 5; i++) for (const z of [-1.6, 1.4]) b.beam(V(-5 + i * 2.5, -4, z), V(-5 + i * 2.5, 0.3, z), 0.3, 'wood#4a3624');
    b.box(-5.5, 0.15, -1.9, 5.5, 0.4, 1.8, 'wood#8a6a48', { bottom: true });
    for (const x of [-4, 4]) for (const z of [0.2, 1.4]) b.beam(V(x, 0.4, z), V(x, 3, z), 0.12, 'wood#5a3a20');
    b.hip(0, 3, 0.8, 9, 2.2, 1.0, 'thatch#b89460', { over: 0.5 });
    b.sign(sg.abra, 0, 2.6, 1.6, { width: 4 });
  });
  make('planter', (b) => {
    const r = rng(31);
    b.box(-4.2, -0.2, -0.9, 4.2, 0.42, 0.9, 'stone#d8d0c0');
    b.box(-4.0, 0.42, -0.72, 4.0, 0.5, 0.72, 'leaf#3c6a26');
    for (let x = -3.6; x < 3.7; x += 1.03) ball(b, x, 0.6, -0.4, 0.56, 0.24, 0.28, 'leaf#2f5a20', { seg: 6, rings: 3 });
    for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * 7.8, p = V(x, 0.52 + r() * 0.1, 0.32 + (r() - 0.5) * 0.5); b.tri(p, p.clone().add(V(0.13, 0.04, 0)), p.clone().add(V(0.06, 0.1, -0.08)), `leaf${x < -1.2 || x > 1.6 ? '#e8347a' : '#f4f0e8'}`); }
  });
  for (let v = 0; v < 2; v++) make(`podium${v}`, (b) => {
    const stone = v ? 'stone#d8ccb4' : 'paint#e4e0d8', W = v ? 17 : 19;
    b.box(-W / 2, -0.8, -7, W / 2, 0.15, 3.4, 'paving#c8c0b0');
    b.box(-W / 2 + 0.3, 0.15, -6.6, W / 2 - 0.3, 8.2, 0, stone, { top: false });
    b.quad(V(-W / 2 + 0.6, 0.2, 0.02), V(W / 2 - 0.6, 0.2, 0.02), V(W / 2 - 0.6, 3.7, 0.02), V(-W / 2 + 0.6, 3.7, 0.02), 'shop');
    b.quad(V(-W / 2 + 0.6, 4.6, 0.02), V(W / 2 - 0.6, 4.6, 0.02), V(W / 2 - 0.6, 7.4, 0.02), V(-W / 2 + 0.6, 7.4, 0.02), 'glass#9cc0cc');
    for (let x = -W / 2 + 0.45; x <= W / 2 - 0.4; x += (W - 0.9) / 6) b.box(x - 0.16, 0.15, -0.05, x + 0.16, 8.0, 0.22, stone);
    b.box(-W / 2 + 0.1, 3.75, -0.1, W / 2 - 0.1, 4.45, 0.45, stone, { bottom: true });
    b.box(-W / 2, 8.0, -6.9, W / 2, 8.45, 0.45, stone, { bottom: true });
    for (let i = 0; i < 3; i++) { const x = -W / 2 + 2.6 + i * (W - 5.2) / 2; if (v) awning(b, x - 2.0, x + 2.0, 3.45, 0.2, 1.7, `fabric${['#1f5a5a', '#8a2a2a', '#c89040'][i]}`, { poles: false, drop: 0.45 }); turned(b, x, 0.15, 2.2, [[0.04, 0], [0.04, 0.72], [0.42, 0.74], [0.42, 0.78]], 'metal#8a8a90', { seg: 12 }); for (const sx of [-0.75, 0.75]) b.box(x + sx - 0.22, 0.15, 1.95, x + sx + 0.22, 0.62, 2.45, 'wood#6a4a30'); if (!v) { b.beam(V(x, 0.78, 2.2), V(x, 2.5, 2.2), 0.05, 'metal#c8c8cc'); turned(b, x, 2.2, 2.2, [[1.3, 0], [0.7, 0.28], [0.02, 0.4]], 'fabric#eee6d4', { seg: 12 }); } }
  });
  make('mosque', (b) => {
    // the old quarter's mosque: a low arcaded hall of sandy render and its tall, slender minaret
    const w = floodlit('plaster', '#dcc29a'), t = floodlit('plaster', '#e8d4b0'), dk = 'plaster#c8ac84';
    b.box(-10, -1, -8, 8, 0.3, 1.6, 'stone#c4ac88').box(-9.6, 0.3, -7.6, 3.6, 5.4, -0.4, w, { top: false });
    for (let i = 0; i < 5; i++) archBay(b, { x0: -9.6 + i * 2.64, x1: -9.6 + (i + 1) * 2.64, y0: 0.3, y1: 5.4, z: 0.6, type: 'pointed', w: 1.85, sill: 0.32, apex: 4.3, depth: 1.0, wall: w, fill: i === 2 ? 'door#4a2e18' : 'lattice#8a6a42', trim: t, trimW: 0.14, seg: 10 });
    b.box(-9.7, 5.4, -7.7, 3.7, 5.65, 0.75, dk);
    parapet(b, -9.6, 3.6, 5.65, 0.7, { mat: w, trim: t, merlon: 'square', step: 0.75, h: 0.55 });
    for (const x of [-6.6, -3, 0.6]) { turned(b, x, 5.65, -4, [[1.55, 0], [1.55, 0.5]], w, { seg: 16 }); b.dome(x, 6.15, -4, 1.5, t, { h: 1.35, seg: 16 }); b.beam(V(x, 7.4, -4), V(x, 8.1, -4), 0.06, 'metal#d8b45a'); }
    b.box(4.4, 0.3, -2.8, 7.6, 9, 0.4, w);
    turned(b, 6, 9, -1.2, [[1.55, 0], [1.42, 11]], w, { seg: 8 });
    for (const [y, rr] of [[20, 2.1], [27.6, 1.65]]) {
      turned(b, 6, y - 1, -1.2, [[rr * 0.68, 0], [rr * 0.8, 0.45], [rr, 0.85], [rr, 1], [rr * 0.6, 1]], t, { seg: 8 });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(6 + Math.sin(a) * rr * 0.93, y, -1.2 + Math.cos(a) * rr * 0.93), V(6 + Math.sin(a) * rr * 0.93, y + 0.95, -1.2 + Math.cos(a) * rr * 0.93), 0.1, t); }
      turned(b, 6, y + 0.95, -1.2, [[rr * 0.98, 0], [rr * 0.98, 0.13], [rr * 0.9, 0.13]], t, { seg: 16 });
    }
    turned(b, 6, 20, -1.2, [[1.12, 0], [1.05, 6.6]], w, { seg: 8 });
    turned(b, 6, 27.6, -1.2, [[0.82, 0], [0.8, 3.2]], w, { seg: 8 });
    b.dome(6, 30.8, -1.2, 0.95, t, { h: 1.25, seg: 12 });
    b.beam(V(6, 31.9, -1.2), V(6, 33.4, -1.2), 0.08, 'metal#d8b45a');
    for (let i = 0; i < 9; i++) { const a = 0.6 + (i / 8) * (TAU - 1.2) + HALF_PI; ball(b, 6 + Math.cos(a) * 0.3, 33.7 + Math.sin(a) * 0.3, -1.2, 0.07, 0.07, 0.05, 'metal#d8b45a', { seg: 5, rings: 3 }); }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.39; for (const y of [12.5, 16.5]) b.at(6, y, -1.2, a, () => b.quad(V(-0.16, 0, 1.46), V(0.16, 0, 1.46), V(0.16, 1.1, 1.46), V(-0.16, 1.1, 1.46), 'window')); }
  });
  make('coffee', (b) => {
    for (const x of [-3, 3]) for (const z of [-2, 1]) b.beam(V(x, 0, z), V(x, 2.7, z), 0.12, 'wood#6a4426');
    b.box(-3.3, 2.7, -2.3, 3.3, 2.85, 1.3, 'thatch#b89460', { bottom: true });
    grid(b, 20, 8, (i, j) => V(-2.8 + i * 0.28, 0.05, -1.8 + j * 0.34), 'fabric', { flip: true, color: (i, j) => col(j === 0 || j === 8 || i === 0 || i === 20 ? '#e8d0a0' : (i + j) % 4 === 0 ? '#1c1c2a' : '#9a241c') });
    for (let i = 0; i < 5; i++) b.box(-2.7 + i * 1.1, 0.05, -2, -1.75 + i * 1.1, 0.6, -1.65, `fabric${i % 2 ? '#8a1c1c' : '#1c2a44'}`);
    turned(b, 0.3, 0.08, 0.1, [[0.12, 0], [0.19, 0.16], [0.09, 0.34], [0.12, 0.46], [0.02, 0.6]], 'metal#c8963c', { seg: 12 });
    turned(b, -0.4, 0.08, 0.2, [[0.3, 0], [0.34, 0.06]], 'metal#c8a860', { seg: 14 });
    for (let i = 0; i < 14; i++) ball(b, -0.4 + (hash(i) - 0.5) * 0.4, 0.17, 0.2 + (hash(i + 3) - 0.5) * 0.4, 0.045, 0.035, 0.07, 'paint#5a2a14', { seg: 6, rings: 3 });
    b.sign(sg.coffee, 0, 3.2, 1.2, { width: 3.6 });
  });
  make('heritage', (b) => { for (const x of [-2.4, 2.4]) b.box(x - 0.2, 0, -0.2, x + 0.2, 2.6, 0.2, 'plaster#d8bc94'); b.box(-2.6, 2.6, -0.3, 2.6, 2.85, 0.3, 'wood#5a3a20'); b.sign(sg.heritage, 0, 2.0, 0.22, { width: 4.6 }); });
  make('camels', (b) => { const t = ['#8a1c24', '#1c3a5a', '#2a5a3a']; for (let i = 0; i < 3; i++) beast(b, 'camel', { x: -3.6 + i * 3.4, z: (i % 2) * 1.0 - 0.5, ry: 1.3 + i * 0.3, seed: 190 + i, cloth: t[i], cloth2: t[(i + 1) % 3], pose: i === 2 ? 'lie' : 'stand' }); });
  make('caravan', (b) => { for (let i = 0; i < 5; i++) { const z = -i * 4.2; beast(b, 'camel', { z, ry: 0, seed: 200 + i, coat: i % 3 === 2 ? '#e0c8a0' : undefined, cloth: i % 2 ? '#1c3a5a' : '#8a1c24', pose: 'walk' }); if (i) b.beam(V(0, 2.2, z + 1.5), V(0, 1.7, z + 3.1), 0.02, 'fabric#8a7a60'); } folk(b, [{ x: 0.9, z: 3.0, pose: 'walk', outfit: 'kandura', top: '#f4f2ec', head: 'ghutra', headColor: '#b02a20', skin: SKIN.arab[1], seed: 206 }]); });
  make('falconer', (b) => {
    const falcon = (x, y, z) => { ball(b, x, y, z, 0.09, 0.15, 0.11, 'fabric#6a5640', { seg: 9, rings: 6 }); ball(b, x, y + 0.17, z + 0.03, 0.065, 0.065, 0.065, 'fabric#4a3a2a', { seg: 8, rings: 5 }); ball(b, x, y - 0.01, z + 0.07, 0.07, 0.11, 0.05, 'fabric#e8dcc8', { seg: 8, rings: 5 }); b.tri(V(x - 0.02, y + 0.17, z + 0.09), V(x + 0.02, y + 0.17, z + 0.09), V(x, y + 0.13, z + 0.14), 'paint#e8b830'); for (const s of [-1, 1]) b.tri(V(x + s * 0.08, y + 0.07, z), V(x + s * 0.1, y - 0.04, z - 0.04), V(x + s * 0.03, y - 0.3, z - 0.12), 'fabric#4a3a2a'); };
    falcon(0.3, 1.45, 0.3);
    for (let i = 0; i < 3; i++) { const x = 1.6 + i * 0.7; turned(b, x, 0, 0, [[0.14, 0], [0.04, 0.1], [0.035, 0.7], [0.13, 0.82], [0.12, 0.9]], 'wood#6a4426', { seg: 9 }); falcon(x, 1.08, 0); }
    b.sign(sg.falcon, -2.2, 1.6, 0, { width: 2.2 }); b.beam(V(-2.2, 0, 0), V(-2.2, 1.4, 0), 0.1, 'wood#6a4426');
  });
  make('camp', (b) => {
    b.at(0, 0, -3, 0, () => beitShaar(b, 210, 12));
    b.at(-1, 0, 2.4, 0, () => hearth(b));
    for (const x of [-8, -5.4, 6, 8.6]) { b.beam(V(x, 0, 2), V(x, 2.2, 2), 0.09, 'wood#5a3a20'); ball(b, x, 2.35, 2, 0.14, 0.2, 0.14, { l: 'paint', c: '#ffb050', glow: 2.8 }, { seg: 7, rings: 5 }); }
  });
  make('oryx', (b) => {
    // white Arabian oryx with their long straight horns
    const r = rng(215);
    for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 14, z = (r() - 0.5) * 8, ry = r() * 6, s = 0.85 + r() * 0.2; b.at(x, 0, z, ry, () => { ball(b, 0, 0.95 * s, 0, 0.3 * s, 0.34 * s, 0.62 * s, 'fabric#f2eee4', { seg: 12, rings: 8 }); tube(b, [V(0, 1.1 * s, 0.45 * s), V(0, 1.45 * s, 0.75 * s)], [0.17 * s, 0.1 * s], 'fabric#f2eee4', { seg: 7 }); ball(b, 0, 1.52 * s, 0.85 * s, 0.11 * s, 0.11 * s, 0.2 * s, 'fabric#eae4d8', { seg: 9, rings: 6 }); ball(b, 0, 1.46 * s, 1.0 * s, 0.07 * s, 0.07 * s, 0.07 * s, 'fabric#2a2018', { seg: 6, rings: 4 }); for (const sd of [-1, 1]) { tube(b, [V(sd * 0.05, 1.62 * s, 0.8 * s), V(sd * 0.11, 2.25 * s, 0.35 * s)], [0.028, 0.008], 'paint#2a2420', { seg: 5 }); for (const zz of [-0.4, 0.4]) tube(b, [V(sd * 0.17 * s, 0.85 * s, zz * s), V(sd * 0.18 * s, 0.42 * s, zz * s * 1.05), V(sd * 0.18 * s, 0, zz * s)], [0.085 * s, 0.045 * s, 0.035 * s], 'fabric#3a2a20', { seg: 6 }); } tube(b, [V(0, 1.05 * s, -0.6 * s), V(0, 0.55 * s, -0.72 * s)], [0.035, 0.05], 'fabric#2a2018', { seg: 5 }); }); }
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = f.half + seg.pavement;
      // dhows moored nose to tail along the quay, the old town on the other side
      if (id === 'creek' && s % 34 === 12) f.put(`du_dhow${(f.rnd() * 3) | 0}`, s, -(f.half + 14.5 + f.rnd()), { y: f.level - 1.35, rot: f.heading(s) + HALF_PI });
      if ((id === 'creek' || id === 'fahidi') && s % 12 === 5) for (const side of id === 'creek' ? [1] : [-1, 1]) {
        const d = side * (pave + 6.6 + f.rnd() * 1.5);
        if (f.rnd() < 0.84 && f.free(s, d, 4)) { f.put(`du_house${(f.rnd() * 3) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.12, scale: [1, 0.9 + f.rnd() * 0.22, 1] }); f.reserve(s - 5, s + 5, d - 4, d + 5); }
      }
      if (id === 'souk' && s % 8 === 4) for (const side of [-1, 1]) {
        const d = side * (pave + 2.4);
        const slot = ((s / 8) | 0) + (side > 0 ? 5 : 0), deep = side * hash(slot * 3.7) * 0.9;
        if (!f.free(s, d, 3)) continue;
        // stalls in no fixed order, taller and lower, now and then a merchant's house with its wind tower between them
        if (slot % 11 === 6) f.put(`du_house${slot % 3}`, s, d + side * 2.2, { face: 'road', y: f.roadY(s) - 0.12, scale: [0.86, 0.95, 1] });
        else f.put(`du_souk${[0, 2, 1, 3, 2, 0, 3, 1, 0, 1, 2][slot % 11]}`, s, d + deep, { face: 'road', y: f.roadY(s) - 0.05, scale: [1, 0.86 + hash(slot * 9.1) * 0.3, 1] });
        f.reserve(s - 4, s + 4, d - 3, d + 3);
      }
      // the timber roof frames that span the souk lane, lamps hanging from them
      if (id === 'souk' && s % 24 === 8) f.put('du_soukbeam', s, 0, { y: f.roadY(s), rot: f.heading(s) });
      // along the boulevard: clipped garden beds, and on the landward side a low run of cafes under the towers
      if (id === 'downtown' && s % 16 === 6) for (const side of [-1, 1]) { const d = side * (pave + 1.9); if (f.free(s, d, 1.5)) f.put('du_planter', s, d, { y: f.roadY(s) - 0.05, rot: f.heading(s) + HALF_PI }); }
      if (id === 'downtown' && s % 21 === 11) { const d = f.half + 19 + f.rnd() * 3; if (f.free(s, d, 7)) f.put(`du_podium${((s / 21) | 0) % 2}`, s, d, { face: 'road', y: f.roadY(s) - 0.1 }); }
      if (id === 'downtown' && s % 26 === 15) { const side = (s / 26) % 2 < 1 ? -1 : 1; f.put('du_lamp', s, side * (pave - 0.5), { y: f.roadY(s), rot: f.heading(s) - side * HALF_PI }); }
      if (id === 'fahidi' && s % 26 === 13) for (const side of [-1, 1]) f.put('du_lantern', s, side * (pave - 0.2), { y: f.roadY(s) - 0.05 });
      if (id === 'downtown' && s % 46 === 20) for (const side of [-1, 1]) {
        const at = s + (side > 0 ? 0 : 23), d = side * (f.half + 36 + f.rnd() * 36);
        if (f.free(at, d, 14)) f.put(`du_tower${(f.rnd() * 4) | 0}`, at, d, { face: 'road', y: f.roadY(at) - 0.5, scale: [1, 0.75 + f.rnd() * 0.55, 1] });
      }
    }
  };

  const events = {
    abras(f) { const d = f.params.d || 34, v = f.params.v || 2.6; return floaters(f, parts, [['du_abra0', 0, -(f.half + d), v > 0 ? HALF_PI : -HALF_PI, v], ['du_abra1', 26, -(f.half + d + 16), v > 0 ? -HALF_PI : HALF_PI, -v * 0.8]], { lift: -0.4 }); },
    abrastop(f) { f.put('du_abrastop', f.at, -(f.half + 9), { y: f.level + 0.8, rot: f.heading(f.at) + HALF_PI }); return floaters(f, parts, [['du_abra1', 2, -(f.half + 13), HALF_PI, 0]], { lift: -0.4 }); },
    heritage: placer('du')('heritage', 3.2, 1, { face: 'driver' }),
    coffee: placer('du')('coffee', 7, 1),
    mosque(f) { f.put('du_mosque', f.at, -(f.half + 14), { face: 'road', y: f.roadY(f.at) - 0.15 }); },
    spices: (f) => f.put('du_souk0', f.at, f.half + 4.6, { face: 'road', y: f.roadY(f.at) - 0.05 }),
    gold: (f) => f.put('du_souk1', f.at, -(f.half + 4.6), { face: 'road', y: f.roadY(f.at) - 0.05 }),
    textiles: (f) => f.put('du_souk2', f.at, f.half + 4.6, { face: 'road', y: f.roadY(f.at) - 0.05 }),
    towers(f) { const d = f.params.d || 40; for (let i = 0; i < 3; i++) f.put(`du_tower${i}`, f.at + i * 34, (i % 2 ? -1 : 1) * (f.half + d), { face: 'road', y: f.roadY(f.at) - 0.5, scale: [1, 0.9 + i * 0.12, 1] }); },
    needle(f) { const d = f.half + 190; f.put('du_needle', f.at + 120, d, { face: 'road', y: f.roadY(f.at) - 1 }); },
    fountain(f) {
      const d = -(f.half + 40), y = f.level + 0.3;
      const m = liveMesh(f, parts, 'du_fountains', f.at, d, y, f.heading(f.at) + HALF_PI);
      return { update: ({ t }) => { m.scale.y = 0.55 + 0.45 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + 1) + 0.2; } };
    },
    camels: (f) => { const d = f.half + 11; f.put('du_camels', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    caravan(f) { const d = f.params.d || 14; return floaters(f, parts, [['du_caravan', 0, d, 0, 1.3]], { lift: 0.02 }); },
    falconry: (f) => { const d = -(f.half + 8); f.put('du_falconer', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    desertcamp: (f) => { const d = f.half + 18; f.put('du_camp', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 0.03 }); },
    oryx: (f) => { const d = -(f.half + 22); f.put('du_oryx', f.at, d, { y: f.groundY(f.at, d) - 0.05 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      b.skyline({ seed: 31, count: 190, height: [20, 120], width: [12, 26], colours: ['#8aa0b8', '#a8b0bc', '#b8a890', '#7890a8', '#c8c4bc'], haze: 0.45, near: 900, depth: 500, spread: 2.2 });
      b.range({ r0: 1500, r1: 2100, na: 720, nr: 16, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (18 + 40 * Math.max(0, b.fbm(x / 300, z / 300) + 0.3)) },
        { rock: '#c08858', rock2: '#d0a070', veg: '#c08858', vegLine: 1, vegAmt: 0.2, haze: 0.5, bump: 0.4, mist: 0.5 }, -28);
    },
    setNight() {},
  };
}

const DU_CREEK = lake({ from: 8, shore: 0.8, width: 130, depth: 6, far: 24, farScale: 90 });
const DU_POOL = lake({ from: 14, shore: 1, width: 90, depth: 3, far: 0, farScale: 60 });

const DUBAI = {
  id: 'ae-dubai', country: 'UAE', name: 'Dubai', flag: '🇦🇪', continent: 'middle-east', leftHand: false,
  blurb: 'Thuyền dhow trên lạch Creek, tháp đón gió phố cổ, chợ vàng, rừng cao ốc và cồn cát đỏ',
  kind: ['city', 'desert', 'coast'], season: 'winter',
  road: { lanes: 2, laneWidth: 3.4, shoulder: 0.4, surface: 'asphalt', bend: 0.4, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 2.4 + 2 * smooth(4200, 4800, s) },
  water: { level: 0, color: '#1f6e72', mix: 0.65, waves: 0.18 },
  times: { sunset: 5, night: 4, day: 2, dawn: 2 },
  weather: { clear: 9, overcast: 0.4, rain: 0.1, storm: 0.2, snow: 0, fog: 0.4 },
  air: { tint: '#e0bc98', mix: 0.11, near: 240, far: 1400 },
  life: ['gulls'],
  traffic: {
    density: 0.55,
    mix: { sedan: 4, suv: 5, taxi: 2, hatch: 2, minivan: 1.2, pickup: 1, bus: 0.8, boxtruck: 0.4, moto: 0.3 },
  },
  people: { density: 0.55, dress: ['kandura trắng và khăn ghutra', 'abaya đen', 'kurta của người lao động Nam Á', 'đồ công sở', 'sari'], activities: ['đi abra qua lạch', 'bán gia vị', 'uống cà phê Ả Rập ăn chà là', 'huấn luyện chim ưng', 'dắt lạc đà'] },
  signs: { style: 'vienna', lang: 'ar', name: 'دبي', alt: 'Dubai', board: { bg: '#1c4f9c' } },
  authentic: {
    abras: 'Abra, thuyền gỗ chở khách qua lạch Dubai Creek',
    abrastop: 'Bến abra ở Bur Dubai',
    heritage: 'Khu phố cổ Al Fahidi với tháp đón gió barjeel',
    coffee: 'Cà phê Ả Rập rót từ dallah, ăn với chà là trong majlis mái lá cọ',
    mosque: 'Thánh đường tường màu cát và tháp cao mảnh bên khu phố cổ, cạnh lạch Dubai',
    spices: 'Chợ gia vị Deira với bao nghệ tây, ớt khô, trầm',
    gold: 'Chợ vàng Deira với vòng vàng treo kín tủ',
    textiles: 'Chợ vải Bur Dubai dưới mái gỗ',
    towers: 'Cao ốc kính dọc đại lộ Sheikh Zayed',
    needle: 'Tháp chọc trời hình kim nhiều tầng giật cấp ở trung tâm mới',
    fountain: 'Đài phun nước nhảy múa bên hồ trung tâm',
    camels: 'Lạc đà một bướu với yên dệt',
    caravan: 'Đoàn lạc đà trên cồn cát',
    falconry: 'Nuôi chim ưng săn là di sản của vùng Vịnh',
    desertcamp: 'Lều lông dê và lửa trại kiểu Bedouin ngoài sa mạc',
    oryx: 'Linh dương oryx Ả Rập trắng ở khu bảo tồn sa mạc',
    fireworks: 'Pháo hoa đón năm mới trên đường chân trời Dubai',
    birds: 'Hải âu trên lạch Creek mùa đông',
  },
  route: {
    length: 6200, limit: 60,
    zones: [{ from: 0, limit: 40 }, { from: 2100, limit: 30 }, { from: 2900, limit: 80 }, { from: 4500, limit: 70 }],
    blend: 90,
    segments: [
      { at: 0, id: 'creek', name: 'Lạch Dubai Creek', pavement: 3.4, kerb: '#d0c0a0', verge: 1,
        terrain: sides(DU_CREEK, flat({ drop: 0.1, rough: 0.03 })),
        ground: { pave: ['paving', [1.1, 0.98, 0.8]], verge: ['paving', [1.0, 0.9, 0.74]], land: ['sand', [1.15, 0.96, 0.74]], shore: ['rock', [1.1, 0.96, 0.78]] },
        plants: [{ kind: 'du_date', every: 26, d: [8.2, 8.4], side: 'right', scale: [0.8, 1], onPavement: true }] },
      { at: 1100, id: 'fahidi', name: 'Phố cổ Al Fahidi', pavement: 2.6, kerb: '#d0c0a0',
        terrain: sides(flat({ drop: 0.08, rough: 0.02 })),
        ground: { pave: ['paving', [1.15, 1.0, 0.8]], verge: ['sand', [1.15, 0.98, 0.76]], land: ['sand', [1.18, 0.98, 0.76]] },
        plants: [
          { kind: 'du_date', per100: 3, d: [16, 40], scale: [0.7, 1.1] },
          { kind: 'du_ghaf', per100: 2, d: [18, 50], scale: [0.8, 1.1] },
        ] },
      { at: 2100, id: 'souk', name: 'Chợ gia vị và chợ vàng', pavement: 2.4, kerb: '#c8b490',
        terrain: sides(flat({ drop: 0.08, rough: 0.02 })),
        ground: { pave: ['paving', [1.0, 0.86, 0.68]], verge: ['paving', [0.95, 0.82, 0.64]], land: ['sand', [1.1, 0.92, 0.72]] },
        plants: [{ kind: 'du_date', per100: 2, d: [16, 34], scale: [0.7, 1] }] },
      { at: 2900, id: 'downtown', name: 'Đại lộ cao ốc', pavement: 3, kerb: '#c8c4bc', verge: 2.4,
        terrain: sides(DU_POOL, flat({ drop: 0.1, rough: 0.02 })),
        ground: { pave: ['paving', [1.0, 0.96, 0.9]], verge: ['meadow', [0.8, 1.15, 0.55]], land: ['paving', [0.95, 0.9, 0.82]], shore: ['paving', [1.1, 1.06, 1.0]] },
        plants: [
          { kind: 'du_date', every: 15, d: [8.4, 8.6], scale: [0.9, 1.05], onPavement: true },
          { kind: 'poppy', per100: 60, d: [3.8, 5.4], h: [0.2, 0.35] },
        ] },
      { at: 4600, id: 'desert', name: 'Cồn cát đỏ ngoại ô', pavement: 0, verge: 2,
        terrain: sides(dunes({ from: 22, height: 14, length: 120 })),
        ground: { verge: ['sand', [1.22, 0.86, 0.56]], land: ['sand', [1.3, 0.82, 0.5]] },
        plants: [
          { kind: 'du_tuft', per100: 70, d: [5, 60], scale: [0.6, 1.5], bias: 1 },
          { kind: 'du_dry', per100: 8, d: [11, 55], scale: [0.6, 1.3] },
          { kind: 'du_ghaf', per100: 4, d: [13, 80], scale: [0.6, 1.2] },
          // the wire fence that keeps camels off the desert highway, and its tall lamps
          { kind: 'du_fence', every: 4, jitter: 0, d: [10.4, 10.4], face: 'road' },
          { kind: 'du_lamp', every: 62, jitter: 0, d: [6.6, 6.6], side: 'right', face: 'road' },
        ] },
    ],
    events: [
      { at: 130, span: 40, kind: 'abras', name: 'Abra qua lạch', lead: 600, trail: 250, params: { d: 30, v: 2.6 } },
      { at: 310, span: 14, kind: 'abrastop', name: 'Bến abra', clear: [[-18, -3]] },
      { at: 500, kind: 'birds', name: 'Hải âu trên lạch', params: { d: -24, count: 24, height: 10, color: '#f2f2f0', size: 1.1 } },
      { at: 690, span: 40, kind: 'abras', name: 'Thuyền đò ngược xuôi', lead: 600, trail: 250, params: { d: 44, v: -2.8 } },
      { at: 880, span: 14, kind: 'coffee', name: 'Cà phê và chà là', clear: [3, 14] },
      { at: 1060, span: 6, kind: 'heritage', name: 'Cổng phố cổ', clear: [3, 8] },
      { at: 1260, span: 14, kind: 'coffee', name: 'Majlis mái lá cọ', clear: [3, 14] },
      { at: 1360, span: 26, kind: 'mosque', name: 'Thánh đường và tháp gọi cầu nguyện', lead: 700, clear: [[-30, -3]] },
      { at: 1450, span: 14, kind: 'falconry', name: 'Người nuôi chim ưng', clear: [[-13, -3]] },
      { at: 1640, span: 12, kind: 'textiles', name: 'Sạp vải', clear: [3, 9] },
      { at: 1840, span: 14, kind: 'coffee', name: 'Sân trong đón khách', clear: [3, 14] },
      { at: 2030, span: 14, kind: 'camels', name: 'Lạc đà trước phố cổ', clear: [3, 18] },
      { at: 2220, span: 10, kind: 'spices', name: 'Chợ gia vị', clear: [3, 9] },
      { at: 2410, span: 10, kind: 'gold', name: 'Chợ vàng', clear: [[-9, -3]] },
      { at: 2600, span: 10, kind: 'textiles', name: 'Lụa và pashmina', clear: [3, 9] },
      { at: 2780, span: 10, kind: 'gold', name: 'Vàng sáng trong tủ kính', clear: [[-9, -3]] },
      { at: 2960, span: 100, kind: 'towers', name: 'Những tòa tháp kính', lead: 800, trail: 250, params: { d: 34 }, clear: [[24, 60], [-60, -24]] },
      { at: 3120, span: 80, kind: 'needle', name: 'Tháp kim chọc trời', lead: 1400, trail: 300, clear: [[150, 240]] },
      { at: 3300, span: 80, kind: 'fountain', name: 'Đài phun nước nhảy múa', lead: 700, trail: 220 },
      { at: 3500, kind: 'fireworks', name: 'Pháo hoa trên thành phố', lead: 900, trail: 400 },
      { at: 3680, span: 80, kind: 'fountain', name: 'Vũ điệu nước', lead: 700, trail: 220 },
      { at: 3880, span: 100, kind: 'towers', name: 'Hẻm núi cao ốc', lead: 800, trail: 250, params: { d: 30 }, clear: [[22, 56], [-56, -22]] },
      { at: 4060, span: 80, kind: 'fountain', name: 'Hồ nước lung linh', lead: 700, trail: 220 },
      { at: 4250, span: 100, kind: 'towers', name: 'Tháp xoắn và đỉnh vàng', lead: 800, trail: 250, params: { d: 36 }, clear: [[26, 62], [-62, -26]] },
      { at: 4460, span: 14, kind: 'falconry', name: 'Chim ưng cửa ngõ sa mạc', clear: [[-13, -3]] },
      { at: 4660, span: 14, kind: 'camels', name: 'Lạc đà bên đường', clear: [3, 18] },
      { at: 4850, span: 30, kind: 'oryx', name: 'Đàn oryx trắng', clear: [[-32, -12]] },
      { at: 5050, span: 30, kind: 'caravan', name: 'Đoàn lạc đà trên cát', lead: 500, params: { d: 14 } },
      { at: 5250, span: 14, kind: 'falconry', name: 'Thả chim ưng', clear: [[-13, -3]] },
      { at: 5450, span: 26, kind: 'desertcamp', name: 'Trại sa mạc', clear: [3, 36] },
      { at: 5650, span: 30, kind: 'oryx', name: 'Oryx lúc chạng vạng', clear: [[-32, -12]] },
      { at: 5850, span: 30, kind: 'caravan', name: 'Bóng lạc đà hoàng hôn', lead: 500, params: { d: -15 } },
      { at: 6060, span: 26, kind: 'desertcamp', name: 'Lửa trại đêm', clear: [3, 36] },
    ],
  },
  init: dubaiInit,
};
