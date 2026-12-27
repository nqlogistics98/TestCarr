// REFERENCE PACK: Hội An, Việt Nam. Coconut-palm creeks of Cẩm Thanh, flooded spring paddies, the
// yellow streets at the edge of the old town, the Hoài riverfront and the bridge to Cẩm Nam.
import * as THREE from 'three';
import * as terrain from './terrain.js';

const { sides, flat, river, clamp01, smooth, lerp, fbm } = terrain;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const LANTERN = ['#e4251b', '#ff7a12', '#f6c21c', '#d6246e', '#7a3fc0', '#0f9a8c', '#f4ead2'];
const YELLOW = ['#fbbd45', '#ffcb5c', '#f3ad36', '#ffd36e'];

/* ================================ plants ================================ */
// water coconut (Nypa fruticans): long arching fronds with narrow upswept leaflets, no trunk.
// detail 0 = beside the road, 1 = middle distance, 2 = far
function nypa(b, rnd, detail = 0) {
  const fronds = detail === 2 ? 8 : 13, pairs = detail === 0 ? 16 : 8;
  for (let f = 0; f < fronds; f++) {
    const yaw = (f / fronds) * TAU + rnd() * 0.9, len = 3 + rnd() * 4, out = f % 3 === 0 ? 0.62 + rnd() * 0.3 : 0.14 + rnd() * 0.34;
    const dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-dir.z, 0, dir.x);
    const from = dir.clone().multiplyScalar(0.2 + rnd() * 0.8).addScaledVector(side, rnd() - 0.5);
    const rib = (t) => dir.clone().multiplyScalar(len * out * (0.25 * t + t * t)).add(from).setY(len * (t - out * t * t * t * 0.55) - 0.3);
    const tone = f % 4 === 0 ? 'leaf#aac24a' : f % 2 ? 'leaf#739a2e' : 'leaf#8db03a';
    if (detail === 2) {
      for (const s of [-1, 1]) b.blade(rib(0.06), rib(0.55).addScaledVector(side, s * 0.6), rib(1), tone);
      continue;
    }
    for (let i = 0; i < 3; i++) b.blade(rib(i / 3).addScaledVector(side, 0.035), rib(i / 3).addScaledVector(side, -0.035), rib((i + 1) / 3), 'leaf#8f8c3c');
    for (let i = 0; i < pairs; i++) {
      const t = 0.1 + (0.86 * i) / pairs, at = rib(t), next = rib(t + (detail ? 0.085 : 0.042)), l = 1.55 * Math.sin(Math.PI * (0.2 + t * 0.68));
      for (const s of [-1, 1]) {
        const tip = at.clone().addScaledVector(side, s * l * 0.42).addScaledVector(dir, l * 0.3).add(V(0, l * (0.78 - t * 0.55), 0));
        b.blade(at, next, tip, tone);
      }
    }
  }
}
function bamboo(b, rnd) {
  for (let c = 0; c < 11; c++) {
    const base = V(rnd() * 1.6 - 0.8, 0, rnd() * 1.6 - 0.8), h = 5.5 + rnd() * 3.5;
    const top = V(base.x * 2.8 + rnd() - 0.5, h, base.z * 2.8 + rnd() - 0.5);
    const at = (t) => base.clone().lerp(top, t * t).setY(h * t);
    for (let i = 0; i < 4; i++) b.beam(at(i / 4), at((i + 1) / 4), 0.085 - i * 0.012, 'leaf#8f9440');
    for (let i = 0; i < 70; i++) {
      const p = at(0.45 + rnd() * 0.57).add(V(rnd() * 1.4 - 0.7, rnd() * 0.5, rnd() * 1.4 - 0.7));
      const d = V(rnd() - 0.5, -0.25 - rnd() * 0.3, rnd() - 0.5).normalize().multiplyScalar(0.42);
      b.blade(p, p.clone().add(d), p.clone().add(V(d.z * 0.16, 0.03, -d.x * 0.16)).addScaledVector(d, 0.4), rnd() < 0.5 ? 'leaf#6d8a2b' : 'leaf#8aa33a');
    }
  }
}
function banana(b, rnd) {
  b.cyl(0, 0, 0, 0.14, 0.09, 1.9, 'leaf#7d8a45', { seg: 7 });
  for (let f = 0; f < 9; f++) {
    const yaw = f * 2.4 + rnd(), dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-dir.z, 0, dir.x);
    const rise = 0.4 + rnd() * 1.3, len = 1.7 + rnd() * 0.7;
    const rib = (t) => dir.clone().multiplyScalar(len * t).setY(1.8 + rise * Math.sin(t * 2.1) - t * t * 0.4);
    const half = (t) => 0.34 * Math.sin(Math.PI * clamp01(0.08 + t * 0.9));
    for (let i = 0; i < 6; i++) {
      const t0 = i / 6, t1 = (i + 1) / 6, m = rnd() < 0.75 ? 'leaf#5f8a2c' : 'leaf#87a53a';
      for (const s of [-1, 1]) {
        b.quad(rib(t0), rib(t1), rib(t1).addScaledVector(side, s * half(t1)).add(V(0, -0.1, 0)), rib(t0).addScaledVector(side, s * half(t0)).add(V(0, -0.1, 0)), m, { double: true });
      }
    }
  }
}
// a frond: a rib that arches out and down, and a leaflet of two facets on each side of it at every step
function frond(b, dir, y0, len, lift, droop, pairs, leaf, tones, rib = 'leaf#8a9a3c') {
  const side = V(-dir.z, 0, dir.x);
  const at = (t) => dir.clone().multiplyScalar(len * t).setY(y0 + lift * Math.sin(t * 2.1) - droop * t * t);
  for (let i = 0; i < 4; i++) b.beam(at(i / 4), at((i + 1) / 4), 0.055 - i * 0.01, rib);
  for (let i = 0; i < pairs; i++) {
    const t = 0.08 + (0.9 * i) / pairs, p = at(t), q = at(Math.min(1, t + (pairs > 12 ? 0.055 : 0.11)));
    const l = leaf * (0.45 + 0.55 * Math.sin(Math.PI * (0.1 + t * 0.8)));
    for (const s of [-1, 1]) {
      const mid = p.clone().addScaledVector(side, s * l * 0.55).addScaledVector(dir, l * 0.3).add(V(0, -l * 0.12, 0));
      const tip = p.clone().addScaledVector(side, s * l * 0.88).addScaledVector(dir, l * 0.62).add(V(0, -l * 0.52, 0));
      b.blade(p, q, mid, tones[i % tones.length]);
      b.blade(mid, q, tip, tones[i % tones.length]);
    }
  }
}
// areca palm: the slim "cau" that stands beside Vietnamese houses
function areca(b, rnd, far = false) {
  const seg = far ? 5 : 9;
  b.cyl(0, 0, 0, 0.17, 0.13, 0.5, 'bark#b9b49c', { seg, cap: false });
  b.cyl(0, 0.5, 0, 0.13, 0.095, 6.9, 'bark#c4bfa8', { seg, cap: false });
  if (!far) for (let y = 0.6; y < 7.3; y += 0.42) b.cyl(0, y, 0, 0.142 - y * 0.0062, 0.138 - y * 0.0062, 0.045, 'paint#8f8a72', { seg, cap: false });
  b.cyl(0, 7.4, 0, 0.125, 0.085, 1.25, 'leaf#93ad44', { seg }); // the green crownshaft
  if (!far) for (let k = 0; k < 30; k++) b.dome((rnd() - 0.5) * 0.46, 6.95 + rnd() * 0.45, (rnd() - 0.5) * 0.46, 0.065, rnd() < 0.6 ? 'paint#d29a2c' : 'paint#8a9a34', { seg: 6, steps: 2 });
  const n = far ? 9 : 14;
  for (let f = 0; f < n; f++) {
    const yaw = f * 2.4 + rnd() * 0.5, dir = V(Math.cos(yaw), 0, Math.sin(yaw)), age = f / n;
    const tones = f % 3 ? ['leaf#55822a', 'leaf#6f9a30'] : ['leaf#7fa634', 'leaf#94b53c'];
    frond(b, dir, 8.6, 2.5 + rnd() * 0.6, 1.5 - age * 1.0 + rnd() * 0.3, 1.2 + age * 1.0, far ? 6 : 14, far ? 1.25 : 0.95, f === n - 1 && !far ? ['leaf#b49a4a'] : tones);
  }
  // the young spear in the middle
  b.blade(V(-0.07, 8.6, 0), V(0.07, 8.6, 0), V(rnd() * 0.3 - 0.15, 10.4, rnd() * 0.3 - 0.15), 'leaf#9cbc44');
}
// coconut palm ("dừa"): a leaning grey trunk with a swollen foot, long drooping fronds, a cluster of nuts
function coconut(b, rnd, far = false) {
  const H = 6.2, lean = 1.1, n = far ? 4 : 9, seg = far ? 6 : 9;
  const at = (t) => V(lean * t * t, H * t, 0);
  b.cyl(0, -0.3, 0, 0.3, 0.19, 0.8, 'bark#8d8472', { seg, cap: false });
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 1) / n);
    b.beam(p.setY(Math.max(0.3, p.y)), q, 0.27 - (i / n) * 0.09, 'bark#9a917c');
  }
  const top = at(1);
  if (!far) for (let k = 0; k < 11; k++) b.dome(top.x + (rnd() - 0.5) * 0.55, top.y - 0.38 + rnd() * 0.2, (rnd() - 0.5) * 0.55, 0.14, rnd() < 0.5 ? 'paint#7a8c2a' : 'paint#b59a34', { seg: 7, steps: 3, h: 0.19 });
  const fronds = far ? 9 : 16;
  b.at(top.x, 0, 0, 0, () => {
    for (let f = 0; f < fronds; f++) {
      const yaw = f * 2.4 + rnd() * 0.4, dir = V(Math.cos(yaw), 0, Math.sin(yaw)), age = f / fronds;
      const tones = age > 0.85 ? ['leaf#a88a3c', 'leaf#8f8c36'] : f % 2 ? ['leaf#47702a', 'leaf#5d8a2c'] : ['leaf#6c9430', 'leaf#82a636'];
      frond(b, dir, top.y + 0.1, 3.4 + rnd() * 0.9, 2.2 - age * 2.0, 1.7 + age * 1.1, far ? 7 : 17, far ? 1.5 : 1.15, tones);
    }
  });
}
function riceTuft(b, rnd) {
  for (let i = 0; i < 16; i++) {
    const x = rnd() * 0.9 - 0.45, z = rnd() * 0.9 - 0.45, h = 0.28 + rnd() * 0.2;
    b.blade(V(x - 0.035, 0, z), V(x + 0.035, 0, z), V(x + rnd() * 0.16 - 0.08, h, z + rnd() * 0.16 - 0.08), rnd() < 0.5 ? 'leaf#8fbf2f' : 'leaf#a9cf3d');
  }
}
function corn(b, rnd) {
  for (let k = 0; k < 4; k++) {
    const x = (rnd() - 0.5) * 0.9, z = (rnd() - 0.5) * 0.9, h = 1.5 + rnd() * 0.5;
    b.beam(V(x, 0, z), V(x, h, z), 0.035, 'leaf#8a9a42');
    for (let i = 0; i < 7; i++) {
      const y = 0.25 + (i / 7) * (h - 0.3), a = i * 2.3 + rnd(), d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x);
      const mid = V(x, y + 0.3, z).addScaledVector(d, 0.3);
      b.blade(V(x, y, z), mid.clone().addScaledVector(s, 0.06), mid.clone().addScaledVector(s, -0.06), 'leaf#64902c');
      b.blade(mid.clone().addScaledVector(s, 0.06), V(x, y + 0.05, z).addScaledVector(d, 0.65), mid.clone().addScaledVector(s, -0.06), 'leaf#64902c');
    }
    b.blade(V(x - 0.05, h, z), V(x + 0.05, h, z), V(x, h + 0.35, z), 'leaf#d8c479');
  }
}
function bougainvillea(b, rnd) {
  for (let i = 0; i < 330; i++) {
    const u = rnd(), x = (u - 0.5) * 3.4 + (rnd() - 0.5) * 0.4, y = -rnd() * rnd() * 1.9 * (1 - Math.abs(u - 0.5)) + rnd() * 0.45, z = rnd() * 0.45;
    const p = V(x, y, z), m = i % 4 === 0 ? 'leaf#4d7a2a' : i % 2 ? 'fabric#d8247c' : 'fabric#ee4a93';
    b.blade(p, p.clone().add(V(0.13, 0.03, rnd() * 0.08 - 0.04)), p.clone().add(V(0.05, 0.12, rnd() * 0.08 - 0.04)), m);
  }
}

/* ================================ things ================================ */
// Hội An silk lanterns: the round "quả bí" and the long "quả trám" shapes over bamboo ribs
const SHAPES = {
  round: [[0.07, 0], [0.2, 0.06], [0.3, 0.2], [0.29, 0.34], [0.19, 0.46], [0.08, 0.52]],
  long: [[0.05, 0], [0.13, 0.12], [0.2, 0.34], [0.14, 0.58], [0.05, 0.7]],
};
function silkLantern(b, x, y, z, shape, colour, tint) {
  const profile = SHAPES[shape], n = 10, top = profile[profile.length - 1][1];
  const silk = [{ l: 'fabric', c: tint ? '#ffffff' : colour, tint, glow: 1.3 }, { l: 'fabric', c: tint ? '#c4c4c4' : colour, tint, glow: 0.8 }];
  for (let i = 0; i < n; i++) {
    const u = (i / n) * TAU, v = ((i + 1) / n) * TAU;
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, h0] = profile[k], [r1, h1] = profile[k + 1];
      b.quad(V(x + Math.sin(u) * r0, y - top + h0, z + Math.cos(u) * r0), V(x + Math.sin(v) * r0, y - top + h0, z + Math.cos(v) * r0),
        V(x + Math.sin(v) * r1, y - top + h1, z + Math.cos(v) * r1), V(x + Math.sin(u) * r1, y - top + h1, z + Math.cos(u) * r1), silk[i % 2]);
    }
  }
  for (const [h, r] of [[y - top - 0.035, profile[0][0] + 0.02], [y - 0.005, profile[profile.length - 1][0] + 0.02]]) b.cyl(x, h, z, r, r, 0.045, 'wood#4a2c18', { seg: 8 });
  b.beam(V(x, y, z), V(x, y + 0.12, z), 0.012, 'paint#222222');
  for (let i = 0; i < 5; i++) {
    const c = Math.cos(i * 1.26), s = Math.sin(i * 1.26);
    b.blade(V(x + c * 0.025, y - top - 0.04, z + s * 0.025), V(x - c * 0.025, y - top - 0.04, z - s * 0.025), V(x + s * 0.05, y - top - 0.32, z - c * 0.05), { l: 'fabric', c: tint ? '#ffffff' : colour, tint, glow: 0.45 });
  }
}

// Six Trần Phú house types, so no two neighbours read as one design: yellow lime-wash with a
// balcony, an all-timber merchant's house, a French-era front with arches and a parapet, a low house
// under a deep roof, an open timber shopfront and an ochre house between stepped fire walls.
const OLD_W = [7.2, 5.6, 8.4, 6.4, 5.8, 6.6];
function oldHouse(b, kit, v, sign, rnd, flag) {
  const w = OLD_W[v], d = 8, x0 = -w / 2, x1 = w / 2, zf = d / 2;
  const gf = [3.2, 3.0, 3.5, 3.1, 2.95, 3.25][v], uf = [2.7, 2.45, 3.0, 0, 0, 2.5][v], H = gf + uf;
  const wall = ['plaster#fbbd45', 'wood#8a5a36', 'plaster#f6e0a2', 'plaster#f0a834', 'wood#74492a', 'plaster#d8912e'][v];
  // timber fronts keep masonry party walls
  const side = v === 1 ? 'plaster#e2a846' : v === 4 ? 'plaster#f3c46a' : wall;
  const roof = ['darktile#8d877c', 'darktile#6e6a63', 'darktile#8d877c', 'darktile#b08a70', 'darktile#a07c66', 'darktile#83876c'][v];
  const dark = 'wood#4a2e1c', porch = v === 0 || v === 3 || v === 4;
  b.box(x0, -1.5, -d / 2, x1, 0.12, zf + 0.05, 'stone#9a9082');
  // the ground floor is washed warm by the lanterns after dark
  const lit = { l: wall.split('#')[0], c: `#${wall.split('#')[1]}`, glow: 0.2 };
  const front = { x0, x1, y0: 0.12, z: zf, floors: 1, fh: gf, wall: lit, frame: dark, cornice: false };
  b.facade([
    { ...front, bays: 3, win: 'lattice#a5754c', ww: 0.86, wh: 0.74, door: 1, doorFill: 'door#a2623a' },
    { ...front, bays: 3, win: 'door#7a4824', ww: 0.92, wh: 0.82, door: 1, doorFill: 'door#8a542a' },
    { ...front, bays: 4, win: 'door#3f6b5c', ww: 0.66, wh: 0.8, door: [1, 2], doorFill: 'door#4a7a66', frame: 'plaster#fff1cf' },
    { ...front, bays: 3, win: 'door#4f7a62', ww: 0.84, wh: 0.74, door: 1, doorFill: 'door#4f7a62' },
    { ...front, bays: 2, shop: true },
    { ...front, bays: 3, win: 'shutters#4f7a62', ww: 0.7, wh: 0.66, door: 1, doorFill: 'door#7a4a2c' },
  ][v]);
  // the two carved "door eyes" above the doorway
  if (v !== 2 && v !== 4) for (const s of [-1, 1]) b.lathe(s * 0.2, gf * 0.88, zf + 0.04, [[0.001, -0.11], [0.11, 0], [0.001, 0.11]], 'wood#b07a34', { seg: 8 });
  const up = { x0, x1, y0: gf + 0.12, z: zf, floors: 1, fh: uf, wall, frame: dark, cornice: false };
  if (v === 0) b.facade({ ...up, bays: 3, win: 'shutters#8a5a38', ww: 0.66, wh: 0.66 });
  if (v === 1) b.facade({ ...up, bays: 3, win: 'lattice#a06c3e', ww: 0.8, wh: 0.72 });
  if (v === 2) b.facade({ ...up, bays: 4, win: 'archwindow#4f7a62', ww: 0.56, wh: 0.74, frame: 'plaster#fff1cf' });
  if (v === 5) b.facade({ ...up, bays: 2, win: 'shutters#3f6e60', ww: 0.58, wh: 0.7 });
  // side and back walls with weathered base
  b.quad(V(x1, 0.12, zf), V(x1, 0.12, -d / 2), V(x1, H + 0.12, -d / 2), V(x1, H + 0.12, zf), side);
  b.quad(V(x0, 0.12, -d / 2), V(x0, 0.12, zf), V(x0, H + 0.12, zf), V(x0, H + 0.12, -d / 2), side);
  b.quad(V(x1, 0.12, -d / 2), V(x0, 0.12, -d / 2), V(x0, H + 0.12, -d / 2), V(x1, H + 0.12, -d / 2), side);
  for (const s of [-1, 1]) b.box(s * (w / 2) - 0.16, 0.12, zf - 0.1, s * (w / 2) + 0.16, 0.95, zf + 0.1, v === 1 || v === 4 ? 'stone#8d8272' : 'plaster#a8813c');
  // small shuttered windows in the end walls, seen wherever the neighbour is lower or missing
  for (const s of [-1, 1]) b.at(0, 0, 0, s * Math.PI / 2, () => {
    for (const x of [-1.6, 1.6]) {
      const y = uf ? gf + 0.8 : 1.4;
      b.quad(V(x - 0.45, y, w / 2 + 0.02), V(x + 0.45, y, w / 2 + 0.02), V(x + 0.45, y + 1.15, w / 2 + 0.02), V(x - 0.45, y + 1.15, w / 2 + 0.02), 'shutters#6a7a62');
      b.box(x - 0.56, y + 1.15, w / 2, x + 0.56, y + 1.25, w / 2 + 0.14, dark, { bottom: true });
    }
  });
  if (v === 2) {
    // moulded cornice, balustraded parapet and a small pediment hide a low roof
    b.gable(0, H + 0.12, -0.7, w - 0.3, d - 1.6, 1.1, roof, { over: 0.25, wall: side });
    b.box(x0 - 0.1, H + 0.05, zf - 0.2, x1 + 0.1, H + 0.28, zf + 0.22, 'plaster#fff1cf', { bottom: true });
    for (let x = x0 + 0.25; x < x1 - 0.1; x += 0.32) if (Math.abs(x) > 1.35) b.lathe(x, H + 0.28, zf, [[0.05, 0], [0.09, 0.16], [0.04, 0.34], [0.07, 0.46]], 'plaster#f3e4ba', { seg: 6 });
    for (const [a, c] of [[x0, -1.35], [1.35, x1]]) b.box(a, H + 0.74, zf - 0.13, c, H + 0.86, zf + 0.13, 'plaster#fff1cf', { bottom: true });
    for (const x of [x0 + 0.1, -1.35, 1.35, x1 - 0.1]) b.box(x - 0.13, H + 0.28, zf - 0.15, x + 0.13, H + 1.0, zf + 0.15, 'plaster#f6e0a2');
    b.box(-1.22, H + 0.28, zf - 0.1, 1.22, H + 0.95, zf + 0.08, 'plaster#f6e0a2');
    b.tri(V(-1.45, H + 0.95, zf + 0.08), V(1.45, H + 0.95, zf + 0.08), V(0, H + 1.55, zf + 0.08), 'plaster#f6e0a2');
    b.tri(V(1.45, H + 0.95, zf - 0.1), V(-1.45, H + 0.95, zf - 0.1), V(0, H + 1.55, zf - 0.1), 'plaster#f6e0a2');
    b.beam(V(-1.5, H + 0.97, zf), V(0, H + 1.6, zf), 0.14, 'plaster#fff1cf').beam(V(0, H + 1.6, zf), V(1.5, H + 0.97, zf), 0.14, 'plaster#fff1cf');
    // pilasters and iron window balconies
    for (let i = 0; i <= 4; i++) { const x = x0 + (i * w) / 4; b.box(x - 0.11, 0.12, zf - 0.02, x + 0.11, H + 0.05, zf + 0.09, 'plaster#fff1cf'); }
    for (const i of [1, 2]) {
      const a = x0 + (i * w) / 4 + 0.22, c = x0 + ((i + 1) * w) / 4 - 0.22;
      b.box(a, gf + 0.34, zf, c, gf + 0.44, zf + 0.5, 'plaster#e9d6a6', { bottom: true });
      b.railing(V(a, gf + 0.44, zf + 0.46), V(c, gf + 0.44, zf + 0.46), 0.6, 'metal#2c3a34', { gap: 0.13, post: 0.022 });
    }
  } else {
    const rise = [2.1, 1.9, 0, 2.6, 2.8, 2.0][v];
    b.gable(0, H + 0.12, 0, w, d, rise, roof, { over: v === 1 ? 0.8 : 0.55, wall: side });
    for (const s of [-1, 1]) b.beam(V(s * (w / 2 + 0.25), H + rise + 0.18, 0), V(s * (w / 2 + 0.6), H + rise + 0.5, 0), 0.18, 'darktile#77726a');
  }
  if (v === 5) for (const s of [-1, 1]) {
    // stepped fire walls stand above the roof at both ends, each step capped with tile
    for (const [z0, z1, h] of [[-4.5, 4.5, 0.45], [-3, 3, 1.15], [-1.5, 1.5, 1.85], [-0.45, 0.45, 2.45]]) {
      b.box(s * w / 2 - 0.13, H + 0.1, z0, s * w / 2 + 0.13, H + h, z1, 'plaster#e8c37c');
      b.box(s * w / 2 - 0.2, H + h, z0 - 0.08, s * w / 2 + 0.2, H + h + 0.09, z1 + 0.08, 'darktile#6e6a63', { bottom: true });
    }
  }
  const eave = gf + 0.16, out = porch ? 1.22 : 0.85;
  if (porch) {
    // porch roof over the pavement side of the ground floor, on carved brackets
    b.quad(V(x0, eave - 0.42, zf + 1.25), V(x1, eave - 0.42, zf + 1.25), V(x1, eave + 0.1, zf), V(x0, eave + 0.1, zf), roof);
    b.quad(V(x1, eave - 0.5, zf + 1.25), V(x0, eave - 0.5, zf + 1.25), V(x0, eave + 0.02, zf), V(x1, eave + 0.02, zf), dark);
    b.beam(V(x0, eave - 0.46, zf + 1.25), V(x1, eave - 0.46, zf + 1.25), 0.1, dark);
    for (let x = x0 + 0.2; x <= x1; x += (w - 0.4) / 3) b.beam(V(x, eave - 0.95, zf + 0.05), V(x, eave - 0.42, zf + 0.85), 0.09, dark);
    if (v === 0) b.railing(V(x0 + 0.3, gf + 0.22, zf + 0.34), V(x1 - 0.3, gf + 0.22, zf + 0.34), 0.75, dark, { gap: 0.22 });
  } else if (v === 1 || v === 5) {
    // a timber gallery runs across the upper floor
    b.box(x0 + 0.05, gf - 0.02, zf, x1 - 0.05, gf + 0.16, zf + 0.9, dark, { bottom: true });
    b.railing(V(x0 + 0.1, gf + 0.16, zf + 0.84), V(x1 - 0.1, gf + 0.16, zf + 0.84), 0.85, v === 1 ? 'wood#6a4026' : 'wood#3f5a46', { gap: 0.17, post: 0.05 });
    for (let x = x0 + 0.15; x <= x1; x += (w - 0.3) / 2) {
      b.beam(V(x, gf - 0.7, zf + 0.05), V(x, gf, zf + 0.7), 0.1, dark);
      if (v === 1) b.cyl(x, gf + 0.16, zf + 0.84, 0.07, 0.065, uf - 0.3, dark, { seg: 7 });
    }
    if (v === 1) {
      b.quad(V(x0, H - 0.3, zf + 1.15), V(x1, H - 0.3, zf + 1.15), V(x1, H + 0.14, zf), V(x0, H + 0.14, zf), roof, { double: true });
      b.beam(V(x0, H - 0.33, zf + 1.12), V(x1, H - 0.33, zf + 1.12), 0.09, dark);
    }
  } else {
    // a striped canvas blind over the shop doors
    for (let i = 0, n = 12; i < n; i++) {
      const a = x0 + 0.3 + (i * (w - 0.6)) / n, c = a + (w - 0.6) / n, m = i % 2 ? 'fabric#b5372c' : 'fabric#f2e2bc';
      b.quad(V(a, gf - 0.55, zf + 0.9), V(c, gf - 0.55, zf + 0.9), V(c, gf - 0.08, zf + 0.04), V(a, gf - 0.08, zf + 0.04), m, { double: true });
      b.quad(V(a, gf - 0.72, zf + 0.9), V(c, gf - 0.72, zf + 0.9), V(c, gf - 0.55, zf + 0.9), V(a, gf - 0.55, zf + 0.9), m, { double: true });
    }
  }
  if (v === 4) {
    // bolts of silk and finished dresses hang in the open front, over a low counter
    for (let i = 0; i < 9; i++) {
      const x = x0 + 0.45 + i * ((w - 0.9) / 8), c = `fabric${LANTERN[(rnd() * LANTERN.length) | 0]}`, low = 0.95 + rnd() * 0.6;
      b.quad(V(x - 0.17, low, zf + 0.06 + (i % 3) * 0.05), V(x + 0.17, low, zf + 0.06 + (i % 3) * 0.05), V(x + 0.09, gf - 0.5, zf + 0.06), V(x - 0.09, gf - 0.5, zf + 0.06), c, { double: true });
    }
    b.box(x0 + 0.3, 0.12, zf + 0.08, x0 + 2.1, 0.86, zf + 0.6, 'wood#7a4a28');
  }
  if (sign) {
    // the shop board hangs from the porch or gallery beam; on the stone front it is fixed to the wall
    const sw = Math.min(w * 0.42, 2.5), sh = (sign.h * sw) / sign.w;
    if (v === 2) b.sign(sign, 0, gf + 0.14, zf + 0.12, { width: sw, back: false, edge: 'wood#3a2414' });
    else {
      const top = porch ? eave - 0.5 : gf - 0.02, hang = porch ? eave - 0.68 : gf - 0.2;
      for (const x of [-sw * 0.4, sw * 0.4]) b.beam(V(x, top, zf + out), V(x, hang, zf + out), 0.025, 'metal#2a2a2a');
      b.sign(sign, 0, hang - sh / 2, zf + out, { width: sw, back: true, edge: 'wood#3a2414' });
    }
  }
  if (flag) {
    const at = V(x1 - 0.5, gf + 1.5, zf), tip = V(x1 - 0.5, gf + 2.5, zf + 1.25);
    b.beam(at, tip, 0.045, 'wood#8a6a44');
    b.sign(flag, x1 - 0.96, gf + 2.02, zf + 1.18, { width: 0.9, back: true });
  }
  // lanterns under the eaves
  for (const x of v === 4 ? [x0 + 0.5, x0 + 1.5, x1 - 1.5, x1 - 0.5] : v === 2 ? [x0 + 0.5, x1 - 0.5] : [x0 + 0.7, x1 - 0.7]) {
    silkLantern(b, x, porch ? eave - 0.62 : gf - 0.14, zf + (porch ? 1.0 : 0.7), rnd() < 0.5 ? 'round' : 'long', LANTERN[(rnd() * LANTERN.length) | 0]);
  }
  // glazed pots of greenery by the piers
  for (const s of [-1, 1]) {
    if (rnd() < 0.35) continue;
    const x = s * (w / 2 - 0.45), z = zf + 0.42, h = 0.3 + rnd() * 0.2;
    b.lathe(x, 0.12, z, [[0.13, 0], [0.23, h * 0.6], [0.17, h]], rnd() < 0.5 ? 'paint#8a4a32' : 'paint#2f5a6e', { seg: 9 });
    for (let k = 0; k < 34; k++) {
      const at = V(x + (rnd() - 0.5) * 0.26, 0.12 + h, z + (rnd() - 0.5) * 0.2), tip = at.clone().add(V((rnd() - 0.5) * 0.5, 0.15 + rnd() * 0.55, (rnd() - 0.3) * 0.35));
      b.blade(at, at.clone().add(V(0.09, 0.02, 0.03)), tip, rnd() < 0.5 ? 'leaf#4d7a2a' : 'leaf#6b9636');
    }
  }
}

/* ---------------- a Quảng Nam homestead ----------------
   One storey under a long tiled roof that runs down over the veranda, wooden columns on stone feet,
   three leaves of panelled doors, a kitchen at the side, a brick yard with the rice drying on it, a
   water jar, the little altar post to Heaven, the straw stack and a clipped hedge with its gate.
   Front faces +z (the road). The floor is at y 0.34, the yard at y 0. */
// one tiled slope facing +z: ridge at (z0, y0), eave at (z1, y1), sagging a little, with rows of tile proud of it
function tiledSlope(b, x0, x1, z0, y0, z1, y1, { sag = 0.14, mat = 'tile#b4644a', rib = 'tile#98503a', far = false } = {}) {
  const n = far ? 1 : 4, at = (t) => [lerp(z0, z1, t), lerp(y0, y1, t) - sag * Math.sin(Math.PI * t)];
  const gap = (x1 - x0) / Math.round((x1 - x0) / 0.4);
  for (let i = 0; i < n; i++) {
    const [za, ya] = at(i / n), [zb, yb] = at((i + 1) / n);
    b.quad(V(x0, yb, zb), V(x1, yb, zb), V(x1, ya, za), V(x0, ya, za), mat);
    b.quad(V(x1, yb - 0.11, zb), V(x0, yb - 0.11, zb), V(x0, ya - 0.11, za), V(x1, ya - 0.11, za), 'wood#59402c');
    if (!far) for (let x = x0 + gap / 2; x < x1; x += gap) {
      b.quad(V(x - 0.085, yb + 0.004, zb), V(x, yb + 0.07, zb), V(x, ya + 0.07, za), V(x - 0.085, ya + 0.004, za), rib);
      b.quad(V(x, yb + 0.07, zb), V(x + 0.085, yb + 0.004, zb), V(x + 0.085, ya + 0.004, za), V(x, ya + 0.07, za), rib);
    }
  }
  // the eave board, and the round mouths of the tiles along it
  b.quad(V(x0, y1 - 0.11, z1), V(x1, y1 - 0.11, z1), V(x1, y1, z1), V(x0, y1, z1), 'wood#4a3222');
  if (!far) for (let x = x0 + gap / 2; x < x1; x += gap) b.box(x - 0.065, y1 - 0.075, z1 - 0.03, x + 0.065, y1 + 0.045, z1 + 0.035, rib);
}
// the lime-mortar strips on ridge and gable edges, with the ends turned up
function roofTrim(b, hw, zr, yr, slopes, far) {
  const lime = 'plaster#d9d2c0';
  b.box(-hw, yr - 0.05, zr - 0.13, hw, yr + 0.19, zr + 0.13, lime);
  if (far) return;
  b.box(-hw + 0.06, yr + 0.19, zr - 0.05, hw - 0.06, yr + 0.24, zr + 0.05, 'plaster#bdb4a0');
  for (const s of [-1, 1]) {
    b.beam(V(s * (hw - 0.05), yr + 0.1, zr), V(s * (hw + 0.28), yr + 0.3, zr), 0.17, lime);
    b.beam(V(s * (hw + 0.26), yr + 0.29, zr), V(s * (hw + 0.34), yr + 0.54, zr), 0.11, lime);
    for (const [z1, y1, sag] of slopes) {
      let prev = null;
      for (let i = 0; i <= 4; i++) {
        const t = i / 4, p = V(s * (hw - 0.08), lerp(yr, y1, t) - sag * Math.sin(Math.PI * t) + 0.08, lerp(zr, z1, t));
        if (prev) b.beam(prev, p, 0.15, lime);
        prev = p;
      }
      b.box(s * (hw - 0.08) - 0.12, y1 + 0.02, z1 - 0.12, s * (hw - 0.08) + 0.12, y1 + 0.2, z1 + 0.04, lime);
    }
  }
  b.dome(0, yr + 0.22, zr, 0.17, 'plaster#c9a23c', { seg: 10, steps: 3 });
}
// a double door: frame, two leaves each with sunk panels; `open` swings the leaves in and shows the room
function villageDoor(b, x, z, w, h, wood, open) {
  const dark = 'wood#3a2414', y = 0.34;
  b.box(x - w / 2 - 0.08, y, z - 0.02, x - w / 2, y + h, z + 0.07, dark).box(x + w / 2, y, z - 0.02, x + w / 2 + 0.08, y + h, z + 0.07, dark).box(x - w / 2 - 0.1, y + h, z - 0.02, x + w / 2 + 0.1, y + h + 0.1, z + 0.08, dark);
  const leaf = (cx, lw) => {
    b.box(cx - lw / 2, y, -0.03, cx + lw / 2, y + h - 0.02, 0.03, wood);
    for (const [a, c] of [[0.14, 0.72], [0.84, 1.42], [1.54, h - 0.14]]) b.box(cx - lw / 2 + 0.08, y + a, 0.03, cx + lw / 2 - 0.08, y + c, 0.05, 'wood#8a5a32');
    b.box(cx - lw / 2 + 0.02, y + 1.0, 0.05, cx - lw / 2 + 0.06, y + 1.14, 0.09, 'metal#2a2420');
  };
  if (open) {
    // the room beyond: a dim floor, the ancestors' altar with its red cloth, brass and two candles
    b.quad(V(x - w / 2, y, z - 0.004), V(x + w / 2, y, z - 0.004), V(x + w / 2, y + h, z - 0.004), V(x - w / 2, y + h, z - 0.004), 'wood#24160e');
    b.box(x - w * 0.28, y, z - 0.01, x + w * 0.28, y + 0.95, z + 0.012, 'wood#7a2a18');
    b.box(x - w * 0.32, y + 0.95, z - 0.01, x + w * 0.32, y + 1.02, z + 0.03, 'paint#a8281e');
    b.quad(V(x - 0.3, y + 1.35, z + 0.0), V(x + 0.3, y + 1.35, z), V(x + 0.3, y + 1.95, z), V(x - 0.3, y + 1.95, z), 'paint#8a1c14');
    b.quad(V(x - 0.22, y + 1.42, z + 0.008), V(x + 0.22, y + 1.42, z + 0.008), V(x + 0.22, y + 1.88, z + 0.008), V(x - 0.22, y + 1.88, z + 0.008), 'paint#c9a23a');
    for (const s of [-1, 1]) b.box(x + s * 0.22 - 0.02, y + 1.02, z + 0.0, x + s * 0.22 + 0.02, y + 1.22, z + 0.04, { l: 'paint', c: '#ffb060', glow: 1.2 });
    for (const s of [-1, 1]) b.at(x + s * (w / 2 - 0.06), 0, z + 0.04, s * 1.35, () => leaf(-s * w / 4, w / 2 - 0.02));
  } else {
    b.at(0, 0, z, 0, () => { for (const s of [-1, 1]) leaf(x + s * (w / 4 + 0.004), w / 2 - 0.012); });
  }
}
// a window with its frame, sill, iron bars and two shutters folded back against the wall
function villageWindow(b, x, y, z, w, h, paint) {
  b.box(x - w / 2 - 0.08, y - 0.09, z - 0.01, x + w / 2 + 0.08, y, z + 0.11, 'stone#cfc6b0').box(x - w / 2 - 0.07, y + h, z - 0.01, x + w / 2 + 0.07, y + h + 0.09, z + 0.07, paint);
  b.quad(V(x - w / 2, y, z + 0.01), V(x + w / 2, y, z + 0.01), V(x + w / 2, y + h, z + 0.01), V(x - w / 2, y + h, z + 0.01), 'window');
  for (let i = 1; i < 5; i++) b.beam(V(x - w / 2 + (i * w) / 5, y, z + 0.04), V(x - w / 2 + (i * w) / 5, y + h, z + 0.04), 0.024, 'metal#2c2c28');
  for (const s of [-1, 1]) b.at(x + s * (w / 2 + 0.03), y, z + 0.03, -s * 0.22, () => {
    const x0 = s < 0 ? -w / 2 : 0, x1 = s < 0 ? 0 : w / 2;
    b.box(x0, 0, 0, x1, h, 0.045, paint, { bottom: true });
    for (let j = 0.12; j < h - 0.1; j += 0.13) b.box(x0 + 0.05, j, 0.045, x1 - 0.05, j + 0.06, 0.065, paint);
  });
}
// the yard and what stands in it
function villageYard(b, rnd, { paving, hw, far }) {
  const front = 9.15;
  b.quad(V(-hw, 0.025, front), V(hw, 0.025, front), V(hw, 0.025, 4.5), V(-hw, 0.025, 4.5), paving);
  // rice spread to dry in raked furrows
  for (const [x0, x1, z0, z1] of [[-hw + 0.7, -1.3, 6.2, 8.6], [1.4, hw - 2.0, 5.6, 8.4]]) {
    b.quad(V(x0, 0.05, z1), V(x1, 0.05, z1), V(x1, 0.05, z0), V(x0, 0.05, z0), 'fabric#f0cc62');
    if (!far) for (let z = z0 + 0.2; z < z1 - 0.1; z += 0.34) b.box(x0 + 0.1, 0.05, z - 0.06, x1 - 0.1, 0.09, z + 0.06, 'fabric#f8da78');
  }
  // the clipped hedge along the front, open for the gate between two lime-washed posts
  for (const [x0, x1] of [[-hw, -1.15], [1.15, hw]]) {
    b.box(x0, -0.2, front, x1, 0.62, front + 0.42, 'leaf#466a26');
    if (!far) for (let i = 0; i < (x1 - x0) * 34; i++) {
      const x = lerp(x0, x1, rnd()), top = rnd() < 0.45, z = top ? front + rnd() * 0.42 : front + (rnd() < 0.5 ? -0.02 : 0.44), y = top ? 0.6 + rnd() * 0.08 : 0.08 + rnd() * 0.55;
      b.blade(V(x - 0.07, y, z), V(x + 0.07, y, z), V(x + rnd() * 0.1 - 0.05, y + 0.1 + rnd() * 0.07, z + rnd() * 0.1 - 0.05), ['leaf#5f8a30', 'leaf#74a03a', 'leaf#3f6422'][i % 3]);
    }
  }
  for (const s of [-1, 1]) {
    b.box(s * 1.0 - 0.17, -0.2, front + 0.02, s * 1.0 + 0.17, 1.35, front + 0.36, 'plaster#e4dcc6');
    b.box(s * 1.0 - 0.23, 1.35, front - 0.04, s * 1.0 + 0.23, 1.45, front + 0.42, 'plaster#b9ae98');
    b.dome(s * 1.0, 1.45, front + 0.19, 0.12, 'tile#a85438', { seg: 8, steps: 3 });
  }
  if (far) return;
  // low bamboo rails down the sides
  for (const s of [-1, 1]) {
    for (let z = 4.6; z < front; z += 1.1) b.cyl(s * (hw + 0.15), -0.3, z, 0.035, 0.03, 1.05, 'wood#a8905a', { seg: 6 });
    for (const y of [0.32, 0.62]) b.beam(V(s * (hw + 0.15), y, 4.6), V(s * (hw + 0.15), y, front), 0.045, 'wood#b49c64');
  }
}
function waterJar(b, x, z, k = 1) {
  b.lathe(x, 0, z, [[0.2 * k, 0], [0.38 * k, 0.18 * k], [0.45 * k, 0.45 * k], [0.36 * k, 0.72 * k], [0.24 * k, 0.8 * k], [0.28 * k, 0.86 * k]], { l: 'paint', c: '#5a3624', rough: 0.3 }, { seg: 14 });
  b.cyl(x, 0.84 * k, z, 0.3 * k, 0.3 * k, 0.04 * k, 'wood#8a7048', { seg: 14 });
}
function strawStack(b, rnd, x, z, far) {
  b.cyl(x, -0.3, z, 0.06, 0.05, 3.5, 'wood#8a7450', { seg: 6 });
  b.lathe(x, 0, z, [[0.75, 0], [1.2, 0.5], [1.15, 1.25], [0.82, 1.95], [0.38, 2.5], [0.08, 2.8]], 'thatch#cfa24c', { seg: far ? 8 : 16 });
  if (!far) for (let i = 0; i < 110; i++) {
    const a = rnd() * TAU, t = rnd(), y = 0.15 + t * 2.3, r = (y < 1.25 ? 1.19 : 1.19 - (y - 1.25) * 0.66) + 0.02;
    const p = V(x + Math.cos(a) * r, y, z + Math.sin(a) * r), q = V(x + Math.cos(a) * (r + 0.14), y - 0.26, z + Math.sin(a) * (r + 0.14));
    b.blade(p, p.clone().add(V(-Math.sin(a) * 0.08, 0, Math.cos(a) * 0.08)), q, i % 3 ? 'thatch#e0b456' : 'thatch#b48a3a');
  }
}
function villageHouse(b, v, rnd, far = false) {
  const hw = v ? 4.1 : 4.75, back = -2.8, front = 2.7;
  const wall = v ? 'plaster#b7d4c6' : 'plaster#e9d39a', paint = v ? 'wood#2f6a86' : 'wood#3f6a50';
  const zr = -0.3, yr = v ? 4.55 : 4.75, eave = [4.75, v ? 2.55 : 2.45], tail = [-3.45, 2.82], sag = v ? 0.08 : 0.17;
  const roofY = (z) => { const [z1, y1] = z > zr ? eave : tail, t = (z - zr) / (z1 - zr); return lerp(yr, y1, t) - sag * Math.sin(Math.PI * t); };
  // the raised floor, its stone edge and two steps down to the yard
  b.box(-hw - 0.25, -0.8, back - 0.2, hw + 0.25, 0.3, 4.55, 'stone#a69c88', { top: false });
  b.quad(V(-hw - 0.25, 0.3, 4.55), V(hw + 0.25, 0.3, 4.55), V(hw + 0.25, 0.3, back - 0.2), V(-hw - 0.25, 0.3, back - 0.2), v ? 'paving#bcb4a4' : 'paving#c49a80');
  for (let k = 0; k < 2; k++) b.box(-1.2, -0.2, 4.55, 1.2, 0.2 - k * 0.1, 4.82 + k * 0.27, 'stone#b4aa96');
  // walls; the gable ends follow the roof
  for (const [x, s] of [[-hw, -1], [hw, 1]]) {
    const zs = [back, -1.8, zr, 1.2, front];
    for (let i = 0; i < zs.length - 1; i++) {
      const a = zs[i], c = zs[i + 1], P = (z, y) => V(x, y, z);
      const q = [P(c, 0.3), P(a, 0.3), P(a, roofY(a) - 0.1), P(c, roofY(c) - 0.1)];
      if (s > 0) b.quad(q[0], q[1], q[2], q[3], wall); else b.quad(q[1], q[0], q[3], q[2], wall);
    }
    if (!far) {
      // a small window and the round vent of the gable
      b.at(x + s * 0.01, 0, -0.2, s * Math.PI / 2, () => villageWindow(b, 0, 1.2, 0, 0.7, 0.85, paint));
      b.at(x + s * 0.02, 0, zr, s * Math.PI / 2, () => {
        const g = new THREE.TorusGeometry(0.24, 0.05, 6, 16);
        b.mesh(g, 'plaster#cbb67c', new THREE.Matrix4().makeTranslation(0, 3.55, 0.01));
        g.dispose();
        b.box(-0.2, 3.53, -0.01, 0.2, 3.57, 0.02, 'wood#3a2a1c').box(-0.02, 3.35, -0.01, 0.02, 3.75, 0.02, 'wood#3a2a1c');
      });
    }
  }
  b.quad(V(hw, 0.3, back), V(-hw, 0.3, back), V(-hw, roofY(back) - 0.1, back), V(hw, roofY(back) - 0.1, back), wall);
  b.quad(V(-hw, 0.3, front), V(hw, 0.3, front), V(hw, roofY(front) - 0.1, front), V(-hw, roofY(front) - 0.1, front), wall);
  if (!v) {
    // three bays of timber between the columns, a plaster room with a window at either end
    b.box(-3.15, 0.3, front, 3.15, 2.95, front + 0.04, 'wood#7a4c2a');
    for (const x of [-3.12, -1.05, 1.05, 3.12]) b.box(x - 0.09, 0.3, front, x + 0.09, 2.95, front + 0.12, 'wood#4a2e18');
    b.box(-3.2, 2.52, front, 3.2, 2.66, front + 0.13, 'wood#4a2e18');
    if (!far) {
      for (const x of [-2.08, 0, 2.08]) {
        villageDoor(b, x, front + 0.05, 1.5, 2.05, 'wood#6a3e22', x === 0);
        b.quad(V(x - 0.7, 2.68, front + 0.05), V(x + 0.7, 2.68, front + 0.05), V(x + 0.7, 2.93, front + 0.05), V(x - 0.7, 2.93, front + 0.05), 'lattice');
      }
      for (const x of [-3.95, 3.95]) villageWindow(b, x, 1.15, front, 0.72, 1.0, paint);
    } else for (const x of [-2.08, 0, 2.08]) b.quad(V(x - 0.75, 0.34, front + 0.06), V(x + 0.75, 0.34, front + 0.06), V(x + 0.75, 2.45, front + 0.06), V(x - 0.75, 2.45, front + 0.06), 'door#6a3e22');
  } else {
    b.box(-hw - 0.01, 0.3, front - 0.02, hw + 0.01, 1.0, front + 0.025, 'plaster#8a9c92', { top: false });
    if (!far) {
      villageDoor(b, 0, front + 0.04, 1.7, 2.2, paint, true);
      for (const x of [-2.6, 2.6]) villageWindow(b, x, 1.15, front, 1.05, 1.15, paint);
    } else for (const [x, w] of [[0, 1.7], [-2.6, 1], [2.6, 1]]) b.quad(V(x - w / 2, x ? 1.15 : 0.34, front + 0.05), V(x + w / 2, x ? 1.15 : 0.34, front + 0.05), V(x + w / 2, 2.4, front + 0.05), V(x - w / 2, 2.4, front + 0.05), x ? 'window' : 'door#2f6a86');
  }
  // columns on stone feet, the beam they carry, and the rafters that show under the veranda
  const cz = 4.3, beamY = roofY(cz) - 0.24, posts = v ? [-hw + 0.15, -1.35, 1.35, hw - 0.15] : [-hw + 0.1, -3.12, -1.05, 1.05, 3.12, hw - 0.1];
  for (const x of posts) {
    if (far) { b.cyl(x, 0.3, cz, 0.1, 0.09, beamY - 0.3, v ? wall : 'wood#6a4226', { seg: 5, cap: false }); continue; }
    b.lathe(x, 0.3, cz, [[0.19, 0], [0.18, 0.07], [0.12, 0.2], [0.11, 0.22]], 'stone#c4bca8', { seg: 10 });
    b.cyl(x, 0.5, cz, v ? 0.105 : 0.095, v ? 0.095 : 0.08, beamY - 0.5, v ? 'plaster#e6e0cc' : 'wood#6a4226', { seg: 10, cap: false });
  }
  b.box(-hw - 0.05, beamY, cz - 0.07, hw + 0.05, beamY + 0.14, cz + 0.07, 'wood#54341e', { bottom: true });
  // one bare bulb under the veranda, lit at dusk
  b.beam(V(0.55, beamY, cz), V(0.55, beamY - 0.16, cz), 0.015, 'metal#2a2a28').dome(0.55, beamY - 0.23, cz, 0.07, { l: 'glass', c: '#ffdc9a', glow: 2.6 }, { seg: 7, steps: 2 });
  if (!far) for (let x = -hw + 0.3; x < hw; x += 0.72) b.beam(V(x, roofY(front) - 0.2, front), V(x, roofY(4.65) - 0.17, 4.65), 0.07, 'wood#5a3a22');
  // the roof: a long front slope down over the veranda, a short one behind
  const rhw = hw + 0.42;
  tiledSlope(b, -rhw, rhw, zr, yr, eave[0], eave[1], { sag, far, mat: v ? 'tile#c0684a' : 'tile#a8604a', rib: v ? 'tile#a4533a' : 'tile#8c4c3a' });
  b.at(0, 0, 0, Math.PI, () => tiledSlope(b, -rhw, rhw, -zr, yr, -tail[0], tail[1], { sag, far, mat: v ? 'tile#c0684a' : 'tile#a8604a', rib: v ? 'tile#a4533a' : 'tile#8c4c3a' }));
  roofTrim(b, rhw, zr, yr, [[eave[0], eave[1], sag], [tail[0], tail[1], sag]], far);
  // the kitchen beside the house: its own little gable, open at the front over the clay stove
  const ks = v ? -1 : 1, kx = ks * (hw + 1.85);
  b.box(kx - 1.35, -0.8, -1.4, kx + 1.35, 0.12, 2.6, 'stone#9c927e');
  b.box(kx - 1.25, 0.1, -1.3, kx + 1.25, 2.1, -1.14, 'plaster#c9b98c');
  for (const s of [-1, 1]) b.box(kx + s * 1.25 - 0.08, 0.1, -1.15, kx + s * 1.25 + 0.08, s === ks ? 2.1 : 1.1, 1.4, 'plaster#c9b98c');
  for (const x of [-1.2, 1.2]) b.cyl(kx + x, 0.1, 2.4, 0.07, 0.06, 2.05, 'wood#7a5a36', { seg: 6 });
  b.at(kx, 0, 0.55, Math.PI / 2, () => b.gable(0, 2.12, 0, 4.2, 2.8, 1.0, far ? 'thatch#b4924c' : 'thatch#b89a54', { over: 0.45, wall: 'thatch#9a7c40', ridge: false }));
  b.beam(V(kx, 3.14, -1.75), V(kx, 3.14, 2.85), 0.2, 'thatch#8c6c34');
  if (!far) {
    b.box(kx - 0.9, 0.12, -1.1, kx + 0.1, 0.55, -0.5, 'brick#9a6a50');
    for (const x of [-0.65, -0.18]) b.lathe(kx + x, 0.55, -0.8, [[0.12, 0], [0.19, 0.1], [0.17, 0.22], [0.1, 0.26]], 'paint#2a2622', { seg: 10 });
    b.quad(V(kx - 0.7, 0.2, -0.48), V(kx - 0.45, 0.2, -0.48), V(kx - 0.45, 0.38, -0.48), V(kx - 0.7, 0.38, -0.48), { l: 'paint', c: '#e05a10', glow: 1.6 });
    for (let i = 0; i < 26; i++) { const x = kx + 0.35 + (i % 6) * 0.13, y = 0.2 + Math.floor(i / 6) * 0.13; b.beam(V(x, y, -1.05), V(x + rnd() * 0.04, y, -0.45), 0.1, i % 3 ? 'bark#8a6a44' : 'bark#a8885c'); }
    b.lathe(kx + ks * 0.75, 0.12, 1.9, [[0.16, 0], [0.3, 0.22], [0.34, 0.3]], 'thatch#c8a060', { seg: 12 });
    // a jar by the steps, its ladle; the winnowing trays leaning; a nón lá on a column
    waterJar(b, -ks * (hw - 0.55), 5.05, 1);
    waterJar(b, -ks * (hw + 0.3), 4.75, 0.7);
    for (const [x, y] of [[ks * (hw - 0.6), 0.72], [ks * (hw - 1.25), 0.68]]) {
      b.at(x, y, front + 0.34, 0, () => {
        const tray = new THREE.CylinderGeometry(0.4, 0.4, 0.05, 18).rotateX(Math.PI / 2 - 0.22);
        b.mesh(tray, 'thatch#d8b466', new THREE.Matrix4());
        tray.dispose();
      });
    }
    b.lathe(-1.05, 1.62, cz + 0.12, [[0.25, 0], [0.002, 0.14]], 'thatch#e8d49c', { seg: 16 });
    // the altar post to Heaven, in the yard
    const ax = ks * 3.6, az = 5.5;
    b.cyl(ax, -0.1, az, 0.12, 0.1, 1.15, 'plaster#e0d8c4', { seg: 8 });
    b.box(ax - 0.27, 1.05, az - 0.22, ax + 0.27, 1.13, az + 0.22, 'plaster#c4b89c', { bottom: true });
    b.box(ax - 0.19, 1.13, az - 0.14, ax + 0.19, 1.42, az + 0.14, 'paint#a83224');
    b.hip(ax, 1.42, az, 0.42, 0.32, 0.17, 'tile#a8583c', { over: 0.09 });
    b.cyl(ax, 1.13, az + 0.19, 0.05, 0.06, 0.09, 'metal#c8a860', { seg: 8 });
  }
  strawStack(b, rnd, -ks * (hw + 1.9), 5.6, far);
  villageYard(b, rnd, { paving: v ? 'concrete#b4ae9e' : 'paving#c2937a', hw: 5.6, far });
}
// the homesteads of the three hamlets: [metres along, metres to the side, house type]
const HAMLET = [[0, 17, 0], [18, -19, 1], [36, 20, 1], [58, -22, 0]];
const HAMLET_AT = [960, 1540, 2360];
// each stands on earth built up to near the road, out of the creek or the paddies
const raised = (ground) => (s, d, ry, level) => {
  const y = ground(s, d, ry, level), top = ry - 0.5;
  if (y >= top) return y;
  let w = 0;
  for (const at of HAMLET_AT) {
    if (s < at - 16 || s > at + 74) continue;
    for (const [ds, hd] of HAMLET) {
      if (d * hd < 0) continue;
      const a = Math.abs(d), c = Math.abs(hd);
      const out = Math.hypot(Math.max(0, Math.abs(s - at - ds) - 8.3), Math.max(0, c - 10.5 - a, a - c - 5));
      w = Math.max(w, 1 - smooth(0, 3.4, out));
    }
  }
  return y + (top - y) * w;
};

function fieldHut(b) {
  for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]]) b.cyl(x, -1, z, 0.07, 0.06, 2.9, 'wood#8a7050', { seg: 6 });
  b.box(-1.25, 0.55, -1.05, 1.25, 0.66, 1.05, 'wood#9a7c58', { bottom: true });
  b.hip(0, 1.9, 0, 2.3, 1.9, 0.85, 'thatch', { over: 0.45 });
}
function stoneGate(b, sign) {
  for (const s of [-1, 1]) {
    b.box(s * 3.6 - 0.45, -1, -0.45, s * 3.6 + 0.45, 4.2, 0.45, 'plaster#d9cfae');
    b.hip(s * 3.6, 4.2, 0, 1.2, 1.2, 0.55, 'darktile', { over: 0.25, lift: 0.18 });
  }
  b.box(-3.3, 3.5, -0.25, 3.3, 4.0, 0.25, 'plaster#c9b98e');
  b.hip(0, 4.0, 0, 6.4, 0.8, 0.7, 'darktile', { over: 0.35, lift: 0.3 });
  b.sign(sign, 0, 3.75, 0.28, { width: 3.4, back: false });
}
// family ancestral hall (nhà thờ tộc) behind a low wall
function ancestralHall(b) {
  b.box(-6, -1, -4, 6, 0.6, 4, 'stone#8d8478');
  b.facade({ x0: -5.2, x1: 5.2, y0: 0.6, z: 2.6, floors: 1, fh: 3.1, bays: 5, wall: 'plaster#e3b54e', win: 'lattice#9a3a22', ww: 0.8, wh: 0.8, frame: 'wood#6e2616', door: 2 });
  for (const s of [-1, 1]) b.quad(V(s * 5.2, 0.6, s * 2.6), V(s * 5.2, 0.6, -s * 3.2), V(s * 5.2, 3.7, -s * 3.2), V(s * 5.2, 3.7, s * 2.6), 'plaster#e3b54e');
  b.hip(0, 3.7, -0.3, 11, 6.4, 2.2, 'darktile', { over: 0.9, lift: 0.55, sag: 0.25 });
  for (let i = 0; i < 6; i++) b.cyl(-5 + i * 2, 0.6, 3.35, 0.13, 0.12, 2.75, 'wood#7a2418', { seg: 9 });
  for (const s of [-1, 1]) {
    b.box(s * 2.2, -1, 7, s * 8, 1.35, 7.3, 'plaster#d8a847');
    b.box(s * 2.2, 1.35, 6.95, s * 8, 1.5, 7.35, 'darktile');
    b.box(s * 1.9 - 0.25, -1, 6.9, s * 1.9 + 0.25, 2.3, 7.4, 'plaster#c9962f');
  }
}
// Chùa Cầu, the Japanese-built covered bridge: long axis along z, spanning a small canal
function coveredBridge(b, sign) {
  const L = 16, W = 4, hump = (z) => 0.55 * (1 - (z / (L / 2)) ** 2);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = -L / 2 + (i * L) / n, c = a + L / n;
    for (const s of [-1, 1]) {
      const x = s * W / 2;
      b.quad(V(x, hump(s > 0 ? c : a) - 0.55, s > 0 ? c : a), V(x, hump(s > 0 ? a : c) - 0.55, s > 0 ? a : c), V(x, hump(s > 0 ? a : c) + 0.95, s > 0 ? a : c), V(x, hump(s > 0 ? c : a) + 0.95, s > 0 ? c : a), 'plaster#b98a72');
      b.beam(V(x + s * 0.06, hump(a) + 1.0, a), V(x + s * 0.06, hump(c) + 1.0, c), 0.14, 'wood#7c2f1f');
      b.beam(V(x, hump(a) + 0.95, a), V(x, hump(a) + 2.55, a), 0.17, 'wood#6b2a1c');
      for (let q = 1; q < 4; q++) b.beam(V(x, hump(a + q * 0.4) + 0.95, a + q * 0.4), V(x, hump(a + q * 0.4) + 2.4, a + q * 0.4), 0.05, 'wood#8a4a30');
    }
    b.quad(V(-W / 2, hump(c) + 0.06, c), V(W / 2, hump(c) + 0.06, c), V(W / 2, hump(a) + 0.06, a), V(-W / 2, hump(a) + 0.06, a), 'wood#8b6444');
  }
  for (const [z, len, lift] of [[-5.4, 5, 0.6], [0, 5.8, 1.15], [5.4, 5, 0.6]]) {
    b.at(0, 0, z, Math.PI / 2, () => b.hip(0, hump(z) + 2.55 + lift * 0.45, 0, len, W + 0.2, 1.35, 'darktile', { over: 0.6, lift: 0.42, sag: 0.16 }));
    for (const s of [-1, 1]) b.box(-W / 2, hump(z) + 2.45, z + s * (len / 2 - 0.15) - 0.1, W / 2, hump(z) + 2.55 + lift * 0.45, z + s * (len / 2 - 0.15) + 0.1, 'wood#6b2a1c');
  }
  for (const z of [-L / 2 + 0.7, -2.7, 2.7, L / 2 - 0.7]) b.box(-W / 2 - 0.15, -4, z - 0.45, W / 2 + 0.15, -0.5, z + 0.45, 'stone#8f877a');
  b.at(-W / 2 - 0.12, 0, 0, -Math.PI / 2, () => b.sign(sign, 0, hump(0) + 2.3, 0, { width: 1.8, back: true, edge: 'wood#3a2414' }));
  for (const z of [-L / 2 - 0.5, L / 2 + 0.5]) b.box(-W / 2 - 0.3, -4.5, z - 0.5, W / 2 + 0.3, 0.12, z + 0.5, 'stone#9a9284');
}
// the stone-lined canal it spans: a narrow quay behind the pavement and a wall up each bank (x = away
// from the road). Kept low and narrow so that the water shows under the bridge from the driver's seat.
function canalWalls(b) {
  const Z = 7.5, far = 32;
  b.box(0, -3.2, -Z, 0.8, 0.12, Z, 'stone#8f877a');
  for (const s of [-1, 1]) {
    b.box(0, -3.2, s * Z - 0.45, far, 0.1, s * Z + 0.45, 'stone#8f877a');
    b.box(0, 0.1, s * Z - 0.52, far, 0.22, s * Z + 0.52, 'stone#a49c8c');
  }
  for (let z = -Z + 1.6; z < Z - 0.5; z += 2.36) b.box(0.52, 0.1, z - 0.1, 0.74, 0.55, z + 0.1, 'stone#a49c8c');
}
// three-arched gate of a Chinese assembly hall (Hội quán Phúc Kiến)
function assemblyGate(b, sign) {
  const tier = (x, y, w, h) => {
    b.box(x - w / 2, y, -0.45, x + w / 2, y + h, 0.45, 'plaster#d98a86');
    b.hip(x, y + h, 0, w, 0.9, 0.95, 'tile#4f9a6a', { over: 0.5, lift: 0.55, sag: 0.18, under: 'paint#8c2a20' });
  };
  tier(0, 0, 4.2, 5.4); tier(-4.1, 0, 3.4, 3.9); tier(4.1, 0, 3.4, 3.9);
  for (const [x, w, h] of [[0, 2.2, 3.4], [-4.1, 1.5, 2.6], [4.1, 1.5, 2.6]]) {
    b.opening(x - w / 2, 0.05, x + w / 2, h, 0.47, 'door#a4271c', { wall: 'plaster#d98a86', frame: 'stone#b9b2a4', depth: 0.05, sill: false });
  }
  b.sign(sign, 0, 4.45, 0.5, { width: 3, back: false });
  for (const s of [-1, 1]) b.box(s * 6, -1, -0.2, s * 11, 2.6, 0.2, 'plaster#cf7f78').box(s * 6, 2.6, -0.3, s * 11, 2.85, 0.3, 'tile#4f9a6a');
}
function stall(b, kind, rnd) {
  for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) b.beam(V(x, 0, z), V(x, 0.75, z), 0.07, 'wood#7a5636');
  b.box(-1.15, 0.75, -0.75, 1.15, 0.85, 0.75, 'wood#9a7650', { bottom: true });
  const goods = [['#e8a020', '#d9481c', '#7a9a28'], ['#4f8a2c', '#8ab23a', '#c9d860'], ['#e9dcc0', '#b98a50', '#8a5a2c']][kind];
  for (let i = 0; i < 5; i++) {
    const x = -0.9 + i * 0.45;
    b.cyl(x, 0.85, 0.05, 0.17, 0.24, 0.16, 'thatch#c9a66a', { seg: 9, cap: false });
    for (let k = 0; k < 9; k++) b.dome(x + (rnd() - 0.5) * 0.3, 0.97 + rnd() * 0.05, 0.05 + (rnd() - 0.5) * 0.3, 0.075, `paint${goods[(rnd() * 3) | 0]}`, { seg: 6, steps: 2 });
  }
  b.beam(V(0, 0, -0.85), V(0, 2.55, -0.85), 0.07, 'metal#8a8a86');
  b.lathe(0, 2.25, -0.55, [[1.55, 0], [1.0, 0.28], [0.02, 0.45]], ['fabric#c2342a', 'fabric#2f6f9f', 'fabric#d8a21c'][kind], { seg: 8, flat: true });
  b.lathe(0, 2.245, -0.55, [[0.02, 0.4], [1.55, -0.005]], 'fabric#8a7a66', { seg: 8, flat: true });
}
function cafe(b, rnd) {
  for (let i = 0; i < 3; i++) {
    const x = -2.4 + i * 2.4, z = rnd() * 0.5;
    b.cyl(x, 0.58, z, 0.36, 0.36, 0.05, 'wood#7a4f2c', { seg: 12 }).beam(V(x, 0, z), V(x, 0.58, z), 0.07, 'wood#4a2e1c');
    b.cyl(x + 0.1, 0.63, z, 0.04, 0.045, 0.14, 'glass#c9a06a', { seg: 8 });
    for (const s of [-1, 1]) {
      const cx = x + s * 0.62;
      b.box(cx - 0.18, 0.36, z - 0.18, cx + 0.18, 0.42, z + 0.18, 'fabric#2f6fb0');
      for (const [dx, dz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) b.beam(V(cx + dx, 0, z + dz), V(cx + dx * 0.8, 0.37, z + dz * 0.8), 0.04, 'paint#2f6fb0');
    }
  }
}
// round bamboo basket boat (thúng chai)
function basketBoat(b) {
  b.lathe(0, -0.28, 0, [[0.02, 0], [0.62, 0.08], [0.95, 0.32], [1.04, 0.55]], 'thatch#7d5d3a', { seg: 18 });
  b.lathe(0, -0.28, 0, [[0.99, 0.55], [0.9, 0.33], [0.58, 0.13], [0.02, 0.06]], 'thatch#b08a54', { seg: 18 });
  b.lathe(0, 0.24, 0, [[1.09, 0], [1.08, 0.07], [0.96, 0.07], [0.95, 0]], 'wood#2f4f66', { seg: 18 });
  for (const z of [-0.25, 0.35]) b.box(-0.92, 0.1, z, 0.92, 0.15, z + 0.2, 'wood#8a6a44');
  b.beam(V(-0.4, 0.2, 0), V(0.9, 0.55, 0.5), 0.05, 'wood#a9885a');
}
// wooden river boat with the painted eyes of Hội An craft; bow towards +x
function riverBoat(b) {
  b.hull(0, 0, 0, 9.5, 2.1, 0.7, 'wood#7a3f26', { sheer: 0.75, rim: 'paint#2a6f9a' });
  for (const s of [-1, 1]) {
    const x = 3.75, z = s * 0.66;
    b.blade(V(x - 0.34, 0.84, z + s * 0.1), V(x + 0.3, 0.9, z - s * 0.12), V(x - 0.02, 1.1, z), 'paint#f1ece0');
    b.blade(V(x - 0.1, 0.9, z + s * 0.09), V(x + 0.08, 0.9, z + s * 0.03), V(x, 1.04, z + s * 0.06), 'paint#161616');
  }
  b.gable(-1.1, 1.95, 0, 3.6, 1.7, 0.4, 'metal#3f6f66', { over: 0.15, ridge: false });
  for (const x of [-2.8, 0.6]) for (const z of [-0.8, 0.8]) b.beam(V(x, 0.6, z), V(x, 2.0, z), 0.07, 'wood#5a3420');
  silkLantern(b, 2.6, 1.72, 0, 'round', '#ff6a14');
  b.beam(V(2.6, 0.7, 0), V(2.6, 1.82, 0), 0.04, 'wood#5a3420');
  for (const z of [-0.78, 0.78]) {
    silkLantern(b, -2.8, 1.92, z, 'long', '#f6c21c');
    silkLantern(b, 0.6, 1.92, z, 'round', '#e4251b');
  }
}
function flowerLantern(b) {
  for (const s of [0, 1, 2, 3]) {
    const a = (s * Math.PI) / 2, c = Math.cos(a), n = Math.sin(a), P = (r, y, o) => V(c * r - n * o, y, n * r + c * o);
    b.quad(P(0.13, 0.03, 0.13), P(0.13, 0.03, -0.13), P(0.19, 0.2, -0.19), P(0.19, 0.2, 0.19), { l: 'fabric', c: '#ffffff', tint: true, glow: 1.6 }, { double: true });
  }
}
// Vietnamese cargo cyclo: passenger seat in front, hood folded back, driver behind
function cyclo(b) {
  const wheel = (x, z, r) => {
    b.at(x, r, z, 0, () => {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, c = ((i + 1) / 16) * TAU;
        b.beam(V(0, Math.sin(a) * r, Math.cos(a) * r), V(0, Math.sin(c) * r, Math.cos(c) * r), 0.045, 'paint#17171a');
        if (i % 2 === 0) b.beam(V(0, 0, 0), V(0, Math.sin(a) * r * 0.93, Math.cos(a) * r * 0.93), 0.012, 'metal#c9ccd2');
      }
    });
  };
  // front faces -z: two wheels under the seat in front, one behind
  wheel(-0.5, -0.55, 0.3); wheel(0.5, -0.55, 0.3); wheel(0, 0.85, 0.34);
  const frame = 'metal#1f3f7a';
  b.box(-0.42, 0.34, -0.95, 0.42, 0.44, -0.25, frame, { bottom: true });
  b.box(-0.36, 0.44, -0.55, 0.36, 0.6, -0.25, 'fabric#a3241c');
  b.box(-0.4, 0.55, -0.27, 0.4, 1.05, -0.18, 'fabric#a3241c');
  for (const s of [-1, 1]) {
    b.beam(V(s * 0.44, 0.32, -0.55), V(s * 0.44, 0.72, -0.4), 0.05, frame).beam(V(s * 0.44, 0.72, -0.4), V(s * 0.44, 0.76, -0.85), 0.045, 'metal#d7d2c4');
  }
  b.gable(0, 1.45, -0.28, 0.9, 0.55, 0.14, 'fabric#e8dfc4', { over: 0.03, ridge: false });
  for (const s of [-1, 1]) b.beam(V(s * 0.4, 1.0, -0.22), V(s * 0.42, 1.46, -0.2), 0.025, frame);
  b.beam(V(0, 0.36, -0.25), V(0, 0.34, 0.85), 0.07, frame).beam(V(0, 0.36, 0.05), V(0, 0.95, 0.3), 0.06, frame).beam(V(-0.36, 1.08, 0.12), V(0.36, 1.08, 0.12), 0.05, 'metal#c9ccd2');
  // the driver: legs on the pedals, shirt, head and conical hat
  for (const s of [-1, 1]) b.beam(V(s * 0.13, 0.98, 0.45), V(s * 0.17, 0.72, 0.16 + s * 0.12), 0.13, 'fabric#33384a').beam(V(s * 0.17, 0.72, 0.16 + s * 0.12), V(s * 0.15, 0.3, 0.36 + s * 0.1), 0.11, 'fabric#33384a');
  b.beam(V(0, 0.98, 0.46), V(0, 1.55, 0.33), 0.3, 'fabric#d8d2c2');
  for (const s of [-1, 1]) b.beam(V(s * 0.2, 1.5, 0.34), V(s * 0.3, 1.1, 0.14), 0.08, 'fabric#d8d2c2');
  b.dome(0, 1.66, 0.3, 0.13, 'paint#b98562', { seg: 9, steps: 3 });
  b.cyl(0, 1.6, 0.3, 0.1, 0.11, 0.08, 'paint#b98562', { seg: 9, cap: false });
  b.lathe(0, 1.72, 0.3, [[0.31, 0], [0.02, 0.19]], 'thatch#e8d8a8', { seg: 14, flat: true });
}
// square lift net on long bamboo poles (vó)
function liftNet(b) {
  const pivot = V(0, 3.6, 0), corners = [V(-4, 0.5, 4), V(4, 0.5, 4), V(4, 0.5, 11), V(-4, 0.5, 11)];
  for (const s of [-1, 1]) b.beam(V(s * 1.6, -2, -1.5), pivot, 0.16, 'wood#a98a52');
  for (const c of corners) b.beam(pivot.clone().add(V(0, 0.9, 3.5)), c, 0.07, 'wood#b59a62');
  b.beam(pivot, pivot.clone().add(V(0, 0.9, 3.5)), 0.14, 'wood#a98a52');
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    for (const [p, q] of [[corners[0].clone().lerp(corners[1], t), corners[3].clone().lerp(corners[2], t)], [corners[0].clone().lerp(corners[3], t), corners[1].clone().lerp(corners[2], t)]]) {
      const mid = p.clone().lerp(q, 0.5).add(V(0, -0.9 * Math.sin(Math.PI * t) - 0.1, 0));
      b.beam(p, mid, 0.015, 'fabric#3f4a44').beam(mid, q, 0.015, 'fabric#3f4a44');
    }
  }
  b.box(-1.5, 0.35, -3.2, 1.5, 0.5, -1.2, 'wood#8a6c48', { bottom: true });
  for (const x of [-1.3, 1.3]) for (const z of [-3, -1.4]) b.beam(V(x, -2, z), V(x, 2.2, z), 0.11, 'wood#8a6c48');
  b.hip(0, 2.2, -2.2, 3, 2.2, 0.7, 'thatch', { over: 0.35 });
}
function utilityPole(b) {
  b.cyl(0, -1, 0, 0.17, 0.11, 9.5, 'concrete#b9b4a8', { seg: 8 });
  for (const y of [7.6, 8.1]) b.box(-0.6, y, -0.05, 0.6, y + 0.09, 0.05, 'metal#4a4d52');
  b.box(-0.3, 6.2, 0.1, 0.3, 7.0, 0.42, 'metal#8c9096');
}
function farShore(b, v) {
  // low two-storey houses across the river, simple but roofed, windowed and lit
  const w = 7 + v * 2, wall = `plaster${YELLOW[v]}`;
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0, z: 3, floors: 2, fh: 2.8, bays: 3, wall, win: v ? 'shutters#6a4a30' : 'window', frame: 'wood#4a2e1c', door: 1 });
  b.box(-w / 2, -2, -3, w / 2, 5.6, 2.8, wall, { top: false });
  b.gable(0, 5.6, 0, w, 6, 1.7, 'darktile#8d877c', { over: 0.5, wall });
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.6) b.dome(x, 2.55, 3.7, 0.18, { l: 'fabric', c: LANTERN[(Math.abs(x * 7 + v) | 0) % 7], glow: 1.6 }, { seg: 6, steps: 2 });
}

/* ================================ the destination ================================ */
const ROAD_Y = 2.3, BRIDGE_AT = 4850;
const roadHeight = (s) => ROAD_Y + 0.18 * Math.sin(s / 140) + 4.4 * smooth(BRIDGE_AT - 110, BRIDGE_AT + 80, s) * (1 - smooth(5240, 5420, s));
const CANAL = 2800;

const creek = river({ from: 8, width: 70, depth: 1.8, bank: 0.5, far: 1 });
const flooded = (s, a, side) => terrain.hash(Math.floor(s / 22) * 7.3 + (a < 20 ? 1 : a < 42 ? 2 : 3) * 31.7 + (side > 0 ? 101 : 3)) < 0.32;
const paddyField = (s, a, ry, level, side) => lerp(ry - 0.4, level + (flooded(s, a, side) ? -0.12 : 0.07), smooth(6, 10, a)) + smooth(150, 260, a) * (3 + 2 * fbm(s / 90, a / 90));
const RICE_GREEN = [['meadow', [0.78, 1.42, 0.45]], ['meadow', [0.95, 1.38, 0.42]], ['meadow', [0.66, 1.25, 0.5]]];
const street = flat({ drop: 0.15, rough: 0.05 });
const WET_GREEN = { verge: ['soil', [0.95, 0.9, 0.7]], land: ['meadow', [0.82, 1.08, 0.62]], shore: ['soil', [0.75, 0.66, 0.46]] };
const TOWN = { pave: ['paving', [0.9, 0.74, 0.6]], verge: ['paving', [0.82, 0.74, 0.64]], land: ['paving', [0.7, 0.63, 0.55]], shore: ['soil', [0.6, 0.55, 0.45]] };

function init(assets, kit) {
  const R = kit.rng(20);
  const sign = (text, bg, fg = '#fff4d8', w = 3.2) => kit.sign({ w, h: 0.55, lines: [{ t: text, size: 0.3, font: kit.fonts.serif }], bg, fg, border: fg, lit: 0.35, wear: 0.7 });
  const shopSigns = [
    sign('CAO LẦU · MÌ QUẢNG', '#7a2316'), sign('CƠM GÀ PHỐ HỘI', '#1f4a36'), sign('MAY ĐO LẤY NGAY', '#2c2a55', '#ffe9b0'),
    sign('CÀ PHÊ PHỐ', '#3a2414'), sign('LỒNG ĐÈN THỦ CÔNG', '#8a1f1f', '#ffd35c'), sign('GỐM THANH HÀ', '#9a5a2a'),
    sign('HIỆU THUỐC BẮC', '#3a1a12', '#f4cf6a'), sign('BÁNH BAO · BÁNH VẠC', '#1f3a4a'),
  ];
  // the national flag, which many old-town houses fly
  const flag = kit.sign({
    w: 0.9, h: 0.6, lines: [], bg: '#da251d', wear: 0.2, lit: 0.12,
    paint(g, pw, ph) {
      g.fillStyle = '#ffde21';
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, r = ph * (i % 2 ? 0.115 : 0.3);
        g[i ? 'lineTo' : 'moveTo'](pw / 2 + Math.cos(a) * r, ph / 2 + Math.sin(a) * r);
      }
      g.fill();
    },
  });
  const gateSign = sign('LÀNG CẨM THANH', '#8f2a18', '#ffe39a', 3.4), bridgeSign = sign('CHÙA CẦU', '#3a1c10', '#f4cf6a', 1.8);
  const hallSign = sign('HỘI QUÁN PHÚC KIẾN', '#7a1a14', '#f4cf6a', 3);
  const parts = {};
  const make = (name, fn) => { parts[`vn1_${name}`] = kit.make((b) => fn(b)); };
  const small = (name, fn) => { const [geometry, material] = kit.make((b) => fn(b)); parts[`vn1_${name}`] = { geometry, material, detail: true }; };

  for (let i = 0; i < 3; i++) parts[`vn1_nypa${i}`] = kit.makeLod((b) => nypa(b, kit.rng(30 + i)), (b) => nypa(b, kit.rng(30 + i), 2));
  for (let i = 0; i < 2; i++) parts[`vn1_nypamid${i}`] = { ...kit.makeLod((b) => nypa(b, kit.rng(33 + i), 1), (b) => nypa(b, kit.rng(33 + i), 2)), castShadow: false };
  {
    const [geometry, material] = kit.make((b) => nypa(b, kit.rng(36), 2));
    parts.vn1_nypafar = { geometry, material, castShadow: false };
  }
  for (let i = 0; i < 2; i++) make(`bamboo${i}`, (b) => bamboo(b, kit.rng(40 + i)));
  make('banana', (b) => banana(b, kit.rng(50)));
  parts.vn1_areca = kit.makeLod((b) => areca(b, kit.rng(51)), (b) => areca(b, kit.rng(51), true));
  parts.vn1_coco = kit.makeLod((b) => coconut(b, kit.rng(55)), (b) => coconut(b, kit.rng(55), true));
  small('rice', (b) => riceTuft(b, kit.rng(52)));
  make('corn', (b) => corn(b, kit.rng(53)));
  make('bouga', (b) => bougainvillea(b, kit.rng(54)));
  for (const shape of ['round', 'long']) {
    const [geometry, material] = kit.make((b) => silkLantern(b, 0, 0, 0, shape, null, true));
    parts[`vn1_lantern_${shape}`] = { geometry, material, castShadow: false };
  }
  for (let v = 0; v < 6; v++) {
    make(`house${v}a`, (b) => oldHouse(b, kit, v, shopSigns[v], kit.rng(60 + v), v === 1 ? flag : null));
    if (v < 2) make(`house${v}b`, (b) => oldHouse(b, kit, v, shopSigns[6 + v], kit.rng(70 + v)));
  }
  for (let v = 0; v < 2; v++) make(`back${v}`, (b) => {
    // the second row is only glimpsed between roofs: a plain box, a tiled roof, a few windows
    b.box(-3.6, -1.5, -3.5, 3.6, 5.4, 3.5, `plaster${YELLOW[v]}`, { top: false });
    b.gable(0, 5.4, 0, 7.2, 7, 2, 'darktile#8d877c', { over: 0.5, wall: `plaster${YELLOW[v]}` });
    for (const x of [-2, 0, 2]) b.quad(V(x - 0.5, 3.2, 3.52), V(x + 0.5, 3.2, 3.52), V(x + 0.5, 4.7, 3.52), V(x - 0.5, 4.7, 3.52), 'shutters#5e7d62');
    // the other sides show wherever a lane or the canal opens up: no blank walls
    for (const [turn, half] of [[Math.PI / 2, 3.62], [-Math.PI / 2, 3.62], [Math.PI, 3.52]]) b.at(0, 0, 0, turn, () => {
      for (const [x, y0, y1] of [[-1.7, 3.3, 4.6], [1.7, 3.3, 4.6], [1.7, 0.6, 1.9]]) {
        b.quad(V(x - 0.55, y0, half), V(x + 0.55, y0, half), V(x + 0.55, y1, half), V(x - 0.55, y1, half), v ? 'shutters#8a5a38' : 'shutters#5e7d62');
        b.box(x - 0.68, y1, half - 0.02, x + 0.68, y1 + 0.12, half + 0.16, 'darktile#8d877c', { bottom: true });
      }
      b.box(-3.55, -1.5, half - 0.05, 3.55, 0.7, half + 0.02, 'plaster#a8813c');
    });
  });
  for (let v = 0; v < 2; v++) parts[`vn1_village${v}`] = kit.makeLod((b) => villageHouse(b, v, kit.rng(56 + v)), (b) => villageHouse(b, v, kit.rng(56 + v), true));
  make('hut', fieldHut);
  make('dike', (b) => b.box(-0.45, -0.5, -10, 0.45, 0.22, 10, 'leaf#8a9a4c'));
  for (let k = 0; k < 3; k++) make(`stall${k}`, (b) => stall(b, k, kit.rng(80 + k)));
  make('cafe', (b) => cafe(b, kit.rng(84)));
  make('quaylamp', (b) => {
    b.cyl(0, -0.2, 0, 0.07, 0.05, 3.3, 'wood#4a2e1c', { seg: 8 });
    b.beam(V(-0.55, 3.0, 0), V(0.55, 3.0, 0), 0.06, 'wood#4a2e1c');
    silkLantern(b, -0.48, 2.82, 0, 'round', '#ff7a12');
    silkLantern(b, 0.48, 2.82, 0, 'long', '#f4ead2');
  });
  make('basket', basketBoat);
  make('boat', riverBoat);
  make('flower', flowerLantern);
  make('cyclo', cyclo);
  make('pole', utilityPole);
  make('far0', (b) => farShore(b, 0));
  make('far1', (b) => farShore(b, 1));

  // a string of silk lanterns across the street
  const lanternLine = (f, s, height = 5.3) => {
    const d = f.half + 2.1, y = f.roadY(s) + height;
    const pts = f.cable([s, -d, y], [s, d, y], { sag: 0.45, radius: 0.012 });
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      f.put(`vn1_lantern_${f.rnd() < 0.6 ? 'round' : 'long'}`, s, p.x - f.roadX(s), { y: p.y - 0.1, color: LANTERN[(f.rnd() * LANTERN.length) | 0], scale: 0.8 + f.rnd() * 0.3, rot: f.rnd() * 6 });
    }
  };

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, pave = f.half + seg.pavement;
      if (s % 40 === 8 && id !== 'oldtown' && !seg.bridge && (s < 4780 || s > 5300)) {
        f.put('vn1_pole', s, f.half + 0.9, { y: f.roadY(s) - 0.1 });
        for (const [dx, h] of [[-0.5, 7.65], [0.5, 7.65], [0, 8.15]]) f.cable([s, f.half + 0.9 + dx, f.roadY(s) + h], [s + 40, f.half + 0.9 + dx, f.roadY(s + 40) + h], { sag: 0.35 });
      }
      if (id === 'paddy' && s % 22 === 0) {
        for (const side of [-1, 1]) {
          f.put('vn1_dike', s, side * 20, { y: f.level, rot: f.heading(s) });
          f.put('vn1_dike', s, side * 20, { rot: Math.PI / 2, y: f.level });
          f.put('vn1_dike', s, side * 42, { y: f.level, rot: f.heading(s) });
          if (f.rnd() < 0.55) f.put('vn1_dike', s + 8, side * 60, { rot: Math.PI / 2, y: f.level });
        }
      }
      // old town: shophouses shoulder to shoulder on both sides
      if (id === 'riverside' && s > 4795) continue; // the ramp up to Cẩm Nam bridge
      if (id === 'oldtown' || id === 'riverside') {
        const step = 8;
        if (s % step === 4) {
          for (const side of id === 'riverside' ? [1] : [-1, 1]) {
            // a different type from the house next door, from one chunk to the next as well
            const type = (k) => Math.min(5, (6 * Math.abs((Math.sin(k * 127.1 + side * 74.7) * 43758.5453) % 1)) | 0);
            const k = Math.floor(s / step), v = type(k) === type(k - 1) ? (type(k) + 3) % 6 : type(k), width = OLD_W[v], d = side * (pave + 5.4);
            if (!f.free(s, d, 4)) continue;
            f.put(`vn1_house${v}${v < 2 && f.rnd() < 0.5 ? 'b' : 'a'}`, s, d, { face: 'road', y: f.roadY(s) - 0.05, scale: [Math.min(1.3, (step + 0.15) / width), 0.93 + f.rnd() * 0.14, 1], color: ['#ffffff', '#f2e8da', '#fff4e4', '#e6dccb'][(f.rnd() * 4) | 0] });
            f.reserve(s - 4, s + 4, d - 4.4, d + 4.4);
            if (f.rnd() < 0.3) f.put('vn1_bouga', s + 1, side * (pave + 1.3), { face: 'road', y: f.roadY(s) + 3.55 });
            if (f.rnd() < 0.5) f.put(`vn1_back${(f.rnd() * 2) | 0}`, s + 3, side * (pave + 17 + f.rnd() * 4), { face: 'road', y: f.roadY(s) - 0.3 });
          }
        }
        if (s % (id === 'oldtown' ? 8 : 40) === (id === 'oldtown' ? 0 : 12)) lanternLine(f, s, s % 16 ? 5.2 : 5.7);
      }
      if (id === 'riverside' && s % 17 === 6 && f.rnd() < 0.75) {
        f.put('vn1_boat', s, -(f.half + 9.6 + f.rnd() * 2), { y: f.level - 0.04, rot: f.heading(s) + Math.PI / 2 + (f.rnd() < 0.5 ? Math.PI : 0) + (f.rnd() - 0.5) * 0.2, scale: 0.75 + f.rnd() * 0.25 });
      }
      if (id === 'riverside' && s % 17 === 14) f.put('vn1_quaylamp', s, -(f.half + 2.3), { y: f.roadY(s) + 0.08, rot: f.heading(s) + Math.PI / 2 });
      // across the river from the riverfront: An Hội
      if ((id === 'riverside' || seg.bridge) && s % 10 === 0 && f.rnd() < 0.9) {
        const d = -(f.half + (seg.bridge ? 120 : 96) + f.rnd() * 6);
        f.put(`vn1_far${f.rnd() < 0.5 ? 0 : 1}`, s, d, { face: 'road', y: Math.max(f.level + 0.9, f.groundY(s, d)) });
      }
    }
  };

  const events = {
    basketboats(f) {
      const list = Array.from({ length: 6 }, (_, i) => ({ s: f.at + i * 7 + f.rnd() * 3, d: (i % 2 ? -1 : 1) * (15 + f.rnd() * 10), phase: f.rnd() * 6, spin: i % 3 === 0 ? 2.2 : 0.15 }));
      const [geo, mat] = parts.vn1_basket;
      const meshes = list.map((o) => f.add(new THREE.Mesh(geo, mat), o.s, o.d, { y: f.level + 0.05 }));
      return { update: ({ t }) => meshes.forEach((m, i) => { m.rotation.y = list[i].phase + t * list[i].spin; m.position.y = f.level + 0.05 + 0.03 * Math.sin(t * 2 + i); }) };
    },
    liftnets(f) {
      for (const [ds, d] of [[0, -19], [46, 21], [90, -24]]) f.put('vn1_liftnet', f.at + ds, d, { y: f.level, face: 'road' });
    },
    villagegate(f) {
      // the gate stands at the mouth of a lane, beside the road
      f.put('vn1_gate', f.at, f.half + 6, { face: 'driver', y: f.roadY(f.at) - 0.3 });
    },
    fieldhuts(f) {
      for (const [ds, d] of [[0, -18], [34, 26], [70, -33]]) f.put('vn1_hut', f.at + ds, d, { y: f.level + 0.1, rot: f.rnd() * 6 });
    },
    hamlet(f) {
      for (const [ds, d, v] of HAMLET) {
        // (seen from the road a house's own +x runs back down s on the right, up s on the left)
        const s = f.at + ds, side = Math.sign(d), y = f.roadY(s) - 0.48, ks = -(v ? -1 : 1) * side; // where its kitchen is
        f.put(`vn1_village${v}`, s, d, { face: 'road', y });
        // the garden: areca beside the yard, coconut and bamboo behind, bananas by the kitchen
        for (const [along, out, part, size] of [[-7.4, 7.6, 'areca', 0.95], [7.2, 6.8, 'areca', 0.82], [6.9, 1.2, 'areca', 1.05], [-5.2, -4.8, 'coco', 1], [4.2, -5.2, 'coco', 0.86],
          [1, -5.0, 'bamboo0', 0.9], [-8.2, -2.4, 'bamboo1', 0.8], [ks * 7.9, 4.2, 'banana', 1], [ks * 8.3, -2.2, 'banana', 1.15], [-ks * 7.6, 0.4, 'banana', 0.85]]) {
          f.put(`vn1_${part}`, s + along, d - side * out, { y: y - 0.1, rot: f.rnd() * 6, scale: size * (0.92 + f.rnd() * 0.16) });
        }
        // the trodden path from the road to the gate
        f.build((b) => {
          const from = f.half + 0.7, to = Math.abs(d) - 9, n = 6;
          const P = (i, w) => { const a = lerp(from, to, i / n); return V(side * a, f.groundY(s + w, side * a) + 0.035, -w); };
          for (let i = 0; i < n; i++) {
            const q = [P(i, -0.7), P(i, 0.7), P(i + 1, 0.7), P(i + 1, -0.7)];
            if (side > 0) b.quad(q[0], q[1], q[2], q[3], 'rubble#a8805a'); else b.quad(q[1], q[0], q[3], q[2], 'rubble#a8805a');
          }
        }, s, 0, { y: 0 });
      }
    },
    ancestralhall(f) {
      f.put('vn1_hall', f.at + 8, f.half + 19, { face: 'road', y: f.roadY(f.at) - 0.25 });
    },
    chuacau(f) {
      // over the canal, long side to the road
      f.put('vn1_chuacau', CANAL, f.half + 9, { y: f.roadY(CANAL) + 0.1, rot: f.heading(CANAL), scale: 1.2 });
      f.put('vn1_canal', CANAL, f.half + 2.65, { y: f.roadY(CANAL), rot: f.heading(CANAL) });
      const water = f.own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
      const pond = f.add(new THREE.Mesh(water, kit.water('#4d5c3a')), CANAL, f.half + 96.2, { y: f.roadY(CANAL) - 0.75 });
      pond.scale.set(185.6, 1, 16);
      for (const ds of [-9, 9]) f.put('vn1_bouga', CANAL + ds, f.half + 7, { face: 'road', y: f.roadY(CANAL) + 1.5 });
      const base = (s) => f.roadY(s) - 0.05;
      // (the stalls stand beyond the bridge, so it is in plain view on the way in)
      f.put('vn1_stall0', CANAL + 22, f.half + 5.5, { face: 'road', y: base(CANAL + 22) + 0.1 });
      f.put('vn1_stall2', CANAL + 18, f.half + 6, { face: 'road', y: base(CANAL + 18) + 0.1 });
      for (const [ds, d] of [[-27, 9], [-13, 16], [14, 8], [21, 17]]) f.put('vn1_areca', CANAL + ds, f.half + d, { y: base(CANAL + ds), rot: f.rnd() * 6 });
      for (const [ds, d, v] of [[-17, 23, 0], [-17, 32, 1], [-18, 42, 0], [17, 24, 1], [17, 34, 0], [18, 45, 1]]) {
        f.put(`vn1_house${v}a`, CANAL + ds, f.half + d, { y: base(CANAL + ds), rot: f.heading(CANAL) + (ds < 0 ? 0 : Math.PI) });
      }
    },
    lanternstall(f) {
      for (let k = 0; k < 3; k++) {
        const s = f.at + k * 3.4;
        for (let i = 0; i < 18; i++) f.put(`vn1_lantern_${(i + k) % 3 ? 'round' : 'long'}`, s + (i % 3) * 0.8, f.half + 3.2 + (i % 2) * 0.5, { y: f.roadY(s) + 2.2 + Math.floor(i / 6) * 0.72, color: LANTERN[(f.rnd() * 7) | 0], scale: 0.8 });
        f.cable([s - 0.4, f.half + 3.2, f.roadY(s) + 3.6], [s + 2.4, f.half + 3.2, f.roadY(s) + 3.6], { sag: 0.1 });
      }
    },
    assemblyhall(f) {
      f.put('vn1_assembly', f.at + 6, f.half + 9.5, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    cafes(f) {
      for (let k = 0; k < 3; k++) f.put('vn1_cafe', f.at + k * 9, f.half + 1.4, { face: 'road', y: f.roadY(f.at + k * 9) + 0.1 });
    },
    riverboats(f) {
      const boats = Array.from({ length: 6 }, (_, i) => ({ s: f.at + i * 19, d: -(f.half + 17 + (i % 3) * 13 + f.rnd() * 5), yaw: Math.PI / 2 + f.rnd() * 0.4 - 0.2 + (i % 2) * Math.PI }));
      const meshes = boats.map((o) => {
        const m = f.add(new THREE.Mesh(parts.vn1_boat[0], parts.vn1_boat[1]), o.s, o.d, { y: f.level });
        m.rotation.y = o.yaw;
        return m;
      });
      return { update: ({ t }) => meshes.forEach((m, i) => { m.position.y = f.level - 0.04 + 0.05 * Math.sin(t * 1.3 + i * 2); m.rotation.z = 0.02 * Math.sin(t + i); }) };
    },
    market(f) {
      for (let i = 0; i < 9; i++) f.put(`vn1_stall${i % 3}`, f.at + i * 4.2, f.half + 2.4, { face: 'road', y: f.roadY(f.at + i * 4.2) + 0.08 });
    },
    footbridge(f) {
      // wooden footbridge to An Hội, strung with lanterns
      const s = f.at, y = f.roadY(s) + 0.1, d0 = -(f.half + 2.4), d1 = -(f.half + 92);
      f.build((b) => {
        const L = d0 - d1, rise = (x) => 2.2 * Math.sin(Math.PI * clamp01(-x / L));
        for (let i = 0; i < 30; i++) {
          const a = -(i * L) / 30, c = a - L / 30;
          b.quad(V(c, rise(c), 1.6), V(a, rise(a), 1.6), V(a, rise(a), -1.6), V(c, rise(c), -1.6), 'wood#9a7450', { double: true });
          for (const z of [-1.6, 1.6]) {
            b.beam(V(a, rise(a) - 0.12, z), V(c, rise(c) - 0.12, z), 0.22, 'wood#6a4630');
            b.beam(V(a, rise(a), z), V(a, rise(a) + 1.05, z), 0.1, 'wood#7a5236');
            b.beam(V(a, rise(a) + 1.05, z), V(c, rise(c) + 1.05, z), 0.09, 'wood#8a5c3c');
            b.dome(a - 1.2, rise(a - 1.2) + 1.14, z, 0.17, { l: 'fabric', c: LANTERN[i % 7], glow: 1.5 }, { seg: 7, steps: 2 });
          }
          if (i % 4 === 2) for (const z of [-1.3, 1.3]) b.beam(V(a, -4, z), V(a, rise(a) - 0.1, z), 0.28, 'wood#5a3c28');
        }
      }, s, d0, { y });
    },
    flowerlanterns(f) {
      const n = 80, o = new THREE.Object3D();
      const list = Array.from({ length: n }, () => [f.at + f.rnd() * 130, -(f.half + 9 + f.rnd() * 55), f.rnd() * 6.3]);
      const mesh = new THREE.InstancedMesh(parts.vn1_flower[0], parts.vn1_flower[1], n);
      const colour = new THREE.Color();
      list.forEach((_, i) => mesh.setColorAt(i, colour.set(LANTERN[i % 5])));
      const update = ({ t } = { t: 0 }) => {
        list.forEach(([s, d, ph], i) => {
          o.position.set(f.roadX(s) + d + Math.sin(t * 0.2 + ph) * 0.8, f.level + 0.02 + 0.02 * Math.sin(t * 2 + ph), -(s - f.zero) + Math.cos(t * 0.15 + ph) * 1.2);
          o.rotation.y = ph + t * 0.1;
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      };
      update();
      mesh.frustumCulled = false;
      f.group.add(mesh);
      f.own(mesh);
      return { update };
    },
    cornfields(f) {
      for (let s = f.at; s < f.at + 110; s += 1.9) for (let k = 0; k < 7; k++) f.put('vn1_corn', s + f.rnd() * 0.5, f.half + 8 + k * 1.9, { rot: f.rnd() * 6, scale: 0.9 + f.rnd() * 0.25 });
      f.reserve(f.at - 3, f.at + 113, f.half + 6, f.half + 22);
    },
    cornstall(f) {
      f.build((b) => { stall(b, 2, kit.rng(91)); b.sign(sign('CHÈ BẮP CẨM NAM', '#2f5a2c', '#fff0b0', 2.4), 0, 1.75, 0.8); }, f.at, f.half + 2.4, { face: 'road', y: f.roadY(f.at) + 0.05 });
    },
  };

  make('liftnet', liftNet);
  make('gate', (b) => stoneGate(b, gateSign));
  make('hall', ancestralHall);
  make('chuacau', (b) => coveredBridge(b, bridgeSign));
  make('canal', canalWalls);
  make('assembly', (b) => assemblyGate(b, hallSign));

  return {
    parts, populate, events,
    backdrop(b) {
      // the Trường Sơn foothills inland, a low line of village trees all round
      b.range({ r0: 1700, r1: 2600, na: 600, nr: 16, height: (x, z, th, t) => b.inland(th) * b.crest(t, x, z) * (50 + 190 * Math.max(0, b.fbm(x / 520, z / 520) + 0.28)) },
        { rock: '#50605c', veg: '#2b4632', vegLine: 600, vegAmt: 1, haze: 0.6, bump: 0.5 }, -30);
      b.range({ r0: 950, r1: 1150, na: 900, nr: 6, height: (x, z, th, t) => b.crest(t, x, z) * (9 + 9 * Math.abs(b.noise(x / 22, z / 22)) + 6 * b.fbm(x / 140, z / 140)) },
        { rock: '#33452a', veg: '#2c4424', vegLine: 100, vegAmt: 1, haze: 0.38, bump: 0.2, mist: 0.2 }, -22);
    },
    setNight() {},
  };
}

export const PLACES = [{
  id: 'vn-hoian',
  country: 'Việt Nam', name: 'Hội An', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Rừng dừa nước, đồng lúa, phố vàng đèn lồng bên sông Hoài',
  kind: ['town', 'river', 'countryside', 'bridge'],
  season: 'spring',
  road: {
    lanes: 2, laneWidth: 2.75, shoulder: 0.35, surface: 'asphalt', bend: 0.45, height: roadHeight,
    markings: { centre: 'dashed-yellow', edge: 'white' }, // Vietnam separates opposing traffic in yellow
  },
  water: { level: 0, color: '#4f6540', mix: 0.6, waves: 0.22 },
  times: { sunset: 4, night: 3, day: 2, dawn: 2 },
  weather: { clear: 5, overcast: 3, rain: 2, storm: 0, snow: 0, fog: 1 },
  air: { tint: '#d8c4a2', mix: 0.12, near: 200, far: 1200 },
  life: [],
  traffic: {
    density: 0.6,
    mix: { motorbike: 0, scooter: 8, bicycle: 5, hatch: 0.6, van: 0.3 },
    local: [{ id: 'cyclo', part: 'vn1_cyclo', kmh: 9, share: 1.2, reason: 'Xích lô chở khách dạo phố cổ Hội An' }],
  },
  people: {
    density: 0.7,
    dress: ['nón lá', 'áo sơ mi mỏng', 'áo dài (phố cổ)', 'đồ bà ba (đồng ruộng)', 'khách du lịch mùa hè'],
    activities: ['đi xe đạp', 'bán hàng rong gánh quang', 'ngồi cà phê vỉa hè', 'cấy lúa', 'chèo thúng', 'thả hoa đăng', 'chụp ảnh'],
  },
  signs: { style: 'vienna', lang: 'vi', name: 'HỘI AN', alt: 'Thành phố di sản' },
  authentic: {
    basketboats: 'Thúng chai xoay trong rừng dừa Bảy Mẫu, Cẩm Thanh',
    birds: 'Cò trắng kiếm ăn trên đồng và rừng ngập mặn miền Trung',
    liftnets: 'Vó (rớ) bắt cá trên sông nước Cẩm Thanh',
    villagegate: 'Cổng làng ở đầu ngõ làng quê Việt',
    hamlet: 'Nhà vườn Quảng Nam: mái ngói dài che hiên, cột gỗ kê đá, sân gạch phơi lúa, hàng rào chè tàu, cau và dừa',
    fieldhuts: 'Chòi canh lúa mái lá giữa đồng',
    animals: 'Trâu nước cày ruộng Cẩm Châu',
    ancestralhall: 'Nhà thờ tộc, nét đặc trưng của Quảng Nam',
    chuacau: 'Chùa Cầu do thương nhân Nhật dựng, biểu tượng Hội An',
    lanternstall: 'Đèn lồng lụa là nghề truyền thống Hội An',
    assemblyhall: 'Hội quán Phúc Kiến của người Hoa ở phố cổ',
    cafes: 'Cà phê vỉa hè ghế thấp',
    riverboats: 'Thuyền gỗ vẽ mắt trên sông Hoài',
    market: 'Chợ Hội An bên bờ sông',
    footbridge: 'Cầu đi bộ sang cồn An Hội treo đèn lồng',
    flowerlanterns: 'Thả hoa đăng trên sông Hoài',
    cornfields: 'Bãi bắp Cẩm Nam ven sông',
    cornstall: 'Chè bắp Cẩm Nam, món quê nổi tiếng',
  },
  route: {
    length: 5600, limit: 45,
    zones: [{ from: 0, limit: 45 }, { from: 2450, limit: 30 }, { from: 4780, limit: 40 }],
    blend: 110,
    segments: [
      {
        at: 0, id: 'coconut', name: 'Rừng dừa Bảy Mẫu', terrain: raised(sides(creek)), ground: WET_GREEN,
        plants: [
          ...[0, 1, 2].map((i) => ({ kind: `vn1_nypa${i}`, per100: 8, d: [12.5, 27], wet: true, y: 'water', scale: [0.7, 1.4], bias: 1 })),
          { kind: 'vn1_nypa1', per100: 4, d: [8.6, 10.5], wet: true, y: 'water', scale: [0.45, 0.75] },
          ...[0, 1].map((i) => ({ kind: `vn1_nypamid${i}`, per100: 8, d: [30, 68], wet: true, y: 'water', scale: [0.8, 1.55] })),
          { kind: 'vn1_nypafar', per100: 16, d: [70, 130], scale: [1, 1.6] },
          { kind: 'vn1_areca', per100: 2, d: [6, 9], scale: [0.85, 1.2] },
          { kind: 'grass', per100: 55, d: [4, 7], h: [0.25, 0.55], tint: '#b9d084' },
          { kind: 'grass', per100: 40, d: [7, 9.4], h: [0.6, 1.2], tint: '#8fae5a', wet: true },
          { kind: 'fern', per100: 16, d: [5, 11], h: [0.5, 1] },
        ],
      },
      {
        at: 1100, id: 'paddy', name: 'Đồng lúa Cẩm Châu', terrain: raised(sides(paddyField)),
        ground: {
          ...WET_GREEN,
          at: (s, d, y, ry) => (Math.abs(d) > 9 && y < ry - 1.5 ? RICE_GREEN[(terrain.hash(Math.floor(s / 22) * 3.1 + Math.floor(Math.abs(d) / 21) * 17 + (d > 0 ? 5 : 0)) * 3) | 0] : null),
        },
        plants: [
          { kind: 'vn1_rice', per100: 420, d: [9, 34], wet: true, y: 'water', scale: [1.25, 1.65], bias: 1 },
          { kind: 'vn1_rice', per100: 160, d: [34, 90], wet: true, y: 'water', scale: [1.2, 1.7], bias: 1 },
          { kind: 'vn1_bamboo0', per100: 2.2, d: [8, 14], wet: true, scale: [0.8, 1.1] },
          { kind: 'vn1_bamboo1', per100: 3, d: [65, 130], wet: true, scale: [0.9, 1.4] },
          { kind: 'vn1_areca', per100: 2, d: [70, 120], wet: true, scale: [0.9, 1.25] },
          { kind: 'broad', per100: 2.5, d: [110, 200], h: [6, 10], wet: true },
          { kind: 'grass', per100: 110, d: [4, 8], h: [0.25, 0.55], tint: '#c4d488' },
        ],
      },
      {
        at: 2450, id: 'oldtown', name: 'Đường Phan Chu Trinh, rìa phố cổ', ground: TOWN, pavement: 2.6, verge: 0,
        // the little canal under Chùa Cầu. The engine holds the ground near the road level and eases into
        // the profile over 7 m, so ask for a much deeper bed to get a steep bank just behind the pavement.
        terrain: (s, d, ry, level) => (d > 7 && Math.abs(s - CANAL) < 7 ? level - 16 : street(s, Math.abs(d), ry, level, Math.sign(d))),
        plants: [
          { kind: 'vn1_areca', per100: 2, d: [24, 46], scale: [0.9, 1.2] },
          { kind: 'broad', per100: 5, d: [26, 60], h: [6, 9] },
          { kind: 'broad', per100: 3, d: [62, 120], h: [7, 11] },
        ],
      },
      {
        at: 3900, id: 'riverside', name: 'Bờ sông Hoài', ground: TOWN, pavement: 2.6,
        terrain: sides(river({ from: 8, width: 78, depth: 2.6, bank: 0.8, far: 3 }), street),
        plants: [
          { kind: 'palm', every: 31, d: [6.6, 6.8], side: 'left', h: [5.5, 7], onPavement: true },
          { kind: 'broad', per100: 6, d: [26, 60], side: 'right', h: [6, 9] },
          { kind: 'broad', per100: 10, d: [112, 190], side: 'left', h: [7, 12] },
        ],
      },
      {
        at: BRIDGE_AT, id: 'bridge', name: 'Cầu Cẩm Nam', bridge: { rail: 'concrete', color: '#d8d2c4', pier: 30 }, pavement: 1,
        terrain: sides((s, a, ry, level) => (a < 108 ? level - 3.5 : level + 1.1)), ground: WET_GREEN,
        plants: [
          { kind: 'broad', per100: 8, d: [130, 220], h: [6, 10] },
          { kind: 'vn1_nypamid1', per100: 9, d: [88, 112], wet: true, y: 'water', scale: [0.8, 1.2] },
        ],
      },
      {
        at: 5250, id: 'camnam', name: 'Làng Cẩm Nam', terrain: sides(flat({ drop: 0.7 })), ground: WET_GREEN,
        plants: [
          { kind: 'vn1_bamboo0', per100: 5, d: [10, 40], scale: [0.8, 1.2] },
          { kind: 'vn1_banana', per100: 9, d: [7, 30], scale: [0.8, 1.2] },
          { kind: 'vn1_areca', per100: 5, d: [9, 50], scale: [0.85, 1.2] },
          { kind: 'vn1_corn', per100: 60, d: [30, 55], scale: [0.9, 1.2] },
          { kind: 'grass', per100: 90, d: [4, 12], h: [0.25, 0.6], tint: '#c4d488' },
        ],
      },
    ],
    events: [
      { at: 130, kind: 'villagegate', name: 'Cổng làng Cẩm Thanh', clear: [4, 16] },
      { at: 230, span: 40, kind: 'basketboats', name: 'Múa thúng chai' },
      { at: 420, kind: 'birds', name: 'Đàn cò trắng', params: { d: -26, count: 16, height: 9, size: 1.2 } },
      { at: 570, span: 90, kind: 'liftnets', name: 'Vó cá trên sông' },
      { at: 800, span: 40, kind: 'basketboats', name: 'Thúng chai trong lạch dừa' },
      { at: 960, span: 68, kind: 'hamlet', name: 'Xóm chài ven rừng dừa', clear: [[6, 34], [-34, -6]] },
      { at: 1240, span: 70, kind: 'fieldhuts', name: 'Chòi canh đồng' },
      { at: 1420, kind: 'birds', name: 'Cò bay trên đồng', params: { d: 34, count: 20, height: 7 } },
      { at: 1540, span: 68, kind: 'hamlet', name: 'Nhà giữa đồng', clear: [[6, 34], [-34, -6]] },
      { at: 1750, kind: 'animals', name: 'Đàn trâu', params: { species: 'water_buffalo', d: -26, count: 5 } },
      { at: 1900, span: 70, kind: 'fieldhuts', name: 'Chòi canh đồng' },
      { at: 2060, kind: 'birds', name: 'Đàn cò về tổ', params: { d: -40, count: 24, height: 16 } },
      { at: 2200, kind: 'ancestralhall', name: 'Nhà thờ tộc', clear: [8, 30] },
      { at: 2360, span: 68, kind: 'hamlet', name: 'Đầu phố', clear: [[6, 34], [-34, -6]] },
      { at: 2560, span: 24, kind: 'cafes', name: 'Cà phê vỉa hè' },
      { at: CANAL - 34, span: 58, kind: 'chuacau', name: 'Chùa Cầu', clear: [3, 40] },
      { at: 2990, span: 12, kind: 'lanternstall', name: 'Quầy đèn lồng' },
      { at: 3200, span: 14, kind: 'assemblyhall', name: 'Hội quán Phúc Kiến', clear: [3, 22] },
      { at: 3400, span: 24, kind: 'cafes', name: 'Cà phê phố Hội' },
      { at: 3580, span: 12, kind: 'lanternstall', name: 'Phố đèn lồng' },
      { at: 3760, span: 34, kind: 'market', name: 'Gánh hàng đầu chợ' },
      { at: 3960, span: 100, kind: 'riverboats', name: 'Thuyền trên sông Hoài' },
      { at: 4120, span: 36, kind: 'market', name: 'Chợ Hội An' },
      { at: 4300, kind: 'footbridge', name: 'Cầu An Hội', clear: [-12, -4] },
      { at: 4420, span: 130, kind: 'flowerlanterns', name: 'Hoa đăng trên sông' },
      { at: 4640, span: 100, kind: 'riverboats', name: 'Bến thuyền' },
      { at: 4860, span: 130, kind: 'flowerlanterns', name: 'Hoa đăng dưới chân cầu' },
      { at: 5050, span: 100, kind: 'riverboats', name: 'Thuyền chài Cẩm Nam' },
      { at: 5280, kind: 'cornstall', name: 'Chè bắp Cẩm Nam' },
      { at: 5340, span: 110, kind: 'cornfields', name: 'Bãi bắp', clear: [8, 24] },
      { at: 5520, kind: 'birds', name: 'Chim về chiều', params: { d: 30, count: 18, height: 12 } },
    ],
  },
  init,
}];
