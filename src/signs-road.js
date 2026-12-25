// Road signs of the destinations: place boards, speed limits, guide boards, warnings, tourist signs,
// street names and kilometre stones in each country's look and language.
//
//   import { addRoadSigns } from '../signs-road.js';
//   autoSigns() { if (addRoadSigns(this)) return; ... }     // in places/engine.js, `this` is the Route
//
// Adds one part per sign to route.parts and one event per sign to route.events. Returns false for a
// destination without artwork, so the caller can fall back to its own signs.
// Artwork: src/signs-places-content.js, baked by tools/make-signs.mjs into one atlas per country.
import * as THREE from 'three';
import * as P from './signs-places-content.js';
import * as K from './signs-kinds.js';
import { Part, mergeSolid, rgb, PAINT, CONCRETE } from './signs-geo.js';
import { SHAPES } from './signs-content.js';
import { solidMaterial } from './signs.js';

import atlasData from '../assets/signs/atlas.json';
import vn from '../assets/signs/rd_vn.webp';
import cn from '../assets/signs/rd_cn.webp';
import kr from '../assets/signs/rd_kr.webp';
import th from '../assets/signs/rd_th.webp';
import id from '../assets/signs/rd_id.webp';
import sg from '../assets/signs/rd_sg.webp';
import india from '../assets/signs/rd_in.webp';
import gb from '../assets/signs/rd_gb.webp';

const URLS = { vn, cn, kr, th, id, sg, in: india, gb };
const MPH = 1.609344;

function kmStone(atlas, spec) {
  const B = new Part(atlas), { w, h } = spec, t = 0.085, pts = SHAPES.stele;
  const stone = rgb('#cfcbc0');
  B.at(0, 0.02, 0, 0, () => {
    B.plate(spec.id, pts, w, h, t, PAINT);
    B.backPlate(pts, w, h, -t, stone, CONCRETE);
    B.rim(pts, w, h, -t, t, stone, CONCRETE);
  });
  B.box(-w / 2 - 0.07, -0.3, -t - 0.07, w / 2 + 0.07, 0.05, t + 0.07, rgb('#8d8a82'), CONCRETE);
  return B;
}

// the nearest painted speed to a limit in km/h
function speedValue(cc, kmh) {
  const list = P.COUNTRY[cc].mph ? P.SPEEDS_MPH : P.SPEEDS_KMH;
  const v = P.COUNTRY[cc].mph ? Math.round(kmh / MPH / 10) * 10 : kmh;
  return list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
}

export function initRoadSigns(placeId) {
  const cc = P.countryOf(placeId), place = P.PLACE_SIGNS[placeId];
  const cells = atlasData.regions[`rd_${cc}`];
  if (!place || !URLS[cc] || !cells) return null;
  const atlas = { cells, width: atlasData.width, height: atlasData.heights[`rd_${cc}`] };

  const texture = new THREE.TextureLoader().load(URLS[cc]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const uniforms = { uGlow: { value: 0 }, uNeon: { value: 0 }, uLamp: { value: 0 }, uRetro: { value: 0 } };
  const material = solidMaterial(uniforms);
  material.map = texture;

  const finish = (part) => {
    const geometry = mergeSolid([{ part, matrix: new THREE.Matrix4() }]);
    delete geometry.userData.base;
    return { geometry, material };
  };
  const board = (specs, base) => finish(K.roadSign(atlas, specs, base));

  // {key, at, half: half width in metres, make()} for everything along this route
  const signs = [{ key: 'name', at: 45, half: 1.7, make: () => board(P.plates(placeId, 'name', place.name, 'name'), 1.8) }];
  place.list.forEach(([at, type, data], i) => {
    const specs = P.plates(placeId, type, data, i);
    const sign = { key: `${type}${i}`, at, half: Math.max(...specs.map((s) => s.w)) / 2 };
    if (type === 'street') {
      sign.half = 0.5;
      sign.make = () => finish(K.streetPost(atlas, specs[0], specs[1]));
    } else if (type === 'km') sign.make = () => finish(kmStone(atlas, specs[0]));
    else sign.make = () => board(specs, type === 'dir' ? 1.7 : type === 'warn' ? 1.65 : 1.5);
    signs.push(sign);
  });

  return {
    signs,
    limit(kmh) {
      const v = speedValue(cc, kmh);
      return board([{ id: `${cc}|speed${v}`, shape: 'circle', w: 0.8, h: 0.8 }], 1.95);
    },
    setNight(night) { uniforms.uRetro.value = Math.min(1, Math.max(0, night)) * 0.55; },
    dispose() { texture.dispose(); material.dispose(); },
  };
}

export function addRoadSigns(route) {
  const road = initRoadSigns(route.def.id);
  if (!road) return false;
  const { keep, half } = route;

  const place = (key, at, wide, make) => {
    const name = `_sign_${key}`;
    // on the driver's own side, clear of the carriageway whatever the width of the board
    const d = keep * (half + Math.max(1.05, wide + 0.55));
    route.events.push({
      at, span: 0, lead: 500, trail: 60, params: {}, clear: [d - wide - 1.2, d + wide + 1.2],
      build: (f) => {
        route.parts[name] ||= make();
        f.put(name, at, d, { face: 'driver', y: f.roadY(at) - 0.1 });
      },
    });
  };

  for (const s of road.signs) if (s.at < route.length - 30) place(s.key, s.at, s.half, s.make);

  let last = null;
  const zones = route.def.route.zones || [{ from: 0, limit: route.def.route.limit }];
  zones.forEach((z, i) => {
    if (z.limit !== last) place(`limit${i}`, z.from ? z.from : 140, 0.4, () => road.limit(z.limit));
    last = z.limit;
  });

  // reflective sheeting follows the time of day with the rest of the destination
  const update = route.kit.update;
  route.kit.update = (t, night, wet) => { update(t, night, wet); road.setNight(night); };
  route.kit.own(road);
  return true;
}
