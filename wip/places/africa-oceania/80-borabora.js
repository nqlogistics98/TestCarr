/* ################################ BORA BORA: Vaitape, the lagoon road, the valleys and Matira ################################ */
const PF_WALL = ['#f8f4e8', '#c8a878', '#f8dc9c', '#f4bcae', '#b8875a', '#bcdcec'];
function fare(b, v, rnd) {
  // an island house on a low plinth: painted walls, louvred windows all round, a verandah across the front
  // under a tin roof (or plaited pandanus), a few steps and a garden of hibiscus
  const w = [8, 6.5, 9.5, 7, 8.5, 6][v % 6], d = [5.5, 5, 6, 5.5, 5, 4.5][v % 6], H = 3.15, floor = 0.45;
  const wall = `${v === 1 || v === 4 ? 'wood' : 'plaster'}${PF_WALL[v % 6]}`, trim = 'wood#f6f2ea';
  const roof = v === 1 ? 'thatch#b08c58' : ['metal#b8442c', 'metal#3a7a5a', 'metal#4a78a8', 'metal#a8a49a', 'metal#8a3a30'][[0, 0, 1, 2, 3, 4][v % 6]];
  const shut = ['shutters#3a7a6a', 'shutters#f0ece0', 'shutters#b8503a', 'shutters#3a6a9a', 'shutters#7a5a3a', 'shutters#e8c868'][v % 6];
  b.box(-w / 2 - 0.1, -0.7, -d / 2 - 0.1, w / 2 + 0.1, floor, d / 2 + 0.05, 'rubble#8a847a');
  b.box(-w / 2, floor, d / 2 - 0.05, w / 2, floor + 0.1, d / 2 + 1.75, 'wood#a8845c', { bottom: true });
  for (let x = -w / 2 + 0.2; x <= w / 2; x += (w - 0.4) / 3) b.box(x - 0.1, -0.6, d / 2 + 1.55, x + 0.1, floor, d / 2 + 1.75, 'stone#8a847a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: floor, z: d / 2, floors: 1, fh: H - floor, bays: w > 8 ? 4 : 3, wall, win: shut, ww: 0.56, wh: 0.58, frame: trim, door: 1, doorFill: ['door#7a4a2a', 'door#2a5a6a', 'door#e8e0cc'][v % 3], cornice: false });
  for (const s of [-1, 1]) b.at(s * w / 2, 0, 0, s * Math.PI / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0: floor, z: 0, floors: 1, fh: H - floor, bays: 2, wall, win: shut, ww: 0.46, wh: 0.52, frame: trim, cornice: false }));
  b.quad(V(w / 2, floor, -d / 2), V(-w / 2, floor, -d / 2), V(-w / 2, H, -d / 2), V(w / 2, H, -d / 2), wall);
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) b.box(x - 0.08, floor, z - 0.08, x + 0.08, H, z + 0.08, trim);
  if (v % 6 === 0 || v % 6 === 3) b.gable(0, H, 0, w, d, 1.7, roof, { wall, over: 0.6 });
  else b.hip(0, H, 0, w, d, v === 1 ? 2.4 : 1.6, roof, { over: 0.6 });
  // the verandah roof, its posts and rail
  b.quad(V(-w / 2 - 0.35, 2.55, d / 2 + 2.25), V(w / 2 + 0.35, 2.55, d / 2 + 2.25), V(w / 2 + 0.3, H - 0.05, d / 2 + 0.3), V(-w / 2 - 0.3, H - 0.05, d / 2 + 0.3), roof, { double: true });
  b.box(-w / 2 - 0.35, 2.44, d / 2 + 2.2, w / 2 + 0.35, 2.58, d / 2 + 2.28, trim);
  for (let x = -w / 2 + 0.1; x <= w / 2; x += (w - 0.2) / 3) b.box(x - 0.06, floor, d / 2 + 1.62, x + 0.06, 2.55, d / 2 + 1.74, trim);
  b.railing(V(-w / 2, floor + 0.1, d / 2 + 1.7), V(-1, floor + 0.1, d / 2 + 1.7), 0.8, trim, { gap: 0.28 });
  b.railing(V(1, floor + 0.1, d / 2 + 1.7), V(w / 2, floor + 0.1, d / 2 + 1.7), 0.8, trim, { gap: 0.28 });
  for (let i = 0; i < 2; i++) b.box(-0.8, -0.3, d / 2 + 1.75 + i * 0.3, 0.8, floor - 0.02 - i * 0.2, d / 2 + 2.05 + i * 0.3, 'stone#b8b0a0');
  // flower bushes against the plinth and a pareo over the rail
  for (let i = 0; i < 9; i++) {
    const x = (rnd() < 0.5 ? -1 : 1) * rr(rnd, 1.3, w / 2 + 0.2), z = d / 2 + 2.05 + rnd() * 0.35, r = rr(rnd, 0.24, 0.42);
    b.lathe(x, -0.1, z, [[r * 0.5, 0], [r, r * 0.7], [r * 0.8, r * 1.3], [0.04, r * 1.7]], pick(rnd, ['leaf#2e6a2c', 'leaf#3a7a30', 'leaf#27602e']), { seg: 6, flat: true });
    const f = pick(rnd, ['#e8201c', '#f4508a', '#f8c81c', '#ffffff']);
    for (let k = 0; k < 5; k++) { const a = rnd() * TAU, y = -0.1 + r * rr(rnd, 0.7, 1.5); ball(b, x + Math.cos(a) * r * 0.75, y, z + Math.sin(a) * r * 0.75, 0.065, `paint${f}`, { seg: 5, steps: 3, sy: 0.55 }); }
  }
  if (rnd() < 0.6) b.quad(V(-w / 2 + 0.5, 1.3, d / 2 + 1.78), V(-w / 2 + 1.5, 1.3, d / 2 + 1.78), V(-w / 2 + 1.5, 0.5, d / 2 + 1.86), V(-w / 2 + 0.5, 0.5, d / 2 + 1.86), `fabric${pick(rnd, ['#e8342a', '#1c7ac8', '#f2a81c', '#8a3ab0'])}`, { double: true });
}
function templeRed(b) {
  // the village church: white walls, a steep red roof and a square tower with its spire
  const white = 'plaster#f6f2e8', red = 'metal#b82c1c';
  b.box(-5, -0.5, -14, 5, 5, 0, white);
  b.at(0, 0, -7, Math.PI / 2, () => b.gable(0, 5, 0, 14, 10, 3.6, red, { wall: white, over: 0.5 }));
  for (let z = -12; z < -1; z += 2.6) for (const s of [-1, 1]) { b.box(s * 5 - 0.04, 1.2, z - 0.55, s * 5 + 0.04, 3.6, z + 0.55, 'shutters#8a2a22'); }
  b.box(-2, -0.5, 0, 2, 10, 3.4, white);
  b.opening(-1, 0.1, 1, 3.0, 3.41, 'door#8a2a1c', { wall: white, depth: 0.18 });
  b.opening(-0.6, 6.4, 0.6, 8.6, 3.41, 'archwindow', { wall: white, depth: 0.14 });
  b.box(-2.3, 10, -0.3, 2.3, 10.35, 3.7, white);
  b.pyramid(0, 10.35, 1.7, 4.2, 4.0, 6.2, red);
  b.cyl(0, 16.4, 1.7, 0.05, 0.05, 1.4, 'metal#e8e4d8', { seg: 5 }); b.box(-0.35, 17.2, 1.68, 0.35, 17.3, 1.72, 'metal#e8e4d8');
}
function bungalow(b, v, rnd) {
  // the overwater bungalow: stilts into the lagoon, plank deck, steep pandanus roof, steps down to the water
  const wood = 'wood#8a6444';
  for (const x of [-3, 0, 3]) for (const z of [-2.6, 0.4, 3.4]) b.cyl(x, -3.5, z, 0.14, 0.12, 4.4, 'wood#6a4e36', { seg: 7 });
  b.box(-3.6, 0.9, -3.1, 3.6, 1.1, 4.2, wood, { bottom: true });
  b.facade({ x0: -3, x1: 3, y0: 1.1, z: 1.6, floors: 1, fh: 2.5, bays: 3, wall: 'wood#c8a070', win: 'window', ww: 0.72, wh: 0.74, frame: 'wood#5a3a24', cornice: false });
  b.box(-3, 1.1, -2.6, 3, 3.6, 1.58, 'wood#b89060');
  for (let x = -2.9; x < 3; x += 0.3) b.box(x, 1.1, -2.62, x + 0.04, 3.6, -2.6, 'wood#8a6a44');
  b.hip(0, 3.6, -0.5, 6.2, 4.4, 2.9, 'thatch#a8844e', { over: 0.9, sag: 0.08 });
  b.cyl(0, 6.4, -0.5, 0.2, 0.05, 0.7, 'thatch#7a5c34', { seg: 7 });
  b.railing(V(-3.55, 1.1, 4.15), V(1.2, 1.1, 4.15), 0.9, wood, { gap: 0.5 });
  for (const x of [1.7, 2.7]) b.beam(V(x, -0.6, 5.6), V(x, 1.9, 4.2), 0.07, wood);
  for (let i = 0; i < 6; i++) b.box(1.72, 0.9 - i * 0.28, 4.25 + i * 0.22, 2.68, 0.96 - i * 0.28, 4.55 + i * 0.22, wood);
  if (rnd() < 0.6) { b.box(-2.6, 1.1, 2.5, -1.9, 1.45, 3.8, 'fabric#f4f0e6'); b.box(-2.55, 1.45, 2.5, -1.95, 1.75, 2.9, 'fabric#2a8ab8'); }
  b.box(-3.1, 2.9, 1.66, -2.94, 3.1, 1.82, { l: 'paint', c: '#ffd890', glow: 2.2 });
  b.box(2.94, 2.9, 1.66, 3.1, 3.1, 1.82, { l: 'paint', c: '#ffd890', glow: 2.2 });
}
function boardwalk(b) {
  // one 6 m bay of the plank walkway on stilts, running along z
  for (let z = 0; z < 6; z += 0.4) b.box(-1.1, 0.95, z, 1.1, 1.06, z + 0.34, z % 1.2 < 0.5 ? 'wood#9a7450' : 'wood#a8845c');
  for (const x of [-0.95, 0.95]) { b.cyl(x, -3, 0.2, 0.1, 0.09, 4, 'wood#6a4e36', { seg: 6 }); b.box(x - 0.06, 0.8, 0, x + 0.06, 0.95, 6, 'wood#6a4e36'); b.box(x - 0.04, 1.06, 0.15, x + 0.04, 2.0, 0.23, 'wood#8a6444'); b.beam(V(x, 1.96, 0.19), V(x, 1.96, 6.19), 0.035, 'thatch#c8a868'); }
}
function vaa(b, v) {
  // the outrigger canoe: slim hull, the float on two curved booms
  const c = ['#d8281c', '#f4f0e6', '#f2b41c'][v];
  b.hull(0, -0.18, 0, 7.6, 0.62, 0.5, `paint${c}`, { sheer: 0.16, rim: 'wood#5a3a22', deck: 'wood#a8845c' });
  b.hull(0, -0.1, 1.7, 4.4, 0.24, 0.24, `paint${c}`, { sheer: 0.08, rim: 'wood#5a3a22', deck: `paint${c}` });
  for (const x of [-1.5, 1.4]) tube(b, [V(x, 0.36, -0.2), V(x, 0.66, 0.6), V(x, 0.56, 1.3), V(x, 0.14, 1.7)], 0.045, 0.04, 'wood#7a5230', 6);
  b.beam(V(-2.4, 0.42, -0.1), V(-0.9, 0.5, 0.1), 0.04, 'wood#c8a068'); b.box(-2.7, 0.4, -0.2, -2.4, 0.43, 0.02, 'wood#c8a068');
}
function fruitStall(b, rnd) {
  // roadside fruit on a rack under palm thatch: banana hands, breadfruit, pineapples, coconuts
  for (const x of [-1.6, 1.6]) for (const z of [-0.6, 0.6]) b.cyl(x, -0.2, z, 0.06, 0.06, 2.4, 'wood#7a5a3a', { seg: 6 });
  b.hip(0, 2.2, 0, 3.6, 1.7, 0.8, 'thatch#a89058', { over: 0.3 });
  b.box(-1.55, 0.82, -0.55, 1.55, 0.9, 0.55, 'wood#9a7450', { bottom: true });
  for (let i = 0; i < 9; i++) { const x = rr(rnd, -1.35, -0.3), z = rr(rnd, -0.35, 0.35); b.lathe(x, 0.9, z, [[0.05, 0], [0.1, 0.07], [0.1, 0.22], [0.05, 0.28]], 'paint#c8901c', { seg: 8 }); for (let k = 0; k < 5; k++) b.blade(V(x - 0.02, 1.17, z), V(x + 0.02, 1.17, z), V(x + Math.cos(k * 1.26) * 0.08, 1.33, z + Math.sin(k * 1.26) * 0.08), 'paint#4a7a32'); }
  for (let i = 0; i < 8; i++) ball(b, rr(rnd, -0.1, 0.6), 1.02, rr(rnd, -0.35, 0.35), 0.13, pick(rnd, ['paint#7a9a2a', 'paint#8aa83a', 'paint#5a8a2a']), { seg: 9, steps: 6 });
  for (let i = 0; i < 6; i++) ball(b, rr(rnd, 0.8, 1.35), 1.02, rr(rnd, -0.3, 0.3), 0.14, 'paint#6a5a26', { seg: 8, steps: 6, sy: 1.15 });
  for (let h = 0; h < 5; h++) { const x = -1.3 + h * 0.65; b.beam(V(x, 2.2, 0.62), V(x, 1.95, 0.62), 0.015, 'thatch#8a7040'); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU * 2, y = 1.9 - i * 0.022; tube(b, [V(x + Math.cos(a) * 0.04, y, 0.62 + Math.sin(a) * 0.04), V(x + Math.cos(a) * 0.12, y - 0.04, 0.62 + Math.sin(a) * 0.12), V(x + Math.cos(a) * 0.14, y + 0.07, 0.62 + Math.sin(a) * 0.14)], 0.027, 0.012, i < 5 ? 'paint#8aaa2a' : 'paint#e8c01c', 5); } }
}
function pareoLine(b, rnd) {
  for (const x of [-4, 4]) b.cyl(x, -0.2, 0, 0.06, 0.05, 2.6, 'wood#8a6a48', { seg: 6 });
  b.beam(V(-4, 2.3, 0), V(4, 2.3, 0), 0.025, 'thatch#c8a868');
  for (let i = 0; i < 6; i++) {
    const x = -3.8 + i * 1.3, c = pick(rnd, ['#e8342a', '#0a8ac8', '#f2a81c', '#8a3ab0', '#10a070', '#e8507a']);
    b.quad(V(x, rr(rnd, 0.5, 0.75), 0.12), V(x + 1.1, rr(rnd, 0.5, 0.75), 0.06), V(x + 1.1, 2.3, 0), V(x, 2.3, 0), `fabric${c}`, { double: true });
    for (let k = 0; k < 7; k++) { const fx = x + rr(rnd, 0.18, 0.92), fy = rr(rnd, 0.85, 2.0); for (let q = 0; q < 5; q++) { const a = (q / 5) * TAU; b.blade(V(fx - Math.sin(a) * 0.035, fy + Math.cos(a) * 0.035, 0.14), V(fx + Math.sin(a) * 0.035, fy - Math.cos(a) * 0.035, 0.14), V(fx + Math.cos(a) * 0.13, fy + Math.sin(a) * 0.13, 0.14), 'fabric#f4f0e4'); } }
  }
}
function marae(b, rnd) {
  // an ancient stone ceremonial platform with its standing stones, kept among the trees
  for (let x = -7; x < 7; x += 0.75) for (let z = -4; z < 4; z += 0.8) b.box(x + rr(rnd, -0.05, 0.05), -0.4, z, x + 0.72, 0.1 + rr(rnd, -0.04, 0.06), z + 0.76, pick(rnd, ['rubble#5a5a56', 'rubble#66645e', 'rubble#4e504c']));
  for (let x = -6; x < 6; x += rr(rnd, 0.7, 1.1)) { const h = rr(rnd, 0.7, 2.0), w = rr(rnd, 0.35, 0.65); prism(b, [[-3.6, 0.1], [-3.2, 0.1], [-3.28, h], [-3.55, h * 0.92]], x, x + w, 'rubble#54544e'); }
}
function hibiscus(b, v, far) {
  const r = rng(80 + v), flower = ['#e8201c', '#f4508a', '#f8a81c'][v];
  if (far) {
    b.lathe(0, -0.1, 0, [[0.45, 0], [0.8, 0.45], [0.55, 0.9], [0.05, 1.1]], 'leaf#2c6a30', { seg: 6, flat: true });
    for (let i = 0; i < 6; i++) { const a = r() * TAU, y = 0.3 + r() * 0.6; b.blade(V(Math.cos(a) * 0.75, y, Math.sin(a) * 0.75), V(Math.cos(a + 0.2) * 0.75, y, Math.sin(a + 0.2) * 0.75), V(Math.cos(a + 0.1) * 0.78, y + 0.15, Math.sin(a + 0.1) * 0.78), `paint${flower}`); }
    return;
  }
  b.lathe(0, -0.1, 0, [[0.2, 0], [0.42, 0.3], [0.38, 0.6], [0.18, 0.8], [0.04, 0.86]], 'leaf#2a5c2a', { seg: 7, flat: true });
  for (let i = 0; i < 210; i++) {
    const a = r() * TAU, e = r() * Math.PI / 2, k = 0.45 + r() * 0.64;
    const p = V(Math.cos(a) * Math.cos(e) * k, 0.1 + Math.sin(e) * k * 1.1, Math.sin(a) * Math.cos(e) * k), out = V(Math.cos(a) * 0.19, 0.06 * (r() - 0.3), Math.sin(a) * 0.19), side = V(-Math.sin(a) * 0.095, 0.03, Math.cos(a) * 0.095);
    b.quad(p.clone(), p.clone().add(out.clone().multiplyScalar(0.55)).add(side), p.clone().add(out), p.clone().add(out.clone().multiplyScalar(0.45)).sub(side), pick(r, ['leaf#2a6a2c', 'leaf#3a7a30', 'leaf#1e5a28']), { double: true });
  }
  for (let i = 0; i < 18; i++) {
    const a = r() * TAU, e = 0.2 + r() * 1.1, p = V(Math.cos(a) * Math.cos(e) * 0.95, 0.2 + Math.sin(e) * 1.02, Math.sin(a) * Math.cos(e) * 0.95), n = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    const u = V(-Math.sin(a), 0, Math.cos(a)), w = n.clone().cross(u);
    for (let q = 0; q < 5; q++) {
      const t = (q / 5) * TAU, d = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)), s = u.clone().multiplyScalar(-Math.sin(t)).addScaledVector(w, Math.cos(t)).multiplyScalar(0.042);
      const tip = p.clone().addScaledVector(d, 0.082).addScaledVector(n, 0.03);
      b.quad(p.clone(), tip.clone().sub(s), tip.clone().addScaledVector(d, 0.02), tip.clone().add(s), `paint${flower}`, { double: true });
    }
    b.beam(p, p.clone().addScaledVector(n, 0.13), 0.012, 'paint#f8e040');
  }
}
// a copra dryer: split coconuts on a raised slatted floor, the tin roof rolled half back off them,
// husks and whole nuts heaped beside it
function copraDryer(b, rnd) {
  for (const x of [-3.2, -1, 1.2, 3.4]) for (const z of [-1.4, 1.4]) b.box(x - 0.09, -0.3, z - 0.09, x + 0.09, 0.85, z + 0.09, 'wood#6a5036');
  b.box(-3.4, 0.8, -1.55, 3.6, 0.92, 1.55, 'wood#8a6a48', { bottom: true });
  for (let i = 0; i < 260; i++) {
    const x = rr(rnd, -3.2, 3.4), z = rr(rnd, -1.35, 1.35), r = rr(rnd, 0.09, 0.14);
    b.lathe(x, 0.92, z, [[r, 0], [r * 0.8, r * 0.5], [0.02, r * 0.62]], pick(rnd, ['paint#e8e0cc', 'paint#d8c8a8', 'wood#7a5230', 'wood#8a6038']), { seg: 6 });
  }
  for (const x of [-3.5, 0.4]) for (const z of [-1.75, 1.75]) b.box(x - 0.06, -0.3, z - 0.06, x + 0.06, 1.75, z + 0.06, 'wood#5a4430');
  b.quad(V(-3.7, 1.75, 1.95), V(0.6, 1.75, 1.95), V(0.6, 2.25, 0), V(-3.7, 2.25, 0), 'metal#a8603c', { double: true });
  b.quad(V(0.6, 1.75, -1.95), V(-3.7, 1.75, -1.95), V(-3.7, 2.25, 0), V(0.6, 2.25, 0), 'metal#a8603c', { double: true });
  for (let i = 0; i < 46; i++) { const a = rnd() * TAU, k = Math.sqrt(rnd()) * 1.2, x = 5.2 + Math.cos(a) * k, z = 0.3 + Math.sin(a) * k; ball(b, x, 0.12 + Math.max(0, 1.2 - k) * rr(rnd, 0, 0.55), z, 0.16, pick(rnd, ['wood#8a6a3c', 'wood#6a4a2a', 'thatch#a89058', 'leaf#7a8a2a']), { seg: 7, steps: 4, sy: 1.15 }); }
}
// le truck: the old island bus, a lorry cab with a long painted wooden body open at the sides (front is -z)
function leTruck(b) {
  const red = 'paint#c8341c', yellow = 'paint#f2b81c', wood = 'wood#a8743c', trim = 'paint#f4ecd8', dark = 'paint#1c1e20';
  const glass = { l: 'glass', c: '#4a6068' };
  // the cab: rounded bonnet, raked screen, roof, doors with their windows
  prism(b, [[-4.35, 0.62], [-4.38, 1.34], [-4.2, 1.48], [-3.45, 1.56], [-3.1, 2.42], [-2.4, 2.5], [-2.4, 0.62]], -1.04, 1.04, red, { bevel: 0.12 });
  b.quad(V(0.9, 1.66, -3.46), V(-0.9, 1.66, -3.46), V(-0.84, 2.3, -3.2), V(0.84, 2.3, -3.2), glass, { double: true });
  b.beam(V(0, 1.66, -3.47), V(0, 2.3, -3.21), 0.05, dark);
  for (const x of [-1.05, 1.05]) {
    b.quad(V(x, 1.62, -3.3), V(x, 1.62, -2.55), V(x, 2.28, -2.55), V(x, 2.28, -3.05), glass, { double: true });
    b.box(x - 0.015, 0.8, -3.36, x + 0.015, 0.84, -2.5, dark); b.box(x - 0.02, 1.42, -2.72, x + 0.02, 1.48, -2.56, 'metal#d0d4d8');
    b.beam(V(x, 1.7, -3.38), V(x * 1.2, 1.72, -3.5), 0.035, dark); b.box(x * 1.22 - 0.05, 1.56, -3.54, x * 1.22 + 0.05, 1.92, -3.46, dark);
  }
  // grille, bumper, headlamps, plate
  b.box(-0.52, 0.86, -4.43, 0.52, 1.3, -4.38, dark);
  for (let y = 0.92; y < 1.28; y += 0.08) b.box(-0.5, y, -4.455, 0.5, y + 0.022, -4.43, 'metal#c8ccd0');
  b.box(-1.12, 0.55, -4.54, 1.12, 0.78, -4.34, 'metal#b8bcc0');
  for (const x of [-0.78, 0.78]) { const g = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 14).rotateX(Math.PI / 2).translate(x, 1.1, -4.42); b.mesh(g, { l: 'paint', c: '#fff4d0', glow: 1.2 }); g.dispose(); }
  b.box(-0.24, 0.6, -4.56, 0.24, 0.74, -4.54, trim);
  // the body: a painted skirt with panels, open above it, benches along both sides
  b.box(-1.15, 0.72, -2.32, 1.15, 1.45, 3.6, yellow);
  b.box(-1.17, 1.4, -2.34, 1.17, 1.52, 3.62, red, { bottom: true });
  b.box(-1.17, 0.68, -2.34, 1.17, 0.8, 3.62, red, { bottom: true });
  for (let i = 0; i < 6; i++) {
    const z = -2.2 + i * 0.97;
    for (const x of [-1.165, 1.165]) {
      b.box(x - 0.012, 0.9, z, x + 0.012, 1.3, z + 0.72, ['paint#2a7a8a', 'paint#c8341c', 'paint#2a8a4a'][i % 3]);
      b.box(x - 0.018, 1.04, z + 0.22, x + 0.018, 1.17, z + 0.5, trim);
    }
  }
  for (let z = -2.3; z <= 3.6; z += 0.983) for (const x of [-1.11, 1.11]) b.box(x - 0.04, 1.52, z - 0.04, x + 0.04, 2.72, z + 0.04, wood);
  for (const x of [-1.12, 1.12]) { b.box(x - 0.025, 1.82, -2.3, x + 0.025, 1.9, 3.6, wood); b.box(x - 0.04, 2.56, -2.32, x + 0.04, 2.72, 3.62, trim); }
  for (const x of [-0.82, 0.82]) { b.box(x - 0.24, 1.52, -1.9, x + 0.24, 1.66, 3.35, wood); b.box(x + (x > 0 ? 0.18 : -0.24), 1.66, -1.9, x + (x > 0 ? 0.24 : -0.18), 2.15, 3.35, wood); }
  b.box(-1.12, 1.52, -2.34, 1.12, 2.72, -2.28, wood);
  b.quad(V(0.8, 1.9, -2.36), V(-0.8, 1.9, -2.36), V(-0.8, 2.4, -2.36), V(0.8, 2.4, -2.36), glass);
  b.box(-1.25, 2.72, -2.6, 1.25, 2.86, 3.8, trim, { bottom: true });
  b.box(-1.18, 2.86, -2.45, 1.18, 2.96, 3.68, red);
  b.box(-1.2, 2.72, -2.66, 1.2, 2.98, -2.6, yellow);
  // the back step and rail
  b.box(-0.9, 0.42, 3.62, 0.9, 0.5, 4.0, 'metal#5a5e60');
  for (const x of [-0.5, 0.5]) b.beam(V(x, 0.5, 3.66), V(x, 2.6, 3.66), 0.04, 'metal#d0d4d8');
  for (const x of [-1.0, 1.0]) for (const z of [-3.45, 2.3]) {
    const g = new THREE.CylinderGeometry(0.47, 0.47, 0.3, 18).rotateZ(Math.PI / 2).translate(x, 0.47, z); b.mesh(g, 'paint#17171a'); g.dispose();
    const h = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 12).rotateZ(Math.PI / 2).translate(x, 0.47, z); b.mesh(h, 'metal#c8ccd0'); h.dispose();
    b.box(x - 0.2, 0.98, z - 0.6, x + 0.2, 1.04, z + 0.6, dark);
  }
  for (const x of [-0.92, 0.92]) b.box(x - 0.1, 0.82, 3.6, x + 0.1, 1.02, 3.65, { l: 'paint', c: '#e8201c', glow: 1 });
}
function raySkin() {
  // a stingray gliding over the white sand
  const top = '#4a4a48';
  const g = surface(36, 10, (u, v) => {
    const a = u * TAU, r = v, c = Math.cos(a), s = Math.sin(a);
    const wing = 0.75 * (1 / (Math.abs(c) + Math.abs(s) * 1.25));
    return V(c * wing * r * 1.15, 0.1 * (1 - r ** 0.6) * (s > 0 ? 1 : 0.85), s * wing * r * 1.05);
  }, top);
  const tail = new THREE.CylinderGeometry(0.004, 0.035, 1.1, 5).rotateX(-Math.PI / 2).translate(0, 0.02, -1.1);
  return [g, tail];
}

async function boraboraInit(assets, kit) {
  const P = partsFor(kit, 'bb'), parts = P.parts;
  const board = boardMaker(kit);
  const s1 = board(['MAGASIN', 'Faré Tahitien'], { w: 3, h: 0.85, bg: '#0a5a7a', fg: '#f4f0e0', lit: 0.3 });
  for (let v = 0; v < 6; v++) { P.add(`fare${v}`, (b) => fare(b, v, kit.rng(501 + v))); await kit.breathe(); }
  P.add('church', (b) => templeRed(b));
  for (let v = 0; v < 2; v++) P.add(`bung${v}`, (b) => bungalow(b, v, kit.rng(511 + v)));
  P.add('walk', (b) => boardwalk(b));
  for (let v = 0; v < 3; v++) P.add(`vaa${v}`, (b) => vaa(b, v));
  await kit.breathe();
  P.add('fruit', (b) => fruitStall(b, kit.rng(521)));
  P.add('pareo', (b) => pareoLine(b, kit.rng(523)));
  P.add('copra', (b) => copraDryer(b, kit.rng(527)));
  P.add('marae', (b) => marae(b, kit.rng(525)));
  for (let v = 0; v < 3; v++) { P.lod(`hib${v}`, (b, far) => hibiscus(b, v, far), { castShadow: false }); await kit.breathe(); }
  P.add('shop', (b) => { fare(b, 1, kit.rng(9)); b.sign(s1, 0, 3.0, 4.95, { width: 3 }); });
  P.add('truck', (b) => leTruck(b));
  parts.bb_letruck = parts.bb_truck;
  const [rayBody, rayTail] = raySkin();
  P.add('ray', (b) => { b.mesh(rayBody, 'paint#55534c'); b.mesh(rayTail, 'paint#3a3834'); }, { castShadow: false });
  rayBody.dispose(); rayTail.dispose();
  await kit.breathe();

  const basalt = rockMat({ key: 'basalt', bed: 0.1, grain: 0.65, streak: 0.35, streakScale: [0.8, 0.07, 0.8], lichen: 0.5, scale: 2 });
  for (let i = 0; i < 2; i++) P.mesh(`rock${i}`, boulder(191 + i, 1, 0.8, 1, { colour: ['#56524a', '#64605a'][i], facets: 0.5, rough: 0.18 }), basalt);

  P.forest('coco', { species: 'palm', h: 11, tint: '#d8f0a8' });
  P.forest('coco2', { species: 'palm', h: 7.5, tint: '#c8e898' });
  P.forest('banana', { species: 'banana', h: 3.4 });
  P.forest('bread', { species: 'broad', h: 9, w: 1.2, tint: '#4a8a40' });
  P.forest('jungle', { species: 'broad', h: 7, tint: '#5a9a48' });
  P.forest('pandan', { species: 'treefern', h: 4.5, tint: '#c0e080' });
  P.forest('tiare', { species: 'frangipani', h: 3.6 });
  P.forest('flame', { species: 'flame', h: 8, w: 1.3 });
  P.forest('shrub', { species: 'bush', h: 1.4, w: 1.2, tint: '#68b050' });
  P.tuft('grass', { clump: 'grass_a', h: 0.3, w: 1.1, tint: '#98e070' });
  P.tuft('blooms', { clump: 'daisy', h: 0.28, tint: '#ffffff' });

  // The lagoon is shallow for a long way out and the white sand shines up through it: a clear turquoise
  // sheet laid just over the sea, palest at the beach and fading into the deeper blue
  const shallow = kit.own(sheetMaterial());
  const lagoonSheet = (f) => waterSheet(f, shallow, (s) => 6.4 + 1.6 * fbm(s / 40) + 7,
    [[-0.4, '#d8fff0', 0.0], [1.2, '#9ff4e2', 0.62], [7, '#3fe0d4', 0.78], [20, '#10c4cc', 0.74], [42, '#0a9ac0', 0.6], [95, '#0a78a8', 0.0]]);

  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id !== 'valley') lagoonSheet(f);
    if (id === 'lagoon' || id === 'matira') {
      // gardens and homes along the mountain side of the road
      for (let s = f.s0 + 8; s < f.s0 + 80; s += 21) {
        const d = f.half + 9 + f.rnd() * 6, q = s + rr(f.rnd, -5, 5);
        if (f.rnd() < (id === 'matira' ? 0.35 : 0.42) && f.free(q, d, 4)) f.put(`bb_fare${f.rnd() * 6 | 0}`, q, d, { face: 'road', rot: rr(f.rnd, -0.3, 0.3), y: f.roadY(q) - 0.05 });
        else if (f.free(q, d, 2)) { f.put('bb_banana', q, d, { rot: f.rnd() * 6 }); f.put('bb_banana', q + 3, d + 2, { rot: f.rnd() * 6, scale: 0.8 }); }
      }
      // hibiscus along the garden edges: clumps of every size, with breaks for paths and banana stands
      for (let s = f.s0 + 1.5; s < f.s0 + 80; s += rr(f.rnd, 1.6, 4.6)) {
        if (Math.floor(s / 31) % 3 === 2 || f.rnd() < 0.18) continue;
        const d = f.half + 2.3 + f.rnd() * 1.6, k = rr(f.rnd, 0.45, 1.05);
        if (f.free(s, d, 0.5)) f.put(`bb_hib${f.rnd() < 0.55 ? 0 : f.rnd() < 0.5 ? 1 : 2}`, s, d, { rot: f.rnd() * 6, scale: [k * rr(f.rnd, 0.85, 1.3), k * rr(f.rnd, 0.7, 1.05), k * rr(f.rnd, 0.85, 1.3)] });
      }
    }
    for (let i = 0; i < (id === 'matira' ? 4 : 7); i++) { const s = f.s0 + f.rnd() * 80, d = (id === 'valley' && f.rnd() < 0.5 ? -1 : 1) * (f.half + 2.4 + f.rnd() * 10); if (f.free(s, d, 1)) f.put(`bb_hib${f.rnd() * 3 | 0}`, s, d, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.3) }); }
    if (id === 'vaitape') {
      for (const side of [-1, 1]) for (let s = f.s0 + 6; s < f.s0 + 80; s += 13) {
        const d = side * (f.half + 8 + f.rnd() * 6), ss = s + rr(f.rnd, -3.5, 3.5);
        if (f.rnd() < (side > 0 ? 0.62 : 0.2) && f.free(ss, d, 4)) f.put(`bb_fare${f.rnd() * 6 | 0}`, ss, d, { face: 'road', rot: rr(f.rnd, -0.35, 0.35), y: f.roadY(ss), scale: [rr(f.rnd, 0.85, 1.1), rr(f.rnd, 0.9, 1.1), 1] });
        else if (side > 0 && f.free(ss, d, 2)) { f.put(f.rnd() < 0.5 ? 'bb_banana' : 'bb_tiare', ss, d, { rot: f.rnd() * 6 }); f.put(`bb_hib${f.rnd() * 3 | 0}`, ss + 3, side * (f.half + 4), { rot: f.rnd() * 6 }); }
        else if (side < 0 && f.free(ss, d, 2)) f.put('bb_coco2', ss, side * (f.half + 3.5), { rot: f.rnd() * 6, tilt: rr(f.rnd, -0.2, 0.2) });
      }
      for (let s = f.s0 + 10; s < f.s0 + 80; s += 17) if (f.free(s, 24, 4)) f.put(`bb_fare${f.rnd() * 6 | 0}`, s, f.half + 19 + f.rnd() * 6, { face: 'road', y: f.groundY(s, f.half + 22) });
    } else if (id === 'valley') {
      for (let i = 0; i < 5; i++) { const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * rr(f.rnd, 8, 30); if (f.free(s, d, 2)) f.put(`bb_rock${i % 2}`, s, d, { y: f.groundY(s, d) - 0.3, scale: rr(f.rnd, 0.4, 2), rot: f.rnd() * 6 }); }
    } else {
      // coconut palms leaning out over the sand
      for (let i = 0; i < 6; i++) { const s = f.s0 + f.rnd() * 80, d = -(f.half + 3 + f.rnd() * 9); if (f.free(s, d, 1.5)) f.put(f.rnd() < 0.6 ? 'bb_coco' : 'bb_coco2', s, d, { rot: f.rnd() * 6, tilt: rr(f.rnd, -0.22, 0.22) }); }
    }
  };

  const events = {
    church: (f, q) => { f.put('bb_church', f.at + 8, q.side * (f.half + 8), { face: 'road', y: f.roadY(f.at + 8) }); for (let i = 0; i < 4; i++) f.put('bb_coco', f.at - 4 + i * 9, q.side * (f.half + 24), { rot: f.rnd() * 6 }); },
    shop: (f, q) => { f.put('bb_shop', f.at + 6, q.side * (f.half + 6.5), { face: 'road', y: f.roadY(f.at + 6) }); f.put('bb_pareo', f.at + 17, q.side * (f.half + 4.5), { face: 'road' }); },
    coprah: (f, q) => {
      for (let i = 0; i < 2; i++) f.put('bb_copra', f.at + i * 13, q.side * (f.half + 8 + i * 3), { face: 'road', rot: rr(f.rnd, -0.2, 0.2), y: f.roadY(f.at) - 0.3 });
      f.put('bb_fare4', f.at + 6, q.side * (f.half + 21), { face: 'road', y: f.roadY(f.at) - 0.2 });
    },
    fruit: (f, q) => { f.put('bb_fruit', f.at, q.side * (f.half + 3), { face: 'road' }); f.put('bb_fruit', f.at + 6, q.side * (f.half + 3.2), { face: 'road' }); f.put('bb_banana', f.at + 12, q.side * (f.half + 4), {}); f.put('bb_banana', f.at - 5, q.side * (f.half + 4.5), {}); },
    pareos: (f, q) => { for (let i = 0; i < 3; i++) f.put('bb_pareo', f.at + i * 9, q.side * (f.half + 3.6), { face: 'road' }); },
    canoes: (f) => {
      const list = [];
      for (let i = 0; i < 6; i++) { const s = f.at + i * 7, d = -(f.half + 7.6); f.put(`bb_vaa${i % 3}`, s, d, { rot: Math.PI / 2 + rr(f.rnd, -0.5, 0.5), y: f.groundY(s, d) + 0.18 }); }
      for (let i = 0; i < 4; i++) list.push({ part: `bb_vaa${i % 3}`, s: f.at + i * 18, d: -(f.half + 30 + i * 9), y: f.level + 0.02, rot: f.heading(f.at) + Math.PI / 2 * (i % 2 ? 1 : -1) + rr(f.rnd, -0.3, 0.3), step: bob(0.05, 0.6, i * 1.7) });
      return movers(f, parts, list);
    },
    bungalows: (f) => {
      // a village of bungalows along two curving walkways out over the turquoise
      for (let row = 0; row < 2; row++) {
        const s = f.at + row * 62;
        for (let k = 0; k < 9; k++) f.put('bb_walk', s + k * 1.2, -(f.half + 18 + k * 5.9), { rot: -Math.PI / 2 + 0.2 + f.heading(s), y: f.level - 0.15 });
        for (let i = 0; i < 6; i++) {
          const d = -(f.half + 24 + i * 8), side = i % 2 ? 1 : -1, ss = s + (24 + i * 8 - 18) * 0.2 + side * 8.6;
          f.put(`bb_bung${i % 2}`, ss, d, { y: f.level - 0.1, rot: (side > 0 ? Math.PI : 0) + f.heading(ss) + rr(f.rnd, -0.15, 0.15) });
        }
      }
    },
    rays: (f) => {
      const list = [];
      for (let i = 0; i < 9; i++) { const s = f.at + rr(f.rnd, 0, 36), d = -(f.half + 10 + f.rnd() * 9), phase = f.rnd() * 7; list.push({ part: 'bb_ray', s, d, y: f.level + 0.06, rot: f.rnd() * TAU, scale: rr(f.rnd, 0.8, 1.4), step: (t, mesh, home, rot) => { const a = t * 0.25 + phase; mesh.position.set(home.x + Math.cos(a) * 2.6, home.y + Math.sin(t + phase) * 0.02, home.z + Math.sin(a) * 2.6); mesh.rotation.y = -a; } }); }
      // the wooden jetty people watch them from
      for (let k = 0; k < 3; k++) f.put('bb_walk', f.at + 42, -(f.half + 9 + k * 6), { rot: -Math.PI / 2 + f.heading(f.at), y: f.level - 0.2 });
      return movers(f, parts, list);
    },
    marae: (f, q) => {
      const d = q.side * 20;
      f.put('bb_marae', f.at + 10, d, { face: 'road', y: f.groundY(f.at + 10, d) + 0.2 });
      for (let i = 0; i < 6; i++) f.put(i % 2 ? 'bb_bread' : 'bb_coco', f.at - 4 + i * 6, d + q.side * rr(f.rnd, 9, 15), { rot: f.rnd() * 6 });
    },
    bananas: (f) => { for (let i = 0; i < 44; i++) f.put('bb_banana', f.at + rr(f.rnd, -8, 70), (f.rnd() < 0.5 ? -1 : 1) * (f.half + 3 + f.rnd() * 9), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.25) }); },
    flames: (f, q) => { for (let i = 0; i < 6; i++) f.put('bb_flame', f.at + i * 11, q.side * (f.half + 5), { rot: f.rnd() * 6 }); },
    motu: (f) => {
      // the coral islets on the reef, low and crowded with palms
      for (const [ds, d, r] of [[0, -230, 30], [120, -300, 44], [-110, -340, 26]]) for (let i = 0; i < r; i++) f.put(i % 3 ? 'bb_coco' : 'bb_shrub', f.at + ds + rr(f.rnd, -r, r), d + rr(f.rnd, -12, 12), { y: f.level + 0.1, rot: f.rnd() * 6, scale: i % 3 ? 1 : 3 });
    },
    hammocks: (f) => {
      for (let i = 0; i < 4; i++) {
        const s = f.at + i * 14, d = -(f.half + 8.5), y = f.groundY(s, d);
        f.put('bb_coco2', s, d, { rot: f.rnd() * 6 }); f.put('bb_coco2', s + 5, d, { rot: f.rnd() * 6 });
        f.cable([s + 0.3, d, y + 1.5], [s + 4.7, d, y + 1.5], { sag: 0.75, radius: 0.16, color: ['#e8342a', '#0a8ac8', '#f2a81c', '#f4f0e6'][i], parts: 14 });
        f.put(`bb_vaa${i % 3}`, s + 9, -(f.half + 12), { rot: rr(f.rnd, -0.3, 0.3) + Math.PI / 2, y: f.groundY(s + 9, -(f.half + 12)) + 0.18 });
      }
    },
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // Otemanu: the sheer basalt stump of the old volcano with Pahia beside it, green to the foot of the cliffs
      const DG = Math.PI / 180;
      const peak = (az, dist, R, H, seed, flat) => {
        const cx = Math.cos(az * DG) * dist, cz = Math.sin(az * DG) * dist;
        b.range({ cx, cz, r0: 0, r1: R, na: 540, nr: 90, height: (x, z, th, t) => {
          const u = t * (1 + 0.22 * noise(th * 2.4, seed) + 0.1 * noise(th * 11, seed + 2));
          if (u >= 1.05) return 0;
          const flute = Math.abs(noise(th * 21, seed + 5) - 0.5) * 2, rib = Math.abs(noise(th * 7.5, seed + 9) - 0.5) * 2;
          // long green ridges running down to the shore
          const skirt = 0.56 * H * Math.max(0, (1.05 - u) / 0.82) ** 1.25 * (1 - 0.26 * rib * smooth(0.2, 0.45, u)) + 14 * fbm(x / 70, z / 70) * smooth(0.25, 0.5, u) * (1 - smooth(0.85, 1, u));
          if (u > 0.25) return skirt;
          // the summit: sheer walls, a broken crest with one horn standing above it
          const crest = H * (0.86 - 0.24 * noise(x / 70 + seed, z / 70) - 0.1 * noise(x / 24, z / 24 + seed)) - 40 * flute * smooth(0.04, 0.2, u);
          const horn = flat ? 0 : 0.24 * H * Math.max(0, 1 - Math.hypot(x - cx - 30, z - cz) / (R * 0.075)) ** 0.7;
          return lerp(Math.max(crest + horn, 0.56 * H), 0.54 * H, smooth(0.15, 0.25, u));
        } }, { rock: '#3e3c34', rock2: '#565040', veg: '#1e4a1c', vegLine: H * 0.74, vegAmt: 1, streak: 1, haze: 0.1, bump: 1, rough: 0.7, axis: [cx, cz], mist: 0.18 }, -30);
      };
      peak(-68, 1450, 860, 500, 3, false);
      peak(-40, 1620, 640, 340, 17, true);
      // the reef motu and the islands on the horizon
      b.range({ r0: 2600, r1: 2900, na: 480, nr: 8, height: (x, z, th, t) => (1 - b.inland(th + 0.4)) * b.crest(t, x, z) * Math.max(0, 8 + 16 * b.fbm(x / 300, z / 300)) },
        { rock: '#2e5a3a', rock2: '#3a6a44', haze: 0.5, bump: 0.4 }, -33);
    },
  };
}

const bbRise = (s, a, ry) => ry - 0.3 + 0.8 * smooth(12, 30, a) + (16 + 12 * fbm(s / 90, a / 60)) * smooth(55, 190, a) + 1.0 * fbm(s / 14, a / 11) * smooth(20, 40, a);
const bbShore = (s, a, ry, level) => {
  const start = 6.4 + 1.6 * fbm(s / 40);
  if (a < start) return ry - 0.3;
  if (a < start + 8) return lerp(ry - 0.3, level - 0.15, smooth(start, start + 8, a));
  return level - 0.15 - 0.9 * smooth(start + 8, start + 40, a) - 4 * smooth(70, 200, a);
};
const bbLagoon = sides(bbShore, bbRise);
const bbValley = sides((s, a, ry) => ry - 0.3 + (18 + 14 * fbm(s / 70, a / 50)) * smooth(18, 90, a), bbRise);
// the lagoon side of the coast road is coral sand all the way to the water
const bbBeach = (s, d) => (d < -5.4 - 0.9 * Math.sin(s / 23) ? ['sand', [1.62, 1.54, 1.34]] : null);
const BB_GREEN = {
  verge: ['meadow', [0.62, 1.24, 0.46]], land: ['meadow', [0.58, 1.2, 0.44]], shore: ['sand', [1.6, 1.52, 1.34]],
  at: (s, d, y) => (d < -5.6 && y < 2.4 ? ['sand', [1.6, 1.5, 1.3]] : null),
};

const BORABORA = {
  id: 'pf-borabora', country: 'Polynésie thuộc Pháp', name: 'Bora Bora', flag: '🇵🇫', continent: 'oceania',
  blurb: 'Vòng quanh đảo: đầm phá xanh ngọc, nhà sàn trên nước, thuyền va’a và đỉnh Otemanu',
  leftHand: false, kind: ['island', 'coast'], season: 'summer',
  road: { lanes: 2, laneWidth: 2.9, shoulder: 0.3, surface: 'asphalt', markings: { centre: 'dashed-white', edge: 'none' }, bend: 0.75, height: (s) => 2.6 + 0.3 * Math.sin(s / 140) + 5 * smooth(3000, 3500, s) * (1 - smooth(4200, 4700, s)) },
  water: { level: 0.9, color: '#16b8bc', mix: 0.88, waves: 0.16 },
  times: { sunset: 6, day: 4, night: 1, dawn: 2 },
  weather: { clear: 7, overcast: 1.5, rain: 1, storm: 0.3 },
  air: { tint: '#b8d8ec', mix: 0.1, near: 350, far: 2400 },
  life: ['gulls'],
  traffic: { density: 0.18, mix: { pickup: 3, hatch: 2, moto: 2.5, scooter: 2, bicycle: 2.5, van: 1 }, local: [{ id: 'letruck', part: 'bb_letruck', kmh: 30, share: 1.6, lane: 'edge', reason: 'Le truck: xe buýt thùng gỗ sơn màu của các đảo Polynésie' }] },
  people: { density: 0.3, dress: ['pareo hoa', 'vòng hoa đội đầu', 'hoa tiare cài tai', 'áo sơ mi hoa'], activities: ['chèo thuyền va’a', 'bán trái cây', 'đan lá dừa', 'bơi lặn', 'đạp xe', 'gảy đàn ukulele'] },
  signs: { style: 'vienna', name: 'Vaitape', alt: 'Bora Bora' },
  authentic: {
    church: 'Nhà thờ mái đỏ tháp nhọn là trung tâm làng Polynésie',
    shop: 'Tiệm tạp hoá và giàn pareo ở Vaitape',
    fruit: 'Quầy trái cây ven đường: chuối, sa kê, dứa, dừa',
    canoes: 'Thuyền va’a có càng phao, môn thể thao quốc dân',
    bungalows: 'Nhà sàn mái lá trên đầm phá, hình ảnh gắn liền với Bora Bora',
    rays: 'Cá đuối hiền bơi trong làn nước nông của đầm phá',
    dolphins: 'Cá heo ngoài rạn san hô',
    motu: 'Các đảo nhỏ motu trên vành san hô',
    marae: 'Marae, nền đá nghi lễ cổ của người Polynésie',
    bananas: 'Vườn chuối và sa kê dưới chân núi',
    waterfall: 'Thác nhỏ trong thung lũng mùa mưa',
    pareos: 'Vải pareo nhuộm hoa phơi trên dây bên đường',
    flames: 'Phượng vĩ đỏ rực mùa hè',
    birds: 'Chim biển trên đầm phá',
    boats: 'Thuyền buồm neo trong đầm',
    whales: 'Cá voi lưng gù ghé vùng biển Polynésie',
    hammocks: 'Võng mắc giữa hai cây dừa ở bãi Matira',
    rainbow: 'Cầu vồng sau cơn mưa nhiệt đới',
    coprah: 'Cùi dừa phơi khô (coprah) trên giàn có mái trượt là nghề lâu đời của các đảo Polynésie',
  },
  route: {
    length: 6000, limit: 40, blend: 100,
    segments: [
      { at: 0, id: 'vaitape', name: 'Làng Vaitape', people: { density: 0.45 }, terrain: bbLagoon, ground: BB_GREEN, plants: [
        { kind: 'bb_coco', per100: 7, d: [8, 60] }, { kind: 'bb_tiare', per100: 4, d: [5, 14] }, { kind: 'bb_bread', per100: 5, d: [24, 110], side: 'right' }, { kind: 'bb_jungle', per100: 24, d: [44, 190], side: 'right' }, { kind: 'bb_grass', per100: 90, d: [4, 14] },
      ] },
      { at: 1200, id: 'lagoon', name: 'Đường ven đầm phá', terrain: bbLagoon, ground: { ...BB_GREEN, at: bbBeach }, plants: [
        { kind: 'bb_coco', per100: 8, d: [8, 40], side: 'right' }, { kind: 'bb_shrub', per100: 14, d: [5, 24], side: 'right' }, { kind: 'bb_jungle', per100: 40, d: [30, 190], side: 'right' }, { kind: 'bb_bread', per100: 4, d: [20, 80], side: 'right' }, { kind: 'bb_grass', per100: 100, d: [4, 16], side: 'right' }, { kind: 'bb_blooms', per100: 24, d: [3.6, 8] },
      ] },
      { at: 2250, id: 'cocoteraie', name: 'Vườn dừa phơi coprah', terrain: bbLagoon, ground: { ...BB_GREEN, at: bbBeach }, plants: [
        { kind: 'bb_coco', every: 9, d: [8.5, 9.5], side: 'right' }, { kind: 'bb_coco', every: 9, phase: 4, d: [16, 17.5], side: 'right' }, { kind: 'bb_coco2', every: 9, d: [25, 27], side: 'right' }, { kind: 'bb_coco', every: 10, d: [36, 39], side: 'right' },
        { kind: 'bb_jungle', per100: 30, d: [52, 190], side: 'right' }, { kind: 'bb_grass', per100: 140, d: [4, 30], side: 'right' }, { kind: 'bb_blooms', per100: 16, d: [3.6, 8], side: 'right' }, { kind: 'bb_shrub', per100: 6, d: [10, 40], side: 'right' },
      ] },
      { at: 3100, id: 'valley', name: 'Thung lũng dưới chân núi', terrain: bbValley, ground: BB_GREEN, plants: [
        { kind: 'bb_jungle', per100: 60, d: [9, 170] }, { kind: 'bb_bread', per100: 10, d: [9, 60] }, { kind: 'bb_banana', per100: 14, d: [6, 26] }, { kind: 'bb_pandan', per100: 7, d: [6, 40] }, { kind: 'bb_coco', per100: 6, d: [8, 80] }, { kind: 'bb_shrub', per100: 30, d: [4.5, 30] }, { kind: 'bb_grass', per100: 120, d: [4, 14] },
      ] },
      { at: 4400, id: 'matira', name: 'Bãi Matira', terrain: bbLagoon, ground: { ...BB_GREEN, verge: ['sand', [1.45, 1.36, 1.14]], at: bbBeach }, plants: [
        { kind: 'bb_coco', per100: 9, d: [7, 50], side: 'right' }, { kind: 'bb_shrub', per100: 10, d: [6, 24], side: 'right' }, { kind: 'bb_jungle', per100: 24, d: [40, 180], side: 'right' }, { kind: 'bb_tiare', per100: 3, d: [6, 14], side: 'right' },
      ] },
    ],
    events: [
      { at: 130, span: 30, kind: 'church', name: 'Nhà thờ mái đỏ Vaitape', params: { side: 1 }, clear: [4, 24] },
      { at: 310, span: 24, kind: 'shop', name: 'Tiệm pareo trong làng', params: { side: 1 }, clear: [4, 14] },
      { at: 500, span: 50, kind: 'canoes', name: 'Bến thuyền va’a', clear: [-14, -4], lead: 500 },
      { at: 720, span: 14, kind: 'fruit', name: 'Quầy trái cây', params: { side: 1 }, clear: [4, 8] },
      { at: 900, span: 60, kind: 'flames', name: 'Hàng phượng đỏ', params: { side: 1 }, clear: [4, 7] },
      { at: 1100, span: 40, kind: 'birds', name: 'Nhạn biển trắng', params: { species: 'gull', d: -18, count: 14 } },
      { at: 1300, span: 40, kind: 'motu', name: 'Đảo motu trên rạn san hô', lead: 900, trail: 500 },
      { at: 1500, span: 40, kind: 'rays', name: 'Cá đuối trong nước nông', clear: [-30, -5] },
      { at: 1750, span: 120, kind: 'bungalows', name: 'Nhà sàn trên đầm phá', lead: 900, trail: 400, clear: [-80, -6] },
      { at: 2000, span: 30, kind: 'pareos', name: 'Giàn pareo phơi nắng', params: { side: 1 }, clear: [3, 6] },
      { at: 2200, span: 60, kind: 'dolphins', name: 'Đàn cá heo', params: { d: -90, count: 6 } },
      { at: 2330, span: 24, kind: 'coprah', name: 'Giàn phơi cùi dừa', params: { side: 1 }, clear: [4, 24] },
      { at: 2450, span: 50, kind: 'canoes', name: 'Đội va’a tập chèo', clear: [-14, -4], lead: 500 },
      { at: 2700, span: 120, kind: 'bungalows', name: 'Làng nhà sàn thứ hai', lead: 900, trail: 400, clear: [-80, -6] },
      { at: 2940, span: 40, kind: 'boats', name: 'Thuyền buồm neo trong đầm', params: { type: 'sail', d: -130, count: 5, spread: 200 } },
      { at: 3200, span: 70, kind: 'bananas', name: 'Vườn chuối', clear: [-3, 3] },
      { at: 3420, span: 30, kind: 'marae', name: 'Nền đá marae', params: { side: -1 }, clear: [-38, -8] },
      { at: 3640, span: 40, kind: 'waterfall', name: 'Thác trong thung lũng', params: { d: 46, height: 26 } },
      { at: 3850, span: 14, kind: 'fruit', name: 'Sạp dừa và sa kê', params: { side: -1 }, clear: [-8, -4] },
      { at: 4060, span: 40, kind: 'rainbow', name: 'Cầu vồng sau mưa' },
      { at: 4270, span: 60, kind: 'flames', name: 'Vòm hoa phượng', params: { side: -1 }, clear: [-7, -4] },
      { at: 4520, span: 60, kind: 'hammocks', name: 'Võng dừa bãi Matira', clear: [-16, -4] },
      { at: 4760, span: 40, kind: 'rays', name: 'Vũng cá đuối', clear: [-30, -5] },
      { at: 5000, span: 40, kind: 'whales', name: 'Cá voi lưng gù ngoài rạn', params: { d: -170, count: 2 } },
      { at: 5220, span: 60, kind: 'hammocks', name: 'Cát trắng Matira', clear: [-16, -4] },
      { at: 5450, span: 14, kind: 'fruit', name: 'Quầy quả cuối bãi', params: { side: 1 }, clear: [4, 8] },
      { at: 5650, span: 40, kind: 'birds', name: 'Đàn chim lúc hoàng hôn', params: { species: 'gull', d: -24, count: 12 } },
      { at: 5860, span: 50, kind: 'canoes', name: 'Va’a về bến trong ráng chiều', clear: [-14, -4], lead: 500 },
    ],
  },
  init: boraboraInit,
};
