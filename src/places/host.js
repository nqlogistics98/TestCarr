// Everything the game needs to drive somewhere: the list of places (the built-in scenes and every
// destination pack), how one is loaded, and how the world, sea, sky, horizon and traffic are
// swapped over to it. journey.js decides when; main.js only calls apply().
import * as THREE from 'three';
import { PLACES } from './index.js';
import { loadRoute } from './engine.js';
import asphaltScan from '../../assets/road/asphalt_d.jpg';
import asphaltScanNormal from '../../assets/road/asphalt_n.jpg';
import { setRoute, baseX, baseY } from '../road.js';
import { place as regionState, REGIONS } from '../regions.js';
import { weatherize } from '../weather.js';
import { createTram, hasTram } from './tram.js';

// the 12 scenes of the four built-in regions, each a route of its own
// [region, scene, id, country, flag, continent, [lat, lon], length m, blurb]; the speed limit is in regions.js
const SCENES = [
  [0, 0, 'usa-miami', 'Mỹ', '🇺🇸', 'north-america', [25.79, -80.13], 6400, 'Đại lộ ven biển, hàng cọ và khách sạn Art Deco màu kẹo'],
  [0, 1, 'usa-downtown', 'Mỹ', '🇺🇸', 'north-america', [40.75, -73.99], 4200, 'Lái giữa rừng nhà chọc trời, taxi vàng và biển hiệu'],
  [0, 2, 'usa-canyon', 'Mỹ', '🇺🇸', 'north-america', [36.99, -110.1], 7600, 'Sa mạc đá đỏ, những khối núi mặt bàn và đường thẳng tới chân trời'],
  [1, 0, 'eu-riviera', 'Pháp', '🇫🇷', 'europe', [43.7, 7.26], 6000, 'Đường vách đá trên biển Địa Trung Hải xanh thẳm'],
  [1, 1, 'eu-paris', 'Pháp', '🇫🇷', 'europe', [48.86, 2.35], 4200, 'Đại lộ rợp cây, quán cà phê và tháp Eiffel phía xa'],
  [1, 2, 'eu-alps', 'Thụy Sĩ', '🇨🇭', 'europe', [46.6, 7.95], 6400, 'Thung lũng An-pơ, nhà gỗ và đỉnh núi phủ tuyết'],
  [2, 0, 'jp-shonan', 'Nhật Bản', '🇯🇵', 'asia', [35.31, 139.48], 5600, 'Đường biển Shonan, sóng vỗ và chuyến tàu nhỏ'],
  [2, 1, 'jp-tokyo', 'Nhật Bản', '🇯🇵', 'asia', [35.68, 139.76], 4200, 'Phố Tokyo đầy biển hiệu, đèn lồng và tháp đỏ'],
  [2, 2, 'jp-fuji', 'Nhật Bản', '🇯🇵', 'asia', [35.5, 138.76], 5800, 'Đường hoa anh đào dưới chân núi Phú Sĩ'],
  [3, 0, 'is-blacksand', 'Iceland', '🇮🇸', 'europe', [63.4, -19.04], 6600, 'Bãi cát đen, cột bazan và sóng Bắc Đại Tây Dương'],
  [3, 1, 'is-reykjavik', 'Iceland', '🇮🇸', 'europe', [64.15, -21.94], 3800, 'Những mái tôn nhiều màu của Reykjavík'],
  [3, 2, 'is-highland', 'Iceland', '🇮🇸', 'europe', [64.6, -18.6], 7000, 'Cao nguyên rêu, sông băng và khói địa nhiệt'],
];

// what each of them is, for the chooser's cards
const KINDS = {
  'usa-miami': ['coast', 'city'], 'usa-downtown': ['city'], 'usa-canyon': ['desert', 'canyon'],
  'eu-riviera': ['coast', 'cliff'], 'eu-paris': ['city'], 'eu-alps': ['mountain', 'valley'],
  'jp-shonan': ['coast'], 'jp-tokyo': ['city'], 'jp-fuji': ['mountain', 'blossom'],
  'is-blacksand': ['coast'], 'is-reykjavik': ['town'], 'is-highland': ['highland', 'glacier'],
};

const BUILTIN = SCENES.map(([region, scene, id, country, flag, continent, geo, length, blurb]) => ({
  id, country, flag, continent, geo, blurb, name: REGIONS[region].scenes[scene], leftHand: REGIONS[region].leftHand,
  kind: KINDS[id],
  builtin: [region, scene], route: { length, limit: REGIONS[region].limits[scene] },
}));

export const ALL_PLACES = [...BUILTIN, ...PLACES];

const builtinRoute = (def) => ({
  def, builtin: true, length: def.route.length, events: [], roadX: baseX, roadY: baseY,
  limitAt: () => def.route.limit,
  label: () => ({ segment: def.name, event: '' }),
});

// a destination gives odds for six broad kinds of weather; spread them over the sky's repertoire
function climateOf(def) {
  const w = def.weather || { clear: 5, overcast: 2 };
  const { clear = 0, overcast = 0, rain = 0, storm = 0, snow = 0, fog = 0 } = w;
  const climate = {
    clear, partly: clear * 0.7, starry: clear * 0.3, overcast: overcast * 0.7, broken: overcast * 0.5,
    rain: rain * 0.7, drizzle: rain * 0.5, downpour: rain * 0.2, rainbow: rain * 0.15, storm,
    snow: snow * 0.6, lightsnow: snow * 0.6, blizzard: snow * 0.1, fog: fog * 0.5, mist: fog * 0.7,
  };
  if (def.season === 'autumn') climate.autumn = 1.2;
  if (def.season === 'spring' && (def.country === 'Nhật Bản' || def.country === 'Hàn Quốc')) climate.blossom = 2;
  if (!Object.values(climate).some((v) => v > 0)) climate.clear = 1;
  // a pack may also name a sky of the game itself (drizzle, mist, spring...), where it is true to the place
  for (const [key, odds] of Object.entries(w)) {
    if (['clear', 'overcast', 'rain', 'storm', 'snow', 'fog'].includes(key)) continue;
    climate[key] = (climate[key] || 0) + odds;
  }
  return climate;
}

// roof sign and body colours of the ordinary city taxi (no company liveries)
const TAXI = {
  'Việt Nam': ['#f0f0ea', '#2f7d52'], 'Trung Quốc': ['#2f78b4', '#d9d9d4'], 'Hàn Quốc': ['#d9dbde', '#e7782a'],
  'Thái Lan': ['#e2447c', '#1f8f5a'], 'Indonesia': ['#5aaed0', '#eceae4'], 'Singapore': ['#2b4f9e', '#e8b81a'],
};

function profileOf(route) {
  const def = route.def, t = def.traffic || {}, road = route.road;
  const limits = def.route.zones?.length ? def.route.zones.map((z) => z.limit) : [def.route.limit || 50];
  const locals = [];
  for (const item of t.local || []) {
    const part = route.part(item.part);
    if (!part || Array.isArray(part.material)) { route.warn(`traffic part "${item.part}" missing`); continue; }
    weatherize(part.material);
    locals.push({ ...item, geometry: part.geometry, material: part.material });
  }
  return {
    id: def.id, style: def.country === 'Nhật Bản' ? 'japan' : def.continent === 'north-america' ? 'usa' : 'europe',
    keep: route.keep, half: route.half, laneWidth: road.laneWidth, lanes: road.lanes, oneWay: !!t.oneWay,
    mix: t.mix || { sedan: 3, suv: 2, hatch: 2, van: 1 }, taxi: TAXI[def.country], density: t.density ?? 0.5,
    speed: (limits.reduce((a, b) => a + b, 0) / limits.length / 3.6) * 0.85, locals,
  };
}

// The road of a destination: the clean scanned asphalt, greyed and lightened on a canvas. (The photograph
// the four regions started with has long cracks that repeat down the road as ruled lines.)
let roadTex = null;
function roadTextures(assets) {
  return roadTex ||= (async () => {
    const loader = new THREE.TextureLoader();
    const [scan, normal] = await Promise.all([loader.loadAsync(asphaltScan), loader.loadAsync(asphaltScanNormal)]);
    const c = document.createElement('canvas');
    c.width = scan.image.width;
    c.height = scan.image.height;
    const g = c.getContext('2d');
    g.drawImage(scan.image, 0, 0);
    g.globalCompositeOperation = 'saturation';
    g.fillStyle = 'rgba(128,128,128,.7)';
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgb(22,23,25)';
    g.fillRect(0, 0, c.width, c.height);
    scan.dispose();
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    normal.repeat.set(2.8, 4);
    normal.anisotropy = 8;
    return { ...assets, tex: { ...assets.tex, asphalt: { image: c }, asphaltNor: normal, asphaltRough: null } };
  })();
}

export function createHost({ scene, world, backdrop, weather, ocean, traffic, assets }) {
  let route = null;
  const tram = createTram(scene); // the built-in coast scene of Japan has its little train
  const host = {
    places: ALL_PLACES,
    compile: null, // (object) -> promise: set by the game once it can compile ahead
    get route() { return route; },
    get def() { return route?.def || null; },
    // the loaded destination engine route, or null on a built-in scene
    get dest() { return route && !route.builtin ? route : null; },

    async load(def) {
      return def.builtin ? builtinRoute(def) : loadRoute(def, await roadTextures(assets), world.library());
    },

    discard(other) {
      if (!other || other.builtin || other === route) return;
      try { other.dispose(scene); } catch (err) { console.warn(`[${other.def.id}] dispose: ${err.message}`); }
    },

    apply(next) {
      const old = route, def = next.def, dest = next.builtin ? null : next;
      traffic.setProfile(null); // lets go of the old destination's parts before they are freed
      // a pack that cannot clean up after itself must not stop the drive
      if (old && !old.builtin && old !== next) {
        try { old.dispose(scene); } catch (err) { console.warn(`[${old.def.id}] dispose: ${err.stack || err.message}`); }
      }
      route = next;
      setRoute(dest);
      if (dest) {
        regionState.custom = { id: def.id, name: def.country, flag: def.flag, leftHand: !!def.leftHand, centre: '#cfccc4', scenes: [def.name, def.name, def.name] };
      } else {
        regionState.custom = null;
        [regionState.region, regionState.scene] = def.builtin;
      }
      weather.climate = dest ? climateOf(def) : null;
      backdrop.setPlace(dest ? dest.made.backdrop || def.backdrop : null, dest ? def.life || [] : null);
      ocean.mesh.visible = !dest || dest.level > -40;
      ocean.mesh.position.y = dest ? dest.level : 0;
      ocean.uniforms.uAmp.value = dest ? def.water?.waves ?? 0.5 : 1;
      const tint = dest && def.water?.color;
      ocean.uniforms.uTint.value.set(tint || '#000000');
      ocean.uniforms.uTintMix.value = tint ? def.water.mix ?? 0.45 : 0;
      world.reset();
      if (!hasTram()) tram.clear();
      if (dest) traffic.setProfile(profileOf(dest));
    },

    // builds a set piece ahead of time (behind the loading map); true when none is left
    prepare: (s) => (route && !route.builtin ? route.prepare(s) : true),

    // set pieces of a destination, streamed around the car
    update(frame, budget = 1) {
      if (route && !route.builtin) route.update({ ...frame, scene, compile: host.compile }, budget);
      else if (route && hasTram()) tram.update(frame);
    },
  };
  return host;
}
