// How each kind of sign is put together: boards, frames, brackets, posts, footings, lamps.
// Every function returns a Part with its origin where the thing is fixed (wall plane or ground).
import { Part, rgb, WHITE, PAINT, WOOD, GLOSS, STEEL, IRON, ALU, CONCRETE, lit, neonGlass, lampGlass, RETRO } from './signs-geo.js';
import { SHAPES } from './signs-content.js';

const PI = Math.PI;
const warm = [1, 0.62, 0.3];
const times = (c, k) => c.map((v) => v * k);
const footing = (B, x, z, r = 0.16) => B.cyl([x, -0.5, z], [x, 0.08, z], r, r * 0.92, 10, rgb('#8d8a82'), CONCRETE, 1);

// frame of four mouldings around a w x h board whose bottom centre is the origin
function mouldings(B, w, h, t, depth, color, surf) {
  const x0 = -w / 2, x1 = w / 2;
  B.box(x0 - t, -t, 0, x1 + t, 0, depth, color, surf, 'k');
  B.box(x0 - t, h, 0, x1 + t, h + t, depth, color, surf, 'k');
  B.box(x0 - t, 0, 0, x0, h, depth, color, surf, 'ktb');
  B.box(x1, 0, 0, x1 + t, h, depth, color, surf, 'ktb');
  // a raised bead just inside catches the light
  B.near(() => {
    for (const [a, b, c, d] of [[x0, 0, x1, t * 0.3], [x0, h - t * 0.3, x1, h], [x0, 0, x0 + t * 0.3, h], [x1 - t * 0.3, 0, x1, h]]) B.box(a, b, depth * 0.6, c, d, depth * 0.82, times(color, 1.6), surf, 'k');
  });
}
const bolt = (B, x, y, z) => { // a domed head, five-sided is plenty at this size
  const head = rgb('#c9c6bd'), f = B.flat(), at = (i) => [x + Math.cos(i * 1.2566) * 0.014, y + Math.sin(i * 1.2566) * 0.014, z + 0.002];
  for (let i = 0; i < 5; i++) B.tri([x, y, z + 0.012], at(i), at(i + 1), f, f, f, head, ALU);
};

// swan-neck lamp reaching out over the top edge of a board
function lamp(B, x, y, z) {
  const metal = rgb('#22242a');
  B.tube([[x, y, z], [x, y + 0.09, z + 0.06], [x, y + 0.135, z + 0.16], [x, y + 0.13, z + 0.27]], 0.013, 3, metal, IRON);
  B.cyl([x, y + 0.155, z + 0.27], [x, y + 0.075, z + 0.33], 0.028, 0.085, 7, metal, IRON, 1);
  B.cyl([x, y + 0.079, z + 0.327], [x, y + 0.07, z + 0.334], 0.06, 0.05, 7, rgb('#ffdca8'), lampGlass(2.6), 1);
}

const FRAME = {
  wood: ['#24170d', WOOD], enamel: ['#c6cacd', ALU], metal: ['#26282b', STEEL], box: ['#b9bec2', ALU], stone: ['#8d857a', CONCRETE],
};

/* ---------------------------------------------------------------- shop fascia ---- */
export function fascia(atlas, spec, w, h, { lamps = true } = {}) {
  const B = new Part(atlas);
  const [, , cw, ch] = B.cell(spec.id), aspect = cw / ch;
  const stripes = spec.stripes;
  const bw = Math.min(w, h * aspect), bh = bw / aspect, y = (h - bh) / 2;

  if (spec.style === 'letters') {
    // channel letters: the cut-out stacked in thin layers, darker towards the wall
    const emit = spec.light === 'glow' ? 1.5 : 0;
    for (const [z, k] of [[0.022, 0.38], [0.036, 0.45], [0.05, 0.55], [0.064, 0.65]]) {
      B.face(spec.id, -bw / 2, y, bw / 2, y + bh, z, [0.45, 0.25, 0], { color: [k, k, k] });
    }
    B.face(spec.id, -bw / 2, y, bw / 2, y + bh, 0.076, [0.35, 0.25, emit]);
    B.cutShadow(spec.id, -bw / 2 + 0.035, y - 0.07, bw / 2 + 0.035, y + bh - 0.07, 0.006, 0.75);
    if (spec.light === 'glow') B.light(spec.id, -bw * 0.54, y - bh * 0.1, bw * 0.54, y + bh * 1.1, 0.01, [0.55, 0.33, 0.14], 3);
    B.near(() => { // the rail the letters are fixed to
      B.box(-bw * 0.44, y + bh * 0.3, 0, bw * 0.44, y + bh * 0.3 + 0.025, 0.022, rgb('#3a3c40'), STEEL, 'k');
    });
    return B;
  }

  const [frame, surf] = FRAME[spec.style] || FRAME.wood;
  const depth = spec.light === 'box' ? 0.14 : 0.075;
  const back = rgb(spec.style === 'box' ? '#8f9498' : '#1d1a17');
  const faceSurf = spec.light === 'box' ? lit(0.18, 0.95) : spec.light === 'lamps' ? lit(spec.style === 'enamel' ? 0.26 : spec.style === 'metal' ? 0.38 : 0.6, lamps ? 1.75 : 0) : lit(0.6, 0);
  const full = stripes ? w : bw;
  B.at(0, y, 0, 0, () => {
    B.box(-full / 2, 0, 0, full / 2, bh, depth, back, surf, 'fk');
    B.face(spec.id, -bw / 2, 0, bw / 2, bh, depth, faceSurf);
    if (stripes && w > bw + 0.01) {
      // the chain's colour bands carry on across the whole shopfront
      const bands = [[0, 0.05, stripes[0]], [0.05, 0.09, stripes[1]], [0.09, 0.84, spec.bg], [0.84, 0.895, stripes[1]], [0.895, 1, stripes[0]]];
      for (const side of [-1, 1]) {
        for (const [a, b, colour] of bands) {
          const x0 = side < 0 ? -w / 2 : bw / 2, x1 = side < 0 ? -bw / 2 : w / 2;
          const c = rgb(colour);
          B.quad([x0, a * bh, depth], [x1, a * bh, depth], [x1, b * bh, depth], [x0, b * bh, depth], c, [0.2, 0, -0.35]);
        }
      }
    }
    mouldings(B, full, bh, spec.light === 'box' ? 0.03 : 0.045, depth + 0.028, rgb(frame), surf);
    if (spec.style === 'enamel' || spec.style === 'metal') {
      B.near(() => { for (const sx of [-1, 1]) for (const sy of [0.02, 0.98]) bolt(B, sx * (full / 2 + 0.022), sy * bh, depth + 0.028); });
    }
    if (spec.light === 'lamps' && lamps) {
      const n = full > 2.6 ? 3 : 2;
      B.near(() => { for (let i = 0; i < n; i++) lamp(B, ((i + 0.5) / n - 0.5) * full * 0.92, bh + 0.02, 0.05); });
      for (let i = 0; i < n; i++) B.light('disc', ((i + 0.5) / n - 0.5) * full * 0.92 - 0.16, bh - 0.1, ((i + 0.5) / n - 0.5) * full * 0.92 + 0.16, bh + 0.22, depth + 0.3, times(warm, 0.35));
    }
    if (spec.light === 'box') B.light('disc', -full * 0.62, -bh * 0.7, full * 0.62, bh * 1.7, 0.02, times(rgb(spec.bg), 0.14));
    B.wallShadow(-full / 2 - 0.12, -0.2, full / 2 + 0.12, bh + 0.08, 0.004, 0.6);
  });
  return B;
}

/* ------------------------------------------------ flat panel: a tall sign fixed to a wall ---- */
export function panel(atlas, spec, w, h) {
  const B = new Part(atlas);
  const depth = 0.1;
  B.box(-w / 2, 0, 0, w / 2, h, depth, rgb('#2b2d31'), STEEL, 'fk');
  B.face(spec.id, -w / 2, 0, w / 2, h, depth, lit(0.25, 1.05));
  mouldings(B, w, h, 0.04, depth + 0.025, rgb('#c2a66a'), ALU);
  B.light('disc', -w * 1.4, -h * 0.1, w * 1.4, h * 1.1, 0.02, times(rgb(spec.ac), 0.2));
  B.wallShadow(-w / 2 - 0.1, -0.14, w / 2 + 0.1, h + 0.06, 0.004, 0.55);
  return B;
}

// two opposite faces of a slab standing out from a wall: each is a front-facing quad turned round,
// so neither side is ever mirrored
function twoFaces(B, x, z, fn) {
  B.at(x, 0, z, PI / 2, fn);
  B.at(-x, 0, z, -PI / 2, fn);
}

/* ------------------------------------------------- blade sign standing out from the wall ---- */
export function blade(atlas, spec, width, gap = 0.14) {
  const B = new Part(atlas);
  const h = width * 4, t = 0.075, mid = gap + width / 2, iron = rgb('#26282c');
  const enamel = spec.style === 'enamel' || spec.style === 'metal' || spec.style === 'wood';
  B.box(-t, 0, gap, t, h, gap + width, rgb(enamel ? '#2a2620' : '#c8ccd0'), enamel ? STEEL : ALU, 'lr');
  twoFaces(B, t + 0.002, mid, () => B.face(spec.id, -width / 2 + 0.012, 0.012, width / 2 - 0.012, h - 0.012, 0, spec.light === 'box' ? lit(0.18, 1.05) : lit(0.3, 1.3)));
  // rim
  for (const [a, b] of [[-0.02, 0.012], [h - 0.012, h + 0.02]]) B.box(-t - 0.012, a, gap - 0.012, t + 0.012, b, gap + width + 0.012, rgb('#1c1d20'), STEEL);
  for (const y of [0.3, h - 0.34]) { // arms and wall plates
    B.box(-0.03, y, 0, 0.03, y + 0.05, gap, iron, IRON, 'k');
    B.box(-0.09, y - 0.1, 0, 0.09, y + 0.16, 0.025, iron, IRON, 'k');
    B.near(() => { for (const sx of [-0.06, 0.06]) for (const sy of [-0.06, 0.12]) bolt(B, sx, y + sy, 0.025); });
  }
  B.near(() => { // stay running up to the wall
    B.cyl([0, h - 0.34, gap + width * 0.6], [0, h + 0.3, 0.02], 0.008, 0.008, 4, iron, IRON);
  });
  B.light('disc', -width * 1.5, -h * 0.08, width * 1.5, h * 1.08, 0.02, times(rgb(spec.light === 'box' ? spec.bg : spec.ac), 0.22));
  B.wallShadow(-0.16, -0.25, 0.16, h - 0.1, 0.004, 0.5);
  return B;
}

/* -------------------------------------------------- hanging sign on a wrought iron bracket ---- */
// origin: where the arm meets the wall
const ring = (rx, ry, n = 24) => Array.from({ length: n }, (_, i) => { const a = (i / n) * PI * 2; return [0.5 + Math.cos(a) * rx, 0.5 + Math.sin(a) * ry]; });
function shield() {
  const bez = (p0, p1, p2, p3, n) => Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n, u = 1 - t;
    return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
  });
  const i = 0.0, c = 14 / 224;
  // the same outline the painter fills, with y measured downwards
  const pts = [[i, i + c], ...bez([i, i + c], [0.25, i], [0.35, i + 20 / 224], [0.5, i], 6), ...bez([0.5, i], [0.65, i + 20 / 224], [0.75, i], [1 - i, i + c], 6),
    ...bez([1 - i, i + c], [1 - i, 0.6], [0.8, 0.82], [0.5, 1 - i], 7), ...bez([0.5, 1 - i], [0.2, 0.82], [i, 0.6], [i, i + c], 7)];
  pts.pop();
  return pts.map(([u, v]) => [u, 1 - v]).reverse();
}
const OUTLINES = { round: ring(0.497, 0.497), oval: ring(0.497, 0.378), shield: shield() };

export function hanging(atlas, spec) {
  const B = new Part(atlas);
  const iron = rgb('#1d1f22'), D = spec.shape === 'shield' ? 0.7 : 0.74, mid = 0.56, drop = 0.14;
  const pts = OUTLINES[spec.shape];
  const top = Math.max(...pts.map((p) => p[1])), y0 = -drop - top * D;
  B.box(-0.018, -0.018, 0, 0.018, 0.018, 0.98, iron, IRON, 'k');
  B.box(-0.05, -0.42, 0, 0.05, 0.1, 0.022, iron, IRON, 'k');
  B.cyl([0, -0.38, 0.02], [0, -0.01, 0.42], 0.012, 0.012, 5, iron, IRON);
  B.near(() => {
    const curl = (cy, cz, r, from, turns) => B.tube(Array.from({ length: 12 }, (_, i) => {
      const t = i / 11, a = from + t * turns * PI * 2, k = r * (1 - t * 0.72);
      return [0, cy + Math.sin(a) * k, cz + Math.cos(a) * k];
    }), 0.009, 3, iron, IRON);
    curl(-0.12, 0.13, 0.1, PI / 2, -1.3);
    curl(-0.075, 0.33, 0.055, PI / 2, 1.2);
    curl(0.06, 0.93, 0.05, -PI / 2, 1.2);
    for (const z of [mid - 0.2, mid + 0.2]) B.cyl([0, -0.015, z], [0, y0 + top * D - (spec.shape === 'round' ? 0.06 : 0.03), z], 0.006, 0.006, 4, iron, IRON);
  });
  B.at(0, y0, mid, 0, () => {
    twoFaces(B, 0.022, 0, () => B.plate(spec.id, pts, D, D, 0, lit(0.5, 1.1)));
    for (const [ry, z0] of [[PI / 2, -0.022]]) B.at(0, 0, 0, ry, () => B.rim(pts, D, D, z0, 0.022, rgb('#8a6a32'), ALU));
  });
  B.light('disc', -0.3, y0 - 0.3, 0.3, y0 + D + 0.1, 0.02, times(warm, 0.12));
  B.wallShadow(-0.1, -0.5, 0.1, 0.12, 0.004, 0.45);
  return B;
}

/* ---------------------------------------------------------------------- pavement A-board ---- */
export function aboard(atlas, spec) {
  const B = new Part(atlas);
  const w = 0.6, h = 0.9, top = 1.02, lean = 0.2, wood = rgb('#7a4f2a');
  for (const [ry, ok] of [[0, 1], [PI, 1]]) {
    if (!ok) continue;
    B.at(0, top, 0, ry, () => {
      B.at(0, 0, 0.012, 0, () => {
        B.face(spec.id, -w / 2 + 0.035, -h + 0.02, w / 2 - 0.035, -0.035, 0.012, [0.9, 0, 0]);
        // stiles, rails and legs
        B.box(-w / 2, -top + 0.02, -0.012, -w / 2 + 0.04, 0.02, 0.026, wood, WOOD);
        B.box(w / 2 - 0.04, -top + 0.02, -0.012, w / 2, 0.02, 0.026, wood, WOOD);
        B.box(-w / 2 + 0.04, -0.04, -0.012, w / 2 - 0.04, 0.02, 0.026, wood, WOOD);
        B.box(-w / 2 + 0.04, -h - 0.02, -0.012, w / 2 - 0.04, -h + 0.025, 0.026, wood, WOOD);
      }, -lean);
    });
  }
  B.near(() => { for (const x of [-0.24, 0.24]) B.cyl([x, 0.34, -0.14], [x, 0.34, 0.14], 0.006, 0.006, 4, rgb('#55565a'), STEEL); });
  B.groundShadow(0, 0, 1.0, 0.75, 0.55);
  return B;
}

/* ----------------------------------------------------------- lightbox poster on the pavement ---- */
export function cityPoster(atlas, a, b) {
  const B = new Part(atlas);
  const w = 1.12, h = 1.58, y = 0.62, body = rgb('#27332e');
  for (const x of [-0.42, 0.42]) B.cyl([x, -0.3, 0], [x, y, 0], 0.045, 0.045, 8, body, STEEL);
  B.box(-w / 2 - 0.07, y, -0.08, w / 2 + 0.07, y + h + 0.14, 0.08, body, STEEL, 'fk');
  for (const [ry, spec] of [[0, a], [PI, b]]) {
    B.at(0, y + 0.07, 0, ry, () => {
      B.face(spec.id, -w / 2, 0, w / 2, h, 0.082, lit(0.16, 0.95));
      for (const [x0, y0, x1, y1] of [[-w / 2 - 0.07, -0.07, w / 2 + 0.07, 0], [-w / 2 - 0.07, h, w / 2 + 0.07, h + 0.07], [-w / 2 - 0.07, 0, -w / 2, h], [w / 2, 0, w / 2 + 0.07, h]]) B.box(x0, y0, 0.08, x1, y1, 0.098, body, STEEL, 'k');
    });
  }
  B.box(-w / 2 - 0.1, y + h + 0.14, -0.11, w / 2 + 0.1, y + h + 0.2, 0.11, body, STEEL);
  B.pool(0, 0.5, 2.4, 1.8, [0.16, 0.15, 0.13]);
  B.pool(0, -0.5, 2.4, 1.8, [0.16, 0.15, 0.13]);
  B.groundShadow(0, 0, 1.5, 0.55, 0.6);
  return B;
}

// framed poster pasted on a wall
export function wallPoster(atlas, spec, w = 0.72) {
  const B = new Part(atlas);
  const h = w * 1.41;
  B.face(spec.id, -w / 2, 0, w / 2, h, 0.018, lit(0.8, 0));
  mouldings(B, w, h, 0.028, 0.03, rgb('#3a3f44'), STEEL);
  return B;
}

// bills on the six sides of an advertising column (radius 0.66, sides start 0.35 above the ground)
export function columnBills(atlas, specs) {
  const B = new Part(atlas);
  const inner = 0.66 * Math.cos(PI / 6);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * PI * 2;
    B.at(0, 0, 0, a + PI / 2, () => {
      for (let k = 0; k < 2; k++) B.face(specs[(i + k * 3) % specs.length].id, -0.3, 0.55 + k * 0.98, 0.3, 1.396 + k * 0.98, inner + 0.008, lit(0.6, 0.85));
    });
  }
  return B;
}

/* ------------------------------------------------------------------------------ billboard ---- */
export function billboard(atlas, spec, w, base = 2.6) {
  const B = new Part(atlas);
  const h = w / 2, steel = rgb('#565b61'), dark = rgb('#34373b');
  const posts = w > 6 ? [-w * 0.3, w * 0.3] : [-w * 0.28, w * 0.28];
  for (const x of posts) {
    B.box(x - 0.09, -1.2, -0.36, x + 0.09, base + h * 0.92, -0.18, steel, STEEL);
    B.box(x - 0.3, -0.7, -0.56, x + 0.3, 0.12, 0.02, rgb('#8d8a82'), CONCRETE);
    B.near(() => { B.cyl([x, 0.1, -0.27], [x, base - 0.15, -1.15], 0.045, 0.045, 6, steel, STEEL); });
  }
  if (base > 1.6) B.near(() => { // cross bracing
    B.cyl([posts[0], 0.3, -0.27], [posts[1], base - 0.25, -0.27], 0.025, 0.025, 4, steel, STEEL);
    B.cyl([posts[1], 0.3, -0.27], [posts[0], base - 0.25, -0.27], 0.025, 0.025, 4, steel, STEEL);
  });
  B.at(0, base, 0, 0, () => {
    B.face(spec.id, -w / 2, 0, w / 2, h, 0, lit(0.55, 0.9));
    B.box(-w / 2, 0, -0.12, w / 2, h, -0.004, rgb('#7d8288'), STEEL, 'f');
    for (const y of [h * 0.18, h * 0.5, h * 0.82]) B.box(-w / 2 + 0.05, y - 0.05, -0.18, w / 2 - 0.05, y + 0.05, -0.12, steel, STEEL);
    for (const [x0, y0, x1, y1] of [[-w / 2 - 0.09, -0.09, w / 2 + 0.09, 0], [-w / 2 - 0.09, h, w / 2 + 0.09, h + 0.09], [-w / 2 - 0.09, 0, -w / 2, h], [w / 2, 0, w / 2 + 0.09, h]]) B.box(x0, y0, -0.14, x1, y1, 0.035, dark, STEEL);
    // catwalk with its handrail and the lamps that light the face
    B.box(-w / 2, -0.8, -0.18, w / 2, -0.76, 0.62, dark, IRON);
    for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) B.box(x - 0.03, -0.78, -0.14, x + 0.03, -0.05, -0.08, dark, IRON);
    B.near(() => {
      for (let x = -w / 2 + 0.05; x <= w / 2; x += (w - 0.1) / 6) B.cyl([x, -0.77, 0.6], [x, -0.3, 0.6], 0.016, 0.016, 3, steel, STEEL);
      B.cyl([-w / 2, -0.3, 0.6], [w / 2, -0.3, 0.6], 0.018, 0.018, 3, steel, STEEL);
      for (const u of [-0.32, 0, 0.32]) {
        const x = u * w;
        B.tube([[x, -0.78, 0.6], [x, -0.7, 0.95], [x, -0.45, 1.12]], 0.022, 3, dark, IRON);
        B.box(x - 0.14, -0.49, 1.04, x + 0.14, -0.37, 1.2, dark, IRON);
        B.quad([x - 0.11, -0.369, 1.18], [x + 0.11, -0.369, 1.18], [x + 0.11, -0.369, 1.06], [x - 0.11, -0.369, 1.06], rgb('#fff1d0'), lampGlass(2.5));
      }
    });
    for (const u of [-0.32, 0, 0.32]) B.light('disc', u * w - 0.5, -0.55, u * w + 0.5, 0.4, 1.1, times(warm, 0.3));
  });
  for (const x of posts) B.groundShadow(x, -0.25, 1.1, 1.1, 0.6);
  return B;
}

/* ------------------------------------------------------------------------------ road signs ---- */
const PLATE_T = 0.014;
function roadPlate(B, spec, y) {
  const pts = SHAPES[spec.shape];
  B.at(0, y, 0, 0, () => {
    B.plate(spec.id, pts, spec.w, spec.h, PLATE_T, RETRO);
    B.backPlate(pts, spec.w, spec.h, -PLATE_T, rgb('#8e9499'), STEEL);
    B.rim(pts, spec.w, spec.h, -PLATE_T, PLATE_T, rgb('#9aa0a5'), ALU);
  });
}
function post(B, x, height, r = 0.038) {
  B.cyl([x, -0.4, -0.055], [x, height, -0.055], r, r, 8, rgb('#9a9fa4'), STEEL, 1);
  footing(B, x, -0.055, r + 0.11);
}
// plates: one or more road sign specs, stacked from the top down
export function roadSign(atlas, plates, base = 1.9) {
  const B = new Part(atlas);
  const total = plates.reduce((s, p) => s + p.h + 0.05, -0.05);
  const wide = Math.max(...plates.map((p) => p.w));
  const xs = wide > 1.3 ? [-wide * 0.3, wide * 0.3] : [0];
  let y = base + total;
  for (const spec of plates) {
    y -= spec.h;
    roadPlate(B, spec, y);
    for (const x of xs) B.near(() => { // clamps round the post
      for (const k of spec.h > 0.4 ? [0.2, 0.8] : [0.5]) {
        B.box(x - 0.07, y + spec.h * k - 0.022, -0.1, x + 0.07, y + spec.h * k + 0.022, -PLATE_T, rgb('#6f7479'), STEEL, 'f');
        bolt(B, x - 0.052, y + spec.h * k, -0.112);
        bolt(B, x + 0.052, y + spec.h * k, -0.112);
      }
    });
    y -= 0.05;
  }
  for (const x of xs) post(B, x, base + total - 0.08, wide > 1.3 ? 0.05 : 0.038);
  for (const x of xs) B.groundShadow(x, -0.055, 0.55, 0.55, 0.6);
  return B;
}

// guide board hung over the lane from a single mast standing on the verge at x = 0
export function gantry(atlas, spec, reach, clearance = 5.1) {
  const B = new Part(atlas);
  const steel = rgb('#8a9096'), top = clearance + spec.h;
  B.cyl([0, -0.6, 0], [0, top + 0.45, 0], 0.17, 0.14, 12, steel, STEEL, 1);
  footing(B, 0, 0, 0.42);
  const dir = Math.sign(reach), end = reach + (dir * spec.w) / 2 - dir * 0.3;
  for (const y of [clearance + 0.35, top - 0.3]) B.cyl([0, y, 0], [end, y, 0], 0.07, 0.07, 8, steel, STEEL, 1);
  for (let x = 0; Math.abs(x) < Math.abs(end) - 0.9; x += dir * 1.0) B.cyl([x, clearance + 0.35, 0], [x + dir * 1.0, top - 0.3, 0], 0.028, 0.028, 4, steel, STEEL);
  B.at(reach, clearance, 0.1, 0, () => {
    const pts = SHAPES.rect;
    B.plate(spec.id, pts, spec.w, spec.h, PLATE_T, RETRO);
    B.backPlate(pts, spec.w, spec.h, -PLATE_T, rgb('#8e9499'), STEEL);
    B.rim(pts, spec.w, spec.h, -PLATE_T, PLATE_T, rgb('#c9ced2'), ALU);
    B.near(() => { for (const x of [-spec.w * 0.32, 0, spec.w * 0.32]) B.box(x - 0.04, 0.06, -0.07, x + 0.04, spec.h - 0.06, -PLATE_T, rgb('#6f7479'), STEEL, 'f'); });
  });
  B.groundShadow(0, 0, 1.2, 1.2, 0.65);
  return B;
}

// street name blades crossed on top of a pole
export function streetPost(atlas, a, b) {
  const B = new Part(atlas);
  const w = 1.0, h = 0.25, y = 2.75, pole = rgb('#8f959a');
  B.cyl([0, -0.4, 0], [0, y - 0.02, 0], 0.035, 0.035, 8, pole, STEEL);
  footing(B, 0, 0, 0.13);
  for (const [spec, ry, level] of [[a, 0, y], [b, PI / 2, y + h + 0.05]]) {
    B.at(0, level, 0, ry, () => {
      for (const turn of [0, PI]) B.at(0, 0, 0, turn, () => B.face(spec.id, -w / 2, 0, w / 2, h, 0.012, RETRO));
      for (const [x0, y0, x1, y1] of [[-w / 2, -0.012, w / 2, 0], [-w / 2, h, w / 2, h + 0.012], [-w / 2 - 0.012, 0, -w / 2, h], [w / 2, 0, w / 2 + 0.012, h]]) B.box(x0, y0, -0.012, x1, y1, 0.012, pole, ALU);
      B.box(-0.05, -0.05, -0.03, 0.05, 0, 0.03, pole, STEEL);
    });
  }
  B.groundShadow(0, 0, 0.5, 0.5, 0.6);
  return B;
}

// name plate or house number screwed to a wall
export function wallPlate(atlas, id, w) {
  const B = new Part(atlas);
  const [, , cw, ch] = B.cell(id), h = w / (cw / ch);
  B.box(-w / 2, 0, 0, w / 2, h, 0.018, rgb('#2a2d31'), STEEL, 'fk');
  B.face(id, -w / 2, 0, w / 2, h, 0.018, [0.35, 0, 0]);
  B.near(() => { for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) bolt(B, x, h / 2, 0.018); });
  return B;
}

/* ------------------------------------------------------------------------------------ neon ---- */
// design comes from neon.json (strokes in cap heights, centred); w is the finished width in metres
// drop points that lie within `eps` of the line through their neighbours
function thin(p, eps) {
  if (p.length < 3) return p;
  const [ax, ay] = p[0], [bx, by] = p[p.length - 1], len = Math.hypot(bx - ax, by - ay);
  let at = 0, far = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = len < 1e-6 ? Math.hypot(p[i][0] - ax, p[i][1] - ay) : Math.abs((bx - ax) * (ay - p[i][1]) - (ax - p[i][0]) * (by - ay)) / len;
    if (d > far) { far = d; at = i; }
  }
  if (far <= eps) return [p[0], p[p.length - 1]];
  return [...thin(p.slice(0, at + 1), eps).slice(0, -1), ...thin(p.slice(at), eps)];
}

export function neon(atlas, spec, design, w, { board = true } = {}) {
  const B = new Part(atlas);
  const k = w / design.w, h = design.h * k, z = 0.085;
  if (board) {
    const m = 0.12;
    B.box(-w / 2 - m, -h / 2 - m, 0, w / 2 + m, h / 2 + m, 0.035, rgb('#17161b'), GLOSS, 'k');
    mouldingsAt(B, w + 2 * m, h + 2 * m, -h / 2 - m, 0.028, 0.05, rgb('#3a3c42'), STEEL);
    B.wallShadow(-w / 2 - m - 0.1, -h / 2 - m - 0.18, w / 2 + m + 0.1, h / 2 + m + 0.06, 0.004, 0.55);
  }
  B.near(() => {
    for (const s of design.strokes) {
      const colour = rgb(s.color), pts = thin(s.points.map(([x, y]) => [x * k, y * k, z]), 0.006);
      B.tube(pts, 0.015, 3, colour, neonGlass(2.1));
      // the glass goes back into the board at both ends
      for (const end of [pts[0], pts[pts.length - 1]]) B.cyl([end[0], end[1], 0.03], [end[0], end[1], z], 0.009, 0.009, 3, rgb('#1a1a1e'), GLOSS);
    }
  });
  const { x0, y0, x1, y1 } = design.box;
  B.light(`halo_${spec.id}`, x0 * k, y0 * k, x1 * k, y1 * k, board ? 0.04 : 0.02, [0.8, 0.8, 0.8]);
  B.light(`halo_${spec.id}`, x0 * k, y0 * k, x1 * k, y1 * k, z + 0.02, [0.35, 0.35, 0.35]);
  B.light('disc', -w * 0.95, -h * 1.6, w * 0.95, h * 1.6, 0.012, times(rgb(spec.color), 0.2));
  return B;
}
function mouldingsAt(B, w, h, y, t, depth, color, surf) {
  B.at(0, y, 0, 0, () => mouldings(B, w, h, t, depth, color, surf));
}

/* --------------------------------------------------- Japanese tenant boards, floor on floor ---- */
export function tenantStack(atlas, specs, gap = 0.14) {
  const B = new Part(atlas);
  const w = 1.15, ph = 0.36, sp = 0.035, t = 0.085, h = specs.length * (ph + sp) + sp, frame = rgb('#3b3e44');
  B.box(-t, 0, gap, t, h, gap + w + 0.07, frame, STEEL, 'lr');
  twoFaces(B, t + 0.001, gap + (w + 0.07) / 2, () => {
    B.quad([-(w + 0.07) / 2, 0, 0], [(w + 0.07) / 2, 0, 0], [(w + 0.07) / 2, h, 0], [-(w + 0.07) / 2, h, 0], frame, STEEL);
    specs.forEach((s, i) => {
      const y = sp + i * (ph + sp);
      B.face(`fl${i + 2}`, -w / 2, y, -w / 2 + 0.18, y + ph, 0.006, lit(0.3, 0.5));
      B.face(s.id, -w / 2 + 0.195, y, w / 2, y + ph, 0.006, lit(0.18, 0.95));
    });
  });
  B.box(-t - 0.03, h, gap - 0.03, t + 0.03, h + 0.06, gap + w + 0.1, rgb('#22242a'), STEEL);
  B.box(-t - 0.02, -0.04, gap - 0.02, t + 0.02, 0, gap + w + 0.09, rgb('#22242a'), STEEL);
  for (const y of [0.2, h - 0.25]) B.box(-0.035, y, 0, 0.035, y + 0.05, gap, rgb('#26282c'), IRON, 'k');
  B.light('disc', -1.5, -0.4, 1.5, h + 0.4, 0.02, [0.1, 0.09, 0.075]);
  B.wallShadow(-0.18, -0.25, 0.18, h - 0.1, 0.004, 0.5);
  return B;
}

/* ------------------------------------------------------------------- lanterns and curtains ---- */
// origin: the hook it hangs from
export function lantern(atlas, spec) {
  const B = new Part(atlas);
  const n = 12, rows = 5, R = 0.17, H = 0.4, top = -0.14;
  const radius = (t) => R * (0.62 + 0.38 * Math.sin(PI * (0.1 + t * 0.8)));
  const at = (i, j) => {
    const a = (i / n - 0.25) * PI * 2, t = j / rows, r = radius(t); // u = .25 faces front, .75 back
    return [[Math.sin(a) * r, top - H + t * H, Math.cos(a) * r], [Math.sin(a), (0.5 - t) * -0.6, Math.cos(a)]];
  };
  B.near(() => { // small things: nobody can see them from far off
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < rows; j++) {
      const [p0, n0] = at(i, j), [p1, n1] = at(i + 1, j), [p2, n2] = at(i + 1, j + 1), [p3, n3] = at(i, j + 1);
      const u0 = i / n, u1 = (i + 1) / n, v0 = j / rows, v1 = (j + 1) / rows;
      const uv = (u, v) => B.uv(spec.id, u, v);
      B.tri(p0, p1, p2, uv(u0, v0), uv(u1, v0), uv(u1, v1), WHITE, lit(0.85, 1.0), n0, n1, n2);
      B.tri(p0, p2, p3, uv(u0, v0), uv(u1, v1), uv(u0, v1), WHITE, lit(0.85, 1.0), n0, n2, n3);
    }
  }
  const black = rgb('#171310');
  B.cyl([0, top - 0.005, 0], [0, top + 0.035, 0], radius(1) + 0.012, radius(1) - 0.01, n, black, PAINT, 1);
  B.cyl([0, top - H - 0.035, 0], [0, top - H + 0.005, 0], radius(0) - 0.01, radius(0) + 0.012, n, black, PAINT, 2);
  B.cyl([0, top + 0.03, 0], [0, 0, 0], 0.006, 0.006, 4, black, IRON);
  });
  B.light('disc', -0.55, top - H - 0.35, 0.55, top + 0.35, -0.05, [0.3, 0.1, 0.035]);
  return B;
}

// origin: middle of the rod it hangs from
export function noren(atlas, spec, w = 1.5) {
  const B = new Part(atlas);
  const h = w * 0.48, nx = 16, ny = 4, rod = rgb('#4a3020');
  const wave = (u, v) => 0.035 * Math.sin(u * PI * 8 + 0.6) * (1 - v) + 0.012 * Math.sin(u * PI * 3) * (1 - v);
  const at = (i, j) => [(i / nx - 0.5) * w, -h + (j / ny) * h, wave(i / nx, j / ny)];
  B.near(() => {
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const uvs = [B.uv(spec.id, i / nx, j / ny), B.uv(spec.id, (i + 1) / nx, j / ny), B.uv(spec.id, (i + 1) / nx, (j + 1) / ny), B.uv(spec.id, i / nx, (j + 1) / ny)];
      B.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), WHITE, lit(0.9, 0.55), uvs);
    }
  }
  B.cyl([-w / 2 - 0.09, 0.012, 0], [w / 2 + 0.09, 0.012, 0], 0.017, 0.017, 6, rod, WOOD, 3);
  });
  return B;
}

/* ----------------------------------------------------------------- roadside motel pylon ---- */
export function pylon(atlas, spec) {
  const B = new Part(atlas);
  const steel = rgb('#3d4248'), ac = rgb(spec.ac), bg = rgb(spec.bg, 0.6);
  for (const x of [-0.95, 0.95]) {
    B.box(x - 0.11, -1, -0.11, x + 0.11, 5.4, 0.11, steel, STEEL);
    B.box(x - 0.34, -0.5, -0.34, x + 0.34, 0.16, 0.34, rgb('#8d8a82'), CONCRETE);
  }
  // letter board (lower part of the painted cell) and the name board above it
  for (const [y, w, h, v0, v1, emit] of [[2.25, 2.4, 0.83, 0, 0.34, 0.85], [3.4, 2.8, 1.74, 0.38, 1, 0.9]]) {
    B.box(-w / 2 - 0.07, y - 0.07, -0.16, w / 2 + 0.07, y + h + 0.07, 0.16, bg, GLOSS, 'fk');
    for (const turn of [0, PI]) {
      B.at(0, y, 0, turn, () => {
        B.face(spec.id, -w / 2, 0, w / 2, h, 0.162, lit(0.25, emit), { v0, v1 });
        for (const [x0, a, x1, b] of [[-w / 2 - 0.07, -0.07, w / 2 + 0.07, 0], [-w / 2 - 0.07, h, w / 2 + 0.07, h + 0.07], [-w / 2 - 0.07, 0, -w / 2, h], [w / 2, 0, w / 2 + 0.07, h]]) B.box(x0, a, 0.16, x1, b, 0.19, ac, GLOSS, 'k');
      });
    }
  }
  // a sweeping arrow over the top, pricked out with bulbs
  const arc = Array.from({ length: 16 }, (_, i) => { const t = i / 15; return [-1.75 + 2.6 * t, 4.4 + Math.sin(t * PI * 0.86) * 1.55, 0]; });
  B.tube(arc, 0.085, 6, ac, GLOSS);
  const end = arc[arc.length - 1];
  B.cyl([end[0] - 0.05, end[1] + 0.02, 0], [end[0] + 0.34, end[1] - 0.34, 0], 0.22, 0.001, 4, ac, GLOSS, 2);
  B.near(() => {
    const bulb = (x, y, z) => B.cyl([x, y, z], [x, y, z + 0.035], 0.032, 0.018, 6, rgb('#ffe7b0'), neonGlass(1.5), 1);
    for (let i = 1; i < arc.length; i += 1) { bulb(arc[i][0], arc[i][1], 0.082); }
    for (let x = -1.38; x <= 1.39; x += 0.23) { bulb(x, 5.175, 0.19); bulb(x, 3.335, 0.19); }
  });
  for (const x of [-1.2, 0, 1.2]) B.light('disc', x - 1.1, 3.1, x + 1.1, 5.6, 0.35, times(rgb(spec.ac), 0.12));
  B.pool(0, 1.2, 5.5, 3.6, times(rgb(spec.ac), 0.16));
  for (const x of [-0.95, 0.95]) B.groundShadow(x, 0, 1.3, 1.3, 0.65);
  return B;
}

/* --------------------------------------------------------------------------- shrine plaque ---- */
export function plaque(atlas, w, h) {
  const B = new Part(atlas);
  B.face('plq_torii', -w / 2, 0, w / 2, h, 0, [0.4, 0.2, 0.5]);
  return B;
}
