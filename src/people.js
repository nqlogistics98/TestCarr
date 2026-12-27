// Life along both sides of the road. Each 80 m stretch gets walkers, cyclists, cafe tables, stalls,
// bus stops, beach and mountain visitors to suit the place, the hour and the weather. Everyone is
// placed only after the stretch's scenery exists, around whatever the world put there.
//
//   const people = new People(scene, await loadPeople(), { cyclists, blocked });
//   people.update({ s, origin, camera, world, wx: weather.state, night: sky.night, t, dt });
//
// cyclists: false leaves the riding to a traffic module that has its own.
// blocked(s, d, margin): anything else standing at the roadside that people must walk round,
// such as parked cars.
import * as THREE from 'three';
import { roadX, roadY, groundY, biomeAt, hash } from './road.js';
import { place, region } from './regions.js';
import { walkY } from './roadsurface.js';
import { loadPeople, MAX_INSTANCES } from './people-assets.js';
import { profileFor, PlaceStretch } from './people-places.js';

export { loadPeople };

// Where the road runs: the classic regions' functions, or a destination's route.
const CLASSIC = { x: roadX, h: roadY };
let way = CLASSIC;

const CHUNK = 80;
const AHEAD = 4, BEHIND = 1;      // stretches kept populated around the car
const LOD = [20, 62], FAR = 215;  // metres
const CELL = 0.25, D_SPAN = 26, S_PAD = 6;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const color = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const TOPS = [[1, 1, 1], [1, 1, 1], [0.62, 0.68, 0.85], [1.25, 0.95, 0.82], [0.55, 0.55, 0.6], [1.15, 1.15, 1.12], [0.72, 0.9, 0.72], [1.25, 0.62, 0.55], [0.55, 0.75, 1.15], [1.2, 1.05, 0.7]];
const BOTTOMS = [[1, 1, 1], [1, 1, 1], [0.6, 0.6, 0.66], [1.25, 1.12, 0.92], [0.45, 0.45, 0.48], [0.85, 0.95, 1.15], [1.1, 0.9, 0.75]];
const CANVAS = ['#27406a', '#8c2f2f', '#2f5d48', '#d9d2bd', '#b9762a', '#3c4248', '#9c2c45'].map(color);
const BROLLY = ['#15161a', '#15161a', '#1d2a4a', '#8e1f24', '#d9a11c', '#2c5a46', '#c8ccd2', '#5b2a5e'].map(color);
const BAGS = ['#1d1b1a', '#4a3020', '#1f2a3d', '#4d523f', '#6e2826', '#8d8270', '#2b2e33'].map(color);
const WOOL = ['#7a2424', '#1c2a46', '#484c52', '#8a7c62', '#263c2e', '#8a5a18', '#19191b', '#5a3a52'].map(color);
const FROST = ['#3a3f46', '#2c5a46', '#1f2d22', '#7a2a2a', '#c9ced4'].map(color);

/* ============================ what is already there ============================ */
const footprints = new Map();
const e = new THREE.Vector3();

// Points of a geometry's edges between knee and head height, in the instance's own scale.
function footprint(geometry, sx, sy, sz) {
  const key = `${geometry.uuid}:${sx.toFixed(1)}:${sy.toFixed(1)}:${sz.toFixed(1)}`;
  let points = footprints.get(key);
  if (points) return points;
  const p = geometry.attributes.position, index = geometry.index;
  const n = index ? index.count : p.count;
  const seen = new Set();
  points = [];
  const v = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < n; i += 3) {
    let lo = 1e9, hi = -1e9;
    for (let k = 0; k < 3; k++) {
      const j = index ? index.getX(i + k) : i + k;
      v[k][0] = p.getX(j) * sx; v[k][1] = p.getY(j) * sy; v[k][2] = p.getZ(j) * sz;
      lo = Math.min(lo, v[k][1]); hi = Math.max(hi, v[k][1]);
    }
    if (hi < 0.3 || lo > 2.1) continue;
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3];
      const steps = Math.min(120, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2], b[1] - a[1]) / 0.3) || 1);
      for (let t = 0; t <= steps; t++) {
        const f = t / steps, y = a[1] + (b[1] - a[1]) * f;
        if (y < 0.3 || y > 2.1) continue;
        const x = a[0] + (b[0] - a[0]) * f, z = a[2] + (b[2] - a[2]) * f;
        const cell = Math.round(x * 4) * 65536 + Math.round(z * 4);
        if (!seen.has(cell)) { seen.add(cell); points.push(x, z); }
      }
    }
  }
  if (footprints.size > 600) footprints.clear();
  footprints.set(key, points);
  return points;
}

class Ground {
  constructor(k, chunk) {
    this.s0 = k * CHUNK;
    const mesh = chunk?.group.children.find((m) => !m.isInstancedMesh && m.geometry?.attributes.splat);
    if (!mesh) return;
    const p = mesh.geometry.attributes.position;
    let cols = 1;
    while (cols < p.count && Math.abs(p.getZ(cols) - p.getZ(0)) < 1e-4) cols++;
    this.cols = cols;
    this.rows = p.count / cols;
    this.p = p;
    this.d = Array.from({ length: cols }, (_, j) => p.getX(j) - way.x(this.s0));
  }

  // height of the drawn ground at distance s, offset d
  y(s, d) {
    if (way.y) return way.y(s, d);
    if (Math.abs(d) <= 7) return way.h(s);
    if (Math.abs(d) >= 7.25 && Math.abs(d) <= 26) { // town pavements are laid above the ground mesh
      const top = walkY(s, d);
      if (top > groundY(s, d) + 0.02) return top;
    }
    const u = (s - this.s0) / CHUNK;
    if (!this.p || u < 0 || u > 1) return groundY(s, d);
    const at = Math.min(this.rows - 2, Math.floor(u * (this.rows - 1))), ts = u * (this.rows - 1) - at;
    let j = 0;
    while (j < this.cols - 2 && d > this.d[j + 1]) j++;
    const td = (d - this.d[j]) / (this.d[j + 1] - this.d[j]);
    const Y = (r, c) => this.p.getY(r * this.cols + c);
    const near = Y(at, j) + (Y(at, j + 1) - Y(at, j)) * td, far = Y(at + 1, j) + (Y(at + 1, j + 1) - Y(at + 1, j)) * td;
    return near + (far - near) * ts;
  }
}

// The meshes of a chunk as the world built it, noted before its first drawing: reading them may take a few
// frames, and by then the forest and the scans have taken some over for drawing.
function sight(chunk) {
  return chunk && {
    plants: chunk.plants,
    parts: chunk.group.children.filter((m) => m.isInstancedMesh || m.isMesh).map((mesh) => ({
      mesh, geometry: mesh.isInstancedMesh ? mesh.userData.near || mesh.userData.full || mesh.geometry : mesh.geometry,
      material: mesh.material, count: mesh.count,
    })),
  };
}

class Occupancy {
  constructor(k) {
    this.s0 = k * CHUNK - S_PAD;
    this.ns = Math.ceil((CHUNK + S_PAD * 2) / CELL);
    this.nd = Math.ceil((D_SPAN * 2) / CELL);
    this.cells = new Uint8Array(this.ns * this.nd);
  }

  mark(s, d, r = 0) {
    const i0 = Math.floor((s - r - this.s0) / CELL), i1 = Math.floor((s + r - this.s0) / CELL);
    const j0 = Math.floor((d - r + D_SPAN) / CELL), j1 = Math.floor((d + r + D_SPAN) / CELL);
    for (let i = Math.max(0, i0); i <= Math.min(this.ns - 1, i1); i++) {
      for (let j = Math.max(0, j0); j <= Math.min(this.nd - 1, j1); j++) this.cells[i * this.nd + j] = 1;
    }
  }

  free(s, d, r) {
    const i0 = Math.floor((s - r - this.s0) / CELL), i1 = Math.floor((s + r - this.s0) / CELL);
    const j0 = Math.floor((d - r + D_SPAN) / CELL), j1 = Math.floor((d + r + D_SPAN) / CELL);
    for (let i = Math.max(0, i0); i <= Math.min(this.ns - 1, i1); i++) {
      for (let j = Math.max(0, j0); j <= Math.min(this.nd - 1, j1); j++) if (this.cells[i * this.nd + j]) return false;
    }
    return true;
  }

  // what stands at the roadside but is not part of the chunk (parked cars)
  *ask(k, blocked, from = 7.25, to = 11.75) {
    let rows = 0;
    for (let s = k * CHUNK - 4; s <= (k + 1) * CHUNK + 4; s += CELL * 2) {
      for (let d = from; d <= to; d += CELL) {
        for (const at of [d, -d]) if (blocked(s, at, 0.1)) this.mark(s, at, 0.2);
      }
      if (!(++rows % 12)) yield;
    }
  }

  // everything standing in the chunk the world built
  *read(k, seen) {
    if (!seen) return;
    const s0 = k * CHUNK;
    for (const tree of seen.plants || []) {
      const s = s0 - tree.z, d = tree.x - way.x(s);
      if (Math.abs(d) > D_SPAN) continue;
      const half = tree.half || 1;
      const r = tree.height < 2.3 ? Math.min(half, 1.1) * 0.75 : (tree.variant?.radius ?? 0.4) < 0.27 ? Math.min(half * 0.8, 1.2) : 0.5;
      this.mark(s, d, r);
    }
    for (const { mesh, geometry: g, material: worn, count } of seen.parts) {
      yield;
      if (!mesh.isInstancedMesh) {
        this.solid(mesh, s0, (ps, pd) => this.mark(ps, pd, 0.1), g, worn); // house fronts, steps and walls
        continue;
      }
      const material = [].concat(worn)[0];
      if (material.transparent && !material.depthWrite) continue; // pools of light
      if (!g.boundingBox) g.boundingBox = new THREE.Box3().setFromBufferAttribute(g.attributes.position);
      const m = mesh.instanceMatrix.array, box = g.boundingBox;
      const radius = Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z);
      for (let i = 0; i < count; i++) {
        const o = i * 16;
        const sx = Math.hypot(m[o], m[o + 2]), sy = Math.hypot(m[o + 4], m[o + 5], m[o + 6]), sz = Math.hypot(m[o + 8], m[o + 10]);
        const s = s0 - m[o + 14], d = m[o + 12] - way.x(s);
        if (Math.abs(d) - radius * Math.max(sx, sz) > D_SPAN) continue;
        if (material.alphaTest > 0) { // foliage: only the stems of the tall ones matter
          if (box.max.y * sy > 2) this.mark(s, d, 0.5);
          continue;
        }
        const points = footprint(g, sx, sy, sz);
        const cx = m[o] / sx, cz = m[o + 2] / sx; // the instance's own x axis in the world
        for (let j = 0; j < points.length; j += 2) {
          const x = points[j], z = points[j + 1];
          const wx = m[o + 12] + x * cx - z * cz, wz = m[o + 14] + x * cz + z * cx;
          const ps = s0 - wz, pd = wx - way.x(ps);
          if (Math.abs(pd) < D_SPAN) this.mark(ps, pd, 0.08);
        }
      }
    }
  }

  // Walls, rails and other one-off meshes: whatever rises between knee and head above the ground.
  solid(mesh, zero, hit, geometry = mesh.geometry, worn = mesh.material) {
    const material = [].concat(worn)[0];
    const water = !!material.customProgramCacheKey?.().startsWith('places-water'); // nobody stands on a pond
    if (mesh.userData.road || mesh.name === 'kerb' || geometry.attributes.splat || (material.transparent && !water)) return;
    mesh.updateMatrix();
    const m = mesh.matrix.elements, p = geometry.attributes.position, index = geometry.index;
    const n = index ? index.count : p.count, v = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    // ground heights on a half-metre grid: walls and pavings have thousands of vertices close together
    const heights = this.heights ||= new Map();
    const at_ = (s, d) => {
      const key = (Math.round(s * 2) + 100000) * 1000 + Math.round(d * 2) + 500;
      let y = heights.get(key);
      if (y === undefined) heights.set(key, y = way.y ? way.y(s, d) : Math.abs(d) <= 7.2 ? way.h(s) : walkY(s, d)); // the classic scenes' own paving
      return y;
    };
    // nothing to do for a mesh that stays beside the strip people use
    const geo = geometry;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const c = e.copy(geo.boundingSphere.center).applyMatrix4(mesh.matrix);
    if (Math.abs(c.x - way.x(zero - c.z)) - geo.boundingSphere.radius * mesh.matrix.getMaxScaleOnAxis() > D_SPAN + 8) return;
    for (let i = 0; i < n; i += 3) {
      let near = false;
      for (let k = 0; k < 3; k++) {
        const j = index ? index.getX(i + k) : i + k, x = p.getX(j), y = p.getY(j), z = p.getZ(j);
        v[k][0] = m[0] * x + m[4] * y + m[8] * z + m[12];
        v[k][1] = m[1] * x + m[5] * y + m[9] * z + m[13];
        v[k][2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      }
      const ps = zero - v[0][2], pd = v[0][0] - way.x(ps);
      near = Math.abs(pd) < D_SPAN + 8;
      if (!near) continue;
      if (water) {
        const len = Math.max(Math.hypot(v[1][0] - v[0][0], v[1][2] - v[0][2]), Math.hypot(v[2][0] - v[0][0], v[2][2] - v[0][2]));
        const steps = Math.min(120, Math.ceil(len / 0.4) || 1);
        for (let a = 0; a <= steps; a++) for (let c = 0; a + c <= steps; c++) {
          const u = a / steps, w = c / steps;
          const at = zero - (v[0][2] + (v[1][2] - v[0][2]) * u + (v[2][2] - v[0][2]) * w), d = v[0][0] + (v[1][0] - v[0][0]) * u + (v[2][0] - v[0][0]) * w - way.x(at);
          if (Math.abs(d) < D_SPAN && v[0][1] > at_(at, d) - 0.15) hit(at, d);
        }
        continue;
      }
      const ground = at_(ps, pd);
      if (Math.max(v[0][1], v[1][1], v[2][1]) < ground + 0.3 || Math.min(v[0][1], v[1][1], v[2][1]) > ground + 2.1) continue;
      for (let k = 0; k < 3; k++) {
        const a = v[k], b = v[(k + 1) % 3];
        const steps = Math.min(60, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.4) || 1);
        for (let t = 0; t <= steps; t++) {
          const f = t / steps, y = a[1] + (b[1] - a[1]) * f;
          if (y < ground + 0.3 || y > ground + 2.1) continue;
          const at = zero - (a[2] + (b[2] - a[2]) * f);
          hit(at, a[0] + (b[0] - a[0]) * f - way.x(at));
        }
      }
    }
  }

  // set pieces stand where they stand: their footprint is read once and kept
  event(e) {
    const frame = e.live.frame;
    if (!frame.peopleMarks) {
      const marks = new Map(), hit = (s, d) => { if (Math.abs(d) < D_SPAN) marks.set(`${Math.round(s * 3)},${Math.round(d * 3)}`, [s, d]); };
      for (const mesh of frame.group.children) {
        if (mesh.isInstancedMesh) {
          const material = [].concat(mesh.material)[0];
          if (material.transparent && !material.depthWrite) continue;
          const g = mesh.userData.near || mesh.userData.full || mesh.geometry, m = mesh.instanceMatrix.array;
          for (let i = 0; i < mesh.count; i++) {
            const o = i * 16;
            const sx = Math.hypot(m[o], m[o + 2]), sy = Math.hypot(m[o + 4], m[o + 5], m[o + 6]), sz = Math.hypot(m[o + 8], m[o + 10]);
            const points = footprint(g, sx, sy, sz), cx = m[o] / sx, cz = m[o + 2] / sx;
            for (let j = 0; j < points.length; j += 2) {
              const x = points[j], z = points[j + 1], ps = e.at - (m[o + 14] + x * cz + z * cx);
              hit(ps, m[o + 12] + x * cx - z * cz - way.x(ps));
            }
          }
        } else if (mesh.isMesh) this.solid(mesh, e.at, hit);
        else mesh.traverse((o) => { if (o.isMesh) { const p = o.getWorldPosition(new THREE.Vector3()), ps = e.at - (p.z - frame.group.position.z); hit(ps, p.x - way.x(ps)); } });
      }
      frame.peopleMarks = [...marks.values()];
    }
    for (const [s, d] of frame.peopleMarks) this.mark(s, d, 0.2);
  }
}

/* ================================ placing people =============================== */
const slope = (s) => (way.x(s + 1) - way.x(s - 1)) / 2;
// yaw that looks along the road (+1 forwards) or across it (towards increasing d when +1)
const along = (s, dir) => Math.atan2(slope(s) * dir, -dir);
const across = (s, dir) => Math.atan2(dir, slope(s) * dir);
// yaw looking from (s, d) towards (s2, d2)
const towards = (s, d, s2, d2) => {
  const m = slope(s);
  return Math.atan2(m * (s2 - s) + (d2 - d), m * (d2 - d) - (s2 - s));
};

export class People {
  constructor(scene, kit, { cyclists = true, blocked = null } = {}) {
    this.kit = kit;
    this.cyclists = cyclists;
    this.blocked = blocked;
    this.scene = scene;
    this.classic = kit;
    this.kits = new Map();   // casts of destinations: the one in use, and the one being flown to
    this.loading = Promise.resolve();
    this.wanted = this.ahead = '';
    this.route = null;
    this.profile = null;
    this.mesh = this.batch(kit);
    // soft contact shadows keep feet on the ground in flat light
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(0.5, 'rgba(0,0,0,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    this.blobs = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, opacity: 0.55 }),
      MAX_INSTANCES);
    this.blobs.frustumCulled = false;
    this.blobs.count = 0;
    this.blobs.renderOrder = 1;
    scene.add(this.blobs);

    this.chunks = new Map();
    this.waiting = new Map(); // k -> what was there when the world built it; peopled a little each frame
    this.job = null;
    this.key = '';
    this.wx = { rain: 0, snow: 0, storm: 0, sand: 0, cover: 0, wet: 0, haze: 0 };
    this.night = 0;
    this.time = 0;
    this.enabled = true;
    this.share = 1;       // share of the full crowd to show (performance setting)
    this.reach = 1;       // factor on the distances where simpler models take over
    this.dummy = new THREE.Object3D();
    this.dummy.rotation.order = 'YXZ';
    this.eye = new THREE.Vector3();
    this.look = new THREE.Vector3();
  }

  batch(kit) {
    const vertices = kit.geometries.reduce((n, g) => n + g.attributes.position.count, 0);
    const indices = kit.geometries.reduce((n, g) => n + g.index.count, 0);
    const mesh = new THREE.BatchedMesh(MAX_INSTANCES, vertices, indices, kit.material);
    mesh.name = 'people';
    this.geo = kit.geometries.map((g) => mesh.addGeometry(g));
    mesh.customDepthMaterial = kit.depth;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.sortObjects = false;
    mesh.frustumCulled = false; // each person is culled on their own
    this.used = 0;
    this.scene.add(mesh);
    return mesh;
  }

  // load (and keep) the cast and dress of a destination, ahead of arriving there
  prepare(def) {
    const profile = profileFor(def);
    this.ahead = profile.key;
    const kit = this.request(profile);
    this.trim();
    return kit;
  }

  // Casts are built one at a time: each takes tens of megabytes, and one that nobody wants any more
  // by the time its turn comes is not built at all (it resolves to null).
  request(profile) {
    let entry = this.kits.get(profile.key);
    if (!entry) {
      entry = { profile, dropped: false, kit: null };
      entry.kit = this.loading.then(() => (entry.dropped ? null : loadPeople({ cast: profile.cast, motions: profile.motions, wear: profile.wear })));
      this.loading = entry.kit.catch(() => {});
      entry.kit.catch(() => { if (this.kits.get(profile.key) === entry) this.kits.delete(profile.key); }); // try again next time
      this.kits.set(profile.key, entry);
    }
    return entry.kit;
  }

  // Frees every cast but the one on the road and the ones asked for. Done when a cast is asked for,
  // not only when one arrives: a player who changes destination again and again must not pile them up.
  trim() {
    for (const [key, entry] of this.kits) {
      if (key === this.profile?.key || key === this.wanted || key === this.ahead) continue;
      this.kits.delete(key);
      entry.dropped = true;
      entry.kit.then((k) => {
        if (!k || k === this.kit) return;
        const sheet = k.material.map?.image;
        k.dispose();
        if (sheet?.getContext) sheet.width = sheet.height = 1; // tens of megabytes: not left to the collector
      }, () => {});
    }
  }

  // route: a destination from places/engine.js loadRoute(), or null for the four classic regions
  async setPlace(route) {
    const ticket = this.ticket = (this.ticket || 0) + 1;
    // nobody is composed while the cast loads: the old route no longer matches the world
    this.reset();
    this.chunks.clear();
    this.pending = true;
    const profile = route ? profileFor(route.def) : null;
    // (a route is a whole destination: only the latest one is held on to while its cast loads)
    this.coming = route;
    route = null;
    this.route = null;
    this.wanted = profile?.key || '';
    this.ahead = '';
    const loading = profile ? this.request(profile) : this.classic;
    this.trim();
    const kit = await loading;
    if (ticket !== this.ticket) return;
    const next = this.coming;
    this.coming = null;
    this.pending = false;
    this.route = next || null;
    this.profile = profile;
    if (kit !== this.kit) {
      const old = this.mesh;
      this.scene.remove(old);
      old.dispose();
      this.kit = kit;
      this.mesh = this.batch(kit);
    }
    this.key = '';
    this.trim();
  }

  road() {
    const r = this.route;
    if (!r) return CLASSIC;
    // on a bridge the walkway is the deck the route builds (6 cm above the road), not the river bed below
    const y = (s, d) => {
      const a = Math.abs(d);
      if (a > r.half) {
        const seg = r.segmentAt(s);
        if (seg.bridge && a < r.half + (seg.pavement || 0) + 0.5) return r.roadY(s) + 0.06;
      }
      return r.surfaceY(s, d);
    };
    return { x: (s) => r.roadX(s), h: (s) => r.roadY(s), y };
  }

  reset() {
    for (const c of this.chunks.values()) this.drop(c);
    this.chunks.clear();
    this.waiting.clear();
    this.job = null;
  }

  drop(chunk) {
    for (const a of chunk.actors) {
      for (const part of a.parts) { this.mesh.deleteInstance(part.id); this.used--; }
    }
  }

  // hide everyone, for scenes that bring their own life
  set visible(v) { this.mesh.visible = this.blobs.visible = v; }
  get visible() { return this.mesh.visible; }

  get stats() {
    let people = 0, shown = 0;
    for (const c of this.chunks.values()) for (const a of c.actors) if (a.person) { people++; if (a.shown) shown++; }
    return { people, shown, instances: this.used };
  }

  // Peoples the stretches the world has built: all at once the first time (behind the map), then a few
  // milliseconds a frame, so that the frame that builds a chunk does not also people it.
  fill(here, world) {
    const gone = (k, source) => k < here - BEHIND || k > here + AHEAD || (world && world.chunks.get(k) !== source);
    for (const [k, w] of this.waiting) if (gone(k, w.source)) this.waiting.delete(k);
    if (this.job && gone(this.job.k, this.job.source)) this.job = null;
    const first = !this.chunks.size;
    for (let k = here - BEHIND; k <= here + AHEAD; k++) {
      if (this.chunks.has(k) || this.waiting.has(k) || this.job?.k === k || (world && !world.chunks.has(k))) continue;
      const source = world?.chunks.get(k);
      this.waiting.set(k, { source, seen: sight(source) });
    }
    const until = performance.now() + 2.5;
    let paused = false;
    do {
      if (!this.job) {
        if (!this.waiting.size) return;
        const k = Math.min(...this.waiting.keys()), { source, seen } = this.waiting.get(k);
        this.waiting.delete(k);
        this.job = { k, source, work: this.populate(k, source, seen) };
        if (!first) return; // start in the next frame
      }
      const step = this.job.work.next();
      if (step.done) {
        this.chunks.set(this.job.k, step.value);
        this.job = null;
        paused = !first; // one stretch at most per frame
      }
    } while (!paused && (first || performance.now() < until));
  }

  /* ---------- per frame ---------- */
  update({ s, origin, camera, world, wx = {}, night = 0, t = 0, dt = 0.016 }) {
    if (this.pending) return;
    for (const k of Object.keys(this.wx)) this.wx[k] = wx[k] || 0;
    this.night = night;
    this.time = t;
    const key = this.route ? this.route.def.id : `${place.region}:${place.scene}`;
    if (key !== this.key) { this.reset(); this.chunks.clear(); this.key = key; }
    way = this.road();

    const here = Math.floor(s / CHUNK);
    for (const [k, c] of this.chunks) {
      if (k < here - BEHIND || k > here + AHEAD || (world && world.chunks.get(k) !== c.source)) {
        this.drop(c);
        this.chunks.delete(k);
      }
    }
    this.fill(here, world);

    const u = this.kit.uniforms;
    u.uNight.value = night;
    u.uWet.value = this.wx.wet;
    u.uSnow.value = this.wx.cover;
    camera.getWorldDirection(this.look);
    this.eye.copy(camera.position);
    const need = this.demand();
    const data = this.kit.who.image.data;
    let blobs = 0;

    for (const chunk of this.chunks.values()) {
      for (const a of chunk.actors) {
        if (a.lane) this.move(a, t, dt);
        const x = way.x(a.s) + a.d, z = -(a.s - origin);
        const dx = x - this.eye.x, dz = z - this.eye.z;
        const dist = Math.hypot(dx, dz);
        // people arrive and leave where nobody is looking
        const unseen = a.fresh || dist > 55 || dx * this.look.x + dz * this.look.z < -4;
        const want = a.rank < need[a.cat] * (a.cat === 'always' ? 1 : this.share) && !(a.summery && this.wx.cover > 0.35);
        const brolly = !!a.brolly && this.wx.rain > a.brolly;
        if (unseen) { a.on = want; a.wet = brolly; a.fresh = false; }
        else if (brolly && !a.wet && this.wx.rain > a.brolly + 0.15) a.wet = true;
        const show = this.enabled && a.on && dist < FAR * this.reach && !(dist < 1.5 && Math.abs(a.y - this.eye.y + 1.4) < 2);
        a.shown = show;
        if (!show) {
          if (a.drawn) { for (const part of a.parts) this.mesh.setVisibleAt(part.id, false); a.drawn = false; }
          continue;
        }
        a.drawn = true;

        const d = this.dummy;
        d.position.set(x, a.y, z);
        d.rotation.set(a.tilt || 0, a.yaw, a.roll || 0);
        d.scale.setScalar(a.scale);
        d.updateMatrix();

        let pose = 0, next = 0, blend = 0;
        if (a.person) {
          const clip = a.avatar.anim[this.clipOf(a)];
          let f = a.lane && clip.speed
            ? (a.gait === 'ride' ? (t * a.speed / clip.speed) * clip.frames : t * clip.fps * (a.speed / clip.speed))
            : t * clip.fps * a.rate;
          f += a.phase * clip.frames;
          const i = Math.floor(f) % clip.frames;
          pose = clip.start + i;
          next = clip.start + ((i + 1) % clip.frames);
          blend = f - Math.floor(f);
          if (a.blob && blobs < MAX_INSTANCES) {
            const q = this.dummy;
            q.position.y = a.y + 0.025;
            q.scale.set(a.blob, 1, a.blob);
            q.updateMatrix();
            this.blobs.setMatrixAt(blobs++, q.matrix);
            q.position.y = a.y;
            q.scale.setScalar(a.scale);
            q.updateMatrix();
          }
        }

        const level = a.person ? (dist < LOD[0] * this.reach ? 0 : dist < LOD[1] * this.reach ? 1 : 2) : 0;
        for (const part of a.parts) {
          const visible = this.wears(a, part) && (!part.reach || dist < part.reach * this.reach);
          this.mesh.setVisibleAt(part.id, visible);
          if (!visible) continue;
          if (part.lods && part.level !== level) {
            part.level = level;
            this.mesh.setGeometryIdAt(part.id, this.geo[part.lods[level]]);
          }
          this.mesh.setMatrixAt(part.id, d.matrix);
          const o = part.id * 4, row = MAX_INSTANCES * 4;
          data[o] = pose; data[o + 1] = next; data[o + 2] = blend; data[o + 3] = a.skin || 0;
          data.set(part.tint, o + row);
          data[o + row + 3] = a.glow;
          data.set(part.tint2, o + row * 2);
          data[o + row * 2 + 3] = part.fit[4] || 0;
          data[o + row * 3] = part.fit[0]; data[o + row * 3 + 1] = part.fit[1]; data[o + row * 3 + 2] = part.fit[2]; data[o + row * 3 + 3] = part.fit[3];
        }
      }
    }
    this.kit.who.needsUpdate = true;
    this.blobs.count = blobs;
    this.blobs.instanceMatrix.needsUpdate = true;
    this.blobs.material.opacity = 0.6 - this.night * 0.3;
    way = CLASSIC;
  }

  // walkers, joggers and cyclists travel along their lane, stepping round what is in the way
  move(a, t, dt) {
    a.s = a.from + a.dir * a.speed * (t - a.t0);
    let chunk = this.chunks.get(Math.floor(a.s / CHUNK));
    // where the next stretch has nowhere to walk (water, a bridge, open drop) people turn back
    const blocked = () => {
      if (!chunk?.paths.has(a.lane)) return true;
      const holes = chunk.holes?.get(a.lane);
      return !!holes?.[Math.max(0, Math.min(CHUNK, Math.round(a.s + a.dir * 0.7 - chunk.k * CHUNK)))];
    };
    if (a.gait !== 'ride' && this.route && blocked()) {
      a.s -= a.dir * a.speed * dt;
      a.dir = -a.dir;
      a.from = a.s;
      a.t0 = t;
      chunk = this.chunks.get(Math.floor(a.s / CHUNK)) || a.home;
    }
    const path = chunk?.paths.get(a.lane);
    const bend = path ? path[Math.min(path.length - 1, Math.max(0, Math.round(a.s - chunk.k * CHUNK)))] : 0;
    a.bend += (bend - a.bend) * (1 - Math.exp(-dt * 3));
    a.d = a.base + a.bend;
    // no one on foot walks the kerb or the road itself, however the path or a partner pushes them
    if (a.gait !== 'ride' && this.route && Math.abs(a.d) < this.route.half + 0.45) a.d = (Math.sign(a.base) || 1) * (this.route.half + 0.45);
    const ground = (chunk || a.home).ground;
    a.y = a.gait === 'ride' ? way.h(a.s) : ground.y(a.s, a.d);
    a.yaw = along(a.s, a.dir);
  }

  wears(a, part) {
    if (part.when === undefined) return true;
    if (part.when === 'brolly') return a.wet;
    if (part.when === 'cold') return this.wx.snow > 0.1 || this.wx.cover > 0.3 || a.chilly;
    if (part.when === 'fair') return this.wx.rain < 0.1 && this.wx.snow < 0.1 && this.wx.cover < 0.3 && this.night < 0.5;
    if (part.when === 'bare') return !(this.wx.snow > 0.1 || this.wx.cover > 0.3 || a.chilly);
    if (part.when === 'dry') return !a.wet;
    return true;
  }

  clipOf(a) {
    if (!a.wet || a.poncho) return a.clip;
    if (a.clip === 'walk') return 'walkbrolly';
    if (a.clip === 'stroll') return 'strollbrolly';
    return a.clip === 'idle' || a.clip === 'wait' || a.clip === 'look' ? (a.avatar.anim.umbrella ? 'umbrella' : a.clip) : a.clip;
  }

  // share of each kind of activity that is out right now
  demand() {
    const { rain, snow, storm, sand, cover, haze } = this.wx, n = this.night;
    const wet = clamp01(rain * 2.5), white = clamp01(snow * 1.4), dust = clamp01(sand), bad = clamp01(storm);
    const walk = clamp01(1 - 0.3 * wet - 0.3 * bad - 0.45 * dust - 0.2 * white - 0.3 * white * bad);
    const open = rain > 0.06 || bad > 0.4 || dust > 0.3 ? 0 : snow > 0.1 ? 0.1 : cover > 0.5 ? 0.25 : 1;
    const beach = rain > 0.05 || snow > 0.05 || cover > 0.2 || bad > 0.2 || dust > 0.2 ? 0 : clamp01(1 - haze) * clamp01(1 - n * 2.2);
    return {
      city: walk * (1 - 0.3 * n),
      coast: walk * (1 - 0.65 * n),
      hike: walk * clamp01(1 - wet * 0.6) * clamp01(1 - n * 1.6),
      terrace: open * (1 - 0.1 * n),
      seat: open * clamp01(1 - 1.3 * n),
      beach,
      ride: (rain > 0.06 || bad > 0.4 || dust > 0.2 ? 0.12 : snow > 0.05 || cover > 0.3 ? 0.1 : 1) * (1 - 0.7 * n),
      jog: clamp01(walk - 0.3 * wet - 0.3 * white) * (1 - 0.55 * n),
      work: (rain > 0.3 || bad > 0.4 ? 0 : 1) * clamp01(1 - n * 2) * (1 - white * 0.8) * (cover > 0.5 ? 0 : 1),
      trade: (bad > 0.5 || dust > 0.5 ? 0.3 : 1),
      always: 1,
    };
  }

  /* ---------- building a stretch ---------- */
  // Generators: they pause between pieces of work and return the chunk. `seen` is sight(source).
  *populate(k, source, seen) {
    if (this.route) return yield* this.populatePlace(k, source, seen);
    let seed = (k * 7349 + place.region * 977 + 31) % 100003;
    const rnd = () => hash(seed++ * 1.0137);
    const chunk = {
      k, source, actors: [], paths: new Map(), ground: new Ground(k, source),
      occupancy: new Occupancy(k),
    };
    yield* chunk.occupancy.read(k, seen);
    if (this.blocked) yield* chunk.occupancy.ask(k, this.blocked);
    yield;
    const s0 = k * CHUNK;
    // the same crowding rule the buildings use, so people follow the streets
    const weights = biomeAt(s0 + CHUNK / 2).map((w) => clamp01((w - 0.35) / 0.55));
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    const roll = rnd() * total;
    const scene = roll < weights[0] ? 0 : roll < weights[0] + weights[1] ? 1 : 2;
    const id = region().id;
    const ctx = new Stretch(this, chunk, rnd, id, s0, k);
    [ctx.coast, ctx.city, ctx.hills][scene].call(ctx);
    ctx.finish();
    return chunk;
  }

  *populatePlace(k, source, seen) {
    way = this.road();
    const route = this.route, s0 = k * CHUNK;
    let seed = (k * 7349 + [...route.def.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) + 31) % 100003;
    const rnd = () => hash(seed++ * 1.0137);
    const chunk = { k, source, actors: [], paths: new Map(), holes: new Map(), ground: new Ground(k, source), occupancy: new Occupancy(k) };
    yield* chunk.occupancy.read(k, seen);
    for (const e of route.events) {
      if (e.live && e.at - 30 < s0 + CHUNK && e.at + e.span + 30 > s0) { chunk.occupancy.event(e); yield; }
    }
    if (this.blocked) yield* chunk.occupancy.ask(k, this.blocked, route.half - 0.5, route.half + 5);
    yield;
    const ctx = new Place(this, chunk, rnd, route, this.profile, s0, k);
    ctx.compose();
    ctx.finish();
    return chunk;
  }
}

// Composes one stretch of road: fixed scenes first, then lanes that route around them.
class Stretch {
  constructor(people, chunk, rnd, id, s0, k) {
    Object.assign(this, { people, chunk, rnd, id, s0, k, lanes: [] });
    this.occ = chunk.occupancy;
    this.ground = chunk.ground;
    this.keep = people.route ? people.route.keep : region().leftHand ? -1 : 1;
    const wx = people.wx;
    this.cold = id === 'iceland' || wx.snow > 0.1 || wx.cover > 0.3;
  }

  pick(list) { return list[Math.min(list.length - 1, Math.floor(this.rnd() * list.length))]; }
  between(a, b) { return a + (b - a) * this.rnd(); }
  side() { return this.rnd() < 0.5 ? -1 : 1; }
  at(m = 4) { return this.s0 + m + this.rnd() * (CHUNK - m * 2); }

  avatar(tags, not = []) {
    const all = this.people.kit.avatars;
    let list = all.filter((a) => tags.some((t) => a.tags.includes(t) || a.id === t) && !not.some((t) => a.tags.includes(t)));
    if (this.cold) {
      const warm = list.filter((a) => a.tags.includes('warm'));
      list = warm.length ? warm : all.filter((a) => a.tags.includes('warm') && a.tags.includes('casual'));
    }
    return this.pick(list.length ? list : all);
  }

  instance(actor, geometry, { when, reach, body = false, tint = [1, 1, 1], tint2 = tint, fit = [1, 1, 1, 0] } = {}) {
    const P = this.people;
    if (P.used >= MAX_INSTANCES - 1) return;
    const id = P.mesh.addInstance(P.geo[geometry]);
    P.used++;
    P.mesh.setVisibleAt(id, false);
    actor.parts.push({ id, when, reach, body, level: 0, tint, tint2, fit });
    return actor.parts[actor.parts.length - 1];
  }

  prop(actor, name, options) { return this.instance(actor, this.people.kit.props[name], options); }

  // a skinned part (body or garment) with its three levels of detail
  skin(actor, lods, options) {
    const part = this.instance(actor, lods[0], options);
    if (part) part.lods = lods;
    return part;
  }

  actor(fields) {
    const a = { s: 0, d: 0, y: 0, yaw: 0, scale: 1, parts: [], cat: 'always', rank: this.rnd(), glow: 0.05, fresh: true, on: false, wet: false, ...fields };
    this.chunk.actors.push(a);
    return a;
  }

  // a person at (s, d); `clip` picks the motion
  person(s, d, yaw, clip, o = {}) {
    const avatar = o.avatar || this.avatar(o.tags || ['casual']);
    const child = avatar.tags.includes('child');
    if (!avatar.anim[clip]) clip = avatar.anim[clip === 'wait' || clip === 'phone' ? 'look' : 'idle'] ? (avatar.anim.look ? 'look' : 'idle') : 'idle';
    const a = this.actor({
      person: true, avatar, clip, s, d, yaw,
      y: o.y ?? this.ground.y(s, d),
      scale: this.between(0.96, 1.04),
      phase: this.rnd(), rate: this.between(0.85, 1.15),
      cat: o.cat || 'city', rank: o.rank ?? this.rnd(), glow: o.glow ?? 0.05,
      blob: o.blob ?? 0.85,
      brolly: avatar.anim.umbrella && o.brolly !== false && this.rnd() < 0.85 ? this.between(0.06, 0.2) : 0,
      chilly: this.cold && this.rnd() < 0.55,
      summery: !avatar.tags.includes('warm'),
    });
    this.dress(a, o, clip, child);
    return a;
  }

  hat(a, name, when, tint, rise = 0.105, wide = 1.1) {
    const [topY, halfX, cz, depth] = a.avatar.headBox;
    this.prop(a, name, { when, tint, reach: 55, fit: [halfX * wide + 0.008, rise, depth * wide * 0.95 + 0.012, topY - rise + (name === 'sunhat' ? 0.002 : 0.016), cz] });
  }

  dress(a, o, clip, child) {
    const { avatar } = a;
    const plain = avatar.tags.includes('business') || avatar.tags.includes('chef');
    const top = plain ? [1, 1, 1] : this.pick(TOPS), bottom = plain ? [1, 1, 1] : this.pick(BOTTOMS);
    this.skin(a, avatar.lods, { body: true, tint: top, tint2: bottom });
    if (a.brolly) this.prop(a, 'umbrella', { when: 'brolly', tint: this.pick(BROLLY), reach: 130 });

    if (o.hat === 'helmet') this.hat(a, 'helmet', undefined, this.pick(CANVAS), 0.11, 1.18);
    else {
      if (this.rnd() < (plain ? 0.15 : this.cold ? 0.6 : 0.45)) this.hat(a, 'beanie', 'cold', this.pick(WOOL), 0.128, 1.08);
      if (o.hat && this.rnd() < 0.7) this.hat(a, o.hat, o.hat === 'sunhat' ? 'fair' : 'bare', this.pick(CANVAS), o.hat === 'cap' ? 0.088 : 0.1, o.hat === 'cap' ? 1.03 : 1.1);
      if (!child && this.rnd() < 0.5) this.prop(a, 'scarf', { when: 'cold', tint: this.pick(WOOL), reach: 40 });
    }
    if (o.backpack) this.prop(a, 'backpack', { tint: this.pick(o.backpack === true ? BAGS : o.backpack), reach: 110 });
    else if (!child && o.bags !== false) {
      const r = this.rnd();
      if (r < 0.2) this.prop(a, 'satchel', { tint: this.pick(BAGS), reach: 70, fit: [1, a.avatar.height / 1.78, 1, 0] });
      else if (r < 0.33 && (clip === 'walk' || clip === 'stroll')) this.prop(a, 'shopping', { tint: this.pick(CANVAS), reach: 80 });
      else if (r < 0.42) this.prop(a, 'backpack', { tint: this.pick(BAGS), reach: 90 });
    }
  }

  // a thing standing at (s, d)
  thing(name, s, d, yaw, o = {}) {
    const a = this.actor({ name, s, d, yaw, y: o.y ?? this.ground.y(s, d), cat: o.cat || 'always', rank: o.rank ?? 0, glow: o.glow ?? 0.05, tilt: o.tilt, roll: o.roll });
    this.prop(a, name, { tint: o.tint, tint2: o.tint2, fit: o.fit, reach: o.reach });
    return a;
  }

  // is there room for a disc at every listed point?
  room(points) { return points.every(([s, d, r]) => s > this.s0 - 4 && s < this.s0 + CHUNK + 4 && this.occ.free(s, d, r)); }
  claim(points) { for (const [s, d, r] of points) this.occ.mark(s, d, r); }

  // try a few places near (s, d) until the footprint fits
  fit(s, d, shape, tries = 7) {
    for (let i = 0; i < tries; i++) {
      const s2 = s + (i ? this.between(-12, 12) : 0), d2 = d + (i > 3 ? this.between(-0.6, 0.6) : 0);
      const points = shape(s2, d2);
      if (this.room(points)) { this.claim(points); return [s2, d2]; }
    }
    return null;
  }

  /* ----- moving people ----- */
  lane(key, d, dir, speed, min = 7.95, max = 99) {
    const lane = { key, d, dir, speed, min, max };
    this.lanes.push(lane);
    return lane;
  }

  mover(lane, s, o = {}) {
    const d = lane.d + (o.offset || 0);
    const gait = o.gait || 'walk';
    const a = this.person(s, d, along(s, lane.dir), gait, { ...o, blob: gait === 'ride' ? 0 : 0.85 });
    if (a.clip !== gait) a.clip = a.avatar.anim[gait] ? gait : 'walk';
    Object.assign(a, { lane: lane.key, base: d, dir: lane.dir, speed: lane.speed, from: s, t0: this.people.time, bend: 0, gait: a.clip, home: this.chunk });
    if (o.brolly === false) a.brolly = 0;
    return a;
  }

  // walkers spread along a lane: alone, in pairs, or with a child
  walkers(lane, count, o = {}) {
    const n = Math.floor(count + this.rnd());
    for (let i = 0; i < n; i++) {
      const s = this.s0 + ((i + 0.15 + this.rnd() * 0.7) * CHUNK) / n;
      const gait = this.rnd() < 0.7 ? 'walk' : 'stroll';
      const cat = o.cat || 'city';
      const look = { tags: o.tags || ['casual', 'business'], cat, glow: o.glow, backpack: o.backpack && this.rnd() < o.backpack, hat: o.hat, gait };
      const r = this.rnd(), rank = this.rnd();
      if (r < (o.pairs ?? 0.28)) {
        this.mover(lane, s, { ...look, offset: -0.31, rank });
        this.mover(lane, s + this.between(-0.15, 0.15), { ...look, offset: 0.31, rank });
      } else if (r < (o.pairs ?? 0.28) + (o.children ?? 0.1)) {
        this.mover(lane, s, { ...look, offset: -0.27, rank });
        this.mover(lane, s, { ...look, offset: 0.3, rank, avatar: this.avatar(['child']) });
      } else this.mover(lane, s, { ...look, offset: this.between(-0.15, 0.15), rank });
    }
  }

  // cyclists ride at the road's edge, with the traffic
  cyclists(chance) {
    if (!this.people.cyclists || this.rnd() > chance) return;
    const side = this.side(), dir = side * this.keep, speed = this.between(4.2, 6.5);
    const lane = this.lane(`ride${side}`, side * 6.62, dir, speed);
    const s = this.at();
    const n = this.rnd() < 0.3 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const rider = this.avatar(['casual', 'sport', 'summer'], ['child', 'chef']);
      const a = this.mover(lane, s - dir * i * 3.2, { gait: 'ride', avatar: rider, cat: 'ride', hat: 'helmet', brolly: false, bags: false, backpack: this.rnd() < 0.4 });
      const size = a.avatar.anim.info.legs / 0.82;
      this.prop(a, 'bike', { tint: this.pick(CANVAS), fit: [size, size, size, 0] });
    }
  }

  jogger(d, chance) {
    if (this.rnd() > chance) return;
    const dir = this.side(), lane = this.lane(`jog${d > 0 ? 1 : -1}`, d, dir, this.between(2.3, 2.9));
    const runner = this.avatar(['sport', 'summer', 'f04', 'm04'], ['child']);
    this.mover(lane, this.at(), { gait: 'jog', avatar: runner, cat: 'jog', brolly: false, bags: false });
  }

  /* ----- scenes ----- */
  terrace(side, d0, { tables = 3, cat = 'terrace', parasol = 0.65 } = {}) {
    const n = 2 + Math.floor(this.rnd() * (tables - 1)), gap = 2.35, len = n * gap;
    const spot = this.fit(this.s0 + this.between(6, CHUNK - 6 - len), side * d0, (s, d) => {
      const out = [];
      for (let x = -1; x <= len - 1.3; x += 0.75) out.push([s + x, d, 0.42]);
      return out;
    });
    if (!spot) return;
    const [s, d] = spot;
    const frame = this.pick(CANVAS), awning = this.pick(CANVAS), shade = this.rnd() < parasol;
    const glow = 0.3;
    for (let i = 0; i < n; i++) {
      const st = s + i * gap, rank = this.rnd() * 0.8;
      const seats = [-1, 1].map((end) => ({ end, used: this.rnd() < 0.72 }));
      let height = 0.74, occupants = 0;
      for (const seat of seats) {
        const cs = st + seat.end * 0.68, yaw = towards(cs, d, st, d);
        let size = 0.49;
        if (seat.used) {
          const avatar = this.avatar(['casual', 'business'], ['child']);
          const talk = this.rnd() < 0.45;
          this.person(cs, d, yaw, talk ? 'talksit' : 'sittable', { avatar, cat, rank, glow, brolly: false, bags: false, blob: 1 });
          size = avatar.anim.seat;
          height = avatar.anim.table;
          occupants++;
        }
        this.thing('chair', cs, d, yaw, { tint: frame, fit: [1, size / 0.49, 1, 0], glow, reach: 130 });
      }
      this.thing('table', st, d, along(st, 1), { fit: [1, height / 0.74, 1, 0], glow, reach: 150 });
      if (occupants) this.thing('cups', st, d, along(st, 1) + this.rnd() * 6.3, { y: this.ground.y(st, d) + height - 0.74, cat, rank, glow, reach: 45 });
      if (shade && i % 2 === 0) this.thing('parasol', st + 0.02, d, this.rnd(), { tint: awning, glow });
    }
    if (this.rnd() < 0.45) { // a waiter at one of the tables
      const st = s + Math.floor(this.rnd() * n) * gap + 0.15, wd = d - side * 0.82;
      this.claim([[st, wd, 0.3]]);
      this.person(st, wd, towards(st, wd, st - 0.15, d), this.pick(['idle', 'talk', 'listen']), { avatar: this.avatar(['chef', 'business']), cat, rank: 0.3, glow, brolly: false, bags: false });
    }
  }

  vendor(side, d0, kind, cat = 'trade') {
    const half = kind === 'cart' ? 0.8 : 1.15;
    // room for the barrow and for whoever serves behind it
    const spot = this.fit(this.at(8), side * d0, (s, d) => [...[-half, -half / 2, 0, half / 2, half].map((x) => [s + x, d, 0.55]), ...[-0.3, 0.3].map((x) => [s + x, d + side * 0.72, 0.3])]);
    if (!spot) return;
    const [s, d] = spot;
    const yaw = across(s, -side);
    const glow = 0.4, rank = this.rnd() * 0.6;
    this.thing(kind, s, d, yaw, { tint: this.pick(CANVAS), cat, rank, glow });
    this.person(s + this.between(-0.3, 0.3), d + side * 0.72, yaw, this.pick(['talk', 'idle', 'listen']), { avatar: this.avatar(['chef', 'vendor', 'm06']), cat, rank, glow, brolly: false, bags: false });
    const guests = Math.floor(this.rnd() * 2.6);
    for (let i = 0; i < guests; i++) {
      const gs = s + (i - (guests - 1) / 2) * 0.68 + this.between(-0.1, 0.1), gd = d - side * this.between(0.82, 1.0);
      this.claim([[gs, gd, 0.25]]);
      this.person(gs, gd, towards(gs, gd, s, d), this.pick(['idle', 'look', 'talk', 'wait']), { cat: 'city', rank: rank + 0.05, glow });
    }
  }

  chat(side, d0, o = {}) {
    const n = 2 + Math.floor(this.rnd() * 2.4);
    const spot = this.fit(this.at(), side * d0, (s, d) => [[s, d, 0.85]]);
    if (!spot) return;
    const [s, d] = spot;
    const start = this.rnd() * 6.3, rank = this.rnd();
    for (let i = 0; i < n; i++) {
      const angle = start + (i / n) * Math.PI * 2, r = n === 2 ? 0.5 : 0.66;
      const ps = s + Math.cos(angle) * r, pd = d + Math.sin(angle) * r;
      this.person(ps, pd, towards(ps, pd, s, d), i === 0 ? this.pick(['talk', 'talk2']) : this.pick(['listen', 'listen', 'talk', 'idle']),
        { ...o, rank, avatar: i === 2 && this.rnd() < 0.25 ? this.avatar(['child']) : undefined });
    }
  }

  lone(side, d0, o = {}) {
    const spot = this.fit(this.at(), side * d0, (s, d) => [[s, d, 0.4]]);
    if (!spot) return;
    const [s, d] = spot;
    const clip = o.clip || this.pick(['phone', 'phone', 'wait', 'look']);
    const a = this.person(s, d, o.yaw?.(s) ?? across(s, -side) + this.between(-0.8, 0.8), clip, o);
    if (clip === 'phone') this.prop(a, 'phone', { when: 'dry', reach: 40 });
    if (clip === 'photo') this.prop(a, 'camera', { reach: 70 });
    return a;
  }

  photographer(side, d0, cat, facing = side) {
    const a = this.lone(side, d0, { clip: 'photo', cat, yaw: (s) => across(s, facing) + this.between(-0.5, 0.5), tags: ['casual', 'hiker'], backpack: this.rnd() < 0.6, hat: 'cap', brolly: false });
    if (a && this.rnd() < 0.6) this.lone(side, d0 + 0.2, { cat, rank: a.rank, clip: this.pick(['look', 'idle', 'talk']), yaw: (s) => across(s, facing) + this.between(-0.7, 0.7), tags: ['casual', 'hiker'], hat: 'cap' });
  }

  busStop(side, d0 = 10.35) {
    const spot = this.fit(this.s0 + this.between(20, 60), side * d0, (s, d) => [-1.6, -0.8, 0, 0.8, 1.6, 2].map((x) => [s + x, d, 0.62]), 10);
    if (!spot) return;
    const [s, d] = spot;
    const yaw = across(s, -side);
    // the shelter's own x axis runs along the road, its z axis towards it
    const local = (lx, lz) => [s - side * lx, d - side * lz];
    this.thing('shelter', s, d, yaw, { glow: 0.3 });
    const rank = this.rnd();
    const wait = (lx, lz, clip) => {
      const [ps, pd] = local(lx, lz);
      const a = this.person(ps, pd, yaw + this.between(-0.7, 0.7), clip, { cat: 'city', rank: rank + this.rnd() * 0.25, glow: 0.3, brolly: false });
      if (clip === 'phone') this.prop(a, 'phone', { reach: 40 });
    };
    if (this.rnd() < 0.75) {
      const [ps, pd] = local(0.5, -0.3);
      const avatar = this.avatar(['casual', 'business'], ['child']);
      this.person(ps, pd, yaw, 'sit', { avatar, y: this.ground.y(ps, pd) + 0.47 - avatar.anim.seat, cat: 'city', rank, glow: 0.3, brolly: false, bags: false, blob: 0 });
    }
    if (this.rnd() < 0.8) wait(-0.9, 0.1, this.pick(['wait', 'phone', 'look']));
    if (this.rnd() < 0.6) wait(-0.25, 0.42, this.pick(['wait', 'idle', 'phone']));
    if (this.rnd() < 0.4) wait(1.3, 0.35, this.pick(['wait', 'look']));
  }

  bench(side, d0, faceOut, cat) {
    const spot = this.fit(this.at(), side * d0, (s, d) => [-0.7, 0, 0.7].map((x) => [s + x, d, 0.45]));
    if (!spot) return;
    const [s, d] = spot;
    const yaw = across(s, faceOut ? side : -side);
    this.thing('bench', s, d, yaw);
    const rank = this.rnd();
    for (const x of [-0.45, 0.4]) {
      if (this.rnd() < 0.25) continue;
      const avatar = this.avatar(['casual', 'hiker'], ['child']);
      this.person(s + x, d, yaw, this.rnd() < 0.3 ? 'talksit' : 'sit', { avatar, y: this.ground.y(s + x, d) + 0.47 - avatar.anim.seat, cat, rank, brolly: false, bags: false, blob: 0 });
    }
  }

  gardener(side, d0) {
    const spot = this.fit(this.at(), side * d0, (s, d) => [-0.8, 0, 0.8].map((x) => [s + x, d, 0.8]));
    if (!spot) return;
    const [s, d] = spot;
    // a bed needs level ground
    const heights = [[-0.9, -0.75], [-0.9, 0.75], [0.9, -0.75], [0.9, 0.75]].map(([x, z]) => this.ground.y(s + x, d + z) - (roadY(s + x) - roadY(s)));
    if (Math.max(...heights) - Math.min(...heights) > 0.22) return;
    const yaw = along(s, 1);
    this.thing('garden', s, d, yaw, { reach: 120 });
    const rank = this.rnd();
    const worker = this.person(s - 0.55, d + 0.28, along(s, 1) + this.between(-0.2, 0.2), 'garden', { avatar: this.avatar(['gardener', 'm05', 'f09', 'mdeliv']), cat: 'work', rank, brolly: false, bags: false, hat: this.id === 'japan' ? 'sunhat' : 'cap' });
    if (worker.clip === 'garden') this.prop(worker, 'hoe', { reach: 90 });
    if (this.rnd() < 0.55) this.person(s + 0.55, d - 0.2, this.between(0, 6.3), 'crouch', { avatar: this.avatar(['gardener', 'f09', 'm05', 'mdeliv']), cat: 'work', rank, brolly: false, bags: false, hat: 'sunhat', blob: 0.9 });
  }

  // loungers on the sand under a parasol
  beachSpot() {
    const spot = this.fit(this.at(), -this.between(11.6, 15), (s, d) => [[s, d, 1.3], [s + 1.3, d, 0.8]]);
    if (!spot) return;
    const [s, d] = spot;
    const tiltAt = (ps, pd) => Math.atan((this.ground.y(ps, pd + 0.6) - this.ground.y(ps, pd - 0.6)) / 1.2);
    const rank = this.rnd(), stripe = this.pick(CANVAS);
    // facing the sea; the ground falls away ahead, so tip with it
    const yaw = across(s, -1), tilt = tiltAt(s, d);
    this.thing('parasol', s + 0.55, d + 0.45, this.rnd(), { tint: stripe, roll: 0, cat: 'beach', rank });
    const count = 1 + Math.floor(this.rnd() * 2.2);
    for (let i = 0; i < count; i++) {
      const ps = s - 0.5 + i * 1.15, y = this.ground.y(ps, d);
      this.thing('towel', ps, d, yaw, { tint: this.pick(CANVAS), tilt: tilt, cat: 'beach', rank });
      const a = this.person(ps, d, yaw, 'lounge', { tags: ['summer', 'child'], y: y + 0.01, cat: 'beach', rank, brolly: false, bags: false, blob: 0, hat: 'sunhat' });
      a.tilt = tilt * 0.8;
    }
    if (this.rnd() < 0.6) this.thing('cooler', s + 1.45, d + 0.2, this.rnd() * 6.3, { tint: this.pick(CANVAS), cat: 'beach', rank, reach: 70 });
  }

  // the line along the water at a little above sea level
  shore(s) {
    let d = -16;
    while (d > -46 && this.ground.y(s, d) > 0.45) d -= 0.5;
    return d;
  }

  angler() {
    const s = this.at(), d = this.shore(s) + 0.3;
    if (!this.room([[s, d, 0.5]])) return;
    this.claim([[s, d, 0.8]]);
    const rank = this.rnd();
    const a = this.person(s, d, across(s, -1) + this.between(-0.35, 0.35), 'fish', { avatar: this.avatar(['m05', 'm04', 'm12', 'm06']), cat: 'work', rank, brolly: false, bags: false, hat: 'cap' });
    if (a.clip === 'fish') this.prop(a, 'rod', {});
    this.thing('bucket', s + 0.75, d + 0.2, along(s, 1), { cat: 'work', rank, reach: 80 });
  }

  /* ----- the three kinds of scenery ----- */
  city() {
    const id = this.id;
    for (const side of [-1, 1]) {
      // scenes beside the buildings and at the kerb come first
      if (side === (this.k % 2 ? 1 : -1) && this.k % 3 === 1) this.busStop(side);
      const cafes = { europe: 0.75, usa: 0.4, japan: 0.15, iceland: 0.45 }[id];
      const front = { europe: 14.95, usa: 14.45, japan: 13.9, iceland: 14.0 }[id];
      if (this.rnd() < cafes) this.terrace(side, front, { tables: id === 'europe' ? 5 : 3 });
      if (this.rnd() < { japan: 0.3, usa: 0.18, europe: 0.1, iceland: 0.07 }[id]) this.vendor(side, id === 'japan' ? 13.9 : 13.75, id === 'japan' ? 'yatai' : id === 'europe' ? 'stall' : 'cart');
      if (this.rnd() < 0.55) this.chat(side, this.pick([11.55, 14.2]), { cat: 'city', glow: 0.25, tags: ['casual', 'business'] });
      if (this.rnd() < 0.6) this.lone(side, this.pick([11.3, 14.3]), { cat: 'city', glow: 0.25, tags: ['casual', 'business'] });
      if (this.rnd() < 0.08) this.photographer(side, 11.4, 'city', side);
    }
    for (const side of [-1, 1]) {
      // with parked cars at the kerb the nearer walking lane keeps further in
      const near = this.lane(`a${side}`, side * (this.people.blocked ? 10.85 : 10.25), side, 1.18);
      const far = this.lane(`b${side}`, side * 12.75, -side, 1.04);
      const busy = id === 'iceland' ? 0.55 : id === 'japan' ? 1.15 : 1;
      this.walkers(near, 3.9 * busy, { glow: 0.34 });
      this.walkers(far, 3.6 * busy, { glow: 0.46 });
    }
    this.cyclists(0.3);
    this.jogger(this.side() * 8.95, id === 'japan' ? 0.06 : 0.12);
  }

  coast() {
    const id = this.id, warm = id !== 'iceland';
    if (warm) {
      for (let i = 0; i < 2; i++) if (this.rnd() < (id === 'japan' ? 0.4 : 0.65)) this.beachSpot();
      if (this.rnd() < 0.35) {
        const s = this.at(), d = this.shore(s) + this.between(1.2, 4);
        if (this.room([[s, d, 0.8]])) {
          const rank = this.rnd();
          this.person(s, d, across(s, -1) + this.between(-0.6, 0.6), 'idle', { tags: ['summer'], cat: 'beach', rank, hat: 'sunhat', brolly: false, bags: false });
          this.person(s + 0.7, d + 0.1, across(s, -1) + this.between(-0.6, 0.6), 'look', { tags: ['summer', 'child'], cat: 'beach', rank, brolly: false, bags: false });
        }
      }
    }
    if (this.rnd() < 0.3) this.angler();
    if (this.rnd() < (warm ? 0.15 : 0.45)) this.photographer(-1, warm ? 10.7 : 11.5, 'coast', -1);
    if (this.rnd() < (warm ? 0.22 : 0.05)) this.vendor(1, 11.6, id === 'europe' ? 'stall' : 'cart', 'seat');
    if (id === 'europe' && this.rnd() < 0.4) this.terrace(1, 11.9, { tables: 4, cat: 'seat', parasol: 0.95 });
    if ((id === 'europe' || id === 'japan') && this.rnd() < 0.3) this.gardener(1, 11.6);
    if (this.rnd() < 0.3) this.chat(this.side(), 11.2, { cat: 'coast', tags: ['casual', 'summer'] });
    if (this.rnd() < 0.2) this.bench(-1, 10.7, true, 'coast');

    const busy = warm ? 1 : 0.35;
    const tags = ['casual', 'summer'];
    this.walkers(this.lane('sea1', -9.15, 1, 1.0), 1.5 * busy, { cat: 'coast', tags, hat: 'sunhat', pairs: 0.4 });
    this.walkers(this.lane('sea2', -10.15, -1, 1.1), 1.2 * busy, { cat: 'coast', tags, hat: 'cap', pairs: 0.35 });
    this.walkers(this.lane('land', 9.75, -1, 1.0), 1.3 * busy, { cat: 'coast', tags, pairs: 0.3 });
    this.jogger(-8.95, warm ? 0.35 : 0.1);
    this.cyclists(0.3);
  }

  hills() {
    const id = this.id;
    if ((id === 'europe' || id === 'japan') && this.rnd() < 0.55) this.gardener(this.side(), this.between(11.0, 12.2));
    if (this.rnd() < (id === 'iceland' ? 0.4 : 0.3)) this.photographer(this.side(), this.between(9.3, 10.6), 'hike');
    // whoever visits a waterfall stands where they can see it
    if (id === 'iceland' && this.k % 4 === 1) this.photographer(this.k % 8 === 1 ? 1 : -1, 10.4, 'hike');
    if (this.rnd() < 0.18) this.bench(this.side(), 9.9, this.rnd() < 0.5, 'hike');
    if (this.rnd() < 0.14) this.chat(this.side(), 10.2, { cat: 'hike', tags: ['hiker', 'casual'], backpack: true });
    for (const side of [-1, 1]) {
      if (this.rnd() > 0.55) continue;
      const lane = this.lane(`hike${side}`, side * 8.95, this.side(), 0.98);
      this.walkers(lane, 0.7, { cat: 'hike', tags: ['hiker', 'casual'], backpack: 0.85, hat: 'cap', pairs: 0.5, children: 0.05 });
    }
    this.cyclists(0.3);
  }

  walkable() { return true; }

  // where a lane cannot be got through (a wall, water, a stall across the whole pavement) walkers
  // do not start, and those who come up to it turn round
  stops(lane, path) {
    const holes = new Uint8Array(CHUNK + 1);
    for (let i = 0; i <= CHUNK; i++) {
      const s = this.s0 + i, d = lane.d + path[i], a = Math.abs(d);
      if (a <= lane.min - 0.05 || a > lane.max + 0.05 || !this.occ.free(s, d, 0.22) || !this.walkable(s, d)) holes[i] = 1;
    }
    this.chunk.holes.set(lane.key, holes);
    this.chunk.actors = this.chunk.actors.filter((a) => {
      if (a.lane !== lane.key) return true;
      const i = Math.round(a.s - this.s0);
      if (![-1, 0, 1].some((n) => holes[i + n])) return true;
      for (const part of a.parts) { this.people.mesh.deleteInstance(part.id); this.people.used--; }
      return false;
    });
  }

  // Bend every lane round whatever stands in it: the cheapest line through the stretch that keeps
  // clear, leaning back to its own offset, and never stepping aside faster than a walker would.
  finish() {
    const STEP = 0.25, N = 19, MID = (N - 1) / 2;
    const from = new Int8Array((CHUNK + 1) * N);
    let cost = new Float32Array(N), next = new Float32Array(N);
    for (const lane of this.lanes) {
      const raw = new Float32Array(CHUNK + 1);
      if (!lane.key.startsWith('ride')) {
        const out = Math.sign(lane.d);
        for (let i = 0; i <= CHUNK; i++) {
          for (let j = 0; j < N; j++) {
            const off = (j - MID) * STEP, d = lane.d + off * out;
            let c = Math.abs(off) * 0.25;
            if (Math.abs(d) <= lane.min || Math.abs(d) > lane.max || !this.occ.free(this.s0 + i, d, 0.3) || !this.walkable(this.s0 + i, d)) c += 1000;
            else if (!this.occ.free(this.s0 + i, d, 0.55)) c += 1; // two abreast would brush it
            if (i === 0 || i === CHUNK) c += Math.abs(off) * 8;    // meet the next stretch
            if (i) {
              let best = j, value = cost[j];
              if (j > 0 && cost[j - 1] + 0.3 < value) { best = j - 1; value = cost[j - 1] + 0.3; }
              if (j < N - 1 && cost[j + 1] + 0.3 < value) { best = j + 1; value = cost[j + 1] + 0.3; }
              from[i * N + j] = best;
              c += value;
            }
            next[j] = c;
          }
          [cost, next] = [next, cost];
        }
        let j = 0;
        for (let q = 1; q < N; q++) if (cost[q] < cost[j]) j = q;
        for (let i = CHUNK; i >= 0; i--) {
          raw[i] = (j - MID) * STEP * out;
          j = from[i * N + j];
        }
      }
      const path = Float32Array.from(raw, (v, i) => (raw[Math.max(0, i - 1)] + v * 2 + raw[Math.min(CHUNK, i + 1)]) / 4);
      this.chunk.paths.set(lane.key, path);
      if (this.people.route) this.stops(lane, path);
    }
    for (const a of this.chunk.actors) {
      if (a.lane) a.bend = this.chunk.paths.get(a.lane)?.[Math.max(0, Math.min(CHUNK, Math.round(a.s - this.s0)))] || 0;
    }
    delete this.chunk.occupancy;
  }
}

const Place = PlaceStretch(Stretch, { along, across, towards, CHUNK });
