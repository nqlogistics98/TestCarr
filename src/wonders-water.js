// Life on the water: the boats of each waterway, whales and dolphins off the coasts that have them,
// floating lanterns in the form each country makes them, and lighthouses.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  V, C, TAU, registerWonder, cache, memo, loft, tube, ribbon, plain, mergeGeometries, particles, sprite, airColour,
  presence, smooth, lerp, clamp01, countryOf, noise3, cragged, cragMaterial,
} from './wonders-core.js';

const shapes = cache(), materials = cache();
const lit = (key, opts) => memo(materials, key, () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, ...opts }));

/* ================================ building blocks ================================ */
const P = (geo, colour) => {
  const g = plain(geo, colour);
  g.deleteAttribute('rig');
  return g;
};
const finish = (parts) => {
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  g.computeBoundingSphere();
  return g;
};
const box = (w, h, d, x, y, z, colour) => P(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour);
const rod = (a, b, r, colour, sides = 6) => P(tube([V(...a), V(...b)], r, { sides }), colour);

// a hull: bow at +z. keel < 0 is under water; the gunwale rises towards both ends by `sheer`
function hull({ L, B, H = 0.6, draft = 0.3, sheer = 0.3, bow = 1, stern = 0.45, bowRise = 0, sternRise = 0,
  bottom = '#3a2418', side = '#7a5434', top = '#c8b08a', inside = '#8a6a48', stripe, deck = false, n = 22 }) {
  const rings = [];
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1; // -1 stern .. 1 bow
    const taper = u > 0 ? 1 - Math.pow(u, 2.2) * bow : 1 - Math.pow(-u, 3) * stern;
    const w = Math.max(0.03, (B / 2) * taper);
    const rise = sheer * u * u + (u > 0 ? bowRise * Math.pow(u, 5) : sternRise * Math.pow(-u, 5));
    const top_ = H + rise, k = -draft + (Math.pow(Math.abs(u), 4) * (draft + H * 0.6));
    const z = u * (L / 2);
    const inner = deck ? top_ - 0.05 : k + (top_ - k) * 0.35;
    rings.push([
      V(w, top_, z), V(w * 0.97, lerp(k, top_, 0.62), z), V(w * 0.82, lerp(k, top_, 0.24), z), V(w * 0.4, lerp(k, top_, 0.04), z), V(0, k, z),
      V(-w * 0.4, lerp(k, top_, 0.04), z), V(-w * 0.82, lerp(k, top_, 0.24), z), V(-w * 0.97, lerp(k, top_, 0.62), z), V(-w, top_, z),
      V(-w * 0.86, top_, z), V(-w * 0.82, inner, z), V(0, inner + (deck ? 0.08 : 0), z), V(w * 0.82, inner, z), V(w * 0.86, top_, z),
    ]);
  }
  const c = { bottom: C(bottom), side: C(side), top: C(top), inside: C(inside), stripe: stripe && C(stripe) };
  const geo = loft(rings, { closed: true, capStart: true, capEnd: true, flip: true }).toNonIndexed();
  geo.computeVertexNormals();
  // colour by the band of the section each face belongs to
  const count = geo.attributes.position.count, col = new Float32Array(count * 3), p = geo.attributes.position;
  for (let i = 0; i < count; i += 3) {
    let y = 0, x = 0, z = 0;
    for (let k = 0; k < 3; k++) { y += p.getY(i + k) / 3; x += Math.abs(p.getX(i + k)) / 3; z += p.getZ(i + k) / 3; }
    const u = (z / L) * 2;
    const w = (B / 2) * Math.max(0.03, u > 0 ? 1 - Math.pow(u, 2.2) * bow : 1 - Math.pow(-u, 3) * stern);
    const gun = H + sheer * u * u + (u > 0 ? bowRise * Math.pow(u, 5) : sternRise * Math.pow(-u, 5));
    const within = x < w * 0.85 && y > lerp(-draft, gun, 0.3);
    const colour = within ? c.inside : y < 0.08 ? c.bottom : y > gun - 0.09 ? c.top : c.stripe && y > gun - 0.24 ? c.stripe : c.side;
    const grain = 0.92 + 0.14 * noise3(z * 3, y * 9, x * 3);
    for (let k = 0; k < 3; k++) col.set([colour.r * grain, colour.g * grain, colour.b * grain], (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.deleteAttribute('uv');
  return geo;
}

// a sail stretched between four corners (tack, clew, peak, throat), bellied by the wind
function sail(tack, clew, peak, throat, colour, { belly = 0.6, battens = 0, seam = 0.9, nu = 8, nv = 12, roach = 0 } = {}) {
  const a = V(...tack), b = V(...clew), c = V(...peak), d = V(...throat);
  const normal = V().subVectors(b, a).cross(V().subVectors(d, a)).normalize();
  if (normal.x < 0) normal.negate();
  const at = (u, v) => V().lerpVectors(V().lerpVectors(a, b, u), V().lerpVectors(d, c, u), v)
    .addScaledVector(normal, belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + v * 0.7)))
    .addScaledVector(V().subVectors(b, a).normalize(), roach * u * Math.sin(Math.PI * v));
  const base = C(colour), pos = [], col = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const q = [at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv)];
      const shade = (i % 2 ? 1 : seam) * (0.95 + 0.08 * noise3(i * 3.1, j * 1.7, 2));
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q[k].x, q[k].y, q[k].z); col.push(base.r * shade, base.g * shade, base.b * shade); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const parts = [g];
  for (let k = 1; k <= battens; k++) {
    const v = k / (battens + 1);
    parts.push(P(tube(Array.from({ length: 7 }, (_, i) => at(i / 6, v).addScaledVector(normal, 0.04)), 0.045, { sides: 4 }), '#4a3420'));
  }
  return finish(parts);
}

// a person aboard, facing +z; y is the seat or the deck. Seen from the shore: what has to be right
// is the shape of a body (hips, waist, shoulders, bent knees and elbows, hands, a head on a neck).
const SKINS = ['#b9855e', '#a8714a', '#c99a72', '#93603f'];
function person(x, y, z, { shirt = '#2c4a6e', trousers = '#2a2a30', hat, hatColour = '#d8c490', sit = false, lean = 0, skin } = {}) {
  const parts = [];
  const pick_ = Math.abs(Math.round(x * 31 + z * 17 + y * 7));
  const flesh = skin || SKINS[pick_ % SKINS.length], hair = ['#1c130c', '#2a1a10', '#141012', '#4a3220'][(pick_ >> 1) % 4];
  // ends buried in the next part are left open: a dragon boat carries a whole crew of these
  const limb = (points, radii, colour, o) => parts.push(P(tube(points.map(([a, b, c]) => V(x + a, y + b, z + c)), radii, { sides: 5, capStart: false, capEnd: false, ...o }), colour));
  const hip = sit ? 0.14 : 0.86;
  for (const s of [-1, 1]) {
    if (sit) {
      limb([[s * 0.085, hip, -0.02], [s * 0.13, hip + 0.05, 0.4]], [0.084, 0.062], trousers, { capEnd: true });
      limb([[s * 0.13, hip + 0.06, 0.4], [s * 0.14, -0.2, 0.47]], [0.06, 0.042], trousers);
      parts.push(box(0.085, 0.055, 0.19, x + s * 0.14, y - 0.21, z + 0.52, '#2a2018'));
    } else {
      limb([[s * 0.085, hip, 0], [s * 0.1, hip * 0.53, 0.02 * s], [s * 0.11, 0.05, 0]], [0.086, 0.058, 0.04], trousers);
      parts.push(box(0.088, 0.06, 0.21, x + s * 0.11, y + 0.03, z + 0.045, '#2a2018'));
    }
  }
  // hips, waist, chest, shoulders
  limb([[0, hip - 0.05, 0], [0, hip + 0.04, lean * 0.05]], [0.13, 0.14], trousers, { sides: 8, sz: 0.66, capStart: true });
  limb([[0, hip + 0.03, lean * 0.05], [0, hip + 0.19, lean * 0.3], [0, hip + 0.4, lean * 0.68], [0, hip + 0.52, lean * 0.9], [0, hip + 0.575, lean]],
    [0.138, 0.125, 0.175, 0.16, 0.062], shirt, { sides: 8, sz: 0.62 });
  const top = hip + 0.55, zs = lean;
  for (const s of [-1, 1]) {
    // hands rest on the knees of the sitting, hang a little forward of the standing
    const elbow = sit ? [s * 0.235, top - 0.29, zs + 0.05] : [s * 0.235, top - 0.31, zs + 0.02];
    const hand = sit ? [s * 0.13, hip + 0.12, zs * 0.4 + 0.27] : [s * 0.215, top - 0.58, zs + 0.09];
    limb([[s * 0.15, top - 0.035, zs], elbow], [0.064, 0.043], shirt, { capStart: true });
    limb([elbow, hand], [0.042, 0.027], pick_ % 3 ? shirt : flesh);
    parts.push(P(new THREE.OctahedronGeometry(0.045).scale(0.8, 1.2, 1).translate(x + hand[0], y + hand[1] - 0.025, z + hand[2] + 0.012), flesh));
  }
  const head = [x, y + top + 0.215, z + zs + 0.018];
  limb([[0, top, zs], [0, top + 0.12, zs + 0.012]], [0.052, 0.047], flesh);
  parts.push(P(new THREE.SphereGeometry(0.1, 8, 6).scale(0.93, 1.14, 1).translate(...head), flesh));
  parts.push(P(new THREE.SphereGeometry(0.113, 8, 4, 0, TAU, 0, Math.PI * 0.6).scale(0.97, 1.11, 1.03).rotateX(-0.5).translate(head[0], head[1] + 0.006, head[2] - 0.008), hair));
  const crown = head[1] + 0.115;
  if (hat === 'conical') parts.push(P(new THREE.ConeGeometry(0.27, 0.16, 14, 1, true).translate(head[0], crown + 0.015, head[2]), '#dcc896'));
  else if (hat === 'straw') {
    parts.push(P(new THREE.CylinderGeometry(0.19, 0.205, 0.018, 10).translate(head[0], crown - 0.035, head[2]), hatColour));
    parts.push(P(new THREE.CylinderGeometry(0.09, 0.108, 0.09, 8).translate(head[0], crown + 0.01, head[2]), hatColour));
  } else if (hat === 'cap') {
    parts.push(P(new THREE.SphereGeometry(0.113, 8, 4, 0, TAU, 0, Math.PI * 0.48).scale(1, 1.02, 1.05).translate(head[0], head[1] + 0.022, head[2]), hatColour));
    parts.push(box(0.12, 0.012, 0.09, head[0], head[1] + 0.052, head[2] + 0.135, hatColour));
  }
  return finish(parts);
}
const awning = (w, y, z0, z1, colour, arch = 0.3) => {
  const rings = [z0, z1].map((z) => Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * Math.PI;
    return V(Math.cos(a) * w, y + Math.sin(a) * arch, z);
  }));
  return P(loft(rings, { closed: false }), colour);
};
const paddle = (x, y, z, s, reach = 1.1, colour = '#a88456') => finish([
  rod([x, y + 0.45, z + 0.1], [x + s * reach, y - 0.45, z - 0.3], 0.022, colour, 4),
  box(0.16, 0.34, 0.04, x + s * reach, y - 0.5, z - 0.32, colour),
]);
const outriggers = (L, reach, y, colour) => {
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(P(tube([V(s * reach, 0.02, -L * 0.36), V(s * reach, 0.05, L * 0.3), V(s * reach, 0.28, L * 0.42)], [0.09, 0.09, 0.04], { sides: 6 }), colour));
    for (const z of [-L * 0.2, L * 0.18]) parts.push(P(tube([V(0, y + 0.05, z), V(s * reach * 0.55, y + 0.2, z), V(s * reach, 0.08, z)], 0.045, { sides: 5 }), colour));
  }
  return finish(parts);
};

/* ================================ the boats ================================ */
// each: { speed m/s, wake, make(rnd-variant) -> [geometries], spray }
const pick = (list, v) => list[v % list.length];
const BOATS = {
  fishing: { L: 9, speed: 2.2, wake: 0.6, make: (v) => {
    const paint = pick(['#1d5a86', '#2f6b4a', '#9a2a22', '#e8e4d8'], v);
    return [hull({ L: 9, B: 3, H: 0.85, draft: 0.55, sheer: 0.45, side: paint, bottom: '#6a2a1e', top: '#e8e4d8', inside: '#8a7a64', deck: true }),
      box(1.7, 1.5, 1.9, 0, 1.6, -1.6, '#e4e0d4'), box(1.9, 0.12, 2.2, 0, 2.4, -1.55, paint), box(1.72, 0.55, 1.92, 0, 1.92, -1.6, '#33424e'),
      rod([0, 0.9, 1.1], [0, 4.6, 1.1], 0.06, '#6a5034'), rod([0, 3.9, 1.1], [0, 1.9, 3.6], 0.035, '#6a5034'), rod([0, 3.9, 1.1], [0, 2.5, -1.4], 0.012, '#30302c', 3),
      box(1.2, 0.35, 0.9, 0.2, 1.05, 2.1, '#3a6a9a'), box(0.9, 0.3, 0.8, -0.5, 1.02, 0.5, '#b86a2a'), person(0.5, 0.82, 0.4, { shirt: '#d8a020', hat: 'cap', hatColour: '#1c2430' })];
  } },
  sail: { L: 10, speed: 2.8, wake: 0.7, heel: 0.1, make: (v) => [
    hull({ L: 10, B: 3, H: 0.8, draft: 0.5, sheer: 0.2, stern: 0.3, side: pick(['#f0eee8', '#1a2a50', '#e8e4da', '#8a2a2a'], v), bottom: '#1a3050', top: '#b89a6a', inside: '#c8b090', deck: true }),
    box(1.5, 0.45, 3, 0, 1.05, -0.4, '#eceae2'), rod([0, 0.8, 0.8], [0, 12.8, 0.8], 0.075, '#c8c8c4'), rod([0, 1.9, 0.8], [0, 1.95, -3.4], 0.05, '#c8c8c4'),
    sail([0, 2.0, 0.75], [0, 2.05, -3.3], [0, 12.4, 0.62], [0, 12.6, 0.78], '#f4f1e8', { belly: 0.75, roach: 0.6 }),
    sail([0, 1.2, 4.9], [0, 1.6, 0.0], [0, 10.6, 0.86], [0, 10.8, 0.9], '#eeeae0', { belly: 0.6 }),
    person(0.6, 1.0, -3.2, { shirt: '#c83a2a', sit: true, hat: 'cap', hatColour: '#eee' })] },
  felucca: { L: 12, speed: 2.2, wake: 0.5, heel: 0.07, make: (v) => [
    hull({ L: 12, B: 3.4, H: 0.7, draft: 0.45, sheer: 0.5, stern: 0.35, side: pick(['#e8e2d2', '#2a5a8a', '#e8e2d2'], v), bottom: '#5a3a26', top: pick(['#2a6a8a', '#b03a2a', '#2a7a5a'], v), inside: '#a8845c' }),
    awning(1.3, 1.75, -4, -1.2, pick(['#b8322a', '#2a5a9a', '#d8a030'], v), 0.25), ...[-1.2, 1.2].flatMap((x) => [-4, -1.2].map((z) => rod([x, 0.6, z], [x, 1.78, z], 0.035, '#6a4a2c'))),
    rod([0, 0.4, 1.8], [0, 7.2, 1.6], 0.11, '#8a6a44'), rod([0, 1.7, 5.6], [0, 15, -1.6], 0.075, '#8a6a44'), rod([0, 1.75, 4.8], [0, 1.9, -3.2], 0.06, '#8a6a44'),
    sail([0, 1.95, 4.6], [0, 2.1, -3.0], [0, 14.6, -1.45], [0, 14.6, -1.4], '#f2ece0', { belly: 0.9, nv: 16, seam: 0.93 }),
    person(0.5, 0.45, -5, { shirt: '#8a96a8', trousers: '#8a96a8', sit: true, hat: 'cap', hatColour: '#eee4d4' }), person(-0.6, 0.45, -2.6, { shirt: '#d8d0c0', sit: true }), person(0.55, 0.45, -1.8, { shirt: '#4a7a6a', sit: true, hat: 'straw' })] },
  dhow: { L: 18, speed: 2.6, wake: 0.8, heel: 0.05, make: (v) => [
    hull({ L: 18, B: 5, H: 1.5, draft: 0.9, sheer: 0.8, sternRise: 1.3, stern: 0.25, side: '#6a4226', bottom: '#d8d2c0', top: '#3a2414', inside: '#8a6440', deck: true }),
    box(3.2, 1.2, 4, 0, 2.6, -6, '#7a5030'), box(3.3, 0.3, 4.1, 0, 3.3, -6, '#4a2e1a'),
    rod([0, 1.4, 1], [0, 10.5, 0.6], 0.17, '#7a5a38'), rod([0, 3.2, 8.4], [0, 17, -3], 0.11, '#7a5a38'),
    sail([0, 3.4, 8], [0, 3.0, -5], [0, 16.6, -2.8], [0, 16.6, -2.7], pick(['#efe4c8', '#e8d8b0'], v), { belly: 1.3, nu: 10, nv: 16 }),
    person(0.8, 1.55, -3, { shirt: '#eee8da', trousers: '#eee8da', hat: 'cap', hatColour: '#fff' })] },
  junk: { L: 20, speed: 2.0, wake: 0.7, make: (v) => {
    const cloth = pick(['#a8482a', '#8a3a22', '#b86a32'], v);
    return [hull({ L: 20, B: 5.6, H: 1.5, draft: 0.9, sheer: 0.7, sternRise: 1.6, bowRise: 0.4, stern: 0.2, bow: 0.8, side: '#5a3420', bottom: '#2a1a10', top: '#a88a5a', stripe: '#7a2018', inside: '#7a5434', deck: true }),
      box(3.8, 1.6, 4.4, 0, 2.6, -6.4, '#6a3c22'), box(4.2, 0.22, 4.9, 0, 3.5, -6.4, '#2e2018'), box(3.84, 0.5, 4.45, 0, 2.75, -6.4, '#d8b878'),
      box(3, 1.2, 3.4, 0, 2.2, -1.8, '#7a482a'), box(3.3, 0.2, 3.8, 0, 2.9, -1.8, '#3a2618'),
      rod([0, 1.4, 3.6], [0, 13, 3.6], 0.17, '#4a3020'), rod([0, 1.4, -4], [0, 10.5, -4], 0.14, '#4a3020'), rod([0, 1.5, 8], [0, 7.6, 8.4], 0.11, '#4a3020'),
      sail([0.15, 3.2, 5.2], [0.15, 3.0, -0.6], [0.15, 12.4, 0.2], [0.15, 13, 4.6], cloth, { belly: 0.45, battens: 6, roach: 1.1, nv: 18 }),
      sail([-0.15, 3.6, -2.8], [-0.15, 3.6, -7], [-0.15, 9.6, -6.4], [-0.15, 10.2, -3.2], cloth, { belly: 0.3, battens: 4, roach: 0.8 }),
      sail([0.1, 2.6, 9.2], [0.1, 2.6, 6.4], [0.1, 6.6, 7.2], [0.1, 7.2, 8.8], cloth, { belly: 0.25, battens: 3, roach: 0.5 }),
      person(0.6, 1.55, 1.5, { shirt: '#3a3a44', hat: 'conical' })];
  } },
  sampan: { L: 6.5, speed: 1.1, wake: 0.3, make: (v) => [
    hull({ L: 6.5, B: 1.5, H: 0.42, draft: 0.18, sheer: 0.3, bowRise: 0.18, sternRise: 0.15, side: '#6a4a2e', bottom: '#3a2a1c', top: pick(['#9a7a52', '#2a6a7a', '#8a3a2a'], v), inside: '#8a6a44' }),
    ...(v % 2 ? [awning(0.72, 0.55, -1.2, 0.6, '#b89a62', 0.62)] : [box(0.7, 0.28, 0.6, 0, 0.5, 0.9, '#c8a860'), box(0.55, 0.22, 0.5, 0, 0.48, 0.2, '#4a8a3a')]),
    person(0, 0.45, -2.3, { shirt: pick(['#8a6a8a', '#3a6a5a', '#5a3a2a', '#4a5a7a'], v), hat: 'conical', lean: 0.1 }),
    rod([0.3, 1.3, -2.1], [1.5, -0.4, -3.2], 0.028, '#8a6a44', 4), box(0.14, 0.4, 0.04, 1.55, -0.45, -3.25, '#8a6a44')] },
  gondola: { L: 11, speed: 1.3, wake: 0.3, make: (v) => [
    hull({ L: 11, B: 1.45, H: 0.42, draft: 0.2, sheer: 0.35, bowRise: 0.75, sternRise: 0.95, bow: 0.96, stern: 0.93, side: '#101012', bottom: '#0a0a0c', top: '#17171a', inside: '#6a1a22' }),
    // the steel ferro on the prow and the rowlock
    box(0.05, 0.75, 0.16, 0, 1.55, 5.45, '#c8ccd2'), ...[0, 1, 2, 3].map((k) => box(0.05, 0.07, 0.22, 0, 1.3 + k * 0.14, 5.62, '#c8ccd2')), box(0.1, 0.45, 0.14, 0.55, 0.75, -2.6, '#5a3218'),
    box(0.7, 0.3, 0.55, 0, 0.45, -0.4, '#8a1c28'), person(0, 0.5, -0.45, { shirt: '#d8d4cc', sit: true }), person(0.05, 0.5, 0.8, { shirt: '#7a8a9a', sit: true, hat: 'straw' }),
    person(-0.1, 0.8, -3.7, { shirt: v % 2 ? '#20242c' : '#e8e4e0', trousers: '#141418', hat: 'straw', lean: 0.14 }),
    ...(v % 2 ? [] : [0, 1, 2, 3].map((k) => box(0.345, 0.06, 0.25, -0.1, 1.73 + k * 0.12, -3.65 + k * 0.02, '#1c2e5a'))),
    rod([0.05, 1.8, -3.35], [1.75, -0.5, -4.4], 0.03, '#7a5a34', 5), box(0.14, 0.6, 0.035, 1.82, -0.6, -4.45, '#7a5a34')] },
  longtail: { L: 10, speed: 6, wake: 1.4, spray: true, make: (v) => [
    hull({ L: 10, B: 1.9, H: 0.6, draft: 0.2, sheer: 0.35, bowRise: 1.2, stern: 0.3, side: '#8a5a32', bottom: '#4a2e1a', top: pick(['#2a7ab8', '#d8a020', '#b8322a', '#2a8a5a'], v), inside: '#a87a4a' }),
    // the ribbons tied to the prow
    ...['#e8306a', '#f0c020', '#30a050', '#f0f0f0', '#3060c0'].map((c, i) => box(0.16, 0.5, 0.16, (i - 2) * 0.02, 1.55 - i * 0.11, 4.8 - i * 0.07, c)),
    awning(0.85, 1.5, -2.4, 0.8, pick(['#2a5a9a', '#3a7a4a', '#c8c0a8'], v), 0.22), ...[-0.8, 0.8].flatMap((x) => [-2.4, 0.8].map((z) => rod([x, 0.5, z], [x, 1.52, z], 0.028, '#d8d4c8', 4))),
    box(0.42, 0.4, 0.75, 0, 1.0, -4.3, '#3a3c40'), rod([0, 0.95, -4.5], [0, -0.25, -8], 0.05, '#8a8e92'), rod([0, 1.05, -4.0], [0, 1.15, -3.1], 0.035, '#55585c'),
    person(0, 0.6, -3.3, { shirt: '#3a3a3a', hat: 'cap', hatColour: '#c84a2a' }), person(-0.3, 0.4, -1.2, { shirt: '#e86a3a', sit: true }), person(0.3, 0.4, -0.3, { shirt: '#eee8d8', sit: true, hat: 'straw' })] },
  kayak: { L: 4, speed: 1.6, wake: 0.25, make: (v) => {
    const c = pick(['#d8301e', '#f0b010', '#1a70c0', '#2aa05a'], v);
    return [hull({ L: 4.2, B: 0.68, H: 0.24, draft: 0.12, sheer: 0.12, bow: 0.95, stern: 0.9, side: c, bottom: c, top: '#20242a', inside: c, deck: true }),
      person(0, 0.16, -0.1, { shirt: pick(['#f0f0e8', '#20303a', '#e86020'], v), sit: true, hat: 'cap', hatColour: '#eee' }),
      rod([-1.1, 0.55, 0.35], [1.1, 0.95, 0.25], 0.02, '#303238', 4), box(0.42, 0.18, 0.03, -1.2, 0.5, 0.36, '#f0e020'), box(0.42, 0.18, 0.03, 1.2, 0.98, 0.24, '#f0e020')];
  } },
  rowing: { L: 5, speed: 1.0, wake: 0.25, make: (v) => [
    hull({ L: 4.8, B: 1.5, H: 0.45, draft: 0.18, sheer: 0.2, stern: 0.25, side: pick(['#2a5a7a', '#e8e2d4', '#8a3a2a', '#3a6a4a'], v), bottom: '#3a2a1e', top: '#c8a878', inside: '#a8865c' }),
    box(1.3, 0.05, 0.25, 0, 0.36, 0.1, '#8a6844'), person(0, 0.38, 0.1, { shirt: pick(['#3a5a8a', '#c8c0b0', '#7a3a3a'], v), sit: true, hat: 'cap' }),
    paddle(0.3, 0.55, 0.2, 1, 1.6), paddle(-0.3, 0.55, 0.2, -1, 1.6)] },
  kaiki: { L: 8, speed: 1.8, wake: 0.45, make: (v) => [
    hull({ L: 8, B: 2.8, H: 0.75, draft: 0.45, sheer: 0.5, stern: 0.85, bow: 0.9, side: '#f2f0ea', bottom: '#a82a20', top: pick(['#1a5ab0', '#c83020', '#1a8a7a'], v), stripe: pick(['#1a5ab0', '#e8b020', '#1a5ab0'], v), inside: '#8ab0c8' }),
    box(1.3, 0.9, 1.3, 0, 1.0, -1.4, '#f2f0ea'), box(1.45, 0.1, 1.5, 0, 1.5, -1.4, '#1a5ab0'), rod([0, 0.6, 1], [0, 3.6, 1], 0.05, '#e8e4d8'),
    box(0.7, 0.3, 0.9, 0.2, 0.7, 1.9, '#c8b060'), person(-0.4, 0.45, 0.2, { shirt: '#20487a', hat: 'cap', hatColour: '#101828' })] },
  luzzu: { L: 7, speed: 1.8, wake: 0.45, make: (v) => [
    hull({ L: 7, B: 2.5, H: 0.85, draft: 0.45, sheer: 0.6, stern: 0.9, bow: 0.92, bowRise: 0.35, sternRise: 0.3, side: '#1a5ab8', bottom: '#8a2018', top: '#f2c81c', stripe: pick(['#c82820', '#1a8a50', '#c82820'], v), inside: '#2a6ab8' }),
    // the painted eye on each bow
    ...[-1, 1].flatMap((s) => [P(new THREE.SphereGeometry(0.13, 10, 8).scale(0.35, 0.8, 1.2).translate(s * 0.62, 0.95, 2.55), '#f4f2ea'), P(new THREE.SphereGeometry(0.055, 8, 6).translate(s * 0.67, 0.94, 2.6), '#101418')]),
    person(0, 0.45, -1.5, { shirt: '#e8e4d8', hat: 'cap', hatColour: '#2a3a5a' })] },
  rabelo: { L: 19, speed: 1.6, wake: 0.6, make: () => {
    const barrels = [];
    for (let i = 0; i < 9; i++) {
      const x = ((i % 3) - 1) * 0.95, z = -1.8 + Math.floor(i / 3) * 1.35;
      barrels.push(P(new THREE.CylinderGeometry(0.42, 0.42, 1.2, 12).rotateX(Math.PI / 2).translate(x, 1.25, z), '#6a4226'), P(new THREE.CylinderGeometry(0.435, 0.435, 0.08, 12).rotateX(Math.PI / 2).translate(x, 1.25, z - 0.35), '#2a2a2c'), P(new THREE.CylinderGeometry(0.435, 0.435, 0.08, 12).rotateX(Math.PI / 2).translate(x, 1.25, z + 0.35), '#2a2a2c'));
    }
    return [hull({ L: 19, B: 4.2, H: 0.9, draft: 0.45, sheer: 0.9, bowRise: 0.9, side: '#2a1c14', bottom: '#181008', top: '#c8a058', stripe: '#8a2a1a', inside: '#6a4a2c' }), ...barrels,
      rod([0, 0.8, 3], [0, 11.5, 3], 0.14, '#5a3c24'), rod([-3.4, 10.4, 3.1], [3.4, 10.4, 3.1], 0.08, '#5a3c24'),
      sail([-3.2, 3.6, 3.2], [3.2, 3.6, 3.2], [3.3, 10.3, 3.2], [-3.3, 10.3, 3.2], '#efe6d0', { belly: -0.8 }),
      rod([0, 3, -6], [0, 0.0, -13], 0.09, '#5a3c24'), box(3, 0.2, 2.2, 0, 2.7, -5.6, '#4a3220'), ...[-1.3, 1.3].map((x) => rod([x, 0.9, -5.6], [x, 2.7, -5.6], 0.07, '#4a3220')),
      person(0, 2.8, -5.8, { shirt: '#d8d0bc', hat: 'cap', hatColour: '#1a1a1c' })];
  } },
  bangka: { L: 9, speed: 3.5, wake: 0.8, make: (v) => [
    hull({ L: 9, B: 1.5, H: 0.6, draft: 0.25, sheer: 0.55, bowRise: 0.3, side: '#f2f0e8', bottom: pick(['#1a6ab8', '#c82a20', '#1a9a7a'], v), top: pick(['#1a6ab8', '#c82a20', '#f0b820'], v), inside: '#8ab8d0' }),
    outriggers(9, 2.1, 0.55, '#d8c49a'), awning(0.7, 1.45, -2, 1, pick(['#1a6ab8', '#e8e4d8', '#c82a20'], v), 0.2),
    ...[-0.65, 0.65].flatMap((x) => [-2, 1].map((z) => rod([x, 0.55, z], [x, 1.47, z], 0.028, '#e8e4d8', 4))),
    person(0, 0.4, -3, { shirt: '#e86a20', hat: 'cap' }), person(0, 0.4, -0.5, { shirt: '#e8e8e0', sit: true, hat: 'straw' })] },
  jukung: { L: 6.5, speed: 2.5, wake: 0.5, make: (v) => [
    hull({ L: 6.5, B: 0.8, H: 0.45, draft: 0.2, sheer: 0.4, bowRise: 0.45, bow: 0.95, side: '#f2f0e8', bottom: pick(['#1a70c0', '#d83020', '#f0b020', '#18907a'], v), top: pick(['#d83020', '#1a70c0', '#18907a', '#d83020'], v), inside: '#d8d4c8' }),
    outriggers(6.5, 1.8, 0.45, '#eeeae0'), rod([0, 0.3, 0.8], [0, 4.2, 0.5], 0.045, '#c8a870'), rod([0, 0.9, 2.6], [0.1, 6.2, -1.6], 0.03, '#c8a870'),
    sail([0.05, 1.0, 2.5], [0.05, 1.2, -2], [0.1, 6.1, -1.55], [0.1, 6.0, -1.5], pick(['#e83a20', '#1a80c8', '#f0c020', '#f4f2ea'], v), { belly: 0.45, nv: 10, seam: 0.86 }),
    person(0, 0.35, -2.4, { shirt: '#2a5a4a', sit: true, hat: 'conical' })] },
  reed: { L: 8, speed: 0.7, wake: 0.2, make: () => {
    const bundle = (x, y, r) => P(tube([V(x * 0.4, y + 1.05, -4.2), V(x * 0.8, y + 0.3, -3), V(x, y, -1), V(x, y, 1.2), V(x * 0.7, y + 0.35, 3), V(x * 0.2, y + 1.35, 4.3)], [0.05, r * 0.85, r, r, r * 0.8, 0.04], { sides: 10 }), (p) => C('#b89a50').multiplyScalar(0.75 + 0.45 * noise3(p.x * 22, p.y * 22, p.z * 1.5) * ((Math.abs((p.z * 1.6) % 1) < 0.08) ? 0.5 : 1)));
    return [bundle(0.55, 0.12, 0.36), bundle(-0.55, 0.12, 0.36), bundle(0, -0.02, 0.4), bundle(0.78, 0.45, 0.14), bundle(-0.78, 0.45, 0.14),
      person(0, 0.4, -1.6, { shirt: '#b8322a', trousers: '#1c1c20', hat: 'straw', hatColour: '#5a4a3a' }), rod([0.2, 1.7, -1.3], [1.4, -0.5, -0.4], 0.03, '#8a6a44')];
  } },
  shikara: { L: 7, speed: 1.0, wake: 0.25, make: (v) => {
    const c = pick(['#c8282a', '#1a6a9a', '#d88a1a', '#2a7a4a'], v);
    return [hull({ L: 7, B: 1.4, H: 0.35, draft: 0.15, sheer: 0.35, bow: 0.95, stern: 0.6, side: '#8a4a26', bottom: '#4a2a18', top: '#e8b030', inside: c }),
      box(1.3, 0.08, 2.2, 0, 1.55, 0.1, c), box(1.4, 0.14, 2.3, 0, 1.47, 0.1, '#e8b030'),
      ...[-0.6, 0.6].flatMap((x) => [-0.9, 1.1].map((z) => rod([x, 0.35, z], [x, 1.52, z], 0.028, '#e8c060', 4))),
      ...[-0.62, 0.62].flatMap((x) => [-0.8, 1.0].map((z) => box(0.04, 0.95, 0.26, x, 1.0, z, c))),
      box(0.9, 0.22, 0.8, 0, 0.4, 0.3, '#c86a2a'), person(0, 0.45, 0.3, { shirt: '#3a6a8a', sit: true }),
      person(0, 0.4, -2.6, { shirt: '#5a5048', sit: true, hat: 'cap', hatColour: '#2a241e' }), paddle(0.25, 0.6, -2.4, 1, 0.9)];
  } },
  dragonboat: { L: 14, speed: 4, wake: 1, make: (v) => {
    const c = pick(['#c8201a', '#e8a818', '#1a7a4a', '#1a5a9a'], v), crew = [];
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) crew.push(person(s * 0.3, 0.32, -4.6 + i * 1.15, { shirt: c, sit: true, lean: 0.22, hat: 'cap', hatColour: '#1a1a1c' }), paddle(s * 0.42, 0.55, -4.3 + i * 1.15, s, 0.75));
    return [hull({ L: 14, B: 1.35, H: 0.5, draft: 0.25, sheer: 0.2, side: c, bottom: '#2a1a12', top: '#f0c838', stripe: '#1a5a3a', inside: '#8a5a32' }), ...crew,
      // head, horns and tail
      P(tube([V(0, 0.55, 6.6), V(0, 1.1, 7.2), V(0, 1.5, 7.35), V(0, 1.55, 7.85)], [0.18, 0.17, 0.2, 0.09], { sides: 8 }), c), box(0.3, 0.1, 0.45, 0, 1.33, 7.7, '#f0c838'),
      ...[-1, 1].flatMap((s) => [rod([s * 0.1, 1.65, 7.35], [s * 0.3, 2.05, 6.95], 0.035, '#f0c838', 5), P(new THREE.SphereGeometry(0.07, 8, 6).translate(s * 0.17, 1.66, 7.55), '#f4f0e0')]),
      P(tube([V(0, 0.55, -6.6), V(0, 1.05, -7.2), V(0, 1.6, -7.15)], [0.16, 0.11, 0.03], { sides: 6 }), '#f0c838'),
      P(new THREE.CylinderGeometry(0.34, 0.34, 0.4, 14).translate(0, 0.85, 5.4), '#b8201a'), person(0, 0.45, 4.7, { shirt: '#eee', hat: 'cap', hatColour: c })];
  } },
  ferry: { L: 32, speed: 4.5, wake: 2, make: (v) => {
    const c = pick(['#1a4a7a', '#2a6a4a', '#8a2a22'], v), windows = [];
    for (let z = -11; z <= 9; z += 1.55) for (const s of [-1, 1]) windows.push(box(0.04, 0.85, 1.05, s * 3.61, 3.0, z, '#24323e'), box(0.04, 0.75, 1.05, s * 3.01, 5.15, z * 0.82 - 1, '#24323e'));
    return [hull({ L: 32, B: 8.4, H: 1.9, draft: 1.2, sheer: 0.5, stern: 0.25, side: c, bottom: '#7a1a14', top: '#e8e4da', inside: '#c8c4b8', deck: true }),
      box(7.2, 2.2, 22, 0, 3.0, -1, '#ecebe4'), box(7.6, 0.18, 23, 0, 4.2, -1, '#d8d4c8'), box(6, 1.8, 16, 0, 5.2, -2, '#ecebe4'), box(6.4, 0.18, 17, 0, 6.2, -2, c),
      box(3.4, 1.5, 3, 0, 7.0, 4.2, '#ecebe4'), box(3.44, 0.6, 3.04, 0, 7.25, 4.2, '#24323e'), P(new THREE.CylinderGeometry(0.75, 0.85, 2.4, 14).translate(0, 7.5, -6), c), P(new THREE.CylinderGeometry(0.78, 0.78, 0.5, 14).translate(0, 8.6, -6), '#1a1a1c'),
      rod([0, 7.7, 4.2], [0, 11, 4.2], 0.06, '#c8ccd0'), ...windows];
  } },
  steamer: { L: 42, speed: 4, wake: 2.4, smoke: [0, 11.3, -1], make: () => {
    const parts = [hull({ L: 42, B: 8, H: 1.8, draft: 1, sheer: 0.4, stern: 0.3, side: '#f0ede4', bottom: '#8a2018', top: '#c8a860', stripe: '#1a3a2a', inside: '#c8b48a', deck: true })];
    for (const [y, w, l, z] of [[2.9, 6.8, 30, -1], [5.2, 5.8, 24, -2]]) {
      parts.push(box(w, 2, l, 0, y, z, '#f4f1e8'), box(w + 1.8, 0.14, l + 3, 0, y + 1.15, z, '#d8d2c0'));
      for (let k = -l / 2 + 1; k < l / 2; k += 1.5) for (const s of [-1, 1]) parts.push(box(0.05, 1.05, 0.8, s * (w / 2 + 0.01), y + 0.1, z + k, '#2a3a44'), rod([s * (w / 2 + 0.85), y - 1, z + k], [s * (w / 2 + 0.85), y + 1.1, z + k], 0.04, '#f4f1e8', 4));
    }
    // paddle boxes, wheelhouse, funnel, flag
    for (const s of [-1, 1]) parts.push(P(new THREE.CylinderGeometry(3, 3, 1.9, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(s * 4.6, 1.2, -1), '#f4f1e8'), P(new THREE.TorusGeometry(2.95, 0.09, 6, 24, Math.PI).rotateY(Math.PI / 2).translate(s * 5.57, 1.2, -1), '#c8a040'), ...[0, 1, 2, 3, 4, 5].map((i) => rod([s * 5.58, 1.2, -1], [s * 5.58, 1.2 + Math.sin((i / 5) * Math.PI) * 2.8, -1 - Math.cos((i / 5) * Math.PI) * 2.8], 0.05, '#8a2018', 4)));
    parts.push(box(3.4, 2.2, 3.4, 0, 7.4, 6, '#f4f1e8'), box(3.44, 0.9, 3.44, 0, 7.7, 6, '#2a3a44'), box(4, 0.16, 4, 0, 8.6, 6, '#d8d2c0'),
      P(new THREE.CylinderGeometry(0.75, 0.82, 5, 16).translate(0, 8.6, -1), '#d8a818'), P(new THREE.CylinderGeometry(0.8, 0.8, 0.6, 16).translate(0, 11.1, -1), '#141416'),
      rod([0, 2, -20], [0, 6, -20.8], 0.07, '#f4f1e8'));
    return parts;
  } },
  ship: { L: 95, speed: 5, wake: 4, make: (v) => {
    const c = pick(['#1c3a5a', '#2a2c30', '#7a241c'], v), boxes = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 1 + ((i * 7 + j * 3) % 3); k++) boxes.push(box(2.4, 2.55, 6, (j - 1.5) * 2.5, 6.4 + k * 2.6, -20 + i * 6.3, pick(['#a8402a', '#1a5a8a', '#3a7a5a', '#c8b890', '#d87a1a', '#8a8e90'], i * 5 + j * 3 + k)));
    return [hull({ L: 95, B: 15, H: 4.8, draft: 3, sheer: 0.6, stern: 0.2, bow: 0.95, side: c, bottom: '#7a1a14', top: '#d8d4ca', inside: '#8a5a4a', deck: true, n: 30 }), ...boxes,
      box(12, 9, 7, 0, 9.4, -36, '#eceae2'), box(14, 2.2, 6, 0, 15, -35.5, '#eceae2'), box(14.1, 0.8, 6.1, 0, 15.2, -35.5, '#24323e'), box(3.4, 5, 4, 0, 18.5, -39, c),
      rod([0, 4.8, 40], [0, 13, 40], 0.2, '#d8d4ca')];
  } },
};

/* ================================ where is there water ================================ */
// a spot on the water near (s, d): walks outwards from the road until the ground is under the surface
function afloat(f, s, d, depth = 0.45) {
  const side = Math.sign(d) || 1;
  for (let k = 0; k < 24; k++) {
    const off = Math.abs(d) + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 7;
    if (off < f.half + 6) continue;
    if (f.groundY(s, side * off) < f.level - depth && f.groundY(s, side * (off + 3)) < f.level - depth && f.groundY(s + 4, side * off) < f.level - depth) return side * off;
  }
  return null;
}

function wakeMaterial() {
  return memo(materials, 'wake', () => new THREE.MeshBasicMaterial({ map: sprite('foam'), transparent: true, opacity: 0.55, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 }));
}
// foam spreading astern: fades with distance through vertex alpha
function wakeGeometry(width, length) {
  const n = 9, pos = [], uv = [], col = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, w = width * (0.35 + k * 1.3);
    for (const [s, u] of [[-1, 0], [1, 1]]) { pos.push(s * w, 0, -k * length); uv.push(u, k * 3.5); col.push(1, 1, 1, Math.pow(1 - k, 1.4)); }
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

registerWonder('boats', {
  lead: 800, trail: 220,
  create(f, params = {}) {
    const type = params.type || 'fishing', kind = BOATS[type];
    const count = Math.max(1, Math.round(params.count ?? (type === 'ship' || type === 'steamer' ? 1 : 4)));
    const side = Math.sign(params.d ?? -1) || 1;
    const dist = Math.abs(params.d ?? (type === 'ship' ? 240 : type === 'steamer' || type === 'ferry' ? 80 : 34));
    const spread = params.spread ?? Math.max(120, count * kind.L * 3);
    const material = lit('boat', { roughness: 0.66 });
    const craft = [];
    const variant = Math.floor(f.rnd() * 7);
    for (let i = 0; i < count; i++) {
      const s = f.at - spread * 0.35 + ((i + 0.2 + f.rnd() * 0.6) / count) * spread;
      const d = afloat(f, s, side * (dist + (f.rnd() - 0.4) * dist * 0.7), Math.min(1.1, 0.25 + kind.L * 0.02));
      if (d === null) continue; // never on dry land
      const v = (variant + i) % 8;
      const boat = new THREE.Group();
      const mesh = new THREE.Mesh(memo(shapes, `${type}|${v}`, () => finish(kind.make(v))), material);
      mesh.castShadow = dist < 60;
      boat.add(mesh);
      const dir = f.rnd() < 0.5 ? 1 : -1;
      let wake = null, smoke = null, spray = null;
      if (kind.wake) {
        wake = new THREE.Mesh(memo(shapes, `wake|${type}`, () => wakeGeometry(Math.max(0.4, kind.wake), kind.L * (kind.speed > 3 ? 3 : 1.8))), wakeMaterial());
        wake.position.set(0, 0.06, -kind.L * 0.42);
        wake.renderOrder = 2;
        boat.add(wake);
      }
      if (kind.smoke) {
        smoke = particles({ count: 40, vel: [0, 1.6, 0], spread: [0.4, 0.3, 0.4], wind: [0.4, 0, 0], life: 6, size: [1, 5], colour: '#8a8684', opacity: 0.4 });
        smoke.uniforms.uTrail.value.set(0, 0, kind.speed);
        smoke.at(...kind.smoke);
        boat.add(smoke.mesh);
        f.own(smoke);
      }
      if (kind.spray) {
        spray = particles({ count: 90, map: 'spray', vel: [0, 1.7, -3.2], spread: [0.8, 0.8, 1], gravity: -6, life: 0.6, size: [0.3, 1], opacity: 0.8 });
        spray.at(0, 0.1, -kind.L * 0.82);
        boat.add(spray.mesh);
        f.own(spray);
      }
      f.group.add(boat);
      craft.push({ boat, s, d, dir, wake, smoke, spray, phase: f.rnd() * TAU, speed: kind.speed * (0.8 + f.rnd() * 0.4) });
    }
    const update = ({ t = 0, night = 0, weather, ds = 0 } = {}) => {
      const seen = presence('boats', { night, weather }) > 0.3;
      const air = airColour(f, night);
      wakeMaterial().color.copy(air);
      const swell = 1 + (weather?.storm || 0) * 3;
      for (const c of craft) {
        c.boat.visible = seen;
        if (!seen) continue;
        // under way while the car is about, so that nothing has sailed off before it arrives
        const run = clamp01((ds + 500) / 800) * 2 - 1;
        const s = c.s + c.dir * (run * c.speed * 26 + Math.sin(t * 0.05 + c.phase) * 2);
        const heading = f.heading(s);
        c.boat.position.set(f.roadX(s) + c.d, f.level + Math.sin(t * 1.3 + c.phase) * 0.045 * swell, -(s - f.zero));
        c.boat.rotation.set(Math.sin(t * 1.1 + c.phase) * 0.014 * swell, (c.dir > 0 ? Math.PI : 0) + heading, Math.sin(t * 0.83 + c.phase) * 0.028 * swell + (kind.heel || 0) * c.dir * side, 'YXZ');
        if (c.smoke) { c.smoke.set(t); c.smoke.uniforms.uColour.value.copy(air).multiplyScalar(0.6); }
        if (c.spray) { c.spray.set(t); c.spray.uniforms.uColour.value.copy(air); }
      }
      wakeMaterial().map.offset.y = -t * 0.35;
    };
    update();
    return { update };
  },
});

/* ================================ whales and dolphins ================================ */
// rings along the spine: [z, y, half width, half height]
function spine(stations, sides, colour) {
  return P(loft(stations.map(([z, y, w, h]) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * TAU;
    return V(Math.cos(a) * w, y + Math.sin(a) * h, z);
  })), { capStart: true, capEnd: true, flip: true }), colour);
}
const flat = (lead, trail, colour, t = 0.06) => P(ribbon(lead.map((p) => V(...p)), trail.map((p) => V(...p)), { thickness: t }), colour);

function whaleGeometry(species) {
  const orca = species === 'orca';
  const L = orca ? 7 : species === 'blue' ? 24 : species === 'sperm' ? 16 : 14;
  const sperm = species === 'sperm', humpback = !orca && !sperm && species !== 'blue';
  const dark = C(species === 'blue' ? '#4a6274' : sperm ? '#4c4a4e' : orca ? '#0c0d10' : '#22262c'), pale = C(species === 'blue' ? '#8aa0ac' : orca || humpback ? '#e8e8e4' : '#6a686c');
  const skin = (p) => {
    const x = p.x / L, y = p.y / L, z = p.z / L;
    if (orca) {
      const eye = (z - 0.31) ** 2 * 260 + (y - 0.03) ** 2 * 2200 < 1 && Math.abs(x) > 0.04;
      const belly = y < -0.028 - Math.max(0, z - 0.3) * -0.3 || (z < -0.02 && z > -0.18 && y < 0.02 && Math.abs(x) < 0.09 && y < -0.01);
      const saddle = z < -0.06 && z > -0.16 && y > 0.06;
      return eye || belly ? pale : saddle ? C('#6a6e74') : dark;
    }
    const mottle = noise3(p.x * 1.4, p.y * 1.4, p.z * 1.4);
    if (humpback && y < -0.045 && z > -0.1) return Math.abs((p.x * 3.2) % 1) < 0.3 ? C('#8a8c8e') : pale;
    return dark.clone().lerp(pale, clamp01((mottle - 0.62) * 2) * 0.35 + smooth(0, -0.1, y) * 0.3);
  };
  const h = orca ? 1.15 : species === 'blue' ? 0.8 : 1;
  const st = [[-0.5, 0, 0.004, 0.006], [-0.4, 0, 0.022, 0.03], [-0.28, 0, 0.048, 0.062], [-0.1, 0, 0.088, 0.1], [0.08, 0, 0.104, 0.108], [0.24, -0.004, 0.092, 0.092],
    [0.38, -0.012, sperm ? 0.09 : 0.064, sperm ? 0.095 : 0.062], [0.47, sperm ? -0.01 : -0.016, sperm ? 0.075 : 0.032, sperm ? 0.075 : 0.03], [0.5, -0.016, 0.004, 0.004]]
    .map(([z, y, w, hh]) => [z * L, y * L, w * L * h, hh * L * h]);
  const parts = [spine(st, 24, skin)];
  // flukes
  for (const s of [-1, 1]) {
    parts.push(flat([[0, 0, -0.46 * L], [s * 0.07 * L, 0, -0.5 * L], [s * 0.17 * L, 0, -0.575 * L]], [[0, 0, -0.53 * L], [s * 0.07 * L, 0, -0.565 * L], [s * 0.172 * L, 0, -0.58 * L]], humpback && s > 0 ? '#3a3e44' : dark, L * 0.006));
    // flippers: a humpback's are very long and pale
    const reach = humpback ? 0.29 : orca ? 0.14 : 0.11;
    parts.push(flat([[s * 0.08 * L, -0.055 * L, 0.2 * L], [s * (0.08 + reach * 0.55) * L, -(0.075 + reach * 0.2) * L, 0.13 * L], [s * (0.08 + reach) * L, -(0.08 + reach * 0.35) * L, 0.02 * L]],
      [[s * 0.08 * L, -0.06 * L, 0.1 * L], [s * (0.08 + reach * 0.5) * L, -(0.08 + reach * 0.2) * L, 0.055 * L], [s * (0.08 + reach) * L, -(0.082 + reach * 0.35) * L, 0]], humpback ? '#cfd2d4' : dark, L * 0.008));
  }
  const finH = orca ? 0.2 : humpback ? 0.035 : 0.025, finZ = orca ? 0.02 : -0.19;
  parts.push(flat([[0, 0.09 * L * h, (finZ + 0.06) * L], [0, (0.09 * h + finH * 0.6) * L, (finZ + 0.01) * L], [0, (0.085 * h + finH) * L, (finZ - 0.035) * L]],
    [[0, 0.085 * L * h, (finZ - 0.07) * L], [0, (0.085 * h + finH * 0.5) * L, (finZ - 0.045) * L], [0, (0.084 * h + finH) * L, (finZ - 0.042) * L]], dark, L * 0.008));
  return { geo: finish(parts), L };
}

registerWonder('whales', {
  lead: 900, trail: 280,
  create(f, params = {}) {
    const species = params.species || 'humpback';
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 110);
    const count = Math.max(1, Math.round(params.count ?? (species === 'orca' ? 4 : 2)));
    const shape = memo(shapes, `whale|${species}`, () => whaleGeometry(species));
    const L = shape.L;
    const material = lit('whale', { roughness: 0.3, metalness: 0.05 });
    const pod = [];
    for (let i = 0; i < count; i++) {
      const s = f.at + (i - (count - 1) / 2) * L * 2.4 + f.rnd() * 30;
      const d = afloat(f, s, side * (dist + (f.rnd() - 0.5) * 50), Math.min(3, L * 0.18));
      if (d === null) continue;
      const mesh = new THREE.Mesh(shape.geo, material);
      mesh.rotation.order = 'YXZ';
      const splash = particles({ count: 260, map: 'spray', from: (k, r) => [(r() - 0.5) * L * 0.35, 0, (r() - 0.5) * L * 0.5], vel: [0, L * 0.5, 0], spread: [L * 0.22, L * 0.3, L * 0.22], gravity: -9.8, life: 2.4, size: [L * 0.03, L * 0.14], opacity: 0.85, once: true });
      const blow = particles({ count: 70, from: (k, r) => [(r() - 0.5) * 0.4, r() * 0.5, (r() - 0.5) * 0.4], vel: [0, species === 'blue' ? 5.5 : 3.6, 0], spread: [0.7, 1.4, 0.7], drag: 0.9, wind: [0.3, 0, 0], life: 3, size: [0.5, L * 0.22], opacity: 0.55, once: true });
      const foam = new THREE.Mesh(memo(shapes, 'ring', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), memo(materials, `foam${i}`, () => new THREE.MeshBasicMaterial({ map: sprite('puff'), transparent: true, opacity: 0, depthWrite: false })));
      foam.renderOrder = 2;
      f.group.add(mesh, splash.mesh, blow.mesh, foam);
      f.own(splash); f.own(blow);
      pod.push({ mesh, splash, blow, foam, s, d, offset: i * 3.7 + f.rnd() * 2, yaw: (f.rnd() - 0.5) * 0.7 + (side > 0 ? 0 : Math.PI), done: {} });
    }
    let since = null;
    const update = ({ t = 0, night = 0, weather, ds = 0 } = {}) => {
      const seen = presence('whales', { night, weather }) > 0.3;
      if (since === null && ds > -520) since = t;
      const el = since === null ? 0 : t - since;
      const air = airColour(f, night);
      for (const w of pod) {
        const CYCLE = 17;
        const c = (el + w.offset + 3) % CYCLE, turn = Math.floor((el + w.offset + 3) / CYCLE);
        const x = f.roadX(w.s) + w.d, z = -(w.s - f.zero);
        const breach = species !== 'orca' ? turn % 2 === 0 : turn % 3 === 0;
        let y = -L, pitch = 0, roll = 0, along = 0;
        const fx = Math.sin(w.yaw), fz = Math.cos(w.yaw);
        const fire = (key, when, fn) => { if (c >= when && w.done[key] !== turn) { w.done[key] = turn; if (c < when + 1) fn(); } };
        if (breach && c < 4.2) {
          // bursting out, twisting, falling back on its side
          const k = c / 3.4;
          y = -L * 0.55 + Math.sin(Math.min(1.15, k) * Math.PI * 0.87) * L * 0.78;
          pitch = -(1.25 - k * 1.5);
          roll = smooth(0.25, 0.9, k) * 2.2;
          along = (k - 0.5) * L * 0.5;
          fire('out', 0.3, () => { w.splash.at(x - fx * L * 0.25, f.level, z - fz * L * 0.25); w.splash.fire(t); });
          fire('in', 2.9, () => { w.splash.at(x + fx * L * 0.25, f.level, z + fz * L * 0.25); w.splash.fire(t); });
        } else if (c > 6 && c < 13.4) {
          // two breaths at the surface, then the back arches and the flukes lift
          const k = (c - 6) / 7.4;
          const dive = smooth(0.66, 1, k);
          y = -L * 0.12 + Math.sin(Math.min(1, k / 0.18) * Math.PI * 0.5) * L * 0.052 + Math.sin(k * 14) * L * 0.012 - dive * L * 0.02;
          pitch = dive * 0.95;
          y += dive > 0 ? Math.sin(dive * Math.PI) * L * 0.2 - smooth(0.75, 1, dive) * L * 0.55 : 0;
          along = (k - 0.5) * L * 0.9;
          for (const [key, when] of [['b1', 6.7], ['b2', 9.3]]) fire(key, when, () => { w.blow.at(x + fx * (along + L * 0.3), f.level + 0.2, z + fz * (along + L * 0.3)); w.blow.fire(t); });
        }
        w.mesh.visible = seen && y > -L * 0.6;
        w.mesh.position.set(x + fx * along, f.level + y, z + fz * along);
        w.mesh.rotation.set(pitch, w.yaw, roll);
        w.splash.set(t); w.blow.set(t);
        w.splash.uniforms.uColour.value.copy(air); w.blow.uniforms.uColour.value.copy(air);
        w.splash.mesh.visible = w.blow.mesh.visible = seen;
        const stir = w.mesh.visible ? clamp01((y + L * 0.3) / (L * 0.2)) * 0.5 : 0;
        w.foam.visible = stir > 0.02;
        w.foam.position.set(w.mesh.position.x, f.level + 0.08, w.mesh.position.z);
        w.foam.scale.set(L * 0.55, 1, L * 1.2);
        w.foam.rotation.y = w.yaw;
        w.foam.material.opacity = stir;
        w.foam.material.color.copy(air);
      }
    };
    update();
    return { update };
  },
});

function dolphinGeometry(river) {
  const dark = C(river ? '#c98e8a' : '#54606c'), pale = C(river ? '#e8b4a8' : '#cdd0d2');
  const skin = (p) => dark.clone().lerp(pale, smooth(0.02, -0.1, p.y));
  const L = 2.4;
  const st = [[-0.5, 0, 0.006, 0.006], [-0.36, 0, 0.026, 0.038], [-0.18, 0, 0.062, 0.08], [0.02, 0, 0.09, 0.104], [0.2, 0, 0.084, 0.094], [0.32, -0.006, 0.058, 0.066], [0.38, -0.022, 0.03, 0.028], [0.49, -0.028, river ? 0.012 : 0.016, 0.01], [0.5, -0.028, 0.002, 0.002]]
    .map(([z, y, w, h]) => [z * L, y * L, w * L, h * L]);
  const parts = [spine(st, 14, skin)];
  for (const s of [-1, 1]) {
    parts.push(flat([[0, 0, -0.47 * L], [s * 0.1 * L, 0, -0.53 * L], [s * 0.17 * L, 0, -0.6 * L]], [[0, 0, -0.54 * L], [s * 0.09 * L, 0, -0.57 * L], [s * 0.17 * L, 0, -0.605 * L]], dark, 0.012));
    parts.push(flat([[s * 0.07 * L, -0.06 * L, 0.18 * L], [s * 0.16 * L, -0.12 * L, 0.11 * L], [s * 0.21 * L, -0.14 * L, 0.02 * L]], [[s * 0.07 * L, -0.065 * L, 0.09 * L], [s * 0.14 * L, -0.122 * L, 0.06 * L], [s * 0.212 * L, -0.142 * L, 0.015 * L]], dark, 0.014));
  }
  const fin = river ? 0.04 : 0.11;
  parts.push(flat([[0, 0.095 * L, 0.06 * L], [0, (0.095 + fin * 0.7) * L, 0], [0, (0.095 + fin) * L, -0.08 * L]], [[0, 0.09 * L, -0.1 * L], [0, (0.095 + fin * 0.4) * L, -0.075 * L], [0, (0.094 + fin) * L, -0.086 * L]], dark, 0.015));
  return finish(parts);
}

registerWonder('dolphins', {
  lead: 800, trail: 220,
  create(f, params = {}) {
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 45);
    const count = Math.max(1, Math.round(params.count ?? 6));
    const river = params.species === 'river';
    const geo = memo(shapes, `dolphin|${river}`, () => dolphinGeometry(river));
    const material = lit('dolphin', { roughness: 0.25, metalness: 0.08 });
    const home = afloat(f, f.at, side * dist, 1.2);
    const pod = [];
    if (home !== null) for (let i = 0; i < count; i++) {
      const s = f.at + (f.rnd() - 0.5) * 36, d = afloat(f, s, home + (f.rnd() - 0.5) * 16, 1) ?? home;
      const mesh = new THREE.Mesh(geo, material);
      mesh.rotation.order = 'YXZ';
      const splash = particles({ count: 36, map: 'spray', vel: [0, 2.6, 0], spread: [1.1, 1.3, 1.1], gravity: -9.8, life: 0.9, size: [0.2, 0.9], opacity: 0.85, once: true });
      f.group.add(mesh, splash.mesh);
      f.own(splash);
      pod.push({ mesh, splash, s, d, offset: f.rnd() * 3.2, size: 0.85 + f.rnd() * 0.3, done: -1, out: -1 });
    }
    let since = null;
    const update = ({ t = 0, night = 0, weather, ds = 0 } = {}) => {
      const seen = presence('dolphins', { night, weather }) > 0.3;
      if (since === null && ds > -450) since = t;
      const el = since === null ? 0 : t - since;
      const air = airColour(f, night);
      for (const p of pod) {
        const CYCLE = 3.4, c = (el + p.offset) % CYCLE, turn = Math.floor((el + p.offset) / CYCLE);
        // the pod travels alongside the road, forward, at a good pace
        const run = ((ds + 260) * 0.35 + el * 1.5);
        const s = p.s + clamp01((ds + 450) / 900) * 120 - 60 + Math.sin(run * 0.02) * 6 + c * 1.6;
        const jump = c / 1.25;
        const up = jump < 1 ? Math.sin(jump * Math.PI) * 1.7 - 0.45 : -1.4;
        p.mesh.visible = seen && jump < 1;
        const x = f.roadX(s) + p.d, z = -(s - f.zero);
        p.mesh.position.set(x, f.level + up, z);
        p.mesh.rotation.set(-Math.cos(Math.min(1, jump) * Math.PI) * 0.85, Math.PI + f.heading(s), 0);
        p.mesh.scale.setScalar(p.size);
        if (seen && p.out !== turn && jump < 0.2) { p.out = turn; p.splash.at(x, f.level, z + 0.6); p.splash.fire(t); }
        if (seen && p.done !== turn && jump > 0.93 && jump < 1.2) { p.done = turn; p.splash.at(x, f.level, z - 0.4); p.splash.fire(t); }
        p.splash.set(t);
        p.splash.uniforms.uColour.value.copy(air);
        p.splash.mesh.visible = seen;
      }
    };
    update();
    return { update };
  },
});

/* ================================ floating lanterns ================================ */
// each country floats its own: paper flower and box lamps on the Thu Bon, banana-leaf krathong in
// Thailand and Laos, leaf boats with marigolds and a diya on the Ganges, square toro in Japan
function floater(style, v) {
  const parts = [];
  const flame = (y, s = 1) => parts.push(P(new THREE.ConeGeometry(0.035 * s, 0.11 * s, 7).translate(0, y, 0), () => C('#ffd070').multiplyScalar(4)));
  const petals = (n, r, y, lift, colour, w = 0.07) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, dx = Math.cos(a), dz = Math.sin(a), px = -dz * w, pz = dx * w;
      parts.push(P(ribbon([V(dx * r * 0.35 + px * 0.4, y, dz * r * 0.35 + pz * 0.4), V(dx * r * 0.8 + px, y + lift * 0.6, dz * r * 0.8 + pz), V(dx * r * 1.08, y + lift, dz * r * 1.08)],
        [V(dx * r * 0.35 - px * 0.4, y, dz * r * 0.35 - pz * 0.4), V(dx * r * 0.8 - px, y + lift * 0.6, dz * r * 0.8 - pz), V(dx * r * 1.08, y + lift, dz * r * 1.08)]), colour));
    }
  };
  const paper = (hex, k = 2.2) => (p) => C(hex).multiplyScalar(k * (1.15 - clamp01(p.y / 0.4) * 0.55));
  if (style === 'krathong') {
    parts.push(P(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 14).translate(0, 0.035, 0), '#d8cc9a'));
    petals(14, 0.2, 0.06, 0.11, '#2e6a22', 0.05);
    petals(9, 0.15, 0.09, 0.07, ['#e8a020', '#d8305a', '#f0e8f0'][v % 3], 0.045);
    for (const x of [-0.04, 0.04]) parts.push(rod([x, 0.07, 0.02], [x * 1.4, 0.27, 0.02], 0.006, '#b83a2a', 3));
    parts.push(rod([0, 0.07, -0.03], [0, 0.2, -0.03], 0.016, '#f0e0b0', 6));
    flame(0.25);
  } else if (style === 'diya') {
    petals(10, 0.19, 0.01, 0.07, '#4a7a28', 0.08);
    parts.push(P(new THREE.CylinderGeometry(0.17, 0.12, 0.03, 12).translate(0, 0.02, 0), '#5a7a2a'));
    for (let i = 0; i < 11; i++) parts.push(P(new THREE.IcosahedronGeometry(0.034, 0).translate(Math.cos((i / 11) * TAU) * 0.11, 0.055, Math.sin((i / 11) * TAU) * 0.11), i % 4 === v % 4 ? '#d81848' : '#f09010'));
    parts.push(P(new THREE.CylinderGeometry(0.055, 0.035, 0.035, 10).translate(0, 0.055, 0), '#a85a30'));
    flame(0.12);
  } else if (style === 'toro') {
    parts.push(box(0.42, 0.04, 0.42, 0, 0.02, 0, '#7a5a38'));
    parts.push(box(0.27, 0.34, 0.27, 0, 0.22, 0, paper(['#ffe8c0', '#ffe0b0', '#fff0d0'][v % 3], 1.7)));
    for (const x of [-0.138, 0.138]) for (const z of [-0.138, 0.138]) parts.push(rod([x, 0.04, z], [x, 0.41, z], 0.008, '#4a3420', 3));
    parts.push(box(0.29, 0.012, 0.29, 0, 0.39, 0, '#4a3420'));
  } else {
    // Hoi An: little lotus and square lamps of coloured paper
    const hue = ['#ff5a40', '#ffb020', '#ff4a90', '#58c060', '#ffd040'][v % 5];
    if (v % 2) {
      petals(9, 0.17, 0.02, 0.13, paper(hue), 0.065);
      petals(6, 0.11, 0.035, 0.12, paper('#ffd860', 2.4), 0.045);
      parts.push(P(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 9).translate(0, 0.015, 0), '#3a6a30'));
    } else {
      const g = new THREE.CylinderGeometry(0.15, 0.1, 0.16, 4, 1, true).rotateY(Math.PI / 4).translate(0, 0.09, 0);
      parts.push(P(g, paper(hue)), box(0.15, 0.02, 0.15, 0, 0.015, 0, '#b89a62'));
    }
    flame(0.09, 0.9);
  }
  return finish(parts);
}
const FLOAT_STYLE = { th: 'krathong', la: 'krathong', kh: 'krathong', mm: 'krathong', in: 'diya', np: 'diya', lk: 'diya', jp: 'toro', cn: 'lotus', tw: 'lotus', vn: 'lotus' };

registerWonder('floatinglights', {
  lead: 600, trail: 180,
  create(f, params = {}) {
    const style = FLOAT_STYLE[countryOf(f)] || 'lotus';
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 22);
    const count = Math.max(4, Math.round(params.count ?? 90));
    const kinds = style === 'lotus' ? 10 : style === 'toro' ? 3 : 4;
    const material = memo(materials, 'floater', () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const spots = [];
    for (let i = 0; i < count * 3 && spots.length < count; i++) {
      const s = f.at - 50 + f.rnd() * 160;
      const near = afloat(f, s, side * (f.half + 8 + Math.pow(f.rnd(), 1.4) * Math.max(14, dist)), 0.3);
      if (near !== null) spots.push({ s, d: near + (f.rnd() - 0.5) * 3, phase: f.rnd() * TAU, size: 1 + f.rnd() * 0.35, v: spots.length % kinds });
    }
    const meshes = [];
    for (let v = 0; v < kinds; v++) {
      const members = spots.filter((p) => p.v === v);
      if (!members.length) continue;
      const mesh = new THREE.InstancedMesh(memo(shapes, `float|${style}|${v}`, () => floater(style, v)), material, members.length);
      mesh.frustumCulled = false;
      f.group.add(mesh);
      f.own(mesh);
      meshes.push({ mesh, members });
    }
    // the candle's long reflection and halo
    const glow = new THREE.InstancedMesh(memo(shapes, 'ring', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
      memo(materials, 'reflection', () => new THREE.MeshBasicMaterial({ map: sprite('glow'), color: '#ff9a40', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 })), Math.max(1, spots.length));
    glow.frustumCulled = false;
    glow.renderOrder = 2;
    f.group.add(glow);
    f.own(glow);
    const m = new THREE.Object3D();
    const update = ({ t = 0, night = 0, weather, camera } = {}) => {
      const seen = presence('floatinglights', { night, weather });
      glow.visible = seen > 0.05 && spots.length > 0;
      for (const g of meshes) g.mesh.visible = glow.visible;
      if (!glow.visible) return;
      glow.material.opacity = 0.5 * seen;
      let k = 0;
      for (const { mesh, members } of meshes) {
        members.forEach((p, i) => {
          const s = p.s + Math.sin(t * 0.04 + p.phase) * 3;
          const x = f.roadX(s) + p.d + Math.sin(t * 0.09 + p.phase * 2) * 0.6, z = -(s - f.zero);
          m.position.set(x, f.level + Math.sin(t * 1.4 + p.phase) * 0.012, z);
          m.rotation.set(0, p.phase + t * 0.03, 0);
          m.scale.setScalar(p.size * seen);
          m.updateMatrix();
          mesh.setMatrixAt(i, m.matrix);
          const cx = camera ? camera.position.x - x : 0, cz = camera ? camera.position.z - f.group.position.z - z : 1;
          const away = Math.atan2(cx, cz);
          m.position.set(x + Math.sin(away) * 0.7, f.level + 0.03, z + Math.cos(away) * 0.7);
          m.rotation.set(0, away, 0);
          m.scale.set(0.5, 1, 2.1 * (1 + 0.15 * Math.sin(t * 7 + p.phase)));
          m.updateMatrix();
          glow.setMatrixAt(k++, m.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
      glow.count = k;
      glow.instanceMatrix.needsUpdate = true;
    };
    update();
    return { update };
  },
});

/* ================================ lighthouse ================================ */
function rocks(radius, height, seed) {
  const ball = new THREE.IcosahedronGeometry(1, 12);
  ball.deleteAttribute('normal'); ball.deleteAttribute('uv');
  const g = mergeVertices(ball);
  ball.dispose();
  const p = g.attributes.position, q = V();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    const n = noise3(q.x * 2 + seed, q.y * 2, q.z * 2) * 0.55 + noise3(q.x * 5, q.y * 5 + seed, q.z * 5) * 0.25 + noise3(q.x * 11, q.y * 11, q.z * 11) * 0.12
      + Math.abs(noise3(q.x * 3.4, q.y * 1.1, q.z * 3.4) - 0.5) * 0.3;
    q.multiplyScalar(0.62 + n * 0.75);
    p.setXYZ(i, q.x * radius, Math.min(q.y, 0.45) * height * 1.6, q.z * radius);
  }
  g.computeVertexNormals();
  // wet and dark along the water, grass on the flat crown
  cragged(g, (a, m) => (m.y > 0.85 && a.y > height * 0.55 ? 0.5 + noise3(a.x * 0.3, 0, a.z * 0.3) * 0.4 : 0), '#9a8f7e');
  const col = g.attributes.color;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < height * 0.2) col.setXYZ(i, col.getX(i) * 0.4, col.getY(i) * 0.4, col.getZ(i) * 0.4);
  g.computeBoundingSphere();
  return g;
}

function lighthouseGeometry(style) {
  const parts = [];
  const H = style === 'stone' ? 24 : 20;
  const bands = style === 'redwhite';
  const tower = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, r = lerp(2.9, 1.8, Math.pow(t, 0.75));
    tower.push(new THREE.Vector2(r, t * H));
  }
  const paint = (p) => {
    if (style === 'stone') {
      const block = noise3(Math.floor(Math.atan2(p.z, p.x) * 7 + (Math.floor(p.y * 2) % 2) * 0.5), Math.floor(p.y * 2), 3);
      return C('#8e877c').multiplyScalar(0.72 + block * 0.55);
    }
    const stripe = bands && Math.floor(p.y / (H / 5)) % 2 === 1;
    return C(stripe ? '#b02a20' : '#eeebe2').multiplyScalar(0.9 + 0.16 * noise3(p.x * 2, p.y * 0.7, p.z * 2));
  };
  const lathe = new THREE.LatheGeometry(tower, 28);
  parts.push(P(lathe.toNonIndexed(), paint));
  const cyl = (rt, rb, h, y, colour, seg = 20, open = false) => parts.push(P(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open).translate(0, y, 0), colour));
  cyl(2.55, 2.0, 0.6, H + 0.15, '#c8c2b4');
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; parts.push(rod([Math.cos(a) * 2.4, H + 0.45, Math.sin(a) * 2.4], [Math.cos(a) * 2.4, H + 1.5, Math.sin(a) * 2.4], 0.035, '#1e2024', 4)); }
  parts.push(P(new THREE.TorusGeometry(2.4, 0.05, 5, 32).rotateX(Math.PI / 2).translate(0, H + 1.5, 0), '#1e2024'));
  cyl(1.45, 1.45, 0.7, H + 0.8, '#eeebe2');
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; parts.push(rod([Math.cos(a) * 1.4, H + 1.1, Math.sin(a) * 1.4], [Math.cos(a) * 1.4, H + 3.2, Math.sin(a) * 1.4], 0.045, '#1e2024', 4)); }
  cyl(0.2, 1.75, 1.2, H + 3.8, style === 'redwhite' || style === 'white' ? '#a82a20' : '#2a2e34', 24);
  parts.push(P(new THREE.SphereGeometry(0.28, 10, 8).translate(0, H + 4.55, 0), '#2a2e34'), rod([0, H + 4.7, 0], [0, H + 5.6, 0], 0.03, '#2a2e34', 4));
  // door and small windows
  parts.push(box(1.1, 2.1, 0.3, 0, 1.05, 2.78, '#2a3a44'));
  for (const [y, r] of [[6.5, 2.52], [12, 2.23], [17, 2.02]]) parts.push(box(0.5, 0.85, 0.2, 0, y, r, '#202a32'));
  // the keeper's house
  parts.push(box(7, 3, 4.6, 6.4, 1.5, 0, '#e8e3d6'), P(new THREE.CylinderGeometry(2.55, 2.55, 7.4, 3, 1).rotateZ(Math.PI / 2).scale(1, 0.62, 1.12).translate(6.4, 3.75, 0), '#8a3a28'));
  for (const x of [4.2, 6.4, 8.6]) parts.push(box(0.9, 1.1, 0.1, x, 1.7, 2.33, '#26323c'));
  parts.push(box(0.6, 1.4, 0.6, 8.6, 4.6, 0, '#b8b0a0'));
  return { geo: finish(parts), lamp: H + 2.1 };
}

registerWonder('lighthouse', {
  lead: 1400, trail: 250,
  create(f, params = {}) {
    const cc = countryOf(f);
    const style = params.style || (['gb', 'ie', 'fr'].includes(cc) ? 'stone' : ['us', 'ca', 'is', 'au', 'nl', 'de'].includes(cc) ? 'redwhite' : 'white');
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 70);
    const d = side * Math.max(dist, f.half + 24);
    const ground = f.groundY(f.at, d);
    const base = Math.max(ground, f.level + 3);
    const shape = memo(shapes, `lighthouse|${style}`, () => lighthouseGeometry(style));
    const paint = lit('lighthouse', { roughness: 0.7 });
    const at = f.pos(f.at, d, base);
    const tower = new THREE.Mesh(shape.geo, paint);
    tower.position.copy(at);
    tower.rotation.y = f.facing(f.at, side);
    tower.castShadow = tower.receiveShadow = true;
    const crag = new THREE.Mesh(memo(shapes, 'crag', () => rocks(17, base - Math.min(ground, f.level) + 2, 3)), cragMaterial());
    crag.position.set(at.x + side * 3, base - (base - Math.min(ground, f.level) + 2) * 0.66, at.z);
    crag.castShadow = crag.receiveShadow = true;
    f.group.add(crag, tower);
    // lamp and two sweeping beams
    const lamp = new THREE.Mesh(memo(shapes, 'lamp', () => new THREE.CylinderGeometry(1.25, 1.25, 1.8, 16, 1, true)), memo(materials, 'lamp', () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 })));
    lamp.position.copy(at).y += shape.lamp;
    const beamGeo = memo(shapes, 'beam', () => new THREE.CylinderGeometry(0.5, 9, 180, 32, 12, true).rotateX(-Math.PI / 2).translate(0, 0, 90));
    // A shaft of lit air, not a surface: it is brightest where the eye looks through the most of it and thins
    // to nothing at its sides, towards its far end and where it sweeps close by.
    const beamMat = memo(materials, 'beam', () => new THREE.ShaderMaterial({
      uniforms: { uColor: { value: C('#ffe6b0') }, uStrength: { value: 0 } },
      vertexShader: `
        varying vec3 vN, vView; varying float vAlong;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          vN = normalMatrix * normal; vView = -mv.xyz; vAlong = position.z / 180.;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uStrength;
        varying vec3 vN, vView; varying float vAlong;
        void main() {
          float through = abs(dot(normalize(vN), normalize(vView)));
          gl_FragColor = vec4(uColor, uStrength * pow(through, 2.5) * pow(1. - vAlong, 1.6) * smoothstep(20., 80., length(vView)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    const beams = new THREE.Group();
    for (const turn of [0, Math.PI]) { const b = new THREE.Mesh(beamGeo, beamMat); b.rotation.y = turn; beams.add(b); }
    beams.position.copy(lamp.position);
    f.group.add(lamp, beams);
    const update = ({ t = 0, night = 0 } = {}) => {
      const dark = smooth(0.15, 0.6, night);
      beams.visible = dark > 0.02;
      beams.rotation.y = t * 0.55;
      beamMat.uniforms.uStrength.value = 0.16 * dark;
      // a flash when the beam comes round towards us
      const flash = Math.pow(Math.abs(Math.sin(t * 0.55)), 24);
      lamp.material.color.setRGB(0.2, 0.26, 0.28).lerp(C('#ffd880'), dark).multiplyScalar(1 + dark * (1.5 + flash * 5));
    };
    update();
    return { update };
  },
});
