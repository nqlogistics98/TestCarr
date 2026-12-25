
/* =====================================================================================
   GUANAJUATO, MEXICO, at Día de Muertos. Marigold fields and maguey on the road in, the stone
   tunnel-streets, painted houses stacked up both sides of the ravine, the Jardín de la Unión,
   ofrendas and catrinas, and the view from the hillside at dusk.
   ===================================================================================== */
const MX_PAINT = ['#e0551f', '#f2b01e', '#c2255c', '#2a8fc0', '#2f9d74', '#f0809c', '#8a58b0', '#f4e0bc', '#cf3f2b', '#ffd35e'];
const MX_TRIM = ['plaster#f6efdc', 'plaster#a8382a', 'plaster#f6efdc', 'plaster#f0c850'];
const MARIGOLD = ['fabric#ff9a0a', 'fabric#ffb618', 'fabric#f07800', 'fabric#ffa010'];

// a mound or garland of cempasúchil heads
function marigolds(b, rnd, x, y, z, rx, ry, rz, n, size = 0.09) {
  for (let i = 0; i < n; i++) {
    const p = V(x + (rnd() - 0.5) * 2 * rx, y + (rnd() - 0.5) * 2 * ry, z + (rnd() - 0.5) * 2 * rz);
    const a = rnd() * TAU, s = size * (0.7 + rnd() * 0.7), m = pick(rnd, MARIGOLD);
    // three crossed diamonds read as one round pompom from any side
    const h = s * 0.85, e = V(Math.cos(a) * h, 0, Math.sin(a) * h), g = V(-Math.sin(a) * h, 0, Math.cos(a) * h), up = V(0, h, 0);
    for (const [u, v] of [[e, up], [g, up], [e, g]]) {
      card(b, p.clone().add(u), p.clone().add(v), p.clone().sub(u), m, V(0, 1, 0.4).normalize());
      card(b, p.clone().sub(u), p.clone().sub(v), p.clone().add(u), m, V(0, 1, 0.4).normalize());
    }
  }
}
function candle(b, x, y, z, h = 0.22) {
  b.cyl(x, y, z, 0.028, 0.028, h, 'paint#f4ead0', { seg: 6 });
  b.blade(V(x - 0.018, y + h + 0.01, z), V(x + 0.018, y + h + 0.01, z), V(x, y + h + 0.1, z), { l: 'paint', c: '#ffc050', glow: 3, glowColor: '#ffaa30' });
}
function sugarSkull(b, rnd, x, y, z, r = 0.09) {
  ball(b, x, y + r, z, r, 'paint#f8f6ee', { seg: 9, steps: 6 });
  b.box(x - r * 0.55, y, z - r * 0.4, x + r * 0.55, y + r * 0.6, z + r * 0.75, 'paint#f8f6ee');
  const c = pick(rnd, ['#d8247c', '#2a9a8a', '#e8a020', '#5a3ab0']);
  for (const s of [-1, 1]) ball(b, x + s * r * 0.38, y + r * 1.05, z + r * 0.86, r * 0.24, 'paint#1a1410', { seg: 6, steps: 4 });
  for (let i = 0; i < 5; i++) ball(b, x + (i - 2) * r * 0.3, y + r * 1.7 + (i % 2) * r * 0.14, z + r * 0.55, r * 0.13, `paint${c}`, { seg: 5, steps: 3 });
  b.box(x - r * 0.4, y + r * 0.32, z + r * 0.74, x + r * 0.4, y + r * 0.4, z + r * 0.79, `paint${c}`);
}

// a painted Guanajuato house: flat roof, small windows with iron grilles, balconies with geraniums
function mxHouse(b, kit, i) {
  const rnd = kit.rng(200 + i), wall = `plaster${MX_PAINT[i]}`, trim = MX_TRIM[i % 4], floors = [2, 3, 2, 3, 2, 3, 2, 2][i], w = 7.6, d = 7;
  house(b, rnd, {
    w, d, floors, gf: 3.4, fh: 3.1, wall, trim, base: 'rubble#a89478', bays: i % 2 ? 2 : 3, win: i % 3 === 0 ? 'window' : 'shutters#6a4a30', frame: trim,
    door: i % 2, doorFill: ['door#6a3a1c', 'door#3a5a48', 'door#7a2a20'][i % 3], grille: i % 2 === 0, balcony: i % 3 === 2 ? [] : [1], pots: 4,
    bloom: pick(rnd, ['fabric#d8183a', 'fabric#ee3a8a', 'fabric#ff6a10']), ww: 0.48, wh: 0.66,
  });
  const H = 3.4 + (floors - 1) * 3.1, zf = d / 2;
  // a painted band at the foot and a different colour on the side walls
  b.box(-w / 2 - 0.02, 0.14, zf - 0.02, -w / 2 + 0.32, 1.0, zf + 0.06, 'rubble#b8a284');
  if (i % 3 === 0) creeper(b, rnd, -1.6, H + 0.6, zf + 0.12, 3, 3.6, 260, ['fabric#d8247c', 'fabric#ee4a93']);
  if (i % 2 === 1) { // a roof terrace room in another colour, as the hill houses grow
    b.box(-w / 2 + 0.3, H + 0.2, -d / 2 + 0.2, 0.6, H + 2.6, -0.4, `plaster${MX_PAINT[(i + 3) % 10]}`);
    b.quad(V(-w / 2 + 1, H + 0.9, -0.37), V(-w / 2 + 2, H + 0.9, -0.37), V(-w / 2 + 2, H + 2.1, -0.37), V(-w / 2 + 1, H + 2.1, -0.37), 'window');
  }
  lampBracket(b, w / 2 - 0.5, 3.0, zf);
  if (i % 4 === 1) { // marigolds and candles by the door for the night of the dead
    marigolds(b, rnd, -0.9, 0.3, zf + 0.3, 0.3, 0.12, 0.2, 60);
    candle(b, -0.45, 0.14, zf + 0.35); candle(b, -1.3, 0.14, zf + 0.3, 0.3);
  }
}
// the little cubes that climb the hillsides: light models, windows lit at night
function mxHill(b, kit, i) {
  const rnd = kit.rng(260 + i), w = 6 + (i % 3), d = 5.5, H = 3 + (i % 2) * 2.8;
  const wall = `plaster${MX_PAINT[(i * 3 + 1) % 10]}`;
  b.box(-w / 2, -5, -d / 2, w / 2, H, d / 2, wall, { top: false });
  b.box(-w / 2, H - 0.01, -d / 2, w / 2, H + 0.01, d / 2, 'concrete#9a8a78');
  b.box(-w / 2 - 0.05, H, d / 2 - 0.2, w / 2 + 0.05, H + 0.5, d / 2 + 0.05, MX_TRIM[i % 4]);
  for (let fl = 0; fl < (H > 4 ? 2 : 1); fl++) {
    for (let k = 0; k < 3; k++) {
      if (rnd() < 0.2) continue;
      const x = -w / 2 + 0.6 + (k * (w - 2)) / 2;
      b.quad(V(x, 0.9 + fl * 2.7, d / 2 + 0.02), V(x + 0.8, 0.9 + fl * 2.7, d / 2 + 0.02), V(x + 0.8, 2.2 + fl * 2.7, d / 2 + 0.02), V(x, 2.2 + fl * 2.7, d / 2 + 0.02), rnd() < 0.5 ? 'window' : 'shutters#5a7a8a');
    }
    const s = rnd() < 0.5 ? 1 : -1;
    b.quad(V(s * (w / 2 + 0.02), 0.9 + fl * 2.7, s * 1), V(s * (w / 2 + 0.02), 0.9 + fl * 2.7, -s * 0.1), V(s * (w / 2 + 0.02), 2.2 + fl * 2.7, -s * 0.1), V(s * (w / 2 + 0.02), 2.2 + fl * 2.7, s * 1), 'window');
  }
  if (rnd() < 0.6) b.cyl(rnd() * 2 - 1, H, -1, 0.55, 0.55, 1.1, 'paint#2a2c30', { seg: 8 });
  if (i % 3 === 0) b.box(-w / 2 + 0.3, H, -d / 2 + 0.3, 0.4, H + 2.2, 0.2, `plaster${MX_PAINT[(i + 5) % 10]}`);
}

// an ofrenda: three draped steps of marigolds, candles, sugar skulls, bread of the dead and fruit
function ofrenda(b, rnd, { w = 2.4, arch: withArch = true } = {}) {
  const cloth = ['fabric#7a2a8a', 'fabric#e8e0d0', 'fabric#c8185a'];
  for (let k = 0; k < 3; k++) {
    const y = 0.5 + k * 0.42, z = -k * 0.38, hw = w / 2 - k * 0.14;
    b.box(-hw, 0, z - 0.42, hw, y, z, cloth[k], { top: true });
    for (let i = 0; i < Math.floor(hw * 2 / 0.24); i++) { // papel picado valance
      const x = -hw + i * 0.24 + 0.02;
      b.blade(V(x, y, z + 0.015), V(x + 0.2, y, z + 0.015), V(x + 0.1, y - 0.22, z + 0.015), `fabric${MX_PAINT[(i + k) % 7]}`);
    }
    for (let x = -hw + 0.2; x < hw - 0.1; x += 0.36) {
      const r = rnd();
      if (r < 0.3) candle(b, x, y, z - 0.2, 0.14 + rnd() * 0.2);
      else if (r < 0.52) sugarSkull(b, rnd, x, y, z - 0.2);
      else if (r < 0.7) { ball(b, x, y + 0.07, z - 0.2, 0.11, 'paint#b8741e', { seg: 9, steps: 5, sy: 0.6 }); for (const a of [0, Math.PI / 2]) b.beam(V(x - Math.cos(a) * 0.1, y + 0.13, z - 0.2 - Math.sin(a) * 0.1), V(x + Math.cos(a) * 0.1, y + 0.13, z - 0.2 + Math.sin(a) * 0.1), 0.028, 'paint#d8a860'); }
      else if (r < 0.85) for (let q = 0; q < 3; q++) ball(b, x + (q - 1) * 0.09, y + 0.055, z - 0.18, 0.06, 'paint#e8901a', { seg: 7, steps: 4 });
      else marigolds(b, rnd, x, y + 0.09, z - 0.2, 0.12, 0.07, 0.1, 24, 0.07);
    }
  }
  // framed remembrance pictures (plain silhouettes) on the top step
  for (const x of [-0.42, 0.42]) {
    b.box(x - 0.19, 1.34, -1.02, x + 0.19, 1.82, -0.98, 'wood#5a3a1c');
    b.box(x - 0.15, 1.38, -0.985, x + 0.15, 1.78, -0.975, 'paint#c8b490');
    ball(b, x, 1.63, -0.985, 0.065, 'paint#6a543a', { seg: 7, steps: 4 });
    b.tri(V(x - 0.11, 1.38, -0.96), V(x + 0.11, 1.38, -0.96), V(x, 1.56, -0.96), 'paint#6a543a');
  }
  for (let k = 0; k < 9; k++) candle(b, -w / 2 + 0.15 + k * (w - 0.3) / 8, 0, 0.3 + (k % 2) * 0.14, 0.16 + (k % 3) * 0.07);
  marigolds(b, rnd, 0, 0.06, 0.55, w / 2, 0.04, 0.18, 130);
  if (withArch) {
    const r = w / 2 + 0.05;
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI;
      marigolds(b, rnd, Math.cos(a) * r, 1.05 + Math.sin(a) * 1.55, -0.95, 0.13, 0.13, 0.08, 16, 0.085);
    }
    for (const s of [-1, 1]) for (let y = 0.1; y < 1.05; y += 0.14) marigolds(b, rnd, s * r, y, -0.95, 0.08, 0.07, 0.08, 9);
  }
}

// La Catrina: a skeleton lady in a long gown and a great flowered hat
function catrina(b, rnd, { dress = '#8a1a4a', hat = '#1a1418', scale = 1 } = {}) {
  const S = (v) => v * scale, bone = 'paint#f2eee2';
  b.lathe(0, 0, 0, [[S(0.55), 0], [S(0.42), S(0.35)], [S(0.2), S(0.85)], [S(0.14), S(1.1)]], `fabric${dress}`, { seg: 14 });
  for (let k = 0; k < 3; k++) b.lathe(0, S(0.08 + k * 0.24), 0, [[S(0.55 - k * 0.09), 0], [S(0.5 - k * 0.09), S(0.05)]], 'fabric#1a1014', { seg: 14 });
  b.lathe(0, S(1.1), 0, [[S(0.13), 0], [S(0.2), S(0.25)], [S(0.19), S(0.34)], [S(0.05), S(0.42)]], `fabric${dress}`, { seg: 12 });
  b.cyl(0, S(1.5), 0, S(0.035), S(0.03), S(0.09), bone, { seg: 6 });
  ball(b, 0, S(1.71), S(0.01), S(0.14), bone, { seg: 12, steps: 8, sy: 1.12 });
  b.box(S(-0.065), S(1.55), S(0.02), S(0.065), S(1.62), S(0.12), bone);
  for (const s of [-1, 1]) {
    ball(b, s * S(0.055), S(1.73), S(0.123), S(0.038), 'paint#140c10', { seg: 7, steps: 4 });
    tube(b, [V(s * S(0.18), S(1.4), 0), V(s * S(0.36), S(1.14), S(0.06)), V(s * S(0.16), S(1.12), S(0.24))], S(0.045), S(0.022), bone, 6);
    ball(b, s * S(0.15), S(1.12), S(0.26), S(0.038), bone, { seg: 6, steps: 3 });
  }
  b.box(S(-0.015), S(1.66), S(0.135), S(0.015), S(1.69), S(0.15), 'paint#140c10');
  b.box(S(-0.055), S(1.6), S(0.12), S(0.055), S(1.615), S(0.128), 'paint#2a1a14');
  b.lathe(0, S(1.82), 0, [[S(0.5), 0], [S(0.5), S(0.03)], [S(0.17), S(0.05)], [S(0.15), S(0.2)], [S(0.01), S(0.23)]], `fabric${hat}`, { seg: 16 });
  for (let i = 0; i < 22; i++) {
    const a = rnd() * TAU, r = S(0.14 + rnd() * 0.22);
    ball(b, Math.cos(a) * r, S(1.9 + rnd() * 0.06), Math.sin(a) * r, S(0.045 + rnd() * 0.035), `paint${pick(rnd, ['#ff8a10', '#e8185a', '#f8c020', '#f4ece0'])}`, { seg: 6, steps: 4 });
  }
  for (let i = 0; i < 4; i++) tube(b, [V(S(0.2), S(1.9), S(-0.1)), V(S(0.45 + i * 0.07), S(2.2 - i * 0.05), S(-0.25)), V(S(0.7 + i * 0.05), S(2.1 - i * 0.12), S(-0.45))], S(0.035), S(0.005), 'fabric#6a2a8a', 4);
}

// clipped Indian laurel of the Jardín de la Unión: a square canopy on a short trunk
function mxLaurel(b, kit, far = false) {
  const rnd = kit.rng(290);
  b.cyl(0, -0.3, 0, 0.22, 0.17, 3.2, 'bark#8a7a68', { seg: far ? 5 : 8 });
  const n = far ? 40 : 330, s = far ? 0.75 : 0.3;
  for (let i = 0; i < n; i++) {
    let x = rnd() * 2 - 1, y = rnd() * 2 - 1, z = rnd() * 2 - 1;
    const k = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)), push = (0.8 + rnd() * 0.2) / k;
    x *= push; y *= push; z *= push;
    const p = V(x * 1.9, 3.75 + y * 1.0, z * 1.9), nrm = V(x, y + 0.5, z).normalize();
    const t = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(s);
    card(b, p.clone().add(t), p.clone().add(V(-t.z, t.x, t.y).multiplyScalar(0.7)), p.clone().sub(t), y > 0.4 ? 'leaf#4f7a2a' : rnd() < 0.5 ? 'leaf#35581e' : 'leaf#40661f', nrm);
  }
}

// a stone donkey-track vault: one 4 m ring of the underground street
function mxVault(b, half, i) {
  const r = half + 1.6, spring = 2.6, seg = 12, stone = i % 5 === 0 ? 'stone#a8957a' : 'rubble#b8a082', dark = 'rubble#8a765c';
  for (const s of [-1, 1]) {
    // the walls, facing inwards
    b.quad(V(s * r, -0.3, s * 2.05), V(s * r, -0.3, -s * 2.05), V(s * r, spring, -s * 2.05), V(s * r, spring, s * 2.05), stone, { double: true });
    for (let y = 0.5; y < spring - 0.3; y += 0.55) b.box(s * r - 0.04, y, -2.05, s * r + 0.04, y + 0.05, 2.05, dark); // courses of the stonework
    // the stone pavement up to the wall, and the lamps that light the tunnel
    const x0 = Math.min(s * half, s * r), x1 = Math.max(s * half, s * r);
    b.quad(V(x0, 0.03, 2.05), V(x1, 0.03, 2.05), V(x1, 0.03, -2.05), V(x0, 0.03, -2.05), 'paving#8a7660', { double: true });
    if (i === 0) b.box(s * r - 0.16, 2.0, -0.18, s * r + 0.16, 2.35, 0.18, { l: 'glass', c: '#ffe0a0', glow: 3.5, glowColor: '#ffb850' }, { bottom: true });
    b.box(s * r - 0.12, spring - 0.14, -2.05, s * r + 0.12, spring + 0.05, 2.05, 'stone#c8b696', { bottom: true });
  }
  for (let k = 0; k < seg; k++) {
    const a = (k / seg) * Math.PI, c = ((k + 1) / seg) * Math.PI;
    const p = (t, z) => V(Math.cos(t) * r, spring + Math.sin(t) * r * 0.62, z);
    b.quad(p(a, -2.05), p(c, -2.05), p(c, 2.05), p(a, 2.05), i % 4 === 0 ? 'stone#b8a486' : dark, { double: true });
  }
}
// the arched stone mouth of a tunnel, facing +z
function mxPortal(b, kit, half, region) {
  const r = half + 1.6, spring = 2.6, rnd = kit.rng(300);
  for (const s of [-1, 1]) {
    b.box(s * r, -1, -0.6, s * (r + 1.1), spring, 0.5, 'stone#c0ac8c');
    b.box(s * (r + 1.1), -1, -0.8, s * (r + 9), spring + 3.6, 0.1, 'rubble#a8906c');
    b.box(s * (r + 9), -4, -1.2, s * (r + 16), spring + 1.6, -0.4, 'rubble#9a8262');
  }
  const top = spring + r * 0.62 + 2.6, seg = 16;
  for (let k = 0; k < seg; k++) {
    const a = Math.PI - (k / seg) * Math.PI, c = Math.PI - ((k + 1) / seg) * Math.PI;
    const p = V(Math.cos(a) * r, spring + Math.sin(a) * r * 0.62, 0.3), q = V(Math.cos(c) * r, spring + Math.sin(c) * r * 0.62, 0.3);
    b.quad(p, q, V(q.x, top, 0.3), V(p.x, top, 0.3), 'rubble#b09878');
    // voussoirs
    const P = V(Math.cos(a) * (r + 0.75), spring + Math.sin(a) * (r * 0.62 + 0.75), 0.55), Q = V(Math.cos(c) * (r + 0.75), spring + Math.sin(c) * (r * 0.62 + 0.75), 0.55);
    b.quad(V(p.x, p.y, 0.55), V(q.x, q.y, 0.55), Q, P, k % 2 ? 'stone#d8c4a0' : 'stone#c0aa88');
  }
  b.box(-r - 1.1, top, -0.8, r + 1.1, top + 0.4, 0.6, 'stone#d8c8a8', { bottom: true });
  for (let k = 0; k < 4; k++) creeper(b, rnd, -r + k * (r * 2) / 3, top + 0.4, 0.5, 1.8, 2.2, 90, ['fabric#d8247c', 'leaf#5a8a2a']);
  b.sign(region, 0, top - 0.75, 0.6, { width: 4.2, back: false });
}

// the Teatro Juárez: twelve columns, a frieze with eight muses above, lions on the steps
function mxTeatro(b) {
  const stone = 'stone#d9c8a0', trim = 'plaster#efe2c0', green = { l: 'metal', c: '#4a6a58', metal: 0.7, rough: 0.45 };
  b.box(-14, -3, -10, 14, 1.8, 2, 'stone#8a9a7a');
  for (let k = 0; k < 9; k++) b.box(-11 - k * 0.12, 1.8 - (k + 1) * 0.2, 2 + k * 0.42, 11 + k * 0.12, 1.8 - k * 0.2, 2.45 + k * 0.42, 'stone#c8b890');
  b.facade({ x0: -12.5, x1: 12.5, y0: 1.8, z: -2.2, floors: 2, fh: 4.4, bays: 7, wall: 'plaster#a8382a', win: 'archwindow', frame: trim, door: [2, 3, 4], doorFill: 'door#5a3418', ww: 0.55 });
  for (const s of [-1, 1]) b.quad(V(s * 12.5, 1.8, -2.2 * s), V(s * 12.5, 1.8, -10), V(s * 12.5, 10.6, -10), V(s * 12.5, 10.6, -2.2 * s), stone, { double: true });
  b.box(-12.5, 1.8, -10, 12.5, 10.6, -2.3, stone, { top: true });
  for (let k = 0; k < 12; k++) column(b, -11.6 + k * 2.11, 1.8, 0.9, 8.4, 0.38, trim, 12);
  b.box(-13, 10.2, -3, 13, 11.6, 1.7, trim, { bottom: true });
  for (let x = -12.6; x < 12.6; x += 0.7) b.box(x, 11.6, 1.45, x + 0.3, 11.85, 1.75, stone);
  b.box(-13.2, 11.85, -10.2, 13.2, 12.4, 1.95, stone, { bottom: true });
  for (let k = 0; k < 8; k++) {
    const x = -10.5 + k * 3;
    b.box(x - 0.4, 12.4, 0.6, x + 0.4, 13.0, 1.4, trim);
    b.lathe(x, 13.0, 1.0, [[0.42, 0], [0.2, 0.9], [0.16, 1.45], [0.26, 1.75], [0.08, 1.95]], green, { seg: 9 });
    ball(b, x, 15.14, 1.0, 0.17, green, { seg: 8, steps: 5 });
    b.beam(V(x + 0.18, 14.6, 1.05), V(x + 0.55, 15.3 + (k % 2) * 0.3, 1.2), 0.08, green);
    b.beam(V(x - 0.18, 14.6, 1.05), V(x - 0.42, 14.1, 1.35), 0.08, green);
  }
  for (const s of [-1, 1]) {
    b.box(s * 12.4 - 0.7, -1, 2.4, s * 12.4 + 0.7, 1.7, 4.8, stone);
    b.at(s * 12.4, 0.45, 3.6, 0, () => { // bronze lion lying
      tube(b, [V(0, 1.55, -0.9), V(0, 1.65, 0.1), V(0, 1.9, 0.55)], 0.3, 0.36, green, 9);
      ball(b, 0, 2.25, 0.75, 0.36, green); ball(b, 0, 2.2, 1.06, 0.15, green, { seg: 7, steps: 4 });
      for (const q of [-1, 1]) tube(b, [V(q * 0.25, 1.5, 0.4), V(q * 0.27, 1.36, 1.2)], 0.12, 0.1, green, 7);
    });
    for (const z of [3, 4.6]) b.at(s * 11.2, 1.0, z, 0, () => lamp(b, { h: 3, iron: 'metal#1e2a24' }));
  }
}
// the Basilica of Our Lady of Guanajuato: ochre front, red trim, two unlike towers and a dome
function mxBasilica(b) {
  const ochre = 'plaster#e8a832', red = 'plaster#a8321e', stone = 'stone#e8d4a8';
  b.box(-9, -3, -16, 9, 1.0, 1, 'stone#a89878');
  for (let k = 0; k < 6; k++) b.box(-6, 1 - (k + 1) * 0.2, 1 + k * 0.4, 6, 1 - k * 0.2, 1.4 + k * 0.4, 'stone#c8b490');
  b.facade({ x0: -5, x1: 5, y0: 1, z: 0, floors: 1, fh: 6.4, bays: 3, wall: ochre, win: 'archwindow', door: 1, doorFill: 'door#4a2a14', frame: stone, ww: 0.4, wh: 0.5 });
  b.facade({ x0: -5, x1: 5, y0: 7.4, z: 0, floors: 1, fh: 4.4, bays: 3, wall: ochre, win: 'archwindow', frame: stone, ww: 0.4 });
  for (const x of [-2.2, -1.3, 1.3, 2.2]) column(b, x, 1, 0.45, 5.4, 0.22, stone, 8);
  for (const x of [-1.6, 1.6]) column(b, x, 7.4, 0.3, 3.6, 0.18, stone, 8);
  for (const y of [7.2, 11.6]) b.box(-5.2, y, -0.4, 5.2, y + 0.45, 0.6, red, { bottom: true });
  b.tri(V(-3, 12.05, 0.1), V(3, 12.05, 0.1), V(0, 14, 0.1), ochre);
  b.beam(V(-3.1, 12.1, 0.2), V(0, 14.1, 0.2), 0.3, stone); b.beam(V(3.1, 12.1, 0.2), V(0, 14.1, 0.2), 0.3, stone);
  b.beam(V(0, 14.1, 0.1), V(0, 15.2, 0.1), 0.1, 'metal#2a2a2a'); b.beam(V(-0.3, 14.85, 0.1), V(0.3, 14.85, 0.1), 0.1, 'metal#2a2a2a');
  b.box(-5, 1, -16, 5, 11.6, -0.1, ochre);
  for (const [x, levels] of [[-7, 3], [7, 2]]) {
    b.box(x - 2, 1, -4, x + 2, 11.6, 0.2, ochre);
    b.quad(V(x - 0.5, 8, 0.25), V(x + 0.5, 8, 0.25), V(x + 0.5, 9.8, 0.25), V(x - 0.5, 9.8, 0.25), 'archwindow');
    b.box(x - 2.2, 11.6, -4.2, x + 2.2, 12.1, 0.4, red, { bottom: true });
    for (let l = 0; l < levels; l++) {
      const y = 12.1 + l * 3.5, q = 1.6 - l * 0.3;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * q - 0.3, y, -1.9 + sz * q - 0.3, x + sx * q + 0.3, y + 3.0, -1.9 + sz * q + 0.3, ochre);
      for (const a of [0, 1, 2, 3]) b.at(x, y, -1.9, (a * Math.PI) / 2, () => arch(b, 0, 2.0, q, q - 0.35, 0.35, 0.3, stone, { seg: 8 }));
      b.cyl(x, y + 1.2, -1.9, 0.45, 0.3, 0.7, 'metal#4a3a1c', { seg: 9 });
      b.box(x - q - 0.45, y + 3.0, -1.9 - q - 0.45, x + q + 0.45, y + 3.5, -1.9 + q + 0.45, stone, { bottom: true });
    }
    const y = 12.1 + levels * 3.5;
    b.dome(x, y, -1.9, 1.1, red, { h: 1.5, seg: 14 });
    b.cyl(x, y + 1.45, -1.9, 0.25, 0.2, 0.6, stone, { seg: 8 });
    b.beam(V(x, y + 2, -1.9), V(x, y + 3, -1.9), 0.08, 'metal#2a2a2a'); b.beam(V(x - 0.3, y + 2.65, -1.9), V(x + 0.3, y + 2.65, -1.9), 0.08, 'metal#2a2a2a');
  }
  b.cyl(0, 11.6, -10, 4.2, 4.2, 3.2, ochre, { seg: 8 });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + TAU / 16; b.at(0, 0, -10, -a + Math.PI / 2, () => b.quad(V(-0.6, 12.1, 3.92), V(0.6, 12.1, 3.92), V(0.6, 14.2, 3.92), V(-0.6, 14.2, 3.92), 'archwindow')); }
  b.cyl(0, 14.8, -10, 4.5, 4.5, 0.4, stone, { seg: 8 });
  b.dome(0, 15.2, -10, 4.1, red, { h: 4.4, seg: 20 });
  b.cyl(0, 19.4, -10, 0.9, 0.8, 1.6, ochre, { seg: 8 });
  b.dome(0, 21, -10, 0.9, red, { seg: 10 });
  b.beam(V(0, 21.8, -10), V(0, 23.2, -10), 0.1, 'metal#2a2a2a');
}
// the wrought-iron bandstand
function mxKiosk(b) {
  const iron = 'metal#2a4a3c';
  b.cyl(0, -0.5, 0, 3.6, 3.4, 1.5, 'stone#b8a486', { seg: 8 });
  b.cyl(0, 1.0, 0, 3.55, 3.55, 0.12, 'stone#d8c8a8', { seg: 8 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU, c = ((k + 1) / 8) * TAU, p = V(Math.sin(a) * 3.0, 1.12, Math.cos(a) * 3.0), q = V(Math.sin(c) * 3.0, 1.12, Math.cos(c) * 3.0);
    b.cyl(p.x, 1.12, p.z, 0.08, 0.06, 2.7, iron, { seg: 7 });
    b.railing(p.clone(), q.clone(), 0.85, iron, { gap: 0.19 });
    for (let i = 0; i < 6; i++) {
      const u = i / 6, v = (i + 1) / 6, y = (t) => 3.82 - 0.55 * (1 - Math.sin(Math.PI * t));
      b.beam(p.clone().lerp(q, u).setY(y(u)), p.clone().lerp(q, v).setY(y(v)), 0.06, iron);
    }
  }
  b.lathe(0, 3.82, 0, [[3.75, 0], [3.5, 0.22], [2.2, 0.62], [1.0, 1.2], [0.35, 1.75], [0.12, 2.0]], { l: 'metal', c: '#3a6252', metal: 0.5, rough: 0.5 }, { seg: 8, flat: true });
  b.lathe(0, 5.82, 0, [[0.18, 0], [0.24, 0.2], [0.04, 0.45], [0.03, 1.0]], 'metal#c8a848', { seg: 8 });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + TAU / 16; ball(b, Math.sin(a) * 2.7, 3.45, Math.cos(a) * 2.7, 0.14, { l: 'glass', c: '#fff0d0', glow: 2.4, glowColor: '#ffd090' }, { seg: 7, steps: 4 }); }
}
// Mercado Hidalgo: the iron-and-glass market hall with its clock tower
function mxMercado(b, sign) {
  const pink = 'stone#d8b096', iron = 'metal#4a5a52';
  b.box(-13, -3, -16, 13, 0.4, 0.4, 'stone#a89480');
  for (const x of [-12.2, -7.4, -2.8, 2.8, 7.4, 12.2]) b.box(x - 0.8, 0.4, -0.6, x + 0.8, 6.6, 0.2, pink);
  for (const [x, r] of [[-9.8, 1.6], [-5.1, 1.5], [0, 2.0], [5.1, 1.5], [9.8, 1.6]]) {
    arch(b, x, 4.2, -0.2, r, 0.45, 0.8, 'stone#e8c8aa', { seg: 12 });
    spandrel(b, x, 4.2, 0.0, r + 0.4, 6.6, pink, 12);
    for (let k = -3; k <= 3; k++) b.beam(V(x + (k * r) / 4, 2.9, -0.5), V(x + (k * r) / 4, 4.2 + Math.sqrt(Math.max(0, 1 - (k / 4) ** 2)) * r, -0.5), 0.05, iron);
    b.quad(V(x - r, 4.15, -0.55), V(x + r, 4.15, -0.55), V(x + r, 4.3, -0.55), V(x - r, 4.3, -0.55), iron);
  }
  b.box(-13, 6.6, -16, 13, 7.3, 0.4, 'stone#e8d0b4', { bottom: true });
  // the long barrel roof of glass and iron
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI, c = ((k + 1) / 14) * Math.PI, p = (t, z) => V(Math.cos(t) * 9.5, 7.3 + Math.sin(t) * 5.2, z);
    b.quad(p(a, -15.5), p(a, -1), p(c, -1), p(c, -15.5), 'glass#8ab0b0', { double: true });
    b.beam(p(a, -0.95), p(c, -0.95), 0.18, iron);
    b.tri(p(c, -1), p(a, -1), V(0, 7.3, -1), 'glass#7aa0a8');
    b.beam(V(0, 7.3, -0.9), p(a, -0.9), 0.08, iron);
  }
  b.box(-2, 7.3, -2.4, 2, 13.6, 0.0, pink);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU, c = ((k + 1) / 24) * TAU;
    b.tri(V(0, 11.5, 0.06), V(Math.cos(a) * 1.25, 11.5 + Math.sin(a) * 1.25, 0.06), V(Math.cos(c) * 1.25, 11.5 + Math.sin(c) * 1.25, 0.06), { l: 'paint', c: '#f6f0dc', glow: 1.2 });
  }
  b.beam(V(0, 11.5, 0.1), V(0, 12.5, 0.1), 0.09, 'metal#1a1a1a'); b.beam(V(0, 11.5, 0.1), V(0.62, 11.2, 0.1), 0.11, 'metal#1a1a1a');
  b.box(-2.3, 13.6, -2.7, 2.3, 14.1, 0.3, 'stone#e8d0b4', { bottom: true });
  b.hip(0, 14.1, -1.2, 4.4, 2.8, 2.6, 'metal#5a7a6a', { over: 0.2 });
  b.sign(sign, 0, 8.4, 0.08, { width: 3.8, back: false });
}
// the hilltop statue: a workman holding a torch high, on a great plinth
function mxPipila(b) {
  const pink = 'stone#c89880';
  b.box(-6, -3, -6, 6, 1.4, 6, pink);
  b.box(-4, 1.4, -4, 4, 2.6, 4, 'stone#d8b098');
  b.box(-2.2, 2.6, -2.2, 2.2, 7.6, 2.2, pink);
  b.box(-2.7, 7.6, -2.7, 2.7, 8.4, 2.7, 'stone#d8b098', { bottom: true });
  const st = 'stone#b8a894';
  for (const s of [-1, 1]) tube(b, [V(s * 1.0, 8.4, s * 0.3), V(s * 0.75, 11.2, 0), V(s * 0.4, 13.0, 0)], 0.55, 0.7, st, 9);
  tube(b, [V(0, 12.8, 0), V(0, 15.0, 0.1), V(0, 16.6, 0.15)], 1.0, 1.25, st, 10);
  ball(b, 0, 18.0, 0.2, 0.8, st, { seg: 12, steps: 8 });
  tube(b, [V(0.9, 16.3, 0), V(2.1, 17.8, 0.1), V(2.3, 20.4, 0.2)], 0.45, 0.3, st, 8);
  tube(b, [V(-0.9, 16.3, 0), V(-1.6, 14.4, 0.6), V(-0.9, 13.6, 1.1)], 0.45, 0.3, st, 8);
  b.cyl(2.3, 20.4, 0.2, 0.2, 0.55, 1.4, st, { seg: 9 });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; b.blade(V(2.3 + Math.cos(a) * 0.45, 21.8, 0.2 + Math.sin(a) * 0.45), V(2.3 + Math.cos(a + 1) * 0.3, 21.8, 0.2 + Math.sin(a + 1) * 0.3), V(2.3 + Math.cos(a) * 0.15, 23.2 + (k % 3) * 0.3, 0.2), { l: 'paint', c: '#ffa832', glow: 3, glowColor: '#ff8a20' }); }
}
// a grave dressed for the night: low tomb, cross, marigolds and candles
function mxGrave(b, kit, i) {
  const rnd = kit.rng(330 + i), stone = ['plaster#e8e2d4', 'plaster#7aa8c0', 'plaster#e8b8a0'][i];
  b.box(-0.6, -0.5, -1.2, 0.6, 0.35, 1.1, stone);
  b.box(-0.5, 0.35, -1.2, 0.5, 1.0 + i * 0.15, -0.95, stone);
  b.beam(V(0, 1.0, -1.08), V(0, 1.85, -1.08), 0.11, i === 1 ? 'metal#2a2a2a' : 'plaster#f0ece0');
  b.beam(V(-0.28, 1.55, -1.08), V(0.28, 1.55, -1.08), 0.11, i === 1 ? 'metal#2a2a2a' : 'plaster#f0ece0');
  marigolds(b, rnd, 0, 0.45, -0.1, 0.46, 0.08, 0.9, 130);
  marigolds(b, rnd, 0, 1.15, -0.92, 0.4, 0.2, 0.08, 40);
  for (let k = 0; k < 7; k++) candle(b, -0.45 + (k % 2) * 0.9, 0.35, -0.8 + k * 0.28, 0.15 + rnd() * 0.15);
}
// an old rounded family saloon still everywhere in Mexico (the "vocho"); front = -z
function mxVocho(b, colour) {
  const paint = { l: 'paint', c: colour, rough: 0.28, metal: 0.3 }, glass = { l: 'glass', c: '#6d8496', metal: 0.6 };
  loft(b, [[-2.0, 0.42, 0.5, 0.68], [-1.75, 0.62, 0.42, 0.86], [-1.1, 0.72, 0.4, 0.98], [-0.6, 0.78, 0.36, 1.04], [0.4, 0.8, 0.36, 1.06], [1.2, 0.76, 0.4, 1.06], [1.75, 0.64, 0.44, 0.92], [2.0, 0.45, 0.52, 0.72]], paint, { round: 0.3 });
  loft(b, [[-0.72, 0.62, 1.0, 1.1], [-0.35, 0.68, 1.0, 1.46], [0.2, 0.68, 1.0, 1.55], [0.85, 0.66, 1.0, 1.44], [1.35, 0.56, 1.0, 1.14]], paint, { round: 0.34 });
  b.quad(V(-0.52, 1.1, -0.66), V(0.52, 1.1, -0.66), V(0.48, 1.4, -0.41), V(-0.48, 1.4, -0.41), glass, { double: true });
  b.quad(V(0.42, 1.14, 1.34), V(-0.42, 1.14, 1.34), V(-0.42, 1.38, 1.02), V(0.42, 1.38, 1.02), glass, { double: true });
  for (const s of [-1, 1]) {
    b.quad(V(s * 0.692, 1.1, -0.4), V(s * 0.692, 1.1, 0.24), V(s * 0.66, 1.4, 0.22), V(s * 0.66, 1.4, -0.3), glass, { double: true });
    b.quad(V(s * 0.69, 1.1, 0.32), V(s * 0.66, 1.1, 0.95), V(s * 0.64, 1.3, 0.82), V(s * 0.66, 1.4, 0.32), glass, { double: true });
    for (const z of [-1.25, 1.3]) {
      tube(b, [V(s * 0.72, 0.36, z - 0.5), V(s * 0.8, 0.72, z - 0.3), V(s * 0.82, 0.8, z), V(s * 0.8, 0.72, z + 0.3), V(s * 0.72, 0.36, z + 0.5)], 0.13, 0.13, paint, 8);
      wheel(b, s * 0.76, 0.33, z, 0.33, 0.18);
    }
    b.box(s * 0.86 - 0.11, 0.34, -0.72, s * 0.86 + 0.11, 0.4, 0.8, 'metal#3a3c40');
    ball(b, s * 0.55, 0.82, -1.84, 0.12, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 9, steps: 5 });
    ball(b, s * 0.55, 0.72, 1.92, 0.08, { l: 'glass', c: '#c81a12', glow: 1.3 }, { seg: 7, steps: 4 });
  }
  for (const z of [-2.06, 2.06]) tube(b, [V(-0.78, 0.45, z * 0.92), V(-0.5, 0.45, z), V(0.5, 0.45, z), V(0.78, 0.45, z * 0.92)], 0.05, 0.05, 'metal#dfe4ea', 6);
}
// donkey of the callejoneada, hung with clay jugs
function guanajuatoInit(assets, kit) {
  const parts = {};
  const half = 3.4;
  const S = (t, o = {}) => kit.sign({ w: 3.0, h: 0.6, lines: [{ t, size: 0.34, font: kit.fonts.serif }], bg: '#f4ead0', fg: '#7a2418', border: '#7a2418', wear: 0.8, ...o });
  const signs = {
    tunnel: S('CALLE SUBTERRÁNEA', { w: 4.2, h: 0.7, bg: '#e8d8b4' }),
    mercado: S('MERCADO HIDALGO', { w: 3.8, bg: '#3a5a4a', fg: '#f4ead0', border: '#f4ead0' }),
    pan: S('PAN DE MUERTO', { bg: '#7a2a6a', fg: '#ffe0a0', border: '#ffe0a0', lit: 0.5 }),
    elote: S('ELOTES · ESQUITES', { bg: '#1f6a5a', fg: '#fff0c0', border: '#fff0c0', lit: 0.4 }),
    cafe: S('CAFÉ DEL JARDÍN', { lit: 0.3 }),
    dulces: S('DULCES TÍPICOS', { bg: '#a8321e', fg: '#ffe8b0', border: '#ffe8b0', lit: 0.3 }),
    beso: S('CALLEJÓN DEL BESO', { bg: '#f4ead0' }),
  };
  for (let i = 0; i < 8; i++) parts[`mx_cas${i}`] = kit.make((b) => mxHouse(b, kit, i));
  for (let i = 0; i < 6; i++) parts[`mx_hill${i}`] = kit.make((b) => mxHill(b, kit, i));
  parts.mx_laurel = kit.makeLod((b) => mxLaurel(b, kit), (b) => mxLaurel(b, kit, true));
  parts.mx_vault0 = kit.make((b) => mxVault(b, half, 0));
  parts.mx_vault1 = kit.make((b) => mxVault(b, half, 1));
  parts.mx_lamp = kit.make((b) => lamp(b, { h: 3.6, arms: 2, iron: 'metal#1e2a24' }));
  parts.mx_bench = kit.make((b) => bench(b, { wood: 'metal#2a4a3c', iron: 'metal#2a4a3c' }));
  for (let i = 0; i < 3; i++) parts[`mx_grave${i}`] = kit.make((b) => mxGrave(b, kit, i));
  parts.mx_vochoA = kit.make((b) => mxVocho(b, '#2f9a7a'));
  parts.mx_vochoB = kit.make((b) => mxVocho(b, '#e8a820'));
  parts.mx_vochoC = kit.make((b) => mxVocho(b, '#c8301e'));
  grow(parts, kit, 'mx_agave', { species: 'agave', h: 1.8 });
  grow(parts, kit, 'mx_nopal', { species: 'prickly', h: 2.2 });
  grow(parts, kit, 'mx_mezquite', { species: 'acacia', h: 6 });
  grow(parts, kit, 'mx_pirul', { species: 'willow', h: 7 });
  grow(parts, kit, 'mx_jaca', { species: 'jacaranda', h: 8 });
  tuft(parts, kit, 'mx_cempa', 'yellow', 0.72, 0.8, '#ff9a20');
  tuft(parts, kit, 'mx_mano', 'poppy', 0.7, 0.8, '#d8207a'); // mano de león, the crimson cockscomb
  tuft(parts, kit, 'mx_dry', 'tussock', 0.6, 0.7, '#d8c088');
  parts.mx_corn = kit.make((b) => { // dried maize stooks of early November
    const rnd = kit.rng(340);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * TAU, r = rnd() * 0.45, x = Math.cos(a) * r, z = Math.sin(a) * r, top = V(x * 0.25 + (rnd() - 0.5) * 0.2, 1.5 + rnd() * 0.6, z * 0.25);
      card(b, V(x - 0.05, 0, z), V(x + 0.05, 0, z), top, rnd() < 0.5 ? 'thatch#d8b868' : 'thatch#b89850', V(x, 0.5, z).normalize());
    }
    b.cyl(0, 0.85, 0, 0.22, 0.2, 0.08, 'thatch#8a6a38', { seg: 9 });
  });

  const events = {
    cempafield(f) {
      // harvest cart piled with flowers at the edge of the field
      f.build((b) => {
        b.box(-1.4, 0.75, -0.9, 1.4, 0.85, 0.9, 'wood#8a6a44', { bottom: true });
        for (const s of [-1, 1]) {
          b.box(-1.4, 0.85, s * 0.9 - 0.04, 1.4, 1.35, s * 0.9 + 0.04, 'wood#7a5a38');
          b.at(-0.5, 0, s * 1.05, Math.PI / 2, () => wheel(b, 0.001, 0.62, 0, 0.62, 0.1, { tyre: 'wood#4a3420', hub: 'wood#8a6a44' }));
        }
        b.beam(V(1.4, 0.8, 0), V(3, 0.25, 0), 0.1, 'wood#6a4a2a');
        const rnd = kit.rng(352);
        marigolds(b, rnd, 0, 1.35, 0, 1.3, 0.42, 0.85, 520, 0.11);
        for (let k = 0; k < 6; k++) marigolds(b, rnd, 2.2 + rnd() * 1.6, 0.2, 1.4 + rnd() * 1.4, 0.35, 0.22, 0.3, 70, 0.1);
      }, f.at, f.half + 4.6, { rot: 0.5 });
    },
    hacienda(f) {
      f.build((b) => {
        const rnd = kit.rng(354), wall = 'plaster#d8702e';
        b.box(-15, -3, -8, 15, 0.2, 1, 'rubble#a89070');
        for (let i = 0; i < 8; i++) {
          const x = -13.5 + i * 3.4;
          column(b, x, 0.2, 0.6, 2.7, 0.22, 'stone#d8c4a0', 8);
          if (i < 7) { arch(b, x + 1.7, 2.9, 0.6, 1.45, 0.3, 0.45, 'plaster#f4e8d0', { seg: 10 }); spandrel(b, x + 1.7, 2.9, 0.62, 1.7, 4.9, wall, 10); }
        }
        b.facade({ x0: -13.5, x1: 10.3, y0: 0.2, z: -2.2, floors: 1, fh: 3.4, bays: 7, wall, win: 'shutters#3a5a4a', door: 3, frame: 'plaster#f4e8d0' });
        b.box(-13.8, 4.9, -8, 10.7, 5.5, 0.9, 'plaster#f4e8d0', { bottom: true });
        b.box(-13.5, 0.2, -8, 10.3, 4.9, -2.3, wall);
        b.box(11.2, 0, -6, 15, 8, -2, wall); b.hip(13.1, 8, -4, 4, 4.2, 1.6, 'tile#b8603c', { over: 0.35 });
        arch(b, 13.1, 6.3, -1.95, 0.7, 0.2, 0.15, 'plaster#f4e8d0', { seg: 8 });
        b.cyl(13.1, 6.0, -2.3, 0.4, 0.26, 0.6, 'metal#4a3a1c', { seg: 9 });
        for (let k = 0; k < 7; k++) pot(b, rnd, -12 + k * 3.4, 0.2, 0.0, { r: 0.3, bloom: 'fabric#e8185a' });
        creeper(b, rnd, -12, 5.5, 0.9, 5, 3, 340, ['fabric#d8247c', 'fabric#ee4a93']);
      }, f.at + 16, -(f.half + 17), { face: 'road' });
    },
    burro(f) {
      for (let i = 0; i < 2; i++) f.build((b) => donkey(b, { coat: i ? '#8a8078' : '#6a584a' }), f.at + i * 3.4, f.half + 2.4 + i * 0.8, { rot: f.heading(f.at) + Math.PI - 0.3 + i * 0.6 });
      f.build((b) => { // a load of firewood by the wall
        for (let k = 0; k < 26; k++) limb(b, V(-0.9, 0.08 + (k % 4) * 0.15, -0.6 + (k / 26) * 1.2), V(0.9, 0.08 + (k % 4) * 0.15, -0.55 + (k / 26) * 1.2), 0.07, 0.07, 'bark#8a6a4a', 6);
      }, f.at - 4, f.half + 3.4);
    },
    capilla(f) {
      f.build((b) => {
        const rnd = kit.rng(356);
        b.box(-1.8, -1, -1.6, 1.8, 0.2, 1.8, 'rubble#a89070');
        b.box(-1.4, 0.2, -1.2, 1.4, 2.8, 0.8, 'plaster#f4ece0');
        b.dome(0, 2.8, -0.2, 1.25, 'plaster#c8502a', { h: 1.0 });
        b.beam(V(0, 3.75, -0.2), V(0, 4.7, -0.2), 0.09, 'metal#2a2a2a'); b.beam(V(-0.3, 4.35, -0.2), V(0.3, 4.35, -0.2), 0.09, 'metal#2a2a2a');
        b.quad(V(-0.55, 0.3, 0.82), V(0.55, 0.3, 0.82), V(0.55, 1.8, 0.82), V(-0.55, 1.8, 0.82), 'door#3a2a1a');
        arch(b, 0, 1.8, 0.82, 0.55, 0.16, 0.12, 'plaster#c8502a');
        marigolds(b, rnd, 0, 0.35, 1.35, 1.2, 0.14, 0.35, 260);
        for (let k = 0; k < 8; k++) candle(b, -1.3 + k * 0.37, 0.2, 1.55, 0.14 + (k % 3) * 0.08);
      }, f.at, -(f.half + 4.8), { face: 'road' });
    },
    tunastall(f) {
      for (let i = 0; i < 2; i++) f.build((b) => stall(b, kit.rng(360 + i), { cloth: ['#1f6a5a', '#e8dcc0'], goods: ['#c8185a', '#8aaa30', '#e8741a'] }), f.at + i * 4.2, f.half + 3.0, { face: 'road' });
    },
    tunnel(f) {
      const n = Math.round(f.span / 4);
      for (let i = 0; i < n; i++) f.put(i % 4 === 0 ? 'mx_vault0' : 'mx_vault1', f.at + 2 + i * 4, 0, { y: f.roadY(f.at + 2 + i * 4), rot: f.heading(f.at + 2 + i * 4), scale: [1, 1, 1.02] });
      for (let i = 0; i < n; i += 3) {
        for (const side of [-1, 1]) f.build((b) => lampBracket(b, 0, 0, 0), f.at + 4 + i * 4, side * (half + 1.55), { face: 'road', y: f.roadY(f.at) + 3.0 });
      }
      // the sodium lamps along both walls, alight all day as in the real tunnels
      const lamps = new THREE.InstancedMesh(f.own(new THREE.BoxGeometry(0.14, 0.2, 0.55)), kit.own(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.0, 0.85) })), n);
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < n; i++) {
        const s = f.at + 2 + i * 4, side = i % 2 ? 1 : -1;
        const p = f.pos(s, side * (half + 1.48), f.roadY(s) + 2.95);
        lamps.setMatrixAt(i, m4.makeRotationY(f.heading(s)).setPosition(p));
      }
      f.group.add(lamps);
      for (const [s, turn] of [[f.at, 0], [f.at + n * 4, Math.PI]]) {
        f.build((b) => mxPortal(b, kit, half, signs.tunnel), s, 0, { y: f.roadY(s), rot: f.heading(s) + turn });
      }
    },
    beso(f) {
      f.build((b) => {
        const rnd = kit.rng(362);
        for (const s of [-1, 1]) {
          b.at(s * 4.4, 0, -4, -s * Math.PI / 2, () => {
            house(b, rnd, { w: 8, d: 7, floors: 3, gf: 3.2, fh: 3, wall: s < 0 ? 'plaster#e8a020' : 'plaster#c2255c', trim: 'plaster#f6efdc', base: 'rubble#a89478', bays: 2, win: 'shutters#6a4a30', door: s < 0 ? 0 : 1, grille: true });
          });
          // the two balconies that all but touch
          const x0 = s * 0.95, x1 = s * 0.14;
          b.box(Math.min(x0, x1) , 6.2, -3.4, Math.max(x0, x1), 6.34, -1.6, 'stone#c8b490', { bottom: true });
          b.railing(V(x1, 6.34, -3.4), V(x1, 6.34, -1.6), 0.9, 'metal#1e2224', { gap: 0.16 });
          for (const z of [-3.4, -1.6]) b.railing(V(x0, 6.34, z), V(x1, 6.34, z), 0.9, 'metal#1e2224', { gap: 0.16 });
          for (let k = 0; k < 3; k++) pot(b, rnd, s * 0.6, 6.34, -3.1 + k * 0.65, { r: 0.12, bloom: 'fabric#e8185a' });
        }
        for (let k = 0; k < 9; k++) b.box(-0.9, k * 0.16 - 0.14, -1.2 - k * 0.7, 0.9, k * 0.16 + 0.02, -0.5 - k * 0.7, 'stone#b8a488');
        b.beam(V(-0.92, 4.2, -0.6), V(0.92, 4.2, -0.6), 0.08, 'metal#1e2224');
        b.sign(signs.beso, 0, 3.8, -0.55, { width: 1.8 });
        marigolds(b, rnd, -0.65, 0.2, -0.5, 0.22, 0.14, 0.2, 60);
        for (let k = 0; k < 6; k++) candle(b, 0.55 + (k % 2) * 0.2, 0, -0.3 - k * 0.14);
      }, f.at, f.half + 3.4, { face: 'road' });
    },
    elote(f) {
      f.build((b) => {
        const rnd = kit.rng(364);
        b.box(-0.9, 0.55, -0.45, 0.9, 1.0, 0.45, 'metal#d8d8d4', { bottom: true });
        for (const s of [-1, 1]) wheel(b, s * 0.75, 0.3, 0.5, 0.3, 0.07);
        for (const x of [-0.45, 0.4]) { b.cyl(x, 1.0, 0, 0.3, 0.3, 0.34, 'metal#b8bcc0', { seg: 12 }); for (let k = 0; k < 8; k++) limb(b, V(x - 0.12 + rnd() * 0.24, 1.3, -0.1 + rnd() * 0.2), V(x - 0.15 + rnd() * 0.3, 1.52, -0.12 + rnd() * 0.24), 0.04, 0.03, 'paint#e8c848', 6); }
        b.beam(V(0, 1, -0.3), V(0, 2.5, -0.3), 0.04, 'metal#8a8e92');
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, c = ((i + 1) / 8) * TAU; b.blade(V(0, 2.75, -0.3), V(Math.cos(a) * 1.2, 2.42, -0.3 + Math.sin(a) * 1.2), V(Math.cos(c) * 1.2, 2.42, -0.3 + Math.sin(c) * 1.2), i % 2 ? 'fabric#c8185a' : 'fabric#f4ecd8'); }
        b.sign(signs.elote, 0, 0.78, 0.47, { width: 1.5, back: false });
        ball(b, 0, 2.3, -0.3, 0.09, { l: 'glass', c: '#fff0d0', glow: 2.6 }, { seg: 7, steps: 4 });
      }, f.at, -(f.half + 2.3), { face: 'road' });
    },
    mercado(f) { f.build((b) => mxMercado(b, signs.mercado), f.at, f.half + 12, { face: 'road', y: f.roadY(f.at) }); },
    estudiantina(f) {
      f.build((b) => donkey(b, { coat: '#8a7a6a' }), f.at, f.half + 2.2, { rot: f.heading(f.at) });
      f.build((b) => {
        // the students' black capes with bright ribbons, mandolins and a tambourine
        for (let i = 0; i < 4; i++) {
          const x = -2.4 + i * 1.6;
          b.beam(V(x, 0, 0), V(x, 1.75, 0), 0.05, 'wood#5a3a22'); b.beam(V(x - 0.35, 1.7, 0), V(x + 0.35, 1.7, 0), 0.05, 'wood#5a3a22');
          b.quad(V(x - 0.5, 0.65, 0.05), V(x + 0.5, 0.65, 0.05), V(x + 0.3, 1.7, 0.02), V(x - 0.3, 1.7, 0.02), 'fabric#141216', { double: true });
          for (let k = 0; k < 7; k++) { const rx = x - 0.28 + k * 0.09; b.quad(V(rx, 0.95 + (k % 3) * 0.1, 0.1), V(rx + 0.05, 0.95 + (k % 3) * 0.1, 0.1), V(rx + 0.05, 1.62, 0.08), V(rx, 1.62, 0.08), `fabric${MX_PAINT[(k + i) % 7]}`, { double: true }); }
          ball(b, x + 0.55, 0.32, 0.2, 0.2, 'wood#b8742a', { sy: 1.15, seg: 10 });
          b.beam(V(x + 0.55, 0.5, 0.2), V(x + 0.62, 0.98, 0.12), 0.045, 'wood#3a2414');
        }
      }, f.at + 4, f.half + 4.0, { face: 'road' });
    },
    jardin(f) {
      f.build(mxKiosk, f.at, -(f.half + 13), { face: 'road' });
      for (let i = -2; i <= 2; i++) {
        if (!i) continue;
        f.put('mx_bench', f.at + i * 5, -(f.half + 6.2), { face: 'road' });
        f.put('mx_laurel', f.at + i * 6.5, -(f.half + 17), {});
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        f.build((b) => marigolds(b, kit.rng(366 + i), 0, 0.22, 0, 0.7, 0.18, 0.7, 120, 0.1), f.at + Math.cos(a) * 6, -(f.half + 13) + Math.sin(a) * 5.5);
      }
    },
    teatro(f) { f.build(mxTeatro, f.at, f.half + 17, { face: 'road', y: f.roadY(f.at) - 0.05 }); },
    basilica(f) { f.build(mxBasilica, f.at, -(f.half + 16), { face: 'road', y: f.roadY(f.at) - 0.05 }); },
    portal(f) {
      for (let i = 0; i < 5; i++) f.build((b) => { cafeSet(b, 0, 0, 0, { top: 'mosaic', iron: 'metal#2a4a3c' }); candle(b, 0, 0.76, 0, 0.12); marigolds(b, kit.rng(370 + i), 0.14, 0.82, 0, 0.09, 0.05, 0.09, 22, 0.05); }, f.at + i * 3, f.half + 2.6, { rot: f.heading(f.at) + Math.PI / 2 });
      f.build((b) => b.sign(signs.cafe, 0, 0, 0, { width: 2.6 }), f.at + 6, f.half + 5.0, { face: 'road', y: f.roadY(f.at) + 3.4 });
    },
    flowerarch(f) {
      for (const k of [0, 14, 28]) {
        f.build((b) => {
          const rnd = kit.rng(372 + k), r = half + 1.1;
          for (const s of [-1, 1]) {
            b.beam(V(s * r, 0, 0), V(s * r, 3.0, 0), 0.16, 'wood#5a7a2a');
            for (let y = 0.25; y < 3; y += 0.25) marigolds(b, rnd, s * r, y, 0, 0.24, 0.14, 0.2, 30, 0.12);
          }
          for (let i = 0; i <= 34; i++) {
            const a = (i / 34) * Math.PI;
            marigolds(b, rnd, Math.cos(a) * r, 3.0 + Math.sin(a) * 2.1, 0, 0.24, 0.22, 0.2, 36, 0.13);
            if (i % 6 === 3) marigolds(b, rnd, Math.cos(a) * r, 2.9 + Math.sin(a) * 2.0, 0.1, 0.12, 0.12, 0.1, 10, 0.1);
          }
          for (let i = 1; i < 8; i++) { const x = -r + (i * r) / 4; b.quad(V(x - 0.3, 3.85, 0), V(x + 0.3, 3.85, 0), V(x + 0.3, 4.3, 0), V(x - 0.3, 4.3, 0), `fabric${MX_PAINT[(i + k) % 7]}`, { double: true }); }
          b.beam(V(-r * 0.86, 4.32, 0), V(r * 0.86, 4.32, 0), 0.02, 'paint#e8e0d0');
        }, f.at + k, 0, { y: f.roadY(f.at + k), rot: f.heading(f.at + k) });
      }
    },
    ofrendas(f) {
      for (let i = 0; i < 4; i++) f.build((b) => ofrenda(b, kit.rng(380 + i), { w: 2.6, arch: i % 2 === 0 }), f.at + i * 7, (i % 2 ? -1 : 1) * (f.half + 3.3), { face: 'road' });
    },
    catrinas(f) {
      const gowns = [['#8a1a4a', '#1a1418'], ['#1a4a8a', '#e8e0d0'], ['#e8901a', '#3a1a2a'], ['#2a7a5a', '#1a1418'], ['#5a2a8a', '#c8185a']];
      for (let i = 0; i < 5; i++) f.build((b) => catrina(b, kit.rng(390 + i), { dress: gowns[i][0], hat: gowns[i][1] }), f.at + i * 4.2, f.half + 2.6 + (i % 2) * 0.7, { face: 'road' });
      f.build((b) => { b.box(-1.2, 0, -1.2, 1.2, 0.8, 1.2, 'stone#c8b490'); b.at(0, 0.8, 0, 0, () => catrina(b, kit.rng(397), { dress: '#c8185a', hat: '#1a1418', scale: 2.2 })); marigolds(b, kit.rng(398), 0, 0.85, 0.9, 1.1, 0.1, 0.25, 160); }, f.at + 10, -(f.half + 5.2), { face: 'road' });
    },
    skullstall(f) {
      for (let i = 0; i < 3; i++) {
        f.build((b) => {
          const rnd = kit.rng(400 + i);
          stall(b, rnd, { cloth: ['#7a2a8a', '#e8901a'], goods: ['#f4f0e8'] });
          for (let k = 0; k < 18; k++) sugarSkull(b, rnd, -1.1 + (k % 6) * 0.44, 0.9 + Math.floor(k / 6) * 0.02, -0.35 + Math.floor(k / 6) * 0.34, 0.11);
          if (i !== 1) b.sign(i ? signs.dulces : signs.pan, 0, 1.87, 0.98, { width: 2.0, back: false });
          candle(b, -1.2, 0.83, 0.4); candle(b, 1.2, 0.83, 0.4);
        }, f.at + i * 4.4, -(f.half + 2.9), { face: 'road' });
      }
    },
    tapete(f) {
      // a sand-and-petal carpet laid out along the pavement
      f.build((b) => {
        const cols = ['#e8901a', '#8a2a8a', '#1f8a7a', '#c8185a', '#f4f0e0', '#2a2a2e'];
        const disc = (x, z, r, c, y) => { for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU, q = ((k + 1) / 20) * TAU; b.tri(V(x, y, z), V(x + Math.cos(q) * r, y, z + Math.sin(q) * r), V(x + Math.cos(a) * r, y, z + Math.sin(a) * r), `fabric${c}`); } };
        for (let i = -2; i <= 2; i++) {
          const x = i * 2.7;
          disc(x, 0, 1.3, cols[(i + 4) % 4], 0.012); disc(x, 0, 1.02, '#e8901a', 0.022); disc(x, -0.04, 0.6, '#f4f0e0', 0.032);
          for (const s of [-1, 1]) disc(x + s * 0.21, -0.14, 0.15, '#2a2a2e', 0.042);
          disc(x, 0.16, 0.07, '#2a2a2e', 0.042);
          for (let k = 0; k < 7; k++) disc(x - 0.3 + k * 0.1, 0.4, 0.035, '#2a2a2e', 0.042);
          for (let k = 0; k < 10; k++) disc(x + Math.cos((k / 10) * TAU) * 0.83, Math.sin((k / 10) * TAU) * 0.83, 0.13, cols[(k + i + 6) % 5], 0.036);
        }
        const rnd = kit.rng(410);
        for (const z of [-1.45, 1.45]) { marigolds(b, rnd, 0, 0.07, z, 6.8, 0.05, 0.12, 300, 0.08); for (let k = -6; k <= 6; k++) candle(b, k * 1.1, 0.01, z + 0.22 * Math.sign(z)); }
      }, f.at, f.half + 2.3, { rot: f.heading(f.at) + Math.PI / 2, y: f.roadY(f.at) + 0.12 });
    },
    pipila(f) {
      f.build(mxPipila, f.at, f.half + 24, { face: 'road', y: f.roadY(f.at) + 1 });
    },
    mirador(f) {
      for (let i = 0; i < 10; i++) {
        f.build((b) => {
          b.box(-2.6, -3, -0.3, 2.6, 0.45, 0.1, 'rubble#b89c80');
          b.box(-2.6, 0.45, -0.34, 2.6, 0.6, 0.14, 'stone#d8c4a4');
          b.railing(V(-2.6, 0.6, -0.1), V(2.6, 0.6, -0.1), 0.55, 'metal#1e2a24', { gap: 0.4 });
        }, f.at + i * 5.2, -(f.half + 4.4), { face: 'road' });
      }
      f.put('mx_bench', f.at + 8, -(f.half + 3.2), { face: 'along' });
      f.put('mx_bench', f.at + 34, -(f.half + 3.2), { face: 'along' });
    },
    panteon(f) {
      for (let i = 0; i < 26; i++) f.put(`mx_grave${i % 3}`, f.at + (i % 13) * 3.3, f.half + 5.6 + Math.floor(i / 13) * 3.4 + f.rnd() * 0.5, { face: 'road', scale: 0.95 + f.rnd() * 0.15 });
      for (let i = 0; i < 9; i++) f.build((b) => { b.box(-2.2, -1, -0.2, 2.2, 0.75, 0.2, 'plaster#e8e0cc'); b.box(-2.25, 0.75, -0.25, 2.25, 0.9, 0.25, 'plaster#c8502a'); }, f.at - 2 + i * 5.2, f.half + 3.6, { face: 'road' });
      f.build((b) => {
        for (const s of [-1, 1]) b.box(s * 1.6 - 0.35, -1, -0.35, s * 1.6 + 0.35, 3.6, 0.35, 'plaster#e8e0cc');
        arch(b, 0, 2.9, 0, 1.3, 0.45, 0.5, 'plaster#c8502a');
        b.beam(V(0, 4.6, 0), V(0, 5.6, 0), 0.12, 'metal#2a2a2a'); b.beam(V(-0.35, 5.25, 0), V(0.35, 5.25, 0), 0.12, 'metal#2a2a2a');
        const rnd = kit.rng(420);
        for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; marigolds(b, rnd, Math.cos(a) * 1.5, 2.9 + Math.sin(a) * 1.5, 0.3, 0.16, 0.14, 0.1, 18, 0.1); }
      }, f.at - 6, f.half + 3.6, { face: 'road' });
    },
  };

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      const hill = (s, side, d, salt) => {
        const k = hash(s * 0.41 + salt * 7.7 + side * 3);
        if (k > 0.82 || !f.free(s, side * d, 3.5)) return;
        const y = f.groundY(s, side * d);
        f.put(`mx_hill${Math.floor(hash(k * 91) * 6)}`, s + (k - 0.5) * 3, side * d, { face: 'road', y: y - 0.3, rot: (hash(k * 13) - 0.5) * 0.5, scale: 0.85 + hash(k * 29) * 0.3 });
      };
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, y = f.roadY(s);
        if (id === 'callejon' || id === 'muertos' || id === 'plaza') {
          for (const side of [-1, 1]) {
            const front = id === 'plaza' ? 9.6 : 6.6;
            if (f.free(s, side * (h + front), 3.6)) f.put(`mx_cas${Math.floor(hash(s * 0.31 + side * 4) * 8)}`, s, side * (h + front), { face: 'road', y: y + 0.02, scale: [8 / 7.6, 0.92 + 0.18 * hash(s + side * 3), 1] });
            [20, 29, 40, 53, 68, 86].forEach((d, r) => hill(s + (r % 2) * 4, side, h + d + (id === 'plaza' ? 8 : 0), r));
            if (s % 24 < 8 && f.free(s, side * (h + 1), 1)) f.put('mx_lamp', s, side * (h + 0.9), { scale: 0.95 });
          }
        } else if (id === 'mirador') {
          // the whole city tumbling down into the ravine on one side
          [14, 23, 33, 45, 58, 73, 90, 110].forEach((d, r) => { hill(s + (r % 2) * 4, -1, h + d, r); if (r < 6) hill(s + 2 + (r % 3) * 2.5, -1, h + d + 5, r + 9); });
          [16, 28, 42].forEach((d, r) => hill(s + (r % 2) * 4, 1, h + d + 6, r + 20));
        } else if (id === 'campo') {
          [70, 92].forEach((d, r) => { if (hash(s * 0.9 + r) > 0.8) hill(s, hash(s * 1.3 + r) > 0.5 ? 1 : -1, d, r + 30); });
        }
      }
    },
    backdrop(b) {
      b.range({ r0: 950, r1: 2100, na: 300, nr: 34, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.35) * (50 + 130 * Math.max(0, b.fbm(x / 420, z / 420) + 0.32)) },
        { rock: '#8a6a4e', rock2: '#b08a62', veg: '#5a5c30', vegLine: 130, vegAmt: 0.6, strata: 0.3, haze: 0.42, bump: 0.9 }, -26);
      b.range({ r0: 2150, r1: 2900, na: 240, nr: 20, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (80 + 200 * b.ridged(x / 700, z / 700)) },
        { rock: '#6a5c60', rock2: '#8a7870', haze: 0.6, bump: 0.7 }, -30);
    },
  };
}

const MX_STREET = { land: ['paving', [0.78, 0.66, 0.54]], verge: ['paving', [0.74, 0.64, 0.54]], pave: ['paving', [0.92, 0.76, 0.62]], relief: 0 };
const MX_SLOPE = {
  ...MX_STREET, land: ['soil', [1.05, 0.88, 0.68]], rock: { above: 26, tint: [1.05, 0.86, 0.7] },
  at: (s, d, y, ry) => (Math.abs(d) < 15 ? ['paving', [0.78, 0.66, 0.54]] : null),
};
const mxTown = flat({ drop: 0.05, rough: 0 });
const mxRise = (s, a, ry, level, side) => ry - 0.2 + 46 * smooth(16, 120, a) * (0.7 + 0.6 * noise(s / 150 + side * 8, 1.3)) + 2 * fbm(s / 30, a / 30) * smooth(20, 40, a);
const mxPlazaRise = (s, a, ry, level, side) => ry - 0.2 + 40 * smooth(36, 150, a) * (0.6 + 0.7 * noise(s / 170 + side * 8, 4.3));
const mxDrop = (s, a, ry) => ry - 0.3 - 38 * smooth(9, 70, a) + 58 * smooth(120, 260, a);

const PLACE_GUANAJUATO = {
  id: 'mx-guanajuato',
  country: 'Mexico', name: 'Guanajuato', flag: '🇲🇽', continent: 'north-america', leftHand: false,
  blurb: 'Ngày của Người Chết: cánh đồng cúc vạn thọ, đường hầm đá, nhà màu chồng lên sườn đồi và nến lung linh',
  kind: ['town', 'mountain', 'night'],
  season: 'autumn',
  road: { lanes: 2, laneWidth: 3.0, shoulder: 0.4, surface: 'setts', tint: '#d8c4a8', bend: 0.55, height: (s) => 8 + 1.6 * Math.sin(s / 260) + 14 * smooth(4200, 4750, s), markings: { centre: 'none', edge: 'none' } },
  times: { sunset: 5, night: 5, day: 2, dawn: 1 },
  weather: { clear: 8, overcast: 2, rain: 0.3, snow: 0, fog: 0.3 },
  air: { tint: '#e0c0a0', mix: 0.1, near: 260, far: 1900 },
  life: [],
  traffic: {
    density: 0.3,
    mix: { sedan: 1.5, hatch: 2, pickup: 1, van: 0.7, taxi: 1, bus: 0.4, moto: 0.6 },
    local: [
      { id: 'vocho-xanh', part: 'mx_vochoA', kmh: 30, share: 0.8, reason: 'Xe con dáng tròn cũ (vocho) vẫn chạy khắp Mexico' },
      { id: 'vocho-vang', part: 'mx_vochoB', kmh: 28, share: 0.6, reason: 'Vocho màu vàng' },
      { id: 'vocho-do', part: 'mx_vochoC', kmh: 32, share: 0.5, reason: 'Vocho đỏ' },
    ],
  },
  people: {
    density: 0.65,
    dress: ['mặt hóa trang calavera', 'váy thêu Mexico', 'vòng hoa cúc vạn thọ trên đầu', 'mũ sombrero rơm', 'áo choàng đen estudiantina', 'khăn rebozo', 'áo sơ mi trắng guayabera'],
    activities: ['bày ofrenda', 'thắp nến bên mộ', 'đi callejoneada', 'bán cúc vạn thọ', 'bán bánh pan de muerto', 'đánh đàn guitar', 'dắt con lừa'],
  },
  signs: { style: 'vienna', name: 'GUANAJUATO', alt: 'Ciudad patrimonio', board: { bg: '#1c6a40' } },
  authentic: {
    cempafield: 'Cúc vạn thọ cempasúchil thu hoạch đúng dịp Día de Muertos đầu tháng 11',
    hacienda: 'Điền trang hacienda tường cam, hành lang vòm vùng Bajío',
    burro: 'Lừa thồ và đống củi bên đường quê',
    capilla: 'Miếu nhỏ ven đường được trang hoàng hoa và nến',
    tunastall: 'Sạp bán quả xương rồng tuna và nopal',
    tunnel: 'Guanajuato nổi tiếng với các đường phố ngầm bằng đá xuyên dưới thành phố',
    beso: 'Callejón del Beso: hai ban công gần chạm nhau qua con hẻm hẹp',
    elote: 'Xe bán bắp elote và esquites',
    mercado: 'Chợ Hidalgo mái sắt kính có tháp đồng hồ (1910)',
    estudiantina: 'Callejoneada: sinh viên áo choàng đeo ruy băng đàn hát, lừa chở bình',
    jardin: 'Jardín de la Unión: lầu nhạc sắt và hàng cây nguyệt quế cắt vuông',
    teatro: 'Teatro Juárez với mười hai cột và các tượng nữ thần nghệ thuật',
    basilica: 'Vương cung thánh đường Đức Bà Guanajuato màu vàng đất',
    portal: 'Bàn cà phê quanh quảng trường, có nến ngày lễ',
    flowerarch: 'Cổng hoa cempasúchil dựng dịp Día de Muertos để đón linh hồn',
    ofrendas: 'Bàn thờ ofrenda: nến, đầu lâu đường, bánh pan de muerto, hoa, ảnh người thân',
    catrinas: 'Tượng La Catrina, biểu tượng của Día de Muertos',
    skullstall: 'Sạp bán đầu lâu đường và bánh ngày lễ',
    tapete: 'Thảm tranh bằng mùn cưa màu và cánh hoa',
    pipila: 'Tượng đài El Pípila trên đồi nhìn xuống thành phố',
    mirador: 'Đường ngắm cảnh sườn đồi, cả thành phố nhiều màu bên dưới',
    panteon: 'Nghĩa trang đêm Día de Muertos: mộ phủ hoa và nến, nơi gia đình tưởng nhớ người đã khuất',
    festival: 'Giấy cắt papel picado giăng ngang phố dịp lễ',
    birds: 'Chim bồ câu quanh quảng trường',
    fireworks: 'Pháo hoa đêm hội',
  },
  route: {
    length: 5200, limit: 30,
    zones: [{ from: 0, limit: 50 }, { from: 1100, limit: 30 }, { from: 2500, limit: 25 }, { from: 4500, limit: 35 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'campo', name: 'Đường quê vùng Bajío', terrain: sides(hills({ amp: 12, from: 24, reach: 120, scale: 150, rise: 6 })),
        ground: { land: ['meadow', [1.25, 1.05, 0.6]], verge: ['soil', [1.1, 0.9, 0.7]], rock: { above: 30, tint: [1.05, 0.86, 0.7] } },
        plants: [
          { kind: 'mx_cempa', per100: 190, d: [6.5, 34], side: 'right', bias: 1.1, scale: [0.85, 1.15] },
          { kind: 'mx_mano', per100: 26, d: [24, 36], side: 'right' },
          { kind: 'mx_agave', per100: 14, d: [8, 40], side: 'left', scale: [0.7, 1.3] },
          { kind: 'mx_corn', per100: 8, d: [12, 34], side: 'left', scale: [0.8, 1.15] },
          { kind: 'mx_nopal', per100: 6, d: [8, 50], scale: [0.7, 1.3] },
          { kind: 'mx_mezquite', per100: 4, d: [12, 80], scale: [0.7, 1.3] },
          { kind: 'mx_pirul', per100: 1.4, d: [9, 30], scale: [0.8, 1.2] },
          { kind: 'mx_dry', per100: 60, d: [5, 40], side: 'left' },
          { kind: 'rock', per100: 3, d: [10, 60], h: [0.5, 1.6], tint: '#c8a884' },
        ],
      },
      {
        at: 1080, id: 'ham', name: 'Đường hầm đá', terrain: sides(mxRise), ground: MX_SLOPE,
        plants: [
          { kind: 'mx_mezquite', per100: 6, d: [16, 60], scale: [0.7, 1.2] },
          { kind: 'mx_nopal', per100: 10, d: [10, 45], scale: [0.7, 1.2] },
          { kind: 'mx_agave', per100: 10, d: [10, 45] },
        ],
      },
      {
        at: 1420, id: 'callejon', name: 'Phố nhà màu trên sườn đồi', terrain: sides(mxRise), ground: MX_SLOPE, pavement: 2.2, verge: 0.3, kerb: '#c8b090',
        plants: [{ kind: 'mx_jaca', per100: 0.8, d: [15, 19] }, { kind: 'mx_mezquite', per100: 2, d: [30, 80], scale: [0.6, 1] }],
      },
      {
        at: 2650, id: 'plaza', name: 'Jardín de la Unión', terrain: sides(mxPlazaRise), ground: MX_STREET, pavement: 4.6, verge: 0.3, kerb: '#c8b090',
        plants: [{ kind: 'mx_laurel', every: 8, d: [6.4, 6.6], onPavement: true, scale: [0.82, 0.95], clear: 0.5 }],
      },
      {
        at: 3600, id: 'muertos', name: 'Phố lễ Día de Muertos', terrain: sides(mxRise), ground: MX_SLOPE, pavement: 2.6, verge: 0.3, kerb: '#c8b090',
        plants: [{ kind: 'mx_cempa', per100: 40, d: [4.2, 4.6], onPavement: true, scale: [0.7, 0.9], clear: 0.3 }],
      },
      {
        at: 4520, id: 'mirador', name: 'Mirador trên đồi', terrain: sides(mxDrop, mxRise), ground: { ...MX_SLOPE, at: undefined }, verge: 1.2,
        plants: [
          { kind: 'mx_nopal', per100: 5, d: [7, 13], scale: [0.6, 1] },
          { kind: 'mx_agave', per100: 8, d: [6, 14], side: 'right' },
          { kind: 'mx_pirul', per100: 4, d: [9, 18], side: 'right', scale: [0.8, 1.1] },
          { kind: 'mx_mezquite', per100: 7, d: [30, 120], side: 'left', scale: [0.6, 1.1] },
          { kind: 'mx_cempa', per100: 40, d: [5, 9], side: 'right' },
        ],
      },
    ],
    events: [
      { at: 130, span: 10, kind: 'cempafield', name: 'Cánh đồng cúc vạn thọ', clear: [6, 12] },
      { at: 340, span: 32, kind: 'hacienda', name: 'Điền trang hacienda', clear: [-36, -8] },
      { at: 540, span: 6, kind: 'burro', name: 'Lừa thồ củi' },
      { at: 720, span: 6, kind: 'capilla', name: 'Miếu nhỏ ven đường' },
      { at: 860, kind: 'birds', name: 'Chim bay về tổ', params: { species: 'swallow', d: 14, count: 30, height: 6 } },
      { at: 960, span: 8, kind: 'tunastall', name: 'Sạp quả xương rồng', clear: [5, 9] },
      { at: 1150, span: 200, kind: 'tunnel', name: 'Đường phố ngầm', clear: [-9, 9], lead: 800 },
      { at: 1500, span: 8, kind: 'beso', name: 'Callejón del Beso', clear: [[5, 14]] },
      { at: 1700, span: 6, kind: 'elote', name: 'Xe bắp elote', clear: [-7, -4] },
      { at: 1880, span: 70, kind: 'festival', name: 'Giấy hoa papel picado', params: { style: 'papelpicado', length: 70, stalls: false } },
      { at: 2100, span: 26, kind: 'mercado', name: 'Chợ Hidalgo', clear: [[5, 32]] },
      { at: 2340, span: 10, kind: 'estudiantina', name: 'Callejoneada', clear: [4, 9] },
      { at: 2560, span: 16, kind: 'ofrendas', name: 'Ofrenda đầu phố' },
      { at: 2760, span: 16, kind: 'jardin', name: 'Lầu nhạc Jardín de la Unión', clear: [-26, -7] },
      { at: 3000, span: 30, kind: 'teatro', name: 'Teatro Juárez', clear: [[7, 34]], lead: 800 },
      { at: 3220, span: 20, kind: 'basilica', name: 'Vương cung thánh đường', clear: [[-36, -7]], lead: 800 },
      { at: 3420, span: 14, kind: 'portal', name: 'Cà phê quảng trường', clear: [4, 8] },
      { at: 3640, span: 30, kind: 'flowerarch', name: 'Cổng hoa đón linh hồn', lead: 700 },
      { at: 3820, span: 22, kind: 'ofrendas', name: 'Bàn thờ ofrenda', clear: [[4, 8], [-8, -4]] },
      { at: 3990, span: 18, kind: 'catrinas', name: 'Những nàng Catrina', clear: [[3.5, 7], [-8, -4]] },
      { at: 4140, span: 14, kind: 'skullstall', name: 'Sạp đầu lâu đường', clear: [-8, -4] },
      { at: 4300, span: 14, kind: 'tapete', name: 'Thảm hoa mùn cưa', clear: [3.5, 7] },
      { at: 4420, span: 60, kind: 'festival', name: 'Phố hội rực màu', params: { style: 'papelpicado', length: 60, stalls: false } },
      { at: 4660, span: 14, kind: 'pipila', name: 'Tượng đài El Pípila', clear: [12, 40], lead: 900 },
      { at: 4800, span: 55, kind: 'mirador', name: 'Cả thành phố dưới chân đồi', clear: [-10, -4] },
      { at: 4980, span: 45, kind: 'panteon', name: 'Nghĩa trang đêm nến', clear: [4, 14] },
      { at: 5120, kind: 'fireworks', name: 'Pháo hoa đêm hội', params: { d: -160, height: 40 } },
    ],
  },
  init: guanajuatoInit,
};
