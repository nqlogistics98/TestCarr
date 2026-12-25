import * as THREE from 'three';
import { MAT, M, mix, linspace, place, rbox, tube } from './everyday-util.js';

// Fittings shared by the everyday vehicles. k is the shell toolkit from everyday-body.js.

const LENS = { c: [0, 0, 0], r: 0, m: 0, e: 0, a: 0.06 };
const RED_LENS = M('#5c0509', 0.08, 0.3, 0.1);

const sym = (fn) => { fn(1); fn(-1); };
// run a face patch mirrored: x0..x1 given for the right-hand side, curves take |x|
function twin(k, f, x0, x1, bottom, top, geo, mat, offset, nx, ny) {
  const b = typeof bottom === 'function' ? (x) => bottom(Math.abs(x)) : bottom;
  const t = typeof top === 'function' ? (x) => top(Math.abs(x)) : top;
  k.facePatch(f, x0, x1, b, t, geo, mat, offset, nx, ny);
  k.facePatch(f, -x0, -x1, b, t, geo, mat, offset, nx, ny);
}

/* ---------- number plates ---------- */
export function plate(k, f, y, w = 0.46, h = 0.125) {
  const { out } = k;
  const samples = [];
  for (const x of [-w / 2, 0, w / 2]) for (const yy of [y - h / 2, y, y + h / 2]) samples.push(f.at(x, yy));
  const z = (f.dir > 0 ? Math.max(...samples) : Math.min(...samples)) + f.dir * 0.014;
  rbox(out.trim, MAT.matte, w + 0.035, h + 0.03, 0.024, place(0, y, z - f.dir * 0.012), 0.008, 1);
  const zz = z + f.dir * 0.002;
  const x = (w / 2) * f.dir;
  const ids = [[-x, y - h / 2, 0, 0], [x, y - h / 2, 1, 0], [x, y + h / 2, 1, 1], [-x, y + h / 2, 0, 1]]
    .map(([px, py, u, v]) => out.plate.v(px, py, zz, 0, 0, f.dir, undefined, u, v));
  out.plate.quad(...ids);
}

/* ---------- head lamps ---------- */
// swept lamp: inner end x0, outer end x1, centre height y at the inner end, climbing by "rise"
export function headSwept(k, { x0, x1, y, h0 = 0.07, h1 = 0.1, rise = 0.04, wrap = 0.24, lenses = 2, drl = 'top' }) {
  const f = k.nose;
  if (wrap) x1 = Math.min(f.edge(y + rise - h1 / 2), f.edge(y + rise + h1 / 2)) - 0.004;
  const t = (x) => (x - x0) / (x1 - x0);
  const mid = (x) => y + rise * t(x) * t(x);
  const half = (x) => mix(h0, h1, t(x)) / 2;
  const top = (x) => mid(x) + half(x), bot = (x) => mid(x) - half(x);
  twin(k, f, x0, x1, (x) => bot(x) - 0.012, (x) => top(x) + 0.012, k.out.trim, MAT.gloss, 0.004, 0, 3);
  twin(k, f, x0 + 0.012, x1 - 0.008, bot, top, k.out.trim, MAT.housing, 0.007, 0, 3);
  sym((s) => {
    for (let i = 0; i < lenses; i++) {
      const u = lenses === 1 ? 0.55 : mix(0.34, 0.76, i / (lenses - 1));
      const x = mix(x0, x1, u) * s, cy = mid(Math.abs(x)) - 0.006, r = half(Math.abs(x)) * 0.62;
      k.faceDisc(f, x, cy, r * 1.2, r, k.out.trim, MAT.reflector, 0.0085, -0.002);
      k.faceDisc(f, x, cy, r * 0.62, r * 0.55, k.out.trim, MAT.projector, 0.008, 0.017);
      k.faceDisc(f, x, cy + r * 0.1, r * 0.2, r * 0.16, k.out.trim, MAT.lowBeam, 0.026, 0.002, 10);
    }
    const line = linspace(x0 + 0.02, x1 - 0.015, 10).map((x) => [x * s, drl === 'top' ? top(x) - 0.012 : bot(x) + 0.012]);
    k.faceLine(f, line, 0.013, MAT.drl, 0.012);
    k.faceDisc(f, (x1 - 0.045) * s, mid(x1 - 0.045) - half(x1) * 0.35, 0.028, 0.012, k.out.trim, MAT.amber, 0.01, 0.004, 10);
  });
  twin(k, f, x0 + 0.008, x1 - 0.004, bot, top, k.out.glass, LENS, 0.032, 0, 3);
  if (wrap) {
    const d0 = k.S.nose + 0.001, d1 = k.S.nose + wrap;
    const yo = mid(x1), ho = half(x1);
    const u = (d) => (d - d0) / (d1 - d0);
    const tp = (d) => yo + ho * (1 - u(d) * 0.55) + u(d) * 0.035;
    const bt = (d) => yo - ho * (1 - u(d) * 0.9) + u(d) * 0.055;
    k.sidePatch(d0, d1, (d) => bt(d) - 0.012, (d) => tp(d) + 0.01, k.out.trim, MAT.gloss, 0.004, { ny: 3 });
    k.sidePatch(d0, d1 - 0.03, bt, tp, k.out.trim, MAT.housing, 0.007, { ny: 3 });
    k.sideLine([[d0, tp(d0) - 0.012], [d1 - 0.05, tp(d1 - 0.05) - 0.012]], 0.012, MAT.drl, 0.01, { overArch: false });
    k.sidePatch(d0, d1 - 0.03, bt, tp, k.out.glass, LENS, 0.016, { ny: 3 });
  }
}

export function headRound(k, { x, y, r = 0.095 }) {
  const f = k.nose;
  sym((s) => {
    k.faceDisc(f, x * s, y, r * 1.28, r * 1.28, k.out.trim, MAT.gloss, 0.008);
    k.faceDisc(f, x * s, y, r * 1.14, r * 1.14, k.out.trim, MAT.chrome, 0.012, 0.008, 28);
    k.faceDisc(f, x * s, y, r, r, k.out.trim, MAT.reflector, 0.024, -0.004, 28);
    k.faceDisc(f, x * s, y, r * 0.44, r * 0.44, k.out.trim, MAT.projector, 0.022, 0.022);
    k.faceDisc(f, x * s, y, r * 0.14, r * 0.14, k.out.trim, MAT.lowBeam, 0.046, 0.002, 10);
    const ring = linspace(0, Math.PI * 2, 36).map((a) => [x * s + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82]);
    k.faceLine(f, ring, 0.008, MAT.drl, 0.028);
    k.faceDisc(f, x * s, y, r * 1.02, r * 1.02, k.out.glass, LENS, 0.033, 0.02, 28);
  });
}

// rounded rectangle lamp units with two light bars
export function headRect(k, { x0, x1, y, h = 0.12, rise = 0, amber = true, slot = 2 }) {
  const f = k.nose;
  const round = (x) => { const u = Math.min(x - x0, x1 - x) / 0.04; return u >= 1 ? 1 : Math.sqrt(Math.max(0, 1 - (1 - u) ** 2)) * 0.35 + 0.65; };
  const mid = (x) => y + (rise * (x - x0)) / (x1 - x0);
  twin(k, f, x0 - 0.012, x1 + 0.012, (x) => mid(x) - h / 2 - 0.012, (x) => mid(x) + h / 2 + 0.012, k.out.trim, MAT.chrome, 0.005, 0, 3);
  twin(k, f, x0, x1, (x) => mid(x) - (h / 2) * round(x), (x) => mid(x) + (h / 2) * round(x), k.out.trim, MAT.housing, 0.009, 0, 4);
  sym((s) => {
    const n = slot;
    for (let i = 0; i < n; i++) {
      const cx = mix(x0, x1, (i + 0.5) / n), rr = Math.min(h * 0.32, (x1 - x0) / n * 0.36);
      k.faceDisc(f, cx * s, mid(cx) - h * 0.04, rr * 1.15, rr, k.out.trim, MAT.reflector, 0.011, -0.002);
      k.faceDisc(f, cx * s, mid(cx) - h * 0.04, rr * 0.55, rr * 0.5, k.out.trim, MAT.projector, 0.01, 0.016);
      k.faceDisc(f, cx * s, mid(cx), rr * 0.18, rr * 0.15, k.out.trim, MAT.lowBeam, 0.028, 0.002, 10);
    }
    k.faceLine(f, [[(x0 + 0.02) * s, mid(x0 + 0.02) + h / 2 - 0.017], [(x1 - 0.02) * s, mid(x1 - 0.02) + h / 2 - 0.017]], 0.012, MAT.drl, 0.014);
    if (amber) k.faceLine(f, [[(x1 - 0.09) * s, mid(x1) - h / 2 + 0.018], [(x1 - 0.02) * s, mid(x1) - h / 2 + 0.018]], 0.016, MAT.amber, 0.014);
  });
  twin(k, f, x0, x1, (x) => mid(x) - (h / 2) * round(x), (x) => mid(x) + (h / 2) * round(x), k.out.glass, LENS, 0.036, 0, 3);
}

/* ---------- grilles ---------- */
// trapezoid opening centred on the nose
export function grille(k, { y0, y1, w0, w1, style = 'slats', frame = MAT.chrome, slats = 4, bar = MAT.darkChrome }) {
  const f = k.nose;
  const halfAt = (y) => mix(w0, w1, (y - y0) / (y1 - y0));
  const corner = 0.035;
  const edge = [];
  const push = (x, y) => edge.push([x, y]);
  for (let i = 0; i <= 8; i++) { const t = i / 8; push(mix(-w1 + corner, w1 - corner, t), y1); }
  push(w1 - 0.006, y1 - 0.012); push(halfAt(y1 - corner), y1 - corner);
  push(halfAt(y0 + corner), y0 + corner); push(w0 - 0.006, y0 + 0.012);
  for (let i = 0; i <= 8; i++) { const t = i / 8; push(mix(w0 - corner, -w0 + corner, t), y0); }
  push(-w0 + 0.006, y0 + 0.012); push(-halfAt(y0 + corner), y0 + corner);
  push(-halfAt(y1 - corner), y1 - corner); push(-w1 + 0.006, y1 - 0.012);
  push(-w1 + corner, y1);
  // dark throat of the opening, in bands that follow the slanted sides
  for (let j = 0; j < 6; j++) {
    const a = mix(y0, y1, j / 6), b = mix(y0, y1, (j + 1) / 6), h = Math.min(halfAt(a), halfAt(b));
    k.facePatch(f, -h, h, a, b, k.out.trim, MAT.under, 0.005, 0, 1);
  }
  if (style === 'slats') {
    for (let i = 1; i <= slats; i++) {
      const y = mix(y0, y1, i / (slats + 1));
      k.faceLine(f, [[-halfAt(y) + 0.02, y], [0, y], [halfAt(y) - 0.02, y]], 0.014, bar, 0.012);
    }
  } else if (style === 'mesh') {
    const dy = 0.032;
    for (let y = y0 + dy; y < y1 - 0.01; y += dy) k.faceLine(f, [[-halfAt(y) + 0.015, y], [halfAt(y) - 0.015, y]], 0.005, bar, 0.009);
    const w = Math.min(w0, w1) - 0.02;
    for (let x = -w; x <= w + 1e-3; x += (w * 2) / Math.round((w * 2) / 0.055)) k.faceLine(f, [[x, y0 + 0.012], [x, y1 - 0.012]], 0.005, bar, 0.01);
  } else if (style === 'bars') {
    for (let i = 1; i <= slats; i++) {
      const y = mix(y0, y1, i / (slats + 1)), t = (y1 - y0) / (slats + 1) * 0.36;
      k.facePatch(f, -halfAt(y) + 0.035, halfAt(y) - 0.035, y - t / 2, y + t / 2, k.out.trim, bar, 0.014, 0, 2);
    }
  }
  k.faceLine(f, edge, 0.024, frame, 0.012);
}

/* ---------- tail lamps ---------- */
export function tailWrap(k, { x0, y, h = 0.11, wrap = 0.22 }) {
  const f = k.tail, lo = y - h / 2, hi = y + h / 2;
  const edge = (yy) => f.edge(yy) - 0.003;
  // inner end is cut on a slant
  const inner = (yy) => x0 + (1 - (yy - lo) / h) * h * 0.5;
  k.faceColumn(f, lo - 0.01, hi + 0.01, (yy) => inner(yy) - 0.012, edge, k.out.trim, MAT.gloss, 0.004, 4, 12);
  k.faceColumn(f, lo, hi, inner, edge, k.out.trim, RED_LENS, 0.008, 4, 12);
  sym((s) => {
    const xs = linspace(x0 + 0.02, edge(hi) - 0.01, 10);
    k.faceLine(f, xs.map((x) => [x * s, hi - 0.022]), 0.014, MAT.redLed, 0.012);
    k.faceLine(f, xs.map((x) => [x * s, lo + h * 0.4]), 0.01, MAT.redDim, 0.012);
    k.faceLine(f, [[(x0 + 0.05) * s, lo + 0.022], [(x0 + 0.16) * s, lo + 0.022]], 0.018, MAT.reverse, 0.012);
  });
  if (wrap) {
    const d1 = k.S.tail - 0.001, d0 = k.S.tail - wrap;
    const u = (d) => (d1 - d) / (d1 - d0);
    const tp = (d) => hi - u(d) * h * 0.14, bt = (d) => lo + u(d) * h * 0.6;
    k.sidePatch(d0, d1, (d) => bt(d) - 0.01, (d) => tp(d) + 0.01, k.out.trim, MAT.gloss, 0.004, { ny: 3 });
    k.sidePatch(d0 + 0.02, d1, bt, tp, k.out.trim, RED_LENS, 0.008, { ny: 3 });
    k.sideLine([[d0 + 0.05, tp(d0 + 0.05) - 0.02], [d1, tp(d1) - 0.022]], 0.012, MAT.redLed, 0.012, { overArch: false });
  }
}

// upright lamp units flanking the tailgate
export function tailPillar(k, { w = 0.13, y0, y1, wrap = 0.09, amber = true }) {
  const f = k.tail;
  const outer = (y) => f.edge(y) - 0.003, inner = (y) => f.edge(y) - w;
  k.faceColumn(f, y0 - 0.012, y1 + 0.012, (y) => inner(y) - 0.012, outer, k.out.trim, MAT.gloss, 0.005, 10, 6);
  k.faceColumn(f, y0, y1, inner, outer, k.out.trim, RED_LENS, 0.012, 10, 6);
  sym((s) => {
    k.faceLine(f, [...linspace(y0 + 0.03, y1 - 0.025, 6).map((y) => [(outer(y) - 0.03) * s, y]), [(inner(y1) + 0.02) * s, y1 - 0.025]], 0.015, MAT.redLed, 0.018);
    k.faceLine(f, [[(inner(mix(y0, y1, 0.62)) + 0.015) * s, mix(y0, y1, 0.62)], [(outer(mix(y0, y1, 0.62)) - 0.055) * s, mix(y0, y1, 0.62)]], 0.012, MAT.redDim, 0.018);
    const band = (a, b, mat) => {
      const ya = mix(y0, y1, a), yb = mix(y0, y1, b);
      k.facePatch(f, (inner(ya) + 0.018) * s, (outer(ya) - 0.055) * s, ya, yb, k.out.trim, mat, 0.016, 2, 3);
    };
    if (amber) band(0.34, 0.48, MAT.amber);
    band(0.14, 0.28, MAT.reverse);
  });
  if (wrap) {
    k.sidePatch(k.S.tail - wrap, k.S.tail - 0.001, (d) => y0 + ((k.S.tail - d) / wrap) * 0.03, (d) => y1 - ((k.S.tail - d) / wrap) * 0.01, k.out.trim, RED_LENS, 0.009, { ny: 8 });
  }
}

export function tailBar(k, { y, h = 0.055, x1, wrap = 0.24 }) {
  const f = k.tail;
  if (wrap) x1 = Math.min(f.edge(y - h / 2), f.edge(y + h / 2)) - 0.004;
  k.facePatch(f, -x1, x1, y - h / 2 - 0.01, y + h / 2 + 0.01, k.out.trim, MAT.gloss, 0.005, 0, 3);
  k.facePatch(f, -x1 + 0.008, x1 - 0.008, y - h / 2, y + h / 2, k.out.trim, RED_LENS, 0.01, 0, 3);
  k.faceLine(f, linspace(-x1 + 0.02, x1 - 0.02, 20).map((x) => [x, y + h * 0.14]), 0.012, MAT.redLed, 0.016);
  sym((s) => {
    for (let i = 0; i < 4; i++) {
      const x = x1 - 0.04 - i * 0.045;
      k.faceLine(f, [[x * s, y - h * 0.34], [(x - 0.022) * s, y - h * 0.34]], 0.01, MAT.redDim, 0.016);
    }
  });
  if (wrap) {
    const d1 = k.S.tail - 0.001, d0 = k.S.tail - wrap;
    const u = (d) => (d1 - d) / (d1 - d0);
    k.sidePatch(d0, d1, (d) => y - h / 2 + u(d) * h * 0.55, (d) => y + h / 2, k.out.trim, RED_LENS, 0.008, { ny: 3 });
    k.sideLine([[d0 + 0.02, y + h * 0.22], [d1, y + h * 0.14]], 0.012, MAT.redLed, 0.012, { overArch: false });
  }
}

/* ---------- mirrors, handles, door gaps ---------- */
export function mirrors(k, { d, y, reach = 0.17, size = [0.112, 0.06, 0.068], paint = true, tall = false } = {}) {
  const z = d === undefined ? k.cowlB + 0.17 : k.Z(d);
  const yy = y ?? k.top(z) + 0.085;
  const [rx, ry, rz] = size;
  sym((s) => {
    const x = (k.xBase(z) + reach) * s;
    // housing: rounded towards the front, cut flat where the glass sits
    const g = new THREE.SphereGeometry(1, 22, 16);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
      const sq = tall ? 0.45 : 0.58;
      px = Math.sign(px) * Math.abs(px) ** sq; py = Math.sign(py) * Math.abs(py) ** sq;
      if (pz > 0.25) pz = 0.25 + (pz - 0.25) * 0.08;
      p.setXYZ(i, px, py, pz);
    }
    g.computeVertexNormals();
    const geo = paint ? k.upperGeo : k.out.trim;
    geo.add(g, paint ? undefined : MAT.matte, place(x, yy, z, 0, s * 0.12, 0, rx, ry, rz));
    const face = new THREE.CircleGeometry(1, 24);
    k.out.trim.add(face, MAT.reverse, place(x - s * 0.004, yy, z + rz * 0.3, 0, -s * 0.06, 0, rx * 0.8, ry * 0.76, 1));
    const zz = z + 0.02;
    tube(k.out.trim, MAT.gloss, [[(k.xBase(zz) - 0.01) * s, k.top(zz) - 0.01, zz], [(k.xBase(zz) + reach * 0.45) * s, yy - ry * 0.85, z + 0.008], [(k.xBase(z) + reach - rx * 0.5) * s, yy - ry * 0.45, z]], 0.022, 8, 7, false);
    tube(k.out.trim, MAT.amber, [[x - s * rx * 0.55, yy + ry * 0.12, z - rz * 0.86], [x + s * rx * 0.45, yy + ry * 0.12, z - rz * 0.8], [x + s * rx * 0.9, yy + ry * 0.05, z - rz * 0.2]], 0.006, 8, 4);
  });
}

export function handles(k, list, { y, style = 'flush' } = {}) {
  for (const d of list) {
    const z = k.Z(d), yy = y ?? k.top(z) - 0.135;
    k.sidePatch(d - 0.1, d + 0.1, yy - 0.026, yy + 0.026, k.out.trim, MAT.gloss, 0.003, { ny: 2 });
    if (style === 'flush') {
      k.sidePatch(d - 0.085, d + 0.085, yy - 0.014, yy + 0.016, k.bodyGeo, undefined, 0.01, { ny: 2 });
      k.sideLine([[d - 0.085, yy + 0.02], [d + 0.085, yy + 0.02]], 0.006, MAT.chrome, 0.011, { overArch: false });
    } else {
      const n = k.sideN(z, yy);
      for (const s of [1, -1]) {
        const x = k.sideX(z, yy);
        const mat = style === 'chrome' ? MAT.chrome : MAT.matte;
        tube(k.out.trim, mat, [[(x + 0.004) * s, yy, z - 0.085], [(x + 0.032 * n[0]) * s, yy + 0.004, z - 0.055], [(x + 0.034 * n[0]) * s, yy + 0.004, z + 0.055], [(x + 0.004) * s, yy, z + 0.085]], 0.013, 12, 6);
      }
    }
  }
}

// shut lines of the doors: list of [front d, rear d]
export function doors(k, list, { bottom, topInset = 0.006, only = 0 } = {}) {
  for (const [a, b] of list) {
    const yb = (d) => bottom ?? k.sill(k.Z(d)) + 0.085;
    const yt = (d) => k.top(k.Z(d)) - topInset;
    const pts = [[a + 0.012, yt(a)], [a, yt(a) - 0.12], [a, yb(a) + 0.09], [a + 0.035, yb(a) + 0.02], [a + 0.11, yb(a)],
      [mix(a, b, 0.5), yb(mix(a, b, 0.5))], [b - 0.11, yb(b)], [b - 0.035, yb(b) + 0.02], [b, yb(b) + 0.09], [b, yt(b) - 0.12], [b - 0.012, yt(b)]];
    k.sideLine(pts, 0.0085, MAT.under, 0.0025, { only });
  }
}

/* ---------- roof furniture ---------- */
export function roofPoint(k, a, d) {
  const z0 = k.cuts[0][1], z1 = k.cuts[k.cuts.length - 1][1];
  return k.roof(a, Math.max(0, Math.min(1, (k.Z(d) - z0) / (z1 - z0))));
}

export function roofRails(k, d0, d1, { at = 0.82, h = 0.065, mat = MAT.alu } = {}) {
  sym((s) => {
    const pts = linspace(0, 1, 14).map((u) => {
      const p = roofPoint(k, at * s, mix(d0, d1, u));
      const lift = h * Math.min(1, Math.sin(Math.PI * u) * 4 + 0.12);
      return [p[0], p[1] + lift, p[2]];
    });
    tube(k.out.trim, mat, pts, 0.019, 30, 8);
    for (const u of [0.14, 0.5, 0.86]) {
      const p = roofPoint(k, at * s, mix(d0, d1, u));
      rbox(k.out.trim, MAT.gloss, 0.04, h, 0.11, place(p[0], p[1] + h / 2 - 0.008, p[2]), 0.014, 1);
    }
  });
}

export function fin(k, d, a = 0) {
  const p = roofPoint(k, a, d);
  const g = new THREE.ConeGeometry(0.028, 0.1, 12);
  k.roofGeo.add(g, undefined, place(p[0], p[1] + 0.02, p[2], 1.0, 0, 0, 0.42, 1, 1.9));
}

export function highBrake(k, w = 0.24) {
  const z1 = k.cuts[k.cuts.length - 1][1];
  const y = k.roofY(z1) + k.crown + 0.004;
  rbox(k.out.trim, MAT.gloss, w + 0.03, 0.024, 0.04, place(0, y - 0.004, z1 + (k.S.cab.bowR ?? 0.07) - 0.012), 0.008, 1);
  rbox(k.out.trim, MAT.redLed, w, 0.012, 0.01, place(0, y - 0.004, z1 + (k.S.cab.bowR ?? 0.07) + 0.01), 0.003, 1);
}

// wing carrying the roof line out over the rear window
export function spoiler(k, { len = 0.17, width = 0.9, drop = 0.015, mat } = {}) {
  const geo = mat ? k.out.trim : k.roofGeo;
  const section = [[-0.14, -0.004], [-0.02, 0.022], [len * 0.55, 0.018 - drop * 0.4], [len, -drop], [len - 0.012, -drop - 0.022], [0.02, -0.035], [-0.1, -0.028]];
  const n = section.length;
  const stations = linspace(-width, width, 24).map((a) => k.roof(a, 1));
  const normals = section.map((_, j) => {
    const a = section[(j + n - 1) % n], b = section[(j + 1) % n];
    const tz = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tz, ty) || 1;
    return [tz / l, -ty / l]; // (ny, nz) pointing out of the section
  });
  const rows = stations.map((p, i) => {
    const taper = Math.min(1, Math.sin((i / (stations.length - 1)) * Math.PI) * 2.5 + 0.25);
    return section.map(([dz, dy], j) => geo.v(p[0], p[1] + dy * taper + 0.004, p[2] + dz * taper, 0, normals[j][0], normals[j][1], mat));
  });
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < n; j++) geo.quad(rows[i][j], rows[i + 1][j], rows[i + 1][(j + 1) % n], rows[i][(j + 1) % n]);
  }
  for (const i of [0, rows.length - 1]) {
    for (let j = 1; j < n - 1; j++) geo.tri(rows[i][0], rows[i][j], rows[i][j + 1]);
  }
}

export function rearWiper(k) {
  const f = k.rw;
  const pts = [[0.02, 0.1], [-0.18, 0.18], [-0.46, 0.22]].map(([a, s]) => {
    const p = f(a, s);
    return [p[0], p[1] + 0.012, p[2] + 0.022];
  });
  tube(k.out.trim, MAT.matte, pts, 0.008, 12, 5);
  const p = f(0.02, 0.09);
  k.out.trim.add(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 10), MAT.matte, place(p[0], p[1], p[2] + 0.012, Math.PI / 2, 0, 0));
}

export function exhaust(k, xs, y, { r = 0.045, sx = 1.4, d } = {}) {
  const z = d === undefined ? k.zT + 0.06 : k.Z(d);
  for (const x of xs) {
    const g = new THREE.CylinderGeometry(r, r, 0.22, 20, 1, true);
    k.out.trim.add(g, MAT.chrome, place(x, y, z, Math.PI / 2, 0, 0, sx, 1, 1));
    k.out.trim.add(new THREE.TorusGeometry(r, 0.008, 8, 24), MAT.chrome, place(x, y, z + 0.11, 0, 0, 0, sx, 1, 1));
    k.out.trim.add(new THREE.CircleGeometry(r, 20), MAT.under, place(x, y, z + 0.06, 0, 0, 0, sx, 1, 1));
  }
}

export function runningBoards(k, d0, d1, y, x) {
  sym((s) => {
    const z0 = k.Z(d0), z1 = k.Z(d1);
    rbox(k.out.trim, MAT.matte, 0.2, 0.055, z1 - z0, place(x * s, y, (z0 + z1) / 2), 0.025, 1);
    rbox(k.out.trim, MAT.alu, 0.03, 0.02, z1 - z0 - 0.06, place((x + 0.09) * s, y + 0.012, (z0 + z1) / 2), 0.008, 1);
    for (let i = 1; i < 14; i++) {
      rbox(k.out.trim, MAT.liner, 0.12, 0.008, 0.035, place((x - 0.01) * s, y + 0.03, mix(z0, z1, i / 14)), 0.003, 1);
    }
  });
}

// matte band along the lower edge of the doors and bumpers
export function cladding(k, { ranges, h = 0.15, front = 0, rear = 0, mat = MAT.matte }) {
  for (const [a, b] of ranges) {
    k.sidePatch(a, b, (d) => k.sill(k.Z(d)) - 0.004, (d) => k.sill(k.Z(d)) + h, k.out.trim, mat, 0.008, { ny: 4 });
  }
  if (front) {
    const low = k.sill(k.zN);
    k.facePatch(k.nose, -k.width(k.zN) + 0.11, k.width(k.zN) - 0.11, low + 0.01, low + front, k.out.trim, mat, 0.011, 48, 6);
  }
  if (rear) {
    const low = k.sill(k.zT);
    k.facePatch(k.tail, -k.width(k.zT) + 0.11, k.width(k.zT) - 0.11, low + 0.01, low + rear, k.out.trim, mat, 0.011, 48, 6);
  }
}

export function hoodLines(k, { d0, d1, a0 = 0.7, a1 = 0.9 }) {
  k.topLine([[d0, 0], [d0, a0 * 0.6], [d0 + 0.015, a0]], 0.008, MAT.under, 0.0025);
  k.topLine([[d0 + 0.015, a0], [mix(d0, d1, 0.45), mix(a0, a1, 0.8)], [d1, a1]], 0.008, MAT.under, 0.0025);
}

export function fuelFlap(k, d, y, only = 1) {
  const pts = linspace(0, Math.PI * 2, 24).map((a) => [d + Math.cos(a) * 0.085, y + Math.sin(a) * 0.075]);
  k.sideLine(pts, 0.006, MAT.under, 0.0025, { only, overArch: false });
}

export function foglamps(k, { x, y, w = 0.14, h = 0.04 }) {
  sym((s) => {
    k.faceDisc(k.nose, x * s, y, w / 2 + 0.018, h / 2 + 0.016, k.out.trim, MAT.gloss, 0.008);
    k.faceDisc(k.nose, x * s, y, w / 2, h / 2, k.out.trim, MAT.housing, 0.011);
    k.faceDisc(k.nose, x * s, y, w * 0.2, h * 0.36, k.out.trim, MAT.reverse, 0.012, 0.01, 14);
    const ring = linspace(Math.PI * 1.05, Math.PI * 1.95, 14).map((a) => [x * s + Math.cos(a) * w * 0.52, y + Math.sin(a) * h * 0.52]);
    k.faceLine(k.nose, ring, 0.007, MAT.chrome, 0.015);
  });
}

export function intake(k, { y0, y1, w, lines = 2, chrome = false }) {
  const f = k.nose;
  k.facePatch(f, -w, w, (x) => y0 + Math.max(0, Math.abs(x) - w + 0.08) * 0.5, (x) => y1 - Math.max(0, Math.abs(x) - w + 0.08) * 0.2, k.out.trim, MAT.under, 0.006, 0, 3);
  for (let i = 1; i <= lines; i++) {
    const y = mix(y0, y1, i / (lines + 1));
    k.faceLine(f, [[-w + 0.05, y], [w - 0.05, y]], 0.008, MAT.darkChrome, 0.009);
  }
  if (chrome) k.faceLine(f, [[-w + 0.02, y0 + 0.008], [w - 0.02, y0 + 0.008]], 0.016, MAT.chrome, 0.012);
}

// a short chrome nameplate bar with a ring emblem: an original mark, not a brand
export function emblem(k, f, y) {
  k.faceDisc(f, 0, y, 0.046, 0.046, k.out.trim, MAT.chrome, 0.018, 0.006, 24);
  k.faceDisc(f, 0, y, 0.033, 0.033, k.out.trim, MAT.gloss, 0.027, 0.002, 24);
  k.faceLine(f, [[-0.022, y - 0.012], [0, y + 0.016], [0.022, y - 0.012]], 0.008, MAT.chrome, 0.032);
}

export { twin, sym, RED_LENS, LENS };
