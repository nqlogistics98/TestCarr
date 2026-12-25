// Builds the foliage assets: downloads the photographed leaves, twigs and bark from polyhaven.com
// (CC0) into .cache/veg/, renders the card atlas in headless Chromium (tools/impostor-page.js) and
// writes assets/foliage/. Run with NODE_USE_ENV_PROXY=1 behind a proxy. `--preview out.png` also
// saves the atlas over a grey background.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { prune, weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url).pathname;
const raw = join(root, '.cache/veg/tex');
const out = join(root, 'assets/foliage');
const UA = { 'User-Agent': 'chill-drive-game/1.0' };

/* ---------- downloads ---------- */
async function get(url, file) {
  if (await stat(file).catch(() => null)) return;
  if (new URL(url).host !== 'dl.polyhaven.org') throw new Error(`unexpected host ${url}`);
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
}
const LEAVES = {
  island_tree_02: ['leaves_diff', 'leaves_alpha'], jacaranda_tree: ['leaves_diff', 'leaves_alpha'],
  fir_tree_01: ['twig_diff', 'twig_alpha'], searsia_lucida: ['Diffuse', 'Alpha'],
};
const BARKS = { broad: 'bark_brown_02', sakura: 'sakura_bark', pine: 'pine_bark' };
const have = async (file) => !!(await stat(file).catch(() => null));
const api = async (id) => (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA })).json();
for (const [id, keys] of Object.entries(LEAVES)) {
  if (await have(join(raw, `${id}_diff.png`)) && await have(join(raw, `${id}_alpha.png`))) continue;
  const d = await api(id);
  for (const [k, kind] of [[keys[0], 'diff'], [keys[1], 'alpha']]) await get(d[k]['1k'].png.url, join(raw, `${id}_${kind}.png`));
}
for (const id of Object.values(BARKS)) {
  if (await have(join(raw, `${id}_diff.jpg`)) && await have(join(raw, `${id}_nor.jpg`))) continue;
  const d = await api(id);
  await get(d.Diffuse['1k'].jpg.url, join(raw, `${id}_diff.jpg`));
  await get(d.nor_gl['1k'].jpg.url, join(raw, `${id}_nor.jpg`));
}

// scanned leaf sets (ambientCG, CC0): each zip goes into an empty folder of its own and only the two
// images named here are taken out of it
const SETS = ['LeafSet004', 'LeafSet010', 'LeafSet013', 'LeafSet022', 'LeafSet024', 'LeafSet027', 'LeafSet028'];
for (const id of SETS) {
  const dir = join(root, '.cache/veg/acg', id);
  if (await have(join(dir, 'color.jpg')) && await have(join(dir, 'opacity.jpg'))) continue;
  const res = await fetch(`https://ambientcg.com/get?file=${id}_1K-JPG.zip`, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${id}`);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'src.zip'), Buffer.from(await res.arrayBuffer()));
  for (const [kind, name] of [['Color', 'color.jpg'], ['Opacity', 'opacity.jpg']]) {
    const data = execFileSync('unzip', ['-p', join(dir, 'src.zip'), `${id}_1K-JPG_${kind}.jpg`], { maxBuffer: 64 << 20 });
    await writeFile(join(dir, name), data);
  }
}

await mkdir(out, { recursive: true });
for (const [name, id] of Object.entries(BARKS)) {
  for (const map of ['diff', 'nor']) {
    await sharp(join(raw, `${id}_${map}.jpg`)).resize(512, 512).jpeg({ quality: 78, mozjpeg: true })
      .toFile(join(out, `bark_${name}_${map}.jpg`));
  }
}

/* ---------- a light copy of the boulder for rocks far from the road ---------- */
await MeshoptSimplifier.ready;
const io = new NodeIO();
const boulder = await io.read(join(root, 'assets/models/boulder_01.glb'));
for (const prim of boulder.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) prim.setMaterial(null);
await boulder.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.14, error: 1 }), prune());
await writeFile(join(out, 'boulder_low.glb'), await io.writeBinary(boulder));

/* ---------- card atlas ---------- */
const WIDE = 4096, HIGH = 2560;
// name: [x, y, width, height]
const CELLS = {
  fir_a: [0, 0, 512, 512], fir_b: [512, 0, 512, 512], fir_tip: [1024, 0, 512, 512], pine: [1536, 0, 512, 512],
  broad_a: [0, 512, 512, 512], broad_b: [512, 512, 512, 512], airy: [1024, 512, 512, 512], olive: [1536, 512, 512, 512],
  // cherry blossom keeps to the box x < 1024, 1024 <= y < 1536: the leaf shader knows it by that
  cherry_a: [0, 1024, 256, 512], cherry_b: [256, 1024, 256, 512], cherry_c: [512, 1024, 256, 512],
  cherry_t: [768, 1024, 256, 256], cherry_u: [768, 1280, 256, 256], cypress: [1024, 1024, 256, 512], bush: [1536, 1024, 512, 512],
  grass_a: [1280, 1024, 256, 256], grass_b: [1280, 1280, 256, 256],
  palm: [0, 1536, 1024, 256], palm_dead: [0, 1792, 1024, 256],
  lupine: [1024, 1536, 256, 512], poppy: [1280, 1536, 256, 512], daisy: [1536, 1536, 256, 512], yellow: [1792, 1536, 256, 512],
  // right-hand page: autumn, garden and tropical trees, crops and dry grass
  maple_red: [2048, 0, 512, 512], maple_gold: [2560, 0, 512, 512], plane: [3072, 0, 512, 512], ginkgo: [3584, 0, 512, 512],
  ginkgo_b: [2048, 512, 512, 512], flame: [2560, 512, 512, 512], osman: [3072, 512, 512, 512], bamboo: [3584, 512, 512, 512],
  acacia: [2048, 1024, 512, 512], lemon: [2560, 1024, 512, 512], frangi: [3072, 1024, 512, 512], bract: [3584, 1024, 512, 512],
  birch: [2048, 1536, 512, 512], pipal: [2560, 1536, 512, 512], willow: [3072, 1536, 256, 512], banana: [3328, 1536, 256, 512],
  rice: [3584, 1536, 256, 512], tussock: [3840, 1536, 256, 512],
  // bottom row: field crops, heather and jacaranda
  sunflower: [0, 2048, 256, 512], sunflower_b: [256, 2048, 256, 512], wheat: [512, 2048, 256, 512], tulip_head: [768, 2048, 256, 512],
  tulip_leaf: [1024, 2048, 256, 512], tulip_top: [1280, 2048, 512, 512], lavender: [1792, 2048, 512, 512], heather: [2304, 2048, 512, 512],
  jacaranda: [2816, 2048, 512, 512],
};

const js = (await build({ entryPoints: [join(root, 'tools/impostor-page.js')], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const server = createServer(async (req, res) => {
  if (req.url === '/') return res.end('<!DOCTYPE html><script src="/page.js"></script>');
  if (req.url === '/page.js') return res.end(js);
  const rel = normalize(decodeURIComponent(req.url)).replace(/^\/+/, '');
  try { res.end(await readFile(join(root, '.cache', rel))); }
  catch { res.statusCode = 404; res.end(); }
}).listen(0, '127.0.0.1');

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.setDefaultTimeout(300000);
page.on('pageerror', (e) => console.error(e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.evaluate(() => window.prepare());

const layers = [];
for (const [name, [x, y, w, h]] of Object.entries(CELLS)) {
  const url = await page.evaluate(([n, a, b]) => window.shoot(n, a, b), [name, w, h]);
  // clear a margin so neighbouring cells never bleed into each other in the small mip levels
  const m = 4;
  const inner = await sharp(Buffer.from(url.split(',')[1], 'base64')).extract({ left: m, top: m, width: w - 2 * m, height: h - 2 * m }).png().toBuffer();
  layers.push({ input: inner, left: x + m, top: y + m });
  console.log(name);
}
await browser.close();
server.close();

const sheet = await sharp({ create: { width: WIDE, height: HIGH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(layers).png().toBuffer();
await sharp(sheet).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(join(out, 'cards.webp'));
await writeFile(join(out, 'atlas.json'), JSON.stringify({ width: WIDE, height: HIGH, cells: CELLS }));
console.log('cards.webp', ((await stat(join(out, 'cards.webp'))).size / 1024).toFixed(0), 'KB');
const preview = process.argv.indexOf('--preview');
if (preview > 0) await sharp(sheet).flatten({ background: '#9fb4c8' }).png().toFile(process.argv[preview + 1]);
