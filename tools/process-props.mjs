// Turns the raw scans in .cache/props/ into the small files under assets/props/:
//  - <surface>_diff.webp / _nor.webp  tiling wall, roof and paving textures
//  - atlas_{diff,nor,arm}.webp       one texture atlas shared by every scanned model
//  - models.glb                      the simplified models, UVs pointing into that atlas
import { mkdir, writeFile, stat } from 'node:fs/promises';
import sharp from 'sharp';
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';

const root = new URL('../', import.meta.url).pathname;
const src = `${root}.cache/props/`, out = `${root}assets/props/`;
await mkdir(out, { recursive: true });

/* ---------- surfaces ---------- */
// name shipped: [polyhaven id, size, quality]
const SURFACES = {
  brick: ['brick_wall_09', 256], plaster: ['painted_plaster_wall', 256], concrete: ['concrete_wall_003', 256],
  ashlar: ['sandstone_blocks_05', 384], rubble: ['rustic_stone_wall', 256], drystone: ['japanese_stone_wall', 384],
  terracotta: ['clay_roof_tiles_02', 256], shingle: ['roof_slates_02', 256], kawara: ['grey_roof_tiles', 256],
  planks: ['weathered_brown_planks', 256], corrugated: ['corrugated_iron_02', 256],
  pave_slab: ['concrete_pavement_02', 512], pave_sett: ['concrete_pavers_02', 512], pave_lock: ['interlocking_concrete_pavers', 512],
};
for (const [name, [id, size]] of Object.entries(SURFACES)) {
  for (const map of ['diff', 'nor']) {
    const file = `${src}tex/${id}_${map}.jpg`;
    if (!(await stat(file).catch(() => null))) continue; // some keep the game's own colour map
    // paving scans are warm and dark; street paving in daylight reads as a pale neutral grey
    let img = sharp(file).resize(size, size);
    if (name.startsWith('pave') && map === 'diff') img = img.modulate({ saturation: 0.3, brightness: 1.18 });
    await img.webp({ quality: map === 'nor' ? 72 : 70, effort: 6 }).toFile(`${out}${name}_${map}.webp`);
  }
}

/* ---------- model atlas ---------- */
const CELL = 256, COLS = 5, ROWS = 4, PAD = 3, AW = CELL * COLS, AH = CELL * ROWS;
// atlas cell: [model, material]
const CELLS = [
  ['fire_hydrant', 'fire_hydrant'], ['metal_trash_can', 'metal_trash_can'], ['utility_box_01', 'utility_box_01'],
  ['utility_box_02', 'utility_box_02'], ['water_manhole_cover', 'water_manhole_cover'], ['planter_box_01', 'planter_box_01'],
  ['street_lamp_01', 'street_lamp_01'], ['wooden_picnic_table', 'wooden_picnic_table_bottom'],
  ['wooden_picnic_table', 'wooden_picnic_table_table'], ['barrel_03', 'barrel_03'], ['wooden_crate_02', 'wooden_crate_02'],
  ['cardboard_box_01', 'cardboard_box_01'], ['trashbag', 'trashbag'], ['exterior_aircon_unit', 'exterior_aircon_unit_01'],
  ['lifebuoy', 'lifebuoy'], ['planter_pot_clay', 'planter_pot_clay'],
  ['modular_electricity_poles', 'modular_electricity_poles'], ['modular_electricity_poles', 'modular_electricity_poles_pieces'],
  ['plastic_crate_02', 'plastic_crate_02'],
];
const io = new NodeIO();
const docs = {};
for (const [model] of CELLS) docs[model] ||= await io.read(`${src}models/${model}/${model}.gltf`);

const layers = { diff: [], nor: [], arm: [] };
const FILL = { diff: '#808080', nor: { r: 128, g: 128, b: 255 }, arm: { r: 255, g: 200, b: 0 } };
for (const [i, [model, matName]] of CELLS.entries()) {
  const mat = docs[model].getRoot().listMaterials().find((m) => m.getName() === matName);
  const maps = { diff: mat.getBaseColorTexture(), nor: mat.getNormalTexture(), arm: mat.getMetallicRoughnessTexture() };
  const factor = mat.getBaseColorFactor();
  for (const [kind, tex] of Object.entries(maps)) {
    if (!tex) continue;
    let img = sharp(Buffer.from(tex.getImage())).resize(CELL - 2 * PAD, CELL - 2 * PAD).removeAlpha();
    // some scans are tinted by the material instead of the image
    if (kind === 'diff' && factor.slice(0, 3).some((v) => v < 0.99)) img = img.linear(factor.slice(0, 3).map((v) => Math.pow(v, 1 / 2.2)), [0, 0, 0]);
    const buf = await img.extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, extendWith: 'copy' }).png().toBuffer();
    layers[kind].push({ input: buf, left: (i % COLS) * CELL, top: Math.floor(i / COLS) * CELL });
  }
}
for (const [kind, list] of Object.entries(layers)) {
  await sharp({ create: { width: AW, height: AH, channels: 3, background: FILL[kind] } }).composite(list)
    .webp({ quality: kind === 'nor' ? 74 : 72, effort: 6 }).toFile(`${out}atlas_${kind}.webp`);
}

/* ---------- meshes ---------- */
await MeshoptSimplifier.ready;

// every primitive of the chosen nodes, moved into model space
function collect(doc, keep) {
  const list = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh || !keep(node.getName())) continue;
    const m = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0');
      const count = pos.getCount(), p = new Float32Array(count * 3), n = new Float32Array(count * 3), t = new Float32Array(count * 2);
      const v = [0, 0, 0], w = [0, 0];
      for (let i = 0; i < count; i++) {
        pos.getElement(i, v);
        for (let k = 0; k < 3; k++) p[i * 3 + k] = m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k];
        nor.getElement(i, v);
        const q = [0, 1, 2].map((k) => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2]);
        const len = Math.hypot(...q) || 1;
        n.set(q.map((c) => c / len), i * 3);
        uv.getElement(i, w);
        t.set(w, i * 2);
      }
      const idx = prim.getIndices() ? Uint32Array.from(prim.getIndices().getArray()) : Uint32Array.from({ length: count }, (_, i) => i);
      list.push({ p, n, t, idx, material: prim.getMaterial().getName() });
    }
  }
  return list;
}

function join(prims) {
  const count = prims.reduce((n, q) => n + q.p.length / 3, 0);
  const p = new Float32Array(count * 3), n = new Float32Array(count * 3), t = new Float32Array(count * 2), idx = [];
  let base = 0;
  for (const q of prims) {
    p.set(q.p, base * 3); n.set(q.n, base * 3); t.set(q.t, base * 2);
    for (const i of q.idx) idx.push(base + i);
    base += q.p.length / 3;
  }
  return { p, n, t, idx: Uint32Array.from(idx) };
}

// weld identical vertices, simplify, then drop what is no longer referenced
function reduce({ p, n, t, idx }, tris, sloppy = false) {
  const map = new Map(), remap = new Uint32Array(p.length / 3), P = [], N = [], T = [];
  for (let i = 0; i < p.length / 3; i++) {
    const key = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]].map((v) => Math.round(v * 2000)).join() + '|'
      + [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]].map((v) => Math.round(v * 12)).join() + '|' + [t[i * 2], t[i * 2 + 1]].map((v) => Math.round(v * 400)).join();
    let j = map.get(key);
    if (j === undefined) {
      j = P.length / 3; map.set(key, j);
      P.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); N.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); T.push(t[i * 2], t[i * 2 + 1]);
    }
    remap[i] = j;
  }
  let out2 = Uint32Array.from(idx, (i) => remap[i]);
  const positions = Float32Array.from(P), target = tris * 3;
  if (out2.length > target) {
    const attrs = new Float32Array((P.length / 3) * 5);
    for (let i = 0; i < P.length / 3; i++) attrs.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], T[i * 2], T[i * 2 + 1]], i * 5);
    [out2] = MeshoptSimplifier.simplifyWithAttributes(out2, positions, 3, attrs, 5, [0.6, 0.6, 0.6, 1.2, 1.2], null, target, 1);
    if (sloppy && out2.length > target * 1.5) [out2] = MeshoptSimplifier.simplifySloppy(out2, positions, 3, null, target, 0.3);
  }
  const used = new Map(), q = [], m = [], u = [];
  const index = Uint16Array.from(out2, (i) => {
    let j = used.get(i);
    if (j === undefined) {
      j = used.size; used.set(i, j);
      q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); m.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); u.push(T[i * 2], T[i * 2 + 1]);
    }
    return j;
  });
  return { p: q, n: m, t: u, idx: index };
}

const cellUV = (cell, t) => {
  const x = (cell % COLS) * CELL + PAD, y = Math.floor(cell / COLS) * CELL + PAD, s = CELL - 2 * PAD;
  return t.map((v, i) => (i % 2 ? (y + Math.min(1, Math.max(0, v)) * s) / AH : (x + Math.min(1, Math.max(0, v)) * s) / AW));
};

// name in the game: model, node filter, triangles, optional uniform scale and recentring
const all = () => true;
const PARTS = {
  hydrant: ['fire_hydrant', (n) => !n.includes('aged') && !/00[89]/.test(n), 1100],
  trashcan: ['metal_trash_can', (n) => !n.includes('rust') && !n.includes('lid'), 900],
  trashlid: ['metal_trash_can', (n) => !n.includes('rust') && n.includes('lid'), 260],
  cabinet: ['utility_box_01', all, 500], cabinet2: ['utility_box_02', all, 600],
  manhole: ['water_manhole_cover', all, 220], planter: ['planter_box_01', all, 600],
  lantern: ['street_lamp_01', all, 2200, 'street_lamp_01'],
  lanternglass: ['street_lamp_01', all, 200, 'street_lamp_01_glass'],
  picnic: ['wooden_picnic_table', all, 800], barrel: ['barrel_03', all, 500], crate: ['wooden_crate_02', all, 500],
  carton: ['cardboard_box_01', all, 140], trashbag: ['trashbag', all, 500], plcrate: ['plastic_crate_02', all, 900],
  aircon: ['exterior_aircon_unit', (n) => !n.includes('rusted'), 420, 'exterior_aircon_unit_01'],
  lifebuoy: ['lifebuoy', all, 420], claypot: ['planter_pot_clay', all, 260],
  powerpole: ['modular_electricity_poles', (n) => /^preset_03_/.test(n) && !/bolt|nail|ring_small/.test(n), 2000],
  powerpole2: ['modular_electricity_poles', (n) => /^preset_02_/.test(n) && !/bolt|nail|ring_small/.test(n), 1500],
};

const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene();
let total = 0;
for (const [name, [model, keep, tris, onlyMat]] of Object.entries(PARTS)) {
  let prims = collect(docs[model], keep);
  if (onlyMat) prims = prims.filter((q) => q.material === onlyMat);
  if (!prims.length) throw new Error(`${name}: nothing selected`);
  for (const q of prims) {
    const cell = CELLS.findIndex(([m, mat]) => m === model && mat === q.material);
    q.t = cell < 0 ? new Float32Array(q.t.length) : Float32Array.from(cellUV(cell, Array.from(q.t)));
  }
  const g = reduce(join(prims), tris, name.startsWith('powerpole') || name === 'plcrate');
  // stand every part on its own origin
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let i = 0; i < g.p.length; i++) { min[i % 3] = Math.min(min[i % 3], g.p[i]); max[i % 3] = Math.max(max[i % 3], g.p[i]); }
  let off = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
  // poles are centred on their mast, not on the hardware hanging from it
  if (name === 'powerpole') off = [-6.5, 0, 0];
  if (name === 'powerpole2') off = [-4.5, 0, 0];
  if (name === 'lanternglass') off = [0, 0, 0];
  if (name === 'aircon') off = [(min[0] + max[0]) / 2, min[1], min[2]];
  const p = g.p.map((v, i) => v - off[i % 3]);
  const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc('VEC3', Float32Array.from(p)))
    .setAttribute('NORMAL', acc('VEC3', Int8Array.from(g.n, (v) => Math.round(v * 127))).setNormalized(true))
    .setAttribute('TEXCOORD_0', acc('VEC2', Uint16Array.from(g.t, (v) => Math.round(v * 65535))).setNormalized(true))
    .setIndices(acc('SCALAR', g.idx));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  total += g.idx.length / 3;
  console.log(name.padEnd(12), String(g.idx.length / 3).padStart(5), 'tris  size', max.map((v, i) => (v - min[i]).toFixed(2)).join(' x '));
}
await writeFile(`${out}LICENSE.txt`, `Every file in this folder is derived from assets on https://polyhaven.com, released under
CC0 1.0 (public domain, https://creativecommons.org/publicdomain/zero/1.0/). No attribution is
required; it is recorded here. Downloaded by tools/fetch-props.mjs, processed by tools/process-props.mjs
(resized, simplified, paving scans desaturated).

Models (models.glb, atlas_*.webp)
  fire_hydrant               Gonçalo Felício
  metal_trash_can            GurJas Studios
  utility_box_01             James Ray Cock
  utility_box_02             James Ray Cock
  water_manhole_cover        Raunox
  planter_box_01             James Ray Cock
  street_lamp_01             Josh Dean
  wooden_picnic_table        Ulan Cabanilla
  barrel_03                  Serhii Khromov
  wooden_crate_02            James Ray Cock, Jurita Burger
  plastic_crate_02           Fabi_G
  cardboard_box_01           Rahul Chaudhary
  trashbag                   Benny Weimer
  exterior_aircon_unit       Monsta3D
  lifebuoy                   Hank Kaamura
  planter_pot_clay           Amal Kumar
  modular_electricity_poles  James Ray Cock

Surfaces
  brick_wall_09                 Rob Tuytel, Matterfield          (brick_nor)
  painted_plaster_wall          Amal Kumar                       (plaster_nor)
  concrete_wall_003             Dimitrios Savva, Rico Cilliers   (concrete_nor)
  sandstone_blocks_05           Rob Tuytel                       (ashlar_*)
  rustic_stone_wall             Dimitrios Savva                  (rubble_*)
  japanese_stone_wall           Rico Cilliers, Charlotte Baglioni, Dario Barresi (drystone_*)
  clay_roof_tiles_02            Amal Kumar                       (terracotta_*)
  roof_slates_02                Rob Tuytel                       (shingle_*)
  grey_roof_tiles               Rob Tuytel                       (kawara_*)
  weathered_brown_planks        Dimitrios Savva, Rico Cilliers   (planks_*)
  corrugated_iron_02            Jenelle van Heerden, Sergej Majboroda (corrugated_*)
  concrete_pavement_02          Charlotte Baglioni               (pave_slab_*)
  concrete_pavers_02            Amal Kumar                       (pave_sett_*)
  interlocking_concrete_pavers  Amal Kumar                       (pave_lock_*)
`);

const glb = await new NodeIO().writeBinary(doc);
await writeFile(`${out}models.glb`, glb);
let bytes = 0;
const { readdir } = await import('node:fs/promises');
for (const f of await readdir(out)) bytes += (await stat(out + f)).size;
console.log(`models.glb ${(glb.length / 1024).toFixed(0)} KB, ${total} triangles; assets/props ${(bytes / 1024).toFixed(0)} KB`);
