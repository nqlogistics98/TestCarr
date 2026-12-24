// The road is a pure function of distance s, so the world is endless and deterministic.
export const ROAD_HALF = 7;
export const BIOME_LEN = 1100;
export const BIOMES = ['Bờ biển cọ xanh', 'Phố đèn neon', 'Đồi thông mờ sương'];

export const roadX = (s) => 34 * Math.sin(s / 260) + 14 * Math.sin(s / 101 + 1.3);
export const roadY = (s) => 6 + 2.6 * Math.sin(s / 330) + 1.1 * Math.sin(s / 127 + 2);

const smooth = (t) => t * t * (3 - 2 * t);

// Weights of [coast, city, hills] at distance s, cross-fading between neighbours.
export function biomeAt(s) {
  const u = s / BIOME_LEN + 0.15;
  const i = Math.floor(u);
  const t = smooth(Math.min(1, Math.max(0, (u - i - 0.8) / 0.2)));
  const w = [0, 0, 0];
  w[((i % 3) + 3) % 3] += 1 - t;
  w[(((i + 1) % 3) + 3) % 3] += t;
  return w;
}

export function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Ground height at distance s, lateral offset d (negative = sea side).
export function groundY(s, d) {
  const [coast, city, hills] = biomeAt(s);
  const y = roadY(s);
  const a = Math.abs(d);
  const off = smooth(Math.min(1, Math.max(0, (a - 12) / 60)));
  const bumps = Math.sin(s / 43 + d / 17) * 0.5 + Math.sin(s / 19 - d / 29) * 0.3 + 0.8;

  const shore = smooth(Math.min(1, Math.max(0, (a - 10) / 30)));
  const coastY = d < 0 ? y - 0.25 - shore * (y + 3) : y - 0.25 + off * (3 + bumps * 7);
  const cityY = y - 0.25;
  const hillY = y - 0.25 + off * (8 + bumps * 20 + 7 * Math.sin(s / 150 + d / 60));
  return coast * coastY + city * cityY + hills * hillY;
}
