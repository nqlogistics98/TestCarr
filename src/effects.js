// What the weather throws around: lightning, splashes, spray and lamp reflections on wet road, tumbling
// leaves and petals, drifting sand and snow, ground mist and fireflies. (Stars, meteors, aurora and the
// rainbow belong to the sky.)
//
// Everything on the ground is placed in a frame that rides with the player's car ("a" metres ahead, "d"
// metres from the road centre, "h" above it), so nothing depends on where the world origin currently is.
import * as THREE from 'three';
import { precipLights } from './weather.js';
import { quality } from './perf.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a);
const LANE = 1.75;

/* ---------- shared shader pieces ---------- */
const ROAD_GLSL = /* glsl */`
  uniform vec3 uRoad; uniform vec4 uBend; // road centre at the car; slope x, slope y, curve x, curve y
  vec3 roadPoint(float a, float d, float h){
    return vec3(uRoad.x + d + uBend.x * a + .5 * uBend.z * a * a,
      uRoad.y + h + uBend.y * a + .5 * uBend.w * a * a, uRoad.z - a);
  }
`;
const LAMPS_GLSL = /* glsl */`
  uniform vec3 uLampPos, uLampDir, uTailPos; uniform float uLampI, uTailI;
  vec3 lampLight(vec3 p){
    vec3 d = p - uLampPos; float l = max(length(d), .001);
    float beam = smoothstep(.88, .98, dot(d / l, uLampDir)) * uLampI / (1. + l * l * .01);
    vec3 t = p - uTailPos;
    return vec3(1., .92, .78) * beam + vec3(1., .07, .02) * uTailI / (1. + dot(t, t) * .9);
  }
`;
const NOISE_GLSL = /* glsl */`
  float fxHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float fxNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(fxHash(i), fxHash(i + vec2(1, 0)), f.x), mix(fxHash(i + vec2(0, 1)), fxHash(i + vec2(1, 1)), f.x), f.y); }
  float fxFbm(vec2 p){ return fxNoise(p) * .55 + fxNoise(p * 2.13 + 7.1) * .3 + fxNoise(p * 4.7 + 3.3) * .15; }
`;
const OUTPUT_GLSL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// count camera-facing (or otherwise shader-built) quads with four random numbers each
function quads(count, extra = {}) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  for (const [name, [array, size]] of Object.entries(extra)) geo.setAttribute(name, new THREE.InstancedBufferAttribute(array, size));
  geo.instanceCount = count;
  return geo;
}

function effect(scene, geometry, { uniforms, vertex, fragment, additive = false, order = 12, ...rest }) {
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, ...rest,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

/* ---------- rain splashes on the road ---------- */
const SPLASH = 1100;
function makeSplashes(scene, shared) {
  const uniforms = { ...shared, uColor: { value: new THREE.Color() }, uAlpha: { value: 0 } };
  return effect(scene, quads(SPLASH), {
    uniforms,
    vertex: `attribute vec4 seed; uniform float uTime, uSpeed; ${ROAD_GLSL} ${LAMPS_GLSL}
      varying vec2 vUv; varying float vLife, vSeed, vFade; varying vec3 vLit;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        float rate = 3.2 + seed.w * 2.2;
        float clock = uTime * rate + seed.x * 17.;
        float life = fract(clock), cyc = mod(floor(clock), 113.);
        float r1 = h(seed.y * 91.7 + cyc * 7.13), r2 = h(seed.z * 57.3 + cyc * 3.71);
        float a = mix(-14., 34., r1) - life / rate * uSpeed;      // stays where it landed
        vec3 base = roadPoint(a, (r2 * 2. - 1.) * 6.8, .004);
        vec3 eye = cameraPosition - base;
        vec3 right = normalize(vec3(eye.z, 0., -eye.x));
        vec3 pos = base + right * position.x * (.035 + life * .075) + vec3(0., (position.y * .5 + .5) * (.07 + .07 * seed.z), 0.);
        gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.);
        vUv = vec2(position.x, position.y * .5 + .5);
        vLife = life; vSeed = r1;
        float dist = length(eye);
        vFade = smoothstep(1.2, 3., dist) * (1. - smoothstep(20., 42., dist));
        vLit = lampLight(base);
      }`,
    fragment: `uniform vec3 uColor; uniform float uAlpha; varying vec2 vUv; varying float vLife, vSeed, vFade; varying vec3 vLit;
      void main(){
        float a = 0.;
        for (int i = 0; i < 4; i++) {
          float k = float(i);
          float x = (k / 1.5 - 1.) * (.25 + .7 * vLife) + (fract(vSeed * (7. + k * 3.)) - .5) * .25;
          float y = 4. * vLife * (1. - vLife) * (.45 + .55 * fract(vSeed * (13. + k * 5.)));
          a += (1. - smoothstep(.03, .13, length((vUv - vec2(x, y)) * vec2(1., .75)))) * .85;
        }
        // the thin crown of water at the point of impact
        a += (1. - smoothstep(.02, .14, vUv.y)) * smoothstep(.3, .9, abs(vUv.x)) * (1. - smoothstep(.9, 1., abs(vUv.x))) * .8;
        a = min(a, 1.) * (1. - vLife) * vFade * uAlpha;
        if (a < .01) discard;
        gl_FragColor = vec4(uColor + vLit * 1.2, a); ${OUTPUT_GLSL}
      }`,
  });
}

/* ---------- spray thrown up behind the wheels ---------- */
const CARS = 8, PUFFS = 130;
function makeSpray(scene, shared) {
  const car = new Float32Array(CARS * PUFFS);
  for (let i = 0; i < car.length; i++) car[i] = Math.floor(i / PUFFS);
  const uniforms = {
    ...shared, uCars: { value: Array.from({ length: CARS }, () => new THREE.Matrix4()) },
    uSpd: { value: new Float32Array(CARS) }, uColor: { value: new THREE.Color() }, uAlpha: { value: 0 },
    uTailGlow: { value: 0 }, uDims: { value: Array.from({ length: CARS }, () => new THREE.Vector2(0.84, 2.3)) },
  };
  return effect(scene, quads(car.length, { car: [car, 1] }), {
    uniforms,
    vertex: `attribute vec4 seed; attribute float car; uniform mat4 uCars[${CARS}]; uniform float uSpd[${CARS}];
      uniform vec2 uDims[${CARS}]; uniform float uTime, uTailGlow; ${LAMPS_GLSL}
      varying vec2 vUv; varying float vA, vSeed; varying vec3 vLit;
      void main(){
        int i = int(car + .5);
        float v = uSpd[i];
        vec2 dims = uDims[i]; // half the wheel track, centre to tail
        float life = fract(uTime * (1.5 + seed.x * .9) + seed.y);
        float side = seed.z < .5 ? -1. : 1.;
        bool rear = seed.w < .72;
        float r1 = fract(seed.x * 17.3), r2 = fract(seed.y * 29.1), r3 = fract(seed.z * 41.7);
        float lift = min(v / 24., 1.3);
        // thrown off the tread, then left hanging in the wake
        vec3 p = vec3(side * (dims.x + (r1 - .5) * .34 + life * (r2 - .42) * 2.1),
          .14 + (sin(life * 2.6) * .85 * r3 + life * .65 * r2) * lift * (rear ? 1. : .55),
          (rear ? dims.y - .68 : 1.12 - dims.y) + life * v * (.14 + .2 * r1));
        vec4 w = uCars[i] * vec4(p, 1.);
        vec4 mv = viewMatrix * w;
        float size = (.09 + life * (.55 + .6 * r2)) * (rear ? 1. : .6);
        mv.xy += position.xy * size;
        gl_Position = projectionMatrix * mv;
        vUv = position.xy; vSeed = seed.x + seed.y;
        vA = smoothstep(0., .07, life) * pow(1. - life, 1.6) * smoothstep(2., 18., v) * smoothstep(1.5, 6., -mv.z);
        vLit = lampLight(w.xyz) * .6 + vec3(1., .06, .02) * uTailGlow * exp(-life * 8.) * (rear ? 1. : 0.);
      }`,
    fragment: `uniform vec3 uColor; uniform float uAlpha; varying vec2 vUv; varying float vA, vSeed; varying vec3 vLit;
      ${NOISE_GLSL}
      void main(){
        float r = length(vUv);
        float a = (1. - smoothstep(.1, 1., r)) * (.45 + 1.1 * fxNoise(vUv * 3. + vSeed * 31.)) * vA * uAlpha;
        if (a < .004) discard;
        gl_FragColor = vec4(uColor + vLit, a); ${OUTPUT_GLSL}
      }`,
  });
}

/* ---------- lamps mirrored in the wet road ---------- */
// side, height and facing: head lamps shine forwards (1), tail lamps back (-1)
const LAMPS = [[-1, 0.74, 1], [1, 0.74, 1], [-1, 0.9, -1], [1, 0.9, -1]];
function makeGlints(scene, shared) {
  const count = CARS * LAMPS.length;
  const pos = new Float32Array(count * 4 * 3), uv = new Float32Array(count * 4 * 2), col = new Float32Array(count * 4 * 3);
  const index = [];
  for (let i = 0; i < count; i++) {
    uv.set([-1, 0, 1, 0, -1, 1, 1, 1], i * 8);
    const o = i * 4;
    index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('tint', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(index);
  const mesh = effect(scene, geo, {
    uniforms: { ...shared, uRain: { value: 0 }, uTravel: { value: 0 } }, additive: true, order: 3,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertex: `attribute vec3 tint; varying vec2 vUv; varying vec3 vTint, vW; void main(){ vUv = uv; vTint = tint;
      vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragment: `uniform float uRain, uTime, uTravel; varying vec2 vUv; varying vec3 vTint, vW; ${NOISE_GLSL}
      void main(){
        vec2 road = vec2(vW.x, vW.z - uTravel);
        // the surface breaks the image up: gritty asphalt, and rings while it rains
        float grain = fxNoise(road * vec2(3., 11.)), coarse = fxNoise(road * vec2(.9, 2.3));
        float ripple = fxNoise(road * vec2(6., 8.) + vec2(sin(uTime * 7.), cos(uTime * 9.)) * uRain * 2.);
        float x = vUv.x + (ripple - .5) * (.14 + uRain * .2) + (coarse - .5) * .25;
        float a = exp(-x * x * 4.5) * smoothstep(0., .35, vUv.y) * (1. - smoothstep(.4, 1., vUv.y));
        a *= .12 + 1.25 * smoothstep(.3, .8, grain * .55 + coarse * .45);
        if (a < .004) discard;
        gl_FragColor = vec4(vTint * a, 1.); ${OUTPUT_GLSL}
      }`,
  });
  return mesh;
}

/* ---------- leaves and blossom petals ---------- */
function paint(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// maple, beech and oak outlines in shades of grey; each leaf is tinted on its own
function leafTexture(kind) {
  return paint(128, (g, n) => {
    g.translate(n / 2, n / 2);
    const outline = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      let r;
      if (kind === 0) r = 0.5 + 0.5 * Math.pow(Math.abs(Math.cos(a * 2.5)), 0.6) * (0.75 + 0.25 * Math.cos(a)) + 0.06 * Math.sin(a * 23);
      else if (kind === 1) r = 1 / Math.hypot(Math.cos(a), Math.sin(a) / 0.55) * (1 + 0.025 * Math.sin(a * 31));
      else r = (0.75 + 0.22 * Math.sin(a * 7 + 1.2) ** 2) / Math.hypot(Math.cos(a), Math.sin(a) / 0.62);
      outline.push([Math.sin(a) * r * n * 0.45, -Math.cos(a) * r * n * 0.45]);
    }
    if (kind !== 0) g.rotate(Math.PI / 2);
    g.beginPath();
    outline.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    const shade = g.createRadialGradient(-8, 10, 4, 0, 0, n * 0.5);
    shade.addColorStop(0, '#f4f4f4'); shade.addColorStop(0.7, '#d8d8d8'); shade.addColorStop(1, '#9a9a9a');
    g.fillStyle = shade;
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 160; i++) { // blemishes
      g.fillStyle = `rgba(60,40,20,${Math.random() * 0.22})`;
      g.beginPath();
      g.arc(rand(-60, 60), rand(-60, 60), rand(1, 5), 0, 7);
      g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(70,55,40,.55)';
    const vein = (x0, y0, x1, y1, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    if (kind === 0) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        vein(0, 6, Math.sin(a) * 46, -Math.cos(a) * 46, 2);
      }
      vein(0, 4, 4, 60, 3);
    } else {
      vein(0, 62, 0, -52, 3);
      for (let y = -30; y <= 30; y += 14) { vein(0, y + 8, 24, y - 8, 1.4); vein(0, y + 8, -24, y - 8, 1.4); }
    }
  });
}

function petalTexture() {
  return paint(64, (g, n) => {
    const shade = g.createLinearGradient(0, n, 0, 0);
    shade.addColorStop(0, '#e79ab0'); shade.addColorStop(0.45, '#f8d3dd'); shade.addColorStop(1, '#fff1f4');
    g.fillStyle = shade;
    g.beginPath();
    g.moveTo(32, 61);
    g.bezierCurveTo(4, 46, 4, 14, 22, 3);
    g.lineTo(32, 12);
    g.lineTo(42, 3);
    g.bezierCurveTo(60, 14, 60, 46, 32, 61);
    g.fill();
  });
}

const LEAF_COLOURS = ['#c8581a', '#d9861f', '#a63a17', '#8a5a22', '#d6a92c', '#6e4a1f', '#9c7b24', '#b4461c'];

class Flutter {
  constructor(scene, { maps, count, size, fall, colours }) {
    const geo = new THREE.PlaneGeometry(1, 1, 3, 3);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, (p.getX(i) ** 2) * 0.55 + (p.getY(i) ** 2) * 0.2); // curled
    geo.computeVertexNormals();
    this.fall = fall;
    this.sets = maps.map((map) => {
      const n = Math.ceil(count / maps.length);
      const material = new THREE.MeshStandardMaterial({
        map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, emissive: '#ffffff', emissiveMap: map,
        emissiveIntensity: 0.11,
      });
      const mesh = new THREE.InstancedMesh(geo, material, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.visible = false;
      const items = [];
      for (let i = 0; i < n; i++) {
        mesh.setColorAt(i, new THREE.Color(colours[(Math.random() * colours.length) | 0]));
        items.push({ q: new THREE.Quaternion(), axis: new THREE.Vector3().randomDirection(), size: rand(size[0], size[1]),
          phase: Math.random() * 100, spin: rand(2, 8), a: 0, d: 0, h: 0, va: 0, vd: 0, vh: 0, rest: false });
        this.respawn(items[i], true);
      }
      scene.add(mesh);
      return { mesh, items };
    });
  }

  respawn(o, anywhere) {
    o.a = anywhere ? rand(-25, 55) : rand(30, 60);
    o.d = rand(-13, 11) + rand(-8, 4) * Math.random(); // thick over the road, thinning into the trees
    o.h = Math.random() < 0.35 ? 0.02 : 6.5 * Math.random() ** 1.3 + 0.2;
    o.rest = o.h < 0.05;
    o.va = 0; o.vd = 0; o.vh = -this.fall * rand(0.5, 1.4);
    o.q.setFromAxisAngle(o.axis, rand(0, 6.3));
    if (o.rest) o.q.setFromEuler(new THREE.Euler(-Math.PI / 2 + rand(-0.15, 0.15), 0, rand(0, 6.3)));
  }

  update(dt, t, amount, speed, wind, gust, road, camera, day) {
    const dummy = Flutter.m, turn = Flutter.q, pos = Flutter.p, scale = Flutter.s;
    for (const { mesh, items } of this.sets) {
      const n = Math.floor(items.length * clamp01(amount) * quality.particles);
      mesh.visible = n > 0;
      mesh.count = n;
      // a little light shines through by day; none of that after dark
      mesh.material.emissiveIntensity = 0.11 * day + 0.004;
      for (let i = 0; i < n; i++) {
        const o = items[i];
        o.a -= speed * dt;
        const behind = o.a < -1.2 && o.a > -8 && Math.abs(o.d - road.lane) < 1.9;
        // the car's wake sweeps the road clean, and a gust lifts what has settled
        if (behind && speed > 6 && o.h < 1.2 && Math.random() < dt * 7) {
          o.rest = false;
          o.vh = rand(0.6, 2.6) * Math.min(1, speed / 26);
          o.vd = (o.d > road.lane ? 1 : -1) * rand(0.3, 2.4);
          o.va = speed * rand(0.1, 0.45);
        } else if (o.rest && gust > 0.35 && Math.random() < dt * wind * 1.2) {
          o.rest = false;
          o.vh = rand(0.4, 1.6);
        }
        if (!o.rest) {
          const sway = Math.sin(t * 2.3 + o.phase), drift = wind * (2.6 + gust * 2);
          o.vh += (-this.fall * (0.7 + 0.5 * sway * sway) - o.vh) * Math.min(1, dt * 1.6);
          o.vd += (drift - o.vd) * Math.min(1, dt * 1.2);
          o.va *= Math.exp(-dt * 1.5);
          o.d += (o.vd + sway * 0.55) * dt;
          o.a += (o.va + Math.cos(t * 1.7 + o.phase) * 0.45) * dt;
          o.h += (o.vh + Math.sin(t * 3.1 + o.phase * 3) * 0.35) * dt;
          turn.setFromAxisAngle(o.axis, o.spin * dt * (0.4 + wind));
          o.q.premultiply(turn);
          const floor = Math.abs(o.d) > 7 ? -0.03 : 0.015; // the verge sits a little lower than the tarmac
          if (o.h <= floor) {
            o.h = floor;
            o.rest = true;
            o.q.setFromEuler(Flutter.e.set(-Math.PI / 2 + rand(-0.2, 0.2), 0, o.phase));
          }
        }
        if (o.a < -28 || o.a > 62 || o.d > 22 || o.d < -26) {
          this.respawn(o, false);
          if (speed < 3) o.a = rand(-25, 55);
        }
        road.point(o.a, o.d, o.h, pos);
        // one brushing past the lens would fill the screen
        dummy.compose(pos, o.q, scale.setScalar(o.size * smooth(1.2, 4.5, pos.distanceTo(camera.position))));
        mesh.setMatrixAt(i, dummy);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
Flutter.m = new THREE.Matrix4();
Flutter.q = new THREE.Quaternion();
Flutter.p = new THREE.Vector3();
Flutter.s = new THREE.Vector3();
Flutter.e = new THREE.Euler();

/* ---------- soft drifting banks: mist, dust clouds, driven snow ---------- */
function makeBanks(scene, shared, { count, span, from, nearD, farD, width, height, lift, order = 14, detail = 1 }) {
  const uniforms = {
    ...shared, uColor: { value: new THREE.Color() }, uAlpha: { value: 0 }, uTravel: { value: 0 }, uDrift: { value: 0 },
    uSpan: { value: span }, uFrom: { value: from }, uNearD: { value: nearD }, uFarD: { value: farD },
    uW: { value: width }, uH: { value: height }, uLift: { value: lift }, uDetail: { value: detail },
  };
  const mesh = effect(scene, quads(count), {
    uniforms, order,
    vertex: `attribute vec4 seed; uniform float uTime, uTravel, uDrift, uSpan, uFrom, uNearD, uFarD, uW, uH, uLift;
      ${ROAD_GLSL} ${LAMPS_GLSL}
      varying vec2 vUv, vP; varying float vA; varying vec3 vLit;
      void main(){
        float a = mod(seed.x * uSpan - uTravel, uSpan) + uFrom;
        float side = seed.y < .5 ? -1. : 1.;
        float d = side * mix(uNearD, uFarD, fract(seed.y * 2.) * fract(seed.y * 2.));
        d = mod(d + uDrift * (.7 + seed.w * .6) + uFarD, 2. * uFarD) - uFarD;
        float w = uW * (.55 + seed.z * .9), h = uH * (.55 + seed.w * .9);
        vec3 base = roadPoint(a, d, uLift - h * .22);
        vec3 eye = cameraPosition - base;
        vec3 right = normalize(vec3(eye.z, 0., -eye.x));
        vec3 pos = base + right * position.x * w * .5 + vec3(0., (position.y * .5 + .5) * h, 0.);
        gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.);
        vUv = position.xy;
        vP = vec2(position.x * w * .5, (position.y * .5 + .5) * h) / max(h, 1.) + seed.zw * 37.;
        // fade where the camera would pass through, and at both ends of the run
        float t = (a - uFrom) / uSpan;
        vA = smoothstep(w * .2, w * .9, length(eye.xz)) * smoothstep(0., .12, t) * (1. - smoothstep(.7, 1., t))
          * (1. - smoothstep(.8, 1., abs(d) / uFarD));
        vLit = lampLight(base + vec3(0., 1., 0.));
      }`,
    fragment: `uniform vec3 uColor; uniform float uAlpha, uTime, uDetail; varying vec2 vUv, vP; varying float vA; varying vec3 vLit;
      ${NOISE_GLSL}
      void main(){
        float y = vUv.y * .5 + .5;
        float n = fxFbm(vP * vec2(1.1, 2.2) * uDetail + vec2(-uTime * .12 * uDetail, uTime * .03));
        float shape = (1. - smoothstep(.35, 1., abs(vUv.x))) * smoothstep(0., .28, y) * (1. - smoothstep(.3, 1., y + (n - .5) * .5));
        float a = shape * smoothstep(.22, .78, n) * vA * uAlpha;
        if (a < .004) discard;
        gl_FragColor = vec4(uColor + vLit * .35, a); ${OUTPUT_GLSL}
      }`,
  });
  return mesh;
}

/* ---------- wisps snaking across the road ---------- */
function makeWisps(scene, shared) {
  const uniforms = {
    ...shared, uColor: { value: new THREE.Color() }, uAlpha: { value: 0 }, uTravel: { value: 0 }, uDrift: { value: 0 },
  };
  return effect(scene, quads(90), {
    uniforms,
    vertex: `attribute vec4 seed; uniform float uTime, uTravel, uDrift; ${ROAD_GLSL}
      varying vec2 vUv; varying float vA, vSeed;
      void main(){
        float a = mod(seed.x * 90. - uTravel, 90.) - 25.;
        float d = mod(seed.y * 34. + uDrift * (.7 + seed.w * .6), 34.) - 17.;
        vec3 base = roadPoint(a, d, 0.);
        float w = 2.5 + seed.z * 5., h = .18 + seed.w * .55;
        // a low ribbon lying across the road, travelling with the wind
        vec3 pos = base + vec3(position.x * w * .5, (position.y * .5 + .5) * h - .02, position.x * (seed.z - .5) * 1.6);
        gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.);
        vUv = position.xy; vSeed = seed.x * 31.;
        float dist = length(cameraPosition - base);
        vA = smoothstep(2.5, 7., dist) * (1. - smoothstep(40., 65., dist)) * (1. - smoothstep(.7, 1., abs(d) / 17.));
      }`,
    fragment: `uniform vec3 uColor; uniform float uAlpha, uTime; varying vec2 vUv; varying float vA, vSeed; ${NOISE_GLSL}
      void main(){
        float y = vUv.y * .5 + .5;
        float curl = (fxNoise(vec2(vUv.x * 2.4 - uTime * 3. + vSeed, vSeed)) - .5) * .6;
        float streak = fxFbm(vec2(vUv.x * 4. - uTime * 6. + vSeed, (y + curl) * 5.));
        float a = (1. - smoothstep(.3, 1., abs(vUv.x))) * smoothstep(0., .15, y) * (1. - smoothstep(.2, 1., y + curl * .4))
          * smoothstep(.4, .75, streak) * vA * uAlpha;
        if (a < .004) discard;
        gl_FragColor = vec4(uColor, a); ${OUTPUT_GLSL}
      }`,
  });
}

/* ---------- fireflies ---------- */
function makeFireflies(scene, shared) {
  const uniforms = { ...shared, uAlpha: { value: 0 }, uTravel: { value: 0 } };
  return effect(scene, quads(320), {
    uniforms, additive: true,
    vertex: `attribute vec4 seed; uniform float uTime, uTravel; ${ROAD_GLSL}
      varying vec2 vUv; varying float vA;
      void main(){
        float a = mod(seed.x * 100. - uTravel, 100.) - 18.;
        float side = seed.y < .5 ? -1. : 1.;
        float d = side * (7.2 + 15. * fract(seed.y * 2.) * fract(seed.y * 2.));
        float t = uTime * (.35 + seed.w * .3) + seed.z * 40.;
        vec3 p = roadPoint(a, d, .35 + 2.2 * seed.z * seed.z);
        p += vec3(sin(t * 1.3) + sin(t * 2.9) * .4, sin(t * 1.9) * .45, cos(t) + cos(t * 2.3) * .4) * .7;
        vec4 mv = viewMatrix * vec4(p, 1.);
        float blink = pow(max(sin(uTime * (1.2 + seed.w * 1.5) + seed.x * 50.), 0.), 3.);
        float size = max(.09, -mv.z * .0045);
        mv.xy += position.xy * size;
        gl_Position = projectionMatrix * mv;
        vUv = position.xy;
        vA = blink * smoothstep(2., 6., -mv.z) * (1. - smoothstep(45., 80., -mv.z));
      }`,
    fragment: `uniform float uAlpha; varying vec2 vUv; varying float vA;
      void main(){
        float r = length(vUv);
        float a = ((1. - smoothstep(.0, .35, r)) * 3.2 + max(exp(-r * r * 5.) - .007, 0.) * .65) * vA * uAlpha;
        if (a < .004) discard;
        gl_FragColor = vec4(vec3(1.25, 1.7, .35) * a, 1.); ${OUTPUT_GLSL}
      }`,
  });
}

/* ---------- lightning ---------- */
const MAX_SEG = 700;
function makeBolt(scene) {
  const pos = new Float32Array(MAX_SEG * 12), tan = new Float32Array(MAX_SEG * 12);
  const side = new Float32Array(MAX_SEG * 4), thick = new Float32Array(MAX_SEG * 4), index = [];
  for (let i = 0; i < MAX_SEG; i++) {
    side.set([-1, 1, -1, 1], i * 4);
    const o = i * 4;
    index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('along', new THREE.BufferAttribute(tan, 3));
  geo.setAttribute('side', new THREE.BufferAttribute(side, 1));
  geo.setAttribute('thick', new THREE.BufferAttribute(thick, 1));
  geo.setIndex(index);
  const layer = (width, colour, power, order) => {
    const uniforms = { uWidth: { value: width }, uColor: { value: new THREE.Color(...colour) }, uPower: { value: power }, uAlpha: { value: 0 } };
    return effect(scene, geo, {
      uniforms, additive: true, order,
      vertex: `attribute vec3 along; attribute float side, thick; uniform float uWidth; varying float vSide, vThick;
        void main(){
          vec4 mv = viewMatrix * vec4(position, 1.);
          vec3 t = (viewMatrix * vec4(along, 0.)).xyz;
          vec3 n = normalize(cross(t, mv.xyz));
          float w = uWidth * (.35 + .65 * thick) * -mv.z;
          mv.xyz += n * side * w;
          gl_Position = projectionMatrix * mv;
          vSide = side; vThick = thick;
        }`,
      fragment: `uniform vec3 uColor; uniform float uAlpha, uPower; varying float vSide, vThick;
        void main(){
          float a = pow(max(1. - abs(vSide), 0.), uPower) * uAlpha * (.3 + .7 * vThick);
          gl_FragColor = vec4(uColor * a, 1.); ${OUTPUT_GLSL}
        }`,
    });
  };
  const core = layer(0.0016, [7, 7.6, 10], 0.6, 6), halo = layer(0.02, [0.34, 0.38, 0.75], 2.2, 5);

  // jagged path by repeatedly knocking midpoints sideways
  const jag = (a, b, levels, sway) => {
    let pts = [a, b];
    for (let l = 0; l < levels; l++) {
      const next = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1], q = pts[i];
        const len = p.distanceTo(q);
        const m = p.clone().lerp(q, rand(0.4, 0.6));
        m.x += rand(-1, 1) * len * sway; m.y += rand(-0.5, 0.5) * len * sway; m.z += rand(-1, 1) * len * sway;
        next.push(m, q);
      }
      pts = next;
    }
    return pts;
  };
  let used = 0;
  const emit = (pts, t0, t1) => {
    for (let i = 1; i < pts.length && used < MAX_SEG; i++, used++) {
      const p = pts[i - 1], q = pts[i], w0 = t0 + (t1 - t0) * ((i - 1) / pts.length), w1 = t0 + (t1 - t0) * (i / pts.length);
      const dir = q.clone().sub(p).normalize();
      pos.set([p.x, p.y, p.z, p.x, p.y, p.z, q.x, q.y, q.z, q.x, q.y, q.z], used * 12);
      for (let v = 0; v < 4; v++) tan.set([dir.x, dir.y, dir.z], used * 12 + v * 3);
      thick.set([w0, w0, w1, w1], used * 4);
    }
  };

  return {
    meshes: [core, halo],
    // toward: where the sky lights up, if the sky module says; else somewhere ahead
    strike(camera, toward) {
      const forward = camera.getWorldDirection(new THREE.Vector3());
      const heading = toward ? Math.atan2(toward.z, toward.x) : Math.atan2(forward.z, forward.x) + rand(-0.6, 0.6);
      const dist = rand(850, 1500);
      const foot = new THREE.Vector3(camera.position.x + Math.cos(heading) * dist, -4, camera.position.z + Math.sin(heading) * dist);
      const top = foot.clone().add(new THREE.Vector3(rand(-220, 220), dist * rand(0.42, 0.6), rand(-160, 160)));
      used = 0;
      const trunk = jag(top, foot, 7, 0.2);
      emit(trunk, 1, 0.75);
      const forks = 4 + Math.floor(Math.random() * 4);
      for (let i = 0; i < forks; i++) {
        const at = Math.floor(rand(0.08, 0.7) * trunk.length), from = trunk[at];
        const reach = (from.y - foot.y) * rand(0.25, 0.6);
        const to = from.clone().add(new THREE.Vector3(rand(-1, 1) * reach, -rand(0.3, 0.9) * reach, rand(-1, 1) * reach));
        const branch = jag(from, to, 5, 0.24);
        emit(branch, 0.45, 0.04);
        if (Math.random() < 0.6) {
          const start = branch[Math.floor(rand(0.2, 0.7) * branch.length)];
          emit(jag(start, start.clone().add(new THREE.Vector3(rand(-60, 60), -rand(20, 90), rand(-60, 60))), 4, 0.26), 0.2, 0.02);
        }
      }
      geo.setDrawRange(0, used * 6);
      for (const name of ['position', 'along', 'thick']) geo.attributes[name].needsUpdate = true;
    },
    show(alpha) {
      for (const m of this.meshes) {
        m.visible = alpha > 0.01;
        m.material.uniforms.uAlpha.value = alpha;
      }
    },
  };
}

/* ---------- everything together ---------- */
export class Effects {
  constructor(scene) {
    this.scene = scene;
    const shared = {
      uTime: { value: 0 }, uSpeed: { value: 0 }, uRoad: { value: new THREE.Vector3() }, uBend: { value: new THREE.Vector4() },
      ...precipLights,
    };
    this.shared = shared;
    this.road = {
      lane: LANE,
      point(a, d, h, out) {
        const r = shared.uRoad.value, b = shared.uBend.value;
        return out.set(r.x + d + b.x * a + 0.5 * b.z * a * a, r.y + h + b.y * a + 0.5 * b.w * a * a, r.z - a);
      },
    };
    this.prev = null;
    this.travel = 0;
    this.drift = 0;
    this.prevFlash = 0;
    this.glow = 0;
    this.fly = null;

    this.splashes = makeSplashes(scene, shared);
    this.spray = makeSpray(scene, shared);
    this.glints = makeGlints(scene, shared);
    this.leaves = new Flutter(scene, {
      maps: [leafTexture(0), leafTexture(1), leafTexture(2)], count: 1600, size: [0.12, 0.22], fall: 0.95, colours: LEAF_COLOURS,
    });
    this.petals = new Flutter(scene, {
      maps: [petalTexture()], count: 3200, size: [0.055, 0.095], fall: 0.55, colours: ['#ffffff', '#ffe3ea', '#ffcfdc'],
    });
    this.wisps = makeWisps(scene, shared);
    this.mist = makeBanks(scene, shared, { count: 150, span: 260, from: -40, nearD: 7, farD: 90, width: 30, height: 4.5, lift: 0.3, detail: 0.6 });
    this.dust = makeBanks(scene, shared, { count: 90, span: 200, from: -30, nearD: 3, farD: 60, width: 26, height: 11, lift: 0, detail: 1.3 });
    this.fireflies = makeFireflies(scene, shared);
    this.bolt = makeBolt(scene);
  }

  // Where the road goes, as seen from the player's car.
  follow(dt, speed, car, region, roadY) {
    const id = typeof region === 'string' ? region : region?.id;
    const lane = car.lane ?? (id === 'japan' ? -LANE : LANE);
    const { position, rotation } = car.group;
    const sx = -Math.tan(rotation.y), sy = Math.tan(rotation.x), ds = speed * dt;
    const bend = this.shared.uBend.value;
    let kx = bend.z, ky = bend.w;
    if (this.prev && ds > 1e-3 && ds < 5 && Math.abs(sx - this.prev[0]) < 0.05) {
      const k = 1 - Math.exp(-dt * 6);
      kx += ((sx - this.prev[0]) / ds - kx) * k;
      ky += ((sy - this.prev[1]) / ds - ky) * k;
    }
    this.prev = [sx, sy];
    bend.set(sx, sy, THREE.MathUtils.clamp(kx, -0.004, 0.004), THREE.MathUtils.clamp(ky, -0.001, 0.001));
    this.shared.uRoad.value.set(position.x - lane, Number.isFinite(roadY) ? roadY : position.y, position.z);
    this.road.lane = lane;
    return id;
  }

  // cars: [{ group, v, rear?, track?, type? }] with the player first, then nearest first.
  // Call after the cars have been placed for this frame.
  update({ dt, t, camera, speed = 0, state, flash = 0, night = 0, region, roadY, weights, cars = [], flashDir }) {
    if (!cars.length || !state) return;
    const hero = cars[0];
    const id = this.follow(dt, speed, hero, region, roadY);
    const u = this.shared;
    u.uTime.value = t % 600;
    u.uSpeed.value = speed;
    this.travel = (this.travel + speed * dt) % 468000; // a multiple of every run length
    const wind = state.wind || 0, gust = Math.sin(t * 0.37) * Math.sin(t * 0.91 + 1.3) * 0.7 + Math.sin(t * 1.7 + Math.sin(t * 0.6) * 2) * 0.3;
    this.drift = (this.drift + dt * (0.4 + wind * wind * 11 * (1 + gust * 0.4))) % 100000;

    const day = 1 - smooth(0.1, 0.95, night), dusk = smooth(0.08, 0.6, night);
    const air = this.scene.fog ? this.scene.fog.color : PLAIN;
    const tint = (mesh, mul, r, g, b) => mesh.material.uniforms.uColor.value.setRGB(air.r * mul + r, air.g * mul + g, air.b * mul + b);

    // head and tail lamps also light falling rain and snow
    const group = hero.group;
    group.updateMatrixWorld();
    const front = hero.front ?? 2.45, rear = hero.rear ?? 2.45; // where this vehicle's lamps are
    precipLights.uLampPos.value.set(0, 0.75, -front - 0.1).applyMatrix4(group.matrixWorld);
    precipLights.uLampDir.value.set(0, -0.06, -1).normalize().transformDirection(group.matrixWorld);
    precipLights.uTailPos.value.set(0, 0.8, rear + 0.1).applyMatrix4(group.matrixWorld);
    const lamps = Math.max(night, (state.haze || 0) * 0.6);
    precipLights.uLampI.value = lamps * 0.9;
    precipLights.uTailI.value = dusk * 0.5;

    // splashes
    const rain = state.rain || 0;
    this.splashes.visible = rain > 0.04;
    if (this.splashes.visible) {
      this.splashes.geometry.instanceCount = Math.floor(SPLASH * Math.min(1, rain * 1.1) * quality.particles);
      tint(this.splashes, 1.7, 0.22 * day + 0.022, 0.24 * day + 0.027, 0.27 * day + 0.036);
      this.splashes.material.uniforms.uAlpha.value = 0.42;
    }

    this.updateSpray(state, cars, day, night, tint);
    this.updateGlints(state, cars, camera, night, rain);

    this.leaves.update(dt, t, state.leaves || 0, speed, wind, gust, this.road, camera, day);
    this.petals.update(dt, t, state.petals || 0, speed, wind, gust, this.road, camera, day);

    this.updateDrifts(state, day, tint);

    // fireflies on warm, still evenings, out among the fields and woods of Japan and Europe (scenery 2), nowhere else
    const calm = (id === 'japan' || id === 'europe') && (!weights || weights[2] > 0.5) && night > 0.15 && rain < 0.02 && state.snow < 0.02 && state.cover < 0.05
      && state.cloud < 0.45 && state.sand < 0.05 && wind < 0.45;
    // already out if the drive starts on such an evening
    this.fly = this.fly === null ? Number(calm) : this.fly + (Number(calm) - this.fly) * (1 - Math.exp(-dt * 0.5));
    this.fireflies.visible = this.fly > 0.01;
    this.fireflies.material.uniforms.uAlpha.value = this.fly * smooth(0.15, 0.3, night);
    this.fireflies.material.uniforms.uTravel.value = this.travel;

    // lightning: a new bolt each time the sky lights up, flickering with it
    if (flash > 0.6 && this.prevFlash < 0.3) {
      this.bolt.strike(camera, flashDir);
      this.glow = 1;
    }
    this.prevFlash = flash;
    this.glow = Math.max(0, this.glow - dt * 3.2);
    const alive = Math.max(flash, this.glow * 0.45);
    this.bolt.show(alive > 0.02 ? alive * (0.7 + Math.random() * 0.3) : 0);
  }

  updateSpray(state, cars, day, night, tint) {
    const snowy = state.cover || 0, water = Math.max(0, (state.wet || 0) - 0.15) * (1 - snowy), sand = state.sand || 0;
    const strength = Math.max(water, snowy * 0.8, sand);
    const m = this.spray;
    m.visible = strength > 0.03;
    if (!m.visible) return;
    const u = m.material.uniforms, n = Math.min(CARS, cars.length);
    for (let i = 0; i < n; i++) {
      cars[i].group.updateMatrixWorld();
      u.uCars.value[i].copy(cars[i].group.matrixWorld);
      u.uSpd.value[i] = Math.abs(cars[i].v || 0);
      u.uDims.value[i].set(cars[i].track ?? 0.84, cars[i].rear ?? 2.3);
    }
    m.geometry.instanceCount = n * PUFFS;
    if (sand > water && sand > snowy) tint(m, 0.3, 0.3 * day + 0.02, 0.18 * day + 0.015, 0.09 * day + 0.01);
    else if (snowy > water) tint(m, 0.9, 0.34 * day + 0.02, 0.37 * day + 0.025, 0.42 * day + 0.035);
    else tint(m, 1.4, 0.075 * day + 0.006, 0.082 * day + 0.007, 0.095 * day + 0.01);
    u.uAlpha.value = strength * (snowy > water ? 0.3 : 0.14 + 0.19 * Math.min(1, (state.rain || 0) * 1.6));
    u.uTailGlow.value = night * 0.5;
  }

  updateGlints(state, cars, camera, night, rain) {
    const m = this.glints, strength = Math.max(0, (state.wet || 0) - 0.3) * 1.4 * (1 - Math.min(1, (state.cover || 0) * 1.5))
      * (0.1 + 0.9 * smooth(0.02, 0.8, night + (state.haze || 0) * 0.25));
    m.visible = strength > 0.02;
    if (!m.visible) return;
    const pos = m.geometry.attributes.position, col = m.geometry.attributes.tint;
    const lamp = scratchA, fwd = scratchB, to = scratchC, eye = camera.position;
    const road = this.shared.uRoad.value, bend = this.shared.uBend.value;
    let n = 0;
    for (const car of cars.slice(0, CARS)) {
      if (car.type === 'bicycle') continue;
      const back = car.rear ?? 2.3, apart = (car.track ?? 0.84) * 0.76;
      car.group.updateMatrixWorld();
      fwd.set(0, 0, -1).transformDirection(car.group.matrixWorld);
      const ground = car.group.position.y;
      for (const [x, y, face] of LAMPS) {
        lamp.set(x * apart, y, -face * back).applyMatrix4(car.group.matrixWorld);
        to.copy(eye).sub(lamp);
        const dist = Math.hypot(to.x, to.z), eyeH = eye.y - ground, lampH = lamp.y - ground;
        const seen = (to.x * fwd.x + to.z * fwd.z) * face / Math.max(dist, 0.01);
        // the mirror image lies where the line to the reflection meets the road
        const f = eyeH / Math.max(0.3, eyeH + lampH);
        const px = eye.x - to.x * f, pz = eye.z - to.z * f;
        const a = road.z - pz, centre = road.x + bend.x * a + 0.5 * bend.z * a * a;
        const power = strength * smooth(-0.1, 0.55, seen) * (1 - smooth(60, 170, dist)) * smooth(2, 5, dist * f)
          * (Math.abs(px - centre) < 7.2 ? 1 : 0);
        const dx = to.x / Math.max(dist, 0.01), dz = to.z / Math.max(dist, 0.01);
        const reach = THREE.MathUtils.clamp(dist * 0.3, 1.6, 12), half = 0.11 + dist * 0.002;
        const far = -reach * 0.45, near = reach * 0.75; // stretched mostly toward the viewer
        const lift = (ax, az) => { const s = road.z - az; return road.y + bend.y * s + 0.5 * bend.w * s * s + 0.02; };
        const corner = (k, along, side) => {
          const cx = px + dx * along + dz * side, cz = pz + dz * along - dx * side;
          pos.setXYZ(n * 4 + k, cx, lift(cx, cz), cz);
          if (face > 0) col.setXYZ(n * 4 + k, 0.95 * power, 0.85 * power, 0.66 * power);
          else col.setXYZ(n * 4 + k, 1.1 * power, 0.06 * power, 0.03 * power);
        };
        corner(0, far, -half); corner(1, far, half); corner(2, near, -half * 1.8); corner(3, near, half * 1.8);
        n++;
      }
    }
    m.geometry.setDrawRange(0, n * 6);
    pos.needsUpdate = true;
    col.needsUpdate = true;
    m.material.uniforms.uRain.value = rain;
    m.material.uniforms.uTravel.value = this.travel % 1000;
  }

  updateDrifts(state, day, tint) {
    const wind = state.wind || 0, sand = state.sand || 0, snowy = state.cover || 0, haze = state.haze || 0;
    const blow = Math.max(sand, snowy * smooth(0.25, 0.85, wind) * (0.35 + 0.65 * (state.snow || 0)));
    const set = (mesh, alpha) => {
      mesh.visible = alpha > 0.004;
      if (!mesh.visible) return false;
      const u = mesh.material.uniforms, g = mesh.geometry;
      u.uAlpha.value = alpha;
      u.uTravel.value = this.travel;
      // (the banks are big soft sheets, costly to blend: fewer of them on a struggling machine)
      g.instanceCount = Math.ceil((g.userData.full ??= g.instanceCount) * quality.particles);
      return true;
    };
    const sandy = sand > snowy * 0.6;
    if (set(this.wisps, blow * 0.6)) {
      this.wisps.material.uniforms.uDrift.value = this.drift;
      if (sandy) tint(this.wisps, 0.35, 0.42 * day + 0.02, 0.26 * day + 0.016, 0.13 * day + 0.012);
      else tint(this.wisps, 0.9, 0.4 * day + 0.025, 0.43 * day + 0.03, 0.48 * day + 0.04);
    }
    const storm = Math.max(sand, smooth(0.6, 1, state.snow || 0) * smooth(0.5, 0.95, wind));
    if (set(this.dust, storm * 0.55)) {
      this.dust.material.uniforms.uDrift.value = this.drift;
      if (sand > 0.3) tint(this.dust, 0.75, 0.15 * day + 0.01, 0.085 * day + 0.008, 0.04 * day + 0.006);
      else tint(this.dust, 1.05, 0.1 * day + 0.008, 0.11 * day + 0.01, 0.13 * day + 0.014);
    }
    const mist = (state.mist || 0) * (1 - smooth(0.02, 0.12, state.rain || 0)) * (1 - sand);
    if (set(this.mist, mist * 0.5 * (0.6 + 0.4 * haze))) {
      this.mist.material.uniforms.uDrift.value = this.drift * 0.6;
      tint(this.mist, 1.08, 0.05 * day + 0.004, 0.052 * day + 0.005, 0.056 * day + 0.007);
    }
  }
}

const PLAIN = new THREE.Color(0.5, 0.55, 0.62);
const scratchA = new THREE.Vector3(), scratchB = new THREE.Vector3(), scratchC = new THREE.Vector3();
