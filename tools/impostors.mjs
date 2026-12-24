import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, normalize } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url).pathname;
const js = (await build({ entryPoints: [`${root}tools/impostor-page.js`], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;

const server = createServer(async (req, res) => {
  if (req.url === '/') return res.end(`<!DOCTYPE html><script src="/page.js"></script>`);
  if (req.url === '/page.js') return res.end(js);
  const rel = normalize(decodeURIComponent(req.url)).replace(/^\/+/, '');
  try { res.end(await readFile(join(root, '.cache', rel))); }
  catch { res.statusCode = 404; res.end(); }
}).listen(0, '127.0.0.1');

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await mkdir(`${root}assets/trees`, { recursive: true });
const aspects = {};
for (const [name, id, node, slot] of [
  ['fir_a', 'fir_sapling_medium', 'fir_sapling_medium_a_LOD0', 'twigs'],
  ['fir_b', 'fir_sapling_medium', 'fir_sapling_medium_b_LOD0', 'twigs'],
  ['fir_c', 'fir_sapling_medium', 'fir_sapling_medium_c_LOD0', 'twigs'],
  ['broad', 'tree_small_02', null, 'leaves'],
]) {
  const { views, aspect } = await page.evaluate(([i, n, s]) => window.shoot(i, n, s), [id, node, slot]);
  aspects[name] = +aspect.toFixed(3);
  for (const [k, url] of views.entries()) {
    await writeFile(`${root}assets/trees/${name}_${k}.webp`, Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log(name, aspect.toFixed(2));
}
await writeFile(`${root}assets/trees/aspects.json`, JSON.stringify(aspects));
await browser.close();
server.close();
