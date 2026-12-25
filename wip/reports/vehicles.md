# traffic vehicles: making them look real

Files: src/vehicles.js, src/vehicle-art.js, src/traffic.js (edited in place, nothing committed).

## done
- riders: rebuilt (rounded torso with collar/zip/hem, hands, shoes with soles, faces, masks, open/full helmets, conical hat), clothes and trousers vary per instance
- two wheelers: step-through underbone (cub), pillion riders, loads (delivery box, crates and sacks, baskets, Tet kumquat tree), picked per country in traffic.js (BIKE_MODELS); far model of about 300 triangles
- double decker: new rounded body with real window openings, two decks with seats and passengers, lit blind
- destination "local" vehicles drawn by traffic itself (traffic.js LOCAL_MODELS, keyed by the pack's part name): double deckers (London, Singapore), Seoul bus, black cab, trams (Prague, Lisbon), auto rickshaws, tuk-tuk, cycle rickshaw, cyclo, songthaew, fruit sidecar, maize trike, e-bikes and couriers, Bali scooter and pickup, Italian three wheeler
- number plates per country (made up)
- rounded truck/bus mirrors, bus bumpers, box truck livery and rear door
- exports for packs: vehiclePart, vehicleRow, vehicleObject (scenery and swarms)

## for the lead (files I do not own)
- the Saigon swarm with boxy bikes and the parked bike rows are vietnam.js geometry; the London bus stop bus is europe-north.js geometry.
  Patch that swaps them to the new models: wip/reports/vehicles-pack-patch.py (`python3 -I wip/reports/vehicles-pack-patch.py src`)
