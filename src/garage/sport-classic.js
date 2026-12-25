// Classics, all original designs: a 1960s small roadster, a 1930s open tourer with separate wings,
// a finned 1950s hardtop and a tiny 1960s city car.
import * as THREE from 'three';
import { V, linspace, mix, box, cyl, lathe, extrude, decal, ribbon, moulding, rounded, ellipse, sweep, surface, tube, rod, torus, disc, tint, clean, Projector } from './sport-kit.js';
import { windscreen, greenhouse } from './sport-loft.js';
import { wheelGeometry } from './sport-wheels.js';
import { flatCap, personInfo } from './sport-people.js';
import * as D from './sport-details.js';
import * as I from './sport-cabin.js';

// smooth path through a few control points
const path = (points, n = 40) => new THREE.CatmullRomCurve3(points, false, 'centripetal').getPoints(n);

/** chrome blade bumper wrapped round the end of the car */
function blade(parts, z, dir, y, half, wrap = 0.16, thick = 1) {
  const pts = [V(-half, y, z - dir * wrap), V(-half * 0.93, y, z - dir * wrap * 0.3), V(-half * 0.62, y, z), V(0, y, z + dir * 0.03),
    V(half * 0.62, y, z), V(half * 0.93, y, z - dir * wrap * 0.3), V(half, y, z - dir * wrap)];
  const section = [[-0.02, -0.035], [0.012, -0.03], [0.026, 0], [0.012, 0.03], [-0.02, 0.035], [-0.02, -0.035]].map(([a, b]) => [a * thick, b * thick]);
  parts.add('metal', sweep(path(pts, 30), section), '#e3e6eb');
  for (const x of [-half * 0.55, half * 0.55]) {
    parts.add('metal', box(0.05 * thick, 0.14 * thick, 0.055 * thick, x, y + 0.01, z + dir * 0.038 * thick, 0.48, 2), '#e3e6eb');
    parts.add('matte', rod(V(x, y, z - dir * 0.02), V(x, y, z - dir * 0.2), 0.016, 6), '#141416');
  }
}

/* ================================================================ 1960s roadster */
export const classicRoadster = {
  id: 'roadster-1960',
  seats: 2,
  name: 'Roadster cổ điển 1962',
  category: 'Xe cổ điển',
  colors: ['#123d2a', '#a3121a', '#eadfc3', '#8fb3c4', '#16223f', '#c9a227'],
  finish: 'solid',
  length: 3.9,
  speed: 65,
  sound: 'engine',
  hood: [-0.29, 1.55, 0.45],
  plate: 'CHILL·62',
  shadow: { length: 3.85, width: 1.54, zf: -1.17, zr: 1.13, xw: 0.64 },
  spec: {
    z0: -1.84, z1: 1.8,
    wheels: { zf: -1.17, zr: 1.13, r: 0.31, W: 0.155, xf: 0.66, gap: 0.055, style: 'wire', profile: 0.105, whitewall: false },
    top: [[-1.84, 0.62], [-1.6, 0.735], [-1.0, 0.825], [-0.4, 0.845], [0.8, 0.805], [1.3, 0.825], [1.8, 0.735]],
    crest: [[-1.84, 0.45, 0.62], [-1.55, 0.575, 0.795], [-1.17, 0.605, 0.855], [-0.6, 0.595, 0.805], [0, 0.6, 0.79], [0.6, 0.6, 0.8], [1.13, 0.625, 0.875], [1.5, 0.6, 0.85], [1.8, 0.5, 0.745]],
    shoulder: [[-1.84, 0.55, 0.555], [-1.55, 0.7, 0.715], [-1.17, 0.745, 0.775], [-0.5, 0.71, 0.71], [0.4, 0.705, 0.7], [1.13, 0.755, 0.795], [1.5, 0.72, 0.76], [1.8, 0.6, 0.67]],
    mid: [[-1.84, 0.575, 0.465], [-1.55, 0.73, 0.57], [-1.17, 0.765, 0.6], [-0.5, 0.75, 0.55], [0.4, 0.745, 0.55], [1.13, 0.775, 0.615], [1.8, 0.62, 0.55]],
    low: [[-1.84, 0.56, 0.355], [-1.55, 0.705, 0.335], [-0.5, 0.73, 0.305], [0.5, 0.73, 0.305], [1.13, 0.74, 0.38], [1.8, 0.6, 0.44]],
    sill: [[-1.84, 0.52, 0.28], [-1.55, 0.66, 0.245], [-0.5, 0.71, 0.215], [0.5, 0.71, 0.215], [1.8, 0.56, 0.36]],
    creases: [5], crown: 0.02, sill_: 'paint',
    open: [-0.33, 0.68],
    wellX: 0.45,
    archTrim: ['paint', undefined, 0.016],
    nose: { depth: 0.09, round: 0.1, rake: 0.1, bow: 0.02 },
    tail: { depth: 0.09, round: 0.1, rake: 0.2, bow: 0.02 },
  },
  cab: {
    z0: -0.46, z1: 0.9, ws: -0.28, rs: 0.6, wrapF: 0.08, tTop: 0.5,
    roof: [[-0.46, 0.85], [-0.36, 1.0], [-0.27, 1.11], [-0.1, 1.13]],
    rail: [[-0.46, 0.56], [-0.28, 0.54], [-0.1, 0.54]],
  },
  build(ctx) {
    const { parts, B, C, front, side, top } = ctx;
    windscreen(parts, C, { frame: 'metal', color: '#e2e5ea', radius: 0.018, quarter: true });
    const hip = [-0.29 * ctx.hand, 0.335, 0.26];
    const floor = 0.27;
    I.tub(parts, B, { openA: -0.33, openB: 0.68, floor, trim: '#2a1d16', lower: '#17100c' });
    I.dashboard(parts, { z: -0.34, y: 0.79, half: B.body(-0.2, 2).x - 0.02, driverX: hip[0], style: 'classic' });
    I.steering(parts, hip, { style: 'classic', dashZ: -0.08, scale: 0.94 });
    for (const s of [-1, 1]) I.seat(parts, s * 0.29, [s * 0.29, hip[1], hip[2]], { color: '#8b4a24', accent: '#9c5a30', stitch: '#efe0c4', sport: false, height: 0.44, headrest: false });
    I.console_(parts, -0.1, 0.6, floor, { height: 0.18, knob: '#3a2313' });
    I.cockpitRim(parts, B, -0.32, 0.6, { color: '#2a1d16', radius: 0.022 });
    ctx.people.push({ pose: 'm01_drive', at: hip, scale: 0.94 });
    const head = personInfo('m01_drive').head;
    flatCap(parts, [hip[0] + head[0] * 0.94, hip[1] + head[1] * 0.94, hip[2] + head[2] * 0.94], '#4a4134');

    /* nose: oval mouth with chrome bars, lamps faired into the wings */
    const mouth = ellipse(0, 0.455, 0.29, 0.115, 28);
    D.grille(parts, front, -1, mouth, { pattern: 'h', spacing: 0.034, color: '#d5d9df', width: 0.008, frame: 'metal', frameColor: '#e4e7ec' });
    D.one(parts, 'metal', ribbon(front, [[0, 0.56], [0, 0.35]], -1, 0.014, 0.016), '#e4e7ec');
    for (const s of [1, -1]) {
      const h = front.near(s * 0.52, 0.69, -1, [s * 0.4, 0.6]);
      const z = h.p.z - 0.012;
      D.roundLamp(parts, s * 0.52, 0.69, z, 0.082, { deep: 0.05, bucket: ['paint', undefined] });
      D.one(parts, 'gloss', decal(front, ellipse(s * 0.48, 0.555, 0.045, 0.03, 14), -1, 0.006), '#d98200');
      D.one(parts, 'metal', moulding(front, ellipse(s * 0.48, 0.555, 0.047, 0.032, 14), -1, 0.006, 0.006, true), '#e4e7ec');
    }
    parts.add('metal', disc(0.04, 20).rotateX(-Math.PI / 2).translate(0, top.hit(0, -1.66, 1).p.y + 0.008, -1.66), '#e4e7ec');
    blade(parts, -1.95, -1, 0.345, 0.69);
    ctx.plates.push(D.plate(parts, front, -1, 0.265, { z: -1.985, w: 0.3, h: 0.07 }));
    // bonnet shut lines and louvres
    D.two(parts, 'matte', ribbon(top, [[0.36, -1.58], [0.42, -1.0], [0.44, -0.52]], 1, 0.007), '#050506');
    D.one(parts, 'matte', ribbon(top, [[-0.36, -1.58], [0, -1.6], [0.36, -1.58]], 1, 0.007), '#050506');
    for (let i = 0; i < 6; i++) D.two(parts, 'matte', ribbon(top, [[0.14, -1.0 + i * 0.055], [0.28, -1.0 + i * 0.055]], 1, 0.012, 0.004), '#0a0a0b');

    /* flanks */
    D.gaps(parts, side, [[[-0.36, 0.77], [-0.42, 0.52], [-0.34, 0.29]], [[0.52, 0.78], [0.56, 0.54], [0.48, 0.29]], [[-0.34, 0.285], [0.48, 0.285]]]);
    D.two(parts, 'metal', moulding(side, [[-1.6, 0.56], [-0.8, 0.5], [0, 0.49], [0.8, 0.5], [1.6, 0.56]].slice(1, 4), 1, 0.008, 0.006), '#e4e7ec');
    D.handle(parts, side, 0.36, 0.7, { chrome: true, len: 0.11 });
    D.mirrors(parts, 0.66, 0.99, -0.82, { key: 'metal', color: '#e2e5ea', w: 0.11, h: 0.085, d: 0.075, stemKey: 'metal', base: V(0.5, top.hit(0.5, -0.82, 1).p.y, -0.82) });
    D.two(parts, 'metal', lathe([[0.001, 0], [0.042, 0.002], [0.05, 0.01], [0.04, 0.016]], 20).rotateZ(0).translate(0.71, 0.66, 1.42), '#dfe2e7');

    /* tail */
    for (const s of [1, -1]) {
      const h = front.near(s * 0.46, 0.62, 1, [s * 0.3, 0.55]);
      parts.add('metal', lathe([[0.062, -0.02], [0.068, 0.012], [0.056, 0.022]], 24).rotateY(-Math.PI / 2).translate(s * 0.46, 0.62, h.p.z), '#e4e7ec');
      parts.add('gloss', lathe([[0.056, 0.016], [0.045, 0.045], [0.02, 0.058], [0, 0.06]], 24).rotateY(-Math.PI / 2).translate(s * 0.46, 0.62, h.p.z), '#8d0a0e');
      parts.add('tail', torus(0.028, 0.006, 6, 20).translate(s * 0.46, 0.62, h.p.z + 0.058));
    }
    ctx.plates.push(D.plate(parts, front, 1, 0.55, { w: 0.34, h: 0.09 }));
    blade(parts, 1.92, 1, 0.42, 0.68);
    D.exhaust(parts, -0.38, 0.28, 2.0, 0.035, 1);
    D.one(parts, 'matte', ribbon(top, [[-0.42, 1.18], [-0.4, 1.66], [0.4, 1.66], [0.42, 1.18], [-0.42, 1.18]], 1, 0.007), '#050506');
    I.luggage(parts, 0, 0.93, 1.38);
    for (const s of [1, -1]) parts.add('metal', rod(V(s * 0.34, 0.88, 1.38), V(s * 0.34, 0.8, 1.42), 0.012, 6), '#e2e5ea');
    D.wipers(parts, (u, v) => [-0.46 + 0.18 * u, v * (0.985 - 0.4 * u)], C.at);
  },
};

/* ================================================================ 1930s tourer */
export const vintage = {
  id: 'xe-co-1930',
  seats: 2,
  name: 'Xe mui trần cổ 1930',
  category: 'Xe cổ điển',
  colors: ['#6a0f16', '#1f3d2b', '#e6d8b4', '#1d2d55', '#8a5a1f', '#47525c'],
  finish: 'vintage',
  length: 3.95,
  speed: 50,
  sound: 'engine',
  hood: [-0.28, 1.85, 0.75],
  plate: 'CHILL·30',
  shadow: { length: 3.9, width: 1.72, zf: -1.36, zr: 1.2, xw: 0.74 },
  wheels: { zf: -1.36, zr: 1.2, r: 0.4, W: 0.115, xf: 0.74, style: 'wire', profile: 0.085, rim: { color: '#d9dde3' } },
  spec: {
    z0: -1.44, z1: 1.45,
    wheels: { zf: -9, zr: 9, r: 0.4 },
    top: [[-1.44, 1.09], [-0.6, 1.125], [-0.3, 1.15], [0.1, 1.09], [0.9, 1.06], [1.45, 0.99]],
    crest: [[-1.44, 0.21, 1.05], [-0.6, 0.31, 1.08], [-0.2, 0.55, 1.09], [0.15, 0.6, 1.02], [0.9, 0.6, 1.02], [1.45, 0.5, 0.95]],
    shoulder: [[-1.44, 0.265, 0.96], [-0.6, 0.37, 0.975], [-0.2, 0.62, 0.95], [0.9, 0.645, 0.92], [1.45, 0.54, 0.87]],
    mid: [[-1.44, 0.27, 0.78], [-0.6, 0.375, 0.78], [-0.2, 0.63, 0.76], [0.9, 0.655, 0.76], [1.45, 0.55, 0.73]],
    low: [[-1.44, 0.265, 0.62], [-0.6, 0.37, 0.6], [-0.2, 0.62, 0.54], [0.9, 0.635, 0.54], [1.45, 0.52, 0.57]],
    sill: [[-1.44, 0.24, 0.54], [-0.6, 0.34, 0.5], [-0.2, 0.58, 0.45], [0.9, 0.6, 0.45], [1.45, 0.48, 0.49]],
    creases: [2, 5], crown: 0.004, sill_: 'paint',
    open: [-0.1, 1.08],
    wellX: 0.2,
    archTrim: null,
    nose: { depth: 0.02, round: 0.02, rake: 0, bow: 0 },
    tail: { depth: 0.12, round: 0.13, rake: 0.25, bow: 0.02 },
  },
  build(ctx) {
    const { parts, B, front, side, top } = ctx;
    const black = '#0d0e10';
    const hip = [-0.3 * ctx.hand, 0.7, 0.52];
    const floor = 0.52;
    I.tub(parts, B, { openA: -0.1, openB: 1.08, floor, trim: '#4a2616', lower: '#24130b', ledge: '#3a2012' });
    I.dashboard(parts, { z: -0.12, y: 1.03, half: B.body(0, 2).x - 0.02, driverX: hip[0], style: 'vintage', top: '#3b2110', face: '#2a170c' });
    I.steering(parts, hip, { style: 'vintage', dashZ: 0.0, scale: 0.98 });
    for (const s of [-1, 1]) I.seat(parts, s * 0.3, [s * 0.3, hip[1], hip[2]], { color: '#5a2c18', accent: '#6b3820', stitch: '#c99a6b', sport: false, height: 0.48, headrest: false, lean: 0.2 });
    I.cockpitRim(parts, B, -0.08, 1.0, { color: '#3a2012', radius: 0.026 });
    ctx.people.push({ pose: 'm01_drive', at: hip, scale: 0.97 });
    const head = personInfo('m01_drive').head;
    flatCap(parts, [hip[0] + head[0] * 0.97, hip[1] + head[1] * 0.97, hip[2] + head[2] * 0.97], '#5b4a38');
    ctx.people.push({ pose: 'f04_ride', at: [0.3 * ctx.hand, hip[1], hip[2]], scale: 0.98 });

    /* wings and running boards, gloss black */
    const wingSection = [[-0.135, -0.05], [-0.115, 0.0], [-0.055, 0.03], [0, 0.038], [0.055, 0.03], [0.115, 0.0], [0.135, -0.05], [0.11, -0.04], [0, 0.006], [-0.11, -0.04], [-0.135, -0.05]];
    const zf = -1.36, zr = 1.2, r = 0.4;
    const arc = (zc, from, to, R, n = 9) => linspace(from, to, n - 1).map((a) => V(0, r + R * Math.sin(a), zc - R * Math.cos(a)));
    for (const s of [1, -1]) {
      const at = (p, x = 0.735) => V(s * x, p.y, p.z);
      const frontWing = path([
        ...arc(zf, 0.28, 2.3, 0.485).map((p) => at(p)),
        V(s * 0.735, 0.55, zf + 0.62), V(s * 0.735, 0.39, zf + 0.92), V(s * 0.735, 0.355, zf + 1.2),
      ], 52);
      parts.add('livery', sweep(frontWing, wingSection, { taper: (t) => 0.55 + 0.45 * Math.min(1, t * 5) }), black);
      const rearWing = path([
        V(s * 0.735, 0.355, zr - 0.8), V(s * 0.735, 0.4, zr - 0.6),
        ...arc(zr, 0.55, 2.95, 0.485).map((p) => at(p)),
      ], 48);
      parts.add('livery', sweep(rearWing, wingSection, { taper: (t) => 0.6 + 0.4 * Math.min(1, (1 - t) * 4) }), black);
      // inner valances closing the gap to the body
      parts.add('livery', surface((u, v) => {
        // continuous position along the wing, from its tip to where it dips to the board
        const x = Math.min(frontWing.length - 1.001, u * 33), k = Math.floor(x);
        const p = frontWing[k].clone().lerp(frontWing[k + 1], x - k);
        const inner = B.body(Math.min(-0.16, Math.max(-1.43, p.z)), 5);
        return V(mix(s * (inner.x - 0.02), p.x - s * 0.11, v), mix(Math.min(p.y - 0.03, 0.62), p.y - 0.035, v), p.z);
      }, linspace(0, 1, 34), [0, 0.5, 1], { out: () => V(0, 1, 0), ur: [0, 1], vr: [0, 1] }), black);
      // running board with rubber strips and chrome edge
      parts.add('matte', box(0.27, 0.035, 1.0, s * 0.735, 0.345, (zf + 1.2 + zr - 0.8) / 2, 0.25), '#141416');
      for (let i = -2; i <= 2; i++) parts.add('matte', box(0.018, 0.008, 0.9, s * (0.735 + i * 0.045), 0.366, (zf + 1.2 + zr - 0.8) / 2, 0), '#26272a');
      parts.add('metal', box(0.018, 0.04, 1.0, s * 0.872, 0.345, (zf + 1.2 + zr - 0.8) / 2, 0.4), '#dfe2e7');
    }
    // chassis rails and axles
    for (const s of [1, -1]) parts.add('matte', box(0.07, 0.11, 3.1, s * 0.3, 0.42, -0.1, 0.2), '#0b0b0d');
    for (const z of [zf, zr]) parts.add('matte', rod(V(-0.74, r, z), V(0.74, r, z), 0.035, 10), '#0f0f11');

    /* radiator shell, lamps and dumb irons */
    const zr0 = -1.475;
    const shellOuter = [[-0.29, 0.55], [0.29, 0.55], [0.29, 1.02], [0.2, 1.11], [0, 1.135], [-0.2, 1.11], [-0.29, 1.02]];
    const shellInner = [[-0.235, 0.62], [0.235, 0.62], [0.235, 1.0], [0.16, 1.06], [0, 1.075], [-0.16, 1.06], [-0.235, 1.0]];
    parts.add('metal', extrude(shellOuter, 0.07, { bevel: 0.012, holes: [shellInner.slice().reverse()] }).translate(0, 0, zr0), '#e4e7ec');
    parts.add('matte', extrude(shellInner, 0.01).translate(0, 0, zr0 + 0.01), '#08080a');
    for (let x = -0.215; x <= 0.216; x += 0.027) parts.add('metal', box(0.007, x > -0.15 && x < 0.15 ? 0.45 : 0.39, 0.008, x, x > -0.15 && x < 0.15 ? 0.84 : 0.81, zr0 - 0.008, 0), '#b9bec6');
    parts.add('metal', box(0.018, 0.5, 0.02, 0, 0.86, zr0 - 0.02, 0.4), '#e4e7ec');
    parts.add('metal', lathe([[0.001, 0], [0.035, 0.004], [0.04, 0.03], [0.018, 0.05], [0.028, 0.065], [0.001, 0.08]], 20).rotateZ(Math.PI / 2).translate(0, 1.135, zr0), '#e4e7ec');
    for (const s of [1, -1]) {
      D.roundLamp(parts, s * 0.44, 0.87, -1.56, 0.11, { deep: 0.07, bucket: ['metal', '#d5d9df'] });
      parts.add('metal', rod(V(s * 0.44, 0.75, -1.52), V(s * 0.3, 0.66, -1.42), 0.018, 8), '#cfd3da');
    }
    parts.add('metal', rod(V(-0.44, 0.73, -1.52), V(0.44, 0.73, -1.52), 0.016, 8), '#cfd3da');
    blade(parts, -1.84, -1, 0.47, 0.66, 0.05, 0.8);
    ctx.plates.push(D.plate(parts, front, -1, 0.6, { z: -1.62, w: 0.3, h: 0.08 }));
    // bonnet: centre hinge, side shut line and louvres
    D.one(parts, 'metal', ribbon(top, [[0, -1.42], [0, -0.32]], 1, 0.022, 0.006), '#dfe2e7');
    D.two(parts, 'matte', ribbon(side, [[-1.42, 0.96], [-0.34, 0.985]], 1, 0.008), '#050506');
    for (let i = 0; i < 12; i++) {
      const z = -1.3 + i * 0.075;
      D.two(parts, 'matte', ribbon(side, [[z, 0.66], [z + 0.012, 0.9]], 1, 0.022, 0.004), '#060607');
      D.two(parts, 'paint', ribbon(side, [[z - 0.018, 0.665], [z - 0.006, 0.895]], 1, 0.012, 0.011));
    }
    for (const z of [-1.2, -0.55]) D.two(parts, 'metal', box(0.03, 0.02, 0.07, B.body(z, 3).x + 0.008, 0.94, z, 0.4), '#dfe2e7');
    D.gaps(parts, side, [[[0.16, 1.0], [0.16, 0.5]], [[0.86, 0.99], [0.86, 0.5]], [[0.16, 0.5], [0.86, 0.5]]]);
    D.handle(parts, side, 0.74, 0.9, { chrome: true, len: 0.1 });
    D.two(parts, 'metal', moulding(side, [[-0.18, 0.985], [0.5, 0.95], [1.4, 0.92]], 1, 0.007, 0.006), '#dfe2e7');

    /* upright folding screen with side pillars, and a second mirror */
    const sy0 = 1.14, sy1 = 1.5, sz = -0.12, sw = 0.56;
    parts.add('glass', new THREE.PlaneGeometry(sw * 2 - 0.04, sy1 - sy0 - 0.04).rotateX(-0.06).translate(0, (sy0 + sy1) / 2, sz));
    const frame = [V(-sw, sy0, sz + 0.012), V(-sw, sy1 - 0.03, sz - 0.01), V(-sw + 0.04, sy1, sz - 0.012), V(sw - 0.04, sy1, sz - 0.012), V(sw, sy1 - 0.03, sz - 0.01), V(sw, sy0, sz + 0.012)];
    parts.add('metal', tube(frame, 0.016, 60, 7), '#e4e7ec');
    parts.add('metal', rod(V(-sw, sy0, sz + 0.012), V(sw, sy0, sz + 0.012), 0.016, 8), '#e4e7ec');
    for (const s of [1, -1]) parts.add('metal', rod(V(s * sw, 1.02, sz + 0.02), V(s * sw, sy0 + 0.1, sz), 0.022, 8), '#d5d9df');
    D.mirrors(parts, 0.7, 1.3, -0.1, { key: 'metal', color: '#e2e5ea', w: 0.1, h: 0.1, d: 0.06, stemKey: 'metal', base: V(0.57, 1.22, -0.11) });

    /* folded hood, luggage grid, spare wheel and tail lamp */
    I.softTop(parts, 1.22, 1.05, 0.58, { color: '#2b2520', depth: 0.3, height: 0.13 });
    const spare = wheelGeometry({ style: 'wire', color: '#d9dde3', R: 0.39, W: 0.115, rimR: 0.305, whitewall: false, letter: false, tread: 'road' });
    for (const [key, g] of [['matte', spare.tyre], ['metal', spare.rim]]) parts.add(key, g.clone().rotateY(-Math.PI / 2).translate(0, 0.83, 1.66));
    parts.add('metal', rod(V(0, 0.83, 1.4), V(0, 0.83, 1.62), 0.04, 10), '#c9ced5');
    parts.add('gloss', lathe([[0.001, 0], [0.04, 0.004], [0.05, 0.02], [0.03, 0.035], [0.001, 0.04]], 16).rotateY(-Math.PI / 2).translate(0.66, 0.78, 1.66), '#8d0a0e');
    parts.add('metal', rod(V(0.66, 0.78, 1.66), V(0.66, 0.8, 1.55), 0.014, 6), '#cfd3da');
    ctx.plates.push({ y: 0.55, z: 1.75, w: 0.3, h: 0.08, back: true });
    parts.add('matte', box(0.33, 0.105, 0.02, 0, 0.55, 1.738, 0.2), '#08080a');
    D.exhaust(parts, -0.42, 0.36, 1.72, 0.035, 1);
    parts.add('metal', rod(V(-0.42, 0.36, -0.2), V(-0.42, 0.36, 1.6), 0.028, 8), '#8d9298');
  },
};

/* ================================================================ 1950s hardtop */
export const fifties = {
  id: 'canh-en-1950',
  seats: 4,
  name: 'Coupe vây đuôi 1957',
  category: 'Xe cổ điển',
  colors: ['#1ea7a0', '#e4796b', '#a5101e', '#1b1c20', '#8fc6a9', '#3766b0', '#e9c64f'],
  finish: 'solid',
  length: 5.3,
  speed: 60,
  sound: 'engine',
  hood: [-0.37, 1.8, 0.35],
  plate: 'CHILL·57',
  shadow: { length: 5.25, width: 2.02, zf: -1.56, zr: 1.46, xw: 0.8 },
  spec: {
    z0: -2.5, z1: 2.56,
    wheels: { zf: -1.56, zr: 1.46, r: 0.36, W: 0.2, xf: 0.8, gap: 0.075, style: 'cover', profile: 0.135, whitewall: true },
    top: [[-2.5, 0.87], [-2.25, 0.945], [-1.6, 0.995], [-0.8, 1.025], [0.5, 1.0], [1.5, 0.985], [2.3, 0.945], [2.56, 0.9]],
    crest: [[-2.5, 0.76, 0.91], [-2.2, 0.81, 0.99], [-1.56, 0.815, 1.02], [-0.7, 0.8, 1.035], [0.2, 0.8, 1.0], [0.9, 0.815, 1.02], [1.6, 0.86, 1.065], [2.2, 0.895, 1.13], [2.56, 0.9, 1.175]],
    shoulder: [[-2.5, 0.885, 0.83], [-2.2, 0.955, 0.91], [-1.56, 0.975, 0.93], [0.2, 0.95, 0.9], [1.6, 0.975, 0.95], [2.2, 0.975, 1.01], [2.56, 0.955, 1.05]],
    mid: [[-2.5, 0.915, 0.665], [-1.56, 0.995, 0.69], [0.2, 0.975, 0.665], [1.46, 0.995, 0.71], [2.56, 0.935, 0.73]],
    low: [[-2.5, 0.9, 0.455], [-1.56, 0.985, 0.45], [0.2, 0.96, 0.385], [1.46, 0.98, 0.455], [2.56, 0.885, 0.525]],
    sill: [[-2.5, 0.855, 0.36], [-1.56, 0.955, 0.305], [0.2, 0.945, 0.245], [1.46, 0.935, 0.31], [2.56, 0.84, 0.445]],
    creases: [2, 3, 5], crown: 0.008,
    open: [-0.56, 1.3],
    flare: [0.008, 0.008],
    sill_: 'paint',
    archTrim: ['metal', '#dfe2e7', 0.012],
    nose: { depth: 0.07, round: 0.08, rake: -0.05, bow: 0.01 },
    tail: { depth: 0.05, round: 0.06, rake: -0.15, bow: 0.01 },
  },
  cab: {
    z0: -0.78, z1: 1.42, ws: -0.14, rs: 0.68, wrapF: 0.34, wrapR: 0.14, dome: 0.04,
    roof: [[-0.78, 1.035], [-0.5, 1.27], [-0.2, 1.43], [0.15, 1.47], [0.6, 1.445], [1.0, 1.32], [1.42, 1.04]],
    rail: [[-0.78, 0.73], [-0.2, 0.66], [0.6, 0.65], [1.42, 0.54]],
    windows: [
      { front: [-0.46, -0.1], rear: [0.55, 0.55] },
      { front: [0.6, 0.6], rear: [0.94, 0.68] },
    ],
    trim: 'chrome', roofColor: '#efe8d4', aEdge: [-0.66, -0.14], tRail: 0.52,
  },
  build(ctx) {
    const { parts, B, C, front, side, top } = ctx;
    greenhouse(parts, C);
    const hip = [-0.4 * ctx.hand, 0.46, 0.24];
    const floor = 0.33;
    I.tub(parts, B, { openA: -0.56, openB: 1.3, floor, trim: '#efe8d4', lower: '#7d2a22', ledge: '#2b1a17' });
    I.dashboard(parts, { z: -0.56, y: 0.975, half: B.body(-0.4, 2).x - 0.03, driverX: hip[0], style: 'classic', top: '#2b1a17', face: '#d9d2bd' });
    I.steering(parts, hip, { style: 'classic', dashZ: -0.3, scale: 1.0 });
    for (const s of [-1, 1]) I.seat(parts, s * 0.4, [s * 0.4, hip[1], hip[2]], { color: '#efe8d4', accent: '#a7342a', stitch: '#efe8d4', sport: false, height: 0.5, headrest: false, lean: 0.22 });
    for (const x of [-0.38, 0.38]) I.seat(parts, x, [x, 0.52, 0.85], { color: '#efe8d4', accent: '#a7342a', sport: false, height: 0.42, headrest: false, lean: 0.3 });
    I.shelf(parts, B, 0.95, 1.34, 0.04, '#7d2a22');
    I.innerMirror(parts, 1.4, -0.12);
    ctx.people.push({ pose: 'f04_drive', at: hip });
    ctx.people.push({ pose: 'm01_ride', at: [-hip[0], hip[1], hip[2]], lite: true });

    /* nose: egg-crate grille, hooded lamps, heavy chrome */
    D.grille(parts, front, -1, rounded([[-0.56, 0.8], [0.56, 0.8], [0.52, 0.55], [-0.52, 0.55]], 0.07), { pattern: 'grid', spacing: 0.045, color: '#dfe2e7', width: 0.009, frame: 'metal', frameColor: '#e4e7ec' });
    for (const s of [1, -1]) {
      const zf = D.reach(front, -1, 0.79, [s * 0.66, s * 0.74, s * 0.7]) - 0.025;
      D.roundLamp(parts, s * 0.72, 0.79, zf, 0.1, { deep: 0.05 });
      // painted eyebrow over the lamp
      parts.add('paint', surface((u, v) => {
        const a = mix(-0.35, Math.PI + 0.35, u);
        const R = 0.135 + 0.014 * Math.sin(v * Math.PI);
        return V(s * 0.72 + Math.cos(a) * R, 0.79 + Math.sin(a) * R, zf + 0.04 - (1 - v) * 0.1 * Math.max(0, Math.sin(a)));
      }, linspace(0, 1, 24), linspace(0, 1, 5), { out: (p) => V(p.x - s * 0.72, p.y - 0.79, -0.05), ur: [0, 1], vr: [0, 1] }));
      D.one(parts, 'gloss', decal(front, ellipse(s * 0.71, 0.62, 0.07, 0.035, 16), -1, 0.006), '#d98200');
      D.one(parts, 'metal', moulding(front, ellipse(s * 0.71, 0.62, 0.073, 0.038, 16), -1, 0.007, 0.006, true), '#e4e7ec');
    }
    blade(parts, -2.64, -1, 0.47, 0.99, 0.26, 1.9);
    for (const x of [-0.42, 0.42]) parts.add('metal', lathe([[0.062, 0], [0.05, 0.07], [0.028, 0.115], [0, 0.13]], 20).rotateY(Math.PI / 2).translate(x, 0.475, -2.68), '#e4e7ec');
    ctx.plates.push(D.plate(parts, front, -1, 0.355, { z: -2.66, w: 0.32, h: 0.085 }));
    parts.add('metal', extrude([[-0.19, 0], [0.12, 0.012], [0.19, 0.07], [0.04, 0.035]], 0.02, { bevel: 0.007 }).rotateY(-Math.PI / 2).translate(0, top.hit(0, -2.1, 1).p.y - 0.005, -2.1), '#e4e7ec');
    D.two(parts, 'matte', ribbon(top, [[0.68, -2.42], [0.7, -1.6], [0.7, -0.75]], 1, 0.008), '#050506');

    /* side spear in the roof colour, edged in chrome */
    // the spear rides over both wheel arches and dips along the doors
    const upper = [[-2.3, 0.865], [-1.56, 0.885], [-1.0, 0.82], [-0.2, 0.76], [0.6, 0.79], [1.08, 0.935], [1.5, 0.965], [2.45, 1.02]];
    const lower = [[-2.3, 0.84], [-1.56, 0.835], [-1.0, 0.7], [-0.2, 0.56], [0.6, 0.59], [1.08, 0.835], [1.5, 0.855], [2.45, 0.87]];
    D.two(parts, 'livery', decal(side, [...upper, ...lower.slice().reverse()], 1, 0.006, 0.06), '#efe8d4');
    D.two(parts, 'metal', moulding(side, upper, 1, 0.011, 0.009), '#e4e7ec');
    D.two(parts, 'metal', moulding(side, lower, 1, 0.011, 0.009), '#e4e7ec');
    D.two(parts, 'metal', moulding(side, [[-1.1, 0.29], [0, 0.275], [1.0, 0.29]], 1, 0.028, 0.012), '#d5d9df');
    D.gaps(parts, side, [[[-0.56, 1.0], [-0.62, 0.66], [-0.58, 0.29]], [[0.68, 0.98], [0.72, 0.66], [0.66, 0.29]], [[-0.58, 0.29], [0.66, 0.29]]]);
    D.handle(parts, side, 0.5, 0.875, { chrome: true });
    D.mirrors(parts, 0.99, 1.14, -0.55, { key: 'metal', color: '#dfe2e7', w: 0.14, h: 0.09, d: 0.1, stemKey: 'metal', base: B.body(-0.56, 2.2) });

    /* tail fins with rocket lamps */
    for (const s of [1, -1]) {
      const fin = extrude([[0.95, 0.99], [1.6, 1.08], [2.2, 1.24], [2.66, 1.385], [2.63, 1.24], [2.56, 1.1], [2.2, 1.08], [1.5, 1.02]], 0.036, { bevel: 0.018 });
      fin.rotateY(-Math.PI / 2);
      parts.add('paint', fin.translate(s * 0.885, 0, 0));
      parts.add('metal', tube([V(s * 0.885, 1.01, 0.96), V(s * 0.885, 1.11, 1.62), V(s * 0.885, 1.265, 2.2), V(s * 0.885, 1.41, 2.67)], 0.012, 30, 5), '#e4e7ec');
      parts.add('metal', lathe([[0.058, -0.02], [0.082, 0.06], [0.075, 0.09]], 24).rotateY(-Math.PI / 2).translate(s * 0.87, 0.97, 2.56), '#e4e7ec');
      parts.add('gloss', lathe([[0.072, 0.085], [0.052, 0.13], [0.025, 0.17], [0, 0.19]], 24).rotateY(-Math.PI / 2).translate(s * 0.87, 0.97, 2.56), '#990a10');
      parts.add('tail', torus(0.05, 0.008, 6, 24).translate(s * 0.87, 0.97, 2.675));
    }
    D.one(parts, 'metal', ribbon(front, [[-0.6, 0.85], [0.6, 0.85]], 1, 0.04, 0.012), '#e4e7ec');
    ctx.plates.push(D.plate(parts, front, 1, 0.73, { w: 0.34, h: 0.1 }));
    blade(parts, 2.66, 1, 0.53, 0.97, 0.2, 1.8);
    for (const s of [1, -1]) D.exhaust(parts, s * 0.7, 0.4, 2.66, 0.045, 1.4);
    D.one(parts, 'matte', ribbon(front, [[-0.7, 0.95], [0.7, 0.95]], 1, 0.008, 0.004), '#050506');
    parts.add('metal', rod(V(0.86, 1.06, 1.75), V(0.9, 1.75, 1.85), 0.005, 5), '#d5d9df');
    D.wipers(parts, (u, v) => [-0.78 + 0.6 * u, v * (0.985 - 0.5 * u)], C.at);
  },
};

/* ================================================================ 1960s city car */
export const tiny = {
  id: 'xe-ti-hon-1960',
  seats: 4,
  name: 'Xe tí hon phố cổ',
  category: 'Xe cổ điển',
  colors: ['#8cc7c0', '#f0d36b', '#e8e0cd', '#d9604c', '#8aa9d6', '#9cbf7a', '#c23b4e'],
  finish: 'solid',
  length: 3.15,
  speed: 55,
  sound: 'engine',
  hood: [-0.29, 1.75, 0.1],
  plate: 'CHILL·06',
  shadow: { length: 3.1, width: 1.48, zf: -0.98, zr: 0.98, xw: 0.62 },
  spec: {
    z0: -1.46, z1: 1.45,
    wheels: { zf: -0.98, zr: 0.98, r: 0.27, W: 0.135, xf: 0.625, gap: 0.055, style: 'dome', profile: 0.088 },
    top: [[-1.46, 0.67], [-1.3, 0.775], [-0.9, 0.87], [-0.5, 0.925], [0.5, 0.935], [1.1, 0.905], [1.45, 0.73]],
    crest: [[-1.46, 0.44, 0.68], [-1.2, 0.575, 0.825], [-0.98, 0.6, 0.865], [-0.5, 0.6, 0.905], [0.5, 0.61, 0.925], [0.98, 0.615, 0.9], [1.45, 0.47, 0.73]],
    shoulder: [[-1.46, 0.545, 0.62], [-0.98, 0.695, 0.765], [-0.4, 0.7, 0.785], [0.6, 0.705, 0.8], [0.98, 0.715, 0.79], [1.45, 0.575, 0.645]],
    mid: [[-1.46, 0.575, 0.52], [-0.98, 0.72, 0.6], [0, 0.72, 0.575], [0.98, 0.73, 0.62], [1.45, 0.595, 0.53]],
    low: [[-1.46, 0.56, 0.38], [-0.98, 0.7, 0.4], [0, 0.705, 0.32], [0.98, 0.705, 0.42], [1.45, 0.575, 0.4]],
    sill: [[-1.46, 0.52, 0.3], [-0.98, 0.66, 0.26], [0, 0.69, 0.22], [0.98, 0.665, 0.27], [1.45, 0.535, 0.32]],
    creases: [5], crown: 0.018, sill_: 'paint',
    open: [-0.45, 1.08],
    wellX: 0.45,
    archTrim: ['paint', undefined, 0.014],
    nose: { depth: 0.11, round: 0.12, rake: 0.1, bow: 0.03 },
    tail: { depth: 0.1, round: 0.11, rake: 0.2, bow: 0.02 },
  },
  cab: {
    z0: -0.64, z1: 1.3, ws: -0.27, rs: 0.74, wrapF: 0.14, wrapR: 0.08, dome: 0.045,
    roof: [[-0.64, 0.935], [-0.44, 1.18], [-0.22, 1.335], [0.2, 1.39], [0.6, 1.375], [0.95, 1.245], [1.3, 0.91]],
    rail: [[-0.64, 0.57], [-0.22, 0.52], [0.6, 0.52], [1.3, 0.42]],
    windows: [
      { front: [-0.5, -0.19], rear: [0.45, 0.47] },
      { front: [0.53, 0.55], rear: [0.98, 0.73] },
    ],
    trim: 'chrome',
  },
  build(ctx) {
    const { parts, B, C, front, side, top } = ctx;
    const g = greenhouse(parts, C);
    const hip = [-0.29 * ctx.hand, 0.43, 0.2];
    const floor = 0.28;
    I.tub(parts, B, { openA: -0.45, openB: 1.08, floor, trim: '#e8dcc0', lower: '#4a3428' });
    I.dashboard(parts, { z: -0.45, y: 0.855, half: B.body(-0.3, 2).x - 0.02, driverX: hip[0], style: 'vintage', top: '#3a2a20', face: '#e8dcc0' });
    I.steering(parts, hip, { style: 'classic', dashZ: -0.22, scale: 0.94 });
    for (const s of [-1, 1]) I.seat(parts, s * 0.29, [s * 0.29, hip[1], hip[2]], { color: '#a8663c', accent: '#d9c49a', sport: false, height: 0.46, headrest: false, lean: 0.22 });
    I.shelf(parts, B, 0.7, 1.12, 0.05, '#4a3428');
    I.innerMirror(parts, 1.32, -0.25);
    ctx.people.push({ pose: 'f04_drive', at: hip, scale: 0.96 });

    // canvas roof: fabric panel with a rolled edge at the back
    const roof = new Projector(g.solid, 'y');
    D.one(parts, 'interior', decal(roof, rounded([[-0.34, -0.14], [0.34, -0.14], [0.34, 0.6], [-0.34, 0.6]], 0.07), 1, 0.008, 0.07), '#3a3330');
    for (const z of [0.0, 0.17, 0.34]) D.one(parts, 'interior', ribbon(roof, [[-0.32, z], [0, z], [0.32, z]], 1, 0.022, 0.014), '#4a413c');
    for (const [z, rad] of [[0.605, 0.024], [0.648, 0.017]]) {
      const fold = linspace(-0.32, 0.32, 9).map((x) => V(x, roof.hit(x, z, 1).p.y + rad * 0.55, z));
      parts.add('interior', tube(fold, rad, 24, 7), '#332d2a');
    }

    for (const s of [1, -1]) {
      const hit = front.near(s * 0.45, 0.665, -1, [s * 0.3, 0.6]);
      D.roundLamp(parts, s * 0.45, 0.665, hit.p.z - 0.018, 0.085, { deep: 0.05, bucket: ['paint', undefined] });
      D.one(parts, 'gloss', decal(front, ellipse(s * 0.47, 0.51, 0.032, 0.025, 12), -1, 0.006), '#d98200');
      D.one(parts, 'metal', moulding(front, ellipse(s * 0.47, 0.51, 0.034, 0.027, 12), -1, 0.005, 0.006, true), '#e4e7ec');
    }
    D.one(parts, 'metal', ribbon(front, [[-0.3, 0.6], [0, 0.59], [0.3, 0.6]], -1, 0.022, 0.008), '#e4e7ec');
    for (const y of [0.525, 0.495, 0.465]) D.one(parts, 'matte', ribbon(front, [[-0.14, y], [0.14, y]], -1, 0.012, 0.006), '#0a0a0b');
    D.one(parts, 'metal', disc(0.03, 16).rotateY(Math.PI).translate(0, 0.66, (front.hit(0, 0.66, -1)?.p.z ?? -1.55) - 0.008), '#e4e7ec');
    blade(parts, -1.625, -1, 0.385, 0.66, 0.14, 0.75);
    ctx.plates.push(D.plate(parts, front, -1, 0.3, { z: -1.66, w: 0.26, h: 0.065 }));
    D.two(parts, 'matte', ribbon(top, [[0.34, -1.32], [0.4, -0.9], [0.42, -0.66]], 1, 0.007), '#050506');
    D.one(parts, 'matte', ribbon(top, [[-0.34, -1.32], [0, -1.35], [0.34, -1.32]], 1, 0.007), '#050506');

    D.gaps(parts, side, [[[-0.52, 0.9], [-0.56, 0.6], [-0.5, 0.28]], [[0.5, 0.92], [0.56, 0.62], [0.48, 0.28]], [[-0.5, 0.275], [0.48, 0.275]]]);
    D.two(parts, 'metal', moulding(side, [[-0.6, 0.66], [0, 0.65], [0.62, 0.665]], 1, 0.007, 0.006), '#e4e7ec');
    D.handle(parts, side, 0.34, 0.765, { chrome: true, len: 0.09 });
    D.mirrors(parts, 0.73, 1.01, -0.44, { key: 'metal', color: '#dfe2e7', w: 0.1, h: 0.085, d: 0.07, stemKey: 'metal', base: B.body(-0.45, 2.2) });

    for (const s of [1, -1]) {
      const hit = front.near(s * 0.45, 0.62, 1, [s * 0.3, 0.55]);
      parts.add('metal', box(0.085, 0.15, 0.022, s * 0.45, 0.62, hit.p.z + 0.004, 0.5, 2), '#e4e7ec');
      parts.add('gloss', box(0.06, 0.07, 0.022, s * 0.45, 0.645, hit.p.z + 0.012, 0.45, 2), '#990a10');
      parts.add('gloss', box(0.06, 0.04, 0.022, s * 0.45, 0.585, hit.p.z + 0.012, 0.45, 2), '#d98200');
      parts.add('tail', box(0.04, 0.008, 0.004, s * 0.45, 0.645, hit.p.z + 0.025, 0));
    }
    // rear engine lid louvres
    for (let i = 0; i < 4; i++) D.one(parts, 'matte', ribbon(front, [[-0.2, 0.66 - i * 0.033], [0.2, 0.66 - i * 0.033]], 1, 0.011, 0.005), '#08080a');
    ctx.plates.push(D.plate(parts, front, 1, 0.5, { w: 0.3, h: 0.08 }));
    blade(parts, 1.615, 1, 0.385, 0.66, 0.14, 0.75);
    D.exhaust(parts, -0.28, 0.27, 1.64, 0.028, 1);
    D.wipers(parts, (u, v) => [-0.64 + 0.5 * u, v * (0.985 - 0.45 * u)], C.at);
  },
};
