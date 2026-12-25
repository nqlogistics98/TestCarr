
/* ################################ RED CENTRE: a cattle station, spinifex dunes, Kata Tjuta and Uluru ################################ */
function windpump(b) {
  // the steel wind pump of an outback bore: lattice tower, tail vane, tank and trough
  const steel = 'metal#9aa0a0';
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]) b.beam(V(x, -0.3, z), V(x * 0.22, 9, z * 0.22), 0.11, steel);
  for (let k = 0; k < 5; k++) {
    const y = k * 1.8, a = 1.5 - (y / 9) * 1.17, c = 1.5 - ((y + 1.8) / 9) * 1.17;
    for (const s of [-1, 1]) { b.beam(V(-a, y, s * a), V(c, y + 1.8, s * c), 0.04, steel); b.beam(V(s * a, y, -a), V(s * c, y + 1.8, c), 0.04, steel); b.beam(V(-a, y, s * a), V(a, y, s * a), 0.05, steel); b.beam(V(s * a, y, -a), V(s * a, y, a), 0.05, steel); }
  }
  b.beam(V(0, 9, 0), V(0, 9.4, -2.4), 0.07, steel);
  b.quad(V(0, 8.8, -2.3), V(0, 9.0, -3.5), V(0, 10.2, -3.6), V(0, 9.7, -2.3), 'metal#c8ccc8', { double: true });
}
function windwheel(b) {
  // the many-bladed wheel, turned by the event
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, c = Math.cos(a), s = Math.sin(a), px = -s * 0.2, py = c * 0.2;
    b.quad(V(c * 0.45 + px * 0.25, s * 0.45 + py * 0.25, 0), V(c * 1.9 + px, s * 1.9 + py, 0.1), V(c * 1.9 - px, s * 1.9 - py, -0.1), V(c * 0.45 - px * 0.25, s * 0.45 - py * 0.25, 0), i % 6 ? 'metal#c8ccc8' : 'metal#a8301c', { double: true });
  }
  for (const r of [0.6, 1.5]) for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, c = ((i + 1) / 18) * TAU; b.beam(V(Math.cos(a) * r, Math.sin(a) * r, 0), V(Math.cos(c) * r, Math.sin(c) * r, 0), 0.035, 'metal#8a9090'); }
  ball(b, 0, 0, 0, 0.2, 'metal#5a6060', { seg: 8, steps: 5 });
}
function tank(b) {
  b.cyl(0, 0, 0, 3.2, 3.2, 2.4, 'metal#b8bcb8', { seg: 24 });
  for (let y = 0.3; y < 2.4; y += 0.3) b.cyl(0, y, 0, 3.23, 3.23, 0.06, 'metal#8a8e8a', { seg: 24 });
  b.cyl(0, 2.3, 0, 3.05, 3.05, 0.04, { l: 'glass', c: '#3a5a5a' }, { seg: 24 });
  b.box(4.4, 0.25, -0.5, 9.4, 0.7, 0.5, 'metal#8a8e8a');
  b.box(4.55, 0.7, -0.38, 9.25, 0.71, 0.38, { l: 'glass', c: '#3a5a5a' });
}
function yards(b) {
  // the station's steel-and-timber cattle yards, one 9 m panel
  for (let x = -4.5; x <= 4.5; x += 2.25) b.box(x - 0.09, -0.3, -0.09, x + 0.09, 1.75, 0.09, 'wood#7a5a40');
  for (const y of [0.4, 0.8, 1.2, 1.58]) b.box(-4.5, y, -0.035, 4.5, y + 0.09, 0.035, 'wood#94745a');
}
function roadhouse(b, sign) {
  // the only fuel for two hundred kilometres: a low iron building with a deep veranda
  b.facade({ x0: -9, x1: 9, y0: 0.15, z: 3, floors: 1, fh: 3.2, bays: 6, wall: 'metal#d8c8a8', win: 'window', ww: 0.55, wh: 0.55, frame: 'wood#5a3a22', door: 2, doorFill: 'shop', cornice: false });
  b.box(-9, -0.3, -5, 9, 3.35, 2.98, 'metal#cbbb9a');
  b.gable(0, 3.35, -1, 18, 8, 1.7, 'metal#8a9498', 'metal#d8c8a8', { over: 0.3 });
  b.quad(V(-9.5, 2.85, 6.6), V(9.5, 2.85, 6.6), V(9.5, 3.4, 3), V(-9.5, 3.4, 3), 'metal#a84a30', { double: true });
  for (let x = -9; x <= 9; x += 3) b.cyl(x, 0, 6.4, 0.07, 0.07, 2.85, 'wood#5a3a22', { seg: 6 });
  b.box(-9.4, -0.3, 3, 9.4, 0.16, 6.8, 'concrete#a89a88');
  if (sign) b.sign(sign, 0, 4.5, 3.2, { width: 8 });
  for (const x of [-4, 4]) {
    b.box(x - 0.35, 0, 9.4, x + 0.35, 1.7, 9.9, 'paint#c8281c');
    b.box(x - 0.3, 1.1, 9.9, x + 0.3, 1.55, 9.92, { l: 'paint', c: '#f0ecd8', glow: 0.6 });
    b.box(x - 0.6, 0, 9.2, x + 0.6, 0.12, 10.1, 'concrete#8a8078');
  }
  b.box(10.6, 0, -1, 13.4, 1.4, 1, 'metal#b8b4a8');
}
function emuSkin() {
  const c = '#5e4c3c', dk = '#2e2620', skinC = '#5a6a7a';
  const prims = [
    { a: [0, 1.08, -0.34], b: [0, 1.14, 0.18], r: [0.3, 0.27], sx: 0.8, k: 0.12, c },
    { a: [0, 1.04, -0.62], r: [0.17], sx: 0.9, k: 0.1, c: dk },
    { a: [0, 1.24, 0.34], b: [0, 1.74, 0.5], r: [0.1, 0.055], k: 0.07, c: [c, skinC], rig: [[0, 0, 0, 0], [0.8, 0, 0, 0]] },
    { a: [0, 1.8, 0.54], r: [0.075], k: 0.03, c: dk, rig: [1, 0, 0, 0] },
    { a: [0, 1.79, 0.6], b: [0, 1.76, 0.72], r: [0.035, 0.015], k: 0.015, c: '#1c1814', rig: [1, 0, 0, 0] },
  ];
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.13, 0.98, -0.06], b: [s * 0.14, 0.62, -0.14], r: [0.1, 0.045], k: 0.04, c, rig: [[0, 0, 0, 0], [0, s > 0 ? 1 : 2, 0.6, 0]] },
    { a: [s * 0.14, 0.62, -0.14], b: [s * 0.14, 0.05, -0.02], r: [0.034, 0.028], k: 0.015, c: '#4a4238', rig: [0, s > 0 ? 1 : 2, 1, 0] },
    { a: [s * 0.14, 0.03, -0.02], b: [s * 0.14, 0.02, 0.16], r: [0.028, 0.018], k: 0.015, c: '#4a4238', rig: [0, s > 0 ? 1 : 2, 1, 0] },
  );
  return beast(prims, [-1, 1].map((s) => rigged(new THREE.IcosahedronGeometry(0.014, 1).translate(s * 0.06, 1.82, 0.57), '#c8641c', [1, 0, 0, 0])), 0.022);
}
function spinifex(b, v) {
  // a porcupine-grass hummock: a dome of stiff straw needles, seed heads standing above
  const r = rng(70 + v);
  for (let i = 0; i < 420; i++) {
    const a = r() * TAU, e = Math.acos(r() * 0.96), len = 0.5 + r() * 0.3;
    const d = V(Math.cos(a) * Math.sin(e), Math.cos(e) * 0.85, Math.sin(a) * Math.sin(e));
    const base = V(Math.cos(a) * 0.12, 0.05, Math.sin(a) * 0.12), tip = base.clone().addScaledVector(d, len);
    const side = V(-Math.sin(a) * 0.012, 0, Math.cos(a) * 0.012);
    b.blade(base.clone().sub(side), base.clone().add(side), tip, pick(r, ['paint#b8b468', 'paint#a0a258', 'paint#c8b870', 'paint#8a9450']));
  }
  for (let i = 0; i < 22; i++) {
    const a = r() * TAU, k = r() * 0.45, p = V(Math.cos(a) * k, 0.3, Math.sin(a) * k), tip = V(p.x * 1.4, 0.95 + r() * 0.3, p.z * 1.4);
    b.beam(p, tip, 0.006, 'paint#c8ac64');
    ball(b, tip.x, tip.y, tip.z, 0.022, 'paint#e0c478', { seg: 5, steps: 3, sy: 3 });
  }
}
// The great rock: a sandstone monolith with rounded shoulders, its flanks cut by upright gullies.
function monolith(L, H, D, seed) {
  const g = surface(360, 56, (u, v) => {
    const a = u * TAU, c = Math.cos(a), s = Math.sin(a);
    // plan: a rounded, irregular triangle-ish mass
    const plan = 1 + 0.1 * Math.cos(3 * a + 0.7) + 0.07 * fbm(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2) + 0.035 * noise(Math.cos(a) * 9, Math.sin(a) * 9);
    // profile: steep flanks rolling over into a broad, gently humped top
    const t = v, prof = t < 0.62 ? 1 - 0.17 * (t / 0.62) ** 2 : 0.83 * Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2.4));
    const y0 = t < 0.62 ? (t / 0.62) * 0.78 : 0.78 + 0.22 * Math.sin(((t - 0.62) / 0.38) * Math.PI / 2);
    const rib = Math.pow(Math.abs(noise(Math.cos(a) * 17 + seed, Math.sin(a) * 17)), 0.55), fine = noise(Math.cos(a) * 55, Math.sin(a) * 55 + t * 1.5);
    const gully = 1 - (0.15 * (1 - rib) + 0.03 * fine) * (1 - smooth(0.8, 1, t));
    const foot = 1 + 0.07 * (1 - smooth(0, 0.09, t));
    const R = plan * prof * gully * foot;
    const top = 1 + 0.09 * fbm(c * 3.1 * R + seed, s * 3.1 * R) * smooth(0.55, 0.9, t) - 0.03 * (1 - rib) * smooth(0.6, 0.85, t);
    return V(c * R * L / 2, y0 * H * top - 6 * (1 - smooth(0, 0.05, t)), s * R * D / 2);
  }, '#c05a2c', { tint: (col, p, u, v) => {
    const a = u * TAU, rib = Math.abs(noise(Math.cos(a) * 17 + seed, Math.sin(a) * 17));
    // dark water streaks running down, paler patches where the skin has flaked
    const streak = smooth(0.55, 0.85, noise(Math.cos(a) * 34, Math.sin(a) * 34)) * smooth(0.15, 0.7, v) * (1 - smooth(0.75, 0.95, v));
    col.multiplyScalar(0.62 + 0.55 * Math.pow(rib, 0.5) + 0.1 * noise(p.x * 0.04, p.y * 0.09) - 0.42 * streak);
  } });
  return g;
}
function dome(rx, h, rz, seed) {
  return surface(96, 30, (u, v) => {
    const a = u * TAU, e = v * Math.PI / 2;
    const rib = Math.pow(Math.abs(noise(Math.cos(a) * 9 + seed, Math.sin(a) * 9)), 0.6);
    const R = Math.pow(Math.cos(e), 0.72) * (1 + 0.2 * Math.pow(1 - v, 5)) * (1 + 0.16 * fbm(Math.cos(a) * 2 + seed, Math.sin(a) * 2) - 0.07 * (1 - rib) * (1 - v));
    return V(Math.cos(a) * R * rx, Math.pow(Math.sin(e), 0.75) * h * (1 + 0.1 * fbm(Math.cos(a) * R * 3 + seed, Math.sin(a) * R * 3)) - 4 * (1 - smooth(0, 0.08, v)), Math.sin(a) * R * rz);
  }, '#b4552e', { tint: (col, p, u, v) => col.multiplyScalar(0.86 + 0.2 * noise(p.x * 0.07 + seed, p.y * 0.12) - 0.18 * smooth(0.6, 0.85, noise(u * 120, v * 2))) });
}

async function uluruInit(assets, kit) {
  const P = partsFor(kit, 'ul'), parts = P.parts;
  const mats = { walk: coat('ulwalk', { walk: 7 }), stand: coat('ulstand') };
  const board = boardMaker(kit);
  const rh = board(['ROADHOUSE', 'FUEL · FOOD · BEDS'], { w: 6, h: 1.5, bg: '#8a2a1a', fg: '#f4e8c8', lit: 0.7 });
  P.add('windpump', (b) => windpump(b));
  P.add('wheel', (b) => windwheel(b));
  P.add('tank', (b) => tank(b));
  P.add('yards', (b) => yards(b));
  P.add('roadhouse', (b) => roadhouse(b, rh));
  P.add('homestead', (b) => {
    // the station homestead: iron walls and roof, shaded all round
    b.facade({ x0: -7, x1: 7, y0: 0.5, z: 4, floors: 1, fh: 3, bays: 5, wall: 'metal#e0d8c4', win: 'shutters#4a6a5a', ww: 0.4, wh: 0.55, frame: 'wood#4a6a5a', door: 2, doorFill: 'door#6a3a22', cornice: false });
    b.box(-7, -0.3, -4, 7, 3.5, 3.98, 'metal#d0c8b4');
    b.hip(0, 3.5, 0, 14, 8, 2.4, 'metal#9aa0a4', { over: 0.2 });
    for (const s of [-1, 1]) b.quad(V(-9.4, 2.7, s * 6.4), V(9.4, 2.7, s * 6.4), V(7.2, 3.5, s * 4), V(-7.2, 3.5, s * 4), 'metal#8a9296', { double: true });
    for (let x = -9; x <= 9; x += 3) for (const z of [-6.2, 6.2]) b.box(x - 0.07, -0.3, z - 0.07, x + 0.07, 2.7, z + 0.07, 'wood#6a4a32');
    b.box(-9.2, -0.3, -6.3, 9.2, 0.5, 6.3, 'wood#9a7a5a');
  });
  await kit.breathe();
  for (let v = 0; v < 3; v++) { P.add(`spini${v}`, (b) => spinifex(b, v), { castShadow: false }); await kit.breathe(); }
  P.mesh('emu', emuSkin(), mats.walk);
  await kit.breathe();

  const red = rockMat({ key: 'ulrock', bed: 0.03, grain: 0.6, streak: 0.28, streakScale: [0.16, 0.012, 0.16], scale: 0.35 });
  const conglom = rockMat({ key: 'olga', bed: 0.1, bedScale: 0.18, grain: 0.75, streak: 0.2, streakScale: [0.3, 0.02, 0.3], lichen: 0.12, scale: 0.8 });
  P.mesh('uluru', monolith(760, 122, 420, 4), red, { castShadow: false });
  await kit.breathe();
  for (let i = 0; i < 3; i++) P.mesh(`olga${i}`, dome([140, 112, 90][i], [112, 90, 66][i], [110, 92, 84][i], 11 + i * 7), conglom);
  await kit.breathe();
  const redrock = rockMat({ key: 'ulstone', bed: 0.3, grain: 0.7, streak: 0.1, scale: 2.4 });
  for (let i = 0; i < 2; i++) P.mesh(`stone${i}`, boulder(181 + i, 1, 0.7, 1, { colour: ['#a8502c', '#b86034'][i], facets: 0.55, rough: 0.18 }), redrock);

  P.forest('oak', { species: 'casuarina', h: 7, w: 0.8, tint: '#90a080' });
  P.forest('oak2', { species: 'casuarina', h: 4, w: 0.6, tint: '#98a888' });
  P.forest('gum', { species: 'airy', h: 9, tint: '#b8c8a0' });
  P.forest('mulga', { species: 'olive', h: 3.6, tint: '#a8ac90' });
  P.forest('saltbush', { species: 'bush', h: 0.8, w: 1.5, tint: '#c0c4b0' });
  P.forest('shrub', { species: 'bush', h: 1.7, tint: '#8a9a58' });
  P.tuft('buffel', { clump: 'tussock', h: 0.55, tint: '#e8c078' });
  P.tuft('everlast', { clump: 'daisy', h: 0.32, tint: '#fff4f0' });
  P.tuft('yellowdaisy', { clump: 'yellow', h: 0.3, tint: '#ffd820' });
  P.tuft('pinkdaisy', { clump: 'daisy', h: 0.28, tint: '#ff88b8' });

  const populate = (f) => {
    const id = f.segmentAt(f.s0 + 40).id;
    const n = id === 'claypan' ? 3 : 8;
    for (let i = 0; i < n; i++) { const s = f.s0 + f.rnd() * 80, d = (f.rnd() < 0.5 ? -1 : 1) * (f.half + 2.5 + f.rnd() * f.rnd() * 60); if (f.free(s, d, 1.5)) f.put(`ul_stone${i % 2}`, s, d, { y: f.groundY(s, d) - 0.15, scale: rr(f.rnd, 0.1, 0.55), rot: f.rnd() * 6 }); }
    if (id === 'station') for (let s = f.s0 + 4; s < f.s0 + 80; s += 8) if (f.free(s, f.half + 6, 1)) f.put('ul_yards', s, f.half + 6, { rot: Math.PI / 2 + f.heading(s), scale: [1, 0.62, 0.5] });
    // the white guide posts of an outback highway
    for (let s = f.s0 + 10; s < f.s0 + 80; s += 40) for (const side of [-1, 1]) f.put('ul_post', s, side * (f.half + 1.1), {});
  };
  P.add('post', (b) => { b.box(-0.05, 0, -0.03, 0.05, 1.05, 0.03, 'paint#f4f0e8'); b.box(-0.045, 0.82, 0.03, 0.045, 0.94, 0.036, { l: 'paint', c: '#e8321c', glow: 0.5 }); });

  const events = {
    station: (f, q) => {
      const d = q.side * 26;
      f.put('ul_homestead', f.at + 30, q.side * 36, { face: 'road' });
      f.put('ul_windpump', f.at + 2, d, {});
      f.put('ul_tank', f.at + 9, d + q.side * 3, { face: 'road' });
      for (let i = 0; i < 4; i++) f.put('ul_yards', f.at - 30 + i * 9, q.side * 17, { rot: Math.PI / 2 });
      for (let i = 0; i < 2; i++) f.put('ul_yards', f.at - 34.5 + i * 36, q.side * 21.5, {});
      for (let i = 0; i < 4; i++) f.put('ul_gum', f.at + rr(f.rnd, 10, 60), q.side * rr(f.rnd, 40, 56), {});
      // the wheel turns with the desert wind
      const wheel = new THREE.Mesh(parts.ul_wheel.geometry, parts.ul_wheel.material);
      wheel.castShadow = true;
      f.add(wheel, f.at + 2, d, { y: f.groundY(f.at + 2, d) + 9.4 });
      return { update: ({ t }) => { wheel.rotation.z = t * 1.8; } };
    },
    roadhouse: (f, q) => { f.put('ul_roadhouse', f.at + 14, q.side * (f.half + 17), { face: 'road', y: f.roadY(f.at + 14) - 0.1 }); for (let i = 0; i < 3; i++) f.put('ul_gum', f.at - 6 + i * 20, q.side * (f.half + 26), {}); },
    pump: (f, q) => {
      const d = q.side * 20;
      f.put('ul_windpump', f.at, d, {});
      f.put('ul_tank', f.at + 7, d + q.side * 2, { face: 'road' });
      const wheel = new THREE.Mesh(parts.ul_wheel.geometry, parts.ul_wheel.material);
      f.add(wheel, f.at, d, { y: f.groundY(f.at, d) + 9.4 });
      return { update: ({ t }) => { wheel.rotation.z = t * 1.8; } };
    },
    emus: (f) => {
      const list = [];
      for (let i = 0; i < 7; i++) list.push({ part: 'ul_emu', s: f.at + rr(f.rnd, 0, 26), d: -rr(f.rnd, 8, 22), rot: rr(f.rnd, -0.4, 0.4), scale: rr(f.rnd, 0.85, 1.1), step: cruise(60, 2.2, i * 4) });
      return movers(f, parts, list);
    },
    oaks: (f) => { for (let i = 0; i < 24; i++) f.put(i % 3 ? 'ul_oak' : 'ul_oak2', f.at + rr(f.rnd, -10, 70), (f.rnd() < 0.5 ? -1 : 1) * (f.half + 4 + f.rnd() * 10), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.2) }); },
    wildflowers: (f) => {
      for (let i = 0; i < 620; i++) {
        const s = f.at + rr(f.rnd, -10, 80), side = f.rnd() < 0.5 ? -1 : 1, d = side * (f.half + 1.6 + f.rnd() ** 1.5 * 15);
        f.put(['ul_everlast', 'ul_everlast', 'ul_yellowdaisy', 'ul_pinkdaisy'][(Math.floor(s / 7 + Math.abs(d) / 5)) % 4], s, d, { rot: f.rnd() * 6, scale: rr(f.rnd, 0.7, 1.3) });
      }
    },
    katatjuta: (f) => {
      // the domes standing shoulder to shoulder
      const y = f.roadY(f.at) - 2;
      const list = [[0, -300, 0, 1], [130, -330, 1, 1.1], [-130, -310, 2, 1.1], [235, -290, 2, 0.95], [-70, -430, 0, 1.25], [110, -470, 1, 1.3], [330, -370, 0, 0.8], [-240, -400, 1, 1]];
      for (const [ds, d, i, k] of list) f.put(`ul_olga${i}`, f.at + 260 + ds, d, { y, scale: k, rot: f.rnd() * 6 });
    },
    walpa: (f) => { for (const [ds, d, i, k] of [[0, -160, 2, 0.8], [55, -215, 1, 0.8], [90, 215, 1, 0.6], [140, 235, 2, 0.6]]) f.put(`ul_olga${i}`, f.at + ds, d, { y: f.roadY(f.at) - 3, scale: k, rot: f.rnd() * 6 }); },
    uluru: (f) => {
      // seen whole, across the plain, from a respectful distance
      f.put('ul_uluru', f.at + 1100, -400, { y: f.roadY(f.at) - 1.5, rot: Math.PI / 2 - 0.55 });
      for (let i = 0; i < 80; i++) f.put(i % 4 ? 'ul_mulga' : 'ul_oak', f.at + rr(f.rnd, 150, 800), -rr(f.rnd, 70, 180), { rot: f.rnd() * 6, scale: rr(f.rnd, 0.8, 1.3) });
    },
    viewing: (f) => {
      // the sunset viewing ground: campers parked in a row facing the rock
      for (let i = 0; i < 5; i++) f.put('ul_camper', f.at + i * 7, f.half + 7 + (i % 2), { rot: -Math.PI / 2 + rr(f.rnd, -0.1, 0.1) });
    },
  };
  P.add('camper', (b) => {
    // a four-wheel-drive camper with its awning out and two folding chairs
    b.box(-1.0, 0.75, -2.3, 1.0, 2.55, 0.9, 'paint#e8e4da');
    b.box(-1.0, 0.75, 0.9, 1.0, 2.05, 2.1, 'paint#d8d4ca');
    b.box(-0.98, 1.5, 1.2, 0.98, 1.98, 2.12, 'window');
    b.box(-1.01, 1.4, -1.7, 1.01, 2.0, -0.7, 'window');
    b.box(-1.05, 0.6, -2.35, 1.05, 0.8, 2.3, 'paint#3a3a3c');
    for (const x of [-0.98, 0.98]) for (const z of [-1.5, 1.45]) { const g = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 16).rotateZ(Math.PI / 2).translate(x, 0.46, z); b.mesh(g, 'paint#17171a'); g.dispose(); b.box(x + Math.sign(x) * 0.18 - 0.02, 0.3, z - 0.16, x + Math.sign(x) * 0.18 + 0.02, 0.62, z + 0.16, 'metal#b8bcc0'); }
    b.quad(V(-1.0, 2.5, -2.0), V(-3.4, 2.2, -2.0), V(-3.4, 2.2, 0.7), V(-1.0, 2.5, 0.7), 'fabric#c8a468', { double: true });
    for (const z of [-2.0, 0.7]) b.cyl(-3.35, 0, z, 0.025, 0.025, 2.22, 'metal#c8c8c4', { seg: 6 });
    for (const z of [-1.3, -0.3]) { b.box(-2.7, 0.45, z - 0.25, -2.2, 0.5, z + 0.25, 'fabric#2a5a4a'); b.box(-2.2, 0.5, z - 0.25, -2.14, 1.0, z + 0.25, 'fabric#2a5a4a'); for (const x of [-2.68, -2.18]) for (const zz of [-0.22, 0.22]) b.beam(V(x, 0, z + zz), V(x, 0.47, z + zz), 0.025, 'metal#8a8a88'); }
  });

  return {
    parts, populate, events,
    update: ({ t }) => { clock.value = t; },
    backdrop(b) {
      // the MacDonnell ranges, long blue-purple walls low on the horizon, far behind
      b.range({ r0: 2600, r1: 3200, na: 480, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.6) * b.inland(th + 1.9) * Math.max(0, 26 + 70 * b.fbm(x / 1100, z / 1100)) },
        { rock: '#8a4a38', rock2: '#9a5a44', haze: 0.7, bump: 0.6, strata: 0.3 }, -30);
    },
  };
}

const ulFlat = sides(flat({ drop: 0.25, rough: 0.5, scale: 30 }));
const ulDunes = sides(dunes({ from: 16, height: 8, length: 130 }));
const ulPan = sides(flat({ drop: 0.5, rough: 0.05 }), lake({ from: 16, shore: 30, width: 420, depth: 0.6, far: 8 }));
const UL_RED = { verge: ['sand', [1.34, 0.72, 0.5]], land: ['sand', [1.28, 0.66, 0.44]], shore: ['sand', [1.9, 1.7, 1.55]] };

const ULURU = {
  id: 'au-uluru', country: 'Úc', name: 'Uluru – Kata Tjuta', flag: '🇦🇺', continent: 'oceania',
  blurb: 'Trại chăn bò, đụn cát đỏ, hoa dại sa mạc, mái vòm Kata Tjuta và khối đá thiêng Uluru',
  leftHand: true, kind: ['desert'], season: 'spring',
  road: { lanes: 2, laneWidth: 3.3, shoulder: 0.6, surface: 'asphalt', tint: [2.1, 1.45, 1.25], markings: { centre: 'dashed-white', edge: 'white' }, bend: 0.2, height: (s) => 6 + 1.6 * Math.sin(s / 260) + 0.7 * Math.sin(s / 97) },
  water: { level: 2.6, color: '#c8b8b0', mix: 0.85, waves: 0.05 },
  times: { sunset: 6, day: 3, night: 2, dawn: 3 },
  weather: { clear: 9, overcast: 0.6, storm: 0.3 },
  air: { tint: '#e0b49c', mix: 0.08, near: 500, far: 3000 },
  life: [],
  traffic: { density: 0.1, mix: { suv: 3, pickup: 3, camper: 2.5, semiUS: 1.6, bus: 0.5, moto: 0.3 } },
  people: { density: 0.08, dress: ['mũ rộng vành Akubra', 'áo sơ mi vải thô', 'ủng cổ lửng', 'lưới che mặt chống ruồi'], activities: ['chăn bò trên lưng ngựa', 'đổ xăng ở trạm', 'ngắm hoàng hôn cạnh xe cắm trại', 'chụp ảnh từ bãi ngắm'] },
  signs: { style: 'uk', name: 'Uluṟu', alt: 'Northern Territory' },
  authentic: {
    station: 'Trại chăn bò vùng Trung Úc với quạt gió bơm nước và chuồng gỗ',
    animals: 'Kangaroo đỏ, bò thả rông và lạc đà hoang của sa mạc Úc',
    roadhouse: 'Trạm xăng kiêm quán trọ giữa đường hoang',
    pump: 'Quạt gió bơm nước giếng khoan cho gia súc',
    emus: 'Đà điểu emu chạy trên đồng spinifex',
    oaks: 'Sồi sa mạc (desert oak) rủ lá đặc trưng quanh Uluṟu',
    birds: 'Vẹt mào galah, nhạn và đại bàng đuôi nêm',
    wildflowers: 'Sau mưa, hoa cúc giấy nở trắng vàng trên đất đỏ',
    katatjuta: 'Kata Tjuta: quần thể mái vòm đá cuội kết cạnh Uluṟu',
    walpa: 'Con đường lách giữa hai vòm đá',
    uluru: 'Uluṟu, khối sa thạch thiêng của người Anangu, ngắm từ xa (không leo)',
    viewing: 'Bãi ngắm hoàng hôn, xe cắm trại đỗ hàng ngang nhìn về tảng đá',
    meteors: 'Bầu trời đêm sa mạc đầy sao',
    balloons: 'Khinh khí cầu bay lúc bình minh trên sa mạc Trung Úc',
  },
  route: {
    length: 6800, limit: 90, blend: 160,
    segments: [
      { at: 0, id: 'station', name: 'Trại chăn bò giữa đất đỏ', terrain: ulFlat, ground: UL_RED, plants: [
        { kind: 'ul_buffel', per100: 220, d: [4.5, 46] }, { kind: 'ul_spini0', per100: 6, d: [6, 40] }, { kind: 'ul_mulga', per100: 14, d: [9, 140] }, { kind: 'ul_saltbush', per100: 30, d: [6, 60] }, { kind: 'ul_shrub', per100: 7, d: [10, 90] }, { kind: 'ul_gum', per100: 1.2, d: [14, 80] },
      ] },
      { at: 1400, id: 'dunes', name: 'Đụn cát đỏ và spinifex', terrain: ulDunes, ground: UL_RED, plants: [
        { kind: 'ul_spini0', per100: 16, d: [4.5, 30] }, { kind: 'ul_spini1', per100: 14, d: [6, 40] }, { kind: 'ul_spini2', per100: 8, d: [20, 70] }, { kind: 'ul_oak', per100: 4, d: [9, 90] }, { kind: 'ul_shrub', per100: 7, d: [8, 80] }, { kind: 'ul_buffel', per100: 30, d: [4, 20] },
      ] },
      { at: 3000, id: 'katatjuta', name: 'Dưới chân Kata Tjuta', terrain: ulFlat, ground: UL_RED, plants: [
        { kind: 'ul_mulga', per100: 12, d: [8, 130] }, { kind: 'ul_spini0', per100: 10, d: [4.5, 26] }, { kind: 'ul_buffel', per100: 100, d: [4.5, 50] }, { kind: 'ul_shrub', per100: 8, d: [8, 80] }, { kind: 'ul_gum', per100: 0.8, d: [14, 60] },
      ] },
      { at: 4350, id: 'claypan', name: 'Hồ muối cạn', terrain: ulPan, ground: UL_RED, plants: [
        { kind: 'ul_saltbush', per100: 26, d: [5, 18] }, { kind: 'ul_spini1', per100: 6, d: [5, 40], side: 'left' }, { kind: 'ul_oak2', per100: 2, d: [8, 60], side: 'left' }, { kind: 'ul_buffel', per100: 30, d: [4, 16] },
      ] },
      { at: 5200, id: 'uluru', name: 'Uluṟu lúc hoàng hôn', terrain: ulFlat, ground: UL_RED, plants: [
        { kind: 'ul_spini0', per100: 14, d: [4.5, 30] }, { kind: 'ul_spini2', per100: 8, d: [8, 50] }, { kind: 'ul_buffel', per100: 120, d: [4.5, 60] }, { kind: 'ul_mulga', per100: 4, d: [20, 60] }, { kind: 'ul_oak', per100: 2.5, d: [9, 40], side: 'right' },
      ] },
    ],
    events: [
      { at: 160, span: 60, kind: 'station', name: 'Trại bò và quạt gió', params: { side: -1 }, clear: [-58, -8] },
      { at: 380, span: 80, kind: 'animals', name: 'Đàn bò thả rông', params: { species: 'cow', d: 20, count: 12 }, clear: [8, 42] },
      { at: 620, span: 60, kind: 'animals', name: 'Kangaroo nhảy trên đồng', params: { species: 'kangaroo', d: -16, count: 12 }, clear: [-32, -7] },
      { at: 830, span: 40, kind: 'birds', name: 'Đàn vẹt mào galah', params: { species: 'cockatoo', d: 12, count: 24 } },
      { at: 1050, span: 30, kind: 'roadhouse', name: 'Trạm roadhouse', params: { side: -1 }, clear: [-32, -5], lead: 600 },
      { at: 1280, span: 30, kind: 'pump', name: 'Giếng khoan và bồn nước', params: { side: 1 }, clear: [8, 34] },
      { at: 1500, span: 40, kind: 'emus', name: 'Đàn emu', clear: [-26, -6] },
      { at: 1740, span: 80, kind: 'oaks', name: 'Rặng sồi sa mạc', clear: [-4, 4] },
      { at: 1970, span: 80, kind: 'wildflowers', name: 'Hoa dại sau mưa', clear: [-4, 4] },
      { at: 2200, span: 60, kind: 'animals', name: 'Lạc đà hoang', params: { species: 'camel', d: 30, count: 9 }, clear: [14, 56] },
      { at: 2420, span: 40, kind: 'birds', name: 'Đại bàng đuôi nêm', params: { species: 'eagle', d: -30, count: 3 } },
      { at: 2640, span: 60, kind: 'animals', name: 'Kangaroo đỏ', params: { species: 'kangaroo', d: 15, count: 9 }, clear: [7, 30] },
      { at: 2860, span: 80, kind: 'oaks', name: 'Bóng sồi trên đụn cát', clear: [-4, 4] },
      { at: 3100, span: 60, kind: 'katatjuta', name: 'Kata Tjuta', lead: 1300, trail: 900 },
      { at: 3330, span: 80, kind: 'wildflowers', name: 'Thảm cúc giấy', clear: [-4, 4] },
      { at: 3560, span: 60, kind: 'animals', name: 'Kangaroo dưới mái vòm', params: { species: 'kangaroo', d: -17, count: 8 }, clear: [-32, -7] },
      { at: 3800, span: 100, kind: 'walpa', name: 'Giữa hai vòm đá', lead: 700, clear: [-30, -6] },
      { at: 4040, span: 40, kind: 'birds', name: 'Đàn nhạn lượn', params: { species: 'swallow', d: -10, count: 30 } },
      { at: 4230, span: 80, kind: 'oaks', name: 'Rừng mulga và sồi', clear: [-4, 4] },
      { at: 4480, span: 40, kind: 'emus', name: 'Emu bên hồ muối', clear: [-26, -6] },
      { at: 4700, span: 40, kind: 'balloons', name: 'Khinh khí cầu trên sa mạc', params: { count: 4, d: -160 } },
      { at: 4920, span: 40, kind: 'pump', name: 'Giếng nước cuối đường', params: { side: -1 }, clear: [-34, -8] },
      { at: 5130, span: 40, kind: 'birds', name: 'Đàn galah chiều', params: { species: 'cockatoo', d: 14, count: 20 } },
      { at: 5380, span: 60, kind: 'uluru', name: 'Uluṟu', lead: 1900, trail: 1500 },
      { at: 5600, span: 80, kind: 'wildflowers', name: 'Hoa dại dưới chân đá thiêng', clear: [-4, 4] },
      { at: 5830, span: 60, kind: 'animals', name: 'Lạc đà trên đường chân trời', params: { species: 'camel', d: 36, count: 8 }, clear: [18, 60] },
      { at: 6060, span: 40, kind: 'viewing', name: 'Bãi ngắm hoàng hôn', clear: [4, 13] },
      { at: 6300, span: 60, kind: 'animals', name: 'Kangaroo lúc chạng vạng', params: { species: 'kangaroo', d: -18, count: 8 }, clear: [-34, -8] },
      { at: 6500, span: 40, kind: 'meteors', name: 'Sao băng trên sa mạc' },
      { at: 6700, span: 30, kind: 'birds', name: 'Đại bàng cuối ngày', params: { species: 'eagle', d: 26, count: 2 } },
    ],
  },
  init: uluruInit,
};
