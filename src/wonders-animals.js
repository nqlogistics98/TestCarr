// Herds beside the road: who lives where, how they stand about and how they move. The bodies, coats and
// the shader that walks and grazes them are the game's one animal library (animals.js); a whole herd
// is one draw call per coat colour.
import { TAU, registerWonder, cache, memo, setAt, perInstance, shell, flock, smooth, hash, countryOf } from './wonders-core.js';
import { ANIMALS } from './wonders-schedule.js';
import { bodySteps, bodyGeometry, tinted, animalMaterial } from './animals.js';

/* ---------- what lives under each name ---------- */
const AFRICA = ['ke', 'tz', 'za', 'bw', 'na', 'zw', 'zm', 'ug', 'mz'];
// species -> [builder, options, coats, scale, default herd size, spread along the road]
export function breed(species, cc) {
  const pick = (table, fallback) => table[cc] || fallback;
  switch (species) {
    case 'cow': {
      const coats = pick({ ch: ['brown'], at: ['brown'], us: ['angus', 'hereford'], ar: ['angus', 'hereford'], au: ['angus', 'hereford'], br: ['hereford', 'jersey'], uy: ['hereford'], gb: ['holstein', 'angus'], nz: ['holstein', 'jersey'], fr: ['hereford', 'holstein'] }, ['holstein']);
      return [['cow', { coat: coats.includes('holstein') ? 'holstein' : 'hair', blaze: coats.includes('hereford'), horns: cc === 'ch' || cc === 'at' }], coats, 1, 8];
    }
    case 'zebu': return [['cow', { zebu: true, bull: true }], ['zebu', 'zebubrown'], 0.93, 5];
    case 'highland': return [['cow', { highland: true }], ['highland'], 0.9, 5];
    case 'horse': {
      if (cc === 'is') return [['horse', { shaggy: true, points: false }], ['chestnut', 'black', 'palomino', 'bay'], 0.85, 6];
      if (cc === 'mn' || cc === 'kz' || cc === 'kg') return [['horse', { shaggy: true }], ['dun', 'bay', 'chestnut'], 0.88, 9];
      return [['horse', {}], ['bay', 'chestnut', 'grey', 'black'], 1, 5];
    }
    case 'zebra': return [['horse', { zebra: true, coat: 'zebra', points: false }], ['zebra'], 0.85, 8];
    case 'sheep': {
      if (cc === 'is') return [['sheep', { horns: true }], ['merino', 'moorit', 'nightsheep'], 0.95, 9];
      return [['sheep', {}], pick({ gb: ['blackface'], ie: ['blackface'], tr: ['blackface', 'merino'], ir: ['moorit', 'blackface'] }, ['merino']), 1, 12];
    }
    // lop-eared, long-haired goats in the dry lands and the Indian hills
    case 'goat': return [['goat', { desert: ['jo', 'ma', 'eg', 'ir', 'om', 'ae', 'sa', 'tn', 'in', 'np', 'pk', 'et', 'ke', 'tz', 'na'].includes(cc) }], ['goatbrown', 'goatwhite', 'goatblack'], 1, 8];
    case 'deer': return [['deer', { antlers: 'some', coat: cc === 'jp' ? 'spots' : 'hair' }], cc === 'jp' ? ['fallow'] : ['red'], cc === 'jp' ? 0.82 : 1, 6];
    case 'reindeer': return [['deer', { antlers: true, reindeer: true }], ['reindeer', 'reindeerpale'], 1, 9];
    case 'moose': return [['moose', { antlers: true }], ['moose'], 1, 2];
    case 'elephant': return AFRICA.includes(cc) ? [['elephant', {}], ['elephant'], 1, 5] : [['elephant', { asian: true, tusks: false }], ['asian'], 0.9, 4];
    case 'giraffe': return [['giraffe', {}], ['giraffe'], 1, 4];
    case 'camel': return cc === 'mn' || cc === 'cn' || cc === 'kz' || cc === 'uz' ? [['camel', { bactrian: true }], ['bactrian'], 1, 5] : [['camel', {}], ['camel', 'camelpale'], 1, 6];
    case 'llama': return [['llama', {}], ['llama', 'llamabrown', 'llamawhite'], 1, 7];
    case 'alpaca': return [['llama', { alpaca: true }], ['llamawhite', 'llamabrown', 'llama'], 0.84, 9];
    case 'yak': return [['yak', {}], ['yak', 'yakbrown'], 1, 7];
    case 'bison': return [['yak', { bison: true }], ['bison'], 1.1, 9];
    // the milk buffalo of India and the Nile is dark with curled horns; the swamp buffalo farther east
    case 'water_buffalo': return cc === 'eg' ? [['buffalo', { river: true }], ['nilebuffalo'], 1, 5]
      : cc === 'in' || cc === 'np' || cc === 'pk' || cc === 'it' ? [['buffalo', { river: true }], ['riverbuffalo'], 1, 5] : [['buffalo', {}], ['swampbuffalo'], 1, 5];
    case 'kangaroo': return [['kangaroo', {}], cc === 'au' ? ['roo', 'roored'] : ['roo'], 1, 6];
    case 'penguin': return cc === 'aq' || cc === 'gs' || cc === 'fk' ? [['penguin', { king: true }], ['penguin'], 1.3, 30] : [['penguin', {}], ['penguinsmall'], 0.95, 24];
    default: return null;
  }
}

// each herd's view of the library's shapes, let go of (GPU buffers and all) on leaving a place
const worn = cache();
const dressed = (name, options, coat, detail) => memo(worn, `${name}|${JSON.stringify(options)}|${coat}|${detail}`, () => {
  const base = tinted(name, options, coat, detail), geo = shell(base);
  geo.userData = base.userData;
  return geo;
});
// close by and well away
const DETAILS = [0, 2];

/* ---------- the herd ---------- */
const WADE = new Set(['water_buffalo']);
const LOFTY = new Set(['llama', 'alpaca', 'camel', 'giraffe']);
registerWonder('animals', {
  lead: 620, trail: 130,
  *create(f, params = {}) {
    const species = params.species, cc = countryOf(f);
    const kind = breed(species, cc || ANIMALS[species]?.[0]);
    if (!kind) return null;
    const [[name, options], coats, baseScale, herd] = kind;
    const count = Math.max(1, Math.round(params.count ?? herd));
    const side = Math.sign(params.d ?? 1) || 1;
    const off = Math.max(Math.abs(params.d ?? 26), f.half + 7);
    const span = f.span || params.length || Math.min(90, 16 + count * 5);
    const antlers = options.antlers === 'some';
    const variants = [];
    for (const coat of coats) {
      if (antlers) variants.push({ options: { ...options, antlers: true }, coat }, { options: { ...options, antlers: false }, coat });
      else variants.push({ options, coat });
    }
    // where each one stands: in loose family groups, on dry ground, clear of the road
    const list = [];
    for (let i = 0, tries = 0; i < count && tries < count * 14; tries++) {
      const hub = f.at + (Math.floor(i / 4) * 4 + 2) / count * span * 0.9;
      const s = hub + (f.rnd() - 0.5) * Math.max(18, span * 0.45);
      const d = side * Math.max(f.half + 5, off + (f.rnd() - 0.35) * (species === 'penguin' ? 10 : 20));
      const y = f.groundY(s, d);
      const wet = WADE.has(species) ? f.level - 0.55 : f.level + 0.12;
      if (y < wet) continue;
      if (Math.abs(f.groundY(s + 2, d) - y) > 1.5 || Math.abs(f.groundY(s, d + 2) - y) > 1.5) continue;
      const crowd = species === 'penguin' ? 0.6 : species === 'elephant' ? 4.5 : species === 'giraffe' ? 5 : 2.4;
      if (list.some((o) => Math.hypot(o.s - s, o.d - d) < crowd)) continue;
      const young = i % 5 === 3 && species !== 'penguin' && species !== 'moose';
      const walks = f.rnd() < 0.22 && species !== 'penguin' ? 1 : species === 'penguin' && f.rnd() < 0.4 ? 1 : 0;
      list.push({
        s, d, s0: s, d0: d, yaw: f.rnd() * TAU, walk: walks, pace: (species === 'kangaroo' ? 3.2 : species === 'penguin' ? 0.22 : 0.42) * (0.7 + f.rnd() * 0.6),
        phase: f.rnd() * TAU, scale: baseScale * (young ? 0.62 : 0.9 + f.rnd() * 0.18), cycle: 7 + f.rnd() * 11, offset: f.rnd() * 30, v: (i + (f.rnd() < 0.5 ? 1 : 0)) % variants.length,
      });
      i++;
    }
    if (!list.length) return null;

    // the bodies, a few milliseconds at a time
    for (const [v, variant] of variants.entries()) {
      if (!list.some((o) => o.v === v)) continue;
      for (const detail of DETAILS) { yield* bodySteps(name, variant.options, detail); yield; dressed(name, variant.options, variant.coat, detail); yield; }
    }
    const meshes = variants.map((variant, v) => {
      const members = list.filter((o) => o.v === v);
      if (!members.length) return null;
      const [near, far] = DETAILS.map((detail) => shell(dressed(name, variant.options, variant.coat, detail)));
      const anim = new Float32Array(members.length * 4);
      const attr = perInstance(near, 'aAnim', 4, anim);
      far.setAttribute('aAnim', attr);
      const spec = bodyGeometry(name, variant.options, 0).userData;
      const mesh = flock(near, animalMaterial(spec), members.length, { centre: f.pos(f.at + span / 2, side * off, f.roadY(f.at) + 1), radius: span / 2 + 30 });
      mesh.name = `herd_${name}`;
      f.group.add(mesh);
      f.own(mesh);
      return { mesh, members, attr, near, far };
    }).filter(Boolean);

    let last = null;
    const update = ({ t = 0, dt = 0, camera } = {}) => {
      for (const g of meshes) {
        g.members.forEach((a, i) => {
          // head down to feed, up to look about
          const k = ((t + a.offset) % a.cycle) / a.cycle;
          const up = smooth(0.62, 0.7, k) * (1 - smooth(0.9, 0.98, k));
          let graze = a.walk ? 0 : 1 - up;
          if (species === 'penguin') graze = 0;
          // long-necked animals mostly stand with the head high; only one in three is feeding
          if (LOFTY.has(species) && a.offset % 3 > 1) graze = 0;
          const turn = up * Math.sin(a.offset * 7.3 + Math.floor((t + a.offset) / a.cycle) * 2.4) * 0.7;
          if (a.walk && dt) {
            a.s -= Math.cos(a.yaw) * a.pace * dt;
            a.d += Math.sin(a.yaw) * a.pace * dt;
            const strayed = Math.hypot(a.s - a.s0, a.d - a.d0) > 9 || Math.abs(a.d) < f.half + 5 || f.groundY(a.s, a.d) < f.level + 0.1;
            if (strayed) a.yaw = Math.atan2(a.d0 - a.d, a.s - a.s0) + (hash(a.offset + t) - 0.5) * 0.6;
          }
          const y = f.groundY(a.s, a.d);
          setAt(g.mesh, i, f.roadX(a.s) + a.d, y - 0.02, -(a.s - f.zero), a.yaw, 0, 0, a.scale);
          g.attr.array.set([a.phase, graze, a.walk, turn], i * 4);
        });
        g.mesh.instanceMatrix.needsUpdate = true;
        g.attr.needsUpdate = true;
      }
      // the lighter model once the herd is well away
      if (camera) {
        const centre = f.pos(f.at + span / 2, side * off, 0);
        centre.z += f.group.position.z;
        const far = Math.hypot(camera.position.x - centre.x, camera.position.z - centre.z) > 85 + span / 2;
        if (far !== last) {
          last = far;
          for (const g of meshes) g.mesh.geometry = far ? g.far : g.near;
        }
      }
    };
    update();
    return { update };
  },
});
