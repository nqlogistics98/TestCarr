// Cockpit interiors: door trims, floor, dashboard, seats, steering wheel, roll hoops and cage.
import {
  V, mix, linspace, curve, surface, box, tube, rod, cyl, sphere, torus, disc, ring,
} from './sport-kit.js';
import { WHEEL } from './sport-people.js';
import { textMaterial } from './sport-materials.js';
import * as THREE from 'three';

/** door cards, ledges, floor, bulkheads */
export function tub(parts, B, o) {
  const { openA, openB, trim = '#1d1b1a', lower = '#111012', ledge = '#141313', floor } = o;
  const zs = linspace(openA - 0.03, openB + 0.03, 22);
  const inner = (z, s, d = 0.07) => {
    const p = B.body(z, s);
    p.x = Math.max(0.3, p.x - d);
    return p;
  };
  const inwards = () => V(-1, 0.15, 0);
  parts.both('interior', surface((z, s) => inner(z, s), zs, linspace(2, 3.3, 6), { out: inwards }), trim);
  parts.both('interior', surface((z, s) => inner(z, s), zs, linspace(3.3, 5.6, 8), { out: inwards }), lower);
  // ledge between the outer skin and the trim
  parts.both('interior', surface((z, t) => {
    const a = B.body(z, 2), b = inner(z, 2);
    return a.lerp(b, t).add(V(0, -0.002 - 0.006 * t, 0));
  }, zs, [0, 0.5, 1], { out: () => V(0, 1, 0), ur: [openA - 0.03, openB + 0.03], vr: [0, 1] }), ledge);

  const y = floor;
  // the floor pan narrows to clear the wheel wells
  const half = (z) => (B.arch(z) > y ? Math.min(inner(z, 5).x, B.wellX) : inner(z, 5).x);
  parts.add('interior', surface((z, u) => V(u * half(z), y, z), zs, linspace(-1, 1, 4), { out: () => V(0, 1, 0), ur: [openA - 0.03, openB + 0.03], vr: [-1, 1] }), '#121113');
  for (const [z, dir] of [[openA - 0.02, 1], [openB + 0.02, -1]]) {
    const top = B.body(z, 2).y - (dir > 0 ? 0.03 : 0.06);
    parts.add('interior', surface((u, v) => V(u * mix(half(z), inner(z, 2).x, v), mix(y, top, v), z), linspace(-1, 1, 6), linspace(0, 1, 4),
      { out: () => V(0, 0, dir), ur: [-1, 1], vr: [0, 1] }), '#151416');
  }
  // armrests and door pulls
  const za = (openA + openB) / 2;
  const p = inner(za + 0.05, 3.3);
  parts.both('interior', box(0.07, 0.05, 0.46, p.x - 0.03, p.y - 0.02, za + 0.05, 0.45, 2), ledge);
  parts.both('metal', box(0.012, 0.02, 0.12, p.x - 0.012, p.y + 0.06, za - 0.2, 0.4), '#c9cdd3');
  return { half, inner };
}

/** flat shelf behind the seats (closed cars) or deck behind an open cockpit */
export function shelf(parts, B, z0, z1, drop = 0.05, color = '#141315') {
  parts.add('interior', surface((z, u) => {
    const p = B.body(z, 2);
    return V(u * (p.x - 0.02), p.y - drop - 0.02 * u * u, z);
  }, linspace(z0, z1, 6), linspace(-1, 1, 8), { out: () => V(0, 1, 0), ur: [z0, z1], vr: [-1, 1] }), color);
}

/**
 * o: { z: firewall, y: top height, half: half width, driverX, style: 'modern' | 'classic' | 'vintage', trim, top }
 */
export function dashboard(parts, o) {
  const { z, y, half, driverX, style = 'modern', top = '#171618', face = '#1f1d1d', trim = '#8d9298' } = o;
  const profile = style === 'modern'
    ? [[-0.04, -0.01], [0.12, 0.03], [0.27, 0.028], [0.33, -0.005], [0.33, -0.07], [0.27, -0.11], [0.2, -0.16], [0.18, -0.34]]
    : [[-0.04, 0.0], [0.08, 0.025], [0.2, 0.02], [0.245, -0.01], [0.24, -0.09], [0.235, -0.15], [0.19, -0.18], [0.17, -0.32]];
  const pz = curve(profile.map((p, i) => [i, p[0]])), py = curve(profile.map((p, i) => [i, p[1]]));
  const fn = (u, v) => V(u * half, y + py(v), z + pz(v) - 0.05 * u * u);
  const out = () => V(0, 0.5, 1);
  const xs = linspace(-1, 1, 24);
  parts.add('interior', surface(fn, xs, linspace(0, 3, 10), { out, ur: [-1, 1], vr: [0, 7] }), top);
  if (style === 'modern') {
    parts.add('interior', surface(fn, xs, linspace(3, 7, 12), { out, ur: [-1, 1], vr: [0, 7] }), face);
    parts.add('metal', tube(linspace(-0.96, 0.96, 20).map((u) => fn(u, 4.15).add(V(0, 0, 0.004))), 0.006, 40, 5), trim);
  } else {
    parts.add('gloss', surface(fn, xs, linspace(3, 5.6, 9), { out, ur: [-1, 1], vr: [0, 7] }), style === 'classic' ? '#4a2712' : '#3b2110');
    parts.add('interior', surface(fn, xs, linspace(5.6, 7, 4), { out, ur: [-1, 1], vr: [0, 7] }), face);
    parts.add('metal', tube(linspace(-0.96, 0.96, 20).map((u) => fn(u, 3.02).add(V(0, 0, 0.004))), 0.008, 40, 5), '#d9dce1');
  }
  // instruments
  const gz = z + (style === 'modern' ? 0.3 : 0.245), gy = y - 0.035;
  if (style === 'modern') {
    const hood = surface((u, v) => {
      const a = (u - 0.5) * Math.PI;
      return V(driverX + Math.sin(a) * 0.17, y + 0.012 + Math.cos(a) * 0.052 * (1 - v * 0.3), z + 0.14 + v * 0.2);
    }, linspace(0, 1, 14), linspace(0, 1, 4), { out: (p) => p.clone().setX(p.x - driverX).setY(p.y - y + 0.05).setZ(0), ur: [0, 1], vr: [0, 1] });
    parts.add('interior', hood, top);
  }
  const dials = style === 'modern' ? [[-0.07, 0.05], [0.07, 0.05]] : [[-0.085, 0.055], [0.045, 0.055], [0.16, 0.03]];
  for (const [dx, r] of dials) {
    const cx = driverX + dx;
    parts.add('gloss', disc(r, 24).translate(cx, gy, gz + 0.001), '#07090b');
    parts.add('metal', torus(r, 0.0055, 6, 28).translate(cx, gy, gz + 0.002), '#dfe2e7');
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 1.25 - (i / 8) * Math.PI * 1.5;
      parts.add('interior', box(0.003, r * 0.2, 0.001, 0, r * 0.74, 0, 0).rotateZ(a - Math.PI / 2).translate(cx, gy, gz + 0.004), '#d8d8d2');
    }
    parts.add('gloss', box(0.004, r * 0.78, 0.002, 0, r * 0.3, 0, 0).rotateZ(0.7 - dx * 6).translate(cx, gy, gz + 0.006), '#e2571a');
    parts.add('metal', disc(r * 0.13, 10).translate(cx, gy, gz + 0.008), '#8a8d92');
  }
  // vents
  for (const x of [-half * 0.82, -0.09, 0.09, half * 0.82]) {
    const p = fn(x / half, style === 'modern' ? 4.6 : 4.4);
    parts.add('metal', torus(0.036, 0.007, 6, 18).translate(p.x, p.y, p.z + 0.006), '#bfc3c9');
    parts.add('gloss', disc(0.034, 14).translate(p.x, p.y, p.z + 0.004), '#060607');
  }
  if (style !== 'modern') {
    for (let i = 0; i < 5; i++) parts.add('metal', cyl(0.009, 0.009, 0.02, 8).rotateX(Math.PI / 2).translate(-0.02 + i * 0.055, y - 0.135, z + 0.25), '#e0e3e8');
  }
  return { fn };
}

let screenMat = null;
/** centre display: a calm night map with the route ahead */
export function screenMesh(x, y, z) {
  screenMat ||= textMaterial('sport-screen', 384, 224, (g, w, h) => {
    g.fillStyle = '#0b1522'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#24364d'; g.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      g.beginPath(); g.moveTo((i * 83) % w, 0); g.bezierCurveTo((i * 131) % w, h * 0.3, (i * 61) % w, h * 0.6, (i * 197) % w, h); g.stroke();
      g.beginPath(); g.moveTo(0, (i * 47) % h); g.lineTo(w, (i * 89) % h); g.stroke();
    }
    g.strokeStyle = '#3ea8ff'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w * 0.5, h); g.bezierCurveTo(w * 0.5, h * 0.55, w * 0.72, h * 0.5, w * 0.66, 0); g.stroke();
    g.fillStyle = '#eaf4ff'; g.beginPath(); g.moveTo(w * 0.5, h * 0.64); g.lineTo(w * 0.47, h * 0.76); g.lineTo(w * 0.53, h * 0.76); g.fill();
    g.fillStyle = 'rgba(4,9,16,.82)'; g.fillRect(0, 0, w * 0.34, h);
    g.fillStyle = '#eef3fa'; g.font = '600 34px "DejaVu Sans", Arial'; g.fillText('21:48', 16, 46);
    g.font = '400 17px "DejaVu Sans", Arial'; g.fillStyle = '#9fb3c8';
    g.fillText('Thong thả', 16, 82); g.fillText('Radio 1', 16, 170); g.fillText('24°C', 16, 198);
  }, { emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.15 });
  screenMat.emissiveMap = screenMat.map;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.158), screenMat);
  m.position.set(x, y, z);
  m.rotation.x = -0.12;
  return m;
}

/** hip: driver's hip point; the rim meets the driver's hands */
export function steering(parts, hip, o = {}) {
  const { style = 'modern', rim = '#121113', dashZ, scale = 1 } = o;
  const c = V(hip[0], hip[1] + WHEEL.y * scale, hip[2] + WHEEL.z * scale);
  const r = WHEEL.r * scale, tilt = -0.42;
  const place = (g) => g.rotateX(tilt).translate(c.x, c.y, c.z);
  if (style === 'modern') {
    parts.add('interior', place(torus(r, 0.019, 10, 40)), rim);
    for (const a of [0, Math.PI, Math.PI * 1.5]) {
      parts.add('metal', place(box(r * 0.86, 0.03, 0.014, r * 0.47, 0, -0.008, 0.4).rotateZ(a)), '#9ea3aa');
    }
    parts.add('interior', place(box(0.11, 0.08, 0.04, 0, -0.005, -0.006, 0.45, 2)), rim);
  } else {
    parts.add('gloss', place(torus(r, style === 'vintage' ? 0.012 : 0.014, 8, 44)), style === 'vintage' ? '#141210' : '#6b3a18');
    const spokes = style === 'vintage' ? [0.4, Math.PI - 0.4, Math.PI + 0.4, -0.4] : [0, Math.PI, Math.PI * 1.5];
    for (const a of spokes) parts.add('metal', place(box(r * 0.92, 0.014, 0.006, r * 0.48, 0, -0.012, 0.3).rotateZ(a)), '#d6d9de');
    parts.add('metal', place(cyl(0.036, 0.044, 0.035, 18).rotateX(Math.PI / 2)), '#dfe2e6');
    if (style === 'classic') parts.add('metal', place(torus(r * 0.55, 0.004, 5, 30).translate(0, 0, -0.006)), '#dfe2e6');
  }
  parts.add('interior', rod(c.clone().add(V(0, -0.012, -0.02)), V(c.x, c.y - 0.11, dashZ ?? c.z - 0.22), 0.026, 8), '#0f0f11');
}

/** bucket or rounded lounge seat behind a hip point */
export function seat(parts, x, hip, o = {}) {
  const { color = '#1d1b1c', accent = color, stitch, lean = 0.22, height = 0.6, sport = true, headrest = true } = o;
  const [, hy, hz] = hip;
  const half = curve(sport
    ? [[0, 0.235], [0.3, 0.215], [0.62, 0.245], [0.85, 0.215], [1, 0.12]]
    : [[0, 0.25], [0.5, 0.25], [0.85, 0.235], [1, 0.19]]);
  const wing = sport ? 0.085 : 0.04;
  const front = (u, v) => {
    const h = v * height;
    const a = Math.abs(u);
    const bol = a > 0.55 ? wing * Math.sin(((a - 0.55) / 0.45) * Math.PI * 0.62) : 0;
    const belly = 0.02 * Math.sin(v * Math.PI * 2.2) * (1 - a);
    return V(x + u * half(v), hy - 0.07 + h * Math.cos(lean), hz + 0.135 + h * Math.sin(lean) - bol - belly);
  };
  const back = (u, v) => front(u, v).set(x + u * half(v) * 0.96, hy - 0.07 + v * height * Math.cos(lean), hz + 0.235 + v * height * Math.sin(lean) - 0.035 * u * u);
  const vs = linspace(0, 1, 12);
  const toward = () => V(0, 0.2, -1), away = () => V(0, 0, 1);
  const opts = { ur: [-1, 1], vr: [0, 1] };
  parts.add('interior', surface(front, linspace(-1, -0.52, 5), vs, { out: toward, ...opts }), color);
  parts.add('interior', surface(front, linspace(-0.52, 0.52, 7), vs, { out: toward, ...opts }), accent);
  parts.add('interior', surface(front, linspace(0.52, 1, 5), vs, { out: toward, ...opts }), color);
  parts.add('interior', surface(back, linspace(-1, 1, 10), vs, { out: away, ...opts }), color);
  for (const s of [-1, 1]) {
    parts.add('interior', surface((t, v) => front(s, v).lerp(back(s, v), t), [0, 0.5, 1], vs, { out: () => V(s, 0, 0), ur: [0, 1], vr: [0, 1] }), color);
  }
  parts.add('interior', surface((u, t) => front(u, 1).lerp(back(u, 1), t), linspace(-1, 1, 8), [0, 0.5, 1], { out: () => V(0, 1, 0), ur: [-1, 1], vr: [0, 1] }), color);
  if (stitch) {
    for (const u of [-0.52, 0.52]) parts.add('interior', tube(linspace(0.02, 0.98, 12).map((v) => front(u, v).add(V(0, 0, -0.004))), 0.0045, 24, 4), stitch);
  }
  if (headrest) {
    const top = front(0, 1);
    parts.add('interior', box(0.25, 0.17, 0.09, x, top.y + 0.11, top.z + 0.055, 0.5, 2), color);
    for (const s of [-1, 1]) parts.add('metal', cyl(0.008, 0.008, 0.1, 6).translate(x + s * 0.06, top.y + 0.01, top.z + 0.055), '#c5c9cf');
  }
  // cushion with side bolsters; nothing may hang below the floor pan
  const low = o.floor ?? hy - 0.12;
  const slab = (w, d, cx, cz, from, to, r, seg, c) => {
    const y0 = Math.max(low, from);
    parts.add('interior', box(w, to - y0, d, cx, (y0 + to) / 2, cz, r, seg), c);
  };
  slab(0.44, 0.46, x, hz - 0.09, hy - 0.195, hy - 0.095, 0.45, 2, accent);
  const side = hy - (sport ? 0.11 : 0.14);
  for (const s of [-1, 1]) slab(0.085, 0.5, x + s * 0.23, hz - 0.07, side - 0.05, side + 0.05, 0.48, 1, color);
}

export function console_(parts, z0, z1, floor, o = {}) {
  const { color = '#19181a', knob = '#c9ccd2', height = 0.2 } = o;
  parts.add('interior', box(0.2, height, z1 - z0, 0, floor + height / 2, (z0 + z1) / 2, 0.25, 2), color);
  const z = z0 + (z1 - z0) * 0.38;
  parts.add('metal', rod(V(0, floor + height, z), V(0, floor + height + 0.1, z + 0.03), 0.009, 8), '#b9bdc3');
  parts.add('metal', sphere(0.028, 14, 10).translate(0, floor + height + 0.115, z + 0.033), knob);
  parts.add('gloss', box(0.11, 0.008, 0.16, 0, floor + height + 0.002, z, 0.2), '#08080a');
}

/** twin hoops behind an open cockpit */
export function hoops(parts, x, y, z, color = '#d9dde3', key = 'metal') {
  for (const s of [-1, 1]) {
    const c = s * x;
    parts.add(key, tube([V(c - 0.15, y - 0.12, z + 0.02), V(c - 0.13, y + 0.1, z), V(c - 0.07, y + 0.155, z), V(c + 0.07, y + 0.155, z), V(c + 0.13, y + 0.1, z), V(c + 0.15, y - 0.12, z + 0.02)], 0.024, 40, 8), color);
  }
}

/** competition roll cage from the screen pillars to the boot */
export function cage(parts, C, B, o = {}) {
  const { color = '#dfe3e6', za, zb, zc } = o;
  const top = (z) => V(C.at(z, 0.4).x - 0.03, C.at(z, 0.4).y - 0.07, z);
  const low = (z) => {
    const p = B.body(z, 2);
    return V(p.x - 0.12, p.y - 0.18, z);
  };
  const bar = (a, b) => parts.add('livery', rod(a, b, 0.022, 8), color);
  const both = (a, b) => {
    bar(a, b);
    bar(V(-a.x, a.y, a.z), V(-b.x, b.y, b.z));
  };
  both(low(za), top(C.spec.ws + 0.06));
  both(top(C.spec.ws + 0.06), top(zb));
  both(low(zb), top(zb));
  both(top(zb), low(zc));
  const l = top(zb), h = top(C.spec.ws + 0.06);
  bar(l, V(-l.x, l.y, l.z));
  bar(h, V(-h.x, h.y, h.z));
  const d = low(zb);
  bar(d, V(-l.x, l.y, l.z));
  bar(V(-d.x, d.y, d.z), l);
}

/** rear view mirror under the windscreen header */
export function innerMirror(parts, y, z) {
  parts.add('interior', box(0.19, 0.06, 0.025, 0, y - 0.075, z, 0.5, 2), '#101012');
  parts.add('metal', box(0.165, 0.044, 0.002, 0, y - 0.075, z + 0.014, 0.1), '#9aa7b6');
  parts.add('interior', rod(V(0, y - 0.05, z), V(0, y, z - 0.03), 0.008, 6), '#101012');
}

/** padded leather roll around an open cockpit, following the door tops and across the back */
export function cockpitRim(parts, B, za, zb, o = {}) {
  const { color = '#1a1716', radius = 0.028, chrome = false } = o;
  const pts = linspace(za, zb, 18).map((z) => B.body(z, 2).add(V(-0.012, 0.004, 0)));
  const end = pts[pts.length - 1];
  const back = [
    ...linspace(0, 1, 3).slice(1).map((t) => V(end.x - 0.1 * t, end.y + 0.01 * t, zb + 0.07 * t)),
    ...linspace(0.75, -0.75, 7).map((t) => V((end.x - 0.14) * t, end.y + 0.012, zb + 0.09)),
    ...linspace(1, 0, 3).slice(0, -1).map((t) => V(-(end.x - 0.1 * t), end.y + 0.01 * t, zb + 0.07 * t)),
  ];
  const all = [...pts, ...back, ...pts.map((p) => V(-p.x, p.y, p.z)).reverse()];
  parts.add('interior', tube(all, radius, 120, 7), color);
  parts.add('metal', tube(all.map((p) => p.clone().add(V(Math.sign(p.x) * 0.022, -0.012, 0))), chrome ? 0.009 : 0.004, 120, 4), chrome ? '#e4e7ec' : '#8b9098');
}

/** folded fabric hood stacked behind an open cockpit */
export function softTop(parts, z, y, half, o = {}) {
  const { color = '#1d1b1a', depth = 0.34, height = 0.09 } = o;
  const fn = (u, v) => {
    const a = v * Math.PI;
    const w = half * (1 - 0.06 * v);
    const crease = 1 + 0.14 * Math.sin(v * 17) + 0.05 * Math.sin(u * 23 + v * 5);
    const taper = Math.sqrt(Math.max(0, 1 - u * u * u * u * 0.85));
    return V(u * w, y + Math.sin(a) * height * taper * crease, z - Math.cos(a) * (depth / 2) * taper);
  };
  parts.add('interior', surface(fn, linspace(-1, 1, 26), linspace(0, 1, 16), { out: (p) => V(0, p.y - y + 0.02, p.z - z), ur: [-1, 1], vr: [0, 1] }), color);
  for (const u of [-0.5, 0, 0.5]) {
    parts.add('interior', tube(linspace(0.02, 0.98, 10).map((v) => fn(u, v).add(V(0, 0.006, 0))), 0.009, 16, 4), '#2b2724');
  }
}

/** leather suitcase strapped to a chrome boot rack */
export function luggage(parts, x, y, z) {
  for (const dz of [-0.14, 0.14]) parts.add('metal', tube([V(x - 0.36, y - 0.05, z + dz), V(x - 0.34, y, z + dz), V(x + 0.34, y, z + dz), V(x + 0.36, y - 0.05, z + dz)], 0.012, 20, 5), '#e2e5ea');
  for (const dx of [-0.34, 0.34]) parts.add('metal', rod(V(x + dx, y, z - 0.17), V(x + dx, y, z + 0.17), 0.012, 6), '#e2e5ea');
  parts.add('interior', box(0.54, 0.17, 0.32, x, y + 0.1, z, 0.25, 2), '#6e4526');
  parts.add('interior', box(0.55, 0.012, 0.325, x, y + 0.1, z, 0.1), '#4a2d18');
  for (const dx of [-0.15, 0.15]) {
    parts.add('interior', box(0.04, 0.178, 0.328, x + dx, y + 0.1, z, 0.25), '#2c1a0d');
    parts.add('metal', box(0.046, 0.03, 0.006, x + dx, y + 0.14, z + 0.166, 0), '#d8c690');
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.add('metal', box(0.05, 0.05, 0.05, x + sx * 0.25, y + 0.165, z + sz * 0.14, 0.5), '#c7a85a');
  parts.add('interior', tube([V(x - 0.07, y + 0.19, z + 0.02), V(x - 0.04, y + 0.215, z + 0.02), V(x + 0.04, y + 0.215, z + 0.02), V(x + 0.07, y + 0.19, z + 0.02)], 0.011, 12, 5), '#3a2313');
}
