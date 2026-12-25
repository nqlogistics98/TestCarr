// Converts the downloaded Rocketbox avatars into what the game ships:
//   assets/people/<id>.webp   one 1024x512 sheet per person (colour, head, hair, masks)
//   assets/people/people.glb  meshes (three levels of detail), skeletons and animation clips
// Usage: node tools/fetch-people.mjs && node tools/process-people.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { AVATARS, CLIPS, CACHE, ROOT } from './fetch-people.mjs';

// FBXLoader only needs a DOM for the textures, which we read ourselves.
const noop = () => {};
const stub = () => ({ addEventListener: noop, removeEventListener: noop, setAttribute: noop, style: {} });
globalThis.self = globalThis.window = globalThis;
globalThis.document = { createElementNS: stub, createElement: stub };
const THREE = await import('three');
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');

const OUT = join(ROOT, 'assets', 'people');
mkdirSync(OUT, { recursive: true });

function loadFbx(path) {
  const b = readFileSync(path);
  const { warn, log } = console;
  console.warn = console.log = noop;
  try {
    const root = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
    root.updateMatrixWorld(true);
    return root;
  } finally { console.warn = warn; console.log = log; }
}

export const BONES = ['', 'Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'L_Clavicle', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_Clavicle', 'R_UpperArm', 'R_Forearm', 'R_Hand',
  'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot'].map((n) => (n ? `Bip01_${n}` : 'Bip01'));
const PARENT = [-1, 0, 1, 2, 3, 4, 5, 5, 7, 8, 9, 5, 11, 12, 13, 2, 15, 16, 2, 18, 19];
const HEAD = 6;
const LOWER = [1, 15, 16, 18, 19], FEET = [17, 20];

/* ---------- images ---------- */
function readTga(path) {
  const b = readFileSync(path);
  const type = b[2], w = b.readUInt16LE(12), h = b.readUInt16LE(14), bpp = b[16], top = b[17] & 32;
  const n = bpp / 8;
  if ((type !== 2 && type !== 10) || (n !== 3 && n !== 4)) throw new Error(`unsupported TGA ${path}`);
  const out = Buffer.alloc(w * h * 4);
  let p = 18 + b[0];
  let run = 0, raw = 0, pixel = [0, 0, 0, 255];
  const read = () => { pixel = [b[p + 2], b[p + 1], b[p], n === 4 ? b[p + 3] : 255]; p += n; };
  for (let i = 0; i < w * h; i++) {
    if (type === 2) read();
    else {
      if (!run && !raw) {
        const head = b[p++];
        if (head & 128) { run = (head & 127) + 1; read(); } else raw = head + 1;
      }
      if (run) run--; else { read(); raw--; }
    }
    const x = i % w, y = top ? Math.floor(i / w) : h - 1 - Math.floor(i / w);
    out.set(pixel, (y * w + x) * 4);
  }
  return { data: out, w, h };
}

async function shrink(path, size) {
  const t = readTga(path);
  return sharp(t.data, { raw: { width: t.w, height: t.h, channels: 4 } })
    .resize(size, size, { kernel: 'lanczos3' }).raw().toBuffer();
}

// Grows the painted texels into the unused background so mip-maps don't bleed dark seams.
function dilate(img, size, covered, rounds) {
  let mask = covered;
  for (let r = 0; r < rounds; r++) {
    const next = Uint8Array.from(mask);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        if (mask[i]) continue;
        let n = 0, c0 = 0, c1 = 0, c2 = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= size || yy >= size || !mask[yy * size + xx]) continue;
          const j = (yy * size + xx) * 4;
          c0 += img[j]; c1 += img[j + 1]; c2 += img[j + 2]; n++;
        }
        if (!n) continue;
        img[i * 4] = c0 / n; img[i * 4 + 1] = c1 / n; img[i * 4 + 2] = c2 / n;
        next[i] = 1;
      }
    }
    mask = next;
  }
}

function coverage(size, triangles) {
  const mask = new Uint8Array(size * size);
  for (const [a, b, c] of triangles) {
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) * size) - 1), x1 = Math.min(size - 1, Math.ceil(Math.max(a[0], b[0], c[0]) * size) + 1);
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) * size) - 1), y1 = Math.min(size - 1, Math.ceil(Math.max(a[1], b[1], c[1]) * size) + 1);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (!area) continue;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = (x + 0.5) / size, py = (y + 0.5) / size;
        const w0 = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
        const w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
        if (w0 >= -0.02 && w1 >= -0.02 && w0 + w1 <= 1.02) mask[y * size + x] = 1;
      }
    }
  }
  return mask;
}

// Cloth may be re-tinted per person, skin must not: classify texels in YCbCr.
const isSkin = (r, g, b) => {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b;
  return y > 50 && cb > 77 && cb < 128 && cr > 135 && cr < 175 && r > g && g >= b - 6;
};

// hair-card colour that is mostly scalp tone and would show as a pale patch: keep its strands, not its hue
const GREY_HAIR = { m03: 0.6 };

async function sheet(id, tex, uvTris) {
  const file = (k) => join(CACHE, id, `${k}.tga`);
  const body = await shrink(file('b'), 512);
  dilate(body, 512, coverage(512, uvTris.body), 10);
  const head = await shrink(file(tex.includes('a') ? 'a' : 'h'), 256);
  dilate(head, 256, coverage(256, uvTris.head), 6);
  const layers = [[body, 512, 0, 0], [head, 256, 512, 0]];
  const mask = Buffer.alloc(512 * 512 * 4, 255);
  for (let i = 0; i < 512 * 512; i++) {
    const v = isSkin(body[i * 4], body[i * 4 + 1], body[i * 4 + 2]) ? 0 : 255;
    mask[i * 4] = mask[i * 4 + 1] = mask[i * 4 + 2] = v;
  }
  layers.push([await sharp(mask, { raw: { width: 512, height: 512, channels: 4 } }).resize(256, 256).raw().toBuffer(), 256, 768, 0]);
  if (tex.includes('o')) {
    const hair = await shrink(file('o'), 256);
    const solid = new Uint8Array(256 * 256);
    const alpha = Buffer.alloc(256 * 256 * 4, 255);
    for (let i = 0; i < 256 * 256; i++) {
      solid[i] = hair[i * 4 + 3] > 100 ? 1 : 0;
      alpha[i * 4] = alpha[i * 4 + 1] = alpha[i * 4 + 2] = hair[i * 4 + 3];
    }
    if (GREY_HAIR[id]) {
      for (let i = 0; i < 256 * 256 * 4; i += 4) {
        const l = (0.299 * hair[i] + 0.587 * hair[i + 1] + 0.114 * hair[i + 2]) * GREY_HAIR[id];
        hair[i] = l; hair[i + 1] = l * 0.98; hair[i + 2] = l * 0.95;
      }
    }
    dilate(hair, 256, solid, 12);
    layers.push([hair, 256, 512, 256], [alpha, 256, 768, 256]);
  } else if (tex.includes('k')) { // a head cloth with a map of its own takes the hair's place
    const cloth = await shrink(file('k'), 256);
    dilate(cloth, 256, coverage(256, uvTris.scarf), 6);
    layers.push([cloth, 256, 512, 256]);
  }
  const out = Buffer.alloc(1024 * 512 * 3);
  for (const [img, size, ox, oy] of layers) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4, j = ((y + oy) * 1024 + x + ox) * 3;
        out[j] = img[i]; out[j + 1] = img[i + 1]; out[j + 2] = img[i + 2];
      }
    }
  }
  const webp = await sharp(out, { raw: { width: 1024, height: 512, channels: 3 } }).webp({ quality: 80, effort: 6 }).toBuffer();
  writeFileSync(join(OUT, `${id}.webp`), webp);
  return webp.length;
}

/* ---------- binary container ---------- */
const chunks = [];
let offset = 0;
function push(bytes) {
  const at = offset;
  chunks.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  const pad = (4 - (bytes.byteLength % 4)) % 4;
  if (pad) chunks.push(Buffer.alloc(pad));
  offset += bytes.byteLength + pad;
  return [at, bytes.byteLength];
}
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const vertexData = (array, count, stride) => ({ count, stride, at: push(MeshoptEncoder.encodeVertexBuffer(new Uint8Array(array.buffer), count, stride)) });
const indexData = (array) => ({ count: array.length, at: push(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(array.buffer, array.byteOffset, array.byteLength), array.length, 4)) });

/* ---------- meshes ---------- */
const round = (v, k = 1e5) => Math.round(v * k) / k;

async function avatar([id, , , tex, sex, tags]) {
  const root = loadFbx(join(CACHE, id, 'avatar.fbx'));
  let mesh;
  root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
  // children are rigged as Bip02
  root.traverse((o) => { o.name = o.name.replace(/^Bip0\d/, 'Bip01'); });
  const g = mesh.geometry, mats = [].concat(mesh.material);
  const kinds = mats.map((m) => (/keffiyeh/i.test(m.name) ? 'scarf' : /opacity/i.test(m.name) ? (/glass/i.test(m.name) ? null : 'hair') : /head/i.test(m.name) ? 'head' : /body/i.test(m.name) ? 'body' : null));

  const canon = mesh.skeleton.bones.map((b) => {
    for (let o = b; o; o = o.parent) {
      const i = BONES.indexOf(o.name);
      if (i >= 0) return i;
    }
    return 0;
  });
  const boneNodes = BONES.map((n) => root.getObjectByName(n));
  const worldPos = boneNodes.map((b) => b.getWorldPosition(new THREE.Vector3()).multiplyScalar(0.01));
  const worldRot = boneNodes.map((b) => b.getWorldQuaternion(new THREE.Quaternion()));
  const local = BONES.map((_, i) => {
    const p = PARENT[i];
    if (p < 0) return [...worldPos[i].toArray(), ...worldRot[i].toArray()].map((v) => round(v));
    const inv = worldRot[p].clone().invert();
    const t = worldPos[i].clone().sub(worldPos[p]).applyQuaternion(inv);
    return [...t.toArray(), ...inv.multiply(worldRot[i]).toArray()].map((v) => round(v));
  });
  const bindWorld = BONES.map((_, i) => [...worldPos[i].toArray(), ...worldRot[i].toArray()].map((v) => round(v)));

  const P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const map = new Map(), verts = [];
  const tris = { body: [], head: [], hair: [], scarf: [] }, uvTris = { body: [], head: [], scarf: [] };
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  const corner = (i, kind) => {
    v.fromBufferAttribute(P, i);
    mesh.applyBoneTransform(i, v);
    v.applyMatrix4(mesh.matrixWorld).multiplyScalar(0.01);
    n.fromBufferAttribute(N, i).applyMatrix3(normalMatrix).normalize();
    const weights = new Map();
    for (let k = 0; k < 4; k++) {
      const w = SW.getComponent(i, k);
      if (w > 0) { const b = canon[SI.getComponent(i, k)]; weights.set(b, (weights.get(b) || 0) + w); }
    }
    const top = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((a, [, w]) => a + w, 0) || 1;
    const idx = [0, 0, 0, 0], wt = [0, 0, 0, 0];
    top.forEach(([b, w], k) => { idx[k] = b; wt[k] = Math.round((w / sum) * 255); });
    wt[0] += 255 - wt.reduce((a, b) => a + b, 0);
    const share = (set) => set.reduce((a, b) => a + (weights.get(b) || 0), 0) / sum;
    const part = kind === 'hair' ? 3 : kind === 'head' || kind === 'scarf' || share(FEET) > 0.5 || share([HEAD]) > 0.5 ? 0 : share(LOWER) > 0.5 ? 2 : 1;
    const u = Math.min(1, Math.max(0, UV.getX(i))), t = 1 - Math.min(1, Math.max(0, UV.getY(i)));
    // place in the 1024x512 sheet
    const au = kind === 'body' ? u * 0.5 : 0.5 + u * 0.25;
    const av = kind === 'body' ? t : kind === 'head' ? t * 0.5 : 0.5 + t * 0.5; // hair and head cloth share a quarter
    const vert = { p: v.toArray(), n: n.toArray(), uv: [au, av], idx, wt, part, kind };
    const key = [...vert.p.map((x) => Math.round(x * 2000)), ...vert.n.map((x) => Math.round(x * 20)), Math.round(au * 4096), Math.round(av * 4096), ...idx, part].join();
    let at = map.get(key);
    if (at === undefined) { at = verts.push(vert) - 1; map.set(key, at); }
    return { at, uv: [u, t] };
  };
  const groups = g.groups.length ? g.groups : [{ start: 0, count: P.count, materialIndex: 0 }];
  for (const gr of groups) {
    const kind = kinds[gr.materialIndex];
    if (!kind) continue;
    for (let i = gr.start; i < gr.start + gr.count; i += 3) {
      const c = [0, 1, 2].map((k) => corner(g.index ? g.index.getX(i + k) : i + k, kind));
      tris[kind].push(c[0].at, c[1].at, c[2].at);
      uvTris[kind]?.push(c.map((x) => x.uv));
    }
  }

  const positions = new Float32Array(verts.length * 3), attrs = new Float32Array(verts.length * 5);
  verts.forEach((x, i) => { positions.set(x.p, i * 3); attrs.set([...x.n, ...x.uv], i * 5); });
  const simplify = (indices, target, error, flags) => {
    if (indices.length <= target * 3) return Uint32Array.from(indices);
    return MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(indices), positions, 3, attrs, 5, [0.6, 0.6, 0.6, 1.5, 1.5], null, target * 3, error, flags)[0];
  };
  const solid = [...tris.body, ...tris.head, ...tris.scarf];
  const join2 = (a, b) => { const o = new Uint32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  const lods = [
    join2(simplify(solid, 4300, 0.004), simplify(tris.hair, 420, 0.01)),
    join2(simplify(solid, 1400, 0.03, ['Permissive']), simplify(tris.hair, 130, 0.05)),
    simplify(solid, 420, 0.2, ['Permissive', 'Prune']),
  ];
  // only vertices some level still uses, in an order that compresses well
  const used = new Map();
  for (const lod of lods) for (const i of lod) if (!used.has(i)) used.set(i, used.size);
  const count = used.size, stride = 24;
  const buffer = new ArrayBuffer(count * stride), dv = new DataView(buffer);
  for (const [from, to] of used) {
    const x = verts[from], o = to * stride;
    x.p.forEach((c, k) => dv.setInt16(o + k * 2, Math.round(c * 2000), true)); // half millimetres
    x.n.forEach((c, k) => dv.setInt8(o + 6 + k, Math.round(c * 127)));
    dv.setUint8(o + 9, x.part);
    x.uv.forEach((c, k) => dv.setUint16(o + 10 + k * 2, Math.round(c * 65535), true));
    x.idx.forEach((c, k) => dv.setUint8(o + 14 + k, c));
    x.wt.forEach((c, k) => dv.setUint8(o + 18 + k, c));
  }
  const indices = lods.map((lod) => indexData(Uint32Array.from(lod, (i) => used.get(i))));

  // how big the head is (hair included), so hats fit
  const head = bindWorld[HEAD];
  let topY = -1e9, halfX = 0, front = -1e9, back = 1e9;
  for (const x of verts) {
    if (x.idx[0] !== HEAD || x.p[1] < head[1] + 0.07) continue;
    topY = Math.max(topY, x.p[1]);
    halfX = Math.max(halfX, Math.abs(x.p[0] - head[0]));
    front = Math.max(front, x.p[2]); back = Math.min(back, x.p[2]);
  }
  let height = 0;
  for (const x of verts) height = Math.max(height, x.p[1]);

  const size = await sheet(id, tex, uvTris);
  console.log(id, `verts ${count}, tris ${lods.map((l) => l.length / 3).join('/')}, sheet ${(size / 1024).toFixed(0)} KB`);
  return {
    id, sex, tags, local, bindWorld, height: round(height, 1000),
    headBox: [topY - head[1], halfX, (front + back) / 2 - head[2], (front - back) / 2].map((x) => round(x, 1000)),
    vertices: vertexData(new Uint8Array(buffer), count, stride), lods: indices,
  };
}

/* ---------- animation clips ---------- */
const PLAN = { // seconds kept and frames per second; cycles use their whole length
  walk: { cycle: true, fps: 24 }, stroll: { cycle: true, fps: 20 }, jog: { cycle: true, fps: 28 },
  idle: { length: 6 }, look: { length: 8 }, wait: { length: 6 }, talk: { length: 8 }, talk2: { length: 7 },
  listen: { length: 6 }, sit: { length: 6 }, sittable: { length: 6 },
  phone: { length: 5 }, umbrella: { length: 4 }, crouch: { length: 4 },
};

function clip(sex, name) {
  const root = loadFbx(join(CACHE, 'anims', `${sex}_${name}.fbx`));
  const source = root.animations[0];
  const plan = PLAN[name];
  const track = (bone, kind) => source.tracks.find((t) => t.name === `${bone}.${kind}`);
  const quat = BONES.map((b) => {
    const t = track(b, 'quaternion');
    return t && t.createInterpolant(new Float32Array(4));
  });
  const posTrack = track('Bip01', 'position').createInterpolant(new Float32Array(3));
  const D = source.duration;
  const Q = (i, t) => new THREE.Quaternion().fromArray(quat[i] ? quat[i].evaluate(Math.min(D, t)) : [0, 0, 0, 1]);
  const R = (t) => new THREE.Vector3().fromArray(posTrack.evaluate(Math.min(D, t)));

  let frames, poses = [], roots = [], fps = plan.fps || 10, speed = 0;
  if (plan.cycle) {
    frames = Math.round(D * fps);
    fps = frames / D;
    const drift = R(D).sub(R(0));
    speed = Math.hypot(drift.x, drift.z) / D / 100;
    for (let f = 0; f < frames; f++) {
      const t = (f * D) / frames;
      poses.push(BONES.map((_, i) => Q(i, t)));
      roots.push(R(t).addScaledVector(drift, -t / D));
    }
  } else {
    const lead = Math.min(1, D * 0.1), length = Math.min(plan.length, D - lead - 0.05), fade = Math.min(0.9, length / 3);
    frames = Math.round(length * fps);
    for (let f = 0; f < frames; f++) {
      const t = (f * length) / frames;
      // the tail blends into what came just before the start, so the loop has no jump
      const a = Math.max(0, (t - (length - fade)) / fade), back = lead + t - length;
      poses.push(BONES.map((_, i) => (a > 0 ? Q(i, lead + t).slerp(Q(i, back), a) : Q(i, lead + t))));
      roots.push(a > 0 ? R(lead + t).lerp(R(back), a) : R(lead + t));
    }
  }
  // cycles and standing clips are centred on the spot the person stands on
  if (!name.startsWith('sit')) {
    const mx = roots.reduce((a, r) => a + r.x, 0) / frames, mz = roots.reduce((a, r) => a + r.z, 0) / frames;
    for (const r of roots) { r.x -= mx; r.z -= mz; }
  }
  // stored bone by bone so that neighbouring values are alike
  const q = new Int16Array(frames * BONES.length * 4);
  BONES.forEach((_, i) => {
    let prev = null;
    for (let f = 0; f < frames; f++) {
      const x = poses[f][i].normalize();
      if (prev ? prev.dot(x) < 0 : x.w < 0) x.set(-x.x, -x.y, -x.z, -x.w);
      prev = x;
      q.set([x.x, x.y, x.z, x.w].map((c) => Math.round(c * 32767)), (i * frames + f) * 4);
    }
  });
  const r = new Int16Array(frames * 4);
  roots.forEach((p, f) => r.set([p.x * 10, p.y * 10, p.z * 10, 0].map(Math.round), f * 4));
  return { frames, fps: round(fps, 1000), speed: round(speed, 1000), q: vertexData(q, frames * BONES.length, 8), r: vertexData(r, frames, 8) };
}

const clips = {};
for (const sex of ['f', 'm']) {
  // hip height of the skeleton the clips were captured on, for scaling to each body
  const stand = loadFbx(join(CACHE, 'anims', `${sex}_walk.fbx`)).animations[0];
  const hips = stand.tracks.find((t) => t.name === 'Bip01.position').values[1] / 100;
  clips[sex] = { hips: round(hips, 1000), list: {} };
  for (const name of Object.keys(CLIPS)) clips[sex].list[name] = clip(sex, name);
  console.log(sex, 'clips', Object.entries(clips[sex].list).map(([k, c]) => `${k}:${c.frames}${c.speed ? `@${c.speed.toFixed(2)}m/s` : ''}`).join(' '));
}

const avatars = [];
for (const a of AVATARS) avatars.push(await avatar(a));

const json = Buffer.from(JSON.stringify({
  asset: { version: '2.0', generator: 'tools/process-people.mjs', copyright: 'Microsoft Rocketbox avatars and animations, MIT (c) 2020 Microsoft' },
  buffers: [{ byteLength: offset }],
  extras: { bones: BONES, parents: PARENT, clips, avatars },
}));
const jsonPad = Buffer.alloc((4 - (json.length % 4)) % 4, 0x20);
const bin = Buffer.concat(chunks);
const header = (a, b) => { const h = Buffer.alloc(8); h.writeUInt32LE(a, 0); h.writeUInt32LE(b, 4); return h; };
const magic = Buffer.alloc(12);
magic.writeUInt32LE(0x46546c67, 0); magic.writeUInt32LE(2, 4);
magic.writeUInt32LE(12 + 8 + json.length + jsonPad.length + 8 + bin.length, 8);
const glb = Buffer.concat([magic, header(json.length + jsonPad.length, 0x4e4f534a), json, jsonPad, header(bin.length, 0x004e4942), bin]);
writeFileSync(join(OUT, 'people.glb'), glb);
console.log(`people.glb ${(glb.length / 1024).toFixed(0)} KB (json ${(json.length / 1024).toFixed(0)} KB)`);
