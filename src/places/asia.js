// DESTINATION PACK: East and Southeast Asia. Great Wall (Mutianyu, autumn), the Li River at Yangshuo,
// Shanghai's Bund, Seoul in ginkgo season, the Andaman coast of Krabi, Bangkok, Bali and Singapore's
// Marina Bay. Every plant, building, craft, vehicle and sign below belongs to its own place; the reason
// for each set piece is recorded in that place's `authentic`.
import * as THREE from 'three';
import * as terrain from './terrain.js';
import { kitStone } from '../rock.js';
import { standIn } from '../vegetation.js';
import { LAYERS, matchGroups } from './kit.js';
import { figure, prewarm, adopt } from '../animals.js';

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
// Pavements, verges, stalls and fields are peopled by the game's own people library (each place's
// `people` entry); these simple figures are only for crews and passengers seen far off, on boats.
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
/* the animals come from the game's one library (animals.js) */
// swamp water buffalo with its wide, swept-back horns
function buffalo(b, pose = 'stand') { figure(b, 'buffalo', { pose, detail: 1 }); }
// long-tailed macaque sitting
function macaque(b, rnd) { figure(b, 'monkey', { detail: 1, scale: 0.92 + rnd() * 0.16 }); }
// the paddy duck of south China, Java and Bali, which walks upright in its flock
function duck(b, coat = 'duckkhaki', options = {}, walking = false) { figure(b, 'duck', { options: { runner: true, ...options }, coat, pose: 'walk', detail: 2, walking }); }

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
// Limestone is painted vertex by vertex after it is built, so that green scrub and pale cliff blend
// into one another instead of changing from one triangle to the next.
const ROCK_LAYER = Object.keys(LAYERS).indexOf('rock');
const LEAF_LAYER = Object.keys(LAYERS).indexOf('leaf');
// The kit's own material, with its rock layer turned into real limestone (rock.js): photographed grain,
// beds, joints and water stains on the bare walls, the crowns of a forest where the paint is green, and
// the little cards of scrub cut into ragged leaves.
const karstMaterial = (kit) => kitStone(kit, { map: 'grey', tile: 17, fine: 3.4, relief: 1.45, hue: 0.3, strata: 0.22, bed: 4.2, streak: 0.55, cracks: 0.95, leaf: 14, leafy: true, layer: ROCK_LAYER, holes: LEAF_LAYER, photo: 1 });
// 0 = mossed over, 1 = bare: tall ragged streaks, only where the face is too steep for trees
const bareAt = (p, n, sx, sz) => clamp01((fbm(sx + p.x * 0.085 + p.z * 0.055, sz + p.z * 0.085 - p.x * 0.04 + p.y * 0.01) - 0.03) / 0.14) * (1 - smooth(0.3, 0.62, n.y));
const GREENS = ['#41602a', '#54762f', '#64823a'];
function paintStone(geometry, rock, sx = 3, sz = 11) {
  const pos = geometry.attributes.position, nor = geometry.attributes.normal, col = geometry.attributes.color, surf = geometry.attributes.surf;
  const green = GREENS.map((c) => new THREE.Color(c)), stone = rock.map((c) => new THREE.Color(c)), stain = new THREE.Color('#5a574a');
  const p = V(), n = V(), g = new THREE.Color(), s = new THREE.Color();
  const mix = (list, t, out) => { const k = clamp01(t) * (list.length - 1), i = Math.min(list.length - 2, k | 0); return out.copy(list[i]).lerp(list[i + 1], k - i); };
  for (let i = 0; i < pos.count; i++) {
    if (Math.floor(surf.getX(i) + 0.5) !== ROCK_LAYER) continue;
    p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
    mix(green, 0.5 + 1.5 * fbm(sx + p.x * 0.07 + p.z * 0.05, sz + p.y * 0.08), g);
    mix(stone, 0.5 + 1.6 * fbm(sz + p.x * 0.11 - p.z * 0.06, sx + p.y * 0.035), s);
    // dark water stains run down the cliff
    s.lerp(stain, clamp01(fbm(sx + p.x * 0.33 + p.z * 0.29, p.y * 0.022) * 2.2));
    g.lerp(s, bareAt(p, n, sx, sz));
    col.setXYZ(i, g.r, g.g, g.b);
  }
  col.needsUpdate = true;
}
// a clump of clinging scrub: small pointed leaves, lit as one soft mass
function scrub(b, rnd, cx, cy, cz, q, tones) {
  for (let i = 0; i < 8; i++) {
    const u = rnd() * 2 - 1, a = rnd() * TAU, k = Math.sqrt(1 - u * u), r = 0.45 + 0.55 * Math.sqrt(rnd());
    const dx = k * Math.cos(a), dz = k * Math.sin(a), p = V(cx + dx * q * r, cy + u * q * 0.8 * r, cz + dz * q * r);
    const n = V(dx, u + 0.7, dz).normalize(), t = V(rnd() - 0.5, rnd() - 0.75, rnd() - 0.5).normalize().multiplyScalar(q * 0.8);
    const s = V().crossVectors(t, n).normalize().multiplyScalar(q * 0.46);
    const tone = tones[u > 0.35 ? 0 : u > -0.35 ? 1 : 2], mid = p.clone().addScaledVector(t, 0.1);
    const a0 = p.clone().addScaledVector(t, -0.6), a1 = mid.clone().add(s), a2 = p.clone().addScaledVector(t, 0.75), a3 = mid.clone().sub(s);
    card(b, a0, a1, a2, tone, n); card(b, a0, a2, a3, tone, n);
  }
}
// A limestone tower: steep, fluted, bushy wherever anything can root, with pale bare cliffs and a
// ragged top. A main mass and its shoulders, so that no two silhouettes are a smooth blob.
const patchTone = (list, p, k, o) => list[Math.min(list.length - 1, (clamp01((noise(p.x * k + p.z * k * 0.6 + o, p.y * k + p.z * k * 0.4) - 0.5) * 2.1 + 0.5) * list.length) | 0)];
const SCRUB = [['leaf#668a38', 'leaf#4a6e2e', 'leaf#32501f'], ['leaf#587c32', 'leaf#406226', 'leaf#2a451c'], ['leaf#728e3e', 'leaf#547630', 'leaf#385622']];
const KARST_ROCK = ['#8e9284', '#b6b6a8', '#cac6b4'];
function karst(b, rnd, { r = 34, h = 80, seg = 40, rings = 24, clumps = 470, crowns = 44, blunt = 0.62, lean = 0.12, shoulders = 2, tuft = 1, rough = 0 } = {}) {
  const sx = 3, sz = 11, ex = rnd() * 90, ez = rnd() * 90, la = rnd() * TAU;
  const spots = [], tops = [];
  const mass = (ox, oz, mr, mh, ns, nr) => {
    const grid = [];
    for (let j = 0; j <= nr; j++) {
      const t = j / nr, row = [];
      for (let i = 0; i < ns; i++) {
        const a = ((i + (j && j < nr ? (hash(i * 7.3 + j * 13.1 + ex + ox) - 0.5) * 0.6 : 0)) / ns) * TAU, cx = Math.cos(a), cz = Math.sin(a);
        const prof = Math.pow(Math.max(0, 1 - Math.pow(t, 2.5)), blunt) * (1 - 0.14 * t) + 0.015 * (1 - t);
        // buttresses and gullies running down the face, with a few ledges across them
        const flute = (ridged(cx * 2.6 + ex + ox, cz * 2.6 + ez + t * 0.7) - 0.5) * 0.34 + fbm(ez + cx * 6 + t * 5, ex + cz * 6) * 0.16;
        const ledge = 0.09 * noise(t * 7 + ex, a * 1.3 + oz);
        // the sharp upright ribs of rain-eaten limestone, and the hollows broken out of the walls
        const rill = (ridged(cx * 7 + ez + oz, cz * 7 + ex + t * 1.8) - 0.5) * 0.15 - 0.1 * smooth(0.62, 0.82, noise(cx * 3.1 + t * 9 + ex, cz * 3.1 + ez));
        // knobs and bays all over, so that no flank is one smooth curve
        const knob = rough * 0.42 * (noise(cx * 2.3 + t * 5.5 + ox, cz * 2.3 + ez) - 0.5) * (1 - smooth(0.85, 1, t));
        const rad = mr * prof * (1 + (flute + ledge + rill) * (1 - t * 0.35) + knob + fbm(ex + cx * 1.7, ez + cz * 1.7) * 0.36);
        const off = lean * mh * t * t;
        // (and a summit of several teeth, not one round head)
        const y = -4 + (mh + 4) * t * (1 + 0.14 * fbm(ex + cx * 2.4 + ox, ez + cz * 2.4) * t + rough * 0.19 * (noise(cx * 2.3 + ez, cz * 2.3 + ox) - 0.55) * t * t * t);
        const v = V(ox + cx * rad + Math.cos(la) * off, y, oz + cz * rad + Math.sin(la) * off);
        // nothing reaches further out than `reach`, so that a tower can be stood beside a road
        const far = Math.hypot(v.x, v.z), reach = r * 1.22;
        if (far > reach * 0.86) { const k = (reach * 0.86 + reach * 0.14 * Math.tanh((far - reach * 0.86) / (reach * 0.14))) / far; v.x *= k; v.z *= k; }
        row.push(v);
      }
      grid.push(row);
    }
    const G = (i, j) => grid[j][(i + ns) % ns];
    const normals = grid.map((row, j) => row.map((_, i) => {
      const du = V().subVectors(G(i + 1, j), G(i - 1, j)), dv = V().subVectors(G(i, Math.min(nr, j + 1)), G(i, Math.max(0, j - 1)));
      const n = V().crossVectors(dv, du).normalize();
      return Number.isFinite(n.x) && n.lengthSq() > 0.1 ? n : V(0, 1, 0);
    }));
    const N = (i, j) => normals[j][(i + ns) % ns];
    // one projection for the whole mass, so that the rock texture runs on across the triangles
    const U = (i) => (i / ns) * TAU * mr * 0.25, W = (p) => p.y * 0.25;
    for (let j = 0; j < nr; j++) {
      for (let i = 0; i < ns; i++) {
        const p = G(i, j), q = G(i + 1, j), s = G(i + 1, j + 1), t = G(i, j + 1);
        b.tri(p, s, q, 'rock#4f7030', [[U(i), W(p)], [U(i + 1), W(s)], [U(i + 1), W(q)]], [N(i, j), N(i + 1, j + 1), N(i + 1, j)]);
        b.tri(p, t, s, 'rock#4f7030', [[U(i), W(p)], [U(i), W(t)], [U(i + 1), W(s)]], [N(i, j), N(i, j + 1), N(i + 1, j + 1)]);
        for (const [c, n] of [[V().add(p).add(s).add(q).divideScalar(3), N(i + 1, j)], [V().add(p).add(t).add(s).divideScalar(3), N(i, j + 1)]]) {
          const bare = bareAt(c, n, sx, sz);
          if (bare < 0.35 || rnd() < 0.05) spots.push([c, n]);
        }
      }
    }
    for (let i = 0; i < ns; i += 2) tops.push(G(i, nr - 1 - ((rnd() * 3) | 0)));
  };
  mass(0, 0, r, h, seg, rings);
  for (let k = 0; k < shoulders; k++) {
    const a = la + 2.2 + k * 2.4 + rnd(), out = r * (0.46 + rnd() * 0.26);
    mass(Math.cos(a) * out, Math.sin(a) * out, r * (0.42 + rnd() * 0.22), h * (0.34 + rnd() * 0.36), Math.round(seg * 0.6), Math.round(rings * 0.6));
  }
  // the shag of scrub that clings all over it
  const size = (h + r) * 0.017 * tuft;
  for (let k = 0; k < clumps && spots.length; k++) {
    const [p, n] = spots[(rnd() * spots.length) | 0];
    const q = size * (0.6 + rnd() * 0.9);
    scrub(b, rnd, p.x + n.x * q * 0.3 + (rnd() - 0.5) * size, p.y + n.y * q * 0.3 + (rnd() - 0.5) * size, p.z + n.z * q * 0.3 + (rnd() - 0.5) * size,
      q, SCRUB[(noise(p.x * 0.05 + ex, p.y * 0.05) * 2.99) | 0]);
  }
  // and the small trees that stand against the sky along its crest
  for (let k = 0; k < crowns && tops.length; k++) {
    const p = tops[(rnd() * tops.length) | 0], q = size * (1.3 + rnd() * 1.1);
    sprout(b, p.x + (rnd() - 0.5) * size, p.y - q * 0.45, p.z + (rnd() - 0.5) * size, q * 1.5, rnd() < 0.55 ? 'camphor' : 'bush', { lod: 3, w: 1.1 });
  }
}
// a height field of karst towers for the far horizon: steep cones with rounded, broken summits
function karstField(cell, radius, height, seed, fill = 0.75) {
  return (x, z) => {
    const i = Math.floor(x / cell), j = Math.floor(z / cell);
    let best = 0;
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
      const k = (i + a) * 57.3 + (j + c) * 113.9 + seed;
      if (hash(k) > fill) continue;
      const px = (i + a + hash(k + 1)) * cell, pz = (j + c + hash(k + 2)) * cell;
      const r = radius * (0.55 + 0.75 * hash(k + 3)), top = height * (0.32 + 0.68 * hash(k + 4));
      // the tower and a lower shoulder beside it
      for (const [ox, oz, rr_, hh] of [[0, 0, 1, 1], [(hash(k + 5) - 0.5) * r * 1.3, (hash(k + 6) - 0.5) * r * 1.3, 0.55, 0.62]]) {
        const d = Math.hypot(x - px - ox, z - pz - oz) / (r * rr_);
        if (d < 1) best = Math.max(best, top * hh * Math.pow(1 - Math.pow(d, 1.7), 1.15) * (1 + 0.2 * fbm(x / 34 + k, z / 34)));
      }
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
// windows on the two side walls drawn by sidesAndBack: the facade stands a little proud of that wall, or
// its recessed panes would be hidden behind it; a corner pier closes the step at the front
function sideFacades(b, w, d, { y0, floors, fh, wall, bays, win = 'window', ww = 0.45, wh = 0.6, frame }) {
  for (const s of [-1, 1]) {
    b.at((s * w) / 2, 0, 0, (s * Math.PI) / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0, z: 0.2, floors, fh, bays, wall, win, ww, wh, frame, cornice: false }));
    b.box(Math.min(s * (w / 2 - 0.05), s * (w / 2 + 0.22)), y0, d / 2 - 0.3, Math.max(s * (w / 2 - 0.05), s * (w / 2 + 0.22)), y0 + floors * fh, d / 2 + 0.02, wall);
  }
}
// a flat roof with parapet
function flatRoof(b, w, d, y, wall, { cap = 'concrete#b8b2a6', h = 0.7 } = {}) {
  b.quad(V(-w / 2, y, d / 2), V(w / 2, y, d / 2), V(w / 2, y, -d / 2), V(-w / 2, y, -d / 2), 'concrete#8f8a80');
  for (const [x0, z0, x1, z1] of [[-w / 2, d / 2 - 0.2, w / 2, d / 2 + 0.06], [-w / 2, -d / 2, w / 2, -d / 2 + 0.2], [-w / 2, -d / 2, -w / 2 + 0.2, d / 2], [w / 2 - 0.2, -d / 2, w / 2, d / 2]]) {
    b.box(x0, y, z0, x1, y + h, z1, wall);
    b.box(x0 - 0.05, y + h, z0 - 0.05, x1 + 0.05, y + h + 0.1, z1 + 0.05, cap);
  }
}
// a city tower: square, cut-cornered or rounded plan, setbacks, darker plant floors and its own crown.
// `accent` is the colour its edges are traced in after dark.
function glassTower(b, w, d, h, { tint = '#9fb4c4', frame = 'metal#8c96a0', crown = true, steps = 1, fins = 0, plan = 'box', accent = null, top = 'mast' } = {}) {
  const outline = (k) => {
    const x = (w / 2) * k, z = (d / 2) * k;
    if (plan === 'round') return Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU + 0.2; return [Math.cos(a) * x, -Math.sin(a) * z]; });
    if (plan === 'cut') { const c = Math.min(x, z) * 0.42; return [[-x + c, z], [x - c, z], [x, z - c], [x, -z + c], [x - c, -z], [-x + c, -z], [-x, -z + c], [-x, z - c]]; }
    return [[-x, z], [x, z], [x, -z], [-x, -z]];
  };
  const night = (c, k = 2) => (accent ? { l: 'metal', c: '#9aa4ae', glow: k, glowColor: c } : frame);
  const ring = (p, y, size, mat) => { for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; b.beam(V(p[i][0], y, p[i][1]), V(q[0], y, q[1]), size, mat); } };
  const lid = (p, y) => { for (let i = 1; i < p.length - 1; i++) b.tri(V(p[0][0], y, p[0][1]), V(p[i][0], y, p[i][1]), V(p[i + 1][0], y, p[i + 1][1]), 'concrete#8a8a88'); };
  let y = 0, k = 1, p = outline(1);
  for (let s = 0; s < steps; s++) {
    const y1 = h * (steps === 1 ? 1 : 0.62 + (0.38 * s) / (steps - 1));
    p = outline(k);
    let u = 0;
    for (let i = 0; i < p.length; i++) {
      const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length], len = Math.hypot(x1 - x0, z1 - z0), u1 = u + len / 12.8;
      b.quad(V(x0, y, z0), V(x1, y, z1), V(x1, y1, z1), V(x0, y1, z0), `glass${tint}`, { uv: [[u, y / 12.8], [u1, y / 12.8], [u1, y1 / 12.8], [u, y1 / 12.8]] });
      u = u1;
      if (plan !== 'round' || i % 2 === 0) b.beam(V(x0, y, z0), V(x0, y1, z0), plan === 'round' ? 0.3 : 0.6, plan === 'round' ? frame : night(accent));
    }
    // the louvred plant floors that break up the height
    for (let yy = y + 36 + (s % 2) * 6; yy < y1 - 12; yy += 41) ring(p, yy, 1.5, 'metal#565c64');
    ring(p, y1 - 0.4, 1.2, s === steps - 1 && accent ? night(accent, 2.6) : frame);
    lid(p, y1);
    y = y1; k *= 0.8;
  }
  for (let i = 1; i <= fins; i++) b.box(-w / 2 + (i * w) / (fins + 1) - 0.12, 4.2, d / 2, -w / 2 + (i * w) / (fins + 1) + 0.12, h * (steps === 1 ? 1 : 0.62), d / 2 + 0.3, frame);
  if (crown) {
    const q = outline((k / 0.8) * 0.72), R = Math.min(w, d) * 0.3 * (k / 0.8);
    if (top === 'slant') {
      // a raking glass wedge
      const xs = (w / 2) * (k / 0.8), zs = (d / 2) * (k / 0.8), hi = h + Math.min(w, d) * 0.7;
      b.quad(V(-xs, h, zs), V(xs, h, zs), V(xs, h + 2, zs), V(-xs, h + 2, zs), `glass${tint}`, { uv: [[0, 0], [2, 0], [2, 0.2], [0, 0.2]] });
      b.quad(V(-xs, h + 2, zs), V(xs, h + 2, zs), V(xs, hi, -zs), V(-xs, hi, -zs), `glass${tint}`, { uv: [[0, 0], [2, 0], [2, 2], [0, 2]] });
      b.quad(V(xs, h, -zs), V(-xs, h, -zs), V(-xs, hi, -zs), V(xs, hi, -zs), `glass${tint}`, { uv: [[0, 0], [2, 0], [2, 1.6], [0, 1.6]] });
      for (const x of [-xs, xs]) { b.tri(V(x, h, x > 0 ? zs : -zs), V(x, h, x > 0 ? -zs : zs), V(x, x > 0 ? hi : h + 2, x > 0 ? -zs : zs), frame); b.beam(V(x, h + 2, zs), V(x, hi, -zs), 0.8, night(accent)); }
    } else if (top === 'drum') {
      b.cyl(0, h, 0, R * 1.25, R * 1.25, 5, `glass${tint}`, { seg: 18 });
      b.cyl(0, h + 5, 0, R * 1.5, R * 1.5, 1.2, night(accent, 2.4), { seg: 18 });
      b.dome(0, h + 6.2, 0, R * 1.1, 'metal#b8c0c8', { h: R * 0.6, seg: 16, steps: 4 });
    } else if (top === 'frame') {
      // an open steel crown standing above the roof
      for (const [x, z] of q) b.beam(V(x, h, z), V(x * 0.7, h + 16, z * 0.7), 0.7, night(accent));
      ring(q.map(([x, z]) => [x * 0.7, z * 0.7]), h + 16, 0.9, night(accent, 2.6));
      ring(q.map(([x, z]) => [x * 0.85, z * 0.85]), h + 8, 0.5, frame);
    } else {
      for (const [n, dy, f] of [[0.62, 0, 4], [0.38, 4, 4]]) b.box((-w / 2) * n * (k / 0.8), h + dy, (-d / 2) * n * (k / 0.8), (w / 2) * n * (k / 0.8), h + dy + f, (d / 2) * n * (k / 0.8), frame);
      b.cyl(0, h + 8, 0, 0.5, 0.12, h * 0.1, 'metal#b9c2ca', { seg: 6 });
    }
    const tip = top === 'slant' ? h + Math.min(w, d) * 0.7 : top === 'drum' ? h + 6.2 + R * 0.6 : top === 'frame' ? h + 16.6 : h + 8 + h * 0.1;
    ball(b, 0, tip, 0, 0.6, { l: 'paint', c: '#ff3a2a', glow: 3 }, { seg: 6, steps: 3 });
  }
  // a taller lit lobby under a thin canopy
  b.box(-w / 2 - 0.1, 0, d / 2 - 0.05, w / 2 + 0.1, 6.4, d / 2 + 0.12, { l: 'glass', c: '#ffe2b0', glow: 0.55 });
  b.box(-w / 2 - 1.5, 6.4, -d / 2 - 1, w / 2 + 1.5, 6.9, d / 2 + 2.4, 'concrete#c8c4ba', { bottom: true });
}

/* an open-fronted shop as found on Asian streets: piers, lintel, a lit room with shelves and a counter.
   Replaces the ground floor of a facade between x0 and x1, facing +z. */
const SHOP_GOODS = ['#c8342a', '#e8b02a', '#2a6a9a', '#e8e0cc', '#3a7a4a', '#a85a2a', '#d87a9a', '#6a4a8a', '#f4f0e4', '#4a3420'];
function shopfront(b, x0, x1, y0, z, fh, { bays = 3, wall = 'plaster', frame = 'wood#3a2418', inner = '#c8a878', depth = 1.1, seed = 0, deep = false, room = true } = {}) {
  const rnd = rng(Math.round(x1 * 97 + y0 * 13 + fh * 71 + bays * 7 + seed * 131));
  // `deep`: a shophouse room one can see into (each bay walled off, a counter standing out from the back,
  // a door to the stairs, a folding steel gate), for streets where the drive passes close and broadside.
  // `room: false`: only the front is built here; the caller fits out the room behind it.
  if (deep) { depth = 2.8; inner = '#a8906c'; }
  const bw = (x1 - x0) / bays, top = y0 + Math.min(fh * 0.84, 2.9), back = z - depth;
  b.box(x0, top, z - 0.16, x1, y0 + fh, z + 0.02, wall);
  for (let i = 0; i <= bays; i++) { const x = x0 + i * bw; b.box(Math.max(x0, x - 0.16), y0, z - 0.16, Math.min(x1, x + 0.16), top, z + 0.05, wall); }
  if (room) {
    b.quad(V(x0, y0, back), V(x1, y0, back), V(x1, top, back), V(x0, top, back), { l: 'plaster', c: inner, glow: 0.3 });
    b.quad(V(x0, y0 + 0.02, z), V(x1, y0 + 0.02, z), V(x1, y0 + 0.02, back), V(x0, y0 + 0.02, back), 'concrete#8a8278');
    b.quad(V(x0, top, back), V(x1, top, back), V(x1, top, z), V(x0, top, z), 'plaster#6a5a48');
    b.quad(V(x0, y0, z), V(x0, y0, back), V(x0, top, back), V(x0, top, z), wall);
    b.quad(V(x1, y0, back), V(x1, y0, z), V(x1, top, z), V(x1, top, back), wall);
  }
  const door = (rnd() * bays) | 0;
  for (let i = 0; i < bays; i++) {
    const a = x0 + i * bw + 0.24, c = x0 + (i + 1) * bw - 0.24;
    b.box(a - 0.08, top - 0.24, z - 0.1, c + 0.08, top, z - 0.02, frame);
    if (room && deep && i > 0) b.box(a - 0.3, y0, back, a - 0.18, top, z - 0.16, wall); // the wall to the next shop
    if (!room) {
      // a few shops shut their shutter, some push the steel gate half across, most stand wide open
      const k = rnd();
      if (i !== door && k < 0.1) {
        b.quad(V(a, y0, z - 0.08), V(c, y0, z - 0.08), V(c, top - 0.24, z - 0.08), V(a, top - 0.24, z - 0.08), 'metal#9a9e9a');
        for (let y = y0 + 0.14; y < top - 0.3; y += 0.17) b.box(a, y, z - 0.08, c, y + 0.05, z - 0.045, 'metal#72766e');
      } else {
        const span = k < 0.24 ? 0.4 : 0.1, w = c - a;
        for (let x = 0; x <= span * w; x += 0.13) b.box(a + x, y0, z - 0.12, a + x + 0.025, top - 0.24, z - 0.09, 'metal#7c8078');
        for (const h of [0.3, 1.15, top - y0 - 0.5]) b.box(a, y0 + h, z - 0.125, a + span * w, y0 + h + 0.03, z - 0.085, 'metal#7c8078');
      }
      continue;
    }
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
    if (deep) { deepBay(b, rnd, a, c, y0, top, z, back, frame); continue; }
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
  if (room) ball(b, (x0 + x1) / 2, top - 0.22, z - depth * 0.45, 0.1, { l: 'paint', c: '#ffe2a8', glow: 2.4 }, { seg: 6, steps: 3 });
}
/* The lit room behind an open shopfront, fitted out by trade: gold dealers' red velvet and necklaces,
   jars of tea and herbs on wooden shelves, gift boxes of bird's nest, hanging roast duck and a noodle
   counter, or a general store. `lamps` collects where the light comes from, the bulbs are added last
   and the index of their first vertex is returned, for lightRoom to bake the lamp light in. */
function shopRoom(b, rnd, x0, x1, y0, z, fh, trade, lamps) {
  const top = y0 + Math.min(fh * 0.84, 2.9), back = z - 2.8, bays = 3, bw = (x1 - x0) / bays;
  const paint = (c) => `paint${c}`, take = (list) => list[(rnd() * list.length) | 0];
  const wall = { gold: '#a8161c', tea: '#8a5c38', herb: '#a87440', nest: '#e0ceaa', food: '#dcd4c0', store: '#e2d6ba' }[trade];
  b.quad(V(x0, y0, back), V(x1, y0, back), V(x1, top, back), V(x0, top, back), paint(wall));
  b.quad(V(x0, y0 + 0.02, z), V(x1, y0 + 0.02, z), V(x1, y0 + 0.02, back), V(x0, y0 + 0.02, back), paint('#c4b69c'));
  b.quad(V(x0, top, back), V(x1, top, back), V(x1, top, z), V(x0, top, z), paint('#d8d2c2'));
  b.quad(V(x0 + 0.02, y0, z), V(x0 + 0.02, y0, back), V(x0 + 0.02, top, back), V(x0 + 0.02, top, z), paint(wall));
  b.quad(V(x1 - 0.02, y0, back), V(x1 - 0.02, y0, z), V(x1 - 0.02, top, z), V(x1 - 0.02, top, back), paint(wall));
  const zs = back + 0.02; // the face of the back wall
  // goods are flat fronts and tops, not closed boxes: the room is seen from one side only
  const front = (xa, ya, xb, yb, zz, c) => b.quad(V(xa, ya, zz), V(xb, ya, zz), V(xb, yb, zz), V(xa, yb, zz), paint(c));
  const lid = (xa, xb, y, za, zb, c) => b.quad(V(xa, y, zb), V(xb, y, zb), V(xb, y, za), V(xa, y, za), paint(c));
  const item = (xa, ya, xb, yb, za, zb, c) => front(xa, ya, xb, yb, zb, c); // only the face one sees
  const board = (xa, ya, xb, yb, za, zb, c) => { front(xa, ya, xb, yb, zb, c); lid(xa, xb, yb, za, zb, c); };
  const shelf = (a, c, h) => board(a, y0 + h - 0.06, c, y0 + h, zs, zs + 0.34, '#5a3a22');
  // muted packaging, pottery and cloth: the colours of real stock, not of toy blocks
  const stock = {
    gold: ['#e8b838', '#d8a42c', '#a81a1c'], tea: ['#8a3424', '#2e5442', '#a8823a', '#d4c6a4', '#4a2c1c'], herb: ['#c8bc98', '#9a7448', '#6e8478', '#8a4a2a', '#d8ceb0'],
    nest: ['#94161a', '#c89a34', '#e4dac2', '#6a1216'], food: ['#e4dece', '#a8b4b8', '#9a3a28', '#c89a3c', '#6e7a54'],
    store: ['#b0895e', '#7a5438', '#cabc9e', '#94402c', '#56684a', '#b08c44', '#5e6c78', '#d8d0bc', '#6e3628', '#3e4a58'],
  }[trade];
  // shelf units running front to back along the side walls and between the bays: driving past, the eye
  // runs along the street into the shops, so these are what it reads first
  const unit = (x, face) => { // goods on the side of x that faces `face` (+1 or -1 along x)
    const xf = x + face * 0.22, z0 = back + 0.4, z1 = z - 0.3;
    const side = (za, zb, ya, yb, at, c) => (face > 0 ? b.quad(V(at, ya, zb), V(at, ya, za), V(at, yb, za), V(at, yb, zb), paint(c)) : b.quad(V(at, ya, za), V(at, ya, zb), V(at, yb, zb), V(at, yb, za), paint(c)));
    side(z0, z1, y0, y0 + 2.36, x + face * 0.01, '#3a2616');
    side(z0, z1, y0, y0 + 0.3, xf, '#5a3a22');
    for (const h of [0.55, 1.12, 1.7]) {
      side(z0, z1, y0 + h - 0.045, y0 + h, xf + face * 0.02, '#8a5c36');
      let col = take(stock);
      for (let zz = z0 + 0.04; zz < z1 - 0.12; ) { // wares stand in rows of a kind, a gap now and then
        const w = 0.17 + rnd() * 0.2, hh = 0.18 + rnd() * 0.3;
        if (rnd() < 0.45) col = take(stock);
        if (rnd() < 0.9) {
          side(zz, Math.min(z1, zz + w), y0 + h, y0 + h + hh, xf - face * rnd() * 0.05, col);
          if (rnd() < 0.2) side(zz + w * 0.2, Math.min(z1, zz + w * 0.8), y0 + h + hh * 0.3, y0 + h + hh * 0.6, xf + face * 0.008, '#d8ccac');
        }
        zz += w + 0.018;
      }
    }
    front(Math.min(x, xf), y0, Math.max(x, xf), y0 + 2.36, z1, '#5a3a22');
    for (const zz of [z0 + (z1 - z0) * 0.5, z1 - 0.03]) side(zz - 0.025, zz + 0.025, y0, y0 + 2.36, xf + face * 0.03, '#6e4a2c');
  };
  unit(x0 + 0.05, 1); unit(x1 - 0.05, -1);
  for (let i = 0; i < bays; i++) {
    const a = x0 + i * bw + 0.22, c = x0 + (i + 1) * bw - 0.22, mid = (a + c) / 2;
    if (i) { unit(a - 0.22, 1); unit(a - 0.22, -1); }
    // things hung from the lintel by the pillar: bags of dried goods, red packets, festive charms
    for (const hx of [a + 0.06, c - 0.06]) {
      let y = top - 0.26;
      for (let k = 0, n = 2 + ((rnd() * 3) | 0); k < n; k++) {
        const hh = 0.16 + rnd() * 0.14;
        front(hx - 0.07, y - hh, hx + 0.07, y - 0.02, z - 0.08, trade === 'gold' ? (k % 2 ? '#f4c038' : '#b4141a') : take(stock));
        y -= hh + 0.015;
      }
    }
    if (trade === 'gold') {
      // necklaces on red velvet boards in rows, trays of rings and bangles, gilt frames
      for (const h of [1.25, 1.85]) {
        for (let x = a + 0.22; x < c - 0.1; x += 0.42) {
          front(x - 0.14, y0 + h, x + 0.14, y0 + h + 0.48, zs, '#7a0c14');
          for (let k = 0; k < 5; k++) {
            const t = k / 4, px = x - 0.1 + 0.2 * t, py = y0 + h + 0.4 - 0.24 * Math.sin(Math.PI * t);
            front(px - 0.028, py - 0.028, px + 0.028, py + 0.028, zs + 0.01, k === 2 ? '#ffe680' : '#f2bc34');
          }
          front(x - 0.04, y0 + h + 0.05, x + 0.04, y0 + h + 0.15, zs + 0.01, '#f6c844');
        }
      }
      front(a, y0 + 2.36, c, y0 + 2.45, zs + 0.01, '#e8b830');
    } else if (trade === 'tea' || trade === 'herb' || trade === 'nest') {
      for (const h of [0.95, 1.45, 1.95]) {
        shelf(a, c, h);
        let col = take(stock);
        for (let x = a + 0.04; x < c - 0.2; ) { // tins, jars and gift boxes with their labels, in rows of a kind
          const w = trade === 'nest' ? 0.26 + rnd() * 0.18 : 0.19 + rnd() * 0.12, hh = 0.16 + rnd() * 0.24;
          if (rnd() < 0.4) col = take(stock);
          item(x, y0 + h, x + w, y0 + h + hh, zs, zs + 0.2 + rnd() * 0.1, col);
          if (rnd() < 0.2) front(x + w * 0.2, y0 + h + hh * 0.35, x + w * 0.8, y0 + h + hh * 0.62, zs + 0.305, trade === 'nest' ? '#d8b458' : '#d8ccac');
          x += w + 0.025;
        }
      }
      if (trade === 'herb') for (let x = a; x < c - 0.2; x += 0.25) for (let k = 0; k < 2; k++) { front(x, y0 + 0.08 + k * 0.3, x + 0.22, y0 + 0.34 + k * 0.3, zs + 0.3, '#7a4a26'); front(x + 0.08, y0 + 0.18 + k * 0.3, x + 0.14, y0 + 0.23 + k * 0.3, zs + 0.31, '#e8c048'); }
    } else if (trade === 'food') {
      for (const h of [1.7, 2.15]) { shelf(a, c, h); for (let x = a + 0.06; x < c - 0.2; x += 0.27) item(x, y0 + h, x + 0.19, y0 + h + 0.08 + rnd() * 0.14, zs, zs + 0.24, take(stock)); }
      // glossy roast duck and strips of red pork hanging on their rail
      b.beam(V(a, top - 0.55, z - 0.55), V(c, top - 0.55, z - 0.55), 0.03, paint('#b0b4b8'));
      for (let x = a + 0.14; x < c - 0.1; x += 0.26 + rnd() * 0.08) {
        if (rnd() < 0.6) b.lathe(x, top - 1.08, z - 0.55, [[0.001, 0], [0.1, 0.12], [0.06, 0.34], [0.02, 0.53]], paint(take(['#b4521c', '#9c4214', '#c46424'])), { seg: 6 });
        else front(x - 0.035, top - 1.0 - rnd() * 0.12, x + 0.035, top - 0.56, z - 0.54, '#c03420');
      }
    } else {
      for (const h of [0.75, 1.3, 1.85]) {
        shelf(a, c, h);
        let col = take(stock);
        for (let x = a + 0.04; x < c - 0.12; ) {
          const w = 0.16 + rnd() * 0.3;
          if (rnd() < 0.45) col = take(stock);
          if (rnd() < 0.9) item(x, y0 + h, Math.min(c, x + w), y0 + h + 0.12 + rnd() * 0.3, zs, zs + 0.2 + rnd() * 0.1, col);
          x += w + 0.025;
        }
      }
    }
    // the counter at the front: a lit glass case or a table of goods
    const zc = z - 0.62 - rnd() * 0.3;
    b.box(a + 0.05, y0, zc - 0.28, c - 0.05, y0 + 0.62, zc + 0.24, paint(trade === 'gold' ? '#8a1218' : trade === 'food' ? '#c8ccd0' : '#7a5432'));
    b.box(a, y0 + 0.62, zc - 0.32, c, y0 + 0.68, zc + 0.28, paint('#e8e4da'));
    if (trade === 'gold') for (let x = a + 0.1; x < c - 0.2; x += 0.34) { lid(x, x + 0.28, y0 + 0.69, zc - 0.2, zc + 0.16, '#8a1018'); for (let k = 0; k < 6; k++) lid(x + 0.03 + (k % 3) * 0.08, x + 0.07 + (k % 3) * 0.08, y0 + 0.7, zc - 0.15 + Math.floor(k / 3) * 0.15, zc - 0.11 + Math.floor(k / 3) * 0.15, '#f4c038'); }
    else for (let x = a + 0.1; x < c - 0.22; x += 0.24 + rnd() * 0.12) {
      if (rnd() < 0.25) ball(b, x + 0.08, y0 + 0.73, zc, 0.1, paint(take(['#c88a2c', '#8a5a2c', '#b44a2a', '#d8b878', '#6a7a34', '#e0d0a8'])), { seg: 5, steps: 2, sy: 0.6 });
      else item(x, y0 + 0.68, x + 0.16, y0 + 0.76 + rnd() * 0.18, zc - 0.14, zc + 0.12, take(stock));
    }
    // sacks heaped with dried goods by the pavement
    if (trade !== 'gold' && rnd() < 0.3) for (let k = 0; k < 2; k++) {
      const x = a + 0.25 + k * 0.38;
      b.lathe(x, y0, z - 0.3, [[0.12, 0], [0.18, 0.2], [0.16, 0.38]], paint(take(['#d8c8a0', '#b4a07a', '#c8b080'])), { seg: 7 });
      ball(b, x, y0 + 0.38, z - 0.3, 0.14, paint(take(['#a84a2a', '#e0c070', '#6a5030', '#d8d0b0', '#8a2a20'])), { seg: 5, steps: 2, sy: 0.45 });
    }
    lamps.push(V(mid, top - 0.3, z - 1.0), V(mid, y0 + 1.9, zc));
  }
  // the lamps: a tube under each bay's ceiling and a shaded bulb over its counter
  const bulbs = b.p.length / 3;
  for (let i = 0; i < bays; i++) {
    const mid = x0 + (i + 0.5) * bw;
    b.box(mid - 0.55, top - 0.09, z - 1.05, mid + 0.55, top - 0.02, z - 0.95, paint('#fff6e0'), { bottom: true });
    ball(b, mid + 0.35, top - 0.62, z - 0.7, 0.085, paint('#ffe2a0'), { seg: 6, steps: 3 });
    b.beam(V(mid + 0.35, top - 0.55, z - 0.7), V(mid + 0.35, top, z - 0.7), 0.012, paint('#fff0c8'));
  }
  return bulbs;
}
/* Lamp light, baked into the room just built (vertices from `from` on; the bulbs from `bulbs` on): by
   day the paint is lifted, brightest under the lamps, so the goods read inside the shade of the building;
   by night the same points shine as the kit's windows and lanterns do. No material or draw of its own. */
function lightRoom(b, from, bulbs, lamps) {
  for (let i = from; i < b.p.length / 3; i++) {
    const x = b.p[i * 3], y = b.p[i * 3 + 1], z = b.p[i * 3 + 2];
    let near = 1e9;
    for (const l of lamps) near = Math.min(near, (x - l.x) ** 2 + (y - l.y) ** 2 + (z - l.z) ** 2);
    const bulb = i >= bulbs, lamp = bulb ? 2.4 : Math.exp(-near / 1.4), warm = [1, 0.86, 0.66];
    for (let k = 0; k < 3; k++) {
      const c = b.c[i * 3 + k];
      b.g[i * 3 + k] = c * warm[k] * (0.12 + 0.6 * lamp);
      b.c[i * 3 + k] = c * (1 + (1.55 * lamp + 0.55) * warm[k]);
    }
  }
}
// one open bay of a `deep` shopfront: never the same wall of shelves twice
function deepBay(b, rnd, a, c, y0, top, z, back, frame) {
  const w = c - a, flip = rnd() < 0.5, at = (u) => (flip ? c - u * w : a + u * w);
  const box = (u0, u1, ya, yb, za, zb, mat) => b.box(Math.min(at(u0), at(u1)), y0 + ya, za, Math.max(at(u0), at(u1)), y0 + yb, zb, mat);
  const goods = () => ({ l: 'paint', c: pick(rnd, SHOP_GOODS), glow: 0.1 });
  // the door to the stairs, a strip light over the room
  box(0.66, 0.9, 0, 2.05, back, back + 0.03, 'wood#241610');
  box(0.66, 0.9, 2.05, 2.13, back, back + 0.06, frame);
  box(0.2, 0.62, top - y0 - 0.34, top - y0 - 0.28, back + 0.5, back + 0.58, { l: 'paint', c: '#eef6e8', glow: 2 });
  // one cabinet in the corner, its shelves unevenly stocked
  const reach = 0.3 + rnd() * 0.16;
  box(0, 0.025, 0, 1.9, back, back + 0.4, frame);
  box(reach - 0.025, reach, 0, 1.9, back, back + 0.4, frame);
  for (const h of [0.55, 1.05, 1.5, 1.9]) {
    box(0, reach, h - 0.04, h, back, back + 0.4, frame);
    if (h > 1.6) continue;
    for (let u = 0.04; u < reach - 0.08; u += 0.09 + rnd() * 0.07) if (rnd() < 0.75) box(u, Math.min(reach - 0.03, u + 0.06 + rnd() * 0.05), h, h + 0.12 + rnd() * 0.24, back + 0.08, back + 0.3, goods());
  }
  // a pendant calendar or a framed picture on the bare wall
  box(reach + 0.08, reach + 0.2, 1.35, 1.85, back, back + 0.03, `paint${pick(rnd, ['#c8342a', '#e8e0cc', '#c8a040'])}`);
  // baskets, brooms and bags hung from the lintel
  if (rnd() < 0.6) for (let u = 0.1; u < 0.6; u += 0.055 + rnd() * 0.06) box(u, u + 0.03 + rnd() * 0.02, top - y0 - 0.34 - (0.2 + rnd() * 0.4), top - y0 - 0.26, z - 0.22, z - 0.17, goods());
  // the counter stands out in the room, things on it
  const zc = z - 1.15 - rnd() * 0.3;
  box(0.12, 0.62, 0, 0.82, zc - 0.25, zc + 0.2, frame);
  box(0.1, 0.64, 0.82, 0.88, zc - 0.3, zc + 0.26, 'wood#a87c4c');
  for (let u = 0.16; u < 0.54; u += 0.1 + rnd() * 0.08) if (rnd() < 0.7) box(u, u + 0.06, 0.88, 0.96 + rnd() * 0.2, zc - 0.14, zc + 0.08, goods());
  // at the pavement: sacks and jars in one corner, or crates stacked there, and a stool
  if (rnd() < 0.55) {
    for (let k = 0, n = 2 + ((rnd() * 3) | 0); k < n; k++) b.lathe(at(0.08 + k * 0.13), y0, z - 0.34 - rnd() * 0.3, [[0.13, 0], [0.21, 0.22], [0.16, 0.44], [0.09, 0.5]], `fabric${pick(rnd, ['#d8c8a0', '#8a6a44', '#b4a07a', '#6a3a22'])}`, { seg: 9 });
  } else {
    for (let k = 0, n = 2 + ((rnd() * 2) | 0); k < n; k++) { const u = 0.04 + (k === 2 ? 0.05 + rnd() * 0.08 : k * 0.18), h = k === 2 ? 0.3 : 0, s = 0.11 + rnd() * 0.05, t = k === 2 ? 0.2 : 0.2 + rnd() * 0.1; box(u, u + s, h, h + t, z - 0.62 + rnd() * 0.08, z - 0.24, `wood${pick(rnd, ['#b8905c', '#8a6a44', '#a87c4c'])}`); }
  }
  if (rnd() < 0.7) b.cyl(at(0.78), y0, z - 0.55, 0.14, 0.11, 0.46, `paint${pick(rnd, ['#2a6a9a', '#c8342a', '#3a7a4a'])}`, { seg: 8 });
  // the folding steel gate, pushed back to one side (now and then drawn half across)
  const span = rnd() < 0.3 ? 0.46 : 0.12, step = span > 0.3 ? 0.15 : 0.07;
  for (let x = 0; x <= span * w; x += step) box(1 - x / w - 0.008, 1 - x / w, 0, top - y0 - 0.24, z - 0.13, z - 0.1, 'metal#6a6e68');
  for (const h of [0.3, 1.1, top - y0 - 0.5]) box(1 - span, 1, h, h + 0.035, z - 0.135, z - 0.095, 'metal#6a6e68');
}

/* ================================ helpers for the route ================================ */
// call fn(s) every `step` metres of route inside this chunk
const every = (f, step, phase, fn) => {
  for (let s = Math.ceil((f.s0 - phase) / step) * step + phase; s < f.s0 + f.length; s += step) fn(s);
};
// a tree of the forest that grows out of a part: h metres tall, at (x, y, z) of what is being built
const sprout = (b, x, y, z, h, species, extra) => { (b.sprouts ||= []).push({ at: V(x, y, z).applyMatrix4(b.matrix), h, species, ...extra }); };
// A set piece is built on its own, long after the chunk under it: what it stands on is kept free of
// houses and planting while the chunk is made. prints: (half) => { kind: [[ds0, ds1, d0, d1], ...] }
const keepClear = (f, place, prints) => {
  const table = prints(f.half);
  for (const e of place.route.events) {
    for (const [a, b, d0, d1] of table[e.kind] || []) if (e.at + b > f.s0 - 10 && e.at + a < f.s0 + f.length + 10) f.reserve(e.at + a, e.at + b, d0, d1);
  }
};
// Houses stand in long rows as far as the eye can see. Past the near window the engine draws a part's `lod`:
// theirs is the same house without the pieces too small to see from there (bottles, rails, glazing bars).
function farLight(parts, pattern = /_(shop|shopb|old|office|deco|house|neon)\d/, least = 0.22) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const [name, part] of Object.entries(parts)) {
    const g = part.geometry;
    if (part.lod || part.detail || !pattern.test(name) || !g?.attributes?.position) continue;
    const at = g.index ? (i) => g.index.getX(i) : (i) => i, n = g.index ? g.index.count : g.attributes.position.count, keep = [], spans = [];
    if (n < 3600) continue;
    // group by group (walls, boards), so that the light model keeps them apart like the full one
    for (const { start, count, materialIndex } of g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]) {
      const from = keep.length;
      for (let i = start; i + 2 < Math.min(n, start + count); i += 3) {
        const [i0, i1, i2] = [at(i), at(i + 1), at(i + 2)];
        a.fromBufferAttribute(g.attributes.position, i0); b.fromBufferAttribute(g.attributes.position, i1); c.fromBufferAttribute(g.attributes.position, i2);
        if (b.sub(a).cross(c.sub(a)).length() / 2 >= least) keep.push(i0, i1, i2);
      }
      spans.push([from, keep.length - from, materialIndex]);
    }
    const out = new THREE.BufferGeometry();
    for (const [key, attr] of Object.entries(g.attributes)) {
      const size = attr.itemSize, data = new attr.array.constructor(keep.length * size);
      for (let k = 0; k < keep.length; k++) for (let m = 0; m < size; m++) data[k * size + m] = attr.array[keep[k] * size + m];
      out.setAttribute(key, new THREE.BufferAttribute(data, size, attr.normalized));
    }
    if (g.groups.length) for (const span of spans) out.addGroup(...span);
    out.userData = g.userData;
    out.computeBoundingBox(); out.computeBoundingSphere();
    part.lod = out;
  }
  return parts;
}
// parts registry of one destination: add(name, builder), lod(name, builder(far)), small(name, builder)
function partsFor(kit, pk) {
  const parts = {};
  const made = (fn) => {
    let built;
    const [geometry, material] = kit.make((b) => { built = b; fn(b); });
    if (built.sprouts) geometry.userData.sprouts = built.sprouts;
    return [geometry, material];
  };
  return {
    parts,
    // (a part that holds animals gets light ones for the far chunks)
    add: (name, fn, extra) => { const [geometry, material] = made(fn); parts[`${pk}_${name}`] = adopt({ geometry, material, ...extra }); },
    lod: (name, fn, extra) => {
      const [geometry, material] = made((b) => fn(b, false)), [lod] = kit.make((b) => fn(b, true));
      parts[`${pk}_${name}`] = { geometry, material, lod: matchGroups(geometry, lod), ...extra };
    },
    small: (name, fn, extra) => { const [geometry, material] = made(fn); parts[`${pk}_${name}`] = { geometry, material, detail: true, ...extra }; },
    // a soft or thin thing that must not throw shadows
    light: (name, fn) => { const [geometry, material] = made(fn); parts[`${pk}_${name}`] = { geometry, material, castShadow: false }; },
    // a tree or bush: the forest draws it (see standIn in vegetation.js)
    forest: (name, spec) => { parts[`${pk}_${name}`] = { geometry: standIn(spec), material: kit.material, castShadow: false }; },
    // grass, rice and reeds: tufts of cards, only near the car
    tuft: (name, spec) => { parts[`${pk}_${name}`] = { geometry: standIn(spec), material: kit.material, detail: true }; },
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

/* ################################ VẠN LÝ TRƯỜNG THÀNH: Mộ Điền Dục, mùa thu ################################ */
const lin = (pts, x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts[pts.length - 1][1];
};
const curve = (pts, x, k = 50) => (lin(pts, x - k) + 2 * lin(pts, x) + lin(pts, x + k)) / 4;

// where the Wall runs (metres beside the road) and how high its ridge stands above the road
const GW_PATH = [[-200, 205], [0, 200], [900, 170], [1400, 128], [2000, 86], [2700, 74], [3150, 72], [3700, 64], [4050, 24], [4250, 15.5], [4750, 15.5], [4950, 21], [5110, 23], [5180, 14], [5200, 0], [5220, -14], [5300, -34], [5450, -58], [5750, -92], [6150, -125], [6600, -145]];
const GW_RIDGE = [[0, 62], [900, 62], [1400, 55], [2000, 44], [2700, 35], [3700, 30], [4000, 8], [4200, 4], [4750, 4], [5000, 6], [5200, 8], [5350, 24], [5600, 42], [6200, 56], [6600, 56]];
const gwWallD = (s) => curve(GW_PATH, s, 14);
const gwRidge = (s) => curve(GW_RIDGE, s, 80);
const GW_LAKE = 0;
const gwRoad = (s) => 8.5 + 8.5 * smooth(3850, 4750, s) - 6 * smooth(5350, 6400, s) - 2.5 * (smooth(2200, 2750, s) - smooth(3600, 4050, s)) + 0.5 * Math.sin(s / 95);
const gwLakeness = (s) => smooth(2480, 2760, s) * (1 - smooth(3620, 3900, s));
function gwTerrain(s, d, ry) {
  const a = Math.abs(d), side = d < 0 ? -1 : 1;
  let h = ry - 0.45 + smooth(9, 34, a) * 2.6 * fbm(s / 55, d / 55);
  h += smooth(65, 300, a) * (34 + 74 * ridged(s / 310 + side * 3.1, a / 240));
  const wd = gwWallD(s), H = gwRidge(s), width = 17 + H * 0.78, u = (d - wd) / width;
  // high ridges come to a sharp crest with hollow flanks, so that the Wall on top shows from the road below
  const sharp = smooth(24, 50, Math.abs(wd)), rise = sharp ? Math.exp(-lerp(1, 1.15, sharp) * Math.pow(Math.abs(u), lerp(2, 1.3, sharp))) : Math.exp(-u * u);
  h = Math.max(h, ry - 0.5 + H * rise * (1 + 0.07 * fbm(s / 24, d / 24)) + 1.4 * fbm(s / 13, d / 13) * smooth(11, 26, a));
  // the pass: steep shoulders pinch the road at the gate
  h += 11 * smooth(14, 64, a) * Math.exp(-(((s - 5200) / 90) ** 2));
  const lake = d < 0 ? gwLakeness(s) : 0;
  if (lake > 0) {
    const shore = 9 + 5 * fbm(s / 60, 3);
    let y = lerp(ry - 0.4, GW_LAKE - 1.2, smooth(shore, shore + 11, a));
    y = lerp(y, GW_LAKE - 6, smooth(shore + 14, shore + 34, a));
    y = lerp(y, GW_LAKE + 2 + 70 * smooth(215, 420, a) * (0.4 + ridged(s / 200 + 9, a / 170)), smooth(150 + 25 * fbm(s / 120), 215, a));
    h = lerp(h, y, lake);
  }
  // a brook under the little stone bridge
  if (d < -7 && Math.abs(s - 2262) < 11) h -= 2.6 * (1 - smooth(4, 10, Math.abs(s - 2262))) * smooth(7, 10, a);
  return h;
}
const GW_GROUND = {
  verge: ['soil', [1.12, 0.98, 0.74]], land: ['meadow', [1.12, 0.98, 0.58]], shore: ['soil', [0.82, 0.74, 0.58]],
  rock: { above: 40, tint: [0.82, 0.77, 0.66] },
  at: (s, d, y, ry) => (y > ry + 7 && terrain.hash(Math.floor(s / 17) * 3.7 + Math.floor(d / 19) * 11.3) < 0.45 ? ['soil', [0.9, 0.72, 0.42]] : null),
};

const GW_LEAF = (c) => ({ l: 'leaf', c, tint: true });
const GW_TONES = [GW_LEAF('#ffffff'), GW_LEAF('#d8d4cc'), GW_LEAF('#a8a29a')];
const GW_AUTUMN = ['#c8371c', '#e0651c', '#eaa41e', '#d8bc34', '#a8401e', '#8a9a34', '#5e7a30', '#b05a20'];

// a far-off knot of forest: a dozen crowns in one piece
function gwGrove(b, rnd) {
  for (let i = 0; i < 11; i++) {
    const x = (rnd() - 0.5) * 22, z = (rnd() - 0.5) * 22, r = 2.2 + rnd() * 2.4;
    leaves(b, rnd, x, r * 0.75, z, r, r * 0.95, r, 17, r * 0.85, GW_TONES, { shell: 0.6 });
  }
}
function gwPineGrove(b, rnd) {
  for (let i = 0; i < 10; i++) {
    const x = (rnd() - 0.5) * 20, z = (rnd() - 0.5) * 20, h = 5 + rnd() * 4, w = 1.8 + rnd();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU, c = ((k + 1) / 7) * TAU, n = V(Math.cos(a + 0.45), 0.55, Math.sin(a + 0.45)).normalize();
      card(b, V(x + Math.cos(a) * w, 0.6, z + Math.sin(a) * w), V(x + Math.cos(c) * w, 0.6, z + Math.sin(c) * w), V(x, h, z), k % 2 ? 'leaf#33502a' : 'leaf#27421f', n);
    }
  }
}
// persimmon in late autumn: dark crooked boughs, few leaves, hung with orange fruit
function gwPersimmon(b, rnd) {
  const branch = (p, dir, len, r, depth) => {
    const q = p.clone().addScaledVector(dir, len);
    limb(b, p, q, r, r * 0.68, 'bark#5a4a3c', depth ? 6 : 4);
    if (depth === 0) {
      for (let i = 0; i < 3; i++) {
        const at = p.clone().lerp(q, 0.3 + rnd() * 0.7).add(V((rnd() - 0.5) * 0.55, -0.1 - rnd() * 0.15, (rnd() - 0.5) * 0.55));
        ball(b, at.x, at.y, at.z, 0.095, i % 3 ? 'paint#f2841c' : 'paint#e85a14', { seg: 5, steps: 3, sy: 0.82 });
      }
      if (rnd() < 0.55) leaves(b, rnd, q.x, q.y, q.z, 0.4, 0.3, 0.4, 6, 0.2, ['leaf#b8721e', 'leaf#9a4a16', 'leaf#7a5a22']);
      return;
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + rnd() * 2;
      branch(q, dir.clone().multiplyScalar(0.55).add(V(Math.cos(a) * 0.8, 0.35 + rnd() * 0.3, Math.sin(a) * 0.8)).normalize(), len * 0.76, r * 0.66, depth - 1);
    }
  };
  branch(V(0, -0.2, 0), V(0.05, 1, 0).normalize(), 1.6, 0.2, 3);
}
// bundles of yellow corn drying on a rack, the autumn sight of north-China yards
function gwCornRack(b, rnd) {
  for (const x of [-1.5, 0, 1.5]) b.beam(V(x, 0, 0), V(x, 1.75, 0), 0.09, 'wood#7a5a3a');
  for (const y of [0.55, 1.1, 1.65]) {
    b.beam(V(-1.6, y, 0), V(1.6, y, 0), 0.07, 'wood#7a5a3a');
    for (let x = -1.45; x < 1.45; x += 0.11) {
      const z = (rnd() < 0.5 ? -1 : 1) * 0.08, len = 0.26 + rnd() * 0.08;
      limb(b, V(x, y, z), V(x + (rnd() - 0.5) * 0.06, y - len, z * 1.5), 0.045, 0.028, rnd() < 0.7 ? 'paint#e8ae22' : 'paint#f0c63c', 5);
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = -1 + rnd() * 2, z = 0.55 + rnd() * 0.7, y = 0.07 + rnd() * 0.1;
    limb(b, V(x, y, z), V(x + 0.26, y + 0.02, z + (rnd() - 0.5) * 0.2), 0.045, 0.03, 'paint#e4a81e', 5);
  }
}
// the village stone mill: a roller on a round bed stone, pushed round by its pole
function gwMill(b, rnd) {
  b.cyl(0, -0.3, 0, 1.0, 0.95, 0.92, 'rubble#a49c8c', { seg: 16 });
  b.cyl(0, 0.62, 0, 1.3, 1.3, 0.18, 'stone#c2bcae', { seg: 24 });
  limb(b, V(0.2, 1.15, 0), V(1.1, 1.15, 0), 0.34, 0.34, 'stone#a8a294', 16);
  for (const x of [0.2, 1.1]) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, c = ((i + 1) / 16) * TAU, P = (t) => V(x, 1.15 + Math.sin(t) * 0.34, Math.cos(t) * 0.34);
    b.tri(V(x, 1.15, 0), P(x > 0.5 ? c : a), P(x > 0.5 ? a : c), 'stone#bcb6a6');
  }
  b.cyl(0, 0.8, 0, 0.07, 0.07, 0.7, 'wood#5a3a24', { seg: 8 });
  b.beam(V(0, 1.45, 0), V(1.25, 1.45, 0), 0.07, 'wood#6a4a30').beam(V(1.2, 1.45, 0), V(1.2, 1.15, 0), 0.06, 'wood#6a4a30');
  b.beam(V(0, 1.45, 0), V(-2.0, 1.2, 0), 0.08, 'wood#8a6a42');
  for (let i = 0; i < 110; i++) { const a = rnd() * TAU, k = 0.35 + rnd() * 0.85; ball(b, Math.cos(a) * k, 0.82, Math.sin(a) * k, 0.028, i % 3 ? 'paint#e8b42a' : 'paint#f0cc50', { seg: 4, steps: 2 }); }
}
// bulging woven sacks of chestnuts, one spilling open
function gwSacks(b, rnd) {
  for (const [x, z, k] of [[0, 0, 1], [0.62, 0.15, 0.85], [0.2, 0.6, 0.7]]) {
    b.lathe(x, 0, z, [[0.2 * k, 0], [0.36 * k, 0.16 * k], [0.34 * k, 0.55 * k], [0.19 * k, 0.72 * k], [0.24 * k, 0.8 * k]], 'fabric#b09668', { seg: 11 });
  }
  for (let i = 0; i < 60; i++) ball(b, -0.55 + rnd() * 0.5, 0.05 + rnd() * 0.08, 0.2 + rnd() * 0.5, 0.045, i % 4 ? 'paint#6a3216' : 'paint#8a4a20', { seg: 5, steps: 3 });
}
// grey-brick courtyard house of the Beijing hills: low, tiled, red door with New-Year couplets left up
function gwHouse(b, v, { board, couplet, fu }) {
  const w = [10.5, 8.6, 9.4][v], d = 5.6, h = 2.95, brick = ['stone#b2aca2', 'stone#c0b8ac', 'stone#a6a49e'][v];
  b.box(-w / 2 - 0.15, -1.5, -d / 2 - 0.15, w / 2 + 0.15, 0.35, d / 2 + 0.15, 'stone#8d867a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.35, z: d / 2, floors: 1, fh: h, bays: 3, wall: brick, win: 'lattice#8a3022', ww: 0.66, wh: 0.52, frame: 'wood#6a2418', door: 1, doorFill: 'door#b8281c', cornice: false });
  sidesAndBack(b, w, d, h, brick, { y0: 0.35 });
  // gable ends and back carry their own small barred windows and a stone plinth
  for (const s of [-1, 1]) b.at((s * w) / 2, 0, 0, (s * Math.PI) / 2, () => {
    b.quad(V(-0.6, 1.5, 0.03), V(0.6, 1.5, 0.03), V(0.6, 2.45, 0.03), V(-0.6, 2.45, 0.03), 'lattice#7a3a22');
    b.box(-0.72, 1.38, 0, 0.72, 1.5, 0.12, 'stone#c8c2b4').box(-0.72, 2.45, 0, 0.72, 2.56, 0.12, 'stone#c8c2b4');
    b.box(-d / 2, 0.35, 0, d / 2, 1.0, 0.08, 'stone#8d867a');
  });
  b.at(0, 0, -d / 2, Math.PI, () => { for (const x of [-w / 4, w / 4]) b.quad(V(x - 0.5, 1.6, 0.03), V(x + 0.5, 1.6, 0.03), V(x + 0.5, 2.4, 0.03), V(x - 0.5, 2.4, 0.03), 'lattice#6a3020'); });
  // the little roofed gate of the yard
  for (const x of [-1.3, 1.3]) b.box(x - 0.28, -1, d / 2 + 2.5, x + 0.28, 2.5, d / 2 + 3.05, brick);
  eastRoof(b, 0, 2.5, d / 2 + 2.78, 3.2, 0.9, 0.7, { tile: 'darktile#80807a', over: 0.4, lift: 0.25, rafters: null, under: 'wood#5a3020' });
  b.box(-1.02, 2.2, d / 2 + 2.62, 1.02, 2.5, d / 2 + 2.92, 'wood#8a2418');
  b.sign(couplet, -1.02, 1.6, d / 2 + 0.02, { width: 0.26, back: false }).sign(couplet, 1.02, 1.6, d / 2 + 0.02, { width: 0.26, back: false });
  b.sign(fu, 0, 3.0, d / 2 + 0.02, { width: 0.5, back: false });
  b.gable(0, h + 0.35, 0, w, d, 1.55, 'darktile#8a8a86', { over: 0.55, wall: brick, under: 'wood#6a3a24' });
  for (let x = -w / 2 + 0.3; x <= w / 2 - 0.2; x += 0.42) b.beam(V(x, h + 0.3, d / 2), V(x, h + 0.02, d / 2 + 0.5), 0.07, 'wood#5a3020');
  for (const s of [-1, 1]) b.beam(V(s * w / 2 * 1.04, h + 1.92, 0), V(s * (w / 2 + 0.55), h + 2.25, 0), 0.16, 'darktile#6e6e6a');
  // lanterns by the door and the yard wall with its own little tiled coping
  for (const s of [-1, 1]) {
    ball(b, s * 0.95, 2.62, d / 2 + 0.35, 0.2, { l: 'fabric', c: '#d8231a', glow: 1.2 }, { seg: 10, steps: 6, sy: 0.82 });
    b.beam(V(s * 0.95, 2.77, d / 2 + 0.35), V(s * 0.95, 3.05, d / 2 + 0.1), 0.02, 'metal#3a3a3a').beam(V(s * 0.95, 2.45, d / 2 + 0.35), V(s * 0.95, 2.25, d / 2 + 0.35), 0.05, 'fabric#d8a02a');
  }
  for (const s of [-1, 1]) {
    b.box(s * 1.55, -1.2, d / 2 + 2.6, s * (w / 2 + 0.6), 1.5, d / 2 + 2.95, brick);
    b.box(s * 1.55, 1.5, d / 2 + 2.52, s * (w / 2 + 0.66), 1.66, d / 2 + 3.03, 'darktile#77746e');
  }
  if (board) b.sign(board, -w / 2 + 1.5, 2.95, d / 2 + 0.06, { width: 2.1, back: true, edge: 'wood#4a2418' });
}
// stone memorial archway (pailou) with three bays and tiled caps
function gwPaifang(b, sign) {
  for (const x of [-7.2, -4.4, 4.4, 7.2]) {
    const tall = Math.abs(x) < 5 ? 7 : 5.2;
    b.box(x - 0.34, -1, -0.34, x + 0.34, tall, 0.34, 'stone#c6c0b2');
    b.box(x - 0.6, -1, -0.65, x + 0.6, 0.75, 0.65, 'stone#a8a294');
    b.lathe(x, 0.75, 0.5, [[0.3, 0], [0.34, 0.22], [0.22, 0.44], [0.001, 0.5]], 'stone#b4aea0', { seg: 10 });
  }
  b.box(-4.4, 5.3, -0.22, 4.4, 5.75, 0.22, 'stone#c6c0b2').box(-4.4, 6.55, -0.22, 4.4, 6.95, 0.22, 'stone#c6c0b2');
  eastRoof(b, 0, 7.15, 0, 7.2, 0.9, 0.85, { tile: 'darktile#8a8a86', over: 0.55, lift: 0.42, rafters: null, under: 'stone#9a9488' });
  for (const s of [-1, 1]) {
    b.box(s * 4.4, 4.0, -0.18, s * 7.2, 4.4, 0.18, 'stone#c6c0b2').box(s * 4.4, 4.75, -0.18, s * 7.2, 5.1, 0.18, 'stone#c6c0b2');
    eastRoof(b, s * 5.8, 5.3, 0, 2.4, 0.7, 0.6, { tile: 'darktile#8a8a86', over: 0.4, lift: 0.3, rafters: null, under: 'stone#9a9488' });
  }
  b.sign(sign, 0, 6.15, 0.24, { width: 4.4, back: false }).at(0, 0, 0, Math.PI, () => b.sign(sign, 0, 6.15, 0.24, { width: 4.4, back: false }));
}
// a red-columned hexagonal pavilion with a curved tiled roof
function gwPavilion(b, { tile = 'darktile#7c7e7a', col = 'wood#9a2a1c', base = 'stone#b4ac9c' } = {}) {
  b.cyl(0, -2.5, 0, 3.3, 3.3, 2.95, base, { seg: 6 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6, c = ((i + 1) / 6) * TAU + Math.PI / 6;
    const P = (r, ang, y) => V(Math.sin(ang) * r, y, Math.cos(ang) * r);
    b.cyl(Math.sin(a) * 2.6, 0.45, Math.cos(a) * 2.6, 0.13, 0.12, 2.9, col, { seg: 8 });
    if (i !== 0) { b.beam(P(2.6, a, 1.05), P(2.6, c, 1.05), 0.1, col); b.beam(P(2.6, a, 0.7), P(2.6, c, 0.7), 0.06, col); }
    b.beam(P(2.6, a, 3.05), P(2.6, c, 3.05), 0.22, 'wood#2f5a6a').beam(P(2.6, a, 2.78), P(2.6, c, 2.78), 0.08, 'wood#c9a23a');
    // roof sector: concave, upturned at the corners
    const ring = (t, mid) => {
      const r = 4.0 * (1 - t) + 0.08, y = 3.25 + 2.1 * Math.pow(t, 1.35) + (mid ? 0 : 0.55 * Math.pow(1 - t, 3));
      return mid ? P(r * 0.93, (a + c) / 2, y) : null;
    };
    for (let k = 0; k < 5; k++) {
      const t0 = k / 5, t1 = (k + 1) / 5;
      const e = (t, ang) => P(4.0 * (1 - t) + 0.08, ang, 3.25 + 2.1 * Math.pow(t, 1.35) + 0.55 * Math.pow(1 - t, 3));
      b.quad(e(t0, a), ring(t0, true), ring(t1, true), e(t1, a), tile, { double: true });
      b.quad(ring(t0, true), e(t0, c), e(t1, c), ring(t1, true), tile, { double: true });
      b.beam(e(t0, a), e(t1, a), 0.16, 'darktile#5c5e5a');
    }
  }
  ball(b, 0, 5.55, 0, 0.24, 'paint#c9a23a', { seg: 9, steps: 6 });
  b.cyl(0, 5.7, 0, 0.06, 0.01, 0.45, 'paint#c9a23a', { seg: 6 });
}
// a Ming watchtower; y = 0 is the walkway, the front (+z) faces outwards
function gwTower(b, house) {
  const brick = 'stone#aca698', dark = 'paint#211d18';
  b.box(-5.2, -16, -4.7, 5.2, 0.25, 4.7, brick);
  b.box(-5.35, -0.15, -4.85, 5.35, 0.15, 4.85, 'stone#c2bcae');
  b.box(-4.6, 0.25, -4.1, 4.6, 4.9, 4.1, brick);
  const arch = (x, y, w, h) => {
    b.quad(V(x - w / 2, y, 0.02), V(x + w / 2, y, 0.02), V(x + w / 2, y + h, 0.02), V(x - w / 2, y + h, 0.02), dark);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI, c = ((i + 1) / 6) * Math.PI;
      b.tri(V(x, y + h, 0.02), V(x + Math.cos(a) * w / 2, y + h + Math.sin(a) * w / 2, 0.02), V(x + Math.cos(c) * w / 2, y + h + Math.sin(c) * w / 2, 0.02), dark);
      b.beam(V(x + Math.cos(a) * (w / 2 + 0.09), y + h + Math.sin(a) * (w / 2 + 0.09), 0.05), V(x + Math.cos(c) * (w / 2 + 0.09), y + h + Math.sin(c) * (w / 2 + 0.09), 0.05), 0.17, 'stone#c9c3b4');
    }
  };
  for (const [ry, half, xs] of [[0, 4.1, [-2.7, 0, 2.7]], [Math.PI, 4.1, [-2.7, 0, 2.7]], [Math.PI / 2, 4.6, [-1.7, 1.7]], [-Math.PI / 2, 4.6, [-1.7, 1.7]]]) {
    b.at(0, 0, 0, ry, () => b.at(0, 0, half, 0, () => xs.forEach((x, i) => arch(x, i === 1 && xs.length === 3 ? 0.5 : 1.7, i === 1 && xs.length === 3 ? 1.1 : 0.9, i === 1 && xs.length === 3 ? 1.6 : 1.0))));
  }
  b.box(-4.85, 4.9, -4.35, 4.85, 5.2, 4.35, 'stone#c2bcae').box(-4.6, 5.2, -4.1, 4.6, 5.55, 4.1, brick);
  for (let x = -4.6; x < 4.5; x += 1.55) for (const z of [-4.1, 3.65]) b.box(x, 5.55, z, x + 1.0, 6.5, z + 0.45, brick);
  for (let z = -3.2; z < 3.0; z += 1.55) for (const x of [-4.6, 4.15]) b.box(x, 5.55, z, x + 0.45, 6.5, z + 1.0, brick);
  if (house) {
    b.box(-2.6, 5.4, -2.2, 2.6, 7.5, 2.2, brick);
    for (const s of [-1, 1]) b.at(0, 0, s * 2.21, s > 0 ? 0 : Math.PI, () => { arch(-1.2, 5.9, 0.7, 0.8); arch(1.2, 5.9, 0.7, 0.8); });
    eastRoof(b, 0, 7.5, 0, 5.2, 4.4, 1.7, { tile: 'darktile#85857f', over: 0.7, lift: 0.4, rafters: null, under: 'stone#8a8478' });
  }
}
// the Wall itself: tapered masonry, paved walk, low inner parapet, crenellated outer one
function gwWallRun(b, pts, { H = 6.2, merlons = true, close = false } = {}) {
  const stone = 'stone#ada697', foot = 'stone#8e877a', cope = 'stone#c4beb0', walk = 'paving#b9b1a0';
  const frame = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)].c, c = pts[Math.min(pts.length - 1, i + 1)].c;
    const t = V(c.x - a.x, 0, c.z - a.z).normalize(), n = V(-t.z, 0, t.x);
    if (n.x * pts[i].out < 0) n.negate();
    return { ...p, n, t };
  });
  const P = (f, across, y) => V(f.c.x + f.n.x * across, y, f.c.z + f.n.z * across);
  // one face of a band between two cross-sections, facing sign * n
  const band = (p, q, a0, y0p, y0q, a1, y1p, y1q, mat, sign) => {
    if (sign > 0) b.quad(P(p, a0, y0p), P(q, a0, y0q), P(q, a1, y1q), P(p, a1, y1p), mat, { double: true });
    else b.quad(P(q, a0, y0q), P(p, a0, y0p), P(p, a1, y1p), P(q, a1, y1q), mat, { double: true });
  };
  for (let i = 0; i < frame.length - 1; i++) {
    const p = frame[i], q = frame[i + 1], tp = p.g + H, tq = q.g + H;
    for (const s of [-1, 1]) {
      const wb = s * 3.25, wm = s * 3.0, wt = s * 2.6;
      band(p, q, wb, p.g - 3.5, q.g - 3.5, wm, p.g + 1.5, q.g + 1.5, foot, s);
      band(p, q, wm, p.g + 1.5, q.g + 1.5, wt, tp, tq, stone, s);
      // string course under the parapet
      band(p, q, wt + s * 0.16, tp - 0.12, tq - 0.12, wt + s * 0.16, tp + 0.1, tq + 0.1, cope, s);
    }
    b.quad(P(p, -2.6, tp), P(q, -2.6, tq), P(q, 2.6, tq), P(p, 2.6, tp), walk, { double: true });
    for (const [s, h] of [[-1, 1.05], [1, merlons ? 0.95 : 1.05]]) {
      band(p, q, s * 2.6, tp, tq, s * 2.6, tp + h, tq + h, stone, s);
      band(p, q, s * 2.18, tp, tq, s * 2.18, tp + h, tq + h, stone, -s);
      b.quad(P(p, s * 2.14, tp + h), P(q, s * 2.14, tq + h), P(q, s * 2.66, tq + h), P(p, s * 2.66, tp + h), cope, { double: true });
    }
    if (merlons) {
      const len = Math.hypot(q.c.x - p.c.x, q.c.z - p.c.z), count = Math.max(1, Math.round(len / 1.7));
      for (let k = 0; k < count; k++) {
        const u0 = (k + 0.12) / count, u1 = (k + 0.74) / count;
        const at = (u) => ({ c: p.c.clone().lerp(q.c, u), n: p.n.clone().lerp(q.n, u), g: lerp(p.g, q.g, u) });
        const m = at(u0), o = at(u1), mt = m.g + H + 0.95, ot = o.g + H + 0.95;
        band(m, o, 2.6, mt, ot, 2.6, mt + 0.75, ot + 0.75, stone, 1);
        band(m, o, 2.2, mt, ot, 2.2, mt + 0.75, ot + 0.75, stone, -1);
        b.quad(P(m, 2.16, mt + 0.78), P(o, 2.16, ot + 0.78), P(o, 2.66, ot + 0.78), P(m, 2.66, mt + 0.78), cope, { double: true });
        for (const [e, et] of [[m, mt], [o, ot]]) b.quad(P(e, 2.2, et), P(e, 2.6, et), P(e, 2.6, et + 0.75), P(e, 2.2, et + 0.75), stone, { double: true });
      }
    }
    if (close) {
      // loopholes and stone water spouts on the face beside the road
      const at = { c: p.c.clone().lerp(q.c, 0.5), n: p.n, g: lerp(p.g, q.g, 0.5) };
      const u = at.g + H - 1.15, face = -2.72;
      b.quad(P(at, face - 0.03, u - 0.25), P({ ...at, c: at.c.clone().addScaledVector(p.t, 0.22) }, face - 0.03, u - 0.25), P({ ...at, c: at.c.clone().addScaledVector(p.t, 0.22) }, face - 0.03, u + 0.3), P(at, face - 0.03, u + 0.3), 'paint#2a251f', { double: true });
      if (i % 3 === 0) b.beam(P(at, -2.6, at.g + H - 0.2), P(at, -3.45, at.g + H - 0.42), 0.2, cope);
    }
  }
}
function gwGate(b, sign, plaque) {
  const stone = 'stone#aca596', cope = 'stone#c4beb0';
  // the pass fort: a massive base pierced by an arched way wide enough for the road
  const R = 4.9, spring = 3.6, H = 11;
  for (const s of [-1, 1]) {
    b.box(s * R, -4, -5.5, s * 14, H, 5.5, stone);
    b.box(s * R, -4, -5.8, s * 14.3, 1.3, 5.8, 'stone#8e877a');
  }
  const N = 16;
  for (let i = 0; i < N; i++) {
    const a = Math.PI - (i / N) * Math.PI, c = Math.PI - ((i + 1) / N) * Math.PI;
    const p = [Math.cos(a) * R, spring + Math.sin(a) * R], q = [Math.cos(c) * R, spring + Math.sin(c) * R];
    for (const z of [-5.5, 5.5]) {
      const front = z > 0;
      const quad = [V(p[0], p[1], z), V(q[0], q[1], z), V(q[0], H, z), V(p[0], H, z)];
      if (front) b.quad(...quad, stone); else b.quad(quad[1], quad[0], quad[3], quad[2], stone);
      b.beam(V(Math.cos(a) * (R + 0.3), spring + Math.sin(a) * (R + 0.3), z), V(Math.cos(c) * (R + 0.3), spring + Math.sin(c) * (R + 0.3), z), 0.62, i % 2 ? cope : 'stone#b8b2a3');
    }
    b.quad(V(p[0], p[1], -5.5), V(q[0], q[1], -5.5), V(q[0], q[1], 5.5), V(p[0], p[1], 5.5), 'stone#97907f', { double: true });
  }
  b.box(-14.3, H, -5.85, 14.3, H + 0.45, 5.85, cope);
  for (const z of [-5.8, 5.3]) {
    b.box(-14.3, H + 0.45, z, 14.3, H + 1.25, z + 0.5, stone);
    for (let x = -14.3; x < 13.6; x += 1.7) b.box(x, H + 1.25, z, x + 1.05, H + 2.05, z + 0.5, stone);
  }
  for (const x of [-14.3, 13.8]) b.box(x, H + 0.45, -5.3, x + 0.5, H + 1.7, 5.3, stone);
  // two-storey gate tower of red timber with swept roofs
  const hall = (y, w, d, h, roofRise, over) => {
    b.box(-w / 2, y, -d / 2 + 0.3, w / 2, y + h, d / 2 - 0.3, 'wood#8a2418');
    for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 7) for (const z of [-d / 2, d / 2]) b.cyl(x, y, z, 0.2, 0.19, h, 'wood#a02c1c', { seg: 9 });
    for (const z of [-d / 2 + 0.31, d / 2 - 0.31]) for (let i = 0; i < 7; i++) {
      const x0 = -w / 2 + (i * w) / 7 + 0.3, x1 = x0 + w / 7 - 0.6, zz = z > 0 ? z + 0.02 : z - 0.02;
      const q = [V(x0, y + 0.4, zz), V(x1, y + 0.4, zz), V(x1, y + h - 0.45, zz), V(x0, y + h - 0.45, zz)];
      if (z > 0) b.quad(...q, 'lattice#a04228'); else b.quad(q[1], q[0], q[3], q[2], 'lattice#a04228');
    }
    for (const z of [-d / 2, d / 2]) { b.beam(V(-w / 2, y + h - 0.15, z), V(w / 2, y + h - 0.15, z), 0.32, 'wood#2f5a6a'); brackets(b, -w / 2 + 0.4, w / 2 - 0.4, y + h, z, { step: 1.3 }); }
    eastRoof(b, 0, y + h + 0.55, 0, w + 0.6, d + 0.6, roofRise, { tile: 'darktile#7e807a', over, lift: 0.85, sag: 0.32, gap: 0.6, seg: 8 });
  };
  hall(H + 0.45, 17, 7.2, 4, 1.5, 1.5);
  hall(H + 5.6, 12.5, 5.2, 2.9, 2.6, 1.5);
  b.sign(plaque, 0, H + 7.2, 3.02, { width: 2.8, back: true, edge: 'wood#c9a23a' });
  b.at(0, 0, 0, Math.PI, () => b.sign(plaque, 0, H + 7.2, 3.02, { width: 2.8, back: true, edge: 'wood#c9a23a' }));
  for (const [z, ry] of [[5.52, 0], [-5.52, Math.PI]]) b.at(0, 0, 0, ry, () => b.sign(sign, 0, 9.65, 5.62, { width: 3.6, back: true, edge: 'stone#8e877a' }));
}
// stone tablet carried on the back of the dragon-turtle Bixi
function gwStele(b, sign) {
  b.box(-1.7, -1, -1.3, 1.7, 0.3, 1.3, 'stone#9a9486');
  limb(b, V(0, 0.62, -0.7), V(0, 0.62, 0.7), 0.55, 0.55, 'stone#aaa494', 10);
  ball(b, 0, 0.62, -0.7, 0.55, 'stone#aaa494'); ball(b, 0, 0.62, 0.7, 0.55, 'stone#aaa494');
  ball(b, 0, 0.85, 1.35, 0.3, 'stone#b2ac9c', { seg: 10, steps: 6 });
  for (const x of [-1, 1]) for (const z of [-0.6, 0.6]) ball(b, x * 0.6, 0.4, z, 0.2, 'stone#aaa494', { seg: 7, steps: 4 });
  b.box(-0.62, 1.1, -0.17, 0.62, 3.6, 0.17, 'stone#bcb6a6');
  b.dome(0, 3.6, 0, 0.66, 'stone#a49e90', { h: 0.6, seg: 12, steps: 4 });
  b.sign(sign, 0, 2.3, 0.19, { width: 0.66, back: false });
}
function gwStoneLion(b) {
  b.box(-0.55, -1, -0.7, 0.55, 0.9, 0.7, 'stone#a8a294').box(-0.66, 0.9, -0.82, 0.66, 1.05, 0.82, 'stone#bcb6a6');
  limb(b, V(0, 1.45, -0.35), V(0, 1.95, 0.2), 0.42, 0.34, 'stone#c2bcac', 9);
  ball(b, 0, 2.25, 0.3, 0.36, 'stone#c2bcac', { seg: 11, steps: 8 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; ball(b, Math.cos(a) * 0.33, 2.25 + Math.sin(a) * 0.33, 0.17, 0.12, 'stone#aca696', { seg: 7, steps: 4 }); }
  ball(b, 0, 2.17, 0.62, 0.15, 'stone#b6b0a0', { seg: 8, steps: 5 });
  for (const s of [-1, 1]) {
    limb(b, V(s * 0.24, 1.75, 0.3), V(s * 0.25, 1.08, 0.55), 0.13, 0.12, 'stone#c2bcac', 7);
    ball(b, s * 0.34, 1.3, -0.3, 0.27, 'stone#bcb6a6', { seg: 8, steps: 5 });
  }
  ball(b, 0.25, 1.2, 0.62, 0.17, 'stone#b6b0a0', { seg: 8, steps: 5 });
}
function gwShrine(b, sign) {
  b.box(-3.4, -1.5, -2.6, 3.4, 0.5, 2.9, 'stone#958e80');
  b.facade({ x0: -3, x1: 3, y0: 0.5, z: 1.6, floors: 1, fh: 3, bays: 3, wall: 'plaster#a83a2a', win: 'lattice#7a2a1a', ww: 0.6, wh: 0.6, frame: 'wood#4a1a10', door: 1, doorFill: 'door#8a1a10', cornice: false });
  sidesAndBack(b, 6, 3.2, 3, 'plaster#a83a2a', { y0: 0.5 });
  eastRoof(b, 0, 3.5, 0, 6.2, 3.6, 1.6, { tile: 'darktile#7e7c74', over: 0.8, lift: 0.5 });
  b.sign(sign, 0, 3.15, 1.66, { width: 1.5 });
  b.lathe(0, 0.5, 2.5, [[0.45, 0], [0.3, 0.25], [0.5, 0.65], [0.56, 0.95], [0.5, 0.95]], 'metal#4a4a3a', { seg: 12 });
  for (let i = 0; i < 9; i++) b.beam(V((i - 4) * 0.07, 1.35, 2.5), V((i - 4) * 0.09, 1.75, 2.5 + (i % 3 - 1) * 0.06), 0.012, 'wood#c8702a');
}
function gwHives(b, rnd) {
  for (let i = 0; i < 12; i++) {
    const x = (i % 6) * 0.85 - 2.2, z = Math.floor(i / 6) * 1.1 - 0.5, y = 0.22 + rnd() * 0.04;
    b.box(x - 0.27, 0, z - 0.2, x + 0.27, y, z + 0.2, 'stone#8d8678');
    b.box(x - 0.27, y, z - 0.21, x + 0.27, y + 0.42, z + 0.21, i % 3 ? 'wood#b08a54' : 'wood#8a6a40');
    b.box(x - 0.31, y + 0.42, z - 0.25, x + 0.31, y + 0.5, z + 0.25, 'wood#5a4a38');
    b.box(x - 0.06, y + 0.02, z + 0.21, x + 0.06, y + 0.06, z + 0.23, 'paint#15100a');
  }
}
function gwTrike(b) {
  // the three-wheeled farm truck of rural China, front towards -z, loaded with corn
  wheelAt(b, 0, -1.15, 0.3, { w: 0.13 }); wheelAt(b, -0.62, 0.75, 0.3, { w: 0.14 }); wheelAt(b, 0.62, 0.75, 0.3, { w: 0.14 });
  const blue = 'paint#1f5a9a';
  b.box(-0.55, 0.3, -0.55, 0.55, 1.5, 0.05, blue, { bottom: true }).box(-0.58, 1.5, -0.6, 0.58, 1.58, 0.1, blue);
  b.quad(V(0.44, 0.95, -0.56), V(-0.44, 0.95, -0.56), V(-0.44, 1.4, -0.56), V(0.44, 1.4, -0.56), 'glass#8fb0c8');
  b.box(-0.2, 0.55, -1.0, 0.2, 0.85, -0.55, blue);
  b.box(-0.68, 0.45, 0.12, 0.68, 0.58, 1.55, blue, { bottom: true });
  for (const x of [-0.68, 0.62]) b.box(x, 0.58, 0.12, x + 0.06, 0.95, 1.55, blue);
  b.box(-0.68, 0.58, 1.49, 0.68, 0.95, 1.55, blue);
  const r = rng(77);
  for (let i = 0; i < 90; i++) {
    const x = -0.55 + r() * 1.0, z = 0.2 + r() * 1.1, y = 0.65 + r() * 0.42;
    limb(b, V(x, y, z), V(x + 0.24 * (r() - 0.3), y + 0.03, z + 0.2 * (r() - 0.5)), 0.045, 0.03, r() < 0.6 ? 'paint#e8ae22' : 'paint#f2c63a', 4);
  }
  b.box(-0.5, 0.62, -0.62, -0.34, 0.74, -0.57, { l: 'glass', c: '#fff2cc', glow: 1.4 }).box(0.34, 0.62, -0.62, 0.5, 0.74, -0.57, { l: 'glass', c: '#fff2cc', glow: 1.4 });
}
function gwCableCabin(b) {
  b.box(-1.1, -3.4, -0.9, 1.1, -1.5, 0.9, 'paint#e8e4da', { bottom: true });
  for (const z of [-0.91, 0.91]) { const q = [V(-0.95, -2.85, z), V(0.95, -2.85, z), V(0.95, -1.75, z), V(-0.95, -1.75, z)]; if (z > 0) b.quad(...q, 'glass#7a98ac'); else b.quad(q[1], q[0], q[3], q[2], 'glass#7a98ac'); }
  b.box(-1.15, -1.5, -0.95, 1.15, -1.3, 0.95, 'paint#b8341f').box(-1.12, -3.0, -0.92, 1.12, -2.86, 0.92, 'paint#b8341f');
  b.beam(V(0, -1.3, 0), V(0, 0, 0), 0.14, 'metal#55585e');
  b.box(-0.4, -0.1, -0.2, 0.4, 0.14, 0.2, 'metal#55585e');
}

function greatwallInit(assets, kit) {
  const R = kit.rng(101);
  const board = boardMaker(kit), vboard = vertical(kit);
  const P = partsFor(kit, 'gw');
  const signs = {
    village: board('慕田峪村', { w: 4.4, h: 0.62, bg: '#e8e2d2', fg: '#2a1c14' }),
    chestnut: board('糖炒栗子', { w: 2.1, h: 0.5 }),
    farm: board('农家院 · 虹鳟鱼', { w: 2.1, h: 0.45, bg: '#8a1a12' }),
    persimmon: board('磨盘柿', { w: 2.0, h: 0.5, bg: '#7a4a12' }),
    honey: board('土蜂蜜', { w: 1.8, h: 0.45, bg: '#6a4a10' }),
    pass: board('正关台', { w: 3.6, h: 0.8, bg: '#b4ae9e', fg: '#2a221a' }),
    plaque: board('慕田峪', { w: 2.8, h: 0.8, bg: '#1c3a5a', fg: '#f2c94a' }),
    stele: vboard('万里长城', { w: 0.66, bg: '#a8a294', fg: '#4a1a10', lit: 0.05, step: 0.4 }),
    shrine: board('山神庙', { w: 1.5, h: 0.45, bg: '#2a1a12', fg: '#f2c94a' }),
    cable: board('缆车 · Cableway', { w: 3, h: 0.5, bg: '#1c4f9c', fg: '#ffffff' }),
    exit: board('长城人家', { w: 4.4, h: 0.62, bg: '#e8e2d2', fg: '#2a1c14' }),
  };
  const couplet = vboard('和顺一门有百福', { w: 0.26, bg: '#c8201a', fg: '#1c120a', lit: 0.1, step: 0.24 });
  const fu = board('福', { w: 0.5, h: 0.5, bg: '#c8201a', fg: '#f2c94a', size: 0.34, border: false, lit: 0.1 });

  // trees: the leaf colour comes from the planting tint
  P.forest('tree', { species: 'autumn', h: 8 });
  P.forest('tree2', { species: 'autumn', h: 5.4, w: 1.1 });
  P.forest('treefar', { species: 'autumn', h: 7.5, lod: 1.6 });
  P.forest('grove', { species: 'autumn', h: 8, lod: 2 });
  P.forest('pgrove', { species: 'redpine', h: 8.5, lod: 2 });
  P.forest('pine', { species: 'redpine', h: 8 });
  P.forest('persimmon', { species: 'persimmon', h: 5.2 });
  P.forest('willow', { species: 'willow', h: 7.5 });
  P.tuft('grass', { clump: 'tussock', h: 0.46, w: 0.6, tint: '#8c8250' });
  P.forest('bush', { species: 'autumnbush', h: 1.25, w: 1.1 });
  P.add('rock', (b) => {
    const r = kit.rng(16), geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.75 + 0.5 * noise(p.getX(i) * 3.1 + p.getZ(i), p.getY(i) * 3.3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k); }
    geo.computeVertexNormals();
    b.mesh(geo, 'rock#b4ac9c'); geo.dispose();
    r();
  });
  for (let v = 0; v < 3; v++) P.add(`house${v}`, (b) => gwHouse(b, v, { board: v === 1 ? signs.farm : null, couplet, fu }));
  P.add('corn', (b) => gwCornRack(b, kit.rng(17)));
  P.add('mill', (b) => gwMill(b, kit.rng(18)));
  P.add('sacks', (b) => gwSacks(b, kit.rng(19)));
  P.add('tower', (b) => gwTower(b, false));
  P.add('towerb', (b) => gwTower(b, true));

  const wallPoint = (f, s) => {
    const d = gwWallD(s);
    const g = (f.groundY(s - 7, gwWallD(s - 7)) + 2 * f.groundY(s, d) + f.groundY(s + 7, gwWallD(s + 7))) / 4;
    return { s, d, g, out: d >= 0 ? 1 : -1 };
  };
  const WALL_H = 7.4;
  const towerAt = (s) => s % 140 === 60 && Math.abs(gwWallD(s)) > 14 && Math.abs(s - 5200) > 60;

  const populate = (f) => {
    const zeroX = f.roadX(f.s0);
    const local = (p) => ({ c: V(f.roadX(p.s) + p.d - zeroX, 0, -(p.s - f.s0)), g: p.g, out: p.out, s: p.s });
    // the Wall through this stretch; the pass fort takes over where it meets the road
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const near = Math.abs(gwWallD(run[1].s)) < 30;
        f.build((b) => gwWallRun(b, run, { H: WALL_H, close: near }), f.s0, 0, { y: 0 });
      }
      run = [];
    };
    for (let s = f.s0; s <= f.s0 + f.length + 0.1; s += 4) {
      if (Math.abs(gwWallD(s)) < 13.5) { flush(); continue; }
      run.push(local(wallPoint(f, s)));
    }
    flush();
    for (let s = f.s0; s < f.s0 + f.length; s += 4) {
      const d = gwWallD(s);
      if (towerAt(s)) {
        const p = wallPoint(f, s), a = gwWallD(s - 5), c = gwWallD(s + 5);
        const dx = (f.roadX(s + 5) + c) - (f.roadX(s - 5) + a), dz = -10, len = Math.hypot(dx, dz);
        let nx = -dz / len, nz = dx / len;
        if (nx * p.out < 0) { nx = -nx; nz = -nz; }
        f.put(`gw_tower${Math.floor(s / 140) % 3 === 0 ? 'b' : ''}`, s, d, { y: p.g + WALL_H, rot: Math.atan2(nx, nz) });
        f.reserve(s - 9, s + 9, d - 9, d + 9);
      }
    }
    // (the forest is cut back under the high stretches: tall crowns there would hide the Wall from the road)
    for (let s = f.s0; s < f.s0 + f.length; s += 12) { const d = gwWallD(s + 6); f.reserve(s, s + 12, d - (d > 30 ? 34 : 7), d + (d < -30 ? 34 : 7)); }
    // the village: courtyard houses strung along the lane, corn racks in the yards
    every(f, 19, 9, (s) => {
      if (s > 1220 || s < 30) return;
      for (const side of [-1, 1]) {
        if (hash(s * 1.7 + side) < 0.22) continue;
        const v = (hash(s * 3.1 + side * 5) * 3) | 0, d = side * (13 + hash(s + side * 9) * 4.5), y = f.groundY(s, d) - 0.1;
        if (!f.free(s, d, 7)) continue;
        f.put(`gw_house${v}`, s, d, { face: 'road', y });
        f.reserve(s - 6, s + 6, d - 4, d + 4);
        f.reserve(s - 2.5, s + 2.5, side * f.half, d);
        if (hash(s * 7 + side) < 0.6) f.put('gw_corn', s + 9, side * (9.5 + hash(s * 11) * 3), { face: 'road', y: f.groundY(s + 9, side * 10) });
      }
    });
    // loose rock and boulders on the slopes
    for (let i = 0; i < 7; i++) {
      const s = f.s0 + f.rnd() * f.length, side = f.rnd() < 0.5 ? -1 : 1, d = side * (7 + f.rnd() * f.rnd() * 55);
      const y = f.groundY(s, d);
      if (y > GW_LAKE + 0.5 && f.free(s, d, 1)) f.put('gw_rock', s, d, { y: y - 0.2, rot: f.rnd() * 6, scale: 0.4 + f.rnd() * f.rnd() * 2 });
    }
  };

  const houseYard = (f, part, s, d, dy = 0) => f.put(part, s, d, { face: 'road', y: f.groundY(s, d) + dy });
  const events = {
    paifang(f, o) {
      f.put('gw_paifang', f.at, 0, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      if (o.exit) f.put('gw_board_exit', f.at, 0, { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    cornyard(f) {
      for (let i = 0; i < 4; i++) houseYard(f, 'gw_corn', f.at + i * 4.6, f.half + 5.5 + (i % 2) * 1.6);
      for (let i = 0; i < 3; i++) houseYard(f, 'gw_corn', f.at + 5 + i * 5, -(f.half + 6.5));
      f.put('gw_mill', f.at + 7, f.half + 3.2, { y: f.roadY(f.at + 7) - 0.15, rot: 0.5 });
    },
    persimmons(f) {
      for (let i = 0; i < 9; i++) {
        const s = f.at + i * 7 + f.rnd() * 3, d = (i % 2 ? 1 : -1) * (f.half + 4 + f.rnd() * 6);
        f.put('gw_persimmon', s, d, { y: f.groundY(s, d), rot: f.rnd() * 6, scale: 0.95 + f.rnd() * 0.35 });
      }
      f.build((b) => { stallFrame(b, kit.rng(21), { cloth: '#8a6a1c', goods: ['#f2841c', '#e86414', '#f29a24'], board: signs.persimmon }); }, f.at + 24, f.half + 2.6, { face: 'road', y: f.roadY(f.at + 24) - 0.15 });
    },
    chestnuts(f) {
      f.build((b) => {
        stallFrame(b, kit.rng(22), { cloth: '#b8241a', goods: ['#5a2a14', '#6e3418', '#4a2010'], board: signs.chestnut });
        // the black roasting wok full of chestnuts and hot sand
        b.cyl(-2.1, 0, 0.2, 0.36, 0.36, 0.75, 'metal#4a4a4a', { seg: 12 });
        b.lathe(-2.1, 0.75, 0.2, [[0.2, 0], [0.55, 0.14], [0.66, 0.34]], 'metal#1c1c1e', { seg: 16 });
        const r = kit.rng(23);
        for (let i = 0; i < 40; i++) ball(b, -2.1 + (r() - 0.5) * 0.8, 0.95 + r() * 0.07, 0.2 + (r() - 0.5) * 0.8, 0.05, 'paint#4e220e', { seg: 5, steps: 3 });
        ball(b, -2.1, 0.55, 0.57, 0.12, { l: 'paint', c: '#ff8a2a', glow: 2 }, { seg: 6, steps: 3 });
      }, f.at, f.half + 2.8, { face: 'road', y: f.roadY(f.at) - 0.15 });
    },
    lookpavilion(f, o) {
      const d = o.d ?? -(f.half + 9), y = Math.max(f.roadY(f.at), f.groundY(f.at, d)) - 0.1;
      f.put('gw_pavilion', f.at + 8, d, { y, face: 'road' });
      f.put('gw_stele', f.at - 2, Math.sign(d) * (f.half + 3.4), { y: f.roadY(f.at - 2) - 0.2, face: 'driver' });
    },
    millsquare(f) {
      // the flagged square of the village: the stone mill, a table under an old scholar tree
      const d = -(f.half + 8);
      f.build((b) => {
        b.box(-8, -1.4, -4.5, 8, 0.06, 4.5, 'paving#c4bcac');
        b.lathe(3.4, 0.06, 0.4, [[1.35, 0], [1.3, 0.5], [1.5, 0.55], [1.5, 0.66]], 'stone#b0a998', { seg: 18 });
        b.cyl(-3.2, 0.06, -0.6, 0.2, 0.26, 0.62, 'stone#9a9486', { seg: 10 }).cyl(-3.2, 0.68, -0.6, 0.72, 0.72, 0.12, 'stone#c2bcae', { seg: 18 });
        for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; b.lathe(-3.2 + Math.cos(a) * 1.15, 0.06, -0.6 + Math.sin(a) * 1.15, [[0.22, 0], [0.3, 0.22], [0.22, 0.44], [0.001, 0.45]], 'stone#aaa494', { seg: 10 }); }
        for (const [x, z] of [[-7.2, -3.8], [7.2, -3.8], [-7.2, 3.8], [7.2, 3.8]]) b.box(x - 0.35, 0, z - 0.35, x + 0.35, 0.5, z + 0.35, 'stone#a49e90');
      }, f.at + 6, d, { face: 'road', y: f.roadY(f.at + 6) - 0.1 });
      f.put('gw_mill', f.at + 8, d + 1, { y: f.roadY(f.at + 8) - 0.05, rot: 2.2 });
      f.put('gw_tree', f.at + 3, d - 3.6, { y: f.roadY(f.at + 3) - 0.3, scale: 1.55, color: '#d8a81c' });
    },
    courtyards(f) {
      for (const [ds, d, v] of [[0, -10, 1], [16, 10.5, 0], [33, -11, 2]]) {
        houseYard(f, `gw_house${v}`, f.at + ds, Math.sign(d) * (f.half + 7.4), -0.05);
        houseYard(f, 'gw_corn', f.at + ds + 7, Math.sign(d) * (f.half + 3.6));
      }
    },
    cableway(f) {
      // a ropeway climbing from the valley to the Wall on the ridge
      const s0 = f.at, s1 = f.at + 190, d0 = f.half + 9, d1 = gwWallD(s1) - 4;
      const y0 = f.roadY(s0) + 7, y1 = f.groundY(s1, d1) + WALL_H + 6;
      f.build((b) => {
        b.box(-5, -1.5, -4, 5, 0.4, 4, 'stone#8d8678');
        for (const x of [-4.6, 4.6]) for (const z of [-3.6, 3.6]) b.cyl(x, 0.4, z, 0.2, 0.2, 6, 'wood#9a2a1c', { seg: 9 });
        eastRoof(b, 0, 6.6, 0, 9.6, 7.6, 2.2, { tile: 'darktile#7c7e7a', over: 1.1, lift: 0.6 });
        b.sign(signs.cable, 0, 5.6, 4.15, { width: 4 });
      }, s0, d0 + 2, { face: 'road', y: f.roadY(s0) - 0.1 });
      const rope = (t, off) => V(lerp(f.roadX(s0) + d0, f.roadX(s1) + d1, t) + off, lerp(y0, y1, t) - 9 * Math.sin(Math.PI * t), -(lerp(s0, s1, t) - f.zero));
      for (const off of [-2, 2]) for (let i = 0; i < 16; i++) {
        const toSD = (p) => [f.zero - p.z, p.x - f.roadX(f.zero - p.z), p.y];
        f.cable(toSD(rope(i / 16, off)), toSD(rope((i + 1) / 16, off)), { sag: 0, radius: 0.06, parts: 1 });
      }
      for (const t of [0.3, 0.65]) {
        const p = rope(t, 0), s = f.zero - p.z, g = f.groundY(s, p.x - f.roadX(s));
        f.build((b) => { for (const x of [-2.4, 2.4]) limb(b, V(x * 0.6, 0, 0), V(x, p.y - g, 0), 0.25, 0.18, 'metal#6a7078', 7); b.beam(V(-2.8, p.y - g, 0), V(2.8, p.y - g, 0), 0.3, 'metal#6a7078'); }, s, p.x - f.roadX(s), { y: g });
      }
      const [g, m] = kit.make(gwCableCabin);
      f.own(g);
      const cars = [0, 1, 2, 3, 4, 5].map((i) => { const c = new THREE.Mesh(g, m); c.castShadow = true; f.group.add(c); return c; });
      return { update: ({ t }) => cars.forEach((c, i) => { const up = i % 2 === 0, u = ((t * 0.018 + i / 6) % 1 + 1) % 1; c.position.copy(rope(up ? u : 1 - u, up ? -2 : 2)); }) };
    },
    stele(f) {
      f.put('gw_stele', f.at, f.half + 4, { y: f.roadY(f.at) - 0.2, face: 'driver' });
      f.put('gw_stele', f.at + 6, f.half + 4.6, { y: f.roadY(f.at + 6) - 0.2, face: 'driver', scale: 0.85 });
    },
    beacon(f) {
      // a solid beacon platform on a spur of its own
      const d = -46, g = f.groundY(f.at, d);
      f.build((b) => {
        const taper = (y0, y1, r0, r1) => { for (const s of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const t = [s[1], -s[0]]; const P = (r, y, k) => V(s[0] * r + t[0] * r * k, y, s[1] * r + t[1] * r * k); b.quad(P(r0, y0, -1), P(r0, y0, 1), P(r1, y1, 1), P(r1, y1, -1), 'stone#a49d8e', { double: true }); } };
        taper(-6, 10, 5.6, 4.2);
        b.box(-4.5, 10, -4.5, 4.5, 10.5, 4.5, 'stone#c2bcae');
        for (let x = -4.5; x < 4; x += 1.6) for (const z of [-4.5, 4.05]) b.box(x, 10.5, z, x + 1.0, 11.6, z + 0.45, 'stone#aca596');
        for (let z = -3.4; z < 3; z += 1.6) for (const x of [-4.5, 4.05]) b.box(x, 10.5, z, x + 0.45, 11.6, z + 1, 'stone#aca596');
        b.lathe(0, 10.5, 0, [[1.7, 0], [1.5, 1.6], [0.9, 2.6], [0.55, 2.9]], 'stone#8e877a', { seg: 12 });
        b.quad(V(-0.6, 3.6, 4.95), V(0.6, 3.6, 4.95), V(0.6, 5.4, 4.7), V(-0.6, 5.4, 4.7), 'paint#1c1812', { double: true });
      }, f.at, d, { y: g, rot: 0.6 });
    },
    apiary(f) { f.build((b) => { gwHives(b, kit.rng(33)); b.sign(signs.honey, -3.2, 1.3, 0.9, { width: 1.5 }); b.beam(V(-3.2, -0.3, 0.86), V(-3.2, 1.2, 0.86), 0.09, 'wood#6a4a30'); }, f.at, f.half + 5, { face: 'road', y: f.roadY(f.at) - 0.25 }); },
    brook(f) {
      // old stone arch bridge across a brook coming off the hill
      const s = 2262, d = -(f.half + 12), y = f.roadY(s) - 0.35;
      f.build((b) => {
        for (let i = 0; i < 14; i++) {
          const x0 = -10 + (i * 20) / 14, x1 = x0 + 20 / 14, hump = (x) => 1.3 * Math.max(0, 1 - (x / 10) ** 2), under = (x) => (Math.abs(x) < 4.4 ? Math.sqrt(Math.max(0, 4.4 ** 2 - x * x)) * 0.55 - 2.3 : -3);
          for (const z of [-1.5, 1.5]) b.quad(V(x0, under(x0), z), V(x1, under(x1), z), V(x1, hump(x1), z), V(x0, hump(x0), z), 'stone#a8a294', { double: true });
          b.quad(V(x0, hump(x0), 1.5), V(x1, hump(x1), 1.5), V(x1, hump(x1), -1.5), V(x0, hump(x0), -1.5), 'paving#b4ac9c', { double: true });
          b.quad(V(x0, under(x0), -1.5), V(x1, under(x1), -1.5), V(x1, under(x1), 1.5), V(x0, under(x0), 1.5), 'stone#857e70', { double: true });
          for (const z of [-1.4, 1.4]) { b.beam(V(x0, hump(x0) + 0.75, z), V(x1, hump(x1) + 0.75, z), 0.2, 'stone#c4beb0'); b.box(x0 - 0.11, hump(x0) - 0.1, z - 0.11, x0 + 0.11, hump(x0) + 0.98, z + 0.11, 'stone#c4beb0'); }
        }
      }, s, d, { y, rot: f.heading(s) });
      const water = f.own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
      const w = f.add(new THREE.Mesh(water, kit.water('#48603e', { ripple: 1.4 })), s, -48, { y: f.roadY(s) - 2.35 });
      w.scale.set(80, 1, 8);
    },
    redleaves(f) {
      for (let i = 0; i < 90; i++) {
        const side = i % 3 === 0 ? -1 : 1, s = f.at + f.rnd() * 150, d = side * (f.half + 3.5 + f.rnd() * f.rnd() * 40);
        if (Math.abs(d - gwWallD(s)) < 9) continue;
        f.put('gw_tree2', s, d, { y: f.groundY(s, d), rot: f.rnd() * 6, scale: 0.6 + f.rnd() * 0.7, color: pick(f.rnd, ['#c42a14', '#d8431a', '#a81e14', '#e86a1a']) });
      }
      for (let i = 0; i < 90; i++) {
        const s = f.at + f.rnd() * 150, d = (f.rnd() < 0.5 ? -1 : 1) * (f.half + 1.6 + f.rnd() * 8);
        f.put('gw_bush', s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 0.6 + f.rnd() });
      }
    },
    lakewall(f) {
      // the Wall that walks down into the reservoir at Huanghuacheng and climbs out beyond
      const path = [[3120, -14], [3150, -18], [3180, -21], [3210, -24], [3235, -31], [3254, -46], [3266, -72], [3276, -104], [3290, -136], [3310, -164], [3330, -192], [3355, -224], [3375, -258], [3400, -300]];
      const at = [];
      for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < 6; k++) at.push([lerp(path[i][0], path[i + 1][0], k / 6), lerp(path[i][1], path[i + 1][1], k / 6)]);
      const s0 = f.at, x0 = f.roadX(s0);
      const pts = at.map(([s, d]) => ({ c: V(f.roadX(s) + d - x0, 0, -(s - s0)), g: Math.max(f.groundY(s, d), GW_LAKE - 5.4), out: -1, s }));
      f.build((b) => gwWallRun(b, pts, { H: 4.6 }), s0, 0, { y: 0 });
      for (const [s, d, house] of [[3121, -15, true], [3211, -24, false], [3400, -300, true]]) f.put(house ? 'gw_towerb' : 'gw_tower', s, d, { y: Math.max(f.groundY(s, d), GW_LAKE - 3) + 4.6, rot: 1.9 });
    },
    lakeboats(f) {
      const list = Array.from({ length: 5 }, (_, i) => ({ part: 'gw_boat', s: f.at + i * 26 + f.rnd() * 9, d: -(30 + (i % 3) * 22 + f.rnd() * 10), y: GW_LAKE - 0.15, rot: Math.PI / 2 + (i % 2) * Math.PI + f.rnd() * 0.5, step: cruise(30, 1.2, i / 5) }));
      return movers(f, P.parts, list);
    },
    lakepavilion(f) {
      f.put('gw_pavilion', f.at, -(f.half + 17), { y: GW_LAKE + 0.9, face: 'road' });
      f.build((b) => { for (let x = -1; x <= 1; x += 0.5) b.box(x * 4 - 0.9, -3, -1.1, x * 4 + 0.9, 0, 1.1, 'stone#a8a294'); rail(b, -4.6, 4.6, 1, { mat: 'stone#c4beb0' }); rail(b, -4.6, 4.6, -1, { mat: 'stone#c4beb0' }); }, f.at, -(f.half + 10), { y: GW_LAKE + 1.3, rot: f.heading(f.at) });
      f.put('gw_willow', f.at - 14, -(f.half + 5), { y: f.groundY(f.at - 14, -(f.half + 5)), rot: f.rnd() * 6 });
    },
    anglers(f) {
      // the anglers' places on the bank: stone perch, folding stool, rods resting on their forks
      for (let i = 0; i < 4; i++) {
        const s = f.at + i * 13, d = -(f.half + 6.5);
        f.build((b) => {
          b.box(-0.9, -1.6, -0.6, 0.9, 0, 0.7, 'stone#9a9486');
          b.box(-0.55, 0.4, -0.3, -0.1, 0.46, 0.1, 'fabric#3a5a4a', { bottom: true });
          for (const x of [-0.52, -0.13]) b.beam(V(x, 0, -0.3), V(x, 0.42, 0.1), 0.03, 'metal#4a4c50').beam(V(x, 0, 0.1), V(x, 0.42, -0.3), 0.03, 'metal#4a4c50');
          for (const [x, lift] of [[0.15, 1.3], [0.55, 1.05]]) {
            b.beam(V(x, 0, 0.45), V(x, 0.45, 0.45), 0.03, 'metal#4a4c50');
            b.beam(V(x - 0.05, 0.22, -0.1), V(x + 0.15, lift, 3.1), 0.026, 'wood#4a3a28');
            b.beam(V(x + 0.15, lift, 3.1), V(x + 0.17, -1.6, 3.7), 0.007, 'paint#d8d8d8');
          }
          b.cyl(0.6, 0, -0.35, 0.16, 0.2, 0.3, i % 2 ? 'paint#b8341f' : 'paint#2a5a8a', { seg: 10 });
        }, s, d, { y: Math.max(f.groundY(s, d), GW_LAKE + 0.3), face: 'road', rot: Math.PI });
      }
    },
    willows(f) {
      for (let i = 0; i < 12; i++) {
        const s = f.at + i * 9, d = -(f.half + 3.4 + (i % 2) * 0.8);
        f.put('gw_willow', s, d, { y: f.groundY(s, d), rot: f.rnd() * 6, scale: 0.85 + f.rnd() * 0.25 });
      }
    },
    wallfoot(f) {
      // stairs up to the walk, where the road runs under the Wall
      const s = f.at, d = gwWallD(s), p = wallPoint(f, s), base = f.roadY(s) - 0.2, top = p.g + WALL_H - base;
      f.build((b) => {
        const n = 40, run = 0.42;
        for (let i = 0; i < n; i++) b.box(-9 + i * run, -0.5, -1.4, -9 + (i + 1) * run, (top * (i + 1)) / n, 1.4, i % 2 ? 'stone#b2ab9c' : 'stone#a8a192');
        for (const z of [-1.3, 1.3]) {
          b.beam(V(-9, 1.05, z), V(-9 + n * run, top + 1.05, z), 0.08, 'metal#5a5f66');
          for (let i = 0; i <= n; i += 4) b.beam(V(-9 + i * run, (top * i) / n, z), V(-9 + i * run, (top * i) / n + 1.05, z), 0.06, 'metal#5a5f66');
        }
      }, s + 4, d - 4.8, { y: base, rot: f.heading(s) + Math.PI / 2 });
    },
    chestnuttrees(f) {
      // Huairou's sweet chestnut orchards, the harvest sacked up under the trees
      for (let i = 0; i < 18; i++) {
        const s = f.at + (i % 9) * 7 + f.rnd() * 2, d = -(f.half + 4.5 + Math.floor(i / 9) * 7 + f.rnd());
        f.put('gw_tree2', s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 1 + f.rnd() * 0.25, color: pick(f.rnd, ['#c89a2a', '#b8801e', '#a8962c', '#d8ac3a']) });
      }
      for (let i = 0; i < 5; i++) f.put('gw_sacks', f.at + 6 + i * 13, -(f.half + 2.6), { y: f.roadY(f.at + 6 + i * 13) - 0.2, rot: i * 1.9 });
    },
    toboggan(f) {
      // the steel slideway that winds down through the woods from the Wall at Mutianyu
      const s0 = f.at, x0 = f.roadX(s0), top = gwWallD(s0 + 20) - 24, foot = f.half + 7;
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const u = i / 120, swing = Math.sin(u * Math.PI * 5);
        pts.push([s0 + 18 + 15 * swing * smooth(0, 0.08, u) * (1 - smooth(0.9, 1, u)) + 4 * u, lerp(top, foot, u)]);
      }
      f.build((b) => {
        const P = pts.map(([s, d]) => V(f.roadX(s) + d - x0, f.groundY(s, d) + 0.5, -(s - s0)));
        const sides = P.map((p, i) => { const t = V().subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]); return V(-t.z, 0, t.x).normalize(); });
        const at = (i, u, y) => P[i].clone().addScaledVector(sides[i], u).add(V(0, y, 0));
        for (let i = 0; i < P.length - 1; i++) {
          for (const [u0, y0, u1, y1] of [[-0.7, 0.5, -0.4, 0.08], [-0.4, 0.08, 0, 0], [0, 0, 0.4, 0.08], [0.4, 0.08, 0.7, 0.5]]) {
            b.quad(at(i, u0, y0), at(i + 1, u0, y0), at(i + 1, u1, y1), at(i, u1, y1), 'metal#c4cacf', { double: true });
          }
          for (const u of [-0.71, 0.71]) b.beam(at(i, u, 0.52), at(i + 1, u, 0.52), 0.07, 'metal#eef0f2');
          if (i % 5 === 0) b.beam(V(P[i].x, f.groundY(pts[i][0], pts[i][1]) - 0.4, P[i].z), V(P[i].x, P[i].y, P[i].z), 0.1, 'metal#5a6068');
        }
      }, s0, 0, { y: 0 });
    },
    watchtower(f) {
      const s = f.at, p = wallPoint(f, s);
      f.put('gw_towerb', s, gwWallD(s), { y: p.g + WALL_H + 0.4, rot: f.heading(s) + Math.PI / 2 * p.out });
    },
    lions(f) {
      for (const side of [-1, 1]) f.put('gw_lion', f.at, side * (f.half + 2), { y: f.roadY(f.at) - 0.1, face: 'driver' });
      for (let i = 0; i < 6; i++) for (const side of [-1, 1]) f.put('gw_flag', f.at + 18 + i * 14, side * (f.half + 1.5), { y: f.roadY(f.at + 18 + i * 14) - 0.1, face: 'driver' });
    },
    passfort(f) {
      f.put('gw_gate', 5200, 0, { y: f.roadY(5200) - 0.15, rot: f.heading(5200) });
    },
    viewdeck(f) {
      const d = f.half + 4.2;
      f.build((b) => {
        b.box(-9, -3, -2, 9, 0.12, 2.4, 'wood#8a6a48');
        rail(b, -9, 9, -1.9, { mat: 'wood#6a4a2a' });
        bench(b);
        // a tripod or two waiting for the evening light
        for (const x of [-7, 5]) { for (const k of [-1, 0, 1]) b.beam(V(x + k * 0.3, 0.12, -1.3 + Math.abs(k) * 0.3), V(x, 1.3, -1.3), 0.03, 'metal#222428'); b.box(x - 0.1, 1.3, -1.4, x + 0.1, 1.45, -1.2, 'paint#18181a'); }
      }, f.at, d, { face: 'road', y: f.roadY(f.at) - 0.12 });
    },
    shrine(f) {
      f.put('gw_shrine', f.at + 6, -(f.half + 8), { face: 'road', y: f.roadY(f.at + 6) - 0.2 });
      // an old ginkgo beside the shrine, already golden
      f.put('gw_tree', f.at + 14, -(f.half + 9.5), { y: f.roadY(f.at + 14) - 0.3, scale: 1.45, color: '#f2c41c' });
      f.put('gw_pine', f.at - 4, -(f.half + 10), { y: f.roadY(f.at) - 0.3, scale: 1.15 });
    },
  };

  P.add('paifang', (b) => gwPaifang(b, signs.village));
  P.add('board_exit', (b) => b.sign(signs.exit, 0, 6.15, 0.27, { width: 4.4, back: false }));
  P.add('pavilion', (b) => gwPavilion(b));
  P.add('stele', (b) => gwStele(b, signs.stele));
  P.add('lion', gwStoneLion);
  P.add('flag', (b) => {
    // tall yellow-edged pass banners on bamboo poles
    b.cyl(0, 0, 0, 0.06, 0.04, 6, 'wood#a8884a', { seg: 7 });
    b.quad(V(0.04, 2.6, 0), V(1.0, 2.75, 0), V(1.0, 5.85, 0), V(0.04, 5.9, 0), 'fabric#c02418', { double: true });
    for (let y = 2.7; y < 5.8; y += 0.3) b.blade(V(1.0, y, 0), V(1.28, y + 0.1, 0), V(1.0, y + 0.3, 0), 'fabric#eab12a');
  });
  P.add('gate', (b) => gwGate(b, signs.pass, signs.plaque));
  P.add('shrine', (b) => gwShrine(b, signs.shrine));
  P.add('boat', (b) => { smallBoat(b, { len: 5.5, beam: 1.5, wood: '#6a4a30', canopy: 'fabric#3a5a7a' }); person(b, kit.rng(81), -1.6, 0.2, 0, { pose: 'sit', arms: 'hold', hat: 'brim' }, Math.PI / 2); });
  P.add('trike', (b) => { gwTrike(b); });

  return {
    parts: farLight(P.parts), populate, events,
    backdrop(b) {
      // fold on fold of the Yanshan ranges, with the Wall riding the nearest crests
      const layer = (r0, r1, h, seed, look, order) => {
        const height = (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (20 + h * Math.max(0, 0.34 + 0.95 * b.fbm(x / (r0 * 0.3) + seed, z / (r0 * 0.3)) + 0.3 * b.ridged(x / (r0 * 0.14), z / (r0 * 0.14) + seed)) + 14 * b.fbm(x / 110, z / 110));
        b.range({ r0, r1, na: 900, nr: 22, height }, look, order);
        return height;
      };
      const near = layer(930, 1420, 190, 3, { rock: '#5c5a4c', rock2: '#6a665a', veg: '#6b5320', vegLine: 700, vegAmt: 1, haze: 0.3, bump: 0.6, mist: 0.35 }, -22);
      const mid = layer(1580, 2300, 290, 8, { rock: '#5e6058', veg: '#55522a', vegLine: 700, vegAmt: 1, haze: 0.52, bump: 0.5, mist: 0.4 }, -26);
      layer(2450, 3200, 310, 15, { rock: '#565c66', veg: '#3e4a38', vegLine: 700, vegAmt: 1, haze: 0.7, bump: 0.5 }, -32);
      // the distant Wall follows the skyline of a ridge: a ribbon sunk into the ground it crosses
      const farWall = (height, r0, r1, a0, a1, size, haze) => {
        const geos = [], THREE_ = b.THREE, tint = new THREE_.Color('#a2927a'), shade = new THREE_.Color('#857660');
        const at = (t, th) => { const r = r0 + (r1 - r0) * t, x = Math.cos(th) * r, z = Math.sin(th) * r; return V(x, height(x, z, th, t), z); };
        const n = 70, ts = [];
        for (let i = 0; i <= n; i++) {
          const th = (a0 + ((a1 - a0) * i) / n) * b.DEG;
          let best = -1, bt = 0.5;
          for (let k = 3; k <= 17; k++) { const t = k / 20, p = at(t, th), e = p.y / Math.hypot(p.x, p.z); if (e > best) { best = e; bt = t; } }
          ts.push(bt);
        }
        // eased, so that the line winds along the ridge instead of leaping between summits
        for (let pass = 0; pass < 6; pass++) for (let i = 1; i < n; i++) ts[i] = (ts[i - 1] + ts[i] * 2 + ts[i + 1]) / 4;
        const pts = [];
        for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) pts.push(at(lerp(ts[i], ts[i + 1], k / 4), (a0 + ((a1 - a0) * (i + k / 4)) / n) * b.DEG));
        const quad = (p, q, y0, y1, colour) => {
          const g = new THREE_.BufferGeometry();
          g.setAttribute('position', new THREE_.Float32BufferAttribute([p.x, p.y + y0, p.z, q.x, q.y + y0, q.z, q.x, q.y + y1, q.z, p.x, p.y + y0, p.z, q.x, q.y + y1, q.z, p.x, p.y + y1, p.z], 3));
          g.computeVertexNormals();
          const u = g.clone(); // both faces
          const a = u.attributes.position.array;
          for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const s = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = s; }
          u.computeVertexNormals();
          geos.push(b.dress(g, colour), b.dress(u, colour));
        };
        for (let i = 0; i < pts.length - 1; i++) {
          quad(pts[i], pts[i + 1], -size * 2, size * 0.75, i % 2 ? tint : shade);
          if (i % 30 === 7) {
            const p = pts[i], tw = new THREE_.BoxGeometry(size * 1.7, size * 3.6, size * 1.7);
            tw.translate(p.x, p.y + size * 0.3, p.z);
            geos.push(b.dress(tw, tint));
          }
        }
        const merged = b.mergeGeometries(geos);
        geos.forEach((g) => g.dispose());
        b.landmark(merged, 0, 0, haze, 0);
      };
      farWall(near, 930, 1420, -175, -55, 5, 0.18);
      farWall(mid, 1580, 2300, -80, 45, 6.5, 0.45);
    },
  };
}

const GREATWALL = {
  id: 'cn-greatwall',
  country: 'Trung Quốc', name: 'Vạn Lý Trường Thành', flag: '🇨🇳', continent: 'asia', leftHand: false,
  blurb: 'Trường Thành Mộ Điền Dục uốn trên sống núi giữa rừng thu đỏ vàng',
  kind: ['mountain', 'countryside', 'landmark'],
  season: 'autumn',
  road: { lanes: 2, laneWidth: 3, shoulder: 0.35, surface: 'asphalt', bend: 0.7, height: gwRoad, markings: { centre: 'dashed-yellow', edge: 'white' } },
  water: { level: GW_LAKE, color: '#3f6258', mix: 0.55, waves: 0.3 },
  times: { day: 4, sunset: 4, dawn: 2, night: 0 },
  weather: { clear: 7, overcast: 2, rain: 0.6, storm: 0, snow: 0, fog: 1 },
  air: { tint: '#cfd6e0', mix: 0.12, near: 280, far: 2200 },
  life: [],
  traffic: {
    density: 0.4,
    mix: { sedan: 3, suv: 3, hatch: 1, minivan: 2, bus: 0.6, moto: 1, bicycle: 1 },
    local: [{ id: 'sanlunche', part: 'gw_trike', kmh: 25, share: 0.6, reason: 'Xe ba bánh chở ngô của nông dân vùng núi Hoài Nhu' }],
  },
  people: {
    density: 0.35,
    dress: ['áo phao mỏng mùa thu', 'áo khoác gió', 'áo bông xanh đậm (người già)', 'mũ lưỡi trai du khách'],
    activities: ['leo Trường Thành', 'bán hạt dẻ rang', 'phơi ngô', 'tập thái cực quyền', 'chụp ảnh', 'câu cá ven hồ'],
  },
  signs: { style: 'vienna', name: '慕田峪长城', alt: 'Vạn Lý Trường Thành · Mutianyu' },
  authentic: {
    paifang: 'Cổng pailou đá ở đầu làng dưới chân đoạn thành Mộ Điền Dục',
    cornyard: 'Mùa thu nông dân Hoài Nhu phơi ngô vàng trên giàn trong sân',
    persimmons: 'Hồng cối xay chín đỏ trên cành trụi lá, đặc sản ngoại ô Bắc Kinh cuối thu',
    chestnuts: 'Hạt dẻ Hoài Nhu rang cát đen là đặc sản nổi tiếng nhất vùng',
    lookpavilion: 'Đình sáu cạnh cột đỏ và bia đá ở điểm ngắm thành',
    millsquare: 'Sân lát đá có cối xay đá và cây hòe già, trung tâm của làng núi Hoa Bắc',
    courtyards: 'Nhà sân gạch xám, cửa đỏ dán câu đối của làng quê Hoa Bắc',
    cableway: 'Mộ Điền Dục có cáp treo đưa khách lên tường thành',
    stele: 'Bia đá trên lưng rùa (bí hí) ghi việc tu bổ thành',
    birds: 'Chim khách đuôi xanh rất phổ biến ở núi Bắc Kinh',
    beacon: 'Phong hỏa đài là bộ phận của hệ thống Trường Thành thời Minh',
    apiary: 'Nghề nuôi ong lấy mật ven đường núi phía bắc Bắc Kinh',
    brook: 'Cầu vòm đá nhỏ bắc qua suối trong làng núi',
    redleaves: 'Cây hoàng lô (khói) lá đỏ, sắc thu đặc trưng của núi Bắc Kinh',
    lakewall: 'Hồ Hoàng Hoa Thành: Trường Thành đi xuống lòng hồ rồi leo lên bờ bên kia',
    lakeboats: 'Thuyền nhỏ du ngoạn trên hồ chứa Hoàng Hoa Thành',
    lakepavilion: 'Đình và liễu ven hồ, cảnh trí vườn non nước Trung Hoa',
    anglers: 'Chỗ ngồi câu với cần gác sẵn ven hồ ngoại ô Bắc Kinh',
    willows: 'Liễu rủ trồng ven hồ ở Bắc Trung Quốc',
    wallfoot: 'Bậc đá lên mặt thành ở chỗ đường chạy sát chân thành',
    chestnuttrees: 'Hoài Nhu nổi tiếng với vườn hạt dẻ, thu hoạch vào mùa thu',
    toboggan: 'Mộ Điền Dục có máng trượt bằng thép uốn lượn từ trên thành xuống chân núi',
    watchtower: 'Địch lâu (vọng gác) thời Minh, mái ngói trên tầng gạch',
    lions: 'Đôi sư tử đá canh cửa quan và cờ ải',
    passfort: 'Cửa ải Chính Quan Đài của đoạn Mộ Điền Dục',
    viewdeck: 'Đài ngắm với chân máy chờ nắng chiều chiếu lên dãy thành',
    shrine: 'Miếu sơn thần nhỏ và cây bạch quả cổ thụ ở làng núi Hoa Bắc',
  },
  route: {
    length: 6400, limit: 50,
    zones: [{ from: 0, limit: 40 }, { from: 1300, limit: 50 }, { from: 5050, limit: 35 }, { from: 5450, limit: 50 }],
    blend: 130,
    segments: [
      {
        at: 0, id: 'village', name: 'Làng Mộ Điền Dục', terrain: gwTerrain, ground: GW_GROUND, verge: 1.6,
        plants: [
          { kind: 'gw_persimmon', per100: 4, d: [6, 11], scale: [0.85, 1.15] },
          { kind: 'gw_tree', per100: 7, d: [18, 40], scale: [0.8, 1.2], tints: GW_AUTUMN },
          { kind: 'gw_treefar', per100: 30, d: [30, 110], scale: [0.9, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 96, d: [70, 340], scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_pgrove', per100: 40, d: [70, 330], scale: [0.9, 1.4], bias: 1 },
          { kind: 'gw_bush', per100: 24, d: [5, 24], scale: [0.6, 1.2] },
          { kind: 'gw_grass', per100: 55, d: [3.8, 14], scale: [0.7, 1.3] },
        ],
      },
      {
        at: 1300, id: 'valley', name: 'Thung lũng rừng thu', terrain: gwTerrain, ground: GW_GROUND,
        plants: [
          { kind: 'gw_tree', per100: 16, d: [7, 34], scale: [0.75, 1.2], tints: GW_AUTUMN },
          { kind: 'gw_tree2', per100: 16, d: [5.5, 24], scale: [0.55, 1], tints: GW_AUTUMN },
          { kind: 'gw_pine', per100: 3, d: [7, 45], scale: [0.8, 1.25] },
          { kind: 'gw_treefar', per100: 56, d: [28, 110], scale: [0.8, 1.35], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 132, d: [70, 340], scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_pgrove', per100: 48, d: [60, 300], scale: [0.9, 1.4], bias: 1 },
          { kind: 'gw_grass', per100: 55, d: [3.8, 15], scale: [0.7, 1.4] },
          { kind: 'gw_bush', per100: 46, d: [4.6, 30], scale: [0.6, 1.5] },
        ],
      },
      {
        at: 2600, id: 'reservoir', name: 'Hồ Hoàng Hoa Thành', terrain: gwTerrain, ground: GW_GROUND,
        plants: [
          { kind: 'gw_willow', per100: 6, d: [6, 10], side: 'left', scale: [0.8, 1.1] },
          { kind: 'gw_bush', per100: 46, d: [6, 34], side: 'left', scale: [0.6, 1.3] },
          { kind: 'gw_tree', per100: 7, d: [10, 40], side: 'left', scale: [0.6, 1], tints: GW_AUTUMN },
          { kind: 'gw_tree', per100: 16, d: [7, 40], side: 'right', scale: [0.75, 1.2], tints: GW_AUTUMN },
          { kind: 'gw_treefar', per100: 56, d: [28, 120], side: 'right', scale: [0.8, 1.35], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 132, d: [80, 320], side: 'right', scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 156, d: [215, 420], side: 'left', scale: [0.9, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_pgrove', per100: 64, d: [215, 420], side: 'left', scale: [0.9, 1.4], bias: 1 },
          { kind: 'gw_bush', per100: 34, d: [4.6, 24], side: 'right', scale: [0.6, 1.4] },
          // scrub and dark pines clothe the cut slope above the road
          { kind: 'gw_bush', per100: 30, d: [20, 56], side: 'right', scale: [0.9, 1.8] },
          { kind: 'gw_pine', per100: 8, d: [12, 46], side: 'right', scale: [0.6, 1.1] },
          { kind: 'gw_grass', per100: 50, d: [3.8, 11], scale: [0.7, 1.4] },
        ],
      },
      {
        at: 3900, id: 'ridge', name: 'Men chân Trường Thành', terrain: gwTerrain, ground: GW_GROUND,
        plants: [
          { kind: 'gw_tree', per100: 14, d: [6, 34], side: 'left', scale: [0.7, 1.15], tints: GW_AUTUMN },
          { kind: 'gw_tree2', per100: 14, d: [23, 60], side: 'right', scale: [0.7, 1.2], tints: GW_AUTUMN },
          { kind: 'gw_tree2', per100: 6, d: [5.5, 8.5], side: 'right', scale: [0.45, 0.75], tints: GW_AUTUMN },
          { kind: 'gw_treefar', per100: 50, d: [28, 120], scale: [0.8, 1.35], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 120, d: [80, 340], scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grass', per100: 50, d: [3.8, 12], scale: [0.6, 1.2] },
          { kind: 'gw_bush', per100: 40, d: [4.6, 12], scale: [0.6, 1.2] },
        ],
      },
      {
        at: 5050, id: 'pass', name: 'Cửa ải Chính Quan Đài', terrain: gwTerrain, ground: GW_GROUND,
        plants: [
          { kind: 'gw_pine', per100: 10, d: [8, 55], scale: [0.7, 1.3] },
          { kind: 'gw_tree2', per100: 22, d: [5.5, 30], scale: [0.6, 1.1], tints: GW_AUTUMN },
          { kind: 'gw_tree', per100: 10, d: [16, 50], scale: [0.7, 1.1], tints: GW_AUTUMN },
          { kind: 'gw_treefar', per100: 46, d: [34, 130], scale: [0.8, 1.35], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 108, d: [80, 340], scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_bush', per100: 120, d: [4.6, 30], scale: [0.6, 1.6], bias: 1 },
          { kind: 'gw_grass', per100: 42, d: [3.8, 12], scale: [0.6, 1.2] },
        ],
      },
      {
        at: 5650, id: 'descend', name: 'Đường xuống làng', terrain: gwTerrain, ground: GW_GROUND,
        plants: [
          { kind: 'gw_persimmon', per100: 6, d: [6, 18], scale: [0.85, 1.25] },
          { kind: 'gw_tree', per100: 14, d: [9, 40], scale: [0.75, 1.2], tints: GW_AUTUMN },
          { kind: 'gw_treefar', per100: 46, d: [30, 130], scale: [0.8, 1.35], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_grove', per100: 120, d: [80, 340], scale: [0.8, 1.4], tints: GW_AUTUMN, bias: 1 },
          { kind: 'gw_bush', per100: 30, d: [4.6, 22], scale: [0.6, 1.3] },
          { kind: 'gw_grass', per100: 55, d: [3.8, 14], scale: [0.7, 1.4] },
        ],
      },
    ],
    events: [
      { at: 130, kind: 'paifang', name: 'Cổng làng Mộ Điền Dục', clear: [-9, 9] },
      { at: 280, span: 20, kind: 'cornyard', name: 'Sân phơi ngô', clear: [[5, 12], [-12, -5]] },
      { at: 450, span: 62, kind: 'persimmons', name: 'Vườn hồng chín đỏ', clear: [4, 8] },
      { at: 620, span: 8, kind: 'chestnuts', name: 'Hạt dẻ rang Hoài Nhu', clear: [3, 9] },
      { at: 800, span: 14, kind: 'lookpavilion', name: 'Đình vọng cảnh', clear: [-18, -4] },
      { at: 960, span: 14, kind: 'millsquare', name: 'Sân cối đá giữa làng', clear: [-18, -4] },
      { at: 1130, span: 40, kind: 'courtyards', name: 'Nhà sân Hoa Bắc', clear: [[5, 18], [-18, -5]] },
      { at: 1300, span: 24, kind: 'cableway', name: 'Cáp treo lên thành', clear: [5, 22] },
      { at: 1540, span: 8, kind: 'stele', name: 'Bia đá cổ', clear: [3, 8] },
      { at: 1690, kind: 'birds', name: 'Chim khách đuôi xanh', params: { d: -18, count: 12, height: 8, size: 0.7, color: '#8fb0c8' } },
      { at: 1860, kind: 'beacon', name: 'Phong hỏa đài', clear: [-58, -34] },
      { at: 1950, span: 34, kind: 'toboggan', name: 'Đường trượt xuống núi', clear: [6, 66], lead: 800, trail: 200 },
      { at: 2050, span: 10, kind: 'apiary', name: 'Đàn ong lấy mật', clear: [4, 12] },
      { at: 2250, span: 20, kind: 'brook', name: 'Cầu đá qua suối', clear: [-26, -6] },
      { at: 2420, span: 150, kind: 'redleaves', name: 'Rừng lá đỏ' },
      { at: 2720, span: 20, kind: 'lakepavilion', name: 'Đình ven hồ', clear: [-22, -4] },
      { at: 2900, span: 110, kind: 'lakeboats', name: 'Thuyền trên hồ' },
      { at: 3100, span: 110, kind: 'lakewall', name: 'Trường Thành xuống hồ', clear: [-34, -5], lead: 1000, trail: 320 },
      { at: 3330, span: 40, kind: 'anglers', name: 'Người câu cá', clear: [-12, -4] },
      { at: 3500, span: 100, kind: 'willows', name: 'Hàng liễu bên hồ' },
      { at: 3760, kind: 'birds', name: 'Đàn chim trên mặt hồ', params: { d: -40, count: 18, height: 9, size: 0.9, color: '#e8e8e4' } },
      { at: 3940, span: 20, kind: 'lookpavilion', name: 'Đình chân núi', params: { d: -14 }, clear: [-22, -4] },
      { at: 4150, span: 30, kind: 'wallfoot', name: 'Bậc đá lên thành', clear: [4, 14] },
      { at: 4350, kind: 'watchtower', name: 'Địch lâu số 14' },
      { at: 4520, span: 62, kind: 'chestnuttrees', name: 'Vườn hạt dẻ Hoài Nhu', clear: [-22, -3] },
      { at: 4740, span: 20, kind: 'chestnuts', name: 'Quán chân thành', clear: [3, 9] },
      { at: 4950, span: 100, kind: 'lions', name: 'Sư tử đá và cờ ải', clear: [[3, 7], [-7, -3]] },
      { at: 5200, kind: 'passfort', name: 'Cửa ải Chính Quan Đài', lead: 1100, trail: 220, clear: [-16, 16] },
      { at: 5390, span: 16, kind: 'viewdeck', name: 'Đài ngắm thành uốn lượn', clear: [3, 9] },
      { at: 5600, span: 60, kind: 'persimmons', name: 'Vườn hồng xuống núi', clear: [4, 8] },
      { at: 5820, span: 24, kind: 'shrine', name: 'Miếu sơn thần', clear: [-16, -4] },
      { at: 6050, span: 20, kind: 'cornyard', name: 'Ngô phơi đầy sân', clear: [[5, 12], [-12, -5]] },
      { at: 6260, kind: 'paifang', name: 'Cổng làng cuối đường', params: { exit: true }, clear: [-9, 9] },
    ],
  },
  init: greatwallInit,
};

/* ################################ QUẾ LÂM · DƯƠNG SÓC: sông Li mùa lúa chín ################################ */
const GL_TOWN = [3820, 4880];
const glRoad = (s) => 3.6 + 0.35 * Math.sin(s / 170) + 0.25 * Math.sin(s / 61) + 2.6 * smooth(5050, 5500, s);
const glPaddy = (s, a, ry, level, side) => lerp(ry - 0.4, ry - 1.1, smooth(5.5, 9, a)) + smooth(260, 420, a) * 3 * fbm(s / 90, a / 90);
const glLi = river({ from: 8.5, width: 120, depth: 3, bank: 0.7, far: 3 });
const glYulong = river({ from: 9, width: 34, depth: 1.8, bank: 0.6, far: 2 });
const GL_GROUND = {
  verge: ['soil', [0.98, 0.92, 0.72]], land: ['meadow', [0.78, 1.1, 0.55]], shore: ['soil', [0.82, 0.76, 0.56]],
};
const GL_PADDY = {
  ...GL_GROUND,
  at: (s, d, y, ry) => {
    if (Math.abs(d) < 8 || y < -0.2 || y > ry - 0.6) return null;
    // the grassy dikes between one family's plot and the next
    if ((s + 7 * Math.floor(Math.abs(d) / 23)) % 26 < 2.6 || Math.abs(d) % 23 < 3) return ['meadow', [0.55, 0.95, 0.4]];
    const h = terrain.hash(Math.floor((s + 7 * Math.floor(Math.abs(d) / 23)) / 26) * 5.1 + Math.floor(Math.abs(d) / 23) * 13.7 + (d > 0 ? 3 : 0));
    // golden fields, a few still green, some already cut to pale stubble
    return h < 0.62 ? ['meadow', [1.75, 1.32, 0.34]] : h < 0.82 ? ['meadow', [0.95, 1.42, 0.45]] : ['soil', [1.35, 1.12, 0.66]];
  },
};
const GL_STONE_TOWN = { pave: ['paving', [0.86, 0.82, 0.76]], verge: ['paving', [0.8, 0.76, 0.7]], land: ['paving', [0.68, 0.65, 0.6]], shore: ['soil', [0.6, 0.55, 0.45]] };

// bamboo raft with its two upturned ends; canopy = tourist raft
function glRaft(b, rnd, { canopy, people = 0 } = {}) {
  for (let i = 0; i < 7; i++) {
    const z = -0.66 + i * 0.22;
    tube(b, [V(-4.3, 0.36, z * 0.85), V(-3.6, 0.1, z), V(3.2, 0.1, z), V(3.9, 0.22, z * 0.9), V(4.5, 0.55, z * 0.72)], 0.1, 0.085, i % 2 ? 'leaf#b4a45a' : 'leaf#9c9248', 7);
  }
  for (const x of [-3, -1, 1, 3]) b.beam(V(x, 0.2, -0.75), V(x, 0.2, 0.75), 0.09, 'wood#6a5030');
  if (canopy) {
    for (const x of [-1.6, 0.9]) for (const z of [-0.68, 0.68]) b.beam(V(x, 0.15, z), V(x, 1.95, z), 0.05, 'metal#9aa0a6');
    b.gable(-0.35, 1.9, 0, 2.9, 1.5, 0.35, `fabric${canopy}`, { over: 0.14, ridge: false, under: 'fabric#e8e0d0' });
  }
  for (let i = 0; i < people; i++) person(b, rnd, -1.2 + i * 0.85, 0.18, (i % 2 ? 0.25 : -0.25), { pose: 'sit', top: pick(rnd, ['#c43a2a', '#e8a22a', '#2a6a9a', '#e8e4da']), hat: i % 2 ? 'brim' : null }, Math.PI / 2);
  if (people) { person(b, rnd, 3.1, 0.2, 0, { hat: 'cone', arms: 'hold', top: '#3a4a5a' }, Math.PI / 2); b.beam(V(3.4, 1.3, 0.3), V(1.4, -0.9, 1.5), 0.05, 'leaf#a89a58'); }
}
function glCormorant(b, x, y, z, turn = 0) { figure(b, 'cormorant', { x, y, z, ry: turn, detail: 1 }); }
// the old cormorant fisherman: straw cape and hat, bamboo baskets, a storm lantern at the bow
function glFisher(b, rnd) {
  glRaft(b, rnd, {});
  person(b, rnd, -0.6, 0.18, 0, {
    pose: 'stand', hat: 'cone', hatColor: '#c8a860', top: '#38495a', legs: '#2a2e34', arms: 'out', skin: '#a87048',
    extra: (bb, { chest, head }) => {
      // shaggy straw rain cape and a white beard
      bb.lathe(0, chest.y - 0.42, chest.z - 0.02, [[0.34, 0], [0.27, 0.2], [0.1, 0.46]], 'thatch#a8905c', { seg: 12 });
      for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; bb.blade(V(Math.sin(a) * 0.3, chest.y - 0.36, Math.cos(a) * 0.3), V(Math.sin(a + 0.18) * 0.3, chest.y - 0.36, Math.cos(a + 0.18) * 0.3), V(Math.sin(a + 0.09) * 0.36, chest.y - 0.55, Math.cos(a + 0.09) * 0.36), 'thatch#8a7444'); }
      bb.tri(V(-0.06, head.y - 0.05, head.z + 0.1), V(0.06, head.y - 0.05, head.z + 0.1), V(0, head.y - 0.34, head.z + 0.16), 'fabric#e8e6e0');
    },
  }, Math.PI / 2);
  // the shoulder pole the birds perch on
  b.beam(V(0.5, 0.86, -1.05), V(0.5, 0.86, 1.05), 0.055, 'wood#8a6a40');
  b.beam(V(0.5, 0.2, -0.55), V(0.5, 0.86, -0.55), 0.04, 'wood#6a4c2c').beam(V(0.5, 0.2, 0.55), V(0.5, 0.86, 0.55), 0.04, 'wood#6a4c2c');
  glCormorant(b, 0.5, 0.9, -0.92, Math.PI / 2 + 0.3);
  glCormorant(b, 0.5, 0.9, 0.92, Math.PI / 2 - 0.4);
  glCormorant(b, 2.4, 0.2, 0.35, Math.PI / 2);
  for (const [x, z] of [[-2.2, 0.2], [-2.8, -0.25]]) b.lathe(x, 0.18, z, [[0.17, 0], [0.3, 0.2], [0.24, 0.42], [0.27, 0.46]], 'thatch#8a6c3c', { seg: 12 });
  b.beam(V(3.7, 0.2, 0), V(3.7, 1.0, 0), 0.04, 'wood#5a4028');
  ball(b, 3.7, 1.12, 0, 0.14, { l: 'paint', c: '#ffb04a', glow: 3.2 }, { seg: 9, steps: 6, sy: 1.25 });
  b.cyl(3.7, 1.28, 0, 0.1, 0.04, 0.09, 'metal#3a3a3a', { seg: 8 });
}
function glEbike(b, rnd) {
  scooterBike(b, rnd, { body: '#2a6a8a', electric: true, rider: { top: '#a8482a', helmet: '#d8d4c8' } });
  b.beam(V(0, 1.05, -0.35), V(0, 2.02, -0.02), 0.03, 'metal#8a8e94');
  b.lathe(0, 1.96, 0, [[0.7, 0], [0.45, 0.17], [0.02, 0.26]], 'fabric#3a6aa0', { seg: 10, flat: true });
}
// a lone karst peak shaped like the Moon Hill: a limestone fin pierced by a round natural arch
function glMoonHill(b, rnd) {
  const W = 118, H = 172, D = 40, nx = 72, ny = 42, hx = 4, hy = 112, hr = 27;
  const top = (x) => H * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / W, 2.6)), 0.75) * (1 + 0.09 * fbm(x / 26, 3));
  const sample = (i, j, side) => {
    let x = -W + (2 * W * i) / nx, y = -5 + (top(x) + 5) * (j / ny);
    const dx = x - hx, dy = y - hy, r = Math.hypot(dx, dy), rim = hr * (1 + 0.06 * fbm(Math.atan2(dy, dx) * 2.4, 7));
    let edge = false;
    if (r < rim) { x = hx + (dx / (r || 1)) * rim; y = hy + (dy / (r || 1)) * rim; edge = true; }
    const t = clamp01(y / Math.max(1, top(x))), ex = Math.min(1, Math.abs(x) / W);
    const z = D * Math.sqrt(Math.max(0, 1 - ex * ex)) * Math.pow(Math.max(0, 1 - t * t * t), 0.6) * (1 + 0.32 * fbm(x / 21 + side * 5, y / 17) + 0.16 * fbm(x / 8, y / 8 + side * 9));
    return { p: V(x, y, side * Math.max(z, edge ? 5 : 0.2)), in: r < rim * 0.999 };
  };
  const rock = ['#b0b0a2', '#9ca094', '#c0bcac', '#8a8e82'];
  const spots = [];
  for (const side of [-1, 1]) {
    const grid = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ny + 1 }, (_, j) => sample(i, j, side)));
    const at = (i, j) => grid[Math.max(0, Math.min(nx, i))][Math.max(0, Math.min(ny, j))].p;
    const normals = grid.map((col, i) => col.map((_, j) => {
      const n = V().crossVectors(V().subVectors(at(i + 1, j), at(i - 1, j)), V().subVectors(at(i, j + 1), at(i, j - 1))).multiplyScalar(side).normalize();
      return Number.isFinite(n.x) && n.lengthSq() > 0.1 ? n : V(0, 0, side);
    }));
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const a = grid[i][j], c = grid[i + 1][j], d = grid[i + 1][j + 1], e = grid[i][j + 1];
        if (a.in && c.in && d.in && e.in) continue;
        const patch = fbm(i * 0.34 + side * 7, j * 0.09);
        const ringNear = Math.hypot(a.p.x - hx, a.p.y - hy) < hr * 1.45;
        const bare = patch > 0.14 || ringNear && patch > -0.2;
        const na = normals[i][j], nc = normals[i + 1][j], nd = normals[i + 1][j + 1], ne = normals[i][j + 1];
        const uv = (q) => [q.x / 4, q.y / 4], A = uv(a.p), C = uv(c.p), D_ = uv(d.p), E = uv(e.p);
        if (side > 0) { b.tri(a.p, c.p, d.p, 'rock#4f7030', [A, C, D_], [na, nc, nd]); b.tri(a.p, d.p, e.p, 'rock#4f7030', [A, D_, E], [na, nd, ne]); } else { b.tri(a.p, d.p, c.p, 'rock#4f7030', [A, D_, C], [na, nd, nc]); b.tri(a.p, e.p, d.p, 'rock#4f7030', [A, E, D_], [na, ne, nd]); }
        if (!bare) spots.push([a.p, side]);
      }
    }
  }
  // the inside of the arch: bare, pale, with a few hanging stalactites
  const N = 56;
  const ring = (k, side) => {
    const a = (k / N) * TAU, rim = hr * (1 + 0.06 * fbm(a * 2.4, 7)), x = hx + Math.cos(a) * rim, y = hy + Math.sin(a) * rim;
    const t = clamp01(y / Math.max(1, top(x))), ex = Math.min(1, Math.abs(x) / W);
    return V(x, y, side * Math.max(5, D * Math.sqrt(1 - ex * ex) * Math.pow(Math.max(0, 1 - t * t * t), 0.6) * (1 + 0.32 * fbm(x / 21 + side * 5, y / 17) + 0.16 * fbm(x / 8, y / 8 + side * 9))));
  };
  for (let k = 0; k < N; k++) {
    const a = ring(k, 1), c = ring(k + 1, 1), d = ring(k + 1, -1), e = ring(k, -1), mat = `concrete${rock[k % 3]}`;
    b.quad(a, c, d, e, mat, { double: true });
    if (k > 4 && k < N / 2 - 4 && k % 3 === 0) {
      const m = a.clone().lerp(e, 0.3 + rnd() * 0.4);
      limb(b, m, m.clone().add(V(0, -2.5 - rnd() * 4, 0)), 0.9, 0.1, 'rock#9a9280', 5);
    }
  }
  for (let k = 0; k < 900 && spots.length; k++) {
    const [p, side] = spots[(rnd() * spots.length) | 0], q = 1.8 + rnd() * 2.4;
    scrub(b, rnd, p.x + (rnd() - 0.5) * 3, p.y + (rnd() - 0.5) * 3, p.z + side * q * 0.35, q, SCRUB[k % 3]);
  }
  for (let k = 0; k < 90; k++) {
    const x = (rnd() - 0.5) * W * 1.7;
    sprout(b, x, top(x) - 3.5, (rnd() - 0.5) * 3, 4.5 + rnd() * 3, rnd() < 0.6 ? 'camphor' : 'bush', { lod: 3, w: 1.15 });
  }
}
function glStoneBridge(b) {
  // the single tall arch of an old Yulong River bridge, draped with green at its shoulders
  const span = 34, R = 12.5, deck = (x) => 1.2 + 5.6 * Math.pow(Math.max(0, 1 - (x / (span / 2)) ** 2), 0.8);
  const under = (x) => (Math.abs(x) < R ? Math.sqrt(R * R - x * x) * 0.46 - 1.2 : -3);
  const n = 34;
  for (let i = 0; i < n; i++) {
    const x0 = -span / 2 + (i * span) / n, x1 = x0 + span / n;
    for (const z of [-2, 2]) b.quad(V(x0, under(x0), z), V(x1, under(x1), z), V(x1, deck(x1), z), V(x0, deck(x0), z), i % 3 ? 'stone#98907e' : 'stone#8a8272', { double: true });
    b.quad(V(x0, deck(x0), 2), V(x1, deck(x1), 2), V(x1, deck(x1), -2), V(x0, deck(x0), -2), 'paving#a49c8a', { double: true });
    b.quad(V(x0, under(x0), -2), V(x1, under(x1), -2), V(x1, under(x1), 2), V(x0, under(x0), 2), 'stone#7a7364', { double: true });
    if (Math.abs(x0) < R) for (const z of [-2.06, 2.06]) b.beam(V(x0, under(x0) + 0.3, z), V(x1, under(x1) + 0.3, z), 0.6, i % 2 ? 'stone#b4ac98' : 'stone#a49c88');
    for (const z of [-1.8, 1.8]) b.box(x0, deck(x0) - 0.1, z - 0.18, x0 + 0.5, deck(x0) + 0.5, z + 0.18, 'stone#aaa290');
  }
  const r = rng(61);
  for (let i = 0; i < 40; i++) {
    const x = (r() - 0.5) * span, z = r() < 0.5 ? -2.1 : 2.1;
    leaves(b, r, x, deck(x) - 0.5 - r() * 2.2 * (Math.abs(x) / 17), z, 0.9, 0.6, 0.35, 16, 0.3, ['leaf#5a7a2a', 'leaf#466424', 'leaf#35501c'], { droop: 0.6 });
  }
}
function glWaterWheel(b) {
  // tall bamboo noria: spokes, paddles and little tilted tubes that lift the water
  const R = 4.2, n = 20;
  for (const z of [-0.45, 0.45]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, c = ((i + 1) / n) * TAU;
      b.beam(V(Math.cos(a) * R, R - 0.8 + Math.sin(a) * R, z), V(Math.cos(c) * R, R - 0.8 + Math.sin(c) * R, z), 0.09, 'leaf#a8944c');
      b.beam(V(0, R - 0.8, z), V(Math.cos(a) * R, R - 0.8 + Math.sin(a) * R, z), 0.06, 'leaf#8a7c3e');
    }
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, p = V(Math.cos(a) * R, R - 0.8 + Math.sin(a) * R, 0);
    b.quad(V(p.x * 1.06, p.y + Math.sin(a) * 0.25, -0.45), V(p.x * 1.06, p.y + Math.sin(a) * 0.25, 0.45), V(p.x * 0.92, p.y - Math.sin(a) * 0.3, 0.45), V(p.x * 0.92, p.y - Math.sin(a) * 0.3, -0.45), 'thatch#8a7440', { double: true });
    limb(b, V(p.x, p.y, 0.5), V(p.x + Math.cos(a + 1.7) * 0.6, p.y + Math.sin(a + 1.7) * 0.6, 0.62), 0.09, 0.09, 'leaf#b4a456', 6);
  }
  for (const z of [-0.9, 0.9]) for (const x of [-1.6, 1.6]) b.beam(V(x, -2, z * 1.4), V(0, R - 0.8, z), 0.18, 'wood#6a5232');
  b.beam(V(0, R - 0.8, -1.1), V(0, R - 0.8, 1.1), 0.24, 'wood#5a4228');
  b.beam(V(0, 2 * R - 1.3, 0.8), V(7, 2 * R - 2.2, 0.8), 0.18, 'leaf#a8944c');
  for (const x of [3, 6.4]) b.beam(V(x, -2, 0.8), V(x, 2 * R - 2, 0.8), 0.14, 'wood#6a5232');
}
// Yangshuo West Street: two storeys of grey brick and dark timber under curved eaves
function glShop(b, v, { sign, vsign }) {
  const w = [7.4, 6.2, 8.2][v], d = 7, gf = 3.2, uf = 2.7;
  const wall = ['brick#a8a29a', 'plaster#e8e2d4', 'wood#6e4428'][v], timber = 'wood#5a2c18';
  b.box(-w / 2, -1.5, -d / 2, w / 2, 0.14, d / 2 + 0.05, 'stone#8d867a');
  shopfront(b, -w / 2, w / 2, 0.14, d / 2, gf, { bays: 3, wall: v === 1 ? { l: 'plaster', c: '#d8ccb4', glow: 0.14 } : wall, frame: timber });
  b.facade({ x0: -w / 2, x1: w / 2, y0: gf + 0.14, z: d / 2, floors: 1, fh: uf, bays: v === 2 ? 4 : 3, wall: v === 1 ? 'plaster#e8e2d4' : wall, win: 'lattice#8a4a2a', ww: 0.72, wh: 0.66, frame: timber, cornice: false });
  sidesAndBack(b, w, d, gf + uf, wall, { y0: 0.14 });
  // balcony rail and the tiled skirt roof over the shopfront
  b.box(-w / 2, gf + 0.02, d / 2, w / 2, gf + 0.14, d / 2 + 0.75, timber, { bottom: true });
  b.railing(V(-w / 2 + 0.1, gf + 0.14, d / 2 + 0.7), V(w / 2 - 0.1, gf + 0.14, d / 2 + 0.7), 0.85, 'wood#7a3a20', { gap: 0.3, post: 0.05 });
  b.quad(V(-w / 2, gf - 0.5, d / 2 + 1.25), V(w / 2, gf - 0.5, d / 2 + 1.25), V(w / 2, gf, d / 2), V(-w / 2, gf, d / 2), 'darktile#8c8a84', { double: true });
  eastRoof(b, 0, gf + uf + 0.14, 0, w - 0.5, d, 1.7, { tile: 'darktile#86847c', over: 0.75, lift: 0.5, ends: false, rafters: null, under: timber });
  // stepped "horse head" gable walls between neighbours
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const z0 = -d / 2 + k * 1.2, z1 = d / 2 - k * 1.2, y = gf + uf + 0.14 + k * 0.62;
    if (v === 1) {
      b.box(s * (w / 2) - 0.16, y - 0.2, z0, s * (w / 2) + 0.16, y + 0.55, z1, 'plaster#eae6da');
      b.box(s * (w / 2) - 0.24, y + 0.55, z0 - 0.15, s * (w / 2) + 0.24, y + 0.7, z1 + 0.15, 'darktile#55554f');
    }
  }
  b.sign(sign, 0, gf - 0.66, d / 2 + 1.2, { width: Math.min(w * 0.55, 3.2), back: true, edge: 'wood#3a1a0a' });
  if (vsign) b.sign(vsign, -w / 2 + 0.5, gf + 1.45, d / 2 + 0.82, { width: 0.45, back: true, edge: 'wood#3a1a0a' });
  for (const x of [-w / 2 + 1.1, 0, w / 2 - 1.1]) {
    ball(b, x, gf + 1.95, d / 2 + 0.85, 0.24, { l: 'fabric', c: '#d8231a', glow: 1.5 }, { seg: 10, steps: 6, sy: 0.84 });
    b.cyl(x, gf + 2.14, d / 2 + 0.85, 0.07, 0.07, 0.06, 'paint#c9a23a', { seg: 8 });
    b.beam(V(x, gf + 1.75, d / 2 + 0.85), V(x, gf + 1.5, d / 2 + 0.85), 0.05, 'fabric#e8b02a');
    b.beam(V(x, gf + 2.2, d / 2 + 0.85), V(x, gf + uf + 0.05, d / 2 + 0.6), 0.015, 'metal#2a2a2a');
  }
}
function glFarmhouse(b) {
  const w = 10.5, d = 6.6, h = 4.6, wall = 'brick#c49a62';
  b.box(-w / 2 - 0.2, -2, -d / 2 - 0.2, w / 2 + 0.2, 0.35, d / 2 + 0.2, 'rubble#948a76');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.35, z: d / 2, floors: 1, fh: 2.8, bays: 3, wall, win: 'lattice#5a3a22', ww: 0.42, wh: 0.46, frame: 'wood#4a3020', door: 1, doorFill: 'door#5a3420', cornice: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.15, z: d / 2, floors: 1, fh: 1.8, bays: 4, wall: 'wood#7a5232', win: 'shutters#6a4028', ww: 0.6, wh: 0.6, frame: 'wood#3a2414', cornice: false });
  sidesAndBack(b, w, d, h, wall, { y0: 0.35 });
  b.box(-w / 2 - 0.3, 3.05, d / 2, w / 2 + 0.3, 3.17, d / 2 + 0.9, 'wood#6a4628', { bottom: true });
  b.railing(V(-w / 2 - 0.2, 3.17, d / 2 + 0.85), V(w / 2 + 0.2, 3.17, d / 2 + 0.85), 0.8, 'wood#6a4628', { gap: 0.34 });
  b.gable(0, h + 0.3, 0, w, d, 1.9, 'darktile#6a6a62', { over: 0.85, wall });
  // corn and chillies hung to dry under the gallery
  for (let i = 0; i < 26; i++) { const x = -w / 2 + 0.4 + i * 0.38; limb(b, V(x, 3.0, d / 2 + 0.7), V(x, 2.55 - (i % 3) * 0.08, d / 2 + 0.72), 0.06, 0.03, i % 9 < 6 ? 'paint#e8ae22' : 'paint#b8241a', 5); }
}
function glVillageHouse(b, v) {
  const w = [9.5, 8][v], d = 6.4, h = 5.4, wall = v ? 'plaster#e4dccb' : 'brick#b4aea4';
  b.box(-w / 2 - 0.2, -2, -d / 2 - 0.2, w / 2 + 0.2, 0.3, d / 2 + 0.2, 'stone#8d867a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.3, z: d / 2, floors: 2, fh: h / 2, bays: 3, wall, win: 'lattice#6a3a22', ww: 0.5, wh: 0.5, frame: 'stone#b8b2a4', door: 1, doorFill: 'door#7a3a24' });
  sidesAndBack(b, w, d, h, wall, { y0: 0.3 });
  b.gable(0, h + 0.3, 0, w - 0.4, d, 1.7, 'darktile#85837b', { over: 0.55, wall });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const hw = d / 2 - k * 1.05, y = h + 0.05 + k * 0.62;
    b.box(s * (w / 2) - 0.16, y, -hw, s * (w / 2) + 0.16, y + 0.75, hw, 'plaster#e8e4d8');
    b.box(s * (w / 2) - 0.26, y + 0.75, -hw - 0.14, s * (w / 2) + 0.26, y + 0.9, hw + 0.14, 'darktile#4c4c46');
    for (const z of [-hw - 0.1, hw + 0.1]) b.beam(V(s * w / 2, y + 0.9, z), V(s * w / 2, y + 1.15, z * 1.12), 0.14, 'darktile#4c4c46');
  }
}
function glNineHorse(b, rnd) {
  // the great painted cliff that falls straight into the river
  const W = 150, H = 130, nx = 96, ny = 52;
  const grid = [];
  for (let i = 0; i <= nx; i++) {
    const col = [];
    for (let j = 0; j <= ny; j++) {
      const u = i / nx, x = -W / 2 + W * u, top = H * (0.5 + 0.5 * Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.5)) * (1 + 0.2 * fbm(u * 9, 2) + 0.07 * fbm(u * 31, 5));
      const t = j / ny, y = -6 + (top + 6) * t;
      const flute = (ridged(u * 17, t * 1.7 + 3) - 0.5) * 9 + 3 * fbm(u * 46, t * 6);
      const z = 30 * Math.sin(u * Math.PI) * (1 - Math.pow(t, 3)) + 7 * fbm(u * 8, t * 7) + flute - 34 * Math.pow(t, 6);
      col.push(V(x + 2.4 * fbm(u * 20, t * 9), y, z));
    }
    grid.push(col);
  }
  const at = (i, j) => grid[Math.max(0, Math.min(nx, i))][Math.max(0, Math.min(ny, j))];
  const normals = grid.map((col, i) => col.map((_, j) => V().crossVectors(V().subVectors(at(i + 1, j), at(i - 1, j)), V().subVectors(at(i, j + 1), at(i, j - 1))).normalize()));
  // ochre, cream and slate washes running down from the lip, which is what paints the horses
  const spots = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const u = i / nx, t = j / ny, green = t > 0.8 + 0.14 * fbm(u * 14, 1) || fbm(u * 8 + 9, t * 9) > 0.24;
    const n = [normals[i][j], normals[i + 1][j], normals[i + 1][j + 1], normals[i][j + 1]];
    const uv = (a, c) => [(a * W) / nx / 4, at(a, c).y / 4], mat = green ? 'leaf#4a6a2c' : 'rock#c8bc9c';
    b.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), mat, [uv(i, j), uv(i + 1, j), uv(i + 1, j + 1)], [n[0], n[1], n[2]]);
    b.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), mat, [uv(i, j), uv(i + 1, j + 1), uv(i, j + 1)], [n[0], n[2], n[3]]);
    if (green) spots.push([at(i, j), n[0]]);
  }
  for (let i = 0; i < nx; i++) b.quad(at(i, ny), at(i + 1, ny), at(i + 1, 0).clone().setZ(-40), at(i, 0).clone().setZ(-40), 'leaf#3a5522', { double: true });
  for (let k = 0; k < 800 && spots.length; k++) {
    const [p, n] = spots[(rnd() * spots.length) | 0], q = 1.4 + rnd() * 2;
    scrub(b, rnd, p.x + n.x * q * 0.3, p.y + n.y * q * 0.3, p.z + n.z * q * 0.3, q, SCRUB[k % 3]);
  }
  for (let k = 0; k < 70; k++) {
    const i = (rnd() * nx) | 0, p = at(i, ny - ((rnd() * 4) | 0));
    sprout(b, p.x, p.y - 2, p.z + 1, 4 + rnd() * 3.5, rnd() < 0.6 ? 'camphor' : 'bush', { lod: 3, w: 1.2 });
  }
}

async function guilinInit(assets, kit) {
  await prewarm(kit, [['buffalo', {}, 1], ['buffalo', { lie: true }, 1], ['buffalo', {}, 3], ['buffalo', { lie: true }, 3], ['cormorant', {}, 1], ['duck', { runner: true }, 2]]);
  const R = kit.rng(202);
  const board = boardMaker(kit), vboard = vertical(kit);
  const P = partsFor(kit, 'gl'), stone = karstMaterial(kit);
  const shopSigns = [board('桂林米粉', { w: 3.2 }), board('啤酒鱼 · 农家菜', { w: 3.2, bg: '#1f3a2a' }), board('手工扇 · 书画', { w: 3.2, bg: '#2a1c12' }),
    board('桂花糕', { w: 3.2, bg: '#8a5a12' }), board('茶馆', { w: 3.2, bg: '#3a2414' }), board('阳朔客栈', { w: 3.2, bg: '#5a1a10' })];
  const hung = [vboard('米粉'), vboard('客栈', { bg: '#1c2a3a' }), vboard('茶', { bg: '#1f3a2a' })];
  const names = { arch: board('阳朔西街', { w: 4.6, h: 0.8, bg: '#1c140e', fg: '#f2c94a' }), bridge: board('遇龙桥', { w: 1.8, h: 0.5, bg: '#b4ae9e', fg: '#2a221a' }), view: board('黄布倒影', { w: 2.2, h: 0.5 }), pomelo: board('沙田柚', { w: 1.9, h: 0.5, bg: '#8a6a0e' }), noodle: board('桂林米粉', { w: 2.2, h: 0.5 }), fan: board('书画纸扇', { w: 2.2, h: 0.5, bg: '#2a1c12' }), tea: board('桂花茶', { w: 1.5, h: 0.45, bg: '#3a2414' }), hire: board('单车出租', { w: 2.0, h: 0.5, bg: '#14503a', fg: '#ffffff' }) };

  for (let i = 0; i < 4; i++) {
    const o = [{ r: 34, h: 104, blunt: 0.56 }, { r: 46, h: 88, blunt: 0.7, lean: 0.2 }, { r: 30, h: 122, blunt: 0.46, lean: 0.06 }, { r: 55, h: 72, blunt: 0.62 }][i];
    const far_ = { ...o, seg: 14, rings: 9, clumps: 90, tuft: 2.3, crowns: 0 };
    P.lod(`karst${i}`, (b, far) => karst(b, kit.rng(300 + i), far ? far_ : { ...o, seg: 52, rings: 34, clumps: 460, crowns: 40, tuft: 1.45, rough: 1 }), { castShadow: false });
    P.lod(`karstmid${i}`, (b, far) => karst(b, kit.rng(300 + i), far ? far_ : { ...o, seg: 30, rings: 18, clumps: 190, crowns: 14, tuft: 1.9, rough: 1 }), { castShadow: false });
    for (const n of [`gl_karst${i}`, `gl_karstmid${i}`]) { paintStone(P.parts[n].geometry, KARST_ROCK); paintStone(P.parts[n].lod, KARST_ROCK); P.parts[n].material = stone; }
  }
  for (let i = 0; i < 2; i++) P.forest(`bamboo${i}`, { species: 'bamboo', h: 9.6 - i });
  P.forest('osmanthus', { species: 'osman', h: 5.2, w: 1.05 });
  P.forest('camphor', { species: 'camphor', h: 10 });
  P.forest('camphorfar', { species: 'camphor', h: 8, lod: 1.8 });
  P.forest('pomelotree', { species: 'lemon', h: 4.2, w: 1.15 });
  P.forest('banana', { species: 'banana', h: 3.4 });
  P.tuft('rice', { clump: 'rice', h: 0.74, w: 0.52, tint: '#d4d4a4' });
  // a square of standing ripe grain; laid edge to edge inside the golden plots
  P.parts.gl_field = { geometry: standIn({ crop: 'wheat', size: 4.6, seed: 5 }), lod: standIn({ crop: 'wheat', size: 4.6, seed: 5 }), material: kit.material, castShadow: false };
  P.tuft('grass', { clump: 'grass_a', h: 0.52, w: 0.78 });
  P.tuft('reed', { clump: 'tussock', h: 1.25, w: 0.72, tint: '#d4eab4' });
  P.add('straw', (b) => {
    b.lathe(0, 0, 0, [[0.2, -0.1], [0.62, 0.35], [0.5, 0.9], [0.2, 1.3], [0.02, 1.55]], 'thatch#d8b456', { seg: 11 });
    b.beam(V(0, 1.4, 0), V(0, 1.85, 0), 0.05, 'wood#7a5a30');
  });
  for (let v = 0; v < 3; v++) P.add(`shop${v}`, (b) => glShop(b, v, { sign: shopSigns[v], vsign: hung[v] }));
  for (let v = 0; v < 3; v++) P.add(`shopb${v}`, (b) => glShop(b, v, { sign: shopSigns[v + 3], vsign: hung[(v + 1) % 3] }));
  for (let v = 0; v < 2; v++) P.add(`house${v}`, (b) => glVillageHouse(b, v));
  P.add('house2', (b) => glFarmhouse(b));
  P.add('raft', (b) => glRaft(b, kit.rng(330), { canopy: '#b8342a', people: 3 }));
  P.add('raftb', (b) => glRaft(b, kit.rng(331), { canopy: '#2a6a8a', people: 2 }));
  P.add('fisher', (b) => glFisher(b, kit.rng(332)));
  P.add('ebike', (b) => glEbike(b, kit.rng(333)));
  P.add('buffalo', (b) => buffalo(b, 'graze'));
  P.add('buffalo2', (b) => buffalo(b));
  P.add('buffalo3', (b) => buffalo(b, 'lie'));
  P.add('duck', (b) => duck(b, 'duckkhaki', {}, true));
  P.add('duck2', (b) => duck(b, 'duckpied', {}, true));

  const karstAt = (f, s, d, k, scale, sink = 0) => f.put(`gl_karst${Math.abs(d) > 130 ? 'mid' : ''}${k}`, s, d, { y: Math.min(f.groundY(s, d), f.roadY(s)) - 2 - sink, rot: hash(s * 0.37 + d) * 6.28, scale });
  const populate = (f) => {
    // the karst towers: deterministic per cell, so chunks can be rebuilt in any order
    every(f, 40, 7, (s) => {
      for (const side of [-1, 1]) {
        const id = seg(s);
        const nearRiver = side < 0 && id === 'liriver', inTown = id === 'town';
        for (let ring = 0; ring < 3; ring++) {
          const key = s * 0.713 + side * 11.3 + ring * 41.7;
          if (hash(key) > (ring === 0 ? 0.3 : 0.56)) continue;
          let d = [64, 138, 270][ring] + hash(key + 1) * [52, 100, 150][ring];
          if (nearRiver) d += 112;
          if (inTown && ring === 0) d += 40;
          if (Math.abs(s - 5520) < 230 && side > 0) continue;
          const k = (hash(key + 2) * 4) | 0, size = [0.34, 0.8, 1.05][ring] + hash(key + 3) * [0.36, 0.55, 0.75][ring];
          karstAt(f, s + hash(key + 4) * 30, side * d, k, [size, size * (0.8 + hash(key + 5) * 0.55), size]);
          if (ring === 0) f.reserve(s - 25, s + 55, side * d - 30 * size, side * d + 30 * size);
        }
      }
    });
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s);
      if (sg.id === 'town') {
        if (s % 9 === 4) for (const side of [-1, 1]) {
          const d = side * (f.half + sg.pavement + 5);
          if (!f.free(s, d, 4)) continue;
          const v = (hash(s * 1.9 + side) * 3) | 0, w = [7.4, 6.2, 8.2][v];
          f.put(`gl_shop${hash(s * 2.3 + side) < 0.5 ? '' : 'b'}${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.08, scale: [(9.1) / w, 0.93 + hash(s + side * 3) * 0.16, 1] });
          f.reserve(s - 4.5, s + 4.5, d - 4, d + 4);
        }
      } else if (sg.id === 'liriver' && s % 180 === 90) {
        // a hamlet, not a terrace: each house at its own angle, with bamboo and banana between
        const k = Math.floor(s / 180);
        for (const [i, ds, d] of [[0, 0, 17], [1, 16, 22], [2, 33, 18]]) {
          const v = (k + i) % 3;
          f.put(`gl_house${v}`, s + ds, d, { face: 'road', rot: (hash(s + i * 7) - 0.5) * 0.9, y: f.groundY(s + ds, d) - 0.1, scale: [1, 0.9 + hash(s * 3 + i) * 0.2, 1] });
        }
        for (const [ds, d] of [[8, 25], [24, 28], [42, 21], [-8, 22]]) f.put(`gl_bamboo${ds % 16 ? 1 : 0}`, s + ds, d, { y: f.groundY(s + ds, d) - 0.1, rot: ds, scale: 0.8 });
        for (const [ds, d] of [[7, 13.5], [26, 12.5]]) f.put('gl_banana', s + ds, d, { y: f.groundY(s + ds, d) - 0.1, rot: ds });
        f.reserve(s - 8, s + 40, 11, 30);
      }
    }
    function seg(s) { return f.segmentAt(s).id; }
    // the far bank of the Li: groves and bamboo brakes of uneven height crowding the water, with open shingle
    // between them (trees sown one by one along the edge read as a planted row)
    every(f, 17, 5, (s) => {
      if (seg(s) !== 'liriver') return;
      const h = (n) => hash(s * 0.531 + n * 17.3);
      if (h(0) > 0.72) return;
      const bamboo = h(1) < 0.3, n = 3 + ((h(2) * 7) | 0), mid = s + (h(3) - 0.5) * 14, size = 0.55 + h(4) * h(4) * 1.1;
      for (let i = 0; i < n; i++) {
        const at = mid + (h(5 + i) - 0.5) * 13, d = -(132 + h(20 + i) * 15), y = f.groundY(at, d);
        if (y < 0.2) continue;
        const k = size * (0.55 + h(35 + i) * 0.75);
        f.put(bamboo && i % 3 ? `gl_bamboo${i % 2}` : 'gl_camphorfar', at, d, { y: y - 0.4, rot: h(50 + i) * 6.3, scale: [k * (1 + h(65 + i) * 0.3), k, k * (1 + h(65 + i) * 0.3)] });
      }
    });
    // golden rice: squares of standing grain over every ripe plot of the ground's own patchwork
    for (let s = Math.ceil(f.s0 / 4.3) * 4.3; s < f.s0 + f.length; s += 4.3) {
      const sg = f.segmentAt(s);
      if (sg.ground !== GL_PADDY) continue;
      for (const side of [-1, 1]) {
        if (sg.id === 'liriver' && side < 0 || sg.id === 'yulong' && side > 0) continue;
        for (let d = 11; d < 56; d += 4.3) {
          const row = Math.floor(d / 23), along = s + 7 * row, inS = ((along % 26) + 26) % 26, inD = d % 23;
          if (inS < 4.9 || inS > 23.7 || inD < 5.2 || inD > 20.8) continue;
          if (hash(Math.floor(along / 26) * 5.1 + row * 13.7 + (side > 0 ? 3 : 0)) >= 0.62) continue;
          const y = f.groundY(s, side * d);
          if (y < 0.1 || y > f.roadY(s) - 0.6 || !f.free(s, side * d, 2.3)) continue;
          f.put('gl_field', s, side * d, { y: y - 0.06, rot: (hash(s * 3 + d) * 4 | 0) * Math.PI / 2 });
        }
      }
    }
  };

  const river = (f, list) => movers(f, P.parts, list);
  const field = (f, side, a) => Math.max(f.groundY(f.at, side * a), -0.1);
  const events = {
    rafts(f, o) {
      const d0 = o.d ?? -40;
      return river(f, Array.from({ length: 5 }, (_, i) => ({ part: i % 2 ? 'gl_raft' : 'gl_raftb', s: f.at + i * 22 + f.rnd() * 8, d: d0 - Math.sign(d0 || -1) * -1 * ((i % 3) * 11), y: -0.14, rot: Math.PI / 2 + (i % 2) * Math.PI + (f.rnd() - 0.5) * 0.25, step: cruise(24, 0.9, i / 5) })));
    },
    cormorant(f) {
      return river(f, [
        { part: 'gl_fisher', s: f.at + 12, d: -18, y: -0.12, rot: Math.PI / 2 + 0.25, step: bob(0.04, 1.1) },
        { part: 'gl_fisher', s: f.at + 46, d: -31, y: -0.12, rot: -Math.PI / 2 + 0.5, step: bob(0.05, 1.3, 2) },
        { part: 'gl_fisher', s: f.at + 95, d: -52, y: -0.12, rot: Math.PI / 2 - 0.4, step: bob(0.04, 0.9, 4) },
      ]);
    },
    bamboogrove(f) {
      // phoenix bamboo leaning over the road from both banks
      for (let i = 0; i < 26; i++) for (const side of [-1, 1]) {
        const s = f.at + i * 5.2 + f.rnd() * 2, d = side * (f.half + 1.7 + f.rnd() * 0.9);
        f.put(`gl_bamboo${(i + (side > 0 ? 1 : 0)) % 2}`, s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 1 + f.rnd() * 0.25, tilt: side * 0.2 });
      }
    },
    ninehorse(f) {
      let green;
      const hill = f.build((b) => { glNineHorse(b, kit.rng(340)); green = b.sprouts; }, f.at, -212, { face: 'road', y: -2 });
      hill.material = stone;
      paintFace(hill.geometry, ['#6e6e66', '#a8a498', '#c89c6a', '#d0bc92', '#e8e0c8', '#f4eee0']);
      hill.geometry.userData.sprouts = green;
    },
    osmanthus(f) {
      for (let i = 0; i < 24; i++) {
        const s = f.at + i * 5.5 + f.rnd() * 2, side = i % 2 ? 1 : -1, d = side * (f.half + 2.8 + f.rnd() * 1.4);
        f.put('gl_osmanthus', s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 0.85 + f.rnd() * 0.3 });
      }
    },
    fishvillage(f) {
      for (const [ds, d, v, a] of [[0, 16, 0, 0.1], [12, 27, 2, -0.4], [28, 15.5, 1, 0.25], [44, 25, 0, -0.2], [60, 17, 2, 0.15], [75, 28, 1, 0.5]]) f.put(`gl_house${v}`, f.at + ds, d, { face: 'road', rot: a, y: f.groundY(f.at + ds, d) - 0.1 });
      for (const [ds, d] of [[7, 22], [20, 14], [36, 21], [52, 14], [66, 24], [84, 18]]) f.put(`gl_bamboo${ds % 16 ? 1 : 0}`, f.at + ds, d, { y: f.groundY(f.at + ds, d) - 0.1, rot: ds, scale: 0.75 });
      // stone jetty steps down to the boats
      f.build((b) => {
        for (let i = 0; i < 9; i++) b.box(-6, -i * 0.42 - 3, i * 0.6, 6, -i * 0.42, i * 0.6 + 0.6, 'stone#a09886');
        const r = kit.rng(341);
        for (const x of [-2.6, -1.8, 2.4]) b.lathe(x, x > 0 ? 0 : -0.42, x > 0 ? -0.6 : 0.9, [[0.16, 0], [0.3, 0.18], [0.24, 0.4], [0.28, 0.45]], 'thatch#8a6c3c', { seg: 12 });
        b.beam(V(3.4, 0.05, -0.2), V(5.4, 0.12, 0.9), 0.09, 'leaf#b4a45a').beam(V(3.3, 0.05, 0.1), V(5.2, 0.12, 1.3), 0.09, 'leaf#9c9248');
      }, f.at + 30, -(f.half + 4.5), { face: 'road', y: f.roadY(f.at + 30) - 0.15, rot: Math.PI });
      return river(f, [0, 1, 2, 3].map((i) => ({ part: i % 2 ? 'gl_raft' : 'gl_raftb', s: f.at + 12 + i * 12, d: -(17 + (i % 2) * 3), y: -0.15, rot: Math.PI / 2 + 0.1 * i, step: bob(0.03, 1.2, i) })));
    },
    yellowcloth(f) {
      const d = -(f.half + 4);
      f.build((b) => {
        b.box(-8, -4, -2.2, 8, 0.1, 2.2, 'stone#a8a090');
        rail(b, -8, 8, 2, { mat: 'stone#c2bcac', gap: 1.3 });
        for (const x of [-4.6, 0, 4.2]) b.box(x - 0.9, 0.45, -1.5, x + 0.9, 0.55, -1.0, 'stone#b4ae9e', { bottom: true }).box(x - 0.75, 0.1, -1.42, x - 0.55, 0.45, -1.08, 'stone#8e887a').box(x + 0.55, 0.1, -1.42, x + 0.75, 0.45, -1.08, 'stone#8e887a');
        b.sign(names.view, 7.2, 1.9, -1.6, { width: 1.7 }); b.beam(V(7.2, 0, -1.65), V(7.2, 1.8, -1.65), 0.09, 'wood#6a4a30');
      }, f.at, d, { face: 'road', y: f.roadY(f.at) - 0.1, rot: Math.PI });
    },
    buffalo(f) {
      for (let i = 0; i < 5; i++) {
        const side = i % 2 ? 1 : -1, s = f.at + i * 14 + f.rnd() * 6, d = side * (10 + f.rnd() * 14);
        f.put(['gl_buffalo', 'gl_buffalo2', 'gl_buffalo', 'gl_buffalo3', 'gl_buffalo2'][i], s, d, { y: f.groundY(s, d) - 0.05, rot: f.rnd() * 6, scale: 0.95 + f.rnd() * 0.15 });
      }
    },
    harvest(f) {
      for (let i = 0; i < 26; i++) {
        const side = i % 2 ? 1 : -1, s = f.at + f.rnd() * 90, d = side * (9 + f.rnd() * 34);
        f.put('gl_straw', s, d, { y: f.groundY(s, d) - 0.05, rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.4 });
      }
      // the square threshing tubs and the sheaves stood up to dry beside them
      for (const [ds, d] of [[8, -10], [22, 11], [50, -12.5], [66, 10]]) f.put('gl_thresher', f.at + ds, d, { y: f.groundY(f.at + ds, d) - 0.05, rot: ds * 0.7 });
    },
    ducks(f) {
      // a duck keeper walks his flock along the dike with a long bamboo pole
      const list = Array.from({ length: 36 }, () => ({ part: 'gl_duck', s: f.at + f.rnd() * 22, d: f.half + 3.6 + f.rnd() * 3.2, y: f.roadY(f.at) - 0.55, rot: Math.PI + (f.rnd() - 0.5), scale: 0.9 + f.rnd() * 0.2 }));
      list.forEach((o, i) => { const ph = i * 1.7; if (i % 4 === 3) o.part = 'gl_duck2'; o.step = (t, m, home) => { m.position.z = home.z - ((t * 0.35) % 30); m.position.y = home.y + Math.abs(Math.sin(t * 5 + ph)) * 0.04; m.rotation.z = Math.sin(t * 5 + ph) * 0.12; }; });
      // the keeper's flag stick, planted: the flock stays about it
      f.build((b) => { b.beam(V(0.12, 1.05, 0.3), V(0.6, 3.1, 1.4), 0.03, 'wood#a8884a'); b.quad(V(0.6, 3.1, 1.4), V(0.6, 2.75, 1.4), V(1.1, 2.8, 1.7), V(1.1, 3.05, 1.7), 'fabric#c8301a', { double: true }); }, f.at - 4, f.half + 5, { y: f.roadY(f.at) - 0.55, face: 'along' });
      return river(f, list);
    },
    lotuspond(f) {
      // a pond with an uneven bank, not a tank
      const water = f.own(new THREE.CircleGeometry(0.62, 26).rotateX(-Math.PI / 2));
      const wp = water.attributes.position;
      for (let i = 1; i < wp.count; i++) { const k = 0.8 + 0.32 * hash((i % 26) * 7.7); wp.setXYZ(i, wp.getX(i) * k, 0, wp.getZ(i) * k); }
      const pond = f.add(new THREE.Mesh(water, kit.water('#465a3c', { ripple: 0.5 })), f.at + 30, -(f.half + 17), { y: f.roadY(f.at) - 0.85 });
      pond.scale.set(20, 1, 64);
      for (let i = 0; i < 26; i++) f.put('gl_lotus', f.at + f.rnd() * 60, -(f.half + 9 + f.rnd() * 16), { y: f.roadY(f.at) - 0.83, rot: f.rnd() * 6 });
      f.put('gl_pavilion', f.at + 30, -(f.half + 29), { y: f.roadY(f.at) - 0.4, face: 'road' });
    },
    ricedrying(f) {
      // harvested grain spread on the roadside in long golden mats, the wooden rakes left lying
      f.build((b) => {
        const r = kit.rng(345);
        for (let i = 0; i < 6; i++) {
          b.box(-13 + i * 4.4, -0.6, -1.3, -9.2 + i * 4.4, 0.02, 1.3, 'thatch#e8b83a');
          for (let k = 0; k < 90; k++) { const x = -12.8 + i * 4.4 + r() * 3.4, z = -1.1 + r() * 2.2; b.blade(V(x, 0.03, z), V(x + 0.2, 0.03, z + 0.03), V(x + 0.1, 0.06, z + 0.09), r() < 0.5 ? 'leaf#f4d45a' : 'leaf#c89c2c'); }
        }
        for (const x of [-6, 7]) {
          b.beam(V(x + 0.3, 0.3, 1.5), V(x + 1.6, 0.06, 0.1), 0.04, 'wood#8a6a40');
          b.box(x + 1.5, 0.02, -0.25, x + 1.7, 0.16, 0.45, 'wood#8a6a40');
        }
        for (const x of [-12.5, 11.5]) b.lathe(x, 0, 1.6, [[0.3, 0], [0.42, 0.3], [0.4, 0.62], [0.2, 0.78], [0.26, 0.86]], 'fabric#d8cca8', { seg: 10 });
      }, f.at, f.half + 3.4, { face: 'road', y: f.roadY(f.at) - 0.22 });
    },
    pomeloorchard(f) {
      for (let i = 0; i < 40; i++) {
        const s = f.at + (i % 10) * 8 + f.rnd(), side = i % 20 < 10 ? 1 : -1, d = side * (f.half + 3.5 + Math.floor((i % 40) / 20) * 7);
        f.put('gl_pomelotree', s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 0.9 + f.rnd() * 0.25 });
      }
    },
    pomelostall(f) {
      f.build((b) => {
        const r = kit.rng(346);
        stallFrame(b, r, { cloth: '#c8961a', goods: ['#e8cc3a', '#d8bc1e', '#c8c83a'], board: names.pomelo });
        for (let i = 0; i < 22; i++) ball(b, -1.9 + (i % 5) * 0.24, 0.14 + Math.floor(i / 10) * 0.22, 0.7 + Math.floor((i % 10) / 5) * 0.24, 0.13, 'paint#e4cc32', { seg: 8, steps: 5 });
      }, f.at, f.half + 2.7, { face: 'road', y: f.roadY(f.at) - 0.18 });
    },
    yulongbridge(f) {
      f.build((b) => { glStoneBridge(b); b.sign(names.bridge, 0, 5.0, 2.14, { width: 2, back: false }); }, f.at, f.half + 34, { face: 'road', y: 0.1 });
      return river(f, [{ part: 'gl_raftb', s: f.at - 20, d: 24, y: -0.14, rot: Math.PI / 2, step: cruise(18, 0.7) }, { part: 'gl_raft', s: f.at + 26, d: 30, y: -0.14, rot: Math.PI / 2, step: cruise(14, 0.8, 0.5) }]);
    },
    banyan(f) {
      // the ancient great banyan of Yangshuo, its roots dropping to the ground
      const ring = f.build((b) => {
        const r = kit.rng(347);
        for (let i = 0; i < 16; i++) { const a = r() * TAU; b.quad(V(Math.cos(a) * 1.9, 2.4, Math.sin(a) * 1.9), V(Math.cos(a + 0.16) * 1.9, 2.4, Math.sin(a + 0.16) * 1.9), V(Math.cos(a + 0.16) * 1.95, 1.5, Math.sin(a + 0.16) * 1.95), V(Math.cos(a) * 1.95, 1.5, Math.sin(a) * 1.95), 'fabric#c8241a', { double: true }); }
        b.lathe(0, -0.6, 0, [[4.6, 0], [4.6, 0.9], [4.2, 0.95]], 'stone#a8a090', { seg: 18 });
        for (let i = 0; i < 3; i++) { const z = -3.4 + i * 3; b.box(5.4, 0.42, z - 0.8, 5.9, 0.52, z + 0.8, 'stone#b4ae9e', { bottom: true }); for (const k of [-0.6, 0.6]) b.box(5.45, -0.2, z + k - 0.1, 5.85, 0.42, z + k + 0.1, 'stone#8e887a'); }
      }, f.at, -(f.half + 14), { y: f.roadY(f.at) - 0.2 });
      ring.geometry.userData.sprouts = [{ at: V(0, -0.4, 0), species: 'banyan', h: 15 }];
    },
    waterwheel(f) {
      const s = f.at, d = f.half + 11;
      const made = [];
      for (const [ds, dd] of [[0, 0], [14, 2.5]]) {
        const water = f.own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
        if (!ds) { const w = f.add(new THREE.Mesh(water, kit.water('#47603e', { ripple: 1.3 })), s + 7, d + 4, { y: 0.04 }); w.scale.set(12, 1, 30); }
        made.push(f.build(glWaterWheel, s + ds, d + dd, { y: 0.3, rot: -Math.PI / 2 + f.heading(s) }));
      }
      f.put('gl_house1', s + 30, d + 6, { face: 'road', y: f.groundY(s + 30, d + 6) - 0.1 });
    },
    archway(f) {
      f.build((b) => {
        for (const s of [-1, 1]) {
          b.cyl(s * 4.4, -1, 0, 0.32, 0.28, 6.6, 'wood#8a2416', { seg: 11 });
          b.box(s * 4.4 - 0.55, -1, -0.55, s * 4.4 + 0.55, 0.6, 0.55, 'stone#a8a090');
          eastRoof(b, s * 4.4, 6.2, 0, 1.8, 1.1, 0.8, { tile: 'darktile#6a7a6a', over: 0.5, lift: 0.4, ends: false, rafters: null });
        }
        b.box(-4.4, 4.7, -0.2, 4.4, 5.0, 0.2, 'wood#2f5a6a').box(-4.4, 6.0, -0.2, 4.4, 6.35, 0.2, 'wood#8a2416');
        brackets(b, -3.6, 3.6, 6.35, 0, { step: 0.9 });
        eastRoof(b, 0, 6.9, 0, 7, 1.6, 1.25, { tile: 'darktile#6a7a6a', over: 0.75, lift: 0.7, sag: 0.28, rafters: null });
        b.sign(names.arch, 0, 5.5, 0.22, { width: 4.4, back: false }).at(0, 0, 0, Math.PI, () => b.sign(names.arch, 0, 5.5, 0.22, { width: 4.4, back: false }));
        for (const x of [-3.2, -2, 2, 3.2]) ball(b, x, 4.3, 0, 0.32, { l: 'fabric', c: '#d8231a', glow: 1.5 }, { seg: 11, steps: 7, sy: 0.84 });
      }, f.at, 0, { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    streetlife(f, o) {
      const stalls = [
        { cloth: '#b82a1a', goods: ['#e8dcc0', '#8a3a1a', '#4a7a2a'], board: names.noodle },
        { cloth: '#2a3a5a', goods: ['#e8e0cc', '#c8341a', '#d8a02a'], board: names.fan },
      ];
      const st = stalls[o.kind || 0];
      f.build((b) => {
        const r = kit.rng(348 + (o.kind || 0));
        stallFrame(b, r, st);
        for (const x of [1.9, 3.1]) b.cyl(x, 0, 0.95, 0.17, 0.17, 0.42, 'wood#8a6038', { seg: 8 });
        b.cyl(2.5, 0, 0.95, 0.05, 0.05, 0.7, 'wood#6a4a30', { seg: 6 }).cyl(2.5, 0.7, 0.95, 0.4, 0.4, 0.05, 'wood#9a7448', { seg: 12 });
        if (o.kind === 1) for (let i = 0; i < 6; i++) { const x = -1 + i * 0.4; for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI, c = ((k + 1) / 9) * Math.PI; b.blade(V(x, 1.25, 0.66), V(x + Math.cos(a) * 0.22, 1.25 + Math.sin(a) * 0.22, 0.66), V(x + Math.cos(c) * 0.22, 1.25 + Math.sin(c) * 0.22, 0.66), k % 2 ? 'fabric#e8e0cc' : ['fabric#c8341a', 'fabric#2a5a8a'][i % 2]); } }
      }, f.at, f.half + 2.3, { face: 'road', y: f.roadY(f.at) + 0.08 });
    },
    teatable(f) {
      // a pavement tea stall: the big kettle, a bamboo table and stools, sweet-osmanthus tea
      f.build((b) => {
        b.cyl(-1.5, 0, 0.1, 0.3, 0.34, 0.62, 'brick#a86a4a', { seg: 12 });
        ball(b, -1.5, 0.62, 0.1, 0.12, { l: 'paint', c: '#ff8a2a', glow: 2 }, { seg: 6, steps: 3, sy: 0.4 });
        b.lathe(-1.5, 0.66, 0.1, [[0.22, 0], [0.3, 0.14], [0.26, 0.34], [0.1, 0.42], [0.03, 0.48]], 'metal#9aa0a4', { seg: 14 });
        b.beam(V(-1.25, 0.82, 0.1), V(-0.98, 1.06, 0.1), 0.05, 'metal#9aa0a4');
        b.box(-0.55, 0.62, -0.4, 0.55, 0.68, 0.4, 'thatch#c8a86a', { bottom: true });
        for (const x of [-0.48, 0.48]) for (const z of [-0.33, 0.33]) b.beam(V(x, 0, z), V(x, 0.62, z), 0.05, 'thatch#a8884a');
        b.lathe(0.1, 0.68, 0, [[0.07, 0], [0.13, 0.07], [0.09, 0.15], [0.03, 0.18]], 'paint#8a4a2a', { seg: 12 });
        for (let i = 0; i < 4; i++) b.cyl(-0.3 + (i % 2) * 0.62, 0.68, -0.2 + Math.floor(i / 2) * 0.4, 0.035, 0.05, 0.06, 'paint#f0ece0', { seg: 8 });
        for (const [x, z] of [[-0.9, 0.1], [0.95, 0.15], [0.1, 0.8]]) b.cyl(x, 0, z, 0.17, 0.17, 0.36, 'thatch#b89858', { seg: 9 });
        for (const x of [1.5, 1.85]) b.lathe(x, 0, -0.35, [[0.1, 0], [0.16, 0.2], [0.14, 0.34], [0.09, 0.4]], 'paint#5a3420', { seg: 10 });
        b.beam(V(1.7, 0, -0.55), V(1.7, 2.2, -0.55), 0.06, 'wood#6a4a30');
        b.sign(names.tea, 1.7, 2.0, -0.5, { width: 1.5 });
      }, f.at, f.half + 2.3, { face: 'road', y: f.roadY(f.at) + 0.08 });
      f.put('gl_osmanthus', f.at + 3.2, f.half + 2.6, { y: f.roadY(f.at) - 0.05, scale: 0.55 });
    },
    bikerack(f) {
      // a row of hire bicycles waiting for the ride out among the peaks
      for (let i = 0; i < 9; i++) f.put('gl_bike', f.at + i * 1.15, f.half + 2.6, { y: f.roadY(f.at + i * 1.15) - 0.28, rot: f.heading(f.at) + Math.PI / 2 + (hash(i) - 0.5) * 0.12 });
      f.build((b) => { for (const x of [-0.9, 0.9]) b.beam(V(x, 0, 0), V(x, 2.0, 0), 0.08, 'wood#6a4a30'); b.sign(names.hire, 0, 1.8, 0.07, { width: 2.0 }); }, f.at - 2.5, f.half + 2.4, { face: 'driver', y: f.roadY(f.at) - 0.3 });
    },
    moonhill(f) {
      // its face, with the round arch, is turned to the driver coming up the valley
      f.put('gl_moonarch', f.at, 168, { y: f.roadY(f.at) - 6, rot: f.heading(f.at) - 0.45 });
      for (let i = 0; i < 30; i++) {
        const s = f.at - 110 + f.rnd() * 220, d = 30 + f.rnd() * 85;
        f.put('gl_camphorfar', s, d, { y: f.groundY(s, d) - 0.3, rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.6 });
      }
    },
  };

  P.add('moonarch', (b) => glMoonHill(b, kit.rng(360)), { castShadow: false });
  paintStone(P.parts.gl_moonarch.geometry, KARST_ROCK, 41, 7);
  P.parts.gl_moonarch.material = stone;
  P.add('pavilion', (b) => gwPavilion(b, { tile: 'darktile#5a7a62', col: 'wood#a8281a' }));
  P.add('lotus', (b) => lotus(b, kit.rng(361), {}));
  P.add('bike', (b) => {
    wheelAt(b, 0, -0.55, 0.34, { w: 0.045 }); wheelAt(b, 0, 0.55, 0.34, { w: 0.045 });
    for (const [a, c] of [[V(0, 0.34, -0.55), V(0, 0.92, -0.4)], [V(0, 0.34, 0.55), V(0, 0.85, 0.2)], [V(0, 0.36, 0.05), V(0, 0.85, 0.2)], [V(0, 0.36, 0.05), V(0, 0.92, -0.4)], [V(0, 0.85, 0.2), V(0, 0.88, -0.4)], [V(-0.25, 1.0, -0.4), V(0.25, 1.0, -0.4)]]) b.beam(a, c, 0.035, 'paint#c8641a');
    b.box(-0.07, 0.87, 0.12, 0.07, 0.93, 0.36, 'fabric#1c1c20');
    b.box(-0.2, 0.86, -0.7, 0.2, 1.06, -0.46, 'thatch#a8844a');
  });
  P.add('thresher', (b) => {
    const r = kit.rng(363);
    for (const [x0, z0, x1, z1] of [[-0.8, -0.8, 0.8, -0.72], [-0.8, 0.72, 0.8, 0.8], [-0.8, -0.72, -0.72, 0.72], [0.72, -0.72, 0.8, 0.72]]) b.box(x0, 0.1, z0, x1, 0.78, z1, 'wood#8a6a40');
    b.box(-0.8, 0.02, -0.8, 0.8, 0.1, 0.8, 'wood#6a5030');
    b.box(-0.6, 0.1, -0.6, 0.6, 0.45, 0.6, 'thatch#e0b83c');
    for (let k = 0; k < 7; k++) {
      const x = 1.2 + (k % 3) * 0.5 + r() * 0.2, z = -0.7 + Math.floor(k / 3) * 0.6;
      b.lathe(x, 0, z, [[0.24, 0], [0.09, 0.42], [0.07, 0.55], [0.2, 0.86], [0.01, 0.92]], k % 2 ? 'thatch#d8b044' : 'thatch#c89c38', { seg: 9 });
    }
  });

  return {
    parts: farLight(P.parts), populate, events,
    backdrop(b) {
      const layer = (r0, r1, cell, radius, h, seed, look, order) => {
        const field = karstField(cell, radius, h, seed);
        b.range({ r0, r1, na: 1500, nr: 26, height: (x, z, th, t) => ringWindow(t) * (field(x, z) * b.sunGap(th, 0.12) + 7 + 5 * b.fbm(x / 120, z / 120)) }, look, order);
      };
      layer(930, 1350, 150, 74, 200, 5, { rock: '#8d8a74', rock2: '#a8a48c', veg: '#31481f', vegLine: 500, vegAmt: 1, haze: 0.36, bump: 0.9, mist: 0.75 }, -22);
      layer(1500, 2200, 210, 108, 290, 9, { rock: '#79807e', veg: '#3a5040', vegLine: 500, vegAmt: 1, haze: 0.6, bump: 0.7, mist: 0.8 }, -26);
      layer(2400, 3200, 300, 150, 400, 17, { rock: '#6c7884', veg: '#4a5e62', vegLine: 600, vegAmt: 1, haze: 0.76, bump: 0.5, mist: 0.7 }, -32);
    },
  };
}

const GUILIN = {
  id: 'cn-guilin',
  country: 'Trung Quốc', name: 'Quế Lâm · Dương Sóc', flag: '🇨🇳', continent: 'asia', leftHand: false,
  blurb: 'Núi đá vôi soi bóng sông Li, ngư ông chim cốc, đồng lúa vàng và phố Tây',
  kind: ['river', 'mountain', 'countryside', 'town'],
  season: 'autumn',
  road: { lanes: 2, laneWidth: 2.9, shoulder: 0.35, surface: 'asphalt', bend: 0.6, height: glRoad, markings: { centre: 'dashed-yellow', edge: 'white' } },
  water: { level: 0, color: '#3c5e4a', mix: 0.65, waves: 0.12 },
  times: { dawn: 3, sunset: 4, day: 3, night: 1 },
  weather: { clear: 5, overcast: 3, rain: 1.2, storm: 0, snow: 0, fog: 2 },
  air: { tint: '#cbd6dc', mix: 0.14, near: 200, far: 1700 },
  life: [],
  traffic: {
    density: 0.45,
    mix: { sedan: 2, suv: 2, van: 1.5, minivan: 1, bus: 0.4, scooter: 5, bicycle: 4, moto: 1 },
    local: [{ id: 'ebike', part: 'gl_ebike', kmh: 25, share: 0.8, reason: 'Xe đạp điện che dù là phương tiện phổ biến nhất ở Dương Sóc' }],
  },
  people: {
    density: 0.5,
    dress: ['nón rộng vành đan tre (đấu lạp)', 'áo tơi lá', 'áo mỏng mùa thu', 'du khách đeo ba lô'],
    activities: ['gặt lúa', 'phơi thóc', 'đánh cá bằng chim cốc', 'đi bè tre', 'đạp xe', 'bán bưởi', 'kéo đàn nhị'],
  },
  signs: { style: 'vienna', name: '阳朔', alt: 'Dương Sóc · Quế Lâm' },
  authentic: {
    rafts: 'Bè tre chở khách trên sông Li và sông Ngọc Long',
    cormorant: 'Nghề đánh cá bằng chim cốc của ngư ông sông Li, áo tơi nón lá, đèn bão',
    bamboogrove: 'Trúc đuôi phượng mọc thành bụi dọc hai bờ sông Li',
    ninehorse: 'Vách Cửu Mã Họa Sơn, thắng cảnh nổi tiếng trên sông Li',
    osmanthus: 'Hoa quế nở rộ mùa thu, loài cây làm nên tên Quế Lâm',
    fishvillage: 'Làng cổ Hưng Bình nhà tường đầu ngựa bên bến sông',
    yellowcloth: 'Bãi Hoàng Bố: cảnh in trên tờ 20 tệ',
    buffalo: 'Trâu nước gặm cỏ bên ruộng ở Quảng Tây',
    harvest: 'Mùa gặt lúa tháng mười, rơm đụn giữa đồng',
    ducks: 'Đàn vịt thả đồng quanh cây sào treo cờ của người chăn',
    lotuspond: 'Ao sen và đình ngắm cảnh ở làng quê Quảng Tây',
    ricedrying: 'Phơi thóc vàng ngay mép đường làng sau vụ gặt',
    pomeloorchard: 'Vườn bưởi Sa Điền của Dương Sóc chín vào mùa thu',
    pomelostall: 'Bưởi Sa Điền bán ven đường',
    yulongbridge: 'Cầu vòm đá cổ Ngộ Long (thời Minh) trên sông Ngọc Long',
    banyan: 'Đại Dong Thụ, cây đa nghìn năm nổi tiếng của Dương Sóc',
    waterwheel: 'Guồng nước tre đưa nước lên ruộng ở Quảng Tây',
    archway: 'Cổng gỗ đầu Phố Tây Dương Sóc',
    streetlife: 'Bún Quế Lâm và quạt thư pháp, nghề và món của địa phương',
    teatable: 'Sạp trà hoa quế trên phố, hương vị của Quế Lâm mùa thu',
    bikerack: 'Thuê xe đạp dạo giữa núi đá là thú du ngoạn nổi tiếng ở Dương Sóc',
    moonhill: 'Núi Mặt Trăng (Nguyệt Lượng Sơn) với vòm đá tròn xuyên núi',
    birds: 'Cò trắng kiếm ăn trên ruộng và bãi sông',
  },
  route: {
    length: 6000, limit: 40,
    zones: [{ from: 0, limit: 45 }, { from: 2700, limit: 40 }, { from: 3800, limit: 25 }, { from: 4900, limit: 45 }],
    blend: 120,
    segments: [
      {
        at: 0, id: 'liriver', name: 'Đôi bờ sông Li', terrain: sides(glLi, glPaddy), ground: GL_PADDY,
        plants: [
          { kind: 'gl_bamboo0', per100: 4, d: [6, 9], side: 'left', scale: [0.75, 1.05] },
          { kind: 'gl_bamboo1', per100: 3, d: [130, 160], side: 'left', scale: [0.9, 1.3] },
          { kind: 'gl_camphorfar', per100: 24, d: [152, 260], side: 'left', scale: [0.8, 1.5], bias: 1 },
          { kind: 'gl_reed', per100: 40, d: [8, 13], side: 'left', scale: [0.7, 1.2], wet: true },
          { kind: 'gl_rice', per100: 150, d: [8.5, 30], side: 'right', scale: [0.8, 1.2], bias: 1 },
          { kind: 'gl_banana', per100: 2, d: [6.5, 9], side: 'right', scale: [0.8, 1.1] },
          { kind: 'gl_bamboo0', per100: 2, d: [50, 110], side: 'right', scale: [0.8, 1.2] },
          { kind: 'gl_camphor', per100: 2, d: [40, 90], side: 'right', scale: [0.8, 1.2] },
          { kind: 'gl_grass', per100: 130, d: [3.6, 9], scale: [0.6, 1.2] },
        ],
      },
      {
        at: 1450, id: 'paddy', name: 'Cánh đồng lúa chín', terrain: sides(glPaddy), ground: GL_PADDY,
        plants: [
          { kind: 'gl_rice', per100: 160, d: [8.5, 32], scale: [0.85, 1.25], bias: 1 },
          { kind: 'gl_bamboo0', per100: 1.6, d: [30, 80], scale: [0.8, 1.2] },
          { kind: 'gl_camphor', per100: 1.6, d: [50, 120], scale: [0.8, 1.3] },
          { kind: 'gl_banana', per100: 2, d: [6.5, 10], scale: [0.8, 1.1] },
          { kind: 'gl_camphorfar', per100: 14, d: [95, 260], scale: [0.8, 1.4], bias: 1 },
          { kind: 'gl_grass', per100: 130, d: [3.6, 8.6], scale: [0.6, 1.2] },
        ],
      },
      {
        at: 2700, id: 'yulong', name: 'Sông Ngọc Long', terrain: sides(glPaddy, glYulong), ground: GL_PADDY,
        plants: [
          { kind: 'gl_bamboo0', per100: 7, d: [6, 9], side: 'right', scale: [0.7, 1] },
          { kind: 'gl_bamboo1', per100: 9, d: [48, 66], side: 'right', scale: [0.8, 1.3] },
          { kind: 'gl_camphorfar', per100: 26, d: [56, 200], side: 'right', scale: [0.8, 1.5], bias: 1 },
          { kind: 'gl_reed', per100: 46, d: [8, 14], side: 'right', scale: [0.7, 1.2], wet: true },
          { kind: 'gl_rice', per100: 150, d: [8.5, 34], side: 'left', scale: [0.85, 1.25], bias: 1 },
          { kind: 'gl_camphor', per100: 3, d: [36, 100], side: 'left', scale: [0.8, 1.2] },
          { kind: 'gl_banana', per100: 3, d: [6.5, 10], side: 'left', scale: [0.8, 1.1] },
          { kind: 'gl_grass', per100: 130, d: [3.6, 8.6], scale: [0.6, 1.2] },
        ],
      },
      {
        at: GL_TOWN[0], id: 'town', name: 'Phố Tây Dương Sóc', terrain: sides(flat({ drop: 0.12, rough: 0.04 })), ground: GL_STONE_TOWN, pavement: 2.4, kerb: '#b4ac9c',
        plants: [
          { kind: 'gl_osmanthus', every: 34, d: [4.6, 4.8], onPavement: true, scale: [0.6, 0.75], clear: 1 },
          { kind: 'gl_camphor', per100: 6, d: [20, 60], scale: [0.8, 1.2] },
          { kind: 'gl_camphorfar', per100: 10, d: [60, 130], scale: [0.8, 1.4] },
        ],
      },
      {
        at: GL_TOWN[1], id: 'moonhill', name: 'Đường tới Núi Mặt Trăng', terrain: sides(hills({ amp: 7, from: 22, reach: 90, scale: 90, drop: 0.5 })), ground: GL_GROUND,
        plants: [
          { kind: 'gl_pomelotree', per100: 7, d: [6.5, 30], scale: [0.8, 1.2] },
          { kind: 'gl_bamboo0', per100: 3, d: [8, 45], scale: [0.8, 1.2] },
          { kind: 'gl_osmanthus', per100: 4, d: [6, 40], scale: [0.8, 1.2] },
          { kind: 'gl_camphor', per100: 5, d: [18, 70], scale: [0.8, 1.2] },
          { kind: 'gl_camphorfar', per100: 26, d: [45, 160], scale: [0.8, 1.5], bias: 1 },
          { kind: 'gl_grass', per100: 180, d: [3.6, 16], scale: [0.6, 1.3] },
        ],
      },
    ],
    events: [
      { at: 120, span: 90, kind: 'rafts', name: 'Bè tre trên sông Li' },
      { at: 300, span: 100, kind: 'cormorant', name: 'Ngư ông và chim cốc', clear: [-22, -6] },
      { at: 480, span: 130, kind: 'bamboogrove', name: 'Đường trúc đuôi phượng', clear: [[3, 9], [-9, -3]] },
      { at: 720, kind: 'ninehorse', name: 'Vách Cửu Mã Họa Sơn', lead: 1200, trail: 500 },
      { at: 850, span: 120, kind: 'osmanthus', name: 'Đường hoa quế vàng', clear: [[4, 9], [-9, -4]] },
      { at: 1060, span: 74, kind: 'fishvillage', name: 'Làng cổ Hưng Bình', clear: [[11, 33], [-8, -4]] },
      { at: 1290, span: 14, kind: 'yellowcloth', name: 'Bãi Hoàng Bố', clear: [-12, -3] },
      { at: 1500, span: 70, kind: 'buffalo', name: 'Đàn trâu giữa đồng' },
      { at: 1680, span: 90, kind: 'harvest', name: 'Mùa gặt' },
      { at: 1900, span: 30, kind: 'ducks', name: 'Lùa vịt ra đồng', clear: [3, 10] },
      { at: 2050, span: 60, kind: 'lotuspond', name: 'Ao sen', clear: [-36, -7] },
      { at: 2250, span: 20, kind: 'ricedrying', name: 'Phơi thóc bên đường', clear: [3, 8] },
      { at: 2400, kind: 'birds', name: 'Đàn cò trên đồng', params: { d: 28, count: 18, height: 8, size: 1.1 } },
      { at: 2580, span: 74, kind: 'pomeloorchard', name: 'Vườn bưởi', clear: [[4, 16], [-16, -4]] },
      { at: 2830, span: 90, kind: 'rafts', name: 'Bè tre sông Ngọc Long', params: { d: 20 } },
      { at: 3060, span: 30, kind: 'yulongbridge', name: 'Cầu Ngộ Long', clear: [8, 50], lead: 900 },
      { at: 3300, span: 16, kind: 'banyan', name: 'Cây đa nghìn tuổi', clear: [-32, -4] },
      { at: 3520, span: 34, kind: 'waterwheel', name: 'Guồng nước tre', clear: [6, 24] },
      { at: 3760, kind: 'archway', name: 'Cổng Phố Tây' },
      { at: 3930, span: 8, kind: 'streetlife', name: 'Quán bún Quế Lâm', params: { kind: 0 }, clear: [3, 8] },
      { at: 4120, span: 8, kind: 'teatable', name: 'Trà hoa quế', clear: [3, 8] },
      { at: 4320, span: 8, kind: 'streetlife', name: 'Hàng quạt thư pháp', params: { kind: 1 }, clear: [3, 8] },
      { at: 4530, span: 8, kind: 'streetlife', name: 'Quán đêm Phố Tây', params: { kind: 0 }, clear: [3, 8] },
      { at: 4700, span: 8, kind: 'pomelostall', name: 'Bưởi Sa Điền', clear: [3, 8] },
      { at: 4960, span: 12, kind: 'bikerack', name: 'Bãi xe đạp cho thuê', clear: [3, 7] },
      { at: 5150, span: 8, kind: 'pomelostall', name: 'Sạp bưởi ven đường', clear: [3, 8] },
      { at: 5330, span: 16, kind: 'yellowcloth', name: 'Đài ngắm Núi Mặt Trăng', clear: [-12, -3] },
      { at: 5520, kind: 'moonhill', name: 'Núi Mặt Trăng', lead: 1300, trail: 300, clear: [30, 140] },
      { at: 5700, span: 70, kind: 'harvest', name: 'Đụn rơm chiều' },
      { at: 5880, span: 20, kind: 'ricedrying', name: 'Sân thóc cuối làng', clear: [3, 8] },
    ],
  },
  init: guilinInit,
};

/* ################################ THƯỢNG HẢI: đường ngô đồng, ngõ thạch khố môn, Bến Thượng Hải ################################ */
const SH_ROAD = 5, SH_CREEK = 2712;
const shRoad = (s) => SH_ROAD + 0.15 * Math.sin(s / 120) + 1.3 * smooth(SH_CREEK - 150, SH_CREEK - 40, s) * (1 - smooth(SH_CREEK + 40, SH_CREEK + 150, s));
const shCity = flat({ drop: 0.1, rough: 0.02 });
// left of the Bund: the raised promenade, the wide Huangpu and the Pudong shore far across
const shRiver = (s, a, ry, level) => {
  const open = smooth(2850, 2960, s);
  const quay = a < 17 ? ry + 1.9 : a < 27 ? ry + 1.9 - (ry + 1.9 - level + 4) * smooth(17, 27, a) : a < 400 ? level - 4 : lerp(level - 4, level + 3, smooth(400, 430, a));
  return lerp(ry - 0.1, quay, open);
};
const SH_GROUND = { pave: ['paving', [0.86, 0.84, 0.8]], verge: ['paving', [0.8, 0.78, 0.74]], land: ['paving', [0.62, 0.61, 0.58]], shore: ['soil', [0.5, 0.48, 0.42]] };
const SH_PARK = { ...SH_GROUND, at: (s, d) => (Math.abs(d) > 24 && Math.abs(d) < 120 ? ['meadow', [0.7, 0.95, 0.5]] : null) };

// London plane, the "French" plane of the old concession: pale patched trunk, forked high, arching wide
function shPlane(b, rnd, { far = false, reach = 5.4 } = {}) {
  const barks = ['bark#b8b4a0', 'bark#9a9278', 'bark#cfcab4'];
  const fork = V(0, 3.1, 0);
  for (let i = 0; i < (far ? 1 : 6); i++) limb(b, V(0, -0.2 + i * 0.55, 0), V(0, -0.2 + (i + 1) * (far ? 3.3 : 0.56), 0), 0.34 - i * 0.012, 0.335 - i * 0.012, barks[i % 3], far ? 5 : 10);
  // front (+z) leans out over the carriageway
  const limbs = [V(0.2, 7.8, reach), V(-2.8, 8.4, reach * 0.55), V(2.9, 8.1, reach * 0.45), V(-1.6, 9.2, -1.8), V(2.0, 8.8, -1.2), V(0, 10, 1.2)];
  for (const [i, end] of limbs.entries()) {
    const mid = fork.clone().lerp(end, 0.55).add(V(0, 1.1, 0));
    if (!far) tube(b, [fork, mid, end], 0.19, 0.05, barks[i % 3], 6);
    leaves(b, rnd, end.x, end.y, end.z, 2.5, 1.35, 2.5, far ? 16 : 135, far ? 1.3 : 0.42, ['leaf#c8b83c', 'leaf#94a034', 'leaf#5e7426'], { shell: 0.3 });
  }
}
// facades built round a footprint given as [x, z] points, anticlockwise seen from above
function walls(b, pts, opts, { closed = true } = {}) {
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % n];
    const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    const o = typeof opts === 'function' ? opts(i, len) : opts;
    b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, ry, () => b.facade({ ...o, x0: -len / 2, x1: len / 2, z: 0, bays: o.bays ?? Math.max(1, Math.round(len / (o.bayW || 3))) }));
  }
}
function shWukang(b) {
  // the flatiron apartment house on the fork of the roads: brick above an arcade, cream crown
  const outline = (r) => [[-22, 9 + r], [10, 6.4 + r * 0.7], [16, 4 + r * 0.5], [18.6 + r, 0], [16, -4 - r * 0.5], [10, -6.4 - r * 0.7], [-22, -9 - r]];
  b.box(-22.2, -1.5, -9.2, 14, 0.1, 9.2, 'stone#8d867a');
  walls(b, outline(0), { y0: 0.1, floors: 1, fh: 4.6, wall: { l: 'stone', c: '#cdbf9e', glow: 0.3 }, win: 'archwindow', ww: 0.7, wh: 0.84, frame: 'stone#e0d6bc', cornice: false, bayW: 3.4 });
  walls(b, outline(0), { y0: 4.7, floors: 6, fh: 3.1, wall: { l: 'brick', c: '#d8826a', glow: 0.16 }, win: 'window', ww: 0.48, wh: 0.6, frame: 'stone#e8ddc4', bayW: 2.9 });
  walls(b, outline(0), { y0: 23.3, floors: 1, fh: 3.4, wall: { l: 'plaster', c: '#eee3c6', glow: 0.34 }, win: 'archwindow', ww: 0.6, wh: 0.72, frame: 'stone#e0d6bc', bayW: 2.9 });
  const ledge = (y, r, mat) => {
    const p = outline(r);
    for (let i = 0; i < p.length; i++) {
      const q = p[(i + 1) % p.length];
      b.beam(V(p[i][0], y, p[i][1]), V(q[0], y, q[1]), 0.42, mat);
    }
  };
  ledge(4.7, 0.25, 'stone#e8dfc8'); ledge(14, 0.2, 'stone#e8dfc8'); ledge(23.3, 0.55, 'stone#e8dfc8'); ledge(26.7, 0.7, 'stone#d8cdb0');
  for (const y of [11, 17.2]) for (const [x, z] of [[-10, 8.3], [2, 7.3], [-10, -8.3], [2, -7.3]]) {
    b.box(x - 2.4, y - 0.12, z - 0.2 * Math.sign(z), x + 2.4, y + 0.1, z + 1.0 * Math.sign(z), 'stone#e8dfc8', { bottom: true });
    b.railing(V(x - 2.3, y + 0.1, z + 0.9 * Math.sign(z)), V(x + 2.3, y + 0.1, z + 0.9 * Math.sign(z)), 0.9, 'metal#2a2c30', { gap: 0.3 });
  }
  const top = outline(-0.2);
  for (let i = 1; i < top.length - 1; i++) b.tri(V(top[0][0], 26.8, top[0][1]), V(top[i][0], 26.8, top[i][1]), V(top[i + 1][0], 26.8, top[i + 1][1]), 'concrete#8a847a');
  for (const x of [-16, -6, 5]) b.box(x, 26.8, -2.5, x + 4, 29.2, 2.5, 'plaster#d8ccb0');
}
const BUND_FLOOD = '#ffa832';
// a stone and brick office block of the Bund with giant order, cornice and floodlit front
function shClassic(b, rnd, v, flag) {
  const w = [30, 24, 36, 27][v], d = 16, floors = [5, 7, 4, 6][v], fh = 3.9;
  const tone = ['#d9c9a4', '#cbb892', '#e2d7bc', '#b9ab90'][v];
  // after dark the whole frontage is washed with warm floodlight
  const wall = { l: 'stone', c: tone, glow: 0.46, glowColor: BUND_FLOOD }, bright = { l: 'stone', c: '#efe4c6', glow: 0.82, glowColor: BUND_FLOOD };
  const H = 5.2 + floors * fh;
  b.box(-w / 2 - 0.5, -1.5, -d / 2, w / 2 + 0.5, 0.2, d / 2 + 0.5, 'stone#8f887a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.2, z: d / 2, floors: 1, fh: 5, bays: Math.round(w / 3.6), wall: { l: 'stone', c: tone, glow: 0.56, glowColor: BUND_FLOOD }, win: 'archwindow', ww: 0.7, wh: 0.84, frame: 'stone#9a907a', door: Math.floor(w / 7.2), doorFill: 'door#4a3a28', cornice: false });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 5.2, z: d / 2, floors, fh, bays: Math.round(w / 3), wall, win: v % 2 ? 'window' : 'archwindow', ww: 0.5, wh: 0.66, frame: 'stone#a89c84', cornice: false });
  sidesAndBack(b, w, d, H, wall, { y0: 0 });
  sideFacades(b, w, d, { y0: 5.2, floors, fh, wall, bays: 5, frame: 'stone#a89c84' });
  for (const y of [5.2, 5.2 + fh, H - fh, H]) b.box(-w / 2 - 0.5, y - 0.22, d / 2 - 0.1, w / 2 + 0.5, y + 0.22, d / 2 + (y === H ? 0.9 : 0.45), bright, { bottom: true });
  const bays = Math.round(w / 3);
  if (v !== 3) for (let i = 1; i < bays; i += v === 2 ? 1 : 2) {
    const x = -w / 2 + (i * w) / bays;
    b.cyl(x, 5.4, d / 2 + 0.25, 0.34, 0.3, H - fh - 5.6, bright, { seg: 9, cap: false });
    b.box(x - 0.45, H - fh - 0.55, d / 2, x + 0.45, H - fh - 0.2, d / 2 + 0.6, bright);
  }
  b.box(-w / 2, H + 0.22, d / 2 - 0.4, w / 2, H + 1.4, d / 2, wall);
  if (v === 0) {
    // the great domed bank: a colonnaded drum and a ribbed dome
    b.cyl(0, H + 0.2, 0, 6, 6, 3.4, wall, { seg: 20 });
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; b.cyl(Math.cos(a) * 6.35, H + 0.3, Math.sin(a) * 6.35, 0.28, 0.25, 3.1, bright, { seg: 7 }); }
    b.cyl(0, H + 3.6, 0, 6.7, 6.7, 0.5, bright, { seg: 20 });
    b.dome(0, H + 4.1, 0, 5.6, { l: 'metal', c: '#c8cabc', glow: 0.2 }, { h: 4.6, seg: 24, steps: 9 });
    b.cyl(0, H + 8.6, 0, 1, 0.9, 1.5, bright, { seg: 9 });
    b.dome(0, H + 10.1, 0, 1, { l: 'metal', c: '#c8cabc' }, { seg: 10, steps: 4 });
  }
  if (v === 1) {
    // green copper pyramid over the art-deco tower
    b.box(-6, H, -6, 6, H + 8, 6, wall);
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => { for (const x of [-3.4, 0, 3.4]) b.quad(V(x - 0.8, H + 2, 6.03), V(x + 0.8, H + 2, 6.03), V(x + 0.8, H + 6.6, 6.03), V(x - 0.8, H + 6.6, 6.03), 'window'); });
    b.box(-6.5, H + 8, -6.5, 6.5, H + 8.6, 6.5, bright);
    b.pyramid(0, H + 8.6, 0, 12.6, 12.6, 14, { l: 'metal', c: '#4f9a7a', glow: 0.55 });
    b.cyl(0, H + 22, 0, 0.12, 0.05, 4, 'metal#c8c8c8', { seg: 6 });
  }
  if (v === 2) {
    // portico pediment
    b.tri(V(-9, H + 1.4, d / 2 + 0.6), V(9, H + 1.4, d / 2 + 0.6), V(0, H + 5, d / 2 + 0.6), bright);
    for (const s of [-1, 1]) b.beam(V(s * 9.3, H + 1.4, d / 2 + 0.6), V(0, H + 5.2, d / 2 + 0.6), 0.55, bright);
    b.box(-9.3, H + 1.0, d / 2, 9.3, H + 1.45, d / 2 + 0.9, bright);
  }
  if (v === 3) {
    b.box(-8, H, -5, 8, H + 6, d / 2 - 1.5, wall);
    b.box(-5, H + 6, -4, 5, H + 11, d / 2 - 3, wall);
    for (const x of [-4, -1.3, 1.4, 4.1]) b.box(x - 0.3, H, d / 2 - 1.5, x + 0.3, H + 7.5, d / 2 - 1, bright);
  }
  if (flag) {
    const top = [H + 12, H + 26, H + 5.5, H + 11.5][v];
    b.cyl(0, top - 0.8, 0, 0.09, 0.06, 5, 'metal#c8c8c8', { seg: 6 });
    b.sign(flag, 1.65, top + 3.3, 0, { width: 3.2, back: false }).at(0, 0, 0, Math.PI, () => b.sign(flag, -1.65, top + 3.3, 0, { width: 3.2, back: false }));
  }
}
function shCustoms(b, clock) {
  const wall = { l: 'stone', c: '#d8cba6', glow: 0.52, glowColor: BUND_FLOOD }, bright = { l: 'stone', c: '#efe4c6', glow: 0.85, glowColor: BUND_FLOOD };
  b.box(-17, -1.5, -9, 17, 0.2, 9.5, 'stone#8f887a');
  b.facade({ x0: -16, x1: 16, y0: 0.2, z: 8, floors: 1, fh: 6, bays: 7, wall, win: 'archwindow', ww: 0.66, wh: 0.84, frame: 'stone#9a907a', door: 3, doorFill: 'door#4a3a28', cornice: false });
  b.facade({ x0: -16, x1: 16, y0: 6.2, z: 8, floors: 6, fh: 3.8, bays: 9, wall, win: 'window', ww: 0.5, wh: 0.66, frame: 'stone#a89c84' });
  sidesAndBack(b, 32, 16, 29, wall, { y0: 0 });
  sideFacades(b, 32, 16, { y0: 6.2, floors: 6, fh: 3.8, wall, bays: 5, frame: 'stone#a89c84' });
  for (let x = -8; x <= 8; x += 3.2) b.cyl(x, 0.2, 9.2, 0.62, 0.55, 8.4, bright, { seg: 11 });
  b.box(-9.6, 8.6, 7.8, 9.6, 9.8, 10, bright, { bottom: true });
  b.box(-16.5, 29, -8.5, 16.5, 30, 8.8, bright, { bottom: true });
  const tier = (y, w, h) => { b.box(-w / 2, y, -w / 2, w / 2, y + h, w / 2, wall); b.box(-w / 2 - 0.4, y + h, -w / 2 - 0.4, w / 2 + 0.4, y + h + 0.6, w / 2 + 0.4, bright, { bottom: true }); };
  tier(30, 13, 7); tier(37.6, 10, 9);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => {
    b.sign(clock, 0, 42.2, 5.06, { width: 5.4, back: false });
    for (const x of [-4, -1.4, 1.2, 3.8]) b.box(x - 0.25, 30.3, 6.5, x + 0.25, 36.6, 6.8, bright);
  });
  tier(47.2, 8, 4); tier(51.8, 5.4, 3);
  b.pyramid(0, 55.4, 0, 5.4, 5.4, 3.4, { l: 'metal', c: '#8a9a90', glow: 0.3 });
  b.cyl(0, 58.5, 0, 0.12, 0.06, 6, 'metal#c8c8c8', { seg: 6 });
}
// two-storey lane house with its stone-framed door, shutters and washing on bamboo poles
function shShikumen(b, rnd, v, sign) {
  const w = [8.4, 7.2, 9.6][v], d = 8, h = 6.6, brick = v === 1 ? { l: 'brick', c: '#c8c4bc' } : 'brick#c87a62', band = v === 1 ? 'brick#b4604c' : 'brick#a8a49c';
  b.box(-w / 2, -1.5, -d / 2, w / 2, 0.15, d / 2 + 0.1, 'stone#8d867a');
  if (sign) {
    shopfront(b, -w / 2, w / 2, 0.15, d / 2, 3.2, { bays: 3, wall: brick, frame: 'wood#3a2418' });
    b.sign(sign, 0, 3.05, d / 2 + 0.32, { width: Math.min(w * 0.7, 3.4), back: true, edge: 'wood#2a1808' });
  } else {
    b.facade({ x0: -w / 2, x1: w / 2, y0: 0.15, z: d / 2, floors: 1, fh: 3.2, bays: 3, wall: brick, win: 'lattice#5a3420', ww: 0.4, wh: 0.4, frame: 'stone#d8d0bc', door: 1, doorFill: 'door#22201c', cornice: false });
    // the carved stone frame that gives the houses their name
    for (const s of [-1, 1]) b.box(s * 0.98 - 0.16, 0.15, d / 2, s * 0.98 + 0.16, 2.95, d / 2 + 0.22, 'stone#d4ccb8');
    b.box(-1.2, 2.7, d / 2, 1.2, 3.02, d / 2 + 0.26, 'stone#d4ccb8');
    b.box(-0.85, 3.02, d / 2, 0.85, 3.42, d / 2 + 0.14, 'stone#c8bfa8');
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI, c = ((i + 1) / 8) * Math.PI; if (i < 8) b.beam(V(-Math.cos(a) * 1.15, 3.45 + Math.sin(a) * 0.55, d / 2 + 0.14), V(-Math.cos(c) * 1.15, 3.45 + Math.sin(c) * 0.55, d / 2 + 0.14), 0.18, 'stone#d4ccb8'); }
    for (const s of [-1, 1]) ball(b, s * 0.14, 1.45, d / 2 + 0.06, 0.06, 'metal#b89a48', { seg: 7, steps: 4 });
  }
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.35, z: d / 2, floors: 1, fh: 3.2, bays: 3, wall: brick, win: 'shutters#6a2e22', ww: 0.6, wh: 0.66, frame: 'stone#d8d0bc', cornice: false });
  sidesAndBack(b, w, d, h, brick, { y0: 0 });
  for (const y of [3.35, 6.5]) b.box(-w / 2, y - 0.1, d / 2 - 0.05, w / 2, y + 0.1, d / 2 + 0.12, band);
  b.gable(0, h - 0.05, 0, w - 0.3, d, 1.8, 'tile#9a5a48', { over: 0.4, wall: brick });
  b.box(-w / 4 - 0.8, h + 0.55, 1.2, -w / 4 + 0.8, h + 1.5, 2.6, brick);
  b.gable(-w / 4, h + 1.5, 1.9, 1.7, 1.5, 0.45, 'tile#8a4a3a', { over: 0.18, wall: brick });
  // bamboo poles pushed out of the upper windows, hung with the day's washing
  const clothes = ['#e8e4dc', '#c8483a', '#3a6a9a', '#e4b84a', '#7a9a6a', '#2c2c34', '#d88aa0', '#8ab4cc'];
  for (const x of [-w / 3 + 0.2, w / 3 - 0.2]) {
    if (rnd() < 0.25) continue;
    const y = 5.95;
    b.beam(V(x - 0.9, y, d / 2), V(x - 0.9, y + 0.1, d / 2 + 1.7), 0.035, 'wood#b09450').beam(V(x + 0.9, y, d / 2), V(x + 0.9, y + 0.1, d / 2 + 1.7), 0.035, 'wood#b09450');
    for (const z of [0.6, 1.15, 1.65]) {
      b.beam(V(x - 0.95, y + z * 0.058, d / 2 + z), V(x + 0.95, y + z * 0.058, d / 2 + z), 0.028, 'wood#b09450');
      for (let q = x - 0.85; q < x + 0.6; q += 0.42) {
        if (rnd() < 0.35) continue;
        const c = `fabric${pick(rnd, clothes)}`, cw = 0.24 + rnd() * 0.14, len = 0.35 + rnd() * 0.45, yy = y + z * 0.058 - 0.02;
        b.quad(V(q, yy - len, d / 2 + z + 0.02), V(q + cw, yy - len, d / 2 + z + 0.02), V(q + cw, yy, d / 2 + z), V(q, yy, d / 2 + z), c, { double: true });
      }
    }
  }
}
// the lane mouth: a brick archway with a name stone, leading off the street
function shLaneGate(b, sign) {
  for (const s of [-1, 1]) b.box(s * 2.0 - 0.6, -1, -0.45, s * 2.0 + 0.6, 4.6, 0.45, 'brick#c87a62');
  b.box(-2.6, 4.0, -0.5, 2.6, 5.4, 0.5, 'brick#c87a62').box(-2.9, 5.4, -0.6, 2.9, 5.7, 0.6, 'stone#d4ccb8');
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI, c = ((i + 1) / 10) * Math.PI; b.beam(V(-Math.cos(a) * 1.4, 2.9 + Math.sin(a) * 1.05, 0.47), V(-Math.cos(c) * 1.4, 2.9 + Math.sin(c) * 1.05, 0.47), 0.3, 'stone#d4ccb8'); }
  b.sign(sign, 0, 4.7, 0.52, { width: 2.6, back: true, edge: 'stone#c8bfa8' });
  b.tri(V(-2.2, 5.7, 0.3), V(2.2, 5.7, 0.3), V(0, 6.8, 0.3), 'stone#d4ccb8');
}
// one span of the old steel truss bridge at the mouth of Suzhou Creek
function shTruss(b, half) {
  const L = 52, X = half + 1.5, steel = { l: 'metal', c: '#9aa0a2', glow: 0.14 };
  const top = (z) => 5.4 + 4.4 * Math.sin(Math.PI * clamp01((z + L / 2) / L));
  const n = 8;
  for (const x of [-X, X]) {
    for (let i = 0; i < n; i++) {
      const z0 = -L / 2 + (i * L) / n, z1 = z0 + L / n, y0 = i === 0 ? 0.3 : top(z0), y1 = i === n - 1 ? 0.3 : top(z1);
      b.beam(V(x, y0, z0), V(x, y1, z1), 0.44, steel);
      b.beam(V(x, 0.25, z0), V(x, 0.25, z1), 0.44, steel);
      if (i > 0) b.beam(V(x, 0.25, z0), V(x, y0, z0), 0.3, steel);
      if (i > 0 && i < n - 1) b.beam(V(x, 0.25, z0), V(x, y1, z1), 0.2, steel).beam(V(x, y0, z0), V(x, 0.25, z1), 0.2, steel);
      for (let k = 1; k < 6; k++) { const u = k / 6, p = V(x + 0.24 * Math.sign(x) - 0.48 * Math.sign(x), lerp(y0, y1, u), lerp(z0, z1, u)); ball(b, p.x, p.y, p.z, 0.05, 'metal#70767a', { seg: 4, steps: 2 }); }
      // the white lights that trace the arches after dark
      ball(b, x, y1 + 0.3, z1, 0.13, { l: 'paint', c: '#eef6ff', glow: 2.5 }, { seg: 5, steps: 3 });
    }
  }
  for (let i = 2; i <= n - 2; i++) {
    const z = -L / 2 + (i * L) / n;
    b.beam(V(-X, top(z), z), V(X, top(z), z), 0.3, steel);
    if (i < n - 2) b.beam(V(-X, top(z), z), V(X, top(z + L / n), z + L / n), 0.18, steel).beam(V(X, top(z), z), V(-X, top(z + L / n), z + L / n), 0.18, steel);
  }
  b.box(-X - 2, -3.5, -L / 2 - 1.4, X + 2, -0.5, -L / 2 + 1.4, 'stone#8f887a');
}
/* ---------- Lujiazui across the river, real heights ---------- */
function shPearl(b) {
  const conc = { l: 'concrete', c: '#d8d4cc', glow: 0.2 }, pink = { l: 'glass', c: '#d86a9a' }, band = (c) => ({ l: 'paint', c, glow: 2.2 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    limb(b, V(Math.cos(a) * 62, 0, Math.sin(a) * 62), V(Math.cos(a) * 9, 96, Math.sin(a) * 9), 4.2, 3.6, conc, 10);
    limb(b, V(Math.cos(a) * 9, 96, Math.sin(a) * 9), V(Math.cos(a) * 8, 272, Math.sin(a) * 8), 4.6, 4.4, conc, 10);
  }
  const sphere = (y, r, glow) => {
    ball(b, 0, y, 0, r, pink, { seg: 20, steps: 13 });
    for (const k of [-0.62, -0.25, 0.18, 0.55]) b.lathe(0, y + k * r, 0, [[Math.sqrt(1 - k * k) * r + 0.5, 0], [Math.sqrt(1 - (k + 0.05) ** 2) * r + 0.5, 0.05 * r]], band(glow), { seg: 22 });
  };
  sphere(96, 25, '#ff5ab4'); sphere(272, 22.5, '#c85aff'); sphere(350, 8, '#ff5ab4');
  for (const y of [132, 160, 188, 216]) ball(b, 0, y, 0, 5.5, band('#ff7ac8'), { seg: 10, steps: 7 });
  b.cyl(0, 96, 0, 3, 3, 250, conc, { seg: 10 });
  b.cyl(0, 356, 0, 2.6, 1.6, 50, conc, { seg: 8 });
  b.cyl(0, 406, 0, 1.2, 0.3, 62, band('#ff3a5a'), { seg: 6 });
}
function shGlobes(b) {
  // the riverside convention centre: a colonnaded hall between its two great globes
  const stone = { l: 'stone', c: '#e0d8c4', glow: 0.3 };
  b.box(-52, -3, -14, 52, 4, 16, 'stone#a8a294');
  b.box(-30, 4, -10, 30, 34, 10, { l: 'glass', c: '#c8b890', glow: 0.5 });
  for (let x = -28; x <= 28; x += 7) b.cyl(x, 4, 12, 1.3, 1.2, 28, stone, { seg: 10 });
  b.box(-33, 32, -12, 33, 37, 14, stone, { bottom: true });
  for (const [x, r] of [[-48, 24], [48, 19]]) {
    ball(b, x, 4 + r * 0.82, 4, r, { l: 'glass', c: '#a8c8e0', glow: 0.35 }, { seg: 24, steps: 16 });
    for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI; b.lathe(x, 4 + r * 0.82 - Math.cos(a) * r, 4, [[Math.sin(a) * r + 0.25, 0], [Math.sin(a) * r + 0.25, 0.5]], { l: 'metal', c: '#d8dce0', glow: 1.6, glowColor: '#8ac8ff' }, { seg: 24 }); }
  }
}
function shTwist(b) {
  // Shanghai Tower: a rounded triangle that turns 120 degrees as it tapers to 632 m
  const N = 30, M = 46;
  const P = (i, j) => {
    const t = j / M, a = (i / N) * TAU, turn = t * (TAU / 3);
    const r = lerp(48, 27, t) * (1 + 0.14 * Math.cos(3 * a)) * (i === 2 ? 0.86 : 1);
    return V(Math.cos(a + turn) * r, t * 600 + (j === M ? (i / N) * 32 : 0), Math.sin(a + turn) * r);
  };
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < N; i++) {
      const u0 = (i * 9.4) / 12.8, u1 = ((i + 1) * 9.4) / 12.8, v0 = (j * 13) / 12.8, v1 = ((j + 1) * 13) / 12.8;
      b.quad(P(i + 1, j), P(i, j), P(i, j + 1), P(i + 1, j + 1), 'glass#b4cede', { uv: [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] });
    }
    for (const i of [2, 12, 22]) b.beam(P(i, j), P(i, j + 1), 2.2, { l: 'paint', c: '#bfe4ff', glow: 2 });
    if (j % 6 === 5) for (let i = 0; i < N; i++) b.beam(P(i, j), P(i + 1, j), 1.6, 'metal#c4ccd4');
  }
  for (let i = 0; i < N; i++) b.beam(P(i, M), P(i + 1, M), 3, { l: 'paint', c: '#dff2ff', glow: 2.6 });
}
function shOpener(b) {
  // the World Financial Center and the trapezium cut through its crown
  const H = 492, face = (pts) => b.quad(...pts, 'glass#8fb4d0', { uv: pts.map((p) => [(p.x + p.z) / 12.8, p.y / 12.8]) });
  const w = (y) => lerp(29, 26, y / H), d = (y) => lerp(29, 5, Math.pow(y / H, 1.7));
  const seg = 24;
  for (let k = 0; k < seg; k++) {
    const y0 = (k * 430) / seg, y1 = ((k + 1) * 430) / seg;
    face([V(-w(y0), y0, d(y0)), V(w(y0), y0, d(y0)), V(w(y1), y1, d(y1)), V(-w(y1), y1, d(y1))]);
    face([V(w(y0), y0, -d(y0)), V(-w(y0), y0, -d(y0)), V(-w(y1), y1, -d(y1)), V(w(y1), y1, -d(y1))]);
    face([V(w(y0), y0, d(y0)), V(w(y0), y0, -d(y0)), V(w(y1), y1, -d(y1)), V(w(y1), y1, d(y1))]);
    face([V(-w(y0), y0, -d(y0)), V(-w(y0), y0, d(y0)), V(-w(y1), y1, d(y1)), V(-w(y1), y1, -d(y1))]);
  }
  const hole = (y) => lerp(13, 19, (y - 430) / 44);
  for (const s of [-1, 1]) {
    const q = [V(s * hole(430), 430, d(430)), V(s * w(430), 430, d(430)), V(s * w(474), 474, d(474)), V(s * hole(474), 474, d(474))];
    face(s > 0 ? q : [q[1], q[0], q[3], q[2]]);
    const r = q.map((p) => V(p.x, p.y, -p.z));
    face(s > 0 ? [r[1], r[0], r[3], r[2]] : r);
    b.beam(q[0], q[3], 2, { l: 'paint', c: '#4aa8ff', glow: 2.4 });
    b.quad(V(s * w(430), 430, -d(430)), V(s * w(430), 430, d(430)), V(s * w(474), 474, d(474)), V(s * w(474), 474, -d(474)), 'glass#8fb4d0', { double: true });
  }
  b.box(-w(474), 474, -d(474), w(474), H, d(474), 'metal#aab8c4');
  b.box(-w(474) - 0.6, H - 4, -d(474) - 0.6, w(474) + 0.6, H - 1, d(474) + 0.6, { l: 'paint', c: '#4aa8ff', glow: 2.6 });
  b.box(-19, 429, -d(430), 19, 431, d(430), { l: 'paint', c: '#8ac8ff', glow: 2 });
}
function shJinmao(b) {
  // Jin Mao: eight-sided, stepped like a pagoda, the steps crowding toward the top
  let y = 0, r = 30, h = 64;
  while (y < 370) {
    b.lathe(0, y, 0, [[r, 0], [r * 0.95, h]], 'glass#b8c4c8', { seg: 8, flat: true });
    b.lathe(0, y + h - 2.5, 0, [[r * 1.06, 0], [r * 1.1, 2], [r * 0.9, 3]], { l: 'metal', c: '#d8d4c4', glow: 0.5 }, { seg: 8, flat: true });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.beam(V(Math.sin(a) * r * 1.01, y, Math.cos(a) * r * 1.01), V(Math.sin(a) * r * 0.96, y + h, Math.cos(a) * r * 0.96), 1.2, { l: 'metal', c: '#cfd0c8', glow: 0.35 }); }
    y += h; r *= 0.945; h = Math.max(12, h * 0.82);
  }
  b.lathe(0, y, 0, [[r, 0], [r * 0.5, 16], [r * 0.62, 17], [r * 0.2, 30], [1.4, 34], [0.3, 62]], { l: 'metal', c: '#e8ddb8', glow: 1.4 }, { seg: 8, flat: true });
}

function shanghaiInit(assets, kit) {
  const R = kit.rng(303);
  const board = boardMaker(kit), vboard = vertical(kit);
  const P = partsFor(kit, 'sh');
  const shops = [board('小笼包 · 生煎', { w: 3.4, h: 0.62, bg: '#8a1a14' }), board('阳春面馆', { w: 3.4, h: 0.62, bg: '#2a1c12' }), board('水果超市', { w: 3.4, h: 0.62, bg: '#1f5a2a', fg: '#ffffff' })];
  const names = {
    lane: board('长乐里', { w: 2.6, h: 0.7, bg: '#d8d0bc', fg: '#2a2018', lit: 0.1 }),
    cafe: board('咖啡 · 面包', { w: 2.2, h: 0.48, bg: '#1c2a24' }),
    flower: board('鲜花', { w: 1.8, h: 0.48, bg: '#5a2440' }),
    bike: board('修车 · 打气', { w: 2.0, h: 0.46, bg: '#e8e2d0', fg: '#1c3a6a' }),
    pier: board('十六铺码头', { w: 3.6, h: 0.7, bg: '#14355a', fg: '#ffffff', lit: 0.8 }),
    gym: board('社区健身苑', { w: 1.7, h: 0.45, bg: '#1f5fae', fg: '#ffffff', lit: 0.2 }),
    potato: board('烤红薯', { w: 1.3, h: 0.45, bg: '#8a1a14' }),
    ferry: board('轮渡站', { w: 2.4, h: 0.6, bg: '#14355a', fg: '#ffffff', lit: 0.8 }),
  };
  const neon = [vboard('老字号', { bg: '#a01814' }), vboard('生煎馒头', { bg: '#14355a' }), vboard('旗袍定制', { bg: '#5a1440' })];
  // the national flag: a large star and four small ones in the upper hoist
  const flag = kit.sign({
    w: 3.2, h: 2.1, lines: [], bg: '#d8201a', lit: 0.35, wear: 0.1,
    paint(g, pw, ph) {
      const star = (cx, cy, r, turn) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = turn - Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.4 : r; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * k, cy + Math.sin(a) * k); } g.fill(); };
      g.fillStyle = '#ffde21';
      const u = pw / 30;
      star(5 * u, 5 * u, 3 * u, 0);
      for (const [x, y] of [[10, 2], [12, 4], [12, 7], [10, 9]]) star(x * u, y * u, u, Math.atan2(5 - y, 5 - x) + Math.PI / 2);
    },
  });
  const clock = kit.sign({
    w: 5.4, h: 5.4, lines: [], bg: '#d8cba6', lit: 0.9, wear: 0.1,
    paint(g, pw) {
      const c = pw / 2;
      g.fillStyle = '#fff6da'; g.beginPath(); g.arc(c, c, c * 0.9, 0, 7); g.fill();
      g.strokeStyle = '#3a2c18'; g.lineWidth = pw * 0.035; g.beginPath(); g.arc(c, c, c * 0.88, 0, 7); g.stroke();
      g.fillStyle = '#2a2014'; g.font = `700 ${pw * 0.09}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = (i / 12) * TAU - Math.PI / 2; g.fillText(t, c + Math.cos(a) * c * 0.7, c + Math.sin(a) * c * 0.7); });
      g.lineCap = 'round';
      for (const [a, len, wid] of [[-2.6, 0.45, 0.05], [0.35, 0.68, 0.03]]) { g.lineWidth = pw * wid; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * c * len, c + Math.sin(a) * c * len); g.stroke(); }
    },
  });

  P.forest('plane', { species: 'plane', h: 11, w: 1.15 });
  P.forest('plane2', { species: 'plane', h: 10, w: 1.1 });
  P.forest('camphor', { species: 'camphor', h: 7.5 });
  P.forest('camphorfar', { species: 'camphor', h: 9, lod: 1.8 });
  P.forest('hedge', { species: 'bush', h: 0.85, w: 1.6 });
  P.forest('mum', { species: 'azalea', group: 'gold', h: 0.62, w: 1.2 });
  for (let v = 0; v < 3; v++) {
    P.add(`lane${v}`, (b) => shShikumen(b, kit.rng(320 + v), v, null));
    P.add(`shop${v}`, (b) => shShikumen(b, kit.rng(325 + v), v, shops[v]));
  }
  for (let v = 0; v < 4; v++) P.add(`bank${v}`, (b) => shClassic(b, kit.rng(330 + v), v, flag));
  P.add('deco0', (b) => {
    // a french-concession apartment house: rounded balconies, warm plaster
    b.box(-10, -1.5, -7, 10, 0.2, 7.2, 'stone#8d867a');
    shopfront(b, -10, 10, 0.2, 7, 3.8, { bays: 6, wall: 'stone#c8bca0', frame: 'wood#2a3a30' });
    b.facade({ x0: -10, x1: 10, y0: 4, z: 7, floors: 4, fh: 3.2, bays: 7, wall: { l: 'plaster', c: '#e4cf9e', glow: 0.1 }, win: 'window', ww: 0.55, wh: 0.62, frame: 'wood#4a3424' });
    sidesAndBack(b, 20, 14, 16.8, 'plaster#d8c49a', { y0: 0 });
    for (const y of [7.2, 10.4, 13.6]) for (const x of [-5.7, 5.7]) { b.box(x - 1.8, y - 0.14, 7, x + 1.8, y + 0.08, 8, 'stone#e0d6bc', { bottom: true }); b.railing(V(x - 1.7, y + 0.08, 7.9), V(x + 1.7, y + 0.08, 7.9), 0.95, 'metal#24282c', { gap: 0.24 }); }
    b.box(-10.4, 16.8, -7.2, 10.4, 17.3, 7.5, 'stone#d8cdb0', { bottom: true });
    b.hip(0, 17.3, 0, 19, 13, 2.6, 'tile#a85a42', { over: 0.3 });
  });
  P.add('deco1', (b) => {
    b.box(-8, -1.5, -7, 8, 0.2, 7.2, 'stone#8d867a');
    shopfront(b, -8, 8, 0.2, 7, 3.8, { bays: 4, wall: 'brick#b4a89a', frame: 'wood#3a2418' });
    b.facade({ x0: -8, x1: 8, y0: 4, z: 7, floors: 3, fh: 3.3, bays: 5, wall: 'brick#c4765e', win: 'shutters#3a5a4a', ww: 0.6, wh: 0.62, frame: 'stone#e0d6bc' });
    sidesAndBack(b, 16, 14, 13.9, 'brick#c4765e', { y0: 0 });
    b.gable(0, 13.9, 0, 16, 14, 3.2, 'tile#8a4a3a', { over: 0.5, wall: 'brick#c4765e' });
    for (const x of [-4, 4]) { b.box(x - 1, 15, 3.6, x + 1, 16.6, 5.4, 'plaster#e4d8bc'); b.quad(V(x - 0.6, 15.2, 5.42), V(x + 0.6, 15.2, 5.42), V(x + 0.6, 16.3, 5.42), V(x - 0.6, 16.3, 5.42), 'window'); b.gable(x, 16.6, 4.5, 2.1, 1.9, 0.7, 'tile#8a4a3a', { over: 0.2, wall: 'plaster#e4d8bc' }); }
  });
  P.add('deco2', (b) => {
    // a red-brick garden apartment with white bands, arched top floor and a tiled roof
    b.box(-9, -1.5, -7, 9, 0.2, 7.2, 'stone#8d867a');
    shopfront(b, -9, 9, 0.2, 7, 3.8, { bays: 5, wall: 'plaster#e8e0d0', frame: 'wood#4a1c14', seed: 3 });
    b.facade({ x0: -9, x1: 9, y0: 4, z: 7, floors: 3, fh: 3.2, bays: 6, wall: 'brick#b45a46', win: 'window', ww: 0.5, wh: 0.66, frame: 'stone#f0e8d8', cornice: false });
    b.facade({ x0: -9, x1: 9, y0: 13.6, z: 7, floors: 1, fh: 3, bays: 6, wall: 'plaster#ece2c8', win: 'archwindow', ww: 0.6, wh: 0.74, frame: 'stone#d8cdb0' });
    sidesAndBack(b, 18, 14, 16.6, 'brick#b45a46', { y0: 0 });
    for (const y of [4, 7.2, 13.6]) b.box(-9.2, y - 0.16, 6.9, 9.2, y + 0.12, 7.35, 'stone#f0e8d8', { bottom: true });
    for (const x of [-6, 6]) b.box(x - 1.6, 10.3, 7, x + 1.6, 10.5, 7.9, 'stone#f0e8d8', { bottom: true }).railing(V(x - 1.5, 10.5, 7.8), V(x + 1.5, 10.5, 7.8), 0.95, 'metal#24282c', { gap: 0.24 });
    b.box(-9.4, 16.6, -7.2, 9.4, 17.0, 7.5, 'stone#d8cdb0', { bottom: true });
    b.hip(0, 17, 0, 17, 13, 3.4, 'tile#8a4a3a', { over: 0.45 });
    for (const x of [-4, 0, 4]) { b.box(x - 0.8, 17.4, 5.2, x + 0.8, 18.8, 6.4, 'plaster#ece2c8'); b.quad(V(x - 0.5, 17.6, 6.42), V(x + 0.5, 17.6, 6.42), V(x + 0.5, 18.6, 6.42), V(x - 0.5, 18.6, 6.42), 'window'); b.gable(x, 18.8, 5.8, 1.7, 1.3, 0.6, 'tile#8a4a3a', { over: 0.15, wall: 'plaster#ece2c8' }); }
  });
  P.add('planter', (b) => {
    const r = kit.rng(345);
    b.box(-1.4, 0, -0.5, 1.4, 0.45, 0.5, 'stone#c4beb0');
    for (let i = 0; i < 11; i++) leaves(b, r, -1.15 + i * 0.23, 0.56, (i % 2) * 0.25 - 0.12, 0.3, 0.24, 0.3, 26, 0.12, i % 4 === 1 ? ['fabric#e8b81c', 'leaf#4a7a2c', 'leaf#35601f'] : i % 4 === 3 ? ['fabric#f4f0e4', 'leaf#4a7a2c', 'leaf#35601f'] : ['leaf#6a9a34', 'leaf#4a7a2c', 'leaf#35601f'], { shell: 0.5 });
  });
  P.add('bike', (b) => {
    for (const z of [-0.52, 0.52]) wheelAt(b, 0, z, 0.32, { w: 0.04 });
    for (const [a, c] of [[V(0, 0.32, -0.52), V(0, 0.92, -0.38)], [V(0, 0.8, -0.38), V(0, 0.82, 0.24)], [V(0, 0.36, 0.05), V(0, 0.86, 0.26)], [V(0, 0.36, 0.05), V(0, 0.8, -0.36)], [V(0, 0.32, 0.52), V(0, 0.82, 0.24)]]) b.beam(a, c, 0.04, 'paint#2a5a8a');
    b.beam(V(-0.24, 0.96, -0.38), V(0.24, 0.96, -0.38), 0.03, 'metal#2a2c30').box(-0.07, 0.84, 0.14, 0.07, 0.9, 0.36, 'fabric#1c1c20');
  });
  P.add('quaywall', (b) => {
    // 12 m of the Bund embankment: granite face, the promenade above, rail and lamp over the river
    b.box(-6, -1.5, -7.6, 6, 1.95, 0, 'stone#a8a294');
    b.box(-6, 1.95, -7.6, 6, 2.05, 0.18, 'paving#c4bcae');
    b.box(-6, 0.9, 0, 6, 1.05, 0.12, 'stone#c8c2b4');
    const r = kit.rng(344);
    for (const x of [-4, 0, 4]) {
      b.box(x - 1.3, 2.05, -0.8, x + 1.3, 2.4, -0.1, 'stone#b4ae9e');
      for (let i = 0; i < 9; i++) leaves(b, r, x - 1.1 + i * 0.28, 2.46, -0.45 + r() * 0.3, 0.26, 0.18, 0.26, 16, 0.12, i % 3 ? ['fabric#e8b81c', 'leaf#4a7a2c', 'leaf#35601f'] : ['fabric#c8243a', 'leaf#4a7a2c', 'leaf#35601f'], { shell: 0.5 });
    }
    // planted panels on the face of the wall, and ivy spilling over the coping
    for (const x of [-3.2, 3.2]) {
      b.box(x - 1.5, 0.28, 0.01, x + 1.5, 1.42, 0.05, 'leaf#33521f');
      for (let i = 0; i < 70; i++) { const u = x - 1.4 + r() * 2.8, v = 0.35 + r() * 1.0; leaves(b, r, u, v, 0.1, 0.17, 0.14, 0.08, 5, 0.12, Math.sin(u * 2.4 + v * 3) > 0.35 ? ['fabric#e8a81c', 'fabric#d8901a', 'leaf#4a7a2c'] : ['leaf#6a9a34', 'leaf#4a7a2c', 'leaf#35601f'], { shell: 0.6 }); }
    }
    for (let i = 0; i < 22; i++) leaves(b, r, -5.8 + r() * 11.6, 1.75 + r() * 0.2, 0.14, 0.32, 0.3, 0.1, 8, 0.13, ['leaf#5a8a30', 'leaf#42702a', 'leaf#2e521e'], { shell: 0.5, droop: 0.7 });
    rail(b, -6, 6, -7.3, { mat: 'metal#2c3a34', gap: 1.5, y: 2.05 });
    b.cyl(0, 2.05, -6.8, 0.09, 0.06, 3.6, 'metal#22302a', { seg: 8 });
    for (const [x, y] of [[-0.5, 5.35], [0.5, 5.35], [0, 5.95]]) { b.beam(V(0, y - 0.3, -6.8), V(x, y - 0.1, -6.8), 0.05, 'metal#22302a'); ball(b, x, y, -6.8, 0.21, { l: 'paint', c: '#fff0c4', glow: 2.4 }, { seg: 9, steps: 6 }); }
  });
  P.forest('flowers', { species: 'azalea', h: 0.42, w: 2.1 });
  P.add('lamp', (b) => {
    b.cyl(0, -0.2, 0, 0.13, 0.08, 8.4, 'metal#3a4248', { seg: 8 });
    b.beam(V(0, 7.6, 0), V(0, 8.3, 1.6), 0.08, 'metal#3a4248');
    b.box(-0.18, 8.14, 1.45, 0.18, 8.34, 2.05, 'metal#3a4248').box(-0.14, 8.1, 1.55, 0.14, 8.16, 1.98, { l: 'glass', c: '#ffe0a8', glow: 2.6 });
  });
  P.add('truss', (b) => shTruss(b, 6.8));
  P.add('pearl', (b) => shPearl(b));
  P.add('twist', (b) => shTwist(b));
  P.add('opener', (b) => shOpener(b));
  P.add('jinmao', (b) => shJinmao(b));
  for (let v = 0; v < 4; v++) P.add(`tower${v}`, (b) => glassTower(b, [34, 40, 30, 46][v], [30, 26, 30, 30][v], [180, 130, 215, 96][v],
    { tint: ['#9fb8cc', '#d8bc88', '#7fa0b8', '#b8c0c4'][v], steps: [2, 1, 3, 1][v], plan: ['cut', 'box', 'round', 'cut'][v], top: ['frame', 'drum', 'mast', 'slant'][v], accent: ['#4ac8ff', '#ffb04a', '#ff5a8a', '#6affb0'][v] }));
  P.add('globes', (b) => shGlobes(b));
  P.add('farbank', (b) => {
    // Pudong's embankment: green strip, low blocks and a chain of lamps along the water
    b.box(-40, -6, -5, 40, 1.4, 5, 'stone#8f887a');
    for (let x = -38; x <= 38; x += 4) ball(b, x, 2.6, 4.6, 0.4, { l: 'paint', c: '#ffd890', glow: 3 }, { seg: 6, steps: 3 });
    const r = kit.rng(341);
    for (let x = -36; x <= 36; x += 4.5) sprout(b, x + r() * 3, 1.4, -3 + r() * 4, 5 + r() * 3.5, 'camphor');
  });
  P.add('lowblock', (b) => {
    for (const [x, w, h, plan, accent] of [[-26, 22, 26, 'box', '#ffb04a'], [0, 24, 40, 'cut', '#4ac8ff'], [27, 20, 20, 'box', '#ff5ab4']]) b.at(x, 0, 0, 0, () => glassTower(b, w, 18, h, { tint: '#b4bec6', crown: false, plan, accent }));
  });
  P.add('cruise', (b) => {
    b.hull(0, 0, 0, 30, 7.4, 2.0, 'paint#e8e4da', { sheer: 0.8, rim: 'paint#b8341f', deck: 'wood#9a7450' });
    for (const [y, l, w] of [[2.2, 20, 5.8], [4.7, 14, 4.8]]) {
      b.box(-l / 2 - 2, y, -w / 2, l / 2 - 2, y + 0.3, w / 2, 'paint#c8321f', { bottom: true });
      b.box(-l / 2 - 1.6, y + 0.3, -w / 2 + 0.3, l / 2 - 2.4, y + 2.2, w / 2 - 0.3, { l: 'glass', c: '#e8c88a', glow: 0.5 });
      eastRoof(b, -2, y + 2.3, 0, l - 1, w, 0.8, { tile: 'tile#d8a428', over: 0.7, lift: 0.5, ends: false, rafters: null, seg: 4 });
    }
    for (let x = -14; x <= 12; x += 1.6) for (const z of [-3.55, 3.55]) ball(b, x, 2.45, z, 0.16, { l: 'paint', c: '#ffcf50', glow: 3.4 }, { seg: 5, steps: 3 });
  });
  P.add('barge', (b) => {
    b.hull(0, 0, 0, 34, 7, 1.6, 'metal#8a3a2a', { sheer: 0.6, rim: 'metal#3a3c40', deck: 'metal#5a5c5e' });
    for (let i = 0; i < 4; i++) b.box(-9 + i * 5.4, 1.2, -2.4, -4.2 + i * 5.4, 2.6 + (i % 2) * 0.7, 2.4, ['rubble#9a8f7a', 'concrete#b4a890', 'rubble#6a645a', 'metal#3a6a8a'][i]);
    b.box(-15.6, 1.4, -2.6, -11.4, 4.6, 2.6, 'paint#e4e0d4');
    for (const z of [-2.62, 2.62]) b.quad(V(-15, 3.1, z), V(-12, 3.1, z), V(-12, 4.1, z), V(-15, 4.1, z), 'glass#e8c88a', { double: true });
    b.cyl(-13.5, 4.6, 0, 0.07, 0.05, 2.6, 'metal#3a3c40', { seg: 6 });
    ball(b, -13.5, 7.3, 0, 0.2, { l: 'paint', c: '#4aff8a', glow: 3 }, { seg: 6, steps: 3 });
  });
  P.add('ebike', (b) => scooterBike(b, kit.rng(342), { body: '#2a2e36', box: '#e8a816', electric: true, rider: { top: '#e8a816', helmet: '#e8a816' } }));

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, pave = f.half + sg.pavement, y = f.roadY(s);
      if (s % 32 === 4 && !sg.bridge) for (const side of [-1, 1]) f.put('sh_lamp', s, side * (f.half + 0.55), { y: y - 0.05, rot: f.heading(s) - side * Math.PI / 2 });
      if (id === 'wukang' && s % 26 === 13) for (const side of [-1, 1]) {
        const d = side * (pave + 10.5);
        if (!f.free(s, d, 8)) continue;
        const v = (Math.floor(s / 26) * (side > 0 ? 2 : 1) + (side > 0 ? 1 : 0)) % 3;
        f.put(`sh_deco${v}`, s, d, { face: 'road', y: y - 0.1, scale: [[1.18, 1.45, 1.3][v], 0.9 + hash(s * 3 + side) * 0.3, 1] });
        f.reserve(s - 13, s + 13, d - 8, d + 8);
      }
      if (id === 'lilong' && s % 10 === 5) for (const side of [-1, 1]) {
        const d = side * (pave + 5);
        if (!f.free(s, d, 4)) continue;
        const v = (hash(s * 1.3 + side) * 3) | 0, w = [8.4, 7.2, 9.6][v], shop = hash(s * 2.9 + side) < 0.34;
        f.put(`sh_${shop ? 'shop' : 'lane'}${v}`, s, d, { face: 'road', y: y - 0.08, scale: [10.1 / w, 0.96 + hash(s + side * 5) * 0.1, 1] });
        f.reserve(s - 5, s + 5, d - 5, d + 5);
      }
      if (id === 'bund' || id === 'bund2' || id === 'shiliupu') {
        if (s % 12 === 6 && s > 2940) f.put('sh_quaywall', s, -(f.half + 4.6), { face: 'road', y: y - 0.05 });
        if (s % 4 === 0 && hash(s) < 0.75) f.put('sh_flowers', s, -(f.half + 4.2), { y: y - 0.05, rot: f.heading(s) + Math.PI / 2 });
        // the old banks and trading houses, shoulder to shoulder
        if (s % 42 === 21 && (id === 'bund' || id === 'bund2')) {
          const d = pave + 9;
          if (f.free(s, d, 12)) {
            const v = (Math.floor(s / 42) * 3 + 1) % 4, w = [30, 24, 36, 27][v];
            f.put(`sh_bank${v}`, s, d, { face: 'road', y: y - 0.1, scale: [39.5 / w, 1, 1] });
            f.reserve(s - 21, s + 21, d - 9, d + 9);
          }
        }
        if (s % 80 === 40) f.put('sh_farbank', s, -408, { y: 0, rot: f.heading(s) + Math.PI / 2 });
        if (id === 'shiliupu' && s % 34 === 17) {
          const d = pave + 26 + hash(s) * 8;
          if (f.free(s, d, 8)) { f.put(`sh_deco${Math.floor(s / 34) % 3}`, s, d, { face: 'road', y: y - 0.1, scale: [1.2, 0.85 + hash(s * 3) * 0.4, 1] }); f.reserve(s - 14, s + 14, d - 9, d + 9); }
        }
        if (id === 'shiliupu' && s % 68 === 34) f.put(`sh_tower${Math.floor(s / 68) % 4}`, s, 74 + hash(s * 5) * 40, { face: 'road', y: y - 0.5, scale: [0.6, 0.35 + hash(s * 7) * 0.3, 0.6] });
      }
    }
  };

  const stallAt = (f, s, d, seed, opts, extra) => f.build((b) => { const r = kit.rng(seed); stallFrame(b, r, opts); extra?.(b, r); }, s, d, { face: 'road', y: f.roadY(s) - 0.05 });
  const events = {
    planetunnel(f) {
      for (const ds of [14, 40, 66]) f.build((b) => bench(b), f.at + ds, f.half + 2.9, { face: 'road', y: f.roadY(f.at + ds) - 0.02 });
    },
    bikerepair(f) {
      f.build((b) => {
        const r = kit.rng(352);
        for (const x of [-1.4, 0.2]) { wheelAt(b, x - 0.5, 0, 0.32, { w: 0.04 }); wheelAt(b, x + 0.5, 0, 0.32, { w: 0.04 }); for (const [a, c] of [[V(x - 0.5, 0.32, 0), V(x - 0.2, 0.85, 0)], [V(x + 0.5, 0.32, 0), V(x + 0.3, 0.9, 0)], [V(x - 0.2, 0.8, 0), V(x + 0.3, 0.8, 0)], [V(x, 0.35, 0), V(x - 0.2, 0.85, 0)], [V(x, 0.35, 0), V(x + 0.3, 0.85, 0)]]) b.beam(a, c, 0.04, x < 0 ? 'paint#2a5a3a' : 'paint#1c1c20'); }
        b.cyl(1.6, 0, 0.5, 0.17, 0.2, 0.3, 'wood#8a6038', { seg: 9 });
        b.box(2.1, 0, -0.3, 2.8, 0.4, 0.3, 'metal#8a3a2a');
        b.beam(V(3.1, 0, 0), V(3.1, 1.9, 0), 0.07, 'wood#6a4a30');
        b.sign(names.bike, 3.1, 1.95, 0.05, { width: 1.5 });
      }, f.at, f.half + 2.4, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    cafe(f) {
      f.build((b) => {
        const r = kit.rng(353);
        for (let i = 0; i < 4; i++) {
          const x = -4 + i * 2.7;
          b.cyl(x, 0, 0, 0.04, 0.04, 0.72, 'metal#3a3c40', { seg: 6 }).cyl(x, 0.72, 0, 0.38, 0.38, 0.04, 'marble', { seg: 14 });
          for (const s of [-1, 1]) { b.box(x + s * 0.68 - 0.2, 0.42, -0.2, x + s * 0.68 + 0.2, 0.47, 0.2, 'wood#8a5c34', { bottom: true }); for (const dz of [-0.16, 0.16]) b.beam(V(x + s * 0.68, 0, dz), V(x + s * 0.68, 0.42, dz), 0.035, 'metal#3a3c40'); }
          if (i % 2 === 0) { b.cyl(x, 0.76, 0, 0.03, 0.03, 1.7, 'metal#8a8e94', { seg: 6 }); b.lathe(x, 2.3, 0, [[1.3, 0], [0.8, 0.28], [0.02, 0.42]], 'fabric#2a5a48', { seg: 10, flat: true }); }
        }
        b.sign(names.cafe, 0, 3.1, -0.9, { width: 2.6 }); for (const x of [-1.2, 1.2]) b.beam(V(x, 0, -0.95), V(x, 3, -0.95), 0.07, 'metal#2a2c30');
      }, f.at, f.half + 2.3, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    wukang(f) {
      // the prow of the flatiron points back up the road at the arriving car
      f.build((b) => shWukang(b), f.at + 66, f.half + 15.5, { rot: f.heading(f.at) - Math.PI / 2 - 0.12, y: f.roadY(f.at) - 0.15 });
      for (let k = 0; k < 4; k++) f.put('sh_planter', f.at + 6 + k * 9.5, f.half + 4.6, { y: f.roadY(f.at + 6 + k * 9.5) - 0.05, rot: f.heading(f.at) + Math.PI / 2 });
      for (const ds of [12, 31, 92]) f.build((b) => bench(b), f.at + ds, f.half + 5.8, { face: 'road', y: f.roadY(f.at + ds) - 0.05 });
      for (let k = 0; k < 10; k++) f.put('sh_bike', f.at + 18 + k * 0.75, f.half + 7.4, { y: f.roadY(f.at + 18) - 0.05, rot: f.heading(f.at) + Math.PI / 2 });
      for (const ds of [2, 24, 44, 98]) f.put('sh_camphor', f.at + ds, f.half + 8.6 + (ds % 4), { y: f.roadY(f.at + ds) - 0.15, rot: ds, scale: 0.75 });
    },
    florist(f) {
      stallAt(f, f.at, f.half + 2.4, 355, { cloth: '#5a2440', goods: ['#e8405a', '#f4b0c4', '#f4f0e8'], board: names.flower }, (b, r) => {
        for (let i = 0; i < 16; i++) { const x = -2.6 + (i % 8) * 0.28, z = 0.5 + Math.floor(i / 8) * 0.34; b.cyl(x, 0, z, 0.1, 0.13, 0.36, 'metal#8a9a9e', { seg: 8 }); leaves(b, r, x, 0.62, z, 0.19, 0.2, 0.19, 26, 0.09, [`fabric${pick(r, ['#e8405a', '#f4c41e', '#f4f0e8', '#e87aa0'])}`, 'leaf#3e6a26', 'leaf#3e6a26']); }
      });
    },
    artdeco(f) {
      f.build((b) => {
        const wall = { l: 'plaster', c: '#d8c8a4', glow: 0.14 };
        b.box(-12, -1.5, -8, 12, 0.2, 8, 'stone#8d867a');
        for (const [w, h0, h1, z] of [[24, 0.2, 18, 7], [15, 18, 27, 6], [8, 27, 34, 5]]) {
          b.facade({ x0: -w / 2, x1: w / 2, y0: h0, z, floors: Math.round((h1 - h0) / 3), fh: (h1 - h0) / Math.round((h1 - h0) / 3), bays: Math.round(w / 2.8), wall, win: 'window', ww: 0.55, wh: 0.62, frame: 'wood#3a4a40' });
          sidesAndBack(b, w, z * 2, h1 - h0, wall, { y0: h0, deep: 0 });
          b.box(-w / 2 - 0.2, h1, -z - 0.2, w / 2 + 0.2, h1 + 0.5, z + 0.3, 'stone#e8dfc8', { bottom: true });
          for (let x = -w / 2 + 0.5; x <= w / 2; x += w / 4) b.box(x - 0.22, h0, z, x + 0.22, h1 + 1.2, z + 0.28, 'stone#e8dfc8');
        }
        b.cyl(0, 34.5, 0, 0.14, 0.07, 6, 'metal#c8c8c8', { seg: 6 });
      }, f.at, -(f.half + 14), { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    gymcorner(f) {
      // the neighbourhood fitness corner: painted steel walkers, twisters and bars on a rubber mat
      f.build((b) => {
        b.box(-8, -1.4, -3.4, 8, 0.02, 3.4, 'paving#a8786a');
        const blue = 'paint#1f5fae', yellow = 'paint#e8b414';
        const post = (x, z, h, m = blue) => b.cyl(x, 0, z, 0.07, 0.07, h, m, { seg: 8 });
        // air walkers
        for (const x of [-6, -4]) { post(x, -0.6, 1.3); post(x, 0.6, 1.3); b.beam(V(x, 1.3, -0.6), V(x, 1.3, 0.6), 0.07, blue); for (const z of [-0.25, 0.25]) { b.beam(V(x, 1.3, z), V(x + z, 0.32, z), 0.05, yellow); b.box(x + z - 0.22, 0.26, z - 0.1, x + z + 0.22, 0.32, z + 0.1, yellow); } }
        // waist twisters
        for (let i = 0; i < 3; i++) { const a = i * 2.09, x = -0.6 + Math.cos(a) * 0.9, z = Math.sin(a) * 0.9; b.cyl(x, 0.06, z, 0.3, 0.3, 0.08, yellow, { seg: 16 }); b.beam(V(-0.6, 1.25, 0), V(x, 1.2, z), 0.05, blue); }
        post(-0.6, 0, 1.35);
        // parallel bars and the big arm wheels
        for (const z of [-0.35, 0.35]) { post(2.2, z, 1.15, yellow); post(4.2, z, 1.15, yellow); b.beam(V(2.0, 1.15, z), V(4.4, 1.15, z), 0.08, blue); }
        post(5.8, 0, 1.9);
        for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, c = ((i + 1) / 16) * TAU; b.beam(V(5.8 + s * 0.6 + Math.cos(a) * 0.45, 1.4 + Math.sin(a) * 0.45, 0.1), V(5.8 + s * 0.6 + Math.cos(c) * 0.45, 1.4 + Math.sin(c) * 0.45, 0.1), 0.05, yellow); }
        b.beam(V(-7.4, 0, 2.6), V(-7.4, 1.9, 2.6), 0.07, 'metal#3a4248');
        b.sign(names.gym, -7.4, 2.05, 2.64, { width: 1.7 });
        bench(b);
      }, f.at + 8, -(f.half + 6.4), { face: 'road', y: f.roadY(f.at) - 0.03 });
    },
    lanegate(f) {
      for (const side of [-1, 1]) f.put('sh_lanegate', f.at, side * (f.half + 3.4), { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    xiaolongbao(f) {
      stallAt(f, f.at, f.half + 2.3, 357, { cloth: '#8a1a14', goods: ['#f0e6d0', '#e4d4b0', '#d8c49a'], board: shops[0] }, (b, r) => {
        // towers of bamboo steamers over the boiler
        for (const [x, n] of [[-1.9, 6], [-2.55, 4], [1.85, 5]]) {
          b.cyl(x, 0, 0.1, 0.3, 0.3, 0.82, 'metal#8a8e94', { seg: 12 });
          for (let i = 0; i < n; i++) { b.cyl(x, 0.84 + i * 0.13, 0.1, 0.31, 0.31, 0.1, 'thatch#c8a86a', { seg: 14 }); b.cyl(x, 0.94 + i * 0.13, 0.1, 0.32, 0.32, 0.025, 'wood#8a6a3c', { seg: 14 }); }
        }
      });
    },
    laundrylane(f) {
      for (let k = 0; k < 4; k++) {
        const s = f.at + k * 16, y = f.roadY(s) + 6.6;
        for (const side of [-1, 1]) f.cable([s, side * (f.half + 0.6), y], [s, side * (f.half + 3), y - 0.3], { sag: 0.05, radius: 0.02 });
      }
      f.build((b) => { const r = kit.rng(358); b.cyl(0, 0.48, 0, 0.45, 0.45, 0.05, 'wood#8a6038', { seg: 12 }).cyl(0, 0, 0, 0.05, 0.05, 0.48, 'wood#5a4028', { seg: 6 }); for (const s of [-1, 1]) b.box(s * 0.75 - 0.18, 0.36, -0.18, s * 0.75 + 0.18, 0.42, 0.18, 'wood#8a6038', { bottom: true }).box(s * 0.75 - 0.14, 0, -0.14, s * 0.75 + 0.14, 0.36, 0.14, 'thatch#b89858'); for (let i = 0; i < 4; i++) b.cyl(-0.18 + (i % 2) * 0.36, 0.53, -0.14 + Math.floor(i / 2) * 0.28, 0.035, 0.05, 0.08, 'paint#f0ece0', { seg: 8 }); }, f.at + 24, f.half + 2.2, { face: 'road', y: f.roadY(f.at + 24) - 0.05 });
    },
    chess(f) {
      f.build((b) => {
        const r = kit.rng(359);
        for (const x of [-2.2, 1.8]) {
          b.box(x - 0.45, 0.55, -0.45, x + 0.45, 0.62, 0.45, 'wood#c8a06a', { bottom: true });
          b.beam(V(x, 0, 0), V(x, 0.55, 0), 0.09, 'wood#6a4a30');
          for (let i = 0; i < 20; i++) b.cyl(x - 0.34 + (i % 5) * 0.17, 0.62, -0.3 + Math.floor(i / 5) * 0.2, 0.05, 0.05, 0.03, i % 2 ? 'paint#a81e14' : 'paint#1c1c1c', { seg: 7 });
          for (const s of [-1, 1]) b.cyl(x + s * 0.78, 0, (r() - 0.5) * 0.2, 0.16, 0.2, 0.42, 'thatch#b89858', { seg: 10 });
          b.lathe(x + 0.75, 0, 0.55, [[0.07, 0], [0.08, 0.22], [0.05, 0.28], [0.06, 0.32]], 'paint#8a2a1c', { seg: 10 });
        }
      }, f.at, f.half + 2.6, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    fruitstand(f) { stallAt(f, f.at, f.half + 2.3, 360, { cloth: '#1f5a2a', goods: ['#e8821a', '#c8241a', '#d8c41e', '#6a9a2a'], board: shops[2] }); },
    broadway(f) {
      // the stepped brick apartment tower that guards the north end of the bridge
      f.build((b) => {
        const wall = { l: 'brick', c: '#c8a488', glow: 0.22 };
        for (const [w, d, h0, h1] of [[44, 18, 0, 34], [28, 18, 34, 50], [16, 14, 50, 63], [9, 9, 63, 72]]) {
          const n = Math.round((h1 - h0) / 3.4);
          b.facade({ x0: -w / 2, x1: w / 2, y0: h0, z: d / 2, floors: n, fh: (h1 - h0) / n, bays: Math.round(w / 3), wall, win: 'window', ww: 0.5, wh: 0.58, frame: 'stone#d8cdb0' });
          sidesAndBack(b, w, d, h1 - h0, wall, { y0: h0, deep: 0 });
          sideFacades(b, w, d, { y0: h0, floors: n, fh: (h1 - h0) / n, wall, bays: Math.max(2, Math.round(d / 3.6)), ww: 0.5, wh: 0.58, frame: 'stone#d8cdb0' });
          b.box(-w / 2 - 0.4, h1 - 0.3, -d / 2 - 0.4, w / 2 + 0.4, h1 + 0.5, d / 2 + 0.4, { l: 'stone', c: '#e8dfc8', glow: 0.5 }, { bottom: true });
        }
      }, f.at, f.half + 30, { face: 'road', y: f.roadY(f.at) - 1.4 });
    },
    waibaidu(f) {
      for (const s of [SH_CREEK - 27, SH_CREEK + 27]) f.put('sh_truss', s, 0, { y: f.roadY(s) - 0.02, rot: f.heading(s) });
    },
    creekboats(f) {
      return movers(f, P.parts, [-1, 1].map((side, i) => ({ part: 'sh_barge', s: SH_CREEK + side * 14, d: side * 70, y: -0.3, rot: i ? 0 : Math.PI, scale: 0.55, step: (t, m, home) => { m.position.x = home.x + side * ((t * 1.3 + i * 40) % 90 - 45); m.position.y = home.y + 0.04 * Math.sin(t + i); } })));
    },
    bundpark(f) {
      for (let i = 0; i < 12; i++) { const s = f.at + i * 8; f.put('sh_camphor', s, -(f.half + 8.5), { y: f.roadY(s) + 1.9, rot: f.rnd() * 6, scale: 0.75 }); }
      for (const ds of [18, 34, 50, 66]) f.build((b) => bench(b), f.at + ds, -(f.half + 9), { face: 'road', y: f.roadY(f.at + ds) + 2 });
    },
    pudong(f) {
      // Lujiazui stands well ahead across the water, so that it is in the windscreen for most of the Bund
      f.put('sh_pearl', f.at + 380, -480, { y: 0 });
      f.put('sh_globes', f.at + 520, -452, { y: 0.5, rot: Math.PI / 2 });
      f.put('sh_jinmao', f.at + 720, -560, { y: 0, rot: 0.4 });
      f.put('sh_opener', f.at + 880, -600, { y: 0, rot: 0.9 });
      f.put('sh_twist', f.at + 1010, -540, { y: 0, rot: 1.2 });
      for (let i = 0; i < 30; i++) {
        const s = f.at - 420 + i * 66 + f.rnd() * 30, d = -(455 + f.rnd() * 250);
        if (Math.abs(s - (f.at + 450)) > 110 || d < -600) f.put(`sh_tower${i % 4}`, s, d, { y: -4, rot: f.rnd() * 0.6 + 1.2, scale: [0.8, 0.5 + f.rnd() * 0.6, 0.8] });
        f.put('sh_lowblock', s + 34, -(432 + f.rnd() * 14), { y: 0.5, rot: Math.PI / 2 });
      }
    },
    customs(f) { f.put('sh_customs', f.at, f.half + 15.5, { face: 'road', y: f.roadY(f.at) - 0.1 }); },
    domebank(f) { f.put('sh_bank0', f.at, f.half + 13.5, { face: 'road', y: f.roadY(f.at) - 0.1, scale: [1.35, 1.15, 1] }); },
    greencap(f) { f.put('sh_bank1', f.at, f.half + 13.5, { face: 'road', y: f.roadY(f.at) - 0.1, scale: [1.1, 1.2, 1] }); },
    signaltower(f) {
      // the Bund's old weather signal tower (1907): a tall banded mast house over the river walk
      f.build((b) => {
        const cream = { l: 'plaster', c: '#e8dcbc', glow: 0.42 }, red = { l: 'brick', c: '#c0584a', glow: 0.3 }, trim = { l: 'stone', c: '#f0e8d4', glow: 0.55 };
        b.cyl(0, -0.4, 0, 3.9, 3.9, 0.9, 'stone#a8a294', { seg: 16 });
        b.cyl(0, 0.5, 0, 3.0, 2.85, 3.6, cream, { seg: 20 });
        b.cyl(0, 4.1, 0, 3.3, 3.3, 0.35, trim, { seg: 20 });
        let y = 4.45;
        for (let i = 0; i < 16; i++) { const r = 2.05 - i * 0.028; b.cyl(0, y, 0, r - 0.028, r, i % 3 === 2 ? 0.5 : 1.25, i % 3 === 2 ? red : cream, { seg: 20 }); y += i % 3 === 2 ? 0.5 : 1.25; }
        for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => { for (const wy of [1.3, 6.2, 10.6, 15]) { const z = wy < 4 ? 3.0 : 2.05 - (wy - 4) * 0.028; b.quad(V(-0.42, wy, z), V(0.42, wy, z), V(0.42, wy + 1.4, z - 0.02), V(-0.42, wy + 1.4, z - 0.02), { l: 'archwindow', c: '#d8c090' }); } });
        const gallery = (gy, r) => { b.cyl(0, gy, 0, r, r, 0.3, trim, { seg: 20 }); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, c = ((i + 1) / 24) * TAU; b.beam(V(Math.cos(a) * r, gy + 0.3, Math.sin(a) * r), V(Math.cos(a) * r, gy + 1.25, Math.sin(a) * r), 0.07, 'metal#2a2c30'); b.beam(V(Math.cos(a) * r, gy + 1.25, Math.sin(a) * r), V(Math.cos(c) * r, gy + 1.25, Math.sin(c) * r), 0.07, 'metal#2a2c30'); } };
        gallery(y, 2.55);
        b.cyl(0, y + 0.3, 0, 1.3, 1.3, 3.0, cream, { seg: 14 });
        gallery(y + 3.3, 1.75);
        b.dome(0, y + 3.6, 0, 1.35, { l: 'metal', c: '#8a9a90', glow: 0.2 }, { h: 1.3, seg: 14, steps: 5 });
        b.cyl(0, y + 4.8, 0, 0.1, 0.06, 7, 'metal#c8c8c8', { seg: 6 });
        b.beam(V(-2.4, y + 9.2, 0), V(2.4, y + 9.2, 0), 0.09, 'metal#c8c8c8');
        ball(b, 1.6, y + 8.5, 0, 0.38, 'paint#b8241a', { seg: 10, steps: 6 });
      }, f.at, -(f.half + 9), { y: f.roadY(f.at) + 1.95 });
    },
    cruises(f) {
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'sh_cruise', s: f.at + i * 90, d: -(60 + i * 55), y: -0.4, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2, step: cruise(120, 3.2, i / 3) })));
    },
    barges(f) {
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'sh_barge', s: f.at + i * 70, d: -(140 + i * 60), y: -0.3, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2, step: cruise(160, 2.2, i / 3 + 0.1) })));
    },
    banks(f) { for (const [ds, v] of [[0, 2], [44, 3]]) f.put(`sh_bank${v}`, f.at + ds, f.half + 13, { face: 'road', y: f.roadY(f.at + ds) - 0.1, scale: [1.08, 1.12, 1] }); },
    ferrypier(f) {
      f.build((b) => {
        b.box(-14, -3.5, -5, 14, 0.3, 5, 'concrete#a8a294');
        for (const x of [-12, -4, 4, 12]) for (const z of [-4, 4]) b.cyl(x, 0.3, z, 0.18, 0.18, 4, 'metal#e4e0d4', { seg: 8 });
        b.box(-14.5, 4.3, -5.5, 14.5, 4.8, 5.5, 'metal#3a6a9a', { bottom: true });
        b.sign(names.ferry, 0, 5.6, 5.2, { width: 4 }).at(0, 0, 0, Math.PI, () => b.sign(names.ferry, 0, 5.6, 5.2, { width: 4 }));
        for (let x = -12; x <= 12; x += 4) ball(b, x, 4.15, 0, 0.22, { l: 'paint', c: '#fff0c4', glow: 2.6 }, { seg: 6, steps: 3 });
        for (const x of [-9, -3, 3, 9]) b.at(x, 0.3, -2.6, 0, () => bench(b));
      }, f.at, -(f.half + 34), { face: 'road', y: 1.0 });
      return movers(f, P.parts, [{ part: 'sh_cruise', s: f.at + 4, d: -(f.half + 52), y: -0.4, rot: Math.PI / 2, step: bob(0.1, 0.8) }]);
    },
    pierstalls(f) {
      for (let i = 0; i < 6; i++) stallAt(f, f.at + i * 5.6, f.half + 3.2, 370 + i, { cloth: ['#b8241a', '#14355a', '#c8961a'][i % 3], goods: [['#e8a02a', '#c8541a'], ['#d8c41e', '#c8241a'], ['#8a5a2a', '#e8d4a8']][i % 3] });
      f.build((b) => { for (const s of [-1, 1]) b.beam(V(s * 3.2, 0, 0), V(s * 3.2, 4.4, 0), 0.16, 'wood#8a2416'); eastRoof(b, 0, 4.4, 0, 6.6, 1.2, 0.9, { tile: 'darktile#6a7a6a', over: 0.6, lift: 0.5, rafters: null }); b.sign(names.pier, 0, 3.9, 0.2, { width: 4.4 }); }, f.at - 8, f.half + 3.2, { face: 'driver', y: f.roadY(f.at - 8) - 0.05 });
    },
    sweetpotato(f) {
      // the roast sweet potato seller's cart: an oil-drum oven on a three-wheeler
      f.build((b) => {
        wheelAt(b, -0.55, 0.55, 0.32, { w: 0.07 }); wheelAt(b, -0.55, -0.55, 0.32, { w: 0.07 }); wheelAt(b, 1.15, 0, 0.3, { w: 0.07 });
        b.box(-1.15, 0.5, -0.52, 0.45, 0.62, 0.52, 'metal#3a5a4a', { bottom: true });
        b.cyl(-0.55, 0.62, 0, 0.42, 0.42, 0.82, 'metal#5a4a3e', { seg: 18 });
        for (const y of [0.78, 1.2]) b.cyl(-0.55, y, 0, 0.435, 0.435, 0.05, 'metal#2a2420', { seg: 18 });
        b.cyl(-0.55, 1.44, 0, 0.45, 0.45, 0.04, 'metal#2a2420', { seg: 18 });
        for (let i = 0; i < 9; i++) { const a = i * 0.7; limb(b, V(-0.55 + Math.cos(a) * 0.24 - 0.08, 1.53, Math.sin(a) * 0.24), V(-0.55 + Math.cos(a) * 0.24 + 0.09, 1.54, Math.sin(a) * 0.24 + 0.03), 0.055, 0.035, i % 3 ? 'paint#a8602a' : 'paint#c8862a', 6); }
        ball(b, -0.55, 0.85, 0.41, 0.09, { l: 'paint', c: '#ff8a2a', glow: 2.4 }, { seg: 7, steps: 4, sy: 0.6 });
        b.box(0, 0.62, -0.45, 0.4, 0.98, 0.45, 'wood#8a6038');
        b.beam(V(0.5, 0.6, 0), V(1.15, 0.62, 0), 0.07, 'metal#2a2c30').beam(V(1.15, 0.3, 0), V(1.05, 1.05, 0), 0.05, 'metal#2a2c30').beam(V(1.05, 1.05, -0.3), V(1.05, 1.05, 0.3), 0.04, 'metal#2a2c30');
        b.beam(V(0.25, 0.98, -0.4), V(0.25, 1.95, -0.4), 0.04, 'metal#8a8e94');
        b.sign(names.potato, 0.25, 2.1, -0.38, { width: 1.3 });
      }, f.at, f.half + 2.3, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    southbank(f) {
      for (let i = 0; i < 14; i++) f.put(`sh_tower${(i + 1) % 4}`, f.at - 200 + i * 55 + f.rnd() * 30, -(445 + f.rnd() * 200), { y: -4, rot: 1.3, scale: [0.75, 0.6 + f.rnd() * 0.5, 0.75] });
    },
  };
  P.add('customs', (b) => shCustoms(b, clock));
  P.add('lanegate', (b) => shLaneGate(b, names.lane));

  return {
    parts: farLight(P.parts), populate, events,
    backdrop(b) {
      b.skyline({ seed: 31, count: 260, height: [18, 115], width: [18, 46], colours: ['#8f9aa8', '#b0aa9e', '#788a9c', '#a89c90'], haze: 0.42, spread: 3.14, near: 1150, depth: 900, spires: 0.02 });
      b.skyline({ seed: 37, count: 90, height: [90, 250], width: [24, 44], colours: ['#7a90a8', '#9aa4b0'], haze: 0.5, spread: 1.1, near: 1500, depth: 700, spires: 0.06 });
    },
  };
}

const SHANGHAI = {
  id: 'cn-shanghai',
  country: 'Trung Quốc', name: 'Thượng Hải', flag: '🇨🇳', continent: 'asia', leftHand: false,
  blurb: 'Đường ngô đồng, ngõ thạch khố môn, cầu sắt Ngoại Bạch Độ và Bến Thượng Hải rực đèn',
  kind: ['city', 'river', 'night'],
  season: 'autumn',
  road: { lanes: 4, laneWidth: 3.2, shoulder: 0.4, surface: 'asphalt', bend: 0.25, height: shRoad, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#5a5a40', mix: 0.55, waves: 0.3 },
  times: { night: 5, sunset: 3, day: 2, dawn: 1 },
  weather: { clear: 4, overcast: 3, rain: 2.5, storm: 0.3, snow: 0, fog: 1 },
  air: { tint: '#c4c8d0', mix: 0.06, near: 650, far: 3800 },
  life: [],
  traffic: {
    density: 0.75,
    mix: { sedan: 5, suv: 3, taxi: 2.5, van: 0.6, bus: 1, scooter: 4, bicycle: 2 },
    local: [{ id: 'waimai', part: 'sh_ebike', kmh: 28, share: 0.9, reason: 'Xe đạp điện giao đồ ăn có mặt khắp phố Thượng Hải' }],
  },
  people: {
    density: 0.75,
    dress: ['áo khoác mỏng', 'đồ công sở', 'áo len mùa thu', 'người già mặc đồ ngủ hoa đi trong ngõ', 'khách du lịch'],
    activities: ['dạo Bến Thượng Hải', 'đánh cờ tướng', 'khiêu vũ quảng trường', 'xếp hàng chờ tiểu long bao', 'đạp xe', 'chụp ảnh Lục Gia Chủy'],
  },
  signs: { style: 'vienna', name: '上海 · 外滩', alt: 'Thượng Hải' },
  authentic: {
    planetunnel: 'Ngô đồng Pháp che kín đường ở khu tô giới cũ',
    bikerepair: 'Thợ sửa xe đạp vỉa hè trong phố Thượng Hải',
    cafe: 'Cà phê vỉa hè khu Vũ Khang',
    wukang: 'Tòa nhà Vũ Khang hình mũi tàu (1924)',
    florist: 'Tiệm hoa nhỏ ở khu tô giới cũ',
    artdeco: 'Chung cư Art Deco thập niên 1930',
    gymcorner: 'Góc dụng cụ tập thể dục ngoài trời ở khu dân cư Thượng Hải',
    lanegate: 'Cổng ngõ lý lộng có biển tên đá',
    xiaolongbao: 'Tiểu long bao và sinh tiễn, món đặc trưng Thượng Hải',
    laundrylane: 'Phơi quần áo trên sào tre và ngồi trò chuyện trong lý lộng',
    chess: 'Người già đánh cờ tướng bên đường',
    fruitstand: 'Hàng trái cây đầu ngõ',
    broadway: 'Broadway Mansions, chung cư gạch bậc thang cạnh cầu',
    waibaidu: 'Cầu Ngoại Bạch Độ, cầu giàn thép 1907 qua sông Tô Châu',
    creekboats: 'Sà lan trên sông Tô Châu',
    bundpark: 'Công viên Hoàng Phố đầu Bến Thượng Hải',
    pudong: 'Lục Gia Chủy bên kia sông: tháp Minh Châu, Kim Mậu, Trung tâm Tài chính, Tháp Thượng Hải',
    customs: 'Nhà Hải Quan với tháp đồng hồ trên Bến',
    domebank: 'Tòa ngân hàng cũ mái vòm trên Bến',
    greencap: 'Tòa nhà chóp đồng xanh Art Deco trên Bến',
    signaltower: 'Tháp tín hiệu khí tượng Ngoại Than (1907) ở đầu nam Bến Thượng Hải',
    cruises: 'Du thuyền đèn mái ngói trên sông Hoàng Phố',
    barges: 'Sà lan chở vật liệu chạy trên sông Hoàng Phố',
    banks: 'Dãy ngân hàng, hãng buôn cổ điển trên Bến',
    ferrypier: 'Bến phà qua sông Hoàng Phố',
    pierstalls: 'Hàng quà vặt khu bến Thập Lục Phố',
    sweetpotato: 'Xe khoai lang nướng trong thùng phuy, quà mùa thu trên phố Thượng Hải',
    southbank: 'Cao ốc Phố Đông phía nam',
    birds: 'Hải âu trên sông Hoàng Phố',
  },
  route: {
    length: 5600, limit: 40,
    zones: [{ from: 0, limit: 35 }, { from: 2500, limit: 30 }, { from: 2850, limit: 45 }, { from: 4800, limit: 40 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'wukang', name: 'Đường ngô đồng Vũ Khang', terrain: sides(shCity), ground: SH_GROUND, pavement: 3.4,
        plants: [
          { kind: 'sh_plane', every: 11, d: [7.4, 7.5], onPavement: true, face: 'road', scale: [0.95, 1.12], jitter: 0.8, clear: 0.2 },
          { kind: 'sh_plane2', every: 17, phase: 5, d: [27, 34], face: 'road', scale: [0.9, 1.2] },
          { kind: 'sh_hedge', per100: 14, d: [10.4, 11], scale: [0.6, 1] },
          { kind: 'sh_camphorfar', per100: 8, d: [45, 120], scale: [0.8, 1.4] },
        ],
      },
      {
        at: 1400, id: 'lilong', name: 'Ngõ Thạch Khố Môn', terrain: sides(shCity), ground: SH_GROUND, pavement: 3,
        plants: [
          { kind: 'sh_plane2', every: 29, d: [7.2, 7.3], onPavement: true, face: 'road', scale: [0.75, 0.9], clear: 0.2 },
          { kind: 'sh_camphor', per100: 4, d: [22, 48], scale: [0.8, 1.2] },
          { kind: 'sh_camphor', per100: 9, d: [15.5, 24], scale: [0.7, 1] },
          { kind: 'sh_camphorfar', per100: 8, d: [50, 130], scale: [0.8, 1.4] },
        ],
      },
      {
        at: 2580, id: 'suzhou', name: 'Cầu Ngoại Bạch Độ', bridge: { rail: 'iron', pier: 40 }, pavement: 2,
        terrain: (s, d, ry, level) => (Math.abs(s - SH_CREEK) < 56 + 4 * Math.sin(d / 30) ? level - 3.5 : ry - 1.2),
        ground: SH_GROUND,
        plants: [{ kind: 'sh_camphor', per100: 10, d: [14, 60], scale: [0.8, 1.2] }],
      },
      {
        at: 2850, id: 'bund', name: 'Bến Thượng Hải', terrain: sides(shRiver, shCity), ground: SH_GROUND, pavement: 3.4,
        plants: [
          { kind: 'sh_camphor', every: 24, d: [10.2, 10.4], side: 'right', onPavement: true, scale: [0.55, 0.65], clear: 0.2 },
          { kind: 'sh_mum', per100: 26, d: [10.4, 11.3], side: 'left', scale: [0.8, 1.1], y: 'road' },
          { kind: 'sh_camphorfar', per100: 10, d: [55, 140], side: 'right', scale: [0.8, 1.4] },
        ],
      },
      {
        at: 3850, id: 'bund2', name: 'Đê ngắm Lục Gia Chủy', terrain: sides(shRiver, shCity), ground: SH_GROUND, pavement: 3.4,
        plants: [
          { kind: 'sh_plane2', every: 27, d: [10.3, 10.5], side: 'right', onPavement: true, face: 'road', scale: [0.6, 0.72], clear: 0.2 },
          { kind: 'sh_hedge', per100: 40, d: [10.4, 11.3], side: 'left', scale: [0.6, 0.8], y: 'road' },
          { kind: 'sh_mum', per100: 10, d: [10.6, 11.4], side: 'left', scale: [0.8, 1.1], y: 'road' },
          { kind: 'sh_camphorfar', per100: 10, d: [55, 140], side: 'right', scale: [0.8, 1.4] },
        ],
      },
      {
        at: 4750, id: 'shiliupu', name: 'Bến Thập Lục Phố', terrain: sides(shRiver, shCity), ground: SH_PARK, pavement: 3.4,
        plants: [
          { kind: 'sh_camphor', every: 15, d: [13, 15], side: 'right', scale: [0.8, 1.1] },
          { kind: 'sh_camphor', per100: 14, d: [20, 70], side: 'right', scale: [0.8, 1.3] },
          { kind: 'sh_hedge', per100: 40, d: [10.4, 12], side: 'right', scale: [0.8, 1.2] },
          { kind: 'sh_mum', per100: 30, d: [12, 18], side: 'right' },
          { kind: 'sh_camphorfar', per100: 12, d: [60, 150], side: 'right', scale: [0.8, 1.5] },
        ],
      },
    ],
    events: [
      { at: 100, span: 90, kind: 'planetunnel', name: 'Đường hầm ngô đồng' },
      { at: 270, span: 8, kind: 'bikerepair', name: 'Tiệm sửa xe đạp', clear: [6, 11] },
      { at: 440, span: 12, kind: 'cafe', name: 'Cà phê hiên phố', clear: [6, 11] },
      { at: 580, span: 100, kind: 'wukang', name: 'Tòa nhà Vũ Khang', clear: [[6.9, 36]], lead: 700 },
      { at: 830, span: 8, kind: 'florist', name: 'Tiệm hoa', clear: [6, 11] },
      { at: 990, span: 20, kind: 'artdeco', name: 'Chung cư Art Deco', clear: [-28, -10] },
      { at: 1200, span: 20, kind: 'gymcorner', name: 'Góc tập thể dục phường', clear: [-18, -7] },
      { at: 1420, kind: 'lanegate', name: 'Cổng ngõ Trường Lạc', clear: [[7, 12], [-12, -7]] },
      { at: 1620, span: 8, kind: 'xiaolongbao', name: 'Quán tiểu long bao', clear: [6, 11] },
      { at: 1830, span: 48, kind: 'laundrylane', name: 'Ngõ phơi đồ' },
      { at: 2040, span: 8, kind: 'chess', name: 'Sới cờ tướng', clear: [6, 11] },
      { at: 2240, span: 8, kind: 'fruitstand', name: 'Hàng trái cây', clear: [6, 11] },
      { at: 2470, kind: 'broadway', name: 'Broadway Mansions', clear: [14, 58], lead: 900, trail: 250 },
      { at: 2685, span: 54, kind: 'waibaidu', name: 'Cầu Ngoại Bạch Độ', lead: 900 },
      { at: 2760, span: 30, kind: 'creekboats', name: 'Sà lan sông Tô Châu' },
      { at: 2930, span: 100, kind: 'bundpark', name: 'Công viên Hoàng Phố', clear: [-22, -10] },
      { at: 3150, span: 20, kind: 'customs', name: 'Nhà Hải Quan', clear: [8, 30], lead: 900 },
      { at: 3260, span: 120, kind: 'cruises', name: 'Du thuyền trên sông Hoàng Phố' },
      { at: 3440, span: 20, kind: 'domebank', name: 'Tòa mái vòm bến sông', clear: [8, 26] },
      { at: 3600, span: 80, kind: 'pudong', name: 'Lục Gia Chủy bên kia sông', lead: 1600, trail: 1700 },
      { at: 3760, span: 20, kind: 'greencap', name: 'Tòa chóp đồng xanh', clear: [8, 26] },
      { at: 3920, span: 20, kind: 'signaltower', name: 'Tháp tín hiệu trên Bến', lead: 900 },
      { at: 4120, span: 140, kind: 'barges', name: 'Sà lan xuôi dòng' },
      { at: 4330, span: 60, kind: 'banks', name: 'Dãy ngân hàng cổ', clear: [8, 26] },
      { at: 4540, span: 100, kind: 'cruises', name: 'Đèn thuyền đêm' },
      { at: 4780, span: 24, kind: 'ferrypier', name: 'Bến phà', clear: [-60, -10] },
      { at: 5000, span: 30, kind: 'pierstalls', name: 'Chợ đêm Thập Lục Phố', clear: [6, 12] },
      { at: 5200, span: 8, kind: 'sweetpotato', name: 'Xe khoai lang nướng', clear: [6, 11] },
      { at: 5380, kind: 'birds', name: 'Hải âu', params: { d: -30, count: 18, height: 12, size: 1.1 } },
      { at: 5460, span: 60, kind: 'southbank', name: 'Phố Đông phía nam', lead: 900 },
    ],
  },
  init: shanghaiInit,
};

/* ################################ SEOUL: cuối tháng Mười, bạch quả vàng ################################ */
const SE_ROAD = 4.5;
const seCity = flat({ drop: 0.1, rough: 0.02 });
// Bukchon climbs the hill to the right of the lane, terrace by terrace
const seHill = (s, a, ry) => ry + Math.max(0, Math.floor((a - 11) / 11)) * 2.4 * smooth(1220, 1330, s) * (1 - smooth(2400, 2500, s));
// and drops away on the left, so the eye runs out over the tiled roofs towards Namsan
const seDown = (s, a, ry) => ry - 0.1 - Math.max(0, Math.floor((a - 11) / 11)) * 2.2 * smooth(1220, 1330, s) * (1 - smooth(2400, 2500, s));
// the restored stream: a stone channel below the street on the left
const seCanal = (s, a, ry) => {
  const w = smooth(2500, 2520, s) * (1 - smooth(3480, 3500, s));
  const deep = a <= 10.3 ? ry : a < 13 ? ry - ((a - 10.3) / 2.7) * 6 : a <= 25 ? ry - 6 : a < 30 ? ry - 6 + ((a - 25) / 5) * 6 : ry;
  return lerp(ry - 0.1, deep, w);
};
// the Han: a riverside park, then the broad water and the far bank
const seHan = (s, a, ry, level) => {
  const open = smooth(4640, 4760, s);
  const y = a < 30 ? ry - 0.1 - 0.6 * smooth(12, 30, a) : a < 38 ? lerp(ry - 0.7, level - 3, smooth(30, 38, a)) : a < 400 ? level - 3 : lerp(level - 3, level + 3.5, smooth(400, 425, a));
  return lerp(ry - 0.1, y, open);
};
const SE_GROUND = { pave: ['paving', [0.82, 0.8, 0.77]], verge: ['paving', [0.76, 0.74, 0.7]], land: ['paving', [0.6, 0.59, 0.56]], shore: ['soil', [0.5, 0.47, 0.42]] };
const SE_BUKCHON = { pave: ['paving', [0.8, 0.77, 0.72]], verge: ['paving', [0.72, 0.68, 0.62]], land: ['paving', [0.62, 0.6, 0.55]], shore: ['soil', [0.5, 0.47, 0.42]] };
const SE_PARK = { ...SE_GROUND, at: (s, d) => (d > 11.4 && d < 30 ? ['meadow', [1.0, 0.92, 0.46]] : null) };
const SE_GATE_LAWN = { ...SE_GROUND, at: (s, d) => (s > 4400 && s < 4520 && d > 15 && d < 52 ? ['meadow', [0.92, 0.92, 0.46]] : null) };
const SE_PLAZA = { ...SE_GROUND, at: (s, d) => (s > 240 && s < 1140 && d < -17 && d > -27 && (s % 180) > 20 ? ['meadow', [0.86, 1.0, 0.44]] : null) };
const SE_GINKGO = ['leaf#ffdc30', 'leaf#f0c01c', 'leaf#c89c14'];

// ginkgo: a tall narrow crown of fan leaves, pure gold in late October
function seGinkgo(b, rnd, { h = 9, far = false } = {}) {
  limb(b, V(0, -0.2, 0), V(0, h * 0.45, 0), 0.24, 0.16, 'bark#8a7c68', far ? 4 : 8);
  limb(b, V(0, h * 0.45, 0), V(0, h * 0.95, 0), 0.16, 0.03, 'bark#8a7c68', far ? 4 : 6);
  const tiers = far ? 4 : 8;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = h * (0.34 + 0.62 * t), r = (1.9 - 1.45 * t * t) * (0.9 + rnd() * 0.25);
    leaves(b, rnd, (rnd() - 0.5) * 0.4, y, (rnd() - 0.5) * 0.4, r, h * 0.09, r, far ? 14 : 110, far ? 0.8 : 0.25, SE_GINKGO, { shell: 0.3 });
  }
}
// fallen ginkgo leaves lying on the paving
function seFallen(b, rnd, { n = 70, r = 1.6, tones = SE_GINKGO } = {}) {
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * r * 2, z = (rnd() - 0.5) * r * 2, a = rnd() * TAU, k = 0.07 + rnd() * 0.05;
    card(b, V(x, 0.01 + rnd() * 0.02, z), V(x + Math.cos(a) * k, 0.012, z + Math.sin(a) * k), V(x + Math.cos(a + 1.6) * k, 0.014, z + Math.sin(a + 1.6) * k), pick(rnd, tones), V(0, 1, 0));
  }
}
// dancheong: the green, red and blue painted timbers under a palace eave, along x
function dancheong(b, x0, x1, y, z) {
  b.box(x0, y, z - 0.12, x1, y + 0.34, z + 0.12, 'wood#2e7a62', { bottom: true });
  b.box(x0, y + 0.34, z - 0.2, x1, y + 0.52, z + 0.22, 'wood#a83220', { bottom: true });
  for (let x = x0 + 0.3; x < x1; x += 0.62) {
    b.box(x - 0.1, y + 0.05, z + 0.12, x + 0.1, y + 0.29, z + 0.15, 'paint#c8442a');
    ball(b, x, y + 0.17, z + 0.17, 0.045, 'paint#f4c83a', { seg: 6, steps: 3 });
    b.box(x + 0.21, y - 0.12, z, x + 0.37, y + 0.06, z + 0.24, 'paint#2a5a9a', { bottom: true });
  }
}
// Korean tiled roof: deep eaves lifting at the corners, white-plastered ridges
function seRoof(b, x, y, z, w, d, rise, { over = 1.3, lift = 0.6, guardians = false, gap = 0.62, tile = 'darktile#7c8288', under = 'wood#2e5a48', rafters = 'wood#8a3020' } = {}) {
  eastRoof(b, x, y, z, w, d, rise, { tile, over, lift, sag: 0.24, under, rafters, ends: false, gap });
  const rl = Math.max(0, (w - d) / 2);
  const ridge = 'plaster#e8e4da';
  b.beam(V(x - rl - 0.2, y + rise + 0.14, z), V(x + rl + 0.2, y + rise + 0.14, z), 0.3, ridge);
  b.beam(V(x - rl - 0.2, y + rise + 0.33, z), V(x + rl + 0.2, y + rise + 0.33, z), 0.14, tile);
  for (const s of [-1, 1]) {
    ball(b, x + s * (rl + 0.3), y + rise + 0.36, z, 0.2, tile, { seg: 7, steps: 4 });
    for (const t of [-1, 1]) {
      const p0 = V(x + s * rl, y + rise + 0.1, z), p1 = V(x + s * (w / 2 + over * 0.55), y + 0.22, z + t * (d / 2 + over * 0.55));
      b.beam(p0, p1, 0.2, ridge);
      if (guardians) for (let k = 1; k < 6; k++) { const p = p0.clone().lerp(p1, 0.45 + k * 0.1); ball(b, p.x, p.y + 0.2, p.z, 0.09, 'darktile#6a7076', { seg: 5, steps: 3 }); }
    }
  }
}
// Gwanghwamun: granite base with three arched passages under a two-storeyed gatehouse
function seGate(b, plate, { arches = [[-8, 4.2], [0, 5.4], [8, 4.2]], half = 15, deep = 9, high = 7.6 } = {}) {
  const granite = { l: 'stone', c: '#c9c2b4', glow: 0.22 };
  let x = -half;
  for (const [cx, w] of arches) {
    b.box(x, -1.5, -deep / 2, cx - w / 2, high, deep / 2, granite);
    // the arch itself, built from slices
    const n = 12, spring = 2.6, rad = w / 2;
    for (let i = 0; i < n; i++) {
      const x0 = cx - rad + (i * w) / n, x1 = x0 + w / n, mid = (x0 + x1) / 2 - cx;
      b.box(x0, spring + Math.sqrt(Math.max(0, rad * rad - mid * mid)), -deep / 2, x1, high, deep / 2, granite, { bottom: true });
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI, c = ((i + 1) / 16) * Math.PI;
      for (const z of [-deep / 2 - 0.04, deep / 2 + 0.04]) b.beam(V(cx - Math.cos(a) * (rad + 0.2), spring + Math.sin(a) * (rad + 0.2), z), V(cx - Math.cos(c) * (rad + 0.2), spring + Math.sin(c) * (rad + 0.2), z), 0.42, 'stone#ded8ca');
    }
    for (const s of [-1, 1]) b.box(cx + s * (rad - 0.14) - 0.12, 0, -deep / 2 + 0.4, cx + s * (rad - 0.14) + 0.12, spring + rad * 0.6, -deep / 2 + 2.6, 'door#8a2a1c');
    x = cx + w / 2;
  }
  b.box(x, -1.5, -deep / 2, half, high, deep / 2, granite);
  for (let y = 0.9; y < high; y += 0.95) for (const z of [-deep / 2 - 0.02, deep / 2 + 0.02]) for (let k = 0; k < arches.length + 1; k++) {
    const x0 = k === 0 ? -half : arches[k - 1][0] + arches[k - 1][1] / 2 + 0.3, x1 = k === arches.length ? half : arches[k][0] - arches[k][1] / 2 - 0.3;
    if (x1 > x0) b.box(x0, y - 0.02, z - 0.02, x1, y + 0.02, z + 0.02, 'stone#9a9488');
  }
  b.box(-half - 0.4, high, -deep / 2 - 0.4, half + 0.4, high + 0.35, deep / 2 + 0.4, 'stone#ded8ca', { bottom: true });
  // the low tiled parapet
  for (const s of [-1, 1]) {
    b.box(-half, high + 0.35, s * (deep / 2) - 0.25, half, high + 1.25, s * (deep / 2) + 0.25, granite);
    b.gable(0, high + 1.25, s * (deep / 2), half * 2, 0.6, 0.3, 'darktile#7c8288', { over: 0.14 });
    b.box(s * half - 0.25, high + 0.35, -deep / 2, s * half + 0.25, high + 1.25, deep / 2, granite);
  }
  // two storeys of red columns, lattice and painted brackets
  const storey = (y0, w, d, h) => {
    b.box(-w / 2, y0, -d / 2 + 0.3, w / 2, y0 + h, d / 2 - 0.3, 'wood#7a2a1c');
    const bays = Math.round(w / 3.4);
    for (let i = 0; i <= bays; i++) {
      const cx = -w / 2 + (i * w) / bays;
      for (const z of [-d / 2, d / 2]) b.cyl(cx, y0, z, 0.26, 0.24, h, 'wood#9a2c1c', { seg: 9 });
      if (i < bays) for (const s of [-1, 1]) b.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => b.quad(V(cx + 0.35, y0 + 0.5, d / 2 - 0.26), V(cx + w / bays - 0.35, y0 + 0.5, d / 2 - 0.26), V(cx + w / bays - 0.35, y0 + h - 0.35, d / 2 - 0.26), V(cx + 0.35, y0 + h - 0.35, d / 2 - 0.26), 'lattice#4a6a50'));
    }
    for (const s of [-1, 1]) b.at(0, 0, 0, s > 0 ? 0 : Math.PI, () => dancheong(b, -w / 2 - 0.3, w / 2 + 0.3, y0 + h - 0.02, d / 2));
    for (const s of [-1, 1]) b.at(s * (w / 2), 0, 0, (s * Math.PI) / 2, () => dancheong(b, -d / 2, d / 2, y0 + h - 0.02, 0));
  };
  storey(high + 0.35, half * 1.62, deep - 2.2, 3.0);
  seRoof(b, 0, high + 3.85, 0, half * 1.62, deep - 2.2, 1.5, { over: 2.0, lift: 0.8 });
  storey(high + 4.6, half * 1.36, deep - 4, 2.7);
  seRoof(b, 0, high + 7.8, 0, half * 1.36, deep - 4, 2.9, { over: 1.9, lift: 0.95, guardians: true });
  b.sign(plate, 0, high + 6.0, (deep - 4) / 2 + 0.34, { width: plate.w, back: false });
}
// a guardian haetae on its plinth
function seHaetae(b) {
  const stone = { l: 'stone', c: '#d0c9b8', glow: 0.3 };
  b.box(-0.95, -1, -1.2, 0.95, 0.5, 1.2, 'stone#aaa494').box(-0.75, 0.5, -1, 0.75, 1.7, 1, 'stone#bcb6a6').box(-0.9, 1.7, -1.15, 0.9, 1.9, 1.15, 'stone#c8c2b2');
  limb(b, V(0, 2.3, -0.55), V(0, 3.0, 0.3), 0.6, 0.5, stone, 10);
  ball(b, 0, 2.35, -0.55, 0.6, stone, { seg: 10, steps: 7 });
  ball(b, 0, 3.45, 0.45, 0.52, stone, { seg: 12, steps: 8 });
  limb(b, V(0, 3.32, 0.7), V(0, 3.24, 1.02), 0.32, 0.24, stone, 9);
  for (const s of [-1, 1]) {
    limb(b, V(s * 0.34, 2.8, 0.35), V(s * 0.42, 1.95, 0.72), 0.2, 0.17, stone, 7);
    ball(b, s * 0.43, 2.0, 0.8, 0.21, stone, { seg: 8, steps: 5 });
    limb(b, V(s * 0.45, 2.45, -0.6), V(s * 0.6, 2.0, 0.0), 0.3, 0.17, stone, 7);
    ball(b, s * 0.2, 3.58, 0.9, 0.11, stone, { seg: 7, steps: 4 });
    ball(b, s * 0.2, 3.59, 0.99, 0.045, 'stone#6a6458', { seg: 6, steps: 3 });
  }
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU * 2, k = i < 13 ? 0.52 : 0.4, z = i < 13 ? 0.3 : 0.05; ball(b, Math.cos(a) * k, 3.4 + Math.sin(a) * k, z, 0.15, stone, { seg: 7, steps: 4 }); }
  tube(b, [V(0, 2.3, -1.05), V(0, 3.0, -1.1), V(0.1, 3.3, -0.8)], 0.18, 0.1, stone, 6);
}
// 12 m of palace wall: squared granite below, brick band, tiled coping
function sePalaceWall(b) {
  b.box(-6.02, -1.5, -0.55, 6.02, 2.2, 0.55, { l: 'stone', c: '#c4bdac', glow: 0.14 });
  b.box(-6.02, 2.2, -0.45, 6.02, 3.5, 0.45, { l: 'stone', c: '#b4aa98', glow: 0.14 });
  for (let x = -5.4; x < 6; x += 1.2) for (const z of [-0.47, 0.47]) b.box(x - 0.45, 2.55, z - 0.02, x + 0.45, 3.15, z + 0.02, 'brick#d8c4a0');
  b.gable(0, 3.5, 0, 12.04, 1.3, 0.6, 'darktile#7c8288', { over: 0.22 });
  b.beam(V(-6, 4.16, 0), V(6, 4.16, 0), 0.16, 'plaster#d8d4ca');
}
function seCornerPavilion(b) {
  b.box(-4.6, -1.5, -4.6, 4.6, 4.8, 4.6, { l: 'stone', c: '#c9c2b4', glow: 0.2 });
  for (const s of [-1, 1]) {
    b.box(-4.8, 4.8, s * 4.6 - 0.25, 4.8, 5.7, s * 4.6 + 0.25, 'stone#c9c2b4'); b.box(s * 4.6 - 0.25, 4.8, -4.6, s * 4.6 + 0.25, 5.7, 4.6, 'stone#c9c2b4');
  }
  for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6], [0, 2.6], [0, -2.6], [2.6, 0], [-2.6, 0]]) b.cyl(x, 4.8, z, 0.24, 0.22, 3.2, 'wood#9a2c1c', { seg: 9 });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => dancheong(b, -2.9, 2.9, 7.9, 2.6));
  seRoof(b, 0, 8.45, 0, 5.4, 5.3, 2.4, { over: 1.7, lift: 0.85, guardians: true });
}
// a hanok: stone plinth, timber frame with white plaster, paper lattice doors, curved tile roof
function seHanok(b, rnd, v, sign) {
  const w = [9.4, 7.8, 10.6][v], d = 5.2, h = 3.0, post = 'wood#5a3a24';
  b.box(-w / 2 - 0.6, -3.5, -d / 2 - 0.5, w / 2 + 0.6, 0.35, d / 2 + 0.6, 'rubble#b0a693');
  b.box(-w / 2 - 0.62, 0.35, -d / 2 - 0.52, w / 2 + 0.62, 0.5, d / 2 + 0.62, 'stone#c8c2b4');
  b.box(-w / 2, 0.5, -d / 2, w / 2, 1.35, d / 2, v === 1 ? 'brick#b89c84' : 'stone#b8b0a0');
  b.box(-w / 2 + 0.04, 1.35, -d / 2 + 0.04, w / 2 - 0.04, h + 0.2, d / 2 - 0.04, { l: 'plaster', c: '#f0e9da', glow: 0.04 });
  const bays = Math.round(w / 2.5);
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + (i * w) / bays;
    for (const z of [-d / 2, d / 2]) b.box(x - 0.1, 0.5, z - 0.1, x + 0.1, h + 0.15, z + 0.1, post);
    if (i === bays) continue;
    const x0 = x + 0.32, x1 = x + w / bays - 0.32, z = d / 2 + 0.02;
    const door = i === (v % bays);
    b.quad(V(x0, door ? 0.55 : 1.55, z), V(x1, door ? 0.55 : 1.55, z), V(x1, 2.55, z), V(x0, 2.55, z), { l: 'lattice', c: '#f4ead0', glow: 0.5 });
    b.beam(V(x0 - 0.06, 2.62, z), V(x1 + 0.06, 2.62, z), 0.1, post).beam(V(x0 - 0.06, door ? 0.55 : 1.5, z), V(x1 + 0.06, door ? 0.55 : 1.5, z), 0.1, post);
  }
  for (const y of [1.36, h + 0.12]) for (const z of [-d / 2 - 0.02, d / 2 + 0.04]) b.beam(V(-w / 2, y, z), V(w / 2, y, z), 0.16, post);
  seRoof(b, 0, h + 0.4, 0, w, d, 1.75, { over: 1.05, lift: 0.5, gap: 0.66, under: 'wood#6a4a30', rafters: 'wood#5a3a24' });
  if (sign) b.sign(sign, 0, 2.92, d / 2 + 0.2, { width: 2.0, back: true, edge: 'wood#3a2414' });
}
// the same house from across the valley: plinth, walls, dark roof with its white ridge
function seHanokFar(b, v) {
  const w = [9.4, 7.8, 10.6][v], d = 5.2;
  b.box(-w / 2 - 0.6, -3.5, -d / 2 - 0.5, w / 2 + 0.6, 0.5, d / 2 + 0.6, 'rubble#b0a693');
  b.box(-w / 2, 0.5, -d / 2, w / 2, 3.2, d / 2, 'plaster#e8e0d0');
  b.quad(V(-w * 0.36, 0.8, d / 2 + 0.02), V(w * 0.36, 0.8, d / 2 + 0.02), V(w * 0.36, 2.5, d / 2 + 0.02), V(-w * 0.36, 2.5, d / 2 + 0.02), { l: 'lattice', c: '#e8d8b8', glow: 0.5 });
  b.hip(0, 3.4, 0, w, d, 1.75, 'darktile#7c8288', { over: 1.05, lift: 0.5, sag: 0.24, seg: 4 });
  b.beam(V(-(w - d) / 2 - 0.2, 5.3, 0), V((w - d) / 2 + 0.2, 5.3, 0), 0.3, 'plaster#e8e4da');
}
// a courtyard wall with tile coping and a plank gate
function seYardWall(b, gate) {
  const wall = (x0, x1) => { b.box(x0, -3, -0.2, x1, 1.0, 0.2, 'rubble#aea48f'); b.box(x0, 1.0, -0.16, x1, 1.9, 0.16, 'brick#c4ac90'); b.gable((x0 + x1) / 2, 1.9, 0, x1 - x0, 0.46, 0.26, 'darktile#7c8288', { over: 0.12 }); };
  if (!gate) return wall(-5, 5);
  wall(-5, -1.3); wall(1.3, 5);
  for (const s of [-1, 1]) b.box(s * 1.2 - 0.14, -0.5, -0.24, s * 1.2 + 0.14, 2.5, 0.24, 'wood#5a3a24');
  for (const s of [-1, 1]) b.box(s * 0.53 - 0.51, 0, -0.06, s * 0.53 + 0.51, 2.3, 0.02, 'door#6a4428');
  seRoof(b, 0, 2.6, 0, 2.6, 1.3, 0.6, { over: 0.45, lift: 0.3, gap: 0.45, under: 'wood#5a3a24' });
}
// the terrace of brown onggi jars where soy, bean and pepper paste ferment
function seJars(b, rnd) {
  b.box(-3.2, -2, -1.6, 3.2, 0.5, 1.6, 'rubble#a89e8a');
  for (let i = 0; i < 16; i++) {
    const x = -2.7 + (i % 6) * 1.08 + (rnd() - 0.5) * 0.2, z = -1.05 + Math.floor(i / 6) * 0.95, k = 0.75 + rnd() * 0.45;
    b.lathe(x, 0.5, z, [[0.2 * k, 0], [0.42 * k, 0.28 * k], [0.45 * k, 0.55 * k], [0.34 * k, 0.82 * k], [0.24 * k, 0.9 * k], [0.28 * k, 0.96 * k]], { l: 'paint', c: pick(rnd, ['#4a2a1c', '#5a3420', '#3c2418']), rough: 0.25 }, { seg: 14 });
    b.lathe(x, 0.5 + 0.96 * k, z, [[0.33 * k, 0], [0.24 * k, 0.09 * k], [0.02, 0.14 * k]], 'paint#3c2418', { seg: 12 });
  }
}
// a canvas street-food tent with its warm light
function sePocha(b, rnd, sign) {
  const orange = { l: 'fabric', c: '#e8641c', glow: 0.22 };
  for (const [x, z] of [[-2.2, -1.4], [2.2, -1.4], [-2.2, 1.4], [2.2, 1.4]]) b.beam(V(x, 0, z), V(x, 2.2, z), 0.07, 'metal#c8ccd0');
  b.gable(0, 2.2, 0, 4.6, 3.0, 0.75, orange, { over: 0.18, wall: orange });
  b.quad(V(-2.2, 0.0, -1.45), V(2.2, 0.0, -1.45), V(2.2, 2.2, -1.45), V(-2.2, 2.2, -1.45), orange, { double: true });
  for (const s of [-1, 1]) {
    // the side curtains are rolled up and tied
    b.quad(V(s * 2.25, 1.85, -1.4), V(s * 2.25, 1.85, 1.4), V(s * 2.25, 2.2, 1.4), V(s * 2.25, 2.2, -1.4), orange, { double: true });
    limb(b, V(s * 2.22, 1.78, -1.4), V(s * 2.22, 1.78, 1.4), 0.09, 0.09, orange, 7);
  }
  b.box(-1.7, 0.75, 0.1, 1.7, 0.86, 0.8, 'metal#c8ccd0', { bottom: true }).box(-1.7, 0, 0.66, 1.7, 0.75, 0.74, 'fabric#b4481c');
  // red rice cakes in their pan, fish cake on skewers, steam trays
  b.box(-1.45, 0.86, 0.2, -0.45, 0.93, 0.72, 'metal#4a4c50');
  for (let i = 0; i < 40; i++) limb(b, V(-1.38 + rnd() * 0.86, 0.95, 0.26 + rnd() * 0.4), V(-1.3 + rnd() * 0.86, 0.96, 0.3 + rnd() * 0.4), 0.025, 0.025, 'paint#d8341a', 4);
  b.box(-0.2, 0.86, 0.2, 0.6, 1.02, 0.72, 'metal#9a9ea4');
  for (let i = 0; i < 12; i++) { const x = -0.14 + (i % 6) * 0.13, z = 0.34 + Math.floor(i / 6) * 0.22; b.beam(V(x, 0.98, z), V(x, 1.3, z), 0.012, 'wood#d8b878'); ball(b, x, 1.08, z, 0.045, 'paint#e8c080', { seg: 6, steps: 3, sy: 1.6 }); }
  for (const x of [-1.2, 0, 1.2]) b.cyl(x, 0, 1.45, 0.17, 0.2, 0.46, 'paint#c8241a', { seg: 9 });
  for (let i = 0; i < 6; i++) b.cyl(-1.4 + i * 0.52, 0.86, 0.66, 0.05, 0.06, 0.09, i % 2 ? 'paint#e8e4dc' : 'paint#2a8a4a', { seg: 7 });
  for (const x of [-1.1, 1.1]) ball(b, x, 2.05, 0.6, 0.11, { l: 'paint', c: '#ffdc90', glow: 2.8 }, { seg: 7, steps: 4 });
  b.sign(sign, 0, 2.5, 1.55, { width: 2.6, back: false });
}
// commercial block with stacked signs, the face of a Myeongdong street
function seNeon(b, rnd, v, shops, blades) {
  const w = [11, 9, 13][v], d = 10, floors = [4, 5, 3][v], h = 3.8 + floors * 3.1;
  const wall = ['plaster#d8d4cc', 'brick#b4705a', 'concrete#b8b4ac'][v];
  b.box(-w / 2, -1.5, -d / 2, w / 2, 0.15, d / 2 + 0.1, 'stone#8d867a');
  shopfront(b, -w / 2, w / 2, 0.15, d / 2, 3.65, { bays: 3, wall, frame: 'metal#3a3c40' });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.8, z: d / 2, floors, fh: 3.1, bays: Math.round(w / 2.6), wall, win: 'window', ww: 0.7, wh: 0.6, frame: 'metal#8a8e94', cornice: false });
  sidesAndBack(b, w, d, h, wall, { y0: 0 });
  flatRoof(b, w, d, h, wall);
  b.sign(shops[v % shops.length], -w / 4, 3.55, d / 2 + 0.12, { width: w * 0.44, back: false });
  b.sign(shops[(v + 1) % shops.length], w / 4, 3.55, d / 2 + 0.12, { width: w * 0.44, back: false });
  for (let k = 1; k < floors; k += 1) b.sign(shops[(v + k + 2) % shops.length], ((k % 2) * 2 - 1) * w * 0.16, 3.8 + k * 3.1 + 0.05, d / 2 + 0.1, { width: w * 0.56, back: false });
  // blade signs standing out from the wall
  for (const [i, x] of [[0, -w / 2 + 0.5], [1, w / 2 - 0.5], [2, 0.4]]) {
    if (i === 2 && v === 2) continue;
    const s = blades[(v * 2 + i) % blades.length];
    b.at(x, 0, d / 2 + 0.55, Math.PI / 2, () => { b.sign(s, 0, 6.4 + (i % 2) * 1.6, 0.06, { width: 0.8, back: false }).at(0, 0, 0, Math.PI, () => b.sign(s, 0, 6.4 + (i % 2) * 1.6, 0.06, { width: 0.8, back: false })); });
  }
  b.cyl(w / 4, h + 0.7, -2, 1.1, 1.1, 1.6, 'paint#3a8a5a', { seg: 12 });
}
// Myeongdong Cathedral: red and grey brick, pointed windows, one tall spire
function seCathedral(b) {
  const brick = { l: 'brick', c: '#c8705a', glow: 0.34 }, trim = { l: 'stone', c: '#d8d0c0', glow: 0.34 };
  b.box(-11, -3, -16, 11, 0.6, 8, 'rubble#a89e8a');
  const lancet = (x, y, z, w, h) => {
    b.quad(V(x - w / 2, y, z), V(x + w / 2, y, z), V(x + w / 2, y + h, z), V(x - w / 2, y + h, z), { l: 'archwindow', c: '#d8b070', glow: 0.6 });
    b.tri(V(x - w / 2, y + h, z), V(x + w / 2, y + h, z), V(x, y + h + w * 0.8, z), { l: 'glass', c: '#c89858', glow: 0.6 });
    for (const s of [-1, 1]) b.beam(V(x + (s * w) / 2, y + h, z + 0.05), V(x, y + h + w * 0.85, z + 0.05), 0.18, trim);
  };
  b.box(-6, 0.6, -15, 6, 12, 3, brick);
  b.gable(0, 12, -6, 18, 12, 5.5, 'tile#5a5458', { along: 'z', over: 0.4, wall: brick });
  for (const s of [-1, 1]) {
    b.box(s * 6 - (s > 0 ? 0 : 3), 0.6, -15, s * 6 + (s > 0 ? 3 : 0), 7, 2, brick);
    for (let z = -13; z < 2; z += 3.6) {
      b.at(s * 9.02, 0, z, (s * Math.PI) / 2, () => lancet(0, 2, 0, 1.3, 3));
      b.box(s * 9 - 0.4, 0.6, z + 1.5, s * 9 + 0.4, 8, z + 2.2, brick);
      b.at(s * 6.02, 0, z, (s * Math.PI) / 2, () => lancet(0, 8, 0, 1.2, 2.2));
    }
  }
  b.box(-4, 0.6, 2, 4, 25, 8, brick);
  for (const x of [-4, 4]) for (const z of [2, 8]) { b.box(x - 0.6, 0.6, z - 0.6, x + 0.6, 26.5, z + 0.6, brick); b.pyramid(x, 26.5, z, 1.4, 1.4, 2.6, trim); }
  b.box(-4.4, 25, 1.6, 4.4, 25.8, 8.4, trim, { bottom: true });
  lancet(0, 1, 8.06, 2.6, 2.6); lancet(-1.7, 9, 8.06, 1.2, 3.6); lancet(1.7, 9, 8.06, 1.2, 3.6); lancet(0, 17, 8.06, 1.8, 4);
  b.cyl(0, 14.6, 8.02, 0.1, 0.1, 0.1, trim);
  b.pyramid(0, 25.8, 5, 6.6, 5.4, 15, 'tile#4a4a52');
  b.beam(V(0, 40, 5), V(0, 43.4, 5), 0.22, 'metal#d8d4c4').beam(V(-0.9, 42.2, 5), V(0.9, 42.2, 5), 0.2, 'metal#d8d4c4');
}
// an arched footbridge over the stream, deck level with the street
function seCanalBridge(b) {
  for (const x of [-2.2, 2.2]) {
    for (let i = 0; i < 12; i++) {
      const u = (i / 12) * 2 - 1, w = ((i + 1) / 12) * 2 - 1;
      b.beam(V(x, -0.5 - 2.6 * u * u, -7 + u * 6.8), V(x, -0.5 - 2.6 * w * w, -7 + w * 6.8), 0.5, 'stone#c4beb0');
    }
  }
  b.box(-2.6, -0.34, -14, 2.6, 0.06, 0.2, 'paving#bcb4a4', { bottom: true });
  for (const x of [-2.5, 2.5]) b.railing(V(x, 0.06, 0), V(x, 0.06, -13.8), 1.0, 'metal#3a4048', { gap: 0.55 });
}
// one 8 m length of the stream's stone channel (local y 0 = the street)
function seChannel(b, rnd) {
  const stone = { l: 'stone', c: '#ccc6ba', glow: 0.2 };
  for (const [z0, z1] of [[-0.4, 0], [-13.6, -13.2]]) { b.box(-4.02, -6, z0, 4.02, 0.02, z1, stone); b.box(-4.02, 0.02, z0 - 0.08, 4.02, 0.18, z1 + 0.08, 'stone#d4cec0'); }
  b.box(-4.02, -6, -3.0, 4.02, -3.9, -0.4, 'paving#a8a090').box(-4.02, -6, -13.2, 4.02, -3.9, -10.6, 'paving#a8a090');
  b.box(-4.02, -6, -10.6, 4.02, -5.2, -3.0, 'rubble#6a6658');
  for (const z of [-0.55, -13.05]) b.box(-4, -3.55, z - 0.05, 4, -3.42, z + 0.05, { l: 'paint', c: '#ffc878', glow: 1.8 });
  rail(b, -4, 4, -0.2, { mat: 'metal#3a4048', gap: 2, y: 0.18, h: 0.9 });
  // reeds at the water's edge
  for (let i = 0; i < 9; i++) { const x = -3.6 + rnd() * 7, z = rnd() < 0.5 ? -3.2 : -10.4; b.at(x, -4.6, z, rnd() * 6, () => tuft(b, rnd, { h: 1.2, n: 16, r: 0.4, tones: ['leaf#c8b860', 'leaf#9aa044'], heads: 'fabric#f0e6cc' })); }
  for (let i = 0; i < 3; i++) { const x = -3 + rnd() * 6, z = rnd() < 0.5 ? -1.2 : -12.2; sprout(b, x, -3.9, z, 0.8 + rnd() * 0.4, 'bush', { w: 1.3 }); }
  // maples and vines spilling over the top of the walls
  if (rnd() < 0.8) sprout(b, -2 + rnd() * 4, -1.2, -13.0, 1.5, 'autumnbush', { w: 1.5 });
}
// stepping stones across the stream
function seChannelStones(b, rnd) {
  seChannel(b, rnd);
  for (let z = -3.3; z > -10.4; z -= 0.95) b.box(-0.45, -5.2, z - 0.32, 0.45, -4.36, z + 0.32, 'stone#b8b2a6');
}
function seBridgeSpan(b) {
  // 40 m of the Banpo deck running out over the river (local +x), a low dike bridge below
  b.box(0, 7.2, -5, 40.05, 8.6, 5, { l: 'concrete', c: '#c4c0b6', glow: 0.16 }, { bottom: true });
  for (const z of [-4.8, 4.8]) { b.box(0, 8.6, z - 0.1, 40, 9.5, z + 0.1, 'metal#8a9498'); b.box(0, 7.25, z - 0.05, 40, 7.45, z + 0.05 + 0.1, { l: 'paint', c: '#8ab8ff', glow: 1.4 }); }
  b.box(18.4, -5, -3.4, 21.6, 7.2, 3.4, 'concrete#a8a49a');
  b.box(0, -0.4, -3.6, 40.05, 0.5, 3.6, 'concrete#9a968c', { bottom: true });
  for (const x of [5, 15, 25, 35]) b.box(x - 0.8, -5, -2.6, x + 0.8, -0.4, 2.6, 'concrete#8a867c');
  for (let x = 4; x < 40; x += 8) for (const z of [-4.2, 4.2]) { b.cyl(x, 8.6, z, 0.1, 0.07, 6, 'metal#8a9498', { seg: 6 }); ball(b, x, 14.6, z, 0.26, { l: 'paint', c: '#ffe8b8', glow: 2.6 }, { seg: 6, steps: 3 }); }
}
function seNamsanTower(b) {
  b.cyl(0, -10, 0, 7, 6, 20, 'concrete#b4aca0', { seg: 14 });
  b.cyl(0, 10, 0, 4.2, 3.2, 110, 'concrete#d4cec4', { seg: 12 });
  for (const [y, r, h] of [[108, 9, 8], [118, 13, 9], [129, 11, 7], [138, 7, 5]]) b.cyl(0, y, 0, r, r * 1.05, h, { l: 'glass', c: '#7ac8e8' }, { seg: 20 });
  b.cyl(0, 143, 0, 6, 4, 4, 'concrete#d4cec4', { seg: 12 });
  for (let i = 0; i < 8; i++) b.cyl(0, 147 + i * 9, 0, 1.8 - i * 0.18, 1.6 - i * 0.18, 9.1, i % 2 ? 'paint#e8e4dc' : 'paint#c8321f', { seg: 8 });
  b.cyl(0, 20, 0, 4.4, 4.0, 3, { l: 'paint', c: '#3ac8ff', glow: 2 }, { seg: 14 });
  b.cyl(0, 96, 0, 3.8, 3.5, 4, { l: 'paint', c: '#3ac8ff', glow: 2 }, { seg: 14 });
}
function seLotte(b) {
  const H = 555;
  for (let k = 0; k < 24; k++) {
    const y0 = (k / 24) * H, y1 = ((k + 1) / 24) * H, r = (y) => 34 * (1 - 0.72 * Math.pow(y / H, 1.7)) * (y > H * 0.94 ? 0.8 : 1);
    b.lathe(0, 0, 0, [[r(y0), y0], [r(y1), y1]], 'glass#b8ccd8', { seg: 12 });
    if (k % 4 === 3) b.lathe(0, y1 - 2, 0, [[r(y1) + 0.6, 0], [r(y1) + 0.6, 1.6]], 'metal#d0d8e0', { seg: 12 });
  }
  for (const a of [0.3, 0.3 + Math.PI]) for (let k = 0; k < 12; k++) {
    const y0 = (k / 12) * H * 0.96, y1 = ((k + 1) / 12) * H * 0.96, r = (y) => 34.6 * (1 - 0.72 * Math.pow(y / H, 1.7));
    b.beam(V(Math.cos(a) * r(y0), y0, Math.sin(a) * r(y0)), V(Math.cos(a) * r(y1), y1, Math.sin(a) * r(y1)), 2.4, { l: 'paint', c: '#e8f4ff', glow: 1.6 });
  }
  b.cyl(0, H * 0.985, 0, 6, 3, 14, { l: 'paint', c: '#d8ecff', glow: 2.4 }, { seg: 10 });
}

function seoulInit(assets, kit) {
  const board = boardMaker(kit), vboard = vertical(kit);
  const P = partsFor(kit, 'se');
  const shops = [
    board('화장품', { w: 4, h: 0.62, bg: '#e8e4dc', fg: '#c01860', lit: 0.9 }),
    board('치킨 · 맥주', { w: 4, h: 0.62, bg: '#c8241a', fg: '#fff2c8', lit: 0.9 }),
    board('카페 · 디저트', { w: 4, h: 0.62, bg: '#1c3a2c', fg: '#f4e8c8', lit: 0.85 }),
    board('분식 · 떡볶이', { w: 4, h: 0.62, bg: '#f4b41c', fg: '#4a1a08', lit: 0.9 }),
    board('안경 · 렌즈', { w: 4, h: 0.62, bg: '#14355a', fg: '#ffffff', lit: 0.9 }),
    board('삼겹살 · 갈비', { w: 4, h: 0.62, bg: '#2a1c14', fg: '#ffb04a', lit: 0.9 }),
  ];
  const blades = [vboard('노래방', { bg: '#7a1ab0', fg: '#ffffff' }), vboard('약국', { bg: '#14803a', fg: '#ffffff' }), vboard('치과', { bg: '#1450a0', fg: '#ffffff' }), vboard('학원', { bg: '#f4f0e8', fg: '#1a2a6a' }), vboard('만화카페', { bg: '#e8581c', fg: '#ffffff' }), vboard('PC방', { bg: '#101828', fg: '#4ae8ff' })];
  const tents = [board('포장마차', { w: 2.6, h: 0.5, bg: '#a81c10' }), board('떡볶이 · 어묵', { w: 2.6, h: 0.5, bg: '#a81c10' })];
  const names = {
    plate: board('光化門', { w: 4.6, h: 1.5, bg: '#121212', fg: '#e8c25a', size: 1.0, lit: 0.6 }),
    south: vboard('崇禮門', { w: 1.3, step: 1.15, bg: '#121212', fg: '#e8d8a0', lit: 0.6 }),
    tea: board('전통찻집', { w: 2.0, h: 0.46, bg: '#3a2414', fg: '#f4e4c0' }),
    pottery: board('도자기 공방', { w: 2.0, h: 0.46, bg: '#e8e0cc', fg: '#2a4a3a', lit: 0.15 }),
    chestnut: board('군밤 · 호떡', { w: 2.0, h: 0.46, bg: '#8a2a10' }),
    bukchon: board(['북촌 한옥마을', '정숙해 주세요'], { w: 2.4, h: 0.9, bg: '#2a3a4a', fg: '#ffffff', lit: 0.2 }),
    stream: board('청계천', { w: 2.0, h: 0.56, bg: '#1c4a6a', fg: '#ffffff', lit: 0.3 }),
    park: board('반포 한강공원', { w: 3.2, h: 0.6, bg: '#14503a', fg: '#ffffff', lit: 0.3 }),
    hire: board('자전거 대여', { w: 1.6, h: 0.45, bg: '#14503a', fg: '#ffffff', lit: 0.3 }),
  };

  for (let v = 0; v < 2; v++) P.forest(`ginkgo${v}`, { species: 'ginkgo', h: 9.8 - v * 1.4 });
  P.forest('pine', { species: 'redpine', h: 8 });
  P.forest('maple', { species: 'maple', group: 'red', h: 6.8, w: 1.1 });
  P.forest('zelkova', { species: 'maple', group: 'orange', h: 9.2 });
  P.forest('hillfar', { species: 'autumn', h: 8, lod: 1.8 });
  P.forest('pinefar', { species: 'redpine', h: 8.5, lod: 1.8 });
  P.forest('persimmon', { species: 'persimmon', h: 5 });
  P.forest('willow', { species: 'willow', h: 6 });
  P.small('fallen', (b) => seFallen(b, kit.rng(410)), { castShadow: false });
  P.tuft('silver', { clump: 'tussock', h: 1.6, w: 0.85 });
  P.tuft('cosmos', { clump: 'daisy', h: 0.95, w: 0.65, tint: '#ff7ab8' });
  P.add('gate', (b) => seGate(b, names.plate));
  P.add('southgate', (b) => {
    seGate(b, names.south, { arches: [[0, 5]], half: 12, deep: 9, high: 6.6 });
    for (const s of [-1, 1]) { b.box(s * 12, -1.5, -2, s * 17, 3.2, 2, 'stone#c9c2b4'); b.gable(s * 14.5, 3.2, 0, 5, 1.4, 0.5, 'darktile#7c8288', { over: 0.2 }); }
  });
  P.add('haetae', (b) => seHaetae(b));
  P.add('wall', (b) => sePalaceWall(b));
  P.add('corner', (b) => seCornerPavilion(b));
  for (let v = 0; v < 3; v++) P.lod(`hanok${v}`, (b, far) => (far ? seHanokFar(b, v) : seHanok(b, kit.rng(420 + v), v, null)));
  for (let v = 0; v < 3; v++) P.add(`hanokfar${v}`, (b) => seHanokFar(b, v), { castShadow: false });
  P.add('teahouse', (b) => seHanok(b, kit.rng(424), 0, names.tea));
  P.add('yard0', (b) => seYardWall(b, false));
  P.add('yard1', (b) => seYardWall(b, true));
  P.add('jars', (b) => seJars(b, kit.rng(425)));
  for (let v = 0; v < 2; v++) P.add(`pocha${v}`, (b) => sePocha(b, kit.rng(430 + v), tents[v]));
  for (let v = 0; v < 3; v++) P.add(`neon${v}`, (b) => seNeon(b, kit.rng(440 + v), v, shops, blades));
  P.add('cathedral', (b) => seCathedral(b));
  P.add('channelp', (b) => seChannelStones(b, kit.rng(437)));
  P.add('channel', (b) => seChannel(b, kit.rng(450)));
  P.add('canalbridge', (b) => seCanalBridge(b));
  P.add('span', (b) => seBridgeSpan(b));
  for (let v = 0; v < 3; v++) P.add(`tower${v}`, (b) => glassTower(b, [30, 36, 26][v], [28, 24, 26][v], [96, 72, 140][v], { tint: ['#a8bccc', '#c4b8a0', '#8aa4b8'][v], steps: [1, 2, 1][v], fins: v === 0 ? 4 : 0, plan: ['cut', 'box', 'round'][v], top: ['frame', 'mast', 'slant'][v] }));
  // ministry and company blocks: pale stone, red brick and banded glass, each with its own skyline
  [['stone#d6cdbc', 'window', 7, 12, 0.66, 0.64], ['brick#b4826c', 'window', 6, 11, 0.52, 0.6], ['concrete#d8d8d4', 'window', 9, 14, 0.86, 0.7]].forEach(([wall, win, floors, bays, ww, wh], v) => P.add(`office${v}`, (b) => {
    const h = 5.2 + floors * 3.4;
    b.box(-17, -1.5, -10, 17, 0.2, 10, 'stone#8d867a');
    shopfront(b, -17, 17, 0.2, 10, 5, { bays: 9 - v, wall, frame: 'metal#3a3c40' });
    b.facade({ x0: -17, x1: 17, y0: 5.2, z: 10, floors, fh: 3.4, bays, wall, win, ww, wh, frame: 'metal#6a7078', cornice: v === 0 });
    sidesAndBack(b, 34, 20, h - 0.2, wall, { y0: 0 });
    // plain bands of glass on the flanks, which are only glimpsed
    for (const s of [-1, 1]) b.at(s * 17.02, 0, 0, (s * Math.PI) / 2, () => { for (let k = 0; k < floors; k++) b.quad(V(-9, 6 + k * 3.4, 0.02), V(9, 6 + k * 3.4, 0.02), V(9, 8 + k * 3.4, 0.02), V(-9, 8 + k * 3.4, 0.02), { l: 'window', c: '#c8d0d8' }, { uv: [[0, 0], [8, 0], [8, 1], [0, 1]] }); });
    b.box(-17.8, 4.9, 9.6, 17.8, 5.3, 11.2, v === 1 ? 'concrete#c8bca8' : 'metal#8a929a', { bottom: true });
    flatRoof(b, 34, 20, h, wall);
    if (v === 0) { b.box(-18, h + 0.7, -11, 18, h + 1.3, 11, 'stone#e0d8c4', { bottom: true }); b.box(-9, h + 1.3, -6, 9, h + 5, 5, wall); }
    else if (v === 1) { b.box(-12, h + 0.7, -6, -4, h + 4, 2, 'concrete#b8b4aa'); for (const x of [3, 8.5]) b.cyl(x, h + 0.7, -3, 1.5, 1.5, 2.6, 'metal#9aa0a6', { seg: 12 }); }
    else { b.box(-14, h + 0.7, -8, 14, h + 4.4, 6, 'glass#9fb4c8'); b.box(-15, h + 4.4, -9, 15, h + 4.9, 7, 'metal#8a929a', { bottom: true }); }
  }));
  P.add('tower63', (b) => {
    for (let k = 0; k < 20; k++) {
      const y0 = k * 12.4, y1 = (k + 1) * 12.4, w = (y) => 24 - 8 * Math.sin((Math.PI * y) / 500);
      for (const [a, c] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) {
        b.quad(V(a[0] * w(y0), y0, a[1] * w(y0) * 0.7), V(c[0] * w(y0), y0, c[1] * w(y0) * 0.7), V(c[0] * w(y1), y1, c[1] * w(y1) * 0.7), V(a[0] * w(y1), y1, a[1] * w(y1) * 0.7), 'glass#e8b450', { uv: [[0, y0 / 12.8], [3.6, y0 / 12.8], [3.6, y1 / 12.8], [0, y1 / 12.8]] });
      }
    }
    b.box(-20, 248, -14, 20, 250, 14, 'metal#c8a050');
  });
  P.add('farbank', (b) => {
    b.box(-40, -6, -5, 40, 1.6, 5, 'stone#8f887a');
    const r = kit.rng(455);
    for (let x = -38; x <= 38; x += 4) ball(b, x, 2.6, 4.6, 0.42, { l: 'paint', c: '#ffd890', glow: 3 }, { seg: 6, steps: 3 });
    for (let x = -36; x <= 36; x += 5) sprout(b, x + r() * 3, 1.6, -3 + r() * 4, 5 + r() * 3.5, 'autumn');
  });
  const blockNo = ['101', '102', '103'].map((t) => kit.sign({ w: 5, h: 2.6, lines: [{ t, size: 1.9 }], bg: '#e8e2d4', fg: '#2a5a8a', lit: 0.2, wear: 0.2, ppm: 36 }));
  P.add('apartments', (b) => {
    // the pale slab apartment blocks that line the river, numbered like every Korean estate
    [[-30, 66], [0, 78], [30, 60]].forEach(([x, h], k) => b.at(x, 0, 0, 0, () => {
      const wall = { l: 'plaster', c: '#ebe5d8', glow: 0.06 };
      const n = Math.round(h / 3), H = n * 3, rnd = kit.rng(470 + k);
      sidesAndBack(b, 22, 12, H, wall, { y0: 0 });
      // rooms in irregular runs, so each home lights (or not) on its own
      for (let y = 0; y < H; y += 3) for (let u = -11; u < 10.9; ) {
        const run = Math.min(11 - u, 2.75 * (1 + ((rnd() * 3) | 0)));
        b.quad(V(u, y + 0.15, 6), V(u + run, y + 0.15, 6), V(u + run, y + 2.75, 6), V(u, y + 2.75, 6), { l: 'window', c: rnd() < 0.5 ? '#e8e2d4' : '#c8d0d8' }, { uv: [[0, 0], [run / 2.75, 0], [run / 2.75, 1], [0, 1]] });
        u += run;
      }
      for (let y = 0; y <= H; y += 3) b.box(-11.1, y - 0.14, 5.9, 11.1, y + 0.2, 6.45, 'plaster#d4cec0', { bottom: true });
      for (const u of [-11, -5.5, 0, 5.5, 11]) b.box(u - 0.28, 0, 5.9, u + 0.28, H, 6.5, wall);
      const tone = ['#5a8ab0', '#c87858', '#6a9a78'][k];
      b.box(-11.2, H, -6.2, 11.2, H + 2.6, 6.6, `plaster${tone}`);
      b.box(-6, H + 2.6, -4, 6, H + 5.6, 4, wall);
      b.gable(0, H + 5.6, 0, 12.4, 8.4, 1.4, `metal${tone}`, { over: 0.3, wall });
      b.sign(blockNo[k], 0, H - 2.2, 6.6, { width: 5, back: false });
    }));
  });
  P.add('lamp', (b) => {
    b.cyl(0, -0.2, 0, 0.12, 0.08, 8.8, 'metal#44504c', { seg: 8 });
    b.beam(V(0, 8.2, 0), V(0, 8.8, 1.7), 0.08, 'metal#44504c');
    b.box(-0.2, 8.64, 1.5, 0.2, 8.86, 2.15, 'metal#44504c').box(-0.16, 8.6, 1.6, 0.16, 8.66, 2.08, { l: 'glass', c: '#fff0d0', glow: 2.6 });
  });
  P.add('delivery', (b) => scooterBike(b, kit.rng(460), { body: '#1c2c4a', box: '#c8241a', rider: { top: '#1c1e22', helmet: '#e8e6e0' } }));
  P.add('bus', (b) => {
    // Seoul's blue trunk-route city bus (no operator livery)
    const blue = 'paint#1f5ab0', glass = { l: 'glass', c: '#9ab4c4', glow: 0.35 };
    b.box(-1.25, 0.55, -5.5, 1.25, 1.55, 5.5, blue, { bottom: true });
    b.box(-1.25, 2.6, -5.5, 1.25, 3.15, 5.5, blue);
    b.box(-1.15, 3.15, -3.5, 1.15, 3.4, 2.5, 'paint#d8dce0');
    for (const s of [-1, 1]) {
      b.quad(V(s * 1.22, 1.55, -5.4), V(s * 1.22, 1.55, 5.4), V(s * 1.22, 2.6, 5.4), V(s * 1.22, 2.6, -5.4), glass, { double: true });
      for (let z = -5.4; z <= 5.4; z += 1.55) b.box(s * 1.25 - 0.05, 1.55, z - 0.06, s * 1.25 + 0.05, 2.6, z + 0.06, 'paint#14305a');
      for (const z of [-3.6, 3.4]) { b.at(s * 1.12, 0, z, 0, () => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, c = ((i + 1) / 16) * TAU; b.tri(V(0, 0.52, 0), V(0, 0.52 + Math.sin(a) * 0.52, Math.cos(a) * 0.52), V(0, 0.52 + Math.sin(c) * 0.52, Math.cos(c) * 0.52), 'paint#141416'); b.tri(V(0, 0.52, 0), V(0, 0.52 + Math.sin(c) * 0.52, Math.cos(c) * 0.52), V(0, 0.52 + Math.sin(a) * 0.52, Math.cos(a) * 0.52), 'paint#141416'); } ball(b, 0, 0.52, 0, 0.18, 'metal#c8ccd0', { seg: 8, steps: 4 }); }); }
    }
    for (const z of [-5.52, 5.52]) b.quad(V(-1.2, 1.4, z), V(1.2, 1.4, z), V(1.2, 2.75, z), V(-1.2, 2.75, z), glass, { double: true });
    for (const x of [-0.9, 0.9]) { b.box(x - 0.18, 0.8, -5.56, x + 0.18, 1.0, -5.5, { l: 'glass', c: '#fff4d8', glow: 2 }); b.box(x - 0.14, 0.9, 5.5, x + 0.14, 1.1, 5.56, { l: 'paint', c: '#e02a1a', glow: 1.6 }); }
    b.box(-0.8, 2.82, -5.56, 0.8, 3.08, -5.5, { l: 'paint', c: '#ffcf4a', glow: 1.6 });
  });

  const populate = (f) => {
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, pave = f.half + sg.pavement, y = f.roadY(s);
      if (s % 34 === 8) for (const side of [-1, 1]) {
        if (id === 'cheonggye' && side < 0) continue;
        f.put('se_lamp', s, side * (f.half + 0.5), { y: y - 0.05, rot: f.heading(s) - side * Math.PI / 2 });
      }
      // drifts of yellow leaves under the ginkgo
      if (s % 5 === 2 && (id === 'sejong' || id === 'bukchon')) for (const side of [-1, 1]) f.put('se_fallen', s, side * (f.half + 1.2 + hash(s + side) * 1.6), { y: y - 0.02, rot: hash(s * 3) * 6 });
      if (id === 'sejong' && s % 42 === 21) for (const side of [-1, 1]) {
        if (side < 0 && s > 150) continue; // the palace side stays open: the gate is seen from afar
        const d = side * (pave + 16);
        if (f.free(s, d, 14)) { f.put(`se_office${(hash(s * 1.3 + side) * 3) | 0}`, s, d, { face: 'road', y: y - 0.1, scale: [1.1, 0.8 + hash(s + side * 9) * 0.4, 1] }); f.reserve(s - 20, s + 20, d - 11, d + 11); }
      }
      // the ministry blocks across Gwanghwamun Square
      if (id === 'sejong' && s > 300 && s < 1160 && s % 42 === 21) { const d = -(pave + 36); if (f.free(s, d, 14)) f.put(`se_office${Math.floor(s / 42) % 3}`, s, d, { face: 'road', y: y - 0.1, scale: [1.1, 0.8 + hash(s * 9) * 0.35, 1] }); }
      if (id === 'bukchon') {
        // hanok stepping up the hill, yard walls along the lane
        for (const [row, step] of [[0, 13], [1, 12], [2, 12.5], [3, 13.5]]) {
          if (s % Math.round(step) !== 3) continue;
          const d = 17.5 + row * 11 + (hash(s + row * 31) - 0.5) * 2;
          if (s > 1260 && s < 2420 && f.free(s, d, 5) && hash(s * 1.7 + row) < 0.93) f.put(`se_hanok${row ? 'far' : ''}${(hash(s * 2.3 + row) * 3) | 0}`, s, d, { face: 'road', y: f.groundY(s, d) - 0.1 });
          // and the roofs stepping down on the other side
          if (row < 3 && s > 1260 && s < 2420 && f.free(s, -d, 5) && hash(s * 2.9 + row) < 0.86) f.put(`se_hanokfar${(hash(s * 3.7 + row) * 3) | 0}`, s, -d, { face: 'road', y: f.groundY(s, -d) - 0.2 });
        }
        if (s % 10 === 5) for (const side of [-1, 1]) {
          const d = side * (pave + 0.5);
          // every third or fourth plot the house itself fronts the lane
          const house = hash(s * 4.7 + side) < 0.3;
          if (house && f.free(s, side * (pave + 3.4), 3)) { f.put(`se_hanok${(hash(s * 1.9) * 3) | 0}`, s, side * (pave + 3.4), { face: 'road', y: y - 0.16, scale: [0.9, 0.92 + hash(s + side) * 0.14, 1] }); continue; }
          if (f.free(s, d, 2)) f.put(hash(s + side * 3) < 0.3 ? 'se_yard1' : 'se_yard0', s, d, { face: 'road', y: y - 0.08, scale: [1, 0.86 + hash(s * 2.3 + side) * 0.3, 1] });
          if (side < 0 && s % 20 === 15 && f.free(s, -(pave + 8), 5)) f.put(`se_hanok${(hash(s) * 3) | 0}`, s, -(pave + 8), { face: 'road', y: y - 0.08 });
        }
      }
      if (id === 'cheonggye') {
        if (s % 8 === 4 && s > 2510 && s < 3492) f.put(s % 40 === 36 ? 'se_channelp' : 'se_channel', s, -12.2, { face: 'road', y });
        if (s % 7 === 2 && s > 2520 && s < 3480 && Math.abs(s - 2600) > 9 && Math.abs(s - 3400) > 9) {
          const bank = hash(s * 1.3) < 0.5 ? -13.8 - hash(s) * 0.9 : -23.2 + hash(s) * 0.9;
          f.put(hash(s * 2.1) < 0.72 ? 'se_willow' : 'se_maple', s, bank, { y: y - 4, rot: s, scale: 1.05 + hash(s * 3.3) * 0.5 });
        }
        if (s % 40 === 20) {
          // across the stream: company blocks and the odd tower behind them, never two alike side by side
          const k = Math.floor(s / 40);
          f.put(`se_office${k % 3}`, s, -(40 + hash(s * 3) * 8), { face: 'road', y: y - 0.2, scale: [0.95, 0.55 + hash(s * 7) * 0.6, 0.8] });
          if (k % 3 === 0) f.put(`se_tower${(k / 3) % 3}`, s + 18, -(78 + hash(s * 3) * 24), { face: 'road', y: y - 0.2, scale: 0.85 });
          f.put(`se_office${(k + 1) % 3}`, s + 14, pave + 15, { face: 'road', y: y - 0.1, scale: [0.9, 0.7 + hash(s * 5) * 0.5, 1] });
        }
      }
      if (id === 'myeongdong' && s % 14 === 7) for (const side of [-1, 1]) {
        const d = side * (pave + 6.5);
        if (!f.free(s, d, 6)) continue;
        const v = (hash(s * 1.9 + side * 4) * 3) | 0, w = [11, 9, 13][v];
        f.put(`se_neon${v}`, s, d, { face: 'road', y: y - 0.08, scale: [13.6 / w, 0.94 + hash(s + side) * 0.16, 1] });
        f.reserve(s - 7, s + 7, d - 6, d + 6);
      }
      if (id === 'myeongdong' && s % 60 === 30) f.put(`se_tower${(hash(s) * 3) | 0}`, s, (hash(s * 7) < 0.5 ? -1 : 1) * (60 + hash(s * 3) * 30), { face: 'road', y: y - 0.2 });
      if (id === 'hangang') {
        if (s % 80 === 40 && s > 4760) { f.put('se_farbank', s, 408, { y: -1.5, rot: f.heading(s) - Math.PI / 2 }); f.put('se_apartments', s + 20, 452 + hash(s) * 40, { face: 'road', y: 1.5 }); }
        if (s % 44 === 22) { const d = -(pave + 22 + hash(s) * 10), slab = hash(s * 3) < 0.74; const office = Math.floor(s / 44) % 3 === 2;
          f.put(office ? `se_office${Math.floor(s / 132) % 3}` : slab ? 'se_apartments' : `se_tower${(hash(s) * 3) | 0}`, s, d, { face: 'road', y: y - 0.2, scale: office ? [1, 0.7 + hash(s * 9) * 0.5, 1] : slab ? [0.5, 0.45 + hash(s * 5) * 0.2, 0.55] : 0.55 }); }
      }
    }
  };

  const events = {
    ginkgoavenue(f) {
      for (let i = 0; i < 12; i++) { const s = f.at + i * 8; for (const side of [-1, 1]) f.put(`se_ginkgo${i % 2}`, s, side * (f.half + 2.2), { y: f.roadY(s) - 0.05, rot: i * 1.3, scale: 1.12 }); }
      for (const ds of [12, 36, 60]) f.build((b) => bench(b), f.at + ds, f.half + 3.3, { face: 'road', y: f.roadY(f.at + ds) - 0.05 });
    },
    gwanghwamun(f) {
      // the palace gate faces the avenue that leads to it
      const at = f.at + 120;
      f.put('se_gate', at, -(f.half + 25), { face: 'road', y: f.roadY(at) - 0.12, scale: 1.18 });
      for (const ds of [-24, 24]) f.put('se_haetae', at + ds, -(f.half + 9), { face: 'road', y: f.roadY(at) - 0.1 });
      for (const ds of [-35, -47, -59, -71, -83, -95, 35, 47, 59]) f.put('se_wall', at + ds, -(f.half + 24), { face: 'road', y: f.roadY(at) - 0.1 });
    },
    guards(f) {
      // the guard's ceremonial banners and great drum set out before the palace gate
      f.build((b) => {
        const robes = ['#b8201c', '#1c3a8a', '#d8a41c', '#b8201c', '#1c6a4a', '#1c3a8a'];
        for (let i = 0; i < 6; i++) {
          const x = -12.5 + i * 5;
          b.cyl(x, 0, 0, 0.32, 0.36, 0.3, 'stone#b4ae9e', { seg: 10 });
          b.cyl(x, 0.3, 0, 0.035, 0.025, 4.2, 'wood#4a2a18', { seg: 6 });
          const flag = `fabric${robes[(i + 2) % 6]}`, trim = `fabric${robes[(i + 4) % 6]}`;
          b.quad(V(x + 0.03, 2.55, 0), V(x + 1.35, 2.75, 0.14), V(x + 1.35, 4.25, 0.14), V(x + 0.03, 4.45, 0), flag, { double: true });
          for (let y = 2.6; y < 4.4; y += 0.3) b.blade(V(x + 1.35, y, 0.14), V(x + 1.62, y + 0.12, 0.18), V(x + 1.35, y + 0.3, 0.14), trim);
          ball(b, x, 4.55, 0, 0.07, 'metal#c8a040', { seg: 6, steps: 3 });
        }
        b.box(13.6, 0, -0.5, 15.4, 0.3, 0.5, 'wood#5a2a18');
        for (const x of [13.8, 15.2]) b.beam(V(x, 0.3, 0), V(x, 1.5, 0), 0.1, 'wood#7a2a1c');
        limb(b, V(14.5, 1.15, -0.45), V(14.5, 1.15, 0.45), 0.66, 0.66, 'paint#a8241a', 16);
        for (const z of [-0.47, 0.47]) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, c = ((i + 1) / 16) * TAU; b.tri(V(14.5, 1.15, z), V(14.5 + Math.cos(z > 0 ? a : c) * 0.66, 1.15 + Math.sin(z > 0 ? a : c) * 0.66, z), V(14.5 + Math.cos(z > 0 ? c : a) * 0.66, 1.15 + Math.sin(z > 0 ? c : a) * 0.66, z), 'fabric#e8dcc0'); }
      }, f.at - 50, -(f.half + 15), { face: 'road', y: f.roadY(f.at - 50) - 0.1 });
    },
    palacewall(f) {
      for (let k = 0; k < 17; k++) { const s = f.at + k * 12; f.put('se_wall', s, -(f.half + 8), { face: 'road', y: f.roadY(s) - 0.1 }); }
      for (let k = 0; k < 12; k++) { const s = f.at + 6 + k * 17; f.put(`se_ginkgo${k % 2}`, s, -(f.half + 4.4), { y: f.roadY(s) - 0.05, rot: k }); f.put('se_fallen', s + 3, -(f.half + 4.6), { y: f.roadY(s) - 0.02 }); }
      for (let k = 0; k < 10; k++) { const s = f.at + 14 + k * 19; f.put('se_pine', s, -(f.half + 14 + (k % 3) * 4), { y: f.roadY(s) - 0.1, rot: k * 2 }); }
    },
    mumbeds(f) {
      // autumn chrysanthemum beds set in granite along the square
      for (let k = 0; k < 5; k++) f.build((b) => {
        const r = kit.rng(465 + k);
        b.box(-3.6, -0.3, -1.1, 3.6, 0.45, 1.1, 'stone#c8c2b4');
        b.box(-3.4, 0.45, -0.9, 3.4, 0.5, 0.9, 'soil#5a4230');
        const tones = [['#f4c41e', '#e8a812'], ['#f4f0e4', '#e8e4d0'], ['#a84ab8', '#c87ad0'], ['#e8641c', '#d84a12']];
        for (let i = 0; i < 9; i++) {
          const x = -2.95 + i * 0.74, z = (i % 2 ? 0.28 : -0.25), c = tones[(i + k) % 4];
          leaves(b, r, x, 0.72, z, 0.46, 0.32, 0.46, 40, 0.11, ['leaf#4a7a2c', 'leaf#35601f', 'leaf#264817'], { shell: 0.5 });
          leaves(b, r, x, 0.82, z, 0.48, 0.32, 0.48, 90, 0.075, [`fabric${c[0]}`, `fabric${c[1]}`, `fabric${c[1]}`], { shell: 0.95 });
        }
      }, f.at - 14 + k * 8.2, -(f.half + 4.2), { face: 'road', y: f.roadY(f.at - 14 + k * 8.2) - 0.05 });
    },
    stonestair(f) {
      // a stair alley climbing between the hanok walls, a stone lantern at its foot
      const d = f.half + 5.4;
      f.build((b) => {
        for (let i = 0; i < 16; i++) b.box(-1.5, -1, -i * 0.5 - 0.5, 1.5, 0.19 * (i + 1), -i * 0.5, i % 2 ? 'stone#aaa494' : 'stone#b4ae9e');
        for (const x of [-1.85, 1.85]) for (let i = 0; i < 4; i++) {
          b.box(x - 0.2, -1, -i * 2 - 2, x + 0.2, 0.76 * (i + 1) + 0.7, -i * 2, 'rubble#aea48f');
          b.gable(x, 0.76 * (i + 1) + 0.7, -i * 2 - 1, 0.6, 2.05, 0.22, 'darktile#7c8288', { along: 'z', over: 0.08 });
        }
        b.cyl(-2.6, 0, 0.3, 0.22, 0.26, 0.2, 'stone#9a9486', { seg: 8 }).cyl(-2.6, 0.2, 0.3, 0.09, 0.09, 0.75, 'stone#b4ae9e', { seg: 8 });
        b.box(-2.82, 0.95, 0.08, -2.38, 1.3, 0.52, { l: 'stone', c: '#c8c2b2' });
        ball(b, -2.6, 1.12, 0.53, 0.09, { l: 'paint', c: '#ffdc90', glow: 2.4 }, { seg: 6, steps: 3 });
        b.pyramid(-2.6, 1.3, 0.3, 0.76, 0.76, 0.34, 'stone#a49e90');
      }, f.at, d, { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.reserve(f.at - 4, f.at + 4, f.half + 3, f.half + 14);
    },
    ginkgophoto(f) {
      for (const ds of [-10, 0, 10]) { f.put('se_ginkgo0', f.at + ds, f.half + 5, { y: f.roadY(f.at + ds) - 0.05, rot: ds, scale: 1.3 }); f.put('se_fallen', f.at + ds, f.half + 3.4, { y: f.roadY(f.at + ds) - 0.02, scale: 1.6 }); }
      for (const ds of [-5, 5]) f.build((b) => bench(b), f.at + ds, f.half + 3, { face: 'road', y: f.roadY(f.at + ds) - 0.05 });
    },
    dongsipjagak(f) {
      f.put('se_corner', f.at, -(f.half + 11), { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (const ds of [14, 26, 38]) f.put('se_wall', f.at - ds + 3, -(f.half + 12), { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    hanoklane(f) {
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 1.6, 0), 0.1, 'metal#3a4048'); b.sign(names.bukchon, 0, 2.0, 0.06, { width: 2.0 }); }, f.at, f.half + 1.6, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      for (let k = 0; k < 4; k++) { const s = f.at + 20 + k * 14, d = f.half + 8.6; f.put(`se_hanok${k % 3}`, s, d, { face: 'road', y: f.roadY(s) - 0.1 }); f.reserve(s - 6, s + 6, d - 4, d + 4); }
    },
    teahouse(f) {
      f.put('se_teahouse', f.at, -(f.half + 7), { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.build((b) => { const r = kit.rng(474); for (const x of [-3, 2.6]) { b.box(x - 1.1, 0.35, -0.8, x + 1.1, 0.45, 0.8, 'wood#8a6038', { bottom: true }); for (const [a, c] of [[-1, -0.7], [1, -0.7], [-1, 0.7], [1, 0.7]]) b.beam(V(x + a, 0, c), V(x + a, 0.35, c), 0.08, 'wood#5a3a24'); b.cyl(x, 0.45, 0, 0.28, 0.28, 0.14, 'wood#6a4428', { seg: 10 }); b.lathe(x, 0.6, 0, [[0.05, 0], [0.11, 0.06], [0.07, 0.14], [0.02, 0.16]], 'paint#8ab4a0', { seg: 10 }); for (const s of [-1, 1]) b.box(x + s * 0.7 - 0.28, 0.45, -0.3, x + s * 0.7 + 0.28, 0.52, 0.3, r() < 0.5 ? 'fabric#a8341c' : 'fabric#2a5a7a'); } }, f.at, -(f.half + 3), { face: 'road', y: f.roadY(f.at) - 0.05 });
      f.reserve(f.at - 6, f.at + 6, -(f.half + 11), -(f.half + 1));
    },
    persimmonyard(f) {
      for (const [ds, d] of [[-9, 6.5], [0, 7.5], [9, 6]]) f.put('se_persimmon', f.at + ds, f.half + d, { y: f.roadY(f.at + ds) - 0.1, rot: ds });
      f.build((b) => { for (const x of [-10, 0, 10]) b.at(x, 0, 0, 0, () => seYardWall(b, x === 0)); }, f.at, f.half + 3.6, { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.reserve(f.at - 14, f.at + 14, f.half + 3, f.half + 9);
    },
    pottery(f) {
      f.put('se_hanok1', f.at, -(f.half + 8), { face: 'road', y: f.roadY(f.at) - 0.08 });
      f.build((b) => {
        const r = kit.rng(475);
        for (const [y, z] of [[0.5, 0], [1.05, -0.4]]) b.box(-2.4, y - 0.08, z - 0.25, 2.4, y, z + 0.25, 'wood#8a6038', { bottom: true });
        for (const x of [-2.3, 2.3]) b.box(x - 0.05, 0, -0.65, x + 0.05, 1.05, 0.25, 'wood#5a3a24');
        for (let i = 0; i < 20; i++) { const x = -2.1 + (i % 10) * 0.47, y = i < 10 ? 0.5 : 1.05, z = i < 10 ? 0 : -0.4, k = 0.7 + r() * 0.6; b.lathe(x, y, z, [[0.07 * k, 0], [0.16 * k, 0.12 * k], [0.14 * k, 0.24 * k], [0.06 * k, 0.33 * k], [0.08 * k, 0.37 * k]], { l: 'paint', c: pick(r, ['#8ab4a0', '#a8c4b0', '#e8e4d8', '#6a9488']), rough: 0.2 }, { seg: 14 }); }
        b.sign(names.pottery, 0, 1.8, -0.4, { width: 2.2 });
      }, f.at, -(f.half + 2.7), { face: 'road', y: f.roadY(f.at) - 0.05 });
      f.reserve(f.at - 6, f.at + 6, -(f.half + 12), -(f.half + 1));
    },
    onggi(f) {
      for (const ds of [-4, 3]) f.put('se_jars', f.at + ds * 1.2, f.half + 6.4, { face: 'road', y: f.roadY(f.at) - 0.1 });
      f.reserve(f.at - 10, f.at + 10, f.half + 3, f.half + 10);
    },
    rooftops(f) {
      // the lane's famous view: a stair of tiled roofs with Namsan beyond
      for (let k = 0; k < 6; k++) f.put(`se_hanok${k % 3}`, f.at + k * 9, -(f.half + 12 + (k % 2) * 9), { face: 'road', y: f.roadY(f.at + k * 9) - 2.4 - (k % 2) });
      f.build((b) => rail(b, -9, 9, 0, { mat: 'wood#6a4a30' }), f.at, -(f.half + 4), { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    canalbridge(f) {
      f.put('se_canalbridge', f.at, -12.2, { face: 'road', y: f.roadY(f.at) });
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 1.6, 0), 0.1, 'metal#3a4048'); b.sign(names.stream, 0, 1.95, 0.06, { width: 1.8 }); }, f.at - 6, -(f.half + 1.4), { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    steppingstones(f) {
      const y = f.roadY(f.at) - 4.42;
      for (let k = 0; k < 3; k++) f.build((b) => {
        for (let z = -10.4; z <= -3.2; z += 1.2) b.box(-0.55, -0.6, z - 0.4, 0.55, 0.02, z + 0.4, k % 2 ? 'stone#b8b2a4' : 'stone#aaa496');
      }, f.at + k * 30, -12.2, { face: 'road', y });
    },
    streamwillows(f) {
      // weeping willows leaning out over the water, stone benches under them
      for (let k = 0; k < 6; k++) { const s = f.at + k * 14; f.put('se_willow', s, k % 2 ? -13.9 : -22.9, { y: f.roadY(s) - 3.95, rot: k * 2.1, scale: 0.85 + (k % 3) * 0.1 }); }
      for (let k = 0; k < 3; k++) f.build((b) => { for (const x of [-5, 0, 5]) b.box(x - 1.1, 0.35, -0.3, x + 1.1, 0.47, 0.3, 'stone#c4beb0', { bottom: true }).box(x - 0.9, -0.1, -0.22, x - 0.7, 0.35, 0.22, 'stone#9a9488').box(x + 0.7, -0.1, -0.22, x + 0.9, 0.35, 0.22, 'stone#9a9488'); }, f.at + 8 + k * 30, -12.2, { face: 'road', y: f.roadY(f.at) - 3.9 });
    },
    cascade(f) {
      // the little falls at the head of the stream
      const y = f.roadY(f.at);
      f.build((b) => {
        for (const x of [-7, 0, 7]) b.box(x - 2.6, -6, -10.6, x + 2.6, -3.5, -9.4, 'stone#a8a294');
        const water = { l: 'glass', c: '#cfe8ee', glow: 0.55, rough: 0.05 };
        for (const x of [-7, 0, 7]) for (let i = 0; i < 14; i++) b.quad(V(x - 2.3 + i * 0.34, -4.55, -8.9 + (i % 3) * 0.08), V(x - 2.3 + i * 0.34 + 0.24, -4.55, -8.9 + (i % 3) * 0.08), V(x - 2.3 + i * 0.34 + 0.22, -3.5, -9.38), V(x - 2.3 + i * 0.34 + 0.02, -3.5, -9.38), water, { double: true });
      }, f.at, -12.2, { face: 'road', y });
    },
    silvergrass(f) {
      for (let k = 0; k < 40; k++) { const s = f.at + k * 3; f.put('se_silver', s, -(14.2 + (k % 2) * 0.9), { y: f.roadY(s) - 3.9, rot: k * 1.7, scale: 0.8 + (k % 3) * 0.15 }); if (k % 2) f.put('se_silver', s, -(23.6 - (k % 3) * 0.4), { y: f.roadY(s) - 3.9, rot: k }); }
      for (let k = 0; k < 8; k++) { const s = f.at + k * 16; f.put('se_maple', s, f.half + 2.3, { y: f.roadY(s) - 0.05, rot: k, scale: 0.75 }); }
    },
    neonstreet(f) {
      for (let k = 0; k < 5; k++) {
        const s = f.at + k * 17;
        for (const side of [-1, 1]) f.put(`se_pocha${(k + (side > 0 ? 1 : 0)) % 2}`, s + (side > 0 ? 6 : 0), side * (f.half + 2.2), { face: 'road', y: f.roadY(s) - 0.05, scale: 0.75 });
      }
    },
    pojang(f) {
      for (let k = 0; k < 3; k++) f.put(`se_pocha${k % 2}`, f.at + k * 6.4, f.half + 3.1, { face: 'road', y: f.roadY(f.at) - 0.05 });
      f.reserve(f.at - 5, f.at + 18, f.half + 1, f.half + 5);
    },
    chestnutcart(f) {
      f.build((b) => {
        const r = kit.rng(490);
        b.box(-1.1, 0.45, -0.55, 1.1, 1.0, 0.55, 'metal#6a6e74', { bottom: true });
        for (const x of [-0.8, 0.8]) wheelAt(b, x, 0.62, 0.3);
        b.cyl(-0.5, 1.0, 0, 0.36, 0.36, 0.22, 'metal#3a3c40', { seg: 14 });
        for (let i = 0; i < 26; i++) ball(b, -0.5 + (r() - 0.5) * 0.5, 1.25 + r() * 0.06, (r() - 0.5) * 0.5, 0.055, 'paint#5a2c14', { seg: 6, steps: 3 });
        b.box(0.1, 1.0, -0.4, 0.95, 1.05, 0.4, 'metal#2a2c30');
        for (let i = 0; i < 8; i++) b.cyl(0.27 + (i % 4) * 0.18, 1.05, -0.18 + Math.floor(i / 4) * 0.32, 0.085, 0.085, 0.035, 'paint#d8963a', { seg: 9 });
        for (const x of [-1.05, 1.05]) b.beam(V(x, 1, -0.5), V(x, 2.2, -0.5), 0.05, 'metal#6a6e74');
        b.gable(0, 2.2, -0.2, 2.5, 1.3, 0.3, 'fabric#c8361c', { over: 0.1, ridge: false });
        b.sign(names.chestnut, 0, 2.0, 0.47, { width: 1.8 });
        ball(b, 0.6, 1.95, 0.1, 0.09, { l: 'paint', c: '#ffdc90', glow: 2.6 }, { seg: 7, steps: 4 });
      }, f.at, f.half + 2.2, { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    cathedral(f) {
      const at = f.at + 58;
      f.put('se_cathedral', at, f.half + 24, { face: 'road', y: f.roadY(at) + 0.9, rot: f.heading(at) - 0.85 });
      for (const [ds, d] of [[-40, 8], [-24, 16], [-12, 9], [18, 15]]) f.put('se_ginkgo1', at + ds, f.half + d, { y: f.roadY(at) - 0.1, rot: ds });
    },
    namdaemun(f) {
      // Sungnyemun stands alone on its lawn with traffic flowing past
      const d = f.half + 24, at = f.at + 72;
      f.put('se_southgate', at, d, { rot: f.heading(at) - 0.7, y: f.roadY(at) - 0.12, scale: 1.12 });
      for (let i = 0; i < 9; i++) f.put('se_pine', at - 62 + i * 8, d + 14 - (i % 2) * 2, { y: f.roadY(at) - 0.1, rot: i, scale: 0.8 });
      for (const [ds, dd] of [[-46, -12], [-33, -13], [-21, -11], [30, -12]]) f.put('se_ginkgo1', at + ds, d + dd, { y: f.roadY(at) - 0.1, rot: ds, scale: 0.9 });
      for (const ds of [-40, -27]) f.build((b) => bench(b), at + ds, f.half + 7, { face: 'road', y: f.roadY(at) - 0.05 });
    },
    cosmos(f) {
      for (let k = 0; k < 150; k++) {
        const s = f.at + (k % 75) * 1.6 + f.rnd(), d = f.half + 2 + Math.floor(k / 75) * 2.2 + f.rnd() * 3;
        f.put('se_cosmos', s, d, { y: f.groundY(s, d), rot: k, scale: 0.8 + f.rnd() * 0.5 });
      }
    },
    picnic(f) {
      // little pop-up tents and mats all over the park, as on any Han evening
      f.build((b) => {
        const r = kit.rng(492);
        for (let i = 0; i < 12; i++) {
          const x = -30 + i * 5.4 + r() * 2, z = (r() - 0.5) * 7, c = pick(r, ['#e8a81c', '#3a8ac8', '#d8502c', '#6aa84a', '#e4ded0']);
          b.box(x - 1.3, 0.01, z - 1.1, x + 1.3, 0.04, z + 1.1, `fabric${pick(r, ['#b8c0c8', '#c84a3a', '#4a6a9a'])}`);
          if (i % 2) { b.gable(x - 0.6, 0.05, z - 0.4, 1.3, 1.5, 0.9, `fabric${c}`, { over: 0, wall: `fabric${c}`, ridge: false }); ball(b, x - 0.6, 0.5, z - 0.3, 0.09, { l: 'paint', c: '#ffdc90', glow: 2.4 }, { seg: 6, steps: 3 }); }
          b.box(x + 0.8, 0.04, z - 0.5, x + 1.1, 0.18, z - 0.2, 'paint#e8e4d8');
        }
      }, f.at + 24, f.half + 11, { face: 'road', y: f.groundY(f.at + 24, f.half + 11) });
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 1.6, 0), 0.1, 'metal#3a4048'); b.sign(names.park, 0, 1.95, 0.06, { width: 2.8 }); }, f.at - 14, f.half + 1.5, { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    banpo(f) {
      for (let k = 0; k < 10; k++) f.put('se_span', f.at, 30 + k * 40, { y: 0.1, rot: f.heading(f.at) });
      // the fountain: a close curtain of thin jets from both sides of the deck, breaking up as they fall,
      // lit in rainbow after dark
      const n = 260, geo = [], colour = [];
      const c = new THREE.Color(), rnd = kit.rng(431);
      for (let i = 0; i < n; i++) {
        for (const side of [-1, 1]) {
          const x = 8 + i * 1.4 + (rnd() - 0.5) * 0.6, throwZ = 15 + 3 * Math.sin(i * 0.17) + (rnd() - 0.5) * 2.5, rise = 1.4 + rnd() * 0.6;
          c.setHSL((i / n) * 0.92, 0.85, 0.66);
          const at = (u) => V(x + (rnd() - 0.5) * u * u * 0.9, 8.6 - u * u * 8.6 + Math.sin(u * Math.PI) * rise, side * (5 + throwZ * u));
          let p = at(0);
          for (let j = 0; j < 10; j++) {
            const q = at((j + 1) / 10), w0 = 0.05 + j * 0.022, w1 = 0.05 + (j + 1) * 0.022, k0 = 1 - j * 0.075, k1 = 1 - (j + 1) * 0.075;
            for (const [v, w, k] of [[p, -w0, k0], [p, w0, k0], [q, w1, k1], [p, -w0, k0], [q, w1, k1], [q, -w1, k1]]) { geo.push(v.x + w * 0.8, v.y + w * 0.6, v.z); colour.push(c.r * k, c.g * k, c.b * k); }
            p = q;
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(geo, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const spray = new THREE.Color('#c8dce4'), lit = new THREE.Color('#ffffff');
      f.own(g); f.own(mat);
      const jets = new THREE.Mesh(g, mat);
      f.add(jets, f.at, 30, { y: 0.1 });
      jets.rotation.y = f.heading(f.at);
      return {
        update: ({ t }) => { jets.scale.y = 0.92 + 0.08 * Math.sin(t * 1.7); jets.scale.z = 0.94 + 0.06 * Math.sin(t * 0.9 + 2); },
        setNight: (nt) => {
          // plain white spray by day, coloured by the lamps at night
          if (mat.vertexColors !== nt > 0.25) { mat.vertexColors = nt > 0.25; mat.needsUpdate = true; }
          mat.color.copy(mat.vertexColors ? lit : spray);
          mat.opacity = mat.vertexColors ? 0.85 : 0.4;
        },
      };
    },
    bikedock(f) {
      // a rank of the city's public hire bicycles by the river path
      for (let i = 0; i < 12; i++) f.put('se_bike', f.at + i * 0.85, f.half + 3.3, { y: f.roadY(f.at + i * 0.85) - 0.12, rot: f.heading(f.at) + Math.PI / 2 });
      f.build((b) => { b.box(-5.2, 0, -0.08, 5.2, 0.34, 0.08, 'metal#2a5a4a'); b.beam(V(-5.6, 0, 0), V(-5.6, 2.1, 0), 0.09, 'metal#2a5a4a'); b.sign(names.hire, -5.6, 2.2, 0.07, { width: 1.6 }); }, f.at + 4.7, f.half + 3.9, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    hanboats(f) {
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'se_ferry', s: f.at + i * 80, d: 90 + i * 60, y: -0.4, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2, step: cruise(110, 3, i / 3) })));
    },
    goldtower(f) {
      f.put('se_tower63', f.at + 240, 520, { y: 0.5, rot: 0.5 });
      for (let i = 0; i < 6; i++) f.put(`se_tower${i % 3}`, f.at + 60 + i * 55, 470 + (i % 2) * 40, { y: 0.5, face: 'road' });
    },
    ramyeon(f) {
      f.build((b) => {
        const r = kit.rng(493);
        for (let i = 0; i < 3; i++) {
          const x = -4 + i * 4;
          b.cyl(x, 0, 0, 0.05, 0.05, 0.72, 'metal#8a8e94', { seg: 6 }).cyl(x, 0.72, 0, 0.55, 0.55, 0.05, 'paint#e8e4d8', { seg: 14 });
          for (let k = 0; k < 3; k++) b.cyl(x - 0.25 + k * 0.25, 0.77, (k % 2) * 0.2 - 0.1, 0.09, 0.11, 0.1, 'paint#c8241a', { seg: 9 });
          for (const s of [-1, 1]) b.cyl(x + s * 0.85, 0, 0, 0.16, 0.19, 0.46, 'paint#3a6ab0', { seg: 9 });
          b.cyl(x, 0.77, 0, 0.03, 0.03, 1.5, 'metal#8a8e94', { seg: 6 }); b.lathe(x, 2.2, 0, [[1.35, 0], [0.8, 0.3], [0.02, 0.45]], `fabric${['#2a7a5a', '#d8502c', '#3a6ab0'][i]}`, { seg: 10, flat: true });
        }
        for (const x of [-6, -2, 2, 6]) { b.beam(V(x, 0, -1.6), V(x, 2.6, -1.6), 0.05, 'metal#8a8e94'); ball(b, x, 2.6, -1.6, 0.12, { l: 'paint', c: '#ffdc90', glow: 2.6 }, { seg: 7, steps: 4 }); }
      }, f.at, f.half + 4.6, { face: 'road', y: f.groundY(f.at, f.half + 4.6) });
    },
  };
  P.add('bike', (b) => {
    for (const z of [-0.52, 0.52]) wheelAt(b, 0, z, 0.33, { w: 0.04 });
    for (const [a, c] of [[V(0, 0.33, -0.52), V(0, 0.95, -0.36)], [V(0, 0.8, -0.38), V(0, 0.85, 0.24)], [V(0, 0.38, 0.05), V(0, 0.9, 0.26)], [V(0, 0.38, 0.05), V(0, 0.8, -0.36)], [V(0, 0.33, 0.52), V(0, 0.85, 0.24)]]) b.beam(a, c, 0.045, 'paint#2a8a5a');
    b.beam(V(-0.25, 1.0, -0.36), V(0.25, 1.0, -0.36), 0.03, 'metal#2a2c30');
    b.box(-0.07, 0.86, 0.14, 0.07, 0.93, 0.38, 'fabric#1c1c20').box(-0.17, 0.82, -0.66, 0.17, 1.0, -0.46, 'metal#c8ccd0');
  });
  P.add('ferry', (b) => {
    b.hull(0, 0, 0, 26, 7, 1.8, 'paint#e8e6e0', { sheer: 0.7, rim: 'paint#1f5ab0', deck: 'wood#9a7450' });
    b.box(-9, 1.9, -2.8, 6, 4.2, 2.8, { l: 'glass', c: '#e8c88a', glow: 0.6 });
    b.box(-9.5, 4.2, -3.1, 6.5, 4.6, 3.1, 'paint#e8e6e0', { bottom: true });
    for (let x = -12; x <= 10; x += 1.5) for (const z of [-3.4, 3.4]) ball(b, x, 2.2, z, 0.13, { l: 'paint', c: '#7ad8ff', glow: 2.8 }, { seg: 5, steps: 3 });
  });

  return {
    parts: farLight(P.parts), populate, events,
    backdrop(b) {
      const th = -118 * b.DEG, nx = Math.cos(th) * 1400, nz = Math.sin(th) * 1400;
      // Namsan and its tower
      b.range({ r0: 1050, r1: 1800, na: 220, nr: 36, height: (x, z) => 215 * Math.exp(-((x - nx) ** 2 + (z - nz) ** 2) / (2 * 190 ** 2)) * (1 + 0.14 * b.fbm(x / 120, z / 120)) },
        { rock: '#8a8478', veg: '#7a5a24', rock2: '#a89c88', vegLine: 600, vegAmt: 1, haze: 0.36, bump: 0.7, mist: 0.35 }, -18);
      const tower = b.mergeGeometries([b.dress(new b.THREE.CylinderGeometry(3, 4.5, 120, 10).translate(0, 60, 0), new b.THREE.Color('#d8d2c8')), b.dress(new b.THREE.CylinderGeometry(12, 9, 16, 16).translate(0, 122, 0), new b.THREE.Color('#8ac8e0'), [0.6, 1.4, 1.8]), b.dress(new b.THREE.CylinderGeometry(7, 11, 10, 16).translate(0, 136, 0), new b.THREE.Color('#d8d2c8')), b.dress(new b.THREE.CylinderGeometry(0.6, 1.8, 90, 6).translate(0, 186, 0), new b.THREE.Color('#d8503a'), [0.7, 0.15, 0.1])]);
      b.landmark(tower, -118, 1400, 0.3, 205);
      // the granite peaks that ring the old city
      b.range({ r0: 1500, r1: 2900, na: 240, nr: 40, height: (x, z, th2, t) => b.crest(t, x, z) * (50 + 190 * Math.max(0, b.ridged(x / 700, z / 700) - 0.25)) },
        { rock: '#6e6a62', rock2: '#57544e', veg: '#54421e', vegLine: 420, vegAmt: 0.95, haze: 0.56, bump: 0.6, mist: 0.45 }, -28);
      b.skyline({ seed: 41, count: 240, height: [20, 90], width: [20, 44], colours: ['#b8bcc0', '#c4b8a8', '#8a9cae', '#d8d4cc'], haze: 0.42, spread: 3.14, near: 1000, depth: 500 });
    },
  };
}

const SEOUL = {
  id: 'kr-seoul',
  country: 'Hàn Quốc', name: 'Seoul', flag: '🇰🇷', continent: 'asia', leftHand: false,
  blurb: 'Cuối tháng Mười: cổng Quang Hóa, làng hanok Bắc Thôn, suối Thanh Khê và cầu phun nước trên sông Hán',
  kind: ['city', 'heritage', 'autumn'],
  season: 'autumn',
  road: { lanes: 4, laneWidth: 3.2, shoulder: 0.4, surface: 'asphalt', bend: 0.3, height: () => SE_ROAD, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#3c5458', mix: 0.55, waves: 0.3 },
  times: { sunset: 5, night: 4, day: 3, dawn: 1 },
  weather: { clear: 6, overcast: 2, rain: 0.8, storm: 0, snow: 0, fog: 0.6 },
  air: { tint: '#c4d0e0', mix: 0.08, near: 350, far: 2200 },
  life: [],
  traffic: {
    density: 0.75,
    mix: { sedan: 6, suv: 4, taxi: 2, van: 0.8, truck: 0.3, scooter: 0.6, bicycle: 0.4 },
    local: [
      { id: 'delivery', part: 'se_delivery', kmh: 40, share: 0.5, reason: 'Xe máy giao đồ ăn chạy khắp Seoul' },
      { id: 'citybus', part: 'se_bus', kmh: 36, share: 0.35, reason: 'Xe buýt tuyến trục màu xanh dương của Seoul' },
    ],
  },
  people: {
    density: 0.75,
    dress: ['áo khoác dạ mùa thu', 'hanbok thuê dạo cung điện', 'đồ công sở tối màu', 'áo phao mỏng'],
    activities: ['chụp ảnh lá bạch quả', 'mặc hanbok dạo cung', 'ngồi bên suối', 'ăn quà ở pojangmacha', 'cắm lều picnic bên sông Hán', 'đạp xe'],
  },
  signs: { style: 'vienna', name: '광화문', alt: 'Gwanghwamun · Seoul' },
  authentic: {
    ginkgoavenue: 'Hàng bạch quả vàng rực khắp Seoul cuối tháng Mười',
    gwanghwamun: 'Cổng Quang Hóa, cổng chính cung Cảnh Phúc, với cặp haetae',
    guards: 'Cờ nghi trượng và trống lớn của lễ đổi gác cung điện thời Joseon',
    palacewall: 'Tường đá lợp ngói của cung Cảnh Phúc dưới bạch quả và thông đỏ',
    mumbeds: 'Luống hoa cúc trưng bày mùa thu ở quảng trường Quang Hóa Môn',
    stonestair: 'Ngõ bậc đá dốc giữa tường nhà hanok và đèn đá ở Bắc Thôn',
    ginkgophoto: 'Chụp ảnh dưới tán bạch quả',
    dongsipjagak: 'Vọng lâu Đông Thập Tự ở góc đông nam cung Cảnh Phúc',
    hanoklane: 'Làng hanok Bắc Thôn, biển nhắc giữ yên lặng vì có người ở',
    teahouse: 'Trà thất truyền thống trong nhà hanok',
    persimmonyard: 'Cây hồng trĩu quả trong sân nhà cổ mùa thu',
    pottery: 'Xưởng gốm men ngọc Hàn Quốc',
    onggi: 'Chum onggi ủ tương trên nền jangdokdae',
    rooftops: 'Tầm nhìn mái ngói Bắc Thôn về núi Nam San',
    canalbridge: 'Cầu bộ hành bắc qua suối Thanh Khê (Cheonggyecheon)',
    steppingstones: 'Đá bước qua suối Thanh Khê',
    streamwillows: 'Liễu rủ và ghế đá dọc suối Thanh Khê',
    cascade: 'Thác nhỏ trên suối Thanh Khê',
    silvergrass: 'Cỏ lau bạc mùa thu bên suối, cây phong đỏ trên phố',
    neonstreet: 'Phố Minh Động chi chít biển hiệu chữ Hàn và lều hàng rong',
    pojang: 'Lều pojangmacha bán tteokbokki và chả cá',
    chestnutcart: 'Xe hạt dẻ nướng và bánh hotteok mùa lạnh',
    cathedral: 'Nhà thờ chính tòa Minh Động (1898)',
    namdaemun: 'Sùng Lễ Môn (Namdaemun), cổng thành phía nam',
    cosmos: 'Đồng hoa sao nhái (cosmos) nở mùa thu bên sông Hán',
    picnic: 'Lều và thảm picnic ở công viên sông Hán',
    banpo: 'Cầu Banpo phun nước cầu vồng (mùa phun đến hết tháng Mười)',
    bikedock: 'Trạm thuê xe đạp công cộng bên đường đạp xe sông Hán',
    hanboats: 'Du thuyền trên sông Hán',
    goldtower: 'Tòa nhà 63 mặt kính vàng bên kia sông',
    ramyeon: 'Ăn mì gói bên sông Hán',
    birds: 'Chim di trú trên sông Hán',
  },
  route: {
    length: 6000, limit: 45,
    zones: [{ from: 0, limit: 40 }, { from: 1200, limit: 30 }, { from: 2500, limit: 40 }, { from: 3500, limit: 30 }, { from: 4600, limit: 60 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'sejong', name: 'Đại lộ Quang Hóa Môn', terrain: sides(seCity), ground: SE_PLAZA, pavement: 3.6,
        plants: [
          { kind: 'se_ginkgo0', every: 13, d: [9.6, 9.8], onPavement: true, scale: [0.85, 1.05], clear: 0.2 },
          { kind: 'se_ginkgo1', every: 19, d: [15.5, 16], side: 'left', scale: [0.8, 1], clear: 1 },
          { kind: 'se_cosmos', per100: 26, d: [17.6, 26], side: 'left', scale: [0.8, 1.1] },
          { kind: 'se_hillfar', per100: 6, d: [55, 130], scale: [0.8, 1.3] },
        ],
      },
      {
        at: 1200, id: 'bukchon', name: 'Làng hanok Bắc Thôn', terrain: sides(seDown, seHill), ground: SE_BUKCHON, pavement: 2.6,
        plants: [
          { kind: 'se_ginkgo1', every: 31, d: [8.8, 9], onPavement: true, scale: [0.75, 0.95], clear: 0.2 },
          { kind: 'se_persimmon', per100: 4, d: [14, 46], scale: [0.7, 1] },
          { kind: 'se_pine', per100: 9, d: [22, 62], scale: [0.7, 1.1] },
          { kind: 'se_maple', per100: 4, d: [13, 40], scale: [0.6, 0.9] },
          { kind: 'se_hillfar', per100: 45, d: [60, 150], side: 'right', scale: [0.8, 1.4] },
          { kind: 'se_pinefar', per100: 22, d: [60, 150], side: 'right', scale: [0.8, 1.3] },
        ],
      },
      {
        at: 2500, id: 'cheonggye', name: 'Suối Thanh Khê', terrain: sides(seCanal, seCity), ground: SE_GROUND, pavement: 3.4,
        plants: [
          { kind: 'se_zelkova', every: 15, d: [9.6, 9.9], side: 'right', onPavement: true, scale: [0.65, 0.8], clear: 0.2 },
          { kind: 'se_ginkgo1', every: 22, d: [28, 30], side: 'left', scale: [0.8, 1], y: 'road' },
        ],
      },
      {
        at: 3500, id: 'myeongdong', name: 'Phố Minh Động', terrain: sides(seCity), ground: SE_GATE_LAWN, pavement: 3.6,
        plants: [{ kind: 'se_ginkgo1', every: 47, d: [9.8, 10], onPavement: true, scale: [0.7, 0.85], clear: 0.2 }],
      },
      {
        at: 4600, id: 'hangang', name: 'Bờ sông Hán', terrain: sides(seCity, seHan), ground: SE_PARK, pavement: 2.2,
        plants: [
          { kind: 'se_zelkova', per100: 4, d: [19, 27], side: 'right', scale: [0.7, 1] },
          { kind: 'se_silver', per100: 110, d: [26, 33], side: 'right', scale: [0.7, 1.1] },
          { kind: 'se_cosmos', per100: 30, d: [8.8, 13], side: 'right', scale: [0.8, 1.2] },
          { kind: 'se_ginkgo0', every: 14, d: [10, 11], side: 'left', scale: [0.8, 1] },
          { kind: 'se_hillfar', per100: 30, d: [14, 40], side: 'left', scale: [0.8, 1.3] },
        ],
      },
    ],
    events: [
      { at: 70, span: 90, kind: 'ginkgoavenue', name: 'Đại lộ bạch quả' },
      { at: 210, span: 180, kind: 'gwanghwamun', name: 'Cổng Quang Hóa', clear: [-50, -7], lead: 900 },
      { at: 380, span: 30, kind: 'guards', name: 'Cờ và trống canh cổng' },
      { at: 520, span: 200, kind: 'palacewall', name: 'Tường cung Cảnh Phúc', clear: [-40, -8], lead: 700, trail: 260 },
      { at: 760, span: 30, kind: 'mumbeds', name: 'Luống cúc mùa thu' },
      { at: 940, span: 20, kind: 'ginkgophoto', name: 'Chụp ảnh lá vàng', clear: [8, 14] },
      { at: 1120, span: 10, kind: 'dongsipjagak', name: 'Vọng lâu góc cung', clear: [-24, -8], lead: 800 },
      { at: 1290, span: 64, kind: 'hanoklane', name: 'Làng Bắc Thôn', clear: [7, 15] },
      { at: 1470, span: 12, kind: 'teahouse', name: 'Trà thất', clear: [-19, -7] },
      { at: 1650, span: 12, kind: 'stonestair', name: 'Ngõ bậc đá Bắc Thôn', clear: [7, 17] },
      { at: 1830, span: 24, kind: 'persimmonyard', name: 'Sân nhà cây hồng', clear: [7, 16] },
      { at: 2020, span: 10, kind: 'pottery', name: 'Xưởng gốm men ngọc', clear: [-17, -6] },
      { at: 2200, span: 16, kind: 'onggi', name: 'Chum tương onggi', clear: [7, 16] },
      { at: 2380, span: 50, kind: 'rooftops', name: 'Mái ngói và núi Nam San', clear: [-30, -8] },
      { at: 2600, span: 10, kind: 'canalbridge', name: 'Cầu qua suối Thanh Khê' },
      { at: 2740, span: 62, kind: 'steppingstones', name: 'Đá bước qua suối' },
      { at: 2930, span: 80, kind: 'streamwillows', name: 'Liễu rủ bên suối' },
      { at: 3100, span: 20, kind: 'cascade', name: 'Thác nhỏ' },
      { at: 3220, span: 120, kind: 'silvergrass', name: 'Lau bạc mùa thu' },
      { at: 3400, span: 10, kind: 'canalbridge', name: 'Cầu bộ hành' },
      { at: 3580, span: 72, kind: 'neonstreet', name: 'Phố Minh Động' },
      { at: 3740, span: 18, kind: 'pojang', name: 'Lều pojangmacha', clear: [6, 12] },
      { at: 3900, span: 8, kind: 'chestnutcart', name: 'Hạt dẻ nướng, bánh hotteok', clear: [6, 11] },
      { at: 4002, span: 76, kind: 'cathedral', name: 'Nhà thờ Minh Động', clear: [8, 50], lead: 700 },
      { at: 4230, span: 72, kind: 'neonstreet', name: 'Đèn phố đêm' },
      { at: 4392, span: 100, kind: 'namdaemun', name: 'Cổng Namdaemun', clear: [8, 52], lead: 900 },
      { at: 4700, span: 120, kind: 'cosmos', name: 'Đồng hoa sao nhái', clear: [7, 14] },
      { at: 4880, span: 48, kind: 'picnic', name: 'Picnic bên sông Hán', clear: [7, 22] },
      { at: 5150, span: 20, kind: 'banpo', name: 'Cầu Banpo phun nước', lead: 1300, trail: 300 },
      { at: 5300, span: 12, kind: 'bikedock', name: 'Trạm xe đạp công cộng', clear: [7, 12] },
      { at: 5420, span: 160, kind: 'hanboats', name: 'Thuyền trên sông Hán' },
      { at: 5580, span: 8, kind: 'ramyeon', name: 'Quán mì bên sông', clear: [7, 14] },
      { at: 5700, span: 200, kind: 'goldtower', name: 'Tòa nhà 63', lead: 1200, trail: 500 },
      { at: 5880, kind: 'birds', name: 'Chim bay trên sông', params: { d: 70, count: 22, height: 22, size: 0.9 } },
    ],
  },
  init: seoulInit,
};

/* ################################ KRABI: biển Andaman, mùa khô ################################ */
const KB_ROAD = 3.2;
const kbSea = coast({ from: 13, beach: 22, depth: 4.5 });
const kbInland = hills({ amp: 7, from: 30, reach: 120, scale: 160, rise: 3 });
const kbFlat = flat({ drop: 0.2, rough: 0.4 });
// mangrove flats: tidal water creeping in on both sides
const kbTidal = (s, a, ry, level) => (a < 11 ? ry - 0.25 - 0.3 * smooth(8, 11, a) : lerp(ry - 0.55, level - 0.45 + 0.35 * fbm(s / 23, a / 17), smooth(11, 16, a)));
const kbMix = (fa, fb, at, over = 160) => (s, a, ry, level, side) => lerp(fa(s, a, ry, level, side), fb(s, a, ry, level, side), smooth(at - over / 2, at + over / 2, s));
const kbLeft = (s, a, ry, level, side) => {
  if (s < 2400) return kbMix(kbSea, kbInland, 1340)(s, a, ry, level, side);
  if (s < 3700) return kbMix(kbInland, kbTidal, 2500)(s, a, ry, level, side);
  return kbMix(kbTidal, kbSea, 3720)(s, a, ry, level, side);
};
const kbRight = (s, a, ry, level, side) => (s < 2400 ? kbInland(s, a, ry, level, side) : s < 3700 ? kbMix(kbInland, kbTidal, 2500)(s, a, ry, level, side) : kbMix(kbTidal, kbFlat, 3700)(s, a, ry, level, side));
const kbTerrain = sides(kbLeft, kbRight);
const kbShoreTone = { pave: ['sand', [1.05, 1.0, 0.9]], verge: ['meadow', [0.8, 0.95, 0.5]], land: ['meadow', [0.66, 0.92, 0.45]], shore: ['sand', [1.2, 1.12, 0.94]] };
const KB_BEACH = { ...kbShoreTone, at: (s, d) => (d < -10.5 ? ['sand', [1.3, 1.24, 1.08]] : null) };
const KB_EARTH = { pave: ['soil', [1.1, 0.75, 0.5]], verge: ['meadow', [0.78, 0.95, 0.48]], land: ['meadow', [0.6, 0.86, 0.42]], shore: ['soil', [0.6, 0.52, 0.42]] };
const KB_MUD = { pave: ['soil', [0.9, 0.78, 0.6]], verge: ['meadow', [0.7, 0.88, 0.44]], land: ['soil', [0.56, 0.5, 0.4]], shore: ['soil', [0.62, 0.55, 0.42]] };
const KB_TOWN = { pave: ['paving', [0.9, 0.84, 0.74]], verge: ['paving', [0.82, 0.76, 0.66]], land: ['meadow', [0.68, 0.9, 0.46]], shore: ['sand', [1.2, 1.12, 0.94]], at: (s, d) => (d < -10.5 ? ['sand', [1.3, 1.24, 1.08]] : null) };
const KB_RIBBONS = ['fabric#e8202a', 'fabric#f4c81e', 'fabric#1e9a48', 'fabric#e858a8', 'fabric#2a6ad8'];

// longtail boat: a slim wooden hull with a soaring prow wrapped in coloured cloth, engine on a long shaft
function kbLongtail(b, rnd, { canopy = '#3a6a9a', crew = true } = {}) {
  b.hull(0, 0, 0, 9, 1.9, 0.7, 'wood#8a5228', { sheer: 0.6, rim: 'paint#d8a43a', deck: 'wood#b88a58' });
  const prow = [V(3.9, 0.8, 0), V(4.7, 1.3, 0), V(5.2, 2.1, 0), V(5.35, 2.85, 0)];
  tube(b, prow, 0.17, 0.08, 'wood#9a6030', 7);
  for (let i = 0; i < 9; i++) {
    const c = KB_RIBBONS[i % 5], p = prow[1].clone().lerp(prow[2], rnd()), z = (rnd() - 0.5) * 0.4;
    b.tri(p, p.clone().add(V(-0.2 - rnd() * 0.35, -0.7 - rnd() * 0.5, z)), p.clone().add(V(0.14, -0.55 - rnd() * 0.3, z * 1.4)), c);
    b.tri(p, p.clone().add(V(0.14, -0.55 - rnd() * 0.3, z * 1.4)), p.clone().add(V(-0.2 - rnd() * 0.35, -0.7 - rnd() * 0.5, z)), c);
  }
  for (let i = 0; i < 5; i++) { const y = 1.55 + i * 0.09; b.lathe(5.0 + i * 0.05, y, 0, [[0.14, 0], [0.14, 0.07]], KB_RIBBONS[i], { seg: 9 }); }
  if (canopy) {
    for (const x of [-2.2, 0.8]) for (const z of [-0.72, 0.72]) b.beam(V(x, 0.6, z), V(x, 2.15, z), 0.06, 'wood#6a4a30');
    b.gable(-0.7, 2.15, 0, 3.5, 1.75, 0.28, `fabric${canopy}`, { over: 0.14, ridge: false });
  }
  // the truck engine on its pivot, the long shaft and propeller trailing aft
  b.box(-4.0, 0.95, -0.34, -3.1, 1.45, 0.34, 'metal#3a3c40');
  b.cyl(-3.55, 1.45, 0, 0.1, 0.08, 0.3, 'metal#8a8e94', { seg: 6 });
  b.beam(V(-3.9, 1.15, 0), V(-6.9, 0.05, 0), 0.07, 'metal#6a6e74');
  b.beam(V(-3.2, 1.25, 0), V(-2.3, 1.55, 0.1), 0.04, 'metal#6a6e74');
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; card(b, V(-6.9, 0.05, 0), V(-6.95, 0.05 + Math.cos(a) * 0.22, Math.sin(a) * 0.22), V(-6.95, 0.05 + Math.cos(a + 0.8) * 0.18, Math.sin(a + 0.8) * 0.18), 'metal#c8a860', V(-1, 0, 0)); }
  if (crew) person(b, rnd, -2.5, 0.62, 0, { pose: 'stand', hat: 'cone', hatColor: '#c8b47a', arms: 'hold', k: 0.92 }, Math.PI / 2);
}
function kbRubber(b, rnd, { far = false } = {}) {
  const h = 9 + rnd() * 1.5, lean = (rnd() - 0.5) * 0.5;
  limb(b, V(0, -0.2, 0), V(lean * 0.4, h * 0.62, 0), 0.16, 0.11, 'bark#b8ac98', far ? 4 : 7);
  limb(b, V(lean * 0.4, h * 0.62, 0), V(lean, h, 0.1), 0.11, 0.04, 'bark#a89c8a', 4);
  if (!far) {
    // the spiral tapping cut and the cup that catches the latex
    b.beam(V(-0.16, 1.45, 0.05), V(0.1, 1.2, 0.13), 0.035, 'paint#f4ecd8');
    b.beam(V(0.02, 1.22, 0.15), V(0.02, 1.08, 0.18), 0.02, 'metal#8a8e94');
    b.cyl(0.02, 0.95, 0.2, 0.07, 0.09, 0.12, 'paint#2a2024', { seg: 8 });
    b.cyl(0.02, 1.07, 0.2, 0.082, 0.082, 0.005, 'paint#f8f4ea', { seg: 8 });
  }
  for (let i = 0; i < (far ? 3 : 5); i++) {
    const a = i * 2.2 + rnd(), c = V(lean + Math.cos(a) * 1.1, h * (0.72 + i * 0.07), Math.sin(a) * 1.1);
    if (!far) limb(b, V(lean * 0.6, c.y - 1, 0), c, 0.05, 0.02, 'bark#a89c8a', 4);
    leaves(b, rnd, c.x, c.y, c.z, 1.35, 0.8, 1.35, far ? 9 : 32, far ? 0.95 : 0.42, ['leaf#8ab03a', 'leaf#5a8a2c', 'leaf#3c6424']);
  }
}
function kbMangrove(b, rnd, { far = false } = {}) {
  const n = far ? 4 : 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.5, out = 0.8 + rnd() * 1.1, top = V(0, 0.8 + rnd() * 1.1, 0);
    tube(b, [top, V(Math.cos(a) * out * 0.6, top.y * 0.9, Math.sin(a) * out * 0.6), V(Math.cos(a) * out, -0.6, Math.sin(a) * out)], 0.07, 0.035, 'bark#7a6450', far ? 3 : 5);
  }
  limb(b, V(0, 0.7, 0), V(0.2, 3.0, 0.1), 0.14, 0.08, 'bark#7a6450', far ? 4 : 6);
  for (let i = 0; i < (far ? 3 : 5); i++) {
    const a = i * 1.9 + rnd(), c = V(Math.cos(a) * (i ? 1.3 : 0), 2.9 + rnd() * 1.3, Math.sin(a) * (i ? 1.3 : 0));
    leaves(b, rnd, c.x, c.y, c.z, 1.6, 0.95, 1.6, far ? 10 : 70, far ? 0.8 : 0.28, ['leaf#5e8a34', 'leaf#3c6826', 'leaf#27481c']);
  }
}
// casuarina: the feathery she-oak that fringes southern Thai beaches
function kbCasuarina(b, rnd, { far = false } = {}) {
  const h = 9.5;
  limb(b, V(0, -0.2, 0), V(0.3, h * 0.7, 0), 0.24, 0.1, 'bark#8a7a68', far ? 4 : 7);
  limb(b, V(0.3, h * 0.7, 0), V(0.2, h, 0), 0.1, 0.02, 'bark#8a7a68', 4);
  for (let i = 0; i < (far ? 6 : 16); i++) {
    const t = i / (far ? 6 : 16), a = i * 2.4, r = (1 - t) * 2.1 + 0.5;
    const c = V(0.25 + Math.cos(a) * r, h * (0.34 + t * 0.66), Math.sin(a) * r);
    if (!far) limb(b, V(0.25, c.y + 0.2, 0), c, 0.045, 0.01, 'bark#8a7a68', 3);
    leaves(b, rnd, c.x, c.y, c.z, 0.9, 0.55, 0.9, far ? 7 : 40, far ? 0.6 : 0.36, ['leaf#8a9c5a', 'leaf#687c42', 'leaf#4a5c30'], { droop: 0.8 });
  }
}
// soft washes of colour down a sheer face
function paintFace(geometry, tones) {
  const pos = geometry.attributes.position, col = geometry.attributes.color, surf = geometry.attributes.surf, list = tones.map((c) => new THREE.Color(c)), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    if (Math.floor(surf.getX(i) + 0.5) !== ROCK_LAYER) continue;
    const x = pos.getX(i), y = pos.getY(i);
    const k = clamp01(0.5 + 1.3 * fbm(x * 0.21 + 0.6 * fbm(x * 0.09, y * 0.1), y * 0.045) + 0.45 * fbm(x * 0.55, y * 0.2)) * (list.length - 1), j = Math.min(list.length - 2, k | 0);
    c.copy(list[j]).lerp(list[j + 1], k - j);
    col.setXYZ(i, c.r, c.g, c.b);
  }
}
// the climbing face at the foot of the tower: ochre and grey limestone in ribs and overhangs
function kbFace(b, rnd) {
  const nx = 40, ny = 46, W = 26, H = 30;
  const grid = [];
  for (let i = 0; i <= nx; i++) {
    const col = [];
    for (let j = 0; j <= ny; j++) {
      const u = i / nx, t = j / ny, x = -W / 2 + W * u, edge = Math.sin(Math.PI * u);
      const y = -1.5 + (H * (0.62 + 0.38 * Math.pow(Math.max(0, edge), 0.6)) * (1 + 0.2 * fbm(u * 6, 3)) + 1.5) * t;
      const z = -7 * (1 - Math.pow(Math.max(0, edge), 0.35)) + 2.4 * (ridged(u * 6, t * 1.4) - 0.5) + 1.4 * fbm(u * 13, t * 9) + 1.1 * fbm(u * 5, t * 3) - 3.5 * Math.pow(t, 5);
      col.push(V(x + 0.6 * fbm(u * 9, t * 8), y, z - 0.6));
    }
    grid.push(col);
  }
  const at = (i, j) => grid[Math.max(0, Math.min(nx, i))][Math.max(0, Math.min(ny, j))];
  const nrm = grid.map((col, i) => col.map((_, j) => V().crossVectors(V().subVectors(at(i + 1, j), at(i - 1, j)), V().subVectors(at(i, j + 1), at(i, j - 1))).normalize()));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const uv = (a, c) => [a * W / nx / 4, at(a, c).y / 4];
    b.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), 'rock#c4a884', [uv(i, j), uv(i + 1, j), uv(i + 1, j + 1)], [nrm[i][j], nrm[i + 1][j], nrm[i + 1][j + 1]]);
    b.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), 'rock#c4a884', [uv(i, j), uv(i + 1, j + 1), uv(i, j + 1)], [nrm[i][j], nrm[i + 1][j + 1], nrm[i][j + 1]]);
  }
  // shrubs rooted in the cracks and along the lip
  for (let k = 0; k < 230; k++) {
    const i = (rnd() * nx) | 0, j = k < 160 ? ny - ((rnd() * 5) | 0) : (rnd() * ny * 0.8 + ny * 0.2) | 0, p = at(i, j), n = nrm[i][Math.min(ny, j)];
    const q = 0.3 + rnd() * (k < 160 ? 0.65 : 0.35);
    scrub(b, rnd, p.x + n.x * q * 0.35, p.y, p.z + n.z * q * 0.35, q, SCRUB[k % 3]);
  }
}
// a village house on stilts: plank walls and a painted corrugated roof
function kbStiltHouse(b, rnd, v) {
  const w = [6.5, 5.2, 8][v], d = 4.6, roof = ['#3a7a9a', '#b4502c', '#6a8a5a'][v];
  for (const x of [-w / 2 + 0.2, -w / 6, w / 6, w / 2 - 0.2]) for (const z of [-d / 2 + 0.2, d / 2 - 0.2]) b.beam(V(x, -3, z), V(x + (rnd() - 0.5) * 0.3, 1.4, z), 0.16, 'wood#6a5440');
  b.box(-w / 2 - 0.7, 1.4, -d / 2 - 0.2, w / 2 + 0.7, 1.56, d / 2 + 1.3, 'wood#9a7c58', { bottom: true });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 1.56, z: d / 2, floors: 1, fh: 2.5, bays: 3, wall: `wood${pick(rnd, ['#c8b898', '#8ab4ac', '#d8c8a0', '#a8c0d0'])}`, win: 'shutters#2a6a8a', ww: 0.55, wh: 0.45, door: 1, doorFill: 'door#3a5a6a', frame: 'wood#e8e0cc', cornice: false });
  sidesAndBack(b, w, d, 2.5, 'wood#b4a488', { y0: 1.56, deep: 0 });
  b.gable(0, 4.06, 0, w, d, 1.2, { l: 'metal', c: roof, rough: 0.5 }, { over: 0.55, wall: 'wood#b4a488' });
  if (rnd() < 0.7) { b.beam(V(-w / 2, 2.5, d / 2 + 1.2), V(w / 2, 2.5, d / 2 + 1.2), 0.04, 'wood#6a5440'); for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6) b.quad(V(x, 1.9, d / 2 + 1.2), V(x + 0.4, 1.9, d / 2 + 1.2), V(x + 0.4, 2.5, d / 2 + 1.2), V(x, 2.5, d / 2 + 1.2), `fabric${pick(rnd, ['#e8e4dc', '#c8483a', '#3a6a9a', '#e4b84a', '#7a3a6a'])}`, { double: true }); }
}
function kbMosque(b) {
  b.box(-6, -3, -4.5, 6, 1.6, 4.5, 'concrete#c8c2b4');
  b.facade({ x0: -5, x1: 5, y0: 1.6, z: 3.5, floors: 1, fh: 3.6, bays: 5, wall: { l: 'plaster', c: '#f4f0e4', glow: 0.2 }, win: 'archwindow', ww: 0.6, wh: 0.75, frame: 'paint#1e8a68' });
  sidesAndBack(b, 10, 7, 3.6, 'plaster#f4f0e4', { y0: 1.6, deep: 0 });
  b.box(-5.3, 5.2, -3.8, 5.3, 5.6, 3.8, 'paint#1e8a68', { bottom: true });
  b.cyl(0, 5.6, 0, 2.2, 2.2, 0.9, 'plaster#f4f0e4', { seg: 16 });
  b.lathe(0, 6.5, 0, [[2.25, 0], [2.6, 0.9], [2.35, 1.9], [1.4, 2.8], [0.4, 3.4], [0.02, 3.9]], { l: 'metal', c: '#e8c04a', glow: 0.5 }, { seg: 20 });
  b.cyl(0, 10.4, 0, 0.06, 0.02, 1.2, 'metal#d8b040', { seg: 5 });
  for (const s of [-1, 1]) {
    b.cyl(s * 5.4, 1.6, 3.6, 0.5, 0.45, 7.2, 'plaster#f4f0e4', { seg: 10 });
    b.cyl(s * 5.4, 8.8, 3.6, 0.75, 0.75, 0.3, 'paint#1e8a68', { seg: 10 });
    b.lathe(s * 5.4, 9.1, 3.6, [[0.5, 0], [0.62, 0.4], [0.3, 0.9], [0.02, 1.4]], { l: 'metal', c: '#e8c04a' }, { seg: 12 });
  }
}
// one gable tier of a Thai temple roof with the slender chofa finials at its ends
function kbTier(b, y, w, d, rise, zc = 0) {
  b.gable(0, y, zc, w, d, rise, 'tile#e0701c', { along: 'z', over: 0.2, wall: 'metal#d8a830' });
  b.gable(0, y - 0.02, zc, w - 1.2, d + 0.5, rise * 0.86, 'tile#1e7a4a', { along: 'z', over: -0.25, wall: null, ridge: false });
  for (const s of [-1, 1]) {
    const z = zc + s * (d / 2 + 0.25);
    for (const x of [-1, 1]) b.beam(V(x * (w / 2 + 0.2), y - 0.05, z), V(0, y + rise + 0.05, z), 0.24, { l: 'metal', c: '#f0c040', glow: 0.5 });
    tube(b, [V(0, y + rise, z), V(0, y + rise + 0.55, z + s * 0.25), V(0, y + rise + 1.15, z + s * 0.12), V(0, y + rise + 1.6, z - s * 0.14)], 0.14, 0.02, { l: 'metal', c: '#f0c040', glow: 0.5 }, 6);
    for (const x of [-1, 1]) tube(b, [V(x * (w / 2 + 0.2), y, z), V(x * (w / 2 + 0.62), y + 0.18, z), V(x * (w / 2 + 0.7), y + 0.62, z)], 0.11, 0.02, { l: 'metal', c: '#f0c040' }, 5);
  }
}
function kbWat(b) {
  const white = { l: 'plaster', c: '#f6f2e8', glow: 0.3 }, gold = { l: 'metal', c: '#f0c040', glow: 0.45 };
  b.box(-6.6, -1.5, -10, 6.6, 0.5, 10, 'stone#d8d2c2').box(-5.8, 0.5, -9, 5.8, 1.1, 9, 'stone#e4dece');
  b.box(-4, 1.1, -7, 4, 5.4, 7, white);
  for (const s of [-1, 1]) for (let z = -5; z <= 5; z += 2.5) b.at(s * 4.02, 0, z, (s * Math.PI) / 2, () => {
    b.quad(V(-0.45, 2.1, 0), V(0.45, 2.1, 0), V(0.45, 4.1, 0), V(-0.45, 4.1, 0), { l: 'shutters', c: '#a8241a', glow: 0.3 });
    b.tri(V(-0.7, 4.15, 0.04), V(0.7, 4.15, 0.04), V(0, 5.1, 0.04), gold);
    for (const x of [-0.55, 0.55]) b.box(x - 0.08, 1.9, -0.02, x + 0.08, 4.15, 0.08, gold);
  });
  for (const s of [-1, 1]) {
    for (const x of [-3.6, -1.3, 1.3, 3.6]) { b.cyl(x, 1.1, s * 8.4, 0.24, 0.2, 4.3, white, { seg: 10 }); b.cyl(x, 5.3, s * 8.4, 0.34, 0.34, 0.24, gold, { seg: 10 }); }
    b.at(0, 0, s * 7.02, s > 0 ? 0 : Math.PI, () => {
      b.quad(V(-0.8, 1.1, 0), V(0.8, 1.1, 0), V(0.8, 3.9, 0), V(-0.8, 3.9, 0), 'door#a8241a');
      b.tri(V(-1.2, 3.95, 0.05), V(1.2, 3.95, 0.05), V(0, 5.3, 0.05), gold);
    });
  }
  kbTier(b, 5.4, 10.4, 17.6, 2.6);
  kbTier(b, 6.7, 8.6, 14, 3.0);
  kbTier(b, 8.2, 6.6, 10, 2.9);
  // the golden chedi beside the hall
  b.box(7.4, -1.5, -3, 12.6, 1.0, 3, 'stone#d8d2c2');
  b.lathe(10, 1.0, 0, [[2.3, 0], [2.3, 0.5], [1.9, 0.55], [1.9, 1.1], [1.55, 1.2], [1.55, 1.7], [1.35, 1.8], [1.5, 2.7], [1.0, 3.9], [0.5, 4.5], [0.42, 5.0], [0.55, 5.1], [0.2, 6.0], [0.16, 6.9], [0.03, 8.4]], gold, { seg: 18 });
}
// the spirit house every home and business keeps
function kbSpiritHouse(b, rnd) {
  b.cyl(0, -0.3, 0, 0.16, 0.14, 1.45, 'stone#e8e2d2', { seg: 10 });
  b.box(-0.6, 1.15, -0.5, 0.6, 1.25, 0.5, 'stone#f0ead8', { bottom: true });
  b.box(-0.34, 1.25, -0.3, 0.34, 1.75, 0.18, 'plaster#f4ecd8');
  b.quad(V(-0.12, 1.25, 0.185), V(0.12, 1.25, 0.185), V(0.12, 1.62, 0.185), V(-0.12, 1.62, 0.185), { l: 'metal', c: '#f0c040', glow: 0.4 });
  b.at(0, 0, -0.06, 0, () => { kbTierSmall(b, 1.75, 0.95, 0.72, 0.36); kbTierSmall(b, 2.0, 0.66, 0.54, 0.34); });
  for (let i = 0; i < 22; i++) { const u = i / 21, x = -0.55 + 1.1 * u, y = 1.14 - 0.22 * Math.sin(u * Math.PI); ball(b, x, y, 0.53, 0.05, i % 4 === 0 ? 'fabric#f4f0e4' : 'fabric#f49a1c', { seg: 5, steps: 3 }); }
  for (let i = 0; i < 3; i++) b.cyl(-0.25 + i * 0.25, 1.25, 0.34, 0.05, 0.05, 0.14, ['glass#d8301a', 'paint#f4c81e', 'glass#d8301a'][i], { seg: 7 });
}
function kbTierSmall(b, y, w, d, rise) {
  b.gable(0, y, 0, w, d, rise, 'tile#e0701c', { along: 'z', over: 0.05, wall: 'metal#d8a830' });
  for (const s of [-1, 1]) tube(b, [V(0, y + rise, s * (d / 2 + 0.05)), V(0, y + rise + 0.16, s * (d / 2 + 0.14)), V(0, y + rise + 0.34, s * (d / 2 + 0.04))], 0.035, 0.008, 'metal#f0c040', 5);
}
// the golden seated Buddha and stupa that crown the hill temple
function kbSummit(b) {
  const gold = { l: 'metal', c: '#f4c848', glow: 0.55 };
  b.box(-7, -3, -7, 7, 0, 7, 'stone#d8d2c2');
  rail(b, -7, 7, 7, { mat: 'metal#c8a040', gap: 1.6 });
  b.box(-3.2, 0, -2.4, 3.2, 0.9, 2.4, gold);
  ball(b, 0, 1.6, 0.2, 2.6, gold, { seg: 14, steps: 8, sy: 0.34 });
  limb(b, V(0, 1.7, -0.3), V(0, 4.1, -0.4), 1.25, 1.05, gold, 12);
  limb(b, V(0, 4.1, -0.4), V(0, 4.8, -0.4), 1.05, 0.34, gold, 12);
  for (const s of [-1, 1]) tube(b, [V(s * 1.25, 4.0, -0.4), V(s * 1.5, 2.7, 0.1), V(s * 0.3, 2.05, 1.1)], 0.34, 0.22, gold, 8);
  ball(b, 0, 5.45, -0.35, 0.72, gold, { seg: 14, steps: 9, sy: 1.12 });
  ball(b, 0, 6.15, -0.4, 0.4, gold, { seg: 10, steps: 6 });
  b.lathe(0, 6.45, -0.4, [[0.2, 0], [0.14, 0.3], [0.02, 1.0]], gold, { seg: 8 });
  b.lathe(5, 0, -3, [[1.4, 0], [1.4, 0.4], [1.0, 0.5], [1.15, 1.4], [0.6, 2.4], [0.3, 2.8], [0.36, 2.9], [0.12, 3.8], [0.02, 5.2]], gold, { seg: 14 });
}
function kbSala(b, rnd, { cloth = true } = {}) {
  for (const [x, z] of [[-2, -1.5], [2, -1.5], [-2, 1.5], [2, 1.5]]) b.cyl(x, -0.3, z, 0.11, 0.1, 2.9, 'wood#8a5c34', { seg: 8 });
  b.box(-2.2, 0.35, -1.7, 2.2, 0.5, 1.7, 'wood#a47448', { bottom: true });
  b.hip(0, 2.55, 0, 4.2, 3.2, 1.4, 'thatch#c8a86a', { over: 0.55, lift: 0, sag: 0.05 });
  if (cloth) for (const x of [-1.9, 1.9]) b.quad(V(x, 0.6, -1.5), V(x, 0.6, 0.6), V(x, 2.4, -1.4), V(x, 2.4, -1.5), 'fabric#e8e0d0', { double: true });
  b.box(-1.7, 0.5, -1.2, -0.2, 0.62, 0.9, 'fabric#2a7a8a').box(0.3, 0.5, -1.2, 1.8, 0.62, 0.9, 'fabric#c8582c');
  for (const x of [-0.95, 1.05]) b.box(x - 0.3, 0.62, -1.15, x + 0.3, 0.76, -0.75, 'fabric#f4f0e4').box(x - 0.25, 0.62, 0.45, x + 0.25, 0.68, 0.85, 'fabric#e8dcc0');
}

const KRABI_ROCK = ['#a8bccc', '#c8dae6', '#e2eef6'];
const KRABI_PRINTS = (h) => ({
  massage: [[-6, 20, -(h + 13), -(h + 2)]], rubberyard: [[-7, 7, h + 2, h + 14]], watgate: [[-22, 22, -(h + 38), -(h + 2)]],
  pineapplefield: [[-2, 56, -16, -8], [-2, 56, 8, 16]], boardwalk: [[-4, 52, -18, -12]], stiltvillage: [[-40, 56, -100, -44]],
  climbers: [[-14, 14, h + 3, h + 20]], hillshrine: [[-70, 70, h + 60, h + 200]], market: [[-8, 40, h + 1, h + 7]],
});

async function krabiInit(assets, kit) {
  await prewarm(kit, [['monkey', {}, 1]]);
  const board = boardMaker(kit);
  const P = partsFor(kit, 'kb'), stone = karstMaterial(kit);
  const stallNames = [
    board(['ผัดไทย', 'PAD THAI'], { w: 2.2, h: 0.62, bg: '#a81c14' }),
    board(['โรตี', 'ROTI'], { w: 2.2, h: 0.62, bg: '#14505a' }),
    board(['ส้มตำ', 'SOM TAM'], { w: 2.2, h: 0.62, bg: '#2a6a1c' }),
    board(['ข้าวเหนียวมะม่วง', 'MANGO STICKY RICE'], { w: 2.2, h: 0.62, bg: '#c8861a', fg: '#2a1404' }),
    board(['น้ำมะพร้าว', 'COCONUT'], { w: 2.2, h: 0.62, bg: '#1c5a30' }),
    board(['ซีฟู้ด', 'SEAFOOD BBQ'], { w: 2.2, h: 0.62, bg: '#14355a' }),
  ];
  const names = {
    boats: board(['เรือหางยาว', 'LONGTAIL BOAT'], { w: 2.4, h: 0.8, bg: '#f4ecd8', fg: '#14355a', lit: 0.2 }),
    massage: board(['นวดแผนไทย', 'THAI MASSAGE'], { w: 2.4, h: 0.7, bg: '#3a2414' }),
    beach: board(['อ่าวนาง', 'Ao Nang Beach'], { w: 3, h: 0.9, bg: '#14503a', fg: '#ffffff', lit: 0.3 }),
    market: board(['ตลาดนัดกลางคืน', 'NIGHT MARKET'], { w: 4.6, h: 1.0, bg: '#7a1456', fg: '#ffe6a8', lit: 0.9 }),
    mangrove: board(['ป่าชายเลน', 'Mangrove Forest'], { w: 2.6, h: 0.8, bg: '#4a3214', fg: '#f4ecd8', lit: 0.2 }),
    climb: board(['ไร่เลย์', 'ROCK CLIMBING'], { w: 2.4, h: 0.8, bg: '#2a2c30', fg: '#ffffff', lit: 0.2 }),
    monkey: board(['ระวังลิง', 'BEWARE OF MONKEYS'], { w: 2.0, h: 0.8, bg: '#f4c81e', fg: '#14100a', lit: 0.15 }),
  };

  for (let v = 0; v < 2; v++) P.forest(`coco${v}`, { species: 'palm', h: 10.2 - v * 1.6 });
  P.forest('casuarina', { species: 'casuarina', h: 10 });
  P.lod('rubber', (b, far) => kbRubber(b, kit.rng(505), { far }));
  P.add('rubberfar', (b) => kbRubber(b, kit.rng(515), { far: true }), { castShadow: false });
  P.forest('mangrove', { species: 'mangrove', h: 4.5, w: 1.1 });
  P.forest('mangrovefar', { species: 'mangrove', h: 5, lod: 1.8 });
  P.forest('jungle', { species: 'camphor', h: 10, w: 1.05 });
  P.forest('junglefar', { species: 'camphor', h: 9.5, lod: 1.8 });
  P.forest('banana', { species: 'banana', h: 3.3 });
  P.small('pineapple', (b) => {
    const r = kit.rng(511);
    for (let i = 0; i < 24; i++) { const a = i * 2.4, k = 0.35 + r() * 0.3; card(b, V(0, 0.1, 0), V(Math.cos(a + 0.2) * 0.1, 0.16, Math.sin(a + 0.2) * 0.1), V(Math.cos(a) * k, 0.2 + r() * 0.35, Math.sin(a) * k), pick(r, ['leaf#8aa84a', 'leaf#6a8a3a', 'leaf#9aa85a']), V(0, 1, 0)); }
    ball(b, 0, 0.45, 0, 0.12, 'paint#e8a020', { seg: 8, steps: 5, sy: 1.35 });
    for (let i = 0; i < 7; i++) { const a = i * 0.9; card(b, V(0, 0.58, 0), V(Math.cos(a) * 0.04, 0.6, Math.sin(a) * 0.04), V(Math.cos(a) * 0.1, 0.76, Math.sin(a) * 0.1), 'leaf#6a8a3a', V(0, 1, 0)); }
  });
  P.tuft('grass', { clump: 'grass_a', h: 0.4, w: 0.75 });
  P.forest('fern', { species: 'bush', h: 1.1, w: 1.05, tint: '#c4e6a8' });
  P.forest('bougain', { species: 'azalea', group: 'pink', h: 1.4, w: 1.25 });
  for (let v = 0; v < 2; v++) {
    // limestone towers for the bay: tall, sheer and forested on top
    const big = [{ r: 30, h: 92 }, { r: 46, h: 68 }][v];
    P.lod(`karst${v}`, (b, far) => karst(b, kit.rng(520 + v), { ...big, seg: far ? 14 : 30, rings: far ? 9 : 18, clumps: far ? 90 : 250, crowns: far ? 0 : 22, blunt: 0.36, lean: v ? 0.06 : 0.16, tuft: far ? 2.1 : 1.3 }), { castShadow: false });
    paintStone(P.parts[`kb_karst${v}`].geometry, KRABI_ROCK); paintStone(P.parts[`kb_karst${v}`].lod, KRABI_ROCK);
    P.parts[`kb_karst${v}`].material = stone;
  }
  P.lod('cliff', (b, far) => karst(b, kit.rng(523), { r: 26, h: 64, seg: far ? 18 : 40, rings: far ? 11 : 22, clumps: far ? 110 : 380, crowns: far ? 0 : 26, blunt: 0.3, lean: 0.04, tuft: far ? 1.9 : 1.05 }));
  paintStone(P.parts.kb_cliff.geometry, KRABI_ROCK); paintStone(P.parts.kb_cliff.lod, KRABI_ROCK);
  P.parts.kb_cliff.material = stone;
  P.add('boat', (b) => kbLongtail(b, kit.rng(530), {}));
  P.add('boat2', (b) => kbLongtail(b, kit.rng(531), { canopy: '#c8582c' }));
  P.add('beached', (b) => kbLongtail(b, kit.rng(532), { canopy: null, crew: false }));
  P.add('squid', (b) => {
    const r = kit.rng(533);
    b.hull(0, 0, 0, 12, 3.4, 1.1, 'paint#2a5a8a', { sheer: 0.9, rim: 'paint#e8e4d8', deck: 'wood#8a6a48' });
    b.box(-4.5, 1.2, -1.2, -1.8, 3, 1.2, 'paint#e4e0d4');
    for (const x of [-1, 2, 4.5]) b.beam(V(x, 1, 0), V(x, 3.6, 0), 0.08, 'metal#8a8e94');
    for (const z of [-2.6, 2.6]) { b.beam(V(-1, 3.0, 0), V(-1, 2.9, z), 0.05, 'metal#8a8e94').beam(V(4.5, 3.0, 0), V(4.5, 2.9, z), 0.05, 'metal#8a8e94').beam(V(-1, 2.9, z), V(4.5, 2.9, z), 0.05, 'metal#8a8e94'); for (let x = -0.8; x <= 4.4; x += 0.65) ball(b, x, 2.72, z, 0.17, { l: 'paint', c: '#8affb0', glow: 4 }, { seg: 6, steps: 3 }); }
    person(b, r, 1, 1.15, 0, { pose: 'sit' }, 1);
  });
  for (let v = 0; v < 3; v++) P.add(`stilt${v}`, (b) => kbStiltHouse(b, kit.rng(540 + v), v));
  P.add('mosque', (b) => kbMosque(b));
  P.add('wat', (b) => kbWat(b));
  P.add('spirit', (b) => kbSpiritHouse(b, kit.rng(545)));
  P.add('summit', (b) => kbSummit(b));
  P.add('sala', (b) => kbSala(b, kit.rng(546)));
  P.add('pole', (b) => {
    b.box(-0.14, -0.3, -0.14, 0.14, 9, 0.14, 'concrete#c8c4bc');
    b.box(-0.7, 8.5, -0.06, 0.7, 8.64, 0.06, 'metal#6a6e74');
    b.beam(V(0, 6.8, 0), V(0, 7.1, 1.3), 0.06, 'metal#8a8e94');
    b.box(-0.12, 7.0, 1.15, 0.12, 7.16, 1.55, { l: 'glass', c: '#fff0c8', glow: 2.4 });
  });
  // the open-fronted shophouses of a Thai town: each its own colour, roof and trade
  [['#e8d8b4', '#3a7a6a', '#9a9ea0', '#8a3a2a', 5, 3], ['#b8d4d0', '#a85a2a', '#a85038', '#2a5a6a', 1, 2], ['#e8c4b0', '#2a5a8a', '#4a7a9a', '#c8861a', 3, 4]].forEach(([wall, shut, roof, awn, sign, bays], v) => P.add(`shop${v}`, (b) => {
    b.box(-4.5, -1.5, -4.5, 4.5, 0.15, 4.6, 'stone#a8a090');
    shopfront(b, -4.5, 4.5, 0.15, 4.5, 3.3, { bays: v === 1 ? 2 : 3, wall: `plaster${wall}`, frame: 'wood#3a2a1c', seed: v });
    b.facade({ x0: -4.5, x1: 4.5, y0: 3.45, z: 4.5, floors: v === 2 ? 2 : 1, fh: v === 2 ? 2.7 : 3, bays, wall: `plaster${wall}`, win: 'shutters' + shut, ww: 0.66, wh: 0.66, frame: 'wood#e8e0cc' });
    const top = v === 2 ? 8.85 : 6.45;
    sidesAndBack(b, 9, 9, top - 0.15, `plaster${wall}`, { y0: 0.15 });
    b.quad(V(-4.6, 3.0, 6.2), V(4.6, 3.0, 6.2), V(4.6, 3.5, 4.5), V(-4.6, 3.5, 4.5), { l: 'metal', c: awn, rough: 0.5 }, { double: true });
    b.gable(0, top, 0, 9, 9, v === 1 ? 2.4 : 1.6, { l: 'metal', c: roof, rough: 0.5 }, { over: 0.5, wall: `plaster${wall}` });
    if (v === 1) b.railing(V(-4.4, 3.55, 5.1), V(4.4, 3.55, 5.1), 0.9, 'wood#7a5a3a', { gap: 0.3 });
    b.sign(stallNames[sign], 0, 3.85, 4.62, { width: 3.6, back: false });
  }));
  P.add('songthaew', (b) => {
    // the two-bench pickup that serves as the local bus
    const body = 'paint#e8e6e0', trim = 'paint#1c6ab0';
    b.box(-0.82, 0.45, -2.5, 0.82, 1.1, 2.3, body, { bottom: true }).box(-0.84, 0.8, -2.5, 0.84, 0.92, 2.3, trim);
    b.box(-0.78, 1.1, -1.7, 0.78, 1.95, -0.5, body);
    for (const s of [-1, 1]) b.quad(V(s * 0.79, 1.25, -1.65), V(s * 0.79, 1.25, -0.6), V(s * 0.79, 1.82, -0.6), V(s * 0.79, 1.82, -1.65), 'glass#4a6070', { double: true });
    b.quad(V(-0.72, 1.2, -1.72), V(0.72, 1.2, -1.72), V(0.72, 1.85, -1.72), V(-0.72, 1.85, -1.72), 'glass#4a6070', { double: true });
    for (const s of [-1, 1]) { for (const z of [-0.3, 0.9, 2.2]) b.beam(V(s * 0.78, 1.1, z), V(s * 0.78, 2.3, z), 0.05, 'metal#b8bcc0'); b.box(s * 0.6 - 0.18, 1.1, -0.2, s * 0.6 + 0.18, 1.45, 2.2, 'fabric#8a2a24'); }
    b.box(-0.9, 2.3, -0.5, 0.9, 2.42, 2.45, trim, { bottom: true });
    for (const s of [-1, 1]) for (const z of [-1.7, 1.6]) wheelAt(b, s * 0.82, z, 0.36, { w: 0.24 });
    for (const x of [-0.6, 0.6]) { b.box(x - 0.13, 0.75, -2.54, x + 0.13, 0.92, -2.5, { l: 'glass', c: '#fff4d8', glow: 2 }); b.box(x - 0.1, 0.75, 2.3, x + 0.1, 0.95, 2.34, { l: 'paint', c: '#d8201a', glow: 1.6 }); }
  });
  P.add('sidecar', (b) => {
    const r = kit.rng(551);
    scooterBike(b, r, { body: '#1c3a6a', rider: null });
    wheelAt(b, -1.15, 0.2, 0.26, { w: 0.09 });
    b.box(-1.2, 0.55, -0.4, -0.35, 0.65, 0.8, 'metal#8a8e94', { bottom: true }).box(-1.18, 0.65, -0.38, -0.4, 0.9, 0.78, 'metal#c8ccd0');
    for (let i = 0; i < 9; i++) ball(b, -0.95 + (i % 3) * 0.2, 1.0, -0.2 + Math.floor(i / 3) * 0.3, 0.11, i % 2 ? 'paint#e8a020' : 'paint#5a9a2a', { seg: 7, steps: 4 });
    b.cyl(-0.8, 0.9, 0.3, 0.03, 0.03, 1.2, 'metal#8a8e94', { seg: 5 });
    b.lathe(-0.8, 2.05, 0.3, [[0.8, 0], [0.45, 0.2], [0.02, 0.3]], 'fabric#e8c81e', { seg: 10, flat: true });
  });

  const populate = (f) => {
    keepClear(f, KRABI, KRABI_PRINTS);
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, y = f.roadY(s);
      // concrete poles and their bundles of wire along the inland side
      if (s % 36 === 12) {
        const d = f.half + 2.6;
        f.put('kb_pole', s, d, { y: f.groundY(s, d), rot: f.heading(s) - Math.PI / 2 });
        if (s + 36 < f.s0 + f.length) for (const [dx, h] of [[-0.5, 8.6], [0.5, 8.6], [0, 7.9]]) f.cable([s, d + dx, y + h], [s + 36, d + dx, y + h], { sag: 0.4, radius: 0.015, color: '#22242a' });
      }
      // rows of the rubber plantation
      if (id === 'rubber' && s % 6 === 1 && s > 1360 && s < 2440) for (const side of [-1, 1]) for (let row = 0; row < 5; row++) {
        // the front rows show their tapping cups; the deeper ranks are plain trunks
        const d = side * (13 + row * 5.2);
        if (f.free(s, d, 2)) f.put(row < 2 ? 'kb_rubber' : 'kb_rubberfar', s, d, { y: f.groundY(s, d) - 0.05, rot: (hash(s + row) - 0.5) * 0.3 + (side > 0 ? Math.PI : 0), scale: 0.92 + hash(s * 3 + row) * 0.16 });
      }
      // Ao Nang's beach road: shophouses in little runs with gardens between them
      if (id === 'aonang' && s % 11 === 5 && s > 40 && hash(Math.floor(s / 66) * 7.7) < 0.62) {
        const d = f.half + 10.5 + hash(Math.floor(s / 66)) * 2;
        if (f.free(s, d, 5)) { f.put(`kb_shop${(Math.floor(s / 66) + Math.floor(s / 11)) % 3}`, s, d, { face: 'road', y: y - 0.1, scale: [1.15, 0.86 + hash(s) * 0.18, 1] }); f.reserve(s - 6, s + 6, d - 5.5, d + 5.5); }
      }
      if (id === 'town' && s % 11 === 5) {
        const d = f.half + 9;
        if (f.free(s, d, 5)) { f.put(`kb_shop${Math.floor(s / 11) % 3}`, s, d, { face: 'road', y: y - 0.1, scale: [1.2, 0.9 + hash(s) * 0.2, 1] }); f.reserve(s - 6, s + 6, d - 5, d + 5); }
      }
      // limestone islands standing out in the bay
      if ((id === 'aonang' || id === 'town' || id === 'cliffs') && s % 130 === 65) {
        const v = hash(s) < 0.6 ? 0 : 1, d = -(170 + hash(s * 3) * 260);
        f.put(`kb_karst${v}`, s, d, { y: -3, rot: hash(s * 7) * 6, scale: [0.7 + hash(s * 5) * 0.8, 0.55 + hash(s * 9) * 0.8, 0.7 + hash(s * 11) * 0.8] });
      }
      if (id === 'cliffs') {
        // the wall of rock right beside the road
        if (s % 36 === 18 && s > 3760 && s < 4680) { const d = f.half + 46 + hash(s) * 7; f.put('kb_cliff', s, d, { y: y - 3, rot: hash(s * 3) * 6, scale: [1.0 + hash(s * 5) * 0.3, 0.8 + hash(s * 7) * 0.55, 1.0 + hash(s * 9) * 0.3] }); }
        if (s % 90 === 45) f.put(`kb_karst${hash(s) < 0.5 ? 0 : 1}`, s, f.half + 110 + hash(s * 3) * 80, { y: y - 4, rot: s, scale: 0.9 });
      }
      if (id !== 'cliffs' && s % 170 === 85) f.put(`kb_karst${hash(s) < 0.5 ? 0 : 1}`, s, 260 + hash(s * 3) * 120, { y: -2, rot: s, scale: 0.9 + hash(s * 5) * 0.5 });
    }
  };

  const stallRow = (f, s, side, n, seed) => {
    for (let i = 0; i < n; i++) {
      const at = s + i * 4.6, d = side * (f.half + 3.4);
      f.build((b) => { const r = kit.rng(seed + i); stallFrame(b, r, { cloth: ['#b8241a', '#14505a', '#2a6a1c', '#c8861a', '#7a1456'][(seed + i) % 5], goods: [['#e8a02a', '#c8541a'], ['#d8c41e', '#6a9a2a'], ['#c8241a', '#e8d4a8']][i % 3], board: stallNames[(seed + i) % 6] }); for (const x of [-0.7, 0.5]) b.cyl(x, 0, 1.25, 0.15, 0.19, 0.44, i % 2 ? 'paint#c8241a' : 'paint#2a6ab0', { seg: 9 }); }, at, d, { face: 'road', y: f.roadY(at) - 0.06 });
    }
  };
  const sea = (f, d) => ({ y: -0.32, d });
  const events = {
    longtailbeach(f) {
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 6.5, d = -(33 + hash(s) * 4);
        f.put('kb_beached', s, d, { y: f.groundY(s, d) - 0.12, rot: f.heading(s) + Math.PI + (hash(s * 3) - 0.5) * 0.35, scale: 0.95 });
      }
      f.build((b) => { b.beam(V(-1, 0, 0), V(-1, 2.2, 0), 0.1, 'wood#6a4a30').beam(V(1, 0, 0), V(1, 2.2, 0), 0.1, 'wood#6a4a30'); b.sign(names.boats, 0, 1.8, 0.08, { width: 2.4 }); }, f.at - 6, -(f.half + 5), { face: 'road', y: f.roadY(f.at) - 0.2 });
    },
    fruitcart(f) {
      f.put('kb_sidecar', f.at, -(f.half + 2.6), { y: f.roadY(f.at) - 0.06, rot: f.heading(f.at) + Math.PI });
      f.put('kb_bougain', f.at + 4, -(f.half + 4), { y: f.roadY(f.at) - 0.15 });
    },
    massage(f) {
      for (let i = 0; i < 3; i++) { const s = f.at + i * 8, d = -(f.half + 7.5); f.put('kb_sala', s, d, { face: 'road', y: f.groundY(s, d) }); f.reserve(s - 4, s + 4, d - 3, d + 3); }
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 2, 0), 0.09, 'wood#6a4a30'); b.sign(names.massage, 0, 1.9, 0.08, { width: 2.2 }); }, f.at - 6, -(f.half + 4), { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    longtails(f) {
      return movers(f, P.parts, [0, 1, 2, 3].map((i) => ({ part: i % 2 ? 'kb_boat2' : 'kb_boat', s: f.at + i * 55, d: -(58 + i * 26), y: -0.38, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2, step: cruise(90, 3 + i * 0.6, i * 0.23) })));
    },
    beachsign(f) {
      f.build((b) => { for (const x of [-1.8, 1.8]) b.beam(V(x, 0, 0), V(x, 2.6, 0), 0.16, 'wood#7a5030'); b.sign(names.beach, 0, 2.2, 0.1, { width: 3.6 }); }, f.at, -(f.half + 3), { face: 'driver', y: f.roadY(f.at) - 0.1 });
      f.build((b) => {
        const r = kit.rng(562);
        for (let i = 0; i < 9; i++) {
          const x = -16 + i * 4, c = ['#e8582c', '#2a8a9a', '#f4c41e'][i % 3];
          b.cyl(x, -0.2, 0, 0.04, 0.04, 2.2, 'wood#c8a878', { seg: 6 }); b.lathe(x, 1.85, 0, [[1.3, 0], [0.75, 0.3], [0.02, 0.44]], `fabric${c}`, { seg: 12, flat: true });
          for (const s of [-1, 1]) { b.box(x + s * 0.75 - 0.3, 0.22, -0.3, x + s * 0.75 + 0.3, 0.3, 1.2, 'wood#c8a878', { bottom: true }); b.quad(V(x + s * 0.75 - 0.28, 0.3, -0.3), V(x + s * 0.75 + 0.28, 0.3, -0.3), V(x + s * 0.75 + 0.28, 0.75, -0.75), V(x + s * 0.75 - 0.28, 0.75, -0.75), 'fabric#e8e0d0', { double: true }); if (r() < 0.6) b.box(x + s * 0.75 - 0.24, 0.3, 0.5, x + s * 0.75 + 0.24, 0.34, 1.05, `fabric${['#c8385a', '#2a6ab0', '#f4f0e4'][(i + 1) % 3]}`); }
        }
      }, f.at + 26, -23, { face: 'road', y: f.groundY(f.at + 26, -23) });
    },
    spirithouse(f) {
      f.put('kb_spirit', f.at, f.half + 3.4, { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (const ds of [-4, 4]) f.put('kb_bougain', f.at + ds, f.half + 4.4, { y: f.roadY(f.at) - 0.15 });
    },
    rubberyard(f) {
      // sheets of raw rubber hung over rails to air beside the road
      f.build((b) => {
        const r = kit.rng(564);
        for (const z of [0, -1.6, -3.2]) { for (const x of [-4, 0, 4]) b.beam(V(x, 0, z), V(x, 1.7, z), 0.08, 'wood#6a4a30'); b.beam(V(-4, 1.7, z), V(4, 1.7, z), 0.07, 'wood#6a4a30'); for (let x = -3.6; x < 3.8; x += 0.62) b.quad(V(x, 0.7, z + 0.06), V(x + 0.5, 0.7, z + 0.06), V(x + 0.5, 1.72, z), V(x, 1.72, z), `fabric${r() < 0.5 ? '#e8d8a8' : '#d8bc7c'}`, { double: true }); }
        // the hand mangle the sheets are pressed through
        for (const z of [-0.35, 0.35]) b.box(5.0, 0, z - 0.05, 5.3, 1.0, z + 0.05, 'metal#4a5a52');
        for (const y of [0.72, 0.94]) limb(b, V(5.15, y, -0.36), V(5.15, y, 0.36), 0.09, 0.09, 'metal#8a8e94', 10);
      }, f.at, f.half + 7.6, { face: 'road', y: f.groundY(f.at, f.half + 7.6) });
    },
    tapper(f) {
      // the morning's latex collected from the cups into cans at the plantation edge
      for (let k = 0; k < 3; k++) {
        const s = f.at + k * 20, d = (k % 2 ? 1 : -1) * (f.half + 4.2);
        f.build((b) => {
          for (const [x, z] of [[0, 0], [0.55, 0.15], [0.2, 0.55]]) b.cyl(x, 0, z, 0.22, 0.25, 0.55, 'metal#9aa0a4', { seg: 12 }).cyl(x, 0.55, z, 0.19, 0.19, 0.01, 'paint#f8f4ea', { seg: 12 });
          for (let i = 0; i < 9; i++) b.cyl(-0.7 + (i % 3) * 0.18, 0, -0.3 + Math.floor(i / 3) * 0.18, 0.06, 0.08, 0.1, 'paint#2a2024', { seg: 8 });
          b.beam(V(1.0, 0, -0.4), V(1.0, 1.0, -0.4), 0.06, 'wood#6a4a30').beam(V(0.6, 1.0, -0.4), V(1.4, 1.0, -0.4), 0.05, 'wood#6a4a30');
        }, s, d, { face: 'road', y: f.groundY(s, d) });
      }
    },
    watgate(f) {
      f.put('kb_wat', f.at, -(f.half + 24), { face: 'road', y: f.roadY(f.at) - 0.15 });
      f.build((b) => {
        // the temple wall and its gilded gateway
        for (const s of [-1, 1]) { b.box(s * 3.2, -0.6, -0.25, s * 17, 1.5, 0.25, 'plaster#f4f0e4'); for (let x = 3.6; x < 17; x += 1.6) b.lathe(s * x, 1.5, 0, [[0.2, 0], [0.26, 0.2], [0.08, 0.45], [0.02, 0.75]], 'metal#f0c040', { seg: 8 }); b.box(s * 3.2 - 0.45, -0.5, -0.45, s * 3.2 + 0.45, 4.2, 0.45, 'plaster#f4f0e4'); }
        kbTier(b, 4.2, 7.4, 1.4, 1.7);
      }, f.at, -(f.half + 7), { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (const ds of [-14, 14]) f.put('kb_bougain', f.at + ds, -(f.half + 5.4), { y: f.roadY(f.at + ds) - 0.15 });
    },
    pineapplefield(f) {
      for (const side of [-1, 1]) for (let k = 0; k < 150; k++) {
        const s = f.at + (k % 30) * 1.8, d = side * (9 + Math.floor(k / 30) * 1.3);
        f.put('kb_pineapple', s, d, { y: f.groundY(s, d) - 0.05, rot: k, scale: 1.1 });
      }
      f.build((b) => {
        const r = kit.rng(569);
        for (let i = 0; i < 4; i++) {
          const x = -12 + i * 8;
          b.lathe(x, 0, 0, [[0.26, 0], [0.4, 0.3], [0.44, 0.42]], 'thatch#a8844a', { seg: 11 });
          for (let k = 0; k < 9; k++) { const a = r() * TAU, q = r() * 0.28; ball(b, x + Math.cos(a) * q, 0.46 + r() * 0.1, Math.sin(a) * q, 0.11, 'paint#d8941e', { seg: 7, steps: 4, sy: 1.35 }); }
        }
      }, f.at + 26, f.half + 3.6, { face: 'road', y: f.roadY(f.at + 26) - 0.12 });
    },
    boardwalk(f) {
      // a raised walkway winding into the mangroves
      f.build((b) => {
        const r = kit.rng(570);
        for (let x = -24; x < 24; x += 3) { b.box(x, 0.3, -1, x + 3.02, 0.46, 1, 'wood#a48860', { bottom: true }); for (const z of [-0.85, 0.85]) b.beam(V(x, -1.6, z), V(x, 0.4, z), 0.14, 'wood#6a5440'); }
        rail(b, -24, 24, -0.95, { mat: 'wood#8a6a48', gap: 2.4, y: 0.46, h: 0.9 });
        rail(b, -24, 24, 0.95, { mat: 'wood#8a6a48', gap: 2.4, y: 0.46, h: 0.9 });
      }, f.at + 24, -15, { face: 'road', y: f.roadY(f.at) - 0.9 });
      f.build((b) => { for (const x of [-1.2, 1.2]) b.beam(V(x, 0, 0), V(x, 2.0, 0), 0.12, 'wood#6a4a30'); b.sign(names.mangrove, 0, 1.6, 0.08, { width: 2.6 }); }, f.at - 4, -(f.half + 2.6), { face: 'driver', y: f.roadY(f.at) - 0.2 });
    },
    kayaks(f) {
      return movers(f, P.parts, [0, 1, 2, 3, 4].map((i) => ({ part: 'kb_kayak', s: f.at + i * 7, d: -(22 + (i % 2) * 8), y: -0.28, rot: Math.PI / 2 + (i % 3) * 0.2, step: cruise(30, 1.1, i * 0.11) })));
    },
    stiltvillage(f) {
      for (let i = 0; i < 22; i++) {
        const s = f.at - 30 + (i % 11) * 7.6 + (i > 10 ? 3.6 : 0), d = -(62 + (i > 10 ? 9 : 0) + hash(i) * 4);
        f.put(`kb_stilt${i % 3}`, s, d, { face: 'road', y: 0 });
      }
      f.put('kb_mosque', f.at + 10, -86, { face: 'road', y: 0.2 });
      for (const [i, ds] of [-24, -6, 30, 50].entries()) f.put(i % 2 ? 'kb_boat2' : 'kb_boat', f.at + ds, -(51 + (i % 2) * 3), { y: -0.38, rot: f.heading(f.at) + (i % 2 ? 0.2 : Math.PI - 0.15) });
      f.put('kb_karst0', f.at + 90, -150, { y: -3, scale: [1.3, 1.25, 1.3] });
    },
    fishfarm(f) {
      f.build((b) => {
        const r = kit.rng(571);
        for (let i = 0; i <= 4; i++) { b.box(-12, 0, -8 + i * 4 - 0.35, 12, 0.22, -8 + i * 4 + 0.35, 'wood#9a7c58', { bottom: true }); b.box(-12 + i * 6 - 0.35, 0.01, -8, -12 + i * 6 + 0.35, 0.23, 8, 'wood#8a6c4c', { bottom: true }); }
        for (let i = 0; i <= 4; i++) for (let k = 0; k <= 4; k++) b.cyl(-12 + i * 6, -0.4, -8 + k * 4, 0.3, 0.3, 0.6, 'paint#2a6ab0', { seg: 10 });
        b.facade({ x0: -3, x1: 3, y0: 0.2, z: -5, floors: 1, fh: 2.2, bays: 3, wall: 'wood#c8b898', win: 'shutters#2a6a8a', ww: 0.5, wh: 0.45, door: 1, cornice: false });
        b.gable(0, 2.4, -6.4, 6, 3, 0.8, { l: 'metal', c: '#b4502c', rough: 0.5 }, { over: 0.4, wall: 'wood#b4a488' });
        person(b, r, -4, 0.22, 3.8, { pose: 'crouch', arms: 'hold', hat: 'cone', hatColor: '#c8b47a' }, 0.6);
        person(b, r, 5, 0.22, 0.2, { arms: 'out' }, -1.2);
      }, f.at, -34, { face: 'road', y: 0.02 });
    },
    egrets(f) {
      f.build((b) => {
        const r = kit.rng(572);
        for (let i = 0; i < 9; i++) {
          const x = -18 + i * 4.5 + r() * 2, z = (r() - 0.5) * 9;
          for (const s of [-1, 1]) b.beam(V(x + s * 0.06, -0.2, z), V(x + s * 0.05, 0.55, z), 0.025, 'paint#2a2420');
          limb(b, V(x, 0.62, z - 0.2), V(x, 0.68, z + 0.16), 0.08, 0.13, 'fabric#fbf8f0', 7);
          tube(b, [V(x, 0.72, z + 0.14), V(x, 0.92, z + 0.3), V(x, 1.14, z + 0.2)], 0.045, 0.03, 'fabric#fbf8f0', 5);
          ball(b, x, 1.17, z + 0.22, 0.055, 'fabric#fbf8f0', { seg: 7, steps: 4 });
          limb(b, V(x, 1.16, z + 0.26), V(x, 1.12, z + 0.46), 0.024, 0.006, 'paint#e8b020', 4);
        }
      }, f.at, -20, { face: 'road', y: 0.05 });
    },
    monkeys(f) {
      f.build((b) => {
        const r = kit.rng(573);
        for (let i = 0; i < 8; i++) b.at(-9 + i * 2.6 + r(), 0, (r() - 0.5) * 1.2, r() * TAU, () => macaque(b, r));
        rail(b, -12, 12, -1.0, { mat: 'metal#b8bcc0', gap: 2, h: 0.7 });
        for (const x of [-6, 2, 7]) b.at(x, 0.7, -1.0, r() * 3 - 1.5, () => macaque(b, r));
      }, f.at, f.half + 2.4, { face: 'road', y: f.roadY(f.at) - 0.06 });
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 2.0, 0), 0.09, 'metal#8a8e94'); b.sign(names.monkey, 0, 2.2, 0.06, { width: 1.8 }); }, f.at - 16, -(f.half + 1.6), { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    climbers(f) {
      // the bolted routes on the sheer face: ropes hanging from the anchors, gear laid out below
      const d = f.half + 12;
      f.put('kb_cliff', f.at, d + 44, { y: f.roadY(f.at) - 3, rot: 0.7, scale: [0.95, 1.2, 1.2] });
      const face = f.build((b) => {
        const r = kit.rng(574);
        kbFace(b, r);
        for (const [x, h, c] of [[-4, 9, '#e8582c'], [0.6, 15, '#2a9ad8'], [5, 6, '#f4c41e']]) {
          for (let y = 2; y <= h; y += 1.8) ball(b, x + 0.15, y, 0.62, 0.05, 'metal#d8dce0', { seg: 5, steps: 3 });
          b.beam(V(x + 0.15, h, 0.64), V(x + 0.9, 0.9, 1.9), 0.035, `paint${c}`).beam(V(x + 0.15, h, 0.62), V(x + 0.3, 0.3, 1.2), 0.035, `paint${c}`);
          b.box(x + 0.5, 0, 1.7, x + 1.6, 0.14, 2.8, `fabric${c}`);
          for (let k = 0; k < 3; k++) b.dome(x - 0.5 + k * 0.34, 0.02, 2.4, 0.15, `paint${['#f4f0e4', '#c8241a', '#2a6ab0'][k]}`, { seg: 9, steps: 3 });
        }
        b.sign(names.climb, -10.2, 1.7, 1.2, { width: 2.2 });
        b.beam(V(-10.2, 0, 1.15), V(-10.2, 1.7, 1.15), 0.09, 'wood#6a4a30');
      }, f.at, d, { face: 'road', y: f.roadY(f.at) - 0.1 });
      face.material = stone;
      paintFace(face.geometry, ['#a6bccc', '#e0d0b4', '#e2f0fa', '#a8bccc']);
    },
    hillshrine(f) {
      // a temple crowning a limestone peak, reached by its long stair
      const d = f.half + 120;
      f.put('kb_cliff', f.at, d, { y: f.roadY(f.at) - 3, scale: [2.0, 2.0, 2.0] });
      // the temple platform sits on the real crest of the tower
      const tower = P.parts.kb_cliff.geometry;
      tower.computeBoundingBox();
      f.put('kb_summit', f.at, d, { y: f.roadY(f.at) - 3 + tower.boundingBox.max.y * 2 - 7, face: 'road', scale: 1.5 });
      f.build((b) => { for (let i = 0; i < 40; i++) { const u = i / 39; ball(b, Math.sin(u * 14) * 6, 2 + u * 116, 52 - u * 44, 0.5, { l: 'paint', c: '#ffd890', glow: 2.6 }, { seg: 5, steps: 3 }); } }, f.at, d, { face: 'road', y: f.roadY(f.at) - 3 });
    },
    market(f) {
      stallRow(f, f.at, 1, 8, f.at | 0);
      f.build((b) => { for (const x of [-5.6, 5.6]) b.beam(V(x, 0, 0), V(x, 5.2, 0), 0.2, 'metal#8a2a5a'); b.sign(names.market, 0, 4.9, 0.1, { width: 5.4 }); for (let x = -5.5; x <= 5.5; x += 0.55) ball(b, x, 4.25 - 0.3 * Math.sin(((x + 5.5) / 11) * Math.PI), 0.1, 0.09, { l: 'paint', c: ['#ffd24a', '#ff6a4a', '#8aff9a', '#6ac8ff'][Math.abs(Math.round(x / 0.55)) % 4], glow: 2.8 }, { seg: 5, steps: 3 }); }, f.at - 6, f.half + 5, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      for (let k = 0; k < 4; k++) { const s = f.at + k * 10; f.cable([s, f.half + 1, f.roadY(s) + 3.6], [s + 10, f.half + 1, f.roadY(s) + 3.6], { sag: 0.4, radius: 0.012 }); f.build((b) => { for (let i = 0; i < 9; i++) ball(b, 0, -0.35 * Math.sin((i / 8) * Math.PI), -i * 1.2, 0.07, { l: 'paint', c: '#ffdc8a', glow: 3 }, { seg: 5, steps: 3 }); }, s, f.half + 1, { y: f.roadY(s) + 3.55 }); }
    },
    roti(f) {
      f.put('kb_sidecar', f.at, -(f.half + 2.6), { y: f.roadY(f.at) - 0.06, rot: f.heading(f.at) + Math.PI });
      stallRow(f, f.at + 6, -1, 3, 7);
    },
    fireshow(f) {
      // fire dancers on the sand after dark
      const x = [-9, 0, 9];
      const group = new THREE.Group();
      const r = kit.rng(575);
      const [geo, mat] = kit.make((b) => { for (const p of x) person(b, r, p, 0, 0, { arms: 'out', pose: 'walk', top: '#1c1c22', legs: '#2a1c14', bare: true, sash: '#c8361c' }); for (let i = 0; i < 22; i++) { const u = -12 + i * 1.15, z = 4.6 + (i % 3) * 0.6; b.box(u - 0.45, 0, z - 0.45, u + 0.45, 0.05, z + 0.45, `fabric${['#c8385a', '#2a6ab0', '#e8a81c'][i % 3]}`); ball(b, u, 0.16, z, 0.1, { l: 'paint', c: '#ffb04a', glow: 2.4 }, { seg: 6, steps: 3 }); } });
      f.own(geo);
      group.add(new THREE.Mesh(geo, mat));
      const fireGeo = new THREE.IcosahedronGeometry(0.17, 1), fire = new THREE.MeshBasicMaterial({ color: '#ffb040', toneMapped: false });
      f.own(fireGeo); f.own(fire);
      const flames = [];
      for (const p of x) for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(fireGeo, fire); group.add(m); flames.push({ m, p, k }); }
      f.add(group, f.at, -25, { y: f.groundY(f.at, -25) });
      group.rotation.y = f.heading(f.at) + Math.PI / 2;
      return {
        update: ({ t }) => {
          for (const { m, p, k } of flames) {
            const side = k < 7 ? -1 : 1, lag = (k % 7) * 0.16, a = t * 7 * side - lag * side + p;
            m.position.set(p + side * 0.55 + Math.cos(a) * 0.85, 1.35 + Math.sin(a) * 0.85, 0.35);
            m.scale.setScalar(1.25 - (k % 7) * 0.14);
          }
        },
        setNight: (n) => { for (const { m } of flames) m.visible = n > 0.3; },
      };
    },
    squidboats(f) {
      for (let i = 0; i < 6; i++) f.put('kb_squid', f.at + i * 60 + hash(i) * 30, -(120 + hash(i * 3) * 130), { y: -0.55, rot: f.heading(f.at) + hash(i * 5) * 3 });
    },
    pier(f) {
      f.build((b) => {
        const r = kit.rng(576);
        for (let z = 0; z < 48; z += 3) { b.box(-1.6, -0.1, -z - 3, 1.6, 0.1, -z, 'wood#9a7c58', { bottom: true }); for (const x of [-1.45, 1.45]) b.beam(V(x, -4, -z), V(x, 0.05, -z), 0.18, 'wood#6a5440'); }
        for (let z = 6; z < 46; z += 13) { b.beam(V(1.45, 0, -z), V(1.45, 2.6, -z), 0.08, 'wood#6a5440'); ball(b, 1.45, 2.7, -z, 0.16, { l: 'paint', c: '#ffdc90', glow: 2.8 }, { seg: 7, steps: 4 }); }
        for (let z = 9; z < 40; z += 10) for (let k = 0; k < 3; k++) b.box(-1.3 + k * 0.45, 0.1, -z - 0.5 + (k % 2) * 0.2, -0.95 + k * 0.45, 0.42, -z, `fabric${['#2a6ab0', '#c8582c', '#3a7a4a'][(k + z) % 3]}`);
      }, f.at, -30, { face: 'road', y: 0.75 });
      for (const [i, ds] of [-7, -4, 5, 9].entries()) f.put(i % 2 ? 'kb_boat2' : 'kb_boat', f.at + ds, -(62 + (i % 2) * 9), { y: -0.38, rot: f.heading(f.at) + Math.PI + (ds > 0 ? 0.12 : -0.12) });
    },
  };
  P.add('kayak', (b) => {
    const r = kit.rng(577);
    b.hull(0, 0, 0, 3.2, 0.8, 0.22, 'paint#f4a01c', { sheer: 0.18, rim: 'paint#e8e4d8' });
    person(b, r, -0.2, -0.22, 0, { pose: 'sit', arms: 'hold', top: '#e8502c', hat: 'brim' }, Math.PI / 2);
    b.beam(V(0.2, 0.85, -1.1), V(0.2, 0.65, 1.1), 0.035, 'metal#22242a');
    for (const s of [-1, 1]) b.box(0.05, 0.6 + s * 0.1 - 0.12, s * 1.1 - 0.18, 0.35, 0.6 + s * 0.1 + 0.12, s * 1.1 + 0.18, 'paint#1c6ab0');
  });

  return {
    parts: farLight(P.parts), populate, events,
    backdrop(b) {
      // a sea horizon of limestone on the left, the forested range and its peaks inland
      const isles = karstField(520, 130, 230, 51, 0.34);
      b.range({ r0: 950, r1: 2600, na: 300, nr: 44, height: (x, z, th, t) => ringWindow(t) * (1 - b.inland(th)) * isles(x, z) },
        { rock: '#c4b498', veg: '#2e5a2a', vegLine: 260, vegAmt: 0.85, haze: 0.42, bump: 0.6, mist: 0.1 }, -26);
      const peaks = karstField(330, 130, 220, 57, 0.55);
      b.range({ r0: 900, r1: 2100, na: 260, nr: 40, height: (x, z, th, t) => ringWindow(t) * b.inland(th) * (peaks(x, z) + b.crest(t, x, z) * 40) },
        { rock: '#a8987e', veg: '#2c521f', vegLine: 300, vegAmt: 0.95, haze: 0.36, bump: 0.8, mist: 0.15 }, -24);
    },
  };
}

const KRABI = {
  id: 'th-krabi',
  country: 'Thái Lan', name: 'Krabi', flag: '🇹🇭', continent: 'asia', leftHand: true,
  blurb: 'Biển Andaman mùa khô: thuyền đuôi dài, núi đá vôi mọc từ biển, rừng cao su, làng chài và chợ đêm',
  kind: ['coast', 'island', 'tropical'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 3.3, shoulder: 0.7, surface: 'asphalt', bend: 0.7, height: () => KB_ROAD, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#12808c', mix: 0.82, waves: 0.55 },
  times: { sunset: 5, day: 4, dawn: 2, night: 2 },
  weather: { clear: 8, overcast: 1.2, rain: 0.6, storm: 0.2, snow: 0, fog: 0.2 },
  air: { tint: '#bcd8e8', mix: 0.1, near: 400, far: 2600 },
  life: [],
  traffic: {
    density: 0.5,
    mix: { sedan: 2, suv: 2, pickup: 4, van: 1.6, scooter: 6, bicycle: 0.4 },
    local: [
      { id: 'songthaew', part: 'kb_songthaew', kmh: 40, share: 0.8, reason: 'Songthaew là xe khách quen thuộc ở Krabi' },
      { id: 'sidecar', part: 'kb_sidecar', kmh: 24, share: 0.5, reason: 'Xe máy kéo quầy trái cây bán dọc đường' },
    ],
  },
  people: {
    density: 0.45,
    dress: ['áo thun quần short đi biển', 'váy sarong', 'nón lá cọ của người cạo mủ', 'khăn trùm đầu của phụ nữ làng chài Hồi giáo'],
    activities: ['đi thuyền đuôi dài', 'mát-xa bên biển', 'chèo kayak rừng ngập mặn', 'leo vách đá', 'cạo mủ cao su', 'ăn chợ đêm'],
  },
  signs: { style: 'vienna', name: 'อ่าวนาง', alt: 'Ao Nang · Krabi' },
  authentic: {
    longtailbeach: 'Thuyền đuôi dài buộc vải ba màu ở mũi, kéo lên bãi Ao Nang',
    fruitcart: 'Xe máy kéo quầy dừa, dứa bán ven biển',
    massage: 'Lều mát-xa kiểu Thái bên bãi biển',
    longtails: 'Thuyền đuôi dài đưa khách ra đảo',
    beachsign: 'Bãi Ao Nang với ghế dù dưới rặng phi lao',
    spirithouse: 'Miếu thờ thần đất (san phra phum) trước nhà, treo vòng cúc vạn thọ',
    rubberyard: 'Phơi tấm cao su thô, nghề chính của miền nam Thái',
    tapper: 'Mủ cao su trong thùng ở bìa vườn, chờ chở về xưởng',
    watgate: 'Chùa Thái mái ngói nhiều tầng, chofa dát vàng và cổng tường trắng',
    pineapplefield: 'Ruộng dứa miền nam',
    boardwalk: 'Cầu gỗ trong rừng ngập mặn Krabi',
    kayaks: 'Chèo kayak luồn trong rừng ngập mặn và hang đá',
    stiltvillage: 'Làng chài Hồi giáo dựng trên cọc kiểu Koh Panyee, có thánh đường',
    fishfarm: 'Lồng bè nuôi cá trên vịnh',
    egrets: 'Cò trắng kiếm ăn trên bãi bùn',
    monkeys: 'Khỉ đuôi dài ở chân núi đá vôi',
    climbers: 'Vách đá Railay nổi tiếng với dân leo núi',
    hillshrine: 'Chùa trên đỉnh núi đá với tượng Phật vàng (như Wat Tham Suea)',
    market: 'Chợ đêm Krabi với các quầy món Thái',
    roti: 'Xe bánh roti chiên, món đêm miền nam',
    fireshow: 'Múa lửa trên bãi biển sau khi trời tối',
    squidboats: 'Thuyền câu mực đèn xanh ngoài khơi Andaman',
    pier: 'Cầu gỗ và bến thuyền đuôi dài',
    birds: 'Đại bàng biển lượn trên vịnh',
  },
  route: {
    length: 6000, limit: 50,
    zones: [{ from: 0, limit: 40 }, { from: 1300, limit: 70 }, { from: 2500, limit: 60 }, { from: 3700, limit: 45 }, { from: 4800, limit: 30 }],
    blend: 100,
    segments: [
      {
        at: 0, id: 'aonang', name: 'Bãi biển Ao Nang', terrain: kbTerrain, ground: KB_BEACH, pavement: 1.6,
        plants: [
          { kind: 'kb_coco0', per100: 9, d: [7, 16], side: 'left', scale: [0.85, 1.15], clear: 1 },
          { kind: 'kb_coco1', per100: 7, d: [8, 18], side: 'left', scale: [0.85, 1.1], clear: 1 },
          { kind: 'kb_casuarina', per100: 6, d: [9, 15], side: 'left', scale: [0.8, 1.1] },
          { kind: 'kb_coco0', per100: 6, d: [7, 40], side: 'right', scale: [0.8, 1.2] },
          { kind: 'kb_jungle', per100: 9, d: [12, 46], side: 'right', scale: [0.7, 1.1] },
          { kind: 'kb_junglefar', per100: 55, d: [40, 140], side: 'right', scale: [0.8, 1.5] },
          { kind: 'kb_banana', per100: 6, d: [7, 18], side: 'right', scale: [0.8, 1.2] },
          { kind: 'kb_bougain', per100: 4, d: [6, 9], scale: [0.7, 1] },
          { kind: 'kb_grass', per100: 90, d: [5.4, 12], scale: [0.7, 1.3] },
        ],
      },
      {
        at: 1300, id: 'rubber', name: 'Rừng cao su', terrain: kbTerrain, ground: KB_EARTH, pavement: 1.2,
        plants: [
          { kind: 'kb_banana', per100: 8, d: [8, 12], scale: [0.8, 1.2] },
          { kind: 'kb_coco0', per100: 4, d: [9, 14], scale: [0.9, 1.2] },
          { kind: 'kb_grass', per100: 110, d: [5.2, 12], scale: [0.8, 1.4] },
          { kind: 'kb_fern', per100: 18, d: [7.5, 12], scale: [0.6, 1] },
          { kind: 'kb_junglefar', per100: 60, d: [46, 150], scale: [0.8, 1.5] },
        ],
      },
      {
        at: 2500, id: 'mangrove', name: 'Rừng ngập mặn', terrain: kbTerrain, ground: KB_MUD, pavement: 1.0,
        plants: [
          { kind: 'kb_mangrove', per100: 30, d: [11, 24], side: 'right', scale: [0.8, 1.2], y: 'water', wet: true },
          { kind: 'kb_mangrove', per100: 9, d: [11, 30], side: 'left', scale: [0.6, 1], y: 'water', wet: true },
          { kind: 'kb_mangrovefar', per100: 80, d: [24, 90], side: 'right', scale: [0.9, 1.5], y: 'water', wet: true },
          { kind: 'kb_mangrovefar', per100: 14, d: [95, 150], side: 'left', scale: [1, 1.6], y: 'water', wet: true },
          { kind: 'kb_grass', per100: 80, d: [5, 10], scale: [0.8, 1.5] },
          { kind: 'kb_fern', per100: 10, d: [6.5, 10], scale: [0.5, 0.9] },
        ],
      },
      {
        at: 3700, id: 'cliffs', name: 'Vách đá vôi Railay', terrain: kbTerrain, ground: KB_BEACH, pavement: 1.6,
        plants: [
          { kind: 'kb_coco1', per100: 8, d: [8, 18], side: 'left', scale: [0.85, 1.15] },
          { kind: 'kb_casuarina', per100: 5, d: [9, 15], side: 'left', scale: [0.8, 1.1] },
          { kind: 'kb_jungle', per100: 16, d: [8, 24], side: 'right', scale: [0.6, 1.1] },
          { kind: 'kb_fern', per100: 40, d: [6.5, 14], side: 'right', scale: [0.7, 1.4] },
          { kind: 'kb_banana', per100: 6, d: [7, 14], side: 'right', scale: [0.8, 1.2] },
          { kind: 'kb_grass', per100: 90, d: [5.4, 11], scale: [0.7, 1.3] },
        ],
      },
      {
        at: 4800, id: 'town', name: 'Chợ đêm Krabi', terrain: kbTerrain, ground: KB_TOWN, pavement: 2.4,
        plants: [
          { kind: 'kb_coco0', per100: 8, d: [9, 17], side: 'left', scale: [0.85, 1.2] },
          { kind: 'kb_coco1', per100: 4, d: [9, 17], side: 'left', scale: [0.85, 1.1] },
          { kind: 'kb_bougain', per100: 5, d: [6.6, 7.4], side: 'left', scale: [0.6, 0.9] },
          { kind: 'kb_jungle', per100: 8, d: [22, 46], side: 'right', scale: [0.8, 1.1] },
          { kind: 'kb_junglefar', per100: 35, d: [46, 140], side: 'right', scale: [0.8, 1.4] },
        ],
      },
    ],
    events: [
      { at: 90, span: 36, kind: 'longtailbeach', name: 'Thuyền đuôi dài trên bãi', clear: [-44, -28] },
      { at: 260, span: 8, kind: 'fruitcart', name: 'Xe dừa tươi', clear: [-10, -4] },
      { at: 420, span: 18, kind: 'massage', name: 'Lều mát-xa bên biển' },
      { at: 620, span: 180, kind: 'longtails', name: 'Thuyền ra đảo' },
      { at: 820, span: 50, kind: 'beachsign', name: 'Bãi Ao Nang', clear: [-30, -20] },
      { at: 1080, span: 8, kind: 'spirithouse', name: 'Miếu thần đất', clear: [4, 9] },
      { at: 1240, kind: 'birds', name: 'Đại bàng biển', params: { d: -60, count: 7, height: 30, size: 1.5, color: '#6a4a34' } },
      { at: 1450, span: 14, kind: 'rubberyard', name: 'Phơi mủ cao su' },
      { at: 1660, span: 44, kind: 'tapper', name: 'Thùng mủ cao su' },
      { at: 1900, span: 30, kind: 'watgate', name: 'Ngôi chùa bên đường', lead: 700 },
      { at: 2130, span: 56, kind: 'pineapplefield', name: 'Ruộng dứa' },
      { at: 2340, span: 8, kind: 'spirithouse', name: 'Bàn thờ cuối rừng', clear: [4, 9] },
      { at: 2580, span: 48, kind: 'boardwalk', name: 'Cầu gỗ rừng đước' },
      { at: 2790, span: 30, kind: 'kayaks', name: 'Chèo kayak' },
      { at: 3030, span: 60, kind: 'stiltvillage', name: 'Làng chài trên cọc', lead: 800, trail: 220 },
      { at: 3260, span: 24, kind: 'fishfarm', name: 'Bè cá' },
      { at: 3470, span: 40, kind: 'egrets', name: 'Đàn cò trắng' },
      { at: 3640, kind: 'birds', name: 'Chim về tổ', params: { d: -40, count: 16, height: 18, size: 0.8, color: '#f4f0e8' } },
      { at: 3860, span: 24, kind: 'monkeys', name: 'Đàn khỉ chân núi' },
      { at: 4060, span: 20, kind: 'climbers', name: 'Vách leo Railay', lead: 700 },
      { at: 4260, span: 36, kind: 'longtailbeach', name: 'Bãi thuyền dưới vách', clear: [-44, -28] },
      { at: 4520, span: 40, kind: 'hillshrine', name: 'Chùa trên đỉnh núi', lead: 1100, trail: 300 },
      { at: 4740, span: 180, kind: 'longtails', name: 'Hoàng hôn trên vịnh' },
      { at: 4940, span: 38, kind: 'market', name: 'Chợ đêm' },
      { at: 5130, span: 24, kind: 'roti', name: 'Hàng roti', clear: [-12, -4] },
      { at: 5300, span: 24, kind: 'fireshow', name: 'Múa lửa trên cát', clear: [-32, -18] },
      { at: 5500, span: 30, kind: 'pier', name: 'Bến thuyền đuôi dài' },
      { at: 5640, span: 300, kind: 'squidboats', name: 'Đèn câu mực' },
      { at: 5800, span: 38, kind: 'market', name: 'Phố ăn đêm' },
    ],
  },
  init: krabiInit,
};

/* ################################ BANGKOK: mùa mát, Yaowarat - Hoàng Cung - sông Chao Phraya ################################ */
const BK_ROAD = 2.5;
const bkCity = flat({ drop: 0.1, rough: 0.02 });
// the Chao Phraya beside the road on the left: embankment, wide brown water, the far bank
const bkRiver = (s, a, ry, level) => {
  const open = smooth(3660, 3740, s) * (1 - smooth(4820, 4900, s));
  const y = a < 24 ? ry - 0.1 : a < 29 ? lerp(ry - 0.1, level - 3, smooth(24, 29, a)) : a < 215 ? level - 3 : lerp(level - 3, level + 1.6, smooth(215, 232, a));
  return lerp(ry - 0.1, y, open);
};
const BK_GROUND = { pave: ['paving', [0.86, 0.8, 0.72]], verge: ['paving', [0.78, 0.74, 0.68]], land: ['paving', [0.62, 0.6, 0.56]], shore: ['soil', [0.5, 0.44, 0.34]] };
const BK_LAWN = { ...BK_GROUND, at: (s, d) => (d > 17 && d < 90 ? ['meadow', [0.72, 1.0, 0.46]] : d < -13 && d > -120 ? ['meadow', [0.56, 1.0, 0.44]] : null) };
const BK_GOLD = { l: 'metal', c: '#f0c040', glow: 0.5 };
const BK_MARIGOLD = ['fabric#f89a14', 'fabric#f8c81e', 'fabric#e87a0c'];

// Chinatown shophouse: narrow floors, shutters, and signs that lean out over the road
function bkShop(b, rnd, v, shop, blade, room = null) {
  // without a shop sign this is the old quarter: the two-storey cream terraces of Rattanakosin under tile
  const old = !shop, w = [8, 10, 7][v], d = 8, floors = old ? [1, 1, 2][v] : [3, 2, 4][v], h = 3.6 + floors * 3.0;
  const wall = (old ? ['plaster#efd99a', 'plaster#eee2bc', 'plaster#e6c98c'] : ['plaster#e4d4b0', 'plaster#c8d8c8', 'plaster#e0c0a8'])[v];
  b.box(-w / 2, -1.5, -d / 2, w / 2, 0.15, d / 2 + 0.1, 'stone#8d867a');
  shopfront(b, -w / 2, w / 2, 0.15, d / 2, 3.45, { bays: 3, wall, frame: 'wood#3a2418', deep: true, seed: v + (old ? 7 : 0), room: false });
  // close up the shop is a fitted, lamp-lit room; far off it is the warm glow of its back wall
  if (room) {
    const from = b.p.length / 3, lamps = [];
    lightRoom(b, from, shopRoom(b, room.rnd, -w / 2, w / 2, 0.15, d / 2, 3.45, room.trade, lamps), lamps);
  } else b.quad(V(-w / 2, 0.15, d / 2 - 1.2), V(w / 2, 0.15, d / 2 - 1.2), V(w / 2, 3.0, d / 2 - 1.2), V(-w / 2, 3.0, d / 2 - 1.2), { l: 'plaster', c: '#c89c64', glow: 0.7 });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 3.6, z: d / 2, floors, fh: 3, bays: Math.round(w / 2.3), wall, win: v === 2 ? 'window' : 'shutters#3a7a68', ww: 0.66, wh: 0.66, frame: 'wood#e8e0cc' });
  sidesAndBack(b, w, d, h, wall, { y0: 0 });
  for (const s of [-1, 1]) for (let k = 0; k < floors; k++) for (const z of [-1.8, 1.8]) {
    const y = 4.5 + k * 3, x = s * (w / 2 + 0.02);
    b.quad(V(x, y, z + s * 0.55), V(x, y, z - s * 0.55), V(x, y + 1.5, z - s * 0.55), V(x, y + 1.5, z + s * 0.55), v === 2 ? 'window' : 'shutters#3a7a68');
    b.box(x - 0.04, y - 0.12, z - 0.65, x + 0.04 + s * 0.06, y, z + 0.65, 'wood#e8e0cc');
  }
  if (old) {
    b.gable(0, h, 0, w, d, 2.1, 'tile#b0563a', { over: 0.5, wall });
    for (const y of [3.6, h - 0.12]) b.box(-w / 2, y - 0.14, d / 2, w / 2, y + 0.12, d / 2 + 0.22, 'plaster#f6f0e0', { bottom: true });
    for (let x = -w / 2; x <= w / 2; x += w / Math.round(w / 2.3)) b.box(x - 0.12, 3.6, d / 2, x + 0.12, h, d / 2 + 0.12, 'plaster#f6f0e0');
  } else flatRoof(b, w, d, h, wall);
  b.quad(V(-w / 2, 3.15, d / 2 + 1.5), V(w / 2, 3.15, d / 2 + 1.5), V(w / 2, 3.6, d / 2), V(-w / 2, 3.6, d / 2), `fabric${pick(rnd, ['#a8241a', '#1c5a48', '#c8861a'])}`, { double: true });
  if (shop) b.sign(shop, 0, 3.95, d / 2 + 0.16, { width: Math.min(w - 0.6, 5.4), back: false });
  if (blade) for (const [x, y, k] of [[-w / 2 + 0.3, 6.2, 1.5], [w / 2 - 0.3, 7.8, 1.15]]) {
    b.beam(V(x, y + 1.6, d / 2), V(x, y + 1.6, d / 2 + 2.4), 0.06, 'metal#3a3c40');
    b.at(x, 0, d / 2 + 1.55, Math.PI / 2, () => { b.sign(blade, 0, y, 0.05, { width: blade.w * k, back: false }); b.at(0, 0, 0, Math.PI, () => b.sign(blade, 0, y, 0.05, { width: blade.w * k, back: false })); });
  }
}
// the arch of Chinatown: red pillars, two yellow tiled roofs and a gilded board
function bkChinaGate(b, plate) {
  for (const x of [-9.6, 9.6]) {
    b.box(x - 1.1, -0.6, -1.1, x + 1.1, 1.2, 1.1, 'stone#e0dace');
    b.cyl(x, 1.2, 0, 0.62, 0.55, 7.4, 'paint#b81c14', { seg: 14 });
  }
  b.box(-10.6, 7.2, -0.5, 10.6, 8.1, 0.5, 'paint#b81c14', { bottom: true });
  brackets(b, -10, 10, 8.1, 0, { step: 1.1, wood: 'wood#1c6a58', cap: 'wood#e8c040' });
  b.box(-5.4, 8.6, -0.35, 5.4, 10.4, 0.35, 'paint#b81c14', { bottom: true });
  b.sign(plate, 0, 9.5, 0.38, { width: plate.w, back: false }).at(0, 0, 0, Math.PI, () => b.sign(plate, 0, 9.5, 0.38, { width: plate.w, back: false }));
  eastRoof(b, 0, 11.0, 0, 12, 3.2, 1.8, { tile: 'tile#e8b41c', over: 1.2, lift: 0.9, rafters: 'wood#1c6a58' });
  for (const x of [-9.6, 9.6]) eastRoof(b, x, 9.3, 0, 3.4, 2.4, 1.1, { tile: 'tile#e8b41c', over: 0.9, lift: 0.6, rafters: 'wood#1c6a58', ends: false });
}
// Sao Chingcha, the Giant Swing: two teak posts 21 m high, red, with a carved crown beam
function bkSwing(b) {
  b.box(-6.5, -0.5, -4, 6.5, 0.7, 4, 'stone#e4dece').box(-5.6, 0.7, -3.2, 5.6, 1.2, 3.2, 'stone#d8d2c2');
  const red = { l: 'paint', c: '#c8281a', glow: 0.3 };
  for (const s of [-1, 1]) {
    limb(b, V(s * 3.4, 1.2, 0), V(s * 2.5, 21, 0), 0.5, 0.34, red, 12);
    for (const z of [-1, 1]) limb(b, V(s * 3.5, 1.2, z * 2.2), V(s * 3.1, 8, 0), 0.24, 0.2, red, 8);
    b.box(s * 3.3 - 0.6, 1.2, -0.6, s * 3.3 + 0.6, 2.0, 0.6, 'stone#c8c2b4');
  }
  for (const y of [17.6, 19.6]) b.box(-3.3, y, -0.2, 3.3, y + 0.55, 0.2, red, { bottom: true });
  // the carved and gilded crown across the top
  for (let i = 0; i <= 16; i++) {
    const u = i / 16 - 0.5, y = 21.2 + 1.6 * (1 - 4 * u * u);
    b.box(u * 6.8 - 0.24, 21, -0.18, u * 6.8 + 0.24, y, 0.18, red, { bottom: true });
    b.cyl(u * 6.8, y, 0, 0.1, 0.01, 0.7, BK_GOLD, { seg: 6 });
  }
  b.box(-3.5, 20.7, -0.26, 3.5, 21.1, 0.26, BK_GOLD, { bottom: true });
}
// 12 m of the Grand Palace wall: white, with its bai sema crenels
function bkPalaceWall(b) {
  const white = { l: 'plaster', c: '#fbf8ee', glow: 0.42 };
  b.box(-6.02, -1.5, -0.45, 6.02, 0.5, 0.45, 'stone#d4cebe');
  b.box(-6.02, 0.5, -0.36, 6.02, 3.9, 0.36, white);
  b.box(-6.02, 3.9, -0.45, 6.02, 4.15, 0.45, white);
  for (let x = -5.5; x < 6; x += 1.1) b.lathe(x, 4.15, 0, [[0.34, 0], [0.4, 0.22], [0.3, 0.55], [0.08, 0.85], [0.02, 1.0]], white, { seg: 4, flat: true });
}
// a clipped Thai "mai dat" tree: a bent trunk carrying round cushions of small leaves, in a stone planter
function bkTopiary(b) {
  const r = rng(57), bark = 'bark#7a6450', tones = ['leaf#5a8a30', 'leaf#3f7026', 'leaf#2f5a1e'];
  b.box(-0.55, -0.4, -0.55, 0.55, 0.5, 0.55, 'stone#d4cebe');
  b.box(-0.65, 0.5, -0.65, 0.65, 0.62, 0.65, 'stone#e4ded0');
  const knees = [V(0, 0.55, 0), V(0.18, 1.3, 0), V(-0.1, 2.0, 0.05), V(0.05, 2.75, 0)];
  for (let i = 0; i < 3; i++) limb(b, knees[i], knees[i + 1], 0.11 - i * 0.02, 0.09 - i * 0.02, bark, 6);
  for (const [from, x, y, z, q] of [[1, -0.75, 1.55, 0.1, 0.38], [1, 0.82, 1.95, -0.1, 0.34], [2, -0.6, 2.5, -0.1, 0.33], [2, 0.6, 2.65, 0.15, 0.3], [3, 0.05, 3.1, 0, 0.46]]) {
    limb(b, knees[from], V(x, y - 0.1, z), 0.05, 0.03, bark, 5);
    leaves(b, r, x, y, z, q, q * 0.62, q, 80, 0.1, tones, { shell: 0.85 });
  }
}
// a gilded bell-shaped chedi on its stepped base
function bkChedi(b, gold = BK_GOLD) {
  for (const [w, y0, y1] of [[13, -0.5, 1.6], [11, 1.6, 3.0], [9.4, 3.0, 4.2]]) b.box(-w / 2, y0, -w / 2, w / 2, y1, w / 2, { l: 'stone', c: '#e8e0cc', glow: 0.2 });
  b.lathe(0, 4.2, 0, [[4.3, 0], [4.3, 0.6], [3.9, 0.7], [3.9, 1.4], [3.5, 1.5], [3.5, 2.2], [3.1, 2.4], [3.45, 4.0], [3.1, 6.2], [2.1, 8.0], [1.2, 9.0]], gold, { seg: 24 });
  b.box(-1.35, 13.2, -1.35, 1.35, 14.4, 1.35, gold);
  b.lathe(0, 14.4, 0, [[0.95, 0], [1.0, 0.3], [0.72, 0.6], [0.8, 0.9], [0.55, 1.2], [0.62, 1.5], [0.4, 1.8], [0.46, 2.1], [0.28, 2.4], [0.32, 2.7], [0.16, 3.0], [0.14, 5.0], [0.3, 5.3], [0.02, 6.8]], gold, { seg: 14 });
}
// a prang: the Khmer-derived corn-cob tower of Thai temples
function bkPrang(b, x, z, h, r, glaze) {
  // white stucco crusted with broken porcelain: from across the river it reads as ivory, flecked, not striped
  // (`glaze`: a tiled prang of one colour, banded in ivory)
  const stucco = { l: 'mosaic', c: glaze || '#f2ecda', glow: glaze ? 0.3 : 0.55 }, band = { l: 'mosaic', c: glaze ? '#f2ecda' : '#cbd2bc', glow: 0.5 }, rose = { l: 'mosaic', c: glaze ? '#d8b25a' : '#e2c8b0', glow: 0.5 }, shade = { l: 'plaster', c: '#8c8676' };
  const big = h > 40;
  // the stepped terraces, each carried by a row of small guardians
  let y = 0, w = r * 2.6;
  for (let i = 0; i < 4; i++) {
    const t = h * 0.074;
    b.box(x - w / 2, y - (i ? 0 : 1), z - w / 2, x + w / 2, y + t, z + w / 2, stucco);
    b.box(x - w / 2 - 0.2, y + t, z - w / 2 - 0.2, x + w / 2 + 0.2, y + t * 1.14, z + w / 2 + 0.2, i % 2 ? rose : band);
    const n = big ? 7 : 3;
    for (let k = -n; k <= n; k++) for (const s of [-1, 1]) {
      const u = (k * w) / (2 * n + 1.4), q = w * 0.016;
      // shadowed recess and figure, under the cornice
      b.box(x + u - q, y + t * 0.18, z + s * (w / 2 + 0.02) - 0.04, x + u + q, y + t * 0.82, z + s * (w / 2 + 0.02) + 0.04, shade);
      b.box(x + s * (w / 2 + 0.02) - 0.04, y + t * 0.18, z + u - q, x + s * (w / 2 + 0.02) + 0.04, y + t * 0.82, z + u + q, shade);
      b.cyl(x + u, y + t * 1.14, z + (s * w) / 2, r * 0.03, r * 0.006, h * 0.028, stucco, { seg: 5 });
      b.cyl(x + (s * w) / 2, y + t * 1.14, z + u, r * 0.03, r * 0.006, h * 0.028, stucco, { seg: 5 });
    }
    y += t * 1.14; w *= 0.82;
  }
  // the four very steep stairs up to the third terrace
  const top = h * 0.074 * 1.14 * 3, steps = big ? 22 : 10;
  for (let i = 0; i < steps; i++) {
    const out = r * (1.62 - (0.72 * i) / steps), q = r * (0.2 - (0.06 * i) / steps), y1 = (top * (i + 1)) / steps, deep = r * 0.1;
    for (const s of [-1, 1]) {
      b.box(x - q, y1 - top / steps - 0.3, z + Math.min(s * out, s * (out - deep)), x + q, y1, z + Math.max(s * out, s * (out - deep)), i % 2 ? shade : stucco);
      b.box(x + Math.min(s * out, s * (out - deep)), y1 - top / steps - 0.3, z - q, x + Math.max(s * out, s * (out - deep)), y1, z + q, i % 2 ? shade : stucco);
    }
  }
  // the ribbed cob: many shallow tiers along a curving profile
  const rings = big ? 22 : 13, body = h * 0.56, y0 = y;
  const radius = (t) => r * 0.74 * (1 - 0.56 * Math.pow(t, 1.7));
  for (let i = 0; i < rings; i++) {
    const t = i / rings, rr_ = radius(t), hh = body / rings;
    b.lathe(x, y, z, [[rr_ * 1.07, 0], [rr_ * 0.95, hh * 0.2], [rr_ * 0.93, hh * 0.82], [rr_ * 1.07, hh]], i % 4 === 2 ? band : i % 4 === 0 ? rose : stucco, { seg: 20, flat: true });
    if (i % 2 === 0) for (let k = 0; k < 8; k++) { const a = (k / 8 + 1 / 16) * TAU; b.cyl(x + Math.cos(a) * rr_ * 1.05, y + hh, z + Math.sin(a) * rr_ * 1.05, r * 0.035, r * 0.005, hh * 0.9, stucco, { seg: 5 }); }
    y += hh;
  }
  // niches with a gilded god on his elephant, facing the four quarters
  if (big) for (let q = 0; q < 4; q++) b.at(x, y0 + body * 0.3, z, q * (Math.PI / 2), () => {
    const d = radius(0.3) * 1.08;
    b.box(-r * 0.17, 0, d - 0.7, r * 0.17, h * 0.085, d + 0.25, stucco);
    b.box(-r * 0.1, 0.4, d + 0.22, r * 0.1, h * 0.065, d + 0.3, shade);
    for (const s of [-1, 1]) b.tri(V(s * r * 0.19, h * 0.085, d + 0.27), V(0, h * 0.135, d + 0.27), V(0, h * 0.085, d + 0.27), s < 0 ? rose : band);
    ball(b, 0, h * 0.026, d + 0.42, r * 0.07, BK_GOLD, { seg: 7, steps: 4 });
    b.cyl(0, h * 0.03, d + 0.42, r * 0.04, r * 0.015, h * 0.03, BK_GOLD, { seg: 6 });
  });
  // the slender crown and its gilded trident
  b.lathe(x, y, z, [[r * 0.34, 0], [r * 0.3, h * 0.025], [r * 0.36, h * 0.033], [r * 0.2, h * 0.06], [r * 0.23, h * 0.07], [r * 0.09, h * 0.1], [r * 0.02, h * 0.115]], stucco, { seg: 14 });
  y += h * 0.11;
  b.cyl(x, y, z, r * 0.02, r * 0.01, h * 0.085, BK_GOLD, { seg: 6 });
  for (const s of [-1, 1]) tube(b, [V(x, y + h * 0.015, z), V(x + s * r * 0.11, y + h * 0.035, z), V(x + s * r * 0.07, y + h * 0.075, z)], r * 0.018, r * 0.004, BK_GOLD, 5);
}
// Wat Arun, the Temple of Dawn: the great prang and its four companions
function bkWatArun(b) {
  b.box(-30, -4, -30, 30, 0.4, 30, 'stone#d8d2c2');
  bkPrang(b, 0, 0, 74, 11);
  for (const x of [-20, 20]) for (const z of [-20, 20]) bkPrang(b, x, z, 32, 4.4);
}
// a yaksha, the giant who guards a temple gate
function bkYaksha(b, skin = '#2e8a54') {
  const gold = BK_GOLD, face = `paint${skin}`, armour = { l: 'mosaic', c: '#b83a2a', glow: 0.3 }, pants = { l: 'mosaic', c: '#2a5a9a', glow: 0.3 };
  b.box(-1.0, -0.5, -0.8, 1.0, 0.8, 0.8, 'stone#e8e2d2');
  for (const s of [-1, 1]) {
    tube(b, [V(s * 0.28, 2.6, 0), V(s * 0.55, 1.85, 0.12), V(s * 0.52, 0.85, 0)], 0.3, 0.19, pants, 9);
    b.box(s * 0.52 - 0.2, 0.8, -0.2, s * 0.52 + 0.2, 1.02, 0.42, gold);
    tube(b, [V(s * 0.66, 3.85, 0), V(s * 0.95, 3.2, 0.25), V(s * 0.24, 2.95, 0.62)], 0.22, 0.14, face, 8);
    ball(b, s * 0.68, 3.92, 0, 0.3, gold, { seg: 9, steps: 5 });
    tube(b, [V(s * 0.68, 3.95, 0), V(s * 1.05, 4.2, 0), V(s * 1.16, 4.55, 0)], 0.12, 0.01, gold, 6);
  }
  limb(b, V(0, 2.45, 0), V(0, 3.2, 0), 0.5, 0.42, armour, 12);
  limb(b, V(0, 3.2, 0), V(0, 4.0, 0), 0.42, 0.62, armour, 12);
  b.lathe(0, 2.45, 0, [[0.56, 0], [0.58, 0.2], [0.5, 0.3]], gold, { seg: 14 });
  b.cyl(0, 1.3, 0.55, 0.06, 0.07, 1.7, gold, { seg: 8 });
  b.lathe(0, 0.82, 0.55, [[0.02, 0], [0.22, 0.2], [0.2, 0.55], [0.07, 0.7]], gold, { seg: 10 });
  ball(b, 0, 4.5, 0.04, 0.4, face, { seg: 12, steps: 8 });
  for (const s of [-1, 1]) {
    ball(b, s * 0.16, 4.58, 0.37, 0.085, 'paint#f4f0e4', { seg: 7, steps: 4 });
    ball(b, s * 0.16, 4.58, 0.44, 0.038, 'paint#141414', { seg: 5, steps: 3 });
    limb(b, V(s * 0.13, 4.3, 0.36), V(s * 0.16, 4.45, 0.46), 0.035, 0.006, 'paint#f4f0e4', 5);
    ball(b, s * 0.42, 4.5, 0, 0.1, gold, { seg: 7, steps: 4 });
  }
  b.box(-0.18, 4.26, 0.3, 0.18, 4.33, 0.41, 'paint#a81c14');
  b.lathe(0, 4.82, 0, [[0.42, 0], [0.46, 0.12], [0.32, 0.22], [0.36, 0.34], [0.22, 0.46], [0.25, 0.58], [0.12, 0.72], [0.14, 0.84], [0.04, 1.2], [0.005, 1.55]], gold, { seg: 14 });
}
// a street shrine heaped with marigolds, incense smoking
function bkShrine(b, rnd) {
  b.box(-1.8, -0.4, -1.8, 1.8, 0.4, 1.8, 'marble');
  for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) b.cyl(x, 0.4, z, 0.09, 0.09, 2.3, BK_GOLD, { seg: 8 });
  kbTierSmall(b, 2.7, 2.4, 2.4, 0.9); kbTierSmall(b, 3.25, 1.6, 1.8, 0.85); kbTierSmall(b, 3.8, 0.9, 1.2, 0.8);
  b.lathe(0, 0.4, 0, [[0.6, 0], [0.55, 0.25], [0.3, 0.35], [0.36, 1.0], [0.18, 1.45], [0.02, 1.9]], BK_GOLD, { seg: 14 });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => {
    for (let i = 0; i < 26; i++) { const u = i / 25, x = -0.9 + 1.8 * u; ball(b, x, 1.0 - 0.3 * Math.sin(u * Math.PI), 0.98, 0.075, i % 5 === 0 ? 'fabric#f8f4e8' : pick(rnd, BK_MARIGOLD), { seg: 5, steps: 3 }); }
  });
  b.box(-0.7, 0.4, 1.25, 0.7, 0.66, 1.6, 'metal#c8a860');
  for (let i = 0; i < 18; i++) { const x = -0.6 + rnd() * 1.2; b.beam(V(x, 0.66, 1.42), V(x + (rnd() - 0.5) * 0.1, 1.0 + rnd() * 0.14, 1.42), 0.008, 'wood#8a3a2a'); ball(b, x, 1.04, 1.42, 0.018, { l: 'paint', c: '#ff8a2a', glow: 3 }, { seg: 4, steps: 2 }); }
}
function bkTuktuk(b, { body = '#1c4a9a', roof = '#f4c41e' } = {}) {
  const paint = { l: 'paint', c: body, rough: 0.3 };
  wheelAt(b, 0, -1.2, 0.28, { w: 0.13 }); for (const s of [-1, 1]) wheelAt(b, s * 0.66, 0.75, 0.28, { w: 0.15 });
  limb(b, V(0, 0.45, -1.2), V(0, 1.0, -0.95), 0.16, 0.12, paint, 8);
  b.box(-0.55, 0.36, -0.9, 0.55, 0.52, 1.2, paint, { bottom: true });
  b.box(-0.62, 0.52, 0.45, 0.62, 0.95, 1.2, paint);
  for (const s of [-1, 1]) b.box(s * 0.62 - 0.05, 0.52, -0.1, s * 0.62 + 0.05, 0.86, 1.2, paint);
  b.box(-0.55, 0.72, 0.62, 0.55, 0.86, 1.02, 'fabric#c8241a');
  b.box(-0.55, 0.86, 0.98, 0.55, 1.3, 1.14, 'fabric#c8241a');
  for (const [x, z] of [[-0.6, -0.55], [0.6, -0.55], [-0.6, 1.16], [0.6, 1.16]]) b.beam(V(x, 0.52, z), V(x, 1.78, z), 0.045, 'metal#c8ccd0');
  b.hip(0, 1.78, 0.3, 1.36, 1.95, 0.2, { l: 'fabric', c: roof }, { over: 0.06, lift: 0, sag: 0 });
  b.box(-0.72, 1.7, -0.72, 0.72, 1.8, 1.32, { l: 'paint', c: body });
  b.beam(V(-0.6, 1.5, -0.6), V(0.6, 1.5, -0.6), 0.03, 'metal#c8ccd0');
  b.quad(V(-0.55, 1.0, -0.8), V(0.55, 1.0, -0.8), V(0.55, 1.6, -0.62), V(-0.55, 1.6, -0.62), 'glass#8ab4c8', { double: true });
  b.box(-0.1, 0.92, -1.3, 0.1, 1.06, -1.2, { l: 'glass', c: '#fff4d8', glow: 2 });
  for (const x of [-0.5, 0.5]) b.box(x - 0.09, 0.62, 1.2, x + 0.09, 0.76, 1.24, { l: 'paint', c: '#d8201a', glow: 1.6 });
  for (let x = -0.55; x <= 0.56; x += 0.22) ball(b, x, 1.68, -0.73, 0.035, { l: 'paint', c: '#7affb0', glow: 3 }, { seg: 4, steps: 2 });
}
function bkExpressBoat(b, rnd, flag) {
  b.hull(0, 0, 0, 22, 4.2, 1.3, 'paint#e8e2cc', { sheer: 0.8, rim: `paint${flag}`, deck: 'wood#8a6a48' });
  for (const x of [-7, -3.5, 0, 3.5, 6]) for (const z of [-1.8, 1.8]) b.beam(V(x, 1.3, z), V(x, 3.3, z), 0.07, 'metal#c8ccd0');
  b.gable(-0.5, 3.3, 0, 15, 4.2, 0.55, `metal${flag}`, { over: 0.3 });
  for (let i = 0; i < 12; i++) person(b, rnd, -6 + i * 1.05, 1.25, (i % 2 ? 1 : -1) * (0.6 + rnd() * 0.8), { pose: i % 3 ? 'sit' : 'stand' }, rnd() * 6);
  b.beam(V(9.4, 1.4, 0), V(9.4, 3.6, 0), 0.05, 'metal#c8ccd0');
  b.quad(V(9.4, 2.9, 0), V(8.5, 2.9, 0.1), V(8.5, 3.55, 0.1), V(9.4, 3.55, 0), `fabric${flag}`, { double: true });
}
function bkRiceBarge(b) {
  b.hull(0, 0, 0, 20, 6, 2.0, 'wood#6a3c22', { sheer: 1.1, rim: 'paint#c8961e', deck: 'wood#7a5030' });
  b.gable(-2, 1.9, 0, 12, 5.0, 1.6, 'thatch#b89c5c', { over: 0.25, wall: 'wood#8a5c34' });
  for (const x of [-7.6, 4.2]) b.facade({ x0: x - 0.6, x1: x + 0.6, y0: 1.9, z: 2.5, floors: 1, fh: 1.2, bays: 1, wall: 'wood#8a5c34', win: 'shutters#c8381c', ww: 0.6, wh: 0.6, cornice: false });
}

const BANGKOK_PRINTS = (h) => ({
  chinagate: [[-6, 6, -14, 14]], giantswing: [[-110, 50, h + 2, h + 58]], shrine: [[-5, 5, h + 1, h + 9]],
  palacewall: [[-8, 240, h + 5, h + 10]], watphrakaew: [[-70, 110, h + 14, h + 70]], goldchedis: [[-14, 66, h + 4, h + 28]],
});

function bangkokInit(assets, kit) {
  const board = boardMaker(kit), vboard = vertical(kit);
  const P = partsFor(kit, 'bk');
  const shops = [
    board('和成興大金行', { w: 5.2, h: 0.85, bg: '#a81410', fg: '#ffd84a', lit: 0.95 }),
    board('ห้างทอง · 金行', { w: 5.2, h: 0.85, bg: '#c81a14', fg: '#ffe27a', lit: 0.95 }),
    board('燕窩 รังนก', { w: 5.2, h: 0.85, bg: '#14503a', fg: '#ffe9a0', lit: 0.9 }),
    board('ก๋วยจั๊บ · 粿汁', { w: 5.2, h: 0.85, bg: '#7a1c0c', fg: '#ffffff', lit: 0.85 }),
    board('茶行 · ร้านชา', { w: 5.2, h: 0.85, bg: '#3a2414', fg: '#f4e4c0', lit: 0.7 }),
    board('ร้านยาจีน · 藥行', { w: 5.2, h: 0.85, bg: '#e8dcc0', fg: '#8a1410', lit: 0.6 }),
  ];
  const blades = [vboard('金行', { w: 0.9, step: 0.8, bg: '#b81410' }), vboard('燕窩', { w: 0.9, step: 0.8, bg: '#c8641a' }), vboard('海鮮酒樓', { w: 0.8, step: 0.72, bg: '#14503a' }), vboard('大酒店', { w: 0.8, step: 0.75, bg: '#14355a' }), vboard('茶樓', { w: 0.9, step: 0.8, bg: '#7a1456' })];
  const food = [
    board(['ผัดไทย', 'PAD THAI'], { w: 2.2, h: 0.62, bg: '#a81c14' }),
    board(['ซีฟู้ด', '海鮮'], { w: 2.2, h: 0.62, bg: '#14355a' }),
    board(['ข้าวเหนียวมะม่วง', 'MANGO STICKY RICE'], { w: 2.2, h: 0.62, bg: '#c8861a', fg: '#2a1404' }),
    board(['บะหมี่เกี๊ยว', '雲吞麵'], { w: 2.2, h: 0.62, bg: '#1c5a30' }),
    board(['น้ำทับทิม', 'POMEGRANATE'], { w: 2.2, h: 0.62, bg: '#8a1a2a' }),
  ];
  const names = {
    gate: board('聖壽無疆', { w: 7, h: 1.3, bg: '#8a120c', fg: '#f4cc50', size: 0.9, lit: 0.8 }),
    pier: board(['ท่าเตียน', 'THA TIEN PIER'], { w: 3.4, h: 1.0, bg: '#14355a', fg: '#ffffff', lit: 0.7 }),
    flowers: board(['ปากคลองตลาด', 'FLOWER MARKET'], { w: 4.4, h: 1.1, bg: '#7a1456', fg: '#ffe6a8', lit: 0.85 }),
    street: board(['ถนนเยาวราช', 'Yaowarat Rd. · 耀華力路'], { w: 3.2, h: 0.95, bg: '#14503a', fg: '#ffffff', lit: 0.4 }),
  };

  // open shops: a fitted room close up, its glowing back wall further off
  const shopPart = (name, seed, v, sign, blade, trade) => P.lod(name, (b, far) => bkShop(b, kit.rng(seed), v, sign, blade, far ? null : { rnd: kit.rng(seed + 40), trade }));
  for (let v = 0; v < 3; v++) shopPart(`shop${v}`, 601 + v, v, shops[v], blades[v], ['gold', 'gold', 'nest'][v]);
  for (let v = 0; v < 3; v++) shopPart(`shopb${v}`, 605 + v, v, shops[v + 3], blades[(v + 3) % 5], ['food', 'tea', 'herb'][v]);
  for (let v = 0; v < 3; v++) shopPart(`old${v}`, 610 + v, v, null, null, ['store', 'tea', 'store'][v]);
  P.forest('tamarind', { species: 'tamarind', h: 8.5 });
  P.forest('raintree', { species: 'raintree', h: 10 });
  P.forest('treefar', { species: 'camphor', h: 9, lod: 1.8 });
  P.forest('palm', { species: 'palm', h: 9 });
  P.small('pot', (b) => {
    b.lathe(0, 0, 0, [[0.28, 0], [0.4, 0.45], [0.36, 0.55]], 'paint#8a5a3a', { seg: 12 });
    sprout(b, 0, 0.5, 0, 0.75, 'azalea', { w: 1.05 });
  });
  P.add('wall', (b) => bkPalaceWall(b));
  P.add('chedi', (b) => bkChedi(b));
  P.add('wat', (b) => kbWat(b));
  P.add('arun', (b) => bkWatArun(b), { castShadow: false });
  P.add('prang', (b) => bkPrang(b, 0, 0, 24, 3.4));
  ['#ece6d2', '#c2564a', '#3f6cb4', '#3f8c62', '#d09a2c'].forEach((glaze, i) => P.add(`prang${i}`, (b) => bkPrang(b, 0, 0, 24, 3.4, glaze)));
  P.add('yaksha', (b) => bkYaksha(b));
  P.add('yaksha2', (b) => bkYaksha(b, '#e8e4d8'));
  P.add('tuktuk', (b) => bkTuktuk(b));
  P.add('tuktuk2', (b) => bkTuktuk(b, { body: '#1c7a4a' }));
  P.add('boat', (b) => bkExpressBoat(b, kit.rng(632), '#f08a1c'));
  P.add('boat2', (b) => bkExpressBoat(b, kit.rng(633), '#e8c81e'));
  P.add('barge', (b) => bkRiceBarge(b));
  P.add('longtail', (b) => kbLongtail(b, kit.rng(634), { canopy: '#c8582c' }));
  P.add('farbank', (b) => {
    // old Thonburi across the river: stilt houses, trees and a few temple roofs
    b.box(-40, -6, -6, 40, 1.7, 4, 'stone#8f887a');
    const r = kit.rng(635);
    for (let x = -36; x <= 36; x += 9) {
      if (r() < 0.55) { b.box(x - 3.6, 1.7, -3, x + 3.6, 4.4, 3, `wood${pick(r, ['#c8b898', '#a88a6a', '#8ab4ac'])}`); b.gable(x, 4.4, 0, 7.2, 6, 1.8, { l: 'metal', c: pick(r, ['#b4502c', '#3a7a9a', '#8a8a86']), rough: 0.5 }, { over: 0.5, wall: 'wood#a88a6a' }); for (const dx of [-2, 0.6]) b.quad(V(x + dx, 2.4, 3.02), V(x + dx + 1.2, 2.4, 3.02), V(x + dx + 1.2, 3.7, 3.02), V(x + dx, 3.7, 3.02), 'window'); }
      else for (let k = 0; k < 2; k++) sprout(b, x - 2 + k * 4, 1.7, -2 + r() * 3, 5.5 + r() * 3, 'tamarind');
      ball(b, x + 4, 2.6, 3.6, 0.36, { l: 'paint', c: '#ffd890', glow: 3 }, { seg: 5, steps: 3 });
    }
  });
  for (let v = 0; v < 3; v++) P.add(`tower${v}`, (b) => glassTower(b, [28, 34, 26][v], [26, 24, 26][v], [110, 80, 160][v], { tint: ['#a0c4cc', '#d8c090', '#8aa4c4'][v], steps: [2, 1, 3][v], plan: ['round', 'box', 'cut'][v], top: ['drum', 'mast', 'frame'][v], accent: [null, '#ffc86a', '#6ab8ff'][v] }));
  P.add('topiary', (b) => bkTopiary(b));
  P.add('viaduct', (b) => {
    // 24 m of the Skytrain: a single row of concrete piers carrying the deck
    // the planted screens Bangkok hangs on its piers
    const green = kit.rng(91);
    for (const [ax, at] of [['x', 1.02], ['x', -1.02], ['z', 1.42], ['z', -1.42]]) {
      const half = ax === 'x' ? 1.15 : 0.75, out = at + Math.sign(at) * 0.07;
      if (ax === 'x') b.box(Math.min(at, out), 1.7, -half - 0.1, Math.max(at, out), 8.2, half + 0.1, 'leaf#2f4e1e');
      else b.box(-half - 0.1, 1.7, Math.min(at, out), half + 0.1, 8.2, Math.max(at, out), 'leaf#2f4e1e');
      for (let i = 0; i < 46; i++) {
        const u = -half + green() * half * 2, y = 1.8 + green() * 6.3, w = out + Math.sign(at) * 0.06;
        leaves(b, green, ax === 'x' ? w : u, y, ax === 'x' ? u : w, ax === 'x' ? 0.07 : 0.24, 0.24, ax === 'x' ? 0.24 : 0.07, 5, 0.15, Math.sin(u * 2 + y * 1.7) > 0.45 ? ['leaf#8aaa3a', 'leaf#6a8a2a', 'leaf#a86a7a'] : ['leaf#4f8030', 'leaf#3a6622', 'leaf#66982e'], { shell: 0.6 });
      }
    }
    b.box(-1.0, -0.5, -1.4, 1.0, 10.4, 1.4, { l: 'concrete', c: '#c0bcb2', glow: 0.1 });
    b.box(-1.6, 10.4, -4.6, 1.6, 11.6, 4.6, 'concrete#b4b0a6', { bottom: true });
    b.box(-12.05, 11.6, -4.8, 12.05, 12.9, 4.8, { l: 'concrete', c: '#c8c4ba', glow: 0.1 }, { bottom: true });
    for (const z of [-4.7, 4.7]) b.box(-12.05, 12.9, z - 0.15, 12.05, 14.0, z + 0.15, 'concrete#d0ccc2');
    for (const z of [-2.3, 2.3]) for (const dz of [-0.75, 0.75]) b.box(-12, 12.9, z + dz - 0.06, 12, 13.02, z + dz + 0.06, 'metal#6a6e74');
    for (const x of [-6, 6]) b.box(x - 1.4, 11.5, -0.4, x + 1.4, 11.62, 0.4, { l: 'glass', c: '#fff0d0', glow: 2 });
  });
  P.add('train', (b) => {
    // one car of the elevated train, plain white and blue
    b.box(-1.55, 0.5, -10.6, 1.55, 3.7, 10.6, 'paint#e8e8ea', { bottom: true });
    for (const s of [-1, 1]) {
      b.box(s * 1.56 - 0.01, 1.7, -10.3, s * 1.56 + 0.01, 2.9, 10.3, { l: 'glass', c: '#c8e0f0', glow: 0.9 });
      for (let z = -9; z <= 9; z += 3.6) b.box(s * 1.58 - 0.01, 0.8, z - 0.65, s * 1.58 + 0.01, 2.95, z + 0.65, 'metal#9aa4ae');
      b.box(s * 1.57 - 0.01, 1.3, -10.6, s * 1.57 + 0.01, 1.62, 10.6, 'paint#1c3a7a');
    }
    for (const z of [-7, 7]) b.box(-1.2, 0.05, z - 1.4, 1.2, 0.5, z + 1.4, 'metal#2a2c30');
  });
  P.add('lamp', (b) => {
    b.cyl(0, -0.2, 0, 0.13, 0.08, 8, 'metal#4a5a52', { seg: 8 });
    b.beam(V(0, 7.4, 0), V(0, 8, 1.5), 0.08, 'metal#4a5a52');
    b.box(-0.18, 7.84, 1.35, 0.18, 8.04, 1.95, 'metal#4a5a52').box(-0.14, 7.8, 1.45, 0.14, 7.86, 1.88, { l: 'glass', c: '#ffe8b8', glow: 2.6 });
  });
  P.add('pole', (b) => {
    b.box(-0.16, -0.3, -0.16, 0.16, 9.4, 0.16, 'concrete#c8c4bc');
    for (const y of [8.9, 8.2, 6.4]) b.box(-0.6, y, -0.05, 0.6, y + 0.12, 0.05, 'metal#6a6e74');
    b.box(0.2, 6.6, -0.3, 0.7, 7.5, 0.3, 'paint#8a8e94');
    for (let i = 0; i < 7; i++) { const a = i * 0.9; b.beam(V(Math.cos(a) * 0.5, 6.5, Math.sin(a) * 0.2), V(Math.cos(a + 0.9) * 0.5, 6.5 + Math.sin(a * 3) * 0.2, Math.sin(a + 0.9) * 0.2), 0.035, 'paint#14141a'); }
  });

  const populate = (f) => {
    keepClear(f, BANGKOK, BANGKOK_PRINTS);
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, pave = f.half + sg.pavement, y = f.roadY(s);
      // Sanam Luang is one mown lawn: no scrub and no wild tufts on it
      if (id === 'palace' && s % 10 === 0) f.reserve(s, s + 10, -112, -13.5);
      // the whitewashed palace wall goes on past the temple
      if (s >= 2840 && s < 3600 && s % 12 === 0 && Math.abs(s - 3130) > 14 && f.free(s, f.half + 8, 0.5)) f.put('bk_wall', s, f.half + 8, { face: 'road', y: f.roadY(s) - 0.1 });
      if (id === 'yaowarat' || id === 'oldtown') {
        // (the wires are buried around the royal field and the palace)
        if (s % 30 === 4 && s < 2260) {
          const d = f.half + 0.7;
          f.put('bk_pole', s, d, { y: y - 0.05 });
          if (s + 30 < f.s0 + f.length) for (let k = 0; k < 7; k++) f.cable([s, d + (k % 3) * 0.4 - 0.4, y + 8.9 - k * 0.38], [s + 30, d + ((k + 1) % 3) * 0.4 - 0.4, y + 8.9 - k * 0.38], { sag: 0.3 + (k % 3) * 0.18, radius: 0.016, color: '#101014' });
        }
        if (s % 9 === 4) for (const side of [-1, 1]) {
          const d = side * (pave + 4.4);
          if (!f.free(s, d, 4.4)) continue;
          const v = (hash(s * 1.7 + side * 3) * 3) | 0, w = [8, 10, 7][v];
          // the two sets of trades take turns by the stretch: each build in a chunk costs its own draws
          const part = id === 'oldtown' ? `bk_old${v}` : f.k % 2 ? `bk_shopb${v}` : `bk_shop${v}`;
          f.put(part, s, d, { face: 'road', y: y - 0.08, scale: [9.05 / w, 0.96 + hash(s + side) * 0.14, 1] });
          f.reserve(s - 4.5, s + 4.5, d - 4, d + 4);
        }
        if (id === 'yaowarat' && s % 44 === 22) f.put(`bk_tower${(hash(s) * 3) | 0}`, s, (hash(s * 7) < 0.5 ? -1 : 1) * (48 + hash(s * 3) * 30), { face: 'road', y: y - 0.2, scale: 0.6 });
      } else if (s % 32 === 12) for (const side of [-1, 1]) {
        if (id === 'sukhumvit' && side < 0) continue;
        f.put('bk_lamp', s, side * (f.half + 0.5), { y: y - 0.05, rot: f.heading(s) - side * Math.PI / 2 });
      }
      if (id === 'river') {
        if (s % 12 === 6 && s > 3740 && s < 4830) f.build((b) => { b.box(-6, -4.5, -0.5, 6, 0.3, 0.5, 'stone#b4aea0'); rail(b, -6, 6, 0, { mat: 'metal#2a3a34', gap: 2, y: 0.3, h: 0.9 }); }, s, -23.6, { face: 'road', y });
        // (a gap in the far bank where the great temple stands)
        if (s % 80 === 40 && s > 3760 && s < 4800 && Math.abs(s - 4400) > 70) f.put('bk_farbank', s, -228, { face: 'road', y: -1.5 });
        // the old shop terraces of Rattanakosin face the river, broken by side lanes
        if (s % 9 === 4 && hash(Math.floor(s / 45) * 3.1) > 0.2) { const d = pave + 5; if (f.free(s, d, 3)) { const v = (hash(s * 1.7) * 3) | 0; f.put(`bk_old${v}`, s, d, { face: 'road', y: y - 0.08, scale: [9.05 / [8, 10, 7][v], 1, 1] }); } }
        if (s % 34 === 17) { const d = f.half + 24 + hash(s) * 8; if (f.free(s, d, 8)) f.put(`bk_old${(hash(s) * 3) | 0}`, s, d, { face: 'road', y: y - 0.1 }); }
      }
      if (id === 'sukhumvit') {
        if (s % 24 === 12 && s < 5780) f.put('bk_viaduct', s, -(f.half + 5.2), { y: y - 0.05, rot: f.heading(s) - Math.PI / 2 });
        if (s % 30 === 6) for (const side of [-1, 1]) {
          const d = side * (pave + 22 + hash(s + side) * 12);
          if (f.free(s, d, 12)) f.put(`bk_tower${(hash(s * 3 + side) * 3) | 0}`, s, d, { face: 'road', y: y - 0.2, scale: 0.8 });
        }
        if (s % 9 === 4) { const d = pave + 5; if (f.free(s, d, 4)) { const v = (hash(s * 1.7) * 3) | 0; f.put(`bk_old${v}`, s, d, { face: 'road', y: y - 0.08, scale: [9.05 / [8, 10, 7][v], 1, 1] }); } }
      }
    }
  };

  const stall = (f, s, d, i) => f.build((b) => {
    const r = kit.rng(660 + i);
    stallFrame(b, r, { cloth: ['#b8241a', '#14505a', '#2a6a1c', '#c8861a', '#7a1456'][i % 5], goods: [['#e8a02a', '#c8541a'], ['#d8c41e', '#6a9a2a'], ['#a8241a', '#e8d4a8']][i % 3], board: food[i % 5] });
    for (const x of [-0.7, 0.55]) b.cyl(x, 0, 1.3, 0.15, 0.19, 0.44, i % 2 ? 'paint#c8241a' : 'paint#2a6ab0', { seg: 9 });
    b.cyl(-1.6, 0, 0.2, 0.3, 0.26, 0.5, 'metal#8a8e94', { seg: 10 }); ball(b, -1.6, 0.56, 0.2, 0.2, { l: 'paint', c: '#ffb060', glow: 1.4 }, { seg: 8, steps: 4, sy: 0.3 });
  }, s, d, { face: 'road', y: f.roadY(s) - 0.06 });
  const events = {
    neonrow(f) {
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 3.0, 0), 0.1, 'metal#4a5a52'); b.sign(names.street, 0, 2.95, 0.07, { width: 2.8 }); }, f.at, f.half + 1.2, { face: 'driver', y: f.roadY(f.at) - 0.1 });
      // the sellers' red lanterns strung across the middle of the street
      for (const ds of [8, 26, 44]) {
        const s = f.at + ds, y = f.roadY(s) + 8.2;
        const line = f.cable([s, -(f.half + 1), y + 0.4], [s, f.half + 1, y + 0.4], { sag: 0.5, radius: 0.012, parts: 12 });
        for (let i = 1; i < 12; i++) f.put('bk_lantern', s, -(f.half + 1) + (i * (f.half + 1) * 2) / 12, { y: line[i].y - 0.56 });
      }
    },
    goldshop(f) {
      // the gold dealers' red and gilt fronts
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { const s = f.at + k * 10, d = side * (f.half + 7.6); f.put(`bk_shop${k % 2}`, s, d, { face: 'road', y: f.roadY(s) - 0.08, scale: [1.14, 1, 1] }); f.reserve(s - 5, s + 5, d - 4, d + 4); }
    },
    foodstalls(f) {
      for (let i = 0; i < 6; i++) stall(f, f.at + i * 4.4, f.half + 1.7, i + (f.at | 0));
      for (let i = 0; i < 3; i++) stall(f, f.at + 8 + i * 4.4, -(f.half + 1.7), i + 3 + (f.at | 0));
    },
    chinagate(f) {
      f.put('bk_chinagate', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) });
    },
    tuktukrank(f) {
      for (let i = 0; i < 6; i++) f.put(i % 2 ? 'bk_tuktuk2' : 'bk_tuktuk', f.at + i * 3.6, -(f.half + 1.1), { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) + Math.PI + 0.2 });
    },
    oldshophouses(f) {
      for (let k = 0; k < 6; k++) { const s = f.at + k * 9, d = -(f.half + 7); f.put(`bk_old${k % 3}`, s, d, { face: 'road', y: f.roadY(s) - 0.08, scale: [1.05, 1, 1] }); f.reserve(s - 4.5, s + 4.5, d - 4, d + 4); }
      for (let k = 0; k < 14; k++) f.put('bk_pot', f.at + k * 3.4, -(f.half + 2.4), { y: f.roadY(f.at + k * 3.4) - 0.1, rot: k });
    },
    giantswing(f) {
      // the Giant Swing stands on its island; Wat Suthat's roofs rise behind it
      f.put('bk_swing', f.at, f.half + 14, { y: f.roadY(f.at) - 0.1, rot: f.heading(f.at) - 0.6 });
      f.put('bk_wat', f.at + 26, f.half + 36, { face: 'road', y: f.roadY(f.at) - 0.1, scale: 1.7 });
      for (let i = 0; i < 6; i++) { const s = f.at - 30 + i * 12; f.put('bk_pot', s, f.half + 5, { y: f.roadY(s) - 0.1, scale: 1.3 }); }
    },
    bodhi(f) {
      // a sacred fig by the pavement, wrapped in lengths of coloured cloth, garlands at its foot
      const s = f.at, d = -(f.half + 6.2), y = f.roadY(s) - 0.1;
      const tree = f.build((b) => {
        const r = kit.rng(671);
        b.cyl(0, -0.3, 0, 2.1, 2.1, 0.75, 'plaster#f4f0e4', { seg: 20 }).cyl(0, 0.45, 0, 2.25, 2.25, 0.12, 'stone#d8d2c2', { seg: 20 });
        const tones = ['fabric#e8307a', 'fabric#f4c41e', 'fabric#2a9a58', 'fabric#e8681a', 'fabric#f4f0e4', 'fabric#c8241a'];
        for (let i = 0; i < 6; i++) b.cyl(0, 1.25 + i * 0.16, 0, 0.62 - i * 0.012, 0.61 - i * 0.012, 0.17, tones[i], { seg: 14, cap: false });
        for (let i = 0; i < 24; i++) { const a = r() * TAU, len = 0.4 + r() * 0.5; b.quad(V(Math.cos(a) * 0.64, 1.3, Math.sin(a) * 0.64), V(Math.cos(a + 0.14) * 0.64, 1.3, Math.sin(a + 0.14) * 0.64), V(Math.cos(a + 0.14) * 0.72, 1.3 - len, Math.sin(a + 0.14) * 0.72), V(Math.cos(a) * 0.72, 1.3 - len, Math.sin(a) * 0.72), tones[i % 6], { double: true }); }
        limb(b, V(0, 0.4, 0), V(0.1, 3.4, 0), 0.6, 0.42, 'bark#8a7a68', 12);
        for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; ball(b, Math.cos(a) * 2.17, 0.5 - 0.12 * Math.abs(Math.sin(i * 0.8)), Math.sin(a) * 2.17, 0.075, i % 6 === 0 ? 'fabric#f8f4e8' : BK_MARIGOLD[i % 3], { seg: 5, steps: 3 }); }
      }, s, d, { face: 'road', y });
      tree.geometry.userData.sprouts = [{ at: V(0.1, 1.6, 0), species: 'banyan', h: 9 }];
      f.put('bk_shrine', s + 6, -(f.half + 5.2), { face: 'road', y, scale: 0.7 });
      f.reserve(s - 7, s + 9, -(f.half + 12), -(f.half + 1));
    },
    spiritrow(f) {
      // a row of spirit houses under the palace trees, each with its garlands
      for (let i = 0; i < 6; i++) f.put('bk_spirit', f.at + i * 2.6, -(f.half + 3.2), { face: 'road', y: f.roadY(f.at + i * 2.6) - 0.1, scale: 0.8 + (i % 3) * 0.12 });
      for (let i = 0; i < 7; i++) f.put('bk_pot', f.at - 1.3 + i * 2.6, -(f.half + 2.4), { y: f.roadY(f.at - 1.3 + i * 2.6) - 0.1, rot: i });
    },
    shrine(f) {
      f.put('bk_shrine', f.at, f.half + 6, { face: 'road', y: f.roadY(f.at) - 0.08 });
      for (const ds of [-2.6, 2.6]) f.put('bk_pot', f.at + ds, f.half + 3.6, { y: f.roadY(f.at) - 0.1, scale: 1.4 });
    },
    sanamluang(f) {
      for (let k = 0; k < 16; k++) { const s = f.at + k * 9, y = f.roadY(s) - 0.1; f.put('bk_tamarind', s, f.half + 7.5, { y, rot: k, scale: 0.85 }); f.put('bk_tamarind', s, -(f.half + 7.5), { y, rot: k * 2, scale: 0.85 }); }
      // the kites of the dry season over the royal field
      const flying = [0, 1, 2, 3, 4, 5].map((i) => {
        const s = f.at + 30 + i * 22, side = i % 2 ? 1 : -1;
        const m = f.build((b) => {
          const c = ['#c8241a', '#f4c41e', '#2a6ab0', '#e858a8'];
          // the five-pointed chula
          const pts = [V(0, 1.7, 0), V(1.5, 0.35, 0), V(0.85, -1.2, 0), V(-0.85, -1.2, 0), V(-1.5, 0.35, 0)];
          for (let k = 0; k < 5; k++) { b.tri(V(0, 0, 0), pts[k], pts[(k + 1) % 5], `fabric${c[(i + k) % 4]}`); b.tri(V(0, 0, 0), pts[(k + 1) % 5], pts[k], `fabric${c[(i + k) % 4]}`); b.beam(V(0, 0, 0), pts[k], 0.04, 'thatch#c8b060'); }
          for (let k = 0; k < 9; k++) b.blade(V(Math.sin(k) * 0.2, -1.2 - k * 0.5, 0), V(Math.sin(k + 0.7) * 0.2 - 0.09, -1.7 - k * 0.5, 0), V(Math.sin(k + 0.7) * 0.2 + 0.09, -1.7 - k * 0.5, 0), `fabric${c[(k + i) % 4]}`);
        }, s, side * (24 + (i % 3) * 12), { y: f.roadY(s) + 17 + (i % 3) * 6 });
        return { m, home: m.position.clone(), i };
      });
      return { update: ({ t }) => { for (const { m, home, i } of flying) { m.position.set(home.x + Math.sin(t * 0.7 + i * 2) * 2.2, home.y + Math.sin(t + i) * 1.2, home.z); m.rotation.z = Math.sin(t * 0.8 + i * 3) * 0.2; } } };
    },
    palacewall(f) {
      for (let k = 0; k < 20; k++) { const s = f.at + k * 12; f.put('bk_wall', s, f.half + 8, { face: 'road', y: f.roadY(s) - 0.1 }); }
      for (let k = 0; k < 24; k++) f.put('bk_topiary', f.at + 5 + k * 10, f.half + 6.3, { y: f.roadY(f.at + 5 + k * 10) - 0.1, rot: k * 1.7, scale: 0.92 + (k % 3) * 0.08 });
    },
    watphrakaew(f) {
      // the royal temple seen over the palace wall: layered roofs, golden chedi, prang
      f.put('bk_wat', f.at - 34, f.half + 34, { face: 'road', y: f.roadY(f.at) + 0.6, scale: 1.55 });
      f.put('bk_chedi', f.at + 6, f.half + 32, { y: f.roadY(f.at) + 0.4, scale: 1.45 });
      f.put('bk_wat', f.at + 46, f.half + 40, { face: 'road', y: f.roadY(f.at) + 0.6, scale: 1.25 });
      // the row of small prangs inside the wall, each glazed in its own colour
      for (let i = 0; i < 5; i++) f.put(`bk_prang${i}`, f.at + 66 + i * 9, f.half + 17, { y: f.roadY(f.at) - 0.1, scale: 0.55 });
    },
    yakshagate(f) {
      for (const [ds, part] of [[-6, 'bk_yaksha'], [6, 'bk_yaksha2']]) f.put(part, f.at + ds, f.half + 5.6, { face: 'road', y: f.roadY(f.at) - 0.1, scale: 1.15 });
      f.build((b) => {
        for (const s of [-1, 1]) b.box(s * 3 - 0.55, -0.5, -0.55, s * 3 + 0.55, 5.6, 0.55, 'plaster#fbf8ee');
        b.box(-3.6, 5.6, -0.6, 3.6, 6.2, 0.6, BK_GOLD, { bottom: true });
        b.quad(V(-2.4, 0, -0.1), V(2.4, 0, -0.1), V(2.4, 5.6, -0.1), V(-2.4, 5.6, -0.1), 'door#a81c14');
        kbTier(b, 6.2, 6.4, 1.6, 2.0);
        b.lathe(0, 8.2, 0, [[0.8, 0], [0.7, 0.5], [0.4, 0.8], [0.45, 1.3], [0.2, 1.9], [0.02, 3.2]], BK_GOLD, { seg: 12 });
      }, f.at, f.half + 8, { face: 'road', y: f.roadY(f.at) - 0.1 });
    },
    goldchedis(f) {
      for (let k = 0; k < 4; k++) { f.put('bk_chedi', f.at + k * 17, f.half + 20, { y: f.roadY(f.at) - 0.1, scale: 0.7 }); }
      for (let k = 0; k < 8; k++) f.put('bk_tamarind', f.at - 10 + k * 11, f.half + 6, { y: f.roadY(f.at) - 0.1, rot: k, scale: 0.6 });
    },
    pier(f) {
      f.build((b) => {
        b.box(-9, -3.5, -5, 9, 0.2, 5, 'wood#8a6a48');
        for (const x of [-8, -2.6, 2.6, 8]) for (const z of [-4.4, 4.4]) b.cyl(x, 0.2, z, 0.14, 0.14, 3.2, 'metal#e4e0d4', { seg: 8 });
        b.gable(0, 3.4, 0, 18, 10, 1.6, { l: 'metal', c: '#a8341c', rough: 0.5 }, { over: 0.4, wall: 'wood#c8a878' });
        b.sign(names.pier, 0, 3.0, 5.2, { width: 3.6, back: true });
        for (const x of [-5.6, 0, 5.6]) b.at(x, 0.2, -2.6, 0, () => bench(b));
      }, f.at, -30.5, { face: 'road', y: 0.6 });
      return movers(f, P.parts, [{ part: 'bk_boat', s: f.at + 2, d: -39, y: -0.5, rot: Math.PI / 2, step: bob(0.08, 1) }]);
    },
    watarun(f) {
      f.put('bk_arun', f.at + 420, -262, { y: 1.1, rot: f.heading(f.at + 420) + Math.PI / 2, scale: 1.45 });
      for (const ds of [300, 330, 510, 545]) f.put('bk_wat', f.at + ds, -238, { face: 'road', y: 0.5, scale: 1.1 });
    },
    barges(f) {
      return movers(f, P.parts, [0, 1, 2, 3].map((i) => ({ part: 'bk_barge', s: f.at + i * 24, d: -(85 + (i % 2) * 6), y: -0.5, rot: Math.PI / 2, step: (t, m, home) => { m.position.z = home.z - (((t * 1.7 + i * 1) % 200) - 100); } })));
    },
    expressboats(f) {
      return movers(f, P.parts, [['bk_boat', 0, 50], ['bk_boat2', 1, 120], ['bk_longtail', 2, 70], ['bk_boat', 3, 160], ['bk_longtail', 4, 42]].map(([part, i, d]) => ({ part, s: f.at + i * 45, d: -d, y: -0.5, rot: i % 2 ? -Math.PI / 2 : Math.PI / 2, step: cruise(100, 5 - (i % 3), i * 0.21) })));
    },
    dinnercruise(f) {
      return movers(f, P.parts, [0, 1].map((i) => ({ part: 'bk_dinner', s: f.at + i * 80, d: -(100 + i * 40), y: -0.5, rot: i ? -Math.PI / 2 : Math.PI / 2, step: cruise(80, 2, i * 0.4) })));
    },
    flowermarket(f) {
      f.build((b) => { for (const x of [-3.4, 3.4]) b.beam(V(x, 0, 0), V(x, 3.8, 0), 0.14, 'metal#7a2a5a'); b.sign(names.flowers, 0, 3.6, 0.1, { width: 4.6 }); }, f.at - 6, -(f.half + 3), { face: 'driver', y: f.roadY(f.at) - 0.1 });
      for (let k = 0; k < 6; k++) f.build((b) => {
        const r = kit.rng(680 + k);
        for (const [x, z] of [[-2, -0.9], [2, -0.9], [-2, 0.9], [2, 0.9]]) b.beam(V(x, 0, z), V(x, 2.5, z), 0.06, 'metal#8a8e94');
        b.quad(V(-2.2, 2.3, 1.4), V(2.2, 2.3, 1.4), V(2.2, 2.75, -1), V(-2.2, 2.75, -1), `fabric${['#2a6ab0', '#c8361c', '#2a7a4a'][k % 3]}`, { double: true });
        b.box(-2, 0.6, -0.6, 2, 0.7, 0.8, 'wood#8a6a48', { bottom: true });
        // heaps of garlands: marigold, jasmine, rose and orchid
        const heaps = [BK_MARIGOLD, ['fabric#fbf8ee', 'fabric#f4f0e0', 'fabric#e8f0d8'], ['fabric#d81c3a', 'fabric#b81030', 'fabric#e8506a'], BK_MARIGOLD, ['fabric#a84ac8', 'fabric#d87ae0', 'fabric#8a2aa8']];
        for (let i = 0; i < 5; i++) leaves(b, r, -1.6 + i * 0.8, 0.9, 0.15, 0.38, 0.24, 0.5, 150, 0.085, heaps[(i + k) % 5], { shell: 0.6 });
        for (let i = 0; i < 9; i++) { const x = -1.9 + i * 0.47; for (let j = 0; j < 9; j++) ball(b, x, 2.2 - j * 0.11, 0.85, 0.045, j % 4 === 3 ? 'fabric#fbf8ee' : BK_MARIGOLD[(i + k) % 3], { seg: 5, steps: 3 }); }
        for (let i = 0; i < 4; i++) { const x = -1.5 + i; b.cyl(x, 0, 1.25, 0.17, 0.2, 0.38, 'metal#9aa0a4', { seg: 9 }); leaves(b, r, x, 0.62, 1.25, 0.26, 0.26, 0.26, 46, 0.11, [heaps[(i + 2) % 5][0], heaps[(i + 2) % 5][1], 'leaf#3e6a26']); }
        b.cyl(0.3, 0, -0.95, 0.17, 0.2, 0.42, 'paint#2a6ab0', { seg: 9 });
        ball(b, 0, 2.15, 0.2, 0.11, { l: 'paint', c: '#fff0c0', glow: 2.6 }, { seg: 7, steps: 4 });
      }, f.at + k * 5.4, -(f.half + 3.4), { face: 'road', y: f.roadY(f.at + k * 5.4) - 0.06 });
    },
    skytrain(f) {
      const d = -(f.half + 5.2);
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'bk_train', s: f.at + i * 21.6, d: d - 2.3, y: f.roadY(f.at) + 12.9, step: (t, m, home) => { m.position.z = home.z + 160 - ((t * 11) % 320); } })));
    },
  };
  P.add('chinagate', (b) => bkChinaGate(b, names.gate));
  P.light('lantern', (b) => {
    b.lathe(0, 0, 0, [[0.14, 0], [0.34, 0.1], [0.4, 0.26], [0.34, 0.42], [0.14, 0.52]], { l: 'fabric', c: '#d8231a', glow: 1.6 }, { seg: 10 });
    b.cyl(0, -0.04, 0, 0.14, 0.14, 0.07, 'paint#d8a82a', { seg: 8 }).cyl(0, 0.5, 0, 0.14, 0.14, 0.07, 'paint#d8a82a', { seg: 8 });
    b.beam(V(0, -0.02, 0), V(0, -0.34, 0), 0.04, 'fabric#e8b02a');
  });
  P.add('spirit', (b) => kbSpiritHouse(b, kit.rng(692)));
  P.add('swing', (b) => bkSwing(b));
  P.add('shrine', (b) => bkShrine(b, kit.rng(690)));
  P.add('dinner', (b) => {
    b.hull(0, 0, 0, 24, 6.4, 1.6, 'wood#5a2c18', { sheer: 0.9, rim: 'paint#d8a41e', deck: 'wood#8a6038' });
    for (const x of [-7, -2.4, 2.2, 6.6]) for (const z of [-2.6, 2.6]) b.cyl(x, 1.6, z, 0.11, 0.11, 2.4, 'paint#a8241a', { seg: 8 });
    kbTier(b, 4.0, 6, 15, 1.7);
    for (let x = -10; x <= 9; x += 1.1) for (const z of [-3.1, 3.1]) ball(b, x, 1.85, z, 0.11, { l: 'paint', c: '#ffd04a', glow: 3.2 }, { seg: 5, steps: 3 });
  });

  return {
    parts: farLight(P.parts), populate, events,
    backdrop(b) {
      b.skyline({ seed: 61, count: 300, height: [20, 120], width: [18, 46], colours: ['#c0c4c8', '#c8bca8', '#8aa0b4', '#e0dcd4'], haze: 0.46, spread: 3.14, near: 1000, depth: 900, spires: 0.01 });
      b.skyline({ seed: 67, count: 70, height: [110, 260], width: [26, 44], colours: ['#8098b0', '#a8b4c0', '#c8b490'], haze: 0.52, spread: 1.6, near: 1500, depth: 600, spires: 0.08 });
    },
  };
}

const BANGKOK = {
  id: 'th-bangkok',
  country: 'Thái Lan', name: 'Bangkok', flag: '🇹🇭', continent: 'asia', leftHand: true,
  blurb: 'Đèn Yaowarat, Xích Đu Lớn, Hoàng Cung và tháp Wat Arun soi bóng sông Chao Phraya',
  kind: ['city', 'temple', 'river', 'night'],
  season: 'summer',
  road: { lanes: 4, laneWidth: 3.0, shoulder: 0.3, surface: 'asphalt', bend: 0.3, height: () => BK_ROAD, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#6a5a38', mix: 0.62, waves: 0.35 },
  times: { sunset: 5, night: 4, dawn: 3, day: 2 },
  weather: { clear: 7, overcast: 2, rain: 0.8, storm: 0.3, snow: 0, fog: 0.3 },
  air: { tint: '#d8c8b8', mix: 0.14, near: 300, far: 2000 },
  life: [],
  traffic: {
    density: 0.85,
    mix: { sedan: 3, suv: 2, taxi: 3.5, pickup: 2, van: 1.2, bus: 0.8, scooter: 8, bicycle: 0.3 },
    local: [{ id: 'tuktuk', part: 'bk_tuktuk', kmh: 34, share: 0.9, reason: 'Tuk-tuk là biểu tượng đường phố Bangkok' }],
  },
  people: {
    density: 0.85,
    dress: ['áo thun, quần mỏng mát mẻ', 'đồng phục văn phòng', 'áo cà sa vàng cam của sư', 'khách du lịch ba lô'],
    activities: ['ăn món đường phố', 'mua vòng hoa', 'khất thực buổi sáng', 'thắp nhang ở miếu', 'đi thuyền sông'],
  },
  signs: { style: 'vienna', name: 'เยาวราช', alt: 'Yaowarat · Bangkok' },
  authentic: {
    neonrow: 'Phố người Hoa Yaowarat với biển hiệu chữ Thái và chữ Hán chồng tầng',
    goldshop: 'Các tiệm vàng mặt tiền đỏ vàng đặc trưng Yaowarat',
    foodstalls: 'Hàng ăn đường phố Yaowarat về đêm',
    chinagate: 'Cổng chào khu phố người Hoa ở vòng xoay Odeon',
    tuktukrank: 'Bến xe tuk-tuk chờ khách',
    oldshophouses: 'Nhà phố cũ hai tầng cửa chớp gỗ khu Rattanakosin',
    giantswing: 'Xích Đu Lớn (Sao Chingcha) trước chùa Wat Suthat',
    bodhi: 'Cây bồ đề linh thiêng quấn vải màu và vòng hoa, thấy khắp Bangkok',
    spiritrow: 'Dãy miếu thổ thần (san phra phum) với vòng cúc vạn thọ',
    shrine: 'Miếu thờ góc phố phủ vòng hoa cúc vạn thọ và khói nhang',
    sanamluang: 'Hàng me quanh Sanam Luang và diều chula mùa gió',
    palacewall: 'Tường trắng với hàng lá bồ đề của Hoàng Cung',
    watphrakaew: 'Chùa Phật Ngọc: mái ngói nhiều tầng, bảo tháp vàng, tháp prang',
    yakshagate: 'Đôi hộ pháp Yaksha canh cổng chùa',
    goldchedis: 'Cụm bảo tháp mạ vàng trong khuôn viên chùa',
    pier: 'Bến Tha Tien đón thuyền qua sông sang Wat Arun',
    watarun: 'Wat Arun, chùa Bình Minh, bên bờ Thonburi',
    barges: 'Đoàn sà lan chở gạo cát trên sông Chao Phraya',
    expressboats: 'Thuyền buýt cờ cam, cờ vàng và thuyền đuôi dài',
    dinnercruise: 'Du thuyền ăn tối trang trí đèn trên sông',
    flowermarket: 'Chợ hoa Pak Khlong Talat với vòng hoa cúng',
    skytrain: 'Tàu điện trên cao BTS dọc đại lộ Sukhumvit',
    birds: 'Bồ câu và chim sông trên Chao Phraya',
  },
  route: {
    length: 5800, limit: 40,
    zones: [{ from: 0, limit: 30 }, { from: 1300, limit: 40 }, { from: 2600, limit: 35 }, { from: 3660, limit: 45 }, { from: 4860, limit: 40 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'yaowarat', name: 'Phố người Hoa Yaowarat', terrain: sides(bkCity), ground: BK_GROUND, pavement: 2.4,
        plants: [{ kind: 'bk_pot', per100: 5, d: [8.6, 8.9], onPavement: true }],
      },
      {
        at: 1300, id: 'oldtown', name: 'Phố cổ Rattanakosin', terrain: sides(bkCity), ground: BK_GROUND, pavement: 3,
        plants: [
          { kind: 'bk_tamarind', every: 17, d: [8.6, 9], onPavement: true, scale: [0.6, 0.75], clear: 0.2 },
          { kind: 'bk_treefar', per100: 8, d: [34, 110], scale: [0.8, 1.3] },
        ],
      },
      {
        at: 2600, id: 'palace', name: 'Hoàng Cung và Chùa Phật Ngọc', terrain: sides(bkCity), ground: BK_LAWN, pavement: 3.4,
        plants: [
          { kind: 'bk_tamarind', every: 13, d: [9, 9.4], side: 'left', onPavement: true, scale: [0.8, 1], clear: 0.2 },
          { kind: 'bk_tamarind', every: 11, d: [116, 118], side: 'left', scale: [0.9, 1.1] },
          { kind: 'bk_treefar', per100: 30, d: [124, 190], side: 'left', scale: [0.9, 1.5] },
          { kind: 'bk_treefar', per100: 14, d: [80, 160], side: 'right', scale: [0.8, 1.4] },
        ],
      },
      {
        at: 3660, id: 'river', name: 'Bờ sông Chao Phraya', terrain: sides(bkRiver, bkCity), ground: BK_GROUND, pavement: 2.6,
        plants: [
          { kind: 'bk_palm', every: 44, d: [13.4, 14], side: 'left', scale: [0.85, 1.1] },
          { kind: 'bk_pot', per100: 14, d: [10, 11], side: 'left' },
          { kind: 'bk_tamarind', every: 19, d: [8.6, 9], side: 'right', onPavement: true, scale: [0.65, 0.8], clear: 0.2 },
          { kind: 'bk_treefar', per100: 10, d: [40, 120], side: 'right', scale: [0.8, 1.3] },
        ],
      },
      {
        at: 4860, id: 'sukhumvit', name: 'Chợ hoa và đại lộ tàu trên cao', terrain: sides(bkCity), ground: BK_GROUND, pavement: 3,
        plants: [
          { kind: 'bk_raintree', every: 29, d: [8.8, 9], side: 'right', onPavement: true, scale: [0.55, 0.7], clear: 0.2 },
          { kind: 'bk_palm', per100: 4, d: [20, 30], side: 'left', scale: [0.8, 1.1] },
        ],
      },
    ],
    events: [
      { at: 90, span: 60, kind: 'neonrow', name: 'Phố Yaowarat' },
      { at: 270, span: 24, kind: 'goldshop', name: 'Phố tiệm vàng', clear: [[8, 17], [-17, -8]] },
      { at: 450, span: 26, kind: 'foodstalls', name: 'Hàng ăn đêm' },
      { at: 640, kind: 'chinagate', name: 'Cổng khu phố Hoa', lead: 700 },
      { at: 820, span: 20, kind: 'tuktukrank', name: 'Bến tuk-tuk' },
      { at: 1000, span: 60, kind: 'neonrow', name: 'Đèn neon Yaowarat' },
      { at: 1190, span: 26, kind: 'foodstalls', name: 'Mì hoành thánh, xôi xoài' },
      { at: 1420, span: 46, kind: 'oldshophouses', name: 'Nhà phố Rattanakosin', clear: [-13, -7] },
      { at: 1640, span: 30, kind: 'giantswing', name: 'Xích Đu Lớn', lead: 800 },
      { at: 1870, span: 12, kind: 'bodhi', name: 'Cây bồ đề quấn lụa', clear: [-13, -5] },
      { at: 2080, span: 8, kind: 'shrine', name: 'Miếu đầu phố' },
      { at: 2320, span: 140, kind: 'sanamluang', name: 'Quảng trường Sanam Luang', clear: [[8, 11], [-11, -8]] },
      { at: 2600, span: 240, kind: 'palacewall', name: 'Tường Hoàng Cung', lead: 700, trail: 280 },
      { at: 2900, span: 90, kind: 'watphrakaew', name: 'Chùa Phật Ngọc', lead: 900, trail: 250 },
      { at: 3130, span: 12, kind: 'yakshagate', name: 'Cổng hộ pháp', clear: [8, 13] },
      { at: 3320, span: 60, kind: 'goldchedis', name: 'Bảo tháp vàng' },
      { at: 3520, span: 16, kind: 'spiritrow', name: 'Hàng miếu thờ', clear: [-8, -3] },
      { at: 3760, span: 20, kind: 'pier', name: 'Bến Tha Tien' },
      { at: 3980, span: 80, kind: 'watarun', name: 'Wat Arun', lead: 1300, trail: 620 },
      { at: 4180, span: 100, kind: 'barges', name: 'Sà lan sông' },
      { at: 4380, span: 180, kind: 'expressboats', name: 'Thuyền trên sông Chao Phraya' },
      { at: 4600, span: 100, kind: 'dinnercruise', name: 'Du thuyền đèn' },
      { at: 4740, kind: 'birds', name: 'Chim trên sông', params: { d: -40, count: 18, height: 16, size: 0.8 } },
      { at: 4960, span: 32, kind: 'flowermarket', name: 'Chợ hoa Pak Khlong', clear: [-13, -7] },
      { at: 5180, span: 80, kind: 'skytrain', name: 'Tàu điện trên cao', lead: 700, trail: 250 },
      { at: 5340, span: 26, kind: 'foodstalls', name: 'Quán vỉa hè Sukhumvit' },
      { at: 5540, span: 20, kind: 'tuktukrank', name: 'Tuk-tuk chờ khách' },
      { at: 5680, span: 8, kind: 'shrine', name: 'Miếu vàng bên đại lộ' },
    ],
  },
  init: bangkokInit,
};

/* ################################ BALI: mùa khô, ngày lễ Galungan ################################ */
const BL_ROAD = 7;
// the lane climbs into the highlands for the rice terraces and comes down again
const blRoadY = (s) => BL_ROAD + 15 * smooth(1150, 1460, s) * (1 - smooth(2700, 3010, s));
const BL_STEP = 1.7, BL_TREAD = 8.5, BL_ROWS = 6;
const blVillage = flat({ drop: 0.15, rough: 0.12 });
// the ground stays just under the paddies, which are placed on top of it step by step
const blSlope = (up) => (s, a, ry) => ry - 0.9 + (up ? 1 : -1) * BL_STEP * Math.min(BL_ROWS + 1, Math.max(0, a - 9) / BL_TREAD);
const blPaddyL = blSlope(false), blPaddyR = blSlope(true);
// where the edge of step k runs: it winds with the hill
const blEdge = (s, k, side) => 9.2 + k * BL_TREAD + 2.6 * Math.sin(s / 41 + k * 0.7 + side) + 1.4 * Math.sin(s / 17 + k * 1.9);
const blJungle = hills({ amp: 9, from: 14, reach: 60, scale: 60, rise: 4 });
const blLake = lake({ from: 13, shore: 6, width: 330, depth: 3.5, far: 55, farScale: 100 });
const blShore = hills({ amp: 8, from: 24, reach: 100, scale: 120, rise: 5 });
const blAt = (list) => (s, a, ry, level, side) => {
  let i = 0;
  while (i < list.length - 1 && s > list[i + 1][0] - 60) i++;
  const [at, fn] = list[i];
  if (i === 0) return fn(s, a, ry, level, side);
  const t = smooth(at - 60, at + 60, s);
  return lerp(list[i - 1][1](s, a, ry, level, side), fn(s, a, ry, level, side), t);
};
const blTerrain = sides(blAt([[0, blVillage], [1400, blPaddyL], [2800, blJungle], [3600, blLake], [4700, blVillage]]), blAt([[0, blVillage], [1400, blPaddyR], [2800, blJungle], [3600, blShore], [4700, blVillage]]));
const BL_GROUND = { pave: ['soil', [1.05, 0.82, 0.62]], verge: ['meadow', [0.66, 0.98, 0.42]], land: ['meadow', [0.62, 0.95, 0.4]], shore: ['soil', [0.62, 0.55, 0.42]] };
const BL_PADDY = { ...BL_GROUND, land: ['meadow', [0.5, 0.86, 0.32]] };
// each paddy has its own stage: young green, ripening, or freshly flooded
const blStage = (s, k, side) => { const h = hash(Math.floor(s / 32) * 5.3 + k * 7.7 + side * 2.1); return h < 0.45 ? 0 : h < 0.7 ? 1 : 2; };
// 8 m of one terrace: the water or young rice, the earth bund along its lower edge and the grassy riser
function blTerrace(b, stage, up, far = false) {
  const L = 4.25, D = BL_TREAD, r = rng(211 + stage * 7 + (up ? 1 : 0));
  // local +z looks back at the road: z = 0 is the near edge of the tread, z = -D the far one
  const top = [V(-L, 0, 0.4), V(L, 0, 0.4), V(L, 0, -D - 1.6), V(-L, 0, -D - 1.6)];
  b.quad(...top, stage === 2 ? { l: 'paint', c: '#7c96a0', rough: 0.06, metal: 0.85 } : stage === 1 ? 'thatch#c8b040' : 'leaf#6aa424');
  const z = up ? 0.4 : -D, dry = stage === 1;
  b.box(-L, -0.1, z - 0.25, L, 0.2, z + 0.25, 'thatch#5c8a2a');
  b.box(-L, -BL_STEP - 0.5, z - 0.16, L, -0.08, z + 0.16, 'soil#7a5c3c');
  // the riser is overgrown: coarse grass over the earth, never a bare painted band
  b.quad(V(-L, -BL_STEP - 0.2, z + 0.2), V(L, -BL_STEP - 0.2, z + 0.2), V(L, -0.1, z + 0.22), V(-L, -0.1, z + 0.22), dry ? 'thatch#7c7a38' : 'thatch#4a7426');
  if (far) return;
  // short uneven blades along the lip, upright on the bund and hanging over it
  const tones = dry ? ['leaf#8a9a3a', 'leaf#a8a048', 'leaf#6a8230'] : ['leaf#6a9c2c', 'leaf#83a838', 'leaf#4e8024'];
  for (let i = 0; i < 64; i++) {
    const x = -L + (i + r()) * ((2 * L) / 64), hang = i % 2 === 0, len = 0.12 + r() * (hang ? 0.34 : 0.2), lean = (r() - 0.5) * 0.22;
    const y = hang ? 0.14 : 0.18, at = z + (hang ? 0.25 : 0.05 + r() * 0.18);
    b.tri(V(x - 0.035, y, at), V(x + lean, hang ? y - len : y + len, at + 0.04 + r() * 0.08), V(x + 0.04, y, at), tones[i % 3]);
  }
  for (let i = 0; i < 9; i++) {
    const x = -L + r() * 2 * L, y = -0.25 - r() * (BL_STEP - 0.15), q = 0.14 + r() * 0.16;
    leaves(b, r, x, y, z + 0.25, q * 1.3, q * 0.8, 0.08, 9, 0.09, tones, { shell: 0.5, droop: 0.4 });
  }
}
const BL_POLENG = ['fabric#f4f2ea', 'fabric#141416'];
const BL_STONE = { l: 'stone', c: '#8c8a80', glow: 0.06 };

// black and white checked poleng cloth wrapped round a cylinder
function blPoleng(b, x, y, z, r, h) {
  const n = 16, rows = Math.max(2, Math.round(h / 0.16));
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c = ((i + 1) / n) * TAU, y0 = y + (j * h) / rows, y1 = y0 + h / rows;
    b.quad(V(x + Math.sin(a) * r, y0, z + Math.cos(a) * r), V(x + Math.sin(c) * r, y0, z + Math.cos(c) * r), V(x + Math.sin(c) * r, y1, z + Math.cos(c) * r), V(x + Math.sin(a) * r, y1, z + Math.cos(a) * r), BL_POLENG[(i + j) % 2]);
  }
}
// tedung, the fringed ceremonial umbrella
function blUmbrella(b, x, z, { h = 3.0, r = 0.85, cloth = '#f4c41e', y = 0 } = {}) {
  b.cyl(x, y, z, 0.035, 0.03, h, 'wood#6a4a30', { seg: 6 });
  b.lathe(x, y + h - 0.35, z, [[r, 0], [r * 0.82, 0.18], [r * 0.45, 0.32], [0.04, 0.42]], `fabric${cloth}`, { seg: 16, flat: true });
  b.lathe(x, y + h - 0.56, z, [[r * 1.02, 0], [r * 1.0, 0.21]], { l: 'fabric', c: '#f4f0e0' }, { seg: 16 });
  // gilt braid round the edge, ribs showing through the cloth, and the scalloped fringe
  b.lathe(x, y + h - 0.38, z, [[r * 1.04, 0], [r * 1.02, 0.07]], 'metal#d8a82c', { seg: 16 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, c = ((i + 0.5) / 16) * TAU, e = ((i + 1) / 16) * TAU, R = r * 1.02, Y = y + h - 0.55;
    const p = (t, dy) => V(x + Math.sin(t) * R, Y + dy, z + Math.cos(t) * R);
    b.tri(p(a, 0), p(c, -0.14), p(e, 0), i % 2 ? `fabric${cloth}` : 'metal#d8a82c');
    b.tri(p(e, 0), p(c, -0.14), p(a, 0), i % 2 ? `fabric${cloth}` : 'metal#d8a82c');
    b.beam(V(x, y + h + 0.075, z), V(x + Math.sin(a) * r * 0.84, y + h - 0.16, z + Math.cos(a) * r * 0.84), 0.018, 'metal#c89a2a');
  }
  b.cyl(x, y + h + 0.05, z, 0.04, 0.005, 0.3, 'metal#e8b838', { seg: 6 });
}
// canang sari: a small palm-leaf tray of flower petals and a stick of incense
function blCanang(b, rnd, x, y, z) {
  b.box(x - 0.11, y, z - 0.11, x + 0.11, y + 0.035, z + 0.11, 'leaf#7a9a34');
  for (const [dx, dz, c] of [[-0.05, -0.05, '#f4f0e4'], [0.05, -0.05, '#e8307a'], [-0.05, 0.05, '#f4c41e'], [0.05, 0.05, '#e8641a'], [0, 0, '#5a9a3a']]) ball(b, x + dx, y + 0.055, z + dz, 0.038, `fabric${c}`, { seg: 5, steps: 2, sy: 0.6 });
  b.beam(V(x, y + 0.04, z), V(x + (rnd() - 0.5) * 0.06, y + 0.24, z + 0.03), 0.007, 'wood#8a3a2a');
}
// penjor: the tall bending bamboo pole of Galungan, hung with young coconut leaf
function blPenjor(b, rnd) {
  const pts = [V(0, -0.3, 0), V(0, 4.0, 0.05), V(0, 7.0, 0.35), V(0, 8.7, 1.15), V(0, 9.1, 2.2), V(0, 8.5, 3.1), V(0, 7.5, 3.5)];
  tube(b, pts, 0.085, 0.02, 'thatch#d8c878', 7);
  for (let i = 1; i < pts.length; i++) {
    for (let k = 0; k < 5; k++) {
      const p = pts[i - 1].clone().lerp(pts[i], k / 5);
      if (p.y < 2.6) continue;
      const len = 0.42 + rnd() * 0.4, tone = rnd() < 0.6 ? 'leaf#e8dc8a' : rnd() < 0.5 ? 'leaf#c8d460' : 'fabric#f4f0dc';
      for (const s of [-1, 1]) card(b, p.clone(), p.clone().add(V(s * 0.04, -len, 0.05)), p.clone().add(V(s * 0.19, -len * 0.55, 0)), tone, V(s, 0.3, 0.3).normalize());
      if (k === 0) { ball(b, p.x, p.y - 0.14, p.z, 0.08, 'leaf#d8cc6a', { seg: 6, steps: 3 }); b.quad(V(-0.16, p.y - 0.55, p.z), V(0.16, p.y - 0.55, p.z), V(0.12, p.y - 0.2, p.z), V(-0.12, p.y - 0.2, p.z), rnd() < 0.5 ? 'fabric#f4f0dc' : 'fabric#f4c41e', { double: true }); }
    }
  }
  // the pendant hanging from the tip
  const tip = pts[pts.length - 1];
  b.beam(tip, V(0, tip.y - 1.0, tip.z), 0.015, 'thatch#d8c878');
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; card(b, V(0, tip.y - 1.0, tip.z), V(Math.cos(a) * 0.32, tip.y - 1.18, tip.z + Math.sin(a) * 0.32), V(Math.cos(a + 0.4) * 0.16, tip.y - 1.55, tip.z + Math.sin(a + 0.4) * 0.16), i % 2 ? 'leaf#e8dc8a' : 'fabric#f4c41e', V(Math.cos(a), 0.4, Math.sin(a)).normalize()); }
  // the little bamboo altar at its foot
  b.box(-0.3, 1.2, -0.24, 0.3, 1.28, 0.24, 'thatch#c8b060');
  for (const x of [-0.26, 0.26]) b.beam(V(x, 0, 0), V(x, 1.75, 0), 0.035, 'thatch#c8b060');
  b.quad(V(-0.28, 1.28, 0.25), V(0.28, 1.28, 0.25), V(0.28, 1.68, 0.25), V(-0.28, 1.68, 0.25), 'fabric#f4c41e', { double: true });
  blCanang(b, rnd, 0, 1.28, 0);
}
// one half of the split gate: stepped red brick with carved grey stone, the cut face flat
function blGateHalf(b, side, far = false) {
  const S = side, brick = 'brick#c8684a';
  const step = (w, y0, y1, d, mat) => b.box(S > 0 ? 0 : -w, y0, -d / 2, S > 0 ? w : 0, y1, d / 2, mat);
  for (const [w, y0, y1, d] of [[2.6, -0.4, 0.7, 1.7], [2.1, 0.7, 2.6, 1.3], [1.75, 2.9, 3.9, 1.15], [1.35, 4.2, 5.0, 1.0], [0.95, 5.3, 5.95, 0.85], [0.55, 6.2, 6.7, 0.7]]) step(w, y0, y1, d, brick);
  for (const [w, y0, y1, d] of [[2.75, 0.55, 0.85, 1.85], [2.35, 2.6, 2.9, 1.6], [2.0, 3.9, 4.2, 1.42], [1.6, 5.0, 5.3, 1.24], [1.2, 5.95, 6.2, 1.05], [0.75, 6.7, 6.95, 0.85]]) {
    step(w, y0, y1, d, BL_STONE);
    if (far) continue;
    // the upturned stone leaf at every corner
    for (const z of [-1, 1]) tube(b, [V(S * w, y1 - 0.05, (z * d) / 2), V(S * (w + 0.16), y1 + 0.14, (z * d) / 2), V(S * (w + 0.08), y1 + 0.44, (z * d) / 2)], 0.11, 0.02, BL_STONE, 5);
    for (let x = 0.25; x < w - 0.1; x += 0.52) for (const z of [-1, 1]) b.pyramid(S * x, (y0 + y1) / 2 - 0.1, (z * d) / 2, 0.22, 0.2, 0.2, BL_STONE);
  }
  tube(b, [V(S * 0.25, 6.95, 0), V(S * 0.3, 7.5, 0), V(S * 0.16, 8.0, 0)], 0.2, 0.03, BL_STONE, 7);
}
function blGate(b, far = false) {
  for (const s of [-1, 1]) b.at(s * 1.35, 0, 0, 0, () => blGateHalf(b, s, far));
  for (let i = 0; i < 3; i++) b.box(-1.35, -0.4, 0.3 + i * 0.4, 1.35, 0.5 - i * 0.18, 0.7 + i * 0.4, 'stone#9a968a');
  for (const s of [-1, 1]) blUmbrella(b, s * 3.6, 1.2, { cloth: s > 0 ? '#f4f0e0' : '#f4c41e', h: 3.2 });
}
// 6 m of family compound wall: red brick panels between grey stone posts
function blWall(b, mossy = false) {
  b.box(-3.02, -0.5, -0.28, 3.02, 0.45, 0.28, BL_STONE);
  b.box(-3.02, 0.45, -0.18, 3.02, 1.75, 0.18, mossy ? { l: 'brick', c: '#6e6a4c' } : 'brick#c8684a');
  b.box(-3.02, 1.75, -0.28, 3.02, 1.95, 0.28, BL_STONE);
  if (mossy) {
    const r = rng(88);
    for (let i = 0; i < 34; i++) { const x = -2.9 + r() * 5.8, top = r() < 0.6; leaves(b, r, x, top ? 2.0 : 0.3 + r() * 1.2, top ? (r() - 0.5) * 0.4 : 0.26, 0.35, top ? 0.16 : 0.3, 0.14, 14, 0.14, ['leaf#5a8a2c', 'leaf#3e6a22', 'leaf#2c4e1a'], { shell: 0.4, droop: 0.5 }); }
  }
  for (const x of [-2.8, 0]) {
    b.box(x - 0.24, 0.45, -0.3, x + 0.24, 2.25, 0.3, BL_STONE);
    b.pyramid(x, 2.25, 0, 0.62, 0.72, 0.42, BL_STONE);
    ball(b, x, 2.72, 0, 0.1, BL_STONE, { seg: 7, steps: 4 });
  }
  for (const x of [-1.4, 1.5]) for (const z of [-0.2, 0.2]) ball(b, x, 1.1, z, 0.22, BL_STONE, { seg: 8, steps: 4, sy: 1 });
}
// a thatched open pavilion (bale) on its raised base
function blBale(b, rnd, { w = 4.4, d = 3.4, people = 0 } = {}) {
  b.box(-w / 2 - 0.3, -2, -d / 2 - 0.3, w / 2 + 0.3, 0.7, d / 2 + 0.3, 'brick#b86a50');
  b.box(-w / 2 - 0.4, 0.7, -d / 2 - 0.4, w / 2 + 0.4, 0.85, d / 2 + 0.4, BL_STONE);
  for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) b.cyl(x, 0.85, z, 0.11, 0.1, 2.1, 'wood#8a5a34', { seg: 8 });
  b.box(-w / 2, 2.85, -d / 2, w / 2, 3.0, d / 2, 'wood#6a4428', { bottom: true });
  b.hip(0, 2.95, 0, w, d, 2.0, 'thatch#5a4a38', { over: 0.75, lift: 0, sag: 0.1 });
  b.cyl(0, 4.95, 0, 0.12, 0.02, 0.6, BL_STONE, { seg: 6 });
  for (let i = 0; i < people; i++) blGebogan(b, rnd, -w / 2 + 0.9 + i * 1.3, 0.85, 0, 0.8);
}
// meru: the tower of black palm-fibre roofs, always an odd number of them
function blMeru(b, tiers) {
  b.box(-3.0, -3, -3.0, 3.0, 0.9, 3.0, BL_STONE);
  b.box(-2.4, 0.9, -2.4, 2.4, 2.0, 2.4, 'brick#b4654a');
  b.box(-2.6, 2.0, -2.6, 2.6, 2.3, 2.6, BL_STONE);
  b.box(-1.25, 2.3, -1.25, 1.25, 4.2, 1.25, 'wood#8a4a2a');
  b.quad(V(-0.5, 2.4, 1.27), V(0.5, 2.4, 1.27), V(0.5, 3.8, 1.27), V(-0.5, 3.8, 1.27), { l: 'door', c: '#c8982a', glow: 0.3 });
  for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) b.cyl(x, 2.3, z, 0.11, 0.1, 1.9, 'wood#6a3a20', { seg: 8 });
  let y = 4.2;
  for (let i = 0; i < tiers; i++) {
    const w = 4.6 * Math.pow(0.9, i);
    b.box(-w * 0.22, y, -w * 0.22, w * 0.22, y + 0.5, w * 0.22, 'wood#8a4a2a');
    b.box(-w / 2 + 0.2, y + 0.4, -w / 2 + 0.2, w / 2 - 0.2, y + 0.52, w / 2 - 0.2, 'wood#c8982a', { bottom: true });
    b.hip(0, y + 0.5, 0, w * 0.82, w * 0.82, w * 0.2, 'thatch#2c2622', { over: w * 0.13, lift: 0.06, sag: 0.08 });
    y += 0.5 + w * 0.17;
  }
  b.lathe(0, y, 0, [[0.28, 0], [0.34, 0.2], [0.14, 0.45], [0.2, 0.7], [0.03, 1.3]], 'metal#d8b040', { seg: 10 });
}
function blIslet(b, rnd) {
  b.lathe(0, -3.5, 0, [[11, 0], [10.4, 3.4], [10, 4.0], [0.01, 4.05]], 'stone#8a8676', { seg: 22 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; if (Math.abs(a - Math.PI / 2) > 0.3) b.at(Math.sin(a) * 9.4, 0.5, Math.cos(a) * 9.4, a, () => { b.box(-1.8, 0, -0.16, 1.8, 0.8, 0.16, 'brick#b4654a'); b.box(-1.85, 0.8, -0.22, 1.85, 0.95, 0.22, BL_STONE); b.pyramid(1.8, 0.95, 0, 0.45, 0.45, 0.45, BL_STONE); }); }
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, k = 10.2 + rnd(); leaves(b, rnd, Math.sin(a) * k, 0.4, Math.cos(a) * k, 0.7, 0.45, 0.7, 24, 0.2, ['leaf#5a9a30', 'leaf#3c7624', 'leaf#285418']); }
  for (const [x, z] of [[-4, 4], [4.5, 3]]) blUmbrella(b, x, z, { y: 0.5, cloth: x > 0 ? '#f4c41e' : '#f4f0e0' });
}
// a mossy stone guardian wearing its checked cloth
function blStatue(b, rnd) {
  const stone = { l: 'stone', c: '#77806a' };
  b.box(-0.6, -0.4, -0.6, 0.6, 0.7, 0.6, stone).box(-0.68, 0.7, -0.68, 0.68, 0.86, 0.68, stone);
  limb(b, V(0, 1.0, -0.05), V(0, 1.75, 0), 0.34, 0.27, stone, 10);
  blPoleng(b, 0, 0.86, 0, 0.4, 0.55);
  ball(b, 0, 2.08, 0.03, 0.3, stone, { seg: 10, steps: 7 });
  b.lathe(0, 2.28, 0, [[0.26, 0], [0.3, 0.1], [0.14, 0.28], [0.02, 0.45]], stone, { seg: 10 });
  for (const s of [-1, 1]) { ball(b, s * 0.11, 2.14, 0.3, 0.07, stone, { seg: 7, steps: 4 }); tube(b, [V(s * 0.32, 1.65, 0), V(s * 0.4, 1.3, 0.18), V(s * 0.1, 1.45, 0.34)], 0.1, 0.08, stone, 6); }
  b.box(-0.14, 1.94, 0.26, 0.14, 2.01, 0.36, stone);
  ball(b, 0.27, 2.2, 0.06, 0.07, 'fabric#e8307a', { seg: 6, steps: 3 });
  blCanang(b, rnd, 0, 0.86, 0.55);
}
// gebogan: the tall offering towers of fruit and cakes, set down on their stands for the temple
function blGebogan(b, rnd, x, y, z, k = 1) {
  b.lathe(x, y, z, [[0.2 * k, 0], [0.06 * k, 0.06 * k], [0.08 * k, 0.2 * k], [0.3 * k, 0.28 * k], [0.31 * k, 0.31 * k]], 'metal#c8a860', { seg: 14 });
  let h = y + 0.36 * k;
  for (let tier = 0; tier < 7; tier++) {
    const r = (0.25 - tier * 0.027) * k, c = pick(rnd, ['paint#e8a020', 'paint#d8341a', 'paint#8ab02a', 'paint#f4e0c0', 'paint#e8cc3a', 'fabric#e8307a']);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + tier; ball(b, x + Math.cos(a) * r, h, z + Math.sin(a) * r, 0.07 * k, c, { seg: 6, steps: 3 }); }
    ball(b, x, h, z, r, c, { seg: 8, steps: 4, sy: 0.5 });
    h += 0.1 * k;
  }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; card(b, V(x, h - 0.05, z), V(x + Math.cos(a) * 0.17 * k, h + 0.14 * k, z + Math.sin(a) * 0.17 * k), V(x + Math.cos(a + 0.5) * 0.05 * k, h + 0.34 * k, z + Math.sin(a + 0.5) * 0.05 * k), 'leaf#e8dc8a', V(Math.cos(a), 0.6, Math.sin(a)).normalize()); }
}
// a gamelan ensemble: bronze keyed instruments, the great gong, seated players
function blGamelan(b, rnd) {
  const carve = { l: 'wood', c: '#a8341c' }, gilt = { l: 'metal', c: '#e8b838', glow: 0.25 };
  for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
    const x = -3 + i * 2, z = row * 1.6 - 0.8;
    b.box(x - 0.7, 0, z - 0.24, x + 0.7, 0.42, z + 0.24, carve);
    b.box(x - 0.74, 0.34, z - 0.26, x + 0.74, 0.42, z + 0.26, gilt);
    for (let k = 0; k < 9; k++) b.box(x - 0.6 + k * 0.135, 0.46, z - 0.17, x - 0.5 + k * 0.135, 0.5, z + 0.17, 'metal#c89a3a');
    for (const s of [-1, 1]) tube(b, [V(x + s * 0.74, 0.4, z), V(x + s * 0.86, 0.62, z), V(x + s * 0.72, 0.82, z)], 0.07, 0.02, gilt, 6);
    // the player's low stool and the little hammer laid on the keys
    b.box(x - 0.24, 0, z - 0.8, x + 0.24, 0.16, z - 0.46, 'wood#6a3a20');
    b.beam(V(x - 0.14, 0.52, z), V(x + 0.14, 0.53, z - 0.1), 0.025, 'wood#c8a060');
  }
  for (const s of [-1, 1]) b.beam(V(s * 1.0 + 0, 0, -2.6), V(s * 1.0, 1.9, -2.6), 0.14, carve);
  b.beam(V(-1.1, 1.9, -2.6), V(1.1, 1.9, -2.6), 0.14, gilt);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, c = ((i + 1) / 18) * TAU; b.tri(V(0, 1.1, -2.54), V(Math.cos(a) * 0.62, 1.1 + Math.sin(a) * 0.62, -2.6), V(Math.cos(c) * 0.62, 1.1 + Math.sin(c) * 0.62, -2.6), 'metal#b8862a'); }
  ball(b, 0, 1.1, -2.52, 0.12, 'metal#d8a838', { seg: 10, steps: 5 });
}

const BALI_PRINTS = (h) => ({
  penjorarch: [[-2, 58, -(h + 2.4), h + 2.4]], warung: [[-6, 6, -(h + 8), -(h + 1)]], banyantree: [[-14, 14, h + 2, h + 22]],
  jatiview: [[-4, 24, -(h + 10), -(h + 1)]], splitgate: [[-4, 4, -16, 16]], lakeshrines: [[-6, 40, h + 3, h + 14]],
  gamelan: [[-8, 8, h + 2, h + 16]], offerings: [[-8, 8, -(h + 4), -h]], procession: [[-20, 20, -(h + 4), -h]], temple: [[-30, 30, -(h + 33), -(h + 3)]],
});

async function baliInit(assets, kit) {
  await prewarm(kit, [['monkey', {}, 1], ['monkey', {}, 3], ['duck', { runner: true, crest: true }, 2], ['duck', { runner: true }, 2]]);
  const board = boardMaker(kit);
  const P = partsFor(kit, 'bl');
  const shops = [board(['WARUNG', 'Nasi Campur'], { w: 2.4, h: 0.75, bg: '#7a3a14', fg: '#ffe9c0' }), board(['KOPI BALI', 'Teh · Jus'], { w: 2.4, h: 0.75, bg: '#2a3a1c', fg: '#f4e8c8' })];
  const names = {
    jati: board(['SUBAK JATILUWIH', 'Warisan Dunia UNESCO'], { w: 3.6, h: 1.0, bg: '#2a4a2a', fg: '#f4ecd0', lit: 0.2 }),
    bratan: board(['PURA ULUN DANU', 'BERATAN'], { w: 3.4, h: 1.0, bg: '#4a2a1c', fg: '#f4ecd0', lit: 0.25 }),
    monkey: board(['HATI-HATI MONYET', 'Beware of monkeys'], { w: 2.6, h: 0.85, bg: '#e8d8a8', fg: '#3a1c0c', lit: 0.15 }),
    galungan: board(['Rahajeng Rahina', 'Galungan lan Kuningan'], { w: 5.4, h: 1.1, bg: '#f4ecd0', fg: '#7a1c14', lit: 0.3 }),
  };

  for (let v = 0; v < 2; v++) P.forest(`coco${v}`, { species: 'palm', h: 11.2 - v * 2 });
  P.forest('banana', { species: 'banana', h: 3.2 });
  P.forest('frangipani', { species: 'frangipani', h: 5.5 });
  P.forest('jungle', { species: 'camphor', h: 12.5 });
  P.forest('junglefar', { species: 'camphor', h: 9, w: 1.3, lod: 1.8 });
  P.forest('fern', { species: 'bush', h: 1.2, w: 1.05, tint: '#c4e6a8' });
  P.add('banyan', (b) => { sprout(b, 0, -0.3, 0, 14, 'banyan'); blPoleng(b, 0, 0.5, 0, 1.4, 1.2); });
  P.tuft('rice', { clump: 'grass_a', h: 0.55, w: 0.8, tint: '#e4ffb0' });
  P.parts.bl_ricegold = { geometry: standIn({ crop: 'wheat', size: 3.7, seed: 8 }), lod: standIn({ crop: 'wheat', size: 3.7, seed: 8 }), material: kit.material, castShadow: false };
  P.tuft('grass', { clump: 'grass_a', h: 0.45, w: 0.85 });
  P.forest('flowers', { species: 'azalea', group: 'red', h: 0.66, w: 1.2 });
  P.forest('marigold', { species: 'azalea', group: 'gold', h: 0.55, w: 1.2 });
  P.add('penjor', (b) => blPenjor(b, kit.rng(720)));
  P.lod('gate', (b, far) => blGate(b, far));
  P.add('wall', (b) => blWall(b));
  P.add('mosswall', (b) => blWall(b, true));
  P.add('bale', (b) => blBale(b, kit.rng(721)));
  P.add('shrine', (b) => blMeru(b, 1));
  for (const n of [3, 7, 11]) P.add(`meru${n}`, (b) => blMeru(b, n));
  P.add('statue', (b) => blStatue(b, kit.rng(723)));
  P.add('islet', (b) => blIslet(b, kit.rng(724)));
  P.add('monkey', (b) => macaque(b, kit.rng(725)));
  P.add('duck', (b) => duck(b, 'duckpied', { crest: true }));
  P.add('duck2', (b) => duck(b));
  P.add('umbrella', (b) => blUmbrella(b, 0, 0, {}));
  P.add('umbrellaw', (b) => blUmbrella(b, 0, 0, { cloth: '#f4f0e0' }));
  P.add('canang', (b) => { const r = kit.rng(726); blCanang(b, r, 0, 0, 0); blCanang(b, r, 0.35, 0, 0.1); });
  P.add('flooded', (b) => b.quad(V(-5, 0, 3.4), V(5, 0, 3.4), V(5, 0, -3.4), V(-5, 0, -3.4), { l: 'glass', c: '#8ab4c8', rough: 0.02, metal: 0.55 }), { castShadow: false });
  for (let st = 0; st < 3; st++) for (const up of [false, true]) P.lod(`terrace${st}${up ? 'u' : 'd'}`, (b, far) => blTerrace(b, st, up, far), { castShadow: false });
  P.add('pole', (b) => {
    b.box(-0.13, -0.3, -0.13, 0.13, 7.4, 0.13, 'concrete#c8c4bc');
    b.box(-0.55, 7.0, -0.05, 0.55, 7.12, 0.05, 'metal#6a6e74');
    b.beam(V(0, 5.6, 0), V(0, 5.9, 1.1), 0.05, 'metal#8a8e94').box(-0.1, 5.8, 0.98, 0.1, 5.96, 1.35, { l: 'glass', c: '#ffe8b8', glow: 2.4 });
  });
  // family houses behind their walls: brick or stone base, carved doors, tiled or black-fibre roof
  [['brick#c4765a', 'tile#b4523a', 8.6], ['stone#a8a294', 'thatch#3a322a', 7.8]].forEach(([wall, roof, w], v) => P.add(`house${v}`, (b) => {
    const half = w / 2 - 0.3;
    b.box(-half - 0.6, -1.5, -3.2, half + 0.6, 0.8, 3.4, BL_STONE);
    b.facade({ x0: -half, x1: half, y0: 0.8, z: 2.2, floors: 1, fh: 2.8, bays: 3, wall, win: 'lattice#c8982a', ww: 0.56, wh: 0.6, door: 1, doorFill: 'door#c8982a', frame: 'stone#9a968a', cornice: false });
    sidesAndBack(b, half * 2, 4.4, 2.8, wall, { y0: 0.8, deep: 0 });
    for (const x of [-half + 0.1, -1.3, 1.3, half - 0.1]) b.cyl(x, 0.8, 3.0, 0.1, 0.09, 2.75, 'wood#8a5a34', { seg: 8 });
    b.hip(0, 3.6, 0.3, w, 6, v ? 2.8 : 2.3, roof, { over: 0.55, lift: 0.08, sag: 0.08 });
    b.beam(V(-1.3, (v ? 6.4 : 5.92), 0.3), V(1.3, (v ? 6.4 : 5.92), 0.3), 0.24, BL_STONE);
  }));
  P.add('warung0', (b) => { const r = kit.rng(727); blBale(b, r, { w: 4, d: 2.6 }); b.box(-1.8, 0.85, 0.6, 1.8, 1.55, 1.2, 'wood#a47448'); for (let i = 0; i < 9; i++) b.cyl(-1.5 + i * 0.36, 1.55, 0.9, 0.11, 0.11, 0.3, { l: 'glass', c: pick(r, ['#e8a020', '#f4e8b0', '#c8441a']) }, { seg: 8 }); b.sign(shops[0], 0, 2.62, 1.55, { width: 2.6, back: true }); });
  P.add('warung1', (b) => { const r = kit.rng(728); blBale(b, r, { w: 4, d: 2.6, people: 2 }); b.sign(shops[1], 0, 2.62, 1.55, { width: 2.6, back: true }); });
  P.add('scooter', (b) => scooterBike(b, kit.rng(730), { body: '#2a2a30', rider: null }));
  P.add('pickup', (b) => {
    // a village pickup taking a gamelan and its players to the temple
    const body = 'paint#1c3a7a';
    b.box(-0.8, 0.45, -2.3, 0.8, 1.05, 2.1, body, { bottom: true });
    b.box(-0.78, 1.05, -1.6, 0.78, 1.95, -0.45, body);
    b.quad(V(-0.72, 1.2, -1.62), V(0.72, 1.2, -1.62), V(0.72, 1.85, -1.62), V(-0.72, 1.85, -1.62), 'glass#4a6070', { double: true });
    for (const s of [-1, 1]) { b.quad(V(s * 0.79, 1.25, -1.55), V(s * 0.79, 1.25, -0.55), V(s * 0.79, 1.82, -0.55), V(s * 0.79, 1.82, -1.55), 'glass#4a6070', { double: true }); b.box(s * 0.76 - 0.05, 1.05, -0.4, s * 0.76 + 0.05, 1.4, 2.1, body); for (const z of [-1.55, 1.45]) wheelAt(b, s * 0.8, z, 0.34, { w: 0.22 }); }
    for (const x of [-0.55, 0.55]) b.box(x - 0.12, 0.72, -2.34, x + 0.12, 0.9, -2.3, { l: 'glass', c: '#fff4d8', glow: 2 }).box(x - 0.1, 0.75, 2.1, x + 0.1, 0.95, 2.14, { l: 'paint', c: '#d8201a', glow: 1.6 });
  });

  const populate = (f) => {
    keepClear(f, BALI, BALI_PRINTS);
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, y = f.roadY(s), pave = f.half + sg.pavement;
      if (s % 38 === 9 && id !== 'bratan') {
        const d = f.half + 1.2;
        f.put('bl_pole', s, d, { y: f.groundY(s, d) - 0.05, rot: f.heading(s) - Math.PI / 2 });
        if (s + 38 < f.s0 + f.length) for (const h of [7.05, 6.6]) f.cable([s, d, y + h], [s + 38, d, y + h], { sag: 0.45, radius: 0.013, color: '#22242a' });
      }
      if (id === 'ubud' || id === 'odalan') {
        // penjor before every house, arching over the lane
        if (s % 15 === 6) for (const side of [-1, 1]) {
          const at = s + (side > 0 ? 7 : 0), d = side * (f.half + 1.6);
          if (f.free(at, d, 1)) f.put('bl_penjor', at, d, { face: 'road', y: f.roadY(at) - 0.08, scale: 0.92 + hash(at + side) * 0.16 });
        }
        if (s % 6 === 3) for (const side of [-1, 1]) {
          const d = side * (pave + 0.9);
          if (!f.free(s, d, 0.2)) continue;
          if (hash(Math.floor(s / 24) * 3.3 + side) < 0.16) continue;
          if (s % 30 === 15) { f.put('bl_gate', s, d, { face: 'road', y: y - 0.08 }); f.reserve(s - 3.4, s + 3.4, d - 1, d + 1); }
          else f.put('bl_wall', s, d, { face: 'road', y: y - 0.08 });
          if (s % 3 === 0 && hash(s + side * 2) < 0.4) f.put('bl_canang', s, side * (f.half + 2.3), { y: y - 0.03, rot: s });
        }
        if (s % 18 === 12) for (const side of [-1, 1]) {
          const d = side * (pave + 8 + hash(s + side) * 3);
          if (f.free(s, d, 5)) { const k = hash(s * 1.9 + side); f.put(k < 0.3 ? 'bl_house0' : k < 0.55 ? 'bl_house1' : k < 0.8 ? 'bl_bale' : 'bl_shrine', s, d, { face: 'road', y: y - 0.1, scale: k < 0.8 ? 1 : 0.85 }); f.reserve(s - 5, s + 5, d - 4, d + 4); }
        }
      }
      if (id === 'forest') {
        const sgn = hash(Math.floor(s / 17)) < 0.5 ? -1 : 1;
        if (s % 17 === 5) for (const side of [-1, 1]) if (f.free(s, side * (f.half + 2.6), 1) && hash(s + side * 4) < 0.75) f.put('bl_statue', s, side * (f.half + 2.5), { face: 'road', y: y - 0.2, scale: 0.8 + hash(s * 2 + side) * 0.4 });
        // runs of the old compound wall, broken where the roots have taken it
        if (s % 6 === 2 && Math.floor(s / 54) % 2 === 0 && f.free(s, sgn * (f.half + 4.6), 2)) f.put('bl_mosswall', s, sgn * (f.half + 4.6), { face: 'road', y: y - 0.25 - hash(s) * 0.3 });
        if (s % 90 === 44 && f.free(s, -sgn * (f.half + 8), 3)) f.put('bl_shrine', s, -sgn * (f.half + 8), { face: 'road', y: y - 0.4, scale: 0.8 });
      }
      if (id === 'jati') {
        // the terraces, winding with the hillside: climbing on the right, falling away on the left
        if (s % 8 === 4 && s > 1420 && s < 2760) for (const side of [-1, 1]) for (let k = 0; k < BL_ROWS; k++) {
          const e = blEdge(s, k, side), d = side * e, up = side > 0;
          if (!f.free(s, d + side * BL_TREAD * 0.5, 2)) continue;
          const ty = f.roadY(s) - 0.55 + (up ? k + 1 : -k) * BL_STEP;
          const turn = Math.atan((blEdge(s + 4, k, side) - blEdge(s - 4, k, side)) / 8) * side;
          f.put(`bl_terrace${blStage(s, k, side)}${up ? 'u' : 'd'}`, s, d, { y: ty, rot: f.heading(s) - side * Math.PI / 2 - turn });
          // the ripening treads carry their grain edge to edge
          if (blStage(s, k, side) === 1) for (const [ds, dd] of [[-2, 2.3], [2, 2.3], [-2, 6], [2, 6]]) {
            if (f.free(s + ds, side * (e + dd), 1)) f.put('bl_ricegold', s + ds, side * (blEdge(s + ds, k, side) + dd), { y: ty - 0.06, rot: f.heading(s) - side * Math.PI / 2 - turn });
          }
        }
        // rice standing in the planted paddies
        if (s % 2 === 0 && s > 1420 && s < 2760) for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
          const at = s + hash(s + k) * 1.6, st = blStage(Math.floor((at - 4) / 8) * 8 + 4, k, side);
          if (st !== 0) continue;
          for (let m = 0; m < 2; m++) {
            const d = side * (blEdge(at, k, side) + 1 + hash(s * 3 + k * 17 + side + m * 5) * (BL_TREAD - 2.4));
            if (!f.free(at, d, 0.4)) continue;
            f.put('bl_rice', at + m, d, { y: f.roadY(at) - 0.62 + (side > 0 ? k + 1 : -k) * BL_STEP, rot: s + k + m, scale: 0.75 + hash(s * 5 + k + m) * 0.4 });
          }
        }
        if (s % 40 === 20 && s > 1440 && s < 2740) {
          const side = hash(s) < 0.5 ? -1 : 1, k = 1 + ((hash(s * 3) * 3) | 0), d = side * (blEdge(s, k, side) + BL_TREAD * 0.5);
          f.put('bl_bale', s, d, { y: f.roadY(s) - 1.0 + (side > 0 ? k + 1 : -k) * BL_STEP, rot: hash(s * 5) * 6, scale: 0.6 });
        }
      }
    }
  };

  const events = {
    penjorarch(f) {
      for (let i = 0; i < 12; i++) for (const side of [-1, 1]) { const s = f.at + i * 5; f.put('bl_penjor', s, side * (f.half + 1.5), { face: 'road', y: f.roadY(s) - 0.08, scale: 1.14 }); }
    },
    offerings(f) {
      // offering towers set out on cloth-draped stands, waiting to be carried to the temple
      f.build((b) => {
        const r = kit.rng(f.at | 0);
        for (let i = 0; i < 6; i++) {
          const x = -5.5 + i * 2.2;
          b.box(x - 0.45, 0, -0.45, x + 0.45, 0.66, 0.45, 'wood#8a5a34');
          b.box(x - 0.52, 0.66, -0.52, x + 0.52, 0.72, 0.52, i % 2 ? 'fabric#f4c41e' : 'fabric#f4f2ea', { bottom: true });
          b.quad(V(x - 0.52, 0.3, 0.53), V(x + 0.52, 0.3, 0.53), V(x + 0.52, 0.68, 0.52), V(x - 0.52, 0.68, 0.52), i % 2 ? 'fabric#f4c41e' : 'fabric#f4f2ea', { double: true });
          blGebogan(b, r, x, 0.72, 0, 0.9 + r() * 0.35);
          if (i % 2 === 0) blCanang(b, r, x + 0.3, 0.72, 0.3);
        }
        for (const x of [-7, 7]) blUmbrella(b, x, -0.2, { cloth: x > 0 ? '#f4c41e' : '#f4f0e0' });
      }, f.at, -(f.half + 2.3), { face: 'road', y: f.roadY(f.at) - 0.05 });
    },
    familygate(f) {
      f.put('bl_gate', f.at, f.half + 4.4, { face: 'road', y: f.roadY(f.at) - 0.08, scale: 1.25 });
      for (const ds of [-10.5, -6, 6, 10.5]) f.put('bl_wall', f.at + ds, f.half + 4.4, { face: 'road', y: f.roadY(f.at) - 0.08 });
      for (const ds of [-3.2, 3.2]) f.put('bl_statue', f.at + ds, f.half + 2.9, { face: 'road', y: f.roadY(f.at) - 0.1, scale: 0.8 });
      f.put('bl_frangipani', f.at - 8, f.half + 8, { y: f.roadY(f.at) - 0.1 });
      for (const ds of [-1.4, 1.4]) f.put('bl_canang', f.at + ds, f.half + 3.2, { y: f.roadY(f.at) - 0.05, rot: ds });
    },
    warung(f) {
      f.put(`bl_warung${(f.at / 100) % 2 < 1 ? 0 : 1}`, f.at, -(f.half + 4.4), { face: 'road', y: f.roadY(f.at) - 0.5 });
      f.put('bl_scooter', f.at - 4, -(f.half + 1.6), { y: f.roadY(f.at - 4) - 0.05, rot: f.heading(f.at) + 0.2 });
    },
    banyantree(f) {
      f.put('bl_banyan', f.at, f.half + 11, { y: f.roadY(f.at) - 0.2 });
      f.put('bl_shrine', f.at + 7, f.half + 5.5, { face: 'road', y: f.roadY(f.at) - 0.1, scale: 0.7 });
      for (const ds of [-6, -3]) f.put('bl_umbrella', f.at + ds, f.half + 4, { y: f.roadY(f.at) - 0.1 });
    },
    jatiview(f) {
      f.build((b) => { for (const x of [-1.6, 1.6]) b.beam(V(x, 0, 0), V(x, 2.4, 0), 0.14, 'wood#6a4a30'); b.sign(names.jati, 0, 2.0, 0.09, { width: 3.4 }); }, f.at, -(f.half + 2.2), { face: 'driver', y: f.roadY(f.at) - 0.1 });
      f.put('bl_bale', f.at + 18, -(f.half + 6), { face: 'road', y: f.roadY(f.at + 18) - 0.8 });
      f.build((b) => rail(b, -4, 4, -0.8, { mat: 'thatch#c8b060', gap: 1.3 }), f.at + 10, -(f.half + 3), { face: 'road', y: f.roadY(f.at + 10) - 0.06 });
    },
    farmers(f) {
      // bamboo poles and lines of little flags strung over the ripening rice to keep the birds off
      for (let k = 0; k < 3; k++) {
        const s = f.at + k * 14, side = k % 2 ? 1 : -1, d = side * (blEdge(s, 0, side) + 4.5);
        f.build((b) => {
          const r = kit.rng(742 + k), tops = [];
          for (let i = 0; i < 4; i++) {
            const x = -6 + i * 4, z = (r() - 0.5) * 2.4, top = V(x + (r() - 0.5) * 0.3, 2.1 + r() * 0.5, z);
            b.beam(V(x, -0.3, z), top, 0.05, 'thatch#c8b060');
            b.quad(top, V(top.x + 0.7, top.y - 0.08, z + 0.1), V(top.x + 0.62, top.y - 0.45, z + 0.14), V(top.x, top.y - 0.4, z), pick(r, ['fabric#f4f0e4', 'fabric#e8301a', 'fabric#f4c41e']), { double: true });
            tops.push(top);
          }
          for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) {
            const p = tops[i].clone().lerp(tops[i + 1], j / 9).add(V(0, -0.55 - Math.sin((j / 9) * Math.PI) * 0.25, 0)), q = tops[i].clone().lerp(tops[i + 1], (j + 1) / 9).add(V(0, -0.55 - Math.sin(((j + 1) / 9) * Math.PI) * 0.25, 0));
            b.beam(p, q, 0.012, 'thatch#d8c878');
            b.blade(p, p.clone().add(V(0.09, -0.24, 0.03)), p.clone().add(V(0.16, -0.02, 0)), j % 2 ? 'fabric#f4f0e4' : 'fabric#e8601a');
          }
        }, s, d, { face: 'road', y: f.roadY(s) - 0.55 + (side > 0 ? 1 : 0) * BL_STEP });
        f.reserve(s - 7, s + 7, d - 2, d + 2);
      }
    },
    ducks(f) {
      // the duck keeper drives his flock along the paddy with a flag on a pole
      const d = -(blEdge(f.at + 10, 0, -1) + 3.5), dy = f.roadY(f.at) - 0.55;
      f.build((b) => { b.beam(V(0.3, 0, 0.3), V(0.55, 2.8, 0.35), 0.045, 'thatch#c8b060'); b.quad(V(0.55, 2.3, 0.35), V(1.15, 2.4, 0.4), V(1.15, 2.8, 0.4), V(0.55, 2.8, 0.35), 'fabric#f4f0e4', { double: true }); }, f.at - 3, d, { face: 'road', y: dy });
      // (legs down in the flooded tread)
      for (let i = 0; i < 34; i++) { const s = f.at + i * 0.55 + (i % 3) * 0.2, at = d + ((i * 7) % 5) * 0.38 - 0.8; f.put(i % 3 === 2 ? 'bl_duck2' : 'bl_duck', s, at, { y: f.roadY(s) - 0.68, rot: f.heading(s) + (hash(i) - 0.5) * 0.6 }); }
    },
    subakshrine(f) {
      for (const [ds, side] of [[0, 1], [3, 1]]) { const d = side * (blEdge(f.at, 0, side) + 2); f.put('bl_shrine', f.at + ds * 1.6, d, { face: 'road', y: f.roadY(f.at) + BL_STEP - 0.9, scale: 0.55 }); }
      f.put('bl_umbrella', f.at - 3, 9.6, { y: f.roadY(f.at) - 0.1 });
      f.put('bl_statue', f.at + 8, f.half + 3, { face: 'road', y: f.roadY(f.at) - 0.1, scale: 0.75 });
    },
    kites(f) {
      // the great kites of the windy dry season, flown from the fields
      const made = [0, 1, 2, 3, 4].map((i) => {
        const [geo, mat] = kit.make((b) => {
          const c = ['#c8241a', '#141416', '#f4f0e4', '#f4c41e'];
          // bebean: the fish-shaped kite
          b.tri(V(0, 2.2, 0), V(-2.6, 0, 0), V(0, -0.4, 0), `fabric${c[i % 4]}`);
          b.tri(V(0, 2.2, 0), V(0, -0.4, 0), V(2.6, 0, 0), `fabric${c[(i + 1) % 4]}`);
          b.tri(V(0, -0.4, 0), V(-1.6, -2.3, 0), V(0, -1.4, 0), `fabric${c[(i + 2) % 4]}`);
          b.tri(V(0, -0.4, 0), V(0, -1.4, 0), V(1.6, -2.3, 0), `fabric${c[i % 4]}`);
          for (const [p, q] of [[V(-2.6, 0, 0), V(0, 2.2, 0)], [V(0, 2.2, 0), V(2.6, 0, 0)], [V(0, 2.2, 0), V(0, -1.4, 0)]]) b.beam(p, q, 0.07, 'thatch#c8b060');
          for (let k = 0; k < 12; k++) { const y = -2.0 - k * 0.55; b.tri(V(Math.sin(k) * 0.25, y, 0), V(Math.sin(k + 0.6) * 0.25 - 0.1, y - 0.55, 0), V(Math.sin(k + 0.6) * 0.25 + 0.1, y - 0.55, 0), `fabric${c[(k + i) % 4]}`); }
        });
        f.own(geo);
        const g = new THREE.Group(), back = new THREE.Mesh(geo, mat);
        back.rotation.y = Math.PI;
        g.add(new THREE.Mesh(geo, mat), back);
        f.add(g, f.at + i * 34, (i % 2 ? 1 : -1) * (28 + i * 9), { y: f.roadY(f.at) + 24 + (i % 3) * 7 });
        g.scale.setScalar(1.2 + (i % 3) * 0.3);
        return { g, home: g.position.clone(), i };
      });
      return { update: ({ t }) => { for (const { g, home, i } of made) { g.position.set(home.x + Math.sin(t * 0.6 + i * 2) * 2.4, home.y + Math.sin(t * 0.9 + i) * 1.4, home.z); g.rotation.set(-0.2, Math.sin(t * 0.4 + i) * 0.3, Math.sin(t * 0.7 + i * 3) * 0.14); } } };
    },
    monkeys(f) {
      for (const side of [-1, 1]) for (let i = 0; i < 6; i++) { const s = f.at + i * 4.4 + hash(i + side) * 2, d = side * (f.half + 1.5 + hash(i * 3 + side) * 1.6); f.put('bl_monkey', s, d, { y: f.groundY(s, d) - 0.02, rot: hash(i * 7 + side) * 6 }); }
      f.build((b) => { b.beam(V(0, 0, 0), V(0, 1.8, 0), 0.1, 'wood#6a4a30'); b.sign(names.monkey, 0, 2.0, 0.08, { width: 2.4 }); }, f.at - 10, -(f.half + 1.8), { face: 'driver', y: f.roadY(f.at) - 0.1 });
    },
    guardians(f) {
      for (let i = 0; i < 6; i++) for (const side of [-1, 1]) { const s = f.at + i * 7; f.put('bl_statue', s, side * (f.half + 2.6), { face: 'road', y: f.roadY(s) - 0.15, scale: 1.1 }); }
    },
    splitgate(f) {
      // a great candi bentar standing across the road itself
      f.build((b) => {
        for (const s of [-1, 1]) b.at(s * 6.2, 0, 0, 0, () => blGateHalf(b, s));
        for (const s of [-1, 1]) { b.at(s * 10.2, 0, 0, 0, () => blWall(b)); blUmbrella(b, s * 5.2, 1.6, { h: 3.6, cloth: s > 0 ? '#f4c41e' : '#f4f0e0' }); }
      }, f.at, 0, { y: f.roadY(f.at) - 0.1, rot: f.heading(f.at) });
    },
    lakemeru(f) {
      for (const [ds, d, tiers, k] of [[0, -44, 11, 1], [30, -58, 3, 0.75], [-24, -31, 7, 0.55]]) {
        const s = f.at + ds;
        f.put('bl_islet', s, d, { y: f.level + 0.1, rot: f.heading(s) + Math.PI / 2, scale: k });
        f.put(`bl_meru${tiers}`, s, d, { y: f.level + 0.55 * k, face: 'road', scale: k * 1.15 });
      }
      f.build((b) => { for (const x of [-1.5, 1.5]) b.beam(V(x, 0, 0), V(x, 2.4, 0), 0.14, 'wood#6a4a30'); b.sign(names.bratan, 0, 2.0, 0.09, { width: 3.2 }); }, f.at - 60, -(f.half + 2.2), { face: 'driver', y: f.roadY(f.at - 60) - 0.1 });
    },
    jukung(f) {
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'bl_canoe', s: f.at + i * 40, d: -(70 + i * 45), y: f.level - 0.08, rot: Math.PI / 2 + i, step: cruise(50, 0.7, i / 3) })));
    },
    lakegarden(f) {
      for (let i = 0; i < 26; i++) { const s = f.at + i * 3, d = -(f.half + 3 + (i % 3) * 1.3); f.put(i % 2 ? 'bl_marigold' : 'bl_flowers', s, d, { y: f.groundY(s, d) - 0.1, rot: i }); }
      f.put('bl_frangipani', f.at + 12, -(f.half + 8), { y: f.roadY(f.at) - 0.4 });
      f.put('bl_frangipani', f.at + 58, -(f.half + 8), { y: f.roadY(f.at) - 0.4, rot: 2 });
      for (const ds of [20, 34, 48]) f.put('bl_umbrellaw', f.at + ds, -(f.half + 7), { y: f.groundY(f.at + ds, -(f.half + 7)) - 0.1 });
    },
    lakeshrines(f) {
      for (let i = 0; i < 4; i++) { const s = f.at + i * 9; f.put(i % 2 ? 'bl_meru3' : 'bl_shrine', s, f.half + 9, { face: 'road', y: f.roadY(s) - 0.4, scale: 0.75 }); f.put('bl_wall', s + 4, f.half + 5.4, { face: 'road', y: f.roadY(s) - 0.1 }); }
    },
    gamelan(f) {
      f.put('bl_bale', f.at, f.half + 11, { face: 'road', y: f.roadY(f.at) - 0.3, scale: [2.2, 1.2, 1.4] });
      f.build((b) => blGamelan(b, kit.rng(747)), f.at, f.half + 6.4, { face: 'road', y: f.roadY(f.at) - 0.06 });
      for (const ds of [-7.4, 7.4]) f.put('bl_umbrella', f.at + ds, f.half + 4.4, { y: f.roadY(f.at) - 0.1 });
    },
    procession(f) {
      // the way of the procession lined with fringed umbrellas and tall leaning umbul-umbul flags
      for (let i = 0; i < 12; i++) f.put(i % 2 ? 'bl_umbrella' : 'bl_umbrellaw', f.at - 18 + i * 3.2, -(f.half + 1.5), { y: f.roadY(f.at - 18 + i * 3.2) - 0.08 });
      f.build((b) => {
        const tones = ['fabric#f4c41e', 'fabric#f4f2ea', 'fabric#c8241a', 'fabric#2a8a4a', 'fabric#e8601a'];
        for (let i = 0; i < 9; i++) {
          const x = -18 + i * 4.5;
          const pts = [V(x, 0, 0), V(x, 3.4, 0), V(x + 0.15, 5.2, 0.05), V(x + 0.55, 6.2, 0.12), V(x + 1.05, 6.5, 0.18)];
          tube(b, pts, 0.05, 0.015, 'thatch#c8b060', 6);
          for (let k = 0; k < 4; k++) {
            const a = pts[k].clone(), c = pts[k + 1].clone(), w = 0.66 - k * 0.14;
            if (a.y < 1.2) a.y = 1.2;
            b.quad(a, c, c.clone().add(V(w * 0.8, -w * 0.25, 0)), a.clone().add(V(w, -0.05, 0)), tones[(i + (k > 1 ? 1 : 0)) % 5], { double: true });
          }
        }
      }, f.at, -(f.half + 2.6), { face: 'road', y: f.roadY(f.at) - 0.08 });
    },
    temple(f) {
      // the village temple on its festival day: split gate, courtyard, meru, umbrellas
      const d = -(f.half + 9), y = f.roadY(f.at) - 0.1;
      f.put('bl_gate', f.at, d, { face: 'road', y, scale: 1.6 });
      for (const ds of [-21, -15, -9, 9, 15, 21]) f.put('bl_wall', f.at + ds, d, { face: 'road', y, scale: [1, 1.2, 1] });
      for (const [ds, dd, t] of [[-10, -12, 7], [0, -17, 11], [11, -12, 5]]) f.put(t === 5 ? 'bl_meru3' : `bl_meru${t}`, f.at + ds, d + dd, { face: 'road', y });
      for (const ds of [-6, -4, 4, 6]) f.put(ds % 6 ? 'bl_umbrellaw' : 'bl_umbrella', f.at + ds, d + 2.4, { y, scale: 1.1 });
      for (const ds of [-3.4, 3.4]) f.put('bl_statue', f.at + ds, d + 2.2, { face: 'road', y });
      f.build((b) => { const r = kit.rng(750); for (const x of [-9, -6.6, 6.6, 9]) { b.box(x - 0.45, 0, -0.45, x + 0.45, 0.66, 0.45, BL_STONE); blGebogan(b, r, x, 0.66, 0, 1.15); } }, f.at, -(f.half + 4.4), { face: 'road', y: f.roadY(f.at) - 0.06 });
      f.build((b) => { for (const x of [-5.2, 5.2]) b.beam(V(x, 0, 0), V(x, 7.6, 0), 0.11, 'thatch#c8b060'); b.sign(names.galungan, 0, 6.9, 0.04, { width: 5.4, back: false }); b.at(0, 0, 0, Math.PI, () => b.sign(names.galungan, 0, 6.9, 0.04, { width: 5.4, back: false })); b.beam(V(-5.2, 7.4, 0), V(5.2, 7.4, 0), 0.06, 'thatch#c8b060'); }, f.at - 40, 0, { y: f.roadY(f.at - 40) - 0.1, rot: f.heading(f.at - 40) });
    },
  };
  P.add('canoe', (b) => { const r = kit.rng(751); smallBoat(b, { len: 6, beam: 1.0, wood: '#5a3a24', rim: '#c8a46a', depth: 0.4 }); person(b, r, -1.4, -0.1, 0, { pose: 'sit', arms: 'hold', hat: 'cone', hatColor: '#c8b47a' }, Math.PI / 2); b.beam(V(-1.1, 0.9, 0.2), V(-0.4, 0.05, 0.9), 0.04, 'wood#8a6a48'); });

  return {
    parts: farLight(P.parts), populate, events,
    backdrop(b) {
      // Gunung Agung: the great cone with its broken summit
      const th = -74 * b.DEG, cx = Math.cos(th) * 2300, cz = Math.sin(th) * 2300;
      b.range({ r0: 1400, r1: 3300, na: 240, nr: 54, height: (x, z) => { const d = Math.hypot(x - cx, z - cz) / 900; if (d >= 1) return 0; const h = 640 * Math.pow(1 - d, 1.55), lip = 640 * Math.pow(1 - 0.075, 1.55); return (d < 0.075 ? lip - (0.075 - d) * 500 : h) * (1 + 0.07 * b.fbm(x / 140, z / 140) * d * 3); } },
        { rock: '#5c5a62', rock2: '#726a68', veg: '#2e4a32', vegLine: 300, vegAmt: 0.95, haze: 0.56, bump: 0.8, mist: 0.75 }, -28);
      b.range({ r0: 950, r1: 2000, na: 260, nr: 36, height: (x, z, th2, t) => b.crest(t, x, z) * (20 + 130 * Math.max(0, b.fbm(x / 420, z / 420) + 0.22)) },
        { rock: '#4a5e48', veg: '#22481c', vegLine: 300, vegAmt: 1, haze: 0.44, bump: 0.55, mist: 0.7 }, -24);
    },
  };
}

const BALI = {
  id: 'id-bali',
  country: 'Indonesia', name: 'Bali', flag: '🇮🇩', continent: 'asia', leftHand: true,
  blurb: 'Ngày lễ Galungan: cột penjor, cổng chẻ đôi, ruộng bậc thang Jatiluwih và đền trên hồ Beratan',
  kind: ['island', 'temple', 'countryside'],
  season: 'summer',
  road: { lanes: 2, laneWidth: 3.0, shoulder: 0.4, surface: 'asphalt', bend: 0.8, height: blRoadY, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: 0, color: '#2c5a50', mix: 0.62, waves: 0.18 },
  times: { day: 4, sunset: 4, dawn: 4, night: 1 },
  weather: { clear: 6, overcast: 2, rain: 1, storm: 0.2, snow: 0, fog: 0.9 },
  air: { tint: '#c4d8d8', mix: 0.14, near: 300, far: 2200 },
  life: [],
  traffic: {
    density: 0.5,
    mix: { sedan: 1, suv: 2, van: 2, pickup: 1.5, truck: 0.5, scooter: 10, bicycle: 0.5 },
    local: [
      { id: 'sarong', part: 'bl_scooter', kmh: 30, share: 1, reason: 'Người mặc sarong đi xe máy đến đền' },
      { id: 'templepickup', part: 'bl_pickup', kmh: 32, share: 0.3, reason: 'Xe bán tải chở ban nhạc đến lễ đền' },
    ],
  },
  people: {
    density: 0.5,
    dress: ['áo kebaya trắng và sarong', 'khăn udeng trên đầu đàn ông', 'nón lá của nông dân'],
    activities: ['đội lễ vật đến đền', 'đặt canang sari', 'làm ruộng', 'chăn vịt', 'thả diều', 'chơi gamelan'],
  },
  signs: { style: 'vienna', name: 'Ubud', alt: 'Bali · Indonesia' },
  authentic: {
    penjorarch: 'Penjor dựng trước mỗi nhà dịp Galungan, uốn cong trên đường làng',
    offerings: 'Tháp lễ vật gebogan bày sẵn ven đường trước khi đội đến đền',
    familygate: 'Cổng candi bentar của nhà truyền thống Bali',
    warung: 'Quán warung ven đường làng',
    banyantree: 'Cây đa thiêng quấn vải poleng với bàn thờ',
    jatiview: 'Ruộng bậc thang Jatiluwih theo hệ thống tưới subak (di sản UNESCO)',
    farmers: 'Cột tre và dây cờ nhỏ đuổi chim trên ruộng lúa đang chín',
    ducks: 'Đàn vịt thả đồng quanh cây sào treo cờ của người chăn',
    subakshrine: 'Bàn thờ nữ thần lúa Dewi Sri giữa ruộng',
    kites: 'Mùa gió khô người Bali thả diều lớn hình cá (bebean)',
    monkeys: 'Khỉ đuôi dài sống quanh rừng đền',
    guardians: 'Tượng hộ vệ rêu phong quấn vải poleng',
    splitgate: 'Cổng chẻ đôi candi bentar dẫn vào vùng đền',
    lakemeru: 'Đền Ulun Danu Beratan, tháp meru mái sợi cọ trên hồ',
    jukung: 'Thuyền nhỏ đánh cá trên hồ Beratan',
    lakegarden: 'Vườn hoa quanh khu đền bên hồ',
    lakeshrines: 'Bàn thờ và tháp meru ven hồ',
    gamelan: 'Dàn nhạc gamelan đồng bày sẵn cho lễ đền',
    procession: 'Lọng tedung và cờ umbul-umbul dựng dọc đường rước lễ',
    temple: 'Đền làng ngày Galungan, băng chúc mừng lễ',
    birds: 'Cò trắng bay về ruộng lúc chiều',
  },
  route: {
    length: 6000, limit: 40,
    zones: [{ from: 0, limit: 30 }, { from: 1400, limit: 45 }, { from: 2800, limit: 30 }, { from: 3600, limit: 45 }, { from: 4700, limit: 30 }],
    blend: 90,
    segments: [
      {
        at: 0, id: 'ubud', name: 'Làng Ubud ngày Galungan', terrain: blTerrain, ground: BL_GROUND, pavement: 1.8,
        plants: [
          { kind: 'bl_coco0', per100: 6, d: [12, 45], scale: [0.85, 1.15] },
          { kind: 'bl_coco1', per100: 4, d: [12, 40], scale: [0.85, 1.15] },
          { kind: 'bl_frangipani', per100: 4, d: [8.4, 14], scale: [0.8, 1.1] },
          { kind: 'bl_banana', per100: 8, d: [10, 30], scale: [0.8, 1.2] },
          { kind: 'bl_flowers', per100: 10, d: [6, 6.6], scale: [0.7, 1] },
          { kind: 'bl_junglefar', per100: 40, d: [34, 140], scale: [0.8, 1.4] },
        ],
      },
      {
        at: 1400, id: 'jati', name: 'Ruộng bậc thang Jatiluwih', terrain: blTerrain, ground: BL_PADDY, pavement: 0.8,
        plants: [
          { kind: 'bl_coco0', per100: 3, d: [62, 110], scale: [0.8, 1.15] },
          { kind: 'bl_coco1', per100: 3, d: [6.6, 8], scale: [0.6, 0.85] },
          { kind: 'bl_coco1', per100: 4, d: [58, 90], scale: [0.8, 1.2] },
          { kind: 'bl_marigold', per100: 10, d: [5, 6.2], scale: [0.7, 1] },
          { kind: 'bl_grass', per100: 100, d: [4.2, 8.2], scale: [0.7, 1.2] },
          { kind: 'bl_junglefar', per100: 40, d: [66, 150], scale: [0.9, 1.5] },
        ],
      },
      {
        at: 2800, id: 'forest', name: 'Rừng đền khỉ', terrain: blTerrain, ground: BL_GROUND, pavement: 1.0,
        plants: [
          { kind: 'bl_jungle', per100: 17, d: [7, 30], scale: [0.7, 1.2] },
          { kind: 'bl_junglefar', per100: 70, d: [26, 110], scale: [0.8, 1.5] },
          { kind: 'bl_fern', per100: 45, d: [4.6, 14], scale: [0.6, 1.3] },
          { kind: 'bl_banana', per100: 6, d: [6, 16], scale: [0.8, 1.2] },
          { kind: 'bl_grass', per100: 70, d: [4.2, 8], scale: [0.8, 1.4] },
        ],
      },
      {
        at: 3600, id: 'bratan', name: 'Đền Ulun Danu Beratan', terrain: blTerrain, ground: BL_GROUND, pavement: 1.2,
        plants: [
          { kind: 'bl_coco0', per100: 2, d: [9, 12], side: 'left', scale: [0.8, 1.1] },
          { kind: 'bl_flowers', per100: 16, d: [5, 11], scale: [0.7, 1.1] },
          { kind: 'bl_grass', per100: 90, d: [4.4, 13], scale: [0.7, 1.2] },
          { kind: 'bl_jungle', per100: 9, d: [14, 46], side: 'right', scale: [0.7, 1.1] },
          { kind: 'bl_junglefar', per100: 55, d: [36, 150], side: 'right', scale: [0.8, 1.5] },
        ],
      },
      {
        at: 4700, id: 'odalan', name: 'Đền làng mở hội', terrain: blTerrain, ground: BL_GROUND, pavement: 1.8,
        plants: [
          { kind: 'bl_coco0', per100: 6, d: [14, 45], scale: [0.85, 1.15] },
          { kind: 'bl_coco1', per100: 4, d: [14, 40], scale: [0.85, 1.15] },
          { kind: 'bl_frangipani', per100: 6, d: [8.4, 13], scale: [0.8, 1.15] },
          { kind: 'bl_marigold', per100: 8, d: [6, 6.6] },
          { kind: 'bl_junglefar', per100: 40, d: [34, 140], scale: [0.8, 1.4] },
        ],
      },
    ],
    events: [
      { at: 90, span: 58, kind: 'penjorarch', name: 'Hàng cột penjor' },
      { at: 280, span: 16, kind: 'offerings', name: 'Tháp lễ vật gebogan' },
      { at: 470, span: 24, kind: 'familygate', name: 'Cổng nhà Bali', clear: [6, 15] },
      { at: 690, span: 10, kind: 'warung', name: 'Quán warung' },
      { at: 900, span: 28, kind: 'banyantree', name: 'Cây đa thiêng' },
      { at: 1100, span: 58, kind: 'penjorarch', name: 'Đường làng treo penjor' },
      { at: 1300, span: 16, kind: 'offerings', name: 'Lễ vật Galungan' },
      { at: 1500, span: 30, kind: 'jatiview', name: 'Ruộng bậc thang Jatiluwih' },
      { at: 1700, span: 36, kind: 'farmers', name: 'Cờ đuổi chim trên ruộng' },
      { at: 1930, span: 22, kind: 'ducks', name: 'Đàn vịt ra đồng' },
      { at: 2140, span: 14, kind: 'subakshrine', name: 'Bàn thờ thần lúa' },
      { at: 2300, span: 140, kind: 'kites', name: 'Diều mùa gió', lead: 600, trail: 200 },
      { at: 2600, span: 36, kind: 'farmers', name: 'Ruộng sắp gặt' },
      { at: 2870, kind: 'splitgate', name: 'Cổng trời candi bentar', lead: 500 },
      { at: 3060, span: 30, kind: 'monkeys', name: 'Đàn khỉ bên đường' },
      { at: 3260, span: 40, kind: 'guardians', name: 'Tượng hộ vệ rêu phong' },
      { at: 3450, span: 28, kind: 'banyantree', name: 'Đa cổ trong rừng' },
      { at: 3700, span: 90, kind: 'lakegarden', name: 'Vườn hoa bên hồ' },
      { at: 3960, span: 30, kind: 'lakemeru', name: 'Ulun Danu Beratan', lead: 900, trail: 300 },
      { at: 4160, span: 100, kind: 'jukung', name: 'Thuyền trên hồ' },
      { at: 4360, span: 36, kind: 'lakeshrines', name: 'Đền ven hồ' },
      { at: 4560, kind: 'birds', name: 'Cò bay về', params: { d: -50, count: 24, height: 20, size: 0.9, color: '#f4f0e8' } },
      { at: 4800, span: 58, kind: 'penjorarch', name: 'Vào làng hội' },
      { at: 5000, span: 16, kind: 'gamelan', name: 'Dàn gamelan' },
      { at: 5220, span: 34, kind: 'procession', name: 'Đường rước lọng và cờ' },
      { at: 5460, span: 40, kind: 'temple', name: 'Đền làng ngày Galungan', lead: 700 },
      { at: 5680, span: 10, kind: 'warung', name: 'Quán cà phê Bali' },
      { at: 5850, span: 24, kind: 'familygate', name: 'Cổng cuối làng', clear: [6, 15] },
    ],
  },
  init: baliInit,
};

/* ################################ SINGAPORE: hoàng hôn và đêm bên vịnh ################################ */
const SG_ROAD = 2.5;
const sgLeft = (s, a, ry, level) => {
  // the river along Boat Quay, the open bay, then the lake in the gardens
  const river = smooth(1300, 1340, s) * (1 - smooth(2460, 2500, s));
  const riverY = a < 12 ? ry - 0.1 : a < 13 ? lerp(ry - 0.1, level - 2.5, a - 12) : a < 50 ? level - 2.5 : a < 51 ? lerp(level - 2.5, ry - 0.8, a - 50) : ry - 0.8;
  const bay = smooth(3300, 3340, s) * (1 - smooth(4520, 4560, s));
  const bayY = a < 12 ? ry - 0.1 : a < 13 ? lerp(ry - 0.1, level - 3, a - 12) : a < 560 ? level - 3 : a < 580 ? lerp(level - 3, level + 1.6, (a - 560) / 20) : level + 1.6;
  const pond = smooth(4620, 4680, s) * (1 - smooth(5450, 5500, s));
  const pondY = a < 30 ? ry - 0.1 : a < 34 ? lerp(ry - 0.1, level - 1.5, (a - 30) / 4) : a < 66 ? level - 1.5 : a < 70 ? lerp(level - 1.5, ry - 0.6, (a - 66) / 4) : ry - 0.6;
  return lerp(lerp(lerp(ry - 0.1, riverY, river), bayY, bay), pondY, pond);
};
const sgTerrain = sides(sgLeft, flat({ drop: 0.1, rough: 0.02 }));
const SG_GROUND = { pave: ['paving', [0.86, 0.8, 0.74]], verge: ['paving', [0.8, 0.75, 0.7]], land: ['paving', [0.62, 0.6, 0.58]], shore: ['paving', [0.5, 0.48, 0.45]] };
const SG_GREEN = { pave: ['paving', [0.86, 0.82, 0.76]], verge: ['meadow', [0.62, 1.0, 0.42]], land: ['meadow', [0.55, 0.95, 0.4]], shore: ['paving', [0.5, 0.48, 0.45]] };
const SG_PASTEL = ['#9fd6c0', '#f2b4ac', '#f4d888', '#a6c8e6', '#ec9a72', '#c6b4e0', '#f4efe2'];

// window bands of a high-rise: one quad per face, lit rooms come from the window texture
// lit offices come in irregular runs, the rest of the glass stays dark
function sgWindows(b, x0, x1, y0, y1, z0, z1, mat, { floor = 3.4, bay = 3, lit = 0.42, seed = 1 } = {}) {
  const nx = Math.max(1, Math.round((x1 - x0) / bay)), nz = Math.max(1, Math.round((z1 - z0) / bay)), ny = Math.max(1, Math.round((y1 - y0) / floor));
  const rnd = rng(seed * 131 + nx * 7 + ny * 13 + Math.round(x1 * 3 + z1));
  const q = (a, c, n) => {
    const P = (u, y) => V(lerp(a[0], c[0], u), y, lerp(a[1], c[1], u));
    for (let j = 0; j < ny; j += 2) {
      const h0 = y0 + ((y1 - y0) * j) / ny, h1 = y0 + ((y1 - y0) * Math.min(ny, j + 2)) / ny;
      for (let i = 0; i < n;) {
        const run = Math.min(n - i, 2 + ((rnd() * 4) | 0)), u = i / n, v = (i + run) / n;
        b.quad(P(u, h0), P(v, h0), P(v, h1), P(u, h1), rnd() < lit ? mat : { l: 'glass', c: '#8aa0b4' }, { uv: [[i, j], [i + run, j], [i + run, Math.min(ny, j + 2)], [i, Math.min(ny, j + 2)]] });
        i += run;
      }
    }
  };
  q([x0, z1], [x1, z1], nx); q([x1, z1], [x1, z0], nz); q([x1, z0], [x0, z0], nx); q([x0, z0], [x0, z1], nz);
}
// an office tower of the financial district
function sgTower(b, v) {
  const [w, d, h] = [[26, 22, 130], [22, 22, 165], [32, 20, 96]][v];
  b.box(-w / 2 - 2, -2, -d / 2 - 2, w / 2 + 2, 9, d / 2 + 2, 'concrete#cbc6bb');
  // glazed lobbies and offices along the flanks too: the podium is seen from the side as you drive past
  for (const s of [-1, 1]) for (let z = -d / 2; z < d / 2 - 1; z += 3.2) {
    const X = s * (w / 2 + 2.05), a = s > 0 ? z + 2.9 : z + 0.3, c = s > 0 ? z + 0.3 : z + 2.9;
    b.quad(V(X, 0.6, a), V(X, 0.6, c), V(X, 4.4, c), V(X, 4.4, a), { l: 'glass', c: '#c8a878', glow: 0.26 });
    b.quad(V(X, 5.3, a), V(X, 5.3, c), V(X, 8, c), V(X, 8, a), { l: 'window', c: '#8a9cb0' }, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
    b.box(X - 0.06, 0.6, z + 1.55, X + 0.06, 4.4, z + 1.65, 'metal#5a6068');
  }
  for (let x = -w / 2; x < w / 2 - 1; x += 3.2) {
    b.quad(V(x + 0.3, 0.6, d / 2 + 2.05), V(x + 2.9, 0.6, d / 2 + 2.05), V(x + 2.9, 4.4, d / 2 + 2.05), V(x + 0.3, 4.4, d / 2 + 2.05), { l: 'glass', c: '#c8a878', glow: 0.26 });
    b.box(x + 1.55, 0.6, d / 2 + 2.04, x + 1.65, 4.4, d / 2 + 2.12, 'metal#5a6068');
    b.quad(V(x + 0.3, 5.3, d / 2 + 2.05), V(x + 2.9, 5.3, d / 2 + 2.05), V(x + 2.9, 8, d / 2 + 2.05), V(x + 0.3, 8, d / 2 + 2.05), { l: 'window', c: '#8a9cb0' }, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  }
  b.box(-w / 2 - 2.4, 4.6, -d / 2 - 2.4, w / 2 + 2.4, 5.1, d / 2 + 2.6, 'metal#8a929c', { bottom: true });
  // clean curtain walls (patches of odd panes read as patchwork), each tower its own plan and crown
  glassTower(b, w, d, h, { tint: ['#8fb0c8', '#b8ccd8', '#9cbab4'][v], steps: [2, 1, 3][v], plan: ['cut', 'round', 'box'][v], top: ['frame', 'drum', 'mast'][v], accent: ['#8ad0ff', null, '#ffc86a'][v] });
  // Singapore plants its buildings: the podium roof and a sky terrace part of the way up
  const r = rng(824 + v);
  for (let x = -w / 2 - 1; x <= w / 2 + 1; x += 2.4) leaves(b, r, x, 9.7, d / 2 + 1.2, 1.3, 0.8, 0.9, 26, 0.55, ['leaf#4f8a2c', 'leaf#35681f', 'leaf#6aa038'], { shell: 0.5, droop: 0.5 });
  const sky = h * [0.34, 0.46, 0.28][v], rx = w / 2 + 0.5, rz = d / 2 + 0.5;
  if (v !== 1) b.box(-rx - 0.3, sky - 0.5, -rz - 0.3, rx + 0.3, sky, rz + 0.3, 'concrete#d0d4d0', { bottom: true });
  if (v !== 1) for (let x = -rx + 1; x <= rx - 0.9; x += 2.6) leaves(b, r, x, sky + 1.0, rz - 0.1, 1.2, 1.1, 0.7, 22, 0.6, ['leaf#4f8a2c', 'leaf#35681f', 'leaf#6aa038'], { shell: 0.5 });
}
// a Peranakan shophouse: covered five-foot way, carved half doors, louvred shutters, painted stucco
function sgShop(b, rnd, v, sign) {
  const w = 6, d = 9, front = d / 2, back = front - 1.7, gf = 3.5, top = 7.2;
  const wall = `plaster${SG_PASTEL[v]}`, trim = 'plaster#fbf7ee', shutter = ['wood#2a6a5c', 'wood#2e5a8a', 'wood#3c6a3a', 'wood#7a3a2a', 'wood#2a6a5c', 'wood#4a3a78', 'wood#2a5a7a'][v];
  b.box(-w / 2, -0.6, -d / 2, w / 2, 0.14, front + 0.1, 'paving#c87858');
  // the wall behind the five-foot way, with its door and two windows
  b.box(-w / 2, 0.14, -d / 2, w / 2, gf, back, wall);
  b.quad(V(-0.75, 0.14, back + 0.02), V(0.75, 0.14, back + 0.02), V(0.75, 2.7, back + 0.02), V(-0.75, 2.7, back + 0.02), { l: 'door', c: '#7a3a22', glow: 0.1 });
  for (const s of [-1, 1]) {
    // pintu pagar: the pair of low swing doors
    b.box(s * 0.04, 0.45, back + 0.12, s * 0.7, 1.7, back + 0.17, shutter);
    ball(b, s * 0.38, 1.72, back + 0.14, 0.1, 'metal#d8b048', { seg: 7, steps: 3 });
    b.quad(V(s * 1.9 - 0.62, 0.9, back + 0.03), V(s * 1.9 + 0.62, 0.9, back + 0.03), V(s * 1.9 + 0.62, 2.5, back + 0.03), V(s * 1.9 - 0.62, 2.5, back + 0.03), { l: 'lattice', c: '#d8b060', glow: 0.8 });
    b.box(s * 1.9 - 0.72, 0.8, back, s * 1.9 + 0.72, 0.9, back + 0.1, trim);
    // glazed Peranakan tiles below the windows
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x = s * 1.9 - 0.6 + i * 0.3, y = 0.2 + j * 0.3;
      b.quad(V(x, y, back + 0.03), V(x + 0.28, y, back + 0.03), V(x + 0.28, y + 0.28, back + 0.03), V(x, y + 0.28, back + 0.03), `mosaic${['#2a8a7a', '#e8708a', '#f4f0e0', '#2a5a9a'][(i + j + v) % 4]}`);
      ball(b, x + 0.14, y + 0.14, back + 0.04, 0.06, `paint${(i + j) % 2 ? '#f4c848' : '#c8386a'}`, { seg: 6, steps: 2, sy: 1 });
    }
    // columns of the five-foot way
    const x = s * (w / 2 - 0.16);
    b.box(x - 0.18, 0.14, front - 0.3, x + 0.18, gf, front, wall);
    b.box(x - 0.24, 0.14, front - 0.36, x + 0.24, 0.55, front + 0.04, trim);
    b.box(x - 0.26, 2.95, front - 0.36, x + 0.26, 3.2, front + 0.06, trim);
  }
  b.box(-w / 2, gf - 0.35, front - 0.32, w / 2, gf, front, wall);
  b.box(-w / 2, gf, -d / 2, w / 2, gf + 0.25, front + 0.14, trim, { bottom: true });
  ball(b, 0, 3.05, front - 0.9, 0.2, { l: 'paint', c: '#d8281c', glow: 1.4 }, { seg: 9, steps: 6, sy: 0.85 });
  // the upper floor with three tall shuttered windows under fanlights
  b.box(-w / 2, gf + 0.25, -d / 2, w / 2, top, front - 0.06, wall);
  for (let i = -1; i <= 1; i++) {
    const x = i * 1.8;
    b.quad(V(x - 0.56, 4.15, front - 0.04), V(x + 0.56, 4.15, front - 0.04), V(x + 0.56, 6.0, front - 0.04), V(x - 0.56, 6.0, front - 0.04), { l: 'window', c: '#e8d8b0' }, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
    for (const s of [-1, 1]) {
      const a = x + s * 0.56, c = x + s * (0.56 + 0.26);
      b.box(Math.min(a, c), 4.15, front - 0.04, Math.max(a, c), 6.0, front + 0.06, shutter);
      for (let y = 4.3; y < 5.9; y += 0.2) b.box(Math.min(a, c) + 0.04, y, front + 0.06, Math.max(a, c) - 0.04, y + 0.07, front + 0.09, shutter);
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI, c = ((k + 1) / 8) * Math.PI;
      b.tri(V(x, 6.08, front - 0.03), V(x + Math.cos(a) * 0.62, 6.08 + Math.sin(a) * 0.45, front - 0.03), V(x + Math.cos(c) * 0.62, 6.08 + Math.sin(c) * 0.45, front - 0.03), { l: 'glass', c: k % 2 ? '#ffd890' : '#a8d8c0', glow: 0.4 });
      b.beam(V(x + Math.cos(a) * 0.66, 6.08 + Math.sin(a) * 0.5, front), V(x + Math.cos(c) * 0.66, 6.08 + Math.sin(c) * 0.5, front), 0.09, trim);
    }
    b.box(x - 0.9, 4.0, front - 0.06, x + 0.9, 4.13, front + 0.14, trim);
  }
  for (const x of [-2.86, -0.9, 0.9, 2.86]) {
    b.box(x - 0.11, gf + 0.25, front - 0.06, x + 0.11, 6.65, front + 0.08, trim);
    b.box(x - 0.16, 6.45, front - 0.06, x + 0.16, 6.65, front + 0.14, trim);
  }
  b.box(-w / 2, 6.65, front - 0.1, w / 2, 6.75, front + 0.16, trim);
  for (let i = 0; i < 11; i++) { const x = -2.6 + i * 0.52; ball(b, x, 6.98, front - 0.04, 0.11, `paint${i % 2 ? '#e8688a' : '#4aa878'}`, { seg: 6, steps: 3 }); ball(b, x + 0.26, 6.92, front - 0.04, 0.07, 'paint#f4c848', { seg: 5, steps: 2 }); }
  b.box(-w / 2, top, front - 0.2, w / 2, top + 0.3, front + 0.12, trim);
  for (const s of [-1, 1]) {
    for (const y of [gf + 0.05, top - 0.1]) b.box(s * (w / 2) - 0.05, y, -d / 2, s * (w / 2) + 0.05, y + 0.16, front - 0.1, trim);
    for (const z of [-2.8, -0.2, 2.2]) for (const [y0, y1] of [[1.0, 2.5], [4.3, 5.9]]) {
      b.box(s * (w / 2) - 0.03, y0 - 0.12, z - 0.62, s * (w / 2) + 0.03, y1 + 0.12, z + 0.62, trim);
      for (const q of [-1, 1]) b.box(s * (w / 2) - 0.05, y0, Math.min(z, z + q * 0.52), s * (w / 2) + 0.05, y1, Math.max(z, z + q * 0.52) - 0.02, shutter);
    }
  }
  b.gable(0, top + 0.2, -0.3, w, d - 0.6, 1.7, v % 2 ? 'tile#b4563a' : 'tile#5a7a68', { over: 0.05, wall });
  if (sign) b.sign(sign, 0, 3.32, front + 0.06, { width: 3.4, back: false });
  // a pot of bougainvillea or a pair of stools on the five-foot way
  if (rnd() < 0.6) { const x = (rnd() < 0.5 ? -1 : 1) * (1.2 + rnd()); b.lathe(x, 0.14, back + 1.2, [[0.16, 0], [0.24, 0.3], [0.2, 0.38]], 'paint#3a6a8a', { seg: 10 }); leaves(b, rnd, x, 0.72, back + 1.2, 0.3, 0.3, 0.3, 30, 0.13, ['fabric#e8307a', 'leaf#4a7a2c', 'leaf#35601f']); }
}
function sgShopFar(b, v) {
  const w = 6, d = 9, front = d / 2, wall = `plaster${SG_PASTEL[v]}`;
  b.box(-w / 2, -0.6, -d / 2, w / 2, 7.2, front - 1.7, wall);
  b.box(-w / 2, 3.5, front - 1.7, w / 2, 7.2, front, wall, { bottom: true });
  for (const x of [-2.84, 2.84]) b.box(x - 0.18, 0, front - 0.3, x + 0.18, 3.5, front, wall);
  for (let i = -1; i <= 1; i++) b.quad(V(i * 1.8 - 0.8, 4.15, front + 0.03), V(i * 1.8 + 0.8, 4.15, front + 0.03), V(i * 1.8 + 0.8, 6.3, front + 0.03), V(i * 1.8 - 0.8, 6.3, front + 0.03), { l: 'shutters', c: '#3a7a68' });
  b.quad(V(-2.4, 0.3, front - 1.68), V(2.4, 0.3, front - 1.68), V(2.4, 2.8, front - 1.68), V(-2.4, 2.8, front - 1.68), { l: 'lattice', c: '#d8b060', glow: 0.7 });
  b.gable(0, 7.4, -0.3, w, d - 0.6, 1.7, v % 2 ? 'tile#b4563a' : 'tile#5a7a68', { over: 0.05, wall });
}
// the painted entrance tower of a South Indian temple, tier upon tier of figures
// one painted stucco deity, about 0.9 m: flared skirt, torso, head, pointed gilt crown and two arms
function sgDeity(b, x, y, z, face, cloth, skin) {
  b.lathe(x, y, z, [[0.17, 0], [0.13, 0.2], [0.07, 0.3], [0.12, 0.48], [0.05, 0.55]], `paint${cloth}`, { seg: 7 });
  ball(b, x, y + 0.63, z, 0.085, `paint${skin}`, { seg: 7, steps: 4 });
  b.lathe(x, y + 0.68, z, [[0.1, 0], [0.07, 0.08], [0.085, 0.1], [0.005, 0.24]], 'metal#e8c048', { seg: 6 });
  for (const s of [-1, 1]) {
    limb(b, V(x + s * 0.1, y + 0.47, z), V(x + s * 0.2, y + 0.3, z + face * 0.03), 0.032, 0.024, `paint${skin}`, 5);
    limb(b, V(x + s * 0.2, y + 0.3, z + face * 0.03), V(x + s * 0.13, y + 0.42, z + face * 0.11), 0.024, 0.018, `paint${skin}`, 5);
  }
}
// Nandi, the bull, lying along the top of the compound wall
function sgNandi(b, x, y, z, s) {
  const hide = 'plaster#f2eee4';
  limb(b, V(x - 0.34, y + 0.24, z), V(x + 0.34, y + 0.24, z), 0.24, 0.24, hide, 10);
  for (const q of [-1, 1]) ball(b, x + q * 0.34, y + 0.24, z, 0.238, hide, { seg: 10, steps: 6 });
  ball(b, x - s * 0.18, y + 0.44, z, 0.13, hide, { seg: 8, steps: 4 });
  limb(b, V(x + s * 0.3, y + 0.3, z), V(x + s * 0.5, y + 0.58, z), 0.13, 0.09, hide, 7);
  ball(b, x + s * 0.55, y + 0.62, z, 0.1, hide, { seg: 8, steps: 5 });
  limb(b, V(x + s * 0.55, y + 0.6, z), V(x + s * 0.7, y + 0.55, z), 0.075, 0.05, hide, 7);
  for (const q of [-1, 1]) limb(b, V(x + s * 0.52, y + 0.69, z + q * 0.06), V(x + s * 0.5, y + 0.83, z + q * 0.12), 0.026, 0.006, 'metal#d8b048', 5);
  for (const q of [-1, 1]) limb(b, V(x + s * 0.24, y + 0.09, z + q * 0.22), V(x + s * 0.5, y + 0.07, z + q * 0.2), 0.075, 0.05, hide, 6);
  b.cyl(x + s * 0.4, y + 0.36, z, 0.15, 0.13, 0.07, 'paint#e8a020', { seg: 8 });
}
function sgGopuram(b, rnd) {
  const tones = ['#2a9a98', '#e86a8a', '#f4c030', '#3a6ac0', '#e8602a', '#58a848', '#8a54a8'];
  const skins = ['#e8b890', '#7ab0d8', '#8ac07a', '#e8b890', '#f0c8a0'];
  b.box(-6, -0.6, -2.6, 6, 6.2, 2.6, 'stone#e8dcc4');
  b.quad(V(-1.8, 0, 2.62), V(1.8, 0, 2.62), V(1.8, 4.4, 2.62), V(-1.8, 4.4, 2.62), { l: 'door', c: '#c8822a', glow: 0.4 });
  for (const x of [-4.8, -3.2, 3.2, 4.8]) { b.cyl(x, 0, 2.75, 0.22, 0.2, 5.4, `plaster${tones[x > 0 ? 3 : 0]}`, { seg: 8 }); b.box(x - 0.36, 5.4, 2.4, x + 0.36, 5.8, 3.0, 'plaster#f4c030'); }
  let y = 6.2, w = 11, d = 4.6;
  for (let t = 0; t < 5; t++) {
    b.box(-w / 2 - 0.35, y, -d / 2 - 0.35, w / 2 + 0.35, y + 0.2, d / 2 + 0.35, `plaster${tones[(t + 2) % 7]}`);
    b.box(-w / 2 - 0.2, y + 0.2, -d / 2 - 0.2, w / 2 + 0.2, y + 0.34, d / 2 + 0.2, 'plaster#f4efe0');
    b.box(-w / 2 + 0.3, y + 0.34, -d / 2 + 0.3, w / 2 - 0.3, y + 1.9, d / 2 - 0.3, `plaster${tones[t % 7]}`);
    const n = Math.floor((w - 1) / 0.66), step = (w - 1) / n;
    for (const z of [1, -1]) {
      const zz = z * (d / 2 - 0.12);
      for (let i = 0; i <= n; i++) {
        const x = -w / 2 + 0.5 + i * step;
        if (Math.abs(x) < 0.66) continue; // the window in the middle of each storey
        sgDeity(b, x, y + 0.36, zz, z, tones[(rnd() * 7) | 0], skins[(rnd() * 5) | 0]);
      }
      // little pilasters between the gods, and the horseshoe gables of the cornice above them
      for (let i = 0; i <= n + 1; i++) { const x = -w / 2 + 0.5 + (i - 0.5) * step; b.box(x - 0.045, y + 0.34, z * (d / 2 - 0.3) - 0.06, x + 0.045, y + 1.62, z * (d / 2 - 0.3) + 0.06, 'plaster#f4efe0'); }
      for (let x = -w / 2 + 0.8; x <= w / 2 - 0.75; x += 1.35) b.lathe(x, y + 1.6, z * (d / 2 - 0.18), [[0.3, 0], [0.26, 0.16], [0.12, 0.28], [0.01, 0.42]], `plaster${tones[(rnd() * 7) | 0]}`, { seg: 8 });
    }
    for (const s of [-1, 1]) for (let q = -d / 2 + 0.7; q <= d / 2 - 0.65; q += 0.8) b.at(s * (w / 2 - 0.12), 0, q, s * (Math.PI / 2), () => sgDeity(b, 0, y + 0.36, 0, 1, tones[(rnd() * 7) | 0], skins[(rnd() * 5) | 0]));
    b.box(-0.55, y + 0.34, -d / 2 + 0.22, 0.55, y + 1.7, d / 2 - 0.22, 'plaster#7a2a20');
    for (const x of [-0.6, 0.6]) b.cyl(x, y + 0.34, d / 2 - 0.2, 0.09, 0.08, 1.36, 'plaster#f4c030', { seg: 8 });
    y += 1.9; w *= 0.84; d *= 0.86;
  }
  // barrel roof with its row of golden pots
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI, c = ((k + 1) / 8) * Math.PI, r = d / 2 + 0.2;
    b.quad(V(-w / 2, y + Math.sin(a) * 1.5, Math.cos(a) * r), V(w / 2, y + Math.sin(a) * 1.5, Math.cos(a) * r), V(w / 2, y + Math.sin(c) * 1.5, Math.cos(c) * r), V(-w / 2, y + Math.sin(c) * 1.5, Math.cos(c) * r), `plaster${tones[k % 2 ? 0 : 2]}`, { double: true });
  }
  for (let x = -w / 2 + 0.5; x <= w / 2 - 0.4; x += 0.9) b.lathe(x, y + 1.5, 0, [[0.05, 0], [0.26, 0.22], [0.08, 0.45], [0.16, 0.62], [0.01, 1.05]], { l: 'metal', c: '#f0c848', glow: 0.25 }, { seg: 8 });
  // the striped compound wall
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const x = s * (6 + i * 0.6 + 0.3); b.box(x - 0.3, -0.6, 0.8, x + 0.3, 2.6, 1.3, i % 2 ? 'plaster#b8261c' : 'plaster#f4efe0'); }
  for (const s of [-1, 1]) { b.box(s * 10.8 - 4.8, 2.6, 0.75, s * 10.8 + 4.8, 2.85, 1.35, 'plaster#f4c030'); for (let i = 0; i < 4; i++) sgNandi(b, s * (7.4 + i * 2.2), 2.85, 1.05, -s); }
}
function sgKopitiam(b, rnd, sign) {
  b.box(-5, -0.4, -3, 5, 0.12, 2.4, 'paving#c8886a');
  b.box(-5, 0.12, -3.2, 5, 3.6, -2.8, 'plaster#f2e6cc');
  b.quad(V(-4.6, 0.4, -2.78), V(4.6, 0.4, -2.78), V(4.6, 2.9, -2.78), V(-4.6, 2.9, -2.78), { l: 'plaster', c: '#e8d0a0', glow: 0.55 });
  for (const x of [-4.9, -1.7, 1.7, 4.9]) b.cyl(x, 0.12, 2.2, 0.1, 0.1, 3.0, 'wood#2a5a4a', { seg: 8 });
  b.box(-5.1, 3.1, -3.2, 5.1, 3.45, 2.5, 'wood#2a5a4a', { bottom: true });
  b.sign(sign, 0, 3.85, 2.4, { width: 6.0, back: true });
  for (let x = -4; x <= 4; x += 2.0) for (const h of [1.3, 2.0]) b.box(x - 0.7, h, -2.78, x + 0.7, h + 0.06, -2.5, 'wood#6a4428');
  for (let i = 0; i < 40; i++) b.cyl(-4.5 + (i % 20) * 0.47, i < 20 ? 1.36 : 2.06, -2.62, 0.09, 0.09, 0.22 + rnd() * 0.16, `paint${pick(rnd, ['#c8342a', '#e8b02a', '#e8e0cc', '#3a7a4a', '#2a5a8a'])}`, { seg: 7 });
  for (const [x, z] of [[-3, -0.2], [0, 0.8], [3, -0.1]]) {
    b.cyl(x, 0.12, z, 0.06, 0.06, 0.7, 'metal#3a3c40', { seg: 6 });
    b.cyl(x, 0.82, z, 0.52, 0.52, 0.05, 'marble#ece8e0', { seg: 16 });
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + rnd(); b.cyl(x + Math.cos(a) * 0.24, 0.87, z + Math.sin(a) * 0.24, 0.05, 0.065, 0.09, 'paint#f4f0e4', { seg: 8 }); }
    for (const s of [-1, 1]) b.cyl(x + s * 0.8, 0.12, z, 0.15, 0.19, 0.44, 'wood#8a3a20', { seg: 10 });
  }
  for (const x of [-3.4, 0, 3.4]) ball(b, x, 2.85, 0.6, 0.14, { l: 'paint', c: '#ffe4a8', glow: 2.6 }, { seg: 7, steps: 4 });
}
function sgDurian(b, rnd, sign) {
  b.box(-2.6, 0.75, -0.8, 2.6, 0.9, 0.8, 'wood#9a7448', { bottom: true });
  for (const x of [-2.4, 2.4]) for (const z of [-0.65, 0.65]) b.box(x - 0.07, 0, z - 0.07, x + 0.07, 0.75, z + 0.07, 'wood#6a4a30');
  for (let i = 0; i < 46; i++) {
    const layer = i < 28 ? 0 : i < 40 ? 1 : 2;
    const x = -2.2 + rnd() * 4.4 * (1 - layer * 0.22), z = -0.55 + rnd() * 1.1 * (1 - layer * 0.3), y = 1.05 + layer * 0.24, r = 0.15 + rnd() * 0.05;
    const tone = rnd() < 0.6 ? 'leaf#8a9a34' : 'leaf#a89a38';
    ball(b, x, y, z, r, tone, { seg: 8, steps: 5 });
    for (let k = 0; k < 9; k++) { const a = rnd() * TAU, e = rnd() * 1.5 - 0.3, dir = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); limb(b, V(x, y, z).addScaledVector(dir, r * 0.85), V(x, y, z).addScaledVector(dir, r * 1.4), r * 0.2, 0.004, tone, 4); }
  }
  for (const x of [-2.7, 2.7]) b.beam(V(x, 0, -0.9), V(x, 2.7, -0.9), 0.08, 'metal#6a6e74');
  b.gable(0, 2.7, -0.3, 5.8, 2.2, 0.35, 'fabric#2a7a4a', { over: 0.1 });
  b.sign(sign, 0, 2.45, 0.82, { width: 3.0, back: true });
  for (const [x, z] of [[-1.6, 1.3], [0, 1.45], [1.6, 1.3]]) b.cyl(x, 0, z, 0.15, 0.19, 0.42, 'paint#c8241a', { seg: 9 });
  for (const x of [-1.8, 1.8]) ball(b, x, 2.4, 0.3, 0.11, { l: 'paint', c: '#fff0c0', glow: 3 }, { seg: 6, steps: 3 });
}
// an overhead footbridge hung with bougainvillea, as all over the island
function sgFlowerBridge(b, rnd, half) {
  const X = half + 4.2;
  b.box(-X - 1, 5.6, -1.6, X + 1, 6.1, 1.6, 'concrete#d8d4ca', { bottom: true });
  for (const z of [-1.55, 1.55]) {
    rail(b, -X - 1, X + 1, z, { mat: 'metal#4a5a52', gap: 2, y: 6.1, h: 1.0 });
    b.box(-X - 1, 5.75, z * 1.02, X + 1, 6.15, z * 1.22, 'concrete#b4b0a6');
    for (let x = -X; x <= X; x += 0.85) leaves(b, rnd, x, 6.1, z * 1.18, 0.6, 0.45, 0.35, 20, 0.2, rnd() < 0.72 ? ['fabric#e8307a', 'fabric#f4509a', 'fabric#c81c68'] : ['leaf#5a8a30', 'leaf#3e6c24']);
    for (let x = -X; x <= X; x += 1.6) if (rnd() < 0.6) leaves(b, rnd, x, 5.5, z * 1.25, 0.3, 0.6, 0.2, 9, 0.18, ['fabric#e8307a', 'leaf#4a7a2c']);
  }
  for (const z of [-1.45, 1.45]) b.box(-X - 1, 8.4, z - 0.05, X + 1, 8.5, z + 0.05, 'metal#4a5a52');
  b.box(-X - 1, 8.5, -1.7, X + 1, 8.62, 1.7, 'metal#7a8a82', { bottom: true });
  for (let x = -X; x <= X; x += 3.2) for (const z of [-1.45, 1.45]) b.box(x - 0.05, 6.1, z - 0.05, x + 0.05, 8.4, z + 0.05, 'metal#4a5a52');
  for (const s of [-1, 1]) {
    b.cyl(s * X, -0.4, 0, 0.45, 0.4, 6.0, 'concrete#c8c4ba', { seg: 10 });
    for (let i = 0; i < 14; i++) b.box(s * (X + 1) - 0.8, 6.1 - (i + 1) * 0.42, 1.6 + i * 0.34, s * (X + 1) + 0.8, 6.1 - i * 0.42, 1.94 + i * 0.34, 'concrete#c0bcb2', { bottom: true });
  }
}
// the river bumboat: broad wooden hull, flat roof, strings of red lanterns, old tyres as fenders
function sgBumboat(b, rnd, { crew = true } = {}) {
  smallBoat(b, { len: 13, beam: 3.4, wood: '#6a3a22', rim: '#c8381c', depth: 0.9 });
  for (const x of [-3.6, -1.2, 1.2, 3.6]) for (const z of [-1.35, 1.35]) b.cyl(x, 0.45, z, 0.05, 0.05, 1.9, 'wood#8a5a34', { seg: 6 });
  b.hip(0, 2.3, 0, 8.4, 3.2, 0.55, 'wood#8a2a1c', { over: 0.25, lift: 0.1, sag: 0.05 });
  for (const z of [-1.55, 1.55]) for (let x = -3.9; x <= 3.9; x += 0.78) ball(b, x, 2.06, z, 0.17, { l: 'paint', c: '#ff4a24', glow: 2.2 }, { seg: 7, steps: 5, sy: 0.85 });
  for (const z of [-1.72, 1.72]) for (const x of [-4, -1.5, 1.5, 4]) b.cyl(x, 0.18, z, 0.26, 0.26, 0.2, 'paint#1a1a1c', { seg: 10 });
  if (!crew) return;
  for (let i = 0; i < 8; i++) person(b, rnd, -3.2 + (i % 4) * 2.1, 0.55, i < 4 ? -0.8 : 0.8, { pose: 'sit' }, i < 4 ? 0 : Math.PI);
  person(b, rnd, -5.0, 0.6, 0, { pose: 'stand', arms: 'hold', hat: 'cap' }, -Math.PI / 2);
}
// a row of restaurants on the far quay, under umbrellas and strings of lights
function sgQuay(b, rnd) {
  b.box(-15, -5, -5, 15, 0, 7, 'stone#b4aea2');
  for (let i = 0; i < 5; i++) {
    const x = -12 + i * 6, v = (rnd() * 7) | 0;
    b.at(x, 0, -4, 0, () => sgShopFar(b, v));
  }
  for (let x = -13; x <= 13; x += 3.7) {
    b.cyl(x, 0, 3.8, 0.04, 0.04, 2.4, 'metal#3a3c40', { seg: 5 });
    b.lathe(x, 2.1, 3.8, [[1.5, 0], [0.04, 0.6]], `fabric${pick(rnd, ['#c8342a', '#f4f0e4', '#2a6a8a', '#e8b02a'])}`, { seg: 10, flat: true });
    b.cyl(x, 0, 3.8, 0.5, 0.5, 0.75, 'wood#6a4428', { seg: 10 });
    for (const s of [-1, 1]) if (rnd() < 0.7) person(b, rnd, x + s * 0.8, 0, 3.8, { pose: 'sit', arms: 'hold' }, -s * Math.PI / 2);
  }
  for (let x = -15; x <= 15; x += 1.0) ball(b, x, 3.2 - 0.3 * Math.sin((((x + 15) % 5) / 5) * Math.PI), 6.3, 0.09, { l: 'paint', c: x % 2 ? '#ffe0a0' : '#ffb070', glow: 3 }, { seg: 5, steps: 3 });
  rail(b, -15, 15, 6.8, { mat: 'metal#3a4048', gap: 2.5 });
}
// the white 1869 suspension footbridge over the river (runs along local x)
function sgCavenagh(b) {
  const L = 40, white = { l: 'metal', c: '#eef0ee', glow: 0.14 };
  b.box(-L / 2, 0.6, -3, L / 2, 1.1, 3, 'metal#c8ccc8', { bottom: true });
  for (const z of [-2.9, 2.9]) {
    for (const x of [-L / 4, L / 4]) { b.box(x - 0.45, -2, z - 0.3, x + 0.45, 6.6, z + 0.3, white); b.box(x - 0.65, 6.6, z - 0.45, x + 0.65, 7.0, z + 0.45, white); ball(b, x, 7.35, z, 0.36, white, { seg: 8, steps: 5 }); }
    const top = (x) => { const a = Math.abs(x); return a <= L / 4 ? 2.4 + 4.0 * Math.pow(a / (L / 4), 2) : lerp(6.4, 1.2, (a - L / 4) / (L / 4)); };
    for (let x = -L / 2; x < L / 2 - 0.1; x += 2) {
      b.beam(V(x, top(x), z), V(x + 2, top(x + 2), z), 0.2, white);
      b.beam(V(x, 1.1, z), V(x, top(x), z), 0.07, white);
      b.beam(V(x, 1.1, z), V(x + 2, top(x + 2), z), 0.05, white);
      ball(b, x + 1, top(x + 1) + 0.16, z, 0.07, { l: 'paint', c: '#fff0c8', glow: 3 }, { seg: 5, steps: 3 });
    }
    rail(b, -L / 2, L / 2, z, { mat: 'metal#eef0ee', gap: 1.4, y: 1.1, h: 1.0 });
  }
  for (const x of [-L / 4, L / 4]) b.box(x - 0.3, 5.6, -2.9, x + 0.3, 6.0, 2.9, white, { bottom: true });
}
// a great neo-classical stone building with its giant order of columns, floodlit at night
function sgHotel(b) {
  const stone = { l: 'stone', c: '#e4dccb', glow: 0.22 }, W = 52;
  b.box(-W / 2, -5, -11, W / 2, 6, 9, stone);
  for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3) b.quad(V(x, 0.8, 9.03), V(x + 1.6, 0.8, 9.03), V(x + 1.6, 4.6, 9.03), V(x, 4.6, 9.03), { l: 'archwindow', c: '#e8d8b0' });
  b.box(-W / 2 - 0.5, 6, -11.5, W / 2 + 0.5, 7, 9.8, stone);
  b.box(-W / 2 + 1, 7, -10, W / 2 - 1, 21, 6.4, stone);
  for (let x = -W / 2 + 2; x <= W / 2 - 1.5; x += 3.55) {
    b.cyl(x, 7, 8.2, 0.55, 0.48, 12.6, stone, { seg: 12 });
    b.box(x - 0.75, 19.6, 7.4, x + 0.75, 20.4, 9, stone);
    b.box(x - 0.75, 7, 7.4, x + 0.75, 7.6, 9, stone);
  }
  for (let x = -W / 2 + 3.2; x < W / 2 - 3; x += 3.55) for (const y of [8.4, 12.6, 16.8]) b.quad(V(x, y, 6.43), V(x + 1.4, y, 6.43), V(x + 1.4, y + 2.6, 6.43), V(x, y + 2.6, 6.43), { l: 'window', c: '#d8d0bc' }, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  b.box(-W / 2 - 0.3, 20.4, -11.3, W / 2 + 0.3, 22, 9.6, stone);
  b.box(-W / 2 + 2, 22, -9, W / 2 - 2, 25.5, 5, stone);
  for (let x = -W / 2 + 4; x < W / 2 - 4; x += 3.2) b.quad(V(x, 22.7, 5.03), V(x + 1.3, 22.7, 5.03), V(x + 1.3, 24.8, 5.03), V(x, 24.8, 5.03), { l: 'window', c: '#d8d0bc' }, { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  b.box(-W / 2 + 1.5, 25.5, -9.5, W / 2 - 1.5, 26.2, 5.5, stone);
}
// the old octagonal cast-iron market with its little clock tower
function sgMarket(b, rnd) {
  const white = 'metal#eeeee6', green = 'metal#4a8a6a', R = 15;
  b.cyl(0, -0.6, 0, R + 0.6, R + 0.6, 0.8, 'paving#c89070', { seg: 8 });
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * TAU + TAU / 16, a1 = ((i + 1) / 8) * TAU + TAU / 16;
    const P = (r, a, y) => V(Math.sin(a) * r, y, Math.cos(a) * r);
    for (let k = 0; k < 3; k++) {
      const p = P(R, a0, 0).lerp(P(R, a1, 0), k / 3), q = P(R, a0, 0).lerp(P(R, a1, 0), (k + 1) / 3);
      b.cyl(p.x, 0.2, p.z, 0.17, 0.13, 4.4, white, { seg: 8 });
      // lace ironwork arch between the columns
      let prev = null;
      for (let j = 0; j <= 8; j++) { const u = j / 8, x = p.clone().lerp(q, u).setY(3.3 + Math.sin(u * Math.PI) * 1.15); if (prev) b.beam(prev, x, 0.12, green); if (j % 2) b.beam(x, V(x.x, 4.6, x.z), 0.05, white); prev = x; }
    }
    b.beam(P(R, a0, 4.7), P(R, a1, 4.7), 0.35, green);
    b.quad(P(R + 1.0, a0, 4.7), P(R + 1.0, a1, 4.7), P(8.5, a1, 7.0), P(8.5, a0, 7.0), 'tile#8a4a3a', { double: true });
    b.quad(P(8.5, a0, 7.0), P(8.5, a1, 7.0), P(8.5, a1, 8.4), P(8.5, a0, 8.4), { l: 'lattice', c: '#e8d8a0', glow: 0.8 }, { double: true });
    b.quad(P(9.3, a0, 8.4), P(9.3, a1, 8.4), P(2.6, a1, 10.8), P(2.6, a0, 10.8), 'tile#8a4a3a', { double: true });
    for (let k = 0; k < 2; k++) ball(b, Math.sin(a0 + k * 0.39) * 11, 3.9, Math.cos(a0 + k * 0.39) * 11, 0.26, { l: 'paint', c: '#ffd890', glow: 2.6 }, { seg: 7, steps: 4 });
  }
  b.cyl(0, 10.4, 0, 2.6, 2.6, 2.2, white, { seg: 8 });
  b.cyl(0, 12.6, 0, 2.0, 2.0, 3.0, 'plaster#f0ece0', { seg: 8 });
  for (let i = 0; i < 4; i++) b.at(0, 0, 0, (i * Math.PI) / 2, () => { b.cyl(0, 14.2, 2.0, 0.01, 0.01, 0.1, white, { seg: 4 }); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, c = ((k + 1) / 12) * TAU; b.tri(V(0, 14.1, 2.04), V(Math.cos(a) * 0.9, 14.1 + Math.sin(a) * 0.9, 2.04), V(Math.cos(c) * 0.9, 14.1 + Math.sin(c) * 0.9, 2.04), { l: 'paint', c: '#fff8e0', glow: 1.3 }); } b.beam(V(0, 14.1, 2.08), V(0, 14.75, 2.08), 0.07, 'metal#1a1a1a'); b.beam(V(0, 14.1, 2.08), V(0.45, 14.1, 2.08), 0.07, 'metal#1a1a1a'); });
  b.lathe(0, 15.6, 0, [[2.3, 0], [2.0, 0.5], [1.3, 1.3], [0.4, 1.9], [0.12, 2.2], [0.04, 3.6]], green, { seg: 8 });
  for (let i = 0; i < 10; i++) { const a = rnd() * TAU, k = 4 + rnd() * 8, x = Math.sin(a) * k, z = Math.cos(a) * k; b.cyl(x, 0.9, z, 0.6, 0.6, 0.05, 'wood#8a6038', { seg: 10 }); b.cyl(x, 0.2, z, 0.05, 0.05, 0.7, 'metal#3a3c40', { seg: 5 }); for (const s of [-1, 1]) b.cyl(x + s * 0.8, 0.2, z, 0.16, 0.2, 0.44, 'paint#2a6a5a', { seg: 8 }); }
}
// satay grilling over charcoal at the roadside, with low tables
function sgSatay(b, rnd, sign) {
  b.box(-1.6, 0.6, -0.4, 1.6, 0.9, 0.4, 'metal#6a6e74', { bottom: true });
  for (const x of [-1.45, 1.45]) b.box(x - 0.06, 0, -0.3, x + 0.06, 0.6, 0.3, 'metal#4a4c50');
  b.box(-1.5, 0.9, -0.28, 1.5, 0.94, 0.28, { l: 'paint', c: '#ff6a1a', glow: 2.6 });
  for (let x = -1.4; x < 1.4; x += 0.09) { b.beam(V(x, 0.99, -0.45), V(x, 0.99, 0.45), 0.012, 'wood#c8a060'); for (let k = 0; k < 4; k++) ball(b, x, 1.0, -0.2 + k * 0.13, 0.033, rnd() < 0.5 ? 'paint#8a3a14' : 'paint#a85a1c', { seg: 5, steps: 3 }); }
  for (const x of [-2, 2]) b.beam(V(x, 0, -0.9), V(x, 2.7, -0.9), 0.07, 'metal#8a8e94');
  b.sign(sign, 0, 2.55, -0.82, { width: 2.8, back: true });
  for (let x = -2; x <= 2; x += 0.5) ball(b, x, 2.2 - 0.12 * Math.cos(x * 1.5), -0.7, 0.07, { l: 'paint', c: '#ffd070', glow: 3 }, { seg: 5, steps: 3 });
  for (const x of [-3.6, 3.6]) {
    b.cyl(x, 0, 0.2, 0.05, 0.05, 0.55, 'metal#3a3c40', { seg: 5 }); b.cyl(x, 0.55, 0.2, 0.55, 0.55, 0.05, 'paint#d8342a', { seg: 12 });
    b.cyl(x, 0.6, 0.2, 0.22, 0.24, 0.05, 'leaf#4a8a30', { seg: 10 });
    for (const s of [-1, 1]) b.cyl(x + s * 0.8, 0, 0.2, 0.15, 0.19, 0.4, 'paint#d8342a', { seg: 9 });
  }
}
// three hotel towers carrying one long sky garden shaped like a ship (seen across the bay)
function sgThreeTowers(b, rnd) {
  const lit = { l: 'window', c: '#c8d4dc' }, H = 190;
  for (let t = 0; t < 3; t++) {
    const cx = (t - 1) * 100;
    // each tower is two curved blades leaning together
    for (const s of [-1, 1]) {
      const n = 9;
      for (let j = 0; j < n; j++) {
        const y0 = -4 + ((H + 4) * j) / n, y1 = -4 + ((H + 4) * (j + 1)) / n;
        const off = (u) => s * (8 + 22 * Math.pow(Math.max(0, 1 - u / 0.75), 2) * (s > 0 ? 1 : 0.25));
        const z0 = off(j / n), z1 = off((j + 1) / n), w = 26, th = 7;
        for (const zz of [th, -th]) for (let i = 0; i < 8;) {
          const run = Math.min(8 - i, 1 + ((rnd() * 3) | 0)), u = cx - w + (i * w) / 4, v = cx - w + ((i + run) * w) / 4;
          b.quad(V(u, y0, z0 + zz), V(v, y0, z0 + zz), V(v, y1, z1 + zz), V(u, y1, z1 + zz), rnd() < 0.6 ? lit : { l: 'glass', c: '#8aa4b8' }, { uv: [[i, j * 6], [i + run, j * 6], [i + run, j * 6 + 6], [i, j * 6 + 6]], double: true });
          i += run;
        }
        for (const x of [cx - w, cx + w]) b.quad(V(x, y0, z0 - th), V(x, y0, z0 + th), V(x, y1, z1 + th), V(x, y1, z1 - th), 'concrete#d8d4cc', { double: true });
      }
    }
  }
  // the ship-shaped deck: longer than the towers, bow cantilevered beyond the last one
  const hull = { l: 'metal', c: '#d8dce0', glow: 0.14 }, x0 = -140, x1 = 196, N = 24;
  const sec = (i) => { const u = i / N, x = lerp(x0, x1, u), k = Math.pow(Math.sin(Math.PI * clamp01(0.04 + u * 0.93)), 0.42); return { x, w: 21 * k, y: H + 6 * (1 - k) }; };
  for (let i = 0; i < N; i++) {
    const a = sec(i), c = sec(i + 1);
    for (const s of [-1, 1]) {
      b.quad(V(a.x, H - 2, s * a.w * 0.5), V(c.x, H - 2, s * c.w * 0.5), V(c.x, H + 8, s * c.w), V(a.x, H + 8, s * a.w), hull, { double: true });
      b.beam(V(a.x, H + 8.4, s * a.w), V(c.x, H + 8.4, s * c.w), 0.8, { l: 'paint', c: '#ffe8b0', glow: 2.4 });
    }
    b.quad(V(a.x, H + 8, -a.w), V(a.x, H + 8, a.w), V(c.x, H + 8, c.w), V(c.x, H + 8, -c.w), 'paving#b8a890', { double: true });
    b.quad(V(a.x, H - 2, a.w * 0.5), V(a.x, H - 2, -a.w * 0.5), V(c.x, H - 2, -c.w * 0.5), V(c.x, H - 2, c.w * 0.5), hull, { double: true });
    if (i > 1 && i < N - 3) for (let k = 0; k < 2; k++) { const x = a.x + rnd() * 10, z = (rnd() - 0.5) * a.w * 1.4; ball(b, x, H + 12, z, 3 + rnd() * 1.6, 'leaf#3a6a2c', { seg: 6, steps: 4 }); }
  }
  // podium
  b.box(-150, -4, -34, 150, 18, 52, 'concrete#c8c4bc');
  sgWindows(b, -150.1, 150.1, 3, 15, -34.1, 52.1, { l: 'window', c: '#c8c0a8' }, { floor: 4, bay: 5 });
  for (let x = -140; x <= 140; x += 20) b.box(x - 7, 18, 38, x + 7, 22, 52, { l: 'glass', c: '#ffdc98', glow: 0.9 });
}
// the lotus-like museum: ten white petals of different heights opening from a ring
function sgLotus(b) {
  const white = { l: 'plaster', c: '#e8e6e0', glow: 0.1 };
  b.cyl(0, -3, 0, 16, 16, 6, 'glass#8ab0c0', { seg: 20 });
  for (let p = 0; p < 10; p++) {
    const a = (p / 10) * TAU, reach = 34 + 10 * Math.sin(p * 2.3), high = 30 + 24 * (0.5 + 0.5 * Math.sin(p * 1.3 + 0.6));
    const dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x);
    const P = (u, s, lift) => dir.clone().multiplyScalar(7 + reach * u).addScaledVector(side, s * (2 + 6 * Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.62))).setY(3 + high * Math.pow(u, 1.5) + lift);
    for (let i = 0; i < 6; i++) {
      const u = i / 6, v = (i + 1) / 6;
      b.quad(P(u, -1, 0), P(u, 1, 0), P(v, 1, 0), P(v, -1, 0), white, { double: true });
      for (const s of [-1, 1]) b.quad(P(u, s, 0), P(v, s, 0), P(v, s * 0.6, 5 * (1 - v * 0.5)), P(u, s * 0.6, 5 * (1 - u * 0.5)), white, { double: true });
    }
    b.quad(P(1, -1, 0), P(1, 1, 0), P(1, 0.6, 2.5), P(1, -0.6, 2.5), { l: 'glass', c: '#ffe8b8', glow: 0.8 }, { double: true });
  }
}
// two bristling domes of the concert hall by the water
function sgDomes(b) {
  b.box(-62, -4, -30, 62, 6, 30, 'stone#c8c2b4');
  sgWindows(b, -62.1, 62.1, 0.5, 5.5, -30.1, 30.1, { l: 'window', c: '#d8d0b8' }, { floor: 5, bay: 4 });
  for (const [cx, rx, ry, rz] of [[-28, 30, 24, 24], [30, 27, 21, 22]]) {
    const nu = 26, nv = 9;
    const P = (i, j, k = 1) => { const a = (i / nu) * TAU, e = (j / nv) * (Math.PI / 2) * 0.98; return V(cx + Math.cos(a) * Math.cos(e) * rx * k, 6 + Math.sin(e) * ry * k, Math.sin(a) * Math.cos(e) * rz * k); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      b.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), { l: 'glass', c: '#c8c0a0', glow: 0.34 }, { double: true });
      // the pointed aluminium sunshades
      if ((i + j) % 1 === 0) { const tip = P(i + 0.5, j + 1.25, 1.14); b.tri(P(i + 0.08, j + 0.15, 1.01), P(i + 0.92, j + 0.15, 1.01), tip, 'metal#c4c2b4'); b.tri(P(i + 0.92, j + 0.15, 1.01), P(i + 0.08, j + 0.15, 1.01), tip, 'metal#8a887c'); }
    }
  }
}
// the double-helix footbridge: two steel tubes winding round one another
function sgHelix(b) {
  const L = 96, steel = 'metal#c8d0d8';
  b.box(-L / 2, -0.6, -3, L / 2, 0, 3, 'metal#8a949c', { bottom: true });
  for (let x = -L / 2 + 8; x < L / 2; x += 26) { b.cyl(x - 1.6, -5, 0, 0.6, 0.5, 4.4, steel, { seg: 8 }); b.cyl(x + 1.6, -5, 0, 0.6, 0.5, 4.4, steel, { seg: 8 }); }
  const n = 120;
  for (const [phase, r, col] of [[0, 4.2, '#7ad8ff'], [Math.PI, 3.5, '#ff9ad8']]) {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const x = -L / 2 + (L * i) / n, a = (i / n) * TAU * 6 + phase, p = V(x, 2.4 + Math.sin(a) * r * 0.8, Math.cos(a) * r);
      if (prev) b.beam(prev, p, 0.28, steel);
      if (i % 3 === 0) ball(b, p.x, p.y, p.z, 0.2, { l: 'paint', c: col, glow: 3 }, { seg: 5, steps: 3 });
      if (i % 6 === 0) b.beam(p, V(x, 2.4, 0).lerp(p, 0.55), 0.08, steel);
      prev = p;
    }
  }
  rail(b, -L / 2, L / 2, -2.8, { mat: 'metal#c8d0d8', gap: 3 });
  rail(b, -L / 2, L / 2, 2.8, { mat: 'metal#c8d0d8', gap: 3 });
}
// a vertical garden tree: ribbed trunk clothed in plants, a wide steel crown
function sgSupertree(b, rnd, H, far) {
  const n = far ? 8 : 18, R = (u) => 1.3 + 1.4 * Math.pow(u, 3) + 1.1 * Math.pow(1 - u, 4);
  b.lathe(0, -0.5, 0, [[R(0), 0], [R(0.25), H * 0.2], [R(0.5), H * 0.42], [R(0.8), H * 0.66], [R(1), H * 0.8]], 'concrete#6a4a58', { seg: far ? 8 : 14 });
  // the living skin: ferns, bromeliads and orchids, in small dense cushions (large single leaves read as confetti)
  for (let i = 0; i < (far ? 70 : 300); i++) {
    const u = rnd(), a = rnd() * TAU, r = R(u) + 0.1, pick_ = Math.sin(a * 3 + u * 11) + rnd() * 0.8;
    const tones = pick_ > 1.1 ? ['leaf#7a3a62', 'leaf#94466e', 'leaf#5e2e52'] : pick_ > 0.95 ? ['leaf#9a5a2a', 'leaf#7a4a22'] : ['leaf#4a7a2c', 'leaf#6a9a34', 'leaf#35601f'];
    if (far) leaves(b, rnd, Math.cos(a) * r, u * H * 0.8, Math.sin(a) * r, 0.4, 0.55, 0.4, 1, 1.3, tones);
    else leaves(b, rnd, Math.cos(a) * r, u * H * 0.8, Math.sin(a) * r, 0.5, 0.65, 0.5, 9, 0.3, tones, { shell: 0.6, droop: 0.5 });
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const P = (r, y, k = 0) => V(Math.cos(a + k) * r, y, Math.sin(a + k) * r);
    const R1 = H * 0.34;
    tube(b, [P(2.4, H * 0.78), P(R1 * 0.45, H * 0.9), P(R1, H * 0.97)], 0.34, 0.1, 'metal#7a3a68', far ? 4 : 6);
    b.beam(P(R1, H * 0.97), P(R1 * 0.98, H * 0.97, TAU / n), 0.14, 'metal#8a4a78');
    if (!far) {
      // each rib forks twice on the way out, and pale twigs edge the rim
      for (const q of [-1, 1]) {
        tube(b, [P(R1 * 0.45, H * 0.9), P(R1 * 0.76, H * 0.945, q * 0.09), P(R1 * 1.02, H * 0.975, q * 0.13)], 0.13, 0.05, 'metal#8a4a78', 4);
        b.beam(P(R1 * 0.76, H * 0.945, q * 0.09), P(R1 * 1.04, H * 0.99, q * 0.045), 0.07, 'metal#b48aa8');
      }
      b.beam(P(R1 * 1.02, H * 0.975, -0.13), P(R1 * 1.02, H * 0.975, 0.13), 0.08, 'metal#b48aa8');
    }
    if (!far) { b.beam(P(R1 * 0.45, H * 0.9), P(R1 * 0.45, H * 0.9, TAU / n), 0.12, 'metal#8a4a78'); b.beam(P(R1 * 0.45, H * 0.9), P(R1 * 0.8, H * 1.0, 0.16), 0.08, 'metal#8a4a78'); b.beam(P(R1 * 0.45, H * 0.9), P(R1 * 0.8, H * 1.0, -0.16), 0.08, 'metal#8a4a78'); }
  }
}
// cooled glass conservatories: a long low shell and a tall one, on white ribs
function sgGlassHouses(b) {
  for (const [cx, rx, ry, rz, tilt] of [[-45, 52, 30, 30, 0.3], [48, 34, 46, 30, -0.45]]) {
    const nu = 28, nv = 10;
    const P = (i, j) => { const a = (i / nu) * TAU, e = (j / nv) * (Math.PI / 2); const y = Math.sin(e) * ry; return V(cx + Math.cos(a) * Math.cos(e) * rx + tilt * y, y, Math.sin(a) * Math.cos(e) * rz); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) b.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), { l: 'glass', c: (i + j) % 5 ? '#9ac8c8' : '#b8e0d8', glow: 0.22 }, { double: true });
    for (let i = 0; i < nu; i += 2) for (let j = 0; j < nv; j++) b.beam(P(i, j), P(i, j + 1), 0.6, 'metal#eef2f0');
    for (const j of [0, 4, 7]) for (let i = 0; i < nu; i++) b.beam(P(i, j), P(i + 1, j), 0.35, 'metal#dce2e0');
  }
}
function sgLampPost(b) {
  b.cyl(0, -0.3, 0, 0.16, 0.09, 8.6, 'metal#3a4248', { seg: 8 });
  b.beam(V(0, 8.2, 0), V(0, 8.5, 1.8), 0.08, 'metal#3a4248');
  b.box(-0.18, 8.34, 1.5, 0.18, 8.54, 2.15, 'metal#44504c').box(-0.14, 8.3, 1.6, 0.14, 8.36, 2.06, { l: 'glass', c: '#fff0d0', glow: 2.6 });
}
function sgWheel(b) {
  const R = 72, steel = 'metal#d8dce4';
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * TAU, c = ((i + 1) / 56) * TAU;
    for (const z of [-2.4, 2.4]) { b.beam(V(Math.cos(a) * R, Math.sin(a) * R, z), V(Math.cos(c) * R, Math.sin(c) * R, z), 1.0, steel); }
    b.beam(V(Math.cos(a) * R, Math.sin(a) * R, -2.4), V(Math.cos(c) * R, Math.sin(c) * R, 2.4), 0.4, steel);
    ball(b, Math.cos(a) * (R + 1), Math.sin(a) * (R + 1), 2.6, 0.8, { l: 'paint', c: i % 2 ? '#8ad0ff' : '#ff9ac8', glow: 2.4 }, { seg: 5, steps: 3 });
  }
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    for (const z of [-2.4, 2.4]) b.beam(V(0, 0, z * 0.4), V(Math.cos(a) * R, Math.sin(a) * R, z), 0.16, steel);
    const x = Math.cos(a) * (R + 4.5), y = Math.sin(a) * (R + 4.5);
    ball(b, x, y, 0, 2.6, { l: 'glass', c: '#ffeac0', glow: 1.1 }, { seg: 10, steps: 6, sy: 0.72 });
  }
  b.cyl(0, -1.4, 0, 3, 3, 2.8, steel, { seg: 10 });
}
function sgWheelStand(b) {
  for (const z of [-9, 9]) for (const x of [-20, 20]) b.beam(V(x, -92, z * 2), V(0, 0, z * 0.35), 2.4, 'metal#c8ccd4');
  b.box(-34, -96, -22, 34, -80, 22, 'concrete#c8c4bc');
  sgWindows(b, -34.1, 34.1, -90, -81, -22.1, 22.1, { l: 'window', c: '#d8d0b8' }, { floor: 4, bay: 4 });
}

const SINGAPORE_PRINTS = (h) => ({
  kopitiam: [[-9, 9, -(h + 14), -(h + 2)]], flowerbridge: [[-3, 8, -(h + 7), h + 7]], hindutemple: [[-16, 16, h + 3, h + 18]],
  durianstall: [[-4, 4, h + 2, h + 14]], satayrow: [[-6, 48, -(h + 9), -(h + 1)]], oldmarket: [[-26, 26, h + 3, h + 44]],
  glassdomes: [[-10, 190, -200, -100]], boatquay: [[4, 46, -(h + 7), -(h + 2)]], grandhotel: [[-30, 30, -90, -52]],
  supertrees: [[-6, 6, -26, -14], [18, 30, 11, 23], [44, 56, -30, -18], [64, 76, 16, 28], [90, 102, -24, -12], [104, 116, 34, 46]],
});

function singaporeInit(assets, kit) {
  const board = boardMaker(kit);
  const P = partsFor(kit, 'sg');
  const names = {
    joo: board(['JOO CHIAT ROAD', '如切路'], { w: 2.6, h: 0.8, bg: '#00643c', fg: '#ffffff', lit: 0.25 }),
    kopi: board(['KOPITIAM · 咖啡店', 'Kopi · Teh · Kaya Toast'], { w: 5.6, h: 1.0, bg: '#1c4a3a', fg: '#f4ecd0', lit: 0.5 }),
    durian: board(['DURIAN 榴莲'], { w: 2.8, h: 0.6, bg: '#e8c81c', fg: '#1c3a14', lit: 0.5 }),
    satay: board(['SATAY 沙爹'], { w: 2.6, h: 0.6, bg: '#8a1c14', fg: '#ffe8a8', lit: 0.8 }),
    pasat: board(['LAU PA SAT', '老巴刹'], { w: 3.4, h: 0.9, bg: '#2a5a48', fg: '#f4ecd0', lit: 0.5 }),
    bay: board(['MARINA BAY', '滨海湾'], { w: 3.0, h: 0.8, bg: '#00643c', fg: '#ffffff', lit: 0.3 }),
    gardens: board(['GARDENS BY THE BAY', '滨海湾花园'], { w: 3.8, h: 0.8, bg: '#3a2a4a', fg: '#f4ecf8', lit: 0.5 }),
  };
  const shopSigns = [board('海南鸡饭', { w: 3.4, h: 0.55, bg: '#8a1c14' }), board('叻沙 LAKSA', { w: 3.4, h: 0.55, bg: '#1c3a5a', fg: '#f4ecd0' }), board('娘惹糕 KUEH', { w: 3.4, h: 0.55, bg: '#6a2a4a', fg: '#ffe8f0' })];
  for (let v = 0; v < 7; v++) P.lod(`shop${v}`, (b, far) => (far ? sgShopFar(b, v) : sgShop(b, kit.rng(800 + v), v, v % 2 ? shopSigns[v % 3] : null)));
  for (let v = 0; v < 3; v++) P.add(`tower${v}`, (b) => sgTower(b, v), { castShadow: false });
  P.add('lamp', (b) => sgLampPost(b));
  P.add('alfresco', (b) => {
    // one restaurant table on the quay: cloth, chairs, candle and a broad umbrella
    b.cyl(0, 0, 0, 0.05, 0.05, 0.72, 'metal#3a3c40', { seg: 6 }).cyl(0, 0.72, 0, 0.55, 0.55, 0.05, 'fabric#f4f0e8', { seg: 14 });
    for (const s of [-1, 1]) { b.box(s * 0.8 - 0.22, 0.44, -0.22, s * 0.8 + 0.22, 0.49, 0.22, 'wood#6a4428', { bottom: true }); b.box(s * 1.0 - 0.04, 0.49, -0.22, s * 1.0 + 0.04, 0.95, 0.22, 'wood#6a4428'); for (const dx of [-0.16, 0.16]) for (const z of [-0.18, 0.18]) b.beam(V(s * 0.8 + dx, 0, z), V(s * 0.8 + dx, 0.45, z), 0.04, 'wood#5a3a24'); }
    ball(b, 0, 0.85, 0, 0.06, { l: 'paint', c: '#ffcf70', glow: 2.8 }, { seg: 6, steps: 3 });
    for (const x of [-0.25, 0.22]) b.cyl(x, 0.77, 0.18, 0.04, 0.03, 0.12, 'glass#c8e0e8', { seg: 7 });
    b.cyl(0, 0.77, -0.1, 0.03, 0.03, 1.75, 'wood#c8a878', { seg: 6 });
    b.lathe(0, 2.2, -0.1, [[1.6, 0], [0.9, 0.34], [0.02, 0.56]], { l: 'fabric', c: '#ffffff', tint: true }, { seg: 10, flat: true });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, c = ((i + 1) / 10) * TAU; b.quad(V(Math.cos(a) * 1.6, 2.03, Math.sin(a) * 1.6 - 0.1), V(Math.cos(c) * 1.6, 2.03, Math.sin(c) * 1.6 - 0.1), V(Math.cos(c) * 1.6, 2.21, Math.sin(c) * 1.6 - 0.1), V(Math.cos(a) * 1.6, 2.21, Math.sin(a) * 1.6 - 0.1), { l: 'fabric', c: '#ffffff', tint: true }, { double: true }); }
  });
  P.add('gopuram', (b) => sgGopuram(b, kit.rng(810)));
  P.add('kopitiam', (b) => sgKopitiam(b, kit.rng(811), names.kopi));
  P.add('durian', (b) => sgDurian(b, kit.rng(812), names.durian));
  P.add('flowerbridge', (b) => sgFlowerBridge(b, kit.rng(813), 6.8));
  P.add('bumboat', (b) => sgBumboat(b, kit.rng(814)));
  P.add('moored', (b) => sgBumboat(b, kit.rng(819), { crew: false }));
  P.add('quay', (b) => sgQuay(b, kit.rng(815)), { castShadow: false });
  P.add('cavenagh', (b) => sgCavenagh(b));
  P.add('hotel', (b) => sgHotel(b), { castShadow: false });
  P.add('market', (b) => sgMarket(b, kit.rng(816)));
  P.add('satay', (b) => sgSatay(b, kit.rng(817), names.satay));
  P.add('towers3', (b) => sgThreeTowers(b, kit.rng(818)), { castShadow: false });
  P.add('lotus', (b) => sgLotus(b), { castShadow: false });
  P.add('domes', (b) => sgDomes(b), { castShadow: false });
  P.add('helix', (b) => sgHelix(b), { castShadow: false });
  P.add('wheel', (b) => sgWheel(b), { castShadow: false });
  P.add('wheelstand', (b) => sgWheelStand(b), { castShadow: false });
  P.add('glasshouses', (b) => sgGlassHouses(b), { castShadow: false });
  [28, 38, 48].forEach((H, v) => P.lod(`super${v}`, (b, far) => sgSupertree(b, kit.rng(820 + v), H, far)));
  P.forest('raintree', { species: 'raintree', h: 11.5, w: 1.1 });
  P.forest('frangipani', { species: 'frangipani', h: 5.5 });
  P.forest('palm', { species: 'areca', h: 10.5 });
  P.forest('traveller', { species: 'traveller', h: 7.5 });
  P.forest('heliconia', { species: 'banana', h: 1.8, w: 1.1 });
  P.forest('flowers', { species: 'azalea', group: 'pink', h: 0.75, w: 1.2 });
  P.forest('orchid', { species: 'azalea', group: 'purple', h: 0.65, w: 1.1 });
  P.add('bus', (b) => {
    // a double-decker city bus
    const white = 'paint#e8ece8', green = 'paint#1c7a4a';
    b.box(-1.25, 0.45, -5.6, 1.25, 1.35, 5.6, green, { bottom: true });
    b.box(-1.24, 1.35, -5.58, 1.24, 4.4, 5.58, white);
    for (const y of [1.6, 3.1]) {
      for (const s of [-1, 1]) b.quad(V(s * 1.255, y, -5.2), V(s * 1.255, y, 5.2), V(s * 1.255, y + 0.95, 5.2), V(s * 1.255, y + 0.95, -5.2), { l: 'glass', c: '#c8d8d8', glow: 0.35 }, { double: true });
      for (const z of [-5.59, 5.59]) b.quad(V(-1.12, y, z), V(1.12, y, z), V(1.12, y + 0.95, z), V(-1.12, y + 0.95, z), { l: 'glass', c: '#a8b8c0', glow: 0.25 }, { double: true });
      for (let z = -4.2; z < 5; z += 1.3) for (const s of [-1, 1]) b.box(s * 1.26 - 0.02, y, z - 0.04, s * 1.26 + 0.02, y + 0.95, z + 0.04, green);
    }
    for (const s of [-1, 1]) for (const z of [-3.9, 2.6, 4.1]) wheelAt(b, s * 1.12, z, 0.5, { w: 0.34 });
    for (const x of [-0.8, 0.8]) { b.box(x - 0.18, 0.8, -5.66, x + 0.18, 1.0, -5.6, { l: 'glass', c: '#fff6e0', glow: 2.2 }); b.box(x - 0.16, 0.85, 5.6, x + 0.16, 1.15, 5.66, { l: 'paint', c: '#e8201a', glow: 1.8 }); }
    b.box(-0.9, 2.72, -5.62, 0.9, 3.0, -5.56, { l: 'paint', c: '#ffb020', glow: 1.6 });
  });
  P.add('trishaw', (b) => {
    for (const [x, z, rad] of [[0.55, 0.55, 0.33], [0.55, -0.55, 0.33], [-0.3, 0.55, 0.33]]) wheelAt(b, x, z, rad, { w: 0.06 });
    b.box(0.2, 0.55, -0.6, 0.95, 0.72, 0.4, 'fabric#b8261c');
    b.box(0.85, 0.72, -0.6, 1.0, 1.25, 0.4, 'fabric#b8261c');
    for (const z of [-0.6, 0.4]) b.beam(V(0.95, 1.2, z), V(0.75, 1.95, z), 0.04, 'metal#3a3c40');
    b.quad(V(0.2, 1.9, -0.65), V(0.9, 2.0, -0.65), V(0.9, 2.0, 0.45), V(0.2, 1.9, 0.45), 'fabric#e8b81c', { double: true });
    b.box(-0.55, 0.86, 0.45, -0.25, 0.92, 0.65, 'fabric#1c1c20').beam(V(-0.4, 0.35, 0.55), V(-0.4, 0.88, 0.55), 0.04, 'metal#3a3c40');
    for (const [a, c] of [[V(-0.3, 0.33, 0.55), V(0.55, 0.45, 0.55)], [V(-0.4, 0.8, 0.55), V(0.3, 0.6, 0.5)], [V(-0.3, 0.33, 0.55), V(-0.75, 0.95, 0.55)]]) b.beam(a, c, 0.045, 'paint#2a5a9a');
  });

  const populate = (f) => {
    keepClear(f, SINGAPORE, SINGAPORE_PRINTS);
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const sg = f.segmentAt(s), id = sg.id, y = f.roadY(s), pave = f.half + sg.pavement;
      if (s % 32 === 16) for (const side of [-1, 1]) f.put('sg_lamp', s, side * (f.half + 0.7), { y: f.roadY(s) - 0.05, rot: f.heading(s) - side * Math.PI / 2 });
      if (id === 'katong') {
        // two unbroken terraces of shophouses with their covered walkways
        if (s % 6 === 3) for (const side of [-1, 1]) {
          const d = side * (pave + 4.5);
          if (!f.free(s, d, 3.4)) continue;
          const k = Math.floor(s / 6), v = (k * (side > 0 ? 3 : 5) + (side > 0 ? 2 : 0)) % 7;
          f.put(`sg_shop${v}`, s, d, { face: 'road', y: y - 0.1 });
        }
        if (s % 70 === 35) for (const side of [-1, 1]) f.put(`sg_tower${(hash(s + side) * 3) | 0}`, s, side * (110 + hash(s * 3 + side) * 60), { face: 'road', y: y - 0.5, scale: 0.55 });
      }
      if (id === 'river') {
        if (s % 6 === 3) { const d = pave + 4.5; if (f.free(s, d, 3.4)) f.put(`sg_shop${Math.floor(s / 6) % 7}`, s, d, { face: 'road', y: y - 0.1 }); }
        if (s % 31 === 0 && s > 1340 && s < 2440 && f.free(s, -62, 16)) f.put('sg_quay', s, -55, { face: 'road', y: y - 0.8, scale: 1.0 });
        if (s % 34 === 17) f.put(`sg_tower${(hash(s) * 3) | 0}`, s, -(92 + hash(s * 3) * 60), { face: 'road', y: y - 0.8 });
        if (s % 58 === 29) f.put(`sg_tower${(hash(s * 5) * 3) | 0}`, s, 55 + hash(s * 3) * 30, { face: 'road', y: y - 0.3, scale: 0.8 });
      }
      if (id === 'cbd') {
        if (s % 38 === 19) for (const side of [-1, 1]) {
          const d = side * (pave + 22 + hash(s + side) * 6);
          if (!f.free(s, d, 16)) continue;
          f.put(`sg_tower${(hash(s * 1.7 + side) * 3) | 0}`, s, d, { face: 'road', y: y - 0.2, scale: [1, 0.75 + hash(s * 2 + side) * 0.45, 1] });
          f.reserve(s - 18, s + 18, d - 14, d + 14);
        }
        if (s % 52 === 26) for (const side of [-1, 1]) f.put(`sg_tower${(hash(s * 4 + side) * 3) | 0}`, s, side * (75 + hash(s + side * 2) * 40), { face: 'road', y: y - 0.5 });
      }
      if (id === 'marina') {
        if (s % 44 === 22) f.put(`sg_tower${(hash(s) * 3) | 0}`, s, pave + 48 + hash(s * 3) * 40, { face: 'road', y: y - 0.3, scale: 0.55 });
        if (s % 90 === 45) f.put(`sg_tower${(hash(s * 5) * 3) | 0}`, s, -(610 + hash(s * 3) * 90), { face: 'road', y: 1.1 });
      }
      if (id === 'gardens') {
        if (s % 75 === 40) f.put(`sg_tower${(hash(s * 5) * 3) | 0}`, s, pave + 120 + hash(s * 3) * 60, { face: 'road', y: y - 0.5, scale: 0.7 });
      }
    }
  };

  const post = (f, s, d, sign, width) => f.build((b) => { for (const x of [-width / 2 + 0.2, width / 2 - 0.2]) b.beam(V(x, 0, 0), V(x, 2.3, 0), 0.09, 'metal#5a6064'); b.sign(sign, 0, 2.5, 0.06, { width }); }, s, d, { face: 'driver', y: f.roadY(s) - 0.1 });
  // strings of coloured light down the branches of the supertrees, cycling after dark
  const treeLights = (f, list) => {
    const pos = [], col = [];
    const c = new THREE.Color();
    for (const { x, z, H, k } of list) {
      const n = 16, R1 = H * 0.34;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const P = (r, y) => V(x + Math.cos(a) * r, y - 0.5, z + Math.sin(a) * r);
        const pts = [P(2.6, H * 0.79), P(R1 * 0.45, H * 0.905), P(R1 * 1.02, H * 0.975)];
        c.setHSL((0.76 + k * 0.13 + (i % 4) * 0.04) % 1, 0.9, 0.62);
        for (let j = 0; j < 2; j++) for (let t = 0; t < 6; t++) {
          const p = pts[j].clone().lerp(pts[j + 1], (t + 0.5) / 6);
          for (const q of [V(-0.22, 0, 0), V(0.22, 0, 0), V(0, 0.34, 0), V(0, 0, -0.22), V(0, 0, 0.22), V(0, 0.34, 0)]) { pos.push(p.x + q.x, p.y + q.y, p.z + q.z); col.push(c.r, c.g, c.b); }
        }
        for (let t = 1; t < 9; t++) { const y = (t / 9) * H * 0.76, r = 1.5 + 1.4 * Math.pow(y / H / 0.8, 3) + 1.2 * Math.pow(1 - y / H / 0.8, 4); if (i % 2) continue; const p = P(r + 0.2, y); for (const q of [V(-0.1, 0, 0), V(0.1, 0, 0), V(0, 0.2, 0)]) { pos.push(p.x + q.x, p.y + q.y, p.z + q.z); col.push(c.r, c.g, c.b); } }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    f.own(g); f.own(mat);
    return { mesh: new THREE.Mesh(g, mat), mat };
  };
  const grove = (f, trees) => {
    const made = trees.map(({ ds, d, v }, k) => {
      const s = f.at + ds, y = f.roadY(s) - 0.6;
      f.put(`sg_super${v}`, s, d, { y, rot: 0 });
      const { mesh, mat } = treeLights(f, [{ x: 0, z: 0, H: [28, 38, 48][v], k }]);
      f.add(mesh, s, d, { y });
      mesh.visible = false;
      return { mesh, mat, k };
    });
    return {
      update: ({ t }) => { for (const { mat, k } of made) mat.color.setHSL(0, 0, 0.75 + 0.25 * Math.sin(t * 2.2 - k * 0.9)); },
      setNight: (n) => { for (const { mesh } of made) mesh.visible = n > 0.2; },
    };
  };
  const events = {
    shophouses(f) {
      post(f, f.at, -(f.half + 1.4), names.joo, 2.4);
    },
    kopitiam(f) {
      f.put('sg_kopitiam', f.at, -(f.half + 6), { face: 'road', y: f.roadY(f.at) - 0.08, scale: 1 });
    },
    flowerbridge(f) {
      f.put('sg_flowerbridge', f.at, 0, { y: f.roadY(f.at), rot: f.heading(f.at) });
    },
    hindutemple(f) {
      const d = f.half + 10;
      f.put('sg_gopuram', f.at, d, { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (const ds of [-9, 9]) f.put('sg_palm', f.at + ds, f.half + 5, { y: f.roadY(f.at) - 0.15, rot: ds, scale: 0.8 });
    },
    durianstall(f) {
      f.put('sg_durian', f.at, f.half + 4.2, { face: 'road', y: f.roadY(f.at) - 0.08 });
    },
    trishaws(f) {
      // a rank of the old three-wheeled trishaws waiting for a fare
      for (let i = 0; i < 4; i++) f.put('sg_trishaw', f.at + i * 3.6, -(f.half + 1.7), { y: f.roadY(f.at + i * 3.6) - 0.02, rot: f.heading(f.at) + 0.35 });
    },
    raintrees(f) {
      for (let i = 0; i < 6; i++) for (const side of [-1, 1]) f.put('sg_raintree', f.at + i * 14, side * (f.half + 2.0), { y: f.roadY(f.at + i * 14) - 0.2, rot: i + side, scale: 1.05 });
    },
    boatquay(f) {
      // the riverside tables of the quay restaurants under their umbrellas
      for (let k = 0; k < 6; k++) f.put('sg_alfresco', f.at + 8 + k * 6.4, -(f.half + 4.4), { face: 'road', y: f.roadY(f.at + 8 + k * 6.4) - 0.06, color: ['#c8342a', '#f4f0e4', '#2a6a8a'][k % 3] });
      for (let i = 0; i < 3; i++) f.put('sg_moored', f.at + 14 + i * 26, -17, { y: f.level - 0.35, rot: Math.PI / 2 });
    },
    bumboats(f) {
      return movers(f, P.parts, [0, 1, 2].map((i) => ({ part: 'sg_bumboat', s: f.at + i * 30, d: -(24 + i * 9), y: f.level - 0.35, rot: Math.PI / 2, step: cruise(70, 2.2, i / 3) })));
    },
    cavenagh(f) {
      f.put('sg_cavenagh', f.at, -31, { y: f.level + 0.9, rot: f.heading(f.at) });
    },
    grandhotel(f) {
      f.put('sg_hotel', f.at, -72, { face: 'road', y: f.roadY(f.at) - 0.6, scale: 1 });
    },
    riverwalk(f) {
      for (const ds of [6, 30, 54]) f.build((b) => bench(b), f.at + ds, -(f.half + 3.4), { face: 'road', y: f.roadY(f.at + ds) - 0.05 });
      for (let i = 0; i < 8; i++) f.put('sg_palm', f.at - 10 + i * 9, -(f.half + 4.6), { y: f.roadY(f.at - 10 + i * 9) - 0.2, rot: i });
    },
    oldmarket(f) {
      const d = f.half + 24;
      f.put('sg_market', f.at, d, { y: f.roadY(f.at) - 0.1, rot: f.heading(f.at) });
      post(f, f.at - 22, f.half + 1.6, names.pasat, 3.0);
    },
    satayrow(f) {
      for (let i = 0; i < 5; i++) f.put('sg_satay', f.at + i * 10, -(f.half + 3.4), { face: 'road', y: f.roadY(f.at + i * 10) - 0.08 });
    },
    skyscrapers(f) {
      for (let i = 0; i < 5; i++) f.put(`sg_tower${(i + 1) % 3}`, f.at + 120 + i * 40, (i % 2 ? 1 : -1) * (48 + i * 7), { face: 'road', y: f.roadY(f.at) - 0.3, scale: [1, 1.25, 1] });
    },
    concerthall(f) {
      post(f, f.at - 40, -(f.half + 2), names.bay, 2.8);
      f.put('sg_domes', f.at + 40, -110, { face: 'road', y: f.level + 3 });
      for (let i = 0; i < 10; i++) f.put('sg_palm', f.at - 30 + i * 12, -(f.half + 4.6), { y: f.roadY(f.at - 30 + i * 12) - 0.2, rot: i * 2 });
    },
    helixbridge(f) {
      f.put('sg_helix', f.at, -46, { y: f.level + 5, rot: f.heading(f.at) + Math.PI / 2 - 0.35 });
    },
    threetowers(f) {
      // across the water, long side towards the drive
      f.put('sg_towers3', f.at + 420, -300, { y: f.level + 1, rot: f.heading(f.at + 420) + Math.PI / 2, scale: 0.76 });
    },
    lotusmuseum(f) {
      f.put('sg_lotus', f.at + 170, -170, { y: f.level + 1.5 });
    },
    bigwheel(f) {
      const s = f.at + 420, d = -330, y = f.level + 96;
      f.put('sg_wheelstand', s, d, { y, rot: f.heading(s) + Math.PI / 2 - 0.25 });
      const p = P.parts.sg_wheel, wheel = new THREE.Mesh(p.geometry, p.material), g = new THREE.Group();
      g.add(wheel);
      f.add(g, s, d, { y });
      g.rotation.y = f.heading(s) + Math.PI / 2 - 0.25;
      return { update: ({ t }) => { wheel.rotation.z = t * 0.035; } };
    },
    lightshow(f) {
      // fountains and beams on the water in front of the far shore after dark
      const pos = [], col = [];
      const c = new THREE.Color(), rnd = kit.rng(847);
      const vert = (x, y, z, k) => { pos.push(x, y, z); col.push(c.r * k, c.g * k, c.b * k); };
      for (let i = 0; i < 34; i++) {
        const x = -66 + i * 4, h = 6 + 11 * Math.sin((i / 33) * Math.PI) + (i % 3) * 2.5;
        c.setHSL(0.5 + (i / 33) * 0.45, 0.8, 0.66);
        // each jet is a sheaf of thin streams that rise, break and fall back as spray
        for (let n = 0; n < 5; n++) {
          const dx = (n - 2) * (0.5 + rnd() * 0.5), top = h * (1 - Math.abs(n - 2) * 0.11), dz = (rnd() - 0.5) * 1.5;
          const at = (u) => [x + dx * u, top * (1 - (1 - u * 1.45) ** 2), dz * u];
          for (let j = 0; j < 10; j++) {
            const u = j / 10, v = (j + 1) / 10, a = at(u), b = at(v), w0 = 0.09 + u * 0.22, w1 = 0.09 + v * 0.22, k0 = 1 - u * 0.85, k1 = 1 - v * 0.85;
            vert(a[0] - w0, a[1], a[2], k0); vert(a[0] + w0, a[1], a[2], k0); vert(b[0] + w1, b[1], b[2], k1);
            vert(a[0] - w0, a[1], a[2], k0); vert(b[0] + w1, b[1], b[2], k1); vert(b[0] - w1, b[1], b[2], k1);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const beamGeo = new THREE.BufferGeometry(), bp = [], bc = [];
      for (let i = 0; i < 5; i++) {
        const x = -40 + i * 20;
        // thin at the source, fanning out and dying away into the sky
        for (const [px, py, k] of [[x - 0.2, 0, 1], [x + 0.2, 0, 1], [x + 2.4, 130, 0], [x - 0.2, 0, 1], [x + 2.4, 130, 0], [x - 2.4, 130, 0]]) { bp.push(px, py, 0); bc.push(k, k, k); }
      }
      beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
      beamGeo.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
      const beamMat = new THREE.MeshBasicMaterial({ color: '#7ac8ff', vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      f.own(g); f.own(mat); f.own(beamGeo); f.own(beamMat);
      const jets = new THREE.Mesh(g, mat), beams = new THREE.Mesh(beamGeo, beamMat), group = new THREE.Group();
      group.add(jets, beams);
      f.add(group, f.at + 40, -96, { y: f.level });
      group.rotation.y = f.heading(f.at + 40) + Math.PI / 2;
      return {
        update: ({ t }) => { jets.scale.y = 0.75 + 0.25 * Math.sin(t * 1.3); mat.color.setHSL((t * 0.05) % 1, 0.4, 0.8); beams.rotation.z = Math.sin(t * 0.4) * 0.12; beamMat.color.setHSL((t * 0.08) % 1, 0.7, 0.65); },
        setNight: (n) => { beams.visible = n > 0.25; mat.opacity = n > 0.25 ? 0.7 : 0.35; },
      };
    },
    glassdomes(f) {
      post(f, f.at - 30, -(f.half + 2), names.gardens, 3.6);
      f.put('sg_glasshouses', f.at + 90, -150, { face: 'road', y: f.roadY(f.at) - 0.6 });
    },
    supertrees(f) {
      const made = grove(f, [{ ds: 0, d: -20, v: 1 }, { ds: 24, d: 17, v: 0 }, { ds: 50, d: -24, v: 2 }, { ds: 70, d: 22, v: 1 }, { ds: 96, d: -18, v: 0 }, { ds: 110, d: 40, v: 2 }, { ds: 30, d: -84, v: 2 }, { ds: 80, d: -90, v: 1 }, { ds: 130, d: -78, v: 0 }]);
      return made;
    },
    skywalk(f) {
      // a walkway strung high between two of the trees, across the road
      const made = grove(f, [{ ds: 0, d: -16, v: 1 }, { ds: 26, d: 16, v: 1 }, { ds: 58, d: -34, v: 0 }, { ds: 70, d: 30, v: 2 }]);
      f.build((b) => {
        const A = V(-16, 22, 0), B = V(16, 22, -26);
        let prev = null;
        for (let i = 0; i <= 16; i++) {
          const u = i / 16, p = A.clone().lerp(B, u);
          p.x += Math.sin(u * Math.PI) * 6;
          if (prev) { b.beam(prev, p, 1.5, 'metal#e8a828'); b.beam(prev.clone().add(V(0, 1.5, 0)), p.clone().add(V(0, 1.5, 0)), 0.1, { l: 'paint', c: '#ffdc80', glow: 2.6 }); b.beam(p, p.clone().add(V(0, 1.5, 0)), 0.07, 'metal#c8ccd0'); }
          prev = p;
        }
      }, f.at, 0, { y: f.roadY(f.at) - 0.6, rot: f.heading(f.at) });
      return made;
    },
    orchidlake(f) {
      for (let i = 0; i < 30; i++) { const s = f.at + i * 3, d = -(f.half + 4 + (i % 4) * 1.6); f.put(i % 3 ? 'sg_orchid' : 'sg_heliconia', s, d, { y: f.groundY(s, d) - 0.1, rot: i }); }
      for (let i = 0; i < 4; i++) f.put('sg_traveller', f.at + i * 24, -(f.half + 13), { y: f.roadY(f.at + i * 24) - 0.4, rot: f.heading(f.at) + Math.PI / 2 });
      f.build((b) => bench(b), f.at + 40, -(f.half + 3.6), { face: 'road', y: f.roadY(f.at + 40) - 0.1 });
    },
  };

  return {
    parts: farLight(P.parts), populate, events,
    backdrop(b) {
      // the city all round the bay
      b.skyline({ seed: 71, count: 140, height: [60, 200], width: [20, 46], colours: ['#5a6a80', '#6a7a90', '#4a5870', '#7a8090'], haze: 0.45, spread: 250, near: 900, depth: 300 });
      b.skyline({ seed: 72, count: 90, height: [20, 70], width: [24, 60], colours: ['#4a5868', '#5a6478', '#3e4a5c'], haze: 0.35, spread: 200, near: 720, depth: 120 });
    },
  };
}

const SINGAPORE = {
  id: 'sg-marina',
  country: 'Singapore', name: 'Singapore', flag: '🇸🇬', continent: 'asia', leftHand: true,
  blurb: 'Từ phố Peranakan Katong qua bến sông đến vịnh Marina lên đèn và vườn siêu cây',
  kind: ['city', 'night', 'tropical'],
  season: 'summer',
  road: { lanes: 4, laneWidth: 3.2, shoulder: 0.3, surface: 'asphalt', bend: 0.45, height: () => SG_ROAD, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#1c3c4c', mix: 0.6, waves: 0.22 },
  times: { night: 6, sunset: 5, day: 1.5, dawn: 1 },
  weather: { clear: 7, overcast: 1.5, rain: 0.8, storm: 0.3, snow: 0, fog: 0.1 },
  air: { tint: '#b8c8e0', mix: 0.1, near: 350, far: 2400 },
  life: [],
  traffic: {
    density: 0.55,
    mix: { sedan: 4, suv: 3, van: 2, truck: 0.4, bus: 0.3, scooter: 1.5 },
    local: [
      { id: 'doubledecker', part: 'sg_bus', kmh: 40, share: 1, reason: 'Xe buýt hai tầng chạy khắp Singapore' },
    ],
  },
  people: {
    density: 0.55,
    dress: ['áo thun và quần short vì trời nóng ẩm', 'đồ công sở ở khu tài chính', 'khách du lịch'],
    activities: ['đi dạo bến sông', 'ngắm trình diễn ánh sáng', 'đạp xe qua vườn vịnh'],
  },
  signs: { style: 'vienna', name: 'Marina Bay', alt: 'Singapore · 新加坡' },
  authentic: {
    shophouses: 'Dãy shophouse Peranakan ở Katong và Joo Chiat với hành lang năm bộ',
    kopitiam: 'Kopitiam bàn đá cẩm thạch, cà phê kopi và bánh mì kaya',
    flowerbridge: 'Cầu vượt đi bộ treo hoa giấy, hình ảnh quen thuộc trên đảo',
    hindutemple: 'Đền Ấn Độ giáo với tháp cổng gopuram và tường sọc đỏ trắng ở Katong',
    durianstall: 'Sạp sầu riêng đêm',
    trishaws: 'Bến xe xích lô ba bánh kiểu cũ còn gặp ở phố cổ Singapore',
    raintrees: 'Hàng cây me tây (rain tree) che đường của thành phố vườn',
    boatquay: 'Boat Quay: quán ăn trong shophouse bên sông Singapore',
    bumboats: 'Thuyền bumboat treo đèn lồng chở khách trên sông',
    cavenagh: 'Cầu treo Cavenagh xây năm 1869 bắc qua sông Singapore',
    grandhotel: 'Tòa nhà đá tân cổ điển bên cửa sông (nay là khách sạn)',
    riverwalk: 'Lối đi bộ ven sông rợp cọ vua',
    skyscrapers: 'Cụm cao ốc khu tài chính Raffles Place',
    oldmarket: 'Chợ Lau Pa Sat khung gang bát giác thời thuộc địa có tháp đồng hồ',
    satayrow: 'Phố satay đêm cạnh Lau Pa Sat',
    concerthall: 'Hai mái vòm gai của nhà hát Esplanade bên vịnh',
    helixbridge: 'Cầu đi bộ xoắn kép Helix',
    threetowers: 'Ba tòa tháp đội vườn trên không hình con thuyền bên kia vịnh',
    lotusmuseum: 'Bảo tàng hình hoa sen bên vịnh Marina',
    bigwheel: 'Vòng đu quay khổng lồ bên vịnh',
    lightshow: 'Trình diễn nước và ánh sáng buổi tối trên vịnh Marina',
    glassdomes: 'Hai nhà kính mái vòm Flower Dome và Cloud Forest',
    supertrees: 'Siêu cây Supertree phủ cây sống, sáng đèn buổi tối ở Gardens by the Bay',
    skywalk: 'Đường đi bộ trên không nối giữa các siêu cây',
    orchidlake: 'Vườn lan và hoa nhiệt đới bên hồ',
  },
  route: {
    length: 5600, limit: 50,
    zones: [{ from: 0, limit: 40 }, { from: 1300, limit: 45 }, { from: 2500, limit: 50 }, { from: 3300, limit: 60 }, { from: 4550, limit: 40 }],
    blend: 80,
    segments: [
      {
        at: 0, id: 'katong', name: 'Phố Peranakan Katong', terrain: sgTerrain, ground: SG_GROUND, pavement: 2.4,
        plants: [
          { kind: 'sg_raintree', every: 37, d: [8.1, 8.3], onPavement: true, scale: [0.4, 0.5], clear: 0.3 },
          { kind: 'sg_palm', every: 53, phase: 20, d: [8.1, 8.3], onPavement: true, scale: [0.85, 1.05], clear: 0.3 },
          { kind: 'sg_raintree', per100: 8, d: [22, 60], scale: [0.7, 1.1] },
        ],
      },
      {
        at: 1300, id: 'river', name: 'Sông Singapore · Boat Quay', terrain: sgTerrain, ground: SG_GROUND, pavement: 3.0,
        plants: [
          { kind: 'sg_raintree', every: 27, d: [9.6, 10], side: 'right', onPavement: true, scale: [0.55, 0.75], clear: 0.3 },
          { kind: 'sg_raintree', every: 19, d: [9.8, 10.4], side: 'left', scale: [0.42, 0.55], clear: 0.5 },
          { kind: 'sg_flowers', per100: 14, d: [10, 11], side: 'left' },
        ],
      },
      {
        at: 2500, id: 'cbd', name: 'Khu tài chính · Lau Pa Sat', terrain: sgTerrain, ground: SG_GROUND, pavement: 3.4,
        plants: [
          { kind: 'sg_raintree', every: 24, d: [9.8, 10.2], onPavement: true, scale: [0.6, 0.8], clear: 0.3 },
          { kind: 'sg_heliconia', per100: 12, d: [10.6, 13] },
        ],
      },
      {
        at: 3300, id: 'marina', name: 'Vịnh Marina', terrain: sgTerrain, ground: SG_GROUND, pavement: 3.2,
        plants: [
          { kind: 'sg_palm', every: 17, d: [9.8, 10], side: 'left', scale: [0.85, 1.05], clear: 0.3 },
          { kind: 'sg_raintree', every: 23, d: [10, 11], side: 'right', scale: [0.7, 1], clear: 0.5 },
          { kind: 'sg_flowers', per100: 12, d: [10.6, 11.6], side: 'left' },
          { kind: 'sg_raintree', per100: 12, d: [18, 34], side: 'right', scale: [0.7, 1] },
        ],
      },
      {
        at: 4550, id: 'gardens', name: 'Vườn bên Vịnh', terrain: sgTerrain, ground: SG_GREEN, pavement: 2.4,
        plants: [
          { kind: 'sg_palm', per100: 7, d: [9, 28], scale: [0.8, 1.15] },
          { kind: 'sg_traveller', per100: 3, d: [10, 28], scale: [0.7, 1], face: 'road' },
          { kind: 'sg_raintree', per100: 12, d: [30, 110], side: 'right', scale: [0.7, 1.2] },
          { kind: 'sg_heliconia', per100: 40, d: [8.6, 20], scale: [0.7, 1.4] },
          { kind: 'sg_flowers', per100: 30, d: [8.6, 14] },
        ],
      },
    ],
    events: [
      { at: 80, span: 40, kind: 'shophouses', name: 'Phố Joo Chiat' },
      { at: 280, span: 12, kind: 'kopitiam', name: 'Kopitiam' },
      { at: 500, span: 6, kind: 'flowerbridge', name: 'Cầu hoa giấy' },
      { at: 720, span: 20, kind: 'hindutemple', name: 'Đền Ấn Độ giáo' },
      { at: 940, span: 10, kind: 'durianstall', name: 'Sạp sầu riêng' },
      { at: 1120, span: 20, kind: 'trishaws', name: 'Bến xích lô ba bánh' },
      { at: 1210, span: 70, kind: 'raintrees', name: 'Vòm me tây' },
      { at: 1400, span: 70, kind: 'boatquay', name: 'Boat Quay' },
      { at: 1620, span: 80, kind: 'bumboats', name: 'Thuyền bumboat' },
      { at: 1850, span: 40, kind: 'cavenagh', name: 'Cầu Cavenagh' },
      { at: 2080, span: 50, kind: 'grandhotel', name: 'Tòa nhà đá bên cửa sông', lead: 500 },
      { at: 2300, span: 60, kind: 'riverwalk', name: 'Lối đi bộ ven sông' },
      { at: 2560, span: 80, kind: 'skyscrapers', name: 'Raffles Place', lead: 500, trail: 300 },
      { at: 2800, span: 40, kind: 'oldmarket', name: 'Chợ Lau Pa Sat' },
      { at: 2980, span: 44, kind: 'satayrow', name: 'Phố satay đêm' },
      { at: 3200, span: 6, kind: 'flowerbridge', name: 'Cầu hoa giấy' },
      { at: 3420, span: 80, kind: 'concerthall', name: 'Nhà hát Esplanade', lead: 500, trail: 200 },
      { at: 3640, span: 40, kind: 'helixbridge', name: 'Cầu xoắn Helix' },
      { at: 3760, span: 200, kind: 'threetowers', name: 'Ba tháp bên vịnh', lead: 900, trail: 600 },
      { at: 3900, span: 60, kind: 'lotusmuseum', name: 'Bảo tàng hoa sen', lead: 600, trail: 300 },
      { at: 4080, span: 100, kind: 'bigwheel', name: 'Vòng đu quay', lead: 500, trail: 600 },
      { at: 4300, span: 80, kind: 'lightshow', name: 'Nhạc nước trên vịnh', lead: 500 },
      { at: 4560, span: 90, kind: 'glassdomes', name: 'Nhà kính mái vòm', lead: 600, trail: 300 },
      { at: 4780, span: 130, kind: 'supertrees', name: 'Rừng siêu cây', lead: 700, trail: 200 },
      { at: 5050, span: 80, kind: 'orchidlake', name: 'Vườn lan bên hồ' },
      { at: 5260, span: 70, kind: 'skywalk', name: 'Đường đi trên không', lead: 600 },
      { at: 5480, span: 60, kind: 'raintrees', name: 'Vòm cây cuối đường' },
    ],
  },
  init: singaporeInit,
};
export const PLACES = [GREATWALL, GUILIN, SHANGHAI, SEOUL, KRABI, BANGKOK, BALI, SINGAPORE];
