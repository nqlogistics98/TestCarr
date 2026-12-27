// Turns rows of identical houses into a street built by many hands. src/places/engine.js calls
// dressStreet(frame) once a chunk's houses have been placed (see wip/reports/shapes.md):
//  - every other house is built mirrored and a storey higher or lower (facades-variants.js);
//  - each one gets its own height, setback and repaint;
//  - roofs get the things that belong there, exposed party walls get windows, pipes and patches;
//  - slots and empty plots in attached rows are closed, and plain houses stand behind as deep as the town goes.
// Everything added to a chunk is welded into three meshes (roofs; houses behind; small things, dropped far off).
import * as THREE from 'three';
import { variant, measure, upperFloors } from './facades-variants.js';
import { piece, weld, warm } from './facades-pieces.js';

let NAMES = [], TILES = [];
const FITTED = new Set();
export function recordShapes(Builder, names, layers) {
  NAMES = names;
  TILES = names.map((n) => layers[n]?.[0] || 0);
  FITTED.clear();
  names.forEach((n, i) => { if (!TILES[i]) FITTED.add(i); });
  const P = Builder.prototype;
  if (P.shapesRecorded) return;
  P.shapesRecorded = true;
  const { facade, part } = P;
  // where the storeys of a part lie, so that one can be repeated or taken out
  P.facade = function (o) {
    const { y0 = 0, fh = 3, floors = 2 } = o, base = this.matrix.elements[13];
    for (let j = 0; j < floors; j++) (this.bands || (this.bands = [])).push({ y: base + y0 + j * fh, fh });
    return facade.call(this, o);
  };
  P.part = function (kit) {
    const out = part.call(this, kit);
    out[0].userData.bands = this.bands || [];
    out[0].userData.signStart = this.p.length / 3;
    return out;
  };
}

/* ================================ who builds how ================================ */
const WHITEWASH = ['#f2ede0', '#e8dcc0', '#d8d4c8'];
const BACKS = {
  viet: { kinds: ['backViet', 'backViet', 'backTin'], walls: ['#e8d29c', '#c8dcc8', '#e8c0a4', '#c0d0e4', '#ece4cc', '#d8d4cc', '#e8a890', '#f0d070'], roofs: ['#a84a38', '#4a7490', '#8a9094', '#5a7c5c'] },
  vietTile: { kinds: ['backTin', 'backTile', 'backTile'], walls: ['#ecdcae', '#e8ccb0', '#d8d8cc', '#c8d8c8', '#e8e0d0'], roofs: ['#c2603c', '#a84a38', '#b87050', '#8c4030'] },
  oldTown: { kinds: ['backOld'], walls: ['#d8a53c', '#c8953a', '#e0b455', '#bd8a32'], roofs: ['#8d877c', '#a09888', '#776c60', '#94705c'] },
  greyTile: { kinds: ['backGrey'], walls: ['#a86050', '#8c8884', '#b07868', '#988c80'], roofs: ['#6c6e70', '#55585c', '#7c7a74'] },
  hanok: { kinds: ['backHanok'], walls: ['#ece6d8', '#e0d8c4', '#d8d4cc'], roofs: ['#5c6064', '#4c5054', '#6c6e70'] },
  brit: { kinds: ['backBrick'], walls: ['#b0705a', '#c8a478', '#9c6450', '#d0bc98', '#a88470'], roofs: ['#c4cad6', '#dcdce0', '#b4b0ac', '#e8a890'] },
  med: { kinds: ['backMed'], walls: ['#ecd8a8', '#e8b890', '#f0e8d4', '#d8a080', '#e8c880'], roofs: ['#b85c38', '#c87048', '#a85030', '#c08060'] },
  dutch: { kinds: ['backDutch'], walls: ['#a86050', '#8c4c40', '#b88060', '#70544c', '#c8b090'], roofs: ['#b05c3c', '#54585e', '#8c4838'] },
  arab: { kinds: ['backFlat'], walls: ['#d8bc90', '#cca878', '#e8d4ac', '#c8a080', '#e4dcc8'], roofs: ['#ffffff'] },
  jaipur: { kinds: ['backIndia', 'backFlat'], walls: ['#e09880', '#d88870', '#e8a890', '#d0806c', '#ecd8c0', '#f0e4d4', '#d8b098', '#c87860'], roofs: ['#ffffff'] },
  india: { kinds: ['backIndia', 'backFlat'], walls: ['#e8d4b0', '#d89888', '#b8ccd8', '#e8c070', '#d8d0c0', '#c0d4b8'], roofs: ['#ffffff'] },
  nepal: { kinds: ['backTin', 'backFlat'], walls: ['#e8d8c0', '#d89880', '#c8d0c0', '#e8b870', '#b8c4d4'], roofs: ['#3c6ca4', '#a84438', '#4c8464', '#8a9094'] },
  balat: { kinds: ['backTile', 'backBrick'], walls: ['#e88868', '#e8c060', '#90b8a0', '#c87890', '#e8e0d0', '#80a0c0'], roofs: ['#b85c38', '#a85038', '#c07050'] },
  thai: { kinds: ['backViet', 'backTin'], walls: ['#e4dccc', '#c8d4d0', '#e8c8b0', '#d8d8d0', '#bcc8b4'], roofs: ['#8a9094', '#a84a38', '#4a6c90'] },
  singapore: { kinds: ['backTile'], walls: WHITEWASH, roofs: ['#b85c38', '#a85038', '#94503c'] },
  havana: { kinds: ['backFlat'], walls: ['#e8c890', '#9cc4c0', '#e0a898', '#c8d8b0', '#ece4d0', '#a8bcd4'], roofs: ['#ffffff'] },
};

// set: how far a front may stand back; k: height spread; paint: repaint strength; storey: a floor more or less
// row: attached in life (no slot of sky between two of them); town: how far behind the street it goes on (m)
const house = (o) => ({ row: false, town: 0, set: 0, k: [0.96, 1.05], paint: 0.6, mirror: true, storey: false, roof: null, flanks: false, back: null, chance: 0.75, cables: 0, pipe: '#8a8e90', ...o });
const STYLES = [
  [/^(sg|hl|dn|hv)_house\d/, house({ row: true, town: 100, set: 0.8, k: [0.93, 1.09], paint: 0.8, storey: true, roof: 'viet', flanks: 'viet', back: 'viet', cables: 0.35 })],
  [/^dl_house\d/, house({ row: true, town: 70, set: 0.7, k: [0.94, 1.08], paint: 0.8, storey: true, roof: 'viet', flanks: 'viet', back: 'vietTile', cables: 0.2 })],
  [/^sp_hotel\d/, house({ row: true, town: 40, set: 0.6, k: [0.93, 1.1], paint: 0.8, storey: true, roof: 'viet', flanks: 'viet', back: 'vietTile', chance: 0.6, cables: 0.3 })],
  [/^vn1_house\d/, house({ k: [0.93, 1.09], paint: -0.9, row: true, town: 55, back: 'oldTown', chance: 0.55, flanks: 'old', pipe: '#6a5a48' })],
  [/^vn1_village\d/, house({ paint: 0.4, set: 0.4 })],
  [/^sg_colonial\d/, house({ k: [0.99, 1.02], paint: 0.2, mirror: false, back: 'viet', chance: 0.5 })],
  [/^(dl|sp)_villa\d/, house({ set: 0.5, paint: 0.6, roof: 'chimney' })],
  [/^sh_(shop|lane)\d/, house({ row: true, town: 100, k: [0.97, 1.04], paint: 0.35, back: 'greyTile', flanks: 'brick', pipe: '#3a3c40' })],
  [/^se_hanok/, house({ set: 0.3, k: [0.96, 1.07], paint: 0.25, back: null })],
  [/^sg_shop\d/, house({ row: true, town: 70, k: [0.97, 1.05], paint: 0.4, roof: 'sg', back: 'singapore', flanks: 'render', cables: 0 })],
  [/^bk_(shopb?|old)\d/, house({ row: true, town: 100, set: 0.6, k: [0.93, 1.09], paint: 0.8, storey: true, roof: 'thai', flanks: 'viet', back: 'thai', cables: 0.6 })],
  [/^kb_shop\d/, house({ row: true, town: 40, set: 0.6, k: [0.93, 1.09], paint: 0.8, roof: 'thai', flanks: 'viet', back: 'thai', chance: 0.4, cables: 0.4 })],
  [/^(gl_shop|gl_house|gw_house)/, house({ row: true, town: 40, set: 0.4, paint: 0.35, back: 'greyTile', chance: 0.4, flanks: 'render' })],
  [/^enl_(pastel|terrace|shop)\d?/, house({ row: true, town: 110, k: [0.95, 1.07], paint: 0.25, roof: 'brit', back: 'brit', flanks: 'brick', pipe: '#1c1e20' })],
  [/^enh_(cottage|house)/, house({ set: 0.6, paint: 0.3, roof: 'chimneyStone' })],
  [/^ecz_(house|low)\d?/, house({ row: true, town: 80, k: [0.95, 1.07], paint: 0.3, roof: 'chimney', back: 'med', chance: 0.6, pipe: '#3a3c40' })],
  [/^eno_(white|red|red2|ochre|barn)$/, house({ k: [0.95, 1.06], paint: 0.15 })],
  [/^ech_chalet\d/, house({ k: [0.94, 1.07], paint: 0, roof: 'chimneyStone' })],
  [/^eut_house\d/, house({ row: true, town: 60, k: [0.95, 1.08], paint: 0.45, roof: 'chimney', back: 'dutch', chance: 0.6, pipe: '#2a2c2e' })],
  [/^ts_(casa|borgo)\d/, house({ row: true, set: 0.35, k: [0.94, 1.08], paint: 0.5, roof: 'med', back: 'med', flanks: 'render', pipe: '#7a5a44' })],
  [/^pv_(house|shop)\d/, house({ row: true, set: 0.35, k: [0.94, 1.08], paint: 0.5, roof: 'med', back: 'med', flanks: 'render', chance: 0.4, pipe: '#7a5a44' })],
  [/^dm_(h|shop)\d/, house({ row: true, set: 0.3, k: [0.94, 1.07], paint: 0.2, roof: 'med', back: 'med', chance: 0.45, flanks: 'render', pipe: '#7a6a5a' })],
  [/^bc_(e|shop)\d/, house({ row: true, town: 100, k: [0.97, 1.03], paint: 0.25, roof: 'balat', pipe: '#3a3c40' })],
  [/^bc_g\d/, house({ row: true, town: 80, k: [0.93, 1.08], paint: 0.45, roof: 'balat', back: 'med', chance: 0.4, flanks: 'render', pipe: '#5a5c60' })],
  [/^lx_h\d/, house({ row: true, town: 80, set: 0.3, k: [0.94, 1.08], paint: 0.3, roof: 'med', flanks: 'render', pipe: '#6a4c3c' })],
  // the cliff towns: pots, cats and vines are placed against these walls, so they are not mirrored
  [/^am_(h|shop)\d/, house({ k: [0.96, 1.05], paint: 0.2, roof: 'med', mirror: false })],
  [/^sn_h\d/, house({ k: [0.97, 1.04], paint: 0, mirror: false })],
  [/^ag_haveli\d/, house({ row: true, town: 70, k: [0.93, 1.1], paint: 0.6, roof: 'india', back: 'india', flanks: 'render', cables: 0.5 })],
  [/^jp_shop\d/, house({ row: true, town: 90, k: [0.95, 1.08], paint: 0.2, roof: 'india', back: 'jaipur', cables: 0.3 })],
  // Havana: walls shared all along the block, flat roofs with tanks and washing
  [/^hv_(mal|vj)\d/, house({ row: true, town: 80, k: [0.95, 1.08], paint: 0.35, roof: 'india', back: 'havana', flanks: 'render', cables: 0.3 })],
  // newer packs: the rows are closed and backed; not mirrored, their own details may sit on fixed spots
  [/^sy_terr\d/, house({ row: true, town: 70, k: [0.96, 1.06], paint: 0.2, mirror: false, roof: 'chimney', back: 'brit' })],
  [/^ny_brown\d/, house({ row: true, k: [0.95, 1.06], paint: 0.2, mirror: false, flanks: 'brick', pipe: '#2a2a2c' })],
  [/^cr_house\d/, house({ row: true, town: 80, k: [0.93, 1.1], paint: 0.3, mirror: false, roof: 'arab', back: 'arab', flanks: 'render' })],
  [/^mk_riad\d/, house({ row: true, town: 60, k: [0.93, 1.09], paint: 0.2, mirror: false, roof: 'arab', back: 'arab', flanks: 'render' })],
  [/^ct_kaap\d/, house({ row: true, town: 40, k: [0.97, 1.04], paint: 0, mirror: false, back: 'havana' })],
  [/^mx_cas\d/, house({ row: true, town: 45, k: [0.95, 1.07], paint: 0, mirror: false, back: 'havana' })],
  [/^br_sob\d/, house({ row: true, town: 45, k: [0.95, 1.07], paint: 0.2, mirror: false, back: 'med' })],
  [/^pe_cus\d/, house({ row: true, town: 55, k: [0.96, 1.05], paint: 0.2, mirror: false, back: 'med' })],
  [/^is_(balat|yali)\d/, house({ row: true, town: 100, set: 0.3, k: [0.93, 1.09], paint: 0.6, storey: true, roof: 'balat', back: 'balat', flanks: 'render', cables: 0.3, pipe: '#4a4c50' })],
  [/^np_shop\d/, house({ row: true, town: 45, set: 0.6, k: [0.93, 1.1], paint: 0.8, storey: true, roof: 'nepal', flanks: 'viet', back: 'nepal', cables: 0.6 })],
  [/^np_house\d/, house({ set: 0.4, paint: 0.5 })],
  [/^cp_house\d/, house({ set: 0.5, paint: 0.2, roof: 'stone', back: 'arab', chance: 0.4 })],
  [/^wr_house\d/, house({ set: 0.5, paint: 0.4, roof: 'arab' })],
  [/^du_house\d/, house({ town: 50, set: 0.5, k: [0.93, 1.1], paint: 0.35, roof: 'arab', back: 'arab' })],
  [/^du_souk\d/, house({ row: true, town: 60, paint: 0.3, mirror: false, back: 'arab', chance: 0.6 })],
  [/^kl_house\d/, house({ set: 0.5, paint: 0.4 })],
];
const styles = new Map();
const styleOf = (name) => {
  let s = styles.get(name);
  if (s === undefined) styles.set(name, s = name.includes('~') || /far/.test(name) ? null : STYLES.find(([re]) => re.test(name))?.[1] || null);
  return s;
};

/* ================================ helpers ================================ */
const rand = (x, y) => {
  let n = Math.floor(x * 37.3) * 374761393 + Math.floor(y * 53.7) * 668265263;
  n = (n ^ (n >>> 13)) * 1274126177;
  let a = (n ^ (n >>> 16)) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const pick = (r, list) => list[(r() * list.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const colours = new Map();
const tone = (hex) => colours.get(hex) || colours.set(hex, new THREE.Color(hex)).get(hex);
const UP = new THREE.Vector3(0, 1, 0);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3();
// a matrix inside the house's frame
const local = (base, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().multiplyMatrices(base, M.compose(P3.set(x, y, z), Q.setFromAxisAngle(UP, ry), S3.set(sx, sy, sz)));

// lets the shader repaint this house: fex.z on its walls
function paintable(geometry, strength) {
  if (geometry.userData.paint !== undefined) return;
  geometry.userData.paint = strength;
  const fex = geometry.attributes.fex, s = geometry.attributes.surf?.array;
  if (!fex || !s || !strength) return;
  const out = new Float32Array(fex.count * 3);
  for (let i = 0; i < fex.count; i++) {
    out[i * 3] = fex.array[i * 2]; out[i * 3 + 1] = fex.array[i * 2 + 1];
    const name = NAMES[Math.floor(s[i * 4] + 0.5)];
    if (i < (geometry.userData.signStart ?? fex.count) && (name === 'plaster' || name === 'concrete' || name === 'brick' || name === 'stone' || name === 'shutters')) out[i * 3 + 2] = strength * (name === 'plaster' || name === 'shutters' ? 1 : 0.4);
  }
  geometry.setAttribute('fex', new THREE.BufferAttribute(out, 3));
}

// the other build of a part, registered beside it under name~v
function twin(route, name, style, part, info) {
  const key = `${name}~v`;
  let t = route.parts[key];
  if (t) return t;
  const bands = part.geometry.userData.bands, uppers = upperFloors(bands).length;
  let floors = 0;
  if (style.storey && uppers) {
    floors = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 2 ? -1 : 1;
    if (floors < 0 && uppers < 2) floors = 1;
    if (info.H > 15 && floors > 0) floors = -1;
  }
  if (!floors && !style.mirror) return null;
  const opts = { floors, mirror: style.mirror, bands, tiles: TILES };
  t = { ...part, geometry: variant(part.geometry, opts) };
  if (part.lod) t.lod = variant(part.lod, opts);
  t.rise = t.geometry.userData.rise;
  t.mirrored = style.mirror;
  route.parts[key] = t;
  return t;
}

/* ================================ closing the rows ================================ */
// The packs set attached houses out with slots of sky between them, sometimes whole bare plots (a house
// every ten metres in Saigon). Small slots are built into the two neighbours; a plot gets a house of its
// own, one of those already in the chunk, as wide as the plot.
const WIDEST = 1.3; // how far a front may be stretched
const scaleOf = (e, i) => Math.hypot(e[i], e[i + 1], e[i + 2]);
function span(h) { // where the front stands along the road
  const e = h.item.m.elements, dir = -e[2] > 0 ? 1 : -1, sx = scaleOf(e, 0);
  const a = h.s + dir * h.info.x0 * sx, b = h.s + dir * h.info.x1 * sx;
  h.dir = dir; h.sx = sx; h.lo = Math.min(a, b); h.hi = Math.max(a, b); h.growLo = 0; h.growHi = 0;
}
const grow = (h, key, by) => { h[key] += Math.max(0, Math.min(by, (h.hi - h.lo) * (WIDEST - 1) - h.growLo - h.growHi)); };

// rows of houses: same side of the road, much the same distance from it
function rowsOf(houses) {
  const rows = [];
  houses.sort((a, b) => a.side - b.side || Math.abs(a.d) - Math.abs(b.d));
  let row = null;
  for (const h of houses) {
    const d = Math.abs(h.d);
    if (!row || row.side !== h.side || d - row.last > 3.2) rows.push(row = { side: h.side, id: rows.length, list: [] });
    row.list.push(h);
    row.last = d;
    h.row = row.id;
  }
  for (const q of rows) q.list.sort((a, b) => a.s - b.s);
  return rows;
}

// may a house stand here?
function plot(f, s, d, half) {
  const seg = f.segmentAt(s);
  if (seg?.bridge) return false;
  for (const e of f.route.events || []) {
    if (!e.clear || s + half < e.at - 4 || s - half > e.at + e.span + 4) continue;
    for (const [d0, d1] of Array.isArray(e.clear[0]) ? e.clear : [e.clear]) if (d > Math.min(d0, d1) - 3 && d < Math.max(d0, d1) + 3) return false;
  }
  return true;
}

function closeRows(f, houses, taken) {
  const rows = rowsOf(houses);
  const ends = f.route.streetEnds || (f.route.streetEnds = new Map());
  const before = ends.get(f.k - 1), mine = [];
  const added = [];
  for (const row of rows) {
    const list = row.list.filter((h) => h.style.row);
    if (!list.length) continue;
    // the same house twice running: the plot takes another of much the same width instead
    for (let i = 1; i < list.length; i++) {
      const h = list[i];
      if (list[i - 1].name !== h.name || !h.style.mirror) continue;
      const w = h.info.x1 - h.info.x0, r = rand(h.s, h.d + 0.3);
      const pool = houses.filter((q) => q.style === h.style && q.name !== h.name && q.name !== list[i + 1]?.name && Math.abs(q.info.x1 - q.info.x0 - w) < 0.35);
      if (!pool.length) continue;
      const q = pick(r, pool);
      h.name = q.name; h.part = q.part; h.info = q.info; h.item = { m: h.item.m, color: q.item.color };
    }
    list.forEach(span);
    const d = list.reduce((a, h) => a + h.d, 0) / list.length;
    // the last house of the chunk behind, so that no slot is left where two chunks meet
    const prev = before?.find((q) => q.side === row.side && Math.abs(q.d - d) < 3.2);
    if (prev && list[0].lo - prev.hi < 16) list.unshift({ ghost: true, hi: prev.hi, lo: prev.hi - 5, s: prev.hi - 2.5, d, name: prev.name, style: prev.style });
    for (let i = 0; i + 1 < list.length; i++) {
      const a = list[i], b = list[i + 1], g = b.lo - a.hi;
      if (g < 0.04 || g > 16 || f.segmentAt(a.s)?.id !== f.segmentAt(b.s)?.id) continue;
      const wa = a.hi - a.lo, wb = b.hi - b.lo, w = (wa + wb) / 2;
      if (g <= Math.min(2.8, w * 0.55)) {
        if (a.ghost) grow(b, 'growLo', g + 0.02);
        else { grow(a, 'growHi', g / 2 + 0.01); grow(b, 'growLo', g / 2 + 0.01); }
        continue;
      }
      const r = rand(a.hi, d);
      if (r() < 0.05) continue; // an alley
      // as many houses as the plot takes; what they cannot fill the neighbours are built out to meet
      const n = Math.max(1, Math.round(g / (w * 1.05)));
      let edge = a.hi;
      for (let j = 0; j < n; j++) {
        const left = (b.lo - edge) / (n - j), s = edge + left / 2, at = b.d;
        const taboo = [a.name, b.name, added.at(-1)?.name];
        let pool = houses.filter((q) => q.style === b.style);
        const other = pool.filter((q) => !taboo.includes(q.name));
        if (other.length) pool = other;
        const q = pick(r, pool), natural = (q.info.x1 - q.info.x0) * scaleOf(q.item.m.elements, 0);
        const width = clamp(left, natural * 0.68, natural * 1.4), lo = s - width / 2, hi = s + width / 2;
        edge += left;
        if (width > left + 1 || !plot(f, s, at, width / 2) || !f.free(s, at, 0)) continue;
        const y = f.groundY(s, at);
        if (y < f.level + 0.2 || Math.abs(y - f.roadY(s)) > 3) continue;
        const m = b.item.m.clone();
        m.elements[12] = f.roadX(s) + at;
        m.elements[13] += f.roadY(s) - f.roadY(b.s);
        m.elements[14] = f.zero - s;
        const h = { name: q.name, item: { m, color: q.item.color }, style: q.style, part: q.part, info: q.info, s, d: at, side: row.side, row: row.id };
        span(h);
        h.growLo = h.lo - lo + 0.01; h.growHi = hi - h.hi + 0.01;
        if (clash(taken, FOOT(m, q.info.x0, q.info.x1, q.info.z0, q.info.z1))) continue;
        if (width < left - 0.04) { // the slot that is over goes to whoever stands beside it
          const half = (left - width) / 2;
          if (j === 0 && !a.ghost) grow(a, 'growHi', half + 0.01); else h.growLo += half;
          if (j === n - 1) grow(b, 'growLo', half + 0.01); else h.growHi += half;
        }
        f.reserve(lo, hi, at - 4.5, at + 4.5);
        added.push(h);
      }
    }
    const last = list[list.length - 1];
    if (!last.ghost) {
      mine.push({ side: row.side, d, hi: last.hi + last.growHi, name: last.name, style: last.style });
      // keep the planting out of what the next chunk will close
      if (list.length > 2 && f.s0 + f.length - last.hi > 0.5) f.reserve(last.hi, f.s0 + f.length, d - 3, d + 3);
    }
  }
  ends.set(f.k, mine);
  if (ends.size > 40) ends.delete(ends.keys().next().value);
  houses.push(...added);
}

/* ============================== what people add ============================== */
// The same house type shows up again and again along a street; what tells the neighbours apart is what
// each household has hung beside its own door and under its own windows, chosen by the country.
const LANDS = [
  [/^(sg|hl|dn|hv)_house|^sg_colonial|^vn1_|^(dl|sp)_/, 'viet'], [/^(sh|gl|gw)_/, 'china'], [/^se_/, 'korea'],
  [/^(bk|kb)_/, 'thai'], [/^sg_shop/, 'sea'], [/^(ts|pv|dm|am|sn|lx|bc)_/, 'med'], [/^(enl|enh|sy|ny)_/, 'brit'],
  [/^(ecz|eno|ech|eut)_/, 'north'], [/^is_/, 'turk'], [/^(cr|mk|du|wr|cp)_/, 'arab'], [/^(ag|jp|kl)_/, 'india'],
  [/^np_/, 'nepal'], [/^(hv_(mal|vj)|mx|br|pe|ct)_/, 'latin'],
];
// chance per window (box, ac), per door (meter, lamp, pot, plate) or per house (gutter)
const HABITS = {
  viet: { ac: 0.2, meter: 0.55, pot: 0.35, plate: 0.3 }, // (their doorways hang lanterns and tubes of their own)
  china: { ac: 0.18, meter: 0.45, pot: 0.2, lamp: 0.1, plate: 0.35 },
  korea: { ac: 0.1, meter: 0.35, pot: 0.35, lamp: 0.1, plate: 0.3 },
  thai: { ac: 0.2, meter: 0.45, pot: 0.4, plate: 0.2 },
  sea: { ac: 0.12, meter: 0.2, pot: 0.45, lamp: 0.3, plate: 0.3 },
  med: { meter: 0.2, pot: 0.35, lamp: 0.35, plate: 0.35, gutter: 0.35, box: 0.16, bloom: ['#c8323a', '#d8548c', '#e8e0d4', '#d86830'] },
  brit: { pot: 0.2, lamp: 0.35, plate: 0.5, gutter: 1, box: 0.13, bloom: ['#c83840', '#e8e4da', '#8a5ab0', '#d8708c'] },
  north: { pot: 0.15, lamp: 0.35, plate: 0.35, gutter: 1, box: 0.16, bloom: ['#c8323a', '#d85a78', '#e8e0d4'] },
  turk: { ac: 0.05, meter: 0.3, pot: 0.25, lamp: 0.2, plate: 0.35, gutter: 0.6, box: 0.1, bloom: ['#c8323a', '#e8e0d4'] },
  arab: { ac: 0.14, meter: 0.2, pot: 0.15, lamp: 0.35, plate: 0.12 },
  india: { ac: 0.12, meter: 0.4, pot: 0.2, lamp: 0.15, plate: 0.2 },
  nepal: { meter: 0.4, pot: 0.3, lamp: 0.15, plate: 0.2 },
  latin: { ac: 0.05, meter: 0.35, pot: 0.3, lamp: 0.3, plate: 0.35, box: 0.1, bloom: ['#d8386c', '#e8a030', '#c8323a'] },
};
const lands = new Map();
const landOf = (name) => {
  let l = lands.get(name);
  if (l === undefined) lands.set(name, l = HABITS[LANDS.find(([re]) => re.test(name))?.[1]] || null);
  return l;
};

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const EXTRAS = {
  // a box of flowers on the sill; its blooms take the colour of the copy
  flowerbox(b) {
    b.box(-0.45, -0.15, 0.02, 0.45, 0, 0.19, 'wood#5c4030', { bottom: true });
    for (let i = 0; i < 17; i++) { // a mound of leaves, a few trailing over the edge
      const a = i * 2.39996, x = -0.39 + ((i * 6) % 17) * 0.049, z = 0.09 + Math.sin(a) * 0.07;
      const trail = i % 8 === 0, h = trail ? -0.16 - (i % 3) * 0.035 : 0.05 + ((i * 7) % 6) * 0.018;
      const tip = v3(x + Math.cos(a) * 0.09, h, z + (trail ? 0.13 : Math.sin(a * 1.7) * 0.05));
      b.blade(v3(x - 0.055, 0, z), v3(x + 0.055, 0.01, z + 0.02), tip, i % 3 ? 'leaf#47702a' : 'leaf#678c34');
    }
    for (let i = 0; i < 16; i++) { // round blooms in loose clusters
      const x = -0.39 + (i % 8) * 0.111 + ((i * 5) % 3 - 1) * 0.026, y = 0.05 + ((i * 11) % 5) * 0.022, z = 0.14 + ((i * 3) % 4) * 0.022, r = 0.027 + (i % 3) * 0.006;
      b.quad(v3(x - r, y, z), v3(x, y - r, z + 0.012), v3(x + r, y, z), v3(x, y + r, z + 0.012), 'fabric#ffffff');
    }
  },
  // an air conditioner's outdoor unit on two brackets, its pipe going back into the wall
  acunit(b) {
    b.box(-0.39, -0.26, 0.05, 0.39, 0.26, 0.33, { l: 'paint', c: '#bcbab2', rough: 0.55 }, { bottom: true });
    const ring = (i, r) => v3(-0.1 + Math.cos((i / 9) * Math.PI * 2) * r, Math.sin((i / 9) * Math.PI * 2) * r, 0.334);
    for (let i = 0; i < 9; i++) b.tri(v3(-0.1, 0, 0.334), ring(i, 0.2), ring(i + 1, 0.2), 'paint#2c3034');
    for (const x of [-0.31, 0.27]) b.box(x, -0.31, 0, x + 0.04, -0.26, 0.34, 'metal#6a6e72', { bottom: true });
    b.beam(v3(0.42, -0.1, 0.06), v3(0.45, -0.85, 0.04), 0.035, 'paint#c8c4b8');
  },
  // the electricity meter beside the door and the conduit that feeds it
  meter(b) {
    b.box(-0.15, -0.22, 0, 0.15, 0.22, 0.1, { l: 'paint', c: '#9aa0a2', rough: 0.5 }, { bottom: true });
    b.quad(v3(-0.09, -0.02, 0.102), v3(0.09, -0.02, 0.102), v3(0.09, 0.14, 0.102), v3(-0.09, 0.14, 0.102), 'paint#20262c');
    b.beam(v3(-0.06, 0.22, 0.04), v3(-0.06, 1.5, 0.04), 0.03, 'paint#3a3c40');
    b.beam(v3(0.07, -0.22, 0.04), v3(0.07, -0.75, 0.04), 0.025, 'paint#3a3c40');
  },
  // a six-sided wall lantern on a bracket: pale glass by day, warm at night
  lamp(b) {
    const iron = 'paint#2a2c30';
    b.box(-0.045, 0.02, 0, 0.045, 0.2, 0.025, iron);
    b.beam(v3(0, 0.17, 0.02), v3(0, 0.17, 0.15), 0.022, iron);
    b.lathe(0, -0.13, 0.15, [[0.05, 0], [0.088, 0.2]], { l: 'paint', c: '#e4d6ae', glow: 1.2, glowColor: '#ffbe6a', rough: 0.15 }, { seg: 6, flat: true });
    b.lathe(0, -0.155, 0.15, [[0.012, 0], [0.056, 0.028]], iron, { seg: 6, flat: true });
    b.lathe(0, 0.07, 0.15, [[0.115, 0], [0.07, 0.04], [0.014, 0.085]], iron, { seg: 6, flat: true });
  },
  // a pot by the door, with a clipped round shrub
  pot(b) {
    b.lathe(0, 0, 0, [[0.11, 0], [0.18, 0.28], [0.19, 0.33], [0.14, 0.31]], 'paint#96503a', { seg: 7 });
    for (let i = 0; i < 34; i++) {
      const turn = i * 2.39996, up = 1 - ((i + 0.5) / 34) * 1.45, flat = Math.sqrt(Math.max(0, 1 - up * up));
      const out = v3(Math.cos(turn) * flat, up, Math.sin(turn) * flat), side = v3(-Math.sin(turn), 0, Math.cos(turn));
      const root = v3(0, 0.5, 0).addScaledVector(out, 0.1), tip = root.clone().addScaledVector(out, 0.11);
      tip.y -= 0.02;
      b.blade(root.clone().addScaledVector(side, 0.07), root.clone().addScaledVector(side, -0.07), tip, i % 3 ? 'leaf#41682a' : 'leaf#5e8432');
    }
  },
  // one metre of half-round gutter, hung under the eave
  gutter(b) { b.box(-0.5, -0.15, -0.02, 0.5, -0.08, 0.07, 'paint#565a5e', { bottom: true }); },
  // an enamel house number (white figures on blue) over a letter slot
  plate(b) {
    const q = (x0, y0, x1, y1, z, mat) => b.quad(v3(x0, y0, z), v3(x1, y0, z), v3(x1, y1, z), v3(x0, y1, z), mat);
    q(-0.12, -0.085, 0.12, 0.085, 0.012, 'paint#e8e6dc');
    q(-0.108, -0.073, 0.108, 0.073, 0.014, 'paint#1f4670');
    q(-0.045, -0.045, -0.02, 0.045, 0.016, 'paint#e8e6dc'); // a one
    q(0.015, 0.022, 0.07, 0.045, 0.016, 'paint#e8e6dc'); // and a seven
    b.quad(v3(0.02, -0.045, 0.016), v3(0.044, -0.045, 0.016), v3(0.07, 0.022, 0.016), v3(0.046, 0.022, 0.016), 'paint#e8e6dc');
    b.box(-0.11, -0.3, 0, 0.11, -0.26, 0.025, 'metal#8a7a50', { bottom: true });
  },
};

const extraCache = new WeakMap();
function extra(kit, name) {
  let all = extraCache.get(kit);
  if (!all) extraCache.set(kit, all = new Map());
  let out = all.get(name);
  if (out) return out;
  const b = new kit.Builder();
  EXTRAS[name](b);
  const [g] = b.part(kit), a = g.attributes, n = a.position.count, tinted = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (a.color.array[i * 3] === 1 && a.color.array[i * 3 + 1] === 1 && a.color.array[i * 3 + 2] === 1) tinted[i] = 1;
  out = { n, position: a.position.array, normal: a.normal.array, tuv: a.tuv.array, color: a.color.array, glow: a.glow.array, surf: a.surf.array, fex: a.fex?.array, tinted };
  g.dispose();
  all.set(name, out);
  return out;
}

// the windows and doors on the street side of a part: [{ x0, x1, y0, y1, z, door }]
const fronts = new WeakMap();
function openings(geometry) {
  let out = fronts.get(geometry);
  if (out) return out;
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array, s = geometry.attributes.surf.array;
  const found = new Map(), end = geometry.userData.signStart ?? p.length / 3;
  for (let v = 0; v + 2 < end; v += 3) {
    const layer = NAMES[Math.floor(s[v * 4] + 0.5)];
    if (layer !== 'window' && layer !== 'shutters' && layer !== 'door' && layer !== 'lattice' && layer !== 'archwindow') continue;
    if (n[v * 3 + 2] < 0.95) continue;
    const a = v * 3, x0 = Math.min(p[a], p[a + 3], p[a + 6]), x1 = Math.max(p[a], p[a + 3], p[a + 6]);
    const y0 = Math.min(p[a + 1], p[a + 4], p[a + 7]), y1 = Math.max(p[a + 1], p[a + 4], p[a + 7]), z = p[a + 2];
    if (x1 - x0 < 0.4 || x1 - x0 > 2.6 || y1 - y0 < 0.5 || y1 - y0 > 3.4) continue;
    found.set(`${Math.round(x0 * 10)},${Math.round(y0 * 10)},${Math.round(z * 4)}`, { x0, x1, y0, y1, z, door: layer === 'door' || y0 < 0.5 && layer === 'lattice' && y1 - y0 > 1.8 });
  }
  fronts.set(geometry, out = [...found.values()]);
  return out;
}

const HV = v3(0, 0, 0), HQ = new THREE.Quaternion(), HS = v3(0, 0, 0), ONE = v3(1, 1, 1);
// a matrix standing at (x, y, z) of the house, turned with it but never stretched
function fixed(house, x, y, z) {
  house.decompose(HV, HQ, HS);
  return new THREE.Matrix4().compose(v3(x, y, z).applyMatrix4(house), HQ, ONE);
}

function habits(h, geometry, near, r) {
  const land = landOf(h.name);
  if (!land) return;
  const list = openings(geometry), house = h.item.m, side = h.sideZ;
  // where the wall is around an opening: the pane is either set back into it or laid just over it
  const wallAt = (o) => (Math.abs(o.z - side) < 0.45 ? Math.max(side, o.z + 0.012) : o.z + 0.17);
  const free = (x0, x1, y0, y1, own) => !list.some((o) => o !== own && o.x0 < x1 && o.x1 > x0 && o.y0 < y1 && o.y1 > y0);
  const put = (name, x, y, z, wall) => near.push({ piece: extra(h.kit, name), m: fixed(house, x, y, z), ...(wall ? { wall } : {}) });
  const bloom = land.bloom && tone(pick(r, land.bloom));
  const ex = house.elements, stretch = Math.hypot(ex[0], ex[1], ex[2]);
  // a gutter along whatever eave faces the street
  if (land.gutter && r() < land.gutter) {
    for (const [a, b] of geometry.userData.eaves || []) {
      if (Math.abs(a.z - b.z) > 0.1 || a.y < 2.6 || a.z < side - 0.1) continue;
      const long = Math.abs(b.x - a.x);
      const m = fixed(house, (a.x + b.x) / 2, a.y, a.z);
      near.push({ piece: extra(h.kit, 'gutter'), m: m.scale(HS.set(long * stretch, 1, 1)) });
    }
  }
  let units = 0, doors = 0;
  for (const o of list) {
    const cx = (o.x0 + o.x1) / 2, w = (o.x1 - o.x0) * stretch;
    if (o.door) {
      if (doors++ > 1 || o.y0 > 0.6) continue;
      const z = wallAt(o), left = r() < 0.5, at = (gap) => (left ? o.x0 - gap / stretch : o.x1 + gap / stretch);
      const clear = (gap, y0, y1) => free(at(gap) - 0.12 / stretch, at(gap) + 0.12 / stretch, y0, y1, o) && at(gap) > h.x0 + 0.1 && at(gap) < h.x1 - 0.1;
      if (land.lamp && r() < land.lamp && clear(0.27, 1.9, 2.4)) put('lamp', at(0.27), Math.min(o.y1 - 0.15, 2.15), z);
      if (land.plate && r() < land.plate && clear(0.3, 1.2, 1.7)) put('plate', at(0.3), 1.55, z);
      else if (land.meter && r() < land.meter && clear(0.34, 0.6, 1.9)) put('meter', at(0.34), 1.35, z);
      if (land.pot && r() < land.pot && clear(0.36, 0, 0.8)) put('pot', at(0.36), Math.max(0, o.y0 - 0.05), z + 0.2);
      continue;
    }
    if (o.y0 < 2.3 || w < 0.55 || w > 2) continue;
    if (land.box && r() < land.box && near.length < 4000) {
      near.push({ piece: extra(h.kit, 'flowerbox'), m: fixed(house, cx, o.y0 - 0.08, wallAt(o) + 0.04), wall: bloom });
    } else if (land.ac && units < 2 && r() < land.ac && free(cx - 0.5 / stretch, cx + 0.5 / stretch, o.y0 - 0.8, o.y0 - 0.14, o)) {
      units++;
      put('acunit', cx + ((r() - 0.5) * 0.4) / stretch, o.y0 - 0.46, wallAt(o));
    }
  }
}

/* ============================== contact shading ============================== */
// Nothing stands on a street without darkening it a little where wall meets ground: a soft band along
// each front, one mesh for the whole chunk.
const shadeMaterial = new THREE.MeshBasicMaterial({
  vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});
const RINGS = [[-0.04, 0.5], [0.3, 0.24], [1, 0]];
// Where the wall meets the ground: upper storeys may jut far out over it (Istanbul, shophouses), so the
// side walls do not say. The foremost broad upright face that starts at the foot does.
const feet = new WeakMap();
function footOf(geometry, side) {
  let z = feet.get(geometry);
  if (z !== undefined) return z;
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array, end = geometry.userData.signStart ?? p.length / 3;
  z = -Infinity;
  for (let v = 0; v + 2 < end; v += 3) {
    const a = v * 3;
    if (n[a + 2] < 0.95 || p[a + 2] <= z || p[a + 2] > side + 0.8) continue;
    const lo = Math.min(p[a + 1], p[a + 4], p[a + 7]), hi = Math.max(p[a + 1], p[a + 4], p[a + 7]);
    const wide = Math.max(p[a], p[a + 3], p[a + 6]) - Math.min(p[a], p[a + 3], p[a + 6]);
    if (lo < 0.5 && hi - lo > 0.45 && wide > 0.6) z = p[a + 2];
  }
  feet.set(geometry, z = z === -Infinity ? null : z);
  return z;
}
function footShade(f, houses) {
  const pos = [], col = [], idx = [];
  for (const h of houses) {
    const m = h.item.m, base = h.base.elements[13], x0 = h.x0, x1 = h.x1, sx = h.wide / Math.max(0.5, x1 - x0);
    const z = (h.built && footOf(h.built, h.sideZ)) ?? h.sideZ;
    const cuts = Math.max(1, Math.round(h.wide / 3));
    const first = pos.length / 3, across = cuts + 3;
    for (const [out, alpha] of RINGS) {
      for (let i = 0; i < across; i++) {
        // one column beyond each end, so that the band fades out sideways as well
        const x = i === 0 ? x0 - 0.45 / sx : i === across - 1 ? x1 + 0.45 / sx : x0 + ((x1 - x0) * (i - 1)) / cuts;
        HV.set(x, 0, z + out).applyMatrix4(m);
        const s = f.zero - HV.z, y = f.groundY(s, HV.x - f.roadX(s));
        pos.push(HV.x, (y > base - 0.7 && y < base + 0.35 ? y : base) + 0.025, HV.z);
        col.push(0, 0, 0, i === 0 || i === across - 1 ? 0 : alpha);
      }
    }
    for (let j = 0; j < RINGS.length - 1; j++) {
      for (let i = 0; i < across - 1; i++) {
        const a = first + j * across + i, b = a + 1, c = a + across, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  }
  if (!idx.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  // as for the welded meshes: it says nothing about where ground cover may not grow
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-1e3, -10, -1e3), new THREE.Vector3(1e3, 100, 1e3));
  // one instance: world.js counts instances of whatever it hides far off
  const mesh = new THREE.InstancedMesh(g, shadeMaterial, 1);
  mesh.setMatrixAt(0, M.identity());
  mesh.computeBoundingSphere();
  mesh.name = 'streetShade';
  mesh.renderOrder = 1;
  f.group.add(mesh);
  f.owned.push(g, mesh);
  f.detail.push(mesh);
}

/* ================================ dressing ================================ */
function roofThings(h, far, near, r) {
  const { style, x0, x1, z0, z1, side, top, ridge, pitched, base, kit } = h;
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2;
  const put = (list, name, m, extra) => list.push({ piece: piece(kit, name), m, ...extra });
  const at = (x, y, z, ry, sx, sy, sz) => local(base, x, y, z, ry, sx, sy, sz);
  const deck = h.deck, rx = (m = 0.8) => x0 + m + r() * Math.max(0, w - 2 * m), rz = (a, b) => z0 + d * (a + r() * (b - a));
  const kind = style.roof;
  if (!kind) return;
  if (kind === 'brit') {
    // tall stacks on the party walls; here and there an attic added under slate
    const y = pitched ? ridge - 0.6 : top + 0.25, zc = (z0 + z1) / 2;
    const attic = !pitched && r() < 0.4;
    if (attic) put(far, 'mansard', at(cx, top, z0 + d * 0.5, 0, w - 0.1, 2.2 + r() * 0.5, d - 0.7), { wall: tone(pick(r, ['#c8a080', '#e8e0d0', '#b07c68'])), roof: tone(pick(r, BACKS.brit.roofs)), cell: (r() * 400) | 0 });
    put(far, 'stack', at(x0 + 0.3, y + (attic ? 1.2 : 0), zc + 1 + (r() - 0.5) * 2, Math.PI / 2, 0.8 + r() * 0.4, 0.8 + r() * 0.45, 1));
    if (r() < 0.55) put(far, 'stack', at(x1 - 0.3, y - r() * 0.3 + (attic ? 1.2 : 0), zc - 1 - r(), Math.PI / 2, 0.7 + r() * 0.4, 0.75 + r() * 0.4, 1));
    if (r() < 0.55) put(near, 'aerial', at(rx(), y, zc, r() - 0.5, 1, 0.7 + r() * 0.5, 1));
    if (!pitched && !attic && r() < 0.6) put(far, 'lowParapet', at(cx, top, side - 0.05, 0, w, 0.5 + r() * 0.7, 1), { wall: tone(pick(r, ['#c8a080', '#ece4d4', '#a87060'])) });
    return;
  }
  if (kind === 'chimney' || kind === 'chimneyStone' || kind === 'med') {
    const name = kind === 'chimney' ? 'chimneyBrick' : kind === 'med' ? 'chimneyRender' : 'chimneyStone';
    const y = pitched ? ridge - 0.45 : deck + 0.6;
    const wall = tone(pick(r, ['#ecdcb8', '#e8c0a0', '#f0ead8', '#d8b890']));
    const zc = (z0 + z1) / 2;
    if (kind === 'med') { if (r() < 0.75) put(far, name, at(rx(0.6), y, zc + (r() - 0.5) * d * 0.3), { wall }); }
    else {
      put(far, name, at(x0 + 0.45, y, zc + (r() - 0.5), Math.PI / 2), { wall });
      if (r() < 0.6 && w > 3.6) put(far, name, at(x1 - 0.45, y - r() * 0.2, zc + (r() - 0.5), Math.PI / 2), { wall });
    }
    if (r() < 0.3) put(near, 'aerial', at(rx(), y - 0.4, zc, r() - 0.5, 1, 0.7 + r() * 0.4, 1));
    return;
  }
  if (pitched) { // a tiled or tin roof carries nothing but its aerial
    if (r() < 0.45) put(near, 'aerial', at(rx(), ridge - 0.25, (z0 + z1) / 2, r() * 2, 1, 0.6 + r() * 0.6, 1));
    return;
  }
  const wall = tone(pick(r, { viet: BACKS.viet.walls, nepal: BACKS.nepal.walls, india: BACKS.india.walls, thai: BACKS.thai.walls, balat: BACKS.balat.walls, sg: WHITEWASH, arab: BACKS.arab.walls, stone: BACKS.arab.walls }[kind] || WHITEWASH));
  const front = side - 0.08;
  if (kind === 'viet' || kind === 'nepal' || kind === 'thai') {
    // the room built on the roof later, under a tin lid
    let roomTop = deck;
    if (r() < 0.5 && d > 4) {
      const rw = w * (0.55 + r() * 0.42), rh = 2.1 + r() * 0.6, rd = Math.min(d * 0.45, 2.4 + r() * 1.4);
      const x = r() < 0.5 ? x0 + rw / 2 + 0.05 : x1 - rw / 2 - 0.05;
      put(far, 'roofRoom', at(x, deck - 0.05, z0 + rd / 2 + 0.35, 0, rw, rh, rd), { wall, roof: tone(pick(r, BACKS.nepal.roofs)), cell: (r() * 400) | 0 });
      roomTop = deck + rh * 1.04;
      if (r() < 0.55) put(far, 'tankSteel', at(x, roomTop, z0 + rd / 2 + 0.35, (r() - 0.5) * 0.3, 0.8, 0.8, 0.8));
    } else if (r() < 0.45) put(far, r() < 0.75 ? 'tankSteel' : 'solar', at(rx(), deck, rz(0.12, 0.3), (r() - 0.5) * 0.4));
    // what closes the front edge: a wall, a rail, or nothing
    const edge = r();
    if (edge < 0.3) put(far, 'lowParapet', at(cx, top, front, 0, w, 0.7 + r() * 0.8, 1), { wall });
    else if (edge < 0.65) put(near, 'rail', at(cx, deck, front, 0, w - 0.1, 0.9 + r() * 0.2, 1));
    if (r() < 0.45) put(near, 'pots', at(rx(1), deck, front - 0.45, 0, Math.min(1, w / 4), 0.8 + r() * 0.5, 1));
    if (r() < 0.3) put(near, 'washing', at(cx, deck, rz(0.55, 0.7), (r() - 0.5) * 0.2, Math.min(1, (w - 0.6) / 2.4), 1, 1));
    if (r() < 0.35) put(near, 'aerial', at(rx(0.4), roomTop === deck ? deck : deck, rz(0.3, 0.9), r() * 3, 1, 0.8 + r() * 0.9, 1));
    if (r() < 0.2) put(near, 'dish', at(rx(), deck, rz(0.5, 0.85), r() - 0.5));
  } else if (kind === 'india') {
    if (r() < 0.45) put(far, 'roofRoom', at(r() < 0.5 ? x0 + w * 0.25 : x1 - w * 0.25, deck - 0.05, z0 + 1.5, 0, w * 0.45, 2.3, 2.4), { wall, roof: tone('#b0a494'), cell: (r() * 400) | 0 });
    if (r() < 0.75) put(far, 'tankBlack', at(rx(0.9), deck, rz(0.35, 0.55), r()));
    if (r() < 0.35) put(far, 'tankBlack', at(rx(0.9), deck, rz(0.6, 0.75), r(), 0.8, 0.85, 0.8));
    if (r() < 0.45) put(near, 'washing', at(cx, deck, rz(0.7, 0.85), 0, Math.min(1.2, (w - 0.6) / 2.4), 1, 1));
    if (r() < 0.4) put(near, 'dish', at(rx(), deck, rz(0.3, 0.8), r() - 0.5));
    if (r() < 0.4) put(far, 'lowParapet', at(cx, top, front, 0, w, 0.6 + r() * 0.7, 1), { wall });
  } else if (kind === 'arab' || kind === 'stone') {
    if (r() < (kind === 'arab' ? 0.85 : 0.2)) put(far, r() < 0.6 ? 'tankWhite' : 'tankBlack', at(rx(0.9), deck, rz(0.15, 0.5), r()));
    if (r() < 0.55) put(near, 'dish', at(rx(), deck, rz(0.3, 0.8), r() * 1.2 - 0.6, 1, 1, 1));
    if (r() < 0.25) put(near, 'aerial', at(rx(0.4), deck, rz(0.2, 0.9), r() * 3));
    if (kind === 'arab' && r() < 0.35) put(far, 'roofRoom', at(x0 + w * 0.3, deck - 0.05, z0 + 1.4, 0, w * 0.45, 2.4, 2.2), { wall, roof: tone('#b8a888'), cell: (r() * 400) | 0 });
    if (r() < 0.4) put(far, 'lowParapet', at(cx, top, front, 0, w, 0.45 + r() * 0.6, 1), { wall });
  } else if (kind === 'balat' || kind === 'sg') {
    put(far, 'chimneyRender', at(rx(0.5), deck + 0.7, rz(0.3, 0.7)), { wall });
    if (r() < 0.45) put(near, 'dish', at(rx(), deck, rz(0.3, 0.8), r() - 0.5));
    if (r() < 0.4) put(near, 'aerial', at(rx(0.4), deck, rz(0.2, 0.9), r() * 3));
  }
}

// the pipe down the front corner, and what a party wall shows where the neighbour is lower
function wallThings(h, far, near, r) {
  const { style, x0, x1, z0, side, z1, top, base, kit, exposed } = h;
  const put = (list, name, m, extra) => list.push({ piece: piece(kit, name), m, ...extra });
  const pipe = tone(style.pipe);
  if (r() < 0.7) {
    const x = r() < 0.5 ? x0 + 0.11 : x1 - 0.11;
    put(near, 'pipe', local(base, x, 0, side, 0, 1, top, 1), { wall: pipe });
    put(near, 'pipeHead', local(base, x, top, side));
  }
  if (!style.flanks || z1 - z0 < 2.6) return;
  for (const s of [-1, 1]) {
    const from = exposed[s < 0 ? 0 : 1];
    if (top - from < 1.3) continue;
    const x = s < 0 ? x0 - 0.012 : x1 + 0.012, ry = (s * Math.PI) / 2;
    const len = side - z0 - 1.2, zAt = () => z0 + 0.6 + r() * len;
    const on = (y, z, sx = 1, sy = 1) => local(base, x, y, z, ry, sx, sy, 1);
    const kind = style.flanks;
    // the whole exposed wall first (never a patch of it): windows go over that
    const low = Math.max(0, from), mid = (z0 + side) / 2, deep = side - z0 - 0.08, finish = r();
    if (finish < (kind === 'old' ? 0.3 : 0.2)) put(near, 'brickWall', local(base, x, low, mid, ry, deep, top - low - 0.05, 1), { wall: tone(pick(r, ['#c4a898', '#b09888', '#d0b8a8'])) });
    else if (finish < 0.55) put(near, 'renderWall', local(base, x, low, mid, ry, deep, top - low - 0.05, 1), { wall: tone(pick(r, ['#b4aea0', '#c8c0ac', '#dcd4c0', '#d8c8a4', '#a8a49a'])) });
    if (kind === 'old') continue;
    if (r() < 0.6) for (let y = 3.4; y < top - 0.6; y += 3.1) if (y > low + 0.3) put(near, 'slabEdge', local(base, x + s * 0.004, y, mid, ry, deep, 1, 1));
    // openings stand in columns, as rooms and stairs are stacked: one column runs up every floor,
    // a second is cut here and there
    const columns = [z0 + 0.7 + r() * len * 0.4, z0 + 0.7 + len * (0.6 + r() * 0.4)];
    const name = kind === 'render' ? (r() < 0.65 ? 'sideShutter' : 'sideGrille') : kind === 'brick' ? 'sideWindow' : r() < 0.6 ? 'sideWindow' : 'sideGrille';
    const stair = r() < 0.75, size = 0.85 + r() * 0.3;
    for (let y = Math.max(from + 0.9, 1.9); y < top - 0.8; y += 3.05) {
      for (let c = 0; c < 2; c++) {
        if (c ? r() > 0.35 : !stair) continue;
        if (c && columns[1] - columns[0] < 1.3) continue;
        put(near, name, on(y, columns[c], size, size), { cell: (r() * 400) | 0 });
        if (r() < 0.2 && kind === 'viet') put(near, 'cooler', on(y - 0.85, columns[c] + (c ? -0.3 : 0.3)));
      }
    }
    if (r() < 0.5) {
      const z = side - 0.35 - r() * 0.3;
      put(near, 'pipe', local(base, x, Math.max(0, from), z, ry, 1.1, top - Math.max(0, from), 1), { wall: pipe });
    }
  }
}

const FOOT = (m, x0, x1, z0, z1) => {
  const e = m.elements;
  let ax = 1e9, bx = -1e9, az = 1e9, bz = -1e9;
  for (const x of [x0, x1]) {
    for (const z of [z0, z1]) {
      const px = e[0] * x + e[8] * z + e[12], pz = e[2] * x + e[10] * z + e[14];
      ax = Math.min(ax, px); bx = Math.max(bx, px); az = Math.min(az, pz); bz = Math.max(bz, pz);
    }
  }
  return [ax, bx, az, bz];
};
const clash = (boxes, b) => boxes.some((a) => b[0] < a[1] - 0.25 && b[1] > a[0] + 0.25 && b[2] < a[3] - 0.25 && b[3] > a[2] + 0.25);

// the roof deck of the flat ones, for what stands on it
const TOWN_TOP = { town_viet: 9.6, town_flat: 6.1, town_shed: 6.1 };
// how wide each back house is drawn
const TOWNS = { backViet: 'viet', backTin: 'tin', backTile: 'tile', backOld: 'old', backGrey: 'grey', backHanok: 'old', backBrick: 'slate', backMed: 'tile', backDutch: 'grey', backFlat: 'flat', backIndia: 'flat' };
const WIDTH = { town_old: 6.6, town_shed: 6, town_viet: 5, town_tin: 5.4, town_tile: 6.4, town_slate: 6.2, town_grey: 7, town_flat: 6, backViet: 4.6, backTin: 5.2, backTile: 6.4, backOld: 6.6, backGrey: 7, backHanok: 6.6, backBrick: 6, backMed: 6.2, backDutch: 5, backFlat: 6.2, backIndia: 5.4 };

// stands a house of the back on the ground at (s, d) if there is room and footing for it
function stand(f, far, taken, { s, d, yaw, sx, sy, name, set, r, street }) {
  if (Math.abs(d) < f.half + 3.5 || !f.free(s, d, 0.4) || !plot(f, s, d, 3)) return null;
  const px = f.roadX(s) + d;
  const m = new THREE.Matrix4().makeRotationY(yaw).scale(S3.set(sx, sy, 1)).setPosition(px, 0, f.zero - s);
  const half = WIDTH[name] / 2;
  const box = FOOT(m, -half, half, -3, 3);
  if (clash(taken, box)) return null;
  let low = 1e9, high = -1e9;
  for (const [ds, dd] of [[0, 0], [-2.5, -2.5], [2.5, 2.5], [-2.5, 2.5], [2.5, -2.5]]) {
    const y = f.groundY(s + ds, d + dd);
    low = Math.min(low, y); high = Math.max(high, y);
  }
  if (low < f.level + 0.25 || high - low > 3.5 || Math.abs(low - street) > 9) return null;
  m.elements[13] = low - 0.1;
  taken.push(box);
  far.push({ piece: piece(f.kit, name), m, wall: tone(pick(r, set.walls)), roof: tone(pick(r, set.roofs)), cell: (r() * 400) | 0 });
  return m;
}

// plain houses behind the street front: what shows over and between the roofs
function secondRow(f, h, far, back, taken, r) {
  const set = BACKS[h.style.back];
  if (!set || r() > Math.min(0.95, h.style.chance + (h.style.town ? 0.3 : 0))) return 0;
  const e = h.base.elements, yaw = Math.atan2(e[8], e[10]);
  let depth = h.z0, built = 0;
  for (let row = 0; row < 2; row++) {
    if (row && r() > (h.style.town ? 0.8 : 0.45)) break;
    let name = pick(r, set.kinds);
    // behind a closed row, or a second row anywhere, hardly more than the roof shows
    if (row || h.style.town) name = `town_${TOWNS[name]}`;
    const wp = WIDTH[name];
    const gap = row ? 1 + r() * 2.5 : 0.4 + r() * 1.2, z = depth - gap - 3.2;
    // where the front is wide, two stand side by side; in a town they touch as the fronts do
    const n = Math.max(1, Math.round(h.wide / wp));
    for (let i = 0; i < n; i++) {
      const x = h.x0 + ((i + 0.5) * (h.x1 - h.x0)) / n + (row ? (r() - 0.5) * 1.6 : 0);
      const sx = clamp((h.wide / n / wp) * (h.style.town ? 0.98 + r() * 0.05 : 0.85 + r() * 0.2), 0.72, 1.6);
      const sy = (row ? 0.98 : 0.8) + r() * 0.36;
      const px = e[0] * x + e[8] * z + e[12], pz = e[2] * x + e[10] * z + e[14];
      const s = f.zero - pz, d = px - f.roadX(s);
      const m = stand(f, back, taken, { s, d, yaw: yaw + (r() - 0.5) * 0.08, sx, sy, name, set, r, street: e[13] });
      if (!m) continue;
      f.reserve(s - (wp * sx) / 2, s + (wp * sx) / 2, d - 3.2, d + 3.2);
      if (r() < 0.35 && h.style.roof === 'viet') far.push({ piece: piece(f.kit, h.style.town ? 'town_tank' : 'tankSteel'), m: local(m, (r() - 0.5) * 2, TOWN_TOP[name] || (name === 'backViet' ? 9.6 : 6.45), -1) });
      built++;
    }
    depth = z - 3;
  }
  return built;
}

// beyond that: roofs and upper windows as far as the town goes, or the city would end at its own back doors
const GREY = new THREE.Color('#aca89e'), dusted = new Map();
const dusty = (c) => dusted.get(c) || dusted.set(c, c.clone().lerp(GREY, 0.38)).get(c);
function townBehind(f, houses, far, taken) {
  let built = 0;
  for (const side of [-1, 1]) {
    const own = houses.filter((h) => h.side === side && h.style.town && BACKS[h.style.back]);
    // only behind a street that really is built up
    if (own.reduce((a, h) => a + h.wide, 0) < f.length * 0.45) continue;
    const { style, base } = own[0], set = BACKS[style.back], street = base.elements[13];
    const front = own.reduce((a, h) => a + Math.abs(h.d), 0) / own.length;
    const r = rand(f.s0 + 0.5, side * 71);
    for (let off = 25, row = 0; off < style.town; off += 11 + row * 2.2, row++) {
      for (let at = (row % 2) * 4; at < f.length - 1; at += 8.2) {
        if (r() < 0.14) continue; // yards, lanes and gaps
        const kind = style.back === 'viet' && r() < 0.3 ? 'backTin' : pick(r, set.kinds);
        let name = `town_${TOWNS[kind]}`;
        if (name === 'town_flat' && r() < 0.45) name = 'town_shed';
        const s = f.s0 + at + r() * 2.4, d = side * (front + off + (r() - 0.5) * 7);
        const sx = 0.85 + r() * 0.45, sy = 0.7 + r() * r() * (style.back === 'viet' || style.back === 'brit' ? 0.9 : 0.6);
        const yaw = (side > 0 ? -Math.PI / 2 : Math.PI / 2) + (r() < 0.25 ? Math.PI / 2 : 0) + (r() - 0.5) * 0.16;
        const m = stand(f, far, taken, { s, d, yaw, sx, sy, name, set, r, street });
        if (!m) continue;
        // sun and rain take the colour out of what nobody repaints for the street
        const last = far[far.length - 1];
        last.wall = dusty(last.wall);
        if ((style.roof === 'viet' || style.roof === 'india') && (name === 'town_viet' || name === 'town_flat') && r() < 0.3) {
          far.push({ piece: piece(f.kit, 'town_tank'), m: local(m, (r() - 0.5) * 2, TOWN_TOP[name], -0.5 - r()) });
        }
        f.reserve(s - 3, s + 3, d - 3, d + 3);
        built++;
      }
    }
  }
  return built;
}

export function dressStreet(f) {
  const route = f.route, kit = f.kit;
  const houses = [], taken = [];
  warm(kit);
  for (const [name, items] of Object.entries(f.lists)) {
    const part = route.part(name);
    if (!part || part.shared || part.detail) continue;
    const style = styleOf(name);
    if (!style) { // other built things only take up room
      const g = part.geometry, b = g.boundingBox || (g.computeBoundingBox(), g.boundingBox);
      if (b.max.y > 1.5 && b.max.x - b.min.x > 1.5 && b.max.z - b.min.z > 1.5 && !/tree|palm|leaf|plant|bush|forest|rock|karst|tower|wire|cable|lantern/i.test(name)) for (const it of items) taken.push(FOOT(it.m, b.min.x, b.max.x, b.min.z, b.max.z));
      continue;
    }
    const info = measure(part.geometry, NAMES);
    if (!info || info.w > 30) continue;
    paintable(part.geometry, style.paint);
    if (part.lod) paintable(part.lod, style.paint);
    for (const item of items) {
      const e = item.m.elements, s = f.zero - e[14], d = e[12] - f.roadX(s);
      houses.push({ name, item, style, part, info, s, d, side: d < 0 ? -1 : 1, row: 0 });
    }
    f.lists[name] = [];
  }
  if (!houses.length) return;
  closeRows(f, houses, taken);
  houses.sort((a, b) => a.side - b.side || a.row - b.row || a.s - b.s);

  const count = new Map();
  for (const h of houses) count.set(h.name, (count.get(h.name) || 0) + 1);
  let prev = null;
  for (const h of houses) {
    const r = h.r = rand(h.s, h.d), { style, info } = h;
    const near = prev && prev.side === h.side && prev.row === h.row && h.s - prev.s < 16 ? prev : null;
    // Each build costs a draw call, so a chunk uses one build of each house (swapping from chunk to
    // chunk and name to name); only where a house is repeated many times are both builds used at once.
    let v = (f.k + [...h.name].reduce((a, c) => a + c.charCodeAt(0), 0)) & 1;
    if (count.get(h.name) > 9) v = near && near.name === h.name ? 1 - near.v : r() < 0.5 ? 1 : 0;
    const t = v ? twin(route, h.name, style, h.part, info) : null;
    h.v = t ? 1 : 0;
    const rise = t?.rise || 0, flip = t?.mirrored;
    // its own height and setback; a neighbour of the same build never gets the same ones
    let k = style.k[0] + r() * (style.k[1] - style.k[0]);
    if (near && Math.abs(k - near.k) < 0.025) k = k > (style.k[0] + style.k[1]) / 2 ? k - 0.04 : k + 0.04;
    h.k = k;
    h.set = style.set && r() < 0.6 ? r() * style.set : 0;
    const base = h.base = local(h.item.m, 0, 0, -h.set, 0, 1, k, 1);
    h.x0 = flip ? -info.x1 : info.x0; h.x1 = flip ? -info.x0 : info.x1;
    let house = base;
    if (h.growLo || h.growHi) {
      // the walls go from here to here along the street; the build may be mirrored, the plot is not
      const a = (h.dir * (h.lo - h.growLo - h.s)) / h.sx, b = (h.dir * (h.hi + h.growHi - h.s)) / h.sx;
      const sx = Math.abs(b - a) / (h.x1 - h.x0), tx = Math.min(a, b) - h.x0 * sx;
      house = local(base, tx, 0, 0, 0, sx, 1, 1);
      h.x0 = Math.min(a, b); h.x1 = Math.max(a, b);
    }
    h.item.m = house;
    if (h.growLo || h.growHi) h.s += (h.growHi - h.growLo) / 2;
    h.z0 = info.z0; h.z1 = info.z1; h.sideZ = info.side;
    h.top = info.H + rise; h.deck = info.deck + rise; h.ridge = info.ridge + rise; h.pitched = info.pitched;
    h.kit = kit;
    const e = base.elements;
    h.wide = (h.x1 - h.x0) * Math.hypot(e[0], e[2]);
    h.roofY = e[13] + h.top * Math.hypot(e[4], e[5], e[6]);
    (f.lists[t ? `${h.name}~v` : h.name] ||= []).push(h.item);
    taken.push(FOOT(base, h.x0, h.x1, h.z0, h.z1));
    prev = h;
  }

  const far = [], small = [], back = [];
  for (let i = 0; i < houses.length; i++) {
    const h = houses[i], r = h.r, e = h.base.elements;
    // which flank shows: the one over a lower neighbour, or over a gap
    const plusIsAhead = -e[2] > 0; // local +x points to greater s
    const flank = (dir) => { // dir: -1 lower s, +1 higher s
      const n = houses[i + dir];
      const beside = n && n.side === h.side && n.row === h.row && Math.abs(n.s - h.s) - (n.wide + h.wide) / 2 < 1.1;
      if (!beside) return 0.5;
      return Math.max(0, (n.roofY - e[13]) / h.k + 0.15);
    };
    h.exposed = plusIsAhead ? [flank(-1), flank(1)] : [flank(1), flank(-1)];
    const side = h.sideZ;
    const info = { ...h, side };
    roofThings(info, far, small, r);
    wallThings(info, far, small, r);
    const built = h.built = route.parts[h.v ? `${h.name}~v` : h.name]?.geometry;
    if (built) habits(h, built, small, rand(h.s + 0.7, h.d));
    if (h.set > 0.3) far.push({ piece: piece(kit, 'apron'), m: local(h.base, (h.x0 + h.x1) / 2, 0, h.z1 + h.set / 2 + 0.1, 0, h.wide, 1, h.set + 0.5) });
    // a sagging wire to the house next door
    const n = houses[i + 1];
    if (h.style.cables && r() < h.style.cables && n && n.side === h.side && n.row === h.row && n.s - h.s < 14) {
      const end = (q) => {
        const m = q.base.elements, x = (q.x0 + q.x1) / 2, z = q.z1 - 0.3, y = q.top - 0.4 - r() * 0.8;
        const px = m[0] * x + m[4] * y + m[8] * z + m[12], py = m[1] * x + m[5] * y + m[9] * z + m[13], pz = m[2] * x + m[6] * y + m[10] * z + m[14];
        const s = f.zero - pz;
        return [s, px - f.roadX(s), py];
      };
      f.cable(end(h), end(n), { sag: 0.3 + r() * 0.6, radius: 0.014, parts: 6, color: '#151515' });
    }
  }
  let behind = 0;
  for (const h of houses) behind += secondRow(f, h, far, back, taken, h.r);
  behind += townBehind(f, houses, back, taken);
  for (const [name, list] of Object.entries(f.lists)) if (!list.length) delete f.lists[name];

  const opts = { tiles: TILES, fitted: FITTED };
  // (the houses behind cast no shadow: it would double their cost and nobody sees it)
  for (const [list, name, close, shadow] of [[far, 'streetRoofs', false, true], [back, 'streetBacks', false, false], [small, 'streetThings', true, false]]) {
    const geometry = weld(list, opts);
    if (!geometry) continue;
    // one instance, so that it shares the houses' shader and fits the world's handling of detail meshes
    const mesh = new THREE.InstancedMesh(geometry, kit.material, 1);
    mesh.setMatrixAt(0, M.identity());
    mesh.computeBoundingSphere();
    // it spans the chunk, so it says nothing about where ground cover may not grow (ground-cover.js
    // skips what is this wide; the plots are reserved above)
    geometry.boundingBox = new THREE.Box3(new THREE.Vector3(-1e3, -10, -1e3), new THREE.Vector3(1e3, 100, 1e3));
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = shadow;
    f.group.add(mesh);
    f.owned.push(geometry, mesh);
    if (close) f.detail.push(mesh);
  }
  footShade(f, houses);
  return { houses: houses.length, behind };
}
