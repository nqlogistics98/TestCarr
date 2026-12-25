import { Geo, MAT, surface, ribbon, curve, catmull, linspace, mix, clamp01, smooth } from './everyday-util.js';

// Lofted body shell of one vehicle: flanks with wheel arches, hood and deck, a greenhouse
// with real window openings, rounded nose and tail, plus helpers that lay lamps, seams
// and trim exactly on those surfaces. Spec distances "d" are measured from the front end.

const GLASS = { c: [0, 0, 0], r: 0, m: 0, e: 0, a: 0.34 };
const PRIVACY = { c: [0, 0, 0], r: 0, m: 0, e: 0, a: 0.82 };
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

export function buildShell(S) {
  const out = { paint: new Geo(), accent: new Geo(), trim: new Geo(), glass: new Geo(), plate: new Geo() };
  const L = S.L, Z = (d) => d - L / 2;
  const C = (keys) => curve(keys.map(([d, v]) => [Z(d), v]));
  const top = C(S.top), sill = C(S.sill), hoodY = C(S.hood), width = C(S.width);
  const zN = Z(S.nose), zT = Z(S.tail);
  const axles = S.axles.map(Z);
  const wr = S.r, R = S.archR, archN = S.archN ?? 2, ramp = 0.05;
  const cab = S.cab;
  const cuts = cab.cuts.map(([b, t]) => [Z(b), Z(t)]);
  const last = cuts.length - 1;
  const cowlB = cuts[0][0], rearB = cuts[last][0];
  const roofY = C(cab.roof);

  const arch = (z) => {
    for (const c of axles) {
      const d = Math.abs(z - c);
      if (d <= R) return wr + R * Math.pow(Math.max(0, 1 - Math.pow(d / R, archN)), 1 / archN);
      if (d < R + ramp) return wr - ((d - R) / ramp) * (wr - sill(z));
    }
    return 0;
  };

  /* ---------- cross-section ---------- */
  const ti = S.ti ?? 0.07, drop = S.shoulderDrop ?? 0.065, ch = S.creaseH ?? 0.16;
  const ci = S.creaseIn ?? 0.014, si = S.sillIn ?? 0.062, mh = S.maxAt ?? 0.55;

  function keys(z) {
    const W = width(z), T = top(z), s = sill(z), a = arch(z);
    let y1 = T - drop, y2 = s + (T - s) * mh, y3 = s + ch, y4 = s;
    if (a > 0) {
      y4 = Math.max(y4, a);
      y3 = Math.max(y3, a + 0.016);
      y2 = Math.max(y2, a + 0.034);
      y1 = Math.max(y1, a + 0.05);
      y1 = Math.min(y1, T - 0.012);
      y2 = Math.min(y2, y1 - 0.01);
      y3 = Math.min(y3, y2 - 0.006);
      y4 = Math.min(y4, y3 - 0.006);
    }
    return [[W - ti, T], [W - ti * 0.34, y1], [W, y2], [W - ci, y3], [W - si, y4]];
  }

  function panel(k, from, to, s) {
    const i = Math.min(to - 1, Math.max(from, Math.floor(s))), t = s - i;
    const get = (j) => {
      if (j < from) return [2 * k[from][0] - k[from + 1][0], 2 * k[from][1] - k[from + 1][1]];
      if (j > to) return [2 * k[to][0] - k[to - 1][0], 2 * k[to][1] - k[to - 1][1]];
      return k[j];
    };
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    return [catmull(p0[0], p1[0], p2[0], p3[0], t), catmull(p0[1], p1[1], p2[1], p3[1], t)];
  }

  // right-hand flank; k runs 0 (top edge) .. 4 (sill)
  function side(z, k) {
    const [from, to] = k <= 1 ? [0, 1] : k <= 3 ? [1, 3] : [3, 4];
    const [x, y] = panel(keys(z), from, to, k);
    return [x, y, z];
  }

  // hood / deck section, a runs 0 (centre line) .. 1 (top edge of the flank)
  function topPt(z, a) {
    const W = width(z) - ti, T = top(z), c = hoodY(z);
    const cr = S.hoodCrown ?? 0.01, fb = S.fender ?? 0.012;
    const xs = [0, 0.5, 0.83, 1], ys = [c, mix(c, T, 0.3) + cr, T + fb, T];
    let i = 0;
    while (i < 2 && a > xs[i + 1]) i++;
    const slope = (j) => (j === 0 ? 0 : j === 3 ? (ys[3] - ys[2]) / (xs[3] - xs[2]) : (ys[j + 1] - ys[j - 1]) / (xs[j + 1] - xs[j - 1]));
    const h = xs[i + 1] - xs[i], t = (a - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    const y = (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * slope(i + 1);
    return [a * W, y, z];
  }

  const flankOut = (p) => [p[0], p[1] - 0.7, 0];

  function stations(z0, z1) {
    const set = linspace(z0, z1, Math.ceil((z1 - z0) / 0.1));
    for (const c of axles) {
      for (let i = 0; i <= 16; i++) set.push(c - R * Math.cos((i / 16) * Math.PI));
      set.push(c - R - ramp, c + R + ramp);
    }
    set.push(z0 + 0.02, z0 + 0.055, z1 - 0.02, z1 - 0.055);
    return set.filter((z) => z >= z0 && z <= z1).sort((a, b) => a - b).filter((z, i, all) => i === 0 || z - all[i - 1] > 0.007);
  }

  const bodyGeo = S.bodyAccent ? out.accent : out.paint;
  const upperGeo = S.upperAccent ? out.accent : out.paint;
  const roofGeo = S.roofAccent || S.upperAccent ? out.accent : out.paint;
  const zs = stations(zN, zT);
  const flankPick = (geo, mat) => () => [geo, mat];

  /* ---------- flanks ---------- */
  surface(side, zs, [0, 0.5, 1], flankPick(bodyGeo), flankOut, { both: true });
  surface(side, zs, linspace(1, 3, 10), flankPick(bodyGeo), flankOut, { both: true });
  const sillTarget = S.paintSill ? [bodyGeo] : [out.trim, S.sillMat ?? MAT.matte];
  surface(side, zs, linspace(3, 4, 3), () => sillTarget, flankOut, { both: true });

  /* ---------- wheel wells and floor ---------- */
  const inner = S.trackX - S.tyreW / 2 - 0.07;
  for (const s of [1, -1]) {
    let prev = null;
    for (const z of zs) {
      const e = side(z, 4), floor = sill(z) + 0.01, a = arch(z);
      const roofOfWell = Math.max(e[1], floor);
      const pts = [[e[0], e[1]], [inner, roofOfWell], [inner, floor], [0, floor]];
      const nrm = [[0, -1, 0], [a > 0 ? 1 : 0, a > 0 ? 0 : -1, 0], [0, -1, 0], [0, -1, 0]];
      const ids = pts.map(([x, y], j) => out.trim.v(x * s, y, z, nrm[j][0] * s, nrm[j][1], nrm[j][2], MAT.under));
      if (prev) for (let j = 0; j < 3; j++) out.trim.quad(prev[j], prev[j + 1], ids[j + 1], ids[j]);
      prev = ids;
    }
  }

  /* ---------- hood, ledge and deck ---------- */
  const bowCowl = cab.bowCowl ?? 0.2, bowF = cab.bowF ?? 0.1, bowRB = cab.bowRB ?? 0.08, bowR = cab.bowR ?? 0.07;
  const hoodEnd = (a) => cowlB - bowCowl * (1 - a * a);
  const hoodFn = (v, a) => topPt(mix(zN, hoodEnd(a), v), a);
  const upOut = () => [0, 1, 0];
  const aSamples = [0, 0.12, 0.25, 0.38, 0.5, 0.6, 0.7, 0.77, 0.83, 0.89, 0.95, 1];
  const nHood = Math.max(3, Math.ceil((cowlB - zN) / 0.12));
  const hoodV = [...new Set([0, 0.015, 0.04, ...linspace(0.04, 1, nHood)])].sort((a, b) => a - b);
  surface(hoodFn, hoodV, aSamples, flankPick(S.hoodAccent ? out.accent : bodyGeo), upOut, { both: true });

  const ledge = cab.ledge ?? 0.025;
  const xBase = (z) => width(z) - ti - ledge;
  const ledgeFn = (z, t) => topPt(z, mix(Math.max(0, (xBase(z) - 0.012) / (width(z) - ti)), 1, t));
  surface(ledgeFn, linspace(cowlB - 0.06, rearB + 0.03, Math.ceil((rearB - cowlB) / 0.22)), [0, 0.5, 1], flankPick(bodyGeo), upOut, { both: true });

  const deckEnd = S.bed ? Z(S.bed.from) : zT;
  const deckStart = (a) => rearB + bowRB * (1 - a * a);
  const deckFn = (v, a) => topPt(mix(Math.min(deckEnd, deckStart(a)), deckEnd, v), a);
  if (deckEnd - rearB > 0.02) {
    surface(deckFn, linspace(0, 1, Math.max(2, Math.ceil((deckEnd - rearB) / 0.14))), aSamples, flankPick(bodyGeo), upOut, { both: true });
  }

  /* ---------- greenhouse ---------- */
  const tumble = cab.tumble ?? 0.19, rr = cab.rr ?? 0.07, crown = cab.crown ?? 0.045, s0 = 0.9;
  const xRoof = (z) => xBase(z) - tumble;

  // side of the greenhouse: u counts the pillar cuts, s runs belt (0) .. roof edge (1)
  function gs(u, s) {
    const i = Math.min(last - 1, Math.max(0, Math.floor(u))), f = u - i;
    const zb = mix(cuts[i][0], cuts[i + 1][0], f), zr = mix(cuts[i][1], cuts[i + 1][1], f);
    const yb = top(zb) - 0.012, yr = roofY(zr), xb = xBase(zb), xr = xRoof(zr);
    let x, y;
    if (s <= s0) {
      const q = s / s0;
      x = mix(xb, xr + rr, q) + 0.012 * Math.sin(Math.PI * q);
      y = mix(yb, yr - rr, q);
    } else {
      const q = ((s - s0) / (1 - s0)) * (Math.PI / 2);
      x = xr + rr * Math.cos(q);
      y = yr - rr + rr * Math.sin(q);
    }
    // pillars stay straight in side view; the roof radius only rounds them across the car
    return [x, y, mix(zb, zr, clamp01((y - yb) / (yr - yb)))];
  }
  const sideOut = (p) => [p[0], (p[1] - 1) * 0.3, 0];

  const segs = cab.segs.map((g) => (typeof g === 'string' ? { t: g } : g));
  const lo = cab.lo ?? 0.035, hi = cab.hi ?? 0.83;
  const segRange = segs.map((g, i) => {
    if (!g.y) return [g.lo ?? lo, g.hi ?? hi];
    const p0 = gs(i + 0.5, 0), p1 = gs(i + 0.5, s0);
    return g.y.map((y) => clamp01((y - p0[1]) / (p1[1] - p0[1])) * s0);
  });
  // a pillar between two windows is exactly as tall as they are
  segs.forEach((g, i) => {
    if (g.t !== 'B') return;
    const near = [i - 1, i + 1].filter((j) => segs[j] && 'wW'.includes(segs[j].t));
    if (near.length) segRange[i] = [Math.min(...near.map((j) => segRange[j][0])), Math.min(...near.map((j) => segRange[j][1]))];
  });
  const marks = [0, s0, 0.925, 0.955, 0.98, 1];
  segRange.forEach((r, i) => { if ('wWB'.includes(segs[i].t)) marks.push(...r); });
  marks.sort((a, b) => a - b);
  const ss = [];
  for (let i = 0; i < marks.length - 1; i++) {
    if (marks[i + 1] - marks[i] < 1e-4) continue;
    const n = Math.max(1, Math.ceil((marks[i + 1] - marks[i]) / 0.12));
    for (let j = 0; j < n; j++) ss.push(mix(marks[i], marks[i + 1], j / n));
  }
  ss.push(1);

  const frameMat = cab.chrome ? MAT.chrome : MAT.gloss;
  segs.forEach((g, i) => {
    const len = Math.max(Math.abs(cuts[i + 1][0] - cuts[i][0]), Math.abs(cuts[i + 1][1] - cuts[i][1]));
    const us = linspace(i, i + 1, Math.max(2, Math.min(14, Math.ceil(len / 0.14))));
    const [a, b] = segRange[i];
    const win = g.t === 'w' || g.t === 'W';
    const solid = (j) => {
      const s = (ss[j] + ss[j + 1]) / 2;
      return !(win && s > a && s < b);
    };
    surface(gs, us, ss, (iu, j) => {
      const s = (ss[j] + ss[j + 1]) / 2;
      if (win && s > a && s < b) return [out.glass, g.t === 'W' ? PRIVACY : GLASS];
      // windows placed by height sit in a painted wall; others carry black trim down to the belt
      const wall = g.y || (g.t === 'B' && segs[i + 1]?.y);
      if (g.t === 'B' && s < b && (s > a || !wall)) return [out.trim, MAT.gloss];
      if (win && s < a && !wall) return [out.trim, MAT.gloss];
      return [upperGeo, undefined];
    }, sideOut, { both: true });
    // lining seen through the windows on the far side
    surface(gs, us, ss, (iu, j) => (solid(j) ? [out.trim, MAT.headliner] : null), sideOut, { both: true, offset: 0.028, flip: true });
  });

  // window surrounds with rounded corners
  const nrmAt = (fn, u, v, outHint, [u0, u1], [v0, v1]) => {
    const e = 0.002;
    const p = fn(u, v);
    const a = fn(Math.min(u1, u + e), v), b = fn(Math.max(u0, u - e), v), c = fn(u, Math.min(v1, v + e)), d = fn(u, Math.max(v0, v - e));
    const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
    let n = norm(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    const o = outHint(p);
    if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = [-n[0], -n[1], -n[2]];
    return n;
  };
  const gsN = (u, s) => nrmAt(gs, u, s, sideOut, [Math.floor(Math.min(u, last - 1e-6)), Math.floor(Math.min(u, last - 1e-6)) + 1], [0, 1]);
  const speed = (u, s, du, ds) => {
    const p = gs(u, s), q = gs(u + du, s + ds);
    return Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / Math.hypot(du, ds);
  };

  segs.forEach((g, i) => {
    if (g.t !== 'w' && g.t !== 'W') return;
    const [a, b] = segRange[i];
    const rad = g.round ?? cab.round ?? 0.06;
    const u0 = i + 1e-4, u1 = i + 1 - 1e-4;
    const corner = (cu, cs, iu, is) => {
      const du = Math.min(0.45, rad / speed(cu, cs, iu * 0.02, 0)), ds = Math.min((b - a) * 0.45, rad / speed(cu, cs, 0, is * 0.02));
      return { cu, cs, du: du * iu, ds: ds * is };
    };
    const c = [corner(u0, a, 1, 1), corner(u1, a, -1, 1), corner(u1, b, -1, -1), corner(u0, b, 1, -1)];
    const arcPts = (k, fromU) => linspace(0, 1, 6).map((t) => {
      const { cu, cs, du, ds } = c[k];
      // quadratic bend through the sharp corner
      const p0 = fromU ? [cu + du, cs] : [cu, cs + ds], p2 = fromU ? [cu, cs + ds] : [cu + du, cs];
      return [mix(mix(p0[0], cu, t), mix(cu, p2[0], t), t), mix(mix(p0[1], cs, t), mix(cs, p2[1], t), t)];
    });
    const lineTo = (p, q) => {
      const n = Math.max(1, Math.ceil(Math.hypot(...[0, 1, 2].map((k) => gs(q[0], q[1])[k] - gs(p[0], p[1])[k])) / 0.12));
      return linspace(0, 1, n).slice(1).map((t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)]);
    };
    const arcs = [arcPts(0, false), arcPts(1, true), arcPts(2, false), arcPts(3, true)];
    const path = [];
    for (let k = 0; k < 4; k++) {
      path.push(...(k ? lineTo(path[path.length - 1], arcs[k][0]) : [arcs[0][0]]), ...arcs[k].slice(1));
    }
    path.push(...lineTo(path[path.length - 1], arcs[0][0]));
    for (const s of [1, -1]) {
      const pts = [], nrm = [];
      for (const [u, v] of path) {
        const p = gs(u, v), n = gsN(u, v);
        pts.push([p[0] * s, p[1], p[2]]); nrm.push([n[0] * s, n[1], n[2]]);
      }
      ribbon(out.trim, frameMat, pts, nrm, cab.frame ?? 0.024, 0.005);
      // fill the sliver between the sharp corner and the bend
      arcs.forEach((arc, k) => {
        const geo = g.y ? upperGeo : out.trim;
        const at = (u, v) => {
          const p = gs(u, v), n = gsN(u, v);
          return geo.v((p[0] + n[0] * 0.003) * s, p[1] + n[1] * 0.003, p[2] + n[2] * 0.003, n[0] * s, n[1], n[2], g.y ? undefined : MAT.gloss);
        };
        const apex = at(c[k].cu, c[k].cs);
        let prev = at(...arc[0]);
        for (let j = 1; j < arc.length; j++) { const cur = at(...arc[j]); geo.tri(apex, prev, cur); prev = cur; }
      });
    }
  });

  // windshield and rear window span the two sides
  const endPane = (which) => (a, s) => {
    const front = which < 0;
    const e = gs(front ? 0 : last, s);
    const k = 1 - a * a;
    const bow = front ? -mix(bowCowl, bowF, s) : mix(bowRB, bowR, s);
    const lift = mix(cab.cowlCrown ?? 0.012, crown, smooth(s));
    return [a * e[0], e[1] + lift * k, e[2] + bow * k];
  };
  const ws = endPane(-1), rw = endPane(1);
  const wsOut = () => [0, 0.7, -1], rwOut = () => [0, 0.7, 1];

  const paneLength = (fn) => {
    let len = 0;
    for (let i = 0; i < 12; i++) {
      const p = fn(0, i / 12), q = fn(0, (i + 1) / 12);
      len += Math.hypot(q[1] - p[1], q[2] - p[2]);
    }
    return len;
  };

  function endWindow(fn, hint, spec, isFront) {
    const len = paneLength(fn), half = fn(1, 0.5)[0];
    const fa = (spec.frit ?? 0.04) / half, fsb = (spec.frit ?? 0.04) / len;
    const aw = spec.aw ?? 1 - fa, sb = spec.s0 ?? fsb, st = spec.s1 ?? 1 - fsb;
    const am = [-1, -aw - fa, -aw, aw, aw + fa, 1].map((v) => Math.max(-1, Math.min(1, v)));
    const sm = [0, sb - fsb, sb, st, st + fsb, 0.9, 0.95, 1].map(clamp01).sort((x, y) => x - y);
    const fill = (marks, step) => {
      const res = [];
      for (let i = 0; i < marks.length - 1; i++) {
        if (marks[i + 1] - marks[i] < 1e-4) continue;
        const n = Math.max(1, Math.ceil((marks[i + 1] - marks[i]) / step));
        for (let j = 0; j < n; j++) res.push(mix(marks[i], marks[i + 1], j / n));
      }
      res.push(marks[marks.length - 1]);
      return res;
    };
    const as = fill(am, 0.11), vs = fill(sm, 0.1);
    const kind = (i, j) => {
      const a = Math.abs((as[i] + as[i + 1]) / 2), s = (vs[j] + vs[j + 1]) / 2;
      if (a < aw && s > sb && s < st && !spec.solid) return 0;
      if (a < aw + fa && s > sb - fsb && s < st + fsb && !spec.solid) return 1;
      return 2;
    };
    surface(fn, as, vs, (i, j) => {
      const k = kind(i, j);
      return k === 0 ? [out.glass, spec.privacy ? PRIVACY : GLASS] : k === 1 ? [out.trim, MAT.gloss] : [upperGeo, undefined];
    }, hint);
    surface(fn, as, vs, (i, j) => (kind(i, j) === 2 ? [out.trim, MAT.headliner] : null), hint, { offset: 0.028, flip: true });
    // rubber seal around the whole pane
    if (!spec.solid) {
      const m = 14, path = [];
      for (let i = 0; i <= m; i++) path.push([mix(-aw, aw, i / m), sb]);
      for (let i = 1; i <= 8; i++) path.push([aw, mix(sb, st, i / 8)]);
      for (let i = 1; i <= m; i++) path.push([mix(aw, -aw, i / m), st]);
      for (let i = 1; i <= 8; i++) path.push([-aw, mix(st, sb, i / 8)]);
      const pts = path.map(([a, s]) => fn(a, s)), nrm = path.map(([a, s]) => nrmAt(fn, a, s, hint, [-1, 1], [0, 1]));
      ribbon(out.trim, MAT.rubber, pts, nrm, 0.022, 0.004);
    }
    if (isFront) {
      // wipers resting at the foot of the windshield
      for (const [from, to] of [[[0.04, 0.035], [0.72, 0.1]], [[-0.66, 0.035], [0.02, 0.12]]]) {
        const pts = linspace(0, 1, 8).map((t) => {
          const a = mix(from[0], to[0], t), s = mix(from[1], to[1], t) + sb;
          const p = fn(a, s), n = nrmAt(fn, a, s, hint, [-1, 1], [0, 1]);
          return [p[0] + n[0] * 0.022, p[1] + n[1] * 0.022, p[2] + n[2] * 0.022];
        });
        ribbon(out.trim, MAT.matte, pts, pts.map(() => [0, 0.75, -0.66]), 0.028, 0);
      }
    }
  }
  endWindow(ws, wsOut, cab.front ?? {}, true);
  endWindow(rw, rwOut, cab.rear ?? {}, false);

  /* cowl panel between hood and windshield */
  surface((a, t) => {
    const lower = topPt(hoodEnd(Math.abs(a)) - 0.06, Math.abs(a) * ((xBase(cowlB) + 0.01) / (width(cowlB) - ti)));
    const upper = ws(a, 0.015);
    return [mix(a < 0 ? -lower[0] : lower[0], upper[0], t), mix(lower[1] + 0.006, upper[1] + 0.006, t), mix(lower[2], upper[2], t)];
  }, linspace(-1, 1, 24), [0, 0.5, 1], () => [out.trim, MAT.matte], upOut);

  /* ---------- roof ---------- */
  const zr0 = cuts[0][1], zr1 = cuts[last][1];
  function roof(a, v) {
    const z = mix(zr0, zr1, v), k = 1 - a * a;
    return [a * xRoof(z), roofY(z) + crown * k, z + mix(-bowF, bowR, v) * k];
  }
  const roofA = [-1, -0.95, -0.86, -0.72, -0.55, -0.37, -0.18, 0, 0.18, 0.37, 0.55, 0.72, 0.86, 0.95, 1];
  const roofV = linspace(0, 1, Math.max(8, Math.ceil((zr1 - zr0) / 0.16)));
  surface(roof, roofA, roofV, () => [roofGeo, undefined], upOut);
  surface(roof, roofA, roofV, () => [out.trim, MAT.headliner], upOut, { offset: 0.03, flip: true });

  /* ---------- nose and tail ---------- */
  const topNormal = (z, a) => nrmAt((u, v) => topPt(u, v), z, a, upOut, [zN, zT], [0, 1]);
  const sideNormal = (z, k) => nrmAt(side, z, k, flankOut, [zN, zT], k <= 1 ? [0, 1] : k <= 3 ? [1, 3] : [3, 4]);

  function outline(z) {
    const pts = [], nrm = [];
    for (let i = 0; i <= 12; i++) { const a = i / 12; pts.push(topPt(z, a)); nrm.push(topNormal(z, a)); }
    for (let i = 1; i <= 24; i++) { const k = i / 6; pts.push(side(z, k)); nrm.push(sideNormal(z, k)); }
    const low = pts[pts.length - 1];
    for (let i = 1; i <= 6; i++) { pts.push([low[0] * (1 - i / 6), low[1], z]); nrm.push([0, -1, 0]); }
    return { pts, nrm };
  }

  function makeFace(dir, spec) {
    const z0 = dir < 0 ? zN : zT;
    const depth = curve(spec.depth);
    const rc = spec.rc ?? 0.25;
    const h = (r) => (r >= rc ? 1 : Math.sqrt(Math.max(0, 1 - (1 - r / rc) ** 2)));
    const { pts, nrm } = outline(z0);
    const cy = (pts[0][1] + pts[pts.length - 1][1]) / 2;

    const rings = [...linspace(0, 1, 7).map((t) => rc * (1 - Math.cos((t * Math.PI) / 2))), ...linspace(rc, 1, 7).slice(1)];
    const n = pts.length;
    const P = rings.map((r) => pts.map((p) => {
      const x = p[0] * (1 - r), y = cy + (p[1] - cy) * (1 - r);
      return [x, y, z0 + dir * depth(y) * h(r)];
    }));
    for (const s of [1, -1]) {
      const ids = P.map((ring, k) => ring.map((p, i) => {
        let nn;
        if (k === 0) nn = norm(nrm[i][0], nrm[i][1], dir * 0.25);
        else {
          const a = P[k][Math.max(0, i - 1)], b = P[k][Math.min(n - 1, i + 1)];
          const c = P[Math.max(0, k - 1)][i], d = P[Math.min(P.length - 1, k + 1)][i];
          const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
          nn = norm(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
          if (nn[2] * dir < 0) nn = [-nn[0], -nn[1], -nn[2]];
          if (!Number.isFinite(nn[0]) || Math.hypot(...nn) < 0.5 || k === P.length - 1) nn = [0, 0, dir];
          if (i === 0 || i === n - 1) nn = norm(0, nn[1], nn[2]);
        }
        const geo = spec.accent ? out.accent : bodyGeo;
        return geo.v(p[0] * s, p[1], p[2], nn[0] * s, nn[1], nn[2]);
      }));
      const geo = spec.accent ? out.accent : bodyGeo;
      for (let k = 0; k < rings.length - 1; k++) {
        for (let i = 0; i < n - 1; i++) geo.quad(ids[k][i], ids[k][i + 1], ids[k + 1][i + 1], ids[k + 1][i]);
      }
    }

    // depth of the face at any point inside the outline
    const at = (x, y) => {
      const px = Math.abs(x), dx = px, dy = y - cy;
      let r = 1;
      if (Math.hypot(dx, dy) > 1e-5) {
        let t = Infinity;
        for (let i = 0; i < n - 1; i++) {
          const ax = pts[i][0], ay = pts[i][1] - cy, ex = pts[i + 1][0] - ax, ey = pts[i + 1][1] - cy - ay;
          const den = dx * ey - dy * ex;
          if (Math.abs(den) < 1e-9) continue;
          const tt = (ax * ey - ay * ex) / den, uu = (ax * dy - ay * dx) / den;
          if (tt > 0 && uu >= -1e-6 && uu <= 1 + 1e-6 && tt < t) t = tt;
        }
        r = Number.isFinite(t) ? 1 - 1 / t : 0;
      }
      return z0 + dir * depth(y) * h(clamp01(r));
    };
    // x of the body corner at height y, where the face meets the flank
    const edge = (y) => {
      const sec = Array.from({ length: 25 }, (_, i) => side(z0, i / 6));
      if (y >= sec[0][1]) return sec[0][0];
      for (let i = 0; i < 24; i++) {
        if (sec[i + 1][1] <= y) return mix(sec[i][0], sec[i + 1][0], clamp01((sec[i][1] - y) / (sec[i][1] - sec[i + 1][1] || 1)));
      }
      return sec[24][0];
    };
    return { at, edge, dir, z0, outline: pts };
  }

  const nose = makeFace(-1, S.frontFace);
  const tail = makeFace(1, S.rearFace);

  /* ---------- helpers that lay things onto the surfaces ---------- */
  const faceNormal = (f, x, y) => {
    const e = 0.006;
    const fx = (f.at(x + e, y) - f.at(x - e, y)) / (2 * e), fy = (f.at(x, y + e) - f.at(x, y - e)) / (2 * e);
    return norm(-fx * f.dir, -fy * f.dir, f.dir);
  };

  // patch between two edge curves bottom(x), top(x) on the nose or tail
  function facePatch(f, x0, x1, bottom, topEdge, geo, mat, offset = 0.006, nx = 0, ny = 6) {
    const bf = typeof bottom === 'function' ? bottom : () => bottom;
    const tf = typeof topEdge === 'function' ? topEdge : () => topEdge;
    nx = nx || Math.max(2, Math.ceil(Math.abs(x1 - x0) / 0.04));
    const ids = [];
    for (let i = 0; i <= nx; i++) {
      const x = mix(x0, x1, i / nx), b = bf(x), t = tf(x);
      for (let j = 0; j <= ny; j++) {
        const y = mix(b, t, j / ny), z = f.at(x, y), n = faceNormal(f, x, y);
        ids.push(geo.v(x + n[0] * offset, y + n[1] * offset, z + n[2] * offset, n[0], n[1], n[2], mat));
      }
    }
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const a = i * (ny + 1) + j;
        geo.quad(ids[a], ids[a + 1], ids[a + ny + 2], ids[a + ny + 1]);
      }
    }
  }

  // patch listed by height: x runs from xa(y) to xb(y), mirrored to both sides
  function faceColumn(f, y0, y1, xa, xb, geo, mat, offset = 0.006, ny = 10, nx = 6) {
    for (const s of [1, -1]) {
      const ids = [];
      for (let j = 0; j <= ny; j++) {
        const y = mix(y0, y1, j / ny), a = xa(y), b = xb(y);
        for (let i = 0; i <= nx; i++) {
          const x = mix(a, b, i / nx) * s, z = f.at(x, y), n = faceNormal(f, x * 0.995, y);
          ids.push(geo.v(x + n[0] * offset, y + n[1] * offset, z + n[2] * offset, n[0], n[1], n[2], mat));
        }
      }
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const a = j * (nx + 1) + i;
          geo.quad(ids[a], ids[a + 1], ids[a + nx + 2], ids[a + nx + 1]);
        }
      }
    }
  }

  // thin strip along [[x, y], ...] on the nose or tail
  function faceLine(f, points, w, mat, offset = 0.008, geo = out.trim) {
    const path = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.035));
      for (let j = 1; j <= n; j++) path.push([mix(ax, bx, j / n), mix(ay, by, j / n)]);
    }
    const pts = [], nrm = [];
    for (const [x, y] of path) { pts.push([x, y, f.at(x, y)]); nrm.push(faceNormal(f, x, y)); }
    ribbon(geo, mat, pts, nrm, w, offset);
  }

  // elliptic cap, domed by "bulge"
  function faceDisc(f, cx, cy, rx, ry, geo, mat, offset = 0.008, bulge = 0, seg = 20) {
    const rings = bulge ? 4 : 1;
    let prev = null;
    for (let k = rings; k >= 0; k--) {
      const t = k / rings, ring = [];
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2, x = cx + Math.cos(a) * rx * t, y = cy + Math.sin(a) * ry * t;
        const base = faceNormal(f, x, y);
        const lift = offset + bulge * (1 - t * t);
        const n = bulge ? norm(base[0] + (Math.cos(a) * t * bulge * 2) / rx, base[1] + (Math.sin(a) * t * bulge * 2) / ry, base[2]) : base;
        ring.push(geo.v(x + base[0] * lift, y + base[1] * lift, f.at(x, y) + base[2] * lift, n[0], n[1], n[2], mat));
        if (k === 0) break;
      }
      if (prev) {
        for (let i = 0; i < seg; i++) {
          if (ring.length === 1) geo.tri(prev[i], prev[(i + 1) % seg], ring[0]);
          else geo.quad(prev[i], prev[(i + 1) % seg], ring[(i + 1) % seg], ring[i]);
        }
      }
      prev = ring;
    }
  }

  const sectionCache = new Map();
  const section = (z) => {
    const key = Math.round(z * 2000);
    let p = sectionCache.get(key);
    if (!p) sectionCache.set(key, (p = Array.from({ length: 41 }, (_, i) => side(z, i / 10))));
    return p;
  };
  function sideX(z, y) {
    const p = section(z);
    if (y >= p[0][1]) return p[0][0];
    for (let i = 0; i < 40; i++) {
      if (p[i + 1][1] <= y) return mix(p[i][0], p[i + 1][0], clamp01((p[i][1] - y) / (p[i][1] - p[i + 1][1] || 1)));
    }
    return p[40][0];
  }
  const sideN = (z, y) => {
    const e = 0.008;
    const fy = (sideX(z, y + e) - sideX(z, y - e)) / (2 * e), fz = (sideX(z + e, y) - sideX(z - e, y)) / (2 * e);
    return norm(1, clampSlope(-fy), clampSlope(-fz));
  };
  const clampSlope = (v) => Math.max(-1.5, Math.min(1.5, v));

  // patch on both flanks (or one: only = 1 right, -1 left); d range, edges as y(d)
  function sidePatch(d0, d1, bottom, topEdge, geo, mat, offset = 0.006, { nz = 0, ny = 5, only = 0 } = {}) {
    const bf = typeof bottom === 'function' ? bottom : () => bottom;
    const tf = typeof topEdge === 'function' ? topEdge : () => topEdge;
    nz = nz || Math.max(2, Math.ceil(Math.abs(d1 - d0) / 0.05));
    for (const s of only ? [only] : [1, -1]) {
      const ids = [];
      for (let i = 0; i <= nz; i++) {
        const d = mix(d0, d1, i / nz), z = Z(d), b = bf(d), t = tf(d);
        for (let j = 0; j <= ny; j++) {
          const y = mix(b, t, j / ny), n = sideN(z, y);
          ids.push(geo.v((sideX(z, y) + n[0] * offset) * s, y + n[1] * offset, z + n[2] * offset, n[0] * s, n[1], n[2], mat));
        }
      }
      for (let i = 0; i < nz; i++) {
        for (let j = 0; j < ny; j++) {
          const a = i * (ny + 1) + j;
          geo.quad(ids[a], ids[a + 1], ids[a + ny + 2], ids[a + ny + 1]);
        }
      }
    }
  }

  // strip along [[d, y], ...] on the flanks; it rides over the wheel arches
  function sideLine(points, w, mat, offset = 0.004, { only = 0, geo = out.trim, overArch = true } = {}) {
    const path = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [ad, ay] = points[i - 1], [bd, by] = points[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bd - ad, by - ay) / 0.045));
      for (let j = 1; j <= n; j++) path.push([mix(ad, bd, j / n), mix(ay, by, j / n)]);
    }
    for (const s of only ? [only] : [1, -1]) {
      const pts = [], nrm = [];
      for (const [d, y] of path) {
        const z = Z(d), a = overArch ? arch(z) : 0;
        const yy = a ? Math.max(y, a + 0.035) : y;
        const n = sideN(z, yy);
        pts.push([sideX(z, yy) * s, yy, z]); nrm.push([n[0] * s, n[1], n[2]]);
      }
      ribbon(geo, mat, pts, nrm, w, offset);
    }
  }

  // thin strip across the hood / deck: points [[d, a], ...], a = lateral fraction
  function topLine(points, w, mat, offset = 0.004, geo = out.trim) {
    const path = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [ad, aa] = points[i - 1], [bd, ba] = points[i];
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(bd - ad), Math.abs(ba - aa)) / 0.05));
      for (let j = 1; j <= n; j++) path.push([mix(ad, bd, j / n), mix(aa, ba, j / n)]);
    }
    for (const s of [1, -1]) {
      const pts = [], nrm = [];
      for (const [d, a] of path) {
        const z = Z(d), p = topPt(z, a), n = topNormal(z, a);
        pts.push([p[0] * s, p[1], p[2]]); nrm.push([n[0] * s, n[1], n[2]]);
      }
      ribbon(geo, mat, pts, nrm, w, offset);
    }
  }

  // black cladding or painted lip following each wheel arch
  function archTrim(mat, wide, flare, geo = out.trim) {
    for (const c of axles) {
      for (const s of [1, -1]) {
        let prev = null;
        for (let i = -2; i <= 30; i++) {
          const t = (Math.max(0, Math.min(28, i)) / 28) * Math.PI;
          const cs = Math.cos(t), sn = Math.sin(t);
          const px = Math.sign(cs) * Math.pow(Math.abs(cs), 2 / archN), py = Math.pow(Math.abs(sn), 2 / archN);
          const ring = [R - 0.008, R + wide * 0.45, R + wide].map((rad) => {
            let z = c - rad * px, y = wr + rad * py;
            if (i < 0 || i > 28) y = Math.min(y, sill(z) + 0.02 + (i === -1 || i === 29 ? 0.04 : 0));
            const limit = top(z) - 0.03;
            y = Math.min(y, limit);
            return { z, y, x: sideX(z, y) };
          });
          const [a, m, b] = ring;
          const xo = Math.max(a.x, m.x, b.x) + flare;
          const profile = [
            [a.x - 0.09, a.y, a.z, -1], [xo, a.y, a.z, 0], [xo + 0.006, m.y, m.z, 0], [b.x + flare * 0.55, b.y, b.z, 0], [b.x - 0.004, b.y + 0.006, b.z, 0],
          ];
          const radial = norm(0, py, -px);
          const nrm = [[0, -radial[1], -radial[2]], norm(0.8, -radial[1] * 0.6, -radial[2] * 0.6), [1, 0, 0], norm(0.7, radial[1] * 0.7, radial[2] * 0.7), radial];
          const ids = profile.map(([x, y, z], j) => geo.v(x * s, y, z, nrm[j][0] * s, nrm[j][1], nrm[j][2], mat));
          if (prev) for (let j = 0; j < ids.length - 1; j++) geo.quad(prev[j], prev[j + 1], ids[j + 1], ids[j]);
          prev = ids;
        }
      }
    }
  }

  // half-width of the greenhouse at distance d and height y
  const gsX = (d, y) => {
    const z = Z(d), belt = top(z), t = clamp01((y - belt) / (roofY(z) - rr - belt));
    return xBase(z) - (tumble - rr) * t;
  };

  return {
    gsX, S, out, L, Z, top, sill, hoodY, width, roofY, xBase, xRoof, side, topPt, gs, ws, rw, roof, arch,
    axles, cowlB, rearB, cuts, crown, zN, zT, nose, tail, bodyGeo, roofGeo, upperGeo, keys,
    facePatch, faceColumn, faceLine, faceDisc, faceNormal, sidePatch, sideLine, topLine, archTrim, sideX, sideN, topNormal,
  };
}
