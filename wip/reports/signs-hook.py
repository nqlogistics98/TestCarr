#!/usr/bin/env python3
"""Wires the sign kits into src/structures.js and src/places/engine.js.
Run from anywhere:  python3 -I wip/reports/signs-hook.py [repo]
It edits by exact text, so it keeps working when other parts of those files change; it is safe to run twice.
If an anchor is missing it says which one and writes nothing to that file."""
import re
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[2])
problems = []


def edit(path, marker, steps):
    f = root / path
    text = f.read_text()
    if marker in text:
        print(f'{path}: already wired')
        return
    for label, pattern, new, required in steps:
        text, n = re.subn(pattern, new, text, count=0, flags=re.S | re.M)
        if not n:
            if required:
                problems.append(f'{path}: anchor not found: {label}')
                return
            print(f'{path}: note: nothing to do for "{label}"')
    f.write_text(text)
    print(f'{path}: wired')


def lit(s):
    return re.escape(s)


edit('src/structures.js', "from './signs.js'", [
    # the four hooks
    ('import', r"^(import \* as THREE from 'three';\n)", r"\1import { initSigns } from './signs.js';\n", True),
    ('init', r"^(export function initStructures\(assets\) \{\n)", r"\1  const signs = initSigns();\n", True),
    ('setNight', r"^(    setNight\(night\) \{\n)", r"\1      signs.setNight(night);\n", True),
    ('populate', r"^(      )regions\[ctx\.region\]\?\.\((\w+), coast, city, hills\);\n",
     r"\1const dressed = signs.begin(\2);\n\1regions[ctx.region]?.(dressed, coast, city, hills);\n\1dressed.end();\n", True),
    # the old painted lettering and boards, all replaced by the kit
    ('H_SIGNS / V_SIGNS', r"^const H_SIGNS = \[.*?^const V_SIGNS = \[.*?^\];\n", '', False),
    ('izakaya curtain and lanterns', r"^    for \(let i = 0; i < 4; i\+\+\) \{ // noren curtain\n.*?(?=^  \}\);\n)", '', False),
    ('torii plaque lettering', r"(g\.strokeRect\(12, 12, w - 24, h - 24\);\n)    g\.font = `bold 88px.*?g\.fillText\('守', w / 2, 180\);\n", r"\1", False),
    ('sign tiles', r"^  /\* ---- signs ---- \*/\n.*?(?=^  /\* ---- tower facades)", '', False),
    ('column bill tiles', r"^  /\* ---- bills pasted on advertising columns ---- \*/\n.*?(?=^  /\* ---- clutter)", '', False),
    ('lobby business names', r"^      for \(const \[ctx, ink\] of \[\[g, '#e8d9b0'\].*?\n      \}\n", '', False),
    ('signBox()', r"^function signBox\(.*?^\}\n\n", '', False),
    ('haussmann names', r"^  const names = \[\['sign6'.*?\n", '', False),
    ('haussmann boards', r"^      if \(s < 2\) signBox\(.*?\n", '', False),
    ('art deco blade', r"^  const top = H \+ 2\.2, hgt = .*?\n  B\.rect\(B\.face\(V\(-0\.65.*?'vsign7'.*?\n", '', False),
    ('tokyo fascia', r"^  const half = Math\.min\(w / 2 - 0\.2, 1\.7\);\n  signBox\(.*?\n", '', False),
    ('tokyo blades and roof board', r"^  // blade signs hang out over the pavement.*?if \(v === 3 \|\| v === 0 \|\| v === 6\) signBox\(.*?\n", '', False),
    ('tokyo bare lanterns', r"^  if \(shop === 'izakaya'\) for \(const x of \[0\.55, w - 0\.55\]\) D\.cyl\(.*?\n", '', False),
    ('iceland boards', r"^  if \(variant === [45]\) signBox\(.*?\n", '', False),
    ('roof board builder', r"^// a double-sided sign board of 6 x 1\.5 m.*?^function board\(.*?^\}\n\n", '', False),
    ('roof board parts', r"^  for \(let i = 0; i < 6; i\+\+\) define\(`board\$\{i\}`.*?\n", '', False),
    ('roof board placing', r"^            const r = rnd\(\), sign = Math\.floor\(rnd\(\) \* 6\);\n.*?put\(`st_board\$\{sign\}`.*?\n            else if .*?put\(`st_board\$\{sign\}`.*?\n", '', False),
    ('column bills', r"`bill\$\{i % 3\}`, \{ cell: -2 \}\);", r"'white', green);", False),
])

edit('src/places/engine.js', "from '../signs-road.js'", [
    ('import', r"^(import \{ weatherize \} from '\.\./weather\.js';\n)", r"\1import { addRoadSigns } from '../signs-road.js';\n", True),
    ('autoSigns', r"^(  autoSigns\(\) \{\n)", r"\1    if (addRoadSigns(this)) return; // baked national signs; the code below is the fallback\n", True),
])

if problems:
    sys.exit('\n'.join(problems))
