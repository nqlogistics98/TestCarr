// Tyres and rim designs. A wheel is built with its axle along x and its outer face towards +x.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, lathe, tint, clean, disc, extrude, cyl, box, rod, torus } from './sport-kit.js';

const polar = (rad, a, x = 0) => V(x, rad * Math.cos(a), rad * Math.sin(a));

function colorBy(g, fn) {
  const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.set(fn(Math.hypot(p.getY(i), p.getZ(i)), p.getX(i)));
    a.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

function tyre({ R, W, rimR, whitewall, letter, tread = 'road' }) {
  const h = R - rimR, w = W / 2;
  const wall = [
    [rimR - 0.004, w * 0.7], [rimR + 0.012, w * 0.86], [rimR + h * 0.17, w * 0.94], [rimR + h * 0.2, w * 0.99], [rimR + h * 0.27, w * 0.96],
    [rimR + h * 0.3, w], [rimR + h * 0.55, w * 1.015], [rimR + h * 0.74, w * 0.985], [R - h * 0.14, w * 0.92], [R - 0.006, w * 0.82], [R, w * 0.7],
  ];
  // circumferential grooves across the tread
  const crown = [];
  const grooves = tread === 'slick' ? [] : [w * 0.42, 0, -w * 0.42];
  for (const g of grooves) crown.push([R, g + 0.008], [R - 0.012, g + 0.005], [R - 0.012, g - 0.005], [R, g - 0.008]);
  const profile = [
    ...wall.map(([r, a]) => [r, -a]),
    ...crown.slice().reverse().map(([r, a]) => [r, a]),
    ...wall.slice().reverse(),
  ].sort(() => 0);
  const outer = lathe(profile, 36);
  const white = new THREE.Color('#e9e6da');
  colorBy(outer, (rad, x) => {
    if (whitewall && x > 0 && rad > rimR + h * 0.18 && rad < rimR + h * (whitewall === 'thin' ? 0.3 : 0.62)) return white;
    if (letter && x > 0 && rad > rimR + h * 0.53 && rad < rimR + h * 0.62) return '#c9c7bf';
    return rad > R - 0.02 ? '#141416' : '#1a1a1d';
  });
  const parts = [outer];
  // tread blocks: fine sipes for road tyres, open knobs for gravel
  const count = tread === 'gravel' ? 22 : 32;
  if (tread !== 'slick') {
    for (let i = 0; i < count; i++) {
      for (const x of [-0.7, -0.22, 0.22, 0.7]) {
        if (tread !== 'gravel' && Math.abs(x) < 0.3) continue;
        const a = ((i + (x > 0 ? 0.5 : 0) + Math.abs(x)) / count) * Math.PI * 2;
        const g = tread === 'gravel'
          ? box(W * 0.2, 0.014, ((R * Math.PI * 2) / count) * 0.6, x * w, R + 0.001, 0, 0)
          : box(W * 0.26, 0.004, 0.008, x * w, R - 0.0008, 0, 0);
        parts.push(tint(g.rotateX(a), tread === 'gravel' ? '#19191b' : '#050506'));
      }
    }
  }
  const well = disc(rimR + 0.006, 32).rotateY(Math.PI / 2).translate(-w * 0.55, 0, 0);
  parts.push(tint(well, '#08080a'));
  return mergeGeometries(parts.map((g) => clean(g)));
}

/* ---------- rim pieces ---------- */
// spoke drawn in (across, radial), then dished: face(r) gives the axial position at radius r
function spoke(shape, depth, face, angle, color, bevel = 0.005) {
  const g = extrude(shape, depth, { bevel, seg: 1 });
  g.rotateY(Math.PI / 2); // across -> -z, extrusion -> x
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + face(Math.abs(p.getY(i))));
  g.computeVertexNormals();
  return tint(g.rotateX(angle), color);
}

// subdivided outline so that dishing and curving stay smooth
const spokeShape = (r0, r1, w0, w1, bend = 0, n = 6) => {
  const left = [], right = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, r = r0 + (r1 - r0) * t, w = w0 + (w1 - w0) * t, o = bend * Math.sin(t * Math.PI);
    left.push([-w / 2 + o, r]); right.push([w / 2 + o, r]);
  }
  return [...left, ...right.reverse()];
};

function barrel(rimR, W, color, lip = 0.02) {
  const w = W / 2;
  return tint(lathe([
    [rimR - 0.035, -w * 0.62], [rimR - 0.03, w * 0.5], [rimR - 0.018, w * 0.7], [rimR - lip, w * 0.86], [rimR - lip * 0.6, w * 0.94],
    [rimR - 0.006, w * 0.96], [rimR + 0.006, w * 0.9], [rimR + 0.004, w * 0.72],
  ], 36), color);
}

function brake(rimR, W, big) {
  const R = rimR * (big ? 0.84 : 0.66), x = -W * 0.06;
  const parts = [tint(lathe([[0.07, x - 0.012], [R, x - 0.012], [R + 0.004, x], [R, x + 0.012], [R * 0.56, x + 0.012], [R * 0.45, x + 0.03], [0.07, x + 0.032]], 36), '#77787c')];
  for (let i = 0; i < 24; i++) {
    const g = disc(0.008, 7).rotateY(Math.PI / 2).translate(x + 0.0135, i % 2 ? R * 0.7 : R * 0.86, 0);
    parts.push(tint(g.rotateX((i / 24) * Math.PI * 2), '#232427'));
  }
  return parts;
}

function hubCentre(face, color, lugs = 5, lugR = 0.05) {
  const parts = [tint(lathe([[0.076, face - 0.05], [0.072, face - 0.004], [0.058, face + 0.01], [0.034, face + 0.012], [0.03, face + 0.022], [0.012, face + 0.028], [0, face + 0.029]], 28), color)];
  for (let i = 0; i < lugs; i++) {
    const a = (i / lugs) * Math.PI * 2 + Math.PI / lugs;
    parts.push(tint(cyl(0.01, 0.01, 0.022, 7).rotateZ(Math.PI / 2).translate(face + 0.008, lugR, 0).rotateX(a), '#3b3d42'));
  }
  return parts;
}

const STYLES = {
  // five pairs of slim spokes
  twin({ rimR, W, color = '#aeb3bc', lip = '#cfd3da' }) {
    const w = W / 2, face = (r) => w * 0.42 + (r / rimR) ** 2 * w * 0.34;
    const parts = [barrel(rimR, W, lip), ...brake(rimR, W, true), ...hubCentre(face(0.06), '#80858e')];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      for (const s of [-1, 1]) parts.push(spoke(spokeShape(0.06, rimR - 0.022, 0.034, 0.028, 0), 0.02, face, a + s * 0.15, color));
    }
    return parts;
  },
  // ten forked spokes
  mesh({ rimR, W, color = '#9ba1ab', lip = '#c4c9d1' }) {
    const w = W / 2, face = (r) => w * 0.36 + (r / rimR) ** 1.5 * w * 0.42;
    const parts = [barrel(rimR, W, lip, 0.014), ...brake(rimR, W, true), ...hubCentre(face(0.06), color)];
    const mid = rimR * 0.62;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      parts.push(spoke(spokeShape(0.06, mid, 0.022, 0.016, 0, 3), 0.018, face, a, color, 0.004));
      for (const s of [-1, 1]) {
        const g = [[-0.007, mid - 0.012], [s * (rimR - 0.02) * 0.1 - 0.006, rimR - 0.02], [s * (rimR - 0.02) * 0.1 + 0.006, rimR - 0.02], [0.007, mid - 0.012]];
        parts.push(spoke(g, 0.014, face, a, color, 0.003));
      }
    }
    return parts;
  },
  // curved turbine blades
  blade({ rimR, W, color = '#3c4046', lip = '#b9bec6' }) {
    const w = W / 2, face = (r) => w * 0.34 + (r / rimR) ** 2 * w * 0.46;
    const parts = [barrel(rimR, W, lip, 0.012), ...brake(rimR, W, true), ...hubCentre(face(0.06), '#54585f', 1, 0)];
    for (let i = 0; i < 9; i++) {
      parts.push(spoke(spokeShape(0.055, rimR - 0.02, 0.03, 0.052, 0.042, 8), 0.02, face, (i / 9) * Math.PI * 2, color));
    }
    parts.push(tint(torus(rimR - 0.024, 0.006, 6, 48).rotateY(Math.PI / 2).translate(face(rimR), 0, 0), lip));
    return parts;
  },
  // deep polished lip and five fat spokes
  deep({ rimR, W, color = '#b9bdc4', lip = '#d8dbe0', centre = '#2b2d31' }) {
    const w = W / 2, face = (r) => w * 0.06 + (r / rimR) ** 2 * w * 0.3;
    const parts = [...brake(rimR, W, false), ...hubCentre(face(0.06) + 0.012, centre)];
    parts.push(tint(lathe([
      [rimR - 0.085, -w * 0.5], [rimR - 0.078, w * 0.36], [rimR - 0.066, w * 0.44], [rimR - 0.05, w * 0.5], [rimR - 0.024, w * 0.86],
      [rimR - 0.012, w * 0.96], [rimR + 0.004, w * 0.95], [rimR + 0.006, w * 0.74],
    ], 40), lip));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      parts.push(spoke(spokeShape(0.055, rimR - 0.07, 0.066, 0.05, 0, 5), 0.034, face, a, color, 0.009));
      parts.push(spoke(spokeShape(0.1, rimR - 0.1, 0.014, 0.012, 0, 4), 0.004, (r) => face(r) + 0.027, a, '#3a3d42', 0.001));
    }
    return parts;
  },
  // laced wire wheel with knock-off spinner
  wire({ rimR, W, color = '#d6dae0' }) {
    const w = W / 2;
    const parts = [barrel(rimR, W, color, 0.022), ...brake(rimR, W, false)];
    for (const [layer, hubR, hx, count, twist] of [[0, 0.07, w * 0.1, 24, 0.55], [1, 0.042, w * 0.95, 24, -0.55], [2, 0.07, w * 0.1, 24, -0.55]]) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + layer * 0.09;
        parts.push(tint(rod(polar(hubR, a, hx), polar(rimR - 0.028, a + twist, w * (layer === 1 ? 0.55 : 0.4)), 0.0034, 4), '#e4e7ec'));
      }
    }
    parts.push(tint(lathe([[0.075, w * 0.02], [0.075, w * 0.14], [0.046, w * 0.6], [0.044, w * 0.98], [0.034, w * 1.02], [0.03, w * 1.12], [0.016, w * 1.22], [0, w * 1.24]], 24), color));
    for (const a of [0, Math.PI]) {
      parts.push(tint(box(0.022, 0.085, 0.02, w * 1.04, 0.055, 0, 0.4).rotateX(a + 0.3), color));
    }
    return parts;
  },
  // fifties chrome wheel cover
  cover({ rimR, W, color = '#e2e5ea', ring: ringColor = '#e8e3d3' }) {
    const w = W / 2;
    const parts = [
      tint(lathe([[rimR - 0.03, -w * 0.4], [rimR - 0.012, w * 0.82], [rimR + 0.004, w * 0.9], [rimR + 0.004, w * 0.72]], 40), ringColor),
      tint(lathe([[rimR - 0.012, w * 0.82], [rimR - 0.04, w * 0.7], [rimR * 0.76, w * 0.72]], 40), ringColor),
      tint(lathe([[rimR * 0.76, w * 0.72], [rimR * 0.74, w * 0.92], [rimR * 0.66, w * 0.95], [rimR * 0.58, w * 0.84], [rimR * 0.4, w * 0.92],
        [rimR * 0.3, w * 1.08], [rimR * 0.2, w * 1.14], [0, w * 1.18]], 40), color),
    ];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      parts.push(tint(box(0.008, rimR * 0.15, 0.012, w * 0.9, rimR * 0.49, 0, 0).rotateX(a), color));
    }
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      parts.push(tint(box(0.012, rimR * 0.3, 0.018, w * 1.16, rimR * 0.15, 0, 0).rotateX(a), color));
    }
    return parts;
  },
  // small domed hubcap on a painted steel disc
  dome({ rimR, W, color = '#dfe3e8', disk = '#e9e4d4' }) {
    const w = W / 2;
    const parts = [
      tint(lathe([[rimR - 0.03, -w * 0.4], [rimR - 0.012, w * 0.82], [rimR + 0.004, w * 0.92], [rimR + 0.004, w * 0.72]], 40), disk),
      tint(lathe([[rimR - 0.012, w * 0.82], [rimR * 0.82, w * 0.5], [rimR * 0.62, w * 0.62], [rimR * 0.5, w * 0.82]], 40), disk),
      tint(lathe([[rimR * 0.52, w * 0.8], [rimR * 0.5, w * 0.92], [rimR * 0.34, w * 1.05], [rimR * 0.16, w * 1.14], [0, w * 1.16]], 40), color),
      tint(torus(rimR * 0.9, 0.007, 6, 48).rotateY(Math.PI / 2).translate(w * 0.72, 0, 0), color),
    ];
    for (let i = 0; i < 8; i++) {
      const g = disc(rimR * 0.075, 10).scale(1, 1.6, 1).rotateY(Math.PI / 2).translate(w * 0.64, rimR * 0.66, 0);
      parts.push(tint(g.rotateX((i / 8) * Math.PI * 2), '#101113'));
    }
    return parts;
  },
  // eight-spoke competition wheel
  rally({ rimR, W, color = '#eceeed', lip = '#eceeed' }) {
    const w = W / 2, face = (r) => w * 0.5 + (r / rimR) ** 3 * w * 0.3;
    const parts = [barrel(rimR, W, lip, 0.016), ...brake(rimR, W, true), ...hubCentre(face(0.06), color)];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      for (const s of [-1, 1]) parts.push(spoke(spokeShape(0.055, rimR - 0.02, 0.03, 0.022, s * 0.012), 0.03, face, a + s * 0.12, color, 0.006));
    }
    return parts;
  },
  // near-closed aero disc for the electric car
  aero({ rimR, W, color = '#43474e', lip = '#c6cbd3', accent = '#c6cbd3' }) {
    const w = W / 2;
    const parts = [
      barrel(rimR, W, lip, 0.01), ...brake(rimR, W, true),
      tint(lathe([[rimR - 0.018, w * 0.78], [rimR * 0.72, w * 0.84], [rimR * 0.34, w * 0.8], [rimR * 0.2, w * 0.86], [0, w * 0.88]], 40), color),
    ];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      parts.push(spoke(spokeShape(rimR * 0.3, rimR - 0.024, 0.012, 0.034, 0.03, 8), 0.008, () => w * 0.845, a, accent, 0.002));
      parts.push(spoke(spokeShape(rimR * 0.42, rimR * 0.9, 0.022, 0.05, -0.02, 6), 0.004, () => w * 0.842, a + 0.62, '#0b0c0e', 0.001));
    }
    return parts;
  },
  // wooden artillery spokes, painted steel rim
  wood({ rimR, W, color = '#7a4a22', lip = '#15161a' }) {
    const w = W / 2;
    const parts = [
      tint(lathe([[rimR - 0.04, -w * 0.5], [rimR - 0.03, w * 0.4], [rimR - 0.012, w * 0.8], [rimR + 0.004, w * 0.86], [rimR + 0.004, w * 0.6]], 40), lip),
      tint(torus(rimR - 0.043, 0.013, 8, 48).rotateY(Math.PI / 2), color),
      tint(lathe([[0.085, -w * 0.3], [0.085, w * 0.5], [0.07, w * 0.62], [0.05, w * 0.66], [0.044, w * 0.95], [0.02, w * 1.08], [0, w * 1.1]], 24), '#b79a58'),
    ];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const g = cyl(0.014, 0.026, rimR - 0.11, 8, true).translate(0, (rimR - 0.11) / 2 + 0.07, 0);
      parts.push(tint(g.rotateX(a), color));
      parts.push(tint(cyl(0.008, 0.008, 0.012, 6).rotateZ(Math.PI / 2).translate(w * 0.56, 0.066, 0).rotateX(a + Math.PI / 12), '#d9c488'));
    }
    return parts;
  },
};

const cache = new Map();
export function wheelGeometry(spec) {
  const key = JSON.stringify(spec);
  let w = cache.get(key);
  if (!w) {
    const rim = mergeGeometries(STYLES[spec.style](spec).map((g) => clean(g)));
    w = { tyre: tyre(spec), rim };
    cache.set(key, w);
  }
  return w;
}
