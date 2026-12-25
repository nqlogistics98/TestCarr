// The things that make one house unlike the next: roof rooms, tanks, chimneys, aerials, pipes, side
// windows, patched render, and the plain houses of the second row. Each is built once with the kit's
// Builder and then copied, moved and tinted into one mesh per chunk (src/facades-street.js).
// Plaster in pure white takes the wall colour of the copy; '#fefefe' takes its roof colour.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = '#fefefe'; // roof colour of the copy

// a flat quad facing +z
const front = (b, x0, y0, x1, y1, z, mat) => b.quad(V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z), mat);
// a quad on the wall at x, facing +x (s = 1) or -x (s = -1)
const flank = (b, x, z0, z1, y0, y1, s, mat) => (s > 0
  ? b.quad(V(x, y0, z1), V(x, y0, z0), V(x, y1, z0), V(x, y1, z1), mat)
  : b.quad(V(x, y0, z0), V(x, y0, z1), V(x, y1, z1), V(x, y1, z0), mat));
// four walls without top or bottom
function walls(b, w, d, y0, y1, mat) {
  const x = w / 2, z = d / 2;
  front(b, -x, y0, x, y1, z, mat);
  b.quad(V(x, y0, -z), V(-x, y0, -z), V(-x, y1, -z), V(x, y1, -z), mat);
  flank(b, x, -z, z, y0, y1, 1, mat);
  flank(b, -x, -z, z, y0, y1, -1, mat);
}
// windows in rows on the front and both flanks of a back house
function windows(b, w, d, floors, { y = 0.9, fh = 3, cols = 2, sides = 1, fill = 'window', frame = 'paint#d8d4c8', ww = 0.9, wh = 1.3 } = {}) {
  for (let j = 0; j < floors; j++) {
    const at = y + j * fh;
    for (let i = 0; i < cols; i++) {
      const c = -w / 2 + (w / cols) * (i + 0.5) + ((i + j) % 2 ? 0.12 : -0.08);
      front(b, c - ww / 2, at, c + ww / 2, at + wh, d / 2 + 0.02, fill);
      b.box(c - ww / 2 - 0.08, at + wh, d / 2, c + ww / 2 + 0.08, at + wh + 0.09, d / 2 + 0.14, frame);
    }
    for (let i = 0; i < sides; i++) {
      const c = -d / 2 + (d / sides) * (i + 0.5) + (j % 2 ? 0.5 : -0.4);
      for (const s of [-1, 1]) flank(b, s * (w / 2 + 0.02), c - ww * 0.4, c + ww * 0.4, at + 0.1, at + wh, s, fill);
    }
  }
}
// pitched roof with its ridge along x
const gable = (b, w, d, y, rise, mat, wall, over = 0.35) => b.gable(0, y, 0, w, d, rise, mat, { over, wall, ridge: true });
function parapet(b, w, d, y, h, mat, cope) {
  const x = w / 2, z = d / 2, t = 0.14;
  for (const [a, c, e, f] of [[-x, z - t, x, z], [-x, -z, x, -z + t], [-x, -z + t, -x + t, z - t], [x - t, -z + t, x, z - t]]) {
    b.box(a, y, c, e, y + h, f, mat, { top: false });
    b.box(a - 0.03, y + h, c - 0.03, e + 0.03, y + h + 0.07, f + 0.03, cope);
  }
}
const deck = (b, w, d, y, mat) => b.quad(V(-w / 2, y, d / 2), V(w / 2, y, d / 2), V(w / 2, y, -d / 2), V(-w / 2, y, -d / 2), mat);

function chimney(b, mat, pots) {
  b.box(-0.36, -1.2, -0.24, 0.36, 0.85, 0.24, mat);
  b.box(-0.42, 0.85, -0.3, 0.42, 0.98, 0.3, 'concrete#b8b0a2', { bottom: true });
  for (let i = 0; i < pots; i++) b.cyl(-0.22 + (i * 0.44) / Math.max(1, pots - 1), 0.98, 0, 0.1, 0.075, 0.34, 'paint#a85a3c', { seg: 6, cap: false });
}

const PIECES = {
  /* ---------- on the roof ---------- */
  tankSteel(b) {
    const steel = { l: 'paint', c: '#ccd2d8', metal: 0.85, rough: 0.28 };
    for (const [x, z] of [[-0.5, -0.32], [0.5, -0.32], [-0.5, 0.32], [0.5, 0.32]]) b.beam(V(x, 0, z), V(x, 0.62, z), 0.055, 'metal#6a7078');
    for (const z of [-0.32, 0.32]) b.beam(V(-0.56, 0.62, z), V(0.56, 0.62, z), 0.055, 'metal#6a7078');
    b.mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.35, 10, 1).rotateZ(Math.PI / 2), steel, new THREE.Matrix4().makeTranslation(0, 1.12, 0));
    b.beam(V(0.6, 1.1, 0.2), V(0.6, 0, 0.2), 0.04, 'paint#d8d4c8');
  },
  tankBlack(b) {
    b.box(-0.6, 0, -0.6, 0.6, 0.45, 0.6, 'brick#c0a898');
    b.lathe(0, 0.45, 0, [[0.52, 0], [0.54, 0.35], [0.52, 0.4], [0.54, 0.7], [0.52, 0.75], [0.53, 1.05], [0.36, 1.22], [0.16, 1.28], [0.001, 1.3]], 'paint#232428', { seg: 10 });
    b.beam(V(0.5, 0.6, 0.2), V(0.72, 0, 0.3), 0.04, 'paint#8a8c90');
  },
  tankWhite(b) {
    for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) b.beam(V(x, 0, z), V(x, 0.5, z), 0.06, 'metal#70747a');
    b.cyl(0, 0.5, 0, 0.55, 0.55, 1.05, 'paint#d6d3ca', { seg: 10 });
  },
  solar(b) {
    for (const x of [-0.7, 0.7]) b.beam(V(x, 0, -0.5), V(x, 0.95, -0.5), 0.05, 'metal#8a9098').beam(V(x, 0, 0.55), V(x, 0.3, 0.55), 0.05, 'metal#8a9098');
    b.quad(V(-0.8, 0.32, 0.6), V(0.8, 0.32, 0.6), V(0.8, 0.95, -0.45), V(-0.8, 0.95, -0.45), { l: 'paint', c: '#14203c', rough: 0.12, metal: 0.6 }, { double: true });
    for (let x = -0.66; x < 0.7; x += 0.22) b.beam(V(x, 0.34, 0.6), V(x, 0.97, -0.45), 0.02, 'metal#aab2bc');
    b.mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.7, 8, 1).rotateZ(Math.PI / 2), { l: 'paint', c: '#d8dde2', metal: 0.8, rough: 0.3 }, new THREE.Matrix4().makeTranslation(0, 1.14, -0.55));
  },
  roofRoom(b) { // unit size: copies are scaled to the house
    walls(b, 1, 1, 0, 0.92, 'plaster#ffffff');
    front(b, -0.36, 0, -0.08, 0.8, 0.503, 'door#8a6a4a');
    front(b, 0.08, 0.36, 0.38, 0.74, 0.503, 'window');
    flank(b, 0.502, -0.2, 0.14, 0.4, 0.74, 1, 'window');
    flank(b, -0.502, -0.2, 0.14, 0.4, 0.74, -1, 'window');
    for (const s of [-1, 1]) b.tri(V(s * 0.5, 0.92, s * 0.5), V(s * 0.5, 0.92, -s * 0.5), V(s * 0.5, s > 0 ? 0.92 : 1.02, -s * 0.5), 'plaster#ffffff');
    b.quad(V(-0.57, 0.9, 0.62), V(0.57, 0.9, 0.62), V(0.57, 1.04, -0.56), V(-0.57, 1.04, -0.56), `metal${R}`, { double: true });
    for (let x = -0.5; x < 0.55; x += 0.125) b.beam(V(x, 0.905, 0.62), V(x, 1.045, -0.56), 0.012, `metal${R}`);
  },
  lowParapet(b) { // unit length, along x
    b.box(-0.5, -0.1, -0.08, 0.5, 0.82, 0.08, 'plaster#ffffff', { top: false });
    b.box(-0.51, 0.82, -0.11, 0.51, 0.92, 0.11, 'concrete#cfc8ba');
  },
  rail(b) { // unit length, along x
    for (let i = 0; i <= 10; i++) { const x = -0.5 + i / 10; b.box(x - 0.004, -0.1, -0.02, x + 0.004, 0.92, 0.02, 'metal#3c4044', { top: false }); }
    b.box(-0.5, 0.92, -0.035, 0.5, 0.98, 0.035, 'metal#3c4044');
    b.box(-0.5, 0.45, -0.015, 0.5, 0.48, 0.015, 'metal#3c4044');
  },
  pots(b) {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.46, h = 0.26 + 0.1 * ((i * 7) % 3);
      b.cyl(x, 0, (i % 2) * 0.1, 0.11, 0.16, h, i % 2 ? 'paint#8a4a32' : 'paint#4a6a72', { seg: 7 });
      for (let k = 0; k < 11; k++) {
        const a = k * 2.4 + i, at = V(x, h, (i % 2) * 0.1), tip = at.clone().add(V(Math.cos(a) * (0.12 + (k % 3) * 0.07), 0.12 + (k % 5) * 0.13, Math.sin(a) * 0.16));
        b.blade(at, tip.clone().add(V(0.09, -0.05, 0.02)), tip, k % 4 ? 'leaf#4f7a28' : 'leaf#739a36');
      }
    }
  },
  washing(b) {
    for (const x of [-1.2, 1.2]) b.beam(V(x, 0, 0), V(x, 1.75, 0), 0.04, 'metal#8a9096');
    b.beam(V(-1.2, 1.7, 0), V(1.2, 1.7, 0), 0.015, 'metal#3a3e42');
    const dye = ['#b83c34', '#d8d2c4', '#3c5c8c', '#d8a030', '#4c7c5c'];
    for (let i = 0; i < 5; i++) {
      const x = -0.88 + i * 0.44, low = 1.68 - 0.55 - 0.16 * ((i * 3) % 3);
      b.quad(V(x - 0.19, low, 0), V(x + 0.19, low + 0.02, 0), V(x + 0.18, 1.69, 0), V(x - 0.18, 1.69, 0), `fabric${dye[i]}`, { double: true });
    }
  },
  aerial(b) {
    b.beam(V(0, 0, 0), V(0, 2.1, 0), 0.035, 'metal#8c9096');
    b.beam(V(0, 2.05, -0.45), V(0, 2.05, 0.45), 0.02, 'metal#9ca0a6');
    for (let i = 0; i < 5; i++) b.beam(V(-0.36 + i * 0.03, 2.05, -0.4 + i * 0.2), V(0.36 - i * 0.03, 2.05, -0.4 + i * 0.2), 0.016, 'metal#9ca0a6');
  },
  dish(b) {
    b.beam(V(0, 0, 0), V(0, 0.55, 0), 0.05, 'metal#80848a');
    b.mesh(new THREE.SphereGeometry(0.55, 10, 3, 0, Math.PI * 2, 0, 0.7).rotateX(-Math.PI / 2 - 0.6), 'paint#c9c8c2', new THREE.Matrix4().makeTranslation(0, 0.72, 0.42));
    b.mesh(new THREE.SphereGeometry(0.545, 10, 3, 0, Math.PI * 2, 0, 0.7).rotateX(-Math.PI / 2 - 0.6).scale(-1, 1, 1), 'paint#b4b4ae', new THREE.Matrix4().makeTranslation(0, 0.72, 0.42));
    b.beam(V(0, 0.3, 0.05), V(0, 0.8, 0.45), 0.018, 'metal#60646a');
  },
  chimneyBrick(b) { chimney(b, 'brick#c8b0a4', 3); },
  chimneyStone(b) { chimney(b, 'stone#c8beac', 2); },
  stack(b) { // the long party wall stack of a London terrace, a pot for every fireplace
    b.box(-0.8, -1.4, -0.24, 0.8, 1.45, 0.24, 'brick#c8aa9c');
    b.box(-0.87, 1.45, -0.3, 0.87, 1.6, 0.3, 'concrete#b8b0a2', { bottom: true });
    for (let i = 0; i < 5; i++) b.cyl(-0.62 + i * 0.31, 1.6, 0, 0.1, 0.075, 0.34 + ((i * 3) % 2) * 0.14, 'paint#a85a3c', { seg: 6, cap: false });
  },
  mansard(b) { // unit size: a slate attic with two dormers, added under a new roof
    const slate = `darktile${R}`;
    for (const s of [1, -1]) {
      b.quad(V(-0.5 * s, 0, 0.5 * s), V(0.5 * s, 0, 0.5 * s), V(0.5 * s, 1, 0.3 * s), V(-0.5 * s, 1, 0.3 * s), slate);
      b.tri(V(s * 0.5, 0, s * 0.5), V(s * 0.5, 0, -s * 0.5), V(s * 0.5, 1, -s * 0.3), 'plaster#ffffff');
      b.tri(V(s * 0.5, 0, s * 0.5), V(s * 0.5, 1, -s * 0.3), V(s * 0.5, 1, s * 0.3), 'plaster#ffffff');
    }
    b.quad(V(-0.5, 1, 0.3), V(0.5, 1, 0.3), V(0.5, 1, -0.3), V(-0.5, 1, -0.3), 'metal#6a6e72');
    for (const x of [-0.22, 0.22]) {
      b.box(x - 0.11, 0.14, 0.2, x + 0.11, 0.78, 0.47, 'paint#e8e4d8', { top: false });
      front(b, x - 0.085, 0.22, x + 0.085, 0.72, 0.475, 'window');
      b.box(x - 0.13, 0.78, 0.18, x + 0.13, 0.86, 0.5, 'metal#70747a');
    }
  },
  chimneyRender(b) {
    b.box(-0.3, -1.1, -0.26, 0.3, 0.7, 0.26, 'plaster#ffffff');
    b.box(-0.38, 0.86, -0.34, 0.38, 0.93, 0.34, 'tile#c8785c', { bottom: true });
    for (const x of [-0.26, 0.2]) b.box(x, 0.7, -0.22, x + 0.06, 0.86, 0.22, 'plaster#ffffff');
    b.pyramid(0, 0.93, 0, 0.76, 0.68, 0.22, 'tile#c8785c');
  },

  /* ---------- on walls (back at z = 0, facing +z) ---------- */
  pipe(b) { // unit height
    b.box(-0.045, 0, 0.005, 0.045, 1, 0.09, 'paint#ffffff', { top: true });
  },
  pipeHead(b) {
    b.box(-0.11, -0.16, 0, 0.11, 0.06, 0.16, 'metal#70747a', { bottom: true });
    b.box(-0.075, -0.27, 0.01, 0.075, -0.16, 0.12, 'metal#70747a', { bottom: true });
  },
  gutter(b) { b.box(-0.5, -0.09, 0, 0.5, 0, 0.13, 'metal#787c80', { bottom: true }); },
  cooler(b) {
    b.box(-0.4, -0.27, 0.02, 0.4, 0.27, 0.3, { l: 'paint', c: '#d6d5cc', rough: 0.45 }, { bottom: true });
    const ring = (i, r) => V(-0.11 + Math.cos((i / 10) * Math.PI * 2) * r, Math.sin((i / 10) * Math.PI * 2) * r, 0.303);
    for (let i = 0; i < 10; i++) b.tri(V(-0.11, 0, 0.303), ring(i, 0.21), ring(i + 1, 0.21), 'paint#2a2e32');
    for (const x of [-0.33, 0.29]) b.box(x, -0.32, 0, x + 0.04, -0.27, 0.32, 'metal#6a6e72', { bottom: true });
    b.beam(V(0.43, -0.1, 0.05), V(0.45, -0.95, 0.04), 0.035, 'paint#cfcabc');
  },
  sideWindow(b) {
    front(b, -0.34, -0.45, 0.34, 0.45, 0.012, 'window');
    for (const [x0, y0, x1, y1] of [[-0.42, 0.45, 0.42, 0.55], [-0.42, -0.55, 0.42, -0.45], [-0.42, -0.45, -0.34, 0.45], [0.34, -0.45, 0.42, 0.45]]) b.box(x0, y0, 0, x1, y1, 0.08, 'paint#cfc8b8', { bottom: true });
    b.box(-0.015, -0.45, 0, 0.015, 0.45, 0.04, 'paint#cfc8b8');
  },
  sideShutter(b) {
    front(b, -0.42, -0.58, 0.42, 0.58, 0.03, 'shutters#6a7c68');
    b.box(-0.52, -0.68, 0, 0.52, -0.58, 0.12, 'concrete#bab2a2', { bottom: true });
    b.box(-0.5, 0.58, 0, 0.5, 0.68, 0.07, 'concrete#bab2a2', { bottom: true });
  },
  sideGrille(b) { // a small barred opening, as cut through a party wall years later
    front(b, -0.3, -0.28, 0.3, 0.28, 0.012, 'window');
    for (let x = -0.24; x < 0.3; x += 0.12) b.beam(V(x, -0.3, 0.07), V(x, 0.3, 0.07), 0.016, 'metal#4a4440');
    for (const y of [-0.3, 0.3]) b.beam(V(-0.32, y, 0.06), V(0.32, y, 0.06), 0.03, 'metal#4a4440');
    b.box(-0.4, -0.38, 0, 0.4, -0.3, 0.1, 'concrete#a8a092', { bottom: true });
  },
  // whole party walls, edge to edge: a different render, or the brickwork never rendered at all
  renderWall(b) { front(b, -0.5, 0, 0.5, 1, 0.006, 'plaster#ffffff'); },
  brickWall(b) { front(b, -0.5, 0, 0.5, 1, 0.006, 'brick#ffffff'); },
  slabEdge(b) { b.box(-0.5, -0.09, 0, 0.5, 0.09, 0.035, 'concrete#b4ac9e', { bottom: true }); },
  apron(b) { b.quad(V(-0.5, 0.035, 0.5), V(0.5, 0.035, 0.5), V(0.5, 0.035, -0.5), V(-0.5, 0.035, -0.5), 'concrete#a49e92'); },

  /* ---------- the second row (origin at the foot, front +z) ---------- */
  backViet(b) {
    walls(b, 4.6, 6, -4, 9.6, 'plaster#ffffff');
    windows(b, 4.6, 6, 3, { y: 1, fh: 3.05, cols: 2 });
    deck(b, 4.6, 6, 9.6, 'concrete#8a847a');
    parapet(b, 4.6, 6, 9.6, 0.8, 'plaster#ffffff', 'concrete#c8c0b0');
    b.box(-4.6 / 2 + 0.3, 6.95, 3, 4.6 / 2 - 0.3, 7.1, 3.65, 'concrete#c8c0b0', { bottom: true });
    b.railing(V(-1.95, 7.1, 3.6), V(1.95, 7.1, 3.6), 0.9, 'metal#3c4044', { gap: 0.55 });
  },
  backTin(b) {
    walls(b, 5.2, 6, -4, 6.4, 'plaster#ffffff');
    windows(b, 5.2, 6, 2, { y: 0.9, fh: 3, cols: 2 });
    gable(b, 5.2, 6, 6.4, 1.5, `metal${R}`, 'plaster#ffffff', 0.3);
  },
  backTile(b) {
    walls(b, 6.4, 6, -4, 5.6, 'plaster#ffffff');
    windows(b, 6.4, 6, 2, { y: 0.7, fh: 2.7, cols: 3, fill: 'shutters#5e7462', ww: 0.8, wh: 1.2 });
    gable(b, 6.4, 6, 5.6, 2.1, `tile${R}`, 'plaster#ffffff', 0.45);
  },
  backOld(b) { // yin-yang tile roofs, seen over a street of old timber houses
    walls(b, 6.6, 6, -4, 5.2, 'plaster#ffffff');
    windows(b, 6.6, 6, 1, { y: 3.3, cols: 3, fill: 'shutters#5e7d62', ww: 0.9, wh: 1.2 });
    gable(b, 6.6, 6, 5.2, 2, `darktile${R}`, 'plaster#ffffff', 0.55);
  },
  backGrey(b) {
    walls(b, 7, 6.4, -4, 6.2, 'brick#ffffff');
    windows(b, 7, 6.4, 2, { y: 0.9, fh: 2.9, cols: 3, fill: 'window', ww: 0.85, wh: 1.25 });
    gable(b, 7, 6.4, 6.2, 2.1, `darktile${R}`, 'brick#ffffff', 0.35);
  },
  backHanok(b) {
    walls(b, 6.6, 5, -4, 3, 'plaster#ffffff');
    for (const x of [-3.3, -1.1, 1.1, 3.3]) b.beam(V(x, 0, 2.52), V(x, 3, 2.52), 0.18, 'wood#5a3a22');
    for (const x of [-2.2, 0, 2.2]) front(b, x - 0.55, 0.5, x + 0.55, 2.3, 2.52, 'lattice#8a6444');
    b.hip(0, 3, 0, 6.6, 5, 1.7, `darktile${R}`, { over: 0.75, lift: 0.4, sag: 0.18, seg: 3 });
  },
  backBrick(b) {
    walls(b, 6, 6, -4, 8, 'brick#ffffff');
    windows(b, 6, 6, 3, { y: 0.9, fh: 2.6, cols: 2, fill: 'window', frame: 'paint#e8e4d8', ww: 0.95, wh: 1.4 });
    gable(b, 6, 6, 8, 1.9, `darktile${R}`, 'brick#ffffff', 0.25);
    for (const x of [-2.6, 2.6]) b.at(x, 9.7, -0.4, 0, () => chimney(b, 'brick#c8a89a', 2));
  },
  backMed(b) {
    walls(b, 6.2, 6, -4, 6.8, 'plaster#ffffff');
    windows(b, 6.2, 6, 2, { y: 1.1, fh: 3, cols: 2, fill: 'shutters#4c6c58', ww: 0.95, wh: 1.35 });
    b.hip(0, 6.8, 0, 6.2, 6, 1.7, `tile${R}`, { over: 0.4 });
    b.box(1.5, 7.4, -0.9, 2.1, 8.9, -0.4, 'plaster#ffffff');
  },
  backDutch(b) {
    walls(b, 5, 6, -4, 8.2, 'brick#ffffff');
    windows(b, 5, 6, 3, { y: 0.8, fh: 2.65, cols: 2, sides: 1, fill: 'window', frame: 'paint#f0ece0', ww: 1, wh: 1.6 });
    b.at(0, 0, 0, Math.PI / 2, () => b.gable(0, 8.2, 0, 6, 5, 2.8, `tile${R}`, { over: 0.25, wall: 'brick#ffffff' }));
  },
  backFlat(b) { // flat roofed masonry of hot, dry towns
    walls(b, 6.2, 6, -4, 6.4, 'plaster#ffffff');
    windows(b, 6.2, 6, 2, { y: 1.3, fh: 2.9, cols: 2, fill: 'shutters#8a6a48', frame: 'plaster#ffffff', ww: 0.7, wh: 0.95 });
    deck(b, 6.2, 6, 6.4, 'concrete#a89a84');
    parapet(b, 6.2, 6, 6.4, 0.75, 'plaster#ffffff', 'concrete#cabca4');
  },
  backIndia(b) {
    walls(b, 5.4, 6, -4, 8.4, 'plaster#ffffff');
    windows(b, 5.4, 6, 3, { y: 0.8, fh: 2.7, cols: 3, fill: 'archwindow', frame: 'paint#f0e8d8', ww: 0.8, wh: 1.45 });
    deck(b, 5.4, 6, 8.4, 'concrete#b0a494');
    parapet(b, 5.4, 6, 8.4, 0.9, 'plaster#ffffff', 'paint#f0e8d8');
  },
};

/* ---------- the town beyond: a few dozen triangles a house (same widths as WIDTH in facades-street.js) ---------- */
// openings as flat panes on the front and one window on each end
function panes(b, w, d, floors, fh, fill) {
  for (let j = 0; j < floors; j++) {
    const y = 0.9 + j * fh;
    for (const x of j % 2 ? [-0.24, 0.2] : [-0.2, 0.27]) front(b, x * w - 0.45, y, x * w + 0.45, y + 1.25, d / 2 + 0.02, fill);
    for (const s of [-1, 1]) flank(b, s * (w / 2 + 0.02), (j % 2) - 1.1, (j % 2) - 0.4, y + 0.1, y + 1.15, s, fill);
  }
}
const TOWN = {
  viet: { w: 5, floors: 3, fh: 3.1, wall: 'plaster', fill: 'window' },
  tin: { w: 5.4, floors: 2, fh: 3, wall: 'plaster', fill: 'window', roof: 'metal', rise: 1.3 },
  tile: { w: 6.4, floors: 2, fh: 2.8, wall: 'plaster', fill: 'shutters', roof: 'tile', rise: 2 },
  slate: { w: 6.2, floors: 3, fh: 2.6, wall: 'brick', fill: 'window', roof: 'darktile', rise: 1.9, pots: true },
  grey: { w: 7, floors: 2, fh: 2.9, wall: 'brick', fill: 'window', roof: 'darktile', rise: 2 },
  flat: { w: 6, floors: 2, fh: 2.9, wall: 'plaster', fill: 'shutters' },
  old: { w: 6.6, floors: 2, fh: 2.6, wall: 'plaster', fill: 'shutters', roof: 'darktile', rise: 2 },
};
for (const [kind, o] of Object.entries(TOWN)) {
  PIECES[`town_${kind}`] = (b) => {
    const { w, floors, fh } = o, d = 6, top = floors * fh + 0.3, wall = `${o.wall}#ffffff`;
    walls(b, w, d, -4, top, wall);
    panes(b, w, d, floors, fh, o.fill);
    if (o.roof) {
      gable(b, w, d, top, o.rise, `${o.roof}${R}`, wall, 0.3);
      if (o.pots) for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) b.box(x - 0.18, top + 0.4, -0.7, x + 0.18, top + o.rise + 0.6, 0.7, 'brick#c8a89a');
    } else {
      deck(b, w, d, top, 'concrete#9a9284');
      // the parapet as four upright faces
      walls(b, w, d, top, top + 0.7, wall);
      // and the room that holds the stair
      b.box(w * 0.08, top, -2.6, w * 0.42, top + 2.3, -0.4, wall);
    }
  };
}

PIECES.town_tank = (b) => { // a tank seen from far: a drum on a stand
  b.box(-0.45, 0, -0.35, 0.45, 0.5, 0.35, 'metal#6a7078', { top: false });
  b.cyl(0, 0.5, 0, 0.5, 0.5, 0.9, { l: 'paint', c: '#c4cad0', metal: 0.7, rough: 0.35 }, { seg: 6 });
};
// flat roofs are not all finished alike: this one has a tin shed where the other has its stair room
PIECES.town_shed = (b) => {
  const w = 6, d = 6, top = 6.1;
  walls(b, w, d, -4, top, 'plaster#ffffff');
  panes(b, w, d, 2, 2.9, 'window');
  deck(b, w, d, top, 'concrete#7e786c');
  b.box(-w / 2 - 0.06, top - 0.16, d / 2 - 0.1, w / 2 + 0.06, top + 0.12, d / 2 + 0.18, 'concrete#c4bcae');
  b.quad(V(-w / 2, top + 1.9, 0.2), V(w * 0.1, top + 1.9, 0.2), V(w * 0.1, top + 2.3, -d / 2), V(-w / 2, top + 2.3, -d / 2), 'metal#8a7a70', { double: true });
  for (const x of [-w / 2 + 0.15, w * 0.1 - 0.15]) b.beam(V(x, top, 0.1), V(x, top + 1.9, 0.1), 0.07, 'metal#6a6e72');
};

const made = new WeakMap(); // kit -> name -> arrays
const NEAR = (c, v) => Math.abs(c - v) < 0.0025;

export function piece(kit, name) {
  let all = made.get(kit);
  if (!all) made.set(kit, all = new Map());
  let out = all.get(name);
  if (out) return out;
  const b = new kit.Builder();
  PIECES[name](b);
  const [g] = b.part(kit);
  const a = g.attributes, n = a.position.count;
  const tinted = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = a.color.array[i * 3], same = NEAR(r, a.color.array[i * 3 + 1]) && NEAR(r, a.color.array[i * 3 + 2]);
    tinted[i] = same && NEAR(r, 1) ? 1 : same && r > 0.985 && r < 0.996 ? 2 : 0;
  }
  out = { n, position: a.position.array, normal: a.normal.array, tuv: a.tuv.array, color: a.color.array, glow: a.glow.array, surf: a.surf.array, fex: a.fex?.array, tinted };
  g.dispose();
  all.set(name, out);
  return out;
}

// every piece at once, while the place is still loading, so that none is built during the drive
const warmed = new WeakSet();
export function warm(kit) {
  if (warmed.has(kit)) return;
  warmed.add(kit);
  for (const name of Object.keys(PIECES)) piece(kit, name);
}

const SIZES = [['position', 3], ['normal', 3], ['tuv', 2], ['color', 3], ['glow', 3], ['surf', 4], ['fex', 2]];
const NONE = new THREE.Color('#ffffff');

// copies: [{ piece, m: Matrix4, wall?: Color, roof?: Color, cell?: 1..400 }] -> one geometry
export function weld(copies, { tiles, fitted }) {
  let total = 0;
  for (const c of copies) total += c.piece.n;
  if (!total) return null;
  const out = Object.fromEntries(SIZES.map(([name, size]) => [name, new Float32Array(total * size)]));
  let v = 0;
  for (const { piece: q, m, wall = NONE, roof = NONE, cell } of copies) {
    const e = m.elements;
    const sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]);
    const scaled = Math.abs(sx - 1) > 0.05 || Math.abs(sy - 1) > 0.05 || Math.abs(sz - 1) > 0.05;
    out.tuv.set(q.tuv, v * 2); out.color.set(q.color, v * 3); out.glow.set(q.glow, v * 3); out.surf.set(q.surf, v * 4);
    if (q.fex) out.fex.set(q.fex, v * 2);
    for (let i = 0; i < q.n; i++, v++) {
      const x = q.position[i * 3], y = q.position[i * 3 + 1], z = q.position[i * 3 + 2];
      out.position[v * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      out.position[v * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      out.position[v * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const lx = q.normal[i * 3], ly = q.normal[i * 3 + 1], lz = q.normal[i * 3 + 2];
      const a = lx / (sx * sx), b = ly / (sy * sy), c = lz / (sz * sz);
      const nx = e[0] * a + e[4] * b + e[8] * c, ny = e[1] * a + e[5] * b + e[9] * c, nz = e[2] * a + e[6] * b + e[10] * c;
      const len = 1 / (Math.hypot(nx, ny, nz) || 1);
      out.normal[v * 3] = nx * len; out.normal[v * 3 + 1] = ny * len; out.normal[v * 3 + 2] = nz * len;
      if (q.tinted[i]) {
        const t = q.tinted[i] === 1 ? wall : roof;
        out.color[v * 3] = t.r; out.color[v * 3 + 1] = t.g; out.color[v * 3 + 2] = t.b;
      }
      const layer = Math.floor(q.surf[i * 4] + 0.5);
      if (scaled && tiles[layer]) { // keep bricks and tiles their real size
        out.tuv[v * 2] *= Math.abs(lx) > 0.7 ? sz : sx;
        out.tuv[v * 2 + 1] *= Math.abs(ly) > 0.7 ? sz : sy;
      }
      if (cell && fitted.has(layer)) out.surf[v * 4] = layer + ((cell % 400) + 1) / 1000;
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, size] of SIZES) g.setAttribute(name, new THREE.BufferAttribute(out[name], size));
  g.computeBoundingSphere();
  return g;
}
