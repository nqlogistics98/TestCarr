// Boxy coachwork for the big vehicles: a rounded shell cut into paint and glazing panels,
// plus the parts they share (truck wheels, steering wheels, seats).
import * as THREE from 'three';
import { Parts, V, mix, clamp, linspace, box, cyl, torus, lathe, tube, rod, grid, faceAway } from './others-kit.js';

/**
 * spec: { width(y) half width, front(y), rear(y) end faces, radius (plan corner),
 *         bulgeF, bulgeR (how far the end faces swell forward / back) }
 * A position on the right half is (t, y): t 0..1 front face from the centre line, 1..2 front
 * corner, 2..3 flank, 3..4 rear corner, 4..5 rear face back to the centre line.
 */
export function shell(spec) {
  const R = spec.radius ?? 0.25;
  const at = (t, y, inset = 0) => {
    const w = spec.width(y) - inset, zf = spec.front(y) + inset, zr = spec.rear(y) - inset;
    const r = Math.min(R, w * 0.6);
    const bf = spec.bulgeF ?? 0.06, br = spec.bulgeR ?? 0.03;
    if (t <= 1) {
      const x = (w - r) * t, k = x / w;
      return V(x, y, zf - bf * (1 - k * k) + bf * (1 - ((w - r) / w) ** 2));
    }
    if (t <= 2) {
      const a = (t - 1) * Math.PI / 2;
      return V(w - r + Math.sin(a) * r, y, zf + r - Math.cos(a) * r);
    }
    if (t <= 3) return V(w, y, mix(zf + r, zr - r, t - 2));
    if (t <= 4) {
      const a = (t - 3) * Math.PI / 2;
      return V(w - r + Math.cos(a) * r, y, zr - r + Math.sin(a) * r);
    }
    const x = (w - r) * (5 - t), k = x / w;
    return V(x, y, zr + br * (1 - k * k) - br * (1 - ((w - r) / w) ** 2));
  };
  // t of a point on the flank at length z
  const tz = (z, y) => {
    const w = spec.width(y), r = Math.min(R, w * 0.6);
    const a = spec.front(y) + r, b = spec.rear(y) - r;
    return 2 + clamp((z - a) / (b - a), 0, 1);
  };
  const inside = (p) => V(0, p.y - (spec.roofAt && p.y > spec.roofAt ? 0.6 : 0), clamp(p.z, spec.front(p.y) + 0.8, spec.rear(p.y) - 0.8));
  const val = (v, ...args) => (typeof v === 'function' ? v(...args) : v);

  /** a panel between t0..t1 and y0..y1 (each may depend on the other coordinate) */
  function panel(t0, t1, y0, y1, { inset = 0, nt, ny, side = 1 } = {}) {
    const ya = val(y0, t0), yb = val(y1, t0);
    const span = Math.abs(val(t1, ya) - val(t0, ya));
    const curved = (t) => t > 0.999 && t < 2.001 || t > 2.999 && t < 4.001;
    const n = nt ?? Math.max(2, Math.ceil(span * (curved(val(t0, ya) + 0.01) || curved(val(t1, ya) - 0.01) ? 14 : 6)));
    const m = ny ?? Math.max(1, Math.ceil(Math.abs(yb - ya) / 0.14));
    // sample densely on the curved corners
    const ta = val(t0, ya), tb = val(t1, ya);
    const cuts = [ta, ...[1, 2, 3, 4].filter((c) => c > ta + 1e-3 && c < tb - 1e-3), tb];
    const out = [];
    for (let c = 0; c < cuts.length - 1; c++) {
      const a = cuts[c], b = cuts[c + 1];
      const mid = (a + b) / 2;
      const steps = curved(mid) ? Math.max(3, Math.ceil((b - a) * 10)) : Math.max(1, Math.ceil((n * (b - a)) / Math.max(span, 1e-3)));
      const rows = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const col = [];
        for (let j = 0; j <= m; j++) {
          const v = j / m;
          // interpolate the bounds so that slanted edges stay straight
          const yy = mix(val(y0, mix(a, b, u)), val(y1, mix(a, b, u)), v);
          const lo = c === 0 ? val(t0, yy) : a, hi = c === cuts.length - 2 ? val(t1, yy) : b;
          const q = at(mix(lo, hi, u), yy, inset);
          q.x *= side;
          col.push(q);
        }
        rows.push(col);
      }
      const g = grid(rows);
      out.push(faceAway(g, (p) => { const q = inside(p); return q; }));
    }
    return out;
  }

  /** bead following the border of a window */
  function frame(t0, t1, y0, y1, { radius = 0.014, inset = -0.002, side = 1, n = 14 } = {}) {
    const pts = [];
    const push = (t, y) => { const q = at(val(t, y), y, inset); q.x *= side; pts.push(q); };
    for (let i = 0; i < n; i++) push(mix(val(t0, val(y0, 0)), val(t1, val(y0, 0)), i / n), val(y0, 0));
    for (let i = 0; i < n / 2; i++) push(t1, mix(val(y0, 0), val(y1, 0), i / (n / 2)));
    for (let i = 0; i < n; i++) push(mix(val(t1, val(y1, 0)), val(t0, val(y1, 0)), i / n), val(y1, 0));
    for (let i = 0; i < n / 2; i++) push(t0, mix(val(y1, 0), val(y0, 0), i / (n / 2)));
    const path = new THREE.CurvePath();
    for (let i = 0; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i], pts[(i + 1) % pts.length]));
    return new THREE.TubeGeometry(path, pts.length * 2, radius, 5, true);
  }

  /** closes the top (dir 1) or bottom (dir -1) of the shell at height y */
  function lid(y, { crown = 0.04, dir = 1 } = {}) {
    const ts = [...linspace(0, 1, 6), ...linspace(1, 2, 8).slice(1), ...linspace(2, 3, 14).slice(1), ...linspace(3, 4, 8).slice(1), ...linspace(4, 5, 6).slice(1)];
    const out = [];
    for (const side of [1, -1]) {
      const rows = ts.map((t) => {
        const p = at(t, y);
        const zc = clamp(p.z, spec.front(y) + 0.45, spec.rear(y) - 0.45);
        return linspace(0, 1, 7).map((k) => V(p.x * (1 - k) * side, y + crown * dir * (1 - (1 - k) ** 2), mix(p.z, zc, k)));
      });
      out.push(faceAway(grid(rows), V(0, y - dir * 2, (spec.front(y) + spec.rear(y)) / 2)));
    }
    return out;
  }

  return { at, tz, panel, frame, lid };
}

// height of the wheel arch opening above the skirt at length z
export function archY(z, wheels, floor, r, cy) {
  let y = floor;
  for (const wz of wheels) {
    const d = Math.abs(z - wz);
    if (d < r) y = Math.max(y, cy + Math.sqrt(r * r - d * d));
  }
  return y;
}

// dark liner inside a wheel arch plus a painted or black lip round it
export function archLiner(p, z, cy, r, halfW, floor, lip = 'matte', depth = 0.55) {
  const a0 = Math.acos(clamp((floor - cy) / r, -1, 1));
  for (const s of [-1, 1]) {
    const rows = linspace(-a0, a0, 18).map((a) => [V((halfW - 0.01) * s, cy + Math.cos(a) * r, z + Math.sin(a) * r), V((halfW - depth) * s, cy + Math.cos(a) * r, z + Math.sin(a) * r)]);
    p.pbr(faceAway(grid(rows), (m) => V(m.x, m.y + 1, m.z + (m.z - z) * 2)), 'matte');
    const back = linspace(-a0, a0, 18).map((a) => [V((halfW - depth) * s, cy + Math.cos(a) * r, z + Math.sin(a) * r), V((halfW - depth) * s, floor, z + Math.sin(a) * r)]);
    p.pbr(faceAway(grid(back), V(0, cy, z)), 'matte');
    p.pbr(tube(linspace(-a0, a0, 20).map((a) => V((halfW + 0.004) * s, cy + Math.cos(a) * (r + 0.012), z + Math.sin(a) * (r + 0.012))), 0.022, { seg: 28, radial: 6 }), lip);
  }
}

// heavy commercial wheel; dual = two tyres side by side
export function truckWheel(R, { width = 0.29, dual = false, rimMat = 'alu', steer = false } = {}) {
  const w = new Parts();
  const offsets = dual ? [-width * 0.56, width * 0.56] : [0];
  const rimR = R * 0.62;
  for (const x of offsets) {
    const h = width / 2;
    const prof = [[rimR, -h * 0.72], [rimR + 0.04, -h * 0.9], [R - 0.11, -h * 1.04], [R - 0.045, -h], [R - 0.008, -h * 0.86], [R, -h * 0.68],
      [R, -h * 0.4], [R - 0.022, -h * 0.36], [R - 0.022, -h * 0.28], [R, -h * 0.24], [R, -h * 0.04], [R - 0.022, 0], [R, h * 0.04], [R, h * 0.24],
      [R - 0.022, h * 0.28], [R - 0.022, h * 0.36], [R, h * 0.4], [R, h * 0.68], [R - 0.008, h * 0.86], [R - 0.045, h], [R - 0.11, h * 1.04], [rimR + 0.04, h * 0.9], [rimR, h * 0.72]];
    w.pbr(lathe(prof, 48).translate(x, 0, 0), 'tyre');
  }
  const outer = dual ? width * 1.06 : width * 0.5;
  for (const s of dual ? [-1, 1] : [-1, 1]) {
    const x = s * outer;
    // dished steel disc: lip, well, raised nave with stud circle
    w.pbr(lathe([[rimR + 0.012, -0.02], [rimR + 0.014, 0.004], [rimR - 0.012, 0.008], [rimR - 0.04, -0.03], [rimR * 0.66, -0.05], [rimR * 0.52, -0.012], [rimR * 0.32, -0.006], [rimR * 0.27, 0.045], [rimR * 0.16, 0.062], [0, 0.066]], 40).scale(s, 1, 1).translate(x, 0, 0), rimMat);
    const flip = (g) => { if (s < 0) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } g.computeVertexNormals(); } return g; };
    w.bins.pbr[w.bins.pbr.length - 1] = flip(w.bins.pbr[w.bins.pbr.length - 1]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      w.pbr(new THREE.CircleGeometry(rimR * 0.11, 14).scale(1, 1.25, 1).rotateY((s * Math.PI) / 2).rotateX(a).translate(x - s * 0.041, Math.cos(a) * rimR * 0.66, Math.sin(a) * rimR * 0.66), 'matte');
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      w.pbr(cyl(0.014, 0.017, 0.035, 6, { axis: 'x', x: x + s * 0.002, y: Math.cos(a) * rimR * 0.4, z: Math.sin(a) * rimR * 0.4 }), 'chrome');
    }
  }
  w.pbr(cyl(rimR * 0.9, rimR * 0.9, outer * 1.6, 24, { axis: 'x', open: true }), 'matte');
  return w.build();
}

// steering wheel as its own group so it can turn; `tilt` from horizontal
export function steeringWheel(r, mesh, parent, at, tilt = 0.45) {
  const p = new Parts();
  p.pbr(torus(r, 0.019, 40, 8).rotateX(Math.PI / 2), 'black');
  for (const a of [Math.PI / 2, -Math.PI / 6, Math.PI * 7 / 6]) p.pbr(rod(V(0, -0.02, 0), V(Math.cos(a) * r, 0, Math.sin(a) * r), 0.012), 'black');
  p.pbr(cyl(0.05, 0.06, 0.035, 20, { y: -0.012 }), 'satin');
  const geo = p.build();
  const holder = new THREE.Group();
  holder.position.set(...at);
  holder.rotation.x = tilt;
  const wheel = new THREE.Group();
  for (const [bin, g] of Object.entries(geo)) mesh(wheel, g, bin);
  holder.add(wheel);
  parent.add(holder);
  // where the hands sit, given the wheel turned by angle
  const grip = (angle) => {
    wheel.rotation.y = angle;
    return [-1, 1].map((s) => {
      const a = angle * -1;
      const x = Math.cos(a) * r * s * 0.94 + Math.sin(a) * r * 0.34, z = -Math.cos(a) * r * 0.34 + Math.sin(a) * r * s * 0.94;
      return [at[0] + x, at[1] + z * -Math.sin(tilt) + 0, at[2] + z * Math.cos(tilt)];
    });
  };
  return grip;
}

// a coach or bus seat: cushion, back and headrest
export function seat(p, x, y, z, color = ['#283552', 0.92, 0], { head = true, w = 0.44 } = {}) {
  p.pbr(box(w, 0.1, 0.44, x, y, z, 0), color); // cushion, hidden below the glass line
  p.pbr(box(w, 0.56, 0.1, x, y + 0.32, z + 0.22, 0.4, 1).rotateX(0), color);
  if (head) p.pbr(box(w * 0.62, 0.16, 0.09, x, y + 0.68, z + 0.23, 0.45, 1), color);
  p.pbr(box(w * 0.8, 0.05, 0.05, x, y + (head ? 0.77 : 0.62), z + 0.23, 0), 'satin'); // grab rail
}
