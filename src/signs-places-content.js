// Road signs of the destinations, by country. Shared by tools/make-signs.mjs (which paints the atlases)
// and src/signs-road.js (which builds and places them). Real public place names only; no businesses.
// The countries of Europe, the Americas, Africa, Oceania and the Middle East are in signs-places-world.js.
//
// A place has `name` (the board at the start of the route) and `list`: [at metres, type, data].
//   dir    { rows: [[arrow 'l'|'u'|'r', local, latin, km]] }   guide board in the country's colours
//   brown  { main, sub, art }                                  tourist sign
//   warn   { art, plate }                                      warning sign, optional plate under it
//   text   { main, sub }                                       small text board
//   street { a: [local, latin], b: [local, latin] }            crossed street-name blades
//   km     { road, to, n }                                     kilometre stone
import * as W from './signs-places-world.js';

// font key -> [Google Fonts family, weight] (added to the fonts of signs-content.js)
export const PLACE_FONTS = {
  thai: ['Noto Sans Thai', 700],
  deva: ['Noto Sans Devanagari', 700],
  hans: ['Noto Sans SC', 700],
  hang: ['Noto Sans KR', 700],
  arab: ['Noto Sans Arabic', 700],
  mlym: ['Noto Sans Malayalam', 700],
  greek: ['Roboto Condensed', 700],
  sans: ['Noto Sans', 700], // the dotted letters of the Western Desert languages
};

// look of each country's signs
export const COUNTRY = {
  vn: { font: 'barlowb', latin: 'barlow', board: '#10509c', ink: '#ffffff', warn: 'vn', brown: '#10509c', plate: '#163f86', upper: true },
  cn: { font: 'hans', latin: 'barlowb', board: '#0b4ea6', ink: '#ffffff', warn: 'cn', brown: '#6d4526', plate: '#0b4ea6' },
  kr: { font: 'hang', latin: 'barlowb', board: '#134a9e', ink: '#ffffff', warn: 'kr', brown: '#6d4526', plate: '#134a9e' },
  th: { font: 'thai', latin: 'barlowb', board: '#0b6a43', ink: '#ffffff', warn: 'diamond', brown: '#6d4526', plate: '#17479a' },
  id: { font: 'barlowb', latin: 'barlow', board: '#0b6a43', ink: '#ffffff', warn: 'diamond', brown: '#6d4526', plate: '#0b6a43' },
  sg: { font: 'barlowb', latin: 'barlow', board: '#0b6346', ink: '#ffffff', warn: null, brown: '#6d4526', plate: '#0b5e3e' },
  in: { font: 'deva', latin: 'barlowb', board: '#0b6a43', ink: '#ffffff', warn: 'triangle', brown: '#6d4526', plate: '#1a4f9a' },
  gb: { font: 'barlowb', latin: 'barlow', board: '#00703c', ink: '#ffffff', warn: 'triangle', brown: '#6d4526', plate: '#f4f4ee', plateStyle: 'gb', mph: true, speeds: [20, 30, 40] },
  ...W.COUNTRY,
};

// speed limits painted for a country that does not list its own (mph ones for the UK)
export const SPEEDS_KMH = [20, 25, 30, 35, 40, 45, 50, 60, 70, 80];
export const speedsOf = (cc) => COUNTRY[cc].speeds || SPEEDS_KMH;

const dir = (at, ...rows) => [at, 'dir', { rows }];
const brown = (at, main, sub, art) => [at, 'brown', { main, sub, art }];
const warn = (at, art, plate) => [at, 'warn', { art, plate }];
const text = (at, main, sub) => [at, 'text', { main, sub }];
const street = (at, a, b) => [at, 'street', { a, b }];
const km = (at, road, to, n) => [at, 'km', { road, to, n }];

export const PLACE_SIGNS = {
  /* ------------------------------------------------------------------------ Việt Nam ---- */
  'vn-halong': {
    name: { top: 'QUẢNG NINH', main: 'HẠ LONG', sub: 'Kính chào quý khách' },
    list: [
      dir(260, ['u', 'Bãi Cháy', '', 4], ['r', 'Hòn Gai', '', 6], ['l', 'Cảng Tuần Châu', '', 2]),
      warn(620, 'walker'),
      km(820, 'QL 18', 'Hạ Long', 6),
      brown(1180, 'Núi Bài Thơ', 'Di tích thắng cảnh', 'mountain'),
      street(1500, ['Đường Trần Quốc Nghiễn', ''], ['Đường Lê Thánh Tông', '']),
      warn(2250, 'children', 'TRƯỜNG HỌC'),
      dir(2780, ['u', 'Cầu Bãi Cháy', '', 1], ['r', 'Cẩm Phả', '', 30]),
      street(4150, ['Đường Hạ Long', ''], ['Đường Vườn Đào', '']),
      brown(4750, 'Vịnh Hạ Long', 'Di sản thiên nhiên thế giới', 'boat'),
      dir(5250, ['u', 'Hà Nội', '', 155], ['r', 'Móng Cái', '', 180]),
      km(5700, 'QL 18', 'Cẩm Phả', 24),
    ],
  },
  'vn-sapa': {
    name: { top: 'LÀO CAI', main: 'SA PA', sub: 'Kính chào quý khách' },
    list: [
      dir(360, ['u', 'Bản Tả Van', '', 10], ['r', 'Lào Cai', '', 32], ['l', 'Lai Châu', '', 72]),
      text(700, 'ĐI CHẬM', 'Sương mù dày'),
      warn(1150, 'bends'),
      km(1420, 'QL 4D', 'Sa Pa', 2),
      brown(1850, 'Thung lũng Mường Hoa', 'Ruộng bậc thang', 'mountain'),
      warn(2500, 'cow'),
      warn(2950, 'steep', 'DỐC 10%'),
      brown(3250, 'Bản Tả Van', 'Du lịch cộng đồng', 'house'),
      warn(3900, 'children'),
      text(4500, 'CẦU YẾU', 'Đi từng xe một'),
      brown(5150, 'Đỉnh Fansipan', 'Nóc nhà Đông Dương · 3.143 m', 'mountain'),
    ],
  },
  'vn-danang': {
    name: { top: 'BÃI BIỂN MỸ KHÊ', main: 'ĐÀ NẴNG', sub: 'Kính chào quý khách' },
    list: [
      dir(330, ['u', 'Bán đảo Sơn Trà', '', 6], ['l', 'Cầu Rồng', '', 2], ['r', 'Hội An', '', 30]),
      street(720, ['Võ Nguyên Giáp', ''], ['Phạm Văn Đồng', '']),
      warn(1250, 'walker'),
      brown(1750, 'Bán đảo Sơn Trà', 'Khu bảo tồn thiên nhiên', 'mountain'),
      warn(2050, 'monkey', 'CHÚ Ý KHỈ'),
      dir(2520, ['u', 'Cầu Rồng', '', 1], ['r', 'Sân bay', '', 4]),
      street(3500, ['Bạch Đằng', ''], ['Lê Duẩn', '']),
      brown(4050, 'Bảo tàng Điêu khắc Chăm', 'Di sản văn hóa', 'house'),
      street(4700, ['Trần Phú', ''], ['Hùng Vương', '']),
      dir(5200, ['u', 'Ngũ Hành Sơn', '', 9], ['r', 'Huế', '', 100]),
    ],
  },
  'vn-saigon': {
    name: { top: 'XIN CHÀO', main: 'TP. HỒ CHÍ MINH', sub: 'Kính chào quý khách' },
    list: [
      street(300, ['Tôn Đức Thắng', ''], ['Hàm Nghi', '']),
      dir(700, ['u', 'Đồng Khởi', '', 1], ['l', 'Chợ Bến Thành', '', 2], ['r', 'Thủ Đức', '', 12]),
      street(1150, ['Đồng Khởi', ''], ['Lê Duẩn', '']),
      brown(1500, 'Bưu điện Thành phố', 'Công trình kiến trúc', 'house'),
      street(2050, ['Nguyễn Huệ', ''], ['Lê Lợi', '']),
      warn(2600, 'walker'),
      brown(3000, 'Chợ Bến Thành', 'Điểm tham quan', 'house'),
      street(3850, ['Pasteur', ''], ['Nguyễn Trãi', '']),
      warn(4400, 'children', 'TRƯỜNG HỌC'),
      dir(5100, ['u', 'Sân bay Tân Sơn Nhất', '', 8], ['l', 'Chợ Lớn', '', 6]),
    ],
  },
  'vn-dalat': {
    name: { top: 'LÂM ĐỒNG', main: 'ĐÀ LẠT', sub: 'Thành phố ngàn hoa' },
    list: [
      km(280, 'QL 20', 'Đà Lạt', 6),
      warn(520, 'bends'),
      warn(900, 'deer', 'THÚ RỪNG'),
      dir(1400, ['u', 'Hồ Xuân Hương', '', 3], ['r', 'Trại Mát', '', 7], ['l', 'Đức Trọng', '', 30]),
      brown(1900, 'Làng hoa', 'Vườn hoa Đà Lạt', 'flower'),
      street(2500, ['Trần Quốc Toản', ''], ['Hồ Tùng Mậu', '']),
      brown(3100, 'Hồ Xuân Hương', 'Danh thắng quốc gia', 'boat'),
      brown(3550, 'Ga Đà Lạt', 'Di tích kiến trúc', 'house'),
      street(4500, ['Trần Hưng Đạo', ''], ['Quang Trung', '']),
      dir(5300, ['u', 'Chợ Đà Lạt', '', 1], ['r', 'Nha Trang', '', 135]),
    ],
  },
  'vn-haivan': {
    name: { top: 'ĐÀ NẴNG', main: 'ĐÈO HẢI VÂN', sub: 'Lái xe cẩn thận' },
    list: [
      dir(300, ['u', 'Lăng Cô', '', 21], ['u', 'Huế', '', 90], ['r', 'Hầm Hải Vân', '', 2]),
      km(560, 'QL 1', 'Lăng Cô', 20),
      warn(800, 'steep', 'DỐC 10%'),
      warn(1200, 'bends', 'ĐƯỜNG ĐÈO'),
      text(1800, 'ĐI CHẬM', 'Cua nguy hiểm'),
      warn(2150, 'rocks'),
      brown(2500, 'Hải Vân Quan', 'Di tích lịch sử quốc gia', 'gate'),
      text(3050, 'CHÚ Ý', 'Sương mù trên đèo'),
      warn(3550, 'steep', 'DỐC 10%'),
      warn(4050, 'curve'),
      km(4600, 'QL 1', 'Lăng Cô', 4),
      brown(5100, 'Đầm Lập An', 'Vịnh Lăng Cô', 'boat'),
      dir(5450, ['u', 'Huế', '', 68], ['r', 'Bãi biển Lăng Cô', '', 1]),
    ],
  },
  'vn-hoian': {
    name: { top: 'ĐÔ THỊ CỔ', main: 'HỘI AN', sub: 'Di sản văn hóa thế giới' },
    list: [
      dir(320, ['u', 'Phố cổ', '', 4], ['r', 'Cửa Đại', '', 2], ['l', 'Đà Nẵng', '', 30]),
      brown(700, 'Rừng dừa Bảy Mẫu', 'Du lịch sinh thái', 'boat'),
      warn(1250, 'cow'),
      warn(1900, 'children', 'TRƯỜNG HỌC'),
      text(2400, 'PHỐ ĐI BỘ', 'Xe máy đi chậm'),
      street(2750, ['Phan Châu Trinh', ''], ['Hai Bà Trưng', '']),
      brown(3850, 'Sông Hoài', 'Bến thuyền', 'boat'),
      street(4400, ['Bạch Đằng', ''], ['Trần Phú', '']),
      dir(5300, ['u', 'Cẩm Nam', '', 1], ['r', 'Mỹ Sơn', '', 40]),
    ],
  },

  /* ------------------------------------------------------------------------ China ---- */
  'cn-greatwall': {
    name: { top: '怀柔区', main: '慕田峪长城', sub: 'MUTIANYU GREAT WALL' },
    list: [
      dir(360, ['u', '慕田峪长城', 'MUTIANYU GREAT WALL', 6], ['r', '怀柔城区', 'HUAIROU', 18], ['l', '北京', 'BEIJING', 75]),
      warn(800, 'walker', '减速慢行'),
      street(1150, ['慕田峪村', 'MUTIANYU CUN'], ['环山路', 'HUANSHAN LU']),
      warn(1700, 'bends'),
      brown(2650, '黄花城水长城', 'HUANGHUACHENG GREAT WALL', 'gate'),
      warn(3300, 'rocks', '注意落石'),
      brown(3950, '慕田峪长城', 'WORLD CULTURAL HERITAGE', 'gate'),
      warn(4600, 'steep', '陡坡慢行'),
      text(5150, '禁止烟火', 'NO OPEN FIRE'),
      dir(5750, ['u', '雁栖湖', 'YANQI LAKE', 15], ['r', '渤海镇', 'BOHAI TOWN', 12]),
    ],
  },
  'cn-guilin': {
    name: { top: '广西桂林', main: '阳朔县', sub: 'YANGSHUO COUNTY' },
    list: [
      dir(380, ['u', '阳朔西街', 'WEST STREET', 6], ['r', '兴坪', 'XINGPING', 27], ['l', '桂林', 'GUILIN', 65]),
      brown(900, '漓江风景名胜区', 'LI RIVER SCENIC AREA', 'boat'),
      warn(1600, 'cow'),
      warn(2200, 'children', '减速慢行'),
      brown(2750, '遇龙河', 'YULONG RIVER', 'boat'),
      street(3900, ['西街', 'XI JIE'], ['蟠桃路', 'PANTAO LU']),
      warn(4400, 'walker'),
      dir(4950, ['u', '月亮山', 'MOON HILL', 7], ['r', '高田', 'GAOTIAN', 6]),
      brown(5500, '月亮山', 'MOON HILL', 'mountain'),
    ],
  },
  'cn-shanghai': {
    name: { top: '欢迎您来到', main: '上海市', sub: 'SHANGHAI' },
    list: [
      street(300, ['武康路', 'WUKANG RD'], ['淮海中路', 'HUAIHAI RD (M)']),
      warn(900, 'walker'),
      text(1450, '禁止鸣笛', 'NO HONKING'),
      street(1900, ['兴业路', 'XINGYE RD'], ['马当路', 'MADANG RD']),
      dir(2400, ['u', '外滩', 'THE BUND', 1], ['l', '南京东路', 'NANJING RD (E)', 1], ['r', '陆家嘴', 'LUJIAZUI', 3]),
      street(2950, ['中山东一路', 'ZHONGSHAN RD (E-1)'], ['南京东路', 'NANJING RD (E)']),
      brown(3400, '外滩', 'THE BUND', 'house'),
      brown(4200, '陆家嘴观景', 'LUJIAZUI VIEW', 'boat'),
      dir(4900, ['u', '十六铺码头', 'SHILIUPU WHARF', 1], ['r', '豫园', 'YU GARDEN', 1]),
    ],
  },

  /* ------------------------------------------------------------------------ Korea ---- */
  'kr-seoul': {
    name: { top: '서울특별시', main: '광화문', sub: 'Gwanghwamun' },
    list: [
      dir(380, ['u', '경복궁', 'Gyeongbokgung Palace', 1], ['l', '독립문', 'Dongnimmun', 2], ['r', '동대문', 'Dongdaemun', 4]),
      street(800, ['세종대로', 'Sejong-daero'], ['새문안로', 'Saemunan-ro']),
      brown(1250, '북촌한옥마을', 'Bukchon Hanok Village', 'house'),
      warn(1700, 'children', '어린이보호구역'),
      text(2150, '천천히', 'SLOW'),
      brown(2550, '청계천', 'Cheonggyecheon Stream', 'boat'),
      dir(3000, ['u', '명동', 'Myeong-dong', 1], ['l', '시청', 'City Hall', 1], ['r', '종로', 'Jongno', 1]),
      street(3600, ['명동길', 'Myeongdong-gil'], ['남대문로', 'Namdaemun-ro']),
      brown(4200, '남산공원', 'Namsan Park', 'mountain'),
      dir(4750, ['u', '여의도', 'Yeouido', 5], ['l', '강남', 'Gangnam', 6], ['r', '잠실', 'Jamsil', 11]),
      brown(5400, '한강공원', 'Hangang Park', 'boat'),
    ],
  },

  /* ------------------------------------------------------------------------ Thailand ---- */
  'th-krabi': {
    name: { top: 'จังหวัดกระบี่', main: 'อ่าวนาง', sub: 'Ao Nang' },
    list: [
      dir(360, ['u', 'เมืองกระบี่', 'Krabi Town', 18], ['r', 'สนามบินกระบี่', 'Krabi Airport', 30], ['l', 'หาดนพรัตน์ธารา', 'Noppharat Thara Beach', 3]),
      brown(900, 'หาดอ่าวนาง', 'Ao Nang Beach', 'boat'),
      warn(1450, 'curve'),
      text(2100, 'ลดความเร็ว', 'SLOW DOWN'),
      brown(2600, 'ป่าชายเลน', 'Mangrove Forest', 'tree'),
      warn(3100, 'monkey', 'ระวังลิง'),
      brown(3750, 'หาดไร่เลย์', 'Railay Beach', 'mountain'),
      warn(4400, 'children', 'เขตโรงเรียน'),
      brown(4850, 'ถนนคนเดินกระบี่', 'Walking Street', 'house'),
      dir(5450, ['u', 'ตรัง', 'Trang', 130], ['l', 'ภูเก็ต', 'Phuket', 170]),
    ],
  },
  'th-bangkok': {
    name: { top: 'กรุงเทพมหานคร', main: 'เยาวราช', sub: 'Yaowarat' },
    list: [
      street(300, ['ถนนเยาวราช', 'Yaowarat Road'], ['ถนนเจริญกรุง', 'Charoen Krung Road']),
      dir(850, ['u', 'พระบรมมหาราชวัง', 'Grand Palace', 2], ['r', 'สยาม', 'Siam', 4], ['l', 'สะพานพุทธ', 'Memorial Bridge', 1]),
      street(1500, ['ถนนราชดำเนินกลาง', 'Ratchadamnoen Klang Road'], ['ถนนตะนาว', 'Tanao Road']),
      text(2100, 'ลดความเร็ว', 'SLOW DOWN'),
      brown(2650, 'วัดพระแก้ว', 'Temple of the Emerald Buddha', 'gate'),
      street(3100, ['ถนนหน้าพระลาน', 'Na Phra Lan Road'], ['ถนนมหาราช', 'Maha Rat Road']),
      brown(3700, 'แม่น้ำเจ้าพระยา', 'Chao Phraya River', 'boat'),
      warn(4400, 'walker'),
      dir(4950, ['u', 'สุขุมวิท', 'Sukhumvit', 3], ['l', 'สีลม', 'Si Lom', 2], ['r', 'ดอนเมือง', 'Don Mueang', 24]),
    ],
  },

  /* ------------------------------------------------------------------------ Indonesia, Singapore ---- */
  'id-bali': {
    name: { top: 'SELAMAT DATANG DI', main: 'UBUD', sub: 'Gianyar · Bali' },
    list: [
      dir(380, ['u', 'Tegallalang', '', 10], ['l', 'Denpasar', '', 25], ['r', 'Gianyar', '', 10]),
      text(800, 'HATI-HATI', 'Ada upacara adat'),
      brown(1450, 'Jatiluwih', 'Sawah Terasering · Warisan Dunia', 'mountain'),
      warn(2000, 'bends'),
      warn(2850, 'monkey', 'AWAS MONYET'),
      brown(3300, 'Wenara Wana', 'Monkey Forest', 'tree'),
      brown(3700, 'Pura Ulun Danu Beratan', 'Danau Beratan', 'gate'),
      warn(4300, 'children', 'KURANGI KECEPATAN'),
      dir(4800, ['u', 'Bedugul', '', 4], ['l', 'Tabanan', '', 30], ['r', 'Singaraja', '', 30]),
    ],
  },
  'sg-marina': {
    name: { top: 'SINGAPORE', main: 'Katong', sub: 'Joo Chiat Heritage Town' },
    list: [
      street(300, ['East Coast Road', ''], ['Joo Chiat Road', '']),
      dir(850, ['u', 'City', '', 5], ['r', 'Changi Airport', '', 13], ['l', 'Geylang', '', 2]),
      brown(1400, 'Boat Quay', 'Singapore River', 'boat'),
      street(2000, ['Boat Quay', ''], ['South Bridge Road', '']),
      brown(2550, 'Lau Pa Sat', 'National Monument', 'house'),
      street(2950, ['Raffles Quay', ''], ['Boon Tat Street', '']),
      dir(3350, ['u', 'Marina Bay', '', 1], ['r', 'Sentosa', '', 6], ['l', 'Orchard Road', '', 3]),
      street(3900, ['Bayfront Avenue', ''], ['Raffles Avenue', '']),
      brown(4600, 'Gardens by the Bay', 'Bay South', 'tree'),
      dir(5100, ['u', 'Marina Barrage', '', 2], ['r', 'Changi Airport', '', 18]),
    ],
  },

  /* ------------------------------------------------------------------------ India ---- */
  'in-agra': {
    name: { top: 'उत्तर प्रदेश', main: 'आगरा', sub: 'AGRA' },
    list: [
      dir(380, ['u', 'ताजमहल', 'Taj Mahal', 4], ['l', 'दिल्ली', 'Delhi', 230], ['r', 'फतेहपुर सीकरी', 'Fatehpur Sikri', 37]),
      km(800, 'NH 19', 'आगरा', 4),
      warn(1150, 'cow'),
      text(1600, 'धीरे चलें', 'GO SLOW'),
      brown(2450, 'ताजमहल', 'Taj Mahal', 'gate'),
      warn(3000, 'walker'),
      brown(3500, 'यमुना नदी', 'Yamuna River', 'boat'),
      brown(4200, 'मेहताब बाग़', 'Mehtab Bagh', 'tree'),
      warn(4700, 'children', 'विद्यालय'),
      dir(5450, ['u', 'आगरा किला', 'Agra Fort', 6], ['l', 'मथुरा', 'Mathura', 55]),
      km(5900, 'NH 19', 'मथुरा', 52),
    ],
  },
  'in-jaipur': {
    name: { top: 'राजस्थान', main: 'जयपुर', sub: 'JAIPUR' },
    list: [
      dir(380, ['u', 'हवा महल', 'Hawa Mahal', 2], ['l', 'अजमेर', 'Ajmer', 135], ['r', 'आगरा', 'Agra', 240]),
      km(800, 'NH 48', 'जयपुर', 3),
      text(1400, 'धीरे चलें', 'GO SLOW'),
      warn(2000, 'cow'),
      brown(2600, 'हवा महल', 'Hawa Mahal', 'house'),
      brown(3200, 'सिटी पैलेस', 'City Palace', 'gate'),
      brown(3900, 'जल महल', 'Jal Mahal', 'boat'),
      warn(4500, 'bends'),
      dir(5100, ['u', 'आमेर किला', 'Amber Fort', 3], ['r', 'दिल्ली', 'Delhi', 260]),
      km(5600, 'NH 48', 'आमेर', 1),
    ],
  },

  /* ------------------------------------------------------------------------ United Kingdom ---- */
  'gb-london': {
    name: { top: 'ROYAL BOROUGH', main: 'Notting Hill', sub: 'W11' },
    list: [
      street(280, ['PORTOBELLO ROAD', 'W11'], ['WESTBOURNE GROVE', 'W11']),
      dir(820, ['u', 'West End', '', 2], ['l', 'Paddington', '', 1], ['r', 'Kensington', '', 1]),
      street(1150, ['SHAFTESBURY AVENUE', 'W1'], ['WARDOUR STREET', 'W1']),
      warn(1750, 'walker'),
      street(1960, ['TRAFALGAR SQUARE', 'WC2'], ['STRAND', 'WC2']),
      street(2550, ['WHITEHALL', 'SW1'], ['DOWNING STREET', 'SW1']),
      street(3150, ['PARLIAMENT SQUARE', 'SW1'], ['BRIDGE STREET', 'SW1']),
      brown(3700, 'South Bank', 'Riverside Walk', 'boat'),
      dir(4300, ['u', 'Tower Bridge', '', 1], ['r', 'The City', '', 1]),
      street(5000, ['SHAD THAMES', 'SE1'], ['GAINSFORD STREET', 'SE1']),
    ],
  },

  ...W.PLACE_SIGNS,
};

// which country's artwork a destination uses
export const countryOf = (id) => id.slice(0, 2);

/* ---------------------------------------------------------------- the plates a country needs ---- */
// One entry per painted cell: {id, kind, shape, w, h, ...data}; sizes are metres. Both the painter
// (atlas cell) and the runtime (plate geometry) read the same list.
const WARN_SIZE = { triangle: ['triangle', 0.95, 0.84], diamond: ['diamond', 0.9, 0.9] };
const NAME_SIZE = { board: [3.4, 1.25], white: [2.8, 1.05], french: [2.4, 0.9], gael: [3.2, 1.25], park: [3.4, 1.35], cz: [2.1, 1.3] };
// speed limit plate of each national style
const SPEED_SIZE = { eu: ['circle', 0.8, 0.8], arabic: ['circle', 0.8, 0.8], br: ['circle', 0.8, 0.8], us: ['rect', 0.62, 0.8], ca: ['rect', 0.62, 0.76], au: ['rect', 0.66, 0.86], mx: ['rect', 0.76, 0.76], pe: ['rect', 0.66, 0.9] };

export function speedSpec(cc, v) {
  const style = COUNTRY[cc].speed || 'eu';
  const [shape, w, h] = SPEED_SIZE[style];
  return { id: `${cc}|speed${v}`, kind: 'speed', style, shape, w, h, cc, v: String(v) };
}

export function plates(placeId, type, data, index) {
  const cc = countryOf(placeId), look = COUNTRY[cc], id = `${placeId}|${index}`, place = PLACE_SIGNS[placeId];
  const one = (suffix, kind, shape, w, h, extra = {}) => ({ id: `${id}${suffix}`, kind, shape, w, h, cc, font: place.font, latinFont: place.latinFont, ...data, ...extra });
  const rows = data.rows?.length || 0;
  switch (type) {
    case 'name': {
      const style = data.style || look.name || 'board';
      return [one('', 'name', 'rect', ...NAME_SIZE[style], { style })];
    }
    case 'town':
    case 'townend': {
      const style = look.name === 'french' || look.name === 'white' || look.name === 'gael' ? look.name : 'white';
      return [one('', 'town', 'rect', 2.2, data.sub ? 0.82 : 0.66, { style: cc === 'gb' ? 'gael' : style, end: type === 'townend' })];
    }
    case 'dir': return [one('', 'dir', 'rect', 3.2, 0.28 + rows * (data.rows.some((r) => r[2] || r[3]) ? 0.54 : 0.42) + (data.road ? 0.34 : 0))];
    case 'brown': return [one('', 'brown', 'rect', 2.5, 0.86)];
    case 'warn': {
      const [shape, w, h] = WARN_SIZE[look.warn === 'diamond' ? 'diamond' : 'triangle'];
      const list = [one('', 'warn', shape, w, h)];
      if (data.plate) list.push(one('p', 'plate', 'rect', Math.max(w, 1.05), 0.34));
      return list;
    }
    case 'text': return [one('', 'text', 'rect', 1.6, 0.82)];
    case 'street': {
      const keys = data.b ? ['a', 'b'] : ['a'];
      return keys.map((k) => one(k, 'street', 'rect', 1.05, keys.length > 1 ? 0.25 : 0.32, { text: data[k][0], latin: data[k][1], single: keys.length === 1 }));
    }
    case 'km': return [one('', 'km', 'stele', 0.44, 0.8)];
    case 'hike':
    case 'cycle': return data.rows.map(([name, time, way], i) => one(`h${i}`, 'blade', way === 'l' ? 'arrowL' : 'arrowR', 0.98, 0.21, { name, time, way, cycle: type === 'cycle' }));
    case 'paddestoel': return [one('', 'paddestoel', 'rect', 0.46, 0.24)];
    case 'marker': return [one('', 'marker', 'rect', 0.42, 0.44)];
    case 'corner': return [one('', 'corner', 'rect', 0.3, 0.62)];
    case 'oneway': return [one('', 'oneway', 'rect', 0.92, 0.32)];
    case 'parking': return [one('', 'parking', 'rect', 0.46, 0.62)];
    case 'passing': return [one('', 'passing', 'diamond', 0.82, 0.82)];
    default: throw new Error(`unknown sign type ${type}`);
  }
}

export function countryPlates(cc) {
  const list = speedsOf(cc).map((v) => speedSpec(cc, v));
  for (const [placeId, place] of Object.entries(PLACE_SIGNS)) {
    if (countryOf(placeId) !== cc) continue;
    list.push(...plates(placeId, 'name', place.name, 'name'));
    place.list.forEach(([, type, data], i) => list.push(...plates(placeId, type, data, i)));
  }
  return list;
}
export const COUNTRIES = Object.keys(COUNTRY);
