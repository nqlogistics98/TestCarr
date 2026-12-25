// DESTINATION PACK: East and Southeast Asia. Great Wall (Mutianyu, autumn), the Li River at Yangshuo,
// Shanghai's Bund, Seoul in ginkgo season, the Andaman coast of Krabi, Bangkok, Bali and Singapore's
// Marina Bay. Every plant, building, craft, vehicle and sign below belongs to its own place; the reason
// for each set piece is recorded in that place's `authentic`.
import * as THREE from 'three';
import * as terrain from './terrain.js';

const { sides, flat, hills, coast, lake, river, terraces, clamp01, smooth, lerp, fbm, noise, ridged, hash, rng } = terrain;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const pick = (rnd, list) => list[(rnd() * list.length) | 0];
const rr = (rnd, a, b) => a + (b - a) * rnd();

/* ================================ shapes ================================ */
// a tapered round limb between two points, smoothly shaded
function limb(b, p0, p1, r0, r1, mat, seg = 6) {
  const dir = V().subVectors(p1, p0);
  if (dir.lengthSq() < 1e-6) return;
  dir.normalize();
  const u = Math.abs(dir.y) > 0.98 ? V(1, 0, 0) : V(0, 1, 0).cross(dir).normalize();
  const v = dir.clone().cross(u);
  const n = [], q0 = [], q1 = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    n.push(d); q0.push(p0.clone().addScaledVector(d, r0)); q1.push(p1.clone().addScaledVector(d, r1));
  }
  for (let i = 0; i < seg; i++) {
    b.tri(q0[i], q0[i + 1], q1[i + 1], mat, null, [n[i], n[i + 1], n[i + 1]]);
    b.tri(q0[i], q1[i + 1], q1[i], mat, null, [n[i], n[i + 1], n[i]]);
  }
}
// a chain of limbs through points, radius from r0 to r1
function tube(b, pts, r0, r1, mat, seg = 6) {
  for (let i = 0; i < pts.length - 1; i++) {
    limb(b, pts[i], pts[i + 1], lerp(r0, r1, i / (pts.length - 1)), lerp(r0, r1, (i + 1) / (pts.length - 1)), mat, seg);
  }
}
// a round or squashed ball
function ball(b, x, y, z, r, mat, { seg = 10, steps = 7, sy = 1 } = {}) {
  const profile = Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI;
    return [Math.max(0.001, Math.sin(a) * r), -Math.cos(a) * r * sy];
  });
  b.lathe(x, y, z, profile, mat, { seg });
}
// one double-sided triangle whose lighting follows the given normal (soft, volumetric foliage)
function card(b, p0, p1, p2, mat, n) {
  b.tri(p0, p1, p2, mat, null, [n, n, n]);
  b.tri(p0, p2, p1, mat, null, [n, n, n]);
}
// a cloud of leaves in an ellipsoid; `tones` = [top, middle, underside]
function leaves(b, rnd, cx, cy, cz, rx, ry, rz, count, size, tones, { droop = 0, shell = 0.5, flat: flatness = 0 } = {}) {
  for (let i = 0; i < count; i++) {
    const u = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - u * u), r = shell + (1 - shell) * Math.sqrt(rnd());
    const dx = q * Math.cos(a), dy = u, dz = q * Math.sin(a);
    const p = V(cx + dx * rx * r, cy + dy * ry * r, cz + dz * rz * r);
    const n = V(dx / rx, dy / ry + 0.6 / ry, dz / rz).normalize();
    const t = V(rnd() - 0.5, (rnd() - 0.5) * (1 - flatness) - droop, rnd() - 0.5).normalize().multiplyScalar(size);
    const s = V().crossVectors(t, n).normalize().multiplyScalar(size * 0.58);
    const tone = tones[Math.min(tones.length - 1, dy > 0.35 ? 0 : dy > -0.35 ? 1 : 2)];
    card(b, p.clone().addScaledVector(t, -0.55), p.clone().add(s), p.clone().addScaledVector(t, 0.55).add(s.multiplyScalar(-0.5)), tone, n);
  }
}

/* ================================ trees and plants ================================ */
// a broadleaf tree: forked trunk and crowns of leaves. far = the light model
function broadTree(b, rnd, { h = 8, r = 3.2, tones, trunk = 'bark#7a6a58', leaf = 0.42, density = 1, clumps = 6, squash = 0.72, far = false, fork = 0.4 } = {}) {
  const base = V(0, -0.2, 0), split = V((rnd() - 0.5) * 0.5, h * fork, (rnd() - 0.5) * 0.5);
  limb(b, base, split, r * 0.085 + 0.05, r * 0.06, trunk, far ? 4 : 7);
  const list = [];
  for (let i = 0; i < clumps; i++) {
    const a = (i / clumps) * TAU + rnd(), k = i === 0 ? 0 : 0.45 + rnd() * 0.4;
    const c = V(Math.cos(a) * r * k, h - r * squash * (i === 0 ? 0.75 : 1 + rnd() * 0.5), Math.sin(a) * r * k);
    list.push(c);
    if (!far) limb(b, split, c, r * 0.045, 0.03, trunk, 5);
  }
  for (const c of list) {
    const cr = r * (0.56 + rnd() * 0.24);
    leaves(b, rnd, c.x, c.y, c.z, cr, cr * squash, cr, Math.round((far ? 12 : 84) * density), leaf * (far ? 2.8 : 0.96) * (0.8 + r * 0.08), tones);
  }
}
// coconut palm (Cocos nucifera): a leaning ringed trunk, long pinnate fronds and clusters of nuts
function coconut(b, rnd, { h = 9, lean = 1.8, far = false } = {}) {
  const dirA = rnd() * TAU, out = V(Math.cos(dirA), 0, Math.sin(dirA));
  const at = (t) => out.clone().multiplyScalar(lean * t * t).setY(h * t - 0.2);
  const segs = far ? 3 : 7;
  for (let i = 0; i < segs; i++) {
    const r = lerp(0.2, 0.11, i / segs);
    limb(b, at(i / segs), at((i + 1) / segs), r, r - 0.012, i % 2 ? 'bark#9c8c72' : 'bark#8b7b64', far ? 4 : 7);
  }
  const top = at(1);
  if (!far) for (let i = 0; i < 6; i++) ball(b, top.x + (rnd() - 0.5) * 0.45, top.y - 0.22 - rnd() * 0.25, top.z + (rnd() - 0.5) * 0.45, 0.14, i % 3 ? 'paint#7c8a2a' : 'paint#a8862e', { seg: 7, steps: 4 });
  const fronds = far ? 8 : 15;
  for (let f = 0; f < fronds; f++) {
    const yaw = (f / fronds) * TAU + rnd() * 0.5, dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-dir.z, 0, dir.x);
    const lift = [1.5, 0.75, 0.1][f % 3] + rnd() * 0.3, len = 3.6 + rnd() * 1.1;
    const rib = (t) => top.clone().addScaledVector(dir, len * t).add(V(0, lift * Math.sin(t * 2.1) - 1.9 * t * t, 0));
    const tone = f % 4 === 0 ? 'leaf#94ab38' : f % 2 ? 'leaf#4f7a22' : 'leaf#66902c';
    if (far) {
      for (const s of [-1, 1]) card(b, rib(0.05), rib(0.5).addScaledVector(side, s * 0.75), rib(1), tone, V(dir.x * 0.3, 1, dir.z * 0.3).normalize());
      continue;
    }
    for (let i = 0; i < 4; i++) b.beam(rib(i / 4), rib((i + 1) / 4), 0.055 - i * 0.01, 'leaf#8c9a3a');
    for (let i = 1; i < 13; i++) {
      const t = i / 13, p = rib(t), q = rib(t + 0.075), l = 1.15 * Math.sin(Math.PI * (0.16 + t * 0.72));
      for (const s of [-1, 1]) {
        const tip = p.clone().addScaledVector(side, s * l * 0.82).addScaledVector(dir, l * 0.5).add(V(0, -l * 0.42, 0));
        card(b, p, q, tip, tone, V(side.x * s * 0.35, 0.93, side.z * s * 0.35).normalize());
      }
    }
  }
}
// banana plant with torn, broad leaves
function banana(b, rnd, { h = 2.2 } = {}) {
  b.cyl(0, -0.1, 0, 0.15, 0.09, h, 'leaf#7d8a45', { seg: 7 });
  for (let f = 0; f < 9; f++) {
    const yaw = f * 2.4 + rnd(), dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-dir.z, 0, dir.x);
    const rise = 0.7 + rnd() * 1.3, len = 1.7 + rnd() * 0.8;
    const rib = (t) => dir.clone().multiplyScalar(len * t).setY(h - 0.15 + rise * Math.sin(t * 2.1) - t * t * 0.45);
    const half = (t) => 0.36 * Math.sin(Math.PI * clamp01(0.08 + t * 0.9));
    const m = rnd() < 0.7 ? 'leaf#3f7020' : 'leaf#5a8a2a', n = V(dir.x * 0.7, 0.6, dir.z * 0.7).normalize();
    for (let i = 0; i < 5; i++) b.beam(rib(i / 5), rib((i + 1) / 5), 0.05 - i * 0.007, 'leaf#8aa03c');
    for (let i = 0; i < 5; i++) {
      for (const s of [-1, 1]) {
        const a = rib(i / 5), c = rib((i + 1) / 5);
        card(b, a, c, a.clone().addScaledVector(side, s * half(i / 5)).add(V(0, -0.22, 0)), m, n);
        card(b, c, c.clone().addScaledVector(side, s * half((i + 1) / 5)).add(V(0, -0.24, 0)), a.clone().addScaledVector(side, s * half(i / 5)).add(V(0, -0.22, 0)), m, n);
      }
    }
  }
}
// a clump of clumping bamboo: arching canes feathered with narrow leaves
function bambooClump(b, rnd, { h = 8, canes = 14, spread = 2.6, far = false, tones = ['leaf#9ab83c', 'leaf#74982e', 'leaf#4f7428'] } = {}) {
  for (let c = 0; c < (far ? 7 : canes); c++) {
    const a = rnd() * TAU, base = V(Math.cos(a) * rnd() * 0.7, -0.1, Math.sin(a) * rnd() * 0.7);
    const hh = h * (0.65 + rnd() * 0.45), out = spread * (0.35 + rnd() * 0.75);
    const at = (t) => V(base.x + Math.cos(a) * out * t * t * t, hh * (t - 0.2 * t * t * t * t), base.z + Math.sin(a) * out * t * t * t);
    const segs = far ? 2 : 5;
    for (let i = 0; i < segs; i++) b.beam(at(i / segs), at((i + 1) / segs), 0.09 - i * 0.012, i % 2 ? 'leaf#a3a24c' : 'leaf#8d9440');
    for (let k = 0; k < (far ? 3 : 6); k++) {
      const p = at(0.45 + (k / (far ? 3 : 6)) * 0.55);
      leaves(b, rnd, p.x, p.y, p.z, 0.75, 0.5, 0.75, far ? 3 : 11, far ? 0.95 : 0.46, tones, { droop: 0.55, shell: 0.2 });
    }
  }
}
// weeping willow: a short trunk under curtains of hanging shoots
function willow(b, rnd, { far = false } = {}) {
  limb(b, V(0, -0.2, 0), V(0.2, 2.6, 0.1), 0.34, 0.24, 'bark#6f6254', far ? 4 : 8);
  const crown = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rnd(), c = V(Math.cos(a) * (1 + rnd() * 1.2), 4.8 + rnd() * 1.5, Math.sin(a) * (1 + rnd() * 1.2));
    crown.push(c);
    if (!far) limb(b, V(0.2, 2.6, 0.1), c, 0.14, 0.05, 'bark#6f6254', 5);
  }
  for (const c of crown) {
    leaves(b, rnd, c.x, c.y, c.z, 1.5, 0.9, 1.5, far ? 10 : 34, far ? 0.8 : 0.34, ['leaf#b4c65a', 'leaf#93ab46', 'leaf#728a38']);
    for (let k = 0; k < (far ? 5 : 16); k++) {
      const p = c.clone().add(V((rnd() - 0.5) * 3, rnd() * 0.5 - 0.4, (rnd() - 0.5) * 3)), len = 1.6 + rnd() * 2.2;
      const n = V(p.x, 0.6, p.z).normalize(), tone = rnd() < 0.5 ? 'leaf#a6bc50' : 'leaf#84a03e';
      for (let j = 0; j < (far ? 1 : 3); j++) {
        const q = p.clone().add(V((rnd() - 0.5) * 0.2, -len * (far ? 1 : 0.34), (rnd() - 0.5) * 0.2));
        card(b, p.clone().add(V(0.07, 0, 0)), q, p.clone().add(V(-0.07, 0, 0.02)), tone, n);
        p.copy(q);
      }
    }
  }
}
// a ragged pine with flat layered pads (Chinese red pine, Pinus tabuliformis; Korean red pine)
function flatPine(b, rnd, { h = 8, far = false, bark = 'bark#8a6248' } = {}) {
  const pts = [V(0, -0.2, 0)];
  for (let i = 1; i <= 4; i++) pts.push(V((rnd() - 0.5) * 0.9, (h * i) / 4.4, (rnd() - 0.5) * 0.9));
  tube(b, pts, 0.22, 0.08, bark, far ? 4 : 7);
  for (let i = 0; i < 6; i++) {
    const t = 0.5 + (i / 6) * 0.55, base = pts[Math.min(4, Math.floor(t * 4))], a = i * 2.3 + rnd(), r = (1.1 - t) * 3 + 0.9;
    const c = V(base.x + Math.cos(a) * r * 0.75, h * t + rnd() * 0.4, base.z + Math.sin(a) * r * 0.75);
    if (!far) limb(b, V(base.x, c.y - 0.5, base.z), c, 0.07, 0.03, bark, 4);
    leaves(b, rnd, c.x, c.y, c.z, r, 0.42, r, far ? 12 : 62, far ? 0.9 : 0.4, ['leaf#4e7036', 'leaf#38582c', 'leaf#263f22'], { flat: 0.6 });
  }
}
// rough grass or herbs; pale seed heads optional
function tuft(b, rnd, { h = 0.45, n = 18, r = 0.5, tones = ['leaf#a3b14a', 'leaf#7e9438'], heads } = {}) {
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * r * 2, z = (rnd() - 0.5) * r * 2, k = h * (0.6 + rnd() * 0.7);
    const tip = V(x + (rnd() - 0.5) * k * 0.7, k, z + (rnd() - 0.5) * k * 0.7);
    card(b, V(x - 0.03, -0.05, z), V(x + 0.03, -0.05, z), tip, pick(rnd, tones), V(0, 1, 0));
    if (heads && i % 3 === 0) card(b, tip, tip.clone().add(V(0.05, 0.16, 0)), tip.clone().add(V(-0.04, 0.1, 0.03)), heads, V(0, 1, 0));
  }
}
// a flowering or leafy bush
function shrub(b, rnd, { r = 0.8, tones, bloom, n = 110, leaf = 0.2 } = {}) {
  leaves(b, rnd, 0, r * 0.62, 0, r, r * 0.75, r, n, leaf, tones, { shell: 0.35 });
  if (bloom) leaves(b, rnd, 0, r * 0.72, 0, r * 1.04, r * 0.78, r * 1.04, Math.round(n * 0.4), leaf * 0.62, [bloom, bloom, bloom], { shell: 0.95 });
}
// lotus leaves and flowers floating and standing in a pond
function lotus(b, rnd, { flowers = 3, n = 11, r = 1.6 } = {}) {
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * r * 2, z = (rnd() - 0.5) * r * 2, rad = 0.24 + rnd() * 0.24, y = i % 3 ? 0.02 : 0.25 + rnd() * 0.35;
    const tone = pick(rnd, ['leaf#4f8a3c', 'leaf#6aa044', 'leaf#85a840']);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU, c = ((k + 1) / 9) * TAU;
      card(b, V(x, y, z), V(x + Math.cos(a) * rad, y + 0.06, z + Math.sin(a) * rad), V(x + Math.cos(c) * rad, y + 0.06, z + Math.sin(c) * rad), tone, V(0, 1, 0));
    }
    if (y > 0.1) b.beam(V(x, -0.3, z), V(x, y, z), 0.025, 'leaf#5a7a34');
  }
  for (let i = 0; i < flowers; i++) {
    const x = (rnd() - 0.5) * r * 1.6, z = (rnd() - 0.5) * r * 1.6, y = 0.35 + rnd() * 0.3;
    b.beam(V(x, -0.3, z), V(x, y, z), 0.022, 'leaf#5a7a34');
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU, out = k % 2 ? 0.17 : 0.1;
      card(b, V(x + Math.cos(a - 0.3) * 0.03, y, z + Math.sin(a - 0.3) * 0.03), V(x + Math.cos(a + 0.3) * 0.03, y, z + Math.sin(a + 0.3) * 0.03),
        V(x + Math.cos(a) * out, y + (k % 2 ? 0.12 : 0.19), z + Math.sin(a) * out), k % 2 ? 'fabric#f4a0c0' : 'fabric#fbd0e0', V(Math.cos(a), 0.8, Math.sin(a)).normalize());
    }
    ball(b, x, y + 0.05, z, 0.04, 'paint#e8c84a', { seg: 6, steps: 3 });
  }
}
// frangipani (Plumeria): blunt candelabra branches tipped with leaf rosettes and white-yellow flowers
function frangipani(b, rnd) {
  const branch = (p, d, len, r, depth) => {
    const q = p.clone().addScaledVector(d, len);
    limb(b, p, q, r, r * 0.8, 'bark#a89c8a', 6);
    if (depth === 0) {
      leaves(b, rnd, q.x, q.y + 0.15, q.z, 0.55, 0.3, 0.55, 26, 0.34, ['leaf#6f9a3a', 'leaf#4f7a2c', 'leaf#3c6024'], { shell: 0.3 });
      leaves(b, rnd, q.x, q.y + 0.42, q.z, 0.3, 0.14, 0.3, 14, 0.12, ['fabric#fff6dc', 'fabric#fde9a4', 'fabric#fff6dc'], { shell: 0.2 });
      return;
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + rnd() * 1.5;
      branch(q, d.clone().multiplyScalar(0.6).add(V(Math.cos(a) * 0.75, 0.5, Math.sin(a) * 0.75)).normalize(), len * 0.78, r * 0.72, depth - 1);
    }
  };
  branch(V(0, -0.2, 0), V(0, 1, 0), 1.3, 0.2, 2);
}

/* ================================ people and animals ================================ */
const SKIN = ['#c6946a', '#b07c54', '#d8ac80', '#9a6a46'];
// A person about 1.7 m tall facing +z. pose: stand walk sit crouch bend
function person(b, rnd, x, y, z, o = {}, ry = 0) {
  b.at(x, y, z, ry, () => {
    const skin = `paint${o.skin || pick(rnd, SKIN)}`, top = `fabric${o.top || pick(rnd, ['#d8d4c8', '#3d5a80', '#8a3a32', '#2f3a30', '#c4a35a', '#1f2733', '#e8e4da', '#6a7f8f'])}`;
    const legs = `fabric${o.legs || pick(rnd, ['#26282e', '#3a4050', '#4a4238', '#1c1e22'])}`, hair = `paint${o.hair || '#16110e'}`;
    const k = o.k || 1, pose = o.pose || 'stand';
    let hip = 0.9 * k, lean = 0;
    if (pose === 'sit') hip = 0.5 * k; else if (pose === 'crouch') hip = 0.42 * k; else if (pose === 'bend') lean = 0.5;
    for (const s of [-1, 1]) {
      const h = V(s * 0.095, hip, 0);
      let knee, foot;
      if (pose === 'sit') { knee = V(s * 0.12, hip + 0.02, 0.4 * k); foot = V(s * 0.13, 0.06, 0.45 * k); }
      else if (pose === 'crouch') { knee = V(s * 0.16, 0.5 * k, 0.3 * k); foot = V(s * 0.14, 0.05, 0.06); }
      else if (pose === 'walk') { knee = V(s * 0.1, 0.48 * k, s * 0.14); foot = V(s * 0.11, 0.05, s * 0.3 - 0.04); }
      else { knee = V(s * 0.1, 0.48 * k, 0.01); foot = V(s * 0.11, 0.05, 0); }
      limb(b, h, knee, 0.085, 0.062, legs, 6);
      limb(b, knee, foot, 0.06, 0.042, o.bare ? skin : legs, 6);
      b.box(foot.x - 0.055, foot.y - 0.05, foot.z - 0.07, foot.x + 0.055, foot.y + 0.03, foot.z + 0.15, 'paint#241d18');
    }
    const chest = V(0, hip + 0.52 * k * Math.cos(lean), 0.52 * k * Math.sin(lean)), neck = chest.clone().add(V(0, 0.08 * Math.cos(lean), 0.08 * Math.sin(lean)));
    limb(b, V(0, hip - 0.03, 0), V(0, hip + 0.22 * k, chest.z * 0.35), 0.15, 0.13, o.skirt ? `fabric${o.skirt}` : top, 8);
    limb(b, V(0, hip + 0.22 * k, chest.z * 0.35), chest, 0.13, 0.19, top, 8);
    limb(b, chest, neck, 0.19, 0.055, top, 8);
    if (o.skirt) limb(b, V(0, hip + 0.06, 0), V(0, o.long ? 0.12 : 0.45 * k, pose === 'walk' ? 0.02 : 0), 0.155, o.long ? 0.22 : 0.2, `fabric${o.skirt}`, 9);
    if (o.sash) limb(b, V(0, hip - 0.02, 0), V(0, hip + 0.1, chest.z * 0.15), 0.163, 0.155, `fabric${o.sash}`, 9);
    const head = neck.clone().add(V(0, 0.14, 0.01));
    ball(b, head.x, head.y, head.z, 0.105, skin, { seg: 9, steps: 6, sy: 1.14 });
    ball(b, head.x, head.y + 0.035, head.z - 0.022, 0.112, hair, { seg: 9, steps: 6, sy: 1 });
    if (o.bun) ball(b, head.x, head.y + 0.02, head.z - 0.13, 0.065, hair, { seg: 7, steps: 4 });
    for (const s of [-1, 1]) {
      const sh = V(s * 0.2, chest.y - 0.02, chest.z);
      let el, hand;
      const arms = o.arms || (pose === 'sit' ? 'lap' : 'down');
      if (arms === 'hold') { el = sh.clone().add(V(s * 0.05, -0.27, 0.1)); hand = V(s * 0.09, el.y + 0.02, el.z + 0.26); }
      else if (arms === 'up') { el = sh.clone().add(V(s * 0.2, 0.12, 0.05)); hand = el.clone().add(V(s * 0.02, 0.3, 0.02)); }
      else if (arms === 'head') { el = sh.clone().add(V(s * 0.2, 0.05, 0.05)); hand = V(s * 0.14, head.y + 0.2, head.z); }
      else if (arms === 'lap') { el = sh.clone().add(V(s * 0.06, -0.27, 0.08)); hand = V(s * 0.1, hip + 0.1, 0.27); }
      else if (arms === 'out') { el = sh.clone().add(V(s * 0.1, -0.12, 0.25)); hand = el.clone().add(V(-s * 0.06, 0.05, 0.26)); }
      else { el = sh.clone().add(V(s * 0.07, -0.29, pose === 'walk' ? -s * 0.08 : 0.01)); hand = el.clone().add(V(s * 0.01, -0.26, pose === 'walk' ? -s * 0.1 : 0.04)); }
      limb(b, sh, el, 0.055, 0.042, top, 5);
      limb(b, el, hand, 0.038, 0.03, o.sleeves ? top : skin, 5);
      ball(b, hand.x, hand.y, hand.z, 0.038, skin, { seg: 6, steps: 3 });
    }
    if (o.hat === 'cone') b.lathe(head.x, head.y + 0.05, head.z, [[0.32, 0], [0.02, 0.17]], `thatch${o.hatColor || '#d8c48a'}`, { seg: 14, flat: true });
    else if (o.hat === 'brim') { b.lathe(head.x, head.y + 0.07, head.z, [[0.23, 0], [0.12, 0.015], [0.11, 0.1], [0.02, 0.12]], `fabric${o.hatColor || '#d9c9a2'}`, { seg: 11 }); }
    else if (o.hat === 'cap') b.dome(head.x, head.y + 0.05, head.z, 0.12, `fabric${o.hatColor || '#8a2a24'}`, { seg: 9, steps: 3, h: 0.09 });
    else if (o.hat === 'band') b.lathe(head.x, head.y + 0.045, head.z, [[0.116, 0], [0.112, 0.055], [0.05, 0.095]], `fabric${o.hatColor || '#f4f2ea'}`, { seg: 10 });
    o.extra?.(b, { head, hip, chest });
  });
}
function quadruped(b, { len, h, girth, coat, leg = coat, neck = 0.5, head = 0.24, horns, tail = true }) {
  limb(b, V(0, h, -len / 2), V(0, h + girth * 0.08, 0), girth * 0.82, girth, coat, 9);
  limb(b, V(0, h + girth * 0.08, 0), V(0, h + girth * 0.12, len / 2), girth, girth * 0.78, coat, 9);
  ball(b, 0, h, -len / 2, girth * 0.82, coat, { seg: 9, steps: 5 });
  ball(b, 0, h + girth * 0.12, len / 2, girth * 0.78, coat, { seg: 9, steps: 5 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const p = V(x * girth * 0.55, h - girth * 0.3, z * len * 0.42);
    limb(b, p, V(p.x, h * 0.45, p.z + z * 0.04), girth * 0.3, girth * 0.17, coat, 6);
    limb(b, V(p.x, h * 0.45, p.z + z * 0.04), V(p.x, 0, p.z), girth * 0.17, girth * 0.14, leg, 6);
  }
  const n = V(0, h + neck * 0.55, len / 2 + neck * 0.8);
  limb(b, V(0, h + girth * 0.3, len / 2), n, girth * 0.5, head * 0.6, coat, 7);
  limb(b, n, n.clone().add(V(0, -head * 0.5, head * 1.7)), head * 0.7, head * 0.4, coat, 7);
  ball(b, n.x, n.y, n.z, head * 0.7, coat, { seg: 7, steps: 4 });
  for (const s of [-1, 1]) card(b, n.clone().add(V(s * head * 0.5, head * 0.4, 0)), n.clone().add(V(s * head * 1.5, head * 0.55, -0.05)), n.clone().add(V(s * head * 0.6, head * 0.05, 0)), coat, V(s, 0.5, 0).normalize());
  horns?.(b, n);
  if (tail) limb(b, V(0, h + girth * 0.3, -len / 2 - girth * 0.6), V(0, h * 0.55, -len / 2 - girth * 0.95), girth * 0.09, girth * 0.05, coat, 4);
}
// swamp water buffalo with its wide, swept-back horns
function buffalo(b) {
  quadruped(b, {
    len: 1.5, h: 1.05, girth: 0.46, coat: 'paint#46423f', leg: 'paint#6a6258', neck: 0.35, head: 0.22,
    horns: (bb, n) => { for (const s of [-1, 1]) tube(bb, [n.clone().add(V(s * 0.12, 0.14, 0)), n.clone().add(V(s * 0.45, 0.2, -0.05)), n.clone().add(V(s * 0.62, 0.34, -0.25)), n.clone().add(V(s * 0.55, 0.44, -0.45))], 0.055, 0.012, 'paint#bcae8c', 5); },
  });
}
function goat(b, coat = 'paint#e4dccb') {
  quadruped(b, { len: 0.7, h: 0.55, girth: 0.2, coat, leg: coat, neck: 0.3, head: 0.11, horns: (bb, n) => { for (const s of [-1, 1]) tube(bb, [n.clone().add(V(s * 0.05, 0.08, 0)), n.clone().add(V(s * 0.09, 0.24, -0.06)), n.clone().add(V(s * 0.11, 0.3, -0.16))], 0.025, 0.006, 'paint#77684e', 4); } });
}
// long-tailed macaque sitting
function macaque(b, rnd) {
  const fur = 'fabric#8a7a62', face = 'paint#c9a689';
  limb(b, V(0, 0.14, -0.04), V(0, 0.46, 0.03), 0.15, 0.1, fur, 8);
  ball(b, 0, 0.16, -0.04, 0.15, fur, { seg: 8, steps: 5 });
  ball(b, 0, 0.58, 0.07, 0.085, fur, { seg: 9, steps: 5 });
  ball(b, 0, 0.565, 0.125, 0.052, face, { seg: 8, steps: 4 });
  for (const s of [-1, 1]) {
    ball(b, s * 0.085, 0.6, 0.06, 0.025, face, { seg: 5, steps: 3 });
    tube(b, [V(s * 0.1, 0.42, 0.04), V(s * 0.15, 0.24, 0.12), V(s * 0.08, 0.12, 0.2)], 0.045, 0.025, fur, 5);
    tube(b, [V(s * 0.1, 0.14, -0.02), V(s * 0.17, 0.27, 0.14), V(s * 0.13, 0.03, 0.17)], 0.06, 0.03, fur, 5);
  }
  tube(b, [V(0, 0.1, -0.17), V(0.05, 0.03, -0.36), V(0.22, 0.02, -0.46), V(0.34, 0.03, -0.36 + rnd() * 0.1)], 0.035, 0.014, fur, 5);
}
function duck(b) {
  const body = 'fabric#d9ccb0';
  limb(b, V(0, 0.16, -0.14), V(0, 0.19, 0.12), 0.07, 0.11, body, 7);
  ball(b, 0, 0.16, -0.14, 0.07, body, { seg: 7, steps: 4 });
  limb(b, V(0, 0.22, 0.14), V(0, 0.42, 0.2), 0.05, 0.035, body, 6);
  ball(b, 0, 0.45, 0.22, 0.055, body, { seg: 7, steps: 4 });
  limb(b, V(0, 0.44, 0.26), V(0, 0.42, 0.34), 0.028, 0.012, 'paint#d98a24', 5);
  for (const s of [-1, 1]) b.beam(V(s * 0.04, 0.12, 0), V(s * 0.05, 0, 0.02), 0.022, 'paint#d98a24');
}

/* ================================ vehicles (front = -z, like car.js) ================================ */
function wheelAt(b, x, z, r, { w = 0.09, rim = 'metal#b9bcc2' } = {}) {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c = ((i + 1) / n) * TAU;
    b.beam(V(x, r + Math.sin(a) * (r - w / 2), z + Math.cos(a) * (r - w / 2)), V(x, r + Math.sin(c) * (r - w / 2), z + Math.cos(c) * (r - w / 2)), w, 'paint#141416');
    if (i % 2 === 0) b.beam(V(x, r, z), V(x, r + Math.sin(a) * (r - w), z + Math.cos(a) * (r - w)), 0.022, rim);
  }
  b.beam(V(x - w * 0.6, r, z), V(x + w * 0.6, r, z), 0.07, rim);
}
// a small motorbike or e-bike with its rider; box = delivery box colour, load = fn
function scooterBike(b, rnd, { body = '#8a1f24', box: crate, rider = {}, load, electric = false } = {}) {
  const paint = `paint${body}`;
  wheelAt(b, 0, -0.64, 0.29, { w: 0.11 }); wheelAt(b, 0, 0.62, 0.29, { w: 0.13 });
  tube(b, [V(0, 0.3, -0.64), V(0, 0.72, -0.5), V(0, 1.02, -0.42)], 0.04, 0.05, 'metal#44474d', 6);
  limb(b, V(0, 0.45, -0.52), V(0, 0.82, -0.42), 0.14, 0.1, paint, 8);
  b.box(-0.17, 0.3, -0.42, 0.17, 0.42, 0.12, 'metal#33353a');
  limb(b, V(0, 0.55, 0.05), V(0, 0.62, 0.66), 0.19, 0.12, paint, 9);
  b.box(-0.15, 0.74, -0.05, 0.15, 0.83, 0.56, 'fabric#1b1b1e');
  b.beam(V(-0.34, 1.05, -0.4), V(0.34, 1.05, -0.4), 0.035, 'metal#22242a');
  b.box(-0.09, 0.93, -0.55, 0.09, 1.04, -0.47, { l: 'glass', c: '#fff6d8', glow: 1.6 });
  b.box(-0.06, 0.62, 0.74, 0.06, 0.7, 0.78, { l: 'paint', c: '#c2221a', glow: 1.2 });
  if (crate) {
    b.box(-0.3, 0.86, 0.32, 0.3, 1.42, 0.86, `paint${crate}`, { bottom: true });
    b.box(-0.305, 1.12, 0.315, 0.305, 1.18, 0.865, 'paint#e8e6e0');
  }
  load?.(b);
  if (rider) {
    const top = `fabric${rider.top || '#2c3648'}`, legs = `fabric${rider.legs || '#23252b'}`, skin = `paint${rider.skin || pick(rnd, SKIN)}`;
    for (const s of [-1, 1]) {
      limb(b, V(s * 0.11, 0.9, 0.12), V(s * 0.16, 0.86, -0.26), 0.085, 0.06, legs, 6);
      limb(b, V(s * 0.16, 0.86, -0.26), V(s * 0.16, 0.42, -0.32), 0.058, 0.04, legs, 6);
      limb(b, V(s * 0.2, 1.4, 0.03), V(s * 0.3, 1.15, -0.14), 0.055, 0.042, top, 5);
      limb(b, V(s * 0.3, 1.15, -0.14), V(s * 0.27, 1.07, -0.4), 0.038, 0.03, rider.bare ? skin : top, 5);
    }
    limb(b, V(0, 0.88, 0.14), V(0, 1.42, 0.02), 0.15, 0.18, top, 8);
    limb(b, V(0, 1.42, 0.02), V(0, 1.52, 0), 0.18, 0.05, top, 8);
    ball(b, 0, 1.66, -0.03, 0.11, skin, { seg: 9, steps: 5 });
    ball(b, 0, 1.69, -0.02, 0.14, `paint${rider.helmet || '#20262e'}`, { seg: 11, steps: 6, sy: 0.9 });
  }
  if (electric) b.box(-0.16, 0.44, 0.1, 0.16, 0.52, 0.55, 'paint#2a2d33');
}

/* ================================ boats (bow towards +x) ================================ */
function smallBoat(b, { len = 7, beam = 1.5, wood = '#7a4a2c', rim = '#c9a46a', canopy, depth = 0.55, sheer = 0.55 } = {}) {
  b.hull(0, 0, 0, len, beam, depth, `wood${wood}`, { sheer, rim: `paint${rim}` });
  if (canopy) {
    for (const x of [-len * 0.18, len * 0.16]) for (const z of [-beam * 0.36, beam * 0.36]) b.beam(V(x, depth * 0.7, z), V(x, depth + 1.25, z), 0.06, 'wood#6a4a30');
    b.gable(-len * 0.01, depth + 1.25, 0, len * 0.42, beam * 0.86, 0.28, canopy, { over: 0.1, ridge: false });
  }
}

/* ================================ street furniture ================================ */
function stallFrame(b, rnd, { w = 2.3, d = 1.3, cloth = '#c23a2a', goods = ['#e8a020', '#d9481c', '#7a9a28'], lamp = true, board } = {}) {
  for (const [x, z] of [[-w / 2 + 0.1, -d / 2 + 0.1], [w / 2 - 0.1, -d / 2 + 0.1], [-w / 2 + 0.1, d / 2 - 0.1], [w / 2 - 0.1, d / 2 - 0.1]]) b.beam(V(x, 0, z), V(x, 0.8, z), 0.07, 'wood#6a4a30');
  b.box(-w / 2, 0.8, -d / 2, w / 2, 0.9, d / 2, 'wood#94704a', { bottom: true });
  b.box(-w / 2, 0.2, d / 2 - 0.06, w / 2, 0.78, d / 2 - 0.02, `fabric${cloth}`);
  for (let i = 0; i < Math.floor(w / 0.45); i++) {
    const x = -w / 2 + 0.3 + i * 0.45, c = pick(rnd, goods);
    b.cyl(x, 0.9, 0.12, 0.18, 0.22, 0.13, 'thatch#b8965a', { seg: 9, cap: false });
    for (let k = 0; k < 8; k++) ball(b, x + (rnd() - 0.5) * 0.28, 1.04 + rnd() * 0.07, 0.12 + (rnd() - 0.5) * 0.3, 0.07, `paint${c}`, { seg: 6, steps: 3 });
  }
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) b.beam(V(x, 0.8, -d / 2 + 0.08), V(x, 2.25, -d / 2 + 0.08), 0.06, 'metal#8a8a86');
  b.quad(V(-w / 2 - 0.15, 2.05, d / 2 + 0.35), V(w / 2 + 0.15, 2.05, d / 2 + 0.35), V(w / 2 + 0.15, 2.45, -d / 2), V(-w / 2 - 0.15, 2.45, -d / 2), `fabric${cloth}`, { double: true });
  b.quad(V(-w / 2 - 0.15, 1.85, d / 2 + 0.36), V(w / 2 + 0.15, 1.85, d / 2 + 0.36), V(w / 2 + 0.15, 2.06, d / 2 + 0.36), V(-w / 2 - 0.15, 2.06, d / 2 + 0.36), `fabric${cloth}`, { double: true });
  if (lamp) ball(b, 0, 1.92, 0.25, 0.1, { l: 'paint', c: '#ffe2a8', glow: 2.2 }, { seg: 7, steps: 4 });
  if (board) b.sign(board, 0, 2.62, -0.3, { width: Math.min(w, board.w) });
}
function bench(b, wood = 'wood#8a6038') {
  b.box(-0.8, 0.4, -0.22, 0.8, 0.46, 0.22, wood, { bottom: true });
  b.box(-0.8, 0.62, -0.26, 0.8, 0.9, -0.21, wood, { bottom: true });
  for (const x of [-0.7, 0.7]) b.box(x - 0.04, 0, -0.2, x + 0.04, 0.4, 0.18, 'metal#3a3c40').beam(V(x, 0.4, -0.22), V(x, 0.9, -0.25), 0.05, 'metal#3a3c40');
}
function rail(b, x0, x1, z, { h = 1.05, mat = 'metal#3a4048', gap = 1.6, y = 0 } = {}) {
  for (let x = x0; x <= x1 + 1e-3; x += gap) b.beam(V(x, y - 0.3, z), V(x, y + h, z), 0.07, mat);
  b.beam(V(x0, y + h, z), V(x1, y + h, z), 0.08, mat);
  b.beam(V(x0, y + h * 0.55, z), V(x1, y + h * 0.55, z), 0.045, mat);
}

/* ================================ roofs ================================ */
// curved East Asian roof with upturned corners, ridge-end ornaments and a row of rafter ends
function eastRoof(b, x, y, z, w, d, rise, { tile = 'darktile#8c8a84', over = 0.9, lift = 0.55, sag = 0.22, under = 'wood#5a2018', rafters = 'wood#7a2a1c', ends = true, gap = 0.55, seg } = {}) {
  b.hip(x, y, z, w, d, rise, tile, { over, lift, sag, under, seg });
  const rl = Math.max(0, (w - d) / 2) + 0.01;
  if (ends) for (const s of [-1, 1]) {
    const e = V(x + s * rl, y + rise + 0.1, z);
    tube(b, [e, e.clone().add(V(s * 0.28, 0.14, 0)), e.clone().add(V(s * 0.34, 0.42, 0)), e.clone().add(V(s * 0.18, 0.55, 0))], 0.15, 0.05, tile, 5);
  }
  if (rafters) {
    const eave = y - Math.min(0.35, over * 0.5);
    for (let q = -w / 2 - over * 0.45; q <= w / 2 + over * 0.45; q += gap) {
      for (const s of [-1, 1]) b.beam(V(x + q, y + 0.02, z + s * (d / 2 - 0.1)), V(x + q, eave + 0.02, z + s * (d / 2 + over * 0.82)), 0.09, rafters);
    }
  }
}
// tiers of interlocking brackets (dougong / gongpo) under an eave along x
function brackets(b, x0, x1, y, z, { step = 0.9, wood = 'wood#2f5a6a', cap = 'wood#c9a23a' } = {}) {
  for (let x = x0; x <= x1 + 1e-3; x += step) {
    for (let k = 0; k < 3; k++) {
      const s = 0.14 + k * 0.13;
      b.box(x - s, y + k * 0.17, z - 0.08, x + s, y + k * 0.17 + 0.1, z + 0.08 + k * 0.14, k % 2 ? cap : wood, { bottom: true });
    }
  }
}

/* ================================ far and near rock ================================ */
// A limestone tower: steep, bumpy, forested wherever anything can root, with pale bare cliffs.
// tones in soft patches, never one-per-quad checkers
const patchTone = (list, p, k, o) => list[Math.min(list.length - 1, (clamp01((noise(p.x * k + p.z * k * 0.6 + o, p.y * k + p.z * k * 0.4) - 0.5) * 2.1 + 0.5) * list.length) | 0)];
function karst(b, rnd, { r = 34, h = 80, seg = 34, rings = 18, tufts = 260, blunt = 0.62, lean = 0.12, veg = ['#46682c', '#4f7430', '#3f5f28', '#587a32'], rock = ['#a8aa9e', '#959a8e', '#bab8a8', '#868c80'], tuft = 1 } = {}) {
  const sx = rnd() * 90, sz = rnd() * 90, la = rnd() * TAU;
  const grid = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const prof = Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), blunt) * (1 - 0.12 * t) + 0.02 * (1 - t);
    const row = [];
    for (let i = 0; i < seg; i++) {
      const a = ((i + (j && j < rings ? (hash(i * 7.3 + j * 13.1 + sx) - 0.5) * 0.7 : 0)) / seg) * TAU, cx = Math.cos(a), cz = Math.sin(a);
      const n = fbm(sx + cx * 2.1 + t * 1.3, sz + cz * 2.1) * 0.34 + fbm(sz + cx * 5.5 + t * 6, sx + cz * 5.5) * 0.2 + (hash(i * 3.7 + j * 9.9 + sz) - 0.5) * 0.07;
      const rad = r * prof * (1 + n * (1 - t * 0.5));
      const off = lean * h * t * t;
      row.push(V(cx * rad + Math.cos(la) * off, -4 + (h + 4) * t * (1 + 0.06 * fbm(sx + cx * 3, sz + cz * 3) * t), cz * rad + Math.sin(la) * off));
    }
    grid.push(row);
  }
  const G = (i, j) => grid[j][(i + seg) % seg];
  const normals = grid.map((row, j) => row.map((_, i) => {
    const du = V().subVectors(G(i + 1, j), G(i - 1, j)), dv = V().subVectors(G(i, Math.min(rings, j + 1)), G(i, Math.max(0, j - 1)));
    const n = V().crossVectors(dv, du).normalize();
    return Number.isFinite(n.x) && n.lengthSq() > 0.1 ? n : V(0, 1, 0);
  }));
  const N = (i, j) => normals[j][(i + seg) % seg];
  const vegAt = [];
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < seg; i++) {
      const p = G(i, j), q = G(i + 1, j), s = G(i + 1, j + 1), t = G(i, j + 1);
      const up = (N(i, j).y + N(i + 1, j + 1).y) / 2;
      // pale limestone shows in tall ragged streaks where the face is too steep for trees
      const streak = (c) => up < 0.42 && j > 1 && fbm(sx + c.x * 0.11 + c.z * 0.07, sz + c.z * 0.11 - c.x * 0.05 + c.y * 0.012) > 0.02;
      const mat = (c) => (streak(c) ? `concrete${patchTone(rock, c, 0.09, 3 + sx)}` : `leaf${patchTone(veg, c, 0.055, 11 + sz)}`);
      const c0 = V().add(p).add(s).add(q).divideScalar(3), c1 = V().add(p).add(t).add(s).divideScalar(3), bare = streak(c0) || streak(c1), patch = fbm(sx + c0.x * 0.2, sz + c0.y * 0.2);
      b.tri(p, s, q, mat(c0), null, [N(i, j), N(i + 1, j + 1), N(i + 1, j)]);
      b.tri(p, t, s, mat(c1), null, [N(i, j), N(i, j + 1), N(i + 1, j + 1)]);
      if (!bare) vegAt.push([p, N(i, j)], [s, N(i + 1, j + 1)]);
      else if (patch < 0.12) vegAt.push([t, N(i, j + 1)]);
    }
  }
  const size = (h + r) * 0.019 * tuft;
  for (let k = 0; k < tufts && vegAt.length; k++) {
    const [p, n] = vegAt[(rnd() * vegAt.length) | 0];
    const c = p.clone().addScaledVector(n, size * 0.45).add(V((rnd() - 0.5) * size, (rnd() - 0.5) * size, (rnd() - 0.5) * size));
    for (let q = 0; q < 3; q++) {
      const nn = n.clone().add(V((rnd() - 0.5) * 0.9, 0.5 + rnd() * 0.5, (rnd() - 0.5) * 0.9)).normalize();
      const u = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(size), w = V().crossVectors(u, nn).normalize().multiplyScalar(size * 0.8);
      card(b, c.clone().addScaledVector(u, -0.6), c.clone().add(w), c.clone().addScaledVector(u, 0.6), `leaf${veg[(k + q) % veg.length]}`, nn);
    }
  }
}
// a height field of karst towers for the far horizon
function karstField(cell, radius, height, seed, fill = 0.75) {
  return (x, z) => {
    const i = Math.floor(x / cell), j = Math.floor(z / cell);
    let best = 0;
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
      const k = (i + a) * 57.3 + (j + c) * 113.9 + seed;
      if (hash(k) > fill) continue;
      const px = (i + a + hash(k + 1)) * cell, pz = (j + c + hash(k + 2)) * cell;
      const r = radius * (0.6 + 0.8 * hash(k + 3)), d = Math.hypot(x - px, z - pz) / r;
      if (d < 1) best = Math.max(best, height * (0.35 + 0.65 * hash(k + 4)) * Math.pow(1 - d * d * d, 0.6) * (1 + 0.12 * fbm(x / 40, z / 40)));
    }
    return best;
  };
}
const ringWindow = (t) => smooth(0, 0.18, t) * (1 - smooth(0.82, 1, t));

/* ================================ buildings ================================ */
// walls on the three unseen sides of a block whose front is built with facade() at z = d/2
function sidesAndBack(b, w, d, h, wall, { y0 = 0, deep = 1.5 } = {}) {
  const x = w / 2, zf = d / 2;
  b.quad(V(x, y0 - deep, zf), V(x, y0 - deep, -zf), V(x, y0 + h, -zf), V(x, y0 + h, zf), wall);
  b.quad(V(-x, y0 - deep, -zf), V(-x, y0 - deep, zf), V(-x, y0 + h, zf), V(-x, y0 + h, -zf), wall);
  b.quad(V(x, y0 - deep, -zf), V(-x, y0 - deep, -zf), V(-x, y0 + h, -zf), V(x, y0 + h, -zf), wall);
}
// a flat roof with parapet
function flatRoof(b, w, d, y, wall, { cap = 'concrete#b8b2a6', h = 0.7 } = {}) {
  b.quad(V(-w / 2, y, d / 2), V(w / 2, y, d / 2), V(w / 2, y, -d / 2), V(-w / 2, y, -d / 2), 'concrete#8f8a80');
  for (const [x0, z0, x1, z1] of [[-w / 2, d / 2 - 0.2, w / 2, d / 2 + 0.06], [-w / 2, -d / 2, w / 2, -d / 2 + 0.2], [-w / 2, -d / 2, -w / 2 + 0.2, d / 2], [w / 2 - 0.2, -d / 2, w / 2, d / 2]]) {
    b.box(x0, y, z0, x1, y + h, z1, wall);
    b.box(x0 - 0.05, y + h, z0 - 0.05, x1 + 0.05, y + h + 0.1, z1 + 0.05, cap);
  }
}
// a modern glass tower with floor lines, a crown and a lit lobby
function glassTower(b, w, d, h, { tint = '#9fb4c4', frame = 'metal#8c96a0', crown = true, steps = 1, fins = 0 } = {}) {
  let y = 0, cw = w, cd = d;
  for (let k = 0; k < steps; k++) {
    const top = h * ((k + 1) / steps);
    const P = (x, yy, z) => V(x, yy, z);
    const face = (a, c, wid) => b.quad(P(a[0], y, a[1]), P(c[0], y, c[1]), P(c[0], top, c[1]), P(a[0], top, a[1]), `glass${tint}`, { uv: [[0, y / 12.8], [wid / 12.8, y / 12.8], [wid / 12.8, top / 12.8], [0, top / 12.8]] });
    face([-cw / 2, cd / 2], [cw / 2, cd / 2], cw); face([cw / 2, cd / 2], [cw / 2, -cd / 2], cd);
    face([cw / 2, -cd / 2], [-cw / 2, -cd / 2], cw); face([-cw / 2, -cd / 2], [-cw / 2, cd / 2], cd);
    b.box(-cw / 2 - 0.2, top - 0.6, -cd / 2 - 0.2, cw / 2 + 0.2, top, cd / 2 + 0.2, frame);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * cw / 2 - 0.25, y, sz * cd / 2 - 0.25, sx * cw / 2 + 0.25, top, sz * cd / 2 + 0.25, frame);
    for (let i = 1; i <= fins; i++) b.box(-cw / 2 + (i * cw) / (fins + 1) - 0.12, y, cd / 2, -cw / 2 + (i * cw) / (fins + 1) + 0.12, top, cd / 2 + 0.3, frame);
    y = top; cw *= 0.82; cd *= 0.82;
  }
  if (crown) {
    b.box(-cw / 2, h, -cd / 2, cw / 2, h + h * 0.03, cd / 2, frame);
    b.cyl(0, h * 1.03, 0, 0.35, 0.1, h * 0.09, 'metal#b9c2ca', { seg: 6 });
    ball(b, 0, h * 1.12, 0, 0.5, { l: 'paint', c: '#ff3a2a', glow: 3 }, { seg: 6, steps: 3 });
  }
  b.box(-w / 2 - 0.1, 0, d / 2 - 0.05, w / 2 + 0.1, 4.2, d / 2 + 0.12, { l: 'glass', c: '#ffe2b0', glow: 0.55 });
}

/* an open-fronted shop as found on Asian streets: piers, lintel, a lit room with shelves and a counter.
   Replaces the ground floor of a facade between x0 and x1, facing +z. */
const SHOP_GOODS = ['#c8342a', '#e8b02a', '#2a6a9a', '#e8e0cc', '#3a7a4a', '#a85a2a', '#d87a9a', '#6a4a8a', '#f4f0e4', '#4a3420'];
function shopfront(b, x0, x1, y0, z, fh, { bays = 3, wall = 'plaster', frame = 'wood#3a2418', inner = '#c8a878', depth = 1.1, seed = 0 } = {}) {
  const rnd = rng(Math.round(x1 * 97 + y0 * 13 + fh * 71 + bays * 7 + seed * 131));
  const bw = (x1 - x0) / bays, top = y0 + Math.min(fh * 0.84, 2.9), back = z - depth;
  b.box(x0, top, z - 0.16, x1, y0 + fh, z + 0.02, wall);
  for (let i = 0; i <= bays; i++) { const x = x0 + i * bw; b.box(Math.max(x0, x - 0.16), y0, z - 0.16, Math.min(x1, x + 0.16), top, z + 0.05, wall); }
  b.quad(V(x0, y0, back), V(x1, y0, back), V(x1, top, back), V(x0, top, back), { l: 'plaster', c: inner, glow: 0.3 });
  b.quad(V(x0, y0 + 0.02, z), V(x1, y0 + 0.02, z), V(x1, y0 + 0.02, back), V(x0, y0 + 0.02, back), 'concrete#8a8278');
  b.quad(V(x0, top, back), V(x1, top, back), V(x1, top, z), V(x0, top, z), 'plaster#6a5a48');
  b.quad(V(x0, y0, z), V(x0, y0, back), V(x0, top, back), V(x0, top, z), wall);
  b.quad(V(x1, y0, back), V(x1, y0, z), V(x1, top, z), V(x1, top, back), wall);
  const door = (rnd() * bays) | 0;
  for (let i = 0; i < bays; i++) {
    const a = x0 + i * bw + 0.24, c = x0 + (i + 1) * bw - 0.24;
    b.box(a - 0.08, top - 0.24, z - 0.1, c + 0.08, top, z - 0.02, frame);
    const kind = i === door ? 'door' : rnd();
    if (kind !== 'door' && kind < 0.2) {
      // the roller shutter pulled down
      b.quad(V(a, y0, z - 0.08), V(c, y0, z - 0.08), V(c, top - 0.24, z - 0.08), V(a, top - 0.24, z - 0.08), 'metal#8a8e8a');
      for (let y = y0 + 0.14; y < top - 0.3; y += 0.17) b.box(a, y, z - 0.08, c, y + 0.05, z - 0.045, 'metal#6c706c');
      continue;
    }
    if (kind !== 'door' && kind < 0.4) {
      // a glazed front with a low sill, the lamp-lit room behind
      b.box(a, y0, z - 0.14, c, y0 + 0.5, z - 0.04, frame);
      b.quad(V(a, y0 + 0.5, z - 0.1), V(c, y0 + 0.5, z - 0.1), V(c, top - 0.24, z - 0.1), V(a, top - 0.24, z - 0.1), { l: 'window', c: '#c8bca0' }, { uv: [[0, 0], [2, 0], [2, 1], [0, 1]] });
      for (let x = a; x <= c + 0.01; x += (c - a) / 3) b.box(x - 0.03, y0 + 0.5, z - 0.1, x + 0.03, top - 0.24, z - 0.05, frame);
      continue;
    }
    // shelves of goods against the back wall
    for (const h of [1.2, 1.9]) {
      if (y0 + h > top - 0.3) break;
      b.box(a, y0 + h - 0.05, back, c, y0 + h, back + 0.28, frame);
      for (let x = a + 0.04; x < c - 0.12; ) {
        const gw = 0.16 + rnd() * 0.42, gh = 0.14 + rnd() * 0.4;
        if (rnd() < 0.86) b.box(x, y0 + h, back + 0.04, Math.min(c, x + gw), y0 + h + gh, back + 0.22, { l: 'paint', c: pick(rnd, SHOP_GOODS), glow: 0.12 });
        x += gw + 0.03 + rnd() * 0.08;
      }
    }
    if (i === door) { b.box(a, y0, z - 0.12, a + 0.08, top - 0.24, z - 0.04, frame); b.box(c - 0.08, y0, z - 0.12, c, top - 0.24, z - 0.04, frame); continue; }
    if (kind > 0.72) {
      // sacks, jars and baskets standing on the floor, things hung from the lintel
      for (let x = a + 0.25; x < c - 0.2; x += 0.42 + rnd() * 0.12) b.lathe(x, y0, z - 0.3 - rnd() * 0.2, [[0.14, 0], [0.22, 0.24], [0.16, 0.46], [0.1, 0.52]], `fabric${pick(rnd, ['#d8c8a0', '#8a6a44', '#b4a07a', '#6a3a22'])}`, { seg: 9 });
      for (let x = a + 0.14; x < c - 0.1; x += 0.19 + rnd() * 0.1) { const l = 0.25 + rnd() * 0.45; b.box(x - 0.045, top - 0.24 - l, z - 0.2, x + 0.045, top - 0.24, z - 0.15, `paint${pick(rnd, SHOP_GOODS)}`); }
      continue;
    }
    // counter or display table at the pavement
    b.box(a, y0, z - 0.42, c, y0 + 0.78, z - 0.08, frame);
    b.box(a - 0.04, y0 + 0.78, z - 0.46, c + 0.04, y0 + 0.84, z - 0.02, 'wood#b8905c');
    for (let x = a + 0.1; x < c - 0.2; x += 0.3 + rnd() * 0.16) { const h = 0.08 + rnd() * 0.16; b.box(x, y0 + 0.84, z - 0.36, x + 0.16 + rnd() * 0.08, y0 + 0.84 + h, z - 0.14, `paint${pick(rnd, SHOP_GOODS)}`); }
  }
  ball(b, (x0 + x1) / 2, top - 0.22, z - depth * 0.45, 0.1, { l: 'paint', c: '#ffe2a8', glow: 2.4 }, { seg: 6, steps: 3 });
}

/* ================================ helpers for the route ================================ */
// call fn(s) every `step` metres of route inside this chunk
const every = (f, step, phase, fn) => {
  for (let s = Math.ceil((f.s0 - phase) / step) * step + phase; s < f.s0 + f.length; s += step) fn(s);
};
// parts registry of one destination: add(name, builder), lod(name, builder(far)), small(name, builder)
function partsFor(kit, pk) {
  const parts = {};
  return {
    parts,
    add: (name, fn, extra) => { const [geometry, material] = kit.make(fn); parts[`${pk}_${name}`] = { geometry, material, ...extra }; },
    lod: (name, fn, extra) => { parts[`${pk}_${name}`] = { ...kit.makeLod((b) => fn(b, false), (b) => fn(b, true)), ...extra }; },
    small: (name, fn, extra) => { const [geometry, material] = kit.make(fn); parts[`${pk}_${name}`] = { geometry, material, detail: true, ...extra }; },
    // a soft or thin thing that must not throw shadows
    light: (name, fn) => { const [geometry, material] = kit.make(fn); parts[`${pk}_${name}`] = { geometry, material, castShadow: false }; },
  };
}
// moving things of an event: list of { mesh, step(t, mesh) }
function movers(f, parts, list) {
  const made = list.map(({ part, s, d, y, rot = 0, scale = 1, step }) => {
    const p = parts[part], mesh = new THREE.Mesh(p.geometry, p.material);
    mesh.castShadow = p.castShadow !== false;
    mesh.receiveShadow = true;
    f.add(mesh, s, d, { y });
    mesh.rotation.y = rot;
    mesh.scale.setScalar(scale);
    return { mesh, step, home: mesh.position.clone(), rot };
  });
  return { update: ({ t }) => { for (const m of made) m.step?.(t, m.mesh, m.home, m.rot); } };
}
const bob = (amp = 0.05, speed = 1.3, phase = 0) => (t, m, home) => { m.position.y = home.y + amp * Math.sin(t * speed + phase); m.rotation.z = 0.015 * Math.sin(t * speed * 0.8 + phase); };
// boats running up and down a river: from/to in s offset
const cruise = (span, speed, phase = 0) => (t, m, home, rot) => {
  const u = ((t * speed + phase * span) % (span * 2) + span * 2) % (span * 2), back = u > span;
  m.position.z = home.z - (back ? span * 2 - u : u);
  m.rotation.y = back ? rot + Math.PI : rot;
  m.position.y = home.y + 0.04 * Math.sin(t * 1.4 + phase * 9);
};
// a small ground-level sign board in the place's own script
const boardMaker = (kit) => (text, { w = 2.6, h = 0.55, bg = '#7a1c14', fg = '#ffe6a8', size, lit = 0.35, font, border = true, wear = 0.6 } = {}) => {
  const list = [].concat(text);
  return kit.sign({ w, h, lines: list.map((t, i) => ({ t, size: size ?? (list.length > 1 && i ? h * 0.24 : h * (list.length > 1 ? 0.44 : 0.56)), font: font || kit.fonts.serif })), bg, fg, border: border ? fg : undefined, lit, wear });
};
// vertical board: one character per line
const vertical = (kit) => (text, { w = 0.55, bg = '#b01f1a', fg = '#ffe9a0', lit = 0.9, step = 0.5 } = {}) => {
  const chars = [...text];
  return kit.sign({ w, h: chars.length * step + 0.2, lines: chars.map((t) => ({ t, size: step * 0.74 })), bg, fg, border: fg, lit, wear: 0.4 });
};
