/* ################################ NEW ZEALAND, SOUTH ISLAND: Canterbury, Tekapo, Aoraki, Lindis, Wakatipu, Milford ################################ */
function woolshed(b) {
  // the shearing shed: long, corrugated iron, rusty red roof, ramp and holding pens
  b.box(-11, -0.5, -5, 11, 0.9, 5, 'wood#5a4a38');
  b.facade({ x0: -11, x1: 11, y0: 0.9, z: 5, floors: 1, fh: 3.2, bays: 7, wall: 'metal#b0b8b8', win: 'window', ww: 0.34, wh: 0.34, frame: 'wood#e8e4d8', door: 2, doorFill: 'door#7a3a2a', cornice: false });
  for (let x = -10.8; x < 11; x += 0.3) b.box(x, 0.9, 5.0, x + 0.07, 4.1, 5.03, 'metal#9aa4a6');
  b.box(-11, 0.9, -5, 11, 4.1, 4.98, 'metal#a8b0b0');
  b.gable(0, 4.1, 0, 22, 10, 2.8, 'metal#9a4a34', { wall: 'metal#a8b0b0', over: 0.4 });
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
  // the little stone church on the lake shore: rough river stones, a steep roof running away from the
  // gable end, a porch on one side, a bell-cote at the far end
  const stone = 'rubble#b4aa98', quoin = 'stone#d8d0bc', roof = 'darktile#7a6a5a';
  b.box(-4, -1, -8, 4, 3.6, 4, stone);
  b.at(0, 0, -2, Math.PI / 2, () => b.gable(0, 3.6, 0, 12, 8, 4.6, roof, { wall: stone, over: 0.35 }));
  // verge stones up both slopes of each end, and the stone cross
  for (const z of [4.1, -8.1]) for (const s of [-1, 1]) b.beam(V(s * 4.35, 3.35, z), V(0, 8.32, z), 0.22, quoin);
  b.box(-0.09, 8.2, 4.02, 0.09, 9.3, 4.18, quoin); b.box(-0.4, 8.75, 4.02, 0.4, 8.95, 4.18, quoin);
  // the porch with its own little roof
  b.box(3.9, -1, 0, 6.2, 2.5, 3, stone);
  b.gable(5.15, 2.5, 1.5, 2.4, 3, 1.7, roof, { wall: stone, over: 0.25 });
  b.opening(4.55, 0.02, 5.75, 2.1, 3.22, 'door#5a3a22', { wall: quoin, frame: quoin, depth: 0.2 });
  b.box(4.3, -0.4, 3.0, 6.0, 0.02, 3.9, 'stone#a89c88');
  // three tall lancets looking over the lake, two more down each side
  for (const [x, h] of [[-1.7, 2.1], [0, 2.9], [1.7, 2.1]]) b.opening(x - 0.42, 1.2, x + 0.42, 1.2 + h, 4.2, 'archwindow', { wall: quoin, frame: quoin, depth: 0.18 });
  for (const s of [-1, 1]) for (const z of s > 0 ? [-6, -3] : [-6, -3, 1]) b.at(s * 4, 0, z, s * Math.PI / 2, () => b.opening(-0.4, 1.1, 0.4, 2.9, 0.2, 'archwindow', { wall: quoin, frame: quoin, depth: 0.18 }));
  // bell-cote
  for (const x of [-0.75, 0.53]) b.box(x, 6.6, -8.3, x + 0.22, 9.3, -8.0, quoin);
  b.gable(0, 9.3, -8.15, 1.8, 0.5, 0.8, roof, { wall: stone, over: 0.12 });
  b.lathe(0, 8.1, -8.15, [[0.32, 0], [0.26, 0.15], [0.16, 0.45], [0.03, 0.56]], 'metal#8a6a2c', { seg: 10 });
  // buttresses, stepped, and the dressed corner stones
  for (const z of [-4.5, -1.5]) for (const s of [-1, 1]) {
    prism(b, [[z - 0.3, -1], [z + 0.3, -1], [z + 0.3, 1.6], [z - 0.3, 1.6]], s * 4 + (s > 0 ? 0 : -0.65), s * 4 + (s > 0 ? 0.65 : 0), stone);
    prism(b, [[z - 0.28, 1.6], [z + 0.28, 1.6], [z + 0.28, 2.7], [z - 0.28, 2.7]], s * 4 + (s > 0 ? 0 : -0.35), s * 4 + (s > 0 ? 0.35 : 0), stone);
  }
  for (let y = 0; y < 3.4; y += 0.5) for (const x of [-4.02, 3.62]) for (const z of [3.6 + (y % 1) * 0.3, -8.03]) b.box(x, y, z, x + 0.4, y + 0.42, z + 0.43, quoin);
}
function collieStatue(b) {
  // the bronze working collie standing alert on its cairn of fitted lake stones
  const r = rng(9), base = new THREE.IcosahedronGeometry(1, 0);
  b.lathe(0, -0.3, 0, [[1.12, 0], [0.98, 0.6], [0.82, 1.2], [0.72, 1.75]], 'rubble#6a645a', { seg: 14 });
  for (let row = 0; row < 6; row++) {
    const y = 0.08 + row * 0.27, R = 1.08 - row * 0.068, n = Math.round(R * 14);
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) / n) * TAU + rr(r, -0.05, 0.05);
      const m = new THREE.Matrix4().compose(V(Math.sin(a) * R, y + rr(r, -0.03, 0.03), Math.cos(a) * R), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(r, -0.2, 0.2), a, rr(r, -0.15, 0.15))), V(rr(r, 0.23, 0.3), rr(r, 0.15, 0.2), rr(r, 0.17, 0.23)));
      const g = base.clone().applyMatrix4(m);
      g.computeVertexNormals();
      b.mesh(g, pick(r, ['rubble#9a9488', 'rubble#857f74', 'rubble#aca69a', 'rubble#928878']));
      g.dispose();
    }
  }
  base.dispose();
  b.cyl(0, 1.55, 0, 0.82, 0.78, 0.16, 'stone#a49c8e', { seg: 16 });
  const c = '#6a5030', prims = [
    { a: [0, 0.47, -0.26], b: [0, 0.49, 0.14], r: [0.125, 0.155], sx: 0.82, k: 0.09, c },
    { a: [0, 0.47, 0.19], r: [0.165], sx: 0.82, k: 0.07, c },
    { a: [0, 0.54, 0.22], b: [0, 0.73, 0.37], r: [0.115, 0.07], sx: 0.85, k: 0.05, c },
    { a: [0, 0.8, 0.42], r: [0.083], sx: 0.95, k: 0.03, c },
    { a: [0, 0.775, 0.47], b: [0, 0.745, 0.6], r: [0.048, 0.03], k: 0.02, c },
    { a: [0, 0.45, -0.38], b: [0, 0.29, -0.52], r: [0.055, 0.05], k: 0.03, c }, { a: [0, 0.29, -0.52], b: [0, 0.25, -0.68], r: [0.05, 0.025], k: 0.02, c },
  ];
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.048, 0.86, 0.4], b: [s * 0.085, 0.96, 0.39], r: [0.03, 0.008], k: 0.012, c },
    { a: [s * 0.085, 0.45, 0.2], b: [s * 0.09, 0.25, 0.22], r: [0.06, 0.035], k: 0.03, c }, { a: [s * 0.09, 0.25, 0.22], b: [s * 0.09, 0.04, 0.24], r: [0.033, 0.028], k: 0.015, c }, { a: [s * 0.09, 0.03, 0.24], b: [s * 0.09, 0.028, 0.29], r: [0.032, 0.028], k: 0.012, c },
    { a: [s * 0.085, 0.47, -0.25], b: [s * 0.11, 0.29, -0.17], r: [0.085, 0.045], k: 0.04, c }, { a: [s * 0.11, 0.29, -0.17], b: [s * 0.1, 0.14, -0.3], r: [0.038, 0.03], k: 0.015, c }, { a: [s * 0.1, 0.14, -0.3], b: [s * 0.1, 0.035, -0.27], r: [0.03, 0.028], k: 0.012, c },
  );
  const dog = beast(prims, [], 0.022);
  dog.scale(1.35, 1.35, 1.35).translate(0, 1.71, 0);
  b.mesh(dog, 'metal#6a4c28');
  dog.dispose();
  b.box(-0.3, 0.75, 1.02, 0.3, 1.2, 1.08, 'metal#4a3a1c');
}
function lupin(b, v, far) {
  // Russell lupins: fingered leaves below, tall spikes of flower above
  const r = rng(60 + v);
  const hues = [['#7a3ac8', '#5a2aa8', '#9a5ae0'], ['#e8559a', '#c8347a', '#f48ac0'], ['#4a5ad8', '#6a3ac0', '#8a9af0']][v];
  if (far) {
    for (let k = 0; k < 6; k++) {
      const a = r() * TAU, q = r() * 0.45, x = Math.cos(a) * q, z = Math.sin(a) * q, h = 0.6 + r() * 0.5;
      b.blade(V(x - 0.07, h * 0.45, z), V(x + 0.07, h * 0.45, z), V(x, h, z), `paint${hues[k % 3]}`);
      b.blade(V(x - 0.16, 0, z + 0.05), V(x + 0.16, 0, z - 0.05), V(x, h * 0.5, z), 'paint#4a7a32');
    }
    return;
  }
  for (let i = 0; i < 12; i++) {
    const a = r() * TAU, k = r() * 0.55, c = V(Math.cos(a) * k, 0.1 + r() * 0.28, Math.sin(a) * k);
    for (let j = 0; j < 6; j++) { const q = (j / 6) * TAU + i; b.blade(c.clone().add(V(Math.cos(q + 1.4) * 0.035, 0, Math.sin(q + 1.4) * 0.035)), c.clone().add(V(Math.cos(q - 1.4) * 0.035, 0, Math.sin(q - 1.4) * 0.035)), c.clone().add(V(Math.cos(q) * 0.21, 0.03, Math.sin(q) * 0.21)), j % 2 ? 'paint#4a7a32' : 'paint#5a8a3a'); }
  }
  for (let s = 0; s < 8; s++) {
    const a = r() * TAU, k = r() * 0.48, x = Math.cos(a) * k, z = Math.sin(a) * k, h = 0.55 + r() * 0.55, lean = V(x * 0.18, 0, z * 0.18);
    b.blade(V(x - 0.012, 0, z), V(x + 0.012, 0, z), V(x + lean.x, h, z + lean.z), 'paint#5a7a3a');
    const own = hues[(r() * 3) | 0];
    for (let t = 0; t < 7; t++) {
      const u = t / 7, y = h * (0.45 + u * 0.55), R = 0.072 * (1 - u * 0.7);
      for (let j = 0; j < 3; j++) {
        const q = (j / 3) * TAU + t * 1.1, p = V(x + lean.x * (y / h) + Math.cos(q) * R, y, z + lean.z * (y / h) + Math.sin(q) * R);
        const side = V(-Math.sin(q) * R * 0.75, 0, Math.cos(q) * R * 0.75);
        b.blade(p.clone().sub(side), p.clone().add(side), p.clone().add(V(Math.cos(q) * R * 0.3, 0.085, Math.sin(q) * R * 0.3)), `paint${u > 0.8 ? '#e8e0f0' : own}`);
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
  // the lake town: schist stone, cedar and painted weatherboard, steep iron roofs, big windows to the view
  const k = v % 5;
  const w = [10, 8.5, 12, 9, 11][k], d = [8, 7, 8, 9, 7][k], h = [6, 3.4, 6.2, 5.8, 3.6][k], two = h > 5;
  const wall = tinted(['rubble#a89a88', 'wood#b8845a', 'wood#e8e2d2', 'wood#7a5a44', 'plaster#d8d4cc'][k]);
  const stone = 'rubble#94887a', trim = k === 2 ? 'wood#3a4a52' : 'wood#e8e4d8';
  const roof = ['metal#4a5058', 'metal#3a5248', 'metal#8a3a2a', 'metal#3a3c40', 'metal#66747c'][k];
  const fh = two ? h / 2 : h;
  b.box(-w / 2 - 0.3, -2.5, -d / 2 - 0.3, w / 2 + 0.3, 0.05, d / 2 + 0.3, stone);
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: d / 2, floors: two ? 2 : 1, fh, bays: Math.round(w / 2.8), wall, win: 'window', ww: 0.66, wh: 0.68, frame: trim, door: 1, doorFill: 'door#5a3a24', cornice: false });
  for (const s of [-1, 1]) b.at(s * w / 2, 0, 0, s * Math.PI / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0: 0, z: 0, floors: two ? 2 : 1, fh, bays: 3, wall: s > 0 && k % 2 ? stone : wall, win: 'window', ww: 0.42, wh: 0.52, frame: trim, cornice: false }));
  b.quad(V(w / 2, 0, -d / 2), V(-w / 2, 0, -d / 2), V(-w / 2, h, -d / 2), V(w / 2, h, -d / 2), wall);
  const rise = [2.9, 2.2, 3.2, 2.6, 2.0][k];
  if (k === 3) { // the roof turned so the glazed gable looks out over the lake
    b.at(0, 0, 0, Math.PI / 2, () => b.gable(0, h, 0, d, w, rise, roof, { wall, over: 0.7 }));
    b.tri(V(-w * 0.3, h + 0.15, d / 2 + 0.03), V(w * 0.3, h + 0.15, d / 2 + 0.03), V(0, h + rise * 0.72, d / 2 + 0.03), { l: 'glass', c: '#5a7a8a', glow: 0.5, glowColor: '#ffd090' });
    for (const x of [-w * 0.1, w * 0.1]) b.beam(V(x, h + 0.15, d / 2 + 0.06), V(x, h + rise * 0.5, d / 2 + 0.06), 0.07, trim);
  } else b.gable(0, h, 0, w, d, rise, roof, { wall, over: 0.7 });
  // a deck or balcony across the front
  const y = two ? fh : 0.35;
  b.box(-w / 2 - 0.2, y - 0.16, d / 2, w / 2 + 0.2, y, d / 2 + 1.5, 'wood#8a6a48', { bottom: true });
  b.quad(V(-w / 2, y + 0.05, d / 2 + 1.45), V(w / 2, y + 0.05, d / 2 + 1.45), V(w / 2, y + 0.95, d / 2 + 1.45), V(-w / 2, y + 0.95, d / 2 + 1.45), { l: 'glass', c: '#b8d0d8' }, { double: true });
  b.box(-w / 2 - 0.05, y + 0.95, d / 2 + 1.41, w / 2 + 0.05, y + 1.02, d / 2 + 1.49, 'metal#3a3e42');
  if (two) for (const x of [-w / 2 + 0.2, 0, w / 2 - 0.2]) b.cyl(x, 0, d / 2 + 1.35, 0.08, 0.08, fh - 0.16, 'wood#6a4a32', { seg: 6 });
  // chimney of the same schist as the footings, and shrubs against the wall
  if (rnd() < 0.8) { const x = rnd() < 0.5 ? -w / 2 - 0.45 : w / 2 - 0.25; b.box(x, -0.5, -1.4, x + 0.7, h + rise + 0.5, -0.5, stone); b.box(x - 0.06, h + rise + 0.5, -1.46, x + 0.76, h + rise + 0.66, -0.44, 'concrete#6a665e'); }
  for (let i = 0; i < 7; i++) { const x = rr(rnd, -w / 2, w / 2), r = rr(rnd, 0.3, 0.6); b.lathe(x, -0.1, d / 2 + 1.9, [[r * 0.5, 0], [r, r * 0.7], [r * 0.75, r * 1.3], [0.04, r * 1.6]], pick(rnd, ['leaf#3e6a34', 'leaf#5a7a38', 'leaf#2e5430', 'leaf#8a5a3a']), { seg: 6, flat: true }); }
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
  for (let v = 0; v < 3; v++) { P.lod(`lupin${v}`, (b, far) => lupin(b, v, far), { castShadow: false }); await kit.breathe(); }
  P.add('fence', (b) => fence(b), { castShadow: false });
  P.add('steamer', (b) => steamer(b));
  P.add('bridge', (b) => kawarauBridge(b));
  for (let v = 0; v < 5; v++) { P.add(`lodge${v}`, (b) => lodge(b, v, kit.rng(401 + v))); await kit.breathe(); }
  const lindis = board(['LINDIS PASS', 'Ōmarama · Tarras'], { w: 3, h: 0.9, bg: '#2a5a3a', fg: '#f4f0e0', lit: 0.2 });
  P.add('lindis', (b) => { homerSign(b); b.sign(lindis, 0, 1.75, 0.07, { width: 2.9 }); });
  await kit.breathe();

  const schist = rockMat({ key: 'schist', bed: 0.6, bedScale: 1.4, grain: 0.7, streak: 0.2, lichen: 0.5, scale: 2 });
  const wet = rockMat({ key: 'fiord', bed: 0.15, grain: 0.7, streak: 0.5, streakScale: [0.9, 0.06, 0.9], lichen: 0.55, scale: 2.4 });
  for (let i = 0; i < 2; i++) {
    P.mesh(`schist${i}`, boulder(161 + i, 1.1, 0.8, 1, { colour: ['#968a78', '#a89880'][i], facets: 0.65, rough: 0.17 }), schist);
    P.mesh(`wetrock${i}`, boulder(171 + i, 1, 1.1, 1, { colour: ['#6a726c', '#5e6660'][i], facets: 0.8, rough: 0.26, mesh: 14 }), wet);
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

  const milk = kit.own(sheetMaterial());
  const glacial = (f, from) => waterSheet(f, milk, (s) => from + 4 * fbm(s / 70, -1),
    [[-1.5, '#8fe0e0', 0.0], [1, '#6fd6dc', 0.66], [30, '#34bcd0', 0.8], [140, '#1ea6c6', 0.78], [360, '#2490bc', 0.6], [505, '#2a80b0', 0.0]], 0.34);
  const fences = (f, d) => { for (let s = f.s0 + 4; s < f.s0 + 80; s += 8) if (f.free(s, d, 0.5)) f.put('nz_fence', s, d, { rot: Math.PI / 2 + f.heading(s), y: f.groundY(s, d) }); };
  const scatter = (f, name, n, d0, d1, s0, s1, side = 0) => { for (let i = 0; i < n; i++) { const s = f.s0 + f.rnd() * 80, d = (side || (f.rnd() < 0.5 ? -1 : 1)) * rr(f.rnd, d0, d1); if (f.free(s, d, 2)) f.put(name, s, d, { y: f.groundY(s, d) - 0.25, scale: rr(f.rnd, s0, s1), rot: f.rnd() * 6 }); } };
  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'canterbury') {
      for (const side of [-1, 1]) fences(f, side * (f.half + 3));
      // the tall clipped shelter belts that stripe the plains
      if (f.k % 3 === 1) for (let d = 14; d < 120; d += 2.1) { const side = f.k % 2 ? 1 : -1; if (f.free(f.s0 + 40, side * d, 2)) f.put(f.rnd() < 0.75 ? 'nz_shelter' : 'nz_pine', f.s0 + 40 + rr(f.rnd, -0.8, 0.8), side * d, { scale: [1.15, rr(f.rnd, 0.82, 1.18), 1.15], rot: f.rnd() * 6 }); }
    } else if (id === 'tekapo') {
      glacial(f, 24 + 12);
      fences(f, f.half + 3);
      scatter(f, 'nz_schist0', 4, 16, 50, 0.3, 1.4, -1);
    } else if (id === 'pukaki') {
      glacial(f, 13 + 8);
      fences(f, f.half + 3);
      scatter(f, 'nz_schist1', 5, 8, 40, 0.3, 1.6);
    } else if (id === 'lindis') {
      for (const side of [-1, 1]) fences(f, side * (f.half + 3.2));
      scatter(f, 'nz_schist0', 7, 8, 70, 0.4, 2.6);
      every(f, 40, 5, (s) => f.put('nz_fence', s, f.half + 0.9, { scale: [0.02, 1, 1] }));
    } else if (id === 'wakatipu') {
      // houses scattered up the slope in their gardens, no two quite in line
      for (let s = f.s0 + 9; s < f.s0 + 80; s += 19) for (let row = 0; row < 3; row++) {
        const d = f.half + 11 + row * 17 + f.rnd() * 8, ss = s + row * 7 + rr(f.rnd, -4, 4);
        if (f.rnd() < 0.62 - row * 0.12 && f.free(ss, d, 6)) f.put(`nz_lodge${f.rnd() * 5 | 0}`, ss, d, { face: 'road', rot: rr(f.rnd, -0.55, 0.55), y: f.groundY(ss, d) - 0.15, color: ['#ffffff', '#efe4d8', '#dde4ea', '#e8dccc'][f.rnd() * 4 | 0] });
        else if (f.free(ss, d, 3)) for (let k = 0; k < 2; k++) f.put(k ? 'nz_poplar' : 'nz_pine', ss + rr(f.rnd, -5, 5), d + rr(f.rnd, -3, 3), { rot: f.rnd() * 6, scale: k ? rr(f.rnd, 0.45, 0.75) : rr(f.rnd, 0.6, 1.1) });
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
      for (let i = 0; i < 5; i++) { const s = f.at + i * 15 + rr(f.rnd, -2, 2), d = f.half + 9.5 + rr(f.rnd, 0, 4); f.put(`nz_lodge${i}`, s, d, { face: 'road', rot: rr(f.rnd, -0.3, 0.3), y: f.groundY(s, d) - 0.15 }); }
      for (let i = 0; i < 5; i++) f.put('nz_willow', f.at + i * 14 + 5, -(f.half + 6), { rot: f.rnd() * 6 });
    },
    ferns: (f, q) => { for (let i = 0; i < 26; i++) f.put('nz_fern', f.at + rr(f.rnd, -10, 60), (f.rnd() < 0.5 ? -1 : 1) * (f.half + 2.5 + f.rnd() * 6), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.7, 1.25) }); },
    cliffs: (f) => {
      // the wet granite walls of the fiord road
      for (let i = 0; i < 16; i++) {
        const s = f.at + i * 5.5 + rr(f.rnd, -2, 2), d = f.half + 11 + f.rnd() * 6, up = rr(f.rnd, 7, 16), foot = f.groundY(s, d) + rr(f.rnd, 0, 5);
        f.put(`nz_wetrock${i % 2}`, s, d, { y: foot, scale: [rr(f.rnd, 4, 7), up, rr(f.rnd, 4, 7)], rot: f.rnd() * 6 });
        for (let k = 0; k < 3; k++) f.put(k ? 'nz_fern' : 'nz_matagouri', s + rr(f.rnd, -3, 3), d - rr(f.rnd, 3.6, 5.2), { y: foot + rr(f.rnd, 0, up * 0.6), rot: f.rnd() * 6, scale: rr(f.rnd, 0.5, 1) });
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

