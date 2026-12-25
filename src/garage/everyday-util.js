import * as THREE from 'three';

// Geometry and material toolkit shared by the everyday vehicles.
// Coordinates: front is -z, +x is the right-hand side, wheels touch y = 0.

export const clamp01 = (t) => Math.min(1, Math.max(0, t));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { const k = clamp01(t); return k * k * (3 - 2 * k); };
export const linspace = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// monotone cubic through keys [[x, y], ...], constant beyond the ends
export function curve(keys) {
  const n = keys.length;
  if (n === 1) return () => keys[0][1];
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(d[0]);
    else if (i === n - 1) m.push(d[n - 2]);
    else m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  }
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (x > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], t = (x - keys[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

export const catmull = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t +
  (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);

/* ---------- surface materials carried per vertex ---------- */
export function M(hex, rough = 0.5, metal = 0, emis = 0) {
  const c = new THREE.Color(hex);
  return { c: [c.r, c.g, c.b], r: rough, m: metal, e: emis };
}

export const MAT = {
  gloss: M('#0a0a0c', 0.16, 0.25),
  matte: M('#141417', 0.72, 0),
  liner: M('#101013', 0.9, 0),
  under: M('#070708', 0.95, 0),
  rubber: M('#101012', 0.82, 0),
  tyre: M('#141416', 0.86, 0),
  chrome: M('#dfe3e8', 0.1, 1),
  alu: M('#b2b8c0', 0.36, 0.95),
  steel: M('#7c8188', 0.42, 0.9),
  darkChrome: M('#555b64', 0.22, 1),
  housing: M('#15181d', 0.12, 0.8),
  reflector: M('#cfd6df', 0.06, 1),
  projector: M('#2b3a4c', 0.02, 0.95),
  drl: M('#fff5e4', 0.3, 0, 2.3),
  lowBeam: M('#dfe4e8', 0.08, 0.7, 0.18),
  redLens: M('#7a060c', 0.1, 0.35, 0.22),
  redLed: M('#ff0610', 0.3, 0, 1.5),
  redDim: M('#c2040c', 0.2, 0.1, 0.55),
  amber: M('#d0700a', 0.12, 0.2, 0.18),
  white: M('#e8e8e4', 0.35, 0),
  reverse: M('#cfd4da', 0.08, 0.6),
  caliperRed: M('#a0141a', 0.35, 0.3),
  caliperGrey: M('#3c3f45', 0.45, 0.7),
  disc: M('#6d7178', 0.38, 0.95),
  interior: M('#17171a', 0.8, 0),
  interiorSoft: M('#222227', 0.9, 0),
  headliner: M('#3a3835', 0.95, 0),
  dash: M('#101012', 0.55, 0),
  screen: M('#1c3550', 0.1, 0.2, 0.7),
  belt: M('#2a2b2f', 0.6, 0),
  solar: M('#0d1a35', 0.12, 0.6),
  canvas: M('#c9c3b4', 0.92, 0),
};

/* ---------- geometry accumulator ---------- */
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();

export class Geo {
  constructor() {
    this.p = []; this.n = []; this.col = []; this.rme = []; this.uv = []; this.op = []; this.idx = [];
    this.count = 0;
  }

  v(x, y, z, nx, ny, nz, mat = MAT.gloss, u = 0, w = 0) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.col.push(mat.c[0], mat.c[1], mat.c[2]);
    this.rme.push(mat.r, mat.m, mat.e);
    this.uv.push(u, w);
    this.op.push(mat.a ?? 1);
    return this.count++;
  }

  // triangle whose winding agrees with its vertex normals
  tri(a, b, c) {
    const p = this.p, n = this.n;
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const e1x = p[b * 3] - ax, e1y = p[b * 3 + 1] - ay, e1z = p[b * 3 + 2] - az;
    const e2x = p[c * 3] - ax, e2y = p[c * 3 + 1] - ay, e2z = p[c * 3 + 2] - az;
    const fx = e1y * e2z - e1z * e2y, fy = e1z * e2x - e1x * e2z, fz = e1x * e2y - e1y * e2x;
    if (fx * fx + fy * fy + fz * fz < 1e-14) return;
    const d = fx * (n[a * 3] + n[b * 3] + n[c * 3]) + fy * (n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1]) +
      fz * (n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2]);
    if (d >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }

  // flat polygon (convex, or fan-friendly) with a given normal
  poly(points, normal, mat) {
    const ids = points.map((p) => this.v(p[0], p[1], p[2], normal[0], normal[1], normal[2], mat));
    for (let i = 1; i < ids.length - 1; i++) this.tri(ids[0], ids[i], ids[i + 1]);
  }

  // append a three.js geometry, optionally transformed
  add(g, mat, matrix) {
    const pos = g.attributes.position;
    if (!g.attributes.normal) g.computeVertexNormals();
    const nor = g.attributes.normal, uv = g.attributes.uv;
    const flip = matrix ? matrix.determinant() < 0 : false;
    if (matrix) _nm.getNormalMatrix(matrix);
    const base = this.count;
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i);
      _n.fromBufferAttribute(nor, i);
      if (matrix) { _v.applyMatrix4(matrix); _n.applyMatrix3(_nm).normalize(); }
      this.v(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, mat, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    const index = g.index ? g.index.array : null, count = index ? index.length : pos.count;
    for (let i = 0; i < count; i += 3) {
      const a = base + (index ? index[i] : i), b = base + (index ? index[i + 1] : i + 1), c = base + (index ? index[i + 2] : i + 2);
      if (flip) this.idx.push(a, c, b); else this.idx.push(a, b, c);
    }
  }

  // append a geometry that already carries colour and surface values per vertex
  addRaw(g, matrix) {
    const base = this.count, before = this.idx.length;
    this.add(g, MAT.gloss, matrix);
    const col = g.attributes.color, rme = g.attributes.rme;
    for (let i = 0; i < col.count; i++) {
      const at = (base + i) * 3;
      this.col[at] = col.getX(i); this.col[at + 1] = col.getY(i); this.col[at + 2] = col.getZ(i);
      this.rme[at] = rme.getX(i); this.rme[at + 1] = rme.getY(i); this.rme[at + 2] = rme.getZ(i);
    }
    return this.idx.length - before;
  }

  build({ color = false, rme = false, uv = false, op = false } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (rme) g.setAttribute('rme', new THREE.Float32BufferAttribute(this.rme, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (op) g.setAttribute('op', new THREE.Float32BufferAttribute(this.op, 1));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/* ---------- parametric surfaces ---------- */
// fn(u, v) -> [x, y, z]; pick(i, j) -> [geo, mat] for the cell between samples i..i+1 and j..j+1.
// Normals come from the surface itself and face the hint outward(point).
export function surface(fn, us, vs, pick, outward, { offset = 0, mirror = false, both = false, flip = false } = {}) {
  const nu = us.length, nv = vs.length;
  const P = [], N = [];
  const u0 = us[0], u1 = us[nu - 1], v0 = vs[0], v1 = vs[nv - 1];
  const lo = Math.min, hi = Math.max;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const u = us[i], v = vs[j], e = 0.0015;
      const p = fn(u, v);
      const a = fn(lo(hi(u0, u1), u + e), v), b = fn(hi(lo(u0, u1), u - e), v);
      const c = fn(u, lo(hi(v0, v1), v + e)), d = fn(u, hi(lo(v0, v1), v - e));
      const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2];
      const vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const out = outward(p);
      let len = Math.hypot(nx, ny, nz);
      if (len < 1e-10) { [nx, ny, nz] = out; len = Math.hypot(nx, ny, nz) || 1; }
      let sign = nx * out[0] + ny * out[1] + nz * out[2] < 0 ? -1 : 1;
      if (flip) sign = -sign;
      nx *= sign / len; ny *= sign / len; nz *= sign / len;
      P.push([p[0] + nx * offset, p[1] + ny * offset, p[2] + nz * offset]);
      N.push([nx, ny, nz]);
    }
  }
  const sides = both ? [1, -1] : [mirror ? -1 : 1];
  for (const s of sides) {
    const cache = new Map();
    const vert = (geo, mat, k) => {
      let byMat = cache.get(geo);
      if (!byMat) cache.set(geo, (byMat = new Map()));
      let ids = byMat.get(mat);
      if (!ids) byMat.set(mat, (ids = new Int32Array(nu * nv).fill(-1)));
      if (ids[k] < 0) {
        const p = P[k], n = N[k];
        ids[k] = geo.v(p[0] * s, p[1], p[2], n[0] * s, n[1], n[2], mat);
      }
      return ids[k];
    };
    for (let i = 0; i < nu - 1; i++) {
      for (let j = 0; j < nv - 1; j++) {
        const t = pick(i, j);
        if (!t) continue;
        const [geo, mat] = t;
        const a = vert(geo, mat, i * nv + j), b = vert(geo, mat, i * nv + j + 1);
        const c = vert(geo, mat, (i + 1) * nv + j + 1), d = vert(geo, mat, (i + 1) * nv + j);
        geo.quad(a, b, c, d);
      }
    }
  }
}

// flat ribbon following points that carry their own normals
export function ribbon(geo, mat, pts, nrm, width, offset = 0.004) {
  let prev = null;
  const T = new THREE.Vector3(), Nn = new THREE.Vector3(), W = new THREE.Vector3();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    Nn.set(...nrm[i]);
    W.crossVectors(T, Nn).normalize().multiplyScalar(width / 2);
    const p = pts[i];
    const q = [p[0] + Nn.x * offset, p[1] + Nn.y * offset, p[2] + Nn.z * offset];
    const l = geo.v(q[0] + W.x, q[1] + W.y, q[2] + W.z, Nn.x, Nn.y, Nn.z, mat);
    const r = geo.v(q[0] - W.x, q[1] - W.y, q[2] - W.z, Nn.x, Nn.y, Nn.z, mat);
    if (prev) geo.quad(prev[0], prev[1], r, l);
    prev = [l, r];
  }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function place(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return _m.clone().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)).clone(), new THREE.Vector3(sx, sy, sz));
}

export function tube(geo, mat, points, radius, segments = 24, radial = 6, caps = true) {
  const pts = points.map((p) => new THREE.Vector3(...p));
  const path = pts.length === 2 ? new THREE.LineCurve3(pts[0], pts[1]) : new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.25);
  geo.add(new THREE.TubeGeometry(path, pts.length === 2 ? 1 : segments, radius, radial, false), mat);
  if (!caps) return;
  for (const [t, d] of [[0, -1], [1, 1]]) {
    const at = path.getPointAt(t), dir = path.getTangentAt(t).multiplyScalar(d);
    const disc = new THREE.CircleGeometry(radius, radial);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    geo.add(disc, mat, new THREE.Matrix4().compose(at, q, new THREE.Vector3(1, 1, 1)));
  }
}

// box with rounded edges, built directly so it stays light
export function rbox(geo, mat, w, h, d, matrix, r = 0.02, seg = 2) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  if (r < 0.0065) { geo.add(new THREE.BoxGeometry(w, h, d), mat, matrix); return; } // too fine to see a bevel
  const half = [w / 2 - r, h / 2 - r, d / 2 - r];
  const g = new THREE.BoxGeometry(1, 1, 1, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1);
  const pos = g.attributes.position, nor = g.attributes.normal;
  const v = new THREE.Vector3(), c = new THREE.Vector3();
  const size = [w, h, d];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const a = [v.x, v.y, v.z].map((t, k) => {
      // spread samples: flat middle, dense rounded rim
      const n = seg * 2 + 1, idx = Math.round((t + 0.5) * n);
      if (idx <= seg) return -size[k] / 2 + (r * idx) / seg;
      return size[k] / 2 - (r * (n - idx)) / seg;
    });
    v.set(...a);
    c.set(Math.max(-half[0], Math.min(half[0], v.x)), Math.max(-half[1], Math.min(half[1], v.y)), Math.max(-half[2], Math.min(half[2], v.z)));
    v.sub(c);
    if (v.lengthSq() > 1e-12) v.normalize();
    else v.fromBufferAttribute(nor, i);
    nor.setXYZ(i, v.x, v.y, v.z);
    pos.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
  }
  geo.add(g, mat, matrix);
}

/* ---------- materials ---------- */
let trimMat = null;
export function trimMaterial() {
  if (trimMat) return trimMat;
  trimMat = new THREE.MeshStandardMaterial({ vertexColors: true });
  trimMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 rme;\nvarying vec3 vRme;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRme = rme;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRme;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRme.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRme.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * vRme.z;');
  };
  trimMat.customProgramCacheKey = () => 'everyday-trim';
  return trimMat;
}

// tinted glass: the body of the pane is see-through while reflections stay at full strength
let glassMat = null;
export function glassMaterial() {
  if (glassMat) return glassMat;
  glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0a1114', roughness: 0.02, metalness: 0, ior: 1.9, envMapIntensity: 1.0,
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  glassMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float op;\nvarying float vOp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = op;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vOp;')
      .replace('#include <opaque_fragment>', `
        vec3 glassSpec = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
        gl_FragColor = vec4( ( outgoingLight - glassSpec ) * vOp + glassSpec, vOp );`)
      .replace('#include <fog_fragment>', `
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
          #else
            float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
          #endif
          gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * gl_FragColor.a, fogFactor );
        #endif`);
  };
  glassMat.customProgramCacheKey = () => 'everyday-glass';
  return glassMat;
}

export function paintMaterial(color) {
  const c = new THREE.Color(color);
  const lum = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722; // linear
  const light = clamp01((lum - 0.25) / 0.45); // pale colours are solid or pearl, not metallic
  return new THREE.MeshPhysicalMaterial({
    color: c, roughness: mix(0.34, 0.28, light), metalness: mix(0.62, 0.12, light),
    clearcoat: 1, clearcoatRoughness: 0.03,
  });
}

let plateMat = null;
export function plateMaterial() {
  if (plateMat) return plateMat;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = '#eef0ea'; g.fillRect(0, 0, 256, 72);
  g.strokeStyle = '#15171a'; g.lineWidth = 4;
  g.beginPath(); g.roundRect(4, 4, 248, 64, 9); g.stroke();
  g.fillStyle = '#17191d';
  g.font = 'bold 44px "DIN Alternate", "Roboto Condensed", "Arial Narrow", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('CD\u00b7246.18', 128, 39);
  for (const x of [20, 236]) { g.fillStyle = '#9a9da2'; g.beginPath(); g.arc(x, 14, 3, 0, 7); g.fill(); }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  plateMat = new THREE.MeshStandardMaterial({ map, roughness: 0.3, metalness: 0.05 });
  return plateMat;
}

// soft occlusion under the chassis and tyres, on top of the sun shadow
const shadows = new Map();
export function contactShadow({ halfW, halfL, trackX, axles }) {
  const key = `${halfW}|${halfL}|${trackX}|${axles}`;
  const made = shadows.get(key);
  if (made) return made.clone(); // shares geometry and material
  const geo = new THREE.PlaneGeometry(halfW * 2 + 1.1, halfL * 2 + 1.1).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: {
      uBody: { value: new THREE.Vector2(halfW - 0.3, halfL - 0.45) },
      uSize: { value: new THREE.Vector2(halfW * 2 + 1.1, halfL * 2 + 1.1) },
      uWheel: { value: new THREE.Vector3(trackX, axles[0], axles[1]) },
    },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec2 uBody, uSize; uniform vec3 uWheel; varying vec2 vUv;
      void main(){
        vec2 p = vec2(vUv.x - .5, .5 - vUv.y) * uSize;
        vec2 q = abs(p) - uBody;
        float body = 1. - smoothstep(-.28, .62, length(max(q, 0.)) + min(max(q.x, q.y), 0.));
        vec2 w = vec2(abs(p.x) - uWheel.x, min(abs(p.y - uWheel.y), abs(p.y - uWheel.z)));
        float tyres = 1. - smoothstep(.04, .34, length(w * vec2(1.3, 1.)));
        gl_FragColor = vec4(0., 0., 0., clamp(body * .6 + tyres * .55, 0., .86));
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.012;
  m.renderOrder = 1;
  shadows.set(key, m);
  return m.clone();
}
