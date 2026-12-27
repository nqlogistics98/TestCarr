// Every animal of the game, one library. Each body is one continuous skin modelled from anatomy in metres
// (a signed-distance shape polygonised once and kept), with legs that have their joints, a head with
// eyes, lids, nostrils, mouth and ears, a coat with its own markings and texture, and gentle idle motion.
//
//   figure(b, 'horse', { coat: 'bay', x, z, ry })    stands one into a kit Builder (packs, set pieces)
//   hug('horse', { ... })                             points on its skin, to fit harness and cloth
//   prewarm(kit, [['horse'], ['duck', {}, 2]])        builds the shapes over a few frames, while loading
//   bodyGeometry / tinted / animalMaterial            for herds drawn as instances (wonders-animals.js)
//
// Every body faces +z with its feet at y = 0.
import * as THREE from 'three';
import {
  V, C, TAU, cache, memo, skinSteps, finishSteps, tube, ribbon, loft, solid, shell, clock,
  mergeGeometries, clamp01, smooth, lerp, hash, noise3,
} from './wonders-core.js';
import { Builder } from './places/kit.js';

/* ---------- colour slots: B body, D points (legs, muzzle, mane), L light parts ---------- */
const B = new THREE.Color(1, 0, 0), D = new THREE.Color(0, 1, 0), L = new THREE.Color(0, 0, 1);
const fixed = (hex) => { const c = C(hex); return new THREE.Color(-c.r - 1e-4, -c.g - 1e-4, -c.b - 1e-4); };
const HORN = fixed('#b9ab8c'), EYE = fixed('#140d09'), HOOF = fixed('#2a241e'), IVORY = fixed('#d9d0b8'), ANTLER = fixed('#8a7355');
const WHITE_ = new THREE.Color('#ded9cc'), GLINT = fixed('#c9d2da'), NOSTRIL = fixed('#100a08'), LIP = fixed('#2a1c18'), BILL = fixed('#d8861c'), SHANK = fixed('#d0741a');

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

// set while a species is being laid out for a far model: turned parts get fewer faces
let coarse = false;
// a horn, antler tine, tusk, tail or ear: a tube along a few points
function limb(pts, r0, r1, colour, rig, { sides = 6, n = 8, sx = 1, sz = 1 } = {}) {
  if (coarse) { sides = Math.min(sides, 4); n = Math.min(n, 4); }
  const geo = dress(tube(curveThrough(pts, n), taper(n, r0, r1), { sides, sx, sz }), colour, rig);
  // (what the head carries, horns, antlers and tusks, makes the outline: it stays on the far shapes too)
  if (rig[0] >= 0.99) geo.userData.keep = true;
  return geo;
}
// a leaf-shaped ear: one thin cupped shell, `inner` the skin seen inside it
function ear(base, tip, width, colour, rig, inner = fixed('#6e5048')) {
  const a = V(...base), dir = V(...tip).sub(a), n = coarse ? 3 : 8, sides = coarse ? 6 : 12;
  // turned a little outwards, so the flat of the ear shows from the side as well as the front
  const across = V(1, 0, -0.55 * (Math.sign(base[0]) || 1)).normalize();
  across.addScaledVector(dir, -across.dot(dir) / dir.lengthSq()).normalize();
  const front = across.clone().cross(dir).normalize();
  if (front.z < 0) front.negate();
  const rings = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, w = width * (t < 0.999 ? Math.pow(Math.sin(Math.PI * (0.2 + t * 0.76)), 0.85) : 0.06) * 0.5, thick = width * 0.085 * (1 - t * 0.6);
    const mid = a.clone().addScaledVector(dir, t);
    return Array.from({ length: sides }, (_, j) => {
      const q = (j / sides) * TAU, u = Math.cos(q), v = Math.sin(q);
      return mid.clone().addScaledVector(across, u * w).addScaledVector(front, v * thick - (1 - u * u) * w * (v > 0 ? 0.75 : 0.5) + w * 0.25);
    });
  });
  const g = loft(rings, { capStart: true, capEnd: true });
  const mid = a.clone().addScaledVector(dir, 0.5);
  const leaf = dress(g, (p) => {
    const d = p.clone().sub(a), t = d.dot(dir) / dir.lengthSq(), w = width * Math.sin(Math.PI * (0.2 + clamp01(t) * 0.76)) * 0.5;
    const off = p.clone().sub(mid).addScaledVector(across, 0);
    const u = d.dot(across) / Math.max(1e-4, w), f = off.addScaledVector(dir, -(t - 0.5)).dot(front) - w * 0.25 + (1 - u * u) * w * 0.62;
    return f > 0 && Math.abs(u) < 0.72 && t > 0.08 && t < 0.86 ? inner : colour;
  }, rig);
  leaf.userData.keep = true; // two small leaves: without them a far head reads wrong
  return leaf;
}
// locks of hair hanging from a line (manes, tail tassels, shaggy skirts)
function locks(out, along, { count = 24, length = 0.25, width = 0.05, side = 1, fall = [0.1, -1, -0.1], colour = D, rig = () => [0, 0, 0, 0], seed = 3, jitter = 0 } = {}) {
  const pts = curveThrough(along, count);
  const d = V(...fall).normalize();
  for (let i = 0; i < count; i++) {
    const k = hash(seed + i * 7.7), p = pts[i], len = length * (0.65 + 0.7 * k);
    p.y += (hash(seed * 3 + i * 1.3) - 0.5) * jitter; // roots at different heights: no ruled edge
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
function legs(prims, extras, { x, front, hind, skinned = 2, colour = [B, B, D], hoof = HOOF, hoofR = 1.45, xh = x, paw = false }) {
  const hips = [];
  [front, front, hind, hind].forEach((joints, i) => {
    const id = i + 1, side = i % 2 ? 1 : -1, px = side * (i < 2 ? x : xh);
    const [hy] = joints[0], [ky] = joints[1];
    const weight = (y) => clamp01((hy - y) / Math.max(0.05, hy - ky));
    hips.push(V(px, joints[0][0], joints[0][1]));
    for (let j = 0; j < skinned; j++) {
      const [y0, z0, r0] = joints[j], [y1, z1, r1] = joints[j + 1];
      prims.push({ a: [px, y0, z0], b: [px, y1, z1], r: [r0, r1], sx: j ? 0.9 : 0.72, k: 0.07, c: j ? colour[1] : colour[0],
        rig: [[0, id, j ? weight(y0) : 0, 0], [0, id, weight(y1), 0]], leg: id });
    }
    // shank: from just inside the skin down to the fetlock
    const rest = joints.slice(skinned);
    const [ty, tz, tr] = rest[0], [by, bz] = rest[1];
    const pts = [[px, ty + (ty - by) * 0.18, tz - (bz - tz) * 0.18], ...rest.map(([y, z]) => [px, y, z])];
    const radii = [tr * 0.74, ...rest.map(([, , r]) => r)];
    const n = pts.length - 1, fine = [], fr = [];
    const cuts = coarse ? 1 : 3;
    for (let j = 0; j < n; j++) {
      for (let s = 0; s < cuts; s++) {
        const t = s / cuts;
        fine.push(V(...pts[j]).lerp(V(...pts[j + 1]), t));
        // joints swell a little
        fr.push((radii[j] + (radii[j + 1] - radii[j]) * t) * (cuts > 1 && s === 0 && j > 0 ? 1.1 : s === 1 ? 0.94 : 1));
      }
    }
    fine.push(V(...pts[n])); fr.push(radii[n]);
    const shank = dress(tube(fine, fr, { sides: coarse ? 4 : 8, sx: 0.88, capStart: false }), (q) => (q.y > ty * 0.72 ? colour[1] : colour[2]), (q) => [0, id, weight(q.y), 0]);
    shank.userData.leg = true;
    extras.push(shank);
    const [fy, fz, rr] = rest[rest.length - 1];
    const toe = Math.min(rr, 0.065);
    const foot = dress(tube([V(px, fy + 0.012, fz), V(px, Math.max(0.01, fy * 0.55), fz + toe * 0.2), V(px, Math.max(0.005, fy - rr * 0.6), fz + toe * 0.38), V(px, 0, fz + toe * 0.62)],
      paw ? [rr * 0.82, rr * 0.9, rr * 1.0, rr * 0.9] : [rr * 1.0, rr * 1.06, rr * 1.24, rr * hoofR], { sides: coarse ? 5 : 10 }), hoof, [0, id, 1, 0]);
    foot.userData.leg = true;
    extras.push(foot);
  });
  return hips;
}
// neck weight for things along the neck: 0 at its base, 1 from the poll on
const neckW = (base, top) => {
  const a = V(...base), ab = V(...top).sub(a), l2 = ab.lengthSq(), q = V();
  return (p) => [clamp01(q.copy(p).sub(a).dot(ab) / l2), 0, 0, 0];
};
const HEAD = [1, 0, 0, 0];
// how much the head lifts on the poll (spec.poll) while the neck goes down, as a share of the neck's turn
const NOD = 0.34;

function eyes(out, x, y, z, r, rig) {
  for (const s of [-1, 1]) out.push(dress(new THREE.IcosahedronGeometry(r, 1).translate(s * x, y, z), EYE, rig));
}

/* ---------- manes ---------- */
// crest: [[y, z], ...] from the withers to the poll. The hair falls `length` down one side, lying on the
// skin, or stands up from it (`upright`, as a donkey's or a zebra's). Every point moves with the neck
// exactly as the skin under it does, so that no strand sinks in when the head goes down.
function maneOn(spec, skinned, extras, detail) {
  const m = spec.mane;
  if (!m) return;
  const cast = caster(skinned);
  const crest = new THREE.CatmullRomCurve3(m.crest.map(([y, z]) => V(0, y, z)));
  // (fewer, broader strands from a little way off)
  const count = Math.round((m.count || 56) * [1, 0.65, 0.35, 0.25][detail]), side = m.side || 1, parts = [7, 4, 3, 2][detail]; // one side carries most of it
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count, c = crest.getPoint(t), along = crest.getTangent(t);
    const top = cast(V(0, c.y + 1, c.z), V(0, -1, 0));
    if (top) c.y = Math.max(c.y - 0.05, top.p.y);
    // (on the other side only a short ragged edge of it shows over the crest)
    const k = hash(i * 7.31), s = k > 0.8 && !m.upright ? -side : side, w = (m.width || 0.022) * [1, 1.4, 2.4, 3.4][detail];
    const len = m.length * (0.65 + 0.6 * k) * (s === side ? 1 : 0.3);
    // out of the crest, over the side of the neck and down; or straight up from it
    const down = m.upright ? V(0, along.z, -along.y).normalize() : V(0, -1, 0).addScaledVector(along, along.y).normalize();
    const left = [], right = [], at = [], weight = [];
    let held = top?.neck ?? 0;
    for (let j = 0; j <= parts; j++) {
      const u = j / parts, q = c.clone().addScaledVector(down, len * u);
      if (!m.upright) q.z -= len * u * u * 0.22;
      const hit = j && !m.upright ? cast(V(s * 2, q.y, q.z), V(-s, 0, 0)) : null;
      // stand clear of the skin: the chords between these points must not sink into it
      if (hit) { q.copy(hit.p).addScaledVector(hit.n, 0.017 + 0.012 * u * k); held = hit.neck; }
      else if (m.upright) q.x += (hash(i * 3.7) - 0.5) * 0.024 + (i % 2 ? 0.006 : -0.006);
      else q.setX(s * 0.016 * j);
      if (!j) q.y += m.upright ? -0.015 : 0.02;
      const half = along.clone().multiplyScalar(w * (1 - u * u * 0.85));
      left.push(q.clone().add(half)); right.push(q.clone().sub(half));
      at.push(q); weight.push(held);
    }
    extras.push(dress(ribbon(left, right, { thickness: 0.004 }), D, (p) => {
      let best = 0;
      for (let j = 1; j < at.length; j++) if (p.distanceToSquared(at[j]) < p.distanceToSquared(at[best])) best = j;
      return [weight[best], 0, 0, 0];
    }));
  }
}

/* ---------- faces ---------- */
// Points found on the finished skin, so that eyes, nostrils and lips sit in it and not beside it.
//   eye: [y, z, radius]   nose: [x, y, size] (seen from in front)   mouth: [[y, z], ...] from the muzzle back
function faceOn(spec, skinned, extras) {
  const f = spec.face;
  if (!f) return;
  const cast = caster(skinned);
  const [ey, ez, r] = f.eye;
  for (const s of [-1, 1]) {
    const hit = cast(V(s * 2, ey, ez), V(-s, 0, 0));
    if (!hit) continue;
    const { p, n } = hit;
    const at = p.clone().addScaledVector(n, -r * 0.42);
    extras.push(dress(new THREE.SphereGeometry(r, 10, 7).scale(1, 0.86, 1).translate(at.x, at.y, at.z), f.iris || EYE, HEAD));
    // a cat's upright slit, set on the front of the eyeball
    if (f.slit) {
      const look = n.clone().add(V(0, 0, 0.7)).normalize(), on = at.clone().addScaledVector(look, r * 0.93);
      extras.push(limb([[on.x, on.y + r * 0.56, on.z], [on.x + look.x * r * 0.1, on.y, on.z + look.z * r * 0.1], [on.x, on.y - r * 0.56, on.z]], r * 0.17, r * 0.17, EYE, HEAD, { sides: 4, n: 4 }));
    }
    // the upper lid and a soft ridge of brow over it, and the light caught in the eye
    if (f.plain) continue;
    const fwd = V(0, 0, 1).addScaledVector(n, -n.z).normalize(), up = fwd.clone().cross(n).normalize();
    if (up.y < 0) up.negate();
    const arc = (lift, out, wide) => Array.from({ length: 7 }, (_, i) => {
      const u = i / 6 - 0.5;
      return p.clone().addScaledVector(fwd, u * r * wide).addScaledVector(up, r * lift * (1 - 2.6 * u * u) + r * 0.12).addScaledVector(n, r * out * (1 - 1.6 * u * u)).toArray();
    });
    extras.push(limb(arc(0.82, 0.3, 2.6), r * 0.34, r * 0.3, f.lid || B, HEAD, { sides: 5, n: 8 }));
    extras.push(limb(arc(-0.78, 0.2, 2.2), r * 0.16, r * 0.14, f.lid || B, HEAD, { sides: 4, n: 8 }));
    const g = p.clone().addScaledVector(n, r * 0.56).addScaledVector(up, r * 0.22).addScaledVector(fwd, r * 0.2);
    extras.push(dress(new THREE.IcosahedronGeometry(r * 0.15, 0).translate(g.x, g.y, g.z), GLINT, HEAD));
  }
  if (f.nose) {
    // [x, y, size, z of the muzzle, how far round to the sides they look]
    const [nx, ny, size, nz, slant = 0.5] = f.nose;
    for (const s of [-1, 1]) {
      const dir = V(-s * slant, 0, -1).normalize();
      const hit = cast(V(s * nx, ny, nz).addScaledVector(dir, -6), dir);
      if (!hit) continue;
      const g = new THREE.SphereGeometry(size, 8, 6).scale(0.7, 1, 0.5);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), hit.n));
      g.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(hit.n, -s * 0.5));
      const at = hit.p.clone().addScaledVector(hit.n, -size * 0.28);
      extras.push(dress(g.translate(at.x, at.y, at.z), NOSTRIL, HEAD));
    }
  }
  if (f.mouth) {
    for (const s of [-1, 1]) {
      const pts = [];
      for (const [y, z] of f.mouth) {
        const hit = cast(V(s * 2, y, z), V(-s, 0, 0));
        if (hit) pts.push(hit.p.addScaledVector(hit.n, 0.001).toArray());
      }
      if (pts.length > 1) extras.push(limb(pts, f.lip || 0.0055, (f.lip || 0.0055) * 0.6, f.lipColour || LIP, HEAD, { sides: 4, n: 10 }));
    }
  }
}

// the first triangle of an indexed geometry met from `origin` along `dir` (both sides count)
function ruffOn(spec, skinned, extras, detail) {
  const r = spec.ruff;
  if (!r) return;
  const cast = caster(skinned);
  const count = Math.round(r.count * [1, 0.6, 0.3, 0.16][detail]), wide = r.width * [1, 1.35, 2, 2.8][detail];
  const axis = V(), from = V(), dir = V();
  for (let i = 0; i < count; i++) {
    // a golden-angle spiral from the face back to the chest spreads them evenly
    const t = (i + 0.5) / count, a = i * 2.39996 + hash(i * 1.9) * 0.5, k = hash(i * 7.31);
    r.axis(t, axis);
    from.set(Math.sin(a), Math.cos(a), 0);
    const hit = cast(from.clone().multiplyScalar(0.9).add(axis), from.clone().negate());
    if (!hit || hit.p.distanceTo(axis) > r.reach) continue;
    // lying back and down along the hide, lifting a little off it
    const lift = r.lift ?? 1;
    dir.set(0, -0.75, -1).addScaledVector(hit.n, -dir.dot(hit.n)).normalize();
    const side = hit.n.clone().cross(dir).normalize().multiplyScalar(wide * (0.7 + 0.6 * k));
    const len = r.length * (0.6 + 0.7 * k) * (0.55 + 0.75 * t);
    const root = hit.p.clone().addScaledVector(hit.n, -0.004);
    const mid = root.clone().addScaledVector(dir, len * 0.55).addScaledVector(hit.n, (0.018 + 0.016 * k) * lift);
    const tip = root.clone().addScaledVector(dir, len).addScaledVector(hit.n, (0.012 + 0.03 * k) * lift);
    tip.y -= len * 0.18;
    const flat = side.clone().multiplyScalar(0.08);
    const g = ribbon([root.clone().add(side), mid.clone().add(side.clone().multiplyScalar(0.7)), tip.clone().add(flat)],
      [root.clone().sub(side), mid.clone().sub(side.clone().multiplyScalar(0.7)), tip.clone().sub(flat)]);
    extras.push(dress(g, r.face && t < 0.3 + 0.12 * k ? r.face : hash(i * 3.17) > 0.68 ? r.light : r.colour, [hit.neck, 0, 0, 0]));
  }
}
// a beard: locks hanging from the underside of jaw and throat, rooted on the skin itself
function beardOn(spec, skinned, extras, detail) {
  const m = spec.beard;
  if (!m) return;
  const cast = caster(skinned);
  const count = Math.round(m.count * [1, 0.6, 0.3, 0.16][detail]), wide = m.width * [1, 1.5, 2.6, 4][detail];
  for (let i = 0; i < count; i++) {
    const t = (i + hash(i * 2.3)) / count, k = hash(i * 7.31), x = (hash(i * 5.1) - 0.5) * 2 * m.spread;
    const hit = cast(V(x, -1, lerp(m.z0, m.z1, t)), V(0, 1, 0));
    if (!hit) continue;
    const len = m.length * (0.6 + 0.8 * k) * Math.sin(Math.PI * (0.15 + 0.7 * t));
    const root = hit.p.clone().add(V(0, 0.01, 0));
    const mid = root.clone().add(V(x * 0.15, -len * 0.55, -len * 0.12)), tip = root.clone().add(V(x * 0.25, -len, -len * 0.3));
    const half = V(wide * 0.35, 0, wide), thin = half.clone().multiplyScalar(0.12);
    extras.push(dress(ribbon([root.clone().add(half), mid.clone().add(half.clone().multiplyScalar(0.7)), tip.clone().add(thin)],
      [root.clone().sub(half), mid.clone().sub(half.clone().multiplyScalar(0.7)), tip.clone().sub(thin)]), k > 0.55 ? m.colour : m.light, [hit.neck, 0, 0, 0]));
  }
}
function caster(geo) {
  const p = geo.attributes.position, idx = geo.index, n = geo.attributes.normal, w = geo.attributes.rig;
  const count = idx ? idx.count : p.count;
  const a = V(), b = V(), c = V(), hit = V(), ray = new THREE.Ray(), bary = V();
  return (origin, dir) => {
    ray.set(origin, dir);
    let best = 1e9, found = null;
    for (let i = 0; i < count; i += 3) {
      const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
      a.fromBufferAttribute(p, i0); b.fromBufferAttribute(p, i1); c.fromBufferAttribute(p, i2);
      if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
      const d = hit.distanceToSquared(origin);
      if (d >= best) continue;
      best = d;
      THREE.Triangle.getBarycoord(hit, a, b, c, bary);
      const nn = V().fromBufferAttribute(n, i0).multiplyScalar(bary.x).addScaledVector(V().fromBufferAttribute(n, i1), bary.y).addScaledVector(V().fromBufferAttribute(n, i2), bary.z).normalize();
      found = { p: hit.clone(), n: nn, neck: w ? w.getX(i0) * bary.x + w.getX(i1) * bary.y + w.getX(i2) * bary.z : 0 };
    }
    return found;
  };
}

/* ---------- lying down ---------- */
// The body comes down by `drop` and the legs fold under it: forelegs on the knees with the shanks
// turned back, hind legs with the thigh forward and the lower leg lying beside the belly.
function couch(spec, { drop, x, front, hind, r = 0.085, camel = false }) {
  spec.prims = spec.prims.filter((q) => !q.leg).map((q) => ({ ...q, a: [q.a[0], q.a[1] - drop, q.a[2]], ...(q.b ? { b: [q.b[0], q.b[1] - drop, q.b[2]] } : {}) }));
  spec.extras = spec.extras.filter((g) => !g.userData.leg);
  for (const g of spec.extras) {
    g.translate(0, -drop, 0);
    // a tail that hung to the hocks now lies along the ground
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.03) p.setY(i, 0.03 + (p.getY(i) - 0.03) * 0.04);
  }
  spec.neck = spec.neck.clone().setY(spec.neck.y - drop);
  spec.tail = spec.tail.clone().setY(spec.tail.y - drop);
  if (spec.poll) spec.poll = [0, spec.poll[1] - drop, spec.poll[2]];
  if (spec.mane) spec.mane = { ...spec.mane, crest: spec.mane.crest.map(([y, z]) => [y - drop, z]) };
  if (spec.face) {
    const f = spec.face;
    spec.face = { ...f, eye: [f.eye[0] - drop, f.eye[1], f.eye[2]], nose: f.nose && [f.nose[0], f.nose[1] - drop, ...f.nose.slice(2)], mouth: f.mouth?.map(([y, z]) => [y - drop, z]) };
  }
  const colour = B;
  spec.low = drop; // (a coat's tone() reads heights as if standing)
  for (const s of [-1, 1]) {
    const fy = front[0] - drop, hy = hind[0] - drop;
    if (camel) {
      // as a camel really rests: knees to the ground before the breast, the forearm over the folded
      // cannon; behind, the thigh forward, the hock out to the rear and the long cannon lying forward
      // beside the belly. Calloused knees and broad pads, all one skin with the body.
      const fx = s * x * 0.98, hx = s * x * 1.6;
      spec.prims.push(
        { a: [s * x, fy + 0.05, front[1] - 0.04], b: [fx, 0.13, front[1] + 0.3], r: [0.15, 0.095], sx: 0.85, k: 0.06, c: colour },
        { a: [fx, 0.11, front[1] + 0.31], r: [0.098], sx: 0.95, k: 0.02, c: D },
        { a: [fx, 0.09, front[1] + 0.26], b: [s * x * 1.3, 0.062, front[1] - 0.06], r: [0.07, 0.05], k: 0.025, c: colour },
        { a: [s * x * 1.3, 0.048, front[1] - 0.08], b: [s * x * 1.32, 0.04, front[1] - 0.17], r: [0.05, 0.056], sx: 1.25, k: 0.015, c: D },
        { a: [s * x * 0.9, hy + 0.02, hind[1] + 0.02], b: [s * x * 1.45, 0.24, hind[1] + 0.4], r: [0.2, 0.13], sx: 0.8, k: 0.07, c: colour },
        { a: [s * x * 1.45, 0.22, hind[1] + 0.38], b: [hx, 0.14, hind[1] - 0.2], r: [0.11, 0.08], k: 0.035, c: colour },
        { a: [hx, 0.13, hind[1] - 0.2], r: [0.092], k: 0.02, c: colour },
        { a: [hx, 0.085, hind[1] - 0.18], b: [s * x * 1.95, 0.062, hind[1] + 0.3], r: [0.062, 0.048], k: 0.02, c: colour },
        { a: [s * x * 1.95, 0.048, hind[1] + 0.31], b: [s * x * 1.98, 0.04, hind[1] + 0.42], r: [0.048, 0.056], sx: 1.25, k: 0.015, c: D },
      );
      continue;
    }
    // foreleg: down from the shoulder to the knee on the ground, the shank folded back under the chest
    spec.prims.push(
      { a: [s * x, fy, front[1]], b: [s * x * 1.05, r, front[1] + 0.18], r: [r * 1.7, r], k: 0.06, c: colour },
      { a: [s * x * 1.05, r * 0.8, front[1] + 0.18], b: [s * x * 0.95, r * 0.6, front[1] - 0.2], r: [r * 0.82, r * 0.55], k: 0.03, c: colour },
      // hind: thigh forward to the stifle, the cannon lying back along the ground
      { a: [s * x, hy, hind[1]], b: [s * x * 1.55, r * 1.5, hind[1] + 0.34], r: [r * 2.2, r * 1.25], k: 0.08, c: colour },
      { a: [s * x * 1.55, r * 1.1, hind[1] + 0.3], b: [s * x * 1.6, r * 0.7, hind[1] - 0.2], r: [r * 0.95, r * 0.6], k: 0.03, c: colour },
    );
    spec.extras.push(limb([[s * x * 0.95, r * 0.62, front[1] - 0.2], [s * x * 0.95, r * 0.55, front[1] - 0.29]], r * 0.55, r * 0.66, HOOF, [0, 0, 0, 0]));
    spec.extras.push(limb([[s * x * 1.6, r * 0.66, hind[1] - 0.2], [s * x * 1.62, r * 0.55, hind[1] - 0.29]], r * 0.55, r * 0.66, HOOF, [0, 0, 0, 0]));
  }
}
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
    { a: [0, 1.36, 1.12], b: [0, 1.27, 1.24], r: [0.158, 0.148], sx: 1.06, k: 0.05, c: B, rig: [HEAD, HEAD] },
    { a: [0.09, 1.34, 1.15], r: [0.072], k: 0.05, c: B, rig: [HEAD, HEAD] }, { a: [-0.09, 1.34, 1.15], r: [0.072], k: 0.05, c: B, rig: [HEAD, HEAD] },
    { a: [0, 1.29, 1.23], b: [0, 1.07, 1.45], r: [0.155, 0.125], sx: 0.98, k: 0.045, c: o.blaze ? L : B, rig: [HEAD, HEAD] },
    { a: [0.058, 1.04, 1.47], r: [0.082], k: 0.035, c: zebu ? D : L, rig: [HEAD, HEAD] }, { a: [-0.058, 1.04, 1.47], r: [0.082], k: 0.035, c: zebu ? D : L, rig: [HEAD, HEAD] },
    { a: [0, 1.0, 1.4], r: [0.088], k: 0.04, c: zebu ? D : L, rig: [HEAD, HEAD] },
  );
  if (zebu) prims.push({ a: [0, 1.38, 0.34], b: [0, 1.56, 0.2], r: [0.2, 0.09], sx: 0.62, k: 0.14, c: B });
  if (!zebu && !highland && !o.bull) prims.push({ a: [0, 0.66, -0.46], b: [0, 0.64, -0.34], r: [0.17, 0.15], k: 0.08, c: L });
  if (highland) {
    prims.push({ a: [0, 1.04, -0.4], b: [0, 1.02, 0.4], r: [0.44, 0.45], sx: 0.9, k: 0.1, c: B });
    locks(extras, [[0.34, 1.12, -0.8], [0.37, 1.1, 0], [0.3, 1.16, 0.55]], { count: 80, length: 0.5, width: 0.03, side: 1, colour: B, jitter: 0.22 });
    locks(extras, [[-0.34, 1.12, -0.8], [-0.37, 1.1, 0], [-0.3, 1.16, 0.55]], { count: 80, length: 0.5, width: 0.03, side: -1, colour: B, seed: 9, jitter: 0.22 });
    locks(extras, [[-0.14, 1.45, 1.22], [0, 1.52, 1.24], [0.14, 1.45, 1.22]], { count: 46, length: 0.24, width: 0.018, side: 0, fall: [0, -1, 0.55], colour: B, rig: () => HEAD, jitter: 0.04 });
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
  const face = { eye: [1.315, 1.255, 0.031], nose: [0.056, 1.06, 0.024, 1.52], mouth: [[0.975, 1.5], [0.968, 1.45], [0.985, 1.39], [1.02, 1.34]] };
  return { prims, extras, hips, face, neck: V(...neck), tail: V(0, 1.34, -0.98), graze: 1.18, couch: { drop: 0.5, x: 0.22, front: [0.95, 0.44], hind: [1.0, -0.62], r: 0.092 }, coat: o.coat || (highland ? 'shag' : 'hair'), cell: 0.047, poll, height: 1.45 };
};

SPECIES.horse = (o = {}) => {
  const prims = [], extras = [], zebra = o.zebra, mule = o.mule;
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
    { a: [0, 1.5, 1.37], b: [0, 1.45, 1.4], r: [0.064, 0.056], sx: 1.05, k: 0.03, c: zebra ? D : o.blaze || mule ? L : D, rig: [HEAD, HEAD] },
  );
  const hips = legs(prims, extras, {
    x: 0.165, xh: 0.175,
    front: [[1.17, 0.47, 0.155], [0.78, 0.5, 0.082], [0.5, 0.515, 0.048], [0.17, 0.52, 0.034], [0.085, 0.555, 0.045]],
    hind: [[1.26, -0.55, 0.22], [0.9, -0.45, 0.115], [0.6, -0.72, 0.062], [0.18, -0.65, 0.037], [0.085, -0.6, 0.046]],
    colour: [B, B, o.socks ? L : o.points === false ? B : D], hoofR: 1.45,
  });
  const along = neckW([0, 1.3, 0.6], [0, 1.82, 1.02]);
  if (!zebra) {
    locks(extras, [[-0.02, 1.96, 1.08], [0.02, 1.95, 1.12]], { count: 9, length: 0.17, width: 0.015, side: 0, fall: [0, -0.7, 0.7], colour: D, rig: () => HEAD });
  }
  // tail: a short dock and long hair
  const tw = (q) => [0, 0, 0, clamp01((1.45 - q.y) / 0.75)];
  extras.push(limb([[0, 1.42, -0.86], [0, 1.36, -1.0], [0, 1.18, -1.06]], 0.06, 0.04, zebra ? B : D, tw));
  locks(extras, [[0, 1.42, -0.9], [0, 1.34, -1.04], [0, 1.15, -1.08]], { count: zebra ? 14 : 40, length: zebra ? 0.34 : 0.72, width: 0.022, side: 0, fall: [0, -1, -0.1], colour: D, rig: tw, seed: 11 });
  for (const s of [-1, 1]) extras.push(mule ? ear([s * 0.072, 1.9, 1.02], [s * 0.16, 2.24, 0.96], 0.11, B, HEAD) : ear([s * 0.072, 1.9, 1.02], [s * 0.115, 2.09, 1.01], zebra ? 0.1 : 0.08, B, HEAD));
  const mane = zebra ? { crest: [[1.52, 0.4], [1.75, 0.72], [1.94, 1.0]], length: 0.13, count: 80, width: 0.012, upright: true }
    : { crest: [[1.52, 0.4], [1.77, 0.72], [1.95, 0.98]], length: o.shaggy ? 0.4 : mule ? 0.13 : 0.25, count: 66, width: 0.024, upright: mule };
  const face = { eye: [1.765, 1.17, 0.027], nose: [0.028, 1.475, 0.019, 1.43, 0.75], mouth: [[1.418, 1.42], [1.425, 1.39], [1.45, 1.35], [1.485, 1.31]], lid: zebra ? D : B };
  return { prims, extras, hips, face, mane, neck: V(...neck), tail: V(0, 1.42, -0.88), graze: 1.52, poll: [0, 1.84, 1.06], coat: o.coat || 'hair', cell: 0.043, height: 1.6 };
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
  extras.push(limb([[0, 0.76, -0.52], [0, 0.66, -0.575], [0, 0.54, -0.55]], 0.06, 0.035, B, (q) => [0, 0, 0, clamp01((0.78 - q.y) / 0.25)]));
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.075, 0.97, 0.53], [s * 0.21, 0.93, 0.5], 0.07, D, HEAD));
    if (o.horns) extras.push(limb([[s * 0.05, 1.02, 0.55], [s * 0.13, 1.06, 0.47], [s * 0.17, 0.98, 0.41], [s * 0.19, 0.9, 0.49]], 0.03, 0.008, HORN, HEAD));
  }
  const face = { eye: [0.935, 0.625, 0.018], nose: [0.016, 0.838, 0.009, 0.79, 0.8], mouth: [[0.802, 0.775], [0.812, 0.745], [0.835, 0.705]], lid: D };
  return { prims, extras, hips, face, neck: V(...neck), tail: V(0, 0.78, -0.55), graze: 1.35, poll: [0, 0.94, 0.54], coat: 'wool', cell: 0.032, height: 0.95 };
};

SPECIES.goat = (o = {}) => {
  // `desert`: the long-haired, lop-eared goat of Arabia, North Africa and the Indian hills
  const prims = [], extras = [], mountain = o.mountain, ram = o.bighorn, desert = o.desert;
  prims.push(
    { a: [0, 0.64, -0.28], b: [0, 0.63, 0.2], r: [0.2, 0.21], sx: 0.82, k: 0.08, c: B },
    { a: [0, 0.57, -0.14], b: [0, 0.57, 0.08], r: [0.19, 0.19], sx: 0.92, k: 0.1, c: B }, // a round belly, not an antelope's
    { a: [0, 0.68, -0.36], r: [0.17], k: 0.08, c: B },
    { a: [0, 0.67, 0.28], b: [0, 0.72, 0.36], r: [0.18, 0.12], sx: 0.8, k: 0.08, c: B },
    { a: [0, 0.72, 0.32], b: [0, 0.98, 0.54], r: [0.12, 0.07], sx: 0.72, k: 0.06, c: B, rig: [[0.1, 0, 0, 0], [0.9, 0, 0, 0]] },
    { a: [0, 1.01, 0.56], r: [0.075], k: 0.03, c: B, rig: [HEAD, HEAD] },
    { a: [0, 1.0, 0.6], b: [0, 0.89, 0.76], r: [0.058, 0.035], k: 0.025, c: D, rig: [HEAD, HEAD] },
  );
  const hips = legs(prims, extras, {
    x: 0.11, xh: 0.12, skinned: 1, hoofR: 1.35,
    front: [[0.6, 0.24, 0.11], [0.33, 0.25, 0.044], [0.16, 0.26, 0.032], [0.05, 0.27, 0.031]],
    hind: [[0.66, -0.33, 0.13], [0.37, -0.27, 0.05], [0.23, -0.38, 0.036], [0.05, -0.33, 0.032]],
    colour: [B, B, D],
  });
  // the mountain goat is all shoulder and shag; the ram is thickset, with a pale rump patch
  if (mountain) prims.push({ a: [0, 0.78, 0.12], b: [0, 0.8, 0.26], r: [0.17, 0.15], sx: 0.75, k: 0.1, c: B }, { a: [0, 0.57, -0.24], b: [0, 0.57, 0.22], r: [0.19, 0.2], sx: 0.85, k: 0.08, c: B });
  if (ram) prims.push({ a: [0, 0.64, -0.24], b: [0, 0.65, 0.22], r: [0.22, 0.23], sx: 0.84, k: 0.08, c: B }, { a: [0, 0.7, -0.47], r: [0.12], k: 0.05, c: L }, { a: [0, 0.96, 0.7], r: [0.05], sx: 1.1, k: 0.025, c: L, rig: [HEAD, HEAD] });
  extras.push(limb([[0, 0.78, -0.5], [0, 0.86, -0.56], [0, 0.93, -0.55]], 0.04, 0.012, ram ? D : B, [0, 0, 0, 0.7]));
  if (!ram) locks(extras, [[-0.008, 0.905, 0.665], [0.008, 0.89, 0.705]], { count: 22, length: mountain ? 0.13 : 0.085, width: 0.008, side: 0, fall: [0, -1, -0.12], colour: mountain ? B : D, rig: () => HEAD });
  if (mountain) for (const s of [-1, 1]) locks(extras, [[s * 0.17, 0.6, -0.34], [s * 0.19, 0.58, 0], [s * 0.15, 0.62, 0.28]], { count: 60, length: 0.16, width: 0.012, side: s, colour: B, seed: 5 + s, jitter: 0.1 });
  if (desert) for (const s of [-1, 1]) locks(extras, [[s * 0.15, 0.62, -0.36], [s * 0.165, 0.58, -0.05], [s * 0.13, 0.63, 0.28]], { count: 34, length: 0.19, width: 0.016, side: s, colour: B, seed: 15 + s, jitter: 0.12 });
  for (const s of [-1, 1]) {
    extras.push(desert ? ear([s * 0.062, 1.02, 0.56], [s * 0.125, 0.83, 0.6], 0.08, D, HEAD) : ear([s * 0.06, 1.02, 0.55], [s * 0.19, 0.95, 0.53], 0.06, D, HEAD));
    if (ram) extras.push(limb([[s * 0.04, 1.06, 0.56], [s * 0.13, 1.14, 0.47], [s * 0.2, 1.06, 0.37], [s * 0.22, 0.93, 0.42], [s * 0.2, 0.89, 0.55], [s * 0.19, 0.96, 0.63]], 0.052, 0.012, fixed('#9c8258'), HEAD, { sides: 8, n: 20 }));
    else if (mountain) extras.push(limb([[s * 0.03, 1.07, 0.55], [s * 0.05, 1.17, 0.52], [s * 0.065, 1.23, 0.47]], 0.018, 0.004, fixed('#2a2420'), HEAD));
    else extras.push(limb([[s * 0.035, 1.07, 0.56], [s * 0.07, 1.18, 0.5], [s * 0.11, 1.22, 0.41], [s * 0.15, 1.2, 0.33]], 0.028, 0.006, fixed(desert ? '#766650' : '#8a7858'), HEAD));
  }
  const face = { eye: [1.005, 0.63, 0.016], nose: [0.012, 0.902, 0.007, 0.79, 0.8], mouth: [[0.872, 0.77], [0.882, 0.745], [0.91, 0.7]] };
  return { prims, extras, hips, face, neck: V(0, 0.7, 0.26), tail: V(0, 0.78, -0.5), graze: 1.35, poll: [0, 1.0, 0.56], coat: mountain ? 'shag' : 'hair', cell: 0.028, height: 1.0 };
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
  const face = { eye: [hy + 0.012, hz + 0.055, 0.019], nose: [0.014, hy - 0.15, 0.008, hz + 0.29, 0.8], mouth: [[hy - 0.186, hz + 0.27], [hy - 0.172, hz + 0.23], [hy - 0.14, hz + 0.17]] };
  return { prims, extras, hips, face, neck: V(...neck), tail: V(0, 1.06, -0.62), graze: 1.55, poll: [0, hy, hz], coat: o.coat || 'hair', cell: 0.031, height: 1.55 };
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
  const face = { eye: [1.825, 1.28, 0.026], nose: [0.052, 1.43, 0.022, 1.66, 0.8], mouth: [[1.31, 1.62], [1.33, 1.55], [1.37, 1.48]] };
  return { prims, extras, hips, face, neck: V(...neck), tail: V(0, 1.66, -1.02), graze: 0.75, coat: 'hair', cell: 0.05, height: 2.3 };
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
  for (const [x, z] of [[0.48, 0.72], [-0.48, 0.72], [0.47, -1.03], [-0.47, -1.03]]) {
    for (let i = -1; i <= 1; i++) {
      const g = dress(new THREE.SphereGeometry(0.052, 7, 5).scale(1, 1.15, 0.5).translate(x + i * 0.11, 0.085, z + 0.268 - Math.abs(i) * 0.03), fixed('#b9ad98'), [0, 0, 0, 0]);
      g.userData.leg = true;
      extras.push(g);
    }
  }
  return {
    face: { eye: [2.55, 2.02, 0.045] },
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
  locks(extras, [[0, 2.96, 0.45], [0, 3.76, 0.89], [0, 4.76, 1.39]], { count: coarse ? 60 : 140, length: 0.1, width: 0.024, side: 0, fall: [0, 0.3, -1], colour: fixed('#6a3c1c'), rig: along });
  const tw = (q) => [0, 0, 0, clamp01((2.4 - q.y) / 1.0)];
  extras.push(limb([[0, 2.42, -0.92], [0, 2.0, -1.04], [0, 1.4, -1.02]], 0.05, 0.025, B, tw));
  locks(extras, [[-0.03, 1.46, -1.02], [0.03, 1.46, -1.02]], { count: 12, length: 0.55, width: 0.02, side: 0, colour: D, rig: () => [0, 0, 0, 1] });
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.11, 4.82, 1.43], [s * 0.36, 4.9, 1.36], 0.1, B, t1));
    extras.push(limb([[s * 0.06, 4.86, 1.5], [s * 0.085, 5.03, 1.46], [s * 0.095, 5.12, 1.44]], 0.028, 0.034, D, t1, { n: 4 }));
  }
  const face = { eye: [4.755, 1.62, 0.033], nose: [0.028, 4.46, 0.012, 2.0, 0.8], mouth: [[4.395, 1.98], [4.405, 1.93], [4.45, 1.86]] };
  return { prims, extras, hips, face, neck: V(...neck), tail: V(0, 2.42, -0.92), graze: 0.12, coat: 'giraffe', cell: 0.064, height: 5.1 };
};

SPECIES.camel = (o = {}) => {
  const prims = [], extras = [], two = o.bactrian;
  const neck = [0, 1.62, 0.6];
  const t1 = [1, 0, 0, 0];
  // a deep chest, a belly drawn up towards the loins and a lean sloping quarter, not one round barrel
  prims.push(
    { a: [0, 1.52, 0.06], b: [0, 1.48, 0.44], r: [0.4, 0.36], sx: 0.76, k: 0.1, c: B },
    { a: [0, 1.62, -0.48], b: [0, 1.53, 0.06], r: [0.27, 0.39], sx: 0.78, k: 0.12, c: B },
    { a: [0, 1.66, -0.74], r: [0.22], sx: 0.86, k: 0.1, c: B },
    // the callus under the breast that he lies on
    { a: [0, 1.17, 0.3], b: [0, 1.15, 0.44], r: [0.09, 0.08], sx: 1.2, k: 0.06, c: D },
  );
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.15, 1.75, -0.62], r: [0.085], k: 0.09, c: B }, // the point of the hip
    { a: [s * 0.18, 1.66, 0.3], b: [s * 0.21, 1.38, 0.52], r: [0.13, 0.11], k: 0.08, c: B }, // shoulder
    { a: [s * 0.15, 1.56, -0.66], b: [s * 0.18, 1.3, -0.5], r: [0.17, 0.1], sx: 0.8, k: 0.08, c: B }, // thigh
  );
  if (two) {
    prims.push({ a: [0, 1.72, -0.42], b: [0, 2.2, -0.5], r: [0.3, 0.14], sx: 0.6, k: 0.18, c: B }, { a: [0, 1.75, 0.28], b: [0, 2.24, 0.36], r: [0.3, 0.14], sx: 0.6, k: 0.18, c: B });
    locks(extras, [[0.04, 1.5, 0.72], [0.02, 1.22, 1.1], [0.02, 1.62, 1.42]], { count: 30, length: 0.34, width: 0.026, side: 0, colour: D, rig: neckW([0, 1.62, 0.6], [0, 2.1, 1.5]) });
    locks(extras, [[-0.06, 2.3, 0.36], [0.06, 2.3, 0.36]], { count: 14, length: 0.3, width: 0.022, side: 0, colour: D });
  } else {
    prims.push({ a: [0, 1.76, -0.08], b: [0, 2.13, -0.19], r: [0.4, 0.14], sx: 0.6, k: 0.2, c: B });
    // the ragged hair under a dromedary's throat
    locks(extras, [[0, 1.24, 1.02], [0, 1.2, 1.2], [0, 1.44, 1.42]], { count: 26, length: 0.11, width: 0.014, side: 0, fall: [0, -1, -0.15], colour: D, rig: neckW([0, 1.62, 0.6], [0, 2.1, 1.5]) });
  }
  prims.push(
    // the U of a camel's neck
    { a: [0, 1.54, 0.66], b: [0, 1.34, 1.12], r: [0.25, 0.165], sx: 0.6, k: 0.08, c: B, rig: [[0, 0, 0, 0], [0.45, 0, 0, 0]] },
    { a: [0, 1.34, 1.12], b: [0, 1.65, 1.48], r: [0.165, 0.118], sx: 0.66, k: 0.06, c: B, rig: [[0.45, 0, 0, 0], [0.75, 0, 0, 0]] },
    { a: [0, 1.65, 1.48], b: [0, 2.14, 1.59], r: [0.118, 0.095], sx: 0.76, k: 0.05, c: B, rig: [[0.75, 0, 0, 0], t1] },
    // head: a small skull with heavy brows, a long face, deep jaw, soft split lip and loose lower lip
    { a: [0, 2.2, 1.62], r: [0.115], sx: 0.92, k: 0.045, c: B, rig: [t1, t1] },
    { a: [0.07, 2.262, 1.69], r: [0.043], k: 0.025, c: B, rig: [t1, t1] }, { a: [-0.07, 2.262, 1.69], r: [0.043], k: 0.025, c: B, rig: [t1, t1] },
    { a: [0, 2.19, 1.68], b: [0, 2.07, 1.98], r: [0.098, 0.066], sx: 0.78, k: 0.03, c: B, rig: [t1, t1] },
    { a: [0, 2.185, 1.86], r: [0.052], sx: 0.8, k: 0.03, c: B, rig: [t1, t1] }, // the arched nose
    { a: [0, 2.1, 1.63], b: [0, 2.0, 1.87], r: [0.08, 0.045], sx: 0.72, k: 0.03, c: B, rig: [t1, t1] },
    { a: [0.028, 2.043, 2.015], r: [0.043], k: 0.018, c: B, rig: [t1, t1] }, { a: [-0.028, 2.043, 2.015], r: [0.043], k: 0.018, c: B, rig: [t1, t1] },
    { a: [0, 1.977, 1.965], r: [0.032], sx: 1.15, k: 0.012, c: D, rig: [t1, t1] },
  );
  const hips = legs(prims, extras, {
    x: 0.2, xh: 0.18, skinned: 2, hoofR: 1.8, hoof: fixed('#6a5640'),
    front: [[1.5, 0.45, 0.19], [1.02, 0.52, 0.09], [0.68, 0.53, 0.072], [0.2, 0.54, 0.05], [0.07, 0.57, 0.058]],
    hind: [[1.62, -0.6, 0.23], [1.16, -0.45, 0.11], [0.76, -0.7, 0.07], [0.2, -0.62, 0.05], [0.07, -0.58, 0.058]],
    colour: [B, B, B],
  });
  extras.push(limb([[0, 1.68, -0.93], [0, 1.4, -1.04], [0, 1.0, -1.03]], 0.045, 0.024, B, (q) => [0, 0, 0, clamp01((1.66 - q.y) / 0.6)]));
  locks(extras, [[-0.02, 1.08, -1.03], [0.02, 1.08, -1.03]], { count: 10, length: 0.28, width: 0.018, side: 0, colour: D, rig: () => [0, 0, 0, 1] });
  for (const s of [-1, 1]) extras.push(ear([s * 0.075, 2.28, 1.58], [s * 0.125, 2.385, 1.53], 0.062, B, t1));
  const face = { eye: [2.222, 1.72, 0.023], lid: D, nose: [0.028, 2.062, 0.011, 2.07, 0.9], mouth: [[1.998, 2.04], [2.0, 1.995], [2.018, 1.94], [2.062, 1.885]], lip: 0.0042, lipColour: fixed('#4a3424'), iris: fixed('#24140a') };
  const spec = { prims, extras, hips, face, couch: { drop: 0.86, x: 0.2, front: [1.4, 0.46], hind: [1.5, -0.6], r: 0.095, camel: true }, neck: V(...neck), tail: V(0, 1.68, -0.93), graze: 0.95, coat: two ? 'wool' : 'camel', cell: 0.05, height: 2.4 };
  // sun-bleached flanks, a darker hump, nape and knees, pale under the belly, and patchy moulting wool
  spec.tone = (c, p, n, slots, mix) => {
    const y = p.y + (spec.low || 0), patchy = noise3(p.x * 3.2 + 7, p.y * 3.2, p.z * 3.2), fine = noise3(p.x * 13, p.y * 13 + 3, p.z * 13);
    mix(c, slots[1], 0.42 * smooth(1.86, 2.08, y) * (p.z < 0.5 ? 1 : 0.35) * (0.5 + patchy));
    mix(c, slots[2], 0.75 * smooth(-0.15, -0.8, n.y) * smooth(0.5, 1.0, y));
    mix(c, slots[1], 0.55 * smooth(0.5, 0.78, patchy * 0.7 + fine * 0.3));
    mix(c, slots[2], 0.35 * smooth(0.62, 0.85, 1 - patchy));
    if (!spec.low) mix(c, slots[1], 0.45 * smooth(0.82, 0.66, y) * smooth(0.5, 0.62, y)); // calloused knees
    if (p.z > 1.9 && y > 1.9) mix(c, slots[1], 0.28 * smooth(1.92, 2.0, p.z));
  };
  return spec;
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
  const face = { eye: [1.615, 0.585, 0.019], nose: [0.018, 1.525, 0.008, 0.77, 0.8], mouth: [[1.478, 0.745], [1.49, 0.715], [1.52, 0.67]] };
  return { prims, extras, hips, face, neck: V(...neck), tail: V(0, 1.04, -0.58), graze: 1.3, poll: [0, 1.6, 0.52], coat: 'fleece', cell: 0.033, height: 1.8 };
};

SPECIES.yak = (o = {}) => {
  const prims = [], extras = [], bison = o.bison, buffalo = false;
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
  if (!bison) {
    // the yak's skirt of long hair: its bulk is part of the body, only the ends hang loose
    for (const s of [-1, 1]) prims.push({ a: [s * 0.2, 0.8, -0.6], b: [s * 0.2, 0.82, 0.42], r: [0.2, 0.22], sx: 0.8, k: 0.12, c: [B, B] });
    for (const [y, w, n, len, seed] of [[0.8, 0.385, 90, 0.3, 3], [0.71, 0.35, 90, 0.26, 21], [0.9, 0.38, 50, 0.3, 33]]) {
      locks(extras, [[w - 0.03, y, -0.82], [w + 0.02, y - 0.03, 0], [w - 0.09, y + 0.04, 0.62]], { count: n, length: len, width: 0.018, side: 1, colour: D, seed, jitter: 0.13 });
      locks(extras, [[0.03 - w, y, -0.82], [-w - 0.02, y - 0.03, 0], [0.09 - w, y + 0.04, 0.62]], { count: n, length: len, width: 0.018, side: -1, colour: D, seed: seed + 6, jitter: 0.13 });
    }
    locks(extras, [[0, 1.27, -0.96], [0, 1.0, -1.09], [0, 0.82, -1.09]], { count: 90, length: 0.55, width: 0.016, side: 0, fall: [0, -1, -0.15], colour: D, rig: () => [0, 0, 0, 1], seed: 5 });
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
  const face = { eye: [hy - 0.02, 1.2, 0.027], nose: [0.045, hy - 0.265, 0.019, 1.52], mouth: [[hy - 0.335, 1.48], [hy - 0.325, 1.44], [hy - 0.29, 1.39]] };
  return { prims, extras, hips, face, neck: V(...neck), tail: V(0, 1.28, -0.95), graze: 0.85, coat: bison ? 'wool' : 'shag', cell: 0.05, height: bison ? 1.85 : 1.55 };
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
  return {
    face: { eye: [1.32, 0.52, 0.016] },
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


/* ---------- the working animals of the villages ---------- */
// dorsal stripe, shoulder cross, mealy belly and eye rings: what tells a donkey from a small horse
SPECIES.donkey = () => {
  const prims = [], extras = [];
  prims.push(
    { a: [0, 0.9, -0.34], b: [0, 0.89, 0.24], r: [0.232, 0.228], sx: 0.84, k: 0.1, c: B },
    { a: [0, 0.85, -0.12], b: [0, 0.85, 0.06], r: [0.245, 0.245], sx: 0.9, k: 0.12, c: B },
    { a: [0, 0.98, -0.5], b: [0, 0.96, -0.32], r: [0.19, 0.228], sx: 0.9, k: 0.09, c: B },
    { a: [0.11, 1.1, -0.42], r: [0.066], k: 0.07, c: B }, { a: [-0.11, 1.1, -0.42], r: [0.066], k: 0.07, c: B },
    { a: [0, 0.9, 0.3], b: [0, 0.97, 0.42], r: [0.215, 0.175], sx: 0.76, k: 0.08, c: B },
    { a: [0, 1.085, 0.22], b: [0, 1.075, 0.36], r: [0.055, 0.085], sx: 0.8, k: 0.1, c: B },
    { a: [0, 1.0, 0.45], b: [0, 1.24, 0.66], r: [0.168, 0.112], sx: 0.55, k: 0.08, c: B, rig: [[0, 0, 0, 0], [0.55, 0, 0, 0]] },
    { a: [0, 1.24, 0.66], b: [0, 1.42, 0.8], r: [0.112, 0.088], sx: 0.62, k: 0.06, c: B, rig: [[0.55, 0, 0, 0], [0.92, 0, 0, 0]] },
    // a big head for so small a beast: broad forehead, deep jaw, long face, blunt pale muzzle
    { a: [0, 1.43, 0.85], b: [0, 1.35, 0.93], r: [0.098, 0.104], sx: 0.92, k: 0.045, c: B, rig: [HEAD, HEAD] },
    { a: [0, 1.36, 0.88], b: [0, 1.22, 0.98], r: [0.084, 0.058], sx: 0.8, k: 0.045, c: B, rig: [HEAD, HEAD] },
    { a: [0, 1.35, 0.95], b: [0, 1.16, 1.09], r: [0.086, 0.061], sx: 0.86, k: 0.035, c: B, rig: [HEAD, HEAD] },
    { a: [0, 1.14, 1.105], b: [0, 1.1, 1.128], r: [0.066, 0.058], sx: 1.04, k: 0.024, c: L, rig: [HEAD, HEAD] },
  );
  const hips = legs(prims, extras, {
    x: 0.122, xh: 0.128, hoofR: 1.34,
    front: [[0.92, 0.33, 0.108], [0.6, 0.355, 0.056], [0.38, 0.365, 0.035], [0.13, 0.372, 0.026], [0.07, 0.398, 0.033]],
    hind: [[0.98, -0.44, 0.152], [0.69, -0.345, 0.078], [0.46, -0.54, 0.043], [0.14, -0.49, 0.028], [0.07, -0.455, 0.034]],
    colour: [B, B, B],
  });
  // the long ears, pale inside and dark at the tips
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.055, 1.49, 0.83], [s * 0.15, 1.79, 0.76], 0.105, B, HEAD, L));
    extras.push(limb([[s * 0.138, 1.753, 0.768], [s * 0.153, 1.8, 0.757]], 0.015, 0.003, D, HEAD, { sides: 4, n: 3 }));
  }
  // a short upright mane, a forelock, and a tail that ends in a tuft
  const mane = { crest: [[1.14, 0.37], [1.3, 0.55], [1.45, 0.69], [1.53, 0.81]], length: 0.085, width: 0.012, count: 80, upright: true };
  locks(extras, [[-0.02, 1.52, 0.85], [0.02, 1.52, 0.89]], { count: 8, length: 0.08, width: 0.012, side: 0, fall: [0, -0.4, 0.9], colour: D, rig: () => HEAD });
  const tw = (q) => [0, 0, 0, clamp01((1.08 - q.y) / 0.5)];
  extras.push(limb([[0, 1.05, -0.68], [0, 0.96, -0.755], [0, 0.72, -0.755], [0, 0.56, -0.735]], 0.032, 0.02, B, tw));
  locks(extras, [[-0.025, 0.62, -0.74], [0.025, 0.62, -0.74]], { count: 18, length: 0.27, width: 0.018, side: 0, colour: D, rig: () => [0, 0, 0, 1] });
  const face = { eye: [1.375, 0.93, 0.023], nose: [0.027, 1.12, 0.016, 1.18, 0.8], mouth: [[1.066, 1.158], [1.07, 1.128], [1.09, 1.09], [1.125, 1.05]] };
  // the pale rings round the eyes and pale belly; the stripe down the back and across the shoulders
  const tone = (c, p, n, slots, mix) => {
    const eye = Math.hypot(Math.abs(p.x) - 0.085, p.y - 1.375, p.z - 0.93);
    if (eye < 0.052) mix(c, slots[2], smooth(0.052, 0.034, eye));
    if (p.z > -0.62 && p.z < 0.62) mix(c, slots[2], smooth(0.05, -0.75, n.y) * smooth(0.6, 0.72, p.y) * smooth(1.0, 0.8, p.y));
    if (p.y > 0.14 && p.y < 0.62) mix(c, slots[2], 0.35 * smooth(0.0, -0.6, n.x * Math.sign(p.x))); // inside of the legs
    if (n.y > 0.55 && p.y > 0.98 && p.z < 0.42 && Math.abs(p.x) < 0.035) mix(c, slots[1], 0.85);
    if (p.y > 0.9 && Math.abs(p.z - 0.3) < 0.05) mix(c, slots[1], 0.55 * smooth(0.05, 0.012, Math.abs(p.z - 0.3)) * smooth(0.9, 1.08, p.y));
    if (p.y < 0.13) mix(c, slots[1], 0.45);
  };
  return { prims, extras, hips, face, mane, tone, neck: V(0, 0.98, 0.45), tail: V(0, 1.05, -0.68), graze: 1.45, poll: [0, 1.43, 0.84], coat: 'hair', cell: 0.033, height: 1.35,
    couch: { drop: 0.52, x: 0.14, front: [0.86, 0.32], hind: [0.92, -0.44], r: 0.066 } };
};

// the swamp buffalo of China and Southeast Asia (slate hide, pale stockings and throat chevrons, horns
// sweeping wide and back) or, `river`, the darker curly-horned milk buffalo of India and the Nile
SPECIES.buffalo = (o = {}) => {
  const prims = [], extras = [], river = o.river;
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 0.93, -0.55], b: [0, 0.95, 0.26], r: [0.4, 0.43], sx: 0.9, k: 0.12, c: B },
    { a: [0, 0.83, -0.24], b: [0, 0.85, 0.12], r: [0.39, 0.38], sx: 0.96, k: 0.14, c: B },
    { a: [0, 1.07, -0.72], b: [0, 1.04, -0.48], r: [0.235, 0.325], sx: 0.92, k: 0.12, c: B },
    { a: [0.2, 1.24, -0.66], r: [0.088], k: 0.09, c: B }, { a: [-0.2, 1.24, -0.66], r: [0.088], k: 0.09, c: B },
    { a: [0, 1.23, 0.2], b: [0, 1.27, 0.46], r: [0.13, 0.19], sx: 0.6, k: 0.15, c: B },
    { a: [0, 0.99, 0.42], b: [0, 1.04, 0.58], r: [0.34, 0.255], sx: 0.8, k: 0.12, c: B },
    { a: [0, 0.75, 0.46], b: [0, 0.87, 0.68], r: [0.16, 0.13], sx: 0.66, k: 0.1, c: B },
    { a: [0, 1.07, 0.62], b: [0, 1.04, 1.02], r: [0.245, 0.158], sx: 0.72, k: 0.1, c: B, rig: [[0, 0, 0, 0], [0.9, 0, 0, 0]] },
    // low-carried head, long face, wide wet muzzle
    { a: [0, 1.075, 1.1], b: [0, 1.035, 1.18], r: [0.152, 0.14], sx: 0.98, k: 0.06, c: B, rig: [t1, t1] },
    { a: [0, 0.98, 1.12], b: [0, 0.83, 1.3], r: [0.1, 0.064], sx: 0.72, k: 0.05, c: B, rig: [t1, t1] },
    { a: [0, 1.04, 1.18], b: [0, 0.81, 1.43], r: [0.118, 0.092], sx: 0.92, k: 0.04, c: B, rig: [t1, t1] },
    { a: [0, 0.785, 1.45], r: [0.09], sx: 1.18, k: 0.03, c: D, rig: [t1, t1] },
  );
  const hips = legs(prims, extras, {
    x: 0.215, xh: 0.215, hoofR: 1.55,
    front: [[0.92, 0.38, 0.19], [0.55, 0.41, 0.1], [0.3, 0.42, 0.064], [0.11, 0.43, 0.056]],
    hind: [[0.98, -0.6, 0.215], [0.62, -0.5, 0.115], [0.42, -0.69, 0.068], [0.11, -0.625, 0.056]],
    colour: [B, B, B],
  });
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.13, 1.1, 1.08], [s * 0.41, 1.04, 1.03], 0.14, B, t1));
    const horn = river
      ? [[s * 0.09, 1.19, 1.08], [s * 0.22, 1.22, 0.98], [s * 0.285, 1.16, 0.86], [s * 0.24, 1.08, 0.85], [s * 0.165, 1.1, 0.93]]
      : [[s * 0.085, 1.19, 1.09], [s * 0.33, 1.21, 1.07], [s * 0.58, 1.25, 0.93], [s * 0.69, 1.31, 0.69], [s * 0.62, 1.37, 0.49]];
    extras.push(limb(horn, 0.064, 0.008, fixed(river ? '#26211d' : '#5a5246'), t1, { sides: 8, n: 16, sz: 0.74 }));
  }
  extras.push(limb([[0, 1.16, -0.95], [0, 1.02, -1.04], [0, 0.82, -1.05], [0, 0.6, -1.04]], 0.048, 0.02, B, (q) => [0, 0, 0, clamp01((1.14 - q.y) / 0.5)]));
  locks(extras, [[-0.022, 0.64, -1.04], [0.022, 0.64, -1.04]], { count: 16, length: 0.26, width: 0.02, side: 0, colour: D, rig: () => [0, 0, 0, 1] });
  const face = { eye: [1.06, 1.19, 0.029], nose: [0.052, 0.805, 0.022, 1.55, 0.8], mouth: [[0.72, 1.5], [0.722, 1.46], [0.752, 1.4], [0.8, 1.33]], lipColour: fixed('#17110f') };
  const tone = (c, p, n, slots, mix) => {
    if (river) return;
    if (p.y < 0.46) mix(c, slots[2], 0.8 * smooth(0.46, 0.3, p.y) * smooth(0.1, 0.16, p.y)); // pale stockings
    // two pale chevrons, under the throat and across the brisket
    if (p.z > 0.5 && Math.abs(p.x) < 0.2) {
      const a = Math.abs(p.z - 0.97 + Math.abs(p.x) * 0.55), b = Math.abs(p.z - 0.74 + Math.abs(p.x) * 0.5);
      const under = smooth(-0.15, -0.55, n.y);
      mix(c, slots[2], under * Math.max(p.y < 1.0 ? smooth(0.04, 0.012, a) : 0, p.y < 0.86 ? smooth(0.04, 0.012, b) * 0.8 : 0));
    }
    if (p.y < 0.75 && p.z < 0.3) mix(c, slots[2], 0.25 * smooth(-0.3, -0.8, n.y));
  };
  return { prims, extras, hips, face, tone, neck: V(0, 1.1, 0.58), tail: V(0, 1.22, -0.98), graze: 0.82, coat: 'skin', cell: 0.046, height: 1.45,
    couch: { drop: 0.5, x: 0.25, front: [0.9, 0.38], hind: [0.95, -0.6], r: 0.098 } };
};

// domestic ducks; `runner` stands upright as the paddy ducks of Java, Bali and China do
SPECIES.duck = (o = {}) => {
  const prims = [], extras = [], up = o.runner;
  const t1 = [1, 0, 0, 0];
  if (up) prims.push(
    { a: [0, 0.22, -0.06], b: [0, 0.37, 0.04], r: [0.082, 0.072], sx: 0.92, k: 0.04, c: B },
    { a: [0, 0.34, 0.052], r: [0.066], k: 0.03, c: L },
    { a: [0, 0.22, -0.08], b: [0, 0.18, -0.17], r: [0.048, 0.01], sx: 1.2, k: 0.025, c: B },
    { a: [0, 0.4, 0.052], b: [0, 0.56, 0.085], r: [0.034, 0.022], k: 0.025, c: D, rig: [[0, 0, 0, 0], [0.8, 0, 0, 0]] },
    { a: [0, 0.59, 0.09], b: [0, 0.592, 0.12], r: [0.036, 0.03], k: 0.014, c: D, rig: [t1, t1] },
  ); else prims.push(
    { a: [0, 0.2, -0.085], b: [0, 0.215, 0.07], r: [0.092, 0.108], sx: 0.92, k: 0.04, c: B },
    { a: [0, 0.215, 0.092], r: [0.086], k: 0.04, c: L },
    { a: [0, 0.225, -0.15], b: [0, 0.282, -0.255], r: [0.052, 0.01], sx: 1.25, k: 0.03, c: B },
    { a: [0, 0.27, 0.13], b: [0, 0.375, 0.168], r: [0.05, 0.03], k: 0.03, c: D, rig: [[0, 0, 0, 0], [0.8, 0, 0, 0]] },
    { a: [0, 0.405, 0.175], b: [0, 0.405, 0.21], r: [0.047, 0.039], k: 0.016, c: D, rig: [t1, t1] },
  );
  // folded wings lying along the flanks
  for (const s of [-1, 1]) prims.push(up
    ? { a: [s * 0.062, 0.36, 0.035], b: [s * 0.045, 0.23, -0.12], r: [0.034, 0.012], sx: 0.5, k: 0.01, c: B }
    : { a: [s * 0.088, 0.245, 0.04], b: [s * 0.058, 0.262, -0.185], r: [0.052, 0.014], sx: 0.45, k: 0.01, c: B });
  const hy = up ? 0.592 : 0.405, hz = up ? 0.12 : 0.21;
  extras.push(limb([[0, hy - 0.004, hz + 0.022], [0, hy - 0.016, hz + 0.058], [0, hy - 0.022, hz + 0.092]], 0.0165, 0.0095, fixed(o.drake ? '#d8b21c' : o.pale ? '#e28a1c' : '#9a6a24'), t1, { sides: 7, n: 6, sx: 1.55, sz: 0.62 }));
  if (o.crest) extras.push(dress(new THREE.IcosahedronGeometry(0.026, 1).translate(0, hy + 0.048, hz - 0.012), L, t1));
  if (!o.swim) for (const s of [-1, 1]) {
    const id = s < 0 ? 1 : 2, top = up ? 0.2 : 0.14;
    const shank = limb([[s * 0.036, top, up ? -0.035 : -0.005], [s * 0.04, top * 0.5, up ? -0.02 : -0.014], [s * 0.042, 0.012, up ? 0.0 : 0.012]], 0.015, 0.0085, SHANK, (q) => [0, id, clamp01((top - q.y) / top), 0], { sides: 5, n: 5 });
    // the webbed foot, three toes and the skin between them
    const z0 = up ? 0.0 : 0.012, x = s * 0.042;
    const web = dress(ribbon([V(x - 0.004, 0.012, z0), V(x - 0.034, 0.006, z0 + 0.052)], [V(x + 0.004, 0.012, z0), V(x + 0.034, 0.006, z0 + 0.052)], { thickness: 0.004 }), SHANK, [0, id, 1, 0]);
    shank.userData.leg = web.userData.leg = true;
    extras.push(shank, web);
  }
  const face = { eye: [hy + 0.01, hz - 0.004, 0.0062], plain: true };
  const tone = (c, p, n, slots, mix) => {
    if (o.drake) { if (!up && p.z > 0.1) mix(c, WHITE_, 0.75 * smooth(0.012, 0.004, Math.abs(p.y - 0.325 - (p.z - 0.15) * 0.3))); return; }
    // the mottling of a brown duck: darker feather centres over back and flanks
    if (!o.pale && n.y > -0.2 && p.y < (up ? 0.42 : 0.3)) mix(c, slots[1], 0.55 * smooth(0.52, 0.68, noise3(p.x * 55, p.y * 55, p.z * 34)));
  };
  return { prims, extras, hips: [V(0, up ? 0.2 : 0.14, 0), V(0, up ? 0.2 : 0.14, 0), V(), V()], face, tone, neck: V(0, up ? 0.4 : 0.27, up ? 0.05 : 0.13), tail: V(0, up ? 0.2 : 0.23, up ? -0.1 : -0.17),
    graze: 1.3, coat: 'feather', cell: 0.012, height: up ? 0.64 : 0.46, swim: up ? 0.24 : 0.17 };
};

// mute swan on the water: the waterline is y = 0
SPECIES.swan = () => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 0.07, -0.22], b: [0, 0.09, 0.15], r: [0.165, 0.19], sx: 1.14, k: 0.1, c: B },
    { a: [0, 0.1, 0.2], r: [0.15], k: 0.08, c: B },
    { a: [0, 0.14, -0.34], b: [0, 0.27, -0.57], r: [0.11, 0.014], sx: 1.15, k: 0.06, c: B },
    { a: [0, 0.16, 0.3], b: [0, 0.33, 0.445], r: [0.082, 0.047], k: 0.05, c: B, rig: [[0, 0, 0, 0], [0.3, 0, 0, 0]] },
    { a: [0, 0.33, 0.445], b: [0, 0.52, 0.432], r: [0.047, 0.037], k: 0.02, c: B, rig: [[0.3, 0, 0, 0], [0.6, 0, 0, 0]] },
    { a: [0, 0.52, 0.432], b: [0, 0.66, 0.43], r: [0.037, 0.035], k: 0.02, c: B, rig: [[0.6, 0, 0, 0], t1] },
    { a: [0, 0.695, 0.455], b: [0, 0.69, 0.515], r: [0.046, 0.034], k: 0.018, c: B, rig: [t1, t1] },
  );
  // the wings carried raised over the back
  for (const s of [-1, 1]) prims.push({ a: [s * 0.13, 0.215, 0.08], b: [s * 0.085, 0.29, -0.43], r: [0.092, 0.022], sx: 0.42, k: 0.025, c: B });
  extras.push(limb([[0, 0.694, 0.54], [0, 0.672, 0.595], [0, 0.648, 0.64]], 0.024, 0.009, BILL, t1, { sides: 8, n: 8, sx: 1.2, sz: 0.72 }));
  extras.push(dress(new THREE.IcosahedronGeometry(0.0115, 1).translate(0, 0.709, 0.548), NOSTRIL, t1));
  for (const s of [-1, 1]) extras.push(limb([[s * 0.03, 0.704, 0.505], [s * 0.022, 0.698, 0.535], [s * 0.008, 0.703, 0.55]], 0.005, 0.004, NOSTRIL, t1, { sides: 4, n: 4 }));
  return { prims, extras, hips: [V(), V(), V(), V()], face: { eye: [0.71, 0.492, 0.0085], plain: true }, neck: V(0, 0.2, 0.32), tail: V(0, 0.16, -0.4),
    graze: 1.0, coat: 'feather', cell: 0.02, height: 0.75, swim: 0 };
};

// farm and village dogs: the herding collie, the thick-coated mountain dog, the lean street dog
SPECIES.dog = (o = {}) => {
  const prims = [], extras = [], collie = o.collie, shaggy = o.collie || o.mountain;
  const t1 = [1, 0, 0, 0], k = shaggy ? 1.08 : 0.94;
  prims.push(
    { a: [0, 0.45, -0.2], b: [0, 0.465, 0.12], r: [0.122 * k, 0.15 * k], sx: 0.8, k: 0.07, c: B },
    { a: [0, 0.47, -0.27], r: [0.122 * k], sx: 0.9, k: 0.07, c: B },
    { a: [0, 0.465, 0.17], b: [0, 0.53, 0.23], r: [0.15 * k, 0.108 * k], sx: 0.8, k: 0.06, c: B },
    { a: [0, 0.53, 0.22], b: [0, 0.69, 0.335], r: [0.098 * k, 0.068], sx: 0.88, k: 0.05, c: B, rig: [[0, 0, 0, 0], [0.8, 0, 0, 0]] },
    { a: [0, 0.73, 0.37], r: [0.082], sx: 1.02, k: 0.03, c: B, rig: [t1, t1] },
    { a: [0, 0.712, 0.425], b: [0, 0.695, 0.535], r: [0.05, 0.031], sx: 0.94, k: 0.022, c: o.mountain ? L : B, rig: [t1, t1] },
    // the cheeks of a broad skull
    { a: [0.038, 0.718, 0.39], r: [0.045], k: 0.025, c: B, rig: [t1, t1] }, { a: [-0.038, 0.718, 0.39], r: [0.045], k: 0.025, c: B, rig: [t1, t1] },
  );
  const hips = legs(prims, extras, {
    x: 0.082, xh: 0.088, skinned: 1, paw: true, hoof: collie ? fixed('#dcd8ce') : fixed('#5a4634'),
    front: [[0.45, 0.17, 0.066], [0.25, 0.175, 0.033], [0.11, 0.182, 0.024], [0.038, 0.2, 0.026]],
    hind: [[0.48, -0.26, 0.09], [0.29, -0.2, 0.04], [0.145, -0.295, 0.025], [0.038, -0.262, 0.026]],
    colour: [B, B, o.mountain || collie ? L : B],
  });
  // toes: a paw is round in front, not a hoof
  for (const [x, z, id] of [[0.082, 0.2, 1], [-0.082, 0.2, 2], [0.088, -0.262, 3], [-0.088, -0.262, 4]]) {
    const g = dress(new THREE.IcosahedronGeometry(0.028, 1).scale(1.05, 0.7, 1.3).translate(x, 0.02, z + 0.026), collie ? fixed('#dcd8ce') : fixed('#5a4634'), [0, id, 1, 0]);
    g.userData.leg = true;
    extras.push(g);
  }
  const tw = (q) => [0, 0, 0, clamp01((-0.32 - q.z) / 0.3)];
  extras.push(limb(o.mountain
    ? [[0, 0.53, -0.36], [0, 0.66, -0.44], [0, 0.71, -0.34], [0, 0.66, -0.24]]
    : [[0, 0.52, -0.36], [0, 0.44, -0.47], [0, 0.34, -0.56], [0, 0.33, -0.65]], shaggy ? 0.056 : 0.034, shaggy ? 0.02 : 0.012, B, tw, { sides: 8, n: 12 }));
  if (collie) {
    extras.push(limb([[0, 0.334, -0.6], [0, 0.33, -0.665]], 0.026, 0.008, L, [0, 0, 0, 1], { sides: 6, n: 4 }));
    // the long hair of tail and breeches
    locks(extras, [[0, 0.47, -0.44], [0, 0.36, -0.54], [0, 0.33, -0.62]], { count: 18, length: 0.08, width: 0.014, side: 0, fall: [0, -1, -0.5], colour: B, rig: () => [0, 0, 0, 0.6] });
  }
  for (const s of [-1, 1]) extras.push(o.mountain
    ? ear([s * 0.066, 0.785, 0.355], [s * 0.135, 0.685, 0.36], 0.07, D, t1)
    // a collie's ears stand half up and tip over forwards
    : collie ? ear([s * 0.052, 0.782, 0.355], [s * 0.118, 0.842, 0.405], 0.062, B, t1) : ear([s * 0.05, 0.785, 0.36], [s * 0.098, 0.875, 0.35], 0.066, D, t1));
  extras.push(dress(new THREE.IcosahedronGeometry(0.022, 1).scale(1.15, 0.9, 0.9).translate(0, 0.702, 0.565), NOSTRIL, t1));
  const face = { eye: [0.748, 0.425, 0.012], mouth: [[0.674, 0.54], [0.678, 0.505], [0.692, 0.46]], lip: 0.004, plain: true };
  // a border collie's white: the blaze and muzzle, the collar round the neck, shirt front, belly and socks
  const tone = collie && ((c, p, n, slots, mix) => {
    const white = slots[2], edge = (lo, hi, v) => smooth(lo, hi, v);
    const along = (p.y - 0.53) * 0.69 + (p.z - 0.22) * 0.55; // up the neck, from its base
    const across = Math.abs(p.x);
    let k = 0;
    if (p.z > 0.1 && p.y < 0.72) k = Math.max(k, edge(0.012, 0.028, along) * (1 - edge(0.092, 0.108, along)) * edge(0.14, 0.2, p.z)); // the collar
    if (p.z > 0.16 && p.y < 0.63) k = Math.max(k, edge(0.2, 0.235, p.z + (0.55 - p.y) * 0.18)); // shirt front
    if (p.z > 0.37 && p.y > 0.6) k = Math.max(k, 1 - edge(0.012, 0.024, across - Math.max(0, p.z - 0.45) * 0.45 - Math.max(0, 0.71 - p.y) * 0.5)); // blaze and muzzle
    if (n.y < -0.45 && p.z > -0.14 && p.z < 0.2) k = Math.max(k, 0.9);
    mix(c, white, k);
  });
  return { prims, extras, hips, face, tone, neck: V(0, 0.55, 0.22), tail: V(0, 0.52, -0.36), graze: 0.8, coat: 'hair', cell: 0.018, height: 0.88,
    couch: { drop: 0.3, x: 0.09, front: [0.42, 0.17], hind: [0.44, -0.26], r: 0.038 } };
};
// a macaque sitting on its haunches: bare face and hands, long tail laid on the ground
SPECIES.monkey = () => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 0.14, -0.05], b: [0, 0.29, -0.01], r: [0.122, 0.108], sx: 0.9, k: 0.05, c: B },
    { a: [0, 0.29, -0.01], b: [0, 0.45, 0.04], r: [0.108, 0.084], sx: 1.02, k: 0.05, c: B },
    { a: [0, 0.565, 0.075], r: [0.072], sx: 1.02, k: 0.03, c: B, rig: [t1, t1] },
    { a: [0, 0.562, 0.114], r: [0.047], sx: 1.05, k: 0.014, c: L, rig: [t1, t1] },
    { a: [0, 0.54, 0.12], b: [0, 0.524, 0.152], r: [0.04, 0.028], k: 0.016, c: L, rig: [t1, t1] },
  );
  for (const s of [-1, 1]) prims.push(
    { a: [s * 0.072, 0.578, 0.068], r: [0.022], sx: 0.6, k: 0.008, c: L, rig: [t1, t1] },
    { a: [s * 0.08, 0.15, -0.045], b: [s * 0.135, 0.27, 0.125], r: [0.072, 0.043], k: 0.03, c: B },
    { a: [s * 0.135, 0.27, 0.125], b: [s * 0.092, 0.055, 0.115], r: [0.038, 0.027], k: 0.02, c: B },
    { a: [s * 0.092, 0.035, 0.115], b: [s * 0.105, 0.024, 0.205], r: [0.029, 0.021], k: 0.012, c: D },
    { a: [s * 0.095, 0.425, 0.035], b: [s * 0.142, 0.27, 0.11], r: [0.042, 0.029], k: 0.025, c: B },
    { a: [s * 0.142, 0.27, 0.11], b: [s * 0.068, 0.15, 0.195], r: [0.027, 0.019], k: 0.014, c: B },
    { a: [s * 0.068, 0.142, 0.198], b: [s * 0.062, 0.11, 0.21], r: [0.022, 0.016], k: 0.01, c: D },
  );
  extras.push(limb([[0, 0.11, -0.16], [0.05, 0.035, -0.33], [0.22, 0.022, -0.43], [0.35, 0.03, -0.33], [0.36, 0.035, -0.2]], 0.03, 0.01, B, (q) => [0, 0, 0, clamp01((-0.2 - q.z) / 0.3)], { sides: 6, n: 14 }));
  const face = { eye: [0.578, 0.14, 0.0095], mouth: [[0.515, 0.162], [0.516, 0.148], [0.522, 0.13]], lip: 0.0028, plain: true };
  const tone = (c, p, n, slots, mix) => {
    if (p.y > 0.585 && p.z < 0.115) mix(c, slots[1], 0.5 * smooth(0.585, 0.63, p.y)); // the crown
    if (n.y > 0.1 && p.z < 0.02 && p.y > 0.25) mix(c, slots[1], 0.25);
    if (p.z > 0.0 && p.y > 0.2 && p.y < 0.47 && n.z > 0.5) mix(c, slots[2], 0.3); // paler breast
  };
  return { prims, extras, hips: [V(), V(), V(), V()], face, tone, neck: V(0, 0.49, 0.05), tail: V(0, 0.11, -0.16), graze: 0.6, coat: 'hair', cell: 0.0145, height: 0.64 };
};

// the Li river fisherman's cormorant, perched: hooked bill, yellow throat, long stiff tail
SPECIES.cormorant = () => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 0.2, -0.07], b: [0, 0.34, 0.05], r: [0.078, 0.108], k: 0.05, c: B },
    { a: [0, 0.39, 0.08], b: [0, 0.54, 0.135], r: [0.056, 0.033], k: 0.04, c: B, rig: [[0, 0, 0, 0], [0.4, 0, 0, 0]] },
    { a: [0, 0.54, 0.135], b: [0, 0.645, 0.09], r: [0.033, 0.029], k: 0.02, c: B, rig: [[0.4, 0, 0, 0], [0.7, 0, 0, 0]] },
    { a: [0, 0.645, 0.09], b: [0, 0.71, 0.135], r: [0.029, 0.036], k: 0.02, c: B, rig: [[0.7, 0, 0, 0], t1] },
    { a: [0, 0.714, 0.152], r: [0.04], k: 0.014, c: B, rig: [t1, t1] },
    { a: [0, 0.69, 0.175], r: [0.029], k: 0.01, c: L, rig: [t1, t1] },
  );
  for (const s of [-1, 1]) prims.push({ a: [s * 0.074, 0.355, 0.035], b: [s * 0.045, 0.16, -0.19], r: [0.048, 0.011], sx: 0.45, k: 0.01, c: D });
  extras.push(limb([[0, 0.2, -0.13], [0, 0.13, -0.25], [0, 0.05, -0.36]], 0.046, 0.022, D, [0, 0, 0, 0.3], { sides: 6, n: 6, sx: 1.4, sz: 0.35 }));
  extras.push(limb([[0, 0.712, 0.18], [0, 0.704, 0.25], [0, 0.694, 0.295], [0, 0.675, 0.298]], 0.017, 0.005, fixed('#b89a5e'), t1, { sides: 7, n: 8, sz: 0.8 }));
  for (const s of [-1, 1]) {
    extras.push(limb([[s * 0.045, 0.14, -0.02], [s * 0.052, 0.07, 0.0], [s * 0.056, 0.012, 0.025]], 0.019, 0.012, fixed('#26231f'), [0, 0, 0, 0], { sides: 5, n: 4 }));
    const x = s * 0.056;
    extras.push(dress(ribbon([V(x - 0.006, 0.012, 0.02), V(x - 0.035, 0.006, 0.085)], [V(x + 0.006, 0.012, 0.02), V(x + 0.035, 0.006, 0.085)], { thickness: 0.005 }), fixed('#26231f')));
  }
  return { prims, extras, hips: [V(), V(), V(), V()], face: { eye: [0.724, 0.168, 0.0075], plain: true, iris: fixed('#2a6a5a') }, neck: V(0, 0.42, 0.08), tail: V(0, 0.2, -0.13),
    graze: 0.5, coat: 'feather', cell: 0.014, height: 0.75, swim: 0.2 };
};

// the village pig of the Vietnamese hills: black, short-legged, sway-bellied, with a long straight snout
SPECIES.pig = () => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 0.43, -0.22], b: [0, 0.43, 0.14], r: [0.19, 0.2], sx: 0.88, k: 0.08, c: B },
    { a: [0, 0.35, -0.14], b: [0, 0.35, 0.06], r: [0.175, 0.175], sx: 0.96, k: 0.08, c: B },
    { a: [0, 0.47, -0.29], r: [0.175], sx: 0.9, k: 0.07, c: B },
    { a: [0, 0.45, 0.2], r: [0.175], sx: 0.86, k: 0.07, c: B },
    { a: [0, 0.45, 0.31], b: [0, 0.39, 0.43], r: [0.128, 0.088], sx: 0.92, k: 0.05, c: B, rig: [[0.4, 0, 0, 0], t1] },
    { a: [0, 0.385, 0.45], b: [0, 0.34, 0.565], r: [0.07, 0.05], k: 0.03, c: B, rig: [t1, t1] },
  );
  const hips = legs(prims, extras, {
    x: 0.11, xh: 0.115, skinned: 1, hoofR: 1.2,
    front: [[0.36, 0.2, 0.08], [0.19, 0.21, 0.042], [0.11, 0.212, 0.03], [0.035, 0.228, 0.03]],
    hind: [[0.39, -0.3, 0.1], [0.21, -0.26, 0.048], [0.12, -0.32, 0.032], [0.035, -0.296, 0.031]],
    colour: [B, B, B],
  });
  extras.push(dress(new THREE.CylinderGeometry(0.052, 0.05, 0.02, 10).rotateX(Math.PI / 2 - 0.42).translate(0, 0.335, 0.59), D, t1));
  for (const s of [-1, 1]) extras.push(ear([s * 0.072, 0.54, 0.33], [s * 0.15, 0.56, 0.45], 0.11, B, t1));
  extras.push(limb([[0, 0.53, -0.44], [0, 0.55, -0.5], [0.035, 0.49, -0.52], [0.005, 0.45, -0.49], [-0.02, 0.48, -0.5]], 0.018, 0.007, B, [0, 0, 0, 0.6], { sides: 5, n: 12 }));
  const face = { eye: [0.455, 0.385, 0.0115], nose: [0.02, 0.336, 0.01, 0.6, 0.15], mouth: [[0.305, 0.55], [0.315, 0.5], [0.34, 0.44]], lip: 0.004, plain: true };
  return { prims, extras, hips, face, neck: V(0, 0.45, 0.24), tail: V(0, 0.53, -0.44), graze: 0.55, coat: 'hair', cell: 0.022, height: 0.65,
    couch: { drop: 0.2, x: 0.11, front: [0.34, 0.2], hind: [0.36, -0.28], r: 0.045 } };
};

// farmyard fowl: a hen, or `cock` with his red comb and arched tail
SPECIES.chicken = (o = {}) => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0], k = o.cock ? 1.12 : 1;
  prims.push(
    { a: [0, 0.215, -0.055], b: [0, 0.245, 0.045], r: [0.074, 0.092], sx: 0.88, k: 0.035, c: B },
    { a: [0, 0.22, 0.066], r: [0.072], k: 0.03, c: B },
    { a: [0, 0.27, 0.09], b: [0, 0.37 * k, 0.135], r: [0.046, 0.027], k: 0.025, c: o.cock ? L : B, rig: [[0, 0, 0, 0], [0.8, 0, 0, 0]] },
    { a: [0, 0.39 * k, 0.142], b: [0, 0.392 * k, 0.16], r: [0.032, 0.027], k: 0.012, c: o.cock ? L : B, rig: [t1, t1] },
  );
  for (const s of [-1, 1]) prims.push({ a: [s * 0.07, 0.245, 0.04], b: [s * 0.052, 0.235, -0.12], r: [0.048, 0.016], sx: 0.45, k: 0.01, c: o.cock ? D : B });
  const hy = 0.39 * k, red = fixed('#b4221a'), yellow = fixed('#d8a020');
  extras.push(limb([[0, hy - 0.002, 0.178], [0, hy - 0.008, 0.198], [0, hy - 0.016, 0.212]], 0.012, 0.002, yellow, t1, { sides: 5, n: 4 }));
  // the comb: a row of fleshy points over the crown
  for (let i = 0; i < 4; i++) extras.push(dress(new THREE.SphereGeometry(o.cock ? 0.014 : 0.009, 6, 5).scale(0.35, o.cock ? 1.25 : 1, 0.8).translate(0, hy + 0.027 + (i === 1 || i === 2 ? 0.006 : 0), 0.178 - i * 0.015), red, t1));
  extras.push(limb([[0, hy - 0.022, 0.178], [0, hy - (o.cock ? 0.062 : 0.042), 0.17]], 0.006, 0.009, red, t1, { sides: 5, n: 3, sx: 0.6 }));
  // the tail: a fan of feathers, long and arched on the cock
  for (let i = 0; i < 7; i++) {
    const s = (i - 3) * 0.012, up = o.cock ? 0.42 - Math.abs(i - 3) * 0.02 : 0.34 - Math.abs(i - 3) * 0.012;
    extras.push(limb(o.cock ? [[s * 0.5, 0.25, -0.11], [s, up, -0.18], [s * 1.6, up - 0.02, -0.27], [s * 2, up - 0.15, -0.31]] : [[s * 0.5, 0.24, -0.11], [s, up - 0.02, -0.18], [s * 1.5, up + 0.01, -0.215]], 0.022, 0.006, D, [0, 0, 0, 0.5], { sides: 5, n: 8, sx: 0.3 }));
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 1 : 2, x = s * 0.036;
    const shank = limb([[x, 0.15, -0.005], [x, 0.075, -0.015], [x, 0.01, 0.008]], 0.011, 0.007, yellow, (q) => [0, id, clamp01((0.15 - q.y) / 0.15), 0], { sides: 5, n: 4 });
    shank.userData.leg = true;
    extras.push(shank);
    for (const [dx, dz] of [[-0.024, 0.048], [0, 0.056], [0.024, 0.048], [0, -0.03]]) {
      const toe = limb([[x, 0.012, 0.008], [x + dx, 0.004, 0.008 + dz]], 0.005, 0.0025, yellow, [0, id, 1, 0], { sides: 4, n: 2 });
      toe.userData.leg = true;
      extras.push(toe);
    }
  }
  const face = { eye: [hy + 0.006, 0.158, 0.0055], plain: true };
  const tone = (c, p, n, slots, mix) => { if (!o.cock && n.y > -0.3) mix(c, slots[1], 0.45 * smooth(0.54, 0.7, noise3(p.x * 70, p.y * 70, p.z * 45))); };
  return { prims, extras, hips: [V(0, 0.15, 0), V(0, 0.15, 0), V(), V()], face, tone, neck: V(0, 0.27, 0.09), tail: V(0, 0.25, -0.11), graze: 1.4, coat: 'feather', cell: 0.0105, height: 0.45 };
};

// the town and harbour cat, sitting up or (options.loaf) lying with its paws folded under
SPECIES.cat = (o = {}) => {
  const prims = [], extras = [], loaf = o.loaf;
  const t1 = [1, 0, 0, 0];
  const head = loaf ? [0, 0.165, 0.115] : [0, 0.345, 0.082];
  const [, hy, hz] = head;
  if (loaf) prims.push(
    { a: [0, 0.082, -0.09], b: [0, 0.088, 0.05], r: [0.086, 0.074], sx: 1.05, k: 0.04, c: B },
    { a: [0, 0.088, 0.07], r: [0.064], sx: 1.05, k: 0.04, c: B },
    { a: [0.062, 0.06, -0.08], r: [0.058], k: 0.03, c: B }, { a: [-0.062, 0.06, -0.08], r: [0.058], k: 0.03, c: B },
    { a: [0.032, 0.022, 0.11], b: [0.026, 0.018, 0.14], r: [0.022, 0.017], k: 0.012, c: L }, { a: [-0.032, 0.022, 0.11], b: [-0.026, 0.018, 0.14], r: [0.022, 0.017], k: 0.012, c: L },
  );
  else {
    prims.push(
      { a: [0, 0.088, -0.058], b: [0, 0.13, -0.014], r: [0.084, 0.076], k: 0.035, c: B },
      { a: [0, 0.13, -0.03], b: [0, 0.248, 0.048], r: [0.074, 0.055], sx: 0.94, k: 0.035, c: B },
      { a: [0, 0.215, 0.062], r: [0.052], k: 0.025, c: L },
      { a: [0, 0.27, 0.058], b: [0, 0.318, 0.072], r: [0.042, 0.038], k: 0.022, c: B, rig: [[0.2, 0, 0, 0], [0.8, 0, 0, 0]] },
    );
    for (const s of [-1, 1]) prims.push(
      { a: [s * 0.034, 0.2, 0.068], b: [s * 0.034, 0.028, 0.098], r: [0.026, 0.017], k: 0.015, c: B },
      { a: [s * 0.034, 0.015, 0.1], b: [s * 0.034, 0.012, 0.126], r: [0.017, 0.013], k: 0.01, c: L },
      { a: [s * 0.064, 0.088, -0.04], b: [s * 0.078, 0.045, 0.036], r: [0.052, 0.03], k: 0.022, c: B },
      { a: [s * 0.075, 0.022, 0.03], b: [s * 0.068, 0.016, 0.098], r: [0.021, 0.015], k: 0.012, c: B },
    );
  }
  prims.push(
    { a: head, r: [0.054], sx: 1.1, k: 0.018, c: B, rig: [t1, t1] },
    { a: [0, hy - 0.018, hz + 0.036], r: [0.028], sx: 1.3, k: 0.014, c: L, rig: [t1, t1] },
  );
  for (const s of [-1, 1]) extras.push(ear([s * 0.033, hy + 0.036, hz - 0.006], [s * 0.052, hy + 0.092, hz - 0.01], 0.05, B, t1, fixed('#b4847a')));
  extras.push(dress(new THREE.IcosahedronGeometry(0.0065, 0).scale(1.2, 0.85, 0.8).translate(0, hy - 0.012, hz + 0.064), fixed('#c0736c'), t1));
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) {
    const a = V(s * 0.016, hy - 0.022 + i * 0.004, hz + 0.058), b = V(s * 0.082, hy - 0.022 + i * 0.016, hz + 0.038);
    extras.push(dress(ribbon([a.clone().add(V(0, 0.0007, 0)), b], [a.clone().add(V(0, -0.0007, 0)), b.clone().add(V(0, -0.0003, 0))]), fixed('#e4ddd2'), t1));
  }
  extras.push(limb(loaf ? [[0, 0.04, -0.16], [0.09, 0.024, -0.14], [0.115, 0.022, -0.02], [0.09, 0.022, 0.08]] : [[0, 0.05, -0.13], [0.085, 0.022, -0.11], [0.13, 0.02, 0.0], [0.1, 0.02, 0.1], [0.04, 0.02, 0.13]], 0.024, 0.012, B, [0, 0, 0, 0.3], { sides: 7, n: 14 }));
  const face = { eye: [hy + 0.012, hz + 0.044, 0.0098], plain: true, slit: true, iris: fixed('#8a8a1e') };
  // tabby bars over back, legs and crown
  const tone = (c, p, n, slots, mix) => { if (n.y > -0.2) mix(c, slots[1], 0.55 * smooth(0.55, 0.85, Math.sin((p.z + p.y * 0.55) * 150 + noise3(p.x * 40, p.y * 40, p.z * 40) * 5))); };
  return { prims, extras, hips: [V(), V(), V(), V()], face, tone, neck: V(0, loaf ? 0.12 : 0.27, loaf ? 0.08 : 0.06), tail: V(0, 0.05, -0.13), graze: 0.5, coat: 'hair', cell: 0.0095, height: loaf ? 0.22 : 0.42 };
};

/* ---------- the Serengeti ---------- */
// the white-bearded wildebeest: high shoulders, sloping back, long dark face, brindled neck
SPECIES.wildebeest = () => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0], n1 = [0.7, 0, 0, 0], n0 = [0, 0, 0, 0];
  prims.push(
    { a: [0, 0.99, -0.5], b: [0, 1.09, 0.2], r: [0.245, 0.335], sx: 0.72, k: 0.14, c: B },
    { a: [0, 0.98, -0.64], r: [0.225], sx: 0.86, k: 0.1, c: B },
    { a: [0, 1.26, 0.2], r: [0.225], sx: 0.55, k: 0.16, c: B },
    { a: [0, 0.98, 0.34], r: [0.23], sx: 0.66, k: 0.12, c: B },
    { a: [0, 1.17, 0.4], b: [0, 1.15, 0.84], r: [0.205, 0.12], sx: 0.54, k: 0.1, c: [B, D], rig: [n0, n1] },
    { a: [0, 1.02, 0.5], b: [0, 0.9, 0.86], r: [0.075, 0.042], sx: 0.45, k: 0.07, c: D, rig: [[0.3, 0, 0, 0], t1] },
    { a: [0, 1.2, 0.9], r: [0.112], sx: 0.9, k: 0.05, c: D, rig: [t1, t1] },
    { a: [0, 1.17, 0.94], b: [0, 0.83, 1.17], r: [0.11, 0.078], sx: 0.8, k: 0.04, c: D, rig: [t1, t1] },
    { a: [0, 0.79, 1.19], r: [0.088], sx: 1.05, k: 0.03, c: D, rig: [t1, t1] },
  );
  const hips = legs(prims, extras, {
    x: 0.135, xh: 0.14, hoofR: 1.45,
    front: [[0.93, 0.31, 0.118], [0.56, 0.34, 0.048], [0.34, 0.35, 0.03], [0.12, 0.36, 0.023], [0.06, 0.38, 0.03]],
    hind: [[0.97, -0.54, 0.14], [0.66, -0.48, 0.07], [0.47, -0.68, 0.033], [0.13, -0.6, 0.025], [0.06, -0.575, 0.031]],
    colour: [B, B, B],
  });
  for (const s of [-1, 1]) {
    extras.push(limb([[s * 0.05, 1.29, 0.9], [s * 0.17, 1.27, 0.89], [s * 0.3, 1.28, 0.9], [s * 0.36, 1.37, 0.92], [s * 0.33, 1.47, 0.92], [s * 0.27, 1.5, 0.93]], 0.044, 0.007, fixed('#39312a'), t1, { sides: 7, n: 14 }));
    extras.push(ear([s * 0.09, 1.21, 0.85], [s * 0.26, 1.2, 0.81], 0.085, D, t1));
  }
  const tw = (q) => [0, 0, 0, clamp01((1.14 - q.y) / 0.5)];
  extras.push(limb([[0, 1.12, -0.8], [0, 0.95, -0.9], [0, 0.72, -0.9]], 0.04, 0.022, B, tw));
  locks(extras, [[-0.02, 0.9, -0.9], [0.02, 0.72, -0.9]], { count: 26, length: 0.42, width: 0.016, side: 0, colour: D, rig: () => [0, 0, 0, 1] });
  // the pale beard under jaw and throat (the white-bearded herds of the Serengeti)
  const beard = { z0: 0.56, z1: 1.02, spread: 0.035, length: 0.13, width: 0.0065, count: 170, colour: fixed('#5c554a'), light: fixed('#807767') };
  const mane = { crest: [[1.42, 0.2], [1.36, 0.52], [1.29, 0.82]], length: 0.15, width: 0.022, count: 120 };
  const face = { eye: [1.11, 1.0, 0.024], nose: [0.04, 0.805, 0.019, 1.27, 0.8], mouth: [[0.728, 1.24], [0.732, 1.2], [0.76, 1.15], [0.81, 1.09]] };
  const tone = (c, p, n, slots, mix) => {
    if (p.z > -0.15 && p.z < 0.72 && p.y > 0.86) mix(c, slots[1], 0.6 * smooth(0.35, 0.95, Math.sin(p.z * 58 + p.y * 7 + noise3(p.x * 9, p.y * 9, p.z * 9) * 3)) * smooth(0.86, 1.0, p.y));
    if (n.y < -0.4) mix(c, slots[1], 0.2);
    if (p.y < 0.5) mix(c, slots[1], 0.18 * smooth(0.5, 0.2, p.y));
  };
  return { prims, extras, hips, face, mane, beard, tone, neck: V(0, 1.14, 0.42), tail: V(0, 1.12, -0.8), graze: 1.2, poll: [0, 1.2, 0.9], coat: 'hair', cell: 0.046, height: 1.35 };
};

// Thomson's gazelle: fawn above, white below, the black flank stripe, ringed horns
SPECIES.gazelle = () => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 0.635, -0.2], b: [0, 0.65, 0.17], r: [0.14, 0.152], sx: 0.76, k: 0.08, c: B },
    { a: [0, 0.65, -0.28], r: [0.12], sx: 0.85, k: 0.06, c: B },
    { a: [0, 0.615, -0.335], r: [0.088], sx: 0.95, k: 0.03, c: L },
    { a: [0, 0.645, 0.23], r: [0.122], sx: 0.7, k: 0.06, c: B },
    { a: [0, 0.56, -0.13], b: [0, 0.565, 0.13], r: [0.104, 0.106], sx: 0.82, k: 0.035, c: L },
    { a: [0, 0.69, 0.235], b: [0, 0.93, 0.375], r: [0.078, 0.042], sx: 0.72, k: 0.055, c: B, rig: [[0, 0, 0, 0], t1] },
    { a: [0, 0.965, 0.4], r: [0.054], sx: 0.92, k: 0.025, c: B, rig: [t1, t1] },
    { a: [0, 0.955, 0.43], b: [0, 0.868, 0.548], r: [0.048, 0.028], sx: 0.85, k: 0.02, c: B, rig: [t1, t1] },
    { a: [0, 0.862, 0.556], r: [0.027], k: 0.012, c: L, rig: [t1, t1] },
  );
  const hips = legs(prims, extras, {
    x: 0.072, xh: 0.078, hoofR: 1.5,
    front: [[0.6, 0.185, 0.056], [0.37, 0.195, 0.022], [0.24, 0.2, 0.0155], [0.09, 0.206, 0.0115], [0.038, 0.222, 0.016]],
    hind: [[0.63, -0.21, 0.07], [0.43, -0.16, 0.03], [0.29, -0.28, 0.017], [0.09, -0.24, 0.0125], [0.038, -0.222, 0.0165]],
    colour: [B, B, B],
  });
  for (const s of [-1, 1]) {
    extras.push(ear([s * 0.036, 0.995, 0.39], [s * 0.11, 1.095, 0.355], 0.056, B, t1, L));
    const horn = [[s * 0.022, 1.012, 0.41], [s * 0.037, 1.09, 0.375], [s * 0.05, 1.18, 0.36], [s * 0.055, 1.27, 0.378]];
    extras.push(limb(horn, 0.0135, 0.0028, fixed('#2c2219'), t1, { sides: 6, n: 10 }));
    for (let i = 1; i < 6; i++) { const u = i / 7, q = curveThrough(horn, 7)[i]; extras.push(dress(new THREE.TorusGeometry(0.0125 * (1 - u * 0.7), 0.0032, 4, 7).rotateX(Math.PI / 2 - 0.3).translate(q.x, q.y, q.z), fixed('#45382a'), t1)); }
  }
  extras.push(limb([[0, 0.7, -0.375], [0, 0.62, -0.415], [0, 0.52, -0.4]], 0.02, 0.012, D, (q) => [0, 0, 0, clamp01((0.7 - q.y) / 0.18)]));
  const face = { eye: [0.972, 0.445, 0.0125], nose: [0.011, 0.868, 0.006, 0.58, 0.7], mouth: [[0.843, 0.56], [0.846, 0.54], [0.862, 0.51]], lip: 0.003 };
  const tone = (c, p, n, slots, mix) => {
    if (p.z > -0.25 && p.z < 0.21 && Math.abs(p.x) > 0.045) mix(c, slots[1], smooth(0.04, 0.012, Math.abs(p.y - 0.598 - p.z * 0.04)));
    // the dark stripe from eye to nose, the pale ring about the eye
    if (p.z > 0.43 && Math.abs(p.x) > 0.012) mix(c, slots[1], 0.8 * smooth(0.016, 0.006, Math.abs(p.y - (0.962 - (p.z - 0.45) * 0.78))));
    const eye = Math.hypot(Math.abs(p.x) - 0.046, p.y - 0.985, p.z - 0.45);
    mix(c, slots[2], 0.8 * smooth(0.032, 0.02, eye));
    if (n.y < -0.3 && p.y < 0.6 && p.y > 0.45) mix(c, slots[2], 0.7);
  };
  return { prims, extras, hips, face, tone, neck: V(0, 0.7, 0.24), tail: V(0, 0.7, -0.37), graze: 1.45, poll: [0, 0.965, 0.4], coat: 'hair', cell: 0.0225, height: 1.0 };
};

// lions (and, spotted, the leopard): standing or walking, or (options.lie) stretched out, head up
SPECIES.lion = (o = {}) => {
  const prims = [], extras = [], male = o.male, lie = o.lie;
  const t1 = [1, 0, 0, 0], n0 = [0, 0, 0, 0];
  // where the head is carried
  const dy = lie ? -0.19 : 0, dz = lie ? -0.05 : 0;
  const hp = (x, y, z) => [x, y + dy, z + dz];
  if (!lie) {
    prims.push(
      { a: [0, 0.75, -0.42], b: [0, 0.79, 0.26], r: [0.212, 0.248], sx: 0.76, k: 0.12, c: B },
      { a: [0, 0.8, -0.52], r: [0.2], sx: 0.86, k: 0.09, c: B },
      { a: [0.1, 0.87, 0.3], r: [0.115], k: 0.1, c: B }, { a: [-0.1, 0.87, 0.3], r: [0.115], k: 0.1, c: B },
      { a: [0, 0.74, 0.34], b: [0, 0.82, 0.44], r: [0.2, 0.165], sx: 0.8, k: 0.09, c: B },
      { a: [0, 0.87, 0.36], b: [0, 1.0, 0.64], r: [0.185, 0.132], sx: 0.82, k: 0.08, c: B, rig: [n0, t1] },
    );
  } else {
    prims.push(
      { a: [0, 0.3, -0.45], b: [0, 0.42, 0.24], r: [0.245, 0.275], sx: 0.82, k: 0.14, c: B },
      { a: [0, 0.48, 0.38], r: [0.24], sx: 0.8, k: 0.1, c: B },
      { a: [0, 0.54, 0.44], b: [0, 0.81, 0.6], r: [0.18, 0.132], sx: 0.84, k: 0.08, c: B, rig: [n0, t1] },
    );
  }
  prims.push(
    // broad flat-topped head, a straight nose, a heavy square muzzle and a deep chin
    { a: hp(0, 1.045, 0.72), b: hp(0, 1.035, 0.8), r: [0.14, 0.118], sx: 1.05, k: 0.045, c: B, rig: [t1, t1] },
    { a: hp(0, 1.055, 0.83), b: hp(0, 1.018, 0.975), r: [0.056, 0.035], sx: 1.15, k: 0.03, c: B, rig: [t1, t1] },
    { a: hp(0.05, 0.972, 0.928), r: [0.056], sx: 1.05, k: 0.016, c: L, rig: [t1, t1] }, { a: hp(-0.05, 0.972, 0.928), r: [0.056], sx: 1.05, k: 0.016, c: L, rig: [t1, t1] },
    { a: hp(0, 0.915, 0.83), b: hp(0, 0.918, 0.915), r: [0.056, 0.038], sx: 1.15, k: 0.022, c: L, rig: [t1, t1] },
    { a: hp(0.085, 0.995, 0.775), r: [0.076], k: 0.045, c: B, rig: [t1, t1] }, { a: hp(-0.085, 0.995, 0.775), r: [0.076], k: 0.045, c: B, rig: [t1, t1] },
    // the brows that give a lion his stare
    { a: hp(0.04, 1.105, 0.84), b: hp(0.088, 1.098, 0.812), r: [0.026, 0.02], k: 0.02, c: B, rig: [t1, t1] }, { a: hp(-0.04, 1.105, 0.84), b: hp(-0.088, 1.098, 0.812), r: [0.026, 0.02], k: 0.02, c: B, rig: [t1, t1] },
  );
  let hips = [V(), V(), V(), V()];
  if (!lie) {
    hips = legs(prims, extras, {
      x: 0.142, xh: 0.15, paw: true, hoof: B,
      front: [[0.74, 0.33, 0.128], [0.43, 0.355, 0.07], [0.22, 0.375, 0.052], [0.1, 0.395, 0.05], [0.055, 0.425, 0.054]],
      hind: [[0.77, -0.48, 0.162], [0.46, -0.37, 0.082], [0.24, -0.56, 0.047], [0.1, -0.53, 0.046], [0.055, -0.5, 0.053]],
      colour: [B, B, B],
    });
    // big round paws with their toes
    for (const [x, z, id] of [[0.142, 0.44, 1], [-0.142, 0.44, 2], [0.15, -0.49, 3], [-0.15, -0.49, 4]]) {
      for (let i = -1; i <= 1; i++) {
        const g = dress(new THREE.SphereGeometry(0.027, 7, 5).scale(1, 0.9, 1.35).translate(x + i * 0.033, 0.027, z + 0.035 - Math.abs(i) * 0.012), B, [0, id, 1, 0]);
        g.userData.leg = true;
        extras.push(g);
      }
    }
    extras.push(limb([[0, 0.84, -0.68], [0, 0.66, -0.83], [0, 0.45, -0.94], [0, 0.4, -1.08]], 0.044, 0.026, B, (q) => [0, 0, 0, clamp01((0.84 - q.y) / 0.4)], { sides: 7, n: 12 }));
    locks(extras, [[0, 0.41, -1.05], [0, 0.4, -1.12]], { count: 22, length: 0.1, width: 0.018, side: 0, colour: D, rig: () => [0, 0, 0, 1] });
  } else {
    for (const s of [-1, 1]) prims.push(
      { a: [s * 0.2, 0.3, -0.46], b: [s * 0.3, 0.14, -0.06], r: [0.18, 0.09], k: 0.06, c: B },
      { a: [s * 0.3, 0.064, -0.06], b: [s * 0.3, 0.054, 0.21], r: [0.064, 0.052], k: 0.03, c: B },
      { a: [s * 0.17, 0.36, 0.44], b: [s * 0.175, 0.1, 0.56], r: [0.118, 0.072], k: 0.05, c: B },
      { a: [s * 0.175, 0.068, 0.56], b: [s * 0.175, 0.056, 0.94], r: [0.068, 0.056], k: 0.03, c: B },
      { a: [s * 0.175, 0.048, 0.97], b: [s * 0.175, 0.045, 1.04], r: [0.068, 0.048], sx: 1.2, k: 0.018, c: B },
    );
    extras.push(limb([[0, 0.24, -0.7], [0.2, 0.06, -0.92], [0.5, 0.045, -0.78], [0.66, 0.045, -0.52]], 0.042, 0.026, B, [0, 0, 0, 0.2], { sides: 7, n: 14 }));
    locks(extras, [[0.64, 0.055, -0.55], [0.7, 0.05, -0.43]], { count: 20, length: 0.09, width: 0.018, side: 0, fall: [0.4, -0.2, 0.9], colour: D });
  }
  if (male) {
    // the mane: a thick ruff round the head, darkening down the chest and over the shoulders
    prims.push(
      { a: hp(0, 1.04, 0.62), r: [0.232], sx: 1.02, k: 0.06, c: D, rig: [[0.8, 0, 0, 0], [0.8, 0, 0, 0]] },
      { a: hp(0, 0.92, 0.55), b: [0, lie ? 0.42 : 0.66, lie ? 0.5 : 0.44], r: [0.2, 0.15], sx: 0.86, k: 0.07, c: D, rig: [[0.4, 0, 0, 0], n0] },
    );
    // its hair stands in masses, not as one smooth ball
    for (let i = 0; i < 22; i++) {
      const a = i * 2.39996, t = (i + 0.5) / 22, R = 0.185 + 0.03 * hash(i * 4.1);
      const c = hp(Math.sin(a) * R * 1.02, 1.04 + Math.cos(a) * R - 0.12 * t * t, 0.66 - 0.16 * t);
      if (c[1] > (lie ? 0.34 : 0.55)) prims.push({ a: c, r: [0.062 + 0.02 * hash(i)], k: 0.05, c: D, rig: [[0.7 * (1 - t) + 0.2, 0, 0, 0], [0.7 * (1 - t) + 0.2, 0, 0, 0]] });
    }
  }
  const out = male ? 1.22 : 1;
  for (const s of [-1, 1]) extras.push(ear(hp(s * 0.088 * out, 1.128 + (male ? 0.055 : 0), 0.712), hp(s * 0.128 * out, 1.222 + (male ? 0.062 : 0), 0.7), 0.092, male ? D : B, t1, fixed('#3a281e')));
  // the nose leather, the cleft of the lip below it
  extras.push(dress(new THREE.CylinderGeometry(0.036, 0.03, 0.022, 3).rotateX(Math.PI / 2 - 0.5).scale(1.15, 0.8, 1).translate(0, 1.018 + dy, 1.006 + dz), fixed('#5c342c'), t1));
  extras.push(limb([hp(0, 1.0, 1.008), hp(0, 0.972, 0.978), hp(0, 0.952, 0.968)], 0.0045, 0.004, fixed('#2e1c14'), t1, { sides: 4, n: 6 }));
  const face = { eye: [1.07 + dy, 0.872 + dz, 0.0165], mouth: [[0.95 + dy, 0.965 + dz], [0.937 + dy, 0.935 + dz], [0.94 + dy, 0.9 + dz], [0.962 + dy, 0.852 + dz]], iris: fixed('#b07c18'), lid: fixed('#3c2a1a'), lip: 0.0055 };
  const tawny = C('#94652f');
  const tone = (c, p, n, slots, mix) => {
    if (n.y < -0.35) mix(c, slots[2], 0.55 * smooth(-0.35, -0.8, n.y));
    if (p.y > 0.9 && n.y > 0.6 && !male) mix(c, slots[1], 0.08);
    // the mane is tawny where it frames the face and darkens over the chest
    if (male) mix(c, tawny, 0.75 * smooth(0.64, 0.72, p.z) * smooth(0.3, 0.22, Math.hypot(p.x, p.y - 1.04 - dy)) * smooth(0.12, 0.17, Math.hypot(p.x, p.y - 1.04 - dy)));
  };
  // shaggy tufts from behind the brow, round the cheeks and down the chest
  const ruff = male && {
    count: 900, length: 0.11, width: 0.012, reach: 0.4, lift: 0.3, colour: D, light: fixed('#6e4722'), face: fixed('#9a6c34'),
    axis: (t, out) => out.set(0, lerp(1.02 + dy, lie ? 0.5 : 0.8, smooth(0.2, 1, t)), lerp(0.755 + dz, lie ? 0.44 : 0.4, t)),
  };
  return { prims, extras, hips, face, tone, ruff, neck: V(0, lie ? 0.56 : 0.88, lie ? 0.42 : 0.36), tail: V(0, lie ? 0.24 : 0.83, -0.68), graze: 0.5, coat: 'hair', cell: 0.034, height: lie ? 0.95 : 1.15 };
};

// the town pigeon: blue-grey with two dark wing bars and the green-purple sheen at its neck
SPECIES.pigeon = () => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0], red = fixed('#b4564a');
  prims.push(
    { a: [0, 0.112, -0.05], b: [0, 0.13, 0.038], r: [0.05, 0.062], sx: 0.92, k: 0.03, c: B },
    { a: [0, 0.128, 0.052], r: [0.052], k: 0.03, c: B },
    { a: [0, 0.11, -0.085], b: [0, 0.092, -0.19], r: [0.03, 0.008], sx: 1.6, k: 0.02, c: B },
    { a: [0, 0.155, 0.068], b: [0, 0.203, 0.088], r: [0.033, 0.022], k: 0.018, c: B, rig: [[0, 0, 0, 0], [0.8, 0, 0, 0]] },
    { a: [0, 0.217, 0.096], b: [0, 0.217, 0.104], r: [0.026, 0.023], k: 0.012, c: D, rig: [t1, t1] },
  );
  for (const s of [-1, 1]) prims.push({ a: [s * 0.046, 0.14, 0.024], b: [s * 0.022, 0.12, -0.14], r: [0.032, 0.008], sx: 0.45, k: 0.008, c: B });
  extras.push(limb([[0, 0.214, 0.122], [0, 0.209, 0.138], [0, 0.202, 0.148]], 0.0075, 0.0022, fixed('#3a3432'), t1, { sides: 5, n: 4 }));
  for (const s of [-1, 1]) {
    const id = s < 0 ? 1 : 2, x = s * 0.024;
    const shank = limb([[x, 0.08, -0.006], [x, 0.045, -0.012], [x, 0.006, 0.004]], 0.007, 0.005, red, (q) => [0, id, clamp01((0.08 - q.y) / 0.08), 0], { sides: 4, n: 4 });
    shank.userData.leg = true;
    extras.push(shank);
    for (const [dx, dz] of [[-0.018, 0.03], [0, 0.036], [0.018, 0.03]]) {
      const toe = limb([[x, 0.008, 0.004], [x + dx, 0.003, 0.004 + dz]], 0.004, 0.002, red, [0, id, 1, 0], { sides: 3, n: 2 });
      toe.userData.leg = true;
      extras.push(toe);
    }
  }
  const face = { eye: [0.223, 0.108, 0.0045], plain: true, iris: fixed('#c4621c') };
  const tone = (c, p, n, slots, mix) => {
    if (p.z < 0.0 && p.y > 0.09 && Math.abs(p.x) > 0.022) mix(c, slots[1], 0.9 * Math.max(smooth(0.011, 0.005, Math.abs(p.z + 0.055 + (p.y - 0.12) * 0.6)), smooth(0.011, 0.005, Math.abs(p.z + 0.095 + (p.y - 0.12) * 0.6))));
    if (p.z < -0.14) mix(c, slots[1], smooth(-0.14, -0.165, p.z));
    if (p.y > 0.14 && p.y < 0.2 && p.z > 0.04) mix(c, slots[2], 0.85 * smooth(0.14, 0.16, p.y) * smooth(0.2, 0.18, p.y));
  };
  return { prims, extras, hips: [V(0, 0.08, 0), V(0, 0.08, 0), V(), V()], face, tone, neck: V(0, 0.15, 0.062), tail: V(0, 0.11, -0.1), graze: 1.5, coat: 'feather', cell: 0.0095, height: 0.25 };
};

// the white stork: white, black flight feathers, long red bill and legs
SPECIES.stork = () => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0], red = fixed('#c03a1c');
  prims.push(
    { a: [0, 0.665, -0.12], b: [0, 0.7, 0.1], r: [0.115, 0.135], sx: 0.86, k: 0.06, c: B },
    { a: [0, 0.65, -0.16], b: [0, 0.55, -0.42], r: [0.09, 0.022], sx: 0.9, k: 0.05, c: [B, D] },
    { a: [0, 0.745, 0.15], b: [0, 0.93, 0.255], r: [0.055, 0.033], k: 0.04, c: B, rig: [[0, 0, 0, 0], [0.5, 0, 0, 0]] },
    { a: [0, 0.93, 0.255], b: [0, 1.09, 0.245], r: [0.033, 0.03], k: 0.02, c: B, rig: [[0.5, 0, 0, 0], t1] },
    { a: [0, 1.11, 0.255], b: [0, 1.108, 0.278], r: [0.04, 0.033], k: 0.016, c: B, rig: [t1, t1] },
  );
  for (const s of [-1, 1]) prims.push({ a: [s * 0.088, 0.73, 0.04], b: [s * 0.042, 0.585, -0.46], r: [0.062, 0.012], sx: 0.42, k: 0.012, c: [B, D] });
  extras.push(limb([[0, 1.105, 0.3], [0, 1.085, 0.385], [0, 1.048, 0.475]], 0.0175, 0.003, red, t1, { sides: 7, n: 8, sz: 0.85 }));
  for (const s of [-1, 1]) {
    const id = s < 0 ? 1 : 2, x = s * 0.048;
    const shank = limb([[x, 0.6, -0.01], [x, 0.4, -0.06], [x, 0.29, -0.075], [x, 0.015, 0.004]], 0.02, 0.012, red, (q) => [0, id, clamp01((0.6 - q.y) / 0.6), 0], { sides: 5, n: 10 });
    shank.userData.leg = true;
    extras.push(shank);
    for (const [dx, dz] of [[-0.04, 0.07], [0, 0.085], [0.04, 0.07], [0, -0.04]]) {
      const toe = limb([[x, 0.014, 0.004], [x + dx, 0.005, 0.004 + dz]], 0.008, 0.004, red, [0, id, 1, 0], { sides: 3, n: 2 });
      toe.userData.leg = true;
      extras.push(toe);
    }
  }
  const face = { eye: [1.12, 0.278, 0.0065], plain: true };
  // the black of the wing: the lower, rear part of the folded feathers
  const tone = (c, p, n, slots, mix) => { if (p.z < -0.06) mix(c, slots[1], smooth(-0.015, 0.02, -(p.y - 0.69 - (p.z + 0.06) * 0.12)) * smooth(-0.06, -0.12, p.z)); };
  return { prims, extras, hips: [V(0, 0.6, 0), V(0, 0.6, 0), V(), V()], face, tone, neck: V(0, 0.76, 0.16), tail: V(0, 0.6, -0.3), graze: 1.7, coat: 'feather', cell: 0.018, height: 1.18 };
};

// a seal hauled out on a rock: the spindle body, the lifted head with its whiskers, the flippers
SPECIES.seal = () => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0];
  prims.push(
    { a: [0, 0.22, -0.16], b: [0, 0.255, 0.2], r: [0.215, 0.245], sx: 1.04, k: 0.12, c: B },
    { a: [0, 0.2, -0.22], b: [0, 0.085, -0.8], r: [0.18, 0.055], sx: 1.12, k: 0.09, c: B },
    { a: [0, 0.27, 0.27], b: [0, 0.46, 0.47], r: [0.19, 0.105], sx: 0.92, k: 0.09, c: B, rig: [[0, 0, 0, 0], t1] },
    { a: [0, 0.515, 0.525], r: [0.11], sx: 0.96, k: 0.04, c: B, rig: [t1, t1] },
    { a: [0, 0.495, 0.58], b: [0, 0.478, 0.665], r: [0.07, 0.048], sx: 1.1, k: 0.035, c: B, rig: [t1, t1] },
    { a: [0.032, 0.47, 0.66], r: [0.036], k: 0.018, c: L, rig: [t1, t1] }, { a: [-0.032, 0.47, 0.66], r: [0.036], k: 0.018, c: L, rig: [t1, t1] },
  );
  for (const s of [-1, 1]) {
    // the short fore flipper propped on the rock, the hind flippers spread like a fan behind
    prims.push({ a: [s * 0.18, 0.16, 0.16], b: [s * 0.3, 0.035, 0.26], r: [0.075, 0.034], k: 0.04, c: B }, { a: [s * 0.3, 0.028, 0.26], b: [s * 0.37, 0.018, 0.33], r: [0.03, 0.022], sx: 1.5, k: 0.02, c: D });
    extras.push(dress(ribbon([V(s * 0.01, 0.1, -0.79), V(s * 0.05, 0.075, -0.93), V(s * 0.06, 0.055, -1.05)], [V(s * 0.06, 0.08, -0.77), V(s * 0.15, 0.045, -0.9), V(s * 0.22, 0.025, -1.0)], { thickness: 0.018 }), D, [0, 0, 0, 0.3]));
    for (let i = 0; i < 4; i++) extras.push(limb([[s * 0.055, 0.475 - i * 0.008, 0.675 - i * 0.006], [s * 0.12, 0.47 - i * 0.017, 0.68 - i * 0.01], [s * 0.165, 0.445 - i * 0.024, 0.665 - i * 0.012]], 0.0017, 0.0008, fixed('#d8d4c8'), t1, { sides: 3, n: 4 }));
  }
  extras.push(dress(new THREE.IcosahedronGeometry(0.022, 1).scale(1.2, 0.75, 0.7).translate(0, 0.495, 0.712), NOSTRIL, t1));
  const face = { eye: [0.548, 0.595, 0.018], mouth: [[0.446, 0.69], [0.444, 0.66], [0.452, 0.61]], lip: 0.004, plain: true };
  const tone = (c, p, n, slots, mix) => {
    mix(c, slots[2], 0.65 * smooth(0.1, -0.6, n.y) + 0.0);
    mix(c, slots[1], 0.7 * smooth(0.56, 0.72, noise3(p.x * 15, p.y * 15, p.z * 13)) * smooth(-0.2, 0.4, n.y));
  };
  return { prims, extras, hips: [V(), V(), V(), V()], face, tone, neck: V(0, 0.34, 0.33), tail: V(0, 0.1, -0.75), graze: 0.45, coat: 'hair', cell: 0.029, height: 0.62 };
};

// the Indian peacock: blue neck and breast, the crown of little fans, barred wings and, folded behind
// him, the long train with its eyes (options.fan: without it, for a set piece that spreads it)
SPECIES.peacock = (o = {}) => {
  const prims = [], extras = [];
  const t1 = [1, 0, 0, 0], grey = fixed('#8a7a62'), gold = fixed('#a88a2a'), eyeBlue = fixed('#141e5c'), teal = fixed('#1c7a6e');
  prims.push(
    { a: [0, 0.5, -0.09], b: [0, 0.55, 0.07], r: [0.115, 0.135], sx: 0.86, k: 0.06, c: B },
    { a: [0, 0.52, -0.14], b: [0, 0.48, -0.3], r: [0.09, 0.04], sx: 1.15, k: 0.05, c: D },
    { a: [0, 0.6, 0.12], b: [0, 0.8, 0.235], r: [0.068, 0.033], k: 0.045, c: B, rig: [[0, 0, 0, 0], [0.6, 0, 0, 0]] },
    { a: [0, 0.8, 0.235], b: [0, 0.93, 0.262], r: [0.033, 0.027], k: 0.02, c: B, rig: [[0.6, 0, 0, 0], t1] },
    { a: [0, 0.945, 0.275], b: [0, 0.94, 0.305], r: [0.034, 0.027], k: 0.014, c: B, rig: [t1, t1] },
  );
  for (const s of [-1, 1]) prims.push({ a: [s * 0.098, 0.555, 0.045], b: [s * 0.062, 0.47, -0.25], r: [0.062, 0.022], sx: 0.45, k: 0.012, c: L });
  extras.push(limb([[0, 0.944, 0.325], [0, 0.93, 0.355], [0, 0.912, 0.368]], 0.0125, 0.003, fixed('#d4ccb0'), t1, { sides: 5, n: 4 }));
  for (let i = -2; i <= 2; i++) {
    const top = [i * 0.019, 1.045 - Math.abs(i) * 0.008, 0.262];
    extras.push(limb([[0, 0.97, 0.275], top], 0.0022, 0.0018, fixed('#1a2a4a'), t1, { sides: 3, n: 2 }));
    extras.push(dress(new THREE.IcosahedronGeometry(0.009, 0).translate(...top), teal, t1));
  }
  for (const s of [-1, 1]) {
    const id = s < 0 ? 1 : 2, x = s * 0.055;
    const shank = limb([[x, 0.42, -0.04], [x, 0.24, -0.075], [x, 0.012, 0.0]], 0.022, 0.011, grey, (q) => [0, id, clamp01((0.42 - q.y) / 0.42), 0], { sides: 5, n: 8 });
    shank.userData.leg = true;
    extras.push(shank);
    for (const [dx, dz] of [[-0.035, 0.065], [0, 0.08], [0.035, 0.065], [0, -0.04]]) {
      const toe = limb([[x, 0.012, 0.0], [x + dx, 0.004, dz]], 0.007, 0.003, grey, [0, id, 1, 0], { sides: 3, n: 2 });
      toe.userData.leg = true;
      extras.push(toe);
    }
  }
  if (!o.fan) {
    // the train: long plumes lying one over the next to the ground, each ending in its eye
    const n = coarse ? 26 : 64;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, k = hash(i * 7.31), a = (hash(i * 3.3) - 0.5) * 2;
      const root = V(a * 0.085, 0.595 - 0.07 * t - Math.abs(a) * 0.06, -0.1 - t * 0.28);
      const end = V(a * (0.12 + 0.1 * t), Math.max(0.035, 0.46 - t * 0.5 - Math.abs(a) * 0.07 + 0.05 * k), -0.45 - t * 1.0 - 0.12 * k);
      const mid = root.clone().lerp(end, 0.5).add(V(0, 0.06, 0));
      const w = V(coarse ? 0.07 : 0.046, 0, 0), tip = w.clone().multiplyScalar(0.75);
      extras.push(dress(ribbon([root.clone().add(w.clone().multiplyScalar(0.5)), mid.clone().add(w), end.clone().add(tip)], [root.clone().sub(w.clone().multiplyScalar(0.5)), mid.clone().sub(w), end.clone().sub(tip)]), k > 0.62 ? fixed('#3a5a2a') : k > 0.3 ? D : fixed('#1a4a4a'), [0, 0, 0, 0.25 * t]));
      if (i % 2 === 0) for (const [r, colour, up] of [[0.024, gold, 0.006], [0.0155, teal, 0.009], [0.0085, eyeBlue, 0.012]]) {
        extras.push(dress(new THREE.CircleGeometry(r, coarse ? 5 : 8).rotateX(-Math.PI / 2 - 0.25).translate(end.x, end.y + up, end.z + 0.035), colour, [0, 0, 0, 0.25 * t]));
      }
    }
  }
  else {
    // the train raised and spread: rows of plumes lying over one another, each broad at its end where the
    // eye is, the shorter rows in front so that the eyes behind show between them
    const rows = coarse ? [[0.58, 13], [0.95, 19]] : [[0.5, 15], [0.74, 21], [0.99, 27]];
    rows.forEach(([len, count], row) => {
      const z = -0.2 - 0.016 * (rows.length - 1 - row), sweep = 1.56;
      for (let i = 0; i < count; i++) {
        const a = lerp(-sweep, sweep, i / (count - 1)) + (hash(i * 3.1 + row) - 0.5) * 0.05;
        const along = V(Math.sin(a), Math.cos(a), 0), across = V(along.y, -along.x, 0);
        const long = len * (0.93 + 0.13 * hash(i + row * 17)), half = long * (sweep / (count - 1)) * 0.82;
        // (alternate plumes a hair apart, so that they overlap without flickering)
        const at = (u, w) => V(0, 0.5, z - 0.035 * u + (i % 2) * 0.004).addScaledVector(along, long * u).addScaledVector(across, w);
        const line = [[0.06, 0.004], [0.5, half * 0.5], [0.78, half], [0.95, half * 0.85], [1.03, half * 0.2]];
        const colour = (i + row) % 3 === 0 ? fixed('#1f5238') : (i + row) % 3 === 1 ? D : fixed('#3c6a2a');
        extras.push(dress(ribbon(line.map(([u, w]) => at(u, w)), line.map(([u, w]) => at(u, -w))), colour, [0, 0, 0, 0]));
        const r = Math.min(0.042, half * 0.7), eye = at(0.83, 0);
        for (const [k, tint_, lift] of [[1, gold, 0.006], [0.68, teal, 0.009], [0.38, eyeBlue, 0.012]]) {
          extras.push(dress(new THREE.CircleGeometry(r * k, coarse ? 6 : 10).scale(1, 1.15, 1).rotateZ(-a).translate(eye.x, eye.y, eye.z + lift), tint_, [0, 0, 0, 0]));
        }
      }
    });
  }
  const face = { eye: [0.952, 0.292, 0.0065], plain: true };
  const tone = (c, p, n, slots, mix) => {
    // bare white patches about the eye, and the barring of the wing
    if (p.y > 0.92 && Math.abs(p.x) > 0.018 && p.z > 0.27) mix(c, WHITE_, smooth(0.014, 0.006, Math.abs(p.y - 0.938)) + smooth(0.014, 0.006, Math.abs(p.y - 0.968)));
    if (Math.abs(p.x) > 0.075 && p.z < 0.06 && p.y > 0.42 && p.y < 0.62) mix(c, slots[1], 0.6 * smooth(0.2, 0.8, Math.sin(p.z * 130 + p.y * 40)));
  };
  return { prims, extras, hips: [V(0, 0.42, 0), V(0, 0.42, 0), V(), V()], face, tone, neck: V(0, 0.62, 0.13), tail: V(0, 0.5, -0.3), graze: 1.5, coat: 'feather', cell: 0.015, height: 1.05 };
};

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
  donkey: ['#7b7067', '#2c2520', '#cdc3b4'], donkeybrown: ['#6d5242', '#261b14', '#cbbaa4'], donkeydark: ['#453a33', '#191310', '#b8a996'], donkeypale: ['#9c9388', '#423a33', '#ddd5c8'],
  mule: ['#64422a', '#1a100a', '#bfab90'], mulebrown: ['#6a452c', '#1d130c', '#c0ab8e'], mulegrey: ['#8a8279', '#3a332d', '#c9c1b3'], muleblack: ['#27201c', '#0f0c0a', '#a89884'],
  swampbuffalo: ['#5a5550', '#37312c', '#aaa196'], riverbuffalo: ['#2b2826', '#151312', '#4c4643'], nilebuffalo: ['#3d3835', '#1e1b1a', '#66605a'],
  white: ['#d8d4cc', '#aaa49a', '#e8e4dc'], nilegrey: ['#8a8078', '#3c342e', '#cbc4b8'],
  duckdrake: ['#8d8a84', '#1c4632', '#66382a'], duckhen: ['#8a6a48', '#4c3622', '#a4855e'], duckkhaki: ['#94774e', '#5c4428', '#ab9068'], duckwhite: ['#e9e6dc', '#e6e2d6', '#efece2'],
  duckpied: ['#d9d4c6', '#4a3626', '#e6e2d8'], swan: ['#f0eee6', '#eeebe2', '#f4f2ec'],
  blackpig: ['#2f2a28', '#4a3c38', '#1c1918'], pinkpig: ['#b8907e', '#c9a494', '#d8c0b0'], spotpig: ['#c4a494', '#2a2422', '#d8c0b0'],
  henbrown: ['#8a4c24', '#3a2416', '#b4763c'], henblack: ['#26221e', '#141210', '#4a4038'], henwhite: ['#e6e0d2', '#cfc6b4', '#eee8da'], cock: ['#8c2c12', '#10281e', '#d89020'],
  gingercat: ['#c47c30', '#8a4c18', '#e8d4b4'], blackcat: ['#24211f', '#141211', '#d8d2c8'], whitecat: ['#e6e2d8', '#d0cabe', '#efebe2'], tabbycat: ['#8c7c66', '#3c3126', '#d8ccba'],
  macaque: ['#76644a', '#342a20', '#bc937a'], rhesus: ['#8a6440', '#3e2c1e', '#bc846c'], cormorant: ['#17191d', '#121317', '#cf9c38'],
  collie: ['#1a181b', '#121012', '#e6e2d8'], mountaindog: ['#1e1a17', '#0f0d0c', '#9c6c3c'], pariah: ['#aa7849', '#4a3522', '#dccaa6'], blackdog: ['#26211e', '#141110', '#8a7a66'],
  pigeon: ['#8a929e', '#3c424e', '#4a6e5c'], pigeondark: ['#5a5e68', '#24262c', '#54406a'], pigeonpied: ['#c4c0b8', '#5a4a40', '#7a6a78'],
  stork: ['#eeede6', '#151316', '#c8401e'], peacock: ['#1b4f9e', '#2e6440', '#9a8666'], sealgrey: ['#86827a', '#46433d', '#bdb7aa'], sealbrown: ['#6c5a48', '#382e26', '#a89478'],
  wildebeest: ['#7e746a', '#2b2521', '#c4b8a0'], gazelle: ['#b07e3e', '#1d1610', '#e6dec8'], lion: ['#b8915a', '#5a3818', '#ddc99c'], leopard: ['#c4963e', '#2a1c0c', '#e4d4ac'],
  mountaingoat: ['#e6e2d6', '#d0cabc', '#efebe0'], bighorn: ['#7a6046', '#3a2a1c', '#ded2bc'],
  brownsheep: ['#8a6c4c', '#3c2a1e', '#b8a07c'], blackgoat: ['#211d1b', '#0f0d0c', '#6e6258'], redgoat: ['#7c4a2c', '#2e1c12', '#c2a582'], piedgoat: ['#cfc6b6', '#3a2a1e', '#e6dfd0'],
};

const DEFAULT_COAT = {
  cow: 'brown', horse: 'bay', sheep: 'merino', goat: 'goatbrown', deer: 'red', moose: 'moose', elephant: 'asian', giraffe: 'giraffe', camel: 'camel',
  llama: 'llama', yak: 'yak', kangaroo: 'roo', penguin: 'penguin', donkey: 'donkey', buffalo: 'swampbuffalo', duck: 'duckhen', swan: 'swan', dog: 'pariah',
  monkey: 'macaque', cormorant: 'cormorant', pig: 'blackpig', chicken: 'henbrown', cat: 'tabbycat',
  pigeon: 'pigeon', stork: 'stork', peacock: 'peacock', seal: 'sealgrey',
};

/* ---------- shapes, made once a session ---------- */
// cell size: close up, in a group, far off, very far off
const DETAIL = [1, 1.45, 2.1, 3];
const shapes = new Map(), tints = new Map();

export function* bodySteps(name, options = {}, detail = 0) {
  const key = `${name}|${JSON.stringify(options)}|${detail}`;
  if (shapes.has(key)) return shapes.get(key);
  coarse = detail >= 2;
  const spec = SPECIES[name](options);
  if (options.lie && spec.couch) couch(spec, spec.couch);
  coarse = false;
  yield;
  const geo = yield* skinSteps(spec.prims, spec.cell * DETAIL[detail]);
  yield;
  maneOn(spec, geo, spec.extras, detail);
  ruffOn(spec, geo, spec.extras, detail);
  beardOn(spec, geo, spec.extras, detail);
  if (detail < 2) faceOn(spec, geo, spec.extras);
  else if (spec.face && !spec.face.plain) {
    const cast = caster(geo), [ey, ez, r] = spec.face.eye;
    for (const s of [-1, 1]) {
      const hit = cast(V(s * 2, ey, ez), V(-s, 0, 0));
      if (hit) { const at = hit.p.addScaledVector(hit.n, -r * 0.35); spec.extras.push(dress(new THREE.IcosahedronGeometry(r * 1.1, 0).translate(at.x, at.y, at.z), EYE, HEAD)); }
    }
  }
  yield;
  // thin extras (lids, locks, eyes) are not worth their triangles far away
  const extras = detail < 2 ? spec.extras : spec.extras.filter((g) => g.attributes.position.count > 40 || g.userData.leg || g.userData.keep);
  const merged = mergeGeometries([geo, ...extras]);
  spec.skinVerts = geo.attributes.position.count;
  spec.skinIndex = geo.index.count;
  geo.dispose();
  spec.extras.forEach((g) => g.dispose());
  spec.extras = null;
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  merged.userData = spec;
  if (!shapes.has(key)) shapes.set(key, merged);
  return shapes.get(key);
}
export const bodyGeometry = (name, options, detail = 0) => finishSteps(bodySteps(name, options, detail));

// the shape in one coat: colour slots resolved, markings painted on
export function tinted(name, options = {}, coat = DEFAULT_COAT[name], detail = 0) {
  const key = `${name}|${JSON.stringify(options)}|${coat}|${detail}`;
  let out = tints.get(key);
  if (out) return out;
  const base = bodyGeometry(name, options, detail), spec = base.userData;
  const src = base.attributes.color, pos = base.attributes.position, nor = base.attributes.normal, col = new Float32Array(src.count * 3);
  // a coat is a name from the table or the three colours themselves: body, points, light
  const slots = (Array.isArray(coat) ? coat : COATS[coat] || COATS.bay).map(C), c = new THREE.Color(), p = V(), n = V();
  const mix = (into, to, k) => { if (k > 0) into.lerp(to, Math.min(1, k)); };
  for (let i = 0; i < src.count; i++) {
    const r = src.getX(i), g = src.getY(i), b = src.getZ(i);
    if (r < 0 || g < 0 || b < 0) { col.set([-r, -g, -b], i * 3); continue; }
    const [s0, s1, s2] = slots;
    c.setRGB(r * s0.r + g * s1.r + b * s2.r, r * s0.g + g * s1.g + b * s2.g, r * s0.b + g * s1.b + b * s2.b);
    if (spec.tone && i < spec.skinVerts) spec.tone(c, p.fromBufferAttribute(pos, i), n.fromBufferAttribute(nor, i), slots, mix);
    col.set([c.r, c.g, c.b], i * 3);
  }
  out = shell(base);
  out.boundingBox = base.boundingBox;
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.userData = spec;
  tints.set(key, out);
  return out;
}

/* ---------- coats, drawn per pixel ---------- */
const FUR = `
  float streak = wNoise(vObj * vec3(70., 22., 14.) + vSeed * 40.);
  diffuseColor.rgb *= 1. + (streak - .5) * .3 * wFine(.03);
  diffuseColor.rgb *= .84 + .32 * wNoise(vObj * 4.2 + vSeed * 17.);`;
const COAT = {
  hair: { colour: FUR, roughness: 0.78 },
  // a dromedary's short matted wool: clumps and whorls that catch the light, never a smooth hide
  camel: {
    colour: `
      float clump = wNoise(vObj * vec3(26., 34., 22.) + vSeed * 23.);
      float streak = wNoise(vObj * vec3(95., 40., 24.) + vSeed * 40.);
      diffuseColor.rgb *= 1. + (clump - .5) * .42 * wFine(.06) + (streak - .5) * .28 * wFine(.028);
      diffuseColor.rgb *= .82 + .36 * wNoise(vObj * 6.5 + vSeed * 17.);`,
    bump: 'h = (wNoise(vObj * vec3(30., 38., 26.)) * .0075 + wNoise(vObj * 11.) * .008) * wFine(.08);', roughness: 0.93,
  },
  fleece: {
    colour: 'diffuseColor.rgb *= .86 + .2 * wNoise(vObj * 36. + vSeed * 9.) * wFine(.05) + .1 * wNoise(vObj * 6.);',
    bump: 'h = wNoise(vObj * 38.) * .008 * wFine(.06);', roughness: 1,
  },
  wool: {
    colour: 'diffuseColor.rgb *= .8 + .28 * wNoise(vObj * 24. + vSeed * 9.) * wFine(.07) + .12 * wNoise(vObj * 5.);',
    bump: 'h = (wNoise(vObj * 30.) * .011 + wNoise(vObj * 12.) * .014) * wFine(.09);', roughness: 1,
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
  // long hanging hair
  shag: {
    colour: `
      float hank = wNoise(vObj * vec3(38., 7., 26.) + vSeed * 9.);
      diffuseColor.rgb *= 1. + (hank - .5) * .45 * wFine(.05);
      diffuseColor.rgb *= .86 + .28 * wNoise(vObj * 5. + vSeed * 3.);`,
    bump: 'h = wNoise(vObj * vec3(34., 8., 24.)) * .012 * wFine(.06);', roughness: 0.9,
  },
  feather: {
    colour: `
      vec3 q = vObj * vec3(70., 70., 34.);
      float row = wNoise(q + vSeed * 9.);
      diffuseColor.rgb *= 1. + (row - .5) * .26 * wFine(.022);
      diffuseColor.rgb *= .93 + .14 * wNoise(vObj * 11. + vSeed * 3.);`,
    roughness: 0.66,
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

// the material of a herd drawn as instances: aAnim = phase, head down (0..1), walking (0..1), head turn
const herds = cache();
export function animalMaterial(spec) {
  const key = `${spec.coat}|${spec.graze}|${spec.neck.y}|${spec.neck.z}|${spec.vertex ? spec.vertex.length : 0}|${spec.height}|${spec.poll}`;
  return memo(herds, key, () => {
    const coat = COAT[spec.coat] || COAT.hair;
    const tall = spec.height > 2.6;
    return solid({
      key: `animal-${key}`, side: THREE.DoubleSide, roughness: coat.roughness, colour: coat.colour, bump: coat.bump,
      uniforms: {
        uNeck: { value: spec.neck }, uTail: { value: spec.tail }, uHips: { value: spec.hips },
        uPoll: { value: new THREE.Vector3(spec.poll?.[1] || 0, spec.poll?.[2] || 0, spec.poll ? NOD : 0) },
        uGait: { value: new THREE.Vector4(spec.graze, tall ? 0.24 : 0.36, spec.height * 0.05, tall ? 2.6 : 4.4) },
      },
      head: 'attribute vec4 aAnim; uniform vec3 uNeck, uTail, uPoll; uniform vec3 uHips[4]; uniform vec4 uGait;',
      vertex: `
        ${spec.vertex || ''}
        if (rig.x > .9 && uPoll.z > 0.) {
          mat3 m = rotX(-uPoll.z * uGait.x * aAnim.y * smoothstep(.9, 1., rig.x));
          vec3 poll = vec3(0., uPoll.x, uPoll.y);
          wPos = poll + m * (wPos - poll); wNor = m * wNor;
        }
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


/* ================================ figures standing in a part ================================ */
// A figure is baked into a kit Builder where the pack stands it, amid its harness, cloth and cart, and
// comes out of b.part() as a group of the same geometry with its coat material. It breathes, moves
// its head and swishes its tail: the directions of those movements are baked in with it.
const figureMats = new Map();
const CLOCK = { get value() { return (performance.now() / 1000) % 3600; } };
export function figureMaterial(kind = 'hair') {
  let m = figureMats.get(kind);
  if (m) return m;
  const coat = COAT[kind] || COAT.hair;
  m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: coat.roughness, metalness: 0, side: THREE.DoubleSide });
  m.name = `animal-${kind}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFig = CLOCK;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aObj; attribute vec4 aSway, aSwish; uniform float uFig; varying vec3 vObj; varying float vSeed;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float seed = 0.;
          #ifdef USE_INSTANCING
            seed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
          #endif
          float ph = aSway.w + seed * 6.2832;
          // the head drops to the grass now and again and comes up to look; the tail swings; the ribs fill
          transformed += aSway.xyz * (sin(uFig * .8 + ph) * .035 + smoothstep(.55, .95, sin(uFig * .29 + ph * 2.1)) * .16);
          if (aSwish.w < -5.) {
            float gait = uFig * 4.6 - aSwish.w - 10. + seed * 6.2832;
            transformed += aSwish.xyz * sin(gait);
            transformed.y += max(0., cos(gait)) * length(aSwish.xyz) * .22;
          } else {
            transformed += aSwish.xyz * sin(uFig * 1.9 + ph * 3.) * sin(uFig * .53 + ph) * .55;
            transformed += objectNormal * aSwish.w * sin(uFig * 1.6 + ph * 5.) * .006;
          }
          vObj = aObj; vSeed = fract(aSway.w * .1591 + seed);
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vObj; varying float vSeed;
        float wHash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float wNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
          return mix(mix(mix(wHash(i), wHash(i + vec3(1,0,0)), f.x), mix(wHash(i + vec3(0,1,0)), wHash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(wHash(i + vec3(0,0,1)), wHash(i + vec3(1,0,1)), f.x), mix(wHash(i + vec3(0,1,1)), wHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float wFine(float size){ return 1. - smoothstep(size * .35, size * 1.1, length(fwidth(vObj))); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${coat.colour} }`);
    if (coat.bump) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float h; { ${coat.bump} }
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`);
    }
  };
  m.customProgramCacheKey = () => `animal-figure-${kind}`;
  figureMats.set(kind, m);
  return m;
}

// the shape posed (head down or turned, mid-stride) with its movements worked out, in species space
const protos = new Map();
function proto(name, options, coat, detail, graze, turn, stride, going = false) {
  const key = `${name}|${JSON.stringify(options)}|${coat}|${detail}|${graze}|${turn}|${stride}|${going}`;
  let out = protos.get(key);
  if (out) return out;
  const geo = tinted(name, options, coat, detail), spec = geo.userData;
  const src = geo.attributes.position, nor = geo.attributes.normal, rig = geo.attributes.rig, count = src.count;
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), sway = new Float32Array(count * 3), swish = new Float32Array(count * 3), breath = new Float32Array(count);
  // the walk's footfall: left hind, left fore, right hind, right fore
  const BEAT = [0.25, 0.75, 0, 0.5];
  const p = V(), n = V(), X = V(1, 0, 0), Y = V(0, 1, 0), q = new THREE.Quaternion(), yaw = new THREE.Quaternion();
  const neck = spec.neck, pitch = graze * (spec.graze || 1.2), poll = spec.poll && V(...spec.poll);
  for (let i = 0; i < count; i++) {
    p.fromBufferAttribute(src, i); n.fromBufferAttribute(nor, i);
    const rn = rig.getX(i), leg = Math.round(rig.getY(i)), lw = rig.getZ(i), rt = rig.getW(i);
    if (poll && pitch > 0 && rn > 0.9) {
      q.setFromAxisAngle(X, -NOD * pitch * smooth(0.9, 1, rn));
      p.sub(poll).applyQuaternion(q).add(poll); n.applyQuaternion(q);
    }
    if (rn > 0 && (pitch || turn)) {
      q.setFromAxisAngle(X, pitch * rn).premultiply(yaw.setFromAxisAngle(Y, turn * rn));
      p.sub(neck).applyQuaternion(q).add(neck); n.applyQuaternion(q);
    }
    if (leg > 0 && stride && spec.hips) {
      // diagonal pairs: left fore with right hind, right fore with left hind
      const hip = spec.hips[leg - 1], a = stride * (leg === 1 || leg === 4 ? 1 : -1) * lw;
      q.setFromAxisAngle(X, a);
      p.sub(hip).applyQuaternion(q).add(hip); n.applyQuaternion(q);
    }
    position.set([p.x, p.y, p.z], i * 3); normal.set([n.x, n.y, n.z], i * 3);
    if (rn > 0) sway.set([0, -(p.z - neck.z) * rn, (p.y - neck.y) * rn], i * 3);
    if (rt > 0) swish.set([Math.hypot(p.y - spec.tail.y, p.z - spec.tail.z) * rt * 0.45, 0, 0], i * 3);
    if (!rn && !leg && !rt && i < spec.skinVerts) breath[i] = clamp01(1 - Math.abs(p.z) / (Math.abs(neck.z) + 0.15)) * smooth(neck.y * 0.55, neck.y * 0.8, p.y);
    if (going && leg > 0 && lw > 0 && spec.hips) {
      // a swinging leg carries its own direction of travel; a breath below -5 says so, and when
      const hip = spec.hips[leg - 1], k = 0.3 * lw;
      swish.set([0, -(p.z - hip.z) * k, (p.y - hip.y) * k], i * 3);
      breath[i] = -10 - BEAT[leg - 1] * TAU;
    }
  }
  out = { position, normal, sway, swish, breath, obj: src.array, color: geo.attributes.color.array, index: geo.index.array, count, spec, kind: spec.coat, skinIndex: spec.skinIndex };
  protos.set(key, out);
  return out;
}

const poseOf = ({ pose = 'stand', options = {}, graze = 0, turn = 0, stride = 0, walking = false }) => ({
  options: pose === 'lie' ? { ...options, lie: true } : pose === 'swim' ? { ...options, swim: true } : options,
  graze: pose === 'graze' ? 1 : graze, turn, stride: walking ? 0 : pose === 'walk' ? stride || 0.22 : stride,
});

// Stands one animal in a kit Builder, facing +z of the frame it is in, feet (or waterline) at y.
//   pose: 'stand' | 'walk' | 'graze' | 'lie' | 'swim'; still: in harness or ridden, the head stays put
//   detail: 0 close by the road, 1 in a group, 2 farther off
//   walking: the legs step (for a part that is moved along: a cart in the traffic, a caravan)
export function figure(b, name, o = {}) {
  const { coat = DEFAULT_COAT[name], x = 0, y = 0, z = 0, ry = 0, scale = 1, detail = 0, still = false, pose, walking = false } = o;
  const look = poseOf(o);
  const first = proto(name, look.options, coat, detail, look.graze, look.turn, look.stride, walking);
  const sink = pose === 'swim' ? first.spec.swim : 0;
  const m = b.matrix.clone().multiply(new THREE.Matrix4().compose(V(x, y - sink * scale, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(scale, scale, scale)));
  (b.beasts || (b.beasts = [])).push({ name, m, still, grazing: look.graze > 0.5, first, far: () => proto(name, look.options, coat, Math.max(detail, 3), look.graze, look.turn, look.stride, walking) });
  return b;
}

// the kit's part with its figures joined on: the same attributes throughout (zero where they mean
// nothing), an index, and one draw group per kind of coat
function join(part, list, far) {
  const [g, material] = part;
  const materials = [material].flat(), own = materials.length;
  const nk = g.attributes.position.count;
  const made = list.map((beast) => ({ ...beast, p: far ? beast.far() : beast.first }));
  made.sort((a, b) => (a.p.kind < b.p.kind ? -1 : a.p.kind > b.p.kind ? 1 : 0));
  let nv = nk, ni = nk;
  for (const beast of made) { nv += beast.p.count; ni += beast.p.index.length; }
  const out = new THREE.BufferGeometry(), data = {};
  for (const [name, a] of Object.entries(g.attributes)) {
    data[name] = new Float32Array(nv * a.itemSize);
    data[name].set(a.array);
    out.setAttribute(name, new THREE.BufferAttribute(data[name], a.itemSize));
  }
  for (const [name, size] of [['aObj', 3], ['aSway', 4], ['aSwish', 4]]) {
    data[name] = new Float32Array(nv * size);
    out.setAttribute(name, new THREE.BufferAttribute(data[name], size));
  }
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  for (let i = 0; i < nk; i++) index[i] = i;
  if (g.groups.length) for (const q of g.groups) out.addGroup(q.start, q.count, q.materialIndex);
  else if (nk) out.addGroup(0, nk, 0);
  let v = nk, at = nk, run = null;
  const p = V(), turn = new THREE.Matrix3(), rot = new THREE.Matrix3(), mats = [];
  const close = () => { if (run) out.addGroup(run.start, at - run.start, own + run.slot); };
  for (const beast of made) {
    const q = beast.p, m = beast.m;
    if (!run || run.kind !== q.kind) { close(); run = { kind: q.kind, start: at, slot: mats.push(figureMaterial(q.kind)) - 1 }; }
    turn.setFromMatrix4(m); rot.getNormalMatrix(m);
    // (a head already down to the grass only comes up, now and then, to look)
    const scale = m.getMaxScaleOnAxis(), quiet = beast.still ? 0.12 : beast.grazing ? -2.2 : 1, phase = hash(m.elements[12] * 3.7 + m.elements[14] * 1.3 + m.elements[13]) * TAU;
    for (let i = 0; i < q.count; i++, v++) {
      p.fromArray(q.position, i * 3).applyMatrix4(m); data.position.set([p.x, p.y, p.z], v * 3);
      p.fromArray(q.normal, i * 3).applyMatrix3(rot).normalize(); data.normal.set([p.x, p.y, p.z], v * 3);
      data.color.set([q.color[i * 3], q.color[i * 3 + 1], q.color[i * 3 + 2]], v * 3);
      data.aObj.set([q.obj[i * 3], q.obj[i * 3 + 1], q.obj[i * 3 + 2]], v * 3);
      p.fromArray(q.sway, i * 3).applyMatrix3(turn).multiplyScalar(quiet); data.aSway.set([p.x, p.y, p.z, phase], v * 4);
      const stepping = q.breath[i] < -5;
      p.fromArray(q.swish, i * 3).applyMatrix3(turn).multiplyScalar(beast.still && !stepping ? 0.6 : 1);
      data.aSwish.set([p.x, p.y, p.z, stepping ? q.breath[i] : q.breath[i] * scale * (beast.still ? 0.5 : 1)], v * 4);
    }
    const base = v - q.count;
    for (let i = 0; i < q.index.length; i++) index[at++] = q.index[i] + base;
  }
  close();
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  Object.assign(out.userData, g.userData);
  out.userData.beasts = made.length;
  return [out, [...materials, ...mats]];
}

const basePart = Builder.prototype.part;
Builder.prototype.part = function (kit) {
  const plain = basePart.call(this, kit);
  if (!this.beasts) return plain;
  const list = this.beasts, out = join(plain, list, false);
  // the same with light figures, for adopt() below
  out[0].userData.farPart = () => join(plain, list, true)[0];
  return out;
};

// call on a freshly made part that may hold figures: gives it a light model for the far chunks
export function adopt(part) {
  const make = part?.geometry?.userData.farPart;
  if (make && !part.lod && !part.detail) part.lod = make();
  return part;
}

/* ---------- where the skin is, for harness, cloth and riders ---------- */
const hugs = new Map();
// Points on the skin of a figure, in the figure's own frame (before x, y, z, ry), at its scale.
export function hug(name, o = {}) {
  const { coat = DEFAULT_COAT[name], scale = 1, detail = 0 } = o;
  const look = poseOf(o);
  const q = proto(name, look.options, coat, detail, look.graze, look.turn, look.stride);
  const key = `${name}|${JSON.stringify(look)}|${detail}`;
  let cast = hugs.get(key);
  if (!cast) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(q.position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(q.normal, 3));
    geo.setIndex(new THREE.BufferAttribute(q.index.slice(0, q.skinIndex), 1));
    hugs.set(key, cast = caster(geo));
  }
  const ray = (origin, dir) => {
    const hit = cast(origin.clone().divideScalar(scale), dir.clone().normalize());
    if (hit) hit.p.multiplyScalar(scale);
    return hit;
  };
  const top = (z, x = 0) => ray(V(x, 9 * scale, z), V(0, -1, 0))?.p.y ?? q.spec.height * scale * 0.8;
  const belly = (z, x = 0) => ray(V(x, -3, z), V(0, 1, 0))?.p.y ?? q.spec.height * scale * 0.4;
  // the flank at height y: how far out the skin is on one side
  const flank = (z, y, side = 1) => ray(V(side * 4, y, z), V(-side, 0, 0))?.p.x ?? side * 0.2 * scale;
  // points round the body at z, from angle a0 to a1 (0 = over the back, +-PI = under the belly)
  const ring = (z, a0, a1, n, lift = 0.012, axis = null) => {
    const y = axis ?? (top(z) * 0.62 + belly(z) * 0.38);
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n, dir = V(Math.sin(a), Math.cos(a), 0);
      const from = V(0, y, z).addScaledVector(dir, 4);
      const hit = ray(from, dir.clone().negate());
      return hit ? hit.p.addScaledVector(hit.n, lift) : V(0, y, z).addScaledVector(dir, 0.2 * scale);
    });
  };
  // points round a neck or muzzle: centre, the axis it goes round, and how far out to look from
  const loop = (centre, axis, n, lift = 0.01, reach = 0.5) => {
    const c = centre.clone().multiplyScalar(scale), ax = axis.clone().normalize();
    const u = Math.abs(ax.x) < 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    u.addScaledVector(ax, -u.dot(ax)).normalize();
    const v = ax.clone().cross(u);
    return Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * TAU, dir = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      const hit = ray(c.clone().addScaledVector(dir, reach * scale), dir.clone().negate());
      return hit ? hit.p.addScaledVector(hit.n, lift) : c.clone().addScaledVector(dir, 0.1 * scale);
    });
  };
  return { ray, top, belly, flank, ring, loop, scale, spec: q.spec };
}

/* ---------- tack ---------- */
// A cloth over the back that follows the skin: from z0 to z1, `a` radians down each side, with a
// border of another stuff, stripes, and an optional fringe hanging from its lower edges.
export function cloth(b, h, { z0, z1, a = 1.5, lift = 0.018, mat, trim, stripe, fringe = 0, rows = 8, cols = 14, hang = 0 }) {
  const rings = Array.from({ length: rows + 1 }, (_, i) => h.ring(z0 + ((z1 - z0) * i) / rows, -a, a, cols, lift + 0.004 * Math.sin((i / rows) * Math.PI)));
  if (hang) for (const r of rings) for (const [end, next] of [[0, 1], [cols, cols - 1]]) { r[end] = r[end].clone(); r[end].y -= hang; r[end].x = r[next].x * 1.04; }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const edge = trim && (i === 0 || i === rows - 1 || j === 0 || j === cols - 1);
      const tone = edge ? trim : stripe && (i === 2 || i === rows - 3) ? stripe : mat;
      b.quad(rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1], tone);
    }
  }
  if (fringe) {
    for (const j of [0, cols]) {
      for (let i = 0; i < rows * 3; i++) {
        const u = i / (rows * 3), k = Math.floor(u * rows), t = u * rows - k;
        const p = rings[k][j].clone().lerp(rings[k + 1][j], t);
        b.blade(p.clone().add(V(0, 0, -0.012)), p.clone().add(V(0, 0, 0.012)), p.clone().add(V(Math.sign(p.x) * 0.008, -fringe, 0)), trim || mat);
      }
    }
  }
}
// a leather strap or band lying on the skin, through points given by hug(): their normals give its face
export function strap(b, pts, width, mat, { closed = false } = {}) {
  const n = pts.length;
  const sides = pts.map((p, i) => {
    const d = V().subVectors(pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)]).normalize();
    const out = V(p.x, 0.25, 0).normalize();
    return d.cross(out).normalize().multiplyScalar(width / 2);
  });
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n, a = pts[i], c = pts[j];
    const q = [a.clone().sub(sides[i]), c.clone().sub(sides[j]), c.clone().add(sides[j]), a.clone().add(sides[i])];
    b.quad(q[0], q[1], q[2], q[3], mat).quad(q[1], q[0], q[3], q[2], mat);
  }
}

/* ---------- loading ---------- */
// builds the shapes a place needs a few milliseconds at a time: [[name, options?, detail?], ...]
export async function prewarm(kit, list) {
  for (const [name, options = {}, detail = 0] of list) {
    const job = bodySteps(name, options, detail);
    while (!job.next().done) await kit.breathe();
  }
}
export { COATS, DEFAULT_COAT, clock };
