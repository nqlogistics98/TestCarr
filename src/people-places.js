// Who is out on the roads of each destination, what they wear and what they do. Everything is read
// from the pack's own `people: { density, dress, activities }` (per place, or per route segment),
// so a new destination needs no code here as long as it uses everyday Vietnamese words.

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
  sell: /bán|hàng rong|chợ|pojangmacha|quà|mua /, pole: /gánh/, eat: /cà phê|ăn |uống|kopi|satay|trà chai|bánh |sữa đậu/,
  field: /gặt|làm ruộng|trồng|hái|cấy|đập lúa|phơi|vườn|cạo mủ|chăn/, mend: /vá lưới|kéo lưới|nhuộm|đan |khảm|nước mắm|gốm|thêu|dệt/,
  grill: /nướng|satay|xiên/, fish: /câu cá/, kite: /thả diều/, photo: /chụp|ngắm|du khách|selfie/, chess: /cờ/,
  taichi: /thái cực|khiêu vũ|thể dục|yoga/, monks: /khất thực/, headload: /đội /, stroll: /dạo|leo |phượt|đi bộ|trekking/,
  offer: /canang|thắp nhang|đặt lễ|cầu nguyện|hành lễ/,
};

export function profileFor(def) {
  if (def.peopleProfile) return def.peopleProfile;
  const cc = def.id.slice(0, 2), region = regionOf(cc);
  const specs = [def.people, ...(def.route?.segments || []).map((s) => s.people)].filter(Boolean);
  const dress = specs.flatMap((p) => p.dress || []).join(' | ').toLowerCase();
  const doing = specs.flatMap((p) => p.activities || []).join(' | ').toLowerCase();
  const has = (re) => re.test(dress);
  const acts = Object.fromEntries(Object.entries(ACTS).map(([k, re]) => [k, re.test(doing)]));
  const group = ['sea', 'eas'].includes(region) ? 'asia' : region === 'mea' && ['ae', 'sa', 'om', 'qa', 'jo'].includes(cc) ? 'gulf' : region;
  const cast = CASTS[group];
  const cool = def.season === 'winter' || has(/áo ấm|áo phao mỏng|áo phao|áo bông|áo len|áo dạ|khoác dạ|len|áo gió|parka/) && !has(/nóng|quần short/);
  const hot = !cool && (def.season === 'summer' || has(/thun|quần short|nóng|hè|mát/) || ['sea', 'sas', 'afr'].includes(region));

  // whole outfits: { wear, sex, share, a: top colours, b: bottom colours, hat }
  const outfits = [];
  const out = (wear, sex, share, a, b = a, more = {}) => outfits.push({ wear, sex, share, a, b, ...more });
  if (has(/áo dài/)) out('aodai', 'f', 0.45, AODAI, [...WHITE, ...BLACK]);
  if (has(/h.mông|chàm/)) out('dyed', null, 0.55, INDIGO, INDIGO, { wrap: [...INDIGO, ...RED] });
  if (has(/dao đỏ|khăn đỏ/)) out('tunic', 'f', 0.2, INDIGO, BLACK, { wrap: RED });
  if (has(/sari|saree/)) out('sari', 'f', 0.6, SILK, SILK);
  if (has(/salwar|kameez/)) out('tunic', 'f', 0.25, SILK);
  if (has(/kurta/)) out('tunic', 'm', 0.45, PALE);
  if (has(/dhoti|lungi/)) out('sarong', 'm', 0.25, WHITE);
  if (has(/kebaya/)) out('sari', 'f', 0.55, WHITE, SILK);
  else if (has(/sarong|váy quấn/)) { out('sarong', 'f', 0.45, BRIGHT, CLOTH); out('sarong', 'm', region === 'sea' ? 0.2 : 0.1, BRIGHT, CLOTH); }
  if (has(/hanbok/)) { out('chima', 'f', 0.22, [...WHITE, ...SILK], SILK); out('tunic', 'm', 0.08, CLOTH, PALE); }
  if (has(/kimono|yukata/)) out('tunic', null, 0.2, CLOTH.concat(SILK), CLOTH);
  if (has(/shuka|maasai|masai/)) out('robe', 'm', 0.4, RED);
  if (has(/khanga|kanga|kitenge/)) out('sarong', 'f', 0.5, BRIGHT, BRIGHT);
  if (has(/pollera|váy xoè|váy xòe/)) out('skirt', 'f', 0.4, BRIGHT, SILK);
  if (has(/djellaba|jellaba|galabeya|áo chùng|thobe/)) out('tunic', 'm', 0.35, PALE.concat(CLOTH), PALE);
  if (has(/váy/) && !outfits.some((o) => o.sex === 'f')) out('skirt', 'f', 0.25, PALE, CLOTH);

  // headgear: { prop, share, sex, tints, rise, wide, when }
  const hats = [];
  const hat = (prop, share, more = {}) => hats.push({ prop, share, tints: STRAW, rise: 0.105, wide: 1.05, ...more });
  if (has(/nón lá/)) hat('nonla', cc === 'vn' ? 0.45 : 0.25);
  if (has(/nón rộng|đấu lạp|nón tre|đan tre/)) hat('widehat', 0.4);
  if (has(/mũ bảo hiểm/)) hat('helmet', 0.15, { tints: [[0.6, 0.6, 0.65], [0.05, 0.05, 0.06], [0.5, 0.05, 0.05], [0.9, 0.55, 0.65]], rise: 0.11, wide: 1.18 });
  if (has(/turban/)) hat('turban', 0.4, { sex: 'm', tints: SILK, rise: 0.1, wide: 1.05 });
  if (has(/udeng/)) hat('headwrap', 0.6, { sex: 'm', tints: WHITE.concat(CLOTH), rise: 0.095, wide: 1.04 });
  if (has(/khăn vấn|khăn đội/)) hat('headwrap', 0.25, { tints: CLOTH, rise: 0.095, wide: 1.04 });
  if (has(/mũ phớt|bowler/)) hat('bowler', 0.4, { sex: 'f', tints: CLOTH, rise: 0.1 });
  if (has(/mũ len|mũ lông/)) hat('beanie', 0.4, { tints: BRIGHT.concat(CLOTH), rise: 0.128, wide: 1.08 });
  if (has(/mũ lưỡi trai/)) hat('cap', 0.3, { tints: CLOTH.concat(BRIGHT), rise: 0.088, wide: 1.03 });
  if (has(/mũ rộng vành|mũ cói|sun ?hat/)) hat('sunhat', 0.35, { tints: CLOTH.concat(PALE), rise: 0.1, wide: 1.1 });

  const wear = [...new Set(outfits.map((o) => o.wear))];
  const rainCape = ['sea', 'eas'].includes(region);
  if (rainCape) wear.push('poncho');
  if (acts.monks && !wear.includes('robe')) wear.push('robe');
  const motions = ['stool', 'mend'];
  if (acts.field || acts.sell || acts.offer) motions.push('garden', 'crouch');
  if (acts.pole) motions.push('carry');
  if (acts.headload) motions.push('headload');
  if (acts.monks || acts.offer) motions.push('offer');
  if (acts.kite) motions.push('kite');
  if (acts.taichi) motions.push('taichi');
  if (acts.fish) motions.push('fish');

  const tourists = has(/du khách|khách du lịch|ba lô/) ? 0.22 : 0.07;
  const ids = [...new Set([...cast.locals, ...cast.vendors, ...cast.children, ...cast.tourists, ...(acts.monks ? ['mbm7'] : [])])];
  const profile = {
    key: `${ids.join()}|${wear.join()}|${motions.join()}`,
    region, group, cast: ids, ...{ motions, wear }, people: cast, acts, outfits, hats,
    cool, hot, tourists, rainCape, skin: SKIN[cc] || 0, mask: has(/khẩu trang/) ? 0.4 : 0, gui: has(/gùi/),
    business: has(/công sở|áo sơ mi|vest/) ? 0.2 : 0.04,
    stools: ['sea', 'sas'].includes(region) || cc === 'cn', cafe: region === 'west' || ['kr', 'jp', 'sg', 'tr', 'lb', 'il', 'mx', 'ar', 'br'].includes(cc),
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
      this.half = route.half;
      this.pave = seg.pavement || 0;
      this.bridge = !!seg.bridge;
      this.town = this.pave >= 1.2 && !this.bridge;
      const spec = seg.people || route.def.people || {};
      this.density = spec.density ?? 0.4;
      const wx = people.wx;
      this.cold = wx.snow > 0.1 || wx.cover > 0.3 || (profile.cool && route.def.season === 'winter');
    }

    /* ----- ground that can be stood on ----- */
    walkable(s, d) {
      const a = Math.abs(d), y = this.ground.y(s, d), road = this.route.roadY(s);
      if (this.bridge) return a <= this.half + this.pave + 0.15;
      if (y < this.route.level + 0.18 || Math.abs(y - road) > (this.town ? 0.6 : 2.2)) return false;
      return a < this.half + this.pave + 0.4 || Math.abs(this.ground.y(s, d + 0.5) - this.ground.y(s, d - 0.5)) < 0.3;
    }
    room(points) { return super.room(points) && points.every(([s, d]) => this.walkable(s, d)); }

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
        const business = list.filter((a) => a.tags.includes('business'));
        if (business.length && this.rnd() < this.profile.business) list = business;
        else list = list.filter((a) => !a.tags.includes('business'));
      }
      const warm = list.filter((a) => a.tags.includes('warm')), light = list.filter((a) => !a.tags.includes('warm'));
      if ((this.cold || this.profile.cool) && warm.length) list = warm;
      else if (this.profile.hot && light.length && this.rnd() < 0.7) list = light;
      return this.pick(list.length ? list : of(cast.locals));
    }

    /* ----- what they wear ----- */
    dress(a, o, clip, child) {
      const p = this.profile, { avatar } = a, female = avatar.sex === 'f';
      const tourist = p.people.tourists.includes(avatar.id) && !p.people.locals.includes(avatar.id);
      const own = avatar.tags.some((t) => t === 'covered' || t === 'thobe' || t === 'chef');
      if (!tourist) a.skin = avatar.tags.includes('kurta') || ['m17', 'mwood', 'm18', 'm04', 'm12', 'fbf1', 'fp02', 'cm2'].includes(avatar.id) ? 0 : p.skin;
      let outfit = null;
      if (!tourist && !child && !own) {
        if (o.outfit) outfit = o.outfit;
        else {
          let roll = this.rnd();
          for (const item of p.outfits) {
            if (item.sex && item.sex !== avatar.sex) continue;
            if ((roll -= item.share) < 0) { outfit = item; break; }
          }
        }
      }
      const plain = avatar.tags.includes('business') || own;
      const tone = () => { const v = 0.55 + this.rnd() * 0.6, c = () => v * (0.75 + this.rnd() * 0.5); return [c(), c(), c()]; };
      let top = plain ? [1, 1, 1] : tone(), bottom = plain ? [1, 1, 1] : tone();
      let dyeTop, dyeBottom;
      if (outfit) {
        dyeTop = this.pick(outfit.a); dyeBottom = this.pick(outfit.b);
        bottom = [0.35, 0.35, 0.35]; // the trousers under a skirt stay out of sight
      }
      this.skin(a, avatar.lods, { body: true, tint: top, tint2: bottom });
      if (outfit && avatar.wears[outfit.wear]) this.skin(a, avatar.wears[outfit.wear], { tint: dyeTop, tint2: dyeBottom, reach: 215 });

      if (a.brolly && p.rainCape && avatar.wears.poncho && this.rnd() < 0.55) {
        a.poncho = true;
        this.skin(a, avatar.wears.poncho, { when: 'brolly', tint: this.pick(BRIGHT) });
      } else if (a.brolly) this.prop(a, 'umbrella', { when: 'brolly', tint: this.pick([[0.02, 0.02, 0.03], [0.03, 0.05, 0.18], ...SILK]), reach: 130 });

      const head = (h, tint) => this.hat(a, h.prop, h.when, tint, h.rise, h.wide);
      if (o.wear) head(o.wear, this.pick(o.wear.tints));
      else if (outfit?.wrap) { if (this.rnd() < 0.8) head({ prop: 'headwrap', rise: 0.095, wide: 1.04 }, this.pick(outfit.wrap)); }
      else if (!own) {
        let roll = this.rnd(), worn = false;
        for (const h of p.hats) {
          if ((h.sex && h.sex !== avatar.sex) || tourist) continue;
          if ((roll -= h.share) < 0) { head(h, this.pick(h.tints)); worn = true; break; }
        }
        if (!worn && tourist && this.rnd() < 0.45) head({ prop: this.rnd() < 0.5 ? 'cap' : 'sunhat', when: 'bare', rise: 0.095, wide: 1.07 }, this.pick(PALE.concat(CLOTH)));
        else if (!worn && !outfit && (this.cold || (p.cool && !['sea', 'sas', 'mea'].includes(p.region))) && this.rnd() < 0.25) head({ prop: 'beanie', rise: 0.128, wide: 1.08 }, this.pick(CLOTH.concat(SILK)));
      }
      if (!child && p.mask && !tourist && this.rnd() < p.mask) {
        const [topY, halfX, cz, depth] = avatar.headBox;
        this.prop(a, 'facemask', { tint: this.pick([[0.55, 0.7, 0.75], [0.1, 0.1, 0.12], [0.7, 0.4, 0.45], [0.75, 0.75, 0.72]]), reach: 35, fit: [halfX + 0.006, 0.11, depth + 0.006, topY - 0.172, cz] });
      }
      if (!child && !outfit && (this.cold || p.cool) && this.rnd() < 0.3) this.prop(a, 'scarf', { tint: this.pick(CLOTH.concat(SILK)), reach: 40 });
      if (o.gui) this.prop(a, 'gui', { reach: 120 });
      else if (o.backpack || (tourist && this.rnd() < 0.6)) this.prop(a, 'backpack', { tint: this.pick(CLOTH), reach: 100 });
      else if (!child && o.bags !== false && !outfit) {
        const r = this.rnd();
        if (r < 0.18) this.prop(a, 'satchel', { tint: this.pick(CLOTH), reach: 70 });
        else if (r < 0.3 && (clip === 'walk' || clip === 'stroll')) this.prop(a, 'shopping', { tint: this.pick(BRIGHT), reach: 80 });
      }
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
      this.thing('stool', s, d + side * 0.72, yaw, { tint: [0.5, 0.03, 0.02], cat, rank, glow, reach: 70 });
      this.seated(s, d + side * 0.72, yaw, 'stool', { avatar: this.avatar(['vendor']), cat, rank, glow });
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
      this.thing('stool', s, d + side * 0.62, yaw, { tint: [0.02, 0.1, 0.5], cat: 'trade', rank, glow: 0.5, reach: 70 });
      this.seated(s, d + side * 0.62, yaw, 'stool', { avatar: this.avatar(['vendor']), cat: 'trade', rank, glow: 0.6 });
      if (this.rnd() < 0.7) this.seated(s + 0.85, d, towards(s + 0.85, d, s, d), 'idle', { cat: 'city', rank: rank + 0.05, glow: 0.5 });
    }

    // people at work in the fields beside the road
    fields(side) {
      const near = this.half + this.pave + 3, s = this.at(10), rank = this.rnd() * 0.6;
      const n = 2 + Math.floor(this.rnd() * 3 * (0.5 + this.density));
      const centre = near + this.rnd() * 7;
      for (let i = 0; i < n; i++) {
        const spot = this.fit(s + this.between(-6, 6), side * (centre + this.between(-2, 2.5)), (a, b) => [[a, b, 0.7]], 4);
        if (!spot) continue;
        const clip = this.pick(['garden', 'garden', 'garden', 'crouch', 'idle']);
        const a = this.person(spot[0], spot[1], this.rnd() * 6.3, clip, {
          cat: 'work', rank, brolly: false, bags: false, avatar: this.avatar(['local']),
          wear: this.profile.hats.find((h) => h.prop === 'nonla' || h.prop === 'widehat') || { prop: 'sunhat', tints: PALE, rise: 0.1, wide: 1.1 },
        });
        if (a.clip === 'garden' && this.rnd() < 0.6) this.prop(a, 'hoe', { reach: 90 });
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

    chess(side, d0) {
      const spot = this.fit(this.at(), side * d0, (s, d) => [[s - 0.6, d, 0.35], [s, d, 0.4], [s + 0.6, d, 0.35]]);
      if (!spot) return;
      const [s, d] = spot, rank = this.rnd() * 0.6;
      this.thing('chessboard', s, d, across(s, -side), { cat: 'seat', rank, glow: 0.3, reach: 90 });
      for (const off of [-0.6, 0.6]) {
        const yaw = towards(s + off, d, s, d);
        this.thing('stool', s + off, d, yaw, { tint: [0.1, 0.1, 0.12], cat: 'seat', rank, reach: 70 });
        this.seated(s + off, d, yaw, 'stool', { cat: 'seat', rank, glow: 0.3 });
      }
      if (this.walkable(s, d + side * 0.7)) this.seated(s + 0.15, d + side * 0.72, towards(s, d + side * 0.72, s, d), 'look', { cat: 'seat', rank: rank + 0.05 });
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
      this.prop(a, kind === 'carry' ? 'ganh' : this.rnd() < 0.5 && this.profile.region === 'sas' ? 'headpot' : 'headbasket', kind === 'carry' ? {} : { reach: 90, fit: this.headFit(a.avatar) });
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
      const { profile: p, half, pave, density: n } = this, acts = p.acts, k = this.k;
      const chance = (v) => this.rnd() < v * (0.45 + n);
      if (n <= 0) return;

      if (this.bridge) {
        if (pave >= 1) for (const side of [-1, 1]) this.walkers(this.lane(`a${side}`, side * (half + pave * 0.55), side, 1.05, half + 0.25, half + pave + 0.1), 2.2 * n, { cat: 'city', pairs: 0.2 });
        return;
      }

      const sides = this.rnd() < 0.5 ? [-1, 1] : [1, -1];
      if (this.town) {
        const front = half + pave - 0.15;       // just before the house fronts
        const back = half + pave + 0.35;        // the gap between pavement and building line
        sides.forEach((side, i) => {
          if (acts.taichi && i === 0 && chance(0.3)) this.taichi(side);
          if (p.stools && (acts.eat || acts.sell) && chance(0.45)) this.stools(side, this.rnd() < 0.3 ? back : front - 0.25);
          if (p.cafe && acts.eat && chance(p.stools ? 0.2 : 0.4)) this.terrace(side, front - 0.2, { tables: 4 });
          if (acts.sell && chance(0.3)) this.matStall(side, pave >= 3 && this.rnd() < 0.6 ? front - 0.75 : back);
          if (!p.stools && acts.sell && chance(0.15)) this.vendor(side, back, this.rnd() < 0.5 ? 'cart' : 'stall');
          if (acts.grill && chance(0.2)) this.grill(side, back);
          if (acts.chess && chance(0.2)) this.chess(side, back);
          if (acts.mend && chance(0.18)) this.menders(side, back);
          if (acts.offer && chance(0.35)) this.offerings(side, back);
          if (acts.kite && i === 0 && pave >= 2.5 && chance(0.2)) this.kites(side, half + pave - 0.45);
          if (i === 0 && k % 4 === 1 && pave >= 3 && this.route.def.kind?.includes('city')) this.busStop(side, half + 0.95);
          if (chance(0.35)) this.chat(side, this.pick([front, half + pave * 0.5]), { cat: 'city', glow: 0.25, tags: ['casual'] });
          if (chance(0.3)) this.lone(side, this.pick([half + 0.65, front]), { cat: 'city', glow: 0.25, tags: ['casual'] });
          if (acts.photo && chance(0.15)) this.photographer(side, half + 0.7, 'city', side);
        });
        for (const side of [-1, 1]) {
          const wide = pave >= 2.3;
          const a = this.lane(`a${side}`, side * (wide ? half + 0.8 : half + pave * 0.6), side, 1.15, half + 0.35, half + pave + 0.15);
          this.walkers(a, (wide ? 2.8 : 3.2) * n * 1.6, { glow: 0.34, pairs: wide ? 0.25 : 0.05, children: 0.06, gui: p.gui });
          let spare = a;
          if (wide) {
            spare = this.lane(`b${side}`, side * (half + pave - 0.55), -side, 1.02, half + 0.6, half + pave + 0.4);
            this.walkers(spare, 3.6 * n, { glow: 0.42 });
          }
          if (acts.pole && chance(0.25)) this.bearers(a, 'carry');
          if (acts.headload && chance(0.3)) this.bearers(spare, 'headload');
        }
      } else {
        // open road: a few on the verge, the life of the land a little way off
        sides.forEach((side, i) => {
          if (acts.field && chance(i ? 0.3 : 0.55)) this.fields(side);
          if (i) return;
          if (acts.sell && chance(0.22)) this.matStall(side, half + 2.1);
          if (acts.grill && chance(0.14)) this.grill(side, half + 2.0);
          if (p.stools && acts.eat && chance(0.12)) this.stools(side, half + 2.4, { cat: 'seat' });
          if (acts.mend && chance(0.3)) this.menders(side, half + this.between(2.2, 5));
          if (acts.kite && chance(0.22)) this.kites(side);
          if (acts.taichi && chance(0.15)) this.taichi(side);
          if (acts.photo && chance(0.3)) this.photographer(side, half + this.between(1.4, 2.6), 'hike');
          if (chance(0.14)) this.chat(side, half + 2.0, { cat: 'hike', tags: ['casual'] });
        });
        if (acts.fish && chance(0.35)) this.anglers();
        for (const side of sides) {
          if (this.rnd() > 0.4 + n) continue;
          const lane = this.lane(`a${side}`, side * (half + 0.95), this.side(), 0.98, half + 0.35, half + 3);
          this.walkers(lane, (acts.stroll ? 2.2 : 1.4) * n, { cat: 'hike', pairs: 0.4, children: 0.06, gui: p.gui, backpack: acts.stroll ? 0.35 : 0 });
          if (acts.pole && chance(0.22)) this.bearers(lane, 'carry');
          if (acts.headload && chance(0.2)) this.bearers(lane, 'headload');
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
