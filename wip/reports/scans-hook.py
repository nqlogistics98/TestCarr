#!/usr/bin/env python3
"""Wires src/scans.js (photo-scanned plants and rocks beside the road) into the game.

Run from the repo root:  python3 wip/reports/scans-hook.py
Edits by exact text, is safe to run twice, and changes nothing unless every anchor is found."""
import sys

EDITS = [
    # (file, anchor, text put in, 'after' | 'before' the anchor)
    ('src/world.js',
     "import { coverLater, pumpCover } from './ground-cover.js';\n",
     "import { plantScans, updateScans } from './scans.js';\n", 'after'),
    ('src/world.js',
     "  const coverJob = coverLater(\n",
     "  // photo-scanned plants and rocks beside the road (scans.js; a little each frame)\n"
     "  plantScans({ terrain, k, s0, length: CHUNK, group, place: `${id}-${scene}`, continent: FLORA[id], skip: nearBay, lift, solids });\n",
     'before'),
    ('src/world.js',
     "      forest.update(renderer, camera, this.chunks, this.details ? quality.lodDistance : 0.65);\n",
     "      updateScans(scene, camera, this.chunks);\n", 'after'),
    ('src/places/engine.js',
     "import { coverLater } from '../ground-cover.js';\n",
     "import { plantScans } from '../scans.js';\n", 'after'),
    ('src/places/engine.js',
     "    f.coverJob = coverLater({\n",
     "    // photo-scanned plants and rocks beside the road (scans.js)\n"
     "    plantScans({\n"
     "      terrain: this.terrain, k: f.k, s0: f.s0, length: CHUNK, group: f.group, place: def.id, continent: def.continent, season: def.season,\n"
     "      segment: this.segments.indexOf(this.segmentAt(f.s0 + CHUNK / 2)),\n"
     "      skip: (s, d) => { const at = this.segmentAt(s); return !f.free(s, d, 0.3) || (at.pavement > 0 && Math.abs(d) < this.half + at.pavement + 0.5); },\n"
     "      solids,\n"
     "    });\n", 'before'),
]


def main():
    files, missing, done = {}, [], 0
    for path, anchor, text, where in EDITS:
        if path not in files:
            try:
                with open(path, encoding='utf-8') as f:
                    files[path] = f.read()
            except OSError as e:
                sys.exit(f'scans-hook: cannot read {path}: {e}. Run from the repo root.')
        source = files[path]
        if text in source:
            continue  # already wired
        found = source.count(anchor)
        if found != 1:
            missing.append(f'{path}: anchor {"not found" if not found else f"found {found} times"}: {anchor.strip()!r}')
            continue
        files[path] = source.replace(anchor, anchor + text if where == 'after' else text + anchor, 1)
        done += 1
    if missing:
        sys.exit('scans-hook: nothing changed.\n  ' + '\n  '.join(missing))
    for path, source in files.items():
        with open(path, 'w', encoding='utf-8') as f:
            f.write(source)
    print(f'scans-hook: {done} edit(s) applied, {len(EDITS) - done} already there')


if __name__ == '__main__':
    main()
