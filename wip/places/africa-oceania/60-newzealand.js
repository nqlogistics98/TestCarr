
/* ################################ NEW ZEALAND, SOUTH ISLAND: Canterbury, Tekapo, Aoraki, Lindis, Wakatipu, Milford ################################ */
function woolshed(b) {
  // the shearing shed: long, corrugated iron, rusty red roof, ramp and holding pens
  b.box(-11, -0.5, -5, 11, 0.9, 5, 'wood#5a4a38');
  b.facade({ x0: -11, x1: 11, y0: 0.9, z: 5, floors: 1, fh: 3.2, bays: 7, wall: 'metal#b0b8b8', win: 'window', ww: 0.34, wh: 0.34, frame: 'wood#e8e4d8', door: 2, doorFill: 'door#7a3a2a', cornice: false });
  for (let x = -10.8; x < 11; x += 0.3) b.box(x, 0.9, 5.0, x + 0.07, 4.1, 5.03, 'metal#9aa4a6');
  b.box(-11, 0.9, -5, 11, 4.1, 4.98, 'metal#a8b0b0');
  b.gable(0, 4.1, 0, 22, 10, 2.8, 'metal#9a4a34', 'metal#a8b0b0', { over: 0.4 });
  for (let x = -10.5; x < 11; x += 0.9) { b.beam(V(x, 4.16, 5.42), V(x, 6.96, 0.02), 0.06, 'metal#8a3a26'); }
  for (let x = -16; x <= -11.4; x += 1.5) for (const z of [-4, 0, 4]) b.box(x, 0, z, x + 0.14, 1.15, z + 0.14, 'wood#8a7458');
  for (const z of [-4, 0, 4]) for (const y of [0.45, 0.75, 1.05]) b.box(-16, y, z + 0.03, -11.2, y + 0.09, z + 0.1, 'wood#9a8468');
}
function homestead(b) {
  // a white weatherboard farmhouse with a wrapping veranda and a red roof
  const w = 13, d = 8, wall = 'wood#f4f2ea';
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.4, z: d / 2, floors: 1, fh: 3.1, bays: 5, wall, win: 'window', ww: 0.44, wh: 0.58, frame: 'wood#3a6a58', door: 2, doorFill: 'door#8a2a22', cornice: false });
  b.box(-w / 2, -0.3, -d / 2, w / 2, 3.5, d / 2 - 0.02, wall);
  for (let y = 0.6; y < 3.4; y += 0.22) b.box(-w / 2 - 0.02, y, -d / 2 - 0.02, -w / 2, y + 0.03, d / 2, 'paint#c8c6bc');
  b.hip(0, 3.5, 0, w, d, 2.6, 'metal#a83a2c', { over: 0.35 });
  b.quad(V(-w / 2 - 1.6, 2.65, d / 2 + 2.0), V(w / 2 + 1.6, 2.65, d / 2 + 2.0), V(w / 2 + 0.2, 3.35, d / 2), V(-w / 2 - 0.2, 3.35, d / 2), 'metal#b8443a', { double: true });
  b.box(-w / 2 - 1.6, -0.3, d / 2, w / 2 + 1.6, 0.4, d / 2 + 2.0, 'wood#9a8468');
  for (let x = -w / 2 - 1.4; x <= w / 2 + 1.4; x += 3.1) b.box(x, 0.4, d / 2 + 1.82, x + 0.12, 2.65, d / 2 + 1.94, 'wood#f4f2ea');
  b.box(2.6, 4.4, -1.4, 3.3, 7, -0.7, 'brick#a85a44');
}
function church(b) {
  // the little stone church on the lake shore: rough river stones, steep roof, a bell-cote on the porch gable
  const stone = 'rubble#b4aa98', quoin = 'stone#d8d0bc', roof = 'tile#6a605a';
  b.box(-4, -1, -8, 4, 3.6, 4, stone);
  b.gable(0, 3.6, -2, 12, 8, 4.2, roof, stone, { over: 0.35, axis: 'z' });
  // the porch
  b.box(3.9, -1, 0.2, 6.4, 2.6, 3.2, stone);
  b.gable(5.2, 2.6, 1.7, 3.0, 2.5, 1.7, roof, stone, { over: 0.25 });
  b.opening(4.65, 0.02, 5.75, 2.2, 3.22, 'door#5a3a22', { wall: stone, depth: 0.2 });
  // the end wall: three tall narrow windows and the cross
  for (const [x, h] of [[-1.5, 2.2], [0, 2.9], [1.5, 2.2]]) b.opening(x - 0.42, 1.2, x + 0.42, 1.2 + h, 4.01, 'archwindow', { wall: stone, depth: 0.25 });
  wallWithHoles(b, [[-4, 3.6], [4, 3.6], [0, 7.8]], [], 3.75, 4.0, stone);
  b.box(-0.09, 7.8, 3.8, 0.09, 8.9, 3.95, quoin); b.box(-0.42, 8.35, 3.8, 0.42, 8.55, 3.95, quoin);
  // bell-cote
  for (const x of [-0.75, 0.55]) b.box(x, 6.0, -8.2, x + 0.22, 8.3, -7.9, quoin);
  b.gable(0, 8.3, -8.05, 1.8, 0.5, 0.8, roof, stone, { over: 0.12 });
  b.lathe(0, 6.8, -8.05, [[0.32, 0], [0.26, 0.15], [0.16, 0.45], [0.03, 0.56]], 'metal#8a6a2c', { seg: 10 });
  // buttresses and quoins
  for (const z of [-6.5, -3, 0.5]) for (const s of [-1, 1]) if (!(s > 0 && z > 0)) prism(b, [[z - 0.3, -1], [z + 0.3, -1], [z + 0.3, 2.6], [z - 0.3, 2.6]], s * 4 + (s > 0 ? 0 : -0.6), s * 4 + (s > 0 ? 0.6 : 0), quoin);
  for (let y = 0; y < 3.4; y += 0.5) for (const x of [-4.02, 3.62]) b.box(x, y, 3.6 + (y % 1) * 0.3, x + 0.4, y + 0.42, 4.03, quoin);
}
function collieStatue(b) {
  // the bronze working collie on its cairn of lake stones
  const r = rng(9);
  for (let i = 0; i < 46; i++) { const a = r() * TAU, k = r() * (1.2 - 0.5 * (i / 46)), y = (i / 46) * 1.4; ball(b, Math.cos(a) * k, y, Math.sin(a) * k, 0.34 - y * 0.08, pick(r, ['rubble#9a9488', 'rubble#8a8478', 'rubble#aaa498']), { seg: 8, steps: 5, sy: 0.7 }); }
  const br = 'metal#6a5030', y = 1.55;
  tube(b, [V(0, y + 0.4, -0.35), V(0, y + 0.46, 0), V(0, y + 0.55, 0.28)], 0.17, 0.2, br, 9);
  ball(b, 0, y + 0.52, 0.22, 0.21, br, { seg: 10, steps: 7 });
  tube(b, [V(0, y + 0.6, 0.3), V(0, y + 0.85, 0.45)], 0.12, 0.085, br, 8);
  ball(b, 0, y + 0.9, 0.48, 0.11, br, { seg: 9, steps: 6 });
  tube(b, [V(0, y + 0.88, 0.52), V(0, y + 0.83, 0.72)], 0.06, 0.035, br, 7);
  for (const s of [-1, 1]) { b.pyramid(s * 0.07, y + 0.97, 0.45, 0.07, 0.05, 0.12, br); tube(b, [V(s * 0.12, y + 0.45, 0.24), V(s * 0.13, y, 0.3)], 0.065, 0.045, br, 6); tube(b, [V(s * 0.12, y + 0.42, -0.3), V(s * 0.16, y + 0.2, -0.22), V(s * 0.14, y, -0.34)], 0.085, 0.04, br, 6); }
  tube(b, [V(0, y + 0.45, -0.45), V(0, y + 0.32, -0.66), V(0, y + 0.45, -0.82)], 0.07, 0.02, br, 6);
}
function lupin(b, v) {
  // Russell lupins: fingered leaves below, tall spikes of flower above
  const r = rng(60 + v);
  const hues = [['#7a3ac8', '#5a2aa8', '#9a5ae0'], ['#e8559a', '#c8347a', '#f48ac0'], ['#4a5ad8', '#6a3ac0', '#8a9af0']][v];
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, k = r() * 0.55, c = V(Math.cos(a) * k, 0.1 + r() * 0.28, Math.sin(a) * k);
    for (let j = 0; j < 6; j++) { const q = (j / 6) * TAU + i; b.blade(c.clone().add(V(Math.cos(q + 1.4) * 0.025, 0, Math.sin(q + 1.4) * 0.025)), c.clone().add(V(Math.cos(q - 1.4) * 0.025, 0, Math.sin(q - 1.4) * 0.025)), c.clone().add(V(Math.cos(q) * 0.17, 0.03, Math.sin(q) * 0.17)), j % 2 ? 'paint#4a7a32' : 'paint#5a8a3a'); }
  }
  for (let s = 0; s < 11; s++) {
    const a = r() * TAU, k = r() * 0.48, x = Math.cos(a) * k, z = Math.sin(a) * k, h = 0.55 + r() * 0.55, lean = V(x * 0.18, 0, z * 0.18);
    b.beam(V(x, 0, z), V(x + lean.x, h, z + lean.z), 0.014, 'paint#5a7a3a');
    const own = hues[(r() * 3) | 0];
    for (let t = 0; t < 11; t++) {
      const u = t / 11, y = h * (0.45 + u * 0.55), R = 0.062 * (1 - u * 0.75);
      for (let j = 0; j < 4; j++) {
        const q = (j / 4) * TAU + t * 0.8, p = V(x + lean.x * (y / h) + Math.cos(q) * R, y, z + lean.z * (y / h) + Math.sin(q) * R);
        const side = V(-Math.sin(q) * R * 0.6, 0, Math.cos(q) * R * 0.6);
        b.quad(p.clone().sub(side), p.clone().add(side), p.clone().add(V(side.x * 0.6, 0.05, side.z * 0.6)), p.clone().sub(V(side.x * 0.6, -0.05, side.z * 0.6)), `paint${u > 0.82 ? '#e8e0f0' : own}`, { double: true });
      }
    }
  }
}
function fence(b) {
  // a high-country farm fence: weathered posts and wires, one 8 m length
  for (let x = -4; x < 4; x += 2) b.box(x - 0.06, -0.3, -0.06, x + 0.06, 1.08, 0.06, x === -4 ? 'wood#7a6a52' : 'wood#9a8a70');
  for (const y of [0.25, 0.48, 0.7, 0.92]) b.box(-4, y, -0.006, 4, y + 0.012, 0.006, 'metal#8a8c8c');
}
function steamer(b) {
  // the old coal steamer of Lake Wakatipu: black hull, white upper works, red funnel
  b.hull(0, -0.8, 0, 48, 7.4, 3.0, 'paint#17181c', { sheer: 0.7, rim: 'paint#a82a1c', deck: 'wood#a88860' });
  b.facade({ x0: -15, x1: 13, y0: 2.2, z: 3.0, floors: 1, fh: 2.5, bays: 16, wall: 'paint#f2eee2', win: 'window', ww: 0.6, wh: 0.55, frame: 'wood#8a5a32', cornice: false });
  b.at(0, 0, 0, Math.PI, () => b.facade({ x0: -13, x1: 15, y0: 2.2, z: 3.0, floors: 1, fh: 2.5, bays: 16, wall: 'paint#f2eee2', win: 'window', ww: 0.6, wh: 0.55, frame: 'wood#8a5a32', cornice: false }));
  for (const x of [-15, 13]) b.quad(V(x, 2.2, x > 0 ? 3 : -3), V(x, 2.2, x > 0 ? -3 : 3), V(x, 4.7, x > 0 ? -3 : 3), V(x, 4.7, x > 0 ? 3 : -3), 'paint#f2eee2');
  b.box(-18, 4.7, -3.6, 16, 4.86, 3.6, 'paint#e8e0c8', { bottom: true });
  for (const s of [-1, 1]) b.railing(V(-17.6, 4.86, s * 3.45), V(15.6, 4.86, s * 3.45), 1.0, 'paint#f2eee2', { gap: 1.1 });
  b.box(7, 4.86, -1.8, 12, 7.2, 1.8, 'wood#8a5a32');
  for (let x = 7.4; x < 11.8; x += 1.1) b.box(x, 5.8, -1.82, x + 0.8, 6.8, 1.82, 'window');
  b.box(6.6, 7.2, -2.1, 12.4, 7.36, 2.1, 'paint#f2eee2', { bottom: true });
  b.cyl(-2, 4.86, 0, 1.15, 1.05, 6.6, 'paint#b8261a', { seg: 18 });
  b.cyl(-2, 10.6, 0, 1.09, 1.09, 0.9, 'paint#17181c', { seg: 18 });
  for (const x of [-20, 18]) b.cyl(x, 2.0, 0, 0.14, 0.07, 9, 'wood#7a5a38', { seg: 7 });
}
function kawarauBridge(b) {
  // the old suspension bridge over the gorge: two stone towers, chains, a timber deck (runs along x)
  const stone = 'stone#c8b89a';
  for (const x of [-22, 22]) {
    for (const z of [-2.4, 2.4]) b.box(x - 1.1, -16, z - 0.8, x + 1.1, 9, z + 0.8, stone);
    b.box(x - 1.2, 6.2, -3.3, x + 1.2, 7.6, 3.3, stone);
    b.box(x - 1.35, 9, -3.4, x + 1.35, 9.6, 3.4, stone);
  }
  b.box(-34, -0.35, -1.9, 34, 0, 1.9, 'wood#8a7050', { bottom: true });
  for (const z of [-1.95, 1.95]) {
    b.railing(V(-34, 0, z), V(34, 0, z), 1.1, 'wood#6a5238', { gap: 1.2 });
    let prev = null;
    for (let i = 0; i <= 22; i++) {
      const u = i / 22, x = -22 + u * 44, y = 1.0 + 8.4 * (2 * u - 1) ** 2, p = V(x, y, z * 1.12);
      if (prev) b.beam(prev, p, 0.16, 'metal#2a2c2e');
      b.beam(p, V(x, 0, z), 0.05, 'metal#2a2c2e');
      prev = p;
    }
    for (const s of [-1, 1]) b.beam(V(s * 22, 9.4, z * 1.12), V(s * 34, 0, z * 1.12), 0.16, 'metal#2a2c2e');
  }
  b.box(4, 0, -1.9, 6.6, 0.12, 1.9, 'paint#d8a81c');
}
function lodge(b, v, rnd) {
  // the lake town: schist stone and timber, steep roofs
  const w = [10, 8, 12][v], h = [6.2, 3.4, 6.4][v];
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: 4, floors: h > 5 ? 2 : 1, fh: h > 5 ? 3.1 : 3.4, bays: Math.round(w / 2.6), wall: ['rubble#8a8076', 'wood#8a6444', 'rubble#94887a'][v], win: 'window', ww: 0.62, wh: 0.66, frame: 'wood#2a2420', door: 1, doorFill: 'door#3a2a1c', cornice: false });
  b.box(-w / 2, -0.5, -4, w / 2, h, 3.98, ['rubble#847a70', 'wood#7a5638', 'rubble#8e8274'][v]);
  b.gable(0, h, 0, w, 8, 3.0, v === 1 ? 'metal#3a4440' : 'metal#4a4e54', 'wood#6a4a30', { over: 0.6 });
  if (rnd() < 0.7) b.box(w / 4, h + 0.5, -1.6, w / 4 + 1, h + 3.6, -0.6, 'rubble#8a8076');
}
function homerSign(b) {
  b.box(-0.08, 0, -0.08, 0.08, 1.7, 0.08, 'wood#5a4632');
  b.box(-1.5, 1.3, -0.05, 1.5, 2.2, 0.05, 'paint#2a5a3a');
}

async function newzealandInit(assets, kit) {
  const P = partsFor(kit, 'nz'), parts = P.parts;
  const mats = { stand: coat('nzstand') };
  const board = boardMaker(kit);
  P.add('woolshed', (b) => woolshed(b));
  P.add('homestead', (b) => homestead(b));
  P.add('church', (b) => church(b));
  P.add('collie', (b) => collieStatue(b));
  await kit.breathe();
  for (let v = 0; v < 3; v++) { P.add(`lupin${v}`, (b) => lupin(b, v), { castShadow: false }); await kit.breathe(); }
  P.add('fence', (b) => fence(b), { castShadow: false });
  P.add('steamer', (b) => steamer(b));
  P.add('bridge', (b) => kawarauBridge(b));
  for (let v = 0; v < 3; v++) P.add(`lodge${v}`, (b) => lodge(b, v, kit.rng(401 + v)));
  const lindis = board(['LINDIS PASS', 'Ōmarama · Tarras'], { w: 3, h: 0.9, bg: '#2a5a3a', fg: '#f4f0e0', lit: 0.2 });
  P.add('lindis', (b) => { homerSign(b); b.sign(lindis, 0, 1.75, 0.07, { width: 2.9 }); });
  await kit.breathe();

  const schist = rockMat({ key: 'schist', bed: 0.6, bedScale: 1.4, grain: 0.7, streak: 0.2, lichen: 0.5, scale: 2 });
  const wet = rockMat({ key: 'fiord', bed: 0.15, grain: 0.7, streak: 0.5, streakScale: [0.9, 0.06, 0.9], lichen: 0.55, scale: 2.4 });
  for (let i = 0; i < 2; i++) {
    P.mesh(`schist${i}`, boulder(161 + i, 1.1, 0.8, 1, { colour: ['#968a78', '#a89880'][i], facets: 0.65, rough: 0.17 }), schist);
    P.mesh(`wetrock${i}`, boulder(171 + i, 1, 1.1, 1, { colour: ['#545c58', '#4a524e'][i], facets: 0.45, rough: 0.2 }), wet);
  }

  P.forest('shelter', { species: 'cypress', h: 9, w: 2.6, tint: '#7a986a' });
  P.forest('poplar', { species: 'poplar', h: 15, tint: '#c0d888' });
  P.forest('willow', { species: 'willow', h: 7 });
  P.forest('beech', { species: 'broad', h: 12, w: 0.9, tint: '#5a7a48' });
  P.forest('beech2', { species: 'fir', h: 13, w: 1.1, tint: '#6a8a58' });
  P.forest('fern', { species: 'treefern', h: 4.5 });
  P.forest('matagouri', { species: 'bush', h: 1.1, tint: '#98a070' });
  P.forest('pine', { species: 'fir', h: 8, tint: '#90ac80' });
  P.tuft('tussock', { clump: 'tussock', h: 0.75, w: 1.1, tint: '#e8c470' });
  P.tuft('tussock2', { clump: 'tussock', h: 0.5, tint: '#d8b868' });
  P.tuft('pasture', { clump: 'grass_a', h: 0.3, w: 1.1, tint: '#b8e070' });
  P.tuft('buttercup', { clump: 'yellow', h: 0.3, tint: '#ffe030' });
  P.tuft('daisy', { clump: 'daisy', h: 0.3, tint: '#ffffff' });

  const fences = (f, d) => { for (let s = f.s0 + 4; s < f.s0 + 80; s += 8) if (f.free(s, d, 0.5)) f.put('nz_fence', s, d, { rot: Math.PI / 2 + f.heading(s), y: f.groundY(s, d) }); };
  const scatter = (f, name, n, d0, d1, s0, s1, side = 0) => { for (let i = 0; i < n; i++) { const s = f.s0 + f.rnd() * 80, d = (side || (f.rnd() < 0.5 ? -1 : 1)) * rr(f.rnd, d0, d1); if (f.free(s, d, 2)) f.put(name, s, d, { y: f.groundY(s, d) - 0.25, scale: rr(f.rnd, s0, s1), rot: f.rnd() * 6 }); } };
  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'canterbury') {
      for (const side of [-1, 1]) fences(f, side * (f.half + 3));
      // the tall clipped shelter belts that stripe the plains
      if (f.k % 3 === 1) for (let d = 14; d < 120; d += 3.4) { const side = f.k % 2 ? 1 : -1; if (f.free(f.s0 + 40, side * d, 2)) f.put('nz_shelter', f.s0 + 40 + f.rnd(), side * d, { scale: [1, rr(f.rnd, 0.95, 1.1), 1] }); }
    } else if (id === 'tekapo') {
      fences(f, f.half + 3);
      scatter(f, 'nz_schist0', 4, 16, 50, 0.3, 1.4, -1);
    } else if (id === 'pukaki') {
      fences(f, f.half + 3);
      scatter(f, 'nz_schist1', 5, 8, 40, 0.3, 1.6);
    } else if (id === 'lindis') {
      for (const side of [-1, 1]) fences(f, side * (f.half + 3.2));
      scatter(f, 'nz_schist0', 7, 8, 70, 0.4, 2.6);
      every(f, 40, 5, (s) => f.put('nz_fence', s, f.half + 0.9, { scale: [0.02, 1, 1] }));
    } else if (id === 'wakatipu') {
      for (let s = f.s0 + 9; s < f.s0 + 80; s += 16) for (let row = 0; row < 2; row++) {
        const d = f.half + 10 + row * 17 + f.rnd() * 5, ss = s + row * 7;
        if (f.rnd() < 0.7 - row * 0.2 && f.free(ss, d, 6)) f.put(`nz_lodge${f.rnd() * 3 | 0}`, ss, d, { face: 'road', y: f.groundY(ss, d) - 0.3 });
      }
      scatter(f, 'nz_schist1', 5, 9, 15, 0.4, 1.4, -1);
    } else if (id === 'milford') {
      scatter(f, 'nz_wetrock0', 6, 7, 24, 0.5, 2.6, 1);
      scatter(f, 'nz_wetrock1', 4, 9, 40, 0.8, 3.5);
    }
  };

  const events = {
    woolshed: (f, q) => {
      f.put('nz_woolshed', f.at + 14, q.side * 24, { face: 'road' });
      f.put('nz_homestead', f.at + 46, q.side * 34, { face: 'road' });
      for (let i = 0; i < 6; i++) f.put(i % 2 ? 'nz_willow' : 'nz_poplar', f.at + 30 + i * 6, q.side * (44 + (i % 2) * 5), {});
    },
    poplars: (f, q) => { for (let i = 0; i < 16; i++) f.put('nz_poplar', f.at + i * 6, q.side * 11, { scale: rr(f.rnd, 0.85, 1.15) }); },
    church: (f) => {
      f.put('nz_church', f.at + 26, -(f.half + 19), { rot: 0.55, y: f.groundY(f.at + 26, -(f.half + 19)) + 0.1 });
      for (let i = 0; i < 14; i++) f.put(`nz_schist${i % 2}`, f.at + rr(f.rnd, 4, 52), -rr(f.rnd, 26, 34), { scale: rr(f.rnd, 0.3, 1), rot: f.rnd() * 6 });
    },
    collie: (f) => { f.put('nz_collie', f.at + 6, -(f.half + 5), { face: 'road' }); },
    lupins: (f, q) => {
      // the carpet of lupins along the lake
      for (let i = 0; i < 520; i++) {
        const s = f.at + rr(f.rnd, -20, 120), side = i % 3 ? -1 : 1, d = side * (f.half + 1.6 + f.rnd() ** 1.6 * (side < 0 ? 13 : 24));
        if (f.free(s, d, 0.3)) f.put(`nz_lupin${(Math.floor(s / 9) + (f.rnd() < 0.25 ? 1 : 0)) % 3}`, s, d, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.75, 1.25) });
      }
    },
    mcsheep: (f, q) => { f.put('nz_woolshed', f.at + 10, q.side * 30, { face: 'road' }); },
    lindis: (f) => { f.put('nz_lindis', f.at, -(f.half + 2.8), { face: 'driver', rot: 0.25 }); },
    steamer: (f) => {
      const smokes = [];
      const s = f.at + 70, d = -62;
      f.put('nz_steamer', s, d, { rot: Math.PI / 2 + 0.2, y: f.level });
      smokes.push(smoke(f, s + 2, d, f.level + 12, { count: 36, size: [1.4, 9], rise: 1.6, life: 9, opacity: 0.4, colour: '#4a4644' }));
      return { update: ({ t }) => smokes.forEach((p) => p.set(t)) };
    },
    gorge: (f) => {
      const d = -34;
      f.put('nz_bridge', f.at + 24, d, { y: f.level + 13, rot: 0.12 });
    },
    lodges: (f) => {
      for (let i = 0; i < 6; i++) f.put(`nz_lodge${i % 3}`, f.at + i * 12, f.half + 9, { face: 'road', y: f.roadY(f.at + i * 12) });
      for (let i = 0; i < 5; i++) f.put('nz_willow', f.at + i * 14 + 5, -(f.half + 6), { rot: f.rnd() * 6 });
    },
    ferns: (f, q) => { for (let i = 0; i < 26; i++) f.put('nz_fern', f.at + rr(f.rnd, -10, 60), (f.rnd() < 0.5 ? -1 : 1) * (f.half + 2.5 + f.rnd() * 6), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.7, 1.25) }); },
    cliffs: (f) => {
      // the wet granite walls of the fiord road
      for (let i = 0; i < 16; i++) {
        const s = f.at + i * 5.5 + rr(f.rnd, -2, 2), d = f.half + 10 + f.rnd() * 6;
        f.put(`nz_wetrock${i % 2}`, s, d, { y: f.groundY(s, d) + rr(f.rnd, 0, 5), scale: [rr(f.rnd, 4, 7), rr(f.rnd, 7, 16), rr(f.rnd, 4, 7)], rot: f.rnd() * 6 });
      }
    },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      const DG = Math.PI / 180;
      // Aoraki: the long summit ridge of ice standing above the others, up the valley
      const az = -79 * DG, dist = 2700, cx = Math.cos(az) * dist, cz = Math.sin(az) * dist, across = az + Math.PI / 2;
      b.range({ cx, cz, r0: 0, r1: 1150, na: 540, nr: 80, height: (x, z, th, t) => {
        const k = Math.hypot(Math.cos(th - across) * 0.55, Math.sin(th - across) * 1.3);
        const u = clamp01(t * k * (1 + 0.14 * noise(th * 7, 3)));
        const spur = 1 - 0.34 * Math.abs(noise(th * 5 + noise(t * 4, th), 9)) * smooth(0.04, 0.3, u);
        const along = Math.cos(th - across) * t;
        const summit = 520 + 130 * Math.abs(noise(along * 7 + 2, 5.5)) + 60 * Math.abs(noise(along * 19, 1.5));
        const teeth = 1 + 0.5 * (ridged(x / 260, z / 260) - 0.5) * smooth(0.06, 0.4, u);
        return Math.min(summit, 720 * (1 - u) ** 1.25) * spur * teeth + 26 * fbm(x / 130, z / 130) * smooth(0.05, 0.3, u);
      } }, { rock: '#56606c', rock2: '#6a7078', snowLine: 190, snowAmt: 1, streak: 1, haze: 0.34, bump: 0.95, axis: [cx, cz] }, -31);
      // the Southern Alps on either hand
      b.range({ r0: 1700, r1: 2500, na: 720, nr: 30, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (30 + 270 * b.ridged(x / 520, z / 520) ** 1.2) * (1 - 0.65 * Math.exp(-((b.angle(th, -79 * DG) / 0.28) ** 2))) },
        { rock: '#5e5a58', rock2: '#72685c', veg: '#6a6438', vegLine: 110, vegAmt: 0.7, snowLine: 205, snowAmt: 0.9, streak: 0.8, haze: 0.42, bump: 0.95 }, -28);
      b.range({ r0: 2900, r1: 3500, na: 480, nr: 18, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (120 + 260 * b.ridged(x / 800 + 4, z / 800)) },
        { rock: '#606a80', rock2: '#707a8c', snowLine: 190, snowAmt: 1, streak: 1, haze: 0.66, bump: 0.7 }, -33);
    },
  };
}

const nzPlain = sides(flat({ drop: 0.25, rough: 0.35 }));
const nzLake = sides(lake({ from: 24, shore: 14, width: 520, depth: 8, far: 20 }), hills({ amp: 9, from: 20, reach: 130, scale: 140, rise: 6 }));
const nzPukaki = sides(lake({ from: 13, shore: 9, width: 620, depth: 9, far: 20 }), hills({ amp: 13, from: 18, reach: 110, scale: 110, rise: 8 }));
const nzPass = sides(mountains({ height: 85, from: 14, reach: 190, scale: 130, foot: 3 }));
const nzQueen = sides(lake({ from: 14, shore: 8, width: 300, depth: 9, far: 190, farScale: 90 }), mountains({ height: 150, from: 46, reach: 260, scale: 120, foot: 4 }));
const nzFiord = sides(mountains({ height: 210, from: 26, reach: 170, scale: 90, foot: 2 }), mountains({ height: 230, from: 13, reach: 140, scale: 85, foot: 5 }));
const NZ_GOLD = { verge: ['meadow', [1.5, 1.3, 0.66]], land: ['meadow', [1.72, 1.4, 0.68]], shore: ['soil', [1.12, 1.05, 0.95]], rock: { above: 55, tint: [1.0, 0.95, 0.9] } };

const NEWZEALAND = {
  id: 'nz-southisland', country: 'New Zealand', name: 'Đảo Nam', flag: '🇳🇿', continent: 'oceania',
  blurb: 'Đàn cừu Canterbury, hoa lupin bên hồ Tekapo, đỉnh Aoraki và thác nước Milford',
  leftHand: true, kind: ['countryside', 'lake', 'mountain'], season: 'summer',
  road: { lanes: 2, laneWidth: 3.2, shoulder: 0.4, surface: 'asphalt', markings: { centre: 'dashed-white', edge: 'white' }, bend: 0.5, height: (s) => 7 + 0.6 * Math.sin(s / 200) + 24 * smooth(3500, 4300, s) - 25 * smooth(4500, 5100, s) },
  water: { level: 2.4, color: '#2aa4b4', mix: 0.82, waves: 0.3 },
  times: { sunset: 4, day: 4, night: 1.5, dawn: 3 },
  weather: { clear: 6, overcast: 2, rain: 1, fog: 0.8, snow: 0.1 },
  air: { tint: '#b4cce4', mix: 0.1, near: 350, far: 2600 },
  life: [],
  traffic: { density: 0.2, mix: { suv: 3, pickup: 2.5, sedan: 1.5, hatch: 1.5, camper: 2, van: 1, bus: 0.5, boxtruck: 0.7, bicycle: 0.4 } },
  people: { density: 0.12, dress: ['áo khoác gió', 'áo gile lông cừu', 'ủng cao su của nông dân', 'ba lô đi bộ đường dài'], activities: ['lùa cừu cùng chó', 'đi bộ đường mòn', 'đạp xe du lịch', 'câu cá hồ', 'ngắm sao'] },
  signs: { style: 'uk', name: 'Aoraki', alt: 'Te Waipounamu' },
  authentic: {
    woolshed: 'Trang trại cừu với nhà xén lông mái tôn đỏ và nhà gỗ trắng',
    animals: 'Cừu, hươu nuôi và bò trên đồng cỏ Đảo Nam',
    poplars: 'Hàng dương chắn gió đặc trưng vùng Canterbury và Otago',
    church: 'Nhà thờ Người Chăn Chiên Nhân Lành bằng đá bên hồ Tekapo',
    collie: 'Tượng chó chăn cừu bên hồ Tekapo tri ân loài chó vùng cao',
    lupins: 'Hoa lupin tím hồng nở rộ ven hồ Tekapo đầu mùa hè',
    balloons: 'Khinh khí cầu trên đồng bằng Canterbury',
    birds: 'Mòng biển và nhạn bên các hồ băng',
    boats: 'Thuyền chèo kayak trên hồ',
    lindis: 'Đèo Lindis với đồi cỏ tussock vàng',
    steamer: 'Tàu hơi nước chạy than trên hồ Wakatipu từ đầu thế kỷ 20',
    gorge: 'Cầu treo Kawarau, nơi khai sinh nhảy bungy thương mại',
    paragliders: 'Dù lượn trên Queenstown',
    lodges: 'Thị trấn ven hồ bằng đá phiến và gỗ',
    ferns: 'Dương xỉ thân gỗ trong rừng mưa Fiordland',
    waterfall: 'Vô số thác đổ từ vách đá trên đường vào Milford',
    cliffs: 'Vách đá granite ướt sũng của Fiordland',
    rainbow: 'Cầu vồng sau mưa vùng fiord',
  },
  route: {
    length: 6800, limit: 80, blend: 140,
    zones: [{ from: 4700, limit: 60 }],
    segments: [
      { at: 0, id: 'canterbury', name: 'Đồng cừu Canterbury', terrain: nzPlain, ground: { verge: ['meadow', [1.05, 1.18, 0.66]], land: ['meadow', [1.02, 1.2, 0.66]] }, plants: [
        { kind: 'nz_pasture', per100: 200, d: [5, 34] }, { kind: 'nz_buttercup', per100: 40, d: [4, 30] }, { kind: 'nz_matagouri', per100: 1.5, d: [8, 40] }, { kind: 'nz_poplar', per100: 0.6, d: [40, 160] },
      ] },
      { at: 1100, id: 'tekapo', name: 'Hồ Tekapo mùa lupin', terrain: nzLake, ground: { ...NZ_GOLD, land: ['meadow', [1.45, 1.34, 0.7]] }, plants: [
        { kind: 'nz_tussock', per100: 120, d: [6, 34] }, { kind: 'nz_lupin0', per100: 16, d: [4.5, 16] }, { kind: 'nz_lupin1', per100: 10, d: [5, 18] }, { kind: 'nz_pine', per100: 2, d: [30, 110], side: 'right' },
      ] },
      { at: 2500, id: 'pukaki', name: 'Hồ Pukaki nhìn về Aoraki', terrain: nzPukaki, ground: NZ_GOLD, plants: [
        { kind: 'nz_tussock', per100: 190, d: [5, 40] }, { kind: 'nz_tussock2', per100: 80, d: [14, 70], side: 'right' }, { kind: 'nz_matagouri', per100: 6, d: [7, 50] }, { kind: 'nz_pine', per100: 2.5, d: [9, 13], side: 'left' },
      ] },
      { at: 3650, id: 'lindis', name: 'Đèo Lindis cỏ vàng', terrain: nzPass, ground: { ...NZ_GOLD, land: ['meadow', [1.85, 1.42, 0.66]] }, plants: [
        { kind: 'nz_tussock', per100: 300, d: [5, 46], bias: 1.2 }, { kind: 'nz_tussock2', per100: 140, d: [20, 90] }, { kind: 'nz_matagouri', per100: 2, d: [8, 40] },
      ] },
      { at: 4650, id: 'wakatipu', name: 'Queenstown bên hồ Wakatipu', terrain: nzQueen, ground: { verge: ['meadow', [1.05, 1.16, 0.66]], land: ['meadow', [1.12, 1.12, 0.68]], shore: ['soil', [1.1, 1.05, 0.96]], rock: { above: 40, tint: [0.96, 0.92, 0.9] } }, plants: [
        { kind: 'nz_willow', per100: 3, d: [8, 13], side: 'left' }, { kind: 'nz_pine', per100: 9, d: [24, 180], side: 'right' }, { kind: 'nz_poplar', per100: 1.6, d: [10, 60], side: 'right' }, { kind: 'nz_tussock', per100: 60, d: [5, 14] }, { kind: 'nz_lupin2', per100: 4, d: [4.5, 9] },
      ] },
      { at: 5650, id: 'milford', name: 'Đường vào vịnh Milford', terrain: nzFiord, ground: { verge: ['meadow', [0.85, 1.05, 0.62]], land: ['meadow', [0.66, 0.92, 0.55]], rock: { above: 70, tint: [0.72, 0.76, 0.76] } }, plants: [
        { kind: 'nz_beech', per100: 36, d: [7, 70] }, { kind: 'nz_beech2', per100: 26, d: [12, 130] }, { kind: 'nz_fern', per100: 14, d: [6, 22] }, { kind: 'nz_matagouri', per100: 12, d: [4.5, 9] }, { kind: 'nz_tussock2', per100: 70, d: [4, 10] },
      ] },
    ],
    events: [
      { at: 150, span: 90, kind: 'animals', name: 'Đàn cừu trên đồng', params: { species: 'sheep', d: -20, count: 34 }, clear: [-46, -7] },
      { at: 360, span: 60, kind: 'woolshed', name: 'Nhà xén lông cừu', params: { side: 1 }, clear: [8, 56] },
      { at: 540, span: 60, kind: 'animals', name: 'Đàn hươu nuôi', params: { species: 'deer', d: -24, count: 14 }, clear: [-44, -10] },
      { at: 730, span: 100, kind: 'poplars', name: 'Hàng dương chắn gió', params: { side: -1 }, clear: [-18, -7] },
      { at: 930, span: 60, kind: 'balloons', name: 'Khinh khí cầu buổi sớm', params: { count: 4, d: 130 } },
      { at: 1120, span: 70, kind: 'animals', name: 'Cừu merino gặm cỏ', params: { species: 'sheep', d: 18, count: 28 }, clear: [7, 40] },
      { at: 1320, span: 100, kind: 'lupins', name: 'Thảm hoa lupin', clear: [-6, 6] },
      { at: 1540, span: 40, kind: 'church', name: 'Nhà thờ đá bên hồ Tekapo', lead: 800, trail: 300, clear: [-38, -6] },
      { at: 1690, span: 14, kind: 'collie', name: 'Tượng chó chăn cừu', clear: [-10, -4] },
      { at: 1880, span: 100, kind: 'lupins', name: 'Đồng hoa bên hồ', clear: [-6, 6] },
      { at: 2100, span: 30, kind: 'birds', name: 'Mòng biển hồ', params: { species: 'gull', d: -26, count: 14 } },
      { at: 2300, span: 100, kind: 'lupins', name: 'Lupin tím hồng', clear: [-6, 6] },
      { at: 2560, span: 60, kind: 'boats', name: 'Thuyền kayak trên hồ', params: { type: 'kayak', d: -48, count: 6, spread: 90 } },
      { at: 2800, span: 70, kind: 'animals', name: 'Đàn cừu sườn đồi', params: { species: 'sheep', d: 19, count: 26 }, clear: [8, 42] },
      { at: 3010, span: 30, kind: 'birds', name: 'Nhạn hồ chao liệng', params: { species: 'tern', d: 30, count: 8 } },
      { at: 3240, span: 60, kind: 'woolshed', name: 'Trại cừu vùng cao', params: { side: 1 }, clear: [8, 56] },
      { at: 3500, span: 100, kind: 'lupins', name: 'Lupin chân đèo', clear: [-6, 6] },
      { at: 3780, span: 14, kind: 'lindis', name: 'Đỉnh đèo Lindis', clear: [-8, -4] },
      { at: 3980, span: 60, kind: 'animals', name: 'Cừu trên đèo', params: { species: 'sheep', d: -17, count: 20 }, clear: [-36, -8] },
      { at: 4230, span: 30, kind: 'birds', name: 'Mòng biển vượt đèo', params: { species: 'gull', d: 14, count: 8 } },
      { at: 4450, span: 60, kind: 'animals', name: 'Đàn bò đen', params: { species: 'cow', d: 20, count: 9 }, clear: [8, 40] },
      { at: 4720, span: 60, kind: 'gorge', name: 'Cầu treo Kawarau', clear: [-52, -14], lead: 700 },
      { at: 4920, span: 40, kind: 'paragliders', name: 'Dù lượn trên Queenstown', params: { count: 5, d: 90 } },
      { at: 5120, span: 70, kind: 'lodges', name: 'Phố hồ Queenstown', clear: [[-10, -4], [4, 18]] },
      { at: 5330, span: 80, kind: 'steamer', name: 'Tàu hơi nước Wakatipu', lead: 800, trail: 350 },
      { at: 5530, span: 30, kind: 'birds', name: 'Mòng biển theo tàu', params: { species: 'gull', d: -30, count: 16 } },
      { at: 5760, span: 70, kind: 'ferns', name: 'Rừng dương xỉ', clear: [-4, 4] },
      { at: 5960, span: 40, kind: 'waterfall', name: 'Thác đổ từ vách núi', params: { d: 26, height: 60 } },
      { at: 6160, span: 90, kind: 'cliffs', name: 'Vách đá Fiordland', clear: [9, 30] },
      { at: 6360, span: 40, kind: 'waterfall', name: 'Thác hai tầng', params: { d: -34, height: 75 } },
      { at: 6500, span: 40, kind: 'rainbow', name: 'Cầu vồng thung lũng' },
      { at: 6660, span: 40, kind: 'waterfall', name: 'Thác Christie', params: { d: 24, height: 48 } },
    ],
  },
  init: newzealandInit,
};
