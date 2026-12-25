/* ################################ SERENGETI: Tanzania, the migration in June ################################ */
function safariCar(b, rnd) {
  // long-wheelbase safari 4x4 with a raised pop-top roof; front = -z
  const paint = 'paint#a8946c', trim = 'paint#23241f', glass = { l: 'glass', c: '#5c6a70' };
  const arch = (c) => Array.from({ length: 9 }, (_, i) => [c + Math.cos((i / 8) * Math.PI) * 0.55, 0.48 + Math.sin((i / 8) * Math.PI) * 0.52]);
  prism(b, [[-2.45, 0.62], [-2.5, 1.0], [-2.38, 1.2], [-1.38, 1.3], [-1.02, 2.08], [2.32, 2.12], [2.45, 1.95], [2.47, 0.62],
    ...arch(1.5), [0.8, 0.6], [-0.95, 0.6], ...arch(-1.6)], -0.93, 0.93, paint, { bevel: 0.09 });
  for (const s of [-1, 1]) {
    const x = s * 0.938;
    for (const [z0, z1, lean] of [[-0.98, -0.08, 0.3], [0.04, 1.12, 0], [1.24, 2.26, 0]]) {
      b.quad(V(x, 1.42, z0 - lean * s * 0), V(x, 1.42, z1), V(x, 1.94, z1), V(x, 1.94, z0 + lean), glass, { double: true });
    }
    b.box(x - 0.01, 1.28, -1.3, x + 0.01, 1.32, 2.4, trim);
    b.box(s * 0.9, 0.5, -1.05, s * 1.06, 0.58, 0.9, trim); // side step
    b.box(s * 0.96, 1.42, -1.42, s * 1.16, 1.7, -1.32, trim); // mirror
    // wheel arches and wheels
    for (const z of [-1.6, 1.5]) {
      const w = (r, t, m) => { const g = new THREE.CylinderGeometry(r, r, t, 22).rotateZ(Math.PI / 2).translate(s * 0.86, 0.45, z); b.mesh(g, m); g.dispose(); };
      w(0.45, 0.3, 'paint#17171a'); w(0.25, 0.32, 'metal#b4b2aa'); w(0.1, 0.36, 'metal#5a5c58');
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI, a1 = ((i + 1) / 8) * Math.PI;
        b.beam(V(s * 0.95, 0.48 + Math.sin(a0) * 0.56, z + Math.cos(a0) * 0.58), V(s * 0.95, 0.48 + Math.sin(a1) * 0.56, z + Math.cos(a1) * 0.58), 0.09, trim);
      }
    }
    // the raised roof on its stays
    for (const z of [-0.75, 0.55, 1.95]) b.beam(V(s * 0.82, 2.14, z), V(s * 0.82, 2.66, z), 0.045, trim);
    b.beam(V(s * 0.86, 2.2, -0.9), V(s * 0.86, 2.2, 2.2), 0.04, 'metal#3a3c38');
  }
  prism(b, [[-0.95, 2.66], [-0.85, 2.76], [2.15, 2.78], [2.25, 2.66]], -0.92, 0.92, paint, { bevel: 0.04 });
  // windscreen, rear window, grille, lamps, bumpers
  b.quad(V(0.82, 1.4, -1.375), V(-0.82, 1.4, -1.375), V(-0.82, 1.98, -1.11), V(0.82, 1.98, -1.11), glass);
  b.quad(V(-0.7, 1.45, 2.475), V(0.7, 1.45, 2.475), V(0.7, 1.9, 2.475), V(-0.7, 1.9, 2.475), glass);
  b.box(-0.48, 0.8, -2.56, 0.48, 1.12, -2.5, trim);
  for (let y = 0.85; y < 1.1; y += 0.07) b.box(-0.45, y, -2.575, 0.45, y + 0.02, -2.555, 'metal#8a8c88');
  for (const s of [-1, 1]) {
    b.box(s * 0.56, 0.86, -2.57, s * 0.8, 1.06, -2.5, { l: 'paint', c: '#e8e4d0', glow: 0.9 });
    b.box(s * 0.74, 0.9, 2.45, s * 0.86, 1.18, 2.5, { l: 'paint', c: '#8a1a12', glow: 0.5 });
  }
  b.box(-0.98, 0.56, -2.72, 0.98, 0.74, -2.5, trim);
  for (const x of [-0.55, 0.55]) b.beam(V(x, 0.62, -2.74), V(x, 1.22, -2.66), 0.055, trim);
  b.beam(V(-0.6, 1.2, -2.67), V(0.6, 1.2, -2.67), 0.055, trim);
  b.box(-0.95, 0.56, 2.45, 0.95, 0.7, 2.62, trim);
  const spare = new THREE.CylinderGeometry(0.42, 0.42, 0.24, 20).rotateX(Math.PI / 2).translate(0.3, 1.25, 2.6);
  b.mesh(spare, 'paint#17171a'); spare.dispose();
  b.box(0.18, 1.13, 2.72, 0.42, 1.37, 2.74, 'metal#9a9c96');
  // snorkel, jerry cans, canvas roll on the roof
  b.beam(V(0.98, 1.2, -1.55), V(0.98, 1.55, -1.3), 0.09, trim);
  b.beam(V(0.98, 1.55, -1.3), V(0.98, 2.3, -1.06), 0.09, trim);
  b.box(-0.8, 0.9, 2.47, -0.45, 1.36, 2.66, 'paint#5a6a3a');
  const roll = new THREE.CylinderGeometry(0.16, 0.16, 1.5, 10).rotateZ(Math.PI / 2).translate(0, 2.92, 1.7);
  b.mesh(roll, 'fabric#6a6248'); roll.dispose();
}
// a Maasai house: low, rounded, plastered over a frame of branches
function bomaHouse(b, rnd) {
  const mud = 'plaster#7c5e46';
  prism(b, [[-1.5, -0.3], [-1.56, 0.85], [-1.34, 1.42], [-0.8, 1.72], [0, 1.82], [0.8, 1.72], [1.34, 1.42], [1.56, 0.85], [1.5, -0.3]], -2.3, 2.3, mud, { bevel: 0.45 });
  // the doorway behind a curved porch wall
  b.quad(V(0.7, 0, 1.6), V(1.3, 0, 1.6), V(1.3, 1.2, 1.53), V(0.7, 1.2, 1.53), 'paint#120c08');
  b.at(1.5, 0, 1.9, -0.25, () => prism(b, [[-0.45, -0.3], [-0.45, 1.25], [0.2, 1.3], [0.45, 0.9], [0.45, -0.3]], -0.1, 0.1, mud, { bevel: 0.06 }));
  // sticks and dry grass showing on the roof
  for (let i = 0; i < 140; i++) {
    const x = rr(rnd, -2, 2), a = rr(rnd, -1.1, 1.1), y = 0.95 + Math.cos(a) * 0.88, z = Math.sin(a) * 1.5;
    b.beam(V(x, y, z), V(x + rr(rnd, -0.45, 0.45), y + rr(rnd, -0.02, 0.07), z + rr(rnd, -0.18, 0.18)), 0.018, rnd() < 0.5 ? 'thatch#8a7048' : 'wood#5a4634');
  }
}
function thornFence(b, rnd) {
  for (let i = 0; i < 120; i++) {
    const x = rr(rnd, -1.7, 1.7), z = rr(rnd, -0.45, 0.45), y = rnd() * 0.9;
    const p = V(x, y, z), q = V(x + rr(rnd, -0.7, 0.7), y + rr(rnd, -0.1, 0.6), z + rr(rnd, -0.45, 0.45));
    b.beam(V(x, -0.2, z), p, 0.035, 'wood#6a5844');
    b.beam(p, q, 0.022, rnd() < 0.5 ? 'wood#7c6a55' : 'wood#554536');
    for (let k = 0; k < 3; k++) {
      const m = p.clone().lerp(q, rnd());
      b.blade(m, m.clone().add(V(0.04, 0.01, 0)), m.clone().add(V(rr(rnd, -0.2, 0.2), rr(rnd, -0.15, 0.2), rr(rnd, -0.2, 0.2))), 'wood#8a7862');
    }
  }
}
// washed shuka cloths hung to dry: the red checks of the Maasai
function shukaLine(b, rnd) {
  for (const x of [-1.9, 1.9]) b.cyl(x, -0.3, 0, 0.06, 0.045, 2.0, 'wood#6a5440', { seg: 6 });
  b.beam(V(-1.9, 1.62, 0), V(1.9, 1.55, 0), 0.02, 'wood#4a3a2a');
  const cloth = ['#b81c1a', '#a81426', '#2a3a8a', '#c4341c'];
  for (let i = 0; i < 3; i++) {
    const x = -1.6 + i * 1.15, c = cloth[(rnd() * cloth.length) | 0], y = 1.57;
    const n = 6;
    for (let k = 0; k < n; k++) {
      const u0 = x + (k / n) * 0.95, u1 = x + ((k + 1) / n) * 0.95, z0 = Math.sin(k * 1.6 + i) * 0.07, z1 = Math.sin((k + 1) * 1.6 + i) * 0.07;
      b.quad(V(u0, 0.35, z0 * 2), V(u1, 0.35, z1 * 2), V(u1, y, z1 * 0.3), V(u0, y, z0 * 0.3), `fabric${c}`, { double: true });
    }
    for (const h of [0.55, 0.95, 1.3]) b.box(x, h, -0.02, x + 0.95, h + 0.035, 0.03, 'fabric#2a1a40');
  }
}
function parkGate(b, sign, rnd) {
  // ranger post: stone walls, a wide thatched roof, the barrier and the board
  b.box(-3.6, -0.5, -2.4, 3.6, 0.3, 2.4, 'rubble#a89a86');
  b.facade({ x0: -3, x1: 3, y0: 0.3, z: 1.6, floors: 1, fh: 2.7, bays: 3, wall: 'rubble#b7a892', win: 'shutters#4a5a3a', frame: 'wood#4a3624', door: 1, doorFill: 'door#6a4a30' });
  for (const s of [-1, 1]) b.quad(V(s * 3, 0.3, s * 1.6), V(s * 3, 0.3, -s * 1.6), V(s * 3, 3, -s * 1.6), V(s * 3, 3, s * 1.6), 'rubble#b7a892');
  b.quad(V(3, 0.3, -1.6), V(-3, 0.3, -1.6), V(-3, 3, -1.6), V(3, 3, -1.6), 'rubble#b7a892');
  b.hip(0, 3, 0, 6, 3.2, 2.2, 'thatch#c2a46a', { over: 1.2 });
  for (let x = -3.6; x <= 3.6; x += 2.4) b.cyl(x, 0.3, 2.65, 0.09, 0.08, 2.4, 'wood#6a4c30', { seg: 7 });
  if (sign) {
    for (const x of [5.2, 8.2]) b.cyl(x, -0.5, 2.6, 0.13, 0.12, 3.3, 'wood#6a4a2e', { seg: 8 });
    b.sign(sign, 6.7, 1.9, 2.75, { edge: 'wood#4a3220' });
  }
}
function barrier(b) {
  b.box(-0.2, -0.3, -0.2, 0.2, 1.15, 0.2, 'concrete#d8d2c4');
  // the boom stands open
  for (let i = 0; i < 8; i++) {
    const a = 1.15, p = (t) => V(0, 1.05 + Math.sin(a) * t, -Math.cos(a) * t * 0.2 + t * 0.05);
    b.beam(p(i * 0.5), p((i + 1) * 0.5), 0.1, i % 2 ? 'paint#c42a20' : 'paint#eeeae0');
  }
}
function deadTree(b, rnd) {
  const bark = 'bark#8a7c6c';
  tube(b, [V(0, -0.3, 0), V(0.15, 1.6, 0), V(0.05, 3.2, 0.1)], 0.35, 0.2, bark, 8);
  const tips = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rnd(), from = V(0.08, 2.2 + rnd() * 1.2, 0.08);
    const mid = from.clone().add(V(Math.cos(a) * 1.1, 0.8 + rnd() * 0.7, Math.sin(a) * 1.1));
    const end = mid.clone().add(V(Math.cos(a) * 0.9, 0.2 + rnd() * 0.6, Math.sin(a) * 0.9));
    tube(b, [from, mid, end], 0.13, 0.04, bark, 6);
    tips.push(end);
    for (let k = 0; k < 4; k++) {
      const p = mid.clone().lerp(end, rnd());
      tube(b, [p, p.clone().add(V(rr(rnd, -0.6, 0.6), rr(rnd, 0.1, 0.7), rr(rnd, -0.6, 0.6)))], 0.035, 0.008, bark, 4);
    }
  }
}
function safariTent(b) {
  const canvas = 'fabric#9a9068', dark = 'fabric#6a6448', wood = 'wood#7a5a3a';
  b.box(-2.6, -0.6, -2.4, 2.6, 0.35, 2.9, wood);
  prism(b, [[-2.1, 0.35], [-2.1, 1.85], [1.0, 1.85], [1.0, 0.35]], -1.9, 1.9, canvas, { bevel: 0.04 });
  // ridge roof and the fly sheet over it
  b.gable(0, 1.85, -0.55, 3.8, 3.1, 1.05, dark, { over: 0.2, wall: canvas, ridge: false });
  b.quad(V(-2.45, 1.95, 2.55), V(2.45, 1.95, 2.55), V(2.45, 3.12, -0.55), V(-2.45, 3.12, -0.55), canvas, { double: true });
  b.quad(V(2.45, 1.95, -2.6), V(-2.45, 1.95, -2.6), V(-2.45, 3.12, -0.55), V(2.45, 3.12, -0.55), canvas, { double: true });
  for (const x of [-2.4, 2.4]) { b.cyl(x, 0.35, 2.5, 0.06, 0.05, 1.62, wood, { seg: 6 }); b.beam(V(x, 1.95, 2.55), V(x * 1.35, -0.1, 3.8), 0.012, 'paint#d8d0b0'); }
  // tied-back door flaps over a lamp-lit inside
  b.quad(V(-0.85, 0.4, 1.02), V(0.85, 0.4, 1.02), V(0.85, 1.75, 1.02), V(-0.85, 1.75, 1.02), { l: 'fabric', c: '#2a2014', glow: 0.25, glowColor: '#c08038' });
  for (const s of [-1, 1]) b.quad(V(s * 0.85, 0.4, 1.06), V(s * 1.25, 0.4, 1.06), V(s * 0.9, 1.75, 1.06), V(s * 0.65, 1.75, 1.06), dark, { double: true });
  // lantern on the porch
  b.beam(V(1.7, 1.95, 2.5), V(1.7, 1.7, 2.5), 0.01, 'metal#333333');
  b.cyl(1.7, 1.45, 2.5, 0.09, 0.09, 0.22, { l: 'paint', c: '#ffd08a', glow: 2.2 }, { seg: 8 });
  b.cyl(1.7, 1.68, 2.5, 0.12, 0.03, 0.09, 'metal#3a3a30', { seg: 8 });
}
function campSet(b, rnd) {
  // two canvas chairs, a little table, a fire in a ring of stones
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ball(b, Math.cos(a) * 0.65, 0.05, Math.sin(a) * 0.65, 0.14, 'rubble#8a8278', { seg: 6, steps: 4, sy: 0.7 }); }
  for (let i = 0; i < 5; i++) { const a = i * 1.26; b.beam(V(Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5), V(-Math.cos(a) * 0.1, 0.22, -Math.sin(a) * 0.1), 0.1, 'bark#3a2a1c'); }
  for (let i = 0; i < 26; i++) {
    const x = rr(rnd, -0.22, 0.22), z = rr(rnd, -0.22, 0.22), h = rr(rnd, 0.25, 0.75), w = rr(rnd, 0.04, 0.1);
    b.blade(V(x - w, 0.12, z), V(x + w, 0.12, z), V(x + rr(rnd, -0.12, 0.12), 0.12 + h, z), { l: 'paint', c: i % 3 ? '#ff8a1c' : '#ffd23a', glow: 2.6 });
  }
  for (const [x, z, a] of [[-1.6, 0.5, 1.9], [1.5, 0.7, -2]]) {
    b.at(x, 0, z, a, () => {
      for (const s of [-1, 1]) {
        b.beam(V(s * 0.3, 0, -0.25), V(s * 0.3, 0.55, 0.22), 0.04, 'wood#6a4a2a');
        b.beam(V(s * 0.3, 0, 0.25), V(s * 0.3, 0.55, -0.22), 0.04, 'wood#6a4a2a');
        b.beam(V(s * 0.3, 0.45, -0.22), V(s * 0.3, 0.95, -0.34), 0.04, 'wood#6a4a2a');
        b.beam(V(s * 0.3, 0.64, -0.3), V(s * 0.3, 0.66, 0.2), 0.05, 'wood#8a6238');
      }
      b.quad(V(-0.3, 0.46, -0.2), V(0.3, 0.46, -0.2), V(0.3, 0.46, 0.2), V(-0.3, 0.46, 0.2), 'fabric#5a6a4a', { double: true });
      b.quad(V(-0.3, 0.68, -0.3), V(0.3, 0.68, -0.3), V(0.3, 0.92, -0.34), V(-0.3, 0.92, -0.34), 'fabric#5a6a4a', { double: true });
    });
  }
  b.cyl(0.2, 0, 1.5, 0.05, 0.05, 0.55, 'wood#5a3a22', { seg: 6 });
  b.cyl(0.2, 0.55, 1.5, 0.45, 0.45, 0.05, 'wood#8a6238', { seg: 14 });
  b.cyl(0.35, 0.6, 1.5, 0.06, 0.06, 0.2, { l: 'paint', c: '#ffd08a', glow: 1.8 }, { seg: 8 });
}

function serengetiAnimals(P, mats) {
  const eyeDots = (pts, r, rig) => pts.map(([x, y, z]) => rigged(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), '#0c0906', rig));
  const H = [1, 0, 0, 0];
  // blue wildebeest: humped shoulders, sloping back, long dark face, beard and curved horns
  const gnu = (cell) => {
    const body = '#6a625a', dark = '#2b2521', leg = '#8a7a66';
    const prims = [
      { a: [0, 1.0, -0.5], b: [0, 1.07, 0.25], r: [0.27, 0.36], sx: 0.72, k: 0.14, c: body },
      { a: [0, 0.98, -0.66], r: [0.24], sx: 0.85, k: 0.1, c: body },
      { a: [0, 1.27, 0.24], r: [0.23], sx: 0.55, k: 0.16, c: body },
      { a: [0, 1.2, 0.4], b: [0, 1.14, 0.84], r: [0.22, 0.13], sx: 0.55, k: 0.1, c: ['#5a524c', dark], rig: [[0, 0, 0, 0], [0.7, 0, 0, 0]] },
      { a: [0, 1.17, 0.92], b: [0, 0.8, 1.17], r: [0.13, 0.085], sx: 0.72, k: 0.05, c: dark, rig: [H, H] },
      { a: [0, 0.76, 1.2], r: [0.09], sx: 0.95, k: 0.03, c: '#17120f', rig: [H, H] },
      { a: [0, 1.04, 0.52], b: [0, 0.74, 0.92], r: [0.075, 0.035], sx: 0.45, k: 0.06, c: '#1d1815', rig: [[0.3, 0, 0, 0], H] },
      { a: [0, 1.47, 0.22], b: [0, 1.32, 0.76], r: [0.06, 0.055], sx: 0.4, k: 0.05, c: '#14100e', rig: [[0, 0, 0, 0], [0.7, 0, 0, 0]] },
      { a: [0, 1.12, -0.76], b: [0, 0.68, -0.9], r: [0.045, 0.03], k: 0.03, c: dark, rig: [[0, 0, 0, 0], [0, 0, 0, 0.5]] },
      { a: [0, 0.7, -0.89], b: [0, 0.38, -0.86], r: [0.06, 0.03], k: 0.03, c: '#15110f', rig: [[0, 0, 0, 0.7], [0, 0, 0, 1]] },
    ];
    legPrims(prims, { x: 0.13, c: '#4e453e', low: leg, front: [[0.92, 0.32, 0.12], [0.52, 0.35, 0.045], [0.04, 0.37, 0.04]], hind: [[0.98, -0.55, 0.14], [0.54, -0.68, 0.05], [0.04, -0.57, 0.04]] });
    const extras = [];
    for (const s of [-1, 1]) {
      extras.push(horn([[s * 0.06, 1.3, 0.92], [s * 0.3, 1.27, 0.9], [s * 0.38, 1.36, 0.92], [s * 0.3, 1.5, 0.94]], 0.045, 0.008, '#4a4038'));
      extras.push(horn([[s * 0.09, 1.24, 0.86], [s * 0.2, 1.28, 0.8], [s * 0.28, 1.27, 0.78]], 0.03, 0.006, '#4a423a'));
    }
    return beast(prims, [...extras, ...eyeDots([[-0.088, 1.1, 1.01], [0.088, 1.1, 1.01]], 0.018, H)], cell);
  };
  P.mesh('gnu', gnu(0.05), mats.walk);
  P.mesh('gnuStand', gnu(0.05), mats.stand, { lod: gnu(0.09) });
  P.mesh('gnuFar', gnu(0.095), mats.stand);
  // Thomson's gazelle: fawn, white belly, the black flank stripe, ringed horns
  const gaz = () => {
    const tan = '#b07e44', white = '#e6ddc8', black = '#201812';
    const prims = [
      { a: [0, 0.63, -0.2], b: [0, 0.65, 0.18], r: [0.15, 0.155], sx: 0.75, k: 0.08, c: tan },
      { a: [0, 0.56, -0.14], b: [0, 0.57, 0.14], r: [0.115, 0.12], sx: 0.78, k: 0.04, c: white },
      { a: [0.1, 0.6, -0.17], b: [0.1, 0.59, 0.16], r: [0.04], k: 0.012, c: black },
      { a: [-0.1, 0.6, -0.17], b: [-0.1, 0.59, 0.16], r: [0.04], k: 0.012, c: black },
      { a: [0, 0.62, -0.3], r: [0.11], sx: 0.8, k: 0.04, c: white },
      { a: [0, 0.71, 0.22], b: [0, 0.93, 0.37], r: [0.075, 0.045], sx: 0.75, k: 0.06, c: tan, rig: [[0, 0, 0, 0], H] },
      { a: [0, 0.96, 0.41], b: [0, 0.87, 0.55], r: [0.058, 0.032], k: 0.025, c: tan, rig: [H, H] },
      { a: [0, 0.855, 0.565], r: [0.03], k: 0.012, c: black, rig: [H, H] },
      { a: [0, 0.68, -0.34], b: [0, 0.52, -0.38], r: [0.025, 0.02], k: 0.015, c: black, rig: [[0, 0, 0, 0.6], [0, 0, 0, 1]] },
    ];
    legPrims(prims, { x: 0.075, c: tan, low: '#c09a64', front: [[0.58, 0.18, 0.055], [0.32, 0.19, 0.022], [0.02, 0.21, 0.018]], hind: [[0.62, -0.2, 0.07], [0.37, -0.15, 0.026], [0.19, -0.27, 0.018], [0.02, -0.22, 0.018]] });
    const extras = [];
    for (const s of [-1, 1]) {
      extras.push(horn([[s * 0.03, 1.0, 0.41], [s * 0.05, 1.14, 0.36], [s * 0.055, 1.28, 0.37]], 0.015, 0.003, '#2a2018'));
      extras.push(horn([[s * 0.04, 0.98, 0.39], [s * 0.1, 1.03, 0.35], [s * 0.13, 1.07, 0.33]], 0.022, 0.004, tan));
    }
    return beast(prims, [...extras, ...eyeDots([[-0.048, 0.95, 0.46], [0.048, 0.95, 0.46]], 0.012, H)], 0.027);
  };
  P.mesh('gazelle', gaz(), mats.stand);
  // lions
  const tawny = '#b98e54', pale = '#d9c093', maneC = '#6e4420';
  const lionHead = (prims, y, z, male) => {
    prims.push(
      { a: [0, y, z], r: [0.155], sx: 0.95, k: 0.05, c: tawny, rig: H },
      { a: [0, y - 0.065, z + 0.13], r: [0.085], sx: 1.15, k: 0.04, c: pale, rig: H },
      { a: [0, y - 0.015, z + 0.19], r: [0.038], sx: 1.2, k: 0.02, c: '#8a5c48', rig: H },
      { a: [0, y - 0.13, z + 0.1], r: [0.055], k: 0.03, c: pale, rig: H },
      { a: [0.1, y + 0.14, z - 0.04], r: [0.052], k: 0.02, c: tawny, rig: H },
      { a: [-0.1, y + 0.14, z - 0.04], r: [0.052], k: 0.02, c: tawny, rig: H },
    );
    if (male) prims.push(
      { a: [0, y - 0.02, z - 0.15], r: [0.27], sx: 0.95, k: 0.06, c: '#8a5a2a', rig: [0.8, 0, 0, 0] },
      { a: [0, y - 0.2, z - 0.14], b: [0, y - 0.34, z - 0.2], r: [0.23, 0.18], sx: 0.85, k: 0.06, c: maneC, rig: [0.4, 0, 0, 0] },
    );
    return eyeDots([[-0.072, y + 0.035, z + 0.135], [0.072, y + 0.035, z + 0.135]], 0.017, H);
  };
  const lionLie = (male) => {
    const prims = [
      { a: [0, 0.34, -0.48], b: [0, 0.45, 0.28], r: [0.26, 0.29], sx: 0.82, k: 0.14, c: tawny },
      { a: [0, 0.5, 0.42], r: [0.25], sx: 0.8, k: 0.1, c: tawny },
      { a: [0, 0.56, 0.48], b: [0, 0.86, 0.66], r: [0.19, 0.14], sx: 0.85, k: 0.08, c: tawny, rig: [[0, 0, 0, 0], H] },
    ];
    for (const s of [-1, 1]) {
      prims.push(
        { a: [s * 0.22, 0.3, -0.45], b: [s * 0.3, 0.14, -0.06], r: [0.18, 0.09], k: 0.06, c: tawny },
        { a: [s * 0.3, 0.065, -0.06], b: [s * 0.3, 0.055, 0.22], r: [0.065, 0.055], k: 0.03, c: tawny },
        { a: [s * 0.17, 0.36, 0.45], b: [s * 0.18, 0.1, 0.56], r: [0.12, 0.075], k: 0.05, c: tawny },
        { a: [s * 0.18, 0.07, 0.56], b: [s * 0.18, 0.06, 0.98], r: [0.07, 0.065], k: 0.03, c: tawny },
      );
    }
    prims.push(
      { a: [0, 0.3, -0.72], b: [0.22, 0.07, -0.93], r: [0.045, 0.035], k: 0.03, c: tawny },
      { a: [0.22, 0.07, -0.93], b: [0.55, 0.055, -0.66], r: [0.035, 0.03], k: 0.02, c: tawny },
      { a: [0.55, 0.06, -0.66], b: [0.66, 0.06, -0.55], r: [0.05, 0.03], k: 0.02, c: '#3a2414' },
    );
    const eyes = lionHead(prims, 0.93, 0.75, male);
    return beast(prims, eyes, 0.032);
  };
  P.mesh('lionM', lionLie(true), mats.stand);
  P.mesh('lionF', lionLie(false), mats.stand);
  const lionWalk = (cell, male) => {
    const prims = [
      { a: [0, 0.76, -0.42], b: [0, 0.8, 0.3], r: [0.215, 0.245], sx: 0.75, k: 0.12, c: tawny },
      { a: [0, 0.86, 0.34], b: [0, 1.0, 0.66], r: [0.19, 0.13], sx: 0.8, k: 0.08, c: tawny, rig: [[0, 0, 0, 0], H] },
      { a: [0, 0.82, -0.68], b: [0, 0.5, -0.94], r: [0.04, 0.028], k: 0.03, c: tawny, rig: [[0, 0, 0, 0], [0, 0, 0, 0.6]] },
      { a: [0, 0.5, -0.94], b: [0, 0.42, -1.14], r: [0.028, 0.045], k: 0.02, c: '#3a2414', rig: [[0, 0, 0, 0.6], [0, 0, 0, 1]] },
    ];
    legPrims(prims, { x: 0.15, c: tawny, front: [[0.74, 0.34, 0.12], [0.4, 0.36, 0.062], [0.05, 0.4, 0.06]], hind: [[0.76, -0.48, 0.15], [0.45, -0.37, 0.065], [0.2, -0.56, 0.045], [0.05, -0.5, 0.055]] });
    const eyes = lionHead(prims, 1.04, 0.76, male);
    return beast(prims, eyes, cell);
  };
  P.mesh('lioness', lionWalk(0.032, false), mats.walk);
  P.mesh('leopard', lionLie(false), mats.spots);
  // hippo: all back, ears, eyes and nostrils above the river
  const hippo = () => {
    const skinC = '#705a58', pink = '#a8766e';
    const prims = [
      { a: [0, 0.74, -0.68], b: [0, 0.8, 0.42], r: [0.64, 0.66], sx: 0.96, k: 0.2, c: skinC },
      { a: [0, 0.82, 0.8], b: [0, 0.8, 1.16], r: [0.46, 0.35], sx: 0.9, k: 0.12, c: skinC },
      { a: [0, 0.9, 1.2], b: [0, 0.74, 1.72], r: [0.27, 0.23], sx: 0.95, k: 0.1, c: skinC },
      { a: [0, 0.72, 1.86], r: [0.28], sx: 1.25, k: 0.1, c: ['#8a6660', pink] },
      { a: [0.21, 1.1, 1.24], r: [0.085], k: 0.05, c: skinC }, { a: [-0.21, 1.1, 1.24], r: [0.085], k: 0.05, c: skinC },
      { a: [0.24, 1.14, 1.0], b: [0.3, 1.27, 0.97], r: [0.055, 0.042], k: 0.03, c: pink }, { a: [-0.24, 1.14, 1.0], b: [-0.3, 1.27, 0.97], r: [0.055, 0.042], k: 0.03, c: pink },
      { a: [0.15, 0.97, 1.95], r: [0.065], k: 0.03, c: skinC }, { a: [-0.15, 0.97, 1.95], r: [0.065], k: 0.03, c: skinC },
      { a: [0, 0.8, -1.3], b: [0, 0.55, -1.4], r: [0.08, 0.04], k: 0.03, c: skinC },
    ];
    legPrims(prims, { x: 0.4, c: skinC, front: [[0.55, 0.4, 0.21], [0.02, 0.42, 0.16]], hind: [[0.55, -0.66, 0.24], [0.02, -0.66, 0.17]] });
    return beast(prims, eyeDots([[-0.24, 1.13, 1.31], [0.24, 1.13, 1.31]], 0.028, [0, 0, 0, 0]), 0.05);
  };
  P.mesh('hippo', hippo(), mats.wet);
  // Nile crocodile hauled out on the sand
  const croc = () => {
    const back = '#5a5a3c', belly = '#a89c6c';
    const prims = [
      { a: [0, 0.2, -0.5], b: [0, 0.22, 0.45], r: [0.19, 0.2], sx: 1.4, k: 0.12, c: back },
      { a: [0, 0.14, -0.45], b: [0, 0.15, 0.4], r: [0.13, 0.14], sx: 1.45, k: 0.08, c: belly },
      { a: [0, 0.2, 0.66], r: [0.15], sx: 1.2, k: 0.08, c: back },
      { a: [0, 0.19, 0.8], b: [0, 0.13, 1.48], r: [0.12, 0.055], sx: 1.3, k: 0.05, c: back },
      { a: [0, 0.075, 0.82], b: [0, 0.06, 1.4], r: [0.07, 0.04], sx: 1.3, k: 0.02, c: belly },
      { a: [0.085, 0.29, 0.86], r: [0.045], k: 0.02, c: back }, { a: [-0.085, 0.29, 0.86], r: [0.045], k: 0.02, c: back },
      { a: [0, 0.18, 1.48], r: [0.045], k: 0.02, c: back },
      { a: [0, 0.2, -0.6], b: [0.12, 0.14, -1.35], r: [0.18, 0.09], sx: 0.9, k: 0.08, c: back },
      { a: [0.12, 0.14, -1.35], b: [0.45, 0.07, -2.05], r: [0.09, 0.025], sx: 0.75, k: 0.04, c: back },
    ];
    for (const s of [-1, 1]) for (const z of [0.36, -0.42]) {
      prims.push({ a: [s * 0.2, 0.17, z], b: [s * 0.42, 0.09, z + 0.02], r: [0.085, 0.06], k: 0.04, c: back }, { a: [s * 0.42, 0.09, z + 0.02], b: [s * 0.46, 0.025, z + 0.16], r: [0.055, 0.03], k: 0.02, c: back });
    }
    const scutes = [];
    for (let i = 0; i < 26; i++) {
      const z = 0.5 - i * 0.075, t = clamp01((-0.55 - z) / 1.4), x = lerp(0, 0.3, t * t);
      for (const s of [-1, 1]) scutes.push(rigged(new THREE.ConeGeometry(0.028, 0.06, 4).translate(x + s * 0.05 * (1 - t), lerp(0.42, 0.14, t), z), '#3c3c28'));
    }
    return beast(prims, [...scutes, ...eyeDots([[-0.1, 0.32, 0.9], [0.1, 0.32, 0.9]], 0.016, [0, 0, 0, 0])], 0.037);
  };
  P.mesh('croc', croc(), mats.wet);
  // Masai ostrich cock
  const ostrich = () => {
    const black = '#17130f', pink = '#b88c80', white = '#e6e0d2';
    const prims = [
      { a: [0, 1.14, -0.18], b: [0, 1.2, 0.2], r: [0.3, 0.27], sx: 0.8, k: 0.12, c: black },
      { a: [0, 1.22, -0.46], r: [0.16], k: 0.1, c: white },
      { a: [0.24, 1.06, -0.14], b: [0.2, 1.0, -0.42], r: [0.09, 0.05], k: 0.04, c: white }, { a: [-0.24, 1.06, -0.14], b: [-0.2, 1.0, -0.42], r: [0.09, 0.05], k: 0.04, c: white },
      { a: [0, 1.28, 0.34], b: [0, 1.72, 0.56], r: [0.085, 0.045], k: 0.06, c: [black, pink], rig: [[0, 0, 0, 0], [0.5, 0, 0, 0]] },
      { a: [0, 1.72, 0.56], b: [0, 2.2, 0.49], r: [0.045, 0.038], k: 0.03, c: pink, rig: [[0.5, 0, 0, 0], H] },
      { a: [0, 2.25, 0.52], r: [0.065], k: 0.025, c: pink, rig: H },
      { a: [0, 2.22, 0.58], b: [0, 2.19, 0.66], r: [0.032, 0.012], k: 0.015, c: '#c89878', rig: H },
    ];
    for (const s of [-1, 1]) {
      const id = s < 0 ? 1 : 2;
      prims.push(
        { a: [s * 0.12, 1.05, 0.0], b: [s * 0.14, 0.72, 0.08], r: [0.13, 0.065], k: 0.05, c: pink },
        { a: [s * 0.14, 0.72, 0.08], b: [s * 0.13, 0.42, -0.08], r: [0.05, 0.034], k: 0.02, c: pink, rig: [[0, id, 0, 0], [0, id, 0.5, 0]] },
        { a: [s * 0.13, 0.42, -0.08], b: [s * 0.13, 0.05, 0.02], r: [0.033, 0.028], k: 0.02, c: pink, rig: [[0, id, 0.5, 0], [0, id, 1, 0]] },
        { a: [s * 0.13, 0.035, 0.0], b: [s * 0.13, 0.03, 0.17], r: [0.032, 0.018], k: 0.015, c: '#8a6a60', rig: [[0, id, 1, 0], [0, id, 1, 0]] },
      );
    }
    return beast(prims, eyeDots([[-0.052, 2.27, 0.55], [0.052, 2.27, 0.55]], 0.016, H), 0.028);
  };
  P.mesh('ostrich', ostrich(), mats.walk);
  const vulture = () => {
    const brown = '#4a3a2c', paleB = '#8c7a60';
    const prims = [
      { a: [0, 0.34, -0.06], b: [0, 0.46, 0.08], r: [0.14, 0.15], sx: 0.85, k: 0.07, c: brown },
      { a: [0.11, 0.4, -0.06], b: [0.06, 0.18, -0.34], r: [0.085, 0.03], sx: 0.7, k: 0.03, c: '#2e241c' }, { a: [-0.11, 0.4, -0.06], b: [-0.06, 0.18, -0.34], r: [0.085, 0.03], sx: 0.7, k: 0.03, c: '#2e241c' },
      { a: [0, 0.52, 0.13], r: [0.085], k: 0.04, c: paleB },
      { a: [0, 0.54, 0.16], b: [0, 0.64, 0.24], r: [0.042, 0.035], k: 0.02, c: '#b89a8c', rig: [[0, 0, 0, 0], H] },
      { a: [0, 0.66, 0.27], r: [0.048], k: 0.015, c: '#c4a494', rig: H },
      { a: [0, 0.65, 0.31], b: [0, 0.6, 0.36], r: [0.025, 0.01], k: 0.01, c: '#3a3028', rig: H },
      { a: [0.055, 0.24, 0.02], b: [0.06, 0.02, 0.04], r: [0.035, 0.018], k: 0.02, c: '#8a7a68' }, { a: [-0.055, 0.24, 0.02], b: [-0.06, 0.02, 0.04], r: [0.035, 0.018], k: 0.02, c: '#8a7a68' },
    ];
    return beast(prims, eyeDots([[-0.038, 0.68, 0.29], [0.038, 0.68, 0.29]], 0.009, H), 0.018);
  };
  P.mesh('vulture', vulture(), mats.stand);
  const mongoose = () => {
    const fur = '#6a5440';
    const prims = [
      { a: [0, 0.08, -0.02], b: [0, 0.25, 0.01], r: [0.06, 0.045], k: 0.03, c: fur },
      { a: [0, 0.31, 0.03], r: [0.042], k: 0.02, c: fur, rig: H },
      { a: [0, 0.3, 0.06], b: [0, 0.29, 0.1], r: [0.022, 0.012], k: 0.01, c: '#3a2c20', rig: H },
      { a: [0, 0.06, -0.05], b: [0.04, 0.015, -0.24], r: [0.028, 0.012], k: 0.015, c: fur },
      { a: [0.04, 0.2, 0.05], b: [0.035, 0.13, 0.08], r: [0.016, 0.012], k: 0.01, c: fur }, { a: [-0.04, 0.2, 0.05], b: [-0.035, 0.13, 0.08], r: [0.016, 0.012], k: 0.01, c: fur },
    ];
    return beast(prims, eyeDots([[-0.024, 0.325, 0.065], [0.024, 0.325, 0.065]], 0.007, H), 0.01);
  };
  P.mesh('mongoose', mongoose(), mats.stand);
}

async function serengetiInit(assets, kit) {
  const P = partsFor(kit, 'sv'), parts = P.parts;
  const spots = `
      vec2 q = vec2(vObj.z * 17. + wNoise(vObj * 9.) * 1.2, (vObj.y + abs(vObj.x)) * 17.);
      vec2 c = fract(q) - .5 + (vec2(wHash(vec3(floor(q), 1.)), wHash(vec3(floor(q), 2.))) - .5) * .35;
      float ring = smoothstep(.16, .22, length(c)) * (1. - smoothstep(.3, .38, length(c)));
      diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.05, .95, .8), vec3(.012, .007, .003), ring * step(.25, wNoise(vObj * 40.)));`;
  const mats = {
    walk: coat('walk', { walk: 4.4 }), stand: coat('stand'), spots: coat('spots', { pattern: spots }), wet: coat('wet', { roughness: 0.45 }),
  };
  serengetiAnimals(P, mats);
  await kit.breathe();

  const granite = rockMat({ key: 'granite', bed: 0.06, grain: 0.55, streak: 0.4, streakScale: [1.1, 0.14, 1.1], lichen: [0.3, 0.17, 0.06], scale: 3.4 });
  for (let i = 0; i < 3; i++) P.mesh(`rock${i}`, boulder(3 + i * 7, 1, 0.8, 1, { colour: ['#958a7c', '#8a8278', '#a09280'][i], rough: 0.17 }), granite);
  const slab = boulder(31, 1, 0.85, 1, { colour: '#998d7e', rough: 0.14 });
  const sp = slab.attributes.position;
  for (let i = 0; i < sp.count; i++) if (sp.getY(i) > 0.5) sp.setY(i, 0.5 + (sp.getY(i) - 0.5) * 0.18);
  slab.computeVertexNormals();
  P.mesh('slab', slab, granite);
  P.mesh('pebble', boulder(57, 1, 0.7, 1, { detail: 2, colour: '#8a7f70', rough: 0.25 }), granite, { detail: true });

  // the red earth towers of termites
  const soil = solid({ key: 'ao-mound', roughness: 1, colour: 'diffuseColor.rgb *= .7 + .4 * wNoise(vObj * 9.) + .3 * wNoise(vObj * 34.) * wFine(.05);' });
  const mound = (seed) => {
    const r = rng(seed), c = '#9a5c38';
    const prims = [{ a: [0, -0.1, 0], b: [0, 0.9, 0], r: [0.85, 0.34], k: 0.2, c }];
    for (let i = 0; i < 4; i++) {
      const x = rr(r, -0.4, 0.4), z = rr(r, -0.4, 0.4);
      prims.push({ a: [x, 0.3, z], b: [x * 1.25, rr(r, 1.1, 2.4), z * 1.25], r: [0.28, 0.07], k: 0.12, c });
    }
    return skin(prims, 0.11);
  };
  P.mesh('mound', mound(4), soil);

  P.forest('acacia', { species: 'acacia', h: 8, w: 1.15 });
  P.forest('acacia2', { species: 'acacia', h: 5.5, w: 1.05, tint: '#e8e4c0' });
  P.forest('fever', { species: 'acacia', h: 11, w: 0.85, tint: '#e2f0a0' });
  P.forest('fig', { species: 'broad', h: 6, w: 1.25, tint: '#b8c890' });
  P.forest('sausage', { species: 'broad', h: 10, w: 1.1, tint: '#c8d098' });
  P.forest('thorn', { species: 'bush', h: 1.7, tint: '#c4b888' });
  P.tuft('grass', { clump: 'tussock', h: 0.55, w: 1, tint: '#ecd08c' });
  P.tuft('tall', { clump: 'tussock', h: 0.95, w: 0.95, tint: '#dcba72' });
  P.tuft('reed', { clump: 'rice', h: 1.5, w: 0.6, tint: '#b8c470' });

  const board = boardMaker(kit);
  const gateSign = board(['SERENGETI', 'KARIBU · NATIONAL PARK'], { w: 3.2, h: 1.3, bg: '#4a3420', fg: '#f2e2bc', lit: 0.08 });
  P.add('safari', (b) => safariCar(b, kit.rng(3)));
  P.lod('boma', (b) => bomaHouse(b, kit.rng(5)), (b) => prism(b, [[-1.5, -0.3], [-1.45, 1.2], [0, 1.8], [1.45, 1.2], [1.5, -0.3]], -2.3, 2.3, 'plaster#7c5e46'));
  P.add('fence', (b) => thornFence(b, kit.rng(9)));
  P.add('shuka', (b) => shukaLine(b, kit.rng(11)));
  P.add('gate', (b) => parkGate(b, gateSign, kit.rng(13)));
  P.add('boom', (b) => barrier(b));
  P.add('dead', (b) => deadTree(b, kit.rng(17)));
  P.add('tent', (b) => safariTent(b));
  P.add('camp', (b) => campSet(b, kit.rng(19)));
  P.add('branch', (b) => {
    // the low limb of a sausage tree with its hanging fruit, where a leopard lies
    tube(b, [V(0, -0.2, 0), V(0.1, 1.8, 0), V(0, 3.0, 0)], 0.42, 0.3, 'bark#8a7a66', 9);
    tube(b, [V(0, 2.5, 0), V(1.4, 3.05, 0.1), V(3.3, 3.1, 0.2)], 0.24, 0.13, 'bark#8a7a66', 8);
    tube(b, [V(0, 3.0, 0), V(-0.9, 4.6, 0.3), V(-1.4, 5.8, 0.2)], 0.2, 0.08, 'bark#8a7a66', 6);
    tube(b, [V(0, 3.0, 0), V(0.6, 4.8, -0.4), V(1.5, 5.9, -0.6)], 0.2, 0.08, 'bark#8a7a66', 6);
    for (const [x, y] of [[0.9, 2.8], [2.1, 2.95], [2.9, 2.96], [-0.5, 3.9]]) {
      b.beam(V(x, y, 0.28), V(x, y - 0.6, 0.3), 0.012, 'wood#5a4a30');
      limb(b, V(x, y - 0.55, 0.3), V(x, y - 1.05, 0.3), 0.075, 0.09, 'bark#a8906a', 7);
    }
  });
  await kit.breathe();

  const top = (name) => parts[`sv_${name}`].geometry.boundingBox.max.y;
  // a kopje: a knot of huge rounded boulders with figs in the cracks; returns the flat tops
  const kopje = (f, s0, d0, size, seed) => {
    const r = rng(seed), tops = [];
    const side = Math.sign(d0);
    const at = (ds, dd, name, sx, sy, sz, lift = 0) => {
      const s = s0 + ds * size, d = d0 + dd * size * side, y = f.groundY(s, d) + lift * size;
      f.put(`sv_${name}`, s, d, { y, rot: r() * TAU, scale: [sx * size, sy * size, sz * size] });
      return { s, d, y: y + sy * size * top(name) };
    };
    tops.push(at(0, 0, 'slab', 6.5, 5.6, 6, 0));
    tops.push(at(-7.5, -1.5, 'slab', 4.2, 3.4, 4.5));
    at(6, 1.5, 'rock0', 4.6, 5.8, 4);
    at(8.5, -2.5, 'rock1', 3, 3, 3.4);
    at(-2, 5, 'rock2', 5, 4.2, 4.4);
    at(3, -5.5, 'rock1', 2.6, 2.2, 2.4);
    at(-11, 2, 'rock0', 2.4, 2.6, 2.2);
    at(10, 4, 'rock2', 2.2, 1.8, 2);
    for (let i = 0; i < 12; i++) at(rr(r, -14, 14), rr(r, -8, 7), `rock${i % 3}`, rr(r, 0.5, 1.4), rr(r, 0.5, 1.2), rr(r, 0.5, 1.4));
    f.put('sv_fig', s0 + 4 * size, d0 + 5 * size * side, { y: f.groundY(s0, d0), scale: size * 1.3 });
    f.put('sv_fig', s0 - 5 * size, d0 + 2 * size * side, { y: f.groundY(s0, d0) + 2.5 * size, scale: size * 0.7 });
    for (let i = 0; i < 16; i++) {
      const s = s0 + rr(r, -15, 15) * size, d = d0 + rr(r, -9, 9) * size * side;
      f.put('sv_thorn', s, d, { y: f.groundY(s, d) - 0.2, rot: r() * TAU, scale: rr(r, 0.6, 1.4) });
    }
    return tops;
  };

  const herdList = (f, s0, s1, d0, d1, n, rot, scale = [0.88, 1.08]) => Array.from({ length: n }, () => ({
    s: rr(f.rnd, s0, s1), d: rr(f.rnd, d0, d1), rot: rot + rr(f.rnd, -0.14, 0.14), scale: rr(f.rnd, ...scale), phase: rr(f.rnd, -6, 6),
  }));
  const still = (f, name, s, d, o = {}) => f.put(`sv_${name}`, s, d, { rot: f.rnd() * TAU, ...o });

  const events = {
    boma: (f, q) => {
      // houses in a ring behind the thorn fence, the cattle gate towards the road
      const side = q.side, cs = f.at + 20, cd = side * 31, R = 17;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.45, s = cs + Math.cos(a) * 10, d = cd + Math.sin(a) * 10;
        f.put('sv_boma', s, d, { rot: Math.atan2(-(Math.sin(a)), Math.cos(a)), scale: rr(f.rnd, 0.85, 1.05) });
      }
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * TAU, s = cs + Math.cos(a) * R, d = cd + Math.sin(a) * R;
        if (Math.sin(a) * side < -0.93) continue;
        f.put('sv_fence', s, d, { rot: a + Math.PI, scale: [1, rr(f.rnd, 0.85, 1.25), 1] });
      }
      f.put('sv_shuka', f.at - 2, side * 11.5, { face: 'road' });
      f.put('sv_acacia', f.at + 48, side * 24, { scale: 0.95 });
    },
    gate: (f) => {
      f.put('sv_gate', f.at + 12, -13, { face: 'road' });
      f.put('sv_boom', f.at + 2, -(f.half + 0.7), { face: 'driver' });
      f.put('sv_boom', f.at + 2, f.half + 0.7, { face: 'driver' });
      f.put('sv_safari', f.at + 26, -7.6, { face: 'along' });
      // Naabi: a granite hill behind the post
      kopje(f, f.at + 60, -38, 1.35, 91);
      kopje(f, f.at + 30, -62, 1.8, 92);
      f.put('sv_acacia', f.at - 8, -15);
      f.put('sv_acacia2', f.at + 34, 13);
    },
    migration: (f, q) => {
      const side = q.side, near = q.near ?? 11;
      const nearList = herdList(f, f.at - 25, f.at + 85, side * near, side * (near + 26), q.count ?? 46, 0);
      // columns heading the same way, nose to tail
      for (let i = 0; i < nearList.length; i++) { const lane = i % 4; nearList[i].d = side * (near + lane * 6 + rr(f.rnd, -1.6, 1.6)); }
      for (let i = 0; i < 70; i++) still(f, 'gnuStand', f.at + rr(f.rnd, -60, 130), side * rr(f.rnd, near + 28, near + 120), { rot: rr(f.rnd, -0.4, 0.4), scale: rr(f.rnd, 0.85, 1.05) });
      return column(f, parts, 'sv_gnu', nearList, { speed: 1.25, loop: 90 });
    },
    gazelle: (f, q) => {
      for (let i = 0; i < 24; i++) still(f, 'gazelle', f.at + rr(f.rnd, -10, 40), q.side * rr(f.rnd, 7.5, 30), { rot: rr(f.rnd, -1.2, 1.2) + (i % 3 ? 0 : 3), scale: rr(f.rnd, 0.8, 1.1) });
    },
    ostrich: (f, q) => {
      const list = [0, 1, 2].map((i) => ({ s: f.at + i * 9, d: q.side * (12 + i * 5), rot: rr(f.rnd, -0.6, 0.6), scale: i ? 0.93 : 1.05, phase: i * 7 }));
      return column(f, parts, 'sv_ostrich', list, { speed: 1.0, loop: 40 });
    },
    mongoose: (f, q) => {
      const d = q.side * 9.5, y = f.groundY(f.at, d);
      f.put('sv_mound', f.at, d, { y: y - 0.1, scale: 1.25 });
      for (const [ds, dd, h] of [[0.3, 0.3, 1.5], [-0.8, -0.5, 0.65], [0.9, -0.9, 0.35], [-1.6, 0.4, 0], [1.5, 0.6, 0]]) {
        f.put('sv_mongoose', f.at + ds, d + dd * q.side, { y: y + h - 0.02, rot: Math.PI / 2 * -q.side + rr(f.rnd, -0.8, 0.8), scale: 1.2 });
      }
      for (let i = 0; i < 4; i++) f.put('sv_mound', f.at + rr(f.rnd, 14, 50), q.side * rr(f.rnd, 14, 40), { scale: rr(f.rnd, 0.6, 1.2), rot: f.rnd() * 6 });
    },
    pride: (f, q) => {
      // a pride lying up in the shade of one great acacia, the safari cars drawn up to watch
      const side = q.side, d = side * 14;
      f.put('sv_acacia', f.at + 8, side * 17, { scale: 1.35 });
      const spots2 = [['lionM', 4, 13.4, -1.3], ['lionF', 8, 12, -1.9], ['lionF', 10.5, 13, -0.6], ['lionF', 6, 16, 2.5], ['lionF', 12, 15, -2.4]];
      for (const [n, ds, dd, turn] of spots2) f.put(`sv_${n}`, f.at + ds, side * dd, { rot: turn * side, scale: 1.05 });
      f.put('sv_safari', f.at - 9, side * 7.2, { rot: -side * 0.5 });
      f.put('sv_safari', f.at + 24, side * 7.8, { rot: Math.PI + side * 0.6 });
    },
    vulture: (f, q) => {
      const d = q.side * 12, y = f.groundY(f.at, d);
      f.put('sv_dead', f.at, d, { y, scale: 1.2 });
      for (const [x, h, z] of [[1.6, 4.9, 0.4], [-1.5, 5.2, -0.2], [0.3, 3.85, 0.1], [-0.5, 5.6, 1.2], [0.9, 5.4, -1.2]]) {
        f.put('sv_vulture', f.at - z, d + x, { y: y + h, rot: rr(f.rnd, -3, 3), scale: 1.1 });
      }
      for (let i = 0; i < 3; i++) still(f, 'vulture', f.at + 5 + i * 1.3, d - q.side * (2 + i), { scale: 1.1 });
    },
    lionwalk: (f) => {
      const list = [0, 1, 2].map((i) => ({ s: f.at + 8 + i * 4.5, d: 6.2 + i * 1.1, rot: 0, scale: 1.02 - i * 0.08, phase: i * 1.7 }));
      return column(f, parts, 'sv_lioness', list, { speed: 0.9, loop: 46 });
    },
    hippo: (f, q) => {
      // a pod wallowing: backs and ears just above the water
      const list = [];
      for (let i = 0; i < (q.count ?? 9); i++) {
        const s = f.at + rr(f.rnd, -6, 34), d = svMid(s) + rr(f.rnd, -0.6, 0.6) * svHalf(s);
        const deep = i % 4 === 0 ? 0.62 : rr(f.rnd, 0.76, 0.94);
        list.push({ part: 'sv_hippo', s, d, y: f.level - deep, rot: f.rnd() * TAU, scale: rr(f.rnd, 0.75, 1.1), step: bob(0.05, 0.5, i * 2) });
      }
      const out = svMid(f.at + 40) - svHalf(f.at + 40) - 2.5;
      f.put('sv_hippo', f.at + 40, out, { y: f.groundY(f.at + 40, out) - 0.15, rot: 2.4 });
      return movers(f, parts, list);
    },
    croc: (f) => {
      for (let i = 0; i < 4; i++) {
        const s = f.at + i * 7 + rr(f.rnd, -2, 2);
        let d = 8;
        while (d < svMid(s) && f.groundY(s, d) > f.level + 0.35) d += 0.5;
        f.put('sv_croc', s, d - 0.8, { y: Math.max(f.level - 0.02, f.groundY(s, d - 0.8) - 0.04), rot: rr(f.rnd, -0.5, 0.5) + (i % 2 ? Math.PI : -1.2), scale: rr(f.rnd, 1.1, 1.6) });
      }
      for (let i = 0; i < 6; i++) { const s = f.at + rr(f.rnd, 0, 30); f.put('sv_pebble', s, svMid(s) - svHalf(s) - rr(f.rnd, 0.5, 3), { scale: rr(f.rnd, 0.3, 0.9), rot: f.rnd() * 6 }); }
    },
    leopard: (f, q) => {
      const d = q.side * 11, y = f.groundY(f.at, d), rot = q.side > 0 ? Math.PI : 0;
      f.put('sv_branch', f.at, d, { y, rot });
      f.put('sv_leopard', f.at, d + (q.side > 0 ? -2.1 : 2.1), { y: y + 3.14, rot: Math.PI / 2, scale: 0.82 });
      f.put('sv_sausage', f.at + 1.5, d + q.side * 1.5, { y: y + 1.2, scale: 0.9 });
    },
    kopje: (f, q) => {
      const tops = kopje(f, f.at + 14, q.side * q.d, q.size ?? 1, 40 + f.at);
      const face = -q.side * Math.PI / 2;
      f.put('sv_lionM', tops[0].s - 1, tops[0].d, { y: tops[0].y - 0.12, rot: face + 0.5, scale: 1.45 });
      f.put('sv_lionF', tops[0].s + 3, tops[0].d + q.side, { y: tops[0].y - 0.2, rot: face - 0.7, scale: 1.25 });
      f.put('sv_lionF', tops[1].s, tops[1].d, { y: tops[1].y - 0.12, rot: face + 2.2, scale: 1.25 });
    },
    camp: (f, q) => {
      const side = q.side, fire = [];
      for (const [ds, dd] of [[0, 19], [13, 23], [27, 18]]) f.put('sv_tent', f.at + ds, side * dd, { face: 'road', rot: rr(f.rnd, -0.3, 0.3) });
      f.put('sv_camp', f.at + 8, side * 12.5, { face: 'road' });
      f.put('sv_camp', f.at + 30, side * 11, { face: 'road', rot: 0.6 });
      for (const [ds, dd] of [[8, 12.5], [30, 11]]) fire.push(smoke(f, f.at + ds, side * dd, f.groundY(f.at + ds, side * dd) + 0.7, { count: 22, size: [0.2, 2.4] }));
      f.put('sv_safari', f.at - 8, side * 10, { face: 'along', rot: 0.4 });
      f.put('sv_acacia', f.at + 20, side * 29, { scale: 1.1 });
      f.put('sv_acacia2', f.at - 14, side * 16);
      return { update: ({ t }) => fire.forEach((p) => p.set(t)) };
    },
  };

  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    if (id === 'river') {
      // reeds crowding both banks, yellow fever trees leaning over them, sandbars of pale stones
      for (let i = 0; i < 46; i++) {
        const s = f.s0 + f.rnd() * 80, bank = i % 2 ? 1 : -1, d = svMid(s) + bank * (svHalf(s) + rr(f.rnd, -0.6, 2.4));
        if (f.free(s, d, 0.6)) f.put('sv_reed', s, d, { y: Math.max(f.level - 0.1, f.groundY(s, d) - 0.1), rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.35) });
      }
      for (let i = 0; i < 7; i++) {
        const s = f.s0 + f.rnd() * 80, bank = i % 3 ? 1 : -1, d = svMid(s) + bank * (svHalf(s) + rr(f.rnd, 3.5, 9));
        if (f.free(s, d, 2)) f.put(`sv_${i % 2 ? 'rock' : 'pebble'}${i % 2 ? '1' : ''}`, s, d, { y: f.groundY(s, d) - 0.2, rot: f.rnd() * 6, scale: rr(f.rnd, 0.25, 0.8) });
      }
    }
    // scattered stones and termite towers on the plains
    for (let i = 0; i < 9; i++) {
      const side = f.rnd() < 0.5 ? -1 : 1, s = f.s0 + f.rnd() * 80, d = side * (f.half + 1 + f.rnd() * f.rnd() * 25);
      if (f.free(s, d, 0.5) && f.groundY(s, d) > f.level + 0.4) f.put('sv_pebble', s, d, { scale: 0.08 + f.rnd() * f.rnd() * 0.45, rot: f.rnd() * 6 });
    }
    if (id !== 'river' && id !== 'maasai' && f.rnd() < 0.45) {
      const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * rr(f.rnd, 16, 70);
      if (f.free(s, d, 3)) f.put('sv_mound', s, d, { scale: rr(f.rnd, 0.5, 1.1), rot: f.rnd() * 6 });
    }
    // the herds that fill the plains to the horizon
    if (id === 'plains' || id === 'camp') {
      for (let h = 0; h < 3; h++) {
        const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * rr(f.rnd, 70, 210), rot = rr(f.rnd, -0.5, 0.5);
        for (let i = 0; i < 9; i++) f.put('sv_gnuFar', s + rr(f.rnd, -16, 16), d + rr(f.rnd, -12, 12), { rot: rot + rr(f.rnd, -0.2, 0.2), scale: rr(f.rnd, 0.8, 1.05) });
      }
    }
    // far kopjes standing on the horizon
    if (f.k % 7 === 3) {
      const side = f.k % 2 ? 1 : -1, s = f.s0 + 40, d = side * rr(f.rnd, 140, 210);
      for (let i = 0; i < 6; i++) f.put(`sv_rock${i % 3}`, s + rr(f.rnd, -14, 14), d + rr(f.rnd, -10, 10), { rot: f.rnd() * 6, scale: rr(f.rnd, 3, 8) });
      f.put('sv_fig', s + 6, d, { scale: 1.4 });
    }
  };

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // flat country: only long low swells and a far escarpment in the haze
      b.range({ r0: 1000, r1: 1600, na: 420, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * Math.max(0, 14 + 46 * b.fbm(x / 520, z / 520)) },
        { rock: '#8a7650', veg: '#7a6a38', vegLine: 500, vegAmt: 1, haze: 0.45, bump: 0.6, mist: 0.2 }, -22);
      b.range({ r0: 2100, r1: 3000, na: 420, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.35) * Math.max(8, 55 + 130 * b.fbm(x / 1100 + 4, z / 1100)) },
        { rock: '#6a6a72', veg: '#5a6048', vegLine: 300, vegAmt: 0.8, haze: 0.72, bump: 0.4 }, -30);
    },
  };
}

const svFlat = sides(flat({ drop: 0.5, rough: 1.3, scale: 90 }));
// the Seronera winds: the middle of its bed and half its width, metres right of the road
const svMid = (s) => 31 + 6 * Math.sin(s / 67) + 5 * fbm(s / 41);
const svHalf = (s) => 9 + 3 * fbm(s / 53 + 5);
const svRiver = (s, a, ry, level) => {
  const off = Math.abs(a - svMid(s)), half = svHalf(s) + 1.2 * fbm(s / 11, a / 9);
  if (off < half) return level - 0.35 - 1.5 * (1 - (off / half) ** 2);
  if (off < half + 6) return lerp(level - 0.35, ry - 0.45, smooth(half, half + 6, off));
  return ry - 0.45 + 0.6 * fbm(s / 30, a / 30);
};
const svRoll = sides(hills({ amp: 7, from: 90, reach: 160, scale: 210, rise: 2 }));
const SV_GOLD = { verge: ['soil', [1.3, 1.0, 0.74]], land: ['meadow', [1.75, 1.5, 0.72]], rock: { above: 30, tint: [1, 0.9, 0.8] } };

const SERENGETI = {
  id: 'tz-serengeti', country: 'Tanzania', name: 'Serengeti', flag: '🇹🇿', continent: 'africa',
  blurb: 'Đồng cỏ vàng, rừng keo ô dù, đoàn linh dương đầu bò di cư và sư tử trên mỏm đá',
  leftHand: true, kind: ['savanna', 'wildlife'], season: 'summer',
  road: { lanes: 2, laneWidth: 2.8, shoulder: 0.3, surface: 'dirt', tint: '#e0b898', markings: { centre: 'none', edge: 'none' }, bend: 0.35, height: (s) => 3.4 + 0.7 * Math.sin(s / 260) - 1.7 * smooth(3450, 3800, s) * (1 - smooth(4650, 5000, s)) },
  water: { level: 0, color: '#6a5a38', mix: 0.75, waves: 0.12 },
  times: { dawn: 4, sunset: 4, day: 3, night: 1 },
  weather: { clear: 7, overcast: 1.5, rain: 0.4, fog: 0.4 },
  air: { tint: '#e6c998', mix: 0.14, near: 240, far: 1500 },
  life: [],
  traffic: { density: 0.14, mix: { pickup: 1 }, local: [{ id: 'safari', part: 'sv_safari', kmh: 42, share: 3, lane: 'road', reason: 'Xe địa hình mở nóc là xe chở khách xem thú ở Serengeti' }] },
  people: { density: 0.06, dress: ['shuka đỏ kẻ ô của người Maasai', 'vòng cổ hạt cườm', 'đồ kaki của hướng dẫn viên'], activities: ['chăn bò', 'đi bộ với gậy', 'ngắm thú bằng ống nhòm', 'nhóm lửa trại'] },
  signs: { style: 'vienna', name: 'SERENGETI', alt: 'Hifadhi ya Taifa', board: { bg: '#4a3420', fg: '#f2e2bc' } },
  authentic: {
    boma: 'Làng boma của người Maasai: nhà thấp trát bùn và phân bò, vây rào gai quanh đàn gia súc, trên đường từ Ngorongoro vào Serengeti',
    animals: 'Voi, hươu cao cổ, ngựa vằn và bò u của người Maasai đều sống ở vùng này',
    gate: 'Trạm kiểm lâm Naabi Hill dưới chân đồi đá là cửa vào công viên từ phía đông nam',
    migration: 'Hơn một triệu linh dương đầu bò cùng ngựa vằn di cư qua Serengeti, tháng 6 đi qua vùng trung và tây',
    gazelle: 'Linh dương Thomson là loài phổ biến nhất trên đồng cỏ thấp',
    ostrich: 'Đà điểu Masai sống trên đồng cỏ Serengeti',
    mongoose: 'Cầy mangut lùn làm tổ trong gò mối đất đỏ',
    balloons: 'Bay khinh khí cầu lúc bình minh trên Serengeti là chuyến đi có thật hằng ngày',
    pride: 'Sư tử Serengeti nằm nghỉ dưới bóng keo ô dù, xe khách dừng lại ngắm',
    vulture: 'Kền kền đậu trên cây khô chờ sau cuộc săn',
    lionwalk: 'Sư tử cái hay đi dọc mép đường đất vì dễ đi',
    hippo: 'Các vũng hà mã trên sông Seronera và Grumeti',
    croc: 'Cá sấu sông Nile ở sông Grumeti đón mùa di cư',
    leopard: 'Thung lũng Seronera nổi tiếng vì báo hoa mai nằm trên cành cây xúc xích',
    birds: 'Cò và hạc kiếm ăn ven sông Seronera',
    kopje: 'Các kopje, mỏm đá hoa cương giữa đồng cỏ, là chỗ sư tử nằm canh',
    camp: 'Trại lều safari trong công viên, đốt lửa lúc chiều tối',
  },
  route: {
    length: 6500, limit: 50, blend: 140,
    segments: [
      { at: 0, id: 'maasai', name: 'Vùng đất Maasai', terrain: svRoll, ground: { ...SV_GOLD, land: ['meadow', [1.5, 1.35, 0.7]] }, plants: [
        { kind: 'sv_grass', per100: 180, d: [3.6, 24], bias: 1.2 }, { kind: 'sv_acacia', per100: 1.2, d: [42, 140] }, { kind: 'sv_acacia2', per100: 0.8, d: [12, 60] }, { kind: 'sv_thorn', per100: 5, d: [6, 60] },
      ] },
      { at: 900, id: 'plains', name: 'Đồng cỏ vô tận', terrain: svFlat, ground: SV_GOLD, plants: [
        { kind: 'sv_grass', per100: 300, d: [3.3, 30], bias: 1.25 }, { kind: 'sv_tall', per100: 40, d: [5, 40] }, { kind: 'sv_acacia', per100: 0.25, d: [60, 200] }, { kind: 'sv_thorn', per100: 1.2, d: [8, 70] },
      ] },
      { at: 2450, id: 'woodland', name: 'Rừng keo ô dù Seronera', terrain: svRoll, ground: { ...SV_GOLD, land: ['meadow', [1.55, 1.42, 0.68]] }, plants: [
        { kind: 'sv_grass', per100: 200, d: [3.4, 16] }, { kind: 'sv_tall', per100: 20, d: [6, 45] }, { kind: 'sv_acacia', per100: 3.6, d: [11, 120], bias: 1.2 }, { kind: 'sv_acacia2', per100: 3.5, d: [9, 90] }, { kind: 'sv_thorn', per100: 8, d: [5, 60] },
      ] },
      { at: 3600, id: 'river', name: 'Sông Seronera', terrain: sides(flat({ drop: 0.4, rough: 0.8 }), svRiver), ground: { verge: ['soil', [1.1, 0.95, 0.72]], land: ['meadow', [1.05, 1.08, 0.64]], shore: ['soil', [0.9, 0.76, 0.56]] }, plants: [
        { kind: 'sv_grass', per100: 90, d: [3.4, 12] }, { kind: 'sv_fever', per100: 3, d: [8, 12], side: 'right' }, { kind: 'sv_fever', per100: 9, d: [52, 90], side: 'right' }, { kind: 'sv_acacia', per100: 3, d: [12, 80], side: 'left' },
        { kind: 'sv_thorn', per100: 6, d: [6, 18] },
      ] },
      { at: 4750, id: 'kopje', name: 'Những mỏm đá kopje', terrain: svRoll, ground: SV_GOLD, plants: [
        { kind: 'sv_grass', per100: 230, d: [3.4, 16] }, { kind: 'sv_tall', per100: 16, d: [5, 36] }, { kind: 'sv_acacia', per100: 1.4, d: [45, 140] }, { kind: 'sv_acacia2', per100: 1, d: [14, 70] }, { kind: 'sv_thorn', per100: 5, d: [6, 50] },
      ] },
      { at: 5850, id: 'camp', name: 'Trại lều giữa thảo nguyên', terrain: svFlat, ground: SV_GOLD, plants: [
        { kind: 'sv_grass', per100: 230, d: [3.4, 16] }, { kind: 'sv_acacia', per100: 2, d: [34, 130] }, { kind: 'sv_thorn', per100: 3, d: [8, 60] },
      ] },
    ],
    events: [
      { at: 120, span: 50, kind: 'boma', name: 'Làng boma Maasai', params: { side: -1 }, clear: [-52, -8] },
      { at: 330, span: 60, kind: 'animals', name: 'Đàn bò u của người Maasai', params: { species: 'zebu', d: 13, count: 12 }, clear: [8, 34] },
      { at: 560, span: 50, kind: 'boma', name: 'Làng boma', params: { side: 1 }, clear: [8, 52] },
      { at: 760, span: 50, kind: 'animals', name: 'Đàn dê', params: { species: 'goat', d: -11, count: 14 }, clear: [-30, -7] },
      { at: 990, span: 40, kind: 'gate', name: 'Trạm kiểm lâm Naabi Hill', clear: [[-30, -4], [8, 15]], lead: 900, trail: 200 },
      { at: 1200, span: 80, kind: 'migration', name: 'Đoàn linh dương đầu bò di cư', params: { side: 1 }, clear: [8, 45], lead: 650 },
      { at: 1420, span: 60, kind: 'animals', name: 'Đàn ngựa vằn', params: { species: 'zebra', d: -13, count: 14 }, clear: [-34, -8] },
      { at: 1620, span: 40, kind: 'gazelle', name: 'Linh dương Thomson', params: { side: 1 }, clear: [6, 30] },
      { at: 1800, span: 80, kind: 'migration', name: 'Cuộc đại di cư', params: { side: -1, near: 8, count: 60 }, clear: [-42, -5], lead: 650 },
      { at: 2000, span: 40, kind: 'ostrich', name: 'Đà điểu Masai', params: { side: 1 }, clear: [8, 30] },
      { at: 2150, span: 40, kind: 'balloons', name: 'Khinh khí cầu lúc bình minh', params: { count: 4, d: -120 } },
      { at: 2300, span: 60, kind: 'migration', name: 'Đàn di cư băng qua đồng', params: { side: 1, near: 14, count: 36 }, clear: [10, 46], lead: 650 },
      { at: 2520, span: 60, kind: 'animals', name: 'Hươu cao cổ', params: { species: 'giraffe', d: -16, count: 6 }, clear: [-38, -9] },
      { at: 2720, span: 40, kind: 'mongoose', name: 'Cầy mangut trên gò mối', params: { side: 1 }, clear: [6, 16] },
      { at: 2900, span: 60, kind: 'animals', name: 'Đàn voi', params: { species: 'elephant', d: 17, count: 7 }, clear: [9, 40] },
      { at: 3100, span: 40, kind: 'pride', name: 'Đàn sư tử dưới bóng keo', params: { side: -1 }, clear: [-28, -5] },
      { at: 3310, span: 60, kind: 'animals', name: 'Hươu cao cổ ăn lá keo', params: { species: 'giraffe', d: 14, count: 5 }, clear: [8, 34] },
      { at: 3500, span: 20, kind: 'vulture', name: 'Kền kền trên cây khô', params: { side: -1 }, clear: [-18, -6] },
      { at: 3720, span: 40, kind: 'birds', name: 'Đàn cò bên sông', params: { species: 'stork', d: 26, count: 14 } },
      { at: 3900, span: 40, kind: 'hippo', name: 'Vũng hà mã', clear: [12, 44], lead: 600 },
      { at: 4120, span: 30, kind: 'croc', name: 'Cá sấu sông Nile phơi nắng', clear: [9, 24] },
      { at: 4320, span: 40, kind: 'animals', name: 'Voi xuống sông uống nước', params: { species: 'elephant', d: -15, count: 5 }, clear: [-36, -8] },
      { at: 4500, span: 30, kind: 'leopard', name: 'Báo hoa mai trên cành', params: { side: 1 }, clear: [6, 18] },
      { at: 4700, span: 30, kind: 'hippo', name: 'Hà mã ngâm mình', params: { count: 6 }, clear: [12, 44] },
      { at: 4920, span: 40, kind: 'kopje', name: 'Kopje Sư Tử', params: { side: -1, d: 30, size: 1.15 }, clear: [-52, -10], lead: 1000, trail: 220 },
      { at: 5130, span: 30, kind: 'lionwalk', name: 'Sư tử cái đi bên đường', clear: [4, 11] },
      { at: 5330, span: 40, kind: 'kopje', name: 'Mỏm đá hoa cương', params: { side: 1, d: 28, size: 0.9 }, clear: [9, 46], lead: 1000, trail: 220 },
      { at: 5540, span: 60, kind: 'animals', name: 'Đàn ngựa vằn', params: { species: 'zebra', d: -12, count: 12 }, clear: [-30, -8] },
      { at: 5730, span: 40, kind: 'kopje', name: 'Kopje lớn', params: { side: -1, d: 46, size: 1.6 }, clear: [-80, -16], lead: 1100, trail: 250 },
      { at: 5960, span: 80, kind: 'migration', name: 'Đàn di cư trong nắng chiều', params: { side: 1, near: 12, count: 34 }, clear: [8, 44], lead: 650 },
      { at: 6180, span: 45, kind: 'camp', name: 'Trại lều safari', params: { side: -1 }, clear: [-34, -6] },
      { at: 6380, span: 40, kind: 'animals', name: 'Hươu cao cổ lúc hoàng hôn', params: { species: 'giraffe', d: 15, count: 4 }, clear: [8, 34] },
    ],
  },
  init: serengetiInit,
};

