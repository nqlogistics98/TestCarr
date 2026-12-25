// The vehicles the player can ride: the concept car of car.js and whatever the garage packs offer.
// A pack or a model that fails is left out; the drive goes on.
import * as THREE from 'three';
import { makeCar, dippedBeam, WHEEL_RADIUS } from './car.js';

const PACKS = [
  ['sport', () => import('./garage/sport.js')],
  ['everyday', () => import('./garage/everyday.js')],
  ['others', () => import('./garage/others.js')],
];

export const CONCEPT = {
  id: 'concept', name: 'Xe ý tưởng', category: 'Siêu xe ý tưởng', speed: 130, seats: 2, sound: 'sport', length: 4.6,
  colors: ['#8e0f18', '#0d2b57', '#d9d7d0', '#121316', '#c08a14', '#0f5446'],
};

export async function loadFleet() {
  const list = [CONCEPT];
  for (const [name, load] of PACKS) {
    try {
      const { VEHICLES } = await load();
      for (const v of VEHICLES) {
        if (v?.id && typeof v.make === 'function' && v.colors?.length && !list.some((o) => o.id === v.id)) list.push(v);
      }
    } catch (e) {
      console.warn(`garage "${name}" unavailable`, e);
    }
  }
  return list;
}

/* A ride is what the game needs from a vehicle, whoever built it:
   { id, entry, color, group, wheels, radius, spot, length, height, chase, hood, half, car?, setSide? } */

// the concept car made at start-up; it keeps its own lamps, reflections and body motion
export function conceptRide(hero) {
  return {
    id: CONCEPT.id, entry: CONCEPT, color: CONCEPT.colors[0], car: hero,
    group: hero.group, wheels: hero.wheels, radius: WHEEL_RADIUS, spot: hero.spot,
    length: 4.6, height: 1.25, chase: null, hood: [0, 1.07, -1.42], half: { front: 2.4, rear: 2.4, hw: 1.06 },
    fx: { track: 0.86, front: 2.16, rear: 1.95, type: undefined }, // for spray and lamp mirrors (car.js CAR_POINTS)
    beam: 1, // share of a car's headlight
  };
}

const made = new Map(); // id|colour|side -> ride, so that going back to a vehicle costs nothing
export function buildRide(entry, color, leftHand) {
  const key = `${entry.id}|${color}|${leftHand}`;
  if (made.has(key)) return made.get(key);
  const model = entry.make(color, { lights: true, leftHand, rhd: leftHand });
  if (!model?.group || !Array.isArray(model.wheels)) throw new Error(`${entry.id}: incomplete model`);
  model.group.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(model.group).getSize(new THREE.Vector3());
  const length = entry.length ?? size.z;
  // half the track says how much road it needs; a bike has no track at all
  const track = Math.max(0, ...model.wheels.map((w) => Math.abs(w.position.x)));
  const hw = THREE.MathUtils.clamp(track + 0.2, 0.45, 1.3);
  // every player vehicle throws the same beam as the concept car
  if (model.spot) dippedBeam(model.spot, Math.max(0.8, length / 2));
  const ride = {
    id: entry.id, entry, color, car: null,
    group: model.group, wheels: model.wheels, radius: model.radius || 0.33, spot: model.spot,
    length, height: size.y, chase: entry.chase ?? model.chase ?? null, hood: model.hood,
    half: { front: length / 2, rear: length / 2, hw },
    fx: {
      track: Math.max(0.12, track), front: length / 2, rear: length / 2,
      type: entry.id === 'bicycle' || entry.id === 'cyclo' ? 'bicycle' : undefined, // no lamps to mirror
    },
    // a bicycle lamp is not a car's headlight
    beam: entry.id === 'bicycle' || entry.id === 'cyclo' ? 0.15 : /^(Mô tô|Xe máy)$/.test(entry.category) ? 0.6 : 1,
  };
  made.set(key, ride);
  return ride;
}

// a copy for the showroom turntable: no lamps, never the game's own objects
export function showroomModel(entry, color) {
  if (entry.id === CONCEPT.id) return makeCar(color, { lights: false, detail: true }).group;
  return entry.make(color, { lights: false, leftHand: false, rhd: false }).group;
}
