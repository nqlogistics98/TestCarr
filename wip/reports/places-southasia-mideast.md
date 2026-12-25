# Pack southasia-mideast

Pack file: `src/places/southasia-mideast.js` (8 places). Edit this file directly; `wip/places/southasia-mideast/*.js` is the old source and is behind it.

## Places
| id | place | what makes it that place |
|---|---|---|
| in-agra | Agra | ashoka avenues, Mughal red gate, bazaar, Taj Mahal across the Yamuna |
| in-jaipur | Jaipur | Aravalli forts, Amber elephants, Man Sagar water palace, pink bazaar, Hawa Mahal, Albert Hall |
| in-kerala | Kerala backwaters | kettuvallam rice boats, snake-boat race, Chinese fishing nets, paddy and ducks, temple and church |
| np-pokhara | Pokhara and Annapurna | Phewa lake, Machapuchare and the Annapurna wall, terraces, bamboo swing, suspension bridge, Gurung village |
| tr-cappadocia | Cappadocia | balloons, capped fairy chimneys, cave hotels, Avanos pottery on the red river, Uchisar |
| tr-istanbul | Istanbul | wooden yali and ferries, Ortakoy, Rumeli fortress, Balat, Galata, tulips, Hagia Sophia, Sultan Ahmed |
| jo-wadirum | Wadi Rum | Hejaz steam train, red jebels, Seven Pillars, Um Fruth rock bridge, Bedouin tents and camels |
| ae-dubai | Dubai | Creek dhows and abras, Al Fahidi wind towers, spice and gold souk, towers and fountains, dunes and oryx |

## Audit, second round (screenshots against `.cache/refs`)
| place | checked | fixed | still weak |
|---|---|---|---|
| Cappadocia | street, Pasabag, Uchisar road | valley walls and Uchisar were dark brown (now pale tuff); chimneys buried in the walls left their caps floating; caps were near black | far chimneys repeat |
| Pokhara | lakeside, terraces, gorge, pass | a flat grey "dam" seen 700 m before the gorge (far wall now ramps in, with forest patches); shop wares looked like coloured eggs and paper strips (rucksacks, rolls, draped shawls) | lakeside block repeats |
| Agra | avenue, bazaar, Yamuna and Taj | hung cloth was flat strips (now folded, with border); ashoka columns read as clipped cypresses (now ragged drooping foliage) | bazaar repeats |
| Jaipur | fort road, lake, bazaar, Albert Hall | same cloth fix in the pink bazaar | bazaar frontage is uniform (true to the city, but plain in shade) |
| Dubai | Creek, Al Fahidi, towers, night | fountain jets read as white poles (now slim columns breaking into drops) | Al Fahidi houses repeat |
| Kerala | canal, race lake, village | - | wide road and plain open lake |
| Istanbul | yali shore, Balat, park, Sultanahmet | shopfronts read like shelves (now joinery and each trade's own wares); side windows on Balat gable ends; a real coffee chain's name removed from a board (TÜRK KAHVESİ) | shop windows are dark by day |
| Wadi Rum | station, pillars, rock bridge | - | massifs read as rounded columns |

`check.mjs` passes for all eight; no console errors in any shot.

## People and activities (for whoever adds people)
- Agra: kurta-pyjama, sari, salwar kameez, turban; marble inlay, petha sellers, cycle rickshaws, tonga drivers, washing at the Yamuna.
- Jaipur: bright turbans, lehenga and odhni; bangle and textile stalls, kite flying, puppet shows, camel carts.
- Kerala: white mundu, shirt, settu sari; boatmen, fishing-net crews, tea shop, Kathakali dancer, temple and church goers.
- Nepal: dhaka topi, kurta-suruwal, red sari for Dashain and Tihar, trekking clothes; porters with doko and head strap, harvest, swing, momo sellers.
- Cappadocia: salvar trousers and flowered headscarf, flat cap; potter at kick wheel, carpet weaving, gozleme, tea and tavla, pumpkin-seed harvest, balloon ground crew.
- Istanbul: everyday city clothes, light coats, some headscarves; anglers, simit and chestnut sellers, shoeshiner, tea carrier, flower sellers, street musicians, people feeding cats.
- Wadi Rum: long thobe, red-and-white shemagh, black abaya, travellers in wrapped scarves; coffee on embers, camel leading, goat herding, 4x4 drivers.
- Dubai: white kandura and ghutra, black abaya, South Asian workers in kurta or shirt, saris, office clothes; abra passengers, spice and gold traders, coffee and dates, falconers, camel handlers.

## Signs and local language
- Agra, Jaipur: Hindi (`hi`). Kerala: Malayalam with English (`ml`). Nepal: Nepali (`ne`). India and Nepal drive on the left.
- Cappadocia, Istanbul: Turkish (`tr`), European-style signs, blue direction boards, brown tourist boards.
- Wadi Rum, Dubai: Arabic with English (`ar`), right-hand traffic; brown tourist boards in Jordan, blue boards in the UAE, camel-crossing warnings on desert roads.

## Wanted plant species (closest ones used now)
Pipal, banyan, neem, mango, areca palm, paddy, Nepali alder, grape vine, Judas tree (pink sakura used), Istanbul stone pine.

## Other weak points
- Frame triangle counts exceed the 1.5M budget in many views (about 0.4 to 2.4M per frame, host car included).
- Night views were only checked in Dubai and (by the previous round) Istanbul.
