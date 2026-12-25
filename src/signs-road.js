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
import { Part, mergeSolid, rgb, PAINT, CONCRETE, STEEL, IRON, ALU, RETRO } from './signs-geo.js';
import { SHAPES } from './signs-content.js';
import { solidMaterial } from './signs.js';

import atlasData from '../assets/signs/atlas.json';
import vnSheet from '../assets/signs/rd_vn.webp';
import cnSheet from '../assets/signs/rd_cn.webp';
import krSheet from '../assets/signs/rd_kr.webp';
import thSheet from '../assets/signs/rd_th.webp';
import idSheet from '../assets/signs/rd_id.webp';
import sgSheet from '../assets/signs/rd_sg.webp';
import indiaSheet from '../assets/signs/rd_in.webp';
import gbSheet from '../assets/signs/rd_gb.webp';
import tzSheet from '../assets/signs/rd_tz.webp';
import egSheet from '../assets/signs/rd_eg.webp';
import maSheet from '../assets/signs/rd_ma.webp';
import joSheet from '../assets/signs/rd_jo.webp';
import aeSheet from '../assets/signs/rd_ae.webp';
import zaSheet from '../assets/signs/rd_za.webp';
import auSheet from '../assets/signs/rd_au.webp';
import nzSheet from '../assets/signs/rd_nz.webp';
import pfSheet from '../assets/signs/rd_pf.webp';
import cuSheet from '../assets/signs/rd_cu.webp';
import mxSheet from '../assets/signs/rd_mx.webp';
import brSheet from '../assets/signs/rd_br.webp';
import peSheet from '../assets/signs/rd_pe.webp';
import arSheet from '../assets/signs/rd_ar.webp';
import caSheet from '../assets/signs/rd_ca.webp';
import usSheet from '../assets/signs/rd_us.webp';
import nlSheet from '../assets/signs/rd_nl.webp';
import noSheet from '../assets/signs/rd_no.webp';
import chSheet from '../assets/signs/rd_ch.webp';
import czSheet from '../assets/signs/rd_cz.webp';
import itSheet from '../assets/signs/rd_it.webp';
import grSheet from '../assets/signs/rd_gr.webp';
import frSheet from '../assets/signs/rd_fr.webp';
import ptSheet from '../assets/signs/rd_pt.webp';
import hrSheet from '../assets/signs/rd_hr.webp';
import esSheet from '../assets/signs/rd_es.webp';
import npSheet from '../assets/signs/rd_np.webp';
import trSheet from '../assets/signs/rd_tr.webp';

const URLS = {
  vn: vnSheet, cn: cnSheet, kr: krSheet, th: thSheet, id: idSheet, sg: sgSheet, in: indiaSheet, gb: gbSheet, tz: tzSheet,
  eg: egSheet, ma: maSheet, jo: joSheet, ae: aeSheet, za: zaSheet, au: auSheet, nz: nzSheet, pf: pfSheet, cu: cuSheet,
  mx: mxSheet, br: brSheet, pe: peSheet, ar: arSheet, ca: caSheet, us: usSheet, nl: nlSheet, no: noSheet, ch: chSheet,
  cz: czSheet, it: itSheet, gr: grSheet, fr: frSheet, pt: ptSheet, hr: hrSheet, es: esSheet, np: npSheet, tr: trSheet,
};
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

// an arm-on-post signpost (Swiss hiking yellow, Dutch cycle white)
function signpost(atlas, specs) {
  const B = new Part(atlas);
  const top = 2.32, steel = rgb('#8f959a');
  B.cyl([0, -0.4, -0.02], [0, top + 0.09, -0.02], 0.035, 0.035, 8, steel, STEEL, 1);
  specs.forEach((spec, i) => {
    const pts = SHAPES[spec.shape], x = (spec.way === 'l' ? -1 : 1) * (spec.w / 2 - 0.04);
    B.at(x, top - 0.14 - i * (spec.h + 0.035), 0.02, 0, () => {
      B.plate(spec.id, pts, spec.w, spec.h, 0.008, RETRO);
      B.backPlate(pts, spec.w, spec.h, -0.008, rgb(spec.cycle ? '#d9dad5' : '#e8bd00'), PAINT);
      B.rim(pts, spec.w, spec.h, -0.008, 0.008, rgb('#9aa0a5'), ALU);
    });
  });
  B.groundShadow(0, 0, 0.45, 0.45, 0.6);
  return B;
}

// the Dutch mushroom: a squat post under a little square cap that names the ways
function mushroom(atlas, spec) {
  const B = new Part(atlas), { w, h } = spec, r = w / 2, y = 0.36, stone = rgb('#e6e3d8');
  B.cyl([0, -0.3, 0], [0, y, 0], 0.1, 0.085, 10, stone, CONCRETE);
  for (let k = 0; k < 4; k++) B.at(0, y, 0, (k * Math.PI) / 2, () => B.face(spec.id, -r, 0, r, h, r, PAINT));
  B.box(-r, y - 0.015, -r, r, y, r, stone, PAINT);
  const tip = [0, y + h + 0.1, 0], f = B.flat(), red = rgb('#c43a2c');
  const c = [[-r, y + h, r], [r, y + h, r], [r, y + h, -r], [-r, y + h, -r]];
  c.forEach((a, i) => B.tri(a, c[(i + 1) % 4], tip, f, f, f, red, PAINT));
  B.groundShadow(0, 0, 0.55, 0.55, 0.6);
  return B;
}

// a small route and distance plate on a short post
function markerPost(atlas, spec) {
  const B = new Part(atlas), { w, h } = spec, y = 0.62;
  B.cyl([0, -0.3, -0.03], [0, y + h * 0.7, -0.03], 0.028, 0.028, 8, rgb('#9a9fa4'), STEEL, 1);
  B.at(0, y, 0, 0, () => {
    B.plate(spec.id, SHAPES.rect, w, h, 0.008, RETRO);
    B.backPlate(SHAPES.rect, w, h, -0.008, rgb('#8e9499'), STEEL);
    B.rim(SHAPES.rect, w, h, -0.008, 0.008, rgb('#9aa0a5'), ALU);
  });
  B.groundShadow(0, 0, 0.3, 0.3, 0.55);
  return B;
}

// Havana's corner stone: a square pillar lettered on the three faces a driver can see
function cornerStone(atlas, spec) {
  const B = new Part(atlas), { w, h } = spec, r = w / 2, stone = rgb('#bdb7a8');
  B.box(-r, -0.3, -r, r, h, r, stone, CONCRETE, 'flr');
  B.face(spec.id, -r, 0, r, h, r, PAINT);
  for (const turn of [-Math.PI / 2, Math.PI / 2]) B.at(0, 0, 0, turn, () => B.face(spec.id, -r, 0, r, h, r, PAINT));
  B.box(-r - 0.02, h, -r - 0.02, r + 0.02, h + 0.05, r + 0.02, stone, CONCRETE);
  B.groundShadow(0, 0, 0.55, 0.55, 0.65);
  return B;
}

// one street name plate on its own post
function platePost(atlas, spec) {
  const B = new Part(atlas), { w, h } = spec, y = 2.3, iron = rgb('#3a3d42');
  B.cyl([0, -0.4, 0], [0, y, 0], 0.035, 0.035, 8, iron, IRON);
  B.cyl([0, y + h, 0], [0, y + h + 0.07, 0], 0.03, 0.012, 8, iron, IRON, 1);
  B.at(0, y, 0, 0, () => {
    for (const turn of [0, Math.PI]) B.at(0, 0, 0, turn, () => B.face(spec.id, -w / 2, 0, w / 2, h, 0.018, RETRO));
    B.box(-w / 2 - 0.015, -0.015, -0.017, w / 2 + 0.015, 0, 0.017, iron, IRON);
    B.box(-w / 2 - 0.015, h, -0.017, w / 2 + 0.015, h + 0.015, 0.017, iron, IRON);
    for (const x of [-w / 2 - 0.015, w / 2]) B.box(x, 0, -0.017, x + 0.015, h, 0.017, iron, IRON);
  });
  B.groundShadow(0, 0, 0.4, 0.4, 0.6);
  return B;
}

// the nearest painted speed to a limit in km/h
function speedValue(cc, kmh) {
  const v = P.COUNTRY[cc].mph ? kmh / MPH : kmh;
  return P.speedsOf(cc).reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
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
  const title = P.plates(placeId, 'name', place.name, 'name');
  const signs = [{ key: 'name', at: 45, half: title[0].w / 2, make: () => board(title, 1.8) }];
  // how high above the ground each kind of board hangs
  const BASE = { dir: 1.7, warn: 1.65, town: 1.5, townend: 1.5, oneway: 2.2, parking: 1.7, passing: 1.55 };
  place.list.forEach(([at, type, data], i) => {
    const specs = P.plates(placeId, type, data, i);
    const sign = { key: `${type}${i}`, at, half: Math.max(...specs.map((s) => s.w)) / 2 };
    if (type === 'street') {
      sign.half = 0.55;
      sign.make = () => finish(specs[1] ? K.streetPost(atlas, specs[0], specs[1]) : platePost(atlas, specs[0]));
    } else if (type === 'km') sign.make = () => finish(kmStone(atlas, specs[0]));
    else if (type === 'hike' || type === 'cycle') {
      sign.half = specs[0].w;
      sign.make = () => finish(signpost(atlas, specs));
    } else if (type === 'paddestoel') sign.make = () => finish(mushroom(atlas, specs[0]));
    else if (type === 'marker') sign.make = () => finish(markerPost(atlas, specs[0]));
    else if (type === 'corner') sign.make = () => finish(cornerStone(atlas, specs[0]));
    else sign.make = () => board(specs, BASE[type] ?? 1.5);
    signs.push(sign);
  });

  return {
    signs,
    limit(kmh) {
      const spec = P.speedSpec(cc, speedValue(cc, kmh));
      return board([spec], spec.shape === 'circle' ? 1.95 : 1.8);
    },
    setNight(night) { uniforms.uRetro.value = Math.min(1, Math.max(0, night)) * 0.4; },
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
    // where something runs beside the road (the Dutch cycle track), slim signs stay in the verge and
    // wide ones stand past it: {near, far} are metres beyond the edge of the carriageway
    const beside = P.PLACE_SIGNS[route.def.id].beside;
    let d = keep * (half + (beside ? (wide > 0.6 ? beside.far + wide : beside.near) : Math.max(1.05, wide + 0.55)));
    // a bridge deck ends half a metre past its pavement: nothing may stand over the water
    const under = route.segmentAt(at);
    if (under.bridge) d = keep * Math.min(Math.abs(d), half + under.pavement + 0.25);
    route.events.push({
      at, span: 0, lead: 500, trail: 60, params: {}, clear: [d - wide - 1.2, d + wide + 1.2],
      build: (f) => {
        route.parts[name] ||= make();
        f.put(name, at, d, { face: 'driver', y: f.roadY(at) - 0.1 });
      },
    });
    // No trunk or bush in the line of sight to a board: only the strip between the road and the board,
    // on the approach, is reserved (houses behind it stay). Never built: it has nothing to build.
    if (wide > 0.6) {
      const edge = keep * (half + 0.2), far = d + keep * wide * 0.5;
      route.events.push({ at: at - 18, span: 14, lead: -1e9, trail: 0, params: {}, clear: [Math.min(edge, far), Math.max(edge, far)] });
    }
  };

  for (const s of road.signs) if (s.at < route.length - 30) place(s.key, s.at, s.half, s.make);
  const taken = road.signs.map((s) => s.at);

  let last = null;
  let zones = route.def.route.zones || [{ from: 0, limit: route.def.route.limit }];
  if (zones[0].from > 0) zones = [{ from: 0, limit: route.def.route.limit }, ...zones];
  zones.forEach((z, i) => {
    if (z.limit !== last) {
      // the sign stands where the zone begins, or a little further on if another sign is already there
      let at = z.from || 140;
      while (taken.some((a) => Math.abs(a - at) < 36)) at += 36;
      taken.push(at);
      place(`limit${i}`, at, 0.4, () => road.limit(z.limit));
    }
    last = z.limit;
  });

  // reflective sheeting follows the time of day with the rest of the destination
  const update = route.kit.update;
  route.kit.update = (t, night, wet) => { update(t, night, wet); road.setNight(night); };
  route.kit.own(road);
  return true;
}
