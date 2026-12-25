
/* ====================================================================================
   WADI RUM: the old Hejaz railway, Rum village under its mountain, red sand between sheer
   sandstone massifs, the rock bridge, and a Bedouin camp of black goat-hair tents.
   ==================================================================================== */
const SANDSTONE = ['#9e5a3e', '#ac6a4a', '#8e4c36', '#b47656', '#7c4232', '#a46046'];
const PALE = ['#c89c7c', '#d4ac8c', '#bc8a6a'];
// streaked red walls under paler, weathered crowns
const rumColor = (seed, crown) => {
  const low = bands(SANDSTONE, 9, 4, seed), high = bands(PALE, 5, 2, seed + 3);
  return (i, j, p, n) => {
    const c = p.y > crown + 4 * fbm(p.x / 11 + seed, p.z / 11) ? high(i, j, p, n) : low(i, j, p, n);
    return c.multiplyScalar(0.86 + 0.28 * noise(p.x / 1.7 + seed, p.z / 1.7 + p.y / 23));
  };
};

// One block of a jebel: an irregular footprint raised as sheer wall on a skirt of rubble, cut by deep
// clefts and strata ledges, its crown broken and weathered round. Not a column: walls run for tens of metres.
function jebel(b, { x = 0, y = -3, z = 0, rx = 30, rz = 16, h = 60, seed = 1, nu = 128, nv = 36, clefts, color, ry = 0 } = {}) {
  const r = rng(seed * 29 + 5);
  const cuts = clefts || Array.from({ length: 7 }, (_, i) => ({ a: (i + r() * 0.8) / 7 * TAU, w: 0.07 + r() * 0.12, d: 0.08 + r() * 0.2, from: r() * 0.45 }));
  const angle = (a, c) => Math.abs(((a - c + Math.PI * 3) % TAU) - Math.PI);
  const ledges = [0.24 + r() * 0.08, 0.5 + r() * 0.08, 0.72 + r() * 0.06];
  const at = (i, j) => {
    const t = j / nv, a = (i / nu) * TAU, sa = Math.sin(a), ca = Math.cos(a);
    // footprint: a squarish oval, never a circle
    let k = 1 / Math.pow(Math.pow(Math.abs(sa), 2.8) + Math.pow(Math.abs(ca), 2.8), 1 / 2.8);
    k *= 1 + 0.2 * fbm(sa * 1.7 + seed * 3.3, ca * 1.7) + 0.09 * fbm(sa * 5.1, ca * 5.1 + seed);
    // profile: rubble skirt, near-vertical wall, stepped shoulder, rounded crown
    let p = t < 0.15 ? 1.38 - (t / 0.15) * 0.36 : t < 0.74 ? 1.02 - (t - 0.15) * 0.07 : t < 0.9 ? 0.98 - ((t - 0.74) / 0.16) * 0.2 : 0.78 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.9) / 0.1, 2)));
    for (const L of ledges) p *= 1 - 0.045 * smooth(L - 0.012, L + 0.012, t + 0.03 * fbm(sa * 3 + seed, ca * 3));
    // rounded buttresses between tight water-cut joints
    const flute = Math.pow(Math.abs(Math.sin(a * 11 + 5 * fbm(sa * 2.3, ca * 2.3 + seed))), 0.35);
    p *= 1 - 0.075 * (1 - flute) * smooth(0.1, 0.2, t) * (1 - smooth(0.86, 0.98, t));
    for (const c of cuts) {
      const q = 1 - angle(a, c.a) / c.w;
      if (q > 0) p *= 1 - c.d * Math.pow(q, 0.8) * smooth(c.from, c.from + 0.16, t) * smooth(0.02, 0.14, t);
    }
    p *= 1 + 0.035 * fbm(sa * 13 + t * 7, ca * 13 + t * 19 + seed);
    // the skyline is broken: the top stands higher on some walls than on others
    const lift = 1 + 0.24 * fbm(sa * 2.4 + seed * 1.7, ca * 2.4 + seed);
    let yy = t * h * lerp(1, lift, smooth(0.45, 0.85, t));
    yy = lerp(yy, h * (1.02 + 0.06 * fbm(seed, t * 9)), smooth(0.93, 1, t));
    if (t > 0.86 && j < nv) yy += h * 0.035 * fbm(sa * 9 + seed, ca * 9 + t * 30);
    const lx = sa * k * p * rx, lz = ca * k * p * rz, c = Math.cos(ry), sn = Math.sin(ry);
    return V(x + lx * c + lz * sn, y + yy, z - lx * sn + lz * c);
  };
  grid(b, nu, nv, at, 'rock', { wrap: true, color });
  return at;
}
// red walls with dark desert varnish running down them and pale crowns
const jebelColor = (seed, crown) => {
  const base = rumColor(seed, crown);
  return (i, j, p, n) => {
    const c = base(i, j, p, n);
    const streak = smooth(0.56, 0.8, noise(p.x / 2.6 + p.z / 2.9 + seed * 7, p.y / 46));
    // great pale scars where slabs have fallen from the face, then the dark varnish running down
    c.lerp(col('#d2a682'), 0.75 * smooth(0.66, 0.74, noise(p.x / 17 + seed * 3, (p.y + p.z * 0.4) / 23)) * (p.y < crown ? 1 : 0));
    if (p.y > 6 && p.y < crown) c.multiplyScalar(1 - 0.34 * streak);
    // thin beds, one upon another
    const bed = (p.y + 1.4 * noise(p.x / 13, p.z / 13)) / 3.1;
    if (bed - Math.floor(bed) < 0.18) c.multiplyScalar(0.84);
    if (p.y < 7) c.lerp(col('#c47248'), 0.45 * (1 - smooth(2, 7, p.y)));
    return c.multiplyScalar(1.12);
  };
};
function talus(b, r, seed, n, spread, depth, color) {
  for (let i = 0; i < n; i++) {
    const s = 0.7 + Math.pow(r(), 2.2) * 3.6, x = (r() - 0.5) * spread, z = depth * (0.95 + r() * 0.6);
    crag(b, { x, y: -0.8, z, r: s, sx: 1 + r() * 0.8, h: s * (0.7 + r() * 0.7), seg: 7, rings: 4, seed: seed + 40 + i, rough: 0.55, mat: 'rock', color, profile: (t) => (t > 0.99 ? 0.05 : 1 - t * t * 0.55) });
  }
}

// a whole mountain: a main wall with a lower shoulder block standing against it and domes on the crown
function massif(b, seed, { w = 60, h = 70, hi = 1 } = {}) {
  const r = rng(seed * 17 + 1);
  const color = jebelColor(seed, h * 0.72);
  const nu = hi ? 132 : 36, nv = hi ? 36 : 12;
  jebel(b, { x: -w * 0.08, rx: w * 0.4, rz: w * 0.2, h, seed, nu, nv, color });
  jebel(b, { x: w * (r() < 0.5 ? 0.34 : -0.42), z: (r() - 0.3) * 8, rx: w * 0.19, rz: w * 0.15, h: h * (0.48 + r() * 0.2), seed: seed + 9, nu: hi ? 64 : 18, nv: hi ? 24 : 8, color, ry: r() * 0.6 - 0.3 });
  if (r() < 0.7) jebel(b, { x: w * (r() - 0.5) * 0.7, z: w * 0.17, rx: w * 0.14, rz: w * 0.09, h: h * (0.26 + r() * 0.16), seed: seed + 17, nu: hi ? 48 : 14, nv: hi ? 18 : 6, color, ry: r() - 0.5 });
  // low weathered domes sunk into the summit plateau
  for (let i = 0; i < (hi ? 6 : 3); i++) {
    const s = w * (0.05 + r() * 0.06);
    crag(b, { x: -w * 0.08 + (r() - 0.5) * w * 0.36, y: h * 0.82, z: (r() - 0.5) * w * 0.1, r: s, h: h * 0.14 + s * (0.3 + r() * 0.6), seg: hi ? 16 : 8, rings: hi ? 9 : 4, seed: seed + 70 + i, rough: 0.2, fluting: 0.1, mat: 'rock', color,
      profile: (t) => Math.max(0.04, Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.8)))) * (1.12 - t * 0.2) });
  }
  talus(b, r, seed, hi ? 26 : 6, w * 1.05, w * 0.22, color);
}

// the Seven Pillars of Wisdom: one long mountain whose face is split into seven tall buttresses
function sevenPillars(b) {
  const r = rng(51), color = jebelColor(51, 46);
  const rx = 42, clefts = [-27, -16, -5.5, 5.5, 16, 27].map((x) => ({ a: Math.asin(x / (rx * 1.04)), w: 0.11, d: 0.42, from: 0.12 }));
  clefts.push({ a: Math.PI - 0.5, w: 0.2, d: 0.2, from: 0.3 }, { a: Math.PI + 0.7, w: 0.16, d: 0.25, from: 0.2 });
  jebel(b, { rx, rz: 14, h: 58, seed: 58, nu: 168, nv: 38, clefts, color });
  // each buttress ends in its own rounded head
  [44, 55, 61, 66, 59, 53, 42].forEach((h, i) => {
    const x = (i - 3) * 10.8;
    crag(b, { x, y: h * 0.64, z: 1.5 - Math.abs(i - 3) * 1.1, r: 5.9, h: h * 0.4, seg: 22, rings: 14, seed: 80 + i, rough: 0.16, fluting: 0.14, mat: 'rock', color,
      profile: (t) => (t < 0.62 ? 1.06 - t * 0.14 : Math.max(0.04, 0.97 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.62) / 0.38, 2))))) });
  });
  talus(b, r, 52, 30, 96, 15, color);
}

// Um Fruth: a natural rock bridge you can walk over, two weathered stacks still joined at the top
function rockBridge(b) {
  const color = jebelColor(62, 30);
  for (const s of [-1, 1]) {
    // each pier: a fluted stack that swells into the shoulder of the arch
    jebel(b, { x: s * 12.2, y: -2, rx: 4.6, rz: 4.2, h: 17.5, seed: 63 + s, nu: 56, nv: 22, color, ry: s * 0.5 });
    jebel(b, { x: s * 16.5, y: -2, z: -1.5, rx: 4.4, rz: 3.4, h: 8.5 + s, seed: 66 + s, nu: 36, nv: 12, color, ry: -s * 0.3 });
  }
  // the span: thick and ragged at the roots, worn thin in the middle, its top flat enough to cross
  const n = 34, rows = 14;
  grid(b, rows, n, (i, k) => {
    const u = k / n * 2 - 1, a = (i / rows) * TAU, x = u * 12.4;
    const thick = 2.05 + 2.6 * Math.pow(Math.abs(u), 2.2), deep = 2.7 + 1.6 * u * u;
    const rough = 1 + 0.24 * fbm(x / 3.1 + 7, a * 1.7) + 0.14 * fbm(x * 0.9, a * 3.3);
    const cy = 13.3 + 2.8 * (1 - u * u) + 0.6 * fbm(x / 4, 3);
    const sa = Math.sin(a), ca = Math.cos(a);
    return V(x + 0.3 * fbm(x, a * 2), cy + (ca > 0 ? Math.min(ca * thick, thick * 0.62) : ca * thick) * rough, sa * deep * rough + 0.6 * fbm(x / 5, 9));
  }, 'rock', { wrap: true, color });
  folk(b, [{ x: 0.6, y: 17.35, outfit: 'thobe', top: '#e8e0d0', head: 'shemagh', headColor: '#b02a20', skin: SKIN.arab[0], seed: 4 }, { x: -1.6, y: 17.3, ry: 0.7, outfit: 'shirt', top: '#2a6a8a', bottom: '#5a5248', head: 'cap', skin: SKIN.west[0], seed: 5 }]);
}

// black goat-hair tent, long and low, open along the front, with its woven dividing curtain
function beitShaar(b, seed, w = 12) {
  const r = rng(seed), n = Math.round(w / 3);
  const roof = (u, v) => { const x = (u - 0.5) * w, ridge = 2.55 - Math.abs(Math.sin(u * n * Math.PI)) * -0.22 - 0.22; return V(x, v < 0.5 ? lerp(1.85, ridge, v * 2) : lerp(ridge, 1.35, (v - 0.5) * 2), lerp(1.9, -2.2, v)); };
  grid(b, n * 4, 6, (i, j) => roof(i / (n * 4), j / 6), 'fabric', { color: (i, j) => col(j % 3 === 1 ? '#40342c' : i % 2 ? '#221c1a' : '#2a2320') });
  grid(b, n * 4, 6, (i, j) => roof(i / (n * 4), j / 6).add(V(0, -0.04, 0)), 'fabric', { flip: true, color: () => col('#3a2e26') });
  b.quad(V(-w / 2, 0, -2.2), V(w / 2, 0, -2.2), V(w / 2, 1.38, -2.2), V(-w / 2, 1.38, -2.2), 'fabric#2a2320', { double: true });
  for (const x of [-w / 2, w / 2]) b.quad(V(x, 0, -2.2), V(x, 0, 1.2), V(x, 1.9, 1.2), V(x, 1.4, -2.2), 'fabric#261f1c', { double: true });
  for (let i = 0; i <= n; i++) b.beam(V(-w / 2 + i * w / n, 0, 1.85), V(-w / 2 + i * w / n, 1.9, 1.85), 0.09, 'wood#7a5a38');
  for (const x of [-w / 2 - 1.6, w / 2 + 1.6]) { b.beam(V(x, 0, 2.6), V(x * 0.86, 1.9, 1.85), 0.02, 'fabric#8a7a60'); b.beam(V(x, 0, -3), V(x * 0.86, 1.4, -2.2), 0.02, 'fabric#8a7a60'); }
  // rugs, long cushions, the coffee hearth
  grid(b, 24, 6, (i, j) => V(-w / 2 + 0.3 + i * (w - 0.6) / 24, 0.05, -2 + j * 0.62), 'fabric', { flip: true, color: (i, j) => col(j === 0 || j === 5 ? '#e8d0a0' : (i + j) % 4 === 0 ? '#2a1c18' : '#9a241c') });
  for (let i = 0; i < n * 2; i++) { const x = -w / 2 + 0.9 + i * (w - 1.8) / (n * 2 - 1); b.box(x - 0.55, 0.05, -2.1, x + 0.55, 0.33, -1.5, `fabric${i % 2 ? '#8a1c1c' : '#1c2a44'}`).box(x - 0.55, 0.33, -2.15, x + 0.55, 0.72, -1.9, `fabric${i % 2 ? '#1c2a44' : '#8a1c1c'}`); }
  for (let i = 0; i < 3; i++) if (r() < 0.9) person(b, { x: -w * 0.3 + i * w * 0.28, y: 0.05, z: -1.3 + r() * 0.3, ry: (r() - 0.5) * 1.2, pose: 'ground', outfit: 'thobe', top: pick(r, ['#e8e2d4', '#3a3a44', '#6a5a48', '#f2ece0']), head: 'shemagh', headColor: pick(r, ['#b02a20', '#a82418', '#e8e4da']), skin: pick(r, SKIN.arab), beard: r() < 0.7 ? '#1a1410' : undefined, seed: seed + i });
}

// low embers under a ring of stones with the long-spouted brass coffee pots
function hearth(b) {
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; ball(b, Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.6, 0.17, 0.12, 0.14, 'stone#6a5a50', { seg: 6, rings: 4 }); }
  for (let i = 0; i < 5; i++) { const a = i * 1.3; b.beam(V(Math.cos(a) * 0.45, 0.08, Math.sin(a) * 0.45), V(0, 0.22, 0), 0.08, 'bark#3a2a1c'); }
  for (let i = 0; i < 7; i++) ball(b, (hash(i) - 0.5) * 0.45, 0.1, (hash(i + 9) - 0.5) * 0.45, 0.09, 0.05, 0.09, { l: 'paint', c: i % 2 ? '#ff6a14' : '#ffb030', glow: 3 }, { seg: 6, rings: 3 });
  for (const [x, z, s] of [[0.42, 0.25, 1], [-0.35, 0.45, 0.75]]) { turned(b, x, 0.1, z, [[0.1 * s, 0], [0.17 * s, 0.14 * s], [0.08 * s, 0.3 * s], [0.11 * s, 0.4 * s], [0.02, 0.52 * s]], 'metal#c8963c', { seg: 12 }); b.beam(V(x + 0.14 * s, 0.1 + 0.14 * s, z), V(x + 0.34 * s, 0.1 + 0.42 * s, z), 0.03, 'metal#c8963c'); }
}

function steamTrain(b) {
  // the restored Ottoman engine and two wooden carriages on the narrow-gauge line
  const bk = 'metal#1c1c20', red = 'paint#8a2018', gold = 'metal#c89c40';
  for (let z = -22; z <= 14; z += 0.75) b.box(-1.15, 0, z - 0.12, 1.15, 0.14, z + 0.12, 'wood#4a3424');
  for (const x of [-0.55, 0.55]) b.box(x - 0.04, 0.14, -22.4, x + 0.04, 0.26, 14.4, 'metal#6a6a70');
  const wheels = (z, r) => { for (const s of [-1, 1]) b.at(s * 0.68, 0, z, 0, () => wheel(b, 0, 0.26 + r, 0, r, { tyre: 'metal#242428', rim: 'paint#8a2018', spokes: 10, w: 0.1 })); };
  [[6.6, 0.42], [8.0, 0.68], [9.5, 0.68], [11.0, 0.42]].forEach(([z, r]) => wheels(z, r));
  b.box(-0.9, 1.25, 5.6, 0.9, 1.55, 12, bk, { bottom: true });
  b.at(0, 2.35, 7.4, 0, () => { tube(b, [V(0, 0, 0), V(0, 0, 3.9)], [0.8, 0.8], bk, { seg: 18 }); for (const z of [0.3, 1.5, 2.7, 3.7]) tube(b, [V(0, 0, z), V(0, 0, z + 0.08)], [0.83, 0.83], gold, { seg: 18 }); });
  turned(b, 0, 3.05, 10.6, [[0.22, 0], [0.2, 0.7], [0.36, 1.15], [0.37, 1.25], [0.26, 1.27]], bk, { seg: 14 });
  turned(b, 0, 3.05, 8.9, [[0.36, 0], [0.34, 0.32], [0.2, 0.46], [0.01, 0.52]], gold, { seg: 12 });
  ball(b, 0, 3.32, 11.45, 0.19, 0.19, 0.12, { l: 'paint', c: '#fff0c0', glow: 2.4 });
  for (let i = 0; i < 6; i++) b.beam(V(-0.9 + i * 0.36, 0.3, 12.7), V(-0.9 + i * 0.36, 1.2, 12), 0.09, red);
  b.box(-1.05, 1.55, 5.6, 1.05, 2.5, 7.4, red);
  for (const s of [-1, 1]) for (const z of [5.65, 7.3]) b.beam(V(s * 1.0, 2.5, z), V(s * 1.0, 3.6, z), 0.1, red);
  b.box(-1.15, 3.6, 5.4, 1.15, 3.8, 7.6, bk, { bottom: true });
  person(b, { x: 0.45, y: 1.55, z: 6.4, ry: HALF_PI, outfit: 'shirt', top: '#2a2a34', bottom: '#2a2a34', head: 'cap', headColor: '#8a1c18', skin: SKIN.arab[0], seed: 8 });
  wheels(3.0, 0.42); wheels(4.6, 0.42);
  b.box(-0.95, 1.1, 2.2, 0.95, 2.6, 5.2, bk, { bottom: true });
  for (let i = 0; i < 20; i++) ball(b, (hash(i) - 0.5) * 1.5, 2.65, 2.5 + hash(i + 5) * 2.4, 0.3, 0.18, 0.3, 'paint#101012', { seg: 6, rings: 4 });
  for (const z0 of [-10.4, -19.4]) {
    for (const z of [z0 + 1.2, z0 + 2.5, z0 + 7.4, z0 + 8.7]) wheels(z - z0 + z0, 0.4);
    b.box(-1.1, 1.0, z0, 1.1, 1.3, z0 + 9.9, bk, { bottom: true });
    b.box(-1.15, 1.3, z0 + 0.7, 1.15, 2.2, z0 + 9.2, 'wood#7a3c1c');
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) b.box(s * 1.12 - 0.04, 2.2, z0 + 0.7 + i * 1.06, s * 1.12 + 0.04, 3.2, z0 + 0.86 + i * 1.06, 'wood#7a3c1c');
    for (const s of [-1, 1]) b.quad(V(s * 1.1, 2.2, z0 + 0.8), V(s * 1.1, 2.2, z0 + 9.1), V(s * 1.1, 3.2, z0 + 9.1), V(s * 1.1, 3.2, z0 + 0.8), 'window', { double: true });
    b.box(-1.25, 3.2, z0 + 0.4, 1.25, 3.42, z0 + 9.5, 'paint#d8cbb0', { bottom: true });
    b.box(-0.7, 3.42, z0 + 1, 0.7, 3.62, z0 + 8.9, 'paint#c8bba0');
  }
}

function rumHouse(b, v, r) {
  const tone = ['#e0c098', '#d8ab84', '#e8d4b4'][v], wall = `plaster${tone}`, W = [9, 7, 10][v];
  b.box(-W / 2, -1, -4, W / 2, 3.6, 2, wall, { top: false });
  for (let x = -W / 2 + 0.8; x < W / 2 - 1.4; x += 2.6) b.opening(x, 1.1, x + 1.2, 2.5, 2.01, `shutters${['#3a6a7a', '#7a4a2a', '#4a6a4a'][v]}`, { wall, frame: 'paint#f2ead8', depth: 0.12 });
  b.opening(W / 2 - 1.5, 0.02, W / 2 - 0.5, 2.4, 2.01, `door${['#2a5a6a', '#6a3a1c', '#3a5a3a'][v]}`, { wall, frame: 'paint#f2ead8', depth: 0.15, sill: false });
  b.box(-W / 2 - 0.15, 3.6, -4.15, W / 2 + 0.15, 3.78, 2.15, 'concrete#cdb898');
  parapet(b, -W / 2, W / 2, 3.78, 1.95, { mat: wall, trim: wall, merlon: 'square', step: 0.9, h: 0.5 });
  turned(b, -W / 4, 3.78, -2, [[0.55, 0], [0.55, 1.1], [0.01, 1.3]], 'paint#e8e8e4', { seg: 10 });
  for (const x of [W / 4, W / 2 - 0.2]) b.beam(V(x, 3.6, -3), V(x, 4.9, -3), 0.12, 'concrete#b8a488');
  b.box(-W / 2 - 0.3, -0.3, 2.0, -0.6, 1.3, 2.3, wall);
}

function rumSigns(kit) {
  const s = boards(kit);
  return {
    station: s('محطة وادي رم', 'WADI RUM STATION · HEJAZ RAILWAY', '#5a3418', '#fff0d0', 4.6), visitor: s('مركز زوار وادي رم', 'VISITOR CENTRE', '#7a3a18', '#fff6dc', 4),
    shop: s('بقالة رم', 'RUM MARKET', '#1c5a4a'), camp: s('مخيم بدوي', 'BEDOUIN CAMP', '#4a2a14'), spring: s('عين لورنس', "LAWRENCE'S SPRING", '#5a3418', '#fff6dc', 3.4),
  };
}

async function rumInit(assets, kit) {
  const { parts, make, small, lod } = partsFor(kit, 'wr');
  const sg = rumSigns(kit);
  // broad mountains, longer than they are tall
  const JEBELS = [{ w: 120, h: 68 }, { w: 100, h: 68 }, { w: 170, h: 58 }];
  for (let v = 0; v < 3; v++) lod(`massif${v}`, (b) => massif(b, 3 + v * 11, JEBELS[v]), (b) => massif(b, 3 + v * 11, { ...JEBELS[v], hi: 0 }));
  await kit.breathe();
  const fallen = (b, seg, rings, list) => {
    for (const [x, z, sc] of list) jebel(b, { x, y: -0.5, z, rx: sc * 1.05, rz: sc * 0.85, h: sc * (0.9 + hash(x + 3) * 0.6), seed: 7 + x, nu: seg, nv: rings, ry: hash(x + 9) * 3, color: jebelColor(9, 99) });
  };
  lod('boulder', (b) => fallen(b, 30, 9, [[0, 0, 3.0], [3.9, 1.4, 1.6], [-3.4, 1.7, 1.3], [1.4, 3.4, 0.8]]), (b) => fallen(b, 10, 4, [[0, 0, 3.0]]));
  make('pillars', sevenPillars);
  make('bridge', rockBridge);
  await kit.breathe();
  for (const tall of [true, false]) lod(tall ? 'acacia' : 'broom', (b) => (tall ? acacia(b, rng(3)) : shrub(b, rng(4), ['leaf#8a9060', 'leaf#a8a870', 'leaf#6a7448'], 0.8, 120)), (b) => (tall ? acacia(b, rng(3), 1) : shrub(b, rng(4), ['leaf#8a9060', 'leaf#a8a870', 'leaf#6a7448'], 0.8, 30)));
  small('tuft', (b) => drybush(b, rng(6), 0.55, '#a89a68'));
  make('train', steamTrain);
  make('station', (b) => {
    const st = 'stone#c89a70';
    b.box(-8, -1, -4.5, 8, 0.5, 2.6, 'stone#a8825c');
    b.box(-6, 0.5, -4, 6, 4.4, 0, st, { top: false });
    for (let i = 0; i < 4; i++) archBay(b, { x0: -6 + i * 3, x1: -3 + i * 3, y0: 0.5, y1: 4.4, z: 0.02, type: 'round', w: 1.5, sill: i === 1 ? 0.55 : 1.4, apex: 3.6, depth: 0.3, wall: st, fill: i === 1 ? 'door#4a6a5a' : 'archwindow', trim: 'stone#e0c8a0' });
    b.hip(0, 4.4, -2, 12, 4, 1.4, 'tile#a0503a', { over: 0.7 });
    b.sign(sg.station, 0, 4.0, 0.6, { width: 5 });
    turned(b, 8.6, 0, -1, [[0.2, 0], [0.18, 3.6]], 'metal#3a3a3e', { seg: 8 }); turned(b, 8.6, 3.6, -1, [[1.1, 0], [1.1, 1.3], [0.9, 1.45]], 'metal#5a4a3a', { seg: 14 });
  });
  for (let v = 0; v < 3; v++) make(`house${v}`, (b) => rumHouse(b, v, rng(90 + v)));
  make('visitor', (b) => {
    const st = 'stone#d0a074';
    b.box(-12, -1, -6, 12, 0.2, 2.4, 'stone#a8825c');
    for (const [x0, x1, h] of [[-12, -4, 4.4], [-4, 4, 6], [4, 12, 4.4]]) { b.box(x0, 0.2, -6, x1, h, -1, st); for (let i = 0; i < 3; i++) archBay(b, { x0: x0 + i * 8 / 3, x1: x0 + (i + 1) * 8 / 3, y0: 0.2, y1: h - 0.3, z: -0.96, type: 'pointed', w: 1.6, sill: 0.25, apex: h - 1, depth: 0.5, wall: st, fill: 'door#4a2a18', trim: 'stone#e8d0a8' }); parapet(b, x0, x1, h, -1.1, { mat: st, trim: 'stone#e8d0a8', merlon: 'square', step: 1.0 }); }
    b.sign(sg.visitor, 0, 6.9, -1, { width: 6 });
    for (const x of [-9, 9]) { b.beam(V(x, 0.2, 1.6), V(x, 7, 1.6), 0.1, 'metal#c8c8c8'); b.quad(V(x, 5.6, 1.6), V(x + 2.1, 5.6, 1.6), V(x + 2.1, 6.9, 1.6), V(x, 6.9, 1.6), x < 0 ? 'fabric#c8141e' : 'fabric#1a6a3a', { double: true }); }
  });
  make('mosque', (b) => {
    const w = 'plaster#ead8b8';
    b.box(-6, -1, -8, 6, 4.2, 0, w);
    for (let i = 0; i < 4; i++) archBay(b, { x0: -6 + i * 3, x1: -3 + i * 3, y0: 0, y1: 4.2, z: 0.02, type: 'pointed', w: 1.4, sill: 1, apex: 3.3, depth: 0.25, wall: w, fill: 'archwindow', trim: 'paint#3a7a5a' });
    parapet(b, -6, 6, 4.2, -0.1, { mat: w, trim: w, merlon: 'square', step: 0.8, h: 0.6 });
    turned(b, 0, 4.2, -4, [[2.6, 0], [2.6, 0.7], [2.4, 1.6], [1.6, 2.5], [0.7, 2.95], [0.04, 3.1]], 'paint#3a7a5a', { seg: 18 });
    turned(b, 7.4, -1, -1, [[0.95, 0], [0.8, 11], [1.2, 11.4], [1.2, 12.4], [0.65, 12.45], [0.6, 14.4], [0.75, 14.6], [0.5, 15.2], [0.02, 16.6]], w, { seg: 12 });
    ball(b, 7.4, 15.9, -1, 0.18, 0.18, 0.18, 'metal#d8b048');
  });
  make('tents', (b) => { b.at(-8, 0, -1, 0.16, () => beitShaar(b, 41, 12)); b.at(7, 0, -2, -0.2, () => beitShaar(b, 47, 9)); b.at(-0.5, 0, 3.2, 0, () => hearth(b)); });
  make('camp', (b) => {
    // the guests' dome tents and lanterns on the sand
    for (const [x, z, rr] of [[-9, 0, 3.2], [0, -5, 3.4], [9.5, 1, 3]]) {
      turned(b, x, 0, z, [[rr, 0], [rr * 0.97, rr * 0.25], [rr * 0.82, rr * 0.56], [rr * 0.52, rr * 0.8], [0.02, rr * 0.9]], 'fabric', { seg: 20, color: (i, j) => col(i % 4 === 0 ? '#c8c0b0' : '#e8e2d4') });
      b.at(x, 0, z, 0, () => { b.quad(V(-0.6, 0, rr * 1.0), V(0.6, 0, rr * 1.0), V(0.5, 1.7, rr * 0.82), V(-0.5, 1.7, rr * 0.82), 'window'); });
    }
    for (let i = 0; i < 9; i++) { const x = -10 + i * 2.5, z = 4.6 + Math.sin(i * 1.7); b.beam(V(x, 0, z), V(x, 0.7, z), 0.05, 'metal#4a3a2a'); ball(b, x, 0.85, z, 0.11, 0.16, 0.11, { l: 'paint', c: '#ffb050', glow: 2.6 }, { seg: 7, rings: 5 }); }
    b.sign(sg.camp, 4.8, 1.7, 4.4, { width: 2.6 }); for (const x of [3.7, 5.9]) b.beam(V(x, 0, 4.4), V(x, 1.5, 4.4), 0.08, 'wood#6a4a2c');
  });
  make('camels', (b) => { const tones = ['#8a1c24', '#1c3a5a', '#7a2a4a']; for (let i = 0; i < 4; i++) beast(b, 'camel', { x: -4.5 + i * 3.1, z: (i % 2) * 1.2 - 0.6, ry: 1.2 + i * 0.25, seed: 55 + i, cloth: tones[i % 3], cloth2: tones[(i + 1) % 3], pose: i === 3 ? 'lie' : 'stand' }); });
  make('caravan', (b) => {
    for (let i = 0; i < 5; i++) {
      const z = -i * 4.2;
      beast(b, 'camel', { z, ry: 0, seed: 70 + i, cloth: i % 2 ? '#1c3a5a' : '#8a1c24', pose: 'walk' });
      if (i) b.beam(V(0, 2.2, z + 1.5), V(0, 1.7, z + 3.1), 0.02, 'fabric#8a7a60');
      if (i % 2 === 0) person(b, { y: 1.7, z: z - 0.1, pose: 'sit', outfit: 'thobe', top: i ? '#6a5a48' : '#e8e2d4', head: 'shemagh', headColor: '#b02a20', skin: SKIN.arab[i % 3], seed: 75 + i });
    }
    folk(b, [{ x: 0.9, z: 3.0, pose: 'walk', outfit: 'thobe', top: '#4a3a34', head: 'shemagh', headColor: '#a82418', skin: SKIN.arab[1], seed: 79 }]);
  });
  make('goats', (b) => { const r = rng(81); for (let i = 0; i < 17; i++) beast(b, i % 4 === 3 ? 'sheep' : 'goat', { x: (r() - 0.5) * 10, z: (r() - 0.5) * 6, ry: r() * 6, coat: pick(r, ['#1c1814', '#2a201a', '#5a3a24', '#e8e0d0']), s: 0.8 + r() * 0.3, pose: r() < 0.4 ? 'walk' : 'stand', seed: 82 + i }); });
  make('pickups', (b) => {
    for (const [x, ry, c] of [[-3.4, 0.5, '#e8e4da'], [2.4, -0.35, '#8a2a1c']]) b.at(x, 0, 0, ry, () => {
      for (const s of [-1, 1]) for (const z of [-1.5, 1.5]) b.at(s * 0.95, 0, z, 0, () => wheel(b, 0, 0.45, 0, 0.45, { w: 0.3, spokes: 6 }));
      b.box(-0.95, 0.55, -2.4, 0.95, 1.1, 2.4, `paint${c}`, { bottom: true }).box(-0.92, 1.1, 0.3, 0.92, 1.95, 1.35, `paint${c}`);
      for (const s of [-1, 1]) { b.quad(V(s * 0.93, 1.3, 0.4), V(s * 0.93, 1.3, 1.25), V(s * 0.93, 1.85, 1.25), V(s * 0.93, 1.85, 0.4), 'glass#8aa8b8', { double: true }); b.box(s * 0.62 - 0.22, 1.1, -2.2, s * 0.62 + 0.22, 1.45, 0.1, 'fabric#8a1c1c'); for (const z of [-2.3, 0.15]) b.beam(V(s * 0.9, 1.1, z), V(s * 0.9, 2.5, z), 0.07, 'metal#3a3a3e'); }
      b.quad(V(-0.82, 1.3, 1.37), V(0.82, 1.3, 1.37), V(0.82, 1.85, 1.37), V(-0.82, 1.85, 1.37), 'glass#8aa8b8');
      b.box(-1.0, 2.5, -2.4, 1.0, 2.58, 0.25, 'fabric#2a2320', { bottom: true });
    });
  });
  make('inscriptions', (b) => {
    // ancient drawings of camels, hunters and script pecked into a dark varnished wall
    rockFace(b, { x0: -11, x1: 11, y: -1, h: 13, depth: 0.7, back: 7, seed: 91, nu: 30, nv: 18, mat: 'plaster', color: rumColor(91, 30), ledge: 6, crack: 0.5, lean: 0.02, carve: (p) => { if (Math.abs(p.x) < 8 && p.y > 0.6 && p.y < 6.5) p.z = 1.3; return p; } });
    b.quad(V(-7.8, 0.8, 1.36), V(7.8, 0.8, 1.36), V(7.8, 6.2, 1.36), V(-7.8, 6.2, 1.36), 'plaster#6a3426');
    const k = 'paint#e8c8a0', line = (a, c, w = 0.09) => b.beam(a, c, w, k);
    const camel = (x, y, s) => { const P = (u, v) => V(x + u * s, y + v * s, 1.42); [[[-0.7, 0.9], [0.5, 0.9]], [[-0.7, 0.9], [-0.1, 1.45]], [[-0.1, 1.45], [0.5, 0.9]], [[0.5, 0.9], [0.95, 1.6]], [[0.95, 1.6], [1.25, 1.55]], [[-0.7, 0.9], [-0.8, 0]], [[-0.45, 0.9], [-0.4, 0]], [[0.25, 0.9], [0.2, 0]], [[0.5, 0.9], [0.6, 0]], [[-0.7, 0.9], [-0.95, 0.6]]].forEach(([a, c]) => line(P(...a), P(...c), 0.08 * s)); };
    camel(-6, 1.4, 1.3); camel(-3.1, 2.0, 1.0); camel(-0.6, 1.5, 0.85); camel(4.6, 3.4, 0.7);
    for (const [x, y] of [[2.0, 1.4], [3.2, 1.6]]) { line(V(x, y + 0.6, 1.42), V(x, y + 1.6, 1.42)); ball(b, x, y + 1.85, 1.38, 0.18, 0.18, 0.04, k); for (const s of [-1, 1]) { line(V(x, y + 0.6, 1.42), V(x + s * 0.4, y, 1.42)); line(V(x, y + 1.3, 1.42), V(x + s * 0.55, y + 1.0, 1.42)); } }
    const r = rng(92);
    for (let i = 0; i < 60; i++) { const x = -6.8 + (i % 20) * 0.34 + r() * 0.08, y = 5.4 - Math.floor(i / 20) * 0.5; line(V(x, y, 1.42), V(x + (r() - 0.5) * 0.28, y + r() * 0.34, 1.42), 0.05); }
  });
  make('spring', (b) => {
    for (const [x, z, s] of [[-3, -1, 2.6], [2.8, -1.5, 3.1], [0, -3, 3.8]]) crag(b, { x, y: -0.5, z, r: s, h: s * 1.7, seg: 16, rings: 10, seed: 95 + x, rough: 0.3, fluting: 0.1, mat: 'plaster', color: rumColor(95, 99), profile: (t) => 1.1 - t * t * 0.8 });
    b.box(-2.2, -0.3, 0.6, 2.2, 0.6, 1.8, 'stone#a8825c'); b.box(-2, 0.4, 0.75, 2, 0.56, 1.65, 'glass#4a8a8a');
    const r = rng(96);
    for (let i = 0; i < 130; i++) ball(b, (r() - 0.5) * 4.6, 0.7 + r() * 2.6 * r(), -0.3 + r() * 0.8, 0.11, 0.09, 0.07, `leaf${pick(r, ['#4a7a2a', '#6a9a34', '#3a6a24'])}`, { seg: 5, rings: 3 });
    b.sign(sg.spring, 4.6, 1.5, 1.6, { width: 2.8 }); for (const x of [3.4, 5.8]) b.beam(V(x, 0, 1.6), V(x, 1.3, 1.6), 0.08, 'wood#6a4a2c');
    beast(b, 'camel', { x: -4.4, z: 1.8, ry: 1.9, seed: 97, cloth: '#1c3a5a' });
  });
  make('shop', (b) => {
    const w = 'plaster#d8b48c';
    b.box(-4, -0.6, -3.6, 4, 3.4, 0, w);
    b.quad(V(-3, 0.05, 0.02), V(3, 0.05, 0.02), V(3, 2.6, 0.02), V(-3, 2.6, 0.02), 'shop');
    b.sign(sg.shop, 0, 3.05, 0.1, { width: 3.6 });
    awning(b, -3.6, 3.6, 2.75, 0.1, 1.7, 'fabric#7a2a1c', { drop: 0.35 });
    const r = rng(98);
    for (let i = 0; i < 4; i++) sack(b, r, -2.6 + i * 0.6, 0, 1.0, '#c8a878');
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id;
      // the great jebels stand apart, the valley floor running between them
      if (id !== 'village' && s % 190 === 40) for (const side of [-1, 1]) {
        const at = s + (side > 0 ? 0 : 95), d = side * (f.half + 92 + f.rnd() * 80), k = (f.rnd() * 3) | 0;
        f.put(`wr_massif${k}`, at, d, { face: 'road', y: f.groundY(at, d) - 2, rot: (f.rnd() - 0.5) * 0.7, scale: 0.8 + f.rnd() * 0.45 });
      }
      if (id === 'village' && s % 330 === 120) f.put('wr_massif1', s, -(f.half + 130), { face: 'road', y: -3, scale: 1.3 });
      if (id !== 'village' && s % 31 === 9) for (const side of [-1, 1]) { const d = side * (f.half + 16 + f.rnd() * 70); if (f.rnd() < 0.6 && f.free(s, d, 4)) f.put('wr_boulder', s, d, { y: f.groundY(s, d) - 0.2, rot: f.rnd() * 6, scale: 0.5 + f.rnd() * 1.1 }); }
      if (id === 'village' && s % 17 === 8) for (const side of [-1, 1]) {
        const d = side * (f.half + 9 + f.rnd() * 5);
        if (f.rnd() < 0.68 && f.free(s, d, 4)) { f.put(`wr_house${(f.rnd() * 3) | 0}`, s, d, { face: 'road', rot: (f.rnd() - 0.5) * 0.4, y: f.roadY(s) - 0.15 }); f.reserve(s - 5.5, s + 5.5, d - 4.5, d + 4.5); }
      }
    }
  };

  const events = {
    train(f) {
      const d = -(f.half + 16), m = liveMesh(f, parts, 'wr_train', f.at, d, f.roadY(f.at) - 0.1, f.heading(f.at));
      let z = 0;
      const base = m.position.clone(), h = f.heading(f.at);
      return { update: ({ dt }) => { z = Math.min(160, z + dt * 3); m.position.set(base.x + Math.sin(h) * z, base.y, base.z + Math.cos(h) * z); } };
    },
    station(f) { f.put('wr_station', f.at, f.half + 13, { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    camels: placer('wr')('camels', 9, 1),
    camels_far: (f) => { f.put('wr_camels', f.at, -(f.half + 17), { face: 'road', y: f.groundY(f.at, -(f.half + 17)), scale: 1.05 }); },
    caravan(f) { const d = f.params.d || 14; return floaters(f, parts, [['wr_caravan', 0, d, 0, 1.3]], { lift: 0.02 }); },
    visitor(f) { f.put('wr_visitor', f.at, f.half + 16, { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    mosque(f) { f.put('wr_mosque', f.at, -(f.half + 15), { face: 'road', y: f.roadY(f.at) - 0.2 }); },
    shop: placer('wr')('shop', 6.5, 1),
    pickups: (f) => { const d = -(f.half + 8); f.put('wr_pickups', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    // turned a shoulder to on-coming traffic, so the seven buttresses show on the way in
    pillars(f) { const d = f.half + 96; f.put('wr_pillars', f.at + 70, d, { face: 'road', rot: 0.65, y: f.groundY(f.at + 70, d) - 2 }); },
    spring: (f) => { const d = f.half + 10; f.put('wr_spring', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    inscriptions: (f) => { const d = -(f.half + 13); f.put('wr_inscriptions', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 0.2 }); },
    rockbridge: (f) => { const d = f.params.d || 36; f.put('wr_bridge', f.at, d, { face: 'road', rot: 0.75 * Math.sign(d), y: f.groundY(f.at, d) }); },
    goats: (f) => { const d = -(f.half + 12); f.put('wr_goats', f.at, d, { face: 'road', y: f.groundY(f.at, d) }); },
    tents: (f) => { const d = (f.params.side || 1) * (f.half + 15); f.put('wr_tents', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 0.03 }); },
    camp: (f) => { const d = -(f.half + 20); f.put('wr_camp', f.at, d, { face: 'road', y: f.groundY(f.at, d) - 0.03 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // ring after ring of flat-topped sandstone, each paler with distance
      for (const [r0, r1, h, haze, order, seed] of [[620, 840, 120, 0.14, -20, 3], [1100, 1420, 190, 0.34, -25, 8], [1900, 2500, 300, 0.55, -32, 13]]) {
        b.range({ r0, r1, na: 1080, nr: 26, height: (x, z, th, t) => {
          const block = b.step(0.02, 0.14, b.fbm(x / (260 + seed * 12) + seed, z / (260 + seed * 12)));
          const tier = 0.62 + 0.38 * b.step(0.14, 0.34, b.fbm(x / 190 + seed, z / 190));
          return b.crest(t, x, z) * b.sunGap(th, 0.34) * h * (0.02 + 0.98 * block * tier) * (0.84 + 0.22 * b.ridged(x / 30, z / 30));
        } }, { rock: '#a85a3a', rock2: '#c88460', veg: '#b87048', vegLine: 6, vegAmt: 0.3, strata: 0.5, haze, bump: 1.6, mist: 0.3 }, order);
      }
    },
    setNight() {},
  };
}

const RUM_SAND = dunes({ height: 3.2, length: 70, from: 20 });

const WADIRUM = {
  id: 'jo-wadirum', country: 'Jordan', name: 'Wadi Rum', flag: '🇯🇴', continent: 'middle-east', leftHand: false,
  blurb: 'Sa mạc cát đỏ giữa những núi sa thạch dựng đứng, lều Bedouin và đoàn lạc đà lúc hoàng hôn',
  kind: ['desert', 'canyon'], season: 'spring',
  road: { lanes: 2, laneWidth: 3.2, shoulder: 0.5, surface: 'asphalt', bend: 0.65, markings: { centre: 'dashed-white', edge: 'white' }, height: (s) => 3 + 1.2 * Math.sin(s / 420) },
  times: { sunset: 6, dawn: 4, day: 2, night: 2 },
  weather: { clear: 9, overcast: 0.5, rain: 0.1, storm: 0.2, snow: 0, fog: 0.2 },
  air: { tint: '#e0a880', mix: 0.12, near: 280, far: 1700 },
  life: [],
  traffic: {
    density: 0.18,
    mix: { pickup: 5, suv: 3, sedan: 1.5, minivan: 1, bus: 0.5, boxtruck: 0.4 },
  },
  people: { density: 0.25, dress: ['áo thobe dài và khăn shemagh đỏ trắng', 'abaya đen', 'đồ du khách quấn khăn'], activities: ['pha cà phê trên than', 'dắt lạc đà', 'chăn dê', 'lái xe bán tải chở khách'] },
  signs: { style: 'vienna', lang: 'ar', name: 'وادي رم', alt: 'Wadi Rum', board: { bg: '#6a3a18' } },
  authentic: {
    train: 'Đầu máy hơi nước của đường sắt Hejaz thời Ottoman, ga gần Wadi Rum',
    station: 'Nhà ga đá của tuyến Hejaz',
    camels: 'Lạc đà một bướu của người Bedouin với yên phủ vải dệt đỏ',
    camels_far: 'Lạc đà nghỉ trên cát',
    caravan: 'Đoàn lạc đà chở khách đi qua thung lũng',
    visitor: 'Trung tâm du khách đá ở cửa khu bảo tồn Wadi Rum',
    mosque: 'Thánh đường nhỏ của làng Rum',
    shop: 'Tiệm tạp hóa làng Rum',
    pickups: 'Xe bán tải 4x4 gắn ghế thùng chở khách dạo sa mạc',
    pillars: 'Bảy Cột Trụ Trí Tuệ, khối núi đặt theo tên cuốn sách của T. E. Lawrence',
    spring: 'Suối Lawrence dưới chân núi, nơi lạc đà uống nước',
    inscriptions: 'Hình khắc đá Thamud và Nabataean ở hẻm Khazali',
    rockbridge: 'Cầu đá tự nhiên Um Fruth',
    goats: 'Đàn dê đen do phụ nữ Bedouin chăn',
    tents: 'Lều bayt al-shaar dệt lông dê và bếp cà phê dallah',
    camp: 'Trại nghỉ lều vòm và đèn lồng giữa cát',
    meteors: 'Trời đêm Wadi Rum nổi tiếng trong vắt, đầy sao và sao băng',
    birds: 'Chim lượn quanh vách núi',
  },
  route: {
    length: 6000, limit: 50,
    zones: [{ from: 0, limit: 50 }, { from: 1100, limit: 30 }, { from: 2100, limit: 50 }, { from: 4800, limit: 40 }],
    blend: 110,
    segments: [
      { at: 0, id: 'station', name: 'Ga đường sắt Hejaz', pavement: 0, verge: 2,
        terrain: sides(flat({ drop: 0.15, rough: 0.12 }), RUM_SAND),
        ground: { verge: ['sand', [1.12, 0.78, 0.56]], land: ['sand', [1.2, 0.76, 0.52]] },
        plants: [
          { kind: 'wr_broom', per100: 10, d: [8, 60], side: 'right', scale: [0.5, 1.1] },
          { kind: 'wr_tuft', per100: 40, d: [5, 40], scale: [0.6, 1.2], bias: 1 },
          { kind: 'wr_acacia', per100: 1.4, d: [24, 70], side: 'right', scale: [0.8, 1.2] },
        ] },
      { at: 1100, id: 'village', name: 'Làng Rum dưới chân núi', pavement: 1.6, kerb: '#c8a080', verge: 2,
        terrain: sides(flat({ drop: 0.1, rough: 0.1 })),
        ground: { pave: ['soil', [1.2, 0.88, 0.66]], verge: ['sand', [1.1, 0.78, 0.56]], land: ['sand', [1.14, 0.78, 0.55]] },
        plants: [
          { kind: 'wr_acacia', per100: 3, d: [6, 9], scale: [0.6, 0.9] },
          { kind: 'palm', per100: 3, d: [18, 40], h: [5, 8] },
          { kind: 'wr_tuft', per100: 20, d: [6, 40], scale: [0.6, 1] },
        ] },
      { at: 2100, id: 'valley', name: 'Thung lũng đỏ', pavement: 0, verge: 2,
        terrain: sides(RUM_SAND),
        ground: { verge: ['sand', [1.18, 0.74, 0.5]], land: ['sand', [1.28, 0.72, 0.46]] },
        plants: [
          { kind: 'wr_broom', per100: 9, d: [7, 70], scale: [0.5, 1.2] },
          { kind: 'wr_tuft', per100: 34, d: [5, 50], scale: [0.6, 1.3], bias: 1 },
          { kind: 'wr_acacia', per100: 1.2, d: [14, 80], scale: [0.8, 1.3] },
        ] },
      { at: 3500, id: 'bridge', name: 'Cầu đá và cát vàng', pavement: 0, verge: 2,
        terrain: sides(dunes({ height: 2, length: 90, from: 16 })),
        ground: { verge: ['sand', [1.2, 0.86, 0.6]], land: ['sand', [1.28, 0.9, 0.6]] },
        plants: [
          { kind: 'wr_broom', per100: 12, d: [7, 60], scale: [0.5, 1.1] },
          { kind: 'wr_tuft', per100: 30, d: [5, 40], scale: [0.6, 1.2], bias: 1 },
          { kind: 'wr_acacia', per100: 1.6, d: [12, 60], scale: [0.8, 1.3] },
        ] },
      { at: 4700, id: 'camps', name: 'Trại Bedouin lúc chiều tà', pavement: 0, verge: 2,
        terrain: sides(dunes({ height: 3.6, length: 80, from: 30 })),
        ground: { verge: ['sand', [1.18, 0.72, 0.48]], land: ['sand', [1.26, 0.68, 0.44]] },
        plants: [
          { kind: 'wr_broom', per100: 7, d: [8, 60], scale: [0.5, 1] },
          { kind: 'wr_tuft', per100: 24, d: [5, 50], scale: [0.6, 1.2], bias: 1 },
          { kind: 'wr_acacia', per100: 1, d: [30, 70], scale: [0.8, 1.2] },
        ] },
    ],
    events: [
      { at: 110, span: 40, kind: 'train', name: 'Tàu hơi nước Hejaz', lead: 700, trail: 300, clear: [[-24, -10]] },
      { at: 260, span: 20, kind: 'station', name: 'Ga đá giữa sa mạc', lead: 600, clear: [3, 26] },
      { at: 450, span: 14, kind: 'camels', name: 'Lạc đà chờ khách', clear: [3, 18] },
      { at: 640, span: 24, kind: 'caravan', name: 'Đoàn lạc đà', lead: 500, params: { d: -15 } },
      { at: 820, span: 14, kind: 'pickups', name: 'Xe bán tải sa mạc', clear: [[-16, -3]] },
      { at: 1010, kind: 'birds', name: 'Chim ưng trên cao', lead: 500, params: { d: 36, height: 26, count: 2, color: '#3a2a1c', size: 1.6 } },
      { at: 1180, span: 26, kind: 'visitor', name: 'Trung tâm du khách', lead: 600, clear: [3, 30] },
      { at: 1360, span: 10, kind: 'shop', name: 'Tiệm tạp hóa làng Rum', clear: [3, 12] },
      { at: 1540, span: 16, kind: 'mosque', name: 'Thánh đường làng Rum', lead: 600, clear: [[-28, -3]] },
      { at: 1720, span: 14, kind: 'pickups', name: 'Bến xe 4x4', clear: [[-16, -3]] },
      { at: 1900, span: 14, kind: 'goats', name: 'Đàn dê về làng', clear: [[-20, -3]] },
      { at: 2060, span: 14, kind: 'camels', name: 'Lạc đà rời làng', clear: [3, 18] },
      { at: 2300, span: 80, kind: 'pillars', name: 'Bảy Cột Trụ Trí Tuệ', lead: 1200, trail: 320, clear: [[50, 140]] },
      { at: 2460, span: 14, kind: 'spring', name: 'Suối Lawrence', clear: [3, 18] },
      { at: 2640, span: 30, kind: 'caravan', name: 'Đoàn lạc đà trong thung lũng', lead: 500, params: { d: 13 } },
      { at: 2830, span: 24, kind: 'inscriptions', name: 'Hình khắc đá cổ Khazali', clear: [[-24, -3]] },
      { at: 3020, span: 24, kind: 'tents', name: 'Lều lông dê mời cà phê', clear: [3, 34], params: { side: 1 } },
      { at: 3200, kind: 'birds', name: 'Chim lượn vách đá', params: { d: -50, count: 12, height: 24, color: '#2a2420', size: 1 } },
      { at: 3380, span: 14, kind: 'camels_far', name: 'Lạc đà trên cát đỏ', clear: [[-26, -8]] },
      { at: 3600, span: 14, kind: 'goats', name: 'Người chăn dê', clear: [[-20, -3]] },
      { at: 3850, span: 40, kind: 'rockbridge', name: 'Cầu đá Um Fruth', lead: 800, trail: 200, clear: [[18, 62]] },
      { at: 4040, span: 14, kind: 'pickups', name: 'Khách leo cầu đá', clear: [[-16, -3]] },
      { at: 4220, span: 30, kind: 'caravan', name: 'Bóng lạc đà dài', lead: 500, params: { d: -14 } },
      { at: 4400, span: 14, kind: 'spring', name: 'Vũng nước dưới đá', clear: [3, 18] },
      { at: 4580, span: 14, kind: 'camels', name: 'Lạc đà nằm nghỉ', clear: [3, 18] },
      { at: 4800, span: 26, kind: 'tents', name: 'Trại Bedouin', clear: [[-34, -3]], params: { side: -1 } },
      { at: 4980, span: 30, kind: 'camp', name: 'Lều vòm và đèn lồng', clear: [[-34, -3]] },
      { at: 5180, span: 26, kind: 'tents', name: 'Bếp lửa chiều', clear: [3, 34], params: { side: 1 } },
      { at: 5360, span: 40, kind: 'rockbridge', name: 'Vòm đá lúc hoàng hôn', lead: 800, clear: [[-62, -18]], params: { d: -42 } },
      { at: 5540, span: 30, kind: 'caravan', name: 'Đoàn lạc đà cuối ngày', lead: 500, params: { d: 16 } },
      { at: 5720, span: 30, kind: 'camp', name: 'Trại đêm', clear: [[-34, -3]] },
      { at: 5800, kind: 'meteors', name: 'Sao băng trên sa mạc', lead: 600 },
      { at: 5900, span: 14, kind: 'camels_far', name: 'Lạc đà dưới trời sao', clear: [[-26, -8]] },
    ],
  },
  init: rumInit,
};
