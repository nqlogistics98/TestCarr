// Road signs of the destinations outside East and South East Asia (and a few that joined later): the look
// of each country's signs, and what stands along each route. Merged into signs-places-content.js, which
// explains the entry types. Real public place names only; no businesses. A few more types live here:
//   town / townend { main, sub }        the name board of a settlement, and the one that ends it
//   dir    { road: ['D 6', tag], rows }  a route number on top of the guide board
//   street { a: [name, small], b? }      with `b`, crossed blades; without, one plate on its own post
//   hike   { rows: [[name, time, 'l'|'r']] }   yellow hiking signpost;  cycle: the Dutch red-and-white one
//   paddestoel { rows: [[name, km]] }    the Dutch mushroom signpost
//   marker { top, main }                 small route and distance plate on a post
//   corner { main, sub }                 Havana's stone street marker
//   km     { road, to, n, cap, capInk }  milestone
//   oneway, parking, passing             New York's one-way arrow and parking rule, a Scottish passing place
// `name`, `text` and `street` may carry their own colours (bg, ink) or a style.

const dir = (at, road, ...rows) => [at, 'dir', road ? { road, rows } : { rows }];
const brown = (at, main, sub, art) => [at, 'brown', { main, sub, art }];
const warn = (at, art, plate, extra = {}) => [at, 'warn', { art, plate, ...extra }];
const text = (at, main, sub, extra = {}) => [at, 'text', { main, sub, ...extra }];
const town = (at, main, sub = '', extra = {}) => [at, 'town', { main, sub, ...extra }];
const townend = (at, main, extra = {}) => [at, 'townend', { main, sub: '', ...extra }];
const street = (at, a, b, extra = {}) => [at, 'street', { a, b, ...extra }];
const hike = (at, ...rows) => [at, 'hike', { rows }];
const cycle = (at, ...rows) => [at, 'cycle', { rows }];
const paddestoel = (at, ...rows) => [at, 'paddestoel', { rows }];
const marker = (at, top, main, extra = {}) => [at, 'marker', { top, main, ...extra }];
const corner = (at, main, sub) => [at, 'corner', { main, sub }];
const km = (at, road, to, n, extra = {}) => [at, 'km', { road, to, n, ...extra }];

/* ---------------------------------------------------------------- the look, country by country ---- */
// board/ink: guide boards; name: style of the place-name board; speed: style of the limit sign;
// speeds: the limits painted (in the country's unit); warn: warning sign shape, `field` its ground colour
const EU = { font: 'barlowb', latin: 'barlow', ink: '#ffffff', warn: 'triangle', brown: '#6d4526', plate: '#17479a' };
const FHWA = { font: 'overpass', latin: 'overpassb', ink: '#ffffff', warn: 'diamond', brown: '#6d4526' };
const ARAB = { font: 'arab', latin: 'barlowb', ink: '#ffffff', warn: 'triangle', brown: '#6d4526' };

export const COUNTRY = {
  tz: { ...EU, board: '#5b3a1f', brown: '#5b3a1f', plate: '#5b3a1f', name: 'park', speeds: [50] },
  eg: { ...ARAB, board: '#10509c', plate: '#163f86', name: 'board', speed: 'arabic', speeds: [40, 60] },
  ma: { ...ARAB, board: '#f6f6f1', ink: '#14161a', plate: '#10509c', name: 'french', speeds: [40, 60] },
  jo: { ...ARAB, board: '#10509c', plate: '#10509c', name: 'board', speeds: [30, 40, 50] },
  ae: { ...ARAB, board: '#10509c', plate: '#10509c', name: 'board', speeds: [30, 40, 60, 80] },
  za: { ...EU, board: '#00684a', plate: '#f4f4ee', plateStyle: 'white', name: 'board', speeds: [40, 60] },
  au: { ...FHWA, board: '#00684a', plate: '#f4f4ee', plateStyle: 'white', name: 'board', speed: 'au', speeds: [50, 90] },
  nz: { ...FHWA, board: '#00684a', plate: '#00684a', name: 'board', speeds: [60, 80] },
  pf: { ...EU, board: '#f6f6f1', ink: '#14161a', name: 'french', speeds: [40] },
  cu: { ...FHWA, warn: 'triangle', field: '#f6c50f', board: '#10509c', plate: '#10509c', name: 'board', speeds: [20, 30, 40] },
  mx: { ...FHWA, board: '#0b6346', brown: '#10509c', plate: '#f3ead2', plateStyle: 'tile', name: 'board', speed: 'mx', speeds: [20, 30, 50] },
  br: { ...FHWA, board: '#0b6346', plate: '#10509c', name: 'board', speed: 'br', speeds: [30, 40, 50] },
  pe: { ...FHWA, board: '#0b6346', plate: '#f3ead2', plateStyle: 'tile', name: 'board', speed: 'pe', speeds: [30, 45, 50] },
  ar: { ...FHWA, board: '#0b6346', plate: '#10509c', name: 'board', speeds: [40, 50, 70, 90] },
  ca: { ...FHWA, board: '#0b6346', brown: '#5a3c22', plate: '#5a3c22', name: 'park', speed: 'ca', speeds: [40, 50, 70, 80] },
  us: { ...FHWA, board: '#0b6346', plate: '#0b6b4c', plateStyle: 'nyc', name: 'board', speed: 'us', mph: true, speeds: [20, 25, 35] },
  nl: { ...EU, board: '#1b4f9e', plate: '#1b4f9e', name: 'board', speeds: [30, 50, 60] },
  no: { ...EU, board: '#f7c600', ink: '#14161a', plate: '#f6f6f1', name: 'white', speeds: [30, 50, 60] },
  ch: { ...EU, board: '#14509c', name: 'board', speeds: [30, 50, 60] },
  cz: { ...EU, board: '#14509c', plate: '#b4141c', plateStyle: 'prague', name: 'cz', speeds: [30, 50] },
  it: { ...EU, board: '#14509c', plate: '#eeeae0', plateStyle: 'marble', name: 'white', speeds: [30, 40, 50] },
  gr: { ...EU, font: 'greek', latin: 'barlow', board: '#14509c', localInk: '#ffd21c', field: '#f6c50f', name: 'white', speeds: [30, 40, 50] },
  fr: { ...EU, board: '#f6f6f1', ink: '#14161a', name: 'french', speeds: [30, 50, 70] },
  pt: { ...EU, board: '#f6f6f1', ink: '#14161a', plate: '#f2f3f4', plateStyle: 'azulejo', name: 'white', speeds: [30, 40, 50] },
  hr: { ...EU, board: '#f7c600', ink: '#14161a', name: 'white', speeds: [30, 50, 60] },
  es: { ...EU, board: '#f6f6f1', ink: '#14161a', plate: '#e8e2d2', plateStyle: 'marble', name: 'white', speeds: [30, 50] },
  np: { ...EU, font: 'deva', latin: 'barlowb', board: '#14509c', plate: '#14509c', name: 'board', speeds: [20, 30, 40] },
  tr: { ...EU, board: '#14509c', plate: '#14509c', name: 'board', speeds: [30, 40, 50] },
};

/* ------------------------------------------------------------------------------- the routes ---- */
export const PLACE_SIGNS = {
  /* ------------------------------------------------------------------------ Africa ---- */
  'tz-serengeti': {
    name: { top: 'KARIBU', main: 'SERENGETI', sub: 'Hifadhi ya Taifa · National Park' },
    list: [
      warn(430, 'cow', 'MIFUGO'),
      dir(900, null, ['u', 'Lango la Naabi', 'Naabi Hill Gate', 1], ['u', 'Seronera', '', 45], ['l', 'Ndutu', '', 25]),
      text(1330, 'PUNGUZA MWENDO', 'SLOW DOWN', { bg: '#5b3a1f', ink: '#f4ead0' }),
      warn(1720, 'wildebeest', 'NYUMBU'),
      warn(2420, 'giraffe', 'TWIGA'),
      warn(2830, 'elephant', 'TEMBO'),
      brown(3420, 'Seronera', 'Kituo cha Wageni · Visitor Centre', 'house'),
      text(3790, 'USISHUKE GARINI', 'STAY IN YOUR VEHICLE', { bg: '#5b3a1f', ink: '#f4ead0' }),
      brown(4820, 'Simba Kopjes', 'Miamba ya Graniti · Granite Outcrops', 'rock'),
      dir(5620, null, ['u', 'Lobo', '', 70], ['l', 'Ikoma Gate', '', 40]),
    ],
  },
  'eg-cairo': {
    name: { top: 'أهلاً وسهلاً', main: 'القاهرة', sub: 'CAIRO' },
    list: [
      street(250, ['شارع المعز لدين الله', 'AL MUIZZ ST'], ['شارع الأزهر', 'AL AZHAR ST']),
      brown(440, 'خان الخليلي', 'Khan El Khalili', 'lantern'),
      dir(1340, null, ['u', 'قلعة صلاح الدين', 'Citadel', 1], ['r', 'وسط البلد', 'Downtown', 4], ['l', 'المطار', 'Airport', 20]),
      dir(2180, null, ['u', 'كورنيش النيل', 'Nile Corniche', 1], ['l', 'الزمالك', 'Zamalek', 3], ['r', 'المعادي', 'Maadi', 10]),
      warn(2430, 'walker'),
      street(2800, ['كورنيش النيل', 'CORNICHE EL NIL'], ['كوبري قصر النيل', 'QASR EL NIL BRIDGE']),
      dir(3440, null, ['u', 'الأهرامات', 'Pyramids', 12], ['u', 'الجيزة', 'Giza', 6], ['l', 'الإسكندرية', 'Alexandria', 215]),
      warn(3900, 'cow', 'هدّئ السرعة'),
      brown(4520, 'أهرامات الجيزة', 'Giza Pyramids', 'pyramid'),
      warn(5060, 'camel'),
      brown(5230, 'أبو الهول', 'Great Sphinx', 'pyramid'),
    ],
  },
  'ma-marrakech': {
    name: { top: '', main: 'مراكش', sub: 'MARRAKECH' },
    list: [
      brown(420, 'ساحة جامع الفنا', 'Place Jemaa el-Fna', 'house'),
      dir(970, null, ['u', 'باب أكناو', 'Bab Agnaou', 1], ['r', 'كليز', 'Guéliz', 3], ['l', 'ورزازات', 'Ouarzazate', 200]),
      brown(1190, 'أسوار مراكش', 'Remparts de Marrakech', 'gate'),
      dir(1860, null, ['u', 'النخيل', 'La Palmeraie', 4], ['l', 'الصويرة', 'Essaouira', 175]),
      warn(2070, 'camel'),
      dir(2870, null, ['u', 'أوريكة', 'Ourika', 25], ['r', 'ورزازات', 'Ouarzazate', 180]),
      km(3300, 'N 9', 'Ouarzazate', 150, { cap: '#c42a22', capInk: '#f6f7f2' }),
      warn(3540, 'goat'),
      brown(4160, 'تيزي ن تيشكا', 'Col du Tichka · 2260 m', 'mountain'),
      warn(4340, 'bends'),
      warn(4970, 'rocks'),
      brown(5340, 'آيت بن حدو', 'Ksar Aït Benhaddou', 'gate'),
    ],
  },
  'za-capetown': {
    name: { top: 'WELKOM · WELCOME · WAMKELEKILE', main: 'CAPE TOWN', sub: 'Kaapstad · iKapa' },
    list: [
      street(420, ['WALE STREET', 'Bo-Kaap'], ['CHIAPPINI STREET', 'Bo-Kaap']),
      dir(770, null, ['u', 'Camps Bay', 'Kampsbaai', 4], ['r', 'Sea Point', 'Seepunt', 3], ['l', 'City Centre', 'Stad', 1]),
      brown(1240, 'Twelve Apostles', 'Table Mountain National Park', 'mountain'),
      dir(2300, ['M 6', 'blue'], ['u', 'Hout Bay', 'Houtbaai', 12], ['u', 'Noordhoek', '', 21]),
      warn(2620, 'rocks', 'FALLING ROCKS'),
      warn(3690, 'bends'),
      dir(4200, null, ['u', 'Muizenberg', '', 14], ['l', 'Simon’s Town', 'Simonstad', 22], ['r', 'Harbour', 'Hawe', 1]),
      warn(5170, 'penguin', 'PENGUINS'),
      warn(5970, 'baboon', 'DO NOT FEED BABOONS'),
      brown(6300, 'Cape Point', 'Kaappunt · National Park', 'lighthouse'),
    ],
  },

  /* ------------------------------------------------------------------------ Oceania ---- */
  'au-sydney': {
    name: { top: 'WELCOME TO', main: 'SYDNEY', sub: 'New South Wales' },
    list: [
      street(300, ['Glenmore Rd', 'Paddington'], ['Oxford St', 'Paddington']),
      dir(740, null, ['u', 'The Rocks', '', 3], ['l', 'City', '', 2], ['r', 'Bondi Junction', '', 4]),
      brown(1090, 'The Rocks', 'Historic Precinct', 'house'),
      street(1330, ['George St', 'The Rocks'], ['Argyle St', 'The Rocks']),
      dir(1920, ['A8', 'oz'], ['u', 'Harbour Bridge', '', 1], ['u', 'North Sydney', '', 2], ['l', 'Circular Quay', '', 1]),
      brown(3200, 'Sydney Opera House', 'World Heritage', 'opera'),
      street(3850, ['Macquarie St', 'Sydney'], ['Alfred St', 'Sydney']),
      brown(4310, 'Royal Botanic Garden', 'Sydney', 'tree'),
      dir(5010, null, ['u', 'Bondi Beach', '', 7], ['r', 'Coogee', '', 9]),
      warn(5420, 'walker'),
      text(6200, 'SWIM BETWEEN', 'THE RED AND YELLOW FLAGS', { bg: '#f6c50f', ink: '#b3161c' }),
    ],
  },
  'au-uluru': {
    latinFont: 'sans',
    name: { top: 'Pukul ngalya yanama Ananguku ngurakutu', main: 'ULUṞU – KATA TJUṮA', sub: 'National Park' },
    list: [
      warn(300, 'cow', 'NEXT 30 km'),
      warn(560, 'kangaroo', 'NEXT 40 km'),
      dir(990, null, ['u', 'Yulara', '', 82], ['u', 'Uluṟu', '', 100], ['r', 'Alice Springs', '', 360]),
      warn(1770, 'camel', 'NEXT 20 km'),
      warn(2060, 'emu'),
      brown(2980, 'Kata Tjuṯa', 'The Olgas', 'mountain'),
      brown(3690, 'Walpa Gorge', 'Kata Tjuṯa', 'rock'),
      dir(4350, null, ['u', 'Uluṟu', '', 25], ['r', 'Yulara', '', 8]),
      brown(5150, 'Uluṟu', 'World Heritage', 'rock'),
      text(5920, 'SUNSET VIEWING', 'CAR PARK 500 m', { bg: '#6d4526', ink: '#f7f3e4' }),
    ],
  },
  'nz-southisland': {
    name: { top: 'HAERE MAI · WELCOME', main: 'Mackenzie Country', sub: 'Te Manahuna' },
    list: [
      warn(440, 'sheep'),
      dir(900, ['8', 'nz'], ['u', 'Tekapo', 'Takapō', 12], ['u', 'Twizel', '', 70], ['l', 'Christchurch', 'Ōtautahi', 215]),
      brown(1450, 'Church of the Good Shepherd', 'Lake Tekapo', 'church'),
      brown(2260, 'Lake Pukaki', 'Aoraki / Mount Cook view', 'mountain'),
      text(2700, 'KEEP LEFT', '← ← ←', { bg: '#f6f6f1', ink: '#14161a' }),
      brown(3610, 'Lindis Pass', '971 m', 'mountain'),
      dir(4560, ['6', 'nz'], ['u', 'Queenstown', 'Tāhuna', 25], ['r', 'Arrowtown', '', 15], ['r', 'Wānaka', '', 55]),
      street(5080, ['Shotover St', 'Queenstown'], ['Camp St', 'Queenstown']),
      dir(5660, ['94', 'nz'], ['u', 'Milford Sound', 'Piopiotahi', 118], ['l', 'Manapouri', '', 20]),
      text(6280, 'DO NOT FEED THE KEA', 'Protect our native birds', { bg: '#f6c50f', ink: '#14161a' }),
    ],
  },
  'pf-borabora': {
    name: { top: 'Ia ora na', main: 'VAITAPE', sub: 'Bora Bora' },
    list: [
      km(420, 'PK', 'Vaitape', 1, { cap: '#c42a22', capInk: '#f6f7f2' }),
      warn(780, 'children', 'RALENTIR'),
      dir(1200, null, ['u', 'Matira', '', 6], ['u', 'Anau', '', 9], ['r', 'Faanui', '', 5]),
      km(2120, 'PK', 'Matira', 3, { cap: '#c42a22', capInk: '#f6f7f2' }),
      brown(3320, 'Marae Fare-Opu', 'Site archéologique', 'rock'),
      km(4100, 'PK', 'Matira', 5, { cap: '#c42a22', capInk: '#f6f7f2' }),
      dir(4320, null, ['u', 'Matira', '', 1], ['r', 'Anau', '', 4]),
      brown(4630, 'Plage de Matira', 'Matira Beach', 'beach'),
      text(5570, 'MĀURUURU', 'Merci de votre visite', { bg: '#f6f6f1', ink: '#14161a' }),
    ],
  },

  /* ------------------------------------------------------------------------ Americas ---- */
  'cu-havana': {
    name: { top: 'BIENVENIDOS A', main: 'LA HABANA', sub: 'Cuba' },
    list: [
      corner(420, '23', 'MALECÓN'),
      warn(900, 'walker'),
      dir(1150, null, ['u', 'Habana Vieja', '', 3], ['u', 'Centro Habana', '', 2], ['l', 'Playas del Este', '', 18]),
      brown(2090, 'Castillo del Morro', 'Monumento Nacional', 'lighthouse'),
      street(2540, ['PASEO DEL PRADO', ''], ['NEPTUNO', '']),
      brown(3450, 'El Capitolio', 'La Habana', 'house'),
      dir(4420, null, ['u', 'Plaza Vieja', '', 1], ['r', 'Plaza de la Catedral', '', 1]),
      street(4640, ['CALLE MERCADERES', ''], ['CALLE OBISPO', '']),
      street(5270, ['CALLE OFICIOS', '']),
    ],
  },
  'mx-guanajuato': {
    name: { top: 'BIENVENIDOS A', main: 'GUANAJUATO', sub: 'Patrimonio de la Humanidad' },
    list: [
      dir(260, null, ['u', 'Guanajuato Centro', '', 3], ['r', 'Dolores Hidalgo', '', 52], ['l', 'Silao', '', 20]),
      warn(460, 'donkey', 'GANADO'),
      text(1000, 'ENCIENDA SUS LUCES', 'TÚNEL', { bg: '#f6f6f1', ink: '#14161a' }),
      street(1480, ['Callejón del Beso', ''], ['Calle de Sopeña', '']),
      brown(2500, 'Jardín de la Unión', 'Centro Histórico', 'tree'),
      brown(2890, 'Teatro Juárez', 'Centro Histórico', 'house'),
      street(3500, ['Calle de Alonso', ''], ['Plaza de la Paz', '']),
      dir(4450, null, ['u', 'Monumento al Pípila', '', 1], ['r', 'Mirador', '', 1]),
    ],
  },
  'br-rio': {
    name: { top: 'BEM-VINDO AO', main: 'RIO DE JANEIRO', sub: 'Cidade Maravilhosa' },
    list: [
      street(280, ['Av. Atlântica', 'Copacabana'], ['R. Santa Clara', 'Copacabana']),
      warn(780, 'walker'),
      dir(1420, null, ['u', 'Botafogo', '', 2], ['u', 'Centro', '', 7], ['l', 'Ipanema', '', 3]),
      brown(1650, 'Pão de Açúcar', 'Bondinho · Urca', 'mountain'),
      dir(2390, null, ['u', 'Lapa', '', 1], ['u', 'Santa Teresa', '', 2], ['r', 'Aeroporto Santos Dumont', '', 3]),
      brown(2850, 'Arcos da Lapa', 'Patrimônio histórico', 'arch'),
      street(3450, ['R. Joaquim Murtinho', 'Santa Teresa'], ['R. Alm. Alexandrino', 'Santa Teresa']),
      brown(4550, 'Parque Nacional da Tijuca', 'Floresta da Tijuca', 'tree'),
      warn(4940, 'monkey', 'ANIMAIS SILVESTRES'),
      dir(5150, null, ['u', 'Cristo Redentor', 'Corcovado', 4], ['r', 'Mirante Dona Marta', '', 1]),
    ],
  },
  'pe-cusco': {
    name: { top: 'BIENVENIDOS AL', main: 'VALLE SAGRADO', sub: 'de los Incas · Cusco' },
    list: [
      brown(640, 'Moray', 'Andenes circulares incas', 'rock'),
      warn(1000, 'llama'),
      dir(1860, null, ['u', 'Urubamba', '', 18], ['u', 'Ollantaytambo', '', 38], ['l', 'Pisac', '', 45]),
      text(2620, 'DESPACIO', 'ZONA POBLADA', { bg: '#f6c50f', ink: '#14161a' }),
      brown(3220, 'Ollantaytambo', 'Fortaleza inca', 'gate'),
      km(3650, 'PE-28B', 'Cusco', 62, { cap: '#f4f4ee', capInk: '#14161a' }),
      street(4180, ['Cuesta de San Blas', ''], ['Plazoleta San Blas', '']),
      brown(4700, 'Plaza de Armas', 'Centro Histórico del Cusco', 'church'),
    ],
  },
  'ca-rockies': {
    name: { top: 'PARKS · PARCS', main: 'BANFF', sub: 'National Park · Parc national' },
    list: [
      warn(280, 'deer', 'NEXT 10 km'),
      dir(710, ['1A', 'ab'], ['u', 'Banff', '', 8], ['u', 'Lake Louise', '', 48], ['r', 'Calgary', '', 135]),
      text(940, 'BEAR COUNTRY', 'DO NOT STOP · NE VOUS ARRÊTEZ PAS', { bg: '#f6c50f', ink: '#14161a' }),
      warn(1350, 'bighorn'),
      street(2060, ['Banff Ave', ''], ['Caribou St', '']),
      brown(3000, 'Tunnel Mountain', 'Mont Tunnel', 'mountain'),
      brown(3720, 'Moraine Lake', 'Lac Moraine', 'boat'),
      dir(4830, ['93', 'ab'], ['u', 'Columbia Icefield', 'Champ de glace Columbia', 105], ['u', 'Jasper', '', 230]),
      warn(5100, 'goat'),
      brown(5420, 'Athabasca Glacier', 'Glacier Athabasca', 'mountain'),
    ],
  },
  'ar-patagonia': {
    name: { top: 'PROVINCIA DE', main: 'SANTA CRUZ', sub: 'Patagonia Argentina' },
    list: [
      warn(430, 'guanaco', 'ANIMALES SUELTOS'),
      km(770, 'RN 40', 'El Calafate', 131, { cap: '#f4f4ee', capInk: '#14161a' }),
      warn(1000, 'wind', 'VIENTO FUERTE'),
      dir(1470, ['40', 'ar'], ['u', 'El Chaltén', '', 90], ['r', 'El Calafate', '', 130], ['l', 'Río Gallegos', '', 330]),
      brown(2440, 'Cerro Fitz Roy', 'Parque Nacional Los Glaciares', 'mountain'),
      warn(3500, 'narrow', 'PUENTE ANGOSTO'),
      dir(4750, null, ['u', 'Glaciar Perito Moreno', '', 6], ['r', 'El Calafate', '', 74]),
      brown(5060, 'Glaciar Perito Moreno', 'Parque Nacional Los Glaciares', 'mountain'),
    ],
  },
  'us-newyork': {
    name: { top: 'WELCOME TO', main: 'BROOKLYN', sub: 'NEW YORK CITY' },
    list: [
      street(250, ['Montague St', 'Brooklyn Heights'], ['Clinton St', ''], { bg: '#5a3c22' }),
      [470, 'parking', {}],
      warn(700, 'walker', '', { ylg: true }),
      dir(930, null, ['u', 'Brooklyn Bridge', '', 0], ['u', 'Manhattan', '', 0], ['r', 'Atlantic Av', '', 0]),
      street(2300, ['Prince St', 'SoHo'], ['Greene St', 'SoHo'], { bg: '#5a3c22' }),
      [2620, 'oneway', {}],
      street(3330, ['Washington Sq N', ''], ['5 Av', '']),
      street(3880, ['W 45 St', ''], ['Broadway', '']),
      street(4380, ['W 42 St', ''], ['7 Av', '']),
      street(4760, ['Central Park S', ''], ['5 Av', '']),
      warn(5480, 'walker', '', { ylg: true }),
    ],
  },

  /* ------------------------------------------------------------------------ Europe ---- */
  'gb-highlands': {
    name: { style: 'gael', top: 'Fàilte gu Gleann Comhann', main: 'Glen Coe', sub: 'Welcome to Glencoe' },
    list: [
      [260, 'passing', {}],
      warn(500, 'sheep'),
      dir(1210, ['A82', 'gb'], ['u', 'An Gearasdan', 'Fort William', 17], ['r', 'Glaschu', 'Glasgow', 92]),
      warn(1700, 'deer', 'For 3 miles'),
      [2200, 'passing', {}],
      brown(2950, 'Caisteal Eilean Donnain', 'Eilean Donan Castle', 'castle'),
      dir(3400, ['A87', 'gb'], ['u', 'Caol Loch Aillse', 'Kyle of Lochalsh', 8], ['r', 'Inbhir Nis', 'Inverness', 75]),
      brown(4170, 'Gleann Fhionnain', 'Glenfinnan Viaduct', 'arch'),
      warn(4650, 'cow'),
      town(5450, 'Port na Creige', 'Please drive slowly'),
      [6120, 'passing', {}],
    ],
  },
  'nl-tulips': {
    beside: { near: 0.85, far: 4.1 }, // the red cycle track runs from 1.4 to 3.8 m beyond the right-hand edge
    name: { top: '', main: 'Bollenstreek', sub: 'Gemeente Lisse' },
    list: [
      dir(260, ['N208', 'nl'], ['u', 'Lisse', '', 2], ['l', 'Noordwijk', '', 6], ['r', 'Haarlem', '', 16]),
      paddestoel(440, ['Hillegom', '3,2'], ['Lisse', '1,4']),
      marker(700, 'N208', '12,4', { bg: '#11734f' }),
      brown(910, 'Bollenstreek', 'Tulpenroute', 'flower'),
      warn(1570, 'drawbridge', 'Beweegbare brug'),
      cycle(2130, ['Sassenheim', '4', 'r'], ['Leiden', '14', 'l']),
      warn(2760, 'cow'),
      brown(2990, 'Poldermolens', 'Rijksmonument', 'windmill'),
      dir(3960, null, ['u', 'Volendam', '', 3], ['r', 'Edam', '', 5]),
      warn(4220, 'bicycle', 'Fietsers'),
      marker(5250, 'N247', '31,6', { bg: '#11734f' }),
      dir(5900, null, ['u', 'Amsterdam', '', 25], ['l', 'Hoorn', '', 18]),
    ],
  },
  'no-fjord': {
    name: { top: '', main: 'Aurland', sub: 'Vestland' },
    list: [
      dir(280, ['E16', 'e'], ['u', 'Gudvangen', '', 2], ['r', 'Flåm', '', 6]),
      warn(420, 'goat'),
      brown(1210, 'Nærøyfjorden', 'Verdensarv · World Heritage', 'boat'),
      dir(2250, ['E16', 'e'], ['u', 'Voss', '', 48], ['u', 'Bergen', '', 145]),
      warn(2900, 'rocks'),
      warn(3090, 'tunnel', '1,1 km'),
      brown(4300, 'Borgund stavkyrkje', 'Borgund Stave Church', 'church'),
      dir(4600, null, ['u', 'Lærdal', '', 25], ['r', 'Borgund', '', 1]),
      warn(5500, 'reindeer', '3 km'),
      brown(5920, 'Aurlandsfjellet', 'Nasjonal turistveg', 'mountain'),
    ],
  },
  'ch-lauterbrunnen': {
    name: { top: '', main: 'Lauterbrunnental', sub: 'Tal der 72 Wasserfälle' },
    list: [
      dir(300, null, ['u', 'Lauterbrunnen', '', 2], ['u', 'Stechelberg', '', 7], ['r', 'Interlaken', '', 11]),
      warn(590, 'rocks'),
      hike(1180, ['Staubbachfall', '25 min', 'r'], ['Wengen', '1 h 40 min', 'r'], ['Mürren', '2 h 30 min', 'l']),
      brown(1840, 'Staubbachfall', '297 m', 'falls'),
      hike(2720, ['Trümmelbachfälle', '45 min', 'r'], ['Stechelberg', '1 h 10 min', 'r']),
      brown(3340, 'Trümmelbachfälle', 'Gletscherwasserfälle', 'falls'),
      hike(4340, ['Wengen', '1 h 15 min', 'l'], ['Wengernalp', '2 h', 'l']),
      warn(4790, 'cow'),
      hike(5470, ['Kleine Scheidegg', '30 min', 'r'], ['Männlichen', '1 h 20 min', 'l']),
      brown(6150, 'Eiger · Mönch · Jungfrau', 'UNESCO-Welterbe', 'mountain'),
    ],
  },
  'cz-prague': {
    name: { top: '', main: 'PRAHA', sub: '' },
    list: [
      street(260, ['VINOHRADSKÁ', 'PRAHA 2 – VINOHRADY']),
      street(640, ['VÁCLAVSKÉ NÁMĚSTÍ', 'PRAHA 1 – NOVÉ MĚSTO']),
      dir(960, null, ['u', 'Staroměstské náměstí', '', 1], ['r', 'Hlavní nádraží', '', 1], ['l', 'Karlovo náměstí', '', 1]),
      brown(1450, 'Staroměstský orloj', 'Astronomical Clock', 'clock'),
      street(2300, ['SMETANOVO NÁBŘEŽÍ', 'PRAHA 1 – STARÉ MĚSTO']),
      brown(2450, 'Pražský hrad', 'Prague Castle', 'castle'),
      warn(3400, 'tram', 'POZOR TRAMVAJ'),
      brown(3900, 'Karlův most', 'Charles Bridge', 'arch'),
      street(4640, ['MOSTECKÁ', 'PRAHA 1 – MALÁ STRANA']),
      street(5200, ['NERUDOVA', 'PRAHA 1 – MALÁ STRANA']),
      dir(5420, null, ['u', 'Pražský hrad', '', 1], ['l', 'Strahov', '', 1]),
    ],
  },
  'it-amalfi': {
    name: { top: '', main: 'AMALFI', sub: 'Costiera Amalfitana · Patrimonio UNESCO' },
    list: [
      dir(350, ['SS163', 'blue'], ['u', 'Positano', '', 17], ['u', 'Sorrento', '', 34], ['r', 'Ravello', '', 7]),
      street(540, ['PIAZZA FLAVIO GIOIA', 'AMALFI']),
      warn(850, 'bends'),
      marker(1180, 'SS 163', 'km 31', { bg: '#14509c' }),
      brown(1450, 'Fiordo di Furore', 'Costiera Amalfitana', 'arch'),
      warn(2085, 'narrow', 'STRETTOIA'),
      marker(2720, 'SS 163', 'km 27', { bg: '#14509c' }),
      dir(3170, null, ['u', 'Praiano', '', 1], ['u', 'Positano', '', 7]),
      brown(4050, 'Li Galli', 'Isole Sirenuse', 'boat'),
      town(4250, 'POSITANO', ''),
      street(4820, ['VIA CRISTOFORO COLOMBO', 'POSITANO']),
      brown(5040, 'Spiaggia Grande', 'Positano', 'beach'),
    ],
  },
  'it-toscana': {
    name: { style: 'park', top: 'Parco artistico naturale e culturale', main: 'VAL D’ORCIA', sub: 'Siena · Toscana · UNESCO' },
    list: [
      dir(250, ['SP146', 'blue'], ['u', 'Pienza', '', 9], ['r', 'Montalcino', '', 15], ['l', 'Montepulciano', '', 18]),
      brown(720, 'Cappella di Vitaleta', 'San Quirico d’Orcia', 'church'),
      brown(1250, 'Viale dei Cipressi', 'Bolgheri', 'tree'),
      brown(2200, 'Strada del Vino', 'Brunello di Montalcino', 'grape'),
      brown(3200, 'Abbazia di Sant’Antimo', 'Montalcino', 'church'),
      marker(3800, 'SR 2', 'km 187', { bg: '#14509c' }),
      dir(4500, null, ['u', 'Pienza', '', 1], ['r', 'Monticchiello', '', 7]),
      town(4630, 'PIENZA', 'Città UNESCO'),
      street(4970, ['CORSO IL ROSSELLINO', 'PIENZA']),
      street(5320, ['PIAZZA PIO II', 'PIENZA']),
    ],
  },
  'gr-santorini': {
    name: { top: '', main: 'ΠΥΡΓΟΣ', sub: 'PYRGOS' },
    list: [
      dir(330, null, ['u', 'Φηρά', 'Fira', 4], ['r', 'Καμάρι', 'Kamari', 6], ['l', 'Περίσσα', 'Perissa', 7]),
      brown(720, 'Κάστρο Πύργου', 'Pyrgos Castle', 'castle'),
      town(930, 'ΦΗΡΑ', 'FIRA'),
      warn(1320, 'donkey'),
      dir(1880, null, ['u', 'Οία', 'Oia', 9], ['u', 'Ημεροβίγλι', 'Imerovigli', 2], ['r', 'Λιμάνι', 'Port', 8]),
      brown(2220, 'Σκάρος', 'Skaros Rock', 'rock'),
      dir(3150, null, ['u', 'Οία', 'Oia', 3], ['r', 'Φοινικιά', 'Finikia', 1]),
      town(4060, 'ΟΙΑ', 'OIA'),
      text(4500, 'ΑΡΓΑ', 'SLOW'),
      brown(5090, 'Κάστρο Οίας', 'Oia Castle', 'castle'),
    ],
  },
  'fr-provence': {
    name: { top: '', main: 'VALENSOLE', sub: '' },
    list: [
      dir(290, ['D 6', 'fr'], ['u', 'Puimoisson', '', 9], ['u', 'Riez', '', 15], ['r', 'Manosque', '', 21]),
      km(520, 'D 6', 'Puimoisson', 8),
      brown(910, 'Plateau de Valensole', 'Route de la Lavande', 'lavender'),
      warn(1500, 'tractor'),
      dir(2240, null, ['u', 'Abbaye de Sénanque', '', 4], ['l', 'Gordes', '', 6]),
      brown(2460, 'Abbaye de Sénanque', 'XIIe siècle', 'church'),
      brown(2980, 'Gordes', 'Village perché', 'house'),
      warn(3600, 'bends'),
      town(4190, 'SAULT'),
      street(4360, ['Rue de la Mairie', ''], ['Place de l’Église', '']),
      townend(5100, 'SAULT'),
      km(5360, 'D 943', 'Sault', 1),
    ],
  },
  'pt-lisboa': {
    name: { top: '', main: 'LISBOA', sub: '' },
    list: [
      brown(210, 'Mosteiro dos Jerónimos', 'Belém · UNESCO', 'church'),
      dir(780, null, ['u', 'Centro', '', 6], ['r', 'Ajuda', '', 2], ['l', 'Cascais', '', 25]),
      brown(1340, 'Ponte 25 de Abril', 'Alcântara', 'bridge'),
      dir(2330, null, ['u', 'Baixa', '', 1], ['u', 'Alfama', '', 2], ['r', 'Almada', '', 6]),
      brown(2560, 'Praça do Comércio', 'Terreiro do Paço', 'arch'),
      brown(3230, 'Sé de Lisboa', 'Monumento Nacional', 'church'),
      street(3480, ['Rua de São Tomé', 'ALFAMA']),
      warn(3700, 'tram'),
      brown(4400, 'Panteão Nacional', 'Campo de Santa Clara', 'church'),
      brown(4780, 'Miradouro da Graça', 'Graça', 'mountain'),
    ],
  },
  'hr-dalmacija': {
    name: { style: 'park', top: 'Dubrovačko-neretvanska županija', main: 'PELJEŠAC', sub: 'Dobrodošli · Welcome' },
    list: [
      dir(320, ['D414', 'blue'], ['u', 'Ston', '', 8], ['u', 'Orebić', '', 60], ['r', 'Dubrovnik', '', 55]),
      warn(780, 'rocks', 'ODRON'),
      dir(1140, null, ['u', 'Ston', '', 1], ['l', 'Mali Ston', '', 2]),
      town(1340, 'STON'),
      brown(1550, 'Stonske zidine', 'Walls of Ston', 'castle'),
      townend(2220, 'STON'),
      warn(2420, 'bends'),
      dir(3340, null, ['u', 'Dubrovnik', '', 15], ['r', 'Luka', 'Port', 1]),
      town(4080, 'DUBROVNIK'),
      brown(4190, 'Stari grad', 'Old City · UNESCO', 'castle'),
      dir(4980, null, ['r', 'Trajektna luka', 'Ferry port', 1]),
    ],
  },
  'es-barcelona': {
    name: { top: '', main: 'BARCELONA', sub: 'La Barceloneta' },
    list: [
      dir(300, null, ['u', 'Port Vell', '', 1], ['r', 'Platges', '', 0], ['l', 'Centre ciutat', '', 2]),
      street(780, ['Passeig de Joan de Borbó', 'CIUTAT VELLA']),
      brown(1420, 'La Rambla', 'Ciutat Vella', 'tree'),
      street(1640, ['Carrer del Bisbe', 'CIUTAT VELLA']),
      brown(1860, 'Barri Gòtic', 'Catedral', 'church'),
      brown(2420, 'Arc de Triomf', 'Passeig de Lluís Companys', 'arch'),
      street(2880, ['Passeig de Gràcia', 'L’EIXAMPLE']),
      dir(3070, null, ['u', 'Sagrada Família', '', 1], ['l', 'Park Güell', '', 3]),
      dir(4360, null, ['u', 'Park Güell', '', 1]),
      street(4650, ['Carrer d’Olot', 'GRÀCIA']),
    ],
  },

  /* ------------------------------------------------------------------------ South Asia ---- */
  'np-pokhara': {
    name: { top: 'स्वागतम्', main: 'पोखरा', sub: 'POKHARA' },
    list: [
      dir(280, null, ['u', 'सराङकोट', 'Sarangkot', 6], ['l', 'काठमाडौं', 'Kathmandu', 200], ['r', 'बाग्लुङ', 'Baglung', 72]),
      brown(630, 'फेवा ताल', 'Phewa Lake', 'boat'),
      km(900, 'पोखरा', 'नयाँपुल', '४२', { cap: '#f2c314', capInk: '#14161a' }),
      warn(1500, 'cow'),
      dir(2700, null, ['u', 'घान्द्रुक', 'Ghandruk', 9], ['r', 'नयाँपुल', 'Nayapul', 2]),
      text(3120, 'सावधान', 'झोलुङ्गे पुल'),
      warn(3500, 'rocks', 'पहिरो क्षेत्र'),
      brown(3990, 'घान्द्रुक गाउँ', 'Ghandruk Village · 1940 m', 'house'),
      brown(4860, 'अन्नपूर्ण संरक्षण क्षेत्र', 'Annapurna Conservation Area', 'mountain'),
      brown(5590, 'माछापुच्छ्रे', 'Machhapuchhre View', 'mountain'),
    ],
  },

  /* ------------------------------------------------------------------------ Türkiye, the Levant, the Gulf ---- */
  'tr-cappadocia': {
    name: { top: '', main: 'GÖREME', sub: 'Nüfus 2.000 · Rakım 1100' },
    list: [
      dir(260, null, ['u', 'Ürgüp', '', 7], ['u', 'Nevşehir', '', 11], ['r', 'Avanos', '', 8]),
      brown(620, 'Göreme Açık Hava Müzesi', 'Open Air Museum', 'church'),
      brown(1490, 'Paşabağ Peri Bacaları', 'Fairy Chimneys', 'chimney'),
      warn(2100, 'camel'),
      text(2650, 'BALON KALKIŞ ALANI', 'Balloon take-off field', { bg: '#14509c', ink: '#f6f7f2' }),
      town(3920, 'AVANOS', 'Nüfus 12.000 · Rakım 920', { bg: '#14509c', ink: '#f6f7f2' }),
      brown(4130, 'Kızılırmak', 'Red River', 'bridge'),
      brown(4650, 'Sarıhan Kervansarayı', 'Caravanserai', 'gate'),
      dir(5050, null, ['u', 'Uçhisar', '', 4], ['l', 'Göreme', '', 6]),
      brown(5420, 'Uçhisar Kalesi', 'Uçhisar Castle', 'chimney'),
    ],
  },
  'tr-istanbul': {
    name: { top: '', main: 'İSTANBUL', sub: 'Boğaziçi · Avrupa Yakası' },
    list: [
      dir(300, null, ['u', 'Ortaköy', '', 1], ['u', 'Beşiktaş', '', 3], ['r', 'Sarıyer', '', 12]),
      brown(1290, 'Rumeli Hisarı', 'Rumeli Fortress', 'castle'),
      warn(1050, 'walker'),
      dir(1880, null, ['u', 'Balat', '', 3], ['u', 'Eminönü', '', 5], ['r', 'Taksim', '', 4]),
      street(2300, ['Vodina Caddesi', 'BALAT'], ['Yıldırım Caddesi', 'BALAT']),
      dir(3060, null, ['u', 'Galata Köprüsü', '', 1], ['r', 'Karaköy', '', 1]),
      street(4090, ['Galip Dede Caddesi', 'BEYOĞLU'], ['Büyük Hendek Caddesi', 'BEYOĞLU']),
      brown(4270, 'Galata Kulesi', 'Galata Tower', 'tower'),
      dir(4900, null, ['u', 'Sultanahmet', '', 1], ['r', 'Ayasofya', '', 1], ['r', 'Topkapı Sarayı', '', 1]),
      street(5110, ['Divanyolu Caddesi', 'FATİH']),
      brown(5590, 'Sultanahmet Camii', 'Blue Mosque', 'mosque'),
    ],
  },
  'jo-wadirum': {
    name: { style: 'park', top: 'أهلاً وسهلاً', main: 'وادي رم', sub: 'WADI RUM' },
    list: [
      dir(330, null, ['u', 'قرية رم', 'Rum Village', 1], ['l', 'العقبة', 'Aqaba', 60], ['r', 'البتراء', 'Petra', 105]),
      brown(900, 'محمية وادي رم', 'Wadi Rum Protected Area', 'mountain'),
      brown(1130, 'مركز الزوار', 'Visitor Centre', 'house'),
      town(1300, 'قرية رم', 'Rum Village', { bg: '#10509c', ink: '#f6f7f2' }),
      warn(1950, 'camel'),
      brown(2200, 'أعمدة الحكمة السبعة', 'Seven Pillars of Wisdom', 'rock'),
      brown(2390, 'عين لورنس', 'Lawrence’s Spring', 'spring'),
      brown(3710, 'جسر أم فروث', 'Um Fruth Rock Bridge', 'arch'),
      dir(4650, null, ['u', 'المخيمات', 'Camps', 1]),
    ],
  },
  'ae-dubai': {
    name: { top: 'أهلاً بكم في', main: 'دبي', sub: 'DUBAI' },
    list: [
      street(260, ['شارع بني ياس', 'BANIYAS ROAD'], ['شارع الفهيدي', 'AL FAHIDI STREET']),
      dir(620, null, ['u', 'حي الفهيدي', 'Al Fahidi', 1], ['r', 'ديرة', 'Deira', 2], ['l', 'المطار', 'Airport', 6]),
      brown(1000, 'حي الفهيدي التاريخي', 'Al Fahidi Historical District', 'tower'),
      dir(2140, null, ['u', 'سوق الذهب', 'Gold Souk', 1], ['u', 'سوق التوابل', 'Spice Souk', 1]),
      dir(2860, ['E 11', 'e'], ['u', 'وسط مدينة دبي', 'Downtown Dubai', 8], ['u', 'أبوظبي', 'Abu Dhabi', 140], ['r', 'الشارقة', 'Sharjah', 15]),
      street(3360, ['شارع الشيخ زايد', 'SHEIKH ZAYED ROAD']),
      dir(4440, null, ['u', 'حتا', 'Hatta', 110], ['l', 'العين', 'Al Ain', 130]),
      warn(4580, 'camel'),
      brown(5300, 'محمية دبي الصحراوية', 'Desert Conservation Reserve', 'tree'),
      warn(5940, 'camel'),
    ],
  },

  /* ------------------------------------------------------------------------ India ---- */
  'in-kerala': {
    font: 'mlym',
    name: { top: 'കേരളം', main: 'ഫോർട്ട് കൊച്ചി', sub: 'FORT KOCHI' },
    list: [
      dir(260, null, ['u', 'ആലപ്പുഴ', 'Alappuzha', 53], ['r', 'എറണാകുളം', 'Ernakulam', 12]),
      warn(640, 'walker'),
      km(910, 'NH 66', 'ആലപ്പുഴ', 48, { cap: '#f2c314', capInk: '#14161a' }),
      brown(1150, 'വേമ്പനാട് കായൽ', 'Vembanad Lake', 'boat'),
      warn(1640, 'children', 'സ്കൂൾ'),
      text(2150, 'സാവധാനം', 'GO SLOW'),
      dir(2660, null, ['u', 'കുട്ടനാട്', 'Kuttanad', 5], ['r', 'ചങ്ങനാശ്ശേരി', 'Changanassery', 25]),
      brown(4230, 'പുന്നമട കായൽ', 'Punnamada Lake', 'boat'),
      km(5100, 'NH 66', 'കൊല്ലം', 82, { cap: '#f2c314', capInk: '#14161a' }),
      brown(5480, 'അമ്പലപ്പുഴ ക്ഷേത്രം', 'Ambalappuzha Temple', 'gate'),
    ],
  },
};
