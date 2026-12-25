// The road is a pure function of distance s, so the world is endless and deterministic.
import { place, region } from './regions.js';

export const ROAD_HALF = 7;
export const BIOME_LEN = 1100;

// the active destination (src/places/engine.js), or null for the built-in regions
export let route = null;
export function setRoute(r) { route = r; }

export const baseX = (s) => 34 * Math.sin(s / 260) + 14 * Math.sin(s / 101 + 1.3);
export const baseY = (s) => 6 + 2.6 * Math.sin(s / 330) + 1.1 * Math.sin(s / 127 + 2);
export const roadX = (s) => (route ? route.roadX(s) : baseX(s));
export const roadY = (s) => (route ? route.roadY(s) : baseY(s));

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

// Weights of [coast, city, mountains] at distance s, cross-fading between neighbours.
export function biomeAt(s) {
  const w = [0, 0, 0];
  if (route) return w;
  if (place.scene >= 0) { w[place.scene] = 1; return w; }
  const u = s / BIOME_LEN + 0.15;
  const i = Math.floor(u);
  const t = smooth(clamp01((u - i - 0.8) / 0.2));
  w[((i % 3) + 3) % 3] += 1 - t;
  w[(((i + 1) % 3) + 3) % 3] += t;
  return w;
}

export function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// How the land rises in each region.
const TERRAIN = {
  // (Miami Beach is dead flat: a little dune and nothing on the horizon; `shoreRidge` 0 keeps the
  // canyon's ridges out of it)
  usa: { coast: 0.07, hill: 0.4, ridge: 0.8, shoreRidge: 0 },
  europe: { coast: 2.4, hill: 1.1, ridge: 1.2 },
  japan: { coast: 1.7, hill: 0.8, ridge: 0.9 },
  iceland: { coast: 0.5, hill: 0.4, ridge: 0.55 },
};

// Ground height at distance s, lateral offset d (negative = sea side).
export function groundY(s, d) {
  if (route) return route.groundY(s, d);
  const [coast, city, hills] = biomeAt(s);
  const id = region().id, shape = TERRAIN[id];
  const y = roadY(s);
  const a = Math.abs(d);
  const off = smooth(clamp01((a - 12) / 60));
  const bumps = Math.sin(s / 43 + d / 17) * 0.5 + Math.sin(s / 19 - d / 29) * 0.3 + 0.8;

  // distant ridges close the horizon inland
  const ridge = shape.ridge * smooth(clamp01((a - 110) / 320))
    * (26 + 20 * Math.sin(s / 210 + d / 130) + 9 * Math.sin(s / 77 - d / 53));

  const shore = smooth(clamp01((a - 10) / 30));
  const coastY = d < 0 ? y - 0.25 - shore * (y + 3) : y - 0.25 + off * (3 + bumps * 7) * shape.coast + ridge * (shape.shoreRidge ?? 1);
  const cityY = y - 0.25;
  let hillY = y - 0.25 + off * (8 + bumps * 20 + 7 * Math.sin(s / 150 + d / 60)) * shape.hill + ridge * 1.5;
  if (id === 'usa') {
    // canyon walls in flat-topped steps
    const wall = smooth(clamp01((a - 19 - 5 * Math.sin(s / 61 + d) - 3 * Math.sin(s / 23)) / 26))
      * (24 + 9 * Math.sin(s / 97 + (d > 0 ? 0 : 2)));
    const step = wall / 7, f = step - Math.floor(step);
    hillY += (Math.floor(step) + smooth(clamp01((f - 0.55) / 0.45))) * 7;
  }
  return coast * coastY + city * cityY + hills * hillY;
}
