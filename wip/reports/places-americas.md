# places/americas - progress note

Pack: `src/places/americas.js`, assembled by concatenating the parts in `wip/places/americas/`
(`00-common.js`, one file per place, then `export const PLACES = [...]`).

## Status
All seven places are in `src/places/americas.js`; check.mjs ok; every chunk and event builds headless against
the current src/ without warnings (planting stubbed in that test). Each place was rendered in a software-GL
snapshot (an earlier copy of the engine) and looked at:
cu-havana, mx-guanajuato, br-rio, pe-cusco, ca-rockies, ar-patagonia, us-newyork.
Night and rain were not rendered.

## Still weak
- Copacabana wave promenade is mostly out of frame from the chase camera.
- Bow Bridge (New York) reads small and far across the pond.
- Maras salt pans sit low beside the road and show only partly.
- Patagonia: lenga is stood in by the generic broadleaf tinted; Fitz Roy is a simple faceted silhouette.
- Havana and Guanajuato house fronts repeat (6-8 designs each); some ground floors in Copacabana are plain.
- Mountain sheep and goats, rheas and horses are simple static models.

## For the people artist (what to wear / do)
- cu-havana: guayabera shirts, bright summer dresses, vests and shorts, straw hats, red-white school uniforms; sitting on the Malecon wall, fishing, dominoes, playing son/trova, pushing fruit carts, chatting from balconies, street baseball.
- mx-guanajuato: rebozo shawls, sombreros, embroidered blouses, student "callejoneada" minstrel capes and ribbons, Catrina face paint and marigold crowns; carrying flowers and candles, serenading, selling elotes.
- br-rio: beachwear, flip-flops, tank tops, bright dresses, yellow football shirts; footvolley, jogging, coconut drinking, samba drumming, capoeira, surfing.
- pe-cusco: layered pollera skirts, lliclla shawls, montera and tall felt hats, red ponchos, chullo; backstrap weaving, carrying children in cloth, herding llamas, raking salt, drying maize.
- ca-rockies: windbreakers, plaid fleece, hiking boots, backpacks; paddling canoes, hiking, cycling, camping, binoculars.
- ar-patagonia: gaucho boina, neck scarf, bombacha trousers, leather boots, wool poncho, trekking jackets; herding on horseback, drinking mate, grilling lamb, hiking.
- us-newyork: long coats, turtlenecks, beanies, sneakers, office wear; walking fast with coffee, walking several dogs, jogging, hailing cabs, street music.

## Signs / language
- Havana: Spanish; vienna style; boards read LA HABANA.
- Guanajuato: Spanish; Mexican road signs (vienna fallback used; SCT style would be better).
- Rio: Portuguese; vienna fallback (Brazilian style: round red-ring limits, yellow diamonds).
- Cusco: Spanish, some Quechua; vienna fallback (Peru uses MUTCD-like yellow diamonds).
- Banff: English and French bilingual; mutcd style with brown park boards; wildlife warning diamonds (elk, sheep).
- Patagonia: Spanish; vienna fallback; Argentine Ruta 40 shield.
- New York: English; mutcd.

## Wanted plant species (closest used)
royal palm (areca), ceiba (banyan), clipped Indian laurel (camphor + own part), mezquite (acacia), pirul (willow),
cempasuchil (tinted yellow clump), nopal (prickly), maguey (agave), imperial palm (areca), quaresmeira (jacaranda),
eucalyptus (poplar), queuna (olive), retama (gold azalea), maize (tinted rice clump), quinoa (tinted poppy/yellow),
ichu (tussock), lodgepole pine / Engelmann spruce (pine/fir), trembling aspen (birch), fireweed (poppy clump).
