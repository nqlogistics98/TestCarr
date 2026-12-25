// The sky's set pieces: hot-air balloons, paragliders, fireworks, sky lanterns, shooting stars and the
// aurora and rainbow of the shared sky.
import * as THREE from 'three';
import {
  V, C, TAU, registerWonder, cache, memo, tube, ribbon, loft, plain, join, paint, flock, setAt, perInstance, shell,
  sprite, presence, smooth, lerp, clamp01, countryOf,
} from './wonders-core.js';
import { celestialUniforms } from './celestial.js';

const shapes = cache(), materials = cache();

/* ================================ hot-air balloons ================================ */
// real "natural shape" envelope: 22 m tall, 19 m across; [height, radius]
const PROFILE = [[0, 2.1], [2.2, 3.8], [5.5, 6.5], [9, 8.5], [12.5, 9.5], [15.4, 9.45], [17.8, 8.5], [19.8, 6.6], [21.3, 3.8], [22, 0.15]];
const radiusAt = (h) => {
  let i = 1;
  while (i < PROFILE.length - 1 && PROFILE[i][0] < h) i++;
  const [h0, r0] = PROFILE[i - 1], [h1, r1] = PROFILE[i];
  return lerp(r0, r1, clamp01((h - h0) / (h1 - h0)));
};
const BALLOON_COLOURS = [
  ['#c22a22', '#f0b21a', '#f2eee2'], ['#1c5aa6', '#f2eee2', '#e2641c'], ['#2c7a4c', '#f0c02a', '#b42a20'],
  ['#5c2a7e', '#e2641c', '#f0c02a'], ['#0f8a96', '#f2eee2', '#1b3a6a'], ['#b8221e', '#1b1e2c', '#e8a81c'],
];

function balloonGeometry(variant, colours, lod) {
  const gores = lod ? 12 : 20, per = lod ? 2 : 4, cols = gores * per, rows = lod ? 12 : 26;
  const [a, b, c] = colours.map(C);
  const pos = [], col = [], glow = [];
  const colourAt = (g, t) => {
    switch (variant % 6) {
      case 0: return g % 2 ? a : (t > 0.82 || t < 0.14 ? c : b);
      case 1: return t > 0.72 ? a : t > 0.56 ? c : t > 0.4 ? b : t > 0.24 ? c : a;
      case 2: { const z = 0.5 + ((g % 2) ? 0.09 : -0.09); return Math.abs(t - z) < 0.1 ? c : t > z ? a : b; }
      case 3: return [a, b, c, b][(g + Math.floor(t * 7)) % 4];
      case 4: return (g + Math.floor(t * 9)) % 2 ? a : c;
      default: return t > 0.85 ? b : t < 0.12 ? b : Math.abs(t - 0.52) < 0.16 * (1 - Math.abs((g % 4) - 1.5) / 2) ? c : a;
    }
  };
  const point = (j, i) => {
    const t = i / rows, h = t * 22;
    const k = (j % per) / per;
    // each gore bellies out between its load tapes
    const r = radiusAt(h) * (1 + 0.045 * Math.sin(Math.PI * k) - 0.012);
    const ang = (j / cols) * TAU;
    return V(Math.cos(ang) * r, h, Math.sin(ang) * r);
  };
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const g = Math.floor(j / per), t = (i + 0.5) / rows;
      const p0 = point(j, i), p1 = point(j + 1, i), p2 = point(j + 1, i + 1), p3 = point(j, i + 1);
      for (const p of [p0, p2, p1, p0, p3, p2]) {
        pos.push(p.x, p.y, p.z);
        const onTape = !lod && (Math.round((Math.atan2(p.z, p.x) / TAU) * cols + cols) % per) === 0;
        const c_ = colourAt(g, t);
        const k = (onTape ? 0.72 : 1) * (0.93 + 0.07 * Math.sin(p.y * 2.1 + j));
        col.push(c_.r * k, c_.g * k, c_.b * k);
        glow.push(clamp01(1 - p.y / 17));
      }
    }
  }
  const env = new THREE.BufferGeometry();
  env.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  env.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  env.computeVertexNormals();
  const parts = [env];
  const add = (geo, colour) => { const g = plain(geo, colour); g.deleteAttribute('rig'); parts.push(g); };
  // skirt under the mouth
  const ring = (y, r, n = 16) => Array.from({ length: n }, (_, i) => V(Math.cos((i / n) * TAU) * r, y, Math.sin((i / n) * TAU) * r));
  add(loft([ring(-1.5, 1.55), ring(0.05, 2.1)], { flip: true }), colours[0]);
  // basket: wicker sides, padded leather rim
  const bw = 0.85, bd = 0.62, by = -5.6, bh = 1.15;
  const square = (y, w, d) => [V(-w, y, -d), V(w, y, -d), V(w, y, d), V(-w, y, d)];
  add(loft([square(by, bw * 0.92, bd * 0.92), square(by + bh, bw, bd)], { flip: true, capStart: true }), (p) => C('#7a5430').multiplyScalar(0.8 + 0.3 * (((Math.floor(p.y * 14) + Math.floor((p.x + p.z) * 14)) & 1))));
  for (const [p, q] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) {
    add(tube([V(p[0] * bw, by + bh, p[1] * bd), V(q[0] * bw, by + bh, q[1] * bd)], 0.09, { sides: 5 }), '#4a2c1a');
  }
  // uprights, burner frame and burners, flying wires
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add(tube([V(sx * bw * 0.9, by + bh, sz * bd * 0.9), V(sx * 0.45, -2.9, sz * 0.35)], 0.035, { sides: 4, capStart: false, capEnd: false }), '#3a3c40');
    if (!lod) {
      add(tube([V(sx * 0.45, -2.9, sz * 0.35), V(sx * 1.45, -1.45, sz * 0.6)], 0.018, { sides: 3, capStart: false, capEnd: false }), '#55585c');
      add(tube([V(sx * 1.45, -1.45, sz * 0.6), V(sx * 1.9, 0.05, sz * 0.9)], 0.018, { sides: 3, capStart: false, capEnd: false }), '#55585c');
    }
    add(new THREE.CylinderGeometry(0.16, 0.13, 0.32, 8).translate(sx * 0.24, -2.85, sz * 0.2), '#b8bcc0');
  }
  add(new THREE.BoxGeometry(1.0, 0.08, 0.8).translate(0, -3.04, 0), '#8a8e92');
  // people looking over the rim
  if (!lod) for (const [x, z, jacket] of [[-0.5, -0.3, '#8a2a24'], [0.45, -0.25, '#2a3a5a'], [-0.3, 0.3, '#d8d0c0'], [0.55, 0.28, '#2c5a44']]) {
    add(new THREE.CylinderGeometry(0.17, 0.2, 0.62, 7).translate(x, by + bh + 0.08, z), jacket);
    add(new THREE.SphereGeometry(0.12, 8, 6).translate(x, by + bh + 0.54, z), '#c89478');
  }
  for (const g of parts) {
    if (g === env) continue;
    glow.push(...new Array(g.attributes.position.count).fill(0));
  }
  const out = join_(parts);
  out.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  out.computeBoundingSphere();
  return out;
}
function join_(list) {
  const pos = [], nor = [], col = [];
  for (const g of list) {
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    col.push(...g.attributes.color.array);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

// thin nylon lets the burner's flame and the low sun glow through from inside
function fabricMaterial() {
  return memo(materials, 'fabric', () => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; attribute float aFlame; varying float vGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow * aFlame;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.5, .95, .5) * vGlow + diffuseColor.rgb * .045;');
    };
    m.customProgramCacheKey = () => 'wonder-balloon';
    return m;
  });
}

registerWonder('balloons', {
  lead: 1100, trail: 250,
  *create(f, params = {}) {
    const count = Math.max(1, Math.round(params.count ?? 14));
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 220);
    const height = params.height ?? 90;
    const colourSets = params.palette ? [params.palette.length >= 3 ? params.palette : [...params.palette, ...params.palette, ...params.palette]] : BALLOON_COLOURS;
    const variants = Math.min(count, 6);
    const groups = [];
    const base = f.pos(f.at + 120, side * dist, f.roadY(f.at) + height);
    const each = Array.from({ length: count }, (_, i) => {
      // spread ahead of the car and to the side, at all heights; a few still close to the ground
      const low = i % 7 === 3;
      return {
        v: i % variants,
        s: f.at - 120 + f.rnd() * 560,
        d: side * (dist * (0.45 + 1.3 * f.rnd())) * (i % 9 === 8 ? -1 : 1),
        h: low ? 12 + f.rnd() * 16 : height * (0.4 + 1.1 * f.rnd()),
        low, phase: f.rnd() * TAU, scale: 0.82 + f.rnd() * 0.26, spin: f.rnd() * TAU, burn: f.rnd(),
      };
    });
    for (let v = 0; v < variants; v++) {
      const set = colourSets[(v * 5 + Math.floor(f.rnd() * 6)) % colourSets.length];
      const key = `balloon|${v}|${set.join()}`;
      const near = memo(shapes, key, () => balloonGeometry(v, set, false));
      yield;
      const far = memo(shapes, key + '|far', () => balloonGeometry(v, set, true));
      yield;
      const members = each.filter((b) => b.v === v);
      const nearGeo = shell(near), farGeo = shell(far);
      nearGeo.setAttribute('glow', near.attributes.glow); farGeo.setAttribute('glow', far.attributes.glow);
      const flames = perInstance(nearGeo, 'aFlame', 1, new Float32Array(members.length));
      farGeo.setAttribute('aFlame', flames);
      const mesh = flock(nearGeo, fabricMaterial(), members.length, { centre: base, radius: 900, shadow: false });
      f.group.add(mesh);
      f.own(mesh);
      groups.push({ mesh, members, flames, nearGeo, farGeo, isFar: false });
    }
    const update = ({ t = 0, night = 0, camera, weather } = {}) => {
      const seen = presence('balloons', { night, weather });
      // the flame shows most in the half light of dawn and evening
      const bright = 0.35 + 0.65 * smooth(0, 0.3, night);
      for (const g of groups) {
        g.mesh.visible = seen > 0.3;
        if (!g.mesh.visible) continue;
        let nearest = 1e9;
        g.members.forEach((b, i) => {
          const x = f.roadX(b.s) + b.d + Math.sin(t * 0.021 + b.phase) * 9;
          const z = -(b.s - f.zero) + Math.cos(t * 0.017 + b.phase) * 9;
          const y = Math.max(f.groundY(b.s, b.d), f.level) + b.h + Math.sin(t * 0.09 + b.phase) * (b.low ? 1.5 : 6);
          setAt(g.mesh, i, x, y, z, b.spin + t * 0.008, Math.sin(t * 0.31 + b.phase) * 0.012, 0, b.scale);
          // short bursts on the burner
          const cycle = (t * 0.13 + b.burn) % 1;
          g.flames.array[i] = bright * smooth(0, 0.04, cycle) * (1 - smooth(0.16, 0.26, cycle)) * (0.8 + 0.2 * Math.sin(t * 23 + b.phase));
          if (camera) nearest = Math.min(nearest, Math.hypot(x - camera.position.x, z + f.group.position.z - camera.position.z));
        });
        g.mesh.instanceMatrix.needsUpdate = true;
        g.flames.needsUpdate = true;
        const want = nearest > 420;
        if (camera && want !== g.isFar) { g.isFar = want; g.mesh.geometry = want ? g.farGeo : g.nearGeo; }
      }
    };
    update();
    return { update };
  },
});

/* ================================ paragliders ================================ */
const WING_COLOURS = [['#d8281e', '#f2eee4'], ['#1a62b8', '#f0b818'], ['#f06a16', '#20242c'], ['#2a9a58', '#f2eee4'], ['#c8d820', '#1a3a7a'], ['#8a2a9a', '#f2a0b0']];

function gliderGeometry(v) {
  const [main, second] = WING_COLOURS[v % WING_COLOURS.length].map(C);
  const cells = 28, R = 6.6, half = 0.86; // the wing hangs as an arc above the pilot
  const section = [[0.5, -0.02], [0.47, 0.1], [0.34, 0.16], [0.1, 0.155], [-0.18, 0.11], [-0.5, 0.005], [-0.18, 0.012], [0.12, 0.0], [0.36, -0.03]];
  const rings = [];
  for (let i = 0; i <= cells; i++) {
    const u = (i / cells) * 2 - 1, a = u * half;
    const chord = 2.8 * Math.sqrt(Math.max(0.06, 1 - u * u * 0.9));
    const up = V(Math.sin(a), Math.cos(a), 0);
    const centre = up.clone().multiplyScalar(R);
    rings.push(section.map(([z, t]) => centre.clone().addScaledVector(up, t * chord).add(V(0, 0, z * chord - u * u * 0.35))));
  }
  const wing = plain(loft(rings, { closed: true, capStart: true, capEnd: true }), (p) => {
    const u = Math.atan2(p.x, p.y) / half, cell = Math.floor((u + 1) * cells * 0.5);
    const lead = p.z > 0.72 - u * u * 0.9;
    return lead ? second : (Math.abs(u) > 0.72 || (cell % 7 === 3 && p.z < 0.1) ? second : main);
  });
  const parts = [wing];
  const add = (g, c) => parts.push(plain(g, c));
  add(new THREE.SphereGeometry(0.16, 10, 8).translate(0, 0.62, 0), second);
  add(tube([V(0, 0.45, -0.02), V(0, 0.05, -0.12), V(0, -0.22, 0.02)], [0.16, 0.2, 0.17], { sides: 7 }), '#23262c');
  for (const s of [-1, 1]) {
    add(tube([V(s * 0.1, -0.2, 0.05), V(s * 0.12, -0.2, 0.5), V(s * 0.12, -0.55, 0.66)], [0.1, 0.075, 0.055], { sides: 5 }), '#2b2e36');
    add(tube([V(s * 0.18, 0.36, 0), V(s * 0.3, 0.45, 0.18), V(s * 0.3, 0.72, 0.14)], [0.065, 0.048, 0.035], { sides: 5 }), '#3a3e48');
  }
  const geo = join(parts);
  geo.computeBoundingSphere();
  return geo;
}
function lineGeometry() {
  const pts = [], R = 6.6, half = 0.86;
  for (const s of [-1, 1]) {
    const riser = V(s * 0.25, 0.55, 0.05);
    for (const u of [0.12, 0.4, 0.66, 0.9]) {
      const a = s * u * half, p = V(Math.sin(a) * R, Math.cos(a) * R, 0);
      const mid = riser.clone().lerp(p, 0.55);
      for (const z of [0.75, -0.45]) pts.push(riser.clone(), mid.clone(), mid.clone(), p.clone().add(V(0, 0, z * (1 - u * 0.5))));
    }
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

registerWonder('paragliders', {
  lead: 800, trail: 180,
  create(f, params = {}) {
    const count = Math.max(1, Math.round(params.count ?? 5));
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 110);
    const height = params.height ?? 45;
    const wingMat = memo(materials, 'wing', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide, emissive: '#000000' }));
    const lineMat = memo(materials, 'lines', () => new THREE.LineBasicMaterial({ color: '#4a4c52', transparent: true, opacity: 0.7 }));
    const lines = memo(shapes, 'glider-lines', lineGeometry);
    const offset = Math.floor(f.rnd() * WING_COLOURS.length);
    const all = [];
    for (let i = 0; i < count; i++) {
      const v = (i + offset) % WING_COLOURS.length;
      const craft = new THREE.Group();
      const mesh = new THREE.Mesh(memo(shapes, `glider|${v}`, () => gliderGeometry(v)), wingMat);
      craft.add(mesh, new THREE.LineSegments(lines, lineMat));
      const at = f.at - 40 + f.rnd() * 260, d = side * dist * (0.6 + f.rnd());
      f.group.add(craft);
      all.push({ craft, at, d, h: height * (0.6 + f.rnd() * 0.9), phase: f.rnd() * TAU, r: 14 + f.rnd() * 30 });
    }
    const update = ({ t = 0, night = 0, weather } = {}) => {
      const seen = presence('paragliders', { night, weather }) > 0.3;
      for (const g of all) {
        g.craft.visible = seen;
        if (!seen) continue;
        const a = g.phase + t * (7 / g.r);
        const x = f.roadX(g.at) + g.d + Math.cos(a) * g.r * 0.45, z = -(g.at - f.zero) + Math.sin(a) * g.r;
        const y = Math.max(f.groundY(g.at, g.d), f.roadY(g.at), f.level) + g.h + Math.sin(t * 0.23 + g.phase) * 3;
        g.craft.position.set(x, y, z);
        const vx = -Math.sin(a) * 0.45, vz = Math.cos(a);
        g.craft.rotation.set(0, Math.atan2(vx, vz), 0);
        g.craft.rotateZ(-0.22 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) + Math.sin(t * 1.1 + g.phase) * 0.04);
      }
    };
    update();
    return { update };
  },
});

/* ================================ fireworks ================================ */
const SHELLS = 9, STARS = 150, HISTORY = 6;
const SHELL_COLOURS = ['#ff3a2a', '#ffb02a', '#58ff6a', '#4a8cff', '#c95cff', '#fff2d0', '#ff5aa0', '#3ae8e0'];

function fireworksMesh() {
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('uv', quad.attributes.uv);
  const n = SHELLS * (STARS + 1) * HISTORY;
  const info = new Float32Array(n * 4), dir = new Float32Array(n * 3);
  let at = 0;
  const gold = Math.PI * (3 - Math.sqrt(5));
  for (let s = 0; s < SHELLS; s++) {
    for (let i = 0; i <= STARS; i++) {
      // evenly over the sphere, with a little scatter; the last one is the rising shell itself
      const y = 1 - 2 * (i + 0.5) / STARS, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * gold;
      const jitter = 0.9 + 0.2 * ((Math.sin(i * 91.7 + s * 7) * 43758.5) % 1 + 1) % 1;
      for (let h = 0; h < HISTORY; h++) {
        info.set([s, i === STARS ? -1 : h, ((i * 0.6180339) % 1), h], at * 4);
        dir.set([Math.cos(a) * r * jitter, y * jitter, Math.sin(a) * r * jitter], at * 3);
        at++;
      }
    }
  }
  g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4));
  g.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3));
  g.instanceCount = n;
  const uniforms = {
    uTime: { value: 0 }, uFade: { value: 1 }, uMap: { value: sprite('glow') },
    uAt: { value: Array.from({ length: SHELLS }, () => new THREE.Vector4(0, 0, 0, -1e5)) },
    uCol: { value: Array.from({ length: SHELLS }, () => new THREE.Color()) },
    uTip: { value: Array.from({ length: SHELLS }, () => new THREE.Color()) },
    uShape: { value: Array.from({ length: SHELLS }, () => new THREE.Vector4(40, 9, 2.4, 0)) },
  };
  const m = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec4 aInfo; attribute vec3 aDir;
      uniform float uTime; uniform vec4 uAt[${SHELLS}]; uniform vec3 uCol[${SHELLS}], uTip[${SHELLS}]; uniform vec4 uShape[${SHELLS}];
      varying vec2 vUv; varying vec3 vC;
      void main(){
        int s = int(aInfo.x);
        vec4 at = uAt[s], shape = uShape[s];  // speed, fall, life, kind
        float h = aInfo.w;
        float willow = step(.5, shape.w) * step(shape.w, 1.5), ring = step(1.5, shape.w) * step(shape.w, 2.5), crackle = step(2.5, shape.w);
        float age = uTime - at.w - h * mix(.055, .14, willow);
        vec3 p; float bright = 0., size = 1.5;
        if (aInfo.y < 0.) {
          // the shell climbing
          float rise = (uTime - at.w + 1.5 - h * .05) / 1.5;
          p = at.xyz - vec3(0., (1. - clamp(rise, 0., 1.)) * (1. - clamp(rise, 0., 1.)) * 90., 0.);
          p.x += sin(rise * 17. + float(s)) * .5;
          bright = step(0., rise) * step(rise, 1.) * (1. - h / ${HISTORY}.) * .8;
          vC = vec3(1., .72, .4) * bright * 1.6; size = 1.0;
        } else {
          float k = age / shape.z;
          vec3 d = aDir;
          if (ring > 0.) { d = normalize(vec3(d.x, d.y * .06, d.z)); d.yz = mat2(.82, .57, -.57, .82) * d.yz; }
          float drag = mix(1.7, 1.25, willow);
          float run = (1. - exp(-drag * max(age, 0.))) / drag;
          p = at.xyz + d * shape.x * run * 1.7;
          p.y -= shape.y * (max(age, 0.) - run) / drag;
          bright = step(0., age) * step(k, 1.) * (1. - smoothstep(.45, 1., k)) * pow(1. - h / ${HISTORY}., 1.6);
          if (crackle > 0. && k > .55) bright *= step(.55, fract(aInfo.z * 91.7 + floor(uTime * 24.) * .37)) * 2.2;
          vec3 c = mix(uCol[s], uTip[s], smoothstep(.35, .8, k));
          c = mix(vec3(1., .95, .85), c, smoothstep(0., .12, k));
          vC = c * bright * (h < .5 ? 3.2 : 1.5);
          size = 1.9 * (1. - h * .11);
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        size = max(size, -mv.z * .0042);
        mv.xy += position.xy * size;
        gl_Position = projectionMatrix * mv;
        if (bright <= 0.) gl_Position = vec4(2., 2., 2., 1.);
        vUv = uv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uFade; varying vec2 vUv; varying vec3 vC;
      void main(){
        float a = texture2D(uMap, vUv).a;
        gl_FragColor = vec4(vC * a * uFade, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return { mesh, uniforms, dispose() { g.dispose(); quad.dispose(); m.dispose(); } };
}

registerWonder('fireworks', {
  lead: 900, trail: 250,
  create(f, params = {}) {
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 150);
    const height = params.height ?? 85;
    const show = fireworksMesh();
    f.group.add(show.mesh);
    f.own(show);
    const big = countryOf(f) === 'jp' ? 1.25 : 1;
    const base = f.pos(f.at + 90, side * dist, Math.max(f.roadY(f.at), f.level) + height);
    let slot = 0, next = null;
    const u = show.uniforms;
    const launch = (when) => {
      const i = slot++ % SHELLS;
      const kind = f.rnd() < 0.42 ? 0 : f.rnd() < 0.45 ? 1 : f.rnd() < 0.5 ? 2 : 3;
      u.uAt.value[i].set(base.x + (f.rnd() - 0.5) * 100, base.y + (f.rnd() - 0.35) * 45, base.z + (f.rnd() - 0.5) * 180, when + 1.5);
      const c = SHELL_COLOURS[Math.floor(f.rnd() * SHELL_COLOURS.length)];
      if (kind === 1) { u.uCol.value[i].set('#ffc45a'); u.uTip.value[i].set('#c2641a'); } else {
        u.uCol.value[i].set(c);
        u.uTip.value[i].set(f.rnd() < 0.5 ? c : SHELL_COLOURS[Math.floor(f.rnd() * SHELL_COLOURS.length)]);
      }
      const size = (0.7 + f.rnd() * 0.55) * big;
      u.uShape.value[i].set(34 * size, kind === 1 ? 16 : 8, kind === 1 ? 3.8 : 2.3, kind);
    };
    const update = ({ t = 0, night = 0, weather } = {}) => {
      const seen = presence('fireworks', { night, weather });
      show.mesh.visible = seen > 0.05;
      u.uFade.value = seen;
      if (!show.mesh.visible) { next = null; return; }
      // start in mid-show
      if (next === null) { for (let i = 5; i > 0; i--) launch(t - i * 0.55); next = t; }
      if (t >= next) {
        launch(t);
        // now and then a salvo
        next = t + (f.rnd() < 0.18 ? 0.12 : 0.35 + f.rnd() * 0.75);
      }
      u.uTime.value = t;
    };
    update();
    return { update };
  },
});

/* ================================ sky lanterns ================================ */
// khom loi (Thailand, Laos, Myanmar): tall white-paper cylinders; Pingxi (Taiwan): big coloured paper
function lanternGeometry(tint) {
  const n = 12;
  const ring = (y, r, sq = 0) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU, k = 1 + sq * (Math.pow(Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), -1) - 1);
    return V(Math.cos(a) * r * k, y, Math.sin(a) * r * k);
  });
  const g = loft([ring(0, 0.34), ring(0.12, 0.4), ring(0.65, 0.52), ring(0.95, 0.5), ring(1.08, 0.36), ring(1.14, 0.06)], { capEnd: true, flip: true });
  const base = C(tint);
  // the flame sits at the mouth: brightest and yellowest low down
  paint(g, (p) => {
    const t = clamp01(p.y / 1.14);
    const c = base.clone().multiply(C('#ffcf7a').lerp(C('#e8682a'), smooth(0.05, 0.75, t)));
    const seam = 0.9 + 0.1 * Math.abs(Math.cos(Math.atan2(p.z, p.x) * 6));
    return c.multiplyScalar(lerp(1.9, 0.62, smooth(0, 0.9, t)) * seam);
  });
  return g;
}

registerWonder('skylanterns', {
  lead: 800, trail: 200,
  create(f, params = {}) {
    const count = Math.max(10, Math.round(params.count ?? 220));
    const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? 45);
    const cc = countryOf(f);
    const tints = cc === 'tw' ? ['#ffd8c8', '#fff0c0', '#ffb8b0', '#ffe8e0'] : ['#fff4e0'];
    const material = memo(materials, 'skylantern', () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true }));
    const meshes = tints.map((tint) => {
      const geo = memo(shapes, `lantern|${tint}`, () => lanternGeometry(tint));
      const mesh = flock(geo, material, Math.ceil(count / tints.length), { shadow: false });
      f.group.add(mesh);
      f.own(mesh);
      return mesh;
    });
    const total = meshes.reduce((a, m) => a + m.count, 0);
    const halo = new Float32Array(total * 3);
    const haloGeo = new THREE.BufferGeometry();
    haloGeo.setAttribute('position', new THREE.BufferAttribute(halo, 3).setUsage(THREE.DynamicDrawUsage));
    const haloMat = new THREE.PointsMaterial({ map: sprite('glow'), color: '#ff8c30', size: 4.2, sizeAttenuation: true, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
    const points = new THREE.Points(haloGeo, haloMat);
    points.frustumCulled = false;
    points.renderOrder = 3;
    f.group.add(points);
    f.own(haloGeo); f.own(haloMat);
    const rise = 150;
    const each = Array.from({ length: total }, (_, i) => {
      const s = f.at - 70 + f.rnd() * 260;
      return {
        s, d: side * (dist + (f.rnd() - 0.5) * 50) * (f.rnd() < 0.22 ? -1 : 1),
        phase: f.rnd() * rise, v: 0.55 + f.rnd() * 0.7, sway: f.rnd() * TAU, size: (cc === 'tw' ? 1.25 : 0.9) * (0.85 + f.rnd() * 0.3),
        m: i % meshes.length, k: Math.floor(i / meshes.length),
      };
    });
    const ground = each.map((l) => Math.max(f.groundY(l.s, l.d), f.level));
    const update = ({ t = 0, night = 0, weather } = {}) => {
      const seen = presence('skylanterns', { night, weather });
      points.visible = seen > 0.05;
      for (const m of meshes) m.visible = points.visible;
      if (!points.visible) return;
      haloMat.opacity = 0.45 * seen;
      each.forEach((l, i) => {
        const h = (l.phase + t * l.v) % rise;
        // drifting further downwind the higher they are
        const x = f.roadX(l.s) + l.d + side * h * 0.22 + Math.sin(t * 0.21 + l.sway) * 1.6;
        const z = -(l.s - f.zero) - h * 0.35 + Math.cos(t * 0.17 + l.sway) * 1.6;
        const y = ground[i] + 1.4 + h;
        const grow = smooth(0, 3, h) * (1 - smooth(rise - 12, rise, h)) * l.size * seen;
        setAt(meshes[l.m], l.k, x, y, z, l.sway, Math.sin(t * 0.7 + l.sway) * 0.05, 0, Math.max(0.001, grow));
        halo.set([x, grow > 0.01 ? y + 0.45 : -999, z], i * 3);
      });
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
      haloGeo.attributes.position.needsUpdate = true;
    };
    update();
    return { update };
  },
});

/* ================================ shooting stars, aurora, rainbow ================================ */
registerWonder('meteors', {
  lead: 700, trail: 300,
  create(f) {
    const streaks = Array.from({ length: 3 }, () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('color', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1], 3));
      g.setIndex([0, 1, 2, 2, 1, 3]);
      const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.visible = false;
      f.group.add(mesh);
      f.own(g); f.own(m);
      return { mesh, start: -10, life: 1, from: V(), go: V() };
    });
    let next = null, slot = 0;
    const update = ({ t = 0, night = 0, weather, camera } = {}) => {
      const seen = presence('meteors', { night, weather });
      celestialUniforms.uStars.value = Math.max(celestialUniforms.uStars.value, seen);
      if (seen < 0.1 || !camera) { for (const s of streaks) s.mesh.visible = false; return; }
      if (next === null) next = t + 0.3;
      if (t >= next) {
        const s = streaks[slot++ % streaks.length];
        const az = (f.rnd() - 0.5) * 1.7, el = 0.16 + f.rnd() * 0.42;
        s.from.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(2400);
        s.go.set((f.rnd() - 0.5) * 2, -0.5 - f.rnd(), 0).normalize().multiplyScalar(700 + f.rnd() * 500);
        s.start = t; s.life = 0.55 + f.rnd() * 0.6;
        next = t + 0.8 + f.rnd() * 2.6;
      }
      for (const s of streaks) {
        const age = (t - s.start) / s.life;
        s.mesh.visible = age >= 0 && age < 1;
        if (!s.mesh.visible) continue;
        // it rides with the camera like the stars behind it
        const head = V().copy(s.from).addScaledVector(s.go, age * s.life).add(camera.position);
        const tail = V().copy(s.from).addScaledVector(s.go, Math.max(0, age * s.life - 0.28)).add(camera.position);
        const wide = V().subVectors(head, tail).cross(V().subVectors(head, camera.position)).normalize().multiplyScalar(2.6);
        const p = s.mesh.geometry.attributes.position;
        const local = (i, q) => p.setXYZ(i, q.x - f.group.position.x, q.y - f.group.position.y, q.z - f.group.position.z);
        local(0, tail); local(1, head.clone().add(wide)); local(2, tail); local(3, head.clone().sub(wide));
        p.needsUpdate = true;
        s.mesh.material.color.setScalar(Math.sin(Math.PI * age) * 2.2 * seen);
      }
    };
    update();
    return { update };
  },
});

// the aurora and the rainbow are painted by the sky itself; a route only has to ask for them
for (const [kind, uniform] of [['aurora', 'uAurora'], ['rainbow', 'uRainbow']]) {
  registerWonder(kind, {
    lead: 900, trail: 500,
    create(f) {
      let k = 0, asked = 0;
      const update = ({ night = 0, weather, ds = 0, dt = 0 } = {}) => {
        const want = presence(kind, { night, weather }) * smooth(-850, -450, ds) * (1 - smooth(250, 480, ds));
        k += (want - k) * Math.min(1, dt * 0.8 + 0.02);
        const u = celestialUniforms[uniform];
        // the sky sets its own value every frame; ours only ever adds to it
        if (k > 0.01 && u.value <= asked + 1e-4) u.value = k; else u.value = Math.max(u.value, k);
        asked = k;
      };
      return { update, dispose() { celestialUniforms[uniform].value = 0; } };
    },
  });
}
