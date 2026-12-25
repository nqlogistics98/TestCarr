
/* ################################ THƯỢNG HẢI: đường ngô đồng, ngõ thạch khố môn, Bến Thượng Hải ################################ */
const SH_ROAD = 5, SH_CREEK = 2712;
const shRoad = (s) => SH_ROAD + 0.15 * Math.sin(s / 120) + 1.3 * smooth(SH_CREEK - 150, SH_CREEK - 40, s) * (1 - smooth(SH_CREEK + 40, SH_CREEK + 150, s));
const shCity = flat({ drop: 0.1, rough: 0.02 });
// left of the Bund: the raised promenade, the wide Huangpu and the Pudong shore far across
const shRiver = (s, a, ry, level) => {
  const open = smooth(2850, 2960, s);
  const quay = a < 17 ? ry + 1.9 : a < 27 ? ry + 1.9 - (ry + 1.9 - level + 4) * smooth(17, 27, a) : a < 400 ? level - 4 : lerp(level - 4, level + 3, smooth(400, 430, a));
  return lerp(ry - 0.1, quay, open);
};
const SH_GROUND = { pave: ['paving', [0.86, 0.84, 0.8]], verge: ['paving', [0.8, 0.78, 0.74]], land: ['paving', [0.62, 0.61, 0.58]], shore: ['soil', [0.5, 0.48, 0.42]] };
const SH_PARK = { ...SH_GROUND, at: (s, d) => (Math.abs(d) > 24 && Math.abs(d) < 120 ? ['meadow', [0.7, 0.95, 0.5]] : null) };

// London plane, the "French" plane of the old concession: pale patched trunk, forked high, arching wide
function shPlane(b, rnd, { far = false, reach = 5.4 } = {}) {
  const barks = ['bark#b8b4a0', 'bark#9a9278', 'bark#cfcab4'];
  const fork = V(0, 3.1, 0);
  for (let i = 0; i < (far ? 1 : 6); i++) limb(b, V(0, -0.2 + i * 0.55, 0), V(0, -0.2 + (i + 1) * (far ? 3.3 : 0.56), 0), 0.34 - i * 0.012, 0.335 - i * 0.012, barks[i % 3], far ? 5 : 10);
  // front (+z) leans out over the carriageway
  const limbs = [V(0.2, 7.8, reach), V(-2.8, 8.4, reach * 0.55), V(2.9, 8.1, reach * 0.45), V(-1.6, 9.2, -1.8), V(2.0, 8.8, -1.2), V(0, 10, 1.2)];
  for (const [i, end] of limbs.entries()) {
    const mid = fork.clone().lerp(end, 0.55).add(V(0, 1.1, 0));
    if (!far) tube(b, [fork, mid, end], 0.19, 0.05, barks[i % 3], 6);
    leaves(b, rnd, end.x, end.y, end.z, 2.5, 1.35, 2.5, far ? 16 : 135, far ? 1.3 : 0.42, ['leaf#c8b83c', 'leaf#94a034', 'leaf#5e7426'], { shell: 0.3 });
  }
}
// facades built round a footprint given as [x, z] points, anticlockwise seen from above
function walls(b, pts, opts, { closed = true } = {}) {
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % n];
    const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    const o = typeof opts === 'function' ? opts(i, len) : opts;
    b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, ry, () => b.facade({ ...o, x0: -len / 2, x1: len / 2, z: 0, bays: o.bays ?? Math.max(1, Math.round(len / (o.bayW || 3))) }));
  }
}
function shWukang(b) {
  // the flatiron apartment house on the fork of the roads: brick above an arcade, cream crown
  const outline = (r) => [[-22, 9 + r], [10, 6.4 + r * 0.7], [16, 4 + r * 0.5], [18.6 + r, 0], [16, -4 - r * 0.5], [10, -6.4 - r * 0.7], [-22, -9 - r]];
  b.box(-22.2, -1.5, -9.2, 14, 0.1, 9.2, 'stone#8d867a');
  walls(b, outline(0), { y0: 0.1, floors: 1, fh: 4.6, wall: { l: 'stone', c: '#cdbf9e', glow: 0.3 }, win: 'archwindow', ww: 0.7, wh: 0.84, frame: 'stone#e0d6bc', cornice: false, bayW: 3.4 });
  walls(b, outline(0), { y0: 4.7, floors: 6, fh: 3.1, wall: { l: 'brick', c: '#d8826a', glow: 0.16 }, win: 'window', ww: 0.48, wh: 0.6, frame: 'stone#e8ddc4', bayW: 2.9 });
  walls(b, outline(0), { y0: 23.3, floors: 1, fh: 3.4, wall: { l: 'plaster', c: '#eee3c6', glow: 0.34 }, win: 'archwindow', ww: 0.6, wh: 0.72, frame: 'stone#e0d6bc', bayW: 2.9 });
  const ledge = (y, r, mat) => {
    const p = outline(r);
    for (let i = 0; i < p.length; i++) {
      const q = p[(i + 1) % p.length];
      b.beam(V(p[i][0], y, p[i][1]), V(q[0], y, q[1]), 0.42, mat);
    }
  };
  ledge(4.7, 0.25, 'stone#e8dfc8'); ledge(14, 0.2, 'stone#e8dfc8'); ledge(23.3, 0.55, 'stone#e8dfc8'); ledge(26.7, 0.7, 'stone#d8cdb0');
  for (const y of [11, 17.2]) for (const [x, z] of [[-10, 8.3], [2, 7.3], [-10, -8.3], [2, -7.3]]) {
    b.box(x - 2.4, y - 0.12, z - 0.2 * Math.sign(z), x + 2.4, y + 0.1, z + 1.0 * Math.sign(z), 'stone#e8dfc8', { bottom: true });
    b.railing(V(x - 2.3, y + 0.1, z + 0.9 * Math.sign(z)), V(x + 2.3, y + 0.1, z + 0.9 * Math.sign(z)), 0.9, 'metal#2a2c30', { gap: 0.3 });
  }
  const top = outline(-0.2);
  for (let i = 1; i < top.length - 1; i++) b.tri(V(top[0][0], 26.8, top[0][1]), V(top[i][0], 26.8, top[i][1]), V(top[i + 1][0], 26.8, top[i + 1][1]), 'concrete#8a847a');
  for (const x of [-16, -6, 5]) b.box(x, 26.8, -2.5, x + 4, 29.2, 2.5, 'plaster#d8ccb0');
}
// a stone and brick office block of the Bund with giant order, cornice and floodlit front
function shClassic(b, rnd, v, flag) {
  const w = [30, 24, 36, 27][v], d = 16, floors = [5, 7, 4, 6][v], fh = 3.9;
  const tone = ['#d9c9a4', '#cbb892', '#e2d7bc', '#b9ab90'][v];
  const wall = { l: 'stone', c: tone, glow: 0.26 }, bright = { l: 'stone', c: '#efe4c6', glow: 0.55 };
  const H = 5.2 + floors * fh;
  b.box(-w / 2 - 0.5, -1.5, -d / 2, w / 2 + 0.5, 0.2, d / 2 + 0.5, 'stone#8f887a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.2, z: d / 2, floors: 1, fh: 5, bays: Math.round(w / 3.6), wall: { l: 'stone', c: tone, glow: 0.42 }, win: 'archwindow', ww: 0.7, wh: 0.84, frame: 'stone#9a907a', door: Math.floor(w / 7.2), doorFill: 'door#4a3a28', cornice: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 5.2, z: d / 2, floors, fh, bays: Math.round(w / 3), wall, win: v % 2 ? 'window' : 'archwindow', ww: 0.5, wh: 0.66, frame: 'stone#a89c84', cornice: false });
  sidesAndBack(b, w, d, H, wall, { y0: 0 });
  for (const s of [-1, 1]) b.at((s * w) / 2, 0, 0, (s * Math.PI) / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0: 5.2, z: 0.03, floors, fh, bays: 5, wall, win: 'window', ww: 0.45, wh: 0.6, frame: 'stone#a89c84', cornice: false }));
  for (const y of [5.2, 5.2 + fh, H - fh, H]) b.box(-w / 2 - 0.5, y - 0.22, d / 2 - 0.1, w / 2 + 0.5, y + 0.22, d / 2 + (y === H ? 0.9 : 0.45), bright, { bottom: true });
  const bays = Math.round(w / 3);
  if (v !== 3) for (let i = 1; i < bays; i += v === 2 ? 1 : 2) {
    const x = -w / 2 + (i * w) / bays;
    b.cyl(x, 5.4, d / 2 + 0.25, 0.34, 0.3, H - fh - 5.6, bright, { seg: 9, cap: false });
    b.box(x - 0.45, H - fh - 0.55, d / 2, x + 0.45, H - fh - 0.2, d / 2 + 0.6, bright);
  }
  b.box(-w / 2, H + 0.22, d / 2 - 0.4, w / 2, H + 1.4, d / 2, wall);
  if (v === 0) {
    // the great domed bank: a colonnaded drum and a ribbed dome
    b.cyl(0, H + 0.2, 0, 6, 6, 3.4, wall, { seg: 20 });
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; b.cyl(Math.cos(a) * 6.35, H + 0.3, Math.sin(a) * 6.35, 0.28, 0.25, 3.1, bright, { seg: 7 }); }
    b.cyl(0, H + 3.6, 0, 6.7, 6.7, 0.5, bright, { seg: 20 });
    b.dome(0, H + 4.1, 0, 5.6, { l: 'metal', c: '#c8cabc', glow: 0.2 }, { h: 4.6, seg: 24, steps: 9 });
    b.cyl(0, H + 8.6, 0, 1, 0.9, 1.5, bright, { seg: 9 });
    b.dome(0, H + 10.1, 0, 1, { l: 'metal', c: '#c8cabc' }, { seg: 10, steps: 4 });
  }
  if (v === 1) {
    // green copper pyramid over the art-deco tower
    b.box(-6, H, -6, 6, H + 8, 6, wall);
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => { for (const x of [-3.4, 0, 3.4]) b.quad(V(x - 0.8, H + 2, 6.03), V(x + 0.8, H + 2, 6.03), V(x + 0.8, H + 6.6, 6.03), V(x - 0.8, H + 6.6, 6.03), 'window'); });
    b.box(-6.5, H + 8, -6.5, 6.5, H + 8.6, 6.5, bright);
    b.pyramid(0, H + 8.6, 0, 12.6, 12.6, 14, { l: 'metal', c: '#4f9a7a', glow: 0.55 });
    b.cyl(0, H + 22, 0, 0.12, 0.05, 4, 'metal#c8c8c8', { seg: 6 });
  }
  if (v === 2) {
    // portico pediment
    b.tri(V(-9, H + 1.4, d / 2 + 0.6), V(9, H + 1.4, d / 2 + 0.6), V(0, H + 5, d / 2 + 0.6), bright);
    for (const s of [-1, 1]) b.beam(V(s * 9.3, H + 1.4, d / 2 + 0.6), V(0, H + 5.2, d / 2 + 0.6), 0.55, bright);
    b.box(-9.3, H + 1.0, d / 2, 9.3, H + 1.45, d / 2 + 0.9, bright);
  }
  if (v === 3) {
    b.box(-8, H, -5, 8, H + 6, d / 2 - 1.5, wall);
    b.box(-5, H + 6, -4, 5, H + 11, d / 2 - 3, wall);
    for (const x of [-4, -1.3, 1.4, 4.1]) b.box(x - 0.3, H, d / 2 - 1.5, x + 0.3, H + 7.5, d / 2 - 1, bright);
  }
  if (flag) {
    const top = [H + 12, H + 26, H + 5.5, H + 11.5][v];
    b.cyl(0, top - 0.8, 0, 0.09, 0.06, 5, 'metal#c8c8c8', { seg: 6 });
    b.sign(flag, 1.65, top + 3.3, 0, { width: 3.2, back: false }).at(0, 0, 0, Math.PI, () => b.sign(flag, -1.65, top + 3.3, 0, { width: 3.2, back: false }));
  }
}
function shCustoms(b, clock) {
  const wall = { l: 'stone', c: '#d8cba6', glow: 0.34 }, bright = { l: 'stone', c: '#efe4c6', glow: 0.6 };
  b.box(-17, -1.5, -9, 17, 0.2, 9.5, 'stone#8f887a');
  b.facade({ x0: -16, x1: 16, y0: 0.2, z: 8, floors: 1, fh: 6, bays: 7, wall, win: 'archwindow', ww: 0.66, wh: 0.84, frame: 'stone#9a907a', door: 3, doorFill: 'door#4a3a28', cornice: false });
  b.facade({ x0: -16, x1: 16, y0: 6.2, z: 8, floors: 6, fh: 3.8, bays: 9, wall, win: 'window', ww: 0.5, wh: 0.66, frame: 'stone#a89c84' });
  sidesAndBack(b, 32, 16, 29, wall, { y0: 0 });
  for (let x = -8; x <= 8; x += 3.2) b.cyl(x, 0.2, 9.2, 0.62, 0.55, 8.4, bright, { seg: 11 });
  b.box(-9.6, 8.6, 7.8, 9.6, 9.8, 10, bright, { bottom: true });
  b.box(-16.5, 29, -8.5, 16.5, 30, 8.8, bright, { bottom: true });
  const tier = (y, w, h) => { b.box(-w / 2, y, -w / 2, w / 2, y + h, w / 2, wall); b.box(-w / 2 - 0.4, y + h, -w / 2 - 0.4, w / 2 + 0.4, y + h + 0.6, w / 2 + 0.4, bright, { bottom: true }); };
  tier(30, 13, 7); tier(37.6, 10, 9);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => {
    b.sign(clock, 0, 42.2, 5.06, { width: 5.4, back: false });
    for (const x of [-4, -1.4, 1.2, 3.8]) b.box(x - 0.25, 30.3, 6.5, x + 0.25, 36.6, 6.8, bright);
  });
  tier(47.2, 8, 4); tier(51.8, 5.4, 3);
  b.pyramid(0, 55.4, 0, 5.4, 5.4, 3.4, { l: 'metal', c: '#8a9a90', glow: 0.3 });
  b.cyl(0, 58.5, 0, 0.12, 0.06, 6, 'metal#c8c8c8', { seg: 6 });
}
// two-storey lane house with its stone-framed door, shutters and washing on bamboo poles
function shShikumen(b, rnd, v, sign) {
  const w = [8.4, 7.2, 9.6][v], d = 8, h = 6.6, brick = v === 1 ? { l: 'brick', c: '#c8c4bc' } : 'brick#c87a62', band = v === 1 ? 'brick#b4604c' : 'brick#a8a49c';
  b.box(-w / 2, -1.5, -d / 2, w / 2, 0.15, d / 2 + 0.1, 'stone#8d867a');
  if (sign) {
    shopfront(b, -w / 2, w / 2, 0.15, d / 2, 3.2, { bays: 3, wall: brick, frame: 'wood#3a2418' });
    b.sign(sign, 0, 3.05, d / 2 + 0.32, { width: Math.min(w * 0.7, 3.4), back: true, edge: 'wood#2a1808' });
  } else {
    b.facade({ x0: -w / 2, x1: w / 2, y0: 0.15, z: d / 2, floors: 1, fh: 3.2, bays: 3, wall: brick, win: 'lattice#5a3420', ww: 0.4, wh: 0.4, frame: 'stone#d8d0bc', door: 1, doorFill: 'door#22201c', cornice: false });
    // the carved stone frame that gives the houses their name
    for (const s of [-1, 1]) b.box(s * 0.98 - 0.16, 0.15, d / 2, s * 0.98 + 0.16, 2.95, d / 2 + 0.22, 'stone#d4ccb8');
    b.box(-1.2, 2.7, d / 2, 1.2, 3.02, d / 2 + 0.26, 'stone#d4ccb8');
    b.box(-0.85, 3.02, d / 2, 0.85, 3.42, d / 2 + 0.14, 'stone#c8bfa8');
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI, c = ((i + 1) / 8) * Math.PI; if (i < 8) b.beam(V(-Math.cos(a) * 1.15, 3.45 + Math.sin(a) * 0.55, d / 2 + 0.14), V(-Math.cos(c) * 1.15, 3.45 + Math.sin(c) * 0.55, d / 2 + 0.14), 0.18, 'stone#d4ccb8'); }
    for (const s of [-1, 1]) ball(b, s * 0.14, 1.45, d / 2 + 0.06, 0.06, 'metal#b89a48', { seg: 7, steps: 4 });
  }
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.35, z: d / 2, floors: 1, fh: 3.2, bays: 3, wall: brick, win: 'shutters#6a2e22', ww: 0.6, wh: 0.66, frame: 'stone#d8d0bc', cornice: false });
  sidesAndBack(b, w, d, h, brick, { y0: 0 });
  for (const y of [3.35, 6.5]) b.box(-w / 2, y - 0.1, d / 2 - 0.05, w / 2, y + 0.1, d / 2 + 0.12, band);
  b.gable(0, h - 0.05, 0, w - 0.3, d, 1.8, 'tile#9a5a48', { over: 0.4, wall: brick });
  b.box(-w / 4 - 0.8, h + 0.55, 1.2, -w / 4 + 0.8, h + 1.5, 2.6, brick);
  b.gable(-w / 4, h + 1.5, 1.9, 1.7, 1.5, 0.45, 'tile#8a4a3a', { over: 0.18, wall: brick });
  // bamboo poles pushed out of the upper windows, hung with the day's washing
  const clothes = ['#e8e4dc', '#c8483a', '#3a6a9a', '#e4b84a', '#7a9a6a', '#2c2c34', '#d88aa0', '#8ab4cc'];
  for (const x of [-w / 3 + 0.2, w / 3 - 0.2]) {
    if (rnd() < 0.25) continue;
    const y = 5.95;
    b.beam(V(x - 0.9, y, d / 2), V(x - 0.9, y + 0.1, d / 2 + 1.7), 0.035, 'wood#b09450').beam(V(x + 0.9, y, d / 2), V(x + 0.9, y + 0.1, d / 2 + 1.7), 0.035, 'wood#b09450');
    for (const z of [0.6, 1.15, 1.65]) {
      b.beam(V(x - 0.95, y + z * 0.058, d / 2 + z), V(x + 0.95, y + z * 0.058, d / 2 + z), 0.028, 'wood#b09450');
      for (let q = x - 0.85; q < x + 0.6; q += 0.42) {
        if (rnd() < 0.35) continue;
        const c = `fabric${pick(rnd, clothes)}`, cw = 0.24 + rnd() * 0.14, len = 0.35 + rnd() * 0.45, yy = y + z * 0.058 - 0.02;
        b.quad(V(q, yy - len, d / 2 + z + 0.02), V(q + cw, yy - len, d / 2 + z + 0.02), V(q + cw, yy, d / 2 + z), V(q, yy, d / 2 + z), c, { double: true });
      }
    }
  }
}
// the lane mouth: a brick archway with a name stone, leading off the street
function shLaneGate(b, sign) {
  for (const s of [-1, 1]) b.box(s * 2.0 - 0.6, -1, -0.45, s * 2.0 + 0.6, 4.6, 0.45, 'brick#c87a62');
  b.box(-2.6, 4.0, -0.5, 2.6, 5.4, 0.5, 'brick#c87a62').box(-2.9, 5.4, -0.6, 2.9, 5.7, 0.6, 'stone#d4ccb8');
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI, c = ((i + 1) / 10) * Math.PI; b.beam(V(-Math.cos(a) * 1.4, 2.9 + Math.sin(a) * 1.05, 0.47), V(-Math.cos(c) * 1.4, 2.9 + Math.sin(c) * 1.05, 0.47), 0.3, 'stone#d4ccb8'); }
  b.sign(sign, 0, 4.7, 0.52, { width: 2.6, back: true, edge: 'stone#c8bfa8' });
  b.tri(V(-2.2, 5.7, 0.3), V(2.2, 5.7, 0.3), V(0, 6.8, 0.3), 'stone#d4ccb8');
}
// one span of the old steel truss bridge at the mouth of Suzhou Creek
function shTruss(b, half) {
  const L = 52, X = half + 1.5, steel = { l: 'metal', c: '#9aa0a2', glow: 0.14 };
  const top = (z) => 5.4 + 4.4 * Math.sin(Math.PI * clamp01((z + L / 2) / L));
  const n = 8;
  for (const x of [-X, X]) {
    for (let i = 0; i < n; i++) {
      const z0 = -L / 2 + (i * L) / n, z1 = z0 + L / n, y0 = i === 0 ? 0.3 : top(z0), y1 = i === n - 1 ? 0.3 : top(z1);
      b.beam(V(x, y0, z0), V(x, y1, z1), 0.44, steel);
      b.beam(V(x, 0.25, z0), V(x, 0.25, z1), 0.44, steel);
      if (i > 0) b.beam(V(x, 0.25, z0), V(x, y0, z0), 0.3, steel);
      if (i > 0 && i < n - 1) b.beam(V(x, 0.25, z0), V(x, y1, z1), 0.2, steel).beam(V(x, y0, z0), V(x, 0.25, z1), 0.2, steel);
      for (let k = 1; k < 6; k++) { const u = k / 6, p = V(x + 0.24 * Math.sign(x) - 0.48 * Math.sign(x), lerp(y0, y1, u), lerp(z0, z1, u)); ball(b, p.x, p.y, p.z, 0.05, 'metal#70767a', { seg: 4, steps: 2 }); }
      // the white lights that trace the arches after dark
      ball(b, x, y1 + 0.3, z1, 0.13, { l: 'paint', c: '#eef6ff', glow: 2.5 }, { seg: 5, steps: 3 });
    }
  }
  for (let i = 2; i <= n - 2; i++) {
    const z = -L / 2 + (i * L) / n;
    b.beam(V(-X, top(z), z), V(X, top(z), z), 0.3, steel);
    if (i < n - 2) b.beam(V(-X, top(z), z), V(X, top(z + L / n), z + L / n), 0.18, steel).beam(V(X, top(z), z), V(-X, top(z + L / n), z + L / n), 0.18, steel);
  }
  b.box(-X - 2, -3.5, -L / 2 - 1.4, X + 2, -0.5, -L / 2 + 1.4, 'stone#8f887a');
}
/* ---------- Lujiazui across the river, real heights ---------- */
function shPearl(b) {
  const conc = { l: 'concrete', c: '#d8d4cc', glow: 0.2 }, pink = { l: 'glass', c: '#d86a9a' }, band = (c) => ({ l: 'paint', c, glow: 2.2 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    limb(b, V(Math.cos(a) * 62, 0, Math.sin(a) * 62), V(Math.cos(a) * 9, 96, Math.sin(a) * 9), 4.2, 3.6, conc, 10);
    limb(b, V(Math.cos(a) * 9, 96, Math.sin(a) * 9), V(Math.cos(a) * 8, 272, Math.sin(a) * 8), 4.6, 4.4, conc, 10);
  }
  const sphere = (y, r, glow) => {
    ball(b, 0, y, 0, r, pink, { seg: 20, steps: 13 });
    for (const k of [-0.62, -0.25, 0.18, 0.55]) b.lathe(0, y + k * r, 0, [[Math.sqrt(1 - k * k) * r + 0.5, 0], [Math.sqrt(1 - (k + 0.05) ** 2) * r + 0.5, 0.05 * r]], band(glow), { seg: 22 });
  };
  sphere(96, 25, '#ff5ab4'); sphere(272, 22.5, '#c85aff'); sphere(350, 8, '#ff5ab4');
  for (const y of [132, 160, 188, 216]) ball(b, 0, y, 0, 5.5, band('#ff7ac8'), { seg: 10, steps: 7 });
  b.cyl(0, 96, 0, 3, 3, 250, conc, { seg: 10 });
  b.cyl(0, 356, 0, 2.6, 1.6, 50, conc, { seg: 8 });
  b.cyl(0, 406, 0, 1.2, 0.3, 62, band('#ff3a5a'), { seg: 6 });
}
function shTwist(b) {
  // Shanghai Tower: a rounded triangle that turns 120 degrees as it tapers to 632 m
  const N = 30, M = 46;
  const P = (i, j) => {
    const t = j / M, a = (i / N) * TAU, turn = t * (TAU / 3);
    const r = lerp(48, 27, t) * (1 + 0.14 * Math.cos(3 * a)) * (i === 2 ? 0.86 : 1);
    return V(Math.cos(a + turn) * r, t * 600 + (j === M ? (i / N) * 32 : 0), Math.sin(a + turn) * r);
  };
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < N; i++) {
      const u0 = (i * 9.4) / 12.8, u1 = ((i + 1) * 9.4) / 12.8, v0 = (j * 13) / 12.8, v1 = ((j + 1) * 13) / 12.8;
      b.quad(P(i + 1, j), P(i, j), P(i, j + 1), P(i + 1, j + 1), 'glass#b4cede', { uv: [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] });
    }
    for (const i of [2, 12, 22]) b.beam(P(i, j), P(i, j + 1), 2.2, { l: 'paint', c: '#bfe4ff', glow: 2 });
    if (j % 6 === 5) for (let i = 0; i < N; i++) b.beam(P(i, j), P(i + 1, j), 1.6, 'metal#c4ccd4');
  }
  for (let i = 0; i < N; i++) b.beam(P(i, M), P(i + 1, M), 3, { l: 'paint', c: '#dff2ff', glow: 2.6 });
}
function shOpener(b) {
  // the World Financial Center and the trapezium cut through its crown
  const H = 492, face = (pts) => b.quad(...pts, 'glass#8fb4d0', { uv: pts.map((p) => [(p.x + p.z) / 12.8, p.y / 12.8]) });
  const w = (y) => lerp(29, 26, y / H), d = (y) => lerp(29, 5, Math.pow(y / H, 1.7));
  const seg = 24;
  for (let k = 0; k < seg; k++) {
    const y0 = (k * 430) / seg, y1 = ((k + 1) * 430) / seg;
    face([V(-w(y0), y0, d(y0)), V(w(y0), y0, d(y0)), V(w(y1), y1, d(y1)), V(-w(y1), y1, d(y1))]);
    face([V(w(y0), y0, -d(y0)), V(-w(y0), y0, -d(y0)), V(-w(y1), y1, -d(y1)), V(w(y1), y1, -d(y1))]);
    face([V(w(y0), y0, d(y0)), V(w(y0), y0, -d(y0)), V(w(y1), y1, -d(y1)), V(w(y1), y1, d(y1))]);
    face([V(-w(y0), y0, -d(y0)), V(-w(y0), y0, d(y0)), V(-w(y1), y1, d(y1)), V(-w(y1), y1, -d(y1))]);
  }
  const hole = (y) => lerp(13, 19, (y - 430) / 44);
  for (const s of [-1, 1]) {
    const q = [V(s * hole(430), 430, d(430)), V(s * w(430), 430, d(430)), V(s * w(474), 474, d(474)), V(s * hole(474), 474, d(474))];
    face(s > 0 ? q : [q[1], q[0], q[3], q[2]]);
    const r = q.map((p) => V(p.x, p.y, -p.z));
    face(s > 0 ? [r[1], r[0], r[3], r[2]] : r);
    b.beam(q[0], q[3], 2, { l: 'paint', c: '#4aa8ff', glow: 2.4 });
    b.quad(V(s * w(430), 430, -d(430)), V(s * w(430), 430, d(430)), V(s * w(474), 474, d(474)), V(s * w(474), 474, -d(474)), 'glass#8fb4d0', { double: true });
  }
  b.box(-w(474), 474, -d(474), w(474), H, d(474), 'metal#aab8c4');
  b.box(-w(474) - 0.6, H - 4, -d(474) - 0.6, w(474) + 0.6, H - 1, d(474) + 0.6, { l: 'paint', c: '#4aa8ff', glow: 2.6 });
  b.box(-19, 429, -d(430), 19, 431, d(430), { l: 'paint', c: '#8ac8ff', glow: 2 });
}
function shJinmao(b) {
  // Jin Mao: eight-sided, stepped like a pagoda, the steps crowding toward the top
  let y = 0, r = 30, h = 64;
  while (y < 370) {
    b.lathe(0, y, 0, [[r, 0], [r * 0.95, h]], 'glass#b8c4c8', { seg: 8, flat: true });
    b.lathe(0, y + h - 2.5, 0, [[r * 1.06, 0], [r * 1.1, 2], [r * 0.9, 3]], { l: 'metal', c: '#d8d4c4', glow: 0.5 }, { seg: 8, flat: true });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.beam(V(Math.sin(a) * r * 1.01, y, Math.cos(a) * r * 1.01), V(Math.sin(a) * r * 0.96, y + h, Math.cos(a) * r * 0.96), 1.2, { l: 'metal', c: '#cfd0c8', glow: 0.35 }); }
    y += h; r *= 0.945; h = Math.max(12, h * 0.82);
  }
  b.lathe(0, y, 0, [[r, 0], [r * 0.5, 16], [r * 0.62, 17], [r * 0.2, 30], [1.4, 34], [0.3, 62]], { l: 'metal', c: '#e8ddb8', glow: 1.4 }, { seg: 8, flat: true });
}

function shanghaiInit(assets, kit) {
  const R = kit.rng(303);
  const board = boardMaker(kit), vboard = vertical(kit);
  const P = partsFor(kit, 'sh');
  const shops = [board('小笼包 · 生煎', { w: 3.4, h: 0.62, bg: '#8a1a14' }), board('阳春面馆', { w: 3.4, h: 0.62, bg: '#2a1c12' }), board('水果超市', { w: 3.4, h: 0.62, bg: '#1f5a2a', fg: '#ffffff' })];
  const names = {
    lane: board('长乐里', { w: 2.6, h: 0.7, bg: '#d8d0bc', fg: '#2a2018', lit: 0.1 }),
    cafe: board('咖啡 · 面包', { w: 2.2, h: 0.48, bg: '#1c2a24' }),
    flower: board('鲜花', { w: 1.8, h: 0.48, bg: '#5a2440' }),
    bike: board('修车 · 打气', { w: 2.0, h: 0.46, bg: '#e8e2d0', fg: '#1c3a6a' }),
    pier: board('十六铺码头', { w: 3.6, h: 0.7, bg: '#14355a', fg: '#ffffff', lit: 0.8 }),
    ferry: board('轮渡站', { w: 2.4, h: 0.6, bg: '#14355a', fg: '#ffffff', lit: 0.8 }),
  };
  const neon = [vboard('老字号', { bg: '#a01814' }), vboard('生煎馒头', { bg: '#14355a' }), vboard('旗袍定制', { bg: '#5a1440' })];
  // the national flag: a large star and four small ones in the upper hoist
  const flag = kit.sign({
    w: 3.2, h: 2.1, lines: [], bg: '#d8201a', lit: 0.35, wear: 0.1,
    paint(g, pw, ph) {
      const star = (cx, cy, r, turn) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = turn - Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.4 : r; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * k, cy + Math.sin(a) * k); } g.fill(); };
      g.fillStyle = '#ffde21';
      const u = pw / 30;
      star(5 * u, 5 * u, 3 * u, 0);
      for (const [x, y] of [[10, 2], [12, 4], [12, 7], [10, 9]]) star(x * u, y * u, u, Math.atan2(5 - y, 5 - x) + Math.PI / 2);
    },
  });
  const clock = kit.sign({
    w: 5.4, h: 5.4, lines: [], bg: '#d8cba6', lit: 0.9, wear: 0.1,
    paint(g, pw) {
      const c = pw / 2;
      g.fillStyle = '#fff6da'; g.beginPath(); g.arc(c, c, c * 0.9, 0, 7); g.fill();
      g.strokeStyle = '#3a2c18'; g.lineWidth = pw * 0.035; g.beginPath(); g.arc(c, c, c * 0.88, 0, 7); g.stroke();
      g.fillStyle = '#2a2014'; g.font = `700 ${pw * 0.09}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = (i / 12) * TAU - Math.PI / 2; g.fillText(t, c + Math.cos(a) * c * 0.7, c + Math.sin(a) * c * 0.7); });
      g.lineCap = 'round';
      for (const [a, len, wid] of [[-2.6, 0.45, 0.05], [0.35, 0.68, 0.03]]) { g.lineWidth = pw * wid; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * c * len, c + Math.sin(a) * c * len); g.stroke(); }
    },
  });

  P.lod('plane', (b, far) => shPlane(b, kit.rng(311), { far }));
  P.lod('plane2', (b, far) => shPlane(b, kit.rng(312), { far, reach: 4.4 }));
  P.lod('camphor', (b, far) => broadTree(b, kit.rng(313), { h: 7, r: 3, tones: ['leaf#5a8a32', 'leaf#3e6a26', 'leaf#2a4a1c'], far }));
  P.add('camphorfar', (b) => broadTree(b, kit.rng(314), { h: 8, r: 3.8, tones: ['leaf#4e7a2c', 'leaf#376020', 'leaf#24421a'], far: true, fork: 0.2 }), { castShadow: false });
  P.small('hedge', (b) => shrub(b, kit.rng(315), { r: 0.6, tones: ['leaf#4e7a2c', 'leaf#376020', 'leaf#24421a'], n: 70, leaf: 0.14 }));
  P.small('mum', (b) => shrub(b, kit.rng(316), { r: 0.42, tones: ['leaf#4e7a2c', 'leaf#376020', 'leaf#24421a'], bloom: 'fabric#f4c41e', n: 50, leaf: 0.12 }));
  for (let v = 0; v < 3; v++) {
    P.add(`lane${v}`, (b) => shShikumen(b, kit.rng(320 + v), v, null));
    P.add(`shop${v}`, (b) => shShikumen(b, kit.rng(325 + v), v, shops[v]));
  }
  for (let v = 0; v < 4; v++) P.add(`bank${v}`, (b) => shClassic(b, kit.rng(330 + v), v, flag));
  P.add('deco0', (b) => {
    // a french-concession apartment house: rounded balconies, warm plaster
    b.box(-10, -1.5, -7, 10, 0.2, 7.2, 'stone#8d867a');
    shopfront(b, -10, 10, 0.2, 7, 3.8, { bays: 6, wall: 'stone#c8bca0', frame: 'wood#2a3a30' });
    b.facade({ x0: -10, x1: 10, y0: 4, z: 7, floors: 4, fh: 3.2, bays: 7, wall: { l: 'plaster', c: '#e4cf9e', glow: 0.1 }, win: 'window', ww: 0.55, wh: 0.62, frame: 'wood#4a3424' });
    sidesAndBack(b, 20, 14, 16.8, 'plaster#d8c49a', { y0: 0 });
    for (const y of [7.2, 10.4, 13.6]) for (const x of [-5.7, 5.7]) { b.box(x - 1.8, y - 0.14, 7, x + 1.8, y + 0.08, 8, 'stone#e0d6bc', { bottom: true }); b.railing(V(x - 1.7, y + 0.08, 7.9), V(x + 1.7, y + 0.08, 7.9), 0.95, 'metal#24282c', { gap: 0.24 }); }
    b.box(-10.4, 16.8, -7.2, 10.4, 17.3, 7.5, 'stone#d8cdb0', { bottom: true });
    b.hip(0, 17.3, 0, 19, 13, 2.6, 'tile#a85a42', { over: 0.3 });
  });
  P.add('deco1', (b) => {
    b.box(-8, -1.5, -7, 8, 0.2, 7.2, 'stone#8d867a');
    shopfront(b, -8, 8, 0.2, 7, 3.8, { bays: 4, wall: 'brick#b4a89a', frame: 'wood#3a2418' });
    b.facade({ x0: -8, x1: 8, y0: 4, z: 7, floors: 3, fh: 3.3, bays: 5, wall: 'brick#c4765e', win: 'shutters#3a5a4a', ww: 0.6, wh: 0.62, frame: 'stone#e0d6bc' });
    sidesAndBack(b, 16, 14, 13.9, 'brick#c4765e', { y0: 0 });
    b.gable(0, 13.9, 0, 16, 14, 3.2, 'tile#8a4a3a', { over: 0.5, wall: 'brick#c4765e' });
    for (const x of [-4, 4]) { b.box(x - 1, 15, 3.6, x + 1, 16.6, 5.4, 'plaster#e4d8bc'); b.quad(V(x - 0.6, 15.2, 5.42), V(x + 0.6, 15.2, 5.42), V(x + 0.6, 16.3, 5.42), V(x - 0.6, 16.3, 5.42), 'window'); b.gable(x, 16.6, 4.5, 2.1, 1.9, 0.7, 'tile#8a4a3a', { over: 0.2, wall: 'plaster#e4d8bc' }); }
  });
  P.add('quaywall', (b) => {
    // 12 m of the Bund embankment: granite face, the promenade above, rail and lamp over the river
    b.box(-6, -1.5, -7.6, 6, 1.95, 0, 'stone#a8a294');
    b.box(-6, 1.95, -7.6, 6, 2.05, 0.18, 'paving#c4bcae');
    b.box(-6, 0.9, 0, 6, 1.05, 0.12, 'stone#c8c2b4');
    for (const x of [-4, 0, 4]) { b.box(x - 1.3, 2.05, -0.8, x + 1.3, 2.4, -0.1, 'stone#b4ae9e'); }
    rail(b, -6, 6, -7.3, { mat: 'metal#2c3a34', gap: 1.5, y: 2.05 });
    b.cyl(0, 2.05, -6.8, 0.09, 0.06, 3.6, 'metal#22302a', { seg: 8 });
    for (const [x, y] of [[-0.5, 5.35], [0.5, 5.35], [0, 5.95]]) { b.beam(V(0, y - 0.3, -6.8), V(x, y - 0.1, -6.8), 0.05, 'metal#22302a'); ball(b, x, y, -6.8, 0.21, { l: 'paint', c: '#fff0c4', glow: 2.4 }, { seg: 9, steps: 6 }); }
  });
  P.small('flowers', (b) => { const r = kit.rng(340); for (let x = -1.1; x < 1.2; x += 0.4) leaves(b, r, x, 0.14, 0, 0.3, 0.2, 0.3, 24, 0.11, ['fabric#e8341a', 'fabric#f4c41e', 'leaf#3e6a26'], { shell: 0.4 }); });
  P.add('lamp', (b) => {
    b.cyl(0, -0.2, 0, 0.13, 0.08, 8.4, 'metal#3a4248', { seg: 8 });
    b.beam(V(0, 7.6, 0), V(0, 8.3, 1.6), 0.08, 'metal#3a4248');
    b.box(-0.18, 8.14, 1.45, 0.18, 8.34, 2.05, 'metal#3a4248').box(-0.14, 8.1, 1.55, 0.14, 8.16, 1.98, { l: 'glass', c: '#ffe0a8', glow: 2.6 });
  });
  P.add('truss', (b) => shTruss(b, 6.8));
  P.add('pearl', (b) => shPearl(b));
  P.add('twist', (b) => shTwist(b));
  P.add('opener', (b) => shOpener(b));
  P.add('jinmao', (b) => shJinmao(b));
  for (let v = 0; v < 4; v++) P.add(`tower${v}`, (b) => {
    glassTower(b, [34, 40, 28, 46][v], [30, 26, 28, 30][v], [180, 130, 235, 96][v], { tint: ['#9fb8cc', '#c8b894', '#7fa0b8', '#b8c0c4'][v], steps: [2, 1, 3, 1][v] });
    b.box(-24, [176, 126, 231, 92][v], 16, 24, [178, 128, 233, 94][v], 17, { l: 'paint', c: ['#4ac8ff', '#ffb04a', '#ff5a8a', '#6affb0'][v], glow: 0 });
  });
  P.add('farbank', (b) => {
    // Pudong's embankment: green strip, low blocks and a chain of lamps along the water
    b.box(-40, -6, -5, 40, 1.4, 5, 'stone#8f887a');
    for (let x = -38; x <= 38; x += 4) ball(b, x, 2.6, 4.6, 0.4, { l: 'paint', c: '#ffd890', glow: 3 }, { seg: 6, steps: 3 });
    const r = kit.rng(341);
    for (let x = -34; x <= 34; x += 8) leaves(b, r, x + r() * 3, 4.2, -2, 4.4, 3, 3.4, 40, 2.2, ['leaf#4e7a2c', 'leaf#376020', 'leaf#24421a'], { shell: 0.5 });
  });
  P.add('lowblock', (b) => {
    for (const [x, w, h] of [[-26, 22, 26], [0, 24, 40], [27, 20, 20]]) b.at(x, 0, 0, 0, () => glassTower(b, w, 18, h, { tint: '#b4bec6', crown: false }));
  });
  P.add('cruise', (b) => {
    b.hull(0, 0, 0, 30, 7.4, 2.0, 'paint#e8e4da', { sheer: 0.8, rim: 'paint#b8341f', deck: 'wood#9a7450' });
    for (const [y, l, w] of [[2.2, 20, 5.8], [4.7, 14, 4.8]]) {
      b.box(-l / 2 - 2, y, -w / 2, l / 2 - 2, y + 0.3, w / 2, 'paint#c8321f', { bottom: true });
      b.box(-l / 2 - 1.6, y + 0.3, -w / 2 + 0.3, l / 2 - 2.4, y + 2.2, w / 2 - 0.3, { l: 'glass', c: '#e8c88a', glow: 0.5 });
      eastRoof(b, -2, y + 2.3, 0, l - 1, w, 0.8, { tile: 'tile#d8a428', over: 0.7, lift: 0.5, ends: false, rafters: null, seg: 4 });
    }
    for (let x = -14; x <= 12; x += 1.6) for (const z of [-3.55, 3.55]) ball(b, x, 2.45, z, 0.16, { l: 'paint', c: '#ffcf50', glow: 3.4 }, { seg: 5, steps: 3 });
  });
  P.add('barge', (b) => {
    b.hull(0, 0, 0, 34, 7, 1.6, 'metal#8a3a2a', { sheer: 0.6, rim: 'metal#3a3c40', deck: 'metal#5a5c5e' });
    for (let i = 0; i < 4; i++) b.box(-9 + i * 5.4, 1.2, -2.4, -4.2 + i * 5.4, 2.6 + (i % 2) * 0.7, 2.4, ['rubble#9a8f7a', 'concrete#b4a890', 'rubble#6a645a', 'metal#3a6a8a'][i]);
    b.box(-15.6, 1.4, -2.6, -11.4, 4.6, 2.6, 'paint#e4e0d4');
    for (const z of [-2.62, 2.62]) b.quad(V(-15, 3.1, z), V(-12, 3.1, z), V(-12, 4.1, z), V(-15, 4.1, z), 'glass#e8c88a', { double: true });
    b.cyl(-13.5, 4.6, 0, 0.07, 0.05, 2.6, 'metal#3a3c40', { seg: 6 });
    ball(b, -13.5, 7.3, 0, 0.2, { l: 'paint', c: '#4aff8a', glow: 3 }, { seg: 6, steps: 3 });
  });
  P.add('ebike', (b) => scooterBike(b, kit.rng(342), { body: '#2a2e36', box: '#e8a816', electric: true, rider: { top: '#e8a816', helmet: '#e8a816' } }));

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, pave = f.half + sg.pavement, y = f.roadY(s);
      if (s % 32 === 4 && !sg.bridge) for (const side of [-1, 1]) f.put('sh_lamp', s, side * (f.half + 0.55), { y: y - 0.05, rot: f.heading(s) - side * Math.PI / 2 });
      if (id === 'wukang' && s % 26 === 13) for (const side of [-1, 1]) {
        const d = side * (pave + 10.5);
        if (!f.free(s, d, 8)) continue;
        const v = hash(s + side * 7) < 0.5 ? 0 : 1;
        f.put(`sh_deco${v}`, s, d, { face: 'road', y: y - 0.1, scale: [v ? 1.45 : 1.18, 0.9 + hash(s * 3 + side) * 0.3, 1] });
        f.reserve(s - 13, s + 13, d - 8, d + 8);
      }
      if (id === 'lilong' && s % 10 === 5) for (const side of [-1, 1]) {
        const d = side * (pave + 5);
        if (!f.free(s, d, 4)) continue;
        const v = (hash(s * 1.3 + side) * 3) | 0, w = [8.4, 7.2, 9.6][v], shop = hash(s * 2.9 + side) < 0.34;
        f.put(`sh_${shop ? 'shop' : 'lane'}${v}`, s, d, { face: 'road', y: y - 0.08, scale: [10.1 / w, 0.96 + hash(s + side * 5) * 0.1, 1] });
        f.reserve(s - 5, s + 5, d - 5, d + 5);
      }
      if (id === 'bund' || id === 'bund2' || id === 'shiliupu') {
        if (s % 12 === 6 && s > 2940) f.put('sh_quaywall', s, -(f.half + 4.6), { face: 'road', y: y - 0.05 });
        if (s % 4 === 0 && hash(s) < 0.75) f.put('sh_flowers', s, -(f.half + 4.2), { y: y - 0.05, rot: f.heading(s) + Math.PI / 2 });
        // the old banks and trading houses, shoulder to shoulder
        if (s % 42 === 21 && (id === 'bund' || id === 'bund2')) {
          const d = pave + 9;
          if (f.free(s, d, 12)) {
            const v = (Math.floor(s / 42) * 3 + 1) % 4, w = [30, 24, 36, 27][v];
            f.put(`sh_bank${v}`, s, d, { face: 'road', y: y - 0.1, scale: [39.5 / w, 1, 1] });
            f.reserve(s - 21, s + 21, d - 9, d + 9);
          }
        }
        if (s % 80 === 40) f.put('sh_farbank', s, -408, { y: 0, rot: f.heading(s) + Math.PI / 2 });
      }
    }
  };

  const shoppers = (b, r, n, x0, x1, z, o = {}) => { for (let i = 0; i < n; i++) person(b, r, x0 + ((x1 - x0) * (i + r() * 0.6)) / n, o.y || 0, z + (r() - 0.5) * (o.dz ?? 1), { pose: o.pose || (r() < 0.5 ? 'walk' : 'stand'), ...o }, o.ry ?? (r() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (r() - 0.5) * 0.5); };
  const stallAt = (f, s, d, seed, opts, extra) => f.build((b) => { const r = kit.rng(seed); stallFrame(b, r, opts); person(b, r, 0.3, 0, -1.1, { arms: 'hold' }); extra?.(b, r); }, s, d, { face: 'road', y: f.roadY(s) - 0.05 });
  const events = {
    planetunnel(f) {
      f.build((b) => { bench(b); person(b, kit.rng(351), 0.2, 0, 0.05, { pose: 'sit', top: '#3a5a7a' }); }, f.at + 40, f.half + 2.6, { face: 'road', y: f.roadY(f.at + 40) - 0.02 });
    },
    bikerepair(f) {
      f.build((b) => {
        const r = kit.rng(352);
        for (const x of [-1.4, 0.2]) { wheelAt(b, x - 0.5, 0, 0.32, { w: 0.04 }); wheelAt(b, x + 0.5, 0, 0.32, { w: 0.04 }); for (const [a, c] of [[V(x - 0.5, 0.32, 0), V(x - 0.2, 0.85, 0)], [V(x + 0.5, 0.32, 0), V(x + 0.3, 0.9, 0)], [V(x - 0.2, 0.8, 0), V(x + 0.3, 0.8, 0)], [V(x, 0.35, 0), V(x - 0.2, 0.85, 0)], [V(x, 0.35, 0), V(x + 0.3, 0.85, 0)]]) b.beam(a, c, 0.04, x < 0 ? 'paint#2a5a3a' : 'paint#1c1c20'); }
        person(b, r, 1.6, 0, 0.6, { pose: 'crouch', top: '#2a4a7a', arms: 'hold', hat: 'cap' }, -1.9);
        b.box(2.1, 0, -0.3, 2.8, 0.4, 0.3, 'metal#8a3a2a');
        b.beam(V(3.1, 0, 0), V(3.1, 1.9, 0), 0.07, 'wood#6a4a30');
        b.sign(names.bike, 3.1, 1.95, 0.05, { width: 1.5 });
      }, f.at, f.half + 2.4, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    cafe(f) {
      f.build((b) => {
        const r = kit.rng(353);
        for (let i = 0; i < 4; i++) {
          const x = -4 + i * 2.7;
          b.cyl(x, 0, 0, 0.04, 0.04, 0.72, 'metal#3a3c40', { seg: 6 }).cyl(x, 0.72, 0, 0.38, 0.38, 0.04, 'marble', { seg: 14 });
          for (const s of [-1, 1]) { b.box(x + s * 0.68 - 0.2, 0.42, -0.2, x + s * 0.68 + 0.2, 0.47, 0.2, 'wood#8a5c34', { bottom: true }); for (const dz of [-0.16, 0.16]) b.beam(V(x + s * 0.68, 0, dz), V(x + s * 0.68, 0.42, dz), 0.035, 'metal#3a3c40'); if (r() < 0.75) person(b, r, x + s * 0.68, -0.04, 0, { pose: 'sit', arms: 'hold' }, -s * Math.PI / 2); }
          if (i % 2 === 0) { b.cyl(x, 0.76, 0, 0.03, 0.03, 1.7, 'metal#8a8e94', { seg: 6 }); b.lathe(x, 2.3, 0, [[1.3, 0], [0.8, 0.28], [0.02, 0.42]], 'fabric#2a5a48', { seg: 10, flat: true }); }
        }
        b.sign(names.cafe, 0, 3.1, -0.9, { width: 2.6 }); for (const x of [-1.2, 1.2]) b.beam(V(x, 0, -0.95), V(x, 3, -0.95), 0.07, 'metal#2a2c30');
      }, f.at, f.half + 2.3, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    wukang(f) {
      // the prow of the flatiron points back up the road at the arriving car
      f.build((b) => shWukang(b), f.at + 26, f.half + 15.5, { rot: f.heading(f.at) - Math.PI / 2 - 0.12, y: f.roadY(f.at) - 0.15 });
      f.build((b) => shoppers(b, kit.rng(354), 7, -8, 8, 0, { dz: 1.4 }), f.at + 6, f.half + 2.4, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    florist(f) {
      stallAt(f, f.at, f.half + 2.4, 355, { cloth: '#5a2440', goods: ['#e8405a', '#f4b0c4', '#f4f0e8'], board: names.flower }, (b, r) => {
        for (let i = 0; i < 16; i++) { const x = -2.6 + (i % 8) * 0.28, z = 0.5 + Math.floor(i / 8) * 0.34; b.cyl(x, 0, z, 0.1, 0.13, 0.36, 'metal#8a9a9e', { seg: 8 }); leaves(b, r, x, 0.62, z, 0.19, 0.2, 0.19, 26, 0.09, [`fabric${pick(r, ['#e8405a', '#f4c41e', '#f4f0e8', '#e87aa0'])}`, 'leaf#3e6a26', 'leaf#3e6a26']); }
      });
    },
    artdeco(f) {
      f.build((b) => {
        const wall = { l: 'plaster', c: '#d8c8a4', glow: 0.14 };
        b.box(-12, -1.5, -8, 12, 0.2, 8, 'stone#8d867a');
        for (const [w, h0, h1, z] of [[24, 0.2, 18, 7], [15, 18, 27, 6], [8, 27, 34, 5]]) {
          b.facade({ x0: -w / 2, x1: w / 2, y0: h0, z, floors: Math.round((h1 - h0) / 3), fh: (h1 - h0) / Math.round((h1 - h0) / 3), bays: Math.round(w / 2.8), wall, win: 'window', ww: 0.55, wh: 0.62, frame: 'wood#3a4a40' });
          sidesAndBack(b, w, z * 2, h1 - h0, wall, { y0: h0, deep: 0 });
          b.box(-w / 2 - 0.2, h1, -z - 0.2, w / 2 + 0.2, h1 + 0.5, z + 0.3, 'stone#e8dfc8', { bottom: true });
          for (let x = -w / 2 + 0.5; x <= w / 2; x += w / 4) b.box(x - 0.22, h0, z, x + 0.22, h1 + 1.2, z + 0.28, 'stone#e8dfc8');
        }
        b.cyl(0, 34.5, 0, 0.14, 0.07, 6, 'metal#c8c8c8', { seg: 6 });
      }, f.at, -(f.half + 14), { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    squaredance(f) {
      f.build((b) => {
        const r = kit.rng(356);
        b.box(-8, -1.4, -3.4, 8, 0.02, 3.4, 'paving#b4aca0');
        for (let i = 0; i < 14; i++) person(b, r, -6 + (i % 7) * 1.9 + (i > 6 ? 0.6 : 0), 0.02, i > 6 ? -1.3 : 1.1, { arms: i % 2 ? 'out' : 'up', top: ['#c8241a', '#e8407a', '#c8241a', '#e8e4da'][i % 4], legs: '#22242a', pose: 'walk' }, 0.1 * Math.sin(i));
        b.box(6.6, 0, -0.3, 7.3, 0.8, 0.3, 'paint#22242a'); for (const y of [0.25, 0.6]) b.cyl(6.95, y - 0.14, 0.3, 0.14, 0.14, 0.04, 'metal#8a8e94', { seg: 10 });
      }, f.at + 8, -(f.half + 6), { face: 'road', y: f.roadY(f.at) - 0.03 });
    },
    lanegate(f) {
      for (const side of [-1, 1]) f.put('sh_lanegate', f.at, side * (f.half + 3.4), { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    xiaolongbao(f) {
      stallAt(f, f.at, f.half + 2.3, 357, { cloth: '#8a1a14', goods: ['#f0e6d0', '#e4d4b0', '#d8c49a'], board: shops[0] }, (b, r) => {
        // towers of bamboo steamers over the boiler
        for (const [x, n] of [[-1.9, 6], [-2.55, 4], [1.85, 5]]) {
          b.cyl(x, 0, 0.1, 0.3, 0.3, 0.82, 'metal#8a8e94', { seg: 12 });
          for (let i = 0; i < n; i++) { b.cyl(x, 0.84 + i * 0.13, 0.1, 0.31, 0.31, 0.1, 'thatch#c8a86a', { seg: 14 }); b.cyl(x, 0.94 + i * 0.13, 0.1, 0.32, 0.32, 0.025, 'wood#8a6a3c', { seg: 14 }); }
        }
        person(b, r, -2.2, 0, -0.7, { top: '#e8e4da', arms: 'hold', hat: 'cap', hatColor: '#f4f2ea' });
        shoppers(b, r, 3, -1.5, 1.5, 1.3, { ry: Math.PI, pose: 'stand' });
      });
    },
    laundrylane(f) {
      for (let k = 0; k < 4; k++) {
        const s = f.at + k * 16, y = f.roadY(s) + 6.6;
        for (const side of [-1, 1]) f.cable([s, side * (f.half + 0.6), y], [s, side * (f.half + 3), y - 0.3], { sag: 0.05, radius: 0.02 });
      }
      f.build((b) => { const r = kit.rng(358); b.cyl(0, 0.48, 0, 0.45, 0.45, 0.05, 'wood#8a6038', { seg: 12 }).cyl(0, 0, 0, 0.05, 0.05, 0.48, 'wood#5a4028', { seg: 6 }); for (const s of [-1, 1]) person(b, r, s * 0.75, -0.04, 0, { pose: 'sit', arms: 'hold', hair: '#c4c0b8' }, -s * Math.PI / 2); person(b, r, 0, 0, -0.95, { pose: 'stand', hair: '#b8b4ac' }); }, f.at + 24, f.half + 2.2, { face: 'road', y: f.roadY(f.at + 24) - 0.05 });
    },
    chess(f) {
      f.build((b) => {
        const r = kit.rng(359);
        for (const x of [-2.2, 1.8]) {
          b.box(x - 0.45, 0.55, -0.45, x + 0.45, 0.62, 0.45, 'wood#c8a06a', { bottom: true });
          b.beam(V(x, 0, 0), V(x, 0.55, 0), 0.09, 'wood#6a4a30');
          for (let i = 0; i < 20; i++) b.cyl(x - 0.34 + (i % 5) * 0.17, 0.62, -0.3 + Math.floor(i / 5) * 0.2, 0.05, 0.05, 0.03, i % 2 ? 'paint#a81e14' : 'paint#1c1c1c', { seg: 7 });
          for (const s of [-1, 1]) person(b, r, x + s * 0.72, -0.05, 0, { pose: 'sit', arms: 'hold', hair: '#b4b0a8', top: pick(r, ['#2a3a4a', '#4a4a3a', '#5a2a2a']) }, -s * Math.PI / 2);
          shoppers(b, r, 3, x - 1, x + 1, 0.9, { ry: Math.PI, pose: 'stand' });
        }
      }, f.at, f.half + 2.6, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    fruitstand(f) { stallAt(f, f.at, f.half + 2.3, 360, { cloth: '#1f5a2a', goods: ['#e8821a', '#c8241a', '#d8c41e', '#6a9a2a'], board: shops[2] }, (b, r) => shoppers(b, r, 2, -0.8, 0.8, 1.25, { ry: Math.PI, pose: 'stand' })); },
    broadway(f) {
      // the stepped brick apartment tower that guards the north end of the bridge
      f.build((b) => {
        const wall = { l: 'brick', c: '#c8a488', glow: 0.22 };
        for (const [w, d, h0, h1] of [[44, 18, 0, 34], [28, 18, 34, 50], [16, 14, 50, 63], [9, 9, 63, 72]]) {
          const n = Math.round((h1 - h0) / 3.4);
          b.facade({ x0: -w / 2, x1: w / 2, y0: h0, z: d / 2, floors: n, fh: (h1 - h0) / n, bays: Math.round(w / 3), wall, win: 'window', ww: 0.5, wh: 0.58, frame: 'stone#d8cdb0' });
          sidesAndBack(b, w, d, h1 - h0, wall, { y0: h0, deep: 0 });
          b.box(-w / 2 - 0.4, h1 - 0.3, -d / 2 - 0.4, w / 2 + 0.4, h1 + 0.5, d / 2 + 0.4, { l: 'stone', c: '#e8dfc8', glow: 0.5 }, { bottom: true });
        }
      }, f.at, f.half + 30, { face: 'road', y: f.roadY(f.at) - 1.4 });
    },
    waibaidu(f) {
      for (const s of [SH_CREEK - 27, SH_CREEK + 27]) f.put('sh_truss', s, 0, { y: f.roadY(s) - 0.02, rot: f.heading(s) });
    },
    creekboats(f) {
      return movers(f, P.parts, [-1, 1].map((side, i) => ({ part: 'sh_barge', s: SH_CREEK + side * 14, d: side * 70, y: -0.3, rot: i ? 0 : Math.PI, scale: 0.55, step: (t, m, home) => { m.position.x = home.x + side * ((t * 1.3 + i * 40) % 90 - 45); m.position.y = home.y + 0.04 * Math.sin(t + i); } })));
    },
    bundpark(f) {
      for (let i = 0; i < 12; i++) { const s = f.at + i * 8; f.put('sh_camphor', s, -(f.half + 8.5), { y: f.roadY(s) + 1.9, rot: f.rnd() * 6, scale: 0.75 }); }
      f.build((b) => shoppers(b, kit.rng(361), 12, -18, 18, 0, { dz: 2.5 }), f.at + 40, -(f.half + 10), { face: 'road', y: f.roadY(f.at + 40) + 2 });
    },
    pudong(f) {
      f.put('sh_pearl', f.at - 260, -485, { y: 0 });
      f.put('sh_jinmao', f.at + 220, -590, { y: 0, rot: 0.4 });
      f.put('sh_opener', f.at + 330, -620, { y: 0, rot: 0.9 });
      f.put('sh_twist', f.at + 450, -560, { y: 0, rot: 1.2 });
      for (let i = 0; i < 22; i++) {
        const s = f.at - 640 + i * 70 + f.rnd() * 30, d = -(455 + f.rnd() * 260);
        f.put(`sh_tower${i % 4}`, s, d, { y: -4, rot: f.rnd() * 0.6 + 1.2, scale: [0.8, 0.55 + f.rnd() * 0.6, 0.8] });
        f.put('sh_lowblock', s + 34, -(432 + f.rnd() * 14), { y: 0.5, rot: Math.PI / 2 });
      }
    },
    customs(f) { f.put('sh_customs', f.at, f.half + 15.5, { face: 'road', y: f.roadY(f.at) - 0.1 }); },
    domebank(f) { f.put('sh_bank0', f.at, f.half + 13.5, { face: 'road', y: f.roadY(f.at) - 0.1, scale: [1.35, 1.15, 1] }); },
    greencap(f) { f.put('sh_bank1', f.at, f.half + 13.5, { face: 'road', y: f.roadY(f.at) - 0.1, scale: [1.1, 1.2, 1] }); },
    promenade(f) {
      for (let k = 0; k < 4; k++) f.build((b) => shoppers(b, kit.rng(362 + k), 8, -11, 11, 0, { dz: 3 }), f.at + k * 26, -(f.half + 9), { face: 'road', y: f.roadY(f.at + k * 26) + 2 });
    },
    cruises(f) {
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'sh_cruise', s: f.at + i * 90, d: -(60 + i * 55), y: -0.4, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2, step: cruise(120, 3.2, i / 3) })));
    },
    barges(f) {
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'sh_barge', s: f.at + i * 70, d: -(140 + i * 60), y: -0.3, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2, step: cruise(160, 2.2, i / 3 + 0.1) })));
    },
    banks(f) { for (const [ds, v] of [[0, 2], [44, 3]]) f.put(`sh_bank${v}`, f.at + ds, f.half + 13, { face: 'road', y: f.roadY(f.at + ds) - 0.1, scale: [1.08, 1.12, 1] }); },
    ferrypier(f) {
      f.build((b) => {
        b.box(-14, -3.5, -5, 14, 0.3, 5, 'concrete#a8a294');
        for (const x of [-12, -4, 4, 12]) for (const z of [-4, 4]) b.cyl(x, 0.3, z, 0.18, 0.18, 4, 'metal#e4e0d4', { seg: 8 });
        b.box(-14.5, 4.3, -5.5, 14.5, 4.8, 5.5, 'metal#3a6a9a', { bottom: true });
        b.sign(names.ferry, 0, 5.6, 5.2, { width: 4 }).at(0, 0, 0, Math.PI, () => b.sign(names.ferry, 0, 5.6, 5.2, { width: 4 }));
        for (let x = -12; x <= 12; x += 4) ball(b, x, 4.15, 0, 0.22, { l: 'paint', c: '#fff0c4', glow: 2.6 }, { seg: 6, steps: 3 });
        shoppers(b, kit.rng(366), 10, -11, 11, 0, { y: 0.3, dz: 5 });
      }, f.at, -(f.half + 34), { face: 'road', y: 1.0 });
      return movers(f, P.parts, [{ part: 'sh_cruise', s: f.at + 4, d: -(f.half + 52), y: -0.4, rot: Math.PI / 2, step: bob(0.1, 0.8) }]);
    },
    pierstalls(f) {
      for (let i = 0; i < 6; i++) stallAt(f, f.at + i * 5.6, f.half + 3.2, 370 + i, { cloth: ['#b8241a', '#14355a', '#c8961a'][i % 3], goods: [['#e8a02a', '#c8541a'], ['#d8c41e', '#c8241a'], ['#8a5a2a', '#e8d4a8']][i % 3] }, (b, r) => shoppers(b, r, 2, -1, 1, 1.3, { ry: Math.PI, pose: 'stand' }));
      f.build((b) => { for (const s of [-1, 1]) b.beam(V(s * 3.2, 0, 0), V(s * 3.2, 4.4, 0), 0.16, 'wood#8a2416'); eastRoof(b, 0, 4.4, 0, 6.6, 1.2, 0.9, { tile: 'darktile#6a7a6a', over: 0.6, lift: 0.5, rafters: null }); b.sign(names.pier, 0, 3.9, 0.2, { width: 4.4 }); }, f.at - 8, f.half + 3.2, { face: 'driver', y: f.roadY(f.at - 8) - 0.05 });
    },
    busker(f) {
      f.build((b) => {
        const r = kit.rng(376);
        person(b, r, 0, 0, 0, { arms: 'hold', top: '#22242a' });
        b.cyl(0.05, 1.18, 0.34, 0.1, 0.13, 0.05, 'wood#8a3a14', { seg: 9 }).beam(V(-0.15, 1.3, 0.3), V(0.4, 1.34, 0.36), 0.012, 'wood#c8a060');
        b.box(-0.5, 0, 0.6, 0.3, 0.08, 1.05, 'fabric#3a2414');
        shoppers(b, r, 6, -3, 3, 2.3, { ry: Math.PI, pose: 'stand', dz: 0.5 });
      }, f.at, -(f.half + 9), { face: 'road', y: f.roadY(f.at) + 2 });
    },
    southbank(f) {
      for (let i = 0; i < 14; i++) f.put(`sh_tower${(i + 1) % 4}`, f.at - 200 + i * 55 + f.rnd() * 30, -(445 + f.rnd() * 200), { y: -4, rot: 1.3, scale: [0.75, 0.6 + f.rnd() * 0.5, 0.75] });
    },
  };
  P.add('customs', (b) => shCustoms(b, clock));
  P.add('lanegate', (b) => shLaneGate(b, names.lane));

  return {
    parts: P.parts, populate, events,
    backdrop(b) {
      b.skyline({ seed: 31, count: 260, height: [18, 115], width: [18, 46], colours: ['#8f9aa8', '#b0aa9e', '#788a9c', '#a89c90'], haze: 0.42, spread: 3.14, near: 1150, depth: 900, spires: 0.02 });
      b.skyline({ seed: 37, count: 90, height: [90, 250], width: [24, 44], colours: ['#7a90a8', '#9aa4b0'], haze: 0.5, spread: 1.1, near: 1500, depth: 700, spires: 0.06 });
    },
  };
}

const SHANGHAI = {
  id: 'cn-shanghai',
  country: 'Trung Quốc', name: 'Thượng Hải', flag: '🇨🇳', continent: 'asia', leftHand: false,
  blurb: 'Đường ngô đồng, ngõ thạch khố môn, cầu sắt Ngoại Bạch Độ và Bến Thượng Hải rực đèn',
  kind: ['city', 'river', 'night'],
  season: 'autumn',
  road: { lanes: 4, laneWidth: 3.2, shoulder: 0.4, surface: 'asphalt', bend: 0.25, height: shRoad, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#5a5a40', mix: 0.55, waves: 0.3 },
  times: { night: 5, sunset: 3, day: 2, dawn: 1 },
  weather: { clear: 4, overcast: 3, rain: 2.5, storm: 0.3, snow: 0, fog: 1 },
  air: { tint: '#c4c8d0', mix: 0.1, near: 300, far: 2000 },
  life: [],
  traffic: {
    density: 0.75,
    mix: { sedan: 5, suv: 3, taxi: 2.5, van: 0.6, bus: 1, scooter: 4, bicycle: 2 },
    local: [{ id: 'waimai', part: 'sh_ebike', kmh: 28, share: 0.9, reason: 'Xe đạp điện giao đồ ăn có mặt khắp phố Thượng Hải' }],
  },
  people: {
    density: 0.75,
    dress: ['áo khoác mỏng', 'đồ công sở', 'áo len mùa thu', 'người già mặc đồ ngủ hoa đi trong ngõ', 'khách du lịch'],
    activities: ['dạo Bến Thượng Hải', 'đánh cờ tướng', 'khiêu vũ quảng trường', 'xếp hàng mua bánh bao', 'đạp xe', 'chụp ảnh Lục Gia Chủy'],
  },
  signs: { style: 'vienna', name: '上海 · 外滩', alt: 'Thượng Hải' },
  authentic: {
    planetunnel: 'Ngô đồng Pháp che kín đường ở khu tô giới cũ',
    bikerepair: 'Thợ sửa xe đạp vỉa hè trong phố Thượng Hải',
    cafe: 'Cà phê vỉa hè khu Vũ Khang',
    wukang: 'Tòa nhà Vũ Khang hình mũi tàu (1924)',
    florist: 'Tiệm hoa nhỏ ở khu tô giới cũ',
    artdeco: 'Chung cư Art Deco thập niên 1930',
    squaredance: 'Khiêu vũ quảng trường của các bà các cô',
    lanegate: 'Cổng ngõ lý lộng có biển tên đá',
    xiaolongbao: 'Tiểu long bao và sinh tiễn, món đặc trưng Thượng Hải',
    laundrylane: 'Phơi quần áo trên sào tre và ngồi trò chuyện trong lý lộng',
    chess: 'Người già đánh cờ tướng bên đường',
    fruitstand: 'Hàng trái cây đầu ngõ',
    broadway: 'Broadway Mansions, chung cư gạch bậc thang cạnh cầu',
    waibaidu: 'Cầu Ngoại Bạch Độ, cầu giàn thép 1907 qua sông Tô Châu',
    creekboats: 'Sà lan trên sông Tô Châu',
    bundpark: 'Công viên Hoàng Phố đầu Bến Thượng Hải',
    pudong: 'Lục Gia Chủy bên kia sông: tháp Minh Châu, Kim Mậu, Trung tâm Tài chính, Tháp Thượng Hải',
    customs: 'Nhà Hải Quan với tháp đồng hồ trên Bến',
    domebank: 'Tòa ngân hàng cũ mái vòm trên Bến',
    greencap: 'Tòa nhà chóp đồng xanh Art Deco trên Bến',
    promenade: 'Người dạo trên đê ngắm Phố Đông',
    cruises: 'Du thuyền đèn mái ngói trên sông Hoàng Phố',
    barges: 'Sà lan chở vật liệu chạy trên sông Hoàng Phố',
    banks: 'Dãy ngân hàng, hãng buôn cổ điển trên Bến',
    ferrypier: 'Bến phà qua sông Hoàng Phố',
    pierstalls: 'Hàng quà vặt khu bến Thập Lục Phố',
    busker: 'Nghệ sĩ đường phố kéo vĩ cầm trên đê Bến',
    southbank: 'Cao ốc Phố Đông phía nam',
    birds: 'Hải âu trên sông Hoàng Phố',
  },
  route: {
    length: 5600, limit: 40,
    zones: [{ from: 0, limit: 35 }, { from: 2500, limit: 30 }, { from: 2850, limit: 45 }, { from: 4800, limit: 40 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'wukang', name: 'Đường ngô đồng Vũ Khang', terrain: sides(shCity), ground: SH_GROUND, pavement: 3.4,
        plants: [
          { kind: 'sh_plane', every: 11, d: [7.4, 7.5], onPavement: true, face: 'road', scale: [0.95, 1.12], jitter: 0.8, clear: 0.2 },
          { kind: 'sh_plane2', every: 17, phase: 5, d: [27, 34], face: 'road', scale: [0.9, 1.2] },
          { kind: 'sh_hedge', per100: 14, d: [10.4, 11], scale: [0.6, 1] },
          { kind: 'sh_camphorfar', per100: 8, d: [45, 120], scale: [0.8, 1.4] },
        ],
      },
      {
        at: 1400, id: 'lilong', name: 'Ngõ Thạch Khố Môn', terrain: sides(shCity), ground: SH_GROUND, pavement: 3,
        plants: [
          { kind: 'sh_plane2', every: 29, d: [7.2, 7.3], onPavement: true, face: 'road', scale: [0.75, 0.9], clear: 0.2 },
          { kind: 'sh_camphor', per100: 4, d: [22, 48], scale: [0.8, 1.2] },
          { kind: 'sh_camphorfar', per100: 8, d: [50, 130], scale: [0.8, 1.4] },
        ],
      },
      {
        at: 2580, id: 'suzhou', name: 'Cầu Ngoại Bạch Độ', bridge: { rail: 'iron', pier: 40 }, pavement: 2,
        terrain: (s, d, ry, level) => (Math.abs(s - SH_CREEK) < 56 + 4 * Math.sin(d / 30) ? level - 3.5 : ry - 1.2),
        ground: SH_GROUND,
        plants: [{ kind: 'sh_camphor', per100: 10, d: [14, 60], scale: [0.8, 1.2] }],
      },
      {
        at: 2850, id: 'bund', name: 'Bến Thượng Hải', terrain: sides(shRiver, shCity), ground: SH_GROUND, pavement: 3.4,
        plants: [
          { kind: 'sh_camphor', every: 24, d: [10.2, 10.4], side: 'right', onPavement: true, scale: [0.55, 0.65], clear: 0.2 },
          { kind: 'sh_mum', per100: 26, d: [10.4, 11.3], side: 'left', scale: [0.8, 1.1], y: 'road' },
          { kind: 'sh_camphorfar', per100: 10, d: [55, 140], side: 'right', scale: [0.8, 1.4] },
        ],
      },
      {
        at: 3850, id: 'bund2', name: 'Đê ngắm Lục Gia Chủy', terrain: sides(shRiver, shCity), ground: SH_GROUND, pavement: 3.4,
        plants: [
          { kind: 'sh_plane2', every: 27, d: [10.3, 10.5], side: 'right', onPavement: true, face: 'road', scale: [0.6, 0.72], clear: 0.2 },
          { kind: 'sh_hedge', per100: 40, d: [10.4, 11.3], side: 'left', scale: [0.6, 0.8], y: 'road' },
          { kind: 'sh_mum', per100: 10, d: [10.6, 11.4], side: 'left', scale: [0.8, 1.1], y: 'road' },
          { kind: 'sh_camphorfar', per100: 10, d: [55, 140], side: 'right', scale: [0.8, 1.4] },
        ],
      },
      {
        at: 4750, id: 'shiliupu', name: 'Bến Thập Lục Phố', terrain: sides(shRiver, shCity), ground: SH_PARK, pavement: 3.4,
        plants: [
          { kind: 'sh_camphor', every: 15, d: [13, 15], side: 'right', scale: [0.8, 1.1] },
          { kind: 'sh_camphor', per100: 14, d: [20, 70], side: 'right', scale: [0.8, 1.3] },
          { kind: 'sh_hedge', per100: 40, d: [10.4, 12], side: 'right', scale: [0.8, 1.2] },
          { kind: 'sh_mum', per100: 30, d: [12, 18], side: 'right' },
          { kind: 'sh_camphorfar', per100: 12, d: [60, 150], side: 'right', scale: [0.8, 1.5] },
        ],
      },
    ],
    events: [
      { at: 100, span: 90, kind: 'planetunnel', name: 'Đường hầm ngô đồng' },
      { at: 270, span: 8, kind: 'bikerepair', name: 'Tiệm sửa xe đạp', clear: [6, 11] },
      { at: 440, span: 12, kind: 'cafe', name: 'Cà phê hiên phố', clear: [6, 11] },
      { at: 620, span: 40, kind: 'wukang', name: 'Tòa nhà Vũ Khang', clear: [[9, 32]], lead: 700 },
      { at: 830, span: 8, kind: 'florist', name: 'Tiệm hoa', clear: [6, 11] },
      { at: 990, span: 20, kind: 'artdeco', name: 'Chung cư Art Deco', clear: [-28, -10] },
      { at: 1200, span: 20, kind: 'squaredance', name: 'Khiêu vũ quảng trường', clear: [-18, -7] },
      { at: 1420, kind: 'lanegate', name: 'Cổng ngõ Trường Lạc', clear: [[7, 12], [-12, -7]] },
      { at: 1620, span: 8, kind: 'xiaolongbao', name: 'Quán tiểu long bao', clear: [6, 11] },
      { at: 1830, span: 48, kind: 'laundrylane', name: 'Ngõ phơi đồ' },
      { at: 2040, span: 8, kind: 'chess', name: 'Sới cờ tướng', clear: [6, 11] },
      { at: 2240, span: 8, kind: 'fruitstand', name: 'Hàng trái cây', clear: [6, 11] },
      { at: 2470, kind: 'broadway', name: 'Broadway Mansions', clear: [14, 58], lead: 900, trail: 250 },
      { at: 2685, span: 54, kind: 'waibaidu', name: 'Cầu Ngoại Bạch Độ', lead: 900 },
      { at: 2760, span: 30, kind: 'creekboats', name: 'Sà lan sông Tô Châu' },
      { at: 2930, span: 100, kind: 'bundpark', name: 'Công viên Hoàng Phố', clear: [-22, -10] },
      { at: 3150, span: 20, kind: 'customs', name: 'Nhà Hải Quan', clear: [8, 30], lead: 900 },
      { at: 3260, span: 120, kind: 'cruises', name: 'Du thuyền trên sông Hoàng Phố' },
      { at: 3440, span: 20, kind: 'domebank', name: 'Tòa mái vòm bến sông', clear: [8, 26] },
      { at: 3600, span: 80, kind: 'pudong', name: 'Lục Gia Chủy bên kia sông', lead: 1500, trail: 1000 },
      { at: 3760, span: 20, kind: 'greencap', name: 'Tòa chóp đồng xanh', clear: [8, 26] },
      { at: 3920, span: 80, kind: 'promenade', name: 'Dạo đê ngắm Phố Đông' },
      { at: 4120, span: 140, kind: 'barges', name: 'Sà lan xuôi dòng' },
      { at: 4330, span: 60, kind: 'banks', name: 'Dãy ngân hàng cổ', clear: [8, 26] },
      { at: 4540, span: 100, kind: 'cruises', name: 'Đèn thuyền đêm' },
      { at: 4780, span: 24, kind: 'ferrypier', name: 'Bến phà', clear: [-60, -10] },
      { at: 5000, span: 30, kind: 'pierstalls', name: 'Chợ đêm Thập Lục Phố', clear: [6, 12] },
      { at: 5200, span: 8, kind: 'busker', name: 'Tiếng vĩ cầm trên đê' },
      { at: 5380, kind: 'birds', name: 'Hải âu', params: { d: -30, count: 18, height: 12, size: 1.1 } },
      { at: 5460, span: 60, kind: 'southbank', name: 'Phố Đông phía nam', lead: 900 },
    ],
  },
  init: shanghaiInit,
};
