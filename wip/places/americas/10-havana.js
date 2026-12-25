
/* =====================================================================================
   LA HABANA, CUBA. East along the Malecón with the sea on the left, past the mouth of the bay and
   the Morro lighthouse, up the Paseo del Prado, by the Capitolio and into the old town.
   ===================================================================================== */
const HV_PASTEL = ['#e9a98c', '#7fc3bd', '#f0cf7a', '#a9c6df', '#eadfc4', '#d98f8f', '#a9cf9c', '#c9a6cf'];

// a lofted body: stations [z, half width, bottom, top], rounded in cross-section
function loft(b, stations, mat, { round = 0.16 } = {}) {
  const ring = ([z, w, y0, y1]) => {
    const r = Math.min(round, w * 0.5, (y1 - y0) * 0.45);
    const half = [[0, y0], [w - r, y0], [w - r * 0.25, y0 + r * 0.35], [w, y0 + r], [w, y1 - r], [w - r * 0.3, y1 - r * 0.3], [w - r, y1], [w * 0.4, y1 + r * 0.18], [0, y1 + r * 0.22]];
    return [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => V(x, y, z));
  };
  const rings = stations.map(ring), n = rings[0].length;
  const pos = [];
  const push = (a, c, d) => pos.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], c = rings[i + 1];
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      push(a[j], a[k], c[k]); push(a[j], c[k], c[j]);
    }
  }
  for (const [end, dir] of [[0, -1], [rings.length - 1, 1]]) {
    const r = rings[end], mid = V(0, (stations[end][2] + stations[end][3]) / 2, stations[end][0]);
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      if (dir < 0) push(mid, r[k], r[j]); else push(mid, r[j], r[k]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  b.mesh(g, mat);
  g.dispose();
}

// An American sedan of the 1950s, the Cuban "almendrón": rounded body, chrome grille and bumpers,
// tail fins, white-wall tyres, often two-tone. Front = -z. `open` = convertible with the hood down.
function classicCar(b, { body = '#3fb8b0', second = '#f2efe4', open = false, fins = 0.28, seats = '#e8e0d0' } = {}) {
  const paint = { l: 'paint', c: body, rough: 0.22, metal: 0.35 };
  const two = { l: 'paint', c: second, rough: 0.25, metal: 0.25 };
  const chrome = { l: 'metal', c: '#e4e8ec', rough: 0.16, metal: 0.95 };
  const glass = { l: 'glass', c: '#6d8496', rough: 0.05, metal: 0.6 };
  // main body with long bonnet and boot
  loft(b, [[-2.55, 0.7, 0.5, 0.82], [-2.42, 0.9, 0.42, 0.96], [-1.8, 0.97, 0.38, 1.03], [-0.85, 0.97, 0.36, 1.02], [0.0, 0.98, 0.36, 0.98], [1.05, 0.98, 0.36, 1.02], [1.9, 0.96, 0.4, 1.0], [2.45, 0.88, 0.48, 0.9], [2.55, 0.74, 0.55, 0.82]], paint);
  // rounded front wings with the headlamps
  for (const s of [-1, 1]) {
    tube(b, [V(s * 0.76, 0.9, -2.45), V(s * 0.8, 0.97, -1.7), V(s * 0.82, 0.94, -0.8)], 0.19, 0.09, paint, 9);
    ball(b, s * 0.74, 0.86, -2.48, 0.13, { l: 'glass', c: '#fff6da', glow: 2.0, glowColor: '#fff0c8' }, { seg: 10, steps: 6 });
    // fins and tail lamps
    for (let i = 0; i < 6; i++) {
      const z0 = 1.2 + i * 0.23, z1 = z0 + 0.23, h0 = fins * Math.pow(i / 6, 1.6), h1 = fins * Math.pow((i + 1) / 6, 1.6);
      b.quad(V(s * 0.93, 0.94, z0), V(s * 0.93, 0.94, z1), V(s * 0.9, 1.0 + h1, z1), V(s * 0.9, 1.0 + h0, z0), two, { double: true });
      b.beam(V(s * 0.9, 1.0 + h0, z0), V(s * 0.9, 1.0 + h1, z1), 0.035, chrome);
    }
    ball(b, s * 0.86, 0.98, 2.52, 0.09, { l: 'glass', c: '#c81a12', glow: 1.4, glowColor: '#ff2a18' }, { seg: 8, steps: 4 });
    // chrome side spear and two-tone flash
    b.box(s * 0.975 - 0.012, 0.74, -1.9, s * 0.975 + 0.012, 0.79, 2.3, chrome);
    b.box(s * 0.972 - 0.008, 0.6, 0.3, s * 0.972 + 0.008, 0.74, 2.3, two);
    // wheel arches and wheels
    for (const z of [-1.68, 1.55]) {
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI, a1 = ((i + 1) / 8) * Math.PI;
        const p = V(s * 0.99, 0.36 + Math.sin(a0) * 0.45, z + Math.cos(a0) * 0.45), q = V(s * 0.99, 0.36 + Math.sin(a1) * 0.45, z + Math.cos(a1) * 0.45);
        b.blade(V(s * 0.985, 0.36, z), p, q, 'paint#0c0c0e');
        b.beam(p, q, 0.03, chrome);
      }
      wheel(b, s * 0.93, 0.34, z, 0.34, 0.2, { white: true, hub: 'metal#dfe4ea' });
    }
    b.box(s * 0.99 - 0.02, 0.98, -0.45, s * 0.99 + 0.02, 1.0, -0.1, chrome); // door handle line
    b.beam(V(s * 0.93, 1.05, -0.75), V(s * 1.08, 1.12, -0.72), 0.02, chrome); // mirror stalk
    ball(b, s * 1.1, 1.14, -0.72, 0.055, chrome, { seg: 7, steps: 4 });
  }
  // grille, bumpers, plate
  b.box(-0.55, 0.55, -2.6, 0.55, 0.8, -2.54, 'metal#2a2c30');
  for (let i = 0; i < 9; i++) b.box(-0.52 + i * 0.13 - 0.012, 0.56, -2.625, -0.52 + i * 0.13 + 0.012, 0.79, -2.6, chrome);
  b.box(-0.58, 0.8, -2.63, 0.58, 0.83, -2.55, chrome);
  for (const z of [-2.64, 2.6]) {
    tube(b, [V(-0.95, 0.47, z * 0.95), V(-0.7, 0.46, z), V(0.7, 0.46, z), V(0.95, 0.47, z * 0.95)], 0.08, 0.08, chrome, 8);
    for (const x of [-0.4, 0.4]) ball(b, x, 0.47, z + Math.sign(z) * 0.06, 0.085, chrome, { seg: 8, steps: 4 });
  }
  b.box(-0.2, 0.58, 2.56, 0.2, 0.72, 2.585, 'paint#e8d860');
  // windscreen
  const ws = open ? 1.38 : 1.52;
  b.quad(V(-0.83, 1.02, -0.78), V(0.83, 1.02, -0.78), V(0.74, ws, -0.45), V(-0.74, ws, -0.45), glass, { double: true });
  for (const s of [-1, 1]) b.beam(V(s * 0.84, 1.02, -0.79), V(s * 0.75, ws, -0.45), 0.045, chrome);
  b.beam(V(-0.75, ws, -0.45), V(0.75, ws, -0.45), 0.045, chrome);
  if (open) {
    for (const z of [0.05, 0.95]) {
      b.box(-0.78, 0.72, z - 0.25, 0.78, 1.04, z + 0.2, `fabric${seats}`);
      b.box(-0.78, 1.0, z + 0.14, 0.78, 1.3, z + 0.3, `fabric${seats}`);
    }
    tube(b, [V(-0.86, 1.04, 1.35), V(-0.6, 1.13, 1.55), V(0.6, 1.13, 1.55), V(0.86, 1.04, 1.35)], 0.13, 0.13, `fabric${second}`, 8);
    const wheelAt = V(-0.42, 1.05, -0.4);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, c = ((i + 1) / 12) * TAU;
      b.beam(wheelAt.clone().add(V(Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0)), wheelAt.clone().add(V(Math.cos(c) * 0.19, Math.sin(c) * 0.19, 0)), 0.03, 'paint#e8e0d0');
    }
  } else {
    // side glass, pillars and a rounded roof
    for (const s of [-1, 1]) {
      b.quad(V(s * 0.86, 1.02, -0.74), V(s * 0.86, 1.02, 1.28), V(s * 0.76, 1.48, 0.95), V(s * 0.76, 1.5, -0.42), glass, { double: true });
      for (const [z0, z1] of [[0.18, 0.2], [1.3, 0.96]]) b.beam(V(s * 0.865, 1.02, z0), V(s * 0.765, 1.49, z1), 0.08, paint);
      b.beam(V(s * 0.87, 1.02, -0.74), V(s * 0.87, 1.02, 1.3), 0.035, chrome);
    }
    b.quad(V(0.82, 1.0, 1.42), V(-0.82, 1.0, 1.42), V(-0.72, 1.46, 0.98), V(0.72, 1.46, 0.98), glass, { double: true });
    loft(b, [[-0.5, 0.7, 1.46, 1.52], [-0.3, 0.77, 1.47, 1.6], [0.3, 0.78, 1.47, 1.63], [0.85, 0.77, 1.46, 1.59], [1.05, 0.7, 1.44, 1.5]], two, { round: 0.1 });
  }
}

// the egg-shaped yellow "coco taxi" of Havana, three wheels
function cocoTaxi(b) {
  const yellow = { l: 'paint', c: '#f5c115', rough: 0.3, metal: 0.2 };
  const seg = 16;
  // shell: a sphere open towards the front above the waist
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < seg; i++) {
      const P = (ii, jj) => {
        const a = (ii / seg) * TAU, e = -0.55 + (jj / 8) * 1.95;
        return V(Math.sin(a) * Math.cos(e) * 0.82, 1.12 + Math.sin(e) * 0.92, 0.2 + Math.cos(a) * Math.cos(e) * 0.95);
      };
      const a = ((i + 0.5) / seg) * TAU, open = Math.cos(a) < -0.45 && j > 2 && j < 7;
      if (!open) b.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), yellow, { double: true });
    }
  }
  b.box(-0.55, 0.62, 0.15, 0.55, 0.78, 0.7, 'fabric#1c1c1e');
  b.box(-0.55, 0.75, 0.66, 0.55, 1.25, 0.8, 'fabric#1c1c1e');
  b.box(-0.22, 0.7, -0.55, 0.22, 0.8, -0.2, 'fabric#1c1c1e');
  tube(b, [V(0, 0.3, -1.05), V(0, 0.85, -0.85), V(0, 1.15, -0.7)], 0.04, 0.035, 'metal#3a3c40', 6);
  b.beam(V(-0.35, 1.15, -0.7), V(0.35, 1.15, -0.7), 0.04, 'metal#3a3c40');
  b.box(-0.3, 0.45, -1.12, 0.3, 0.72, -0.9, yellow);
  ball(b, 0, 0.72, -1.15, 0.09, { l: 'glass', c: '#fff6da', glow: 1.8 }, { seg: 8, steps: 4 });
  wheel(b, 0.001, 0.26, -1.05, 0.26, 0.11);
  for (const s of [-1, 1]) wheel(b, s * 0.66, 0.26, 0.55, 0.26, 0.13);
}
// bicitaxi: pedal cab with a two-seat bench under a canopy
function biciTaxi(b) {
  const frame = 'metal#2f5a8a';
  wheel(b, 0.001, 0.34, -1.15, 0.34, 0.05, { hub: 'metal#9aa0a6' });
  for (const s of [-1, 1]) wheel(b, s * 0.6, 0.34, 0.62, 0.34, 0.06, { hub: 'metal#9aa0a6' });
  b.beam(V(0, 0.34, -1.15), V(0, 1.02, -0.92), 0.05, frame);
  b.beam(V(0, 1.02, -0.92), V(0, 0.55, -0.3), 0.05, frame);
  b.beam(V(0, 0.55, -0.3), V(0, 0.5, 0.4), 0.06, frame);
  b.beam(V(0, 0.55, -0.3), V(0, 0.92, -0.22), 0.05, frame);
  b.box(-0.1, 0.92, -0.34, 0.1, 0.98, -0.1, 'paint#1a1a1c');
  b.beam(V(-0.28, 1.08, -0.92), V(0.28, 1.08, -0.92), 0.035, frame);
  b.box(-0.6, 0.5, 0.25, 0.6, 0.62, 0.95, 'wood#8a5a34', { bottom: true });
  b.box(-0.55, 0.62, 0.35, 0.55, 0.74, 0.85, 'fabric#a8281e');
  b.box(-0.55, 0.7, 0.84, 0.55, 1.2, 0.98, 'fabric#a8281e');
  for (const s of [-1, 1]) for (const [z, y] of [[0.22, 1.95], [1.0, 2.0]]) b.beam(V(s * 0.6, 0.55, z), V(s * 0.6, y, z), 0.035, frame);
  b.quad(V(-0.68, 1.95, 0.1), V(0.68, 1.95, 0.1), V(0.68, 2.04, 1.12), V(-0.68, 2.04, 1.12), 'fabric#1f6a9a', { double: true });
  b.quad(V(-0.68, 1.82, 0.1), V(0.68, 1.82, 0.1), V(0.68, 1.95, 0.1), V(-0.68, 1.95, 0.1), 'fabric#f0ead8', { double: true });
}

// a Malecón building: arcade below, three worn pastel storeys, salt-eaten patches
function hvMalecon(b, kit, i, sign) {
  const rnd = kit.rng(100 + i), wall = `plaster${HV_PASTEL[i]}`, floors = 3 + (i % 3 === 0 ? 1 : 0), w = 9.4, d = 9, gf = 4.1, fh = 3.5;
  const H = gf + (floors - 1) * fh;
  house(b, rnd, {
    w, d, floors, gf, fh, wall, trim: i % 2 ? 'plaster#efe8d8' : 'plaster#d9cdb4', bays: 3, arcade: true,
    win: i % 2 ? 'shutters#5a8f88' : 'shutters#e8e2d0', door: 1, doorFill: 'door#6a5236', balcony: i % 2 ? [1, 2] : [1], wh: 0.74, ww: 0.52, sign,
  });
  const zf = d / 2;
  for (let k = 0; k <= 3; k++) {
    const x = -w / 2 + (k * w) / 3 + (k === 0 ? 0.16 : k === 3 ? -0.16 : 0);
    b.box(x - 0.13, gf + 0.24, zf - 0.01, x + 0.13, H - 0.08, zf + 0.06, i % 2 ? 'plaster#efe8d8' : 'plaster#d9cdb4');
  }
  // plaster fallen away to brick and patched render, where the sea spray hits hardest
  for (let k = 0; k < 9; k++) {
    const bay = (rnd() * 4) | 0, x = -w / 2 + (bay * w) / 3 + (bay === 0 ? 0.3 : bay === 3 ? -0.3 : 0) + (rnd() - 0.5) * 0.25, y = gf + rnd() * (H - gf - 0.8);
    const pw = 0.25 + rnd() * 0.5, ph = 0.2 + rnd() * 0.9, m = rnd() < 0.4 ? 'brick#b98a70' : rnd() < 0.5 ? 'plaster#a89c8c' : 'concrete#b8ac98';
    b.quad(V(x - pw / 2, y, zf + 0.075), V(x + pw / 2, y + 0.06, zf + 0.075), V(x + pw * 0.3, y + ph, zf + 0.075), V(x - pw * 0.4, y + ph * 0.85, zf + 0.075), m);
  }
  if (i % 3 === 0) { // washing hung on a balcony
    for (let k = 0; k < 5; k++) {
      const x = -2.6 + k * 1.1, y = gf + 0.15 + fh, c = pick(rnd, ['#e8e8e0', '#2a6ab0', '#c8382c', '#e8c030', '#3a8a5a']);
      b.quad(V(x, y + 0.2, zf + 0.9), V(x + 0.55, y + 0.2, zf + 0.9), V(x + 0.52, y + 0.95, zf + 0.9), V(x + 0.03, y + 0.95, zf + 0.9), `fabric${c}`, { double: true });
    }
  }
}
// Habana Vieja: tall colonial house with wooden window grilles and iron balconies
function hvVieja(b, kit, i, sign) {
  const rnd = kit.rng(140 + i);
  const walls = ['plaster#e8b04c', 'plaster#3f9a9a', 'plaster#e6d9b8', 'plaster#c9654a', 'plaster#7aa3c8', 'plaster#d9a0a0'];
  house(b, rnd, {
    w: 8, d: 8, floors: i % 3 === 2 ? 3 : 2, gf: 4.6, fh: 4, wall: walls[i], trim: 'plaster#f2ecdc', bays: 3, win: 'shutters#2f6a7a', door: 1,
    doorFill: i % 2 ? 'door#3a5a6a' : 'door#7a4222', balcony: [1], roof: i % 2 ? 'gable' : 'flat', tile: 'tile#b8684a', grille: true, ww: 0.6, wh: 0.78,
    frame: i % 2 ? 'wood#4a6a74' : 'wood#7a5434', sign, pots: 2, bloom: 'fabric#d8287a',
  });
  if (i === 1 || i === 4) creeper(b, rnd, 2.2, 8.6, 4.15, 2.6, 4, 340, ['fabric#d8247c', 'fabric#ee4a93']);
  lampBracket(b, -3.6, 3.3, 4.05);
}
function lampBracket(b, x, y, z) {
  b.beam(V(x, y, z), V(x, y + 0.12, z + 0.55), 0.035, 'metal#1e2224');
  b.cyl(x, y - 0.28, z + 0.55, 0.07, 0.13, 0.32, { l: 'glass', c: '#fff0d0', glow: 2.4, glowColor: '#ffc878' }, { seg: 6 });
  b.cyl(x, y + 0.04, z + 0.55, 0.17, 0.02, 0.12, 'metal#1e2224', { seg: 6 });
}
// a Vedado mansion: portico of columns over a front porch, iron fence and garden wall
function hvMansion(b, kit, i) {
  const rnd = kit.rng(170 + i), wall = ['plaster#e9dfc6', 'plaster#d9e2da', 'plaster#efd9b8'][i], white = 'plaster#f4f0e4';
  const w = 11, H = i === 1 ? 4.6 : 8.2;
  b.box(-w / 2, -3, -4, w / 2, 1.0, 3, 'stone#a89e8c');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 1.0, z: 2, floors: H > 6 ? 2 : 1, fh: H > 6 ? 3.6 : 3.8, bays: 5, wall, win: 'shutters#4a7a6a', frame: white, door: 2, doorFill: 'door#6a4a2c', ww: 0.5, wh: 0.72 });
  const top = 1.0 + (H > 6 ? 7.2 : 3.8);
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 1, s * 2), V(s * w / 2, 1, -s * 4), V(s * w / 2, top, -s * 4), V(s * w / 2, top, s * 2), wall);
  b.quad(V(w / 2, 1, -4), V(-w / 2, 1, -4), V(-w / 2, top, -4), V(w / 2, top, -4), wall);
  b.box(-w / 2 - 0.2, top, -4.2, w / 2 + 0.2, top + 0.3, 4.2, white, { bottom: true });
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 22) b.lathe(x, top + 0.3, 4.0, [[0.09, 0], [0.05, 0.15], [0.11, 0.32], [0.06, 0.55], [0.08, 0.62]], white, { seg: 6 });
  b.box(-w / 2 - 0.1, top + 0.92, 3.88, w / 2 + 0.1, top + 1.06, 4.12, white);
  for (let k = 0; k <= 5; k++) column(b, -w / 2 + 0.4 + (k * (w - 0.8)) / 5, 1.0, 3.8, top - 1.0, 0.24, white, 10);
  for (let k = 0; k < 5; k++) b.box(-1.6 - k * 0.1, 1.0 - (k + 1) * 0.2, 3 + k * 0.3, 1.6 + k * 0.1, 1.0 - k * 0.2, 3.3 + k * 0.3, 'stone#b8ae9c');
  for (const s of [-1, 1]) {
    b.box(s * 2.2, -1, 7.1, s * 6, 0.6, 7.4, 'plaster#d8cdb4');
    for (let x = 2.3; x < 6; x += 0.22) b.beam(V(s * x, 0.6, 7.25), V(s * x, 1.55, 7.25), 0.028, 'metal#24282a');
    b.beam(V(s * 2.2, 1.45, 7.25), V(s * 6, 1.45, 7.25), 0.05, 'metal#24282a');
    b.box(s * 2.0 - 0.22, -1, 7.0, s * 2.0 + 0.22, 1.8, 7.5, white);
    ball(b, s * 2.0, 2.0, 7.25, 0.2, white, { seg: 8, steps: 5 });
    for (let k = 0; k < 3; k++) pot(b, rnd, s * (1.8 + k * 1.3), 1.0, 3.3, { r: 0.22, body: 'paint#b86a48' });
  }
  creeper(b, rnd, -4.4, top, 4.15, 2.4, 3.6, 260, ['fabric#d8247c', 'fabric#ee4a93']);
}
// one 8 m length of the Malecón sea wall (top at +0.62 above the road); origin at road height
function hvSeawall(b) {
  b.box(-0.45, -4.6, -4.02, 0.45, 0.5, 4.02, 'concrete#a69c8a', { top: false });
  b.box(-0.52, 0.5, -4.02, 0.52, 0.66, 4.02, 'stone#b3aa96');
  for (const z of [-2.7, 0, 2.7]) b.box(-0.455, -0.1, z - 0.03, 0.455, 0.5, z + 0.03, 'concrete#8a8274', { top: false });
}

function lion(b) {
  const bronze = { l: 'metal', c: '#4e4636', rough: 0.45, metal: 0.8 };
  b.box(-0.65, 0, -1.25, 0.65, 0.18, 1.25, 'marble#d8d2c6');
  b.box(-0.55, 0.18, -1.12, 0.55, 1.1, 1.12, 'marble#cbc4b4');
  b.box(-0.68, 1.1, -1.28, 0.68, 1.25, 1.28, 'marble#d8d2c6');
  const y = 1.25;
  tube(b, [V(0, y + 0.72, -0.75), V(0, y + 0.82, -0.3), V(0, y + 0.86, 0.25), V(0, y + 1.0, 0.55)], 0.28, 0.36, bronze, 10);
  ball(b, 0, y + 0.82, -0.68, 0.33, bronze);
  ball(b, 0, y + 1.0, 0.5, 0.42, bronze);
  tube(b, [V(0, y + 1.05, 0.5), V(0, y + 1.42, 0.82)], 0.33, 0.24, bronze, 10);
  ball(b, 0, y + 1.45, 0.82, 0.34, bronze);
  for (let i = 0; i < 90; i++) {
    const a = (i * 2.4) % TAU, e = -0.9 + ((i * 0.618) % 1) * 2.1;
    const p = V(Math.cos(a) * Math.cos(e) * 0.36, y + 1.38 + Math.sin(e) * 0.38, 0.72 + Math.sin(a) * Math.cos(e) * 0.3);
    card(b, p.clone().add(V(0.09, 0, 0)), p.clone().add(V(-0.09, 0, 0)), p.clone().add(V((p.x) * 0.35, -0.2, -0.12)), bronze, V(p.x, 0.3, 0.6).normalize());
  }
  ball(b, 0, y + 1.38, 1.13, 0.17, bronze, { seg: 8, steps: 5 });
  ball(b, 0, y + 1.3, 1.2, 0.09, bronze, { seg: 7, steps: 4 });
  for (const s of [-1, 1]) {
    ball(b, s * 0.22, y + 1.72, 0.8, 0.09, bronze, { seg: 7, steps: 4 });
    tube(b, [V(s * 0.24, y + 0.95, 0.55), V(s * 0.26, y + 0.45, 0.72), V(s * 0.26, y + 0.08, 0.82)], 0.14, 0.09, bronze, 8);
    ball(b, s * 0.26, y + 0.07, 0.9, 0.12, bronze, { seg: 8, steps: 4, sy: 0.6 });
    tube(b, [V(s * 0.24, y + 0.82, -0.68), V(s * 0.3, y + 0.4, -0.52), V(s * 0.28, y + 0.08, -0.72)], 0.19, 0.08, bronze, 8);
    ball(b, s * 0.28, y + 0.07, -0.65, 0.11, bronze, { seg: 8, steps: 4, sy: 0.6 });
  }
  tube(b, [V(0, y + 0.85, -0.9), V(0.25, y + 0.4, -1.1), V(0.45, y + 0.15, -0.85), V(0.55, y + 0.14, -0.4)], 0.06, 0.04, bronze, 6);
}

// an easel with a painted canvas
function easel(b, region) {
  for (const x of [-0.45, 0.45]) b.beam(V(x, 0, 0.05), V(x * 0.25, 1.95, -0.1), 0.045, 'wood#8a6a44');
  b.beam(V(0, 0, -0.65), V(0, 1.85, -0.12), 0.045, 'wood#8a6a44');
  b.box(-0.55, 0.68, -0.02, 0.55, 0.74, 0.08, 'wood#8a6a44');
  b.sign(region, 0, 1.2, 0.02, { width: 0.98, edge: 'wood#d8c8a8' });
}

function hvCapitolio(b) {
  const stone = 'stone#d9d0bc', trim = 'plaster#e8e0cc', dome = { l: 'stone', c: '#d8cbae' }, bronze = { l: 'metal', c: '#c8a44a', metal: 0.9, rough: 0.3 };
  // wings with colonnades over a raised terrace
  b.box(-44, -3, -12, 44, 3, 12, stone);
  for (let k = 0; k < 14; k++) b.box(-9 - k * 0.1, 3 - (k + 1) * 0.22, 12 + k * 0.55, 9 + k * 0.1, 3 - k * 0.22, 12.6 + k * 0.55, 'stone#c8beaa');
  for (const s of [-1, 1]) {
    b.facade({ x0: s < 0 ? -43 : 13, x1: s < 0 ? -13 : 43, y0: 3, z: 8, floors: 3, fh: 3.6, bays: 9, wall: stone, win: 'window', frame: trim, ww: 0.44, wh: 0.64 });
    for (let k = 0; k <= 9; k++) column(b, s * (13.4 + (k * 29.2) / 9), 3, 9.6, 10.8, 0.45, trim, 10);
    b.box(s * 13, 13.8, -10, s * 44, 15, 10.4, trim, { bottom: true });
    b.box(s * 13, 15, -9.5, s * 43.5, 16.2, 9.8, stone);
    // end pavilions
    b.facade({ x0: s * 44 - 4.5, x1: s * 44 + 4.5, y0: 3, z: 11, floors: 3, fh: 3.6, bays: 3, wall: stone, win: 'archwindow', frame: trim, door: 1 });
    b.box(s * 44 - 4.5, -3, -11, s * 44 + 4.5, 3, 11, stone);
    for (const x of [s * 44 - 4.5, s * 44 + 4.5]) b.quad(V(x, 3, x > s * 44 ? 11 : -11), V(x, 3, x > s * 44 ? -11 : 11), V(x, 13.8, x > s * 44 ? -11 : 11), V(x, 13.8, x > s * 44 ? 11 : -11), stone);
    b.box(s * 44 - 4.8, 13.8, -11.2, s * 44 + 4.8, 15.4, 11.3, trim);
  }
  // portico with steps and pediment
  b.facade({ x0: -13, x1: 13, y0: 3, z: 6, floors: 3, fh: 3.8, bays: 5, wall: stone, win: 'archwindow', frame: trim, door: [1, 2, 3], doorFill: 'door#6a5030', ww: 0.5 });
  b.box(-13, 3, -10, 13, 14.4, 5.9, stone, { top: true });
  for (let k = 0; k < 12; k++) column(b, -12.1 + k * 2.2, 3, 12.2, 12.2, 0.55, trim, 12);
  b.box(-13.4, 15.2, 5, 13.4, 16.8, 13.2, trim, { bottom: true });
  b.tri(V(-13.4, 16.8, 13.1), V(13.4, 16.8, 13.1), V(0, 20.2, 13.1), trim);
  for (const s of [-1, 1]) b.beam(V(s * 13.6, 16.85, 13.2), V(0, 20.35, 13.2), 0.5, stone);
  // the drum: colonnaded ring, attic, ribbed dome, lantern
  b.cyl(0, 15, -1, 13, 13, 5, stone, { seg: 32 });
  b.cyl(0, 20, -1, 14, 14, 0.8, trim, { seg: 32 });
  b.cyl(0, 20.8, -1, 9.4, 9.4, 9.6, stone, { seg: 32 });
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU, x = Math.cos(a) * 11.6, z = -1 + Math.sin(a) * 11.6;
    column(b, x, 20.8, z, 9, 0.42, trim, 8);
    b.box(Math.cos(a) * 9.45 - 0.5, 22.5, -1 + Math.sin(a) * 9.45 - 0.5, Math.cos(a) * 9.45 + 0.5, 27.5, -1 + Math.sin(a) * 9.45 + 0.5, 'window');
  }
  b.cyl(0, 29.8, -1, 12.4, 12.4, 1.2, trim, { seg: 32 });
  b.cyl(0, 31, -1, 10.2, 10.0, 3.6, stone, { seg: 32 });
  b.cyl(0, 34.6, -1, 10.8, 10.8, 0.7, trim, { seg: 32 });
  const prof = [];
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * 1.42; prof.push([Math.cos(a) * 10.2, Math.sin(a) * 13.4]); }
  b.lathe(0, 35.3, -1, prof, dome, { seg: 32 });
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    for (let i = 0; i < 10; i++) {
      const P = (j) => V(Math.cos(a) * (prof[j][0] + 0.08), 35.3 + prof[j][1], -1 + Math.sin(a) * (prof[j][0] + 0.08));
      b.beam(P(i), P(i + 1), 0.3, bronze);
    }
  }
  b.cyl(0, 48.3, -1, 2.4, 2.4, 0.6, trim, { seg: 16 });
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; column(b, Math.cos(a) * 1.8, 48.9, -1 + Math.sin(a) * 1.8, 4.2, 0.22, trim, 6); }
  b.cyl(0, 48.9, -1, 1.1, 1.1, 4.2, 'window', { seg: 10 });
  b.cyl(0, 53.1, -1, 2.3, 2.3, 0.5, trim, { seg: 16 });
  b.dome(0, 53.6, -1, 1.7, bronze, { h: 2.4, seg: 16 });
  b.cyl(0, 55.8, -1, 0.12, 0.05, 3, bronze, { seg: 6 });
}

// the Gran Teatro: neo-baroque front with four corner towers, each carrying a winged figure
function hvTeatro(b) {
  const stone = 'stone#e0d6c2', trim = 'plaster#efe8d6', green = { l: 'metal', c: '#5a8a78', rough: 0.5, metal: 0.6 };
  b.box(-17, -3, -10, 17, 0.6, 7, stone);
  b.facade({ x0: -17, x1: 17, y0: 0.6, z: 5, floors: 1, fh: 5.4, bays: 9, wall: stone, win: 'archwindow', frame: trim, door: [3, 4, 5], doorFill: 'door#5a4028', ww: 0.6, wh: 0.76 });
  b.facade({ x0: -17, x1: 17, y0: 6, z: 5, floors: 2, fh: 4.6, bays: 9, wall: stone, win: 'archwindow', frame: trim, balcony: 1, ww: 0.55, wh: 0.72 });
  for (const s of [-1, 1]) b.quad(V(s * 17, 0.6, s * 5), V(s * 17, 0.6, -s * 10), V(s * 17, 15.2, -s * 10), V(s * 17, 15.2, s * 5), stone);
  b.quad(V(17, 0.6, -10), V(-17, 0.6, -10), V(-17, 15.2, -10), V(17, 15.2, -10), stone);
  for (let k = 0; k <= 9; k++) {
    const x = -17 + (k * 34) / 9;
    column(b, x, 6, 5.45, 8.6, 0.26, trim, 8);
    b.lathe(x, 15.9, 5.2, [[0.18, 0], [0.09, 0.3], [0.24, 0.6], [0.05, 1.1]], trim, { seg: 8 });
  }
  for (const y of [5.9, 15.2]) b.box(-17.4, y, -10.3, 17.4, y + 0.7, 5.8, trim, { bottom: true });
  for (const x of [-15.2, -6.4, 6.4, 15.2]) {
    b.box(x - 1.9, 15.9, 1.4, x + 1.9, 20.4, 5.2, stone);
    b.quad(V(x - 0.8, 16.8, 5.25), V(x + 0.8, 16.8, 5.25), V(x + 0.8, 19.4, 5.25), V(x - 0.8, 19.4, 5.25), 'archwindow');
    b.box(x - 2.2, 20.4, 1.1, x + 2.2, 21, 5.5, trim, { bottom: true });
    for (const s of [-1, 1]) for (const q of [-1, 1]) column(b, x + s * 1.4, 21, 3.3 + q * 1.4, 2.6, 0.18, trim, 7);
    b.box(x - 1.9, 23.6, 1.4, x + 1.9, 24.1, 5.2, trim, { bottom: true });
    b.dome(x, 24.1, 3.3, 1.7, green, { h: 2.4, seg: 14 });
    // winged figure in bronze
    b.lathe(x, 26.4, 3.3, [[0.5, 0], [0.22, 1.1], [0.18, 1.7], [0.28, 2.0], [0.12, 2.3]], green, { seg: 8 });
    ball(b, x, 28.95, 3.3, 0.2, green, { seg: 7, steps: 4 });
    for (const s of [-1, 1]) {
      b.blade(V(x, 28.0, 3.2), V(x + s * 1.5, 29.6, 2.9), V(x + s * 0.9, 28.0, 3.0), green);
      b.blade(V(x, 28.0, 3.2), V(x + s * 0.9, 28.0, 3.0), V(x + s * 0.5, 27.2, 3.1), green);
    }
    b.beam(V(x + 0.15, 28.4, 3.4), V(x + 0.6, 29.5, 3.6), 0.09, green);
  }
}

// the Morro castle and its lighthouse on a rock across the mouth of the bay; origin at sea level
function hvMorro(b) {
  const stone = 'rubble#c9b48c', dark = 'rubble#9a8a6c';
  for (let i = 0; i < 26; i++) {
    const x = -52 + i * 4.2, r = 5 + hash(i * 3.3) * 4;
    b.dome(x, -2, hash(i) * 6 - 4, r, i % 3 ? 'rock#8a8068' : 'rock#a09478', { h: 3.5 + hash(i * 7) * 3, seg: 9, steps: 3 });
  }
  const wall = (x0, x1, z, y0, y1) => {
    b.box(x0, y0, z - 3, x1, y1, z + 3, stone);
    for (let x = x0 + 0.6; x < x1 - 1; x += 2.6) b.box(x, y1, z + 2.2, x + 1.5, y1 + 1.1, z + 3, stone);
  };
  wall(-40, -12, 2, 0, 11); wall(-12, 16, -3, 0, 14); wall(16, 40, 0, 0, 8.5);
  for (const [x, y] of [[-40, 11], [-12, 14], [16, 14], [40, 8.5]]) {
    b.cyl(x, 0, 4, 2.6, 2.3, y + 0.6, dark, { seg: 10 });
    b.dome(x, y + 0.6, 4, 1.2, stone, { seg: 10 });
  }
  for (let k = 0; k < 8; k++) b.quad(V(-34 + k * 8.5, 4, k < 4 ? 5.05 : 3.05), V(-33 + k * 8.5, 4, k < 4 ? 5.05 : 3.05), V(-33 + k * 8.5, 5.6, k < 4 ? 5.05 : 3.05), V(-34 + k * 8.5, 5.6, k < 4 ? 5.05 : 3.05), 'paint#141210');
  // the lighthouse
  b.lathe(32, 8.5, 0, [[3.2, 0], [2.3, 4], [1.9, 20], [2.0, 21]], 'plaster#d9cdb0', { seg: 16 });
  b.cyl(32, 29.5, 0, 2.7, 2.7, 0.5, 'stone#b8ac94', { seg: 16 });
  b.cyl(32, 30, 0, 1.5, 1.5, 2.6, { l: 'glass', c: '#fff4cc', glow: 2.8, glowColor: '#ffe8a0' }, { seg: 10 });
  b.dome(32, 32.6, 0, 1.8, 'metal#3a4248', { seg: 12 });
  b.railing(V(29.4, 30, 2.3), V(34.6, 30, 2.3), 1.0, 'metal#2a2e30', { gap: 0.5 });
}

function havanaInit(assets, kit) {
  const parts = {};
  const S = (t, o = {}) => kit.sign({ w: 3.2, h: 0.62, lines: [{ t, size: 0.36, font: kit.fonts.serif }], bg: '#f0e6cc', fg: '#2a3a5a', border: '#2a3a5a', wear: 1, ...o });
  const boards = {
    cafe: S('CAFETERÍA', { bg: '#2a6a7a', fg: '#f4ecd8', border: '#f4ecd8', lit: 0.5 }),
    paladar: S('PALADAR', { bg: '#7a2a22', fg: '#f4ecd8', border: '#f4ecd8', lit: 0.4 }),
    farmacia: S('FARMACIA'),
    barber: S('BARBERÍA', { bg: '#f0ead8', fg: '#a8281e' }),
    hostal: S('HOSTAL · CASA PARTICULAR', { fg: '#1f4a8a' }),
    pan: S('PANADERÍA', { bg: '#e8c870', fg: '#4a2a12' }),
    libro: S('LIBRERÍA'),
    helado: S('HELADOS', { bg: '#e8a0a8', fg: '#4a1a2a', lit: 0.4 }),
  };
  parts.hv_wall = kit.make(hvSeawall);
  for (let i = 0; i < 6; i++) parts[`hv_mal${i}`] = kit.make((b) => hvMalecon(b, kit, i, [boards.cafe, undefined, boards.farmacia, boards.paladar, undefined, boards.hostal][i]));
  for (let i = 0; i < 6; i++) parts[`hv_vj${i}`] = kit.make((b) => hvVieja(b, kit, i, [boards.paladar, boards.barber, boards.pan, boards.libro, boards.cafe, boards.helado][i]));
  for (let i = 0; i < 3; i++) parts[`hv_man${i}`] = kit.make((b) => hvMansion(b, kit, i));
  parts.hv_lamp = kit.make((b) => lamp(b, { h: 4.6, iron: 'metal#2c3a3a' }));
  parts.hv_lamp2 = kit.make((b) => lamp(b, { h: 3.6, arms: 3, iron: 'metal#1e2224' }));
  parts.hv_bench = kit.make((b) => { // the stone benches of the Prado
    b.box(-1.3, 0.38, -0.35, 1.3, 0.5, 0.3, 'marble#cfc8b8', { bottom: true });
    b.box(-1.3, 0.5, -0.42, 1.3, 1.05, -0.28, 'marble#d8d2c4');
    for (const s of [-1, 1]) { b.box(s * 1.35 - 0.14, 0, -0.42, s * 1.35 + 0.14, 0.72, 0.32, 'marble#bfb8a8'); ball(b, s * 1.35, 0.82, -0.05, 0.13, 'marble#d8d2c4', { seg: 8, steps: 4 }); }
  });
  parts.hv_lion = kit.make(lion);
  const cars = [['#35b0a8', '#f2efe4'], ['#e8719a', '#f6e8ea'], ['#c01f18', '#c01f18'], ['#f2c22a', '#f4efe0'], ['#2f62b8', '#e8ecf0'], ['#4a9a52', '#eef0e4']];
  cars.forEach(([body, second], i) => { parts[`hv_car${i}`] = kit.make((b) => classicCar(b, { body, second, open: i === 1 || i === 2, fins: i % 2 ? 0.34 : 0.18 })); });
  parts.hv_coco = kit.make(cocoTaxi);
  parts.hv_bici = kit.make(biciTaxi);
  grow(parts, kit, 'hv_royal', { species: 'areca', h: 15, w: 1.5 });
  grow(parts, kit, 'hv_flame', { species: 'flame', h: 8 });
  grow(parts, kit, 'hv_laurel', { species: 'camphor', h: 8 });
  grow(parts, kit, 'hv_cocop', { species: 'palm', h: 9 });
  grow(parts, kit, 'hv_bouga', { species: 'azalea', h: 1.5, group: 'pink' });
  grow(parts, kit, 'hv_banana', { species: 'banana', h: 3.2 });
  grow(parts, kit, 'hv_ceiba', { species: 'banyan', h: 14 });

  // sea spray: soft drops thrown over the wall
  const sprayCanvas = document.createElement('canvas');
  sprayCanvas.width = sprayCanvas.height = 64;
  const sg = sprayCanvas.getContext('2d'), grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)'); grad.addColorStop(0.4, 'rgba(236,246,250,0.55)'); grad.addColorStop(1, 'rgba(230,244,250,0)');
  sg.fillStyle = grad; sg.fillRect(0, 0, 64, 64);
  const sprayMap = kit.own(new THREE.CanvasTexture(sprayCanvas));
  const sprayMat = kit.own(new THREE.PointsMaterial({ map: sprayMap, size: 0.62, transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true, color: '#e8f2f6' }));

  function waves(f) {
    const N = 2200, bursts = 7, per = (N / bursts) | 0;
    const geo = f.own(new THREE.BufferGeometry()), pos = new Float32Array(N * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, sprayMat);
    pts.frustumCulled = false;
    f.group.add(pts);
    const seeds = Array.from({ length: N }, () => [f.rnd(), f.rnd(), f.rnd()]);
    const spots = Array.from({ length: bursts }, (_, k) => {
      const s = f.at + (k / bursts) * f.span + f.rnd() * 14;
      return { p: f.pos(s, -(f.half + 5.4), f.roadY(s) - 1.6), period: 3.6 + f.rnd() * 2.6, off: f.rnd() * 6 };
    });
    return {
      update({ t, night }) {
        sprayMat.color.setScalar(1 - 0.72 * night);
        for (let k = 0; k < bursts; k++) {
          const sp = spots[k], u = ((t + sp.off) % sp.period);
          for (let i = 0; i < per; i++) {
            const n = k * per + i, [a, c, d] = seeds[n], t1 = u - a * 0.35;
            const vy = 4.5 + c * 7.5, y = vy * t1 - 4.9 * t1 * t1;
            if (t1 < 0 || y < -0.8) { pos[n * 3] = 0; pos[n * 3 + 1] = -50; pos[n * 3 + 2] = 0; continue; }
            pos[n * 3] = sp.p.x + (-0.9 + d * 3.4) * t1;
            pos[n * 3 + 1] = sp.p.y + y;
            pos[n * 3 + 2] = sp.p.z + (a - 0.5) * 5 + (d - 0.5) * 3.5 * t1;
          }
        }
        geo.attributes.position.needsUpdate = true;
      },
    };
  }

  const paintings = [0, 1, 2, 3].map((i) => kit.sign({
    w: 1.0, h: 0.75, bg: ['#6ab8d0', '#f0a858', '#d86a5a', '#88b890'][i], fg: '#1a1a1a', lines: [],
    paint: (g, pw, ph) => {
      const r = kit.rng(31 + i * 7);
      for (let k = 0; k < 7; k++) {
        g.fillStyle = HV_PASTEL[(k + i * 3) % 8];
        const x = (k / 7) * pw, h = ph * (0.3 + r() * 0.3);
        g.fillRect(x, ph * 0.72 - h, pw / 7 + 1, h);
        g.fillStyle = '#3a2a22';
        for (let q = 0; q < 3; q++) g.fillRect(x + pw * 0.03, ph * 0.72 - h + 8 + q * h * 0.3, pw * 0.05, h * 0.16);
      }
      g.fillStyle = '#5a5048'; g.fillRect(0, ph * 0.72, pw, ph * 0.28);
      const cx = pw * (0.25 + r() * 0.3), cy = ph * 0.82;
      g.fillStyle = ['#c8201a', '#1a8a88', '#e8b020', '#d8507a'][i];
      g.beginPath(); g.roundRect(cx, cy - ph * 0.12, pw * 0.42, ph * 0.13, 10); g.fill();
      g.beginPath(); g.roundRect(cx + pw * 0.09, cy - ph * 0.21, pw * 0.2, ph * 0.12, 9); g.fill();
      g.fillStyle = '#111';
      for (const k of [0.09, 0.33]) { g.beginPath(); g.arc(cx + pw * k, cy + 4, ph * 0.045, 0, 7); g.fill(); }
    },
  }));
  const flag = kit.sign({
    w: 1.5, h: 0.75, bg: '#ffffff', lines: [],
    paint: (g, pw, ph) => {
      g.fillStyle = '#1d4a9a';
      for (const k of [0, 2, 4]) g.fillRect(0, (k * ph) / 5, pw, ph / 5 + 1);
      g.fillStyle = '#cf1f2a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(pw * 0.44, ph / 2); g.lineTo(0, ph); g.fill();
      g.fillStyle = '#fff'; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ph * 0.07 : ph * 0.17; g.lineTo(pw * 0.15 + Math.cos(a) * r, ph / 2 + Math.sin(a) * r); }
      g.fill();
    },
    wear: 0.6,
  });
  const fortSign = S('CASTILLO DE LA PUNTA', { w: 3.4, bg: '#8a7a5c', fg: '#f4ecd8', border: '#f4ecd8' });

  const events = {
    waves,
    fishers(f) {
      // anglers' gear laid along the sea wall
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 4.6 + f.rnd() * 2;
        f.build((b) => {
          b.beam(V(0, 0.7, 0), V(-2.4 - f.rnd(), 2.3 + f.rnd() * 0.5, (f.rnd() - 0.5) * 0.6), 0.028, 'wood#c8a860');
          b.beam(V(-2.8, 2.45, 0), V(-4.2, -3.6, 0.1), 0.006, 'paint#d8d8d8');
          b.cyl(0.35, 0.12, 0.7, 0.19, 0.21, 0.36, i % 2 ? 'paint#d8d4c8' : 'paint#2a6ab0', { seg: 10 });
          b.box(0.1, 0.12, -0.95, 0.75, 0.46, -0.55, i % 3 ? 'paint#c8382c' : 'paint#e8e4d8');
        }, s, -(f.half + 3.95), { y: f.roadY(s) });
      }
    },
    almendrones(f) {
      for (let i = 0; i < 4; i++) f.put(`hv_car${(i * 2 + 1) % 6}`, f.at + i * 6.6, f.half + 1.55, { y: f.roadY(f.at + i * 6.6), rot: f.heading(f.at) });
      f.build((b) => {
        b.beam(V(0, 0, 0), V(0, 2.6, 0), 0.07, 'metal#3a3e42');
        b.box(-0.9, 2.2, -0.04, 0.9, 2.75, 0.04, 'metal#1f4a8a');
      }, f.at - 4, f.half + 3.4, { face: 'driver' });
    },
    punta(f) {
      f.build((b) => {
        const st = 'rubble#c4ae86';
        b.box(-9, -6, -9, 9, 2.6, 9, st);
        for (let x = -8.6; x < 8; x += 2.4) for (const z of [-8.6, 8.6]) b.box(x, 2.6, z - 0.4, x + 1.4, 3.5, z + 0.4, st);
        for (let z = -6.6; z < 6; z += 2.4) for (const x of [-8.6, 8.6]) b.box(x - 0.4, 2.6, z, x + 0.4, 3.5, z + 1.4, st);
        for (const [x, z] of [[-9, 9], [9, 9], [-9, -9], [9, -9]]) { b.cyl(x, 0, z, 1.5, 1.4, 4.4, st, { seg: 10 }); b.dome(x, 4.4, z, 1.0, 'stone#b8a888', { seg: 10 }); }
        b.box(-3, 2.6, -3, 3, 5.6, 3, 'rubble#b8a078');
        b.hip(0, 5.6, 0, 6, 6, 1.4, 'tile#a85c40', { over: 0.3 });
        b.sign(fortSign, 0, 1.6, 9.06, { back: false });
        for (let k = -2; k <= 2; k++) {
          limb(b, V(k * 3.2, 3.0, 7.6), V(k * 3.2, 3.15, 10.2), 0.25, 0.16, 'metal#22252a', 9);
          b.box(k * 3.2 - 0.3, 2.6, 7.5, k * 3.2 + 0.3, 2.95, 8.6, 'wood#4a3222');
        }
      }, f.at, -(f.half + 19), { face: 'road', y: f.roadY(f.at) - 1.6 });
    },
    morro(f) {
      f.build(hvMorro, f.at, -235, { face: 'road', y: f.level });
      const beam = new THREE.Mesh(f.own(new THREE.ConeGeometry(9, 190, 12, 1, true).translate(0, -95, 0).rotateX(-Math.PI / 2)),
        f.own(new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })));
      f.add(beam, f.at, -235, { y: f.level + 31 });
      beam.position.z -= 32; // over the lantern of the turned tower
      return { update({ t, night }) { beam.rotation.y = t * 0.55; beam.material.opacity = 0.11 * night; } };
    },
    lions(f) {
      for (let i = 0; i < 3; i++) {
        const s = f.at + i * 16;
        for (const side of [-1, 1]) f.put('hv_lion', s, side * (f.half + 3.0), { rot: f.heading(s) });
      }
    },
    artmarket(f) {
      for (let i = 0; i < 8; i++) {
        const s = f.at + i * 3.4;
        f.build((b) => { easel(b, paintings[i % 4]); }, s, f.half + 3.6 + (i % 2) * 1.2, { face: 'road' });
      }
    },
    teatro(f) {
      f.build(hvTeatro, f.at, f.half + 24, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    capitolio(f) {
      f.build(hvCapitolio, f.at, -(f.half + 62), { face: 'road', y: f.roadY(f.at) - 0.3 });
      for (let i = -4; i <= 4; i++) {
        f.put('hv_royal', f.at + i * 12, -(f.half + 12 + (i % 2) * 5), { scale: 0.95 });
        if (Math.abs(i) > 1) f.put(`hv_car${(i + 8) % 6}`, f.at + i * 7, -(f.half + 8.5), { rot: Math.PI / 2 + f.heading(f.at) + i * 0.05 });
      }
    },
    domino(f) {
      for (const [ds, side] of [[0, 1], [9, -1]]) {
        f.build((b) => {
          b.box(-0.55, 0.68, -0.55, 0.55, 0.74, 0.55, 'wood#6a4a2a', { bottom: true });
          for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) b.beam(V(x, 0, z), V(x, 0.68, z), 0.07, 'wood#5a3a22');
          for (let k = 0; k < 22; k++) {
            const x = (f.rnd() - 0.5) * 0.8, z = (f.rnd() - 0.5) * 0.8, turn = f.rnd() < 0.5;
            b.box(x - (turn ? 0.05 : 0.025), 0.74, z - (turn ? 0.025 : 0.05), x + (turn ? 0.05 : 0.025), 0.76, z + (turn ? 0.025 : 0.05), 'paint#f4f0e4');
          }
          for (const [x, z, ry] of [[0, -0.95, 0], [0, 0.95, Math.PI], [-0.95, 0, Math.PI / 2], [0.95, 0, -Math.PI / 2]]) {
            b.at(x, 0, z, ry, () => {
              b.box(-0.22, 0.44, -0.22, 0.22, 0.48, 0.22, 'wood#8a5a34', { bottom: true });
              for (const a of [-0.2, 0.2]) { b.beam(V(a, 0, -0.2), V(a, 0.95, -0.24), 0.045, 'wood#7a4a2a'); b.beam(V(a, 0, 0.2), V(a, 0.46, 0.2), 0.045, 'wood#7a4a2a'); }
              b.box(-0.22, 0.72, -0.26, 0.22, 0.9, -0.22, 'wood#8a5a34');
            });
          }
          b.cyl(0.42, 0.74, 0.4, 0.04, 0.02, 0.26, 'glass#8a5a1a', { seg: 7 });
        }, f.at + ds, side * (f.half + 3.2), { rot: 0.3 });
      }
    },
    trova(f) {
      f.build((b) => {
        b.box(-3.2, 0, -1.8, 3.2, 0.16, 1.8, 'wood#8a6038');
        const chair = (x, z) => {
          b.box(x - 0.22, 0.6, z - 0.22, x + 0.22, 0.64, z + 0.22, 'wood#8a5a34', { bottom: true });
          for (const a of [-0.2, 0.2]) { b.beam(V(x + a, 0.16, z - 0.2), V(x + a, 1.14, z - 0.24), 0.045, 'wood#7a4a2a'); b.beam(V(x + a, 0.16, z + 0.2), V(x + a, 0.62, z + 0.2), 0.045, 'wood#7a4a2a'); }
          b.box(x - 0.22, 0.9, z - 0.26, x + 0.22, 1.08, z - 0.22, 'wood#8a5a34');
        };
        chair(-1.8, -0.5); chair(-0.5, -0.8); chair(1.6, -0.4);
        // double bass
        b.at(2.45, 0.16, -0.5, -0.3, () => {
          ball(b, 0, 0.55, 0, 0.42, 'wood#9a5a22', { sy: 1.15, seg: 14 });
          ball(b, 0, 1.15, 0, 0.3, 'wood#9a5a22', { sy: 1.1, seg: 14 });
          b.beam(V(0, 1.4, 0), V(0, 2.15, 0), 0.08, 'wood#2a1a10');
          ball(b, 0, 2.2, 0, 0.09, 'wood#3a2414', { seg: 7, steps: 4 });
          b.beam(V(0, 0.3, 0.43), V(0, 1.95, 0.08), 0.012, 'metal#d8d8d8');
        });
        // tres guitar on its stand
        b.at(0.55, 0.16, 0.2, 0.2, () => {
          ball(b, 0, 0.42, 0, 0.22, 'wood#c8883a', { sy: 0.8, seg: 12 });
          ball(b, 0, 0.68, 0, 0.16, 'wood#c8883a', { sy: 0.85, seg: 12 });
          b.beam(V(0, 0.8, 0.05), V(0, 1.35, 0), 0.05, 'wood#3a2414');
          b.beam(V(0, 0, -0.2), V(0, 0.45, -0.1), 0.03, 'metal#2a2a2a');
        });
        // conga drums and bongos
        for (const [x, r, h] of [[-2.6, 0.2, 0.82], [-2.15, 0.17, 0.76]]) {
          b.lathe(x, 0.16, 0.6, [[r * 0.7, 0], [r * 1.15, h * 0.62], [r, h]], 'wood#a8551e', { seg: 12 });
          b.cyl(x, 0.16 + h, 0.6, r, r, 0.04, 'paint#e8dcc0', { seg: 12 });
          b.cyl(x, 0.16 + h * 0.8, 0.6, r * 1.1, r * 1.1, 0.05, 'metal#c8ccd0', { seg: 12, cap: false });
        }
        for (const x of [-0.5, -0.26]) { b.cyl(x, 0.66, -0.5, 0.11, 0.12, 0.16, 'wood#a8551e', { seg: 10 }); b.cyl(x, 0.82, -0.5, 0.12, 0.12, 0.02, 'paint#e8dcc0', { seg: 10 }); }
        for (const x of [1.55, 1.75]) { ball(b, x, 0.75, -0.3, 0.085, 'wood#c89048', { seg: 8, steps: 5 }); b.beam(V(x, 0.7, -0.3), V(x, 0.62, -0.18), 0.03, 'wood#6a4a2a'); }
        b.lathe(1.2, 0.16, 0.9, [[0.22, 0], [0.23, 0.02], [0.11, 0.03], [0.1, 0.12], [0.001, 0.14]], 'thatch#e8d8a8', { seg: 12 });
      }, f.at, f.half + 4.2, { face: 'road' });
    },
    fruitcart(f) {
      for (const [ds, side] of [[0, 1], [7, 1]]) {
        f.build((b) => {
          b.box(-0.9, 0.62, -0.55, 0.9, 0.72, 0.55, 'wood#8a6a44', { bottom: true });
          for (const s of [-1, 1]) b.at(0, 0, s * 0.62, Math.PI / 2, () => wheel(b, 0.001, 0.34, 0, 0.34, 0.06, { hub: 'metal#8a6a44' }));
          b.beam(V(0.9, 0.66, -0.4), V(1.5, 0.9, -0.4), 0.05, 'wood#6a4a2a'); b.beam(V(0.9, 0.66, 0.4), V(1.5, 0.9, 0.4), 0.05, 'wood#6a4a2a');
          b.beam(V(-0.85, 0, 0), V(-0.85, 0.62, 0), 0.06, 'wood#6a4a2a');
          for (let k = 0; k < 90; k++) {
            const x = -0.75 + f.rnd() * 1.5, z = -0.42 + f.rnd() * 0.84, kind = x < -0.25 ? 'paint#e8a020' : x < 0.3 ? 'paint#7a9a2a' : 'paint#c8561e';
            ball(b, x, 0.78 + f.rnd() * 0.14, z, 0.075, kind, { seg: 6, steps: 3 });
          }
          for (let k = 0; k < 14; k++) tube(b, [V(-0.7 + k * 0.1, 0.98, -0.1), V(-0.68 + k * 0.1, 1.08, 0.04), V(-0.7 + k * 0.1, 1.1, 0.16)], 0.028, 0.012, 'paint#e8cc30', 5);
          b.beam(V(0, 0.7, -0.45), V(0, 2.2, -0.45), 0.04, 'metal#8a8e92');
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU, c = ((i + 1) / 8) * TAU;
            b.blade(V(0, 2.45, -0.45), V(Math.cos(a) * 1.15, 2.12, -0.45 + Math.sin(a) * 1.15), V(Math.cos(c) * 1.15, 2.12, -0.45 + Math.sin(c) * 1.15), i % 2 ? 'fabric#c8321e' : 'fabric#f0e8d4');
          }
        }, f.at + ds, side * (f.half + 2.4), { face: 'along' });
      }
    },
    cafe(f) {
      const side = f.params.side || 1;
      for (let i = 0; i < 4; i++) {
        const s = f.at + i * 3;
        f.build((b) => {
          cafeSet(b, 0, 0, 0);
          if (i % 2 === 0) {
            b.beam(V(0, 0.72, 0), V(0, 2.5, 0), 0.04, 'metal#c8c4b8');
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * TAU, c = ((k + 1) / 8) * TAU;
              b.blade(V(0, 2.72, 0), V(Math.cos(a) * 1.25, 2.36, Math.sin(a) * 1.25), V(Math.cos(c) * 1.25, 2.36, Math.sin(c) * 1.25), k % 2 ? 'fabric#2a6a7a' : 'fabric#f0e8d4');
            }
          }
        }, s, side * (f.half + 3.0), { rot: f.heading(s) + Math.PI / 2 });
      }
    },
    flags(f) {
      // lines of washing and flags strung between the balconies across the old street
      for (let i = 0; i < 5; i++) {
        const s = f.at + i * 9, ry = f.roadY(s), y = ry + 6.4 + (i % 2) * 1.6;
        const a = [s, -(f.half + 2.6), y], c = [s + 2, f.half + 2.6, y + 0.3];
        const pts = f.cable(a, c, { sag: 0.5, radius: 0.012, color: '#8a8a86' });
        f.build((b) => {
          for (let k = 1; k < pts.length - 1; k++) {
            const p = pts[k], x = -(f.half + 2.6) + (k / (pts.length - 1)) * 2 * (f.half + 2.6), yy = p.y - f.roadY(s);
            const col = ['#f2f0e8', '#2a62a8', '#c83a2e', '#e8c438', '#3a9a7a', '#e88aa0'][(k + i * 2) % 6];
            if (i !== 2) b.quad(V(x - 0.34, yy - 0.75 - (k % 3) * 0.12, 0), V(x + 0.3, yy - 0.75, 0), V(x + 0.3, yy, 0), V(x - 0.34, yy, 0), `fabric${col}`, { double: true });
          }
          if (i === 2) { b.sign(flag, 0, y - ry - 1.0, 0, { width: 2.2, back: false }); b.at(0, 0, 0, Math.PI, () => b.sign(flag, 0, y - ry - 1.0, 0, { width: 2.2, back: false })); }
        }, s + 1, 0, { y: ry, rot: f.heading(s) });
      }
    },
    fountain(f) {
      // the square is closed by a further row of tall old houses
      for (let i = -4; i <= 4; i++) f.put(`hv_vj${(i + 10) % 6}`, f.at + i * 8.1, -(f.half + 47), { face: 'road', y: f.roadY(f.at) - 0.1, scale: [1, 1.1, 1] });
      f.build((b) => {
        const m = 'marble#e4ded0';
        b.lathe(0, 0, 0, [[4.4, 0], [4.5, 0.55], [4.2, 0.62], [4.05, 0.3]], m, { seg: 24 });
        b.cyl(0, 0.2, 0, 4.1, 4.1, 0.2, { l: 'glass', c: '#5a9a9a', rough: 0.05, metal: 0.5 }, { seg: 24 });
        b.lathe(0, 0.2, 0, [[0.7, 0], [0.35, 0.6], [0.28, 1.4], [1.8, 1.65], [1.85, 1.85], [0.3, 1.8], [0.22, 2.7], [0.95, 2.9], [0.98, 3.05], [0.16, 3.05], [0.12, 3.6], [0.3, 3.75], [0.03, 4.1]], m, { seg: 18 });
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * TAU;
          tube(b, [V(Math.cos(a) * 1.82, 1.98, Math.sin(a) * 1.82), V(Math.cos(a) * 2.3, 1.7, Math.sin(a) * 2.3), V(Math.cos(a) * 2.6, 0.45, Math.sin(a) * 2.6)], 0.02, 0.03, 'glass#d8f0f4', 4);
        }
      }, f.at, -(f.half + 11), { face: 'road' });
      for (let i = -3; i <= 3; i++) {
        if (!i) continue;
        f.put('hv_bench', f.at + i * 4.4, -(f.half + 5.4), { face: 'road' });
      }
      for (const [ds, d] of [[-14, -18], [0, -22], [14, -18]]) f.put(`hv_vj${Math.abs(ds + d) % 6}`, f.at + ds, d - f.half, { face: 'road', scale: 1.25 });
    },
    cannons(f) {
      for (let i = 0; i < 6; i++) {
        f.build((b) => {
          limb(b, V(0, 0.75, -0.9), V(0, 0.95, 1.3), 0.26, 0.17, 'metal#1e2226', 10);
          b.box(-0.45, 0.25, -0.8, 0.45, 0.62, 0.4, 'wood#4a3222');
          for (const s of [-1, 1]) wheel(b, s * 0.52, 0.32, -0.3, 0.32, 0.12, { tyre: 'wood#3a2818', hub: 'metal#2a2a2e' });
          for (let k = 0; k < 6; k++) ball(b, 0.9 + (k % 3) * 0.28, k > 2 ? 0.36 : 0.13, k > 2 ? 0.1 : -0.04, 0.13, 'metal#16181a', { seg: 7, steps: 4 });
        }, f.at + i * 5, -(f.half + 4.6), { rot: Math.PI / 2 * -1 + f.heading(f.at) });
      }
    },
  };

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, k = hash(s * 0.173);
        const y = f.roadY(s);
        if (id === 'malecon' || id === 'vedado' || id === 'punta') {
          f.put('hv_wall', s, -(h + 4.6), { y, rot: f.heading(s) });
          if (s % 32 < 8) f.put('hv_lamp', s, h + 0.8, { y: y + 0.1 });
        }
        if (id === 'malecon') {
          if (f.free(s, h + 9, 3) && k > 0.08) f.put(`hv_mal${Math.floor(hash(s * 0.77) * 6)}`, s, h + 9.0, { face: 'road', y: y + 0.05, scale: [8 / 9.4, 0.92 + 0.16 * hash(s), 1] });
          if (hash(s * 2.1) > 0.45) f.put(`hv_mal${Math.floor(hash(s * 1.91) * 6)}`, s, h + 26, { face: 'road', y: y - 0.2, scale: [0.9, 0.8 + hash(s * 3) * 0.5, 1] });
        } else if (id === 'vedado') {
          if (s % 16 < 8 && f.free(s, h + 17, 6)) f.put(`hv_man${Math.floor(hash(s * 0.83) * 3)}`, s + 3, h + 19, { face: 'road', y: y + 0.02 });
          if (hash(s * 2.9) > 0.65) f.put(`hv_mal${Math.floor(hash(s * 1.91) * 6)}`, s, h + 40, { face: 'road', y: y - 0.2, scale: [0.9, 1.1 + hash(s * 3) * 0.7, 1] });
        } else if (id === 'punta') {
          if (s % 24 < 8) f.put('hv_bench', s, h + 3.3, { face: 'road' });
          if (hash(s * 2.1) > 0.3 && f.free(s, h + 28, 4)) f.put(`hv_vj${Math.floor(hash(s * 1.91) * 6)}`, s, h + 28, { face: 'road', y: y - 0.1, scale: [0.98, 1, 1] });
        } else if (id === 'prado') {
          for (const side of [-1, 1]) {
            if (s % 24 < 8) f.put('hv_lamp2', s, side * (h + 1.0));
            else if (f.free(s, side * (h + 3.4), 1.5) && s % 16 < 8) f.put('hv_bench', s, side * (h + 4.3), { face: 'road' });
            if (f.free(s, side * (h + 11), 3.5)) f.put(`hv_${hash(s * side) > 0.45 ? 'vj' : 'mal'}${Math.floor(hash(s * 0.9 + side) * 6)}`, s, side * (h + 11.5), { face: 'road', y: y + 0.02, scale: [0.95, 1, 1] });
          }
        } else if (id === 'parque') {
          if (s % 24 < 8) for (const side of [-1, 1]) f.put('hv_lamp2', s, side * (h + 1.0));
          if (f.free(s, h + 11, 3.5)) f.put(`hv_mal${Math.floor(hash(s * 0.61) * 6)}`, s, h + 12, { face: 'road', y: y + 0.02, scale: [0.85, 1, 1] });
          if (f.free(s, -(h + 30), 4)) f.put(`hv_mal${Math.floor(hash(s * 0.47) * 6)}`, s, -(h + 34), { face: 'road', y: y - 0.2, scale: [0.9, 1, 1] });
          for (const side of [-1, 1]) if (hash(s * 1.37 + side) > 0.25 && f.free(s, side * (h + 62), 4)) f.put(`hv_vj${Math.floor(hash(s * 0.53 + side) * 6)}`, s, side * (h + 60 + hash(s * 2 + side) * 14), { face: 'road', y: y - 0.2, scale: [1.1, 1.1, 1] });
        } else if (id === 'vieja') {
          for (const side of [-1, 1]) {
            if (f.free(s, side * (h + 7.4), 3.8)) f.put(`hv_vj${Math.floor(hash(s * 0.31 + side * 4) * 6)}`, s, side * (h + 7.2), { face: 'road', y: y + 0.02, scale: [1, 0.94 + 0.14 * hash(s + side), 1] });
            if (f.free(s, side * (h + 25), 4)) f.put(`hv_vj${Math.floor(hash(s * 0.71 + side) * 6)}`, s, side * (h + 25), { face: 'road', y: y - 0.1, scale: [1, 1.05 + 0.2 * hash(s * 5 + side), 1] });
            if (hash(s * 3.7 + side) > 0.6 && f.free(s, side * (h + 1.0), 1)) f.build((b) => { b.lathe(0, 0, 0, [[0.14, 0], [0.11, 0.6], [0.16, 0.66], [0.02, 0.78]], 'metal#22262a', { seg: 8 }); }, s, side * (h + 0.7));
          }
        }
      }
    },
    backdrop(b) {
      // the city climbing gently inland, and the towers of Vedado along the shore
      b.range({ r0: 950, r1: 1900, na: 300, nr: 22, height: (x, z, th, t) => b.inland(th) * b.crest(t, x, z) * (16 + 30 * Math.max(0, b.fbm(x / 380, z / 380) + 0.3)) },
        { rock: '#b9a48c', rock2: '#d8c8b0', veg: '#47603a', vegLine: 60, vegAmt: 0.85, haze: 0.5, bump: 0.6 }, -28);
      const boxes = [];
      const r = kit.rng(808);
      for (let i = 0; i < 70; i++) {
        const az = -0.25 + r() * 1.25, dist = 920 + r() * 500, tall = r() < 0.12 ? 70 + r() * 50 : 16 + r() * 34, w = 14 + r() * 20;
        const g = new b.THREE.BoxGeometry(w, tall, w * 0.7).translate(Math.cos(az - Math.PI / 2 + 0.55) * dist, tall / 2, Math.sin(az - Math.PI / 2 + 0.55) * dist);
        boxes.push(b.dress(g, new b.THREE.Color(['#d8c8b0', '#e8d8c0', '#b8c8d0', '#e0b8a0', '#f0ece0'][(r() * 5) | 0])));
      }
      b.landmark(b.mergeGeometries(boxes), 0, 0, 0.42, -2);
    },
  };
}

const HV_CITY = { land: ['paving', [0.82, 0.78, 0.72]], verge: ['paving', [0.8, 0.77, 0.72]], pave: ['paving', [0.92, 0.86, 0.76]], relief: 0 };
const HV_GARDEN = { land: ['meadow', [0.95, 1.05, 0.7]], pave: ['paving', [0.92, 0.86, 0.76]] };
const HV_SEA_GROUND = {
  land: ['paving', [0.82, 0.78, 0.72]], pave: ['paving', [0.95, 0.9, 0.82]], verge: ['paving', [0.85, 0.8, 0.74]], shore: ['rock', [0.95, 0.86, 0.7]], relief: 0,
  at: (s, d, y, ry) => (d < 0 && y < ry - 0.6 ? ['rock', [0.92, 0.84, 0.68]] : null),
};
const hvSea = (s, a, ry, level) => level - 3.5;
const hvBay = (s, a, ry, level) => (a < 205 ? level - 3.5 : level - 3.5 + 8 * smooth(205, 232, a) + 14 * smooth(250, 420, a) * (0.4 + noise(s / 130, a / 110)));
const hvTown = flat({ drop: 0.05, rough: 0 });
const hvReef = { kind: 'rock', per100: 60, d: [9.6, 15], side: 'left', bias: 1.6, h: [0.8, 2.2], wet: true, y: 'water', tint: '#b4a484' };

const PLACE_HAVANA = {
  id: 'cu-havana',
  country: 'Cuba', name: 'La Habana', flag: '🇨🇺', continent: 'north-america', leftHand: false,
  blurb: 'Sóng vỗ tung trên đê Malecón, ô tô cổ màu kẹo, hải đăng Morro và phố cổ rợp ban công',
  kind: ['city', 'coast', 'town'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 3.9, shoulder: 0.4, surface: 'asphalt', tint: '#c4bcae', bend: 0.3, height: () => 4.2, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: 0, color: '#10788a', mix: 0.62, waves: 0.85 },
  times: { sunset: 5, day: 3, night: 2, dawn: 2 },
  weather: { clear: 6, overcast: 2, rain: 1.2, storm: 0.4, snow: 0, fog: 0 },
  air: { tint: '#e8d4bc', mix: 0.08, near: 300, far: 2200 },
  life: ['gulls'],
  traffic: {
    density: 0.4,
    mix: { sedan: 0.6, moto: 1, scooter: 0.6, bus: 0.35, bicycle: 0.8 },
    local: [
      { id: 'almendron-xanh', part: 'hv_car0', kmh: 34, share: 1, reason: 'Ô tô Mỹ thập niên 1950 vẫn chạy làm taxi khắp La Habana' },
      { id: 'almendron-hong', part: 'hv_car1', kmh: 30, share: 0.9, reason: 'Xe mui trần chở khách dạo Malecón' },
      { id: 'almendron-do', part: 'hv_car2', kmh: 32, share: 0.7, reason: 'Ô tô cổ mui trần màu đỏ' },
      { id: 'almendron-vang', part: 'hv_car3', kmh: 34, share: 0.7, reason: 'Ô tô cổ hai màu' },
      { id: 'almendron-lam', part: 'hv_car4', kmh: 36, share: 0.6, reason: 'Ô tô cổ có đuôi vây' },
      { id: 'cocotaxi', part: 'hv_coco', kmh: 25, share: 0.8, reason: 'Coco taxi ba bánh hình quả dừa màu vàng, đặc trưng Cuba' },
      { id: 'bicitaxi', part: 'hv_bici', kmh: 11, share: 0.7, lane: 'edge', reason: 'Xích lô đạp (bicitaxi) ở khu phố cổ' },
    ],
  },
  people: {
    density: 0.6,
    dress: ['áo guayabera trắng', 'váy hoa mùa hè', 'áo ba lỗ và quần soóc', 'mũ rơm', 'phụ nữ khăn đội đầu màu', 'đồng phục học sinh đỏ trắng'],
    activities: ['ngồi trên đê Malecón', 'câu cá', 'chơi domino', 'chơi đàn hát trova', 'đẩy xe hoa quả', 'đứng ban công trò chuyện', 'tập bóng chày ngoài phố'],
  },
  signs: { style: 'vienna', name: 'LA HABANA', alt: 'Malecón' },
  authentic: {
    waves: 'Sóng Đại Tây Dương đập vào đê Malecón rồi tung qua mặt đường, cảnh quen thuộc của La Habana',
    fishers: 'Người La Habana câu cá trên đê Malecón: cần câu, xô cá, thùng đá',
    almendrones: 'Dãy ô tô Mỹ thập niên 1950 đỗ chờ khách',
    punta: 'Pháo đài San Salvador de la Punta ở cửa vịnh, có đại bác',
    morro: 'Pháo đài El Morro và ngọn hải đăng bên kia cửa vịnh (Di sản UNESCO)',
    cannons: 'Đại bác cổ đặt dọc bờ vịnh khu pháo đài',
    lions: 'Tượng sư tử đồng trên Paseo del Prado',
    artmarket: 'Chợ tranh cuối tuần trên Paseo del Prado',
    teatro: 'Đại Nhà hát La Habana với bốn tháp góc có tượng thiên thần',
    capitolio: 'El Capitolio, mái vòm lớn giữa thành phố; ô tô cổ đỗ phía trước',
    domino: 'Domino là trò chơi quốc dân, bày bàn ngay trên vỉa hè',
    trova: 'Nhạc trova và son: đàn tres, contrabass, trống conga, bongo, maracas',
    fruitcart: 'Xe đẩy bán xoài, ổi, chuối (carretilla)',
    cafe: 'Quán cà phê hiên phố khu phố cổ',
    flags: 'Quần áo phơi và lá cờ Cuba giăng giữa các ban công phố cổ',
    fountain: 'Quảng trường cổ Plaza Vieja với đài phun nước đá cẩm thạch',
    birds: 'Mòng biển trên đê Malecón',
    boats: 'Thuyền câu nhỏ trên vịnh',
  },
  route: {
    length: 5600, limit: 35,
    zones: [{ from: 0, limit: 40 }, { from: 2500, limit: 30 }, { from: 4500, limit: 20 }],
    blend: 70,
    segments: [
      { at: 0, id: 'malecon', name: 'Đại lộ Malecón', terrain: sides(hvSea, hvTown), ground: HV_SEA_GROUND, pavement: 4, verge: 0.6, kerb: '#b8ae9a', plants: [hvReef] },
      {
        at: 980, id: 'vedado', name: 'Biệt thự Vedado', terrain: sides(hvSea, hvTown), ground: HV_SEA_GROUND, pavement: 4, verge: 0.6, kerb: '#b8ae9a',
        plants: [
          hvReef,
          { kind: 'hv_royal', every: 13, d: [10.4, 10.8], side: 'right', onPavement: true, scale: [0.8, 1.05], clear: 0.3 },
          { kind: 'hv_flame', per100: 5, d: [12.5, 17], side: 'right', scale: [0.8, 1.1] },
          { kind: 'hv_bouga', per100: 10, d: [10.8, 13], side: 'right' },
          { kind: 'hv_laurel', per100: 9, d: [26, 60], side: 'right', scale: [0.8, 1.3] },
          { kind: 'hv_cocop', per100: 4, d: [22, 45], side: 'right' },
        ],
      },
      {
        at: 1900, id: 'punta', name: 'La Punta · cửa vịnh', terrain: sides(hvBay, hvTown), ground: { ...HV_SEA_GROUND, land: ['meadow', [1, 1.05, 0.72]] }, pavement: 4, verge: 0.6,
        plants: [
          hvReef,
          { kind: 'hv_royal', every: 17, d: [11.5, 12], side: 'right', scale: [0.85, 1.1] },
          { kind: 'hv_flame', per100: 4, d: [15, 22], side: 'right', scale: [0.8, 1.15] },
          { kind: 'hv_laurel', per100: 5, d: [34, 60], side: 'right', scale: [0.8, 1.3] },
        ],
      },
      {
        at: 2600, id: 'prado', name: 'Paseo del Prado', terrain: sides(hvTown), ground: HV_CITY, pavement: 5, verge: 0.4, kerb: '#cfc8b8',
        plants: [{ kind: 'hv_laurel', every: 8.5, d: [6.6, 6.8], onPavement: true, scale: [0.72, 0.9], clear: 0.3 }],
      },
      {
        at: 3650, id: 'parque', name: 'Parque Central · Capitolio', terrain: sides(hvTown), ground: HV_GARDEN, pavement: 4, verge: 0.4,
        plants: [
          { kind: 'hv_royal', every: 14, d: [9.8, 10.1], side: 'right', onPavement: true, scale: [0.85, 1.05], clear: 0.3 },
          { kind: 'hv_royal', per100: 7, d: [14, 40], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hv_flame', per100: 5, d: [12, 26], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hv_ceiba', per100: 1.6, d: [30, 55], side: 'left' },
          { kind: 'hv_bouga', per100: 12, d: [10, 24], side: 'left', scale: [0.7, 1.2] },
        ],
      },
      {
        at: 4500, id: 'vieja', name: 'La Habana Vieja', terrain: sides(hvTown), ground: HV_CITY, pavement: 3, verge: 0.3, kerb: '#a89e8c',
        plants: [{ kind: 'hv_banana', per100: 2, d: [20, 36], scale: [0.8, 1.2] }, { kind: 'hv_royal', per100: 2, d: [18, 40], scale: [0.9, 1.2] }],
      },
    ],
    events: [
      { at: 130, span: 30, kind: 'fishers', name: 'Người câu cá trên đê' },
      { at: 300, span: 180, kind: 'waves', name: 'Sóng vỗ Malecón' },
      { at: 560, span: 28, kind: 'almendrones', name: 'Ô tô cổ màu kẹo' },
      { at: 700, kind: 'birds', name: 'Mòng biển', params: { species: 'gull', d: -18, count: 16, height: 11 } },
      { at: 860, span: 60, kind: 'boats', name: 'Thuyền câu', params: { type: 'fishing', d: -55, count: 4 } },
      { at: 1050, span: 30, kind: 'fishers', name: 'Buổi câu chiều' },
      { at: 1200, span: 10, kind: 'fruitcart', name: 'Xe đẩy hoa quả' },
      { at: 1380, span: 220, kind: 'waves', name: 'Sóng tung trắng xóa' },
      { at: 1700, span: 14, kind: 'domino', name: 'Bàn domino vỉa hè' },
      { at: 1880, span: 24, kind: 'almendrones', name: 'Ô tô cổ bên đê', clear: [5, 8] },
      { at: 2050, span: 30, kind: 'cannons', name: 'Đại bác bờ vịnh' },
      { at: 2250, span: 20, kind: 'morro', name: 'Hải đăng El Morro', lead: 1500, trail: 420 },
      { at: 2420, span: 20, kind: 'punta', name: 'Pháo đài La Punta', clear: [-30, -8], lead: 800 },
      { at: 2640, span: 40, kind: 'lions', name: 'Sư tử đồng đầu đại lộ Prado' },
      { at: 2820, span: 28, kind: 'artmarket', name: 'Chợ tranh Prado', clear: [6.5, 10] },
      { at: 3000, span: 12, kind: 'trova', name: 'Ban nhạc trova', clear: [6, 11] },
      { at: 3200, span: 40, kind: 'lions', name: 'Hàng sư tử dưới bóng cây' },
      { at: 3360, span: 10, kind: 'cafe', name: 'Cà phê hiên phố' },
      { at: 3560, span: 34, kind: 'teatro', name: 'Đại Nhà hát La Habana', clear: [[8, 45]], lead: 900 },
      { at: 3870, span: 90, kind: 'capitolio', name: 'El Capitolio', clear: [-110, -8], lead: 1600, trail: 250 },
      { at: 4120, span: 14, kind: 'fruitcart', name: 'Xe xoài chín' },
      { at: 4300, span: 16, kind: 'almendrones', name: 'Bến taxi cổ' },
      { at: 4560, span: 40, kind: 'flags', name: 'Ban công phố cổ' },
      { at: 4700, span: 12, kind: 'domino', name: 'Ván domino' },
      { at: 4880, span: 30, kind: 'fountain', name: 'Plaza Vieja', clear: [-42, -5] },
      { at: 5060, span: 12, kind: 'cafe', name: 'Quán cà phê Plaza', params: { side: 1 } },
      { at: 5200, span: 12, kind: 'trova', name: 'Tiếng đàn son', clear: [5, 11] },
      { at: 5360, span: 40, kind: 'flags', name: 'Cờ bay giữa phố' },
      { at: 5500, span: 10, kind: 'fruitcart', name: 'Gánh trái cây cuối phố' },
    ],
  },
  init: havanaInit,
};
