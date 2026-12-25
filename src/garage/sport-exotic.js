// Mid-engined supercar, its open-roof sister and a near-silent electric hypercar (original designs).
import { V, linspace, box, cyl, rod, extrude, decal, ribbon, rounded, sweep, surface, tube } from './sport-kit.js';
import { greenhouse, windscreen } from './sport-loft.js';
import * as D from './sport-details.js';
import * as I from './sport-cabin.js';

const spec = {
  z0: -2.2, z1: 2.18,
  wheels: { zf: -1.27, zr: 1.43, r: 0.34, rr: 0.355, W: 0.27, Wr: 0.33, xf: 0.84, xr: 0.83, gap: 0.045, style: 'blade', profile: 0.082 },
  top: [[-2.2, 0.445], [-1.95, 0.545], [-1.4, 0.675], [-1.0, 0.745], [-0.4, 0.8], [0.5, 0.88], [1.0, 0.955], [1.6, 0.985], [2.18, 0.955]],
  crest: [[-2.2, 0.6, 0.47], [-1.9, 0.755, 0.66], [-1.27, 0.82, 0.83], [-0.75, 0.775, 0.79], [-0.35, 0.76, 0.805], [0.3, 0.75, 0.845], [0.8, 0.79, 0.925], [1.43, 0.83, 1.02], [1.9, 0.8, 0.995], [2.18, 0.74, 0.945]],
  shoulder: [[-2.2, 0.72, 0.43], [-1.9, 0.9, 0.6], [-1.27, 0.99, 0.765], [-0.6, 0.905, 0.7], [0.2, 0.885, 0.715], [0.8, 0.96, 0.83], [1.43, 1.0, 0.95], [1.9, 0.975, 0.915], [2.18, 0.9, 0.87]],
  mid: [[-2.2, 0.76, 0.345], [-1.9, 0.93, 0.465], [-1.27, 0.995, 0.555], [-0.6, 0.93, 0.5], [0.2, 0.875, 0.49], [0.8, 0.945, 0.61], [1.43, 1.0, 0.72], [2.18, 0.92, 0.665]],
  low: [[-2.2, 0.75, 0.23], [-1.7, 0.935, 0.26], [-0.55, 0.85, 0.28], [0.5, 0.82, 0.29], [1.43, 0.96, 0.4], [2.18, 0.9, 0.46]],
  sill: [[-2.2, 0.72, 0.145], [-1.7, 0.89, 0.125], [0, 0.905, 0.125], [1.43, 0.93, 0.17], [2.18, 0.86, 0.33]],
  creases: [2, 3, 5], crown: 0.006, inner: 0.6, roll: 0.34,
  open: [-0.82, 0.92],
  flare: [0.02, 0.025],
  nose: { depth: 0.1, round: 0.085, rake: 0.5, bow: 0.03 },
  tail: { depth: 0.06, round: 0.055, rake: 0.1 },
};

const cab = {
  z0: -1.0, z1: 1.24, ws: -0.08, rs: 0.46, wrapF: 0.2, wrapR: 0.06,
  roof: [[-1.0, 0.79], [-0.72, 0.945], [-0.42, 1.075], [-0.1, 1.155], [0.2, 1.182], [0.5, 1.165], [0.8, 1.1], [1.24, 0.985]],
  rail: [[-1.0, 0.66], [-0.4, 0.575], [0.3, 0.555], [0.8, 0.5], [1.24, 0.44]],
  windows: [{ front: [-0.86, -0.02], rear: [0.58, 0.4] }],
  cEdge: [1.24, 0.46],
  pillars: 'black',
  roofColor: null,
};

const HIP = [-0.37, 0.275, 0.16];

function interior(ctx, o = {}) {
  const { parts, B } = ctx;
  const hip = [HIP[0] * ctx.hand, HIP[1], HIP[2]];
  const floor = 0.21;
  const { half } = I.tub(parts, B, { openA: -0.82, openB: 0.92, floor, trim: o.trim || '#1a191a' });
  I.dashboard(parts, { z: -0.76, y: 0.765, half: B.body(-0.55, 2).x - 0.03, driverX: hip[0] });
  I.steering(parts, hip, { dashZ: -0.45, scale: 0.93 });
  for (const s of [-1, 1]) I.seat(parts, s * 0.37, [s * 0.37, hip[1], hip[2]], { color: o.seat || '#171618', accent: o.accent || '#232124', stitch: o.stitch || '#c9a227', height: 0.56, lean: 0.26 });
  I.console_(parts, -0.45, 0.62, floor, { height: 0.26 });
  ctx.people.push({ pose: 'm06_drive', at: hip, scale: 0.93 });
  ctx.extras.push(() => I.screenMesh(0, 0.71, -0.415));
}

// lamps, intakes, engine deck and tail shared by the coupe and the open version
function exterior(ctx) {
  const { parts, B, front, side, top } = ctx;
  /* nose */
  D.grille(parts, front, -1, [[-0.26, 0.36], [0.26, 0.36], [0.34, 0.2], [-0.34, 0.2]], { pattern: 'mesh', frame: 'gloss' });
  for (const s of [1, -1]) {
    const poly = [[0.39, 0.37], [0.66, 0.41], [0.67, 0.23], [0.46, 0.205]].map(([x, y]) => [x * s, y]);
    D.grille(parts, front, -1, poly, { pattern: 'h', spacing: 0.05, frame: 'gloss' });
  }
  D.headlamp(parts, front, -1, rounded([[0.46, 0.475], [0.6, 0.525], [0.8, 0.64], [0.815, 0.59], [0.72, 0.505], [0.56, 0.455]], 0.02), {
    dots: [[0.6, 0.49, 0.021], [0.68, 0.53, 0.021], [0.75, 0.57, 0.018]],
    strips: [[[0.48, 0.475], [0.6, 0.512], [0.79, 0.628]], [[0.76, 0.525], [0.8, 0.595]]],
  });
  parts.add('matte', extrude([[-0.87, -2.05], [-0.8, -2.24], [-0.55, -2.34], [-0.2, -2.385], [0.2, -2.385], [0.55, -2.34], [0.8, -2.24], [0.87, -2.05]], 0.022, { bevel: 0.004 })
    .rotateX(Math.PI / 2).translate(0, 0.15, 0), '#0b0b0e');
  for (const s of [1, -1]) parts.add('matte', box(0.02, 0.07, 0.22, s * 0.845, 0.19, -2.1, 0.3), '#0b0b0e');
  ctx.plates.push(D.plate(parts, front, -1, 0.415, { w: 0.3, h: 0.075 }));
  D.two(parts, 'matte', decal(top, rounded([[0.14, -1.72], [0.4, -1.78], [0.46, -1.45], [0.24, -1.3]], 0.04), 1, 0.005), '#08080a');
  for (const z of [-1.66, -1.57, -1.48]) D.two(parts, 'gloss', ribbon(top, [[0.19, z + 0.04], [0.42, z - 0.01]], 1, 0.018, 0.01), '#191b20');
  D.one(parts, 'matte', ribbon(top, [[-0.6, -1.98], [-0.35, -2.02], [0.35, -2.02], [0.6, -1.98]], 1, 0.007), '#050506');
  D.two(parts, 'matte', ribbon(top, [[0.6, -1.98], [0.66, -1.5], [0.64, -1.05]], 1, 0.007), '#050506');

  /* flanks: deep intake ahead of the rear wheel, side skirt */
  const intake = rounded([[0.34, 0.66], [0.99, 0.78], [1.02, 0.4], [0.62, 0.33]], 0.07);
  D.two(parts, 'matte', decal(side, intake, 1, 0.005), '#040405');
  for (const y of [0.45, 0.53, 0.61]) D.two(parts, 'gloss', ribbon(side, [[0.55 + (y - 0.45) * -0.6, y], [0.98, y + 0.05]], 1, 0.026, 0.012), '#1a1c21');
  D.two(parts, 'paint', ribbon(side, [[0.3, 0.68], [0.7, 0.75], [1.06, 0.81]], 1, 0.035, 0.022));
  D.two(parts, 'gloss', decal(side, [[-0.85, 0.24], [0.95, 0.27], [0.95, 0.14], [-0.85, 0.14]], 1, 0.007), '#0a0a0d');
  D.gaps(parts, side, [[[-0.62, 0.8], [-0.72, 0.5], [-0.66, 0.25]], [[0.3, 0.84], [0.36, 0.66], [0.56, 0.33]], [[-0.66, 0.25], [0.56, 0.3]]]);
  D.handle(parts, side, 0.18, 0.76);
  D.mirrors(parts, 1.0, 0.91, -0.55, { w: 0.19, h: 0.085, base: B.body(-0.58, 2.2) });

  /* tail */
  D.one(parts, 'matte', decal(front, rounded([[-0.82, 0.87], [0.82, 0.87], [0.78, 0.68], [-0.78, 0.68]], 0.03), 1, 0.004), '#07070a');
  for (let y = 0.71; y < 0.8; y += 0.035) D.one(parts, 'gloss', ribbon(front, [[-0.4, y], [0.4, y]], 1, 0.012, 0.01), '#1c1e22');
  D.one(parts, 'tail', ribbon(front, [[-0.79, 0.852], [-0.4, 0.858], [0.4, 0.858], [0.79, 0.852]], 1, 0.016, 0.012));
  D.two(parts, 'tail', ribbon(front, [[0.48, 0.73], [0.55, 0.79], [0.72, 0.8]], 1, 0.022, 0.012));
  D.two(parts, 'tail', ribbon(front, [[0.56, 0.72], [0.62, 0.755], [0.74, 0.757]], 1, 0.016, 0.012));
  ctx.plates.push(D.plate(parts, front, 1, 0.58, { w: 0.38, h: 0.1 }));
  D.one(parts, 'matte', decal(front, [[-0.8, 0.49], [0.8, 0.49], [0.68, 0.34], [-0.68, 0.34]], 1, 0.006), '#0a0a0d');
  for (const x of [-0.56, -0.38, -0.2, 0.2, 0.38, 0.56]) parts.add('matte', box(0.014, 0.14, 0.26, x, 0.33, 2.14, 0), '#121215');
  for (const s of [1, -1]) D.exhaust(parts, s * 0.1, 0.43, 2.25, 0.06, 1.0);

  /* lamps over the engine cover: louvres following the deck */
  for (let i = 0; i < 6; i++) {
    const z = 1.34 + i * 0.105;
    const pts = linspace(-0.42 + i * 0.012, 0.42 - i * 0.012, 8).map((x) => {
      const h = top.hit(x, z, 1);
      return V(x, (h ? h.p.y : 0.97) + 0.006, z);
    });
    parts.add('gloss', sweep(pts, [[-0.035, -0.004], [-0.035, 0.004], [0.03, 0.022], [0.038, 0.012], [-0.035, -0.004]]), '#0c0d10');
  }
  D.two(parts, 'matte', ribbon(top, [[0.5, 1.28], [0.52, 1.7], [0.44, 1.98]], 1, 0.008), '#050506');
}

export const supercar = {
  id: 'sieu-xe',
  seats: 2,
  name: 'Siêu xe động cơ giữa',
  category: 'Siêu xe',
  colors: ['#f2b705', '#c8102e', '#0b63b8', '#e8e9ec', '#f25c05', '#101114', '#3f7d3a'],
  finish: 'metallic',
  length: 4.6,
  speed: 100,
  sound: 'sport',
  hood: [-0.34, 1.5, 0.15],
  plate: 'CHILL·88',
  shadow: { length: 4.6, width: 1.98, zf: -1.27, zr: 1.43, xw: 0.83 },
  spec, cab,
  build(ctx) {
    const { parts, C } = ctx;
    greenhouse(parts, C);
    interior(ctx);
    I.shelf(parts, ctx.B, 0.62, 0.95, 0.04);
    I.innerMirror(parts, 1.14, -0.02);
    exterior(ctx);
    // fixed carbon wing on two swan-neck stays
    const wing = linspace(-0.84, 0.84, 16).map((x) => V(x, 1.135 - 0.02 * (x / 0.84) ** 2, 2.08));
    parts.add('gloss', sweep(wing, [[-0.13, -0.004], [-0.1, 0.012], [0.0, 0.022], [0.1, 0.016], [0.13, 0.002], [0.0, -0.008], [-0.13, -0.004]]), '#0c0d10');
    for (const s of [1, -1]) {
      parts.add('gloss', box(0.012, 0.09, 0.3, s * 0.85, 1.11, 2.08, 0.4), '#0c0d10');
      parts.add('gloss', tube([V(s * 0.42, 0.96, 1.9), V(s * 0.42, 1.09, 1.95), V(s * 0.42, 1.15, 2.05)], 0.016, 12, 6), '#111215');
    }
    D.wipers(parts, (u, v) => [-1.0 + 0.8 * u, v * (0.985 - 0.5 * u)], C.at);
    D.calipers(parts, ctx.wheels, '#e9b200');
  },
};

export const spider = {
  id: 'sieu-xe-mui-tran',
  seats: 2,
  name: 'Siêu xe mui trần',
  category: 'Mui trần',
  colors: ['#1fa7c9', '#c8102e', '#f2f2ee', '#f2b705', '#7a1f8a', '#161719'],
  finish: 'pearl',
  length: 4.6,
  speed: 90,
  sound: 'sport',
  hood: [-0.34, 1.45, 0.3],
  plate: 'CHILL·08',
  shadow: supercar.shadow,
  spec: { ...spec, wheels: { ...spec.wheels, style: 'twin', rim: { color: '#c9ccd2' } } },
  cab: { ...cab, ws: -0.3, tTop: 0.47, roof: [[-1.0, 0.79], [-0.72, 0.94], [-0.45, 1.06], [-0.28, 1.12], [0, 1.14]] },
  build(ctx) {
    const { parts, C, B, top } = ctx;
    windscreen(parts, C, { frame: 'gloss', radius: 0.022 });
    interior(ctx, { seat: '#8a3b1d', accent: '#a04a24', stitch: '#f0e2c8', trim: '#6d2f18' });
    I.shelf(parts, B, 0.55, 0.95, 0.05, '#141315');
    I.innerMirror(parts, 1.09, -0.3);
    exterior(ctx);
    // twin fairings flowing back from the seats
    for (const s of [1, -1]) {
      const x = s * 0.37;
      const fairing = surface((u, v) => {
        const a = (u - 0.5) * Math.PI;
        const h = 0.2 * (1 - v) ** 1.4 + 0.012, w = 0.19 - 0.08 * v;
        const z = 0.56 + v * 0.95;
        const base = top.hit(x, Math.max(z, 0.95), 1);
        const y = base ? base.p.y - 0.015 : 0.9;
        return V(x + Math.sin(a) * w, y - 0.03 + Math.cos(a) * h, z);
      }, linspace(0, 1, 14), linspace(0, 1, 10), { out: (p) => V(p.x - x, 1, 0), ur: [0, 1], vr: [0, 1] });
      parts.add('paint', fairing);
      parts.add('matte', tube(linspace(-0.5, 0.5, 14).map((t) => V(x + Math.sin(t * Math.PI) * 0.19, 0.87 + Math.cos(t * Math.PI) * 0.21, 0.56)), 0.018, 24, 6), '#101012');
    }
    D.wipers(parts, (u, v) => [-1.0 + 0.65 * u, v * (0.985 - 0.45 * u)], C.at);
    D.calipers(parts, ctx.wheels, '#e9b200');
  },
};

export const electric = {
  id: 'sieu-xe-dien',
  seats: 2,
  name: 'Siêu xe điện',
  category: 'Siêu xe',
  colors: ['#dfe7ee', '#1c6fd1', '#14b8a6', '#2a2d33', '#8b1e3f', '#cfd2d6'],
  finish: 'pearl',
  length: 4.65,
  speed: 100,
  sound: 'electric',
  hood: [-0.34, 1.48, 0.1],
  plate: 'ĐIỆN·01',
  shadow: { length: 4.65, width: 1.98, zf: -1.36, zr: 1.42, xw: 0.84 },
  spec: {
    z0: -2.2, z1: 2.22,
    wheels: { zf: -1.36, zr: 1.42, r: 0.35, W: 0.27, Wr: 0.31, xf: 0.84, gap: 0.04, style: 'aero', profile: 0.078 },
    top: [[-2.2, 0.5], [-1.95, 0.61], [-1.4, 0.72], [-0.95, 0.78], [-0.3, 0.83], [0.6, 0.89], [1.2, 0.93], [1.8, 0.91], [2.22, 0.86]],
    crest: [[-2.2, 0.58, 0.51], [-1.9, 0.74, 0.69], [-1.36, 0.81, 0.82], [-0.75, 0.775, 0.79], [-0.3, 0.765, 0.8], [0.4, 0.75, 0.835], [0.9, 0.77, 0.89], [1.42, 0.8, 0.96], [1.9, 0.77, 0.93], [2.22, 0.7, 0.86]],
    shoulder: [[-2.2, 0.7, 0.47], [-1.9, 0.89, 0.62], [-1.36, 0.985, 0.76], [-0.6, 0.915, 0.69], [0.2, 0.9, 0.7], [0.9, 0.95, 0.78], [1.42, 0.995, 0.88], [1.9, 0.96, 0.84], [2.22, 0.86, 0.78]],
    mid: [[-2.2, 0.74, 0.38], [-1.9, 0.93, 0.49], [-1.36, 0.99, 0.55], [-0.6, 0.945, 0.49], [0.2, 0.93, 0.49], [0.9, 0.97, 0.57], [1.42, 1.0, 0.66], [2.22, 0.89, 0.62]],
    low: [[-2.2, 0.73, 0.26], [-1.7, 0.92, 0.27], [-0.55, 0.9, 0.27], [0.5, 0.9, 0.28], [1.42, 0.965, 0.38], [2.22, 0.87, 0.45]],
    sill: [[-2.2, 0.7, 0.16], [-1.7, 0.88, 0.13], [0, 0.915, 0.13], [1.42, 0.93, 0.18], [2.22, 0.83, 0.32]],
    creases: [3, 5], crown: 0.004, inner: 0.6, roll: 0.3,
    open: [-0.86, 1.18],
    flare: [0.02, 0.02],
    archTrim: ['gloss', '#0a0b0d', 0.02],
    nose: { depth: 0.14, round: 0.12, rake: 0.45, bow: 0.04 },
    tail: { depth: 0.08, round: 0.08, rake: 0.2 },
  },
  cab: {
    z0: -1.06, z1: 1.55, ws: -0.02, rs: 0.5, wrapF: 0.22, wrapR: 0.1, dome: 0.045,
    roof: [[-1.06, 0.79], [-0.75, 0.96], [-0.4, 1.1], [-0.05, 1.175], [0.3, 1.19], [0.65, 1.165], [1.0, 1.09], [1.55, 0.935]],
    rail: [[-1.06, 0.66], [-0.4, 0.56], [0.3, 0.55], [0.9, 0.47], [1.55, 0.34]],
    windows: [{ front: [-0.9, 0.04], rear: [0.62, 0.45] }, { front: [0.7, 0.5], rear: [1.1, 0.53], tint: 1 }],
    pillars: 'black',
    roofColor: '#0a0c10',
  },
  build(ctx) {
    const { parts, B, C, front, side, top } = ctx;
    greenhouse(parts, C);
    const p = [-0.37 * ctx.hand, 0.33, 0.14];
    const floor = 0.21;
    const { half } = I.tub(parts, B, { openA: -0.86, openB: 1.18, floor, trim: '#d9d7d2', lower: '#242629', ledge: '#2a2c30' });
    I.dashboard(parts, { z: -0.8, y: 0.775, half: B.body(-0.58, 2).x - 0.03, driverX: p[0], top: '#22252a', face: '#d4d2cc', trim: '#2b2e33' });
    I.steering(parts, p, { dashZ: -0.5, scale: 0.95 });
    for (const s of [-1, 1]) I.seat(parts, s * 0.37, [s * 0.37, p[1], p[2]], { color: '#d8d5cf', accent: '#c7c4be', stitch: '#2c6e8f', height: 0.56, lean: 0.27 });
    I.console_(parts, -0.48, 0.66, floor, { height: 0.2, color: '#2a2d32', knob: '#7fd3e8' });
    I.shelf(parts, B, 0.75, 1.2, 0.05, '#1a1c1f');
    I.innerMirror(parts, 1.15, 0.02);
    ctx.people.push({ pose: 'f04_drive', at: p, scale: 0.95 });
    ctx.extras.push(() => I.screenMesh(0, 0.735, -0.45));

    // closed nose with a thin light signature
    D.one(parts, 'head', ribbon(front, [[-0.52, 0.5], [-0.2, 0.47], [0.2, 0.47], [0.52, 0.5]], -1, 0.014, 0.01));
    D.headlamp(parts, front, -1, rounded([[0.5, 0.5], [0.78, 0.625], [0.8, 0.585], [0.57, 0.47]], 0.015), {
      dots: [[0.62, 0.522, 0.017], [0.68, 0.55, 0.017], [0.74, 0.58, 0.015]], strips: [[[0.52, 0.505], [0.78, 0.617]]], stripWidth: 0.011,
    });
    D.grille(parts, front, -1, rounded([[-0.56, 0.33], [0.56, 0.33], [0.48, 0.2], [-0.48, 0.2]], 0.04), { pattern: 'h', spacing: 0.038, frame: 'gloss' });
    for (const s of [1, -1]) D.one(parts, 'matte', decal(front, rounded([[0.6, 0.41], [0.68, 0.43], [0.69, 0.24], [0.62, 0.23]], 0.02).map(([x, y]) => [x * s, y]), -1, 0.009, 0.02), '#050507');
    parts.add('matte', extrude([[-0.86, -2.02], [-0.76, -2.24], [-0.5, -2.34], [0, -2.385], [0.5, -2.34], [0.76, -2.24], [0.86, -2.02]], 0.022, { bevel: 0.004 })
      .rotateX(Math.PI / 2).translate(0, 0.155, 0), '#0b0b0e');
    ctx.plates.push(D.plate(parts, front, -1, 0.4, { w: 0.3, h: 0.075 }));
    D.two(parts, 'matte', ribbon(top, [[0.52, -2.04], [0.64, -1.5], [0.66, -1.0]], 1, 0.007), '#050506');

    D.two(parts, 'gloss', decal(side, [[-0.9, 0.25], [0.95, 0.26], [0.95, 0.14], [-0.9, 0.14]], 1, 0.007), '#0a0a0d');
    D.two(parts, 'matte', decal(side, rounded([[0.66, 0.6], [1.0, 0.68], [0.98, 0.34], [0.8, 0.34]], 0.08), 1, 0.005), '#060709');
    D.two(parts, 'head', ribbon(side, [[-0.66, 0.295], [0.66, 0.3]], 1, 0.008, 0.012));
    D.gaps(parts, side, [[[-0.66, 0.8], [-0.76, 0.5], [-0.68, 0.27]], [[0.52, 0.84], [0.6, 0.6], [0.66, 0.28]], [[-0.68, 0.27], [0.66, 0.28]]]);
    D.two(parts, 'paint', ribbon(side, [[0.2, 0.745], [0.36, 0.75]], 1, 0.025, 0.012));
    D.mirrors(parts, 1.0, 0.9, -0.6, { w: 0.17, h: 0.065, d: 0.09, key: 'gloss', color: '#0b0c0f', base: B.body(-0.62, 2.2) });

    D.one(parts, 'gloss', decal(front, rounded([[-0.8, 0.83], [0.8, 0.83], [0.76, 0.68], [-0.76, 0.68]], 0.05), 1, 0.004), '#0a0608');
    D.one(parts, 'tail', ribbon(front, [[-0.78, 0.8], [-0.5, 0.815], [0, 0.82], [0.5, 0.815], [0.78, 0.8]], 1, 0.02, 0.012));
    D.two(parts, 'tail', ribbon(front, [[0.78, 0.8], [0.72, 0.715], [0.55, 0.71]], 1, 0.012, 0.012));
    ctx.plates.push(D.plate(parts, front, 1, 0.55, { w: 0.38, h: 0.1 }));
    D.one(parts, 'matte', decal(front, [[-0.8, 0.45], [0.8, 0.45], [0.66, 0.33], [-0.66, 0.33]], 1, 0.006), '#0a0a0d');
    for (const x of [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5]) parts.add('matte', box(0.014, 0.13, 0.24, x, 0.31, 2.18, 0), '#121215');
    D.one(parts, 'tail', ribbon(front, [[-0.04, 0.39], [0.04, 0.39]], 1, 0.028, 0.012));
    // full-width ducktail
    const lip = linspace(-0.76, 0.76, 20).map((x) => {
      const z = 2.14 - 0.08 * (x / 0.76) ** 2;
      const h = top.hit(x, z, 1);
      return V(x, h ? h.p.y : 0.86, z);
    });
    parts.add('paint', sweep(lip, [[-0.14, -0.006], [-0.02, 0.012], [0.07, 0.04], [0.095, 0.034], [0.08, -0.02]], { taper: (t) => Math.min(1, Math.sin(t * Math.PI) * 3 + 0.05) }));
    D.wipers(parts, (u, v) => [-1.06 + 0.85 * u, v * (0.985 - 0.5 * u)], C.at);
    D.calipers(parts, ctx.wheels, '#19b6c9');
  },
};
