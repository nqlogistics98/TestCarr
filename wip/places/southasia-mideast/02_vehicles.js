
/* ====================================================================================
   ROAD VEHICLES OF THE REGION (front = +z here; traffic parts are turned to face -z)
   ==================================================================================== */
const passengers = (b, list) => { for (const p of list) person(b, p); };

// Indian / Nepali three-wheeler taxi
function autoRickshaw(b, { body = '#1f7a3a', hood = '#f2c21a', driver = true, riders = 1 } = {}) {
  const paint = `paint${body}`, top = `paint${hood}`;
  wheel(b, 0, 0.23, 1.02, 0.23, { spokes: 5, w: 0.11 });
  for (const s of [-1, 1]) wheel(b, s * 0.62, 0.23, -0.72, 0.23, { spokes: 5, w: 0.11 });
  b.box(-0.62, 0.26, -1.15, 0.62, 0.55, 0.55, paint, { bottom: true });
  // rounded nose with windscreen and single headlamp
  grid(b, 10, 6, (i, j) => {
    const u = i / 10 * 2 - 1, v = j / 6;
    const w = 0.5 * (1 - v * 0.14), y = 0.3 + v * 0.75;
    return V(u * w, y, 0.55 + (0.62 - v * 0.34) * Math.cos(u * 1.25) - v * 0.05);
  }, paint);
  b.box(-0.45, 1.05, 0.55, 0.45, 1.1, 0.95, paint);
  b.quad(V(-0.45, 1.12, 0.92), V(0.45, 1.12, 0.92), V(0.42, 1.65, 0.78), V(-0.42, 1.65, 0.78), 'glass#9ab4c4', { double: true });
  for (const x of [-0.45, 0, 0.45]) b.beam(V(x, 1.08, 0.94), V(x * 0.93, 1.66, 0.78), 0.035, 'paint#222226');
  ball(b, 0, 0.72, 1.17, 0.09, 0.09, 0.05, { l: 'paint', c: '#fff2cc', glow: 2 });
  b.box(-0.6, 0.55, -1.15, 0.6, 1.0, -0.95, paint);
  // folding hood with rounded corners
  grid(b, 8, 10, (i, j) => {
    const u = i / 8 * 2 - 1, v = j / 10;
    const z = lerp(0.82, -1.2, v), lift = v > 0.86 ? -(v - 0.86) * 2.4 : 0;
    return V(u * (0.66 - 0.02 * Math.abs(u)), 1.66 + 0.16 * (1 - u * u) - Math.pow(Math.abs(u), 6) * 0.2 + lift, z);
  }, top, { flip: false });
  b.quad(V(-0.64, 0.95, -1.17), V(0.64, 0.95, -1.17), V(0.64, 1.62, -1.17), V(-0.64, 1.62, -1.17), top, { double: true });
  for (const x of [-0.62, 0.62]) for (const z of [-1.12, -0.05, 0.6]) b.beam(V(x, 0.55, z), V(x * 0.98, 1.66, z), 0.035, 'metal#3a3d42');
  b.box(-0.55, 0.55, -0.95, 0.55, 0.68, -0.55, 'fabric#2a2a30');
  b.box(-0.55, 0.68, -0.97, 0.55, 1.12, -0.9, 'fabric#2a2a30');
  for (const s of [-1, 1]) b.quad(V(s * 0.63, 0.55, 0.55), V(s * 0.63, 0.55, -0.2), V(s * 0.63, 0.82, -0.2), V(s * 0.63, 0.95, 0.55), paint, { double: true });
  if (driver) person(b, { x: 0, y: 0.18, z: 0.34, pose: 'sit', outfit: 'shirt', top: '#8a8f7a', bottom: '#3a3630', head: 'hair', h: 1.62 });
  if (riders > 0) person(b, { x: -0.2, y: 0.18, z: -0.72, pose: 'sit', outfit: 'sari', top: '#b02858', bottom: '#2a7a6a', head: 'odhni', headColor: '#c8326a', h: 1.6, seed: 4 });
  if (riders > 1) person(b, { x: 0.26, y: 0.18, z: -0.72, pose: 'sit', outfit: 'kurta', top: '#d9d0bc', bottom: '#d9d0bc', head: 'hair', h: 1.68, seed: 8 });
}

// pedal rickshaw with a folded hood
function cycleRickshaw(b, { frame = '#1d4a8a', hood = '#b0322a', rider = true, passenger = false } = {}) {
  const m = `metal${frame}`;
  wheel(b, 0, 0.34, 1.0, 0.34, { spokes: 16, w: 0.045 });
  for (const s of [-1, 1]) wheel(b, s * 0.55, 0.34, -0.55, 0.34, { spokes: 16, w: 0.045 });
  b.beam(V(0, 0.34, 1.0), V(0, 0.92, 0.76), 0.05, m).beam(V(0, 0.92, 0.76), V(0, 0.45, 0.22), 0.05, m).beam(V(0, 0.45, 0.22), V(0, 0.45, -0.55), 0.06, m);
  b.beam(V(0, 0.45, 0.22), V(0, 0.95, 0.2), 0.045, m).beam(V(0, 0.9, 0.66), V(0, 0.45, 0.22), 0.04, m);
  b.beam(V(-0.28, 1.04, 0.72), V(0.28, 1.04, 0.72), 0.035, 'metal#c9ccd2').beam(V(0, 0.92, 0.76), V(0, 1.04, 0.72), 0.035, m);
  b.box(-0.09, 0.95, 0.14, 0.09, 1.0, 0.34, 'paint#1b1b1e');
  b.box(-0.5, 0.52, -0.82, 0.5, 0.6, -0.32, `paint${frame}`, { bottom: true });
  b.box(-0.45, 0.6, -0.78, 0.45, 0.72, -0.34, `fabric${hood}`);
  b.box(-0.48, 0.6, -0.88, 0.48, 1.2, -0.79, `fabric${hood}`);
  for (const s of [-1, 1]) b.box(s * 0.48 - 0.04, 0.55, -0.82, s * 0.48 + 0.04, 0.9, -0.32, `paint${frame}`);
  grid(b, 6, 6, (i, j) => {
    const u = i / 6 * 2 - 1, v = j / 6, a = v * 2.2 - 0.5;
    return V(u * 0.55, 1.2 + 0.55 * Math.cos(a), -0.72 - 0.42 * Math.sin(a) * 0.9 - 0.02);
  }, `fabric${hood}`, { flip: true });
  grid(b, 6, 6, (i, j) => {
    const u = i / 6 * 2 - 1, v = j / 6, a = v * 2.2 - 0.5;
    return V(u * 0.56, 1.21 + 0.56 * Math.cos(a), -0.72 - 0.43 * Math.sin(a) * 0.9 - 0.02);
  }, `fabric${hood}`);
  if (rider) person(b, { x: 0, y: 0.5, z: 0.18, pose: 'sit', outfit: 'shirt', top: '#7a8a9a', bottom: '#555048', head: 'turban', headColor: '#e0d8c0', h: 1.6, tail: false });
  if (passenger) person(b, { x: 0.05, y: 0.22, z: -0.6, pose: 'sit', outfit: 'sari', top: '#1f7a6a', bottom: '#c8781e', head: 'odhni', headColor: '#c8781e', h: 1.6, seed: 5 });
}

// two-wheeled cart behind a horse, donkey, bullock or camel
function cartBody(b, { x = 0, z = 0, wheelR = 0.55, bed = 'wood#8a6a44', rail = true, load } = {}) {
  for (const s of [-1, 1]) wheel(b, x + s * 0.72, wheelR, z, wheelR, { tyre: 'wood#3a2a1c', rim: 'wood#6a4a2c', spokes: 12, w: 0.08 });
  b.box(x - 0.62, wheelR + 0.05, z - 0.95, x + 0.62, wheelR + 0.14, z + 0.8, bed, { bottom: true });
  if (rail) for (const s of [-1, 1]) {
    b.beam(V(x + s * 0.6, wheelR + 0.45, z - 0.95), V(x + s * 0.6, wheelR + 0.45, z + 0.8), 0.06, bed);
    for (let i = 0; i <= 4; i++) b.beam(V(x + s * 0.6, wheelR + 0.12, z - 0.93 + i * 0.43), V(x + s * 0.6, wheelR + 0.45, z - 0.93 + i * 0.43), 0.045, bed);
  }
}
function tonga(b, { seed = 3 } = {}) {
  cartBody(b, { z: -0.9, wheelR: 0.62, bed: 'paint#7a2a22', rail: false });
  for (const s of [-1, 1]) {
    b.beam(V(s * 0.5, 0.75, -0.2), V(s * 0.34, 0.98, 1.6), 0.06, 'wood#5a3a24');
    b.beam(V(s * 0.6, 0.75, -1.85), V(s * 0.6, 1.05, -1.85), 0.05, 'wood#5a3a24');
  }
  // arched canopy
  for (const s of [-1, 1]) for (const z of [-1.7, -0.2]) b.beam(V(s * 0.6, 0.75, z), V(s * 0.6, 1.9, z), 0.045, 'metal#3a3d42');
  grid(b, 8, 6, (i, j) => {
    const u = i / 8 * 2 - 1, v = j / 6;
    return V(u * 0.68, 1.88 + 0.22 * (1 - u * u), lerp(0.0, -1.9, v));
  }, 'fabric#1f4a7a');
  b.box(-0.58, 0.75, -1.2, 0.58, 0.95, -0.85, 'fabric#8a2a22');
  person(b, { x: 0, y: 0.32, z: -0.1, pose: 'sit', outfit: 'kurta', top: '#e2d8c4', bottom: '#8a8478', head: 'turban', headColor: '#c8a040', h: 1.65, seed });
  passengers(b, [{ x: -0.25, y: 0.45, z: -1.35, ry: Math.PI, pose: 'sit', outfit: 'shirt', top: '#4a6a8a', head: 'hair', h: 1.7, seed: seed + 2 }]);
  beast(b, 'horse', { z: 1.35, s: 0.92, pose: 'walk', coat: '#7a4a2a', seed, cloth: '#a8322a', trim: '#e8c04a' });
  b.beam(V(0, 1.25, 2.05), V(0, 1.5, 2.1), 0.03, 'paint#c8321e');
  ball(b, 0, 1.55, 2.1, 0.05, 0.09, 0.05, 'fabric#d8361e');
}
function bullockCart(b, { load = 'hay', seed = 6 } = {}) {
  cartBody(b, { z: -1.0, wheelR: 0.66 });
  const r = rng(seed);
  if (load === 'hay') {
    ball(b, 0, 1.3, -1.1, 0.85, 0.6, 1.15, 'thatch#c8a860', { seg: 12, rings: 8 });
    for (let i = 0; i < 160; i++) {
      const a = r() * TAU, l = r() * 2 - 1;
      const p = V(Math.sin(a) * 0.82 * Math.sqrt(1 - l * l * 0.7), 1.3 + Math.cos(a) * 0.55, -1.1 + l * 1.05);
      b.blade(p, p.clone().add(V(0.02, 0, 0.02)), p.clone().add(V((r() - 0.5) * 0.4, (r() - 0.6) * 0.3, (r() - 0.5) * 0.4)), 'thatch#d8b868');
    }
  } else for (let i = 0; i < 9; i++) sack(b, r, (i % 3 - 1) * 0.36, 0.8 + Math.floor(i / 6) * 0.3, -1.5 + (Math.floor(i / 3) % 2) * 0.55, '#d0b070', 0.2);
  for (const s of [-1, 1]) b.beam(V(s * 0.5, 0.8, -0.3), V(s * 0.72, 1.18, 1.55), 0.07, 'wood#5a3a24');
  b.beam(V(-0.8, 1.2, 1.5), V(0.8, 1.2, 1.5), 0.09, 'wood#5a3a24');
  for (const s of [-1, 1]) beast(b, 'cow', { x: s * 0.46, z: 1.1, s: 0.86, pose: 'walk', coat: '#d9d3c6', seed: seed + s });
  person(b, { x: 0.1, y: 0.38, z: -0.15, pose: 'sit', outfit: 'dhoti', top: '#d8cdb4', bottom: '#e8e2d0', head: 'turban', headColor: '#c23a2a', h: 1.65, seed });
}
function camelCart(b, { seed = 9 } = {}) {
  cartBody(b, { z: -1.6, wheelR: 0.62, rail: true, bed: 'wood#8a6a44' });
  const r = rng(seed);
  for (let i = 0; i < 8; i++) sack(b, r, (i % 2 ? 0.3 : -0.3), 0.78 + Math.floor(i / 4) * 0.32, -2.3 + (Math.floor(i / 2) % 2) * 0.55, '#b89058', 0.24);
  for (const s of [-1, 1]) b.beam(V(s * 0.46, 0.85, -0.7), V(s * 0.5, 1.55, 0.95), 0.07, 'wood#5a3a24');
  beast(b, 'camel', { z: 0.75, pose: 'walk', seed, coat: '#b58a58', cloth: '#b02a2a', trim: '#e8c04a', cloth2: '#2a5a9a' });
  person(b, { x: 0, y: 0.45, z: -0.95, pose: 'sit', outfit: 'kurta', top: '#ded4bc', bottom: '#cabfa6', head: 'turban', headColor: '#e0601e', h: 1.66, seed, beard: '#c8c0b0' });
}
// open horse carriage used in the Petra Siq and Jaipur / Agra streets
function horseCarriage(b, { coat = '#d0c4ac', seed = 4, canopy = '#8a2a22' } = {}) {
  cartBody(b, { z: -1.0, wheelR: 0.55, bed: 'paint#3a2418', rail: false });
  b.box(-0.6, 0.68, -1.85, 0.6, 1.15, -1.72, 'paint#3a2418');
  b.box(-0.55, 0.68, -1.72, 0.55, 0.92, -1.3, `fabric${canopy}`);
  for (const s of [-1, 1]) for (const z of [-1.75, -0.5]) b.beam(V(s * 0.56, 0.7, z), V(s * 0.56, 1.95, z), 0.04, 'metal#2a2a2c');
  grid(b, 6, 4, (i, j) => V((i / 6 * 2 - 1) * 0.64, 1.95 + 0.14 * (1 - (i / 6 * 2 - 1) ** 2), lerp(-0.4, -1.85, j / 4)), `fabric${canopy}`);
  for (const s of [-1, 1]) b.beam(V(s * 0.4, 0.66, -0.3), V(s * 0.3, 0.98, 1.3), 0.055, 'wood#4a2e1c');
  person(b, { x: 0, y: 0.35, z: -0.35, pose: 'sit', outfit: 'thobe', top: '#3a3a42', head: 'shemagh', h: 1.72, seed });
  person(b, { x: -0.2, y: 0.4, z: -1.5, pose: 'sit', outfit: 'shirt', top: '#d8d0c0', head: 'cap', headColor: '#3a5a7a', h: 1.7, seed: seed + 1, skin: '#d8ac8c' });
  beast(b, 'horse', { z: 1.1, s: 0.9, pose: 'walk', coat, seed, cloth: '#2a5a5a', trim: '#e8c04a' });
}
