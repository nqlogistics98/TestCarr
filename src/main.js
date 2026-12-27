import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { createBloom, createFinish, sharpness } from './post.js';
import { roadX, roadY, biomeAt } from './road.js';
import { region } from './regions.js';
import { Backdrop } from './backdrop.js';
import { TIMES, TIME_ORDER, sky, uniforms, initSky, setTime, updateSky, makeSky, makeEnvSky, makeOcean, skyForWater } from './sky.js';
import { createWater } from './water.js';
import { loadAssets } from './assets.js';
import { World } from './world.js';
import { makeCar, loadCar, CAR_CREDIT, BEAM } from './car.js';
import { CONCEPT, loadFleet, conceptRide, buildRide, showroomModel } from './fleet.js';
import { createChooser, turntablePreview } from './chooser.js';
import { CineCamera, SHOT, SHOT_NAMES } from './camera.js';
import { Radio, STATIONS } from './audio.js';
import { Weather, WEATHERS } from './weather.js';
import { primeScans } from './scans.js';
import { Effects } from './effects.js';
import { wind } from './vegetation.js';
import { Traffic } from './traffic.js';
import { createHost } from './places/host.js';
import { createJourney } from './journey.js';
import { createBench } from './bench.js';
import { Lighting } from './lighting.js';
import { perf, quality, onQuality, warmUp, createEnvRefresher, MODES } from './perf.js';
import { walkY, crossingsBetween } from './roadsurface.js';

const $ = (q) => document.querySelector(q);

async function main() {
const [assets, , fleet] = await Promise.all([loadAssets(), loadCar(), loadFleet()]);
$('#credit').textContent = CAR_CREDIT;
initSky(assets.skies);
updateSky(0);

const renderer = new THREE.WebGLRenderer({ antialias: false, // the composer's own target is multisampled
   powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// Asking a program for its log stalls the frame until it has linked. Only tests need the answer.
renderer.debug.checkShaderErrors = navigator.webdriver || new URLSearchParams(location.search).has('debug');
document.body.appendChild(renderer.domElement);

const white = new THREE.Color('#ffffff'), airTint = new THREE.Color();
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(sky.fog.clone(), 260, 1400);
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 6000);

const skyMesh = makeSky();
// The sky is drawn after everything solid, and only where nothing else is: its shader is long and land
// and buildings cover most of the screen. (It is pushed to the far plane for that. A camera that does not
// reach that far, the car's mirror probe, leaves it out as before.)
skyMesh.renderOrder = 1000;
skyMesh.material.vertexShader = skyMesh.material.vertexShader
  .replace('vec4(position,1.); }', 'vec4(position,1.); if (gl_Position.z <= gl_Position.w) gl_Position.z = gl_Position.w; }');
const ocean = makeOcean();
scene.add(skyMesh, ocean.mesh);
const waterSun = new THREE.Color();
const sunLight = new THREE.DirectionalLight();
const hemi = new THREE.HemisphereLight();
scene.add(sunLight, sunLight.target, hemi);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
Object.assign(sunLight.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 400 });
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.04;

// street lamps, lit windows, lanterns, traffic headlights, wet reflections, glare and city glow
const lighting = new Lighting(scene);
lighting.patchWater(ocean.mesh.material);
// the four first regions have real shores (surf, wet sand); destinations keep the open sheet of sea,
// so the shore is only made when one of those four is first driven
let water = null, shoreless = false;
function makeShore() {
  if (water || shoreless) return;
  try {
    water = createWater({ sky: skyForWater });
    scene.add(water.group);
    water.group.traverse((o) => { if (o.material) lighting.patchWater(o.material); });
  } catch (e) {
    shoreless = true;
    console.warn('shore water unavailable', e);
  }
}
const world = new World(scene, assets, lighting);
const backdrop = new Backdrop(scene, assets);
const hero = makeCar('#8e0f18', { lights: true });
scene.add(hero.group);
// a soft key so the car stays readable after dark
const fill = new THREE.PointLight('#b9c8ff', 0, 9, 1.6);
fill.position.set(-2.5, 3.6, 3.5);
hero.group.add(fill);
// what the player is riding now: the concept car, or a vehicle from the garage
let ride = conceptRide(hero);

// two-way traffic and the vehicles parked in the bays
const traffic = new Traffic(scene);

const weather = new Weather(scene);
const effects = new Effects(scene);
// what effects.js throws spray from and mirrors on wet road: the player first, then the nearest
const onRoad = [{ group: hero.group, v: 0, lane: 0, ...ride.fx }];

const host = createHost({ scene, world, backdrop, weather, ocean, traffic, assets });
// new materials of a stretch or a set piece compile off the frame, before it is first drawn (the result
// is waited for only so long: a late program then compiles as it always did)
const compileAhead = (object) => {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(composer.readBuffer); // the same output as the real scene pass
  const done = renderer.compileAsync(object, camera, scene);
  renderer.setRenderTarget(was);
  return Promise.race([done, new Promise((resolve) => setTimeout(resolve, 600))]).catch((e) => console.warn('compile', e));
};
world.compile = compileAhead;
host.compile = compileAhead;

// street furniture of the four first regions, and the people everywhere; the drive goes on without either
let props = null, people = null;
try {
  const { StreetProps } = await import('./props.js');
  props = new StreetProps(scene, { surface: { walkY, crossingsBetween } });
} catch (e) {
  console.warn('street furniture unavailable', e);
}
try {
  const { People, loadPeople } = await import('./people.js');
  people = new People(scene, await loadPeople(), {
    cyclists: false, // traffic.js rides them
    blocked: (s, d, margin) => traffic.blocked(s, d, margin) || traffic.parkedAt(s, d, margin),
  });
} catch (e) {
  console.warn('people unavailable', e);
}
let crowd = 0; // the latest destination wins while its faces load
let crowdReady = null;
function peopleFor(route) {
  if (!people) return;
  const turn = ++crowd;
  people.visible = false;
  crowdReady = people.setPlace(route.builtin ? null : route)
    .then(() => { if (turn === crowd) people.visible = true; })
    .catch((e) => console.warn('people', e));
}

/* ---------- post-processing ---------- */
const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const bloom = createBloom(0.5, 0.4, 1.6);
composer.addPass(bloom);
const grade = createFinish(bloom); // tone mapping, sharpening, raindrops and the film look
composer.addPass(grade);

// reflections on paint and wet road come from the current sky, one cube face a frame
const envScene = new THREE.Scene();
envScene.add(makeEnvSky());
const env = createEnvRefresher(renderer, envScene);

/* ---------- state & controls ---------- */
const CAMS = SHOT_NAMES;
const cine = new CineCamera(camera);
const SPEEDS = [['Thong thả', 17], ['Vừa', 26], ['Nhanh', 40]];
const state = { cam: 0, time: 0, timeAuto: true, timeT: 0, timeBefore: null, speed: 1, v: 0 };
const radio = new Radio();
weather.thunder = () => radio.thunder();
let s = 20, origin = 0, t = 0, last = performance.now(), uiAge = 99;

// the governor scales resolution, shadows, traffic and crowds to what the machine can keep smooth
perf.attach({ renderer, composer, bloom, sun: sunLight });
onQuality((q) => {
  traffic.density = q.traffic;
  lighting.setQuality(q.level >= 3 ? 2 : q.level >= 1 ? 1 : 0);
  if (people) { people.share = q.people; people.reach = q.lodDistance; }
  grade.uniforms.uSharp.value = sharpness(q.upscale);
});
function resize() {
  perf.resize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function labels() {
  const set = (act, text) => { $(`[data-act=${act}] span`).textContent = text; };
  set('cam', CAMS[state.cam]);
  set('time', state.timeAuto && !holdsNight() ? `${TIMES[state.time].name} (tự đổi)` : TIMES[state.time].name);
  set('mute', radio.muted ? 'Đang tắt' : 'Âm thanh');
  set('rain', weather.label);
  $('[data-act=rain] i').textContent = weather.icon;
  set('speed', SPEEDS[state.speed][0]);
  set('hq', perf.label);
  $('#station').textContent = `♪ ${STATIONS[radio.station].name}`;
  const def = host.def;
  if (def) $('.here').textContent = `${def.flag} ${def.name}`;
  const press = (kind, active) => document.querySelectorAll(`[data-${kind}]`).forEach((b) => {
    b.setAttribute('aria-pressed', String(+b.dataset[kind] === active));
  });
  if (chooser?.isOpen) chooser.set({ settings: settingsNow() });
}
let chooser = null;

/* ---------- weather & time ---------- */
const NIGHT = 1; // index into TIMES
// the order the weathers are listed and stepped through: by family
const WEATHER_ORDER = [
  'clear', 'spring', 'partly', 'broken', 'overcast', 'autumn', 'blossom', 'drizzle', 'rain', 'downpour', 'storm', 'rainbow',
  'lightsnow', 'snow', 'blizzard', 'frost', 'mist', 'fog', 'sandstorm', 'starry', 'aurora',
].map((key) => WEATHERS.findIndex((w) => w.key === key)).filter((i) => i >= 0);
WEATHER_ORDER.push(...WEATHERS.map((_, i) => i).filter((i) => !WEATHER_ORDER.includes(i)));

// Choosing an aurora or a starry night brings the night with it; a fixed time of day comes back afterwards.
// (Weather that changes by itself only picks these after dark, and drops them when day breaks.)
const holdsNight = () => weather.mode > 0 && weather.time === 'night';
function syncNight() {
  if (holdsNight()) {
    if (state.time === NIGHT) return false;
    state.timeBefore ??= state.time;
    state.time = NIGHT;
    return true;
  }
  if (state.timeBefore === null) return false;
  if (!state.timeAuto) state.time = state.timeBefore;
  state.timeBefore = null;
  return true;
}
// -1 lets the day run by itself
function pickTime(index) {
  state.timeAuto = index < 0;
  state.timeT = 0;
  if (index < 0) return;
  state.time = index;
  state.timeBefore = null;
  // a night-only sky cannot stay once another time is asked for
  if (index !== NIGHT && weather.time === 'night') {
    const auto = weather.mode === 0;
    weather.choose(0);
    if (auto) weather.choose(null);
  }
}
function pickWeather(index) {
  weather.choose(index < 0 ? null : index);
  syncNight();
}
const nextTime = () => TIME_ORDER[(TIME_ORDER.indexOf(state.time) + 1) % TIME_ORDER.length];

const settingsNow = () => [
  {
    id: 'weather', label: 'Thời tiết', value: weather.mode - 1,
    options: [{ value: -1, label: '🔄 Tự đổi' }, ...WEATHER_ORDER.map((i) => ({ value: i, label: `${WEATHERS[i].icon} ${WEATHERS[i].name}` }))],
  },
  {
    id: 'time', label: 'Thời gian', value: state.timeAuto ? -1 : state.time,
    options: [{ value: -1, label: '🔄 Tự đổi' }, ...[2, 3, 0, 4, 1].map((i) => ({ value: i, label: TIMES[i].name }))],
  },
  { id: 'speed', label: 'Nhịp xe', value: state.speed, options: SPEEDS.map(([label], value) => ({ value, label })) },
  { id: 'quality', label: 'Đồ hoạ', value: perf.mode, options: Object.entries(MODES).map(([value, label]) => ({ value, label })) },
];
function setting(id, value) {
  if (id === 'weather') pickWeather(value);
  else if (id === 'time') pickTime(value);
  else if (id === 'speed') { state.speed = value; journey.pace = value; }
  else if (id === 'quality') perf.setMode(value);
  labels();
}

/* ---------- the drive ---------- */
let lane = 0, keep = 1, braking = false;

// The shadow box moves in whole texels of its map: moved freely, every shadow edge would crawl as the
// car drives.
const across = new THREE.Vector3(), over = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function steadyShadow(toSun, centre) {
  const box = sunLight.shadow.camera, texel = (box.right - box.left) / sunLight.shadow.mapSize.x;
  across.crossVectors(UP, toSun).normalize();
  over.crossVectors(toSun, across);
  const x = centre.dot(across), y = centre.dot(over);
  centre.addScaledVector(across, Math.round(x / texel) * texel - x).addScaledVector(over, Math.round(y / texel) * texel - y);
}

function placeOnRoad(obj, at, side, from) {
  const dx = (roadX(at + 3) - roadX(at - 3)) / 6, dy = (roadY(at + 3) - roadY(at - 3)) / 6;
  obj.position.set(roadX(at) + side, roadY(at), -(at - from));
  obj.rotation.set(Math.atan(dy), -Math.atan(dx), 0, 'YXZ');
}
// put the car on the road and the camera on the car
function frameCar(dt) {
  keep = region().leftHand ? -1 : 1;
  placeOnRoad(ride.group, s, lane, origin);
  cine.update(dt, { s, origin, lane, keep, speed: state.v, hero: ride.group, vehicle: ride, obstacles: traffic.obstacles, half: host.dest?.half });
}

// true while a place is entered with the sky the player already had (back from the measurement)
let keepSky = false;
// called once a place is in: at distance `at` of its route, everything made ready behind the map
function arrive(route, def, at) {
  s = Math.max(12, at);
  origin = s - 20;
  state.v = journey.plan()?.speedAt(s) ?? 0;
  if (!keepSky && state.timeAuto && !holdsNight() && route.pickTime) { state.time = route.pickTime(); state.timeT = 0; }
  setTime(state.time, true);
  if (!weather.mode && !keepSky) {
    // a sky that belongs here
    weather.choose(weather.pick(region().id, state.time === NIGHT ? 1 : 0), true);
    weather.mode = 0;
  }
  updateSky(0, weather.state, 0);
  scene.environment = env.refresh();
  perf.hold(3);
  steerSide();
  traffic.warm(s);
  lane = (region().leftHand ? -1 : 1) * traffic.OUT;
  world.update(s, origin, 6);
  props?.reset();
  props?.update(s, origin);
  peopleFor(route);
  cine.reset();
  frameCar(0.016);
  uiAge = 99;
  chooser?.set({ place: def.id });
  labels();
}

const journey = createJourney({
  places: host.places,
  load: (def) => {
    if (!def.builtin) people?.prepare(def).catch((e) => console.warn('people', e)); // faces load during the flight
    return host.load(def);
  },
  apply: (route) => {
    if (route.builtin) makeShore();
    host.apply(route);
    // a cart with its animal has a coat material of its own: the traffic takes those on itself
    if (!route.builtin) traffic.addLocals(route);
  },
  arrive,
  build: () => {
    world.update(s, origin, 1);
    props?.update(s, origin);
    host.update({ s, origin, dt: 0, t, camera, night: sky.night, wet: weather.state.wet, weather: weather.state });
    // the stretches first, then the set pieces of the whole route, one a frame
    return world.full(s) && host.prepare(s);
  },
  warm: async () => {
    lighting.prepare();
    // The crowd's and the plants' large atlases must be on the graphics card before they are first seen
    // on the move. Behind the world map that is waited for (not long); at start-up they go up while the
    // start screen is still there, without holding it back.
    const large = Promise.all([crowdReady, primeScans(renderer)]).catch((e) => console.warn('atlases', e));
    if (document.body.classList.contains('started')) await Promise.race([large, new Promise((done) => setTimeout(done, 2500))]);
    // the car's mirror probe, all six faces, before the compile: its paint then already has the programs
    // that reflect the probe, instead of building them a few seconds into the drive
    for (let face = 0; face < 7; face++) ride.car?.reflect(renderer, scene, quality.level >= 2, 1);
    return warmUp(renderer, scene, camera);
  },
  vehicle: () => ride.entry,
  openChooser: () => openChooser('places'),
  discard: host.discard,
  flightSeconds: 7,
});
journey.element.hidden = true; // shown once the drive starts

/* ---------- the player's vehicle ---------- */
function mount(next) {
  if (next === ride) return;
  scene.remove(ride.group);
  ride = next;
  ride.group.add(fill);
  scene.add(ride.group);
  Object.assign(onRoad[0], ride.fx, { group: ride.group });
  Object.assign(traffic.hero, ride.half);
  if (ride.car) ride.car.paint.color.set(ride.color);
  journey.vehicleChanged();
}
// the steering wheel sits where this country puts it; a model that cannot move it is built again
function steerSide() {
  if (ride.car) return;
  try { mount(buildRide(ride.entry, ride.color, !!region().leftHand)); }
  catch (e) { console.warn(`vehicle ${ride.id}`, e); }
}
let wanted = 0; // the latest choice wins
async function pickVehicle(id, color, { quiet = false } = {}) {
  const entry = fleet.find((v) => v.id === id);
  if (!entry) return false;
  const turn = ++wanted;
  const paint = color ?? entry.colors[0];
  try {
    let next;
    if (id === CONCEPT.id) next = { ...conceptRide(hero), color: paint };
    else {
      next = buildRide(entry, paint, !!region().leftHand);
      if (!quiet) await compileRide(next);
    }
    if (turn !== wanted) return false;
    if (next.car && ride.car) { ride.color = paint; hero.paint.color.set(paint); }
    else mount(next);
  } catch (e) {
    console.warn(`vehicle ${id}`, e);
    if (turn === wanted) chooser?.set({ vehicle: ride.id, color: ride.color });
    return false;
  }
  try { localStorage.setItem('duong-chieu-xe', JSON.stringify({ id, color: paint })); } catch { /* file:// may refuse */ }
  if (!quiet) { frameCar(0.016); cine.reset(); labels(); }
  return true;
}
// new paint and glass compile before the vehicle takes to the road, so that the swap does not stall
async function compileRide(next) {
  const lamp = next.spot?.visible;
  if (next.spot) next.spot.visible = false; // the number of lights is part of every program
  renderer.setRenderTarget(composer.renderTarget1);
  const done = renderer.compileAsync(next.group, camera, scene);
  renderer.setRenderTarget(null);
  await Promise.race([done, new Promise((resolve) => setTimeout(resolve, 4000))]);
  if (next.spot) next.spot.visible = lamp;
}

/* ---------- the chooser ---------- */
// On the start screen a place is simply built behind it; on the road it is a journey there.
let picking = 0;
// (not while the measurement is driving: it would end up measuring something else)
const openChooser = (tab) => { if (!bench.running) chooser?.open(tab); };
function choosePlace(id) {
  if (document.body.classList.contains('started')) {
    journey.goTo(id);
    return labels();
  }
  const turn = ++picking;
  $('#go').disabled = true;
  $('#go').textContent = 'Đang dựng cảnh…';
  journey.start(id, { instant: true, at: 20 }).catch((e) => console.error(e)).finally(() => {
    if (turn !== picking) return;
    $('#go').textContent = '▶ Bắt đầu';
    $('#go').disabled = false;
    labels();
  });
}
document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => openChooser(b.dataset.open)));

const actions = {
  cam() { state.cam = (state.cam + 1) % CAMS.length; cine.setMode(state.cam); },
  time() { pickTime(nextTime()); },
  music() { radio.nextStation(); },
  mute() { radio.toggleMute(); },
  rain() {
    // auto, then each weather in turn, family by family
    const next = weather.mode ? WEATHER_ORDER.indexOf(weather.mode - 1) + 1 : 0;
    pickWeather(next < WEATHER_ORDER.length ? WEATHER_ORDER[next] : -1);
  },
  speed() { state.speed = (state.speed + 1) % SPEEDS.length; journey.pace = state.speed; },
  hq() { perf.cycleMode(); },
  full() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  },
};
const act = (name) => { if (bench.running && name !== 'full') return; actions[name](); labels(); wake(); };
document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act)));
// "Đo độ mượt": a clear afternoon in the Đẹp mode for everyone, then back to what the player had
const bench = createBench({
  renderer, perf, journey,
  begin: () => { chooser?.close(); if (!document.body.classList.contains('started')) $('#go').click(); },
  prepare: () => {
    const was = {
      mode: perf.mode, wx: weather.mode, sky: weather.current, skyAge: weather.timer, time: state.time, auto: state.timeAuto,
      timeAge: state.timeT, timeBefore: state.timeBefore, id: host.def.id, at: s, next: journey.chosen,
    };
    perf.setMode('high');
    weather.choose(Math.max(0, WEATHERS.findIndex((w) => w.key === 'clear')), true);
    Object.assign(state, { time: 3, timeAuto: false, timeBefore: null });
    setTime(3, true);
    labels();
    return async () => {
      // the sky and the hour the player had, also when they change by themselves: none are drawn anew
      weather.choose(was.sky, true);
      if (!was.wx) weather.choose(null);
      weather.timer = was.skyAge;
      Object.assign(state, { time: was.time, timeAuto: was.auto, timeT: was.timeAge, timeBefore: was.timeBefore });
      setTime(was.time, true);
      perf.setMode(was.mode);
      labels();
      keepSky = true;
      try {
        await journey.start(was.id, { instant: true, at: was.at, visit: false });
      } finally {
        keepSky = false;
      }
      if (was.next) journey.setNext(was.next);
      labels();
    };
  },
});
$('#bench').addEventListener('click', () => { if (!$('#go').disabled || document.body.classList.contains('started')) bench.run(); });

const KEYS = { c: 'cam', t: 'time', m: 'music', s: 'mute', r: 'rain', v: 'speed', q: 'hq', f: 'full' };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea')) return;
  if (bench.running) return; // the measurement is driving (Esc stops it, see bench.js)
  const key = e.key.toLowerCase(), a = KEYS[key], started = document.body.classList.contains('started');
  // focus moves into the chooser during this keydown: without preventDefault the letter lands in its search box
  if (key === 'b') { e.preventDefault(); openChooser('places'); }
  if (key === 'x') { e.preventDefault(); openChooser('vehicles'); }
  if (key === 'p' && started) bench.run();
  if (key === 'n' && started && journey.next) journey.goTo(journey.next.id);
  if (a && started) act(a);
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
  journey.element.hidden = false;
  $('#start').classList.add('gone');
  $('#go').disabled = true;
  $('#go').blur();
  wake();
});

/* ---------- loop ---------- */
// the small frame-rate tag: frames actually shown in the last half second
let fpsFrames = 0, fpsSince = 0, fpsLast = -1e9, fpsRate = 0;
// time spent in another tab or asleep is not a frame rate: the count starts again
document.addEventListener('visibilitychange', () => { fpsLast = -1e9; });
function showFps() {
  // (the clock, not the callback's timestamp: that of the first frame after a pause can date from before it)
  const now = performance.now(), away = now - fpsLast > (fpsRate >= 10 ? 1500 : 10000);
  fpsLast = now;
  if (away) { fpsFrames = 0; fpsSince = now; return; }
  fpsFrames++;
  const span = now - fpsSince;
  if (span < 500) return;
  const rate = (fpsRate = (fpsFrames * 1000) / span), fps = rate < 10 ? rate.toFixed(1) : Math.round(rate), tag = $('#fps');
  tag.textContent = `${fps} FPS`;
  tag.style.color = rate >= 50 ? '#a8f5b0' : rate >= 30 ? '#ffd479' : '#ff9a9a';
  fpsFrames = 0;
  fpsSince = now;
}
function frame(now) {
  if (!perf.frame(now)) return; // a fast screen: every other refresh, for a steady sixty
  showFps(); // counts the frames that are drawn
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  t += dt;

  if (state.timeAuto && !holdsNight() && (state.timeT += dt) > 100) {
    state.timeT = 0;
    state.time = nextTime();
    labels();
  }
  if (syncNight()) labels();
  setTime(state.time);
  if (weather.update(dt, t, camera, state.v, region().id, sky.night)) labels();
  const wx = weather.state;
  const skyMoving = updateSky(dt, wx, weather.flash);
  wind.uWind.value = wx.wind; // trees and grass bend with the gusts

  // the journey sets the pace of the road; the traffic ahead has a say in speed and lane
  const lead = traffic.leader(traffic.hero);
  const going = journey.update({
    dt, s, leader: lead && { gap: lead.gap, v: lead.car.v }, wet: wx.wet, haze: wx.haze,
    air: `#${scene.fog.color.getHexString()}`, idle: document.body.classList.contains('idle'),
  });
  const cruise = journey.plan()?.speedAt(s) ?? SPEEDS[state.speed][1];
  const drive = traffic.drive(dt, s, going.v ?? state.v, Math.max(cruise, going.v ?? 0), cine.wantsInnerLane);
  const speed = going.v === null ? drive.speed : Math.min(going.v, drive.speed);
  braking = dt > 0 && speed < state.v - dt * 1.5;
  state.v = speed;
  s += state.v * dt;
  if (s - origin > 1500) origin += 1500; // the camera is placed from s and origin every frame
  world.update(s, origin, 1, true); // new stretches are built over several frames
  host.update({ s, origin, dt, t, camera, night: sky.night, wet: wx.wet, v: state.v, weather: wx });
  props?.update(s, origin);

  lane = drive.lane;
  frameCar(dt);
  ride.group.rotation.y += drive.yaw;
  for (const w of ride.wheels) w.rotation.x -= (state.v * dt) / ride.radius;
  ride.car?.setBrake(braking);
  ride.car?.drive(dt, state.v);

  // weather greys the light and pulls the fog in; the haze colour (sand, snow, rain) comes from the sky
  const gloom = wx.storm * 0.35 * (1 - sky.night); // a stormy night is dark enough already
  scene.fog.color.copy(sky.fog).multiplyScalar(1 - gloom);
  scene.fog.near = wx.near;
  scene.fog.far = wx.far;
  // every destination has its own air
  const air = host.dest?.def.air;
  if (air) {
    if (air.tint) scene.fog.color.lerp(airTint.set(air.tint).multiplyScalar(Math.max(0.06, 1 - sky.night * 0.92)), air.mix ?? 0.25);
    scene.fog.near *= (air.near ?? 260) / 260;
    scene.fog.far *= (air.far ?? 1400) / 1400;
  }
  scene.fog.far = Math.min(scene.fog.far, quality.fogFar); // weaker machines draw less far
  sunLight.color.copy(sky.light).lerp(white, wx.cloud * 0.6);
  // a closed cloud deck hides the sun altogether, or wet road would mirror it as a blinding spot
  sunLight.intensity = sky.lightI * (1 - wx.cloud * 0.96) * (1 - THREE.MathUtils.smoothstep(wx.cloud, 0.6, 0.92));
  // shadow box sits ahead of the car; very low suns are lifted so shadows stay readable
  sunLight.target.position.set(roadX(s + 30), roadY(s + 30), -(s + 30 - origin));
  sunLight.position.copy(sky.sunDir);
  sunLight.position.y = Math.max(sunLight.position.y, 0.24);
  sunLight.position.normalize();
  steadyShadow(sunLight.position, sunLight.target.position);
  sunLight.position.multiplyScalar(180).add(sunLight.target.position);
  hemi.color.copy(sky.fog).lerp(white, 0.4);
  hemi.groundColor.set('#4a3d30');
  // walls across a city street bounce light into its shadows; a clouded night still needs to be readable
  hemi.intensity = sky.hemiI + (wx.cloud * 0.15 + biomeAt(s)[1] * 0.45) * (1 - sky.night) + wx.cloud * 0.3 * sky.night
    + weather.flash * 2.5;
  // the eye opens up on a clouded night, or a storm would leave nothing but lamps
  renderer.toneMappingExposure = sky.exposure * (1 - gloom * 0.5) * (1 + sky.night * (0.25 * wx.cloud + 0.6 * wx.storm));
  uniforms.uTime.value = grade.uniforms.uTime.value = t;
  ocean.uniforms.uScroll.value = -origin;
  ocean.mesh.position.set(camera.position.x, ocean.mesh.position.y, camera.position.z);
  skyMesh.position.copy(camera.position);
  if (water) {
    const shore = !host.dest;
    water.group.visible = shore;
    if (shore) {
      ocean.mesh.visible = false;
      water.update(dt, {
        s, origin, camera, region: region().id, sunDir: sky.sunDir, fog: scene.fog, weather: wx,
        sunColor: waterSun.copy(sunLight.color).multiplyScalar(sunLight.intensity),
      });
    }
  }
  // lamps and windows also come on in murky weather
  const lampsOn = Math.min(1, sky.night + wx.storm * 0.35 + wx.haze * 0.15);
  world.setNight(lampsOn, wx.wet);
  props?.setNight(lampsOn, wx.wet);
  people?.update({ s, origin, dt, t, camera, world, wx, night: lampsOn });
  traffic.update(dt, t, s, origin, camera, lampsOn);
  backdrop.update({
    dt, t, camera, region: region().id, weights: biomeAt(s), sky, roadY: roadY(s), speed: state.v, wet: wx.wet,
    murk: wx.haze, cloud: wx.cloud,
  });
  if (ride.spot) ride.spot.intensity = Math.max(sky.night, wx.haze * 0.6) * BEAM * ride.beam;
  fill.intensity = sky.night * 8;
  ride.car?.setWet(wx.rain);
  bloom.strength = 0.18 + sky.night * 0.3;

  grade.uniforms.uDrops.value = cine.shot === SHOT.HOOD ? wx.rain : wx.rain * 0.3;

  onRoad.length = 1;
  onRoad[0].v = state.v;
  onRoad[0].lane = lane;
  onRoad.push(...traffic.list);
  effects.update({
    dt, t, camera, speed: state.v, state: wx, flash: weather.flash, night: sky.night, region: region().id, roadY: roadY(s),
    weights: biomeAt(s), cars: onRoad, flashDir: uniforms.uFlashDir.value, // the bolt lands where the sky lights up
  });

  // every lamp of this frame (the player's own beam is the SpotLight of car.js)
  {
    const leftHand = region().leftHand, hw = ride.half.hw, lampY = Math.min(0.75, ride.height * 0.5), end = ride.half.front;
    lighting.vehicle(ride.group, {
      leftHand, beam: false, brake: braking ? 1 : 0, spread: hw > 0.6,
      headAt: [hw * 0.58, lampY, 0.1 - end], tailAt: [hw * 0.6, lampY + 0.1, ride.half.rear - 0.1],
    });
    lighting.traffic(traffic, camera);
    lighting.update({
      dt, t, camera, night: sky.night, weather: wx, region: region().id, weights: biomeAt(s), weightsAhead: biomeAt(s + 500),
      origin, roadY: roadY(s), roadSlope: (roadY(s + 40) - roadY(s - 10)) / 50, flash: weather.flash,
    });
    scene.fog.color.add(lighting.fogAdd);
    sunLight.intensity *= lighting.moon;
    renderer.toneMappingExposure *= lighting.exposure;
    Object.assign(bloom, lighting.bloom);
  }

  if (skyMoving) env.request();
  scene.environment = env.update(dt, weather.flash > 0.05);
  scene.environmentIntensity = sky.envI * (1 + wx.cloud * 0.25 - gloom * 0.4);

  if ((uiAge += dt) > 0.5) {
    uiAge = 0;
    const w = biomeAt(s), def = host.def, dest = host.dest;
    $('#place').textContent = `${def.flag} ${def.country} · ${def.name} · ${Math.round(state.v * 3.6)} km/h`;
    const sea = dest ? (dest.level > -40 && (def.water?.waves ?? 0.5) >= 0.5 ? 0.6 : 0) : w[0];
    radio.setAmbience(wx, state.v, sky.night, { coast: sea, region: region().id });
  }

  if (chooser?.isOpen || !going.render) perf.hold(1); // the turntable and the map are not the drive's load
  if (!going.render) return; // the world map covers everything
  // live reflections of the scenery on the best two tiers, renewed less often on the lower of them
  ride.car?.reflect(renderer, scene, quality.level >= 2, quality.level >= 3 ? 2 : 3);
  composer.render();
  perf.frameEnd();
}

// test hook: ?place=vn-hoian&s=2400&time=1&cam=3&wx=rain, or ?map=japan&scene=2 for a built-in scene
const q = new URLSearchParams(location.search);
if (q.has('time')) { state.time = Number(q.get('time')) % TIMES.length; state.timeAuto = false; }
if (q.has('cam')) { state.cam = Number(q.get('cam')) % CAMS.length; cine.setMode(state.cam); }
const asked = WEATHERS.findIndex((w) => w.key === q.get('wx'));
if (asked >= 0) weather.choose(asked, true);
syncNight();
setTime(state.time, true);

let first = q.get('place') || 'usa-miami';
if (q.has('map')) {
  const index = ['usa', 'europe', 'japan', 'iceland'].indexOf(q.get('map'));
  const found = host.places.find((p) => p.builtin && p.builtin[0] === index && p.builtin[1] === Math.max(0, Number(q.get('scene') || 0)));
  if (found) first = found.id;
}
// the vehicle of last time, or the one a test asks for
let saved = null;
try { saved = JSON.parse(localStorage.getItem('duong-chieu-xe')); } catch { /* nothing kept */ }
if (q.has('car')) saved = { id: q.get('car'), color: q.get('color') ?? undefined };
if (saved?.id) await pickVehicle(saved.id, saved.color, { quiet: true });
await journey.start(first, { instant: true, at: q.has('s') ? Number(q.get('s')) : 20 });

chooser = createChooser({
  places: host.places,
  vehicles: fleet,
  current: { place: host.def.id, vehicle: ride.id, color: ride.color },
  preview: turntablePreview((id, color) => showroomModel(fleet.find((v) => v.id === id), color)),
  settings: settingsNow(),
  estimate: (def, v) => journey.estimate(def, v ?? ride.entry),
  onPlace: choosePlace,
  onVehicle: (id, color) => pickVehicle(id, color),
  onTour: (active, ids) => journey.setTour(active, ids),
  onSetting: setting,
});
if (q.has('debug')) window.game = { journey, host, traffic, world, weather, scene, camera, renderer, fleet, pickVehicle, get chooser() { return chooser; }, get ride() { return ride; }, get s() { return s; }, set s(v) { s = v; origin = v - 20; } };

labels();
last = performance.now();
renderer.setAnimationLoop(frame);
$('#go').textContent = '▶ Bắt đầu';
$('#go').disabled = false;
}

main().catch((e) => {
  console.error(e);
  $('#go').textContent = 'Không tải được cảnh';
});
