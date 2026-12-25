# traffic vehicles: making them look real

Files: src/vehicles.js, src/vehicle-art.js, src/traffic.js.

## done
- riders: rebuilt (rounded torso with collar, zip and hem, hands, shoes with soles, faces, masks, open and full helmets, conical hat); clothes and trousers vary per vehicle
- two wheelers: step-through underbone, pillion riders, loads (delivery box, crates and sacks, baskets, Tet kumquat tree), chosen per country (traffic.js BIKE_MODELS); far model 300 to 560 triangles
- double decker: rounded body with real window openings and seals, two decks with seats and passengers, stairs, driver, lit blind
- destination "local" vehicles are now drawn by the traffic itself (traffic.js LOCAL_MODELS, keyed by the pack's part name): double deckers (London, Singapore), Seoul bus, black cab, trams (Prague, Lisbon), auto rickshaws, tuk-tuk, cycle rickshaw, cyclo, songthaew, fruit sidecar, maize trike, e-bikes and couriers, Bali scooter and pickup, Italian three wheeler
- number plates per country (made up characters); rounded truck and bus mirrors, bus bumpers and destination, box truck band and rear door
- exports for packs: vehiclePart, vehicleRow, vehicleObject

## verified
- headless traffic on all destinations and the 12 built-in scenes; 0 overlaps in the last runs; no page errors in game screenshots (software GL)
- triangles with wheels, near/middle/far: cub 8.4k/3.1k/0.4k, pillion 11.3k/4.0k/0.6k, decker 18.9k/7.3k/3.4k, auto 11k/3.9k, songthaew 13k/6.6k, cars 8k/2.2k/0.6k
- traffic in game: Saigon 80k to 130k, London 125k; Agra peaks near the 430k limit where the detail distance shrinks by itself

## for the lead (files I do not own)
- The Saigon swarm with the boxy bikes and the parked bike rows are vietnam.js geometry; the London bus stop bus is europe-north.js geometry. The traffic module cannot reach them.
  Patch that swaps them to the new models (tried in a snapshot, applies to the current files): `python3 -I wip/reports/vehicles-pack-patch.py src`
  The swarm then costs roughly 2 to 3 times the triangles it did (three levels of detail).

## still looks fake
- close up, riders are smooth with no cloth folds; their bodies do not move (only cyclists and pedal drivers pedal)
- swarm bikes have no contact shadow of their own
- tonga and camel carts (India) and the Lisbon and Prague track rails are pack geometry, untouched
- car noses and flanks still facet within a few metres; middle detail has no see-through glass
