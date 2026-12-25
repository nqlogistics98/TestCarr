// A small geometry builder for the sign kit. A Part is one kind of sign, built once at unit scale in its
// own frame (x right, y up, z out towards the viewer) and stamped into chunk meshes afterwards.
import * as THREE from 'three';

const cache = new Map();
export function rgb(hex, mul = 1) {
  const key = `${hex}|${mul}`;
  let v = cache.get(key);
  if (!v) { const c = new THREE.Color(hex); v = [c.r * mul, c.g * mul, c.b * mul]; cache.set(key, v); }
  return v;
}
export const WHITE = [1, 1, 1];

// [roughness, metalness, emit]; see the solid material in signs.js for what emit means
export const PAINT = [0.55, 0, 0], WOOD = [0.78, 0, 0], GLOSS = [0.24, 0.1, 0], STEEL = [0.42, 0.75, 0], IRON = [0.55, 0.55, 0], ALU = [0.34, 0.8, 0], CONCRETE = [0.95, 0, 0];
export const lit = (rough, emit) => [rough, 0, emit];
export const neonGlass = (k) => [0.2, 0, -k]; // glows day and night
export const lampGlass = (k) => [0.25, 0, -10 - k]; // switched on at dusk
export const RETRO = [0.4, 0, -20]; // road sign sheeting

const P = new THREE.Vector3(), N = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const ONE = new THREE.Vector3(1, 1, 1);

const tier = () => ({ p: [], n: [], uv: [], c: [], s: [] });
const fx = () => ({ p: [], uv: [], c: [], k: [] });

export class Part {
  constructor(atlas) {
    this.atlas = atlas;
    this.base = tier();
    this.detail = tier(); // only drawn close to the camera
    this.glow = fx(); // additive, night only
    this.shade = fx(); // contact shadows, close only
    this.to = this.base;
    this.m = new THREE.Matrix4();
  }

  // run fn in a moved and turned frame
  at(x, y, z, ry, fn, rx = 0, rz = 0) {
    const keep = this.m;
    E.set(rx, ry, rz, 'YXZ');
    this.m = new THREE.Matrix4().multiplyMatrices(keep, M.compose(P.set(x, y, z), Q.setFromEuler(E), ONE));
    fn();
    this.m = keep;
  }

  near(fn) {
    const keep = this.to;
    this.to = this.detail;
    fn();
    this.to = keep;
  }

  /* ---------- uv ---------- */
  cell(name) {
    const c = this.atlas.cells[name];
    if (!c) throw new Error(`sign atlas has no cell ${name}`);
    return c;
  }

  uv(name, u, v) {
    const [x, y, w, h] = this.cell(name);
    return [(x + 0.5 + u * (w - 1)) / this.atlas.width, 1 - (y + 0.5 + (1 - v) * (h - 1)) / this.atlas.height];
  }

  // every corner on one texel: the sampler then always reads level 0, so nothing bleeds in
  flat() { return this.uv('white', 0.5, 0.5); }

  /* ---------- triangles ---------- */
  vert(p, n, uv, color, surf) {
    const t = this.to;
    P.set(p[0], p[1], p[2]).applyMatrix4(this.m);
    N.set(n[0], n[1], n[2]).transformDirection(this.m);
    t.p.push(P.x, P.y, P.z);
    t.n.push(N.x, N.y, N.z);
    t.uv.push(uv[0], uv[1]);
    t.c.push(color[0], color[1], color[2]);
    t.s.push(surf[0], surf[1], surf[2]);
  }

  normal(a, b, c) {
    A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    B.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    A.cross(B).normalize();
    return [A.x, A.y, A.z];
  }

  tri(a, b, c, uva, uvb, uvc, color, surf, na, nb, nc) {
    const n = na || this.normal(a, b, c);
    this.vert(a, n, uva, color, surf);
    this.vert(b, nb || n, uvb, color, surf);
    this.vert(c, nc || n, uvc, color, surf);
  }

  quad(a, b, c, d, color, surf, uvs) {
    const f = this.flat();
    const [ua, ub, uc, ud] = uvs || [f, f, f, f];
    this.tri(a, b, c, ua, ub, uc, color, surf);
    this.tri(a, c, d, ua, uc, ud, color, surf);
  }

  // upright textured rectangle facing +z
  face(name, x0, y0, x1, y1, z, surf, { u0 = 0, u1 = 1, v0 = 0, v1 = 1, color = WHITE } = {}) {
    this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], color, surf,
      [this.uv(name, u0, v0), this.uv(name, u1, v0), this.uv(name, u1, v1), this.uv(name, u0, v1)]);
  }

  // plain box; skip lists faces that are never seen: f(ront) k(back) l r t(op) b(ottom)
  box(x0, y0, z0, x1, y1, z1, color, surf, skip = '') {
    const q = (s, a, b, c, d) => { if (!skip.includes(s)) this.quad(a, b, c, d, color, surf); };
    q('f', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    q('k', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    q('r', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    q('l', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q('t', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    q('b', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }

  // round rod or cone from a to b
  cyl(a, b, r0, r1, n, color, surf, caps = 0) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new THREE.Vector3().crossVectors(d, Math.abs(d.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)).normalize();
    const v = new THREE.Vector3().crossVectors(d, u);
    const ring = (o, r, i) => {
      const t = (i / n) * Math.PI * 2, nx = u.x * Math.cos(t) + v.x * Math.sin(t), ny = u.y * Math.cos(t) + v.y * Math.sin(t), nz = u.z * Math.cos(t) + v.z * Math.sin(t);
      return [[o[0] + nx * r, o[1] + ny * r, o[2] + nz * r], [nx, ny, nz]];
    };
    const f = this.flat();
    for (let i = 0; i < n; i++) {
      const [p0, n0] = ring(a, r0, i), [p1, n1] = ring(a, r0, i + 1), [p2] = ring(b, r1, i + 1), [p3] = ring(b, r1, i);
      this.tri(p0, p1, p2, f, f, f, color, surf, n0, n1, n1);
      this.tri(p0, p2, p3, f, f, f, color, surf, n0, n1, n0);
      if (caps & 1) this.tri(b, p3, p2, f, f, f, color, surf);
      if (caps & 2) this.tri(a, p1, p0, f, f, f, color, surf);
    }
  }

  // bent tubing along a polyline
  tube(points, r, n, color, surf) {
    if (points.length < 2) return;
    const pts = points.map((p) => new THREE.Vector3(...p));
    const tan = pts.map((p, i) => new THREE.Vector3().subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize());
    let u = new THREE.Vector3(0, 0, 1);
    const rings = pts.map((p, i) => {
      u = u.clone().addScaledVector(tan[i], -u.dot(tan[i])).normalize();
      if (u.lengthSq() < 0.5) u = new THREE.Vector3(1, 0, 0);
      const v = new THREE.Vector3().crossVectors(tan[i], u);
      return Array.from({ length: n }, (_, k) => {
        const t = (k / n) * Math.PI * 2;
        const nx = u.x * Math.cos(t) + v.x * Math.sin(t), ny = u.y * Math.cos(t) + v.y * Math.sin(t), nz = u.z * Math.cos(t) + v.z * Math.sin(t);
        return [[p.x + nx * r, p.y + ny * r, p.z + nz * r], [nx, ny, nz]];
      });
    });
    const f = this.flat();
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let k = 0; k < n; k++) {
        const [p0, n0] = rings[i][k], [p1, n1] = rings[i][(k + 1) % n], [p2, n2] = rings[i + 1][(k + 1) % n], [p3, n3] = rings[i + 1][k];
        this.tri(p0, p1, p2, f, f, f, color, surf, n0, n1, n2);
        this.tri(p0, p2, p3, f, f, f, color, surf, n0, n2, n3);
      }
    }
  }

  /* ---------- plates of any outline: points are [u, v] in the unit square ---------- */
  outline(pts, w, h, z) { return pts.map(([u, v]) => [(u - 0.5) * w, v * h, z]); }

  plate(name, pts, w, h, z, surf, color = WHITE) {
    const p = this.outline(pts, w, h, z);
    const cu = pts.reduce((s, q) => s + q[0], 0) / pts.length, cv = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    const c = [(cu - 0.5) * w, cv * h, z], uvc = this.uv(name, cu, cv);
    for (let i = 0; i < p.length; i++) {
      const j = (i + 1) % p.length;
      this.tri(c, p[i], p[j], uvc, this.uv(name, ...pts[i]), this.uv(name, ...pts[j]), color, surf);
    }
  }

  backPlate(pts, w, h, z, color, surf) {
    const p = this.outline(pts, w, h, z);
    const c = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length, z];
    const f = this.flat();
    for (let i = 0; i < p.length; i++) this.tri(c, p[(i + 1) % p.length], p[i], f, f, f, color, surf);
  }

  rim(pts, w, h, z0, z1, color, surf) {
    const a = this.outline(pts, w, h, z0), b = this.outline(pts, w, h, z1);
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      this.quad(a[i], a[j], b[j], b[i], color, surf);
    }
  }

  /* ---------- effects: kind 0 shadow, 1 glow, 2 soft shadow of a cut-out, 3 soft halo of a cut-out ---------- */
  effect(list, name, corners, color, kind, [u0, u1, v0, v1] = [0, 1, 0, 1]) {
    const uvs = [this.uv(name, u0, v0), this.uv(name, u1, v0), this.uv(name, u1, v1), this.uv(name, u0, v1)];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      P.set(...corners[i]).applyMatrix4(this.m);
      list.p.push(P.x, P.y, P.z);
      list.uv.push(...uvs[i]);
      list.c.push(...color);
      list.k.push(kind);
    }
  }

  wallShadow(x0, y0, x1, y1, z, strength) {
    this.effect(this.shade, 'shadow', [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [strength, 0, 0], 0, [0.08, 0.92, 0.08, 0.92]);
  }

  groundShadow(x, z, w, d, strength, y = 0.015) {
    this.effect(this.shade, 'shadow', [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]], [strength, 0, 0], 0);
  }

  cutShadow(name, x0, y0, x1, y1, z, strength) {
    this.effect(this.shade, name, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [strength, 0, 0], 2);
  }

  light(name, x0, y0, x1, y1, z, color, kind = 1) {
    this.effect(this.glow, name, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], color, kind);
  }

  pool(x, z, w, d, color, y = 0.03) {
    this.effect(this.glow, 'disc', [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]], color, 1);
  }
}

/* ---------- stamping parts into one mesh ---------- */
const NM = new THREE.Matrix3();
const vertices = (items, name) => items.reduce((n, it) => n + it.part[name].p.length / 3, 0);

// items: [{ part, matrix }] -> BufferGeometry whose first userData.base vertices are the ones seen from afar
export function mergeSolid(items) {
  const base = vertices(items, 'base'), total = base + vertices(items, 'detail');
  if (!total) return null;
  const out = Object.fromEntries([['p', 3], ['n', 3], ['uv', 2], ['c', 3], ['s', 3]].map(([key, size]) => [key, new Float32Array(total * size)]));
  let at = 0;
  for (const name of ['base', 'detail']) {
    for (const { part, matrix } of items) {
      const t = part[name], n = t.p.length / 3;
      NM.getNormalMatrix(matrix);
      for (let i = 0; i < n; i++, at++) {
        P.fromArray(t.p, i * 3).applyMatrix4(matrix).toArray(out.p, at * 3);
        N.fromArray(t.n, i * 3).applyMatrix3(NM).normalize().toArray(out.n, at * 3);
        out.uv[at * 2] = t.uv[i * 2]; out.uv[at * 2 + 1] = t.uv[i * 2 + 1];
        for (let k = 0; k < 3; k++) { out.c[at * 3 + k] = t.c[i * 3 + k]; out.s[at * 3 + k] = t.s[i * 3 + k]; }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, key, size] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'uv', 2], ['color', 'c', 3], ['surf', 's', 3]]) g.setAttribute(name, new THREE.BufferAttribute(out[key], size));
  g.userData.base = base;
  g.computeBoundingSphere();
  return g;
}

// glows first (seen from afar), shadows after them (close only)
export function mergeFx(items) {
  let glow = 0, shade = 0;
  for (const { part } of items) { glow += part.glow.p.length / 3; shade += part.shade.p.length / 3; }
  const total = glow + shade;
  if (!total) return null;
  const p = new Float32Array(total * 3), uv = new Float32Array(total * 2), c = new Float32Array(total * 3), k = new Float32Array(total);
  let at = 0;
  for (const name of ['glow', 'shade']) {
    for (const { part, matrix } of items) {
      const t = part[name];
      for (let i = 0; i < t.p.length / 3; i++, at++) {
        P.fromArray(t.p, i * 3).applyMatrix4(matrix).toArray(p, at * 3);
        uv[at * 2] = t.uv[i * 2]; uv[at * 2 + 1] = t.uv[i * 2 + 1];
        for (let j = 0; j < 3; j++) c[at * 3 + j] = t.c[i * 3 + j];
        k[at] = t.k[i];
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('tint', new THREE.BufferAttribute(c, 3));
  g.setAttribute('kind', new THREE.BufferAttribute(k, 1));
  g.userData.base = glow;
  g.computeBoundingSphere();
  return g;
}
