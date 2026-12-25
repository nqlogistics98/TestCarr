// Downloads the CC0 ground scans (polyhaven.com, ambientcg.com) and the plant models that the ground
// cover cards are baked from into .cache/ground/ (raw data only, never executed). Behind a proxy run with
// NODE_USE_ENV_PROXY=1. Then: node tools/process-ground.mjs && node tools/bake-ground-cover.mjs
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import { PH_TEXTURES, ACG_TEXTURES, PLANTS } from './fetch-ground.list.mjs';

const OUT = new URL('../.cache/ground/', import.meta.url).pathname;
const UA = { 'User-Agent': 'chill-drive-game/1.0' };

const jobs = [];
const json = async (url) => {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};
function add(url, rel, host) {
  const safe = normalize(rel);
  if (safe.startsWith('..') || safe.startsWith('/')) throw new Error(`bad path ${rel}`);
  const h = new URL(url).host;
  if (h !== host) throw new Error(`unexpected host ${url}`);
  jobs.push({ url, path: join(OUT, safe) });
}

await Promise.all([
  ...Object.entries(PH_TEXTURES).map(async ([id, name]) => {
    const d = await json(`https://api.polyhaven.com/files/${id}`);
    for (const [key, out] of [['Diffuse', 'color'], ['nor_gl', 'normal'], ['Rough', 'rough'], ['Displacement', 'height']]) {
      const f = d[key]?.['1k']?.jpg || d[key]?.['1k']?.png;
      if (f) add(f.url, `tex/${name}/${out}.${f.url.endsWith('.png') ? 'png' : 'jpg'}`, 'dl.polyhaven.org');
      else console.log(`${id}: no ${key}`);
    }
  }),
  ...PLANTS.map(async (id) => {
    const files = await json(`https://api.polyhaven.com/files/${id}`);
    const g = files.gltf['1k'].gltf;
    add(g.url, `models/${id}/${id}.gltf`, 'dl.polyhaven.org');
    for (const [rel, f] of Object.entries(g.include)) add(f.url, `models/${id}/${rel}`, 'dl.polyhaven.org');
    const alpha = files.Alpha?.['1k']?.png;
    if (alpha) add(alpha.url, `models/${id}/alpha.png`, 'dl.polyhaven.org');
  }),
]);
for (const id of Object.keys(ACG_TEXTURES)) {
  jobs.push({ url: `https://ambientcg.com/get?file=${id}_1K-JPG.zip`, path: join(OUT, `acg/${id}.zip`), redirect: true });
}

let next = 0, bytes = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < jobs.length) {
    const { url, path } = jobs[next++];
    if (await stat(path).catch(() => null)) continue;
    const res = await fetch(url, { headers: UA, redirect: 'follow' });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    bytes += buf.length;
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, buf);
  }
}));
console.log(`fetched ${(bytes / 1e6).toFixed(1)} MB into ${OUT}`);
