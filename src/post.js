// The end of the picture, after the scene: the glow and one last pass that tone maps, sharpens and
// grades. The scene may be drawn at less than the screen's density (perf.js), so this pass is also the
// upscaler; doing everything in it spares two passes over five million pixels.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

// UnrealBloomPass without its last step. It blends the glow back over the scene it was taken from,
// which on a multisampled target means storing and resolving every sample a second time; here the last
// pass adds it instead. `bloom.glow` is what to add.
export function createBloom(strength, radius, threshold) {
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), strength, radius, threshold);
  const colour = new THREE.Color();
  const across = UnrealBloomPass.BlurDirectionX, down = UnrealBloomPass.BlurDirectionY;
  bloom.glow = bloom.renderTargetsHorizontal[0].texture;
  bloom.render = function (renderer, writeBuffer, readBuffer) {
    renderer.getClearColor(colour);
    const alpha = renderer.getClearAlpha(), auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setClearColor(this.clearColor, 0);
    const draw = (material, target) => {
      this._fsQuad.material = material;
      renderer.setRenderTarget(target);
      renderer.clear();
      this._fsQuad.render(renderer);
    };
    this.highPassUniforms.tDiffuse.value = readBuffer.texture;
    this.highPassUniforms.luminosityThreshold.value = this.threshold;
    draw(this.materialHighPassFilter, this.renderTargetBright);
    let from = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const blur = this.separableBlurMaterials[i];
      blur.uniforms.colorTexture.value = from.texture;
      blur.uniforms.direction.value = across;
      draw(blur, this.renderTargetsHorizontal[i]);
      blur.uniforms.colorTexture.value = this.renderTargetsHorizontal[i].texture;
      blur.uniforms.direction.value = down;
      draw(blur, this.renderTargetsVertical[i]);
      from = this.renderTargetsVertical[i];
    }
    this.compositeMaterial.uniforms.bloomStrength.value = this.strength;
    this.compositeMaterial.uniforms.bloomRadius.value = this.radius;
    draw(this.compositeMaterial, this.renderTargetsHorizontal[0]);
    renderer.setClearColor(colour, alpha);
    renderer.autoClear = auto;
  };
  return bloom;
}

// Tone mapping and the screen's colour curve (as three's OutputPass does them), contrast-adaptive
// sharpening to match how far the picture is stretched, raindrops on the lens, and the film grade.
export function createFinish(bloom) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null }, tGlow: { value: bloom.glow }, uTexel: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 }, uDrops: { value: 0 }, uSharp: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse, tGlow; uniform vec2 uTexel; uniform float uTime, uDrops, uSharp; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      vec3 glow;
      // the scene as the screen shows it
      vec3 shown(vec2 uv){
        vec3 c = texture2D(tDiffuse, uv).rgb + glow;
        #ifdef TONE_MAPPING
          c = toneMapping(c);
        #endif
        return linearToOutputTexel(vec4(c, 1.)).rgb;
      }
      void main(){
        vec2 uv = vUv;
        float glint = 0.;
        if (uDrops > .01) {
          // raindrops on the lens, each bending the view behind it
          for (int i = 0; i < 2; i++) {
            vec2 grid = i == 0 ? vec2(17., 10.) : vec2(31., 18.);
            vec2 g = vUv * grid + float(i) * 7.3, id = floor(g);
            float life = fract(uTime * .22 + h(id + 2.) * 7.);
            vec2 d = fract(g) - .5 - (vec2(h(id + 1.3), h(id + 4.1)) - .5) * .5;
            float m = smoothstep(.24, .12, length(d * vec2(1., 1.15))) * step(h(id), uDrops * .22) * (1. - life);
            uv -= d * m * .09;
            glint += m * smoothstep(.02, .2, d.y) * .12;
          }
        }
        vec2 q = uv - .5;
        float k = dot(q,q) * .0025;
        glow = texture2D(tGlow, uv).rgb;
        vec3 mid = shown(uv), sharp = vec3(0.);
        if (uSharp > .01) {
          vec3 n = shown(uv - vec2(0., uTexel.y)), s = shown(uv + vec2(0., uTexel.y));
          vec3 w = shown(uv - vec2(uTexel.x, 0.)), e = shown(uv + vec2(uTexel.x, 0.));
          vec3 lo = min(mid, min(min(n, s), min(w, e))), hi = max(mid, max(max(n, s), max(w, e)));
          // gentle where the neighbourhood is already near black or white, so no halos and no sparkle
          vec3 amount = sqrt(clamp(min(lo, 1. - hi) / max(hi, vec3(1e-4)), 0., 1.)) * (-.2 * uSharp);
          // (never past the brightest or darkest neighbour: no rims round thin bright things)
          sharp = clamp((mid + (n + s + w + e) * amount) / (1. + 4. * amount), lo, hi) - mid;
        }
        vec3 c = vec3(shown(uv - q*k).r, mid.g, shown(uv + q*k).b) + sharp + glint;
        float l = dot(c, vec3(.2126,.7152,.0722));
        c = mix(vec3(l), c, .94);
        c = mix(c, c*c*(3.-2.*c), .22);
        c *= 1. - smoothstep(.2, .75, dot(q,q)*1.6) * .5;
        c += (fract(sin(dot(vUv*vec2(1231.,871.)+uTime, vec2(12.9,78.2)))*43758.5)-.5) * .022;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const pass = new ShaderPass(material);
  pass.needsSwap = false; // the scene is only ever drawn into one buffer
  const draw = pass.render.bind(pass);
  pass.render = (renderer, writeBuffer, readBuffer, ...rest) => {
    material.uniforms.uTexel.value.set(1 / readBuffer.width, 1 / readBuffer.height);
    draw(renderer, writeBuffer, readBuffer, ...rest);
  };
  return pass;
}

// how much to sharpen a picture stretched `upscale` times on its way to the screen
export const sharpness = (upscale) => Math.min(0.75, Math.max(0.12, 0.12 + (upscale - 1) * 1.4));
