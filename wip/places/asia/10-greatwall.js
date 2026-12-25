
/* ################################ VẠN LÝ TRƯỜNG THÀNH: Mộ Điền Dục, mùa thu ################################ */
const lin = (pts, x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts[pts.length - 1][1];
};
const curve = (pts, x, k = 50) => (lin(pts, x - k) + 2 * lin(pts, x) + lin(pts, x + k)) / 4;

// where the Wall runs (metres beside the road) and how high its ridge stands above the road
const GW_PATH = [[-200, 205], [0, 200], [900, 170], [1400, 128], [2000, 86], [2700, 74], [3150, 72], [3700, 64], [4050, 24], [4250, 15.5], [4750, 15.5], [4950, 21], [5110, 23], [5180, 14], [5200, 0], [5220, -14], [5300, -34], [5450, -58], [5750, -92], [6150, -125], [6600, -145]];
const GW_RIDGE = [[0, 62], [900, 62], [1400, 55], [2000, 44], [2700, 35], [3700, 30], [4000, 8], [4200, 4], [4750, 4], [5000, 6], [5200, 8], [5350, 24], [5600, 42], [6200, 56], [6600, 56]];
const gwWallD = (s) => curve(GW_PATH, s, 14);
const gwRidge = (s) => curve(GW_RIDGE, s, 80);
const GW_LAKE = 0;
const gwRoad = (s) => 8.5 + 8.5 * smooth(3850, 4750, s) - 6 * smooth(5350, 6400, s) - 2.5 * (smooth(2200, 2750, s) - smooth(3600, 4050, s)) + 0.5 * Math.sin(s / 95);
const gwLakeness = (s) => smooth(2480, 2760, s) * (1 - smooth(3620, 3900, s));
function gwTerrain(s, d, ry) {
  const a = Math.abs(d), side = d < 0 ? -1 : 1;
  let h = ry - 0.45 + smooth(9, 34, a) * 2.6 * fbm(s / 55, d / 55);
  h += smooth(65, 300, a) * (34 + 74 * ridged(s / 310 + side * 3.1, a / 240));
  const wd = gwWallD(s), H = gwRidge(s), width = 17 + H * 0.78, u = (d - wd) / width;
  h = Math.max(h, ry - 0.5 + H * Math.exp(-u * u) * (1 + 0.07 * fbm(s / 24, d / 24)) + 1.4 * fbm(s / 13, d / 13) * smooth(11, 26, a));
  // the pass: steep shoulders pinch the road at the gate
  h += 16 * smooth(13, 60, a) * Math.exp(-(((s - 5200) / 90) ** 2));
  const lake = d < 0 ? gwLakeness(s) : 0;
  if (lake > 0) {
    const shore = 9 + 5 * fbm(s / 60, 3);
    let y = lerp(ry - 0.4, GW_LAKE - 1.2, smooth(shore, shore + 11, a));
    y = lerp(y, GW_LAKE - 6, smooth(shore + 14, shore + 34, a));
    y = lerp(y, GW_LAKE + 2 + 70 * smooth(215, 420, a) * (0.4 + ridged(s / 200 + 9, a / 170)), smooth(150 + 25 * fbm(s / 120), 215, a));
    h = lerp(h, y, lake);
  }
  // a brook under the little stone bridge
  if (d < -7 && Math.abs(s - 2262) < 11) h -= 2.6 * (1 - smooth(4, 10, Math.abs(s - 2262))) * smooth(7, 10, a);
  return h;
}
const GW_GROUND = {
  verge: ['soil', [1.12, 0.98, 0.74]], land: ['meadow', [1.12, 0.98, 0.58]], shore: ['soil', [0.82, 0.74, 0.58]],
  rock: { above: 40, tint: [1.02, 0.98, 0.9] },
  at: (s, d, y, ry) => (y > ry + 7 && terrain.hash(Math.floor(s / 17) * 3.7 + Math.floor(d / 19) * 11.3) < 0.45 ? ['soil', [0.9, 0.72, 0.42]] : null),
};

const GW_LEAF = (c) => ({ l: 'leaf', c, tint: true });
const GW_TONES = [GW_LEAF('#ffffff'), GW_LEAF('#d8d4cc'), GW_LEAF('#a8a29a')];
const GW_AUTUMN = ['#c8371c', '#e0651c', '#eaa41e', '#d8bc34', '#a8401e', '#8a9a34', '#5e7a30', '#b05a20'];

// a far-off knot of forest: a dozen crowns in one piece
function gwGrove(b, rnd) {
  for (let i = 0; i < 11; i++) {
    const x = (rnd() - 0.5) * 22, z = (rnd() - 0.5) * 22, r = 2.2 + rnd() * 2.4;
    leaves(b, rnd, x, r * 0.75, z, r, r * 0.95, r, 17, r * 0.85, GW_TONES, { shell: 0.6 });
  }
}
function gwPineGrove(b, rnd) {
  for (let i = 0; i < 10; i++) {
    const x = (rnd() - 0.5) * 20, z = (rnd() - 0.5) * 20, h = 5 + rnd() * 4, w = 1.8 + rnd();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU, c = ((k + 1) / 7) * TAU, n = V(Math.cos(a + 0.45), 0.55, Math.sin(a + 0.45)).normalize();
      card(b, V(x + Math.cos(a) * w, 0.6, z + Math.sin(a) * w), V(x + Math.cos(c) * w, 0.6, z + Math.sin(c) * w), V(x, h, z), k % 2 ? 'leaf#33502a' : 'leaf#27421f', n);
    }
  }
}
// persimmon in late autumn: dark crooked boughs, few leaves, hung with orange fruit
function gwPersimmon(b, rnd) {
  const branch = (p, dir, len, r, depth) => {
    const q = p.clone().addScaledVector(dir, len);
    limb(b, p, q, r, r * 0.68, 'bark#5a4a3c', depth ? 6 : 4);
    if (depth === 0) {
      for (let i = 0; i < 3; i++) {
        const at = p.clone().lerp(q, 0.3 + rnd() * 0.7).add(V((rnd() - 0.5) * 0.55, -0.1 - rnd() * 0.15, (rnd() - 0.5) * 0.55));
        ball(b, at.x, at.y, at.z, 0.095, i % 3 ? 'paint#f2841c' : 'paint#e85a14', { seg: 5, steps: 3, sy: 0.82 });
      }
      if (rnd() < 0.55) leaves(b, rnd, q.x, q.y, q.z, 0.4, 0.3, 0.4, 6, 0.2, ['leaf#b8721e', 'leaf#9a4a16', 'leaf#7a5a22']);
      return;
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + rnd() * 2;
      branch(q, dir.clone().multiplyScalar(0.55).add(V(Math.cos(a) * 0.8, 0.35 + rnd() * 0.3, Math.sin(a) * 0.8)).normalize(), len * 0.76, r * 0.66, depth - 1);
    }
  };
  branch(V(0, -0.2, 0), V(0.05, 1, 0).normalize(), 1.6, 0.2, 3);
}
// bundles of yellow corn drying on a rack, the autumn sight of north-China yards
function gwCornRack(b, rnd) {
  for (const x of [-1.5, 0, 1.5]) b.beam(V(x, 0, 0), V(x, 1.75, 0), 0.09, 'wood#7a5a3a');
  for (const y of [0.55, 1.1, 1.65]) {
    b.beam(V(-1.6, y, 0), V(1.6, y, 0), 0.07, 'wood#7a5a3a');
    for (let x = -1.45; x < 1.45; x += 0.11) {
      const z = (rnd() < 0.5 ? -1 : 1) * 0.08, len = 0.26 + rnd() * 0.08;
      limb(b, V(x, y, z), V(x + (rnd() - 0.5) * 0.06, y - len, z * 1.5), 0.045, 0.028, rnd() < 0.7 ? 'paint#e8ae22' : 'paint#f0c63c', 5);
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = -1 + rnd() * 2, z = 0.55 + rnd() * 0.7, y = 0.07 + rnd() * 0.1;
    limb(b, V(x, y, z), V(x + 0.26, y + 0.02, z + (rnd() - 0.5) * 0.2), 0.045, 0.03, 'paint#e4a81e', 5);
  }
}
// grey-brick courtyard house of the Beijing hills: low, tiled, red door with New-Year couplets left up
function gwHouse(b, v, { board, couplet, fu }) {
  const w = [10.5, 8.6, 9.4][v], d = 5.6, h = 2.95, brick = ['stone#b2aca2', 'stone#c0b8ac', 'stone#a6a49e'][v];
  b.box(-w / 2 - 0.15, -1.5, -d / 2 - 0.15, w / 2 + 0.15, 0.35, d / 2 + 0.15, 'stone#8d867a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.35, z: d / 2, floors: 1, fh: h, bays: 3, wall: brick, win: 'lattice#8a3022', ww: 0.66, wh: 0.52, frame: 'wood#6a2418', door: 1, doorFill: 'door#b8281c', cornice: false });
  sidesAndBack(b, w, d, h, brick, { y0: 0.35 });
  // gable ends and back carry their own small barred windows and a stone plinth
  for (const s of [-1, 1]) b.at((s * w) / 2, 0, 0, (s * Math.PI) / 2, () => {
    b.quad(V(-0.6, 1.5, 0.03), V(0.6, 1.5, 0.03), V(0.6, 2.45, 0.03), V(-0.6, 2.45, 0.03), 'lattice#7a3a22');
    b.box(-0.72, 1.38, 0, 0.72, 1.5, 0.12, 'stone#c8c2b4').box(-0.72, 2.45, 0, 0.72, 2.56, 0.12, 'stone#c8c2b4');
    b.box(-d / 2, 0.35, 0, d / 2, 1.0, 0.08, 'stone#8d867a');
  });
  b.at(0, 0, -d / 2, Math.PI, () => { for (const x of [-w / 4, w / 4]) b.quad(V(x - 0.5, 1.6, 0.03), V(x + 0.5, 1.6, 0.03), V(x + 0.5, 2.4, 0.03), V(x - 0.5, 2.4, 0.03), 'lattice#6a3020'); });
  // the little roofed gate of the yard
  for (const x of [-1.3, 1.3]) b.box(x - 0.28, -1, d / 2 + 2.5, x + 0.28, 2.5, d / 2 + 3.05, brick);
  eastRoof(b, 0, 2.5, d / 2 + 2.78, 3.2, 0.9, 0.7, { tile: 'darktile#80807a', over: 0.4, lift: 0.25, rafters: null, under: 'wood#5a3020' });
  b.box(-1.02, 2.2, d / 2 + 2.62, 1.02, 2.5, d / 2 + 2.92, 'wood#8a2418');
  b.sign(couplet, -1.02, 1.6, d / 2 + 0.02, { width: 0.26, back: false }).sign(couplet, 1.02, 1.6, d / 2 + 0.02, { width: 0.26, back: false });
  b.sign(fu, 0, 3.0, d / 2 + 0.02, { width: 0.5, back: false });
  b.gable(0, h + 0.35, 0, w, d, 1.55, 'darktile#8a8a86', { over: 0.55, wall: brick, under: 'wood#6a3a24' });
  for (let x = -w / 2 + 0.3; x <= w / 2 - 0.2; x += 0.42) b.beam(V(x, h + 0.3, d / 2), V(x, h + 0.02, d / 2 + 0.5), 0.07, 'wood#5a3020');
  for (const s of [-1, 1]) b.beam(V(s * w / 2 * 1.04, h + 1.92, 0), V(s * (w / 2 + 0.55), h + 2.25, 0), 0.16, 'darktile#6e6e6a');
  // lanterns by the door and the yard wall with its own little tiled coping
  for (const s of [-1, 1]) {
    ball(b, s * 0.95, 2.62, d / 2 + 0.35, 0.2, { l: 'fabric', c: '#d8231a', glow: 1.2 }, { seg: 10, steps: 6, sy: 0.82 });
    b.beam(V(s * 0.95, 2.77, d / 2 + 0.35), V(s * 0.95, 3.05, d / 2 + 0.1), 0.02, 'metal#3a3a3a').beam(V(s * 0.95, 2.45, d / 2 + 0.35), V(s * 0.95, 2.25, d / 2 + 0.35), 0.05, 'fabric#d8a02a');
  }
  for (const s of [-1, 1]) {
    b.box(s * 1.55, -1.2, d / 2 + 2.6, s * (w / 2 + 0.6), 1.5, d / 2 + 2.95, brick);
    b.box(s * 1.55, 1.5, d / 2 + 2.52, s * (w / 2 + 0.66), 1.66, d / 2 + 3.03, 'darktile#77746e');
  }
  if (board) b.sign(board, -w / 2 + 1.5, 2.95, d / 2 + 0.06, { width: 2.1, back: true, edge: 'wood#4a2418' });
}
// stone memorial archway (pailou) with three bays and tiled caps
function gwPaifang(b, sign) {
  for (const x of [-7.2, -4.4, 4.4, 7.2]) {
    const tall = Math.abs(x) < 5 ? 7 : 5.2;
    b.box(x - 0.34, -1, -0.34, x + 0.34, tall, 0.34, 'stone#c6c0b2');
    b.box(x - 0.6, -1, -0.65, x + 0.6, 0.75, 0.65, 'stone#a8a294');
    b.lathe(x, 0.75, 0.5, [[0.3, 0], [0.34, 0.22], [0.22, 0.44], [0.001, 0.5]], 'stone#b4aea0', { seg: 10 });
  }
  b.box(-4.4, 5.3, -0.22, 4.4, 5.75, 0.22, 'stone#c6c0b2').box(-4.4, 6.55, -0.22, 4.4, 6.95, 0.22, 'stone#c6c0b2');
  eastRoof(b, 0, 7.15, 0, 7.2, 0.9, 0.85, { tile: 'darktile#8a8a86', over: 0.55, lift: 0.42, rafters: null, under: 'stone#9a9488' });
  for (const s of [-1, 1]) {
    b.box(s * 4.4, 4.0, -0.18, s * 7.2, 4.4, 0.18, 'stone#c6c0b2').box(s * 4.4, 4.75, -0.18, s * 7.2, 5.1, 0.18, 'stone#c6c0b2');
    eastRoof(b, s * 5.8, 5.3, 0, 2.4, 0.7, 0.6, { tile: 'darktile#8a8a86', over: 0.4, lift: 0.3, rafters: null, under: 'stone#9a9488' });
  }
  b.sign(sign, 0, 6.15, 0.24, { width: 4.4, back: false }).at(0, 0, 0, Math.PI, () => b.sign(sign, 0, 6.15, 0.24, { width: 4.4, back: false }));
}
// a red-columned hexagonal pavilion with a curved tiled roof
function gwPavilion(b, { tile = 'darktile#7c7e7a', col = 'wood#9a2a1c', base = 'stone#b4ac9c' } = {}) {
  b.cyl(0, -2.5, 0, 3.3, 3.3, 2.95, base, { seg: 6 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6, c = ((i + 1) / 6) * TAU + Math.PI / 6;
    const P = (r, ang, y) => V(Math.sin(ang) * r, y, Math.cos(ang) * r);
    b.cyl(Math.sin(a) * 2.6, 0.45, Math.cos(a) * 2.6, 0.13, 0.12, 2.9, col, { seg: 8 });
    if (i !== 0) { b.beam(P(2.6, a, 1.05), P(2.6, c, 1.05), 0.1, col); b.beam(P(2.6, a, 0.7), P(2.6, c, 0.7), 0.06, col); }
    b.beam(P(2.6, a, 3.05), P(2.6, c, 3.05), 0.22, 'wood#2f5a6a').beam(P(2.6, a, 2.78), P(2.6, c, 2.78), 0.08, 'wood#c9a23a');
    // roof sector: concave, upturned at the corners
    const ring = (t, mid) => {
      const r = 4.0 * (1 - t) + 0.08, y = 3.25 + 2.1 * Math.pow(t, 1.35) + (mid ? 0 : 0.55 * Math.pow(1 - t, 3));
      return mid ? P(r * 0.93, (a + c) / 2, y) : null;
    };
    for (let k = 0; k < 5; k++) {
      const t0 = k / 5, t1 = (k + 1) / 5;
      const e = (t, ang) => P(4.0 * (1 - t) + 0.08, ang, 3.25 + 2.1 * Math.pow(t, 1.35) + 0.55 * Math.pow(1 - t, 3));
      b.quad(e(t0, a), ring(t0, true), ring(t1, true), e(t1, a), tile, { double: true });
      b.quad(ring(t0, true), e(t0, c), e(t1, c), ring(t1, true), tile, { double: true });
      b.beam(e(t0, a), e(t1, a), 0.16, 'darktile#5c5e5a');
    }
  }
  ball(b, 0, 5.55, 0, 0.24, 'paint#c9a23a', { seg: 9, steps: 6 });
  b.cyl(0, 5.7, 0, 0.06, 0.01, 0.45, 'paint#c9a23a', { seg: 6 });
}
// a Ming watchtower; y = 0 is the walkway, the front (+z) faces outwards
function gwTower(b, house) {
  const brick = 'stone#aca698', dark = 'paint#211d18';
  b.box(-5.2, -16, -4.7, 5.2, 0.25, 4.7, brick);
  b.box(-5.35, -0.15, -4.85, 5.35, 0.15, 4.85, 'stone#c2bcae');
  b.box(-4.6, 0.25, -4.1, 4.6, 4.9, 4.1, brick);
  const arch = (x, y, w, h) => {
    b.quad(V(x - w / 2, y, 0.02), V(x + w / 2, y, 0.02), V(x + w / 2, y + h, 0.02), V(x - w / 2, y + h, 0.02), dark);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI, c = ((i + 1) / 6) * Math.PI;
      b.tri(V(x, y + h, 0.02), V(x + Math.cos(a) * w / 2, y + h + Math.sin(a) * w / 2, 0.02), V(x + Math.cos(c) * w / 2, y + h + Math.sin(c) * w / 2, 0.02), dark);
      b.beam(V(x + Math.cos(a) * (w / 2 + 0.09), y + h + Math.sin(a) * (w / 2 + 0.09), 0.05), V(x + Math.cos(c) * (w / 2 + 0.09), y + h + Math.sin(c) * (w / 2 + 0.09), 0.05), 0.17, 'stone#c9c3b4');
    }
  };
  for (const [ry, half, xs] of [[0, 4.1, [-2.7, 0, 2.7]], [Math.PI, 4.1, [-2.7, 0, 2.7]], [Math.PI / 2, 4.6, [-1.7, 1.7]], [-Math.PI / 2, 4.6, [-1.7, 1.7]]]) {
    b.at(0, 0, 0, ry, () => b.at(0, 0, half, 0, () => xs.forEach((x, i) => arch(x, i === 1 && xs.length === 3 ? 0.5 : 1.7, i === 1 && xs.length === 3 ? 1.1 : 0.9, i === 1 && xs.length === 3 ? 1.6 : 1.0))));
  }
  b.box(-4.85, 4.9, -4.35, 4.85, 5.2, 4.35, 'stone#c2bcae').box(-4.6, 5.2, -4.1, 4.6, 5.55, 4.1, brick);
  for (let x = -4.6; x < 4.5; x += 1.55) for (const z of [-4.1, 3.65]) b.box(x, 5.55, z, x + 1.0, 6.5, z + 0.45, brick);
  for (let z = -3.2; z < 3.0; z += 1.55) for (const x of [-4.6, 4.15]) b.box(x, 5.55, z, x + 0.45, 6.5, z + 1.0, brick);
  if (house) {
    b.box(-2.6, 5.4, -2.2, 2.6, 7.5, 2.2, brick);
    for (const s of [-1, 1]) b.at(0, 0, s * 2.21, s > 0 ? 0 : Math.PI, () => { arch(-1.2, 5.9, 0.7, 0.8); arch(1.2, 5.9, 0.7, 0.8); });
    eastRoof(b, 0, 7.5, 0, 5.2, 4.4, 1.7, { tile: 'darktile#85857f', over: 0.7, lift: 0.4, rafters: null, under: 'stone#8a8478' });
  }
}
// the Wall itself: tapered masonry, paved walk, low inner parapet, crenellated outer one
function gwWallRun(b, pts, { H = 6.2, merlons = true, close = false } = {}) {
  const stone = 'stone#ada697', foot = 'stone#8e877a', cope = 'stone#c4beb0', walk = 'paving#b9b1a0';
  const frame = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)].c, c = pts[Math.min(pts.length - 1, i + 1)].c;
    const t = V(c.x - a.x, 0, c.z - a.z).normalize(), n = V(-t.z, 0, t.x);
    if (n.x * pts[i].out < 0) n.negate();
    return { ...p, n, t };
  });
  const P = (f, across, y) => V(f.c.x + f.n.x * across, y, f.c.z + f.n.z * across);
  // one face of a band between two cross-sections, facing sign * n
  const band = (p, q, a0, y0p, y0q, a1, y1p, y1q, mat, sign) => {
    if (sign > 0) b.quad(P(p, a0, y0p), P(q, a0, y0q), P(q, a1, y1q), P(p, a1, y1p), mat, { double: true });
    else b.quad(P(q, a0, y0q), P(p, a0, y0p), P(p, a1, y1p), P(q, a1, y1q), mat, { double: true });
  };
  for (let i = 0; i < frame.length - 1; i++) {
    const p = frame[i], q = frame[i + 1], tp = p.g + H, tq = q.g + H;
    for (const s of [-1, 1]) {
      const wb = s * 3.25, wm = s * 3.0, wt = s * 2.6;
      band(p, q, wb, p.g - 3.5, q.g - 3.5, wm, p.g + 1.5, q.g + 1.5, foot, s);
      band(p, q, wm, p.g + 1.5, q.g + 1.5, wt, tp, tq, stone, s);
      // string course under the parapet
      band(p, q, wt + s * 0.16, tp - 0.12, tq - 0.12, wt + s * 0.16, tp + 0.1, tq + 0.1, cope, s);
    }
    b.quad(P(p, -2.6, tp), P(q, -2.6, tq), P(q, 2.6, tq), P(p, 2.6, tp), walk, { double: true });
    for (const [s, h] of [[-1, 1.05], [1, merlons ? 0.95 : 1.05]]) {
      band(p, q, s * 2.6, tp, tq, s * 2.6, tp + h, tq + h, stone, s);
      band(p, q, s * 2.18, tp, tq, s * 2.18, tp + h, tq + h, stone, -s);
      b.quad(P(p, s * 2.14, tp + h), P(q, s * 2.14, tq + h), P(q, s * 2.66, tq + h), P(p, s * 2.66, tp + h), cope, { double: true });
    }
    if (merlons) {
      const len = Math.hypot(q.c.x - p.c.x, q.c.z - p.c.z), count = Math.max(1, Math.round(len / 1.7));
      for (let k = 0; k < count; k++) {
        const u0 = (k + 0.12) / count, u1 = (k + 0.74) / count;
        const at = (u) => ({ c: p.c.clone().lerp(q.c, u), n: p.n.clone().lerp(q.n, u), g: lerp(p.g, q.g, u) });
        const m = at(u0), o = at(u1), mt = m.g + H + 0.95, ot = o.g + H + 0.95;
        band(m, o, 2.6, mt, ot, 2.6, mt + 0.75, ot + 0.75, stone, 1);
        band(m, o, 2.2, mt, ot, 2.2, mt + 0.75, ot + 0.75, stone, -1);
        b.quad(P(m, 2.16, mt + 0.78), P(o, 2.16, ot + 0.78), P(o, 2.66, ot + 0.78), P(m, 2.66, mt + 0.78), cope, { double: true });
        for (const [e, et] of [[m, mt], [o, ot]]) b.quad(P(e, 2.2, et), P(e, 2.6, et), P(e, 2.6, et + 0.75), P(e, 2.2, et + 0.75), stone, { double: true });
      }
    }
    if (close) {
      // loopholes and stone water spouts on the face beside the road
      const at = { c: p.c.clone().lerp(q.c, 0.5), n: p.n, g: lerp(p.g, q.g, 0.5) };
      const u = at.g + H - 1.15, face = -2.72;
      b.quad(P(at, face - 0.03, u - 0.25), P({ ...at, c: at.c.clone().addScaledVector(p.t, 0.22) }, face - 0.03, u - 0.25), P({ ...at, c: at.c.clone().addScaledVector(p.t, 0.22) }, face - 0.03, u + 0.3), P(at, face - 0.03, u + 0.3), 'paint#2a251f', { double: true });
      if (i % 3 === 0) b.beam(P(at, -2.6, at.g + H - 0.2), P(at, -3.45, at.g + H - 0.42), 0.2, cope);
    }
  }
}
function gwGate(b, sign, plaque) {
  const stone = 'stone#aca596', cope = 'stone#c4beb0';
  // the pass fort: a massive base pierced by an arched way wide enough for the road
  const R = 4.9, spring = 3.6, H = 11;
  for (const s of [-1, 1]) {
    b.box(s * R, -4, -5.5, s * 14, H, 5.5, stone);
    b.box(s * R, -4, -5.8, s * 14.3, 1.3, 5.8, 'stone#8e877a');
  }
  const N = 16;
  for (let i = 0; i < N; i++) {
    const a = Math.PI - (i / N) * Math.PI, c = Math.PI - ((i + 1) / N) * Math.PI;
    const p = [Math.cos(a) * R, spring + Math.sin(a) * R], q = [Math.cos(c) * R, spring + Math.sin(c) * R];
    for (const z of [-5.5, 5.5]) {
      const front = z > 0;
      const quad = [V(p[0], p[1], z), V(q[0], q[1], z), V(q[0], H, z), V(p[0], H, z)];
      if (front) b.quad(...quad, stone); else b.quad(quad[1], quad[0], quad[3], quad[2], stone);
      b.beam(V(Math.cos(a) * (R + 0.3), spring + Math.sin(a) * (R + 0.3), z), V(Math.cos(c) * (R + 0.3), spring + Math.sin(c) * (R + 0.3), z), 0.62, i % 2 ? cope : 'stone#b8b2a3');
    }
    b.quad(V(p[0], p[1], -5.5), V(q[0], q[1], -5.5), V(q[0], q[1], 5.5), V(p[0], p[1], 5.5), 'stone#97907f', { double: true });
  }
  b.box(-14.3, H, -5.85, 14.3, H + 0.45, 5.85, cope);
  for (const z of [-5.8, 5.3]) {
    b.box(-14.3, H + 0.45, z, 14.3, H + 1.25, z + 0.5, stone);
    for (let x = -14.3; x < 13.6; x += 1.7) b.box(x, H + 1.25, z, x + 1.05, H + 2.05, z + 0.5, stone);
  }
  for (const x of [-14.3, 13.8]) b.box(x, H + 0.45, -5.3, x + 0.5, H + 1.7, 5.3, stone);
  // two-storey gate tower of red timber with swept roofs
  const hall = (y, w, d, h, roofRise, over) => {
    b.box(-w / 2, y, -d / 2 + 0.3, w / 2, y + h, d / 2 - 0.3, 'wood#8a2418');
    for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 7) for (const z of [-d / 2, d / 2]) b.cyl(x, y, z, 0.2, 0.19, h, 'wood#a02c1c', { seg: 9 });
    for (const z of [-d / 2 + 0.31, d / 2 - 0.31]) for (let i = 0; i < 7; i++) {
      const x0 = -w / 2 + (i * w) / 7 + 0.3, x1 = x0 + w / 7 - 0.6, zz = z > 0 ? z + 0.02 : z - 0.02;
      const q = [V(x0, y + 0.4, zz), V(x1, y + 0.4, zz), V(x1, y + h - 0.45, zz), V(x0, y + h - 0.45, zz)];
      if (z > 0) b.quad(...q, 'lattice#a04228'); else b.quad(q[1], q[0], q[3], q[2], 'lattice#a04228');
    }
    for (const z of [-d / 2, d / 2]) { b.beam(V(-w / 2, y + h - 0.15, z), V(w / 2, y + h - 0.15, z), 0.32, 'wood#2f5a6a'); brackets(b, -w / 2 + 0.4, w / 2 - 0.4, y + h, z, { step: 1.3 }); }
    eastRoof(b, 0, y + h + 0.55, 0, w + 0.6, d + 0.6, roofRise, { tile: 'darktile#7e807a', over, lift: 0.85, sag: 0.32, gap: 0.6, seg: 8 });
  };
  hall(H + 0.45, 17, 7.2, 4, 1.5, 1.5);
  hall(H + 5.6, 12.5, 5.2, 2.9, 2.6, 1.5);
  b.sign(plaque, 0, H + 7.2, 3.02, { width: 2.8, back: true, edge: 'wood#c9a23a' });
  b.at(0, 0, 0, Math.PI, () => b.sign(plaque, 0, H + 7.2, 3.02, { width: 2.8, back: true, edge: 'wood#c9a23a' }));
  for (const [z, ry] of [[5.52, 0], [-5.52, Math.PI]]) b.at(0, 0, 0, ry, () => b.sign(sign, 0, 9.65, 5.62, { width: 3.6, back: true, edge: 'stone#8e877a' }));
}
// stone tablet carried on the back of the dragon-turtle Bixi
function gwStele(b, sign) {
  b.box(-1.7, -1, -1.3, 1.7, 0.3, 1.3, 'stone#9a9486');
  limb(b, V(0, 0.62, -0.7), V(0, 0.62, 0.7), 0.55, 0.55, 'stone#aaa494', 10);
  ball(b, 0, 0.62, -0.7, 0.55, 'stone#aaa494'); ball(b, 0, 0.62, 0.7, 0.55, 'stone#aaa494');
  ball(b, 0, 0.85, 1.35, 0.3, 'stone#b2ac9c', { seg: 10, steps: 6 });
  for (const x of [-1, 1]) for (const z of [-0.6, 0.6]) ball(b, x * 0.6, 0.4, z, 0.2, 'stone#aaa494', { seg: 7, steps: 4 });
  b.box(-0.62, 1.1, -0.17, 0.62, 3.6, 0.17, 'stone#bcb6a6');
  b.dome(0, 3.6, 0, 0.66, 'stone#a49e90', { h: 0.6, seg: 12, steps: 4 });
  b.sign(sign, 0, 2.3, 0.19, { width: 0.66, back: false });
}
function gwStoneLion(b) {
  b.box(-0.55, -1, -0.7, 0.55, 0.9, 0.7, 'stone#a8a294').box(-0.66, 0.9, -0.82, 0.66, 1.05, 0.82, 'stone#bcb6a6');
  limb(b, V(0, 1.45, -0.35), V(0, 1.95, 0.2), 0.42, 0.34, 'stone#c2bcac', 9);
  ball(b, 0, 2.25, 0.3, 0.36, 'stone#c2bcac', { seg: 11, steps: 8 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; ball(b, Math.cos(a) * 0.33, 2.25 + Math.sin(a) * 0.33, 0.17, 0.12, 'stone#aca696', { seg: 7, steps: 4 }); }
  ball(b, 0, 2.17, 0.62, 0.15, 'stone#b6b0a0', { seg: 8, steps: 5 });
  for (const s of [-1, 1]) {
    limb(b, V(s * 0.24, 1.75, 0.3), V(s * 0.25, 1.08, 0.55), 0.13, 0.12, 'stone#c2bcac', 7);
    ball(b, s * 0.34, 1.3, -0.3, 0.27, 'stone#bcb6a6', { seg: 8, steps: 5 });
  }
  ball(b, 0.25, 1.2, 0.62, 0.17, 'stone#b6b0a0', { seg: 8, steps: 5 });
}
function gwShrine(b, sign) {
  b.box(-3.4, -1.5, -2.6, 3.4, 0.5, 2.9, 'stone#958e80');
  b.facade({ x0: -3, x1: 3, y0: 0.5, z: 1.6, floors: 1, fh: 3, bays: 3, wall: 'plaster#a83a2a', win: 'lattice#7a2a1a', ww: 0.6, wh: 0.6, frame: 'wood#4a1a10', door: 1, doorFill: 'door#8a1a10', cornice: false });
  sidesAndBack(b, 6, 3.2, 3, 'plaster#a83a2a', { y0: 0.5 });
  eastRoof(b, 0, 3.5, 0, 6.2, 3.6, 1.6, { tile: 'darktile#7e7c74', over: 0.8, lift: 0.5 });
  b.sign(sign, 0, 3.15, 1.66, { width: 1.5 });
  b.lathe(0, 0.5, 2.5, [[0.45, 0], [0.3, 0.25], [0.5, 0.65], [0.56, 0.95], [0.5, 0.95]], 'metal#4a4a3a', { seg: 12 });
  for (let i = 0; i < 9; i++) b.beam(V((i - 4) * 0.07, 1.35, 2.5), V((i - 4) * 0.09, 1.75, 2.5 + (i % 3 - 1) * 0.06), 0.012, 'wood#c8702a');
}
function gwHives(b, rnd) {
  for (let i = 0; i < 12; i++) {
    const x = (i % 6) * 0.85 - 2.2, z = Math.floor(i / 6) * 1.1 - 0.5, y = 0.22 + rnd() * 0.04;
    b.box(x - 0.27, 0, z - 0.2, x + 0.27, y, z + 0.2, 'stone#8d8678');
    b.box(x - 0.27, y, z - 0.21, x + 0.27, y + 0.42, z + 0.21, i % 3 ? 'wood#b08a54' : 'wood#8a6a40');
    b.box(x - 0.31, y + 0.42, z - 0.25, x + 0.31, y + 0.5, z + 0.25, 'wood#5a4a38');
    b.box(x - 0.06, y + 0.02, z + 0.21, x + 0.06, y + 0.06, z + 0.23, 'paint#15100a');
  }
  person(b, rnd, 3.4, 0, 0.3, { hat: 'brim', hatColor: '#c8b88a', top: '#4a5a6a', arms: 'hold' }, -1.2);
}
function gwTrike(b) {
  // the three-wheeled farm truck of rural China, front towards -z, loaded with corn
  wheelAt(b, 0, -1.15, 0.3, { w: 0.13 }); wheelAt(b, -0.62, 0.75, 0.3, { w: 0.14 }); wheelAt(b, 0.62, 0.75, 0.3, { w: 0.14 });
  const blue = 'paint#1f5a9a';
  b.box(-0.55, 0.3, -0.55, 0.55, 1.5, 0.05, blue, { bottom: true }).box(-0.58, 1.5, -0.6, 0.58, 1.58, 0.1, blue);
  b.quad(V(0.44, 0.95, -0.56), V(-0.44, 0.95, -0.56), V(-0.44, 1.4, -0.56), V(0.44, 1.4, -0.56), 'glass#8fb0c8');
  b.box(-0.2, 0.55, -1.0, 0.2, 0.85, -0.55, blue);
  b.box(-0.68, 0.45, 0.12, 0.68, 0.58, 1.55, blue, { bottom: true });
  for (const x of [-0.68, 0.62]) b.box(x, 0.58, 0.12, x + 0.06, 0.95, 1.55, blue);
  b.box(-0.68, 0.58, 1.49, 0.68, 0.95, 1.55, blue);
  const r = rng(77);
  for (let i = 0; i < 90; i++) {
    const x = -0.55 + r() * 1.0, z = 0.2 + r() * 1.1, y = 0.65 + r() * 0.42;
    limb(b, V(x, y, z), V(x + 0.24 * (r() - 0.3), y + 0.03, z + 0.2 * (r() - 0.5)), 0.045, 0.03, r() < 0.6 ? 'paint#e8ae22' : 'paint#f2c63a', 4);
  }
  b.box(-0.5, 0.62, -0.62, -0.34, 0.74, -0.57, { l: 'glass', c: '#fff2cc', glow: 1.4 }).box(0.34, 0.62, -0.62, 0.5, 0.74, -0.57, { l: 'glass', c: '#fff2cc', glow: 1.4 });
}
function gwCableCabin(b) {
  b.box(-1.1, -3.4, -0.9, 1.1, -1.5, 0.9, 'paint#e8e4da', { bottom: true });
  for (const z of [-0.91, 0.91]) { const q = [V(-0.95, -2.85, z), V(0.95, -2.85, z), V(0.95, -1.75, z), V(-0.95, -1.75, z)]; if (z > 0) b.quad(...q, 'glass#7a98ac'); else b.quad(q[1], q[0], q[3], q[2], 'glass#7a98ac'); }
  b.box(-1.15, -1.5, -0.95, 1.15, -1.3, 0.95, 'paint#b8341f').box(-1.12, -3.0, -0.92, 1.12, -2.86, 0.92, 'paint#b8341f');
  b.beam(V(0, -1.3, 0), V(0, 0, 0), 0.14, 'metal#55585e');
  b.box(-0.4, -0.1, -0.2, 0.4, 0.14, 0.2, 'metal#55585e');
}

function greatwallInit(assets, kit) {
  const R = kit.rng(101);
  const board = boardMaker(kit), vboard = vertical(kit);
  const P = partsFor(kit, 'gw');
  const signs = {
    village: board('慕田峪村', { w: 4.4, h: 0.62, bg: '#e8e2d2', fg: '#2a1c14' }),
    chestnut: board('糖炒栗子', { w: 2.1, h: 0.5 }),
    farm: board('农家院 · 虹鳟鱼', { w: 2.1, h: 0.45, bg: '#8a1a12' }),
    persimmon: board('磨盘柿', { w: 2.0, h: 0.5, bg: '#7a4a12' }),
    honey: board('土蜂蜜', { w: 1.8, h: 0.45, bg: '#6a4a10' }),
    pass: board('正关台', { w: 3.6, h: 0.8, bg: '#b4ae9e', fg: '#2a221a' }),
    plaque: board('慕田峪', { w: 2.8, h: 0.8, bg: '#1c3a5a', fg: '#f2c94a' }),
    stele: vboard('万里长城', { w: 0.66, bg: '#a8a294', fg: '#4a1a10', lit: 0.05, step: 0.4 }),
    shrine: board('山神庙', { w: 1.5, h: 0.45, bg: '#2a1a12', fg: '#f2c94a' }),
    cable: board('缆车 · Cableway', { w: 3, h: 0.5, bg: '#1c4f9c', fg: '#ffffff' }),
    exit: board('长城人家', { w: 4.4, h: 0.62, bg: '#e8e2d2', fg: '#2a1c14' }),
  };
  const couplet = vboard('和顺一门有百福', { w: 0.26, bg: '#c8201a', fg: '#1c120a', lit: 0.1, step: 0.24 });
  const fu = board('福', { w: 0.5, h: 0.5, bg: '#c8201a', fg: '#f2c94a', size: 0.34, border: false, lit: 0.1 });

  // trees: the leaf colour comes from the planting tint
  P.lod('tree', (b, far) => broadTree(b, kit.rng(3), { h: 7, r: 3, tones: GW_TONES, far, density: 0.8, fork: 0.28 }));
  P.lod('tree2', (b, far) => broadTree(b, kit.rng(5), { h: 4.6, r: 2.4, tones: GW_TONES, far, clumps: 5, density: 0.8, fork: 0.16 }));
  P.add('treefar', (b) => broadTree(b, kit.rng(6), { h: 6, r: 3.2, tones: GW_TONES, far: true, fork: 0.2 }), { castShadow: false });
  P.add('grove', (b) => gwGrove(b, kit.rng(8)), { castShadow: false });
  P.add('pgrove', (b) => gwPineGrove(b, kit.rng(9)), { castShadow: false });
  P.lod('pine', (b, far) => flatPine(b, kit.rng(11), { h: 7.5, far }));
  P.lod('persimmon', (b, far) => (far ? broadTree(b, kit.rng(12), { h: 5, r: 2.2, tones: ['leaf#e8861c', 'leaf#b0601c', 'leaf#6a4a22'], far: true, trunk: 'bark#5a4a3c' }) : gwPersimmon(b, kit.rng(12))));
  P.lod('willow', (b, far) => willow(b, kit.rng(13), { far }));
  P.small('grass', (b) => tuft(b, kit.rng(14), { h: 0.5, n: 13, tones: ['leaf#c8a848', 'leaf#a8862c', 'leaf#8a8a34'], heads: 'leaf#e8d49a' }));
  P.small('bush', (b) => shrub(b, kit.rng(15), { r: 0.75, tones: ['leaf#d0661c', 'leaf#a8361a', 'leaf#7a4e1c'], n: 80, leaf: 0.17 }));
  P.add('rock', (b) => {
    const r = kit.rng(16), geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.75 + 0.5 * noise(p.getX(i) * 3.1 + p.getZ(i), p.getY(i) * 3.3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k); }
    geo.computeVertexNormals();
    b.mesh(geo, 'rock#b4ac9c'); geo.dispose();
    r();
  });
  for (let v = 0; v < 3; v++) P.add(`house${v}`, (b) => gwHouse(b, v, { board: v === 1 ? signs.farm : null, couplet, fu }));
  P.add('corn', (b) => gwCornRack(b, kit.rng(17)));
  P.add('tower', (b) => gwTower(b, false));
  P.add('towerb', (b) => gwTower(b, true));

  const wallPoint = (f, s) => {
    const d = gwWallD(s);
    const g = (f.groundY(s - 7, gwWallD(s - 7)) + 2 * f.groundY(s, d) + f.groundY(s + 7, gwWallD(s + 7))) / 4;
    return { s, d, g, out: d >= 0 ? 1 : -1 };
  };
  const WALL_H = 6.2;
  const towerAt = (s) => s % 140 === 60 && Math.abs(gwWallD(s)) > 14 && Math.abs(s - 5200) > 60;

  const populate = (f) => {
    const zeroX = f.roadX(f.s0);
    const local = (p) => ({ c: V(f.roadX(p.s) + p.d - zeroX, 0, -(p.s - f.s0)), g: p.g, out: p.out, s: p.s });
    // the Wall through this stretch; the pass fort takes over where it meets the road
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const near = Math.abs(gwWallD(run[1].s)) < 30;
        f.build((b) => gwWallRun(b, run, { H: WALL_H, close: near }), f.s0, 0, { y: 0 });
      }
      run = [];
    };
    for (let s = f.s0; s <= f.s0 + f.length + 0.1; s += 4) {
      if (Math.abs(gwWallD(s)) < 13.5) { flush(); continue; }
      run.push(local(wallPoint(f, s)));
    }
    flush();
    for (let s = f.s0; s < f.s0 + f.length; s += 4) {
      const d = gwWallD(s);
      if (towerAt(s)) {
        const p = wallPoint(f, s), a = gwWallD(s - 5), c = gwWallD(s + 5);
        const dx = (f.roadX(s + 5) + c) - (f.roadX(s - 5) + a), dz = -10, len = Math.hypot(dx, dz);
        let nx = -dz / len, nz = dx / len;
        if (nx * p.out < 0) { nx = -nx; nz = -nz; }
        f.put(`gw_tower${Math.floor(s / 140) % 3 === 0 ? 'b' : ''}`, s, d, { y: p.g + WALL_H, rot: Math.atan2(nx, nz) });
        f.reserve(s - 9, s + 9, d - 9, d + 9);
      }
    }
    for (let s = f.s0; s < f.s0 + f.length; s += 12) f.reserve(s, s + 12, gwWallD(s + 6) - 7, gwWallD(s + 6) + 7);
    // the village: courtyard houses strung along the lane, corn racks in the yards
    every(f, 19, 9, (s) => {
      if (s > 1220 || s < 30) return;
      for (const side of [-1, 1]) {
        if (hash(s * 1.7 + side) < 0.22) continue;
        const v = (hash(s * 3.1 + side * 5) * 3) | 0, d = side * (13 + hash(s + side * 9) * 4.5), y = f.groundY(s, d) - 0.1;
        if (!f.free(s, d, 7)) continue;
        f.put(`gw_house${v}`, s, d, { face: 'road', y });
        f.reserve(s - 6, s + 6, d - 4, d + 4);
        f.reserve(s - 2.5, s + 2.5, side * f.half, d);
        if (hash(s * 7 + side) < 0.6) f.put('gw_corn', s + 9, side * (9.5 + hash(s * 11) * 3), { face: 'road', y: f.groundY(s + 9, side * 10) });
      }
    });
    // loose rock and boulders on the slopes
    for (let i = 0; i < 7; i++) {
      const s = f.s0 + f.rnd() * f.length, side = f.rnd() < 0.5 ? -1 : 1, d = side * (7 + f.rnd() * f.rnd() * 55);
      const y = f.groundY(s, d);
      if (y > GW_LAKE + 0.5 && f.free(s, d, 1)) f.put('gw_rock', s, d, { y: y - 0.2, rot: f.rnd() * 6, scale: 0.4 + f.rnd() * f.rnd() * 2 });
    }
  };

  const houseYard = (f, part, s, d, dy = 0) => f.put(part, s, d, { face: 'road', y: f.groundY(s, d) + dy });
  const walkers = (f, s, n, seed) => {
    const r = kit.rng(seed), d = gwWallD(s), p = wallPoint(f, s);
    f.build((b) => {
      for (let i = 0; i < n; i++) {
        const u = i * 2.1 - n, pp = wallPoint(f, s + u);
        person(b, r, f.roadX(s + u) + gwWallD(s + u) - f.roadX(s) - d + (r() - 0.5) * 2.4, pp.g - p.g, -u, { pose: i % 3 ? 'walk' : 'stand', arms: i % 4 === 0 ? 'hold' : 'down', hat: i % 3 === 0 ? 'cap' : null }, r() * 6);
      }
    }, s, d, { y: p.g + WALL_H });
  };
  const events = {
    paifang(f, o) {
      f.put('gw_paifang', f.at, 0, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      if (o.exit) f.put('gw_board_exit', f.at, 0, { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    cornyard(f) {
      for (let i = 0; i < 4; i++) houseYard(f, 'gw_corn', f.at + i * 4.6, f.half + 5.5 + (i % 2) * 1.6);
      for (let i = 0; i < 3; i++) houseYard(f, 'gw_corn', f.at + 5 + i * 5, -(f.half + 6.5));
      f.build((b) => { person(b, R, 0, 0, 0, { pose: 'sit', top: '#2f4a6a', hat: 'brim' }); person(b, R, 1.2, 0, 0.4, { pose: 'crouch', top: '#8a3a32', arms: 'hold' }, -0.7); }, f.at + 6, f.half + 3.4, { face: 'road', y: f.roadY(f.at + 6) - 0.2 });
    },
    persimmons(f) {
      for (let i = 0; i < 9; i++) {
        const s = f.at + i * 7 + f.rnd() * 3, d = (i % 2 ? 1 : -1) * (f.half + 4 + f.rnd() * 6);
        f.put('gw_persimmon', s, d, { y: f.groundY(s, d), rot: f.rnd() * 6, scale: 0.95 + f.rnd() * 0.35 });
      }
      f.build((b) => { stallFrame(b, kit.rng(21), { cloth: '#8a6a1c', goods: ['#f2841c', '#e86414', '#f29a24'], board: signs.persimmon }); person(b, R, 0.2, 0, -1.1, { top: '#8a3a32', pose: 'stand', arms: 'hold' }); }, f.at + 24, f.half + 2.6, { face: 'road', y: f.roadY(f.at + 24) - 0.15 });
    },
    chestnuts(f) {
      f.build((b) => {
        stallFrame(b, kit.rng(22), { cloth: '#b8241a', goods: ['#5a2a14', '#6e3418', '#4a2010'], board: signs.chestnut });
        // the black roasting wok full of chestnuts and hot sand
        b.cyl(-2.1, 0, 0.2, 0.36, 0.36, 0.75, 'metal#4a4a4a', { seg: 12 });
        b.lathe(-2.1, 0.75, 0.2, [[0.2, 0], [0.55, 0.14], [0.66, 0.34]], 'metal#1c1c1e', { seg: 16 });
        const r = kit.rng(23);
        for (let i = 0; i < 40; i++) ball(b, -2.1 + (r() - 0.5) * 0.8, 0.95 + r() * 0.07, 0.2 + (r() - 0.5) * 0.8, 0.05, 'paint#4e220e', { seg: 5, steps: 3 });
        ball(b, -2.1, 0.55, 0.57, 0.12, { l: 'paint', c: '#ff8a2a', glow: 2 }, { seg: 6, steps: 3 });
        person(b, r, -2.2, 0, -0.62, { top: '#2a3a52', arms: 'hold', hat: 'cap', hatColor: '#c8201a' });
        person(b, r, 0.5, 0, 1.5, { top: '#3d5a80', arms: 'hold' }, Math.PI);
      }, f.at, f.half + 2.8, { face: 'road', y: f.roadY(f.at) - 0.15 });
    },
    lookpavilion(f, o) {
      const d = o.d ?? -(f.half + 9), y = Math.max(f.roadY(f.at), f.groundY(f.at, d)) - 0.1;
      f.put('gw_pavilion', f.at + 8, d, { y, face: 'road' });
      f.build((b) => { person(b, R, -0.8, 0, 0, { arms: 'hold', top: '#c4a35a' }); person(b, R, 0.5, 0, 0.3, { arms: 'up', top: '#8a3a32' }, 0.4); }, f.at + 8, d, { y: y + 0.45, face: 'road' });
      f.put('gw_stele', f.at - 2, Math.sign(d) * (f.half + 3.4), { y: f.roadY(f.at - 2) - 0.2, face: 'driver' });
    },
    taichi(f) {
      const d = -(f.half + 8);
      f.build((b) => {
        b.box(-8, -1.4, -4.5, 8, 0.06, 4.5, 'paving#c4bcac');
        const r = kit.rng(31);
        for (let i = 0; i < 9; i++) person(b, r, -5.6 + (i % 5) * 2.8 - (i > 4 ? -1.4 : 0), 0.06, i > 4 ? -1.6 : 1.2, { top: ['#e8e4da', '#b8241a', '#e8e4da', '#2f5a7a'][i % 4], legs: '#22242a', arms: 'out', hair: i % 2 ? '#b8b4ae' : '#2a2420', skirt: null }, 0);
      }, f.at + 6, d, { face: 'road', y: f.roadY(f.at + 6) - 0.1 });
    },
    courtyards(f) {
      for (const [ds, d, v] of [[0, -10, 1], [16, 10.5, 0], [33, -11, 2]]) {
        houseYard(f, `gw_house${v}`, f.at + ds, Math.sign(d) * (f.half + 7.4), -0.05);
        houseYard(f, 'gw_corn', f.at + ds + 7, Math.sign(d) * (f.half + 3.6));
      }
    },
    cableway(f) {
      // a ropeway climbing from the valley to the Wall on the ridge
      const s0 = f.at, s1 = f.at + 190, d0 = f.half + 9, d1 = gwWallD(s1) - 4;
      const y0 = f.roadY(s0) + 7, y1 = f.groundY(s1, d1) + WALL_H + 6;
      f.build((b) => {
        b.box(-5, -1.5, -4, 5, 0.4, 4, 'stone#8d8678');
        for (const x of [-4.6, 4.6]) for (const z of [-3.6, 3.6]) b.cyl(x, 0.4, z, 0.2, 0.2, 6, 'wood#9a2a1c', { seg: 9 });
        eastRoof(b, 0, 6.6, 0, 9.6, 7.6, 2.2, { tile: 'darktile#7c7e7a', over: 1.1, lift: 0.6 });
        b.sign(signs.cable, 0, 5.6, 4.15, { width: 4 });
      }, s0, d0 + 2, { face: 'road', y: f.roadY(s0) - 0.1 });
      const rope = (t, off) => V(lerp(f.roadX(s0) + d0, f.roadX(s1) + d1, t) + off, lerp(y0, y1, t) - 9 * Math.sin(Math.PI * t), -(lerp(s0, s1, t) - f.zero));
      for (const off of [-2, 2]) for (let i = 0; i < 16; i++) {
        const toSD = (p) => [f.zero - p.z, p.x - f.roadX(f.zero - p.z), p.y];
        f.cable(toSD(rope(i / 16, off)), toSD(rope((i + 1) / 16, off)), { sag: 0, radius: 0.06, parts: 1 });
      }
      for (const t of [0.3, 0.65]) {
        const p = rope(t, 0), s = f.zero - p.z, g = f.groundY(s, p.x - f.roadX(s));
        f.build((b) => { for (const x of [-2.4, 2.4]) limb(b, V(x * 0.6, 0, 0), V(x, p.y - g, 0), 0.25, 0.18, 'metal#6a7078', 7); b.beam(V(-2.8, p.y - g, 0), V(2.8, p.y - g, 0), 0.3, 'metal#6a7078'); }, s, p.x - f.roadX(s), { y: g });
      }
      const [g, m] = kit.make(gwCableCabin);
      f.own(g);
      const cars = [0, 1, 2, 3, 4, 5].map((i) => { const c = new THREE.Mesh(g, m); c.castShadow = true; f.group.add(c); return c; });
      return { update: ({ t }) => cars.forEach((c, i) => { const up = i % 2 === 0, u = ((t * 0.018 + i / 6) % 1 + 1) % 1; c.position.copy(rope(up ? u : 1 - u, up ? -2 : 2)); }) };
    },
    stele(f) {
      f.put('gw_stele', f.at, f.half + 4, { y: f.roadY(f.at) - 0.2, face: 'driver' });
      f.put('gw_stele', f.at + 6, f.half + 4.6, { y: f.roadY(f.at + 6) - 0.2, face: 'driver', scale: 0.85 });
    },
    beacon(f) {
      // a solid beacon platform on a spur of its own
      const d = -46, g = f.groundY(f.at, d);
      f.build((b) => {
        const taper = (y0, y1, r0, r1) => { for (const s of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const t = [s[1], -s[0]]; const P = (r, y, k) => V(s[0] * r + t[0] * r * k, y, s[1] * r + t[1] * r * k); b.quad(P(r0, y0, -1), P(r0, y0, 1), P(r1, y1, 1), P(r1, y1, -1), 'stone#a49d8e', { double: true }); } };
        taper(-6, 10, 5.6, 4.2);
        b.box(-4.5, 10, -4.5, 4.5, 10.5, 4.5, 'stone#c2bcae');
        for (let x = -4.5; x < 4; x += 1.6) for (const z of [-4.5, 4.05]) b.box(x, 10.5, z, x + 1.0, 11.6, z + 0.45, 'stone#aca596');
        for (let z = -3.4; z < 3; z += 1.6) for (const x of [-4.5, 4.05]) b.box(x, 10.5, z, x + 0.45, 11.6, z + 1, 'stone#aca596');
        b.lathe(0, 10.5, 0, [[1.7, 0], [1.5, 1.6], [0.9, 2.6], [0.55, 2.9]], 'stone#8e877a', { seg: 12 });
        b.quad(V(-0.6, 3.6, 4.95), V(0.6, 3.6, 4.95), V(0.6, 5.4, 4.7), V(-0.6, 5.4, 4.7), 'paint#1c1812', { double: true });
      }, f.at, d, { y: g, rot: 0.6 });
    },
    apiary(f) { f.build((b) => { gwHives(b, kit.rng(33)); b.sign(signs.honey, -3.2, 1.3, 0.9, { width: 1.5 }); b.beam(V(-3.2, -0.3, 0.86), V(-3.2, 1.2, 0.86), 0.09, 'wood#6a4a30'); }, f.at, f.half + 5, { face: 'road', y: f.roadY(f.at) - 0.25 }); },
    brook(f) {
      // old stone arch bridge across a brook coming off the hill
      const s = 2262, d = -(f.half + 12), y = f.roadY(s) - 0.35;
      f.build((b) => {
        for (let i = 0; i < 14; i++) {
          const x0 = -10 + (i * 20) / 14, x1 = x0 + 20 / 14, hump = (x) => 1.3 * Math.max(0, 1 - (x / 10) ** 2), under = (x) => (Math.abs(x) < 4.4 ? Math.sqrt(Math.max(0, 4.4 ** 2 - x * x)) * 0.55 - 2.3 : -3);
          for (const z of [-1.5, 1.5]) b.quad(V(x0, under(x0), z), V(x1, under(x1), z), V(x1, hump(x1), z), V(x0, hump(x0), z), 'stone#a8a294', { double: true });
          b.quad(V(x0, hump(x0), 1.5), V(x1, hump(x1), 1.5), V(x1, hump(x1), -1.5), V(x0, hump(x0), -1.5), 'paving#b4ac9c', { double: true });
          b.quad(V(x0, under(x0), -1.5), V(x1, under(x1), -1.5), V(x1, under(x1), 1.5), V(x0, under(x0), 1.5), 'stone#857e70', { double: true });
          for (const z of [-1.4, 1.4]) { b.beam(V(x0, hump(x0) + 0.75, z), V(x1, hump(x1) + 0.75, z), 0.2, 'stone#c4beb0'); b.box(x0 - 0.11, hump(x0) - 0.1, z - 0.11, x0 + 0.11, hump(x0) + 0.98, z + 0.11, 'stone#c4beb0'); }
        }
        person(b, R, -2, 1.24, 0, { pose: 'walk', top: '#2f4a3a', hat: 'brim' }, Math.PI / 2);
      }, s, d, { y, rot: f.heading(s) });
      const water = f.own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
      const w = f.add(new THREE.Mesh(water, kit.water('#48603e', { ripple: 1.4 })), s, -48, { y: f.roadY(s) - 2.35 });
      w.scale.set(80, 1, 8);
    },
    redleaves(f) {
      for (let i = 0; i < 90; i++) {
        const side = i % 3 === 0 ? -1 : 1, s = f.at + f.rnd() * 150, d = side * (f.half + 3.5 + f.rnd() * f.rnd() * 40);
        if (Math.abs(d - gwWallD(s)) < 9) continue;
        f.put('gw_tree2', s, d, { y: f.groundY(s, d), rot: f.rnd() * 6, scale: 0.6 + f.rnd() * 0.7, color: pick(f.rnd, ['#c42a14', '#d8431a', '#a81e14', '#e86a1a']) });
      }
      for (let i = 0; i < 90; i++) {
        const s = f.at + f.rnd() * 150, d = (f.rnd() < 0.5 ? -1 : 1) * (f.half + 1.6 + f.rnd() * 8);
        f.put('gw_bush', s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 0.6 + f.rnd() });
      }
    },
    lakewall(f) {
      // the Wall that walks down into the reservoir at Huanghuacheng and climbs out beyond
      const path = [[3120, -15], [3145, -27], [3170, -48], [3190, -76], [3200, -108], [3215, -138], [3245, -162], [3285, -188], [3330, -215], [3370, -255], [3400, -300]];
      const at = [];
      for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < 6; k++) at.push([lerp(path[i][0], path[i + 1][0], k / 6), lerp(path[i][1], path[i + 1][1], k / 6)]);
      const s0 = f.at, x0 = f.roadX(s0);
      const pts = at.map(([s, d]) => ({ c: V(f.roadX(s) + d - x0, 0, -(s - s0)), g: Math.max(f.groundY(s, d), GW_LAKE - 5.4), out: -1, s }));
      f.build((b) => gwWallRun(b, pts, { H: 4.6 }), s0, 0, { y: 0 });
      for (const [s, d, house] of [[3121, -16, true], [3285, -188, false], [3400, -300, true]]) f.put(house ? 'gw_towerb' : 'gw_tower', s, d, { y: Math.max(f.groundY(s, d), GW_LAKE - 3) + 4.6, rot: 1.9 });
    },
    lakeboats(f) {
      const list = Array.from({ length: 5 }, (_, i) => ({ part: 'gw_boat', s: f.at + i * 26 + f.rnd() * 9, d: -(30 + (i % 3) * 22 + f.rnd() * 10), y: GW_LAKE - 0.15, rot: Math.PI / 2 + (i % 2) * Math.PI + f.rnd() * 0.5, step: cruise(30, 1.2, i / 5) }));
      return movers(f, P.parts, list);
    },
    lakepavilion(f) {
      f.put('gw_pavilion', f.at, -(f.half + 17), { y: GW_LAKE + 0.9, face: 'road' });
      f.build((b) => { for (let x = -1; x <= 1; x += 0.5) b.box(x * 4 - 0.9, -3, -1.1, x * 4 + 0.9, 0, 1.1, 'stone#a8a294'); rail(b, -4.6, 4.6, 1, { mat: 'stone#c4beb0' }); rail(b, -4.6, 4.6, -1, { mat: 'stone#c4beb0' }); }, f.at, -(f.half + 10), { y: GW_LAKE + 1.3, rot: f.heading(f.at) });
      f.put('gw_willow', f.at - 14, -(f.half + 5), { y: f.groundY(f.at - 14, -(f.half + 5)), rot: f.rnd() * 6 });
    },
    anglers(f) {
      for (let i = 0; i < 4; i++) {
        const s = f.at + i * 13, d = -(f.half + 6.5);
        f.build((b) => {
          b.box(-0.5, -1.6, -0.4, 0.5, 0, 0.4, 'stone#9a9486');
          person(b, kit.rng(40 + i), 0, 0.0, 0, { pose: 'sit', hat: 'brim', arms: 'hold', top: ['#4a5a4a', '#2f4a6a', '#8a7a5a', '#52363a'][i] });
          b.beam(V(0, 0.95, 0.45), V(0.2, 2.1, 3.4), 0.03, 'wood#4a3a28');
          b.beam(V(0.2, 2.1, 3.4), V(0.22, -1.6, 3.9), 0.008, 'paint#d8d8d8');
        }, s, d, { y: Math.max(f.groundY(s, d), GW_LAKE + 0.3), face: 'road', rot: Math.PI });
      }
    },
    willows(f) {
      for (let i = 0; i < 12; i++) {
        const s = f.at + i * 9, d = -(f.half + 3.4 + (i % 2) * 0.8);
        f.put('gw_willow', s, d, { y: f.groundY(s, d), rot: f.rnd() * 6, scale: 0.85 + f.rnd() * 0.25 });
      }
    },
    wallfoot(f) {
      // stairs up to the walk, where the road runs under the Wall
      const s = f.at, d = gwWallD(s), p = wallPoint(f, s), base = f.roadY(s) - 0.2, top = p.g + WALL_H - base;
      f.build((b) => {
        const n = 26;
        for (let i = 0; i < n; i++) b.box(-9 + i * 0.36, -0.5, -1.4, -9 + (i + 1) * 0.36, (top * (i + 1)) / n, 1.4, 'stone#b2ab9c');
        b.beam(V(-9, 1.1, 1.3), V(-9 + n * 0.36, top + 1.1, 1.3), 0.08, 'metal#5a5f66');
        for (let i = 0; i <= n; i += 4) b.beam(V(-9 + i * 0.36, (top * i) / n, 1.3), V(-9 + i * 0.36, (top * i) / n + 1.1, 1.3), 0.06, 'metal#5a5f66');
        const r = kit.rng(51);
        for (let i = 4; i < n; i += 6) person(b, r, -9 + i * 0.36, (top * (i + 1)) / n, -0.3, { pose: 'walk' }, Math.PI / 2);
      }, s, d - 4.8, { y: base, rot: f.heading(s) - Math.PI / 2 });
      walkers(f, f.at + 14, 6, 52);
    },
    visitors(f) { walkers(f, f.at, 9, 61); walkers(f, f.at + 34, 7, 62); },
    watchtower(f) {
      const s = f.at, p = wallPoint(f, s);
      f.put('gw_towerb', s, gwWallD(s), { y: p.g + WALL_H + 0.4, rot: f.heading(s) + Math.PI / 2 * p.out });
      walkers(f, s - 16, 4, 63);
    },
    lions(f) {
      for (const side of [-1, 1]) f.put('gw_lion', f.at, side * (f.half + 2), { y: f.roadY(f.at) - 0.1, face: 'driver' });
      for (let i = 0; i < 6; i++) for (const side of [-1, 1]) f.put('gw_flag', f.at + 18 + i * 14, side * (f.half + 1.5), { y: f.roadY(f.at + 18 + i * 14) - 0.1, face: 'driver' });
    },
    passfort(f) {
      f.put('gw_gate', 5200, 0, { y: f.roadY(5200) - 0.15, rot: f.heading(5200) });
    },
    viewdeck(f) {
      const d = f.half + 4.2;
      f.build((b) => {
        b.box(-9, -3, -2, 9, 0.12, 2.4, 'wood#8a6a48');
        rail(b, -9, 9, -1.9, { mat: 'wood#6a4a2a' });
        const r = kit.rng(71);
        for (let i = 0; i < 7; i++) person(b, r, -6 + i * 2 + r(), 0.12, -1.2 + r() * 0.8, { arms: i % 2 ? 'hold' : 'down', hat: i % 3 === 0 ? 'cap' : null }, Math.PI + (r() - 0.5));
        // a tripod or two waiting for the evening light
        for (const x of [-7, 5]) { for (const k of [-1, 0, 1]) b.beam(V(x + k * 0.3, 0.12, -1.3 + Math.abs(k) * 0.3), V(x, 1.3, -1.3), 0.03, 'metal#222428'); b.box(x - 0.1, 1.3, -1.4, x + 0.1, 1.45, -1.2, 'paint#18181a'); }
      }, f.at, d, { face: 'road', y: f.roadY(f.at) - 0.12 });
    },
    shrine(f) {
      f.put('gw_shrine', f.at + 6, -(f.half + 8), { face: 'road', y: f.roadY(f.at + 6) - 0.2 });
      // an old ginkgo beside the shrine, already golden
      f.put('gw_tree', f.at + 14, -(f.half + 9.5), { y: f.roadY(f.at + 14) - 0.3, scale: 1.45, color: '#f2c41c' });
      f.put('gw_pine', f.at - 4, -(f.half + 10), { y: f.roadY(f.at) - 0.3, scale: 1.15 });
    },
  };

  P.add('paifang', (b) => gwPaifang(b, signs.village));
  P.add('board_exit', (b) => b.sign(signs.exit, 0, 6.15, 0.27, { width: 4.4, back: false }));
  P.add('pavilion', (b) => gwPavilion(b));
  P.add('stele', (b) => gwStele(b, signs.stele));
  P.add('lion', gwStoneLion);
  P.add('flag', (b) => {
    // tall yellow-edged pass banners on bamboo poles
    b.cyl(0, 0, 0, 0.06, 0.04, 6, 'wood#a8884a', { seg: 7 });
    b.quad(V(0.04, 2.6, 0), V(1.0, 2.75, 0), V(1.0, 5.85, 0), V(0.04, 5.9, 0), 'fabric#c02418', { double: true });
    for (let y = 2.7; y < 5.8; y += 0.3) b.blade(V(1.0, y, 0), V(1.28, y + 0.1, 0), V(1.0, y + 0.3, 0), 'fabric#eab12a');
  });
  P.add('gate', (b) => gwGate(b, signs.pass, signs.plaque));
  P.add('shrine', (b) => gwShrine(b, signs.shrine));
  P.add('boat', (b) => { smallBoat(b, { len: 5.5, beam: 1.5, wood: '#6a4a30', canopy: 'fabric#3a5a7a' }); person(b, kit.rng(81), -1.6, 0.2, 0, { pose: 'sit', arms: 'hold', hat: 'brim' }, Math.PI / 2); });
  P.add('trike', (b) => { gwTrike(b); });

  return {
    parts: P.parts, populate, events,
    backdrop(b) {
      // fold on fold of the Yanshan ranges, with the Wall riding the nearest crests
      const layer = (r0, r1, h, seed, look, order) => {
        const height = (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (20 + h * Math.max(0, 0.34 + 0.95 * b.fbm(x / (r0 * 0.3) + seed, z / (r0 * 0.3)) + 0.3 * b.ridged(x / (r0 * 0.14), z / (r0 * 0.14) + seed)) + 14 * b.fbm(x / 110, z / 110));
        b.range({ r0, r1, na: 900, nr: 22, height }, look, order);
        return height;
      };
      const near = layer(930, 1420, 190, 3, { rock: '#6a5c46', rock2: '#7a6a50', veg: '#6a4418', vegLine: 500, vegAmt: 1, haze: 0.28, bump: 0.95, mist: 0.3 }, -22);
      const mid = layer(1580, 2300, 290, 8, { rock: '#66604e', veg: '#4e4a24', vegLine: 420, vegAmt: 1, haze: 0.5, bump: 0.85 }, -26);
      layer(2450, 3200, 400, 15, { rock: '#565c66', veg: '#3e4a38', vegLine: 330, vegAmt: 0.9, haze: 0.68, bump: 0.75 }, -32);
      // the distant Wall follows the highest line of a ridge
      const farWall = (height, r0, r1, a0, a1, size, haze) => {
        const geos = [], THREE_ = b.THREE, tint = new THREE_.Color('#98886c'), shade = new THREE_.Color('#7c705c');
        const crestAt = (th) => {
          let best = null;
          for (let k = 2; k <= 18; k++) {
            const t = k / 20, r = r0 + (r1 - r0) * t, x = Math.cos(th) * r, z = Math.sin(th) * r, y = height(x, z, th, t);
            if (!best || y > best.y) best = V(x, y, z);
          }
          return best;
        };
        const n = 110;
        let prev = crestAt(a0 * b.DEG);
        for (let i = 1; i <= n; i++) {
          const p = crestAt((a0 + ((a1 - a0) * i) / n) * b.DEG);
          // ease the line so it does not jump between neighbouring summits
          const q = prev.clone().lerp(p, 0.55);
          q.y = Math.max(q.y, lerp(prev.y, p.y, 0.55));
          const dir = q.clone().sub(prev), len = dir.length();
          const g = new THREE_.BoxGeometry(len + 1, size, size * 0.8);
          g.applyQuaternion(new THREE_.Quaternion().setFromUnitVectors(V(1, 0, 0), dir.normalize()));
          g.translate((q.x + prev.x) / 2, (q.y + prev.y) / 2 + size * 0.2, (q.z + prev.z) / 2);
          geos.push(b.dress(g, i % 2 ? tint : shade));
          if (i % 7 === 0) {
            const tw = new THREE_.BoxGeometry(size * 2.1, size * 2.3, size * 2.1);
            tw.translate(q.x, q.y + size * 1.1, q.z);
            geos.push(b.dress(tw, tint));
          }
          prev = q;
        }
        const merged = b.mergeGeometries(geos);
        geos.forEach((g) => g.dispose());
        b.landmark(merged, 0, 0, haze, 0);
      };
      farWall(near, 930, 1420, -175, -55, 7, 0.16);
      farWall(mid, 1580, 2300, -80, 45, 9, 0.45);
    },
  };
}

const GREATWALL = {
  id: 'cn-greatwall',
  country: 'Trung Quốc', name: 'Vạn Lý Trường Thành', flag: '🇨🇳', continent: 'asia', leftHand: false,
  blurb: 'Trường Thành Mộ Điền Dục uốn trên sống núi giữa rừng thu đỏ vàng',
  kind: ['mountain', 'countryside', 'landmark'],
  season: 'autumn',
  road: { lanes: 2, laneWidth: 3, shoulder: 0.35, surface: 'asphalt', bend: 0.7, height: gwRoad, markings: { centre: 'dashed-yellow', edge: 'white' } },
  water: { level: GW_LAKE, color: '#3f6258', mix: 0.55, waves: 0.3 },
  times: { day: 4, sunset: 4, dawn: 2, night: 0 },
  weather: { clear: 7, overcast: 2, rain: 0.6, storm: 0, snow: 0, fog: 1 },
  air: { tint: '#cfd6e0', mix: 0.12, near: 280, far: 2200 },
  life: [],
  traffic: {
    density: 0.4,
    mix: { sedan: 3, suv: 3, hatch: 1, minivan: 2, bus: 0.6, moto: 1, bicycle: 1 },
    local: [{ id: 'sanlunche', part: 'gw_trike', kmh: 25, share: 0.6, reason: 'Xe ba bánh chở ngô của nông dân vùng núi Hoài Nhu' }],
  },
  people: {
    density: 0.35,
    dress: ['áo phao mỏng mùa thu', 'áo khoác gió', 'áo bông xanh đậm (người già)', 'mũ lưỡi trai du khách'],
    activities: ['leo Trường Thành', 'bán hạt dẻ rang', 'phơi ngô', 'tập thái cực quyền', 'chụp ảnh', 'câu cá ven hồ'],
  },
  signs: { style: 'vienna', name: '慕田峪长城', alt: 'Vạn Lý Trường Thành · Mutianyu' },
  authentic: {
    paifang: 'Cổng pailou đá ở đầu làng dưới chân đoạn thành Mộ Điền Dục',
    cornyard: 'Mùa thu nông dân Hoài Nhu phơi ngô vàng trên giàn trong sân',
    persimmons: 'Hồng cối xay chín đỏ trên cành trụi lá, đặc sản ngoại ô Bắc Kinh cuối thu',
    chestnuts: 'Hạt dẻ Hoài Nhu rang cát đen là đặc sản nổi tiếng nhất vùng',
    lookpavilion: 'Đình sáu cạnh cột đỏ và bia đá ở điểm ngắm thành',
    taichi: 'Người già tập thái cực quyền buổi sớm ở sân làng Trung Quốc',
    courtyards: 'Nhà sân gạch xám, cửa đỏ dán câu đối của làng quê Hoa Bắc',
    cableway: 'Mộ Điền Dục có cáp treo đưa khách lên tường thành',
    stele: 'Bia đá trên lưng rùa (bí hí) ghi việc tu bổ thành',
    birds: 'Chim khách đuôi xanh rất phổ biến ở núi Bắc Kinh',
    beacon: 'Phong hỏa đài là bộ phận của hệ thống Trường Thành thời Minh',
    apiary: 'Nghề nuôi ong lấy mật ven đường núi phía bắc Bắc Kinh',
    brook: 'Cầu vòm đá nhỏ bắc qua suối trong làng núi',
    redleaves: 'Cây hoàng lô (khói) lá đỏ, sắc thu đặc trưng của núi Bắc Kinh',
    lakewall: 'Hồ Hoàng Hoa Thành: Trường Thành đi xuống lòng hồ rồi leo lên bờ bên kia',
    lakeboats: 'Thuyền nhỏ du ngoạn trên hồ chứa Hoàng Hoa Thành',
    lakepavilion: 'Đình và liễu ven hồ, cảnh trí vườn non nước Trung Hoa',
    anglers: 'Người câu cá ven hồ ngoại ô Bắc Kinh',
    willows: 'Liễu rủ trồng ven hồ ở Bắc Trung Quốc',
    wallfoot: 'Bậc đá lên mặt thành ở chỗ đường chạy sát chân thành',
    visitors: 'Du khách đi bộ trên mặt thành',
    watchtower: 'Địch lâu (vọng gác) thời Minh, mái ngói trên tầng gạch',
    lions: 'Đôi sư tử đá canh cửa quan và cờ ải',
    passfort: 'Cửa ải Chính Quan Đài của đoạn Mộ Điền Dục',
    viewdeck: 'Nhiếp ảnh gia đợi nắng chiều chiếu lên dãy thành',
    shrine: 'Miếu sơn thần nhỏ và cây bạch quả cổ thụ ở làng núi Hoa Bắc',
  },
  route: {
    length: 6400, limit: 50,
    zones: [{ from: 0, limit: 40 }, { from: 1300, limit: 50 }, { from: 5050, limit: 35 }, { from: 5450, limit: 50 }],
    blend: 130,
    segments: [
      {
        at: 0, id: 'village', name: 'Làng Mộ Điền Dục', terrain: gwTerrain, ground: GW_GROUND, verge: 1.6,
        plants: [
          { kind: 'gw_persimmon', per100: 4, d: [6, 11], scale: [0.85, 1.15] },
          { kind: 'gw_tree', per100: 7, d: [18, 40], scale: [0.8, 1.2], tints: GW_AUTUMN },
          { kind: 'gw_treefar', per100: 30, d: [30, 110], scale: [0.9, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 16, d: [70, 340], scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_pgrove', per100: 5, d: [70, 330], scale: [0.9, 1.4], bias: 1 },
          { kind: 'gw_bush', per100: 24, d: [5, 24], scale: [0.6, 1.2] },
          { kind: 'gw_grass', per100: 91, d: [3.8, 14], scale: [0.7, 1.3] },
        ],
      },
      {
        at: 1300, id: 'valley', name: 'Thung lũng rừng thu', terrain: gwTerrain, ground: GW_GROUND,
        plants: [
          { kind: 'gw_tree', per100: 16, d: [7, 34], scale: [0.75, 1.2], tints: GW_AUTUMN },
          { kind: 'gw_tree2', per100: 16, d: [5.5, 24], scale: [0.55, 1], tints: GW_AUTUMN },
          { kind: 'gw_pine', per100: 3, d: [7, 45], scale: [0.8, 1.25] },
          { kind: 'gw_treefar', per100: 56, d: [28, 110], scale: [0.8, 1.35], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 22, d: [70, 340], scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_pgrove', per100: 6, d: [60, 300], scale: [0.9, 1.4], bias: 1 },
          { kind: 'gw_grass', per100: 91, d: [3.8, 15], scale: [0.7, 1.4] },
          { kind: 'gw_bush', per100: 46, d: [4.6, 30], scale: [0.6, 1.5] },
        ],
      },
      {
        at: 2600, id: 'reservoir', name: 'Hồ Hoàng Hoa Thành', terrain: gwTerrain, ground: GW_GROUND,
        plants: [
          { kind: 'gw_willow', per100: 6, d: [6, 10], side: 'left', scale: [0.8, 1.1] },
          { kind: 'gw_bush', per100: 46, d: [6, 34], side: 'left', scale: [0.6, 1.3] },
          { kind: 'gw_tree', per100: 7, d: [10, 40], side: 'left', scale: [0.6, 1], tints: GW_AUTUMN },
          { kind: 'gw_tree', per100: 16, d: [7, 40], side: 'right', scale: [0.75, 1.2], tints: GW_AUTUMN },
          { kind: 'gw_treefar', per100: 56, d: [28, 120], side: 'right', scale: [0.8, 1.35], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 22, d: [80, 320], side: 'right', scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 26, d: [215, 420], side: 'left', scale: [0.9, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_pgrove', per100: 8, d: [215, 420], side: 'left', scale: [0.9, 1.4], bias: 1 },
          { kind: 'gw_bush', per100: 34, d: [4.6, 24], side: 'right', scale: [0.6, 1.4] },
          { kind: 'gw_grass', per100: 84, d: [3.8, 11], scale: [0.7, 1.4] },
        ],
      },
      {
        at: 3900, id: 'ridge', name: 'Men chân Trường Thành', terrain: gwTerrain, ground: GW_GROUND,
        plants: [
          { kind: 'gw_tree', per100: 14, d: [6, 34], side: 'left', scale: [0.7, 1.15], tints: GW_AUTUMN },
          { kind: 'gw_tree2', per100: 14, d: [23, 60], side: 'right', scale: [0.7, 1.2], tints: GW_AUTUMN },
          { kind: 'gw_tree2', per100: 6, d: [5.5, 8.5], side: 'right', scale: [0.45, 0.75], tints: GW_AUTUMN },
          { kind: 'gw_treefar', per100: 50, d: [28, 120], scale: [0.8, 1.35], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 20, d: [80, 340], scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grass', per100: 84, d: [3.8, 12], scale: [0.6, 1.2] },
          { kind: 'gw_bush', per100: 40, d: [4.6, 12], scale: [0.6, 1.2] },
        ],
      },
      {
        at: 5050, id: 'pass', name: 'Cửa ải Chính Quan Đài', terrain: gwTerrain, ground: GW_GROUND,
        plants: [
          { kind: 'gw_pine', per100: 10, d: [8, 55], scale: [0.7, 1.3] },
          { kind: 'gw_tree2', per100: 22, d: [5.5, 30], scale: [0.6, 1.1], tints: GW_AUTUMN },
          { kind: 'gw_tree', per100: 10, d: [16, 50], scale: [0.7, 1.1], tints: GW_AUTUMN },
          { kind: 'gw_treefar', per100: 46, d: [34, 130], scale: [0.8, 1.35], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 18, d: [80, 340], scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_bush', per100: 60, d: [4.6, 26], scale: [0.6, 1.5] },
          { kind: 'gw_grass', per100: 70, d: [3.8, 12], scale: [0.6, 1.2] },
        ],
      },
      {
        at: 5650, id: 'descend', name: 'Đường xuống làng', terrain: gwTerrain, ground: GW_GROUND,
        plants: [
          { kind: 'gw_persimmon', per100: 6, d: [6, 18], scale: [0.85, 1.25] },
          { kind: 'gw_tree', per100: 14, d: [9, 40], scale: [0.75, 1.2], tints: GW_AUTUMN },
          { kind: 'gw_treefar', per100: 46, d: [30, 130], scale: [0.8, 1.35], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 20, d: [80, 340], scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_bush', per100: 30, d: [4.6, 22], scale: [0.6, 1.3] },
          { kind: 'gw_grass', per100: 91, d: [3.8, 14], scale: [0.7, 1.4] },
        ],
      },
    ],
    events: [
      { at: 130, kind: 'paifang', name: 'Cổng làng Mộ Điền Dục', clear: [-9, 9] },
      { at: 280, span: 20, kind: 'cornyard', name: 'Sân phơi ngô', clear: [[5, 12], [-12, -5]] },
      { at: 450, span: 62, kind: 'persimmons', name: 'Vườn hồng chín đỏ', clear: [4, 8] },
      { at: 620, span: 8, kind: 'chestnuts', name: 'Hạt dẻ rang Hoài Nhu', clear: [3, 9] },
      { at: 800, span: 14, kind: 'lookpavilion', name: 'Đình vọng cảnh', clear: [-18, -4] },
      { at: 960, span: 14, kind: 'taichi', name: 'Thái cực quyền buổi sáng', clear: [-18, -4] },
      { at: 1130, span: 40, kind: 'courtyards', name: 'Nhà sân Hoa Bắc', clear: [[5, 18], [-18, -5]] },
      { at: 1300, span: 24, kind: 'cableway', name: 'Cáp treo lên thành', clear: [5, 22] },
      { at: 1540, span: 8, kind: 'stele', name: 'Bia đá cổ', clear: [3, 8] },
      { at: 1690, kind: 'birds', name: 'Chim khách đuôi xanh', params: { d: -18, count: 12, height: 8, size: 0.7, color: '#8fb0c8' } },
      { at: 1860, kind: 'beacon', name: 'Phong hỏa đài', clear: [-58, -34] },
      { at: 2050, span: 10, kind: 'apiary', name: 'Đàn ong lấy mật', clear: [4, 12] },
      { at: 2250, span: 20, kind: 'brook', name: 'Cầu đá qua suối', clear: [-26, -6] },
      { at: 2420, span: 150, kind: 'redleaves', name: 'Rừng lá đỏ' },
      { at: 2720, span: 20, kind: 'lakepavilion', name: 'Đình ven hồ', clear: [-22, -4] },
      { at: 2900, span: 110, kind: 'lakeboats', name: 'Thuyền trên hồ' },
      { at: 3100, span: 110, kind: 'lakewall', name: 'Trường Thành xuống hồ', clear: [-34, -5], lead: 1000, trail: 320 },
      { at: 3330, span: 40, kind: 'anglers', name: 'Người câu cá', clear: [-12, -4] },
      { at: 3500, span: 100, kind: 'willows', name: 'Hàng liễu bên hồ' },
      { at: 3760, kind: 'birds', name: 'Đàn chim trên mặt hồ', params: { d: -40, count: 18, height: 9, size: 0.9, color: '#e8e8e4' } },
      { at: 3940, span: 20, kind: 'lookpavilion', name: 'Đình chân núi', params: { d: -14 }, clear: [-22, -4] },
      { at: 4150, span: 30, kind: 'wallfoot', name: 'Bậc đá lên thành', clear: [4, 14] },
      { at: 4350, kind: 'watchtower', name: 'Địch lâu số 14' },
      { at: 4520, span: 40, kind: 'visitors', name: 'Du khách trên mặt thành' },
      { at: 4740, span: 20, kind: 'chestnuts', name: 'Quán chân thành', clear: [3, 9] },
      { at: 4950, span: 100, kind: 'lions', name: 'Sư tử đá và cờ ải', clear: [[3, 7], [-7, -3]] },
      { at: 5200, kind: 'passfort', name: 'Cửa ải Chính Quan Đài', lead: 1100, trail: 220, clear: [-16, 16] },
      { at: 5390, span: 16, kind: 'viewdeck', name: 'Đài ngắm thành uốn lượn', clear: [3, 9] },
      { at: 5600, span: 60, kind: 'persimmons', name: 'Vườn hồng xuống núi', clear: [4, 8] },
      { at: 5820, span: 24, kind: 'shrine', name: 'Miếu sơn thần', clear: [-16, -4] },
      { at: 6050, span: 20, kind: 'cornyard', name: 'Ngô phơi đầy sân', clear: [[5, 12], [-12, -5]] },
      { at: 6260, kind: 'paifang', name: 'Cổng làng cuối đường', params: { exit: true }, clear: [-9, 9] },
    ],
  },
  init: greatwallInit,
};
