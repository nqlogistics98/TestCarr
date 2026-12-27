// The walls of the built-in desert canyon close to the road: level beds of red sandstone, the hard ones
// standing as upright faces split into blocks, the soft ones crumbling into benches and slopes between
// them, with fallen stone at every foot. The terrain gives the broad shape (the face is built in front of
// it, from the drawn ground); the foot, the benches and the rim are strewn with photo-scanned rock.
import * as THREE from 'three';
import { rockSkin, rockGrid, beds, joints, blockRandom } from './rock.js';
import { fbm, noise, hash, smooth, lerp, rng } from './places/terrain.js';

// one column of beds for the whole canyon, so that they run level from one stretch and one side to the next
const column = beds(311, 70, { thin: 1.1, thick: 7.5 });
const BEDS = (() => {
  const list = [];
  for (let y = -6; y < 70;) {
    const b = column(y + 0.001);
    const top = y + b.t * (1 - b.f) + 0.001;
    list.push({ y, top, hard: b.hard > 0.4 });
    y = top + 0.001;
  }
  // neighbouring hard beds make one tall face: each knows where its face starts and ends
  for (let i = 0; i < list.length; i++) {
    let a = i, z = i;
    while (list[i].hard && a > 0 && list[a - 1].hard) a--;
    while (list[i].hard && z < list.length - 1 && list[z + 1].hard) z++;
    Object.assign(list[i], { run: a, foot: list[a].y, lip: list[z].top });
  }
  return list;
})();
const HARD = ['#a45a3a', '#b26a46', '#964e36', '#be7c56', '#a66040', '#c49872', '#8a4a34'].map((c) => new THREE.Color(c));
const SOFT = ['#804c3c', '#8c5a44', '#98705a', '#724234'].map((c) => new THREE.Color(c));
const VARNISH = new THREE.Color('#44261e'), BUFF = new THREE.Color('#c79a70');

let material = null;
export function canyonMaterial() {
  material ||= rockSkin(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, envMapIntensity: 0.8 }),
    { map: 'grey', tile: 8, fine: 2.1, relief: 1.35, hue: 0.2, strata: 0.45, bed: 0.8, streak: 0.34, cracks: 0.85, moss: 0.3, mossColor: '#a86e48', at: true, photo: 1 });
  return material;
}

// The wall's profile at s: how far from the centre line the ground first reaches each height.
const A0 = 10, DA = 1, NA = 56;
function profile(surfaceY, roadY, s, side) {
  const y = new Float32Array(NA);
  let high = -1e9;
  for (let i = 0; i < NA; i++) y[i] = high = Math.max(high, surfaceY(s, side * (A0 + i * DA)));
  const road = roadY(s);
  const at = (h) => {
    if (h <= y[0]) return A0;
    let lo = 0, hi = NA - 1;
    if (h >= y[hi]) return A0 + hi * DA;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (y[m] < h) lo = m; else hi = m; }
    return A0 + (lo + (h - y[lo]) / Math.max(1e-3, y[hi] - y[lo])) * DA;
  };
  const top = Math.min(y[46], road + 34);
  return { at, foot: road + 1.1, top, road };
}

// the narrow gullies that cut a canyon wall into buttresses, and the fans of debris at its foot
const gullyAt = (s, side) => smooth(0.66, 0.9, noise(s / 11 + side * 31, 0.5));
const talusAt = (s, side) => Math.max(0, 1.7 + 6.5 * fbm(s / 15 + side * 5, 2.7) + 2.2 * gullyAt(s, side));

// where the face stands at (s, y), and what it looks like there
function face(P, s, y, side, bed, J, gully = gullyAt(s, side), rise = 0.95) {
  const b = BEDS[bed];
  const jj = J[b.run % J.length](s + side * 37), q = blockRandom(jj.i, b.run, side);
  // never behind the drawn ground. It has level steps of its own, and a straight line between two rows of
  // the sheet would cut under them: so each row stands where the ground is a row's height lower.
  const behind = P.at(y - rise - 0.2) - 0.5;
  if (b.hard) {
    // buttresses and alcoves in plan, blocks between joints, and a few blocks gone
    const big = 3.4 * fbm(s / 29 + b.run * 0.41 + side * 7, y / 44, 3) + 1.7 * fbm(s / 9.5 + b.run * 0.9, y / 15 + side, 3);
    const block = (q - 0.42) * 1.5 - (blockRandom(jj.i, bed, side + 3) < 0.09 ? 1.2 : 0);
    const own = (hash(bed * 7.7 + side) - 0.5) * 0.9;
    const crack = 1 - smooth(0.06, 0.48, jj.edge + 0.22 * fbm(s * 1.3, y * 0.9, 2));
    const f = Math.min(1, Math.max(0, (y - b.y) / (b.top - b.y)));
    const lip = smooth(0.8, 1, f) * 0.45 + (1 - smooth(0, 0.12, f)) * 0.3; // rounded edges of each bed
    // (held back, or a buttress would hang far out over the bench below it)
    const out = Math.min(2.7, 1.3 + big + block + own - crack * 1.05 - lip - gully * 3.6 + 0.65 * fbm(s / 2.3, y / 1.7, 2) + 0.24 * fbm(s * 1.4, y * 2.1, 2));
    return { d: Math.min(behind, P.at(Math.max(b.foot, P.foot)) - out), crack: Math.max(crack, gully * 0.7), q };
  }
  // (well clear of the drawn ground: the slope between two rows of the sheet can bulge past a straight line)
  const out = Math.max(0.35, 0.8 + 1.6 * fbm(s / 4.5 + bed, y / 2.4 + side, 3) + 0.7 * fbm(s / 1.5, y / 1.0, 2) - gully * 1.2);
  return { d: behind - out, crack: 0, q };
}

function build({ s0, length, side, roadX, roadY, hillsAt, J }, profiles, rise) {
  const nu = profiles.length - 1;
  let lo = 1e9, hi = -1e9;
  for (const P of profiles) { lo = Math.min(lo, P.foot); hi = Math.max(hi, P.top); }
  if (hi - lo < 4) return null;
  // rows at level heights: two close together at every bed boundary, so that ledges are crisp
  const rows = [];
  BEDS.forEach((b, i) => {
    if (b.top < lo - 1 || b.y > hi + 1) return;
    const n = Math.max(1, Math.round((b.top - b.y) / rise));
    for (let k = 0; k <= n; k++) rows.push({ y: k === 0 ? b.y + 0.03 : k === n ? b.top - 0.03 : b.y + ((b.top - b.y) * k) / n, bed: i });
  });
  const nv = rows.length - 1;
  // what depends only on the distance along the road is worked out once a column
  const columns = profiles.map((P, i) => {
    const s = s0 + (i * length) / nu, gully = gullyAt(s, side);
    // (where the country fades into town or coast the face sinks back into the slope)
    const w = smooth(0.35, 0.8, hillsAt(s));
    return {
      s, gully, w, flat: P.top - P.road < 5 || w <= 0, talus: talusAt(s, side),
      // the rim is notched and broken: nothing stands square against the sky
      top: P.top - 4.5 * Math.max(0, fbm(s / 8.5, side * 9)) - 3.5 * gully,
      dip: 1.3 * fbm(s / 62, 0.3), // the beds dip and roll a little together
    };
  });
  const g = rockGrid(nu, nv, (u, v, out) => {
    const i = Math.round(u * nu), P = profiles[i], row = rows[Math.round(v * nv)];
    const { s, gully, w, flat, talus, top, dip } = columns[i], b = BEDS[row.bed];
    // (each bed is wavy on its own account too)
    let y = row.y + dip + 0.24 * fbm(s / 6.5, row.y / 3, 2), d, info = null;
    // tucked under the ground below the foot and behind the rim above
    const apron = P.foot + talus;
    if (flat) { y = Math.min(y, P.foot) - 1.2; d = P.at(P.foot) + 1.4; }
    else if (y > top) { y = top - 0.4 - 0.3 * hash(row.bed + i); d = P.at(top) + 2.4; }
    else {
      const bedHere = y < apron ? bedAt(apron) : row.bed;
      info = face(P, s, Math.max(y, apron), side, bedHere, J, gully, rise);
      d = lerp(P.at(Math.max(y, P.foot)) + 0.3, info.d, w);
      if (y < apron) {
        // debris lies against the foot at the angle it came to rest, rough with fallen blocks
        const k = Math.min(1, (apron - y) / Math.max(0.6, talus));
        d -= k * talus * 1.35 * w + 0.8 * fbm(s / 2.2, y / 0.9, 2) * w;
        info.talus = k;
        if (y < P.foot - 0.3) y = P.foot - 1.6;
      } else d += smooth(top - 2.5, top, y) * 1.3;
    }
    d = Math.max(11, d);
    const x = roadX(s) + side * d, z = -(s - s0);
    out.p.set(x, y, z);
    out.t.set(x, y, -(s % 1440));
    const list = b.hard ? HARD : SOFT;
    out.c.copy(list[Math.floor(hash(row.bed * 13.7 + 2) * list.length) % list.length]);
    if (info?.talus > 0) out.c.copy(SOFT[1]).lerp(BUFF, 0.18).multiplyScalar(0.82 + 0.4 * noise(s / 1.3, y * 1.7));
    else if (info) {
      out.c.multiplyScalar(0.86 + 0.3 * info.q - 0.45 * info.crack);
      // desert varnish runs down the standing faces; fallen dust pales the slopes between
      if (b.hard) out.c.lerp(VARNISH, 0.65 * smooth(0.56, 0.74, noise(s / 2.6 + side * 17, y / 16)) * smooth(0, 0.4, (b.lip - y) / 6));
      else out.c.lerp(BUFF, 0.22 * noise(s / 5, y));
    }
  }, { crease: 38, flip: side > 0 });
  return g;
}

// { near, lod, scree, shrubs, edges, side } of one side of one stretch, or null where there is no wall to speak of.
// scree: stones for scans.js ({ s, d, y?, kind, size, tall, sink, tint }); shrubs: { name, s, d, y, scale }
// (a generator: it stops between the near sheet, the far one and the rubble, for a frame each)
export function* canyonSide({ k, s0, length, side, roadX, roadY, surfaceY, hillsAt }) {
  if (Math.max(hillsAt(s0), hillsAt(s0 + length / 2), hillsAt(s0 + length)) <= 0.35) return null;
  const J = [0, 1, 2, 3, 4, 5, 6].map((i) => joints(400 + i * 13 + (side > 0 ? 5 : 0), 3000, { min: 1.4, max: 7 }));
  const jx = (s) => ((s % 2880) + 2880) % 2880;
  const opts = { s0, length, side, roadX, roadY, hillsAt, J: J.map((f) => (s) => f(jx(s))) };
  const cols = Math.round(length / 1);
  const profiles = Array.from({ length: cols + 1 }, (_, i) => profile(surfaceY, roadY, s0 + (i * length) / cols, side));
  yield;
  const near = build(opts, profiles, 0.95);
  if (!near) return null;
  yield;
  const lod = build(opts, profiles.filter((_, i) => i % 3 === 0 || i === cols), 2.8);
  yield;

  const scree = [], shrubs = [], r = rng(k * 733 + (side > 0 ? 17 : 91));
  const nu = cols;
  // how far out from the centre line the wall's rubble begins, metre by metre: whatever the roadside would
  // set beyond that is inside the rock
  const edges = profiles.map((P, i) => {
    const s = s0 + (i * length) / cols;
    if (P.top - P.road < 6 || hillsAt(s) < 0.6) return 1e9;
    const talus = talusAt(s, side);
    return face(P, s, P.foot + talus, side, bedAt(P.foot + talus), opts.J).d - talus * 1.35;
  });
  const RED = [1.3, 0.82, 0.62], PALE = [1.45, 1.05, 0.8];
  const tint = () => (r() < 0.8 ? RED : PALE);
  for (let i = 0; i < nu; i++) {
    const s = s0 + ((i + r()) * length) / nu, P = profiles[i];
    if (P.top - P.road < 6 || hillsAt(s) < 0.6) continue;
    // at the foot of the wall: a talus of chips and fallen blocks, thicker under the taller faces
    const talus = talusAt(s, side), foot = face(P, s, P.foot + talus, side, bedAt(P.foot + talus), opts.J).d;
    const edge = foot - talus * 1.35; // where the apron meets the flat
    for (let n = 0; n < 2; n++) if (r() < 0.45) scree.push({ s, d: side * Math.max(10.5, edge + 0.5 - r() * r() * 3.5), kind: 'stone', size: 1 + r() * r() * 4, tall: 0.8, sink: 0.25, tint: tint() });
    // (the scanned rocks are rounded: kept small, or they read as a heap of potatoes against square-cut walls)
    if (r() < 0.11) scree.push({ s, d: side * Math.max(11, edge + 0.8 - r() * r() * 3), kind: 'dryrock', size: 0.22 + r() * r() * r() * 0.7, tall: 0.7 + r() * 0.35, sink: 0.3, tint: tint() });
    // blocks caught on the apron itself, up against the face
    if (talus > 1.5 && r() < 0.05) { const up = r() * 0.6; scree.push({ s, d: side * (edge + up * talus * 1.35), y: P.foot + up * talus, kind: 'dryrock', size: 0.25 + r() * r() * 0.5, tall: 0.7, sink: 0.35, tint: tint() }); }
    // on the benches: rubble, dry grass, a juniper or a yucca
    for (let b = 1; b < BEDS.length; b++) {
      const under = BEDS[b - 1], over = BEDS[b];
      if (!under.hard || over.hard) continue;
      const y = under.top;
      if (y < P.foot + 1 || y > P.top - 1) continue;
      const front = face(P, s, y - 0.3, side, b - 1, opts.J).d, back = P.at(y + 0.2);
      if (back - front < 0.9) continue;
      const d = () => side * (front + 0.3 + r() * Math.min(4, back - front - 0.5));
      if (r() < 0.3) scree.push({ s, d: d(), y, kind: 'stone', size: 1 + r() * 3, tall: 0.8, sink: 0.2, tint: tint() });
      if (r() < 0.05) scree.push({ s, d: d(), y, kind: 'dryrock', size: 0.25 + r() * 0.45, tall: 0.7, sink: 0.3, tint: tint() });
      if (r() < 0.12) scree.push({ s, d: d(), y, kind: r() < 0.5 ? 'drytuft' : 'lowbush', size: 0.6 + r() * 0.8, tall: 0.6 + r() * 0.6, sink: 0.04 });
      if (r() < 0.012) shrubs.push({ name: `st_juniper${Math.floor(r() * 3)}`, s, d: d(), y: y - 0.15, scale: 0.4 + r() * 0.45 });
      else if (r() < 0.012) shrubs.push({ name: `st_yucca${r() < 0.5 ? 0 : 1}`, s, d: d(), y: y - 0.05, scale: 0.8 + r() * 0.6 });
    }
    // broken blocks along the rim against the sky
    if (r() < 0.07) scree.push({ s, d: side * (P.at(P.top - 0.3) + 0.6 + r() * 2), y: P.top - 0.35, kind: 'dryrock', size: 0.6 + r() * r() * 0.9, tall: 0.8 + r() * 0.5, sink: 0.3, tint: RED });
  }
  return { near, lod, scree, shrubs, edges, side };
}

function bedAt(y) {
  let lo = 0, hi = BEDS.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (BEDS[m].y <= y) lo = m; else hi = m - 1; }
  return lo;
}
