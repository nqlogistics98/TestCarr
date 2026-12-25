
/* =====================================================================================
   RIO DE JANEIRO, BRAZIL, in summer. The wave-patterned promenade of Copacabana, Botafogo bay
   under the Sugarloaf, the white arches of Lapa, the hill streets of Santa Teresa with their little
   yellow tram, and the rain forest road below Corcovado.
   ===================================================================================== */
const BR_PAINT = ['#f2c14e', '#e8735a', '#6fb3c9', '#f4ead4', '#8cc084', '#d98cb0', '#f08a3c', '#9fb2e0'];

// one 8 m wave length of the black and white stone promenade; the waves run along the shore
function brWaves(b) {
  const d0 = -3.4, width = 6.8, bands = 8, bw = width / bands, seg = 12;
  b.quad(V(d0, -0.02, 4), V(d0 + width, -0.02, 4), V(d0 + width, -0.02, -4), V(d0, -0.02, -4), 'paving#d8d4ca');
  for (let k = 0; k < bands; k += 2) {
    for (let i = 0; i < seg; i++) {
      const z0 = 4 - (i * 8) / seg, z1 = 4 - ((i + 1) * 8) / seg;
      const off = (z) => Math.sin((z / 8) * TAU) * 0.62;
      const a = Math.max(d0, d0 + k * bw + off(z0)), c = Math.max(d0, d0 + k * bw + off(z1));
      b.quad(V(a, 0, z0), V(Math.min(d0 + width, a + bw), 0, z0), V(Math.min(d0 + width, c + bw), 0, z1), V(c, 0, z1), 'paving#2c2a2a');
    }
  }
}
function brUmbrella(b, a, c, lean = 0.12) {
  const top = V(lean, 2.15, 0);
  b.beam(V(0, -0.3, 0), top, 0.045, 'metal#d8d8d4');
  for (let k = 0; k < 8; k++) {
    const t = (k / 8) * TAU, u = ((k + 1) / 8) * TAU;
    const p = V(top.x + Math.cos(t) * 1.15, 1.75, Math.sin(t) * 1.15), q = V(top.x + Math.cos(u) * 1.15, 1.75, Math.sin(u) * 1.15);
    b.blade(top.clone().add(V(0, 0.08, 0)), p, q, `fabric${k % 2 ? a : c}`);
    b.blade(p, q, p.clone().lerp(q, 0.5).add(V(0, -0.14, 0)), `fabric${k % 2 ? a : c}`);
  }
}
// an umbrella with low beach chairs and a towel
function brBeachSet(b, kit, i) {
  const rnd = kit.rng(500 + i);
  const cols = [['#e8382a', '#f4f0e4'], ['#f6c21c', '#1a6ab0'], ['#1f9a5a', '#f6c21c'], ['#2a7ac8', '#f4f0e4']][i];
  brUmbrella(b, cols[0], cols[1], 0.1 + rnd() * 0.2);
  for (const s of [-1, 1]) {
    if (rnd() < 0.25) continue;
    b.at(s * 0.95, 0, 0.35 + rnd() * 0.4, (rnd() - 0.5) * 0.8, () => {
      const m = `fabric${pick(rnd, BR_PAINT)}`;
      b.quad(V(-0.3, 0.28, 0.35), V(0.3, 0.28, 0.35), V(0.3, 0.3, -0.15), V(-0.3, 0.3, -0.15), m, { double: true });
      b.quad(V(-0.3, 0.3, -0.15), V(0.3, 0.3, -0.15), V(0.3, 0.85, -0.55), V(-0.3, 0.85, -0.55), m, { double: true });
      for (const x of [-0.31, 0.31]) { b.beam(V(x, 0, 0.45), V(x, 0.85, -0.55), 0.035, 'metal#c8ccd0'); b.beam(V(x, 0, -0.5), V(x, 0.32, 0.35), 0.035, 'metal#c8ccd0'); }
    });
  }
  const tx = (rnd() - 0.5) * 2;
  b.quad(V(tx - 0.45, 0.02, 2.4), V(tx + 0.45, 0.02, 2.4), V(tx + 0.45, 0.02, 0.9), V(tx - 0.45, 0.02, 0.9), `fabric${pick(rnd, BR_PAINT)}`);
  b.box(-0.15, 0, 0.55, 0.2, 0.28, 0.85, 'paint#d8e8f0');
}
// volleyball or footvolley net on the sand
function brNet(b) {
  for (const x of [-4.5, 4.5]) { b.cyl(x, -0.3, 0, 0.07, 0.06, 2.8, 'metal#e8c830', { seg: 8 }); b.cyl(x, 0, 0, 0.14, 0.14, 1.1, 'fabric#1a6ab0', { seg: 8 }); }
  for (let i = 0; i <= 36; i++) { const x = -4.5 + i * 0.25; b.beam(V(x, 1.45, 0), V(x, 2.35, 0), 0.008, 'paint#e8e8e8'); }
  for (const y of [1.45, 1.75, 2.05]) b.beam(V(-4.5, y, 0), V(4.5, y, 0), 0.008, 'paint#e8e8e8');
  b.beam(V(-4.5, 2.38, 0), V(4.5, 2.38, 0), 0.07, 'fabric#f4f4f0');
  ball(b, 1.4, 0.13, 1.6, 0.11, 'paint#f4e040', { seg: 8, steps: 5 });
}
// a promenade kiosk selling green coconuts
function brKiosk(b, rnd, sign) {
  b.box(-1.7, 0, -1.2, 1.7, 1.1, 1.2, 'wood#b88858');
  b.box(-1.8, 1.1, -1.3, 1.8, 1.18, 1.3, 'wood#8a5a34', { bottom: true });
  b.box(-1.55, 1.18, -1.05, 1.55, 2.3, -0.9, 'metal#e8ece8');
  for (const x of [-1.6, 1.6]) for (const z of [-1.1, 1.1]) b.beam(V(x, 1.18, z), V(x, 2.65, z), 0.07, 'metal#e8ece8');
  b.hip(0, 2.65, 0, 3.8, 2.8, 0.75, 'fabric#f4f0e4', { over: 0.6, ridge: false, under: 'fabric#d8d4c8' });
  b.sign(sign, 0, 2.45, 1.42, { width: 2.6, back: false });
  for (let k = 0; k < 16; k++) ball(b, -1.4 + (k % 8) * 0.4, 1.3 + Math.floor(k / 8) * 0.2, 0.85 - Math.floor(k / 8) * 0.2, 0.13, k % 3 ? 'leaf#7a9a2a' : 'leaf#9aa83a', { seg: 8, steps: 5 });
  for (let k = 0; k < 30; k++) ball(b, 2.0 + (rnd() - 0.5) * 0.7, 0.13 + (k / 30) * 0.45, (rnd() - 0.5) * 0.8, 0.13, 'leaf#829a30', { seg: 6, steps: 4 });
  for (const x of [-3, 3.3]) { cafeSet(b, x, 0, 0.6, { top: 'paint#e8e8e0', seat: 'paint#e8c020' }); }
}
// a Copacabana apartment block: stacked balconies and window bands, shops below
function brBlock(b, kit, i) {
  const rnd = kit.rng(520 + i), w = 17, d = 10, floors = [10, 12, 9, 11, 13][i];
  const wall = ['plaster#f0ece0', 'plaster#d8c4a8', 'plaster#e8e4dc', 'plaster#c8d4d8', 'plaster#ead8c0'][i];
  const band = ['plaster#c8beae', 'plaster#f4f0e4', 'plaster#a89c8c', 'plaster#f0f0ec', 'plaster#b8a48c'][i];
  b.box(-w / 2, -3, -d / 2, w / 2, 4, d / 2 - 0.5, wall);
  for (let k = 0; k < 5; k++) {
    const x = -w / 2 + 0.3 + k * ((w - 0.6) / 5), x1 = x + (w - 0.6) / 5 - 0.3;
    b.quad(V(x, 0.1, d / 2 - 0.48), V(x1, 0.1, d / 2 - 0.48), V(x1, 3.1, d / 2 - 0.48), V(x, 3.1, d / 2 - 0.48), k === 2 ? 'door#6a5a3a' : 'shop');
  }
  b.box(-w / 2 - 0.2, 3.4, -d / 2, w / 2 + 0.2, 3.9, d / 2 + 0.6, band, { bottom: true });
  for (let f = 0; f < floors; f++) {
    const y = 4 + f * 3.0;
    b.box(-w / 2, y, -d / 2, w / 2, y + 3, d / 2 - 1.0, wall, { top: false });
    const style = i % 3;
    if (style === 1) { // continuous window band
      b.quad(V(-w / 2 + 0.4, y + 0.9, d / 2 - 0.97), V(w / 2 - 0.4, y + 0.9, d / 2 - 0.97), V(w / 2 - 0.4, y + 2.6, d / 2 - 0.97), V(-w / 2 + 0.4, y + 2.6, d / 2 - 0.97), 'glass#9ab4c4', {});
      for (let x = -w / 2 + 2; x < w / 2 - 1; x += 2.1) b.box(x - 0.08, y + 0.9, d / 2 - 0.99, x + 0.08, y + 2.6, d / 2 - 0.9, band);
    } else {
      for (let k = 0; k < 6; k++) {
        const x = -w / 2 + 0.5 + k * ((w - 1) / 6);
        b.quad(V(x + 0.25, y + 0.5, d / 2 - 0.97), V(x + 2.2, y + 0.5, d / 2 - 0.97), V(x + 2.2, y + 2.55, d / 2 - 0.97), V(x + 0.25, y + 2.55, d / 2 - 0.97), 'window');
      }
    }
    b.box(-w / 2, y - 0.1, d / 2 - 1, w / 2, y + 0.1, d / 2 + (style === 2 && f % 2 ? 0.1 : 0.35), band, { bottom: true });
    if (style === 0) for (const x of [-w / 2 + 0.2, -w / 6, w / 6, w / 2 - 0.2]) b.box(x - 0.12, y, d / 2 - 1, x + 0.12, y + 3, d / 2 + 0.3, band);
    else b.railing(V(-w / 2 + 0.2, y + 0.1, d / 2 + 0.25), V(w / 2 - 0.2, y + 0.1, d / 2 + 0.25), 0.9, 'metal#c8ccd0', { gap: 1.1, post: 0.04 });
    for (let k = 0; k < 2; k++) if (rnd() < 0.5) herbs(b, rnd, -w / 2 + 1 + rnd() * (w - 2), y + 0.2, d / 2 - 0.3, 0.4, 14, ['leaf#4d7a2a', 'leaf#6b9636'], 0.22);
    for (let k = 0; k < 2; k++) { const x = -w / 2 + 1 + rnd() * (w - 2); if (rnd() < 0.3) b.box(x, y + 0.45, d / 2 - 0.97, x + 0.75, y + 0.95, d / 2 - 0.7, 'metal#d8d8d4'); }
  }
  const H = 4 + floors * 3;
  b.box(-w / 2, H, -d / 2, w / 2, H + 1.1, d / 2 - 1, wall);
  b.box(-2, H + 1.1, -3, 2.5, H + 3.4, 0.5, band);
}
// colonial town house of Lapa and Santa Teresa: tall shutters, iron balconies, tiled roof
function brSobrado(b, kit, i, sign) {
  const rnd = kit.rng(540 + i);
  const walls = ['plaster#e8b84a', 'plaster#3f8a9a', 'plaster#d86a4a', 'plaster#f0e4cc', 'plaster#8ab87a', 'plaster#c87a9a'];
  house(b, rnd, {
    w: 7.6, d: 8, floors: i % 3 === 0 ? 3 : 2, gf: 4, fh: 3.7, wall: walls[i], trim: 'plaster#f8f2e2', bays: 3, win: i % 2 ? 'shutters#2f6a5a' : 'shutters#e8e4d8', door: i % 3,
    doorFill: i % 2 ? 'door#2a5a7a' : 'door#7a3a22', balcony: [1], roof: i % 2 ? 'hip' : 'flat', tile: 'tile#c8704a', ww: 0.55, wh: 0.76, sign, pots: 2, bloom: 'fabric#e8285a', grille: i % 3 === 1,
  });
  if (i % 3 === 2) creeper(b, rnd, -2.4, 7.8, 4.2, 2.4, 4, 300, ['fabric#d8247c', 'fabric#ee4a93']);
  lampBracket(b, 3.3, 3.1, 4.0);
}
// hillside houses of the comunidade: bare brick, painted render, water tanks, washing
function brHill(b, kit, i) {
  const rnd = kit.rng(560 + i), w = 5.5 + (i % 3), H = 2.9 + (i % 3) * 1.4;
  const wall = i % 2 ? 'brick#d8926a' : `plaster${BR_PAINT[(i * 3) % 8]}`;
  b.box(-w / 2, -5, -3, w / 2, H, 2.6, wall, { top: false });
  b.box(-w / 2 - 0.1, H, -3.1, w / 2 + 0.1, H + 0.16, 2.7, 'concrete#b0a898');
  for (let fl = 0; fl < (H > 4 ? 2 : 1); fl++) for (let k = 0; k < 2; k++) {
    const x = -w / 2 + 0.6 + k * (w - 2.2);
    b.quad(V(x, 0.9 + fl * 2.6, 2.62), V(x + 1, 0.9 + fl * 2.6, 2.62), V(x + 1, 2.0 + fl * 2.6, 2.62), V(x, 2.0 + fl * 2.6, 2.62), rnd() < 0.6 ? 'window' : 'shutters#3a7ac0');
  }
  b.cyl(-w / 2 + 1, H + 0.16, -1.4, 0.7, 0.75, 0.95, 'paint#2a62b0', { seg: 10 });
  if (i % 2) { b.box(0, H + 0.16, -3, w / 2, H + 2.4, 0, `plaster${BR_PAINT[(i + 2) % 8]}`); b.quad(V(0.4, H + 0.9, 0.02), V(1.4, H + 0.9, 0.02), V(1.4, H + 1.9, 0.02), V(0.4, H + 1.9, 0.02), 'window'); }
  for (let k = 0; k < 4; k++) b.quad(V(-w / 2 + 0.3 + k * 0.55, H + 0.7, 1.8), V(-w / 2 + 0.75 + k * 0.55, H + 0.7, 1.8), V(-w / 2 + 0.75 + k * 0.55, H + 1.3, 1.8), V(-w / 2 + 0.3 + k * 0.55, H + 1.3, 1.8), `fabric${pick(rnd, BR_PAINT)}`, { double: true });
}
// the little yellow tram of Santa Teresa: open sides, running boards, clerestory roof. front = -z
function brTram(b) {
  const yellow = { l: 'paint', c: '#f2b818', rough: 0.35, metal: 0.2 }, wood = 'wood#8a5a30';
  b.box(-1.15, 0.6, -3.6, 1.15, 0.85, 3.6, 'metal#2a2c30', { bottom: true });
  for (const z of [-3.6, 3.6]) {
    b.box(-1.15, 0.85, z - 0.06, 1.15, 1.75, z + 0.06, yellow);
    for (const x of [-1.1, -0.38, 0.38, 1.1]) b.beam(V(x, 1.75, z), V(x, 2.95, z), 0.09, yellow);
    b.box(-1.18, 2.95, z - 0.1, 1.18, 3.2, z + 0.1, yellow);
    ball(b, 0, 1.3, z + Math.sign(z) * 0.14, 0.14, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 9, steps: 5 });
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const z = -3.2 + k * 1.28;
      b.beam(V(s * 1.1, 0.85, z), V(s * 1.1, 2.95, z), 0.07, wood);
      if (k < 5) b.box(-1.05, 1.35, z + 0.55, 1.05, 1.45, z + 0.95, wood, { bottom: true });
    }
    b.box(s * 1.42 - 0.16, 0.45, -3.2, s * 1.42 + 0.16, 0.53, 3.2, wood, { bottom: true });
    b.box(s * 1.14 - 0.05, 2.95, -3.6, s * 1.14 + 0.05, 3.2, 3.6, yellow);
    for (const z of [-2.2, 2.2]) wheel(b, s * 0.8, 0.38, z, 0.38, 0.12, { tyre: 'metal#3a3c40', hub: 'metal#5a5e64' });
  }
  loft(b, [[-3.75, 1.05, 3.18, 3.28], [-3.3, 1.22, 3.2, 3.4], [3.3, 1.22, 3.2, 3.4], [3.75, 1.05, 3.18, 3.28]], 'paint#e8e2d0', { round: 0.1 });
  b.box(-0.6, 3.4, -2.8, 0.6, 3.68, 2.8, yellow);
  b.box(-0.68, 3.68, -2.95, 0.68, 3.76, 2.95, 'paint#e8e2d0', { bottom: true });
  b.beam(V(0, 3.75, 0), V(0, 4.7, 1.6), 0.05, 'metal#2a2c30');
}
// yellow Rio taxi with its blue stripe (no lettering)
function brTaxi(b) {
  const paint = { l: 'paint', c: '#f4c41a', rough: 0.22, metal: 0.3 }, glass = { l: 'glass', c: '#5a7488', metal: 0.6 };
  loft(b, [[-2.2, 0.72, 0.42, 0.66], [-2.05, 0.86, 0.34, 0.8], [-1.0, 0.9, 0.3, 0.98], [0.9, 0.9, 0.3, 1.02], [1.9, 0.88, 0.34, 1.0], [2.2, 0.76, 0.44, 0.86]], paint, { round: 0.2 });
  loft(b, [[-0.95, 0.76, 0.95, 1.02], [-0.3, 0.74, 0.95, 1.46], [0.75, 0.74, 0.95, 1.48], [1.6, 0.72, 0.95, 1.12]], glass, { round: 0.2 });
  loft(b, [[-0.34, 0.66, 1.44, 1.5], [0.2, 0.7, 1.45, 1.55], [0.82, 0.66, 1.44, 1.5]], paint, { round: 0.1 });
  b.box(-0.22, 1.56, 0.0, 0.22, 1.7, 0.2, { l: 'paint', c: '#f8f4e8', glow: 1.4 });
  for (const s of [-1, 1]) {
    for (const z of [-0.32, 0.45]) b.beam(V(s * 0.755, 0.98, z), V(s * 0.735, 1.46, z), 0.07, paint);
    b.box(s * 0.905 - 0.01, 0.66, -1.9, s * 0.905 + 0.01, 0.8, 1.95, 'paint#1a4aa8');
    for (const z of [-1.42, 1.42]) wheel(b, s * 0.82, 0.32, z, 0.32, 0.2);
    ball(b, s * 0.55, 0.66, -2.17, 0.11, { l: 'glass', c: '#fff6da', glow: 2 }, { seg: 8, steps: 4 });
    b.box(s * 0.55 - 0.16, 0.72, 2.18, s * 0.55 + 0.16, 0.86, 2.21, { l: 'glass', c: '#c81a12', glow: 1.3 });
  }
  b.box(-0.35, 0.48, -2.23, 0.35, 0.66, -2.18, 'metal#24262a');
}

function brYacht(b, i) {
  b.hull(0, 0, 0, 8, 2.4, 0.9, i % 2 ? 'paint#f4f2ec' : 'paint#2a5a9a', { sheer: 0.35, rim: 'wood#8a6a44', deck: 'wood#c8a878' });
  b.cyl(0.4, 0.8, 0, 0.08, 0.04, 10, 'metal#e8e8e8', { seg: 7 });
  b.beam(V(0.4, 1.7, 0), V(-3, 1.6, 0), 0.08, 'metal#e8e8e8');
  limb(b, V(0.3, 1.8, 0), V(-2.9, 1.75, 0), 0.16, 0.12, 'fabric#e8e4d8', 8);
  b.beam(V(0.4, 10.7, 0), V(4, 0.95, 0), 0.015, 'metal#8a8e92'); b.beam(V(0.4, 10.7, 0), V(-3.9, 1.1, 0), 0.015, 'metal#8a8e92');
  b.box(-1.8, 0.8, -0.6, -0.2, 1.25, 0.6, 'paint#f4f2ec');
}
// Sugarloaf and Urca hill: smooth granite domes, forest at their feet and on their shoulders
function brDome(rx, rz, H, seed, lean = 0) {
  const na = 56, nr = 30, pos = [], idx = [], sprouts = [];
  for (let j = 0; j <= nr; j++) {
    const t = j / nr;
    for (let i = 0; i <= na; i++) {
      const a = ((i % na) / na) * TAU;
      // steep flanks, rounded crown
      const r = (1 - Math.pow(t, 3.2)) * (1 - t * 0.28) + 0.02 * (1 - t);
      const k = 1 + 0.16 * fbm(Math.cos(a) * 2 + seed, Math.sin(a) * 2 + t * 3) + 0.05 * fbm(a * 9 + seed, t * 2);
      const x = Math.cos(a) * rx * r * k + lean * t * t * rx, z = Math.sin(a) * rz * r * k;
      pos.push(x, t * H - 2, z);
      if (i < na && j < nr && hash(i * 7.1 + j * 13.3 + seed) < (t < 0.3 ? 0.55 : t > 0.93 ? 0.5 : noise(a * 3 + seed, t * 6) > 0.66 ? 0.34 : 0.02)) {
        sprouts.push({ at: V(x, t * H - 3, z), species: hash(i + j * 3.7) > 0.5 ? 'camphor' : 'broad', h: 6 + hash(i * j + 1) * 4, w: 1.2, lod: 2.5 });
      }
    }
  }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
    const a = j * (na + 1) + i, c = a + na + 1;
    idx.push(a, c, a + 1, a + 1, c, c + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geometry: g, sprouts };
}

// the white double arches of the Lapa aqueduct, crossing the road; the road passes a wide central arch
function brArcos(b, half) {
  const white = 'plaster#f4f0e6', trim = 'stone#e8e0cc', span = half + 2.2;
  const pier = (x, w, h0, h1) => b.box(x - w / 2, h0, -1.5, x + w / 2, h1, 1.5, white);
  const bay = (x0, x1, spring, top, base) => {
    const cx = (x0 + x1) / 2, r = (x1 - x0) / 2;
    for (const [z, flip] of [[1.45, 1], [-1.45, -1]]) spandrel(b, cx, spring, z, r, top, white, 12);
    arch(b, cx, spring, 0, r - 0.05, 0.35, 3.0, trim, { seg: 12 });
  };
  // great arch over the road, and the rows of small arches to each side
  pier(-span - 0.9, 1.8, -2, 7.2); pier(span + 0.9, 1.8, -2, 7.2);
  for (const z of [1.45, -1.45]) spandrel(b, 0, 2.2, z, span, 9.6, white, 16);
  arch(b, 0, 2.2, 0, span - 0.05, 0.4, 3.0, trim, { seg: 16 });
  for (const s of [-1, 1]) {
    let x = span + 1.8;
    for (let k = 0; k < 9; k++) {
      const a = s * x, c = s * (x + 6);
      bay(Math.min(a, c), Math.max(a, c), 3.8, 9.6, 0);
      pier(s * (x + 6.8), 1.6, -3, 3.8);
      pier(s * (x + 6.8), 1.6, 3.8, 9.6);
      x += 7.6;
    }
  }
  const L = span + 1.8 + 9 * 7.6;
  b.box(-L, 9.6, -1.7, L, 10.1, 1.7, trim, { bottom: true });
  // upper row of arches
  for (let x = -L + 0.6; x < L - 3; x += 3.8) {
    b.box(x - 0.45, 10.1, -1.2, x + 0.45, 13.0, 1.2, white);
    for (const z of [1.15, -1.15]) spandrel(b, x + 1.9, 13.0, z, 1.45, 15.2, white, 8);
    arch(b, x + 1.9, 13.0, 0, 1.4, 0.22, 2.4, trim, { seg: 8 });
  }
  b.box(-L, 15.2, -1.5, L, 15.8, 1.5, trim, { bottom: true });
  for (const z of [-1.4, 1.4]) b.railing(V(-30, 15.8, z), V(30, 15.8, z), 0.8, 'metal#3a4248', { gap: 0.9, post: 0.05 });
}
// a flight of stairs covered in bright ceramic, climbing away from the street
function brStairs(b, rnd) {
  const cols = ['#c8201a', '#f2b818', '#1f7ac0', '#2f9a5a', '#f4f0e0', '#e8601a'];
  const n = 36, run = 0.55, rise = 0.29, w = 6;
  for (let k = 0; k < n; k++) {
    const y = k * rise, z = -k * run;
    b.quad(V(-w / 2, y + rise, z), V(w / 2, y + rise, z), V(w / 2, y + rise, z - run), V(-w / 2, y + rise, z - run), 'concrete#b8ac98');
    for (let i = 0; i < 12; i++) {
      const x = -w / 2 + i * (w / 12), c = rnd() < 0.62 ? (k % 9 < 2 ? '#1f7ac0' : '#c8201a') : pick(rnd, cols);
      b.quad(V(x, y, z + 0.005), V(x + w / 12 - 0.015, y, z + 0.005), V(x + w / 12 - 0.015, y + rise - 0.015, z + 0.005), V(x, y + rise - 0.015, z + 0.005), `mosaic${c}`);
    }
    for (const s of [-1, 1]) b.box(s * (w / 2 + 0.25) - 0.25, -1, z - run, s * (w / 2 + 0.25) + 0.25, y + rise + 0.35, z, k % 4 < 2 ? 'mosaic#c8301e' : 'mosaic#f2b818');
  }
}
// samba school percussion and feathered costume stands, ready for carnival
function brSamba(b, rnd) {
  for (let i = 0; i < 5; i++) {
    const x = -2.6 + i * 1.3, r = i % 2 ? 0.3 : 0.38, h = i % 2 ? 0.45 : 0.6;
    b.cyl(x, 0.35, 0.6, r, r, h, `metal${i % 2 ? '#c8d0d8' : '#2a7ac0'}`, { seg: 14 });
    b.cyl(x, 0.35 + h, 0.6, r * 0.94, r * 0.94, 0.03, 'paint#f4f0e4', { seg: 14 });
    for (const y of [0.37, 0.33 + h]) b.cyl(x, y, 0.6, r + 0.02, r + 0.02, 0.05, 'metal#e8e8e8', { seg: 14, cap: false });
    b.beam(V(x - 0.15, 0, 0.6), V(x, 0.35, 0.6), 0.04, 'metal#3a3c40'); b.beam(V(x + 0.15, 0, 0.6), V(x, 0.35, 0.6), 0.04, 'metal#3a3c40');
  }
  for (let i = 0; i < 4; i++) {
    const x = -2.4 + i * 1.6, c = [['#f2b818', '#1f9a5a'], ['#e8285a', '#f4f0e4'], ['#1f7ac0', '#8a3ab0'], ['#1f9a5a', '#f2b818']][i];
    b.beam(V(x, 0, -0.8), V(x, 1.7, -0.8), 0.06, 'metal#c8a848');
    b.lathe(x, 0.6, -0.8, [[0.5, 0], [0.22, 0.45], [0.17, 0.75], [0.24, 0.9]], `fabric${c[0]}`, { seg: 12 });
    for (let k = 0; k < 17; k++) {
      const a = -1.35 + (k / 16) * 2.7, tip = V(x + Math.sin(a) * 1.25, 1.55 + Math.cos(a) * 1.25, -1.0 - Math.abs(a) * 0.08);
      const mid = V(x + Math.sin(a) * 0.5, 1.55 + Math.cos(a) * 0.5, -0.86), side = V(Math.cos(a) * 0.13, -Math.sin(a) * 0.13, 0);
      b.blade(V(x, 1.55, -0.82), mid.clone().add(side), mid.clone().sub(side), `fabric${c[1]}`);
      b.blade(mid.clone().add(side), tip, mid.clone().sub(side), `fabric${k % 2 ? c[0] : c[1]}`);
    }
    ball(b, x, 1.68, -0.78, 0.13, { l: 'metal', c: '#e8c050', metal: 0.9, rough: 0.25 }, { seg: 9, steps: 5 });
  }
}

function rioInit(assets, kit) {
  const parts = {};
  const S = (t, o = {}) => kit.sign({ w: 3.0, h: 0.6, lines: [{ t, size: 0.34 }], bg: '#f4f0e0', fg: '#1a5a3a', border: '#1a5a3a', wear: 0.8, ...o });
  const signs = {
    coco: S('ÁGUA DE COCO', { bg: '#1f7a4a', fg: '#fff4c0', border: '#fff4c0', lit: 0.5 }),
    lanche: S('LANCHONETE', { bg: '#c8301e', fg: '#fff4e0', border: '#fff4e0', lit: 0.5 }),
    padaria: S('PADARIA', { lit: 0.3 }),
    bar: S('BAR E RESTAURANTE', { bg: '#1a3a6a', fg: '#ffe8a0', border: '#ffe8a0', lit: 0.6 }),
    samba: S('RODA DE SAMBA', { bg: '#2a1a3a', fg: '#ffd040', border: '#ffd040', lit: 0.8 }),
    atelier: S('ATELIÊ · ARTESANATO', { fg: '#7a2a5a', border: '#7a2a5a' }),
  };
  parts.br_waves = kit.make(brWaves);
  for (let i = 0; i < 2; i++) parts[`br_yacht${i}`] = kit.make((b) => brYacht(b, i));
  for (let i = 0; i < 4; i++) parts[`br_beach${i}`] = kit.make((b) => brBeachSet(b, kit, i));
  for (let i = 0; i < 5; i++) parts[`br_block${i}`] = kit.make((b) => brBlock(b, kit, i));
  for (let i = 0; i < 6; i++) parts[`br_sob${i}`] = kit.make((b) => brSobrado(b, kit, i, [signs.bar, signs.padaria, undefined, signs.atelier, signs.lanche, undefined][i]));
  for (let i = 0; i < 6; i++) parts[`br_hill${i}`] = kit.make((b) => brHill(b, kit, i));
  parts.br_lamp = kit.make((b) => lamp(b, { h: 5.2, arms: 2, iron: 'metal#4a5258' }));
  parts.br_bench = kit.make((b) => bench(b));
  parts.br_tram = kit.make(brTram);
  parts.br_taxi = kit.make(brTaxi);
  parts.br_rail = kit.make((b) => { for (const x of [-0.72, 0.72]) b.box(x - 0.04, -0.02, -4.05, x + 0.04, 0.025, 4.05, 'metal#7a7e84'); });
  grow(parts, kit, 'br_coco', { species: 'palm', h: 9 });
  grow(parts, kit, 'br_royal', { species: 'areca', h: 18, w: 1.5 });
  grow(parts, kit, 'br_fig', { species: 'banyan', h: 12 });
  grow(parts, kit, 'br_tree', { species: 'camphor', h: 9 });
  grow(parts, kit, 'br_quaresma', { species: 'jacaranda', h: 8 }); // purple quaresmeira
  grow(parts, kit, 'br_flame', { species: 'flame', h: 9 });
  grow(parts, kit, 'br_banana', { species: 'banana', h: 3.4 });
  grow(parts, kit, 'br_fern', { species: 'treefern', h: 5 });
  grow(parts, kit, 'br_bamboo', { species: 'bamboo', h: 9 });
  grow(parts, kit, 'br_bouga', { species: 'azalea', h: 1.6, group: 'pink' });

  const events = {
    kiosk(f) {
      f.build((b) => brKiosk(b, kit.rng(600), signs.coco), f.at, -(f.half + 3.6), { face: 'road', y: f.roadY(f.at) + 0.1 });
    },
    volley(f) {
      for (let i = 0; i < 3; i++) f.build(brNet, f.at + i * 15, -(f.half + 17 + (i % 2) * 5), { rot: f.heading(f.at) + Math.PI / 2 * (i % 2 ? 1 : 0.0) });
    },
    umbrellas(f) {
      for (let i = 0; i < 46; i++) {
        const s = f.at + f.rnd() * f.span, d = -(f.half + 11 + f.rnd() * 20);
        f.put(`br_beach${(f.rnd() * 4) | 0}`, s, d, { rot: f.rnd() * 6.28 });
      }
    },
    surf(f) {
      f.build((b) => {
        const rnd = kit.rng(602);
        for (const x of [-2, 2]) b.beam(V(x, 0, 0), V(x, 1.3, 0), 0.1, 'wood#8a6a44');
        b.beam(V(-2.2, 1.15, 0), V(2.2, 1.15, 0), 0.09, 'wood#8a6a44');
        for (let i = 0; i < 7; i++) {
          const x = -1.8 + i * 0.6, c = `paint${pick(rnd, BR_PAINT)}`;
          loftBoard(b, x, c);
        }
      }, f.at, -(f.half + 9.2), { face: 'road' });
    },
    sugarloaf(f) {
      const rockMat = kit.own(new THREE.MeshStandardMaterial({ color: '#8f847a', roughness: 0.92, map: null }));
      const stain = assets.tex.rock;
      if (stain?.image) {
        const t = kit.own(new THREE.Texture(stain.image));
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
        rockMat.map = t;
        rockMat.color.set('#c8bcae');
      }
      const make = (spec, s, d) => {
        const { geometry, sprouts } = brDome(...spec);
        const p = geometry.attributes.position, uv = [];
        for (let i = 0; i < p.count; i++) uv.push((p.getX(i) + p.getZ(i)) / 24, p.getY(i) / 40);
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geometry.userData.sprouts = sprouts;
        f.own(geometry);
        const mesh = new THREE.Mesh(geometry, rockMat);
        mesh.castShadow = false;
        f.add(mesh, s, d, { y: f.level });
        return mesh;
      };
      // Urca hill in front and lower, the Sugarloaf behind it
      const urca = [75, 62, 78, 7, 0.1], loaf = [66, 52, 168, 19, -0.12];
      make(urca, f.at - 40, -230);
      make(loaf, f.at + 120, -340);
      const a = [f.at - 40, -230, f.level + 79], c = [f.at + 120, -335, f.level + 163];
      f.cable(a, c, { sag: 7, radius: 0.22, color: '#3a3e44', parts: 24 });
      f.cable([f.at - 110, -92, f.level + 5], a, { sag: 6, radius: 0.22, color: '#3a3e44', parts: 24 });
      const car = () => {
        const b = new kit.Builder();
        const glass = 'glass#b8d0e0';
        b.box(-2.2, -5.4, -1.5, 2.2, -4.7, 1.5, 'paint#c8301e', { bottom: true });
        b.box(-2.3, -4.7, -1.6, 2.3, -2.6, 1.6, glass);
        b.box(-2.4, -2.6, -1.7, 2.4, -2.1, 1.7, 'paint#e8e4da', { bottom: true });
        for (const x of [-0.6, 0.6]) b.beam(V(x, -2.1, 0), V(0, 0, 0), 0.18, 'metal#3a3e44');
        const [g, m] = b.part(kit);
        f.own(g);
        const mesh = new THREE.Mesh(g, m);
        f.group.add(mesh);
        return mesh;
      };
      const cars = [car(), car()];
      const spans = [[f.pos(...a), f.pos(...c), 7], [f.pos(f.at - 110, -92, f.level + 5), f.pos(...a), 6]];
      // low buildings and boats at the foot of the hills
      for (let i = 0; i < 26; i++) f.put(`br_sob${i % 6}`, f.at - 110 + i * 9, -(150 + (i % 3) * 6), { y: f.level + 1.2, rot: Math.PI / 2, scale: 1.1 });
      f.build((b) => { b.box(-4, -3, -125, 4, 1.2, 125, 'stone#c8bca4'); }, f.at + 10, -146, { y: f.level });
      return {
        update({ t }) {
          cars.forEach((m, i) => {
            const [p, q, sag] = spans[i], u = 0.5 - 0.5 * Math.cos(t * 0.11 + i * 2.6);
            m.position.lerpVectors(p, q, u);
            m.position.y -= sag * 4 * u * (1 - u);
          });
        },
      };
    },
    yachts(f) {
      return movers(f, parts, Array.from({ length: 16 }, (_, i) => ({
        part: `br_yacht${i % 2}`, s: f.at + i * 14 + f.rnd() * 9, d: -(26 + f.rnd() * 95), y: f.level - 0.15, rot: 0.6 + f.rnd() * 0.5, step: bob(0.09, 0.9, i),
      })));
    },
    gardens(f) {
      f.build((b) => { // a marble fountain among flower beds in the bayside gardens
        const m = 'marble#e8e4da';
        b.lathe(0, 0, 0, [[3.6, 0], [3.7, 0.5], [3.4, 0.55], [3.3, 0.25]], m, { seg: 24 });
        b.cyl(0, 0.15, 0, 3.3, 3.3, 0.2, { l: 'glass', c: '#4a9aaa', rough: 0.05, metal: 0.5 }, { seg: 24 });
        b.lathe(0, 0.15, 0, [[0.5, 0], [0.25, 0.8], [1.3, 1.1], [1.35, 1.25], [0.2, 1.25], [0.15, 2.2], [0.6, 2.35], [0.62, 2.45], [0.08, 2.5], [0.05, 3.2]], m, { seg: 16 });
        const rnd = kit.rng(604);
        for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; herbs(b, rnd, Math.cos(a) * 5.4, 0, Math.sin(a) * 5.4, 0.7, 60, ['fabric#e8382a', 'fabric#f2b818', 'leaf#4d7a2a'], 0.2); }
      }, f.at, f.half + 13, {});
      for (let i = -3; i <= 3; i++) f.put('br_bench', f.at + i * 5, f.half + 4.6, { face: 'road' });
    },
    arcos(f) {
      f.build((b) => brArcos(b, f.half), f.at, 0, { y: f.roadY(f.at), rot: f.heading(f.at) });
      // the tram rumbling across the top
      const m = new THREE.Mesh(...partOf(parts, 'br_tram'));
      m.rotation.y = Math.PI / 2;
      f.group.add(m);
      const mid = f.pos(f.at, 0, f.roadY(f.at) + 15.85);
      return { update({ t }) { const u = ((t * 0.07) % 2), k = u < 1 ? u : 2 - u; m.position.set(mid.x + (k - 0.5) * 70, mid.y, mid.z); m.rotation.y = u < 1 ? -Math.PI / 2 : Math.PI / 2; } };
    },
    stairs(f) {
      f.build((b) => brStairs(b, kit.rng(606)), f.at, f.half + 4.2, { face: 'road', y: f.roadY(f.at) + 0.1 });
      for (const ds of [-9, 9]) f.put('br_sob3', f.at + ds, f.half + 9, { face: 'road', y: f.roadY(f.at + ds) });
    },
    samba(f) {
      f.build((b) => {
        brSamba(b, kit.rng(608));
        for (const x of [-3.6, 3.6]) b.beam(V(x, 0, -1.6), V(x, 3.6, -1.6), 0.1, 'wood#5a3a22');
        b.sign(signs.samba, 0, 3.4, -1.55, { width: 4 });
        for (let i = 0; i <= 18; i++) { const x = -3.6 + i * 0.4; ball(b, x, 2.85 - Math.sin((i / 18) * Math.PI) * 0.35, -1.55, 0.07, { l: 'glass', c: pick(kit.rng(i), BR_PAINT), glow: 2.6, glowColor: '#ffc060' }, { seg: 6, steps: 3 }); }
      }, f.at, -(f.half + 5), { face: 'road' });
    },
    feira(f) {
      const goods = [['#f2b818', '#e8741a', '#7aa030'], ['#c8185a', '#f4e040', '#4a8a2a'], ['#e8d8b0', '#b87a3a', '#c83a1a'], ['#7a2a7a', '#e8a020', '#4a8a2a']];
      for (let i = 0; i < 5; i++) f.build((b) => stall(b, kit.rng(610 + i), { cloth: i % 2 ? ['#f2b818', '#f4f0e4'] : ['#1f9a5a', '#f4f0e4'], goods: goods[i % 4] }), f.at + i * 3.6, f.half + 3.6, { face: 'road' });
    },
    tramstop(f) {
      const tram = movers(f, parts, [{ part: 'br_tram', s: f.at, d: -(f.half + 2.2), y: f.roadY(f.at) + 0.06, rot: f.heading(f.at), step: cruise(26, 1.6, 0.2) }]);
      for (let i = -5; i <= 5; i++) f.put('br_rail', f.at + i * 8, -(f.half + 2.2), { y: f.roadY(f.at + i * 8) + 0.02, rot: f.heading(f.at + i * 8) });
      f.build((b) => {
        for (const x of [-1.6, 1.6]) b.beam(V(x, 0, 0), V(x, 2.6, 0), 0.09, 'metal#2a4a3a');
        b.box(-1.9, 2.6, -0.8, 1.9, 2.74, 0.8, 'metal#2a4a3a', { bottom: true });
        b.box(-1.5, 0.45, -0.3, 1.5, 0.52, 0.2, 'wood#7a4a2a', { bottom: true });
      }, f.at - 6, -(f.half + 5.2), { face: 'road' });
      return tram;
    },
    favela(f) {
      for (let i = 0; i < 90; i++) {
        const s = f.at + f.rnd() * f.span, d = -(34 + f.rnd() * 70);
        f.put(`br_hill${(f.rnd() * 6) | 0}`, s, d, { face: 'road', rot: (f.rnd() - 0.5) * 0.5, scale: 0.9 + f.rnd() * 0.25 });
      }
    },
    botequim(f) {
      for (let i = 0; i < 4; i++) f.build((b) => { cafeSet(b, 0, 0, 0, { top: 'metal#d8d8d4', seat: 'paint#c8301e', iron: 'metal#8a8e92' }); b.cyl(0.12, 0.76, 0, 0.05, 0.05, 0.22, 'glass#e8a828', { seg: 8 }); }, f.at + i * 3, f.half + 2.6, { rot: f.heading(f.at) + Math.PI / 2 });
      f.build((b) => b.sign(signs.bar, 0, 0, 0, { width: 2.6 }), f.at + 4, f.half + 5.4, { face: 'road', y: f.roadY(f.at) + 3.6 });
    },
    mirante(f) {
      for (let i = 0; i < 8; i++) {
        f.build((b) => {
          b.box(-2.5, -4, -0.3, 2.5, 0.4, 0.3, 'rubble#a89478');
          b.box(-2.5, 0.4, -0.35, 2.5, 0.56, 0.35, 'stone#c8b89c');
          for (let x = -2.2; x < 2.4; x += 0.55) b.lathe(x, 0.56, 0, [[0.11, 0], [0.06, 0.2], [0.13, 0.4], [0.07, 0.6]], 'plaster#e8e0cc', { seg: 7 });
          b.box(-2.5, 1.16, -0.2, 2.5, 1.3, 0.2, 'stone#c8b89c', { bottom: true });
        }, f.at + i * 5, -(f.half + 4.4), { face: 'road' });
      }
    },
    saguis(f) {
      // marmosets on a wire across the forest road
      const y = f.roadY(f.at) + 6.2;
      f.cable([f.at, -(f.half + 4), y + 0.6], [f.at + 3, f.half + 4, y + 0.4], { sag: 0.6, radius: 0.025 });
      for (const [k, side] of [[0.3, 1], [0.44, -1], [0.62, 1], [0.7, 1]]) {
        const x = -(f.half + 4) + k * 2 * (f.half + 4);
        f.build((b) => {
          const m = 'fabric#8a7a66';
          tube(b, [V(-0.12, 0.12, 0), V(0.1, 0.16, 0)], 0.085, 0.07, m, 8);
          ball(b, 0.17, 0.24, 0, 0.07, m, { seg: 8, steps: 5 });
          for (const s of [-1, 1]) { ball(b, 0.17, 0.27, s * 0.07, 0.035, 'fabric#f4f0e4', { seg: 6, steps: 3 }); tube(b, [V(-0.08, 0.1, s * 0.05), V(-0.02, 0, s * 0.03)], 0.025, 0.018, m, 5); tube(b, [V(0.08, 0.12, s * 0.05), V(0.14, 0, s * 0.03)], 0.02, 0.014, m, 5); }
          const tail = [V(-0.14, 0.12, 0), V(-0.28, 0.05, 0.02), V(-0.34, -0.14, 0.04), V(-0.36, -0.34, 0.03)];
          tube(b, tail, 0.035, 0.022, m, 6);
          for (let q = 0; q < 3; q++) ball(b, tail[q + 1].x, tail[q + 1].y, tail[q + 1].z, 0.032, 'fabric#3a3028', { seg: 6, steps: 3 });
        }, f.at + 3 * k, x, { y: y + 0.5 * (1 - k) + 0.4 - 0.6 * 4 * k * (1 - k), rot: side > 0 ? 0 : Math.PI });
      }
    },
  };
  // a surfboard standing in a rack
  function loftBoard(b, x, c) {
    const n = 9, prof = (t) => Math.sin(Math.PI * clamp01(0.04 + t * 0.94)) * 0.25;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, P = (t, s) => V(x + s * prof(t), 0.1 + t * 2.1, 0.45 - t * 0.55);
      b.quad(P(t0, -1), P(t0, 1), P(t1, 1), P(t1, -1), i % 4 === 2 ? 'paint#f4f0e4' : c, { double: true });
    }
  }

  return {
    parts,
    events,
    populate(f) {
      const h = f.half;
      const hill = (s, side, d, salt, chance = 0.75) => {
        const k = hash(s * 0.43 + salt * 5.3 + side * 2);
        if (k > chance || !f.free(s, side * d, 3.5)) return;
        f.put(`br_hill${Math.floor(hash(k * 91) * 6)}`, s + (k - 0.5) * 3, side * d, { face: 'road', y: f.groundY(s, side * d) - 0.4, rot: (hash(k * 13) - 0.5) * 0.5, scale: 0.85 + hash(k * 29) * 0.3 });
      };
      for (let s = f.s0 + 4; s < f.s0 + f.length; s += 8) {
        const seg = f.segmentAt(s), id = seg.id, y = f.roadY(s);
        if (id === 'copacabana') {
          f.put('br_waves', s, -(h + 4.2), { y: y + 0.125, rot: f.heading(s) });
          if (s % 32 < 8) f.put('br_lamp', s, -(h + 0.9), { y: y + 0.1 });
          if (s % 24 < 8 && f.free(s, h + 14, 8)) f.put(`br_block${Math.floor(hash(s * 0.19) * 5)}`, s + 4, h + 12, { face: 'road', y: y + 0.02, scale: [1.32, 1, 1] });
          if (s % 24 < 8 && hash(s * 0.7) > 0.3) f.put(`br_block${Math.floor(hash(s * 0.41) * 5)}`, s + 14, h + 44, { face: 'road', y: y - 0.3, scale: [1.2, 0.85 + hash(s) * 0.4, 1] });
          if (hash(s * 1.7) > 0.55 && f.free(s, -(h + 18), 2)) f.put(`br_beach${Math.floor(hash(s * 2.3) * 4)}`, s, -(h + 12 + hash(s * 5.1) * 24), { rot: hash(s * 7) * 6.28 });
        } else if (id === 'botafogo') {
          if (s % 32 < 8) f.put('br_lamp', s, -(h + 0.9), { y: y + 0.1 });
          if (s % 24 < 8 && f.free(s, h + 34, 8)) f.put(`br_block${Math.floor(hash(s * 0.29) * 5)}`, s + 4, h + 34, { face: 'road', y: y - 0.1, scale: [1.3, 0.9, 1] });
        } else if (id === 'lapa' || id === 'santa') {
          for (const side of [-1, 1]) {
            if (id === 'santa' && side < 0 && hash(s * 0.11) > 0.3) continue;
            if (f.free(s, side * (h + 7.6), 3.8)) f.put(`br_sob${Math.floor(hash(s * 0.31 + side * 4) * 6)}`, s, side * (h + 7.6), { face: 'road', y: y + 0.02, scale: [8 / 7.6, 0.94 + 0.14 * hash(s + side), 1] });
            if (s % 32 < 8) f.put('br_lamp', s, side * (h + 0.8), { scale: 0.75 });
          }
          if (id === 'santa') {
            f.put('br_rail', s, f.keep * 2.6, { y: y + 0.015, rot: f.heading(s) });
            [22, 32, 44, 58, 74].forEach((d, r) => hill(s + (r % 2) * 4, 1, h + d, r, 0.7));
          } else {
            [30, 44].forEach((d, r) => hill(s + (r % 2) * 4, 1, h + d, r + 11, 0.5));
          }
        }
      }
    },
    backdrop(b) {
      // the granite humps of Rio, forest on their flanks
      const hump = (x, z, cx, cz, r, H) => { const q = Math.hypot(x - cx, z - cz) / r; return q < 1 ? H * Math.pow(1 - Math.pow(q, 2.2), 0.8) : 0; };
      const at = (deg, dist) => [Math.cos(deg * b.DEG) * dist, Math.sin(deg * b.DEG) * dist];
      const peaks = [[-52, 1500, 420, 330], [-28, 1350, 300, 190], [18, 1400, 330, 260], [48, 1600, 380, 210], [78, 1300, 300, 150], [125, 1500, 420, 190], [-128, 1800, 300, 170], [-118, 2000, 340, 120]].map(([deg, dist, r, H]) => [...at(deg, dist), r, H]);
      b.range({ r0: 950, r1: 2300, na: 520, nr: 52, height: (x, z, th, t) => {
        let h = b.inland(th) * b.crest(t, x, z) * (30 + 50 * Math.max(0, b.fbm(x / 330, z / 330) + 0.3));
        for (const [cx, cz, r, H] of peaks) h = Math.max(h, hump(x, z, cx, cz, r, H) * (1 + 0.06 * b.fbm(x / 70, z / 70)));
        return h;
      } }, { rock: '#6f665e', rock2: '#8a8078', veg: '#23421f', vegLine: 215, vegAmt: 1, streak: 0.5, haze: 0.4, bump: 0.8 }, -26);
      // Christ the Redeemer, arms open, on the summit of Corcovado
      const G = b.THREE, list = [];
      const col = new G.Color('#e8e6de');
      const add = (g) => list.push(b.dress(g, col, 0.55));
      add(new G.BoxGeometry(14, 16, 14).translate(0, 4, 0));
      add(new G.CylinderGeometry(4.2, 7, 34, 10).translate(0, 29, 0));
      add(new G.CylinderGeometry(5, 4.2, 9, 10).translate(0, 50.5, 0));
      for (const s of [-1, 1]) {
        add(new G.BoxGeometry(17, 5.4, 4.6).translate(s * 12, 51.5, 0));
        add(new G.BoxGeometry(5, 3.4, 3.2).translate(s * 22.5, 52, 0));
        add(new G.BoxGeometry(9, 7, 4).translate(s * 8, 48, 0));
      }
      add(new G.SphereGeometry(3.6, 10, 8).translate(0, 59.5, 0));
      const statue = b.mergeGeometries(list);
      statue.rotateY(Math.PI / 2 + 52 * b.DEG - Math.PI / 2 * 0.6);
      b.landmark(statue, -52, 1500, 0.18, 322);
    },
  };
}

const BR_PROM = {
  land: ['paving', [0.86, 0.84, 0.8]], pave: ['paving', [0.9, 0.88, 0.84]], verge: ['paving', [0.82, 0.8, 0.76]], shore: ['sand', [1.35, 1.22, 0.98]], relief: 0,
  at: (s, d, y, ry) => (d < -14 ? ['sand', [1.42, 1.28, 1.02]] : null),
};
const BR_BAY = { land: ['meadow', [0.9, 1.1, 0.7]], pave: ['paving', [0.9, 0.86, 0.78]], shore: ['sand', [1.2, 1.1, 0.9]], at: (s, d) => (d < -20 ? ['sand', [1.3, 1.18, 0.95]] : null) };
const BR_STREET = { land: ['paving', [0.78, 0.74, 0.68]], verge: ['paving', [0.74, 0.7, 0.64]], pave: ['paving', [0.86, 0.8, 0.72]], relief: 0 };
const BR_JUNGLE = { land: ['meadow', [0.6, 0.85, 0.5]], verge: ['soil', [1.05, 0.72, 0.56]], rock: { above: 22, tint: [0.75, 0.68, 0.62] }, forest: 1 };
const brTown = flat({ drop: 0.05, rough: 0 });
const brBeach = (s, a, ry, level) => {
  const t = smooth(13, 46, a);
  return lerp(level + 1.5, level - 0.4, t) - 4 * smooth(48, 80, a);
};
const brBayShore = (s, a, ry, level) => lerp(level + 1.3, level - 3, smooth(18, 34, a));
const brHills = (s, a, ry, level, side) => ry - 0.2 + 52 * smooth(20, 120, a) * (0.6 + 0.7 * noise(s / 140 + side * 8, 2.2)) + 2 * fbm(s / 30, a / 30) * smooth(20, 40, a);
const brValley = (s, a, ry) => ry - 0.3 - 30 * smooth(9, 60, a) + 62 * smooth(90, 220, a) * (0.6 + noise(s / 160, a / 90));
const brSteep = (s, a, ry, level, side) => ry - 0.2 + 36 * smooth(8, 45, a) * (0.7 + 0.6 * noise(s / 80 + side * 5, 7)) + 30 * smooth(45, 160, a) + 2.4 * fbm(s / 14, a / 9) * smooth(9, 18, a);
const brGorge = (s, a, ry) => ry - 0.3 - 26 * smooth(8, 44, a) + 2 * fbm(s / 14, a / 9) * smooth(10, 20, a) + 46 * smooth(90, 230, a);
const brForest = (side, near = 5.6) => [
  { kind: 'br_tree', per100: 22, d: [near, 40], side, scale: [0.6, 1.3] },
  { kind: 'br_fern', per100: 9, d: [near, 20], side, scale: [0.6, 1.2] },
  { kind: 'br_banana', per100: 9, d: [near, 18], side, scale: [0.8, 1.4] },
  { kind: 'fern', per100: 40, d: [5, 16], side, h: [0.6, 1.5] },
  { kind: 'broad', per100: 16, d: [14, 80], side, h: [9, 17] },
  { kind: 'br_bamboo', per100: 2.5, d: [near, 14], side, scale: [0.8, 1.1] },
  { kind: 'br_coco', per100: 3, d: [10, 40], side, scale: [0.8, 1.3] },
  { kind: 'br_quaresma', per100: 2.4, d: [8, 24], side },
];

const PLACE_RIO = {
  id: 'br-rio',
  country: 'Brazil', name: 'Rio de Janeiro', flag: '🇧🇷', continent: 'south-america', leftHand: false,
  blurb: 'Vỉa hè lượn sóng Copacabana, núi Đường và cáp treo, vòm trắng Lapa, xe điện vàng và rừng dưới chân Corcovado',
  kind: ['city', 'coast', 'mountain'],
  season: 'summer',
  road: { lanes: 4, laneWidth: 2.9, shoulder: 0.35, surface: 'asphalt', bend: 0.5, height: (s) => 3.2 + 36 * smooth(3600, 5500, s) + 6 * smooth(3300, 3900, s), markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#0f7c92', mix: 0.55, waves: 0.75 },
  times: { sunset: 5, day: 4, night: 3, dawn: 2 },
  weather: { clear: 6, overcast: 2, rain: 1.5, storm: 0.4, snow: 0, fog: 0.3 },
  air: { tint: '#cfe0e4', mix: 0.08, near: 300, far: 2400 },
  life: ['gulls'],
  traffic: {
    density: 0.55,
    mix: { sedan: 2, hatch: 3, suv: 1.5, bus: 0.8, moto: 1.6, bicycle: 0.6, van: 0.5 },
    local: [{ id: 'taxi-rio', part: 'br_taxi', kmh: 40, share: 1.6, reason: 'Taxi Rio màu vàng sọc xanh' }],
  },
  people: {
    density: 0.75,
    dress: ['đồ bơi và quần soóc', 'áo ba lỗ', 'dép tông', 'váy hè sặc sỡ', 'áo bóng đá màu vàng', 'mũ lưỡi trai'],
    activities: ['chơi bóng chuyền chân trên cát', 'chạy bộ dọc bãi biển', 'uống nước dừa', 'đạp xe', 'đánh trống samba', 'tắm nắng', 'lướt ván'],
  },
  signs: { style: 'vienna', name: 'RIO DE JANEIRO', alt: 'Copacabana', board: { bg: '#1f6a42' } },
  authentic: {
    kiosk: 'Quiosque bán nước dừa xanh trên bãi Copacabana',
    volley: 'Lưới bóng chuyền bãi biển và futevôlei',
    umbrellas: 'Bãi cát đầy ô và ghế tắm nắng mùa hè',
    surf: 'Giá ván lướt sóng bên bãi',
    sugarloaf: 'Núi Đường (Pão de Açúcar) và đồi Urca nối bằng cáp treo từ 1912',
    yachts: 'Thuyền buồm neo trong vịnh Botafogo',
    gardens: 'Vườn hoa và đài phun nước ven vịnh',
    arcos: 'Arcos da Lapa: cầu dẫn nước thế kỷ 18, nay xe điện chạy bên trên',
    stairs: 'Bậc thang lát gạch men rực rỡ ở khu Lapa',
    samba: 'Trống và trang phục lông vũ của trường samba',
    feira: 'Chợ phiên đường phố (feira) bán xoài, đu đủ, chanh dây',
    tramstop: 'Xe điện vàng bondinho của Santa Teresa',
    favela: 'Nhà gạch và nhà sơn màu chồng trên sườn đồi (comunidade)',
    botequim: 'Quán nhậu vỉa hè botequim',
    mirante: 'Đài ngắm cảnh trên đường rừng Tijuca',
    saguis: 'Khỉ đuôi dài sagui chuyền dây điện ở rừng Tijuca',
    waterfall: 'Thác nước trong rừng quốc gia Tijuca',
    birds: 'Vẹt macaw và hải âu',
    paragliders: 'Dù lượn bay từ đỉnh Pedra Bonita xuống biển',
  },
  route: {
    length: 5600, limit: 40,
    zones: [{ from: 0, limit: 50 }, { from: 2500, limit: 35 }, { from: 3600, limit: 30 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'copacabana', name: 'Bãi biển Copacabana', terrain: sides(brBeach, brTown), ground: BR_PROM, pavement: 8, verge: 0.3, kerb: '#c8c4bc',
        plants: [{ kind: 'br_coco', every: 11, d: [13.6, 15], side: 'left', scale: [0.75, 1.05] }, { kind: 'br_coco', every: 19, d: [6.6, 6.8], side: 'right', onPavement: true, scale: [0.7, 0.85], clear: 0.3 }],
      },
      {
        at: 1500, id: 'botafogo', name: 'Vịnh Botafogo', terrain: sides(brBayShore, brTown), ground: BR_BAY, pavement: 3.5,
        plants: [
          { kind: 'br_royal', every: 12, d: [10.8, 11.2], side: 'right', scale: [0.9, 1.05] },
          { kind: 'br_coco', per100: 9, d: [11, 20], side: 'left', scale: [0.8, 1.1] },
          { kind: 'br_fig', per100: 3, d: [18, 30], side: 'right' },
          { kind: 'br_flame', per100: 3, d: [13, 24], side: 'right' },
          { kind: 'br_bouga', per100: 16, d: [11, 18], side: 'right', scale: [0.7, 1.2] },
        ],
      },
      {
        at: 2600, id: 'lapa', name: 'Lapa', terrain: sides(brTown, brHills), ground: BR_STREET, pavement: 3.2, verge: 0.3, kerb: '#b8b0a0',
        plants: [{ kind: 'br_tree', per100: 3, d: [20, 60] }, { kind: 'br_royal', per100: 1.2, d: [14, 30] }, { kind: 'br_flame', per100: 2, d: [6.8, 7.2], onPavement: true, scale: [0.6, 0.8] }],
      },
      {
        at: 3500, id: 'santa', name: 'Đồi Santa Teresa', terrain: sides(brValley, brHills), ground: { ...BR_JUNGLE, at: (s, d) => (d > 0 && d < 18 ? ['paving', [0.78, 0.74, 0.68]] : null) }, pavement: 2, verge: 0.4,
        plants: [
          { kind: 'br_tree', per100: 16, d: [10, 70], side: 'left', scale: [0.6, 1.1] },
          { kind: 'br_coco', per100: 4, d: [10, 40], side: 'left' },
          { kind: 'br_banana', per100: 5, d: [9, 24], side: 'left' },
          { kind: 'br_tree', per100: 8, d: [20, 80], side: 'right', scale: [0.5, 0.9] },
          { kind: 'br_bouga', per100: 10, d: [8, 16], side: 'left' },
          { kind: 'br_quaresma', per100: 3, d: [9, 30] },
        ],
      },
      {
        at: 4550, id: 'floresta', name: 'Rừng Tijuca dưới Corcovado', terrain: sides(brGorge, brSteep), ground: BR_JUNGLE, verge: 0.9,
        plants: [...brForest('right', 8.2), ...brForest('left', 10)],
      },
    ],
    events: [
      { at: 120, span: 12, kind: 'kiosk', name: 'Quầy nước dừa', clear: [-13, -7] },
      { at: 330, span: 45, kind: 'volley', name: 'Sân bóng chuyền bãi biển', clear: [-32, -16] },
      { at: 520, span: 90, kind: 'umbrellas', name: 'Rừng ô trên cát' },
      { at: 700, kind: 'paragliders', name: 'Dù lượn từ núi', params: { d: -90, count: 4, height: 55 } },
      { at: 880, span: 8, kind: 'surf', name: 'Giá ván lướt', clear: [-13, -8] },
      { at: 1060, span: 12, kind: 'kiosk', name: 'Quiosque chiều hè', clear: [-13, -7] },
      { at: 1260, span: 80, kind: 'umbrellas', name: 'Bãi tắm Leme' },
      { at: 1540, span: 200, kind: 'yachts', name: 'Du thuyền vịnh Botafogo' },
      { at: 1760, span: 60, kind: 'sugarloaf', name: 'Núi Đường và cáp treo', lead: 1500, trail: 420 },
      { at: 2040, span: 30, kind: 'gardens', name: 'Vườn hoa ven vịnh', clear: [6, 22] },
      { at: 2260, kind: 'birds', name: 'Hải âu trên vịnh', params: { species: 'gull', d: -30, count: 18, height: 14 } },
      { at: 2450, span: 16, kind: 'feira', name: 'Chợ phiên trái cây', clear: [5, 9] },
      { at: 2700, span: 10, kind: 'botequim', name: 'Quán botequim', clear: [3.5, 5] },
      { at: 2940, span: 6, kind: 'arcos', name: 'Vòm trắng Arcos da Lapa', clear: [-40, 40], lead: 1100, trail: 200 },
      { at: 3120, span: 8, kind: 'stairs', name: 'Bậc thang gạch men', clear: [3.5, 26] },
      { at: 3320, span: 12, kind: 'samba', name: 'Roda de samba', clear: [-12, -3] },
      { at: 3560, span: 20, kind: 'tramstop', name: 'Xe điện Santa Teresa', clear: [-10, -3] },
      { at: 3780, span: 90, kind: 'favela', name: 'Sườn đồi nhiều màu' },
      { at: 4040, span: 16, kind: 'feira', name: 'Sạp trái cây lưng đồi', clear: [3.5, 8] },
      { at: 4200, span: 40, kind: 'mirante', name: 'Đài ngắm thành phố', clear: [-12, -5] },
      { at: 4420, span: 20, kind: 'tramstop', name: 'Trạm bondinho', clear: [-10, -3] },
      { at: 4640, span: 6, kind: 'saguis', name: 'Khỉ sagui trên dây' },
      { at: 4830, kind: 'waterfall', name: 'Thác rừng Tijuca', params: { d: 34, height: 26, width: 8 }, clear: [8, 44] },
      { at: 5040, kind: 'birds', name: 'Đàn vẹt macaw', params: { species: 'macaw', d: -20, count: 12, height: 14 } },
      { at: 5240, span: 40, kind: 'mirante', name: 'Mirante Dona Marta', clear: [-14, -5] },
      { at: 5480, span: 30, kind: 'saguis', name: 'Bầy sagui' },
    ],
  },
  init: rioInit,
};
