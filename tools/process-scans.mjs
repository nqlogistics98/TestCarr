// Turns the raw scans in .cache/scans/ (tools/fetch-scans.mjs) into what the game ships in assets/scans/:
//   plants.glb   patches of real plants (grass, weeds, flowers, ferns, shrubs), a near and a far model each
//   solids.glb   rocks, boulders, rock faces, stumps and dead wood, a near and a far model each
//   leaf.webp    one atlas with every plant's cut-out picture (some flowers recoloured)
//   solid.webp, solid_n.webp   colour and bump atlases of the stone and wood
//   scans.json   what is in there
// SCANS_CACHE=<dir> reads the downloads from elsewhere. Pure JavaScript: no browser and no GPU.
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';

const root = new URL('../', import.meta.url).pathname;
const src = process.env.SCANS_CACHE || `${root}.cache/scans/`;
const out = `${root}assets/scans/`;
await mkdir(out, { recursive: true });
await MeshoptSimplifier.ready;
const exists = (p) => stat(p).then(() => true, () => false);

/* ================================ reading ================================ */
const EMPTY = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const docs = new Map();
async function read(id) {
  if (docs.has(id)) return docs.get(id);
  const dir = join(src, id);
  const json = JSON.parse(await readFile(join(dir, `${id}.gltf`), 'utf8'));
  const resources = {};
  // only the shape is wanted from the glTF: the pictures are read separately
  for (const r of json.buffers || []) resources[r.uri] = new Uint8Array(await readFile(join(dir, r.uri)));
  for (const r of json.images || []) resources[r.uri] = EMPTY;
  const doc = await new NodeIO().readJSON({ json, resources });
  docs.set(id, doc);
  return doc;
}

// one plant (or stone) of an asset: positions about its own foot, normals, uvs, indices
const raws = new Map();
async function variant(id, name) {
  const key = `${id}/${name}`;
  if (raws.has(key)) return raws.get(key);
  const doc = await read(id);
  const node = doc.getRoot().listNodes().find((n) => n.getMesh() && (n.getName() === name || n.getName() === `${name}_LOD0`));
  if (!node) throw new Error(`no node ${name} in ${id}: ${doc.getRoot().listNodes().map((n) => n.getName()).join(' ')}`);
  const m = node.getWorldMatrix();
  const pos = [], nor = [], uv = [], idx = [];
  for (const prim of node.getMesh().listPrimitives()) {
    const p = prim.getAttribute('POSITION'), n = prim.getAttribute('NORMAL'), t = prim.getAttribute('TEXCOORD_0'), i = prim.getIndices();
    const base = pos.length / 3, e = [0, 0, 0], u = [0, 0];
    for (let v = 0; v < p.getCount(); v++) {
      p.getElement(v, e);
      pos.push(m[0] * e[0] + m[4] * e[1] + m[8] * e[2], m[1] * e[0] + m[5] * e[1] + m[9] * e[2], m[2] * e[0] + m[6] * e[1] + m[10] * e[2]);
      if (n) n.getElement(v, e); else { e[0] = 0; e[1] = 1; e[2] = 0; }
      const nx = m[0] * e[0] + m[4] * e[1] + m[8] * e[2], ny = m[1] * e[0] + m[5] * e[1] + m[9] * e[2], nz = m[2] * e[0] + m[6] * e[1] + m[10] * e[2];
      const l = Math.hypot(nx, ny, nz) || 1;
      nor.push(nx / l, ny / l, nz / l);
      t.getElement(v, u);
      uv.push(u[0], u[1]);
    }
    for (let v = 0; v < i.getCount(); v++) idx.push(base + i.getScalar(v));
  }
  // stand it on its foot: x, z of the lowest vertices, y of the very bottom
  const ys = [];
  for (let v = 1; v < pos.length; v += 3) ys.push(pos[v]);
  ys.sort((a, b) => a - b);
  const low = ys[Math.floor(ys.length * 0.002)], tall = ys.at(-1) - low;
  let cx = 0, cz = 0, count = 0;
  for (let v = 0; v < pos.length; v += 3) {
    if (pos[v + 1] - low > tall * 0.15) continue;
    cx += pos[v]; cz += pos[v + 2]; count++;
  }
  cx /= count; cz /= count;
  for (let v = 0; v < pos.length; v += 3) { pos[v] -= cx; pos[v + 1] -= low; pos[v + 2] -= cz; }
  const g = { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), idx: Uint32Array.from(idx) };
  raws.set(key, g);
  return g;
}

/* ================================ fewer triangles ================================ */
const rand = (seed) => {
  let n = seed * 17.17 + 3.3;
  return () => { n += 1.618; const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
};

// the separate blades and leaves of a plant (vertices joined where they sit on one another)
function pieces(g) {
  const n = g.pos.length / 3, at = new Map(), weld = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(g.pos[i * 3] * 2e4)},${Math.round(g.pos[i * 3 + 1] * 2e4)},${Math.round(g.pos[i * 3 + 2] * 2e4)}`;
    if (!at.has(k)) at.set(k, i);
    weld[i] = at.get(k);
  }
  const parent = new Int32Array(n).map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let t = 0; t < g.idx.length; t += 3) {
    const a = find(weld[g.idx[t]]);
    parent[find(weld[g.idx[t + 1]])] = a;
    parent[find(weld[g.idx[t + 2]])] = a;
  }
  const map = new Map();
  for (let t = 0; t < g.idx.length; t += 3) {
    const r = find(weld[g.idx[t]]);
    if (!map.has(r)) map.set(r, []);
    map.get(r).push(g.idx[t], g.idx[t + 1], g.idx[t + 2]);
  }
  return [...map.values()];
}

// a list of indices into g, as a mesh of its own
function extract(g, list) {
  const map = new Map(), pos = [], nor = [], uv = [], idx = [];
  for (const i of list) {
    let j = map.get(i);
    if (j === undefined) {
      j = map.size;
      map.set(i, j);
      pos.push(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]);
      nor.push(g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]);
      uv.push(g.uv[i * 2], g.uv[i * 2 + 1]);
    }
    idx.push(j);
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), idx: Uint32Array.from(idx) };
}

function reduceMesh(g, tris, { error = 1, flags = ['Permissive'], uvWeight = 0.6, normalWeight = 0.3 } = {}) {
  if (g.idx.length / 3 <= tris) return g;
  const attrs = new Float32Array((g.pos.length / 3) * 5);
  for (let i = 0; i < g.pos.length / 3; i++) {
    attrs.set([g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2], g.uv[i * 2], g.uv[i * 2 + 1]], i * 5);
  }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(g.idx, g.pos, 3, attrs, 5,
    [normalWeight, normalWeight, normalWeight, uvWeight, uvWeight], null, Math.max(3, Math.floor(tris) * 3), error, flags);
  return extract(g, idx.length ? idx : g.idx);
}

// A grass blade is a few millimetres wide: from a car it would be less than a pixel and the meadow would
// read as bare ground. Long thin pieces are made broader, each vertex moving away from the one across from it.
function broaden(p, most) {
  const n = p.pos.length / 3;
  let area = 0, long = 0;
  for (let t = 0; t < p.idx.length; t += 3) {
    const [a, b, c] = [p.idx[t] * 3, p.idx[t + 1] * 3, p.idx[t + 2] * 3];
    const ux = p.pos[b] - p.pos[a], uy = p.pos[b + 1] - p.pos[a + 1], uz = p.pos[b + 2] - p.pos[a + 2];
    const vx = p.pos[c] - p.pos[a], vy = p.pos[c + 1] - p.pos[a + 1], vz = p.pos[c + 2] - p.pos[a + 2];
    area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let k = 0; k < p.pos.length; k++) { min[k % 3] = Math.min(min[k % 3], p.pos[k]); max[k % 3] = Math.max(max[k % 3], p.pos[k]); }
  long = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const width = area / Math.max(long, 1e-5);
  const k = Math.min(most, (0.075 * long) / Math.max(width, 1e-5));
  if (k <= 1.05 || n > 1500) return p;
  const pos = Float32Array.from(p.pos);
  for (let i = 0; i < n; i++) {
    let best = 1e9, at = -1;
    for (let j = 0; j < n; j++) {
      const d = (p.pos[i * 3] - p.pos[j * 3]) ** 2 + (p.pos[i * 3 + 1] - p.pos[j * 3 + 1]) ** 2 + (p.pos[i * 3 + 2] - p.pos[j * 3 + 2]) ** 2;
      if (d > 1e-10 && d < best) { best = d; at = j; }
    }
    if (at < 0 || Math.sqrt(best) > width * 3.5) continue;
    for (let c = 0; c < 3; c++) pos[i * 3 + c] = p.pos[i * 3 + c] + (p.pos[i * 3 + c] - p.pos[at * 3 + c]) * (k - 1) / 2;
  }
  return { ...p, pos };
}

// A plant of thin blades and small leaves cannot be simplified as one surface: every blade is made of
// fewer segments first, and if that is not enough some are dropped and the rest drawn a little larger.
function thinPlant(g, budget, seed, wide) {
  if (wide > 1) g = merge(pieces(g).map((list) => broaden(extract(g, list), wide)));
  const total = g.idx.length / 3;
  if (total <= budget) return g;
  const rnd = rand(seed);
  const ratio = budget / total;
  const parts = pieces(g).map((list) => {
    let p = extract(g, list);
    const n = list.length / 3;
    // a blade keeps at least a few segments; a broad leaf enough of them to stay a leaf
    if (n > 6) p = reduceMesh(p, Math.max(n > 150 ? 14 : n > 24 ? 6 : 4, n * Math.max(ratio, n > 150 ? 0.02 : 0.2)), { uvWeight: 0.4, normalWeight: 0.1 });
    let area = 0, base = 0;
    for (let t = 0; t < p.idx.length; t += 3) {
      const [a, b, c] = [p.idx[t] * 3, p.idx[t + 1] * 3, p.idx[t + 2] * 3];
      const ux = p.pos[b] - p.pos[a], uy = p.pos[b + 1] - p.pos[a + 1], uz = p.pos[b + 2] - p.pos[a + 2];
      const vx = p.pos[c] - p.pos[a], vy = p.pos[c + 1] - p.pos[a + 1], vz = p.pos[c + 2] - p.pos[a + 2];
      area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
    for (let v = 1; v < p.pos.length / 3; v++) if (p.pos[v * 3 + 1] < p.pos[base * 3 + 1]) base = v;
    return { p, tris: p.idx.length / 3, area, base };
  });
  const have = parts.reduce((a, q) => a + q.tris, 0);
  if (have > budget) {
    // keep the pieces that show the most for their triangles, with some luck
    const order = parts.map((q) => ({ q, key: (q.area / q.tris) ** 0.5 * (0.35 + rnd()) })).sort((a, b) => b.key - a.key);
    let used = 0, kept = 0, all = 0;
    for (const q of parts) all += q.area;
    for (const { q } of order) {
      if (used + q.tris <= budget || !used) { used += q.tris; kept += q.area; q.keep = true; }
    }
    const grow = Math.min(1.6, Math.sqrt(all / Math.max(1e-9, kept)));
    for (const q of parts) {
      if (!q.keep) continue;
      const { p, base } = q, bx = p.pos[base * 3], by = p.pos[base * 3 + 1], bz = p.pos[base * 3 + 2];
      for (let v = 0; v < p.pos.length; v += 3) {
        p.pos[v] = bx + (p.pos[v] - bx) * grow;
        p.pos[v + 1] = by + (p.pos[v + 1] - by) * Math.min(grow, 1.15);
        p.pos[v + 2] = bz + (p.pos[v + 2] - bz) * grow;
      }
    }
    return merge(parts.filter((q) => q.keep).map((q) => q.p));
  }
  return merge(parts.map((q) => q.p));
}

function merge(list) {
  const size = (k) => list.reduce((a, g) => a + g[k].length, 0);
  const o = { pos: new Float32Array(size('pos')), nor: new Float32Array(size('nor')), uv: new Float32Array(size('uv')), idx: new Uint32Array(size('idx')) };
  let v = 0, i = 0;
  for (const g of list) {
    o.pos.set(g.pos, v * 3); o.nor.set(g.nor, v * 3); o.uv.set(g.uv, v * 2);
    for (let k = 0; k < g.idx.length; k++) o.idx[i + k] = g.idx[k] + v;
    v += g.pos.length / 3; i += g.idx.length;
  }
  return o;
}

/* ================================ pictures ================================ */
// colour and cut-out of an asset as one RGBA picture; `shade` recolours it on the way
async function picture(id, size, { dry = false, shade = null } = {}) {
  const dir = join(src, id, 'textures');
  const diff = dry ? join(src, id, 'dry.jpg') : join(dir, `${id}_diff_1k.jpg`);
  const rgb = await sharp(diff).resize(size, size, { fit: 'fill' }).removeAlpha().raw().toBuffer();
  let alpha = null;
  for (const f of ['alpha.png', 'alpha.jpg']) {
    if (await exists(join(src, id, f))) alpha = await sharp(join(src, id, f)).resize(size, size, { fit: 'fill' }).extractChannel(0).raw().toBuffer();
  }
  const data = Buffer.alloc(size * size * 4);
  for (let p = 0; p < size * size; p++) {
    let r = rgb[p * 3], g = rgb[p * 3 + 1], b = rgb[p * 3 + 2];
    if (shade) [r, g, b] = shade(r, g, b);
    data[p * 4] = r; data[p * 4 + 1] = g; data[p * 4 + 2] = b;
    data[p * 4 + 3] = alpha ? alpha[p] : 255;
  }
  if (alpha) bleed(data, size);
  return data;
}

// colour flows out of the leaves into the empty parts, or their edges would turn dark in the small copies
function bleed(data, size) {
  const levels = [{ data, size }];
  while (levels.at(-1).size > 1) {
    const { data: hi, size: s } = levels.at(-1), h = s >> 1, lo = Buffer.alloc(h * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < h; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        for (let k = 0; k < 4; k++) {
          const i = ((y * 2 + (k >> 1)) * s + x * 2 + (k & 1)) * 4, w = hi[i + 3] > 100 ? 1 : 0;
          r += hi[i] * w; g += hi[i + 1] * w; b += hi[i + 2] * w; a += w;
        }
        const o = (y * h + x) * 4;
        if (a) { lo[o] = r / a; lo[o + 1] = g / a; lo[o + 2] = b / a; lo[o + 3] = 255; }
      }
    }
    levels.push({ data: lo, size: h });
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const { data: hi, size: s } = levels[l], { data: lo, size: h } = levels[l + 1];
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const i = (y * s + x) * 4;
        if (hi[i + 3] > 100) continue;
        const o = (Math.min(h - 1, y >> 1) * h + Math.min(h - 1, x >> 1)) * 4;
        hi[i] = lo[o]; hi[i + 1] = lo[o + 1]; hi[i + 2] = lo[o + 2];
      }
    }
  }
}

// petals of another colour (leaves and stems, which are green, are left as they are)
const petal = (test, make) => (r, g, b) => (test(r, g, b) ? make(r, g, b) : [r, g, b]);
const orange = (r, g, b) => r > 110 && r > g * 1.18 && g > b * 1.1;
const SHADES = {
  red: petal(orange, (r, g, b) => [Math.min(255, r * 0.93), g * 0.16, b * 0.3 + g * 0.05]),
  white: petal(orange, (r, g) => { const l = Math.min(245, r * 0.62 + g * 0.55); return [l, l * 0.98, l * 0.9]; }),
  blue: petal((r, g, b) => r > 90 && r > g * 1.25 && b > g * 1.08, (r, g, b) => [r * 0.42 + g * 0.2, g * 0.55 + b * 0.15, Math.min(255, r * 1.02)]),
  sky: petal((r, g, b) => Math.min(r, g, b) > 125 && Math.max(r, g, b) - Math.min(r, g, b) < 45, (r, g, b) => [r * 0.45, g * 0.6, Math.min(255, b * 1.15)]),
  violet: petal((r, g, b) => Math.min(r, g, b) > 125 && Math.max(r, g, b) - Math.min(r, g, b) < 45, (r, g, b) => [r * 0.66, g * 0.42, Math.min(255, b * 1.05)]),
};

/* ================================ atlases ================================ */
// shelves of square cells, largest first
function pack(cells, width, height) {
  const sorted = [...cells].sort((a, b) => b.size - a.size);
  const free = [{ x: 0, y: 0, w: width, h: height }];
  const place = new Map();
  for (const c of sorted) {
    let i = free.findIndex((f) => f.w >= c.size && f.h >= c.size);
    if (i < 0) throw new Error(`atlas full at ${c.name}`);
    const f = free.splice(i, 1)[0];
    place.set(c.name, { x: f.x, y: f.y, size: c.size });
    if (f.w > c.size) free.unshift({ x: f.x + c.size, y: f.y, w: f.w - c.size, h: c.size });
    if (f.h > c.size) free.push({ x: f.x, y: f.y + c.size, w: f.w, h: f.h - c.size });
    free.sort((a, b) => a.y - b.y || a.x - b.x);
  }
  return place;
}

const GUTTER = 3;
// cell picture drawn a few pixels smaller than its cell, so that neighbours do not bleed into it
async function paint(cells, place, width, height, make, background) {
  const tiles = [];
  for (const c of cells) {
    const p = place.get(c.name), inner = p.size - GUTTER * 2;
    const data = await make(c, inner);
    const tile = await sharp(data, { raw: { width: inner, height: inner, channels: data.length / (inner * inner) } })
      .extend({ top: GUTTER, bottom: GUTTER, left: GUTTER, right: GUTTER, extendWith: 'copy' }).raw().toBuffer({ resolveWithObject: true });
    tiles.push({ input: tile.data, raw: { width: p.size, height: p.size, channels: tile.info.channels }, left: p.x, top: p.y });
  }
  // composite() would blend by alpha and lose the colour under the cut-out: copy the rows instead
  const channels = background.length, sheet = Buffer.alloc(width * height * channels);
  for (let i = 0; i < width * height; i++) sheet.set(background, i * channels);
  for (const t of tiles) {
    for (let y = 0; y < t.raw.height; y++) {
      for (let x = 0; x < t.raw.width; x++) {
        const from = (y * t.raw.width + x) * t.raw.channels, to = ((t.top + y) * width + t.left + x) * channels;
        for (let k = 0; k < channels; k++) sheet[to + k] = k < t.raw.channels ? t.input[from + k] : 255;
      }
    }
  }
  return sharp(sheet, { raw: { width, height, channels } });
}

// into its cell of an atlas (uv of the source picture, v downwards as glTF has it)
function remap(g, p, width, height) {
  const uv = new Float32Array(g.uv.length), inner = p.size - GUTTER * 2;
  for (let i = 0; i < g.uv.length; i += 2) {
    let u = g.uv[i], v = g.uv[i + 1];
    if (u < 0 || u > 1) u -= Math.floor(u);
    if (v < 0 || v > 1) v -= Math.floor(v);
    uv[i] = (p.x + GUTTER + u * inner) / width;
    uv[i + 1] = (p.y + GUTTER + v * inner) / height;
  }
  return { ...g, uv };
}

/* ================================ the plants ================================ */
const LEAF_W = 4096, LEAF_H = 3072;
// [cell name, size, asset, options]
const leafCells = [
  ['grass1', 1024, 'grass_medium_01'], ['grass1dry', 1024, 'grass_medium_01', { dry: true }],
  ['grass2', 1024, 'grass_medium_02'], ['grass2dry', 1024, 'grass_medium_02', { dry: true }],
  ['fern', 1024, 'fern_02'], ['shrub2', 1024, 'shrub_02'],
  ['weed', 512, 'weed_plant_02'], ['nettle', 512, 'nettle_plant'], ['dandelion', 512, 'dandelion_01'], ['celandine', 512, 'celandine_01'],
  ['periwinkle', 512, 'periwinkle_plant'], ['periblue', 512, 'periwinkle_plant', { shade: SHADES.blue }],
  ['gazania', 512, 'flower_gazania'], ['poppy', 512, 'flower_gazania', { shade: SHADES.red }],
  ['ursinia', 512, 'flower_ursinia'], ['daisy', 512, 'flower_ursinia', { shade: SHADES.white }],
  ['empodium', 512, 'flower_empodium'], ['helio', 512, 'flower_heliophila', { shade: SHADES.sky }],
  ['heliov', 512, 'flower_heliophila', { shade: SHADES.violet }], ['sorrel', 512, 'shrub_sorrel_01'],
  ['calathea', 512, 'calathea_orbifolia_01'], ['anthurium', 512, 'anthurium_botany_01'],
  ['shrub3', 512, 'shrub_03'], ['shrub4', 512, 'shrub_04'], ['rooibos', 512, 'wild_rooibos_bush'],
  ['othonna', 512, 'othonna_cerarioides'], ['searsia', 512, 'searsia_lucida'],
  ['succulent', 512, 'cheiridopsis_succulent'], ['iceplant', 512, 'crystalline_iceplant'],
].map(([name, size, id, opt]) => ({ name, size, id, ...opt }));
const leafPlace = pack(leafCells, LEAF_W, LEAF_H);

// The patches: a knot of real plants that is set down as one. `parts` are
// [cell, asset, plants to pick from, how many, scale min, scale max, how far from the middle (m)]
const G2 = (names, n, a, b, r, cell = 'grass2') => [cell, 'grass_medium_02', names.split('').map((c) => `grass_medium_02_${c}`), n, a, b, r];
const G1 = (names, n, a, b, r, cell = 'grass1') => [cell, 'grass_medium_01', names.split(' ').map((c) => `grass_medium_01_${c}`), n, a, b, r];
const P = (cell, id, names, n, a, b, r) => [cell, id, names.split(' ').map((c) => `${id}_${c}`), n, a, b, r];
const PATCHES = {
  // [variants, triangles near, triangles far, parts]
  turf: [3, 380, 80, [G1('small_a small_b mid_c', 11, 1, 1.45, 0.6), G1('large_a large_c', 2, 1, 1.35, 0.4), G1('tiny_a tiny_b tiny_c', 5, 1, 1.5, 0.6)]],
  tuft: [3, 760, 140, [G2('bcd', 7, 1.15, 1.75, 0.42), G1('mid_a mid_b mid_c', 4, 1.3, 1.9, 0.45), G1('small_a small_b', 4, 1.1, 1.5, 0.55)]],
  lush: [3, 900, 170, [G2('cde', 6, 1.3, 1.9, 0.42), G1('large_a large_b large_c', 4, 1.3, 1.9, 0.45), G1('mid_a mid_b', 3, 1.5, 1.9, 0.45)]],
  tall: [3, 660, 130, [G1('tall_a tall_b tall_c', 8, 1.6, 2.5, 0.32), G2('de', 3, 1.5, 2.0, 0.22), G1('mid_a mid_b', 3, 1.4, 1.7, 0.42)]],
  straw: [3, 660, 130, [G2('bcd', 7, 1.2, 1.9, 0.42, 'grass2dry'), G1('mid_a mid_b mid_c', 4, 1.3, 1.8, 0.45, 'grass1dry'), G1('tall_a tall_b tall_c', 3, 1.4, 2.1, 0.32, 'grass1dry')]],
  drytuft: [3, 540, 110, [G2('ab', 5, 1.2, 1.8, 0.22, 'grass2dry'), G1('tall_a tall_b tall_c', 5, 1.4, 2.3, 0.18, 'grass1dry')]],
  dryturf: [3, 340, 70, [G1('small_a small_b mid_c', 7, 0.9, 1.3, 0.55, 'grass1dry'), G1('tiny_a tiny_b tiny_c', 6, 1, 1.4, 0.6, 'grass1dry')]],
  weeds: [3, 620, 110, [P('weed', 'weed_plant_02', 'a b c d e', 5, 1.3, 2.0, 0.4), P('nettle', 'nettle_plant', 'medium_a medium_b tall_a', 3, 1.8, 2.8, 0.3), G1('mid_a small_a', 4, 1.3, 1.7, 0.4)]],
  nettles: [2, 750, 130, [P('nettle', 'nettle_plant', 'tall_a tall_b medium_a medium_b', 7, 2.4, 3.8, 0.35), G1('mid_a mid_b', 4, 1.4, 1.8, 0.4)]],
  yellow: [3, 780, 160, [P('celandine', 'celandine_01', 'a b c d', 4, 1.7, 2.4, 0.45), P('dandelion', 'dandelion_01', 'a b', 5, 1.8, 2.5, 0.45), G1('mid_a mid_c small_a', 3, 1.2, 1.6, 0.45)]],
  daisy: [3, 740, 160, [P('daisy', 'flower_ursinia', 'a b c d', 7, 1.6, 2.3, 0.45), G1('mid_a mid_c small_a', 4, 1.2, 1.7, 0.45)]],
  poppy: [3, 700, 160, [P('poppy', 'flower_gazania', 'b e f g h', 7, 1.6, 2.3, 0.45), G1('mid_a mid_b tall_a', 5, 1.3, 1.8, 0.45)]],
  orange: [2, 700, 160, [P('gazania', 'flower_gazania', 'a b c d e f', 7, 1.5, 2.2, 0.45), P('ursinia', 'flower_ursinia', 'a b c', 3, 1.5, 2.0, 0.45), G1('mid_a small_a', 4, 1.1, 1.4, 0.45, 'grass1dry')]],
  blue: [2, 700, 150, [P('periblue', 'periwinkle_plant', '01 02 03 04 05', 7, 1.1, 1.6, 0.45), G1('mid_a mid_c', 4, 1.3, 1.6, 0.45)]],
  pink: [2, 700, 150, [P('periwinkle', 'periwinkle_plant', '01 02 03 04 05', 7, 1.1, 1.6, 0.45), G1('mid_a mid_c', 4, 1.3, 1.6, 0.45)]],
  skyflower: [2, 720, 150, [P('helio', 'flower_heliophila', 'small medium', 4, 1.2, 1.7, 0.42), G1('mid_a mid_c small_b', 4, 1.3, 1.6, 0.45)]],
  lavender: [2, 720, 150, [P('heliov', 'flower_heliophila', 'small medium', 4, 1.3, 1.9, 0.4), G1('mid_a mid_c small_b', 4, 1.3, 1.6, 0.45)]],
  star: [2, 650, 140, [P('empodium', 'flower_empodium', 'a b c d e', 9, 1.2, 1.8, 0.45), G1('small_a small_b mid_c', 5, 1.1, 1.4, 0.45)]],
  clover: [2, 500, 100, [P('sorrel', 'shrub_sorrel_01', 'a b c d e f', 18, 2.2, 3.4, 0.5), G1('small_a tiny_a mid_c', 5, 1, 1.4, 0.5)]],
  fern: [3, 760, 160, [P('fern', 'fern_02', 'a b c d', 3, 0.9, 1.5, 0.35)]],
  broadleaf: [3, 1100, 220, [P('calathea', 'calathea_orbifolia_01', 'a b c d', 3, 1.3, 2.1, 0.4), P('anthurium', 'anthurium_botany_01', 'a b c', 2, 1.1, 1.7, 0.4), P('fern', 'fern_02', 'a c', 1, 1.1, 1.5, 0.3)]],
  bush: [4, 1600, 360, [P('shrub2', 'shrub_02', 'a b c d', 1, 0.75, 0.95, 0)]],
  shrublet: [3, 820, 180, [P('shrub3', 'shrub_03', 'a b c d', 7, 1.5, 2.4, 0.3), G1('mid_a mid_c', 3, 1.2, 1.5, 0.35)]],
  lowbush: [2, 900, 190, [['shrub4', 'shrub_04', ['shrub_04'], 4, 1.2, 1.8, 0.28], G1('mid_a mid_c', 3, 1.2, 1.5, 0.35)]],
  heather: [3, 640, 130, [P('rooibos', 'wild_rooibos_bush', 'd e', 4, 0.55, 0.9, 0.38), G1('small_a mid_c', 3, 1, 1.4, 0.45)]],
  rooibos: [3, 1100, 240, [P('rooibos', 'wild_rooibos_bush', 'a b c d', 1, 1.1, 1.5, 0), P('rooibos', 'wild_rooibos_bush', 'c d e', 2, 0.8, 1.1, 0.4)]],
  scrub: [3, 1300, 260, [P('othonna', 'othonna_cerarioides', 'd e f g', 2, 0.7, 1.0, 0.35), P('searsia', 'searsia_lucida', 'f g', 1, 0.9, 1.2, 0.1)]],
  succulent: [2, 800, 140, [P('succulent', 'cheiridopsis_succulent', 'b c d e f', 3, 1.0, 1.6, 0.4), P('iceplant', 'crystalline_iceplant', 'a b c d', 3, 1.1, 1.6, 0.5)]],
};

const WIDE = { grass_medium_01: 3.3, grass_medium_02: 3, fern_02: 1, calathea_orbifolia_01: 1, anthurium_botany_01: 1, shrub_02: 1, wild_rooibos_bush: 2 };

async function patches() {
  const meshes = [], info = {};
  let seed = 1;
  for (const [kind, [variants, near, far, parts]] of Object.entries(PATCHES)) {
    info[kind] = { variants: [] };
    for (let v = 0; v < variants; v++) {
      const rnd = rand(seed++), placed = [];
      for (const [cell, id, names, n, a, b, reach] of parts) {
        const first = Math.floor(rnd() * names.length);
        for (let i = 0; i < n; i++) {
          const turn = rnd() * 6.283, r = reach * Math.sqrt((i + 0.35 + rnd() * 0.3) / n), round = i * 2.39996 + rnd();
          placed.push({
            cell, id, name: names[(first + i + v) % names.length], x: Math.cos(round) * r, z: Math.sin(round) * r,
            turn, scale: a + (b - a) * rnd(),
          });
        }
      }
      const lods = [];
      for (const [lod, budget] of [near, far].entries()) {
        // the share of the budget each plant gets follows how much of it there is
        const raws = [];
        for (const q of placed) raws.push(await variant(q.id, q.name));
        const weight = placed.map((q, i) => Math.sqrt(raws[i].idx.length) * q.scale);
        const total = weight.reduce((x, y) => x + y, 0);
        const list = placed.map((q, i) => {
          // grasses, stems and needle twigs are broadened; leaves and petals keep their shape
          const wide = WIDE[q.id] ?? 1.5;
          const g = thinPlant(raws[i], Math.max(8, (budget * weight[i]) / total), seed * 31 + i + lod * 977, lod ? wide * 1.7 : wide);
          const c = Math.cos(q.turn) * q.scale, s = Math.sin(q.turn) * q.scale;
          const pos = new Float32Array(g.pos.length), nor = new Float32Array(g.nor.length);
          for (let k = 0; k < g.pos.length; k += 3) {
            pos[k] = g.pos[k] * c + g.pos[k + 2] * s + q.x;
            pos[k + 1] = g.pos[k + 1] * q.scale;
            pos[k + 2] = g.pos[k + 2] * c - g.pos[k] * s + q.z;
            nor[k] = (g.nor[k] * c + g.nor[k + 2] * s) / q.scale;
            nor[k + 1] = g.nor[k + 1];
            nor[k + 2] = (g.nor[k + 2] * c - g.nor[k] * s) / q.scale;
          }
          return remap({ ...g, pos, nor }, leafPlace.get(q.cell), LEAF_W, LEAF_H);
        });
        lods.push(merge(list));
      }
      let top = 0, reach = 0;
      for (let k = 0; k < lods[0].pos.length; k += 3) {
        top = Math.max(top, lods[0].pos[k + 1]);
        reach = Math.max(reach, Math.hypot(lods[0].pos[k], lods[0].pos[k + 2]));
      }
      lods.forEach((g, lod) => meshes.push({ name: `${kind}~${v}~${lod}`, g }));
      info[kind].variants.push({ h: +top.toFixed(3), r: +reach.toFixed(3), tris: lods.map((g) => g.idx.length / 3) });
    }
    console.log(kind, info[kind].variants.map((q) => `${q.tris.join('/')} h${q.h} r${q.r}`).join(', '));
  }
  return { meshes, info };
}

/* ================================ stone and wood ================================ */
const SOLID_W = 4096, SOLID_H = 3072;
const solidCells = [
  ['boulder', 1024, 'boulder_01'], ['moss1', 1024, 'rock_moss_set_01'], ['moss2', 1024, 'rock_moss_set_02'],
  ['nama2', 1024, 'namaqualand_boulder_02'], ['nama4', 1024, 'namaqualand_boulder_04'], ['face1', 1024, 'rock_face_01'],
  ['face2', 1024, 'rock_face_02'], ['cliff', 1024, 'namaqualand_cliff_01'],
  ['rock7', 512, 'rock_07'], ['rock9', 512, 'rock_09'], ['stone', 512, 'stone_01'], ['rocks', 512, 'namaqualand_rocks_01'],
  ['stones', 512, 'namaqualand_stones_01'], ['stump1', 512, 'tree_stump_01'], ['stump2', 512, 'tree_stump_02'],
  ['log1', 512, 'dead_tree_trunk'], ['log2', 512, 'dead_tree_trunk_02'], ['twigs', 512, 'dry_branches_medium_01'],
  ['root', 512, 'single_root'], ['snag', 512, 'dead_quiver_branch_01'],
  ['nama3', 512, 'namaqualand_boulder_03'], ['nama5', 512, 'namaqualand_boulder_05'],
].map(([name, size, id]) => ({ name, size, id }));
const solidPlace = pack(solidCells, SOLID_W, SOLID_H);

// kind: [triangles near, triangles far, [cell, plant...], size the model is brought to (m, widest), 0 = as scanned]
const set = (cell, id, names) => names.map((n) => [cell, id, n]);
const SOLIDS = {
  // mossy stones of cool wet country
  mossrock: [2000, 220, [...set('moss1', 'rock_moss_set_01', ['rock01', 'rock03', 'rock04', 'rock05'].map((n) => `rock_moss_set_01_${n}`)),
    ...set('moss2', 'rock_moss_set_02', ['rock08', 'rock10', 'rock12'].map((n) => `rock_moss_set_02_${n}`))], 1.6],
  boulder: [2200, 260, [['boulder', 'boulder_01', 'boulder_01'], ['nama5', 'namaqualand_boulder_05', 'namaqualand_boulder_05']], 1.8],
  dryrock: [2200, 260, [['nama2', 'namaqualand_boulder_02', 'boulder_02'], ['nama4', 'namaqualand_boulder_04', 'boulder_04'],
    ['nama3', 'namaqualand_boulder_03', 'boulder_03'], ['nama5', 'namaqualand_boulder_05', 'namaqualand_boulder_05']], 2],
  cliff: [3600, 700, [['face1', 'rock_face_01', 'rock_face_01'], ['face2', 'rock_face_02', 'rock_face_02']], 5],
  drycliff: [3600, 700, [['cliff', 'namaqualand_cliff_01', 'drone_rock_01']], 7],
  stone: [200, 40, [['rock7', 'rock_07', 'rock_07'], ['rock9', 'rock_09', 'rock_09'], ['stone', 'stone_01', 'stone_01']], 0.3],
  drystone: [240, 40, [...set('rocks', 'namaqualand_rocks_01', ['a', 'b', 'c', 'd'].map((n) => `namaqualand_rocks_02_${n}`)),
    ...set('stones', 'namaqualand_stones_01', ['b', 'c', 'e'].map((n) => `namaqualand_stones_01_${n}`))], 0.3],
  stump: [1400, 220, [['stump1', 'tree_stump_01', 'tree_stump_01'], ['stump2', 'tree_stump_02', 'tree_stump_02']], 1.1],
  log: [1200, 200, [['log1', 'dead_tree_trunk', 'dead_tree_trunk'], ['log2', 'dead_tree_trunk_02', 'dead_tree_trunk_02']], 2.8],
  twigs: [500, 90, [...set('twigs', 'dry_branches_medium_01', ['a', 'b', 'c'].map((n) => `dry_branches_medium_01_${n}`)), ['root', 'single_root', 'single_root']], 1.1],
  snag: [700, 120, [['snag', 'dead_quiver_branch_01', 'dead_quiver_branch_01']], 0.9],
};

async function solids() {
  const meshes = [], info = {};
  for (const [kind, [near, far, list, size]] of Object.entries(SOLIDS)) {
    info[kind] = { variants: [] };
    for (const [v, [cell, id, name]] of list.entries()) {
      let g = await variant(id, name);
      // to the size of its kind, the longer way lying along x
      let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
      for (let k = 0; k < g.pos.length; k++) { min[k % 3] = Math.min(min[k % 3], g.pos[k]); max[k % 3] = Math.max(max[k % 3], g.pos[k]); }
      const scale = size / Math.max(max[0] - min[0], max[2] - min[2], max[1] - min[1]);
      const pos = Float32Array.from(g.pos, (x, k) => (k % 3 === 1 ? x * scale : (x - (min[k % 3] + max[k % 3]) / 2) * scale));
      g = { ...g, pos };
      const lods = [near, far].map((tris, lod) => remap(reduceMesh(g, tris, {
        error: lod ? 0.2 : 0.05, flags: lod ? ['Permissive', 'Prune'] : ['Permissive'],
      }), solidPlace.get(cell), SOLID_W, SOLID_H));
      lods.forEach((q, lod) => meshes.push({ name: `${kind}~${v}~${lod}`, g: q }));
      let top = 0, reach = 0;
      for (let k = 0; k < lods[0].pos.length; k += 3) {
        top = Math.max(top, lods[0].pos[k + 1]);
        reach = Math.max(reach, Math.hypot(lods[0].pos[k], lods[0].pos[k + 2]));
      }
      info[kind].variants.push({ h: +top.toFixed(3), r: +reach.toFixed(3), tris: lods.map((q) => q.idx.length / 3) });
    }
    console.log(kind, info[kind].variants.map((q) => `${q.tris.join('/')} h${q.h} r${q.r}`).join(', '));
  }
  return { meshes, info };
}

/* ================================ what colour they are ================================ */
// the average linear albedo of each kind, weighted by the area of its triangles where they are not cut out
async function tones(meshes, info, sheet) {
  const { data, info: size } = await sharp(sheet).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const sums = {};
  for (const { name, g } of meshes) {
    const [kind, , lod] = name.split('~');
    if (lod !== '0') continue;
    const sum = (sums[kind] ||= [0, 0, 0, 0]);
    for (let t = 0; t < g.idx.length; t += 3) {
      const [a, b, c] = [g.idx[t], g.idx[t + 1], g.idx[t + 2]];
      const P = (i, k) => g.pos[i * 3 + k];
      const ux = P(b, 0) - P(a, 0), uy = P(b, 1) - P(a, 1), uz = P(b, 2) - P(a, 2), vx = P(c, 0) - P(a, 0), vy = P(c, 1) - P(a, 1), vz = P(c, 2) - P(a, 2);
      const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      for (const [wa, wb] of [[0.33, 0.33], [0.6, 0.2], [0.2, 0.6], [0.2, 0.2]]) {
        const u = g.uv[a * 2] * wa + g.uv[b * 2] * wb + g.uv[c * 2] * (1 - wa - wb), v = g.uv[a * 2 + 1] * wa + g.uv[b * 2 + 1] * wb + g.uv[c * 2 + 1] * (1 - wa - wb);
        const i = (Math.min(size.height - 1, Math.floor(v * size.height)) * size.width + Math.min(size.width - 1, Math.floor(u * size.width))) * 4;
        if (data[i + 3] < 128) continue;
        for (let k = 0; k < 3; k++) sum[k] += lin(data[i + k]) * area;
        sum[3] += area;
      }
    }
  }
  for (const [kind, s] of Object.entries(sums)) info[kind].tone = [0, 1, 2].map((k) => +(s[k] / Math.max(1e-9, s[3])).toFixed(4));
}

/* ================================ writing ================================ */
async function writeGlb(file, meshes) {
  const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
  const acc = (type, array, normalized = false) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(array).setNormalized(normalized);
  for (const { name, g } of meshes) {
    const n = g.pos.length / 3;
    if (n > 65535) throw new Error(`${name} too large`);
    const nor = new Int8Array(n * 3), uv = new Uint16Array(n * 2);
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]) || 1;
      for (let k = 0; k < 3; k++) nor[i * 3 + k] = Math.round((g.nor[i * 3 + k] / l) * 127);
    }
    for (let i = 0; i < n * 2; i++) uv[i] = Math.round(Math.min(1, Math.max(0, g.uv[i])) * 65535);
    const prim = doc.createPrimitive().setIndices(acc('SCALAR', Uint16Array.from(g.idx)))
      .setAttribute('POSITION', acc('VEC3', g.pos)).setAttribute('NORMAL', acc('VEC3', nor, true)).setAttribute('TEXCOORD_0', acc('VEC2', uv, true));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  }
  doc.createExtension((await import('@gltf-transform/extensions')).KHRMeshQuantization).setRequired(true);
  const io = new NodeIO().registerExtensions([(await import('@gltf-transform/extensions')).KHRMeshQuantization]);
  const glb = await io.writeBinary(doc);
  await writeFile(file, glb);
  return glb.length;
}

const plants = await patches();
const rocks = await solids();

const leaf = await paint(leafCells, leafPlace, LEAF_W, LEAF_H, (c, inner) => picture(c.id, inner, c), [40, 50, 20, 0]);
await leaf.webp({ quality: 82, alphaQuality: 88, effort: 5, exact: true }).toFile(`${out}leaf.webp`);
const solid = await paint(solidCells, solidPlace, SOLID_W, SOLID_H, (c, inner) => sharp(join(src, c.id, 'textures', `${c.id}_diff_1k.jpg`))
  .resize(inner, inner).removeAlpha().raw().toBuffer(), [120, 110, 95]);
await solid.webp({ quality: 80, effort: 5 }).toFile(`${out}solid.webp`);
const bumps = await paint(solidCells, solidPlace, SOLID_W, SOLID_H, (c, inner) => sharp(join(src, c.id, 'textures', `${c.id}_nor_gl_1k.jpg`))
  .resize(inner, inner).removeAlpha().raw().toBuffer(), [128, 128, 255]);
await sharp(await bumps.png({ compressionLevel: 1 }).toBuffer()).resize(SOLID_W / 2, SOLID_H / 2).webp({ quality: 82, effort: 5 }).toFile(`${out}solid_n.webp`);

await tones(plants.meshes, plants.info, `${out}leaf.webp`);
await tones(rocks.meshes, rocks.info, `${out}solid.webp`);
for (const [kind, q] of Object.entries({ ...plants.info, ...rocks.info })) console.log('tone', kind, q.tone.join(' '));
const a = await writeGlb(`${out}plants.glb`, plants.meshes);
const b = await writeGlb(`${out}solids.glb`, rocks.meshes);
await writeFile(`${out}scans.json`, JSON.stringify({ leaf: [LEAF_W, LEAF_H], plants: plants.info, solids: rocks.info }));
for (const f of ['leaf.webp', 'solid.webp', 'solid_n.webp']) console.log(f, `${((await stat(out + f)).size / 1024).toFixed(0)} KB`);
console.log(`plants.glb ${(a / 1024).toFixed(0)} KB, solids.glb ${(b / 1024).toFixed(0)} KB`);
