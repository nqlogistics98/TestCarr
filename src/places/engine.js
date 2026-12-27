// Runs one destination: its road, ground, planting, buildings, set pieces and their lifetime.
// Nothing here knows about any particular place; everything comes from the pack's data.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeKit, Builder } from './kit.js';
import { sides, flat, hash, rng, noise, clamp01, smooth, lerp } from './terrain.js';
import { WONDERS } from '../wonders.js';
import { weatherize } from '../weather.js';
import { addRoadSigns } from '../signs-road.js';
import { Terrain, columns } from '../ground-terrain.js';
import { reading } from '../ground.js';
import { coverLater } from '../ground-cover.js';
import { plantScans } from '../scans.js';
import { dressStreet } from '../facades.js';

export const CHUNK = 80;
const STEP = 20;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WHITE = new THREE.Color('#ffffff');
const WOODS = ['fir', 'pine', 'broad', 'olive'];
const SOUTHERN = ['Ý', 'Pháp', 'Tây Ban Nha', 'Hy Lạp', 'Bồ Đào Nha', 'Croatia'];
const TIME_KEYS = ['sunset', 'night', 'dawn', 'day']; // same order as TIMES in sky.js
const WEATHER_KEYS = ['clear', 'overcast', 'rain', 'storm', 'snow', 'fog']; // WEATHERS in weather.js
const MPH = 1.609344;

export async function loadRoute(def, assets, lib) {
  const t0 = performance.now();
  const kit = makeKit(assets);
  const made = (await def.init(assets, kit)) || {};
  await kit.breathe();
  const route = new Route(def, made, kit, lib, assets);
  route.timing.init = Math.round(performance.now() - t0);
  return route;
}

/* ================================ placing things ================================ */
// What populate() and event builders receive. Every s is an absolute route distance in metres.
class Frame {
  constructor(route, zero, seed) {
    this.route = route;
    this.zero = zero; // route distance that maps to local z = 0
    this.kit = route.kit;
    this.assets = route.assets;
    this.half = route.half;
    this.keep = route.keep;
    this.level = route.level;
    this.group = new THREE.Group();
    this.owned = [];
    this.detail = [];
    this.lists = {};
    this.cables = new Map();
    this.reserved = [];
    // read by world.js: trees go into its forest, scanned rocks have their own level of detail
    this.plants = [];
    this.rocks = [];
    this.rnd = rng(seed);
  }

  roadX(s) { return this.route.roadX(s); }
  roadY(s) { return this.route.roadY(s); }
  groundY(s, d) { return this.route.surfaceY(s, d); }
  pos(s, d, y) { return V(this.roadX(s) + d, y ?? this.groundY(s, d), -(s - this.zero)); }
  slope(s) { return (this.roadX(s + 1) - this.roadX(s - 1)) / 2; }
  heading(s) { return -Math.atan(this.slope(s)); }
  // rotation that turns a model's front (+z) towards the road from the given side (-1 left, 1 right)
  facing(s, side) { return side > 0 ? Math.atan2(-1, -this.slope(s)) : Math.atan2(1, this.slope(s)); }

  turn(s, d, rot, face) {
    if (face === 'road') return this.facing(s, Math.sign(d) || 1) + rot;
    if (face === 'driver') return this.heading(s) + rot; // front towards on-coming eyes
    if (face === 'along') return this.heading(s) + Math.PI + rot; // front points down the road
    return rot;
  }

  put(name, s, d, { y, rot = 0, face, scale = 1, color, sink = 0, tilt = 0 } = {}) {
    if (!this.route.part(name)) return this.route.warn(`unknown part "${name}"`);
    const o = this.route.dummy;
    o.position.copy(this.pos(s, d, y)); o.position.y -= sink;
    o.rotation.set(0, this.turn(s, d, rot, face), tilt, 'YXZ');
    if (Array.isArray(scale)) o.scale.set(...scale); else o.scale.setScalar(scale);
    o.updateMatrix();
    (this.lists[name] ||= []).push({ m: o.matrix.clone(), color: color && new THREE.Color(color) });
  }

  add(object, s, d, { y, rot = 0, face } = {}) {
    object.position.copy(this.pos(s, d, y));
    object.rotation.y = this.turn(s, d, rot, face);
    this.group.add(object);
    return object;
  }

  // a one-off mesh from a Builder function, placed like add(); disposed with the chunk or event
  build(fn, s, d, opts) {
    const b = new Builder();
    fn(b);
    const [geometry, material] = b.part(this.kit);
    this.owned.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return this.add(mesh, s, d, opts);
  }

  // sagging cable or rope between two points given as [s, d, y]
  cable(a, b, { sag = 0.5, radius = 0.015, color = '#1a1a1c', parts = 10 } = {}) {
    const p = this.pos(...a), q = this.pos(...b);
    const pts = Array.from({ length: parts + 1 }, (_, i) => {
      const t = i / parts, v = p.clone().lerp(q, t);
      v.y -= sag * 4 * t * (1 - t);
      return v;
    });
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), parts, radius, 3);
    if (!this.cables.has(color)) this.cables.set(color, []);
    this.cables.get(color).push(geo);
    return pts;
  }

  // keeps planting out of a rectangle
  reserve(s0, s1, d0, d1) { this.reserved.push([Math.min(s0, s1), Math.max(s0, s1), Math.min(d0, d1), Math.max(d0, d1)]); }
  free(s, d, r = 0) { return !this.reserved.some((q) => s > q[0] - r && s < q[1] + r && d > q[2] - r && d < q[3] + r); }
  own(x) { this.owned.push(x); return x; }

  // turns the collected put() calls into instanced meshes
  realise() {
    for (const [name, items] of Object.entries(this.lists)) {
      const part = this.route.part(name);
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, items.length);
      const tinted = items.some((it) => it.color) || part.color;
      items.forEach((it, i) => {
        mesh.setMatrixAt(i, it.m);
        if (tinted) mesh.setColorAt(i, it.color || part.color || WHITE);
      });
      mesh.computeBoundingSphere();
      mesh.castShadow = part.castShadow !== false && !part.detail;
      mesh.receiveShadow = part.receiveShadow !== false;
      mesh.name = name;
      // a lighter model of the same thing for chunks further off
      if (!part.detail && part.lod) { mesh.userData.near = part.geometry; mesh.userData.lod = part.lod; }
      if (part.detail || part.lod) {
        // Knee-high things (a tuft, a lupin) are a pixel or two a quarter of a kilometre off: they end,
        // or take their light model, two stretches ahead instead of four.
        if (knee(part.geometry, items)) mesh.userData.reach = 2;
        this.detail.push(mesh);
      }
      this.group.add(mesh);
      this.owned.push(mesh);
    }
    this.lists = {};
    // all the wires of a chunk or event draw as one
    for (const [color, list] of this.cables) {
      const geo = mergeGeometries(list);
      list.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(geo, this.route.cableMaterial(color));
      mesh.name = 'cables';
      this.group.add(mesh);
      this.owned.push(geo);
    }
    this.cables.clear();
    this.group.traverse((o) => { if (o.material) weatherize(o.material, o.userData.road === true); });
    return this;
  }
}

// true when no instance of this geometry is more than a metre and a half in any direction
function knee(geometry, items) {
  const box = geometry.boundingBox || (geometry.computeBoundingBox(), geometry.boundingBox);
  const size = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z);
  return items.every((it) => size * it.m.getMaxScaleOnAxis() < 1.5);
}

// the bytes a built set piece holds in its own buffers
function weigh(frame) {
  let bytes = 0;
  for (const o of frame.owned) {
    if (o.isBufferGeometry) {
      for (const a of Object.values(o.attributes)) bytes += (a.data?.array || a.array).byteLength;
      bytes += o.index?.array.byteLength || 0;
    } else if (o.instanceMatrix) bytes += o.instanceMatrix.array.byteLength;
  }
  return bytes;
}
const AHEAD_BYTES = 120e6; // the most that set pieces built ahead may hold

/* ================================ road surface ================================ */
function roadTexture(road, half, tex) {
  const width = half * 2, W = 1024, H = Math.min(2048, Math.round((W * 20) / width)), ppm = W / width;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const tile = (img, metres) => {
    const s = metres * ppm, t = (metres * H) / 20;
    for (let y = 0; y < H; y += t) for (let x = 0; x < W; x += s) g.drawImage(img, x, y, s + 1, t + 1);
  };
  const surface = road.surface || 'asphalt', py = H / 20; // pixels per metre along the road
  const r = rng(97);
  if (surface === 'asphalt') tile(tex.asphalt.image, 5);
  else if (surface === 'concrete') {
    tile(tex.concrete.image, 4);
    g.fillStyle = 'rgba(35,32,28,.5)';
    for (let y = 0; y < H; y += 5 * py) g.fillRect(0, y, W, 3);
    g.fillRect(W / 2 - 2, 0, 4, H);
  } else if (surface === 'setts' || surface === 'cobble' || surface === 'brick') {
    g.fillStyle = surface === 'brick' ? '#5a3328' : '#4b4843'; g.fillRect(0, 0, W, H);
    const sw = (surface === 'brick' ? 0.22 : 0.18) * ppm, sh = (surface === 'brick' ? 0.11 : 0.16) * py;
    for (let row = 0, y = 0; y < H; row++, y += sh) {
      for (let x = -(row % 2) * sw * 0.5; x < W; x += sw) {
        const k = 0.75 + r() * 0.45;
        g.fillStyle = surface === 'brick' ? `rgb(${150 * k | 0},${82 * k | 0},${62 * k | 0})` : `rgb(${128 * k | 0},${122 * k | 0},${114 * k | 0})`;
        g.beginPath(); g.roundRect(x + 1.5, y + 1.5, sw - 3, sh - 3, surface === 'cobble' ? sh * 0.45 : 3); g.fill();
      }
    }
  } else { // gravel, dirt, laterite, sand, snow
    tile(surface === 'sand' ? tex.sand.image : tex.ground.image, 4);
    const veil = { gravel: 'rgba(150,143,132,.55)', dirt: 'rgba(140,108,74,.45)', laterite: 'rgba(172,84,48,.6)', sand: 'rgba(214,178,128,.35)', snow: 'rgba(226,232,240,.85)' }[surface];
    g.fillStyle = veil; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,245,225,.3)' : 'rgba(30,22,14,.3)';
      g.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 4);
    }
  }
  if (road.tint) { g.globalCompositeOperation = 'multiply'; g.fillStyle = road.tint; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  const lanes = road.lanes, lw = road.laneWidth * ppm, mid = W / 2;
  // wheels polish two tracks in every lane
  for (let i = 0; i < lanes; i++) {
    const centre = mid + (i - (lanes - 1) / 2) * lw;
    for (const off of [-0.8, 0.8]) {
      const x = centre + off * ppm, w = 0.35 * ppm, grad = g.createLinearGradient(x - w, 0, x + w, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(0.5, 'rgba(0,0,0,.2)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad; g.fillRect(x - w, 0, w * 2, H);
    }
  }
  const WHITE_PAINT = '#cfccc4', YELLOW = '#c49430';
  const line = (x, style, color, w = 0.12) => {
    g.fillStyle = color;
    if (style === 'dashed') for (let y = 0; y < H; y += 6 * py) g.fillRect(x - (w * ppm) / 2, y, w * ppm, 3 * py);
    else if (style === 'double') { g.fillRect(x - w * ppm * 1.5, 0, w * ppm, H); g.fillRect(x + w * ppm * 0.5, 0, w * ppm, H); }
    else g.fillRect(x - (w * ppm) / 2, 0, w * ppm, H);
  };
  const m = road.markings || {};
  g.globalAlpha = 0.85;
  const centre = m.centre ?? (surface === 'asphalt' || surface === 'concrete' ? 'dashed-white' : 'none');
  if (centre !== 'none' && lanes > 1) {
    const [style, tone] = centre.split('-');
    line(mid, style, tone === 'yellow' ? YELLOW : WHITE_PAINT);
  }
  const edge = m.edge ?? (surface === 'asphalt' ? 'white' : 'none');
  if (edge !== 'none') for (const x of [road.shoulder * ppm, W - road.shoulder * ppm]) line(x, 'solid', edge === 'yellow' ? YELLOW : WHITE_PAINT);
  if (lanes >= 4) for (const k of [-1, 1]) line(mid + k * lw, 'dashed', WHITE_PAINT);
  g.globalAlpha = 0.55; // chipped paint
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = 'rgba(70,68,66,.8)';
    const x = [mid, road.shoulder * ppm, W - road.shoulder * ppm][i % 3];
    g.fillRect(x + (r() - 0.5) * 16, r() * H, 1 + r() * 3, 1 + r() * 5);
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/* ================================ road signs ================================ */
const SIGN_STYLE = {
  vienna: { bg: '#1c4f9c', fg: '#ffffff', ring: '#c8201c', face: '#f4f3ee', digits: '#141414' },
  mutcd: { bg: '#00653a', fg: '#ffffff', face: '#f4f3ee', digits: '#141414', mph: true },
  uk: { bg: '#00703c', fg: '#ffffff', ring: '#c8201c', face: '#f4f3ee', digits: '#141414', mph: true },
  japan: { bg: '#0a3d91', fg: '#ffffff', ring: '#c8201c', face: '#f4f3ee', digits: '#17368c' },
  nordic: { bg: '#f2c100', fg: '#141414', ring: '#c8201c', face: '#f6c92a', digits: '#141414' },
};

// a disc with the middle of a sign region on it (speed limit roundels)
function disc(b, region, r, y) {
  const n = 28, cu = (region.u0 + region.u1) / 2, cv = (region.v0 + region.v1) / 2;
  const ru = (region.u1 - region.u0) / 2, rv = (region.v1 - region.v0) / 2;
  for (let i = 0; i < n; i++) {
    const a = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
    for (const [x, py, u, v] of [[0, 0, 0, 0], [Math.cos(a[0]), Math.sin(a[0]), Math.cos(a[0]), Math.sin(a[0])], [Math.cos(a[1]), Math.sin(a[1]), Math.cos(a[1]), Math.sin(a[1])]]) {
      b.sp.push(x * r, y + py * r, 0.04); b.sn.push(0, 0, 1); b.suv.push(cu + u * ru, cv + v * rv);
    }
  }
  b.at(0, y, 0, 0, () => b.mesh(new THREE.CylinderGeometry(r + 0.01, r + 0.01, 0.04, n).rotateX(Math.PI / 2), 'metal#8c9096'));
}

function placeSign(kit, def, style) {
  const s = def.signs || {}, st = { ...SIGN_STYLE[style], ...s.board };
  const lines = [{ t: s.name || def.name, size: 0.46 }];
  if (s.alt) lines.push({ t: s.alt, size: 0.26, weight: 500 });
  const h = s.alt ? 1.15 : 0.8;
  const region = kit.sign({ w: 3.4, h, lines, bg: st.bg, fg: st.fg, border: st.fg, lit: 0.1 });
  return kit.make((b) => {
    for (const x of [-1.35, 1.35]) b.cyl(x, 0, -0.06, 0.06, 0.06, 2.2 + h, 'metal#8c9096', { seg: 8 });
    b.sign(region, 0, 2.2 + h / 2, 0.04);
  });
}

function limitSign(kit, style, kmh) {
  const st = SIGN_STYLE[style];
  const value = String(st.mph ? Math.round(kmh / MPH / 5) * 5 : kmh);
  let region;
  if (style === 'mutcd') {
    region = kit.sign({ w: 0.75, h: 0.95, bg: st.face, fg: st.digits, border: st.digits, lines: [{ t: 'SPEED', size: 0.13 }, { t: 'LIMIT', size: 0.13 }, { t: value, size: 0.4, weight: 800 }] });
  } else {
    region = kit.sign({
      w: 0.8, h: 0.8, bg: st.face, fg: st.digits, lines: [{ t: value, size: 0.34, weight: 800 }],
      paint: (g, pw) => { g.strokeStyle = st.ring; g.lineWidth = pw * 0.12; g.beginPath(); g.arc(pw / 2, pw / 2, pw * 0.43, 0, 7); g.stroke(); },
    });
  }
  return kit.make((b) => {
    b.cyl(0, 0, -0.07, 0.04, 0.04, 2.4, 'metal#8c9096', { seg: 8 });
    if (style === 'mutcd') b.sign(region, 0, 2.6, 0); else disc(b, region, 0.4, 2.6);
  });
}

/* ================================ the route ================================ */
export class Route {
  constructor(def, made, kit, lib, assets) {
    this.def = def; this.made = made; this.kit = kit; this.lib = lib; this.assets = assets;
    this.road = { lanes: 2, laneWidth: 3.25, shoulder: 0.45, bend: 1, ...def.road };
    this.half = (this.road.lanes * this.road.laneWidth) / 2 + this.road.shoulder;
    this.keep = def.leftHand ? -1 : 1;
    // the player keeps to the middle of the nearest lane on the legal side
    this.playerLane = this.road.lanes > 1 ? this.keep * this.road.laneWidth * 0.5 : 0;
    this.level = def.water?.level ?? -60;
    this.length = def.route.length;
    this.blend = def.route.blend ?? 120;
    this.segments = [...def.route.segments].sort((a, b) => a.at - b.at).map((s) => ({
      terrain: sides(flat()), ground: {}, plants: [], verge: 1.5, pavement: 0, ...s,
    }));
    this.warned = new Set();
    this.dummy = new THREE.Object3D();
    this.cables = new Map();
    this.makeTerrain();
    this.parts = {};
    for (const [name, p] of Object.entries(made.parts || {})) {
      this.parts[name] = Array.isArray(p) ? { geometry: p[0], material: p[1] } : { ...p };
    }
    this.species = this.makeSpecies();

    const asphalt = (this.road.surface || 'asphalt') === 'asphalt';
    this.roadMap = roadTexture(this.road, this.half, assets.tex);
    this.roadMaterial = new THREE.MeshStandardMaterial({
      map: this.roadMap, normalMap: asphalt ? assets.tex.asphaltNor : null,
      roughnessMap: asphalt ? assets.tex.asphaltRough : null, roughness: asphalt ? 1 : 0.92,
    });

    this.events = (def.route.events || []).map((e) => ({ span: 0, params: {}, lead: WONDERS[e.kind]?.lead ?? 700, trail: WONDERS[e.kind]?.trail ?? 140, ...e }));
    this.timing = { init: 0, chunk: 0, event: 0 };
    this.autoSigns();
    this.events.sort((a, b) => a.at - b.at);
  }

  warn(text) {
    if (!this.warned.has(text)) console.warn(`[${this.def.id}] ${text}`);
    this.warned.add(text);
  }

  autoSigns() {
    if (addRoadSigns(this)) return; // baked national signs; the code below is the fallback
    const style = this.def.signs?.style || 'vienna';
    if (!SIGN_STYLE[style]) return this.warn(`unknown sign style ${style}`);
    const d = this.keep * (this.half + 1.3);
    const sign = (at, name, make) => {
      this.parts[name] ||= (([geometry, material]) => ({ geometry, material }))(make());
      this.events.push({ at, span: 0, lead: 500, trail: 60, params: {}, clear: [d - 2.5, d + 2.5], build: (f) => f.put(name, at, d, { face: 'driver', y: f.roadY(at) - 0.1 }) });
    };
    sign(45, '_name', () => placeSign(this.kit, this.def, style));
    let last = null;
    const zones = this.def.route.zones || [{ from: 0, limit: this.def.route.limit }];
    for (const z of zones) {
      if (z.limit !== last) sign(z.from + (z.from ? 0 : 140), `_limit${z.limit}`, () => limitSign(this.kit, style, z.limit));
      last = z.limit;
    }
  }

  makeSpecies() {
    const G = this.lib.G, size = (g) => { g.computeBoundingBox(); return g.boundingBox.max.y - Math.max(0, g.boundingBox.min.y); };
    const entry = (keys, { width = 1, color, detail = false } = {}) => keys.filter((k) => G[k]).map((k) => ({
      geometry: G[k][0], material: G[k][1], unit: size(G[k][0]), width, color: color && new THREE.Color(color), detail, shared: true,
    }));
    const grass = ['grass0', 'grass1', 'grass2', 'grass3', 'grass4'];
    // trees grow in the game's forest (vegetation.js), with its levels of detail and billboards
    const forest = this.lib.forest;
    const tree = (name, { width = 1, color } = {}) => (forest?.species[name] ? [{ forest: name, width, color: color && new THREE.Color(color) }] : entry([name]));
    const table = {
      palm: tree('palm'), broad: tree('broad'), olive: tree('olive'), airy: tree('airy'), bush: tree('bush', { width: 1.15 }),
      fir: tree('fir'), pine: tree('pine'), cypress: tree('cypress'), sakura: tree('sakura'),
      grass: entry(grass, { detail: true }), fern: entry(['fern0', 'fern1', 'fern2', 'fern3'], { detail: true }),
      rock: entry(['rock']),
      lupine: entry(grass, { detail: true, color: '#8f7ad0' }), poppy: entry(grass, { detail: true, color: '#e0583c' }),
      daisy: entry(grass, { detail: true, color: '#f4f2dc' }), yellow: entry(grass, { detail: true, color: '#e8c63c' }),
    };
    for (const [name, list] of Object.entries(table)) {
      list.forEach((p, i) => { if (!p.forest) this.parts[`${name}~${i}`] = p; });
    }
    if (G.fronds) this.parts['palm~fronds'] = { geometry: G.fronds[0], material: G.fronds[1], shared: true };
    return table;
  }

  part(name) { return this.parts[name]; }

  cableMaterial(color) {
    let m = this.cables.get(color);
    if (!m) this.cables.set(color, m = new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
    return m;
  }

  /* ---------- the shape of the land ---------- */
  roadX(s) {
    if (this.road.x) return this.road.x(s);
    return this.road.bend * (34 * Math.sin(s / 260) + 14 * Math.sin(s / 101 + 1.3));
  }

  roadY(s) {
    if (this.road.height) return this.road.height(s);
    return 6 + 2.6 * Math.sin(s / 330) + 1.1 * Math.sin(s / 127 + 2);
  }

  // the one or two segments in force at s, with weights that sum to 1
  mix(s) {
    const list = this.segments;
    let i = 0;
    while (i < list.length - 1 && s >= list[i + 1].at) i++;
    const h = this.blend / 2, next = list[i + 1];
    if (next && s > next.at - h) {
      const t = smooth(next.at - h, next.at + h, s);
      return [[list[i], 1 - t], [next, t]];
    }
    if (i > 0 && s < list[i].at + h) {
      const t = smooth(list[i].at - h, list[i].at + h, s);
      return [[list[i - 1], 1 - t], [list[i], t]];
    }
    return [[list[i], 1]];
  }

  segmentAt(s) { return this.mix(s).reduce((a, b) => (b[1] > a[1] ? b : a))[0]; }

  // how much of the road at s runs along a street (pavements): its walls throw light into the shade
  streetAt(s) { return this.mix(s).reduce((a, [seg, w]) => a + (seg.pavement > 0 && !seg.bridge ? w : 0), 0); }

  // Far from the road, where the next segment stands much higher or lower, the change is drawn out and
  // made ragged: a mountain that begins within 120 m shows from 700 m back as a wall across the view.
  farMix(s, d, a) {
    const list = this.segments, near = this.mix(s);
    let i = 0;
    for (let j = 1; j < list.length; j++) if (!i || Math.abs(s - list[j].at) < Math.abs(s - list[i].at)) i = j;
    const before = list[i - 1], after = list[i];
    if (!i || Math.abs(s - after.at) > (this.blend + 420) / 2 + 100) return near;
    const ry = this.roadY(s), jump = Math.abs(before.terrain(s, d, ry, this.level) - after.terrain(s, d, ry, this.level));
    const more = 360 * clamp01((jump - 18) / 80) * smooth(50, 200, a);
    if (more < 1) return near;
    const room = Math.min(after.at - before.at, (list[i + 1]?.at ?? this.length) - after.at);
    const width = Math.max(this.blend, Math.min(this.blend + more, room - 80));
    const ragged = Math.min(40, more * 0.15) * (Math.sin(a / 47 + d) * 0.7 + Math.sin(a / 19 + s / 61) * 0.3);
    const t = smooth(after.at - width / 2, after.at + width / 2, s + ragged);
    return [[before, 1 - t], [after, t]];
  }

  groundY(s, d) {
    const a = Math.abs(d), ry = this.roadY(s);
    let y = 0;
    for (const [seg, w] of a > 50 ? this.farMix(s, d, a) : this.mix(s)) {
      if (w <= 0) continue;
      let h = seg.terrain(s, d, ry, this.level);
      const pave = seg.pavement;
      if (!seg.bridge) {
        // the verge and any pavement stay level with the road whatever the profile says
        const edge = this.half + pave + seg.verge;
        h = lerp(ry - 0.25, h, smooth(edge, edge + 7, a));
        if (pave && a > this.half + 0.2 && a <= this.half + pave + 0.05) h = ry + 0.1;
      }
      y += w * h;
    }
    return y;
  }

  // the drawn ground: the profiles of the segments, given relief and surfaces (ground-terrain.js)
  makeTerrain() {
    this.offsets = columns(this.half, this.segments.flatMap((s) => (s.pavement ? [this.half + s.pavement, this.half + s.pavement + 0.35] : [])));
    this.terrain = new Terrain({
      chunk: CHUNK, offsets: this.offsets, half: this.half, level: this.level,
      roadX: (s) => this.roadX(s), roadY: (s) => this.roadY(s), base: (s, d) => this.groundY(s, d),
      describe: (s, d, y) => this.describe(s, d, y),
    });
  }

  // the height of the drawn ground, which everything is stood on
  surfaceY(s, d) {
    return Math.abs(d) <= this.half ? this.roadY(s) : this.terrain.surfaceY(s, d);
  }

  // what lies on the ground at a vertex: [layer, tint, share] for every part, and what may happen to it
  describe(s, d, y) {
    const a = Math.abs(d), ry = this.roadY(s);
    const mix = [];
    let verge = 0, forest = 0, relief = 0, steep = null, total = 0;
    const add = ([layer, tint = [1, 1, 1]], w) => { if (w > 0) mix.push([layer, tint, w]); };
    for (const [seg, w] of this.mix(s)) {
      if (w <= 0) continue;
      const g = seg.ground, land = g.land || ['meadow', [0.9, 1.05, 0.75]];
      const paved = land[0] === 'paving';
      total += w;
      relief += w * (g.relief ?? (seg.bridge ? 0 : seg.pavement && a < this.half + seg.pavement + 14 ? 0.35 : 1));
      if (g.rock?.tint) steep = g.rock.tint;
      // a shoulder of gravel wherever the road is not kerbed or carried
      const edge = g.verge || ['soil', [1, 0.95, 0.85]];
      if (!seg.pavement && !seg.bridge && edge[0] !== 'paving') verge += w;
      // green country with trees in it
      if (!seg.bridge && !paved && this.def.season !== 'autumn') {
        const trees = g.forest ?? (seg.plants.some((p) => WOODS.includes(p.kind)) ? 1 : 0);
        forest += w * trees * (reading(...land).green > 0.5 ? 1 : 0);
      }
      const own = g.at?.(s, d, y, ry);
      if (own) add(own, w);
      else if (seg.pavement && a <= this.half + seg.pavement + 0.05) add(g.pave || ['paving', [0.75, 0.73, 0.7]], w);
      else if (y < this.level + 1.3 && !seg.bridge) this.shore(add, s, d, y, g.shore || ['sand', [0.95, 0.9, 0.82]], land, w);
      else if (a < this.half + 1.6) {
        if (edge[0] === 'paving') add(edge, w);
        else { add(edge, w * 0.55); add(land, w * 0.45); }
      } else {
        const rocky = g.rock ? smooth(g.rock.above - 6, g.rock.above + 8, y - ry + 7 * Math.sin(s / 33 + d / 11)) : 0;
        add(land, w * (1 - rocky));
        if (rocky) add(['rock', g.rock.tint], w * rocky);
      }
    }
    return {
      mix, steep, verge: verge / total, forest: forest / total, relief: relief / total,
      shade: y < this.level + 0.35 ? 0.6 : 1,
    };
  }

  // The strip between land and water. A far bank (the ground climbs again behind it) is not one clean
  // beach: it is dark where the water laps and green tongues of the land reach down it in places.
  shore(add, s, d, y, [layer, tint = [1, 1, 1]], land, w) {
    const bare = [layer, tint];
    if (Math.abs(d) < this.half + 14 || land[0] === 'paving' || layer === 'paving' || this.groundY(s, d + Math.sign(d) * 12) < y + 0.4) { add(bare, w); return; }
    if (y < this.level + 0.3) { add([layer, tint.map((v) => v * 0.55)], w); return; }
    const patch = noise(s / 23, d / 11) + 0.5 * noise(s / 7, d / 5) - 0.75;
    const green = smooth(-0.14, 0.12, patch + (y - this.level - 0.75) * 0.3);
    add([layer, tint.map((v) => v * (0.82 + 0.3 * noise(s / 9 + 7, d / 6)))], w * (1 - green));
    add([land[0], (land[1] || [1, 1, 1]).map((v) => v * 0.85)], w * green);
  }

  // the road itself: three points across, one row every 4 m
  roadStrip(k) {
    const s0 = k * CHUNK, half = this.half, pos = [], uv = [], idx = [];
    for (let i = 0; i <= STEP; i++) {
      const s = s0 + (i * CHUNK) / STEP;
      for (const d of [-half, 0, half]) {
        pos.push(this.roadX(s) + d, this.roadY(s), -(s - s0));
        uv.push((d + half) / (2 * half), (s - s0) / 20 + (k & 511) * 4);
      }
    }
    for (let i = 0; i < STEP; i++) {
      for (let j = 0; j < 2; j++) {
        const a = i * 3 + j, b = a + 1, c = a + 3, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /* ---------- chunks ---------- */
  // One stretch in stages (see world.js): `into` is already in the scene, hidden. Returned early
  // (return()), it frees what it had made. timing.chunk: the longest stage, in milliseconds.
  *chunkSteps(k, into) {
    let t0 = performance.now();
    const mark = () => { this.timing.chunk = Math.max(this.timing.chunk, Math.round(performance.now() - t0)); };
    const s0 = k * CHUNK, f = new Frame(this, s0, k * 101 + 7), half = this.half;
    if (into) f.group = into;
    f.s0 = s0; f.k = k; f.length = CHUNK;
    let done = false;
    try {
      const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; f.group.add(m); f.owned.push(geo); return m; };
      mesh(this.roadStrip(k), this.roadMaterial).userData.road = true;
      mesh(this.terrain.geometry(k), this.lib.M.ground);
      mark(); yield; t0 = performance.now();

      for (const e of this.events) {
        if (!e.clear || e.at + e.span < s0 - 5 || e.at > s0 + CHUNK + 5) continue;
        for (const [d0, d1] of Array.isArray(e.clear[0]) ? e.clear : [e.clear]) f.reserve(e.at - 4, e.at + e.span + 4, d0, d1);
      }
      this.bridge(f);
      this.kerb(f);
      const seg = this.segmentAt(s0 + CHUNK / 2);
      f.seg = seg;
      f.mix = (s) => this.mix(s);
      f.segmentAt = (s) => this.segmentAt(s);
      this.made.populate?.(f);
      mark(); yield; t0 = performance.now();
      dressStreet(f); // varied roofs, heights, side walls and back rows for the pack's houses (facades-street.js)
      mark(); yield; t0 = performance.now();
      this.plant(f);
      this.farBank(f);
      mark(); yield; t0 = performance.now();
      this.cover(f);
      mark(); yield; t0 = performance.now();
      f.realise();
      mark();
      done = true;
      return f;
    } finally {
      if (!done) { // dropped half built
        f.coverJob?.cancel();
        f.owned.forEach((o) => o.dispose());
      }
    }
  }

  // grass, weeds, flowers and stones beside the road
  cover(f) {
    const def = this.def;
    const flora = def.country === 'Iceland' ? 'iceland' : SOUTHERN.includes(def.country) ? 'mediterranean' : def.continent;
    // what already stands here, so that no bush grows through a house or a wall
    const solids = [];
    for (const [name, items] of Object.entries(f.lists)) {
      const part = this.part(name);
      if (part?.geometry && !part.detail) for (const it of items) solids.push({ geometry: part.geometry, matrix: it.m });
    }
    for (const o of f.group.children) {
      if (!o.isMesh || o.userData.road || o.geometry.getAttribute('aW0')) continue;
      o.updateMatrix();
      solids.push({ geometry: o.geometry, matrix: o.matrix });
    }
    // grown over the following frames (ground-cover.js); world.js pumps the job and cancels it with the chunk
    // photo-scanned plants and rocks beside the road (scans.js)
    plantScans({
      terrain: this.terrain, k: f.k, s0: f.s0, length: CHUNK, group: f.group, place: def.id, continent: def.continent, season: def.season,
      segment: this.segments.indexOf(this.segmentAt(f.s0 + CHUNK / 2)),
      skip: (s, d) => { const at = this.segmentAt(s); return !f.free(s, d, 0.3) || (at.pavement > 0 && Math.abs(d) < this.half + at.pavement + 0.5); },
      solids,
    });
    f.coverJob = coverLater({
      terrain: this.terrain, k: f.k, s0: f.s0, length: CHUNK, flora, skip: (s, d) => !f.free(s, d, 0.3),
      rockMaterial: this.lib.M.rock, solids, heather: def.country === 'Scotland',
    }, ({ meshes, far, owned }) => {
      for (const m of [...meshes, ...far]) {
        m.traverse((o) => { if (o.material) weatherize(o.material); });
        f.group.add(m);
      }
      f.detail.push(...meshes);
      f.owned.push(...owned);
    });
  }

  plant(f) {
    const { s0, k } = f, half = this.half;
    const ids = new Set([...this.mix(s0), ...this.mix(s0 + CHUNK)].map(([seg]) => seg));
    for (const seg of ids) {
      seg.plants.forEach((rule, n) => {
        const r = rng(k * 131 + n * 17 + this.segments.indexOf(seg) * 977 + 5);
        const list = this.species[rule.kind], own = !list;
        if (own && !this.parts[rule.kind]) return this.warn(`unknown plant kind "${rule.kind}"`);
        const [near, far] = rule.d || [half + 2, 40];
        const sidesOf = rule.side === 'left' ? [-1] : rule.side === 'right' ? [1] : [-1, 1];
        const place = (s, side, d) => {
          const w = this.mix(s).find(([q]) => q === seg)?.[1] || 0;
          if (r() >= w) return;
          const at = side * d;
          const pick = own ? 0 : Math.floor(r() * list.length);
          const jitter = r(), turn = rule.face ? 0 : r() * 6.283;
          if (!f.free(s, at, rule.clear ?? 0.5)) return;
          const y = f.groundY(s, at);
          if (y < this.level + 0.2 && !rule.wet) return;
          const color = rule.tints ? rule.tints[Math.floor(r() * rule.tints.length)] : rule.tint;
          const sink = rule.sink ?? 0.1;
          const fixedY = rule.y === 'water' ? this.level + 0.02 : rule.y === 'road' ? this.roadY(s) - 0.1 : y;
          if (own) {
            const [a, b] = rule.scale || [1, 1];
            f.put(rule.kind, s, at, { y: fixedY, rot: turn, face: rule.face, scale: a + (b - a) * jitter, color, sink: rule.sink ?? 0 });
            return;
          }
          const item = list[pick], [a, b] = rule.h || [1, 2], h = a + (b - a) * jitter;
          const tint = color || item.color;
          if (item.forest) {
            const leaf = typeof tint === 'string' ? new THREE.Color(tint) : tint;
            f.plants.push(this.lib.forest.plant(item.forest, this.roadX(s) + at, fixedY - sink, -(s - s0), h,
              { rot: turn, width: item.width * (rule.width ?? 1), color: leaf, pick: r() }));
            return;
          }
          const sc = h / item.unit, wide = sc * item.width * (rule.width ?? 1);
          f.put(`${rule.kind}~${pick}`, s, at, { y: fixedY, rot: turn, scale: [wide, sc, wide], color: tint, sink });
          if (rule.kind === 'palm' && this.parts['palm~fronds']) f.put('palm~fronds', s, at, { y: fixedY, rot: turn, scale: [wide, sc, wide], color: tint, sink });
        };
        const lo = Math.max(near, half + seg.pavement + (rule.onPavement ? -seg.pavement + 0.4 : 0.8));
        for (const side of sidesOf) {
          if (rule.every) {
            for (let s = Math.ceil(s0 / rule.every) * rule.every + (rule.phase || 0); s < s0 + CHUNK; s += rule.every) {
              place(s + (r() - 0.5) * (rule.jitter ?? 1), side, lo + r() * Math.max(0, far - lo));
            }
          } else {
            const count = (rule.per100 ?? 10) * (CHUNK / 100);
            const whole = Math.floor(count) + (r() < count % 1 ? 1 : 0);
            for (let i = 0; i < whole; i++) place(s0 + r() * CHUNK, side, lo + Math.pow(r(), rule.bias ?? 1.4) * Math.max(0, far - lo));
          }
        }
      });
    }
  }

  // The far side of a river or lake: scrub crowds the water's edge in clumps, so that the bank is not a
  // bare ruled strip. (Found by walking out from the road until the ground comes up out of the water.)
  farBank(f) {
    const forest = this.lib.forest, { s0 } = f;
    if (this.level < -40 || !forest?.species.bush) return;
    const r = rng(f.k * 57 + 11);
    for (let s = s0 + 2; s < s0 + CHUNK; s += 4) {
      const seg = this.segmentAt(s), land = seg.ground.land || ['meadow', [0.9, 1.05, 0.75]];
      if (land[0] === 'paving' || !(reading(...land).green > 0.5)) continue;
      for (const side of [-1, 1]) {
        let prev = this.groundY(s, side * 20) - this.level;
        for (let d = 28; d <= 236; d += 8) {
          const up = this.groundY(s, side * d) - this.level;
          if (prev < -0.2 && up >= 0.1) { // water behind, land ahead
            const edge = d - 8 + (8 * -prev) / (up - prev);
            const clump = noise(s / 26 + side * 9, edge / 40);
            for (let n = clump > 0.56 ? 4 : clump > 0.32 ? 2 : 0; n > 0; n--) {
              const at = side * (edge + 0.6 + r() * 5), sn = s + (r() - 0.5) * 5, y = this.groundY(sn, at);
              if (y < this.level + 0.05 || y > this.level + 4 || !f.free(sn, at, 1.5)) continue;
              const h = 1 + r() * r() * 3.2;
              f.plants.push(forest.plant('bush', this.roadX(sn) + at, y - 0.2, -(sn - s0), h, { rot: r() * 6.283, width: 1.15 + r() * 0.4, pick: r() }));
            }
            break;
          }
          prev = up;
        }
      }
    }
  }

  // kerb stones where a segment has a pavement
  kerb(f) {
    const { s0 } = f, b = new Builder(), h = this.half;
    const P = (s, d, dy) => V(this.roadX(s) + d, this.roadY(s) + dy, -(s - s0));
    for (let s = s0; s < s0 + CHUNK - 0.1; s += 4) {
      const seg = this.segmentAt(s + 2);
      if (!seg.pavement || seg.bridge || seg.kerb === false) continue;
      const e = s + 4, tone = `concrete${seg.kerb || '#c4bfb4'}`;
      for (const k of [-1, 1]) {
        const a = k * (h + 0.02), z = k * (h + 0.3), lo = Math.min(a, z), hi = Math.max(a, z);
        b.quad(P(s, lo, 0.14), P(s, hi, 0.14), P(e, hi, 0.14), P(e, lo, 0.14), tone);
        if (k > 0) b.quad(P(e, a, -0.05), P(s, a, -0.05), P(s, a, 0.14), P(e, a, 0.14), tone);
        else b.quad(P(s, a, -0.05), P(e, a, -0.05), P(e, a, 0.14), P(s, a, 0.14), tone);
      }
    }
    if (!b.p.length) return;
    const [geometry, material] = b.part(this.kit);
    const m = new THREE.Mesh(geometry, material);
    m.receiveShadow = true;
    m.name = 'kerb';
    f.group.add(m);
    f.owned.push(geometry);
  }

  // deck edge, walkway, railing and piers wherever a segment says it is a bridge
  bridge(f) {
    const { s0 } = f;
    const on = [];
    for (let s = s0; s < s0 + CHUNK - 0.1; s += 4) if (this.segmentAt(s + 2).bridge) on.push(s);
    if (!on.length) return;
    const seg = this.segmentAt(on[0] + 2), o = { rail: 'iron', color: '#b9b2a4', pier: 28, ...(seg.bridge === true ? {} : seg.bridge) };
    const edge = this.half + seg.pavement + 0.5;
    const b = new Builder();
    const P = (s, d, dy) => V(this.roadX(s) + d, this.roadY(s) + dy, -(s - s0));
    const wall = `concrete${o.color}`, rail = { iron: 'metal#3b4046', stone: `stone${o.color}`, wood: 'wood#7a5636', concrete: wall }[o.rail] || `paint${o.color}`;
    for (const s of on) {
      const e = s + 4;
      b.quad(P(e, -edge, -1.3), P(s, -edge, -1.3), P(s, -edge, 0.16), P(e, -edge, 0.16), wall);
      b.quad(P(s, edge, -1.3), P(e, edge, -1.3), P(e, edge, 0.16), P(s, edge, 0.16), wall);
      for (const k of [-1, 1]) {
        const a = k * this.half, z = k * edge, lo = Math.min(a, z), hi = Math.max(a, z);
        b.quad(P(s, lo, 0.06), P(s, hi, 0.06), P(e, hi, 0.06), P(e, lo, 0.06), 'concrete#a39d92');
        const d = k * (edge - 0.18);
        if (o.rail === 'stone' || o.rail === 'concrete') {
          b.beam(P(s, d, 0.92), P(e, d, 0.92), 0.22, rail);
          for (let q = s + 0.4; q < e; q += 0.8) b.beam(P(q, d, 0.1), P(q, d, 0.86), 0.16, rail);
        } else {
          for (const h of [1.05, 0.6]) b.beam(P(s, d, h), P(e, d, h), 0.08, rail);
          for (let q = s; q < e; q += 2) b.beam(P(q, d, 0.1), P(q, d, 1.05), 0.09, rail);
        }
      }
      b.quad(P(s, -edge, -1.3), P(e, -edge, -1.3), P(e, edge, -1.3), P(s, edge, -1.3), wall);
      if (Math.floor(e / o.pier) !== Math.floor(s / o.pier)) {
        const foot = this.level - 4, top = this.roadY(s) - 1.3, x = this.roadX(s), z = -(s - s0);
        if (top - foot > 1) b.box(x - edge * 0.75, foot, z - 1, x + edge * 0.75, top, z + 1, wall);
      }
    }
    const [geometry, material] = b.part(this.kit);
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    f.group.add(m);
    f.owned.push(geometry);
  }

  /* ---------- set pieces ---------- */
  // Builds one set piece that lies ahead of `s` and keeps it until its turn: called once a frame behind
  // the loading map, so that none has to be built (a third of a second for the largest) during the drive.
  // True when there is nothing left to build, or enough is held.
  prepare(s) {
    const e = this.events.find((q) => !q.live && !q.ready && q.at + q.span + q.trail > s);
    if (!e) return true;
    let held = 0;
    for (const q of this.events) held += q.ready?.bytes || 0;
    if (held > AHEAD_BYTES) return true; // the rest are built on the way, as their turn comes
    e.ready = this.buildEvent(e);
    e.ready.bytes = weigh(e.ready.frame);
    return false;
  }

  buildEvent(e) {
    const t0 = performance.now();
    const f = new Frame(this, e.at, Math.round(e.at) * 13 + 3);
    f.at = e.at; f.span = e.span; f.params = e.params; f.side = e.side || 1;
    let out = null;
    const own = e.build || this.made.events?.[e.kind], wonder = WONDERS[e.kind];
    try {
      if (own) out = own(f, e.params);
      else if (wonder) out = wonder.create(f, e.params);
      else this.warn(`no builder for event "${e.kind}" (a wonders.js kind that this build does not have)`);
    } catch (err) {
      console.error(`[${this.def.id}] event ${e.kind} at ${e.at}: ${err.stack || err.message}`);
    }
    f.realise();
    this.timing.event = Math.max(this.timing.event, Math.round(performance.now() - t0));
    return { frame: f, out };
  }

  dropEvent(e, scene) {
    this.discard(e.live);
    scene.remove(e.live.frame.group);
    e.live = null;
  }

  discard({ frame, out }) {
    out?.dispose?.();
    frame.owned.forEach((o) => o.dispose());
  }

  // call every frame; budget limits how many set pieces may be built in one go
  update({ scene, dt, t, s, origin, camera, night, wet, weather, compile }, budget = 1) {
    this.kit.update(t, night, wet);
    for (const e of this.events) {
      const lead = e.lead, end = e.at + e.span + e.trail;
      if (!e.live && s > e.at - lead && s < end && budget > 0) {
        e.live = e.ready || this.buildEvent(e);
        e.ready = null;
        const group = e.live.frame.group;
        scene.add(group);
        budget--;
        // still far down the road: first compile its new materials off the frame, then show it
        if (compile && e.at - s > 250) {
          group.visible = false;
          group.position.z = -(e.at - origin);
          compile(group).then(() => { group.visible = true; });
        }
      } else if (e.live && (s < e.at - lead - 80 || s > end)) this.dropEvent(e, scene);
      if (e.live) {
        // a set piece still far ahead shows its light models, like the chunks around it
        const close = e.at - s < 200;
        for (const m of e.live.frame.detail) if (m.userData.lod) m.geometry = close ? m.userData.near : m.userData.lod;
        e.live.frame.group.position.z = -(e.at - origin);
        e.live.out?.update?.({ dt, t, s, ds: s - e.at, origin, camera, night, wet, weather });
        e.live.out?.setNight?.(night, wet);
      }
    }
    this.made.update?.({ dt, t, s, origin, camera, night, wet, weather });
  }

  setNight(night, wet) {
    this.made.setNight?.(night, wet);
    this.roadMaterial.metalness = wet * 0.15;
    this.roadMaterial.normalScale.setScalar(1 - wet * 0.8);
  }

  /* ---------- facts for the rest of the game ---------- */
  limitAt(s) {
    const zones = this.def.route.zones;
    let limit = this.def.route.limit;
    if (zones) for (const z of zones) if (s >= z.from) limit = z.limit;
    return limit;
  }

  label(s) {
    const e = this.events.find((q) => q.name && s > q.at - 90 && s < q.at + q.span + 30);
    return { segment: this.segmentAt(s).name || '', event: e?.name || '' };
  }

  odds() { return WEATHER_KEYS.map((k) => this.def.weather?.[k] ?? 0); }

  pickTime(random = Math.random()) {
    const w = TIME_KEYS.map((k) => this.def.times?.[k] ?? 0), sum = w.reduce((a, b) => a + b, 0);
    if (!sum) return 3;
    let p = random * sum;
    return w.findIndex((v) => (p -= v) < 0);
  }

  dispose(scene) {
    for (const e of this.events) {
      if (e.live) this.dropEvent(e, scene);
      if (e.ready) { this.discard(e.ready); e.ready = null; }
    }
    this.made.dispose?.();
    for (const p of Object.values(this.parts)) {
      if (p.shared) continue;
      p.geometry?.dispose();
      p.lod?.dispose();
      for (const m of [p.material].flat()) if (m && m !== this.kit.material && m !== this.kit.signMaterial) m.dispose();
    }
    for (const m of this.cables.values()) m.dispose();
    this.roadMap.dispose();
    this.roadMaterial.dispose();
    this.kit.dispose();
    for (const w of Object.values(WONDERS)) w.release?.();
  }
}
