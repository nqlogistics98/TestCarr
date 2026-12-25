
/* ################################ BANGKOK: mùa mát, Yaowarat - Hoàng Cung - sông Chao Phraya ################################ */
const BK_ROAD = 2.5;
const bkCity = flat({ drop: 0.1, rough: 0.02 });
// the Chao Phraya beside the road on the left: embankment, wide brown water, the far bank
const bkRiver = (s, a, ry, level) => {
  const open = smooth(3660, 3740, s) * (1 - smooth(4820, 4900, s));
  const y = a < 24 ? ry - 0.1 : a < 29 ? lerp(ry - 0.1, level - 3, smooth(24, 29, a)) : a < 215 ? level - 3 : lerp(level - 3, level + 1.6, smooth(215, 232, a));
  return lerp(ry - 0.1, y, open);
};
const BK_GROUND = { pave: ['paving', [0.86, 0.8, 0.72]], verge: ['paving', [0.78, 0.74, 0.68]], land: ['paving', [0.62, 0.6, 0.56]], shore: ['soil', [0.5, 0.44, 0.34]] };
const BK_LAWN = { ...BK_GROUND, at: (s, d) => (d > 17 && d < 90 ? ['meadow', [0.72, 1.0, 0.46]] : d < -13 && d > -120 ? ['meadow', [0.8, 0.98, 0.44]] : null) };
const BK_GOLD = { l: 'metal', c: '#f0c040', glow: 0.5 };
const BK_MARIGOLD = ['fabric#f89a14', 'fabric#f8c81e', 'fabric#e87a0c'];

// Chinatown shophouse: narrow floors, shutters, and signs that lean out over the road
function bkShop(b, rnd, v, shop, blade) {
  const w = [8, 10, 7][v], d = 8, floors = [3, 2, 4][v], h = 3.6 + floors * 3.0;
  const wall = ['plaster#e4d4b0', 'plaster#c8d8c8', 'plaster#e0c0a8'][v];
  b.box(-w / 2, -1.5, -d / 2, w / 2, 0.15, d / 2 + 0.1, 'stone#8d867a');
  shopfront(b, -w / 2, w / 2, 0.15, d / 2, 3.45, { bays: 3, wall, frame: 'wood#3a2418' });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.6, z: d / 2, floors, fh: 3, bays: Math.round(w / 2.3), wall, win: v === 2 ? 'window' : 'shutters#3a7a68', ww: 0.66, wh: 0.66, frame: 'wood#e8e0cc' });
  sidesAndBack(b, w, d, h, wall, { y0: 0 });
  flatRoof(b, w, d, h, wall);
  b.quad(V(-w / 2, 3.15, d / 2 + 1.5), V(w / 2, 3.15, d / 2 + 1.5), V(w / 2, 3.6, d / 2), V(-w / 2, 3.6, d / 2), `fabric${pick(rnd, ['#a8241a', '#1c5a48', '#c8861a'])}`, { double: true });
  if (shop) b.sign(shop, 0, 3.95, d / 2 + 0.16, { width: Math.min(w - 0.6, 5.4), back: false });
  if (blade) for (const [x, y, k] of [[-w / 2 + 0.3, 6.2, 1.5], [w / 2 - 0.3, 7.8, 1.15]]) {
    b.beam(V(x, y + 1.6, d / 2), V(x, y + 1.6, d / 2 + 2.4), 0.06, 'metal#3a3c40');
    b.at(x, 0, d / 2 + 1.55, Math.PI / 2, () => { b.sign(blade, 0, y, 0.05, { width: blade.w * k, back: false }); b.at(0, 0, 0, Math.PI, () => b.sign(blade, 0, y, 0.05, { width: blade.w * k, back: false })); });
  }
}
// the arch of Chinatown: red pillars, two yellow tiled roofs and a gilded board
function bkChinaGate(b, plate) {
  for (const x of [-9.6, 9.6]) {
    b.box(x - 1.1, -0.6, -1.1, x + 1.1, 1.2, 1.1, 'stone#e0dace');
    b.cyl(x, 1.2, 0, 0.62, 0.55, 7.4, 'paint#b81c14', { seg: 14 });
  }
  b.box(-10.6, 7.2, -0.5, 10.6, 8.1, 0.5, 'paint#b81c14', { bottom: true });
  brackets(b, -10, 10, 8.1, 0, { step: 1.1, wood: 'wood#1c6a58', cap: 'wood#e8c040' });
  b.box(-5.4, 8.6, -0.35, 5.4, 10.4, 0.35, 'paint#b81c14', { bottom: true });
  b.sign(plate, 0, 9.5, 0.38, { width: plate.w, back: false }).at(0, 0, 0, Math.PI, () => b.sign(plate, 0, 9.5, 0.38, { width: plate.w, back: false }));
  eastRoof(b, 0, 11.0, 0, 12, 3.2, 1.8, { tile: 'tile#e8b41c', over: 1.2, lift: 0.9, rafters: 'wood#1c6a58' });
  for (const x of [-9.6, 9.6]) eastRoof(b, x, 9.3, 0, 3.4, 2.4, 1.1, { tile: 'tile#e8b41c', over: 0.9, lift: 0.6, rafters: 'wood#1c6a58', ends: false });
}
// Sao Chingcha, the Giant Swing: two teak posts 21 m high, red, with a carved crown beam
function bkSwing(b) {
  b.box(-6.5, -0.5, -4, 6.5, 0.7, 4, 'stone#e4dece').box(-5.6, 0.7, -3.2, 5.6, 1.2, 3.2, 'stone#d8d2c2');
  const red = { l: 'paint', c: '#c8281a', glow: 0.3 };
  for (const s of [-1, 1]) {
    limb(b, V(s * 3.4, 1.2, 0), V(s * 2.5, 21, 0), 0.5, 0.34, red, 12);
    for (const z of [-1, 1]) limb(b, V(s * 3.5, 1.2, z * 2.2), V(s * 3.1, 8, 0), 0.24, 0.2, red, 8);
    b.box(s * 3.3 - 0.6, 1.2, -0.6, s * 3.3 + 0.6, 2.0, 0.6, 'stone#c8c2b4');
  }
  for (const y of [17.6, 19.6]) b.box(-3.3, y, -0.2, 3.3, y + 0.55, 0.2, red, { bottom: true });
  // the carved and gilded crown across the top
  for (let i = 0; i <= 16; i++) {
    const u = i / 16 - 0.5, y = 21.2 + 1.6 * (1 - 4 * u * u);
    b.box(u * 6.8 - 0.24, 21, -0.18, u * 6.8 + 0.24, y, 0.18, red, { bottom: true });
    b.cyl(u * 6.8, y, 0, 0.1, 0.01, 0.7, BK_GOLD, { seg: 6 });
  }
  b.box(-3.5, 20.7, -0.26, 3.5, 21.1, 0.26, BK_GOLD, { bottom: true });
}
// 12 m of the Grand Palace wall: white, with its bai sema crenels
function bkPalaceWall(b) {
  const white = { l: 'plaster', c: '#fbf8ee', glow: 0.42 };
  b.box(-6.02, -1.5, -0.45, 6.02, 0.5, 0.45, 'stone#d4cebe');
  b.box(-6.02, 0.5, -0.36, 6.02, 3.9, 0.36, white);
  b.box(-6.02, 3.9, -0.45, 6.02, 4.15, 0.45, white);
  for (let x = -5.5; x < 6; x += 1.1) b.lathe(x, 4.15, 0, [[0.34, 0], [0.4, 0.22], [0.3, 0.55], [0.08, 0.85], [0.02, 1.0]], white, { seg: 4, flat: true });
}
// a gilded bell-shaped chedi on its stepped base
function bkChedi(b, gold = BK_GOLD) {
  for (const [w, y0, y1] of [[13, -0.5, 1.6], [11, 1.6, 3.0], [9.4, 3.0, 4.2]]) b.box(-w / 2, y0, -w / 2, w / 2, y1, w / 2, { l: 'stone', c: '#e8e0cc', glow: 0.2 });
  b.lathe(0, 4.2, 0, [[4.3, 0], [4.3, 0.6], [3.9, 0.7], [3.9, 1.4], [3.5, 1.5], [3.5, 2.2], [3.1, 2.4], [3.45, 4.0], [3.1, 6.2], [2.1, 8.0], [1.2, 9.0]], gold, { seg: 24 });
  b.box(-1.35, 13.2, -1.35, 1.35, 14.4, 1.35, gold);
  b.lathe(0, 14.4, 0, [[0.95, 0], [1.0, 0.3], [0.72, 0.6], [0.8, 0.9], [0.55, 1.2], [0.62, 1.5], [0.4, 1.8], [0.46, 2.1], [0.28, 2.4], [0.32, 2.7], [0.16, 3.0], [0.14, 5.0], [0.3, 5.3], [0.02, 6.8]], gold, { seg: 14 });
}
// a prang: the Khmer-derived corn-cob tower of Thai temples
function bkPrang(b, x, z, h, r) {
  const stucco = { l: 'mosaic', c: '#f4ecd8', glow: 0.55 }, band = { l: 'mosaic', c: '#8ab8b0', glow: 0.5 }, rose = { l: 'mosaic', c: '#e8a878', glow: 0.5 };
  // the stepped terraces
  let y = 0, w = r * 2.6;
  for (let i = 0; i < 4; i++) {
    b.box(x - w / 2, y - (i ? 0 : 1), z - w / 2, x + w / 2, y + h * 0.07, z + w / 2, stucco);
    b.box(x - w / 2 - 0.2, y + h * 0.07, z - w / 2 - 0.2, x + w / 2 + 0.2, y + h * 0.078, z + w / 2 + 0.2, i % 2 ? rose : band);
    for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) {
      b.cyl(x + (k * w) / 5.4, y + h * 0.078, z + (s * w) / 2, r * 0.04, r * 0.01, h * 0.035, stucco, { seg: 6 });
      b.cyl(x + (s * w) / 2, y + h * 0.078, z + (k * w) / 5.4, r * 0.04, r * 0.01, h * 0.035, stucco, { seg: 6 });
    }
    y += h * 0.078; w *= 0.82;
  }
  // the ribbed cob, narrowing in rings
  const rings = 11;
  for (let i = 0; i < rings; i++) {
    const t = i / rings, rr_ = r * 0.72 * (1 - 0.5 * t * t) * (i < 2 ? 1.06 : 1), hh = (h * 0.56) / rings;
    b.lathe(x, y, z, [[rr_ * 1.04, 0], [rr_ * 0.96, hh * 0.22], [rr_ * 0.9, hh * 0.9], [rr_ * 1.08, hh]], i % 3 === 1 ? band : i % 3 === 2 ? rose : stucco, { seg: 16, flat: true });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; b.cyl(x + Math.cos(a) * rr_ * 1.06, y + hh * 0.9, z + Math.sin(a) * rr_ * 1.06, r * 0.045, r * 0.008, hh * 0.7, stucco, { seg: 5 }); }
    y += hh;
  }
  b.lathe(x, y, z, [[r * 0.36, 0], [r * 0.3, h * 0.04], [r * 0.14, h * 0.07], [r * 0.02, h * 0.09]], stucco, { seg: 14 });
  y += h * 0.085;
  b.cyl(x, y, z, r * 0.02, r * 0.01, h * 0.07, BK_GOLD, { seg: 6 });
  for (const s of [-1, 1]) tube(b, [V(x, y + h * 0.015, z), V(x + s * r * 0.11, y + h * 0.03, z), V(x + s * r * 0.08, y + h * 0.065, z)], r * 0.018, r * 0.004, BK_GOLD, 5);
}
// Wat Arun, the Temple of Dawn: the great prang and its four companions
function bkWatArun(b) {
  b.box(-30, -4, -30, 30, 0.4, 30, 'stone#d8d2c2');
  bkPrang(b, 0, 0, 74, 11);
  for (const x of [-20, 20]) for (const z of [-20, 20]) bkPrang(b, x, z, 32, 4.4);
}
// a yaksha, the giant who guards a temple gate
function bkYaksha(b, skin = '#2e8a54') {
  const gold = BK_GOLD, face = `paint${skin}`, armour = { l: 'mosaic', c: '#b83a2a', glow: 0.3 }, pants = { l: 'mosaic', c: '#2a5a9a', glow: 0.3 };
  b.box(-1.0, -0.5, -0.8, 1.0, 0.8, 0.8, 'stone#e8e2d2');
  for (const s of [-1, 1]) {
    tube(b, [V(s * 0.28, 2.6, 0), V(s * 0.55, 1.85, 0.12), V(s * 0.52, 0.85, 0)], 0.3, 0.19, pants, 9);
    b.box(s * 0.52 - 0.2, 0.8, -0.2, s * 0.52 + 0.2, 1.02, 0.42, gold);
    tube(b, [V(s * 0.66, 3.85, 0), V(s * 0.95, 3.2, 0.25), V(s * 0.24, 2.95, 0.62)], 0.22, 0.14, face, 8);
    ball(b, s * 0.68, 3.92, 0, 0.3, gold, { seg: 9, steps: 5 });
    tube(b, [V(s * 0.68, 3.95, 0), V(s * 1.05, 4.2, 0), V(s * 1.16, 4.55, 0)], 0.12, 0.01, gold, 6);
  }
  limb(b, V(0, 2.45, 0), V(0, 3.2, 0), 0.5, 0.42, armour, 12);
  limb(b, V(0, 3.2, 0), V(0, 4.0, 0), 0.42, 0.62, armour, 12);
  b.lathe(0, 2.45, 0, [[0.56, 0], [0.58, 0.2], [0.5, 0.3]], gold, { seg: 14 });
  b.cyl(0, 1.3, 0.55, 0.06, 0.07, 1.7, gold, { seg: 8 });
  b.lathe(0, 0.82, 0.55, [[0.02, 0], [0.22, 0.2], [0.2, 0.55], [0.07, 0.7]], gold, { seg: 10 });
  ball(b, 0, 4.5, 0.04, 0.4, face, { seg: 12, steps: 8 });
  for (const s of [-1, 1]) {
    ball(b, s * 0.16, 4.58, 0.37, 0.085, 'paint#f4f0e4', { seg: 7, steps: 4 });
    ball(b, s * 0.16, 4.58, 0.44, 0.038, 'paint#141414', { seg: 5, steps: 3 });
    limb(b, V(s * 0.13, 4.3, 0.36), V(s * 0.16, 4.45, 0.46), 0.035, 0.006, 'paint#f4f0e4', 5);
    ball(b, s * 0.42, 4.5, 0, 0.1, gold, { seg: 7, steps: 4 });
  }
  b.box(-0.18, 4.26, 0.3, 0.18, 4.33, 0.41, 'paint#a81c14');
  b.lathe(0, 4.82, 0, [[0.42, 0], [0.46, 0.12], [0.32, 0.22], [0.36, 0.34], [0.22, 0.46], [0.25, 0.58], [0.12, 0.72], [0.14, 0.84], [0.04, 1.2], [0.005, 1.55]], gold, { seg: 14 });
}
// a street shrine heaped with marigolds, incense smoking
function bkShrine(b, rnd) {
  b.box(-1.8, -0.4, -1.8, 1.8, 0.4, 1.8, 'marble');
  for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) b.cyl(x, 0.4, z, 0.09, 0.09, 2.3, BK_GOLD, { seg: 8 });
  kbTierSmall(b, 2.7, 2.4, 2.4, 0.9); kbTierSmall(b, 3.25, 1.6, 1.8, 0.85); kbTierSmall(b, 3.8, 0.9, 1.2, 0.8);
  b.lathe(0, 0.4, 0, [[0.6, 0], [0.55, 0.25], [0.3, 0.35], [0.36, 1.0], [0.18, 1.45], [0.02, 1.9]], BK_GOLD, { seg: 14 });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => {
    for (let i = 0; i < 26; i++) { const u = i / 25, x = -0.9 + 1.8 * u; ball(b, x, 1.0 - 0.3 * Math.sin(u * Math.PI), 0.98, 0.075, i % 5 === 0 ? 'fabric#f8f4e8' : pick(rnd, BK_MARIGOLD), { seg: 5, steps: 3 }); }
  });
  b.box(-0.7, 0.4, 1.25, 0.7, 0.66, 1.6, 'metal#c8a860');
  for (let i = 0; i < 18; i++) { const x = -0.6 + rnd() * 1.2; b.beam(V(x, 0.66, 1.42), V(x + (rnd() - 0.5) * 0.1, 1.0 + rnd() * 0.14, 1.42), 0.008, 'wood#8a3a2a'); ball(b, x, 1.04, 1.42, 0.018, { l: 'paint', c: '#ff8a2a', glow: 3 }, { seg: 4, steps: 2 }); }
}
function bkTuktuk(b, rnd, { body = '#1c4a9a', roof = '#f4c41e', rider = true } = {}) {
  const paint = { l: 'paint', c: body, rough: 0.3 };
  wheelAt(b, 0, -1.2, 0.28, { w: 0.13 }); for (const s of [-1, 1]) wheelAt(b, s * 0.66, 0.75, 0.28, { w: 0.15 });
  limb(b, V(0, 0.45, -1.2), V(0, 1.0, -0.95), 0.16, 0.12, paint, 8);
  b.box(-0.55, 0.36, -0.9, 0.55, 0.52, 1.2, paint, { bottom: true });
  b.box(-0.62, 0.52, 0.45, 0.62, 0.95, 1.2, paint);
  for (const s of [-1, 1]) b.box(s * 0.62 - 0.05, 0.52, -0.1, s * 0.62 + 0.05, 0.86, 1.2, paint);
  b.box(-0.55, 0.72, 0.62, 0.55, 0.86, 1.02, 'fabric#c8241a');
  b.box(-0.55, 0.86, 0.98, 0.55, 1.3, 1.14, 'fabric#c8241a');
  for (const [x, z] of [[-0.6, -0.55], [0.6, -0.55], [-0.6, 1.16], [0.6, 1.16]]) b.beam(V(x, 0.52, z), V(x, 1.78, z), 0.045, 'metal#c8ccd0');
  b.hip(0, 1.78, 0.3, 1.36, 1.95, 0.2, { l: 'fabric', c: roof }, { over: 0.06, lift: 0, sag: 0 });
  b.box(-0.72, 1.7, -0.72, 0.72, 1.8, 1.32, { l: 'paint', c: body });
  b.beam(V(-0.6, 1.5, -0.6), V(0.6, 1.5, -0.6), 0.03, 'metal#c8ccd0');
  b.quad(V(-0.55, 1.0, -0.8), V(0.55, 1.0, -0.8), V(0.55, 1.6, -0.62), V(-0.55, 1.6, -0.62), 'glass#8ab4c8', { double: true });
  b.box(-0.1, 0.92, -1.3, 0.1, 1.06, -1.2, { l: 'glass', c: '#fff4d8', glow: 2 });
  for (const x of [-0.5, 0.5]) b.box(x - 0.09, 0.62, 1.2, x + 0.09, 0.76, 1.24, { l: 'paint', c: '#d8201a', glow: 1.6 });
  for (let x = -0.55; x <= 0.56; x += 0.22) ball(b, x, 1.68, -0.73, 0.035, { l: 'paint', c: '#7affb0', glow: 3 }, { seg: 4, steps: 2 });
  if (rider) {
    person(b, rnd, 0, 0.14, -0.35, { pose: 'sit', arms: 'out', top: '#e8842a', k: 0.92 }, Math.PI);
    person(b, rnd, -0.24, 0.42, 0.8, { pose: 'sit', k: 0.88 }, Math.PI);
  }
}
function bkExpressBoat(b, rnd, flag) {
  b.hull(0, 0, 0, 22, 4.2, 1.3, 'paint#e8e2cc', { sheer: 0.8, rim: `paint${flag}`, deck: 'wood#8a6a48' });
  for (const x of [-7, -3.5, 0, 3.5, 6]) for (const z of [-1.8, 1.8]) b.beam(V(x, 1.3, z), V(x, 3.3, z), 0.07, 'metal#c8ccd0');
  b.gable(-0.5, 3.3, 0, 15, 4.2, 0.55, `metal${flag}`, { over: 0.3 });
  for (let i = 0; i < 12; i++) person(b, rnd, -6 + i * 1.05, 1.25, (i % 2 ? 1 : -1) * (0.6 + rnd() * 0.8), { pose: i % 3 ? 'sit' : 'stand' }, rnd() * 6);
  b.beam(V(9.4, 1.4, 0), V(9.4, 3.6, 0), 0.05, 'metal#c8ccd0');
  b.quad(V(9.4, 2.9, 0), V(8.5, 2.9, 0.1), V(8.5, 3.55, 0.1), V(9.4, 3.55, 0), `fabric${flag}`, { double: true });
}
function bkRiceBarge(b) {
  b.hull(0, 0, 0, 20, 6, 2.0, 'wood#6a3c22', { sheer: 1.1, rim: 'paint#c8961e', deck: 'wood#7a5030' });
  b.gable(-2, 1.9, 0, 12, 5.0, 1.6, 'thatch#b89c5c', { over: 0.25, wall: 'wood#8a5c34' });
  for (const x of [-7.6, 4.2]) b.facade({ x0: x - 0.6, x1: x + 0.6, y0: 1.9, z: 2.5, floors: 1, fh: 1.2, bays: 1, wall: 'wood#8a5c34', win: 'shutters#c8381c', ww: 0.6, wh: 0.6, cornice: false });
}

function bangkokInit(assets, kit) {
  const board = boardMaker(kit), vboard = vertical(kit);
  const P = partsFor(kit, 'bk');
  const shops = [
    board('和成興大金行', { w: 5.2, h: 0.85, bg: '#a81410', fg: '#ffd84a', lit: 0.95 }),
    board('ห้างทอง · 金行', { w: 5.2, h: 0.85, bg: '#c81a14', fg: '#ffe27a', lit: 0.95 }),
    board('燕窩 รังนก', { w: 5.2, h: 0.85, bg: '#14503a', fg: '#ffe9a0', lit: 0.9 }),
    board('ก๋วยจั๊บ · 粿汁', { w: 5.2, h: 0.85, bg: '#7a1c0c', fg: '#ffffff', lit: 0.85 }),
    board('茶行 · ร้านชา', { w: 5.2, h: 0.85, bg: '#3a2414', fg: '#f4e4c0', lit: 0.7 }),
    board('ร้านยาจีน · 藥行', { w: 5.2, h: 0.85, bg: '#e8dcc0', fg: '#8a1410', lit: 0.6 }),
  ];
  const blades = [vboard('金行', { w: 0.9, step: 0.8, bg: '#b81410' }), vboard('燕窩', { w: 0.9, step: 0.8, bg: '#c8641a' }), vboard('海鮮酒樓', { w: 0.8, step: 0.72, bg: '#14503a' }), vboard('大酒店', { w: 0.8, step: 0.75, bg: '#14355a' }), vboard('茶樓', { w: 0.9, step: 0.8, bg: '#7a1456' })];
  const food = [
    board(['ผัดไทย', 'PAD THAI'], { w: 2.2, h: 0.62, bg: '#a81c14' }),
    board(['ซีฟู้ด', '海鮮'], { w: 2.2, h: 0.62, bg: '#14355a' }),
    board(['ข้าวเหนียวมะม่วง', 'MANGO STICKY RICE'], { w: 2.2, h: 0.62, bg: '#c8861a', fg: '#2a1404' }),
    board(['บะหมี่เกี๊ยว', '雲吞麵'], { w: 2.2, h: 0.62, bg: '#1c5a30' }),
    board(['น้ำทับทิม', 'POMEGRANATE'], { w: 2.2, h: 0.62, bg: '#8a1a2a' }),
  ];
  const names = {
    gate: board('聖壽無疆', { w: 7, h: 1.3, bg: '#8a120c', fg: '#f4cc50', size: 0.9, lit: 0.8 }),
    pier: board(['ท่าเตียน', 'THA TIEN PIER'], { w: 3.4, h: 1.0, bg: '#14355a', fg: '#ffffff', lit: 0.7 }),
    flowers: board(['ปากคลองตลาด', 'FLOWER MARKET'], { w: 4.4, h: 1.1, bg: '#7a1456', fg: '#ffe6a8', lit: 0.85 }),
    street: board(['ถนนเยาวราช', 'Yaowarat Rd. · 耀華力路'], { w: 3.2, h: 0.95, bg: '#14503a', fg: '#ffffff', lit: 0.4 }),
  };

  for (let v = 0; v < 3; v++) P.add(`shop${v}`, (b) => bkShop(b, kit.rng(601 + v), v, shops[v], blades[v]));
  for (let v = 0; v < 3; v++) P.add(`shopb${v}`, (b) => bkShop(b, kit.rng(605 + v), v, shops[v + 3], blades[(v + 3) % 5]));
  for (let v = 0; v < 3; v++) P.add(`old${v}`, (b) => bkShop(b, kit.rng(610 + v), v, null, null));
  P.lod('tamarind', (b, far) => broadTree(b, kit.rng(620), { h: 8, r: 3.6, tones: ['leaf#6a9a38', 'leaf#4a7a2c', 'leaf#30561e'], leaf: 0.28, clumps: 7, far }));
  P.lod('raintree', (b, far) => broadTree(b, kit.rng(621), { h: 9.5, r: 5, tones: ['leaf#5e8a30', 'leaf#3e6c24', 'leaf#285018'], squash: 0.45, fork: 0.32, clumps: 8, far }));
  P.add('treefar', (b) => broadTree(b, kit.rng(622), { h: 8, r: 4.2, tones: ['leaf#547e2a', 'leaf#386220', 'leaf#244618'], far: true, fork: 0.25 }), { castShadow: false });
  P.lod('palm', (b, far) => coconut(b, kit.rng(623), { h: 8, lean: 0.8, far }));
  P.small('pot', (b) => {
    b.lathe(0, 0, 0, [[0.28, 0], [0.4, 0.45], [0.36, 0.55]], 'paint#8a5a3a', { seg: 12 });
    leaves(b, kit.rng(624), 0, 0.85, 0, 0.45, 0.4, 0.45, 46, 0.18, ['leaf#5a9a30', 'leaf#3c7624', 'leaf#285418']);
    leaves(b, kit.rng(625), 0, 0.95, 0, 0.45, 0.35, 0.45, 14, 0.1, ['fabric#e8308a', 'fabric#e8308a', 'fabric#e8308a'], { shell: 0.95 });
  });
  P.add('wall', (b) => bkPalaceWall(b));
  P.add('chedi', (b) => bkChedi(b));
  P.add('wat', (b) => kbWat(b));
  P.add('arun', (b) => bkWatArun(b), { castShadow: false });
  P.add('prang', (b) => bkPrang(b, 0, 0, 24, 3.4));
  P.add('yaksha', (b) => bkYaksha(b));
  P.add('yaksha2', (b) => bkYaksha(b, '#e8e4d8'));
  P.add('tuktuk', (b) => bkTuktuk(b, kit.rng(630), {}));
  P.add('tuktuk2', (b) => bkTuktuk(b, kit.rng(631), { body: '#1c7a4a', rider: false }));
  P.add('boat', (b) => bkExpressBoat(b, kit.rng(632), '#f08a1c'));
  P.add('boat2', (b) => bkExpressBoat(b, kit.rng(633), '#e8c81e'));
  P.add('barge', (b) => bkRiceBarge(b));
  P.add('longtail', (b) => kbLongtail(b, kit.rng(634), { canopy: '#c8582c' }));
  P.add('farbank', (b) => {
    // old Thonburi across the river: stilt houses, trees and a few temple roofs
    b.box(-40, -6, -6, 40, 1.7, 4, 'stone#8f887a');
    const r = kit.rng(635);
    for (let x = -36; x <= 36; x += 9) {
      if (r() < 0.55) { b.box(x - 3.6, 1.7, -3, x + 3.6, 4.4, 3, `wood${pick(r, ['#c8b898', '#a88a6a', '#8ab4ac'])}`); b.gable(x, 4.4, 0, 7.2, 6, 1.8, { l: 'metal', c: pick(r, ['#b4502c', '#3a7a9a', '#8a8a86']), rough: 0.5 }, { over: 0.5, wall: 'wood#a88a6a' }); for (const dx of [-2, 0.6]) b.quad(V(x + dx, 2.4, 3.02), V(x + dx + 1.2, 2.4, 3.02), V(x + dx + 1.2, 3.7, 3.02), V(x + dx, 3.7, 3.02), 'window'); }
      else leaves(b, r, x, 4.6, -1, 4.4, 3.2, 3.2, 38, 2.0, ['leaf#547e2a', 'leaf#386220', 'leaf#244618'], { shell: 0.5 });
      ball(b, x + 4, 2.6, 3.6, 0.36, { l: 'paint', c: '#ffd890', glow: 3 }, { seg: 5, steps: 3 });
    }
  });
  for (let v = 0; v < 3; v++) P.add(`tower${v}`, (b) => glassTower(b, [28, 34, 24][v], [26, 24, 24][v], [110, 80, 160][v], { tint: ['#a0c4cc', '#d8c090', '#8aa4c4'][v], steps: [2, 1, 3][v] }));
  P.add('viaduct', (b) => {
    // 24 m of the Skytrain: a single row of concrete piers carrying the deck
    b.box(-1.0, -0.5, -1.4, 1.0, 10.4, 1.4, { l: 'concrete', c: '#c0bcb2', glow: 0.1 });
    b.box(-1.6, 10.4, -4.6, 1.6, 11.6, 4.6, 'concrete#b4b0a6', { bottom: true });
    b.box(-12.05, 11.6, -4.8, 12.05, 12.9, 4.8, { l: 'concrete', c: '#c8c4ba', glow: 0.1 }, { bottom: true });
    for (const z of [-4.7, 4.7]) b.box(-12.05, 12.9, z - 0.15, 12.05, 14.0, z + 0.15, 'concrete#d0ccc2');
    for (const z of [-2.3, 2.3]) for (const dz of [-0.75, 0.75]) b.box(-12, 12.9, z + dz - 0.06, 12, 13.02, z + dz + 0.06, 'metal#6a6e74');
    for (const x of [-6, 6]) b.box(x - 1.4, 11.5, -0.4, x + 1.4, 11.62, 0.4, { l: 'glass', c: '#fff0d0', glow: 2 });
  });
  P.add('train', (b) => {
    // one car of the elevated train, plain white and blue
    b.box(-1.55, 0.5, -10.6, 1.55, 3.7, 10.6, 'paint#e8e8ea', { bottom: true });
    for (const s of [-1, 1]) {
      b.box(s * 1.56 - 0.01, 1.7, -10.3, s * 1.56 + 0.01, 2.9, 10.3, { l: 'glass', c: '#c8e0f0', glow: 0.9 });
      for (let z = -9; z <= 9; z += 3.6) b.box(s * 1.58 - 0.01, 0.8, z - 0.65, s * 1.58 + 0.01, 2.95, z + 0.65, 'metal#9aa4ae');
      b.box(s * 1.57 - 0.01, 1.3, -10.6, s * 1.57 + 0.01, 1.62, 10.6, 'paint#1c3a7a');
    }
    for (const z of [-7, 7]) b.box(-1.2, 0.05, z - 1.4, 1.2, 0.5, z + 1.4, 'metal#2a2c30');
  });
  P.add('lamp', (b) => {
    b.cyl(0, -0.2, 0, 0.13, 0.08, 8, 'metal#4a5a52', { seg: 8 });
    b.beam(V(0, 7.4, 0), V(0, 8, 1.5), 0.08, 'metal#4a5a52');
    b.box(-0.18, 7.84, 1.35, 0.18, 8.04, 1.95, 'metal#4a5a52').box(-0.14, 7.8, 1.45, 0.14, 7.86, 1.88, { l: 'glass', c: '#ffe8b8', glow: 2.6 });
  });
  P.add('pole', (b) => {
    b.box(-0.16, -0.3, -0.16, 0.16, 9.4, 0.16, 'concrete#c8c4bc');
    for (const y of [8.9, 8.2, 6.4]) b.box(-0.6, y, -0.05, 0.6, y + 0.12, 0.05, 'metal#6a6e74');
    b.box(0.2, 6.6, -0.3, 0.7, 7.5, 0.3, 'paint#8a8e94');
    for (let i = 0; i < 7; i++) { const a = i * 0.9; b.beam(V(Math.cos(a) * 0.5, 6.5, Math.sin(a) * 0.2), V(Math.cos(a + 0.9) * 0.5, 6.5 + Math.sin(a * 3) * 0.2, Math.sin(a + 0.9) * 0.2), 0.035, 'paint#14141a'); }
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, pave = f.half + sg.pavement, y = f.roadY(s);
      // the whitewashed palace wall goes on past the temple
      if (s >= 2840 && s < 3600 && s % 12 === 0 && Math.abs(s - 3130) > 14 && f.free(s, f.half + 8, 0.5)) f.put('bk_wall', s, f.half + 8, { face: 'road', y: f.roadY(s) - 0.1 });
      if (id === 'yaowarat' || id === 'oldtown') {
        if (s % 30 === 4) {
          const d = f.half + 0.7;
          f.put('bk_pole', s, d, { y: y - 0.05 });
          if (s + 30 < f.s0 + f.length) for (let k = 0; k < 7; k++) f.cable([s, d + (k % 3) * 0.4 - 0.4, y + 8.9 - k * 0.38], [s + 30, d + ((k + 1) % 3) * 0.4 - 0.4, y + 8.9 - k * 0.38], { sag: 0.3 + (k % 3) * 0.18, radius: 0.016, color: '#101014' });
        }
        if (s % 9 === 4) for (const side of [-1, 1]) {
          const d = side * (pave + 4.4);
          if (!f.free(s, d, 4.4)) continue;
          const v = (hash(s * 1.7 + side * 3) * 3) | 0, w = [8, 10, 7][v];
          const part = id === 'oldtown' ? `bk_old${v}` : hash(s * 2.1 + side) < 0.5 ? `bk_shop${v}` : `bk_shopb${v}`;
          f.put(part, s, d, { face: 'road', y: y - 0.08, scale: [9.05 / w, id === 'oldtown' ? 0.8 : 0.96 + hash(s + side) * 0.14, 1] });
          f.reserve(s - 4.5, s + 4.5, d - 4, d + 4);
        }
        if (id === 'yaowarat' && s % 44 === 22) f.put(`bk_tower${(hash(s) * 3) | 0}`, s, (hash(s * 7) < 0.5 ? -1 : 1) * (48 + hash(s * 3) * 30), { face: 'road', y: y - 0.2, scale: 0.6 });
      } else if (s % 32 === 12) for (const side of [-1, 1]) {
        if (id === 'sukhumvit' && side < 0) continue;
        f.put('bk_lamp', s, side * (f.half + 0.5), { y: y - 0.05, rot: f.heading(s) - side * Math.PI / 2 });
      }
      if (id === 'river') {
        if (s % 12 === 6 && s > 3740 && s < 4830) f.build((b) => { b.box(-6, -4.5, -0.5, 6, 0.3, 0.5, 'stone#b4aea0'); rail(b, -6, 6, 0, { mat: 'metal#2a3a34', gap: 2, y: 0.3, h: 0.9 }); }, s, -23.6, { face: 'road', y });
        if (s % 80 === 40 && s > 3760 && s < 4800) f.put('bk_farbank', s, -228, { face: 'road', y: -1.5 });
        // the old shop terraces of Rattanakosin face the river, broken by side lanes
        if (s % 9 === 4 && hash(Math.floor(s / 45) * 3.1) > 0.2) { const d = pave + 5; if (f.free(s, d, 3)) { const v = (hash(s * 1.7) * 3) | 0; f.put(`bk_old${v}`, s, d, { face: 'road', y: y - 0.08, scale: [9.05 / [8, 10, 7][v], 0.82, 1] }); } }
        if (s % 34 === 17) { const d = f.half + 24 + hash(s) * 8; if (f.free(s, d, 8)) f.put(`bk_old${(hash(s) * 3) | 0}`, s, d, { face: 'road', y: y - 0.1 }); }
      }
      if (id === 'sukhumvit') {
        if (s % 24 === 12 && s < 5780) f.put('bk_viaduct', s, -(f.half + 5.2), { y: y - 0.05, rot: f.heading(s) - Math.PI / 2 });
        if (s % 30 === 6) for (const side of [-1, 1]) {
          const d = side * (pave + 22 + hash(s + side) * 12);
          if (f.free(s, d, 12)) f.put(`bk_tower${(hash(s * 3 + side) * 3) | 0}`, s, d, { face: 'road', y: y - 0.2, scale: 0.8 });
        }
        if (s % 9 === 4) { const d = pave + 5; if (f.free(s, d, 4)) { const v = (hash(s * 1.7) * 3) | 0; f.put(`bk_old${v}`, s, d, { face: 'road', y: y - 0.08, scale: [9.05 / [8, 10, 7][v], 1, 1] }); } }
      }
    }
  };

  const crowd = (b, r, n, x0, x1, z, o = {}) => { for (let i = 0; i < n; i++) person(b, r, x0 + ((x1 - x0) * (i + r() * 0.6)) / n, o.y || 0, z + (r() - 0.5) * (o.dz ?? 1), { pose: o.pose || (r() < 0.55 ? 'walk' : 'stand'), top: pick(r, ['#f4f0e8', '#2a2c34', '#f4c41e', '#c83a6a', '#8ab4d8', '#3a6a5a']), ...o }, o.ry ?? (r() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (r() - 0.5) * 0.6); };
  const stall = (f, s, d, i) => f.build((b) => {
    const r = kit.rng(660 + i);
    stallFrame(b, r, { cloth: ['#b8241a', '#14505a', '#2a6a1c', '#c8861a', '#7a1456'][i % 5], goods: [['#e8a02a', '#c8541a'], ['#d8c41e', '#6a9a2a'], ['#a8241a', '#e8d4a8']][i % 3], board: food[i % 5] });
    person(b, r, 0.3, 0, -1.0, { arms: 'hold', hat: i % 2 ? 'cap' : undefined });
    crowd(b, r, 2, -1, 1, 1.35, { ry: Math.PI, pose: 'stand' });
    b.cyl(-1.6, 0, 0.2, 0.3, 0.26, 0.5, 'metal#8a8e94', { seg: 10 }); ball(b, -1.6, 0.56, 0.2, 0.2, { l: 'paint', c: '#ffb060', glow: 1.4 }, { seg: 8, steps: 4, sy: 0.3 });
  }, s, d, { face: 'road', y: f.roadY(s) - 0.06 });
  const events = {
    neonrow(f) {
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 3.0, 0), 0.1, 'metal#4a5a52'); b.sign(names.street, 0, 2.95, 0.07, { width: 2.8 }); }, f.at, f.half + 1.2, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      f.build((b) => crowd(b, kit.rng(f.at | 0), 14, -28, 28, 0, { dz: 0.8 }), f.at + 30, f.half + 2.1, { face: 'road', y: f.roadY(f.at + 30) - 0.05 });
      f.build((b) => crowd(b, kit.rng((f.at | 0) + 1), 14, -28, 28, 0, { dz: 0.8 }), f.at + 30, -(f.half + 2.1), { face: 'road', y: f.roadY(f.at + 30) - 0.05 });
    },
    goldshop(f) {
      // the gold dealers' red and gilt fronts
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { const s = f.at + k * 10, d = side * (f.half + 7.6); f.put(`bk_shop${k % 2}`, s, d, { face: 'road', y: f.roadY(s) - 0.08, scale: [1.14, 1, 1] }); f.reserve(s - 5, s + 5, d - 4, d + 4); }
    },
    foodstalls(f) {
      for (let i = 0; i < 6; i++) stall(f, f.at + i * 4.4, f.half + 1.7, i + (f.at | 0));
      for (let i = 0; i < 3; i++) stall(f, f.at + 8 + i * 4.4, -(f.half + 1.7), i + 3 + (f.at | 0));
    },
    chinagate(f) {
      f.put('bk_chinagate', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) });
      f.reserve(f.at - 6, f.at + 6, -14, 14);
    },
    tuktukrank(f) {
      for (let i = 0; i < 6; i++) f.put(i % 2 ? 'bk_tuktuk2' : 'bk_tuktuk', f.at + i * 3.6, -(f.half + 1.1), { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) + Math.PI + 0.2 });
    },
    oldshophouses(f) {
      for (let k = 0; k < 6; k++) { const s = f.at + k * 9, d = -(f.half + 7); f.put(`bk_old${k % 3}`, s, d, { face: 'road', y: f.roadY(s) - 0.08, scale: [1.05, 0.72, 1] }); f.reserve(s - 4.5, s + 4.5, d - 4, d + 4); }
      for (let k = 0; k < 14; k++) f.put('bk_pot', f.at + k * 3.4, -(f.half + 2.4), { y: f.roadY(f.at + k * 3.4) - 0.1, rot: k });
    },
    giantswing(f) {
      // the Giant Swing stands on its island; Wat Suthat's roofs rise behind it
      f.put('bk_swing', f.at, f.half + 14, { y: f.roadY(f.at) - 0.1, rot: f.heading(f.at) - Math.PI / 2 - 0.5 });
      f.put('bk_wat', f.at + 26, f.half + 36, { face: 'road', y: f.roadY(f.at) - 0.1, scale: 1.7 });
      for (let i = 0; i < 6; i++) { const s = f.at - 30 + i * 12; f.put('bk_pot', s, f.half + 5, { y: f.roadY(s) - 0.1, scale: 1.3 }); }
      f.build((b) => crowd(b, kit.rng(670), 9, -9, 9, 0, { dz: 3 }), f.at - 4, f.half + 6.5, { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.reserve(f.at - 34, f.at + 50, f.half + 2, f.half + 58);
    },
    monks(f) {
      // a line of monks walking; they are back in the monastery after dark
      const walk = f.build((b) => {
        const r = kit.rng(671);
        for (let i = 0; i < 5; i++) person(b, r, -5 + i * 1.7, 0, 0, { pose: 'walk', arms: 'hold', top: '#e8701c', skirt: '#d8601a', long: true, hair: '#9a7a5a', sash: '#c8541a', bare: true }, Math.PI / 2);
      }, f.at, -(f.half + 2.2), { face: 'road', y: f.roadY(f.at) - 0.06 });
      return { setNight: (n) => { walk.visible = n < 0.6; } };
    },
    shrine(f) {
      f.put('bk_shrine', f.at, f.half + 6, { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.build((b) => { const r = kit.rng(672); for (let i = 0; i < 6; i++) person(b, r, -2.4 + i * 1.0, 0, (i % 2) * 0.8, { pose: i % 2 ? 'crouch' : 'stand', arms: 'hold' }, Math.PI); }, f.at, f.half + 2.8, { face: 'road', y: f.roadY(f.at) - 0.06 });
      f.reserve(f.at - 5, f.at + 5, f.half + 1, f.half + 9);
    },
    sanamluang(f) {
      for (let k = 0; k < 16; k++) { const s = f.at + k * 9, y = f.roadY(s) - 0.1; f.put('bk_tamarind', s, f.half + 7.5, { y, rot: k, scale: 0.85 }); f.put('bk_tamarind', s, -(f.half + 7.5), { y, rot: k * 2, scale: 0.85 }); }
      f.build((b) => { const r = kit.rng(673); crowd(b, r, 8, -24, 24, 0, { dz: 4 }); for (let i = 0; i < 4; i++) person(b, r, -18 + i * 12, -0.4, 4, { pose: 'sit' }, Math.PI); }, f.at + 60, f.half + 16, { face: 'road', y: f.roadY(f.at + 60) - 0.1 });
    },
    palacewall(f) {
      for (let k = 0; k < 20; k++) { const s = f.at + k * 12; f.put('bk_wall', s, f.half + 8, { face: 'road', y: f.roadY(s) - 0.1 }); }
      for (let k = 0; k < 12; k++) f.put('bk_pot', f.at + 6 + k * 20, f.half + 5.6, { y: f.roadY(f.at + 6 + k * 20) - 0.1, scale: 1.4 });
      f.reserve(f.at - 8, f.at + 240, f.half + 5, f.half + 10);
    },
    watphrakaew(f) {
      // the royal temple seen over the palace wall: layered roofs, golden chedi, prang
      f.put('bk_wat', f.at - 34, f.half + 34, { face: 'road', y: f.roadY(f.at) + 0.6, scale: 1.55 });
      f.put('bk_chedi', f.at + 6, f.half + 32, { y: f.roadY(f.at) + 0.4, scale: 1.45 });
      f.put('bk_wat', f.at + 46, f.half + 40, { face: 'road', y: f.roadY(f.at) + 0.6, scale: 1.25 });
      for (const [ds, d] of [[72, 24], [84, 24], [96, 24]]) f.put('bk_prang', f.at + ds, f.half + d, { y: f.roadY(f.at) - 0.1 });
      f.reserve(f.at - 70, f.at + 110, f.half + 14, f.half + 70);
    },
    yakshagate(f) {
      for (const [ds, part] of [[-6, 'bk_yaksha'], [6, 'bk_yaksha2']]) f.put(part, f.at + ds, f.half + 5.6, { face: 'road', y: f.roadY(f.at) - 0.1, scale: 1.15 });
      f.build((b) => {
        for (const s of [-1, 1]) b.box(s * 3 - 0.55, -0.5, -0.55, s * 3 + 0.55, 5.6, 0.55, 'plaster#fbf8ee');
        b.box(-3.6, 5.6, -0.6, 3.6, 6.2, 0.6, BK_GOLD, { bottom: true });
        b.quad(V(-2.4, 0, -0.1), V(2.4, 0, -0.1), V(2.4, 5.6, -0.1), V(-2.4, 5.6, -0.1), 'door#a81c14');
        kbTier(b, 6.2, 6.4, 1.6, 2.0);
        b.lathe(0, 8.2, 0, [[0.8, 0], [0.7, 0.5], [0.4, 0.8], [0.45, 1.3], [0.2, 1.9], [0.02, 3.2]], BK_GOLD, { seg: 12 });
      }, f.at, f.half + 8, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    goldchedis(f) {
      for (let k = 0; k < 4; k++) { f.put('bk_chedi', f.at + k * 17, f.half + 20, { y: f.roadY(f.at) - 0.1, scale: 0.7 }); }
      for (let k = 0; k < 8; k++) f.put('bk_tamarind', f.at - 10 + k * 11, f.half + 6, { y: f.roadY(f.at) - 0.1, rot: k, scale: 0.6 });
      f.reserve(f.at - 14, f.at + 66, f.half + 4, f.half + 28);
    },
    pier(f) {
      f.build((b) => {
        b.box(-9, -3.5, -5, 9, 0.2, 5, 'wood#8a6a48');
        for (const x of [-8, -2.6, 2.6, 8]) for (const z of [-4.4, 4.4]) b.cyl(x, 0.2, z, 0.14, 0.14, 3.2, 'metal#e4e0d4', { seg: 8 });
        b.gable(0, 3.4, 0, 18, 10, 1.6, { l: 'metal', c: '#a8341c', rough: 0.5 }, { over: 0.4, wall: 'wood#c8a878' });
        b.sign(names.pier, 0, 3.0, 5.2, { width: 3.6, back: true });
        crowd(b, kit.rng(674), 9, -8, 8, 0, { y: -1.3, dz: 6 });
      }, f.at, -30.5, { face: 'road', y: 0.6 });
      return movers(f, P.parts, [{ part: 'bk_boat', s: f.at + 2, d: -39, y: -0.5, rot: Math.PI / 2, step: bob(0.08, 1) }]);
    },
    watarun(f) {
      f.put('bk_arun', f.at + 300, -240, { y: 1.1, rot: f.heading(f.at + 300) + Math.PI / 2 });
      for (const ds of [220, 245, 355, 380]) f.put('bk_wat', f.at + ds, -234, { face: 'road', y: 0.5, scale: 0.9 });
    },
    barges(f) {
      return movers(f, P.parts, [0, 1, 2, 3].map((i) => ({ part: 'bk_barge', s: f.at + i * 24, d: -(85 + (i % 2) * 6), y: -0.5, rot: Math.PI / 2, step: (t, m, home) => { m.position.z = home.z - (((t * 1.7 + i * 1) % 200) - 100); } })));
    },
    expressboats(f) {
      return movers(f, P.parts, [['bk_boat', 0, 50], ['bk_boat2', 1, 120], ['bk_longtail', 2, 70], ['bk_boat', 3, 160], ['bk_longtail', 4, 42]].map(([part, i, d]) => ({ part, s: f.at + i * 45, d: -d, y: -0.5, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2, step: cruise(100, 5 - (i % 3), i * 0.21) })));
    },
    dinnercruise(f) {
      return movers(f, P.parts, [0, 1].map((i) => ({ part: 'bk_dinner', s: f.at + i * 80, d: -(100 + i * 40), y: -0.5, rot: i ? -Math.PI / 2 : Math.PI / 2, step: cruise(80, 2, i * 0.4) })));
    },
    flowermarket(f) {
      f.build((b) => { for (const x of [-3.4, 3.4]) b.beam(V(x, 0, 0), V(x, 3.8, 0), 0.14, 'metal#7a2a5a'); b.sign(names.flowers, 0, 3.6, 0.1, { width: 4.6 }); }, f.at - 6, -(f.half + 3), { face: 'driver', y: f.roadY(f.at) - 0.1 });
      for (let k = 0; k < 6; k++) f.build((b) => {
        const r = kit.rng(680 + k);
        for (const [x, z] of [[-2, -0.9], [2, -0.9], [-2, 0.9], [2, 0.9]]) b.beam(V(x, 0, z), V(x, 2.5, z), 0.06, 'metal#8a8e94');
        b.quad(V(-2.2, 2.3, 1.4), V(2.2, 2.3, 1.4), V(2.2, 2.75, -1), V(-2.2, 2.75, -1), `fabric${['#2a6ab0', '#c8361c', '#2a7a4a'][k % 3]}`, { double: true });
        b.box(-2, 0.6, -0.6, 2, 0.7, 0.8, 'wood#8a6a48', { bottom: true });
        // heaps of garlands: marigold, jasmine, rose and orchid
        const heaps = [BK_MARIGOLD, ['fabric#fbf8ee', 'fabric#f4f0e0', 'fabric#e8f0d8'], ['fabric#d81c3a', 'fabric#b81030', 'fabric#e8506a'], BK_MARIGOLD, ['fabric#a84ac8', 'fabric#d87ae0', 'fabric#8a2aa8']];
        for (let i = 0; i < 5; i++) leaves(b, r, -1.6 + i * 0.8, 0.9, 0.15, 0.38, 0.24, 0.5, 150, 0.085, heaps[(i + k) % 5], { shell: 0.6 });
        for (let i = 0; i < 9; i++) { const x = -1.9 + i * 0.47; for (let j = 0; j < 9; j++) ball(b, x, 2.2 - j * 0.11, 0.85, 0.045, j % 4 === 3 ? 'fabric#fbf8ee' : BK_MARIGOLD[(i + k) % 3], { seg: 5, steps: 3 }); }
        for (let i = 0; i < 4; i++) { const x = -1.5 + i; b.cyl(x, 0, 1.25, 0.17, 0.2, 0.38, 'metal#9aa0a4', { seg: 9 }); leaves(b, r, x, 0.62, 1.25, 0.26, 0.26, 0.26, 46, 0.11, [heaps[(i + 2) % 5][0], heaps[(i + 2) % 5][1], 'leaf#3e6a26']); }
        person(b, r, 0.3, 0, -0.95, { pose: 'sit', arms: 'hold', bun: true });
        crowd(b, r, 2, -1.2, 1.2, 1.9, { ry: Math.PI, pose: 'stand' });
        ball(b, 0, 2.15, 0.2, 0.11, { l: 'paint', c: '#fff0c0', glow: 2.6 }, { seg: 7, steps: 4 });
      }, f.at + k * 5.4, -(f.half + 3.4), { face: 'road', y: f.roadY(f.at + k * 5.4) - 0.06 });
      f.reserve(f.at - 8, f.at + 34, -(f.half + 6), -(f.half + 1));
    },
    skytrain(f) {
      const d = -(f.half + 5.2);
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'bk_train', s: f.at + i * 21.6, d: d - 2.3, y: f.roadY(f.at) + 12.9, step: (t, m, home) => { m.position.z = home.z + 160 - ((t * 11) % 320); } })));
    },
  };
  P.add('chinagate', (b) => bkChinaGate(b, names.gate));
  P.add('swing', (b) => bkSwing(b));
  P.add('shrine', (b) => bkShrine(b, kit.rng(690)));
  P.add('dinner', (b) => {
    b.hull(0, 0, 0, 24, 6.4, 1.6, 'wood#5a2c18', { sheer: 0.9, rim: 'paint#d8a41e', deck: 'wood#8a6038' });
    for (const x of [-7, -2.4, 2.2, 6.6]) for (const z of [-2.6, 2.6]) b.cyl(x, 1.6, z, 0.11, 0.11, 2.4, 'paint#a8241a', { seg: 8 });
    kbTier(b, 4.0, 6, 15, 1.7);
    for (let x = -10; x <= 9; x += 1.1) for (const z of [-3.1, 3.1]) ball(b, x, 1.85, z, 0.11, { l: 'paint', c: '#ffd04a', glow: 3.2 }, { seg: 5, steps: 3 });
  });

  return {
    parts: P.parts, populate, events,
    backdrop(b) {
      b.skyline({ seed: 61, count: 300, height: [20, 120], width: [18, 46], colours: ['#c0c4c8', '#c8bca8', '#8aa0b4', '#e0dcd4'], haze: 0.46, spread: 3.14, near: 1000, depth: 900, spires: 0.01 });
      b.skyline({ seed: 67, count: 70, height: [110, 260], width: [26, 44], colours: ['#8098b0', '#a8b4c0', '#c8b490'], haze: 0.52, spread: 1.6, near: 1500, depth: 600, spires: 0.08 });
    },
  };
}

const BANGKOK = {
  id: 'th-bangkok',
  country: 'Thái Lan', name: 'Bangkok', flag: '🇹🇭', continent: 'asia', leftHand: true,
  blurb: 'Đèn Yaowarat, Xích Đu Lớn, Hoàng Cung và tháp Wat Arun soi bóng sông Chao Phraya',
  kind: ['city', 'temple', 'river', 'night'],
  season: 'summer',
  road: { lanes: 4, laneWidth: 3.0, shoulder: 0.3, surface: 'asphalt', bend: 0.3, height: () => BK_ROAD, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#6a5a38', mix: 0.62, waves: 0.35 },
  times: { sunset: 5, night: 4, dawn: 3, day: 2 },
  weather: { clear: 7, overcast: 2, rain: 0.8, storm: 0.3, snow: 0, fog: 0.3 },
  air: { tint: '#d8c8b8', mix: 0.14, near: 300, far: 2000 },
  life: [],
  traffic: {
    density: 0.85,
    mix: { sedan: 3, suv: 2, taxi: 3.5, pickup: 2, van: 1.2, bus: 0.8, scooter: 8, bicycle: 0.3 },
    local: [{ id: 'tuktuk', part: 'bk_tuktuk', kmh: 34, share: 0.9, reason: 'Tuk-tuk là biểu tượng đường phố Bangkok' }],
  },
  people: {
    density: 0.85,
    dress: ['áo thun, quần mỏng mát mẻ', 'đồng phục văn phòng', 'áo cà sa vàng cam của sư', 'khách du lịch ba lô'],
    activities: ['ăn món đường phố', 'mua vòng hoa', 'khất thực buổi sáng', 'thắp nhang ở miếu', 'đi thuyền sông'],
  },
  signs: { style: 'vienna', name: 'เยาวราช', alt: 'Yaowarat · Bangkok' },
  authentic: {
    neonrow: 'Phố người Hoa Yaowarat với biển hiệu chữ Thái và chữ Hán chồng tầng',
    goldshop: 'Các tiệm vàng mặt tiền đỏ vàng đặc trưng Yaowarat',
    foodstalls: 'Hàng ăn đường phố Yaowarat về đêm',
    chinagate: 'Cổng chào khu phố người Hoa ở vòng xoay Odeon',
    tuktukrank: 'Bến xe tuk-tuk chờ khách',
    oldshophouses: 'Nhà phố cũ hai tầng cửa chớp gỗ khu Rattanakosin',
    giantswing: 'Xích Đu Lớn (Sao Chingcha) trước chùa Wat Suthat',
    monks: 'Các nhà sư áo cà sa nghệ đi bộ trên phố (vắng sau khi trời tối)',
    shrine: 'Miếu thờ góc phố phủ vòng hoa cúc vạn thọ và khói nhang',
    sanamluang: 'Hàng me quanh quảng trường Sanam Luang',
    palacewall: 'Tường trắng với hàng lá bồ đề của Hoàng Cung',
    watphrakaew: 'Chùa Phật Ngọc: mái ngói nhiều tầng, bảo tháp vàng, tháp prang',
    yakshagate: 'Đôi hộ pháp Yaksha canh cổng chùa',
    goldchedis: 'Cụm bảo tháp mạ vàng trong khuôn viên chùa',
    pier: 'Bến Tha Tien đón thuyền qua sông sang Wat Arun',
    watarun: 'Wat Arun, chùa Bình Minh, bên bờ Thonburi',
    barges: 'Đoàn sà lan chở gạo cát trên sông Chao Phraya',
    expressboats: 'Thuyền buýt cờ cam, cờ vàng và thuyền đuôi dài',
    dinnercruise: 'Du thuyền ăn tối trang trí đèn trên sông',
    flowermarket: 'Chợ hoa Pak Khlong Talat với vòng hoa cúng',
    skytrain: 'Tàu điện trên cao BTS dọc đại lộ Sukhumvit',
    birds: 'Bồ câu và chim sông trên Chao Phraya',
  },
  route: {
    length: 5800, limit: 40,
    zones: [{ from: 0, limit: 30 }, { from: 1300, limit: 40 }, { from: 2600, limit: 35 }, { from: 3660, limit: 45 }, { from: 4860, limit: 40 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'yaowarat', name: 'Phố người Hoa Yaowarat', terrain: sides(bkCity), ground: BK_GROUND, pavement: 2.4,
        plants: [{ kind: 'bk_pot', per100: 5, d: [8.6, 8.9], onPavement: true }],
      },
      {
        at: 1300, id: 'oldtown', name: 'Phố cổ Rattanakosin', terrain: sides(bkCity), ground: BK_GROUND, pavement: 3,
        plants: [
          { kind: 'bk_tamarind', every: 17, d: [8.6, 9], onPavement: true, scale: [0.6, 0.75], clear: 0.2 },
          { kind: 'bk_treefar', per100: 8, d: [34, 110], scale: [0.8, 1.3] },
        ],
      },
      {
        at: 2600, id: 'palace', name: 'Hoàng Cung và Chùa Phật Ngọc', terrain: sides(bkCity), ground: BK_LAWN, pavement: 3.4,
        plants: [
          { kind: 'bk_tamarind', every: 13, d: [9, 9.4], side: 'left', onPavement: true, scale: [0.8, 1], clear: 0.2 },
          { kind: 'bk_tamarind', every: 11, d: [116, 118], side: 'left', scale: [0.9, 1.1] },
          { kind: 'bk_treefar', per100: 30, d: [124, 190], side: 'left', scale: [0.9, 1.5] },
          { kind: 'bk_treefar', per100: 14, d: [80, 160], side: 'right', scale: [0.8, 1.4] },
        ],
      },
      {
        at: 3660, id: 'river', name: 'Bờ sông Chao Phraya', terrain: sides(bkRiver, bkCity), ground: BK_GROUND, pavement: 2.6,
        plants: [
          { kind: 'bk_palm', every: 16, d: [13.4, 14], side: 'left', scale: [0.85, 1.1] },
          { kind: 'bk_pot', per100: 14, d: [10, 11], side: 'left' },
          { kind: 'bk_tamarind', every: 19, d: [8.6, 9], side: 'right', onPavement: true, scale: [0.65, 0.8], clear: 0.2 },
          { kind: 'bk_treefar', per100: 10, d: [40, 120], side: 'right', scale: [0.8, 1.3] },
        ],
      },
      {
        at: 4860, id: 'sukhumvit', name: 'Chợ hoa và đại lộ tàu trên cao', terrain: sides(bkCity), ground: BK_GROUND, pavement: 3,
        plants: [
          { kind: 'bk_raintree', every: 29, d: [8.8, 9], side: 'right', onPavement: true, scale: [0.55, 0.7], clear: 0.2 },
          { kind: 'bk_palm', per100: 4, d: [20, 30], side: 'left', scale: [0.8, 1.1] },
        ],
      },
    ],
    events: [
      { at: 90, span: 60, kind: 'neonrow', name: 'Phố Yaowarat' },
      { at: 270, span: 24, kind: 'goldshop', name: 'Phố tiệm vàng', clear: [[8, 17], [-17, -8]] },
      { at: 450, span: 26, kind: 'foodstalls', name: 'Hàng ăn đêm' },
      { at: 640, kind: 'chinagate', name: 'Cổng khu phố Hoa', lead: 700 },
      { at: 820, span: 20, kind: 'tuktukrank', name: 'Bến tuk-tuk' },
      { at: 1000, span: 60, kind: 'neonrow', name: 'Đèn neon Yaowarat' },
      { at: 1190, span: 26, kind: 'foodstalls', name: 'Mì hoành thánh, xôi xoài' },
      { at: 1420, span: 46, kind: 'oldshophouses', name: 'Nhà phố Rattanakosin', clear: [-13, -7] },
      { at: 1640, span: 30, kind: 'giantswing', name: 'Xích Đu Lớn', lead: 800 },
      { at: 1870, span: 12, kind: 'monks', name: 'Các nhà sư' },
      { at: 2080, span: 8, kind: 'shrine', name: 'Miếu đầu phố' },
      { at: 2320, span: 140, kind: 'sanamluang', name: 'Quảng trường Sanam Luang', clear: [[8, 11], [-11, -8]] },
      { at: 2600, span: 240, kind: 'palacewall', name: 'Tường Hoàng Cung', lead: 700, trail: 280 },
      { at: 2900, span: 90, kind: 'watphrakaew', name: 'Chùa Phật Ngọc', lead: 900, trail: 250 },
      { at: 3130, span: 12, kind: 'yakshagate', name: 'Cổng hộ pháp', clear: [8, 13] },
      { at: 3320, span: 60, kind: 'goldchedis', name: 'Bảo tháp vàng' },
      { at: 3520, span: 12, kind: 'monks', name: 'Áo cà sa bên tường thành' },
      { at: 3760, span: 20, kind: 'pier', name: 'Bến Tha Tien' },
      { at: 3980, span: 80, kind: 'watarun', name: 'Wat Arun', lead: 1300, trail: 500 },
      { at: 4180, span: 100, kind: 'barges', name: 'Sà lan sông' },
      { at: 4380, span: 180, kind: 'expressboats', name: 'Thuyền trên sông Chao Phraya' },
      { at: 4600, span: 100, kind: 'dinnercruise', name: 'Du thuyền đèn' },
      { at: 4740, kind: 'birds', name: 'Chim trên sông', params: { d: -40, count: 18, height: 16, size: 0.8 } },
      { at: 4960, span: 32, kind: 'flowermarket', name: 'Chợ hoa Pak Khlong', clear: [-13, -7] },
      { at: 5180, span: 80, kind: 'skytrain', name: 'Tàu điện trên cao', lead: 700, trail: 250 },
      { at: 5340, span: 26, kind: 'foodstalls', name: 'Quán vỉa hè Sukhumvit' },
      { at: 5540, span: 20, kind: 'tuktukrank', name: 'Tuk-tuk chờ khách' },
      { at: 5680, span: 8, kind: 'shrine', name: 'Miếu vàng bên đại lộ' },
    ],
  },
  init: bangkokInit,
};
