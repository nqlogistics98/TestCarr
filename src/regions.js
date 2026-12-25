// The four destinations. Every region has the same three kinds of scenery:
// scene 0 = coast (sea on the -x side), 1 = big city, 2 = mountains.
export const REGIONS = [
  { id: 'usa', name: 'Mỹ', flag: '🇺🇸', leftHand: false, centre: '#c49430',
    scenes: ['Bờ biển Miami', 'Phố chọc trời', 'Hẻm núi miền Tây'] },
  { id: 'europe', name: 'Châu Âu', flag: '🇪🇺', leftHand: false, centre: '#cfccc4',
    scenes: ['Bờ Địa Trung Hải', 'Đại lộ Paris', 'Dãy Alps'] },
  { id: 'japan', name: 'Nhật Bản', flag: '🇯🇵', leftHand: true, centre: '#c49430',
    scenes: ['Biển Shonan', 'Tokyo lên đèn', 'Đường anh đào dưới Phú Sĩ'] },
  { id: 'iceland', name: 'Iceland', flag: '🇮🇸', leftHand: false, centre: '#cfccc4',
    scenes: ['Bãi cát đen', 'Phố Reykjavík', 'Cao nguyên sông băng'] },
];

// What is being driven right now. scene -1 cycles through all three kinds.
// custom: the destination being driven (src/places), which stands in for a region
export const place = { region: 0, scene: -1, custom: null };
export const region = () => place.custom || REGIONS[place.region];
