import * as THREE from 'three';

const C = (hex) => new THREE.Color(hex);

export const TIMES = [
  { key: 'sunset', name: 'Hoàng hôn', light: C('#ff9d5c'), lightI: 3.4, envI: 0.7, hemiI: 0.1, night: 0.3,
    exposure: 0.62, gain: C('#ffffff'), cloudGain: C('#b7a39c'), water: C('#0c1c2c') },
  { key: 'night', name: 'Đêm trăng', light: C('#9ab2ea'), lightI: 1.0, envI: 0.75, hemiI: 0.4, night: 1,
    exposure: 1.0, gain: C('#313c5c'), cloudGain: C('#1b2234'), water: C('#01040b') },
  { key: 'dawn', name: 'Bình minh', light: C('#ffcc9a'), lightI: 3.0, envI: 0.7, hemiI: 0.1, night: 0.05,
    exposure: 0.62, gain: C('#f2f2f2'), cloudGain: C('#c4c0c2'), water: C('#14303f') },
  { key: 'day', name: 'Ban ngày', light: C('#fff1da'), lightI: 3.4, envI: 0.85, hemiI: 0.15, night: 0,
    exposure: 0.8, gain: C('#ffffff'), cloudGain: C('#ffffff'), water: C('#0a3a4c') },
];

export const uniforms = {
  uPanoA: { value: null }, uPanoB: { value: null }, uEnvA: { value: null }, uEnvB: { value: null },
  uGainA: { value: new THREE.Color(1, 1, 1) }, uGainB: { value: new THREE.Color(1, 1, 1) },
  uPanoC: { value: null }, uEnvC: { value: null }, uCloudGain: { value: new THREE.Color(1, 1, 1) },
  uCloud: { value: 0 }, uHaze: { value: 0 }, uFlash: { value: 0 },
  uMix: { value: 1 }, uYawA: { value: 0 }, uYawB: { value: 0 }, uExposure: { value: 1 }, uMoon: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 0.2, -1) }, uSunCol: { value: new THREE.Color() },
  uFog: { value: new THREE.Color() }, uTime: { value: 0 },
};

// Current, continuously interpolated sky state.
export const sky = {
  sunDir: uniforms.uSunDir.value, fog: uniforms.uFog.value, light: new THREE.Color(), water: C('#000000'),
  lightI: 0, envI: 1, hemiI: 0, night: 0, exposure: 1, from: 0, to: 0,
};

const info = [];
let cloudSky;
const cloudFog = new THREE.Color();

const AHEAD = Math.atan2(-1, -0.5); // where we want the sun: front left, over the sea
const toLinear = (v) => (v / 255) ** 2.2;

// Inverse of three.js ACES tone mapping, so photographed colours survive the post chain.
function invAces(rgb, exposure) {
  const input = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777).invert();
  const output = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert();
  const v = new THREE.Vector3(...rgb).applyMatrix3(output);
  for (const k of ['x', 'y', 'z']) {
    const y = Math.min(0.92, Math.max(0, v[k]));
    const a = 1 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, c = -(0.000090537 + 0.238081 * y);
    v[k] = (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
  }
  v.applyMatrix3(input).multiplyScalar(0.6 / exposure);
  return new THREE.Color(Math.max(0, v.x), Math.max(0, v.y), Math.max(0, v.z));
}

function findSun(light) {
  const { data, width, height } = light.image;
  let best = 0, bx = 0, by = 0;
  for (let y = 0; y < height / 2; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const l = THREE.DataUtils.fromHalfFloat(data[i]) + THREE.DataUtils.fromHalfFloat(data[i + 1]);
      if (l > best) { best = l; bx = x; by = y; }
    }
  }
  return { azimuth: ((bx + 0.5) / width - 0.5) * Math.PI * 2, elevation: (0.5 - (by + 0.5) / height) * Math.PI };
}

// Average colour just above the horizon in the driving direction, used for fog.
function horizon(photo, yaw, gain) {
  const c = document.createElement('canvas');
  c.width = 360; c.height = 180;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(photo.image, 0, 0, 360, 180);
  const tint = [gain.r, gain.g, gain.b].map((v) => Math.pow(v, 1 / 2.2));
  const px = g.getImageData(0, 84, 360, 5).data, sum = [0, 0, 0];
  let n = 0;
  for (let az = -200; az <= -20; az += 2) {
    if (Math.abs(az + 117) < 40) continue;
    const u = (((az * Math.PI) / 180 - yaw) / (Math.PI * 2) + 0.5 + 2) % 1;
    for (let row = 0; row < 5; row++) {
      const i = (row * 360 + Math.floor(u * 360)) * 4;
      for (let k = 0; k < 3; k++) sum[k] += toLinear(px[i + k]);
      n++;
    }
  }
  return sum.map((v, k) => (v / n) * Math.pow(tint[k], 2.2) * 0.9);
}

export function initSky(skies) {
  cloudSky = skies.overcast;
  uniforms.uPanoC.value = cloudSky.photo;
  uniforms.uEnvC.value = cloudSky.light;
  for (const time of TIMES) {
    const { photo, light } = skies[time.key];
    let dir, yaw = 0;
    if (time.key === 'night') {
      dir = new THREE.Vector3(-0.4, 0.38, -1).normalize();
    } else {
      const sun = findSun(light);
      yaw = AHEAD - sun.azimuth;
      const el = Math.max(sun.elevation, 0.02);
      dir = new THREE.Vector3(Math.cos(AHEAD) * Math.cos(el), Math.sin(el), Math.sin(AHEAD) * Math.cos(el));
    }
    info.push({
      ...time, photo, envMap: light, yaw, dir,
      fogCol: invAces(horizon(photo, yaw, time.gain), time.exposure),
      fogCloud: invAces(horizon(cloudSky.photo, 0, time.cloudGain), time.exposure),
    });
  }
}

export function setTime(index, instant = false) {
  if (instant) { sky.from = sky.to = index; uniforms.uMix.value = 1; return; }
  if (index === sky.to) return;
  sky.from = uniforms.uMix.value > 0.5 ? sky.to : sky.from;
  sky.to = index;
  uniforms.uMix.value = 0;
}

// Returns true while the reflections need refreshing.
export function updateSky(dt, cloud = 0, haze = 0, flash = 0) {
  const clouding = Math.abs(uniforms.uCloud.value - cloud) > 0.004;
  uniforms.uHaze.value = haze;
  uniforms.uFlash.value = flash;
  const a = info[sky.from], b = info[sky.to];
  const before = uniforms.uMix.value;
  const k = uniforms.uMix.value = Math.min(1, before + dt / 7);
  uniforms.uPanoA.value = a.photo; uniforms.uPanoB.value = b.photo;
  uniforms.uEnvA.value = a.envMap; uniforms.uEnvB.value = b.envMap;
  uniforms.uYawA.value = a.yaw; uniforms.uYawB.value = b.yaw;
  uniforms.uGainA.value = a.gain; uniforms.uGainB.value = b.gain;
  for (const key of ['lightI', 'envI', 'hemiI', 'night', 'exposure']) sky[key] = a[key] + (b[key] - a[key]) * k;
  sky.light.copy(a.light).lerp(b.light, k);
  sky.water.copy(a.water).lerp(b.water, k);
  sky.fog.copy(a.fogCol).lerp(b.fogCol, k);
  uniforms.uCloudGain.value.copy(a.cloudGain).lerp(b.cloudGain, k);
  sky.fog.lerp(cloudFog.copy(a.fogCloud).lerp(b.fogCloud, k), cloud);
  uniforms.uCloud.value += (cloud - uniforms.uCloud.value) * (clouding ? 1 : 0);
  sky.sunDir.copy(a.dir).lerp(b.dir, k).normalize();
  uniforms.uExposure.value = sky.exposure;
  uniforms.uSunCol.value.copy(sky.light);
  uniforms.uMoon.value = sky.night > 0.6 ? (sky.night - 0.6) / 0.4 : 0;
  return before < 1 || clouding;
}

export const noiseGLSL = /* glsl */`
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
`;

const panoGLSL = /* glsl */`
  uniform float uMix, uYawA, uYawB; uniform vec3 uGainA, uGainB;
  vec2 equirect(vec3 d, float yaw){
    return vec2(fract((atan(d.z, d.x) - yaw) * .15915494 + .5), asin(clamp(d.y, -1., 1.)) * .31830989 + .5);
  }
`;

const skyColorGLSL = /* glsl */`
  uniform sampler2D uPanoA, uPanoB, uPanoC; uniform vec3 uSunDir, uSunCol, uFog, uCloudGain;
  uniform float uExposure, uMoon, uCloud, uHaze, uFlash;
  ${panoGLSL}
  vec3 invAces(vec3 c){
    const mat3 inM = mat3(.59719,.07600,.02840, .35458,.90834,.13383, .04823,.01566,.83777);
    const mat3 outM = mat3(1.60475,-.10208,-.00327, -.53108,1.10813,-.07276, -.07367,-.00605,1.07602);
    vec3 y = clamp(inverse(outM) * c, 0., .92);
    vec3 qa = 1. - .983729*y, qb = .0245786 - .432951*y, qc = -(.000090537 + .238081*y);
    vec3 v = (-qb + sqrt(max(qb*qb - 4.*qa*qc, vec3(0.)))) / (2.*qa);
    return max(inverse(inM) * v, vec3(0.)) * .6 / uExposure;
  }
  vec3 skyColor(vec3 d){
    vec3 e = normalize(vec3(d.x, max(d.y, .004), d.z));
    vec3 c = mix(texture2D(uPanoA, equirect(e, uYawA)).rgb * uGainA, texture2D(uPanoB, equirect(e, uYawB)).rgb * uGainB, uMix);
    c = mix(c, texture2D(uPanoC, equirect(e, 0.)).rgb * uCloudGain, uCloud);
    vec3 hdr = invAces(c);
    hdr = mix(hdr, uFog, uHaze * (1. - .75 * smoothstep(.02, .55, d.y)));
    hdr = mix(hdr, uFog, smoothstep(.035, -.01, d.y));
    return hdr + uFlash * vec3(.55, .65, 1.) * (.35 + .65 * smoothstep(0., .4, d.y)) * hdr * 6. + uFlash * .12;
  }
`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec3 vDir; ${skyColorGLSL}
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = skyColor(d);
        float s = max(dot(d, uSunDir), 0.);
        float open = pow(1. - uCloud, 2.) * (1. - uHaze);
        c += uSunCol * pow(s, 8000.) * 2.5 * step(0., d.y) * (1. - uMoon) * open;
        c += uSunCol * (smoothstep(.99982, .99988, s) * 2.2 + pow(s, 900.) * .12) * uMoon * open;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

// HDR sky with a dark ground below, rendered into the reflection map.
export function makeEnvSky() {
  return new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec3 vDir; uniform sampler2D uEnvA, uEnvB, uEnvC; uniform vec3 uFog, uCloudGain; uniform float uCloud, uFlash; ${panoGLSL}
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = mix(texture2D(uEnvA, equirect(d, uYawA)).rgb * uGainA, texture2D(uEnvB, equirect(d, uYawB)).rgb * uGainB, uMix);
        c = mix(c, texture2D(uEnvC, equirect(d, 0.)).rgb * uCloudGain * 1.15, uCloud);
        c = min(c, vec3(4.)) + uFlash * vec3(.5, .6, 1.);
        c = mix(c, uFog * .18, smoothstep(.02, -.12, d.y));
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
}

export function makeOcean() {
  const own = { uWater: { value: sky.water }, uScroll: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
      gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; uniform vec3 uWater; uniform float uScroll, uTime;
      ${noiseGLSL} ${skyColorGLSL}
      float wave(vec2 p){
        return vnoise(p*.07 + uTime*.22) * 1.6 + vnoise(p*.23 - uTime*.45) * .55
             + vnoise(p*.71 + uTime*.8) * .2 + vnoise(p*1.9 - uTime*1.4) * .07;
      }
      void main(){
        vec2 p = vec2(vW.x, vW.z - uScroll);
        vec3 v = normalize(vW - cameraPosition);
        float dist = length(vW - cameraPosition);
        float e = .35, h0 = wave(p);
        float amp = 1.5 / (1. + dist*.005);
        vec3 n = normalize(vec3((h0 - wave(p+vec2(e,0)))*amp, 1., (h0 - wave(p+vec2(0,e)))*amp));
        vec3 r = reflect(v, n); r.y = abs(r.y);
        float fr = .03 + .97*pow(1. - max(dot(-v, n), 0.), 5.);
        vec3 c = mix(uWater, skyColor(r), fr);
        c += uSunCol * pow(max(dot(r, uSunDir), 0.), 600.) * 2. * (1. - uCloud);
        // surf along the far side of the beach
        c = mix(c, uFog, smoothstep(400., 2200., dist)*.8);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), mat);
  return { mesh, uniforms: own };
}
