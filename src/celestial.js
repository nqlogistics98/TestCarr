// Night-sky and optical effects layered over the photographed sky (aurora, stars, moon, rainbow).
import * as THREE from 'three';

export const celestialUniforms = {
  uAurora: { value: 0 }, uStars: { value: 0 }, uRainbow: { value: 0 }, uMoonGlow: { value: 0 }, uCelTime: { value: 0 },
  uMoonDir: { value: new THREE.Vector3(-0.4, 0.38, -1).normalize() },
};

// dir: view direction, base: linear sky colour behind, open: 0 when cloud or haze hides the heavens.
export const celestialGLSL = /* glsl */`
  uniform float uAurora, uStars, uRainbow, uMoonGlow, uCelTime; uniform vec3 uMoonDir;
  vec3 celestial(vec3 dir, vec3 base, float open) { return base; }
  vec3 celestialReflect(vec3 dir, vec3 base, float open) { return base; }
`;
