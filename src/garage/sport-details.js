// Exterior jewellery: lamps, grilles, mirrors, exhausts, handles, plates and wipers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  V, mix, linspace, surface, box, tube, rod, cyl, torus, disc, lathe,
  decal, ribbon, moulding, rounded, ellipse, mirrorX,
} from './sport-kit.js';

/** symmetric add: geometry may be null when the projector missed */
export const two = (parts, key, g, color) => (g ? parts.both(key, g, color) : null);
export const one = (parts, key, g, color) => (g ? parts.add(key, g, color) : null);

/** clip hatch lines at `angle` against a polygon, returning inside segments */
export function hatch(poly, angle, spacing) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const rot = poly.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
  const ys = rot.map((p) => p[1]);
  const segs = [];
  for (let y = Math.min(...ys) + spacing * 0.6; y < Math.max(...ys); y += spacing) {
    const xs = [];
    for (let i = 0; i < rot.length; i++) {
      const [ax, ay] = rot[i], [bx, by] = rot[(i + 1) % rot.length];
      if ((ay <= y) !== (by <= y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      if (xs[i + 1] - xs[i] < 0.015) continue;
      segs.push([[xs[i] * c - y * s, xs[i] * s + y * c], [xs[i + 1] * c - y * s, xs[i + 1] * s + y * c]]);
    }
  }
  return segs;
}

/** dark intake with bars or diamond mesh, optional chrome or black surround */
export function grille(parts, proj, from, poly, o = {}) {
  const { pattern = 'mesh', color = '#3a3e45', spacing = 0.045, frame, frameColor = '#0d0d10', width = 0.0055, key = 'metal' } = o;
  // fine subdivision and a little lift, or the paint shows through on the rounded corners
  one(parts, 'matte', decal(proj, poly, from, 0.009, 0.022), '#040405');
  const sets = { h: [[0, spacing]], v: [[Math.PI / 2, spacing]], mesh: [[0.62, spacing], [-0.62, spacing]], grid: [[0, spacing], [Math.PI / 2, spacing * 1.3]], none: [] }[pattern];
  for (const [angle, sp] of sets) {
    for (const [a, b] of hatch(poly, angle, sp)) one(parts, key, ribbon(proj, [a, b], from, width, 0.014, 0.025), color);
  }
  if (frame) one(parts, frame, moulding(proj, poly, from, 0.011, 0.01, true), frameColor);
}

/**
 * Moulded headlamp: recessed black bowl, chrome projectors, light signature and clear cover.
 * poly is for the right-hand lamp; dots = [[u, v, r]], strips = [[[u, v], ...]]
 */
export function headlamp(parts, proj, from, poly, o = {}) {
  const { dots = [], strips = [], bowl = '#10141a', frame = '#0a0b0d', cover = true, stripWidth = 0.013 } = o;
  two(parts, 'gloss', decal(proj, poly, from, 0.004), bowl);
  two(parts, frame === 'chrome' ? 'metal' : 'gloss', moulding(proj, poly, from, 0.008, 0.005, true), frame === 'chrome' ? '#dde1e7' : frame);
  for (const [u, v, r] of dots) {
    const h = proj.hit(u, v, from);
    if (!h) continue;
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), h.n);
    const place = (g, off) => {
      g.applyQuaternion(q);
      const p = h.p.clone().addScaledVector(h.n, off);
      return g.translate(p.x, p.y, p.z);
    };
    two(parts, 'metal', place(torus(r, r * 0.22, 8, 20), 0.008), '#aab3c0');
    two(parts, 'metal', place(disc(r * 0.82, 18), 0.0075), '#566274');
    two(parts, 'head', place(disc(r * 0.46, 14), 0.0095));
  }
  for (const line of strips) two(parts, 'head', ribbon(proj, line, from, stripWidth, 0.011, 0.02));
  if (cover) two(parts, 'glass', decal(proj, poly, from, 0.017));
}

/** round sealed-beam lamp in a chrome bezel (classics, muscle, rally pods); faces -z */
export function roundLamp(parts, x, y, z, r, o = {}) {
  const { bezel = '#e2e5ea', deep = 0.07, lens = '#cfd8e2', lit = true, key = 'metal', bucket, seg = 28 } = o;
  const turn = (g) => g.rotateY(Math.PI / 2).translate(x, y, z); // lathe axis +x -> -z
  parts.add(key, turn(lathe([[r * 1.02, -deep], [r * 1.14, -deep * 0.45], [r * 1.16, 0], [r * 1.08, 0.014], [r * 0.99, 0.006], [r * 0.93, -0.008]], seg)), bezel);
  parts.add('metal', turn(lathe([[r * 0.93, -0.006], [r * 0.6, -0.028], [r * 0.2, -0.042], [0, -0.044]], seg)), lens);
  if (lit) parts.add('head', turn(disc(r * 0.17, 12).rotateY(Math.PI / 2).translate(-0.028, 0, 0)));
  for (const dy of [-0.5, -0.17, 0.17, 0.5]) parts.add('metal', turn(box(0.002, 0.003, r * 1.6 * Math.sqrt(1 - dy * dy), -0.004, dy * r, 0, 0)), '#e8edf4');
  parts.add('glass', turn(lathe([[r * 0.96, -0.004], [r * 0.7, 0.016], [r * 0.35, 0.028], [0, 0.032]], seg)));
  if (bucket) {
    parts.add(bucket[0], turn(lathe([[0, -deep - r * 0.9], [r * 0.55, -deep - r * 0.66], [r * 0.9, -deep - r * 0.25], [r * 1.02, -deep]], seg - 4)), bucket[1]);
  }
}

/** tail lamp: red lens with lit signature lines */
export function taillamp(parts, proj, from, poly, o = {}) {
  const { strips = [], lens = '#3a0408', frame, stripWidth = 0.018 } = o;
  two(parts, 'gloss', decal(proj, poly, from, 0.005), lens);
  two(parts, frame === 'chrome' ? 'metal' : 'gloss', moulding(proj, poly, from, frame === 'chrome' ? 0.011 : 0.006, 0.005, true), frame === 'chrome' ? '#dfe2e7' : '#100507');
  for (const line of strips) two(parts, 'tail', ribbon(proj, line, from, stripWidth, 0.01, 0.02));
}

/** aerodynamic mirror: teardrop shell, glass and stalk */
export function mirrors(parts, x, y, z, o = {}) {
  const { key = 'paint', color, w = 0.2, h = 0.11, d = 0.13, base, stemKey = 'gloss' } = o;
  const shellFn = (u, v) => {
    // u around, v from the glass rim (0) to the nose (1)
    const a = u * Math.PI * 2, r = Math.cos((v * Math.PI) / 2);
    const cx = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7, cy = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7;
    return V(x + cx * (w / 2) * Math.max(r, 0.02) ** 0.6, y + cy * (h / 2) * Math.max(r, 0.02) ** 0.6, z - Math.sin((v * Math.PI) / 2) * d);
  };
  const g = surface(shellFn, linspace(0, 1, 24), linspace(0, 1, 9), { out: (p) => V(p.x - x, p.y - y, p.z - z + d * 0.25), ur: [0, 1], vr: [0, 1] });
  two(parts, key, g, color);
  const face = [];
  for (const u of linspace(0, 1, 24)) face.push(shellFn(u, 0));
  two(parts, 'gloss', tube(face.slice(0, -1), 0.006, 40, 5, true), '#0a0a0c');
  two(parts, 'metal', surface((u, v) => V(x, y, z - 0.008).lerp(shellFn(u, 0).setZ(z - 0.008), v), linspace(0, 1, 24), [0, 0.5, 0.93], { out: () => V(0, 0, 1), ur: [0, 1], vr: [0, 1] }), '#8d9bab');
  // the stalk grows out of the door skin
  const root = base ? base.clone().add(V(-0.01, -0.01, 0)) : V(x * 0.82, y - h * 0.7, z);
  const tip = V(x - Math.sign(x) * w * 0.32, y - h * 0.28, z - 0.05);
  const bend = root.clone().lerp(tip, 0.55).add(V(0, -0.018, 0));
  two(parts, stemKey, tube([root, bend, tip], 0.019, 10, 6), color && stemKey !== 'gloss' ? color : '#0a0a0c');
}

/** polished tail pipe with a dark bore, facing +z */
export function exhaust(parts, x, y, z, r, sx = 1, o = {}) {
  const { color = '#c3c8cf', length = 0.16 } = o;
  const turn = (g) => g.rotateY(-Math.PI / 2).scale(sx, 1, 1).translate(x, y, z);
  parts.add('metal', turn(lathe([[r * 0.94, -length], [r, -0.01], [r * 1.06, 0], [r * 0.98, 0.012], [r * 0.84, 0.006], [r * 0.82, -0.05]], 24)), color);
  parts.add('matte', turn(disc(r * 0.83, 20).rotateY(Math.PI / 2).translate(-0.045, 0, 0)), '#030303');
}

/** flush modern handle or raised chrome handle on a side panel */
export function handle(parts, side, z, y, o = {}) {
  const { chrome = false, len = 0.16 } = o;
  if (chrome) {
    const h = side.hit(z, y, 1);
    if (!h) return;
    two(parts, 'metal', box(0.022, 0.026, len, h.p.x + 0.022, y, z, 0.45, 2), '#e1e4e9');
    for (const s of [-1, 1]) two(parts, 'metal', box(0.03, 0.02, 0.024, h.p.x + 0.008, y, z + s * len * 0.4, 0.4), '#c9ced5');
    two(parts, 'gloss', decal(side, ellipse(z + len * 0.72, y, 0.017, 0.017, 14), 1, 0.006), '#8f949c');
    return;
  }
  const poly = rounded([[z - len / 2, y - 0.02], [z + len / 2, y - 0.014], [z + len / 2, y + 0.018], [z - len / 2, y + 0.016]], 0.02);
  two(parts, 'paint', decal(side, poly, 1, 0.012));
  two(parts, 'matte', moulding(side, poly, 1, 0.0035, 0.008, true), '#050506');
}

/** panel gaps along side-view polylines */
export function gaps(parts, side, lines, width = 0.008) {
  for (const l of lines) two(parts, 'matte', ribbon(side, l, 1, width, 0.0028), '#050506');
}

/** pairs of number plates share one canvas material */
export function plateGeometry(list) {
  const geos = list.map(({ x = 0, y, z, w = 0.46, h = 0.115, back }) => {
    const g = new THREE.PlaneGeometry(w, h);
    if (!back) g.rotateY(Math.PI);
    g.translate(x, y, z);
    return g;
  });
  return mergeGeometries(geos);
}

/** find how far the shell reaches at a height, for mounting flat things */
export function reach(proj, from, y, xs = [-0.22, 0, 0.22]) {
  let best = -Infinity;
  for (const x of xs) {
    const h = proj.hit(x, y, from);
    if (h) best = Math.max(best, h.p.z * from);
  }
  return best === -Infinity ? null : best * from;
}

/** plate with a slim black holder, front (-1) or rear (+1); returns its placement */
export function plate(parts, proj, from, y, o = {}) {
  const { w = 0.44, h = 0.115, z } = o;
  const zz = z ?? reach(proj, from, y, [-w / 2, -w / 4, 0, w / 4, w / 2]);
  parts.add('matte', box(w + 0.03, h + 0.025, 0.02, 0, y, zz + from * 0.002, 0.2), '#08080a');
  return { y, z: zz + from * 0.0135, w, h, back: from > 0 };
}

/** two wiper arms resting at the foot of the screen */
export function wipers(parts, front, at, o = {}) {
  const { color = '#08080a' } = o;
  for (const [u0, v0, u1, v1] of [[0.1, -0.12, 0.2, 0.62], [0.08, 0.3, 0.16, 0.96]]) {
    const pts = linspace(0, 1, 8).map((t) => {
      const u = mix(u0, u1, t), v = mix(v0, v1, t);
      const [z, s] = front(u, Math.abs(v));
      const p = at(z, s);
      if (v < 0) p.x = -p.x;
      return p.add(V(0, 0.012, -0.004));
    });
    parts.add('matte', tube(pts, 0.007, 14, 5), color);
    parts.add('matte', tube(pts.slice(3).map((p) => p.clone().add(V(0, -0.012, 0.012))), 0.009, 10, 4), color);
    parts.add('matte', rod(pts[0].clone(), pts[0].clone().add(V(0, -0.05, -0.015)), 0.011, 6), color);
  }
}

/** brake calipers that stay still while the wheels turn */
export function calipers(parts, wheels, color = '#b3121a') {
  for (const w of wheels) {
    const R = w.rimR * 0.74;
    const g = torus(R, 0.034, 8, 14, Math.PI * 0.5).scale(1, 1, 0.9)
      .rotateZ(w.z < 0 ? -Math.PI * 0.05 : Math.PI * 0.55).rotateY(Math.PI / 2);
    parts.add('gloss', g.translate(w.x + Math.sign(w.x) * w.W * 0.08, w.r, w.z), color);
  }
}

export { mirrorX, cyl, rod };
