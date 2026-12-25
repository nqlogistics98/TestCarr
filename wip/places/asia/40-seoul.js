
/* ################################ SEOUL: cuối tháng Mười, bạch quả vàng ################################ */
const SE_ROAD = 4.5;
const seCity = flat({ drop: 0.1, rough: 0.02 });
// Bukchon climbs the hill to the right of the lane, terrace by terrace
const seHill = (s, a, ry) => ry + Math.max(0, Math.floor((a - 11) / 11)) * 2.4 * smooth(1220, 1330, s) * (1 - smooth(2400, 2500, s));
// and drops away on the left, so the eye runs out over the tiled roofs towards Namsan
const seDown = (s, a, ry) => ry - 0.1 - Math.max(0, Math.floor((a - 11) / 11)) * 2.2 * smooth(1220, 1330, s) * (1 - smooth(2400, 2500, s));
// the restored stream: a stone channel below the street on the left
const seCanal = (s, a, ry) => {
  const w = smooth(2500, 2520, s) * (1 - smooth(3480, 3500, s));
  const deep = a <= 10.3 ? ry : a < 13 ? ry - ((a - 10.3) / 2.7) * 6 : a <= 25 ? ry - 6 : a < 30 ? ry - 6 + ((a - 25) / 5) * 6 : ry;
  return lerp(ry - 0.1, deep, w);
};
// the Han: a riverside park, then the broad water and the far bank
const seHan = (s, a, ry, level) => {
  const open = smooth(4640, 4760, s);
  const y = a < 30 ? ry - 0.1 - 0.6 * smooth(12, 30, a) : a < 38 ? lerp(ry - 0.7, level - 3, smooth(30, 38, a)) : a < 400 ? level - 3 : lerp(level - 3, level + 3.5, smooth(400, 425, a));
  return lerp(ry - 0.1, y, open);
};
const SE_GROUND = { pave: ['paving', [0.82, 0.8, 0.77]], verge: ['paving', [0.76, 0.74, 0.7]], land: ['paving', [0.6, 0.59, 0.56]], shore: ['soil', [0.5, 0.47, 0.42]] };
const SE_BUKCHON = { pave: ['paving', [0.8, 0.77, 0.72]], verge: ['paving', [0.72, 0.68, 0.62]], land: ['paving', [0.62, 0.6, 0.55]], shore: ['soil', [0.5, 0.47, 0.42]] };
const SE_PARK = { ...SE_GROUND, at: (s, d) => (d > 11.4 && d < 30 ? ['meadow', [1.0, 0.92, 0.46]] : null) };
const SE_PLAZA = { ...SE_GROUND, at: (s, d) => (s > 240 && s < 1140 && d < -17 && d > -27 && (s % 180) > 20 ? ['meadow', [0.86, 1.0, 0.44]] : null) };
const SE_GINKGO = ['leaf#ffdc30', 'leaf#f0c01c', 'leaf#c89c14'];

// ginkgo: a tall narrow crown of fan leaves, pure gold in late October
function seGinkgo(b, rnd, { h = 9, far = false } = {}) {
  limb(b, V(0, -0.2, 0), V(0, h * 0.45, 0), 0.24, 0.16, 'bark#8a7c68', far ? 4 : 8);
  limb(b, V(0, h * 0.45, 0), V(0, h * 0.95, 0), 0.16, 0.03, 'bark#8a7c68', far ? 4 : 6);
  const tiers = far ? 4 : 8;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = h * (0.34 + 0.62 * t), r = (1.9 - 1.45 * t * t) * (0.9 + rnd() * 0.25);
    leaves(b, rnd, (rnd() - 0.5) * 0.4, y, (rnd() - 0.5) * 0.4, r, h * 0.09, r, far ? 14 : 110, far ? 0.8 : 0.25, SE_GINKGO, { shell: 0.3 });
  }
}
// fallen ginkgo leaves lying on the paving
function seFallen(b, rnd, { n = 70, r = 1.6, tones = SE_GINKGO } = {}) {
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * r * 2, z = (rnd() - 0.5) * r * 2, a = rnd() * TAU, k = 0.07 + rnd() * 0.05;
    card(b, V(x, 0.01 + rnd() * 0.02, z), V(x + Math.cos(a) * k, 0.012, z + Math.sin(a) * k), V(x + Math.cos(a + 1.6) * k, 0.014, z + Math.sin(a + 1.6) * k), pick(rnd, tones), V(0, 1, 0));
  }
}
// dancheong: the green, red and blue painted timbers under a palace eave, along x
function dancheong(b, x0, x1, y, z) {
  b.box(x0, y, z - 0.12, x1, y + 0.34, z + 0.12, 'wood#2e7a62', { bottom: true });
  b.box(x0, y + 0.34, z - 0.2, x1, y + 0.52, z + 0.22, 'wood#a83220', { bottom: true });
  for (let x = x0 + 0.3; x < x1; x += 0.62) {
    b.box(x - 0.1, y + 0.05, z + 0.12, x + 0.1, y + 0.29, z + 0.15, 'paint#c8442a');
    ball(b, x, y + 0.17, z + 0.17, 0.045, 'paint#f4c83a', { seg: 6, steps: 3 });
    b.box(x + 0.21, y - 0.12, z, x + 0.37, y + 0.06, z + 0.24, 'paint#2a5a9a', { bottom: true });
  }
}
// Korean tiled roof: deep eaves lifting at the corners, white-plastered ridges
function seRoof(b, x, y, z, w, d, rise, { over = 1.3, lift = 0.6, guardians = false, gap = 0.62, tile = 'darktile#7c8288', under = 'wood#2e5a48', rafters = 'wood#8a3020' } = {}) {
  eastRoof(b, x, y, z, w, d, rise, { tile, over, lift, sag: 0.24, under, rafters, ends: false, gap });
  const rl = Math.max(0, (w - d) / 2);
  const ridge = 'plaster#e8e4da';
  b.beam(V(x - rl - 0.2, y + rise + 0.14, z), V(x + rl + 0.2, y + rise + 0.14, z), 0.3, ridge);
  b.beam(V(x - rl - 0.2, y + rise + 0.33, z), V(x + rl + 0.2, y + rise + 0.33, z), 0.14, tile);
  for (const s of [-1, 1]) {
    ball(b, x + s * (rl + 0.3), y + rise + 0.36, z, 0.2, tile, { seg: 7, steps: 4 });
    for (const t of [-1, 1]) {
      const p0 = V(x + s * rl, y + rise + 0.1, z), p1 = V(x + s * (w / 2 + over * 0.55), y + 0.22, z + t * (d / 2 + over * 0.55));
      b.beam(p0, p1, 0.2, ridge);
      if (guardians) for (let k = 1; k < 6; k++) { const p = p0.clone().lerp(p1, 0.45 + k * 0.1); ball(b, p.x, p.y + 0.2, p.z, 0.09, 'darktile#6a7076', { seg: 5, steps: 3 }); }
    }
  }
}
// Gwanghwamun: granite base with three arched passages under a two-storeyed gatehouse
function seGate(b, plate, { arches = [[-8, 4.2], [0, 5.4], [8, 4.2]], half = 15, deep = 9, high = 7.6 } = {}) {
  const granite = { l: 'stone', c: '#c9c2b4', glow: 0.22 };
  let x = -half;
  for (const [cx, w] of arches) {
    b.box(x, -1.5, -deep / 2, cx - w / 2, high, deep / 2, granite);
    // the arch itself, built from slices
    const n = 12, spring = 2.6, rad = w / 2;
    for (let i = 0; i < n; i++) {
      const x0 = cx - rad + (i * w) / n, x1 = x0 + w / n, mid = (x0 + x1) / 2 - cx;
      b.box(x0, spring + Math.sqrt(Math.max(0, rad * rad - mid * mid)), -deep / 2, x1, high, deep / 2, granite, { bottom: true });
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI, c = ((i + 1) / 16) * Math.PI;
      for (const z of [-deep / 2 - 0.04, deep / 2 + 0.04]) b.beam(V(cx - Math.cos(a) * (rad + 0.2), spring + Math.sin(a) * (rad + 0.2), z), V(cx - Math.cos(c) * (rad + 0.2), spring + Math.sin(c) * (rad + 0.2), z), 0.42, 'stone#ded8ca');
    }
    for (const s of [-1, 1]) b.box(cx + s * (rad - 0.14) - 0.12, 0, -deep / 2 + 0.4, cx + s * (rad - 0.14) + 0.12, spring + rad * 0.6, -deep / 2 + 2.6, 'door#8a2a1c');
    x = cx + w / 2;
  }
  b.box(x, -1.5, -deep / 2, half, high, deep / 2, granite);
  for (let y = 0.9; y < high; y += 0.95) for (const z of [-deep / 2 - 0.02, deep / 2 + 0.02]) for (let k = 0; k < arches.length + 1; k++) {
    const x0 = k === 0 ? -half : arches[k - 1][0] + arches[k - 1][1] / 2 + 0.3, x1 = k === arches.length ? half : arches[k][0] - arches[k][1] / 2 - 0.3;
    if (x1 > x0) b.box(x0, y - 0.02, z - 0.02, x1, y + 0.02, z + 0.02, 'stone#9a9488');
  }
  b.box(-half - 0.4, high, -deep / 2 - 0.4, half + 0.4, high + 0.35, deep / 2 + 0.4, 'stone#ded8ca', { bottom: true });
  // the low tiled parapet
  for (const s of [-1, 1]) {
    b.box(-half, high + 0.35, s * (deep / 2) - 0.25, half, high + 1.25, s * (deep / 2) + 0.25, granite);
    b.gable(0, high + 1.25, s * (deep / 2), half * 2, 0.6, 0.3, 'darktile#7c8288', { over: 0.14 });
    b.box(s * half - 0.25, high + 0.35, -deep / 2, s * half + 0.25, high + 1.25, deep / 2, granite);
  }
  // two storeys of red columns, lattice and painted brackets
  const storey = (y0, w, d, h) => {
    b.box(-w / 2, y0, -d / 2 + 0.3, w / 2, y0 + h, d / 2 - 0.3, 'wood#7a2a1c');
    const bays = Math.round(w / 3.4);
    for (let i = 0; i <= bays; i++) {
      const cx = -w / 2 + (i * w) / bays;
      for (const z of [-d / 2, d / 2]) b.cyl(cx, y0, z, 0.26, 0.24, h, 'wood#9a2c1c', { seg: 9 });
      if (i < bays) for (const s of [-1, 1]) b.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => b.quad(V(cx + 0.35, y0 + 0.5, d / 2 - 0.26), V(cx + w / bays - 0.35, y0 + 0.5, d / 2 - 0.26), V(cx + w / bays - 0.35, y0 + h - 0.35, d / 2 - 0.26), V(cx + 0.35, y0 + h - 0.35, d / 2 - 0.26), 'lattice#4a6a50'));
    }
    for (const s of [-1, 1]) b.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => dancheong(b, -w / 2 - 0.3, w / 2 + 0.3, y0 + h - 0.02, d / 2));
    for (const s of [-1, 1]) b.at(s * (w / 2), 0, 0, (s * Math.PI) / 2, () => dancheong(b, -d / 2, d / 2, y0 + h - 0.02, 0));
  };
  storey(high + 0.35, half * 1.62, deep - 2.2, 3.0);
  seRoof(b, 0, high + 3.85, 0, half * 1.62, deep - 2.2, 1.5, { over: 2.0, lift: 0.8 });
  storey(high + 4.6, half * 1.36, deep - 4, 2.7);
  seRoof(b, 0, high + 7.8, 0, half * 1.36, deep - 4, 2.9, { over: 1.9, lift: 0.95, guardians: true });
  b.sign(plate, 0, high + 6.0, (deep - 4) / 2 + 0.34, { width: plate.w, back: false });
}
// a guardian haetae on its plinth
function seHaetae(b) {
  const stone = { l: 'stone', c: '#d0c9b8', glow: 0.3 };
  b.box(-0.95, -1, -1.2, 0.95, 0.5, 1.2, 'stone#aaa494').box(-0.75, 0.5, -1, 0.75, 1.7, 1, 'stone#bcb6a6').box(-0.9, 1.7, -1.15, 0.9, 1.9, 1.15, 'stone#c8c2b2');
  limb(b, V(0, 2.3, -0.55), V(0, 3.0, 0.3), 0.6, 0.5, stone, 10);
  ball(b, 0, 2.35, -0.55, 0.6, stone, { seg: 10, steps: 7 });
  ball(b, 0, 3.45, 0.45, 0.52, stone, { seg: 12, steps: 8 });
  limb(b, V(0, 3.32, 0.7), V(0, 3.24, 1.02), 0.32, 0.24, stone, 9);
  for (const s of [-1, 1]) {
    limb(b, V(s * 0.34, 2.8, 0.35), V(s * 0.42, 1.95, 0.72), 0.2, 0.17, stone, 7);
    ball(b, s * 0.43, 2.0, 0.8, 0.21, stone, { seg: 8, steps: 5 });
    limb(b, V(s * 0.45, 2.45, -0.6), V(s * 0.6, 2.0, 0.0), 0.3, 0.17, stone, 7);
    ball(b, s * 0.2, 3.58, 0.9, 0.11, stone, { seg: 7, steps: 4 });
    ball(b, s * 0.2, 3.59, 0.99, 0.045, 'stone#6a6458', { seg: 6, steps: 3 });
  }
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU * 2, k = i < 13 ? 0.52 : 0.4, z = i < 13 ? 0.3 : 0.05; ball(b, Math.cos(a) * k, 3.4 + Math.sin(a) * k, z, 0.15, stone, { seg: 7, steps: 4 }); }
  tube(b, [V(0, 2.3, -1.05), V(0, 3.0, -1.1), V(0.1, 3.3, -0.8)], 0.18, 0.1, stone, 6);
}
// 12 m of palace wall: squared granite below, brick band, tiled coping
function sePalaceWall(b) {
  b.box(-6.02, -1.5, -0.55, 6.02, 2.2, 0.55, { l: 'stone', c: '#c4bdac', glow: 0.14 });
  b.box(-6.02, 2.2, -0.45, 6.02, 3.5, 0.45, { l: 'stone', c: '#b4aa98', glow: 0.14 });
  for (let x = -5.4; x < 6; x += 1.2) for (const z of [-0.47, 0.47]) b.box(x - 0.45, 2.55, z - 0.02, x + 0.45, 3.15, z + 0.02, 'brick#d8c4a0');
  b.gable(0, 3.5, 0, 12.04, 1.3, 0.6, 'darktile#7c8288', { over: 0.22 });
  b.beam(V(-6, 4.16, 0), V(6, 4.16, 0), 0.16, 'plaster#d8d4ca');
}
function seCornerPavilion(b) {
  b.box(-4.6, -1.5, -4.6, 4.6, 4.8, 4.6, { l: 'stone', c: '#c9c2b4', glow: 0.2 });
  for (const s of [-1, 1]) {
    b.box(-4.8, 4.8, s * 4.6 - 0.25, 4.8, 5.7, s * 4.6 + 0.25, 'stone#c9c2b4'); b.box(s * 4.6 - 0.25, 4.8, -4.6, s * 4.6 + 0.25, 5.7, 4.6, 'stone#c9c2b4');
  }
  for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6], [0, 2.6], [0, -2.6], [2.6, 0], [-2.6, 0]]) b.cyl(x, 4.8, z, 0.24, 0.22, 3.2, 'wood#9a2c1c', { seg: 9 });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => dancheong(b, -2.9, 2.9, 7.9, 2.6));
  seRoof(b, 0, 8.45, 0, 5.4, 5.3, 2.4, { over: 1.7, lift: 0.85, guardians: true });
}
// a hanok: stone plinth, timber frame with white plaster, paper lattice doors, curved tile roof
function seHanok(b, rnd, v, sign) {
  const w = [9.4, 7.8, 10.6][v], d = 5.2, h = 3.0, post = 'wood#5a3a24';
  b.box(-w / 2 - 0.6, -3.5, -d / 2 - 0.5, w / 2 + 0.6, 0.35, d / 2 + 0.6, 'rubble#b0a693');
  b.box(-w / 2 - 0.62, 0.35, -d / 2 - 0.52, w / 2 + 0.62, 0.5, d / 2 + 0.62, 'stone#c8c2b4');
  b.box(-w / 2, 0.5, -d / 2, w / 2, 1.35, d / 2, v === 1 ? 'brick#b89c84' : 'stone#b8b0a0');
  b.box(-w / 2 + 0.04, 1.35, -d / 2 + 0.04, w / 2 - 0.04, h + 0.2, d / 2 - 0.04, { l: 'plaster', c: '#f0e9da', glow: 0.04 });
  const bays = Math.round(w / 2.5);
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + (i * w) / bays;
    for (const z of [-d / 2, d / 2]) b.box(x - 0.1, 0.5, z - 0.1, x + 0.1, h + 0.15, z + 0.1, post);
    if (i === bays) continue;
    const x0 = x + 0.32, x1 = x + w / bays - 0.32, z = d / 2 + 0.02;
    const door = i === (v % bays);
    b.quad(V(x0, door ? 0.55 : 1.55, z), V(x1, door ? 0.55 : 1.55, z), V(x1, 2.55, z), V(x0, 2.55, z), { l: 'lattice', c: '#f4ead0', glow: 0.5 });
    b.beam(V(x0 - 0.06, 2.62, z), V(x1 + 0.06, 2.62, z), 0.1, post).beam(V(x0 - 0.06, door ? 0.55 : 1.5, z), V(x1 + 0.06, door ? 0.55 : 1.5, z), 0.1, post);
  }
  for (const y of [1.36, h + 0.12]) for (const z of [-d / 2 - 0.02, d / 2 + 0.04]) b.beam(V(-w / 2, y, z), V(w / 2, y, z), 0.16, post);
  seRoof(b, 0, h + 0.4, 0, w, d, 1.75, { over: 1.05, lift: 0.5, gap: 0.66, under: 'wood#6a4a30', rafters: 'wood#5a3a24' });
  if (sign) b.sign(sign, 0, 2.92, d / 2 + 0.2, { width: 2.0, back: true, edge: 'wood#3a2414' });
}
// the same house from across the valley: plinth, walls, dark roof with its white ridge
function seHanokFar(b, v) {
  const w = [9.4, 7.8, 10.6][v], d = 5.2;
  b.box(-w / 2 - 0.6, -3.5, -d / 2 - 0.5, w / 2 + 0.6, 0.5, d / 2 + 0.6, 'rubble#b0a693');
  b.box(-w / 2, 0.5, -d / 2, w / 2, 3.2, d / 2, 'plaster#e8e0d0');
  b.quad(V(-w * 0.36, 0.8, d / 2 + 0.02), V(w * 0.36, 0.8, d / 2 + 0.02), V(w * 0.36, 2.5, d / 2 + 0.02), V(-w * 0.36, 2.5, d / 2 + 0.02), { l: 'lattice', c: '#e8d8b8', glow: 0.5 });
  b.hip(0, 3.4, 0, w, d, 1.75, 'darktile#7c8288', { over: 1.05, lift: 0.5, sag: 0.24, seg: 4 });
  b.beam(V(-(w - d) / 2 - 0.2, 5.3, 0), V((w - d) / 2 + 0.2, 5.3, 0), 0.3, 'plaster#e8e4da');
}
// a courtyard wall with tile coping and a plank gate
function seYardWall(b, gate) {
  const wall = (x0, x1) => { b.box(x0, -3, -0.2, x1, 1.0, 0.2, 'rubble#aea48f'); b.box(x0, 1.0, -0.16, x1, 1.9, 0.16, 'brick#c4ac90'); b.gable((x0 + x1) / 2, 1.9, 0, x1 - x0, 0.46, 0.26, 'darktile#7c8288', { over: 0.12 }); };
  if (!gate) return wall(-5, 5);
  wall(-5, -1.3); wall(1.3, 5);
  for (const s of [-1, 1]) b.box(s * 1.2 - 0.14, -0.5, -0.24, s * 1.2 + 0.14, 2.5, 0.24, 'wood#5a3a24');
  for (const s of [-1, 1]) b.box(s * 0.53 - 0.51, 0, -0.06, s * 0.53 + 0.51, 2.3, 0.02, 'door#6a4428');
  seRoof(b, 0, 2.6, 0, 2.6, 1.3, 0.6, { over: 0.45, lift: 0.3, gap: 0.45, under: 'wood#5a3a24' });
}
// the terrace of brown onggi jars where soy, bean and pepper paste ferment
function seJars(b, rnd) {
  b.box(-3.2, -2, -1.6, 3.2, 0.5, 1.6, 'rubble#a89e8a');
  for (let i = 0; i < 16; i++) {
    const x = -2.7 + (i % 6) * 1.08 + (rnd() - 0.5) * 0.2, z = -1.05 + Math.floor(i / 6) * 0.95, k = 0.75 + rnd() * 0.45;
    b.lathe(x, 0.5, z, [[0.2 * k, 0], [0.42 * k, 0.28 * k], [0.45 * k, 0.55 * k], [0.34 * k, 0.82 * k], [0.24 * k, 0.9 * k], [0.28 * k, 0.96 * k]], { l: 'paint', c: pick(rnd, ['#4a2a1c', '#5a3420', '#3c2418']), rough: 0.25 }, { seg: 14 });
    b.lathe(x, 0.5 + 0.96 * k, z, [[0.33 * k, 0], [0.24 * k, 0.09 * k], [0.02, 0.14 * k]], 'paint#3c2418', { seg: 12 });
  }
}
// a canvas street-food tent with its warm light
function sePocha(b, rnd, sign) {
  const orange = { l: 'fabric', c: '#e8641c', glow: 0.22 };
  for (const [x, z] of [[-2.2, -1.4], [2.2, -1.4], [-2.2, 1.4], [2.2, 1.4]]) b.beam(V(x, 0, z), V(x, 2.2, z), 0.07, 'metal#c8ccd0');
  b.gable(0, 2.2, 0, 4.6, 3.0, 0.75, orange, { over: 0.18, wall: orange });
  b.quad(V(-2.2, 0.0, -1.45), V(2.2, 0.0, -1.45), V(2.2, 2.2, -1.45), V(-2.2, 2.2, -1.45), orange, { double: true });
  for (const s of [-1, 1]) b.quad(V(s * 2.25, 0, -1.4), V(s * 2.25, 0, 0.5), V(s * 2.25, 2.2, 0.5), V(s * 2.25, 2.2, -1.4), { l: 'glass', c: '#e89050', glow: 0.3 }, { double: true });
  b.box(-1.7, 0.75, 0.1, 1.7, 0.86, 0.8, 'metal#c8ccd0', { bottom: true }).box(-1.7, 0, 0.66, 1.7, 0.75, 0.74, 'fabric#b4481c');
  // red rice cakes in their pan, fish cake on skewers, steam trays
  b.box(-1.45, 0.86, 0.2, -0.45, 0.93, 0.72, 'metal#4a4c50');
  for (let i = 0; i < 40; i++) limb(b, V(-1.38 + rnd() * 0.86, 0.95, 0.26 + rnd() * 0.4), V(-1.3 + rnd() * 0.86, 0.96, 0.3 + rnd() * 0.4), 0.025, 0.025, 'paint#d8341a', 4);
  b.box(-0.2, 0.86, 0.2, 0.6, 1.02, 0.72, 'metal#9a9ea4');
  for (let i = 0; i < 12; i++) { const x = -0.14 + (i % 6) * 0.13, z = 0.34 + Math.floor(i / 6) * 0.22; b.beam(V(x, 0.98, z), V(x, 1.3, z), 0.012, 'wood#d8b878'); ball(b, x, 1.08, z, 0.045, 'paint#e8c080', { seg: 6, steps: 3, sy: 1.6 }); }
  person(b, rnd, 0.7, 0, -0.5, { arms: 'hold', top: '#3a2a2a', hat: 'cap' });
  for (const x of [-1.2, 0, 1.2]) { b.cyl(x, 0, 1.45, 0.17, 0.2, 0.46, 'paint#c8241a', { seg: 9 }); if (rnd() < 0.8) person(b, rnd, x, -0.04, 1.45, { pose: 'sit', arms: 'hold' }, Math.PI); }
  for (const x of [-1.1, 1.1]) ball(b, x, 2.05, 0.6, 0.11, { l: 'paint', c: '#ffdc90', glow: 2.8 }, { seg: 7, steps: 4 });
  b.sign(sign, 0, 2.5, 1.55, { width: 2.6, back: false });
}
// commercial block with stacked signs, the face of a Myeongdong street
function seNeon(b, rnd, v, shops, blades) {
  const w = [11, 9, 13][v], d = 10, floors = [4, 5, 3][v], h = 3.8 + floors * 3.1;
  const wall = ['plaster#d8d4cc', 'brick#b4705a', 'concrete#b8b4ac'][v];
  b.box(-w / 2, -1.5, -d / 2, w / 2, 0.15, d / 2 + 0.1, 'stone#8d867a');
  shopfront(b, -w / 2, w / 2, 0.15, d / 2, 3.65, { bays: 3, wall, frame: 'metal#3a3c40' });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.8, z: d / 2, floors, fh: 3.1, bays: Math.round(w / 2.6), wall, win: 'window', ww: 0.7, wh: 0.6, frame: 'metal#8a8e94', cornice: false });
  sidesAndBack(b, w, d, h, wall, { y0: 0 });
  flatRoof(b, w, d, h, wall);
  b.sign(shops[v % shops.length], -w / 4, 3.55, d / 2 + 0.12, { width: w * 0.44, back: false });
  b.sign(shops[(v + 1) % shops.length], w / 4, 3.55, d / 2 + 0.12, { width: w * 0.44, back: false });
  for (let k = 1; k < floors; k += 1) b.sign(shops[(v + k + 2) % shops.length], ((k % 2) * 2 - 1) * w * 0.16, 3.8 + k * 3.1 + 0.05, d / 2 + 0.1, { width: w * 0.56, back: false });
  // blade signs standing out from the wall
  for (const [i, x] of [[0, -w / 2 + 0.5], [1, w / 2 - 0.5], [2, 0.4]]) {
    if (i === 2 && v === 2) continue;
    const s = blades[(v * 2 + i) % blades.length];
    b.at(x, 0, d / 2 + 0.55, Math.PI / 2, () => { b.sign(s, 0, 6.4 + (i % 2) * 1.6, 0.06, { width: 0.8, back: false }).at(0, 0, 0, Math.PI, () => b.sign(s, 0, 6.4 + (i % 2) * 1.6, 0.06, { width: 0.8, back: false })); });
  }
  b.cyl(w / 4, h + 0.7, -2, 1.1, 1.1, 1.6, 'paint#3a8a5a', { seg: 12 });
}
// Myeongdong Cathedral: red and grey brick, pointed windows, one tall spire
function seCathedral(b) {
  const brick = { l: 'brick', c: '#c8705a', glow: 0.34 }, trim = { l: 'stone', c: '#d8d0c0', glow: 0.34 };
  b.box(-11, -3, -16, 11, 0.6, 8, 'rubble#a89e8a');
  const lancet = (x, y, z, w, h) => {
    b.quad(V(x - w / 2, y, z), V(x + w / 2, y, z), V(x + w / 2, y + h, z), V(x - w / 2, y + h, z), { l: 'archwindow', c: '#d8b070', glow: 0.6 });
    b.tri(V(x - w / 2, y + h, z), V(x + w / 2, y + h, z), V(x, y + h + w * 0.8, z), { l: 'glass', c: '#c89858', glow: 0.6 });
    for (const s of [-1, 1]) b.beam(V(x + (s * w) / 2, y + h, z + 0.05), V(x, y + h + w * 0.85, z + 0.05), 0.18, trim);
  };
  b.box(-6, 0.6, -15, 6, 12, 3, brick);
  b.gable(0, 12, -6, 18, 12, 5.5, 'tile#5a5458', { along: 'z', over: 0.4, wall: brick });
  for (const s of [-1, 1]) {
    b.box(s * 6 - (s > 0 ? 0 : 3), 0.6, -15, s * 6 + (s > 0 ? 3 : 0), 7, 2, brick);
    for (let z = -13; z < 2; z += 3.6) {
      b.at(s * 9.02, 0, z, (s * Math.PI) / 2, () => lancet(0, 2, 0, 1.3, 3));
      b.box(s * 9 - 0.4, 0.6, z + 1.5, s * 9 + 0.4, 8, z + 2.2, brick);
      b.at(s * 6.02, 0, z, (s * Math.PI) / 2, () => lancet(0, 8, 0, 1.2, 2.2));
    }
  }
  b.box(-4, 0.6, 2, 4, 25, 8, brick);
  for (const x of [-4, 4]) for (const z of [2, 8]) { b.box(x - 0.6, 0.6, z - 0.6, x + 0.6, 26.5, z + 0.6, brick); b.pyramid(x, 26.5, z, 1.4, 1.4, 2.6, trim); }
  b.box(-4.4, 25, 1.6, 4.4, 25.8, 8.4, trim, { bottom: true });
  lancet(0, 1, 8.06, 2.6, 2.6); lancet(-1.7, 9, 8.06, 1.2, 3.6); lancet(1.7, 9, 8.06, 1.2, 3.6); lancet(0, 17, 8.06, 1.8, 4);
  b.cyl(0, 14.6, 8.02, 0.1, 0.1, 0.1, trim);
  b.pyramid(0, 25.8, 5, 6.6, 5.4, 15, 'tile#4a4a52');
  b.beam(V(0, 40, 5), V(0, 43.4, 5), 0.22, 'metal#d8d4c4').beam(V(-0.9, 42.2, 5), V(0.9, 42.2, 5), 0.2, 'metal#d8d4c4');
}
// an arched footbridge over the stream, deck level with the street
function seCanalBridge(b) {
  for (const x of [-2.2, 2.2]) {
    for (let i = 0; i < 12; i++) {
      const u = (i / 12) * 2 - 1, w = ((i + 1) / 12) * 2 - 1;
      b.beam(V(x, -0.5 - 2.6 * u * u, -7 + u * 6.8), V(x, -0.5 - 2.6 * w * w, -7 + w * 6.8), 0.5, 'stone#c4beb0');
    }
  }
  b.box(-2.6, -0.34, -14, 2.6, 0.06, 0.2, 'paving#bcb4a4', { bottom: true });
  for (const x of [-2.5, 2.5]) b.railing(V(x, 0.06, 0), V(x, 0.06, -13.8), 1.0, 'metal#3a4048', { gap: 0.55 });
}
// one 8 m length of the stream's stone channel (local y 0 = the street)
function seChannel(b, rnd) {
  const stone = { l: 'stone', c: '#ccc6ba', glow: 0.2 };
  for (const [z0, z1] of [[-0.4, 0], [-13.6, -13.2]]) { b.box(-4.02, -6, z0, 4.02, 0.02, z1, stone); b.box(-4.02, 0.02, z0 - 0.08, 4.02, 0.18, z1 + 0.08, 'stone#d4cec0'); }
  b.box(-4.02, -6, -3.0, 4.02, -3.9, -0.4, 'paving#a8a090').box(-4.02, -6, -13.2, 4.02, -3.9, -10.6, 'paving#a8a090');
  b.box(-4.02, -6, -10.6, 4.02, -5.2, -3.0, 'rubble#6a6658');
  for (const z of [-0.55, -13.05]) b.box(-4, -3.55, z - 0.05, 4, -3.42, z + 0.05, { l: 'paint', c: '#ffc878', glow: 1.8 });
  rail(b, -4, 4, -0.2, { mat: 'metal#3a4048', gap: 2, y: 0.18, h: 0.9 });
  // reeds at the water's edge
  for (let i = 0; i < 9; i++) { const x = -3.6 + rnd() * 7, z = rnd() < 0.5 ? -3.2 : -10.4; b.at(x, -4.6, z, rnd() * 6, () => tuft(b, rnd, { h: 1.2, n: 16, r: 0.4, tones: ['leaf#c8b860', 'leaf#9aa044'], heads: 'fabric#f0e6cc' })); }
  for (let i = 0; i < 3; i++) { const x = -3 + rnd() * 6, z = rnd() < 0.5 ? -1.2 : -12.2; leaves(b, rnd, x, -3.4, z, 0.8, 0.55, 0.7, 26, 0.24, ['leaf#8ab03a', 'leaf#c8a832', 'leaf#5e8a30']); }
  // maples and vines spilling over the top of the walls
  if (rnd() < 0.8) leaves(b, rnd, -2 + rnd() * 4, -0.5, -13.0, 1.6, 0.8, 0.5, 40, 0.22, ['leaf#c85a1c', 'leaf#e0902a', 'leaf#7a9a34']);
}
// stepping stones across the stream, with people sitting on the warm stone beside it
function seChannelPeople(b, rnd) {
  seChannel(b, rnd);
  for (let z = -3.3; z > -10.4; z -= 0.95) b.box(-0.45, -5.2, z - 0.32, 0.45, -4.36, z + 0.32, 'stone#b8b2a6');
  person(b, rnd, 0, -4.36, -6.1, { pose: 'walk', top: pick(rnd, ['#c8342a', '#2a5a8a', '#e8b02a']) }, 0);
  for (let i = 0; i < 3; i++) person(b, rnd, -3 + i * 0.9, -4.3, -2.6, { pose: 'sit', top: pick(rnd, ['#3a3a40', '#d8c8a8', '#8a3a2a', '#2a6a5a']), legs: '#2a2c34' }, Math.PI + (rnd() - 0.5) * 0.5);
  person(b, rnd, 2.6, -3.9, -11.6, { pose: 'walk' }, Math.PI / 2);
}
function seBridgeSpan(b) {
  // 40 m of the Banpo deck running out over the river (local +x), a low dike bridge below
  b.box(0, 7.2, -5, 40.05, 8.6, 5, { l: 'concrete', c: '#c4c0b6', glow: 0.16 }, { bottom: true });
  for (const z of [-4.8, 4.8]) { b.box(0, 8.6, z - 0.1, 40, 9.5, z + 0.1, 'metal#8a9498'); b.box(0, 7.25, z - 0.05, 40, 7.45, z + 0.05 + 0.1, { l: 'paint', c: '#8ab8ff', glow: 1.4 }); }
  b.box(18.4, -5, -3.4, 21.6, 7.2, 3.4, 'concrete#a8a49a');
  b.box(0, -0.4, -3.6, 40.05, 0.5, 3.6, 'concrete#9a968c', { bottom: true });
  for (const x of [5, 15, 25, 35]) b.box(x - 0.8, -5, -2.6, x + 0.8, -0.4, 2.6, 'concrete#8a867c');
  for (let x = 4; x < 40; x += 8) for (const z of [-4.2, 4.2]) { b.cyl(x, 8.6, z, 0.1, 0.07, 6, 'metal#8a9498', { seg: 6 }); ball(b, x, 14.6, z, 0.26, { l: 'paint', c: '#ffe8b8', glow: 2.6 }, { seg: 6, steps: 3 }); }
}
function seNamsanTower(b) {
  b.cyl(0, -10, 0, 7, 6, 20, 'concrete#b4aca0', { seg: 14 });
  b.cyl(0, 10, 0, 4.2, 3.2, 110, 'concrete#d4cec4', { seg: 12 });
  for (const [y, r, h] of [[108, 9, 8], [118, 13, 9], [129, 11, 7], [138, 7, 5]]) b.cyl(0, y, 0, r, r * 1.05, h, { l: 'glass', c: '#7ac8e8' }, { seg: 20 });
  b.cyl(0, 143, 0, 6, 4, 4, 'concrete#d4cec4', { seg: 12 });
  for (let i = 0; i < 8; i++) b.cyl(0, 147 + i * 9, 0, 1.8 - i * 0.18, 1.6 - i * 0.18, 9.1, i % 2 ? 'paint#e8e4dc' : 'paint#c8321f', { seg: 8 });
  b.cyl(0, 20, 0, 4.4, 4.0, 3, { l: 'paint', c: '#3ac8ff', glow: 2 }, { seg: 14 });
  b.cyl(0, 96, 0, 3.8, 3.5, 4, { l: 'paint', c: '#3ac8ff', glow: 2 }, { seg: 14 });
}
function seLotte(b) {
  const H = 555;
  for (let k = 0; k < 24; k++) {
    const y0 = (k / 24) * H, y1 = ((k + 1) / 24) * H, r = (y) => 34 * (1 - 0.72 * Math.pow(y / H, 1.7)) * (y > H * 0.94 ? 0.8 : 1);
    b.lathe(0, 0, 0, [[r(y0), y0], [r(y1), y1]], 'glass#b8ccd8', { seg: 12 });
    if (k % 4 === 3) b.lathe(0, y1 - 2, 0, [[r(y1) + 0.6, 0], [r(y1) + 0.6, 1.6]], 'metal#d0d8e0', { seg: 12 });
  }
  for (const a of [0.3, 0.3 + Math.PI]) for (let k = 0; k < 12; k++) {
    const y0 = (k / 12) * H * 0.96, y1 = ((k + 1) / 12) * H * 0.96, r = (y) => 34.6 * (1 - 0.72 * Math.pow(y / H, 1.7));
    b.beam(V(Math.cos(a) * r(y0), y0, Math.sin(a) * r(y0)), V(Math.cos(a) * r(y1), y1, Math.sin(a) * r(y1)), 2.4, { l: 'paint', c: '#e8f4ff', glow: 1.6 });
  }
  b.cyl(0, H * 0.985, 0, 6, 3, 14, { l: 'paint', c: '#d8ecff', glow: 2.4 }, { seg: 10 });
}

function seoulInit(assets, kit) {
  const board = boardMaker(kit), vboard = vertical(kit);
  const P = partsFor(kit, 'se');
  const shops = [
    board('화장품', { w: 4, h: 0.62, bg: '#e8e4dc', fg: '#c01860', lit: 0.9 }),
    board('치킨 · 맥주', { w: 4, h: 0.62, bg: '#c8241a', fg: '#fff2c8', lit: 0.9 }),
    board('카페 · 디저트', { w: 4, h: 0.62, bg: '#1c3a2c', fg: '#f4e8c8', lit: 0.85 }),
    board('분식 · 떡볶이', { w: 4, h: 0.62, bg: '#f4b41c', fg: '#4a1a08', lit: 0.9 }),
    board('안경 · 렌즈', { w: 4, h: 0.62, bg: '#14355a', fg: '#ffffff', lit: 0.9 }),
    board('삼겹살 · 갈비', { w: 4, h: 0.62, bg: '#2a1c14', fg: '#ffb04a', lit: 0.9 }),
  ];
  const blades = [vboard('노래방', { bg: '#7a1ab0', fg: '#ffffff' }), vboard('약국', { bg: '#14803a', fg: '#ffffff' }), vboard('치과', { bg: '#1450a0', fg: '#ffffff' }), vboard('학원', { bg: '#f4f0e8', fg: '#1a2a6a' }), vboard('만화카페', { bg: '#e8581c', fg: '#ffffff' }), vboard('PC방', { bg: '#101828', fg: '#4ae8ff' })];
  const tents = [board('포장마차', { w: 2.6, h: 0.5, bg: '#a81c10' }), board('떡볶이 · 어묵', { w: 2.6, h: 0.5, bg: '#a81c10' })];
  const names = {
    plate: board('光化門', { w: 4.6, h: 1.5, bg: '#121212', fg: '#e8c25a', size: 1.0, lit: 0.6 }),
    south: vboard('崇禮門', { w: 1.3, step: 1.15, bg: '#121212', fg: '#e8d8a0', lit: 0.6 }),
    tea: board('전통찻집', { w: 2.0, h: 0.46, bg: '#3a2414', fg: '#f4e4c0' }),
    pottery: board('도자기 공방', { w: 2.0, h: 0.46, bg: '#e8e0cc', fg: '#2a4a3a', lit: 0.15 }),
    chestnut: board('군밤 · 호떡', { w: 2.0, h: 0.46, bg: '#8a2a10' }),
    bukchon: board(['북촌 한옥마을', '정숙해 주세요'], { w: 2.4, h: 0.9, bg: '#2a3a4a', fg: '#ffffff', lit: 0.2 }),
    stream: board('청계천', { w: 2.0, h: 0.56, bg: '#1c4a6a', fg: '#ffffff', lit: 0.3 }),
    park: board('반포 한강공원', { w: 3.2, h: 0.6, bg: '#14503a', fg: '#ffffff', lit: 0.3 }),
  };

  for (let v = 0; v < 2; v++) P.lod(`ginkgo${v}`, (b, far) => seGinkgo(b, kit.rng(401 + v), { h: 9 - v * 1.4, far }));
  P.lod('pine', (b, far) => flatPine(b, kit.rng(404), { h: 7.5, far, bark: 'bark#a86848' }));
  P.lod('maple', (b, far) => broadTree(b, kit.rng(405), { h: 6.4, r: 2.8, tones: ['leaf#d8321c', 'leaf#b02014', 'leaf#7a180c'], leaf: 0.3, far }));
  P.lod('zelkova', (b, far) => broadTree(b, kit.rng(406), { h: 8.5, r: 3.6, tones: ['leaf#d08428', 'leaf#a8621c', 'leaf#6a4a1a'], far, fork: 0.3 }));
  P.add('hillfar', (b) => broadTree(b, kit.rng(407), { h: 7, r: 3.6, tones: ['leaf#c87a22', 'leaf#9a4a1a', 'leaf#5a5a22'], far: true, fork: 0.2 }), { castShadow: false });
  P.add('pinefar', (b) => flatPine(b, kit.rng(408), { h: 8, far: true }), { castShadow: false });
  P.lod('persimmon', (b, far) => {
    const r = kit.rng(409);
    broadTree(b, r, { h: 4.6, r: 2.3, tones: ['leaf#b8741c', 'leaf#8a5a1c', 'leaf#5a4a18'], density: 0.34, clumps: 5, fork: 0.28, far });
    for (let i = 0; i < (far ? 14 : 46); i++) { const a = r() * TAU, k = 0.7 + r() * 1.5; ball(b, Math.cos(a) * k, 2.2 + r() * 2.1, Math.sin(a) * k, far ? 0.15 : 0.11, i % 3 ? 'paint#f2841c' : 'paint#e85a14', { seg: 5, steps: far ? 2 : 3 }); }
  });
  P.small('fallen', (b) => seFallen(b, kit.rng(410)), { castShadow: false });
  P.small('silver', (b) => { const r = kit.rng(411); tuft(b, r, { h: 1.35, n: 46, r: 0.42, tones: ['leaf#b8a860', 'leaf#9a9248'], heads: 'fabric#f4ecd8' }); });
  P.small('cosmos', (b) => {
    const r = kit.rng(412);
    for (let i = 0; i < 17; i++) {
      const x = (r() - 0.5) * 1.5, z = (r() - 0.5) * 1.5, y = 0.45 + r() * 0.45;
      b.beam(V(x, 0, z), V(x, y, z), 0.012, 'leaf#5a7a34');
      const c = pick(r, ['#f472a8', '#fbe4ec', '#d8307a', '#f472a8']);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU, q = a + 0.75; card(b, V(x, y, z), V(x + Math.cos(a) * 0.085, y + 0.02, z + Math.sin(a) * 0.085), V(x + Math.cos(q) * 0.085, y + 0.02, z + Math.sin(q) * 0.085), `fabric${c}`, V(0, 1, 0)); }
      ball(b, x, y + 0.02, z, 0.025, 'paint#f4c81e', { seg: 4, steps: 2 });
    }
  });
  P.add('gate', (b) => seGate(b, names.plate));
  P.add('southgate', (b) => {
    seGate(b, names.south, { arches: [[0, 5]], half: 12, deep: 9, high: 6.6 });
    for (const s of [-1, 1]) { b.box(s * 12, -1.5, -2, s * 17, 3.2, 2, 'stone#c9c2b4'); b.gable(s * 14.5, 3.2, 0, 5, 1.4, 0.5, 'darktile#7c8288', { over: 0.2 }); }
  });
  P.add('haetae', (b) => seHaetae(b));
  P.add('wall', (b) => sePalaceWall(b));
  P.add('corner', (b) => seCornerPavilion(b));
  for (let v = 0; v < 3; v++) P.lod(`hanok${v}`, (b, far) => (far ? seHanokFar(b, v) : seHanok(b, kit.rng(420 + v), v, null)));
  for (let v = 0; v < 3; v++) P.add(`hanokfar${v}`, (b) => seHanokFar(b, v), { castShadow: false });
  P.add('teahouse', (b) => seHanok(b, kit.rng(424), 0, names.tea));
  P.add('yard0', (b) => seYardWall(b, false));
  P.add('yard1', (b) => seYardWall(b, true));
  P.add('jars', (b) => seJars(b, kit.rng(425)));
  for (let v = 0; v < 2; v++) P.add(`pocha${v}`, (b) => sePocha(b, kit.rng(430 + v), tents[v]));
  for (let v = 0; v < 3; v++) P.add(`neon${v}`, (b) => seNeon(b, kit.rng(440 + v), v, shops, blades));
  P.add('cathedral', (b) => seCathedral(b));
  P.add('channelp', (b) => seChannelPeople(b, kit.rng(437)));
  P.add('channel', (b) => seChannel(b, kit.rng(450)));
  P.add('canalbridge', (b) => seCanalBridge(b));
  P.add('span', (b) => seBridgeSpan(b));
  for (let v = 0; v < 3; v++) P.add(`tower${v}`, (b) => glassTower(b, [30, 36, 26][v], [28, 24, 26][v], [96, 72, 140][v], { tint: ['#a8bccc', '#c4b8a0', '#8aa4b8'][v], steps: [1, 2, 1][v], fins: v === 0 ? 4 : 0 }));
  P.add('office', (b) => {
    const wall = { l: 'stone', c: '#d0c8b8', glow: 0.1 };
    b.box(-17, -1.5, -10, 17, 0.2, 10, 'stone#8d867a');
    shopfront(b, -17, 17, 0.2, 10, 5, { bays: 9, wall, frame: 'metal#3a3c40' });
    b.facade({ x0: -17, x1: 17, y0: 5.2, z: 10, floors: 7, fh: 3.4, bays: 12, wall, win: 'window', ww: 0.66, wh: 0.64, frame: 'metal#6a7078' });
    sidesAndBack(b, 34, 20, 29, wall, { y0: 0 });
    flatRoof(b, 34, 20, 29, wall);
  });
  P.add('tower63', (b) => {
    for (let k = 0; k < 20; k++) {
      const y0 = k * 12.4, y1 = (k + 1) * 12.4, w = (y) => 24 - 8 * Math.sin((Math.PI * y) / 500);
      for (const [a, c] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) {
        b.quad(V(a[0] * w(y0), y0, a[1] * w(y0) * 0.7), V(c[0] * w(y0), y0, c[1] * w(y0) * 0.7), V(c[0] * w(y1), y1, c[1] * w(y1) * 0.7), V(a[0] * w(y1), y1, a[1] * w(y1) * 0.7), 'glass#e8b450', { uv: [[0, y0 / 12.8], [3.6, y0 / 12.8], [3.6, y1 / 12.8], [0, y1 / 12.8]] });
      }
    }
    b.box(-20, 248, -14, 20, 250, 14, 'metal#c8a050');
  });
  P.add('farbank', (b) => {
    b.box(-40, -6, -5, 40, 1.6, 5, 'stone#8f887a');
    const r = kit.rng(455);
    for (let x = -38; x <= 38; x += 4) ball(b, x, 2.6, 4.6, 0.42, { l: 'paint', c: '#ffd890', glow: 3 }, { seg: 6, steps: 3 });
    for (let x = -34; x <= 34; x += 9) leaves(b, r, x, 4, -1, 4, 2.6, 3, 34, 2.2, ['leaf#8a7a2a', 'leaf#6a6a24', 'leaf#4a4a1c'], { shell: 0.5 });
  });
  P.add('apartments', (b) => {
    // the pale slab apartment blocks that line the river, numbered like every Korean estate
    for (const [x, h] of [[-30, 66], [0, 78], [30, 60]]) b.at(x, 0, 0, 0, () => {
      const wall = { l: 'plaster', c: '#e8e2d4', glow: 0.06 };
      const n = Math.round(h / 3);
      b.quad(V(-11, 0, 6), V(11, 0, 6), V(11, n * 3, 6), V(-11, n * 3, 6), { l: 'window', c: '#e8e2d4' }, { uv: [[0, 0], [8, 0], [8, n], [0, n]] });
      for (let y = 3; y < n * 3; y += 6) b.box(-11.1, y - 0.12, 5.9, 11.1, y + 0.12, 6.25, 'plaster#c4bcae', { bottom: true });
      for (const x of [-5.5, 0, 5.5]) b.box(x - 0.3, 0, 5.9, x + 0.3, n * 3, 6.35, wall);
      sidesAndBack(b, 22, 12, n * 3, wall, { y0: 0 });
      b.box(-6, Math.round(h / 3) * 3, -4, 6, Math.round(h / 3) * 3 + 4, 4, 'plaster#c8a890');
    });
  });
  P.add('lamp', (b) => {
    b.cyl(0, -0.2, 0, 0.12, 0.08, 8.8, 'metal#44504c', { seg: 8 });
    b.beam(V(0, 8.2, 0), V(0, 8.8, 1.7), 0.08, 'metal#44504c');
    b.box(-0.2, 8.64, 1.5, 0.2, 8.86, 2.15, 'metal#44504c').box(-0.16, 8.6, 1.6, 0.16, 8.66, 2.08, { l: 'glass', c: '#fff0d0', glow: 2.6 });
  });
  P.add('delivery', (b) => scooterBike(b, kit.rng(460), { body: '#1c2c4a', box: '#c8241a', rider: { top: '#1c1e22', helmet: '#e8e6e0' } }));
  P.add('bus', (b) => {
    // Seoul's blue trunk-route city bus (no operator livery)
    const blue = 'paint#1f5ab0', glass = { l: 'glass', c: '#9ab4c4', glow: 0.35 };
    b.box(-1.25, 0.55, -5.5, 1.25, 1.55, 5.5, blue, { bottom: true });
    b.box(-1.25, 2.6, -5.5, 1.25, 3.15, 5.5, blue);
    b.box(-1.15, 3.15, -3.5, 1.15, 3.4, 2.5, 'paint#d8dce0');
    for (const s of [-1, 1]) {
      b.quad(V(s * 1.22, 1.55, -5.4), V(s * 1.22, 1.55, 5.4), V(s * 1.22, 2.6, 5.4), V(s * 1.22, 2.6, -5.4), glass, { double: true });
      for (let z = -5.4; z <= 5.4; z += 1.55) b.box(s * 1.25 - 0.05, 1.55, z - 0.06, s * 1.25 + 0.05, 2.6, z + 0.06, 'paint#14305a');
      for (const z of [-3.6, 3.4]) { b.at(s * 1.12, 0, z, 0, () => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, c = ((i + 1) / 16) * TAU; b.tri(V(0, 0.52, 0), V(0, 0.52 + Math.sin(a) * 0.52, Math.cos(a) * 0.52), V(0, 0.52 + Math.sin(c) * 0.52, Math.cos(c) * 0.52), 'paint#141416'); b.tri(V(0, 0.52, 0), V(0, 0.52 + Math.sin(c) * 0.52, Math.cos(c) * 0.52), V(0, 0.52 + Math.sin(a) * 0.52, Math.cos(a) * 0.52), 'paint#141416'); } ball(b, 0, 0.52, 0, 0.18, 'metal#c8ccd0', { seg: 8, steps: 4 }); }); }
    }
    for (const z of [-5.52, 5.52]) b.quad(V(-1.2, 1.4, z), V(1.2, 1.4, z), V(1.2, 2.75, z), V(-1.2, 2.75, z), glass, { double: true });
    for (const x of [-0.9, 0.9]) { b.box(x - 0.18, 0.8, -5.56, x + 0.18, 1.0, -5.5, { l: 'glass', c: '#fff4d8', glow: 2 }); b.box(x - 0.14, 0.9, 5.5, x + 0.14, 1.1, 5.56, { l: 'paint', c: '#e02a1a', glow: 1.6 }); }
    b.box(-0.8, 2.82, -5.56, 0.8, 3.08, -5.5, { l: 'paint', c: '#ffcf4a', glow: 1.6 });
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, pave = f.half + sg.pavement, y = f.roadY(s);
      if (s % 34 === 8) for (const side of [-1, 1]) {
        if (id === 'cheonggye' && side < 0) continue;
        f.put('se_lamp', s, side * (f.half + 0.5), { y: y - 0.05, rot: f.heading(s) - side * Math.PI / 2 });
      }
      // drifts of yellow leaves under the ginkgo
      if (s % 5 === 2 && (id === 'sejong' || id === 'bukchon')) for (const side of [-1, 1]) f.put('se_fallen', s, side * (f.half + 1.2 + hash(s + side) * 1.6), { y: y - 0.02, rot: hash(s * 3) * 6 });
      if (id === 'sejong' && s % 42 === 21) for (const side of [-1, 1]) {
        if (side < 0 && s > 300) continue;
        const d = side * (pave + 16);
        if (f.free(s, d, 14)) { f.put('se_office', s, d, { face: 'road', y: y - 0.1, scale: [1.1, 0.75 + hash(s + side * 9) * 0.5, 1] }); f.reserve(s - 20, s + 20, d - 11, d + 11); }
      }
      // the ministry blocks across Gwanghwamun Square
      if (id === 'sejong' && s > 300 && s < 1160 && s % 42 === 21) { const d = -(pave + 36); if (f.free(s, d, 14)) f.put('se_office', s, d, { face: 'road', y: y - 0.1, scale: [1.1, 0.7 + hash(s * 9) * 0.45, 1] }); }
      if (id === 'bukchon') {
        // hanok stepping up the hill, yard walls along the lane
        for (const [row, step] of [[0, 13], [1, 12], [2, 12.5], [3, 13.5]]) {
          if (s % Math.round(step) !== 3) continue;
          const d = 17.5 + row * 11 + (hash(s + row * 31) - 0.5) * 2;
          if (s > 1260 && s < 2420 && f.free(s, d, 5) && hash(s * 1.7 + row) < 0.93) f.put(`se_hanok${row ? 'far' : ''}${(hash(s * 2.3 + row) * 3) | 0}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.1 });
          // and the roofs stepping down on the other side
          if (row < 3 && s > 1260 && s < 2420 && f.free(s, -d, 5) && hash(s * 2.9 + row) < 0.86) f.put(`se_hanokfar${(hash(s * 3.7 + row) * 3) | 0}`, s, -d, { face: 'road', y: f.groundY(s, -d) - 0.2 });
        }
        if (s % 10 === 5) for (const side of [-1, 1]) {
          const d = side * (pave + 0.5);
          if (f.free(s, d, 2)) f.put(hash(s + side * 3) < 0.3 ? 'se_yard1' : 'se_yard0', s, d, { face: 'road', y: y - 0.08 });
          if (side < 0 && s % 20 === 15 && f.free(s, -(pave + 8), 5)) f.put(`se_hanok${(hash(s) * 3) | 0}`, s, -(pave + 8), { face: 'road', y: y - 0.08 });
        }
      }
      if (id === 'cheonggye') {
        if (s % 8 === 4 && s > 2510 && s < 3492) f.put(s % 40 === 36 ? 'se_channelp' : 'se_channel', s, -12.2, { face: 'road', y });
        if (s % 40 === 20) {
          const v = (hash(s) * 3) | 0;
          f.put(`se_tower${v}`, s, -(72 + hash(s * 3) * 24), { face: 'road', y: y - 0.2, scale: 0.85 });
          f.put('se_office', s + 14, pave + 15, { face: 'road', y: y - 0.1, scale: [0.9, 0.6 + hash(s * 5) * 0.7, 1] });
        }
      }
      if (id === 'myeongdong' && s % 14 === 7) for (const side of [-1, 1]) {
        const d = side * (pave + 6.5);
        if (!f.free(s, d, 6)) continue;
        const v = (hash(s * 1.9 + side * 4) * 3) | 0, w = [11, 9, 13][v];
        f.put(`se_neon${v}`, s, d, { face: 'road', y: y - 0.08, scale: [13.6 / w, 0.94 + hash(s + side) * 0.16, 1] });
        f.reserve(s - 7, s + 7, d - 6, d + 6);
      }
      if (id === 'myeongdong' && s % 60 === 30) f.put(`se_tower${(hash(s) * 3) | 0}`, s, (hash(s * 7) < 0.5 ? -1 : 1) * (60 + hash(s * 3) * 30), { face: 'road', y: y - 0.2 });
      if (id === 'hangang') {
        if (s % 80 === 40 && s > 4760) { f.put('se_farbank', s, 408, { y: -1.5, rot: f.heading(s) - Math.PI / 2 }); f.put('se_apartments', s + 20, 452 + hash(s) * 40, { face: 'road', y: 1.5 }); }
        if (s % 44 === 22) { const d = -(pave + 22 + hash(s) * 10); f.put(hash(s * 3) < 0.5 ? 'se_apartments' : `se_tower${(hash(s) * 3) | 0}`, s, d, { face: 'road', y: y - 0.2, scale: hash(s * 3) < 0.5 ? [0.6, 0.55, 0.6] : 0.6 }); }
      }
    }
  };

  const stroll = (b, r, n, x0, x1, z, o = {}) => { for (let i = 0; i < n; i++) person(b, r, x0 + ((x1 - x0) * (i + r() * 0.6)) / n, o.y || 0, z + (r() - 0.5) * (o.dz ?? 1), { pose: o.pose || (r() < 0.55 ? 'walk' : 'stand'), top: pick(r, ['#2c2a28', '#c8b8a0', '#8a8478', '#3a4a62', '#e4ded0', '#5a3a2c']), ...o }, o.ry ?? (r() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (r() - 0.5) * 0.5); };
  // hanbok: a short jacket over a full skirt for women, long robes for men
  const hanbok = (b, r, x, z, woman, ry) => person(b, r, x, 0, z, woman
    ? { top: pick(r, ['#f4e8d8', '#f8c8d0', '#c8e0d4', '#fff4c8']), skirt: pick(r, ['#c8386a', '#3a5a9a', '#2e7a6a', '#d8603a', '#7a3a7a']), long: true, sleeves: true, bun: true, pose: 'walk' }
    : { top: pick(r, ['#2a4a7a', '#7a2a3a', '#3a5a4a']), skirt: pick(r, ['#2a3a5a', '#d8d0c0']), long: false, legs: '#d8d4cc', sleeves: true, pose: 'walk', hat: 'brim', hatColor: '#141414' }, ry);
  for (let v = 0; v < 2; v++) P.add(`crowd${v}`, (b) => stroll(b, kit.rng(480 + v), 11, -34, 34, 0, { dz: 1.2 }));
  const events = {
    ginkgoavenue(f) {
      for (let i = 0; i < 12; i++) { const s = f.at + i * 8; for (const side of [-1, 1]) f.put(`se_ginkgo${i % 2}`, s, side * (f.half + 2.2), { y: f.roadY(s) - 0.05, rot: i * 1.3, scale: 1.12 }); }
      f.build((b) => { const r = kit.rng(470); stroll(b, r, 6, -10, 10, 0); for (const x of [-4, 6]) person(b, r, x, 0, 0.6, { arms: 'hold', top: '#c8b8a0' }, Math.PI); }, f.at + 45, f.half + 3, { face: 'road', y: f.roadY(f.at + 45) - 0.05 });
    },
    gwanghwamun(f) {
      // the palace gate faces the avenue that leads to it
      f.put('se_gate', f.at, -(f.half + 24), { face: 'road', y: f.roadY(f.at) - 0.12 });
      for (const ds of [-21, 21]) f.put('se_haetae', f.at + ds, -(f.half + 9), { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (const ds of [-30, -42, -54, 30, 42, 54]) f.put('se_wall', f.at + ds, -(f.half + 23), { face: 'road', y: f.roadY(f.at) - 0.1 });
      f.build((b) => { const r = kit.rng(471); for (let i = 0; i < 9; i++) hanbok(b, r, -16 + i * 4 + r(), (r() - 0.5) * 5, i % 3 !== 2, r() * TAU); stroll(b, r, 8, -18, 18, 2, { dz: 3 }); }, f.at, -(f.half + 14), { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    guards(f) {
      // royal guards in coloured robes holding the gate; they stand down when the palace closes
      const posted = f.build((b) => {
        const r = kit.rng(472);
        const robes = ['#b8201c', '#1c3a8a', '#d8a41c', '#b8201c', '#1c6a4a', '#1c3a8a'];
        for (let i = 0; i < 6; i++) {
          const x = -12.5 + i * 5;
          person(b, r, x, 0, 0, { top: robes[i], skirt: robes[i], long: false, legs: '#2a2a2c', sash: '#14141a', sleeves: true, hat: 'brim', hatColor: '#121212', arms: 'hold', extra: (bb, { head }) => { ball(bb, head.x, head.y + 0.22, head.z, 0.05, 'fabric#c8241a', { seg: 7, steps: 4 }); } });
          b.cyl(x + 0.28, 0, 0.24, 0.03, 0.025, 3.4, 'wood#4a2a18', { seg: 6 });
          b.tri(V(x + 0.28, 3.4, 0.24), V(x + 0.28, 2.5, 0.24), V(x + 1.5, 2.95, 0.3), `fabric${robes[(i + 2) % 6]}`);
          b.tri(V(x + 0.28, 3.4, 0.24), V(x + 1.5, 2.95, 0.3), V(x + 0.28, 2.5, 0.24), `fabric${robes[(i + 2) % 6]}`);
          ball(b, x + 0.28, 3.45, 0.24, 0.07, 'metal#c8a040', { seg: 6, steps: 3 });
        }
        b.cyl(14.5, 0.5, 0, 0.55, 0.55, 0.7, 'paint#a8241a', { seg: 14 }).cyl(14.5, 1.2, 0, 0.57, 0.57, 0.05, 'fabric#e8dcc0', { seg: 14 });
        person(b, r, 13.5, 0, 0, { top: '#d8a41c', hat: 'brim', hatColor: '#121212', arms: 'out' }, Math.PI / 2);
      }, f.at - 50, -(f.half + 15), { face: 'road', y: f.roadY(f.at - 50) - 0.1 });
      return { setNight: (n) => { posted.visible = n < 0.5; } };
    },
    palacewall(f) {
      for (let k = 0; k < 17; k++) { const s = f.at + k * 12; f.put('se_wall', s, -(f.half + 8), { face: 'road', y: f.roadY(s) - 0.1 }); }
      for (let k = 0; k < 12; k++) { const s = f.at + 6 + k * 17; f.put(`se_ginkgo${k % 2}`, s, -(f.half + 4.4), { y: f.roadY(s) - 0.05, rot: k }); f.put('se_fallen', s + 3, -(f.half + 4.6), { y: f.roadY(s) - 0.02 }); }
      for (let k = 0; k < 10; k++) { const s = f.at + 14 + k * 19; f.put('se_pine', s, -(f.half + 14 + (k % 3) * 4), { y: f.roadY(s) - 0.1, rot: k * 2 }); }
    },
    hanbokwalk(f) {
      f.build((b) => { const r = kit.rng(f.at | 0); for (let i = 0; i < 7; i++) hanbok(b, r, -7 + i * 2.1 + r(), (r() - 0.5) * 1.4, i % 3 !== 1, Math.PI / 2 + (i % 2) * Math.PI + (r() - 0.5)); }, f.at, -(f.half + 2.4), { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    ginkgophoto(f) {
      for (const ds of [-10, 0, 10]) { f.put('se_ginkgo0', f.at + ds, f.half + 5, { y: f.roadY(f.at + ds) - 0.05, rot: ds, scale: 1.3 }); f.put('se_fallen', f.at + ds, f.half + 3.4, { y: f.roadY(f.at + ds) - 0.02, scale: 1.6 }); }
      f.build((b) => { const r = kit.rng(473); hanbok(b, r, -2, 0, true, 0.2); hanbok(b, r, -0.8, 0.2, true, -0.2); person(b, r, -1.4, 0, 2.2, { pose: 'crouch', arms: 'hold', top: '#2c2a28' }, Math.PI); stroll(b, r, 4, 3, 10, 0); }, f.at, f.half + 2.6, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    dongsipjagak(f) {
      f.put('se_corner', f.at, -(f.half + 11), { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (const ds of [14, 26, 38]) f.put('se_wall', f.at - ds + 3, -(f.half + 12), { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    hanoklane(f) {
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 1.6, 0), 0.1, 'metal#3a4048'); b.sign(names.bukchon, 0, 2.0, 0.06, { width: 2.0 }); }, f.at, f.half + 1.6, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      for (let k = 0; k < 4; k++) { const s = f.at + 20 + k * 14, d = f.half + 8.6; f.put(`se_hanok${k % 3}`, s, d, { face: 'road', y: f.roadY(s) - 0.1 }); f.reserve(s - 6, s + 6, d - 4, d + 4); }
    },
    teahouse(f) {
      f.put('se_teahouse', f.at, -(f.half + 7), { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.build((b) => { const r = kit.rng(474); for (const x of [-3, 2.6]) { b.box(x - 1.1, 0.35, -0.8, x + 1.1, 0.45, 0.8, 'wood#8a6038', { bottom: true }); for (const [a, c] of [[-1, -0.7], [1, -0.7], [-1, 0.7], [1, 0.7]]) b.beam(V(x + a, 0, c), V(x + a, 0.35, c), 0.08, 'wood#5a3a24'); b.cyl(x, 0.45, 0, 0.28, 0.28, 0.14, 'wood#6a4428', { seg: 10 }); b.lathe(x, 0.6, 0, [[0.05, 0], [0.11, 0.06], [0.07, 0.14], [0.02, 0.16]], 'paint#8ab4a0', { seg: 10 }); for (const s of [-1, 1]) person(b, r, x + s * 0.75, -0.02, 0, { pose: 'sit', arms: 'hold' }, -s * Math.PI / 2); } }, f.at, -(f.half + 3), { face: 'road', y: f.roadY(f.at) - 0.05 });
      f.reserve(f.at - 6, f.at + 6, -(f.half + 11), -(f.half + 1));
    },
    persimmonyard(f) {
      for (const [ds, d] of [[-9, 6.5], [0, 7.5], [9, 6]]) f.put('se_persimmon', f.at + ds, f.half + d, { y: f.roadY(f.at + ds) - 0.1, rot: ds });
      f.build((b) => { for (const x of [-10, 0, 10]) b.at(x, 0, 0, 0, () => seYardWall(b, x === 0)); }, f.at, f.half + 3.6, { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.reserve(f.at - 14, f.at + 14, f.half + 3, f.half + 9);
    },
    pottery(f) {
      f.put('se_hanok1', f.at, -(f.half + 8), { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.build((b) => {
        const r = kit.rng(475);
        for (const [y, z] of [[0.5, 0], [1.05, -0.4]]) b.box(-2.4, y - 0.08, z - 0.25, 2.4, y, z + 0.25, 'wood#8a6038', { bottom: true });
        for (const x of [-2.3, 2.3]) b.box(x - 0.05, 0, -0.65, x + 0.05, 1.05, 0.25, 'wood#5a3a24');
        for (let i = 0; i < 20; i++) { const x = -2.1 + (i % 10) * 0.47, y = i < 10 ? 0.5 : 1.05, z = i < 10 ? 0 : -0.4, k = 0.7 + r() * 0.6; b.lathe(x, y, z, [[0.07 * k, 0], [0.16 * k, 0.12 * k], [0.14 * k, 0.24 * k], [0.06 * k, 0.33 * k], [0.08 * k, 0.37 * k]], { l: 'paint', c: pick(r, ['#8ab4a0', '#a8c4b0', '#e8e4d8', '#6a9488']), rough: 0.2 }, { seg: 14 }); }
        person(b, r, 3.1, 0, 0, { pose: 'sit', arms: 'hold', top: '#4a5a6a' }, -0.6);
        b.sign(names.pottery, 0, 1.8, -0.4, { width: 2.2 });
      }, f.at, -(f.half + 2.7), { face: 'road', y: f.roadY(f.at) - 0.05 });
      f.reserve(f.at - 6, f.at + 6, -(f.half + 12), -(f.half + 1));
    },
    onggi(f) {
      for (const ds of [-4, 3]) f.put('se_jars', f.at + ds * 1.2, f.half + 6.4, { face: 'road', y: f.roadY(f.at) - 0.1 });
      f.build((b) => { const r = kit.rng(476); person(b, r, 0, 0, 0, { pose: 'bend', top: '#7a4a6a', arms: 'out', bun: true }, Math.PI); }, f.at, f.half + 4.4, { face: 'road', y: f.roadY(f.at) - 0.05 });
      f.reserve(f.at - 10, f.at + 10, f.half + 3, f.half + 10);
    },
    rooftops(f) {
      // the lane's famous view: a stair of tiled roofs with Namsan beyond
      for (let k = 0; k < 6; k++) f.put(`se_hanok${k % 3}`, f.at + k * 9, -(f.half + 12 + (k % 2) * 9), { face: 'road', y: f.roadY(f.at + k * 9) - 2.4 - (k % 2) });
      f.build((b) => { rail(b, -9, 9, 0, { mat: 'wood#6a4a30' }); const r = kit.rng(477); stroll(b, r, 5, -7, 7, 0.8, { ry: Math.PI, pose: 'stand' }); }, f.at, -(f.half + 4), { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    canalbridge(f) {
      f.put('se_canalbridge', f.at, -12.2, { face: 'road', y: f.roadY(f.at) });
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 1.6, 0), 0.1, 'metal#3a4048'); b.sign(names.stream, 0, 1.95, 0.06, { width: 1.8 }); }, f.at - 6, -(f.half + 1.4), { face: 'driver', y: f.roadY(f.at) - 0.1 });
      f.build((b) => { const r = kit.rng(478); for (let i = 0; i < 4; i++) person(b, r, (i % 2 ? 1 : -1), 0.1, -2 - i * 2.8, { pose: 'walk' }, i % 2 ? 0 : Math.PI); }, f.at, -12.2, { face: 'road', y: f.roadY(f.at) });
    },
    steppingstones(f) {
      const y = f.roadY(f.at) - 4.42;
      for (let k = 0; k < 3; k++) f.build((b) => {
        const r = kit.rng(479 + k);
        for (let z = -10.4; z <= -3.2; z += 1.2) b.box(-0.55, -0.6, z - 0.4, 0.55, 0.02, z + 0.4, 'stone#b8b2a4');
        person(b, r, 0, 0.02, -5 - k, { pose: 'walk', k: k === 1 ? 0.75 : 1 }, k % 2 ? 0 : Math.PI);
      }, f.at + k * 30, -12.2, { face: 'road', y });
    },
    streamsit(f) {
      for (let k = 0; k < 3; k++) f.build((b) => {
        const r = kit.rng(482 + k);
        for (let i = 0; i < 7; i++) person(b, r, -8 + i * 2.6 + r(), -3.9 - 0.45, -2.9, { pose: 'sit', arms: i % 3 ? 'lap' : 'hold' }, Math.PI);
        for (let i = 0; i < 4; i++) person(b, r, -7 + i * 4 + r(), -3.9, -1.6, { pose: 'walk' }, Math.PI / 2);
      }, f.at + k * 34, -12.2, { face: 'road', y: f.roadY(f.at) });
    },
    cascade(f) {
      // the little falls at the head of the stream
      const y = f.roadY(f.at);
      f.build((b) => {
        for (const x of [-7, 0, 7]) b.box(x - 2.6, -6, -10.6, x + 2.6, -3.5, -9.4, 'stone#a8a294');
        const water = { l: 'glass', c: '#cfe8ee', glow: 0.55, rough: 0.05 };
        for (const x of [-7, 0, 7]) for (let i = 0; i < 14; i++) b.quad(V(x - 2.3 + i * 0.34, -4.55, -8.9 + (i % 3) * 0.08), V(x - 2.3 + i * 0.34 + 0.24, -4.55, -8.9 + (i % 3) * 0.08), V(x - 2.3 + i * 0.34 + 0.22, -3.5, -9.38), V(x - 2.3 + i * 0.34 + 0.02, -3.5, -9.38), water, { double: true });
      }, f.at, -12.2, { face: 'road', y });
    },
    silvergrass(f) {
      for (let k = 0; k < 40; k++) { const s = f.at + k * 3; f.put('se_silver', s, -(14.2 + (k % 2) * 0.9), { y: f.roadY(s) - 3.9, rot: k * 1.7, scale: 0.8 + (k % 3) * 0.15 }); if (k % 2) f.put('se_silver', s, -(23.6 - (k % 3) * 0.4), { y: f.roadY(s) - 3.9, rot: k }); }
      for (let k = 0; k < 8; k++) { const s = f.at + k * 16; f.put('se_maple', s, f.half + 2.3, { y: f.roadY(s) - 0.05, rot: k, scale: 0.75 }); }
    },
    neonstreet(f) {
      for (let k = 0; k < 5; k++) {
        const s = f.at + k * 17;
        for (const side of [-1, 1]) f.put(`se_pocha${(k + (side > 0 ? 1 : 0)) % 2}`, s + (side > 0 ? 6 : 0), side * (f.half + 2.2), { face: 'road', y: f.roadY(s) - 0.05, scale: 0.75 });
      }
      for (const side of [-1, 1]) f.put(`se_crowd${side > 0 ? 1 : 0}`, f.at + 36, side * (f.half + 3.9), { face: 'road', y: f.roadY(f.at + 36) - 0.05 });
    },
    pojang(f) {
      for (let k = 0; k < 3; k++) f.put(`se_pocha${k % 2}`, f.at + k * 6.4, f.half + 3.1, { face: 'road', y: f.roadY(f.at) - 0.05 });
      f.reserve(f.at - 5, f.at + 18, f.half + 1, f.half + 5);
    },
    chestnutcart(f) {
      f.build((b) => {
        const r = kit.rng(490);
        b.box(-1.1, 0.45, -0.55, 1.1, 1.0, 0.55, 'metal#6a6e74', { bottom: true });
        for (const x of [-0.8, 0.8]) wheelAt(b, x, 0.62, 0.3);
        b.cyl(-0.5, 1.0, 0, 0.36, 0.36, 0.22, 'metal#3a3c40', { seg: 14 });
        for (let i = 0; i < 26; i++) ball(b, -0.5 + (r() - 0.5) * 0.5, 1.25 + r() * 0.06, (r() - 0.5) * 0.5, 0.055, 'paint#5a2c14', { seg: 6, steps: 3 });
        b.box(0.1, 1.0, -0.4, 0.95, 1.05, 0.4, 'metal#2a2c30');
        for (let i = 0; i < 8; i++) b.cyl(0.27 + (i % 4) * 0.18, 1.05, -0.18 + Math.floor(i / 4) * 0.32, 0.085, 0.085, 0.035, 'paint#d8963a', { seg: 9 });
        person(b, r, 0.1, 0, -0.9, { arms: 'hold', top: '#5a3a2a', hat: 'cap', hatColor: '#2a2a2c' });
        for (const x of [-1.05, 1.05]) b.beam(V(x, 1, -0.5), V(x, 2.2, -0.5), 0.05, 'metal#6a6e74');
        b.gable(0, 2.2, -0.2, 2.5, 1.3, 0.3, 'fabric#c8361c', { over: 0.1, ridge: false });
        b.sign(names.chestnut, 0, 2.0, 0.47, { width: 1.8 });
        ball(b, 0.6, 1.95, 0.1, 0.09, { l: 'paint', c: '#ffdc90', glow: 2.6 }, { seg: 7, steps: 4 });
        stroll(b, r, 3, -1, 1.4, 1.3, { ry: Math.PI, pose: 'stand' });
      }, f.at, f.half + 2.2, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    cathedral(f) {
      f.put('se_cathedral', f.at, f.half + 24, { face: 'road', y: f.roadY(f.at) + 0.9, rot: f.heading(f.at) - Math.PI / 2 - 0.25 });
      for (const [ds, d] of [[-16, 8], [-24, 14], [16, 9], [24, 15]]) f.put('se_ginkgo1', f.at + ds, f.half + d, { y: f.roadY(f.at) - 0.1, rot: ds });
      f.reserve(f.at - 30, f.at + 30, f.half + 4, f.half + 45);
    },
    namdaemun(f) {
      // Sungnyemun stands alone on its lawn with traffic flowing past
      const d = f.half + 26;
      f.put('se_southgate', f.at, d, { rot: f.heading(f.at) - Math.PI / 2 - 0.35, y: f.roadY(f.at) - 0.12 });
      for (let i = 0; i < 9; i++) f.put('se_pine', f.at - 32 + i * 8, d - 14 + (i % 2) * 2, { y: f.roadY(f.at) - 0.1, rot: i, scale: 0.55 });
      f.reserve(f.at - 36, f.at + 36, f.half + 4, f.half + 44);
    },
    cosmos(f) {
      for (let k = 0; k < 150; k++) {
        const s = f.at + (k % 75) * 1.6 + f.rnd(), d = f.half + 2 + Math.floor(k / 75) * 2.2 + f.rnd() * 3;
        f.put('se_cosmos', s, d, { y: f.groundY(s, d), rot: k, scale: 0.8 + f.rnd() * 0.5 });
      }
      f.build((b) => { const r = kit.rng(491); stroll(b, r, 4, -6, 6, 0); person(b, r, 0, 0, 1.4, { pose: 'crouch', arms: 'hold' }, Math.PI); }, f.at + 40, f.half + 9, { face: 'road', y: f.groundY(f.at + 40, f.half + 9) });
    },
    picnic(f) {
      // little pop-up tents and mats all over the park, as on any Han evening
      f.build((b) => {
        const r = kit.rng(492);
        for (let i = 0; i < 12; i++) {
          const x = -30 + i * 5.4 + r() * 2, z = (r() - 0.5) * 7, c = pick(r, ['#e8a81c', '#3a8ac8', '#d8502c', '#6aa84a', '#e4ded0']);
          b.box(x - 1.3, 0.01, z - 1.1, x + 1.3, 0.04, z + 1.1, `fabric${pick(r, ['#b8c0c8', '#c84a3a', '#4a6a9a'])}`);
          if (i % 2) { b.gable(x - 0.6, 0.05, z - 0.4, 1.3, 1.5, 0.9, `fabric${c}`, { over: 0, wall: `fabric${c}`, ridge: false }); ball(b, x - 0.6, 0.5, z - 0.3, 0.09, { l: 'paint', c: '#ffdc90', glow: 2.4 }, { seg: 6, steps: 3 }); }
          for (let k = 0; k < 1 + (i % 3); k++) person(b, r, x + 0.1 + k * 0.5, -0.38, z + 0.3, { pose: 'sit', arms: k % 2 ? 'hold' : 'lap' }, r() * 1.2 - 0.6 + Math.PI);
          b.box(x + 0.8, 0.04, z - 0.5, x + 1.1, 0.18, z - 0.2, 'paint#e8e4d8');
        }
      }, f.at + 24, f.half + 11, { face: 'road', y: f.groundY(f.at + 24, f.half + 11) });
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 1.6, 0), 0.1, 'metal#3a4048'); b.sign(names.park, 0, 1.95, 0.06, { width: 2.8 }); }, f.at - 14, f.half + 1.5, { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    banpo(f) {
      for (let k = 0; k < 10; k++) f.put('se_span', f.at, 30 + k * 40, { y: 0.1, rot: f.heading(f.at) });
      // the fountain: arcs of water thrown from both sides of the deck, lit in rainbow after dark
      const n = 56, geo = [], colour = [];
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        for (const side of [-1, 1]) {
          const x = 8 + i * 6.6, throwZ = 15 + 3 * Math.sin(i * 0.5), from = 8.6;
          c.setHSL((i / n) * 0.92, 0.85, 0.66);
          const pts = [];
          for (let j = 0; j <= 9; j++) { const u = j / 9; pts.push(V(x, from - u * u * 8.6 + Math.sin(u * Math.PI) * 1.6, side * (5 + throwZ * u))); }
          for (let j = 0; j < 9; j++) {
            const w0 = 0.12 + j * 0.09, w1 = 0.12 + (j + 1) * 0.09;
            const quad = [pts[j].clone().add(V(-w0, 0, 0)), pts[j].clone().add(V(w0, 0, 0)), pts[j + 1].clone().add(V(w1, 0, 0)), pts[j].clone().add(V(-w0, 0, 0)), pts[j + 1].clone().add(V(w1, 0, 0)), pts[j + 1].clone().add(V(-w1, 0, 0))];
            for (const p of quad) { geo.push(p.x, p.y, p.z); colour.push(c.r, c.g, c.b); }
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(geo, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
      const spray = new THREE.Color('#e4f0f4'), lit = new THREE.Color('#ffffff');
      f.own(g); f.own(mat);
      const jets = new THREE.Mesh(g, mat);
      f.add(jets, f.at, 30, { y: 0.1 });
      jets.rotation.y = f.heading(f.at);
      return {
        update: ({ t }) => { jets.scale.y = 0.92 + 0.08 * Math.sin(t * 1.7); jets.scale.z = 0.94 + 0.06 * Math.sin(t * 0.9 + 2); },
        setNight: (nt) => {
          // plain white spray by day, coloured by the lamps at night
          if (mat.vertexColors !== nt > 0.25) { mat.vertexColors = nt > 0.25; mat.needsUpdate = true; }
          mat.color.copy(mat.vertexColors ? lit : spray);
          mat.opacity = mat.vertexColors ? 0.62 : 0.4;
        },
      };
    },
    cyclists(f) {
      return movers(f, P.parts, [0, 1, 2, 3].map((i) => ({ part: 'se_bike', s: f.at + i * 14, d: f.half + 5.5 + (i % 2) * 0.9, y: f.groundY(f.at + i * 14, f.half + 6), rot: i % 2 ? 0 : Math.PI, step: (t, m, home) => { m.position.z = home.z + (i % 2 ? -1 : 1) * (((t * 4 + i * 9) % 60) - 30); } })));
    },
    hanboats(f) {
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'se_ferry', s: f.at + i * 80, d: 90 + i * 60, y: -0.4, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2, step: cruise(110, 3, i / 3) })));
    },
    goldtower(f) {
      f.put('se_tower63', f.at + 240, 520, { y: 0.5, rot: 0.5 });
      for (let i = 0; i < 6; i++) f.put(`se_tower${i % 3}`, f.at + 60 + i * 55, 470 + (i % 2) * 40, { y: 0.5, face: 'road' });
    },
    ramyeon(f) {
      f.build((b) => {
        const r = kit.rng(493);
        for (let i = 0; i < 3; i++) {
          const x = -4 + i * 4;
          b.cyl(x, 0, 0, 0.05, 0.05, 0.72, 'metal#8a8e94', { seg: 6 }).cyl(x, 0.72, 0, 0.55, 0.55, 0.05, 'paint#e8e4d8', { seg: 14 });
          for (let k = 0; k < 3; k++) b.cyl(x - 0.25 + k * 0.25, 0.77, (k % 2) * 0.2 - 0.1, 0.09, 0.11, 0.1, 'paint#c8241a', { seg: 9 });
          for (const s of [-1, 1]) { b.cyl(x + s * 0.85, 0, 0, 0.16, 0.19, 0.46, 'paint#3a6ab0', { seg: 9 }); person(b, r, x + s * 0.85, -0.04, 0, { pose: 'sit', arms: 'hold' }, -s * Math.PI / 2); }
          b.cyl(x, 0.77, 0, 0.03, 0.03, 1.5, 'metal#8a8e94', { seg: 6 }); b.lathe(x, 2.2, 0, [[1.35, 0], [0.8, 0.3], [0.02, 0.45]], `fabric${['#2a7a5a', '#d8502c', '#3a6ab0'][i]}`, { seg: 10, flat: true });
        }
        for (const x of [-6, -2, 2, 6]) { b.beam(V(x, 0, -1.6), V(x, 2.6, -1.6), 0.05, 'metal#8a8e94'); ball(b, x, 2.6, -1.6, 0.12, { l: 'paint', c: '#ffdc90', glow: 2.6 }, { seg: 7, steps: 4 }); }
      }, f.at, f.half + 4.6, { face: 'road', y: f.groundY(f.at, f.half + 4.6) });
    },
  };
  P.add('bike', (b) => {
    const r = kit.rng(494);
    for (const z of [-0.52, 0.52]) wheelAt(b, 0, z, 0.33, { w: 0.04 });
    for (const [a, c] of [[V(0, 0.33, -0.52), V(0, 0.95, -0.36)], [V(0, 0.8, -0.38), V(0, 0.85, 0.24)], [V(0, 0.38, 0.05), V(0, 0.9, 0.26)], [V(0, 0.38, 0.05), V(0, 0.8, -0.36)], [V(0, 0.33, 0.52), V(0, 0.85, 0.24)]]) b.beam(a, c, 0.045, 'paint#c8321f');
    b.beam(V(-0.25, 1.0, -0.36), V(0.25, 1.0, -0.36), 0.03, 'metal#2a2c30');
    for (const s of [-1, 1]) { limb(b, V(s * 0.1, 0.95, 0.22), V(s * 0.12, 0.66, -0.06), 0.07, 0.05, 'fabric#1c1e22', 6); limb(b, V(s * 0.12, 0.66, -0.06), V(s * 0.12, 0.36 + s * 0.12, 0.04), 0.05, 0.035, 'fabric#1c1e22', 6); limb(b, V(s * 0.17, 1.42, -0.08), V(s * 0.22, 1.04, -0.34), 0.05, 0.032, 'fabric#e8581c', 5); }
    limb(b, V(0, 0.95, 0.24), V(0, 1.46, -0.08), 0.13, 0.17, 'fabric#e8581c', 8);
    ball(b, 0, 1.66, -0.16, 0.11, `paint${pick(r, SKIN)}`, { seg: 9, steps: 5 });
    ball(b, 0, 1.72, -0.15, 0.13, 'paint#e8e6e0', { seg: 10, steps: 6, sy: 0.75 });
  });
  P.add('ferry', (b) => {
    b.hull(0, 0, 0, 26, 7, 1.8, 'paint#e8e6e0', { sheer: 0.7, rim: 'paint#1f5ab0', deck: 'wood#9a7450' });
    b.box(-9, 1.9, -2.8, 6, 4.2, 2.8, { l: 'glass', c: '#e8c88a', glow: 0.6 });
    b.box(-9.5, 4.2, -3.1, 6.5, 4.6, 3.1, 'paint#e8e6e0', { bottom: true });
    for (let x = -12; x <= 10; x += 1.5) for (const z of [-3.4, 3.4]) ball(b, x, 2.2, z, 0.13, { l: 'paint', c: '#7ad8ff', glow: 2.8 }, { seg: 5, steps: 3 });
  });

  return {
    parts: P.parts, populate, events,
    backdrop(b) {
      const th = -118 * b.DEG, nx = Math.cos(th) * 1400, nz = Math.sin(th) * 1400;
      // Namsan and its tower
      b.range({ r0: 1050, r1: 1800, na: 220, nr: 36, height: (x, z) => 215 * Math.exp(-((x - nx) ** 2 + (z - nz) ** 2) / (2 * 190 ** 2)) * (1 + 0.14 * b.fbm(x / 120, z / 120)) },
        { rock: '#8a8478', veg: '#7a5a24', rock2: '#a89c88', vegLine: 600, vegAmt: 1, haze: 0.36, bump: 0.7, mist: 0.35 }, -18);
      const tower = b.mergeGeometries([b.dress(new b.THREE.CylinderGeometry(3, 4.5, 120, 10).translate(0, 60, 0), new b.THREE.Color('#d8d2c8')), b.dress(new b.THREE.CylinderGeometry(12, 9, 16, 16).translate(0, 122, 0), new b.THREE.Color('#8ac8e0'), [0.6, 1.4, 1.8]), b.dress(new b.THREE.CylinderGeometry(7, 11, 10, 16).translate(0, 136, 0), new b.THREE.Color('#d8d2c8')), b.dress(new b.THREE.CylinderGeometry(0.6, 1.8, 90, 6).translate(0, 186, 0), new b.THREE.Color('#d8503a'), [0.7, 0.15, 0.1])]);
      b.landmark(tower, -118, 1400, 0.3, 205);
      // the granite peaks that ring the old city
      b.range({ r0: 1500, r1: 2900, na: 240, nr: 40, height: (x, z, th2, t) => b.crest(t, x, z) * (60 + 250 * Math.max(0, b.ridged(x / 700, z / 700) - 0.25)) },
        { rock: '#b4aa9c', rock2: '#8a8070', veg: '#6a5428', vegLine: 190, vegAmt: 0.85, haze: 0.56, bump: 0.8, mist: 0.5 }, -28);
      b.skyline({ seed: 41, count: 240, height: [20, 90], width: [20, 44], colours: ['#b8bcc0', '#c4b8a8', '#8a9cae', '#d8d4cc'], haze: 0.42, spread: 3.14, near: 1000, depth: 500 });
    },
  };
}

const SEOUL = {
  id: 'kr-seoul',
  country: 'Hàn Quốc', name: 'Seoul', flag: '🇰🇷', continent: 'asia', leftHand: false,
  blurb: 'Cuối tháng Mười: cổng Quang Hóa, làng hanok Bắc Thôn, suối Thanh Khê và cầu phun nước trên sông Hán',
  kind: ['city', 'heritage', 'autumn'],
  season: 'autumn',
  road: { lanes: 4, laneWidth: 3.2, shoulder: 0.4, surface: 'asphalt', bend: 0.3, height: () => SE_ROAD, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#3c5458', mix: 0.55, waves: 0.3 },
  times: { sunset: 5, night: 4, day: 3, dawn: 1 },
  weather: { clear: 6, overcast: 2, rain: 0.8, storm: 0, snow: 0, fog: 0.6 },
  air: { tint: '#c4d0e0', mix: 0.08, near: 350, far: 2200 },
  life: [],
  traffic: {
    density: 0.75,
    mix: { sedan: 6, suv: 4, taxi: 2, van: 0.8, truck: 0.3, scooter: 0.6, bicycle: 0.4 },
    local: [
      { id: 'delivery', part: 'se_delivery', kmh: 40, share: 0.5, reason: 'Xe máy giao đồ ăn chạy khắp Seoul' },
      { id: 'citybus', part: 'se_bus', kmh: 36, share: 0.35, reason: 'Xe buýt tuyến trục màu xanh dương của Seoul' },
    ],
  },
  people: {
    density: 0.75,
    dress: ['áo khoác dạ mùa thu', 'hanbok thuê dạo cung điện', 'đồ công sở tối màu', 'áo phao mỏng'],
    activities: ['chụp ảnh lá bạch quả', 'mặc hanbok dạo cung', 'ngồi bên suối', 'ăn quà ở pojangmacha', 'cắm lều picnic bên sông Hán', 'đạp xe'],
  },
  signs: { style: 'vienna', name: '광화문', alt: 'Gwanghwamun · Seoul' },
  authentic: {
    ginkgoavenue: 'Hàng bạch quả vàng rực khắp Seoul cuối tháng Mười',
    gwanghwamun: 'Cổng Quang Hóa, cổng chính cung Cảnh Phúc, với cặp haetae',
    guards: 'Lính gác hoàng cung trong lễ phục thời Joseon (chỉ ban ngày)',
    palacewall: 'Tường đá lợp ngói của cung Cảnh Phúc dưới bạch quả và thông đỏ',
    hanbokwalk: 'Mặc hanbok dạo quanh cung điện và Bắc Thôn',
    ginkgophoto: 'Chụp ảnh dưới tán bạch quả',
    dongsipjagak: 'Vọng lâu Đông Thập Tự ở góc đông nam cung Cảnh Phúc',
    hanoklane: 'Làng hanok Bắc Thôn, biển nhắc giữ yên lặng vì có người ở',
    teahouse: 'Trà thất truyền thống trong nhà hanok',
    persimmonyard: 'Cây hồng trĩu quả trong sân nhà cổ mùa thu',
    pottery: 'Xưởng gốm men ngọc Hàn Quốc',
    onggi: 'Chum onggi ủ tương trên nền jangdokdae',
    rooftops: 'Tầm nhìn mái ngói Bắc Thôn về núi Nam San',
    canalbridge: 'Cầu bộ hành bắc qua suối Thanh Khê (Cheonggyecheon)',
    steppingstones: 'Đá bước qua suối Thanh Khê',
    streamsit: 'Người ngồi nghỉ, đi dạo bên suối giữa phố',
    cascade: 'Thác nhỏ trên suối Thanh Khê',
    silvergrass: 'Cỏ lau bạc mùa thu bên suối, cây phong đỏ trên phố',
    neonstreet: 'Phố Minh Động chi chít biển hiệu chữ Hàn và lều hàng rong',
    pojang: 'Lều pojangmacha bán tteokbokki và chả cá',
    chestnutcart: 'Xe hạt dẻ nướng và bánh hotteok mùa lạnh',
    cathedral: 'Nhà thờ chính tòa Minh Động (1898)',
    namdaemun: 'Sùng Lễ Môn (Namdaemun), cổng thành phía nam',
    cosmos: 'Đồng hoa sao nhái (cosmos) nở mùa thu bên sông Hán',
    picnic: 'Lều và thảm picnic ở công viên sông Hán',
    banpo: 'Cầu Banpo phun nước cầu vồng (mùa phun đến hết tháng Mười)',
    cyclists: 'Đường đạp xe dọc sông Hán',
    hanboats: 'Du thuyền trên sông Hán',
    goldtower: 'Tòa nhà 63 mặt kính vàng bên kia sông',
    ramyeon: 'Ăn mì gói bên sông Hán',
    birds: 'Chim di trú trên sông Hán',
  },
  route: {
    length: 6000, limit: 45,
    zones: [{ from: 0, limit: 40 }, { from: 1200, limit: 30 }, { from: 2500, limit: 40 }, { from: 3500, limit: 30 }, { from: 4600, limit: 60 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'sejong', name: 'Đại lộ Quang Hóa Môn', terrain: sides(seCity), ground: SE_PLAZA, pavement: 3.6,
        plants: [
          { kind: 'se_ginkgo0', every: 13, d: [9.6, 9.8], onPavement: true, scale: [0.85, 1.05], clear: 0.2 },
          { kind: 'se_ginkgo1', every: 19, d: [15.5, 16], side: 'left', scale: [0.8, 1], clear: 1 },
          { kind: 'se_cosmos', per100: 26, d: [17.6, 26], side: 'left', scale: [0.8, 1.1] },
          { kind: 'se_hillfar', per100: 6, d: [55, 130], scale: [0.8, 1.3] },
        ],
      },
      {
        at: 1200, id: 'bukchon', name: 'Làng hanok Bắc Thôn', terrain: sides(seDown, seHill), ground: SE_BUKCHON, pavement: 2.6,
        plants: [
          { kind: 'se_ginkgo1', every: 31, d: [8.8, 9], onPavement: true, scale: [0.75, 0.95], clear: 0.2 },
          { kind: 'se_persimmon', per100: 4, d: [14, 46], scale: [0.7, 1] },
          { kind: 'se_pine', per100: 9, d: [22, 62], scale: [0.7, 1.1] },
          { kind: 'se_maple', per100: 4, d: [13, 40], scale: [0.6, 0.9] },
          { kind: 'se_hillfar', per100: 45, d: [60, 150], side: 'right', scale: [0.8, 1.4] },
          { kind: 'se_pinefar', per100: 22, d: [60, 150], side: 'right', scale: [0.8, 1.3] },
        ],
      },
      {
        at: 2500, id: 'cheonggye', name: 'Suối Thanh Khê', terrain: sides(seCanal, seCity), ground: SE_GROUND, pavement: 3.4,
        plants: [
          { kind: 'se_zelkova', every: 15, d: [9.6, 9.9], side: 'right', onPavement: true, scale: [0.65, 0.8], clear: 0.2 },
          { kind: 'se_ginkgo1', every: 22, d: [28, 30], side: 'left', scale: [0.8, 1], y: 'road' },
        ],
      },
      {
        at: 3500, id: 'myeongdong', name: 'Phố Minh Động', terrain: sides(seCity), ground: SE_GROUND, pavement: 3.6,
        plants: [{ kind: 'se_ginkgo1', every: 47, d: [9.8, 10], onPavement: true, scale: [0.7, 0.85], clear: 0.2 }],
      },
      {
        at: 4600, id: 'hangang', name: 'Bờ sông Hán', terrain: sides(seCity, seHan), ground: SE_PARK, pavement: 2.2,
        plants: [
          { kind: 'se_zelkova', per100: 4, d: [19, 27], side: 'right', scale: [0.7, 1] },
          { kind: 'se_silver', per100: 110, d: [26, 33], side: 'right', scale: [0.7, 1.1] },
          { kind: 'se_cosmos', per100: 30, d: [8.8, 13], side: 'right', scale: [0.8, 1.2] },
          { kind: 'se_ginkgo0', every: 14, d: [10, 11], side: 'left', scale: [0.8, 1] },
          { kind: 'se_hillfar', per100: 30, d: [14, 40], side: 'left', scale: [0.8, 1.3] },
        ],
      },
    ],
    events: [
      { at: 70, span: 90, kind: 'ginkgoavenue', name: 'Đại lộ bạch quả' },
      { at: 310, span: 40, kind: 'gwanghwamun', name: 'Cổng Quang Hóa', clear: [-46, -8], lead: 900 },
      { at: 380, span: 30, kind: 'guards', name: 'Lính gác hoàng cung' },
      { at: 520, span: 200, kind: 'palacewall', name: 'Tường cung Cảnh Phúc', clear: [-40, -8], lead: 700, trail: 260 },
      { at: 760, span: 14, kind: 'hanbokwalk', name: 'Dạo phố trong hanbok' },
      { at: 940, span: 20, kind: 'ginkgophoto', name: 'Chụp ảnh lá vàng', clear: [8, 14] },
      { at: 1120, span: 10, kind: 'dongsipjagak', name: 'Vọng lâu góc cung', clear: [-24, -8], lead: 800 },
      { at: 1290, span: 60, kind: 'hanoklane', name: 'Làng Bắc Thôn' },
      { at: 1470, span: 12, kind: 'teahouse', name: 'Trà thất', clear: [-19, -7] },
      { at: 1650, span: 16, kind: 'hanbokwalk', name: 'Hanbok trong ngõ' },
      { at: 1830, span: 24, kind: 'persimmonyard', name: 'Sân nhà cây hồng' },
      { at: 2020, span: 10, kind: 'pottery', name: 'Xưởng gốm men ngọc' },
      { at: 2200, span: 16, kind: 'onggi', name: 'Chum tương onggi' },
      { at: 2380, span: 50, kind: 'rooftops', name: 'Mái ngói và núi Nam San', clear: [-30, -8] },
      { at: 2600, span: 10, kind: 'canalbridge', name: 'Cầu qua suối Thanh Khê' },
      { at: 2740, span: 62, kind: 'steppingstones', name: 'Đá bước qua suối' },
      { at: 2930, span: 80, kind: 'streamsit', name: 'Ngồi bên suối' },
      { at: 3100, span: 20, kind: 'cascade', name: 'Thác nhỏ' },
      { at: 3220, span: 120, kind: 'silvergrass', name: 'Lau bạc mùa thu' },
      { at: 3400, span: 10, kind: 'canalbridge', name: 'Cầu bộ hành' },
      { at: 3580, span: 72, kind: 'neonstreet', name: 'Phố Minh Động' },
      { at: 3740, span: 18, kind: 'pojang', name: 'Lều pojangmacha', clear: [6, 12] },
      { at: 3900, span: 8, kind: 'chestnutcart', name: 'Hạt dẻ nướng, bánh hotteok', clear: [6, 11] },
      { at: 4060, span: 20, kind: 'cathedral', name: 'Nhà thờ Minh Động', clear: [8, 50], lead: 700 },
      { at: 4230, span: 72, kind: 'neonstreet', name: 'Đèn phố đêm' },
      { at: 4460, span: 20, kind: 'namdaemun', name: 'Cổng Namdaemun', clear: [8, 52], lead: 900 },
      { at: 4700, span: 120, kind: 'cosmos', name: 'Đồng hoa sao nhái', clear: [7, 14] },
      { at: 4880, span: 48, kind: 'picnic', name: 'Picnic bên sông Hán', clear: [7, 22] },
      { at: 5150, span: 20, kind: 'banpo', name: 'Cầu Banpo phun nước', lead: 1300, trail: 300 },
      { at: 5300, span: 60, kind: 'cyclists', name: 'Đường đạp xe ven sông' },
      { at: 5420, span: 160, kind: 'hanboats', name: 'Thuyền trên sông Hán' },
      { at: 5580, span: 8, kind: 'ramyeon', name: 'Quán mì bên sông', clear: [7, 14] },
      { at: 5700, span: 200, kind: 'goldtower', name: 'Tòa nhà 63', lead: 1200, trail: 500 },
      { at: 5880, kind: 'birds', name: 'Chim bay trên sông', params: { d: 70, count: 22, height: 22, size: 0.9 } },
    ],
  },
  init: seoulInit,
};
