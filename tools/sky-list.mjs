// The photographed skies the game ships, all "pure sky" HDRIs from polyhaven.com (CC0).
// width: pixels across the full 360 degrees (cloud detail needs more than smooth gradients).
// sun: false when the photo shows no sun or moon that may light the scene (overcast).
export const SKIES = {
  dayClear: { id: 'kloofendal_43d_clear_puresky', width: 4096 },
  dayScattered: { id: 'kloofendal_48d_partly_cloudy_puresky', width: 6144 },
  dayBroken: { id: 'farm_field_puresky', width: 6144 },
  overcast: { id: 'kloofendal_overcast_puresky', width: 4096, sun: false },
  storm: { id: 'overcast_soil_puresky', width: 4096, sun: false },
  sunsetClear: { id: 'qwantani_sunset_puresky', width: 4096 },
  sunsetScattered: { id: 'kloppenheim_06_puresky', width: 6144 },
  sunsetBroken: { id: 'belfast_sunset_puresky', width: 6144 },
  lowOvercast: { id: 'kloppenheim_01_puresky', width: 4096, sun: false },
  dawnClear: { id: 'qwantani_sunrise_puresky', width: 4096 },
  dawnScattered: { id: 'rocky_ridge_puresky', width: 6144 },
  dawnBroken: { id: 'evening_road_01_puresky', width: 6144 },
  duskClear: { id: 'qwantani_dusk_2_puresky', width: 4096 },
  duskScattered: { id: 'qwantani_dusk_1_puresky', width: 4096 },
  duskBroken: { id: 'kloppenheim_07_puresky', width: 4096, sun: false },
  // the moon is painted out: celestial.js draws its own, so aurora and starry nights can do without one
  nightClear: { id: 'qwantani_moonrise_puresky', width: 4096, sun: false, removeMoon: true },
};
