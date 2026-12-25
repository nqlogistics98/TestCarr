// Turns a car design into shared geometry (built once, on first choice) and cheap instances.
import * as THREE from 'three';
import { Parts, Projector } from './sport-kit.js';
import { makeBody, shell, makeCabin } from './sport-loft.js';
import { materials, paintMaterial, contactShadow, textMaterial, plateDraw } from './sport-materials.js';
import { wheelGeometry } from './sport-wheels.js';
import { person } from './sport-people.js';
import { plateGeometry } from './sport-details.js';

const SHADOWS = new Set(['paint', 'livery', 'gloss', 'matte', 'interior', 'metal']);

/** hand: 1 for left-hand drive, -1 for right-hand drive (roads that keep left) */
export function blueprint(d, hand = 1) {
  const parts = new Parts();
  const ctx = { d, hand, parts, people: [], plates: [], extras: [] };
  if (d.spec) {
    ctx.B = makeBody(d.spec);
    ctx.outer = shell(parts, d.spec, ctx.B);
    if (d.cab) ctx.C = makeCabin(d.cab, ctx.B);
  }
  // projectors over the finished shell, made only when a detail needs one
  const made = {};
  const proj = (name, geoms, axis) => () => (made[name] ||= new Projector(geoms(), axis));
  const all = () => ctx.outer;
  const lazy = { front: proj('front', all, 'z'), side: proj('side', all, 'x'), top: proj('top', all, 'y') };
  for (const k of Object.keys(lazy)) Object.defineProperty(ctx, k, { get: lazy[k], configurable: true });

  const w = d.wheels || d.spec.wheels;
  ctx.wheels = [];
  for (const front of [true, false]) {
    const r = front ? w.r : w.rr ?? w.r;
    const W = front ? w.W : w.Wr ?? w.W;
    for (const s of [1, -1]) {
      ctx.wheels.push({
        x: s * (front ? w.xf : w.xr ?? w.xf), z: front ? w.zf : w.zr, r, W, rimR: r - (w.profile ?? 0.095),
        tyre: { style: w.style, ...(w.rim || {}), R: r, W, rimR: r - (w.profile ?? 0.095), whitewall: w.whitewall || false, letter: w.letter || false, tread: w.tread || 'road' },
      });
    }
  }
  d.build(ctx);
  return {
    geometry: parts.merge(),
    wheels: ctx.wheels.map((wh) => ({ ...wh, geo: wheelGeometry(wh.tyre) })),
    people: ctx.people,
    plates: ctx.plates.length ? plateGeometry(ctx.plates) : null,
    extras: ctx.extras,
  };
}

export function instance(d, cacheFor, color, { lights = false, leftHand = false, rhd = leftHand } = {}) {
  let cache = cacheFor(rhd);
  const M = materials();
  const group = new THREE.Group();
  group.name = d.id;
  const paint = paintMaterial(color, d.finish);
  const add = (parent, geometry, material, casts) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = casts;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const shell = {};
  for (const [key, geometry] of Object.entries(cache.geometry)) {
    const mesh = add(group, geometry, key === 'paint' ? paint : M[key], SHADOWS.has(key));
    mesh.name = key;
    if (key === 'glass' || key === 'tinted') {
      mesh.renderOrder = 2;
      mesh.receiveShadow = false; // shadow-map steps would cut the sun glint into a zigzag
    }
    shell[key] = mesh;
  }
  const wheels = cache.wheels.map((w) => {
    const wheel = new THREE.Group(); // spun by the caller around x
    const face = new THREE.Group(); // turns the rim face outwards
    face.rotation.y = w.x > 0 ? 0 : Math.PI;
    add(face, w.geo.tyre, M.tyre, true);
    add(face, w.geo.rim, M.rim, false);
    wheel.add(face);
    wheel.position.set(w.x, w.r, w.z);
    group.add(wheel);
    return wheel;
  });
  const people = cache.people.map((p) => {
    const m = person(p.pose, p.lite);
    m.position.set(...p.at);
    if (p.scale) m.scale.setScalar(p.scale);
    if (p.lean) m.rotation.x = p.lean;
    group.add(m);
    return m;
  });
  if (cache.plates) {
    const text = d.plate || 'CHILL·27';
    const mat = textMaterial('sport-plate-' + text, 512, 134, plateDraw(text, d.plateStyle));
    add(group, cache.plates, mat, false);
  }
  for (const make of cache.extras) group.add(make());
  group.add(contactShadow(d.shadow));

  let spot = null;
  if (lights) {
    spot = new THREE.SpotLight('#fff1d8', 0, 90, 0.5, 0.7, 1.1);
    spot.position.set(0, 0.75, -d.length / 2 - 0.15);
    spot.target.position.set(0, -0.4, -22);
    group.add(spot, spot.target);
  }
  const hood = d.hood.slice();
  // move the steering wheel, dashboard and crew to the other side; the body stays as it is
  const setRightHandDrive = (on) => {
    cache = cacheFor(on);
    for (const [key, mesh] of Object.entries(shell)) mesh.geometry = cache.geometry[key];
    cache.people.forEach((p, i) => people[i].position.set(...p.at));
    hood[0] = Math.abs(d.hood[0]) * (on ? 1 : -1);
  };
  if (rhd) hood[0] = Math.abs(d.hood[0]);
  return { group, wheels, spot, paint, radius: cache.wheels[2].r, hood, lean: 0, setRightHandDrive };
}

/** catalogue entry as the game expects it */
export function vehicle(d) {
  const caches = [];
  const cacheFor = (rhd) => (caches[rhd ? 1 : 0] ||= blueprint(d, rhd ? -1 : 1));
  return {
    id: d.id, name: d.name, category: d.category, colors: d.colors, length: d.length, sound: d.sound, speed: d.speed, seats: d.seats,
    chase: [Math.round((d.length * 0.75 + 4) * 10) / 10, 2.5], // follow camera: metres behind, metres above the road
    make(color = d.colors[0], opts) {
      return instance(d, cacheFor, color, opts);
    },
  };
}
