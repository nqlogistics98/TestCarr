
/* =====================================================================================
   THÀNH PHỐ HỒ CHÍ MINH at Tết: the Sài Gòn river, tall dipterocarp streets, the red brick
   cathedral and yellow post office, Nguyễn Huệ flower street, Bến Thành market and alleys of
   tube houses, with the motorbikes that never stop.
   ===================================================================================== */
const SG_H = (s) => 4.3 + 0.15 * Math.sin(s / 150);
const sgRiver = (s, a, ry) => (a < 24 ? ry - 0.3 : a < 26 ? -3 : a < 300 ? -5 : ry - 0.3);
const sgFlat = (s, a, ry) => ry - 0.3;

// colonial window wall used by the old civic buildings
function archRow(b, x0, x1, y0, z, bays, { wall, frame = 'paint#f6efe0', h = 3.6, fill = 'archwindow#d8c8a0', w = 0.62 }) {
  const bw = (x1 - x0) / bays;
  for (let i = 0; i < bays; i++) {
    const c = x0 + bw * (i + 0.5);
    b.opening(c - bw * w / 2, y0 + 0.5, c + bw * w / 2, y0 + h - 0.45, z, fill, { wall, frame, depth: 0.3 });
  }
  for (let i = 0; i <= bays; i++) b.box(x0 + bw * i - 0.18, y0, z - 0.05, x0 + bw * i + 0.18, y0 + h, z + 0.22, frame);
  b.box(x0 - 0.3, y0 + h - 0.12, z - 0.05, x1 + 0.3, y0 + h + 0.2, z + 0.4, frame, { bottom: true });
}
// Notre-Dame of Saigon: warm red brick, two square towers with slender spires
function cathedral(b) {
  const brick = 'brick#b4553a', trim = 'stone#e8ddca', spire = 'metal#8c9498';
  b.box(-16, -1, -30, 16, 0.5, 18, 'paving#c4bcae');
  // nave and aisles
  b.box(-8, 0.5, -28, 8, 17, 6, brick, { top: false });
  b.at(0, 0, 0, Math.PI / 2, () => b.gable(11, 17, 0, 34, 16, 7, 'tile#a8503a', { over: 0.4, wall: brick }));
  for (const s of [-1, 1]) {
    b.box(s * 8, 0.5, -26, s * 13, 9, 4, brick, { top: false });
    b.quad(V(s * 13.3, 9, -26), V(s * 8, 11.5, -26), V(s * 8, 11.5, 4), V(s * 13.3, 9, 4), 'tile#a8503a', { double: true });
    for (let z = -23; z <= 2; z += 5) {
      b.at(s * 13.02, 0, z, s * Math.PI / 2, () => b.opening(-1.0, 2.0, 1.0, 7.0, 0.04, 'archwindow#e0d0a0', { wall: brick, frame: trim, depth: 0.25 }));
      b.box(s * 13 - 0.35, 0.5, z + 2.2, s * 13 + 0.55 * s + 0.35, 8.6, z + 2.9, brick);
    }
  }
  // the two bell towers and the central front
  b.box(-4, 0.5, 6, 4, 24, 10, brick, { top: false });
  b.pyramid(0, 24, 8, 8.4, 4.4, 4.5, 'tile#a8503a');
  for (const x of [-7.5, 7.5]) {
    b.box(x - 3.6, 0.5, 4, x + 3.6, 31, 11, brick, { top: false });
    for (const [dx, dz] of [[-3.6, 4], [3.6, 4], [-3.6, 11], [3.6, 11]]) b.box(x + dx - 0.4, 0.5, dz - 0.4, x + dx + 0.4, 31.8, dz + 0.4, trim);
    for (const y of [10.5, 20.5, 30.6]) b.box(x - 4.1, y, 3.5, x + 4.1, y + 0.5, 11.5, trim);
    for (const [y0, y1] of [[13, 19], [22.5, 29]]) for (const o of [-1.5, 1.5]) b.opening(x + o - 0.75, y0, x + o + 0.75, y1, 11.02, 'lattice#4a3428', { wall: brick, frame: trim, depth: 0.25 });
    b.opening(x - 1.4, 0.5, x + 1.4, 6, 11.02, 'door#5a3420', { wall: brick, frame: trim, depth: 0.5, sill: false });
    // slender zinc spire with its cross
    b.pyramid(x, 31.8, 7.5, 6.6, 6.6, 4.2, spire);
    b.pyramid(x, 34.6, 7.5, 3.8, 3.8, 15, spire);
    b.beam(V(x, 49, 7.5), V(x, 51.4, 7.5), 0.16, 'metal#e8e4d8').beam(V(x - 0.6, 50.6, 7.5), V(x + 0.6, 50.6, 7.5), 0.14, 'metal#e8e4d8');
  }
  b.opening(-2, 0.5, 2, 8, 10.02, 'door#5a3420', { wall: brick, frame: trim, depth: 0.6, sill: false });
  b.mesh(new THREE.TorusGeometry(2.3, 0.32, 6, 30), trim, new THREE.Matrix4().makeTranslation(0, 15.5, 10.1));
  b.mesh(new THREE.CircleGeometry(2.25, 30), { l: 'glass', c: '#8ca0c8', glow: 0.85 }, new THREE.Matrix4().makeTranslation(0, 15.5, 10.05));
  for (let i = 0; i < 8; i++) b.beam(V(-2.3 * Math.cos(i * 0.393), 15.5 - 2.3 * Math.sin(i * 0.393), 10.14), V(2.3 * Math.cos(i * 0.393), 15.5 + 2.3 * Math.sin(i * 0.393), 10.14), 0.1, trim);
  // the statue of Our Lady in the little garden before the doors
  b.lathe(0, 0.5, 16, [[1.6, 0], [1.2, 1.0], [0.8, 1.2], [0.75, 2.6]], 'stone#b0685a', { seg: 14 });
  b.lathe(0, 3.1, 16, [[0.62, 0], [0.45, 1.1], [0.34, 2.0], [0.26, 2.35], [0.14, 2.45]], 'marble#f4f2ea', { seg: 14 });
  blob(b, 0, 5.8, 16, 0.22, 0.28, 0.22, 'marble#f4f2ea');
  for (let i = 0; i < 90; i++) { const a = i * 2.39996, r = 2.2 + (i % 5) * 0.35; blob(b, Math.cos(a) * r, 0.62, 16 + Math.sin(a) * r, 0.2, 0.18, 0.2, i % 3 === 0 ? 'paint#e8c030' : 'leaf#3c6a22'); }
}
// the Central Post Office: ochre French front with a great arch and clock
function postOffice(b, sign) {
  const wall = 'plaster#eab458', trim = 'paint#f8f0dc';
  b.box(-22, -1, -14, 22, 0.6, 8, 'stone#b8ac94');
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 6.5 : -21, x1 = s > 0 ? 21 : -6.5;
    b.box(x0, 0.6, -12, x1, 11.4, 0, wall);
    archRow(b, x0, x1, 0.6, 0.02, 4, { wall, h: 5.6, fill: 'shutters#3c6c54' });
    archRow(b, x0, x1, 6.2, 0.02, 4, { wall, h: 5.0, fill: 'archwindow#d8c8a0' });
    b.hip((x0 + x1) / 2, 11.6, -6, x1 - x0, 12, 2.6, 'tile#b05438', { over: 0.5 });
  }
  b.box(-6.5, 0.6, -13, 6.5, 14, 1.6, wall);
  b.opening(-3.6, 0.6, 3.6, 8.6, 1.62, 'archwindow#e8d8a8', { wall, frame: trim, depth: 0.7, sill: false });
  b.mesh(new THREE.TorusGeometry(3.9, 0.34, 6, 30, Math.PI), trim, new THREE.Matrix4().makeTranslation(0, 6.9, 1.9));
  for (const x of [-5.6, 5.6]) b.box(x - 0.55, 0.6, 1.4, x + 0.55, 13, 2.3, trim);
  b.box(-6.9, 9.6, 1.3, 6.9, 10.2, 2.4, trim);
  // the clock
  b.mesh(new THREE.CircleGeometry(1.25, 28), { l: 'paint', c: '#fbf7e8', glow: 0.35 }, new THREE.Matrix4().makeTranslation(0, 11.8, 1.7));
  b.mesh(new THREE.TorusGeometry(1.32, 0.17, 6, 28), 'metal#3a3428', new THREE.Matrix4().makeTranslation(0, 11.8, 1.72));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.beam(V(Math.sin(a) * 0.95, 11.8 + Math.cos(a) * 0.95, 1.76), V(Math.sin(a) * 1.15, 11.8 + Math.cos(a) * 1.15, 1.76), 0.06, 'paint#1a1a1a'); }
  b.beam(V(0, 11.8, 1.8), V(0.55, 12.2, 1.8), 0.09, 'paint#1a1a1a').beam(V(0, 11.8, 1.8), V(-0.05, 12.75, 1.8), 0.07, 'paint#1a1a1a');
  b.hip(0, 14, -5.7, 13, 14.5, 3.6, 'tile#b05438', { over: 0.4 });
  b.sign(sign, 0, 9.05, 2.42, { width: 8.6 });
}
// City Hall: ornate ochre front with a clock tower, red roofs and red-and-gold
function cityHall(b, flag) {
  const wall = 'plaster#f0c870', trim = 'paint#faf3e0';
  b.box(-28, -1, -12, 28, 0.8, 8, 'stone#c0b49c');
  for (const [x0, x1, h, z] of [[-26, -15, 11.5, 1], [-15, -5, 9.6, 0], [5, 15, 9.6, 0], [15, 26, 11.5, 1]]) {
    b.box(x0, 0.8, -10, x1, h, z, wall);
    archRow(b, x0, x1, 0.8, z + 0.02, 3, { wall, h: 4.6, fill: 'door#6a4a30' });
    archRow(b, x0, x1, 5.4, z + 0.02, 3, { wall, h: h - 5.4, fill: 'archwindow#d8c8a0' });
    b.hip((x0 + x1) / 2, h + 0.2, (z - 10) / 2, x1 - x0, z + 10, 2.8, 'tile#b4482c', { over: 0.45 });
  }
  b.box(-5, 0.8, -10, 5, 14, 2, wall);
  archRow(b, -5, 5, 0.8, 2.02, 3, { wall, h: 4.8, fill: 'door#6a4a30' });
  archRow(b, -5, 5, 5.6, 2.02, 3, { wall, h: 4.6, fill: 'archwindow#d8c8a0' });
  b.gable(0, 14, 0.4, 10.4, 3.6, 3, 'tile#b4482c', { over: 0.3, wall: trim });
  b.box(-2.6, 14, -5, 2.6, 21, 0.2, wall);
  b.mesh(new THREE.CircleGeometry(1.1, 24), { l: 'paint', c: '#fbf7e8', glow: 0.4 }, new THREE.Matrix4().makeTranslation(0, 18.6, 0.25));
  b.mesh(new THREE.TorusGeometry(1.18, 0.15, 5, 24), 'metal#4a3c20', new THREE.Matrix4().makeTranslation(0, 18.6, 0.27));
  b.beam(V(0, 18.6, 0.32), V(0.6, 18.9, 0.32), 0.07, 'paint#222').beam(V(0, 18.6, 0.32), V(0, 19.45, 0.32), 0.06, 'paint#222');
  b.box(-3, 21, -5.4, 3, 21.6, 0.6, trim);
  b.lathe(0, 21.6, -2.4, [[2.6, 0], [2.4, 1.2], [1.6, 2.4], [0.3, 3.2], [0.1, 4.6]], 'tile#b4482c', { seg: 16 });
  b.at(0, 0, -2.4, 0, () => flagPole(b, flag, 27));
  for (const x of [-14, -7, 7, 14]) b.at(x, 0, 5.5, 0, () => flagPole(b, flag, 7));
}
// Saigon Opera House: cream front under a great half-dome arch
function operaHouse(b) {
  const wall = 'plaster#f2e6cc', trim = 'paint#fbf8ee';
  b.box(-16, -1, -22, 16, 1.6, 8, 'stone#cabfa8');
  for (let i = 0; i < 5; i++) b.box(-9 + i * 0.2, i * 0.32, 8 - i * 0.5, 9 - i * 0.2, (i + 1) * 0.32, 10.5 - i * 0.5, 'stone#d8d0bc');
  b.box(-14, 1.6, -20, 14, 13, 3, wall);
  for (const s of [-1, 1]) {
    archRow(b, s > 0 ? 7 : -14, s > 0 ? 14 : -7, 1.6, 3.02, 2, { wall, h: 5.6 });
    archRow(b, s > 0 ? 7 : -14, s > 0 ? 14 : -7, 7.2, 3.02, 2, { wall, h: 5.4 });
  }
  b.box(-7, 1.6, -19, 7, 14.5, 4.4, wall);
  b.opening(-4.6, 1.6, 4.6, 12.8, 4.42, 'archwindow#e8d090', { wall, frame: trim, depth: 1.0, sill: false });
  b.mesh(new THREE.TorusGeometry(5.1, 0.5, 7, 34, Math.PI), trim, new THREE.Matrix4().makeTranslation(0, 10.4, 4.9));
  b.mesh(new THREE.TorusGeometry(5.9, 0.25, 6, 34, Math.PI), 'paint#e8d8b0', new THREE.Matrix4().makeTranslation(0, 10.4, 4.7));
  for (const x of [-6.2, -4.9, 4.9, 6.2]) b.cyl(x, 1.6, 5.4, 0.32, 0.28, 8.6, trim, { seg: 10 });
  b.box(-7.2, 10.2, 4.3, -4.3, 10.9, 6, trim).box(4.3, 10.2, 4.3, 7.2, 10.9, 6, trim);
  b.gable(0, 16.2, -0.4, 14.6, 9.6, 3.4, 'tile#a8583c', { over: 0.3, wall: trim });
  b.box(-7.3, 14.5, -5.2, 7.3, 16.2, 4.7, wall);
  b.hip(0, 13.2, -12, 28, 16, 3.8, 'tile#a8583c', { over: 0.4 });
  for (const x of [-12, 12]) { blob(b, x, 14.3, 3, 0.5, 1.1, 0.5, 'marble#f0ebde'); b.box(x - 0.6, 13, 2.4, x + 0.6, 13.6, 3.6, trim); }
}
// Bến Thành market: long low hall with the clock tower over its main gate
function benThanh(b, sign) {
  const wall = 'plaster#efe0b8', trim = 'paint#8c5a36';
  b.box(-26, -1, -16, 26, 0.3, 8, 'paving#bcb4a2');
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 6 : -25, x1 = s > 0 ? 25 : -6;
    b.box(x0, 0.3, -14, x1, 5.2, 2, wall);
    b.facade({ x0, x1, y0: 0.3, z: 3.4, floors: 1, fh: 4, bays: 6, wall, shop: true, frame: trim, cornice: false });
    b.box(x0, 4.3, 2, x1, 4.7, 4.6, 'tile#b05c38', { bottom: true });
    b.hip((x0 + x1) / 2, 5.2, -6, x1 - x0, 16, 3.6, 'tile#b05c38', { over: 0.5 });
  }
  b.box(-6, 0.3, -12, 6, 10.5, 5, wall);
  b.opening(-3.2, 0.3, 3.2, 7.4, 5.02, 'door#4a3424', { wall, frame: trim, depth: 0.8, sill: false });
  b.mesh(new THREE.TorusGeometry(3.45, 0.3, 6, 26, Math.PI), trim, new THREE.Matrix4().makeTranslation(0, 5.9, 5.2));
  b.sign(sign, 0, 8.55, 5.1, { width: 9.6, edge: 'metal#3a2a1a' });
  b.hip(0, 10.5, -3.4, 12.4, 17.4, 2.6, 'tile#b05c38', { over: 0.5 });
  // the square clock tower with a face on every side
  b.box(-2.3, 10.5, 0.2, 2.3, 17, 4.8, wall);
  for (const [x, z, ry] of [[0, 4.82, 0], [2.32, 2.5, Math.PI / 2], [-2.32, 2.5, -Math.PI / 2], [0, 0.18, Math.PI]]) {
    b.at(x, 14.6, z, ry, () => {
      b.mesh(new THREE.CircleGeometry(1.35, 26), { l: 'paint', c: '#fbf7e8', glow: 0.55 }, new THREE.Matrix4().makeTranslation(0, 0, 0.02));
      b.mesh(new THREE.TorusGeometry(1.42, 0.16, 5, 26), 'metal#3a2c18', new THREE.Matrix4().makeTranslation(0, 0, 0.04));
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.beam(V(Math.sin(a) * 1.0, Math.cos(a) * 1.0, 0.08), V(Math.sin(a) * 1.22, Math.cos(a) * 1.22, 0.08), 0.07, 'paint#1a1a1a'); }
      b.beam(V(0, 0, 0.1), V(-0.6, 0.35, 0.1), 0.1, 'paint#1a1a1a').beam(V(0, 0, 0.1), V(0.05, 1.0, 0.1), 0.07, 'paint#1a1a1a');
    });
  }
  b.box(-2.8, 17, -0.3, 2.8, 17.5, 5.3, trim);
  b.pyramid(0, 17.5, 2.5, 5.4, 5.4, 2.8, 'tile#b05c38');
  b.beam(V(0, 20.3, 2.5), V(0, 22, 2.5), 0.12, 'metal#d8b450');
}
// old Đồng Khởi shop block: arcade, green shutters, balconies of wrought iron
function colonial(b, rnd, sign) {
  const w = 16, wall = pick(rnd, ['plaster#e8d0a0', 'plaster#f0e4cc', 'plaster#d8b88c']);
  b.box(-w / 2, -1, -9, w / 2, 0.2, 5, 'paving#b8b0a0');
  b.box(-w / 2, 0.2, -8, w / 2, 11.6, 0, wall);
  archRow(b, -w / 2, w / 2, 0.2, 0.02, 5, { wall, h: 4.2, fill: 'shop' });
  for (const y of [4.4, 8]) {
    b.facade({ x0: -w / 2, x1: w / 2, y0: y, z: 0.04, floors: 1, fh: 3.6, bays: 6, wall, win: 'shutters#3c6c54', ww: 0.5, wh: 0.74, frame: 'paint#f8f2e2', cornice: true });
    b.box(-w / 2, y - 0.1, 0, w / 2, y + 0.08, 0.95, 'paint#f0e8d4', { bottom: true });
    b.railing(V(-w / 2, y + 0.08, 0.9), V(w / 2, y + 0.08, 0.9), 0.95, 'metal#2a2e32', { gap: 0.22 });
  }
  b.hip(0, 11.6, -4, w, 8.4, 2.6, 'tile#a85438', { over: 0.5 });
  b.sign(sign, 0, 4.1, 1.1, { width: 6.4, back: true });
  for (let i = 0; i < 5; i++) { const x = -6 + i * 3; blob(b, x, 0.55, 1.2, 0.4, 0.45, 0.4, 'leaf#3c6a22'); b.cyl(x, 0.2, 1.2, 0.3, 0.36, 0.4, 'paint#a85434', { seg: 9 }); }
}
// a modern glass tower, plain and unbranded
function glassTower(b, rnd, { w = 18, floors = 30, tone = '#7ca4c0', crown = 0 } = {}) {
  const fh = 3.4, H = floors * fh, d = w * 0.85;
  b.box(-w / 2 - 4, -1, -d / 2 - 4, w / 2 + 4, 7, d / 2 + 4, 'stone#b8b4ac');
  b.quad(V(-w / 2 - 3, 0.5, d / 2 + 4.05), V(w / 2 + 3, 0.5, d / 2 + 4.05), V(w / 2 + 3, 5.5, d / 2 + 4.05), V(-w / 2 - 3, 5.5, d / 2 + 4.05), 'window');
  const steps = crown ? [[1, 0.6], [0.82, 0.82], [0.6, 1]] : [[1, 1]];
  let y0 = 7, f0 = 0;
  for (const [k, top] of steps) {
    const hw = w * k / 2, hd = d * k / 2, y1 = 7 + H * top;
    b.box(-hw, y0, -hd, hw, y1, hd, { l: 'glass', c: tone, glow: 0.25, metal: 0.75, rough: 0.12 });
    for (let y = y0 + fh; y < y1; y += fh) b.box(-hw - 0.08, y, -hd - 0.08, hw + 0.08, y + 0.28, hd + 0.08, 'metal#c4ccd4');
    for (let x = -hw; x <= hw + 0.1; x += hw / 2) b.box(x - 0.1, y0, hd - 0.02, x + 0.1, y1 + 1.2, hd + 0.22, 'metal#dce2e8');
    y0 = y1; f0++;
  }
  b.beam(V(0, y0, 0), V(0, y0 + 14, 0), 0.5, 'metal#c8d0d8');
  for (let i = 0; i < 16; i++) blob(b, range(rnd, -w / 3, w / 3), 7 + range(rnd, 4, H - 4), d / 2 + 0.1, 0.5, 0.5, 0.1, { l: 'paint', c: '#ffe8a8', glow: 1.6 });
}
// Tết: a red banner stretched over the street
function tetBanner(b, sign, half) {
  for (const s of [-1, 1]) { b.cyl(s * (half + 0.6), -0.3, 0, 0.11, 0.09, 8, 'metal#b0b4b8', { seg: 8 }); b.sign(flagCache, s * (half + 0.6) - s * 0.75, 7.2, 0, { width: 1.4, back: true }); }
  b.beam(V(-half - 0.6, 6.4, 0), V(half + 0.6, 6.4, 0), 0.04, 'metal#888');
  b.sign(sign, 0, 5.85, 0.03, { width: Math.min(14, half * 1.5), back: true });
  for (let i = -6; i <= 6; i++) { const x = i * (half / 6.6); blob(b, x, 5.0 + (i % 2) * 0.15, 0, 0.28, 0.34, 0.28, { l: 'fabric', c: '#d81c14', glow: 0.55 }); b.beam(V(x, 6.4, 0), V(x, 5.3, 0), 0.02, 'paint#c89428'); b.beam(V(x, 4.66, 0), V(x, 4.3, 0), 0.06, 'fabric#e8a818'); }
}
let flagCache = null;
// Tết flower display: beds of yellow mai and chrysanthemum, a blessing board and kumquats
function flowerDisplay(b, rnd, board) {
  b.box(-1.8, -0.4, -6, 1.8, 0.25, 6, 'stone#d8d0c0').box(-1.6, 0.25, -5.8, 1.6, 0.34, 5.8, 'leaf#3c6a20');
  for (let i = 0; i < 300; i++) {
    const x = range(rnd, -1.5, 1.5), z = range(rnd, -5.6, 5.6), wave = Math.sin(z * 1.1 + x * 0.8);
    const c = wave > 0.35 ? '#f8c414' : wave < -0.35 ? '#e8281c' : (i % 2 ? '#f4f0e8' : '#f08a10');
    blob(b, x, 0.46 + Math.max(0, 0.4 - Math.abs(x) * 0.25) + rnd() * 0.08, z, 0.14, 0.1, 0.14, `paint${c}`, dot);
  }
  // kumquat trees in glazed pots
  for (const z of [-4.2, 4.2]) {
    b.lathe(0, 0.3, z, [[0.3, 0], [0.5, 0.35], [0.46, 0.7]], 'paint#1c4c8c', { seg: 12 });
    for (let i = 0; i < 6; i++) blob(b, range(rnd, -0.25, 0.25), 1.2 + i * 0.22, z + range(rnd, -0.25, 0.25), 0.5 - i * 0.06, 0.3, 0.5 - i * 0.06, 'leaf#2c5c1c');
    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, y = 1.05 + rnd() * 1.4, r = 0.55 * (1 - (y - 1) / 2); blob(b, Math.cos(a) * r, y, z + Math.sin(a) * r, 0.055, 0.055, 0.055, { l: 'paint', c: '#ff9a0c', glow: 0.2 }); }
  }
  b.beam(V(-1.1, 0.3, 0), V(-1.1, 2.4, 0), 0.08, 'wood#8a2a18').beam(V(1.1, 0.3, 0), V(1.1, 2.4, 0), 0.08, 'wood#8a2a18');
  b.sign(board, 0, 2.55, 0, { width: 2.7, back: true });
}
// women in áo dài posing among the flowers
function aoDai(b, x, z, ry, colour, rnd) {
  b.at(x, 0, z, ry, () => {
    person(b, { pose: 'stand', top: colour, bottom: '#f4f2ec', long: true, hat: rnd() < 0.4 ? 'non' : 'none', skin: SKIN[2], k: 0.96 });
    for (const [s, m] of [[1, `fabric${colour}`], [-1, `fabric${colour}`]]) b.quad(V(-0.2 * s, 0.22, 0.14 * s), V(0.2 * s, 0.22, 0.14 * s), V(0.15 * s, 1.02, 0.13 * s), V(-0.15 * s, 1.02, 0.13 * s), m, { double: true });
  });
}
// lion dance: the bright lion head, the cloth body over two dancers, and the drum
function lion(b, rnd, c1 = '#e8a40c', c2 = '#c81c14') {
  const fur = 'fabric#f6f2e6';
  blob(b, 0, 2.05, 0.95, 0.72, 0.64, 0.62, `paint${c1}`);
  blob(b, 0, 2.65, 1.05, 0.5, 0.3, 0.42, `paint${c2}`);
  blob(b, 0, 1.68, 1.42, 0.58, 0.18, 0.34, `paint${c2}`);
  blob(b, 0, 1.44, 1.36, 0.46, 0.12, 0.3, `paint${c1}`);
  for (let i = -5; i <= 5; i++) { blob(b, i * 0.1, 1.82 - Math.abs(i) * 0.012, 1.55, 0.05, 0.08, 0.05, fur); blob(b, i * 0.13, 2.42 + 0.02 * Math.abs(i), 1.5 - Math.abs(i) * 0.05, 0.1, 0.07, 0.07, fur); }
  for (const s of [-1, 1]) {
    blob(b, s * 0.33, 2.24, 1.49, 0.2, 0.22, 0.14, 'paint#fbfbf4'); blob(b, s * 0.33, 2.24, 1.62, 0.09, 0.1, 0.05, { l: 'paint', c: '#14100c', glow: 0 });
    blob(b, s * 0.62, 2.72, 0.75, 0.2, 0.3, 0.1, `paint${c2}`);
    for (let i = 0; i < 9; i++) blob(b, s * (0.7 + 0.02 * i), 2.55 - i * 0.12, 1.0 - i * 0.05, 0.12, 0.1, 0.12, fur);
  }
  b.cyl(0, 2.85, 1.2, 0.09, 0.02, 0.42, `paint${c1}`, { seg: 8 });
  blob(b, 0, 2.85, 1.45, 0.11, 0.11, 0.07, { l: 'metal', c: '#e8f0f4', metal: 0.9, rough: 0.1 });
  // the body cloth, scalloped, with two pairs of dancing legs under it
  for (let i = 0; i < 8; i++) {
    const z0 = 0.5 - i * 0.3, y = 1.75 + Math.sin(i * 0.8) * 0.18 - (i > 5 ? (i - 5) * 0.2 : 0), m = `fabric${i % 2 ? c1 : c2}`;
    for (const s of [-1, 1]) b.quad(V(0, y + 0.35, z0), V(0, y + 0.33, z0 - 0.3), V(s * 0.55, y - 0.45, z0 - 0.3), V(s * 0.55, y - 0.43, z0), m, { double: true });
    for (const s of [-1, 1]) blob(b, s * 0.55, y - 0.5, z0 - 0.15, 0.06, 0.12, 0.16, fur);
  }
  for (const z of [0.35, -1.35]) for (const s of [-1, 1]) { limb(b, V(s * 0.16, 1.1, z), V(s * 0.22, 0.55, z + 0.1), 0.13, `fabric${c1}`); limb(b, V(s * 0.22, 0.55, z + 0.1), V(s * 0.2, 0.08, z), 0.09, `fabric${c2}`); blob(b, s * 0.2, 0.06, z + 0.08, 0.1, 0.06, 0.17, fur); }
}
function lionDrum(b) {
  b.lathe(0, 0.55, 0, [[0.55, 0], [0.72, 0.35], [0.55, 0.72]], 'paint#b81c14', { seg: 16 });
  b.cyl(0, 1.27, 0, 0.55, 0.55, 0.03, 'fabric#e8d8b0', { seg: 16 });
  for (const s of [-1, 1]) b.beam(V(s * 0.5, 0, 0), V(s * 0.42, 0.75, 0), 0.07, 'wood#6a4428');
  person(b, { x: 0, z: -0.85, pose: 'stand', top: '#d8201c', bottom: '#e8a010', hat: 'scarf', helmet: '#e8a010' });
  for (const s of [-1, 1]) b.beam(V(s * 0.2, 1.55, -0.45), V(s * 0.12, 1.32, -0.12), 0.03, 'wood#c8a060');
}
// carrying pole with two baskets of fruit or snacks, the street vendor's shop
function ganh(b, rnd) {
  person(b, { pose: 'walk', top: pick(rnd, ['#7a5a8a', '#5a6c4c', '#8a6a5a', '#44546c']), bottom: '#26262c', hat: 'non', long: true, skin: SKIN[3], mask: rnd() < 0.5 ? '#c8c0b0' : null });
  b.beam(V(-0.95, 1.5, 0), V(0.95, 1.5, 0), 0.05, 'wood#a9885a');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) b.beam(V(s * 0.9, 1.5, 0), V(s * 0.9 + Math.cos(i * 1.571) * 0.3, 0.62, Math.sin(i * 1.571) * 0.3), 0.012, 'paint#3a2a1a');
    b.lathe(s * 0.9, 0.35, 0, [[0.2, 0], [0.34, 0.2], [0.36, 0.27]], 'thatch#b89458', { seg: 12 });
    for (let i = 0; i < 16; i++) blob(b, s * 0.9 + range(rnd, -0.22, 0.22), 0.66 + rnd() * 0.08, range(rnd, -0.22, 0.22), 0.09, 0.08, 0.09, s < 0 ? pick(rnd, ['paint#e8a41c', 'leaf#6c9c2a', 'paint#d83c2c']) : pick(rnd, ['fabric#f4f0e0', 'paint#e8d488']));
  }
}
// cà phê bệt: students on newspapers on the pavement with their iced coffee
function cafeBet(b, rnd) {
  for (let i = 0; i < 9; i++) {
    const x = range(rnd, -3.6, 3.6), z = range(rnd, -1.4, 1.4);
    b.box(x - 0.32, 0.005, z - 0.3, x + 0.32, 0.02, z + 0.3, 'paint#d8d4c8');
    person(b, { x, y: -0.38, z, ry: rnd() * 6, pose: 'sit', top: pick(rnd, SHIRTS), skin: pick(rnd, SKIN), long: rnd() < 0.5 });
    b.cyl(x + 0.45, 0, z + 0.2, 0.045, 0.055, 0.14, 'glass#8a5a30', { seg: 7 });
  }
  b.cyl(4.4, 0.0, -0.8, 0.22, 0.22, 0.5, 'paint#d8362c', { seg: 9 });
  person(b, { x: 4.9, z: -0.7, pose: 'bend', top: '#6c8cb0', hat: 'non' });
}
// the leaning single pylon of the new bridge over the river
function sgBridge(b) {
  const L = 300;
  b.box(-4, 7, -8, L, 8.6, 8, 'concrete#d0d4d8', { bottom: true });
  for (let x = 20; x < L; x += 36) b.box(x - 2.2, -6, -5, x + 2.2, 7, 5, 'concrete#c0c4c8');
  for (const z of [-7.8, 7.8]) b.railing(V(-4, 8.6, z), V(L, 8.6, z), 1.1, 'metal#e8ecf0', { gap: 6, post: 0.1 });
  const top = V(152, 96, 0), foot = V(118, 0, 0);
  for (const s of [-1, 1]) b.beam(V(foot.x, -4, s * 9), V(134, 52, s * 3.4), 3.4, 'paint#f0f2f4').beam(V(134, 52, s * 3.4), V(top.x, top.y, s * 0.6), 2.6, 'paint#f0f2f4');
  b.box(top.x - 2.4, 92, -1.8, top.x + 2.4, 100, 1.8, 'paint#f4f6f8');
  for (let i = 1; i <= 9; i++) for (const z of [-7, 7]) {
    b.beam(V(134 + i * 1.9, 52 + i * 4.6, z * 0.12), V(150 + i * 14.5, 8.8, z), 0.22, { l: 'paint', c: '#e8f0ff', glow: 0.55 });
    if (i < 8) b.beam(V(134 + i * 1.9, 52 + i * 4.6, z * 0.12), V(122 - i * 13.5, 8.8, z), 0.22, { l: 'paint', c: '#e8f0ff', glow: 0.55 });
  }
  blob(b, top.x, 101.5, 0, 1.4, 1.4, 1.4, { l: 'paint', c: '#ff3c2c', glow: 2.4 });
}
// the river water bus, yellow and white
function waterBus(b, flag) {
  b.hull(0, 0.1, 0, 20, 5.4, 1.3, 'paint#f2f0ea', { sheer: 0.5, rim: 'paint#f0b41c', stern: 0.75, seg: 14, deck: 'metal#a0a4a8' });
  for (const s of [-1, 1]) b.at(-1, 1.3, s * 2.3, s > 0 ? 0 : Math.PI, () => b.facade({ x0: -7, x1: 7, y0: 0, z: 0, floors: 1, fh: 2.3, bays: 8, wall: 'paint#f0b41c', win: 'window', ww: 0.84, wh: 0.66, frame: 'paint#f4f2ec', cornice: false }));
  b.box(-8.4, 3.6, -2.5, 6.6, 3.82, 2.5, 'paint#f2f0ea', { bottom: true });
  b.sign(flag, -9.3, 4.4, 0, { width: 1.2, back: false }).sign(flag, -9.3, 4.4, 0, { width: 1.2, back: false, ry: Math.PI });
  b.beam(V(-9.2, 1.4, 0), V(-9.2, 4.8, 0), 0.06, 'metal#c8ccd0');
}
// motorbikes without end: near ones in full, the rest as light shapes
function swarm(f, variants, { lanes, spacing = 6.5, back = 90, front = 300, near = 55, seed = 4 }) {
  const r = rng(seed), L = back + front, bikes = [];
  for (const [d, dir] of lanes) for (let u = r() * spacing; u < L; u += spacing * (0.45 + r() * 1.1)) {
    bikes.push({ u, d: d + (r() - 0.5) * 0.55, dir, v: (dir > 0 ? 8.4 : 8.8) + r() * 3.4, k: (r() * variants.length) | 0, phase: r() * 6 });
  }
  const make = (geo, mat, cap, shadow) => {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.count = 0;
    f.group.add(m); f.own(m);
    return m;
  };
  const meshes = variants.map((v, k) => {
    const cap = bikes.filter((q) => q.k === k).length + 1;
    return [make(v.full[0], v.full[1], cap, true), make(v.far[0], v.far[1], cap, false)];
  });
  const o = new THREE.Object3D();
  const update = ({ t = 0, s: here = 0 } = {}) => {
    meshes.forEach((m) => { m[0].count = 0; m[1].count = 0; });
    for (const q of bikes) {
      const rel = ((((q.u + q.dir * q.v * t - here) % L) + L) % L) - back;
      const s = here + rel;
      if (s < 0) continue;
      const isNear = rel > -25 && rel < near;
      const m = meshes[q.k][isNear ? 0 : 1];
      o.position.set(f.roadX(s) + q.d + Math.sin(t * 0.7 + q.phase) * 0.12, f.roadY(s) + 0.01, -(s - f.zero));
      o.rotation.set(0, f.heading(s) + (q.dir > 0 ? Math.PI : 0), 0);
      o.updateMatrix();
      m.setMatrixAt(m.count++, o.matrix);
    }
    meshes.forEach((m) => m.forEach((x) => { x.instanceMatrix.needsUpdate = true; }));
  };
  update({ t: 0, s: f.at });
  return update;
}

function sgInit(assets, kit) {
  const t = toolbox(assets, kit, 410);
  const { parts, leafMat } = t;
  const flag = flagSign(kit);
  flagCache = flag;
  const sg = signSet(kit, [
    ['PHỞ BÒ · PHỞ GÀ', '#a8201c', '#ffe9a0'], ['CƠM TẤM SƯỜN BÌ CHẢ', '#1f5c9c'], ['HỦ TIẾU NAM VANG', '#0f6a50'], ['CÀ PHÊ SỮA ĐÁ', '#4a2a14', '#f4e8c0'],
    ['BÁNH MÌ THỊT', '#d8921c', '#2a1408'], ['SỬA XE · VÁ VỎ', '#1c3a6a', '#ffd35c'], ['TIỆM VÀNG KIM PHÁT', '#8a1410', '#ffd35c'], ['NHÀ THUỐC TÂY', '#1c7c4c'], ['ÁO DÀI MAY ĐO', '#5a1c5c', '#f8d8e8'],
  ]);
  const postSign = kit.sign({ w: 7, h: 0.8, lines: [{ t: 'BƯU ĐIỆN THÀNH PHỐ', size: 0.42, font: kit.fonts.serif }], bg: '#f8f0dc', fg: '#3a2a14', border: '#8a6a3a', lit: 0.3 });
  const marketSign = kit.sign({ w: 8, h: 1.1, lines: [{ t: 'CHỢ BẾN THÀNH', size: 0.6, font: kit.fonts.serif }], bg: '#2a1c10', fg: '#ffd35c', border: '#ffd35c', lit: 0.8 });
  const tet = kit.sign({ w: 12, h: 1.0, lines: [{ t: 'CHÚC MỪNG NĂM MỚI · XUÂN AN KHANG', size: 0.46, weight: 800 }], bg: '#c41410', fg: '#ffe25c', border: '#ffe25c', lit: 0.6, ppm: 90 });
  const board = kit.sign({ w: 2.7, h: 0.9, lines: [{ t: 'TẾT SUM VẦY', size: 0.4, font: kit.fonts.serif, weight: 800 }, { t: 'Đường hoa Nguyễn Huệ', size: 0.2 }], bg: '#a81410', fg: '#ffe25c', border: '#ffe25c', lit: 0.6 });

  t.tree('sg_sao', (b, s) => dipterocarp(b, s, rng(411)), (b, s) => dipterocarp(b, s, rng(411), { lite: true }));
  t.tree('sg_me', (b, s) => broadleaf(b, s, rng(412), { h: 10, crown: 4.4, flat: 0.7, cards: 62, cell: LEAF.fine, size: 2.0, colours: ['#4c7826', '#629030', '#78a23a'] }), farCrown(kit, leafMat, ['#547c28', '#6a942e'], 7, 3.8, LEAF.fine));
  t.tree('sg_mai', (b, s) => broadleaf(b, s, rng(413), { h: 3.2, crown: 1.7, flat: 0.8, cards: 14, size: 0.8, clear: 0.34, flower: '#ffc814', flowers: 70, trunk: 'bark#6a5440' }), farCrown(kit, leafMat, ['#f4bc10', '#ffd030'], 2.2, 1.5));
  t.tree('sg_paper', (b, s) => broadleaf(b, s, rng(414), { h: 4.2, crown: 2.4, flat: 0.6, cards: 26, flower: '#e0287c', flowers: 46 }), farCrown(kit, leafMat, ['#c82470', '#4a7a26'], 3, 2.2));
  t.tree('sg_coco', (b, s) => coconut(b, s, rng(415)), (b, s) => coconut(b, s, rng(415), { lite: true }));
  t.leaves('sg_bush', (s) => bush(s, rng(416), { r: 0.8, h: 0.8, n: 14, colours: ['#38661e', '#4c822a'] }), true);

  for (let i = 0; i < 6; i++) t.make(`sg_house${i}`, (b) => {
    const o = { w: [4.2, 3.6, 5, 4.4, 3.8, 4.8][i], floors: [4, 3, 5, 3, 6, 4][i], colour: PASTEL[[0, 1, 2, 3, 4, 7][i]], sign: sg[[0, 1, 2, 3, 6, 4][i]], roof: i === 3 ? 'tile' : 'flat' };
    tubeHouse(b, rng(420 + i), o);
  });
  for (let i = 0; i < 6; i++) {
    const o = { w: [4.2, 3.6, 5, 4.4, 3.8, 4.8][i], floors: [4, 3, 5, 3, 6, 4][i], colour: PASTEL[[0, 1, 2, 3, 4, 7][i]], sign: sg[[0, 1, 2, 3, 6, 4][i]], roof: i === 3 ? 'tile' : 'flat' };
    const [lod] = kit.make((b) => tubeFar(b, o));
    parts[`sg_house${i}`].lod = lod;
  }
  for (let v = 0; v < 2; v++) t.make(`sg_colonial${v}`, (b) => colonial(b, rng(430 + v), sg[[8, 7][v]]));
  for (let v = 0; v < 3; v++) t.make(`sg_tower${v}`, (b) => glassTower(b, rng(432 + v), { w: [20, 16, 24][v], floors: [30, 40, 24][v], tone: ['#7ca4c0', '#90b4b8', '#b0b8c4'][v], crown: v === 1 ? 1 : 0 }));
  t.make('sg_cathedral', cathedral);
  t.make('sg_post', (b) => postOffice(b, postSign));
  t.make('sg_cityhall', (b) => cityHall(b, flag));
  t.make('sg_opera', operaHouse);
  t.make('sg_benthanh', (b) => benThanh(b, marketSign));
  t.make('sg_banner', (b) => tetBanner(b, tet, 8.9));
  for (let v = 0; v < 2; v++) t.make(`sg_flower${v}`, (b) => flowerDisplay(b, rng(440 + v), board));
  t.make('sg_aodai', (b) => { const r = rng(442); ['#e8344c', '#f8c41c', '#3c8cc8'].forEach((c, i) => aoDai(b, (i - 1) * 0.85, (i % 2) * 0.4, r() * 0.5 - 0.25, c, r)); person(b, { x: 0.3, z: 2.4, ry: Math.PI, pose: 'bend', top: '#33384a' }); });
  t.make('sg_lion0', (b) => lion(b, rng(443)));
  t.make('sg_lion1', (b) => lion(b, rng(444), '#e8301c', '#f4f0e4'));
  t.make('sg_drum', lionDrum);
  for (let v = 0; v < 2; v++) t.make(`sg_ganh${v}`, (b) => ganh(b, rng(445 + v)));
  t.make('sg_cafebet', (b) => cafeBet(b, rng(448)));
  for (let v = 0; v < 2; v++) t.make(`sg_stall${v}`, (b) => marketStall(b, sg[v ? 4 : 8], rng(450 + v), v + 1));
  t.make('sg_eat', (b) => eatery(b, rng(452)));
  t.make('sg_cart', (b) => foodCart(b, sg[4], rng(453)));
  t.make('sg_cart2', (b) => foodCart(b, sg[3], rng(454)));
  t.make('sg_bikes', (b) => parkedBikes(b, rng(455), 8));
  t.make('sg_pole', utilityPole);
  t.small('sg_lamp', (b) => streetLamp(b, { h: 8, arm: 1.8 }));
  t.make('sg_flag', (b) => flagPole(b, flag, 6));
  t.make('sg_quay', (b) => {
    b.box(-0.4, -6, -10, 0.4, 0.3, 10, 'stone#a8a294');
    b.railing(V(0, 0.3, -10), V(0, 0.3, 10), 1.0, 'metal#3a4650', { gap: 1.2, post: 0.07 });
  });
  t.make('sg_bridge', sgBridge);
  t.make('sg_waterbus', (b) => waterBus(b, flag));
  t.make('sg_cargo', cargoShip);
  t.make('sg_lotus', (b) => {
    // drifting water hyacinth, a constant sight on the Sài Gòn river
    const r = rng(456);
    for (let i = 0; i < 40; i++) { const x = range(r, -3, 3), z = range(r, -2, 2); b.tri(V(x, 0.02, z), V(x + 0.35, 0.16, z - 0.15), V(x + 0.3, 0.05, z + 0.3), 'leaf#4c7c24'); b.tri(V(x, 0.02, z), V(x - 0.3, 0.05, z + 0.25), V(x - 0.3, 0.14, z - 0.2), 'leaf#5c902c'); }
  });
  // motorbike variants for the swarm
  const variants = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const r = rng(470 + i);
    const look = riderLook(r), back = i % 3 === 0 ? riderLook(r) : null, paint = pick(r, BODIES);
    const full = kit.make((b) => scooter(b, { paint, rider: look, pillion: back, cargo: i === 4 }));
    const far = kit.make((b) => scooterFar(b, { paint, top: look.top, helmet: look.helmet, two: !!back }));
    kit.own(full[0]); kit.own(far[0]);
    return { full, far };
  });

  const populate = (f) => {
    const r = f.rnd;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, edge = f.half + seg.pavement;
      if (id === 'bason') {
        if (s % 20 === 10) f.put('sg_quay', s, 25.4, { y: f.roadY(s) - 0.3, rot: f.heading(s) });
        if (s % 27 === 8) f.put('sg_lotus', s, 32 + r() * 60, { y: f.level + 0.02, rot: r() * TAU });
        if (s % 80 === 33) f.put('sg_tower' + ((r() * 3) | 0), s, 320 + r() * 120, { y: 3, rot: r() });
      }
      if (s % 26 === 6 && id !== 'bason') f.put('sg_lamp', s, edge - 0.4, { y: f.roadY(s), rot: f.heading(s) + Math.PI * 1.5 });
      const houses = (side, gap, back = 0) => {
        if (s % 5 !== 2) return;
        const d = side * (edge + 6 + back);
        if (r() < gap && f.free(s, d, 2.6)) { f.put(`sg_house${(r() * 6) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 2.6, s + 2.6, d - 5, d + 5); }
      };
      if (id === 'bason') houses(-1, 0.9);
      if (id === 'hem' || id === 'benthanh') { houses(-1, 0.96); houses(1, 0.96); }
      if (id === 'dongkhoi' || id === 'hue') for (const side of [-1, 1]) {
        if (s % 18 !== 9) continue;
        const d = side * (edge + (id === 'hue' ? 12 : 10));
        if (f.free(s, d, 8) && r() < 0.85) { f.put(`sg_colonial${(r() * 2) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 8.5, s + 8.5, d - 6, d + 6); }
      }
      if ((id === 'hem' || id === 'benthanh') && s % 34 === 12) for (const side of [-1, 1]) {
        f.put('sg_pole', s, side * (edge - 0.3), { y: f.roadY(s) - 0.1, rot: f.heading(s) });
      }
      if (id === 'hem' && s % 34 === 12) for (const side of [-1, 1]) for (let i = 0; i < 7; i++) f.cable([s, side * (edge - 0.3 + (i % 3 - 1) * 0.4), f.roadY(s) + 7.6 + (i % 4) * 0.3], [s + 34, side * (edge - 0.3 + ((i + 1) % 3 - 1) * 0.4), f.roadY(s + 34) + 7.5 + ((i + 2) % 4) * 0.3], { sag: 0.4 + (i % 3) * 0.3, radius: 0.016, color: '#151515', parts: 7 });
      if ((id === 'hem' || id === 'benthanh' || id === 'bason') && s % 37 === 17) f.put('sg_bikes', s, -(edge - 0.9), { y: f.roadY(s) + 0.1, rot: f.heading(s) });
      if ((id === 'dongkhoi' || id === 'moi') && s % 110 === 41) for (const side of [-1, 1]) f.put('sg_tower' + ((r() * 3) | 0), s + r() * 30, side * (60 + r() * 70), { y: f.roadY(s) - 0.3, rot: r() * 0.6 });
      if (id === 'moi' && s % 30 === 7) for (const side of [-1, 1]) if (r() < 0.8 && f.free(s, side * (edge + 22), 14)) { f.put('sg_tower' + ((r() * 3) | 0), s, side * (edge + 26 + r() * 10), { face: 'road', y: f.roadY(s) - 0.3 }); f.reserve(s - 15, s + 15, side * (edge + 26) - 14, side * (edge + 26) + 14); }
    }
  };

  const along = (f, s) => f.heading(s) + Math.PI / 2;
  const boats = (f, list) => {
    const meshes = list.map((o) => mover(f, parts[o.part], o.s, o.d, f.level + (o.y || 0), o.rot));
    return ({ t: now }) => meshes.forEach((m, i) => {
      const o = list[i];
      const s = o.s + (o.drift || 0) * ((now + i * 37) % 100 - 50);
      m.position.set(f.roadX(s) + o.d, f.level + (o.y || 0) + 0.05 * Math.sin(now * 1.1 + i * 2), -(s - f.zero));
    });
  };
  const civic = (f, part, side, depth, ds = 14) => {
    const s = f.at + ds, d = side * (f.half + depth);
    f.put(part, s, d, { face: 'road', y: f.roadY(s) - 0.1 });
    f.reserve(s - 28, s + 28, d - 16, d + 16);
  };

  const events = {
    swarm(f) {
      return { update: swarm(f, variants, { lanes: [[7.25, 1], [8.3, 1], [-7.25, -1], [-8.3, -1]], spacing: 6 }) };
    },
    waterbus(f) { const up = boats(f, [{ part: 'sg_waterbus', s: f.at, d: 46, rot: along(f, f.at), y: -0.2, drift: 0.7 }, { part: 'sg_waterbus', s: f.at + 120, d: 96, rot: along(f, f.at) + Math.PI, y: -0.2, drift: -0.6 }]); return { update: up }; },
    thuthiem(f) { f.put('sg_bridge', f.at + 40, f.half + 30, { y: f.level - 1, rot: f.heading(f.at) + 0.2 }); },
    barges(f) { const up = boats(f, [{ part: 'sg_cargo', s: f.at + 30, d: 120, rot: along(f, f.at), y: -0.6, drift: 0.35 }]); return { update: up }; },
    banner(f) { f.put('sg_banner', f.at, 0, { y: f.roadY(f.at), rot: f.heading(f.at) }); },
    vendors(f) { for (let i = 0; i < 5; i++) f.put(`sg_ganh${i % 2}`, f.at + i * 11, (i % 2 ? -1 : 1) * (f.half + 1.4), { y: f.roadY(f.at + i * 11) + 0.1, rot: f.heading(f.at) + (i % 3 ? 0 : Math.PI) }); },
    cafebet(f) { for (let i = 0; i < 3; i++) f.put('sg_cafebet', f.at + i * 12, f.half + 2.6, { y: f.roadY(f.at + i * 12) + 0.1, rot: f.heading(f.at) - Math.PI / 2 }); },
    opera(f) { civic(f, 'sg_opera', -1, 25); },
    cathedral(f) { civic(f, 'sg_cathedral', -1, 32, 20); for (const ds of [-18, 56]) f.put('sg_sao', f.at + ds, -(f.half + 9), { y: f.roadY(f.at) - 0.2, rot: ds }); },
    postoffice(f) { civic(f, 'sg_post', 1, 22); },
    cityhall(f) { civic(f, 'sg_cityhall', -1, 30, 22); },
    flowerstreet(f) {
      for (let i = 0; i < 13; i++) for (const side of [-1, 1]) {
        const s = f.at + i * 14 + (side > 0 ? 7 : 0);
        f.put(`sg_flower${(i + (side > 0 ? 1 : 0)) % 2}`, s, side * (f.half + 3.4), { y: f.roadY(s) - 0.02, rot: f.heading(s) });
        f.put(i % 3 ? 'sg_mai' : 'sg_paper', s + 7, side * (f.half + 3.6), { y: f.roadY(s) - 0.1, rot: i, scale: 0.9 });
      }
      f.reserve(f.at - 8, f.at + 190, -(f.half + 7), -f.half); f.reserve(f.at - 8, f.at + 190, f.half, f.half + 7);
    },
    aodai(f) { for (let i = 0; i < 4; i++) { const side = i % 2 ? -1 : 1; f.put('sg_aodai', f.at + i * 12, side * (f.half + 1.5), { y: f.roadY(f.at + i * 12) + 0.02, rot: f.facing(f.at, side) }); } },
    liondance(f) {
      const lions = [[0, 5.6, 'sg_lion0'], [9, 5.2, 'sg_lion1']].map(([ds, off, p]) => ({ s: f.at + ds, d: off + f.half - 2.6, m: mover(f, parts[p], f.at + ds, off + f.half - 2.6, f.roadY(f.at + ds), f.facing(f.at + ds, 1)) }));
      f.put('sg_drum', f.at + 17, f.half + 3.4, { y: f.roadY(f.at + 17), face: 'road' });
      for (let i = 0; i < 16; i++) f.build((b) => person(b, { pose: i % 5 === 4 ? 'sit' : 'stand', top: SHIRTS[(i * 3) % SHIRTS.length], skin: SKIN[i % SKIN.length], long: i % 3 === 0, k: i % 4 === 3 ? 0.65 : 1 }), f.at - 4 + i * 1.7, f.half + 6 + (i % 3) * 0.7, { y: f.roadY(f.at) - 0.02, rot: -Math.PI / 2 });
      return { update: ({ t: now }) => lions.forEach((l, i) => { const u = now * 2.6 + i * 2; l.m.position.y = f.roadY(l.s) + Math.abs(Math.sin(u)) * 0.45; l.m.rotation.y = f.facing(l.s, 1) + Math.sin(u * 0.53) * 0.6; l.m.rotation.z = Math.sin(u * 0.8) * 0.08; }) };
    },
    market(f) { civic(f, 'sg_benthanh', 1, 24, 24); for (let i = 0; i < 6; i++) f.put(`sg_stall${i % 2}`, f.at - 14 + i * 5, -(f.half + 4.2), { y: f.roadY(f.at) + 0.05, rot: f.heading(f.at) + Math.PI / 2 }); },
    tetmarket(f) {
      for (let i = 0; i < 12; i++) {
        const s = f.at + i * 5, d = f.half + 4.2;
        f.put(i % 3 === 0 ? `sg_stall${i % 2}` : i % 3 === 1 ? 'sg_mai' : 'sg_flower0', s, i % 3 === 2 ? d + 1 : d, { y: f.roadY(s) - 0.02, rot: i % 3 === 0 ? f.heading(s) - Math.PI / 2 : f.heading(s), scale: i % 3 === 2 ? 0.55 : 1 });
      }
      f.reserve(f.at - 6, f.at + 62, f.half, f.half + 9);
    },
    pho(f) { for (let i = 0; i < 4; i++) f.put('sg_eat', f.at + i * 6, f.half + 2.9, { face: 'road', y: f.roadY(f.at + i * 6) + 0.06 }); f.put('sg_cart', f.at + 26, f.half + 2.6, { face: 'road', y: f.roadY(f.at + 26) + 0.1 }); },
    comtam(f) { for (let i = 0; i < 3; i++) f.put('sg_eat', f.at + i * 6.5, -(f.half + 2.9), { face: 'road', y: f.roadY(f.at + i * 6.5) + 0.06 }); },
    banhmi(f) { f.put('sg_cart', f.at, f.half + 2.2, { face: 'road', y: f.roadY(f.at) + 0.1 }); f.put('sg_cart2', f.at + 16, -(f.half + 2.2), { face: 'road', y: f.roadY(f.at + 16) + 0.1 }); for (let i = 0; i < 4; i++) f.build((b) => person(b, { pose: 'stand', top: SHIRTS[i], hat: 'helmet', helmet: HELMETS[i] }), f.at - 1 + i * 0.8, f.half + 1.2, { y: f.roadY(f.at) + 0.1, rot: Math.PI / 2 }); },
    bikeshop(f) { for (let i = 0; i < 4; i++) f.put('sg_bikes', f.at + i * 7, f.half + 1.4, { y: f.roadY(f.at + i * 7) + 0.1, rot: f.heading(f.at) }); f.build((b) => { person(b, { pose: 'squat', top: '#3c4a66' }); b.cyl(0.7, 0, 0.2, 0.28, 0.28, 0.12, 'paint#151515', { seg: 14 }); }, f.at + 12, f.half + 2.6, { y: f.roadY(f.at + 12) + 0.1, rot: -1.5 }); },
    skytower(f) { f.put('sg_tower1', f.at + 60, -(f.half + 34), { face: 'road', y: f.roadY(f.at) - 0.3, scale: 1.35 }); f.put('sg_tower0', f.at + 130, f.half + 36, { face: 'road', y: f.roadY(f.at) - 0.3 }); f.reserve(f.at + 30, f.at + 160, -60, -20); },
    fireworks(f) {
      const up = fireworks(f, [{ s: f.at + 110, d: -60, y: 105 }, { s: f.at + 180, d: 40, y: 125 }, { s: f.at + 260, d: -20, y: 95 }, { s: f.at + 150, d: 90, y: 90 }]);
      return { update: up };
    },
    flags(f) { for (let i = 0; i < 9; i++) for (const s of [-1, 1]) f.put('sg_flag', f.at + i * 8, s * (f.half + 0.7), { y: f.roadY(f.at + i * 8), rot: f.heading(f.at) }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      b.skyline({ seed: 81, count: 420, height: [14, 150], width: [14, 30], colours: ['#c8ccd0', '#dcd4c4', '#a4b4c4', '#e8e0d0', '#b8a898'], haze: 0.38, spread: 2.6, near: 920, depth: 620, spires: 0.02 });
      b.skyline({ seed: 82, count: 260, height: [10, 60], width: [16, 40], colours: ['#c4b8a4', '#d4c8b8', '#a89c90'], haze: 0.55, spread: 3.14, near: 1500, depth: 700 });
    },
  };
}

const SG_GROUND = { verge: ['paving', [0.86, 0.8, 0.72]], land: ['soil', [0.74, 0.72, 0.62]], shore: ['soil', [0.55, 0.5, 0.42]] };

const SAIGON = {
  id: 'vn-saigon',
  country: 'Việt Nam', name: 'TP. Hồ Chí Minh', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Sài Gòn ngày Tết: dòng xe máy, Nhà thờ Đức Bà, Bưu điện, đường hoa và chợ Bến Thành',
  kind: ['city'],
  season: 'spring',
  road: { lanes: 4, laneWidth: 3.25, shoulder: 2.4, surface: 'asphalt', bend: 0.35, height: SG_H, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#6c6444', mix: 0.8, waves: 0.2 },
  times: { dawn: 3, day: 3, sunset: 4, night: 4 },
  weather: { clear: 8, overcast: 2, rain: 1, storm: 0.3, snow: 0, fog: 0.2 },
  air: { tint: '#d4ccbc', mix: 0.18, near: 180, far: 1900 },
  life: [],
  traffic: { density: 0.75, mix: { scooter: 16, moto: 4, taxi: 2, sedan: 1.2, suv: 1.2, minivan: 0.8, bus: 0.8, boxtruck: 0.4 }, local: [] },
  people: { density: 0.95, dress: ['mũ bảo hiểm và khẩu trang', 'áo khoác chống nắng', 'áo dài ngày Tết', 'nón lá', 'áo sơ mi'], activities: ['đi xe máy', 'gánh hàng rong', 'uống cà phê bệt', 'chụp ảnh đường hoa', 'xem múa lân', 'mua hoa Tết'] },
  signs: { style: 'vienna', lang: 'vi', name: 'TP. HỒ CHÍ MINH', alt: 'Quận 1' },
  authentic: {
    swarm: 'Dòng xe máy dày đặc đặc trưng của Sài Gòn',
    waterbus: 'Buýt đường sông Sài Gòn',
    thuthiem: 'Cầu Ba Son một trụ nghiêng nối sang Thủ Thiêm',
    barges: 'Tàu chở hàng và lục bình trên sông Sài Gòn',
    banner: 'Băng rôn đỏ chúc Tết và đèn lồng đỏ giăng ngang đường',
    vendors: 'Gánh hàng rong với đôi quang gánh',
    cafebet: 'Cà phê bệt trên vỉa hè công viên trung tâm',
    opera: 'Nhà hát Thành phố trên đường Đồng Khởi',
    cathedral: 'Nhà thờ Đức Bà bằng gạch đỏ với hai tháp chuông',
    postoffice: 'Bưu điện Trung tâm Sài Gòn màu vàng với đồng hồ',
    cityhall: 'Trụ sở Ủy ban nhân dân Thành phố với tháp đồng hồ',
    flowerstreet: 'Đường hoa Nguyễn Huệ ngày Tết với mai vàng, quất, cúc',
    aodai: 'Người Sài Gòn mặc áo dài chụp ảnh Tết',
    liondance: 'Múa lân ngày Tết',
    market: 'Chợ Bến Thành với tháp đồng hồ',
    tetmarket: 'Chợ hoa Tết ven đường',
    pho: 'Quán phở vỉa hè ghế nhựa',
    comtam: 'Quán cơm tấm Sài Gòn',
    banhmi: 'Xe bánh mì và cà phê sữa đá mang đi',
    bikeshop: 'Tiệm sửa xe máy vỉa hè',
    skytower: 'Cao ốc kính khu trung tâm',
    fireworks: 'Pháo hoa đêm giao thừa Tết Nguyên đán',
    flags: 'Cờ đỏ sao vàng ngày lễ',
    birds: 'Bồ câu trước Nhà thờ Đức Bà',
  },
  route: {
    length: 5800, limit: 40,
    zones: [{ from: 0, limit: 40 }, { from: 2000, limit: 30 }, { from: 2900, limit: 40 }],
    blend: 70,
    segments: [
      { at: 0, id: 'bason', name: 'Bến Bạch Đằng', terrain: sides(sgFlat, sgRiver), ground: SG_GROUND, pavement: 4.5, verge: 0.6,
        plants: [
          { kind: 'sg_coco', per100: 7, d: [17, 22], side: 'right', scale: [0.8, 1.1] },
          { kind: 'sg_paper', per100: 8, d: [15, 22], side: 'right', scale: [0.7, 1.0] },
          { kind: 'sg_me', per100: 5, d: [10.4, 11.4], side: 'left', scale: [0.6, 0.85] },
          { kind: 'sg_bush', per100: 30, d: [15, 23], side: 'right', scale: [0.7, 1.1] },
        ] },
      { at: 900, id: 'dongkhoi', name: 'Đồng Khởi · Công xã Paris', terrain: sides(sgFlat, sgFlat), ground: SG_GROUND, pavement: 5, verge: 0.4,
        plants: [
          { kind: 'sg_sao', per100: 16, d: [11.6, 14.6], scale: [0.8, 1.1] },
          { kind: 'sg_me', per100: 4, d: [24, 60], scale: [0.8, 1.1] },
        ] },
      { at: 1960, id: 'hue', name: 'Đường hoa Nguyễn Huệ', terrain: sides(sgFlat, sgFlat), ground: { ...SG_GROUND, pave: ['paving', [0.95, 0.88, 0.8]] }, pavement: 7, verge: 0.4,
        plants: [
          { kind: 'sg_me', per100: 6, d: [14.6, 16], scale: [0.7, 0.9] },
          { kind: 'sg_mai', per100: 4, d: [12.4, 14], scale: [0.8, 1.1] },
        ] },
      { at: 2900, id: 'benthanh', name: 'Chợ Bến Thành', terrain: sides(sgFlat, sgFlat), ground: SG_GROUND, pavement: 4.5, verge: 0.4,
        plants: [{ kind: 'sg_me', per100: 4, d: [10.4, 11.4], scale: [0.55, 0.8] }] },
      { at: 3700, id: 'hem', name: 'Phố nhà ống', terrain: sides(sgFlat, sgFlat), ground: SG_GROUND, pavement: 3.4, verge: 0.3,
        plants: [{ kind: 'sg_me', per100: 3, d: [9.8, 10.4], scale: [0.5, 0.7] }] },
      { at: 4900, id: 'moi', name: 'Khu cao ốc trung tâm', terrain: sides(sgFlat, sgFlat), ground: { ...SG_GROUND, land: ['meadow', [0.7, 0.9, 0.55]] }, pavement: 4.5, verge: 1.5,
        plants: [
          { kind: 'sg_me', per100: 8, d: [14, 18], scale: [0.6, 0.9] },
          { kind: 'sg_coco', per100: 6, d: [15, 19], scale: [0.8, 1.1] },
          { kind: 'sg_bush', per100: 40, d: [13.6, 15], scale: [0.7, 1.0] },
          { kind: 'sg_paper', per100: 5, d: [15, 18], scale: [0.6, 0.9] },
        ] },
    ],
    events: [
      { at: 80, span: 90, kind: 'waterbus', name: 'Sông Sài Gòn' },
      { at: 280, span: 90, kind: 'thuthiem', name: 'Cầu Ba Son', lead: 900 },
      { at: 470, span: 40, kind: 'barges', name: 'Lục bình trôi sông' },
      { at: 640, kind: 'banner', name: 'Chúc mừng năm mới' },
      { at: 780, span: 44, kind: 'vendors', name: 'Gánh hàng rong' },
      { at: 1000, span: 30, kind: 'opera', name: 'Nhà hát Thành phố', clear: [-48, -10] },
      { at: 1190, span: 30, kind: 'cafebet', name: 'Cà phê bệt', clear: [9, 15] },
      { at: 1420, span: 44, kind: 'cathedral', name: 'Nhà thờ Đức Bà', lead: 900, clear: [-62, -10] },
      { at: 1600, span: 28, kind: 'postoffice', name: 'Bưu điện Thành phố', clear: [10, 44] },
      { at: 1800, kind: 'birds', name: 'Bồ câu', params: { d: -26, count: 22, height: 9, color: '#c8ccd4', size: 0.34 } },
      { at: 1980, span: 44, kind: 'cityhall', name: 'Ủy ban Thành phố', lead: 900, clear: [-52, -10] },
      { at: 2150, span: 190, kind: 'flowerstreet', name: 'Đường hoa Nguyễn Huệ' },
      { at: 2440, span: 36, kind: 'aodai', name: 'Áo dài ngày xuân' },
      { at: 2640, span: 20, kind: 'liondance', name: 'Múa lân', clear: [8, 17] },
      { at: 2800, kind: 'banner', name: 'Phố Tết' },
      { at: 3000, span: 48, kind: 'market', name: 'Chợ Bến Thành', lead: 900, clear: [[10, 46], [-16, -9]] },
      { at: 3240, span: 60, kind: 'tetmarket', name: 'Chợ hoa Tết', clear: [9, 18] },
      { at: 3450, span: 44, kind: 'vendors', name: 'Hàng rong' },
      { at: 3640, span: 70, kind: 'flags', name: 'Phố cờ hoa' },
      { at: 3860, span: 30, kind: 'pho', name: 'Phở sáng', clear: [9, 15] },
      { at: 4080, span: 20, kind: 'comtam', name: 'Cơm tấm', clear: [-15, -9] },
      { at: 4300, span: 18, kind: 'banhmi', name: 'Bánh mì · cà phê', clear: [[-13, -9], [9, 13]] },
      { at: 4520, span: 24, kind: 'bikeshop', name: 'Tiệm sửa xe' },
      { at: 4720, kind: 'banner', name: 'Xuân an khang' },
      { at: 5000, span: 140, kind: 'skytower', name: 'Cao ốc trung tâm', lead: 900 },
      { at: 5270, span: 60, kind: 'vendors', name: 'Gánh hoa xuân' },
      { at: 5480, span: 40, kind: 'fireworks', name: 'Pháo hoa giao thừa', lead: 1100, trail: 320 },
      { at: 5800, kind: 'swarm', name: 'Dòng xe máy', lead: 5900, trail: 300 },
    ],
  },
  init: sgInit,
};
