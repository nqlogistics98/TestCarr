// Turns rows of identical houses into a street built by many hands. src/places/engine.js calls
// dressStreet(frame) once a chunk's houses have been placed (see wip/reports/shapes.md):
//  - every other house is built mirrored and a storey higher or lower (facades-variants.js);
//  - each one gets its own height, setback and repaint;
//  - roofs get the things that belong there, exposed party walls get windows, pipes and patches;
//  - a second row of plain houses stands behind, so the street has depth.
// Everything added to a chunk is welded into two meshes (roofs and backs; small things, dropped far off).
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
  brit: { kinds: ['backBrick'], walls: ['#b0705a', '#c8a478', '#9c6450', '#d0bc98', '#a88470'], roofs: ['#54585e', '#646870', '#4c4a4c'] },
  med: { kinds: ['backMed'], walls: ['#ecd8a8', '#e8b890', '#f0e8d4', '#d8a080', '#e8c880'], roofs: ['#b85c38', '#c87048', '#a85030', '#c08060'] },
  dutch: { kinds: ['backDutch'], walls: ['#a86050', '#8c4c40', '#b88060', '#70544c', '#c8b090'], roofs: ['#b05c3c', '#54585e', '#8c4838'] },
  arab: { kinds: ['backFlat'], walls: ['#d8bc90', '#cca878', '#e8d4ac', '#c8a080', '#e4dcc8'], roofs: ['#ffffff'] },
  jaipur: { kinds: ['backIndia'], walls: ['#e09880', '#d88870', '#e8a890', '#d0806c'], roofs: ['#ffffff'] },
  india: { kinds: ['backIndia', 'backFlat'], walls: ['#e8d4b0', '#d89888', '#b8ccd8', '#e8c070', '#d8d0c0', '#c0d4b8'], roofs: ['#ffffff'] },
  nepal: { kinds: ['backTin', 'backFlat'], walls: ['#e8d8c0', '#d89880', '#c8d0c0', '#e8b870', '#b8c4d4'], roofs: ['#3c6ca4', '#a84438', '#4c8464', '#8a9094'] },
  balat: { kinds: ['backTile', 'backBrick'], walls: ['#e88868', '#e8c060', '#90b8a0', '#c87890', '#e8e0d0', '#80a0c0'], roofs: ['#b85c38', '#a85038', '#c07050'] },
  thai: { kinds: ['backViet', 'backTin'], walls: ['#e4dccc', '#c8d4d0', '#e8c8b0', '#d8d8d0', '#bcc8b4'], roofs: ['#8a9094', '#a84a38', '#4a6c90'] },
  singapore: { kinds: ['backTile'], walls: WHITEWASH, roofs: ['#b85c38', '#a85038', '#94503c'] },
};

// set: how far a front may stand back; k: height spread; paint: repaint strength; storey: a floor more or less
const house = (o) => ({ set: 0, k: [0.96, 1.05], paint: 0.6, mirror: true, storey: false, roof: null, flanks: false, back: null, chance: 0.75, cables: 0, pipe: '#8a8e90', ...o });
const STYLES = [
  [/^(sg|hl|dn|hv)_house\d/, house({ set: 0.8, k: [0.93, 1.09], paint: 0.8, storey: true, roof: 'viet', flanks: 'viet', back: 'viet', cables: 0.35 })],
  [/^dl_house\d/, house({ set: 0.7, k: [0.94, 1.08], paint: 0.8, storey: true, roof: 'viet', flanks: 'viet', back: 'vietTile', cables: 0.2 })],
  [/^sp_hotel\d/, house({ set: 0.6, k: [0.93, 1.1], paint: 0.8, storey: true, roof: 'viet', flanks: 'viet', back: 'vietTile', chance: 0.6, cables: 0.3 })],
  [/^vn1_house\d/, house({ k: [0.95, 1.06], paint: 0.15, back: 'oldTown', chance: 0.55, flanks: 'old', pipe: '#6a5a48' })],
  [/^vn1_village\d/, house({ paint: 0.4, set: 0.4 })],
  [/^sg_colonial\d/, house({ k: [0.99, 1.02], paint: 0.2, mirror: false, back: 'viet', chance: 0.5 })],
  [/^(dl|sp)_villa\d/, house({ set: 0.5, paint: 0.6, roof: 'chimney' })],
  [/^sh_(shop|lane)\d/, house({ k: [0.97, 1.04], paint: 0.35, back: 'greyTile', flanks: 'brick', pipe: '#3a3c40' })],
  [/^se_hanok/, house({ set: 0.3, k: [0.96, 1.07], paint: 0.25, back: null })],
  [/^sg_shop\d/, house({ k: [0.97, 1.05], paint: 0.4, roof: 'sg', back: 'singapore', flanks: 'render', cables: 0 })],
  [/^bk_shop\d/, house({ set: 0.6, k: [0.93, 1.09], paint: 0.8, storey: true, roof: 'thai', flanks: 'viet', back: 'thai', cables: 0.6 })],
  [/^kb_shop\d/, house({ set: 0.6, k: [0.93, 1.09], paint: 0.8, roof: 'thai', flanks: 'viet', back: 'thai', chance: 0.4, cables: 0.4 })],
  [/^(gl_shop|gl_house|gw_house)/, house({ set: 0.4, paint: 0.35, back: 'greyTile', chance: 0.4, flanks: 'render' })],
  [/^enl_(pastel|terrace|shop)\d?/, house({ k: [0.95, 1.07], paint: 0.25, roof: 'brit', back: 'brit', flanks: 'brick', pipe: '#1c1e20' })],
  [/^enh_(cottage|house)/, house({ set: 0.6, paint: 0.3, roof: 'chimneyStone' })],
  [/^ecz_(house|low)\d?/, house({ k: [0.95, 1.07], paint: 0.3, roof: 'chimney', back: 'med', chance: 0.6, pipe: '#3a3c40' })],
  [/^eno_(white|red|red2|ochre|barn)$/, house({ k: [0.95, 1.06], paint: 0.15 })],
  [/^ech_chalet\d/, house({ k: [0.94, 1.07], paint: 0, roof: 'chimneyStone' })],
  [/^eut_house\d/, house({ k: [0.95, 1.08], paint: 0.45, roof: 'chimney', back: 'dutch', chance: 0.6, pipe: '#2a2c2e' })],
  [/^ts_(casa|borgo)\d/, house({ set: 0.35, k: [0.94, 1.08], paint: 0.5, roof: 'med', back: 'med', flanks: 'render', pipe: '#7a5a44' })],
  [/^pv_(house|shop)\d/, house({ set: 0.35, k: [0.94, 1.08], paint: 0.5, roof: 'med', back: 'med', flanks: 'render', chance: 0.4, pipe: '#7a5a44' })],
  [/^dm_(h|shop)\d/, house({ set: 0.3, k: [0.94, 1.07], paint: 0.2, roof: 'med', back: 'med', chance: 0.45, flanks: 'render', pipe: '#7a6a5a' })],
  [/^bc_(e|shop)\d/, house({ k: [0.97, 1.03], paint: 0.25, roof: 'balat', pipe: '#3a3c40' })],
  [/^bc_g\d/, house({ k: [0.93, 1.08], paint: 0.45, roof: 'balat', back: 'med', chance: 0.4, flanks: 'render', pipe: '#5a5c60' })],
  [/^lx_h\d/, house({ set: 0.3, k: [0.94, 1.08], paint: 0.3, roof: 'med', flanks: 'render', pipe: '#6a4c3c' })],
  // the cliff towns: pots, cats and vines are placed against these walls, so they are not mirrored
  [/^am_(h|shop)\d/, house({ k: [0.96, 1.05], paint: 0.2, roof: 'med', mirror: false })],
  [/^sn_h\d/, house({ k: [0.97, 1.04], paint: 0, mirror: false })],
  [/^ag_haveli\d/, house({ k: [0.93, 1.1], paint: 0.6, roof: 'india', back: 'india', flanks: 'render', cables: 0.5 })],
  [/^jp_shop\d/, house({ k: [0.95, 1.08], paint: 0.2, roof: 'india', back: 'jaipur', cables: 0.3 })],
  [/^is_(balat|yali)\d/, house({ set: 0.3, k: [0.93, 1.09], paint: 0.6, storey: true, roof: 'balat', back: 'balat', flanks: 'render', cables: 0.3, pipe: '#4a4c50' })],
  [/^np_shop\d/, house({ set: 0.6, k: [0.93, 1.1], paint: 0.8, storey: true, roof: 'nepal', flanks: 'viet', back: 'nepal', cables: 0.6 })],
  [/^np_house\d/, house({ set: 0.4, paint: 0.5 })],
  [/^cp_house\d/, house({ set: 0.5, paint: 0.2, roof: 'stone', back: 'arab', chance: 0.4 })],
  [/^wr_house\d/, house({ set: 0.5, paint: 0.4, roof: 'arab' })],
  [/^du_house\d/, house({ set: 0.5, k: [0.93, 1.1], paint: 0.35, roof: 'arab', back: 'arab' })],
  [/^du_souk\d/, house({ paint: 0.3, mirror: false, back: 'arab', chance: 0.6 })],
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
    if (i < (geometry.userData.signStart ?? fex.count) && (name === 'plaster' || name === 'concrete' || name === 'brick' || name === 'stone')) out[i * 3 + 2] = strength * (name === 'plaster' ? 1 : 0.4);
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

// plain houses behind the street front: what shows over and between the roofs
function secondRow(f, h, far, taken, r) {
  const set = BACKS[h.style.back];
  if (!set || r() > h.style.chance) return 0;
  const { base, kit } = h, e = base.elements;
  const yaw = Math.atan2(e[8], e[10]);
  let depth = h.z0;
  let built = 0;
  for (let row = 0; row < 2; row++) {
    if (row && r() > 0.45) break;
    const kind = pick(r, set.kinds), q = piece(kit, kind);
    const sx = 0.82 + r() * 0.35, sy = (row ? 1.02 : 0.82) + r() * 0.34;
    const gap = row ? 1.5 + r() * 4 : 0.5 + r() * 2.2;
    const z = depth - gap - 3.2;
    const x = (h.x0 + h.x1) / 2 + (r() - 0.5) * 2.4;
    const px = e[0] * x + e[8] * z + e[12], pz = e[2] * x + e[10] * z + e[14];
    const s = f.zero - pz, d = px - f.roadX(s);
    if (Math.abs(d) < f.half + 3.5 || !f.free(s, d, 1)) break;
    const m = new THREE.Matrix4().makeRotationY(yaw + (r() - 0.5) * 0.12).scale(S3.set(sx, sy, 1)).setPosition(px, 0, pz);
    const box = FOOT(m, -3.1, 3.1, -3, 3);
    if (clash(taken, box)) break;
    let low = 1e9, high = -1e9;
    for (const [ds, dd] of [[0, 0], [-2.5, -2.5], [2.5, 2.5], [-2.5, 2.5], [2.5, -2.5]]) {
      const y = f.groundY(s + ds, d + dd);
      low = Math.min(low, y); high = Math.max(high, y);
    }
    if (low < f.level + 0.25 || high - low > 3.5 || Math.abs(low - e[13]) > 7) break;
    m.elements[13] = low - 0.1;
    taken.push(box);
    far.push({ piece: q, m, wall: tone(pick(r, set.walls)), roof: tone(pick(r, set.roofs)), cell: (r() * 400) | 0 });
    f.reserve(s - 3.2, s + 3.2, d - 3.2, d + 3.2);
    if (r() < 0.35 && h.style.roof === 'viet') far.push({ piece: piece(kit, 'tankSteel'), m: local(m, (r() - 0.5) * 2, 6.45 + (kind === 'backViet' ? 3.2 : 0), -1) });
    depth = z - 3;
    built++;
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
      houses.push({ name, item, style, part, info, s, d, side: d < 0 ? -1 : 1, row: Math.round(Math.abs(d) / 7) });
    }
    f.lists[name] = [];
  }
  if (!houses.length) return;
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
    h.item.m = base;
    h.x0 = flip ? -info.x1 : info.x0; h.x1 = flip ? -info.x0 : info.x1;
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

  const far = [], small = [];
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
  for (const h of houses) behind += secondRow(f, h, far, taken, h.r);
  for (const [name, list] of Object.entries(f.lists)) if (!list.length) delete f.lists[name];

  const opts = { tiles: TILES, fitted: FITTED };
  for (const [list, name, close] of [[far, 'streetRoofs', false], [small, 'streetThings', true]]) {
    const geometry = weld(list, opts);
    if (!geometry) continue;
    // one instance, so that it shares the houses' shader and fits the world's handling of detail meshes
    const mesh = new THREE.InstancedMesh(geometry, kit.material, 1);
    mesh.setMatrixAt(0, M.identity());
    mesh.computeBoundingSphere();
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = !close;
    f.group.add(mesh);
    f.owned.push(geometry, mesh);
    if (close) f.detail.push(mesh);
  }
  return { houses: houses.length, behind };
}
