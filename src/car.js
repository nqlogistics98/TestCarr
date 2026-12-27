/*! Player car model: "Car Concept" (c) 2024 Darmstadt Graphics Group GmbH, model and textures by
 * Eric Chadwick, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), modified: logos removed,
 * parts simplified. Driver: Microsoft Rocketbox avatar, MIT, (c) 2020 Microsoft. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import carGlb from '../assets/car/car.glb';
import aoUrl from '../assets/car/ao.webp';

// The hero car (front is -z, wheels touch y = 0). Geometry and textures are shared by every car;
// only the paint differs. Road users without headlights get the light copy of the model.

export const WHEEL_RADIUS = 0.385;
// lamp and wheel positions in car space, for effects that follow the car (spray, wet-road glints)
export const CAR_POINTS = {
  wheelX: 0.98, frontZ: -1.49, rearZ: 1.31,
  headLamps: [[-0.6, 0.63, -2.16], [0.6, 0.63, -2.16]], tailLamps: [[-0.62, 0.74, 1.95], [0.62, 0.74, 1.95]],
};
export const CAR_CREDIT = 'Xe: “Car Concept” © 2024 Darmstadt Graphics Group (Eric Chadwick), CC BY 4.0, đã chỉnh sửa. '
  + 'Người lái: Microsoft Rocketbox (MIT).';

const HUBS = { FL: [-0.975, 0.384, -1.486], FR: [0.977, 0.384, -1.484], RL: [-0.983, 0.384, 1.314], RR: [0.982, 0.384, 1.314] };
const ORDER = ['FL', 'FR', 'RL', 'RR']; // order of the wheels array
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const std = (o) => new THREE.MeshStandardMaterial(o);
const phys = (o) => new THREE.MeshPhysicalMaterial(o);

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

// state shared by all cars, fed by the hero each frame
const world = { night: 0, override: null };
const wetness = { value: 0 }; // rain beading on paint and glass

/* ---------- textures drawn in code ---------- */
function plateTexture() {
  const [c, g] = canvas(512, 160);
  g.fillStyle = '#f3f2ec'; g.fillRect(0, 0, 512, 160);
  g.strokeStyle = '#111418'; g.lineWidth = 7; g.strokeRect(9, 9, 494, 142);
  g.fillStyle = '#1b3f8f'; g.fillRect(12, 12, 52, 136);
  g.fillStyle = '#fff'; g.font = '600 24px sans-serif'; g.textAlign = 'center'; g.fillText('ĐC', 38, 130);
  g.fillStyle = '#14171c'; g.font = '700 92px "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillText('CHIỀU · 26', 270, 88, 370);
  g.fillStyle = '#9a9a94';
  for (const x of [86, 462]) { g.beginPath(); g.arc(x, 32, 5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Moulded rubber: raised rings, a rim protector and lettering round the sidewall (no real brand).
function sidewallNormal() {
  const N = 512, [c, g] = canvas(N, N), mid = N / 2;
  g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
  const ring = (r, w, light) => { g.strokeStyle = light; g.lineWidth = w; g.beginPath(); g.arc(mid, mid, r * N, 0, 7); g.stroke(); };
  ring(0.487, 8, '#a0a0a0'); ring(0.466, 3, '#5a5a5a'); ring(0.405, 10, '#aeaeae'); ring(0.392, 3, '#606060'); ring(0.452, 2, '#999999');
  const word = (text, centre, size, r = 0.434) => {
    g.save(); g.translate(mid, mid);
    g.font = `700 ${size}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d0d0d0';
    const widths = [...text].map((ch) => g.measureText(ch).width + 1.5), total = widths.reduce((a, b) => a + b, 0);
    let a = centre - total / 2 / (r * N);
    [...text].forEach((ch, i) => {
      a += widths[i] / 2 / (r * N);
      g.save(); g.rotate(a); g.fillText(ch, 0, -r * N); g.restore();
      a += widths[i] / 2 / (r * N);
    });
    g.restore();
  };
  word('CHIỀU  SPORT', 0, 25); word('265/35 ZR20  99Y', Math.PI * 0.62, 17); word('GRAND TOURING', Math.PI, 20);
  word('TUBELESS  XL', -Math.PI * 0.62, 15);
  const src = g.getImageData(0, 0, N, N).data, out = g.createImageData(N, N);
  const h = (x, y) => src[(((y + N) % N) * N + ((x + N) % N)) * 4] / 255;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      // texture rows run downwards in glTF space, so +v is down the canvas
      const dx = (h(x + 1, y) - h(x - 1, y)) * 2.2, dy = (h(x, y + 1) - h(x, y - 1)) * 2.2;
      const l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
      out.data[i] = 127.5 - (dx / l) * 127.5;
      out.data[i + 1] = 127.5 + (dy / l) * 127.5;
      out.data[i + 2] = 127.5 + (1 / l) * 127.5;
      out.data[i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.anisotropy = 8;
  return t;
}

function glowTexture(inner, outer) {
  const [c, g] = canvas(128, 128);
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(1, outer);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// What the lamps throw on the world: a flat cut-off, a hot spot far down the road and a soft wide
// foreground, instead of one round disc.
// Every player vehicle throws the same beam. The source sits well above the lamps: from their real
// height the light would graze the asphalt and the road ahead would stay black.
export const BEAM = 260;
let beamMap = null;
export function dippedBeam(spot, front = 2.3, height = 2.3) {
  const reach = 27, drop = height + 0.35;
  spot.color.set('#fff0d6');
  Object.assign(spot, { distance: 140, angle: 0.66, penumbra: 0.8, decay: 0.9 });
  spot.position.set(0, height, -front);
  spot.target.position.set(0, -0.35, -front - reach);
  spot.map = beamMap ||= beamTexture(0.66, Math.atan2(2.65, reach));
  return spot;
}

// The road takes the beam at a grazing angle; what stands upright close in front of it (a pale van, a wall)
// gets several times as much and came out a featureless white. So on upright surfaces the light these lamps
// cast is held along a soft knee. It is the light that is held, not the colour it shows, so panels, lettering
// and stonework keep their contrast; the road is left as it is. (The only spot light is the headlight.)
const KNEE = '1.2', SOFT = '.4';
// Its own glint on the ground is held too. Wet asphalt mirrors a beam at a grazing angle hundreds of times
// brighter than it lights it: a camera looking back into the headlamps (the roadside shot) saw half the
// picture go white. The wet shine stays, held well under the brightness at which the glow begins.
const GLINT = '.2', GLINT_ROOM = '.25';
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  /(getShadow\( spotShadowMap\[ i \][^\n]*\n\s*#endif\s*)(RE_Direct\([^;]*;)/, (_, shadow, lit) => `${shadow}{
      float falling = saturate( dot( geometryNormal, directLight.direction ) ) * max( directLight.color.r, max( directLight.color.g, directLight.color.b ) );
      if ( falling > ${KNEE} ) {
        float upright = 1. - smoothstep( .9, .98, abs( dot( geometryNormal, viewMatrix[ 1 ].xyz ) ) ); // a bonnet counts
        directLight.color *= mix( 1., ( ${KNEE} + ${SOFT} * log( 1. + ( falling - ${KNEE} ) / ${SOFT} ) ) / falling, upright );
      }
    }
    {
      vec3 beamBefore = reflectedLight.directSpecular;
      ${lit}
      vec3 glint = reflectedLight.directSpecular - beamBefore;
      float peak = max( glint.r, max( glint.g, glint.b ) );
      if ( peak > ${GLINT} && dot( geometryNormal, viewMatrix[ 1 ].xyz ) > .8 ) reflectedLight.directSpecular = beamBefore + glint * ( ( ${GLINT} + ${GLINT_ROOM} * ( 1. - exp( ( ${GLINT} - peak ) / ${GLINT_ROOM} ) ) ) / peak );
    }`);

// A dipped headlight as the road sees it: a flat cut-off just under the horizon, a hot band 15-60 m
// ahead and soft light to both sides.
function beamTexture(angle, pitch) {
  const N = 256, [c, g] = canvas(N, N), img = g.createImageData(N, N), half = Math.tan(angle), deg = 180 / Math.PI;
  for (let y = 0; y < N; y++) {
    const elevation = Math.atan((1 - (y + 0.5) / N * 2) * half) * deg - pitch * deg;
    for (let x = 0; x < N; x++) {
      const azimuth = Math.atan(((x + 0.5) / N * 2 - 1) * half) * deg;
      const under = 1 - smooth(-0.5, 0.9, elevation);
      const fall = elevation < -7 ? Math.exp((elevation + 7) / 6) : 1;
      const spread = 0.66 * Math.exp(-((azimuth / 17) ** 2)) + 0.42 * Math.exp(-((azimuth / 36) ** 2));
      // a little spill above the cut-off picks out signs and posts
      const v = Math.min(1, under * fall * spread + 0.07 * Math.exp(-((azimuth / 20) ** 2)) * (1 - smooth(1, 14, elevation)));
      const i = (y * N + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(v * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
}

/* ---------- materials ---------- */
// Polished paint and glass turn small lamps into blinding points that the bloom blows into blobs:
// cap the direct glints (reflections of the sky and scenery are untouched).
function tame(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.7));
    #ifdef USE_CLEARCOAT
      clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(1.7));
    #endif`);
}
function tamed(m) {
  m.onBeforeCompile = tame;
  m.customProgramCacheKey = () => 'car-tamed';
  return m;
}

// Rain beads: droplets are spheres scattered in space, so wherever one meets the body it leaves a
// little dome of the right size on any surface. They only tilt the reflections.
const BEADS = `
  uniform float uWet; varying vec3 vCar;
  float beadHeight(){
    if (uWet < .02) return 0.;
    float height = 0.;
    for (int i = 0; i < 2; i++) {
      float scale = i == 0 ? 46. : 92.;
      vec3 q = vCar * scale + float(i) * 17.31, id = floor(q), f = fract(q) - .5;
      float h = fract(sin(dot(id, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      if (h > uWet * .6) continue;
      vec3 o = (fract(h * vec3(13.1, 37.7, 91.3)) - .5) * .36;
      float r = .13 + .19 * fract(h * 57.), d = length(f - o);
      // fade out once a droplet is smaller than a pixel
      float near = 1. - smoothstep(.07, .24, length(fwidth(vCar)) * scale);
      height = max(height, sqrt(max(r * r - d * d, 0.)) / scale * near);
    }
    return height;
  }
  vec3 beadNormal(vec3 n, vec3 viewPos, float h){
    vec3 sx = dFdx(viewPos), sy = dFdy(viewPos), r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1);
    vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * .5 / max(abs(det), 1e-12);
    // a shallow lens: never tip the reflection so far that it looks into the ground
    float steep = length(grad);
    return normalize(n - grad * min(1., .35 / max(steep, 1e-4)));
  }`;
function beads(sh, normalName) {
  sh.uniforms.uWet = wetness;
  if (!sh.vertexShader.includes('varying vec3 vCar;')) {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar = position;');
  }
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\n' + BEADS)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float bead = beadHeight();
      if (uWet >= .02) ${normalName} = beadNormal(${normalName}, -vViewPosition, bead);`);
}

// Deep metallic flake paint under a clear coat. The black rear panel, the light bar and the panel
// gap around them are painted in the shader so their edges stay crisp at any distance.
function paintMaterial(color, flakes, uniforms) {
  const m = phys({
    color, metalness: 0.82, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.028,
    normalMap: flakes, normalScale: new THREE.Vector2(0.22, 0.22), envMapIntensity: 1.3,
  });
  m.onBeforeCompile = (sh) => {
    tame(sh);
    Object.assign(sh.uniforms, uniforms);
    beads(sh, 'clearcoatNormal');
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCarN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCarN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCarN; uniform float uTail;
        float boxSdf(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float back = smoothstep(1.66, 1.70, vCar.z) * step(.25, vCarN.z);
        float taper = .66 + .10 * smoothstep(.52, .76, vCar.y);
        float sd = boxSdf(vec2(vCar.x, vCar.y - .645), vec2(taper, .128), .07);
        float aa = max(fwidth(sd), .0006);
        float panel = (1. - smoothstep(-aa, aa, sd)) * back;
        float gap = (1. - smoothstep(.0035, .0035 + aa, abs(sd - .004))) * back;
        float bar = (1. - smoothstep(-aa, aa, boxSdf(vec2(vCar.x, vCar.y - .737), vec2(.70, .0105), .0105))) * back;
        // smoked lamp housings below the daytime strips
        float lx = abs(vCar.x), top = .627 + (lx - .47) * .2, tall = mix(.066, .02, clamp((lx - .52) / .26, 0., 1.));
        float ld = max(max(vCar.y - top, top - tall - vCar.y), max(.455 + (top - vCar.y) * .9 - lx, lx - .775));
        float la = max(fwidth(ld), .0006);
        float front = step(vCar.z, -1.95) * step(vCarN.z, -.15);
        float housing = (1. - smoothstep(-la, la, ld)) * front;
        gap = max(gap, (1. - smoothstep(.0028, .0028 + la, abs(ld - .0032))) * front);
        panel = max(panel, housing);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.006, .006, .008), panel) * (1. - gap);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .004, .006), bar);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, .14, panel); metalnessFactor = mix(metalnessFactor, .15, panel);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, panel));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1., .0, .004) * bar * uTail;`);
  };
  m.customProgramCacheKey = () => 'car-paint';
  return m;
}

// Tinted safety glass: what is behind is dimmed, but reflections keep their full strength.
function glassMaterial(tint, opacity) {
  const m = phys({
    color: tint, metalness: 0, roughness: 0.02, transparent: true, opacity, depthWrite: false,
    premultipliedAlpha: true, envMapIntensity: 1.5, ior: 1.52,
  });
  m.onBeforeCompile = (sh) => {
    tame(sh);
    beads(sh, 'normal');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <opaque_fragment>', `
        float fres = pow(1. - saturate(dot(geometryViewDir, geometryNormal)), 4.);
        outgoingLight = totalDiffuse * diffuseColor.a + totalSpecular;
        diffuseColor.a = mix(diffuseColor.a, .92, fres);
        #include <opaque_fragment>`)
      .replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'car-glass';
  return m;
}

// The drilled pattern melts into its average shade as the wheel spins up.
const smear = { value: 0 };
function smearing(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSmear = smear;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSmear;')
      .replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, uSmear * 9.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, uSmear));`);
  };
  m.customProgramCacheKey = () => 'car-disc';
  return m;
}

let M = null; // shared materials
function makeMaterials(src) {
  const tex = (cls, slot) => src[cls]?.[slot] || null;
  const aoMap = tex('trim', 'aoMap') || tex('mech', 'aoMap');
  const rep = (t, x, y = x, oy = 0) => {
    if (!t) return t;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(x, y);
    t.offset.set(0, oy);
    t.anisotropy = 8;
    return t;
  };
  const hex = rep(tex('accent', 'normalMap'), 200, 400);
  const stitch = rep(tex('leather', 'normalMap'), 100, 100);
  const flakes = rep(tex('paint', 'normalMap'), 30, 30);
  if (flakes) { flakes.magFilter = THREE.NearestFilter; flakes.needsUpdate = true; }
  const discC = rep(tex('disc', 'map'), 20, 10), discN = rep(tex('disc', 'normalMap'), 20, 10);
  const treadN = rep(tex('tread', 'normalMap'), 1, 4, 1.5);
  const ao = { aoMap, aoMapIntensity: 1 };
  M = {
    flakes,
    black: tamed(phys({ color: '#060608', metalness: 0.4, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 })),
    glass: glassMaterial('#0c141c', 0.3),
    trim: std({ color: '#0a0a0b', roughness: 0.55, ...ao }),
    wiper: std({ color: '#08080a', roughness: 0.38, metalness: 0.5 }),
    mech: std({ color: '#141518', roughness: 0.55, metalness: 0.55, normalMap: tex('mech', 'normalMap'), ...ao }),
    plastic: std({ color: '#0d0d0f', roughness: 0.5, normalMap: hex, envMapIntensity: 0.55, ...ao }),
    floor: std({ color: '#0b0b0c', roughness: 0.92, envMapIntensity: 0.4, ...ao }),
    hardware: std({ color: '#a7abb2', roughness: 0.32, metalness: 1, ...ao }),
    accent: std({ color: '#4a0705', roughness: 0.46, normalMap: hex, envMapIntensity: 0.6, ...ao }),
    leather: std({ color: '#141212', roughness: 0.44, normalMap: stitch, envMapIntensity: 0.6, ...ao }),
    dash: std({ color: '#050505', roughness: 0.4, emissive: '#ff6a10', emissiveIntensity: 1.2, emissiveMap: tex('dash', 'emissiveMap') }),
    plate: std({ map: plateTexture(), roughness: 0.42, metalness: 0.1 }),
    signal: std({ color: '#3a1a02', roughness: 0.12, metalness: 0.4, emissive: '#ff8a10', emissiveIntensity: 0.06 }),
    tail: std({ color: '#2c0103', roughness: 0.08, metalness: 0.3, emissive: '#ff0000', emissiveIntensity: 0.8 }),
    head: std({ color: '#dfe8ff', roughness: 0.1, emissive: '#cfdcff', emissiveIntensity: 1.8 }),
    mirror: tamed(std({ color: '#c2ccd8', roughness: 0.03, metalness: 1 })),
    tyreside: std({ color: '#0e0e10', roughness: 0.68, normalMap: sidewallNormal(), envMapIntensity: 0.55, ...ao }),
    tread: std({ color: '#0b0b0c', roughness: 0.86, normalMap: treadN, envMapIntensity: 0.4, ...ao }),
    rimdark: std({ color: '#565b64', roughness: 0.3, metalness: 0.95, envMapIntensity: 1.6, ...ao, aoMapIntensity: 0.6 }),
    rimpolish: tamed(std({ color: '#d7dbe2', roughness: 0.22, metalness: 1, envMapIntensity: 1.9, ...ao, aoMapIntensity: 0.35 })),
    disc: smearing(std({ color: '#8d9096', map: discC, normalMap: discN, roughness: 0.42, metalness: 0.95, ...ao })),
    caliper: phys({ color: '#b00a10', roughness: 0.34, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, ...ao }),
    lodDark: std({ color: '#0a0a0c', roughness: 0.45, metalness: 0.3 }),
    lodHead: std({ color: '#dfe8ff', roughness: 0.1, emissive: '#e8eeff', emissiveIntensity: 1.2 }),
    lodTail: std({ color: '#2c0103', roughness: 0.1, emissive: '#ff0000', emissiveIntensity: 0.8 }),
    lodWheel: std({ vertexColors: true, roughness: 0.45, metalness: 0.6 }),
    shadow: null,
    lens: phys({ color: '#8d9cbc', roughness: 0.02, metalness: 0.9, clearcoat: 1, clearcoatRoughness: 0.02, emissive: '#fff4de', emissiveIntensity: 0 }),
    bezel: std({ color: '#050506', roughness: 0.2, metalness: 0.7 }),
    chrome: tamed(std({ color: '#cfd3da', roughness: 0.14, metalness: 1 })),
    soot: std({ color: '#020202', roughness: 0.9 }),
  };
  const aoTex = new THREE.TextureLoader().load(aoUrl);
  M.shadow = new THREE.MeshBasicMaterial({
    color: '#000000', alphaMap: aoTex, transparent: true, opacity: 0.98, depthWrite: false, fog: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

/* ---------- loading ---------- */
// glTF stores quantised vertices; flatten them into car space once.
function floatGeometry(mesh) {
  const src = mesh.geometry, g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) {
    const n = a.itemSize, arr = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) arr[i * n + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(arr, n));
  }
  g.setIndex(src.index);
  g.applyMatrix4(mesh.matrixWorld);
  return g;
}

// Split a rim into the outer lip, which looks the same at any speed, and the spokes, which smear.
function splitRim(g, radius) {
  const p = g.attributes.position, idx = g.index.array;
  const lip = [], spokes = [];
  const r = (i) => Math.hypot(p.getY(i), p.getZ(i));
  for (let i = 0; i < idx.length; i += 3) {
    const t = [idx[i], idx[i + 1], idx[i + 2]];
    (t.every((v) => r(v) > radius) ? lip : spokes).push(...t);
  }
  const part = (list) => { const o = g.clone(); o.setIndex(list); return o; };
  return [part(lip), part(spokes)];
}

// The spoke face seen head on, unrolled into (angle, radius), plus its depth profile.
function rimProfile(parts, outer) {
  const S = 256, R = 48, size = 360;
  const depth = new Float32Array(size * size).fill(1e9), shade = new Uint8Array(size * size);
  const to = (v) => (v / outer) * (size / 2) + size / 2;
  for (const [g, value] of parts) {
    const p = g.attributes.position, idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const t = [idx[i], idx[i + 1], idx[i + 2]];
      const x = t.map((k) => to(p.getZ(k))), y = t.map((k) => to(p.getY(k))), d = t.map((k) => p.getX(k));
      const area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]);
      if (Math.abs(area) < 1e-6) continue;
      for (let py = Math.max(0, Math.floor(Math.min(...y))); py <= Math.min(size - 1, Math.ceil(Math.max(...y))); py++) {
        for (let px = Math.max(0, Math.floor(Math.min(...x))); px <= Math.min(size - 1, Math.ceil(Math.max(...x))); px++) {
          const cx = px + 0.5, cy = py + 0.5;
          const b = ((x[0] - cx) * (y[2] - cy) - (x[2] - cx) * (y[0] - cy)) / area;
          const c = ((x[1] - cx) * (y[0] - cy) - (x[0] - cx) * (y[1] - cy)) / area;
          const a = 1 - b - c;
          if (a < -1e-4 || b < -1e-4 || c < -1e-4) continue;
          // the left wheel faces -x, so the nearest surface has the smallest x
          const z = a * d[0] + b * d[1] + c * d[2], k = py * size + px;
          if (z < depth[k]) { depth[k] = z; shade[k] = value; }
        }
      }
    }
  }
  const data = new Uint8Array(S * R * 4), face = [];
  for (let j = 0; j < R; j++) {
    let sum = 0, n = 0;
    for (let i = 0; i < S; i++) {
      const a = (i / S) * Math.PI * 2;
      let cov = 0, col = 0;
      for (let q = 0; q < 4; q++) {
        const r = ((j + 0.125 + q * 0.25) / R) * (size / 2);
        const px = Math.floor(size / 2 + Math.sin(a) * r), py = Math.floor(size / 2 + Math.cos(a) * r);
        const k = clamp(py, 0, size - 1) * size + clamp(px, 0, size - 1);
        if (shade[k]) { cov += 0.25; col += 0.25 * shade[k]; sum += depth[k]; n++; }
      }
      const o = (j * S + i) * 4;
      data[o] = Math.round(col); data[o + 1] = Math.round(cov * 255); data[o + 3] = 255;
    }
    face.push(n > S * 0.2 ? sum / n : null);
  }
  for (let j = 1; j < R; j++) if (face[j] === null) face[j] = face[j - 1];
  for (let j = R - 2; j >= 0; j--) if (face[j] === null) face[j] = face[j + 1];
  const tex = new THREE.DataTexture(data, S, R, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return { tex, face, radius: outer };
}

// A dished disc that stands in for the spinning spokes, smeared as a camera would see them.
function blurMaterial(tex, radius, uniforms) {
  const m = std({ color: '#ffffff', roughness: 0.38, metalness: 0.85, envMapIntensity: 1.9, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { uPolar: { value: tex }, uRadius: { value: radius } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHub;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHub = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vHub; uniform sampler2D uPolar; uniform float uRadius, uPhi, uArc, uFade;`)
      .replace('#include <map_fragment>', `
        float rr = length(vHub.yz) / uRadius;
        float a0 = atan(vHub.z, vHub.y) - uPhi;
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        vec2 acc = vec2(0.);
        for (int i = 0; i < 20; i++) {
          float a = a0 + uArc * ((float(i) + jit) / 20. - .5);
          acc += textureLod(uPolar, vec2(a / 6.2831853, rr), 0.).rg;
        }
        acc /= 20.;
        // a touch brighter than the average: the eye follows the glinting spoke edges
        float albedo = pow(acc.x / max(acc.y, .001), 2.2) * 1.7 + .08;
        float ring = 1. + .16 * sin(rr * 93.) * sin(rr * 41. + 1.7);
        diffuseColor = vec4(vec3(albedo * ring), clamp(acc.y * 1.3, 0., 1.) * uFade);`);
  };
  m.customProgramCacheKey = () => 'wheel-blur';
  return m;
}

function raycastOn(meshes, origin, dir) {
  const ray = new THREE.Raycaster(origin, dir.clone().normalize());
  const hit = ray.intersectObjects(meshes, false)[0];
  return hit ? { point: hit.point, normal: hit.face.normal.clone() } : null;
}

// Small parts the scanned model does not have: projector lenses, exhaust tips, diffuser fins.
function addDetails(shell) {
  const parts = [];
  const temp = shell.map((g) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
  temp.forEach((m) => m.updateMatrixWorld(true));
  const add = (g, mat, pos, normal, spin = 0) => {
    g.rotateZ(spin);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());
    g.applyQuaternion(q).translate(pos.x, pos.y, pos.z);
    parts.push([g, mat]);
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // projector modules in the housing under each daytime light strip
  for (const s of [-1, 1]) {
    for (const [x, y] of [[0.515, 0.592], [0.578, 0.608], [0.641, 0.624]]) {
      const hit = raycastOn(temp, V(x * s, y, -4), V(0, 0, 1));
      if (!hit) continue;
      const n = hit.normal;
      if (n.z > 0) n.negate();
      // turn each lens part of the way towards the road ahead
      const face = n.clone().lerp(V(0, 0.1, -1).normalize(), 0.5).normalize();
      const base = hit.point.clone().addScaledVector(n, 0.001);
      add(new THREE.TorusGeometry(0.0185, 0.0028, 8, 28), M.chrome, base.clone().addScaledVector(face, 0.003), face);
      add(new THREE.SphereGeometry(0.0168, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.45),
        M.lens, base.clone().addScaledVector(face, 0.0015), face);
    }
  }
  // twin exhaust tips set into the diffuser
  for (const s of [-1, 1]) {
    const hit = raycastOn(temp, V(0.46 * s, 0.345, 4), V(0, 0, -1));
    const z = hit ? hit.point.z : 1.9;
    const at = V(0.46 * s, 0.345, z - 0.02);
    const tip = new THREE.CylinderGeometry(0.052, 0.05, 0.08, 32, 1, true).rotateX(Math.PI / 2).scale(1.6, 0.8, 1);
    add(tip, M.chrome, at.clone().setZ(z + 0.004), V(0, 0, 1));
    add(new THREE.TorusGeometry(0.052, 0.0055, 10, 36).scale(1.6, 0.8, 1), M.chrome, at.clone().setZ(z + 0.044), V(0, 0, 1));
    add(new THREE.CircleGeometry(0.049, 28).scale(1.6, 0.8, 1), M.soot, at.clone().setZ(z + 0.014), V(0, 0, 1));
  }
  // diffuser strakes under the tail
  for (const x of [-0.27, 0.27]) {
    const fin = new THREE.BoxGeometry(0.014, 0.085, 0.3);
    fin.rotateX(-0.2).translate(x, 0.225, 1.76);
    parts.push([fin, M.bezel]);
  }
  temp.forEach((m) => m.material.dispose());
  return parts;
}

let asset = null, loading = null;
export function loadCar() {
  return loading ||= (async () => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(carGlb.slice().buffer, '');
    gltf.scene.updateMatrixWorld(true);
    const groups = {}, src = {}, drivers = [];
    for (const node of gltf.scene.children) {
      node.traverse((o) => {
        if (!o.isMesh) return;
        const name = o.name, cls = name.split('__')[1];
        if (name.startsWith('driver__')) drivers.push({ geometry: floatGeometry(o), material: o.material });
        else {
          if (cls && !name.startsWith('lod')) src[cls] ||= o.material;
          groups[name] = floatGeometry(o);
        }
      });
    }
    makeMaterials(src);
    for (const d of drivers) {
      d.material.envMapIntensity = 0.55;
      if (d.material.map) d.material.map.anisotropy = 4;
    }
    const body = [], rims = {}, wheels = {};
    for (const [name, g] of Object.entries(groups)) {
      if (name.startsWith('body__')) body.push({ cls: name.split('__')[1], geometry: g, inside: name.endsWith('__in') });
      const w = name.match(/^(wheel|pad)([FR][LR])__(\w+)/);
      if (w) (wheels[w[2]] ||= []).push({ fixed: w[1] === 'pad', cls: w[3], geometry: g });
    }
    // rim radius and the face profile for the motion blur, taken from the front left wheel
    let outer = 0;
    for (const p of wheels.FL) {
      if (!p.cls.startsWith('rim')) continue;
      const a = p.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) outer = Math.max(outer, Math.hypot(a.getY(i), a.getZ(i)));
    }
    const lipR = outer * 0.86, spokeParts = [];
    for (const [id, parts] of Object.entries(wheels)) {
      for (const p of parts) {
        if (!p.cls.startsWith('rim')) continue;
        [p.geometry, rims[id + p.cls]] = splitRim(p.geometry, lipR);
        if (id === 'FL') spokeParts.push([rims[id + p.cls], p.cls === 'rimpolish' ? 205 : 128]);
      }
    }
    const profile = rimProfile(spokeParts, lipR * 1.03);
    const pts = [];
    const sideX = Math.min(...profile.face);
    for (let i = 0; i <= 12; i++) {
      const j = Math.min(profile.face.length - 1, Math.round((i / 12) * (profile.face.length - 1)));
      pts.push(new THREE.Vector2((i / 12) * profile.radius, Math.max(sideX, profile.face[j]) - 0.004));
    }
    // lathe turns about +y: lay the axle along x, keeping the sign of the depth
    const discL = new THREE.LatheGeometry(pts, 64).rotateZ(-Math.PI / 2);
    const discR = discL.clone().scale(-1, 1, 1);
    const shell = body.filter((b) => ['paint', 'black', 'trim'].includes(b.cls) && !b.inside).map((b) => b.geometry);
    asset = {
      body, wheels, rims, drivers, profile, discs: [discL, discR],
      details: addDetails(shell),
      lod: ['paint', 'dark', 'head', 'tail'].map((k) => groups[`lod__${k}`]),
      lodWheel: groups.lodwheel,
      shadow: new THREE.PlaneGeometry(3.6, 6.4).rotateX(-Math.PI / 2),
      glow: {
        red: glowTexture('rgba(255,40,24,1)', 'rgba(255,0,0,0)'),
        plane: new THREE.PlaneGeometry(1.9, 1.3).rotateX(-Math.PI / 2),
      },
    };
    return asset;
  })();
}
loadCar().catch((e) => console.error('car model', e));

/* ---------- a car ---------- */
export function makeCar(color, { lights = false, detail = lights, driver = true } = {}) {
  const car = new THREE.Group();
  const ticker = new THREE.Object3D(); // first child: animates the car before its parts are placed
  const sway = new THREE.Group(); // body roll, pitch and heave; the wheels stay on the road
  car.add(ticker, sway);
  const uniforms = { uTail: { value: 0.5 } };
  const paint = phys({ color, metalness: 0.82, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.03 });

  const wheels = [], pivots = [];
  for (const id of ORDER) {
    const pivot = new THREE.Group(), spin = new THREE.Group();
    pivot.position.fromArray(HUBS[id]);
    pivot.add(spin);
    car.add(pivot);
    wheels.push(spin);
    pivots.push(pivot);
  }

  let spot = null;
  if (lights) {
    spot = dippedBeam(new THREE.SpotLight(), 2.3);
    car.add(spot, spot.target);
  }

  const self = { group: car, wheels, spot, paint };
  const mats = {}; // per-car copies of the lamp materials
  const blur = { uPhi: { value: 0 }, uArc: { value: 0 }, uFade: { value: 0 } };
  const blurL = { uPhi: blur.uPhi, uArc: blur.uArc, uFade: blur.uFade };
  const spokes = [], discs = [], envMaterials = new Set();
  let glow = null, built = false;

  const add = (parent, g, mat, casts = false, receives = true) => {
    const m = new THREE.Mesh(g, mat);
    m.castShadow = casts;
    m.receiveShadow = receives;
    parent.add(m);
    return m;
  };

  function build(a) {
    if (detail) {
      const rich = paintMaterial(color, M.flakes, uniforms);
      // keep the object the caller already holds
      paint.normalMap = rich.normalMap;
      paint.normalScale.copy(rich.normalScale);
      paint.metalness = rich.metalness;
      paint.roughness = rich.roughness;
      paint.clearcoatRoughness = rich.clearcoatRoughness;
      paint.envMapIntensity = rich.envMapIntensity;
      paint.onBeforeCompile = rich.onBeforeCompile;
      paint.customProgramCacheKey = rich.customProgramCacheKey;
      paint.needsUpdate = true;
      mats.tail = M.tail.clone(); mats.head = M.head.clone(); mats.lens = M.lens.clone();
      for (const { cls, geometry, inside } of a.body) {
        const mat = cls === 'paint' ? paint : mats[cls] || M[cls];
        const casts = !inside && ['paint', 'black', 'trim', 'mech'].includes(cls);
        const m = add(sway, geometry, mat, casts, cls !== 'glass' && cls !== 'head' && cls !== 'tail');
        if (cls === 'glass') m.renderOrder = 2;
      }
      for (const [g, mat] of a.details) add(sway, g, mat === M.lens ? mats.lens : mat);
      if (driver) for (const d of a.drivers) add(sway, d.geometry, d.material);
      ORDER.forEach((id, i) => {
        const right = i % 2;
        for (const p of a.wheels[id]) {
          const m = add(p.fixed ? pivots[i] : wheels[i], p.geometry, M[p.cls], p.cls === 'tread');
          if (p.cls.startsWith('rim')) spokes.push(add(wheels[i], a.rims[id + p.cls], m.material));
        }
        const u = right ? blur : blurL;
        const disc = add(pivots[i], a.discs[right], blurMaterial(a.profile.tex, a.profile.radius, u), false, true);
        disc.renderOrder = 1;
        disc.visible = false;
        discs.push(disc);
      });
    } else {
      const [body, dark, head, tail] = a.lod;
      const glassless = [[body, paint, true], [dark, M.lodDark, true], [head, M.lodHead, false], [tail, M.lodTail, false]];
      for (const [g, mat, casts] of glassless) if (g) add(sway, g, mat, casts);
      ORDER.forEach((id, i) => {
        const m = add(wheels[i], a.lodWheel, M.lodWheel);
        if (i % 2) m.rotation.y = Math.PI;
      });
    }
    const shadow = add(car, a.shadow, M.shadow, false, false);
    shadow.position.y = 0.014;
    shadow.renderOrder = 1;
    if (lights) {
      glow = add(car, a.glow.plane, new THREE.MeshBasicMaterial({
        map: a.glow.red, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
        polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      }), false, false);
      glow.position.set(0, 0.02, 2.45);
      glow.renderOrder = 3;
    }
    // The reflection probe writes into materials, so the player's car gets its own copies of the shared
    // ones: a second car of the same model (the showroom) must never see a texture from another canvas.
    // The dashboard and far-lamp materials are lit up in place, so they stay shared and unreflective.
    const own = new Map(), shared = new Set(Object.values(M)), live = [M.dash, M.lodHead, M.lodTail];
    const copy = (m) => {
      if (!shared.has(m) || live.includes(m)) return m;
      if (!own.has(m)) {
        const c = m.clone();
        c.onBeforeCompile = m.onBeforeCompile;
        c.customProgramCacheKey = m.customProgramCacheKey;
        own.set(m, c);
      }
      return own.get(m);
    };
    car.traverse((o) => {
      if (!o.material) return;
      if (lights) o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
      for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && !live.includes(m)) envMaterials.add(m);
    });
    for (const m of envMaterials) m.userData.env = m.envMapIntensity;
    built = true;
    self.built = true;
  }
  // once the model is in memory a car is complete at once, as the showroom needs it
  if (asset) { build(asset); self.ready = Promise.resolve(self); }
  else self.ready = loadCar().then((a) => { build(a); return self; });

  /* ----- motion, lamps and reflections ----- */
  const prev = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, spin: 0, time: 0, speed: 0, first: true };
  const spring = { roll: 0, vr: 0, pitch: 0, vp: 0, heave: 0, vh: 0 };
  let brake = 0, forcedBrake = 0, clock = 0, frames = 0, rain = 0, motion = null, pull = 0;

  function step() {
    const now = performance.now() / 1000;
    const raw = now - prev.time;
    // a second render of the same frame (reflection probe, camera) must not count as standing still
    const same = !prev.first && car.position.x === prev.pos.x && car.position.z === prev.pos.z && wheels[0].rotation.x === prev.spin;
    if (same && raw < 0.25) return;
    // the game says how long the frame was and how fast the car goes: wall-clock differences are too noisy
    const dt = motion ? clamp(motion.dt, 0.001, 0.05) : clamp(raw, 0.004, 0.05);
    prev.time = now;
    clock += dt;
    const p = car.position, yaw = car.rotation.y, pitch = car.rotation.x, spin = wheels[0].rotation.x;
    const moved = prev.first ? 0 : Math.hypot(p.x - prev.pos.x, p.z - prev.pos.z);
    // a jump means the world was re-centred or the map changed
    const jumped = prev.first || moved > 12;
    let speed = motion ? motion.speed : jumped ? prev.speed : moved / dt;
    if (!motion) speed = prev.speed + (speed - prev.speed) * Math.min(1, dt * 8);
    pull += ((jumped ? 0 : clamp((speed - prev.speed) / dt, -8, 8)) - pull) * Math.min(1, dt * 4);
    const accel = pull;
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const yawRate = jumped ? 0 : clamp(wrap(yaw - prev.yaw) / dt, -0.8, 0.8);
    const crest = jumped ? 0 : clamp((pitch - prev.pitch) / dt, -0.5, 0.5);
    const turned = prev.first ? 0 : Math.abs(spin - prev.spin);
    prev.pos.copy(p); prev.yaw = yaw; prev.pitch = pitch; prev.spin = spin; prev.speed = speed; prev.first = false;

    // suspension: a lightly damped spring for roll, pitch and heave
    const live = smooth(2, 25, speed);
    const bump = (Math.sin(clock * 11.3) * Math.sin(clock * 4.7) + Math.sin(clock * 23.9 + 2) * 0.4) * live;
    const rollTo = clamp(-speed * yawRate * 0.0105, -0.05, 0.05);
    const pitchTo = clamp(accel * 0.004 - crest * 0.12, -0.03, 0.03);
    const k = 70, c = 11;
    spring.vr += ((rollTo - spring.roll) * k - spring.vr * c) * dt; spring.roll += spring.vr * dt;
    spring.vp += ((pitchTo - spring.pitch) * k - spring.vp * c) * dt; spring.pitch += spring.vp * dt;
    spring.vh += ((bump * 0.006 - spring.heave) * 220 - spring.vh * 14) * dt; spring.heave += spring.vh * dt;
    sway.rotation.set(spring.pitch, 0, spring.roll, 'ZXY');
    sway.position.y = spring.heave;

    // front wheels follow the bend in the road
    const steer = speed > 2 ? clamp(Math.atan((2.8 * yawRate) / speed), -0.4, 0.4) : 0;
    pivots[0].rotation.y += (steer - pivots[0].rotation.y) * Math.min(1, dt * 6);
    pivots[1].rotation.y = pivots[0].rotation.y;

    // smear the spokes by the angle turned during a 1/55 s exposure
    if (detail) {
      // no more than a soft streak: a longer smear turns the alloys into dark discs
      const now55 = Math.min(0.42, (turned / dt) / 55);
      const arc = turned ? blur.uArc.value + (now55 - blur.uArc.value) * Math.min(1, dt * 14) : blur.uArc.value * 0.8;
      const fade = smooth(0.07, 0.2, arc);
      blur.uPhi.value = spin % (Math.PI * 2);
      blur.uArc.value = arc;
      blur.uFade.value = fade;
      for (const d of discs) d.visible = fade > 0.01;
      for (const s of spokes) s.visible = fade < 0.6;
      // tread, lettering and disc drilling blur into smooth surfaces
      M.tread.normalScale.setScalar(1 - 0.75 * fade);
      M.tyreside.normalScale.setScalar(1 - 0.7 * fade);
      smear.value = fade;
    }

    if (spot) {
      world.night = world.override ?? clamp(spot.intensity / (BEAM * 0.95), 0, 1);
      wetness.value += (rain - wetness.value) * (jumped ? 1 : Math.min(1, dt * 0.35));
    }
    const night = world.night;
    brake += ((forcedBrake || (!motion && accel < -2.5) ? 1 : 0) - brake) * Math.min(1, dt * 10);
    if (mats.tail) {
      // kept low on purpose: brighter red turns orange in the filmic tone curve
      mats.tail.emissiveIntensity = 0.45 + night * 0.65 + brake * 1.6;
      mats.head.emissiveIntensity = 1.6 + night * 4.5;
      mats.lens.emissiveIntensity = smooth(0.3, 0.9, night) * 3.5;
      uniforms.uTail.value = 0.35 + night * 0.8 + brake * 1.4;
      M.dash.emissiveIntensity = 0.5 + night * 1.5;
    } else {
      M.lodHead.emissiveIntensity = 0.9 + night * 4;
      M.lodTail.emissiveIntensity = 0.5 + night * 0.7;
    }
    if (glow) glow.material.opacity = smooth(0.25, 1, night) * (0.05 + brake * 0.14);
  }
  ticker.updateMatrixWorld = function (force) {
    if (built) step();
    THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
  };

  self.setNight = (n) => { world.override = n; };
  // 0 dry .. 1 pouring: droplets gather and dry off gradually
  self.setWet = (w) => { rain = clamp(w, 0, 1); };
  self.setBrake = (b) => { forcedBrake = b ? 1 : 0; };
  // once a frame with the same step that moved the car
  self.drive = (dt, speed) => { motion = { dt, speed }; };

  /*
   * Live reflections of the scenery in paint and glass. Call once per frame before rendering.
   * One face of a small cube map is drawn every `every` calls, which spreads the cost thinly.
   */
  let probe = null, on = false, calls = 0;
  const use = (map, gain) => {
    for (const m of envMaterials) {
      if (m.envMap !== map) { m.envMap = map; m.needsUpdate = true; }
      m.envMapIntensity = gain * m.userData.env;
    }
  };
  self.reflect = (renderer, scene, enabled = true, every = 2) => {
    if (!built) return;
    // The ambient light of a white sky is raised above 1; on polished paint that factor sets the roof
    // aglow. The probe already sees the sky at that strength, so the car never multiplies it again.
    const gain = Math.min(1, scene.environmentIntensity);
    if (!enabled) {
      on = false;
      use(scene.environment, gain); // no live probe: the sky map stands in
      return;
    }
    use(on ? probe.target.texture : scene.environment, gain);
    if (calls++ % every) return;
    if (!probe) {
      const target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
      const cube = new THREE.CubeCamera(0.6, 260, target);
      cube.coordinateSystem = renderer.coordinateSystem;
      cube.updateCoordinateSystem();
      probe = { target, cube, faces: 0 };
    }
    const face = [0, 1, 5, 4, 3, 2][frames++ % 6];
    const cam = probe.cube.children[face];
    probe.cube.position.set(car.position.x, car.position.y + 1.05, car.position.z);
    probe.cube.updateMatrixWorld(true);
    const keep = {
      target: renderer.getRenderTarget(), auto: renderer.shadowMap.autoUpdate, back: scene.background,
      strength: scene.backgroundIntensity,
    };
    // hide the bodywork but never the lamps: changing the light count would rebuild every shader
    const hidden = car.children.filter((c) => !c.isLight && c.visible);
    for (const c of hidden) c.visible = false;
    renderer.shadowMap.autoUpdate = false;
    // the sky dome lies beyond the probe's short range; the sky reflection map stands in for it
    scene.background = scene.environment;
    scene.backgroundIntensity = scene.environmentIntensity;
    renderer.setRenderTarget(probe.target, face);
    renderer.render(scene, cam);
    renderer.setRenderTarget(keep.target);
    renderer.shadowMap.autoUpdate = keep.auto;
    scene.background = keep.back;
    scene.backgroundIntensity = keep.strength;
    for (const c of hidden) c.visible = true;
    probe.faces++;
    if (face === 2) {
      probe.target.texture.needsPMREMUpdate = true;
      if (probe.faces >= 6) on = true;
    }
  };
  return self;
}
