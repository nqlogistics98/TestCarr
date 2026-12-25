// Build-time tool (never imported by the game): turns Microsoft Rocketbox avatars (MIT licence,
// github.com/microsoft/Microsoft-Rocketbox) into the compact rider pack others-riders-data.js.
//   node src/garage/others-riders-build.js <cacheDir[,cacheDir...]> <out.js>
// Each cacheDir holds <id>/avatar.fbx, b.tga (body), h.tga (head) and o.tga (hair cards).
// Finger joints are curled into a grip and merged into the hand, face joints into the head,
// so a rider needs only 24 bones. Printed logos on shirts are painted out.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../package.json', import.meta.url));
const sharp = require('sharp');

// three's FBXLoader needs a few DOM objects for the texture references it ignores here
const noop = () => {};
const fakeImg = () => ({ addEventListener: noop, removeEventListener: noop, setAttribute: noop, style: {} });
globalThis.self = globalThis;
globalThis.window = globalThis;
globalThis.document = { createElementNS: fakeImg, createElement: fakeImg };
const THREE = await import('three');
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');

const KEEP = ['Bip01_Pelvis', 'Bip01_Spine', 'Bip01_Spine1', 'Bip01_Spine2', 'Bip01_Neck', 'Bip01_Head',
  ...['L', 'R'].flatMap((s) => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0']
    .map((n) => `Bip01_${s}_${n}`))];

// which avatars, and how large their textures need to be for the distance they are seen from
const RIDERS = {
  m04: { body: 768, head: 0 },                 // sport bike, full-face helmet
  mdeliv: { body: 768, head: 384 },            // cruiser
  f04: { body: 768, head: 0 },                 // touring, full-face helmet
  m12: { body: 768, head: 384 },               // classic
  f07: { body: 768, head: 384 },               // scooter
  m01: { body: 768, head: 384 },               // bicycle
  m09: { body: 768, head: 384 },               // tuk-tuk, cyclo
  mbiz: { body: 512, head: 256 },              // coach and bus drivers
  m05: { body: 512, head: 256 },               // truck driver
  f08: { body: 768, head: 384 },               // open off-roader
};

// printed graphics to paint out: [x, y, w, h, fromX, fromY] in the 2048 body texture
const PATCH = {
  m09: [[800, 1060, 420, 360, 800, 1440], [160, 1490, 130, 230, 310, 1490]],
  f08: [[860, 900, 330, 380, 860, 1300]],
};
const DESATURATE = { m04: 0.34 }; // bright inner shirt with a letter -> plain dark grey

function readTga(path) {
  const b = readFileSync(path);
  const type = b[2], w = b.readUInt16LE(12), h = b.readUInt16LE(14), ch = b[16] / 8, top = b[17] & 0x20;
  const out = Buffer.alloc(w * h * ch);
  let p = 18 + b[0], i = 0;
  const put = (q) => {
    const x = i % w, y = Math.floor(i / w), o = ((top ? y : h - 1 - y) * w + x) * ch;
    out[o] = b[q + 2]; out[o + 1] = b[q + 1]; out[o + 2] = b[q];
    if (ch === 4) out[o + 3] = b[q + 3];
    i++;
  };
  if (type === 2) while (i < w * h) { put(p); p += ch; }
  else if (type === 10) {
    while (i < w * h) {
      const c = b[p++], n = (c & 127) + 1;
      if (c & 128) { for (let k = 0; k < n; k++) put(p); p += ch; }
      else for (let k = 0; k < n; k++) { put(p); p += ch; }
    }
  } else throw new Error('unsupported TGA type ' + type);
  return { data: out, width: w, height: h, channels: ch };
}

async function texture(path, width, { patch, desaturate, alpha } = {}) {
  const t = readTga(path);
  if (desaturate) {
    for (let i = 0; i < t.data.length; i += t.channels) {
      const r = t.data[i], g = t.data[i + 1], bl = t.data[i + 2], mx = Math.max(r, g, bl), mn = Math.min(r, g, bl);
      if (mx > 60 && (mx - mn) / mx > 0.55 && !(r > g && g > bl)) { // saturated, but not skin
        const l = (0.3 * r + 0.59 * g + 0.11 * bl) * desaturate;
        t.data[i] = l; t.data[i + 1] = l; t.data[i + 2] = l * 1.04;
      }
    }
  }
  const raw = { raw: { width: t.width, height: t.height, channels: t.channels } };
  let img = sharp(t.data, raw);
  if (patch) {
    const layers = [];
    for (const [x, y, w, h, fx, fy] of patch) {
      const soft = Buffer.from(`<svg width="${w}" height="${h}"><defs><filter id="f" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter></defs><rect x="22" y="22" width="${w - 44}" height="${h - 44}" rx="30" fill="#fff" filter="url(#f)"/></svg>`);
      const piece = await sharp(t.data, raw).extract({ left: fx, top: fy, width: w, height: h })
        .ensureAlpha().composite([{ input: soft, blend: 'dest-in' }]).png().toBuffer();
      layers.push({ input: piece, left: x, top: y });
    }
    img = sharp(await img.composite(layers).png().toBuffer());
  }
  const height = Math.round((width * t.height) / t.width);
  const out = await img.resize(width, height, { kernel: 'lanczos3' }).webp({ quality: alpha ? 82 : 80, alphaQuality: 90, effort: 6 }).toBuffer();
  return 'data:image/webp;base64,' + out.toString('base64');
}

function parseAvatar(path) {
  const buf = readFileSync(path);
  const warn = console.warn;
  console.warn = noop;
  const root = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  console.warn = warn;
  root.updateMatrixWorld(true);
  let mesh = null;
  root.traverse((c) => { if (c.isSkinnedMesh) mesh = c; });
  return mesh;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function convert(mesh) {
  const names = mesh.skeleton.bones.map((b) => b.name);
  const flip = new THREE.Matrix4().makeRotationY(Math.PI); // the avatar faces +z, the game drives towards -z
  const toGame = flip.clone().multiply(new THREE.Matrix4().makeScale(0.01, 0.01, 0.01));
  // bind pose of every joint (rotation and position only, metres)
  const bind = mesh.skeleton.boneInverses.map((inv) => {
    const w = inv.clone().invert(), p = V(), q = new THREE.Quaternion(), s = V();
    w.decompose(p, q, s);
    p.applyMatrix4(toGame);
    q.premultiply(new THREE.Quaternion().setFromRotationMatrix(flip));
    return { p, q };
  });
  const at = (n) => bind[names.indexOf(n)].p;

  // curl the fingers into a grip: rotation about each joint, carried down the finger
  const deform = names.map(() => null);
  const hands = {};
  for (const side of ['L', 'R']) {
    const n = (f) => `Bip01_${side}_${f}`;
    const hand = at(n('Hand'));
    const palm = V().subVectors(at(n('Finger1')), hand).cross(V().subVectors(at(n('Finger4')), hand)).normalize();
    // the palm of a relaxed arm faces down and in towards the body
    const inward = V(side === 'L' ? 1 : -1, -1, 0);
    if (palm.dot(inward) < 0) palm.negate();
    const along = V().subVectors(at(n('Finger2')) || at(n('Finger1')), hand).normalize();
    hands[side] = [...along.toArray(), ...palm.toArray()].map((v) => +v.toFixed(4));
    for (let f = 0; f < 5; f++) {
      const angles = f === 0 ? [0.28, 0.42, 0.45] : [0.95, 1.2, 0.8];
      let parent = new THREE.Matrix4(), dir = null;
      for (let j = 0; j < 3; j++) {
        const name = n(j ? `Finger${f}${j}` : `Finger${f}`);
        const i = names.indexOf(name);
        if (i < 0) break;
        const next = j < 2 ? names.indexOf(n(`Finger${f}${j + 1}`)) : -1;
        if (next >= 0) dir = V().subVectors(bind[next].p, bind[i].p).normalize();
        const axis = dir.clone().cross(palm).normalize();
        const p = bind[i].p;
        const local = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)
          .multiply(new THREE.Matrix4().makeRotationAxis(axis, angles[j]))
          .multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
        parent = parent.clone().multiply(local);
        deform[i] = parent;
      }
    }
  }

  const keepIndex = names.map((name) => {
    if (KEEP.includes(name)) return KEEP.indexOf(name);
    const m = name.match(/^Bip01_([LR])_Finger/);
    if (m) return KEEP.indexOf(`Bip01_${m[1]}_Hand`);
    return KEEP.indexOf('Bip01_Head'); // face joints
  });
  const bones = KEEP.map((name) => {
    const i = names.indexOf(name);
    let parent = mesh.skeleton.bones[i].parent;
    while (parent && !KEEP.includes(parent.name)) parent = parent.parent;
    const { p, q } = bind[i];
    return [name.replace('Bip01_', ''), parent ? KEEP.indexOf(parent.name) : -1,
      ...[p.x, p.y, p.z, q.x, q.y, q.z, q.w].map((v) => +v.toFixed(5))];
  });

  const g = mesh.geometry;
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
  const SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const world = toGame.clone().multiply(mesh.bindMatrix);
  const nm = new THREE.Matrix3().getNormalMatrix(world);
  const materials = [].concat(mesh.material).map((m) => m.name);
  const parts = {};
  for (const group of g.groups) {
    const kind = materials[group.materialIndex].endsWith('_body') ? 'body'
      : materials[group.materialIndex].endsWith('_head') ? 'head' : 'hair';
    const part = (parts[kind] ??= { verts: [], map: new Map(), index: [] });
    for (let v = group.start; v < group.start + group.count; v++) {
      const pos = V().fromBufferAttribute(P, v).applyMatrix4(world);
      const nor = V().fromBufferAttribute(N, v).applyMatrix3(nm).normalize();
      const weights = new Map();
      const out = V(), outN = V();
      let total = 0;
      for (let k = 0; k < 4; k++) total += SW.getComponent(v, k);
      for (let k = 0; k < 4; k++) {
        const w = SW.getComponent(v, k) / total;
        if (!w) continue;
        const b = SI.getComponent(v, k);
        const d = deform[b];
        out.addScaledVector(d ? pos.clone().applyMatrix4(d) : pos, w);
        outN.addScaledVector(d ? nor.clone().transformDirection(d) : nor, w);
        weights.set(keepIndex[b], (weights.get(keepIndex[b]) || 0) + w);
      }
      outN.normalize();
      const top = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = top.reduce((a, b) => a + b[1], 0);
      const si = [0, 0, 0, 0], sw = [0, 0, 0, 0];
      top.forEach(([b, w], k) => { si[k] = b; sw[k] = Math.round((w / sum) * 255); });
      sw[0] += 255 - sw.reduce((a, b) => a + b, 0);
      const rec = {
        p: [out.x, out.y, out.z].map((x) => Math.round(x * 16000)),
        u: [U.getX(v), U.getY(v)].map((x) => Math.round(Math.max(0, Math.min(1.999, x)) * 32768)),
        n: [outN.x, outN.y, outN.z].map((x) => Math.round(x * 127)),
        si, sw,
      };
      const key = rec.p.join() + '|' + rec.u.join() + '|' + rec.n.join();
      let idx = part.map.get(key);
      if (idx === undefined) { idx = part.verts.length; part.verts.push(rec); part.map.set(key, idx); }
      part.index.push(idx);
    }
  }

  // skull box in the bind pose (vertices that follow the head joint), for helmets
  const headBone = KEEP.indexOf('Bip01_Head');
  const box = new THREE.Box3();
  for (const [kind, part] of Object.entries(parts)) {
    if (kind === 'hair') continue;
    for (const v of part.verts) {
      const k = v.si.indexOf(headBone);
      if (k >= 0 && v.sw[k] > 230) box.expandByPoint(V().set(v.p[0], v.p[1], v.p[2]).divideScalar(16000));
    }
  }
  const head = [...box.getCenter(V()).toArray(), ...box.getSize(V()).multiplyScalar(0.5).toArray()].map((v) => +v.toFixed(4));

  const packed = {};
  for (const [kind, part] of Object.entries(parts)) {
    const n = part.verts.length, m = part.index.length;
    if (n > 65535) throw new Error('too many vertices');
    const pad = (n * 11) % 2;
    const bytes = Buffer.alloc(n * 6 + n * 4 + n * 11 + pad + m * 2);
    let o = 0;
    for (const v of part.verts) for (const x of v.p) { bytes.writeInt16LE(x, o); o += 2; }
    for (const v of part.verts) for (const x of v.u) { bytes.writeUInt16LE(x, o); o += 2; }
    for (const v of part.verts) for (const x of v.n) bytes.writeInt8(x, o++);
    for (const v of part.verts) for (const x of v.si) bytes.writeUInt8(x, o++);
    for (const v of part.verts) for (const x of v.sw) bytes.writeUInt8(x, o++);
    o += pad;
    for (const i of part.index) { bytes.writeUInt16LE(i, o); o += 2; }
    packed[kind] = [n, m, bytes.toString('base64')];
  }
  return { bones, hands, head, parts: packed };
}

const [dirs, outFile] = process.argv.slice(2);
if (!outFile) throw new Error('usage: node others-riders-build.js <dir,dir...> <out.js>');
const out = [];
for (const [id, size] of Object.entries(RIDERS)) {
  const base = dirs.split(',').map((d) => `${d}/${id}`).find((d) => existsSync(`${d}/avatar.fbx`));
  if (!base) throw new Error('avatar not found: ' + id);
  const rider = convert(parseAvatar(`${base}/avatar.fbx`));
  rider.tex = { body: await texture(`${base}/b.tga`, size.body, { patch: PATCH[id], desaturate: DESATURATE[id] }) };
  if (size.head) {
    rider.tex.head = await texture(`${base}/h.tga`, size.head);
    if (rider.parts.hair && existsSync(`${base}/o.tga`)) rider.tex.hair = await texture(`${base}/o.tga`, size.head, { alpha: true });
    else delete rider.parts.hair;
  } else delete rider.parts.hair; // full-face helmet: the head stays as a plain balaclava shape
  const tris = Object.values(rider.parts).reduce((a, p) => a + p[1] / 3, 0);
  const kb = Math.round(JSON.stringify(rider).length / 1024);
  console.log(id, 'triangles', tris, 'KB', kb, 'head', rider.head.join(' '));
  out.push(`  ${id}: ${JSON.stringify(rider)},`);
}
writeFileSync(outFile, `// Generated by others-riders-build.js from Microsoft Rocketbox avatars.
// Microsoft Rocketbox Avatar Library, Copyright (c) 2020 Microsoft Corporation, MIT License.
/*! Character meshes and textures: Microsoft Rocketbox Avatar Library (converted).
 * MIT License
 * Copyright (c) 2020 Microsoft
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without restriction, including without limitation
 * the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
 * to permit persons to whom the Software is furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions of
 * the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
 * THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
 * CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
 * DEALINGS IN THE SOFTWARE.
 */
export const RIDERS = {
${out.join('\n')}
};
`);
console.log('wrote', outFile);
