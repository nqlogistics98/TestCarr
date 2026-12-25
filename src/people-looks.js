// Who each destination's people are: faces and skin, everyday and traditional dress, what they wear
// on their heads, and the things they are seen doing. people-places.js reads the pack's words first
// (a new destination works from those alone); an entry here then says exactly how it looks there.
// Keys are a destination id, or a country code for all of its destinations.

/* ------------------------------------------------ faces ------------------------------------------ */
// how dark each avatar's own skin already is, 0 light .. 2 deep (measured from the face textures)
export const DEPTH = { f09: 0.18, m03: 0.3, m21: 0.29, fbf1: 0.38, m19: 0.58, m15: 0.8, m17: 0.93, mdeliv: 0.95, mwood: 0.98, m04: 1.27, m12: 1.62, cm2: 1.78, m18: 1.93 };
const list = (s) => (s ? s.split(' ') : []);
// locals, vendors, children, visitors
const cast = (locals, vendors, children = '', tourists = 'f01 f04 m01 m05') => ({ locals: list(locals), vendors: list(vendors), children: list(children), tourists: list(tourists) });

/* ----------------------------------------------- colours ----------------------------------------- */
const WHITE = [[0.88, 0.87, 0.82]], BLACK = [[0.014, 0.014, 0.018]], NAVY = [[0.015, 0.035, 0.12]];
const PALE = [[0.85, 0.83, 0.76], [0.9, 0.9, 0.88], [0.66, 0.58, 0.42], [0.48, 0.55, 0.62]];
const DARK = [[0.035, 0.04, 0.06], [0.07, 0.045, 0.03], [0.05, 0.055, 0.05], [0.12, 0.09, 0.06], [0.16, 0.02, 0.02]];
const BRIGHT = [[1.2, 0.18, 0.14], [0.14, 0.38, 1.05], [1.15, 0.82, 0.1], [0.18, 0.7, 0.3], [1.1, 0.32, 0.6], [0.45, 0.22, 0.85], [1.2, 0.48, 0.06], [0.1, 0.65, 0.65]];
const SILK = [[0.75, 0.05, 0.08], [0.9, 0.35, 0.03], [0.05, 0.3, 0.5], [0.45, 0.04, 0.3], [0.04, 0.4, 0.22], [0.9, 0.6, 0.05], [0.8, 0.12, 0.3]];
const STRAW = [[0.78, 0.6, 0.28], [0.85, 0.7, 0.4], [0.62, 0.45, 0.2]];
const FELT = [[0.16, 0.085, 0.035], [0.27, 0.17, 0.08], [0.06, 0.04, 0.025], [0.36, 0.28, 0.17]];
const SCHOOL_RED = [[0.62, 0.02, 0.02]];
const WOOL = [[0.19, 0.02, 0.02], [0.02, 0.03, 0.1], [0.07, 0.075, 0.085], [0.25, 0.2, 0.12], [0.03, 0.07, 0.04], [0.012, 0.012, 0.016], [0.26, 0.1, 0.01]];

/* ------------------------------------------ hats and extras -------------------------------------- */
// { prop, share, sex, tints, rise, wide, seg, only, own } : own = also on covered heads and thobes
const hat = (prop, share, more = {}) => ({ prop, share, tints: STRAW, rise: 0.105, wide: 1.05, ...more });
const cap = (share, more) => hat('cap', share, { tints: [...DARK, ...PALE], rise: 0.088, wide: 1.03, ...more });
const beanie = (share, more) => hat('beanie', share, { tints: WOOL, rise: 0.128, wide: 1.08, ...more });
const sunhat = (share, more) => hat('sunhat', share, { tints: [...DARK, ...PALE], rise: 0.1, wide: 1.1, ...more });
const straw = (share, more) => hat('felthat', share, { tints: STRAW, rise: 0.1, wide: 1.07, ...more });
const veil = (share, tints, more) => hat('veil', share, { sex: 'f', tints, rise: 0.112, wide: 1.1, ...more });
const turban = (share, tints, more) => hat('turban', share, { sex: 'm', tints, rise: 0.1, wide: 1.06, ...more });
const beret = (share, more) => hat('beret', share, { sex: 'm', tints: [...BLACK, ...NAVY, ...DARK], rise: 0.092, wide: 1.06, ...more });
// outfits: { wear (a cut or a list of cuts), sex, share, a, b, a2, b2, seg, only, own }
const fit = (wear, sex, share, a, b = a, more = {}) => ({ wear, sex, share, a, b, ...more });

/* ------------------------------------------- the peoples ----------------------------------------- */
const SEA = cast('f03 f11 f12 fsport fbf3 m09 m10 mbiz', 'fbf3 f11 m10');
const EAS = cast('f03 f11 f12 fsport fbf3 m09 m10 mbiz', 'fbf3 f11 m10', '', 'f01 f04 m01 m05');

const EUROPE_SOUTH = cast('f07 f08 f09 f14 m01 m03 m05 m06 mgard', 'mgard f09 m06', 'cm cf', 'f01 f04 m09 f03');
const EUROPE_NORTH = cast('f01 f04 f07 f09 f14 m01 m03 m05 m06 mgard', 'f09 mdeliv', 'cf cm', 'f04 m05 m09');

export const LOOKS = {
  /* ---- Africa ---- */
  // Maasai country: red and blue shukas, beads, the herding stick; guides in khaki
  tz: {
    cast: cast('m12 m04 fbf1 fp02', 'fbf1 m12', 'cm2'), tone: 1.75,
    outfits: [
      fit('shuka', 'm', 0.8, [[0.34, 0.006, 0.005], [0.42, 0.018, 0.005], [0.24, 0.003, 0.012]], [[0.012, 0.012, 0.06], [0.008, 0.006, 0.008], [0.13, 0.003, 0.003]], { under: [[0.2, 0.02, 0.015], [0.2, 0.1, 0.06]] }),
      fit('suit', 'm', 0.13, [[0.27, 0.21, 0.1]], [[0.19, 0.16, 0.085]]),
      fit('shuka', 'f', 0.8, [[0.36, 0.008, 0.006], [0.012, 0.05, 0.3], [0.2, 0.006, 0.13]], [[0.012, 0.012, 0.06], [0.36, 0.008, 0.006], [0.4, 0.26, 0.03]], { under: [[0.2, 0.02, 0.05], [0.2, 0.1, 0.06]] }),
      fit('frock', 'f', 0.2, [[0.55, 0.012, 0.008], [0.02, 0.07, 0.4]], [[0.75, 0.45, 0.04], [0.7, 0.65, 0.5]], { under: [[0.3, 0.03, 0.03], [0.2, 0.1, 0.06]] }),
    ],
    hats: [], extras: [{ prop: 'beads', share: 0.6, reach: 45 }], staff: 0.55, crowd: { maasai: 0.34, camp: 0.18 },
    acts: 'herd', not: 'eat field', bags: 0, scarf: 0, cafe: false, business: 0, beanie: 0, tourists: 0,
  },
  eg: {
    cast: cast('m15 m17 m04 mwood f06 f09 f07 f10', 'mwood m15 f06', 'cf2 cm'), tone: 0.6,
    outfits: [
      fit('gown', 'm', 0.55, [[0.15, 0.2, 0.3], [0.5, 0.45, 0.34], [0.1, 0.07, 0.05], [0.76, 0.74, 0.68], [0.06, 0.08, 0.13]]),
      fit('gown', 'f', 0.4, [...BLACK, [0.09, 0.13, 0.2], [0.18, 0.045, 0.06], [0.23, 0.18, 0.13]]),
      fit('gown', 'f', 0.3, [...BLACK, [0.05, 0.07, 0.11]], undefined, { own: true }),
    ],
    hats: [
      hat('headwrap', 0.22, { sex: 'm', tints: [[0.85, 0.83, 0.77], [0.6, 0.5, 0.33]], rise: 0.095, wide: 1.04 }),
      veil(0.78, [[0.07, 0.09, 0.13], [0.28, 0.045, 0.07], [0.42, 0.33, 0.2], [0.045, 0.16, 0.16], [0.015, 0.015, 0.02], [0.56, 0.52, 0.46]]),
    ],
    acts: 'tavla', board: 'tavla', load: 'breadtray', cafe: true, scarf: 0.06, bags: 0.5, business: 0.05, stools: false,
  },
  ma: {
    cast: cast('m15 m17 m04 mwood f06 f09 f07 f10', 'mwood m15', 'cf2 cm'), tone: 0.45,
    outfits: [
      fit('gown', 'm', 0.62, [[0.44, 0.35, 0.21], [0.62, 0.57, 0.48], [0.13, 0.16, 0.21], [0.28, 0.11, 0.055], [0.18, 0.25, 0.36], [0.24, 0.24, 0.19]], undefined, { extra: 'hood' }),
      fit('gown', 'f', 0.66, [[0.48, 0.11, 0.21], [0.045, 0.28, 0.34], [0.48, 0.36, 0.075], [0.26, 0.09, 0.34], [0.58, 0.54, 0.48], [0.035, 0.035, 0.045]], undefined, { extra: 'hood' }),
    ],
    hats: [
      turban(0.3, [[0.025, 0.065, 0.34], [0.84, 0.82, 0.76], [0.045, 0.045, 0.055], [0.74, 0.54, 0.14]]),
      hat('fez', 0.07, { sex: 'm', tints: [[0.45, 0.012, 0.012]], rise: 0.11, wide: 1.02 }),
      veil(0.75, [[0.5, 0.14, 0.2], [0.08, 0.25, 0.3], [0.75, 0.72, 0.64], [0.3, 0.16, 0.06], [0.02, 0.02, 0.026]]),
    ],
    acts: 'carpet tavla herd', where: { herd: ['ourika', 'tichka'] }, board: 'tavla', cafe: true, scarf: 0, bags: 0.45, business: 0, stools: false,
  },
  // Cape Town is every colour: Bo-Kaap's scarves and fezzes, surfers at Muizenberg
  za: {
    cast: cast('m12 m04 fbf1 fp02 f06 m17 m05 m01 f04 f08', 'fbf1 m12', 'cm2 cm cf2'),
    outfits: [fit('dress', 'f', 0.14, BRIGHT)],
    hats: [
      hat('fez', 0.42, { sex: 'm', tints: [[0.45, 0.012, 0.012], [0.02, 0.02, 0.025]], rise: 0.11, wide: 1.02, seg: 'bokaap' }),
      veil(0.5, [...SILK, ...PALE], { seg: 'bokaap' }),
      cap(0.16), sunhat(0.1),
    ],
    acts: 'surf', where: { surf: ['muizenberg', 'campsbay'] }, scarf: 0, business: 0.04, bags: 0.7, cafe: true,
  },

  /* ---- the Middle East ---- */
  // the Gulf: white kandura and ghutra, black abaya, South Asian workers, saris near the creek
  ae: {
    cast: cast('m19 m21 f10 f06 m15 m17 mwood f11 fp02 mbiz', 'm17 mwood', 'cf2 cm', 'f01 f04 m01 f03'), tone: 0.45, tones: { f11: 0.95, fp02: 0.95 },
    outfits: [
      fit('tunic', 'm', 0.55, PALE, undefined, { only: ['m15', 'mwood'] }),
      fit('gown', 'm', 0.7, [[0.92, 0.91, 0.87]], undefined, { only: ['m17'], hat: { prop: 'ghutra', tints: [[0.9, 0.89, 0.85]], rise: 0.108, wide: 1.12 } }),
      fit('sari', 'f', 0.85, SILK, SILK, { only: ['f11', 'fp02'] }),
      fit('gown', 'f', 1, BLACK, undefined, { own: true }),
    ],
    hats: [],
    // Gulf souks are rows of shops and counters, not goods laid out on the ground
    acts: 'falcon', where: { falcon: ['desert'] }, mats: false, cafe: true, scarf: 0, bags: 0.4, business: 0.25, stools: false,
  },
  jo: {
    cast: cast('m19 m21 m15 m17 f10 f06', 'm17 m15', 'cf2 cm', 'f01 f04 m01 m09'), tone: 0.45,
    outfits: [
      fit('gown', 'm', 0.92, [[0.84, 0.82, 0.75], [0.24, 0.24, 0.26], [0.09, 0.09, 0.11], [0.38, 0.28, 0.16]]),
      fit('gown', 'f', 1, BLACK),
      fit('gown', 'f', 1, BLACK, undefined, { own: true }),
    ],
    hats: [
      hat('shemagh', 0.85, { sex: 'm', tints: [[0.78, 0.56, 0.52]], tints2: [[0.36, 0.006, 0.006]], rise: 0.108, wide: 1.1 }),
    ],
    acts: 'chai herd', not: 'field', cafe: false, scarf: 0, bags: 0, business: 0, stools: false,
  },
  'tr-cappadocia': {
    cast: cast('m05 m06 m17 m15 f06 f07 f09 mgard', 'mgard f06', 'cm cf2', 'f01 f04 m09 f03'), tone: 0.15,
    outfits: [fit(['shirt', 'salwar'], 'f', 0.7, [[0.3, 0.08, 0.06], [0.08, 0.1, 0.18], [0.35, 0.25, 0.14], [0.5, 0.45, 0.4]], [[0.12, 0.03, 0.08], [0.03, 0.06, 0.1], [0.14, 0.09, 0.04], [0.02, 0.09, 0.06]])],
    hats: [veil(0.6, [[0.6, 0.12, 0.1], [0.7, 0.6, 0.35], [0.12, 0.28, 0.3], [0.75, 0.72, 0.66], [0.35, 0.07, 0.25]]), cap(0.4, { sex: 'm' })],
    acts: 'carpet tavla', board: 'tavla', cafe: true, scarf: 0.12, bags: 0.4, business: 0.05,
  },
  'tr-istanbul': {
    cast: cast('m05 m06 m17 m15 m01 f06 f07 f09 f14', 'mgard m15', 'cm cf2', 'f01 f04 m09 f03'), tone: 0.1,
    outfits: [fit('tunic', 'f', 0.22, DARK)],
    hats: [veil(0.42, [...PALE, ...DARK, [0.25, 0.3, 0.45]]), cap(0.1, { sex: 'm' })],
    acts: 'tavla', board: 'tavla', cafe: true, scarf: 0.18, bags: 0.6, business: 0.2, rail: true,
  },

  /* ---- South Asia ---- */
  'in-agra': {
    cast: cast('m15 m17 mwood f08 f09 fp02 f06', 'mwood m15 fp02', 'cf2 cm', 'f01 f04 m01 f03'), tone: 0.9,
    outfits: [
      fit('sari', 'f', 0.68, SILK, SILK), fit(['tunic'], 'f', 0.28, SILK),
      fit('tunic', 'm', 0.4, PALE), fit(['shirt', 'sarong'], 'm', 0.22, PALE, WHITE),
    ],
    hats: [
      turban(0.28, [...WHITE, [0.85, 0.35, 0.02], [0.7, 0.05, 0.05]]),
      veil(0.35, SILK),
    ],
    extras: [{ prop: 'scarf', share: 0.14, tints: [[0.22, 0.17, 0.12], [0.12, 0.12, 0.14], [0.3, 0.05, 0.04]] }],
    acts: 'chai', load: 'headpot', scarf: 0, bags: 0.2, business: 0.03, stools: false,
  },
  'in-jaipur': {
    cast: cast('m15 m17 mwood f08 f09 fp02 f06', 'mwood m15 fp02', 'cf2 cm', 'f01 f04 m01 f03'), tone: 0.85,
    outfits: [
      fit('lehenga', 'f', 0.45, SILK, SILK), fit('sari', 'f', 0.45, SILK, SILK),
      fit('tunic', 'm', 0.55, PALE),
    ],
    hats: [
      turban(0.66, [[0.95, 0.05, 0.02], [1.1, 0.36, 0.01], [0.95, 0.07, 0.35], [1.1, 0.75, 0.02], [0.06, 0.42, 0.16]], { rise: 0.112, wide: 1.12 }),
      veil(0.62, SILK),
    ],
    acts: 'chai', load: 'headpot', scarf: 0, bags: 0.2, business: 0.02, stools: false,
  },
  'in-kerala': {
    cast: cast('m15 m17 mwood f08 f09 fp02 f06 fbf1', 'mwood m15 fp02', 'cf2 cm', 'f01 f04 m01 f03'), tone: 1.15,
    outfits: [
      fit('mundu', 'm', 0.62, [[0.62, 0.4, 0.04]], WHITE),
      fit('sari', 'f', 0.55, [[0.6, 0.38, 0.035]], WHITE), fit('sari', 'f', 0.2, SILK, SILK), fit('tunic', 'f', 0.18, SILK),
    ],
    hats: [], kids: { a: WHITE, b: NAVY, share: 0.6 },
    acts: 'chai', load: 'headpot', scarf: 0, bags: 0.25, business: 0.03, stools: false,
  },
  np: {
    cast: cast('m10 m17 mwood m15 f11 f03 f08', 'f11 mwood', 'cf2 cm'), tone: 0.6,
    outfits: [
      fit(['tunic', 'vest'], 'm', 0.5, [[0.55, 0.52, 0.45], [0.4, 0.4, 0.4], [0.7, 0.68, 0.62]], undefined, { b2: [[0.02, 0.02, 0.03], [0.07, 0.05, 0.04], [0.06, 0.07, 0.09]] }),
      fit('sari', 'f', 0.38, [[0.55, 0.008, 0.008]], [[0.6, 0.01, 0.01], [0.45, 0.01, 0.05]]), fit('tunic', 'f', 0.34, SILK),
    ],
    hats: [hat('dhaka', 0.62, { sex: 'm', tints: [[0.28, 0.01, 0.02], [0.04, 0.05, 0.16], [0.02, 0.02, 0.02]], tints2: [[0.8, 0.45, 0.4], [0.85, 0.8, 0.65]], rise: 0.108, wide: 1.02 })],
    extras: [{ prop: 'scarf', share: 0.2, tints: [[0.4, 0.02, 0.02], [0.3, 0.2, 0.1], [0.15, 0.15, 0.17]] }],
    acts: 'chai', gui: true, scarf: 0.2, bags: 0.2, business: 0.02, stools: false, beanie: 0.12,
  },

  /* ---- East and South-East Asia ---- */
  'cn-greatwall': { cast: EAS, tone: 0.1, outfits: [fit('tunic', null, 0.14, [[0.018, 0.035, 0.11], [0.015, 0.02, 0.05]])], hats: [cap(0.3), beanie(0.14)], scarf: 0.2 },
  'cn-guilin': { cast: EAS, tone: 0.2, outfits: [fit('shirt', null, 0.16, [[0.03, 0.07, 0.18], [0.05, 0.06, 0.08]])], hats: [hat('widehat', 0.38)], cape: [[0.62, 0.45, 0.18], [0.5, 0.36, 0.14]], scarf: 0.05 },
  'cn-shanghai': { cast: EAS, tone: 0.03, outfits: [fit('tunic', 'f', 0.14, [...DARK, [0.4, 0.32, 0.2]]), fit('pyjama', 'f', 0.22, [[0.62, 0.4, 0.44]], [[0.5, 0.2, 0.3], [0.7, 0.55, 0.55]], { seg: 'lilong' }), fit('pyjama', 'm', 0.12, [[0.34, 0.44, 0.62]], [[0.12, 0.18, 0.34]], { seg: 'lilong' })], hats: [], scarf: 0.18, business: 0.25 },
  'kr-seoul': {
    cast: EAS, tone: 0,
    outfits: [
      fit('chima', 'f', 0.45, [[0.9, 0.9, 0.86], ...SILK], SILK, { seg: 'sejong' }), fit('chima', 'f', 0.5, [[0.9, 0.9, 0.86], ...SILK], SILK, { seg: 'bukchon' }), fit('chima', 'f', 0.06, SILK),
      fit(['tunic', 'vest'], 'm', 0.2, SILK, PALE, { b2: DARK, seg: 'bukchon' }),
      fit('tunic', 'f', 0.2, [...DARK, [0.45, 0.34, 0.2], [0.55, 0.5, 0.42]]), fit('tunic', 'm', 0.18, DARK),
    ],
    hats: [], scarf: 0.2, business: 0.25,
  },
  // Andaman coast: sarongs, palm-leaf hats on the rubber tappers, the headscarves of the Muslim fishing villages
  'th-krabi': {
    cast: cast('f03 f11 f12 fsport fbf3 m09 m10 mbiz f06', 'fbf3 f11 m10'), tone: 0.45,
    outfits: [fit('sarong', 'f', 0.38, BRIGHT, DARK), fit(['shirt', 'sarong'], 'm', 0.16, PALE, [[0.05, 0.12, 0.25], [0.2, 0.03, 0.03], [0.04, 0.14, 0.09]])],
    hats: [veil(0.3, [...SILK, ...PALE, ...DARK]), hat('widehat', 0.16, { wide: 0.86 })], scarf: 0, business: 0, bags: 0.5,
  },
  'th-bangkok': {
    cast: cast('f03 f11 f12 fsport fbf3 m09 m10 mbiz', 'fbf3 f11 m10'), tone: 0.32,
    outfits: [fit('suit', null, 0.16, WHITE, [[0.012, 0.012, 0.02], [0.015, 0.02, 0.06]])],
    hats: [cap(0.06)], scarf: 0, business: 0.14, mask: 0.08,
  },
  id: {
    cast: cast('f03 f11 f12 fsport fbf3 m09 m10 mbiz', 'fbf3 f11 m10'), tone: 0.5,
    outfits: [
      fit('kebaya', 'f', 0.68, [[0.9, 0.88, 0.8], [0.92, 0.9, 0.84], [0.9, 0.6, 0.66], [0.95, 0.75, 0.18]], [[0.22, 0.065, 0.015], [0.34, 0.12, 0.015], [0.02, 0.045, 0.15], [0.36, 0.02, 0.03]]),
      fit(['shirt', 'sarong'], 'm', 0.68, [[0.88, 0.86, 0.8]], [[0.2, 0.06, 0.015], [0.03, 0.03, 0.035], [0.02, 0.05, 0.16], [0.6, 0.4, 0.05]]),
    ],
    hats: [hat('headwrap', 0.66, { sex: 'm', tints: [...WHITE, [0.2, 0.06, 0.02]], rise: 0.095, wide: 1.04 }), hat('nonla', 0.08, { sex: 'f' })],
    extras: [{ prop: 'tiare', sex: 'f', share: 0.18, reach: 40 }], scarf: 0, business: 0, bags: 0.25,
  },
  // Chinese, Malay and Indian Singapore
  sg: {
    cast: cast('f03 f11 f12 fsport fbf3 m09 m10 mbiz f06 m17 m15 f09', 'fbf3 f11 m10'), tone: 0.25, tones: { f09: 1.05 },
    outfits: [fit('sari', 'f', 0.7, SILK, SILK, { only: ['f09'] })], hats: [veil(0.15, PALE)], scarf: 0, business: 0.3, bags: 0.6,
  },

  /* ---- Oceania ---- */
  'au-sydney': {
    cast: cast('f01 f04 f07 f08 f03 f12 fbiz m01 m04 m05 m06 m09 mbiz', 'fchef mdeliv f09', 'cf cm', 'f04 m05 m09'),
    // the lifesavers' red and yellow at Bondi
    outfits: [fit('suit', null, 0.16, [[1.2, 0.85, 0.01]], [[0.75, 0.012, 0.012]], { seg: 'bondi' })],
    hats: [hat('cap', 0.12, { tints: [[1.1, 0.05, 0.02], [1.2, 0.85, 0.01]], rise: 0.088, wide: 1.03, seg: 'bondi' }), sunhat(0.22), cap(0.12)],
    acts: 'surf', where: { surf: ['bondi'] }, cafe: true, scarf: 0, business: 0.2, bags: 0.6,
  },
  // the Red Centre: stock hats and drill shirts; Anangu families near the rock
  'au-uluru': {
    cast: cast('m05 m06 mgard m01 f07 f09 f04 m04 fp02', 'mgard f09', 'cf cm', 'f01 f04 m01 m09'), tones: { m04: 1.5, fp02: 1.4 },
    outfits: [fit('shirt', null, 0.55, [[0.3, 0.22, 0.11], [0.11, 0.17, 0.28], [0.38, 0.13, 0.055], [0.18, 0.21, 0.09]])],
    hats: [hat('felthat', 0.6, { tints: FELT, rise: 0.102, wide: 1.08 }), cap(0.1)],
    not: 'field', cafe: false, scarf: 0, business: 0, bags: 0,
  },
  nz: {
    cast: cast('f04 f07 f09 f01 m01 m05 m03 m10 f11 mgard', 'f09 mdeliv', 'cf cm', 'f04 m05 m09'), tones: { m10: 0.6, f11: 0.6 },
    outfits: [fit('vest', null, 0.3, BLACK, [[0.55, 0.45, 0.29], [0.025, 0.05, 0.11], [0.07, 0.07, 0.075]]), fit('check', 'm', 0.16, [[0.4, 0.04, 0.02], [0.05, 0.1, 0.2]], BLACK)],
    hats: [cap(0.14), straw(0.06), beanie(0.14)],
    acts: 'herd', where: { herd: ['canterbury'] }, cafe: true, scarf: 0.08, bags: 0, business: 0,
  },
  // Polynesia: flowered pareu, flower crowns, shell-white shirts, the ukulele
  pf: {
    // only those in light clothes: a pareu is worn with bare arms
    cast: cast('m09 m10 m06 m01 f03 f12 fp02 f08', 'f12 m10 fp02', 'cm'), tone: 0.75,
    outfits: [
      fit('pareo', 'f', 0.72, [[0.7, 0.012, 0.03], [0.008, 0.07, 0.48], [0.0, 0.26, 0.32], [0.85, 0.28, 0.008], [0.32, 0.008, 0.24], [0.04, 0.27, 0.05]], [[0.92, 0.9, 0.84], [0.95, 0.78, 0.18]]),
      fit(['shirt', 'lavalava'], 'm', 0.34, [[0.9, 0.88, 0.82], [0.05, 0.05, 0.06], [0.75, 0.7, 0.55]], undefined, { a2: [[0.6, 0.02, 0.02], [0.01, 0.1, 0.4], [0.02, 0.24, 0.1]], b2: [[0.9, 0.88, 0.8], [0.95, 0.75, 0.15]] }),
      fit('aloha', 'm', 0.45, [[0.6, 0.02, 0.02], [0.01, 0.1, 0.4], [0.88, 0.86, 0.8], [0.02, 0.24, 0.1]], [[0.9, 0.88, 0.8], [0.4, 0.05, 0.03], [0.02, 0.06, 0.2]]),
    ],
    hats: [hat('crown', 0.34, { sex: 'f', tints: [[1, 1, 1]], rise: 0.1, wide: 1.06 }), hat('crown', 0.1, { sex: 'm', tints: [[1, 1, 1]], rise: 0.1, wide: 1.06 }), straw(0.14)],
    extras: [{ prop: 'tiare', sex: 'f', share: 0.4, reach: 40 }, { prop: 'lei', share: 0.3, reach: 60 }],
    acts: 'music', lute: 'ukulele', cafe: false, scarf: 0, business: 0, bags: 0.15,
  },

  /* ---- the Americas ---- */
  cu: {
    cast: cast('m12 m06 m05 m17 m01 m09 f08 f09 fp02 fbf1', 'fbf1 m12 f09', 'cm cm2', 'f01 f04 m01 m09'),
    outfits: [
      fit('shirt', 'm', 0.44, [[0.88, 0.87, 0.82], [0.68, 0.8, 0.86], [0.86, 0.8, 0.62]]),
      fit('dress', 'f', 0.34, BRIGHT), fit('frock', 'f', 0.2, BRIGHT, WHITE),
    ],
    hats: [hat('headwrap', 0.28, { sex: 'f', tints: [...BRIGHT, ...WHITE], rise: 0.105, wide: 1.08 }), straw(0.28, { sex: 'm' }), cap(0.08)],
    kids: { a: WHITE, b: SCHOOL_RED, share: 0.7 },
    acts: 'music domino', board: 'domino', cafe: true, scarf: 0, business: 0, bags: 0.4,
  },
  // Guanajuato in the Days of the Dead: embroidered blouses, rebozos, marigold crowns, sombreros
  mx: {
    cast: cast('m17 m06 m10 m09 f08 f09 f11 fp02', 'f09 mdeliv f11', 'cm'), tone: 0.45,
    outfits: [
      fit(['shirt', 'pollera'], 'f', 0.4, [[0.9, 0.88, 0.82]], [[0.6, 0.015, 0.03], [0.03, 0.14, 0.4], [0.02, 0.02, 0.025], [0.5, 0.03, 0.22], [0.02, 0.24, 0.16]]),
      fit('rebozo', 'f', 0.3, [[0.05, 0.07, 0.16], [0.35, 0.03, 0.06], [0.2, 0.13, 0.08], [0.012, 0.012, 0.016]], [[0.6, 0.55, 0.45], [0.1, 0.12, 0.2], [0.02, 0.02, 0.025]]),
      fit('shirt', 'm', 0.24, WHITE),
      fit('ruana', 'm', 0.16, [[0.02, 0.02, 0.025]], [[0.04, 0.04, 0.045]]),
    ],
    hats: [hat('sombrero', 0.24, { sex: 'm', tints: [...DARK, [0.5, 0.05, 0.03]], rise: 0.11, wide: 1.02 }), hat('marigolds', 0.42, { sex: 'f', tints: [[1, 1, 1]], rise: 0.1, wide: 1.07 }), cap(0.06, { sex: 'm' })],
    acts: 'music', cafe: true, scarf: 0.1, business: 0, bags: 0.4,
  },
  br: {
    cast: cast('m12 m06 m01 m17 m09 f07 f08 f09 fp02 fbf1 f12', 'fbf1 m12 f09', 'cm cm2', 'f01 f04 m05 m09'), tone: 0.25,
    outfits: [fit('shirt', 'm', 0.13, [[0.86, 0.58, 0.012]]), fit('shirt', 'f', 0.05, [[0.86, 0.58, 0.012]]), fit('dress', 'f', 0.3, BRIGHT)],
    hats: [cap(0.22), sunhat(0.08)],
    acts: 'drum surf', where: { surf: ['copacabana'], drum: ['copacabana', 'lapa'] }, cafe: true, scarf: 0, business: 0.02, bags: 0.35,
  },
  // the Andes: polleras and lliclla shawls, tall white hats, monteras, chullos and red ponchos
  pe: {
    cast: cast('m09 m10 m17 f11 f08 f09 fp02', 'f11 f09 fp02', 'cm', 'f01 f04 m01 f03'), tone: 0.8,
    outfits: [
      fit(['pollera', 'lliclla'], 'f', 0.82, [[0.75, 0.06, 0.2], [0.02, 0.26, 0.3], [0.85, 0.3, 0.02], [0.6, 0.015, 0.02]], [[0.018, 0.018, 0.025], [0.34, 0.01, 0.015], [0.025, 0.03, 0.11], [0.22, 0.015, 0.13]]),
      fit('ruana', 'm', 0.55, [[0.55, 0.012, 0.012], [0.42, 0.03, 0.01]], [[0.03, 0.012, 0.012], [0.6, 0.08, 0.14], [0.04, 0.1, 0.16]]),
    ],
    hats: [
      hat('montera', 0.24, { sex: 'f', tints: [[0.55, 0.015, 0.015], [0.02, 0.02, 0.025]], rise: 0.09, wide: 1.0 }),
      hat('tallhat', 0.3, { sex: 'f', tints: [[0.82, 0.8, 0.72]], rise: 0.108, wide: 1.0 }),
      hat('bowler', 0.22, { sex: 'f', tints: [[0.09, 0.05, 0.03], [0.02, 0.02, 0.022]], rise: 0.1 }),
      hat('chullo', 0.55, { sex: 'm', tints: [[0.55, 0.02, 0.02], [0.25, 0.05, 0.2]], tints2: [[0.8, 0.72, 0.55], [0.05, 0.15, 0.2]], rise: 0.118, wide: 1.07 }),
      straw(0.15, { sex: 'm', tints: FELT }),
    ],
    extras: [{ prop: 'manta', sex: 'f', share: 0.3, tints: [[0.55, 0.02, 0.02], [0.05, 0.2, 0.28]], tints2: [[0.8, 0.5, 0.05], [0.8, 0.75, 0.6]] }],
    kids: { a: [[0.6, 0.02, 0.02]], b: NAVY, share: 0.6 },
    acts: 'loom', cafe: false, scarf: 0, business: 0, bags: 0, stools: false,
  },
  ca: {
    cast: cast('f04 f07 f09 f14 f03 m01 m05 m06 m09 m04 mbiz', 'f09 mdeliv', 'cf cm', 'f04 m05 m12'),
    outfits: [fit('check', 'm', 0.32, [[0.55, 0.015, 0.012], [0.06, 0.18, 0.12]], BLACK), fit('vest', null, 0.2, BLACK, [[0.55, 0.012, 0.012], [0.02, 0.06, 0.14]])],
    hats: [beanie(0.34), cap(0.16)], cafe: true, scarf: 0.12, bags: 0.2, business: 0.03,
  },
  // the Patagonian estancia: boina, neckerchief, bombachas, wool poncho
  ar: {
    cast: cast('m06 m01 m05 mgard m03 f07 f08 f09 f14', 'mgard f09', 'cm cf', 'f04 m05 m09'),
    outfits: [
      fit(['shirt', 'salwar'], 'm', 0.45, PALE, [[0.05, 0.05, 0.055], [0.13, 0.1, 0.055], [0.02, 0.025, 0.05]]),
      fit('ruana', 'm', 0.2, [[0.2, 0.095, 0.045], [0.34, 0.045, 0.025], [0.17, 0.17, 0.18]], [[0.7, 0.62, 0.45], [0.05, 0.03, 0.02]]),
      fit('ruana', 'f', 0.14, [[0.3, 0.2, 0.12], [0.2, 0.2, 0.22]], [[0.7, 0.62, 0.45]]),
    ],
    hats: [beret(0.55), beanie(0.14)],
    extras: [{ prop: 'scarf', sex: 'm', share: 0.4, tints: [[0.5, 0.015, 0.012], [0.8, 0.78, 0.72], [0.02, 0.02, 0.025]] }],
    acts: 'asado', not: 'grill', cafe: false, scarf: 0.2, bags: 0, business: 0,
  },
  'us-newyork': {
    cast: cast('f01 f07 f08 f09 f03 fbf1 fbiz m01 m06 m12 m09 mbiz m04 m17', 'mdeliv m17 f09', 'cm cm2 cf', 'f04 m05 m09'),
    outfits: [fit('tunic', null, 0.22, [...DARK, [0.45, 0.33, 0.18], [0.2, 0.2, 0.22]])],
    hats: [beanie(0.16), cap(0.1)], acts: 'music', cafe: true, scarf: 0.22, beanie: 0, business: 0.2, bags: 0.8,
  },

  /* ---- Europe ---- */
  'gb-london': {
    cast: cast('f01 f07 f08 f09 f03 fbf1 fbiz f06 m01 m05 m06 m12 m09 mbiz m17', 'fchef mdeliv f09', 'cf cm cm2', 'f04 m05 m09'),
    outfits: [fit('tunic', 'f', 0.16, [...DARK, [0.45, 0.33, 0.18]]), fit('tunic', 'm', 0.1, DARK)],
    hats: [cap(0.14)], acts: 'music', cafe: true, scarf: 0.08, business: 0.25, bags: 0.8,
  },
  'gb-highlands': { cast: EUROPE_NORTH, outfits: [fit('vest', null, 0.14, BLACK, DARK)], hats: [beanie(0.34), straw(0.12, { tints: FELT })], scarf: 0.2, bags: 0 },
  nl: { cast: cast('f01 f04 f07 f09 f14 fbiz m01 m03 m05 m06 m12', 'f09 mdeliv', 'cf cm', 'f04 m09 f03'), outfits: [], hats: [beanie(0.08)], scarf: 0.35, bags: 0.6 },
  no: { cast: EUROPE_NORTH, outfits: [fit('shirt', null, 0.2, [[0.4, 0.025, 0.02], [0.03, 0.06, 0.16], [0.6, 0.55, 0.45]])], hats: [beanie(0.38)], scarf: 0.14, bags: 0.2 },
  ch: { cast: EUROPE_NORTH, outfits: [fit('apron', 'f', 0.16, BLACK, [[0.015, 0.03, 0.1], [0.3, 0.015, 0.015]])], hats: [beanie(0.08), straw(0.14, { tints: FELT })], scarf: 0.08, bags: 0.2 },
  cz: {
    cast: cast('f01 f04 f07 f09 f14 fbiz m01 m03 m05 m06 mbiz', 'fchef f09', 'cf cm', 'f04 m05 m09 f03'),
    outfits: [fit('tunic', 'f', 0.2, [...DARK, [0.45, 0.33, 0.18]]), fit('tunic', 'm', 0.14, DARK)],
    hats: [beanie(0.08), cap(0.06)], acts: 'paint music', cafe: true, scarf: 0.3, bags: 0.6, rail: true,
  },
  'it-amalfi': {
    cast: EUROPE_SOUTH, tone: 0.12,
    outfits: [fit('dress', 'f', 0.32, [[0.85, 0.82, 0.72], [0.85, 0.6, 0.12], [0.25, 0.48, 0.72], [0.72, 0.22, 0.14]]), fit('check', 'm', 0.24, [[0.8, 0.85, 0.9]], [[0.05, 0.13, 0.4]]), fit('apron', 'f', 0.75, WHITE, [[0.6, 0.42, 0.04], [0.75, 0.7, 0.55]], { only: ['f09'] })],
    hats: [straw(0.22), sunhat(0.1, { sex: 'f' })], acts: 'paint', cafe: true, scarf: 0, bags: 0.5, business: 0.05,
  },
  'it-toscana': {
    cast: EUROPE_SOUTH, tone: 0.1,
    outfits: [fit('shirt', 'm', 0.3, PALE), fit('frock', 'f', 0.3, [[0.55, 0.12, 0.08], [0.1, 0.2, 0.4], [0.3, 0.35, 0.15]], [[0.85, 0.8, 0.65]]), fit('apron', null, 0.16, PALE, [[0.2, 0.012, 0.03], [0.05, 0.11, 0.05]])],
    hats: [straw(0.28), sunhat(0.1, { sex: 'f' })], acts: 'paint', cafe: true, scarf: 0, bags: 0.4, business: 0,
  },
  'gr-santorini': {
    cast: EUROPE_SOUTH, tone: 0.14,
    outfits: [fit('dress', 'f', 0.45, [[0.92, 0.91, 0.87], [0.92, 0.91, 0.87], [0.01, 0.09, 0.5]]), fit('shirt', 'm', 0.3, PALE)],
    hats: [hat('cap', 0.7, { tints: BLACK, rise: 0.088, wide: 1.06, only: ['m03', 'm05', 'mgard'] }), sunhat(0.3, { sex: 'f', tints: PALE, wide: 1.2 }), straw(0.1, { sex: 'm' })],
    acts: 'paint chess', board: 'tavla', hoe: false, cafe: true, scarf: 0, bags: 0.5, business: 0,
  },
  'fr-provence': {
    cast: EUROPE_SOUTH, tone: 0.06,
    outfits: [fit('stripes', null, 0.3, [[0.88, 0.87, 0.82]], [[0.012, 0.03, 0.13]]), fit('frock', 'f', 0.3, [[0.55, 0.3, 0.55], [0.8, 0.6, 0.2], [0.2, 0.35, 0.55]], WHITE), fit('apron', 'f', 0.14, PALE, [[0.55, 0.47, 0.32]])],
    hats: [beret(0.65, { only: ['m03', 'm05', 'mgard'] }), straw(0.3), sunhat(0.08, { sex: 'f' })],
    acts: 'petanque paint', where: { petanque: ['village', 'valensole'] }, hoe: false, cafe: true, scarf: 0, bags: 0.6, business: 0,
  },
  'pt-lisboa': {
    cast: cast('f07 f08 f09 f14 fp02 fbf1 m01 m05 m06 m12 m17 mgard', 'mgard f09', 'cm cf cm2', 'f01 f04 m09 f03'), tone: 0.1,
    outfits: [fit('shirt', 'm', 0.24, WHITE), fit('check', 'm', 0.18, [[0.4, 0.05, 0.03], [0.08, 0.14, 0.3]], [[0.02, 0.02, 0.03]]), fit('frock', 'f', 0.28, BRIGHT, WHITE), fit('shawl', 'f', 0.14, BLACK)],
    hats: [straw(0.14), cap(0.08, { sex: 'm' })], acts: 'music', cafe: true, scarf: 0.04, bags: 0.6, business: 0.15,
  },
  hr: {
    cast: cast('f07 f08 f09 f14 m01 m03 m05 m06 mgard fbiz', 'mgard f09', 'cm cf', 'f01 f04 m09'), tone: 0.12,
    outfits: [
      // the old women of the stone villages sit in black; striped shirts down on the quay
      fit(['shirt', 'skirt'], 'f', 0.85, BLACK, BLACK, { only: ['f09'] }),
      fit('dress', 'f', 0.25, WHITE), fit('stripes', 'm', 0.34, WHITE, [[0.012, 0.05, 0.22]]), fit('shirt', 'm', 0.22, NAVY),
    ],
    hats: [veil(0.75, BLACK, { only: ['f09'] }), straw(0.2), sunhat(0.08, { sex: 'f' })],
    acts: 'chess', cafe: true, scarf: 0, bags: 0.4, business: 0,
  },
  es: {
    cast: cast('f01 f07 f08 f09 f14 fbf1 m01 m05 m06 m12 m17', 'mgard f09', 'cf cm cm2', 'f04 m09 f03'), tone: 0.1,
    outfits: [fit('stripes', null, 0.14, WHITE, [[0.02, 0.06, 0.3], [0.4, 0.02, 0.03]]), fit('dress', 'f', 0.24, BRIGHT)],
    hats: [cap(0.16)], acts: 'dance surf music', where: { dance: ['gotic', 'arc'], surf: ['barceloneta'] }, cafe: true, scarf: 0.05, bags: 0.6, business: 0.06,
  },
};
