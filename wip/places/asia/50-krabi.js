
/* ################################ KRABI: biển Andaman, mùa khô ################################ */
const KB_ROAD = 3.2;
const kbSea = coast({ from: 13, beach: 22, depth: 4.5 });
const kbInland = hills({ amp: 7, from: 30, reach: 120, scale: 160, rise: 3 });
const kbFlat = flat({ drop: 0.2, rough: 0.4 });
// mangrove flats: tidal water creeping in on both sides
const kbTidal = (s, a, ry, level) => (a < 11 ? ry - 0.25 - 0.3 * smooth(8, 11, a) : lerp(ry - 0.55, level - 0.45 + 0.35 * fbm(s / 23, a / 17), smooth(11, 16, a)));
const kbMix = (fa, fb, at, over = 160) => (s, a, ry, level, side) => lerp(fa(s, a, ry, level, side), fb(s, a, ry, level, side), smooth(at - over / 2, at + over / 2, s));
const kbLeft = (s, a, ry, level, side) => {
  if (s < 2400) return kbMix(kbSea, kbInland, 1340)(s, a, ry, level, side);
  if (s < 3700) return kbMix(kbInland, kbTidal, 2500)(s, a, ry, level, side);
  return kbMix(kbTidal, kbSea, 3720)(s, a, ry, level, side);
};
const kbRight = (s, a, ry, level, side) => (s < 2400 ? kbInland(s, a, ry, level, side) : s < 3700 ? kbMix(kbInland, kbTidal, 2500)(s, a, ry, level, side) : kbMix(kbTidal, kbFlat, 3700)(s, a, ry, level, side));
const kbTerrain = sides(kbLeft, kbRight);
const kbShoreTone = { pave: ['sand', [1.05, 1.0, 0.9]], verge: ['meadow', [0.8, 0.95, 0.5]], land: ['meadow', [0.66, 0.92, 0.45]], shore: ['sand', [1.2, 1.12, 0.94]] };
const KB_BEACH = { ...kbShoreTone, at: (s, d) => (d < -14 ? ['sand', [1.22, 1.14, 0.95]] : null) };
const KB_EARTH = { pave: ['soil', [1.1, 0.75, 0.5]], verge: ['meadow', [0.78, 0.95, 0.48]], land: ['meadow', [0.6, 0.86, 0.42]], shore: ['soil', [0.6, 0.52, 0.42]] };
const KB_MUD = { pave: ['soil', [0.9, 0.78, 0.6]], verge: ['meadow', [0.7, 0.88, 0.44]], land: ['soil', [0.56, 0.5, 0.4]], shore: ['soil', [0.62, 0.55, 0.42]] };
const KB_TOWN = { pave: ['paving', [0.9, 0.84, 0.74]], verge: ['paving', [0.82, 0.76, 0.66]], land: ['meadow', [0.68, 0.9, 0.46]], shore: ['sand', [1.2, 1.12, 0.94]], at: (s, d) => (d < -14 ? ['sand', [1.22, 1.14, 0.95]] : null) };
const KB_RIBBONS = ['fabric#e8202a', 'fabric#f4c81e', 'fabric#1e9a48', 'fabric#e858a8', 'fabric#2a6ad8'];

// longtail boat: a slim wooden hull with a soaring prow wrapped in coloured cloth, engine on a long shaft
function kbLongtail(b, rnd, { canopy = '#3a6a9a', crew = true } = {}) {
  b.hull(0, 0, 0, 9, 1.9, 0.7, 'wood#8a5228', { sheer: 0.6, rim: 'paint#d8a43a', deck: 'wood#b88a58' });
  const prow = [V(3.9, 0.8, 0), V(4.7, 1.3, 0), V(5.2, 2.1, 0), V(5.35, 2.85, 0)];
  tube(b, prow, 0.17, 0.08, 'wood#9a6030', 7);
  for (let i = 0; i < 9; i++) {
    const c = KB_RIBBONS[i % 5], p = prow[1].clone().lerp(prow[2], rnd()), z = (rnd() - 0.5) * 0.4;
    b.tri(p, p.clone().add(V(-0.2 - rnd() * 0.35, -0.7 - rnd() * 0.5, z)), p.clone().add(V(0.14, -0.55 - rnd() * 0.3, z * 1.4)), c);
    b.tri(p, p.clone().add(V(0.14, -0.55 - rnd() * 0.3, z * 1.4)), p.clone().add(V(-0.2 - rnd() * 0.35, -0.7 - rnd() * 0.5, z)), c);
  }
  for (let i = 0; i < 5; i++) { const y = 1.55 + i * 0.09; b.lathe(5.0 + i * 0.05, y, 0, [[0.14, 0], [0.14, 0.07]], KB_RIBBONS[i], { seg: 9 }); }
  if (canopy) {
    for (const x of [-2.2, 0.8]) for (const z of [-0.72, 0.72]) b.beam(V(x, 0.6, z), V(x, 2.15, z), 0.06, 'wood#6a4a30');
    b.gable(-0.7, 2.15, 0, 3.5, 1.75, 0.28, `fabric${canopy}`, { over: 0.14, ridge: false });
  }
  // the truck engine on its pivot, the long shaft and propeller trailing aft
  b.box(-4.0, 0.95, -0.34, -3.1, 1.45, 0.34, 'metal#3a3c40');
  b.cyl(-3.55, 1.45, 0, 0.1, 0.08, 0.3, 'metal#8a8e94', { seg: 6 });
  b.beam(V(-3.9, 1.15, 0), V(-6.9, 0.05, 0), 0.07, 'metal#6a6e74');
  b.beam(V(-3.2, 1.25, 0), V(-2.3, 1.55, 0.1), 0.04, 'metal#6a6e74');
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; card(b, V(-6.9, 0.05, 0), V(-6.95, 0.05 + Math.cos(a) * 0.22, Math.sin(a) * 0.22), V(-6.95, 0.05 + Math.cos(a + 0.8) * 0.18, Math.sin(a + 0.8) * 0.18), 'metal#c8a860', V(-1, 0, 0)); }
  if (crew) person(b, rnd, -2.5, 0.62, 0, { pose: 'stand', hat: 'cone', hatColor: '#c8b47a', arms: 'hold', k: 0.92 }, Math.PI / 2);
}
function kbRubber(b, rnd, { far = false } = {}) {
  const h = 9 + rnd() * 1.5, lean = (rnd() - 0.5) * 0.5;
  limb(b, V(0, -0.2, 0), V(lean * 0.4, h * 0.62, 0), 0.16, 0.11, 'bark#b8ac98', far ? 4 : 7);
  limb(b, V(lean * 0.4, h * 0.62, 0), V(lean, h, 0.1), 0.11, 0.04, 'bark#a89c8a', 4);
  if (!far) {
    // the spiral tapping cut and the cup that catches the latex
    b.beam(V(-0.16, 1.45, 0.05), V(0.1, 1.2, 0.13), 0.035, 'paint#f4ecd8');
    b.beam(V(0.02, 1.22, 0.15), V(0.02, 1.08, 0.18), 0.02, 'metal#8a8e94');
    b.cyl(0.02, 0.95, 0.2, 0.07, 0.09, 0.12, 'paint#2a2024', { seg: 8 });
    b.cyl(0.02, 1.07, 0.2, 0.082, 0.082, 0.005, 'paint#f8f4ea', { seg: 8 });
  }
  for (let i = 0; i < (far ? 3 : 5); i++) {
    const a = i * 2.2 + rnd(), c = V(lean + Math.cos(a) * 1.1, h * (0.72 + i * 0.07), Math.sin(a) * 1.1);
    if (!far) limb(b, V(lean * 0.6, c.y - 1, 0), c, 0.05, 0.02, 'bark#a89c8a', 4);
    leaves(b, rnd, c.x, c.y, c.z, 1.35, 0.8, 1.35, far ? 9 : 32, far ? 0.95 : 0.42, ['leaf#8ab03a', 'leaf#5a8a2c', 'leaf#3c6424']);
  }
}
function kbMangrove(b, rnd, { far = false } = {}) {
  const n = far ? 4 : 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.5, out = 0.8 + rnd() * 1.1, top = V(0, 0.8 + rnd() * 1.1, 0);
    tube(b, [top, V(Math.cos(a) * out * 0.6, top.y * 0.9, Math.sin(a) * out * 0.6), V(Math.cos(a) * out, -0.6, Math.sin(a) * out)], 0.07, 0.035, 'bark#7a6450', far ? 3 : 5);
  }
  limb(b, V(0, 0.7, 0), V(0.2, 3.0, 0.1), 0.14, 0.08, 'bark#7a6450', far ? 4 : 6);
  for (let i = 0; i < (far ? 3 : 5); i++) {
    const a = i * 1.9 + rnd(), c = V(Math.cos(a) * (i ? 1.3 : 0), 2.9 + rnd() * 1.3, Math.sin(a) * (i ? 1.3 : 0));
    leaves(b, rnd, c.x, c.y, c.z, 1.6, 0.95, 1.6, far ? 10 : 70, far ? 0.8 : 0.28, ['leaf#5e8a34', 'leaf#3c6826', 'leaf#27481c']);
  }
}
// casuarina: the feathery she-oak that fringes southern Thai beaches
function kbCasuarina(b, rnd, { far = false } = {}) {
  const h = 9.5;
  limb(b, V(0, -0.2, 0), V(0.3, h * 0.7, 0), 0.24, 0.1, 'bark#8a7a68', far ? 4 : 7);
  limb(b, V(0.3, h * 0.7, 0), V(0.2, h, 0), 0.1, 0.02, 'bark#8a7a68', 4);
  for (let i = 0; i < (far ? 6 : 16); i++) {
    const t = i / (far ? 6 : 16), a = i * 2.4, r = (1 - t) * 2.1 + 0.5;
    const c = V(0.25 + Math.cos(a) * r, h * (0.34 + t * 0.66), Math.sin(a) * r);
    if (!far) limb(b, V(0.25, c.y + 0.2, 0), c, 0.045, 0.01, 'bark#8a7a68', 3);
    leaves(b, rnd, c.x, c.y, c.z, 0.9, 0.55, 0.9, far ? 7 : 40, far ? 0.6 : 0.36, ['leaf#8a9c5a', 'leaf#687c42', 'leaf#4a5c30'], { droop: 0.8 });
  }
}
// a village house on stilts: plank walls and a painted corrugated roof
function kbStiltHouse(b, rnd, v) {
  const w = [6.5, 5.2, 8][v], d = 4.6, roof = ['#3a7a9a', '#b4502c', '#6a8a5a'][v];
  for (const x of [-w / 2 + 0.2, -w / 6, w / 6, w / 2 - 0.2]) for (const z of [-d / 2 + 0.2, d / 2 - 0.2]) b.beam(V(x, -3, z), V(x + (rnd() - 0.5) * 0.3, 1.4, z), 0.16, 'wood#6a5440');
  b.box(-w / 2 - 0.7, 1.4, -d / 2 - 0.2, w / 2 + 0.7, 1.56, d / 2 + 1.3, 'wood#9a7c58', { bottom: true });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 1.56, z: d / 2, floors: 1, fh: 2.5, bays: 3, wall: `wood${pick(rnd, ['#c8b898', '#8ab4ac', '#d8c8a0', '#a8c0d0'])}`, win: 'shutters#2a6a8a', ww: 0.55, wh: 0.45, door: 1, doorFill: 'door#3a5a6a', frame: 'wood#e8e0cc', cornice: false });
  sidesAndBack(b, w, d, 2.5, 'wood#b4a488', { y0: 1.56, deep: 0 });
  b.gable(0, 4.06, 0, w, d, 1.2, { l: 'metal', c: roof, rough: 0.5 }, { over: 0.55, wall: 'wood#b4a488' });
  if (rnd() < 0.7) { b.beam(V(-w / 2, 2.5, d / 2 + 1.2), V(w / 2, 2.5, d / 2 + 1.2), 0.04, 'wood#6a5440'); for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6) b.quad(V(x, 1.9, d / 2 + 1.2), V(x + 0.4, 1.9, d / 2 + 1.2), V(x + 0.4, 2.5, d / 2 + 1.2), V(x, 2.5, d / 2 + 1.2), `fabric${pick(rnd, ['#e8e4dc', '#c8483a', '#3a6a9a', '#e4b84a', '#7a3a6a'])}`, { double: true }); }
}
function kbMosque(b) {
  b.box(-6, -3, -4.5, 6, 1.6, 4.5, 'concrete#c8c2b4');
  b.facade({ x0: -5, x1: 5, y0: 1.6, z: 3.5, floors: 1, fh: 3.6, bays: 5, wall: { l: 'plaster', c: '#f4f0e4', glow: 0.2 }, win: 'archwindow', ww: 0.6, wh: 0.75, frame: 'paint#1e8a68' });
  sidesAndBack(b, 10, 7, 3.6, 'plaster#f4f0e4', { y0: 1.6, deep: 0 });
  b.box(-5.3, 5.2, -3.8, 5.3, 5.6, 3.8, 'paint#1e8a68', { bottom: true });
  b.cyl(0, 5.6, 0, 2.2, 2.2, 0.9, 'plaster#f4f0e4', { seg: 16 });
  b.lathe(0, 6.5, 0, [[2.25, 0], [2.6, 0.9], [2.35, 1.9], [1.4, 2.8], [0.4, 3.4], [0.02, 3.9]], { l: 'metal', c: '#e8c04a', glow: 0.5 }, { seg: 20 });
  b.cyl(0, 10.4, 0, 0.06, 0.02, 1.2, 'metal#d8b040', { seg: 5 });
  for (const s of [-1, 1]) {
    b.cyl(s * 5.4, 1.6, 3.6, 0.5, 0.45, 7.2, 'plaster#f4f0e4', { seg: 10 });
    b.cyl(s * 5.4, 8.8, 3.6, 0.75, 0.75, 0.3, 'paint#1e8a68', { seg: 10 });
    b.lathe(s * 5.4, 9.1, 3.6, [[0.5, 0], [0.62, 0.4], [0.3, 0.9], [0.02, 1.4]], { l: 'metal', c: '#e8c04a' }, { seg: 12 });
  }
}
// one gable tier of a Thai temple roof with the slender chofa finials at its ends
function kbTier(b, y, w, d, rise, zc = 0) {
  b.gable(0, y, zc, w, d, rise, 'tile#e0701c', { along: 'z', over: 0.2, wall: 'metal#d8a830' });
  b.gable(0, y - 0.02, zc, w - 1.2, d + 0.5, rise * 0.86, 'tile#1e7a4a', { along: 'z', over: -0.25, wall: null, ridge: false });
  for (const s of [-1, 1]) {
    const z = zc + s * (d / 2 + 0.25);
    for (const x of [-1, 1]) b.beam(V(x * (w / 2 + 0.2), y - 0.05, z), V(0, y + rise + 0.05, z), 0.24, { l: 'metal', c: '#f0c040', glow: 0.5 });
    tube(b, [V(0, y + rise, z), V(0, y + rise + 0.55, z + s * 0.25), V(0, y + rise + 1.15, z + s * 0.12), V(0, y + rise + 1.6, z - s * 0.14)], 0.14, 0.02, { l: 'metal', c: '#f0c040', glow: 0.5 }, 6);
    for (const x of [-1, 1]) tube(b, [V(x * (w / 2 + 0.2), y, z), V(x * (w / 2 + 0.62), y + 0.18, z), V(x * (w / 2 + 0.7), y + 0.62, z)], 0.11, 0.02, { l: 'metal', c: '#f0c040' }, 5);
  }
}
function kbWat(b) {
  const white = { l: 'plaster', c: '#f6f2e8', glow: 0.3 }, gold = { l: 'metal', c: '#f0c040', glow: 0.45 };
  b.box(-6.6, -1.5, -10, 6.6, 0.5, 10, 'stone#d8d2c2').box(-5.8, 0.5, -9, 5.8, 1.1, 9, 'stone#e4dece');
  b.box(-4, 1.1, -7, 4, 5.4, 7, white);
  for (const s of [-1, 1]) for (let z = -5; z <= 5; z += 2.5) b.at(s * 4.02, 0, z, (s * Math.PI) / 2, () => {
    b.quad(V(-0.45, 2.1, 0), V(0.45, 2.1, 0), V(0.45, 4.1, 0), V(-0.45, 4.1, 0), { l: 'shutters', c: '#a8241a', glow: 0.3 });
    b.tri(V(-0.7, 4.15, 0.04), V(0.7, 4.15, 0.04), V(0, 5.1, 0.04), gold);
    for (const x of [-0.55, 0.55]) b.box(x - 0.08, 1.9, -0.02, x + 0.08, 4.15, 0.08, gold);
  });
  for (const s of [-1, 1]) {
    for (const x of [-3.6, -1.3, 1.3, 3.6]) { b.cyl(x, 1.1, s * 8.4, 0.24, 0.2, 4.3, white, { seg: 10 }); b.cyl(x, 5.3, s * 8.4, 0.34, 0.34, 0.24, gold, { seg: 10 }); }
    b.at(0, 0, s * 7.02, s > 0 ? 0 : Math.PI, () => {
      b.quad(V(-0.8, 1.1, 0), V(0.8, 1.1, 0), V(0.8, 3.9, 0), V(-0.8, 3.9, 0), 'door#a8241a');
      b.tri(V(-1.2, 3.95, 0.05), V(1.2, 3.95, 0.05), V(0, 5.3, 0.05), gold);
    });
  }
  kbTier(b, 5.4, 10.4, 17.6, 2.6);
  kbTier(b, 6.7, 8.6, 14, 3.0);
  kbTier(b, 8.2, 6.6, 10, 2.9);
  // the golden chedi beside the hall
  b.box(7.4, -1.5, -3, 12.6, 1.0, 3, 'stone#d8d2c2');
  b.lathe(10, 1.0, 0, [[2.3, 0], [2.3, 0.5], [1.9, 0.55], [1.9, 1.1], [1.55, 1.2], [1.55, 1.7], [1.35, 1.8], [1.5, 2.7], [1.0, 3.9], [0.5, 4.5], [0.42, 5.0], [0.55, 5.1], [0.2, 6.0], [0.16, 6.9], [0.03, 8.4]], gold, { seg: 18 });
}
// the spirit house every home and business keeps
function kbSpiritHouse(b, rnd) {
  b.cyl(0, -0.3, 0, 0.16, 0.14, 1.45, 'stone#e8e2d2', { seg: 10 });
  b.box(-0.6, 1.15, -0.5, 0.6, 1.25, 0.5, 'stone#f0ead8', { bottom: true });
  b.box(-0.34, 1.25, -0.3, 0.34, 1.75, 0.18, 'plaster#f4ecd8');
  b.quad(V(-0.12, 1.25, 0.185), V(0.12, 1.25, 0.185), V(0.12, 1.62, 0.185), V(-0.12, 1.62, 0.185), { l: 'metal', c: '#f0c040', glow: 0.4 });
  b.at(0, 0, -0.06, 0, () => { kbTierSmall(b, 1.75, 0.95, 0.72, 0.36); kbTierSmall(b, 2.0, 0.66, 0.54, 0.34); });
  for (let i = 0; i < 22; i++) { const u = i / 21, x = -0.55 + 1.1 * u, y = 1.14 - 0.22 * Math.sin(u * Math.PI); ball(b, x, y, 0.53, 0.05, i % 4 === 0 ? 'fabric#f4f0e4' : 'fabric#f49a1c', { seg: 5, steps: 3 }); }
  for (let i = 0; i < 3; i++) b.cyl(-0.25 + i * 0.25, 1.25, 0.34, 0.05, 0.05, 0.14, ['glass#d8301a', 'paint#f4c81e', 'glass#d8301a'][i], { seg: 7 });
}
function kbTierSmall(b, y, w, d, rise) {
  b.gable(0, y, 0, w, d, rise, 'tile#e0701c', { along: 'z', over: 0.05, wall: 'metal#d8a830' });
  for (const s of [-1, 1]) tube(b, [V(0, y + rise, s * (d / 2 + 0.05)), V(0, y + rise + 0.16, s * (d / 2 + 0.14)), V(0, y + rise + 0.34, s * (d / 2 + 0.04))], 0.035, 0.008, 'metal#f0c040', 5);
}
// the golden seated Buddha and stupa that crown the hill temple
function kbSummit(b) {
  const gold = { l: 'metal', c: '#f4c848', glow: 0.55 };
  b.box(-7, -3, -7, 7, 0, 7, 'stone#d8d2c2');
  rail(b, -7, 7, 7, { mat: 'metal#c8a040', gap: 1.6 });
  b.box(-3.2, 0, -2.4, 3.2, 0.9, 2.4, gold);
  ball(b, 0, 1.6, 0.2, 2.6, gold, { seg: 14, steps: 8, sy: 0.34 });
  limb(b, V(0, 1.7, -0.3), V(0, 4.1, -0.4), 1.25, 1.05, gold, 12);
  limb(b, V(0, 4.1, -0.4), V(0, 4.8, -0.4), 1.05, 0.34, gold, 12);
  for (const s of [-1, 1]) tube(b, [V(s * 1.25, 4.0, -0.4), V(s * 1.5, 2.7, 0.1), V(s * 0.3, 2.05, 1.1)], 0.34, 0.22, gold, 8);
  ball(b, 0, 5.45, -0.35, 0.72, gold, { seg: 14, steps: 9, sy: 1.12 });
  ball(b, 0, 6.15, -0.4, 0.4, gold, { seg: 10, steps: 6 });
  b.lathe(0, 6.45, -0.4, [[0.2, 0], [0.14, 0.3], [0.02, 1.0]], gold, { seg: 8 });
  b.lathe(5, 0, -3, [[1.4, 0], [1.4, 0.4], [1.0, 0.5], [1.15, 1.4], [0.6, 2.4], [0.3, 2.8], [0.36, 2.9], [0.12, 3.8], [0.02, 5.2]], gold, { seg: 14 });
}
function kbSala(b, rnd, { cloth = true } = {}) {
  for (const [x, z] of [[-2, -1.5], [2, -1.5], [-2, 1.5], [2, 1.5]]) b.cyl(x, -0.3, z, 0.11, 0.1, 2.9, 'wood#8a5c34', { seg: 8 });
  b.box(-2.2, 0.35, -1.7, 2.2, 0.5, 1.7, 'wood#a47448', { bottom: true });
  b.hip(0, 2.55, 0, 4.2, 3.2, 1.4, 'thatch#c8a86a', { over: 0.55, lift: 0, sag: 0.05 });
  if (cloth) for (const x of [-1.9, 1.9]) b.quad(V(x, 0.6, -1.5), V(x, 0.6, 0.6), V(x, 2.4, -1.4), V(x, 2.4, -1.5), 'fabric#e8e0d0', { double: true });
  b.box(-1.7, 0.5, -1.2, -0.2, 0.62, 0.9, 'fabric#2a7a8a').box(0.3, 0.5, -1.2, 1.8, 0.62, 0.9, 'fabric#c8582c');
  person(b, rnd, -0.95, 0.28, -0.3, { pose: 'sit', top: '#d8d0c0', legs: '#3a5a6a' }, 0.3);
  person(b, rnd, -0.5, 0.22, 0.5, { pose: 'crouch', top: '#e8a0b8', arms: 'hold', bun: true }, -2.4);
}

function krabiInit(assets, kit) {
  const board = boardMaker(kit);
  const P = partsFor(kit, 'kb');
  const stallNames = [
    board(['ผัดไทย', 'PAD THAI'], { w: 2.2, h: 0.62, bg: '#a81c14' }),
    board(['โรตี', 'ROTI'], { w: 2.2, h: 0.62, bg: '#14505a' }),
    board(['ส้มตำ', 'SOM TAM'], { w: 2.2, h: 0.62, bg: '#2a6a1c' }),
    board(['ข้าวเหนียวมะม่วง', 'MANGO STICKY RICE'], { w: 2.2, h: 0.62, bg: '#c8861a', fg: '#2a1404' }),
    board(['น้ำมะพร้าว', 'COCONUT'], { w: 2.2, h: 0.62, bg: '#1c5a30' }),
    board(['ซีฟู้ด', 'SEAFOOD BBQ'], { w: 2.2, h: 0.62, bg: '#14355a' }),
  ];
  const names = {
    boats: board(['เรือหางยาว', 'LONGTAIL BOAT'], { w: 2.4, h: 0.8, bg: '#f4ecd8', fg: '#14355a', lit: 0.2 }),
    massage: board(['นวดแผนไทย', 'THAI MASSAGE'], { w: 2.4, h: 0.7, bg: '#3a2414' }),
    beach: board(['อ่าวนาง', 'Ao Nang Beach'], { w: 3, h: 0.9, bg: '#14503a', fg: '#ffffff', lit: 0.3 }),
    market: board(['ตลาดนัดกลางคืน', 'NIGHT MARKET'], { w: 4.6, h: 1.0, bg: '#7a1456', fg: '#ffe6a8', lit: 0.9 }),
    mangrove: board(['ป่าชายเลน', 'Mangrove Forest'], { w: 2.6, h: 0.8, bg: '#4a3214', fg: '#f4ecd8', lit: 0.2 }),
    climb: board(['ไร่เลย์', 'ROCK CLIMBING'], { w: 2.4, h: 0.8, bg: '#2a2c30', fg: '#ffffff', lit: 0.2 }),
    monkey: board(['ระวังลิง', 'BEWARE OF MONKEYS'], { w: 2.0, h: 0.8, bg: '#f4c81e', fg: '#14100a', lit: 0.15 }),
  };

  for (let v = 0; v < 2; v++) P.lod(`coco${v}`, (b, far) => coconut(b, kit.rng(501 + v), { h: 9 - v * 1.6, lean: 1.4 + v * 1.4, far }));
  P.lod('casuarina', (b, far) => kbCasuarina(b, kit.rng(504), { far }));
  P.lod('rubber', (b, far) => kbRubber(b, kit.rng(505), { far }));
  P.add('rubberfar', (b) => kbRubber(b, kit.rng(515), { far: true }), { castShadow: false });
  P.lod('mangrove', (b, far) => kbMangrove(b, kit.rng(506), { far }));
  P.add('mangrovefar', (b) => kbMangrove(b, kit.rng(507), { far: true }), { castShadow: false });
  P.lod('jungle', (b, far) => broadTree(b, kit.rng(508), { h: 9, r: 3.8, tones: ['leaf#4e8a2c', 'leaf#356a22', 'leaf#1f441a'], far, fork: 0.35 }));
  P.add('junglefar', (b) => broadTree(b, kit.rng(509), { h: 9, r: 4.4, tones: ['leaf#468028', 'leaf#2e601e', 'leaf#1c3c16'], far: true, fork: 0.2 }), { castShadow: false });
  P.lod('banana', (b, far) => banana(b, kit.rng(510), { h: far ? 2 : 2.4 }));
  P.small('pineapple', (b) => {
    const r = kit.rng(511);
    for (let i = 0; i < 24; i++) { const a = i * 2.4, k = 0.35 + r() * 0.3; card(b, V(0, 0.1, 0), V(Math.cos(a + 0.2) * 0.1, 0.16, Math.sin(a + 0.2) * 0.1), V(Math.cos(a) * k, 0.2 + r() * 0.35, Math.sin(a) * k), pick(r, ['leaf#8aa84a', 'leaf#6a8a3a', 'leaf#9aa85a']), V(0, 1, 0)); }
    ball(b, 0, 0.45, 0, 0.12, 'paint#e8a020', { seg: 8, steps: 5, sy: 1.35 });
    for (let i = 0; i < 7; i++) { const a = i * 0.9; card(b, V(0, 0.58, 0), V(Math.cos(a) * 0.04, 0.6, Math.sin(a) * 0.04), V(Math.cos(a) * 0.1, 0.76, Math.sin(a) * 0.1), 'leaf#6a8a3a', V(0, 1, 0)); }
  });
  P.small('grass', (b) => tuft(b, kit.rng(512), { h: 0.34, n: 14, r: 0.55, tones: ['leaf#9ab83c', 'leaf#6e9430'] }));
  P.lod('fern', (b, far) => shrub(b, kit.rng(513), { r: 0.95, tones: ['leaf#5a9a30', 'leaf#3c7624', 'leaf#285418'], n: far ? 14 : 76, leaf: far ? 0.6 : 0.24 }));
  P.small('bougain', (b) => shrub(b, kit.rng(514), { r: 0.8, tones: ['leaf#4e8a2c', 'leaf#356a22', 'leaf#1f441a'], bloom: 'fabric#e8308a', n: 70, leaf: 0.16 }));
  for (let v = 0; v < 2; v++) {
    // limestone towers for the bay: tall, sheer and forested on top
    const big = [{ r: 30, h: 92 }, { r: 46, h: 68 }][v];
    P.lod(`karst${v}`, (b, far) => karst(b, kit.rng(520 + v), { ...big, seg: far ? 18 : 34, rings: far ? 10 : 18, tufts: far ? 70 : 340, blunt: 0.42, lean: v ? 0.06 : 0.16, rock: ['#b8b4a4', '#a49e8e', '#c8c4b4', '#8e9084'], tuft: far ? 1.8 : 1 }));
  }
  P.add('cliff', (b) => karst(b, kit.rng(523), { r: 26, h: 64, seg: 40, rings: 22, tufts: 520, blunt: 0.3, lean: 0.04, rock: ['#d8c8a8', '#c4a884', '#e4dac0', '#a89074'], tuft: 0.8 }));
  P.add('boat', (b) => kbLongtail(b, kit.rng(530), {}));
  P.add('boat2', (b) => kbLongtail(b, kit.rng(531), { canopy: '#c8582c' }));
  P.add('beached', (b) => kbLongtail(b, kit.rng(532), { canopy: null, crew: false }));
  P.add('squid', (b) => {
    const r = kit.rng(533);
    b.hull(0, 0, 0, 12, 3.4, 1.1, 'paint#2a5a8a', { sheer: 0.9, rim: 'paint#e8e4d8', deck: 'wood#8a6a48' });
    b.box(-4.5, 1.2, -1.2, -1.8, 3, 1.2, 'paint#e4e0d4');
    for (const x of [-1, 2, 4.5]) b.beam(V(x, 1, 0), V(x, 3.6, 0), 0.08, 'metal#8a8e94');
    for (const z of [-2.6, 2.6]) { b.beam(V(-1, 3.0, 0), V(-1, 2.9, z), 0.05, 'metal#8a8e94').beam(V(4.5, 3.0, 0), V(4.5, 2.9, z), 0.05, 'metal#8a8e94').beam(V(-1, 2.9, z), V(4.5, 2.9, z), 0.05, 'metal#8a8e94'); for (let x = -0.8; x <= 4.4; x += 0.65) ball(b, x, 2.72, z, 0.17, { l: 'paint', c: '#8affb0', glow: 4 }, { seg: 6, steps: 3 }); }
    person(b, r, 1, 1.15, 0, { pose: 'sit' }, 1);
  });
  for (let v = 0; v < 3; v++) P.add(`stilt${v}`, (b) => kbStiltHouse(b, kit.rng(540 + v), v));
  P.add('mosque', (b) => kbMosque(b));
  P.add('wat', (b) => kbWat(b));
  P.add('spirit', (b) => kbSpiritHouse(b, kit.rng(545)));
  P.add('summit', (b) => kbSummit(b));
  P.add('sala', (b) => kbSala(b, kit.rng(546)));
  P.add('pole', (b) => {
    b.box(-0.14, -0.3, -0.14, 0.14, 9, 0.14, 'concrete#c8c4bc');
    b.box(-0.7, 8.5, -0.06, 0.7, 8.64, 0.06, 'metal#6a6e74');
    b.beam(V(0, 6.8, 0), V(0, 7.1, 1.3), 0.06, 'metal#8a8e94');
    b.box(-0.12, 7.0, 1.15, 0.12, 7.16, 1.55, { l: 'glass', c: '#fff0c8', glow: 2.4 });
  });
  P.add('shop0', (b) => {
    // the open-fronted shophouse of a Thai town
    b.box(-4.5, -1.5, -4.5, 4.5, 0.15, 4.6, 'stone#a8a090');
    shopfront(b, -4.5, 4.5, 0.15, 4.5, 3.3, { bays: 3, wall: 'plaster#e8d8b4', frame: 'wood#3a2a1c' });
    b.facade({ x0: -4.5, x1: 4.5, y0: 3.45, z: 4.5, floors: 1, fh: 3, bays: 3, wall: 'plaster#e8d8b4', win: 'shutters#3a7a6a', ww: 0.66, wh: 0.66, frame: 'wood#e8e0cc' });
    sidesAndBack(b, 9, 9, 6.3, 'plaster#d8c8a4', { y0: 0.15 });
    b.quad(V(-4.6, 3.0, 6.2), V(4.6, 3.0, 6.2), V(4.6, 3.5, 4.5), V(-4.6, 3.5, 4.5), { l: 'metal', c: '#8a3a2a', rough: 0.5 }, { double: true });
    b.gable(0, 6.45, 0, 9, 9, 1.8, { l: 'metal', c: '#9a9ea0', rough: 0.5 }, { over: 0.5, wall: 'plaster#d8c8a4' });
    b.sign(stallNames[5], 0, 3.85, 4.62, { width: 3.6, back: false });
  });
  P.add('songthaew', (b) => {
    // the two-bench pickup that serves as the local bus
    const body = 'paint#e8e6e0', trim = 'paint#1c6ab0';
    b.box(-0.82, 0.45, -2.5, 0.82, 1.1, 2.3, body, { bottom: true }).box(-0.84, 0.8, -2.5, 0.84, 0.92, 2.3, trim);
    b.box(-0.78, 1.1, -1.7, 0.78, 1.95, -0.5, body);
    for (const s of [-1, 1]) b.quad(V(s * 0.79, 1.25, -1.65), V(s * 0.79, 1.25, -0.6), V(s * 0.79, 1.82, -0.6), V(s * 0.79, 1.82, -1.65), 'glass#4a6070', { double: true });
    b.quad(V(-0.72, 1.2, -1.72), V(0.72, 1.2, -1.72), V(0.72, 1.85, -1.72), V(-0.72, 1.85, -1.72), 'glass#4a6070', { double: true });
    for (const s of [-1, 1]) { for (const z of [-0.3, 0.9, 2.2]) b.beam(V(s * 0.78, 1.1, z), V(s * 0.78, 2.3, z), 0.05, 'metal#b8bcc0'); b.box(s * 0.6 - 0.18, 1.1, -0.2, s * 0.6 + 0.18, 1.45, 2.2, 'fabric#8a2a24'); }
    b.box(-0.9, 2.3, -0.5, 0.9, 2.42, 2.45, trim, { bottom: true });
    for (const s of [-1, 1]) for (const z of [-1.7, 1.6]) wheelAt(b, s * 0.82, z, 0.36, { w: 0.24 });
    for (const x of [-0.6, 0.6]) { b.box(x - 0.13, 0.75, -2.54, x + 0.13, 0.92, -2.5, { l: 'glass', c: '#fff4d8', glow: 2 }); b.box(x - 0.1, 0.75, 2.3, x + 0.1, 0.95, 2.34, { l: 'paint', c: '#d8201a', glow: 1.6 }); }
    const r = kit.rng(550);
    for (const [x, z] of [[-0.55, 0.3], [0.55, 0.9], [-0.55, 1.6]]) person(b, r, x, 0.95, z, { pose: 'sit', k: 0.9 }, -Math.sign(x) * Math.PI / 2);
  });
  P.add('sidecar', (b) => {
    const r = kit.rng(551);
    scooterBike(b, r, { body: '#1c3a6a', rider: { top: '#d8d0c0', helmet: '#c8241a' } });
    wheelAt(b, -1.15, 0.2, 0.26, { w: 0.09 });
    b.box(-1.2, 0.55, -0.4, -0.35, 0.65, 0.8, 'metal#8a8e94', { bottom: true }).box(-1.18, 0.65, -0.38, -0.4, 0.9, 0.78, 'metal#c8ccd0');
    for (let i = 0; i < 9; i++) ball(b, -0.95 + (i % 3) * 0.2, 1.0, -0.2 + Math.floor(i / 3) * 0.3, 0.11, i % 2 ? 'paint#e8a020' : 'paint#5a9a2a', { seg: 7, steps: 4 });
    b.cyl(-0.8, 0.9, 0.3, 0.03, 0.03, 1.2, 'metal#8a8e94', { seg: 5 });
    b.lathe(-0.8, 2.05, 0.3, [[0.8, 0], [0.45, 0.2], [0.02, 0.3]], 'fabric#e8c81e', { seg: 10, flat: true });
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, y = f.roadY(s);
      // concrete poles and their bundles of wire along the inland side
      if (s % 36 === 12) {
        const d = f.half + 2.6;
        f.put('kb_pole', s, d, { y: f.groundY(s, d), rot: f.heading(s) - Math.PI / 2 });
        if (s + 36 < f.s0 + f.length) for (const [dx, h] of [[-0.5, 8.6], [0.5, 8.6], [0, 7.9]]) f.cable([s, d + dx, y + h], [s + 36, d + dx, y + h], { sag: 0.4, radius: 0.015, color: '#22242a' });
      }
      // rows of the rubber plantation
      if (id === 'rubber' && s % 6 === 1 && s > 1360 && s < 2440) for (const side of [-1, 1]) for (let row = 0; row < 5; row++) {
        // the front rows show their tapping cups; the deeper ranks are plain trunks
        const d = side * (13 + row * 5.2);
        if (f.free(s, d, 2)) f.put(row < 2 ? 'kb_rubber' : 'kb_rubberfar', s, d, { y: f.groundY(s, d) - 0.05, rot: (hash(s + row) - 0.5) * 0.3 + (side > 0 ? Math.PI : 0), scale: 0.92 + hash(s * 3 + row) * 0.16 });
      }
      if (id === 'town' && s % 11 === 5) {
        const d = f.half + 9;
        if (f.free(s, d, 5)) { f.put('kb_shop0', s, d, { face: 'road', y: y - 0.1, scale: [1.2, 0.85 + hash(s) * 0.3, 1] }); f.reserve(s - 6, s + 6, d - 5, d + 5); }
      }
      // limestone islands standing out in the bay
      if ((id === 'aonang' || id === 'town' || id === 'cliffs') && s % 130 === 65) {
        const v = hash(s) < 0.6 ? 0 : 1, d = -(170 + hash(s * 3) * 260);
        f.put(`kb_karst${v}`, s, d, { y: -3, rot: hash(s * 7) * 6, scale: [0.7 + hash(s * 5) * 0.8, 0.55 + hash(s * 9) * 0.8, 0.7 + hash(s * 11) * 0.8] });
      }
      if (id === 'cliffs') {
        // the wall of rock right beside the road
        if (s % 36 === 18 && s > 3760 && s < 4680) { const d = f.half + 37 + hash(s) * 5; f.put('kb_cliff', s, d, { y: y - 3, rot: hash(s * 3) * 6, scale: [1.0 + hash(s * 5) * 0.3, 0.8 + hash(s * 7) * 0.55, 1.0 + hash(s * 9) * 0.3] }); }
        if (s % 90 === 45) f.put(`kb_karst${hash(s) < 0.5 ? 0 : 1}`, s, f.half + 110 + hash(s * 3) * 80, { y: y - 4, rot: s, scale: 0.9 });
      }
      if (id !== 'cliffs' && s % 170 === 85) f.put(`kb_karst${hash(s) < 0.5 ? 0 : 1}`, s, 260 + hash(s * 3) * 120, { y: -2, rot: s, scale: 0.9 + hash(s * 5) * 0.5 });
    }
  };

  const tourists = (b, r, n, x0, x1, z, o = {}) => { for (let i = 0; i < n; i++) person(b, r, x0 + ((x1 - x0) * (i + r() * 0.6)) / n, o.y || 0, z + (r() - 0.5) * (o.dz ?? 1), { pose: o.pose || (r() < 0.55 ? 'walk' : 'stand'), top: pick(r, ['#f4f0e8', '#e8582c', '#2a8a9a', '#f4c41e', '#c83a6a', '#8ab4d8']), legs: pick(r, ['#c8b48a', '#3a5a7a', '#2a2c30']), bare: true, hat: r() < 0.3 ? 'brim' : undefined, ...o }, o.ry ?? (r() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (r() - 0.5) * 0.6); };
  const stallRow = (f, s, side, n, seed) => {
    for (let i = 0; i < n; i++) {
      const at = s + i * 4.6, d = side * (f.half + 3.4);
      f.build((b) => { const r = kit.rng(seed + i); stallFrame(b, r, { cloth: ['#b8241a', '#14505a', '#2a6a1c', '#c8861a', '#7a1456'][(seed + i) % 5], goods: [['#e8a02a', '#c8541a'], ['#d8c41e', '#6a9a2a'], ['#c8241a', '#e8d4a8']][i % 3], board: stallNames[(seed + i) % 6] }); person(b, r, 0.3, 0, -1.0, { arms: 'hold' }); tourists(b, r, 2, -1, 1, 1.35, { ry: Math.PI, pose: 'stand' }); }, at, d, { face: 'road', y: f.roadY(at) - 0.06 });
    }
  };
  const sea = (f, d) => ({ y: -0.32, d });
  const events = {
    longtailbeach(f) {
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 6.5, d = -(33 + hash(s) * 4);
        f.put('kb_beached', s, d, { y: f.groundY(s, d) - 0.12, rot: f.heading(s) + Math.PI + (hash(s * 3) - 0.5) * 0.35, scale: 0.95 });
      }
      f.build((b) => { b.beam(V(-1, 0, 0), V(-1, 2.2, 0), 0.1, 'wood#6a4a30').beam(V(1, 0, 0), V(1, 2.2, 0), 0.1, 'wood#6a4a30'); b.sign(names.boats, 0, 1.8, 0.08, { width: 2.4 }); tourists(b, kit.rng(560), 5, -3, 3, 1.4); }, f.at - 6, -(f.half + 5), { face: 'road', y: f.roadY(f.at) - 0.2 });
    },
    fruitcart(f) {
      f.put('kb_sidecar', f.at, -(f.half + 2.6), { y: f.roadY(f.at) - 0.06, rot: f.heading(f.at) + Math.PI });
      f.build((b) => tourists(b, kit.rng(561), 3, -2, 2, 0, { ry: Math.PI / 2, pose: 'stand' }), f.at + 3, -(f.half + 3.6), { face: 'road', y: f.roadY(f.at) - 0.06 });
    },
    massage(f) {
      for (let i = 0; i < 3; i++) { const s = f.at + i * 8, d = -(f.half + 7.5); f.put('kb_sala', s, d, { face: 'road', y: f.groundY(s, d) }); f.reserve(s - 4, s + 4, d - 3, d + 3); }
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 2, 0), 0.09, 'wood#6a4a30'); b.sign(names.massage, 0, 1.9, 0.08, { width: 2.2 }); }, f.at - 6, -(f.half + 4), { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    longtails(f) {
      return movers(f, P.parts, [0, 1, 2, 3].map((i) => ({ part: i % 2 ? 'kb_boat2' : 'kb_boat', s: f.at + i * 55, d: -(58 + i * 26), y: -0.38, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2, step: cruise(90, 3 + i * 0.6, i * 0.23) })));
    },
    beachsign(f) {
      f.build((b) => { for (const x of [-1.8, 1.8]) b.beam(V(x, 0, 0), V(x, 2.6, 0), 0.16, 'wood#7a5030'); b.sign(names.beach, 0, 2.2, 0.1, { width: 3.6 }); }, f.at, -(f.half + 3), { face: 'driver', y: f.roadY(f.at) - 0.1 });
      f.build((b) => {
        const r = kit.rng(562);
        for (let i = 0; i < 9; i++) {
          const x = -16 + i * 4, c = ['#e8582c', '#2a8a9a', '#f4c41e'][i % 3];
          b.cyl(x, -0.2, 0, 0.04, 0.04, 2.2, 'wood#c8a878', { seg: 6 }); b.lathe(x, 1.85, 0, [[1.3, 0], [0.75, 0.3], [0.02, 0.44]], `fabric${c}`, { seg: 12, flat: true });
          for (const s of [-1, 1]) { b.box(x + s * 0.75 - 0.3, 0.22, -0.3, x + s * 0.75 + 0.3, 0.3, 1.2, 'wood#c8a878', { bottom: true }); b.quad(V(x + s * 0.75 - 0.28, 0.3, -0.3), V(x + s * 0.75 + 0.28, 0.3, -0.3), V(x + s * 0.75 + 0.28, 0.75, -0.75), V(x + s * 0.75 - 0.28, 0.75, -0.75), 'fabric#e8e0d0', { double: true }); if (r() < 0.6) person(b, r, x + s * 0.75, -0.22, 0.1, { pose: 'sit', bare: true, top: '#c8946a' }, 0); }
        }
      }, f.at + 26, -23, { face: 'road', y: f.groundY(f.at + 26, -23) });
    },
    spirithouse(f) {
      f.put('kb_spirit', f.at, f.half + 3.4, { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (const ds of [-4, 4]) f.put('kb_bougain', f.at + ds, f.half + 4.4, { y: f.roadY(f.at) - 0.15 });
      f.build((b) => { person(b, kit.rng(563), 0, 0, 0, { pose: 'stand', arms: 'hold', top: '#f4ecd8', skirt: '#6a2a4a', long: true, bun: true }, Math.PI); }, f.at, f.half + 2.3, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    rubberyard(f) {
      // sheets of raw rubber hung over rails to air beside the road
      f.build((b) => {
        const r = kit.rng(564);
        for (const z of [0, -1.6, -3.2]) { for (const x of [-4, 0, 4]) b.beam(V(x, 0, z), V(x, 1.7, z), 0.08, 'wood#6a4a30'); b.beam(V(-4, 1.7, z), V(4, 1.7, z), 0.07, 'wood#6a4a30'); for (let x = -3.6; x < 3.8; x += 0.62) b.quad(V(x, 0.7, z + 0.06), V(x + 0.5, 0.7, z + 0.06), V(x + 0.5, 1.72, z), V(x, 1.72, z), `fabric${r() < 0.5 ? '#e8d8a8' : '#d8bc7c'}`, { double: true }); }
        person(b, r, 4.9, 0, 0, { arms: 'out', top: '#3a5a7a', hat: 'cone', hatColor: '#c8b47a' }, -Math.PI / 2);
      }, f.at, f.half + 7.6, { face: 'road', y: f.groundY(f.at, f.half + 7.6) });
      f.reserve(f.at - 7, f.at + 7, f.half + 2, f.half + 14);
    },
    tapper(f) {
      for (let k = 0; k < 3; k++) {
        const s = f.at + k * 20, d = (k % 2 ? 1 : -1) * 14.1;
        f.build((b) => { person(b, kit.rng(565 + k), 0, 0, 0, { pose: k === 1 ? 'bend' : 'stand', arms: 'out', top: '#4a5a3a', hat: 'cap', extra: (bb, { head }) => ball(bb, head.x, head.y + 0.08, head.z + 0.12, 0.05, { l: 'paint', c: '#fff4c8', glow: 3 }, { seg: 6, steps: 3 }) }); b.cyl(0.6, 0, 0.3, 0.2, 0.24, 0.45, 'metal#8a8e94', { seg: 10 }); }, s, d, { rot: f.heading(s) + (k % 2 ? -1 : 1) * Math.PI / 2, y: f.groundY(s, d) });
      }
    },
    watgate(f) {
      f.put('kb_wat', f.at, -(f.half + 24), { face: 'road', y: f.roadY(f.at) - 0.15 });
      f.build((b) => {
        // the temple wall and its gilded gateway
        for (const s of [-1, 1]) { b.box(s * 3.2, -0.6, -0.25, s * 17, 1.5, 0.25, 'plaster#f4f0e4'); for (let x = 3.6; x < 17; x += 1.6) b.lathe(s * x, 1.5, 0, [[0.2, 0], [0.26, 0.2], [0.08, 0.45], [0.02, 0.75]], 'metal#f0c040', { seg: 8 }); b.box(s * 3.2 - 0.45, -0.5, -0.45, s * 3.2 + 0.45, 4.2, 0.45, 'plaster#f4f0e4'); }
        kbTier(b, 4.2, 7.4, 1.4, 1.7);
      }, f.at, -(f.half + 7), { face: 'road', y: f.roadY(f.at) - 0.1 });
      f.build((b) => { const r = kit.rng(568); for (let i = 0; i < 3; i++) person(b, r, -1.6 + i * 1.6, 0, 0, { pose: 'walk', top: '#e8701c', skirt: '#d8641a', long: true, hair: '#8a6a50', sleeves: false, bare: true }, Math.PI / 2); }, f.at - 14, -(f.half + 4), { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.reserve(f.at - 20, f.at + 20, -(f.half + 36), -(f.half + 2));
    },
    pineapplefield(f) {
      for (const side of [-1, 1]) for (let k = 0; k < 150; k++) {
        const s = f.at + (k % 30) * 1.8, d = side * (9 + Math.floor(k / 30) * 1.3);
        f.put('kb_pineapple', s, d, { y: f.groundY(s, d) - 0.05, rot: k, scale: 1.1 });
      }
      f.reserve(f.at - 2, f.at + 56, -16, -8); f.reserve(f.at - 2, f.at + 56, 8, 16);
      f.build((b) => { const r = kit.rng(569); for (let i = 0; i < 4; i++) person(b, r, -12 + i * 8, 0, 0, { pose: 'bend', hat: 'cone', hatColor: '#c8b47a', arms: 'out', sleeves: true }, r() * TAU); }, f.at + 26, 11.5, { face: 'road', y: f.groundY(f.at + 26, 11.5) });
    },
    boardwalk(f) {
      // a raised walkway winding into the mangroves
      f.build((b) => {
        const r = kit.rng(570);
        for (let x = -24; x < 24; x += 3) { b.box(x, 0.3, -1, x + 3.02, 0.46, 1, 'wood#a48860', { bottom: true }); for (const z of [-0.85, 0.85]) b.beam(V(x, -1.6, z), V(x, 0.4, z), 0.14, 'wood#6a5440'); }
        rail(b, -24, 24, -0.95, { mat: 'wood#8a6a48', gap: 2.4, y: 0.46, h: 0.9 });
        tourists(b, r, 7, -20, 20, 0, { y: 0.46, dz: 0.7 });
      }, f.at + 24, -15, { face: 'road', y: f.roadY(f.at) - 0.9 });
      f.build((b) => { for (const x of [-1.2, 1.2]) b.beam(V(x, 0, 0), V(x, 2.0, 0), 0.12, 'wood#6a4a30'); b.sign(names.mangrove, 0, 1.6, 0.08, { width: 2.6 }); }, f.at - 4, -(f.half + 2.6), { face: 'driver', y: f.roadY(f.at) - 0.2 });
      f.reserve(f.at - 4, f.at + 52, -18, -12);
    },
    kayaks(f) {
      return movers(f, P.parts, [0, 1, 2, 3, 4].map((i) => ({ part: 'kb_kayak', s: f.at + i * 7, d: -(22 + (i % 2) * 8), y: -0.28, rot: Math.PI / 2 + (i % 3) * 0.2, step: cruise(30, 1.1, i * 0.11) })));
    },
    stiltvillage(f) {
      for (let i = 0; i < 22; i++) {
        const s = f.at - 30 + (i % 11) * 7.6 + (i > 10 ? 3.6 : 0), d = -(62 + (i > 10 ? 9 : 0) + hash(i) * 4);
        f.put(`kb_stilt${i % 3}`, s, d, { face: 'road', y: 0 });
      }
      f.put('kb_mosque', f.at + 10, -86, { face: 'road', y: 0.2 });
      for (const [i, ds] of [-24, -6, 30, 50].entries()) f.put(i % 2 ? 'kb_boat2' : 'kb_boat', f.at + ds, -(51 + (i % 2) * 3), { y: -0.38, rot: f.heading(f.at) + (i % 2 ? 0.2 : Math.PI - 0.15) });
      f.put('kb_karst0', f.at + 90, -150, { y: -3, scale: [1.3, 1.25, 1.3] });
      f.reserve(f.at - 40, f.at + 56, -100, -44);
    },
    fishfarm(f) {
      f.build((b) => {
        const r = kit.rng(571);
        for (let i = 0; i <= 4; i++) { b.box(-12, 0, -8 + i * 4 - 0.35, 12, 0.22, -8 + i * 4 + 0.35, 'wood#9a7c58', { bottom: true }); b.box(-12 + i * 6 - 0.35, 0.01, -8, -12 + i * 6 + 0.35, 0.23, 8, 'wood#8a6c4c', { bottom: true }); }
        for (let i = 0; i <= 4; i++) for (let k = 0; k <= 4; k++) b.cyl(-12 + i * 6, -0.4, -8 + k * 4, 0.3, 0.3, 0.6, 'paint#2a6ab0', { seg: 10 });
        b.facade({ x0: -3, x1: 3, y0: 0.2, z: -5, floors: 1, fh: 2.2, bays: 3, wall: 'wood#c8b898', win: 'shutters#2a6a8a', ww: 0.5, wh: 0.45, door: 1, cornice: false });
        b.gable(0, 2.4, -6.4, 6, 3, 0.8, { l: 'metal', c: '#b4502c', rough: 0.5 }, { over: 0.4, wall: 'wood#b4a488' });
        person(b, r, -4, 0.22, 3.8, { pose: 'crouch', arms: 'hold', hat: 'cone', hatColor: '#c8b47a' }, 0.6);
        person(b, r, 5, 0.22, 0.2, { arms: 'out' }, -1.2);
      }, f.at, -34, { face: 'road', y: 0.02 });
    },
    egrets(f) {
      f.build((b) => {
        const r = kit.rng(572);
        for (let i = 0; i < 9; i++) {
          const x = -18 + i * 4.5 + r() * 2, z = (r() - 0.5) * 9;
          for (const s of [-1, 1]) b.beam(V(x + s * 0.06, -0.2, z), V(x + s * 0.05, 0.55, z), 0.025, 'paint#2a2420');
          limb(b, V(x, 0.62, z - 0.2), V(x, 0.68, z + 0.16), 0.08, 0.13, 'fabric#fbf8f0', 7);
          tube(b, [V(x, 0.72, z + 0.14), V(x, 0.92, z + 0.3), V(x, 1.14, z + 0.2)], 0.045, 0.03, 'fabric#fbf8f0', 5);
          ball(b, x, 1.17, z + 0.22, 0.055, 'fabric#fbf8f0', { seg: 7, steps: 4 });
          limb(b, V(x, 1.16, z + 0.26), V(x, 1.12, z + 0.46), 0.024, 0.006, 'paint#e8b020', 4);
        }
      }, f.at, -20, { face: 'road', y: 0.05 });
    },
    monkeys(f) {
      f.build((b) => {
        const r = kit.rng(573);
        for (let i = 0; i < 8; i++) b.at(-9 + i * 2.6 + r(), 0, (r() - 0.5) * 1.2, r() * TAU, () => macaque(b, r));
        rail(b, -12, 12, -1.0, { mat: 'metal#b8bcc0', gap: 2, h: 0.7 });
        for (const x of [-6, 2, 7]) b.at(x, 0.7, -1.0, r() * 3 - 1.5, () => macaque(b, r));
      }, f.at, f.half + 2.4, { face: 'road', y: f.roadY(f.at) - 0.06 });
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 2.0, 0), 0.09, 'metal#8a8e94'); b.sign(names.monkey, 0, 2.2, 0.06, { width: 1.8 }); }, f.at - 16, -(f.half + 1.6), { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    climbers(f) {
      // climbers on the sheer face, their belayers and rope below
      const d = f.half + 12;
      f.put('kb_cliff', f.at, d + 20, { y: f.roadY(f.at) - 3, rot: 0.7, scale: [0.95, 1.2, 1.3] });
      f.build((b) => {
        const r = kit.rng(574);
        b.box(-9, -1, -0.6, 9, 24, 0, 'rock#d8c8a8');
        for (let i = 0; i < 46; i++) { const x = -8.6 + r() * 17, y = r() * 23; b.box(x - 0.5 - r(), y, -0.05, x + 0.5 + r(), y + 0.4 + r() * 1.4, 0.15 + r() * 0.5, `rock${pick(r, ['#c4a884', '#e4dac0', '#a89074', '#b89c7c'])}`); }
        for (let i = 0; i < 16; i++) leaves(b, r, -9 + r() * 18, 6 + r() * 18, 0.2, 1.3, 1.0, 0.8, 40, 0.3, ['leaf#4e8a2c', 'leaf#356a22', 'leaf#1f441a']);
        for (const [x, h, c] of [[-4, 9, '#e8582c'], [0.6, 15, '#2a9ad8'], [5, 6, '#f4c41e']]) {
          b.beam(V(x + 0.15, h + 1.1, 0.8), V(x + 0.9, 0.9, 1.9), 0.03, 'paint#e8308a');
          b.at(x, h, 0.75, Math.PI, () => person(b, r, 0, 0, 0, { arms: 'up', pose: 'walk', top: c, legs: '#2a2c30', bare: true }));
          person(b, r, x + 0.9, 0, 2.0, { arms: 'hold', top: '#d8d0c0', hat: 'cap' }, Math.PI);
        }
        b.sign(names.climb, -10.2, 1.7, 1.2, { width: 2.2 });
        b.beam(V(-10.2, 0, 1.15), V(-10.2, 1.7, 1.15), 0.09, 'wood#6a4a30');
      }, f.at, d, { face: 'road', y: f.roadY(f.at) - 0.1 });
      f.reserve(f.at - 14, f.at + 14, f.half + 3, f.half + 16);
    },
    hillshrine(f) {
      // a temple crowning a limestone peak, reached by its long stair
      const d = f.half + 120;
      f.put('kb_cliff', f.at, d, { y: f.roadY(f.at) - 3, scale: [2.0, 2.0, 2.0] });
      f.put('kb_summit', f.at, d, { y: f.roadY(f.at) - 3 + 128, face: 'road', scale: 1.5 });
      f.build((b) => { for (let i = 0; i < 40; i++) { const u = i / 39; ball(b, Math.sin(u * 14) * 6, 2 + u * 116, 52 - u * 44, 0.5, { l: 'paint', c: '#ffd890', glow: 2.6 }, { seg: 5, steps: 3 }); } }, f.at, d, { face: 'road', y: f.roadY(f.at) - 3 });
      f.reserve(f.at - 70, f.at + 70, f.half + 60, d + 80);
    },
    market(f) {
      stallRow(f, f.at, 1, 8, f.at | 0);
      f.build((b) => { for (const x of [-5.6, 5.6]) b.beam(V(x, 0, 0), V(x, 5.2, 0), 0.2, 'metal#8a2a5a'); b.sign(names.market, 0, 4.9, 0.1, { width: 5.4 }); for (let x = -5.5; x <= 5.5; x += 0.55) ball(b, x, 4.25 - 0.3 * Math.sin(((x + 5.5) / 11) * Math.PI), 0.1, 0.09, { l: 'paint', c: ['#ffd24a', '#ff6a4a', '#8aff9a', '#6ac8ff'][Math.abs(Math.round(x / 0.55)) % 4], glow: 2.8 }, { seg: 5, steps: 3 }); }, f.at - 6, f.half + 5, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      for (let k = 0; k < 4; k++) { const s = f.at + k * 10; f.cable([s, f.half + 1, f.roadY(s) + 3.6], [s + 10, f.half + 1, f.roadY(s) + 3.6], { sag: 0.4, radius: 0.012 }); f.build((b) => { for (let i = 0; i < 9; i++) ball(b, 0, -0.35 * Math.sin((i / 8) * Math.PI), -i * 1.2, 0.07, { l: 'paint', c: '#ffdc8a', glow: 3 }, { seg: 5, steps: 3 }); }, s, f.half + 1, { y: f.roadY(s) + 3.55 }); }
      f.reserve(f.at - 8, f.at + 40, f.half + 1, f.half + 7);
    },
    roti(f) {
      f.put('kb_sidecar', f.at, -(f.half + 2.6), { y: f.roadY(f.at) - 0.06, rot: f.heading(f.at) + Math.PI });
      stallRow(f, f.at + 6, -1, 3, 7);
    },
    fireshow(f) {
      // fire dancers on the sand after dark
      const x = [-9, 0, 9];
      const group = new THREE.Group();
      const r = kit.rng(575);
      const [geo, mat] = kit.make((b) => { for (const p of x) person(b, r, p, 0, 0, { arms: 'out', pose: 'walk', top: '#1c1c22', legs: '#2a1c14', bare: true, sash: '#c8361c' }); tourists(b, r, 16, -13, 13, 5.5, { pose: 'sit', ry: Math.PI, dz: 1.6 }); });
      f.own(geo);
      group.add(new THREE.Mesh(geo, mat));
      const fireGeo = new THREE.IcosahedronGeometry(0.17, 1), fire = new THREE.MeshBasicMaterial({ color: '#ffb040', toneMapped: false });
      f.own(fireGeo); f.own(fire);
      const flames = [];
      for (const p of x) for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(fireGeo, fire); group.add(m); flames.push({ m, p, k }); }
      f.add(group, f.at, -25, { y: f.groundY(f.at, -25) });
      group.rotation.y = f.heading(f.at) + Math.PI / 2;
      return {
        update: ({ t }) => {
          for (const { m, p, k } of flames) {
            const side = k < 7 ? -1 : 1, lag = (k % 7) * 0.16, a = t * 7 * side - lag * side + p;
            m.position.set(p + side * 0.55 + Math.cos(a) * 0.85, 1.35 + Math.sin(a) * 0.85, 0.35);
            m.scale.setScalar(1.25 - (k % 7) * 0.14);
          }
        },
        setNight: (n) => { for (const { m } of flames) m.visible = n > 0.3; },
      };
    },
    squidboats(f) {
      for (let i = 0; i < 6; i++) f.put('kb_squid', f.at + i * 60 + hash(i) * 30, -(120 + hash(i * 3) * 130), { y: -0.55, rot: f.heading(f.at) + hash(i * 5) * 3 });
    },
    pier(f) {
      f.build((b) => {
        const r = kit.rng(576);
        for (let z = 0; z < 48; z += 3) { b.box(-1.6, -0.1, -z - 3, 1.6, 0.1, -z, 'wood#9a7c58', { bottom: true }); for (const x of [-1.45, 1.45]) b.beam(V(x, -4, -z), V(x, 0.05, -z), 0.18, 'wood#6a5440'); }
        for (let z = 6; z < 46; z += 13) { b.beam(V(1.45, 0, -z), V(1.45, 2.6, -z), 0.08, 'wood#6a5440'); ball(b, 1.45, 2.7, -z, 0.16, { l: 'paint', c: '#ffdc90', glow: 2.8 }, { seg: 7, steps: 4 }); }
        tourists(b, r, 3, -1, 1, -20, { dz: 18, y: 0.1, ry: 0 });
      }, f.at, -30, { face: 'road', y: 0.75 });
      for (const [i, ds] of [-7, -4, 5, 9].entries()) f.put(i % 2 ? 'kb_boat2' : 'kb_boat', f.at + ds, -(62 + (i % 2) * 9), { y: -0.38, rot: f.heading(f.at) + Math.PI + (ds > 0 ? 0.12 : -0.12) });
    },
  };
  P.add('kayak', (b) => {
    const r = kit.rng(577);
    b.hull(0, 0, 0, 3.2, 0.8, 0.22, 'paint#f4a01c', { sheer: 0.18, rim: 'paint#e8e4d8' });
    person(b, r, -0.2, -0.22, 0, { pose: 'sit', arms: 'hold', top: '#e8502c', hat: 'brim' }, Math.PI / 2);
    b.beam(V(0.2, 0.85, -1.1), V(0.2, 0.65, 1.1), 0.035, 'metal#22242a');
    for (const s of [-1, 1]) b.box(0.05, 0.6 + s * 0.1 - 0.12, s * 1.1 - 0.18, 0.35, 0.6 + s * 0.1 + 0.12, s * 1.1 + 0.18, 'paint#1c6ab0');
  });

  return {
    parts: P.parts, populate, events,
    backdrop(b) {
      // a sea horizon of limestone on the left, the forested range and its peaks inland
      const isles = karstField(520, 130, 230, 51, 0.34);
      b.range({ r0: 950, r1: 2600, na: 300, nr: 44, height: (x, z, th) => (1 - b.inland(th)) * isles(x, z) },
        { rock: '#c4b498', veg: '#2e5a2a', vegLine: 260, vegAmt: 0.85, haze: 0.5, bump: 0.6, mist: 0.6 }, -26);
      const peaks = karstField(330, 130, 220, 57, 0.55);
      b.range({ r0: 900, r1: 2100, na: 260, nr: 40, height: (x, z, th, t) => b.inland(th) * (peaks(x, z) + b.crest(t, x, z) * 40) },
        { rock: '#a8987e', veg: '#2c521f', vegLine: 300, vegAmt: 0.95, haze: 0.42, bump: 0.8 }, -24);
    },
  };
}

const KRABI = {
  id: 'th-krabi',
  country: 'Thái Lan', name: 'Krabi', flag: '🇹🇭', continent: 'asia', leftHand: true,
  blurb: 'Biển Andaman mùa khô: thuyền đuôi dài, núi đá vôi mọc từ biển, rừng cao su, làng chài và chợ đêm',
  kind: ['coast', 'island', 'tropical'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 3.3, shoulder: 0.7, surface: 'asphalt', bend: 0.7, height: () => KB_ROAD, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#12808c', mix: 0.82, waves: 0.55 },
  times: { sunset: 5, day: 4, dawn: 2, night: 2 },
  weather: { clear: 8, overcast: 1.2, rain: 0.6, storm: 0.2, snow: 0, fog: 0.2 },
  air: { tint: '#bcd8e8', mix: 0.1, near: 400, far: 2600 },
  life: [],
  traffic: {
    density: 0.5,
    mix: { sedan: 2, suv: 2, pickup: 4, van: 1.6, scooter: 6, bicycle: 0.4 },
    local: [
      { id: 'songthaew', part: 'kb_songthaew', kmh: 40, share: 0.8, reason: 'Songthaew là xe khách quen thuộc ở Krabi' },
      { id: 'sidecar', part: 'kb_sidecar', kmh: 24, share: 0.5, reason: 'Xe máy kéo quầy trái cây bán dọc đường' },
    ],
  },
  people: {
    density: 0.45,
    dress: ['áo thun quần short đi biển', 'váy sarong', 'nón lá cọ của người cạo mủ', 'khăn trùm đầu của phụ nữ làng chài Hồi giáo'],
    activities: ['đi thuyền đuôi dài', 'mát-xa bên biển', 'chèo kayak rừng ngập mặn', 'leo vách đá', 'cạo mủ cao su', 'ăn chợ đêm'],
  },
  signs: { style: 'vienna', name: 'อ่าวนาง', alt: 'Ao Nang · Krabi' },
  authentic: {
    longtailbeach: 'Thuyền đuôi dài buộc vải ba màu ở mũi, kéo lên bãi Ao Nang',
    fruitcart: 'Xe máy kéo quầy dừa, dứa bán ven biển',
    massage: 'Lều mát-xa kiểu Thái bên bãi biển',
    longtails: 'Thuyền đuôi dài đưa khách ra đảo',
    beachsign: 'Bãi Ao Nang với ghế dù dưới rặng phi lao',
    spirithouse: 'Miếu thờ thần đất (san phra phum) trước nhà, treo vòng cúc vạn thọ',
    rubberyard: 'Phơi tấm cao su thô, nghề chính của miền nam Thái',
    tapper: 'Thợ cạo mủ đeo đèn đội đầu làm việc lúc mát trời',
    watgate: 'Chùa Thái mái ngói nhiều tầng, chofa dát vàng và sư khất sĩ',
    pineapplefield: 'Ruộng dứa miền nam',
    boardwalk: 'Cầu gỗ trong rừng ngập mặn Krabi',
    kayaks: 'Chèo kayak luồn trong rừng ngập mặn và hang đá',
    stiltvillage: 'Làng chài Hồi giáo dựng trên cọc kiểu Koh Panyee, có thánh đường',
    fishfarm: 'Lồng bè nuôi cá trên vịnh',
    egrets: 'Cò trắng kiếm ăn trên bãi bùn',
    monkeys: 'Khỉ đuôi dài ở chân núi đá vôi',
    climbers: 'Vách đá Railay nổi tiếng với dân leo núi',
    hillshrine: 'Chùa trên đỉnh núi đá với tượng Phật vàng (như Wat Tham Suea)',
    market: 'Chợ đêm Krabi với các quầy món Thái',
    roti: 'Xe bánh roti chiên, món đêm miền nam',
    fireshow: 'Múa lửa trên bãi biển sau khi trời tối',
    squidboats: 'Thuyền câu mực đèn xanh ngoài khơi Andaman',
    pier: 'Cầu gỗ và bến thuyền đuôi dài',
    birds: 'Đại bàng biển lượn trên vịnh',
  },
  route: {
    length: 6000, limit: 50,
    zones: [{ from: 0, limit: 40 }, { from: 1300, limit: 70 }, { from: 2500, limit: 60 }, { from: 3700, limit: 45 }, { from: 4800, limit: 30 }],
    blend: 100,
    segments: [
      {
        at: 0, id: 'aonang', name: 'Bãi biển Ao Nang', terrain: kbTerrain, ground: KB_BEACH, pavement: 1.6,
        plants: [
          { kind: 'kb_coco0', per100: 9, d: [7, 16], side: 'left', scale: [0.85, 1.15], clear: 1 },
          { kind: 'kb_coco1', per100: 7, d: [8, 18], side: 'left', scale: [0.85, 1.1], clear: 1 },
          { kind: 'kb_casuarina', per100: 6, d: [9, 15], side: 'left', scale: [0.8, 1.1] },
          { kind: 'kb_coco0', per100: 6, d: [7, 40], side: 'right', scale: [0.8, 1.2] },
          { kind: 'kb_jungle', per100: 9, d: [12, 46], side: 'right', scale: [0.7, 1.1] },
          { kind: 'kb_junglefar', per100: 55, d: [40, 140], side: 'right', scale: [0.8, 1.5] },
          { kind: 'kb_banana', per100: 6, d: [7, 18], side: 'right', scale: [0.8, 1.2] },
          { kind: 'kb_bougain', per100: 4, d: [6, 9], scale: [0.7, 1] },
          { kind: 'kb_grass', per100: 90, d: [5.4, 12], scale: [0.7, 1.3] },
        ],
      },
      {
        at: 1300, id: 'rubber', name: 'Rừng cao su', terrain: kbTerrain, ground: KB_EARTH, pavement: 1.2,
        plants: [
          { kind: 'kb_banana', per100: 8, d: [8, 12], scale: [0.8, 1.2] },
          { kind: 'kb_coco0', per100: 4, d: [9, 14], scale: [0.9, 1.2] },
          { kind: 'kb_grass', per100: 110, d: [5.2, 12], scale: [0.8, 1.4] },
          { kind: 'kb_fern', per100: 18, d: [7.5, 12], scale: [0.6, 1] },
          { kind: 'kb_junglefar', per100: 60, d: [46, 150], scale: [0.8, 1.5] },
        ],
      },
      {
        at: 2500, id: 'mangrove', name: 'Rừng ngập mặn', terrain: kbTerrain, ground: KB_MUD, pavement: 1.0,
        plants: [
          { kind: 'kb_mangrove', per100: 30, d: [11, 24], side: 'right', scale: [0.8, 1.2], y: 'water', wet: true },
          { kind: 'kb_mangrove', per100: 9, d: [11, 30], side: 'left', scale: [0.6, 1], y: 'water', wet: true },
          { kind: 'kb_mangrovefar', per100: 80, d: [24, 90], side: 'right', scale: [0.9, 1.5], y: 'water', wet: true },
          { kind: 'kb_mangrovefar', per100: 14, d: [95, 150], side: 'left', scale: [1, 1.6], y: 'water', wet: true },
          { kind: 'kb_grass', per100: 80, d: [5, 10], scale: [0.8, 1.5] },
          { kind: 'kb_fern', per100: 10, d: [6.5, 10], scale: [0.5, 0.9] },
        ],
      },
      {
        at: 3700, id: 'cliffs', name: 'Vách đá vôi Railay', terrain: kbTerrain, ground: KB_BEACH, pavement: 1.6,
        plants: [
          { kind: 'kb_coco1', per100: 8, d: [8, 18], side: 'left', scale: [0.85, 1.15] },
          { kind: 'kb_casuarina', per100: 5, d: [9, 15], side: 'left', scale: [0.8, 1.1] },
          { kind: 'kb_jungle', per100: 16, d: [8, 24], side: 'right', scale: [0.6, 1.1] },
          { kind: 'kb_fern', per100: 40, d: [6.5, 14], side: 'right', scale: [0.7, 1.4] },
          { kind: 'kb_banana', per100: 6, d: [7, 14], side: 'right', scale: [0.8, 1.2] },
          { kind: 'kb_grass', per100: 90, d: [5.4, 11], scale: [0.7, 1.3] },
        ],
      },
      {
        at: 4800, id: 'town', name: 'Chợ đêm Krabi', terrain: kbTerrain, ground: KB_TOWN, pavement: 2.4,
        plants: [
          { kind: 'kb_coco0', per100: 8, d: [9, 17], side: 'left', scale: [0.85, 1.2] },
          { kind: 'kb_coco1', per100: 4, d: [9, 17], side: 'left', scale: [0.85, 1.1] },
          { kind: 'kb_bougain', per100: 5, d: [6.6, 7.4], side: 'left', scale: [0.6, 0.9] },
          { kind: 'kb_jungle', per100: 8, d: [22, 46], side: 'right', scale: [0.8, 1.1] },
          { kind: 'kb_junglefar', per100: 35, d: [46, 140], side: 'right', scale: [0.8, 1.4] },
        ],
      },
    ],
    events: [
      { at: 90, span: 36, kind: 'longtailbeach', name: 'Thuyền đuôi dài trên bãi', clear: [-44, -28] },
      { at: 260, span: 8, kind: 'fruitcart', name: 'Xe dừa tươi', clear: [-10, -4] },
      { at: 420, span: 18, kind: 'massage', name: 'Lều mát-xa bên biển' },
      { at: 620, span: 180, kind: 'longtails', name: 'Thuyền ra đảo' },
      { at: 820, span: 50, kind: 'beachsign', name: 'Bãi Ao Nang', clear: [-30, -20] },
      { at: 1080, span: 8, kind: 'spirithouse', name: 'Miếu thần đất', clear: [4, 9] },
      { at: 1240, kind: 'birds', name: 'Đại bàng biển', params: { d: -60, count: 7, height: 30, size: 1.5, color: '#6a4a34' } },
      { at: 1450, span: 14, kind: 'rubberyard', name: 'Phơi mủ cao su' },
      { at: 1660, span: 44, kind: 'tapper', name: 'Thợ cạo mủ' },
      { at: 1900, span: 30, kind: 'watgate', name: 'Ngôi chùa bên đường', lead: 700 },
      { at: 2130, span: 56, kind: 'pineapplefield', name: 'Ruộng dứa' },
      { at: 2340, span: 8, kind: 'spirithouse', name: 'Bàn thờ cuối rừng', clear: [4, 9] },
      { at: 2580, span: 48, kind: 'boardwalk', name: 'Cầu gỗ rừng đước' },
      { at: 2790, span: 30, kind: 'kayaks', name: 'Chèo kayak' },
      { at: 3030, span: 60, kind: 'stiltvillage', name: 'Làng chài trên cọc', lead: 800, trail: 220 },
      { at: 3260, span: 24, kind: 'fishfarm', name: 'Bè cá' },
      { at: 3470, span: 40, kind: 'egrets', name: 'Đàn cò trắng' },
      { at: 3640, kind: 'birds', name: 'Chim về tổ', params: { d: -40, count: 16, height: 18, size: 0.8, color: '#f4f0e8' } },
      { at: 3860, span: 24, kind: 'monkeys', name: 'Đàn khỉ chân núi' },
      { at: 4060, span: 20, kind: 'climbers', name: 'Vách leo Railay', lead: 700 },
      { at: 4260, span: 36, kind: 'longtailbeach', name: 'Bãi thuyền dưới vách', clear: [-44, -28] },
      { at: 4520, span: 40, kind: 'hillshrine', name: 'Chùa trên đỉnh núi', lead: 1100, trail: 300 },
      { at: 4740, span: 180, kind: 'longtails', name: 'Hoàng hôn trên vịnh' },
      { at: 4940, span: 38, kind: 'market', name: 'Chợ đêm' },
      { at: 5130, span: 24, kind: 'roti', name: 'Hàng roti', clear: [-12, -4] },
      { at: 5300, span: 24, kind: 'fireshow', name: 'Múa lửa trên cát', clear: [-32, -18] },
      { at: 5500, span: 30, kind: 'pier', name: 'Bến thuyền đuôi dài' },
      { at: 5640, span: 300, kind: 'squidboats', name: 'Đèn câu mực' },
      { at: 5800, span: 38, kind: 'market', name: 'Phố ăn đêm' },
    ],
  },
  init: krabiInit,
};
