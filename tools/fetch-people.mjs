// Downloads the Microsoft Rocketbox avatars and animation clips used by the roadside people.
// Source: https://github.com/microsoft/Microsoft-Rocketbox (MIT, Copyright (c) 2020 Microsoft).
// Behind a proxy run with NODE_USE_ENV_PROXY=1. Raw files land in .cache/rocketbox/src/.
import { mkdir, stat, writeFile, rename } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const CACHE = join(ROOT, '.cache', 'rocketbox', 'src');
const BASE = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/';

// [id, folder under Assets/Avatars, texture prefix, textures, sex, tags]
// tags: warm = jacket/sleeves fit for cold weather, summer = light clothes, work = a job outfit
export const AVATARS = [
  ['f01', 'Adults/Female_Adult_01', 'f001', 'bho', 'f', ['casual', 'summer']],
  ['f04', 'Adults/Female_Adult_04', 'f004', 'bho', 'f', ['casual', 'warm', 'hiker']],
  ['f07', 'Adults/Female_Adult_07', 'f007', 'bho', 'f', ['casual', 'warm']],
  ['f08', 'Adults/Female_Adult_08', 'f008', 'bho', 'f', ['casual', 'summer']],
  ['f09', 'Adults/Female_Adult_09', 'f009', 'bho', 'f', ['casual', 'warm']],
  ['f14', 'Adults/Female_Adult_14', 'f017', 'bho', 'f', ['casual', 'warm']],
  ['fbiz', 'Professions/Business_Female_02', 'f015', 'bho', 'f', ['business', 'warm']],
  ['fsport', 'Professions/Sports_Female_02', 'f013', 'bho', 'f', ['sport', 'summer']],
  ['fchef', 'Professions/Chef_Female_01', 'f110', 'ba', 'f', ['chef']],
  ['m01', 'Adults/Male_Adult_01', 'm002', 'bho', 'm', ['casual', 'summer']],
  ['m03', 'Adults/Male_Adult_03', 'm004', 'bho', 'm', ['casual', 'warm', 'older']],
  ['m04', 'Adults/Male_Adult_04', 'm006', 'bho', 'm', ['casual', 'warm']],
  ['m05', 'Adults/Male_Adult_05', 'm009', 'bho', 'm', ['casual', 'warm', 'older', 'hiker']],
  ['m06', 'Adults/Male_Adult_06', 'm011', 'bho', 'm', ['casual']],
  ['m12', 'Adults/Male_Adult_12', 'm007', 'bh', 'm', ['casual', 'warm']],
  ['m18', 'Adults/Male_Adult_18', 'm023', 'bh', 'm', ['casual', 'warm']],
  ['mbiz', 'Professions/Business_Male_02', 'm008', 'bho', 'm', ['business', 'warm']],
  ['msport', 'Professions/Sports_Male_04', 'm026', 'bh', 'm', ['sport', 'summer']],
  ['mgard', 'Professions/Gardener_Male_01', 'm106', 'bho', 'm', ['gardener', 'warm']],
  ['mdeliv', 'Professions/Delivery_Male_01', 'm112', 'bh', 'm', ['casual', 'warm', 'vendor']],
  ['cf', 'Children/Female_Child_01', 'cf001', 'bh', 'f', ['child']],
  ['cm', 'Children/Male_Child_01', 'cm001', 'bh', 'm', ['child', 'summer']],
  // East and South-East Asian faces
  ['f03', 'Adults/Female_Adult_03', 'f003', 'bho', 'f', ['casual', 'summer']],
  ['f11', 'Adults/Female_Adult_11', 'f011', 'bho', 'f', ['casual', 'warm']],
  ['f12', 'Adults/Female_Adult_12', 'f012', 'bho', 'f', ['casual', 'summer']],
  ['fbf3', 'Professions/Business_Female_03', 'f016', 'bho', 'f', ['business', 'casual', 'warm', 'older']],
  ['m09', 'Adults/Male_Adult_09', 'm017', 'bho', 'm', ['casual', 'summer']],
  ['m10', 'Adults/Male_Adult_10', 'm024', 'bho', 'm', ['casual', 'warm']],
  // South Asian and Middle Eastern faces and dress
  ['f06', 'Adults/Female_Adult_06', 'f202', 'bho', 'f', ['casual', 'warm', 'covered']],
  ['f10', 'Adults/Female_Adult_10', 'f201', 'bho', 'f', ['covered', 'warm']],
  ['m15', 'Adults/Male_Adult_15', 'm204', 'bh', 'm', ['casual', 'warm', 'kurta']],
  ['m17', 'Adults/Male_Adult_17', 'm022', 'bh', 'm', ['casual', 'warm']],
  ['m19', 'Adults/Male_Adult_19', 'm250', 'bhk', 'm', ['thobe', 'warm']],
  ['m21', 'Adults/Male_Adult_21', 'm251', 'bhk', 'm', ['thobe', 'warm']],
  ['mwood', 'Professions/Wood_Male_01', 'm110', 'bh', 'm', ['casual', 'summer', 'vendor']],
  ['cf2', 'Children/Female_Child_02', 'cf011', 'bh', 'f', ['child', 'covered']],
  // African faces
  ['fp02', 'Adults/Female_Party_02', 'f022', 'bho', 'f', ['casual', 'summer']],
  ['fbf1', 'Professions/Business_Female_01', 'f014', 'bho', 'f', ['business', 'casual', 'warm']],
  ['cm2', 'Children/Male_Child_02', 'cm012', 'bh', 'm', ['child', 'summer']],
  // bald and white-shirted: monks (dressed by the game) and older men
  ['mbm7', 'Professions/Business_Male_07', 'm018', 'bh', 'm', ['casual', 'older', 'bald']],
];

// name -> [folder, file stem per sex]
export const CLIPS = {
  walk: ['xy', 'walk_neutral_01'],
  stroll: ['xy', 'walk_stroll_01'],
  jog: ['xy', 'run_slow_01'],
  idle: ['static', 'idle_neutral_01'],
  look: ['static', 'idle_look_around_01'],
  wait: ['static', 'idle_waiting_01'],
  talk: ['static', 'gestic_talk_neutral_01'],
  talk2: ['static', 'gestic_talk_relaxed_01'],
  listen: ['static', 'gestic_listen_neutral_01'],
  sit: ['static', 'sit_chair_idle_neutral_01'],
  sittable: ['static', 'sit_table_idle_neutral_01'],
  phone: ['static', 'cell_phone_textmessage'],
  umbrella: ['static', 'umbrella_idle_01'],
  crouch: ['static', 'crouch_idle'],
};

export const TEXTURES = { b: 'body_color', h: 'head_color', o: 'opacity_color', a: 'head_color_a', k: 'keffiyeh_color' };

export function files() {
  const list = [['LICENSE.md', 'LICENSE.md']];
  for (const [id, folder, prefix, tex] of AVATARS) {
    const name = folder.split('/').pop();
    list.push([`Assets/Avatars/${folder}/Export/${name}.fbx`, `${id}/avatar.fbx`]);
    for (const k of tex) list.push([`Assets/Avatars/${folder}/Textures/${prefix}_${TEXTURES[k]}.tga`, `${id}/${k}.tga`]);
  }
  for (const [clip, [kind, stem]] of Object.entries(CLIPS)) {
    for (const sex of ['f', 'm']) {
      const s = typeof stem === 'string' ? stem : stem[sex];
      list.push([`Assets/Animations/all_animations_max_motextr_${kind}/${sex}_${s}.max.fbx`, `anims/${sex}_${clip}.fbx`]);
    }
  }
  return list;
}

async function download(path, out) {
  const file = join(CACHE, out);
  try { if ((await stat(file)).size > 0) return false; } catch { /* missing */ }
  await mkdir(dirname(file), { recursive: true });
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(BASE + path, { headers: { 'user-agent': 'chill-drive-game/1.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      if (bytes.subarray(0, 40).toString().startsWith('version https://git-lfs')) throw new Error('Git LFS pointer');
      await writeFile(`${file}.part`, bytes);
      await rename(`${file}.part`, file);
      return true;
    } catch (e) {
      if (attempt >= 4) throw new Error(`${path}: ${e.message}`);
      await new Promise((r) => setTimeout(r, attempt * 3000));
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const queue = files();
  const total = queue.length;
  let done = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job; (job = queue.shift());) {
      await download(...job);
      if (++done % 20 === 0 || done === total) console.log(`${done}/${total}`);
    }
  }));
}
