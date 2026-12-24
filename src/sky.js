import * as THREE from 'three';

const C = (hex) => new THREE.Color(hex);

export const TIMES = [
  { name: 'Hoàng hôn', top: C('#241a5e'), mid: C('#c2477f'), low: C('#ffa45c'), sun: C('#ffd08a'),
    sunDir: [-0.45, 0.085, -1], light: C('#ff9a6a'), lightI: 2.0, hemiSky: C('#c98bd0'), hemiGround: C('#4a2b45'),
    hemiI: 1.3, fog: C('#b9647c'), water: C('#1d1b4a'), night: 0.45, stars: 0.12, exposure: 1.0 },
  { name: 'Đêm trăng', top: C('#02030f'), mid: C('#0b1240'), low: C('#2b2a6b'), sun: C('#cfe0ff'),
    sunDir: [-0.35, 0.34, -1], light: C('#8fa8ff'), lightI: 0.8, hemiSky: C('#3b4a99'), hemiGround: C('#140f26'),
    hemiI: 0.9, fog: C('#171a45'), water: C('#040a22'), night: 1, stars: 1, exposure: 1.1 },
  { name: 'Bình minh', top: C('#3f6fc4'), mid: C('#e59ab4'), low: C('#ffdcae'), sun: C('#fff0c8'),
    sunDir: [-0.55, 0.13, -1], light: C('#ffc9a0'), lightI: 2.2, hemiSky: C('#bcd4ff'), hemiGround: C('#6a4a4a'),
    hemiI: 1.3, fog: C('#d5a7b2'), water: C('#2b4a78'), night: 0.1, stars: 0, exposure: 0.95 },
  { name: 'Ban ngày', top: C('#1565d8'), mid: C('#5aa9ee'), low: C('#cfeaff'), sun: C('#fffbe8'),
    sunDir: [-0.5, 0.65, -1], light: C('#fff2da'), lightI: 2.8, hemiSky: C('#cfe6ff'), hemiGround: C('#7a6a55'),
    hemiI: 1.4, fog: C('#b6d8f0'), water: C('#0d5c8c'), night: 0, stars: 0, exposure: 0.9 },
];

// Current, continuously interpolated sky state.
export const sky = {};
for (const [k, v] of Object.entries(TIMES[0])) sky[k] = v?.isColor ? v.clone() : v;
sky.sunDir = new THREE.Vector3(...TIMES[0].sunDir).normalize();

const tmpDir = new THREE.Vector3();
export function blendSky(target, k) {
  for (const [key, v] of Object.entries(target)) {
    if (v?.isColor) sky[key].lerp(v, k);
    else if (key === 'sunDir') sky.sunDir.lerp(tmpDir.set(...v).normalize(), k).normalize();
    else if (typeof v === 'number') sky[key] += (v - sky[key]) * k;
  }
}

export const noiseGLSL = /* glsl */`
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=.5; } return s; }
`;

export const skyUniforms = {
  uTop: { value: sky.top }, uMid: { value: sky.mid }, uLow: { value: sky.low }, uSun: { value: sky.sun },
  uSunDir: { value: sky.sunDir }, uStars: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 },
};

const skyColorGLSL = /* glsl */`
  uniform vec3 uTop, uMid, uLow, uSun, uSunDir; uniform float uStars, uNight, uTime;
  vec3 skyColor(vec3 d){
    float h = clamp(d.y, 0., 1.);
    vec3 c = mix(uLow, uMid, smoothstep(0., .14, h));
    c = mix(c, uTop, smoothstep(.1, .55, h));
    float s = max(dot(d, uSunDir), 0.);
    c += uSun * (pow(s, 8.)*.22 + pow(s, 90.)*.5);
    return c;
  }
`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec3 vDir; ${noiseGLSL} ${skyColorGLSL}
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = skyColor(d);
        float s = dot(d, uSunDir);
        float disc = smoothstep(.99915 - .0005*(1.-uNight), .99935, s);
        c = mix(c, uSun * mix(2.6, 1.5, uNight), disc);
        if (d.y > 0.) {
          vec2 sp = vec2(atan(d.z, d.x)*180., d.y*260.);
          vec2 id = floor(sp);
          float star = step(.985, h21(id)) * smoothstep(.45, .05, length(fract(sp)-.5));
          c += star * uStars * smoothstep(.05,.3,d.y) * (.7+.5*sin(uTime*2.+h21(id+3.)*40.));
          vec2 cp = d.xz / (d.y + .12);
          float cl = smoothstep(.48, .85, fbm(cp*vec2(.7,2.) + vec2(uTime*.006, 0.)));
          vec3 cc = mix(uLow, uSun, .35 + .4*pow(max(s,0.),4.)) * mix(1.05, .28, uNight);
          c = mix(c, cc, cl * smoothstep(0.,.08,d.y) * smoothstep(.75,.2,d.y) * .8);
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

export function makeOcean() {
  const uniforms = {
    ...skyUniforms, uWater: { value: sky.water }, uFog: { value: sky.fog }, uScroll: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
      gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; uniform vec3 uWater, uFog; uniform float uScroll;
      ${noiseGLSL} ${skyColorGLSL}
      float wave(vec2 p){ return vnoise(p*.11 + uTime*.35) + .5*vnoise(p*.29 - uTime*.55) + .25*vnoise(p*.8 + uTime*.9); }
      void main(){
        vec2 p = vec2(vW.x, vW.z - uScroll);
        vec3 v = normalize(vW - cameraPosition);
        float dist = length(vW - cameraPosition);
        float e = .6, h0 = wave(p);
        float amp = 1.1 / (1. + dist*.006);
        vec3 n = normalize(vec3((h0 - wave(p+vec2(e,0)))*amp, 1., (h0 - wave(p+vec2(0,e)))*amp));
        vec3 r = reflect(v, n); r.y = abs(r.y);
        float fr = .08 + .92*pow(1. - max(dot(-v, n), 0.), 4.);
        vec3 c = mix(uWater, skyColor(r), fr);
        c += uSun * pow(max(dot(r, uSunDir), 0.), 240.) * 3.;
        c = mix(c, uFog, smoothstep(350., 1800., dist)*.85);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), mat);
  return { mesh, uniforms };
}
