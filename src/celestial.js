// Night-sky and optical effects layered over the photographed sky: aurora, stars, Milky Way,
// shooting stars, moon and rainbow. All procedural, all in linear HDR.
import * as THREE from 'three';

// uCelTime runs on the wall clock until somebody sets it.
let celTime = null;
const clock = {
  get value() { return celTime ?? (performance.now() / 1000) % 3600; },
  set value(v) { celTime = v; },
};

export const celestialUniforms = {
  uAurora: { value: 0 }, uStars: { value: 0 }, uRainbow: { value: 0 }, uMoonGlow: { value: 0 }, uCelTime: clock,
  uMoonDir: { value: new THREE.Vector3(-0.4, 0.38, -1).normalize() },
};

// Fragment shaders only (celestial() uses screen derivatives to size stars and aurora rays).
// dir: normalized world view direction, base: linear sky colour behind, open: 0 when cloud or haze hides
// the heavens (the rainbow ignores it: it lives in the rain in front of the clouds).
// celestial() is for the sky itself; celestialReflect() is far cheaper, for water and reflection maps.
export const celestialGLSL = /* glsl */`
  uniform float uAurora, uStars, uRainbow, uMoonGlow, uCelTime; uniform vec3 uMoonDir;

  float celSq(float x){ return x*x; }   // pow() of a negative number is undefined
  float celHash1(float p){ p = fract(p*.1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float celHash2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
  vec3 celHash3(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yxz + 33.33);
    return fract((q.xxy + q.yzz)*q.zyx); }
  float celNoise1(float x){ float i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(celHash1(i), celHash1(i + 1.), f); }
  float celNoise2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
    return mix(mix(celHash2(i), celHash2(i + vec2(1,0)), f.x), mix(celHash2(i + vec2(0,1)), celHash2(i + vec2(1,1)), f.x), f.y); }
  float celFbm(vec2 p){ float s = 0., a = .5;
    for (int i = 0; i < 4; i++) { s += a*celNoise2(p); p = mat2(1.62, 1.18, -1.18, 1.62)*p + 7.3; a *= .52; }
    return s/.94; }

  /* ---------- aurora ----------
     Thin vertical curtains standing in a layer high above. The view ray is cut into short
     pieces and the light of each sheet is integrated exactly across every piece, so the
     hems stay crisp without noise or banding. Ground coordinates: x right, y ahead (-z);
     height 1 is the lower hem. */

  // slow swirls that fold the curtains over; detail fades where it could not be resolved
  vec2 celFold(vec2 p, float t, float detail){
    return p + vec2(
      .45*sin(p.y*.83 + t*.09) + .2*sin(p.x*1.9 + p.y*.7 - t*.15) + detail*.07*sin(p.x*4.3 - p.y*2.1 + t*.23),
      .75*sin(p.x*.57 + t*.065 + 1.8*sin(p.x*.21 - t*.04)) + .3*sin(p.x*1.65 - t*.12 + 1.7*sin(p.y*.9 + t*.05))
        + detail*.08*sin(p.x*4.7 + t*.21 + 2.*sin(p.x*1.3)));
  }
  // curtain k: distance to the sheet, position along it, strength
  void celCurtain(int k, vec2 w, float t, float detail, out float d, out float u, out float power){
    vec4 c = k == 0 ? vec4(4.3, .62, 1., 0.) : k == 1 ? vec4(8.6, -.2, .75, 19.) : vec4(2.0, -.42, .3, 47.);
    float len = sqrt(1. + c.y*c.y);
    float wig = .42*sin(w.x*1.07 + c.w + t*.08) + detail*.16*sin(w.x*2.9 + c.w*2. - t*.14);
    d = (w.y - c.x - c.y*w.x - wig)/len;
    u = (w.x + c.y*(w.y - c.x))/len + c.w;
    power = c.z;
  }
  float celStep(float x){ return x*inversesqrt(1. + x*x); }   // a cheap S curve, -1 to 1
  // share of a sheet of half-width 1/sharp crossed while the distance goes from d0 to d1
  float celCross(float d0, float d1, float sharp){
    float dd = d1 - d0;
    if (abs(dd) > .004) return (celStep(d1*sharp) - celStep(d0*sharp))*.5/dd;
    float m = (d0 + d1)*.5*sharp, r = inversesqrt(1. + m*m);
    return .5*sharp*r*r*r;
  }
  // oxygen green low down, teal above it, nitrogen violet and pink at the very top
  vec3 celAuroraTint(float v){
    vec3 col = mix(vec3(.05, 1., .36), vec3(.015, .68, .52), smoothstep(.04, .3, v));
    col = mix(col, vec3(.14, .2, .6), smoothstep(.24, .6, v));
    return mix(col, vec3(.46, .085, .34), smoothstep(.52, 1., v));
  }
  vec3 celCompress(vec3 c){ return c/(1. + .6*max(c.r, max(c.g, c.b))); }

  vec3 celAurora(vec3 dir, float pix){
    const int STEPS = 24;
    float t = uCelTime, lift = dir.y + .035*(1. - dir.y);
    vec2 g = vec2(dir.x, -dir.z);
    vec3 sum = vec3(0.), lastD = vec3(0.), lastU = vec3(0.);
    float lastH = .84;
    for (int i = 0; i <= STEPS; i++) {
      // pieces crowd towards the bottom, where the hem is sharp
      float a = float(i)/float(STEPS);
      float h = .84 + 1.8*a*(.4 + .6*a), ds = (h - lastH)/lift;
      float detail = clamp(1.3 - ds*2.2, 0., 1.);
      vec2 w = celFold(g*(h/lift), t, detail);
      for (int k = 0; k < 3; k++) {
        float d, u, power;
        celCurtain(k, w, t, detail, d, u, power);
        float d0 = lastD[k], u0 = lastU[k];
        lastD[k] = d; lastU[k] = u;
        if (i == 0) continue;
        if (d0*d > 0. && min(abs(d0), abs(d)) > 1.7) continue;   // nowhere near this sheet
        float sheet = celCross(d0, d, 15.)*ds, halo = celCross(d0, d, 2.6)*ds;
        if (sheet < .003 && halo < .012) continue;
        // shade where this piece of the line of sight comes closest to the sheet;
        // when it merely runs alongside, take the middle so the answer never jumps
        float dd = d - d0;
        float tau = mix(.5, clamp(-d0*dd/(dd*dd + 1e-5), 0., 1.), dd*dd/(dd*dd + .0012));
        float hc = mix(lastH, h, tau), uc = mix(u0, u, tau);
        if (tau > 0. && tau < 1. && abs(dd) > .025) {
          // a true crossing: one more look pins it down, or far rays would break into steps
          float d2, u2, unused;
          celCurtain(k, celFold(g*(hc/lift), t, detail), t, detail, d2, u2, unused);
          float more = clamp(-d2/dd, -.5, .5);
          hc += more*(h - lastH); uc = u2 + more*(u - u0);
        }
        float patchy = smoothstep(.22, .8, celNoise1(uc*.75 - t*.055));
        // rays: striations that keep their place up the whole height of the curtain;
        // detail finer than a pixel (or seen edge-on) is averaged away instead of sparkling
        float blur = pix*hc/lift + .016*abs(u - u0)/(abs(dd) + .08) + .0035*max(hc/lift - 6., 0.);
        vec3 keep = clamp(1.6 - blur*vec3(5.5, 15., 39.)*2.2, 0., 1.);
        float bend = .25*sin(uc*2.3 + t*.3);
        float r1 = mix(.5, celNoise1((uc + bend)*5.5 + t*.22), keep.x), r2 = mix(.5, celNoise1(uc*15. - t*.6), keep.y);
        float r3 = mix(.5, celNoise1(uc*39. + t*1.3), keep.z);
        float ray = smoothstep(.2, .9, r1*.54 + r2*.32 + r3*.14);
        float hem = 1. + .13*sin(uc*1.25 + t*.11) + .07*sin(uc*3.4 - t*.19) + .05*(r1 - .5);
        float v = hc - hem;
        float edge = smoothstep(-.035, .045, v);
        float tall = .1 + .17*patchy + .48*ray*ray*patchy;
        float body = edge*exp(-max(v, 0.)/tall);
        float surge = 1. + 1.2*pow(.5 + .5*sin(uc*.62 - t*.17), 6.);
        float glow = (.06 + .94*patchy)*surge;
        vec3 col = celAuroraTint(v)*body*(.2 + 1.9*ray*ray)*(1. + .55*smoothstep(.2, .75, v));
        col += vec3(.16, 1., .5)*exp(-celSq((v - .045)*17.))*.6*(.35 + ray);   // bright lower rim
        col += vec3(.7, .14, .42)*exp(-celSq((v + .012)*36.))*patchy*patchy*ray*.6;   // pink fringe under it
        float near = power*exp(-max(hc/lift - 7., 0.)*.16);   // thick air dims the distant ones
        sum += near*glow*col*sheet;
        // thin luminous air around the curtain
        sum += near*(.3 + .7*patchy)*celAuroraTint(v*.8)*smoothstep(-.1, .14, v)*exp(-max(v, 0.)/.34)*halo*.06;
      }
      lastH = h;
    }
    float breathe = .86 + .14*sin(t*.13)*sin(t*.071 + 2.);
    return celCompress(sum*.34*breathe*smoothstep(.004, .13, dir.y));
  }

  // the same curtains as a soft wash, for water and reflection maps
  vec3 celAuroraSoft(vec3 dir){
    const int STEPS = 5;
    float t = uCelTime, lift = dir.y + .035*(1. - dir.y);
    vec2 g = vec2(dir.x, -dir.z);
    vec3 sum = vec3(0.), lastD = vec3(0.);
    float lastH = .9;
    for (int i = 0; i <= STEPS; i++) {
      float a = float(i)/float(STEPS);
      float h = .9 + 1.5*a*(.4 + .6*a), mid = (h + lastH)*.5, ds = (h - lastH)/lift;
      vec2 w = celFold(g*(h/lift), t, 0.);
      vec3 tint = celAuroraTint(mid - 1.)*exp(-max(mid - 1.1, 0.)/.34)*smoothstep(.9, 1.1, mid)*(1. + 1.4*smoothstep(1.2, 1.75, mid));
      for (int k = 0; k < 3; k++) {
        float d, u, power;
        celCurtain(k, w, t, 0., d, u, power);
        float d0 = lastD[k];
        lastD[k] = d;
        if (i == 0) continue;
        float patchy = smoothstep(.22, .8, celNoise1(u*.75 - t*.055));
        sum += power*(.1 + .9*patchy)*tint*celCross(d0, d, 4.5)*ds;
      }
      lastH = h;
    }
    return celCompress(sum*.27*smoothstep(.004, .13, dir.y));
  }

  /* ---------- stars ---------- */
  // one star at most per cell of a grid laid on the faces of a cube
  vec3 celStarLayer(vec3 dir, float cells, float share, float pix, float seed, float dim, float bright, float twinkle){
    vec3 a = abs(dir);
    vec2 uv; float face; int axis;
    if (a.x >= a.y && a.x >= a.z) { uv = dir.zy/a.x; face = dir.x > 0. ? 0. : 1.; axis = 0; }
    else if (a.y >= a.z) { uv = dir.xz/a.y; face = dir.y > 0. ? 2. : 3.; axis = 1; }
    else { uv = dir.xy/a.z; face = dir.z > 0. ? 4. : 5.; axis = 2; }
    vec2 p = uv*cells, id = floor(p);
    vec3 h = celHash3(id + face*71.3 + seed);
    if (h.z > share) return vec3(0.);
    vec3 m = celHash3(id*1.37 + face*13.7 + seed + 5.);
    vec2 at = (id + .5 + (h.xy - .5)*.6)/cells;
    vec3 star = axis == 0 ? vec3(sign(dir.x), at.y, at.x) : axis == 1 ? vec3(at.x, sign(dir.y), at.y) : vec3(at, sign(dir.z));
    float d = length(dir - normalize(star));
    float flux = mix(dim, bright, pow(m.x, 12.)) * (.55 + .9*m.y);
    // never smaller than about a pixel, so stars do not crawl
    float size = pix*(.58 + .3*smoothstep(.3, 1.5, flux));
    float x = d/size;
    // the glow has to die inside the cell or bright stars turn square
    float s = exp(-x*x) + .04*smoothstep(.6, 1.6, flux)*exp(-d/(pix*1.8))*smoothstep(.2/cells, .04/cells, d);
    vec3 col = mix(vec3(.62, .74, 1.), vec3(1.), smoothstep(.05, .4, m.z));
    col = mix(col, vec3(1., .86, .62), smoothstep(.55, .85, m.z));
    col = mix(col, vec3(1., .66, .45), smoothstep(.9, 1., m.z));
    float tw = 1. + twinkle*(.6*sin(uCelTime*(2.3 + 4.*h.x) + h.y*90.) + .4*sin(uCelTime*(5.1 + 3.*h.y) + h.x*70.));
    return col*s*flux*tw;
  }

  // galactic plane rises from the horizon ahead to the right
  vec3 celMilkyWay(vec3 dir, out float band){
    const vec3 N = vec3(.762, .489, .424), CORE = vec3(.392, .174, -.903);
    float lat = dot(dir, N);
    band = 0.;
    if (abs(lat) > .5) return vec3(0.);
    float lon = atan(dot(dir, cross(N, CORE)), dot(dir, CORE));
    float core = exp(-lon*lon*1.6);
    band = exp(-lat*lat/(.01 + .024*core));
    vec2 p = vec2(lon*9., lat*14.);
    float warp = celFbm(p*.55 + 3.);
    float clouds = celFbm(p + vec2(warp*1.4, warp*2.));
    float fine = celNoise2(p*9. + warp*3.);
    float rift = celFbm(vec2(lon*10., lat*24.) + vec2(warp*2., warp*3.) + 11.);
    float lane = smoothstep(.4, .68, rift)*exp(-celSq((lat - .025*sin(lon*3.) - .04*(warp - .5))/.065));
    float light = (band*(.1 + 2.4*clouds*clouds*clouds) + .08*exp(-lat*lat/.06))*(.45 + 1.25*core)*(.75 + .5*fine);
    light *= 1. - .86*lane;
    vec3 col = mix(vec3(.55, .66, 1.), vec3(1., .82, .6), core*smoothstep(.2, .7, clouds));
    col = mix(col, vec3(.8, .55, .45), lane*.6);
    return col*light*.042;
  }

  // now and then a meteor: a short bright streak with a fading tail
  vec3 celMeteor(vec3 dir, float pix){
    const float SLOT = 4.5;
    float slot = floor(uCelTime/SLOT);
    vec3 h = celHash3(vec2(slot, 3.7)), k = celHash3(vec2(slot, 91.3));
    if (k.z > .35) return vec3(0.);   // about one every quarter of a minute
    float life = .5 + .5*h.z, age = uCelTime - slot*SLOT - k.x*(SLOT - life - .1);
    if (age < 0. || age > life) return vec3(0.);
    float az = (h.x - .5)*1.9, el = .2 + .42*h.y;
    vec3 from = vec3(sin(az)*cos(el), sin(el), -cos(az)*cos(el));
    vec3 side = normalize(cross(from, vec3(0,1,0))), down = cross(side, from);
    float turn = (k.y - .5)*2.6;
    vec3 go = down*cos(turn)*-1. + side*sin(turn);
    if (go.y > 0.) go = -go;
    float speed = .26 + .22*k.y;
    vec3 head = from + go*speed*age, tail = from + go*speed*max(0., age - .32);
    vec3 ab = head - tail;
    float along = clamp(dot(dir - tail, ab)/max(dot(ab, ab), 1e-6), 0., 1.);
    float d = length(dir - normalize(tail + ab*along));
    float fade = sin(3.14159*age/life);
    float streak = exp(-celSq(d/(pix*(.5 + .55*along))))*along*along;
    float flare = exp(-celSq(length(dir - normalize(head))/(pix*1.7)));
    return vec3(.85, .93, 1.)*(streak*1.5 + flare*1.3)*fade;
  }

  /* ---------- moon ---------- */
  float celMare(vec2 p, vec2 c, vec2 r){ return smoothstep(1.3, .6, length((p - c)/r)); }
  // near side of the moon, p in disc radii, north up
  vec3 celMoonFace(vec2 p){
    vec2 q = p + .26*(vec2(celFbm(p*3.3), celFbm(p*3.3 + 9.)) - .5) + .1*(vec2(celFbm(p*11. + 2.), celFbm(p*11. + 5.)) - .5);
    float mare = celMare(q, vec2(-.3,.48), vec2(.32,.27));                      // Imbrium
    mare = max(mare, celMare(q, vec2(.2,.45), vec2(.2,.19)));                    // Serenitatis
    mare = max(mare, celMare(q, vec2(.38,.17), vec2(.27,.21)));                  // Tranquillitatis
    mare = max(mare, celMare(q, vec2(.73,.3), vec2(.12,.1)));                    // Crisium
    mare = max(mare, celMare(q, vec2(.63,-.07), vec2(.17,.23)));                 // Fecunditatis
    mare = max(mare, celMare(q, vec2(.44,-.26), vec2(.13,.13))*.85);             // Nectaris
    mare = max(mare, celMare(q, vec2(-.6,.14), vec2(.3,.5))*.93);                // Procellarum
    mare = max(mare, celMare(q, vec2(-.24,-.28), vec2(.3,.2))*.9);               // Nubium
    mare = max(mare, celMare(q, vec2(-.5,-.4), vec2(.14,.13)));                  // Humorum
    mare = max(mare, celMare(q, vec2(-.02,.2), vec2(.19,.14))*.75);              // Vaporum
    mare = max(mare, celMare(q, vec2(-.12,.02), vec2(.22,.1))*.5);               // Insularum
    mare = max(mare, celMare(q, vec2(-.02,.79), vec2(.5,.085))*.7);              // Frigoris
    float grain = celFbm(q*8.), fine = celFbm(q*23. + 4.);
    float albedo = mix(1., .22 + .42*celFbm(q*5.5 + 2.), min(mare*1.1, 1.))*(.45 + .76*grain + .34*fine);
    // small craters: dark floors, bright rims
    vec2 cell = q*13., id = floor(cell);
    vec3 h = celHash3(id);
    float r = length(fract(cell) - .3 - .4*h.xy)/(.1 + .2*h.z);
    albedo += (exp(-celSq((r - 1.)*3.5))*.14 - smoothstep(1., .4, r)*.07)*step(.45, h.z)*(1. - .6*mare);
    // young bright craters and the rays of Tycho
    vec2 ty = p - vec2(-.1,-.68);
    float td = length(ty);
    float rays = smoothstep(.58, .85, celNoise1(atan(ty.y, ty.x)*7. + 3.))*exp(-td*1.6)*smoothstep(.06, .14, td);
    albedo += .36*exp(-td*td/.0022) + .24*rays;
    albedo += .24*exp(-dot(p - vec2(-.3,.16), p - vec2(-.3,.16))/.004) + .16*exp(-dot(p - vec2(-.58,.12), p - vec2(-.58,.12))/.0022);
    albedo += .3*exp(-dot(p - vec2(-.68,.38), p - vec2(-.68,.38))/.0012);
    return mix(vec3(1., .96, .89), vec3(.82, .83, .85), mare)*albedo;
  }
  vec3 celMoonHalo(float d){
    return vec3(.6, .7, .92)*(.11*exp(-d/.016) + .03*exp(-d/.075) + .007*exp(-d/.32));
  }
  const float CEL_MOON_R = .0172;
  vec3 celMoon(vec3 dir, vec3 base, vec3 air, float pix, float open){
    float d = length(dir - uMoonDir);
    float vis = uMoonGlow*open;
    vec3 halo = celMoonHalo(max(d - CEL_MOON_R*.6, 0.))*vis, c = base + halo;
    if (d < CEL_MOON_R*1.15) {
      vec3 right = normalize(cross(uMoonDir, vec3(0,1,0))), up = cross(right, uMoonDir);
      vec2 p = vec2(dot(dir, right), dot(dir, up))/CEL_MOON_R;
      float r = length(p), aa = max(pix/CEL_MOON_R, .015);
      float disc = 1. - smoothstep(1. - aa, 1. + aa*.5, r);
      vec3 nrm = vec3(p, sqrt(max(1. - r*r, 0.)));
      float mu0 = dot(nrm, normalize(vec3(-.36, .14, .92)));
      // lunar regolith is nearly as bright at the limb as in the middle
      float lit = smoothstep(-.04, .2, mu0)*mix(1., 2.*max(mu0, 0.)/(max(mu0, 0.) + nrm.z + .04), .65);
      // the disc hides the stars behind it; the glow of the air stays in front
      vec3 face = celMoonFace(p)*(lit*.82 + .01)*min(1., uMoonGlow*1.3) + air + halo*.35;
      c = mix(c, face, disc*smoothstep(0., .45, open));
    }
    return c;
  }

  /* ---------- rainbow ---------- */
  // colour across one bow: x = +1 red edge, -1 violet edge
  vec3 celSpectrum(float x){
    vec4 q = (vec4(x) - vec4(.85, .02, -.72, -1.45))/vec4(.68, .68, .66, .48);
    vec4 b = exp(-q*q);
    return vec3(b.x + .2*b.w, b.y*.78, b.z*.85 + .25*b.w);
  }
  vec3 celRainbow(vec3 dir, vec3 base){
    // the antisolar point sits below the road ahead: sun behind the driver
    const vec3 ANTI = vec3(.0931, -.3538, -.9307);
    float c = dot(dir, ANTI);
    if (c < .52) return base;
    float th = degrees(acos(min(c, 1.)));
    vec3 side = normalize(cross(ANTI, vec3(0,1,0)));
    float round = atan(dot(dir, side), dot(dir, cross(side, ANTI)));   // angle along the arc, 0 = top
    // showers are patchy: the bow is stronger in some stretches than others
    float body = .55 + .75*celNoise1(round*2.6 + 4. + uCelTime*.03) + .25*smoothstep(.5, 1.4, abs(round));
    float ground = smoothstep(-.01, .07, dir.y);
    vec3 first = celSpectrum((th - 41.45)/1.02)*smoothstep(44.4, 42.4, th);
    vec3 second = celSpectrum((52.2 - th)/1.65);
    float extra = smoothstep(37.6, 39.4, th)*smoothstep(40.9, 39.8, th)*smoothstep(1., .2, abs(round));
    vec3 supernumerary = mix(vec3(.02, .1, .035), vec3(.11, .025, .09), .5 + .5*cos((th - 39.1)*7.))*extra;
    float inside = smoothstep(41.8, 39.5, th);
    float alex = smoothstep(42.6, 44., th)*smoothstep(51.2, 49.4, th);
    float s = uRainbow*ground;
    base *= 1. + s*(inside*(.1 - .05*smoothstep(10., 38., 40. - th)) - alex*.09);
    float lum = dot(base, vec3(.3, .6, .1));
    float strength = clamp(.07 + .3*lum, .03, .2);   // stands out against dark rain cloud, never neon
    vec3 bow = first + second*.24 + supernumerary*.6;
    bow = mix(bow, vec3(dot(bow, vec3(.3, .6, .1))), .14);   // drops of many sizes wash the colours together
    return base + bow*body*s*strength;
  }

  vec3 celestial(vec3 dir, vec3 base, float open){
    float pix = clamp(length(fwidth(dir))*.75, 2e-4, .02);
    vec3 c = base;
    if (uRainbow > .002) c = celRainbow(dir, c);
    if (open < .002) return c;
    float starry = uStars*open;
    if (starry > .002 && dir.y > -.01) {
      float air = smoothstep(.0, .22, dir.y);
      float moonD = length(dir - uMoonDir);
      float wash = 1. - uMoonGlow*(.25 + .65*exp(-moonD/.12));
      float sharp = smoothstep(.008, .0025, pix);     // no sparkle noise on rough reflections
      float band;
      vec3 way = celMilkyWay(dir, band);
      float twinkle = .12 + .3*(1. - smoothstep(.05, .5, dir.y));
      vec3 stars = celStarLayer(dir, 40., .42, pix, 1., .07, 1.7, twinkle)
                 + celStarLayer(dir, 105., .45, pix, 9., .028, .5, twinkle)
                 + celStarLayer(dir, 250., .22 + .65*band, pix*.92, 23., .018, .16, 0.)*smoothstep(.0028, .0012, pix);
      stars *= sharp*mix(1., wash, .8)*(.25 + .75*air);
      // none show through the moon, or half a star would stick out from its rim
      stars *= 1. - min(uMoonGlow*2., 1.)*(1. - smoothstep(.022, .045, moonD));
      c += (way*air*mix(1., wash, .8) + stars)*starry;
      c += celMeteor(dir, max(pix, .0008))*starry*sharp;
    }
    if (uMoonGlow*open > .002) c = celMoon(dir, c, base, pix, open);
    if (uAurora*open > .002 && dir.y > -.005) {
      vec3 lights = celAurora(dir, pix)*uAurora*open;
      // airglow lifts the whole low sky towards green
      c += lights + vec3(.0006, .0042, .0028)*uAurora*open*exp(-max(dir.y, 0.)*3.);
    }
    return c;
  }

  vec3 celestialReflect(vec3 dir, vec3 base, float open){
    vec3 c = base;
    if (uRainbow > .002) c = celRainbow(dir, c);
    if (open < .002) return c;
    if (uMoonGlow*open > .002) {
      float d = length(dir - uMoonDir);
      c += (celMoonHalo(d) + vec3(.6, .57, .52)*smoothstep(CEL_MOON_R*1.3, CEL_MOON_R*.7, d))*uMoonGlow*open;
    }
    if (uAurora*open > .002 && dir.y > -.005) c += celAuroraSoft(dir)*uAurora*open;
    return c;
  }
`;
