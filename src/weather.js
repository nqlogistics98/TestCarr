// Weather: blended parameters, falling rain and snow, and wet / snow-covered surfaces.
import * as THREE from 'three';

export const WEATHERS = [
  { key: 'clear', name: 'Trời quang', icon: '☀️', cloud: 0, rain: 0, snow: 0, wet: 0, cover: 0, haze: 0, near: 260, far: 1400, storm: 0 },
  { key: 'overcast', name: 'U ám', icon: '☁️', cloud: 1, rain: 0, snow: 0, wet: 0, cover: 0, haze: 0.2, near: 140, far: 1000, storm: 0 },
  { key: 'rain', name: 'Mưa', icon: '🌧', cloud: 1, rain: 0.55, snow: 0, wet: 1, cover: 0, haze: 0.4, near: 60, far: 700, storm: 0 },
  { key: 'storm', name: 'Mưa giông', icon: '⛈', cloud: 1, rain: 1, snow: 0, wet: 1, cover: 0, haze: 0.55, near: 30, far: 500, storm: 1 },
  { key: 'snow', name: 'Tuyết rơi', icon: '❄️', cloud: 0.92, rain: 0, snow: 1, wet: 0, cover: 1, haze: 0.45, near: 50, far: 620, storm: 0 },
  { key: 'fog', name: 'Sương mù', icon: '🌫', cloud: 0.55, rain: 0, snow: 0, wet: 0.35, cover: 0, haze: 1, near: 6, far: 260, storm: 0 },
];

// How likely each weather is in each region when it changes by itself.
const CLIMATE = {
  usa: [5, 2, 2, 1, 0, 1], europe: [3, 3, 2, 1, 2, 1], japan: [4, 2, 3, 1, 1, 1], iceland: [2, 3, 2, 1, 4, 2],
};

/* ---------- surfaces ---------- */
const surface = { uSnow: { value: 0 }, uWet: { value: 0 } };

// Adds rain sheen and settled snow to the up-facing side of any lit material.
export function weatherize(material, isRoad = false) {
  if (Array.isArray(material)) return material.forEach((m) => weatherize(m));
  if (!material.isMeshStandardMaterial || material.userData.weathered) return;
  material.userData.weathered = true;
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (sh, renderer) => {
    before.call(material, sh, renderer);
    Object.assign(sh.uniforms, surface);
    sh.fragmentShader = `uniform float uSnow, uWet;
      float wxHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float wxNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(wxHash(i), wxHash(i+vec2(1,0)), f.x), mix(wxHash(i+vec2(0,1)), wxHash(i+vec2(1,1)), f.x), f.y); }
    ` + sh.fragmentShader.replace('#include <lights_physical_fragment>', `
      {
        vec3 wxN = inverseTransformDirection(normal, viewMatrix);
        float wxUp = smoothstep(.2, .85, wxN.y);
        float wxSnow = uSnow * wxUp;
        float wxGloss = uWet * wxUp;
        ${isRoad ? `
        // tyres keep four tracks dark in the snow, puddles gather when it rains
        float wxTrack = 0.;
        wxTrack = max(wxTrack, 1. - smoothstep(.02, .06, abs(vMapUv.x - .17)));
        wxTrack = max(wxTrack, 1. - smoothstep(.02, .06, abs(vMapUv.x - .33)));
        wxTrack = max(wxTrack, 1. - smoothstep(.02, .06, abs(vMapUv.x - .67)));
        wxTrack = max(wxTrack, 1. - smoothstep(.02, .06, abs(vMapUv.x - .83)));
        float wxPatch = wxNoise(vMapUv * vec2(9., 14.)) * .65 + wxNoise(vMapUv * vec2(37., 55.)) * .35;
        wxSnow *= clamp(.25 + wxPatch * 1.1 - wxTrack * .75, 0., .92);
        float wxPuddle = smoothstep(.52, .66, wxNoise(vMapUv * vec2(3., 5.)) * .7 + wxPatch * .3);
        roughnessFactor = mix(roughnessFactor, mix(.28, .03, wxPuddle), wxGloss);
        ` : `
        roughnessFactor = mix(roughnessFactor, roughnessFactor * .45, wxGloss);
        `}
        diffuseColor.rgb *= 1. - .35 * wxGloss;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .84, .9), wxSnow);
        roughnessFactor = mix(roughnessFactor, .85, wxSnow);
      }
      #include <lights_physical_fragment>`);
  };
  material.customProgramCacheKey = () => `${key}|weather${isRoad ? '-road' : ''}`;
}

/* ---------- precipitation ---------- */
const RAIN = 3200, FLAKES = 4200;
const wrap = (v, lo, hi) => lo + ((((v - lo) % (hi - lo)) + (hi - lo)) % (hi - lo));
const scatter = (n) => Array.from({ length: n }, () => [Math.random() * 60 - 30, Math.random() * 26, Math.random() * 70 - 55, Math.random()]);

export class Weather {
  constructor(scene) {
    this.mode = 0; // 0 = changes by itself, else index into WEATHERS + 1
    this.current = 0;
    this.timer = 0;
    this.strike = 8;
    this.flash = 0;
    this.thunder = null;
    this.state = { ...WEATHERS[0] };

    this.drops = scatter(RAIN);
    this.rainPos = new Float32Array(RAIN * 6);
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#b9c8dc', transparent: true, depthWrite: false }));

    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    this.flakes = scatter(FLAKES);
    this.snowPos = new Float32Array(FLAKES * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(c), size: 0.15, transparent: true, depthWrite: false, color: '#dfe6f2',
    }));
    for (const o of [this.rain, this.snow]) {
      o.frustumCulled = false;
      o.visible = false;
      scene.add(o);
    }
  }

  // Index into WEATHERS, or null to let it change by itself.
  choose(index, instant = false) {
    this.mode = index === null ? 0 : index + 1;
    if (index !== null) this.current = index;
    this.timer = 0;
    if (instant) Object.assign(this.state, WEATHERS[this.current]);
  }

  get label() {
    const w = WEATHERS[this.current];
    return this.mode ? w.name : `${w.name} (tự đổi)`;
  }

  get icon() { return WEATHERS[this.current].icon; }

  // Returns true when the automatic weather moved on.
  update(dt, t, camera, speed, regionId, night) {
    let changed = false;
    if (!this.mode && (this.timer += dt) > 80) {
      this.timer = 0;
      const odds = CLIMATE[regionId].map((v, i) => (i === this.current ? 0 : v));
      let pick = Math.random() * odds.reduce((a, b) => a + b, 0);
      this.current = odds.findIndex((v) => (pick -= v) < 0);
      changed = true;
    }
    const target = WEATHERS[this.current], s = this.state;
    const ease = (rate) => 1 - Math.exp(-dt * rate);
    for (const k of ['cloud', 'rain', 'snow', 'haze', 'near', 'far', 'storm']) s[k] += (target[k] - s[k]) * ease(0.45);
    // ground soaks quickly, dries slowly; snow takes a while to settle and to melt
    s.wet += (target.wet - s.wet) * ease(target.wet > s.wet ? 0.35 : 0.12);
    s.cover += (target.cover - s.cover) * ease(target.cover > s.cover ? 0.2 : 0.15);
    surface.uWet.value = s.wet;
    surface.uSnow.value = s.cover;

    // lightning: a double flicker, thunder following behind
    this.flash = Math.max(0, this.flash - dt * 4.5);
    if (s.storm > 0.6 && (this.strike -= dt) < 0) {
      this.strike = 5 + Math.random() * 11;
      this.flash = 1;
      setTimeout(() => { this.flash = Math.max(this.flash, 0.75); }, 130);
      setTimeout(() => this.thunder?.(), 300 + Math.random() * 1800);
    }

    const light = 1 - night * 0.6;
    this.rain.visible = s.rain > 0.02;
    if (this.rain.visible) {
      const count = Math.floor(RAIN * Math.min(1, s.rain));
      const fall = 24 + s.storm * 6, slant = speed * 0.45, len = 0.028;
      for (let i = 0; i < count; i++) {
        const d = this.drops[i];
        d[0] = wrap(d[0] + s.storm * 5 * dt, -30, 30);
        d[1] = wrap(d[1] - fall * dt, 0, 26);
        d[2] = wrap(d[2] + slant * dt, -55, 15);
        this.rainPos.set([d[0], d[1], d[2], d[0] - s.storm * 5 * len, d[1] + fall * len, d[2] - slant * len], i * 6);
      }
      this.rain.geometry.setDrawRange(0, count * 2);
      this.rain.geometry.attributes.position.needsUpdate = true;
      this.rain.material.opacity = 0.3 * light + 0.08;
      this.rain.position.set(camera.position.x, camera.position.y - 9, camera.position.z);
    }
    this.snow.visible = s.snow > 0.02;
    if (this.snow.visible) {
      const count = Math.floor(FLAKES * Math.min(1, s.snow));
      for (let i = 0; i < count; i++) {
        const d = this.flakes[i];
        d[0] = wrap(d[0] + Math.sin(t * 0.9 + d[3] * 20) * 0.9 * dt, -30, 30);
        d[1] = wrap(d[1] - (1.1 + d[3]) * dt, 0, 26);
        d[2] = wrap(d[2] + speed * 0.55 * dt, -55, 15);
        this.snowPos.set([d[0], d[1], d[2]], i * 3);
      }
      this.snow.geometry.setDrawRange(0, count);
      this.snow.geometry.attributes.position.needsUpdate = true;
      this.snow.material.opacity = 0.9 * light;
      this.snow.position.set(camera.position.x, camera.position.y - 9, camera.position.z);
    }
    return changed;
  }
}
