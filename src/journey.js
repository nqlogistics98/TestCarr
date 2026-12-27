// The journey: how fast the car goes on each road, how far is left, the small route card on screen,
// and the calm change of scene from one destination to the next (mist, a flight over the real world
// map, then the reveal) while the next place is built a piece per frame.
//
// It knows nothing about three.js or the engine beyond what a route tells it:
//   route = { def, length (m), limitAt(s) km/h, roadX(s)?, roadY(s)?, events?, label(s)? }
//
//   const journey = createJourney({
//     places,                      // destination definitions (src/places/index.js)
//     load: async (def) => route,  // build the next route; may take seconds
//     apply(route, def),           // swap the world over to it (runs behind the map)
//     arrive(route, def, start),   // put the car at `start` metres; set time of day, weather, camera
//     build(route) => done,        // called once a frame behind the map: build one piece, true when full
//     warm: async (route),         // optional: compile shaders before the reveal
//     vehicle: () => ({ speed (km/h), sound, category, length }),
//     openChooser(),               // optional: the full destination menu
//     discard(route),              // optional: a route that was loaded and then not used
//     onPhase(phase),              // optional: 'drive' | 'leaving' | 'flight' | 'building' | 'arriving'
//     pace: 0 | 1 | 2,             // thong thả, vừa, nhanh
//     flightSeconds: 8.5,          // the shortest the map is shown (longer if load() needs it)
//   });
//   await journey.start(id);                     // first destination, straight in
//   journey.goTo(id);                            // the player chose a place: change scene now
//   each frame:  const j = journey.update({ dt, s, leader?: { gap, v }, wet, haze, air: '#rrggbb', idle });
//                if (j.v !== null) v = j.v;  s += v * dt;  draw the 3D scene only while j.render is true
// Other calls: setNext(id), setTour(active, ids), pace = 0|1|2, estimate(def, vehicle) in minutes,
// vehicleChanged(), clear() when the game goes back to an endless map, dispose().
import css from './journey.css';
import earthUrl from '../assets/journey/earth.jpg';

/* ================================ where places are ================================ */
// [latitude, longitude] of the capital (or a central point) by ISO 3166 code, for places that do not
// give `geo: [lat, lon]` and are not in the list of well-known destinations below.
const COUNTRIES = {};
`ad42.5,1.5 ae24.5,54.4 af34.5,69.2 ag17.1,-61.8 al41.3,19.8 am40.2,44.5 ao-8.8,13.2 aq-64.8,-62.9 ar-34.6,-58.4
as-14.3,-170.7 at48.2,16.4 au-35.3,149.1 az40.4,49.9 ba43.9,18.4 bb13.1,-59.6 bd23.8,90.4 be50.8,4.4 bf12.4,-1.5 bg42.7,23.3
bh26.2,50.6 bi-3.4,29.4 bj6.5,2.6 bn4.9,114.9 bo-16.5,-68.1 br-15.8,-47.9 bs25,-77.3 bt27.5,89.6 bw-24.7,25.9 by53.9,27.6
bz17.3,-88.8 ca45.4,-75.7 cd-4.3,15.3 cf4.4,18.6 cg-4.3,15.2 ch46.9,7.4 ci6.8,-5.3 ck-21.2,-159.8 cl-33.4,-70.7 cm3.9,11.5
cn39.9,116.4 co4.7,-74.1 cr9.9,-84.1 cu23.1,-82.4 cv14.9,-23.5 cy35.2,33.4 cz50.1,14.4 de52.5,13.4 dj11.6,43.1 dk55.7,12.6
dm15.3,-61.4 do18.5,-69.9 dz36.8,3.1 ec-0.2,-78.5 ee59.4,24.8 eg30,31.2 er15.3,38.9 es40.4,-3.7 et9,38.7 fi60.2,24.9
fj-18.1,178.4 fm6.9,158.2 fo62,-6.8 fr48.9,2.4 ga0.4,9.5 gb51.5,-0.1 gd12.1,-61.7 ge41.7,44.8 gh5.6,-0.2 gl64.2,-51.7
gm13.5,-16.6 gn9.5,-13.7 gq3.8,8.8 gr38,23.7 gt14.6,-90.5 gu13.5,144.8 gw11.9,-15.6 gy6.8,-58.2 hk22.3,114.2 hn14.1,-87.2
hr45.8,16 ht18.5,-72.3 hu47.5,19 id-6.2,106.8 ie53.3,-6.3 il31.8,35.2 in28.6,77.2 iq33.3,44.4 ir35.7,51.4 is64.1,-21.9
it41.9,12.5 jm18,-76.8 jo32,35.9 jp35.7,139.7 ke-1.3,36.8 kg42.9,74.6 kh11.6,104.9 ki1.3,173 km-11.7,43.3 kn17.3,-62.7
kp39,125.8 kr37.6,127 kw29.4,48 ky19.3,-81.4 kz51.2,71.4 la18,102.6 lb33.9,35.5 lc14,-61 li47.1,9.5 lk6.9,79.9 lr6.3,-10.8
ls-29.3,27.5 lt54.7,25.3 lu49.6,6.1 lv56.9,24.1 ly32.9,13.2 ma34,-6.8 mc43.7,7.4 md47,28.9 me42.4,19.3 mg-18.9,47.5 mh7.1,171.4
mk42,21.4 ml12.6,-8 mm19.8,96.1 mn47.9,106.9 mo22.2,113.5 mr18.1,-16 mt35.9,14.5 mu-20.2,57.5 mv4.2,73.5 mw-14,33.8
mx19.4,-99.1 my3.1,101.7 mz-26,32.6 na-22.6,17.1 nc-22.3,166.5 ne13.5,2.1 ng9.1,7.5 ni12.1,-86.3 nl52.4,4.9 no59.9,10.8
np27.7,85.3 nr-0.5,166.9 nu-19.1,-169.9 nz-41.3,174.8 om23.6,58.4 pa9,-79.5 pe-12,-77 pf-17.5,-149.6 pg-9.4,147.2 ph14.6,121
pk33.7,73.1 pl52.2,21 pr18.4,-66.1 ps31.9,35.2 pt38.7,-9.1 pw7.5,134.6 py-25.3,-57.6 qa25.3,51.5 re-20.9,55.5 ro44.4,26.1
rs44.8,20.5 ru55.8,37.6 rw-1.9,30.1 sa24.7,46.7 sb-9.4,160 sc-4.6,55.5 sd15.6,32.5 se59.3,18.1 sg1.35,103.8 si46.1,14.5
sj78.2,15.6 sk48.1,17.1 sl8.5,-13.2 sm43.9,12.4 sn14.7,-17.5 so2,45.3 sr5.9,-55.2 ss4.9,31.6 st0.3,6.7 sv13.7,-89.2
sy33.5,36.3 sz-26.3,31.1 td12.1,15 tg6.1,1.2 th13.8,100.5 tj38.6,68.8 tl-8.6,125.6 tm37.9,58.4 tn36.8,10.2 to-21.1,-175.2
tr39.9,32.9 tt10.7,-61.5 tv-8.5,179.2 tw25,121.5 tz-6.8,39.3 ua50.5,30.5 ug0.3,32.6 us38.9,-77 uy-34.9,-56.2 uz41.3,69.3
va41.9,12.45 vc13.2,-61.2 ve10.5,-66.9 vn21,105.8 vu-17.7,168.3 ws-13.8,-171.8 xk42.7,21.2 ye15.4,44.2 za-25.7,28.2
zm-15.4,28.3 zw-17.8,31`.split(/\s+/).forEach((e) => { COUNTRIES[e.slice(0, 2)] = e.slice(2).split(',').map(Number); });

// well-known destinations, keyed by the slug of a place id or by its name without accents and spaces
const SPOTS = {};
`hoian15.9,108.3 hanoi21,105.85 hue16.5,107.6 danang16.05,108.2 halong20.9,107.05 halongbay20.85,107.1 sapa22.34,103.84
dalat11.94,108.44 ninhbinh20.25,105.97 trangan20.25,105.9 cantho10.03,105.78 mekong10.2,105.9 phuquoc10.2,103.97
mucangchai21.85,104.09 hagiang23.05,104.98 phongnha17.6,106.28 muine10.95,108.28 nhatrang12.24,109.19 saigon10.78,106.7
hochiminh10.78,106.7 quynhon13.78,109.22 mocchau20.85,104.63 condao8.68,106.6 caobang22.67,106.26 phanthiet10.93,108.1
vungtau10.35,107.08 haiphong20.86,106.68 quangbinh17.47,106.6 buonmathuot12.67,108.05 pleiku13.98,108 angiang10.5,105.1
kyoto35.01,135.77 tokyo35.68,139.76 osaka34.69,135.5 nara34.68,135.83 hokkaido43.3,142.4 fuji35.36,138.73 kawaguchiko35.5,138.76
kamakura35.32,139.55 hiroshima34.39,132.46 okinawa26.2,127.7 sapporo43.06,141.35 shirakawago36.26,136.9 kanazawa36.56,136.65
hakone35.23,139.03 nikko36.75,139.6 furano43.34,142.38 biei43.59,142.47 seoul37.57,126.98 busan35.18,129.08 jeju33.4,126.55
gyeongju35.86,129.22 beijing39.9,116.4 shanghai31.23,121.47 xian34.34,108.94 guilin25.27,110.29 yangshuo24.78,110.5
lijiang26.87,100.23 zhangjiajie29.12,110.48 chengdu30.57,104.07 hangzhou30.25,120.16 suzhou31.3,120.58 hongkong22.3,114.17
harbin45.8,126.53 dunhuang40.14,94.66 lhasa29.65,91.14 taipei25.03,121.57 jiufen25.11,121.84 taroko24.17,121.62
bangkok13.75,100.5 chiangmai18.79,98.98 phuket7.95,98.34 krabi8.09,98.91 ayutthaya14.35,100.58 sukhothai17.02,99.7
angkor13.41,103.87 siemreap13.36,103.86 phnompenh11.56,104.92 kampot10.6,104.18 luangprabang19.89,102.13 vangvieng18.92,102.45
vientiane17.97,102.6 champasak14.9,105.87 bagan21.17,94.86 mandalay21.98,96.08 yangon16.87,96.2 inle20.55,96.91
singapore1.29,103.85 kualalumpur3.14,101.69 penang5.41,100.33 georgetown5.41,100.34 melaka2.19,102.25 cameron4.47,101.38
bali-8.4,115.2 ubud-8.51,115.26 yogyakarta-7.8,110.37 borobudur-7.61,110.2 bromo-7.94,112.95 komodo-8.55,119.49
toraja-2.97,119.9 manila14.6,120.98 palawan9.8,118.7 elnido11.2,119.42 banaue16.92,121.06 vigan17.57,120.39 bohol9.85,124.14
delhi28.61,77.21 agra27.18,78.04 jaipur26.91,75.79 varanasi25.32,82.99 kerala9.5,76.35 alleppey9.5,76.34 udaipur24.58,73.71
jodhpur26.24,73.02 jaisalmer26.92,70.91 ladakh34.15,77.58 leh34.16,77.58 goa15.5,73.9 darjeeling27.04,88.26 munnar10.09,77.06
mumbai19.07,72.88 hampi15.34,76.46 kashmir34.08,74.8 amritsar31.62,74.88 kathmandu27.72,85.32 pokhara28.21,83.99
thimphu27.47,89.64 paro27.43,89.42 colombo6.93,79.85 kandy7.29,80.63 ella6.87,81.05 galle6.03,80.22 sigiriya7.96,80.76
maldives4.17,73.51 male4.17,73.51 tashkent41.3,69.24 samarkand39.65,66.96 bukhara39.77,64.42 khiva41.38,60.36
almaty43.24,76.95 issykkul42.45,77.3 ulaanbaatar47.89,106.91 gobi43.5,104 hunza36.32,74.65 skardu35.3,75.63
istanbul41.01,28.98 cappadocia38.66,34.85 goreme38.64,34.83 pamukkale37.92,29.12 antalya36.89,30.7 bodrum37.03,27.43
dubai25.2,55.27 abudhabi24.45,54.38 muscat23.59,58.41 nizwa22.93,57.53 petra30.33,35.44 wadirum29.58,35.42 amman31.95,35.93
jerusalem31.78,35.22 deadsea31.5,35.48 doha25.29,51.53 riyadh24.71,46.68 alula26.61,37.92 isfahan32.65,51.67 shiraz29.59,52.58
yazd31.9,54.37 tehran35.69,51.39 beirut33.89,35.5 tbilisi41.72,44.79 kazbegi42.66,44.64 yerevan40.18,44.51 baku40.41,49.87
shibam15.93,48.63 socotra12.5,53.9
paris48.86,2.35 provence43.9,5.3 nice43.7,7.27 chamonix45.92,6.87 montsaintmichel48.64,-1.51 alsace48.2,7.35 colmar48.08,7.36
loire47.4,0.9 bordeaux44.84,-0.58 london51.51,-0.13 edinburgh55.95,-3.19 cotswolds51.83,-1.84 lakedistrict54.46,-3.09
highlands57.1,-4.7 skye57.35,-6.2 cornwall50.3,-5 bath51.38,-2.36 oxford51.75,-1.26 dublin53.35,-6.26 kerry52.0,-9.6
cliffsofmoher52.97,-9.43 reykjavik64.15,-21.94 vik63.42,-19.01 iceland64.5,-18.5 amsterdam52.37,4.9 bruges51.21,3.22
brussels50.85,4.35 luxembourg49.61,6.13 berlin52.52,13.4 bavaria47.6,11.1 neuschwanstein47.56,10.75 rhine50.1,7.7
hamburg53.55,9.99 munich48.14,11.58 rothenburg49.38,10.18 blackforest48.0,8.2 vienna48.21,16.37 hallstatt47.56,13.65
salzburg47.81,13.06 zermatt46.02,7.75 lucerne47.05,8.31 interlaken46.69,7.86 rome41.9,12.5 venice45.44,12.32
florence43.77,11.26 tuscany43.3,11.3 valdorcia43.05,11.6 amalfi40.63,14.6 positano40.63,14.48 cinqueterre44.12,9.71
naples40.85,14.27 sicily37.6,14.0 milan45.46,9.19 como46.0,9.27 dolomites46.5,11.85 matera40.67,16.6 puglia40.8,17.2
barcelona41.39,2.17 madrid40.42,-3.7 seville37.39,-5.98 granada37.18,-3.6 andalusia37.0,-5.0 ronda36.74,-5.17
mallorca39.6,3.0 sansebastian43.32,-1.98 toledo39.86,-4.03 lisbon38.72,-9.14 porto41.15,-8.61 sintra38.8,-9.39
douro41.16,-7.79 madeira32.75,-17.0 azores37.8,-25.5 santorini36.39,25.46 athens37.98,23.73 meteora39.72,21.63
mykonos37.45,25.33 crete35.3,24.9 dubrovnik42.65,18.09 split43.51,16.44 plitvice44.87,15.62 ljubljana46.06,14.51
bled46.37,14.09 budapest47.5,19.04 prague50.08,14.44 ceskykrumlov48.81,14.32 krakow50.06,19.94 warsaw52.23,21.01
zakopane49.3,19.95 bucharest44.43,26.1 transylvania46.2,24.8 brasov45.66,25.6 sofia42.7,23.32 belgrade44.79,20.45
sarajevo43.86,18.41 mostar43.34,17.81 kotor42.42,18.77 tirana41.33,19.82 berat40.71,19.95 ohrid41.12,20.8
copenhagen55.68,12.57 faroe62.0,-6.9 stockholm59.33,18.07 oslo59.91,10.75 bergen60.39,5.32 geiranger62.1,7.21
geirangerfjord62.1,7.1 lofoten68.2,13.9 tromso69.65,18.96 senja69.3,17.5 helsinki60.17,24.94 rovaniemi66.5,25.73
lapland68.0,25.0 tallinn59.44,24.75 riga56.95,24.11 vilnius54.69,25.28 moscow55.76,37.62 stpetersburg59.93,30.34
baikal53.2,107.3 kyiv50.45,30.52 lviv49.84,24.03 monaco43.74,7.42 valletta35.9,14.51 andorra42.51,1.52
svalbard78.22,15.65 longyearbyen78.22,15.65 greenland69.2,-51.1 ilulissat69.22,-51.1
marrakech31.63,-8.0 fes34.03,-5.0 chefchaouen35.17,-5.27 merzouga31.1,-4.0 sahara30.0,0.0 essaouira31.51,-9.77
cairo30.04,31.24 giza29.98,31.13 luxor25.69,32.64 aswan24.09,32.9 siwa29.2,25.52 tunis36.81,10.18 sidibousaid36.87,10.35
capetown-33.92,18.42 gardenroute-34.0,23.0 kruger-24.0,31.5 drakensberg-29.0,29.4 sossusvlei-24.73,15.29 namib-24.7,15.5
victoriafalls-17.92,25.86 serengeti-2.33,34.83 masaimara-1.5,35.1 amboseli-2.65,37.26 nairobi-1.29,36.82
zanzibar-6.16,39.2 kilimanjaro-3.07,37.35 addisababa9.03,38.74 lalibela12.03,39.04 dakar14.72,-17.47
morondava-20.28,44.28 madagascar-20.0,46.9 mauritius-20.25,57.55 seychelles-4.6,55.45 okavango-19.3,22.9 accra5.6,-0.19
lagos6.52,3.38 timbuktu16.77,-3.0 djenne13.91,-4.56
newyork40.71,-74.01 sanfrancisco37.77,-122.42 losangeles34.05,-118.24 miami25.76,-80.19 neworleans29.95,-90.07
chicago41.88,-87.63 boston42.36,-71.06 vermont44.1,-72.7 hawaii20.8,-156.3 maui20.8,-156.3 alaska61.2,-149.9
yellowstone44.6,-110.5 grandcanyon36.06,-112.14 monumentvalley36.98,-110.1 yosemite37.75,-119.59 bigsur36.27,-121.81
santafe35.69,-105.94 nashville36.16,-86.78 washington38.9,-77.04 seattle47.61,-122.33 keywest24.56,-81.78
utah38.6,-109.6 vancouver49.28,-123.12 banff51.18,-115.57 jasper52.87,-118.08 quebec46.81,-71.21
montreal45.5,-73.57 toronto43.65,-79.38 niagara43.09,-79.07 yukon60.7,-135.05 churchill58.77,-94.17
mexicocity19.43,-99.13 oaxaca17.07,-96.72 guanajuato21.02,-101.26 tulum20.21,-87.43 chichenitza20.68,-88.57
havana23.11,-82.37 trinidad21.8,-79.98 antiguaguatemala14.56,-90.73 antigua14.56,-90.73 cartagena10.39,-75.48
panamacity8.98,-79.52 montegobay18.47,-77.92 nassau25.05,-77.35 sanjuan18.47,-66.11
rio-22.91,-43.17 riodejaneiro-22.91,-43.17 saopaulo-23.55,-46.63 salvador-12.97,-38.5 amazon-3.1,-60.0
iguazu-25.69,-54.44 buenosaires-34.6,-58.38 mendoza-32.89,-68.85 patagonia-49.3,-72.9 elchalten-49.33,-72.89
ushuaia-54.8,-68.3 santiago-33.45,-70.67 atacama-22.91,-68.2 valparaiso-33.05,-71.62 torresdelpaine-51.0,-73.0
rapanui-27.11,-109.35 easterisland-27.11,-109.35 cusco-13.53,-71.97 machupicchu-13.16,-72.55 sacredvalley-13.3,-72.1
lima-12.05,-77.04 arequipa-16.41,-71.54 titicaca-15.84,-70.02 uyuni-20.46,-66.83 lapaz-16.5,-68.15 quito-0.18,-78.47
galapagos-0.74,-90.3 bogota4.71,-74.07 medellin6.24,-75.58 salento4.64,-75.57 canaima6.24,-62.85 montevideo-34.9,-56.16
coloniadelsacramento-34.47,-57.84
sydney-33.87,151.21 melbourne-37.81,144.96 greatoceanroad-38.68,143.39 uluru-25.34,131.04 cairns-16.92,145.77
tasmania-42.0,146.6 perth-31.95,115.86 byronbay-28.65,153.61 auckland-36.85,174.76 rotorua-38.14,176.25
queenstown-45.03,168.66 milfordsound-44.67,167.93 hobbiton-37.87,175.68 tekapo-44.0,170.48 fiji-17.8,178.0
borabora-16.5,-151.74 tahiti-17.65,-149.45 samoa-13.8,-171.8 vanuatu-17.73,168.32 noumea-22.27,166.45
antarctica-64.8,-62.9 mcmurdo-77.85,166.67 deception-62.97,-60.65 paradisebay-64.85,-62.9`
  .split(/\s+/).forEach((e) => {
    const m = /^([a-z]+)(-?[\d.]+),(-?[\d.]+)$/.exec(e);
    if (m) SPOTS[m[1]] = [Number(m[2]), Number(m[3])];
  });

const CONTINENT_POINT = { asia: [30, 100], 'middle-east': [30, 45], europe: [50, 12], africa: [2, 20], 'north-america': [40, -100], 'south-america': [-18, -60], oceania: [-28, 145], antarctica: [-70, -60] };

export const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');

export function geoOf(def) {
  const g = def?.geo;
  if (Array.isArray(g) && Number.isFinite(g[0]) && Number.isFinite(g[1])) return g;
  const id = String(def?.id || ''), iso = id.slice(0, 2), slug = fold(id.slice(3));
  return SPOTS[slug] || SPOTS[fold(def?.name)] || COUNTRIES[iso] || CONTINENT_POINT[def?.continent] || [20, 0];
}

export function distanceKm(a, b) {
  const R = Math.PI / 180, dLat = (b[0] - a[0]) * R, dLon = (b[1] - a[1]) * R;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/* ================================ the world tour ================================ */
// once round the world, neighbour to neighbour
const LOOP = ['asia', 'oceania', 'antarctica', 'south-america', 'north-america', 'europe', 'africa', 'middle-east'];

// crossing a border counts as a few hundred kilometres more, so a country is seen through before the next
const hop = (a, b) => distanceKm(a.at, b.at) + (a.def?.country !== b.def?.country ? 450 : 0);

// shortest open path from `from` through every place of `list`, leaning towards `to` at the end
function openPath(from, list, to) {
  const left = list.slice(), path = [];
  let at = from;
  while (left.length) { // nearest neighbour first
    let best = 0;
    for (let i = 1; i < left.length; i++) if (hop(at, left[i]) < hop(at, left[best])) best = i;
    path.push(...left.splice(best, 1));
    at = path[path.length - 1];
  }
  // then untangle crossings (2-opt), the two ends held
  const pts = [from, ...path];
  const d = (i, j) => (j < pts.length ? hop(pts[i], pts[j]) : to ? distanceKm(pts[i].at, to) : 0);
  for (let pass = 0, again = true; again && pass < 12; pass++) {
    again = false;
    for (let i = 1; i < pts.length - 1; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const before = hop(pts[i - 1], pts[i]) + d(j, j + 1);
        const after = hop(pts[i - 1], pts[j]) + d(i, j + 1);
        if (after < before - 1) {
          for (let a = i, b = j; a < b; a++, b--) {
            [pts[a], pts[b]] = [pts[b], pts[a]];
            [path[a - 1], path[b - 1]] = [path[b - 1], path[a - 1]];
          }
          again = true;
        }
      }
    }
  }
  return path;
}

// ids in visiting order, starting with `currentId`. `only` limits the tour, `skip` leaves out places seen.
export function geoTour(places, currentId, { only, skip } = {}) {
  const items = places.map((def) => ({ def, at: geoOf(def) }));
  const start = items.find((p) => p.def.id === currentId);
  const groups = new Map();
  for (const p of items) {
    if (p === start || (only && !only.has(p.def.id)) || skip?.has(p.def.id)) continue;
    const key = p.def.continent || 'other';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  const from = Math.max(0, LOOP.indexOf(start?.def.continent));
  const order = [...LOOP.slice(from), ...LOOP.slice(0, from)].filter((k) => groups.has(k));
  for (const k of groups.keys()) if (!order.includes(k)) order.push(k);
  const centre = (list) => {
    const lon = Math.atan2(list.reduce((a, p) => a + Math.sin((p.at[1] * Math.PI) / 180), 0), list.reduce((a, p) => a + Math.cos((p.at[1] * Math.PI) / 180), 0));
    return [list.reduce((a, p) => a + p.at[0], 0) / list.length, (lon * 180) / Math.PI];
  };
  const out = start ? [start.def.id] : [];
  let at = start ?? { at: [21, 105.85] };
  order.forEach((key, i) => {
    const next = groups.get(order[i + 1]);
    const path = openPath(at, groups.get(key), next && centre(next));
    out.push(...path.map((p) => p.def.id));
    at = path[path.length - 1];
  });
  return out;
}

/* ================================ speed ================================ */
export const PACES = [['Thong thả', 0.85], ['Vừa', 1], ['Nhanh', 1.15]];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// how a vehicle drives, from what the garage says about it
export function vehicleSpec(v = {}) {
  const speed = v.speed > 0 ? v.speed : 80; // km/h it is happy to cruise at
  const cat = fold(v.category), pedal = v.sound === 'bike' || /dap|thoso/.test(cat) || speed <= 20;
  const moto = !pedal && /moto|xemay/.test(cat);
  const big = !pedal && (/xelon/.test(cat) || v.length > 6.5);
  // a: pulling away, b: comfortable braking (m/s²), side: comfortable cornering (m/s²)
  const feel = pedal ? { a: 0.55, b: 1.0, side: 1.8 } : moto ? { a: 2.0, b: 2.0, side: 2.2 } : big ? { a: 0.75, b: 1.1, side: 1.1 } : { a: 1.5, b: 1.6, side: 1.7 };
  return { top: speed, pedal, ...feel };
}

const STEP = 10;
// The speed to hold at every 10 m of a route for one vehicle and pace, with braking begun early
// enough, and the time left from every point. Everything on the route card comes from this.
export function planRoute(route, vehicle, pace = 1) {
  const spec = vehicleSpec(vehicle), k = PACES[pace]?.[1] ?? 1;
  const length = route.length, n = Math.ceil(length / STEP) + 1;
  const v = new Float32Array(n), left = new Float32Array(n);
  const slow = (route.events || []).filter((e) => e.slow > 0);
  for (let i = 0; i < n; i++) {
    const s = i * STEP, limit = route.limitAt(s);
    // never much over the road's limit, never much over what the vehicle likes
    let cap = Math.min(spec.top * k, limit * Math.min(k, 1.08)) / 3.6;
    if (route.roadX) {
      const bend = Math.abs(route.roadX(s - 12) - 2 * route.roadX(s) + route.roadX(s + 12)) / 144;
      cap = Math.min(cap, Math.sqrt(spec.side / Math.max(bend, 1e-6)));
    }
    if (spec.pedal && route.roadY) { // legs feel the hills
      const grade = (route.roadY(s + 10) - route.roadY(s - 10)) / 20;
      cap *= clamp(1 - 5 * grade, 0.65, 1.15);
    }
    for (const e of slow) if (s > e.at - 30 && s < e.at + e.span + 10) cap = Math.min(cap, e.slow / 3.6);
    v[i] = Math.max(cap, 1.5);
  }
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * spec.b * STEP));
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * spec.a * STEP));
  for (let i = n - 2; i >= 0; i--) left[i] = left[i + 1] + STEP / ((v[i] + v[i + 1]) / 2);
  const at = (table, s) => {
    const u = clamp(s / STEP, 0, n - 1.001), i = Math.floor(u);
    return table[i] + (table[i + 1] - table[i]) * (u - i);
  };
  return { spec, length, speedAt: (s) => at(v, s), timeLeft: (s) => at(left, s), total: left[0] };
}

// minutes a destination takes with a vehicle, for menus that have not loaded it
export function estimateMinutes(def, vehicle, pace = 1) {
  const r = def.route || {}, limits = r.zones?.length ? r.zones : [{ from: 0, limit: r.limit ?? 50 }];
  const route = { length: r.length || 5000, limitAt: (s) => limits.reduce((a, z) => (s >= z.from ? z.limit : a), r.limit ?? limits[0].limit) };
  return (planRoute(route, vehicle, pace).total * 1.02) / 60;
}

// follows a plan with gentle pedal work, and keeps its distance from a slower vehicle ahead
export function createDriver() {
  const state = { v: 0, a: 0, t: 0 };
  return {
    state,
    snap(v) { state.v = v; state.a = 0; },
    step(dt, plan, s, { factor = 1, leader = null, cap = Infinity } = {}) {
      if (dt <= 0) return state.v;
      state.t += dt;
      const { a, b } = plan.spec;
      const breathe = 1 + 0.012 * Math.sin(state.t * 0.23) + 0.008 * Math.sin(state.t * 0.61 + 2);
      const target = Math.min(cap, plan.speedAt(s + state.v * 0.8) * factor * breathe);
      let aim = clamp((target - state.v) / 1.6, -1.5 * b, a);
      if (leader && leader.gap < 160) { // intelligent driver model: 1.6 s headway, 5 m standing
        const want = 5 + Math.max(0, state.v * 1.6 + (state.v * (state.v - leader.v)) / (2 * Math.sqrt(a * b)));
        const idm = a * (1 - (state.v / Math.max(target, 0.5)) ** 4 - (want / Math.max(leader.gap, 0.8)) ** 2);
        aim = Math.min(aim, Math.max(idm, -4));
      }
      const jerk = (aim < state.a ? 3 : 1.6) * dt; // pedals move, they do not jump
      state.a += clamp(aim - state.a, -jerk, jerk);
      state.v = Math.max(0, state.v + state.a * dt);
      return state.v;
    },
  };
}

/* ================================ words ================================ */
const nf = (n, d = 1) => n.toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
const km = (m) => nf(m / 1000);
const metres = (m) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${km(m)} km`);
const minutes = (sec) => (sec < 50 ? 'sắp đến nơi' : `còn khoảng ${Math.max(1, Math.round(sec / 60))} phút`);
const farKm = (k) => `${Math.round(k < 100 ? k : Math.round(k / 10) * 10).toLocaleString('vi-VN')} km`;

/* ================================ screen ================================ */
function el(tag, props, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...kids.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
let cssAdded = false;

// The line drawn on the map as [lat, lon]: a gentle bow from one place to the other, the short way
// round (longitude left unwrapped). Unlike a true great circle it never climbs out of the picture
// over a pole; the distance written under it is still the real one.
function flightArc(a, b, n = 96) {
  const dLon = ((((b[1] - a[1]) % 360) + 540) % 360) - 180, dLat = b[0] - a[0];
  const lift = Math.min(Math.abs(dLon) * 0.2 + Math.abs(dLat) * 0.06, 34);
  const midLat = (a[0] + b[0]) / 2;
  const top = Math.min(midLat + 2 * lift, Math.max(a[0], b[0], 150 - Math.abs(midLat))); // control point
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [u * u * a[0] + 2 * u * t * top + t * t * b[0], a[1] + dLon * t];
  });
}

const easeFlight = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2) * 0.6 + t * t * (3 - 2 * t) * 0.4;
const inverseEase = (y) => {
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (easeFlight(m) < y) lo = m; else hi = m; }
  return (lo + hi) / 2;
};

// The map is painted once on a canvas; after that only transforms and opacity move, which the
// browser animates off the main thread, so it stays smooth while the next place is being built.
function createMap(root) {
  const earth = new Image();
  let ready = null;
  const decode = () => (ready ||= new Promise((resolve) => {
    earth.onload = () => (earth.decode ? earth.decode().then(resolve, resolve) : resolve());
    earth.onerror = resolve;
    earth.src = earthUrl;
  }));

  const canvas = el('canvas', { class: 'jn-earth' });
  const marks = el('div', { class: 'jn-marks' });
  const stage = el('div', { class: 'jn-stage' }, canvas, marks);
  const caption = el('div', { class: 'jn-caption' });
  const waiting = el('div', { class: 'jn-waiting' }, 'Đang dựng cảnh mới', el('i'), el('i'), el('i'));
  const credit = el('div', { class: 'jn-credit' }, 'Ảnh vệ tinh: NASA Blue Marble');
  const box = el('div', { class: 'jn-flight', 'aria-live': 'polite' }, stage, el('div', { class: 'jn-shade' }), caption, waiting, credit);
  root.append(box);
  let animations = [], shown = null;
  const resized = () => { if (shown && box.classList.contains('on')) draw(...shown); };
  addEventListener('resize', resized);

  function draw(from, to, seconds) {
    animations.forEach((a) => a.cancel());
    animations = [];
    marks.replaceChildren();
    const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const g = canvas.getContext('2d');
    const a = geoOf(from || to), b = geoOf(to);
    const path = flightArc(a, b);
    // frame both ends with room to breathe, never closer than the picture stays sharp
    const lats = path.map((p) => p[0]), lons = path.map((p) => p[1]);
    const lon0 = Math.min(...lons), lon1 = Math.max(...lons), lat0 = Math.min(...lats), lat1 = Math.max(...lats);
    const cx = (lon0 + lon1) / 2, aspect = W / H, tall = aspect < 1, near = distanceKm(a, b) < 1800;
    // the whole line must fit across; on a tall screen the world then sits as a band across it
    let spanX = Math.max((lon1 - lon0) * (tall ? 1.3 : 1.5) + (tall ? 12 : 8), near ? (tall ? 18 : 28) : 44);
    const spanY = Math.max(spanX / aspect, (lat1 - lat0) * 2 + (near ? 16 : 24));
    spanX = spanY * aspect;
    if (!tall && spanX > 330) spanX = 330;
    const high = spanX / aspect; // degrees of latitude the screen covers
    // the lower third is the caption's: keep both places above it, even if that looks past a pole
    let cy = (lat0 + lat1) / 2 - high * 0.07;
    if (high < 172) cy = clamp(cy, -86 + high / 2, 86 - high / 2);
    const highest = lat0 + high * 0.14, lowest = lat1 - high * 0.4;
    cy = lowest <= highest ? clamp(cy, lowest, highest) : (lowest + highest) / 2;
    const ppd = canvas.width / spanX; // canvas pixels per degree
    const left = cx - spanX / 2, top = cy + high / 2;
    g.fillStyle = '#06101f';
    g.fillRect(0, 0, canvas.width, canvas.height);
    if (earth.naturalWidth) {
      g.imageSmoothingQuality = 'high';
      for (let k = -2; k <= 2; k++) {
        const x = (-180 + k * 360 - left) * ppd;
        if (x < canvas.width && x + 360 * ppd > 0) g.drawImage(earth, x, (top - 90) * ppd, 360 * ppd + 1, 180 * ppd);
      }
    }
    g.fillStyle = 'rgba(10,22,48,.16)';
    g.fillRect(0, 0, canvas.width, canvas.height);
    // where the screen reaches past the poles the map fades into the dark
    for (const [lat, way] of [[90, 1], [-90, -1]]) {
      const y = (top - lat) * ppd, fade = 90 * dpr;
      if (y < -fade || y > canvas.height + fade) continue;
      const shade = g.createLinearGradient(0, y, 0, y + way * fade);
      shade.addColorStop(0, '#06101f');
      shade.addColorStop(1, 'rgba(6,16,31,0)');
      g.fillStyle = shade;
      g.fillRect(0, Math.min(y, y + way * fade), canvas.width, fade);
    }
    g.strokeStyle = 'rgba(190,215,255,.09)';
    g.lineWidth = dpr;
    const grid = spanX > 160 ? 30 : spanX > 70 ? 15 : 10;
    g.beginPath();
    for (let lon = Math.ceil(left / grid) * grid; lon < left + spanX; lon += grid) { const x = (lon - left) * ppd; g.moveTo(x, 0); g.lineTo(x, canvas.height); }
    for (let lat = Math.ceil(Math.max(-90, top - high) / grid) * grid; lat < Math.min(top, 90); lat += grid) { const y = (top - lat) * ppd; g.moveTo(0, y); g.lineTo(canvas.width, y); }
    g.stroke();

    const toScreen = ([lat, lon]) => ({ x: ((lon - left) * ppd) / dpr, y: ((top - lat) * ppd) / dpr });
    const points = path.map(toScreen);
    const A = points[0], B = points[points.length - 1];
    const moving = distanceKm(a, b) > 15;
    if (moving) {
      g.strokeStyle = 'rgba(255,238,214,.38)';
      g.lineWidth = 1.2 * dpr;
      g.setLineDash([3 * dpr, 6 * dpr]);
      g.beginPath();
      points.forEach((p, i) => (i ? g.lineTo(p.x * dpr, p.y * dpr) : g.moveTo(p.x * dpr, p.y * dpr)));
      g.stroke();
      g.setLineDash([]);
    }

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = seconds * 1000, lead = duration * 0.12, travel = duration * 0.72;
    const play = (node, frames, options) => animations.push(node.animate(frames, { fill: 'both', ...options }));
    // evenly spaced points along the arc, on screen
    const lengths = [0];
    for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
    const total = lengths[lengths.length - 1];
    const along = (f) => {
      const d = f * total;
      let i = 1;
      while (i < lengths.length - 1 && lengths[i] < d) i++;
      const t = (d - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1]);
      return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * clamp(t, 0, 1), y: points[i - 1].y + (points[i].y - points[i - 1].y) * clamp(t, 0, 1) };
    };

    const pin = (def, p, end, side) => {
      const label = el('span', { class: `jn-label jn-${side}` }, el('b', null, `${def.flag || ''} ${def.name}`), el('small', null, def.country || ''));
      const node = el('div', { class: `jn-pin ${end ? 'jn-to' : 'jn-from'}`, style: `left:${p.x}px;top:${p.y}px` }, el('i'), label);
      marks.append(node);
      return node;
    };
    const rightwards = B.x >= A.x;
    const sideFor = (p, want) => (want === 'left' && p.x < 190 ? 'right' : want === 'right' && p.x > W - 190 ? 'left' : want);
    if (from && moving) play(pin(from, A, false, sideFor(A, rightwards ? 'left' : 'right')), [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 200 });
    play(pin(to, B, true, sideFor(B, rightwards ? 'right' : 'left')), [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: moving ? lead + travel * 0.55 : 300 });

    if (moving) {
      const count = clamp(Math.round(total / 11), 8, 110);
      for (let i = 1; i < count; i++) {
        const f = i / count, p = along(f);
        const dot = el('i', { class: 'jn-dot', style: `left:${p.x}px;top:${p.y}px` });
        marks.append(dot);
        play(dot, [{ opacity: 0 }, { opacity: 0.35 + 0.6 * f }], { duration: 400, delay: lead + travel * inverseEase(f) });
      }
      const traveller = el('div', { class: 'jn-traveller' }, el('i'));
      marks.append(traveller);
      play(traveller, Array.from({ length: 61 }, (_, i) => {
        const p = along(easeFlight(i / 60));
        return { transform: `translate(${p.x}px, ${p.y}px)` };
      }), { duration: travel, delay: lead });
    }
    // a slow lean towards where we are going
    const origin = `${B.x}px ${B.y}px`;
    stage.style.transformOrigin = origin;
    if (!still) play(stage, [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }], { duration: duration + 6000, easing: 'cubic-bezier(.3,0,.4,1)' });

    caption.replaceChildren(
      el('small', null, from && moving ? `Rời ${from.name} · đến` : moving ? 'Đến' : 'Thêm một vòng nữa'),
      el('h2', null, to.name),
      el('div', { class: 'jn-sub' }, [`${to.flag || ''} ${to.country || ''}`.trim(), from && moving ? `cách ${farKm(distanceKm(a, b))}` : ''].filter(Boolean).join(' · ')),
      to.blurb ? el('p', null, to.blurb) : null,
    );
    play(caption, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 900, delay: 250, easing: 'ease-out' });
  }

  return {
    decode,
    show(from, to, seconds) { shown = [from, to, seconds]; draw(...shown); box.classList.add('on'); },
    destroy() { removeEventListener('resize', resized); },
    wait(on) { waiting.classList.toggle('on', on); },
    hide() { box.classList.remove('on'); waiting.classList.remove('on'); },
    clear() { animations.forEach((a) => a.cancel()); animations = []; marks.replaceChildren(); canvas.width = canvas.height = 1; },
  };
}

function createView(container, { onPick, onMore, onToggle }) {
  if (!cssAdded) { cssAdded = true; document.head.append(el('style', { 'data-journey': true }, css)); }
  const root = el('div', { class: 'jn' });
  const veil = el('div', { class: 'jn-veil' }, el('i'), el('i'), el('i'));
  const goodbye = el('div', { class: 'jn-goodbye' });
  root.append(veil, goodbye);
  const map = createMap(root);

  const title = el('div', { class: 'jn-title' });
  const flag = el('span', { class: 'jn-flag' }), name = el('b'), where = el('span', { class: 'jn-where' });
  const fill = el('i'), ticks = el('span'), dot = el('em');
  const bar = el('div', { class: 'jn-bar' }, fill, ticks, dot);
  const done = el('span'), time = el('span');
  const sight = el('div', { class: 'jn-sight' });
  const nextName = el('span');
  const change = el('button', { type: 'button', title: 'Chọn điểm đến tiếp theo', onclick: () => onToggle() }, 'Đổi');
  const card = el('div', { class: 'jn-card' },
    el('div', { class: 'jn-head' }, flag, el('div', null, name, where)),
    bar, el('div', { class: 'jn-nums' }, done, time), sight,
    el('div', { class: 'jn-next' }, nextName, change));
  const pickList = el('div', { class: 'jn-options' });
  const pick = el('div', { class: 'jn-pick', role: 'group', 'aria-label': 'Điểm đến tiếp theo' }, el('h4', null, 'Đi đâu tiếp?'), pickList);
  root.append(card, pick, title);
  container.append(root);

  // the game's buttons wrap to two or three rows on narrow windows: the choice of the next stop sits above them
  const bar2 = document.getElementById('ui');
  // On a short window there is no room for that choice between the route card and the buttons: while it is up
  // the buttons give it their place along the bottom.
  const fit = () => {
    if (!pick.classList.contains('on')) return document.body.classList.remove('jn-nobar');
    // the card at its full height: its "next" line is folded away while the pointer rests, and comes back with the buttons
    const foot = card.offsetTop + card.offsetHeight + (card.querySelector('.jn-next').offsetHeight ? 0 : 40);
    const low = !!bar2 && innerHeight - bar2.offsetHeight - pick.offsetHeight < foot + 4;
    pick.classList.toggle('low', low); // kept while the list fades out, so that it does not jump
    document.body.classList.toggle('jn-nobar', low);
  };
  addEventListener('resize', fit);
  const resized = bar2 && 'ResizeObserver' in window ? new ResizeObserver(() => {
    if (bar2.offsetHeight) root.style.setProperty('--jn-ui', `${bar2.offsetHeight}px`);
    fit();
  }) : null;
  resized?.observe(bar2);

  const written = new Map();
  const write = (node, text) => { if (written.get(node) !== text) { written.set(node, text); node.textContent = text; } };
  let titleTimer = 0;

  return {
    root, map, write,
    card(on) { card.classList.toggle('on', on); },
    place(def, events, length) {
      write(flag, def.flag || '');
      write(name, def.name);
      ticks.replaceChildren(...events.map((e) => el('s', { style: `left:${(e.at / length) * 100}%`, title: e.name })));
    },
    progress(f) { const p = `${(clamp(f, 0, 1) * 100).toFixed(2)}%`; fill.style.width = p; dot.style.left = p; [...ticks.children].forEach((t) => t.classList.toggle('past', parseFloat(t.style.left) < f * 100)); },
    where: (t) => write(where, t), done: (t) => write(done, t), time: (t) => write(time, t), sight: (t) => write(sight, t),
    next: (t, choice = true) => { write(nextName, t); change.hidden = !choice; },
    options(list, chosen) {
      pickList.replaceChildren(...list.map((o) => el('button', { type: 'button', 'aria-pressed': String(o.def.id === chosen), onclick: () => onPick(o.def.id) },
        el('b', null, `${o.def.flag || ''} ${o.def.name}`), el('small', null, [o.def.country, o.note].filter(Boolean).join(' · ')))),
      ...(onMore ? [el('button', { type: 'button', class: 'jn-more', onclick: onMore }, el('b', null, 'Tất cả điểm đến…'), el('small', null, 'Mở bản đồ'))] : []));
      fit();
    },
    pick(on) { pick.classList.toggle('on', on); fit(); },
    get picking() { return pick.classList.contains('on'); },
    veil(on, air) {
      if (air) root.style.setProperty('--jn-air', air);
      veil.classList.toggle('on', on);
    },
    goodbye(text) { goodbye.textContent = text || ''; goodbye.classList.toggle('on', !!text); },
    title(def, detail) {
      clearTimeout(titleTimer);
      title.replaceChildren(el('small', null, `${def.flag || ''} ${def.country || ''}`), el('h2', null, def.name), el('div', null, detail), def.blurb ? el('p', null, def.blurb) : '');
      // while the title is up the route card steps back (journey.css: only on windows where the two would collide)
      const show = (on) => { title.classList.toggle('on', on); root.classList.toggle('jn-titling', on); };
      show(true);
      titleTimer = setTimeout(() => show(false), 6500);
    },
    covering(on) { document.body.classList.toggle('jn-away', on); },
    dispose() { clearTimeout(titleTimer); resized?.disconnect(); removeEventListener('resize', fit); map.destroy(); root.remove(); document.body.classList.remove('jn-away', 'jn-nobar'); },
  };
}

/* ================================ the journey ================================ */
export function createJourney(options) {
  const {
    places = [], load, apply, arrive, build, warm, vehicle = () => ({}), openChooser, discard, onPhase,
    container = document.body, flightSeconds = 8.5,
  } = options;
  const byId = new Map(places.map((p) => [p.id, p]));
  const driver = createDriver();
  const visited = new Set();
  let remember = true; // false for a jump that is not a visit (the measurement)
  let pace = options.pace ?? 1;
  // the map and mist are animated by the browser on the wall clock, so the phases are timed by it too
  let phase = 'drive', began = performance.now();
  const elapsed = () => (performance.now() - began) / 1000;
  let route = null, plan = null, planKey = '';
  let target = null; // { def, route, failed, chosen }
  let queued = null, only = null;
  let auto = null; // { from, def }: where the tour goes after `from`
  let fromDef = null, start = 0, warmed = false, s = 0, hudAge = 9, pickShownFor = null, manualPick = 0;
  let namedEvents = [], failures = 0;

  const view = createView(container, {
    onPick: (id) => { api.setNext(id); manualPick = 4; },
    onMore: openChooser && (() => { view.pick(false); manualPick = 0; openChooser(); }),
    onToggle: () => { manualPick = view.picking ? 0 : 14; if (manualPick) refreshOptions(); view.pick(!!manualPick); },
  });
  setTimeout(() => view.map.decode(), 1500); // well before the first flight

  const setPhase = (p) => { phase = p; began = performance.now(); onPhase?.(p); };

  function replan() {
    const v = vehicle() || {};
    const key = `${route?.def.id}:${v.id}:${v.speed}:${pace}`;
    if (route && key !== planKey) { planKey = key; plan = planRoute(route, v, pace); }
    return plan;
  }

  function tourNext(fromId) {
    if (auto?.from !== fromId) auto = { from: fromId, def: findNext(fromId) };
    return auto.def;
  }
  function findNext(fromId) {
    let order = geoTour(places, fromId, { only, skip: visited }).filter((id) => id !== fromId);
    if (!order.length) { // been everywhere: go round again
      visited.clear();
      order = geoTour(places, fromId, { only }).filter((id) => id !== fromId);
    }
    return byId.get(order[0]) || byId.get(fromId) || places[0];
  }

  function suggestions() {
    const here = route?.def || fromDef;
    const out = [], seen = new Set([here?.id]);
    const add = (def, note) => {
      if (!def || seen.has(def.id)) return;
      seen.add(def.id);
      out.push({ def, note: note || (here ? `cách ${farKm(distanceKm(geoOf(here), geoOf(def)))}` : '') });
    };
    if (target) add(target.def);
    add(tourNext(here?.id));
    const rest = places.filter((p) => !seen.has(p.id) && !visited.has(p.id));
    const near = rest.slice().sort((a, b) => distanceKm(geoOf(here), geoOf(a)) - distanceKm(geoOf(here), geoOf(b)));
    add(near[0]);
    const far = rest.filter((p) => !seen.has(p.id) && p.continent !== here?.continent);
    add((far.length ? far : near.slice(1))[Math.floor(Math.random() * (far.length || Math.max(1, near.length - 1)))]);
    return out.slice(0, 3);
  }
  function refreshOptions() { view.options(suggestions(), target?.def.id); }

  function aim(def, chosen = false) {
    if (target?.def === def) { target.chosen ||= chosen; return target; }
    if (target?.route) discard?.(target.route);
    target = { def, route: null, failed: false, loading: false, chosen };
    return target;
  }
  function fetchTarget() {
    const t = target;
    if (!t || t.loading || t.route) return;
    t.loading = true;
    Promise.resolve().then(() => load(t.def)).then((r) => {
      if (target === t) t.route = r; else if (r) discard?.(r);
    }, (err) => {
      console.error(`journey: could not load ${t.def.id}: ${err?.stack || err}`);
      t.failed = true;
    });
  }

  function showMap() {
    view.map.show(fromDef, target.def, flightSeconds);
  }

  function leave() {
    fromDef = route?.def || null;
    manualPick = 0;
    view.pick(false);
    view.goodbye(fromDef && target.def !== fromDef ? `Tạm biệt ${fromDef.name}` : '');
    setPhase('leaving');
    view.map.decode();
  }

  function swap() {
    const next = target.route, def = target.def;
    target = null;
    failures = 0;
    apply(next, def);
    route = next;
    plan = null; planKey = '';
    if (remember) visited.add(def.id);
    auto = null;
    tourNext(def.id); // worked out once, here, behind the map
    replan();
    arrive?.(next, def, start);
    s = start;
    driver.snap(plan.speedAt(start));
    namedEvents = (next.events || []).filter((e) => e.name && e.kind && !e.kind.startsWith('_'));
    view.place(def, namedEvents, next.length);
    pickShownFor = null;
    hudAge = 0;
    hud();
  }

  function reveal(showTitle = true) {
    view.map.hide();
    view.veil(false);
    view.covering(false);
    view.card(true);
    if (showTitle) {
      const mins = Math.max(1, Math.round(plan.timeLeft(start) / 60));
      view.title(route.def, `${km(route.length - start)} km · khoảng ${mins} phút đường`);
    }
    setPhase('arriving');
  }

  function hud() {
    if (!route) return;
    const def = route.def, p = replan(), left = Math.max(0, route.length - s);
    view.progress(s / route.length);
    const segment = route.label?.(s)?.segment || '';
    view.where([def.country, segment].filter(Boolean).join(' · '));
    view.done(`${km(Math.min(Math.max(0, s), route.length))} / ${km(route.length)} km`);
    view.time(minutes(p.timeLeft(s)));
    const e = namedEvents.find((q) => q.at + (q.span || 0) + 15 > s);
    view.sight(!e ? (left < 400 ? 'Sắp hết chặng' : '') : e.at - s < 45 ? `Đang qua: ${e.name}` : `Phía trước: ${e.name} · ${metres(e.at - s)}`);
    const next = target?.def || tourNext(def.id);
    if (places.length > 1) view.next(`Kế tiếp: ${next.flag || ''} ${next.name}`);
    else view.next('Hết chặng sẽ đi lại một vòng', false);
  }

  const api = {
    get phase() { return phase; },
    get route() { return route; },
    get current() { return route?.def || null; },
    get next() { return target?.def || (route ? tourNext(route.def.id) : null); },
    get chosen() { return target?.chosen ? target.def.id : null; }, // the next stop, if the player picked it
    get distance() { return s; },
    get speed() { return driver.state.v; },
    element: view.root,
    get pace() { return pace; },
    set pace(v) { pace = clamp(Math.round(v), 0, PACES.length - 1); hudAge = 9; },
    plan: () => replan(),
    // another vehicle was chosen: it is already moving at its own cruising speed
    vehicleChanged() { if (route) driver.snap(replan().speedAt(s)); hudAge = 9; },
    estimate: (def, v = vehicle()) => (route?.def === def ? planRoute(route, v, pace).total / 60 : estimateMinutes(def, v, pace)),

    // choose where to go after this route
    setNext(id) {
      const def = byId.get(id);
      if (!def || phase === 'building' || phase === 'warming') return;
      if (phase === 'flight') return api.goTo(id);
      aim(def, true);
      hudAge = 9;
      if (view.picking) refreshOptions();
    },
    // the world-tour switch of the menu: ids limit the tour (favourites). The drive always goes on.
    setTour(active, ids) {
      only = active && ids?.length ? new Set(ids) : null;
      auto = null;
      hudAge = 9;
    },

    // go somewhere now
    goTo(id, { at = 0 } = {}) {
      const def = byId.get(id);
      if (!def) return console.error(`journey: unknown place ${id}`);
      if (phase === 'building' || phase === 'warming' || phase === 'jumping') { queued = id; return; }
      start = at;
      aim(def, true);
      if (phase === 'flight') { showMap(); began = performance.now(); fetchTarget(); return; }
      if (phase !== 'leaving') leave();
    },

    // the first destination, or a test jump: no flight; { instant: true } builds it all at once
    // ({ visit: false }: a look, not a visit, so the world tour still goes there)
    async start(id, { at = 0, instant = false, visit = true } = {}) {
      const def = byId.get(id) || places[0];
      if (!def) return;
      start = at;
      if (instant) {
        // a change of scene under way is dropped: its mist, world map and farewell go, this one takes over
        if (target?.route) discard?.(target.route);
        target = null; queued = null; manualPick = 0;
        view.map.hide(); view.map.clear(); view.veil(false); view.covering(false); view.goodbye(''); view.pick(false);
        setPhase('jumping');
      }
      aim(def, true);
      if (!instant) { view.veil(true); view.covering(true); setPhase('flight'); fromDef = null; view.map.decode().then(() => { if (target && phase === 'flight') showMap(); }); fetchTarget(); return; }
      // if this one cannot be built, take the first that can
      let r = null;
      for (const d of [def, ...places.filter((p) => p !== def)].slice(0, 4)) {
        try { r = await load(d); aim(d, true); break; } catch (err) { console.error(`journey: could not load ${d.id}: ${err?.stack || err}`); }
      }
      if (!r) { setPhase('drive'); throw new Error('journey: no destination could be built'); }
      target.route = r;
      remember = visit;
      try { swap(); } finally { remember = true; }
      for (let i = 0; build && i < 200 && !build(route); i++);
      await warm?.(route);
      view.card(true);
      setPhase('drive');
      if (queued) { const next = queued; queued = null; api.goTo(next); }
    },

    // no destination (the game went to one of its endless maps)
    clear() {
      route = null; plan = null; planKey = ''; target = null; queued = null;
      view.card(false); view.pick(false); view.veil(false); view.map.hide(); view.covering(false); view.goodbye('');
      setPhase('drive');
    },

    update({ dt = 0.016, s: at = s, leader = null, wet = 0, haze = 0, air, idle } = {}) {
      s = at;
      const since = elapsed();
      const p = route ? replan() : null;
      const factor = 1 - 0.08 * clamp(wet, 0, 1) - 0.14 * clamp(haze, 0, 1);
      let v = route ? 0 : null, render = true, cover = 0;

      if (phase === 'drive' && route) {
        v = driver.step(dt, p, s, { leader, factor });
        const toGo = route.length - s, remaining = p.timeLeft(s);
        // close to the end: offer the choice, then fetch and leave
        if (places.length > 1 && remaining < 30 && toGo > 60 && pickShownFor !== route) {
          pickShownFor = route;
          if (!target?.chosen) { aim(tourNext(route.def.id)); refreshOptions(); view.pick(true); }
        }
        if (toGo <= Math.max(25, driver.state.v * 3)) {
          if (!target) aim(tourNext(route.def.id));
          start = 0;
          leave();
        }
      } else if (phase === 'leaving') {
        // ease off a little while the mist comes up
        v = p ? driver.step(dt, p, s, { factor: factor * 0.8, leader }) : null;
        cover = clamp(since / 3, 0, 1);
        view.veil(true, air);
        if (since > 3.1) {
          view.goodbye('');
          view.pick(false);
          view.covering(true);
          view.card(false);
          showMap();
          fetchTarget();
          setPhase('flight');
        }
      } else if (phase === 'flight') {
        v = route ? 0 : null; cover = 1; render = !!route && since < 1; // the map needs a moment to close over
        if (target?.failed) { // fall back to another place rather than stop
          visited.add(target.def.id);
          // after several in a row, take the road we know can be built
          const other = ++failures > 2 && route ? route.def : findNext(target.def.id);
          target = null;
          aim(other);
          showMap(); fetchTarget(); began = performance.now();
        }
        view.map.wait(since > flightSeconds + 1 && !target?.route);
        const minimum = fromDef ? flightSeconds : Math.min(flightSeconds, 4.5);
        if (target?.route && since > minimum) {
          view.covering(true);
          setPhase('building');
          swap();
        }
      } else if (phase === 'building') {
        cover = 1; render = false;
        if (!build || build(route) || since > 20) {
          warmed = !warm;
          if (warm) Promise.resolve(warm(route)).catch((e) => console.error(e)).then(() => { warmed = true; });
          setPhase('warming');
        }
      } else if (phase === 'warming') {
        cover = 1; // draw now, behind the map, so the first frame seen is ready
        view.veil(true, air); // the mist takes the colour of the new sky before it lifts
        if ((warmed && since > 0.35) || since > 8) reveal();
      } else if (phase === 'arriving') {
        v = driver.step(dt, p, s, { leader, factor });
        cover = clamp(1 - since / 2, 0, 1);
        if (since > 2.2) {
          view.map.clear();
          setPhase('drive');
          if (queued) { const id = queued; queued = null; api.goTo(id); }
        }
      }

      if (route && phase !== 'flight' && phase !== 'building') {
        if ((hudAge += dt) > 0.25) { hudAge = 0; hud(); }
      }
      if (manualPick > 0 && (manualPick -= dt) <= 0) view.pick(false);
      if (idle !== undefined) view.root.classList.toggle('jn-idle', idle);
      return { v, render, cover, phase };
    },

    dispose() { view.dispose(); },
  };
  return api;
}
