// Materials shared by every car in the sport garage (paint is created per car).
import * as THREE from 'three';

const std = (o) => new THREE.MeshStandardMaterial(o);

/** see-through glass: the tint is faded by opacity but reflections stay at full strength */
function glass(color, opacity) {
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.07, metalness: 0, ior: 1.9, transparent: true, opacity, envMapIntensity: 1.5,
    side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float gFres = pow(1.0 - saturate(dot(normal, geometryViewDir)), 3.0);
      float gA = clamp(diffuseColor.a + gFres * 0.45, 0.0, 0.96);
      // the raw sun glint on a curved screen is a hair-thin jagged line: keep only a trace of it
      vec3 gSpec = min(reflectedLight.directSpecular, vec3(0.08)) + reflectedLight.indirectSpecular;
      gl_FragColor = vec4(totalDiffuse * gA + gSpec + totalEmissiveRadiance, gA);`);
  };
  m.customProgramCacheKey = () => 'sport-glass';
  return m;
}

let shared = null;
export function materials() {
  if (shared) return shared;
  shared = {
    glass: glass('#1c272e', 0.26),
    tinted: glass('#10161b', 0.56),
    gloss: std({ vertexColors: true, roughness: 0.16, metalness: 0.25 }),
    matte: std({ vertexColors: true, roughness: 0.84, metalness: 0 }),
    metal: std({ vertexColors: true, roughness: 0.17, metalness: 1 }),
    head: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.55, 1.5, 1.38) }),
    tail: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.004, 0.012) }),
    interior: std({ vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.FrontSide }),
    tyre: std({ vertexColors: true, roughness: 0.86, metalness: 0 }),
    rim: std({ vertexColors: true, roughness: 0.24, metalness: 0.92 }),
    livery: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03 }),
  };
  return shared;
}

export const FINISH = {
  metallic: { roughness: 0.33, metalness: 0.66, clearcoat: 1, clearcoatRoughness: 0.025 },
  solid: { roughness: 0.3, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.035 },
  pearl: { roughness: 0.28, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.02 },
  vintage: { roughness: 0.24, metalness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.08 },
};

export function paintMaterial(color, finish = 'metallic') {
  return new THREE.MeshPhysicalMaterial({ color, ...FINISH[finish] });
}

/* ---------- number plates and race numbers, drawn crisply on a canvas ---------- */
const textures = new Map();
export function textMaterial(key, width, height, draw, extra = {}) {
  if (textures.has(key)) return textures.get(key);
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const g = c.getContext('2d');
  draw(g, width, height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = std({ map: t, roughness: 0.3, metalness: 0.1, ...extra });
  textures.set(key, m);
  return m;
}

export function plateDraw(text, { bg = '#f2f1ec', fg = '#17181a', sub = '' } = {}) {
  return (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = h * 0.05;
    g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = h * (sub ? 0.52 : 0.62);
    g.font = `700 ${size}px "DejaVu Sans Condensed", "Arial Narrow", Arial, sans-serif`;
    while (g.measureText(text).width > w * 0.86) g.font = `700 ${(size *= 0.95)}px "DejaVu Sans Condensed", "Arial Narrow", Arial, sans-serif`;
    g.fillText(text, w / 2, h * (sub ? 0.43 : 0.53));
    if (sub) {
      g.font = `600 ${h * 0.17}px "DejaVu Sans", Arial, sans-serif`;
      g.fillText(sub, w / 2, h * 0.79);
    }
    // two fixing screws
    for (const x of [w * 0.13, w * 0.87]) {
      g.beginPath(); g.arc(x, h * 0.18, h * 0.035, 0, Math.PI * 2);
      g.fillStyle = '#8d9096'; g.fill();
    }
  };
}

/* ---------- soft contact shadow under the chassis ---------- */
export function contactShadow({ length, width, zf, zr, xw }) {
  const w = width + 1, l = length + 1;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: {
      uSize: { value: new THREE.Vector2(w, l) },
      uBody: { value: new THREE.Vector2(width / 2 - 0.3, length / 2 - 0.45) },
      uWheel: { value: new THREE.Vector3(xw, zf, zr) },
    },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec2 uSize, uBody; uniform vec3 uWheel; varying vec2 vUv;
      void main(){
        vec2 p = vec2(vUv.x - .5, .5 - vUv.y) * uSize;
        vec2 q = abs(p) - uBody;
        float body = 1. - smoothstep(-.25, .55, length(max(q, 0.)) + min(max(q.x, q.y), 0.));
        vec2 w = vec2(abs(p.x) - uWheel.x, min(abs(p.y - uWheel.y), abs(p.y - uWheel.z)));
        float tyres = 1. - smoothstep(.03, .3, length(w * vec2(1.35, 1.)));
        gl_FragColor = vec4(0., 0., 0., clamp(body * .6 + tyres * .6, 0., .9));
      }`,
  });
  const geometry = new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 0.012;
  mesh.renderOrder = 1;
  return mesh;
}
