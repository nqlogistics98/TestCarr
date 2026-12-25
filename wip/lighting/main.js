import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { roadX, roadY, biomeAt } from './road.js';
import { REGIONS, place, region } from './regions.js';
import { Backdrop } from './backdrop.js';
import { TIMES, sky, uniforms, initSky, setTime, updateSky, makeSky, makeEnvSky, makeOcean } from './sky.js';
import { loadAssets } from './assets.js';
import { World } from './world.js';
import { makeCar } from './car.js';
import { Radio, STATIONS } from './audio.js';
import { Weather, WEATHERS } from './weather.js';
import { Lighting } from './lighting.js';

const $ = (q) => document.querySelector(q);

async function main() {
const assets = await loadAssets();
initSky(assets.skies);
updateSky(0);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const white = new THREE.Color('#ffffff');
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(sky.fog.clone(), 260, 1400);
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 6000);

const skyMesh = makeSky();
const ocean = makeOcean();
scene.add(skyMesh, ocean.mesh);
const sunLight = new THREE.DirectionalLight();
const hemi = new THREE.HemisphereLight();
scene.add(sunLight, sunLight.target, hemi);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
Object.assign(sunLight.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 400 });
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.04;

const lighting = new Lighting(scene);
const world = new World(scene, assets, lighting);
const backdrop = new Backdrop(scene, assets);
const hero = makeCar('#8e0f18'); // headlamps come from lighting.js
scene.add(hero.group);

// traffic: same direction cruises slower, oncoming flows past
const traffic = ['#c4c8ce', '#14233f', '#e9e9e6', '#16171b', '#4a5058', '#6e1117'].map((c, i) => {
  const car = makeCar(c);
  scene.add(car.group);
  const dir = i % 2 ? -1 : 1;
  return { ...car, dir, lane: dir > 0 ? 5.25 : (i % 4 === 1 ? -1.75 : -5.25), s: 60 + i * 130, v: dir > 0 ? 12 + i : 20 + i };
});

const weather = new Weather(scene);

/* ---------- post-processing ---------- */
const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.4, 1.6);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uDrops: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uDrops; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      float glint = 0.;
      if (uDrops > .01) {
        // raindrops on the lens, each bending the view behind it
        for (int i = 0; i < 2; i++) {
          vec2 grid = i == 0 ? vec2(17., 10.) : vec2(31., 18.);
          vec2 g = vUv * grid + float(i) * 7.3, id = floor(g);
          float life = fract(uTime * .22 + h(id + 2.) * 7.);
          vec2 d = fract(g) - .5 - (vec2(h(id + 1.3), h(id + 4.1)) - .5) * .5;
          float m = smoothstep(.24, .12, length(d * vec2(1., 1.15))) * step(h(id), uDrops * .22) * (1. - life);
          uv -= d * m * .09;
          glint += m * smoothstep(.02, .2, d.y) * .12;
        }
      }
      vec2 q = uv - .5;
      float k = dot(q,q) * .0025;
      vec3 c = vec3(texture2D(tDiffuse, uv - q*k).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + q*k).b) + glint;
      float l = dot(c, vec3(.2126,.7152,.0722));
      c = mix(vec3(l), c, .94);
      c = mix(c, c*c*(3.-2.*c), .22);
      c *= 1. - smoothstep(.2, .75, dot(q,q)*1.6) * .5;
      c += (fract(sin(dot(vUv*vec2(1231.,871.)+uTime, vec2(12.9,78.2)))*43758.5)-.5) * .022;
      gl_FragColor = vec4(c, 1.);
    }`,
});
composer.addPass(grade);

// reflections on paint and wet road come from the current sky
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(makeEnvSky());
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
const state = { tour: false, tourT: 0, cam: 0, shot: 1, shotT: 0, time: 0, timeAuto: true, timeT: 0, speed: 1, hq: true, v: 0 };
const radio = new Radio();
weather.thunder = () => radio.thunder();

function resize() {
  sunLight.castShadow = state.hq;
  lighting.setQuality(state.hq ? 2 : 0);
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
  set('rain', weather.label);
  $('[data-act=rain] i').textContent = weather.icon;
  set('speed', SPEEDS[state.speed][0]);
  set('hq', state.hq ? 'Đẹp' : 'Nhẹ máy');
  $('#station').textContent = `♪ ${STATIONS[radio.station].name}`;
  const r = region();
  $('.here').textContent = `${r.flag} ${r.name}${place.scene < 0 ? '' : ` · ${r.scenes[place.scene]}`}`;
  $('#tour span').textContent = state.tour ? 'bật' : 'tắt';
  document.querySelectorAll('#mapList button').forEach((b) => {
    b.setAttribute('aria-pressed', String(+b.dataset.region === place.region && +b.dataset.scene === place.scene));
  });
  const press = (kind, active) => document.querySelectorAll(`[data-${kind}]`).forEach((b) => {
    b.setAttribute('aria-pressed', String(+b.dataset[kind] === active));
  });
  press('weather', weather.mode - 1);
  press('time', state.timeAuto ? -1 : state.time);
}

/* ---------- maps ---------- */
let changing = false;
// Fade out, rebuild the road for the new place, fade back in.
function goTo(regionIndex, sceneIndex) {
  if (changing || (regionIndex === place.region && sceneIndex === place.scene)) return;
  changing = true;
  $('#fade').classList.add('on');
  setTimeout(() => {
    place.region = regionIndex;
    place.scene = sceneIndex;
    world.reset();
    world.update(s, origin, 99);
    lastShot = -1;
    uiAge = 99;
    labels();
    changing = false;
    $('#fade').classList.remove('on');
  }, 550);
}

for (const [i, r] of REGIONS.entries()) {
  const title = document.createElement('h3');
  title.textContent = `${r.flag} ${r.name}`;
  const row = document.createElement('div');
  row.className = 'row';
  for (const [j, name] of ['Cả hành trình', ...r.scenes].entries()) {
    const b = document.createElement('button');
    b.textContent = name;
    b.dataset.region = i;
    b.dataset.scene = j - 1;
    b.addEventListener('click', () => { state.tour = false; goTo(i, j - 1); $('#maps').classList.remove('open'); });
    row.append(b);
  }
  $('#mapList').append(title, row);
}
function chips(heading, names, onPick, kind) {
  const title = document.createElement('h3');
  title.textContent = heading;
  const row = document.createElement('div');
  row.className = 'row';
  names.forEach((name, i) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.dataset[kind] = i - 1;
    b.addEventListener('click', () => { onPick(i - 1); labels(); });
    row.append(b);
  });
  $('#skyList').append(title, row);
}
chips('Thời tiết', ['🔄 Tự đổi', ...WEATHERS.map((w) => `${w.icon} ${w.name}`)], (i) => weather.choose(i < 0 ? null : i), 'weather');
chips('Thời gian', ['🔄 Tự đổi', ...TIMES.map((time) => time.name)], (i) => {
  state.timeAuto = i < 0;
  state.timeT = 0;
  if (i >= 0) state.time = i;
}, 'time');
const openMaps = () => $('#maps').classList.toggle('open');
document.querySelectorAll('[data-open=maps]').forEach((b) => b.addEventListener('click', openMaps));
$('#closeMaps').addEventListener('click', () => $('#maps').classList.remove('open'));
$('#tour').addEventListener('click', () => { state.tour = !state.tour; state.tourT = 0; labels(); });

const actions = {
  cam() { state.cam = (state.cam + 1) % CAMS.length; state.shotT = 0; },
  time() { state.time = (state.time + 1) % TIMES.length; state.timeAuto = false; },
  music() { radio.nextStation(); },
  mute() { radio.toggleMute(); },
  rain() {
    // auto, then each weather in turn
    const next = weather.mode === 0 ? 0 : weather.mode;
    weather.choose(next >= WEATHERS.length ? null : next);
  },
  speed() { state.speed = (state.speed + 1) % SPEEDS.length; },
  hq() { state.hq = !state.hq; world.details = state.hq; resize(); },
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
  if (e.key === 'Escape') $('#maps').classList.remove('open');
  if (e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey) openMaps();
  if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey) goTo((place.region + 1) % REGIONS.length, place.scene);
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
  setTime(state.time);
  if (weather.update(dt, t, camera, state.v, region().id, sky.night)) labels();
  const wx = weather.state;
  const skyMoving = updateSky(dt, wx.cloud, wx.haze, weather.flash);

  const cruise = SPEEDS[state.speed][1];
  const braking = state.v > cruise + 0.8 ? Math.min(1, (state.v - cruise) / 6) : 0;
  state.v += (cruise - state.v) * (1 - Math.exp(-dt * 0.6));
  s += state.v * dt;
  if (s - origin > 1500) { camPos.z += 1500; camLook.z += 1500; origin += 1500; }
  world.update(s, origin);

  const keep = region().leftHand ? -1 : 1;
  const lane = keep * (1.75 + Math.sin(t * 0.23) * 0.18);
  if (state.tour && (state.tourT += dt) > 150) { state.tourT = 0; goTo((place.region + 1) % REGIONS.length, -1); }
  placeOnRoad(hero.group, s, lane, origin, 1);
  hero.group.position.y += Math.sin(t * 17) * 0.004;
  for (const w of hero.wheels) w.rotation.x -= (state.v * dt) / 0.41;

  for (const c of traffic) {
    c.s += c.v * c.dir * dt;
    if (c.s < s - 90) c.s = s + 420 + Math.random() * 500;
    if (c.s > s + 1000) c.s = s - 80;
    placeOnRoad(c.group, c.s, c.lane * keep, origin, c.dir);
    for (const w of c.wheels) w.rotation.x -= (c.v * dt) / 0.41;
  }

  if (q.has('cars')) {
    // test hook: keep the traffic in sight
    traffic.forEach((c, i) => { c.s = s + [16, 26, 44, 34, 75, 120][i]; placeOnRoad(c.group, c.s, c.lane * keep, origin, c.dir); });
  }

  placeCamera(dt, s, origin, lane, t);

  // weather greys the light and pulls the fog in
  const gloom = wx.storm * 0.35;
  scene.fog.color.copy(sky.fog).multiplyScalar(1 - gloom);
  scene.fog.near = wx.near;
  scene.fog.far = wx.far;
  sunLight.color.copy(sky.light).lerp(white, wx.cloud * 0.6);
  sunLight.intensity = sky.lightI * (1 - wx.cloud * 0.96);
  // shadow box sits ahead of the car; very low suns are lifted so shadows stay readable
  sunLight.target.position.set(roadX(s + 30), roadY(s + 30), -(s + 30 - origin));
  sunLight.position.copy(sky.sunDir);
  sunLight.position.y = Math.max(sunLight.position.y, 0.24);
  sunLight.position.normalize().multiplyScalar(180).add(sunLight.target.position);
  hemi.color.copy(sky.fog).lerp(white, 0.4);
  hemi.groundColor.set('#4a3d30');
  hemi.intensity = sky.hemiI + wx.cloud * 0.15 * (1 - sky.night) + weather.flash * 2.5;
  renderer.toneMappingExposure = sky.exposure * (1 - gloom * 0.5);
  uniforms.uTime.value = grade.uniforms.uTime.value = t;
  ocean.uniforms.uScroll.value = -origin;
  ocean.mesh.position.set(camera.position.x, 0, camera.position.z);
  skyMesh.position.copy(camera.position);
  // lamps and windows also come on in murky weather
  world.setNight(Math.min(1, sky.night + wx.storm * 0.35 + wx.haze * 0.15), wx.wet);
  backdrop.update({
    dt, t, camera, region: region().id, weights: biomeAt(s), sky, roadY: roadY(s), speed: state.v, wet: wx.wet,
    murk: wx.haze,
  });
  lighting.vehicle(hero.group, { brake: braking, leftHand: region().leftHand });
  for (const c of traffic) {
    // test hook: ?inst drives the instanced-traffic path instead
    if (q.has('inst')) lighting.lampsAt(c.group.matrixWorld, { head: [0.62, 0.72, -2.32], tail: [0.66, 0.9, 2.36], leftHand: region().leftHand });
    else lighting.vehicle(c.group, { leftHand: region().leftHand });
  }
  lighting.update({
    dt, t, camera, night: sky.night, weather: wx, region: region().id, weights: biomeAt(s), weightsAhead: biomeAt(s + 500),
    origin, roadY: roadY(s), roadSlope: (roadY(s + 40) - roadY(s - 10)) / 50, flash: weather.flash,
  });
  scene.fog.color.add(lighting.fogAdd);
  sunLight.intensity *= lighting.moon;
  renderer.toneMappingExposure *= lighting.exposure;
  Object.assign(bloom, lighting.bloom);

  grade.uniforms.uDrops.value = state.shot === 2 ? wx.rain : wx.rain * 0.3;

  if (q.get('dbg') === 'lamps') { sunLight.intensity = 0; hemi.intensity = 0; }
  window.__lf = { lighting, renderer, scene, camera, state };
  envAge += dt;
  if (envAge > 0.4 && (skyMoving || !envRT)) { envAge = 0; refreshEnv(); }
  scene.environmentIntensity = sky.envI * (1 + wx.cloud * 0.25 - gloom * 0.4);
  if (q.get('dbg') === 'lamps') scene.environmentIntensity = 0;

  if ((uiAge += dt) > 0.5) {
    uiAge = 0;
    const w = biomeAt(s);
    $('#place').textContent = `${region().flag} ${region().name} · ${region().scenes[w.indexOf(Math.max(...w))]} · ${(s / 1000).toFixed(1)} km · ${Math.round(state.v * 3.6)} km/h`;
    radio.setAmbience(wx.rain, wx.storm, wx.snow, state.v);
  }

  composer.render();
}

// test hook: ?s=2400&time=1&cam=3&rain=1
const q = new URLSearchParams(location.search);
if (q.has('map')) {
  place.region = Math.max(0, REGIONS.findIndex((r) => r.id === q.get('map')));
  place.scene = q.has('scene') ? Number(q.get('scene')) : -1;
  world.reset();
  world.update(s, origin, 99);
}
if (q.has('s')) { s = Number(q.get('s')); origin = s - 20; state.v = SPEEDS[1][1]; world.update(s, origin, 99); }
if (q.has('time')) { state.time = Number(q.get('time')) % TIMES.length; state.timeAuto = false; setTime(state.time, true); }
if (q.has('cam')) state.cam = Number(q.get('cam')) % CAMS.length;
if (q.has('wx')) weather.choose(WEATHERS.findIndex((w) => w.key === q.get('wx')), true);

labels();
renderer.setAnimationLoop(frame);
$('#go').textContent = '▶ Bắt đầu';
$('#go').disabled = false;
}

main().catch((e) => {
  console.error(e);
  $('#go').textContent = 'Không tải được cảnh';
});
