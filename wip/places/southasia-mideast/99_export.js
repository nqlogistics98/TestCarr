export const PLACES = [AGRA, JAIPUR, KERALA, NEPAL, CAPPADOCIA, ISTANBUL, WADIRUM, DUBAI];
for (const place of PLACES) {
  const build = place.init;
  place.init = async (assets, kit) => {
    const made = await build(assets, kit);
    farLods(made.parts);
    return made;
  };
}
