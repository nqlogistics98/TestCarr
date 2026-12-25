# Audit of the 12 built-in scenes (compared with .cache/refs)

Shots: scratchpad r2/builtin/{before,after}.

Checked: all twelve scenes (chase, side and drone views).

Fixed
- USA Miami: inland terrain was rising into yellow hills and ridges; now flat (road.js).
- Iceland highland: turf house read as a green box; rebuilt as a row of gabled timber fronts, turf walls, humped roofs and earth banks.
- Iceland Reykjavik: street colours pale and strong in turn, no dark-red runs.
- Europe Riviera: front-garden walls with gates and bougainvillea; dry-stone terrace walls on the slopes.

Outside this helper's files (still wrong)
- backdrop.js `usBridge`: a red suspension bridge (Golden Gate look) stands behind Miami. Drop it from SHOW or replace with a low white causeway.
- signs.js rows `eu` coast/hills and Iceland open country: roadside billboards (banned or rare there).
- world.js Iceland hills: 60 dark boulders a chunk, up to 4 m, read as molehills/pyramids; fewer, smaller, lighter.

Still weak
- No trains in built-in scenes (places/host.js gives them no events), so Shonan lacks its green coast tram.
- wonders-water.js people are volumetric bodies, not stick figures; left as they are (not seen in a shot).
- Shots are software WebGL, mostly daytime clear; night checked for Tokyo only.
