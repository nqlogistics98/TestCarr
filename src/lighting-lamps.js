// The things that hold the light: street luminaires for each country, mounted on the existing poles,
// and paper bonbori lanterns along the cherry-blossom road.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ---------- switching ---------- */
// x: when the town last switched, y: 1 on / 0 off, z: now
export const lampClock = { value: new THREE.Vector3(-100, 0, 0) };
export const lampDelay = (x) => { const f = x * 0.7131; return (f - Math.floor(f)) * 4.5; };
export function lampLevel(x, clock = lampClock.value) {
  const t = clock.z - clock.x - lampDelay(x);
  const s = (v) => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };
  return clock.y > 0.5 ? s(t / 3.5) : 1 - s(t / 1.2);
}
const SWITCH_GLSL = /* glsl */`
  uniform vec3 uLampClock;
  float lampLevel(float x){
    float t = uLampClock.z - uLampClock.x - fract(x * .7131) * 4.5;
    return uLampClock.y > .5 ? smoothstep(0., 1., t / 3.5) : 1. - smoothstep(0., 1., t / 1.2);
  }
`;

// Adds a glowing lens (vertex attribute `glow`, or the emissive map) that follows the street switch.
function switched(material, color, power, useGlow) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uLampClock = lampClock;
    sh.uniforms.uLampCol = { value: new THREE.Color(...color) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${useGlow ? 'attribute float glow; varying float vGlow;' : ''}
        varying float vLevel; ${SWITCH_GLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${useGlow ? 'vGlow = glow;' : ''}
        vec4 lampAt = vec4(0., 0., 0., 1.);
        #ifdef USE_INSTANCING
          lampAt = instanceMatrix * lampAt;
        #endif
        vLevel = lampLevel((modelMatrix * lampAt).x);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uLampCol; varying float vLevel; ${useGlow ? 'varying float vGlow;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          // discharge lamps strike dim and pinkish before they reach full colour
          vec3 hue = mix(uLampCol * vec3(1., .55, .7), uLampCol, smoothstep(.2, .9, vLevel));
          ${useGlow
    ? `totalEmissiveRadiance = hue * vGlow * vLevel * ${power.toFixed(2)};`
    : `totalEmissiveRadiance *= hue * (.04 + vLevel * ${power.toFixed(2)});`}
        }`);
  };
  material.customProgramCacheKey = () => `lamp-head-${useGlow}-${power}`;
  return material;
}

/* ---------- luminaires (in the pole's frame: the arm ends at x = -2.5, y = 8) ---------- */
function paint(geo, hex, glow = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count, c = new THREE.Color(hex);
  const col = new Float32Array(n * 3), em = new Float32Array(n).fill(glow);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(em, 1));
  g.deleteAttribute('uv');
  return g;
}

function cobra() {
  const body = new THREE.SphereGeometry(1, 20, 12);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    // a tapering shell: fuller toward the lens, flat underneath
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const taper = 1 - 0.34 * Math.max(0, x);
    p.setXYZ(i, x * 0.46, (y > 0 ? y * 0.13 : y * 0.075) * taper, z * 0.2 * taper);
  }
  body.computeVertexNormals();
  return mergeGeometries([
    paint(body.translate(-2.72, 7.99, 0), '#777d84'),
    paint(new THREE.CylinderGeometry(0.07, 0.085, 0.34, 10).rotateZ(Math.PI / 2).translate(-2.36, 8, 0), '#6b7077'),
    // prismatic glass bowl under the head
    paint(new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.23, 0.075, 0.13).translate(-2.82, 7.925, 0), '#cfd2d4', 1),
    paint(new THREE.TorusGeometry(1, 0.09, 4, 24).rotateX(Math.PI / 2).scale(0.245, 0.12, 0.142).translate(-2.82, 7.925, 0), '#555a60'),
    paint(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 8).translate(-2.55, 8.12, 0), '#444a52'), // photocell
  ]);
}

function slim() {
  const shape = new THREE.Shape();
  const w = 0.42, h = 0.15, r = 0.1;
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r); shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h); shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h);
  const shell = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 5 })
    .rotateX(Math.PI / 2).translate(-2.82, 8.04, 0);
  const lens = new THREE.PlaneGeometry(0.56, 0.2).rotateX(Math.PI / 2).translate(-2.9, 7.977, 0);
  return mergeGeometries([
    paint(shell, '#9aa0a6'),
    paint(lens, '#dfe4ea', 1),
    paint(new THREE.BoxGeometry(0.22, 0.09, 0.11).translate(-2.43, 8.01, 0), '#8a9096'),
    paint(new THREE.BoxGeometry(0.5, 0.025, 0.02).translate(-2.9, 8.075, 0), '#60666d'), // heat fins
    paint(new THREE.BoxGeometry(0.5, 0.025, 0.02).translate(-2.9, 8.075, 0.07), '#60666d'),
    paint(new THREE.BoxGeometry(0.5, 0.025, 0.02).translate(-2.9, 8.075, -0.07), '#60666d'),
  ]);
}

// a four-sided Parisian lantern hanging from the arm
function lantern() {
  const x = -2.5, dark = '#1d241f';
  const parts = [
    paint(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6).translate(x, 7.9, 0), dark),
    paint(new THREE.SphereGeometry(0.05, 10, 8).translate(x, 7.84, 0), '#8a7242'),
    paint(new THREE.CylinderGeometry(0.05, 0.36, 0.2, 6).translate(x, 7.74, 0), dark),
    paint(new THREE.CylinderGeometry(0.37, 0.37, 0.035, 6).translate(x, 7.635, 0), '#2a352d'),
    paint(new THREE.CylinderGeometry(0.29, 0.19, 0.46, 6, 1, true).translate(x, 7.39, 0), '#f2e3c2', 0.3),
    paint(new THREE.CylinderGeometry(0.2, 0.2, 0.035, 6).translate(x, 7.145, 0), dark),
    paint(new THREE.ConeGeometry(0.11, 0.14, 6).rotateX(Math.PI).translate(x, 7.06, 0), dark),
    paint(new THREE.SphereGeometry(0.08, 8, 6).translate(x, 7.42, 0), '#fff1d0', 1), // the mantle inside
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bar = new THREE.CylinderGeometry(0.011, 0.011, 0.48, 4);
    bar.rotateZ(0.215).rotateY(-a).translate(x + Math.cos(a) * 0.243, 7.39, Math.sin(a) * 0.243);
    parts.push(paint(bar, dark));
  }
  return mergeGeometries(parts);
}

const HEADS = { cobra, slim, lantern };
// where the light leaves each head, in the pole's frame
export const HEAD_AT = { cobra: [-2.82, 7.86, 0], slim: [-2.9, 7.95, 0], lantern: [-2.5, 7.4, 0] };
const headGeo = new Map(), headMat = new Map();

export function luminaire(style, tone, color) {
  if (!headGeo.has(style)) headGeo.set(style, HEADS[style]());
  const key = `${style}|${tone}`;
  if (!headMat.has(key)) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.65 });
    headMat.set(key, switched(m, color, style === 'lantern' ? 9 : 14, true));
  }
  return [headGeo.get(style), headMat.get(key)];
}

/* ---------- bonbori: paper lanterns on lacquered posts ---------- */
let bonbori = null;
function paperTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, 256);
  base.addColorStop(0, '#f3d9bd'); base.addColorStop(0.55, '#fff3df'); base.addColorStop(1, '#f6dcc0');
  g.fillStyle = base; g.fillRect(0, 0, 512, 256);
  // paper fibres
  let n = 7;
  const r = () => { const v = Math.sin(n++ * 127.1) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 900; i++) {
    g.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '150,110,80'},.18)`;
    g.lineWidth = 0.8;
    const x = r() * 512, y = r() * 256;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 16, y + (r() - 0.5) * 6); g.stroke();
  }
  // blossom drifting over the paper, then one character pair on each face
  for (let i = 0; i < 90; i++) {
    const x = r() * 512, y = r() < 0.5 ? r() * 56 : 200 + r() * 56, s = 3 + r() * 6;
    g.fillStyle = `rgba(232,${110 + r() * 60 | 0},${140 + r() * 50 | 0},.75)`;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + x;
      g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6, s * 0.55, s * 0.34, a, 0, 7); g.fill();
    }
  }
  g.fillStyle = '#a3141c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 58px "Hiragino Mincho ProN","Yu Mincho","MS Mincho","Noto Serif CJK JP",serif';
  ['夜桜', '春燈', '夜桜', '花明', '夜桜', '春燈'].forEach((word, i) => {
    const x = (i + 0.5) * (512 / 6);
    g.fillText(word[0], x, 96); g.fillText(word[1], x, 162);
  });
  // bamboo ribs under the paper
  g.fillStyle = 'rgba(120,80,45,.3)';
  for (let y = 12; y < 256; y += 19) g.fillRect(0, y, 512, 2);
  for (let i = 0; i < 6; i++) g.fillRect(i * (512 / 6) - 1.5, 0, 3, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// returns [[geometry, material], ...] for one lantern, standing on y = 0
export function bonboriParts() {
  if (bonbori) return bonbori;
  const wood = (g, hex) => { const p = paint(g, hex); p.deleteAttribute('glow'); return p; };
  const stand = mergeGeometries([
    wood(new THREE.BoxGeometry(0.3, 0.16, 0.3).translate(0, 0.08, 0), '#6f6b64'),
    wood(new THREE.BoxGeometry(0.075, 1.25, 0.075).translate(0, 0.76, 0), '#3a1a12'),
    wood(new THREE.CylinderGeometry(0.17, 0.12, 0.06, 6).translate(0, 1.4, 0), '#171110'),
    wood(new THREE.CylinderGeometry(0.175, 0.175, 0.035, 6).translate(0, 1.95, 0), '#171110'),
    wood(new THREE.CylinderGeometry(0.03, 0.27, 0.11, 6).translate(0, 2.02, 0), '#24140f'),
    wood(new THREE.SphereGeometry(0.035, 8, 6).translate(0, 2.1, 0), '#8a6a2e'),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2;
      return wood(new THREE.CylinderGeometry(0.008, 0.008, 0.52, 4).translate(Math.sin(a) * 0.2, 1.68, Math.cos(a) * 0.2), '#171110');
    }),
  ]);
  const profile = [[0.135, 1.43], [0.19, 1.53], [0.21, 1.69], [0.19, 1.85], [0.14, 1.93]].map(([x, y]) => new THREE.Vector2(x, y));
  const paper = new THREE.LatheGeometry(profile, 6);
  const tex = paperTexture();
  const paperMat = switched(new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: tex, emissive: '#ffffff', roughness: 0.9, side: THREE.DoubleSide,
  }), [1, 0.62, 0.34], 1.9, false);
  const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
  bonbori = [[stand, woodMat], [paper, paperMat]];
  return bonbori;
}
