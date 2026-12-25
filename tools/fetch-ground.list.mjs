// What tools/fetch-ground.mjs downloads and tools/process-ground.mjs reads.
// Poly Haven texture id -> our name
export const PH_TEXTURES = {
  forrest_ground_03: 'dry', forest_leaves_02: 'forest', brown_mud_dry: 'soil', rocks_ground_02: 'stony',
  coast_sand_02: 'sand', rock_face_03: 'rock2', snow_02: 'snow', concrete_pavement: 'paving',
};
// ambientCG material id -> our name
export const ACG_TEXTURES = { Grass004: 'grass', Ground003: 'rough', Rock023: 'rock' };
// Poly Haven plant and stone models, baked into the cover atlas
export const PLANTS = [
  'grass_medium_01', 'grass_medium_02', 'grass_bermuda_01', 'weed_plant_02', 'dandelion_01', 'nettle_plant',
  'periwinkle_plant', 'celandine_01', 'flower_gazania', 'flower_heliophila', 'flower_empodium', 'flower_ursinia',
  'shrub_sorrel_01', 'namaqualand_stones_01',
  // bushes of the middle distance
  'shrub_01', 'shrub_02', 'shrub_03', 'shrub_04', 'wild_rooibos_bush',
];
