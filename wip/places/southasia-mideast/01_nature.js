
/* ====================================================================================
   PLANTS
   ==================================================================================== */
// a leaf card: a slim diamond from p along d, width w
function leaf(b, p, d, w, mat) {
  const s = V().crossVectors(d, V(0, 1, 0));
  if (s.lengthSq() < 1e-6) s.set(1, 0, 0);
  s.setLength(w / 2);
  const m = p.clone().addScaledVector(d, 0.45);
  b.blade(p, m.clone().add(s), p.clone().add(d), mat);
  b.blade(p, p.clone().add(d), m.clone().sub(s), mat);
}
// a cloud of leaves: n cards around a centre
function tuftCloud(b, r, c, rx, ry, rz, n, size, colors, droop = 0.3) {
  for (let i = 0; i < n; i++) {
    let x, y, z;
    do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1);
    const p = V(c.x + x * rx, c.y + y * ry, c.z + z * rz);
    const d = V(x + r() - 0.5, -droop + r() * 0.6 - 0.2, z + r() - 0.5).normalize().multiplyScalar(size * (0.7 + r() * 0.6));
    leaf(b, p, d, size * 0.55, colors[(r() * colors.length) | 0]);
  }
}

// false ashoka (Monoon longifolium): the tall narrow column of North Indian avenues and gardens
function ashoka(b, r, detail = 0) {
  const h = 8.5 + r() * 1.5;
  tube(b, [V(0, -0.2, 0), V(0, h * 0.5, 0), V(0, h * 0.92, 0)], [0.17, 0.11, 0.03], 'bark#8a7a60', { seg: detail ? 4 : 6 });
  // the dense dark heart of the column, ragged all the way up
  turned(b, 0, h * 0.12, 0, [[0.14, 0], [0.62, h * 0.09], [0.6, h * 0.24], [0.52, h * 0.4], [0.46, h * 0.52], [0.34, h * 0.66], [0.2, h * 0.78], [0.04, h * 0.88]], 'leaf#294d18', { seg: detail ? 6 : 9, color: (i, j) => shade('#294d18', 0.75 + 0.55 * hash(i * 7 + j * 3)) });
  // long narrow wavy leaves hanging straight down over it
  const n = detail ? 90 : 430;
  for (let i = 0; i < n; i++) {
    const t = 0.1 + 0.9 * Math.pow(r(), 0.95), a = r() * TAU, rr = (0.82 - t * 0.66) * (0.82 + r() * 0.34);
    const out = V(Math.sin(a), 0, Math.cos(a)), side = V(out.z, 0, -out.x).multiplyScalar(detail ? 0.14 : 0.055);
    const p = out.clone().multiplyScalar(rr).setY(t * h + 0.3), tip = p.clone().addScaledVector(out, 0.08 + r() * 0.14).add(V(0, -(detail ? 0.9 : 0.42) * (0.8 + r() * 0.5), 0));
    b.blade(p.clone().add(side), p.clone().sub(side), tip, ['leaf#35611f', 'leaf#43732a', 'leaf#2e541c', 'leaf#527f32'][(r() * 4) | 0]);
  }
}

// date palm: rough trunk ringed with old leaf bases, stiff grey-green fronds, hanging clusters of dates
function datePalm(b, r, detail = 0) {
  const h = 6 + r() * 3, lx = (r() - 0.5) * 0.7, lz = (r() - 0.5) * 0.7;
  const at = (t) => V(lx * t * t, h * t, lz * t * t);
  tube(b, [at(0).add(V(0, -0.3, 0)), at(0.33), at(0.66), at(1)], [0.3, 0.22, 0.2, 0.24], 'bark#8a7358', { seg: detail ? 5 : 9 });
  if (!detail) for (let y = 0.3; y < h - 0.2; y += 0.34) {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + y * 3, c = at(y / h);
      b.tri(V(c.x + Math.sin(a - 0.45) * 0.21, y, c.z + Math.cos(a - 0.45) * 0.21), V(c.x + Math.sin(a + 0.45) * 0.21, y, c.z + Math.cos(a + 0.45) * 0.21), V(c.x + Math.sin(a) * 0.3, y + 0.24, c.z + Math.cos(a) * 0.3), 'bark#6c5740');
    }
  }
  const top = at(1), fronds = detail ? 9 : 17;
  for (let f = 0; f < fronds; f++) {
    const yaw = (f / fronds) * TAU + r() * 0.4, dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-dir.z, 0, dir.x);
    const rise = f % 3 === 0 ? 1.9 : f % 3 === 1 ? 1.1 : 0.45, len = 3.1 + r() * 0.9;
    const rib = (t) => top.clone().addScaledVector(dir, len * t * (1 - 0.12 * t)).add(V(0, Math.sin(t * 1.9) * rise - t * t * 1.55, 0));
    for (let i = 0; i < 3; i++) b.beam(rib(i / 3), rib((i + 1) / 3), 0.055 - i * 0.013, 'leaf#a8a46a');
    const n = detail ? 7 : 16, tone = ['leaf#6f8a4a', 'leaf#86a05c', 'leaf#5c7a3e'][f % 3];
    for (let i = 0; i < n; i++) {
      const t = 0.1 + 0.88 * (i / n), p = rib(t), l = 0.85 * Math.sin(Math.PI * (0.15 + t * 0.75));
      for (const s of [-1, 1]) {
        const tip = p.clone().addScaledVector(side, s * l * 0.62).addScaledVector(dir, l * 0.62).add(V(0, l * 0.28 - t * 0.18, 0));
        b.blade(p, rib(t + (detail ? 0.1 : 0.048)), tip, tone);
      }
    }
  }
  if (!detail) for (let k = 0; k < 5; k++) {
    const a = k * 1.3 + r(), p = top.clone().add(V(Math.sin(a) * 0.35, -0.2, Math.cos(a) * 0.35));
    b.beam(top, p, 0.04, 'paint#c98f2a');
    for (let i = 0; i < 6; i++) ball(b, p.x + (r() - 0.5) * 0.2, p.y - r() * 0.45, p.z + (r() - 0.5) * 0.2, 0.07, 0.11, 0.07, 'paint#b8661e', { seg: 4, rings: 2 });
  }
}

// ghaf (Prosopis cineraria / khejri): twisted trunk, fine drooping foliage. Also Rajasthan's khejri.
function ghaf(b, r, detail = 0) {
  const h = 4.6 + r() * 1.6;
  tube(b, [V(0, -0.3, 0), V(0.18, h * 0.22, 0.05), V(-0.05, h * 0.45, -0.08), V(0.15, h * 0.62, 0)], [0.26, 0.19, 0.16, 0.09], 'bark#7a6650', { seg: 7 });
  const forks = [V(-1.5, h * 0.82, 0.4), V(1.4, h * 0.9, -0.3), V(0.3, h, 1.1), V(-0.3, h * 0.95, -1.2)];
  for (const q of forks) {
    if (!detail) tube(b, [V(0.05, h * 0.45, 0), q.clone().multiplyScalar(0.55).setY(h * 0.72), q], [0.11, 0.06, 0.02], 'bark#7a6650', { seg: 5 });
    tuftCloud(b, r, q, 1.5, 0.75, 1.5, detail ? 26 : 80, detail ? 0.55 : 0.26, ['leaf#8d9a6a', 'leaf#7a8c58', 'leaf#9fae78'], 0.8);
  }
}

// umbrella thorn acacia of the Jordanian desert: a leaning, forked trunk whose boughs climb and spread
// into one wide flat crown, dense on top and open and twiggy underneath
function acacia(b, r, detail = 0) {
  const h = 3.1 + r() * 1.1, bark = 'bark#5f4a3a';
  const fork = V((r() - 0.5) * 0.5, h * 0.3, (r() - 0.5) * 0.5);
  tube(b, [V(0, -0.3, 0), V(fork.x * 0.5, h * 0.15, fork.z * 0.5), fork], [0.27, 0.21, 0.17], bark, { seg: detail ? 4 : 7 });
  const pads = [], crown = 3 + r() * 0.8, turn = r() * TAU;
  for (let i = 0; i < 4; i++) {
    const a = turn + i * 1.62 + (r() - 0.5) * 0.5, reach = crown * (0.45 + r() * 0.25);
    const knee = V(fork.x + Math.sin(a) * reach * 0.34, h * (0.62 + r() * 0.1), fork.z + Math.cos(a) * reach * 0.34);
    const end = V(fork.x + Math.sin(a) * reach, h * (0.96 + r() * 0.08), fork.z + Math.cos(a) * reach);
    tube(b, [fork, knee, end], [0.13, 0.075, 0.025], bark, { seg: detail ? 3 : 5 });
    pads.push(end);
    for (const side of [-0.8, 0.9]) {
      const c = a + side, q = V(knee.x + Math.sin(c) * reach * 0.6, h * (0.98 + r() * 0.1), knee.z + Math.cos(c) * reach * 0.6);
      if (!detail) tube(b, [knee, knee.clone().lerp(q, 0.55).add(V(0, 0.18, 0)), q], [0.055, 0.035, 0.012], bark, { seg: 4 });
      pads.push(q);
    }
  }
  pads.push(V(fork.x, h * 1.1, fork.z), V(fork.x + 0.7, h * 1.07, fork.z - 0.6));
  const tones = ['#77854a', '#8b9a58', '#65723e', '#98a262'];
  for (const c of pads) {
    const rx = 1.0 + r() * 0.45;
    // the heart of each pad, so the crown has body from below and from far off
    ball(b, c.x, c.y + 0.12, c.z, rx * 0.66, 0.14, rx * 0.66, 'leaf#5c6a38', { seg: detail ? 6 : 9, rings: 4 });
    for (let k = 0; k < (detail ? 22 : 150); k++) {
      const a = r() * TAU, rr = Math.sqrt(r()) * rx * 1.12, size = (detail ? 0.6 : 0.26) * (0.7 + r() * 0.6);
      const p = V(c.x + Math.sin(a) * rr, c.y + 0.12 + (r() - 0.45) * 0.42 * (1 - rr / (rx * 1.6)), c.z + Math.cos(a) * rr), d = a + (r() - 0.5) * 2;
      b.blade(p, p.clone().add(V(Math.sin(d) * size, (r() - 0.4) * size * 0.5, Math.cos(d) * size)), p.clone().add(V(Math.cos(d) * size * 0.6, size * 0.12, -Math.sin(d) * size * 0.6)), `leaf${tones[(r() * 4) | 0]}`);
    }
  }
}

// columnar poplar (Cappadocia, Mustang): gold in autumn
function poplar(b, r, gold, detail = 0) {
  const h = 8 + r() * 3;
  tube(b, [V(0, -0.2, 0), V(0, h * 0.55, 0), V(0, h * 0.95, 0)], [0.16, 0.1, 0.02], 'bark#c8c0ac', { seg: 6 });
  const tones = gold ? ['leaf#e0b232', 'leaf#c99a26', 'leaf#efc849', 'leaf#b8962e'] : ['leaf#6e8c3a', 'leaf#86a046', 'leaf#5a7a30'];
  const n = detail ? 60 : 300;
  for (let i = 0; i < n; i++) {
    const t = 0.1 + 0.9 * r(), a = r() * TAU, rr = 0.85 * Math.sin(Math.PI * Math.min(0.96, t * 0.82 + 0.1)) * (0.35 + r() * 0.65);
    const p = V(Math.sin(a) * rr, t * h, Math.cos(a) * rr);
    leaf(b, p, V(Math.sin(a) * 0.4, 0.6 + r() * 0.5, Math.cos(a) * 0.4).multiplyScalar(detail ? 0.85 : 0.34), detail ? 0.5 : 0.22, tones[(r() * tones.length) | 0]);
  }
}

function shrub(b, r, colors, size = 0.7, n = 90) {
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, rr = Math.sqrt(r()) * size, y = (1 - rr / size) * size * 0.7 * (0.4 + r() * 0.6);
    const p = V(Math.sin(a) * rr, y * 0.6, Math.cos(a) * rr);
    leaf(b, p, V(Math.sin(a) * 0.5, 0.5 + r(), Math.cos(a) * 0.5).normalize().multiplyScalar(size * 0.34), size * 0.12, colors[(r() * colors.length) | 0]);
  }
}
// dry desert bush: bare grey twigs
function drybush(b, r, size = 0.6, tone = '#8a7a58') {
  for (let i = 0; i < 34; i++) {
    const a = r() * TAU, e = 0.3 + r() * 1.1, l = size * (0.6 + r() * 0.6);
    const d = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(l);
    b.blade(V(-0.012, 0, 0), V(0.012, 0, 0), d, `bark${tone}`);
    if (i % 3 === 0) leaf(b, d.clone().multiplyScalar(0.8), d.clone().multiplyScalar(0.3), 0.06, `leaf${tone}`);
  }
}
function banana(b, r, detail = 0) {
  turned(b, 0, -0.2, 0, [[0.15, 0], [0.11, 1.2], [0.08, 2.1]], 'leaf#7d8a45', { seg: detail ? 4 : 7 });
  for (let f = 0; f < (detail ? 6 : 9); f++) {
    const yaw = f * (detail ? 1.1 : 2.4) + r(), dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-dir.z, 0, dir.x);
    const rise = 0.4 + r() * 1.3, len = 1.7 + r() * 0.7;
    const rib = (t) => dir.clone().multiplyScalar(len * t).setY(1.9 + rise * Math.sin(t * 2.1) - t * t * 0.4);
    const half = (t) => 0.36 * Math.sin(Math.PI * clamp01(0.08 + t * 0.9));
    // the blade is torn into ribbons by the wind, on a pale midrib
    const n = detail ? 2 : 7;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + (detail ? 1 : 0.9)) / n, m = r() < 0.75 ? 'leaf#4f7a26' : 'leaf#6c8c2e';
      if (!detail) b.quad(rib(t0).addScaledVector(side, -0.018), rib(t0).addScaledVector(side, 0.018), rib((i + 1) / n).addScaledVector(side, 0.01), rib((i + 1) / n).addScaledVector(side, -0.01), 'leaf#9aaa50', { double: true });
      for (const s of [-1, 1]) {
        const droop = -0.08 - r() * 0.22, out = (t) => rib(t).addScaledVector(side, s * half(t) * (0.9 + r() * 0.15)).addScaledVector(dir, 0.14).add(V(0, droop, 0));
        b.quad(rib(t0), rib(t1), out(t1), out(t0), m, { double: true });
      }
    }
  }
}
function bamboo(b, r, detail = 0) {
  for (let c = 0; c < (detail ? 6 : 10); c++) {
    const base = V(r() * 1.6 - 0.8, 0, r() * 1.6 - 0.8), h = 5.5 + r() * 3.5;
    const top = V(base.x * 2.8 + r() - 0.5, h, base.z * 2.8 + r() - 0.5);
    const at = (t) => base.clone().lerp(top, t * t).setY(h * t);
    for (let i = 0; i < 3; i++) b.beam(at(i / 3), at((i + 1) / 3), 0.08 - i * 0.015, 'leaf#8f9440');
    for (let i = 0; i < (detail ? 16 : 55); i++) {
      const p = at(0.45 + r() * 0.57).add(V(r() * 1.4 - 0.7, r() * 0.5, r() * 1.4 - 0.7));
      leaf(b, p, V(r() - 0.5, -0.3 - r() * 0.3, r() - 0.5).normalize().multiplyScalar(detail ? 0.8 : 0.45), detail ? 0.22 : 0.1, r() < 0.5 ? 'leaf#6d8a2b' : 'leaf#94ac42');
    }
  }
}
function flowerTuft(b, r, { stem = 'leaf#6e8c2a', heads = ['leaf#f2d21a', 'leaf#ffe23a'], h = 0.8, n = 10, size = 0.09 } = {}) {
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9, hh = h * (0.7 + r() * 0.45);
    b.blade(V(x - 0.012, 0, z), V(x + 0.012, 0, z), V(x + (r() - 0.5) * 0.1, hh, z + (r() - 0.5) * 0.1), stem);
    const m = heads[(r() * heads.length) | 0];
    for (let k = 0; k < 2; k++) {
      const p = V(x + (r() - 0.5) * 0.12, hh - r() * 0.14, z + (r() - 0.5) * 0.12);
      b.blade(p, p.clone().add(V(size, size * 0.2, 0)), p.clone().add(V(size * 0.5, size * 0.5, size * 0.7)), m);
    }
    b.blade(V(x, hh * 0.3, z), V(x + 0.14, hh * 0.52, z + 0.03), V(x + 0.02, hh * 0.46, z), stem);
  }
}

// a clump of rice: blades fanning out of one foot, each head bowing under its grain
function riceTuft(b, r, { stem, heads, h = 0.55, n = 14 }) {
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, x = (r() - 0.5) * 0.8, z = (r() - 0.5) * 0.8, hh = h * (0.75 + r() * 0.4), lean = 0.08 + r() * 0.16;
    const top = V(x + Math.sin(a) * lean, hh, z + Math.cos(a) * lean), tip = top.clone().add(V(Math.sin(a) * 0.14, -0.1 - r() * 0.08, Math.cos(a) * 0.14));
    b.blade(V(x - 0.022, 0, z), V(x + 0.022, 0, z), top, stem);
    b.blade(top.clone().add(V(-0.02, 0.012, 0)), top.clone().add(V(0.02, -0.02, 0)), tip, heads[(r() * heads.length) | 0]);
  }
}

/* ====================================================================================
   STREET AND FARM THINGS
   ==================================================================================== */
// a spoked wheel standing in the y-z plane (axle along x)
function wheel(b, x, y, z, r, { tyre = 'paint#1b1b1e', rim = 'metal#b9bcc2', spokes = 12, w = 0.06 } = {}) {
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c = ((i + 1) / n) * TAU;
    b.beam(V(x, y + Math.sin(a) * r, z + Math.cos(a) * r), V(x, y + Math.sin(c) * r, z + Math.cos(c) * r), w, tyre);
  }
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU; b.beam(V(x, y, z), V(x, y + Math.sin(a) * r * 0.94, z + Math.cos(a) * r * 0.94), 0.018, rim); }
  b.beam(V(x - 0.06, y, z), V(x + 0.06, y, z), 0.09, rim);
}
// cloth awning on two poles, sagging a little
function awning(b, x0, x1, y, z0, out, mat, { poles = true, drop = 0.45, valance = 0.2 } = {}) {
  grid(b, 6, 3, (i, j) => {
    const u = i / 6, v = j / 3;
    return V(lerp(x0, x1, u), y - drop * (1 - v) - 0.08 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), lerp(z0 + out, z0, v));
  }, mat);
  for (let i = 0; i < 6; i++) {
    const a = lerp(x0, x1, i / 6), c = lerp(x0, x1, (i + 1) / 6);
    b.quad(V(a, y - drop - valance * (i % 2 ? 1 : 0.7), z0 + out), V(c, y - drop - valance * (i % 2 ? 0.7 : 1), z0 + out), V(c, y - drop, z0 + out), V(a, y - drop, z0 + out), mat, { double: true });
  }
  if (poles) for (const x of [x0 + 0.05, x1 - 0.05]) b.beam(V(x, 0, z0 + out - 0.04), V(x, y - drop, z0 + out - 0.04), 0.06, 'wood#6a4a2c');
}
// open sacks of spice or grain, heaped
function sack(b, r, x, y, z, color, rad = 0.26) {
  turned(b, x, y, z, [[rad * 0.82, 0], [rad * 1.04, rad * 0.6], [rad * 0.96, rad * 1.3], [rad * 1.08, rad * 1.45]], 'fabric#b79c6c', { seg: 10 });
  turned(b, x, y + rad * 1.38, z, [[rad * 0.98, 0], [rad * 0.6, rad * 0.42], [0.01, rad * 0.62]], `fabric${color}`, { seg: 10, color: (i, j) => shade(color, 0.85 + r() * 0.3) });
}
function heap(b, r, x, y, z, color, rad = 0.2, n = 22, size = 0.055) {
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, rr = Math.sqrt(r()) * rad, h = (1 - rr / rad) * rad * 0.7;
    ball(b, x + Math.sin(a) * rr, y + h + size * 0.6, z + Math.cos(a) * rr, size, size * 0.92, size, `paint${hex(shade(color, 0.86 + r() * 0.3))}`, { seg: 5, rings: 3 });
  }
}
function pot(b, x, y, z, s = 1, color = '#a5532e') {
  turned(b, x, y, z, [[0.09 * s, 0], [0.22 * s, 0.1 * s], [0.25 * s, 0.22 * s], [0.19 * s, 0.34 * s], [0.09 * s, 0.4 * s], [0.12 * s, 0.45 * s], [0.1 * s, 0.45 * s]], `paint${color}`, { seg: 10 });
}
// trader's table: goods of one kind, an awning and the trader behind
function stall(b, r, { w = 2.2, goods = 'fruit', colors = ['#e8a020', '#d9481c', '#7a9a28'], cloth = '#b83a2a', vendor, cover = true } = {}) {
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-0.35, 0.35]) b.beam(V(x, 0, z), V(x, 0.8, z), 0.07, 'wood#7a5636');
  b.box(-w / 2, 0.8, -0.48, w / 2, 0.88, 0.48, 'wood#9a7650', { bottom: true });
  b.quad(V(-w / 2, 0.4, 0.49), V(w / 2, 0.4, 0.49), V(w / 2, 0.88, 0.49), V(-w / 2, 0.88, 0.49), `fabric${cloth}`, { double: true });
  const n = Math.round(w / 0.42);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.22 + (i * (w - 0.44)) / Math.max(1, n - 1), c = colors[i % colors.length];
    if (goods === 'spice') sack(b, r, x, 0.88, 0.02, c, 0.17);
    else if (goods === 'pots') { pot(b, x, 0.88, 0.05, 0.7 + r() * 0.3, c); if (i % 2) pot(b, x, 0.88, -0.28, 0.55, c); }
    else if (goods === 'sweets') {
      turned(b, x, 0.88, 0.05, [[0.13, 0], [0.19, 0.04], [0.19, 0.06]], 'metal#c9c4b4', { seg: 10 });
      for (let k = 0; k < 14; k++) b.box(x - 0.14 + (k % 4) * 0.075, 0.94 + Math.floor(k / 8) * 0.05, -0.05 + Math.floor((k % 8) / 4) * 0.08, x - 0.085 + (k % 4) * 0.075, 0.99 + Math.floor(k / 8) * 0.05, 0.015 + Math.floor((k % 8) / 4) * 0.08, `paint${c}`);
    } else if (goods === 'bangles') {
      for (let k = 0; k < 16; k++) b.cyl(x - 0.09 + (k % 2) * 0.18, 0.88 + Math.floor(k / 2) * 0.028, 0.05, 0.075, 0.075, 0.02, `metal${colors[(k + i) % colors.length]}`, { seg: 10, cap: false });
    } else if (goods === 'cloth') {
      for (let k = 0; k < 4; k++) b.box(x - 0.17, 0.88 + k * 0.07, -0.3, x + 0.17, 0.945 + k * 0.07, 0.3, `fabric${colors[(k + i) % colors.length]}`);
    } else if (goods === 'flowers') heap(b, r, x, 0.88, 0.02, c, 0.2, 30, 0.042);
    else heap(b, r, x, 0.88, 0.02, c, 0.19, 18, 0.062);
  }
  if (cover) {
    for (const x of [-w / 2 - 0.15, w / 2 + 0.15]) b.beam(V(x, 0, -0.75), V(x, 2.5, -0.75), 0.06, 'wood#6a4a2c');
    awning(b, -w / 2 - 0.25, w / 2 + 0.25, 2.55, -0.75, 1.55, `fabric${cloth}`, { drop: 0.38 });
  }
}
// a street lamp: 'old' cast-iron lantern, 'modern' highway arm
function lamp(b, style = 'old', h = 4.2, glow = '#ffd9a0') {
  if (style === 'modern') {
    b.cyl(0, -0.2, 0, 0.13, 0.08, h + 0.2, 'metal#9aa0a6', { seg: 8 });
    b.beam(V(0, h, 0), V(0, h + 0.35, 1.7), 0.09, 'metal#9aa0a6');
    b.box(-0.18, h + 0.24, 1.55, 0.18, h + 0.36, 2.15, 'metal#d0d4d8', { bottom: true });
    b.quad(V(-0.14, h + 0.235, 1.6), V(0.14, h + 0.235, 1.6), V(0.14, h + 0.235, 2.1), V(-0.14, h + 0.235, 2.1), { l: 'paint', c: glow, glow: 2 });
    return;
  }
  turned(b, 0, -0.1, 0, [[0.16, 0], [0.09, 0.45], [0.055, 0.7], [0.045, h - 0.5], [0.07, h - 0.35]], 'metal#2c3230', { seg: 8 });
  turned(b, 0, h - 0.35, 0, [[0.07, 0], [0.19, 0.28], [0.17, 0.3]], { l: 'paint', c: glow, glow: 2.6 }, { seg: 6 });
  turned(b, 0, h - 0.06, 0, [[0.24, 0], [0.04, 0.2], [0.03, 0.32]], 'metal#2c3230', { seg: 6 });
}
// triangular or square flags on a sagging line between two points
function flagLine(b, a, c, { n = 30, sag = 0.6, colors = ['#1f5fb0', '#f2f0e8', '#c2302a', '#2f8a4a', '#e8c030'], size = 0.3, square = true } = {}) {
  const at = (t) => a.clone().lerp(c, t).add(V(0, -sag * 4 * t * (1 - t), 0));
  for (let i = 0; i < 12; i++) b.beam(at(i / 12), at((i + 1) / 12), 0.012, 'fabric#d8d0c0');
  const step = 1 / n;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.15) * step, p = at(t), q = at(t + step * 0.7), m = colors[i % colors.length];
    const down = V(0.03 * Math.sin(i * 7), -size, 0.04 * Math.cos(i * 5));
    if (square) b.quad(p.clone().add(down), q.clone().add(down), q, p, `fabric${m}`, { double: true });
    else b.blade(p, q, p.clone().lerp(q, 0.5).add(down), `fabric${m}`);
  }
}
