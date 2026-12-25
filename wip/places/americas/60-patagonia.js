
/* =====================================================================================
   PATAGONIA, ARGENTINA, in autumn. Route 40 across the steppe with its guanacos and rheas, a sheep
   estancia behind its poplar windbreak, the village of El Chaltén under the granite towers of Fitz
   Roy, the red and gold lenga woods, and the blue wall of the Perito Moreno glacier.
   ===================================================================================== */

// the sheep station's long shed and house: corrugated iron walls, red tin roofs
function arShed(b, kit, i) {
  const rnd = kit.rng(1000 + i), w = [16, 10, 8][i], d = [8, 7, 6][i], H = [3.2, 3.4, 2.8][i];
  const wall = ['metal#c8c4b8', 'plaster#f0ebe0', 'metal#8a9a98'][i], roof = ['metal#a8382a', 'metal#b03a28', 'metal#4a6a58'][i];
  b.box(-w / 2, -3, -d / 2, w / 2, H, d / 2, wall, { top: false });
  if (i !== 1) for (let x = -w / 2 + 0.2; x < w / 2; x += 0.45) b.box(x, 0.1, d / 2 - 0.02, x + 0.1, H - 0.05, d / 2 + 0.05, pick(rnd, [wall, 'metal#b4b0a4', 'metal#989488']));
  b.gable(0, H, 0, w, d, 1.7, roof, { over: 0.5, wall });
  for (let x = -w / 2 + 0.2; x < w / 2; x += 0.6) for (const s of [-1, 1]) b.beam(V(x, H + 1.74, 0), V(x, H - 0.02, s * (d / 2 + 0.5)), 0.05, roof);
  if (i === 0) {
    for (const x of [-4.5, 3.5]) b.quad(V(x - 1.2, 0, d / 2 + 0.07), V(x + 1.2, 0, d / 2 + 0.07), V(x + 1.2, 2.3, d / 2 + 0.07), V(x - 1.2, 2.3, d / 2 + 0.07), 'wood#6a4a34');
    b.box(-1, H + 1.5, -0.8, 1, H + 2.4, 0.8, wall); b.gable(0, H + 2.4, 0, 2, 1.6, 0.6, roof, { over: 0.2, wall });
  } else {
    for (const x of [-w / 4 - 0.6, w / 4]) b.quad(V(x - 0.5, 1.0, d / 2 + 0.07), V(x + 0.7, 1.0, d / 2 + 0.07), V(x + 0.7, 2.2, d / 2 + 0.07), V(x - 0.5, 2.2, d / 2 + 0.07), 'window');
    b.quad(V(-0.5, 0, d / 2 + 0.08), V(0.5, 0, d / 2 + 0.08), V(0.5, 2.15, d / 2 + 0.08), V(-0.5, 2.15, d / 2 + 0.08), 'door#2a5a4a');
    b.box(w / 2 - 1.6, H, -0.8, w / 2 - 1, H + 2.6, -0.2, 'brick#a86a50');
  }
}
// post and wire fence of the steppe, 8 m
function arFence(b) {
  for (let x = -4; x < 4; x += 2) b.beam(V(x, -0.3, 0), V(x + 0.02, 1.1, 0), 0.09, 'wood#8a7a66');
  for (const y of [0.35, 0.6, 0.85, 1.05]) b.beam(V(-4.02, y, 0), V(4.02, y, 0), 0.014, 'metal#6a6a68');
}
// split log sheep pens, 4 m square
function arPen(b) {
  for (let a = 0; a < 4; a++) {
    if (a === 0) continue;
    b.at(0, 0, 0, (a * Math.PI) / 2, () => {
      for (const x of [-4, -2, 0, 2, 4]) b.beam(V(x, -0.2, 4), V(x, 1.15, 4), 0.11, 'wood#9a8670');
      for (const y of [0.35, 0.7, 1.05]) b.beam(V(-4, y, 4), V(4, y, 4), 0.08, 'wood#a8947c');
    });
  }
}
// the windmill water pump of the estancias
function arMill(b) {
  const steel = 'metal#8a8e8a';
  for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) b.beam(V(x, -0.3, z), V(x * 0.18, 8, z * 0.18), 0.09, steel);
  for (let y = 1.2; y < 7.5; y += 1.6) { const k = 1.3 * (1 - (y / 8) * 0.82); for (const [p, q] of [[[-k, -k], [k, k]], [[k, -k], [-k, k]], [[-k, -k], [k, -k]], [[-k, k], [k, k]]]) b.beam(V(p[0], y, p[1]), V(q[0], y + 0.2, q[1]), 0.035, steel); }
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * TAU, c = a + 0.24;
    b.quad(V(Math.cos(a) * 0.45, 8 + Math.sin(a) * 0.45, 0.45), V(Math.cos(c) * 0.45, 8 + Math.sin(c) * 0.45, 0.45), V(Math.cos(c) * 1.6, 8 + Math.sin(c) * 1.6, 0.55), V(Math.cos(a) * 1.6, 8 + Math.sin(a) * 1.6, 0.55), 'metal#b8bcb8', { double: true });
  }
  b.beam(V(0, 8, 0.4), V(0, 8, -2), 0.08, steel);
  b.quad(V(0, 7.6, -2.6), V(0, 8.4, -2.6), V(0, 8.2, -1.6), V(0, 7.8, -1.6), 'metal#a8382a', { double: true });
  b.cyl(2.8, -0.2, 0, 1.3, 1.3, 1.0, 'metal#7a8280', { seg: 14 });
}
// Chaltén houses: small steep-roofed timber and tin, painted brightly
function arHouse(b, kit, i) {
  const rnd = kit.rng(1020 + i), w = 6 + (i % 3), d = 6, H = i % 2 ? 4.2 : 3;
  const wall = ['wood#a86a3a', 'metal#3a6a8a', 'plaster#e8c060', 'wood#6a4630', 'metal#b8433a', 'plaster#e8e4d8'][i];
  const roof = ['metal#b03a28', 'metal#9aa0a4', 'metal#3a5a48', 'metal#9a3428', 'metal#c8c8c4', 'metal#2a5a78'][i];
  b.box(-w / 2 - 0.1, -3, -d / 2 - 0.1, w / 2 + 0.1, 0.5, d / 2 + 0.1, 'rubble#8a8076');
  b.box(-w / 2, 0.5, -d / 2, w / 2, H, d / 2, wall, { top: false });
  for (let y = 0.7; y < H - 0.1; y += 0.28) b.box(-w / 2 - 0.02, y, d / 2 - 0.02, w / 2 + 0.02, y + 0.05, d / 2 + 0.04, wall);
  b.at(0, 0, 0, i % 2 ? Math.PI / 2 : 0, () => b.gable(0, H, 0, i % 2 ? d : w, i % 2 ? w : d, 2.4, roof, { over: 0.45, wall }));
  for (const x of [-w / 2 + 0.7, w / 2 - 1.9]) {
    b.box(x - 0.1, 1.15, d / 2, x + 1.3, 2.35, d / 2 + 0.07, 'paint#f4f0e4');
    b.quad(V(x, 1.25, d / 2 + 0.08), V(x + 1.2, 1.25, d / 2 + 0.08), V(x + 1.2, 2.25, d / 2 + 0.08), V(x, 2.25, d / 2 + 0.08), 'window');
  }
  b.quad(V(-0.45, 0.1, d / 2 + 0.09), V(0.45, 0.1, d / 2 + 0.09), V(0.45, 2.2, d / 2 + 0.09), V(-0.45, 2.2, d / 2 + 0.09), pick(rnd, ['door#2a5a4a', 'door#7a3a22', 'door#d8a030']));
  if (i % 2) b.quad(V(-0.6, H + 0.4, d / 2 + 0.04), V(0.6, H + 0.4, d / 2 + 0.04), V(0.6, H + 1.4, d / 2 + 0.04), V(-0.6, H + 1.4, d / 2 + 0.04), 'window');
  b.cyl(w / 4, H + 0.6, -1, 0.13, 0.13, 2.4, 'metal#3a3c40', { seg: 8 });
  for (let k = 0; k < 24; k++) limb(b, V(-w / 2 - 0.55, 0.12 + Math.floor(k / 6) * 0.15, -1.2 + (k % 6) * 0.17), V(-w / 2 - 0.05, 0.12 + Math.floor(k / 6) * 0.15, -1.2 + (k % 6) * 0.17), 0.07, 0.07, 'bark#8a6244', 5);
}
// a lesser rhea (choique)
function arRhea(b, pose) {
  const m = 'fabric#8a7a66', leg = 'paint#a89878';
  for (const s of [-1, 1]) {
    tube(b, [V(s * 0.12, 0, 0.06 * s), V(s * 0.11, 0.3, -0.08), V(s * 0.1, 0.62, 0.02)], 0.025, 0.055, leg, 6);
  }
  ball(b, 0, 0.82, 0, 0.3, m, { seg: 11, steps: 7, sy: 0.85 });
  ball(b, 0, 0.82, -0.22, 0.22, 'fabric#b0a088', { seg: 9, steps: 6 });
  const head = pose ? V(0, 0.45, 0.72) : V(0, 1.45, 0.42);
  tube(b, [V(0, 0.95, 0.2), V(0, pose ? 0.82 : 1.15, pose ? 0.55 : 0.42), head], 0.07, 0.035, m, 7);
  ball(b, head.x, head.y, head.z + 0.03, 0.06, m, { seg: 8, steps: 5 });
  tube(b, [head.clone().add(V(0, -0.01, 0.07)), head.clone().add(V(0, -0.04, 0.16))], 0.025, 0.01, 'paint#4a3c30', 5);
}
// an expedition truck camper, common on Route 40; front = -z
function arCamper(b, body) {
  const paint = { l: 'paint', c: body, rough: 0.4, metal: 0.2 }, glass = { l: 'glass', c: '#4a6a80', metal: 0.6 };
  loft(b, [[-2.6, 0.85, 0.6, 1.1], [-2.3, 0.95, 0.55, 1.3], [-1.6, 0.95, 0.55, 1.36]], paint, { round: 0.14 });
  loft(b, [[-1.75, 0.9, 1.3, 1.4], [-1.25, 0.9, 1.3, 2.05], [-0.4, 0.9, 1.3, 2.05]], glass, { round: 0.1 });
  loft(b, [[-1.35, 0.93, 2.02, 2.1], [-0.4, 0.93, 2.02, 2.14]], paint, { round: 0.08 });
  b.box(-0.96, 0.6, -1.6, 0.96, 1.32, 2.6, paint, { bottom: true });
  b.box(-1.04, 1.32, -0.3, 1.04, 2.75, 2.7, 'paint#e8e4da', { bottom: true });
  for (const s of [-1, 1]) {
    b.box(s * 1.045 - 0.006, 1.85, 0.3, s * 1.045 + 0.006, 2.35, 1.3, glass);
    for (const z of [-1.75, 1.6]) wheel(b, s * 0.93, 0.48, z, 0.48, 0.34, { tyre: 'paint#1c1c1e' });
    ball(b, s * 0.65, 0.9, -2.58, 0.11, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 8, steps: 4 });
    b.box(s * 0.8 - 0.1, 0.8, 2.6, s * 0.8 + 0.1, 1.15, 2.63, { l: 'glass', c: '#c81a12', glow: 1.3 });
  }
  for (const x of [-0.8, 0.8]) b.beam(V(x, 2.82, -0.2), V(x, 2.82, 2.6), 0.05, 'metal#3a3c40');
  wheel(b, 0, 1.6, 2.75, 0.42, 0.001, { tyre: 'paint#1c1c1e' });
  b.box(-0.7, 2.76, 0.4, 0.0, 3.05, 1.4, 'fabric#8a7a52');
}

// The front of the Perito Moreno glacier: a wall of blue ice pinnacles rising from the lake.
// x runs along the face, the face looks toward +z, the glacier runs back toward -z.
function arGlacier(seed, L, H) {
  const nx = 260, rows = [[0, -1.5], [0.04, 0.15], [0, 0.34], [-2, 0.55], [-1.5, 0.74], [-4, 0.9], [-7, 1.0]];
  const pos = [], col = [], idx = [], c = new THREE.Color();
  const top = (i) => H * (0.58 + 0.42 * Math.pow(ridged(i * 0.085 + seed, 0.5), 1.4) + 0.14 * noise(i * 0.5 + seed, 2));
  const back = [[-18, 1.04], [-40, 0.96], [-90, 1.12], [-190, 1.35], [-330, 1.75]];
  const all = rows.map(([z, k], j) => ({ z, k, j })).concat(back.map(([z, k], j) => ({ z, k, j: rows.length + j })));
  all.forEach(({ z, k, j }) => {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, x = (u - 0.5) * L;
      const fr = 9 * fbm(u * 26 + seed, j * 0.23) + 3.5 * (ridged(i * 0.21, j * 0.11 + seed) - 0.5) * 2;
      const ht = top(i + (j > 6 ? j * 37 : 0));
      const end = smooth(0, 0.07, u) * smooth(0, 0.07, 1 - u);
      pos.push(x + 1.5 * fbm(u * 60, j), k < 0 ? k : ht * k * end + (j > 8 ? 4 * noise(i * 0.3, j) : 0), z + (j < 7 ? fr : fr * 0.4));
      const groove = ridged(i * 0.21, j * 0.11 + seed);
      c.set('#e6f1f8');
      if (j < 7) {
        c.lerp(new THREE.Color('#3f9ac8'), clamp01((0.62 - groove) * 2.4) * (1 - k * 0.45));
        if (k < 0.2) c.lerp(new THREE.Color('#2f86b4'), 0.5);
        if (hash(i * 3.1 + j) > 0.9) c.lerp(new THREE.Color('#9ab0b8'), 0.6);
      } else if (groove < 0.4) c.lerp(new THREE.Color('#8ac0d8'), 0.6);
      col.push(c.r, c.g, c.b);
    }
  });
  for (let j = 0; j < all.length - 1; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, d = a + nx + 1;
    idx.push(a, a + 1, d, a + 1, d + 1, d);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const flatG = g.toNonIndexed(); // facets: ice breaks in planes
  g.dispose();
  flatG.computeVertexNormals();
  return flatG;
}

// Fitz Roy and its neighbour needles: broken granite towers
function arSpire(THREE_, x, z, h, rx, rz, seed, lean = 0) {
  const na = 26, nr = 34, pos = [], idx = [];
  for (let j = 0; j <= nr; j++) {
    const t = j / nr;
    for (let i = 0; i <= na; i++) {
      const a = ((i % na) / na) * TAU;
      const taper = t < 0.3 ? 1.9 - t * 3 : 1 - 0.9 * Math.pow((t - 0.3) / 0.7, 1.8);
      const k = taper * (1 + 0.24 * fbm(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2 + t * 4) + 0.12 * fbm((i % na) * 1.7 + seed, j * 0.35) + 0.2 * (ridged(a * 2.6 + seed, t * 0.8) - 0.5)) * (j === nr ? 0.04 : 1); // cracks and buttresses run up the faces
      pos.push(x + Math.cos(a) * rx * k + lean * t * rx, t * h * (1 + (j >= nr - 2 ? 0.05 * noise(i * 3.3, seed) : 0)), z + Math.sin(a) * rz * k);
    }
  }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, c = a + na + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE_.BufferGeometry();
  g.setAttribute('position', new THREE_.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const out = g.toNonIndexed();
  out.computeVertexNormals();
  return out;
}

// streaks of darker rock and ledges of snow (or bare rock on the ice) painted into a far silhouette
function weather(g, streak, ledge, above) {
  const p = g.attributes.position, c = g.attributes.color;
  if (!c) return g;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + streak * fbm((x + z) / 13, y / 90) + 0.12 * fbm(x / 6, y / 7);
    const snowy = above && y > above && noise((x + z) / 24, y / 11) > ledge;
    const rocky = !above && noise((x + z) / 30, y / 16) > 0.68;
    for (let j = 0; j < 3; j++) {
      const v = c.getComponent(i, j) * k;
      c.setComponent(i, j, snowy ? 0.82 + 0.06 * j : rocky ? v * 0.55 : v);
    }
  }
  return g;
}

function patagoniaInit(assets, kit) {
  const parts = {};
  const S = (t, o = {}) => kit.sign({ w: 3.4, h: 0.7, lines: [{ t, size: 0.38 }], bg: '#5a3a22', fg: '#f4e8c8', border: '#f4e8c8', wear: 1, ...o });
  const signs = {
    r40: S('RUTA 40', { w: 2.4, bg: '#f4f2ea', fg: '#14161a', border: '#14161a' }),
    estancia: S('ESTANCIA LA SOLEDAD', { w: 4.4 }),
    chalten: S('EL CHALTÉN · CAPITAL DEL TREKKING', { w: 6 }),
    cerveza: S('CERVECERÍA ARTESANAL', { w: 4, bg: '#2a3a2a', lit: 0.6 }),
    hostel: S('HOSTERÍA · HOSTEL', { w: 3.6, bg: '#1f4a6a', lit: 0.5 }),
    asado: S('PARRILLA · CORDERO PATAGÓNICO', { w: 5, bg: '#7a2018', lit: 0.5 }),
    glaciar: S('GLACIAR PERITO MORENO', { w: 4.6 }),
  };
  for (let i = 0; i < 3; i++) parts[`ar_shed${i}`] = kit.make((b) => arShed(b, kit, i));
  for (let i = 0; i < 6; i++) parts[`ar_casa${i}`] = kit.make((b) => arHouse(b, kit, i));
  parts.ar_fence = kit.make(arFence);
  parts.ar_pen = kit.make(arPen);
  parts.ar_mill = kit.make(arMill);
  parts.ar_rheaA = kit.make((b) => arRhea(b, false));
  parts.ar_rheaB = kit.make((b) => arRhea(b, true));
  parts.ar_camperA = kit.make((b) => arCamper(b, '#c87a22'));
  parts.ar_camperB = kit.make((b) => arCamper(b, '#3a6a5a'));
  parts.ar_berg = kit.make((b) => { // floating ice
    const rnd = kit.rng(1040);
    for (let k = 0; k < 7; k++) b.dome((rnd() - 0.5) * 5, -0.3, (rnd() - 0.5) * 3, 0.6 + rnd() * 1.5, pick(rnd, [{ l: 'paint', c: '#e8f4fa', rough: 0.2 }, { l: 'paint', c: '#9ad0e8', rough: 0.12 }, { l: 'paint', c: '#c4e4f2', rough: 0.15 }]), { h: 0.5 + rnd() * 1.8, seg: 6, steps: 2 });
  });
  grow(parts, kit, 'ar_poplar', { species: 'poplar', h: 15, w: 0.9 });
  grow(parts, kit, 'ar_willow', { species: 'willow', h: 7 });
  tuft(parts, kit, 'ar_coiron', 'tussock', 0.6, 0.85, '#f0cc70');
  tuft(parts, kit, 'ar_coiron2', 'tussock', 0.42, 0.65, '#d8b868');
  tuft(parts, kit, 'ar_neneo', 'grass_a', 0.4, 1.0, '#a8a860');
  tuft(parts, kit, 'ar_calafate', 'grass_a', 0.9, 1.0, '#c88038');

  const sign = (f, region, width, s, d) => f.build((b) => { for (const x of [-width / 2 + 0.2, width / 2 - 0.2]) b.beam(V(x, 0, 0), V(x, 1.9, 0), 0.11, 'wood#6a4a2e'); b.sign(region, 0, 1.7, 0.09, { width }); }, s, d, { face: 'driver' });
  const events = {
    r40(f) {
      sign(f, signs.r40, 2.4, f.at, f.half + 2.2);
      for (let i = -3; i < 4; i++) f.put('ar_fence', f.at + i * 8, f.half + 6, { rot: f.heading(f.at) + Math.PI / 2 });
    },
    rheas(f) {
      for (let i = 0; i < 9; i++) {
        const s = f.at + f.rnd() * f.span, d = -(f.half + 7 + f.rnd() * 18);
        f.put(i % 3 ? 'ar_rheaA' : 'ar_rheaB', s, d, { rot: f.rnd() * 6.28, scale: 0.9 + f.rnd() * 0.25 });
      }
    },
    mill(f) {
      f.build(arMill, f.at, -(f.half + 14), { rot: 0.5 });
      for (let i = 0; i < 3; i++) f.put('ar_willow', f.at - 6 + i * 6, -(f.half + 22), {});
    },
    estancia(f) {
      sign(f, signs.estancia, 4.4, f.at - 40, f.half + 3.6);
      f.build((b) => arShed(b, kit, 0), f.at + 8, f.half + 22, { face: 'road' });
      f.build((b) => arShed(b, kit, 1), f.at - 18, f.half + 18, { face: 'road' });
      for (let i = 0; i < 20; i++) f.put('ar_poplar', f.at - 34 + i * 3.6, f.half + 34 + (i % 2) * 1.6, { scale: 0.85 + f.rnd() * 0.3 });
      for (let i = -5; i <= 5; i++) f.put('ar_fence', f.at + i * 8, f.half + 6, { rot: f.heading(f.at) + Math.PI / 2 });
    },
    shearing(f) {
      f.put('ar_pen', f.at, f.half + 11, {});
      f.put('ar_pen', f.at + 9, f.half + 11, {});
      f.build((b) => {
        const rnd = kit.rng(1050);
        for (let k = 0; k < 16; k++) { // penned sheep, seen close
          const x = -3 + (k % 6) * 1.2 + rnd() * 0.3 + (k > 11 ? 8 : 0), z = -2.5 + Math.floor((k % 12) / 6) * 2.2 + rnd();
          ball(b, x, 0.62, z, 0.34, 'fabric#e8e0cc', { seg: 9, steps: 6, sy: 0.85 });
          ball(b, x + 0.24, 0.66, z, 0.26, 'fabric#e8e0cc', { seg: 8, steps: 5 });
          ball(b, x + 0.52, 0.82, z, 0.13, 'fabric#4a4038', { seg: 7, steps: 5 });
          for (const [p, q] of [[-0.18, -0.15], [-0.18, 0.15], [0.3, -0.15], [0.3, 0.15]]) b.beam(V(x + p, 0, z + q), V(x + p, 0.4, z + q), 0.07, 'fabric#4a4038');
        }
        for (let k = 0; k < 10; k++) ball(b, 6.5 + (k % 4) * 0.5, 0.2 + Math.floor(k / 4) * 0.3, 2.6, 0.3, 'fabric#f0e8d4', { seg: 8, steps: 5, sy: 0.75 });
      }, f.at, f.half + 11);
    },
    gauchos(f) {
      // saddled criollo horses at the hitching rail
      for (let i = 0; i < 3; i++) f.build((b) => {
        donkey(b, { coat: ['#7a3a1c', '#2a1c14', '#b89466'][i], horse: true });
        b.box(-0.3, 1.1, -0.35, 0.3, 1.24, 0.25, 'fabric#e8e0c8');
      }, f.at + i * 3, f.half + 4.6, { rot: f.heading(f.at) + Math.PI / 2 + 0.2 * (i - 1), scale: 1.2 });
      f.build((b) => { for (const x of [-4.5, 0, 4.5]) b.beam(V(x, 0, 0), V(x, 1.2, 0), 0.12, 'wood#6a4a2e'); b.beam(V(-4.8, 1.1, 0), V(4.8, 1.1, 0), 0.1, 'wood#7a5a3a'); }, f.at + 3, f.half + 3.4, { face: 'road' });
    },
    asado(f) {
      // lamb on iron crosses around a wood fire
      f.build((b) => {
        const rnd = kit.rng(1060);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + 0.6, x = Math.cos(a) * 1.25, z = Math.sin(a) * 1.25;
          const top = V(x * 0.55, 1.5, z * 0.55), side = V(-Math.sin(a), 0, Math.cos(a));
          b.beam(V(x, 0, z), top, 0.05, 'metal#2a2a2a');
          for (const q of [0.55, 0.85]) b.beam(V(x, 0, z).lerp(top, q).addScaledVector(side, -0.35), V(x, 0, z).lerp(top, q).addScaledVector(side, 0.35), 0.04, 'metal#2a2a2a');
          limb(b, V(x, 0, z).lerp(top, 0.45), V(x, 0, z).lerp(top, 0.92), 0.2, 0.14, 'paint#8a3a18', 7);
        }
        for (let k = 0; k < 7; k++) { const a = rnd() * TAU; limb(b, V(Math.cos(a) * 0.45, 0.03, Math.sin(a) * 0.45), V(0, 0.25, 0), 0.06, 0.05, 'bark#3a2a20', 5); }
        for (let k = 0; k < 9; k++) { const a = rnd() * TAU; b.blade(V(Math.cos(a) * 0.18, 0.1, Math.sin(a) * 0.18), V(-Math.cos(a) * 0.18, 0.1, -Math.sin(a) * 0.18), V((rnd() - 0.5) * 0.2, 0.45 + rnd() * 0.45, 0), { l: 'paint', c: '#ffa020', glow: 2.8, glowColor: '#ff7a18' }); }
        for (const x of [-2.6, 3.6]) for (const z of [-1.8, 1.4]) b.beam(V(x, 0, z), V(x, 2.6, z), 0.12, 'wood#6a4a2e');
        b.sign(signs.asado, 0.5, 3.0, 1.45, { width: 4.6 });
      }, f.at, -(f.half + 6), { face: 'road' });
    },
    village(f) {
      sign(f, signs.chalten, 6, f.at, f.half + 4);
    },
    brewery(f) {
      f.build((b) => {
        arHouse(b, kit, 3);
        b.sign(signs.cerveza, 0, 2.75, 3.2, { width: 4 });
        for (let k = 0; k < 2; k++) cafeSet(b, -2 + k * 3.6, 0, 4.6, { top: 'wood#8a5a34', seat: 'wood#6a4426' });
        for (let k = 0; k < 5; k++) { b.cyl(4.4, k < 3 ? 0 : 0.8, 1 + (k % 3) * 0.7, 0.3, 0.3, 0.8, 'wood#7a5232', { seg: 10 }); }
      }, f.at, -(f.half + 8), { face: 'road' });
    },
    hostel(f) {
      f.build((b) => { arHouse(b, kit, 1); b.sign(signs.hostel, 0, 2.8, 3.2, { width: 3.6 }); }, f.at, f.half + 8, { face: 'road' });
    },
    trek(f) {
      // trailhead: wooden map board and resting packs
      f.build((b) => {
        for (const x of [-1.2, 1.2]) b.beam(V(x, 0, 0), V(x, 2.2, 0), 0.12, 'wood#6a4a2e');
        b.box(-1.35, 0.9, -0.05, 1.35, 1.95, 0.05, 'wood#5a3a22', { bottom: true });
        b.quad(V(-1.2, 1.0, 0.06), V(1.2, 1.0, 0.06), V(1.2, 1.85, 0.06), V(-1.2, 1.85, 0.06), 'paint#d8d4b0');
        for (let k = 0; k < 14; k++) b.beam(V(-1 + k * 0.15, 1.3 + 0.25 * noise(k * 0.7, 3), 0.075), V(-0.85 + k * 0.15, 1.3 + 0.25 * noise((k + 1) * 0.7, 3), 0.075), 0.02, 'paint#c8301e');
        b.gable(0, 2.2, 0, 2.9, 0.6, 0.3, 'wood#6a4a2e', { over: 0.15, wall: 'wood#6a4a2e' });
        for (let k = 0; k < 3; k++) { const x = 2 + k * 0.6; b.box(x, 0, -0.2, x + 0.4, 0.62, 0.15, `fabric${['#c8301e', '#1f6a9a', '#d8901a'][k]}`); ball(b, x + 0.2, 0.72, -0.02, 0.16, 'fabric#3a4a3a', { seg: 7, steps: 4 }); b.beam(V(x + 0.5, 0, 0.3), V(x + 0.45, 1.2, 0.1), 0.025, 'metal#a8acb0'); }
      }, f.at, -(f.half + 3.6), { face: 'road' });
    },
    bridge(f) {
      // a timber footbridge over a milky glacial stream beside the road
      f.build((b) => {
        for (let x = -7; x < 7; x += 0.5) { const y = 1.1 - (x * x) / 80; b.box(x, y, -0.9, x + 0.46, y + 0.1, 0.9, 'wood#9a7a56', { bottom: true }); }
        for (const z of [-0.85, 0.85]) for (let x = -7; x <= 7; x += 1.75) { const y = 1.15 - (x * x) / 80; b.beam(V(x, y, z), V(x, y + 0.95, z), 0.09, 'wood#7a5a3a'); if (x < 7) b.beam(V(x, y + 0.95, z), V(x + 1.75, 1.15 - ((x + 1.75) ** 2) / 80 + 0.95, z), 0.07, 'wood#8a6a46'); }
      }, f.at, f.half + 13, { rot: f.heading(f.at) });
    },
    bergs(f) {
      for (let i = 0; i < 30; i++) f.put('ar_berg', f.at + (f.rnd() - 0.5) * f.span, -(f.half + 18 + f.rnd() * 100), { y: f.level - 0.2, rot: f.rnd() * 6.28, scale: 0.4 + f.rnd() * f.rnd() * 2.2 });
    },
    glacier(f) {
      const mat = kit.own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.1, emissive: '#1c5a80', emissiveIntensity: 0.18 }));
      const geo = f.own(arGlacier(5, 620, 56));
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(f.pos(f.at, -(f.half + 135), f.level));
      m.rotation.y = f.heading(f.at) + Math.PI / 2; // the face looks across the lake at the road
      f.group.add(m);
      // slabs breaking from the face and the spray they raise
      const bits = [];
      const ice = kit.own(new THREE.MeshStandardMaterial({ color: '#cfe8f6', roughness: 0.2, flatShading: true }));
      const chunk = f.own(new THREE.IcosahedronGeometry(2.2, 0));
      for (let i = 0; i < 14; i++) { const c = new THREE.Mesh(chunk, ice); c.visible = false; f.group.add(c); bits.push(c); }
      const base = f.pos(f.at + 25, -(f.half + 126), f.level);
      return {
        update({ t }) {
          const u = (t % 14) / 3.2;
          bits.forEach((c, i) => {
            const k = u - i * 0.02;
            c.visible = k > 0 && k < 1.5;
            if (!c.visible) return;
            const fall = Math.min(1, k), h = 34 * (1 - fall * fall), sp = Math.max(0, k - 1);
            const a = hash(i * 7.3) * TAU;
            c.position.set(base.x + Math.cos(a) * (2 + i * 0.4 + sp * 22), base.y + h + hash(i) * 6 * (1 - fall) + Math.sin(sp * 6) * 4, base.z + Math.sin(a) * (2 + i * 0.4 + sp * 22));
            c.scale.setScalar(k < 1 ? 0.5 + hash(i * 3) * 1.2 : Math.max(0.05, (1.5 - k) * 1.6));
            c.rotation.set(t * 2 + i, t + i * 2, 0);
          });
        },
      };
    },
    walkway(f) {
      // the steel walkways and balconies facing the ice
      for (let k = -5; k <= 5; k++) {
        f.build((b) => {
          b.box(-4, -0.05, -1.2, 4, 0.06, 1.2, 'metal#6a7074', { bottom: true });
          for (let x = -4; x <= 4; x += 2) { b.beam(V(x, -3, -1.1), V(x, 0, -1.1), 0.1, 'metal#5a5e62'); b.beam(V(x, 0, -1.15), V(x, 1.1, -1.15), 0.06, 'metal#4a4e52'); }
          for (const y of [0.55, 1.1]) b.beam(V(-4, y, -1.15), V(4, y, -1.15), 0.06, 'metal#7a8084');
        }, f.at + k * 8, -(f.half + 7 + (Math.abs(k) % 2) * 1.2), { rot: f.heading(f.at + k * 8) + Math.PI / 2, y: f.roadY(f.at + k * 8) - 0.2 });
      }
      sign(f, signs.glaciar, 4.6, f.at - 50, f.half + 3.2);
    },
  };

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, rot = f.heading(s);
        if (id === 'estepa' || id === 'estancia') {
          for (const side of [-1, 1]) if (f.free(s, side * (h + 7.5), 0.5) && (id === 'estepa' || side < 0)) f.put('ar_fence', s, side * (h + 7.5), { rot: rot + Math.PI / 2 });
        } else if (id === 'chalten') {
          for (const side of [-1, 1]) {
            if (s % 16 < 8 && f.free(s, side * (h + 10), 4)) f.put(`ar_casa${Math.floor(hash(s * 0.31 + side * 4) * 6)}`, s + (hash(s) - 0.5) * 4, side * (h + 9 + hash(s * side) * 4), { face: 'road' });
            if (hash(s * 1.9 + side) > 0.55 && f.free(s, side * (h + 26), 4)) f.put(`ar_casa${Math.floor(hash(s * 0.91) * 6)}`, s, side * (h + 24 + hash(s * 3) * 22), { face: 'road', rot: (hash(s) - 0.5) * 0.8 });
          }
        }
      }
    },
    backdrop(b) {
      // bare steppe ranges and, behind them, the ice-capped Andes
      b.range({ r0: 950, r1: 1900, na: 340, nr: 30, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.35) * (20 + 90 * Math.max(0, b.ridged(x / 520, z / 520) - 0.3)) },
        { rock: '#8a7058', rock2: '#a89474', veg: '#8a7438', vegLine: 130, vegAmt: 0.8, strata: 0.4, haze: 0.4, bump: 0.7 }, -26);
      b.range({ r0: 2000, r1: 3200, na: 420, nr: 44, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (90 + 330 * Math.pow(Math.max(0, b.ridged(x / 640 + 7, z / 640) - 0.25), 1.2)) },
        { rock: '#5a5660', rock2: '#77727a', snowLine: 170, snowAmt: 1, streak: 1, haze: 0.45, bump: 1, ice: 0.5 }, -30);
      // Fitz Roy with Poincenot and the other needles, above El Chaltén
      const G = b.THREE, granite = new G.Color('#c4a08a'), snow = new G.Color('#eef2f8');
      const rock = [
        arSpire(G, 0, 0, 440, 95, 75, 1, 0.1), arSpire(G, -105, 25, 300, 55, 50, 2, -0.2), arSpire(G, -170, 35, 250, 30, 28, 3, -0.3),
        arSpire(G, 112, 10, 340, 46, 44, 4, 0.25), arSpire(G, 180, 30, 262, 34, 34, 5, 0.2), arSpire(G, 238, 40, 215, 26, 28, 6), arSpire(G, 55, 45, 300, 60, 40, 8),
      ].map((g) => weather(b.dress(g, granite, 0), 0.34, 0.66, 130));
      b.landmark(b.mergeGeometries(rock), -99, 1600, 0.24, -20);
      const white = [[-250, 70, 190, 120], [-80, 110, 150, 150], [90, 105, 165, 140], [270, 80, 150, 110], [0, 140, 105, 260]].map(([x, z, h, r], i) => weather(b.dress(arSpire(G, x, z, h, r, r * 0.6, 20 + i), snow, 0), 0.2, 0.3, 0));
      b.landmark(b.mergeGeometries(white), -99, 1600, 0.24, -30);
    },
  };
}

const AR_STEPPE = { land: ['soil', [1.3, 1.08, 0.72]], verge: ['soil', [1.18, 1.02, 0.8]], shore: ['sand', [1.0, 0.98, 0.9]], rock: { above: 30, tint: [1.0, 0.86, 0.68] } };
const AR_WOOD = { land: ['meadow', [1.25, 0.9, 0.45]], verge: ['soil', [1.05, 0.92, 0.76]], shore: ['sand', [0.9, 0.92, 0.94]], rock: { above: 24, tint: [0.84, 0.82, 0.84] }, forest: 1 };
const arPlain = hills({ amp: 6, from: 30, reach: 140, scale: 140, rise: 3 });
const arRise = hills({ amp: 20, from: 40, reach: 140, scale: 170, rise: 8 });
const arTownLand = flat({ drop: 0.1, rough: 0.6 });
const arFoot = hills({ amp: 22, from: 30, reach: 110, scale: 100, rise: 26 });
const arStream = river({ from: 18, width: 16, depth: 2, far: 18 });
const arLakeSide = lake({ from: 9, shore: 5, width: 330, depth: 8, far: 90, farScale: 110 });
const arHill = mountains({ height: 80, from: 26, reach: 200, scale: 130 });
const arLenga = (side, from = 7, k = 1) => [
  { kind: 'broad', per100: 14 * k, d: [from, 40], side, h: [4.5, 9], tint: '#ff7428' },
  { kind: 'broad', per100: 12 * k, d: [from + 2, 60], side, h: [5, 11], tint: '#ffbc30' },
  { kind: 'broad', per100: 6 * k, d: [from, 50], side, h: [3, 7], tint: '#e8442a' },
  { kind: 'ar_calafate', per100: 22 * k, d: [5, 12], side },
];

const PLACE_PATAGONIA = {
  id: 'ar-patagonia',
  country: 'Argentina', name: 'Patagonia · Ruta 40', flag: '🇦🇷', continent: 'south-america', leftHand: false,
  blurb: 'Thảo nguyên lộng gió của Ruta 40, đàn guanaco, tháp đá Fitz Roy, rừng lenga đỏ vàng và bức tường băng Perito Moreno',
  kind: ['desert', 'mountain', 'lake'],
  season: 'autumn',
  road: { lanes: 2, laneWidth: 3.5, shoulder: 0.8, surface: 'asphalt', tint: '#d0c8bc', bend: 0.45, height: (s) => 4.2 + 2.4 * Math.sin(s / 330) + 5 * smooth(1800, 2600, s) * (1 - smooth(4200, 4700, s)), markings: { centre: 'dashed-yellow', edge: 'white' } },
  water: { level: 0, color: '#4aa8b0', mix: 0.85, waves: 0.35 },
  times: { dawn: 4, day: 4, sunset: 4, night: 1 },
  weather: { clear: 6, overcast: 3, rain: 0.6, storm: 0.2, snow: 0.5, fog: 0.4 },
  air: { tint: '#c4d4e8', mix: 0.07, near: 400, far: 3000 },
  life: [],
  traffic: {
    density: 0.12,
    mix: { pickup: 2.5, suv: 1, sedan: 0.6, trailer: 0.6, moto: 0.7, bicycle: 0.3, bus: 0.4 },
    local: [
      { id: 'camper-cam', part: 'ar_camperA', kmh: 70, share: 1.2, reason: 'Xe phượt cắm trại của khách đi dọc Ruta 40' },
      { id: 'camper-xanh', part: 'ar_camperB', kmh: 65, share: 0.8, reason: 'Xe du lịch đường dài ở Patagonia' },
    ],
  },
  people: {
    density: 0.15,
    dress: ['boina (mũ nồi gaucho)', 'khăn quàng cổ', 'quần bombacha', 'ủng da', 'poncho len', 'áo gió chống lạnh', 'ba lô leo núi'],
    activities: ['cưỡi ngựa lùa cừu', 'uống trà mate', 'nướng cừu asado', 'đi bộ đường dài', 'chụp ảnh sông băng', 'đạp xe đường dài'],
  },
  signs: { style: 'vienna', name: 'RUTA 40', alt: 'Santa Cruz' },
  authentic: {
    r40: 'Quốc lộ 40 huyền thoại chạy dọc chân dãy Andes',
    animals: 'Guanaco hoang trên thảo nguyên, cừu và ngựa của estancia',
    rheas: 'Đà điểu choique (rhea nhỏ) của Patagonia',
    mill: 'Cối xay gió bơm nước cho gia súc',
    estancia: 'Estancia chăn cừu: nhà mái tôn đỏ sau hàng dương chắn gió',
    shearing: 'Mùa xén lông: cừu trong chuồng gỗ và bao len',
    gauchos: 'Ngựa criollo của gaucho buộc bên thanh gỗ',
    asado: 'Cordero al asador: cừu nướng trên giá sắt quanh bếp củi',
    village: 'Làng El Chaltén dưới chân Fitz Roy',
    brewery: 'Quán bia thủ công của dân leo núi',
    hostel: 'Nhà trọ cho khách đi bộ đường dài',
    trek: 'Điểm xuất phát đường mòn đi Laguna de los Tres',
    bridge: 'Cầu gỗ qua suối nước băng tan',
    bergs: 'Tảng băng trôi trên hồ Argentino',
    glacier: 'Sông băng Perito Moreno: vách băng cao hàng chục mét, từng khối đổ xuống hồ',
    walkway: 'Hệ thống lối đi bằng thép ngắm sông băng',
    birds: 'Thần ưng Andes và hồng hạc Chile ở các hồ Santa Cruz',
    waterfall: 'Thác Chorrillo del Salto gần El Chaltén',
  },
  route: {
    length: 6400, limit: 80,
    zones: [{ from: 0, limit: 90 }, { from: 2500, limit: 40 }, { from: 3450, limit: 70 }, { from: 5000, limit: 50 }],
    blend: 140,
    segments: [
      {
        at: 0, id: 'estepa', name: 'Thảo nguyên Ruta 40', terrain: sides(arPlain, arRise), ground: AR_STEPPE,
        plants: [
          { kind: 'ar_coiron', per100: 150, d: [6.5, 34] },
          { kind: 'ar_coiron2', per100: 110, d: [5.4, 60] },
          { kind: 'ar_neneo', per100: 26, d: [6, 30] },
          { kind: 'rock', per100: 4, d: [8, 50], h: [0.3, 1.2], tint: '#b09474' },
        ],
      },
      {
        at: 1400, id: 'estancia', name: 'Estancia chăn cừu', terrain: sides(arPlain), ground: AR_STEPPE,
        plants: [
          { kind: 'ar_coiron', per100: 110, d: [5.6, 50] },
          { kind: 'ar_neneo', per100: 20, d: [6, 30] },
          { kind: 'ar_poplar', every: 9, d: [62, 63], side: 'right', scale: [0.8, 1.1] },
          { kind: 'ar_poplar', per100: 4, d: [26, 60], side: 'left', scale: [0.7, 1.1] },
          { kind: 'ar_willow', per100: 2, d: [14, 30], side: 'left' },
        ],
      },
      {
        at: 2550, id: 'chalten', name: 'El Chaltén dưới Fitz Roy', terrain: sides(arTownLand, arFoot), ground: AR_STEPPE, verge: 1.4,
        plants: [
          { kind: 'ar_coiron', per100: 70, d: [5.6, 40] },
          { kind: 'ar_calafate', per100: 14, d: [6, 30] },
          { kind: 'broad', per100: 8, d: [18, 60], h: [4, 8], tint: '#e8961c' },
          { kind: 'ar_poplar', per100: 3, d: [20, 50], scale: [0.6, 0.9] },
        ],
      },
      {
        at: 3500, id: 'lenga', name: 'Rừng lenga mùa thu', terrain: sides(arStream, arFoot), ground: AR_WOOD,
        plants: [
          ...arLenga('right', 6.5, 1.5),
          ...arLenga('left', 6.5, 0.8),
          { kind: 'fir', per100: 8, d: [30, 110], h: [8, 15], tint: '#3a5438' },
          { kind: 'ar_coiron', per100: 40, d: [5.4, 16] },
          { kind: 'rock', per100: 8, d: [8, 40], h: [0.4, 1.6], tint: '#a8a49c' },
        ],
      },
      {
        at: 4950, id: 'glaciar', name: 'Sông băng Perito Moreno', terrain: sides(arLakeSide, arHill), ground: AR_WOOD,
        plants: [
          ...arLenga('right', 7, 1.2),
          { kind: 'fir', per100: 14, d: [24, 90], side: 'right', h: [8, 14], tint: '#35503a' },
          { kind: 'broad', per100: 3, d: [6, 7.5], side: 'left', h: [1.5, 3], tint: '#d8521c' },
          { kind: 'rock', per100: 24, d: [8, 14], side: 'left', h: [0.6, 2], tint: '#9a968e' },
        ],
      },
    ],
    events: [
      { at: 110, span: 30, kind: 'r40', name: 'Ruta 40' },
      { at: 330, span: 90, kind: 'animals', name: 'Đàn guanaco', params: { species: 'llama', d: 15, count: 11 }, clear: [9, 30] },
      { at: 600, span: 50, kind: 'rheas', name: 'Choique chạy trên đồng' },
      { at: 870, span: 12, kind: 'mill', name: 'Cối xay gió', clear: [-28, -8] },
      { at: 1100, kind: 'birds', name: 'Thần ưng Andes', params: { species: 'condor', d: -45, count: 3, height: 38 } },
      { at: 1290, span: 60, kind: 'animals', name: 'Guanaco bên đường', params: { species: 'llama', d: -12, count: 6 } },
      { at: 1540, span: 70, kind: 'estancia', name: 'Estancia La Soledad', clear: [6, 42], lead: 900 },
      { at: 1750, span: 16, kind: 'shearing', name: 'Chuồng xén lông cừu', clear: [5, 18] },
      { at: 1960, span: 80, kind: 'animals', name: 'Đàn cừu', params: { species: 'sheep', d: -16, count: 22 }, clear: [-32, -9] },
      { at: 2180, span: 10, kind: 'gauchos', name: 'Ngựa của gaucho', clear: [3, 8] },
      { at: 2390, span: 10, kind: 'asado', name: 'Cừu nướng kiểu Patagonia', clear: [-12, -3] },
      { at: 2600, span: 16, kind: 'village', name: 'Chào mừng tới El Chaltén', clear: [3, 8] },
      { at: 2850, span: 14, kind: 'brewery', name: 'Quán bia leo núi', clear: [-16, -4] },
      { at: 3080, span: 14, kind: 'hostel', name: 'Nhà trọ', clear: [5, 14] },
      { at: 3330, span: 10, kind: 'trek', name: 'Đầu đường mòn', clear: [-7, -3] },
      { at: 3600, span: 20, kind: 'bridge', name: 'Cầu gỗ', clear: [8, 20] },
      { at: 3880, span: 60, kind: 'animals', name: 'Ngựa trong rừng thu', params: { species: 'horse', d: 10, count: 5 }, clear: [8, 18] },
      { at: 4150, kind: 'waterfall', name: 'Chorrillo del Salto', params: { d: 40, height: 22, width: 7 }, clear: [8, 52] },
      { at: 4420, kind: 'birds', name: 'Hồng hạc trên hồ', params: { species: 'flamingo', d: -26, count: 12, height: 12 } },
      { at: 4640, span: 10, kind: 'trek', name: 'Lối đi ngắm núi', clear: [-7, -3] },
      { at: 4850, span: 20, kind: 'bridge', name: 'Cầu qua suối băng', clear: [8, 20] },
      { at: 5120, span: 220, kind: 'bergs', name: 'Băng trôi' },
      { at: 5400, span: 40, kind: 'glacier', name: 'Vách băng Perito Moreno', lead: 1500, trail: 500 },
      { at: 5620, span: 90, kind: 'walkway', name: 'Lối đi trên cao ngắm băng', clear: [-12, -5] },
      { at: 5900, span: 220, kind: 'bergs', name: 'Vịnh băng' },
      { at: 6120, kind: 'birds', name: 'Thần ưng trên sông băng', params: { species: 'condor', d: -60, count: 2, height: 45 } },
      { at: 6300, span: 30, kind: 'r40', name: 'Đường về' },
    ],
  },
  init: patagoniaInit,
};
