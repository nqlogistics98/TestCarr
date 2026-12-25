// Lofted coachwork: a body shell from seven styled lines per side, rounded nose and tail,
// and a greenhouse of real pillars and see-through panes.
import * as THREE from 'three';
import {
  V, clamp01, mix, linspace, curve, catmull, buffer, surface, normalAt, mirrorX, inside, tube, tint, clean,
} from './sport-kit.js';

const LINES = ['crest', 'shoulder', 'mid', 'low', 'sill'];
const RAMP = 0.05;

/** spec -> evaluators for the body side: body(z, s) with s in [0, 6] from centre line to sill */
export function makeBody(spec) {
  const top = curve(spec.top);
  const x = {}, y = {};
  for (const k of LINES) {
    x[k] = curve(spec[k].map((r) => [r[0], r[1]]));
    y[k] = curve(spec[k].map((r) => [r[0], r[2]]));
  }
  const { zf, zr, r, rr = r, gap = 0.07 } = spec.wheels;
  const arches = [[zf, r, r + gap], [zr, rr, rr + gap]];
  const flare = spec.flare || [0, 0];
  const floorY = (z) => y.sill(z);

  // height that the lower lines must clear around a wheel
  const arch = (z) => {
    for (const [zc, yc, R] of arches) {
      const d = Math.abs(z - zc);
      if (d <= R) return yc + Math.sqrt(R * R - d * d) * (spec.squareArch ? 1 + 0.12 * Math.sin((d / R) * Math.PI) : 1);
      if (d < R + RAMP) return yc - ((d - R) / RAMP) * (yc - floorY(z));
    }
    return 0;
  };
  const bulge = (z) => {
    let b = 0;
    arches.forEach(([zc, , R], i) => {
      const d = (z - zc) / (R * 1.25);
      if (flare[i] && Math.abs(d) < 1) b += flare[i] * (1 - d * d) ** 2;
    });
    return b;
  };

  function keys(z) {
    const a = arch(z), f = bulge(z), crown = spec.crown ?? 0.012;
    const lift = (yy, off) => (a ? Math.max(yy, a + off) : yy);
    const cx = x.crest(z) + f * 0.35, cy = lift(y.crest(z), 0.085);
    const t = top(z);
    return [
      [0, t],
      [cx * (spec.inner ?? 0.55), mix(t, cy, spec.roll ?? 0.24) + crown],
      [cx, cy],
      [x.shoulder(z) + f, lift(y.shoulder(z), 0.055)],
      [x.mid(z) + f, lift(y.mid(z), 0.03)],
      [x.low(z) + f, lift(y.low(z), 0.012)],
      [x.sill(z) + f, lift(y.sill(z), 0)],
    ];
  }

  const creases = [0, ...(spec.creases || [2, 3, 5]), 6];
  const panels = [];
  for (let i = 0; i < creases.length - 1; i++) panels.push([creases[i], creases[i + 1]]);
  const panelOf = (s) => panels.find(([a, b]) => s >= a - 1e-9 && s <= b + 1e-9);

  function point(z, s, [from, to], k = keys(z)) {
    const i = Math.min(to - 1, Math.max(from, Math.floor(s)));
    const t = s - i;
    const get = (j) => {
      if (j < from) return from === 0 ? [-k[1][0], k[1][1]] : [2 * k[from][0] - k[from + 1][0], 2 * k[from][1] - k[from + 1][1]];
      if (j > to) return [2 * k[to][0] - k[to - 1][0], 2 * k[to][1] - k[to - 1][1]];
      return k[j];
    };
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    return V(catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t), z);
  }
  const body = (z, s) => point(z, s, panelOf(s));
  return { body, point, panels, keys, top, x, y, arch, arches, floorY, wellX: spec.wellX ?? 0.55 };
}

// samples across one panel, shared by the sides and the end caps so their edges weld
const across = (from, to) => linspace(from, to, from === 0 ? (to - from) * 5 : from >= 5 ? 3 : (to - from) * 5);

/** adds the shell to `parts`; returns the outer geometries (for draping details onto) */
export function shell(parts, spec, B) {
  const { z0, z1 } = spec;
  const open = spec.open; // [a, b]: top of the body left open for the cockpit
  const set = linspace(z0, z1, spec.stations || 56);
  for (const [zc, , R] of B.arches) {
    for (let i = 0; i <= 14; i++) set.push(zc - R * Math.cos((i / 14) * Math.PI));
    set.push(zc - R - RAMP, zc + R + RAMP);
  }
  if (open) set.push(...open);
  const zs = set.filter((z) => z >= z0 && z <= z1).sort((a, b) => a - b).filter((z, i, all) => i === 0 || z - all[i - 1] > 0.004 || (open && open.includes(z)));
  const outer = [];
  const keep = (key, g, color) => {
    parts.both(key, g, color);
    outer.push(g, mirrorX(g));
    return g;
  };
  const sillKey = spec.sill_ === 'paint' ? 'paint' : 'gloss';
  B.panels.forEach(([from, to]) => {
    const vs = across(from, to);
    const fn = (z, s) => B.point(z, s, [from, to]);
    const ranges = [];
    if (open && from === 0) {
      // closed hood and deck, cockpit left out
      ranges.push([zs.filter((z) => z <= open[0] + 1e-6), vs], [zs.filter((z) => z >= open[1] - 1e-6), vs]);
      if (to > 2) ranges.push([zs.filter((z) => z >= open[0] - 1e-6 && z <= open[1] + 1e-6), vs.filter((s) => s >= 2 - 1e-6)]);
    } else ranges.push([zs, vs]);
    for (const [us, vv] of ranges) {
      if (us.length < 2) continue;
      const g = surface(fn, us, vv, { ur: [z0, z1], vr: [from, to] });
      if (from >= 5) keep(sillKey, g, sillKey === 'gloss' ? '#0b0b0d' : undefined);
      else keep('paint', g);
    }
  });

  // under-floor and wheel wells: sill edge -> well ceiling -> inner wall -> centre
  {
    const pos = [], idx = [];
    for (const z of zs) {
      const end = B.body(z, 6), floor = B.floorY(z), ix = Math.min(spec.wellX ?? 0.55, end.x - 0.05);
      const roof = Math.max(floor, Math.min(end.y, B.top(z) - 0.06));
      for (const [xx, yy] of [[end.x, end.y], [ix, roof], [ix, floor], [0, floor]]) pos.push(xx, yy, z);
    }
    for (let i = 0; i < zs.length - 1; i++) {
      for (let j = 0; j < 3; j++) {
        const a = i * 4 + j, b = a + 1, c = a + 4, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const floor = new THREE.BufferGeometry();
    floor.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    floor.setIndex(idx);
    const flat = floor.toNonIndexed();
    flat.computeVertexNormals();
    parts.both('matte', flat, '#060607');
  }

  // wheel arch lips
  if (spec.archTrim !== null) {
    const [key, color, radius] = spec.archTrim || ['gloss', '#0c0c0e', 0.016];
    for (const [zc, , R] of B.arches) {
      const pts = linspace(0.03, Math.PI - 0.03, 26).map((a) => {
        const z = zc - (R - 0.002) * Math.cos(a);
        const p = B.body(z, 6);
        p.x += 0.003; p.y += 0.004;
        return p;
      });
      parts.both(key, tube(pts, radius, 40, 6), color);
    }
  }

  outer.push(...cap(parts, spec, B, z0, -1, spec.nose));
  outer.push(...cap(parts, spec, B, z1, 1, spec.tail));
  return outer;
}

/** outline of the end section, then shrink it towards its middle while moving outwards */
function cap(parts, spec, B, z, dir, shape = {}) {
  const { depth = 0.08, round = 0.09, rake = 0, bow = 0.012 } = shape;
  const half = [], normals = [];
  const sAll = [];
  B.panels.forEach(([from, to], pi) => {
    for (const s of across(from, to)) {
      if (pi && s === from) continue;
      sAll.push([s, [from, to]]);
    }
  });
  const fn = (panel) => (u, v) => B.point(u, v, panel);
  for (const [s, panel] of sAll) {
    half.push(B.point(z, s, panel));
    normals.push(normalAt(fn(panel), z, s, [spec.z0, spec.z1], panel));
  }
  half.push(V(0, B.floorY(z), z));
  normals.push(V(0, -1, 0));
  const ring = [...half, ...half.slice(1, -1).reverse().map((p) => V(-p.x, p.y, p.z))];
  const ringN = [...normals, ...normals.slice(1, -1).reverse().map((p) => V(-p.x, p.y, p.z))];
  const topY = half[0].y, lowY = B.floorY(z);
  const mid = (topY + lowY) / 2, hh = (topY - lowY) / 2, w = Math.max(...half.map((p) => p.x));
  const place = (p, sx, sy, out) => {
    const yy = mid + (p.y - mid) * sy;
    return V(p.x * sx, yy, z + dir * out - dir * rake * (yy - mid) * clamp01(out / depth));
  };
  const rows = [];
  const K = 8;
  for (let k = 0; k <= K; k++) {
    const a = (k / K) * Math.PI / 2;
    const inset = (1 - Math.cos(a)) * round;
    rows.push(ring.map((p) => place(p, 1 - inset / w, 1 - (inset / hh) * 0.85, Math.sin(a) * depth)));
  }
  const sx = 1 - round / w, sy = 1 - (round / hh) * 0.85;
  for (const k of [0.82, 0.62, 0.42, 0.22]) {
    rows.push(ring.map((p) => place(p, sx * k, 1 - (1 - sy) - (1 - k) * sy, depth + bow * (1 - k * k))));
  }
  rows.push(ring.map(() => place(V(0, mid, z), 1, 1, depth + bow)));
  const n = ring.length, pos = [], idx = [];
  for (const r of rows) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // make sure the cap looks outwards
  if (g.attributes.normal.getZ((rows.length - 3) * n + 2) * dir < 0) {
    g.index.array.reverse();
    g.computeVertexNormals();
  }
  // no seam against the sides
  const nrm = g.attributes.normal;
  for (let j = 0; j < n; j++) nrm.setXYZ(j, ringN[j].x, ringN[j].y, ringN[j].z);
  parts.add('paint', g);
  return [g];
}

/* ---------------------------------------------------------------- greenhouse */
export function makeCabin(c, B) {
  const roof = curve(c.roof), rail = curve(c.rail);
  const belt = (z) => {
    const p = B.body(z, 2);
    return [p.x - (c.ledge ?? 0.012), p.y - 0.004];
  };
  const { z0, z1, ws, rs = z1, wrapF = 0, wrapR = 0 } = c;
  // t: 0 roof centre, 0.45 roof rail, 1 belt line
  function at(z, t) {
    const wf = clamp01((ws + 0.12 - z) / (ws + 0.12 - z0)), wr = clamp01((z - (rs - 0.12)) / (z1 - rs + 0.12));
    const zz = z + wrapF * t * t * wf - wrapR * t * t * wr;
    const [wb, base] = belt(zz);
    const top = Math.max(roof(z), Math.max(B.top(z), 0) + 0.004);
    const h = top - base, wr0 = Math.min(rail(z), wb - 0.01);
    const curv = c.dome ?? 0.028;
    const k = [
      [0, top], [wr0 * 0.62, top - h * curv], [wr0, top - h * (c.shoulderDrop ?? 0.15)], [mix(wr0, wb, 0.6), base + h * 0.44], [wb, base],
    ];
    const s = t <= 0.45 ? (t / 0.45) * 2 : 2 + ((t - 0.45) / 0.55) * 2;
    const [from, to] = s <= 2 ? [0, 2] : [2, 4];
    const i = Math.min(to - 1, Math.max(from, Math.floor(s))), u = s - i;
    const get = (j) => {
      if (j < from) return from === 0 ? [-k[1][0], k[1][1]] : [2 * k[2][0] - k[3][0], 2 * k[2][1] - k[3][1]];
      if (j > to) return [2 * k[to][0] - k[to - 1][0], 2 * k[to][1] - k[to - 1][1]];
      return k[j];
    };
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    return V(catmull(p0[0], p1[0], p2[0], p3[0], u), catmull(p0[1], p1[1], p2[1], p3[1], u), zz);
  }
  return { at, roof, rail, belt, spec: c };
}

const fromCabin = (p) => V(p.x, p.y - 0.75, (p.z - 0.3) * 0.25);

// patch over a (u, v) square mapped into (z, t)
function patch(C, map, us, vs, offset = 0) {
  const fn = (u, v) => {
    const [z, t] = map(u, v);
    return C.at(z, t);
  };
  return surface(fn, us, vs, { out: fromCabin, offset });
}

/** an edge line given as [zAtBelt, zAtRail] or [[t, z], ...] */
function edge(e) {
  if (Array.isArray(e[0])) return curve(e);
  const [zb, zt] = e;
  return (t) => mix(zt, zb, clamp01((t - 0.45) / 0.55));
}

/**
 * Greenhouse of a closed car.
 * c.windows: [{ front: [zBelt, zRail], rear: [zBelt, zRail], tint }] from front to back
 * c.aEdge / c.cEdge: the glass edges of windscreen and rear window
 */
export function greenhouse(parts, C) {
  const c = C.spec;
  const { z0, z1, ws, rs } = c;
  const b0 = edge(c.aEdge || [z0, ws]);
  const bN = rs < z1 ? edge(c.cEdge || [z1, rs]) : () => z1;
  const tb = c.tBelt ?? 0.95, tr = c.tRail ?? 0.505;
  const solid = [], panes = [];
  const pillarKey = c.pillars === 'black' ? 'gloss' : 'paint';
  const pillarColor = c.pillars === 'black' ? '#08090b' : undefined;
  const roofKey = c.roofColor ? 'livery' : 'paint';
  const both = (key, g, color, list = solid) => {
    parts.both(key, g, color);
    list.push(g, mirrorX(g));
  };
  const glassKey = (w) => (w ? 'tinted' : 'glass');

  // windscreen: centre to A pillar
  const screenMap = (za, zb, side, tSide) => (u, v) => {
    const t = mix(tSide[0], tSide[1], u);
    const centre = mix(za, zb, u);
    return [mix(centre, side(t), v * v * v), v * t];
  };
  const front = screenMap(z0, ws, b0, [0.985, 0.45]);
  both('glass', patch(C, front, linspace(0, 1, 16), linspace(0, 0.965, 14)), undefined, panes);
  // header rail above the glass and A pillar edge
  both(pillarKey, patch(C, front, linspace(0, 1, 16), [0.965, 1]), pillarColor);
  // rear window
  if (rs < z1) {
    const back = screenMap(z1, rs, bN, [0.985, 0.45]);
    both('tinted', patch(C, back, linspace(0, 1, 16), linspace(0, 0.95, 14)), undefined, panes);
    both(roofKey, patch(C, back, linspace(0, 1, 16), [0.95, 1]), c.roofColor);
  }
  // roof skin
  both(roofKey, patch(C, (u, v) => [mix(ws, rs, u), v * 0.45], linspace(0, 1, 20), linspace(0, 1, 9)), c.roofColor);

  // side: alternate pillar and window columns
  const column = (ea, eb, key, color, t0, t1, list, nu = 4, nv = 10) => {
    const g = patch(C, (u, v) => {
      const t = mix(t0, t1, v);
      return [mix(ea(t), eb(t), u), t];
    }, linspace(0, 1, nu), linspace(0, 1, nv));
    both(key, g, color, list);
  };
  let prev = b0;
  c.windows.forEach((w, i) => {
    const a = edge(w.front), b = edge(w.rear);
    column(prev, a, i === 0 ? pillarKey : c.bPillar === 'black' ? 'gloss' : pillarKey, i === 0 ? pillarColor : c.bPillar === 'black' ? '#08090b' : pillarColor, 0.45, 1, solid);
    column(a, b, pillarKey, pillarColor, 0.45, tr, solid, 12, 3);
    column(a, b, glassKey(w.tint), undefined, tr, tb, panes, 12, 9);
    column(a, b, 'gloss', '#0a0b0d', tb, 1, solid, 12, 2);
    // seal or chrome surround
    const P = (e, t) => {
      const p = C.at(e(t), t);
      p.x += 0.004; p.y += 0.002;
      return p;
    };
    const loop = [
      ...linspace(tr, tb, 6).map((t) => P(a, t)),
      ...linspace(0, 1, 8).slice(1).map((u) => P(() => mix(a(tb), b(tb), u), tb)),
      ...linspace(tb, tr, 6).slice(1).map((t) => P(b, t)),
      ...linspace(1, 0, 8).slice(1, -1).map((u) => P(() => mix(a(tr), b(tr), u), tr)),
    ];
    const chrome = c.trim === 'chrome';
    parts.both(chrome ? 'metal' : 'matte', tube(loop, chrome ? 0.011 : 0.01, 52, 4, true), chrome ? '#e4e7ec' : '#060607');
    prev = b;
  });
  column(prev, bN, c.cPillarColor ? 'livery' : 'paint', c.cPillarColor, 0.45, 1, solid, 8, 12);

  // screen surrounds
  const seal = (map, chrome) => {
    const pts = [
      ...linspace(0, 1, 10).map((v) => map(0, v)),
      ...linspace(0, 1, 10).slice(1).map((u) => map(u, 1)),
      ...linspace(1, 0, 10).slice(1).map((v) => map(1, v)),
    ].map(([z, t]) => {
      const p = C.at(z, t);
      p.y += 0.004;
      return p;
    });
    parts.both(chrome ? 'metal' : 'matte', tube(pts, chrome ? 0.012 : 0.013, 44, 4), chrome ? '#e4e7ec' : '#060607');
  };
  const chrome = c.trim === 'chrome';
  seal((u, v) => front(u, v * 0.965), chrome);
  if (rs < z1) seal((u, v) => screenMap(z1, rs, bN, [0.985, 0.45])(u, v * 0.95), chrome);

  // headliner and inner pillars so the roof exists from inside too
  for (const g of solid) parts.add('interior', inside(g, 0.018), '#2e2c2a');
  return { solid, panes, front, b0, bN };
}

/** free-standing windscreen of an open car, with its frame */
export function windscreen(parts, C, { frame = 'gloss', color = '#0a0b0d', radius = 0.022, quarter = false, zq = 0 } = {}) {
  const c = C.spec;
  const { z0, ws } = c;
  const tTop = c.tTop ?? 0.5;
  const side = (t) => mix(ws + (c.sweep ?? 0), z0, clamp01((t - tTop) / (0.985 - tTop)));
  const map = (u, v) => {
    const t = mix(0.985, tTop, u);
    return [mix(mix(z0, ws, u), side(t), v * v * v), v * t];
  };
  parts.both('glass', patch(C, map, linspace(0, 1, 16), linspace(0, 1, 14)));
  const P = (u, v) => C.at(...map(u, v));
  const sidePts = linspace(0, 1, 14).map((u) => P(u, 1));
  const topPts = linspace(1, 0, 14).map((v) => P(1, v));
  const chrome = frame === 'metal';
  parts.both(frame, tube([...sidePts, ...topPts.slice(1)], radius, 48, 7), color);
  parts.both('matte', tube(linspace(0, 1, 16).map((v) => P(0, v).add(V(0, 0.006, 0))), 0.016, 24, 5), '#08080a');
  if (quarter) {
    // small wind wing behind the pillar
    const q = linspace(0, 1, 6).map((u) => P(u * 0.82, 1).add(V(0.012, 0, 0)));
    const back = [q[q.length - 1].clone().add(V(0.01, -0.03, 0.11)), q[0].clone().add(V(0.015, 0.01, zq))];
    const pos = [], nor = [], idx = [];
    const all = [...q, ...back];
    for (const p of all) { pos.push(p.x, p.y, p.z); nor.push(1, 0, 0); }
    for (let i = 1; i < all.length - 1; i++) idx.push(0, i, i + 1);
    parts.both('glass', buffer(pos, nor, idx));
    parts.both(chrome ? 'metal' : 'gloss', tube([q[q.length - 1], ...back], 0.009, 16, 5), color);
  }
  return { map, P, side };
}
