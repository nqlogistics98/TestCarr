// Who is out on the roads of each destination, what they wear and what they do. The pack's own
// `people: { density, dress, activities }` (per place, or per route segment) is read first, so a new
// destination needs no code here as long as it uses everyday Vietnamese words; people-looks.js then
// says exactly how each country's people look.
import { LOOKS, DEPTH } from './people-looks.js';

/* ================================ who lives where =============================== */
const REGION = {
  sea: 'vn th id my kh la mm ph sg', eas: 'cn kr jp tw mn hk', sas: 'in np lk bt pk bd',
  mea: 'ae jo sa om ir tr eg ma tn qa lb il uz kz kg tj', afr: 'ke tz za na bw zw et rw mg gh sn', lat: 'pe bo mx br ar cl co cu ec gt',
};
const regionOf = (cc) => Object.keys(REGION).find((r) => REGION[r].split(' ').includes(cc)) || 'west';

const WEST = ['f01', 'f04', 'f07', 'f09', 'm01', 'm05'];
const CASTS = {
  asia: { locals: ['f03', 'f11', 'f12', 'fsport', 'fbf3', 'm09', 'm10', 'mbiz'], vendors: ['fbf3', 'f11', 'm10'], children: [], tourists: ['f01', 'f04', 'm01', 'm05'] },
  sas: { locals: ['m15', 'm17', 'mwood', 'f06', 'f11', 'f03', 'mbm7'], vendors: ['mwood', 'm15'], children: ['cf2', 'cm2'], tourists: ['f04', 'm01', 'm05'] },
  mea: { locals: ['m15', 'm17', 'mwood', 'f06', 'f07', 'f09', 'm18'], vendors: ['mwood', 'm15'], children: ['cf2', 'cm'], tourists: ['f01', 'f04', 'm01', 'm05'] },
  gulf: { locals: ['m19', 'm21', 'f10', 'f06', 'm17', 'mbiz'], vendors: ['m17', 'mwood'], children: ['cf2'], tourists: ['f01', 'f04', 'm01', 'mbiz'] },
  afr: { locals: ['m04', 'm12', 'm18', 'fbf1', 'fp02', 'mgard'], vendors: ['fbf1', 'm18'], children: ['cm2'], tourists: ['f01', 'f04', 'm01', 'm05'] },
  lat: { locals: ['f03', 'f08', 'f09', 'f11', 'm06', 'm12', 'm17', 'mdeliv', 'mbm7'], vendors: ['f09', 'mdeliv'], children: ['cm'], tourists: ['f01', 'f04', 'm01', 'm05'] },
  west: { locals: ['f01', 'f04', 'f07', 'f08', 'f09', 'f14', 'fbiz', 'm01', 'm03', 'm04', 'm05', 'm06', 'm12', 'mbiz'], vendors: ['fchef', 'mdeliv', 'f09'], children: ['cf', 'cm'], tourists: ['f04', 'm05', 'm12'] },
};
// how much darker than the textures skin should be for local people
const SKIN = { vn: 0.12, th: 0.22, id: 0.3, my: 0.25, kh: 0.3, la: 0.2, mm: 0.3, ph: 0.25, sg: 0.1, in: 0.35, lk: 0.55, np: 0.25, pk: 0.2, bd: 0.4, eg: 0.2, ma: 0.15, pe: 0.3, bo: 0.3, mx: 0.2, br: 0.2 };

const BRIGHT = [[1.6, 0.25, 0.2], [0.2, 0.5, 1.4], [1.5, 1.1, 0.15], [0.25, 0.9, 0.4], [1.5, 0.45, 0.8], [0.6, 0.3, 1.1], [1.6, 0.65, 0.1], [0.15, 0.85, 0.85]];
const AODAI = [[0.85, 0.04, 0.06], [0.95, 0.75, 0.8], [1, 0.95, 0.9], [0.1, 0.25, 0.65], [0.95, 0.7, 0.1], [0.1, 0.45, 0.35]];
const SILK = [[0.75, 0.05, 0.08], [0.9, 0.35, 0.03], [0.05, 0.3, 0.5], [0.45, 0.04, 0.3], [0.04, 0.4, 0.22], [0.9, 0.6, 0.05], [0.8, 0.12, 0.3]];
const CLOTH = [[0.25, 0.12, 0.07], [0.06, 0.08, 0.2], [0.3, 0.06, 0.05], [0.07, 0.16, 0.12], [0.35, 0.24, 0.1], [0.05, 0.05, 0.06]];
const INDIGO = [[0.012, 0.016, 0.045], [0.02, 0.025, 0.07], [0.008, 0.008, 0.02]];
const PALE = [[0.85, 0.83, 0.77], [0.9, 0.9, 0.88], [0.7, 0.62, 0.46], [0.5, 0.56, 0.62]];
const SAFFRON = [[0.8, 0.23, 0.01]], WHITE = [[0.88, 0.87, 0.82]], BLACK = [[0.015, 0.015, 0.018]], RED = [[0.5, 0.015, 0.012]];
const STRAW = [[1, 1, 1]];

/* ================================== the profile ================================= */
const ACTS = {
  sell: /bán|hàng rong|chợ|pojangmacha|quà|mua |xe hoa quả|đẩy xe/, pole: /gánh/, eat: /cà phê|ăn |uống|kopi|satay|trà chai|bánh |sữa đậu/,
  field: /gặt|làm ruộng|trồng|hái|cấy|đập lúa|phơi (thóc|ngô|cà)|làm vườn|cạo mủ|chăn|cắt (cỏ|oải)|tỉa|cào muối/, mend: /vá lưới|kéo lưới|phơi lưới|sửa lưới|xe sợi|nhuộm|đan |khảm|nước mắm|gốm|thêu|dệt/,
  grill: /nướng|satay|xiên/, fish: /câu cá/, kite: /thả diều/, photo: /chụp|ngắm|du khách|selfie/, chess: /cờ/,
  taichi: /thái cực|khiêu vũ|thể dục|yoga/, monks: /khất thực/, headload: /đội /, stroll: /dạo|leo |phượt|đi bộ|trekking/,
  offer: /canang|thắp nhang|thắp nến|đặt lễ|cầu nguyện|hành lễ/,
};
// garments that hide the legs, so the trousers under them can stay dark
const LONG = new Set('sarong skirt chima aodai tunic robe sari gown pareo lavalava shuka pollera kebaya mundu lehenga dress frock'.split(' '));
const CHILD_HATS = new Set('cap sunhat beanie felthat fez chullo'.split(' '));
const BUSY = 'chess chai music drum paint petanque loom carpet dance surf'.split(' ');
// scenes that need a pose of their own
const POSES = { music: ['strum'], drum: ['drum'], paint: ['paint'], surf: ['surf'], herd: ['staff', 'staffwalk'], falcon: ['falcon'], dance: ['dance'], loom: ['weave'], carpet: ['weave'], headload: ['headload'], asado: ['crouch'], petanque: ['crouch'], pole: ['carry'], monks: ['offer'], offer: ['offer'], kite: ['kite'], taichi: ['taichi'], fish: ['fish'] };

export function profileFor(def) {
  if (def.peopleProfile) return def.peopleProfile;
  const cc = def.id.slice(0, 2), region = regionOf(cc), look = LOOKS[def.id] || LOOKS[cc] || {};
  const specs = [def.people, ...(def.route?.segments || []).map((s) => s.people)].filter(Boolean);
  const dress = specs.flatMap((p) => p.dress || []).join(' | ').toLowerCase();
  const doing = specs.flatMap((p) => p.activities || []).join(' | ').toLowerCase();
  const has = (re) => re.test(dress);
  // what people do, from a list of activities and the country's own habits
  const actsOf = (words) => {
    const out = Object.fromEntries(Object.entries(ACTS).map(([k, re]) => [k, re.test(words)]));
    for (const k of (look.acts || '').split(' ')) if (k) out[k] = true;
    for (const k of (look.not || '').split(' ')) if (k) out[k] = false;
    if (look.board) out.chess = true; // a table game of the place
    if (look.load) out.headload = true;
    return out;
  };
  const acts = actsOf(doing); // everything done anywhere on the route: what the cast must be able to do
  const group = ['sea', 'eas'].includes(region) ? 'asia' : region === 'mea' && ['ae', 'sa', 'om', 'qa', 'jo'].includes(cc) ? 'gulf' : region;
  const cast = look.cast || CASTS[group];
  const cool = look.cool ?? (def.season === 'winter' || (has(/áo ấm|áo phao(?! cam)|áo bông|áo len|áo dạ|khoác dạ|len|áo gió|parka/) && !has(/nóng|quần short/)));
  const hot = !cool && (def.season === 'summer' || has(/thun|quần short|nóng|hè|mát/) || ['sea', 'sas', 'afr'].includes(region));

  // whole outfits: { wear, sex, share, a: top colours, b: bottom colours, hat }
  let outfits = [];
  const out = (wear, sex, share, a, b = a, more = {}) => outfits.push({ wear, sex, share, a, b, ...more });
  // headgear: { prop, share, sex, tints, rise, wide, when }
  let hats = [];
  const hat = (prop, share, more = {}) => hats.push({ prop, share, tints: STRAW, rise: 0.105, wide: 1.05, ...more });
  if (look.outfits) outfits = look.outfits;
  else {
    if (has(/áo dài/)) out('aodai', 'f', 0.45, AODAI, [...WHITE, ...BLACK]);
    if (has(/h.mông|chàm/)) out('dyed', null, 0.55, INDIGO, INDIGO, { wrap: [...INDIGO, ...RED] });
    if (has(/dao đỏ|khăn đỏ/)) out('tunic', 'f', 0.2, INDIGO, BLACK, { wrap: RED });
    if (has(/sa ?ri|saree/)) out('sari', 'f', 0.6, SILK, SILK);
    if (has(/kurta|salwar|kameez/)) out('tunic', null, 0.3, SILK);
    if (has(/sarong|váy quấn/)) out('sarong', null, 0.35, BRIGHT, CLOTH);
    if (has(/váy/) && !outfits.some((o) => o.sex === 'f')) out('skirt', 'f', 0.25, PALE, CLOTH);
  }
  if (look.hats) hats = look.hats;
  else {
    if (has(/nón lá/)) hat('nonla', cc === 'vn' ? 0.45 : 0.25);
    if (has(/nón rộng|đấu lạp|nón tre|đan tre/)) hat('widehat', 0.4);
    // motorbike riders keep their smooth helmets on at the stalls (the ribbed one is for cyclists)
    if (has(/mũ bảo hiểm/)) hat('motohelmet', 0.15, { tints: [[0.6, 0.6, 0.65], [0.05, 0.05, 0.06], [0.5, 0.05, 0.05], [0.9, 0.55, 0.65]], rise: 0.115, wide: 1.2 });
    if (has(/turban|khăn safa/)) hat('turban', 0.4, { sex: 'm', tints: SILK, rise: 0.1, wide: 1.05 });
    if (has(/khăn vấn|khăn đội/)) hat('headwrap', 0.25, { tints: CLOTH, rise: 0.095, wide: 1.04 });
    if (has(/mũ len|mũ lông/)) hat('beanie', 0.4, { tints: BRIGHT.concat(CLOTH), rise: 0.128, wide: 1.08 });
    if (has(/mũ lưỡi trai/)) hat('cap', 0.3, { tints: CLOTH.concat(BRIGHT), rise: 0.088, wide: 1.03 });
    if (has(/mũ rộng vành|mũ cói|mũ rơm|sun ?hat/)) hat('sunhat', 0.35, { tints: CLOTH.concat(PALE), rise: 0.1, wide: 1.1 });
  }

  const wear = [...new Set([...outfits.flatMap((o) => o.wear), ...(look.kids ? ['suit'] : [])])];
  const rainCape = ['sea', 'eas'].includes(region);
  if (rainCape) wear.push('poncho');
  if (acts.monks && !wear.includes('robe')) wear.push('robe');
  const motions = ['stool', 'mend'];
  if (acts.field || acts.sell || acts.offer) motions.push('garden', 'crouch');
  for (const [k, list] of Object.entries(POSES)) if (acts[k]) motions.push(...list.filter((m) => !motions.includes(m)));
  if (look.staff && !motions.includes('staffwalk')) motions.push('staff', 'staffwalk');

  const tourists = look.tourists ?? (has(/du khách|khách du lịch|ba lô/) ? 0.22 : 0.07);
  const ids = [...new Set([...cast.locals, ...cast.vendors, ...cast.children, ...cast.tourists, ...(acts.monks ? ['mbm7'] : [])])];
  // on each stretch, what its own list says (or the destination's); some habits only in named places
  const segActs = (seg) => {
    const words = (seg.people?.activities || def.people?.activities || []).join(' | ').toLowerCase();
    const out = words ? actsOf(words) : { ...acts };
    // only what the cast has been taught: a pose learnt for another stretch stays usable
    for (const k of Object.keys(out)) if (!acts[k]) out[k] = false;
    for (const [k, ids_] of Object.entries(look.where || {})) if (!ids_.includes(seg.id)) out[k] = false;
    return out;
  };
  const profile = {
    key: `${ids.join()}|${wear.join()}|${motions.join()}`,
    region, group, cast: ids, ...{ motions, wear }, people: cast, acts, segActs, outfits, hats,
    extras: look.extras || [], kids: look.kids, staff: look.staff || 0, crowd: look.crowd || {},
    cool, hot, tourists, rainCape, cape: look.cape || BRIGHT, gui: look.gui ?? has(/gùi/),
    tone: look.tone ?? SKIN[cc] ?? 0, tones: look.tones || {},
    mask: look.mask ?? (has(/khẩu trang/) ? 0.4 : 0),
    business: look.business ?? (has(/công sở|vest/) ? 0.2 : 0.04),
    scarf: look.scarf ?? (cool ? 0.3 : 0),
    beanie: look.beanie ?? (cool && !['sea', 'sas', 'mea', 'afr'].includes(region) ? 0.2 : 0),
    bags: look.bags ?? 1,
    stools: look.stools ?? (region === 'sea' || cc === 'cn'),
    cafe: look.cafe ?? (region === 'west' || ['kr', 'jp', 'sg', 'tr', 'lb', 'il', 'mx', 'ar', 'br'].includes(cc)),
    board: look.board || (cc === 'cn' ? 'chessboard' : 'chesstable'),
    // goods laid on a mat on the ground, or a market table
    mats: look.mats ?? (['sea', 'sas', 'mea', 'afr'].includes(region) || ['cn', 'pe', 'mx'].includes(cc)),
    hoe: look.hoe ?? true,
    // a winter that calls for wool: the desert and tropical winters do not
    chilly: look.chilly ?? (def.season === 'winter' && !['sas', 'mea', 'afr'].includes(region)),
    lute: look.lute || 'guitar', load: look.load, rail: !!look.rail,
  };
  def.peopleProfile = profile;
  return profile;
}

/* ================================= the composer ================================= */
export function PlaceStretch(Stretch, { along, across, towards, CHUNK }) {
  return class extends Stretch {
    constructor(people, chunk, rnd, route, profile, s0, k) {
      super(people, chunk, rnd, `place:${route.def.id}`, s0, k);
      Object.assign(this, { route, profile });
      const seg = this.seg = route.segmentAt(s0 + CHUNK / 2);
      this.acts = profile.segActs(seg);
      this.half = route.half;
      this.pave = seg.pavement || 0;
      this.bridge = !!seg.bridge;
      this.town = this.pave >= 1.2 && !this.bridge;
      const spec = seg.people || route.def.people || {};
      this.density = profile.crowd[seg.id] ?? spec.density ?? 0.4;
      const wx = people.wx;
      this.cold = wx.snow > 0.1 || wx.cover > 0.3 || profile.chilly;
    }

    /* ----- ground that can be stood on ----- */
    walkable(s, d) {
      const a = Math.abs(d), y = this.ground.y(s, d), road = this.route.roadY(s);
      if (this.bridge) return a <= this.half + this.pave + 0.15;
      if (y < this.route.level + 0.18 || Math.abs(y - road) > (this.town ? 0.6 : 2.2)) return false;
      return a < this.half + this.pave + 0.4 || Math.abs(this.ground.y(s, d + 0.5) - this.ground.y(s, d - 0.5)) < 0.3;
    }
    // a spot keeps its whole footprint off the road, and no one stands about on the edge of it
    room(points) { return super.room(points) && points.every(([s, d, r]) => this.walkable(s, d) && Math.abs(d) >= this.half + 0.1 + r * 0.8); }
    person(s, d, yaw, clip, o) {
      const edge = this.half + 0.45; // the kerb stands up to 0.4 m in from the road's edge
      if (Math.abs(d) < edge && /^(idle|talk2?|listen|look|wait|phone)$/.test(clip)) d = (Math.sign(d) || 1) * edge;
      return super.person(s, d, yaw, clip, o);
    }

    /* ----- who ----- */
    avatar(tags = ['casual']) {
      const all = this.people.kit.avatars, cast = this.profile.people;
      const of = (ids) => all.filter((a) => ids.includes(a.id));
      let list;
      if (tags.length === 1 && tags[0] === 'child') list = of(cast.children);
      else if (tags.includes('chef') || tags.includes('vendor')) list = of(cast.vendors);
      else if (!tags.includes('local') && (tags.includes('tourist') || this.rnd() < this.profile.tourists)) list = of(cast.tourists);
      else {
        list = of(cast.locals).filter((a) => a.id !== 'mbm7' || this.rnd() < 0.3);
        // suits only where offices are; those who can pass for everyday dress stay in
        const business = list.filter((a) => a.tags.includes('business'));
        if (business.length && this.rnd() < this.profile.business) list = business;
        else list = list.filter((a) => !a.tags.includes('business') || a.tags.includes('casual'));
      }
      const warm = list.filter((a) => a.tags.includes('warm')), light = list.filter((a) => !a.tags.includes('warm'));
      if ((this.cold || this.profile.cool) && warm.length) list = warm;
      else if (this.profile.hot && light.length && this.rnd() < 0.7) list = light;
      return this.pick(list.length ? list : of(cast.locals));
    }

    /* ----- what they wear ----- */
    dress(a, o, clip, child) {
      const p = this.profile, { avatar } = a, seg = this.seg.id;
      const tourist = p.people.tourists.includes(avatar.id) && !p.people.locals.includes(avatar.id);
      const covered = avatar.tags.includes('covered') || avatar.tags.includes('thobe'), chef = avatar.tags.includes('chef');
      if (!tourist) a.skin = Math.min(2, Math.max(0, (p.tones[avatar.id] ?? p.tone) - (DEPTH[avatar.id] || 0)));
      const fits = (x) => (!x.sex || x.sex === avatar.sex) && (!x.seg || x.seg === seg) && (!x.only || x.only.includes(avatar.id));
      let outfit = null;
      if (child) { if (p.kids && this.rnd() < p.kids.share) outfit = { wear: 'suit', a: p.kids.a, b: p.kids.b }; }
      else if (!tourist && !chef) {
        if (o.outfit) outfit = o.outfit;
        else {
          let roll = this.rnd();
          for (const item of p.outfits) {
            if (!fits(item) || !!item.own !== covered) continue;
            if ((roll -= item.share) < 0) { outfit = item; break; }
          }
        }
      }
      const plain = avatar.tags.includes('business') || covered || chef;
      const tone = () => { const v = 0.55 + this.rnd() * 0.6, c = () => v * (0.75 + this.rnd() * 0.5); return [c(), c(), c()]; };
      let top = plain ? [1, 1, 1] : tone(), bottom = plain ? [1, 1, 1] : tone();
      if (avatar.tags.includes('kurta')) bottom = top; // one long shirt: one colour all the way down
      const wears = outfit ? [].concat(outfit.wear) : [];
      let dyeTop, dyeBottom;
      if (outfit) {
        dyeTop = this.pick(outfit.a); dyeBottom = this.pick(outfit.b);
        if (wears.some((w) => LONG.has(w))) bottom = [0.22, 0.2, 0.2]; // the trousers under a skirt stay out of sight
        if (covered) top = bottom = dyeTop; // the headscarf goes with the abaya
        if (outfit.under) [top, bottom] = outfit.under; // sleeves and legs that show beneath it
      }
      this.skin(a, avatar.lods, { body: true, tint: top, tint2: bottom });
      wears.forEach((w, i) => {
        // a second garment may have colours of its own
        if (avatar.wears[w]) this.skin(a, avatar.wears[w], { tint: i && outfit.a2 ? this.pick(outfit.a2) : dyeTop, tint2: i && outfit.b2 ? this.pick(outfit.b2) : dyeBottom, reach: 215 });
      });
      if (outfit?.extra && this.rnd() < 0.7) this.prop(a, outfit.extra, { tint: dyeTop, reach: 90 });

      if (a.brolly && p.rainCape && avatar.wears.poncho && this.rnd() < 0.55) {
        a.poncho = true;
        this.skin(a, avatar.wears.poncho, { when: 'brolly', tint: this.pick(p.cape) });
      } else if (a.brolly) this.prop(a, 'umbrella', { when: 'brolly', tint: this.pick([[0.02, 0.02, 0.03], [0.03, 0.05, 0.18], ...SILK]), reach: 130 });

      const head = (h, tint) => this.headgear(a, h, tint);
      let bare = !covered;
      if (o.wear) { head(o.wear, this.pick(o.wear.tints)); bare = false; }
      else if (outfit?.wrap) { if (this.rnd() < 0.8) head({ prop: 'headwrap', rise: 0.095, wide: 1.04 }, this.pick(outfit.wrap)); }
      else if (outfit?.hat) { head(outfit.hat, this.pick(outfit.hat.tints)); bare = false; } // worn with that dress only
      else if (!chef) {
        let roll = this.rnd(), worn = false;
        for (const h of p.hats) {
          if (tourist || !fits(h) || (covered && !h.own) || (child && !CHILD_HATS.has(h.prop))) continue;
          if (h.prop === 'veil' && avatar.headBox[1] > 0.12) continue; // thick curls would come through it
          if ((roll -= h.share) < 0) { head(h, this.pick(h.tints)); worn = true; bare = false; break; }
        }
        if (!worn && tourist && this.rnd() < 0.45) head({ prop: this.rnd() < 0.5 ? 'cap' : 'sunhat', when: 'bare', rise: 0.095, wide: 1.07 }, this.pick(PALE.concat(CLOTH)));
        else if (!worn && bare && !outfit && !child && this.rnd() < (this.cold ? 0.4 : p.beanie)) head({ prop: 'beanie', rise: 0.128, wide: 1.08 }, this.pick(CLOTH));
      }
      if (!child && !tourist) {
        for (const x of p.extras) {
          if (!fits(x) || this.rnd() >= x.share || (x.prop === 'tiare' && !bare)) continue;
          this.prop(a, x.prop, { tint: x.tints ? this.pick(x.tints) : undefined, tint2: x.tints2 ? this.pick(x.tints2) : undefined, reach: x.reach || 90, fit: x.prop === 'tiare' ? this.hatFit(avatar, 0.105, 1.05) : undefined });
        }
      }
      if (!child && p.mask && !tourist && this.rnd() < p.mask) {
        const [topY, halfX, cz, depth] = avatar.headBox;
        this.prop(a, 'facemask', { tint: this.pick([[0.55, 0.7, 0.75], [0.1, 0.1, 0.12], [0.7, 0.4, 0.45], [0.75, 0.75, 0.72]]), reach: 35, fit: [halfX + 0.006, 0.11, depth + 0.006, topY - 0.172, cz] });
      }
      if (!child && !outfit && this.rnd() < (this.cold ? 0.4 : p.scarf)) this.prop(a, 'scarf', { tint: this.pick(CLOTH.concat(SILK)), reach: 40 });
      if (o.gui) this.prop(a, 'gui', { reach: 120 });
      else if (o.backpack || (tourist && this.rnd() < 0.6)) this.prop(a, 'backpack', { tint: this.pick(CLOTH), reach: 100 });
      else if (!child && o.bags !== false && !outfit) {
        const r = this.rnd() / Math.max(0.01, p.bags);
        if (r < 0.18) this.prop(a, 'satchel', { tint: this.pick(CLOTH), reach: 70, fit: [1, a.avatar.height / 1.78, 1, 0] });
        else if (r < 0.3 && this.town && (clip === 'walk' || clip === 'stroll')) this.prop(a, 'shopping', { tint: this.pick(BRIGHT), reach: 80 });
      }
    }

    // a hat or head cloth, sized to the head that wears it
    hatFit(avatar, rise, wide, name) {
      let [topY, halfX, cz, depth] = avatar.headBox;
      if (halfX > 0.12) [topY, halfX, depth] = [topY - 0.05, 0.108, Math.min(depth, 0.132)]; // a hat presses thick hair down
      return [halfX * wide + 0.008, rise, depth * wide * 0.95 + 0.012, topY - rise + (name === 'sunhat' ? 0.002 : 0.016), cz];
    }
    headgear(a, h, tint) {
      if (h.prop === 'none') return;
      const tint2 = h.tints2 ? this.pick(h.tints2) : tint;
      this.prop(a, h.prop, { when: h.when, tint, tint2, reach: h.reach || 48, fit: this.hatFit(a.avatar, h.rise ?? 0.105, h.wide ?? 1.1, h.prop) });
    }

    /* ----- scenes ----- */
    seated(s, d, yaw, clip, o = {}) {
      return this.person(s, d, yaw, clip, { brolly: false, bags: false, blob: 1, ...o });
    }

    // low stools round a low table on the pavement
    stools(side, d0, { cat = 'terrace', glow = 0.35 } = {}) {
      const spot = this.fit(this.at(), side * d0, (s, d) => [[s - 0.6, d, 0.35], [s, d, 0.4], [s + 0.6, d, 0.35]]);
      if (!spot) return;
      const [s, d] = spot, plastic = this.pick([[0.6, 0.02, 0.02], [0.02, 0.1, 0.5], [0.03, 0.35, 0.15]]);
      this.thing('lowtable', s, d, along(s, 1), { tint: plastic, cat, glow, reach: 90 });
      const n = 2 + Math.floor(this.rnd() * 2.4), rank = this.rnd() * 0.7;
      const seats = [[-0.55, 0], [0.55, 0], [0, 0.52], [0, -0.52]];
      for (let i = 0; i < n; i++) {
        const ps = s + seats[i][0], pd = d + seats[i][1], yaw = towards(ps, pd, s, d);
        this.thing('stool', ps, pd, yaw, { tint: plastic, cat, glow, rank, reach: 90 });
        this.seated(ps, pd, yaw, 'stool', { cat, rank, glow });
      }
    }

    // goods on a mat, the seller on a stool behind them, buyers in front
    matStall(side, d0, cat = 'trade') {
      const spot = this.fit(this.at(8), side * d0, (s, d) => [[s - 0.5, d, 0.45], [s + 0.5, d, 0.45], [s, d + side * 0.65, 0.3]]);
      if (!spot) return;
      const [s, d] = spot, yaw = across(s, -side), rank = this.rnd() * 0.6, glow = 0.35;
      this.thing('mat', s, d, yaw, { cat, rank, glow, reach: 100 });
      this.thing('basket', s + 0.95, d + side * 0.25, this.rnd() * 6, { cat, rank, glow, tint: this.pick([[0.6, 0.3, 0.02], [0.2, 0.4, 0.05], [0.5, 0.03, 0.02]]), reach: 70 });
      if (this.profile.stools) {
        this.thing('stool', s, d + side * 0.72, yaw, { tint: [0.5, 0.03, 0.02], cat, rank, glow, reach: 70 });
        this.seated(s, d + side * 0.72, yaw, 'stool', { avatar: this.avatar(['vendor']), cat, rank, glow });
      } else this.seated(s, d + side * 0.62, yaw, 'mend', { avatar: this.avatar(['vendor']), cat, rank, glow });
      const guests = Math.floor(this.rnd() * 2.3);
      for (let i = 0; i < guests; i++) {
        const gs = s - 0.35 + i * 0.75, gd = d - side * 0.82;
        if (!this.walkable(gs, gd) || Math.abs(gd) < this.half + 0.3) continue;
        this.claim([[gs, gd, 0.25]]);
        this.person(gs, gd, towards(gs, gd, s, d), i ? 'idle' : this.pick(['crouch', 'look', 'talk']), { cat: 'city', rank: rank + 0.05, glow, brolly: false });
      }
    }

    grill(side, d0) {
      const spot = this.fit(this.at(8), side * d0, (s, d) => [[s, d, 0.45], [s, d + side * 0.6, 0.3], [s + 0.8, d, 0.3]]);
      if (!spot) return;
      const [s, d] = spot, yaw = across(s, -side), rank = this.rnd() * 0.5;
      this.thing('grill', s, d, yaw, { cat: 'trade', rank, glow: 0.5, reach: 100 });
      if (this.profile.stools) {
        this.thing('stool', s, d + side * 0.62, yaw, { tint: [0.02, 0.1, 0.5], cat: 'trade', rank, glow: 0.5, reach: 70 });
        this.seated(s, d + side * 0.62, yaw, 'stool', { avatar: this.avatar(['vendor']), cat: 'trade', rank, glow: 0.6 });
      } else this.person(s, d + side * 0.55, yaw, 'idle', { avatar: this.avatar(['vendor']), cat: 'trade', rank, glow: 0.6, brolly: false, bags: false });
      if (this.rnd() < 0.7) this.seated(s + 0.85, d, towards(s + 0.85, d, s, d), 'idle', { cat: 'city', rank: rank + 0.05, glow: 0.5 });
    }

    // people at work in the fields beside the road
    fields(side) {
      const near = this.half + this.pave + 3, s = this.at(10), rank = this.rnd() * 0.6;
      const conical = this.profile.hats.find((h) => h.prop === 'nonla' || h.prop === 'widehat');
      // the local straw hat, or whatever they wear there; a sun hat where nothing is said
      const shade = conical || (this.profile.hats.length ? undefined : { prop: 'sunhat', tints: PALE, rise: 0.1, wide: 1.1 });
      const n = 2 + Math.floor(this.rnd() * 3 * (0.5 + this.density));
      const centre = near + this.rnd() * 7;
      for (let i = 0; i < n; i++) {
        const spot = this.fit(s + this.between(-6, 6), side * (centre + this.between(-2, 2.5)), (a, b) => [[a, b, 0.7]], 4);
        if (!spot) continue;
        const clip = this.pick(['garden', 'garden', 'garden', 'crouch', 'idle']);
        const a = this.person(spot[0], spot[1], this.rnd() * 6.3, clip, {
          cat: 'work', rank, brolly: false, bags: false, avatar: this.avatar(['local']), wear: shade,
        });
        if (a.clip === 'garden' && this.profile.hoe && this.rnd() < 0.6) this.prop(a, 'hoe', { reach: 90 });
        else if (this.rnd() < 0.35) this.thing('basket', spot[0] + 0.55, spot[1] + 0.2, 0, { cat: 'work', rank, tint: [0.25, 0.4, 0.05], reach: 70 });
      }
    }

    // two or three sitting over a net, a basket, a piece of cloth
    menders(side, d0) {
      const spot = this.fit(this.at(8), side * d0, (s, d) => [[s - 0.8, d, 0.5], [s, d, 0.6], [s + 0.8, d, 0.5]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.6, sea = /lưới/.test(JSON.stringify(this.route.def.people?.activities || []));
      this.thing(sea ? 'net' : 'basket', s, d, this.rnd() * 6, { cat: 'work', rank, tint: [0.3, 0.06, 0.25], reach: 90 });
      for (const off of this.rnd() < 0.5 ? [-0.85, 0.85] : [-0.85]) {
        this.seated(s + off, d + side * 0.15, towards(s + off, d, s, d), 'mend', { cat: 'work', rank, avatar: this.avatar(['local']) });
      }
    }

    kites(side, d0 = this.half + this.pave + this.between(2.5, 6)) {
      const spot = this.fit(this.at(10), side * d0, (s, d) => [[s, d, 0.8], [s + 1.2, d, 0.5]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.5;
      const flyer = this.person(s, d, across(s, side) + this.between(-0.4, 0.4), 'kite', { cat: 'seat', rank, brolly: false, bags: false });
      if (flyer.clip === 'kite') this.prop(flyer, 'kite', { tint: this.pick(BRIGHT) });
      this.person(s + 1.2, d, across(s, side), 'look', { cat: 'seat', rank: rank + 0.05, brolly: false });
    }

    // a morning group moving on the same count
    taichi(side) {
      const base = this.half + (this.pave >= 4 ? this.pave - 2.3 : this.pave + 1.6);
      const spot = this.fit(this.s0 + this.between(12, 60), side * base, (s, d) => [0, 1.7, 3.4, 5.1].flatMap((x) => [[s + x, d, 0.6], [s + x, d + side * 1.6, 0.6]]), 6);
      if (!spot) return;
      const [s, d] = spot, yaw = along(s, 1), rank = this.rnd() * 0.4;
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 2; j++) {
          const a = this.person(s + i * 1.7, d + side * j * 1.6, yaw, 'taichi', { cat: 'seat', rank, brolly: false, bags: false });
          a.phase = 0; a.rate = 1;
        }
      }
    }

    // a game at a table: Chinese chess on stools, chess, dominoes or backgammon on chairs
    board(side, d0) {
      const spot = this.fit(this.at(), side * d0, (s, d) => [[s - 0.7, d, 0.35], [s, d, 0.4], [s + 0.7, d, 0.35]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.6, type = this.profile.board, low = type === 'chessboard';
      let top = 0;
      for (const off of [-0.66, 0.66]) {
        const yaw = towards(s + off, d, s, d);
        if (low) {
          this.thing('stool', s + off, d, yaw, { tint: [0.1, 0.1, 0.12], cat: 'seat', rank, reach: 70 });
          this.seated(s + off, d, yaw, 'stool', { cat: 'seat', rank, glow: 0.3 });
        } else {
          const avatar = this.avatar(['local']);
          if (!avatar.anim.talksit) continue;
          this.seated(s + off, d, yaw, off < 0 ? 'talksit' : 'sittable', { avatar, cat: 'seat', rank, glow: 0.3 });
          this.thing('chair', s + off, d, yaw, { tint: [0.1, 0.07, 0.05], cat: 'seat', rank, fit: [1, avatar.anim.seat / 0.49, 1, 0], reach: 110 });
          top = Math.max(top, avatar.anim.table);
        }
      }
      const height = type === 'chessboard' ? 0.5 : type === 'domino' ? 0.64 : type === 'tavla' ? 0.57 : 0.57;
      this.thing(type, s, d, across(s, -side), { cat: 'seat', rank, glow: 0.3, reach: 90, fit: low || !top ? undefined : [1, (top - 0.02) / height, 1, 0] });
      if (this.walkable(s, d + side * 0.75)) this.person(s + 0.15, d + side * 0.75, towards(s, d + side * 0.75, s, d), 'look', { cat: 'seat', rank: rank + 0.05, brolly: false });
    }

    // one or two playing, a few stopped to listen
    band(side, d0) {
      const spot = this.fit(this.at(8), side * d0, (s, d) => [[s - 1.3, d, 0.4], [s, d, 0.45], [s + 0.8, d, 0.45], [s + 1.8, d, 0.4]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.5, yaw = across(s, -side);
      const n = this.rnd() < 0.55 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const a = this.person(s + i * 0.75, d + side * i * 0.1, yaw + i * 0.25, 'strum', { avatar: this.avatar(['local']), cat: 'seat', rank, glow: 0.45, brolly: false, bags: false });
        if (a.clip === 'strum') this.prop(a, this.profile.lute, { reach: 110 });
      }
      for (const off of [-1.25, 1.8]) if (this.rnd() < 0.75) this.person(s + off, d - side * 0.15, towards(s + off, d - side * 0.15, s + 0.3, d), this.pick(['look', 'idle', 'listen']), { cat: 'seat', rank: rank + 0.05, glow: 0.35, brolly: false });
    }

    drummers(side, d0) {
      const spot = this.fit(this.at(8), side * d0, (s, d) => [-0.2, 0.8, 1.8].map((x) => [s + x, d, 0.45]));
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.5, skin = this.pick([[0.9, 0.7, 0.02], [0.03, 0.3, 0.12], [0.04, 0.1, 0.45], [0.7, 0.05, 0.05]]);
      for (let i = 0; i < 3; i++) {
        const a = this.person(s + i * 0.82, d, across(s, -side) + this.between(-0.2, 0.2), 'drum', { avatar: this.avatar(['local']), cat: 'seat', rank, glow: 0.45, brolly: false, bags: false });
        if (a.clip !== 'drum') continue;
        a.phase = i * 0.02; a.rate = 1;
        this.prop(a, 'drum', { tint: skin, reach: 110 });
      }
    }

    // at the easel, facing away from the road towards the view
    painter(side, d0) {
      const spot = this.fit(this.at(8), side * d0, (s, d) => [[s, d, 0.45], [s, d + side * 0.65, 0.35]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.5;
      const a = this.person(s, d, across(s, side) - 0.25 * side, 'paint', { avatar: this.avatar(['local']), cat: 'seat', rank, brolly: false, bags: false });
      this.thing('easel', s - 0.08, d + side * 0.62, across(s, -side) - 0.25 * side, { cat: 'seat', rank, reach: 110 });
      if (this.rnd() < 0.5 && this.walkable(s + 0.9, d - side * 0.2)) this.person(s + 0.9, d - side * 0.2, towards(s + 0.9, d - side * 0.2, s, d + side * 0.6), 'look', { cat: 'seat', rank: a.rank + 0.05, brolly: false });
    }

    petanque(side, d0) {
      const spot = this.fit(this.at(10), side * d0, (s, d) => [[s, d, 0.7], [s - 1.6, d, 0.4], [s + 1.6, d, 0.4]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.5;
      this.thing('boules', s, d, this.rnd() * 6.3, { cat: 'seat', rank, reach: 60 });
      for (const [off, clip] of [[-1.5, 'idle'], [1.4, 'crouch'], [1.9, 'talk']]) {
        this.person(s + off, d + side * this.between(-0.2, 0.3), towards(s + off, d, s, d), clip, { avatar: this.avatar(['local']), cat: 'seat', rank, brolly: false, bags: false });
      }
    }

    // a woman at the backstrap loom, or a weaver before the upright carpet frame
    weaver(side, d0, kind) {
      const spot = this.fit(this.at(8), side * d0, (s, d) => [[s - 0.3, d, 0.45], [s + 0.6, d, 0.45], [s + 1.35, d, 0.35]]);
      if (!spot) return;
      const [s, d] = spot, yaw = along(s, 1), rank = this.rnd() * 0.5;
      const women = this.people.kit.avatars.filter((v) => v.sex === 'f' && this.profile.people.locals.includes(v.id));
      const avatar = women.length ? this.pick(women) : this.avatar(['local']);
      if (kind === 'loom') {
        this.thing('loom', s, d, yaw, { cat: 'work', rank, tint: [0.6, 0.02, 0.03], tint2: [0.85, 0.7, 0.45], reach: 90 });
        this.seated(s, d, yaw, 'weave', { avatar, cat: 'work', rank });
      } else {
        this.thing('carpet', s + 0.75, d, yaw + Math.PI / 2, { cat: 'work', rank, tint: [0.5, 0.02, 0.02], tint2: [0.75, 0.6, 0.36], reach: 130 });
        this.seated(s + 0.12, d, yaw, 'weave', { avatar, cat: 'work', rank });
      }
    }

    // the tea seller with his kettle and those drinking round it
    chai(side, d0) {
      const spot = this.fit(this.at(8), side * d0, (s, d) => [[s - 0.6, d, 0.45], [s, d, 0.55], [s + 0.6, d, 0.45], [s, d + side * 0.6, 0.3]]);
      if (!spot) return;
      const [s, d] = spot, yaw = across(s, -side), rank = this.rnd() * 0.6, glow = 0.45;
      this.thing('chaistall', s, d, yaw, { cat: 'trade', rank, glow, tint: this.pick([[0.04, 0.16, 0.3], [0.3, 0.06, 0.03], [0.05, 0.2, 0.12]]), reach: 120 });
      this.person(s, d + side * 0.6, yaw, this.pick(['idle', 'talk']), { avatar: this.avatar(['vendor']), cat: 'trade', rank, glow, brolly: false, bags: false });
      const n = 1 + Math.floor(this.rnd() * 3);
      for (let i = 0; i < n; i++) {
        const gs = s + (i - (n - 1) / 2) * 0.72, gd = d - side * 0.82;
        if (!this.walkable(gs, gd) || Math.abs(gd) < this.half + 0.3) continue;
        this.claim([[gs, gd, 0.25]]);
        this.person(gs, gd, towards(gs, gd, s, d), this.pick(['idle', 'talk', 'listen', 'look']), { cat: 'city', rank: rank + 0.05, glow, brolly: false });
      }
    }

    asado(side, d0) {
      const spot = this.fit(this.at(10), side * d0, (s, d) => [[s, d, 0.7], [s - 1.1, d, 0.4], [s + 1.1, d, 0.4]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.5;
      this.thing('asado', s, d, across(s, -side), { cat: 'seat', rank, glow: 0.6, reach: 110 });
      for (const [off, clip] of [[-1.05, 'crouch'], [1.0, 'talk'], [1.6, 'listen']]) {
        if (this.rnd() < 0.8) this.person(s + off, d + side * 0.2, towards(s + off, d, s, d), clip, { avatar: this.avatar(['local']), cat: 'seat', rank, glow: 0.45, brolly: false, bags: false });
      }
    }

    falconer(side, d0) {
      const spot = this.fit(this.at(10), side * d0, (s, d) => [[s, d, 0.6], [s + 1.3, d, 0.45]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.4;
      const men = this.people.kit.avatars.filter((v) => v.tags.includes('thobe'));
      const a = this.person(s, d, across(s, -side) + 0.4, 'falcon', { avatar: men.length ? this.pick(men) : this.avatar(['local']), cat: 'seat', rank, brolly: false, bags: false });
      if (a.clip === 'falcon') this.prop(a, 'falcon', { reach: 120 });
      this.person(s + 1.3, d, towards(s + 1.3, d, s, d), 'look', { cat: 'seat', rank: rank + 0.05, brolly: false });
    }

    // the sardana: a ring of dancers with joined hands
    ringdance(side, d0) {
      const spot = this.fit(this.at(12), side * d0, (s, d) => [[s, d, 1.5]], 6);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.4, n = 7;
      for (let i = 0; i < n; i++) {
        const angle = (i / n) * Math.PI * 2, ps = s + Math.cos(angle) * 1.15, pd = d + Math.sin(angle) * 1.15;
        const a = this.person(ps, pd, towards(ps, pd, s, d), 'dance', { avatar: this.avatar(['local']), cat: 'seat', rank, glow: 0.3, brolly: false, bags: false });
        a.phase = 0; a.rate = 1;
      }
    }

    // herders with their staffs out on the land
    herders(side, d0) {
      const spot = this.fit(this.at(10), side * d0, (s, d) => [[s, d, 0.5], [s + 1.1, d, 0.4]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.6;
      const men = this.people.kit.avatars.filter((v) => v.sex === 'm' && this.profile.people.locals.includes(v.id));
      for (let i = 0; i < (this.rnd() < 0.5 ? 2 : 1); i++) {
        const a = this.person(s + i * 1.1, d + side * i * 0.3, across(s, -side) + this.between(-0.9, 0.9), 'staff', { avatar: men.length ? this.pick(men) : this.avatar(['local']), cat: 'work', rank, brolly: false, bags: false });
        if (a.clip === 'staff') this.prop(a, 'staff', { reach: 160 });
      }
    }

    // surfers on their way down to the water
    surfers(lane) {
      const s = this.at(10), tint = () => this.pick([[0.95, 0.95, 0.9], [0.1, 0.5, 0.85], [1.1, 0.45, 0.05], [0.95, 0.8, 0.1], [0.1, 0.7, 0.55]]);
      const light = this.people.kit.avatars.filter((v) => v.tags.includes('summer') && v.sex && !v.tags.includes('child'));
      const n = this.rnd() < 0.4 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const a = this.mover(lane, s - lane.dir * i * 1.7, { gait: 'surf', avatar: light.length ? this.pick(light) : this.avatar(['local']), cat: 'seat', rank: this.rnd() * 0.5, brolly: false, bags: false });
        if (a.clip === 'surf') this.prop(a, 'surfboard', { tint: tint(), reach: 130 });
      }
    }

    // whoever fishes, paints or plays along the rail of a famous bridge
    rail() {
      const { half, pave } = this, acts = this.acts;
      for (const side of [-1, 1]) {
        const d = side * (half + pave - 0.35);
        if (acts.fish) {
          const n = 2 + Math.floor(this.rnd() * 4);
          let s = this.at(10);
          for (let i = 0; i < n; i++, s += this.between(1.6, 6)) {
            if (!this.room([[s, d, 0.4]])) continue;
            this.claim([[s, d, 0.45]]);
            const a = this.person(s, d, across(s, side) + this.between(-0.2, 0.2), 'fish', { avatar: this.avatar(['local']), cat: 'seat', rank: this.rnd() * 0.6, brolly: false, bags: false });
            if (a.clip === 'fish') this.prop(a, 'rod', {});
            if (this.rnd() < 0.4) this.thing('bucket', s + 0.55, d - side * 0.1, along(s, 1), { cat: 'seat', rank: a.rank, reach: 70 });
          }
        } else if (acts.music && this.rnd() < 0.5) this.band(side, half + pave - 0.55);
        else if (acts.paint && this.rnd() < 0.5) this.painter(side, half + pave - 1.0);
      }
    }

    // fishing off a quay wall that runs `d` metres to the right of the road's centre
    quayAnglers(d) {
      for (let i = 0; i < 2; i++) {
        const s = this.at(10), rank = this.rnd() * 0.5;
        if (this.rnd() < 0.3 || !this.occ.free(s, d, 0.3)) continue;
        this.claim([[s, d, 0.8]]);
        const a = this.person(s, d, across(s, 1) + this.between(-0.35, 0.35), 'fish', { avatar: this.avatar(['local']), cat: 'seat', rank, brolly: false, bags: false });
        if (a.clip === 'fish') this.prop(a, 'rod', {});
        this.thing('bucket', s + 0.7, d - 0.3, along(s, 1), { cat: 'seat', rank, reach: 80 });
      }
    }

    // someone fishing where the ground meets the water
    anglers() {
      const s = this.at(10), side = this.side();
      for (let d = this.half + this.pave + 1; d < 24; d += 0.4) {
        if (this.ground.y(s, side * (d + 0.5)) > this.route.level + 0.2) continue;
        if (this.ground.y(s, side * d) < this.route.level + 0.05 || !this.occ.free(s, side * d, 0.5)) return;
        this.claim([[s, side * d, 0.8]]);
        const rank = this.rnd();
        const a = this.person(s, side * d, across(s, side) + this.between(-0.35, 0.35), 'fish', { cat: 'work', rank, brolly: false, bags: false });
        if (a.clip === 'fish') this.prop(a, 'rod', {});
        this.thing('bucket', s + 0.75, side * (d - 0.2), along(s, 1), { cat: 'work', rank, reach: 80 });
        return;
      }
    }

    // monks on their morning round, one behind the other
    monks(lane) {
      const s = this.at(12), n = 3 + Math.floor(this.rnd() * 3), robe = { wear: 'robe', a: SAFFRON, b: [[0.6, 0.14, 0.01]] };
      const before = this.avatar;
      for (let i = 0; i < n; i++) {
        const monk = this.people.kit.avatars.find((v) => v.id === 'mbm7') || before.call(this);
        const a = this.mover(lane, s - lane.dir * i * 1.25, { gait: 'offer', avatar: monk, outfit: robe, cat: 'work', rank: 0.2, brolly: false, bags: false, wear: { prop: 'none', tints: [[1, 1, 1]] } });
        a.skin = Math.max(a.skin || 0, 0.25);
        this.prop(a, 'almsbowl', { reach: 70 });
      }
    }

    // walkers who carry their trade: shoulder pole, load on the head, upland basket
    bearers(lane, kind) {
      const s = this.at(10);
      const avatar = this.avatar(['vendor']);
      const nonla = this.profile.hats.find((h) => h.prop === 'nonla');
      const a = this.mover(lane, s, { gait: kind, avatar, cat: 'trade', rank: this.rnd() * 0.5, brolly: false, bags: false, wear: kind === 'carry' && nonla ? nonla : undefined });
      const load = this.profile.load === 'headpot' ? (this.rnd() < 0.6 ? 'headpot' : 'headbasket') : this.profile.load || 'headbasket';
      this.prop(a, kind === 'carry' ? 'ganh' : load, kind === 'carry' ? {} : { reach: 90, fit: this.headFit(a.avatar) });
      a.speed *= 0.85;
    }
    headFit(avatar) {
      const [topY, halfX, cz] = avatar.headBox;
      return [halfX + 0.02, 0.09, halfX + 0.02, topY - 0.095, cz];
    }
    hat(a, name, when, tint, rise, wide) { if (name !== 'none') super.hat(a, name, when, tint, rise, wide); }

    offerings(side, d0) {
      const spot = this.fit(this.at(), side * d0, (s, d) => [[s, d, 0.45]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd();
      this.seated(s, d, across(s, side), this.pick(['crouch', 'idle']), { cat: 'city', rank, glow: 0.3 });
    }

    /* ----- the composition of one 80 m stretch ----- */
    compose() {
      const { profile: p, half, pave, density: n } = this, acts = this.acts, k = this.k;
      const chance = (v) => this.rnd() < v * (0.45 + n);
      if (n <= 0) return;

      if (this.bridge) {
        if (p.rail && pave >= 1.8) this.rail();
        if (pave >= 1) for (const side of [-1, 1]) this.walkers(this.lane(`a${side}`, side * (half + pave * 0.55), side, 1.05, half + 0.25, half + pave + 0.1), 2.2 * n, { cat: 'city', pairs: 0.2 });
        return;
      }

      const sides = this.rnd() < 0.5 ? [-1, 1] : [1, -1];
      if (this.town) {
        const front = half + pave - 0.15;       // just before the house fronts
        const back = half + pave + 0.35;        // the gap between pavement and building line
        sides.forEach((side, i) => {
          if (acts.taichi && i === 0 && chance(0.3)) this.taichi(side);
          if (p.stools && (acts.eat || acts.sell) && chance(0.45)) this.stools(side, this.rnd() < 0.3 ? back : Math.max(front - 0.25, half + 1)); // never on the kerb
          // tea houses of North Africa and the Gulf are smaller and fewer than a European terrace
          if (p.cafe && acts.eat && chance(p.stools ? 0.2 : p.region === 'mea' ? 0.22 : 0.4)) this.terrace(side, front - 0.2, { tables: p.region === 'mea' ? 3 : 4 });
          if (acts.sell && chance(0.3)) {
            if (p.mats) this.matStall(side, pave >= 3 && this.rnd() < 0.6 ? front - 0.75 : back);
            else this.vendor(side, back, 'stall');
          }
          if (!p.stools && acts.sell && chance(0.15)) this.vendor(side, back, this.rnd() < 0.5 ? 'cart' : 'stall');
          if (acts.grill && chance(0.2)) this.grill(side, back);
          if (acts.chess && chance(0.2)) this.board(side, back);
          if (acts.music && i === 0 && chance(0.3)) this.band(side, back);
          if (acts.drum && i === 0 && chance(0.3)) this.drummers(side, back);
          if (acts.paint && chance(0.14)) this.painter(side, pave >= 3 ? half + pave - 1.0 : back);
          if (acts.petanque && i === 0 && chance(0.4)) this.petanque(side, back + 0.4);
          if (acts.loom && chance(0.2)) this.weaver(side, back, 'loom');
          if (acts.carpet && chance(0.18)) this.weaver(side, back, 'carpet');
          if (acts.chai && chance(0.25)) this.chai(side, back);
          if (acts.dance && i === 0 && pave >= 2.5 && chance(0.4)) this.ringdance(side, half + pave - 0.6);
          if (acts.mend && chance(0.18)) this.menders(side, back);
          if (acts.offer && chance(0.35)) this.offerings(side, back);
          if (acts.kite && i === 0 && pave >= 2.5 && chance(0.2)) this.kites(side, half + pave - 0.45);
          if (i === 0 && k % 4 === 1 && pave >= 3 && this.route.def.kind?.includes('city')) this.busStop(side, half + 0.95);
          if (chance(0.35)) this.chat(side, this.pick([front, half + pave * 0.5]), { cat: 'city', glow: 0.25, tags: ['casual'] });
          if (chance(0.3)) this.lone(side, this.pick([half + 0.65, front]), { cat: 'city', glow: 0.25, tags: ['casual'] });
          if (acts.photo && chance(0.15)) this.photographer(side, half + 0.7, 'city', side);
        });
        // a stretch with a quay says how far out its edge runs: a few rods along the wall
        if (acts.fish && this.seg.anglers) this.quayAnglers(this.seg.anglers);
        // where there is much to stop for, fewer are walking past: the crowd costs the same to draw
        const passing = 1 - 0.07 * Math.min(3, BUSY.filter((b) => acts[b]).length);
        for (const side of [-1, 1]) {
          const wide = pave >= 2.3;
          const a = this.lane(`a${side}`, side * (wide ? half + 0.8 : half + pave * 0.6), side, 1.15, half + 0.35, half + pave + 0.15);
          this.walkers(a, (wide ? 2.8 : 3.2) * n * 1.6 * passing, { glow: 0.34, pairs: wide ? 0.25 : 0.05, children: 0.06, gui: p.gui });
          let spare = a;
          if (wide) {
            spare = this.lane(`b${side}`, side * (half + pave - 0.55), -side, 1.02, half + 0.6, half + pave + 0.4);
            this.walkers(spare, 3.6 * n * passing, { glow: 0.42 });
          }
          if (acts.pole && chance(0.25)) this.bearers(a, 'carry');
          if (acts.headload && chance(0.3)) this.bearers(spare, 'headload');
          if (acts.surf && chance(0.3)) this.surfers(spare);
        }
      } else {
        // open road: a few on the verge, the life of the land a little way off
        sides.forEach((side, i) => {
          if (acts.field && chance(i ? 0.3 : 0.55)) this.fields(side);
          if (i) return;
          if (acts.sell && chance(0.22)) {
            if (p.mats) this.matStall(side, half + 2.1);
            else this.vendor(side, half + 2.3, 'stall', 'seat');
          }
          if (acts.grill && chance(0.14)) this.grill(side, half + 2.0);
          if (p.stools && acts.eat && chance(0.12)) this.stools(side, half + 2.4, { cat: 'seat' });
          if (acts.mend && chance(0.3)) this.menders(side, half + this.between(2.2, 5));
          if (acts.kite && chance(0.22)) this.kites(side);
          if (acts.taichi && chance(0.15)) this.taichi(side);
          if (acts.photo && chance(0.3)) this.photographer(side, half + this.between(1.4, 2.6), 'hike');
          if (acts.asado && chance(0.3)) this.asado(side, half + this.between(2.6, 4.5));
          if (acts.falcon && chance(0.35)) this.falconer(side, half + this.between(2.2, 3.4));
          if (acts.herd && chance(0.4)) this.herders(side, half + this.between(2.2, 6));
          if (acts.chai && chance(0.18)) this.chai(side, half + 2.6);
          if (acts.music && chance(0.1)) this.band(side, half + 2.4);
          if (acts.paint && chance(0.14)) this.painter(side, half + this.between(2.0, 3.4));
          if (acts.petanque && chance(0.2)) this.petanque(side, half + 2.6);
          if (acts.loom && chance(0.2)) this.weaver(side, half + 2.3, 'loom');
          if (acts.carpet && chance(0.14)) this.weaver(side, half + 2.3, 'carpet');
          if (chance(0.14)) this.chat(side, half + 2.0, { cat: 'hike', tags: ['casual'] });
        });
        if (acts.fish && chance(0.35)) this.anglers();
        for (const side of sides) {
          if (this.rnd() > 0.4 + n) continue;
          const lane = this.lane(`a${side}`, side * (half + 0.95), this.side(), 0.98, half + 0.35, half + 3);
          this.walkers(lane, (acts.stroll ? 2.2 : 1.4) * n, { cat: 'hike', pairs: 0.4, children: 0.06, gui: p.gui, backpack: acts.stroll ? 0.35 : 0 });
          if (acts.pole && chance(0.22)) this.bearers(lane, 'carry');
          if (acts.headload && chance(0.2)) this.bearers(lane, 'headload');
          if (acts.surf && chance(0.25)) this.surfers(lane);
        }
      }
      if (acts.monks && this.people.night < 0.3 && k % 6 === 2) {
        const side = this.side(), lane = this.lane(`m${side}`, side * (half + (this.town ? Math.min(1.5, pave * 0.6) : 1.1)), side, 0.8, half + 0.35, half + Math.max(pave, 2));
        this.monks(lane);
      }
    }

    walkers(lane, count, o = {}) {
      const n = Math.floor(count + this.rnd());
      for (let i = 0; i < n; i++) {
        const s = this.s0 + ((i + 0.15 + this.rnd() * 0.7) * CHUNK) / n;
        const gait = this.rnd() < 0.7 ? 'walk' : 'stroll';
        const look = { cat: o.cat || 'city', glow: o.glow, backpack: o.backpack && this.rnd() < o.backpack, gait, gui: o.gui && this.rnd() < 0.3 };
        const r = this.rnd(), rank = this.rnd(), pairs = o.pairs ?? 0.28;
        // some of the men walk with a staff
        if (this.profile.staff && this.rnd() < this.profile.staff * 0.6) {
          const a = this.mover(lane, s, { ...look, gait: 'staffwalk', offset: this.between(-0.15, 0.15), rank, brolly: false, avatar: this.avatar(['local']) });
          if (a.clip === 'staffwalk' && a.avatar.sex === 'm') this.prop(a, 'staff', { reach: 160 });
          continue;
        }
        if (r < pairs) {
          this.mover(lane, s, { ...look, offset: -0.31, rank });
          this.mover(lane, s + this.between(-0.15, 0.15), { ...look, offset: 0.31, rank });
        } else if (r < pairs + (o.children ?? 0.1) && this.profile.people.children.length) {
          this.mover(lane, s, { ...look, offset: -0.27, rank });
          this.mover(lane, s, { ...look, offset: 0.3, rank, avatar: this.avatar(['child']) });
        } else this.mover(lane, s, { ...look, offset: this.between(-0.15, 0.15), rank });
      }
    }
  };
}
