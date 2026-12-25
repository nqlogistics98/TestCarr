// Makes the buildings look built: one call from the destination kit (src/places/kit.js, makeKit)
//   upgradeKit(Builder, material, NAMES, LAYERS, surfaceLibrary(assets.tex))
// upgrades every part of every pack: scanned wall and roof surfaces with relief and weathering,
// rooms behind the windows, shop interiors, shutters and doors, joinery in the recesses, baked
// occlusion, air conditioners, awnings and washing that stir in the wind.
import { scanLibrary, SCANS, SLICES, toLinear } from './facades-textures.js';
import { VERTEX_PARS, VERTEX_MAIN, FRAGMENT_PARS, FRAGMENT_MAIN, AO_MAIN } from './facades-shader.js';
import { dressBuilder } from './facades-geometry.js';
import { recordShapes } from './facades-street.js';
export { dressStreet } from './facades-street.js';

// kit layer: [scan, kind, relief]   kinds: 1 wall, 2 roof, 3 painted, 4 window, 5 shop, 6 shutters,
// 7 lattice, 8 arched window, 9 door, 10 curtain wall
const LOOK = {
  plaster: ['plaster', 1, 0.8], brick: ['brick', 1, 1], stone: ['stone', 1, 1], rubble: ['rubble', 1, 1],
  wood: ['wood', 1, 0.9], concrete: ['concrete', 1, 0.8], marble: ['marble', 1, 0.5],
  tile: ['tile', 2, 1.2], darktile: ['darktile', 2, 1.2], thatch: ['thatch', 2, 1], metal: ['metal', 3, 0.55],
  paint: ['paint', 3, 0.3], rock: ['rock', 3, 1],
  window: [null, 4], shop: [null, 5], shutters: [null, 6], lattice: [null, 7], archwindow: [null, 8],
  door: [null, 9], glass: [null, 10],
};

// average colour of every painted layer, so packs' colours keep their brightness
function paintedTones(library, names) {
  const { data, width, height } = library.map.image;
  return names.map((_, layer) => {
    let r = 0, g = 0, b = 0, n = 0;
    for (let k = layer * width * height * 4, end = k + width * height * 4; k < end; k += 4 * 7) {
      r += toLinear(data[k] / 255); g += toLinear(data[k + 1] / 255); b += toLinear(data[k + 2] / 255); n++;
    }
    return [r / n, g / n, b / n];
  });
}

export function upgradeKit(Builder, material, names, layers, library) {
  dressBuilder(Builder);
  recordShapes(Builder, names, layers);
  Builder.prototype.layerNames = names;
  const scans = scanLibrary();
  const map = Array.from({ length: 32 }, () => [0, 1, 0, 0]);
  const tone = Array.from({ length: 32 }, () => [0.6, 0.6, 0.6]);
  paintedTones(library, names).forEach((t, i) => { tone[i] = t; });
  names.forEach((name, i) => {
    const look = LOOK[name];
    if (!look) return;
    const [scan, kind, relief = 0] = look;
    // kit uvs are metres / layer scale; scans repeat every SCANS[scan][2] metres
    map[i] = scan ? [SLICES.indexOf(scan), (layers[name][0] || 1) / SCANS[scan][2], relief, kind] : [0, 1, 0, kind];
  });
  const uniforms = {
    uFacAlb: { value: scans.colour }, uFacNr: { value: scans.normal }, uFacMean: { value: scans.mean },
    uFacReady: scans.ready, uFacMap: { value: new Float32Array(map.flat()) }, uFacTone: { value: new Float32Array(tone.flat()) },
    uFacTime: { get value() { return (performance.now() / 1000) % 3600; } },
  };
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (sh, renderer) => {
    before.call(material, sh, renderer);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>${VERTEX_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${VERTEX_MAIN}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>${FRAGMENT_PARS}`)
      .replace('#include <lights_physical_fragment>', `${FRAGMENT_MAIN}\n#include <lights_physical_fragment>`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>${AO_MAIN}`);
  };
  material.customProgramCacheKey = () => `${key}+facades`;
  material.userData.facades = true;
  material.needsUpdate = true;
  return scans.loading;
}
