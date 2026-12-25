// Front-engined 2+2 fastback sports coupe (original design).
import { V, linspace, box, extrude, decal, ribbon, moulding, rounded, sweep, surface } from './sport-kit.js';
import { greenhouse } from './sport-loft.js';
import * as D from './sport-details.js';
import * as I from './sport-cabin.js';
import { helmet } from './sport-people.js';

export const coupe = {
  id: 'coupe-the-thao',
  seats: 4,
  name: 'Coupe thể thao',
  category: 'Xe thể thao',
  colors: ['#9b0f17', '#0d3f7d', '#e9eaec', '#14161a', '#d97a0b', '#4d5660'],
  finish: 'metallic',
  length: 4.45,
  speed: 90,
  sound: 'sport',
  hood: [-0.34, 1.66, 0.2],
  shadow: { length: 4.45, width: 1.86, zf: -1.33, zr: 1.29, xw: 0.79 },

  spec: {
    z0: -2.12, z1: 2.12,
    wheels: { zf: -1.33, zr: 1.29, r: 0.34, W: 0.25, Wr: 0.27, xf: 0.79, gap: 0.05, style: 'twin' },
    top: [[-2.12, 0.6], [-1.9, 0.69], [-1.4, 0.785], [-0.8, 0.865], [-0.5, 0.885], [0.5, 0.9], [1.3, 0.94], [1.75, 0.955], [2.12, 0.94]],
    crest: [[-2.12, 0.55, 0.6], [-1.85, 0.69, 0.745], [-1.33, 0.76, 0.85], [-0.8, 0.745, 0.875], [-0.4, 0.735, 0.895], [0.4, 0.73, 0.91], [1.29, 0.75, 0.975], [1.7, 0.72, 0.98], [2.12, 0.66, 0.94]],
    shoulder: [[-2.12, 0.66, 0.535], [-1.85, 0.835, 0.675], [-1.33, 0.93, 0.8], [-0.7, 0.858, 0.785], [0.2, 0.853, 0.795], [0.8, 0.9, 0.84], [1.29, 0.945, 0.905], [1.75, 0.9, 0.885], [2.12, 0.8, 0.845]],
    mid: [[-2.12, 0.7, 0.44], [-1.85, 0.87, 0.55], [-1.33, 0.94, 0.63], [-0.7, 0.912, 0.6], [0.2, 0.902, 0.59], [0.8, 0.93, 0.62], [1.29, 0.96, 0.69], [1.75, 0.92, 0.67], [2.12, 0.83, 0.665]],
    low: [[-2.12, 0.69, 0.28], [-1.85, 0.862, 0.29], [-0.7, 0.868, 0.285], [0.7, 0.872, 0.295], [1.75, 0.89, 0.41], [2.12, 0.81, 0.47]],
    sill: [[-2.12, 0.66, 0.2], [-1.85, 0.825, 0.18], [-0.7, 0.875, 0.17], [0.9, 0.875, 0.18], [1.75, 0.86, 0.265], [2.12, 0.78, 0.345]],
    open: [-0.54, 1.46],
    flare: [0.015, 0.02],
    nose: { depth: 0.11, round: 0.1, rake: 0.3, bow: 0.02 },
    tail: { depth: 0.07, round: 0.065, rake: 0.14 },
  },

  cab: {
    z0: -0.72, z1: 1.64, ws: -0.02, rs: 0.66, wrapF: 0.14, wrapR: 0.1,
    roof: [[-0.72, 0.885], [-0.45, 1.065], [-0.2, 1.2], [0.05, 1.29], [0.35, 1.318], [0.65, 1.3], [0.95, 1.225], [1.3, 1.095], [1.64, 0.955]],
    rail: [[-0.72, 0.66], [-0.3, 0.605], [0.3, 0.595], [0.8, 0.565], [1.2, 0.505], [1.64, 0.46]],
    windows: [
      { front: [-0.6, 0.08], rear: [0.43, 0.46] },
      { front: [0.52, 0.55], rear: [1.14, 0.63], tint: 1 },
    ],
    bPillar: 'black',
  },

  build(ctx) {
    const { parts, B, C, front, side, top } = ctx;
    greenhouse(parts, C);

    /* ---- interior ---- */
    const hip = [-0.37 * ctx.hand, 0.355, 0.34];
    const floor = 0.27;
    const { half } = I.tub(parts, B, { openA: -0.54, openB: 1.46, floor, trim: '#1c1a1a' });
    I.dashboard(parts, { z: -0.55, y: 0.845, half: B.body(-0.4, 2).x - 0.03, driverX: hip[0] });
    I.steering(parts, hip, { dashZ: -0.25, scale: 0.96 });
    I.seat(parts, hip[0], hip, { color: '#1b191a', accent: '#262225', stitch: '#a3282e' });
    I.seat(parts, -hip[0], hip, { color: '#1b191a', accent: '#262225', stitch: '#a3282e' });
    for (const x of [-0.34, 0.34]) I.seat(parts, x, [x, 0.46, 0.92], { color: '#1b191a', sport: false, height: 0.44, headrest: false, lean: 0.34 });
    I.console_(parts, -0.25, 0.75, floor);
    I.shelf(parts, B, 1.18, 1.48, 0.06);
    I.innerMirror(parts, 1.27, 0.02);
    ctx.people.push({ pose: 'm06_drive', at: hip, scale: 0.96 });
    ctx.extras.push(() => I.screenMesh(0, 0.8, -0.205));

    /* ---- nose ---- */
    D.grille(parts, front, -1, [[-0.36, 0.45], [0.36, 0.45], [0.43, 0.35], [0.31, 0.255], [-0.31, 0.255], [-0.43, 0.35]], { pattern: 'mesh', frame: 'gloss' });
    for (const s of [1, -1]) {
      const poly = [[0.47, 0.4], [0.65, 0.44], [0.67, 0.27], [0.53, 0.255]].map(([x, y]) => [x * s, y]);
      D.grille(parts, front, -1, poly, { pattern: 'h', spacing: 0.04, frame: 'gloss' });
    }
    D.headlamp(parts, front, -1, rounded([[0.37, 0.515], [0.52, 0.578], [0.73, 0.648], [0.755, 0.6], [0.66, 0.53], [0.48, 0.498]], 0.025), {
      dots: [[0.5, 0.532, 0.026], [0.585, 0.56, 0.026]],
      strips: [[[0.41, 0.52], [0.53, 0.572], [0.71, 0.638]], [[0.64, 0.538], [0.73, 0.595]]],
    });
    D.one(parts, 'matte', decal(front, [[-0.7, 0.245], [0.7, 0.245], [0.62, 0.2], [-0.62, 0.2]], -1, 0.004), '#08080a');
    // front splitter
    const lip = [[-0.84, -1.98], [-0.78, -2.16], [-0.58, -2.27], [-0.25, -2.325], [0.25, -2.325], [0.58, -2.27], [0.78, -2.16], [0.84, -1.98]];
    parts.add('matte', extrude(lip, 0.024, { bevel: 0.004 }).rotateX(Math.PI / 2).translate(0, 0.195, 0), '#0c0c0f');
    ctx.plates.push(D.plate(parts, front, -1, 0.52, { w: 0.34, h: 0.085 }));

    /* ---- hood and flanks ---- */
    D.two(parts, 'matte', ribbon(top, [[0.6, -1.98], [0.66, -1.5], [0.69, -0.9], [0.7, -0.66]], 1, 0.008), '#050506');
    D.two(parts, 'matte', ribbon(top, [[0, -2.02], [0.35, -2.015], [0.6, -1.98]], 1, 0.008), '#050506');
    D.two(parts, 'matte', decal(top, rounded([[0.22, -1.3], [0.42, -1.34], [0.46, -0.98], [0.3, -0.96]], 0.04), 1, 0.005), '#09090b');
    for (const z of [-1.24, -1.16, -1.08]) D.two(parts, 'gloss', ribbon(top, [[0.26, z], [0.43, z - 0.02]], 1, 0.016, 0.009), '#1d2025');
    D.gaps(parts, side, [[[-0.52, 0.885], [-0.57, 0.6], [-0.5, 0.27]], [[0.62, 0.9], [0.67, 0.62], [0.57, 0.27]], [[-0.5, 0.265], [0.57, 0.265]]]);
    D.two(parts, 'matte', decal(side, rounded([[-0.93, 0.66], [-0.84, 0.69], [-0.79, 0.42], [-0.91, 0.41]], 0.02), 1, 0.005), '#060608');
    D.two(parts, 'metal', ribbon(side, [[-0.855, 0.675], [-0.815, 0.43]], 1, 0.016, 0.01), '#9ba1a9');
    D.handle(parts, side, 0.44, 0.755);
    D.two(parts, 'matte', ribbon(side, [[-0.88, 0.232], [0.86, 0.24]], 1, 0.02, 0.007), '#08080a');
    D.mirrors(parts, 0.98, 0.985, -0.42, { base: B.body(-0.44, 2.15) });

    /* ---- tail ---- */
    D.one(parts, 'gloss', decal(front, rounded([[-0.77, 0.875], [0.77, 0.875], [0.74, 0.745], [-0.74, 0.745]], 0.03), 1, 0.004), '#0d0608');
    D.taillamp(parts, front, 1, rounded([[0.42, 0.862], [0.74, 0.87], [0.71, 0.762], [0.45, 0.765]], 0.03), {
      strips: [[[0.45, 0.845], [0.72, 0.85]], [[0.72, 0.85], [0.69, 0.785]], [[0.48, 0.79], [0.66, 0.792]]],
    });
    D.one(parts, 'tail', ribbon(front, [[-0.42, 0.835], [0.42, 0.835]], 1, 0.016, 0.012));
    ctx.plates.push(D.plate(parts, front, 1, 0.62));
    D.one(parts, 'matte', decal(front, [[-0.72, 0.5], [0.72, 0.5], [0.62, 0.36], [-0.62, 0.36]], 1, 0.006), '#0a0a0d');
    for (const x of [-0.25, -0.085, 0.085, 0.25]) parts.add('matte', box(0.014, 0.1, 0.16, x, 0.37, 2.16, 0.2), '#141417');
    for (const s of [1, -1]) D.exhaust(parts, s * 0.47, 0.43, 2.215, 0.052, 1.35);
    D.one(parts, 'tail', ribbon(front, [[-0.04, 0.45], [0.04, 0.45]], 1, 0.03, 0.01));
    // lip spoiler following the deck
    const lipPath = linspace(-0.72, 0.72, 24).map((x) => {
      const z = 2.06 - 0.06 * (x / 0.72) ** 2;
      const h = top.hit(x, z, 1);
      return V(x, h ? h.p.y : 0.93, z);
    });
    parts.add('paint', sweep(lipPath, [[-0.12, -0.006], [-0.02, 0.014], [0.06, 0.04], [0.085, 0.036], [0.07, -0.02]], { taper: (t) => Math.min(1, Math.sin(t * Math.PI) * 3 + 0.05) }));
    // high-mounted brake light and antenna fin
    parts.add('tail', box(0.2, 0.012, 0.016, 0, C.at(1.2, 0).y + 0.012, 1.2, 0.2));
    parts.add('gloss', extrude([[0.02, 0], [0.19, 0], [0.19, 0.075], [0.15, 0.082]], 0.022, { bevel: 0.006 }).rotateY(-Math.PI / 2).translate(0, C.at(0.95, 0).y - 0.012, 0.82), '#08080a');

    D.wipers(parts, (u, v) => {
      const t = 0.985 + (0.45 - 0.985) * u;
      return [-0.72 + 0.7 * u, v * t];
    }, C.at);
    D.calipers(parts, ctx.wheels);
  },
};
