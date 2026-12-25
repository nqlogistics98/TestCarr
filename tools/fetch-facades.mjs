// Downloads the CC0 wall and roof scans (polyhaven.com) used by src/facades.js into .cache/facade/
// (raw images only, never executed). Behind a proxy run with NODE_USE_ENV_PROXY=1.
import { mkdir, writeFile, stat } from 'node:fs/promises';

const OUT = new URL('../.cache/facade/', import.meta.url).pathname;
const UA = { 'User-Agent': 'chill-drive-game/1.0' };

// layer shipped: [polyhaven id]
export const SCANS = {
  plaster: 'white_plaster_02', peel: 'worn_plaster_wall', brick: 'red_brick_03', stone: 'sandstone_blocks_05',
  rubble: 'rustic_stone_wall', wood: 'weathered_planks', tile: 'clay_roof_tiles_02', darktile: 'ceramic_roof_01',
  thatch: 'reed_roof_03', metal: 'worn_corrugated_iron', concrete: 'concrete_wall_006', marble: 'marble_01',
  rock: 'marble_cliff_02', paint: 'painted_plaster_wall',
};

async function get(url) {
  if (new URL(url).host !== 'dl.polyhaven.org') throw new Error(`unexpected host ${url}`);
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}
const api = async (path) => {
  const res = await fetch(`https://api.polyhaven.com/${path}`, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return res.json();
};

await mkdir(OUT, { recursive: true });
const sizes = {};
await Promise.all(Object.entries(SCANS).map(async ([name, id]) => {
  const [files, info] = await Promise.all([api(`files/${id}`), api(`info/${id}`)]);
  sizes[name] = (info.dimensions?.[0] || 2000) / 1000;
  for (const [key, suffix] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['Rough', 'rough']]) {
    const file = files[key]?.['1k']?.jpg;
    if (!file) throw new Error(`${id} has no ${key}`);
    const path = `${OUT}${name}_${suffix}.jpg`;
    if (await stat(path).catch(() => null)) continue;
    await writeFile(path, await get(file.url));
  }
}));
await writeFile(`${OUT}sizes.json`, JSON.stringify(sizes, null, 2));
console.log(sizes);
