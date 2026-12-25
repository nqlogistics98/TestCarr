// Builds the player's car asset from two permissively licensed sources:
//   - "Car Concept" (c) 2024 Darmstadt Graphics Group GmbH, model and textures by Eric Chadwick, CC BY 4.0
//     https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept
//     Changes: every logo and trademark removed, wheels straightened, parts merged and simplified,
//     a low-detail copy and a baked ground-occlusion map added.
//   - Microsoft Rocketbox avatar (MIT, (c) 2020 Microsoft) posed as the driver.
// Writes assets/car/car.glb and assets/car/ao.webp. Raw downloads go to .cache/car_concept/.
// Behind a proxy run with NODE_USE_ENV_PROXY=1:  node tools/pack-car.mjs
import { mkdir, readFile, stat, writeFile, rename } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, simplifyPrimitive, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CACHE = process.env.CAR_CACHE || join(ROOT, '.cache', 'car_concept');
const OUT = join(ROOT, 'assets', 'car');

/* ---------- downloads ---------- */
const KHR = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/';
const RB = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/';
const AVATAR = 'Assets/Avatars/Adults/Female_Adult_07/';
const FILES = [
  ['CarConcept.glb', KHR + 'glTF-Binary/CarConcept.glb'],
  ['LICENSE.md', KHR + 'LICENSE.md'],
  ['driver/avatar.fbx', RB + AVATAR + 'Export/Female_Adult_07.fbx'],
  ['driver/b.tga', RB + AVATAR + 'Textures/f007_body_color.tga'],
  ['driver/h.tga', RB + AVATAR + 'Textures/f007_head_color.tga'],
  ['driver/o.tga', RB + AVATAR + 'Textures/f007_opacity_color.tga'],
  ['driver/sit.fbx', RB + 'Assets/Animations/static/f_sit_chair_idle_neutral_01.max.fbx'],
  ['driver/LICENSE.md', RB + 'LICENSE.md'],
];
async function fetchAll() {
  for (const [name, url] of FILES) {
    const file = join(CACHE, name);
    if (await stat(file).then((s) => s.size > 0, () => false)) continue;
    await mkdir(dirname(file), { recursive: true });
    const res = await fetch(url, { headers: { 'User-Agent': 'chill-drive-game/1.0' } });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    await writeFile(file + '.part', Buffer.from(await res.arrayBuffer()));
    await rename(file + '.part', file);
    console.log('fetched', name);
  }
}

/* ---------- small maths ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* ---------- car geometry ---------- */
const CLASS = {
  'Paint 1 Carmine': 'paint', 'Paint 2 Carmine': 'black', Glass: 'glass', Mechanical: 'mech', '': 'trim',
  'Interior 1': 'plastic', 'Panel Sides': 'plastic', Floormat: 'floor', Hardware: 'hardware',
  'Interior 3 Carmine': 'accent', 'Interior 2': 'leather', Dashboard: 'dash', License: 'plate',
  Signallight: 'signal', Brakelight: 'tail', Headlight: 'head', Mirror: 'mirror', Brake: 'caliper',
  Disc: 'disc', Tireside: 'tyreside', Tiretread: 'tread', Rim1: 'rimdark', Rim2: 'rimpolish',
};
// triangles kept (fraction) and the largest allowed error (fraction of the part's size)
const SIMPLIFY = {
  paint: null, black: [0.8, 0.0006], glass: null, mech: [0.5, 0.002], trim: [0.45, 0.0012], wiper: [0.6, 0.00025], plastic: [0.55, 0.0015],
  floor: [0.6, 0.002], hardware: [0.5, 0.0015], accent: [0.6, 0.0012], leather: [0.6, 0.0012], dash: null, plate: null,
  signal: null, tail: null, head: null, mirror: null, caliper: [0.45, 0.002], disc: null, tyreside: null, tread: null,
  rimdark: [0.75, 0.0012], rimpolish: [0.75, 0.0012],
};
const WHEELS = { WheelFrontL: 'FL', WheelFrontR: 'FR', WheelRearL: 'RL', WheelRearR: 'RR' };

class Bucket {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.uv2 = []; this.col = []; this.idx = []; this.n = 0; }
  add(v, n, uv, uv2, col) {
    this.pos.push(...v); this.nor.push(...n); this.uv.push(...(uv || [0, 0])); this.uv2.push(...(uv2 || [0, 0]));
    if (col) this.col.push(...col);
    return this.n++;
  }
}

function readCar(doc) {
  const root = doc.getRoot();
  // the model is posed mid-turn: put every wheel straight
  for (const node of root.listNodes()) if (WHEELS[node.getName()]) node.setRotation([0, 0, 0, 1]);
  const buckets = new Map();
  const bucket = (k) => buckets.get(k) || buckets.set(k, new Bucket()).get(k);
  const visit = (node, part, interior) => {
    const name = node.getName();
    if (WHEELS[name]) part = 'wheel' + WHEELS[name];
    if (/BrakePad$/.test(name)) part = 'pad' + part.slice(5);
    interior = interior || /^Interior/.test(name) || /Engine|HoodInterior|HoodUnder|Axles|Underside/.test(name) && 'under';
    const mesh = node.getMesh();
    if (mesh) {
      const M = node.getWorldMatrix();
      for (const prim of mesh.listPrimitives()) {
        const mat = prim.getMaterial()?.getName() || '';
        const cls = /Wiper/.test(name) ? 'wiper' : CLASS[mat];
        if (cls === undefined) throw new Error('unknown material ' + mat);
        const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL');
        const U = prim.getAttribute('TEXCOORD_0'), U2 = prim.getAttribute('TEXCOORD_1');
        const inside = /^Interior/.test(name) || interior === true;
        const b = bucket(`${part}/${cls}${part === 'body' && inside ? '/in' : ''}`);
        const base = b.n, p = [], n = [];
        for (let i = 0; i < P.getCount(); i++) {
          P.getElement(i, p); N.getElement(i, n);
          const x = M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12];
          const y = M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13];
          const z = M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14];
          const nx = M[0] * n[0] + M[4] * n[1] + M[8] * n[2];
          const ny = M[1] * n[0] + M[5] * n[1] + M[9] * n[2];
          const nz = M[2] * n[0] + M[6] * n[1] + M[10] * n[2];
          const l = Math.hypot(nx, ny, nz) || 1;
          // the game's cars face -z
          b.add([-x, y, -z], [-nx / l, ny / l, -nz / l], U?.getElement(i, []), U2?.getElement(i, []));
        }
        const I = prim.getIndices();
        const det = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]);
        const count = I ? I.getCount() : P.getCount();
        for (let i = 0; i < count; i += 3) {
          const t = [0, 1, 2].map((k) => base + (I ? I.getScalar(i + k) : i + k));
          if (det < 0) [t[1], t[2]] = [t[2], t[1]];
          b.idx.push(...t);
        }
      }
    }
    node.listChildren().forEach((c) => visit(c, part, interior));
  };
  root.listScenes()[0].listChildren().forEach((n) => visit(n, 'body', false));
  return buckets;
}

const centre = (b) => {
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let i = 0; i < b.pos.length; i++) { min[i % 3] = Math.min(min[i % 3], b.pos[i]); max[i % 3] = Math.max(max[i % 3], b.pos[i]); }
  return { min, max, mid: min.map((v, i) => (v + max[i]) / 2) };
};

// Wheel parts are stored relative to their axle so they can spin.
function seatWheels(buckets) {
  const hubs = {};
  for (const id of Object.values(WHEELS)) {
    const c = centre(buckets.get(`wheel${id}/tread`)).mid;
    hubs[id] = c;
    for (const [key, b] of buckets) {
      if (!key.startsWith(`wheel${id}/`) && !key.startsWith(`pad${id}/`)) continue;
      for (let i = 0; i < b.pos.length; i += 3) for (let k = 0; k < 3; k++) b.pos[i + k] -= c[k];
    }
    // turn each caliper to where a real one sits: trailing on the front axle, leading on the rear
    const pad = [...buckets].filter(([k]) => k.startsWith(`pad${id}/`)).map(([, b]) => b);
    let y = 0, z = 0;
    for (const b of pad) for (let i = 0; i < b.pos.length; i += 3) { y += b.pos[i + 1]; z += b.pos[i + 2]; }
    const front = id[0] === 'F';
    const want = Math.atan2(0.45, front ? 0.9 : -0.9), turn = want - Math.atan2(y, z);
    const s = Math.sin(turn), co = Math.cos(turn);
    for (const b of pad) {
      for (const a of [b.pos, b.nor]) {
        for (let i = 0; i < a.length; i += 3) {
          const py = a[i + 1], pz = a[i + 2];
          a[i + 1] = py * co + pz * s;
          a[i + 2] = -py * s + pz * co;
        }
      }
    }
  }
  return hubs;
}

/* ---------- the driver ---------- */
async function readDriver() {
  const noop = () => {};
  const fakeImg = () => ({ addEventListener: noop, removeEventListener: noop, setAttribute: noop, style: {} });
  globalThis.self ||= globalThis; globalThis.window ||= globalThis;
  globalThis.document ||= { createElementNS: fakeImg, createElement: fakeImg };
  const THREE = await import('three');
  const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
  const load = (p) => {
    const buf = readFileSync(join(CACHE, p)), warn = console.warn;
    console.warn = noop;
    try { return new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), ''); } finally { console.warn = warn; }
  };
  const root = load('driver/avatar.fbx');
  root.updateMatrixWorld(true);
  const bone = {};
  let skin = null;
  root.traverse((o) => { if (o.isBone) bone[o.name.replace(/^Bip01_?/, '')] ||= o; if (o.isSkinnedMesh) skin = o; });
  const headRest = bone.Head.getWorldQuaternion(new THREE.Quaternion());

  // start from the seated clip so hands and face are relaxed
  const clip = load('driver/sit.fbx').animations[0];
  const rot = clip.tracks.filter((t) => t.name.endsWith('.quaternion') && !/^Bip01\.|Footsteps/.test(t.name));
  for (const t of rot) {
    const b = bone[t.name.replace('.quaternion', '').replace(/^Bip01_?/, '')];
    if (b) b.quaternion.fromArray(t.values, 0);
  }
  root.updateMatrixWorld(true);

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const pos = (b) => b.getWorldPosition(V(0, 0, 0));
  const setWorld = (b, q) => {
    b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
    b.updateMatrixWorld(true);
  };
  const aim = (b, child, dir) => {
    const now = pos(child).sub(pos(b)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(now, dir.clone().normalize());
    setWorld(b, q.multiply(b.getWorldQuaternion(new THREE.Quaternion())));
  };

  // model space of the car before turning: +z forward, metres * 100
  aim(bone.Spine, bone.Spine1, V(0, 1, -0.3));
  aim(bone.Spine1, bone.Spine2, V(0, 1, -0.24));
  aim(bone.Spine2, bone.Neck, V(0, 1, -0.16));
  aim(bone.Neck, bone.Head, V(0, 1, 0.16));
  setWorld(bone.Head, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.04).multiply(headRest));
  for (const [s, side] of [['L', 1], ['R', -1]]) {
    aim(bone[`${s}_Thigh`], bone[`${s}_Calf`], V(side * 0.1, 0.16, 1));
    aim(bone[`${s}_Calf`], bone[`${s}_Foot`], V(0, -0.42, 1));
    aim(bone[`${s}_Foot`], bone[`${s}_Toe0`], V(0, 0.1, 1));
  }
  const HIP = V(0, 28, 57);
  root.position.add(HIP.clone().sub(pos(bone.Pelvis)));
  root.updateMatrixWorld(true);

  // two-bone reach for the steering wheel, elbows down and out
  for (const [s, side] of [['L', 1], ['R', -1]]) {
    const upper = bone[`${s}_UpperArm`], fore = bone[`${s}_Forearm`], hand = bone[`${s}_Hand`];
    const S = pos(upper), T = V(side * 16, 65.5, 87.5);
    const a = pos(fore).distanceTo(S), b = pos(hand).distanceTo(pos(fore));
    const axis = T.clone().sub(S), d = Math.min(axis.length(), (a + b) * 0.999);
    axis.normalize();
    const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
    const pole = V(side * 0.75, -0.65, -0.1);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const E = S.clone().addScaledVector(axis, x).addScaledVector(pole, h);
    aim(upper, fore, E.clone().sub(S));
    aim(fore, hand, T.clone().sub(E));
    aim(hand, bone[`${s}_Finger2`], V(-side * 0.2, 0.25, 1));
    for (const f of [1, 2, 3, 4]) {
      aim(bone[`${s}_Finger${f}`], bone[`${s}_Finger${f}1`], V(-side * 0.55, -0.2, 0.8));
      aim(bone[`${s}_Finger${f}1`], bone[`${s}_Finger${f}2`], V(-side, -0.35, 0.05));
    }
    aim(bone[`${s}_Finger0`], bone[`${s}_Finger01`], V(-side * 0.75, 0.25, 0.6));
  }
  root.updateMatrixWorld(true);
  skin.skeleton.update();

  // bake the skinned mesh
  const g = skin.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
  const SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const mats = [].concat(skin.material).map((m) => m.name.split('_').pop());
  const bones = skin.skeleton.bones, inverses = skin.skeleton.boneInverses;
  const boneMat = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, inverses[i]));
  const out = {};
  const m = new THREE.Matrix4(), tmp = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = V(0, 0, 0), n = V(0, 0, 0);
  for (const group of g.groups) {
    const key = mats[group.materialIndex];
    const b = out[key] || (out[key] = new Bucket());
    for (let i = group.start; i < group.start + group.count; i++) {
      m.elements.fill(0);
      for (let k = 0; k < 4; k++) {
        const w = SW.getComponent(i, k);
        if (!w) continue;
        tmp.copy(boneMat[SI.getComponent(i, k)]);
        for (let e = 0; e < 16; e++) m.elements[e] += tmp.elements[e] * w;
      }
      m.multiply(skin.bindMatrix).premultiply(skin.bindMatrixInverse).premultiply(skin.matrixWorld);
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      nm.getNormalMatrix(m);
      n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      b.idx.push(b.add([-v.x / 100, v.y / 100, -v.z / 100], [-n.x, n.y, -n.z], [U.getX(i), 1 - U.getY(i)]));
    }
  }
  return out;
}

async function tga(path) {
  const { TGALoader } = await import('three/examples/jsm/loaders/TGALoader.js');
  const buf = readFileSync(join(CACHE, path));
  const r = new TGALoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  return sharp(Buffer.from(r.data.buffer, r.data.byteOffset, r.data.byteLength), { raw: { width: r.width, height: r.height, channels: 4 } });
}

/* ---------- ground occlusion under the car, ray traced once ---------- */
function bakeAO(tris) {
  const W = 128, H = 256, SX = 3.6, SZ = 6.4, RAYS = 96;
  const CELL = 0.16, X0 = -1.6, Z0 = -2.8, NX = 20, NY = 9, NZ = 36;
  const grid = Array.from({ length: NX * NY * NZ }, () => []);
  const cell = (v, o, n) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / CELL)));
  tris.forEach((t, i) => {
    const lo = [0, 1, 2].map((k) => Math.min(t[0][k], t[1][k], t[2][k])), hi = [0, 1, 2].map((k) => Math.max(t[0][k], t[1][k], t[2][k]));
    for (let x = cell(lo[0], X0, NX); x <= cell(hi[0], X0, NX); x++) {
      for (let y = cell(lo[1], 0, NY); y <= cell(hi[1], 0, NY); y++) {
        for (let z = cell(lo[2], Z0, NZ); z <= cell(hi[2], Z0, NZ); z++) grid[(x * NY + y) * NZ + z].push(i);
      }
    }
  });
  const hit = (o, d, t) => {
    const e1 = sub(t[1], t[0]), e2 = sub(t[2], t[0]), p = cross(d, e2), det = dot(e1, p);
    if (Math.abs(det) < 1e-9) return false;
    const s = sub(o, t[0]), u = dot(s, p) / det;
    if (u < 0 || u > 1) return false;
    const q = cross(s, e1), v = dot(d, q) / det;
    return v >= 0 && u + v <= 1 && dot(e2, q) / det > 0.001;
  };
  const occluded = (o, d) => {
    const seen = new Set();
    for (let dist = 0; dist < 2.6; dist += CELL * 0.45) {
      const x = o[0] + d[0] * dist, y = o[1] + d[1] * dist, z = o[2] + d[2] * dist;
      if (y > NY * CELL) return false;
      if (x < X0 || x >= X0 + NX * CELL || z < Z0 || z >= Z0 + NZ * CELL) continue;
      const k = (cell(x, X0, NX) * NY + cell(y, 0, NY)) * NZ + cell(z, Z0, NZ);
      if (seen.has(k)) continue;
      seen.add(k);
      for (const i of grid[k]) if (hit(o, d, tris[i])) return true;
    }
    return false;
  };
  const dirs = Array.from({ length: RAYS }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / RAYS), a = i * 2.39996;
    return [r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a)];
  });
  const img = Buffer.alloc(W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const o = [((i + 0.5) / W - 0.5) * SX, 0.004, ((j + 0.5) / H - 0.5) * SZ];
      let n = 0;
      if (Math.abs(o[0]) < 1.75 && Math.abs(o[2]) < 3.2) for (const d of dirs) if (occluded(o, d)) n++;
      const edge = Math.min(1, Math.min(i, W - 1 - i, j, H - 1 - j) / 10);
      // a slightly lifted curve: the eye expects a firm contact patch
      img[j * W + i] = Math.round(Math.pow(n / RAYS, 0.85) * edge * 255);
    }
  }
  return sharp(img, { raw: { width: W, height: H, channels: 1 } }).blur(0.8).webp({ quality: 92 });
}

/* ---------- writing the glb ---------- */
async function main() {
  await fetchAll();
  await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const src = await io.read(join(CACHE, 'CarConcept.glb'));
  const buckets = readCar(src);
  const hubs = seatWheels(buckets);

  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('car');
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const srcMat = Object.fromEntries(src.getRoot().listMaterials().map((m) => [m.getName(), m]));
  const textures = new Map();
  const texture = async (name, image, size, opts = { quality: 82 }) => {
    if (textures.has(name)) return textures.get(name);
    const s = sharp(Buffer.from(image));
    const data = await (size ? s.resize(size[0], size[1], { fit: 'fill' }) : s).webp(opts).toBuffer();
    const t = doc.createTexture(name).setImage(data).setMimeType('image/webp');
    textures.set(name, t);
    return t;
  };
  const materials = new Map();
  const material = async (name) => {
    if (materials.has(name)) return materials.get(name);
    const m = doc.createMaterial(name);
    materials.set(name, m);
    const of = (n) => srcMat[n];
    const img = (t) => t.getImage();
    if (name === 'paint') m.setNormalTexture(await texture('flakes', img(of('Paint 1 Carmine').getNormalTexture()), null, { lossless: true }));
    if (name === 'mech') m.setNormalTexture(await texture('mechN', img(of('Mechanical').getNormalTexture()), [256, 256]));
    if (name === 'accent' || name === 'plastic') m.setNormalTexture(await texture('hexN', img(of('Interior 1').getNormalTexture()), null, { lossless: true }));
    if (name === 'leather') m.setNormalTexture(await texture('stitchN', img(of('Interior 2').getNormalTexture()), null, { lossless: true }));
    if (name === 'tread') m.setNormalTexture(await texture('treadN', img(of('Tiretread').getNormalTexture()), null, { quality: 92 }));
    if (name === 'disc') {
      m.setBaseColorTexture(await texture('discC', img(of('Disc').getBaseColorTexture()), null, { lossless: true }));
      m.setNormalTexture(await texture('discN', img(of('Disc').getNormalTexture()), null, { lossless: true }));
    }
    if (name === 'dash') m.setEmissiveTexture(await texture('dashE', img(of('Dashboard').getEmissiveTexture()), [512, 128]));
    if (!['paint', 'black', 'glass', 'tail', 'head', 'signal', 'wiper'].includes(name)) {
      m.setOcclusionTexture(await texture('ao', img(of('Mechanical').getOcclusionTexture()), [1024, 1024], { quality: 80 }));
    }
    return m;
  };

  let tris = 0;
  const addMesh = async (nodeName, matName, b, { simplify, uv = true, uv2 = true, mat } = {}) => {
    const prim = doc.createPrimitive()
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(b.idx)).setBuffer(buffer))
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(b.pos)).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(b.nor)).setBuffer(buffer));
    if (uv) prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(b.uv)).setBuffer(buffer));
    if (uv2) prim.setAttribute('TEXCOORD_1', doc.createAccessor().setType('VEC2').setArray(new Float32Array(b.uv2)).setBuffer(buffer));
    if (b.col.length) prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(new Float32Array(b.col)).setBuffer(buffer));
    prim.setMaterial(mat || await material(matName));
    const mesh = doc.createMesh(nodeName).addPrimitive(prim);
    scene.addChild(doc.createNode(nodeName).setMesh(mesh).setExtras({ m: matName }));
    return prim;
  };

  const jobs = [];
  for (const [key, b] of buckets) {
    const [part, cls, inside] = key.split('/');
    const name = `${part}__${cls}${inside ? '__in' : ''}`;
    const uv = ['paint', 'mech', 'accent', 'plastic', 'leather', 'tread', 'disc', 'dash', 'plate', 'tyreside', 'black'].includes(cls);
    const uv2 = !['paint', 'black', 'glass', 'tail', 'head', 'signal', 'wiper'].includes(cls);
    const prim = await addMesh(name, cls, b, { uv, uv2 });
    jobs.push([prim, SIMPLIFY[cls]]);
  }

  const driver = await readDriver();
  const skins = {};
  for (const [key, b] of Object.entries(driver)) {
    const file = { body: 'driver/b.tga', head: 'driver/h.tga', opacity: 'driver/o.tga' }[key];
    const size = { body: 512, head: 512, opacity: 256 }[key];
    let img = (await tga(file)).resize(size, size, { fit: 'fill' });
    if (key !== 'opacity') img = img.removeAlpha();
    const t = doc.createTexture('driver_' + key).setImage(await img.webp({ quality: 82 }).toBuffer()).setMimeType('image/webp');
    const m = doc.createMaterial('driver_' + key).setBaseColorTexture(t).setRoughnessFactor(0.85).setMetallicFactor(0);
    if (key === 'opacity') m.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true);
    skins[key] = m;
    const prim = await addMesh('driver__' + key, 'driver', b, { uv2: false, mat: m });
    jobs.push([prim, key === 'opacity' ? null : [0.65, 0.004]]);
  }

  // weld, then thin out the parts nobody can tell apart
  await doc.transform(weld());
  for (const [prim, s] of jobs) if (s) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: s[0], error: s[1], lockBorder: false });
  await doc.transform(prune({ keepAttributes: true }));

  /* ---------- a light copy for other road users ---------- */
  const lodGroups = { paint: ['paint'], dark: ['black', 'trim', 'glass', 'mech', 'mirror', 'wiper'], head: ['head'], tail: ['tail', 'signal'] };
  const shell = [];
  const collect = (b, out) => { for (const i of b.idx) out.push([b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]]); };
  const bucketFrom = (keys, colors) => {
    const out = new Bucket();
    for (const [key, color] of keys) {
      const b = buckets.get(key);
      if (!b) continue;
      const base = out.n;
      for (let i = 0; i < b.n; i++) {
        out.add(b.pos.slice(i * 3, i * 3 + 3), b.nor.slice(i * 3, i * 3 + 3), null, null, colors ? color : null);
      }
      for (const i of b.idx) out.idx.push(base + i);
    }
    return out;
  };
  const lodJobs = [];
  for (const [name, classes] of Object.entries(lodGroups)) {
    const b = bucketFrom(classes.map((c) => [`body/${c}`]));
    if (!b.n) continue;
    if (name === 'paint' || name === 'dark') { const t = []; collect(b, t); for (let i = 0; i < t.length; i += 3) shell.push([t[i], t[i + 1], t[i + 2]]); }
    const prim = await addMesh('lod__' + name, 'lod_' + name, b, { uv: false, uv2: false, mat: doc.createMaterial('lod_' + name) });
    lodJobs.push([prim, name === 'paint' ? 15000 : name === 'dark' ? 8000 : 200]);
  }
  const wheel = bucketFrom([
    ['wheelFL/tyreside', [0.012, 0.012, 0.013]], ['wheelFL/tread', [0.008, 0.008, 0.009]],
    ['wheelFL/rimdark', [0.05, 0.052, 0.056]], ['wheelFL/rimpolish', [0.55, 0.57, 0.6]], ['wheelFL/disc', [0.12, 0.12, 0.13]],
  ], true);
  lodJobs.push([await addMesh('lodwheel', 'lod_wheel', wheel, { uv: false, uv2: false, mat: doc.createMaterial('lod_wheel') }), 2000]);
  await doc.transform(weld());
  for (const [prim, triangles] of lodJobs) thin(prim, triangles);

  // Simplify while watching the normals, so the reflections on the bodywork stay smooth.
  function thin(prim, triangles) {
    const indices = new Uint32Array(prim.getIndices().getArray());
    if (indices.length <= triangles * 3) return;
    const read = (name) => new Float32Array(prim.getAttribute(name).getArray());
    const [kept] = MeshoptSimplifier.simplifyWithAttributes(indices, read('POSITION'), 3, read('NORMAL'), 3, [0.6, 0.6, 0.6], null,
      triangles * 3, 0.02);
    // drop the vertices no triangle uses any more
    const remap = new Map(), index = new Uint32Array(kept.length);
    kept.forEach((v, i) => { if (!remap.has(v)) remap.set(v, remap.size); index[i] = remap.get(v); });
    for (const semantic of prim.listSemantics()) {
      const from = prim.getAttribute(semantic), size = from.getElementSize(), a = from.getArray();
      const out = new a.constructor(remap.size * size);
      for (const [v, n] of remap) for (let c = 0; c < size; c++) out[n * size + c] = a[v * size + c];
      from.setArray(out);
    }
    prim.getIndices().setArray(index);
  }

  // where the wheels go, and where the lamps are, for the game
  scene.setExtras({ hubs });

  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const n = p.getIndices().getCount() / 3;
    tris += n;
    if (process.env.VERBOSE) console.log(mesh.getName(), n);
  }

  // occlusion on the road from the finished shell and four tyres
  for (const id of Object.values(WHEELS)) {
    for (const cls of ['tread', 'tyreside', 'rimdark']) {
      const b = buckets.get(`wheel${id}/${cls}`), h = hubs[id];
      for (let i = 0; i < b.idx.length; i += 3 * (cls === 'rimdark' ? 4 : 1)) {
        shell.push([0, 1, 2].map((k) => [0, 1, 2].map((c) => b.pos[b.idx[i + k] * 3 + c] + h[c])));
      }
    }
  }
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, 'ao.webp'), await bakeAO(shell).toBuffer());

  await doc.transform(
    dedup(),
    prune({ keepAttributes: true, keepSolidTextures: true }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, pattern: /^(?!TEXCOORD_0).*$/ }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, pattern: /^(?!TEXCOORD_0).*$/ }),
  );
  await io.write(join(OUT, 'car.glb'), doc);
  const size = (await stat(join(OUT, 'car.glb'))).size;
  console.log(`car.glb ${(size / 1024).toFixed(0)} KB, ${Math.round(tris)} triangles in all, ao.webp ${((await stat(join(OUT, 'ao.webp'))).size / 1024).toFixed(1)} KB`);
}

main().catch((e) => { console.error(e); process.exit(1); });
