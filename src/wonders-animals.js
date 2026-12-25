// Animals beside the road. Every body is one continuous skin modelled from anatomy in metres (not
// joined-up parts), with a coat drawn in the shader and the neck, legs, tail and ears moving in the
// vertex shader, so a whole herd is one draw call per coat colour.
import * as THREE from 'three';
import {
  V, C, TAU, registerWonder, cache, memo, skinSteps, finishSteps, tube, ribbon, loft, solid, flock, setAt, perInstance, shell,
  mergeGeometries, clamp01, smooth, hash, countryOf,
} from './wonders-core.js';
import { ANIMALS } from './wonders-schedule.js';

/* ---------- colour slots: B body, D points (legs, muzzle, mane), L light parts ---------- */
const B = new THREE.Color(1, 0, 0), D = new THREE.Color(0, 1, 0), L = new THREE.Color(0, 0, 1);
const fixed = (hex) => { const c = C(hex); return new THREE.Color(-c.r - 1e-4, -c.g - 1e-4, -c.b - 1e-4); };
const HORN = fixed('#b9ab8c'), EYE = fixed('#0d0a08'), HOOF = fixed('#2a241e'), IVORY = fixed('#d9d0b8'), ANTLER = fixed('#8a7355');

function dress(geo, colour, rig = [0, 0, 0, 0]) {
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), w = new Float32Array(p.count * 4), q = V();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    const c = typeof colour === 'function' ? colour(q) : colour;
    col.set([c.r, c.g, c.b], i * 3);
    w.set(typeof rig === 'function' ? rig(q) : rig, i * 4);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('rig', new THREE.BufferAttribute(w, 4));
  if (!geo.index) geo.setIndex([...Array(p.count).keys()]);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'color', 'rig'].includes(n)) geo.deleteAttribute(n);
  return geo;
}
const curveThrough = (pts, n) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p))).getPoints(n);
const taper = (n, r0, r1) => Array.from({ length: n + 1 }, (_, i) => r0 + ((r1 - r0) * i) / n);

// a horn, antler tine, tusk, tail or ear: a tube along a few points
function limb(pts, r0, r1, colour, rig, { sides = 6, n = 8, sx = 1, sz = 1 } = {}) {
  return dress(tube(curveThrough(pts, n), taper(n, r0, r1), { sides, sx, sz }), colour, rig);
}
// a leaf-shaped ear cupped forwards
function ear(base, tip, width, colour, rig) {
  const a = V(...base), b = V(...tip), n = 5;
  // turned a little outwards, so the flat of the ear shows from the side as well as the front
  const dir = V().subVectors(b, a), across = V(1, 0, -0.55 * (Math.sign(base[0]) || 1)).normalize();
  across.addScaledVector(dir, -across.dot(dir) / dir.lengthSq()).normalize();
  const rails = [[], [], []];
  for (let i = 0; i <= n; i++) {
    const t = i / n, mid = a.clone().addScaledVector(dir, t), w = width * Math.sin(Math.PI * (0.16 + t * 0.84)) * 0.5;
    rails[0].push(mid.clone().addScaledVector(across, w));
    rails[1].push(mid.clone().add(V(0, 0, -width * 0.22 * (1 - t))));
    rails[2].push(mid.clone().addScaledVector(across, -w));
  }
  return mergeGeometries([ribbon(rails[0], rails[1], { thickness: 0.008 }), ribbon(rails[1], rails[2], { thickness: 0.008 })].map((g) => dress(g, colour, rig)));
}
function eyes(out, x, y, z, r, rig) {
  for (const s of [-1, 1]) out.push(dress(new THREE.IcosahedronGeometry(r, 1).translate(s * x, y, z), EYE, rig));
}
// locks of hair hanging from a line (manes, tail tassels, shaggy skirts)
function locks(out, along, { count = 24, length = 0.25, width = 0.05, side = 1, fall = [0.1, -1, -0.1], colour = D, rig = () => [0, 0, 0, 0], seed = 3 } = {}) {
  const pts = curveThrough(along, count);
  const d = V(...fall).normalize();
  for (let i = 0; i < count; i++) {
    const k = hash(seed + i * 7.7), p = pts[i], len = length * (0.65 + 0.7 * k);
    const s = side === 0 ? (i % 2 ? 1 : -1) : side;
    const w = V(0, 0, 1).multiplyScalar(width);
    const mid = p.clone().addScaledVector(d, len * 0.5).add(V(s * (0.035 + 0.03 * k), 0, 0));
    const tip = p.clone().addScaledVector(d, len).add(V(s * 0.02, 0, (hash(seed + i) - 0.5) * 0.06));
    const g = ribbon([p.clone().add(w), mid.clone().add(w.clone().multiplyScalar(0.7)), tip.clone().add(w.clone().multiplyScalar(0.12))],
      [p.clone().sub(w), mid.clone().sub(w.clone().multiplyScalar(0.7)), tip.clone().sub(w.clone().multiplyScalar(0.12))]);
    out.push(dress(g, colour, rig));
  }
}

/* ---------- legs: the muscled top is part of the skin, the shank and hoof are turned ---------- */
// front/hind: [[y, z, radius], ...] from hip/shoulder to the ground
function legs(prims, extras, { x, front, hind, skinned = 2, colour = [B, B, D], hoof = HOOF, hoofR = 1.45, xh = x }) {
  const hips = [];
  [front, front, hind, hind].forEach((joints, i) => {
    const id = i + 1, side = i % 2 ? 1 : -1, px = side * (i < 2 ? x : xh);
    const [hy] = joints[0], [ky] = joints[1];
    const weight = (y) => clamp01((hy - y) / Math.max(0.05, hy - ky));
    hips.push(V(px, joints[0][0], joints[0][1]));
    for (let j = 0; j < skinned; j++) {
      const [y0, z0, r0] = joints[j], [y1, z1, r1] = joints[j + 1];
      prims.push({ a: [px, y0, z0], b: [px, y1, z1], r: [r0, r1], sx: j ? 0.9 : 0.72, k: 0.07, c: j ? colour[1] : colour[0],
        rig: [[0, id, j ? weight(y0) : 0, 0], [0, id, weight(y1), 0]] });
    }
    // shank: from just inside the skin down to the fetlock
    const rest = joints.slice(skinned);
    const [ty, tz, tr] = rest[0], [by, bz] = rest[1];
    const pts = [[px, ty + (ty - by) * 0.18, tz - (bz - tz) * 0.18], ...rest.map(([y, z]) => [px, y, z])];
    const radii = [tr * 0.92, ...rest.map(([, , r]) => r)];
    const n = pts.length - 1, fine = [], fr = [];
    for (let j = 0; j < n; j++) {
      for (let s = 0; s < 3; s++) {
        const t = s / 3;
        fine.push(V(...pts[j]).lerp(V(...pts[j + 1]), t));
        // joints swell a little
        fr.push((radii[j] + (radii[j + 1] - radii[j]) * t) * (s === 0 && j > 0 ? 1.13 : s === 1 ? 0.93 : 1));
      }
    }
    fine.push(V(...pts[n])); fr.push(radii[n]);
    extras.push(dress(tube(fine, fr, { sides: 7, sx: 0.9, capStart: false }), (q) => (q.y > ty * 0.72 ? colour[1] : colour[2]), (q) => [0, id, weight(q.y), 0]));
    const [fy, fz, rr] = rest[rest.length - 1];
    extras.push(dress(tube([V(px, fy + 0.01, fz), V(px, Math.max(0.005, fy - rr * 0.6), fz + rr * 0.35), V(px, 0, fz + rr * 0.6)],
      [rr * 1.02, rr * 1.22, rr * hoofR], { sides: 8 }), hoof, [0, id, 1, 0]));
  });
  return hips;
}
// neck weight for things along the neck: 0 at its base, 1 from the poll on
const neckW = (base, top) => {
  const a = V(...base), ab = V(...top).sub(a), l2 = ab.lengthSq(), q = V();
  return (p) => [clamp01(q.copy(p).sub(a).dot(ab) / l2), 0, 0, 0];
};
const HEAD = [1, 0, 0, 0];

/* ---------- the animals ---------- */
const SPECIES = {};

SPECIES.cow = (o = {}) => {
  const prims = [], extras = [], zebu = o.zebu, highland = o.highland;
  const neck = [0, 1.12, 0.55], poll = [0, 1.36, 1.12];
  const n0 = [0, 0, 0, 0], n1 = [0.55, 0, 0, 0];
  prims.push(
    { a: [0, 1.01, -0.52], b: [0, 0.99, 0.34], r: [0.39, 0.38], sx: 0.84, k: 0.1, c: B },
    { a: [0, 1.17, -0.78], b: [0, 1.19, -0.45], r: [0.25, 0.3], sx: 0.92, k: 0.12, c: B },
    { a: [0, 1.01, 0.4], b: [0, 1.12, 0.58], r: [0.34, 0.25], sx: 0.8, k: 0.12, c: B },
    { a: [0, 1.33, -0.2], b: [0, 1.31, 0.42], r: [0.09, 0.13], k: 0.1, c: B },
    { a: [0.19, 1.3, -0.66], r: [0.085], k: 0.08, c: B }, { a: [-0.19, 1.3, -0.66], r: [0.085], k: 0.08, c: B },
    { a: [0, 0.74, 0.58], b: [0, 0.9, 0.72], r: [0.14, 0.12], sx: 0.6, k: 0.1, c: B },
    { a: [0, 1.14, 0.66], b: [0, 1.29, 1.02], r: [0.26, 0.17], sx: 0.68, k: 0.09, c: B, rig: [n0, [0.9, 0, 0, 0]] },
    { a: [0, 0.94, 0.72], b: [0, 1.17, 1.05], r: [0.09, 0.065], sx: 0.45, k: 0.07, c: zebu ? L : B, rig: [n0, n1] },
    { a: [0, 1.38, 1.11], b: [0, 1.28, 1.24], r: [0.178, 0.16], sx: 1.04, k: 0.05, c: B, rig: [HEAD, HEAD] },
    { a: [0.09, 1.36, 1.14], r: [0.085], k: 0.05, c: B, rig: [HEAD, HEAD] }, { a: [-0.09, 1.36, 1.14], r: [0.085], k: 0.05, c: B, rig: [HEAD, HEAD] },
    { a: [0, 1.29, 1.23], b: [0, 1.07, 1.45], r: [0.155, 0.125], sx: 0.98, k: 0.045, c: o.blaze ? L : B, rig: [HEAD, HEAD] },
    { a: [0.058, 1.04, 1.47], r: [0.082], k: 0.035, c: L, rig: [HEAD, HEAD] }, { a: [-0.058, 1.04, 1.47], r: [0.082], k: 0.035, c: L, rig: [HEAD, HEAD] },
    { a: [0, 1.0, 1.4], r: [0.088], k: 0.04, c: L, rig: [HEAD, HEAD] },
  );
  if (zebu) prims.push({ a: [0, 1.38, 0.34], b: [0, 1.56, 0.2], r: [0.2, 0.09], sx: 0.62, k: 0.14, c: B });
  if (!zebu && !highland && !o.bull) prims.push({ a: [0, 0.66, -0.46], b: [0, 0.64, -0.34], r: [0.17, 0.15], k: 0.08, c: L });
  if (highland) {
    prims.push({ a: [0, 1.04, -0.4], b: [0, 1.02, 0.4], r: [0.44, 0.45], sx: 0.9, k: 0.1, c: B });
    locks(extras, [[0.34, 1.12, -0.8], [0.37, 1.1, 0], [0.3, 1.16, 0.55]], { count: 46, length: 0.55, width: 0.045, side: 1, colour: B });
    locks(extras, [[-0.34, 1.12, -0.8], [-0.37, 1.1, 0], [-0.3, 1.16, 0.55]], { count: 46, length: 0.55, width: 0.045, side: -1, colour: B, seed: 9 });
    locks(extras, [[-0.13, 1.45, 1.22], [0, 1.5, 1.24], [0.13, 1.45, 1.22]], { count: 16, length: 0.2, width: 0.02, side: 0, fall: [0, -1, 0.5], colour: B, rig: () => HEAD });
  }
  const hips = legs(prims, extras, {
    x: 0.2, xh: 0.21,
    front: [[1.02, 0.46, 0.17], [0.66, 0.47, 0.095], [0.34, 0.49, 0.06], [0.11, 0.5, 0.047]],
    hind: [[1.12, -0.62, 0.21], [0.72, -0.47, 0.11], [0.52, -0.74, 0.062], [0.11, -0.66, 0.048]],
    colour: [B, B, o.stockings ? L : B], hoofR: 1.5,
  });
  extras.push(limb([[0, 1.36, -0.98], [0, 1.2, -1.1], [0, 0.85, -1.09], [0, 0.5, -1.05]], 0.05, 0.018, B, (q) => [0, 0, 0, clamp01((1.3 - q.y) / 0.7)]));
  locks(extras, [[-0.04, 0.54, -1.05], [0.04, 0.54, -1.05]], { count: 9, length: 0.3, width: 0.022, side: 0, colour: D, rig: () => [0, 0, 0, 1] });
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.13, 1.41, 1.08], [s * (zebu ? 0.44 : 0.42), zebu ? 1.25 : 1.37, 1.04], 0.17, B, HEAD));
    if (highland) extras.push(limb([[s * 0.1, 1.45, 1.12], [s * 0.34, 1.46, 1.12], [s * 0.52, 1.55, 1.16], [s * 0.6, 1.72, 1.2]], 0.04, 0.006, HORN, HEAD));
    else if (zebu) extras.push(limb([[s * 0.09, 1.47, 1.1], [s * 0.18, 1.62, 1.06], [s * 0.17, 1.8, 1.0]], 0.035, 0.008, HORN, HEAD));
    else if (o.horns) extras.push(limb([[s * 0.1, 1.46, 1.1], [s * 0.2, 1.5, 1.12], [s * 0.23, 1.58, 1.16]], 0.028, 0.008, HORN, HEAD));
  }
  eyes(extras, 0.152, 1.31, 1.25, 0.026, HEAD);
  return { prims, extras, hips, neck: V(...neck), tail: V(0, 1.34, -0.98), graze: 1.18, coat: o.coat || 'hair', cell: 0.047, poll, height: 1.45 };
};

SPECIES.horse = (o = {}) => {
  const prims = [], extras = [], zebra = o.zebra;
  const neck = [0, 1.28, 0.52];
  const w1 = [0.92, 0, 0, 0];
  prims.push(
    { a: [0, 1.17, -0.42], b: [0, 1.15, 0.3], r: [0.305, 0.3], sx: 0.86, k: 0.12, c: B },
    { a: [0, 1.13, -0.15], b: [0, 1.12, 0.1], r: [0.33, 0.32], sx: 0.9, k: 0.14, c: B },
    { a: [0, 1.29, -0.66], b: [0, 1.25, -0.42], r: [0.27, 0.31], sx: 0.95, k: 0.1, c: B },
    { a: [0, 1.19, 0.4], b: [0, 1.24, 0.55], r: [0.31, 0.24], sx: 0.8, k: 0.1, c: B },
    { a: [0, 1.46, 0.3], b: [0, 1.4, 0.52], r: [0.09, 0.13], sx: 0.8, k: 0.12, c: B },
    { a: [0, 1.3, 0.62], b: [0, 1.6, 0.86], r: [0.225, 0.155], sx: 0.56, k: 0.1, c: B, rig: [[0, 0, 0, 0], [0.55, 0, 0, 0]] },
    { a: [0, 1.6, 0.86], b: [0, 1.85, 1.03], r: [0.155, 0.105], sx: 0.62, k: 0.08, c: B, rig: [[0.55, 0, 0, 0], w1] },
    { a: [0, 1.84, 1.07], b: [0, 1.72, 1.15], r: [0.115, 0.118], sx: 0.9, k: 0.05, c: B, rig: [HEAD, HEAD] },
    { a: [0, 1.75, 1.16], b: [0, 1.5, 1.37], r: [0.088, 0.06], sx: 0.85, k: 0.04, c: o.blaze ? L : B, rig: [HEAD, HEAD] },
    { a: [0, 1.5, 1.37], b: [0, 1.45, 1.4], r: [0.064, 0.056], sx: 1.05, k: 0.03, c: zebra ? D : o.blaze ? L : D, rig: [HEAD, HEAD] },
  );
  const hips = legs(prims, extras, {
    x: 0.165, xh: 0.175,
    front: [[1.17, 0.47, 0.155], [0.78, 0.5, 0.082], [0.5, 0.515, 0.048], [0.17, 0.52, 0.034], [0.085, 0.555, 0.045]],
    hind: [[1.26, -0.55, 0.22], [0.9, -0.45, 0.115], [0.6, -0.72, 0.062], [0.18, -0.65, 0.037], [0.085, -0.6, 0.046]],
    colour: [B, B, o.points === false ? B : D], hoofR: 1.45,
  });
  const along = neckW([0, 1.3, 0.6], [0, 1.82, 1.02]);
  if (zebra) locks(extras, [[0, 1.52, 0.42], [0, 1.78, 0.72], [0, 1.99, 1.02]], { count: 46, length: 0.13, width: 0.012, side: 0, fall: [0, 0.75, -0.55], colour: D, rig: along });
  else {
    locks(extras, [[0.02, 1.53, 0.42], [0.02, 1.77, 0.73], [0.02, 1.97, 1.0]], { count: 44, length: o.shaggy ? 0.42 : 0.27, width: 0.024, side: 1, fall: [0.12, -1, -0.45], colour: D, rig: along });
    locks(extras, [[-0.02, 1.96, 1.08], [0.02, 1.95, 1.12]], { count: 9, length: 0.17, width: 0.015, side: 0, fall: [0, -0.7, 0.7], colour: D, rig: () => HEAD });
  }
  // tail: a short dock and long hair
  const tw = (q) => [0, 0, 0, clamp01((1.45 - q.y) / 0.75)];
  extras.push(limb([[0, 1.42, -0.86], [0, 1.36, -1.0], [0, 1.18, -1.06]], 0.06, 0.04, zebra ? B : D, tw));
  locks(extras, [[0, 1.42, -0.9], [0, 1.34, -1.04], [0, 1.15, -1.08]], { count: zebra ? 14 : 40, length: zebra ? 0.34 : 0.72, width: 0.022, side: 0, fall: [0, -1, -0.1], colour: D, rig: tw, seed: 11 });
  for (const s of [-1, 1]) extras.push(ear([s * 0.072, 1.9, 1.02], [s * 0.11, 2.08, 1.01], zebra ? 0.1 : 0.075, B, HEAD));
  eyes(extras, 0.092, 1.77, 1.2, 0.022, HEAD);
  return { prims, extras, hips, neck: V(...neck), tail: V(0, 1.42, -0.88), graze: 1.3, coat: o.coat || 'hair', cell: 0.043, height: 1.6 };
};

SPECIES.sheep = (o = {}) => {
  const prims = [], extras = [];
  const neck = [0, 0.68, 0.26];
  prims.push(
    { a: [0, 0.66, -0.28], b: [0, 0.66, 0.2], r: [0.29, 0.28], sx: 0.92, k: 0.08, c: B },
    { a: [0, 0.7, -0.36], r: [0.23], k: 0.08, c: B },
    { a: [0, 0.68, 0.27], r: [0.22], k: 0.08, c: B },
    { a: [0, 0.72, 0.3], b: [0, 0.9, 0.5], r: [0.17, 0.1], sx: 0.8, k: 0.07, c: B, rig: [[0.1, 0, 0, 0], [0.9, 0, 0, 0]] },
    { a: [0, 0.95, 0.53], b: [0, 0.92, 0.58], r: [0.095, 0.092], k: 0.035, c: D, rig: [HEAD, HEAD] },
    { a: [0, 0.93, 0.58], b: [0, 0.82, 0.74], r: [0.078, 0.047], sx: 0.9, k: 0.03, c: D, rig: [HEAD, HEAD] },
  );
  // the fleece is lumpy
  for (let i = 0; i < 26; i++) {
    const u = hash(i * 3.1) * TAU, v = hash(i * 5.7) * 2 - 1, z = v * 0.34 - 0.04;
    prims.push({ a: [Math.cos(u) * 0.2, 0.67 + Math.sin(u) * 0.21, z], r: [0.085 + 0.03 * hash(i)], k: 0.05, c: B });
  }
  const hips = legs(prims, extras, {
    x: 0.13, xh: 0.14, skinned: 1, hoofR: 1.35,
    front: [[0.62, 0.24, 0.11], [0.32, 0.25, 0.043], [0.15, 0.26, 0.03], [0.05, 0.27, 0.03]],
    hind: [[0.66, -0.34, 0.14], [0.34, -0.3, 0.048], [0.2, -0.38, 0.032], [0.05, -0.34, 0.03]],
    colour: [B, D, D],
  });
  extras.push(limb([[0, 0.78, -0.55], [0, 0.66, -0.62], [0, 0.5, -0.6]], 0.075, 0.04, B, (q) => [0, 0, 0, clamp01((0.8 - q.y) / 0.3)]));
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.075, 0.97, 0.53], [s * 0.21, 0.93, 0.5], 0.07, D, HEAD));
    if (o.horns) extras.push(limb([[s * 0.05, 1.02, 0.55], [s * 0.13, 1.06, 0.47], [s * 0.17, 0.98, 0.41], [s * 0.19, 0.9, 0.49]], 0.03, 0.008, HORN, HEAD));
  }
  eyes(extras, 0.072, 0.93, 0.63, 0.014, HEAD);
  return { prims, extras, hips, neck: V(...neck), tail: V(0, 0.78, -0.55), graze: 1.25, coat: 'wool', cell: 0.032, height: 0.95 };
};

SPECIES.goat = () => {
  const prims = [], extras = [];
  prims.push(
    { a: [0, 0.64, -0.28], b: [0, 0.63, 0.2], r: [0.2, 0.21], sx: 0.82, k: 0.08, c: B },
    { a: [0, 0.68, -0.36], r: [0.17], k: 0.08, c: B },
    { a: [0, 0.67, 0.28], b: [0, 0.72, 0.36], r: [0.18, 0.12], sx: 0.8, k: 0.08, c: B },
    { a: [0, 0.72, 0.32], b: [0, 0.98, 0.54], r: [0.12, 0.07], sx: 0.72, k: 0.06, c: B, rig: [[0.1, 0, 0, 0], [0.9, 0, 0, 0]] },
    { a: [0, 1.01, 0.56], r: [0.075], k: 0.03, c: B, rig: [HEAD, HEAD] },
    { a: [0, 1.0, 0.6], b: [0, 0.89, 0.76], r: [0.058, 0.035], k: 0.025, c: D, rig: [HEAD, HEAD] },
  );
  const hips = legs(prims, extras, {
    x: 0.11, xh: 0.12, skinned: 1, hoofR: 1.35,
    front: [[0.62, 0.24, 0.1], [0.34, 0.25, 0.037], [0.16, 0.26, 0.026], [0.05, 0.27, 0.027]],
    hind: [[0.68, -0.33, 0.12], [0.38, -0.27, 0.042], [0.23, -0.38, 0.03], [0.05, -0.33, 0.028]],
    colour: [B, B, D],
  });
  extras.push(limb([[0, 0.78, -0.5], [0, 0.86, -0.56], [0, 0.93, -0.55]], 0.04, 0.012, B, [0, 0, 0, 0.7]));
  locks(extras, [[0, 0.91, 0.66], [0, 0.89, 0.71]], { count: 8, length: 0.16, width: 0.009, side: 0, fall: [0, -1, 0], colour: D, rig: () => HEAD });
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.06, 1.02, 0.55], [s * 0.19, 0.95, 0.53], 0.06, D, HEAD));
    extras.push(limb([[s * 0.035, 1.07, 0.56], [s * 0.07, 1.2, 0.51], [s * 0.11, 1.26, 0.42], [s * 0.15, 1.27, 0.33]], 0.024, 0.005, HORN, HEAD));
  }
  eyes(extras, 0.056, 1.0, 0.64, 0.012, HEAD);
  return { prims, extras, hips, neck: V(0, 0.7, 0.26), tail: V(0, 0.78, -0.5), graze: 1.2, coat: 'hair', cell: 0.028, height: 1.0 };
};

SPECIES.deer = (o = {}) => {
  const prims = [], extras = [], rein = o.reindeer;
  const neck = [0, 0.98, 0.34];
  prims.push(
    { a: [0, 0.94, -0.34], b: [0, 0.92, 0.24], r: [0.23, 0.235], sx: 0.8, k: 0.1, c: B },
    { a: [0, 1.0, -0.45], b: [0, 1.0, -0.3], r: [0.2, 0.23], sx: 0.9, k: 0.09, c: B },
    { a: [0, 0.99, -0.62], r: [0.13], sx: 1.1, k: 0.07, c: L },
    { a: [0, 0.97, 0.3], b: [0, 1.04, 0.42], r: [0.22, 0.15], sx: 0.76, k: 0.09, c: B },
    { a: [0, 1.04, 0.4], b: [0, rein ? 1.28 : 1.45, rein ? 0.78 : 0.66], r: [0.15, 0.08], sx: 0.62, k: 0.07, c: rein ? L : B, rig: [[0, 0, 0, 0], [0.9, 0, 0, 0]] },
  );
  const hz = rein ? 0.84 : 0.72, hy = rein ? 1.32 : 1.52;
  prims.push(
    { a: [0, hy, hz], r: [0.085], sx: 0.95, k: 0.04, c: B, rig: [HEAD, HEAD] },
    { a: [0, hy - 0.02, hz + 0.05], b: [0, hy - 0.16, hz + 0.24], r: [0.062, 0.037], sx: 0.9, k: 0.03, c: rein ? D : B, rig: [HEAD, HEAD] },
    { a: [0, hy - 0.165, hz + 0.255], r: [0.033], k: 0.02, c: D, rig: [HEAD, HEAD] },
  );
  const hips = legs(prims, extras, {
    x: 0.12, xh: 0.13, skinned: 2, hoofR: rein ? 1.8 : 1.3,
    front: [[0.94, 0.32, 0.11], [0.64, 0.34, 0.055], [0.43, 0.35, 0.03], [0.15, 0.355, 0.022], [0.06, 0.375, 0.028]],
    hind: [[1.0, -0.4, 0.15], [0.74, -0.3, 0.085], [0.52, -0.52, 0.04], [0.16, -0.46, 0.024], [0.06, -0.43, 0.029]],
    colour: [B, B, D],
  });
  extras.push(limb([[0, 1.06, -0.62], [0, 0.98, -0.68], [0, 0.9, -0.67]], 0.04, 0.012, L, [0, 0, 0, 0.5]));
  if (rein) locks(extras, [[0, 1.0, 0.56], [0, 1.14, 0.74], [0, 1.2, 0.84]], { count: 22, length: 0.18, width: 0.014, side: 0, fall: [0, -1, 0.1], colour: L, rig: neckW([0, 1.0, 0.4], [0, 1.3, 0.8]) });
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.065, hy + 0.05, hz - 0.03], [s * 0.19, hy + 0.17, hz - 0.08], 0.085, B, HEAD));
    if (o.antlers) {
      const x = (v) => s * v, y = (v) => hy + v, z = (v) => hz + v;
      const beam = rein
        ? [[x(0.04), y(0.07), z(-0.02)], [x(0.2), y(0.33), z(-0.22)], [x(0.3), y(0.62), z(-0.1)], [x(0.25), y(0.78), z(0.14)]]
        : [[x(0.04), y(0.07), z(-0.01)], [x(0.19), y(0.3), z(-0.14)], [x(0.32), y(0.55), z(-0.16)], [x(0.27), y(0.82), z(-0.02)]];
      extras.push(limb(beam, 0.027, 0.008, HORN, HEAD, { sides: 5, n: 10 }));
      const tine = (from, to) => extras.push(limb([from, [(from[0] + to[0]) / 2 + s * 0.02, (from[1] + to[1]) / 2 + 0.03, (from[2] + to[2]) / 2], to], 0.017, 0.004, HORN, HEAD, { sides: 4, n: 4 }));
      tine([x(0.07), y(0.12), z(-0.02)], [x(0.13), y(0.19), z(0.2)]);
      tine([x(0.19), y(0.3), z(-0.14)], [x(0.28), y(0.4), z(0.09)]);
      tine([x(0.29), y(0.48), z(-0.16)], [x(0.43), y(0.66), z(-0.1)]);
      tine([x(0.3), y(0.66), z(rein ? 0.0 : -0.11)], [x(0.3), y(0.78), z(rein ? 0.22 : -0.3)]);
      if (rein && s > 0) tine([x(0.06), y(0.12), z(0.02)], [x(0.02), y(0.2), z(0.34)]);
    }
  }
  eyes(extras, 0.072, hy + 0.01, hz + 0.07, 0.015, HEAD);
  return { prims, extras, hips, neck: V(...neck), tail: V(0, 1.06, -0.62), graze: 1.42, coat: o.coat || 'hair', cell: 0.031, height: 1.55 };
};

SPECIES.moose = (o = {}) => {
  const prims = [], extras = [];
  const neck = [0, 1.66, 0.6];
  prims.push(
    { a: [0, 1.5, -0.55], b: [0, 1.56, 0.3], r: [0.36, 0.4], sx: 0.8, k: 0.12, c: B },
    { a: [0, 1.52, -0.72], r: [0.33], sx: 0.9, k: 0.1, c: B },
    { a: [0, 1.82, 0.36], b: [0, 1.72, 0.55], r: [0.28, 0.2], sx: 0.72, k: 0.16, c: B },
    { a: [0, 1.6, 0.62], b: [0, 1.78, 1.16], r: [0.25, 0.14], sx: 0.66, k: 0.09, c: B, rig: [[0, 0, 0, 0], [0.9, 0, 0, 0]] },
    { a: [0, 1.82, 1.2], r: [0.15], sx: 0.9, k: 0.05, c: B, rig: [HEAD, HEAD] },
    { a: [0, 1.8, 1.26], b: [0, 1.42, 1.56], r: [0.1, 0.115], sx: 0.85, k: 0.06, c: D, rig: [HEAD, HEAD] },
    { a: [0, 1.44, 1.56], b: [0, 1.36, 1.58], r: [0.11, 0.085], sx: 1.05, k: 0.04, c: D, rig: [HEAD, HEAD] },
    { a: [0, 1.56, 1.1], b: [0, 1.3, 1.16], r: [0.07, 0.035], sx: 0.6, k: 0.05, c: D, rig: [HEAD, HEAD] },
  );
  const hips = legs(prims, extras, {
    x: 0.18, xh: 0.19, skinned: 2,
    front: [[1.5, 0.42, 0.19], [1.0, 0.46, 0.085], [0.66, 0.47, 0.05], [0.24, 0.48, 0.038], [0.09, 0.52, 0.05]],
    hind: [[1.56, -0.6, 0.24], [1.12, -0.46, 0.12], [0.78, -0.76, 0.064], [0.25, -0.7, 0.042], [0.09, -0.65, 0.052]],
    colour: [B, B, L], hoofR: 1.5,
  });
  extras.push(limb([[0, 1.66, -1.02], [0, 1.54, -1.07], [0, 1.46, -1.05]], 0.05, 0.02, B, [0, 0, 0, 0.4]));
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.11, 1.92, 1.14], [s * 0.27, 2.1, 1.08], 0.11, B, HEAD));
    if (o.antlers) {
      // the broad palm with its points
      const inner = [[0.1, 1.95, 1.2], [0.3, 2.04, 1.14], [0.45, 2.1, 0.96], [0.56, 2.2, 0.8]].map(([x, y, z]) => V(s * x, y, z));
      const outer = [[0.13, 1.94, 1.25], [0.55, 2.1, 1.36], [0.82, 2.26, 1.16], [0.66, 2.3, 0.84]].map(([x, y, z]) => V(s * x, y, z));
      const rim = (pts) => new THREE.CatmullRomCurve3(pts).getPoints(12);
      extras.push(dress(ribbon(rim(inner), rim(outer), { thickness: 0.03 }), ANTLER, HEAD));
      extras.push(limb([[s * 0.06, 1.9, 1.17], [s * 0.18, 1.99, 1.2], [s * 0.34, 2.07, 1.2]], 0.065, 0.05, ANTLER, HEAD));
      for (let i = 0; i < 6; i++) {
        const t = i / 5, from = V().lerpVectors(outer[1], outer[2], Math.min(1, t * 1.6));
        if (t > 0.6) from.lerpVectors(outer[2], outer[3], (t - 0.6) / 0.4);
        extras.push(limb([[from.x, from.y, from.z], [from.x + s * 0.06, from.y + 0.09, from.z + 0.02], [from.x + s * 0.09, from.y + 0.2, from.z]], 0.032, 0.006, ANTLER, HEAD, { sides: 4, n: 4 }));
      }
    }
  }
  eyes(extras, 0.13, 1.82, 1.28, 0.02, HEAD);
  return { prims, extras, hips, neck: V(...neck), tail: V(0, 1.66, -1.02), graze: 0.75, coat: 'hair', cell: 0.05, height: 2.3 };
};

SPECIES.elephant = (o = {}) => {
  const prims = [], extras = [], asian = o.asian;
  const neck = [0, 2.25, 1.0];
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 1.98, -0.75], b: [0, 2.02, 0.55], r: [0.93, 0.96], sx: 0.8, k: 0.22, c: B },
    { a: [0, 2.0, -1.15], r: [0.76], sx: 0.88, k: 0.2, c: B },
    { a: [0, asian ? 2.55 : 2.62, asian ? -0.35 : 0.55], r: [asian ? 0.52 : 0.46], sx: 0.75, k: 0.3, c: B },
    { a: [0, 2.3, 0.9], b: [0, 2.55, 1.55], r: [0.6, 0.45], sx: 0.8, k: 0.2, c: B, rig: [[0, 0, 0, 0], [0.8, 0, 0, 0]] },
    { a: [0, 2.6, 1.72], b: [0, 2.35, 1.9], r: [0.48, 0.38], sx: 0.9, k: 0.14, c: B, rig: [t1, t1] },
  );
  if (asian) prims.push({ a: [0.19, 2.98, 1.66], r: [0.22], k: 0.1, c: B, rig: [t1, t1] }, { a: [-0.19, 2.98, 1.66], r: [0.22], k: 0.1, c: B, rig: [t1, t1] });
  const trunk = [[0, 2.45, 2.05, 0.27], [0, 1.95, 2.33, 0.2], [0, 1.45, 2.42, 0.15], [0, 0.95, 2.42, 0.115], [0, 0.55, 2.46, 0.09], [0, 0.35, 2.66, 0.07], [0, 0.45, 2.82, 0.055]];
  for (let i = 0; i < trunk.length - 1; i++) {
    const [ax, ay, az, ar] = trunk[i], [bx, by, bz, br] = trunk[i + 1];
    prims.push({ a: [ax, ay, az], b: [bx, by, bz], r: [ar, br], k: 0.07, c: B, rig: [t1, t1] });
  }
  const hips = legs(prims, extras, {
    x: 0.48, xh: 0.47, skinned: 2, hoofR: 1.08, hoof: fixed('#6d665c'),
    front: [[2.0, 0.6, 0.44], [1.2, 0.68, 0.27], [0.75, 0.7, 0.21], [0.25, 0.71, 0.205], [0.1, 0.72, 0.22]],
    hind: [[2.0, -1.05, 0.52], [1.2, -0.9, 0.3], [0.75, -1.05, 0.22], [0.25, -1.04, 0.21], [0.1, -1.03, 0.225]],
    colour: [B, B, B],
  });
  extras.push(limb([[0, 2.35, -1.86], [0, 1.9, -2.02], [0, 1.25, -2.0], [0, 0.95, -1.97]], 0.09, 0.03, B, (q) => [0, 0, 0, clamp01((2.3 - q.y) / 1.2)]));
  locks(extras, [[-0.02, 1.0, -1.97], [0.02, 1.0, -1.97]], { count: 8, length: 0.3, width: 0.018, side: 0, colour: EYE, rig: () => [0, 0, 0, 1] });
  // ears: the African elephant's are huge and shaped like its continent, the Asian's small and folded
  for (const s of [-1, 1]) {
    const shape = asian
      ? [[0.38, 2.95, 1.62], [0.68, 3.02, 1.42], [0.86, 2.75, 1.3], [0.82, 2.35, 1.34], [0.6, 2.05, 1.46], [0.44, 2.2, 1.56]]
      : [[0.36, 3.05, 1.68], [0.8, 3.35, 1.32], [1.33, 3.0, 1.12], [1.36, 2.35, 1.16], [0.98, 1.75, 1.3], [0.5, 1.72, 1.52], [0.4, 2.1, 1.66]];
    const root = V(s * 0.36, 2.55, 1.72);
    const rim = curveThrough(shape.map(([x, y, z]) => [s * x, y, z]), 18);
    // a cupped sheet from the root out to the rim
    const rings = [0, 0.3, 0.55, 0.78, 1].map((k) => rim.map((p) => V().lerpVectors(root, p, 0.04 + 0.96 * k).add(V(s * 0.12 * Math.sin(Math.PI * k), 0, -0.13 * Math.sin(Math.PI * k)))));
    extras.push(dress(loft(rings, { closed: false }), B, [1, 0, 0, 0]));
    if (!asian || o.tusks) extras.push(limb([[s * 0.24, 2.1, 2.05], [s * 0.34, 1.6, 2.36], [s * 0.34, 1.33, 2.72], [s * 0.3, 1.36, 3.0]], asian ? 0.065 : 0.085, 0.015, IVORY, t1));
  }
  eyes(extras, 0.4, 2.55, 2.02, 0.035, t1);
  return {
    prims, extras, hips, neck: V(...neck), tail: V(0, 2.35, -1.86), graze: 0.08, coat: 'skin', cell: 0.082, height: 3.2,
    // trunk swings, ears fan
    vertex: `
      if (abs(position.z - 2.45) < .5 && abs(position.x) < .35 && position.y < 2.2) { float k = (2.2 - position.y) * .5;
        wPos.x += sin(uClock * .9 + vSeed * 20.) * .22 * k * k; wPos.z += sin(uClock * .6 + vSeed * 9.) * .12 * k * k; }
      if (abs(position.x) > .42 && position.z > .9 && position.z < 1.8 && position.y > 1.6) {
        float s = sign(position.x); vec3 h = vec3(s * .36, 2.55, 1.72);
        wPos = h + rotY(s * (.18 + .22 * sin(uClock * 1.7 + vSeed * 30.)) * step(.2, sin(uClock * .31 + vSeed * 11.))) * (wPos - h); }`,
  };
};

SPECIES.giraffe = () => {
  const prims = [], extras = [];
  const neck = [0, 2.55, 0.5];
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 2.2, -0.55], b: [0, 2.45, 0.25], r: [0.36, 0.46], sx: 0.7, k: 0.12, c: B },
    { a: [0, 2.22, -0.7], r: [0.3], sx: 0.82, k: 0.1, c: B },
    { a: [0, 2.6, 0.45], b: [0, 3.55, 0.98], r: [0.34, 0.19], sx: 0.66, k: 0.14, c: B, rig: [[0, 0, 0, 0], [0.4, 0, 0, 0]] },
    { a: [0, 3.55, 0.98], b: [0, 4.62, 1.45], r: [0.19, 0.12], sx: 0.78, k: 0.08, c: B, rig: [[0.4, 0, 0, 0], t1] },
    { a: [0, 4.72, 1.5], r: [0.155], sx: 0.85, k: 0.05, c: B, rig: [t1, t1] },
    { a: [0, 4.7, 1.55], b: [0, 4.45, 1.92], r: [0.105, 0.065], sx: 0.9, k: 0.04, c: B, rig: [t1, t1] },
    { a: [0, 4.43, 1.94], r: [0.062], k: 0.025, c: L, rig: [t1, t1] },
  );
  const hips = legs(prims, extras, {
    x: 0.2, xh: 0.2, skinned: 2, hoofR: 1.35,
    front: [[2.3, 0.38, 0.24], [1.5, 0.42, 0.095], [1.05, 0.44, 0.064], [0.3, 0.45, 0.046], [0.12, 0.48, 0.062]],
    hind: [[2.2, -0.58, 0.28], [1.45, -0.42, 0.12], [1.0, -0.74, 0.072], [0.3, -0.62, 0.048], [0.12, -0.58, 0.062]],
    colour: [B, B, L],
  });
  const along = neckW([0, 2.6, 0.45], [0, 4.6, 1.45]);
  locks(extras, [[0, 3.0, 0.45], [0, 3.8, 0.88], [0, 4.8, 1.38]], { count: 64, length: 0.13, width: 0.016, side: 0, fall: [0, 0.3, -1], colour: D, rig: along });
  const tw = (q) => [0, 0, 0, clamp01((2.4 - q.y) / 1.0)];
  extras.push(limb([[0, 2.42, -0.92], [0, 2.0, -1.04], [0, 1.4, -1.02]], 0.05, 0.025, B, tw));
  locks(extras, [[-0.03, 1.46, -1.02], [0.03, 1.46, -1.02]], { count: 12, length: 0.55, width: 0.02, side: 0, colour: D, rig: () => [0, 0, 0, 1] });
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.11, 4.82, 1.43], [s * 0.36, 4.9, 1.36], 0.1, B, t1));
    extras.push(limb([[s * 0.06, 4.86, 1.5], [s * 0.085, 5.03, 1.46], [s * 0.095, 5.12, 1.44]], 0.028, 0.034, D, t1, { n: 4 }));
  }
  eyes(extras, 0.12, 4.75, 1.62, 0.03, t1);
  return { prims, extras, hips, neck: V(...neck), tail: V(0, 2.42, -0.92), graze: 0.12, coat: 'giraffe', cell: 0.064, height: 5.1 };
};

SPECIES.camel = (o = {}) => {
  const prims = [], extras = [], two = o.bactrian;
  const neck = [0, 1.62, 0.6];
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 1.55, -0.55], b: [0, 1.52, 0.45], r: [0.34, 0.39], sx: 0.8, k: 0.12, c: B },
    { a: [0, 1.62, -0.72], r: [0.28], sx: 0.85, k: 0.12, c: B },
  );
  if (two) {
    prims.push({ a: [0, 1.72, -0.42], b: [0, 2.2, -0.5], r: [0.3, 0.14], sx: 0.6, k: 0.18, c: B }, { a: [0, 1.75, 0.28], b: [0, 2.24, 0.36], r: [0.3, 0.14], sx: 0.6, k: 0.18, c: B });
    locks(extras, [[0.04, 1.5, 0.72], [0.02, 1.22, 1.1], [0.02, 1.62, 1.42]], { count: 30, length: 0.34, width: 0.026, side: 0, colour: D, rig: neckW([0, 1.62, 0.6], [0, 2.1, 1.5]) });
    locks(extras, [[-0.06, 2.3, 0.36], [0.06, 2.3, 0.36]], { count: 14, length: 0.3, width: 0.022, side: 0, colour: D });
  } else prims.push({ a: [0, 1.74, -0.12], b: [0, 2.06, -0.16], r: [0.42, 0.24], sx: 0.66, k: 0.22, c: B });
  prims.push(
    // the U of a camel's neck
    { a: [0, 1.55, 0.68], b: [0, 1.36, 1.14], r: [0.26, 0.19], sx: 0.66, k: 0.09, c: B, rig: [[0, 0, 0, 0], [0.45, 0, 0, 0]] },
    { a: [0, 1.36, 1.14], b: [0, 1.66, 1.48], r: [0.19, 0.145], sx: 0.7, k: 0.07, c: B, rig: [[0.45, 0, 0, 0], [0.75, 0, 0, 0]] },
    { a: [0, 1.66, 1.48], b: [0, 2.15, 1.6], r: [0.145, 0.12], sx: 0.78, k: 0.06, c: B, rig: [[0.75, 0, 0, 0], t1] },
    { a: [0, 2.2, 1.63], r: [0.14], sx: 0.9, k: 0.05, c: B, rig: [t1, t1] },
    { a: [0, 2.19, 1.68], b: [0, 2.04, 1.98], r: [0.115, 0.08], sx: 0.85, k: 0.035, c: B, rig: [t1, t1] },
    { a: [0, 2.02, 2.0], r: [0.068], sx: 1.1, k: 0.02, c: D, rig: [t1, t1] },
  );
  const hips = legs(prims, extras, {
    x: 0.2, xh: 0.18, skinned: 2, hoofR: 1.85, hoof: fixed('#5c4a38'),
    front: [[1.5, 0.45, 0.17], [1.02, 0.52, 0.075], [0.68, 0.53, 0.06], [0.2, 0.54, 0.042], [0.07, 0.57, 0.052]],
    hind: [[1.62, -0.6, 0.23], [1.16, -0.45, 0.095], [0.76, -0.7, 0.058], [0.2, -0.62, 0.042], [0.07, -0.58, 0.052]],
    colour: [B, B, B],
  });
  extras.push(limb([[0, 1.68, -0.98], [0, 1.4, -1.08], [0, 1.0, -1.06]], 0.045, 0.022, B, (q) => [0, 0, 0, clamp01((1.66 - q.y) / 0.6)]));
  locks(extras, [[-0.02, 1.08, -1.06], [0.02, 1.08, -1.06]], { count: 8, length: 0.26, width: 0.016, side: 0, colour: D, rig: () => [0, 0, 0, 1] });
  for (const s of [-1, 1]) extras.push(ear([s * 0.08, 2.29, 1.58], [s * 0.13, 2.4, 1.54], 0.065, B, t1));
  eyes(extras, 0.115, 2.23, 1.72, 0.022, t1);
  return { prims, extras, hips, neck: V(...neck), tail: V(0, 1.68, -0.98), graze: 0.95, coat: two ? 'wool' : 'hair', cell: 0.052, height: 2.4 };
};

SPECIES.llama = (o = {}) => {
  const prims = [], extras = [], alpaca = o.alpaca;
  const neck = [0, 1.0, 0.3];
  const t1 = [1, 0, 0, 0];
  const fat = alpaca ? 1.3 : 1.06;
  prims.push(
    { a: [0, 0.92, -0.34], b: [0, 0.93, 0.22], r: [0.24 * fat, 0.25 * fat], sx: 0.82, k: 0.09, c: B },
    { a: [0, 0.98, -0.42], r: [0.2 * fat], k: 0.09, c: B },
    { a: [0, 0.98, 0.3], b: [0, 1.5, 0.5], r: [0.18 * fat, 0.125 * fat], sx: 0.82, k: 0.09, c: B, rig: [[0, 0, 0, 0], [0.8, 0, 0, 0]] },
    { a: [0, 1.6, 0.52], r: [0.105 * fat], k: 0.04, c: B, rig: [t1, t1] },
    { a: [0, 1.59, 0.56], b: [0, 1.51, 0.72], r: [0.074, 0.05], k: 0.025, c: L, rig: [t1, t1] },
  );
  if (alpaca) prims.push({ a: [0, 1.69, 0.5], r: [0.11], k: 0.03, c: B, rig: [t1, t1] });
  const hips = legs(prims, extras, {
    x: 0.12, xh: 0.12, skinned: 1, hoofR: 1.3,
    front: [[0.9, 0.26, 0.11 * fat], [0.48, 0.27, 0.045], [0.22, 0.28, 0.033], [0.06, 0.29, 0.034]],
    hind: [[0.96, -0.38, 0.14 * fat], [0.52, -0.32, 0.05], [0.3, -0.45, 0.036], [0.06, -0.39, 0.035]],
    colour: [B, B, alpaca ? B : D],
  });
  extras.push(limb([[0, 1.04, -0.58], [0, 0.98, -0.66], [0, 0.82, -0.66]], 0.075, 0.035, B, [0, 0, 0, 0.3]));
  for (const s of [-1, 1]) extras.push(ear([s * 0.05, 1.67, 0.5], [s * (alpaca ? 0.085 : 0.11), alpaca ? 1.82 : 1.86, 0.49], 0.055, B, t1));
  eyes(extras, alpaca ? 0.108 : 0.088, 1.61, 0.58, 0.015, t1);
  return { prims, extras, hips, neck: V(...neck), tail: V(0, 1.04, -0.58), graze: 1.2, coat: 'fleece', cell: 0.033, height: 1.8 };
};

SPECIES.yak = (o = {}) => {
  const prims = [], extras = [], bison = o.bison, buffalo = o.buffalo;
  const t1 = [1, 0, 0, 0];
  const neck = [0, 1.12, 0.55];
  prims.push(
    { a: [0, 0.98, -0.55], b: [0, buffalo ? 1.0 : 1.02, 0.3], r: [0.37, 0.42], sx: 0.86, k: 0.12, c: B },
    { a: [0, 1.06, -0.66], r: [0.31], sx: 0.9, k: 0.1, c: B },
    { a: [0, bison ? 1.35 : buffalo ? 1.1 : 1.3, 0.4], r: [bison ? 0.46 : 0.36], sx: 0.72, k: 0.18, c: bison ? D : B },
    { a: [0, 1.08, 0.66], b: [0, buffalo ? 1.06 : 0.98, 1.06], r: [bison ? 0.32 : 0.24, 0.15], sx: 0.76, k: 0.1, c: bison ? D : B, rig: [[0, 0, 0, 0], [0.9, 0, 0, 0]] },
  );
  const hy = buffalo ? 1.1 : bison ? 0.95 : 1.02;
  prims.push(
    { a: [0, hy, 1.12], r: [bison ? 0.21 : 0.15], k: 0.06, c: bison ? D : B, rig: [t1, t1] },
    { a: [0, hy - 0.02, 1.18], b: [0, hy - 0.27, 1.42], r: [0.12, 0.085], sx: 0.95, k: 0.05, c: bison ? D : B, rig: [t1, t1] },
    { a: [0, hy - 0.28, 1.43], r: [0.082], sx: 1.15, k: 0.03, c: D, rig: [t1, t1] },
  );
  const hips = legs(prims, extras, {
    x: 0.2, xh: 0.2, skinned: 2, hoofR: 1.45,
    front: [[0.98, 0.42, 0.19], [0.62, 0.45, 0.1], [0.34, 0.46, 0.062], [0.11, 0.47, 0.054]],
    hind: [[1.04, -0.6, 0.21], [0.7, -0.48, 0.11], [0.48, -0.7, 0.066], [0.11, -0.63, 0.054]],
    colour: [B, B, D],
  });
  if (!bison && !buffalo) {
    // the yak's skirt of long hair
    locks(extras, [[0.33, 0.98, -0.82], [0.36, 0.92, 0], [0.27, 1.0, 0.66]], { count: 110, length: 0.56, width: 0.026, side: 1, colour: D });
    locks(extras, [[-0.33, 0.98, -0.82], [-0.36, 0.92, 0], [-0.27, 1.0, 0.66]], { count: 110, length: 0.56, width: 0.026, side: -1, colour: D, seed: 21 });
    locks(extras, [[0, 1.28, -0.95], [0, 1.0, -1.08], [0, 0.82, -1.08]], { count: 40, length: 0.6, width: 0.03, side: 0, fall: [0, -1, -0.15], colour: D, rig: () => [0, 0, 0, 1], seed: 5 });
  }
  if (bison) {
    locks(extras, [[0.26, 1.18, 0.5], [0.2, 0.9, 0.8], [0.09, 0.86, 1.14]], { count: 40, length: 0.34, width: 0.035, side: 1, colour: D, rig: neckW([0, 1.1, 0.6], [0, 1.0, 1.1]) });
    locks(extras, [[-0.26, 1.18, 0.5], [-0.2, 0.9, 0.8], [-0.09, 0.86, 1.14]], { count: 40, length: 0.34, width: 0.035, side: -1, colour: D, rig: neckW([0, 1.1, 0.6], [0, 1.0, 1.1]), seed: 8 });
    locks(extras, [[0, 0.68, 1.3], [0, 0.66, 1.36]], { count: 14, length: 0.24, width: 0.024, side: 0, colour: D, rig: () => t1 });
  }
  extras.push(limb([[0, 1.28, -0.95], [0, 1.0, -1.08], [0, 0.6, -1.06]], 0.05, 0.022, B, (q) => [0, 0, 0, clamp01((1.25 - q.y) / 0.6)]));
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.13, hy + 0.06, 1.08], [s * 0.31, hy + 0.02, 1.03], 0.1, B, t1));
    const horn = buffalo
      ? [[s * 0.1, hy + 0.13, 1.1], [s * 0.36, hy + 0.2, 1.0], [s * 0.56, hy + 0.27, 0.74], [s * 0.54, hy + 0.34, 0.5]]
      : bison
        ? [[s * 0.17, hy + 0.12, 1.14], [s * 0.3, hy + 0.17, 1.13], [s * 0.33, hy + 0.3, 1.12]]
        : [[s * 0.12, hy + 0.13, 1.1], [s * 0.33, hy + 0.2, 1.1], [s * 0.43, hy + 0.38, 1.16], [s * 0.36, hy + 0.56, 1.12]];
    extras.push(limb(horn, buffalo ? 0.062 : 0.045, 0.008, fixed(buffalo ? '#3b352e' : '#54493c'), t1, { sides: 7, n: 12 }));
  }
  eyes(extras, bison ? 0.17 : 0.125, hy - 0.02, 1.22, 0.022, t1);
  return { prims, extras, hips, neck: V(...neck), tail: V(0, 1.28, -0.95), graze: 0.85, coat: buffalo ? 'skin' : 'wool', cell: 0.05, height: bison ? 1.85 : 1.55 };
};

SPECIES.kangaroo = () => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 0.66, -0.2], b: [0, 0.9, 0.14], r: [0.235, 0.165], sx: 0.8, k: 0.1, c: B },
    { a: [0, 0.9, 0.14], b: [0, 1.08, 0.32], r: [0.165, 0.1], sx: 0.82, k: 0.08, c: B },
    { a: [0, 1.08, 0.32], b: [0, 1.25, 0.43], r: [0.1, 0.075], k: 0.05, c: B, rig: [[0, 0, 0, 0], t1] },
    { a: [0, 1.3, 0.45], r: [0.085], k: 0.03, c: B, rig: [t1, t1] },
    { a: [0, 1.29, 0.48], b: [0, 1.22, 0.63], r: [0.064, 0.038], k: 0.025, c: B, rig: [t1, t1] },
    { a: [0, 0.68, 0.04], b: [0, 0.96, 0.24], r: [0.14, 0.095], sx: 0.8, k: 0.08, c: L },
    { a: [0, 0.6, -0.32], b: [0, 0.3, -0.66], r: [0.17, 0.105], k: 0.1, c: B, rig: [[0, 0, 0, 0], [0, 0, 0, 0.4]] },
    { a: [0, 0.3, -0.66], b: [0, 0.09, -1.04], r: [0.105, 0.065], k: 0.05, c: B, rig: [[0, 0, 0, 0.4], [0, 0, 0, 0.7]] },
    { a: [0, 0.09, -1.04], b: [0, 0.08, -1.42], r: [0.065, 0.028], k: 0.03, c: D, rig: [[0, 0, 0, 0.7], [0, 0, 0, 1]] },
  );
  for (const s of [-1, 1]) {
    prims.push(
      { a: [s * 0.15, 0.6, -0.2], b: [s * 0.18, 0.36, 0.08], r: [0.17, 0.085], sx: 0.6, k: 0.06, c: B },
      { a: [s * 0.18, 0.36, 0.08], b: [s * 0.16, 0.1, -0.2], r: [0.07, 0.035], k: 0.03, c: B },
      { a: [s * 0.16, 0.08, -0.2], b: [s * 0.16, 0.035, 0.2], r: [0.042, 0.03], k: 0.025, c: D },
      { a: [s * 0.11, 0.9, 0.22], b: [s * 0.13, 0.66, 0.3], r: [0.055, 0.033], k: 0.03, c: B },
      { a: [s * 0.13, 0.66, 0.3], b: [s * 0.1, 0.56, 0.4], r: [0.03, 0.02], k: 0.02, c: D },
    );
    extras.push(ear([s * 0.045, 1.36, 0.42], [s * 0.11, 1.56, 0.39], 0.12, B, t1));
  }
  eyes(extras, 0.062, 1.32, 0.52, 0.013, t1);
  return {
    prims, extras, hips: [V(), V(), V(), V()], neck: V(0, 0.98, 0.24), tail: V(0, 0.6, -0.35), graze: 1.55, coat: 'hair', cell: 0.029, height: 1.6,
    // bounding when on the move
    vertex: `float hop = aAnim.z * abs(sin(uClock * 5.2 + aAnim.x));
      wPos.y += hop * .42; wPos = vec3(0., .6, 0.) + rotX(aAnim.z * cos(uClock * 5.2 + aAnim.x) * .18) * (wPos - vec3(0., .6, 0.));`,
  };
};

SPECIES.penguin = (o = {}) => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0];
  const king = o.king;
  prims.push(
    { a: [0, 0.24, -0.01], b: [0, 0.48, 0.0], r: [0.17, 0.12], sx: 0.95, k: 0.08, c: D },
    { a: [0, 0.48, 0.0], b: [0, 0.6, 0.02], r: [0.1, 0.07], k: 0.07, c: D, rig: [[0, 0, 0, 0], t1] },
    { a: [0, 0.65, 0.03], r: [0.075], k: 0.04, c: D, rig: [t1, t1] },
    // white shirt front, standing just proud of the back
    { a: [0, 0.24, 0.035], b: [0, 0.46, 0.035], r: [0.155, 0.1], sx: 0.86, k: 0.03, c: L },
  );
  if (king) prims.push({ a: [0.06, 0.62, 0.04], r: [0.035], k: 0.02, c: B, rig: [t1, t1] }, { a: [-0.06, 0.62, 0.04], r: [0.035], k: 0.02, c: B, rig: [t1, t1] }, { a: [0, 0.54, 0.075], r: [0.055], k: 0.025, c: B, rig: [t1, t1] });
  extras.push(limb([[0, 0.66, 0.09], [0, 0.645, 0.16], [0, 0.625, 0.205]], 0.022, 0.005, fixed(king ? '#2a2624' : '#3a3438'), t1));
  for (const s of [-1, 1]) {
    extras.push(dress(tube(curveThrough([[s * 0.09, 0.5, 0], [s * 0.165, 0.39, -0.005], [s * 0.185, 0.29, -0.015], [s * 0.19, 0.2, -0.025]], 6), [0.02, 0.036, 0.044, 0.043, 0.034, 0.022, 0.006], { sides: 7, sx: 0.32 }), D, [0, 0, 0, 0.6]));
    extras.push(limb([[s * 0.07, 0.09, -0.02], [s * 0.085, 0.03, 0.05], [s * 0.1, 0.015, 0.13]], 0.038, 0.018, fixed('#4a3a3a'), [0, 0, 0, 0], { sz: 0.45 }));
    if (!king) extras.push(limb([[s * 0.04, 0.7, 0.08], [s * 0.072, 0.67, 0.05], [s * 0.07, 0.6, 0.02]], 0.012, 0.01, fixed('#d9d6d0'), t1));
  }
  eyes(extras, 0.058, 0.665, 0.07, 0.01, t1);
  return {
    prims, extras, hips: [V(), V(), V(), V()], neck: V(0, 0.5, 0), tail: V(0, 0.47, 0), graze: 0.5, coat: 'hair', cell: 0.019, height: 0.72,
    vertex: `float wad = aAnim.z * sin(uClock * 7. + aAnim.x);
      wPos = rotZ(wad * .12) * wPos; wNor = rotZ(wad * .12) * wNor;`,
  };
};

/* ---------- what lives under each name ---------- */
const AFRICA = ['ke', 'tz', 'za', 'bw', 'na', 'zw', 'zm', 'ug', 'mz'];
const COATS = {
  holstein: ['#dcd8cf', '#141211', '#c39a90'], brown: ['#80664f', '#3d2f26', '#c4b7a4'], angus: ['#1c1817', '#0e0c0c', '#3c3230'],
  hereford: ['#7c3418', '#2c1a12', '#e4dccc'], jersey: ['#a9764a', '#4a3020', '#d8c8a8'],
  zebu: ['#c7c1b6', '#57514a', '#e2ddd2'], zebubrown: ['#8a5c3c', '#3a261a', '#c9a888'], highland: ['#b0601f', '#6a3414', '#c98d55'],
  bay: ['#6e3c1c', '#17100c', '#d8d0c0'], chestnut: ['#8a4520', '#713718', '#e2d8c6'], black: ['#211b18', '#0f0d0c', '#cfc8bc'],
  grey: ['#b7b2a9', '#66615a', '#e4e0d8'], palomino: ['#c2904e', '#e2d6bd', '#efe6d0'], dun: ['#a68459', '#2a1f17', '#d6c29c'],
  blackface: ['#c6bda8', '#1d1917', '#dad3c0'], merino: ['#c4b89d', '#ab9c82', '#d6cdb8'], moorit: ['#6e4c33', '#3c2a1e', '#a89070'], nightsheep: ['#2b2522', '#17130f', '#6a5e54'],
  goatbrown: ['#8c6a48', '#241c16', '#d6c9b0'], goatwhite: ['#d6d0c3', '#8a7c68', '#ece7dc'], goatblack: ['#26201c', '#100d0b', '#8a7a66'],
  red: ['#8b5833', '#3c281a', '#d9c9a6'], fallow: ['#a96f3b', '#452d1d', '#e8dcc0'], reindeer: ['#705c49', '#362a20', '#d9d0c0'], reindeerpale: ['#a69684', '#56483a', '#e6dfd2'],
  moose: ['#4d3929', '#2a1f17', '#a39178'],
  elephant: ['#837b72', '#655e57', '#a3998e'], asian: ['#766e66', '#59524c', '#a08778'],
  giraffe: ['#d9b672', '#3a2416', '#e9ddc2'], zebra: ['#e3ded3', '#171413', '#e3ded3'],
  camel: ['#b28d5c', '#6f5234', '#ccb18a'], camelpale: ['#c9ab7c', '#8a6c48', '#ddc8a4'], bactrian: ['#80592f', '#46301c', '#aa8c66'],
  llama: ['#c9b398', '#56402f', '#e8dfcc'], llamabrown: ['#6d4a31', '#2c1e14', '#c9b498'], llamawhite: ['#ddd7ca', '#9a8a74', '#eee9dd'],
  yak: ['#3a302a', '#231c18', '#7d6e63'], yakbrown: ['#5e4333', '#33241a', '#997f6a'], bison: ['#8c6540', '#3a2416', '#9d7b55'], buffalo: ['#5e5750', '#35302b', '#7a7065'],
  roo: ['#8d7e70', '#3d322b', '#d8cdbd'], roored: ['#a45c34', '#4a2c1a', '#dcc8b0'],
  penguin: ['#e89a1c', '#14161a', '#e6e4dd'], penguinsmall: ['#14161a', '#17191e', '#e2e0d8'],
};
// species -> [builder, options, coats, scale, default herd size, spread along the road]
export function breed(species, cc) {
  const pick = (table, fallback) => table[cc] || fallback;
  switch (species) {
    case 'cow': {
      const coats = pick({ ch: ['brown'], at: ['brown'], us: ['angus', 'hereford'], ar: ['angus', 'hereford'], au: ['angus', 'hereford'], br: ['hereford', 'jersey'], uy: ['hereford'], gb: ['holstein', 'angus'], nz: ['holstein', 'jersey'], fr: ['hereford', 'holstein'] }, ['holstein']);
      return [['cow', { coat: coats.includes('holstein') ? 'holstein' : 'hair', blaze: coats.includes('hereford'), horns: cc === 'ch' || cc === 'at' }], coats, 1, 8];
    }
    case 'zebu': return [['cow', { zebu: true, bull: true }], ['zebu', 'zebubrown'], 0.93, 5];
    case 'highland': return [['cow', { highland: true }], ['highland'], 0.9, 5];
    case 'horse': {
      if (cc === 'is') return [['horse', { shaggy: true, points: false }], ['chestnut', 'black', 'palomino', 'bay'], 0.85, 6];
      if (cc === 'mn' || cc === 'kz' || cc === 'kg') return [['horse', { shaggy: true }], ['dun', 'bay', 'chestnut'], 0.88, 9];
      return [['horse', {}], ['bay', 'chestnut', 'grey', 'black'], 1, 5];
    }
    case 'zebra': return [['horse', { zebra: true, coat: 'zebra', points: false }], ['zebra'], 0.85, 8];
    case 'sheep': {
      if (cc === 'is') return [['sheep', { horns: true }], ['merino', 'moorit', 'nightsheep'], 0.95, 9];
      return [['sheep', {}], pick({ gb: ['blackface'], ie: ['blackface'], tr: ['blackface', 'merino'], ir: ['moorit', 'blackface'] }, ['merino']), 1, 12];
    }
    case 'goat': return [['goat', {}], ['goatbrown', 'goatwhite', 'goatblack'], 1, 8];
    case 'deer': return [['deer', { antlers: 'some', coat: cc === 'jp' ? 'spots' : 'hair' }], cc === 'jp' ? ['fallow'] : ['red'], cc === 'jp' ? 0.82 : 1, 6];
    case 'reindeer': return [['deer', { antlers: true, reindeer: true }], ['reindeer', 'reindeerpale'], 1, 9];
    case 'moose': return [['moose', { antlers: true }], ['moose'], 1, 2];
    case 'elephant': return AFRICA.includes(cc) ? [['elephant', {}], ['elephant'], 1, 5] : [['elephant', { asian: true, tusks: false }], ['asian'], 0.9, 4];
    case 'giraffe': return [['giraffe', {}], ['giraffe'], 1, 4];
    case 'camel': return cc === 'mn' || cc === 'cn' || cc === 'kz' || cc === 'uz' ? [['camel', { bactrian: true }], ['bactrian'], 1, 5] : [['camel', {}], ['camel', 'camelpale'], 1, 6];
    case 'llama': return [['llama', {}], ['llama', 'llamabrown', 'llamawhite'], 1, 7];
    case 'alpaca': return [['llama', { alpaca: true }], ['llamawhite', 'llamabrown', 'llama'], 0.84, 9];
    case 'yak': return [['yak', {}], ['yak', 'yakbrown'], 1, 7];
    case 'bison': return [['yak', { bison: true }], ['bison'], 1.1, 9];
    case 'water_buffalo': return [['yak', { buffalo: true }], ['buffalo'], 1.02, 5];
    case 'kangaroo': return [['kangaroo', {}], cc === 'au' ? ['roo', 'roored'] : ['roo'], 1, 6];
    case 'penguin': return cc === 'aq' || cc === 'gs' || cc === 'fk' ? [['penguin', { king: true }], ['penguin'], 1.3, 30] : [['penguin', {}], ['penguinsmall'], 0.95, 24];
    default: return null;
  }
}

/* ---------- geometry and materials, made once per kind of animal ---------- */
const bodies = cache(), materials = cache();

function* bodySteps(name, options, lod) {
  const key = `${name}|${JSON.stringify(options)}|${lod}`;
  if (bodies.has(key)) return bodies.get(key);
  const spec = SPECIES[name](options);
  yield;
  const geo = yield* skinSteps(spec.prims, spec.cell * (lod ? 2.1 : 1));
  // thin extras (locks of hair, eyes) are not worth their triangles far away
  let extras = spec.extras;
  if (lod) extras = extras.filter((g) => g.attributes.position.count > 40);
  const merged = mergeGeometries([geo, ...extras]);
  geo.dispose();
  spec.extras.forEach((g) => g.dispose());
  merged.computeBoundingSphere();
  merged.userData = spec;
  return memo(bodies, key, () => merged);
}
export const bodyGeometry = (name, options, lod = 0) => finishSteps(bodySteps(name, options, lod));
function coloured(name, options, coat, lod) {
  return memo(bodies, `${name}|${JSON.stringify(options)}|${lod}|${coat}`, () => {
    const base = bodyGeometry(name, options, lod);
    const src = base.attributes.color, out = new Float32Array(src.count * 3);
    const slots = COATS[coat].map(C);
    for (let i = 0; i < src.count; i++) {
      const r = src.getX(i), g = src.getY(i), b = src.getZ(i);
      if (r < 0 || g < 0 || b < 0) out.set([-r, -g, -b], i * 3);
      else {
        const [p, q, s] = slots;
        out.set([r * p.r + g * q.r + b * s.r, r * p.g + g * q.g + b * s.g, r * p.b + g * q.b + b * s.b], i * 3);
      }
    }
    const geo = shell(base);
    geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
    geo.userData = base.userData;
    return geo;
  });
}

const FUR = `
  float streak = wNoise(vObj * vec3(70., 22., 14.) + vSeed * 40.);
  diffuseColor.rgb *= 1. + (streak - .5) * .3 * wFine(.03);
  diffuseColor.rgb *= .84 + .32 * wNoise(vObj * 4.2 + vSeed * 17.);`;
const COAT = {
  hair: { colour: FUR, roughness: 0.78 },
  fleece: {
    colour: 'diffuseColor.rgb *= .86 + .2 * wNoise(vObj * 36. + vSeed * 9.) * wFine(.05) + .1 * wNoise(vObj * 6.);',
    bump: 'h = wNoise(vObj * 38.) * .008 * wFine(.06);', roughness: 1,
  },
  wool: {
    colour: 'diffuseColor.rgb *= .8 + .28 * wNoise(vObj * 24. + vSeed * 9.) * wFine(.07) + .12 * wNoise(vObj * 5.);',
    bump: 'h = (wNoise(vObj * 26.) * .02 + wNoise(vObj * 11.) * .025) * wFine(.09);', roughness: 1,
  },
  skin: {
    colour: 'diffuseColor.rgb *= .82 + .36 * wNoise(vObj * 2.6 + vSeed * 7.) * wNoise(vObj * 7.) + .08;',
    bump: 'h = (abs(wNoise(vObj * vec3(10., 19., 10.)) - .5) * .006 + abs(wNoise(vObj * 23.) - .5) * .004) * wFine(.09);', roughness: 0.9,
  },
  holstein: {
    colour: `
      float n = wNoise(vObj * vec3(2.3, 2.7, 2.1) + vSeed * 43.) * .72 + wNoise(vObj * 5.5 + vSeed * 13.) * .28;
      float e = fwidth(n) + .006;
      float patchy = smoothstep(.52 - e, .52 + e, n) * step(.3, vColor.r) * smoothstep(.28, .5, vObj.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.008, .007, .006), patchy);
      ${FUR}`,
    roughness: 0.74,
  },
  zebra: {
    colour: `
      float warp = wNoise(vObj * 3.2 + vSeed * 9.) * 2.2;
      float body = vObj.z * 29. + sin(vObj.y * 5.) * 1.6 + warp;
      float neck = (vObj.z * .55 + vObj.y * .83) * 46. + warp;
      float leg = vObj.y * 55. + warp * 2.;
      float rump = vObj.y * 30. - vObj.z * 9. + warp;
      // one pattern or another, never a blend of two (which would leave a grey patch between them)
      float u = body;
      if (vObj.z - (1.5 - vObj.y) * .6 > .55 + (warp - 1.1) * .03) u = neck;
      if (vObj.z < -.45 + (warp - 1.1) * .03) u = rump;
      if (vObj.y < .8 + (warp - 1.1) * .04) u = leg;
      // the width of a pixel in stripes, from the smooth position so that the joins do not count
      float px = length(fwidth(vObj)) * 40.;
      float w = sin(u), e = px * .8 + .02;
      float stripe = smoothstep(-e, e, w);
      // too far to count stripes: their average
      stripe = mix(stripe, .5, smoothstep(1.4, 3., px));
      float light = step(.3, vColor.r);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .01, .009), stripe * light * smoothstep(.62, .78, vObj.y + abs(vObj.x) * 1.4 + step(vObj.y, .75)));
      ${FUR}`,
    roughness: 0.74,
  },
  giraffe: {
    colour: `
      vec3 q = vObj * vec3(4.2, 4.6, 4.6) + vSeed * 11.;
      q += (vec3(wNoise(q * 1.7), wNoise(q * 1.7 + 4.), wNoise(q * 1.7 + 9.)) - .5) * .55;
      vec3 i = floor(q), f = fract(q);
      float d1 = 9., d2 = 9.;
      for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec3 g = vec3(x, y, z), o = vec3(wHash(i + g), wHash(i + g + 17.), wHash(i + g + 31.)) * .8 + .1;
        float d = length(g + o - f);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      float e = length(fwidth(q)) * .6 + .015;
      float patchy = smoothstep(.09 - e, .09 + e, d2 - d1) * step(.3, vColor.r) * smoothstep(.55, 1.6, vObj.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.19, .075, .022) * (.75 + .5 * wNoise(q * 2.)), patchy);
      ${FUR}`,
    roughness: 0.8,
  },
  spots: {
    colour: `
      vec3 q = vObj * 15.; vec3 i = floor(q), f = fract(q) - .5;
      float dot_ = smoothstep(.34, .2, length(f)) * step(.62, wHash(i)) * smoothstep(.82, 1.0, vObj.y) * step(vObj.y, 1.17) * step(vObj.z, .3);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .52, .38), dot_ * wFine(.08));
      ${FUR}`,
    roughness: 0.78,
  },
};

export function animalMaterial(spec) {
  const key = `${spec.coat}|${spec.graze}|${spec.neck.y}|${spec.neck.z}|${spec.vertex ? spec.vertex.length : 0}|${spec.height}`;
  return memo(materials, key, () => {
    const coat = COAT[spec.coat] || COAT.hair;
    const tall = spec.height > 2.6;
    return solid({
      key: `animal-${key}`, side: THREE.DoubleSide, roughness: coat.roughness, colour: coat.colour, bump: coat.bump,
      uniforms: {
        uNeck: { value: spec.neck }, uTail: { value: spec.tail }, uHips: { value: spec.hips },
        uGait: { value: new THREE.Vector4(spec.graze, tall ? 0.24 : 0.36, spec.height * 0.05, tall ? 2.6 : 4.4) },
      },
      head: 'attribute vec4 aAnim; uniform vec3 uNeck, uTail; uniform vec3 uHips[4]; uniform vec4 uGait;',
      vertex: `
        ${spec.vertex || ''}
        if (rig.x > 0.) {
          float a = (uGait.x * aAnim.y + sin(uClock * .8 + aAnim.x * 3.) * .05) * rig.x;
          float turn = aAnim.w * rig.x;
          mat3 m = rotY(turn) * rotX(a);
          wPos = uNeck + m * (wPos - uNeck); wNor = m * wNor;
        }
        int leg = int(rig.y + .5);
        if (leg > 0 && aAnim.z > 0.) {
          vec3 hip = uHips[leg - 1];
          float off = leg == 1 ? .25 : leg == 2 ? .75 : leg == 3 ? 0. : .5;
          float t = uClock * uGait.w + aAnim.x + off * 6.2832;
          mat3 m = rotX(sin(t) * uGait.y * aAnim.z * rig.z);
          wPos = hip + m * (wPos - hip); wNor = m * wNor;
          wPos.y += max(0., cos(t)) * uGait.z * aAnim.z * rig.z * rig.z;
        }
        if (rig.w > 0.) {
          float swish = sin(uClock * 1.9 + aAnim.x * 5.) * sin(uClock * .53 + aAnim.x) * .5 * rig.w;
          wPos = uTail + rotZ(swish) * (wPos - uTail);
        }`,
    });
  });
}

/* ---------- the herd ---------- */
const WADE = new Set(['water_buffalo']);
const LOFTY = new Set(['llama', 'alpaca', 'camel', 'giraffe']);
registerWonder('animals', {
  lead: 620, trail: 130,
  *create(f, params = {}) {
    const species = params.species, cc = countryOf(f);
    const kind = breed(species, cc || ANIMALS[species]?.[0]);
    if (!kind) return null;
    const [[name, options], coats, baseScale, herd] = kind;
    const count = Math.max(1, Math.round(params.count ?? herd));
    const side = Math.sign(params.d ?? 1) || 1;
    const off = Math.max(Math.abs(params.d ?? 26), f.half + 7);
    const span = f.span || params.length || Math.min(90, 16 + count * 5);
    const antlers = options.antlers === 'some';
    const variants = [];
    for (const coat of coats) {
      if (antlers) variants.push({ options: { ...options, antlers: true }, coat }, { options: { ...options, antlers: false }, coat });
      else variants.push({ options, coat });
    }
    // where each one stands: in loose family groups, on dry ground, clear of the road
    const list = [];
    for (let i = 0, tries = 0; i < count && tries < count * 14; tries++) {
      const hub = f.at + (Math.floor(i / 4) * 4 + 2) / count * span * 0.9;
      const s = hub + (f.rnd() - 0.5) * Math.max(18, span * 0.45);
      const d = side * Math.max(f.half + 5, off + (f.rnd() - 0.35) * (species === 'penguin' ? 10 : 20));
      const y = f.groundY(s, d);
      const wet = WADE.has(species) ? f.level - 0.55 : f.level + 0.12;
      if (y < wet) continue;
      if (Math.abs(f.groundY(s + 2, d) - y) > 1.5 || Math.abs(f.groundY(s, d + 2) - y) > 1.5) continue;
      const crowd = species === 'penguin' ? 0.6 : species === 'elephant' ? 4.5 : species === 'giraffe' ? 5 : 2.4;
      if (list.some((o) => Math.hypot(o.s - s, o.d - d) < crowd)) continue;
      const young = i % 5 === 3 && species !== 'penguin' && species !== 'moose';
      const walks = f.rnd() < 0.22 && species !== 'penguin' ? 1 : species === 'penguin' && f.rnd() < 0.4 ? 1 : 0;
      list.push({
        s, d, s0: s, d0: d, yaw: f.rnd() * TAU, walk: walks, pace: (species === 'kangaroo' ? 3.2 : species === 'penguin' ? 0.22 : 0.42) * (0.7 + f.rnd() * 0.6),
        phase: f.rnd() * TAU, scale: baseScale * (young ? 0.62 : 0.9 + f.rnd() * 0.18), cycle: 7 + f.rnd() * 11, offset: f.rnd() * 30, v: (i + (f.rnd() < 0.5 ? 1 : 0)) % variants.length,
      });
      i++;
    }
    if (!list.length) return null;

    // the bodies, a few milliseconds at a time
    for (const [v, variant] of variants.entries()) {
      if (!list.some((o) => o.v === v)) continue;
      for (const lod of [0, 1]) { yield* bodySteps(name, variant.options, lod); yield; coloured(name, variant.options, variant.coat, lod); yield; }
    }
    const meshes = variants.map((variant, v) => {
      const members = list.filter((o) => o.v === v);
      if (!members.length) return null;
      const near = shell(coloured(name, variant.options, variant.coat, 0)), far = shell(coloured(name, variant.options, variant.coat, 1));
      const anim = new Float32Array(members.length * 4);
      const attr = perInstance(near, 'aAnim', 4, anim);
      far.setAttribute('aAnim', attr);
      const spec = bodyGeometry(name, variant.options, 0).userData;
      const mesh = flock(near, animalMaterial(spec), members.length, { centre: f.pos(f.at + span / 2, side * off, f.roadY(f.at) + 1), radius: span / 2 + 30 });
      f.group.add(mesh);
      f.own(mesh);
      return { mesh, members, attr, near, far };
    }).filter(Boolean);

    let last = null;
    const update = ({ t = 0, dt = 0, camera } = {}) => {
      for (const g of meshes) {
        g.members.forEach((a, i) => {
          // head down to feed, up to look about
          const k = ((t + a.offset) % a.cycle) / a.cycle;
          const up = smooth(0.62, 0.7, k) * (1 - smooth(0.9, 0.98, k));
          let graze = a.walk ? 0 : 1 - up;
          if (species === 'penguin') graze = 0;
          // long-necked animals mostly stand with the head high; only one in three is feeding
          if (LOFTY.has(species) && a.offset % 3 > 1) graze = 0;
          const turn = up * Math.sin(a.offset * 7.3 + Math.floor((t + a.offset) / a.cycle) * 2.4) * 0.7;
          if (a.walk && dt) {
            a.s -= Math.cos(a.yaw) * a.pace * dt;
            a.d += Math.sin(a.yaw) * a.pace * dt;
            const strayed = Math.hypot(a.s - a.s0, a.d - a.d0) > 9 || Math.abs(a.d) < f.half + 5 || f.groundY(a.s, a.d) < f.level + 0.1;
            if (strayed) a.yaw = Math.atan2(a.d0 - a.d, a.s - a.s0) + (hash(a.offset + t) - 0.5) * 0.6;
          }
          const y = f.groundY(a.s, a.d);
          setAt(g.mesh, i, f.roadX(a.s) + a.d, y - 0.02, -(a.s - f.zero), a.yaw, 0, 0, a.scale);
          g.attr.array.set([a.phase, graze, a.walk, turn], i * 4);
        });
        g.mesh.instanceMatrix.needsUpdate = true;
        g.attr.needsUpdate = true;
      }
      // the lighter model once the herd is well away
      if (camera) {
        const centre = f.pos(f.at + span / 2, side * off, 0);
        centre.z += f.group.position.z;
        const far = Math.hypot(camera.position.x - centre.x, camera.position.z - centre.z) > 85 + span / 2;
        if (far !== last) {
          last = far;
          for (const g of meshes) g.mesh.geometry = far ? g.far : g.near;
        }
      }
    };
    update();
    return { update };
  },
});
