// Downloads the CC0 "pure sky" HDRIs listed below from polyhaven.com into .cache/skies/ (raw data only).
//   NODE_USE_ENV_PROXY=1 node tools/fetch-skies.mjs && node tools/process-skies.mjs
// Per sky: the full-size tonemapped JPG (what gets shown) and the 1k HDR (only read to find the sun or moon).
import { mkdir, writeFile, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { SKIES } from './sky-list.mjs';

const OUT = new URL('../.cache/skies/', import.meta.url).pathname;
const UA = { 'User-Agent': 'chill-drive-game/1.0' };

await mkdir(OUT, { recursive: true });

async function get(url, path) {
  if (new URL(url).host !== 'dl.polyhaven.org') throw new Error(`unexpected host ${url}`);
  if (await stat(path).catch(() => null)) return 0;
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(`${path}.part`, buf);
  await rename(`${path}.part`, path);
  return buf.length;
}

const jobs = Object.entries(SKIES);
let next = 0, bytes = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < jobs.length) {
    const [name, { id }] = jobs[next++];
    if (!/^[A-Za-z0-9_]+$/.test(name) || !/^[a-z0-9_]+$/.test(id)) throw new Error(`bad sky ${name} ${id}`);
    const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA });
    if (!res.ok) throw new Error(`${res.status} ${id}`);
    const files = await res.json();
    bytes += await get(files.tonemapped.url, join(OUT, `${name}.jpg`));
    bytes += await get(files.hdri['1k'].hdr.url, join(OUT, `${name}.hdr`));
    console.log('got', name, id);
  }
}));
console.log(`${(bytes / 1e6).toFixed(0)} MB downloaded`);
