// The four destinations. Every region has the same three kinds of scenery:
// scene 0 = coast (sea on the -x side), 1 = big city, 2 = mountains.
// `limits`: the speed limit of each of those routes in km/h; the plates by the road are painted from it (plateSpeed).
export const REGIONS = [
  { id: 'usa', name: 'Mỹ', flag: '🇺🇸', leftHand: false, centre: '#c49430', limits: [70, 50, 90], mph: true,
    scenes: ['Bờ biển Miami', 'Phố chọc trời', 'Hẻm núi miền Tây'] },
  { id: 'europe', name: 'Châu Âu', flag: '🇪🇺', leftHand: false, centre: '#cfccc4', limits: [70, 50, 70],
    scenes: ['Bờ Địa Trung Hải', 'Đại lộ Paris', 'Dãy Alps'] },
  { id: 'japan', name: 'Nhật Bản', flag: '🇯🇵', leftHand: true, centre: '#c49430', limits: [60, 50, 60],
    scenes: ['Biển Shonan', 'Tokyo lên đèn', 'Đường anh đào dưới Phú Sĩ'] },
  { id: 'iceland', name: 'Iceland', flag: '🇮🇸', leftHand: false, centre: '#cfccc4', limits: [80, 50, 80],
    scenes: ['Bãi cát đen', 'Phố Reykjavík', 'Cao nguyên sông băng'] },
];

// the number on a region's speed plates for one of its scenes: American ones are in miles per hour, in fives
export const plateSpeed = (r, scene) => {
  const kmh = r.limits[Math.max(0, scene)];
  return r.mph ? Math.round(kmh / 1.609344 / 5) * 5 : kmh;
};

// What is being driven right now. scene -1 cycles through all three kinds.
// custom: the destination being driven (src/places), which stands in for a region
export const place = { region: 0, scene: -1, custom: null };
export const region = () => place.custom || REGIONS[place.region];
