import * as THREE from 'three';
import { MAT, trimMaterial, glassMaterial, paintMaterial, plateMaterial, contactShadow, place } from './everyday-util.js';
import { buildShell } from './everyday-body.js';
import { buildWheel } from './everyday-wheels.js';
import { buildInterior } from './everyday-interior.js';
import * as SPECS from './everyday-specs.js';
import { person } from './sport-people.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Everyday vehicles the player can pick. Each model is built the first time it is chosen
// and then shared: about ten draw calls per car (paint, second tone, fittings, glass,
// plate, four wheels and the contact shadow).
// make(color, { lights, rhd | leftHand }) -> { group, wheels, spot, paint, radius, hood, lean,
// setRightHandDrive(on) }. Front is -z, wheels touch y = 0 and spin on rotation.x.

const cache = new Map();

function build(spec) {
  const k = buildShell(spec);
  buildInterior(k, spec.interior);
  spec.dress(k);

  const wheel = buildWheel(spec.wheel, spec.r, spec.rim, spec.tyreW);
  // brake calipers stay put while the wheels turn
  const face = spec.tyreW / 2 - 0.012, rd = (spec.rim - 0.012) * 0.83;
  const caliper = spec.wheel === 'multi' || spec.wheel === 'aero' ? MAT.caliperGrey : spec.wheel === 'five' ? MAT.caliperRed : MAT.caliperGrey;
  for (const z of k.axles) {
    for (const s of [1, -1]) {
      const g = new THREE.TorusGeometry(rd * 0.85, 0.028, 8, 14, Math.PI * 0.5);
      g.rotateZ(z < 0 ? Math.PI * 0.02 : Math.PI * 0.48).rotateY(Math.PI / 2);
      k.out.trim.add(g, caliper, place((spec.trackX + face - 0.078) * s, spec.r, z, 0, 0, 0, 0.75, 1, 1));
    }
  }
  if (k.spare) {
    const { x, y, z } = k.spare;
    k.out.trim.addRaw(buildWheel(spec.wheel, spec.r * 0.93, spec.rim * 0.93, spec.tyreW * 0.82), place(x, y, z, 0, -Math.PI / 2, 0));
  }

  // everybody who shares an avatar becomes one mesh, so a full minibus is still three draws
  const crowd = new Map();
  for (const p of k.people) {
    const m = person(p.pose, p.lite);
    const g = m.geometry.clone().applyMatrix4(new THREE.Matrix4().makeScale(p.scale, p.scale, p.scale).setPosition(...p.at));
    if (!crowd.has(m.material)) crowd.set(m.material, []);
    crowd.get(m.material).push(g);
  }
  const people = [...crowd].map(([material, list]) => ({ material, geometry: mergeGeometries(list) }));

  const has = (g) => g.idx.length > 0;
  return {
    people,
    paint: k.out.paint.build(),
    accent: has(k.out.accent) ? k.out.accent.build() : null,
    trim: k.out.trim.build({ color: true, rme: true }),
    glass: k.out.glass.build({ op: true }),
    plate: has(k.out.plate) ? k.out.plate.build({ uv: true }) : null,
    wheel,
    axles: k.axles,
    header: k.cuts[0][1],
    cowl: [k.top(k.cowlB), k.cowlB],
    nose: -spec.L / 2,
  };
}

function assemble(spec, color, { lights = false, leftHand = false, rhd = leftHand } = {}) {
  let geo = cache.get(spec);
  if (!geo) cache.set(spec, (geo = build(spec)));
  const car = new THREE.Group();
  const paint = paintMaterial(color);
  const add = (parent, g, mat, casts = false) => {
    const m = new THREE.Mesh(g, mat);
    m.castShadow = casts;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  // everything but the plate and wheels, so it can be mirrored for left-hand traffic
  const body = new THREE.Group();
  car.add(body);
  add(body, geo.paint, paint, true);
  if (geo.accent) add(body, geo.accent, paintMaterial(spec.accent ?? '#ecebe6'), true);
  add(body, geo.trim, trimMaterial(), true);
  for (const p of geo.people) add(body, p.geometry, p.material);
  if (geo.plate) add(car, geo.plate, plateMaterial());
  const glass = add(body, geo.glass, glassMaterial());
  glass.receiveShadow = false;

  const wheels = [];
  for (const z of geo.axles) {
    for (const s of [-1, 1]) {
      const wheel = new THREE.Group(); // spun by the caller around x
      const face = new THREE.Group();  // turns the rim face outwards
      face.rotation.y = s > 0 ? 0 : Math.PI;
      add(face, geo.wheel, trimMaterial(), true);
      wheel.add(face);
      wheel.position.set(spec.trackX * s, spec.r, z);
      wheels.push(wheel);
      car.add(wheel);
    }
  }
  car.add(contactShadow({ halfW: spec.W / 2, halfL: spec.L / 2, trackX: spec.trackX, axles: geo.axles }));

  let spot = null;
  if (lights) {
    const y = spec.hood[0][1] - 0.02;
    spot = new THREE.SpotLight('#fff1d8', 0, 90, 0.5, 0.7, 1.1);
    spot.position.set(0, y, geo.nose - 0.18);
    spot.target.position.set(0, -0.4, geo.nose - 20);
    car.add(spot, spot.target);
  }
  // tall, short-nosed models look out from just above the cowl so their nose stays in frame
  const hood = spec.cowlView ? [-0.36, geo.cowl[0] + 0.27, geo.cowl[1] - 0.02] : [-0.36, spec.H + 0.3, geo.header + 0.3];
  // driver, doors and hood camera move to the other side together
  const setRightHandDrive = (on) => {
    body.scale.x = on ? -1 : 1;
    hood[0] = on ? 0.36 : -0.36;
  };
  setRightHandDrive(rhd);
  return { group: car, wheels, spot, paint, radius: spec.r, hood, lean: 0, setRightHandDrive };
}

const SEATS = { offroad: 5, camper: 4, minibus: 16, kei: 4, limousine: 8, 'suv-large': 7 };

const entry = (spec, id, name, category, speed, colors, sound = 'engine') => ({
  id, name, category, colors, speed, sound, length: spec.L, seats: SEATS[id] ?? 5,
  // follow camera: metres behind, metres above the road
  chase: [Math.round((spec.L * 0.85 + 4) * 10) / 10, Math.round(Math.max(2.5, spec.H + 1.1) * 10) / 10],
  make: (color = colors[0], opts) => assemble(spec, color, opts),
});

export const VEHICLES = [
  entry(SPECS.sedan, 'sedan', 'Sedan thanh lịch', 'Xe gia đình', 85,
    ['#14304f', '#7d0f16', '#c9ccd1', '#f1f1ec', '#16171a', '#4c5459']),
  entry(SPECS.hatchback, 'hatchback', 'Hatchback phố', 'Xe đô thị', 75,
    ['#b3261c', '#1f6f8b', '#f0efe8', '#e0a21b', '#2b2f36', '#8fa68d']),
  entry(SPECS.estate, 'estate', 'Wagon đường dài', 'Xe gia đình', 85,
    ['#1f4a3c', '#27405e', '#a7a9a6', '#5a1f24', '#efeee9', '#191a1d']),
  entry(SPECS.compactSuv, 'suv-compact', 'SUV cỡ nhỏ', 'Xe gầm cao', 80,
    ['#c5581d', '#2d4f6b', '#e9e9e5', '#3f4a45', '#8c1c24', '#16171a']),
  entry(SPECS.largeSuv, 'suv-large', 'SUV 7 chỗ', 'Xe gầm cao', 80,
    ['#16171a', '#f0efea', '#545b63', '#2e2a50', '#6b5a48', '#0f2b45']),
  entry(SPECS.offroader, 'offroad', 'Xe địa hình khám phá', 'Xe dã ngoại', 70,
    ['#4e5b3a', '#b79a6a', '#31545c', '#a23a22', '#23262a', '#c9c5ba']),
  entry(SPECS.pickup, 'pickup', 'Bán tải cabin kép', 'Xe dã ngoại', 75,
    ['#1d4d7a', '#8f1d1a', '#d9dbdc', '#1b1c1f', '#c36b1c', '#4d5a4a']),
  entry(SPECS.camper, 'camper', 'Xe cắm trại lưu động', 'Xe dã ngoại', 70,
    ['#3f7a78', '#8a9c6c', '#35577d', '#b8623c', '#d8cdb2', '#6d2f36']),
  entry(SPECS.minibus, 'minibus', 'Xe khách 16 chỗ', 'Xe chở khách', 65,
    ['#eef0ee', '#b9bec4', '#1f3f66', '#7b1d22', '#d8c9a2', '#2e5c4a']),
  entry(SPECS.kei, 'kei', 'Xe kei Nhật nhỏ xinh', 'Xe đô thị', 55,
    ['#a9d3c4', '#e8b7b0', '#f2e3b3', '#8fb2cf', '#c9372c', '#59616b']),
  entry(SPECS.electric, 'ev-crossover', 'Crossover điện', 'Xe điện', 85,
    ['#d7dbe0', '#2f6d8a', '#8d1630', '#1c2330', '#9fb5a8', '#f2f1ec'], 'electric'),
  entry(SPECS.limousine, 'limousine', 'Limousine sang trọng', 'Xe hạng sang', 70,
    ['#101114', '#f0eee8', '#101c33', '#3c1016', '#8d8f94', '#2a2420']),
];
