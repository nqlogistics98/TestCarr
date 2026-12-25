// Seated drivers and passengers (baked from MIT-licensed Microsoft Rocketbox avatars), caps and helmets.
import * as THREE from 'three';
import { PEOPLE, POSES, WHEEL } from './sport-driver-data.js';
import { V, surface, linspace, tube, box, torus, mix } from './sport-kit.js';

export { WHEEL };

function decode(text, Type) {
  const s = atob(text), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return new Type(u.buffer);
}

const geometries = new Map(), materials = new Map();

function geometry(name, lite) {
  const key = name + (lite ? ':lite' : '');
  let g = geometries.get(key);
  if (g) return g;
  if (lite) {
    // same vertices, fewer triangles, for people seen only through glass
    const full = geometry(name);
    g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(full.attributes)) g.setAttribute(k, a);
    g.setIndex(new THREE.BufferAttribute(decode(POSES[name].lite, Uint16Array), 1));
    geometries.set(key, g);
    return g;
  }
  const d = POSES[name];
  const pos = Float32Array.from(decode(d.pos, Int16Array), (v) => v / 20000);
  const nrm = decode(d.nrm, Int8Array);
  const uv = Float32Array.from(decode(d.uv, Uint16Array), (v) => v / 65535);
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(decode(d.idx, Uint16Array), 1));
  geometries.set(key, g);
  return g;
}

function material(who) {
  let m = materials.get(who);
  if (m) return m;
  const map = new THREE.TextureLoader().load(PEOPLE[who]);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  m = new THREE.MeshStandardMaterial({ map, roughness: 0.68, metalness: 0, alphaTest: 0.45, side: THREE.DoubleSide, envMapIntensity: 0.8 });
  materials.set(who, m);
  return m;
}

export const personInfo = (name) => POSES[name];

/** one seated person with their hip at the origin, facing -z */
export function person(name, lite = false) {
  const mesh = new THREE.Mesh(geometry(name, lite), material(POSES[name].who));
  mesh.receiveShadow = true;
  return mesh;
}

/** open-face helmet around a head at `c`; returns shell pieces for the livery, gloss and matte buckets */
export function helmet(parts, c, color, stripe, look = 0) {
  const R = [0.122, 0.138, 0.14];
  const shell = (u, v) => {
    const th = v * Math.PI, ph = u * Math.PI * 2;
    return V(R[0] * Math.sin(th) * Math.sin(ph), R[1] * Math.cos(th), R[2] * Math.sin(th) * Math.cos(ph));
  };
  const place = (g) => g.rotateY(look).translate(c[0], c[1], c[2]);
  const out = (p) => p;
  // face opening is around u = 0.5 (towards -z)
  const lower = linspace(0, 0.34, 7), upper = linspace(0.66, 1, 7);
  const top = surface(shell, linspace(0, 1, 24), linspace(0.001, 0.37, 7), { out, ur: [0, 1], vr: [0, 1] });
  const sideA = surface(shell, lower, linspace(0.37, 0.8, 7), { out, ur: [0, 1], vr: [0, 1] });
  const sideB = surface(shell, upper, linspace(0.37, 0.8, 7), { out, ur: [0, 1], vr: [0, 1] });
  for (const g of [top, sideA, sideB]) parts.add('livery', place(g), color);
  const band = surface((u, v) => shell(u, v).multiplyScalar(1.012), linspace(0, 1, 24), linspace(0.3, 0.35, 1), { out, ur: [0, 1], vr: [0, 1] });
  parts.add('livery', place(band), stripe);
  // rubber trim round the face opening and along the bottom edge
  const edge = [];
  for (const u of linspace(0.34, 0.66, 10)) edge.push(shell(u, 0.37));
  for (const v of linspace(0.4, 0.8, 6)) edge.push(shell(0.66, v));
  for (const v of linspace(0.8, 0.4, 6)) edge.push(shell(0.34, v));
  parts.add('matte', place(tube(edge, 0.009, 36, 4, true)), '#0d0d0f');
  parts.add('matte', place(tube(linspace(0.66, 1.34, 24).map((u) => shell(u % 1, 0.8)), 0.009, 24, 4)), '#0d0d0f');
  // peak and intercom boom
  parts.add('matte', place(box(0.15, 0.012, 0.05, 0, mix(R[1], 0, 0.56), -R[2] + 0.005).rotateX(0)), '#111114');
  parts.add('matte', place(tube([V(-0.112, -0.035, -0.02), V(-0.085, -0.085, -0.095), V(-0.02, -0.095, -0.118)], 0.004, 16, 4)), '#101012');
  parts.add('matte', place(box(0.03, 0.022, 0.018, -0.012, -0.095, -0.118, 0.4)), '#141417');
  parts.add('gloss', place(torus(0.03, 0.01, 5, 12).rotateY(Math.PI / 2).translate(-0.12, -0.02, 0)), '#18181b');
}

/** tweed flat cap seated on a head at `c` */
export function flatCap(parts, c, color, look = 0) {
  const place = (g) => g.rotateX(-0.12).rotateY(look).translate(c[0], c[1] + 0.062, c[2]);
  const dome = surface((u, v) => {
    const ph = u * Math.PI * 2, th = v * Math.PI * 0.5;
    const s = Math.sin(th), front = Math.max(0, -Math.cos(ph));
    return V(0.108 * s * Math.sin(ph), 0.055 * Math.cos(th) - 0.02 * front * s * s, (0.118 + 0.022 * front) * s * Math.cos(ph) - 0.006);
  }, linspace(0, 1, 32), linspace(0.01, 1, 8), { out: (p) => p.clone().setY(p.y + 0.05) });
  parts.add('interior', place(dome), color);
  const brim = surface((u, v) => {
    const a = (u - 0.5) * 2, r = 0.135 + v * 0.045 * (1 - a * a);
    return V(Math.sin(a * 0.95) * r * 0.82, -0.004 - v * 0.012, -Math.cos(a * 0.95) * r);
  }, linspace(0, 1, 16), linspace(0, 1, 4), { out: () => V(0, 1, 0) });
  const under = brim.clone().translate(0, -0.006, 0);
  parts.add('interior', place(brim), color);
  parts.add('interior', place(under), color);
  parts.add('matte', place(torus(0.108, 0.006, 5, 32).rotateX(Math.PI / 2).scale(1, 1, 1.1).translate(0, -0.002, -0.006)), '#1b1712');
}
