// Light seen in the air: glare round lamps, soft cones and halos in fog, rain, snow and dust
// (integrated along the view ray, so there are no hard-edged cone meshes), and the glow of a town
// against the night sky.
import * as THREE from 'three';

export const MAX_GLOWS = 320;

const NOISE = /* glsl */`
  float gwHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float gwNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(gwHash(i), gwHash(i + vec2(1, 0)), f.x), mix(gwHash(i + vec2(0, 1)), gwHash(i + vec2(1, 1)), f.x), f.y); }
`;

export class Glows {
  constructor(scene) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    this.attrs = {};
    for (const name of ['aLight', 'aAxis', 'aColor', 'aQuad']) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GLOWS * 4), 4).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      this.attrs[name] = a;
    }
    geo.instanceCount = 0;
    this.uniforms = { uScatter: { value: 0 }, uExtinct: { value: 0 }, uDrops: { value: 0 }, uFlakes: { value: 0 }, uTime: { value: 0 } };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 aLight, aAxis, aColor, aQuad;
        varying vec3 vW; flat varying vec4 vLight, vAxis, vColor; flat varying float vTop;
        void main(){
          vec3 centre = aLight.xyz + aQuad.xyz;
          vec4 mv = viewMatrix * vec4(centre, 1.);
          float dist = length(mv.xyz);
          float half_ = aColor.w > .5 ? max(aQuad.w, dist * .05) : aQuad.w;
          // pulled toward the eye (same size on screen) so the wall or post behind does not slice it
          float near = max(dist - half_ * .8, min(dist, 1.6));
          float k = near / max(dist, .001);
          mv.xyz *= k;
          mv.xy += position.xy * half_ * k;
          vW = cameraPosition + (vec4(mv.xyz, 0.) * viewMatrix).xyz;
          vLight = aLight; vAxis = aAxis; vColor = aColor;
          gl_Position = projectionMatrix * mv;
          vTop = half_;
        }`,
      fragmentShader: /* glsl */`
        uniform float uScatter, uExtinct, uDrops, uFlakes, uTime;
        varying vec3 vW; flat varying vec4 vLight, vAxis, vColor; flat varying float vTop;
        ${NOISE}
        void main(){
          vec3 ro = cameraPosition, rd = normalize(vW - ro);
          vec3 rel = vLight.xyz - ro;
          float b = dot(rel, rd), h2 = max(dot(rel, rel) - b * b, 0.), dist = length(rel);
          float amount = 0.;
          if (vColor.w > .5) {
            // glare in the eye and lens: a tight core, a wide faint veil and four short rays
            if (b <= 0.) discard;
            float a2 = h2 / (b * b);
            amount = exp(-a2 / .000018) * .9 + exp(-a2 / .0004) * .11 + .004 / (1. + a2 * 9000.);
            vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
            vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            vec3 off = rd * b - rel;
            vec2 p = vec2(dot(off, camR), dot(off, camU)) / b;
            float ray = exp(-pow(abs(p.x * p.y) * 90000., 1.)) * exp(-a2 / .0007);
            amount += ray * .06;
            amount *= 1. - smoothstep(.0012, .0025, a2);
          } else {
            float R = vLight.w;
            float R2 = R * R;
            if (h2 >= R2) discard;
            float s = sqrt(R2 - h2), h = max(sqrt(h2), .75);
            float t0 = max(b - s, 0.), t1 = b + s;
            if (t1 <= t0) discard;
            // exact in-scattering of a point light along the ray: integral of 1/r^2
            float integ = (atan((t1 - b) / h) - atan((t0 - b) / h)) / h;
            float edge = 1. - h2 / R2;
            edge *= edge;
            vec3 q = ro + rd * max(b, 0.);
            vec3 from = q - vLight.xyz;
            float lq = length(from);
            float cone = 1.;
            if (vAxis.w > -.99) {
              float d = dot(from / max(lq, .001), vAxis.xyz);
              cone = smoothstep(vAxis.w - .16, vAxis.w + .2, d);
              cone = .07 + .93 * mix(cone, 1., exp(-lq * lq * 1.6));
            }
            amount = integ * edge * cone * uScatter;
            // drops and flakes falling through the beam flash as they cross it
            if (uDrops > .01) {
              float n = gwNoise(vec2(dot(q.xz, vec2(9., 4.)), q.y * 1.3 + uTime * 9.));
              float m = gwNoise(vec2(dot(q.xz, vec2(-5., 13.)), q.y * .9 + uTime * 11.));
              amount *= 1. + uDrops * 1.5 * (smoothstep(.66, .95, n) + smoothstep(.7, .95, m) - .16);
            }
            if (uFlakes > .01) {
              float n = gwNoise(vec2(dot(q.xz, vec2(5., 3.)) + sin(uTime + q.y), q.y * 5. + uTime * 4.));
              amount *= 1. + uFlakes * 2.2 * (smoothstep(.7, .96, n) - .09);
            }
          }
          vec3 col = vColor.rgb * amount * exp(-uExtinct * dist);
          gl_FragColor = vec4(col, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.name = 'lighting';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 22; // after rain and snow, so lit air sits over them
    scene.add(this.mesh);
    this.count = 0;
  }

  begin() { this.count = 0; }

  // one instance: source (x,y,z) with lit radius R; axis + cosine of the cone; colour; quad offset + size
  push(x, y, z, R, ax, ay, az, cos, r, g, b, kind, ox, oy, oz, size) {
    if (this.count >= MAX_GLOWS) return;
    const i = this.count++ * 4;
    const { aLight, aAxis, aColor, aQuad } = this.attrs;
    let a = aLight.array; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = R;
    a = aAxis.array; a[i] = ax; a[i + 1] = ay; a[i + 2] = az; a[i + 3] = cos;
    a = aColor.array; a[i] = r; a[i + 1] = g; a[i + 2] = b; a[i + 3] = kind;
    a = aQuad.array; a[i] = ox; a[i + 1] = oy; a[i + 2] = oz; a[i + 3] = size;
  }

  end() {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    for (const a of Object.values(this.attrs)) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * 4);
      a.needsUpdate = true;
    }
  }
}

// Light pollution: low and warm toward the horizon, and caught by the underside of any cloud.
export class SkyGlow {
  constructor(scene) {
    this.uniforms = {
      uColor: { value: new THREE.Color(0, 0, 0) }, uCloud: { value: 0 }, uAhead: { value: 1 }, uBehind: { value: 1 },
      uDrift: { value: 0 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */`
        uniform vec3 uColor; uniform float uCloud, uAhead, uBehind, uDrift; varying vec3 vDir;
        ${NOISE}
        void main(){
          vec3 d = normalize(vDir);
          if (d.y < -.04) discard;
          float y = max(d.y, 0.);
          float low = exp(-y * mix(11., 4.5, uCloud));
          float wide = exp(-y * 2.6) * (.12 + .3 * uCloud);
          // cloud bases are lit unevenly
          vec2 p = d.xz / (y + .18);
          float puff = gwNoise(p * 2.1 + uDrift) * .6 + gwNoise(p * 5.3 - uDrift) * .4;
          float cloud = mix(1., .45 + 1.1 * smoothstep(.25, .8, puff), uCloud);
          float side = mix(uBehind, uAhead, smoothstep(-.6, .6, -d.z));
          gl_FragColor = vec4(uColor * (low + wide) * cloud * side * smoothstep(-.04, .01, d.y), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(2300, 48, 24), material);
    this.mesh.name = 'lighting';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -0.5;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
}
