
/* =====================================================================================
   ĐÀ NẴNG: the long sand of Mỹ Khê with its woven basket boats, the white Lady Buddha on
   Sơn Trà, the golden Dragon Bridge over the Hàn river and the city streets. Summer.
   ===================================================================================== */
const DN_H = (s) => 4.4 + 0.2 * Math.sin(s / 190) + 6.6 * smooth(2450, 2760, s) * (1 - smooth(3360, 3660, s));
const DN_BRIDGE = [2700, 3340];
// sea and beach on the right of the coast road
const dnBeach = (s, a, ry) => {
  if (a < 17) return ry - 0.3;
  const shore = 50 + 5 * noise(s / 90, 3.1) + 2.5 * Math.sin(s / 31);
  if (a < shore - 16) return lerp(ry - 0.6, 1.9, smooth(17, shore - 16, a));
  return Math.max(-7, 1.9 - (a - (shore - 16)) / 16 * 2.0);
};
// low dunes and then the flat city inland
const dnCity = (s, a, ry) => ry - 0.3 + 0.4 * noise(s / 40, a / 30) * smooth(12, 30, a);
// the Sơn Trà side: the shore runs out to a wooded peninsula
const dnSonTra = (s, a, ry) => {
  if (a < 17) return ry - 0.3;
  if (a < 70) return lerp(ry - 0.6, -2, smooth(20, 70, a));
  if (a < 190) return -4;
  return -4 + smooth(190, 250, a) * 20 + smooth(225, 380, a) * (60 + 50 * ridged(s / 160, a / 120));
};
// open water of the Hàn
const dnRiver = (s, a, ry) => (a < 9 ? ry - 7 : -6);
// the western bank: quay, then the river beyond
const dnQuay = (s, a, ry) => (a < 24 ? ry - 0.3 : a < 26 ? -3 : a < 330 ? -5 : ry - 0.5);

// woven bamboo basket boat, the thúng chai of the central coast
function thung(b, rnd, { upside = false } = {}) {
  const tar = pick(rnd, ['thatch#5c4a34', 'thatch#4a3a2a', 'thatch#6e5a40', 'thatch#3c4a52']);
  if (upside) {
    b.lathe(0, 0, 0, [[1.08, 0], [1.02, 0.3], [0.7, 0.55], [0.02, 0.66]], tar, { seg: 20 });
    b.mesh(new THREE.TorusGeometry(1.07, 0.07, 5, 22).rotateX(Math.PI / 2), 'wood#8a6c48', new THREE.Matrix4().makeTranslation(0, 0.05, 0));
    return;
  }
  b.lathe(0, 0, 0, [[0.02, 0], [0.72, 0.06], [1.02, 0.34], [1.1, 0.62]], tar, { seg: 20 });
  b.lathe(0, 0.03, 0, [[1.05, 0.58], [0.95, 0.32], [0.68, 0.1], [0.02, 0.06]], 'thatch#a8905c', { seg: 20 });
  b.mesh(new THREE.TorusGeometry(1.08, 0.075, 5, 22).rotateX(Math.PI / 2), 'wood#9a7a50', new THREE.Matrix4().makeTranslation(0, 0.62, 0));
  b.beam(V(-0.95, 0.5, 0.2), V(0.95, 0.56, 0.2), 0.14, 'wood#8a6c48');
  b.beam(V(-1.3, 0.75, -0.3), V(1.2, 0.66, 0.5), 0.05, 'wood#a9885a');
  for (let i = 0; i < 7; i++) blob(b, range(rnd, -0.5, 0.5), 0.2, range(rnd, -0.6, 0.1), 0.24, 0.1, 0.2, i % 3 ? 'fabric#2c6a62' : 'fabric#c8b87c');
}
// the blue-and-red fishing launch drawn up at the river mouth
function bluBoat(b, flag, rnd) {
  b.hull(0, 0.1, 0, 11, 3.2, 1.1, 'paint#1d6aa8', { sheer: 1.0, rim: 'paint#c23a24', stern: 0.5, seg: 12, deck: 'paint#8c2a20' });
  b.box(-4, 1.0, -1.05, -1.4, 2.7, 1.05, 'paint#3c90b8').gable(-2.7, 2.7, 0, 2.9, 2.4, 0.35, 'paint#c8d8e0', { over: 0.15, ridge: false });
  for (const s of [-1, 1]) b.quad(V(s > 0 ? -3.6 : -1.8, 1.7, s * 1.07), V(s > 0 ? -1.8 : -3.6, 1.7, s * 1.07), V(s > 0 ? -1.8 : -3.6, 2.35, s * 1.07), V(s > 0 ? -3.6 : -1.8, 2.35, s * 1.07), 'window');
  b.beam(V(0, 1, 0), V(0, 4.4, 0), 0.09, 'wood#8a6a44').beam(V(3.6, 1, 0), V(3.8, 3.4, 0), 0.07, 'wood#8a6a44');
  b.sign(flag, 0.6, 4.0, 0, { width: 1.0, back: false }).sign(flag, 0.6, 4.0, 0, { width: 1.0, back: false, ry: Math.PI });
  if (rnd() < 0.6) person(b, { x: 2.2, y: 1.0, ry: rnd() * 6, pose: 'squat', top: pick(rnd, SHIRTS), hat: 'non', skin: SKIN[3] });
}
function parasol(b, rnd) {
  const c = pick(rnd, ['#1f7ab8', '#e8482c', '#f0b020', '#2c9c7c']);
  b.beam(V(0, -0.3, 0), V(0, 2.35, 0), 0.06, 'metal#d8d8d4');
  const n = 10, R = 1.55;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c2 = ((i + 1) / n) * TAU;
    b.tri(V(0, 2.6, 0), V(Math.cos(c2) * R, 2.05, Math.sin(c2) * R), V(Math.cos(a) * R, 2.05, Math.sin(a) * R), i % 2 ? `fabric${c}` : 'fabric#f4f0e4');
    b.tri(V(0, 2.55, 0), V(Math.cos(a) * R, 2.04, Math.sin(a) * R), V(Math.cos(c2) * R, 2.04, Math.sin(c2) * R), i % 2 ? `fabric${c}` : 'fabric#e4e0d4');
  }
  for (const x of [-0.95, 0.95]) {
    b.box(x - 0.34, 0.28, -0.7, x + 0.34, 0.36, 0.75, 'wood#a8845a', { bottom: true });
    b.quad(V(x - 0.34, 0.36, -0.7), V(x - 0.34, 0.85, -1.15), V(x + 0.34, 0.85, -1.15), V(x + 0.34, 0.36, -0.7), 'fabric#f4f0e4', { double: true });
    for (const z of [-0.55, 0.6]) b.box(x - 0.3, 0, z - 0.04, x + 0.3, 0.28, z + 0.04, 'wood#7a5a38');
    if (rnd() < 0.55) person(b, { x, y: 0.0, z: -0.35, pose: 'sit', top: pick(rnd, SHIRTS), bottom: pick(rnd, ['#2c4c6c', '#c84a3a', '#333']), skin: pick(rnd, SKIN), long: rnd() < 0.5, hat: rnd() < 0.3 ? 'non' : 'none' });
  }
}
function lifeguard(b, flag) {
  for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) b.beam(V(x * 1.25, -0.6, z * 1.25), V(x, 2.8, z), 0.12, 'wood#e8e4d8');
  b.box(-1.4, 2.7, -1.4, 1.4, 2.9, 1.4, 'wood#d8d0bc', { bottom: true });
  for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) b.beam(V(x, 2.9, z), V(x, 5.0, z), 0.08, 'wood#e8e4d8');
  b.pyramid(0, 5.0, 0, 3.4, 3.4, 0.9, 'fabric#d8281c');
  for (const [a, c] of [[V(-1.3, 2.9, 1.3), V(1.3, 2.9, 1.3)], [V(-1.3, 2.9, -1.3), V(-1.3, 2.9, 1.3)], [V(1.3, 2.9, -1.3), V(1.3, 2.9, 1.3)]]) b.railing(a, c, 0.9, 'wood#e8e4d8', { gap: 0.55, post: 0.06 });
  person(b, { x: 0, y: 2.9, z: 0.3, pose: 'stand', top: '#d8281c', bottom: '#d8281c', hat: 'cap', helmet: '#f4f0e4' });
  flagPole(b, flag, 7);
  for (let i = 0; i < 7; i++) b.box(-0.45, -0.1 + i * 0.42, 1.5 + (6 - i) * 0.2, 0.45, -0.04 + i * 0.42, 1.65 + (6 - i) * 0.2, 'wood#d8d0bc', { bottom: true });
}
// fishermen heaving a beach net in from the surf, the old way of the villages here
function netPull(b, rnd) {
  for (let i = 0; i < 9; i++) {
    const z = i * 1.15 - 5, x = 0.3 * Math.sin(i);
    person(b, { x, z, ry: Math.PI, pose: 'push', top: pick(rnd, ['#4a5c7c', '#8a5c3c', '#5c6c4c', '#7c7c84']), bottom: '#2c2c34', hat: rnd() < 0.7 ? 'non' : 'cap', helmet: '#3a4a3a', skin: SKIN[3], k: 0.95 });
  }
  b.beam(V(0.2, 0.95, -5.4), V(0.1, 0.85, 7.4), 0.06, 'fabric#8a7a58').beam(V(0.1, 0.85, 7.4), V(0.4, -0.1, 13), 0.06, 'fabric#8a7a58');
  for (let i = 0; i < 24; i++) blob(b, 2.2 + rnd() * 1.6, 0.1, -6 + rnd() * 2.2, 0.5, 0.2, 0.45, i % 3 ? 'fabric#4c6c5c' : 'fabric#8a9a7c');
  for (let i = 0; i < 2; i++) { b.cyl(2 - i, 0, -7 - i * 0.6, 0.35, 0.45, 0.45, 'thatch#a8884c', { seg: 9 }); }
}
function volleyball(b, rnd) {
  for (const x of [-4.5, 4.5]) b.cyl(x, -0.3, 0, 0.07, 0.07, 2.9, 'metal#e8e8e4', { seg: 8 });
  for (let i = 0; i <= 4; i++) b.beam(V(-4.5, 1.6 + i * 0.22, 0), V(4.5, 1.6 + i * 0.22, 0), 0.02, 'paint#222');
  for (let i = 0; i <= 26; i++) b.beam(V(-4.5 + i * 0.346, 1.6, 0), V(-4.5 + i * 0.346, 2.48, 0), 0.012, 'paint#222');
  b.beam(V(-4.5, 2.5, 0), V(4.5, 2.5, 0), 0.06, 'paint#f4f4f0');
  for (let i = 0; i < 6; i++) {
    const z = (i < 3 ? 1 : -1) * (1.4 + rnd() * 2.4), x = -3 + (i % 3) * 3 + rnd();
    person(b, { x, z, ry: z > 0 ? Math.PI : 0, pose: rnd() < 0.5 ? 'bend' : 'walk', top: i < 3 ? '#d8281c' : '#1f5c9c', bottom: '#22222a', skin: pick(rnd, SKIN), hat: 'none', long: rnd() < 0.4 });
  }
  blob(b, 0.5, 3.3, 0.3, 0.17, 0.17, 0.17, 'paint#f4e060');
}
// a beachfront hotel: bands of glass and balconies, a crown on top (generic, no brands)
function hotelTower(b, rnd, { w = 22, d = 16, floors = 20, tone = '#e8e4da', glass = true } = {}) {
  const fh = 3.3, H = 6 + floors * fh;
  b.box(-w / 2 - 3, -1, -d / 2 - 2, w / 2 + 3, 6, d / 2 + 3, 'stone#cfc8ba');
  b.quad(V(-w / 2 - 2, 0.4, d / 2 + 3.05), V(w / 2 + 2, 0.4, d / 2 + 3.05), V(w / 2 + 2, 4.6, d / 2 + 3.05), V(-w / 2 - 2, 4.6, d / 2 + 3.05), 'window');
  b.box(-w / 2, 6, -d / 2, w / 2, H, d / 2, `plaster${tone}`);
  for (let i = 0; i < floors; i++) {
    const y = 6 + i * fh;
    b.quad(V(-w / 2 + 0.7, y + 0.5, d / 2 + 0.04), V(w / 2 - 0.7, y + 0.5, d / 2 + 0.04), V(w / 2 - 0.7, y + 2.9, d / 2 + 0.04), V(-w / 2 + 0.7, y + 2.9, d / 2 + 0.04), 'window');
    for (const s of [-1, 1]) b.quad(V(s * (w / 2 + 0.04), y + 0.7, s * (d / 2 - 1)), V(s * (w / 2 + 0.04), y + 0.7, -s * (d / 2 - 1)), V(s * (w / 2 + 0.04), y + 2.7, -s * (d / 2 - 1)), V(s * (w / 2 + 0.04), y + 2.7, s * (d / 2 - 1)), 'window');
    b.box(-w / 2 - 0.2, y - 0.16, d / 2, w / 2 + 0.2, y + 0.06, d / 2 + 1.1, 'paint#f0ece2');
    if (glass) b.box(-w / 2, y + 0.06, d / 2 + 1.0, w / 2, y + 0.95, d / 2 + 1.06, 'glass#8cc0d0');
    else b.box(-w / 2, y + 0.8, d / 2 + 1.0, w / 2, y + 0.95, d / 2 + 1.08, 'metal#c8ccd0');
  }
  for (let x = -w / 2 + 0.3; x <= w / 2; x += w / 4 - 0.15) b.box(x - 0.22, 6, d / 2 - 0.1, x + 0.22, H, d / 2 + 0.5, 'paint#f4f0e6');
  b.box(-w / 2 - 0.5, H, -d / 2 - 0.5, w / 2 + 0.5, H + 0.6, d / 2 + 1.2, 'paint#f4f0e6', { bottom: true });
  b.box(-w / 4, H + 0.6, -d / 4, w / 4, H + 3.6, d / 4, `plaster${tone}`);
  if (rnd() < 0.5) b.pyramid(0, H + 3.6, 0, w / 2 + 1, d / 2 + 1, 2.4, 'metal#5a8c9c');
  else for (const x of [-w / 4, w / 4]) b.beam(V(x, H + 3.6, 0), V(x, H + 7, 0), 0.18, 'metal#c8ccd0');
  b.box(-w / 2 + 1, H + 3.62, d / 4 + 0.02, w / 2 - 1, H + 3.66, d / 4 + 0.06, { l: 'paint', c: '#ffd890', glow: 1.4 });
}
// open-fronted seafood house by the beach
function seafood(b, sign, rnd) {
  const w = 11;
  b.box(-w / 2, -0.6, -4, w / 2, 0.15, 4, 'paving#c8bca4');
  for (let i = 0; i <= 4; i++) for (const z of [-3.8, 3.4]) b.cyl(-w / 2 + 0.2 + i * (w - 0.4) / 4, 0.15, z, 0.1, 0.1, 3.3, 'wood#6a4a2e', { seg: 8 });
  b.hip(0, 3.45, -0.2, w, 8, 2.0, 'metal#2c6c9c', { over: 0.7, sag: 0.08 });
  b.sign(sign, 0, 3.15, 3.7, { width: 5.4, back: true, edge: 'metal#24303a' });
  for (let i = 0; i < 4; i++) {
    const x = -3.9 + i * 2.6, z = i % 2 ? -0.6 : 0.9;
    b.cyl(x, 0.15, z, 0.62, 0.62, 0.05, 'metal#d0d4d8', { seg: 14 }).cyl(x, 0.15, z, 0.05, 0.05, 0.6, 'metal#888c90', { seg: 6 });
    b.cyl(x, 0.75, z, 0.55, 0.55, 0.05, 'paint#2c6cb4', { seg: 14 });
    for (let k = 0; k < 5; k++) blob(b, x + range(rnd, -0.35, 0.35), 0.84, z + range(rnd, -0.35, 0.35), 0.11, 0.05, 0.11, pick(rnd, ['paint#e8622c', 'paint#e8e4d8', 'leaf#5c8c2a', 'paint#c83a22']));
    for (const a of [0.4, 2.6, 4.4]) {
      const px = x + Math.cos(a) * 0.95, pz = z + Math.sin(a) * 0.95;
      b.cyl(px, 0.15, pz, 0.2, 0.24, 0.3, 'paint#d8362c', { seg: 8 });
      if (rnd() < 0.7) person(b, { x: px, y: 0.02, z: pz, ry: Math.atan2(x - px, z - pz), pose: 'sit', top: pick(rnd, SHIRTS), skin: pick(rnd, SKIN), long: rnd() < 0.4 });
    }
  }
  // tanks of live seafood by the kerb
  for (let i = 0; i < 3; i++) { const x = -4.6 + i * 1.3; b.box(x, 0.15, 3.6, x + 1.1, 0.55, 4.4, 'paint#e8e4d8').box(x + 0.03, 0.55, 3.63, x + 1.07, 0.95, 4.37, 'glass#6cb8c8'); }
}
// Lady Buddha of Linh Ứng: serene white figure on a lotus throne, seen from across the bay
function ladyBuddha(b) {
  const white = 'marble#f4f2ec', soft = 'marble#e8e4da';
  b.lathe(0, 0, 0, [[9, 0], [9.6, 2.2], [8, 3.4], [8.6, 5], [7.2, 6]], soft, { seg: 24 });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, x = Math.cos(a), z = Math.sin(a); b.tri(V(x * 7.6 - z * 1.3, 4.6, z * 7.6 + x * 1.3), V(x * 10.6, 8.4, z * 10.6), V(x * 7.6 + z * 1.3, 4.6, z * 7.6 - x * 1.3), white); b.tri(V(x * 7.6 + z * 1.3, 4.6, z * 7.6 - x * 1.3), V(x * 10.6, 8.4, z * 10.6), V(x * 7.6 - z * 1.3, 4.6, z * 7.6 + x * 1.3), white); }
  // flowing robe
  b.lathe(0, 6, 0, [[6.4, 0], [5.6, 4], [4.4, 11], [3.9, 17], [3.6, 22], [3.9, 25], [3.4, 28], [1.6, 30], [1.2, 31]], white, { seg: 22 });
  for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.22, x = Math.sin(a), z = Math.cos(a); b.beam(V(x * 6.3, 6.4, z * 6.3), V(x * 3.9 * 0.96, 24, z * 3.9 * 0.96), 0.5, soft); }
  // head, veil and face
  blob(b, 0, 33.6, 0.2, 2.1, 2.5, 2.0, white);
  b.lathe(0, 30.5, -0.55, [[3.4, 0], [2.9, 3], [2.6, 5.2], [1.6, 6.6], [0.2, 7.1]], soft, { seg: 18 });
  blob(b, 0, 33.4, 1.3, 1.45, 1.95, 1.0, white);
  for (const s of [-1, 1]) b.beam(V(s * 0.85, 33.7, 2.22), V(s * 0.35, 33.75, 2.34), 0.14, 'stone#a8a298');
  b.beam(V(-0.32, 32.6, 2.28), V(0.32, 32.6, 2.28), 0.14, 'stone#b8aca0');
  blob(b, 0, 36.6, 0.6, 0.6, 0.6, 0.6, white);
  // hands: one raised in blessing, one holding the vase of pure water
  limb(b, V(3.2, 25, 0.8), V(2.4, 20.4, 3.6), 0.9, white); limb(b, V(2.4, 20.4, 3.6), V(0.6, 21.2, 4.6), 0.7, white);
  limb(b, V(-3.2, 25, 0.8), V(-2.6, 21, 3.8), 0.9, white); limb(b, V(-2.6, 21, 3.8), V(-1.1, 23.4, 4.6), 0.65, white);
  blob(b, -1.0, 24.2, 4.7, 0.42, 0.75, 0.3, white);
  b.lathe(0.5, 19.6, 4.6, [[0.4, 0], [1.0, 0.9], [0.85, 2.0], [0.35, 2.6], [0.55, 3.2]], 'marble#d8e8e0', { seg: 12 });
}
// Đà Nẵng's pink cathedral with the rooster weathervane
function pinkChurch(b) {
  const pink = 'plaster#e89a94', trim = 'plaster#f6ece4', roof = 'tile#9c4c3c';
  b.box(-9, -1, -16, 9, 0.4, 14, 'paving#c8c0b0');
  b.box(-6.5, 0.4, -15, 6.5, 12, 6, pink, { top: false });
  b.at(0, 0, 0, Math.PI / 2, () => b.gable(4.5, 12, 0, 21, 13, 6, roof, { over: 0.35, wall: pink }));
  for (const s of [-1, 1]) for (let z = -12; z <= 2; z += 4.6) {
    b.at(s * 6.52, 0, z, s * Math.PI / 2, () => b.opening(-0.9, 2.6, 0.9, 8.6, 0.04, 'archwindow#e8d8a8', { wall: pink, frame: trim, depth: 0.25 }));
    b.box(s * 6.5 - 0.4, 0.4, z + 1.9, s * 6.5 + 0.6 * s + 0.4, 11, z + 2.7, trim);
    b.pyramid(s * 6.9, 12, z + 2.3, 0.9, 0.9, 1.8, trim);
  }
  b.box(-6.6, 0.4, 6, 6.6, 16, 10, pink, { top: false });
  for (const x of [-4.4, 0, 4.4]) b.opening(x - 1.1, 0.4, x + 1.1, x ? 5.4 : 6.8, 10.02, 'door#6a3a2c', { wall: pink, frame: trim, depth: 0.45, sill: false });
  b.mesh(new THREE.TorusGeometry(2.0, 0.28, 6, 28), trim, new THREE.Matrix4().makeTranslation(0, 10.6, 10.1));
  b.mesh(new THREE.CircleGeometry(1.95, 28), { l: 'glass', c: '#9ab0d8', glow: 0.8 }, new THREE.Matrix4().makeTranslation(0, 10.6, 10.06));
  for (let i = 0; i < 6; i++) b.beam(V(-2 * Math.cos(i * 0.524), 10.6 - 2 * Math.sin(i * 0.524), 10.14), V(2 * Math.cos(i * 0.524), 10.6 + 2 * Math.sin(i * 0.524), 10.14), 0.1, trim);
  for (const x of [-4.4, 4.4]) { b.opening(x - 0.65, 8, x + 0.65, 13, 10.02, 'archwindow#d8c898', { wall: pink, frame: trim, depth: 0.2 }); b.box(x - 1.3, 16, 7.4, x + 1.3, 19, 10, pink); b.pyramid(x, 19, 8.7, 2.8, 2.8, 4.4, roof); }
  // the tall bell tower
  b.box(-2.6, 16, 5.5, 2.6, 27, 10.2, pink, { top: false });
  for (const face of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) b.at(0, 0, 7.85, face, () => { const z = Math.abs(Math.sin(face)) > 0.5 ? 2.62 : 2.37; b.opening(-0.9, 19.4, 0.9, 24.4, z, 'lattice#4a2a22', { wall: pink, frame: trim, depth: 0.25 }); });
  for (const [x, z] of [[-2.6, 5.5], [2.6, 5.5], [-2.6, 10.2], [2.6, 10.2]]) { b.box(x - 0.35, 16, z - 0.35, x + 0.35, 28, z + 0.35, trim); b.pyramid(x, 28, z, 0.8, 0.8, 2.2, trim); }
  b.box(-3, 27, 5.1, 3, 27.6, 10.6, trim);
  b.pyramid(0, 27.6, 7.85, 5.2, 5.0, 14, roof);
  b.beam(V(0, 41, 7.85), V(0, 44.2, 7.85), 0.18, 'metal#e8c050').beam(V(-0.8, 42.6, 7.85), V(0.8, 42.6, 7.85), 0.14, 'metal#e8c050');
  // the rooster that gives the church its nickname
  blob(b, 0, 44.6, 7.85, 0.55, 0.4, 0.2, 'metal#f0c040');
  b.blade(V(-0.4, 44.6, 7.85), V(-1.15, 45.4, 7.85), V(-0.85, 44.4, 7.85), 'metal#f0c040').blade(V(0.35, 44.8, 7.85), V(0.72, 45.3, 7.85), V(0.5, 44.6, 7.85), 'metal#f0c040');
}
// Chợ Hàn: the two-storey market at the middle of town
function hanMarket(b, sign, rnd) {
  const w = 30;
  b.box(-w / 2, -1, -9, w / 2, 0.3, 9, 'paving#b8b0a0');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.3, z: 7, floors: 1, fh: 4.2, bays: 9, wall: 'plaster#f0d884', shop: true, frame: 'paint#f4f0e4', cornice: true });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 4.5, z: 7, floors: 1, fh: 3.8, bays: 13, wall: 'plaster#f4e09c', win: 'shutters#4a7a6c', ww: 0.66, wh: 0.66, frame: 'paint#f4f0e4', cornice: true });
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.3, s * 7), V(s * w / 2, 0.3, -s * 7), V(s * w / 2, 8.3, -s * 7), V(s * w / 2, 8.3, s * 7), 'plaster#e8cc78');
  b.quad(V(w / 2, 0.3, -7), V(-w / 2, 0.3, -7), V(-w / 2, 8.3, -7), V(w / 2, 8.3, -7), 'plaster#e8cc78');
  b.hip(0, 8.3, 0, w, 14, 3.4, 'tile#b8583c', { over: 0.6 });
  b.box(-5.5, 8.3, 6.6, 5.5, 11.4, 7.4, 'plaster#f4e09c');
  b.sign(sign, 0, 9.9, 7.5, { width: 8.5 });
  b.box(-w / 2, 4.2, 7, w / 2, 4.55, 8.6, 'concrete#c8c0ac', { bottom: true });
  for (let i = 0; i < 14; i++) person(b, { x: range(rnd, -13, 13), z: range(rnd, 7.6, 9), ry: rnd() * 6, pose: rnd() < 0.3 ? 'squat' : 'walk', top: pick(rnd, SHIRTS), hat: rnd() < 0.4 ? 'non' : 'none', skin: pick(rnd, SKIN), long: rnd() < 0.5 });
}
// the Chăm sculpture museum: ochre colonial galleries and weathered sandstone pieces on plinths
function chamMuseum(b, rnd) {
  const wall = 'plaster#e8bc62', w = 26;
  b.box(-w / 2 - 1, -1, -8, w / 2 + 1, 1.0, 8, 'stone#b0a48c');
  b.box(-w / 2 + 2, 1.0, -6, w / 2 - 2, 7, 3, wall);
  for (let i = 0; i <= 8; i++) {
    const x = -w / 2 + 0.6 + i * (w - 1.2) / 8;
    b.box(x - 0.34, 1.0, 5.2, x + 0.34, 5.4, 6, wall);
    b.box(x - 0.45, 5.4, 5.1, x + 0.45, 5.75, 6.1, 'plaster#f4ecd8');
  }
  for (let i = 0; i < 8; i++) {
    const x = -w / 2 + 0.6 + (i + 0.5) * (w - 1.2) / 8;
    b.mesh(new THREE.TorusGeometry((w - 1.2) / 16 - 0.3, 0.32, 5, 16, Math.PI), wall, new THREE.Matrix4().makeTranslation(x, 5.2, 5.6));
  }
  b.box(-w / 2, 5.75, 2.8, w / 2, 7, 6.2, wall, { bottom: true });
  b.hip(0, 7, 0, w, 12.4, 3.4, 'tile#b05c3c', { over: 0.8, sag: 0.12 });
  b.at(0, 0, 4.4, 0, () => b.gable(0, 7.2, 0, 7, 4, 2.6, 'tile#a85036', { over: 0.4, wall }));
  // Chăm sandstone on plinths in the garden: lingas, a carved pedestal, stele
  for (const [x, z, h] of [[-9, 8.6, 1.5], [-4.5, 9.2, 1.1], [4.8, 9, 1.8], [9.4, 8.4, 1.2]]) {
    b.box(x - 0.8, 0, z - 0.6, x + 0.8, 0.5, z + 0.6, 'stone#8c8474');
    b.lathe(x, 0.5, z, [[0.45, 0], [0.55, 0.18], [0.34, 0.3], [0.32, h * 0.72], [0.4, h * 0.8], [0.02, h]], 'stone#b0906c', { seg: 9, flat: true });
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; blob(b, x + Math.cos(a) * 0.48, 0.66, z + Math.sin(a) * 0.48, 0.1, 0.14, 0.1, 'stone#a8886a'); }
  }
  for (let i = 0; i < 6; i++) person(b, { x: range(rnd, -8, 8), y: 0, z: range(rnd, 9.5, 11), ry: rnd() * 6, pose: 'walk', top: pick(rnd, SHIRTS), skin: pick(rnd, SKIN), hat: rnd() < 0.5 ? 'non' : 'cap', helmet: '#2c5c8c' });
}
// scales of the golden dragon
function scaleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#c99018'; g.fillRect(0, 0, 128, 128);
  for (let row = -1; row < 9; row++) for (let i = -1; i < 9; i++) {
    const x = i * 16 + (row & 1) * 8, y = row * 16;
    const gr = g.createRadialGradient(x, y - 3, 1, x, y, 13);
    gr.addColorStop(0, '#ffe48a'); gr.addColorStop(0.6, '#f2bc2c'); gr.addColorStop(1, '#8a5c08');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, 11, 0, Math.PI); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
// head of the dragon, facing +z, built round the neck end at the origin
function dragonHead(b) {
  const gold = { l: 'metal', c: '#f4bc28', metal: 0.8, rough: 0.32, glow: 0.5 }, deep = { l: 'metal', c: '#c8881c', metal: 0.8, rough: 0.4, glow: 0.35 };
  const flame = { l: 'metal', c: '#f08418', metal: 0.6, rough: 0.4, glow: 0.7 }, ivory = 'marble#f8f4e4';
  blob(b, 0, 0.3, 0.6, 1.5, 1.4, 1.9, gold);
  blob(b, 0, 1.0, 2.2, 1.25, 0.85, 1.6, gold);
  // upper snout, curling tip, and the open lower jaw
  limb(b, V(0, 0.75, 2.6), V(0, 0.95, 5.0), 0.75, gold);
  blob(b, 0, 1.25, 5.1, 0.8, 0.55, 0.65, gold);
  for (const s of [-1, 1]) blob(b, s * 0.42, 1.65, 5.35, 0.22, 0.22, 0.22, deep);
  limb(b, V(0, -0.7, 1.4), V(0, -1.55, 4.3), 0.5, deep);
  blob(b, 0, -1.55, 4.4, 0.55, 0.34, 0.45, deep);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const z = 2.4 + i * 0.3, x = s * (0.72 - i * 0.02);
    b.blade(V(x, 0.3 + i * 0.03, z - 0.1), V(x, 0.3 + i * 0.03, z + 0.1), V(x * 0.95, -0.12 + i * 0.02, z), ivory);
    b.blade(V(x * 0.7, -0.62 - i * 0.09, z - 0.3), V(x * 0.7, -0.66 - i * 0.09, z - 0.1), V(x * 0.7, -0.3 - i * 0.09, z - 0.2), ivory);
  }
  // the pearl held in the jaws
  blob(b, 0, -0.35, 4.3, 0.5, 0.5, 0.5, { l: 'paint', c: '#ffe8d0', glow: 2.4 });
  for (const s of [-1, 1]) {
    // eyes under heavy curling brows
    blob(b, s * 0.82, 1.55, 2.7, 0.34, 0.34, 0.34, ivory);
    blob(b, s * 0.95, 1.58, 2.95, 0.16, 0.16, 0.14, { l: 'paint', c: '#20140a', glow: 0 });
    for (let i = 0; i < 6; i++) limb(b, V(s * (0.55 + i * 0.1), 1.95 + Math.sin(i * 0.7) * 0.25, 3.1 - i * 0.3), V(s * (0.65 + i * 0.12), 1.95 + Math.sin((i + 1) * 0.7) * 0.3, 2.8 - i * 0.3), 0.2 - i * 0.015, flame);
    // antlers
    limb(b, V(s * 0.6, 1.9, 1.3), V(s * 1.2, 3.2, -0.2), 0.22, deep);
    limb(b, V(s * 1.2, 3.2, -0.2), V(s * 1.35, 4.4, -1.8), 0.15, deep);
    limb(b, V(s * 1.2, 3.2, -0.2), V(s * 2.0, 3.9, -0.3), 0.12, deep);
    // long whiskers sweeping back
    let p = V(s * 0.75, 0.9, 4.9);
    for (let i = 1; i <= 9; i++) { const q = V(s * (0.75 + i * 0.36), 0.9 + Math.sin(i * 0.75) * 0.75, 4.9 - i * 0.55); b.beam(p, q, 0.13 - i * 0.01, gold); p = q; }
    // mane of flames round the jaw and neck
    for (let i = 0; i < 11; i++) {
      const y = 1.7 - i * 0.33, z = 0.6 - (i % 3) * 0.25, base = V(s * 1.25, y, z);
      b.blade(base.clone().add(V(0, 0.3, 0.2)), base.clone().add(V(0, -0.3, 0.2)), base.clone().add(V(s * (0.9 + (i % 3) * 0.45), 0.55, -2.0 - (i % 4) * 0.4)), i % 2 ? flame : gold);
      b.blade(base.clone().add(V(0, -0.3, 0.2)), base.clone().add(V(0, 0.3, 0.2)), base.clone().add(V(s * (0.9 + (i % 3) * 0.45), 0.55, -2.0 - (i % 4) * 0.4)), i % 2 ? flame : gold);
    }
  }
  // the tall flame crest on the nose and forehead
  for (let i = 0; i < 6; i++) {
    const z = 4.6 - i * 0.62, h = 1.1 + Math.sin(i * 0.9) * 0.5 + i * 0.12;
    const a = V(0, 1.5 + i * 0.1, z), c = V(0, 1.55 + i * 0.1, z - 0.6), tip = V(0, 1.6 + i * 0.1 + h, z - 0.9);
    b.blade(a, c, tip, flame).blade(c, a, tip, flame);
  }
}
// the lotus that ends the tail
function lotusTail(b) {
  const pink = { l: 'metal', c: '#f08a68', metal: 0.5, rough: 0.45, glow: 0.6 }, gold = { l: 'metal', c: '#f4bc28', metal: 0.8, rough: 0.32, glow: 0.5 };
  for (const [ring, n, len, up] of [[0, 8, 4.4, 0.55], [1, 7, 3.8, 1.05], [2, 5, 3.0, 1.4]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + ring * 0.4, x = Math.cos(a), z = Math.sin(a);
    const base = V(x * 0.4, ring * 0.4, z * 0.4), tip = V(x * len * Math.cos(up), Math.sin(up) * len + ring * 0.4, z * len * Math.cos(up));
    const mid = base.clone().lerp(tip, 0.55).add(V(0, -0.25, 0)), side = V(-z * 1.05, 0.1, x * 1.05);
    const l = mid.clone().add(side), r = mid.clone().sub(side), m = ring % 2 ? gold : pink;
    b.blade(base, l, tip, m).blade(base, tip, r, m).blade(l, base, tip, m).blade(tip, base, r, m);
  }
  blob(b, 0, 1.0, 0, 0.9, 0.9, 0.9, gold);
}
// bursts of fireworks above the river, only after dark
function fireworks(f, centres, { seed = 5, size = 2.6 } = {}) {
  const PER = 150, n = centres.length * PER, sp = sparks(f, n, size), r = rng(seed);
  const dirs = [], tones = ['#ff5a3c', '#ffd35c', '#7ce0ff', '#c87cff', '#7cff8c', '#ff7cc0', '#ffffff'];
  for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * TAU, k = 0.75 + r() * 0.3; const s = Math.sqrt(1 - u * u); dirs.push(V(Math.cos(a) * s * k, u * k, Math.sin(a) * s * k)); }
  const at = centres.map((c) => local(f, c.s, c.d, c.y));
  return ({ t: now = 0, night = 0 }) => {
    sp.points.visible = night > 0.4;
    if (!sp.points.visible) return;
    at.forEach((c, j) => {
      const period = 3.4 + (j % 3) * 0.6, q = (now + j * 1.37) / period, cycle = Math.floor(q), u = q - cycle;
      const tone = col(tones[(hash(cycle * 7.3 + j * 3.1) * tones.length) | 0]);
      const cx = c.x + (hash(cycle + j) - 0.5) * 40, cy = c.y + (hash(cycle * 2 + j) - 0.5) * 24, cz = c.z + (hash(cycle * 3 + j) - 0.5) * 30;
      const R = 34 * (1 - Math.exp(-u * 5)), fall = 16 * u * u, fade = u < 0.12 ? 0 : Math.max(0, 1 - (u - 0.12) / 0.82);
      for (let i = 0; i < PER; i++) {
        const k = (j * PER + i) * 3, d = dirs[j * PER + i];
        // the rising rocket before the burst
        if (u < 0.12) {
          const w = (u / 0.12) * (1 - (i % 20) / 60);
          sp.pos[k] = cx; sp.pos[k + 1] = 4 + (cy - 4) * w; sp.pos[k + 2] = cz;
          const g = i < 20 ? 0.7 : 0;
          sp.color[k] = g; sp.color[k + 1] = g * 0.7; sp.color[k + 2] = g * 0.35;
          continue;
        }
        const trail = 1 - (i % 3) * 0.12;
        sp.pos[k] = cx + d.x * R * trail; sp.pos[k + 1] = cy + d.y * R * trail - fall; sp.pos[k + 2] = cz + d.z * R * trail;
        const tw = 0.75 + 0.25 * Math.sin(now * 23 + i);
        sp.color[k] = tone.r * fade * tw * 1.6; sp.color[k + 1] = tone.g * fade * tw * 1.6; sp.color[k + 2] = tone.b * fade * tw * 1.6;
      }
    });
    sp.geo.attributes.position.needsUpdate = true;
    sp.geo.attributes.color.needsUpdate = true;
  };
}
// the dragon body over the bridge: points [distance from the head end, height over the deck]
const DRAGON = [[20, 11.5], [32, 13], [50, 8], [62, 0], [74, -4], [90, 0], [125, 15], [160, 0], [175, -4], [192, 0], [247, 23], [302, 0], [317, -4], [334, 0], [390, 25], [446, 0], [460, -4], [476, 0], [520, 17], [562, 0], [577, -3], [594, 1], [610, 6], [624, 8]];

function dnInit(assets, kit) {
  const t = toolbox(assets, kit, 310);
  const { parts, leafMat } = t;
  const flag = flagSign(kit);
  const sg = signSet(kit, [
    ['MÌ QUẢNG BÀ MUA', '#c8481c', '#fff4d0'], ['BÁNH TRÁNG CUỐN THỊT HEO', '#2a6a3a'], ['BÚN CHẢ CÁ', '#a8281c', '#ffe9a0'], ['CÀ PHÊ MUỐI', '#4a2e1c', '#f4e8c0'],
    ['HẢI SẢN BIỂN MỸ KHÊ', '#1f5c9c'], ['KHÁCH SẠN SÓNG BIỂN', '#1c4c5c'], ['BÁNH XÈO · NEM LỤI', '#8a2a18', '#ffd35c'], ['SỬA XE · RỬA XE', '#1c3a6a', '#ffd35c'],
  ]);
  const marketSign = kit.sign({ w: 8, h: 1.4, lines: [{ t: 'CHỢ HÀN', size: 0.82, font: kit.fonts.serif }], bg: '#b8201c', fg: '#ffe070', border: '#ffe070', lit: 0.6 });
  const roadSign = kit.sign({ w: 4.2, h: 1.2, lines: [{ t: '↑ Cầu Rồng', size: 0.4 }, { t: 'Trung tâm thành phố', size: 0.3, weight: 500 }], bg: '#1d4f91', fg: '#ffffff', border: '#ffffff', lit: 0.2 });
  const pagodaSign = kit.sign({ w: 4.6, h: 0.8, lines: [{ t: 'CHÙA LINH ỨNG · SƠN TRÀ', size: 0.34, font: kit.fonts.serif }], bg: '#6a140c', fg: '#f4cf6a', border: '#f4cf6a', lit: 0.3 });

  t.tree('dn_coco', (b, s) => coconut(b, s, rng(311)), (b, s) => coconut(b, s, rng(311), { lite: true }));
  t.tree('dn_coco2', (b, s) => coconut(b, s, rng(319), { h: 9 }), (b, s) => coconut(b, s, rng(319), { lite: true, h: 9 }));
  t.tree('dn_casu', (b, s) => casuarina(b, s, rng(312)), (b, s) => casuarina(b, s, rng(312), { lite: true }));
  t.tree('dn_tree', (b, s) => broadleaf(b, s, rng(313), { h: 7, crown: 3.4, flat: 0.62, cards: 56 }), farCrown(kit, leafMat, ['#4a7424', '#5c8a2c'], 4.8, 3));
  t.tree('dn_flower', (b, s) => broadleaf(b, s, rng(314), { h: 6, crown: 3, flat: 0.55, cards: 40, flower: '#e8388c', flowers: 30 }), farCrown(kit, leafMat, ['#4a7424', '#d83c84'], 4.2, 2.8));
  t.leaves('dn_bush', (s) => bush(s, rng(315), { r: 0.9, h: 0.8, n: 16, colours: ['#3c6a22', '#54842a'] }), true);
  t.leaves('dn_forest', (s) => { const r = rng(316); for (let i = 0; i < 5; i++) bush(s, r, { r: 3.8, h: 6, n: 11, size: 3.6, x: r() * 16 - 8, z: r() * 16 - 8, colours: ['#2c4c20', '#3a5c26', '#4a6c2c'] }); });
  t.tuft('dn_dune', LEAF.grass, ['#8a9a48', '#a8a860', '#6c8438'], { n: 3, spread: 0.8, w: 0.7, h: 0.5 });

  for (let v = 0; v < 2; v++) t.make(`dn_thung${v}`, (b) => thung(b, rng(320 + v)));
  t.make('dn_thungup', (b) => thung(b, rng(322), { upside: true }));
  for (let v = 0; v < 2; v++) t.make(`dn_boat${v}`, (b) => bluBoat(b, flag, rng(323 + v)));
  for (let v = 0; v < 3; v++) t.make(`dn_para${v}`, (b) => parasol(b, rng(325 + v)));
  t.make('dn_guard', (b) => lifeguard(b, flag));
  t.make('dn_netpull', (b) => netPull(b, rng(330)));
  t.make('dn_volley', (b) => volleyball(b, rng(331)));
  for (let v = 0; v < 3; v++) t.make(`dn_tower${v}`, (b) => hotelTower(b, rng(332 + v), { w: [20, 26, 16][v], floors: [22, 16, 28][v], tone: ['#eae6dc', '#d8e0e4', '#e8d8c4'][v], glass: v !== 1 }));
  for (let v = 0; v < 4; v++) {
    const o = { w: [4.2, 5, 4.4, 4][v], floors: [3, 4, 5, 3][v], colour: PASTEL[[4, 0, 3, 1][v]], sign: sg[[0, 1, 5, 2][v]], roof: v === 3 ? 'tile' : 'flat' };
    t.lod(`dn_house${v}`, (b) => tubeHouse(b, rng(340 + v), o), (b) => tubeFar(b, o));
  }
  for (let v = 0; v < 2; v++) t.make(`dn_seafood${v}`, (b) => seafood(b, sg[v ? 6 : 4], rng(345 + v)));
  t.make('dn_eat', (b) => eatery(b, rng(348)));
  t.make('dn_cart', (b) => foodCart(b, sg[2], rng(349)));
  t.make('dn_bikes', (b) => parkedBikes(b, rng(350), 7));
  t.small('dn_lamp', (b) => streetLamp(b, { h: 8, arm: 1.8 }));
  t.make('dn_wall', (b) => {
    b.box(-0.35, -2.4, -10, 0.35, 0.45, 10, 'stone#c4bcae');
    for (let z = -10; z < 10; z += 2.5) b.box(-0.2, 0.45, z, 0.2, 0.9, z + 0.3, 'concrete#d8d4cc');
    b.beam(V(0, 0.95, -10), V(0, 0.95, 10), 0.12, 'metal#d0d4d8');
  });
  t.make('dn_foam', (b) => {
    const r = rng(351);
    for (let i = 0; i < 40; i++) { const z = i - 20, x = Math.sin(i * 0.7) * 0.6 + r() * 0.5, w = 0.5 + r() * 1.1; b.quad(V(x - w, 0, z), V(x + w * 0.4, 0, z + 1.1), V(x + w, 0.02, z - 0.1), V(x - w * 0.2, 0.02, z - 1), 'paint#f4f8f8'); }
  });
  t.make('dn_lady', ladyBuddha);
  t.make('dn_temple', (b) => temple(b, pagodaSign));
  t.make('dn_church', pinkChurch);
  t.make('dn_market', (b) => hanMarket(b, marketSign, rng(352)));
  t.make('dn_cham', (b) => chamMuseum(b, rng(353)));
  t.make('dn_roadsign', (b) => {
    for (const x of [-7.6, 7.6]) b.cyl(x, -0.3, 0, 0.18, 0.18, 7.4, 'metal#b8bcc0', { seg: 9 });
    b.beam(V(-7.6, 6.9, 0), V(7.6, 6.9, 0), 0.24, 'metal#b8bcc0');
    b.sign(roadSign, 3.4, 6.2, 0.14, { width: 4.6, back: true, edge: 'metal#0f3a6a' });
  });
  t.make('dn_flag', (b) => flagPole(b, flag, 6));
  t.make('dn_bed', (b) => {
    const r = rng(354);
    b.box(-1.2, -0.3, -5, 1.2, 0.28, 5, 'stone#cfc6b4').box(-1, 0.28, -4.8, 1, 0.34, 4.8, 'leaf#3c6420');
    for (let i = 0; i < 260; i++) blob(b, range(r, -0.9, 0.9), 0.42 + r() * 0.06, range(r, -4.6, 4.6), 0.09, 0.08, 0.09, ['paint#e83c3c', 'paint#f4b820', 'paint#f4f0e4', 'paint#e860a8'][(i / 65) | 0]);
  });
  t.make('dn_cruise', (b) => {
    b.hull(0, 0.1, 0, 24, 6.4, 1.6, 'paint#eceae4', { sheer: 0.6, rim: 'paint#1f6c8c', stern: 0.7, seg: 16, deck: 'wood#b08a60' });
    for (const s of [-1, 1]) b.at(-2, 1.6, s * 2.6, s > 0 ? 0 : Math.PI, () => b.facade({ x0: -8, x1: 8, y0: 0, z: 0, floors: 1, fh: 2.5, bays: 8, wall: 'paint#f4f2ec', win: 'window', ww: 0.8, wh: 0.66, frame: 'paint#1f6c8c', cornice: false }));
    b.box(-10.4, 4.1, -3, 6.4, 4.3, 3, 'paint#f4f2ec', { bottom: true });
    for (const s of [-1, 1]) b.railing(V(-10.2, 4.3, s * 2.9), V(6.2, 4.3, s * 2.9), 0.95, 'metal#e8e8e4', { gap: 0.6 });
    for (let i = 0; i < 34; i++) { const x = -10 + (i % 17) * 1.0, z = i < 17 ? 2.95 : -2.95; blob(b, x, 4.0, z, 0.09, 0.09, 0.09, { l: 'paint', c: ['#ff5050', '#ffe060', '#60e0ff', '#80ff80'][i % 4], glow: 2.6 }); }
    const r = rng(355);
    for (let i = 0; i < 9; i++) person(b, { x: range(r, -9, 5), y: 4.3, z: range(r, -2, 2), ry: r() * 6, pose: r() < 0.5 ? 'stand' : 'sit', top: pick(r, SHIRTS), skin: pick(r, SKIN), long: r() < 0.5 });
  });
  t.make('dn_hanbridge', (b) => {
    // the Hàn river swing bridge: a single mast with a fan of stays, deck running across the water (+x)
    const L = 190;
    b.box(0, 5.2, -5, L, 6.4, 5, 'concrete#c8ccd0', { bottom: true });
    for (let x = 14; x < L; x += 32) b.box(x - 2, -6, -3.5, x + 2, 5.2, 3.5, 'concrete#b4b8bc');
    for (const z of [-4.8, 4.8]) b.railing(V(0, 6.4, z), V(L, 6.4, z), 1.1, 'metal#e8ecf0', { gap: 4.5, post: 0.09 });
    const mx = L * 0.5;
    for (const s of [-1, 1]) b.beam(V(mx, 6.4, s * 4), V(mx, 46, s * 0.8), 1.3, 'paint#e8ecf4');
    b.beam(V(mx, 30, -2.2), V(mx, 30, 2.2), 0.9, 'paint#e8ecf4').beam(V(mx, 45, -1), V(mx, 45, 1), 0.9, 'paint#e8ecf4');
    for (let i = 1; i <= 7; i++) for (const s of [-1, 1]) for (const z of [-3.6, 3.6]) b.beam(V(mx, 24 + i * 3, z * 0.25), V(mx + s * i * 11, 6.5, z), 0.14, { l: 'paint', c: '#c8e4ff', glow: 0.9 });
    b.box(mx - 1.2, 46, -1.2, mx + 1.2, 48.4, 1.2, { l: 'paint', c: '#ff7ab8', glow: 2.0 });
  });
  t.make('dn_kite', (b) => {
    // a kite shaped as a swallow, flown off the beach
    b.blade(V(0, 0.9, 0), V(-1.5, -0.2, 0.2), V(0, 0.2, 0), 'fabric#e8382c').blade(V(0, 0.9, 0), V(0, 0.2, 0), V(1.5, -0.2, 0.2), 'fabric#f4a018');
    b.blade(V(0, 0.2, 0), V(-0.6, -1.1, 0), V(0, -0.3, 0), 'fabric#2c7cc4').blade(V(0, 0.2, 0), V(0, -0.3, 0), V(0.6, -1.1, 0), 'fabric#2c9c7c');
    b.blade(V(0, 0.2, 0), V(0, 0.9, 0), V(-1.5, -0.2, 0.2), 'fabric#e8382c').blade(V(0, 0.9, 0), V(0, 0.2, 0), V(1.5, -0.2, 0.2), 'fabric#f4a018');
  });

  // materials of the dragon
  const scales = kit.own(scaleTexture());
  const dragonMat = kit.own(new THREE.MeshStandardMaterial({ map: scales, emissiveMap: scales, emissive: '#ffb020', emissiveIntensity: 0, metalness: 0.62, roughness: 0.36 }));

  const populate = (f) => {
    const r = f.rnd;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, edge = f.half + seg.pavement;
      if (id === 'mykhe' || id === 'sontra' || id === 'bachdang') {
        if (s % 20 === 10) f.put('dn_wall', s, edge + 4.6, { y: f.roadY(s) - 0.15, rot: f.heading(s) });
        if (s % 24 === 5) f.put('dn_lamp', s, edge - 0.5, { y: f.roadY(s), rot: f.heading(s) + Math.PI * 1.5 });
      }
      if (id === 'mykhe') {
        // surf line along the sand
        if (s % 40 === 20) f.put('dn_foam', s, 50 + 5 * noise(s / 90, 3.1) + 2.5 * Math.sin(s / 31) - 0.6, { y: f.level + 0.06, rot: f.heading(s) });
        if (s % 40 === 0) f.put('dn_foam', s, 50 + 5 * noise(s / 90, 3.1) + 2.5 * Math.sin(s / 31) + 3.6, { y: f.level + 0.08, rot: f.heading(s) + Math.PI });
        // hotels along the inland side
        if (s % 34 === 11 && r() < 0.82) {
          const v = (r() * 3) | 0, d = -(edge + 20 + r() * 8);
          if (f.free(s, d, 14)) { f.put(`dn_tower${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.3 }); f.reserve(s - 15, s + 15, d - 10, d + 12); }
        }
        if (s % 6 === 2 && r() < 0.55) {
          const d = -(edge + 4.4);
          if (f.free(s, d, 3)) { f.put(`dn_house${(r() * 4) | 0}`, s, d - 1, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 6, d + 4); }
        }
        if (s % 11 === 6 && r() < 0.45) f.put(r() < 0.6 ? `dn_thung${(r() * 2) | 0}` : 'dn_thungup', s, 34 + r() * 9, { y: f.groundY(s, 38) - 0.05, rot: r() * TAU });
        if (s % 17 === 3 && r() < 0.6) { const d = 24 + r() * 10; if (f.free(s, d, 3)) f.put(`dn_para${(r() * 3) | 0}`, s, d, { y: f.groundY(s, d) + 0.02, rot: f.heading(s) - Math.PI / 2 }); }
        if (s % 130 === 77) f.put(`dn_boat${(r() * 2) | 0}`, s, 90 + r() * 90, { y: f.level - 0.2, rot: r() * TAU });
      }
      if (id === 'sontra' && s % 46 === 13) f.put(`dn_boat${(r() * 2) | 0}`, s, 62 + r() * 80, { y: f.level - 0.2, rot: r() * TAU });
      if (id === 'sontra' && s % 6 === 2 && r() < 0.7) { const d = -(edge + 4.4); if (f.free(s, d, 3)) { f.put(`dn_house${(r() * 4) | 0}`, s, d - 1, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 6, d + 4); } }
      if (id === 'sontra' && s % 14 === 3) for (let i = 0; i < 2; i++) { const d = 232 + r() * 150; f.put('dn_forest', s + i * 7, d, { y: f.groundY(s + i * 7, d) - 1.5, rot: r() * TAU, scale: 0.9 + r() }); }
      if ((id === 'bachdang' || id === 'phocho' || id === 'cuaso') && s % 6 === 3) {
        const d = -(edge + 4.6);
        if (r() < 0.86 && f.free(s, d, 3)) { f.put(`dn_house${(r() * 4) | 0}`, s, d - 1, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 6, d + 4); }
      }
      if (id === 'phocho' && s % 6 === 0) {
        const d = edge + 4.6;
        if (r() < 0.86 && f.free(s, d, 3)) { f.put(`dn_house${(r() * 4) | 0}`, s, d + 1, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 4, d + 6); }
      }
      if (id === 'phocho' && s % 46 === 9) { f.put('dn_bikes', s, edge - 1.0, { y: f.roadY(s) + 0.1, rot: f.heading(s) }); }
      if ((id === 'phocho' || id === 'bachdang') && s % 90 === 31) for (const d of [-(edge + 30), -(edge + 55)]) f.put(`dn_tower${(r() * 3) | 0}`, s + r() * 20, d - r() * 40, { face: 'road', y: f.roadY(s) - 0.3 });
    }
  };

  const along = (f, s) => f.heading(s) + Math.PI / 2;
  const boats = (f, list) => {
    const meshes = list.map((o) => mover(f, parts[o.part], o.s, o.d, f.level + (o.y || 0), o.rot));
    return ({ t: now }) => meshes.forEach((m, i) => {
      const o = list[i];
      const s = o.s + (o.drift || 0) * ((now + i * 37) % 110 - 55);
      m.position.set(f.roadX(s) + o.d, f.level + (o.y || 0) + 0.05 * Math.sin(now * 1.1 + i * 2), -(s - f.zero));
    });
  };
  const sand = (f, part, s, d, o = {}) => f.put(part, s, d, { y: f.groundY(s, d) - 0.02, ...o });

  const events = {
    thung(f) {
      for (let i = 0; i < 7; i++) sand(f, i % 3 === 2 ? 'dn_thungup' : `dn_thung${i % 2}`, f.at + i * 3.4 + f.rnd() * 2, 21 + (i % 3) * 3.4 + f.rnd() * 2, { rot: f.rnd() * 6 });
      for (let i = 0; i < 3; i++) f.build((b) => person(b, { pose: 'squat', top: SHIRTS[i + 2], hat: 'non', skin: SKIN[3] }), f.at + 3 + i * 6, 20, { y: f.groundY(f.at + 3 + i * 6, 20), rot: -1.6 });
    },
    parasols(f) { for (let i = 0; i < 9; i++) sand(f, `dn_para${i % 3}`, f.at + i * 5, i % 2 ? 26 : 34, { rot: f.heading(f.at) - Math.PI / 2 }); },
    netpull(f) {
      sand(f, 'dn_netpull', f.at + 16, 30, { rot: f.heading(f.at) + 1.45 });
      const up = boats(f, [{ part: 'dn_thung0', s: f.at + 17, d: 62, rot: 0, y: -0.2 }, { part: 'dn_boat0', s: f.at + 40, d: 82, rot: along(f, f.at) + 0.8, y: -0.2, drift: 0.2 }]);
      return { update: up };
    },
    volleyball(f) { sand(f, 'dn_volley', f.at, 27, { rot: f.heading(f.at) - Math.PI / 2 }); sand(f, 'dn_volley', f.at + 24, 30, { rot: f.heading(f.at) - Math.PI / 2 }); },
    lifeguard(f) {
      sand(f, 'dn_guard', f.at, 34, { rot: f.heading(f.at) - Math.PI / 2 });
      const up = boats(f, [{ part: 'dn_thung1', s: f.at - 10, d: 66, rot: 1, y: -0.2, drift: 0.1 }, { part: 'dn_boat1', s: f.at + 30, d: 100, rot: along(f, f.at), y: -0.2, drift: -0.3 }]);
      return { update: up };
    },
    kites(f) {
      const list = [];
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 14 + f.rnd() * 7, d = 20 + f.rnd() * 26, h = 15 + f.rnd() * 14, gy = f.groundY(s, 30);
        f.build((b) => person(b, { pose: 'stand', top: SHIRTS[i], hat: i % 2 ? 'cap' : 'non', helmet: '#2a4a7a', k: i % 3 ? 1 : 0.75 }), s, 30, { y: gy, rot: f.facing(s, 1) });
        f.cable([s, 30, gy + 1.2], [s + 7, d, f.roadY(s) + h], { sag: 2.6, radius: 0.012, color: '#dcdcdc' });
        list.push({ s: s + 7, d, y: f.roadY(s) + h });
      }
      const meshes = list.map((o) => mover(f, parts.dn_kite, o.s, o.d, o.y, f.heading(o.s)));
      return { update: ({ t: now }) => meshes.forEach((m, i) => { m.position.y = list[i].y + Math.sin(now * 0.8 + i) * 0.6; m.rotation.z = Math.sin(now * 0.6 + i * 2) * 0.18; }) };
    },
    seafood(f) { for (let i = 0; i < 3; i++) f.put(`dn_seafood${i % 2}`, f.at + i * 13, f.half + 11.6, { y: f.roadY(f.at + i * 13) - 0.1, face: 'road' }); f.reserve(f.at - 8, f.at + 34, 10, 20); },
    lady(f) {
      // across the water on the flank of Sơn Trà: the pagoda terrace and the white figure above it
      const s = f.at + 40, d = 248, y = 24;
      f.put('dn_lady', s, d, { face: 'road', y, scale: 1.25 });
      f.put('dn_temple', s - 34, d - 12, { face: 'road', y: 15, scale: 1.3 });
      f.put('dn_temple', s + 40, d - 6, { face: 'road', y: 16, scale: 1.0 });
      for (let i = 0; i < 12; i++) f.put('dn_forest', s - 60 + i * 11, d - 26 + (i % 3) * 5, { y: 8 + (i % 3) * 3, scale: 1 + (i % 2) * 0.4, rot: i });
      f.build((b) => { b.box(-30, -14, -70, 14, 0, 70, 'stone#b8b0a0'); }, s, d + 4, { y: y + 0.2 });
    },
    bluefleet(f) {
      const up = boats(f, Array.from({ length: 8 }, (_, i) => ({ part: `dn_boat${i % 2}`, s: f.at + i * 9 + f.rnd() * 5, d: 34 + (i % 3) * 13 + f.rnd() * 4, rot: along(f, f.at) + (f.rnd() - 0.5) * 0.5 + (i % 2) * Math.PI, y: -0.2 })));
      for (let i = 0; i < 5; i++) f.put('dn_thung0', f.at + i * 12, 22 + (i % 2) * 4, { y: f.level - 0.1 + Math.max(0, f.groundY(f.at + i * 12, 22 + (i % 2) * 4) - f.level), rot: i });
      return { update: up };
    },
    roadsign(f) { f.put('dn_roadsign', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) }); },
    flags(f) { for (let i = 0; i < 9; i++) for (const s of [-1, 1]) f.put('dn_flag', f.at + i * 9, s * (f.half + 2.2), { y: f.roadY(f.at + i * 9), rot: f.heading(f.at) }); },
    flowerbeds(f) { for (let i = 0; i < 6; i++) { f.put('dn_bed', f.at + i * 12, f.half + 3.6, { y: f.roadY(f.at + i * 12) - 0.02, rot: f.heading(f.at) }); f.put('dn_flower', f.at + i * 12 + 6, f.half + 4.4, { y: f.roadY(f.at + i * 12) - 0.1, rot: i, scale: 0.8 }); } },
    dragon(f) {
      const s0 = f.at, P = (ds, h) => local(f, s0 + ds, 0, f.roadY(s0 + ds) + h);
      const curve = new THREE.CatmullRomCurve3(DRAGON.map(([ds, h]) => P(ds, h)), false, 'centripetal');
      const L = curve.getLength(), N = 420, R = 12;
      const geo = f.own(new THREE.TubeGeometry(curve, N, 1.05, R, false));
      // taper the body towards the tail and give the tube scale-sized texture repeats
      const pos = geo.attributes.position, uv = geo.attributes.uv, c = V(), p = V();
      for (let i = 0; i <= N; i++) {
        curve.getPointAt(i / N, c);
        const k = i < N * 0.06 ? 1.1 : lerp(1.05, 0.45, smooth(0.55, 1, i / N));
        for (let j = 0; j <= R; j++) {
          const q = i * (R + 1) + j;
          p.fromBufferAttribute(pos, q).sub(c).multiplyScalar(k).add(c);
          pos.setXYZ(q, p.x, p.y, p.z);
          uv.setXY(q, (i / N) * L / 3.2, (j / R) * 2);
        }
      }
      geo.computeVertexNormals();
      const body = new THREE.Mesh(geo, dragonMat);
      body.castShadow = body.receiveShadow = true;
      f.group.add(body);
      // two slimmer steel tubes beside the spine, spreading as the arches rise
      for (const sd of [-1, 1]) {
        const pts = DRAGON.slice(1, -1).map(([ds, h]) => local(f, s0 + ds, sd * (0.72 + 0.75 * smooth(3, 11, h)), f.roadY(s0 + ds) + h - 0.2));
        const g2 = f.own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 300, 0.4, 7, false)), u2 = g2.attributes.uv;
        for (let i = 0; i < u2.count; i++) u2.setXY(i, u2.getX(i) * L / 3.2, u2.getY(i));
        const flank = new THREE.Mesh(g2, dragonMat);
        flank.castShadow = flank.receiveShadow = true;
        f.group.add(flank);
      }
      // flame-shaped fins along the back and sides, and the low median the body rises from
      f.build((b) => {
        const o = local(f, s0, 0, 0), up = V(), side = V(1, 0, 0), tan = V(), a = V();
        const fin = { l: 'metal', c: '#f09018', metal: 0.7, rough: 0.4, glow: 0.6 }, red = { l: 'metal', c: '#e05a10', metal: 0.5, rough: 0.45, glow: 0.7 };
        const P3 = (r, x, t) => a.clone().addScaledVector(up, r).addScaledVector(side, x).addScaledVector(tan, t).sub(o);
        const two = (p, q, t, m) => { b.blade(p, q, t, m); };
        let n = 0;
        for (let u = 0.035; u < 0.97; u += 2.6 / L, n++) {
          curve.getPointAt(u, a); curve.getTangentAt(u, tan);
          up.crossVectors(side, tan).normalize(); if (up.y < 0) up.negate();
          const h = a.y - f.roadY(s0 + (o.z - a.z));
          if (h < -0.5) continue;
          const r = lerp(1.0, 0.45, smooth(0.55, 1, u));
          // the crest: a three-sided flame so it reads from behind as well as from the side
          const q0 = P3(r * 0.85, -0.42, -0.8), q1 = P3(r * 0.85, 0.42, -0.8), q2 = P3(r * 0.9, 0, 0.8), tip = P3(r + 1.55, 0, 1.5);
          two(q0, q1, tip, fin); two(q1, q2, tip, red); two(q2, q0, tip, fin);
          if (n % 2 === 0 && h > 3.2) for (const sd of [-1, 1]) {
            const x = sd * (r + 0.55);
            two(P3(0.3, x, -0.7), P3(-0.35, x, 0.5), P3(1.0, x + sd * 1.25, 1.7), red);
          }
        }
      }, s0, 0, { y: 0 });
      f.build((b) => {
        for (let ds = 56; ds < 600; ds += 6) {
          const x0 = f.roadX(s0 + ds) - f.roadX(s0), x1 = f.roadX(s0 + ds + 6) - f.roadX(s0), y0 = f.roadY(s0 + ds) - f.roadY(s0), y1 = f.roadY(s0 + ds + 6) - f.roadY(s0);
          b.quad(V(x0 - 0.62, y0 + 0.22, -ds), V(x0 + 0.62, y0 + 0.22, -ds), V(x1 + 0.62, y1 + 0.22, -ds - 6), V(x1 - 0.62, y1 + 0.22, -ds - 6), 'concrete#b8b8b0');
          for (const s of [-1, 1]) b.quad(V(x0 + s * 0.62, y0, -ds + (s > 0 ? 0 : -6)), V(x0 + s * 0.62, y0, -ds + (s > 0 ? -6 : 0)), V(x0 + s * 0.62, y0 + 0.22, -ds + (s > 0 ? -6 : 0)), V(x0 + s * 0.62, y0 + 0.22, -ds + (s > 0 ? 0 : -6)), 'paint#e8b830');
        }
      }, s0, 0, { y: f.roadY(s0) });
      const headPos = DRAGON[0];
      f.build(dragonHead, s0 + headPos[0] - 1, 0, { y: f.roadY(s0 + headPos[0]) + headPos[1] - 0.2, rot: f.heading(s0 + headPos[0]) });
      const tail = DRAGON[DRAGON.length - 1];
      f.build(lotusTail, s0 + tail[0] + 1, 0, { y: f.roadY(s0 + tail[0]) + tail[1] - 0.6, rot: 0 });
      // fire and water from the jaws after dark
      const mouth = local(f, s0 + headPos[0] - 6, 0, f.roadY(s0 + headPos[0]) + headPos[1] - 0.4);
      const fx = sparks(f, 700, 1.5), r = rng(77), seeds = Array.from({ length: 700 }, () => [r(), r() - 0.5, r() - 0.5, 0.7 + r() * 0.6]);
      return {
        update: ({ t: now, night }) => {
          const n = night || 0;
          dragonMat.emissiveIntensity = n * 0.95;
          if (n > 0.3) dragonMat.emissive.setHSL((0.11 + Math.floor(now / 7) * 0.23) % 1, 0.9, 0.5); else dragonMat.emissive.set('#000000');
          const phase = (now % 24) / 24, fire = phase < 0.42, water = phase > 0.5 && phase < 0.92;
          fx.points.visible = n > 0.4 && (fire || water);
          if (!fx.points.visible) return;
          seeds.forEach(([o, a, b2, k], i) => {
            const u = (now * (fire ? 1.3 : 1.0) * k + o) % 1, j = i * 3;
            const reach = fire ? 22 : 30;
            fx.pos[j] = mouth.x + a * u * (fire ? 7 : 5);
            fx.pos[j + 1] = mouth.y + b2 * u * 4 + (fire ? u * u * 3 : u * 6 - u * u * 17);
            fx.pos[j + 2] = mouth.z + u * reach * k;
            if (fire) { const h = 1 - u; fx.color[j] = 1.1 * h; fx.color[j + 1] = (0.18 + 0.6 * h * h) * h; fx.color[j + 2] = 0.1 * h * h * h; }
            else { const h = (1 - u) * 0.55; fx.color[j] = 0.55 * h; fx.color[j + 1] = 0.75 * h; fx.color[j + 2] = h; }
          });
          fx.geo.attributes.position.needsUpdate = true;
          fx.geo.attributes.color.needsUpdate = true;
        },
      };
    },
    cham(f) { f.put('dn_cham', f.at + 14, -(f.half + 22), { face: 'road', y: f.roadY(f.at) - 0.2 }); for (const ds of [-4, 34]) f.put('dn_flower', f.at + ds, -(f.half + 8), { y: f.roadY(f.at) - 0.2, rot: ds }); f.reserve(f.at - 8, f.at + 36, -34, -8); },
    hanbridge(f) {
      f.put('dn_hanbridge', f.at, f.half + 26, { y: f.level, rot: f.heading(f.at) });
      const up = boats(f, [{ part: 'dn_cruise', s: f.at - 60, d: 84, rot: along(f, f.at), y: -0.2, drift: 0.5 }]);
      return { update: up };
    },
    cruises(f) {
      const up = boats(f, [[0, 52, 0.6], [46, 92, -0.5], [88, 66, 0.4]].map(([ds, d, v]) => ({ part: 'dn_cruise', s: f.at + ds, d, rot: along(f, f.at + ds) + (v < 0 ? Math.PI : 0), drift: v, y: -0.2 })));
      return { update: up };
    },
    fireworks(f) {
      const up = fireworks(f, [{ s: f.at + 90, d: 150, y: 80 }, { s: f.at + 160, d: 190, y: 100 }, { s: f.at + 220, d: 130, y: 68 }, { s: f.at + 130, d: 100, y: 62 }, { s: f.at + 280, d: 210, y: 92 }]);
      for (let i = 0; i < 14; i++) f.build((b) => person(b, { pose: i % 4 ? 'stand' : 'sit', top: SHIRTS[i % SHIRTS.length], hat: i % 3 ? 'none' : 'non', skin: SKIN[i % SKIN.length], long: i % 2 === 0, k: i % 5 ? 1 : 0.7 }), f.at + i * 5.5, f.half + 4.4, { y: f.roadY(f.at + i * 5.5), rot: Math.PI / 2 * 3 });
      return { update: up };
    },
    church(f) { f.put('dn_church', f.at + 8, -(f.half + 24), { face: 'road', y: f.roadY(f.at) - 0.2 }); f.reserve(f.at - 12, f.at + 28, -42, -8); },
    market(f) { f.put('dn_market', f.at + 16, -(f.half + 16), { face: 'road', y: f.roadY(f.at) - 0.15 }); f.put('dn_cart', f.at - 2, -(f.half + 3), { face: 'road', y: f.roadY(f.at) + 0.1 }); f.reserve(f.at - 6, f.at + 36, -28, -7); },
    miquang(f) { for (let i = 0; i < 4; i++) f.put('dn_eat', f.at + i * 6.6, f.half + 3.4, { face: 'road', y: f.roadY(f.at + i * 6.6) + 0.06 }); f.put('dn_cart', f.at + 29, f.half + 2.8, { face: 'road', y: f.roadY(f.at + 29) + 0.1 }); },
    banhtrang(f) { for (let i = 0; i < 3; i++) f.put('dn_eat', f.at + i * 7, -(f.half + 3.4), { face: 'road', y: f.roadY(f.at + i * 7) + 0.06 }); f.put('dn_house1', f.at + 9, f.half + 8, { face: 'road', y: f.roadY(f.at + 9) }); },
    bikerow(f) { for (let i = 0; i < 8; i++) f.put('dn_bikes', f.at + i * 7, (i % 2 ? 1 : -1) * (f.half + 1.5), { y: f.roadY(f.at + i * 7) + 0.1, rot: f.heading(f.at) }); },
    towers(f) { for (const [ds, d, v] of [[0, -52, 2], [40, 58, 0], [80, -46, 1], [120, 70, 2], [160, -60, 0]]) f.put(`dn_tower${v}`, f.at + ds, d, { face: 'road', y: f.roadY(f.at) - 0.3 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      const cone = (th, at, width) => Math.exp(-((b.angle(th, at * b.DEG) / width) ** 2));
      // Sơn Trà: the green mountain standing out to sea, ahead and to the right
      b.range({ r0: 900, r1: 1550, na: 900, nr: 30, height: (x, z, th, t) => { const m = cone(th, -52, 0.42); return m < 0.03 ? 0 : b.crest(t, x, z) * m * (130 + 150 * b.ridged(x / 330, z / 330)); } },
        { rock: '#4a5248', veg: '#2c4c2a', vegLine: 500, vegAmt: 1, haze: 0.3, bump: 0.9, mist: 0.5 }, -20);
      // Trường Sơn: blue ranges far inland to the west
      b.range({ r0: 2000, r1: 2800, na: 720, nr: 22, height: (x, z, th, t) => { const m = smooth(0.25, -0.35, Math.cos(th)); return m < 0.03 ? 0 : b.crest(t, x, z) * b.sunGap(th, 0.3) * m * (90 + 230 * b.ridged(x / 700 + 4, z / 700)); } },
        { rock: '#56647c', veg: '#3a4c58', vegLine: 300, vegAmt: 0.6, haze: 0.66, bump: 0.6 }, -30);
      // the Marble Mountains behind, five steep limestone hills
      b.range({ r0: 820, r1: 1100, na: 1080, nr: 24, height: (x, z, th, t) => [118, 126, 136, 146, 155].reduce((h, a, i) => Math.max(h, b.crest(t, x, z) * cone(th, a, 0.045 + (i % 2) * 0.02) * (55 + (i % 3) * 22 + 25 * b.ridged(x / 60, z / 60))), 0) },
        { rock: '#8a8478', rock2: '#6a665c', veg: '#35582a', vegLine: 90, vegAmt: 0.85, streak: 0.8, haze: 0.3, bump: 1 }, -18);
      b.skyline({ seed: 61, count: 210, height: [16, 120], width: [14, 30], colours: ['#c8ccd0', '#dcd8cc', '#a8b4c0', '#e4e0d4'], haze: 0.4, spread: 1.0, near: 1000, depth: 420, spires: 0.012 });
    },
  };
}

const DN_GROUND = { verge: ['paving', [0.86, 0.82, 0.76]], land: ['soil', [0.78, 0.8, 0.62]], shore: ['sand', [1.08, 0.98, 0.8]] };

const DANANG = {
  id: 'vn-danang',
  country: 'Việt Nam', name: 'Đà Nẵng', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Cát Mỹ Khê và thúng chai, Phật Bà Sơn Trà, Cầu Rồng vàng phun lửa trên sông Hàn',
  kind: ['coast', 'city'],
  season: 'summer',
  road: { lanes: 4, laneWidth: 4.1, shoulder: 0.5, surface: 'asphalt', bend: 0.3, height: DN_H, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#1a7c96', mix: 0.72, waves: 0.55 },
  times: { dawn: 3, day: 3, sunset: 4, night: 4 },
  weather: { clear: 8, overcast: 2, rain: 0.5, storm: 0.2, snow: 0, fog: 0.2 },
  air: { tint: '#bcd4e8', mix: 0.1, near: 260, far: 2600 },
  life: ['gulls'],
  traffic: {
    density: 0.55,
    mix: { scooter: 14, moto: 3, taxi: 1.6, sedan: 1.2, suv: 1.4, minivan: 0.8, bus: 0.6, boxtruck: 0.3 },
    local: [],
  },
  people: { density: 0.7, dress: ['áo thun hè', 'áo chống nắng', 'nón lá', 'mũ bảo hiểm', 'đồ bơi kín đáo ở bãi biển'], activities: ['tắm biển', 'kéo lưới', 'đá bóng chuyền', 'thả diều', 'ăn hải sản', 'đi dạo sông Hàn'] },
  signs: { style: 'vienna', lang: 'vi', name: 'ĐÀ NẴNG', alt: 'Bãi biển Mỹ Khê' },
  authentic: {
    thung: 'Thúng chai đan tre của ngư dân miền Trung trên cát Mỹ Khê',
    parasols: 'Dù và ghế tắm biển Mỹ Khê',
    netpull: 'Ngư dân kéo lưới rùng ven bờ lúc sáng sớm',
    volleyball: 'Bóng chuyền bãi biển của người dân thành phố',
    lifeguard: 'Chòi cứu hộ trên bãi biển Đà Nẵng',
    kites: 'Thả diều trên bãi biển mùa hè',
    seafood: 'Quán hải sản ven đường Võ Nguyên Giáp',
    lady: 'Tượng Phật Bà Quan Âm chùa Linh Ứng trên bán đảo Sơn Trà',
    bluefleet: 'Thuyền đánh cá sơn xanh neo dưới chân Sơn Trà',
    roadsign: 'Biển chỉ đường xanh kiểu Việt Nam',
    flags: 'Cờ đỏ sao vàng dọc đại lộ',
    flowerbeds: 'Bồn hoa bên bờ sông Hàn',
    dragon: 'Cầu Rồng: thân rồng vàng kiểu rồng thời Lý, đuôi hoa sen; phun lửa và nước tối cuối tuần',
    cham: 'Bảo tàng Điêu khắc Chăm ngay đầu Cầu Rồng',
    hanbridge: 'Cầu quay Sông Hàn',
    cruises: 'Tàu du lịch đêm trên sông Hàn',
    fireworks: 'Lễ hội pháo hoa quốc tế Đà Nẵng (DIFF) mùa hè',
    church: 'Nhà thờ Chính tòa Đà Nẵng màu hồng, chóp có con gà',
    market: 'Chợ Hàn',
    miquang: 'Quán mì Quảng vỉa hè',
    banhtrang: 'Bánh tráng cuốn thịt heo, đặc sản Đà Nẵng',
    bikerow: 'Xe máy dựng hàng trên vỉa hè',
    towers: 'Cao ốc hai bờ sông Hàn',
    birds: 'Én biển lượn trên bãi',
  },
  route: {
    length: 5800, limit: 45,
    zones: [{ from: 0, limit: 45 }, { from: 2650, limit: 40 }, { from: 4500, limit: 35 }],
    blend: 70,
    segments: [
      { at: 0, id: 'mykhe', name: 'Bãi biển Mỹ Khê', terrain: sides(dnCity, dnBeach), ground: { ...DN_GROUND, pave: ['paving', [0.9, 0.82, 0.72]] }, pavement: 4, verge: 0.8,
        plants: [
          { kind: 'dn_coco', per100: 12, d: [13.5, 20], side: 'right', scale: [0.8, 1.15] },
          { kind: 'dn_coco2', per100: 6, d: [14, 24], side: 'right', scale: [0.8, 1.1] },
          { kind: 'dn_coco2', per100: 8, d: [11, 14], side: 'left', scale: [0.7, 1.0] },
          { kind: 'dn_casu', per100: 5, d: [17, 24], side: 'right', scale: [0.7, 1.0] },
          { kind: 'dn_bush', per100: 22, d: [13, 16], side: 'right', scale: [0.6, 1.0] },
          { kind: 'dn_dune', per100: 40, d: [15, 22], side: 'right', scale: [0.6, 1.1] },
        ] },
      { at: 1600, id: 'sontra', name: 'Chân núi Sơn Trà', terrain: sides(dnCity, dnSonTra), ground: { ...DN_GROUND, rock: { above: 30, tint: [0.45, 0.58, 0.36] } }, pavement: 4, verge: 0.8,
        plants: [
          { kind: 'dn_coco', per100: 9, d: [13.5, 19], side: 'right', scale: [0.8, 1.1] },
          { kind: 'dn_casu', per100: 12, d: [14, 40], side: 'right', scale: [0.6, 1.0] },
          { kind: 'dn_tree', per100: 8, d: [11, 14], side: 'left', scale: [0.7, 1.0] },
          { kind: 'dn_bush', per100: 20, d: [13, 20], side: 'right', scale: [0.6, 1.2] },
        ] },
      { at: 2420, id: 'daucau', name: 'Đại lộ đầu cầu', terrain: sides(dnCity, dnCity), ground: DN_GROUND, pavement: 4, verge: 0.8,
        plants: [
          { kind: 'dn_coco', per100: 10, d: [12, 16], scale: [0.9, 1.1] },
          { kind: 'dn_tree', per100: 10, d: [16, 40], scale: [0.8, 1.2] },
          { kind: 'dn_flower', per100: 6, d: [12, 15], scale: [0.7, 1.0] },
          { kind: 'dn_bush', per100: 30, d: [11, 16], scale: [0.6, 1.0] },
        ] },
      { at: DN_BRIDGE[0] - 20, id: 'caurong', name: 'Cầu Rồng', terrain: sides(dnRiver, dnRiver), ground: DN_GROUND, pavement: 2.2, verge: 0,
        bridge: { rail: 'iron', color: '#d8d4c8', pier: 48 }, plants: [] },
      { at: DN_BRIDGE[1] + 20, id: 'bachdang', name: 'Đường Bạch Đằng', terrain: sides(dnCity, dnQuay), ground: { ...DN_GROUND, pave: ['paving', [0.92, 0.84, 0.74]] }, pavement: 4.5, verge: 0.6,
        plants: [
          { kind: 'dn_tree', per100: 8, d: [11, 14], side: 'left', scale: [0.7, 1.0] },
          { kind: 'dn_coco', per100: 8, d: [16, 22], side: 'right', scale: [0.7, 1.0] },
          { kind: 'dn_flower', per100: 5, d: [15, 20], side: 'right', scale: [0.7, 1.0] },
          { kind: 'dn_bush', per100: 26, d: [14, 21], side: 'right', scale: [0.6, 1.0] },
        ] },
      { at: 4500, id: 'phocho', name: 'Phố chợ trung tâm', terrain: sides(dnCity, dnCity), ground: DN_GROUND, pavement: 4, verge: 0.4,
        plants: [
          { kind: 'dn_tree', per100: 7, d: [10.4, 11.6], scale: [0.6, 0.9] },
          { kind: 'dn_tree', per100: 8, d: [24, 60], scale: [0.8, 1.2] },
        ] },
    ],
    events: [
      { at: 90, span: 30, kind: 'thung', name: 'Thúng chai trên cát', clear: [16, 36] },
      { at: 290, span: 45, kind: 'parasols', name: 'Bãi tắm Mỹ Khê', clear: [20, 40] },
      { at: 500, span: 34, kind: 'netpull', name: 'Kéo lưới', clear: [20, 46] },
      { at: 700, span: 26, kind: 'volleyball', name: 'Bóng chuyền bãi biển', clear: [20, 38] },
      { at: 890, kind: 'lifeguard', name: 'Chòi cứu hộ', clear: [26, 42] },
      { at: 1060, span: 80, kind: 'kites', name: 'Thả diều', clear: [24, 36] },
      { at: 1280, span: 30, kind: 'thung', name: 'Ghe thúng nằm nghỉ', clear: [16, 36] },
      { at: 1420, span: 30, kind: 'seafood', name: 'Quán hải sản', clear: [10, 21] },
      { at: 1600, kind: 'birds', name: 'Én biển', params: { d: 40, count: 16, height: 8, color: '#e8ecf0', size: 0.55 } },
      { at: 1800, span: 90, kind: 'bluefleet', name: 'Thuyền cá dưới chân Sơn Trà' },
      { at: 2060, span: 40, kind: 'lady', name: 'Phật Bà Sơn Trà', lead: 1100, trail: 260 },
      { at: 2330, span: 80, kind: 'flags', name: 'Đại lộ cờ hoa' },
      { at: 2560, kind: 'roadsign', name: 'Đường lên Cầu Rồng' },
      { at: DN_BRIDGE[0], span: 640, kind: 'dragon', name: 'Cầu Rồng', lead: 1300, trail: 160 },
      { at: 3480, span: 34, kind: 'cham', name: 'Bảo tàng Chăm', clear: [-36, -7] },
      { at: 3660, span: 90, kind: 'cruises', name: 'Tàu trên sông Hàn' },
      { at: 3900, span: 20, kind: 'hanbridge', name: 'Cầu quay Sông Hàn', lead: 1000, trail: 260 },
      { at: 4070, span: 70, kind: 'fireworks', name: 'Pháo hoa bên sông Hàn', lead: 900, trail: 280 },
      { at: 4330, span: 70, kind: 'flowerbeds', name: 'Bờ sông hoa giấy' },
      { at: 4570, span: 30, kind: 'church', name: 'Nhà thờ Con Gà', clear: [-44, -8] },
      { at: 4790, span: 36, kind: 'market', name: 'Chợ Hàn', clear: [-30, -7] },
      { at: 5000, span: 30, kind: 'miquang', name: 'Mì Quảng', clear: [7, 14] },
      { at: 5190, span: 50, kind: 'bikerow', name: 'Phố xe máy' },
      { at: 5400, span: 20, kind: 'banhtrang', name: 'Bánh tráng cuốn thịt heo', clear: [[-14, -7], [7, 18]] },
      { at: 5560, span: 160, kind: 'towers', name: 'Phố cao tầng' },
    ],
  },
  init: dnInit,
};
