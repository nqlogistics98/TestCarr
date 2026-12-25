// Downloads the CC0 roadside models and surface scans from polyhaven.com into .cache/props/
// (raw data only, never executed). Behind a proxy run with NODE_USE_ENV_PROXY=1.
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';

const OUT = new URL('../.cache/props/', import.meta.url).pathname;
const UA = { 'User-Agent': 'chill-drive-game/1.0' };

export const MODELS = [
  'fire_hydrant', 'metal_trash_can', 'utility_box_01', 'utility_box_02', 'water_manhole_cover',
  'planter_box_01', 'street_lamp_01', 'wooden_picnic_table', 'barrel_03', 'wooden_crate_02', 'plastic_crate_02',
  'cardboard_box_01', 'trashbag', 'exterior_aircon_unit', 'lifebuoy', 'planter_pot_clay', 'modular_electricity_poles',
];
// id on polyhaven: [maps wanted]
export const TEXTURES = {
  brick_wall_09: ['nor_gl'], painted_plaster_wall: ['nor_gl'], concrete_wall_003: ['nor_gl'],
  sandstone_blocks_05: ['Diffuse', 'nor_gl'], rustic_stone_wall: ['Diffuse', 'nor_gl'],
  japanese_stone_wall: ['Diffuse', 'nor_gl'], clay_roof_tiles_02: ['Diffuse', 'nor_gl'],
  roof_slates_02: ['Diffuse', 'nor_gl'], grey_roof_tiles: ['Diffuse', 'nor_gl'],
  weathered_brown_planks: ['Diffuse', 'nor_gl'], corrugated_iron_02: ['Diffuse', 'nor_gl'],
  concrete_pavement_02: ['Diffuse', 'nor_gl'], concrete_pavers_02: ['Diffuse', 'nor_gl'],
  interlocking_concrete_pavers: ['Diffuse', 'nor_gl'],
};

const jobs = [];
const api = async (id) => {
  const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${id}`);
  return res.json();
};
function add(url, rel) {
  const safe = normalize(rel);
  if (safe.startsWith('..') || safe.startsWith('/')) throw new Error(`bad path ${rel}`);
  if (new URL(url).host !== 'dl.polyhaven.org') throw new Error(`unexpected host ${url}`);
  jobs.push({ url, path: join(OUT, safe) });
}

await Promise.all([
  ...Object.entries(TEXTURES).map(async ([id, maps]) => {
    const d = await api(id);
    for (const key of maps) {
      const f = d[key]?.['1k']?.jpg;
      if (!f) throw new Error(`${id} has no ${key}`);
      add(f.url, `tex/${id}_${key === 'Diffuse' ? 'diff' : 'nor'}.jpg`);
    }
  }),
  ...MODELS.map(async (id) => {
    const files = await api(id);
    const g = files.gltf['1k'].gltf;
    add(g.url, `models/${id}/${id}.gltf`);
    for (const [rel, f] of Object.entries(g.include)) add(f.url, `models/${id}/${rel}`);
  }),
]);

let next = 0, bytes = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < jobs.length) {
    const { url, path } = jobs[next++];
    if (await stat(path).catch(() => null)) continue;
    const res = await fetch(url, { headers: UA });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, buf);
    bytes += buf.length;
  }
}));
console.log(`${jobs.length} files, ${(bytes / 1e6).toFixed(0)} MB downloaded`);
