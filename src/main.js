import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { roadX, roadY, biomeAt, BIOMES } from './road.js';
import { TIMES, sky, blendSky, skyUniforms, makeSky, makeOcean } from './sky.js';
import { World } from './world.js';
import { makeCar } from './car.js';
import { Radio, STATIONS } from './audio.js';

const $ = (q) => document.querySelector(q);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(sky.fog.getHex(), 120, 950);
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 6000);

const skyMesh = makeSky();
const ocean = makeOcean();
scene.add(skyMesh, ocean.mesh);
const sunLight = new THREE.DirectionalLight();
const hemi = new THREE.HemisphereLight();
scene.add(sunLight, hemi);

const world = new World(scene);
const hero = makeCar('#e8356d', { lights: true });
scene.add(hero.group);

// traffic: same direction cruises slower, oncoming flows past
const traffic = ['#2bb8c4', '#f2b544', '#e9e9f2', '#6d5bd0', '#20242f', '#d9553b'].map((c, i) => {
  const car = makeCar(c);
  scene.add(car.group);
  const dir = i % 2 ? -1 : 1;
  return { ...car, dir, lane: dir > 0 ? 5.25 : (i % 4 === 1 ? -1.75 : -5.25), s: 60 + i * 130, v: dir > 0 ? 12 + i : 20 + i };
});

/* ---------- rain ---------- */
const DROPS = 1400;
const rainPos = new Float32Array(DROPS * 6);
const drops = Array.from({ length: DROPS }, () => [Math.random() * 60 - 30, Math.random() * 25, Math.random() * 70 - 50]);
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#a9c4ff', transparent: true, opacity: 0 }));
rain.frustumCulled = false;
scene.add(rain);

/* ---------- post-processing ---------- */
const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.45, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    void main(){
      vec2 q = vUv - .5;
      float k = dot(q,q) * .006;
      vec3 c = vec3(texture2D(tDiffuse, vUv - q*k).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + q*k).b);
      float l = dot(c, vec3(.2126,.7152,.0722));
      c = mix(vec3(l), c, 1.1);
      c *= 1. - smoothstep(.2, .75, dot(q,q)*1.6) * .5;
      c += (fract(sin(dot(vUv*vec2(1231.,871.)+uTime, vec2(12.9,78.2)))*43758.5)-.5) * .022;
      gl_FragColor = vec4(c, 1.);
    }`,
});
composer.addPass(grade);

// reflections on paint and wet road come from the current sky
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(makeSky());
let envRT = null;
function refreshEnv() {
  const next = pmrem.fromScene(envScene, 0, 1, 4000);
  envRT?.dispose();
  envRT = next;
  scene.environment = next.texture;
}

/* ---------- state & controls ---------- */
const CAMS = ['Tự động', 'Bám đuôi', 'Mũi xe', 'Flycam', 'Ngang hông', 'Sát mặt đường'];
const SPEEDS = [['Thong thả', 17], ['Vừa', 26], ['Nhanh', 40]];
const state = { cam: 0, shot: 1, shotT: 0, time: 0, timeAuto: true, timeT: 0, rain: false, wet: 0, speed: 1, hq: true, v: 0 };
const radio = new Radio();

function resize() {
  const ratio = Math.min(devicePixelRatio, state.hq ? 1.75 : 1);
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(ratio);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function labels() {
  const set = (act, text) => { $(`[data-act=${act}] span`).textContent = text; };
  set('cam', CAMS[state.cam]);
  set('time', state.timeAuto ? `${TIMES[state.time].name} (tự đổi)` : TIMES[state.time].name);
  set('mute', radio.muted ? 'Đang tắt' : 'Âm thanh');
  set('rain', state.rain ? 'Đang mưa' : 'Trời khô');
  set('speed', SPEEDS[state.speed][0]);
  set('hq', state.hq ? 'Đẹp' : 'Nhẹ máy');
  $('#station').textContent = `♪ ${STATIONS[radio.station].name}`;
}

const actions = {
  cam() { state.cam = (state.cam + 1) % CAMS.length; state.shotT = 0; },
  time() { state.time = (state.time + 1) % TIMES.length; state.timeAuto = false; },
  music() { radio.nextStation(); },
  mute() { radio.toggleMute(); },
  rain() { state.rain = !state.rain; radio.setRain(state.rain); },
  speed() { state.speed = (state.speed + 1) % SPEEDS.length; },
  hq() { state.hq = !state.hq; resize(); },
  full() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  },
};
const act = (name) => { actions[name](); labels(); wake(); };
document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act)));
const KEYS = { c: 'cam', t: 'time', m: 'music', s: 'mute', r: 'rain', v: 'speed', q: 'hq', f: 'full' };
addEventListener('keydown', (e) => {
  const a = KEYS[e.key.toLowerCase()];
  if (a && !e.ctrlKey && !e.metaKey && document.body.classList.contains('started')) act(a);
});

let idleTimer;
function wake() {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => document.body.classList.add('idle'), 4000);
}
addEventListener('pointermove', wake);
addEventListener('pointerdown', wake);

$('#go').addEventListener('click', () => {
  radio.start();
  document.body.classList.add('started');
  $('#start').classList.add('gone');
  $('#go').disabled = true;
  $('#go').blur();
  wake();
});

/* ---------- camera ---------- */
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
let lastShot = -1;

function placeCamera(dt, s, origin, lane, t) {
  if (state.cam === 0) {
    if (state.shotT > 14) { state.shotT = 0; state.shot = 1 + (state.shot % (CAMS.length - 1)); }
  } else state.shot = state.cam;

  const at = (ds, dx, dy, out) => out.set(roadX(s + ds) + lane + dx, roadY(s + ds) + dy, -(s + ds - origin));
  let fov = 60, stiff = 5;
  switch (state.shot) {
    case 1: at(-9.5, 0, 3.1, wantPos); at(9, 0, 1.2, wantLook); break;
    case 2: at(-0.15, -0.38, 1.72, wantPos); at(30, -0.3, 0.7, wantLook); fov = 72; stiff = 30; break;
    case 3: at(-30, 13 * Math.sin(t * 0.11), 15 + 3 * Math.sin(t * 0.17), wantPos); at(30, 0, 0, wantLook); fov = 55; stiff = 1.6; break;
    case 4: at(2.5 * Math.sin(t * 0.2), 7.5, 1.5, wantPos); at(1, 0, 0.8, wantLook); fov = 48; break;
    default: at(7.5, -2.8, 0.55, wantPos); at(-1, 0, 0.85, wantLook); fov = 55; stiff = 8;
  }
  if (state.shot !== lastShot) { camPos.copy(wantPos); camLook.copy(wantLook); lastShot = state.shot; }
  else {
    // follow in x/y smoothly; z stays rigid so speed never drags the camera behind
    const k = 1 - Math.exp(-stiff * dt);
    camPos.x += (wantPos.x - camPos.x) * k; camPos.y += (wantPos.y - camPos.y) * k; camPos.z = wantPos.z;
    camLook.x += (wantLook.x - camLook.x) * k; camLook.y += (wantLook.y - camLook.y) * k; camLook.z = wantLook.z;
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  const aspectFov = camera.aspect < 1 ? fov + (1 - camera.aspect) * 30 : fov;
  if (Math.abs(camera.fov - aspectFov) > 0.01) { camera.fov = aspectFov; camera.updateProjectionMatrix(); }
}

function placeOnRoad(obj, s, lane, origin, dir) {
  const dx = (roadX(s + 3) - roadX(s - 3)) / 6, dy = (roadY(s + 3) - roadY(s - 3)) / 6;
  obj.position.set(roadX(s) + lane, roadY(s), -(s - origin));
  obj.rotation.set(Math.atan(dy) * dir, (dir > 0 ? 0 : Math.PI) - Math.atan(dx), 0, 'YXZ');
}

/* ---------- loop ---------- */
let s = 20, origin = 0, t = 0, last = performance.now(), envAge = 99, uiAge = 99;
world.update(s, origin, 99);

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  t += dt;
  state.shotT += dt;

  if (state.timeAuto && (state.timeT += dt) > 100) {
    state.timeT = 0;
    state.time = (state.time + 1) % TIMES.length;
    labels();
  }
  blendSky(TIMES[state.time], 1 - Math.exp(-dt * 0.7));
  state.wet += ((state.rain ? 1 : 0) - state.wet) * (1 - Math.exp(-dt * 0.8));

  state.v += (SPEEDS[state.speed][1] - state.v) * (1 - Math.exp(-dt * 0.6));
  s += state.v * dt;
  if (s - origin > 1500) { camPos.z += 1500; camLook.z += 1500; origin += 1500; }
  world.update(s, origin);

  const lane = 1.75 + Math.sin(t * 0.23) * 0.18;
  placeOnRoad(hero.group, s, lane, origin, 1);
  hero.group.position.y += Math.sin(t * 17) * 0.004;
  for (const w of hero.wheels) w.rotation.x -= (state.v * dt) / 0.42;

  for (const c of traffic) {
    c.s += c.v * c.dir * dt;
    if (c.s < s - 90) c.s = s + 420 + Math.random() * 500;
    if (c.s > s + 1000) c.s = s - 80;
    placeOnRoad(c.group, c.s, c.lane, origin, c.dir);
    for (const w of c.wheels) w.rotation.x -= (c.v * dt) / 0.42;
  }

  placeCamera(dt, s, origin, lane, t);

  // weather greys the light and pulls the fog in
  const wet = state.wet;
  scene.fog.color.copy(sky.fog).multiplyScalar(1 - wet * 0.3);
  scene.fog.near = 120 - wet * 90;
  scene.fog.far = 950 - wet * 450;
  sunLight.color.copy(sky.light);
  sunLight.intensity = sky.lightI * (1 - wet * 0.55);
  sunLight.position.copy(sky.sunDir);
  hemi.color.copy(sky.hemiSky);
  hemi.groundColor.copy(sky.hemiGround);
  hemi.intensity = sky.hemiI;
  renderer.toneMappingExposure = sky.exposure * (1 - wet * 0.18);
  skyUniforms.uStars.value = sky.stars * (1 - wet);
  skyUniforms.uNight.value = sky.night;
  skyUniforms.uTime.value = grade.uniforms.uTime.value = t;
  ocean.uniforms.uScroll.value = -origin;
  ocean.mesh.position.set(camera.position.x, 0, camera.position.z);
  skyMesh.position.copy(camera.position);
  world.setNight(sky.night, wet);
  hero.spot.intensity = sky.night * 160;
  bloom.strength = 0.28 + sky.night * 0.22;

  rain.material.opacity = wet * 0.4;
  rain.visible = wet > 0.02;
  if (rain.visible) {
    drops.forEach((d, i) => {
      d[1] -= 26 * dt;
      d[2] += state.v * 0.4 * dt;
      if (d[1] < 0) d[1] += 25;
      if (d[2] > 20) d[2] -= 70;
      rainPos.set([d[0], d[1], d[2], d[0], d[1] + 0.8, d[2] - state.v * 0.012], i * 6);
    });
    rainGeo.attributes.position.needsUpdate = true;
    rain.position.set(camera.position.x, roadY(s) - 1, camera.position.z);
  }

  if ((envAge += dt) > 2.5) { envAge = 0; refreshEnv(); }
  scene.environmentIntensity = 0.75;

  if ((uiAge += dt) > 0.5) {
    uiAge = 0;
    const w = biomeAt(s);
    $('#place').textContent = `${BIOMES[w.indexOf(Math.max(...w))]} · ${(s / 1000).toFixed(1)} km · ${Math.round(state.v * 3.6)} km/h`;
    if (radio.ctx) radio.setSpeed(state.v);
  }

  composer.render();
}

// test hook: ?s=2400&time=1&cam=3&rain=1
const q = new URLSearchParams(location.search);
if (q.has('s')) { s = Number(q.get('s')); origin = s - 20; state.v = SPEEDS[1][1]; world.update(s, origin, 99); }
if (q.has('time')) { state.time = Number(q.get('time')) % TIMES.length; state.timeAuto = false; blendSky(TIMES[state.time], 1); }
if (q.has('cam')) state.cam = Number(q.get('cam')) % CAMS.length;
if (q.has('rain')) { state.rain = true; state.wet = 1; }

labels();
renderer.setAnimationLoop(frame);
