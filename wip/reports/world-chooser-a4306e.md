# world a4306e

## summary

The chooser screens are built in two new files, src/chooser.js and src/chooser.css. They are not wired into the game yet.

- Destinations: grouped by continent and country, with Việt Nam first in Asia. Search ignores diacritics (đ = d, "hoian" finds "Hội An"). Includes session favourites, "Ngẫu nhiên", a world tour (or favourites tour), route km and minutes for the chosen vehicle, and a "Đang ở đây" mark.
- Vehicles: category chips, colour swatches, a turning 3D preview with drag, keyboard rotation and studio lighting, and small rendered pictures for tiles that have been on screen.
- Optional third tab for weather and time of day.
- Input and layout: mouse, keyboard (arrows, Enter, F, /, Esc, B) and touch; phone upright (390x844), phone sideways and wide screens.
- While closed: the panel is hidden, no window key listener is left and no animation frames are requested by the chooser. While open, the game's one-letter shortcuts are blocked.
- A destination without a `thumb` gets a painted landform picture (coast, dunes, salt flat, lake and so on) with no buildings or cultural objects. Snow is painted only when the kind says so. These are stand-ins, not views of the real place.

Tested in headless Chromium with 54 dummy destinations and 30 dummy vehicles (functional checks passed, no page errors, no touch target under 34px on the phone layout). It was also trialled in a scratch copy of the game at b22f9f5, where picking a colour changed the driven car and B opened and closed it.

## files

[
 "/home/user/TestCarr/src/chooser.js",
 "/home/user/TestCarr/src/chooser.css"
]

## items

[]

## integration

1) build.js: add '.css': 'text' to esbuild's `loader` (chooser.js does `import css from './chooser.css'` and injects the <style> itself). Without it the build fails. index.html needs no change for the CSS.

2) main.js:
import { createChooser, turntablePreview } from './chooser.js';
const chooser = createChooser({
  places: PLACES, vehicles: VEHICLES,
  current: { place: id, vehicle: vid, color, tour: false },
  preview: turntablePreview((vid, color) => byId[vid].make(color)),
  settings: [{ id, label, value, options: [{ value, label }] }],  // optional weather/time tab
  onSetting(id, value) {}, onPlace(id, { source }) {}, onVehicle(vid, color) {},
  onTour(active, ids) {}, onOpen(tab) {}, onClose() {},
});

Data accepted:
- Places: { id, continent, country, flag (emoji or 'VN'), name, kind (string or array), blurb?, thumb? (data URL), tags?, km? or route: { length (m), limit (km/h) } }. Continent keys: asia, middle-east, europe, africa, north-america, south-america, oceania, antarctica (or the Vietnamese names).
- Vehicles: { id, name, category, colors: ['#rrggbb' or { hex, name }], speed?, seats?, note?, thumb? }. The garage packs' entries with `make(color)` fit as they are.
- The preview builder may return an Object3D or { group, dispose? }, standing on y = 0.
- Route minutes use min(vehicle.speed, route.limit). Pass estimate(place, vehicle) => minutes for a more exact figure.

3) Point every [data-open=maps] button at chooser.open('places') and key B at chooser.toggle(). Remove the old #maps dialog, its CSS and the code that fills it (#mapList, #skyList, #tour, the Escape line).

4) When the game changes place, vehicle or tour itself, call chooser.set({ place, vehicle, color, tour }). For tours, ids starts from the current place when it is part of the tour.

5) Recommended: in onOpen/onClose, lower the drive's render rate while the chooser is open, because the vehicle tab uses a second WebGL context.

## open_issues

- Not wired into the shared main.js or build.js (not my files).
- The demo used the existing coupe (makeCar) as a stand-in for all 30 vehicles, so the screenshots show a coupe for every type. The preview has not been run with the other helpers' garage models.
- The first time a vehicle is shown or pictured it is built on the main thread; heavy models could cause a short hitch. Supplying `thumb` per vehicle avoids building them just for the list.
- Destination cards would look more realistic with real `thumb` images, for example rendered from each route.
- Where flag emoji are unavailable (Windows), a country-code tag is shown; this was tested only by simulation.
- Tested only in headless Chromium (software rendering), not in Firefox, Safari or on real phones, and frame rate on real hardware was not measured.

## screenshots

[
 "/tmp/claude-0/s/589719084790/scratchpad/chooser/harness/shots/m-places.png",
 "/tmp/claude-0/s/589719084790/scratchpad/chooser/harness/shots/m-vehicles.png",
 "/tmp/claude-0/s/589719084790/scratchpad/chooser/harness/shots/sheet-africa.png",
 "/tmp/claude-0/s/589719084790/scratchpad/chooser/harness/shots/sheet-southamerica.png",
 "/tmp/claude-0/s/589719084790/scratchpad/chooser/harness/shots/wide-vehicles.png",
 "/tmp/claude-0/s/589719084790/scratchpad/chooser/harness/shots/land-vehicles.png",
 "/tmp/claude-0/s/589719084790/scratchpad/chooser/harness/shots/f-search.png",
 "/tmp/claude-0/s/589719084790/scratchpad/chooser/harness/shots/i-vehicle.png",
 "/tmp/claude-0/s/589719084790/scratchpad/chooser/harness/shots/i-drive.png"
]