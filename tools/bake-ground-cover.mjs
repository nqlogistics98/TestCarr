// Bakes the plants of the ground cover from the CC0 plant models in .cache/ground/models (Poly Haven) into
// one atlas of side views (assets/ground/cover.webp + cover.json), and boils the stone scans down to a few
// light meshes (assets/ground/stones.glb). Pure JavaScript: a small rasteriser, no browser and no GPU.
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';

const root = new URL('../', import.meta.url).pathname;
const models = `${root}.cache/ground/models/`, out = `${root}assets/ground/`;
const io = new NodeIO();
const CELL = 256, COLS = 6, ROWS = 6, SS = 3;

const texture = async (file, size) => {
  const { data, info } = await sharp(file).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, size, channels: info.channels };
};

async function load(id) {
  const doc = await io.read(`${models}${id}/${id}.gltf`);
  const color = await texture(`${models}${id}/textures/${id}_diff_1k.jpg`, 1024);
  const alpha = await texture(`${models}${id}/alpha.png`, 1024).catch(() => null);
  return { doc, color, alpha };
}

// the triangles of one plant of a model, turned by `yaw` about its own stem
function triangles(doc, name, yaw) {
  const node = doc.getRoot().listNodes().find((n) => n.getName().startsWith(name) && n.getMesh());
  if (!node) throw new Error(`no node ${name}`);
  const tris = [], c = Math.cos(yaw), s = Math.sin(yaw);
  for (const prim of node.getMesh().listPrimitives()) {
    const pos = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices();
    const p = [0, 0, 0], t = [0, 0];
    for (let i = 0; i < idx.getCount(); i += 3) {
      const tri = [];
      for (let k = 0; k < 3; k++) {
        const v = idx.getScalar(i + k);
        pos.getElement(v, p);
        uv.getElement(v, t);
        tri.push([p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s, t[0], t[1]]);
      }
      tris.push(tri);
    }
  }
  return tris;
}

// several stems set out in a dome, the outer ones leaning outwards
function clump(plants, n, radius, lean, seed) {
  return (doc) => {
    let x = seed * 71.3;
    const rnd = () => { x = Math.sin(x * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
    const out = [];
    const stems = plants.map((name) => triangles(doc, name, 0));
    const tall = Math.max(...stems.map((tris) => Math.max(...tris.flat().map((v) => v[1]))));
    for (let i = 0; i < n; i++) {
      const tris = stems[i % stems.length];
      const at = Math.sqrt((i + 0.5) / n), round = i * 2.4 + rnd() * 0.6, turn = rnd() * 6.3;
      const tilt = at * lean, size = (1 - 0.35 * at * at) * (0.7 + 0.45 * rnd());
      const c = Math.cos(turn), s = Math.sin(turn), ct = Math.cos(tilt), st = Math.sin(tilt);
      const rx = Math.cos(round), rz = Math.sin(round);
      // (the middle of a plant is taken to be that of its foot)
      const foot = tris.flat().filter((v) => v[1] < tall * 0.08);
      const mx = foot.reduce((a, v) => a + v[0], 0) / Math.max(1, foot.length), mz = foot.reduce((a, v) => a + v[2], 0) / Math.max(1, foot.length);
      for (const tri of tris) {
        out.push(tri.map(([px, py, pz, u, v]) => {
          const X = ((px - mx) * c + (pz - mz) * s) * size, Z = ((pz - mz) * c - (px - mx) * s) * size, Y = py * size;
          const along = X * rx + Z * rz, lifted = along * ct + Y * st, high = Y * ct - along * st * 0.5;
          return [X + (lifted - along) * rx + rx * at * radius * tall, high, Z + (lifted - along) * rz + rz * at * radius * tall, u, v];
        }));
      }
    }
    return out;
  };
}
const toned = (r, g, b) => (cell) => {
  const px = Buffer.from(cell);
  for (let i = 0; i < px.length; i += 4) { px[i] *= r; px[i + 1] *= g; px[i + 2] *= b; }
  return px;
};

// Side view from a little above, the plant standing on the bottom edge of the cell.
function render({ color, alpha }, tris, pitch) {
  const N = CELL * SS, cp = Math.cos(pitch), sp = Math.sin(pitch);
  const view = tris.map((tri) => tri.map(([x, y, z, u, v]) => [x, y * cp - z * sp, z * cp + y * sp, u, v, y]));
  let x0 = Infinity, x1 = -Infinity, y1 = -Infinity, y0 = Infinity, top = 0;
  for (const tri of view) {
    for (const [x, y, , , , h] of tri) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); top = Math.max(top, h);
    }
  }
  const half = Math.max(Math.abs(x0), Math.abs(x1)), base = y0;
  const sx = (N * 0.98) / (half * 2), sy = (N * 0.98) / (y1 - base);
  const img = new Float32Array(N * N * 4), depth = new Float32Array(N * N).fill(-Infinity);
  for (const tri of view) {
    const P = tri.map(([x, y]) => [N / 2 + x * sx, N - 1 - (y - base) * sy]);
    const area = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
    if (!area) continue;
    // blades that face the eye catch more light than those seen edge on
    const [a, b, c] = tri;
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const len = Math.hypot(...n) || 1;
    const face = 0.82 + 0.26 * Math.abs(n[2] / len) + 0.1 * Math.abs(n[1] / len);
    const xa = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0]))), xb = Math.min(N - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])));
    const ya = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]))), yb = Math.min(N - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
    for (let y = ya; y <= yb; y++) {
      for (let x = xa; x <= xb; x++) {
        const w0 = ((P[1][0] - x) * (P[2][1] - y) - (P[2][0] - x) * (P[1][1] - y)) / area;
        const w1 = ((P[2][0] - x) * (P[0][1] - y) - (P[0][0] - x) * (P[2][1] - y)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
        const z = w0 * a[2] + w1 * b[2] + w2 * c[2], i = y * N + x;
        if (z <= depth[i]) continue;
        const u = w0 * a[3] + w1 * b[3] + w2 * c[3], v = w0 * a[4] + w1 * b[4] + w2 * c[4];
        const tx = Math.min(1023, Math.floor((u - Math.floor(u)) * 1024)), ty = Math.min(1023, Math.floor((v - Math.floor(v)) * 1024));
        const t = (ty * 1024 + tx) * color.channels;
        if (alpha && alpha.data[(ty * 1024 + tx) * alpha.channels] < 110) continue;
        depth[i] = z;
        const h = (w0 * a[5] + w1 * b[5] + w2 * c[5]) / Math.max(top, 1e-4);
        const shade = face * (0.78 + 0.42 * Math.min(1, Math.max(0, h)));
        img[i * 4] = color.data[t] * shade; img[i * 4 + 1] = color.data[t + 1] * shade; img[i * 4 + 2] = color.data[t + 2] * shade;
        img[i * 4 + 3] = 255;
      }
    }
  }
  const cell = Buffer.alloc(CELL * CELL * 4);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = 0; j < SS; j++) {
        for (let i = 0; i < SS; i++) {
          const k = ((y * SS + j) * N + x * SS + i) * 4;
          if (img[k + 3]) { r += img[k]; g += img[k + 1]; b += img[k + 2]; n++; }
        }
      }
      const o = (y * CELL + x) * 4;
      if (n) { cell[o] = Math.min(255, r / n); cell[o + 1] = Math.min(255, g / n); cell[o + 2] = Math.min(255, b / n); }
      // thin blades would vanish in the smaller copies, so coverage is fattened
      cell[o + 3] = Math.min(255, Math.round((n / (SS * SS)) * 255 * 1.5));
    }
  }
  // how wide the card is for its height, and how tall the plant stands in metres
  return { cell, aspect: (half * 2) / (y1 - base), height: y1 - base };
}

// colour under the transparent texels, so that the smaller copies get no dark fringe
function bleed(cell) {
  const px = Buffer.from(cell), done = new Uint8Array(CELL * CELL);
  for (let i = 0; i < CELL * CELL; i++) done[i] = px[i * 4 + 3] > 40 ? 1 : 0;
  for (let pass = 0; pass < 48; pass++) {
    const next = [];
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        const i = y * CELL + x;
        if (done[i]) continue;
        let r = 0, g = 0, b = 0, n = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= CELL || Y >= CELL || !done[Y * CELL + X]) continue;
          const k = (Y * CELL + X) * 4;
          r += px[k]; g += px[k + 1]; b += px[k + 2]; n++;
        }
        if (n) next.push([i, r / n, g / n, b / n]);
      }
    }
    for (const [i, r, g, b] of next) { px[i * 4] = r; px[i * 4 + 1] = g; px[i * 4 + 2] = b; done[i] = 1; }
  }
  return px;
}

const lumOf = (r, g, b) => 0.3 * r + 0.6 * g + 0.1 * b;
function straw(cell) {
  const px = Buffer.from(cell);
  for (let i = 0; i < px.length; i += 4) {
    const v = lumOf(px[i], px[i + 1], px[i + 2]) / 96;
    px[i] = Math.min(255, 178 * Math.pow(v, 0.8)); px[i + 1] = Math.min(255, 146 * Math.pow(v, 0.85)); px[i + 2] = Math.min(255, 84 * Math.pow(v, 0.95));
  }
  return px;
}
// repaints whatever is not leaf (the petals) in another colour
function petals(cell, tone) {
  const px = Buffer.from(cell);
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    if (!(r > g * 1.06 || b > g * 0.95 || (r > g * 0.9 && lumOf(r, g, b) > 105)) || lumOf(r, g, b) < 62) continue;
    const v = Math.min(1.25, Math.max(r, g, b) / 200);
    for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, tone[k] * v);
  }
  return px;
}

// [name, model, plant, yaw, pitch, change]
const P = 0.14;
const CARDS = [
  // green tufts
  ['grass0', 'grass_medium_01', 'grass_medium_01_large_b', 0, P], ['grass1', 'grass_medium_01', 'grass_medium_01_mid_a', 1.9, P],
  ['grass2', 'grass_medium_02', 'grass_medium_02_d', 0.4, P], ['grass3', 'grass_medium_02', 'grass_medium_02_c', 2.4, P],
  // tall grass and seed heads
  ['tall0', 'grass_medium_01', 'grass_medium_01_tall_a', 0, 0.06], ['tall1', 'grass_medium_01', 'grass_medium_01_tall_b', 2.1, 0.06],
  ['tall2', 'grass_medium_02', 'grass_medium_02_e', 1.1, 0.06], ['grass4', 'grass_medium_01', 'grass_medium_01_mid_b', 0.8, P],
  // parched
  ['straw0', 'grass_medium_01', 'grass_medium_01_large_c', 1.2, P, straw], ['straw1', 'grass_medium_02', 'grass_medium_02_e', 2.9, 0.08, straw],
  ['straw2', 'grass_medium_01', 'grass_medium_01_tall_c', 0.5, 0.08, straw], ['straw3', 'grass_medium_02', 'grass_medium_02_b', 1.7, P, straw],
  // weeds and low leaves
  ['weed0', 'weed_plant_02', 'weed_plant_02_a', 0.3, 0.5], ['weed1', 'weed_plant_02', 'weed_plant_02_b', 2.2, 0.5],
  ['weed2', 'periwinkle_plant', 'periwinkle_plant_01', 0.9, 0.3], ['weed3', 'nettle_plant', 'nettle_plant_tall_a', 0.2, 0.2],
  ['weed4', 'dandelion_01', 'dandelion_01_a', 0.6, 0.45], ['weed5', 'grass_medium_01', 'grass_medium_01_small_a', 0, 0.3],
  // flowers
  ['yellow', 'celandine_01', 'celandine_01_c', 0.4, 0.5], ['orange', 'flower_ursinia', 'flower_ursinia_a', 1.4, 0.55],
  ['purple', 'flower_heliophila', 'flower_heliophila_medium', 0.2, 0.3, (c) => petals(c, [124, 98, 148])], ['white', 'flower_ursinia', 'flower_ursinia_b', 0.2, 0.55, (c) => petals(c, [206, 204, 192])],
  ['red', 'flower_empodium', 'flower_empodium_a', 1.1, 0.45, (c) => petals(c, [178, 48, 32])], ['pink', 'flower_empodium', 'flower_empodium_c', 2.3, 0.45, (c) => petals(c, [186, 118, 148])],
  // bushes of the middle distance, each a dome of many stems: green ...
  ['bush0', 'shrub_02', clump(['shrub_02_a', 'shrub_02_b', 'shrub_02_c'], 26, 0.55, 0.7, 1), 0, 0.14, toned(0.82, 0.92, 0.72)],
  ['bush1', 'shrub_02', clump(['shrub_02_c', 'shrub_02_d'], 34, 0.8, 0.8, 2), 0, 0.14, toned(0.72, 0.84, 0.7)],
  ['bush2', 'shrub_04', clump(['shrub_04'], 18, 2.2, 0.5, 3), 0, 0.3, toned(0.8, 0.9, 0.74)],
  ['bush3', 'shrub_03', clump(['shrub_03_a', 'shrub_03_b'], 30, 0.8, 0.75, 4), 0, 0.2, toned(0.74, 0.8, 0.66)],
  ['bush4', 'wild_rooibos_bush', clump(['wild_rooibos_bush_a', 'wild_rooibos_bush_b', 'wild_rooibos_bush_c'], 9, 0.55, 0.45, 5), 0, 0.14, toned(0.62, 0.82, 0.7)],
  ['bush5', 'wild_rooibos_bush', clump(['wild_rooibos_bush_b', 'wild_rooibos_bush_c'], 6, 0.9, 0.35, 6), 0, 0.14, toned(0.68, 0.86, 0.68)],
  // ... and dry country's
  ['scrub0', 'wild_rooibos_bush', 'wild_rooibos_bush_a', 0.4, 0.14], ['scrub1', 'wild_rooibos_bush', clump(['wild_rooibos_bush_b', 'wild_rooibos_bush_c'], 5, 0.5, 0.4, 7), 0, 0.14],
  ['scrub2', 'wild_rooibos_bush', clump(['wild_rooibos_bush_a', 'wild_rooibos_bush_c'], 4, 0.8, 0.5, 8), 0, 0.14],
  ['thorn0', 'shrub_02', clump(['shrub_02_b', 'shrub_02_d'], 11, 0.6, 0.9, 9), 0, 0.14, toned(0.66, 0.62, 0.52)],
  ['thorn1', 'shrub_03', clump(['shrub_03_c', 'shrub_03_d'], 14, 0.6, 0.9, 10), 0, 0.2, toned(0.72, 0.66, 0.5)],
  ['thorn2', 'wild_rooibos_bush', clump(['wild_rooibos_bush_a', 'wild_rooibos_bush_b'], 7, 0.7, 0.7, 11), 0, 0.14, toned(0.72, 0.68, 0.64)],
];

const cache = new Map();
const atlas = Buffer.alloc(CELL * COLS * CELL * ROWS * 4), meta = {};
for (const [i, [name, model, plant, yaw, pitch, change]] of CARDS.entries()) {
  if (!cache.has(model)) cache.set(model, await load(model));
  const m = cache.get(model);
  const r = render(m, typeof plant === 'function' ? plant(m.doc) : triangles(m.doc, plant, yaw), pitch);
  const px = bleed(change ? change(r.cell) : r.cell);
  // (bleed keeps the alpha of the render)
  const col = i % COLS, row = Math.floor(i / COLS);
  for (let y = 0; y < CELL; y++) px.copy(atlas, ((row * CELL + y) * CELL * COLS + col * CELL) * 4, y * CELL * 4, (y + 1) * CELL * 4);
  meta[name] = { cell: i, aspect: +r.aspect.toFixed(3), height: +r.height.toFixed(3) };
}
await sharp(atlas, { raw: { width: CELL * COLS, height: CELL * ROWS, channels: 4 } })
  .webp({ quality: 86, alphaQuality: 92, effort: 5, exact: true }).toFile(`${out}cover.webp`);
await writeFile(`${out}cover.json`, `${JSON.stringify({ cols: COLS, rows: ROWS, cards: meta })}\n`);
console.log(Object.entries(meta).map(([n, v]) => `${n} ${v.aspect} ${v.height}`).join('; '));

/* ---------- stones ---------- */
await MeshoptSimplifier.ready;
const source = await io.read(`${models}namaqualand_stones_01/namaqualand_stones_01.gltf`);
const stones = new Document();
const buffer = stones.createBuffer(), scene = stones.createScene();
const map = stones.createTexture('stones').setMimeType('image/jpeg').setImage(
  await sharp(`${models}namaqualand_stones_01/textures/namaqualand_stones_01_diff_1k.jpg`).resize(256, 256).jpeg({ quality: 82 }).toBuffer());
const material = stones.createMaterial('stones').setBaseColorTexture(map);
for (const node of source.getRoot().listNodes().filter((n) => n.getMesh())) {
  const prim = node.getMesh().listPrimitives()[0];
  const pos = prim.getAttribute('POSITION').getArray(), uv = prim.getAttribute('TEXCOORD_0').getArray();
  const idx = Uint32Array.from(prim.getIndices().getArray());
  const [keep] = MeshoptSimplifier.simplify(idx, Float32Array.from(pos), 3, 60 * 3, 1);
  const order = new Map(), p = [], t = [], ix = [];
  for (const v of keep) {
    if (!order.has(v)) {
      order.set(v, order.size);
      p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      t.push(uv[v * 2], uv[v * 2 + 1]);
    }
    ix.push(order.get(v));
  }
  // centred on its own foot, one unit across
  const box = [0, 1, 2].map((k) => { const a = p.filter((_, i) => i % 3 === k); return [Math.min(...a), Math.max(...a)]; });
  const size = Math.max(box[0][1] - box[0][0], box[2][1] - box[2][0]);
  for (let i = 0; i < p.length; i += 3) {
    p[i] = (p[i] - (box[0][0] + box[0][1]) / 2) / size;
    p[i + 1] = (p[i + 1] - box[1][0]) / size;
    p[i + 2] = (p[i + 2] - (box[2][0] + box[2][1]) / 2) / size;
  }
  const acc = (type, array) => stones.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const prims = stones.createPrimitive().setMaterial(material).setAttribute('POSITION', acc('VEC3', new Float32Array(p)))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(t))).setIndices(acc('SCALAR', new Uint16Array(ix)));
  scene.addChild(stones.createNode(node.getName()).setMesh(stones.createMesh().addPrimitive(prims)));
  console.log(node.getName(), idx.length / 3, '->', ix.length / 3, 'tris');
}
await writeFile(`${out}stones.glb`, await io.writeBinary(stones));

/* ---------- the boulder, light enough to lie about by the hundred ---------- */
{
  const doc = await io.read(`${root}assets/models/boulder_01.glb`);
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const pos = Float32Array.from(prim.getAttribute('POSITION').getArray()), uv = prim.getAttribute('TEXCOORD_0').getArray();
  // (the seams of its picture stop the careful simplifier well short, so the rough one finishes)
  MeshoptSimplifier.useExperimentalFeatures = true;
  const [careful] = MeshoptSimplifier.simplify(Uint32Array.from(prim.getIndices().getArray()), pos, 3, 130 * 3, 1);
  const [keep] = MeshoptSimplifier.simplifySloppy(careful, pos, 3, null, 140 * 3, 1);
  const order = new Map(), p = [], t = [], ix = [];
  for (const v of keep) {
    if (!order.has(v)) {
      order.set(v, order.size);
      p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      t.push(uv[v * 2], uv[v * 2 + 1]);
    }
    ix.push(order.get(v));
  }
  const light = new Document(), buf = light.createBuffer();
  const acc = (type, array) => light.createAccessor().setType(type).setArray(array).setBuffer(buf);
  const mesh = light.createMesh().addPrimitive(light.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(p)))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(t))).setIndices(acc('SCALAR', new Uint16Array(ix))));
  light.createScene().addChild(light.createNode('boulder').setMesh(mesh));
  await writeFile(`${out}boulder.glb`, await io.writeBinary(light));
  console.log('boulder', ix.length / 3, 'tris');
}
await readFile(`${out}stones.glb`).then((b) => console.log('stones.glb', (b.length / 1024).toFixed(0), 'KB'));
