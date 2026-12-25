# Pack africa-oceania

Source parts in `wip/places/africa-oceania/` (`00-common.js` helpers, one file per place);
`assemble.sh name...` builds `src/places/africa-oceania.js` inside the test snapshot.

## Places

| id | name | status | what makes it that place |
|----|------|--------|--------------------------|
| tz-serengeti | Serengeti | published | red murram road, acacia savanna, kopjes, herds, Mara hippos, Maasai boma, tented camp |
| eg-cairo | Cairo - Giza | published | al-Muizz street, Citadel, Nile corniche and lion bridge, delta fields and pigeon towers, Giza pyramids and Sphinx |
| ma-marrakech | Marrakech - Atlas | published | Jemaa el-Fnaa stalls, Koutoubia, rammed-earth ramparts, palm grove, Ourika village, Tizi n'Tichka, Ait Benhaddou |
| za-capetown | Cape Town | published | Bo-Kaap, Camps Bay under the Twelve Apostles, Chapman's Peak, Hout Bay seals, Muizenberg huts, penguins, Cape Point |
| au-sydney | Sydney | published | jacaranda terraces, The Rocks, Harbour Bridge, Opera House and Circular Quay, botanic garden, Bondi |
| nz-southisland | South Island | published | lupins by Tekapo, Aoraki over Pukaki, Lindis tussock pass, Wakatipu steamer, Fiordland |
| au-uluru | Uluru - Kata Tjuta | published | red centre road, station windpump, Kata Tjuta domes, desert oaks, Uluru at sunset |
| pf-borabora | Bora Bora | published | Vaitape village, overwater bungalows, va'a canoes, marae, Otemanu, Matira beach, le truck |

## People (for the people builder)

- tz-serengeti: Maasai in red and blue checked shuka with bead collars, herding cattle and goats; guides and drivers in khaki; visitors with cameras and wide hats.
- eg-cairo: long galabeya, hijab, shirt and trousers, farmers' head wraps; drinking tea at ahwa tables, selling baladi bread, cyclist carrying a bread tray on the head, fishing from the corniche, leading camels at Giza.
- ma-marrakech: hooded djellaba, headscarves, yellow babouche slippers, Berber turban; orange-juice sellers, mint tea, snake charmer with a reed pipe, carpet weaving, goat herding, leading laden mules.
- za-capetown: T-shirt and shorts, wetsuits, hijab and fez in Bo-Kaap; jogging the promenade, surfing, chatting on stoeps, mending nets.
- au-sydney: beach and office wear, wide hats, red-and-yellow lifesaver uniform; jogging, surfing, pavement coffee, dog walking, waiting for the ferry.
- nz-southisland: windbreakers, woollen gilets, farm gumboots, tramping packs; working sheep with dogs, walking tracks, cycle touring, lake fishing.

- au-uluru: stockmen in wide felt hats and moleskins, road-house staff, campers with fly nets, park rangers; repairing a windpump, mustering, filling up, photographing from the lookout. No climbing on the rock.
- pf-borabora: pareo, T-shirts, flower crowns and tiare behind the ear; paddling va'a, selling fruit, hanging dyed pareo, children cycling, fishing in the lagoon.

## Signs and local language (for the signs builder)

- tz-serengeti: Swahili and English, left-hand traffic; wildlife warnings ("Wanyama" / animals), park boards.
- eg-cairo: Arabic with Latin transliteration, right-hand.
- ma-marrakech: Arabic, Tifinagh and French, right-hand.
- za-capetown: English and Afrikaans, left-hand.
- au-sydney: English, left-hand; yellow diamond warnings, red-ring speed limits.
- nz-southisland: English with te reo Maori place names, left-hand; yellow diamond warnings, red-ring limits, one-lane bridge signs.

- au-uluru: English, left-hand; yellow diamond warnings (kangaroo, cattle, camel), "Uluru" written with the underlined r as the Anangu spelling, road-train warnings.
- pf-borabora: French and Tahitian, right-hand; French-style round speed limits, "Ia ora na" greetings.

## Plants wanted (closest species used for now)

- Sausage tree (Kigelia) and yellow-barked fever acacia (Serengeti).
- Doum palm, papyrus, sugarcane as a real plant (Nile fields now use tall rice clumps).
- Atlas cedar, argan, walnut (Marrakech / Atlas).
- King protea and fynbos restios (protea is a pack part), silver tree.
- Moreton Bay fig with buttress roots, Norfolk Island pine, river red gum (Sydney).
- Southern beech, cabbage tree (ti kouka), macrocarpa (New Zealand).

- Desert oak (Allocasuarina), mulga and ghost gum (Uluru).
- Breadfruit, pandanus and frangipani tree (Bora Bora).

## Audit round 2 (screenshots against reference photos)

`src/places/africa-oceania.js` is the source of truth: the parts in `wip/places/africa-oceania/` are
behind it (split it again before using `assemble.sh`).

| place | checked | fixed | still weak |
|-------|---------|-------|------------|
| tz-serengeti | plains, herds, woodland, river, kopjes, camp | river dressed with reeds, fever trees, sandbars; wildebeest coat lightened (read as black shapes) | animals are smooth and low-detail close up |
| eg-cairo | al-Muizz, Citadel, corniche, delta, Sphinx, pyramids | Bab al-Futuh gate, sugar cane, new Sphinx, pyramids placed ahead of the drive | apartment and street blocks repeat |
| ma-marrakech | Jemaa el-Fnaa, ramparts, Ourika, Tichka, Ait Benhaddou | fuller square with sellers and parasols, ragged roofline, hill under the village | rock slopes smooth at distance |
| za-capetown | Bo-Kaap, Camps Bay, Chapman's Peak, Muizenberg, Cape Point | cut sandstone face and half tunnel, fishing harbour, reshaped peaks; turquoise sea and surf line at Camps Bay and Muizenberg | Camps Bay villas are large plain blocks; distant Table Mountain is smooth |
| au-sydney | Paddington, The Rocks, bridge, quay, gardens, Bondi | far shores, towers, gardens, Norfolk pines; The Rocks now mixes sandstone, red brick gables and painted pubs; Bondi has low flats under terracotta roofs and a turquoise sea with surf | quay sandstone fronts repeat; far-shore towers are plain; Paddington dim in its own shade |
| nz-southisland | Canterbury, Tekapo, Lindis, Wakatipu, Milford | lake-town houses; Wakatipu far shore lowered, cut into spurs, planted with pines (was one grey wall); gentler, greener Milford slope | Fiordland rock still grey and smooth where steep; Milford road very shaded |
| au-uluru | station, dunes, Kata Tjuta, claypan, sunset | broader Kata Tjuta heads; Uluru straddled the carriageway, now lies beside the road on the sunlit side with deeper flutes and a softer glow | on narrow screens the HUD covers part of Uluru; near-black road |
| pf-borabora | Vaitape, lagoon, bungalows, coconut grove, valley, Matira | hibiscus borders, Otemanu reshaped with ridges and crest | vegetation is low-polygon close up |

`node src/places/check.mjs src/places/africa-oceania.js` passes for all eight; no console errors in the
screenshot runs.

## Not done

- Frame rate, triangle and draw-call cost were not measured (software WebGL, clear weather, mostly day).
- The engine has no ostrich species (zebra used); penguins and baboons are pack parts.
