// Catalogue of every sign in the game: wording, look and real-world size.
// Shared by tools/make-signs.mjs (which paints the atlases) and src/signs.js (which builds the signs).
// All businesses are invented. Place names on road signs are real public places.

// font key -> [Google Fonts family, weight]
export const FONTS = {
  lobster: ['Lobster', 400], yellowtail: ['Yellowtail', 400], alfa: ['Alfa Slab One', 400], limelight: ['Limelight', 400],
  oswald: ['Oswald', 600], oswaldr: ['Oswald', 400], bebas: ['Bebas Neue', 400], playfair: ['Playfair Display', 800],
  josefin: ['Josefin Sans', 600], overpass: ['Overpass', 800], overpassb: ['Overpass', 700], caveat: ['Caveat', 700],
  cinzel: ['Cinzel', 700], cormorant: ['Cormorant Garamond', 700], abril: ['Abril Fatface', 400], dancing: ['Dancing Script', 700],
  barlow: ['Barlow Semi Condensed', 600], barlowb: ['Barlow Semi Condensed', 700], amatic: ['Amatic SC', 700],
  righteous: ['Righteous', 400], pacifico: ['Pacifico', 400],
  noto: ['Noto Sans JP', 700], notob: ['Noto Sans JP', 900], notom: ['Noto Sans JP', 500], mincho: ['Noto Serif JP', 700],
  yuji: ['Yuji Syuku', 400], dela: ['Dela Gothic One', 400], maru: ['M PLUS Rounded 1c', 800], yusei: ['Yusei Magic', 400],
  // thin fonts whose centre lines become neon tubing
  nscript: ['Sacramento', 400], nsans: ['Josefin Sans', 100], njp: ['M PLUS Rounded 1c', 100], ndeco: ['Poiret One', 400],
};

/* ---------------------------------------------------------------- shop fascias (480 x 104) ---- */
// style: wood | enamel | metal | box | stone | letters (cut-out letters on the wall, no board)
// light: lamps (lamps above) | box (lit from inside) | glow (only the letters) | none
const F = (id, style, bg, fg, ac, text, font, extra = {}) => ({ id, style, bg, fg, ac, text, font, ...extra });

export const FASCIA = {
  usa: [
    F('us_diner', 'enamel', '#a91f28', '#fff1cf', '#f2c14e', 'Sunny Side Diner', 'lobster', { sub: 'BREAKFAST ALL DAY · EST. 1964', icon: 'sun', light: 'lamps' }),
    F('us_hardware', 'wood', '#2f4b3a', '#ecd9a0', '#ecd9a0', "MARLOW'S HARDWARE", 'alfa', { sub: 'TOOLS · PAINT · KEYS CUT', light: 'lamps' }),
    F('us_books', 'wood', '#152646', '#e9c66b', '#e9c66b', 'Blue Heron Books', 'playfair', { sub: 'NEW & SECOND-HAND', icon: 'book', light: 'lamps' }),
    F('us_surf', 'wood', '#e9e2cd', '#0f6f78', '#e2673d', 'CORAL REEF SURF CO.', 'righteous', { sub: 'BOARDS · RENTALS · LESSONS', icon: 'wave', light: 'none', worn: 0.8 }),
    F('us_bakery', 'letters', '#000000', '#6b3f22', '#b5752f', 'Luna & Pearl Bakery', 'yellowtail', { light: 'none', lettersBack: '#3c2112' }),
    F('us_tacos', 'box', '#ffcf3d', '#b3261e', '#1f6b45', 'PALOMA TACOS', 'alfa', { sub: 'TORTILLAS HECHAS A MANO', icon: 'palm', light: 'box' }),
    F('us_barber', 'enamel', '#10233f', '#f3efe4', '#c8333c', 'ACE BARBER SHOP', 'oswald', { sub: 'HOT TOWEL SHAVES · WALK-INS', icon: 'scissors', light: 'lamps' }),
    F('us_cafe', 'wood', '#5a2a1c', '#f4e6c3', '#d99a4e', 'La Palmita Café', 'lobster', { sub: 'CUBAN COFFEE & PASTELITOS', icon: 'cup', light: 'lamps' }),
    F('us_records', 'box', '#181818', '#f4f1e8', '#e2542f', 'VELVET VINYL', 'bebas', { sub: 'RECORDS · TAPES · TURNTABLES', icon: 'disc', light: 'box' }),
    F('us_deli', 'metal', 'black', '#e8e4da', '#c33b2f', 'NORTHGATE DELI', 'oswald', { sub: 'SANDWICHES · GROCERIES · ICE', light: 'lamps' }),
    F('us_bank', 'stone', '#b9b0a0', '#2d2a25', '#8a7a52', 'CALLOWAY SAVINGS', 'cinzel', { light: 'none' }),
    F('us_bar', 'metal', 'copper', '#2a150c', '#2a150c', 'The Copper Still', 'playfair', { sub: 'BAR & GRILL', light: 'lamps' }),
    F('us_pharm', 'box', '#f4f3ef', '#14568a', '#c8322f', 'DUNMORE PHARMACY', 'josefin', { sub: 'PRESCRIPTIONS · SODA FOUNTAIN', icon: 'cross', light: 'box' }),
    F('us_optical', 'letters', '#000000', '#c9a54a', '#8c6f2b', 'STARLING OPTICAL', 'limelight', { light: 'glow', lettersBack: '#3b2f14' }),
    F('us_icecream', 'enamel', '#f4c6cf', '#7a2a4a', '#3fa7a0', 'Sugar Cone Creamery', 'pacifico', { sub: 'HOMEMADE ICE CREAM', icon: 'icecream', light: 'lamps' }),
    F('us_laundry', 'box', '#cfe9ef', '#0e3f6e', '#e0673f', 'HARBOR LAUNDRY', 'oswald', { sub: 'WASH · DRY · FOLD · 7 AM – 11 PM', icon: 'bubbles', light: 'box' }),
  ],
  europe: [
    F('eu_boulangerie', 'wood', '#3a1d18', '#e8c87a', '#e8c87a', 'BOULANGERIE PÂTISSERIE', 'cormorant', { sub: 'Maison Aubert · artisan depuis 1928', icon: 'wheat', light: 'lamps' }),
    F('eu_cafe', 'wood', '#1d3a2c', '#efe4c4', '#c9a25a', 'Café des Tilleuls', 'dancing', { sub: 'SALON DE THÉ', icon: 'cup', light: 'lamps' }),
    F('eu_librairie', 'wood', '#1b2a4a', '#e6d9b4', '#e6d9b4', 'LIBRAIRIE DU PASSAGE', 'cinzel', { sub: 'livres anciens & nouveautés', icon: 'book', light: 'lamps' }),
    F('eu_fleurs', 'wood', '#6d7f62', '#fbf4e6', '#f2c6c2', "Au Brin d'Or", 'dancing', { sub: 'FLEURISTE', icon: 'flower', light: 'none' }),
    F('eu_fromagerie', 'enamel', '#f2ead4', '#5a3514', '#a8801f', 'FROMAGERIE DELAUNAY', 'playfair', { sub: 'Affineur · Crémerie', light: 'lamps' }),
    F('eu_pharmacie', 'box', '#f7f6f0', '#1c7a4a', '#1c7a4a', 'PHARMACIE DES PLATANES', 'josefin', { icon: 'cross', light: 'box' }),
    F('eu_chocolat', 'letters', '#000000', '#c8a052', '#8d6b2d', 'Maison Roux', 'cormorant', { sub: 'CHOCOLATIER', light: 'glow', lettersBack: '#3f2b10' }),
    F('eu_bistrot', 'wood', '#14100e', '#d9b25a', '#d9b25a', 'LE PETIT MARAIS', 'abril', { sub: 'bistrot · vins au verre', icon: 'glass', light: 'lamps' }),
    F('eu_brasserie', 'metal', 'brass', '#1c1308', '#1c1308', 'BRASSERIE DE LA GARE', 'cinzel', { light: 'lamps' }),
    F('eu_boucherie', 'enamel', '#7d1720', '#f5ead0', '#f5ead0', 'BOUCHERIE MOREL', 'playfair', { sub: 'CHARCUTERIE · TRAITEUR', light: 'lamps' }),
    F('eu_tabac', 'box', '#f3f1e9', '#b11e25', '#b11e25', 'TABAC · PRESSE', 'oswald', { sub: 'PAPETERIE DE LA PLACE', light: 'box' }),
    F('eu_horloger', 'stone', '#1f2022', '#d9bd7a', '#d9bd7a', 'HORLOGERIE LENOIR', 'cinzel', { sub: 'BIJOUTIER', light: 'glow' }),
    F('eu_caves', 'wood', '#4a0f22', '#ead39a', '#ead39a', 'LES CAVES DU MIDI', 'cormorant', { sub: 'VINS & SPIRITUEUX', icon: 'grape', light: 'lamps' }),
    F('eu_gelato', 'enamel', '#bfe3da', '#8c2f4a', '#e79a3c', 'Gelateria Aurora', 'pacifico', { sub: 'GELATO ARTIGIANALE', icon: 'icecream', light: 'none' }),
    F('eu_trattoria', 'wood', '#8e3b23', '#f7e9c8', '#f7e9c8', 'Trattoria del Porto', 'lobster', { sub: 'CUCINA DI MARE', icon: 'fish', light: 'lamps' }),
    F('eu_fournil', 'wood', '#e8dcc0', '#53301a', '#8a2a20', 'Fournil du Glacier', 'alfa', { sub: 'PAIN AU FEU DE BOIS · DEPUIS 1952', icon: 'wheat', light: 'lamps', worn: 0.6 }),
    F('eu_auberge', 'wood', '#5b3a22', '#f2e3bd', '#f2e3bd', 'Auberge du Chamois', 'playfair', { sub: 'CHAMBRES · CUISINE DU PAYS', icon: 'mountain', light: 'lamps', worn: 0.7 }),
    F('eu_ski', 'box', '#f2f4f5', '#163c6b', '#c6322c', 'SPORT MOSER', 'righteous', { sub: 'SKI & RANDONNÉE · LOCATION', icon: 'mountain', light: 'box' }),
    // the Swiss Alps are German-speaking here: these fronts go on the chalets only (signs.js)
    F('ch_gasthof', 'wood', '#5b3a22', '#f2e3bd', '#f2e3bd', 'Gasthof Steinbock', 'playfair', { sub: 'ZIMMER · GUTE KÜCHE', icon: 'mountain', light: 'lamps', worn: 0.7 }),
    F('ch_baeckerei', 'wood', '#e8dcc0', '#53301a', '#8a2a20', 'Bäckerei Alpenblick', 'alfa', { sub: 'HOLZOFENBROT · SEIT 1952', icon: 'wheat', light: 'lamps', worn: 0.6 }),
    F('ch_sport', 'box', '#f2f4f5', '#163c6b', '#c6322c', 'SPORT OBERLAND', 'righteous', { sub: 'SKI & WANDERN · VERLEIH', icon: 'mountain', light: 'box' }),
    F('ch_kaeserei', 'enamel', '#f2ead4', '#5a3514', '#a8801f', 'KÄSEREI TANNENHOF', 'playfair', { sub: 'Alpkäse · Butter', light: 'lamps' }),
    F('ch_weinstube', 'wood', '#4a0f22', '#ead39a', '#ead39a', 'WEINSTUBE LATERNE', 'cormorant', { sub: 'WEINE & SPIRITUOSEN', icon: 'grape', light: 'lamps' }),
  ],
  japan: [
    F('jp_ramen', 'enamel', '#b4231b', '#fff4dc', '#ffd35a', '中華そば 月乃屋', 'yuji', { icon: 'bowl', light: 'lamps' }),
    F('jp_kissa', 'wood', '#3a2416', '#efdfb8', '#efdfb8', '喫茶 こもれび', 'mincho', { sub: 'COFFEE & SANDWICH', icon: 'cup', light: 'lamps' }),
    F('jp_books', 'box', '#f6f4ec', '#1b5b3f', '#1b5b3f', '青空書店', 'mincho', { sub: '本・雑誌・文具', icon: 'book', light: 'box' }),
    F('jp_biyou', 'box', '#fbf3f1', '#8a3b5a', '#d98aa6', '美容室 つむぎ', 'maru', { sub: 'HAIR SALON TSUMUGI', icon: 'scissors', light: 'box' }),
    F('jp_wagashi', 'wood', '#1d1b19', '#e7c579', '#c23a34', '和菓子 花ひより', 'yuji', { icon: 'flower', light: 'lamps' }),
    F('jp_cleaning', 'box', '#ffffff', '#1668b3', '#e14b3c', 'クリーニング しらゆき', 'maru', { sub: '当日仕上げ承ります', light: 'box' }),
    F('jp_shokudo', 'enamel', '#24577a', '#fdf6e3', '#f3b23f', 'まるさん食堂', 'dela', { sub: '定食・丼もの', light: 'lamps' }),
    F('jp_sake', 'wood', '#4a2a14', '#f2e6c6', '#d9b46a', '酒処 みなと', 'yuji', { light: 'lamps', worn: 0.7 }),
    F('jp_kusuri', 'box', '#fff6dc', '#c9261f', '#1b7f4a', 'くすりの つばめ', 'notob', { sub: '処方せん受付', icon: 'cross', light: 'box' }),
    F('jp_bakery', 'letters', '#000000', '#7a4a22', '#c4853f', 'ベーカリー こむぎ野', 'maru', { light: 'none', lettersBack: '#40260f' }),
    F('jp_takoyaki', 'box', '#d7281f', '#ffffff', '#ffd83b', 'たこ焼 ぽんた', 'dela', { sub: '6個 450円', light: 'box' }),
    F('jp_bungu', 'enamel', '#2f6b4f', '#f7f0da', '#f7f0da', '文具の いづみ', 'noto', { light: 'none', worn: 0.7 }),
    F('jp_cycle', 'box', '#ffd83b', '#1c1c1c', '#1c1c1c', 'サイクルショップ 風', 'notob', { icon: 'bike', sub: '修理・パンク', light: 'box' }),
    F('jp_sushi', 'wood', '#e9dcc0', '#16305a', '#a4231c', '寿司 波音', 'yuji', { sub: 'すし なみおと', icon: 'fish', light: 'lamps' }),
    F('jp_konbini', 'box', '#ffffff', '#0f7a6c', '#f08a24', 'まるや', 'maru', { sub: 'コンビニエンスストア 24時間営業', icon: 'maruya', light: 'box', stripes: ['#0f7a6c', '#f08a24'] }),
    F('jp_yakitori', 'wood', '#221813', '#f3e3c0', '#d8392b', '焼鳥 とりまる', 'yuji', { light: 'lamps' }),
    F('jp_izakaya', 'wood', '#5a1f14', '#f6ead0', '#e8b04a', '居酒屋 ほたる', 'yuji', { sub: '旬の魚と地酒', light: 'lamps' }),
    F('jp_oden', 'enamel', '#1f2a44', '#f3ecd8', '#e2672f', 'おでん 灯や', 'yuji', { light: 'lamps' }),
  ],
  iceland: [
    F('is_kaffi', 'wood', '#23343b', '#f1ece0', '#d3a555', 'Kaffihúsið Lóan', 'playfair', { sub: 'COFFEE · CAKE · SOUP', icon: 'cup', light: 'lamps' }),
    F('is_books', 'wood', '#6a1f1f', '#f1e6cd', '#f1e6cd', 'Bókabúðin Þúfa', 'cormorant', { sub: 'BÆKUR · KORT · RITFÖNG', icon: 'book', light: 'lamps' }),
    F('is_wool', 'wood', '#dcd6c8', '#2b3d52', '#8d3a2e', 'ULLARBÚÐIN HLÝJA', 'josefin', { sub: 'Lopapeysur · Icelandic wool', icon: 'wool', light: 'lamps', worn: 0.6 }),
    F('is_fish', 'enamel', '#1f5673', '#f4f1e6', '#e7b04a', 'Fiskbúðin Hafsúlan', 'lobster', { sub: 'FERSKUR FISKUR DAGLEGA', icon: 'fish', light: 'lamps' }),
    F('is_bakery', 'enamel', '#e7b443', '#3b2410', '#3b2410', 'Bakaríið Sólskin', 'abril', { icon: 'sun', sub: 'NÝBAKAÐ Á HVERJUM MORGNI', light: 'lamps' }),
    F('is_galleri', 'letters', '#000000', '#1c1c1e', '#77767a', 'GALLERÍ HRAFN', 'josefin', { light: 'none', lettersBack: '#000000' }),
    F('is_flowers', 'wood', '#47603f', '#f7eed6', '#f2c94c', 'Blómabúðin Fífill', 'dancing', { icon: 'flower', light: 'none' }),
    F('is_apotek', 'box', '#f4f5f2', '#1d6b52', '#1d6b52', 'APÓTEKIÐ YLUR', 'josefin', { icon: 'cross', light: 'box' }),
    F('is_handverk', 'wood', '#31302d', '#d7d0bd', '#9fb36a', 'Handverk Álfasteinn', 'cinzel', { sub: 'ICELANDIC CRAFTS & GIFTS', light: 'lamps' }),
    F('is_icecream', 'box', '#dff0f4', '#14466b', '#d65a7a', 'Ísbúðin Jökull', 'righteous', { sub: 'ÍS Í BRAUÐFORMI', icon: 'icecream', light: 'box' }),
    F('is_restaurant', 'metal', 'black', '#e9e4d6', '#c79a52', 'Veitingahúsið Vör', 'playfair', { sub: 'SEAFOOD · LAMB · BAR', light: 'lamps' }),
    F('is_guest', 'wood', '#f0ede4', '#7a1f1a', '#1f3f66', 'Gistiheimilið Sólbakki', 'cormorant', { sub: 'GUESTHOUSE · HERBERGI LAUS', icon: 'bed', light: 'lamps', worn: 0.5 }),
  ],
};

/* ---------------------------------------------- tall signs that project from a wall (112 x 448) ---- */
// both faces carry the same artwork; 'box' ones are lit plastic, 'enamel' ones are painted steel
const V = (id, style, bg, fg, ac, text, font, extra = {}) => ({ id, style, bg, fg, ac, text, font, light: 'box', ...extra });
export const VERTICAL = {
  usa: [
    V('us_v_hotel', 'enamel', '#1c3150', '#f6e7bd', '#d9503e', 'HOTEL', 'limelight', { light: 'glow' }),
    V('us_v_liquor', 'box', '#b5251f', '#ffffff', '#ffd25e', 'LIQUOR', 'oswald'),
    V('us_v_drugs', 'box', '#f2eede', '#12506c', '#12506c', 'DRUGS', 'alfa'),
    V('us_v_lofts', 'metal', 'black', '#eae6da', '#c99b45', 'PARKING', 'oswald', { light: 'glow' }),
  ],
  europe: [
    V('eu_v_hotel', 'enamel', '#14244a', '#f4ead0', '#c9a45a', 'HÔTEL', 'cinzel', { light: 'glow' }),
    V('eu_v_hotel2', 'enamel', '#f1ebdc', '#6e1b25', '#6e1b25', 'HOTEL', 'abril', { light: 'glow' }),
    V('eu_v_garage', 'metal', 'black', '#f0ece0', '#d0a04a', 'GARAGE', 'bebas', { light: 'glow' }),
    V('eu_v_cinema', 'box', '#7c1420', '#ffe9b0', '#ffe9b0', 'CINÉMA', 'limelight'),
  ],
  japan: [
    V('jp_v_ramen', 'box', '#c8231b', '#fff6de', '#ffd23e', 'ラーメン龍', 'dela'),
    V('jp_v_izakaya', 'box', '#17131a', '#ffd9a0', '#d8392b', '居酒屋夜桜', 'yuji'),
    V('jp_v_kissa', 'box', '#f3efe0', '#22543c', '#22543c', '喫茶月灯り', 'mincho'),
    V('jp_v_hotel', 'box', '#2a1f6b', '#aef0ff', '#ff7aa8', 'ホテル星空', 'maru'),
    V('jp_v_karaoke', 'box', '#e0245e', '#ffffff', '#ffe94a', 'カラオケ', 'dela'),
    V('jp_v_mahjong', 'box', '#ffe44d', '#161616', '#c8231b', '麻雀喫茶', 'notob'),
    V('jp_v_yakiniku', 'box', '#8f1712', '#ffffff', '#ffcf4a', '炭火焼肉', 'yuji'),
    V('jp_v_seikotsu', 'box', '#f7f9f6', '#1666a8', '#1666a8', '整骨院', 'noto'),
    V('jp_v_books', 'box', '#eef2ea', '#17593a', '#17593a', '古書あおば', 'mincho'),
    V('jp_v_shokuji', 'wood', '#3f2a1a', '#f1e2bd', '#f1e2bd', 'お食事処', 'yuji', { light: 'lamps' }),
  ],
  iceland: [
    V('is_v_hotel', 'enamel', '#1e3b4f', '#f2ede0', '#c84b37', 'HÓTEL', 'josefin', { light: 'glow' }),
    V('is_v_bar', 'box', '#111418', '#e8f3ef', '#6ed0b0', 'KRÁIN', 'oswald'),
  ],
};

/* ----------------------------- Japanese tenant panels, stacked floor by floor (256 x 80) ---- */
const T = (id, bg, fg, ac, text, font, sub) => ({ id, bg, fg, ac, text, font, sub });
export const TENANTS = [
  T('t_karaoke', '#e0245e', '#ffffff', '#ffe94a', 'カラオケ ひびき', 'dela'),
  T('t_izakaya', '#fdf3dc', '#a8201a', '#a8201a', '居酒屋 とりまる', 'yuji'),
  T('t_mahjong', '#ffe44d', '#161616', '#161616', '麻雀 一番荘', 'notob'),
  T('t_bar', '#14131c', '#f4d38a', '#f4d38a', 'BAR 月灯り', 'mincho'),
  T('t_seitai', '#f4f9f2', '#2a7a46', '#2a7a46', '整体院 やわら', 'maru'),
  T('t_eikaiwa', '#1e63b8', '#ffffff', '#ffd23e', 'ことば英会話', 'notob', 'ENGLISH SCHOOL'),
  T('t_dental', '#ffffff', '#1488a0', '#1488a0', 'こまどり歯科', 'maru'),
  T('t_yakiniku', '#8f1712', '#ffffff', '#ffcf4a', '焼肉 牛若', 'yuji'),
  T('t_sushi', '#efe6cf', '#16305a', '#16305a', '寿司 波音', 'yuji'),
  T('t_nail', '#f7d7dd', '#8a2f56', '#8a2f56', 'ネイル はなゆび', 'maru'),
  T('t_estate', '#f28a1f', '#ffffff', '#ffffff', 'ひだまり不動産', 'noto'),
  T('t_juku', '#f4f4ef', '#13336b', '#c8231b', '学習塾 みらい', 'notob', '小・中・高'),
  T('t_uranai', '#2c1650', '#e9d2ff', '#ffd86b', '占いの館 星読み', 'mincho'),
  T('t_manga', '#19a38c', '#ffffff', '#fff27a', 'まんが喫茶 ねこ', 'dela'),
  T('t_dance', '#161616', '#ff6fae', '#6fe3ff', 'ダンス ステップ', 'maru'),
  T('t_snack', '#3a0f2e', '#ff9ec4', '#ff9ec4', 'スナック 小雪', 'mincho'),
  T('t_souvenir', '#fff8e6', '#5a3a14', '#5a3a14', '手打ちそば 藪中', 'yuji'),
  T('t_clinic', '#e8f4fb', '#145a96', '#145a96', 'あおば内科', 'noto', '内科・小児科'),
  T('t_camera', '#f7f7f2', '#b3161c', '#161616', '写真のアサヒ野', 'notob'),
  T('t_yoga', '#e9efe0', '#46603a', '#46603a', 'ヨガ教室 そよぎ', 'maru'),
];

/* ----------------------------------- hanging signs: round, oval or shield (224 x 224) ---- */
const H = (id, shape, bg, fg, ac, icon, text, font, extra = {}) => ({ id, shape, bg, fg, ac, icon, text, font, ...extra });
export const HANGING = {
  usa: [
    H('us_h_coffee', 'round', '#1f4a44', '#f4e7c6', '#d99a4e', 'cup', 'COFFEE', 'oswald'),
    H('us_h_books', 'round', '#152646', '#e9c66b', '#e9c66b', 'book', 'BOOKS', 'playfair'),
    H('us_h_icecream', 'oval', '#f4c6cf', '#7a2a4a', '#3fa7a0', 'icecream', 'Scoops', 'pacifico'),
    H('us_h_barber', 'round', '#efe9da', '#10233f', '#c8333c', 'scissors', 'BARBER', 'oswald'),
  ],
  europe: [
    H('eu_h_cafe', 'round', '#1d3a2c', '#efe4c4', '#c9a25a', 'cup', 'Café', 'dancing'),
    H('eu_h_pain', 'oval', '#3a1d18', '#e8c87a', '#e8c87a', 'wheat', 'Pain', 'dancing'),
    H('eu_h_fleurs', 'round', '#f4efe1', '#46603a', '#c65a5a', 'flower', 'Fleurs', 'dancing'),
    H('eu_h_vin', 'oval', '#4a0f22', '#ead39a', '#ead39a', 'grape', 'CAVE', 'cinzel'),
    H('eu_h_auberge', 'shield', '#5b3a22', '#f2e3bd', '#c9a25a', 'mountain', 'Auberge', 'dancing'),
    H('ch_h_gasthof', 'shield', '#5b3a22', '#f2e3bd', '#c9a25a', 'mountain', 'Gasthof', 'dancing'),
    H('eu_h_glace', 'round', '#bfe3da', '#8c2f4a', '#e79a3c', 'icecream', 'Glaces', 'pacifico'),
  ],
  japan: [
    H('jp_h_coffee', 'round', '#3a2416', '#efdfb8', '#c79a52', 'cup', '珈琲', 'mincho'),
    H('jp_h_ramen', 'round', '#b4231b', '#fff4dc', '#ffd35a', 'bowl', 'そば', 'yuji'),
  ],
  iceland: [
    H('is_h_kaffi', 'round', '#23343b', '#f1ece0', '#d3a555', 'cup', 'Kaffi', 'dancing'),
    H('is_h_wool', 'oval', '#dcd6c8', '#2b3d52', '#8d3a2e', 'wool', 'ULL', 'josefin'),
    H('is_h_bread', 'round', '#e7b443', '#3b2410', '#3b2410', 'pretzel', 'Brauð', 'lobster'),
    H('is_h_bed', 'shield', '#1f3f66', '#f0ede4', '#f0ede4', 'bed', 'Gisting', 'cormorant'),
  ],
};

/* ------------------------------------------------ pavement A-boards, chalk (160 x 240) ---- */
const A = (id, lines, extra = {}) => ({ id, lines, ...extra });
export const ABOARD = {
  usa: [
    A('us_a_pie', ['TODAY', 'Key lime pie', '$4.50', '~ fresh ~'], { icon: 'sun' }),
    A('us_a_coffee', ['COFFEE +', 'a donut', '$3.75', 'until 11'], { icon: 'cup' }),
    A('us_a_tacos', ['FISH TACOS', '3 for $9', 'HAPPY HOUR', '4 – 7 PM'], { icon: 'fish' }),
    A('us_a_books', ['BOOK SALE', '3 for $10', 'come in &', 'get lost'], { icon: 'book' }),
  ],
  europe: [
    A('eu_a_plat', ['Plat du jour', '14 €', 'Menu du midi :', 'entrée + plat 17 €'], { icon: 'fork' }),
    A('eu_a_glaces', ['GLACES', 'artisanales', '2 boules', '4,50 €'], { icon: 'icecream' }),
    A('eu_a_crepes', ['Crêpes &', 'gaufres', 'à emporter', 'dès 4 €'], { icon: 'sun' }),
    A('eu_a_vin', ['Vin chaud', '4 €', 'Chocolat', 'maison 5 €'], { icon: 'cup' }),
    A('ch_a_suppe', ['HEUTE', 'Gerstensuppe', 'Fr. 9.–', 'hausgemacht'], { icon: 'cup' }),
  ],
  japan: [
    A('jp_a_teishoku', ['本日のおすすめ', 'さば塩焼き定食', '850円', 'ごはん大盛無料'], { icon: 'bowl', font: 'yusei' }),
    A('jp_a_coffee', ['コーヒー 450円', 'ケーキセット', '800円', 'どうぞ中へ'], { icon: 'cup', font: 'yusei' }),
    A('jp_a_beer', ['生ビール', '390円', '枝豆 280円', '17時から'], { icon: 'glass', font: 'yusei' }),
    A('jp_a_morning', ['モーニング', 'セット', '500円', '11時まで'], { icon: 'sun', font: 'yusei' }),
  ],
  iceland: [
    A('is_a_soup', ['Súpa dagsins', '1.990 kr.', 'með nýbökuðu', 'brauði'], { icon: 'bowl' }),
    A('is_a_snudar', ['Nýbakaðir', 'kanilsnúðar', '650 kr.', 'Verið velkomin!'], { icon: 'sun' }),
    A('is_a_cocoa', ['Heitt súkkulaði', 'með rjóma', '890 kr.', '~ hlýtt ~'], { icon: 'cup' }),
    A('is_a_fish', ['Fiskur dagsins', '3.290 kr.', 'Fresh catch', 'of the day'], { icon: 'fish' }),
  ],
};

/* -------------------------------------------------------------- posters (176 x 248) ---- */
const P = (id, bg, fg, ac, art, title, line1, line2, font) => ({ id, bg, fg, ac, art, title, line1, line2, font });
export const POSTER = {
  usa: [
    P('us_p_jazz', '#14182f', '#f4e2b0', '#e26a4a', 'moon', 'LIVE JAZZ', 'The Indigo Room', 'FRIDAY 9 PM', 'limelight'),
    P('us_p_market', '#f1e8cf', '#2f5b37', '#d9602f', 'market', "FARMERS' MARKET", 'Bayfront Park', 'SATURDAYS 8 AM', 'alfa'),
    P('us_p_cinema', '#2a1240', '#ffd9e6', '#59d5d0', 'palmsunset', 'CINEMA AT DUSK', 'Free on the lawn', 'EVERY SUNDAY', 'righteous'),
    P('us_p_art', '#f6f2ea', '#1b1b1b', '#2f6fd0', 'shapes', 'ART WALK', 'Galleries open late', 'FIRST THURSDAY', 'bebas'),
  ],
  europe: [
    P('eu_p_expo', '#e9e0cd', '#23211e', '#c4502f', 'shapes', "Lumières d'automne", 'Galerie Valmont', 'du 3 au 28 octobre', 'abril'),
    P('eu_p_jazz', '#10263a', '#f1e4bd', '#d8833b', 'moon', 'Soirée Jazz', 'Le Petit Marais', 'jeudi à 21 h', 'limelight'),
    P('eu_p_noel', '#6b1220', '#fbeed2', '#d9b25a', 'snow', 'Marché de Noël', 'Place du Marché', 'du 1er au 24 décembre', 'playfair'),
    P('eu_p_cine', '#101010', '#f3ead2', '#e2bf52', 'palmsunset', 'Ciné plein air', 'au bord de l’eau', 'chaque vendredi soir', 'bebas'),
  ],
  japan: [
    P('jp_p_matsuri', '#8f1712', '#fff3da', '#ffcf4a', 'lanterns', '夏祭り', '桜坂商店街', '8月15日(土) 17時〜', 'yuji'),
    P('jp_p_hanabi', '#0d1438', '#ffffff', '#ff8fb8', 'fireworks', '花火大会', '海岸公園にて', '8月23日 19時30分', 'mincho'),
    P('jp_p_concert', '#f2eee2', '#1b2a4a', '#c8423a', 'shapes', '市民音楽会', '中央文化ホール', '10月12日 14時開演', 'mincho'),
    P('jp_p_harvest', '#f6e6b4', '#4a2a10', '#c4501e', 'market', '秋の収穫祭', '駅前ひろば', '11月3日 10時から', 'maru'),
  ],
  iceland: [
    P('is_p_concert', '#0f2233', '#e9f2ee', '#7fd9b8', 'aurora', 'Tónleikar', 'í kirkjunni', 'fimmtudag kl. 20:00', 'cormorant'),
    P('is_p_market', '#7c1d1d', '#f7edd6', '#e8c15a', 'snow', 'Jólamarkaður', 'á torginu', 'laugardag 12–18', 'lobster'),
    P('is_p_tour', '#08141f', '#dff6ea', '#59e0a0', 'aurora', 'NORÐURLJÓSAFERÐIR', 'Northern lights tours', 'alla daga kl. 21:00', 'oswald'),
    P('is_p_wool', '#e8e2d3', '#27384a', '#a3432f', 'market', 'Prjónakvöld', 'í Ullarbúðinni Hlýju', 'miðvikudag kl. 19', 'josefin'),
  ],
};

/* ------------------------------------------------------------ billboards (512 x 256) ---- */
const B = (id, art, bg, fg, ac, title, sub, tag, font, extra = {}) => ({ id, art, bg, fg, ac, title, sub, tag, font, ...extra });
export const BILLBOARD = {
  usa: [
    B('us_b_cactus', 'desert', '#f6c36a', '#4a1d10', '#1e6f6b', 'CACTUS FLATS', 'Canyon Museum & Trading Post', 'EXIT 14 · 12 MILES', 'alfa'),
    B('us_b_juice', 'oranges', '#fff1d0', '#c4501a', '#2f7a3a', 'Sol Rise', 'Orange juice, squeezed this morning', 'FRESH FROM THE GROVE', 'lobster'),
    B('us_b_radio', 'palmsunset', '#2a1650', '#ffffff', '#ff7aa2', 'COASTLINE 98.3', 'Drive with the sunset', 'YOUR ROAD TRIP STATION', 'righteous'),
    B('us_b_pie', 'pie', '#1f4a44', '#f7ebc9', '#e8a04a', 'Miles & Mavis', 'Homemade pie · Hot coffee', 'NEXT RIGHT', 'yellowtail'),
  ],
  europe: [
    B('eu_b_alpes', 'alps', '#cfe3ee', '#14325a', '#c23a2c', 'Les Alpes vous attendent', 'Les Trains des Cimes', 'au départ chaque matin', 'abril'),
    B('eu_b_eau', 'alps', '#e8f4f8', '#1b5d8a', '#3a9a70', 'Valclaire', 'Eau de source', 'Née dans les montagnes', 'playfair'),
    B('eu_b_velo', 'coast', '#f7e3b0', '#1f4a6b', '#d9602f', 'La Côte en douceur', 'Vélos en libre-service', '24 h / 24 sur le front de mer', 'josefin'),
  ],
  japan: [
    B('jp_b_coast', 'coast', '#bfe0f0', '#10305a', '#e0503a', '潮風ドライブ', '湘南の海へ出かけよう', 'ゆうなぎ観光協会', 'mincho'),
    B('jp_b_water', 'fuji', '#e9f4fb', '#155a8a', '#2f8a5a', 'しずく天然水', '富士のふもとから届きます', 'すっきり、まろやか', 'maru'),
    B('jp_b_english', 'shapes', '#ffd83b', '#14306a', '#d8392b', 'ことば英会話', '無料体験レッスン受付中', '駅から歩いて3分', 'dela'),
    B('jp_b_hotel', 'moonfield', '#141a3c', '#f4ecd0', '#ff9fbf', 'ホテル星空', '静かな夜を、あなたに', 'ご休憩・ご宿泊', 'mincho'),
  ],
  iceland: [
    B('is_b_map', 'mapboard', '#e6e1d0', '#233a4a', '#a4432d', 'Velkomin', 'Upplýsingar · Information', 'Þú ert hér · You are here', 'josefin'),
  ],
};

/* ---------------------------------------------- street name plates (320 x 80) ---- */
const N = (id, style, text, extra = '') => ({ id, style, text, extra });
export const PLATES = {
  usa: [N('us_n1', 'us', 'OCEAN DR'), N('us_n2', 'us', 'PALM AVE'), N('us_n3', 'us', 'BAYSHORE BLVD'), N('us_n4', 'us', '5TH ST'), N('us_n5', 'us', 'CORAL WAY'), N('us_n6', 'us', 'MESA TRAIL')],
  europe: [N('eu_n1', 'fr', 'Rue des Lilas', '8'), N('eu_n2', 'fr', 'Boulevard des Peupliers', '8'), N('eu_n3', 'fr', 'Place du Marché', '7'), N('eu_n4', 'fr', 'Avenue de la Mer', ''), N('eu_n5', 'fr', 'Rue du Vieux-Port', '')],
  japan: [N('jp_n1', 'jp', '海岸通り', 'Kaigan-dori'), N('jp_n2', 'jp', '中央一丁目', 'Chuo 1'), N('jp_n3', 'jp', '駅前', 'Ekimae'), N('jp_n4', 'jp', '桜坂上', 'Sakurazaka-ue')],
  iceland: [N('is_n1', 'is', 'Hafnargata'), N('is_n2', 'is', 'Sjávarbraut'), N('is_n3', 'is', 'Skólabraut'), N('is_n4', 'is', 'Brekkustígur'), N('is_n5', 'is', 'Fjörugata')],
};
// small wall plates: house numbers and cottage names
export const NUMBERS = {
  usa: ['118', '246', '1502', '37'], europe: ['12', '27', '8 bis', '53'],
  japan: ['佐藤', '鈴木', '高橋', '中村'], iceland: ['Sólheimar', 'Bjarg', 'Hlíð 7', 'Sunnuhvoll'],
};

/* --------------------------------------------------------------- road signs ---- */
// type drives the painting; shape and size drive the geometry. Sizes are in metres.
const R = (id, type, shape, w, h, data = {}) => ({ id, type, shape, w, h, ...data });
export const ROAD = {
  usa: [
    R('us_sp25', 'usSpeed', 'rect', 0.75, 0.95, { v: '25' }), R('us_sp35', 'usSpeed', 'rect', 0.75, 0.95, { v: '35' }),
    R('us_sp55', 'usSpeed', 'rect', 0.75, 0.95, { v: '55' }),
    R('us_w_rocks', 'usWarn', 'diamond', 1.05, 1.05, { art: 'rocks' }), R('us_w_curve', 'usWarn', 'diamond', 1.05, 1.05, { art: 'curve' }),
    R('us_w_deer', 'usWarn', 'diamond', 1.05, 1.05, { art: 'deer' }), R('us_w_ped', 'usWarn', 'diamond', 0.9, 0.9, { art: 'walker', ylg: true }),
    R('us_g_ocean', 'usGuide', 'rect', 4.4, 1.75, { lines: ['Ocean Drive', 'Bayshore Blvd'], foot: 'NEXT RIGHT', arrow: 'upright' }),
    R('us_g_downtown', 'usGuide', 'rect', 4.4, 1.75, { lines: ['Miami Beach|4', 'Downtown|7'] }),
    R('us_g_nyc', 'usGuide', 'rect', 4.4, 1.75, { lines: ['Midtown|2', 'Uptown|6'] }),
    R('us_g_exit', 'usGuide', 'rect', 4.4, 1.9, { lines: ['Canyon Road'], foot: '1/2 MILE', tab: 'EXIT 14', arrow: 'right' }),
    R('us_g_mesa', 'usGuide', 'rect', 4.4, 1.75, { lines: ['Red Mesa|18', 'Cactus Flats|32'] }),
    R('us_g_overlook', 'usBrown', 'rect', 2.8, 1.15, { lines: ['Red Mesa Overlook', '1/2 MILE'], art: 'mountain' }),
    R('us_route', 'usRoute', 'rect', 0.62, 0.62, { v: '17', dir: 'NORTH' }),
    R('us_nopark', 'usNoPark', 'rect', 0.34, 0.46),
    R('us_oneway', 'usOneWay', 'rect', 0.92, 0.32),
    R('us_mile', 'usMile', 'rect', 0.3, 0.92, { v: '42' }),
    R('us_welcome', 'welcome', 'rect', 3.6, 1.8, { top: 'WELCOME TO', main: 'CORAL COVE', foot: 'A SEASIDE COMMUNITY', bg: '#1c6f74', fg: '#fdf0cf', art: 'palm' }),
  ],
  europe: [
    R('eu_sp30', 'euSpeed', 'circle', 0.75, 0.75, { v: '30' }), R('eu_sp50', 'euSpeed', 'circle', 0.75, 0.75, { v: '50' }),
    R('eu_sp70', 'euSpeed', 'circle', 0.75, 0.75, { v: '70' }), R('eu_rappel', 'euPlate', 'rect', 0.7, 0.24, { text: 'RAPPEL' }),
    R('eu_noover', 'euNoOvertake', 'circle', 0.75, 0.75),
    R('eu_w_deer', 'euWarn', 'triangle', 1.0, 0.9, { art: 'deer' }), R('eu_w_rocks', 'euWarn', 'triangle', 1.0, 0.9, { art: 'rocks' }),
    R('eu_w_bends', 'euWarn', 'triangle', 1.0, 0.9, { art: 'bends' }),
    R('eu_cross', 'euCrossing', 'rect', 0.7, 0.7),
    R('eu_park', 'euParking', 'rect', 0.6, 0.6),
    R('eu_village', 'euTown', 'rect', 2.2, 0.75, { text: 'Saint-Aubin-les-Roses', foot: 'D 27' }),
    R('eu_village_end', 'euTown', 'rect', 2.2, 0.75, { text: 'Saint-Aubin-les-Roses', foot: 'D 27', end: true }),
    R('eu_d_nice', 'euDir', 'arrowR', 1.9, 0.36, { text: 'NICE', km: '24', bg: '#1f7a45', fg: '#ffffff' }),
    R('eu_d_cannes', 'euDir', 'arrowR', 1.9, 0.36, { text: 'CANNES', km: '9', bg: '#f6f4ee', fg: '#161616' }),
    R('eu_d_antibes', 'euDir', 'arrowL', 1.9, 0.36, { text: 'Antibes', km: '12', bg: '#f6f4ee', fg: '#161616' }),
    R('eu_d_centre', 'euDir', 'arrowR', 1.9, 0.36, { text: 'Centre-ville', km: '', bg: '#f6f4ee', fg: '#161616' }),
    R('eu_d_toutes', 'euDir', 'arrowL', 1.9, 0.36, { text: 'Toutes directions', km: '', bg: '#f6f4ee', fg: '#161616' }),
    R('eu_d_paris', 'euDir', 'arrowR', 1.9, 0.36, { text: 'PARIS', km: '12', bg: '#1558a8', fg: '#ffffff' }),
    // eu-alps, the only hill country of the European scenes, is in Switzerland
    R('ch_d_interlaken', 'euDir', 'arrowR', 1.9, 0.36, { text: 'Interlaken', km: '12', bg: '#1558a8', fg: '#ffffff' }),
    R('ch_d_grindelwald', 'euDir', 'arrowL', 1.9, 0.36, { text: 'Grindelwald', km: '7', bg: '#f6f4ee', fg: '#161616' }),
    R('ch_d_schlucht', 'euDir', 'arrowR', 1.9, 0.36, { text: 'Gletscherschlucht', km: '3', bg: '#7a4a22', fg: '#ffffff' }),
    R('ch_village', 'euTown', 'rect', 2.2, 0.75, { text: 'Oberried', foot: 'Berner Oberland', swiss: true }),
    R('ch_village_end', 'euTown', 'rect', 2.2, 0.75, { text: 'Oberried', foot: 'Berner Oberland', swiss: true, end: true }),
  ],
  japan: [
    R('jp_sp30', 'jpSpeed', 'circle', 0.72, 0.72, { v: '30' }), R('jp_sp40', 'jpSpeed', 'circle', 0.72, 0.72, { v: '40' }),
    R('jp_sp50', 'jpSpeed', 'circle', 0.72, 0.72, { v: '50' }),
    R('jp_stop', 'jpStop', 'invtriangle', 0.92, 0.82),
    R('jp_nopark', 'jpNoPark', 'circle', 0.66, 0.66),
    R('jp_w_deer', 'jpWarn', 'diamond', 0.95, 0.95, { art: 'deer' }), R('jp_w_rocks', 'jpWarn', 'diamond', 0.95, 0.95, { art: 'rocks' }),
    R('jp_w_curve', 'jpWarn', 'diamond', 0.95, 0.95, { art: 'bends' }),
    R('jp_c_animal', 'jpPlate', 'rect', 0.8, 0.26, { text: '動物注意' }), R('jp_c_rocks', 'jpPlate', 'rect', 0.8, 0.26, { text: '落石注意' }),
    R('jp_c_school', 'jpPlate', 'rect', 0.8, 0.26, { text: '学校あり' }),
    R('jp_g_coast', 'jpGuide', 'rect', 4.6, 2.35, { top: ['鎌倉', 'Kamakura', '6'], left: ['藤沢', 'Fujisawa'], right: ['江の島', 'Enoshima'], route: '134' }),
    R('jp_g_city', 'jpGuide', 'rect', 4.6, 2.35, { top: ['東京', 'Tokyo', '12'], left: ['横浜', 'Yokohama'], right: ['新宿', 'Shinjuku'], route: '1' }),
    R('jp_g_city2', 'jpGuide', 'rect', 4.6, 2.35, { top: ['品川', 'Shinagawa', '3'], left: ['渋谷', 'Shibuya'], right: ['銀座', 'Ginza'], route: '15' }),
    R('jp_g_mount', 'jpGuide', 'rect', 4.6, 2.35, { top: ['富士吉田', 'Fujiyoshida', '9'], left: ['河口湖', 'Kawaguchiko'], right: ['御殿場', 'Gotemba'], route: '138' }),
    R('jp_route134', 'jpRoute', 'rect', 0.66, 0.66, { v: '134' }), R('jp_route138', 'jpRoute', 'rect', 0.66, 0.66, { v: '138' }),
    R('jp_city', 'jpCity', 'rect', 2.0, 1.0, { pref: '神奈川県', city: '鎌倉市', roma: 'Kamakura City' }),
    R('jp_city2', 'jpCity', 'rect', 2.0, 1.0, { pref: '山梨県', city: '富士吉田市', roma: 'Fujiyoshida City' }),
  ],
  iceland: [
    R('is_sp30', 'isSpeed', 'circle', 0.72, 0.72, { v: '30' }), R('is_sp50', 'isSpeed', 'circle', 0.72, 0.72, { v: '50' }),
    R('is_sp90', 'isSpeed', 'circle', 0.72, 0.72, { v: '90' }),
    R('is_w_sheep', 'isWarn', 'triangle', 1.0, 0.9, { art: 'sheep' }), R('is_w_deer', 'isWarn', 'triangle', 1.0, 0.9, { art: 'reindeer' }),
    R('is_w_bridge', 'isWarn', 'triangle', 1.0, 0.9, { art: 'narrow' }), R('is_w_crest', 'isWarn', 'triangle', 1.0, 0.9, { art: 'crest' }),
    R('is_w_gravel', 'isWarn', 'triangle', 1.0, 0.9, { art: 'gravel' }),
    R('is_c_bridge', 'isPlate', 'rect', 1.0, 0.34, { text: 'Einbreið brú' }), R('is_c_gravel', 'isPlate', 'rect', 1.0, 0.34, { text: 'Malbik endar' }),
    R('is_c_crest', 'isPlate', 'rect', 1.0, 0.34, { text: 'Blindhæð' }),
    R('is_d_south', 'isDir', 'rect', 2.4, 1.15, { rows: [['Vík', '12'], ['Höfn', '189'], ['Selfoss', '98']], road: '1' }),
    R('is_d_city', 'isDir', 'rect', 2.4, 1.15, { rows: [['Miðbær', '1'], ['Höfnin', '2'], ['Akureyri', '388']], road: '1' }),
    R('is_d_high', 'isDir', 'rect', 2.4, 1.15, { rows: [['Kerlingarfjöll', '24'], ['Gullfoss', '56'], ['Geysir', '66']], road: '35' }),
    R('is_town', 'isTown', 'rect', 2.0, 1.15, { text: 'Vík í Mýrdal' }), R('is_town2', 'isTown', 'rect', 2.0, 1.15, { text: 'Reykjavík' }),
    R('is_sight', 'isSight', 'rect', 2.0, 0.62, { text: 'Skógafoss', km: '2' }),
    R('is_sight2', 'isSight', 'rect', 2.0, 0.62, { text: 'Reynisfjara', km: '5' }),
  ],
};

/* ------------------------------------------------------ neon (traced from thin fonts) ---- */
// text is traced to tube centre lines at bake time; icon neons are drawn from the strokes below
export const NEON = {
  usa: [
    { id: 'us_neon_open', text: 'Open', font: 'nscript', color: '#ff3b6b', frame: '#38d9ff' },
    { id: 'us_neon_diner', text: 'DINER', font: 'ndeco', color: '#38e1ff', frame: '#ff4fa0' },
    { id: 'us_neon_cocktails', text: 'Cocktails', font: 'nscript', color: '#ff5fc0', icon: 'cocktail', iconColor: '#7dffb0' },
    { id: 'us_neon_motel', text: 'MOTEL', font: 'nsans', color: '#ff5348', frame: null },
    { id: 'us_neon_pizza', text: 'PIZZA', font: 'ndeco', color: '#ffb23d', icon: 'pizza', iconColor: '#ff4b3a' },
    { id: 'us_neon_jazz', text: 'Jazz', font: 'nscript', color: '#b08cff', icon: 'note', iconColor: '#ffe27a' },
  ],
  europe: [
    { id: 'eu_neon_cafe', text: 'Café', font: 'nscript', color: '#ffc65a', icon: 'cup', iconColor: '#ff6a5a' },
    { id: 'eu_neon_bar', text: 'BAR', font: 'ndeco', color: '#ff4a5e', frame: '#ffb23d' },
    { id: 'eu_neon_cinema', text: 'Cinéma', font: 'nscript', color: '#57d4ff' },
  ],
  japan: [
    { id: 'jp_neon_ramen', text: 'ラーメン', font: 'njp', color: '#ff4038', frame: '#ffc83d' },
    { id: 'jp_neon_snack', text: 'スナック', font: 'njp', color: '#ff6fb5', frame: '#6fe3ff' },
    { id: 'jp_neon_bar', text: 'BAR', font: 'ndeco', color: '#5fd8ff', icon: 'cocktail', iconColor: '#ff6fb5' },
    { id: 'jp_neon_sake', text: '酒場', font: 'njp', color: '#ffb23d' },
  ],
  iceland: [
    { id: 'is_neon_opid', text: 'Opið', font: 'nscript', color: '#ff5a64', frame: '#58c8ff' },
    { id: 'is_neon_kaffi', text: 'Kaffi', font: 'nscript', color: '#ffc65a', icon: 'cup', iconColor: '#7fe8d0' },
  ],
};

/* ----------------------------------------------- motel / guesthouse pylons (384 x 384) ---- */
const Y = (id, bg, fg, ac, name, kind, lines, extra = {}) => ({ id, bg, fg, ac, name, kind, lines, ...extra });
export const PYLON = {
  usa: [
    Y('us_y_palm', '#12666e', '#fdf0cf', '#ff6b57', 'Palm Court', 'MOTEL', ['COLOR TV · POOL', 'AIR COOLED ROOMS']),
    Y('us_y_dusty', '#7a2d1a', '#ffe9b8', '#f2b13c', 'Dusty Trail', 'LODGE', ['FAMILY UNITS', 'ICE · COFFEE']),
    Y('us_y_spray', '#1d2e5c', '#eaf6ff', '#4fd0c8', 'Sea Spray', 'INN', ['OCEAN VIEW', 'WEEKLY RATES']),
  ],
  europe: [], japan: [], iceland: [],
};

/* ------------------------------------------------------- paper lanterns and noren ---- */
export const LANTERN = [
  { id: 'lan_sake', text: '酒', color: '#d8321f', ink: '#1a0d08' },
  { id: 'lan_yakitori', text: '焼鳥', color: '#d8321f', ink: '#1a0d08' },
  { id: 'lan_ramen', text: 'らーめん', color: '#f4e6c4', ink: '#8f1712' },
  { id: 'lan_oden', text: 'おでん', color: '#d8321f', ink: '#1a0d08' },
];
export const NOREN = [
  { id: 'nor_ramen', text: 'らーめん', color: '#1d2f5e', ink: '#f2ead8' },
  { id: 'nor_sake', text: '酒と肴', color: '#6d1a17', ink: '#f2ead8' },
  { id: 'nor_soba', text: '手打そば', color: '#2d4a39', ink: '#f2ead8' },
  { id: 'nor_sushi', text: '寿し処', color: '#e9e2d0', ink: '#1a2040' },
];

// outlines of the road sign plates in a unit square, y up (shared by the painted art and the geometry)
const ring = (n) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5]; });
export const SHAPES = {
  rect: [[0, 0], [1, 0], [1, 1], [0, 1]],
  circle: ring(28),
  triangle: [[0.04, 0], [0.96, 0], [0.995, 0.055], [0.535, 0.975], [0.5, 1], [0.465, 0.975], [0.005, 0.055]],
  invtriangle: [[0.5, 0], [0.535, 0.025], [0.995, 0.945], [0.96, 1], [0.04, 1], [0.005, 0.945], [0.465, 0.025]],
  diamond: [[0.5, 0], [0.535, 0.022], [0.978, 0.465], [1, 0.5], [0.978, 0.535], [0.535, 0.978], [0.5, 1], [0.465, 0.978], [0.022, 0.535], [0, 0.5], [0.022, 0.465], [0.465, 0.022]],
  arrowR: [[0, 0], [0.87, 0], [1, 0.5], [0.87, 1], [0, 1]],
  arrowL: [[0.13, 0], [1, 0], [1, 1], [0.13, 1], [0, 0.5]],
  // a kilometre stone: straight sides under a rounded head
  stele: [[0, 0], [1, 0], ...Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [0.5 + 0.5 * Math.cos(a), 0.76 + 0.24 * Math.sin(a)]; })],
};

// gate plaques for the torii
export const PLAQUE = [{ id: 'plq_torii', text: '花守稲荷' }];

/* ------------------------ what else a business puts out, so that neighbours' things agree ---- */
// h: hanging sign, a: pavement board, n: window neon, noren / lantern: for Japanese shopfronts
export const TRADE = {
  us_diner: { a: 'us_a_pie', n: 'us_neon_diner' },
  us_books: { h: 'us_h_books', a: 'us_a_books' },
  us_surf: { n: 'us_neon_open' },
  us_bakery: { h: 'us_h_coffee', a: 'us_a_coffee' },
  us_tacos: { a: 'us_a_tacos', n: 'us_neon_open' },
  us_barber: { h: 'us_h_barber', n: 'us_neon_open' },
  us_cafe: { h: 'us_h_coffee', a: 'us_a_coffee', n: 'us_neon_open' },
  us_records: { n: 'us_neon_jazz' },
  us_deli: { a: 'us_a_pie', n: 'us_neon_pizza' },
  us_bar: { n: 'us_neon_cocktails' },
  us_icecream: { h: 'us_h_icecream' },

  eu_boulangerie: { h: 'eu_h_pain' },
  eu_fournil: { h: 'eu_h_pain' },
  eu_cafe: { h: 'eu_h_cafe', a: 'eu_a_crepes', n: 'eu_neon_cafe' },
  eu_fleurs: { h: 'eu_h_fleurs' },
  eu_bistrot: { h: 'eu_h_vin', a: 'eu_a_plat', n: 'eu_neon_bar' },
  eu_brasserie: { h: 'eu_h_cafe', a: 'eu_a_plat', n: 'eu_neon_bar' },
  eu_caves: { h: 'eu_h_vin', a: 'eu_a_vin' },
  eu_gelato: { h: 'eu_h_glace', a: 'eu_a_glaces' },
  eu_trattoria: { a: 'eu_a_plat' },
  eu_auberge: { h: 'eu_h_auberge', a: 'eu_a_vin' },
  ch_gasthof: { h: 'ch_h_gasthof', a: 'ch_a_suppe' },

  jp_ramen: { h: 'jp_h_ramen', a: 'jp_a_teishoku', n: 'jp_neon_ramen', noren: 'nor_ramen', lantern: 'lan_ramen' },
  jp_kissa: { h: 'jp_h_coffee', a: 'jp_a_coffee' },
  jp_bakery: { h: 'jp_h_coffee', a: 'jp_a_morning' },
  jp_shokudo: { a: 'jp_a_teishoku', noren: 'nor_soba' },
  jp_sushi: { noren: 'nor_sushi' },
  jp_sake: { a: 'jp_a_beer', noren: 'nor_sake', lantern: 'lan_sake' },
  jp_izakaya: { a: 'jp_a_beer', noren: 'nor_sake', lantern: 'lan_sake' },
  jp_yakitori: { a: 'jp_a_beer', noren: 'nor_sake', lantern: 'lan_yakitori' },
  jp_oden: { a: 'jp_a_beer', noren: 'nor_sake', lantern: 'lan_oden' },

  is_kaffi: { h: 'is_h_kaffi', a: 'is_a_cocoa', n: 'is_neon_kaffi' },
  is_wool: { h: 'is_h_wool', n: 'is_neon_opid' },
  is_bakery: { h: 'is_h_bread', a: 'is_a_snudar' },
  is_fish: { a: 'is_a_fish' },
  is_restaurant: { a: 'is_a_soup', n: 'is_neon_opid' },
  is_guest: { h: 'is_h_bed' },
};
