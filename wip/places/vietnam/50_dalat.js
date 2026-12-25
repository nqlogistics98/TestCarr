
/* =====================================================================================
   ĐÀ LẠT in winter: misty pine hills, wild sunflowers, flower farms, Xuân Hương lake with
   swan boats and horse carriages, the three-gabled railway station and the night market.
   ===================================================================================== */
const DL_H = (s) => 2.6 + 22 * (1 - smooth(250, 2150, s)) + 8 * smooth(4150, 5100, s) + 0.5 * Math.sin(s / 90);
const dlHillL = (s, a, ry) => ry - 0.3 + smooth(6, 30, a) * (6 + 5 * fbm(s / 40, a / 20)) + smooth(30, 160, a) * (12 + 22 * ridged(s / 150, a / 110));
const dlHillR = (s, a, ry) => Math.max(1.0, ry - 0.3 - smooth(7, 60, a) * 13) + smooth(70, 240, a) * (16 + 24 * ridged(s / 130 + 5, a / 90));
const dlFarm = (s, a, ry) => ry - 0.3 - smooth(10, 60, a) * 1.2 + smooth(60, 220, a) * (14 + 18 * ridged(s / 120 + 2, a / 100));
const dlLake = (s, a, ry) => {
  if (a < 11) return ry - 0.3;
  if (a < 230) return lerp(ry - 0.6, -3, smooth(11, 17, a));
  return -3 + smooth(230, 262, a) * (ry + 3) + smooth(262, 420, a) * (30 + 26 * ridged(s / 160, a / 120));
};
const dlShore = (s, a, ry) => ry - 0.3 + smooth(26, 90, a) * (8 + 10 * ridged(s / 90, a / 60));
const dlTown = (s, a, ry) => ry - 0.3 + smooth(30, 80, a) * 4 * (1 + noise(s / 50, a / 40)) + smooth(90, 280, a) * (16 + 16 * ridged(s / 140, a / 100));

// hydrangea: fat heads of blue, violet and pink bloom over broad leaves
function hydrangea(soup, rnd) {
  const tones = ['#5c78d8', '#8a6cd0', '#d878b8', '#7ca8e8'];
  const t = tones[(rnd() * tones.length) | 0];
  bush(soup, rnd, { r: 0.75, h: 0.75, n: 14, colours: ['#38661e', '#4c7a28'] });
  for (let i = 0; i < 11; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.7, y = 0.66 + (0.7 - r) * 0.45 + rnd() * 0.12;
    for (let k = 0; k < 3; k++) card(soup, LEAF.hydra, V(Math.cos(a) * r, y, Math.sin(a) * r), 0.42, 0.42, col(i % 4 ? t : tones[(i + 1) % tones.length]), V(0, 0.2, 0), k * 1.05, -0.9 + k * 0.4, 0);
  }
}
// dã quỳ: the wild yellow sunflower that lines the hill roads in November and December
function daquy(soup, rnd, ox = 0, oz = 0) {
  bush(soup, rnd, { r: 1.1, h: 1.5, n: 24, x: ox, z: oz, colours: ['#46701e', '#5c8426', '#6c942e'] });
  for (let i = 0; i < 24; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 1.05, y = 0.9 + rnd() * 0.9;
    card(soup, LEAF.daisy, V(ox + Math.cos(a) * r, y, oz + Math.sin(a) * r), 0.34, 0.34, col(rnd() < 0.3 ? '#ffb400' : '#ffd012'), V(ox, -0.6, oz), a, -0.6, rnd() * 6);
  }
}
// white plastic growing tunnel with its frame
function greenhouse(b, rnd) {
  const L = 18, R = 3.4, n = 9;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * i / n, c = Math.PI * (i + 1) / n;
    const p = (t, z) => V(Math.cos(t) * R, Math.sin(t) * R * 0.85 + 0.6, z);
    b.quad(p(a, L / 2), p(a, -L / 2), p(c, -L / 2), p(c, L / 2), { l: 'paint', c: i % 3 === 1 ? '#dde6e4' : '#eef2ee', rough: 0.25, metal: 0.25, glow: 0.05 }, { double: true });
  }
  for (let z = -L / 2; z <= L / 2 + 0.1; z += 3) for (let i = 0; i < n; i++) {
    const a = Math.PI * i / n, c = Math.PI * (i + 1) / n;
    b.beam(V(Math.cos(a) * (R + 0.03), Math.sin(a) * R * 0.86 + 0.62, z), V(Math.cos(c) * (R + 0.03), Math.sin(c) * R * 0.86 + 0.62, z), 0.07, 'metal#a8b0b4');
  }
  for (const x of [-R, R]) b.box(x - 0.1, -0.5, -L / 2, x + 0.1, 0.65, L / 2, 'concrete#a8a498');
  for (let i = 0; i < 46; i++) blob(b, range(rnd, -2.6, 2.6), 0.35, L / 2 - 0.4 - rnd() * 2.2, 0.28, 0.3, 0.28, i % 5 ? 'leaf#3c7020' : 'paint#e83c6c');
}
// strawberry beds under mulch, with farm hands picking
function strawberry(b, rnd) {
  for (let k = 0; k < 6; k++) {
    const x = k * 1.5 - 3.75;
    b.box(x - 0.5, -0.3, -9, x + 0.5, 0.35, 9, 'soil#6a4a32');
    b.quad(V(x - 0.52, 0.36, 9), V(x + 0.52, 0.36, 9), V(x + 0.52, 0.36, -9), V(x - 0.52, 0.36, -9), 'fabric#22242a');
    for (let z = -8.6; z < 9; z += 0.72) { blob(b, x, 0.47, z, 0.3, 0.16, 0.3, 'leaf#3c7022', dot); if (rnd() < 0.7) blob(b, x + range(rnd, -0.3, 0.3), 0.4, z + range(rnd, -0.2, 0.2), 0.055, 0.07, 0.055, 'paint#d8201c'); }
  }
  for (let i = 0; i < 4; i++) person(b, { x: -3 + i * 2.2, z: range(rnd, -6, 6), ry: rnd() * 6, pose: i % 2 ? 'squat' : 'bend', top: pick(rnd, ['#a83c48', '#3c5c8c', '#5c6c3c']), hat: 'non', skin: SKIN[1] });
}
function horse(b, coat) {
  const mat = `fabric${coat}`;
  limb(b, V(0, 1.2, -0.65), V(0, 1.25, 0.6), 0.33, mat, 1, 1.15);
  blob(b, 0, 1.25, -0.6, 0.36, 0.4, 0.4, mat); blob(b, 0, 1.27, 0.55, 0.34, 0.42, 0.34, mat);
  limb(b, V(0, 1.38, 0.62), V(0, 1.98, 1.06), 0.17, mat);
  limb(b, V(0, 2.0, 1.08), V(0, 1.72, 1.52), 0.13, mat);
  for (const s of [-1, 1]) b.beam(V(s * 0.08, 2.08, 1.04), V(s * 0.12, 2.3, 1.0), 0.06, mat);
  for (let i = 0; i < 9; i++) { const t = i / 8; b.blade(V(0, 2.12 - t * 0.55, 1.02 - t * 0.55), V(0.02, 2.0 - t * 0.55, 0.96 - t * 0.55), V(0.14, 1.78 - t * 0.5, 0.82 - t * 0.5), 'fabric#1c120c'); }
  b.beam(V(0, 1.45, -0.95), V(0.05, 0.75, -1.2), 0.11, 'fabric#1c120c');
  for (const [x, z, k] of [[-0.2, 0.55, 0.12], [0.2, 0.55, -0.1], [-0.2, -0.65, -0.12], [0.2, -0.65, 0.1]]) {
    limb(b, V(x, 1.05, z), V(x, 0.55, z + k), 0.11, mat); limb(b, V(x, 0.55, z + k), V(x, 0.08, z + k * 0.4), 0.065, mat);
    b.cyl(x, 0, z + k * 0.4, 0.085, 0.07, 0.1, 'paint#1a1410', { seg: 7 });
  }
}
// Đà Lạt's tourist carriage round the lake: horse, driver and a canopied two-wheeler
function carriage(b, rnd) {
  b.at(0, 0, 1.6, 0, () => horse(b, pick(rnd, ['#6a3a20', '#8a5a34', '#d8d0c4', '#2c2018'])));
  for (const s of [-1, 1]) {
    b.beam(V(s * 0.5, 0.95, -0.3), V(s * 0.45, 1.25, 2.1), 0.07, 'wood#6a3a1c');
    b.mesh(new THREE.TorusGeometry(0.66, 0.07, 7, 22).rotateY(Math.PI / 2), 'wood#3a2414', new THREE.Matrix4().makeTranslation(s * 0.86, 0.7, -1.25));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 6; b.beam(V(s * 0.86, 0.7 - Math.cos(a) * 0.64, -1.25 - Math.sin(a) * 0.64), V(s * 0.86, 0.7 + Math.cos(a) * 0.64, -1.25 + Math.sin(a) * 0.64), 0.04, 'wood#c8962c'); }
  }
  b.box(-0.75, 0.85, -2.1, 0.75, 1.0, -0.35, 'wood#8a2418', { bottom: true });
  for (const s of [-1, 1]) b.box(s * 0.75 - 0.04, 1.0, -2.1, s * 0.75 + 0.04, 1.45, -0.35, 'wood#a83020');
  for (const [x, z] of [[-0.72, -2.05], [0.72, -2.05], [-0.72, -0.4], [0.72, -0.4]]) b.beam(V(x, 1.0, z), V(x, 2.55, z), 0.05, 'metal#c8a040');
  b.hip(0, 2.55, -1.22, 1.7, 2.0, 0.3, 'fabric#b82820', { over: 0.15 });
  person(b, { x: 0, y: 0.55, z: -0.45, pose: 'sit', top: '#2c3448', bottom: '#22242c', hat: 'cap', helmet: '#5c4a34' });
  for (const [x, z] of [[-0.35, -1.7], [0.35, -1.7]]) person(b, { x, y: 0.55, z, pose: 'sit', top: pick(rnd, SHIRTS), hat: 'scarf', helmet: pick(rnd, HELMETS), long: true });
}
// swan-shaped pedal boat of the lake
function swanBoat(b, rnd) {
  b.hull(0, 0, 0, 3.6, 1.9, 0.62, 'paint#f8f6f0', { sheer: 0.35, rim: 'paint#f8f6f0', deck: 'paint#e8e4da', stern: 0.7, seg: 14 });
  const neck = [V(1.55, 0.55, 0), V(2.05, 1.05, 0), V(1.95, 1.7, 0), V(1.7, 2.2, 0), V(1.95, 2.55, 0)];
  for (let i = 0; i < neck.length - 1; i++) limb(b, neck[i], neck[i + 1], 0.2 - i * 0.02, 'paint#f8f6f0');
  blob(b, 2.08, 2.55, 0, 0.26, 0.2, 0.18, 'paint#f8f6f0');
  b.beam(V(2.25, 2.55, 0), V(2.6, 2.42, 0), 0.12, 'paint#f08a14');
  for (const s of [-1, 1]) { blob(b, 2.18, 2.62, s * 0.13, 0.04, 0.04, 0.03, 'paint#14120c'); for (let i = 0; i < 6; i++) b.blade(V(0.6 - i * 0.3, 0.62, s * 0.92), V(0.2 - i * 0.3, 0.6, s * 0.95), V(-1.0 - i * 0.14, 1.15 - i * 0.04, s * 1.05), 'paint#f4f2ea'); }
  for (const s of [-1, 1]) b.beam(V(-0.9, 0.6, s * 0.7), V(-0.9, 1.75, s * 0.7), 0.04, 'metal#d8d8d4');
  b.box(-1.5, 1.75, -0.85, 0.0, 1.82, 0.85, pick(rnd, ['fabric#d8382c', 'fabric#2c7cb8', 'fabric#e8a018']), { bottom: true });
  for (const s of [-1, 1]) person(b, { x: -0.55, y: -0.05, z: s * 0.42, ry: Math.PI / 2, pose: 'sit', top: pick(rnd, SHIRTS), hat: rnd() < 0.5 ? 'scarf' : 'none', helmet: pick(rnd, HELMETS), long: rnd() < 0.5 });
}
// Thủy Tạ: the white café standing on stilts in the lake
function thuyTa(b, sign) {
  for (let x = -7; x <= 7; x += 3.5) for (let z = -5; z <= 5; z += 3.3) b.cyl(x, -5, z, 0.24, 0.24, 5.6, 'concrete#d8d4c8', { seg: 8 });
  b.box(-8, 0.5, -6, 8, 0.85, 6, 'paint#f4f2ea', { bottom: true });
  for (const [a, c] of [[V(-8, 0.85, 6), V(8, 0.85, 6)], [V(-8, 0.85, -6), V(-8, 0.85, 6)], [V(8, 0.85, -6), V(8, 0.85, 6)]]) b.railing(a, c, 0.95, 'paint#f4f2ea', { gap: 0.45, post: 0.07 });
  b.facade({ x0: -5.5, x1: 5.5, y0: 0.85, z: 2.5, floors: 1, fh: 3.4, bays: 7, wall: 'paint#f8f6ee', win: 'window', ww: 0.8, wh: 0.74, door: 3, frame: 'paint#4a8c7c', cornice: true });
  for (const s of [-1, 1]) b.quad(V(s * 5.5, 0.85, s * 2.5), V(s * 5.5, 0.85, -s * 4), V(s * 5.5, 4.25, -s * 4), V(s * 5.5, 4.25, s * 2.5), 'paint#f8f6ee');
  b.quad(V(5.5, 0.85, -4), V(-5.5, 0.85, -4), V(-5.5, 4.25, -4), V(5.5, 4.25, -4), 'paint#f8f6ee');
  b.hip(0, 4.25, -0.75, 11, 6.5, 2.2, 'tile#b4503a', { over: 1.1, sag: 0.14 });
  b.sign(sign, 0, 3.95, 3.6, { width: 4.6, back: true });
  const r = rng(88);
  for (let i = 0; i < 6; i++) { const x = -6 + i * 2.4; b.cyl(x, 0.85, 4.6, 0.4, 0.4, 0.7, 'wood#8a5a34', { seg: 10 }); person(b, { x: x + 0.7, y: 0.6, z: 4.5, ry: -1.57, pose: 'sit', top: pick(r, SHIRTS), hat: r() < 0.5 ? 'scarf' : 'none', helmet: pick(r, HELMETS), long: r() < 0.5 }); }
}
// Đà Lạt railway station: three steep gables, ochre walls and coloured glass
function station(b, sign) {
  const wall = 'plaster#e8a83c', trim = 'paint#f8ecd0', roof = 'tile#9c3c2c';
  b.box(-22, -1, -10, 22, 0.6, 9, 'stone#b8ae9c');
  b.box(-20, 0.6, -8, 20, 6, 0, wall);
  for (const s of [-1, 1]) {
    archRow(b, s > 0 ? 9 : -20, s > 0 ? 20 : -9, 0.6, 0.02, 4, { wall, h: 4.6, fill: 'archwindow#e8c468' });
    b.hip(s * 14.5, 6.1, -4, 11, 8.6, 3.2, roof, { over: 0.6, sag: 0.15 });
  }
  // the three tall gables, the middle one tallest, facing the forecourt
  for (const [x, w, h] of [[-5.6, 6.4, 7.2], [0, 7.4, 9.4], [5.6, 6.4, 7.2]]) {
    const front = x ? 1.4 : 2.2, y0 = 6;
    b.box(x - w / 2 + 0.5, 0.6, -7, x + w / 2 - 0.5, y0, front, wall);
    b.at(x, 0, -2.4, Math.PI / 2, () => b.gable(0, y0, 0, (front + 2.4) * 2 - 0.6, w, h, roof, { over: 0.35, wall }));
    b.tri(V(-w / 2 + x, y0, front + 0.02), V(w / 2 + x, y0, front + 0.02), V(x, y0 + h - 0.2, front + 0.02), wall);
    for (const s of [-1, 1]) b.beam(V(x + s * (w / 2 + 0.15), y0 - 0.1, front + 0.35), V(x, y0 + h + 0.1, front + 0.35), 0.3, trim);
    // coloured glass lights stepping up the gable
    for (const [dx, y, hh] of [[-1.3, y0 + 0.6, 2.0], [0, y0 + 0.6, 3.4], [1.3, y0 + 0.6, 2.0]]) b.quad(V(x + dx - 0.42, y, front + 0.08), V(x + dx + 0.42, y, front + 0.08), V(x + dx + 0.42, y + hh, front + 0.08), V(x + dx - 0.42, y + hh, front + 0.08), { l: 'archwindow', c: dx ? '#d8883c' : '#68a8b8', glow: 0.9 });
    b.opening(x - 1.5, 0.6, x + 1.5, 4.6, front + 0.02, x ? 'archwindow#e8c468' : 'door#6a3c24', { wall, frame: trim, depth: 0.35, sill: false });
  }
  b.mesh(new THREE.CircleGeometry(0.75, 22), { l: 'paint', c: '#fbf7e8', glow: 0.4 }, new THREE.Matrix4().makeTranslation(0, 12.2, 2.32));
  b.mesh(new THREE.TorusGeometry(0.8, 0.1, 5, 22), 'metal#3a2c18', new THREE.Matrix4().makeTranslation(0, 12.2, 2.34));
  b.beam(V(0, 12.2, 2.4), V(0.4, 12.4, 2.4), 0.06, 'paint#222').beam(V(0, 12.2, 2.4), V(0, 12.75, 2.4), 0.05, 'paint#222');
  b.box(-9.5, 4.8, 0, 9.5, 5.2, 4.2, trim, { bottom: true });
  b.sign(sign, 0, 5.75, 4.25, { width: 7 });
  const r = rng(90);
  for (let i = 0; i < 12; i++) person(b, { x: range(r, -14, 14), y: 0.6, z: range(r, 4, 8), ry: r() * 6, pose: r() < 0.6 ? 'walk' : 'stand', top: pick(r, ['#8c3c48', '#3c4c6c', '#d8d0c0', '#5c6c4c', '#2c2c34']), hat: r() < 0.5 ? 'scarf' : 'none', helmet: pick(r, HELMETS), long: r() < 0.5 });
}
// the little black steam locomotive kept at the station
function steamLoco(b) {
  const black = { l: 'metal', c: '#24262a', metal: 0.6, rough: 0.4 }, red = 'paint#b8281c';
  const wheel3 = (x, z, r) => { b.mesh(new THREE.CylinderGeometry(r, r, 0.14, 18).rotateZ(Math.PI / 2), red, new THREE.Matrix4().makeTranslation(x, r, z)); b.mesh(new THREE.TorusGeometry(r, 0.05, 5, 18).rotateY(Math.PI / 2), black, new THREE.Matrix4().makeTranslation(x + Math.sign(x) * 0.02, r, z)); };
  for (const x of [-0.78, 0.78]) { for (const z of [-0.6, 0.75, 2.1]) wheel3(x, z, 0.62); wheel3(x, 3.5, 0.36); wheel3(x, -2.2, 0.42); b.beam(V(x * 1.12, 0.62, -0.6), V(x * 1.12, 0.62, 2.1), 0.09, 'metal#c8ccd0'); }
  b.box(-0.9, 0.95, -3.2, 0.9, 1.2, 4.3, black, { bottom: true });
  b.mesh(new THREE.CylinderGeometry(0.82, 0.82, 4.4, 20).rotateX(Math.PI / 2), black, new THREE.Matrix4().makeTranslation(0, 2.0, 1.5));
  for (const z of [0.2, 1.7, 3.0]) b.mesh(new THREE.TorusGeometry(0.83, 0.045, 5, 22), 'metal#c8a040', new THREE.Matrix4().makeTranslation(0, 2.0, z));
  b.cyl(0, 2.7, 3.1, 0.22, 0.34, 0.95, black, { seg: 14 }).dome(0, 2.75, 1.5, 0.42, black, { seg: 12, steps: 4 });
  b.box(-1.05, 1.2, -3.1, 1.05, 3.5, -0.8, 'paint#1c3c2c');
  b.box(-1.2, 3.5, -3.3, 1.2, 3.68, -0.6, black, { bottom: true });
  for (const s of [-1, 1]) b.quad(V(s * 1.07, 2.4, -1.2 - (s > 0 ? 0 : 1.4)), V(s * 1.07, 2.4, -1.2 - (s > 0 ? 1.4 : 0)), V(s * 1.07, 3.2, -1.2 - (s > 0 ? 1.4 : 0)), V(s * 1.07, 3.2, -1.2 - (s > 0 ? 0 : 1.4)), 'window');
  for (let i = 0; i < 5; i++) b.beam(V(-0.8 + i * 0.4, 0.95, 4.3), V((-0.8 + i * 0.4) * 0.3, 0.25, 4.95), 0.08, red);
  b.box(-0.95, 0.85, 4.25, 0.95, 1.2, 4.45, red);
  blob(b, 0, 2.0, 3.78, 0.24, 0.24, 0.14, { l: 'paint', c: '#fff0b0', glow: 2.6 });
}
function steamCoach(b) {
  for (const x of [-0.78, 0.78]) for (const z of [-3.4, -2.4, 2.4, 3.4]) b.mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 14).rotateZ(Math.PI / 2), 'metal#202226', new THREE.Matrix4().makeTranslation(x, 0.4, z));
  b.box(-1.05, 0.75, -4.4, 1.05, 0.95, 4.4, 'metal#24262a', { bottom: true });
  b.box(-1.1, 0.95, -4.2, 1.1, 2.0, 4.2, 'wood#7c4a26');
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 8; i++) b.box(s * 1.08 - 0.05, 2.0, -4.2 + i * 1.05 - 0.09, s * 1.08 + 0.05, 2.95, -4.2 + i * 1.05 + 0.09, 'wood#c89c58');
    b.quad(V(s * 1.03, 2.0, s * 4.1), V(s * 1.03, 2.0, -s * 4.1), V(s * 1.03, 2.95, -s * 4.1), V(s * 1.03, 2.95, s * 4.1), 'window');
  }
  b.box(-1.15, 2.95, -4.3, 1.15, 3.15, 4.3, 'wood#7c4a26');
  b.quad(V(-1.25, 3.15, 4.5), V(0, 3.55, 4.5), V(0, 3.55, -4.5), V(-1.25, 3.15, -4.5), 'metal#4c5458');
  b.quad(V(0, 3.55, 4.5), V(1.25, 3.15, 4.5), V(1.25, 3.15, -4.5), V(0, 3.55, -4.5), 'metal#4c5458');
}
// a length of narrow-gauge track on its sleepers
function track(b) {
  for (let z = -10; z < 10; z += 0.8) b.box(-1.2, -0.4, z, 1.2, 0.08, z + 0.26, 'wood#5a4434');
  for (const x of [-0.72, 0.72]) b.beam(V(x, 0.16, -10), V(x, 0.16, 10), 0.11, 'metal#8c8074');
  b.box(-1.9, -0.8, -10, 1.9, -0.02, 10, 'rubble#8a8278');
}
// a string of warm bulbs over the market
function lights(b, L = 12) {
  for (const x of [-L / 2, L / 2]) b.cyl(x, 0, 0, 0.06, 0.05, 3.6, 'wood#6a4a2a', { seg: 6 });
  let p = V(-L / 2, 3.5, 0);
  for (let i = 1; i <= 16; i++) { const x = -L / 2 + i * L / 16, q = V(x, 3.5 - Math.sin(Math.PI * i / 16) * 0.55, 0); b.beam(p, q, 0.012, 'paint#1a1a1a'); blob(b, x - L / 32, (p.y + q.y) / 2 - 0.1, 0, 0.07, 0.09, 0.07, { l: 'paint', c: i % 2 ? '#ffd070' : '#ffaa40', glow: 2.8 }); p = q; }
}

function dlInit(assets, kit) {
  const t = toolbox(assets, kit, 510);
  const { parts, leafMat } = t;
  const flag = flagSign(kit);
  const sg = signSet(kit, [
    ['SỮA ĐẬU NÀNH NÓNG', '#6a3a14', '#ffe9b0'], ['BÁNH TRÁNG NƯỚNG', '#b8381c', '#fff0c0'], ['DÂU TÂY ĐÀ LẠT', '#c8183c'], ['HOA TƯƠI ĐÀ LẠT', '#6a2c6c', '#f8e0f0'],
    ['CÀ PHÊ SƯƠNG MÙ', '#3c2a1c', '#f4e8c0'], ['ÁO ẤM · KHĂN LEN', '#1c4c6c'], ['ATISÔ · MỨT', '#2c5c2c'], ['KHÁCH SẠN ĐỒI THÔNG', '#24483c'],
  ]);
  const stationSign = kit.sign({ w: 7, h: 1.0, lines: [{ t: 'GA ĐÀ LẠT', size: 0.6, font: kit.fonts.serif }], bg: '#f8ecd0', fg: '#8a2a18', border: '#8a2a18', lit: 0.5 });
  const cafeSign = kit.sign({ w: 4.6, h: 0.75, lines: [{ t: 'THỦY TẠ', size: 0.44, font: kit.fonts.serif }], bg: '#f8f6ee', fg: '#1c5c4c', border: '#1c5c4c', lit: 0.4 });

  for (let i = 0; i < 3; i++) t.tree(`dl_pine${i}`, (b, s) => dalatPine(b, s, rng(511 + i), { h: [11, 14, 17][i] }), (b, s) => dalatPine(b, s, rng(511 + i), { h: [11, 14, 17][i], lite: true }));
  t.tree('dl_willow', (b, s) => willow(b, s, rng(515)));
  t.tree('dl_maianh', (b, s) => broadleaf(b, s, rng(516), { h: 6.5, crown: 3.4, flat: 0.62, cards: 8, clear: 0.34, flower: '#f472b0', flowers: 110, trunk: 'bark#5c3c34' }), farCrown(kit, leafMat, ['#f27cb4', '#e85c9c'], 4.4, 3));
  t.tree('dl_broad', (b, s) => broadleaf(b, s, rng(517), { h: 7, crown: 3.2, cards: 52, colours: ['#3c6428', '#4c742c', '#62862e'] }), farCrown(kit, leafMat, ['#46702a', '#5a822e'], 4.8, 2.9));
  t.leaves('dl_daquy', (s) => daquy(s, rng(518)), true);
  t.leaves('dl_daquybig', (s) => { const r = rng(519); for (let i = 0; i < 4; i++) daquy(s, r, r() * 4 - 2, r() * 6 - 3); });
  t.leaves('dl_hydra', (s) => hydrangea(s, rng(520)), true);
  t.leaves('dl_bush', (s) => bush(s, rng(521), { r: 1.0, h: 1.0, n: 18, colours: ['#38601e', '#507826'] }), true);
  t.leaves('dl_forest', (s) => { const r = rng(522); for (let i = 0; i < 5; i++) bush(s, r, { r: 3.4, h: 5.5, n: 11, size: 3.2, x: r() * 16 - 8, z: r() * 16 - 8, colours: ['#2c4a22', '#38582a', '#48662c'] }); });
  t.tuft('dl_grass', LEAF.grass, ['#7c9440', '#98a850', '#b8b068'], { n: 3, spread: 0.9, w: 0.8, h: 0.55 });
  t.tuft('dl_flowers', LEAF.bloom, ['#f4f0e8', '#f8c820', '#e84878', '#a868d0'], { n: 4, spread: 1.3, w: 0.7, h: 0.55 });
  t.stone('dl_rock', (s, r) => { boulder(s, r, 0, 0.6, 0, 1.7, 1.2, 1.5, '#706c62', 0.6); boulder(s, r, 1.5, 0.3, 0.6, 0.9, 0.7, 0.8, '#84807a', 0.4); });
  t.stone('dl_cliff', (s, r) => { for (let i = 0; i < 14; i++) boulder(s, r, r() * 12 - 6, r() * 12 - 1, r() * 3 - 1.5, 2 + r() * 2.6, 2 + r() * 2.6, 1.6 + r(), pick(r, ['#5c5850', '#726c62']), 0.7); });

  t.make('dl_green', (b) => greenhouse(b, rng(530)));
  t.make('dl_straw', (b) => strawberry(b, rng(531)));
  for (let v = 0; v < 2; v++) t.make(`dl_carriage${v}`, (b) => carriage(b, rng(532 + v)));
  for (let v = 0; v < 3; v++) t.make(`dl_swan${v}`, (b) => swanBoat(b, rng(534 + v)));
  t.make('dl_thuyta', (b) => thuyTa(b, cafeSign));
  t.make('dl_station', (b) => station(b, stationSign));
  t.make('dl_loco', steamLoco);
  t.make('dl_coach', steamCoach);
  t.small('dl_track', track);
  parts.dl_track.detail = false;
  for (let v = 0; v < 2; v++) t.make(`dl_villa${v}`, (b) => villa(b, rng(540 + v), v));
  for (let v = 0; v < 4; v++) {
    const o = { w: [4.4, 5, 4.2, 4.6][v], floors: [3, 3, 4, 2][v], colour: PASTEL[[7, 1, 4, 2][v]], sign: sg[[7, 4, 2, 3][v]], roof: 'tile' };
    t.lod(`dl_house${v}`, (b) => tubeHouse(b, rng(545 + v), o), (b) => tubeFar(b, o));
  }
  for (let v = 0; v < 3; v++) t.make(`dl_stall${v}`, (b) => marketStall(b, sg[[2, 5, 6][v]], rng(550 + v), v));
  t.make('dl_grill', (b) => grill(b, sg[1], rng(553)));
  t.make('dl_milk', (b) => grill(b, sg[0], rng(554)));
  t.make('dl_eat', (b) => eatery(b, rng(555)));
  t.make('dl_lights', (b) => lights(b));
  t.make('dl_bikes', (b) => parkedBikes(b, rng(556), 6));
  t.small('dl_lamp', (b) => streetLamp(b, { h: 5.5, arm: 0.8 }));
  t.make('dl_flag', (b) => flagPole(b, flag, 6));
  t.make('dl_fence', (b) => { for (let z = -10; z <= 10; z += 2) b.beam(V(0, -0.4, z), V(0, 0.95, z), 0.12, 'wood#f0ece0'); for (const y of [0.45, 0.82]) b.beam(V(0, y, -10), V(0, y, 10), 0.08, 'wood#f0ece0'); });
  t.make('dl_promenade', (b) => { b.box(-0.5, -4, -10, 0.5, 0.32, 10, 'stone#b0a894'); b.railing(V(0.3, 0.32, -10), V(0.3, 0.32, 10), 0.9, 'metal#2c4c3c', { gap: 0.8, post: 0.07 }); });
  t.make('dl_seated', (b) => { for (let i = 0; i < 3; i++) person(b, { x: i * 0.8 - 0.8, y: -0.3, pose: 'sit', top: ['#8c3c48', '#3c4c6c', '#5c6c4c'][i], hat: 'scarf', helmet: HELMETS[i + 2] }); b.beam(V(0.8, 0.8, 0.2), V(2.6, 1.6, 2.4), 0.02, 'wood#8a6a44'); });
  t.make('dl_camp', (b) => {
    for (const s of [-1, 1]) b.quad(V(s * 1.4, 0, 1.2), V(0, 1.5, 1.2), V(0, 1.5, -1.2), V(s * 1.4, 0, -1.2), 'fabric#d86a18', { double: true });
    person(b, { x: 2.3, z: 0.4, ry: -1.4, pose: 'sit', top: '#3c6c8c', hat: 'scarf', helmet: '#c8322a' });
    person(b, { x: 2.0, z: -1.0, ry: -0.8, pose: 'squat', top: '#8c3c48', hat: 'scarf', helmet: '#333', long: true });
    b.box(1.0, 0, -0.2, 1.4, 0.18, 0.2, { l: 'paint', c: '#ff7a18', glow: 2.0 });
  });

  const falls = kit.own(fallsTexture());
  const fallsMat = kit.own(new THREE.MeshStandardMaterial({ map: falls, transparent: true, depthWrite: false, roughness: 0.4, emissive: '#8c9cb0', emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  const mist = mistMaterial(0.6);
  kit.own(mist); kit.own(mist.userData.tex);

  const populate = (f) => {
    const r = f.rnd;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, edge = f.half + seg.pavement;
      if (id === 'ho') {
        if (s % 20 === 10) f.put('dl_promenade', s, 11.4, { y: f.roadY(s) - 0.3, rot: f.heading(s) });
        if (s % 28 === 9) f.put('dl_lamp', s, edge - 0.3, { y: f.roadY(s), rot: f.heading(s) + Math.PI * 1.5 });
        if (s % 34 === 17 && r() < 0.7) f.put(`dl_swan${(r() * 3) | 0}`, s, 30 + r() * 70, { y: f.level - 0.08, rot: r() * TAU });
      }
      if (id === 'hoa' && s % 24 === 6) {
        for (const side of [-1, 1]) {
          const d = side * (edge + 13 + r() * 6);
          if (f.free(s, d, 6) && r() < 0.62) { f.put('dl_green', s, d, { y: f.groundY(s, d), rot: f.heading(s) }); f.reserve(s - 11, s + 11, d - 5, d + 5); }
        }
      }
      if (id === 'hoa' && s % 20 === 10) for (const side of [-1, 1]) f.put('dl_fence', s, side * (edge + 1.2), { y: f.roadY(s) - 0.1, rot: f.heading(s) });
      if (id === 'hoa' && s % 2 === 0) for (const side of [-1, 1]) { const d = side * (edge + 2.6 + r() * 4); if (f.free(s, d, 1)) f.put('dl_flowers', s, d, { y: f.groundY(s, d), rot: r() * TAU }); }
      if (id === 'ga' && s % 20 === 0) f.put('dl_track', s, edge + 6.5, { y: f.roadY(s) - 0.12, rot: f.heading(s) });
      if (id === 'villa' && s % 27 === 13) for (const side of [-1, 1]) {
        const d = side * (edge + 11 + r() * 3);
        if (f.free(s, d, 6) && r() < 0.8) {
          f.put(`dl_villa${(r() * 2) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.2 });
          f.reserve(s - 8, s + 8, d - 6, d + 6);
          for (let i = -3; i <= 3; i++) f.put('dl_hydra', s + i * 1.8, d - side * 6.4, { y: f.roadY(s) - 0.15, rot: r() * TAU, scale: 0.8 + r() * 0.4 });
        }
      }
      if (id === 'cho' && s % 6 === 3) for (const side of [-1, 1]) {
        const d = side * (edge + 7);
        if (f.free(s, d, 3) && r() < 0.92) { f.put(`dl_house${(r() * 4) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 5, d + 5); }
      }
      if (id === 'cho' && s % 36 === 18) f.put('dl_bikes', s, -(edge - 0.9), { y: f.roadY(s) + 0.1, rot: f.heading(s) });
    }
  };

  const events = {
    daquy(f) {
      for (let i = 0; i < 46; i++) { const s = f.at + i * 1.9 + f.rnd() * 2, side = i % 5 < 3 ? 1 : -1, d = side * (f.half + 1.8 + f.rnd() * 3.4); f.put(i % 3 ? 'dl_daquy' : 'dl_daquybig', s, d, { y: f.groundY(s, d) - 0.2, rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.5 }); }
    },
    datanla(f) {
      const s = f.at + 10, d = -17, y = f.roadY(s) - 1;
      f.put('dl_cliff', s, d - 5, { face: 'road', y });
      const geo = f.own(new THREE.PlaneGeometry(5, 13, 1, 8)), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 2);
      const sheet = f.add(new THREE.Mesh(geo, fallsMat), s, d + 0.4, { y: y + 6.5 });
      sheet.rotation.y = f.facing(s, -1);
      const pool = f.add(new THREE.Mesh(f.own(new THREE.CircleGeometry(5.5, 20).rotateX(-Math.PI / 2)), kit.water('#3c6458')), s, d + 2.5, { y: y + 0.45 });
      pool.scale.z = 0.6;
      for (let i = -2; i <= 2; i++) f.put('dl_rock', s + i * 3, d + 4.6, { y: y - 0.3, rot: i * 2, scale: 0.7 });
      const spray = cloudBank(f, mist, Array.from({ length: 6 }, (_, i) => ({ s: s + (i - 2.5) * 1.2, d: d + 2.6, y: y + 1 + (i % 3) * 0.5, w: 4.5, h: 2.6 })));
      f.reserve(f.at - 6, f.at + 26, -30, -6);
      return { update: (q) => { falls.offset.y = (q.t * 0.55) % 1; spray.update(q); } };
    },
    camping(f) { for (let i = 0; i < 3; i++) { const s = f.at + i * 15, d = f.half + 5 + (i % 2) * 3; f.put('dl_camp', s, d, { y: f.groundY(s, d), rot: i * 2.2 }); } },
    mist(f) {
      const r = rng(590 + Math.round(f.at)), puffs = Array.from({ length: 22 }, () => ({ s: f.at - 60 + r() * 220, d: (r() < 0.6 ? 1 : -1) * (28 + r() * 90), y: f.roadY(f.at) - 3 + r() * 6, w: 30 + r() * 40, h: 5 + r() * 7 }));
      return { update: cloudBank(f, mist, puffs).update };
    },
    greenhouses(f) { for (let i = 0; i < 4; i++) for (const side of [-1, 1]) { const s = f.at + i * 22 + (side > 0 ? 8 : 0), d = side * (f.half + 8 + (i % 2) * 2); f.put('dl_green', s, d, { y: f.groundY(s, d), rot: f.heading(s) }); } f.reserve(f.at - 12, f.at + 90, -16, -5); f.reserve(f.at - 12, f.at + 90, 5, 16); },
    strawberry(f) {
      const d = f.half + 8;
      for (let i = 0; i < 3; i++) f.put('dl_straw', f.at + i * 20, d, { y: f.groundY(f.at + i * 20, d), rot: f.heading(f.at + i * 20) });
      f.put('dl_stall0', f.at - 6, -(f.half + 3.6), { y: f.roadY(f.at - 6), rot: f.heading(f.at) + Math.PI / 2 });
      f.reserve(f.at - 12, f.at + 52, 5, 14);
    },
    hydrangeas(f) { for (let i = 0; i < 90; i++) { const s = f.at + (i % 30) * 2.1 + f.rnd(), d = f.half + 2.4 + Math.floor(i / 30) * 1.7 + f.rnd() * 0.5; f.put('dl_hydra', s, d, { y: f.groundY(s, d) - 0.05, rot: f.rnd() * 6, scale: 0.9 + f.rnd() * 0.4 }); } f.reserve(f.at - 4, f.at + 66, 4.5, 11); for (let i = 0; i < 3; i++) f.build((b) => person(b, { pose: 'bend', top: SHIRTS[i + 3], hat: 'non' }), f.at + 12 + i * 18, -(f.half + 2.4), { y: f.roadY(f.at + 12 + i * 18) - 0.05, rot: 1.5 }); },
    flowerrows(f) { for (let i = 0; i < 240; i++) { const s = f.at + (i % 40) * 1.6, side = i % 2 ? 1 : -1, d = side * (f.half + 2 + (i % 6) * 0.9); f.put('dl_flowers', s, d, { y: f.groundY(s, d), rot: i }); } },
    swans(f) {
      const list = [0, 1, 2, 3, 4].map((i) => ({ s: f.at + i * 14, d: 22 + (i % 3) * 11, v: (i % 2 ? -1 : 1) * 0.5, rot: (i % 2 ? Math.PI : 0) + 0.3 * (i - 2) }));
      const meshes = list.map((o, i) => mover(f, parts[`dl_swan${i % 3}`], o.s, o.d, f.level - 0.08, f.heading(o.s) + Math.PI / 2 + o.rot));
      return { update: ({ t: now }) => meshes.forEach((m, i) => { const o = list[i], s = o.s + o.v * ((now + i * 31) % 80 - 40); m.position.set(f.roadX(s) + o.d, f.level - 0.08 + 0.03 * Math.sin(now * 1.3 + i), -(s - f.zero)); }) };
    },
    carriage(f) {
      const horses = [0, 1].map((i) => ({ s: f.at + i * 26, m: mover(f, parts[`dl_carriage${i}`], f.at + i * 26, f.half + 1.8, f.roadY(f.at + i * 26), f.heading(f.at + i * 26) + Math.PI) }));
      return { update: ({ t: now, s: here }) => horses.forEach((h, i) => { const s = h.s + Math.max(-30, Math.min(120, (here - f.at + 120) * 0.25)); h.m.position.set(f.roadX(s) + f.half + 1.8, f.roadY(s) + 0.02 + Math.abs(Math.sin(now * 5 + i)) * 0.025, -(s - f.zero)); h.m.rotation.y = f.heading(s) + Math.PI; }) };
    },
    thuyta(f) { f.put('dl_thuyta', f.at + 16, 36, { face: 'road', y: f.level + 0.2 }); f.build((b) => b.box(-1.2, -3, -13, 1.2, 0.2, 13, 'wood#c8b898'), f.at + 16, 22, { y: f.level + 0.7, rot: Math.PI / 2 }); },
    anglers(f) { for (let i = 0; i < 5; i++) { const s = f.at + i * 12; f.put('dl_seated', s, 10.2, { y: f.roadY(s) - 0.1, rot: f.heading(s) - Math.PI / 2 }); } },
    blossom(f) { for (let i = 0; i < 9; i++) for (const side of [-1, 1]) { const s = f.at + i * 11 + (side > 0 ? 5 : 0), d = side * (f.half + 2.6); f.put('dl_maianh', s, d, { y: f.roadY(s) - 0.2, rot: i * 2 + side, scale: 0.85 + f.rnd() * 0.3 }); } f.reserve(f.at - 6, f.at + 100, -(f.half + 4), -f.half); },
    picnic(f) { for (let i = 0; i < 3; i++) f.put('dl_seated', f.at + i * 9, -(f.half + 3), { y: f.roadY(f.at + i * 9) - 0.05, rot: f.facing(f.at, -1) }); f.put('dl_stall2', f.at + 30, -(f.half + 3.6), { y: f.roadY(f.at + 30), rot: f.heading(f.at) + Math.PI / 2 }); },
    station(f) { f.put('dl_station', f.at + 34, -(f.half + 19), { rot: f.heading(f.at + 34) + 0.72, y: f.roadY(f.at + 34) - 0.3, scale: 0.92 }); for (const ds of [-12, 52]) f.put('dl_pine1', f.at + ds, -(f.half + 14), { y: f.roadY(f.at) - 0.3, rot: ds }); for (let i = 0; i < 5; i++) f.put('dl_flag', f.at + i * 10, -(f.half + 4), { y: f.roadY(f.at + i * 10), rot: f.heading(f.at) }); f.reserve(f.at - 8, f.at + 48, -40, -6); },
    train(f) {
      const d = f.half + 2.4 + 6.5;
      const cars = [['dl_loco', 0], ['dl_coach', -8.6], ['dl_coach', -17.8]].map(([p, off]) => ({ off, m: mover(f, parts[p], f.at + off, d, f.roadY(f.at), f.heading(f.at) + Math.PI) }));
      const smoke = [0, 1, 2, 3, 4, 5].map(() => ({ s: f.at, d, y: f.roadY(f.at) + 5, w: 2, h: 2 }));
      const cloud = cloudBank(f, mist, smoke);
      return {
        update: (q) => {
          const s = f.at - 30 + Math.max(0, Math.min(150, (q.s - f.at + 200) * 0.32));
          cars.forEach((c) => { const at = s + c.off; c.m.position.set(f.roadX(at) + d, f.roadY(at) + 0.06, -(at - f.zero)); c.m.rotation.y = f.heading(at) + Math.PI; });
          smoke.forEach((p, i) => { const u = (q.t * 0.45 + i / 6) % 1; p.s = s + 3.1 - u * 11; p.y = f.roadY(s) + 4.2 + u * 5; p.w = 1.2 + u * 5; p.h = 1 + u * 3.6; });
          cloud.update(q);
        },
      };
    },
    villas(f) { for (const [ds, side, v] of [[0, -1, 0], [28, 1, 1], [56, -1, 1]]) { const s = f.at + ds, d = side * (f.half + 13); f.put(`dl_villa${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.2 }); for (let i = -3; i <= 3; i++) f.put('dl_hydra', s + i * 1.7, d - side * 6.5, { y: f.roadY(s) - 0.15, rot: i }); f.reserve(s - 9, s + 9, d - 7, d + 7); } },
    nightmarket(f) {
      for (let i = 0; i < 9; i++) for (const side of [-1, 1]) { const s = f.at + i * 7, d = side * (f.half + 3.6); f.put(`dl_stall${(i + (side > 0 ? 1 : 0)) % 3}`, s, d, { y: f.roadY(s) + 0.05, rot: f.heading(s) - side * Math.PI / 2 }); }
      for (let i = 0; i < 7; i++) f.put('dl_lights', f.at + i * 10, 0, { y: f.roadY(f.at + i * 10) + 2.4, rot: f.heading(f.at + i * 10) });
      f.reserve(f.at - 4, f.at + 66, -(f.half + 7), -f.half); f.reserve(f.at - 4, f.at + 66, f.half, f.half + 7);
    },
    banhtrang(f) { for (let i = 0; i < 3; i++) f.put('dl_grill', f.at + i * 7, f.half + 2.6, { face: 'road', y: f.roadY(f.at + i * 7) + 0.02 }); const smoke = cloudBank(f, mist, [0, 1, 2].map((i) => ({ s: f.at + i * 7, d: f.half + 2.8, y: f.roadY(f.at) + 2.2, w: 2.2, h: 1.8 }))); return { update: smoke.update }; },
    soymilk(f) { for (let i = 0; i < 3; i++) f.put(i === 1 ? 'dl_milk' : 'dl_eat', f.at + i * 6.5, -(f.half + 2.8), { face: 'road', y: f.roadY(f.at + i * 6.5) + 0.04 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      const cone = (th, at, width) => Math.exp(-((b.angle(th, at * b.DEG) / width) ** 2));
      // pine-covered hills fold behind fold, with the two humps of Lang Biang to the north
      b.range({ r0: 760, r1: 1200, na: 900, nr: 34, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (30 + 105 * b.ridged(x / 300, z / 300)) },
        { rock: '#4c5446', veg: '#294a2a', vegLine: 700, vegAmt: 1, haze: 0.32, bump: 0.95, mist: 0.9 }, -20);
      b.range({ r0: 1500, r1: 2200, na: 720, nr: 26, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (70 + 150 * b.ridged(x / 520 + 7, z / 520) + 260 * cone(th, -62, 0.1) + 215 * cone(th, -48, 0.11)) },
        { rock: '#566072', veg: '#34505a', vegLine: 420, vegAmt: 0.75, haze: 0.56, bump: 0.7, mist: 0.6 }, -28);
    },
  };
}

const DL_GROUND = { verge: ['soil', [0.86, 0.72, 0.6]], land: ['meadow', [0.74, 0.92, 0.5]], shore: ['soil', [0.6, 0.52, 0.42]], rock: { above: 40, tint: [0.56, 0.6, 0.48] } };

const DALAT = {
  id: 'vn-dalat',
  country: 'Việt Nam', name: 'Đà Lạt', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Đồi thông mờ sương, dã quỳ vàng, hồ Xuân Hương, ga cổ và chợ đêm ấm lửa',
  kind: ['mountain', 'city', 'countryside'],
  season: 'winter',
  road: { lanes: 2, laneWidth: 3.1, shoulder: 0.4, surface: 'asphalt', bend: 1.0, height: DL_H, markings: { centre: 'dashed-yellow', edge: 'white' } },
  water: { level: 0, color: '#3c5c58', mix: 0.8, waves: 0.15 },
  times: { dawn: 4, day: 3, sunset: 3, night: 2 },
  weather: { clear: 4, overcast: 3, rain: 1, storm: 0, snow: 0, fog: 3 },
  air: { tint: '#c4d0d4', mix: 0.18, near: 180, far: 1600 },
  life: [],
  traffic: { density: 0.35, mix: { scooter: 8, moto: 3, taxi: 1, sedan: 0.8, suv: 1.2, minivan: 1, boxtruck: 0.4, bus: 0.3 }, local: [] },
  people: { density: 0.55, dress: ['áo ấm', 'khăn len', 'nón lá', 'mũ len', 'mũ bảo hiểm'], activities: ['hái dâu', 'trồng hoa', 'câu cá ven hồ', 'đạp thiên nga', 'đi xe ngựa', 'ăn bánh tráng nướng', 'uống sữa đậu nành nóng'] },
  signs: { style: 'vienna', lang: 'vi', name: 'ĐÀ LẠT', alt: 'Lâm Đồng' },
  authentic: {
    daquy: 'Hoa dã quỳ vàng nở rộ ven đường đầu mùa khô',
    datanla: 'Thác nước trong rừng thông cửa ngõ Đà Lạt',
    camping: 'Cắm trại đồi thông',
    mist: 'Sương mù thung lũng đặc trưng Đà Lạt',
    greenhouses: 'Nhà kính trồng rau hoa của Đà Lạt',
    strawberry: 'Vườn dâu tây',
    hydrangeas: 'Đồi hoa cẩm tú cầu',
    flowerrows: 'Luống hoa thương phẩm',
    swans: 'Thuyền đạp thiên nga trên hồ Xuân Hương',
    carriage: 'Xe ngựa du lịch quanh hồ',
    thuyta: 'Quán cà phê Thủy Tạ trên hồ Xuân Hương',
    anglers: 'Người dân câu cá ven hồ',
    blossom: 'Mai anh đào nở hồng cuối đông',
    picnic: 'Ngồi sưởi ấm ven hồ',
    station: 'Ga Đà Lạt ba mái nhọn kiến trúc Art Deco',
    train: 'Đầu máy hơi nước và toa gỗ tại ga Đà Lạt',
    villas: 'Biệt thự Pháp giữa vườn cẩm tú cầu',
    nightmarket: 'Chợ đêm Đà Lạt giăng đèn, bán áo len và đặc sản',
    banhtrang: 'Bánh tráng nướng than',
    soymilk: 'Sữa đậu nành nóng giữa đêm lạnh',
    birds: 'Chim bay trên mặt hồ',
  },
  route: {
    length: 5800, limit: 35,
    zones: [{ from: 0, limit: 40 }, { from: 2300, limit: 30 }],
    blend: 90,
    segments: [
      { at: 0, id: 'deo', name: 'Đèo thông', terrain: sides(dlHillL, dlHillR), ground: { ...DL_GROUND, land: ['soil', [0.72, 0.62, 0.42]] }, verge: 1,
        plants: [
          { kind: 'dl_pine0', per100: 22, d: [6, 60], scale: [0.7, 1.2] },
          { kind: 'dl_pine1', per100: 20, d: [8, 80], scale: [0.8, 1.2] },
          { kind: 'dl_pine2', per100: 10, d: [14, 110], scale: [0.8, 1.2] },
          { kind: 'dl_daquy', per100: 8, d: [4.2, 8], scale: [0.6, 1.0] },
          { kind: 'dl_bush', per100: 16, d: [4.2, 16], scale: [0.5, 1.2] },
          { kind: 'dl_grass', per100: 90, d: [3.8, 12], scale: [0.6, 1.2] },
          { kind: 'dl_forest', per100: 10, d: [80, 220], scale: [0.8, 1.4] },
        ] },
      { at: 1300, id: 'hoa', name: 'Làng hoa', terrain: sides(dlFarm, dlFarm), ground: { ...DL_GROUND, land: ['soil', [0.82, 0.62, 0.46]] }, verge: 0.8,
        plants: [
          { kind: 'dl_pine1', per100: 7, d: [55, 150], scale: [0.8, 1.1] },
          { kind: 'dl_bush', per100: 8, d: [5, 9], scale: [0.5, 0.9] },
          { kind: 'dl_forest', per100: 12, d: [80, 220], scale: [0.7, 1.2] },
        ] },
      { at: 2300, id: 'ho', name: 'Hồ Xuân Hương', terrain: sides(dlShore, dlLake), ground: { ...DL_GROUND, pave: ['paving', [0.9, 0.82, 0.74]] }, pavement: 3.4, verge: 0.6,
        plants: [
          { kind: 'dl_willow', per100: 7, d: [8.4, 10.4], side: 'right', scale: [0.75, 1.0] },
          { kind: 'dl_maianh', per100: 4, d: [8.6, 12], side: 'left', scale: [0.8, 1.1] },
          { kind: 'dl_pine1', per100: 16, d: [13, 80], side: 'left', scale: [0.8, 1.15] },
          { kind: 'dl_bush', per100: 20, d: [8.2, 11], side: 'right', scale: [0.5, 0.9] },
          { kind: 'dl_flowers', per100: 70, d: [8, 10.6], scale: [0.7, 1.0] },
          { kind: 'dl_forest', per100: 14, d: [250, 330], side: 'right', scale: [0.8, 1.2] },
        ] },
      { at: 3650, id: 'ga', name: 'Ga Đà Lạt', terrain: sides(dlTown, dlTown), ground: DL_GROUND, pavement: 2.4, verge: 1,
        plants: [
          { kind: 'dl_pine1', per100: 8, d: [18, 90], scale: [0.8, 1.15] },
          { kind: 'dl_broad', per100: 5, d: [20, 60], scale: [0.8, 1.1] },
          { kind: 'dl_bush', per100: 16, d: [15, 24], scale: [0.6, 1.0] },
          { kind: 'dl_grass', per100: 60, d: [13, 24], scale: [0.6, 1.0] },
        ] },
      { at: 4400, id: 'villa', name: 'Phố biệt thự', terrain: sides(dlTown, dlTown), ground: DL_GROUND, pavement: 2.6, verge: 1,
        plants: [
          { kind: 'dl_pine2', per100: 12, d: [22, 90], scale: [0.8, 1.15] },
          { kind: 'dl_maianh', per100: 6, d: [6.4, 8], scale: [0.7, 0.95] },
          { kind: 'dl_bush', per100: 14, d: [5.8, 7], scale: [0.5, 0.9] },
          { kind: 'dl_flowers', per100: 40, d: [6, 8], scale: [0.6, 1.0] },
        ] },
      { at: 5050, id: 'cho', name: 'Chợ đêm', terrain: sides(dlTown, dlTown), ground: { ...DL_GROUND, land: ['soil', [0.6, 0.55, 0.48]] }, pavement: 3.4, verge: 0.3,
        plants: [{ kind: 'dl_pine0', per100: 6, d: [26, 80], scale: [0.8, 1.1] }] },
    ],
    events: [
      { at: 90, span: 90, kind: 'daquy', name: 'Dã quỳ nở vàng' },
      { at: 320, span: 20, kind: 'datanla', name: 'Thác trong rừng thông', clear: [-28, -5] },
      { at: 530, span: 40, kind: 'camping', name: 'Cắm trại đồi thông', clear: [5, 14] },
      { at: 700, span: 90, kind: 'mist', name: 'Sương thung lũng' },
      { at: 940, span: 90, kind: 'daquy', name: 'Đồi dã quỳ' },
      { at: 1180, kind: 'birds', name: 'Chim rừng', params: { d: 26, count: 12, height: 10, color: '#2a2c30', size: 0.45 } },
      { at: 1380, span: 90, kind: 'greenhouses', name: 'Nhà kính trồng hoa' },
      { at: 1600, span: 50, kind: 'strawberry', name: 'Vườn dâu tây' },
      { at: 1800, span: 64, kind: 'hydrangeas', name: 'Đồi cẩm tú cầu' },
      { at: 2040, span: 64, kind: 'flowerrows', name: 'Cánh đồng hoa' },
      { at: 2300, span: 80, kind: 'swans', name: 'Thiên nga trên hồ' },
      { at: 2500, span: 26, kind: 'carriage', name: 'Xe ngựa ven hồ', lead: 500, trail: 260 },
      { at: 2700, span: 30, kind: 'thuyta', name: 'Thủy Tạ', lead: 900 },
      { at: 2900, span: 60, kind: 'anglers', name: 'Câu cá ven hồ' },
      { at: 3100, span: 100, kind: 'blossom', name: 'Mai anh đào' },
      { at: 3360, span: 80, kind: 'swans', name: 'Đạp thiên nga' },
      { at: 3520, span: 40, kind: 'picnic', name: 'Cà phê ven hồ' },
      { at: 3760, span: 48, kind: 'station', name: 'Ga Đà Lạt', lead: 900, clear: [-46, -6] },
      { at: 3960, span: 30, kind: 'train', name: 'Tàu hơi nước', lead: 700, trail: 260 },
      { at: 4200, span: 90, kind: 'mist', name: 'Sương chiều' },
      { at: 4460, span: 56, kind: 'villas', name: 'Biệt thự và cẩm tú cầu' },
      { at: 4740, span: 100, kind: 'blossom', name: 'Đường hoa anh đào Đà Lạt' },
      { at: 5080, span: 64, kind: 'nightmarket', name: 'Chợ đêm Đà Lạt' },
      { at: 5290, span: 20, kind: 'banhtrang', name: 'Bánh tráng nướng', clear: [4, 8] },
      { at: 5500, span: 20, kind: 'soymilk', name: 'Sữa đậu nành nóng', clear: [-9, -4] },
      { at: 5700, span: 60, kind: 'nightmarket', name: 'Phố ẩm thực đêm' },
    ],
  },
  init: dlInit,
};
