// Gravel rally hatchback with crew, cage, lamp pod and an original livery.
import { V, linspace, mix, box, rod, tube, extrude, decal, ribbon, moulding, rounded, sweep, surface, Projector } from './sport-kit.js';
import { greenhouse } from './sport-loft.js';
import { helmet, personInfo } from './sport-people.js';
import * as D from './sport-details.js';
import * as I from './sport-cabin.js';

// blocky racing numerals on a 1 x 1.6 grid, as polygons to drape on the doors
const DIGITS = {
  2: [[0, 1.6], [1, 1.6], [1, 0.66], [0.34, 0.66], [0.34, 0.34], [1, 0.34], [1, 0], [0, 0], [0, 0.98], [0.66, 0.98], [0.66, 1.26], [0, 1.26]],
  7: [[0, 1.6], [1, 1.6], [1, 1.2], [0.56, 0], [0.16, 0], [0.62, 1.26], [0, 1.26]],
};

export const rally = {
  id: 'dua-rally',
  seats: 2,
  name: 'Xe đua rally đường sỏi',
  category: 'Xe đua rally',
  colors: ['#0d52c2', '#d0141a', '#f2b600', '#0b8a4e', '#e65d0a', '#15171b'],
  finish: 'metallic',
  length: 4.2,
  speed: 90,
  sound: 'sport',
  hood: [-0.34, 1.8, 0.2],
  plate: 'RALLY·27',
  plateStyle: { bg: '#14161a', fg: '#f4f4f2' },
  shadow: { length: 4.15, width: 1.92, zf: -1.27, zr: 1.29, xw: 0.81 },
  spec: {
    z0: -2.03, z1: 1.96,
    wheels: { zf: -1.27, zr: 1.29, r: 0.34, W: 0.225, xf: 0.81, gap: 0.095, style: 'rally', profile: 0.115, tread: 'gravel' },
    top: [[-2.03, 0.745], [-1.8, 0.835], [-1.25, 0.905], [-0.7, 0.96], [-0.3, 0.985], [0.5, 1.0], [1.6, 1.025], [1.96, 1.0]],
    crest: [[-2.03, 0.62, 0.745], [-1.75, 0.72, 0.885], [-1.27, 0.76, 0.94], [-0.7, 0.745, 0.965], [0, 0.745, 0.985], [1.29, 0.76, 1.06], [1.96, 0.68, 1.02]],
    shoulder: [[-2.03, 0.72, 0.68], [-1.75, 0.835, 0.82], [-1.27, 0.865, 0.89], [-0.7, 0.85, 0.855], [0.5, 0.85, 0.87], [1.29, 0.875, 0.97], [1.96, 0.79, 0.9]],
    mid: [[-2.03, 0.75, 0.56], [-1.27, 0.885, 0.68], [0, 0.875, 0.62], [1.29, 0.89, 0.72], [1.96, 0.81, 0.68]],
    low: [[-2.03, 0.74, 0.41], [-0.7, 0.865, 0.385], [0.7, 0.865, 0.385], [1.96, 0.8, 0.47]],
    sill: [[-2.03, 0.7, 0.31], [-1.7, 0.83, 0.28], [0, 0.87, 0.26], [1.96, 0.77, 0.39]],
    creases: [2, 3, 5], crown: 0.008,
    open: [-0.47, 1.72],
    flare: [0.085, 0.09], squareArch: true,
    archTrim: ['matte', '#131316', 0.028],
    nose: { depth: 0.08, round: 0.08, rake: 0.06, bow: 0.015 },
    tail: { depth: 0.05, round: 0.055, rake: -0.06, bow: 0.008 },
  },
  cab: {
    z0: -0.66, z1: 1.95, ws: -0.06, rs: 1.3, wrapF: 0.13, wrapR: 0.05,
    roof: [[-0.66, 0.975], [-0.42, 1.205], [-0.12, 1.39], [0.25, 1.46], [0.8, 1.47], [1.3, 1.435], [1.6, 1.3], [1.95, 1.04]],
    rail: [[-0.66, 0.68], [-0.1, 0.625], [0.8, 0.625], [1.4, 0.6], [1.95, 0.56]],
    windows: [
      { front: [-0.53, 0.02], rear: [0.5, 0.54] },
      { front: [0.62, 0.65], rear: [1.32, 1.18], tint: 1 },
    ],
    pillars: 'paint', bPillar: 'black', tRail: 0.52,
  },
  build(ctx) {
    const { parts, B, C, front, side, top } = ctx;
    const g = greenhouse(parts, C);
    const roof = new Projector(g.solid, 'y');
    const hip = [-0.37 * ctx.hand, 0.41, 0.3], co = [0.37 * ctx.hand, 0.39, 0.42];
    const floor = 0.33;
    I.tub(parts, B, { openA: -0.47, openB: 1.72, floor, trim: '#202226', lower: '#14151a' });
    I.dashboard(parts, { z: -0.48, y: 0.92, half: B.body(-0.3, 2).x - 0.03, driverX: hip[0], top: '#0f1012', face: '#1c1e22' });
    I.steering(parts, hip, { dashZ: -0.2, scale: 0.96 });
    for (const [x, , z] of [hip, co]) {
      I.seat(parts, x, [x, x < 0 ? hip[1] : co[1], z], { color: '#14151a', accent: '#1c3f8c', stitch: '#d0141a', height: 0.64 });
      // harness straps
      for (const dx of [-0.075, 0.075]) parts.add('interior', tube([V(x + dx, 1.0, z + 0.25), V(x + dx * 1.5, 0.9, z + 0.08), V(x + dx * 1.25, 0.7, z - 0.02), V(x + dx * 0.6, 0.52, z - 0.08)], 0.016, 16, 4), '#c3131a');
    }
    I.console_(parts, -0.2, 0.9, floor, { height: 0.18 });
    I.cage(parts, C, B, { za: -0.5, zb: 0.72, zc: 1.66, color: '#dfe3e6' });
    I.shelf(parts, B, 1.45, 1.74, 0.12, '#101114');
    I.innerMirror(parts, 1.4, -0.02);
    ctx.people.push({ pose: 'm06_drive', at: hip, scale: 0.96, lite: true });
    ctx.people.push({ pose: 'm01_ride', at: co, scale: 0.95, lite: true });
    for (const [pose, at, k, stripe] of [['m06_drive', hip, 0.96, '#d0141a'], ['m01_ride', co, 0.95, '#0d52c2']]) {
      const info = personInfo(pose), h = info.head;
      helmet(parts, [at[0] + h[0] * k, at[1] + h[1] * k + 0.022, at[2] + h[2] * k + 0.004], '#f1f2f4', stripe, info.look);
    }

    /* livery: two-band stripes over bonnet and roof, door numbers, flank flash */
    for (const [x0, x1, color] of [[0.08, 0.27, '#f3f4f6'], [0.3, 0.37, '#c9141b']]) {
      for (const s of [1, -1]) {
        D.one(parts, 'livery', decal(top, [[x0 * s, -2.0], [x1 * s, -2.0], [x1 * s, -0.66], [x0 * s, -0.66]], 1, 0.0045, 0.09), color);
        D.one(parts, 'livery', decal(roof, [[x0 * s, 0.06], [x1 * s, 0.06], [x1 * s, 1.26], [x0 * s, 1.26]], 1, 0.0045, 0.09), color);
      }
    }
    // the flank flash runs behind the front arch and climbs clear over the rear one
    D.two(parts, 'livery', decal(side, [[-0.78, 0.5], [0.56, 0.48], [1.0, 0.845], [1.98, 0.86], [1.98, 0.935], [0.93, 0.92], [0.44, 0.58], [-0.78, 0.58]], 1, 0.0045, 0.055), '#f3f4f6');
    D.two(parts, 'livery', decal(side, [[-2.0, 0.6], [-1.75, 0.61], [-1.77, 0.68], [-2.0, 0.66]], 1, 0.0045, 0.055), '#f3f4f6');
    D.two(parts, 'livery', decal(side, [[-0.74, 0.4], [0.6, 0.385], [0.66, 0.44], [-0.78, 0.46]], 1, 0.0045, 0.06), '#c9141b');
    D.two(parts, 'livery', decal(side, rounded([[-0.34, 0.86], [0.34, 0.86], [0.34, 0.56], [-0.34, 0.56]], 0.04), 1, 0.0075, 0.06), '#f6f6f2');
    // numbers read correctly from both sides
    for (const s of [1, -1]) {
      let cursor = -0.21;
      for (const digit of '27') {
        const poly = DIGITS[digit].map(([x, y]) => {
          const along = cursor + x * 0.17;
          return [s > 0 ? -along : along, 0.605 + y * 0.135];
        });
        const gm = decal(side, poly, 1, 0.011, 0.05);
        if (gm) {
          if (s < 0) {
            gm.scale(-1, 1, 1);
            const idx = gm.index.array;
            for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
          }
          parts.add('livery', gm, '#111215');
        }
        cursor += 0.25;
      }
    }

    /* nose: grille, lamp pod, splitter */
    D.grille(parts, front, -1, rounded([[-0.36, 0.73], [0.36, 0.73], [0.33, 0.6], [-0.33, 0.6]], 0.03), { pattern: 'mesh', frame: 'gloss' });
    D.grille(parts, front, -1, rounded([[-0.5, 0.52], [0.5, 0.52], [0.44, 0.37], [-0.44, 0.37]], 0.04), { pattern: 'mesh', spacing: 0.055, frame: 'gloss' });
    D.headlamp(parts, front, -1, rounded([[0.42, 0.66], [0.66, 0.7], [0.72, 0.77], [0.7, 0.62], [0.45, 0.6]], 0.05), {
      dots: [[0.53, 0.655, 0.032], [0.63, 0.67, 0.032]], strips: [[[0.45, 0.612], [0.68, 0.632]]],
    });
    const zp = -2.2;
    parts.add('matte', rod(V(-0.62, 0.66, zp + 0.075), V(0.62, 0.66, zp + 0.075), 0.022, 8), '#101012');
    for (const x of [-0.42, -0.145, 0.145, 0.42]) {
      D.roundLamp(parts, x, Math.abs(x) > 0.3 ? 0.72 : 0.755, zp, Math.abs(x) > 0.3 ? 0.092 : 0.105, { deep: 0.07, bezel: '#16171a', bucket: ['gloss', '#0d0e11'], lit: Math.abs(x) > 0.3, seg: 18 });
    }
    for (const x of [-0.5, 0.5]) parts.add('matte', rod(V(x, 0.66, zp + 0.075), V(x, 0.55, -2.08), 0.018, 6), '#101012');
    parts.add('matte', extrude([[-0.86, -1.9], [-0.8, -2.1], [-0.5, -2.2], [0.5, -2.2], [0.8, -2.1], [0.86, -1.9]], 0.035, { bevel: 0.006 }).rotateX(Math.PI / 2).translate(0, 0.29, 0), '#141417');
    ctx.plates.push(D.plate(parts, front, -1, 0.555, { w: 0.34, h: 0.085 }));
    D.one(parts, 'gloss', ribbon(front, [[0.24, 0.33], [0.34, 0.33]], -1, 0.035, 0.02), '#d0141a');
    D.two(parts, 'matte', ribbon(top, [[0.6, -1.95], [0.68, -1.4], [0.69, -0.72]], 1, 0.008), '#050506');
    D.two(parts, 'matte', decal(top, rounded([[0.42, -1.55], [0.6, -1.55], [0.58, -1.05], [0.44, -1.05]], 0.04), 1, 0.006), '#0a0a0c');
    for (const z of [-1.46, -1.36, -1.26, -1.16]) D.two(parts, 'gloss', ribbon(top, [[0.45, z], [0.57, z]], 1, 0.022, 0.011), '#1b1d21');
    for (const x of [-0.16, 0.16]) parts.add('metal', box(0.03, 0.012, 0.07, x, top.hit(x, -1.92, 1).p.y + 0.008, -1.92, 0), '#2b2d31');

    /* flanks, mud flaps */
    D.gaps(parts, side, [[[-0.62, 0.96], [-0.68, 0.66], [-0.62, 0.34]], [[0.56, 0.98], [0.6, 0.68], [0.54, 0.34]], [[-0.62, 0.34], [0.54, 0.34]]]);
    D.handle(parts, side, 0.4, 0.9);
    D.mirrors(parts, 1.0, 1.07, -0.42, { key: 'livery', color: '#f3f4f6', base: B.body(-0.44, 2.2), w: 0.19, h: 0.11 });
    D.two(parts, 'matte', decal(side, [[-0.86, 0.36], [0.86, 0.36], [0.86, 0.27], [-0.86, 0.27]], 1, 0.008), '#131316');
    for (const [z, x] of [[-0.82, 0.84], [1.77, 0.85]]) {
      for (const s of [1, -1]) {
        parts.add('livery', box(0.25, 0.3, 0.012, s * x, 0.235, z, 0), '#c3131a');
        parts.add('livery', box(0.25, 0.04, 0.014, s * x, 0.19, z, 0), '#f3f4f6');
      }
    }

    /* roof scoop, wing, antennae */
    const scoop = (u, v) => {
      const a = (u - 0.5) * 2, x = a * 0.19 * (1 - 0.2 * v);
      const z = 0.08 + v * 0.42;
      const base = roof.hit(x, z, 1);
      return V(x, (base ? base.p.y : 1.45) + 0.075 * (1 - Math.abs(a) ** 4) * (1 - v * v) + 0.004, z);
    };
    parts.add('livery', surface(scoop, linspace(0, 1, 14), linspace(0, 1, 8), { out: () => V(0, 1, 0), ur: [0, 1], vr: [0, 1] }), '#f3f4f6');
    parts.add('matte', surface((u, v) => {
      const p = scoop(u, 0), b = roof.hit(p.x, p.z, 1);
      return V(p.x, mix(b ? b.p.y : p.y, p.y, v), p.z + 0.004);
    }, linspace(0, 1, 14), [0, 0.5, 1], { out: () => V(0, 0, -1), ur: [0, 1], vr: [0, 1] }), '#050506');
    const wing = linspace(-0.74, 0.74, 14).map((x) => V(x, 1.475 - 0.015 * (x / 0.74) ** 2, 1.66));
    const foil = [[-0.16, -0.012], [-0.12, 0.016], [0.0, 0.028], [0.12, 0.034], [0.17, 0.03], [0.02, -0.006], [-0.16, -0.012]];
    parts.add('paint', sweep(wing, foil));
    for (const x of [-0.75, 0.75]) parts.add('gloss', box(0.016, 0.2, 0.36, x, 1.43, 1.66, 0.35), '#0e0f12');
    for (const x of [-0.3, 0.3]) parts.add('gloss', box(0.03, 0.17, 0.2, x, 1.39, 1.56, 0.3), '#0e0f12');
    parts.add('matte', rod(V(0.3, 1.42, 1.0), V(0.34, 1.82, 1.2), 0.004, 4), '#101012');

    /* tail */
    D.taillamp(parts, front, 1, rounded([[0.56, 0.99], [0.72, 0.98], [0.73, 0.74], [0.58, 0.75]], 0.04), {
      strips: [[[0.62, 0.96], [0.63, 0.78]], [[0.67, 0.955], [0.68, 0.78]]],
    });
    D.one(parts, 'gloss', decal(front, rounded([[-0.5, 0.95], [0.5, 0.95], [0.5, 0.82], [-0.5, 0.82]], 0.03), 1, 0.004), '#0b0c0f');
    ctx.plates.push(D.plate(parts, front, 1, 0.68));
    D.one(parts, 'matte', decal(front, [[-0.74, 0.56], [0.74, 0.56], [0.66, 0.4], [-0.66, 0.4]], 1, 0.006), '#101013');
    D.exhaust(parts, -0.42, 0.42, 2.06, 0.07, 1.1, { color: '#8d8578', length: 0.3 });
    D.one(parts, 'tail', ribbon(front, [[-0.05, 0.49], [0.05, 0.49]], 1, 0.045, 0.012));
    D.one(parts, 'gloss', ribbon(front, [[0.3, 0.44], [0.4, 0.44]], 1, 0.035, 0.018), '#d0141a');
    D.wipers(parts, (u, v) => [-0.66 + 0.55 * u, v * (0.985 - 0.5 * u)], C.at);
    D.calipers(parts, ctx.wheels, '#d99a00');
  },
};
