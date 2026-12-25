
/* ################################ BALI: mùa khô, ngày lễ Galungan ################################ */
const BL_ROAD = 7;
// the lane climbs into the highlands for the rice terraces and comes down again
const blRoadY = (s) => BL_ROAD + 15 * smooth(1150, 1460, s) * (1 - smooth(2700, 3010, s));
const BL_STEP = 1.7, BL_TREAD = 8.5, BL_ROWS = 6;
const blVillage = flat({ drop: 0.15, rough: 0.12 });
// the ground stays just under the paddies, which are placed on top of it step by step
const blSlope = (up) => (s, a, ry) => ry - 0.9 + (up ? 1 : -1) * BL_STEP * Math.min(BL_ROWS + 1, Math.max(0, a - 9) / BL_TREAD);
const blPaddyL = blSlope(false), blPaddyR = blSlope(true);
// where the edge of step k runs: it winds with the hill
const blEdge = (s, k, side) => 9.2 + k * BL_TREAD + 2.6 * Math.sin(s / 41 + k * 0.7 + side) + 1.4 * Math.sin(s / 17 + k * 1.9);
const blJungle = hills({ amp: 9, from: 14, reach: 60, scale: 60, rise: 4 });
const blLake = lake({ from: 13, shore: 6, width: 330, depth: 3.5, far: 55, farScale: 100 });
const blShore = hills({ amp: 8, from: 24, reach: 100, scale: 120, rise: 5 });
const blAt = (list) => (s, a, ry, level, side) => {
  let i = 0;
  while (i < list.length - 1 && s > list[i + 1][0] - 60) i++;
  const [at, fn] = list[i];
  if (i === 0) return fn(s, a, ry, level, side);
  const t = smooth(at - 60, at + 60, s);
  return lerp(list[i - 1][1](s, a, ry, level, side), fn(s, a, ry, level, side), t);
};
const blTerrain = sides(blAt([[0, blVillage], [1400, blPaddyL], [2800, blJungle], [3600, blLake], [4700, blVillage]]), blAt([[0, blVillage], [1400, blPaddyR], [2800, blJungle], [3600, blShore], [4700, blVillage]]));
const BL_GROUND = { pave: ['soil', [1.05, 0.82, 0.62]], verge: ['meadow', [0.66, 0.98, 0.42]], land: ['meadow', [0.62, 0.95, 0.4]], shore: ['soil', [0.62, 0.55, 0.42]] };
const BL_PADDY = { ...BL_GROUND, land: ['meadow', [0.5, 0.86, 0.32]] };
// each paddy has its own stage: young green, ripening, or freshly flooded
const blStage = (s, k, side) => { const h = hash(Math.floor(s / 32) * 5.3 + k * 7.7 + side * 2.1); return h < 0.45 ? 0 : h < 0.7 ? 1 : 2; };
// 8 m of one terrace: the water or young rice, the earth bund along its lower edge and the grassy riser
function blTerrace(b, stage, up) {
  const L = 4.25, D = BL_TREAD, front = up ? 0 : D, back = up ? D : 0;
  // local +z looks back at the road: z = 0 is the near edge of the tread, z = -D the far one
  const top = [V(-L, 0, 0.4), V(L, 0, 0.4), V(L, 0, -D - 1.6), V(-L, 0, -D - 1.6)];
  b.quad(...top, stage === 2 ? { l: 'paint', c: '#7c96a0', rough: 0.06, metal: 0.85 } : stage === 1 ? 'thatch#c8b040' : 'leaf#6aa424');
  const z = up ? 0.4 : -D;
  b.box(-L, -0.1, z - 0.25, L, 0.24, z + 0.25, 'leaf#5c8a2a');
  b.box(-L, -BL_STEP - 0.5, z - 0.16, L, -0.08, z + 0.16, 'soil#8a6a44');
  b.quad(V(-L, -BL_STEP - 0.2, z + 0.2), V(L, -BL_STEP - 0.2, z + 0.2), V(L, -0.1, z + 0.18), V(-L, -0.1, z + 0.18), stage === 1 ? 'soil#9a7648' : 'leaf#4a7a24');
  // grass hanging off the bund and weeds on the riser
  for (let i = 0; i < 22; i++) {
    const x = -L + ((i + ((i * 7) % 5) * 0.2) * (2 * L)) / 22, drop = 0.25 + ((i * 13) % 7) * 0.13, tone = i % 3 ? 'leaf#7aa830' : 'leaf#9ab43c';
    b.tri(V(x - 0.16, 0.2, z + 0.24), V(x + 0.06, -drop, z + 0.3), V(x + 0.2, 0.22, z + 0.24), tone);
    if (i % 2) b.tri(V(x, 0.2, z), V(x + 0.14, 0.52, z + 0.08), V(x + 0.26, 0.2, z), tone);
  }
}
const BL_POLENG = ['fabric#f4f2ea', 'fabric#141416'];
const BL_STONE = { l: 'stone', c: '#8c8a80', glow: 0.06 };

// black and white checked poleng cloth wrapped round a cylinder
function blPoleng(b, x, y, z, r, h) {
  const n = 16, rows = Math.max(2, Math.round(h / 0.16));
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c = ((i + 1) / n) * TAU, y0 = y + (j * h) / rows, y1 = y0 + h / rows;
    b.quad(V(x + Math.sin(a) * r, y0, z + Math.cos(a) * r), V(x + Math.sin(c) * r, y0, z + Math.cos(c) * r), V(x + Math.sin(c) * r, y1, z + Math.cos(c) * r), V(x + Math.sin(a) * r, y1, z + Math.cos(a) * r), BL_POLENG[(i + j) % 2]);
  }
}
// tedung, the fringed ceremonial umbrella
function blUmbrella(b, x, z, { h = 3.0, r = 0.85, cloth = '#f4c41e', y = 0 } = {}) {
  b.cyl(x, y, z, 0.035, 0.03, h, 'wood#6a4a30', { seg: 6 });
  b.lathe(x, y + h - 0.35, z, [[r, 0], [r * 0.82, 0.18], [r * 0.45, 0.32], [0.04, 0.42]], `fabric${cloth}`, { seg: 16, flat: true });
  b.lathe(x, y + h - 0.56, z, [[r * 1.02, 0], [r * 1.0, 0.21]], { l: 'fabric', c: '#f4f0e0' }, { seg: 16 });
  b.cyl(x, y + h + 0.05, z, 0.04, 0.005, 0.3, 'metal#e8b838', { seg: 6 });
}
// canang sari: a small palm-leaf tray of flower petals and a stick of incense
function blCanang(b, rnd, x, y, z) {
  b.box(x - 0.11, y, z - 0.11, x + 0.11, y + 0.035, z + 0.11, 'leaf#7a9a34');
  for (const [dx, dz, c] of [[-0.05, -0.05, '#f4f0e4'], [0.05, -0.05, '#e8307a'], [-0.05, 0.05, '#f4c41e'], [0.05, 0.05, '#e8641a'], [0, 0, '#5a9a3a']]) ball(b, x + dx, y + 0.055, z + dz, 0.038, `fabric${c}`, { seg: 5, steps: 2, sy: 0.6 });
  b.beam(V(x, y + 0.04, z), V(x + (rnd() - 0.5) * 0.06, y + 0.24, z + 0.03), 0.007, 'wood#8a3a2a');
}
// penjor: the tall bending bamboo pole of Galungan, hung with young coconut leaf
function blPenjor(b, rnd) {
  const pts = [V(0, -0.3, 0), V(0, 4.0, 0.05), V(0, 7.0, 0.35), V(0, 8.7, 1.15), V(0, 9.1, 2.2), V(0, 8.5, 3.1), V(0, 7.5, 3.5)];
  tube(b, pts, 0.085, 0.02, 'thatch#d8c878', 7);
  for (let i = 1; i < pts.length; i++) {
    for (let k = 0; k < 5; k++) {
      const p = pts[i - 1].clone().lerp(pts[i], k / 5);
      if (p.y < 2.6) continue;
      const len = 0.42 + rnd() * 0.4, tone = rnd() < 0.6 ? 'leaf#e8dc8a' : rnd() < 0.5 ? 'leaf#c8d460' : 'fabric#f4f0dc';
      for (const s of [-1, 1]) card(b, p.clone(), p.clone().add(V(s * 0.04, -len, 0.05)), p.clone().add(V(s * 0.19, -len * 0.55, 0)), tone, V(s, 0.3, 0.3).normalize());
      if (k === 0) { ball(b, p.x, p.y - 0.14, p.z, 0.08, 'leaf#d8cc6a', { seg: 6, steps: 3 }); b.quad(V(-0.16, p.y - 0.55, p.z), V(0.16, p.y - 0.55, p.z), V(0.12, p.y - 0.2, p.z), V(-0.12, p.y - 0.2, p.z), rnd() < 0.5 ? 'fabric#f4f0dc' : 'fabric#f4c41e', { double: true }); }
    }
  }
  // the pendant hanging from the tip
  const tip = pts[pts.length - 1];
  b.beam(tip, V(0, tip.y - 1.0, tip.z), 0.015, 'thatch#d8c878');
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; card(b, V(0, tip.y - 1.0, tip.z), V(Math.cos(a) * 0.32, tip.y - 1.18, tip.z + Math.sin(a) * 0.32), V(Math.cos(a + 0.4) * 0.16, tip.y - 1.55, tip.z + Math.sin(a + 0.4) * 0.16), i % 2 ? 'leaf#e8dc8a' : 'fabric#f4c41e', V(Math.cos(a), 0.4, Math.sin(a)).normalize()); }
  // the little bamboo altar at its foot
  b.box(-0.3, 1.2, -0.24, 0.3, 1.28, 0.24, 'thatch#c8b060');
  for (const x of [-0.26, 0.26]) b.beam(V(x, 0, 0), V(x, 1.75, 0), 0.035, 'thatch#c8b060');
  b.quad(V(-0.28, 1.28, 0.25), V(0.28, 1.28, 0.25), V(0.28, 1.68, 0.25), V(-0.28, 1.68, 0.25), 'fabric#f4c41e', { double: true });
  blCanang(b, rnd, 0, 1.28, 0);
}
// one half of the split gate: stepped red brick with carved grey stone, the cut face flat
function blGateHalf(b, side, far = false) {
  const S = side, brick = 'brick#c8684a';
  const step = (w, y0, y1, d, mat) => b.box(S > 0 ? 0 : -w, y0, -d / 2, S > 0 ? w : 0, y1, d / 2, mat);
  for (const [w, y0, y1, d] of [[2.6, -0.4, 0.7, 1.7], [2.1, 0.7, 2.6, 1.3], [1.75, 2.9, 3.9, 1.15], [1.35, 4.2, 5.0, 1.0], [0.95, 5.3, 5.95, 0.85], [0.55, 6.2, 6.7, 0.7]]) step(w, y0, y1, d, brick);
  for (const [w, y0, y1, d] of [[2.75, 0.55, 0.85, 1.85], [2.35, 2.6, 2.9, 1.6], [2.0, 3.9, 4.2, 1.42], [1.6, 5.0, 5.3, 1.24], [1.2, 5.95, 6.2, 1.05], [0.75, 6.7, 6.95, 0.85]]) {
    step(w, y0, y1, d, BL_STONE);
    if (far) continue;
    // the upturned stone leaf at every corner
    for (const z of [-1, 1]) tube(b, [V(S * w, y1 - 0.05, (z * d) / 2), V(S * (w + 0.16), y1 + 0.14, (z * d) / 2), V(S * (w + 0.08), y1 + 0.44, (z * d) / 2)], 0.11, 0.02, BL_STONE, 5);
    for (let x = 0.25; x < w - 0.1; x += 0.52) for (const z of [-1, 1]) b.pyramid(S * x, (y0 + y1) / 2 - 0.1, (z * d) / 2, 0.22, 0.2, 0.2, BL_STONE);
  }
  tube(b, [V(S * 0.25, 6.95, 0), V(S * 0.3, 7.5, 0), V(S * 0.16, 8.0, 0)], 0.2, 0.03, BL_STONE, 7);
}
function blGate(b, far = false) {
  for (const s of [-1, 1]) b.at(s * 1.35, 0, 0, 0, () => blGateHalf(b, s, far));
  for (let i = 0; i < 3; i++) b.box(-1.35, -0.4, 0.3 + i * 0.4, 1.35, 0.5 - i * 0.18, 0.7 + i * 0.4, 'stone#9a968a');
  for (const s of [-1, 1]) blUmbrella(b, s * 3.6, 1.2, { cloth: s > 0 ? '#f4f0e0' : '#f4c41e', h: 3.2 });
}
// 6 m of family compound wall: red brick panels between grey stone posts
function blWall(b) {
  b.box(-3.02, -0.5, -0.28, 3.02, 0.45, 0.28, BL_STONE);
  b.box(-3.02, 0.45, -0.18, 3.02, 1.75, 0.18, 'brick#c8684a');
  b.box(-3.02, 1.75, -0.28, 3.02, 1.95, 0.28, BL_STONE);
  for (const x of [-2.8, 0]) {
    b.box(x - 0.24, 0.45, -0.3, x + 0.24, 2.25, 0.3, BL_STONE);
    b.pyramid(x, 2.25, 0, 0.62, 0.72, 0.42, BL_STONE);
    ball(b, x, 2.72, 0, 0.1, BL_STONE, { seg: 7, steps: 4 });
  }
  for (const x of [-1.4, 1.5]) for (const z of [-0.2, 0.2]) ball(b, x, 1.1, z, 0.22, BL_STONE, { seg: 8, steps: 4, sy: 1 });
}
// a thatched open pavilion (bale) on its raised base
function blBale(b, rnd, { w = 4.4, d = 3.4, people = 0 } = {}) {
  b.box(-w / 2 - 0.3, -2, -d / 2 - 0.3, w / 2 + 0.3, 0.7, d / 2 + 0.3, 'brick#b86a50');
  b.box(-w / 2 - 0.4, 0.7, -d / 2 - 0.4, w / 2 + 0.4, 0.85, d / 2 + 0.4, BL_STONE);
  for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) b.cyl(x, 0.85, z, 0.11, 0.1, 2.1, 'wood#8a5a34', { seg: 8 });
  b.box(-w / 2, 2.85, -d / 2, w / 2, 3.0, d / 2, 'wood#6a4428', { bottom: true });
  b.hip(0, 2.95, 0, w, d, 2.0, 'thatch#5a4a38', { over: 0.75, lift: 0, sag: 0.1 });
  b.cyl(0, 4.95, 0, 0.12, 0.02, 0.6, BL_STONE, { seg: 6 });
  for (let i = 0; i < people; i++) person(b, rnd, -w / 2 + 0.8 + i * 1.1, 0.4, (rnd() - 0.5) * 1.4, { pose: 'sit', top: pick(rnd, ['#f4f0e4', '#f4f0e4', '#c8a0d0']), skirt: pick(rnd, ['#7a3a2a', '#2a4a6a', '#c8901a']), long: true, hat: 'band' }, rnd() * 6);
}
// meru: the tower of black palm-fibre roofs, always an odd number of them
function blMeru(b, tiers) {
  b.box(-3.0, -3, -3.0, 3.0, 0.9, 3.0, BL_STONE);
  b.box(-2.4, 0.9, -2.4, 2.4, 2.0, 2.4, 'brick#b4654a');
  b.box(-2.6, 2.0, -2.6, 2.6, 2.3, 2.6, BL_STONE);
  b.box(-1.25, 2.3, -1.25, 1.25, 4.2, 1.25, 'wood#8a4a2a');
  b.quad(V(-0.5, 2.4, 1.27), V(0.5, 2.4, 1.27), V(0.5, 3.8, 1.27), V(-0.5, 3.8, 1.27), { l: 'door', c: '#c8982a', glow: 0.3 });
  for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) b.cyl(x, 2.3, z, 0.11, 0.1, 1.9, 'wood#6a3a20', { seg: 8 });
  let y = 4.2;
  for (let i = 0; i < tiers; i++) {
    const w = 4.6 * Math.pow(0.9, i);
    b.box(-w * 0.22, y, -w * 0.22, w * 0.22, y + 0.5, w * 0.22, 'wood#8a4a2a');
    b.box(-w / 2 + 0.2, y + 0.4, -w / 2 + 0.2, w / 2 - 0.2, y + 0.52, w / 2 - 0.2, 'wood#c8982a', { bottom: true });
    b.hip(0, y + 0.5, 0, w * 0.82, w * 0.82, w * 0.2, 'thatch#2c2622', { over: w * 0.13, lift: 0.06, sag: 0.08 });
    y += 0.5 + w * 0.17;
  }
  b.lathe(0, y, 0, [[0.28, 0], [0.34, 0.2], [0.14, 0.45], [0.2, 0.7], [0.03, 1.3]], 'metal#d8b040', { seg: 10 });
}
function blIslet(b, rnd) {
  b.lathe(0, -3.5, 0, [[11, 0], [10.4, 3.4], [10, 4.0], [0.01, 4.05]], 'stone#8a8676', { seg: 22 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; if (Math.abs(a - Math.PI / 2) > 0.3) b.at(Math.sin(a) * 9.4, 0.5, Math.cos(a) * 9.4, a, () => { b.box(-1.8, 0, -0.16, 1.8, 0.8, 0.16, 'brick#b4654a'); b.box(-1.85, 0.8, -0.22, 1.85, 0.95, 0.22, BL_STONE); b.pyramid(1.8, 0.95, 0, 0.45, 0.45, 0.45, BL_STONE); }); }
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, k = 10.2 + rnd(); leaves(b, rnd, Math.sin(a) * k, 0.4, Math.cos(a) * k, 0.7, 0.45, 0.7, 24, 0.2, ['leaf#5a9a30', 'leaf#3c7624', 'leaf#285418']); }
  for (const [x, z] of [[-4, 4], [4.5, 3]]) blUmbrella(b, x, z, { y: 0.5, cloth: x > 0 ? '#f4c41e' : '#f4f0e0' });
}
// a mossy stone guardian wearing its checked cloth
function blStatue(b, rnd) {
  const stone = { l: 'stone', c: '#77806a' };
  b.box(-0.6, -0.4, -0.6, 0.6, 0.7, 0.6, stone).box(-0.68, 0.7, -0.68, 0.68, 0.86, 0.68, stone);
  limb(b, V(0, 1.0, -0.05), V(0, 1.75, 0), 0.34, 0.27, stone, 10);
  blPoleng(b, 0, 0.86, 0, 0.4, 0.55);
  ball(b, 0, 2.08, 0.03, 0.3, stone, { seg: 10, steps: 7 });
  b.lathe(0, 2.28, 0, [[0.26, 0], [0.3, 0.1], [0.14, 0.28], [0.02, 0.45]], stone, { seg: 10 });
  for (const s of [-1, 1]) { ball(b, s * 0.11, 2.14, 0.3, 0.07, stone, { seg: 7, steps: 4 }); tube(b, [V(s * 0.32, 1.65, 0), V(s * 0.4, 1.3, 0.18), V(s * 0.1, 1.45, 0.34)], 0.1, 0.08, stone, 6); }
  b.box(-0.14, 1.94, 0.26, 0.14, 2.01, 0.36, stone);
  ball(b, 0.27, 2.2, 0.06, 0.07, 'fabric#e8307a', { seg: 6, steps: 3 });
  blCanang(b, rnd, 0, 0.86, 0.55);
}
// women walking with the tall offering towers of fruit and cakes on their heads
function blBearer(b, rnd, x, z, ry) {
  person(b, rnd, x, 0, z, {
    pose: 'walk', arms: 'head', top: pick(rnd, ['#f4f0e4', '#f8f4ea', '#f0d8e8']), skirt: pick(rnd, ['#8a3a2a', '#c8901a', '#6a2a5a', '#2a5a6a']), long: true, sash: '#f4c41e', bun: true,
    extra: (bb, { head }) => {
      bb.lathe(head.x, head.y + 0.12, head.z, [[0.05, 0], [0.24, 0.08], [0.25, 0.1]], 'metal#c8a860', { seg: 10 });
      let y = head.y + 0.24;
      for (let tier = 0; tier < 4; tier++) {
        const r = 0.2 - tier * 0.028;
        for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + tier; ball(bb, head.x + Math.cos(a) * r * 0.75, y, head.z + Math.sin(a) * r * 0.75, 0.066, pick(rnd, ['paint#e8a020', 'paint#d8341a', 'paint#8ab02a', 'fabric#f4f0e4', 'paint#e8cc3a']), { seg: 5, steps: 3 }); }
        y += 0.11;
      }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; card(bb, V(head.x, y - 0.03, head.z), V(head.x + Math.cos(a) * 0.14, y + 0.12, head.z + Math.sin(a) * 0.14), V(head.x + Math.cos(a + 0.5) * 0.05, y + 0.26, head.z + Math.sin(a + 0.5) * 0.05), 'leaf#e8dc8a', V(Math.cos(a), 0.6, Math.sin(a)).normalize()); }
    },
  }, ry);
}
// a gamelan ensemble: bronze keyed instruments, the great gong, seated players
function blGamelan(b, rnd) {
  const carve = { l: 'wood', c: '#a8341c' }, gilt = { l: 'metal', c: '#e8b838', glow: 0.25 };
  for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
    const x = -3 + i * 2, z = row * 1.6 - 0.8;
    b.box(x - 0.7, 0, z - 0.24, x + 0.7, 0.42, z + 0.24, carve);
    b.box(x - 0.74, 0.34, z - 0.26, x + 0.74, 0.42, z + 0.26, gilt);
    for (let k = 0; k < 9; k++) b.box(x - 0.6 + k * 0.135, 0.46, z - 0.17, x - 0.5 + k * 0.135, 0.5, z + 0.17, 'metal#c89a3a');
    for (const s of [-1, 1]) tube(b, [V(x + s * 0.74, 0.4, z), V(x + s * 0.86, 0.62, z), V(x + s * 0.72, 0.82, z)], 0.07, 0.02, gilt, 6);
    person(b, rnd, x, -0.36, z - 0.66, { pose: 'sit', arms: 'hold', top: '#f4f0e4', skirt: '#7a2a2a', hat: 'band', hatColor: '#f4f2ea' }, 0);
  }
  for (const s of [-1, 1]) b.beam(V(s * 1.0 + 0, 0, -2.6), V(s * 1.0, 1.9, -2.6), 0.14, carve);
  b.beam(V(-1.1, 1.9, -2.6), V(1.1, 1.9, -2.6), 0.14, gilt);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, c = ((i + 1) / 18) * TAU; b.tri(V(0, 1.1, -2.54), V(Math.cos(a) * 0.62, 1.1 + Math.sin(a) * 0.62, -2.6), V(Math.cos(c) * 0.62, 1.1 + Math.sin(c) * 0.62, -2.6), 'metal#b8862a'); }
  ball(b, 0, 1.1, -2.52, 0.12, 'metal#d8a838', { seg: 10, steps: 5 });
}

function baliInit(assets, kit) {
  const board = boardMaker(kit);
  const P = partsFor(kit, 'bl');
  const shops = [board(['WARUNG', 'Nasi Campur'], { w: 2.4, h: 0.75, bg: '#7a3a14', fg: '#ffe9c0' }), board(['KOPI BALI', 'Teh · Jus'], { w: 2.4, h: 0.75, bg: '#2a3a1c', fg: '#f4e8c8' })];
  const names = {
    jati: board(['SUBAK JATILUWIH', 'Warisan Dunia UNESCO'], { w: 3.6, h: 1.0, bg: '#2a4a2a', fg: '#f4ecd0', lit: 0.2 }),
    bratan: board(['PURA ULUN DANU', 'BERATAN'], { w: 3.4, h: 1.0, bg: '#4a2a1c', fg: '#f4ecd0', lit: 0.25 }),
    monkey: board(['HATI-HATI MONYET', 'Beware of monkeys'], { w: 2.6, h: 0.85, bg: '#e8d8a8', fg: '#3a1c0c', lit: 0.15 }),
    galungan: board(['Rahajeng Rahina', 'Galungan lan Kuningan'], { w: 5.4, h: 1.1, bg: '#f4ecd0', fg: '#7a1c14', lit: 0.3 }),
  };

  for (let v = 0; v < 2; v++) P.lod(`coco${v}`, (b, far) => coconut(b, kit.rng(701 + v), { h: 10 - v * 2, lean: 1.2 + v * 1.6, far }));
  P.lod('banana', (b, far) => banana(b, kit.rng(704), { h: far ? 2 : 2.3 }));
  P.lod('frangipani', (b, far) => (far ? shrub(b, kit.rng(705), { r: 1.8, tones: ['leaf#6f9a3a', 'leaf#4f7a2c', 'leaf#3c6024'], n: 16, leaf: 0.9 }) : frangipani(b, kit.rng(705))));
  P.lod('jungle', (b, far) => broadTree(b, kit.rng(706), { h: 11, r: 4.2, tones: ['leaf#4e8a2c', 'leaf#2e6420', 'leaf#1a3c16'], far, fork: 0.4, clumps: 7 }));
  P.add('junglefar', (b) => broadTree(b, kit.rng(707), { h: 8.5, r: 6, tones: ['leaf#428028', 'leaf#285a1c', 'leaf#173414'], far: true, fork: 0.12, squash: 0.85 }), { castShadow: false });
  P.lod('fern', (b, far) => shrub(b, kit.rng(708), { r: 1.0, tones: ['leaf#5a9a30', 'leaf#3c7624', 'leaf#285418'], n: far ? 14 : 70, leaf: far ? 0.6 : 0.28 }));
  P.lod('banyan', (b, far) => {
    const r = kit.rng(709);
    for (let i = 0; i < (far ? 3 : 9); i++) { const a = i * 0.7, k = i ? 1.2 : 0; tube(b, [V(Math.cos(a) * k * 1.7, -0.4, Math.sin(a) * k * 1.7), V(Math.cos(a) * k, 3, Math.sin(a) * k), V(Math.cos(a) * k * 0.6, 6, Math.sin(a) * k * 0.6)], i ? 0.4 : 1.0, i ? 0.2 : 0.7, 'bark#8a7a68', far ? 4 : 8); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, e = V(Math.cos(a) * 5.5, 8 + r() * 3, Math.sin(a) * 5.5); if (!far) tube(b, [V(0, 5.4, 0), V(Math.cos(a) * 2.6, 7.6, Math.sin(a) * 2.6), e], 0.4, 0.14, 'bark#857562', 6); leaves(b, r, e.x, e.y + 0.8, e.z, 4, 2.4, 4, far ? 16 : 170, far ? 1.5 : 0.6, ['leaf#528a2c', 'leaf#366a20', 'leaf#1f4416']); if (!far) for (let k = 0; k < 8; k++) { const p = e.clone().add(V((r() - 0.5) * 5, 0, (r() - 0.5) * 5)); b.beam(p, V(p.x, p.y - 2 - r() * 4, p.z), 0.04, 'bark#9a8a74'); } }
    if (!far) blPoleng(b, 0, 0.5, 0, 1.4, 1.2);
  });
  P.small('rice', (b) => tuft(b, kit.rng(710), { h: 0.48, n: 22, r: 0.6, tones: ['leaf#8ac82a', 'leaf#6aaa20', 'leaf#a8d438'] }));
  P.small('ricegold', (b) => tuft(b, kit.rng(711), { h: 0.55, n: 22, r: 0.6, tones: ['leaf#d8b838', 'leaf#c8a02a', 'leaf#e8cc4a'], heads: 'leaf#f4dc7a' }));
  P.small('grass', (b) => tuft(b, kit.rng(712), { h: 0.4, n: 16, r: 0.6, tones: ['leaf#8ab83a', 'leaf#5e8a2c'] }));
  P.small('flowers', (b) => shrub(b, kit.rng(713), { r: 0.55, tones: ['leaf#5a9a30', 'leaf#3c7624', 'leaf#285418'], bloom: 'fabric#e8305a', n: 55, leaf: 0.14 }));
  P.small('marigold', (b) => shrub(b, kit.rng(714), { r: 0.45, tones: ['leaf#5a9a30', 'leaf#3c7624', 'leaf#285418'], bloom: 'fabric#f8a814', n: 50, leaf: 0.12 }));
  P.add('penjor', (b) => blPenjor(b, kit.rng(720)));
  P.lod('gate', (b, far) => blGate(b, far));
  P.add('wall', (b) => blWall(b));
  P.add('bale', (b) => blBale(b, kit.rng(721)));
  P.add('balepeople', (b) => blBale(b, kit.rng(722), { people: 3 }));
  P.add('shrine', (b) => blMeru(b, 1));
  for (const n of [3, 7, 11]) P.add(`meru${n}`, (b) => blMeru(b, n));
  P.add('statue', (b) => blStatue(b, kit.rng(723)));
  P.add('islet', (b) => blIslet(b, kit.rng(724)));
  P.add('monkey', (b) => macaque(b, kit.rng(725)));
  P.add('duck', (b) => duck(b));
  P.add('umbrella', (b) => blUmbrella(b, 0, 0, {}));
  P.add('umbrellaw', (b) => blUmbrella(b, 0, 0, { cloth: '#f4f0e0' }));
  P.add('canang', (b) => { const r = kit.rng(726); blCanang(b, r, 0, 0, 0); blCanang(b, r, 0.35, 0, 0.1); });
  P.add('flooded', (b) => b.quad(V(-5, 0, 3.4), V(5, 0, 3.4), V(5, 0, -3.4), V(-5, 0, -3.4), { l: 'glass', c: '#8ab4c8', rough: 0.02, metal: 0.55 }), { castShadow: false });
  for (let st = 0; st < 3; st++) for (const up of [false, true]) P.add(`terrace${st}${up ? 'u' : 'd'}`, (b) => blTerrace(b, st, up), { castShadow: false });
  P.add('pole', (b) => {
    b.box(-0.13, -0.3, -0.13, 0.13, 7.4, 0.13, 'concrete#c8c4bc');
    b.box(-0.55, 7.0, -0.05, 0.55, 7.12, 0.05, 'metal#6a6e74');
    b.beam(V(0, 5.6, 0), V(0, 5.9, 1.1), 0.05, 'metal#8a8e94').box(-0.1, 5.8, 0.98, 0.1, 5.96, 1.35, { l: 'glass', c: '#ffe8b8', glow: 2.4 });
  });
  P.add('house', (b) => {
    // a family house behind its wall: brick and stone base, carved doors, red tiled roof
    b.box(-4.6, -1.5, -3.2, 4.6, 0.8, 3.4, BL_STONE);
    b.facade({ x0: -4, x1: 4, y0: 0.8, z: 2.2, floors: 1, fh: 2.8, bays: 3, wall: 'brick#c4765a', win: 'lattice#c8982a', ww: 0.56, wh: 0.6, door: 1, doorFill: 'door#c8982a', frame: 'stone#9a968a', cornice: false });
    sidesAndBack(b, 8, 4.4, 2.8, 'brick#c4765a', { y0: 0.8, deep: 0 });
    for (const x of [-3.9, -1.3, 1.3, 3.9]) b.cyl(x, 0.8, 3.0, 0.1, 0.09, 2.75, 'wood#8a5a34', { seg: 8 });
    b.hip(0, 3.6, 0.3, 8.6, 6, 2.3, 'tile#b4523a', { over: 0.55, lift: 0.08, sag: 0.08 });
    b.beam(V(-1.3, 5.92, 0.3), V(1.3, 5.92, 0.3), 0.24, BL_STONE);
  });
  P.add('warung0', (b) => { const r = kit.rng(727); blBale(b, r, { w: 4, d: 2.6 }); b.box(-1.8, 0.85, 0.6, 1.8, 1.55, 1.2, 'wood#a47448'); for (let i = 0; i < 9; i++) b.cyl(-1.5 + i * 0.36, 1.55, 0.9, 0.11, 0.11, 0.3, { l: 'glass', c: pick(r, ['#e8a020', '#f4e8b0', '#c8441a']) }, { seg: 8 }); person(b, r, 0.4, 0.85, -0.2, { arms: 'hold', top: '#c8582c', bun: true }); b.sign(shops[0], 0, 2.62, 1.55, { width: 2.6, back: true }); });
  P.add('warung1', (b) => { const r = kit.rng(728); blBale(b, r, { w: 4, d: 2.6, people: 2 }); b.sign(shops[1], 0, 2.62, 1.55, { width: 2.6, back: true }); });
  P.add('scooter', (b) => scooterBike(b, kit.rng(730), { body: '#2a2a30', rider: { top: '#f4f0e4', legs: '#7a3a2a', helmet: '#8a2a20' } }));
  P.add('pickup', (b) => {
    // a village pickup taking a gamelan and its players to the temple
    const body = 'paint#1c3a7a';
    b.box(-0.8, 0.45, -2.3, 0.8, 1.05, 2.1, body, { bottom: true });
    b.box(-0.78, 1.05, -1.6, 0.78, 1.95, -0.45, body);
    b.quad(V(-0.72, 1.2, -1.62), V(0.72, 1.2, -1.62), V(0.72, 1.85, -1.62), V(-0.72, 1.85, -1.62), 'glass#4a6070', { double: true });
    for (const s of [-1, 1]) { b.quad(V(s * 0.79, 1.25, -1.55), V(s * 0.79, 1.25, -0.55), V(s * 0.79, 1.82, -0.55), V(s * 0.79, 1.82, -1.55), 'glass#4a6070', { double: true }); b.box(s * 0.76 - 0.05, 1.05, -0.4, s * 0.76 + 0.05, 1.4, 2.1, body); for (const z of [-1.55, 1.45]) wheelAt(b, s * 0.8, z, 0.34, { w: 0.22 }); }
    const r = kit.rng(731);
    for (const [x, z] of [[-0.45, 0.2], [0.45, 0.7], [-0.45, 1.25], [0.45, 1.75]]) person(b, r, x, 0.65, z, { pose: 'sit', top: '#f4f0e4', hat: 'band', k: 0.9 }, -Math.sign(x) * Math.PI / 2);
    for (const x of [-0.55, 0.55]) b.box(x - 0.12, 0.72, -2.34, x + 0.12, 0.9, -2.3, { l: 'glass', c: '#fff4d8', glow: 2 }).box(x - 0.1, 0.75, 2.1, x + 0.1, 0.95, 2.14, { l: 'paint', c: '#d8201a', glow: 1.6 });
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, y = f.roadY(s), pave = f.half + sg.pavement;
      if (s % 38 === 9 && id !== 'bratan') {
        const d = f.half + 1.2;
        f.put('bl_pole', s, d, { y: f.groundY(s, d) - 0.05, rot: f.heading(s) - Math.PI / 2 });
        if (s + 38 < f.s0 + f.length) for (const h of [7.05, 6.6]) f.cable([s, d, y + h], [s + 38, d, y + h], { sag: 0.45, radius: 0.013, color: '#22242a' });
      }
      if (id === 'ubud' || id === 'odalan') {
        // penjor before every house, arching over the lane
        if (s % 15 === 6) for (const side of [-1, 1]) {
          const at = s + (side > 0 ? 7 : 0), d = side * (f.half + 1.6);
          if (f.free(at, d, 1)) f.put('bl_penjor', at, d, { face: 'road', y: f.roadY(at) - 0.08, scale: 0.92 + hash(at + side) * 0.16 });
        }
        if (s % 6 === 3) for (const side of [-1, 1]) {
          const d = side * (pave + 0.9);
          if (!f.free(s, d, 0.2)) continue;
          if (hash(Math.floor(s / 24) * 3.3 + side) < 0.16) continue;
          if (s % 30 === 15) { f.put('bl_gate', s, d, { face: 'road', y: y - 0.08 }); f.reserve(s - 3.4, s + 3.4, d - 1, d + 1); }
          else f.put('bl_wall', s, d, { face: 'road', y: y - 0.08 });
          if (s % 3 === 0 && hash(s + side * 2) < 0.4) f.put('bl_canang', s, side * (f.half + 2.3), { y: y - 0.03, rot: s });
        }
        if (s % 18 === 12) for (const side of [-1, 1]) {
          const d = side * (pave + 8 + hash(s + side) * 3);
          if (f.free(s, d, 5)) { const k = hash(s * 1.9 + side); f.put(k < 0.55 ? 'bl_house' : k < 0.8 ? 'bl_bale' : 'bl_shrine', s, d, { face: 'road', y: y - 0.1, scale: k < 0.8 ? 1 : 0.85 }); f.reserve(s - 5, s + 5, d - 4, d + 4); }
        }
      }
      if (id === 'jati') {
        // the terraces, winding with the hillside: climbing on the right, falling away on the left
        if (s % 8 === 4 && s > 1420 && s < 2760) for (const side of [-1, 1]) for (let k = 0; k < BL_ROWS; k++) {
          const e = blEdge(s, k, side), d = side * e, up = side > 0;
          if (!f.free(s, d + side * BL_TREAD * 0.5, 2)) continue;
          const ty = f.roadY(s) - 0.55 + (up ? k + 1 : -k) * BL_STEP;
          const turn = Math.atan((blEdge(s + 4, k, side) - blEdge(s - 4, k, side)) / 8) * side;
          f.put(`bl_terrace${blStage(s, k, side)}${up ? 'u' : 'd'}`, s, d, { y: ty, rot: f.heading(s) - side * Math.PI / 2 - turn });
        }
        // rice standing in the planted paddies
        if (s % 2 === 0 && s > 1420 && s < 2760) for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
          const at = s + hash(s + k) * 1.6, st = blStage(Math.floor((at - 4) / 8) * 8 + 4, k, side);
          if (st === 2) continue;
          for (let m = 0; m < 2; m++) {
            const d = side * (blEdge(at, k, side) + 1 + hash(s * 3 + k * 17 + side + m * 5) * (BL_TREAD - 2.4));
            if (!f.free(at, d, 0.4)) continue;
            f.put(st === 0 ? 'bl_rice' : 'bl_ricegold', at + m, d, { y: f.roadY(at) - 0.62 + (side > 0 ? k + 1 : -k) * BL_STEP, rot: s + k + m, scale: 0.75 + hash(s * 5 + k + m) * 0.4 });
          }
        }
        if (s % 40 === 20 && s > 1440 && s < 2740) {
          const side = hash(s) < 0.5 ? -1 : 1, k = 1 + ((hash(s * 3) * 3) | 0), d = side * (blEdge(s, k, side) + BL_TREAD * 0.5);
          f.put('bl_bale', s, d, { y: f.roadY(s) - 1.0 + (side > 0 ? k + 1 : -k) * BL_STEP, rot: hash(s * 5) * 6, scale: 0.6 });
        }
      }
    }
  };

  const villagers = (b, r, n, x0, x1, z, o = {}) => { for (let i = 0; i < n; i++) person(b, r, x0 + ((x1 - x0) * (i + r() * 0.6)) / n, o.y || 0, z + (r() - 0.5) * (o.dz ?? 1), { pose: o.pose || (r() < 0.55 ? 'walk' : 'stand'), top: pick(r, ['#f4f0e4', '#f8f4ea', '#f4f0e4', '#e8d0e0']), skirt: pick(r, ['#8a3a2a', '#c8901a', '#6a2a5a', '#2a5a6a', '#1c2a3a']), long: true, sash: '#f4c41e', hat: r() < 0.5 ? 'band' : undefined, ...o }, o.ry ?? (r() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (r() - 0.5) * 0.6); };
  const events = {
    penjorarch(f) {
      for (let i = 0; i < 12; i++) for (const side of [-1, 1]) { const s = f.at + i * 5; f.put('bl_penjor', s, side * (f.half + 1.5), { face: 'road', y: f.roadY(s) - 0.08, scale: 1.14 }); }
      f.reserve(f.at - 2, f.at + 58, -(f.half + 2.4), f.half + 2.4);
    },
    offerings(f) {
      // a line of women walking to the temple with offering towers
      f.build((b) => { const r = kit.rng(f.at | 0); for (let i = 0; i < 7; i++) blBearer(b, r, -7 + i * 2.2, (r() - 0.5) * 0.3, Math.PI / 2); }, f.at, -(f.half + 1.9), { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    familygate(f) {
      f.put('bl_gate', f.at, f.half + 4.4, { face: 'road', y: f.roadY(f.at) - 0.08, scale: 1.25 });
      for (const ds of [-10.5, -6, 6, 10.5]) f.put('bl_wall', f.at + ds, f.half + 4.4, { face: 'road', y: f.roadY(f.at) - 0.08 });
      for (const ds of [-3.2, 3.2]) f.put('bl_statue', f.at + ds, f.half + 2.9, { face: 'road', y: f.roadY(f.at) - 0.1, scale: 0.8 });
      f.put('bl_frangipani', f.at - 8, f.half + 8, { y: f.roadY(f.at) - 0.1 });
      f.build((b) => villagers(b, kit.rng(740), 3, -1.6, 1.6, 0, { pose: 'stand' }), f.at, f.half + 3.2, { face: 'road', y: f.roadY(f.at) - 0.06 });
      f.reserve(f.at - 14, f.at + 14, f.half + 2, f.half + 12);
    },
    warung(f) {
      f.put(`bl_warung${(f.at / 100) % 2 < 1 ? 0 : 1}`, f.at, -(f.half + 4.4), { face: 'road', y: f.roadY(f.at) - 0.5 });
      f.put('bl_scooter', f.at - 4, -(f.half + 1.6), { y: f.roadY(f.at - 4) - 0.05, rot: f.heading(f.at) + 0.2 });
      f.reserve(f.at - 6, f.at + 6, -(f.half + 8), -(f.half + 1));
    },
    banyantree(f) {
      f.put('bl_banyan', f.at, f.half + 11, { y: f.roadY(f.at) - 0.2 });
      f.put('bl_shrine', f.at + 7, f.half + 5.5, { face: 'road', y: f.roadY(f.at) - 0.1, scale: 0.7 });
      for (const ds of [-6, -3]) f.put('bl_umbrella', f.at + ds, f.half + 4, { y: f.roadY(f.at) - 0.1 });
      f.reserve(f.at - 14, f.at + 14, f.half + 2, f.half + 22);
    },
    jatiview(f) {
      f.build((b) => { for (const x of [-1.6, 1.6]) b.beam(V(x, 0, 0), V(x, 2.4, 0), 0.14, 'wood#6a4a30'); b.sign(names.jati, 0, 2.0, 0.09, { width: 3.4 }); }, f.at, -(f.half + 2.2), { face: 'driver', y: f.roadY(f.at) - 0.1 });
      f.put('bl_bale', f.at + 18, -(f.half + 6), { face: 'road', y: f.roadY(f.at + 18) - 0.8 });
      f.build((b) => { const r = kit.rng(741); for (let i = 0; i < 3; i++) person(b, r, -2 + i * 1.6, 0, 0, { arms: i === 1 ? 'hold' : 'down', top: pick(r, ['#e8582c', '#f4f0e4', '#2a8a9a']), hat: 'brim' }, Math.PI); rail(b, -4, 4, -0.8, { mat: 'thatch#c8b060', gap: 1.3 }); }, f.at + 10, -(f.half + 3), { face: 'road', y: f.roadY(f.at + 10) - 0.06 });
      f.reserve(f.at - 4, f.at + 24, -(f.half + 10), -(f.half + 1));
    },
    farmers(f) {
      for (let k = 0; k < 3; k++) {
        const s = f.at + k * 14, side = k % 2 ? 1 : -1, d = side * (blEdge(s, 0, side) + 4.5);
        f.build((b) => { const r = kit.rng(742 + k); for (let i = 0; i < 4; i++) { person(b, r, -3 + i * 2, -0.12, (r() - 0.5) * 1.5, { pose: i % 3 ? 'bend' : 'stand', arms: 'out', top: pick(r, ['#8a3a2a', '#3a5a6a', '#c8901a']), hat: 'cone', hatColor: '#c8b47a', sleeves: true, bare: true }, r() * TAU); } b.box(3.6, 0, -0.3, 4.2, 0.35, 0.3, 'thatch#b89c5c'); }, s, d, { face: 'road', y: f.roadY(s) - 0.55 + (side > 0 ? 1 : 0) * BL_STEP });
        f.reserve(s - 5, s + 5, d - 2, d + 2);
      }
    },
    ducks(f) {
      // the duck keeper drives his flock along the paddy with a flag on a pole
      const d = -(blEdge(f.at + 10, 0, -1) + 3.5), dy = f.roadY(f.at) - 0.55;
      f.build((b) => { const r = kit.rng(745); person(b, r, 0, 0, 0, { pose: 'walk', arms: 'out', top: '#3a5a6a', hat: 'cone', hatColor: '#c8b47a' }, Math.PI / 2); b.beam(V(0.3, 0, 0.3), V(0.55, 2.8, 0.35), 0.045, 'thatch#c8b060'); b.quad(V(0.55, 2.3, 0.35), V(1.15, 2.4, 0.4), V(1.15, 2.8, 0.4), V(0.55, 2.8, 0.35), 'fabric#f4f0e4', { double: true }); }, f.at - 3, d, { face: 'road', y: dy });
      for (let i = 0; i < 34; i++) { const s = f.at + i * 0.55 + (i % 3) * 0.2, at = d + ((i * 7) % 5) * 0.38 - 0.8; f.put('bl_duck', s, at, { y: dy, rot: f.heading(s) + (hash(i) - 0.5) * 0.6 }); }
      f.reserve(f.at - 6, f.at + 24, d - 3, d + 3);
    },
    subakshrine(f) {
      for (const [ds, side] of [[0, 1], [3, 1]]) { const d = side * (blEdge(f.at, 0, side) + 2); f.put('bl_shrine', f.at + ds * 1.6, d, { face: 'road', y: f.roadY(f.at) + BL_STEP - 0.9, scale: 0.55 }); }
      f.put('bl_umbrella', f.at - 3, 9.6, { y: f.roadY(f.at) - 0.1 });
      f.put('bl_statue', f.at + 8, f.half + 3, { face: 'road', y: f.roadY(f.at) - 0.1, scale: 0.75 });
    },
    kites(f) {
      // the great kites of the windy dry season, flown from the fields
      const made = [0, 1, 2, 3, 4].map((i) => {
        const [geo, mat] = kit.make((b) => {
          const c = ['#c8241a', '#141416', '#f4f0e4', '#f4c41e'];
          // bebean: the fish-shaped kite
          b.tri(V(0, 2.2, 0), V(-2.6, 0, 0), V(0, -0.4, 0), `fabric${c[i % 4]}`);
          b.tri(V(0, 2.2, 0), V(0, -0.4, 0), V(2.6, 0, 0), `fabric${c[(i + 1) % 4]}`);
          b.tri(V(0, -0.4, 0), V(-1.6, -2.3, 0), V(0, -1.4, 0), `fabric${c[(i + 2) % 4]}`);
          b.tri(V(0, -0.4, 0), V(0, -1.4, 0), V(1.6, -2.3, 0), `fabric${c[i % 4]}`);
          for (const [p, q] of [[V(-2.6, 0, 0), V(0, 2.2, 0)], [V(0, 2.2, 0), V(2.6, 0, 0)], [V(0, 2.2, 0), V(0, -1.4, 0)]]) b.beam(p, q, 0.07, 'thatch#c8b060');
          for (let k = 0; k < 12; k++) { const y = -2.0 - k * 0.55; b.tri(V(Math.sin(k) * 0.25, y, 0), V(Math.sin(k + 0.6) * 0.25 - 0.1, y - 0.55, 0), V(Math.sin(k + 0.6) * 0.25 + 0.1, y - 0.55, 0), `fabric${c[(k + i) % 4]}`); }
        });
        f.own(geo);
        const g = new THREE.Group(), back = new THREE.Mesh(geo, mat);
        back.rotation.y = Math.PI;
        g.add(new THREE.Mesh(geo, mat), back);
        f.add(g, f.at + i * 34, (i % 2 ? 1 : -1) * (28 + i * 9), { y: f.roadY(f.at) + 24 + (i % 3) * 7 });
        g.scale.setScalar(1.2 + (i % 3) * 0.3);
        return { g, home: g.position.clone(), i };
      });
      return { update: ({ t }) => { for (const { g, home, i } of made) { g.position.set(home.x + Math.sin(t * 0.6 + i * 2) * 2.4, home.y + Math.sin(t * 0.9 + i) * 1.4, home.z); g.rotation.set(-0.2, Math.sin(t * 0.4 + i) * 0.3, Math.sin(t * 0.7 + i * 3) * 0.14); } } };
    },
    monkeys(f) {
      for (const side of [-1, 1]) for (let i = 0; i < 6; i++) { const s = f.at + i * 4.4 + hash(i + side) * 2, d = side * (f.half + 1.5 + hash(i * 3 + side) * 1.6); f.put('bl_monkey', s, d, { y: f.groundY(s, d) - 0.02, rot: hash(i * 7 + side) * 6 }); }
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 1.8, 0), 0.1, 'wood#6a4a30'); b.sign(names.monkey, 0, 2.0, 0.08, { width: 2.4 }); }, f.at - 10, -(f.half + 1.8), { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    guardians(f) {
      for (let i = 0; i < 6; i++) for (const side of [-1, 1]) { const s = f.at + i * 7; f.put('bl_statue', s, side * (f.half + 2.6), { face: 'road', y: f.roadY(s) - 0.15, scale: 1.1 }); }
      f.reserve(f.at - 2, f.at + 38, -(f.half + 4), f.half + 4);
    },
    splitgate(f) {
      // a great candi bentar standing across the road itself
      f.build((b) => {
        for (const s of [-1, 1]) b.at(s * 6.2, 0, 0, 0, () => blGateHalf(b, s));
        for (const s of [-1, 1]) { b.at(s * 10.2, 0, 0, 0, () => blWall(b)); blUmbrella(b, s * 5.2, 1.6, { h: 3.6, cloth: s > 0 ? '#f4c41e' : '#f4f0e0' }); }
      }, f.at, 0, { y: f.roadY(f.at) - 0.1, rot: f.heading(f.at) });
      f.reserve(f.at - 4, f.at + 4, -16, 16);
    },
    lakemeru(f) {
      for (const [ds, d, tiers, k] of [[0, -44, 11, 1], [30, -58, 3, 0.75], [-24, -31, 7, 0.55]]) {
        const s = f.at + ds;
        f.put('bl_islet', s, d, { y: f.level + 0.1, rot: f.heading(s) + Math.PI / 2, scale: k });
        f.put(`bl_meru${tiers}`, s, d, { y: f.level + 0.55 * k, face: 'road', scale: k * 1.15 });
      }
      f.build((b) => { for (const x of [-1.5, 1.5]) b.beam(V(x, 0, 0), V(x, 2.4, 0), 0.14, 'wood#6a4a30'); b.sign(names.bratan, 0, 2.0, 0.09, { width: 3.2 }); }, f.at - 60, -(f.half + 2.2), { face: 'driver', y: f.roadY(f.at - 60) - 0.1 });
    },
    jukung(f) {
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'bl_canoe', s: f.at + i * 40, d: -(70 + i * 45), y: f.level - 0.08, rot: Math.PI / 2 + i, step: cruise(50, 0.7, i / 3) })));
    },
    lakegarden(f) {
      for (let i = 0; i < 26; i++) { const s = f.at + i * 3, d = -(f.half + 3 + (i % 3) * 1.3); f.put(i % 2 ? 'bl_marigold' : 'bl_flowers', s, d, { y: f.groundY(s, d) - 0.1, rot: i }); }
      f.put('bl_frangipani', f.at + 12, -(f.half + 8), { y: f.roadY(f.at) - 0.4 });
      f.put('bl_frangipani', f.at + 58, -(f.half + 8), { y: f.roadY(f.at) - 0.4, rot: 2 });
      f.build((b) => villagers(b, kit.rng(746), 8, -18, 18, 0, { dz: 2 }), f.at + 34, -(f.half + 7), { face: 'road', y: f.groundY(f.at + 34, -(f.half + 7)) });
    },
    lakeshrines(f) {
      for (let i = 0; i < 4; i++) { const s = f.at + i * 9; f.put(i % 2 ? 'bl_meru3' : 'bl_shrine', s, f.half + 9, { face: 'road', y: f.roadY(s) - 0.4, scale: 0.75 }); f.put('bl_wall', s + 4, f.half + 5.4, { face: 'road', y: f.roadY(s) - 0.1 }); }
      f.reserve(f.at - 6, f.at + 40, f.half + 3, f.half + 14);
    },
    gamelan(f) {
      f.put('bl_bale', f.at, f.half + 11, { face: 'road', y: f.roadY(f.at) - 0.3, scale: [2.2, 1.2, 1.4] });
      f.build((b) => blGamelan(b, kit.rng(747)), f.at, f.half + 6.4, { face: 'road', y: f.roadY(f.at) - 0.06 });
      f.build((b) => { villagers(b, kit.rng(748), 7, -6, 6, 0, { pose: 'sit', ry: Math.PI }); }, f.at, f.half + 2.9, { face: 'road', y: f.roadY(f.at) - 0.4 });
      f.reserve(f.at - 8, f.at + 8, f.half + 2, f.half + 16);
    },
    procession(f) {
      f.build((b) => {
        const r = kit.rng(749);
        for (let i = 0; i < 18; i++) {
          const x = -16 + i * 1.8;
          if (i % 4 === 0) { person(b, r, x, 0, 0, { pose: 'walk', arms: 'hold', top: '#f4f0e4', skirt: '#1c1c20', long: true, hat: 'band' }, Math.PI / 2); blUmbrella(b, x + 0.25, 0.1, { h: 3.4, cloth: i % 8 ? '#f4c41e' : '#f4f0e0' }); }
          else blBearer(b, r, x, (r() - 0.5) * 0.3, Math.PI / 2);
        }
        for (const x of [-17.5, 17]) { b.beam(V(x, 0, 0), V(x, 5.2, 0), 0.06, 'thatch#c8b060'); for (let k = 0; k < 6; k++) b.tri(V(x, 5.2 - k * 0.5, 0), V(x + 0.7 - k * 0.08, 4.9 - k * 0.5, 0), V(x, 4.7 - k * 0.5, 0), ['fabric#c8241a', 'fabric#f4f0e4', 'fabric#141416'][k % 3]); }
      }, f.at, -(f.half + 1.8), { face: 'road', y: f.roadY(f.at) - 0.05 });
      f.reserve(f.at - 20, f.at + 20, -(f.half + 3), -(f.half));
    },
    temple(f) {
      // the village temple on its festival day: split gate, courtyard, meru, umbrellas
      const d = -(f.half + 9), y = f.roadY(f.at) - 0.1;
      f.put('bl_gate', f.at, d, { face: 'road', y, scale: 1.6 });
      for (const ds of [-21, -15, -9, 9, 15, 21]) f.put('bl_wall', f.at + ds, d, { face: 'road', y, scale: [1, 1.2, 1] });
      for (const [ds, dd, t] of [[-10, -12, 7], [0, -17, 11], [11, -12, 5]]) f.put(t === 5 ? 'bl_meru3' : `bl_meru${t}`, f.at + ds, d + dd, { face: 'road', y });
      for (const ds of [-6, -4, 4, 6]) f.put(ds % 6 ? 'bl_umbrellaw' : 'bl_umbrella', f.at + ds, d + 2.4, { y, scale: 1.1 });
      for (const ds of [-3.4, 3.4]) f.put('bl_statue', f.at + ds, d + 2.2, { face: 'road', y });
      f.build((b) => villagers(b, kit.rng(750), 12, -13, 13, 0, { dz: 2 }), f.at, -(f.half + 4.4), { face: 'road', y: f.roadY(f.at) - 0.06 });
      f.build((b) => { for (const x of [-5.2, 5.2]) b.beam(V(x, 0, 0), V(x, 7.6, 0), 0.11, 'thatch#c8b060'); b.sign(names.galungan, 0, 6.9, 0.04, { width: 5.4, back: false }); b.at(0, 0, 0, Math.PI, () => b.sign(names.galungan, 0, 6.9, 0.04, { width: 5.4, back: false })); b.beam(V(-5.2, 7.4, 0), V(5.2, 7.4, 0), 0.06, 'thatch#c8b060'); }, f.at - 40, 0, { y: f.roadY(f.at - 40) - 0.1, rot: f.heading(f.at - 40) });
      f.reserve(f.at - 30, f.at + 30, d - 24, d + 6);
    },
  };
  P.add('canoe', (b) => { const r = kit.rng(751); smallBoat(b, { len: 6, beam: 1.0, wood: '#5a3a24', rim: '#c8a46a', depth: 0.4 }); person(b, r, -1.4, -0.1, 0, { pose: 'sit', arms: 'hold', hat: 'cone', hatColor: '#c8b47a' }, Math.PI / 2); b.beam(V(-1.1, 0.9, 0.2), V(-0.4, 0.05, 0.9), 0.04, 'wood#8a6a48'); });

  return {
    parts: P.parts, populate, events,
    backdrop(b) {
      // Gunung Agung: the great cone with its broken summit
      const th = -74 * b.DEG, cx = Math.cos(th) * 2300, cz = Math.sin(th) * 2300;
      b.range({ r0: 1400, r1: 3300, na: 240, nr: 54, height: (x, z) => { const d = Math.hypot(x - cx, z - cz) / 900; if (d >= 1) return 0; const h = 640 * Math.pow(1 - d, 1.55), lip = 640 * Math.pow(1 - 0.075, 1.55); return (d < 0.075 ? lip - (0.075 - d) * 500 : h) * (1 + 0.07 * b.fbm(x / 140, z / 140) * d * 3); } },
        { rock: '#5c5a62', rock2: '#726a68', veg: '#2e4a32', vegLine: 300, vegAmt: 0.95, haze: 0.56, bump: 0.8, mist: 0.75 }, -28);
      b.range({ r0: 950, r1: 2000, na: 260, nr: 36, height: (x, z, th2, t) => b.crest(t, x, z) * (20 + 130 * Math.max(0, b.fbm(x / 420, z / 420) + 0.22)) },
        { rock: '#4a5e48', veg: '#22481c', vegLine: 300, vegAmt: 1, haze: 0.44, bump: 0.55, mist: 0.7 }, -24);
    },
  };
}

const BALI = {
  id: 'id-bali',
  country: 'Indonesia', name: 'Bali', flag: '🇮🇩', continent: 'asia', leftHand: true,
  blurb: 'Ngày lễ Galungan: cột penjor, cổng chẻ đôi, ruộng bậc thang Jatiluwih và đền trên hồ Beratan',
  kind: ['island', 'temple', 'countryside'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 3.0, shoulder: 0.4, surface: 'asphalt', bend: 0.8, height: blRoadY, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: 0, color: '#2c5a50', mix: 0.62, waves: 0.18 },
  times: { day: 4, sunset: 4, dawn: 4, night: 1 },
  weather: { clear: 6, overcast: 2, rain: 1, storm: 0.2, snow: 0, fog: 0.9 },
  air: { tint: '#c4d8d8', mix: 0.14, near: 300, far: 2200 },
  life: [],
  traffic: {
    density: 0.5,
    mix: { sedan: 1, suv: 2, van: 2, pickup: 1.5, truck: 0.5, scooter: 10, bicycle: 0.5 },
    local: [
      { id: 'sarong', part: 'bl_scooter', kmh: 30, share: 1, reason: 'Người mặc sarong đi xe máy đến đền' },
      { id: 'templepickup', part: 'bl_pickup', kmh: 32, share: 0.3, reason: 'Xe bán tải chở ban nhạc đến lễ đền' },
    ],
  },
  people: {
    density: 0.5,
    dress: ['áo kebaya trắng và sarong', 'khăn udeng trên đầu đàn ông', 'nón lá của nông dân'],
    activities: ['đội lễ vật đến đền', 'đặt canang sari', 'làm ruộng', 'chăn vịt', 'thả diều', 'chơi gamelan'],
  },
  signs: { style: 'vienna', name: 'Ubud', alt: 'Bali · Indonesia' },
  authentic: {
    penjorarch: 'Penjor dựng trước mỗi nhà dịp Galungan, uốn cong trên đường làng',
    offerings: 'Phụ nữ đội gebogan (tháp lễ vật) đến đền',
    familygate: 'Cổng candi bentar của nhà truyền thống Bali',
    warung: 'Quán warung ven đường làng',
    banyantree: 'Cây đa thiêng quấn vải poleng với bàn thờ',
    jatiview: 'Ruộng bậc thang Jatiluwih theo hệ thống tưới subak (di sản UNESCO)',
    farmers: 'Nông dân làm cỏ, cấy lúa',
    ducks: 'Người chăn vịt lùa đàn với cây sào treo cờ',
    subakshrine: 'Bàn thờ nữ thần lúa Dewi Sri giữa ruộng',
    kites: 'Mùa gió khô người Bali thả diều lớn hình cá (bebean)',
    monkeys: 'Khỉ đuôi dài sống quanh rừng đền',
    guardians: 'Tượng hộ vệ rêu phong quấn vải poleng',
    splitgate: 'Cổng chẻ đôi candi bentar dẫn vào vùng đền',
    lakemeru: 'Đền Ulun Danu Beratan, tháp meru mái sợi cọ trên hồ',
    jukung: 'Thuyền nhỏ đánh cá trên hồ Beratan',
    lakegarden: 'Vườn hoa quanh khu đền bên hồ',
    lakeshrines: 'Bàn thờ và tháp meru ven hồ',
    gamelan: 'Dàn nhạc gamelan đồng trong lễ đền',
    procession: 'Đoàn rước lễ với lọng tedung và lễ vật',
    temple: 'Đền làng ngày Galungan, băng chúc mừng lễ',
    birds: 'Cò trắng bay về ruộng lúc chiều',
  },
  route: {
    length: 6000, limit: 40,
    zones: [{ from: 0, limit: 30 }, { from: 1400, limit: 45 }, { from: 2800, limit: 30 }, { from: 3600, limit: 45 }, { from: 4700, limit: 30 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'ubud', name: 'Làng Ubud ngày Galungan', terrain: blTerrain, ground: BL_GROUND, pavement: 1.8,
        plants: [
          { kind: 'bl_coco0', per100: 6, d: [12, 45], scale: [0.85, 1.15] },
          { kind: 'bl_coco1', per100: 4, d: [12, 40], scale: [0.85, 1.15] },
          { kind: 'bl_frangipani', per100: 4, d: [8.4, 14], scale: [0.8, 1.1] },
          { kind: 'bl_banana', per100: 8, d: [10, 30], scale: [0.8, 1.2] },
          { kind: 'bl_flowers', per100: 10, d: [6, 6.6], scale: [0.7, 1] },
          { kind: 'bl_junglefar', per100: 40, d: [34, 140], scale: [0.8, 1.4] },
        ],
      },
      {
        at: 1400, id: 'jati', name: 'Ruộng bậc thang Jatiluwih', terrain: blTerrain, ground: BL_PADDY, pavement: 0.8,
        plants: [
          { kind: 'bl_coco0', per100: 3, d: [62, 110], scale: [0.8, 1.15] },
          { kind: 'bl_coco1', per100: 3, d: [6.6, 8], scale: [0.6, 0.85] },
          { kind: 'bl_coco1', per100: 4, d: [58, 90], scale: [0.8, 1.2] },
          { kind: 'bl_marigold', per100: 10, d: [5, 6.2], scale: [0.7, 1] },
          { kind: 'bl_grass', per100: 100, d: [4.2, 8.2], scale: [0.7, 1.2] },
          { kind: 'bl_junglefar', per100: 40, d: [66, 150], scale: [0.9, 1.5] },
        ],
      },
      {
        at: 2800, id: 'forest', name: 'Rừng đền khỉ', terrain: blTerrain, ground: BL_GROUND, pavement: 1.0,
        plants: [
          { kind: 'bl_jungle', per100: 17, d: [7, 30], scale: [0.7, 1.2] },
          { kind: 'bl_junglefar', per100: 70, d: [26, 110], scale: [0.8, 1.5] },
          { kind: 'bl_fern', per100: 45, d: [4.6, 14], scale: [0.6, 1.3] },
          { kind: 'bl_banana', per100: 6, d: [6, 16], scale: [0.8, 1.2] },
          { kind: 'bl_grass', per100: 70, d: [4.2, 8], scale: [0.8, 1.4] },
        ],
      },
      {
        at: 3600, id: 'bratan', name: 'Đền Ulun Danu Beratan', terrain: blTerrain, ground: BL_GROUND, pavement: 1.2,
        plants: [
          { kind: 'bl_coco0', per100: 2, d: [9, 12], side: 'left', scale: [0.8, 1.1] },
          { kind: 'bl_flowers', per100: 16, d: [5, 11], scale: [0.7, 1.1] },
          { kind: 'bl_grass', per100: 90, d: [4.4, 13], scale: [0.7, 1.2] },
          { kind: 'bl_jungle', per100: 9, d: [14, 46], side: 'right', scale: [0.7, 1.1] },
          { kind: 'bl_junglefar', per100: 55, d: [36, 150], side: 'right', scale: [0.8, 1.5] },
        ],
      },
      {
        at: 4700, id: 'odalan', name: 'Đền làng mở hội', terrain: blTerrain, ground: BL_GROUND, pavement: 1.8,
        plants: [
          { kind: 'bl_coco0', per100: 6, d: [14, 45], scale: [0.85, 1.15] },
          { kind: 'bl_coco1', per100: 4, d: [14, 40], scale: [0.85, 1.15] },
          { kind: 'bl_frangipani', per100: 6, d: [8.4, 13], scale: [0.8, 1.15] },
          { kind: 'bl_marigold', per100: 8, d: [6, 6.6] },
          { kind: 'bl_junglefar', per100: 40, d: [34, 140], scale: [0.8, 1.4] },
        ],
      },
    ],
    events: [
      { at: 90, span: 58, kind: 'penjorarch', name: 'Hàng cột penjor' },
      { at: 280, span: 16, kind: 'offerings', name: 'Đội lễ vật đến đền' },
      { at: 470, span: 24, kind: 'familygate', name: 'Cổng nhà Bali', clear: [6, 15] },
      { at: 690, span: 10, kind: 'warung', name: 'Quán warung' },
      { at: 900, span: 28, kind: 'banyantree', name: 'Cây đa thiêng' },
      { at: 1100, span: 58, kind: 'penjorarch', name: 'Đường làng treo penjor' },
      { at: 1300, span: 16, kind: 'offerings', name: 'Lễ vật Galungan' },
      { at: 1500, span: 30, kind: 'jatiview', name: 'Ruộng bậc thang Jatiluwih' },
      { at: 1700, span: 36, kind: 'farmers', name: 'Nông dân trên ruộng' },
      { at: 1930, span: 22, kind: 'ducks', name: 'Đàn vịt ra đồng' },
      { at: 2140, span: 14, kind: 'subakshrine', name: 'Bàn thờ thần lúa' },
      { at: 2300, span: 140, kind: 'kites', name: 'Diều mùa gió', lead: 600, trail: 200 },
      { at: 2600, span: 36, kind: 'farmers', name: 'Mùa cấy' },
      { at: 2870, kind: 'splitgate', name: 'Cổng trời candi bentar', lead: 500 },
      { at: 3060, span: 30, kind: 'monkeys', name: 'Đàn khỉ bên đường' },
      { at: 3260, span: 40, kind: 'guardians', name: 'Tượng hộ vệ rêu phong' },
      { at: 3450, span: 28, kind: 'banyantree', name: 'Đa cổ trong rừng' },
      { at: 3700, span: 90, kind: 'lakegarden', name: 'Vườn hoa bên hồ' },
      { at: 3960, span: 30, kind: 'lakemeru', name: 'Ulun Danu Beratan', lead: 900, trail: 300 },
      { at: 4160, span: 100, kind: 'jukung', name: 'Thuyền trên hồ' },
      { at: 4360, span: 36, kind: 'lakeshrines', name: 'Đền ven hồ' },
      { at: 4560, kind: 'birds', name: 'Cò bay về', params: { d: -50, count: 24, height: 20, size: 0.9, color: '#f4f0e8' } },
      { at: 4800, span: 58, kind: 'penjorarch', name: 'Vào làng hội' },
      { at: 5000, span: 16, kind: 'gamelan', name: 'Dàn gamelan' },
      { at: 5220, span: 34, kind: 'procession', name: 'Đoàn rước lễ' },
      { at: 5460, span: 40, kind: 'temple', name: 'Đền làng ngày Galungan', lead: 700 },
      { at: 5680, span: 10, kind: 'warung', name: 'Quán cà phê Bali' },
      { at: 5850, span: 24, kind: 'familygate', name: 'Cổng cuối làng', clear: [6, 15] },
    ],
  },
  init: baliInit,
};
