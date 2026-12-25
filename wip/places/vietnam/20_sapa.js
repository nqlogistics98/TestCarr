
/* =====================================================================================
   SA PA: the stone church town, cold pine and bamboo forest, the golden terraces of Mường
   Hoa in September, H'Mông and Giáy villages, a sea of cloud in the valley, Fansipan ahead.
   ===================================================================================== */
const SP_Y = (s) => 62 + 3.6 * Math.sin(s / 330) + 1.4 * Math.sin(s / 118 + 2) - 8 * smooth(1400, 2200, s) * (1 - smooth(4700, 5400, s)) + 14 * smooth(4750, 5300, s);
const SP_HALF = 3.05;
// terrace contour i: distance from the road of its outer edge; widths vary slowly along the road
const spStart = (s, side) => 7.6 + 2.6 * noise(s / 46 + side * 9, 1.3) + 1.6 * Math.sin(s / 21 + side * 2 + 2 * noise(s / 60, side));
const spWidth = (s, i, side) => 5.2 + 5.6 * noise(s / 37 + side * 17 + i * 0.21, i * 0.83 + side * 3) + 1.4 * Math.sin(s / 27 + i * 0.9 + side);
function spStep(s, a, side, max) {
  let d = spStart(s, side), i = 0;
  while (i < max && a > d + spWidth(s, i, side)) { d += spWidth(s, i, side); i++; }
  return i;
}
const SP_DOWN = 13, SP_UP = 9, SP_FALL = 1.75, SP_RISE = 1.7;
// ground kept under the built terraces: the valley falls away to the right and climbs again far off
const spRight = (s, a, ry) => {
  if (a < 6) return ry - 0.3;
  if (a < 150) {
    const i = spStep(s, a, 1, SP_DOWN);
    return ry - 3 - SP_FALL * i - (i >= SP_DOWN ? smooth(118, 140, a) * 5 : 0);
  }
  const far = ry - 30 + Math.max(0, a - 170) / 10.5 * 2.5;
  return a < 310 ? far - 1.6 : ry + 4 + (a - 310) * 0.42 + 38 * ridged(s / 170, a / 140) * smooth(310, 420, a);
};
const spLeft = (s, a, ry) => {
  if (a < 6) return ry - 0.3;
  const i = spStep(s, a, -1, SP_UP);
  if (i < SP_UP) return ry - 1.6 + SP_RISE * i;
  return ry - 1.6 + SP_RISE * SP_UP + Math.max(0, a - 92) * 0.5 + 30 * ridged(s / 140 + 4, a / 120) * smooth(92, 170, a);
};
// deep forest: a mossy cut on the left, a steep wooded drop on the right
const spForestL = (s, a, ry) => ry - 0.3 + smooth(6, 20, a) * (9 + 4 * fbm(s / 26, a / 9)) + Math.max(0, a - 24) * 0.55 + 16 * ridged(s / 90, a / 70) * smooth(30, 80, a);
const spForestR = (s, a, ry) => ry - 0.3 - smooth(8, 70, a) * (26 + 8 * fbm(s / 60, a / 40)) + smooth(150, 340, a) * (70 + 40 * ridged(s / 150, a / 130));
const spTownL = (s, a, ry) => ry - 0.3 + smooth(30, 120, a) * (18 + 20 * ridged(s / 130, a / 100));
const spTownR = (s, a, ry) => ry - 0.3 - smooth(34, 110, a) * 22 + smooth(170, 360, a) * 55;
// the stream valley with the rattan-and-cable bridge
const SP_STREAM = (s) => 31 + 5 * Math.sin(s / 70);
const spStreamR = (s, a, ry) => {
  const c = SP_STREAM(s), bed = ry - 11;
  if (a < 8) return ry - 0.3;
  if (a < c - 7) return lerp(ry - 0.6, bed + 0.6, smooth(8, c - 7, a)) + 0.8 * fbm(s / 11, a / 9);
  if (a < c + 9) return bed - 1.2;
  return bed + 0.8 + smooth(c + 9, c + 90, a) * (24 + 22 * ridged(s / 120, a / 90));
};

// the stepped fields themselves, built chunk by chunk with crisp earth banks
function spTerraces(f, weight) {
  const { s0 } = f;
  const gold = ['leaf#f0bc34', 'leaf#f6cc44', 'leaf#dca82c', 'leaf#ccc436', 'leaf#a6c438', 'leaf#f8d65c'];
  const bank = ['thatch#b8c464', 'thatch#c8c870', 'soil#c8a478', 'thatch#c4b460'];
  const tufts = [];
  f.build((b) => {
    const X = (s) => f.roadX(s) - f.roadX(s0);
    const P = (s, d, y) => V(X(s) + d, y, -(s - s0));
    const paddy = (s, i, side) => {
      const h = hash(Math.floor((s + 40 * noise(i * 0.7, side * 5)) / 26) * 7.31 + i * 13.7 + side * 101);
      if (h > 0.93) return { l: 'paint', c: '#7c9088', rough: 0.06, metal: 0.55 }; // flooded, holding the sky
      if (h > 0.87) return 'thatch#d8bc74'; // cut to stubble
      return gold[(hash(h * 91) * gold.length) | 0];
    };
    const STEP = 5;
    for (let s = s0; s < s0 + CHUNK_M - 0.1; s += STEP) {
      const e = s + STEP, w0 = weight(s), w1 = weight(e);
      if (w0 < 0.08 && w1 < 0.08) continue;
      const r0 = f.roadY(s), r1 = f.roadY(e);
      for (const side of [1, -1]) {
        const max = side > 0 ? SP_DOWN : SP_UP, hy = (ry, w, i) => (side > 0 ? ry - 0.9 - SP_FALL * i * w : ry - 0.1 + SP_RISE * i * w);
        // the grassy lip between the road and the first field
        const lipA = spStart(s, side), lipB = spStart(e, side);
        const q = [P(s, side * (SP_HALF + 1.5), r0 - 0.24), P(e, side * (SP_HALF + 1.5), r1 - 0.24), P(e, side * lipB, side > 0 ? r1 - 0.45 : hy(r1, w1, 0) - 0.5), P(s, side * lipA, side > 0 ? r0 - 0.45 : hy(r0, w0, 0) - 0.5)];
        b.quad(...(side > 0 ? [q[0], q[3], q[2], q[1]] : [q[3], q[0], q[1], q[2]]), 'thatch#a4b858');
        let a = lipA, c = lipB, prevY0 = side > 0 ? r0 - 0.45 : r0 - 0.6, prevY1 = side > 0 ? r1 - 0.45 : r1 - 0.6;
        for (let i = 0; i < max; i++) {
          const a2 = a + spWidth(s, i, side), c2 = c + spWidth(e, i, side), y0 = hy(r0, w0, i), y1 = hy(r1, w1, i);
          const mat = paddy(s, i, side), wall = bank[(hash(i * 3.3 + Math.floor(s / 40)) * bank.length) | 0];
          if (side > 0) {
            b.quad(P(s, a, y0), P(s, a2, y0), P(e, c2, y1), P(e, c, y1), mat);
            // bank down to this field (seen from across the valley) and the raised bund at its edge
            b.quad(P(s, a, y0), P(e, c, y1), P(e, c, prevY1), P(s, a, prevY0), wall);
            b.quad(P(s, a2 - 0.55, y0), P(s, a2 - 0.25, y0 + 0.28), P(e, c2 - 0.25, y1 + 0.28), P(e, c2 - 0.55, y1), 'thatch#c4cc70');
            b.quad(P(s, a2 - 0.25, y0 + 0.28), P(s, a2, y0 - 0.05), P(e, c2, y1 - 0.05), P(e, c2 - 0.25, y1 + 0.28), 'thatch#d4dc80');
          } else {
            b.quad(P(s, -a2, y0), P(s, -a, y0), P(e, -c, y1), P(e, -c2, y1), mat);
            // the bank facing the road
            b.quad(P(s, -a, prevY0), P(e, -c, prevY1), P(e, -c, y1), P(s, -a, y0), wall);
            b.quad(P(s, -a - 0.1, y0 + 0.24), P(s, -a, y0 - 0.02), P(e, -c, y1 - 0.02), P(e, -c - 0.1, y1 + 0.24), 'thatch#d4dc80');
            b.quad(P(s, -a - 0.45, y0), P(s, -a - 0.1, y0 + 0.24), P(e, -c - 0.1, y1 + 0.24), P(e, -c - 0.45, y1), 'thatch#c4cc70');
          }
          if (i < 4 && typeof mat === 'string' && mat.startsWith('leaf')) tufts.push([s, e, a + 0.5, a2 - 0.8, side, y0, y1, mat]);
          prevY0 = y0; prevY1 = y1; a = a2; c = c2;
        }
        if (side > 0) b.quad(P(s, a, prevY0), P(e, c, prevY1), P(e, c, prevY1 - 6 * w1), P(s, a, prevY0 - 6 * w0), 'thatch#a8b85c');
        else b.quad(P(s, -a, prevY0 - 2.5), P(e, -c, prevY1 - 2.5), P(e, -c, prevY1), P(s, -a, prevY0), 'thatch#a8b85c');
      }
      // the terraces on the far wall of the valley
      if ((s - s0) % 8 === 0) {
        const s2 = s + 8, k0 = weight(s), k1 = weight(s2);
        if (k0 > 0.6 && k1 > 0.6) {
          let a = 170 + 8 * noise(s / 90, 7), c = 170 + 8 * noise(s2 / 90, 7);
          for (let i = 0; i < 12; i++) {
            const a2 = a + 7 + 7 * noise(s / 80 + i * 0.2, i * 0.9), c2 = c + 7 + 7 * noise(s2 / 80 + i * 0.2, i * 0.9);
            const y0 = f.roadY(s) - 29 + 2.5 * i, y1 = f.roadY(s2) - 29 + 2.5 * i;
            const mat = paddy(s, i, 3);
            b.quad(P(s, a, y0), P(s, a2, y0), P(s2, c2, y1), P(s2, c, y1), mat);
            b.quad(P(s2, c, y1 - 2.5), P(s, a, y0 - 2.5), P(s, a, y0), P(s2, c, y1), i % 3 ? 'thatch#90a04c' : 'soil#a08460');
            a = a2; c = c2;
          }
        }
      }
    }
  }, s0, 0, { y: 0 });
  // standing rice on the nearest fields
  const r = rng(f.k * 41 + 9);
  for (const [s, e, a, c, side, y0, y1, mat] of tufts) {
    const n = Math.round((c - a) * (e - s) * 0.24);
    for (let i = 0; i < n; i++) {
      const u = r(), q = s + u * (e - s), d = side * (a + r() * Math.max(0, c - a));
      f.put(mat === 'leaf#ccc436' || mat === 'leaf#a6c438' ? 'sp_ricegreen' : 'sp_rice', q, d, { y: lerp(y0, y1, u), rot: r() * TAU, scale: 0.72 + r() * 0.36 });
    }
  }
}
const CHUNK_M = 80;

// H'Mông house: timber plank walls, low shingle roof, corn hanging to dry under the eaves
function hmongHouse(b, rnd, v) {
  const w = v ? 8 : 9.5, d = 5.6, wall = v ? 'wood#6a4c34' : 'wood#80603f';
  b.box(-w / 2 - 0.4, -2.5, -d / 2 - 0.4, w / 2 + 0.4, 0.25, d / 2 + 1.4, 'rubble#9a9488');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.25, z: d / 2, floors: 1, fh: 2.5, bays: 3, wall, win: 'shutters#5a4028', ww: 0.42, wh: 0.4, door: 1, doorFill: 'door#6a4a30', frame: 'wood#3a2a1a', cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.25, s * d / 2), V(s * w / 2, 0.25, -s * d / 2), V(s * w / 2, 2.75, -s * d / 2), V(s * w / 2, 2.75, s * d / 2), wall);
  b.quad(V(w / 2, 0.25, -d / 2), V(-w / 2, 0.25, -d / 2), V(-w / 2, 2.75, -d / 2), V(w / 2, 2.75, -d / 2), wall);
  b.gable(0, 2.75, 0.25, w, d + 0.5, 1.5, v ? 'concrete#8c8a86' : 'wood#726050', { over: 0.75, wall });
  for (let i = 0; i < 4; i++) b.cyl(-w / 2 + 0.3 + (i * (w - 0.6)) / 3, 0.25, d / 2 + 1.15, 0.09, 0.08, 2.2, 'wood#5a4028', { seg: 7 });
  // strings of yellow maize and red chillies
  for (let i = 0; i < 46; i++) { const x = -w / 2 + 0.5 + (i % 23) * (w - 1) / 22; limb(b, V(x, 2.34 - Math.floor(i / 23) * 0.24, d / 2 + 1.1), V(x + rnd() * 0.06, 2.14 - Math.floor(i / 23) * 0.24, d / 2 + 1.12), 0.045, i % 11 === 5 ? 'paint#c8321c' : 'paint#eab62e'); }
  // firewood stacked against the wall
  for (let i = 0; i < 48; i++) { const x = w / 2 + 0.16, z = -1.8 + (i % 12) * 0.22, y = 0.35 + Math.floor(i / 12) * 0.19; b.beam(V(x, y, z), V(x + 0.55, y + rnd() * 0.04, z), 0.17, i % 3 ? 'wood#8a6c4c' : 'wood#a98a60'); }
  b.cyl(-w / 2 - 0.9, 0, 1.6, 0.42, 0.42, 0.9, 'paint#2c6cb4', { seg: 10 });
}
// raised timber house of the Giáy and Tày in the valley floor
function stiltHouse(b, rnd) {
  const w = 10, d = 6.4, floor = 2.0;
  for (let x = -w / 2; x <= w / 2; x += w / 4) for (const z of [-d / 2, 0, d / 2]) b.cyl(x, -2, z, 0.16, 0.15, floor + 2, 'wood#5c442c', { seg: 8 });
  b.box(-w / 2 - 0.3, floor, -d / 2 - 0.3, w / 2 + 0.3, floor + 0.18, d / 2 + 1.3, 'wood#8a6a44', { bottom: true });
  b.facade({ x0: -w / 2, x1: w / 2, y0: floor + 0.18, z: d / 2, floors: 1, fh: 2.5, bays: 5, wall: 'thatch#a8855a', win: 'shutters#6a4a2c', ww: 0.6, wh: 0.55, door: 2, doorFill: 'door#7a5636', frame: 'wood#4a3220', cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * w / 2, floor + 0.18, s * d / 2), V(s * w / 2, floor + 0.18, -s * d / 2), V(s * w / 2, floor + 2.68, -s * d / 2), V(s * w / 2, floor + 2.68, s * d / 2), 'thatch#a8855a');
  b.quad(V(w / 2, floor + 0.18, -d / 2), V(-w / 2, floor + 0.18, -d / 2), V(-w / 2, floor + 2.68, -d / 2), V(w / 2, floor + 2.68, -d / 2), 'thatch#a8855a');
  b.hip(0, floor + 2.68, 0.3, w, d + 0.6, 2.4, 'thatch#93794c', { over: 0.9, lift: 0.1, sag: 0.12 });
  b.railing(V(-w / 2, floor + 0.18, d / 2 + 1.2), V(w / 2 - 1.6, floor + 0.18, d / 2 + 1.2), 0.9, 'wood#6a4a2e', { gap: 0.3, post: 0.05 });
  for (let i = 0; i < 8; i++) b.box(w / 2 - 1.3, floor - i * 0.27, d / 2 + 1.3 + i * 0.28, w / 2 - 0.1, floor - i * 0.27 + 0.07, d / 2 + 1.56 + i * 0.28, 'wood#7a5a38', { bottom: true });
}
// poles of indigo-dyed hemp cloth drying, and the dye vats
function indigo(b, rnd) {
  for (const x of [-3.4, 3.4]) b.beam(V(x, -0.3, 0), V(x, 2.6, 0), 0.11, 'wood#8a6c48');
  b.beam(V(-3.6, 2.5, 0), V(3.6, 2.5, 0), 0.07, 'wood#8a6c48');
  for (let i = 0; i < 6; i++) {
    const x = -2.9 + i * 1.16, h = 1.5 + rnd() * 0.4, c = pick(rnd, ['#1c2a58', '#243464', '#18224a', '#2c3c70']);
    b.quad(V(x - 0.5, 2.5 - h, 0.05), V(x + 0.5, 2.5 - h + 0.06, 0.1), V(x + 0.5, 2.52, 0), V(x - 0.5, 2.52, 0), `fabric${c}`, { double: true });
  }
  for (const x of [-1.6, 0.2]) b.lathe(x, 0, 1.4, [[0.34, 0], [0.45, 0.4], [0.4, 0.85], [0.44, 0.9]], 'wood#5a3c28', { seg: 12 }).cyl(x, 0.78, 1.4, 0.38, 0.38, 0.02, 'paint#141c38', { seg: 12 });
  person(b, { x: 1.6, z: 1.3, ry: -0.7, pose: 'bend', top: '#1f2748', bottom: '#181c30', hat: 'scarf', helmet: '#181a2c' });
}
// threshing the new rice into a wooden tub, sheaves stacked round about
function threshing(b, rnd) {
  b.lathe(0, 0, 0, [[0.6, 0], [0.82, 0.75], [0.9, 0.78]], 'wood#8a6a42', { seg: 4, flat: true });
  b.quad(V(-1.4, 1.4, -0.9), V(1.4, 1.4, -0.9), V(1.4, 0.2, -0.95), V(-1.4, 0.2, -0.95), 'fabric#8a8a80', { double: true });
  for (const [x, z, ry, c] of [[0, 1.05, Math.PI, '#3a3050'], [-1.15, 0.2, 1.6, '#1f2748']]) {
    person(b, { x, z, ry, pose: 'push', top: c, bottom: '#1a1e34', hat: rnd() < 0.5 ? 'non' : 'scarf', helmet: '#22223a' });
    const hand = V(x + Math.sin(ry) * 0.55, 1.1, z + Math.cos(ry) * 0.55);
    for (let i = 0; i < 26; i++) b.blade(hand, hand.clone().add(V((rnd() - 0.5) * 0.7, -0.45 - rnd() * 0.25, (rnd() - 0.5) * 0.7)), hand.clone().add(V((rnd() - 0.5) * 0.5, -0.6, (rnd() - 0.5) * 0.5)), 'thatch#e2bc48');
  }
  for (let k = 0; k < 7; k++) {
    const x = 1.6 + (k % 3) * 0.7 + rnd() * 0.2, z = -0.6 + Math.floor(k / 3) * 0.8;
    b.lathe(x, 0, z, [[0.3, 0], [0.1, 0.45], [0.26, 0.85], [0.05, 0.9]], 'thatch#d8b450', { seg: 9 });
  }
  person(b, { x: -1.9, z: -1.0, ry: 0.8, pose: 'bend', top: '#24304e', hat: 'non', carry: 'gui' });
}
// paddy spread to dry on tarpaulins at the roadside
function dryingRice(b, rnd) {
  b.quad(V(-1.1, 0.04, 2.8), V(1.1, 0.04, 2.8), V(1.1, 0.05, -2.8), V(-1.1, 0.05, -2.8), 'fabric#2c6cb4');
  b.quad(V(-0.95, 0.07, 2.6), V(0.95, 0.07, 2.6), V(0.95, 0.08, -2.6), V(-0.95, 0.08, -2.6), 'thatch#e8c050');
  for (let i = 0; i < 12; i++) blob(b, rnd() * 1.6 - 0.8, 0.07, rnd() * 4.8 - 2.4, 0.26, 0.05, 0.3, 'thatch#e2b848');
  b.beam(V(0.3, 0.1, 1.2), V(0.9, 1.0, 2.3), 0.035, 'wood#8a6c48');
}
// water-powered pounder: a long beam with a trough that fills, drops and strikes the mortar
function pounderShed(b) {
  for (const [x, z] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]]) b.cyl(x, -0.5, z, 0.09, 0.08, 2.6, 'wood#7a5a3a', { seg: 7 });
  b.hip(0, 2.1, 0, 3.6, 2.6, 1.0, 'thatch', { over: 0.45 });
  b.lathe(1.1, 0, 0, [[0.3, 0], [0.34, 0.55], [0.22, 0.6]], 'stone#9a9488', { seg: 12 });
  b.beam(V(-0.7, 0, -0.5), V(-0.7, 0.9, -0.5), 0.14, 'wood#5a4028').beam(V(-0.7, 0, 0.5), V(-0.7, 0.9, 0.5), 0.14, 'wood#5a4028');
  for (let i = 0; i < 4; i++) b.beam(V(-4.6 + i * 0.05, 1.8 - i * 0.02, -0.02), V(-3.0, 1.4, 0), 0.1, 'leaf#8a9a48');
}
function pounderBeam(b) {
  b.beam(V(-2.6, 0, 0), V(1.8, 0, 0), 0.22, 'wood#8a6844');
  b.box(-3.1, -0.14, -0.26, -2.0, 0.2, 0.26, 'wood#6a4c30', { bottom: true });
  b.beam(V(1.8, 0.1, 0), V(1.8, -0.55, 0), 0.16, 'wood#6a4c30');
}
// grey stone church of Sa Pa with its square tower
function stoneChurch(b) {
  const stone = 'stone#cfc8ba', roof = 'darktile#96908a';
  b.box(-11, -2, -20, 11, 0.5, 14, 'stone#8d877c');
  // nave
  b.box(-6, 0.5, -18, 6, 9, 6, stone, { top: false });
  b.at(0, 0, 0, Math.PI / 2, () => b.gable(6, 9, 0, 24, 12, 5.2, roof, { over: 0.45, wall: stone }));
  for (const s of [-1, 1]) for (let z = -15; z <= 3; z += 4.5) {
    b.at(s * 6.02, 0, z, s * Math.PI / 2, () => b.opening(-0.65, 2.4, 0.65, 6.4, 0.04, 'archwindow#d8c8a0', { wall: stone, frame: 'stone#c8c2b4', depth: 0.22 }));
    b.box(s * 6 - 0.3, 0.5, z + 1.9, s * 6 + 0.5 * s + 0.3, 7.6, z + 2.6, 'stone#948e84');
  }
  // bell tower at the front
  b.box(-3.6, 0.5, 6, 3.6, 18, 12, stone, { top: false });
  for (const [x, z] of [[-3.6, 6], [3.6, 6], [-3.6, 12], [3.6, 12]]) { b.box(x - 0.55, 0.5, z - 0.55, x + 0.55, 18.6, z + 0.55, 'stone#b4aea2'); b.pyramid(x, 18.6, z, 1.1, 1.1, 1.8, roof); }
  b.opening(-1.5, 0.5, 1.5, 5.4, 12.02, 'door#5a3a24', { wall: stone, frame: 'stone#d0cabc', depth: 0.4, sill: false });
  b.mesh(new THREE.TorusGeometry(1.25, 0.2, 6, 24), 'stone#d0cabc', new THREE.Matrix4().makeTranslation(0, 8.6, 12.05));
  b.mesh(new THREE.CircleGeometry(1.2, 24), { l: 'glass', c: '#a8b8d0', glow: 0.7 }, new THREE.Matrix4().makeTranslation(0, 8.6, 12.04));
  for (let i = 0; i < 4; i++) b.beam(V(-1.2 * Math.cos(i * 0.785), 8.6 - 1.2 * Math.sin(i * 0.785), 12.09), V(1.2 * Math.cos(i * 0.785), 8.6 + 1.2 * Math.sin(i * 0.785), 12.09), 0.08, 'stone#d0cabc');
  for (const face of [0, Math.PI / 2, -Math.PI / 2]) b.at(0, 0, 9, face, () => { const z = face ? 3.62 : 3.02; for (const x of [-1.2, 1.2]) b.opening(x - 0.55, 12, x + 0.55, 15.6, z, 'lattice#4a3a2a', { wall: stone, frame: 'stone#c8c2b4', depth: 0.2 }); });
  b.box(-4.1, 17.6, 5.5, 4.1, 18.3, 12.5, 'stone#c0baae');
  b.pyramid(0, 18.3, 9, 7.4, 6.2, 7.4, roof);
  b.beam(V(0, 25.4, 9), V(0, 28.2, 9), 0.22, 'metal#e8e4d8').beam(V(-0.75, 27.3, 9), V(0.75, 27.3, 9), 0.2, 'metal#e8e4d8');
  b.beam(V(0, 14.4, -18.4), V(0, 16.4, -18.4), 0.16, 'stone#d0cabc').beam(V(-0.6, 15.8, -18.4), V(0.6, 15.8, -18.4), 0.16, 'stone#d0cabc');
  // the low stone wall of the church yard
  for (const x of [-11, 11]) b.box(x - 0.3, 0.5, -20, x + 0.3, 1.4, 14, 'stone#9a948a');
}
function villa(b, rnd, v) {
  const w = 10, d = 7, wall = v ? 'plaster#e8c87a' : 'plaster#e4dccb', roof = v ? 'tile#a8482c' : 'tile#8c3c2a';
  b.box(-w / 2 - 0.3, -3, -d / 2 - 0.3, w / 2 + 0.3, 1.1, d / 2 + 0.3, 'stone#98928a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 1.1, z: d / 2, floors: 2, fh: 3, bays: 4, wall, win: 'shutters#4a6c54', ww: 0.55, wh: 0.66, door: 1, frame: 'wood#f0ece0', cornice: true });
  for (const s of [-1, 1]) b.at(s * w / 2, 1.1, 0, s * Math.PI / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0: 0, z: 0, floors: 2, fh: 3, bays: 2, wall, win: 'window', frame: 'wood#f0ece0' }));
  b.quad(V(w / 2, 1.1, -d / 2), V(-w / 2, 1.1, -d / 2), V(-w / 2, 7.1, -d / 2), V(w / 2, 7.1, -d / 2), wall);
  b.hip(0, 7.1, 0, w, d, 3.4, roof, { over: 0.55, sag: 0.1 });
  b.at(-1.8, 0, 0, Math.PI / 2, () => b.gable(0, 7.4, -0.4, 6, 3.2, 2.4, roof, { over: 0.3, wall }));
  for (const x of [-3.4, 3.4]) b.box(x - 0.4, 7.4, -1.4, x + 0.4, 11.4, -0.6, 'brick#a8543c').box(x - 0.5, 11.4, -1.5, x + 0.5, 11.65, -0.5, 'stone#b8b0a4');
}
// highland market stall heaped and hung with brocade
function brocadeStall(b, sign, rnd) {
  for (const [x, z] of [[-1.7, -0.9], [1.7, -0.9], [-1.7, 0.9], [1.7, 0.9]]) b.beam(V(x, 0, z), V(x, 2.5, z), 0.08, 'wood#8a6c48');
  b.quad(V(-2, 2.3, 1.35), V(2, 2.3, 1.35), V(2, 2.8, -0.3), V(-2, 2.8, -0.3), 'fabric#2c6cb4', { double: true });
  b.quad(V(-2, 2.8, -0.3), V(2, 2.8, -0.3), V(2, 2.45, -1.2), V(-2, 2.45, -1.2), 'fabric#2c6cb4', { double: true });
  b.box(-1.6, 0.72, -0.2, 1.6, 0.82, 0.75, 'wood#9a7650', { bottom: true });
  const cloth = ['#c4221c', '#1c2a58', '#e0902a', '#2e7c5c', '#8a2a70', '#d83c5c', '#141c38'];
  for (let i = 0; i < 12; i++) {
    const x = -1.45 + i * 0.26, h = 0.8 + rnd() * 0.5, c = cloth[(rnd() * cloth.length) | 0];
    b.quad(V(x - 0.12, 2.35 - h, -0.82), V(x + 0.12, 2.35 - h, -0.82), V(x + 0.12, 2.35, -0.86), V(x - 0.12, 2.35, -0.86), `fabric${c}`, { double: true });
    for (let k = 0; k < 4; k++) b.box(x - 0.12, 2.35 - h + 0.1 + k * 0.16, -0.815, x + 0.12, 2.35 - h + 0.14 + k * 0.16, -0.81, `fabric${cloth[(k + i) % cloth.length]}`);
    for (let k = 0; k < 3; k++) b.box(x - 0.11, 0.82 + k * 0.06, rnd() * 0.3, x + 0.11, 0.87 + k * 0.06, 0.45 + rnd() * 0.2, `fabric${cloth[(k * 2 + i) % cloth.length]}`, { bottom: true });
  }
  if (sign) b.sign(sign, 0, 2.95, 0.2, { width: 2.6, back: true });
  person(b, { x: -0.7, z: -0.55, pose: 'stand', top: '#1c2448', bottom: '#161a30', hat: 'scarf', helmet: '#14182c', sleeve: '#2c5c8c', apron: '#1a2040' });
  person(b, { x: 0.9, z: 1.35, ry: Math.PI, pose: 'stand', top: pick(rnd, SHIRTS), hat: 'cap', helmet: '#2c4c6c' });
}
// roadside charcoal grill of maize, sweet potato and eggs, a Sa Pa evening habit
function grill(b, sign, rnd) {
  b.box(-0.8, 0.45, -0.35, 0.8, 0.62, 0.35, 'metal#4a4a4c', { bottom: true });
  for (const x of [-0.72, 0.72]) for (const z of [-0.3, 0.3]) b.beam(V(x, 0, z), V(x, 0.46, z), 0.05, 'metal#3a3a3c');
  b.box(-0.72, 0.62, -0.28, 0.72, 0.65, 0.28, { l: 'paint', c: '#ff5a10', glow: 2.6 });
  for (let i = -6; i <= 6; i++) b.beam(V(i * 0.11, 0.7, -0.34), V(i * 0.11, 0.7, 0.34), 0.012, 'metal#1a1a1c');
  for (let i = 0; i < 8; i++) limb(b, V(-0.6 + i * 0.17, 0.75, -0.14), V(-0.57 + i * 0.17, 0.75, 0.12), 0.045, i % 3 ? 'paint#e8b838' : 'paint#8a3a4a');
  b.sign(sign, 0, 1.75, -0.5, { width: 1.7, back: true });
  for (const x of [-0.85, 0.85]) b.beam(V(x, 0, -0.55), V(x, 1.6, -0.55), 0.05, 'wood#7a5a38');
  person(b, { x: -0.1, z: -0.85, pose: 'squat', top: '#1f2748', hat: 'scarf', helmet: '#c4221c' });
  for (const x of [-1.5, 1.45]) person(b, { x, z: 0.55, ry: x < 0 ? 1.9 : -1.9, pose: 'sit', top: pick(rnd, ['#8c3c30', '#2e5c7c', '#4a4a56']), hat: rnd() < 0.5 ? 'cap' : 'none', helmet: '#333' });
}
// H'Mông women walking with their back baskets
function walkers(b, rnd, red = false) {
  for (let i = 0; i < 3; i++) {
    const x = (rnd() - 0.5) * 0.9, z = i * 1.25 - 1.3;
    if (red) person(b, { x, z, pose: 'walk', top: '#2a3048', bottom: '#222638', hat: 'dao', carry: 'gui', sleeve: '#c42c24', apron: '#d43428', k: 0.94 });
    else person(b, { x, z, pose: 'walk', top: '#34467c', bottom: '#2a3258', hat: 'scarf', helmet: '#27305a', sleeve: '#2c9cc0', apron: '#4a5c98', carry: i === 1 ? null : 'gui', k: i === 1 ? 0.7 : 0.94 });
  }
}
// the cable bridge over the stream in Mường Hoa
function cableBridge(b) {
  const L = 26, sag = (x) => -1.1 * Math.sin(Math.PI * x / L);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * L, c = ((i + 1) / 40) * L;
    b.quad(V(a, sag(a), 0.75), V(c - 0.08, sag(c), 0.75), V(c - 0.08, sag(c), -0.75), V(a, sag(a), -0.75), i % 7 === 3 ? 'wood#6a4c30' : 'wood#a0805a', { double: true });
    for (const z of [-0.8, 0.8]) {
      b.beam(V(a, sag(a) + 1.15, z), V(c, sag(c) + 1.15, z), 0.05, 'metal#5a5e64').beam(V(a, sag(a), z), V(c, sag(c), z), 0.06, 'metal#5a5e64');
      if (i % 2 === 0) b.beam(V(a, sag(a), z), V(a, sag(a) + 1.15, z), 0.025, 'metal#6a6e74');
    }
  }
  for (const x of [0, L]) for (const z of [-0.95, 0.95]) b.box(x - 0.2, -3, z - 0.2, x + 0.2, 2.4, z + 0.2, 'concrete#a8a498');
  for (const [x, dir] of [[0, -1], [L, 1]]) for (const z of [-0.95, 0.95]) b.beam(V(x, 2.3, z), V(x + dir * 4, -0.6, z), 0.06, 'metal#5a5e64');
  person(b, { x: L * 0.42, y: sag(L * 0.42), ry: Math.PI / 2, pose: 'walk', top: '#1c2448', hat: 'scarf', helmet: '#14182c', carry: 'gui' });
}
// boulders of the ancient rock field, cut with lines
function carvedRock(b, rnd) {
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 2.6 - 1.3, y = 0.55 + rnd() * 0.75, z = 1.32 - a * a * 0.3;
    b.beam(V(a, y, z), V(a + (rnd() - 0.5) * 0.7, y + (rnd() - 0.5) * 0.4, z + 0.02), 0.028, 'paint#4a463e');
  }
}
function fanSign(kit) {
  return kit.sign({ w: 3.4, h: 1.0, lines: [{ t: 'FANSIPAN 3.143 m', size: 0.4, weight: 800 }, { t: 'Nóc nhà Đông Dương', size: 0.22, weight: 500 }], bg: '#1c4c3c', fg: '#ffffff', border: '#ffffff', lit: 0.2 });
}
function fallsTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 512;
  const g = c.getContext('2d'), r = rng(12);
  for (let i = 0; i < 520; i++) {
    const x = 64 + (r() - 0.5) * 110 * (0.6 + r() * 0.4), y = r() * 512, l = 20 + r() * 90;
    const gr = g.createLinearGradient(0, y, 0, y + l);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${0.2 + r() * 0.55})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x, y, 1.5 + r() * 4, l);
    g.fillRect(x, y - 512, 1.5 + r() * 4, l);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function spInit(assets, kit) {
  const t = toolbox(assets, kit, 140);
  const { parts, R, leafMat, rockMat } = t;
  const flag = flagSign(kit);
  const sg = signSet(kit, [
    ['THỊT NƯỚNG · CƠM LAM', '#8a2a18', '#ffe9a0'], ['LẨU CÁ HỒI SA PA', '#1f4c6c'], ['THỔ CẨM H’MÔNG', '#3a1c58', '#f4d890'], ['KHÁCH SẠN MÂY NGÀN', '#22483a'],
    ['CÀ PHÊ SƯƠNG', '#4a2e1c', '#f4e8c0'], ['ĐẶC SẢN TÂY BẮC', '#6a1c14', '#ffd35c'], ['NGÔ KHOAI NƯỚNG', '#b8481c', '#fff4d0'],
  ]);
  const board = fanSign(kit);

  t.tree('sp_samu', (b, s) => samu(b, s, rng(141)), (b, s) => samu(b, s, rng(141), { lite: true }));
  t.tree('sp_bamboo', (b, s) => bamboo(b, s, rng(142), { h: 8 }), (b, s) => bamboo(b, s, rng(142), { culms: 5, leaves: 24, h: 8 }));
  t.tree('sp_fern', (b, s) => treeFern(b, s, rng(143)));
  t.tree('sp_tree', (b, s) => broadleaf(b, s, rng(144), { h: 9, crown: 3.6, cards: 58, colours: ['#3c5a24', '#4c6c2c', '#5c7a34'] }), farCrown(kit, leafMat, ['#40602a', '#54722e'], 6, 3.2));
  t.tree('sp_banana', (b, s) => banana(b, s, rng(145)));
  t.leaves('sp_bush', (s) => bush(s, rng(146), { r: 1.2, h: 1.3, n: 20, colours: ['#38561e', '#4c6a26', '#64802c'] }), true);
  t.leaves('sp_forest', (s) => { const r = rng(147); for (let i = 0; i < 5; i++) bush(s, r, { r: 3.5, h: 6, n: 11, size: 3.4, x: r() * 14 - 7, z: r() * 14 - 7, colours: ['#2c4820', '#3a5826', '#4a682c', '#5a7430'] }); });
  t.tuft('sp_rice', LEAF.rice, ['#ffdc50', '#ffe878', '#f4c838', '#fcd860'], { n: 4, spread: 1.4, w: 0.85, h: 0.6 });
  t.tuft('sp_ricegreen', LEAF.rice, ['#c4e048', '#d8e858', '#f0e050'], { n: 4, spread: 1.4, w: 0.85, h: 0.6 });
  t.tuft('sp_reed', LEAF.grass, ['#7c9438', '#a8a850', '#5c7c2c', '#c8b868'], { n: 4, spread: 1.6, w: 1.1, h: 0.9 });
  t.stone('sp_rock', (s, r) => { boulder(s, r, 0, 0.6, 0, 1.6, 1.2, 1.4, '#7c7a70', 0.7); boulder(s, r, 1.4, 0.2, 0.7, 0.8, 0.6, 0.7, '#8a867a', 0.5); });
  t.stone('sp_crag', (s, r) => { for (let i = 0; i < 9; i++) boulder(s, r, r() * 8 - 4, r() * 6, r() * 3 - 1.5, 2 + r() * 2, 2 + r() * 2.4, 1.6 + r(), pick(r, ['#6c6a60', '#807c70']), 0.75); });
  t.stone('sp_bigrock', (s, r) => boulder(s, r, 0, 0.7, 0, 1.9, 1.3, 1.35, '#968e7e', 0.15));

  for (let v = 0; v < 2; v++) t.make(`sp_house${v}`, (b) => hmongHouse(b, rng(150 + v), v));
  t.make('sp_stilt', (b) => stiltHouse(b, rng(152)));
  t.make('sp_indigo', (b) => indigo(b, rng(153)));
  t.make('sp_thresh', (b) => threshing(b, rng(154)));
  t.make('sp_dry', (b) => dryingRice(b, rng(155)));
  t.make('sp_shed', pounderShed);
  t.make('sp_beam', pounderBeam);
  t.make('sp_church', stoneChurch);
  for (let v = 0; v < 2; v++) t.make(`sp_villa${v}`, (b) => villa(b, rng(156 + v), v));
  for (let v = 0; v < 3; v++) t.make(`sp_hotel${v}`, (b) => tubeHouse(b, rng(160 + v), { w: [4.6, 5.4, 4][v], floors: [3, 4, 3][v], colour: PASTEL[[0, 4, 2][v]], sign: sg[[3, 4, 1][v]], roof: 'tile', d: 8 }));
  for (let v = 0; v < 2; v++) t.make(`sp_stall${v}`, (b) => brocadeStall(b, sg[v ? 5 : 2], rng(165 + v)));
  t.make('sp_grill', (b) => grill(b, sg[6], rng(167)));
  t.make('sp_eatery', (b) => eatery(b, rng(168)));
  for (let v = 0; v < 2; v++) t.make(`sp_walk${v}`, (b) => walkers(b, rng(170 + v), v === 1));
  t.make('sp_kids', (b) => { const r = rng(172); for (let i = 0; i < 4; i++) person(b, { x: r() - 0.5, z: i * 0.9 - 1.6, ry: r() * 0.4 - 0.2, pose: 'walk', k: 0.6 + r() * 0.14, top: pick(r, ['#1c2448', '#2c3a6c', '#8c1c2c']), hat: i % 2 ? 'scarf' : 'none', helmet: '#14182c', apron: '#20284c', sleeve: '#2c6c8c' }); });
  t.make('sp_buffalo', (b) => buffalo(b));
  t.make('sp_buffaloup', (b) => buffalo(b, { graze: false }));
  t.make('sp_pigs', (b) => { const r = rng(173); for (let i = 0; i < 4; i++) pig(b, r() * 4 - 2, r() * 3 - 1.5, r() * 6); for (let i = 0; i < 7; i++) fowl(b, r() * 6 - 3, r() * 4 - 1, r() * 6, 'hen', r); });
  t.make('sp_hut', (b) => { fieldHutVN(b); person(b, { x: 0.3, y: 0.68, z: 0, pose: 'sit', top: '#1c2448', hat: 'non' }); });
  t.make('sp_bridge', cableBridge);
  t.make('sp_carved', (b) => carvedRock(b, rng(177)));
  t.make('sp_deck', (b) => {
    b.box(-4.5, -0.25, -3, 4.5, 0, 3, 'wood#a0805a', { bottom: true });
    for (const x of [-4.2, 0, 4.2]) for (const z of [-2.7, 2.7]) b.cyl(x, -12, z, 0.16, 0.16, 12, 'wood#6a5236', { seg: 7 });
    for (const [a, c] of [[V(-4.5, 0, 3), V(4.5, 0, 3)], [V(-4.5, 0, -3), V(-4.5, 0, 3)], [V(4.5, 0, -3), V(4.5, 0, 3)]]) b.railing(a, c, 1.05, 'leaf#a89048', { gap: 0.75, post: 0.1 });
    const r = rng(174);
    for (let i = 0; i < 5; i++) person(b, { x: r() * 7 - 3.5, z: r() * 2.2 - 0.2, ry: r() * 0.6 - 0.3, pose: 'stand', top: pick(r, SHIRTS), hat: r() < 0.5 ? 'non' : 'cap', helmet: pick(r, HELMETS), long: r() < 0.5, skin: pick(r, SKIN) });
    flagPole(b, flag, 4);
  });
  t.make('sp_summit', (b) => {
    for (const x of [-1.5, 1.5]) b.cyl(x, -0.3, 0, 0.1, 0.1, 3.4, 'wood#6a4a2a', { seg: 8 });
    b.sign(board, 0, 2.55, 0.05, { width: 3.6, back: true, edge: 'wood#4a3220' });
    b.pyramid(3.4, 0, -0.5, 1.6, 1.6, 2.2, { l: 'metal', c: '#d8dce4', metal: 0.85, rough: 0.2 });
    for (let i = 0; i < 4; i++) person(b, { x: 2.2 + i * 0.75, z: 0.5 + (i % 2) * 0.4, ry: -0.3 + i * 0.1, pose: 'stand', top: pick(rng(175 + i), SHIRTS), hat: i % 2 ? 'cap' : 'non', helmet: '#c8322a' });
  });
  t.make('sp_pylon', (b) => {
    for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) b.beam(V(x, -4, z), V(x * 0.35, 34, z * 0.35), 0.45, 'metal#c4c8cc');
    for (let y = 4; y < 32; y += 6) { const k = 1 - (y + 4) / 58; for (const s of [-1, 1]) b.beam(V(-2.4 * k, y, s * 2.4 * k), V(2.4 * k, y + 5, s * 2.4 * k * 0.9), 0.14, 'metal#a8acb2').beam(V(s * 2.4 * k, y, -2.4 * k), V(s * 2.4 * k * 0.9, y + 5, 2.4 * k), 0.14, 'metal#a8acb2'); }
    b.box(-4, 33.6, -0.6, 4, 34.4, 0.6, 'metal#d8dce0', { bottom: true });
  });
  t.make('sp_cabin', (b) => {
    b.beam(V(0, 0, 0), V(0, -1.6, 0), 0.14, 'metal#50555c');
    b.box(-1.3, -3.9, -1.0, 1.3, -1.6, 1.0, 'paint#c8322a', { bottom: true });
    for (const s of [-1, 1]) b.quad(V(-1.15 * s, -3.1, s * 1.02), V(1.15 * s, -3.1, s * 1.02), V(1.15 * s, -2.0, s * 1.02), V(-1.15 * s, -2.0, s * 1.02), 'window');
  });
  t.make('sp_rockwall', (b) => { const r = rng(176); for (let i = 0; i < 60; i++) { const x = r() * 22 - 11, y = r() * 22 - 2; if (Math.abs(x) < 2.6 && r() < 0.8) continue; blob(b, x, y, -2 - r() * 2 + Math.abs(x) * 0.12, 1.6 + r() * 2.2, 1.2 + r() * 2, 1.2 + r(), pick(r, ['rock#98968a', 'rock#aca898', 'rock#848c70'])); } b.box(-13, -6, -12, 13, 23, -5, 'rock#4c5444'); });
  const falls = kit.own(fallsTexture());
  const fallsMat = kit.own(new THREE.MeshStandardMaterial({ map: falls, transparent: true, depthWrite: false, roughness: 0.4, emissive: '#8c9cb0', emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  const mist = mistMaterial(0.62);
  kit.own(mist); kit.own(mist.userData.tex);

  const terraced = (f) => (s) => f.mix(s).reduce((sum, [seg, w]) => sum + (seg.id === 'muonghoa' || seg.id === 'tavan' ? w : 0), 0);
  // height of a terraced field at (s, d)
  const fieldY = (f, s, d) => {
    const side = Math.sign(d) || 1, i = spStep(s, Math.abs(d), side, side > 0 ? SP_DOWN : SP_UP);
    return side > 0 ? f.roadY(s) - 0.9 - SP_FALL * i : f.roadY(s) - 0.1 + SP_RISE * i;
  };

  const populate = (f) => {
    const r = f.rnd, weight = terraced(f);
    if (weight(f.s0) > 0.08 || weight(f.s0 + 80) > 0.08) {
      spTerraces(f, weight);
      // bamboo at the road edge, clumps of trees on the valley floor and the far crest
      for (let i = 0; i < 2; i++) { const s = f.s0 + r() * 80; if (weight(s) > 0.7 && f.free(s, 5.5, 2) && r() < 0.6) f.put('sp_bamboo', s, (r() < 0.5 ? -1 : 1) * (5.4 + r() * 1.2), { y: f.roadY(s) - 0.5, rot: r() * TAU, scale: 0.55 + r() * 0.35 }); }
      for (let i = 0; i < 7; i++) { const s = f.s0 + r() * 80, d = 122 + r() * 40; f.put('sp_forest', s, d, { y: f.roadY(s) - 27, rot: r() * TAU, scale: 0.6 + r() * 0.8 }); }
      for (let i = 0; i < 8; i++) { const s = f.s0 + r() * 80, d = r() < 0.5 ? 300 + r() * 80 : -(96 + r() * 110); f.put('sp_forest', s, d, { rot: r() * TAU, scale: 0.8 + r() }); }
    }
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id;
      if (id === 'thitran' && s % 7 === 3) for (const side of [-1, 1]) {
        const d = side * (f.half + seg.pavement + 6);
        if (!f.free(s, d, 3.5) || r() < 0.22) continue;
        if (r() < 0.16) { f.put(`sp_villa${(r() * 2) | 0}`, s, d + side * 3, { face: 'road', y: f.roadY(s) - 0.2 }); f.reserve(s - 6, s + 6, d - 6, d + 6); } else { f.put(`sp_hotel${(r() * 3) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3.5, s + 3.5, d - 5, d + 5); }
      }
      if (id === 'thitran' && s % 31 === 12) f.put('sp_tree', s, (r() < 0.5 ? -1 : 1) * (18 + r() * 8), { rot: r() * TAU, scale: 0.9 });
      if (id === 'rung' && s % 26 === 11) f.put('sp_crag', s, -(13 + r() * 4), { rot: r() * 0.6 - 0.3, scale: 0.8 + r() * 0.5 });
      // hamlets of the valley: houses set on the fields beside the road
      if (id === 'tavan' && s % 23 === 9 && r() < 0.8 && weight(s) > 0.9) {
        const side = r() < 0.5 ? -1 : 1, d = side * (13.5 + r() * (r() < 0.6 ? 6 : 26));
        if (f.free(s, d, 6)) {
          const y = fieldY(f, s, d) + 0.05;
          f.put(r() < 0.45 ? 'sp_stilt' : `sp_house${(r() * 2) | 0}`, s, d, { face: 'road', y });
          f.reserve(s - 8, s + 8, d - 6, d + 6);
          f.put('sp_banana', s + 8, d + side * 2, { y: fieldY(f, s + 8, d), rot: r() * TAU });
          f.put('sp_bamboo', s - 9, d + side * 4, { y: fieldY(f, s - 9, d + side * 4), rot: r() * TAU, scale: 0.8 });
        }
      }
    }
  };

  const onField = (f, part, s, d, opts = {}) => f.put(part, s, d, { y: fieldY(f, s, d) + 0.04, ...opts });
  const waterfall = (f, s, d, height, width) => {
    const y = f.roadY(s) - 1;
    f.put('sp_rockwall', s, d - 4, { face: 'road', y });
    const geo = f.own(new THREE.PlaneGeometry(width, height, 1, 8));
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 2);
    const sheet = f.add(new THREE.Mesh(geo, fallsMat), s, d + 0.5, { y: y + height / 2 });
    sheet.rotation.y = f.facing(s, Math.sign(d));
    const pool = f.add(new THREE.Mesh(f.own(new THREE.CircleGeometry(width * 1.15, 20).rotateX(-Math.PI / 2)), kit.water('#3c6c60')), s, d + 2, { y: y + 0.5 });
    pool.scale.z = 0.6;
    const spray = cloudBank(f, mist, Array.from({ length: 7 }, (_, i) => ({ s: s + (i - 3) * 1.2, d: d + 2.6, y: y + 1 + (i % 3) * 0.6, w: 5, h: 3 })));
    return { update: (q) => { falls.offset.y = (q.t * 0.55) % 1; spray.update(q); } };
  };

  const events = {
    church(f) {
      f.put('sp_church', f.at + 14, -(f.half + 24), { face: 'road', y: f.roadY(f.at) - 0.4 });
      for (let i = 0; i < 5; i++) f.put('sp_walk0', f.at - 6 + i * 9, -(f.half + 4.4), { y: f.roadY(f.at) + 0.1, rot: f.heading(f.at) + (i % 2) * Math.PI });
    },
    fair(f) {
      for (let i = 0; i < 7; i++) f.put(`sp_stall${i % 2}`, f.at + i * 4.6, f.half + 4.6, { y: f.roadY(f.at + i * 4.6) + 0.05, rot: f.heading(f.at) - Math.PI / 2 });
      for (let i = 0; i < 3; i++) f.put(`sp_walk${i % 2}`, f.at + 6 + i * 11, f.half + 2.4, { y: f.roadY(f.at + 6 + i * 11) + 0.1, rot: f.heading(f.at) + (i % 2) * Math.PI });
    },
    gui(f) { for (let i = 0; i < 4; i++) f.put('sp_walk0', f.at + i * 12, (i % 2 ? 1 : -1) * (f.half + 1.1), { y: f.roadY(f.at + i * 12) - 0.05, rot: f.heading(f.at) + (i % 2) * Math.PI }); },
    reddao(f) {
      f.put('sp_walk1', f.at, f.half + 1.2, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) });
      f.put('sp_stall1', f.at + 14, f.half + 4.2, { y: f.roadY(f.at + 14) - 0.15, rot: f.heading(f.at) - Math.PI / 2 });
      f.put('sp_walk1', f.at + 26, -(f.half + 1.2), { y: f.roadY(f.at + 26) - 0.05, rot: f.heading(f.at) + Math.PI });
    },
    grill(f) {
      f.put('sp_grill', f.at, f.half + 2.5, { face: 'road', y: f.roadY(f.at) - 0.05 });
      f.put('sp_grill', f.at + 9, f.half + 2.5, { face: 'road', y: f.roadY(f.at + 9) - 0.05 });
      const smoke = cloudBank(f, mist, [0, 1, 2, 3].map((i) => ({ s: f.at + 4, d: f.half + 2.6, y: f.roadY(f.at) + 1.8 + i * 1.1, w: 1.6 + i * 0.8, h: 1.2 + i * 0.6 })));
      return { update: smoke.update };
    },
    villas(f) { for (const [ds, side, v] of [[0, -1, 0], [30, 1, 1]]) { f.put(`sp_villa${v}`, f.at + ds, side * (f.half + 13), { face: 'road', y: f.roadY(f.at + ds) - 0.3 }); f.put('sp_tree', f.at + ds + 9, side * (f.half + 9), { rot: ds, scale: 0.8 }); } },
    silverfall(f) { return waterfall(f, f.at + 10, -16, 17, 4.6); },
    creekfall(f) { return waterfall(f, f.at + 8, -14, 10, 3); },
    mossrocks(f) {
      for (let i = 0; i < 9; i++) { const s = f.at + i * 8, d = (i % 2 ? 1 : -1) * (f.half + 2.4 + f.rnd() * 2); f.put('sp_rock', s, d, { y: f.groundY(s, d) - 0.2, rot: f.rnd() * 6, scale: 0.7 + f.rnd() * 0.6 }); f.put('sp_fern', s + 3, -d * 1.2, { y: f.groundY(s + 3, -d * 1.2) - 0.3, scale: 0.8 + f.rnd() * 0.4 }); }
    },
    ferns(f) { for (let i = 0; i < 16; i++) { const s = f.at + i * 5, d = (i % 2 ? 1 : -1) * (f.half + 2 + f.rnd() * 6); f.put('sp_fern', s, d, { y: f.groundY(s, d) - 0.2, rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.6 }); } },
    viewdeck(f) { f.put('sp_deck', f.at, f.half + 5, { y: f.roadY(f.at) - 0.1, rot: f.heading(f.at) - Math.PI / 2 }); f.reserve(f.at - 8, f.at + 8, 3, 12); },
    harvest(f) {
      for (const [ds, d] of [[0, 10.5], [16, 13], [30, -11], [46, 16], [58, -12.5]]) onField(f, 'sp_thresh', f.at + ds, d, { rot: ds * 0.7 });
      for (let i = 0; i < 12; i++) f.build((b) => person(b, { pose: 'bend', top: i % 3 ? '#34508c' : '#8c3c64', hat: i % 2 ? 'non' : 'scarf', helmet: '#14182c' }), f.at + 4 + i * 5, (i % 4 === 0 ? -1 : 1) * (11 + f.rnd() * 14), { y: fieldY(f, f.at + 4 + i * 5, 12) + 0.04, rot: f.rnd() * 6 });
    },
    buffaloes(f) { [[0, 11, 'sp_buffalo'], [11, 16, 'sp_buffaloup'], [19, 10.5, 'sp_buffalo'], [34, -10.5, 'sp_buffaloup'], [48, 14, 'sp_buffalo']].forEach(([ds, d, p], i) => onField(f, p, f.at + ds, d, { rot: f.heading(f.at) + i * 1.9 })); },
    buffaloes2(f) { [[0, 11, 'sp_buffaloup'], [13, 14, 'sp_buffalo'], [26, 10, 'sp_buffaloup']].forEach(([ds, d, p], i) => f.put(p, f.at + ds, d, { y: f.groundY(f.at + ds, d) - 0.1, rot: f.heading(f.at) + 0.2 * i })); },
    ricedry(f) { for (let i = 0; i < 5; i++) f.put('sp_dry', f.at + i * 7.5, -(f.half + 1.1), { y: f.roadY(f.at + i * 7.5) - 0.2, rot: f.heading(f.at) }); for (let i = 0; i < 2; i++) f.build((b) => person(b, { pose: 'push', top: '#1c2448', hat: 'non' }), f.at + 8 + i * 16, -(f.half + 2.6), { y: f.roadY(f.at) - 0.25, rot: Math.PI / 2 }); },
    fieldhut(f) { for (const [ds, d] of [[0, 12], [30, -18], [62, 24]]) onField(f, 'sp_hut', f.at + ds, d, { face: 'road' }); },
    hamlet(f) {
      for (const [ds, d, p] of [[0, 14, 'sp_house0'], [17, -15, 'sp_stilt'], [34, 15, 'sp_stilt'], [52, -13.5, 'sp_house1']]) { onField(f, p, f.at + ds, d, { face: 'road' }); onField(f, 'sp_banana', f.at + ds + 8, d * 1.1, { rot: ds }); }
      f.reserve(f.at - 8, f.at + 60, -22, -8); f.reserve(f.at - 8, f.at + 60, 8, 22);
    },
    indigo(f) { f.put('sp_indigo', f.at, f.half + 5, { y: f.roadY(f.at) - 0.6, rot: f.heading(f.at) - Math.PI / 2 }); onField(f, 'sp_house1', f.at + 12, 15, { face: 'road' }); f.put('sp_indigo', f.at + 20, f.half + 5.2, { y: f.roadY(f.at + 20) - 0.6, rot: f.heading(f.at) - Math.PI / 2 }); },
    pigs(f) { onField(f, 'sp_pigs', f.at, 10.5, {}); onField(f, 'sp_pigs', f.at + 14, -10, { rot: 2 }); onField(f, 'sp_house0', f.at + 26, -15, { face: 'road' }); },
    school(f) { for (let i = 0; i < 3; i++) f.put('sp_kids', f.at + i * 13, f.half + 1.0, { y: f.roadY(f.at + i * 13) - 0.05, rot: f.heading(f.at) + Math.PI }); },
    pounder(f) {
      onField(f, 'sp_shed', f.at, 10.4, { face: 'road' });
      const y = fieldY(f, f.at, 10.4) + 0.85;
      const beam = mover(f, parts.sp_beam, f.at, 10.4, y, 0);
      beam.rotation.order = 'YXZ'; beam.rotation.y = f.facing(f.at, 1);
      return { update: ({ t: now }) => { const u = (now % 4) / 4; beam.rotation.z = u < 0.8 ? -0.16 * (u / 0.8) : -0.16 * (1 - (u - 0.8) / 0.2); } };
    },
    streambridge(f) {
      const s = f.at + 16;
      f.put('sp_bridge', s, SP_STREAM(s) - 13, { y: f.roadY(s) - 8.2, rot: f.heading(s) });
    },
    rockfield(f) {
      for (let i = 0; i < 8; i++) {
        const s = f.at + i * 9 + f.rnd() * 4, d = 10 + f.rnd() * 8, y = f.groundY(s, d) - 0.2, rot = f.rnd() * 6;
        f.put('sp_bigrock', s, d, { y, rot, scale: 0.8 + f.rnd() * 0.5 });
        if (i % 2 === 0) f.put('sp_carved', s, d, { y, rot, scale: 0.9 });
      }
      f.put('sp_walk0', f.at + 30, f.half + 1.1, { y: f.roadY(f.at + 30) - 0.05, rot: f.heading(f.at) });
    },
    cablecar(f) {
      const posts = [[0, -55, -4], [190, -130, 34], [420, -235, 96]].map(([ds, d, h]) => ({ s: f.at + ds, d, y: f.roadY(f.at) + h }));
      posts.forEach((p) => f.put('sp_pylon', p.s, p.d, { y: p.y - 34, scale: 1 }));
      for (let i = 0; i < posts.length - 1; i++) for (const off of [-3.4, 3.4]) f.cable([posts[i].s, posts[i].d + off, posts[i].y], [posts[i + 1].s, posts[i + 1].d + off, posts[i + 1].y], { sag: 7, radius: 0.09, color: '#3a3e44', parts: 14 });
      const cars = [0, 1, 2, 3, 4, 5].map((i) => mover(f, parts.sp_cabin, f.at, -55, 0, 0));
      return {
        update: ({ t: now }) => cars.forEach((m, i) => {
          const u = ((now * 0.028 + i / 6) % 1) * 2, a = posts[u | 0], c = posts[(u | 0) + 1], k = u % 1, side = i % 2 ? 3.4 : -3.4;
          const s = lerp(a.s, c.s, k);
          m.position.set(f.roadX(a.s) + lerp(a.d, c.d, k) + side + lerp(0, f.roadX(c.s) - f.roadX(a.s), k), lerp(a.y, c.y, k) - 28 * k * (1 - k), -(s - f.zero));
          m.rotation.y = f.heading(s) + 0.4;
        }),
      };
    },
    summit(f) { f.put('sp_summit', f.at, f.half + 4.4, { face: 'driver', y: f.roadY(f.at) - 0.15 }); f.put('sp_deck', f.at + 22, f.half + 5, { y: f.roadY(f.at + 22) - 0.1, rot: f.heading(f.at) - Math.PI / 2 }); },
    cloudsea(f) {
      // a sea of cloud lying in the valley below the road
      const r = rng(178), puffs = [];
      for (let i = 0; i < 70; i++) { const s = 1500 + r() * 3600; puffs.push({ s, d: 110 + r() * r() * 230, y: f.roadY(s) - 25 + r() * 8, w: 55 + r() * 90, h: 9 + r() * 12 }); }
      for (let i = 0; i < 16; i++) { const s = 800 + r() * 800; puffs.push({ s, d: 45 + r() * 90, y: f.roadY(s) - 8 + r() * 10, w: 30 + r() * 30, h: 8 + r() * 8 }); }
      for (let i = 0; i < 14; i++) { const s = 4200 + r() * 1300; puffs.push({ s, d: -(90 + r() * 180), y: f.roadY(s) + 20 + r() * 40, w: 50 + r() * 60, h: 12 + r() * 14 }); }
      return { update: cloudBank(f, mist, puffs).update };
    },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the Hoàng Liên Sơn: ridge behind ridge, the highest peak ahead to the left
      const fan = (th) => 1 + 0.85 * Math.exp(-((b.angle(th, -118 * b.DEG) / 0.32) ** 2));
      b.range({ r0: 720, r1: 1150, na: 900, nr: 36, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (50 + 190 * b.ridged(x / 380, z / 380)) },
        { rock: '#4a5448', veg: '#31512c', vegLine: 900, vegAmt: 1, haze: 0.34, bump: 0.95, mist: 0.9 }, -20);
      b.range({ r0: 1250, r1: 1900, na: 900, nr: 34, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * fan(th) * (110 + 270 * b.ridged(x / 620 + 3, z / 620)) },
        { rock: '#515a66', veg: '#31503c', vegLine: 420, vegAmt: 0.9, streak: 0.35, haze: 0.52, bump: 0.9, mist: 0.8 }, -28);
      b.range({ r0: 2250, r1: 2900, na: 720, nr: 20, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.45) * fan(th) * (180 + 300 * b.ridged(x / 800 + 9, z / 800)) },
        { rock: '#5a6478', veg: '#3c5050', vegLine: 300, vegAmt: 0.6, haze: 0.72, bump: 0.6 }, -34);
    },
  };
}
// thatched watch hut on short stilts
function fieldHutVN(b) {
  for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]]) b.cyl(x, -1, z, 0.07, 0.06, 3.0, 'wood#8a7050', { seg: 6 });
  b.box(-1.25, 0.55, -1.05, 1.25, 0.66, 1.05, 'wood#9a7c58', { bottom: true });
  b.hip(0, 2.0, 0, 2.3, 1.9, 0.85, 'thatch', { over: 0.45 });
}

const SP_GROUND = { verge: ['soil', [0.9, 0.86, 0.66]], land: ['meadow', [0.72, 1.0, 0.45]], shore: ['soil', [0.7, 0.6, 0.45]], rock: { above: 40, tint: [0.62, 0.66, 0.55] } };

const SAPA = {
  id: 'vn-sapa',
  country: 'Việt Nam', name: 'Sa Pa', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Ruộng bậc thang vàng Mường Hoa, bản H’Mông và biển mây dưới đỉnh Fansipan',
  kind: ['mountain', 'countryside', 'village'],
  season: 'autumn',
  road: { lanes: 2, laneWidth: 2.75, shoulder: 0.3, surface: 'asphalt', bend: 1.2, height: SP_Y, markings: { centre: 'dashed-yellow', edge: 'white' } },
  times: { dawn: 4, day: 3, sunset: 3, night: 1 },
  weather: { clear: 4, overcast: 3, rain: 1, storm: 0, snow: 0, fog: 3 },
  air: { tint: '#c4d0d8', mix: 0.2, near: 200, far: 1700 },
  life: [],
  traffic: {
    density: 0.25,
    mix: { scooter: 6, moto: 4, minivan: 1.4, pickup: 0.8, boxtruck: 0.4, bus: 0.3 },
    local: [],
  },
  people: { density: 0.45, dress: ['trang phục H’Mông đen chàm', 'khăn đỏ Dao Đỏ', 'nón lá', 'áo ấm', 'gùi sau lưng'], activities: ['gặt lúa', 'đập lúa', 'gùi hàng', 'nhuộm chàm', 'nướng ngô', 'chăn trâu', 'bán thổ cẩm'] },
  signs: { style: 'vienna', lang: 'vi', name: 'SA PA', alt: 'Lào Cai' },
  authentic: {
    church: 'Nhà thờ đá Sa Pa giữa trung tâm thị trấn',
    fair: 'Chợ phiên vùng cao bày thổ cẩm',
    gui: 'Phụ nữ H’Mông gùi hàng đi bộ ven đường',
    grill: 'Hàng ngô, khoai nướng than trong tiết se lạnh Sa Pa',
    villas: 'Biệt thự kiểu Pháp còn lại từ khu nghỉ mát đầu thế kỷ 20',
    silverfall: 'Thác Bạc trên đường Ô Quy Hồ',
    creekfall: 'Suối thác trong rừng Hoàng Liên',
    mossrocks: 'Đá phủ rêu và dương xỉ thân gỗ của rừng ẩm Hoàng Liên',
    ferns: 'Rừng dương xỉ thân gỗ',
    viewdeck: 'Điểm dừng ngắm thung lũng Mường Hoa, lan can tre',
    harvest: 'Mùa gặt tháng 9: gặt và đập lúa vào máng gỗ',
    buffaloes: 'Trâu thả trên ruộng sau gặt',
    buffaloes2: 'Trâu về bản lúc cuối ngày',
    ricedry: 'Phơi thóc trên bạt ven đường',
    fieldhut: 'Lán canh ruộng mái lá',
    reddao: 'Phụ nữ Dao Đỏ với khăn đội đầu đỏ',
    hamlet: 'Nhà gỗ người H’Mông và nhà sàn người Giáy ở Tả Van',
    indigo: 'Nhuộm chàm và phơi vải lanh',
    pigs: 'Lợn bản và gà thả quanh nhà',
    school: 'Trẻ em đi học về trong trang phục truyền thống',
    pounder: 'Cối giã gạo dùng sức nước của đồng bào vùng cao',
    streambridge: 'Cầu treo bắc qua suối Mường Hoa (Cầu Mây)',
    rockfield: 'Bãi đá cổ Sa Pa với những tảng đá khắc vạch',
    cablecar: 'Cáp treo lên đỉnh Fansipan',
    summit: 'Cột mốc Fansipan 3.143 m, nóc nhà Đông Dương',
    cloudsea: 'Biển mây đặc trưng trong thung lũng Sa Pa',
    birds: 'Chim én lượn trên ruộng bậc thang',
  },
  route: {
    length: 5600, limit: 35,
    zones: [{ from: 0, limit: 30 }, { from: 800, limit: 35 }],
    blend: 90,
    segments: [
      { at: 0, id: 'thitran', name: 'Thị trấn trong sương', terrain: sides(spTownL, spTownR), ground: { ...SP_GROUND, pave: ['paving', [0.82, 0.8, 0.76]] }, pavement: 3, verge: 0.6,
        plants: [
          { kind: 'sp_samu', per100: 7, d: [20, 70], scale: [0.8, 1.2] },
          { kind: 'sp_tree', per100: 7, d: [22, 90], scale: [0.8, 1.2] },
          { kind: 'sp_forest', per100: 12, d: [60, 200], scale: [0.8, 1.5] },
        ] },
      { at: 760, id: 'rung', name: 'Rừng Hoàng Liên', terrain: sides(spForestL, spForestR), ground: { ...SP_GROUND, land: ['soil', [0.55, 0.66, 0.36]], rock: { above: 14, tint: [0.5, 0.58, 0.42] } }, verge: 0.8,
        plants: [
          { kind: 'sp_samu', per100: 18, d: [10, 60], scale: [0.6, 1.25] },
          { kind: 'sp_tree', per100: 14, d: [7, 60], scale: [0.7, 1.2] },
          { kind: 'sp_bamboo', per100: 6, d: [5.5, 24], scale: [0.6, 1.0] },
          { kind: 'sp_fern', per100: 6, d: [5, 22], scale: [0.7, 1.3] },
          { kind: 'sp_bush', per100: 40, d: [3.8, 20], scale: [0.6, 1.4] },
          { kind: 'sp_forest', per100: 26, d: [28, 190], scale: [0.7, 1.4] },
          { kind: 'fern', per100: 40, d: [3.6, 9], h: [0.4, 0.9] },
        ] },
      { at: 1600, id: 'muonghoa', name: 'Ruộng bậc thang Mường Hoa', terrain: sides(spLeft, spRight), ground: SP_GROUND, verge: 1,
        plants: [
          { kind: 'sp_reed', per100: 34, d: [4.4, 6.8], scale: [0.5, 0.9] },
          { kind: 'sp_bush', per100: 8, d: [4.6, 6.4], scale: [0.5, 0.9] },
        ] },
      { at: 3100, id: 'tavan', name: 'Bản Tả Van', terrain: sides(spLeft, spRight), ground: SP_GROUND, verge: 1,
        plants: [
          { kind: 'sp_reed', per100: 26, d: [4.4, 6.8], scale: [0.5, 0.9] },
          { kind: 'sp_banana', per100: 4, d: [5.4, 8], scale: [0.6, 0.9] },
        ] },
      { at: 4200, id: 'suoi', name: 'Suối Mường Hoa', terrain: sides(spForestL, spStreamR), ground: { ...SP_GROUND, shore: ['soil', [0.6, 0.56, 0.45]] }, verge: 0.8,
        plants: [
          { kind: 'sp_bamboo', per100: 10, d: [6, 20], scale: [0.6, 1.1] },
          { kind: 'sp_tree', per100: 8, d: [45, 100], scale: [0.7, 1.2] },
          { kind: 'sp_samu', per100: 10, d: [46, 110], scale: [0.7, 1.2] },
          { kind: 'sp_rock', per100: 22, d: [22, 41], scale: [0.6, 1.6] },
          { kind: 'sp_bush', per100: 30, d: [4.5, 24], scale: [0.6, 1.3] },
          { kind: 'sp_forest', per100: 24, d: [60, 190], scale: [0.7, 1.4] },
          { kind: 'sp_reed', per100: 40, d: [8, 30], scale: [0.7, 1.2] },
        ] },
      { at: 4850, id: 'deo', name: 'Đỉnh đèo nhìn Fansipan', terrain: sides(spTownL, spForestR), ground: { ...SP_GROUND, rock: { above: 16, tint: [0.6, 0.64, 0.55] } }, verge: 1,
        plants: [
          { kind: 'sp_samu', per100: 6, d: [10, 70], scale: [0.6, 1.1] },
          { kind: 'sp_bush', per100: 30, d: [4.5, 16], scale: [0.6, 1.3] },
          { kind: 'sp_rock', per100: 8, d: [5, 14], scale: [0.6, 1.2] },
          { kind: 'sp_forest', per100: 24, d: [22, 180], scale: [0.6, 1.2] },
          { kind: 'sp_reed', per100: 50, d: [4, 14], scale: [0.6, 1.1] },
        ] },
    ],
    events: [
      { at: 110, span: 30, kind: 'church', name: 'Nhà thờ đá Sa Pa', lead: 900, clear: [-44, -8] },
      { at: 260, span: 30, kind: 'fair', name: 'Chợ phiên vùng cao', clear: [4, 11] },
      { at: 420, span: 40, kind: 'gui', name: 'Gùi hàng xuống chợ' },
      { at: 560, span: 10, kind: 'grill', name: 'Ngô khoai nướng', clear: [4, 8] },
      { at: 670, span: 30, kind: 'villas', name: 'Biệt thự Pháp', clear: [[-26, -7], [7, 26]] },
      { at: 900, span: 20, kind: 'silverfall', name: 'Thác Bạc', lead: 800, clear: [-26, -5] },
      { at: 1080, span: 70, kind: 'mossrocks', name: 'Đá rêu trong rừng' },
      { at: 1250, span: 80, kind: 'ferns', name: 'Dương xỉ thân gỗ' },
      { at: 1420, span: 20, kind: 'creekfall', name: 'Suối trong rừng', clear: [-24, -5] },
      { at: 1680, span: 10, kind: 'viewdeck', name: 'Ngắm thung lũng Mường Hoa', clear: [3, 12] },
      { at: 1850, span: 60, kind: 'harvest', name: 'Mùa gặt' },
      { at: 2060, span: 50, kind: 'buffaloes', name: 'Trâu trên ruộng' },
      { at: 2220, span: 36, kind: 'ricedry', name: 'Phơi thóc ven đường' },
      { at: 2420, span: 62, kind: 'fieldhut', name: 'Lán canh lúa' },
      { at: 2600, span: 60, kind: 'harvest', name: 'Đập lúa' },
      { at: 2800, kind: 'birds', name: 'Đàn én trên ruộng', params: { d: 30, count: 18, height: 6, color: '#1c2028', size: 0.5 } },
      { at: 2960, span: 30, kind: 'reddao', name: 'Người Dao Đỏ' },
      { at: 3180, span: 60, kind: 'hamlet', name: 'Bản Tả Van' },
      { at: 3390, span: 22, kind: 'indigo', name: 'Nhuộm chàm' },
      { at: 3580, span: 30, kind: 'pigs', name: 'Lợn bản' },
      { at: 3760, span: 30, kind: 'school', name: 'Tan học' },
      { at: 3940, span: 60, kind: 'hamlet', name: 'Nhà sàn người Giáy' },
      { at: 4090, kind: 'pounder', name: 'Cối nước giã gạo' },
      { at: 4280, span: 30, kind: 'streambridge', name: 'Cầu Mây', clear: [10, 46] },
      { at: 4500, span: 70, kind: 'rockfield', name: 'Bãi đá cổ', clear: [8, 20] },
      { at: 4720, span: 50, kind: 'buffaloes2', name: 'Trâu về chuồng' },
      { at: 4920, span: 200, kind: 'cablecar', name: 'Cáp treo Fansipan', lead: 1100, trail: 300 },
      { at: 5160, span: 20, kind: 'grill', name: 'Quán nướng đỉnh đèo', clear: [4, 8] },
      { at: 5330, span: 30, kind: 'summit', name: 'Nóc nhà Đông Dương', clear: [3, 12] },
      { at: 5540, kind: 'cloudsea', name: 'Biển mây', lead: 5700, trail: 200 },
    ],
  },
  init: spInit,
};
