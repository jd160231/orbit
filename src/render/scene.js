import * as THREE from 'three';
import { PALETTES } from '../levels/constellations.js';

// ── Custom GLSL Shaders inspired directly by James Webb (JWST) & Nancy Grace Roman Imagery ──

const NEBULA_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform vec3 uSpaceA;
  uniform vec3 uSpaceB;
  uniform vec3 uNebula1;
  uniform vec3 uNebula2;
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec3(1.7, 9.2, 4.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    float drift = uTime * 0.006;
    vec3 seedOff = vec3(uSeed * 1.43, uSeed * 0.77, uSeed * 2.19);

    // Velvety obsidian deep-field backdrop
    float grad = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uSpaceA, uSpaceB, pow(grad, 1.4) * 0.62);

    // JWST Carina "Cosmic Cliffs" style domain-warped interstellar dust ridge
    float ca = cos(uSeed * 0.85);
    float sa = sin(uSeed * 0.85);
    vec3 p = d * 3.0 + seedOff + vec3(drift, -drift * 0.3, drift * 0.5);
    vec3 q = vec3(fbm(p), fbm(p + vec3(5.2, 1.3, 2.8)), fbm(p + vec3(1.7, 9.2, 4.1)));
    float ridge = fbm(p + q * 1.45);

    float laneCoord = d.x * ca + d.z * sa + d.y * 0.25;
    float lane = exp(-pow(laneCoord * 2.1, 2.0));

    float cliffEdge = smoothstep(0.46, 0.58, ridge) * (1.0 - smoothstep(0.58, 0.74, ridge));
    float body1 = smoothstep(0.36, 0.82, ridge) * (0.42 + 0.58 * lane);
    float body2 = smoothstep(0.42, 0.86, q.x) * (0.35 + 0.65 * lane);

    col += uNebula1 * body1 * 0.38;
    col += uNebula2 * body2 * 0.30;
    // Subtle luminous ionization rim along the cosmic dust cliff edge (signature JWST look!)
    col += mix(uNebula1, vec3(0.96, 0.88, 0.76), 0.52) * cliffEdge * lane * 0.28;

    float darkCarve = smoothstep(0.58, 0.85, q.z);
    col *= 1.0 - darkCarve * lane * 0.34;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    float twinkle = 0.70 + 0.30 * sin(uTime * (0.85 + fract(aPhase * 7.13) * 1.3) + aPhase * 6.2831);
    vAlpha = twinkle;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (26.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float r = length(gl_PointCoord - vec2(0.5));
    if (r > 0.5) discard;
    float core = exp(-r * r * 28.0);
    float halo = smoothstep(0.5, 0.0, r) * 0.32;
    gl_FragColor = vec4(vColor, (core + halo) * vAlpha);
  }
`;

const WOBBLE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uWobbleAmp;
  uniform float uWobbleFreq;
  varying vec3 vNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;
  varying float vDisp;

  void main() {
    vec3 p = normalize(position);
    float w1 = sin(p.x * uWobbleFreq + uTime * 1.8) * cos(p.y * uWobbleFreq - uTime * 1.3);
    float w2 = sin(p.z * (uWobbleFreq * 1.4) + uTime * 2.3) * cos(p.x * (uWobbleFreq * 0.8) + uTime * 1.1);
    float disp = (w1 * 0.6 + w2 * 0.4) * uWobbleAmp;
    vDisp = disp;

    vec3 displaced = position + normal * disp;
    vLocalPos = normalize(displaced);
    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normalize(normal + p * disp * 1.5));
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const PLANET_VERT = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

// Domain-Warped Photographic Planetary Surface Shader imitating REAL JWST & Roman exoplanets!
// Modes:
// 0 = JWST NIRCam Neptune (ghostly pale-cyan/charcoal infrared globe + bright high-altitude methane cloud streaks & polar vortex)
// 1 = JWST NIRCam Uranus (translucent ice-cyan orb + glowing bright North Polar seasonal cloud cap)
// 2 = JWST VHS 1256 b (turbulent brown-dwarf super-Jupiter: dark domain-warped silicate sandstorm clouds glowing with deep amber thermal plumes!)
// 3 = JWST WASP-39 b (puffy hot Saturn: asymmetric HOT glowing amber-copper evening hemisphere vs COOL cloudy lavender-pearl morning side!)
// 4 = JWST LHS 1140 b ("Eyeball" Super-Earth: frozen glacier-white ice shell with a dramatic circular dark-sapphire liquid ocean iris facing the sun!)
// 5 = JWST 55 Cancri e (tidally locked magma super-Earth: blazing molten lava day-side ocean with drifting black crust rafts + dark obsidian fissured night-side!)
// 6 = JWST NIRCam Jupiter (ultra-detailed domain-warped zonal storm belts + bright white Great Red Spot + luminous polar auroras!)
// 7 = JWST NIRCam Saturn (velvety dark methane-absorbed charcoal-bronze globe with subtle warm equatorial band — contrasting blazing silver-gold rings!)
// 8 = JWST K2-18 b (Hycean sub-Neptune: deep velvety midnight-teal ocean with swirling hurricane bands & thick luminous hydrogen-methane limb!)
// 9 = JWST TRAPPIST-1 e (rocky iron-slate & emerald-teal continents bathed in warm ruby-crimson M-dwarf twilight + faint night glow)
// 10 = Roman Microlensing Rogue Planet (cold dark starless nomad orb barely rim-lit by galactic dust)
// 11 = Blue Hydro-Spout Ocean World (deep swirling pelagic seas + luminous aqua surf)
const WEBB_PLANET_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uMode;
  uniform float uSeed;
  uniform vec3 uSunDir;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.06 + vec3(3.1, 1.7, 5.2);
      a *= 0.5;
    }
    return v;
  }

  // Domain-warped FBM for genuine photographic Jupiter/VHS-1256b swirling atmospheric turbulence!
  float warpedFbm(vec3 p, float t) {
    vec3 q = vec3(
      fbm(p + vec3(t * 0.04, 0.0, 0.0)),
      fbm(p + vec3(5.2, 1.3, 2.8)),
      fbm(p + vec3(1.7, 9.2, 4.1))
    );
    return fbm(p + q * 1.45);
  }

  void main() {
    vec3 n = normalize(vWorldNormal);
    vec3 v = normalize(vViewDir);
    vec3 s = normalize(uSunDir);
    vec3 p = normalize(vLocalPos);
    vec3 sp = p + vec3(uSeed * 0.37, uSeed * 0.19, uSeed * 0.53);

    float ndl = dot(n, s);
    float day = smoothstep(-0.22, 0.58, ndl);
    float night = 1.0 - smoothstep(-0.35, 0.12, ndl);
    float terminator = exp(-pow((ndl + 0.02) * 5.0, 2.0));
    float ndv = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.5);

    vec3 surf = vec3(0.2);
    vec3 atmo = vec3(0.4, 0.6, 0.9);
    vec3 emissive = vec3(0.0);
    float specBoost = 0.0;
    float ambientFill = 0.15;

    if (uMode < 0.5) {
      // 0: JWST NIRCam NEPTUNE — ghostly pearl-cyan/charcoal infrared orb + bright methane-ice streaks & polar vortex
      float w = warpedFbm(vec3(sp.x * 3.0, sp.y * 6.5, sp.z * 3.0), uTime * 0.4);
      vec3 darkMethane = vec3(0.11, 0.17, 0.24);
      vec3 pearlCyan = vec3(0.55, 0.72, 0.80);
      surf = mix(darkMethane, pearlCyan, smoothstep(0.25, 0.78, w) * 0.65 + (1.0 - abs(p.y)) * 0.22);
      // Iconic JWST continuous bright equatorial/high-latitude methane-ice cloud streaks
      float streak1 = exp(-pow((p.y - 0.34 + (w - 0.5) * 0.14) * 14.0, 2.0)) * smoothstep(0.45, 0.72, noise(sp * 9.0));
      float streak2 = exp(-pow((p.y + 0.06) * 20.0, 2.0)) * 0.55;
      float poleRing = exp(-pow((abs(p.y) - 0.82) * 14.0, 2.0)) * 0.85;
      emissive = vec3(0.84, 0.96, 1.0) * clamp(streak1 + streak2 + poleRing, 0.0, 1.0) * 0.52;
      atmo = vec3(0.62, 0.86, 0.96);
      ambientFill = 0.32;
    } else if (uMode < 1.5) {
      // 1: JWST NIRCam URANUS — translucent pale ice-cyan orb + glowing bright North Polar seasonal cloud cap!
      float w = warpedFbm(sp * 3.2, uTime * 0.3);
      surf = mix(vec3(0.22, 0.52, 0.64), vec3(0.58, 0.84, 0.92), smoothstep(0.2, 0.8, w));
      // Iconic bright white-cyan polar cap facing viewer-side pole
      float polarCap = smoothstep(0.42, 0.88, p.x * 0.75 + p.y * 0.65);
      float capVortex = smoothstep(0.76, 0.95, p.x * 0.75 + p.y * 0.65);
      surf = mix(surf, vec3(0.88, 0.96, 0.99), polarCap * 0.72);
      emissive = vec3(0.82, 0.96, 1.0) * capVortex * 0.45;
      atmo = vec3(0.68, 0.92, 0.98);
      ambientFill = 0.30;
    } else if (uMode < 2.5) {
      // 2: JWST VHS 1256 b — Turbulent Brown-Dwarf Super-Jupiter with blazing silicate sandstorm clouds!
      float w = warpedFbm(vec3(sp.x * 3.5, sp.y * 7.2, sp.z * 3.5), uTime * 0.85);
      float bands = 0.5 + 0.5 * sin(p.y * 16.0 + w * 5.8);
      // Thick dark iron-silicate cloud decks parting to reveal blazing amber-copper deep thermal heat!
      float clearPatch = smoothstep(0.42, 0.78, w * 0.7 + bands * 0.45);
      surf = mix(vec3(0.10, 0.06, 0.06), vec3(0.46, 0.24, 0.14), bands * 0.7);
      emissive = mix(vec3(0.82, 0.34, 0.10), vec3(1.0, 0.76, 0.42), smoothstep(0.55, 0.92, clearPatch)) * clearPatch * 0.88;
      atmo = vec3(0.92, 0.54, 0.28);
      ambientFill = 0.22;
    } else if (uMode < 3.5) {
      // 3: JWST WASP-39 b — Puffy Hot Saturn with asymmetric hot glowing evening side vs cloudy sulfur-lavender morning side!
      float w = warpedFbm(vec3(sp.x * 3.2, sp.y * 6.0, sp.z * 3.2), uTime * 0.55);
      float eveningHot = smoothstep(-0.3, 0.6, p.x * 0.8 + p.z * 0.6);
      vec3 morningClouds = mix(vec3(0.36, 0.34, 0.52), vec3(0.82, 0.78, 0.90), smoothstep(0.3, 0.78, w));
      vec3 eveningHaze = mix(vec3(0.58, 0.28, 0.16), vec3(0.94, 0.68, 0.36), smoothstep(0.25, 0.8, w));
      surf = mix(morningClouds, eveningHaze, eveningHot);
      emissive = vec3(0.95, 0.56, 0.24) * eveningHot * smoothstep(0.45, 0.85, w) * 0.35;
      atmo = mix(vec3(0.72, 0.68, 0.96), vec3(0.98, 0.72, 0.42), eveningHot);
      ambientFill = 0.26;
    } else if (uMode < 4.5) {
      // 4: JWST LHS 1140 b — "EYEBALL PLANET"! Frozen white-cyan ice globe with a single dramatic dark-blue open ocean iris facing the star!
      float subSolar = dot(n, s);
      float w = warpedFbm(sp * 4.5, uTime * 0.35);
      float irisRadius = subSolar + (w - 0.5) * 0.16;
      float oceanIris = smoothstep(0.46, 0.58, irisRadius);
      float stormRing = exp(-pow((irisRadius - 0.52) * 14.0, 2.0));
      // Frozen glacier exterior with delicate ice fractures
      float cracks = 1.0 - smoothstep(0.0, 0.08, abs(fbm(sp * 6.8) - 0.5));
      vec3 iceShell = mix(vec3(0.76, 0.88, 0.95), vec3(0.35, 0.54, 0.68), cracks * 0.55);
      vec3 deepIris = mix(vec3(0.05, 0.20, 0.45), vec3(0.14, 0.48, 0.68), w);
      surf = mix(iceShell, deepIris, oceanIris);
      surf = mix(surf, vec3(0.95, 0.98, 1.0), stormRing * 0.78);
      specBoost = oceanIris * 0.65;
      atmo = vec3(0.62, 0.86, 0.98);
      ambientFill = 0.24;
    } else if (uMode < 5.5) {
      // 5: JWST 55 CANCRI e — Tidally Locked Lava Ocean Super-Earth! Molten magma day-side + black volcanic night-side!
      float w = warpedFbm(sp * 4.6, uTime * 0.65);
      float subSolar = dot(n, s);
      float lavaSea = smoothstep(-0.08, 0.42, subSolar + (w - 0.5) * 0.22);
      float crustRafts = smoothstep(0.54, 0.70, w);
      float nightFissure = 1.0 - smoothstep(0.0, 0.085, abs(fbm(sp * 6.5) - 0.5));
      surf = mix(vec3(0.07, 0.06, 0.09), vec3(0.24, 0.14, 0.13), crustRafts);
      vec3 magma = mix(vec3(0.88, 0.26, 0.06), vec3(1.0, 0.78, 0.34), smoothstep(0.25, 0.85, 1.0 - crustRafts));
      emissive = magma * lavaSea * (1.0 - crustRafts * 0.65) * 1.05;
      emissive += vec3(0.95, 0.35, 0.10) * nightFissure * (1.0 - lavaSea) * 0.62;
      atmo = vec3(0.95, 0.48, 0.22);
      ambientFill = 0.12;
    } else if (uMode < 6.5) {
      // 6: JWST NIRCam JUPITER — Intricate domain-warped cream/copper/sapphire belts + glowing white Great Red Spot + Polar Auroras!
      float w = warpedFbm(vec3(sp.x * 4.2, sp.y * 9.5, sp.z * 4.2), uTime * 0.35);
      float lat = p.y * 12.0 + (w - 0.5) * 3.8;
      float b1 = 0.5 + 0.5 * sin(lat * 1.9);
      float b2 = 0.5 + 0.5 * cos(lat * 3.4 + w * 4.0);
      vec3 cream = vec3(0.86, 0.80, 0.70);
      vec3 copper = vec3(0.68, 0.42, 0.28);
      vec3 slateBlue = vec3(0.32, 0.44, 0.58);
      surf = mix(copper, cream, b1 * 0.72 + b2 * 0.28);
      surf = mix(surf, slateBlue, smoothstep(0.55, 0.88, abs(p.y)) * 0.75);
      // Famous bright white-ivory Great Red Spot in JWST infrared!
      float grsDist = length((p - normalize(vec3(0.52, -0.28, 0.80))) * vec3(1.0, 1.85, 1.0));
      float grs = smoothstep(0.26, 0.05, grsDist);
      surf = mix(surf, vec3(0.96, 0.94, 0.90), grs * 0.92);
      // Iconic JWST glowing rose-orange & electric-cyan Polar Auroras!
      float aur = exp(-pow((abs(p.y) - 0.88) * 13.0, 2.0)) * (0.5 + 0.5 * sin(atan(p.z, p.x) * 4.0 + uTime * 1.8));
      emissive = mix(vec3(0.98, 0.42, 0.28), vec3(0.45, 0.88, 1.0), smoothstep(0.84, 0.94, abs(p.y))) * aur * 0.85;
      atmo = vec3(0.65, 0.82, 0.96);
      ambientFill = 0.22;
    } else if (uMode < 7.5) {
      // 7: JWST NIRCam SATURN — Iconic dark methane-absorbed charcoal-bronze globe so blazing icy rings pop!
      float w = warpedFbm(vec3(sp.x * 3.0, sp.y * 8.0, sp.z * 3.0), uTime * 0.25);
      float band = 0.5 + 0.5 * sin(p.y * 14.0 + w * 2.4);
      surf = mix(vec3(0.14, 0.11, 0.09), vec3(0.36, 0.28, 0.20), band * 0.75);
      // Faint bright high-altitude equatorial haze band seen in JWST NIRCam
      float eqHaze = exp(-pow((p.y - 0.18) * 10.0, 2.0)) * 0.35;
      surf += vec3(0.45, 0.38, 0.28) * eqHaze;
      atmo = vec3(0.75, 0.64, 0.48);
      ambientFill = 0.24;
    } else if (uMode < 8.5) {
      // 8: JWST K2-18 b — Hycean Sub-Neptune! Deep midnight-teal global ocean beneath luminous swirling hydrogen clouds!
      float w = warpedFbm(sp * 4.0, uTime * 0.45);
      surf = mix(vec3(0.04, 0.16, 0.32), vec3(0.14, 0.48, 0.62), smoothstep(0.28, 0.78, w));
      float cyclones = smoothstep(0.64, 0.86, warpedFbm(sp * 6.5, -uTime * 0.3));
      surf = mix(surf, vec3(0.78, 0.92, 0.98), cyclones * 0.52);
      specBoost = 0.55;
      atmo = vec3(0.42, 0.86, 0.94);
      ambientFill = 0.20;
    } else if (uMode < 9.5) {
      // 9: JWST TRAPPIST-1 e — Rocky habitable-zone world bathed in warm crimson M-dwarf starlight!
      float cont = warpedFbm(sp * 3.5, 0.0);
      float land = smoothstep(0.49, 0.56, cont);
      vec3 ocean = vec3(0.08, 0.24, 0.32);
      vec3 rock = mix(vec3(0.38, 0.22, 0.20), vec3(0.68, 0.46, 0.38), smoothstep(0.58, 0.82, cont));
      surf = mix(ocean, rock, land);
      float pole = smoothstep(0.76, 0.90, abs(p.y));
      surf = mix(surf, vec3(0.88, 0.82, 0.80), pole * 0.75);
      specBoost = (1.0 - land) * 0.42;
      atmo = vec3(0.92, 0.44, 0.38); // warm crimson M-dwarf twilight limb!
      ambientFill = 0.16;
    } else if (uMode < 10.5) {
      // 10: ROMAN MICROLENSING ROGUE PLANET — Cold dark starless nomad orb barely rim-lit by galactic starlight!
      float w = warpedFbm(sp * 4.0, uTime * 0.15);
      surf = mix(vec3(0.04, 0.05, 0.09), vec3(0.14, 0.17, 0.26), w);
      atmo = vec3(0.76, 0.84, 1.0);
      ambientFill = 0.18;
    } else {
      // 11: Deep Blue Hydro-Spout Pelagic World
      float w = warpedFbm(sp * 4.4, uTime * 0.6);
      surf = mix(vec3(0.04, 0.20, 0.48), vec3(0.14, 0.54, 0.84), smoothstep(0.24, 0.78, w));
      float foam = smoothstep(0.64, 0.85, w);
      surf = mix(surf, vec3(0.76, 0.95, 1.0), foam * 0.55);
      specBoost = 0.68;
      emissive = vec3(0.32, 0.88, 1.0) * foam * (0.20 + 0.45 * night);
      atmo = vec3(0.45, 0.84, 1.0);
      ambientFill = 0.20;
    }

    vec3 litCol = surf * (ambientFill + (1.0 - ambientFill * 0.5) * day);
    vec3 halfVec = normalize(s + v);
    float spec = pow(max(dot(n, halfVec), 0.0), 34.0) * specBoost * day;
    litCol += vec3(1.0, 0.96, 0.92) * spec;

    vec3 atmoRim = atmo * fresnel * (0.30 + 0.68 * day + 0.32 * terminator);
    gl_FragColor = vec4(litCol + atmoRim + emissive, 1.0);
  }
`;

// Multi-Ring Infrared Ring Shader (supports JWST Neptune 5 crisp rings, JWST Uranus 11 vertical rings, & JWST Saturn Cassini/Encke rings!)
const RING_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WEBB_RING_FRAG = /* glsl */ `
  uniform float uRingStyle; // 0 = JWST Saturn blazing broad icy rings, 1 = JWST Neptune crisp narrow arcs, 2 = JWST Uranus ultra-fine 11 concentric rings, 3 = Roman Coronagraph dusty debris disk
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uPlanetPos;
  uniform float uPlanetR;
  uniform vec3 uSunDir;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r < 0.42 || r > 1.0) discard;

    vec3 col = uColorA;
    float alpha = 0.0;

    if (uRingStyle < 0.5) {
      // 0: JWST NIRCam SATURN — Blazing bright silver-gold broad rings with razor-sharp Cassini & Encke divisions!
      float b1 = 0.5 + 0.5 * sin(r * 74.0);
      float b2 = 0.5 + 0.5 * cos(r * 160.0 + 1.0);
      float cassini = 1.0 - exp(-pow((r - 0.74) * 38.0, 2.0)) * 0.94;
      float encke = 1.0 - exp(-pow((r - 0.91) * 65.0, 2.0)) * 0.85;
      float innerF = smoothstep(0.46, 0.52, r);
      float outerF = 1.0 - smoothstep(0.94, 1.0, r);
      col = mix(uColorB, uColorA, 0.55 + 0.30 * b1 + 0.15 * b2);
      alpha = (0.48 + 0.42 * b1) * cassini * encke * innerF * outerF;
    } else if (uRingStyle < 1.5) {
      // 1: JWST NIRCam NEPTUNE — 5 crisp ghostly glowing narrow rings + faint dust sheet!
      float r1 = exp(-pow((r - 0.56) * 48.0, 2.0)) * 0.55;
      float r2 = exp(-pow((r - 0.68) * 58.0, 2.0)) * 0.85;
      float r3 = exp(-pow((r - 0.77) * 42.0, 2.0)) * 0.42;
      float r4 = exp(-pow((r - 0.87) * 64.0, 2.0)) * 0.95; // Adams ring!
      float r5 = exp(-pow((r - 0.95) * 52.0, 2.0)) * 0.35;
      float dust = smoothstep(0.50, 0.62, r) * (1.0 - smoothstep(0.86, 0.98, r)) * 0.14;
      col = mix(uColorB, uColorA, clamp(r2 + r4, 0.0, 1.0));
      alpha = clamp(r1 + r2 + r3 + r4 + r5 + dust, 0.0, 0.92);
    } else if (uRingStyle < 2.5) {
      // 2: JWST NIRCam URANUS — Ultra-crisp concentric pale-cyan/white vertical rings (Epsilon ring brightest!)
      float fine = pow(0.5 + 0.5 * sin(r * 135.0), 4.0) * 0.55;
      float eps = exp(-pow((r - 0.88) * 48.0, 2.0)) * 0.95;
      float inner = exp(-pow((r - 0.58) * 42.0, 2.0)) * 0.52;
      float fade = smoothstep(0.46, 0.54, r) * (1.0 - smoothstep(0.92, 1.0, r));
      col = mix(uColorB, uColorA, clamp(eps + fine, 0.0, 1.0));
      alpha = clamp((fine + eps + inner) * fade, 0.0, 0.92);
    } else {
      // 3: ROMAN CORONAGRAPH DEBRIS DISK — Sculpted dusty circumstellar rings with planet-carved dark gap!
      float gap = 1.0 - exp(-pow((r - 0.72) * 26.0, 2.0)) * 0.88;
      float grain = 0.5 + 0.5 * sin(r * 42.0 + atan(centered.y, centered.x) * 2.0);
      float innerF = smoothstep(0.44, 0.56, r);
      float outerF = 1.0 - smoothstep(0.82, 1.0, r);
      col = mix(uColorB, uColorA, grain * 0.6 + (1.0 - r) * 0.4);
      alpha = (0.32 + 0.38 * grain) * gap * innerF * outerF;
    }

    // Realistic planet crescent shadow cast onto the back side of the rings!
    vec3 rel = vWorldPos - uPlanetPos;
    vec3 s = normalize(uSunDir);
    float proj = dot(rel, s);
    float shadow = 1.0;
    if (proj < 0.0 && uRingStyle < 2.5) {
      float perp = length(rel - s * proj);
      shadow = smoothstep(uPlanetR * 0.88, uPlanetR * 1.08, perp);
      shadow = mix(0.24, 1.0, shadow);
    }

    gl_FragColor = vec4(col * shadow, alpha);
  }
`;

// Roman Gravitational Microlensing Einstein Ring Shader!
const EINSTEIN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    // Razor-sharp Einstein ring + bright lensed twin background star arcs!
    float ring = exp(-pow((r - 0.76) * 26.0, 2.0));
    float arc1 = exp(-pow((r - 0.76) * 20.0, 2.0)) * pow(max(0.0, cos(a - uTime * 0.25)), 6.0);
    float arc2 = exp(-pow((r - 0.76) * 20.0, 2.0)) * pow(max(0.0, cos(a - uTime * 0.25 + 3.14159)), 8.0);
    float halo = exp(-pow((r - 0.76) * 8.0, 2.0)) * 0.22;
    vec3 col = mix(uColor, vec3(1.0, 0.98, 0.92), clamp(arc1 + arc2, 0.0, 1.0));
    float alpha = clamp(ring * 0.52 + (arc1 + arc2) * 0.85 + halo, 0.0, 0.95);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const DARK_MATTER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec3 vNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vViewDir);
    float ndv = clamp(dot(n, v), 0.0, 1.0);
    float lensRing = exp(-pow((ndv - 0.24) * 7.5, 2.0));
    float web = 1.0 - smoothstep(0.0, 0.14, abs(noise(vLocalPos * 5.2 + vec3(uTime * 0.22, -uTime * 0.15, 0.0)) - 0.5));
    vec3 col = mix(vec3(0.01, 0.01, 0.03), mix(uColorA, uColorB, web), lensRing * 0.9 + web * (1.0 - ndv) * 0.55);
    gl_FragColor = vec4(col, clamp(0.86 * (1.0 - ndv * 0.25) + lensRing * 0.5, 0.0, 0.96));
  }
`;

const BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    float along = 1.0 - vUv.y;
    float fade = pow(smoothstep(0.0, 1.0, along), 1.35) * smoothstep(0.0, 0.14, vUv.y);
    float pulse = 0.62 + 0.38 * sin(vUv.y * 14.0 - uTime * 4.8 + vUv.x * 12.56);
    gl_FragColor = vec4(mix(uColorA, uColorB, vUv.y), fade * pulse * 0.44);
  }
`;

const WATER_SPOUT_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    float flow = 0.55 + 0.45 * sin(vUv.x * 18.0 - uTime * 5.2 + vUv.y * 6.0);
    float edgeFade = sin(vUv.x * 3.14159);
    gl_FragColor = vec4(mix(uColorA, uColorB, flow * 0.7), edgeFade * (0.35 + 0.55 * flow) * 0.78);
  }
`;

const SOUTHERN_RING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorInner;
  uniform vec3 uColorOuter;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    float foam = noise(vec2(r * 7.5 - uTime * 0.12, a * 4.0)) * 0.6 + noise(vec2(r * 14.0, a * 8.0 + uTime * 0.08)) * 0.4;
    float innerShell = exp(-pow((r - 0.38 + (foam - 0.5) * 0.12) * 5.2, 2.0));
    float outerShell = exp(-pow((r - 0.72 + (foam - 0.5) * 0.14) * 5.5, 2.0));
    vec3 col = uColorInner * innerShell * 1.15 + uColorOuter * outerShell * 1.05;
    float alpha = clamp((innerShell * 0.72 + outerShell * 0.62) * (0.6 + 0.4 * foam) * (1.0 - smoothstep(0.86, 1.0, r)), 0.0, 0.90);
    gl_FragColor = vec4(col, alpha);
  }
`;

const SUN_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;
  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SUN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCore;
  uniform vec3 uMid;
  uniform float uIsPulsar;
  varying vec3 vNormal;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1); p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z
    );
  }
  float fbm(vec3 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.15 + vec3(2.1, 4.7, 1.3); a *= 0.5; }
    return v;
  }

  void main() {
    float speed = mix(0.28, 0.55, uIsPulsar);
    vec3 p = vLocalPos * mix(3.4, 4.4, uIsPulsar);
    float n1 = fbm(p + vec3(uTime * speed, -uTime * speed * 0.5, uTime * speed * 0.3));
    float n2 = fbm(p * 1.9 - vec3(uTime * speed * 0.6, uTime * speed * 0.4, 0.0));
    float plasma = clamp(n1 * 0.65 + n2 * 0.55, 0.0, 1.0);
    float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.2);
    vec3 base = mix(uMid * 0.52, uMid, smoothstep(0.22, 0.72, plasma));
    vec3 hot = mix(base, uCore, smoothstep(0.55, 0.92, plasma) * 0.85 + ndv * 0.25);
    gl_FragColor = vec4(hot + mix(uMid, uCore, 0.4) * fresnel * 0.55, 1.0);
  }
`;

const ACCRETION_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const ACCRETION_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
  }

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r < 0.34 || r > 1.0) discard;
    float angle = atan(centered.y, centered.x);
    float swirl = angle + (1.45 / max(0.32, r)) - uTime * 0.76;
    float bands = 0.5 + 0.5 * sin(swirl * 3.0 + noise(vec2(r * 9.0, angle * 2.0)) * 3.2);
    float fine = noise(vec2(r * 16.0 - uTime * 0.4, swirl * 2.5));
    float innerFade = smoothstep(0.34, 0.44, r);
    float outerFade = 1.0 - smoothstep(0.68, 1.0, r);
    float photonRing = exp(-pow((r - 0.41) * 26.0, 2.0));
    float density = (0.35 + 0.65 * (bands * 0.6 + fine * 0.4)) * innerFade * outerFade;
    vec3 col = mix(uColorB, uColorA, smoothstep(0.85, 0.40, r) * 0.75 + bands * 0.25);
    col += vec3(1.0, 0.94, 0.80) * photonRing * 0.85;
    gl_FragColor = vec4(col, clamp(density * 0.80 + photonRing * 0.65, 0.0, 0.92));
  }
`;

const WORMHOLE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);
    float spiral = 0.5 + 0.5 * sin(a * 4.0 - r * 10.0 + uTime * 2.4);
    float ring = exp(-pow((r - 0.78) * 9.0, 2.0));
    float coreVoid = smoothstep(0.18, 0.62, r);
    vec3 col = mix(vec3(0.03, 0.02, 0.08), mix(uColorA, uColorB, spiral), coreVoid) + uColorB * ring * 0.65;
    gl_FragColor = vec4(col, (1.0 - smoothstep(0.82, 1.0, r)) * (0.65 + 0.35 * ring));
  }
`;

function createSoftGlowTexture(innerHex = '#ffffff', midHex = '#ffd8a8', outerAlpha = 0) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, innerHex);
  g.addColorStop(0.28, midHex);
  g.addColorStop(0.65, 'rgba(180, 145, 110, 0.14)');
  g.addColorStop(1.0, `rgba(0, 0, 0, ${outerAlpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// Signature James Webb Space Telescope (JWST) 6-Pointed Hexagonal Mirror Diffraction Spike Texture!
function createJWSTSpikeTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Soft pinpoint core
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.24);
  g.addColorStop(0.0, 'rgba(255, 254, 248, 1.0)');
  g.addColorStop(0.25, 'rgba(255, 242, 214, 0.62)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // 6 signature primary hexagonal-mirror diffraction spikes (60° intervals) + 2 subtle horizontal strut spikes!
  ctx.save();
  ctx.translate(cx, cy);
  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3, Math.PI, (4 * Math.PI) / 3, (5 * Math.PI) / 3];
  for (const a of angles) {
    ctx.save();
    ctx.rotate(a);
    const lg = ctx.createLinearGradient(0, 0, size * 0.48, 0);
    lg.addColorStop(0.0, 'rgba(255, 250, 236, 0.92)');
    lg.addColorStop(0.35, 'rgba(240, 224, 192, 0.42)');
    lg.addColorStop(1.0, 'rgba(200, 215, 255, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(0, -1.7);
    ctx.lineTo(size * 0.48, 0);
    ctx.lineTo(0, 1.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class OrbitScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, alpha: false, powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#040814');

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 180);
    this.baseCamPos = new THREE.Vector3(0, 16.5, 10.6);
    this.camTarget = new THREE.Vector3(0, 0, 0.25);
    this.levelBounds = null;
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.camTarget);

    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.time = 0;
    this.warpProgress = 0;
    this.palette = PALETTES.terra_dawn;
    this.level = null;
    this.sunDir = new THREE.Vector3(-0.6, 0.25, -0.75).normalize();

    this.warmGlowTex = createSoftGlowTexture('rgba(255,248,232,0.85)', 'rgba(235,172,102,0.34)');
    this.coolGlowTex = createSoftGlowTexture('rgba(232,248,255,0.85)', 'rgba(116,188,236,0.32)');
    this.violetGlowTex = createSoftGlowTexture('rgba(242,228,255,0.80)', 'rgba(176,128,236,0.30)');
    this.moonGlowTex = createSoftGlowTexture('rgba(255,252,242,0.95)', 'rgba(236,216,184,0.32)');
    this.jwstSpikeTex = createJWSTSpikeTexture();

    this.ambientLight = new THREE.AmbientLight('#444c6e', 0.85);
    this.scene.add(this.ambientLight);
    this.sunLight = new THREE.DirectionalLight('#ffe9c8', 1.2);
    this.sunLight.position.set(-22, 7, -28);
    this.scene.add(this.sunLight);

    this._initNebulaDome();
    this._initStarfield();
    this._initJWSTHeroStars();
    this._initShootingStars();

    this.levelGroup = new THREE.Group();
    this.scene.add(this.levelGroup);

    this.shaderMaterials = [];
    this.planetSpinners = [];
    this.exoticSpinners = [];
    this.pulseAnimators = [];
    this.decorMoonlets = [];
    this.ringDustGroups = [];
    this.boosterVisuals = [];
    this.pulsarRings = [];
    this.obstacleMeshes = [];
    this.portalPairs = [];
    this.gateVisuals = [];
    this.launchGroup = null;

    this._initAimVisuals();
    this._initMoonPool();
    this._initShockwaves();
    this._initParticles();

    this.resize();
  }

  _initNebulaDome() {
    const geo = new THREE.SphereGeometry(68, 48, 32);
    this.nebulaMat = new THREE.ShaderMaterial({
      vertexShader: NEBULA_VERT, fragmentShader: NEBULA_FRAG,
      side: THREE.BackSide, depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uSeed: { value: 1.0 },
        uSpaceA: { value: new THREE.Color(this.palette.spaceA) },
        uSpaceB: { value: new THREE.Color(this.palette.spaceB) },
        uNebula1: { value: new THREE.Color(this.palette.nebula1) },
        uNebula2: { value: new THREE.Color(this.palette.nebula2) },
      },
    });
    this.nebulaDome = new THREE.Mesh(geo, this.nebulaMat);
    this.scene.add(this.nebulaDome);
  }

  _initStarfield() {
    const count = 1050;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const starPalette = [
      new THREE.Color('#eef4ff'), new THREE.Color('#cde0ff'),
      new THREE.Color('#fff2dc'), new THREE.Color('#f7d8b0'), new THREE.Color('#e6d2f8'),
    ];

    for (let i = 0; i < count; i++) {
      const r = 20 + Math.random() * 40;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      let x = r * Math.sin(phi) * Math.cos(theta);
      let y = r * Math.cos(phi) - 6.0;
      let z = r * Math.sin(phi) * Math.sin(theta);
      if (Math.abs(y) < 3.5 && Math.hypot(x, z) < 13) y -= 10 + Math.random() * 14;

      positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z;
      const isBright = Math.random() < 0.11;
      sizes[i] = isBright ? 2.5 + Math.random() * 2.0 : 0.85 + Math.random() * 1.35;
      phases[i] = Math.random();
      const c = starPalette[Math.floor(Math.random() * starPalette.length)];
      const dim = isBright ? 0.90 : 0.42 + Math.random() * 0.42;
      colors[i * 3] = c.r * dim; colors[i * 3 + 1] = c.g * dim; colors[i * 3 + 2] = c.b * dim;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
    });
    this.starField = new THREE.Points(geo, this.starMat);
    this.scene.add(this.starField);
  }

  // Iconic James Webb 6-Pointed Diffraction-Spike Deep-Field Stars!
  _initJWSTHeroStars() {
    this.jwstStars = new THREE.Group();
    const tints = ['#fff4dd', '#d4e8ff', '#ffe2c2', '#e8d9ff', '#c9f0ff'];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.3;
      const rad = 11.5 + (i % 4) * 4.5;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.jwstSpikeTex,
          color: tints[i % tints.length],
          transparent: true,
          opacity: 0.48 + (i % 3) * 0.12,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const sc = 1.6 + (i % 3) * 0.75;
      sp.scale.set(sc, sc, 1);
      sp.position.set(Math.cos(ang) * rad, -7.5 - (i % 5) * 2.5, Math.sin(ang) * rad - 4.0);
      this.jwstStars.add(sp);
    }
    this.scene.add(this.jwstStars);
  }

  _initShootingStars() {
    this.shootingStars = [];
    for (let i = 0; i < 2; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({
        color: '#e8effc', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      this.scene.add(line);
      this.shootingStars.push({
        line, mat, active: false, timer: 3.5 + i * 5.2 + Math.random() * 4.0,
        age: 0, life: 0.95, start: new THREE.Vector3(), vel: new THREE.Vector3(),
      });
    }
  }

  _initAimVisuals() {
    const maxSegPts = 760;
    this.previewGeo = new THREE.BufferGeometry();
    this.previewPositions = new Float32Array(maxSegPts * 3);
    this.previewColors = new Float32Array(maxSegPts * 3);
    this.previewGeo.setAttribute('position', new THREE.BufferAttribute(this.previewPositions, 3));
    this.previewGeo.setAttribute('color', new THREE.BufferAttribute(this.previewColors, 3));
    this.previewMat = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.previewLine = new THREE.LineSegments(this.previewGeo, this.previewMat);
    this.previewLine.visible = false;
    this.scene.add(this.previewLine);

    const bowGeo = new THREE.BufferGeometry();
    bowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this.bowLine = new THREE.Line(
      bowGeo,
      new THREE.LineBasicMaterial({ color: '#f2d9b2', transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending })
    );
    this.bowLine.visible = false;
    this.scene.add(this.bowLine);

    this.pullBead = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#fff3db', transparent: true, opacity: 0.85 })
    );
    this.pullBead.visible = false;
    this.scene.add(this.pullBead);

    this.hintGeo = new THREE.BufferGeometry();
    this.hintPositions = new Float32Array(maxSegPts * 3);
    this.hintGeo.setAttribute('position', new THREE.BufferAttribute(this.hintPositions, 3));
    this.hintMat = new THREE.LineBasicMaterial({
      color: '#e8d4a6', transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.hintLine = new THREE.LineSegments(this.hintGeo, this.hintMat);
    this.hintLine.visible = false;
    this.scene.add(this.hintLine);

    this.hintGhost = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#f5e2ba', transparent: true, opacity: 0.72 })
    );
    this.hintGhost.visible = false;
    this.scene.add(this.hintGhost);
    this.hintPts = null;
  }

  _initMoonPool() {
    this.moonSlots = [];
    const maxTrail = 110;
    const moonGeo = new THREE.SphereGeometry(0.21, 24, 20);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#fff8ea', emissive: '#f5d9a8', emissiveIntensity: 0.9, roughness: 0.22, metalness: 0.1,
      });
      const mesh = new THREE.Mesh(moonGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.moonGlowTex, color: '#fff0d4', transparent: true, opacity: 0.65,
          blending: THREE.AdditiveBlending, depthWrite: false,
        })
      );
      halo.scale.set(1.25, 1.25, 1);
      mesh.add(halo);
      mesh.add(new THREE.PointLight('#f5d7a8', 0.9, 6.5, 1.8));

      const tGeo = new THREE.BufferGeometry();
      const tPos = new Float32Array(maxTrail * 3);
      const tCol = new Float32Array(maxTrail * 3);
      tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
      tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
      const tMat = new THREE.LineBasicMaterial({
        vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const trail = new THREE.Line(tGeo, tMat);
      trail.visible = false;
      trail.frustumCulled = false;
      this.scene.add(trail);
      this.moonSlots.push({ mesh, mat, halo, trail, tGeo, tPos, tCol, maxTrail });
    }
  }

  _initShockwaves() {
    this.shockwaves = [];
    const ringGeo = new THREE.RingGeometry(0.38, 0.48, 48);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#9ce0d8', transparent: true, opacity: 0, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({ mesh, mat, active: false, age: 0, life: 0.85, maxScale: 3.4 });
    }
  }

  _initParticles() {
    const count = 260;
    this.particles = [];
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.particles.push({
        active: false, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0,
        age: 0, life: 1, baseSize: 1, color: new THREE.Color('#fff0d2'),
      });
      positions[i * 3 + 1] = -99;
      sizes[i] = 0;
    }

    this.pGeo = new THREE.BufferGeometry();
    this.pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.pGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.pGeo.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(count), 1));
    this.pGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.pMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
    });
    this.particleCloud = new THREE.Points(this.pGeo, this.pMat);
    this.particleCloud.frustumCulled = false;
    this.scene.add(this.particleCloud);
    this.pCursor = 0;
  }

  spawnBurst(x, z, colorHex, count = 22, speed = 2.4) {
    const baseCol = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.pCursor];
      this.pCursor = (this.pCursor + 1) % this.particles.length;
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.16;
      p.y = (Math.random() - 0.5) * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.16;
      p.vx = Math.cos(a) * spd;
      p.vy = (Math.random() - 0.35) * spd * 0.55;
      p.vz = Math.sin(a) * spd;
      p.age = 0;
      p.life = 0.65 + Math.random() * 0.65;
      p.baseSize = 2.2 + Math.random() * 2.6;
      p.color.copy(baseCol).offsetHSL((Math.random() - 0.5) * 0.04, 0, (Math.random() - 0.5) * 0.12);
    }
  }

  spawnShockwave(x, z, colorHex, maxScale = 3.4, life = 0.85) {
    const sw = this.shockwaves.find((s) => !s.active) || this.shockwaves[0];
    sw.active = true;
    sw.age = 0;
    sw.life = life;
    sw.maxScale = maxScale;
    sw.mat.color.set(colorHex);
    sw.mat.opacity = 0.72;
    sw.mesh.position.set(x, 0.03, z);
    sw.mesh.scale.set(0.5, 1, 0.5);
    sw.mesh.visible = true;
  }

  triggerWarpTransition() {
    this.warpProgress = 1.0;
  }

  loadLevel(level) {
    this.level = level;
    this.palette = PALETTES[level.palette] || PALETTES.terra_dawn;
    const seed = (level.index ?? 0) + 1.37;

    this.scene.background.set(this.palette.spaceA);
    this.nebulaMat.uniforms.uSeed.value = seed;
    this.nebulaMat.uniforms.uSpaceA.value.set(this.palette.spaceA);
    this.nebulaMat.uniforms.uSpaceB.value.set(this.palette.spaceB);
    this.nebulaMat.uniforms.uNebula1.value.set(this.palette.nebula1);
    this.nebulaMat.uniforms.uNebula2.value.set(this.palette.nebula2);

    const localSun = level.bodies.find((b) => b.type === 'sun');
    const sp = this.palette.sunPos || [-22, 8, -26];
    if (localSun) {
      this.sunDir.set(localSun.x, 0.6, localSun.z).normalize();
      this.sunLight.position.set(localSun.x * 3, 6, localSun.z * 3);
    } else {
      this.sunDir.set(sp[0], sp[1], sp[2]).normalize();
      this.sunLight.position.set(sp[0], sp[1], sp[2]);
    }
    this.sunLight.color.set(this.palette.sunCore);

    while (this.levelGroup.children.length > 0) {
      const obj = this.levelGroup.children.pop();
      obj.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material.dispose();
        }
      });
    }

    this.shaderMaterials = [];
    this.planetSpinners = [];
    this.exoticSpinners = [];
    this.pulseAnimators = [];
    this.decorMoonlets = [];
    this.ringDustGroups = [];
    this.boosterVisuals = [];
    this.pulsarRings = [];
    this.obstacleMeshes = [];
    this.portalPairs = [];
    this.gateVisuals = [];
    this.clearAim();
    this.clearHint();

    this._buildHorizonVista(level, sp);
    this._buildSpacetimeGrid(level);

    for (let bi = 0; bi < level.bodies.length; bi++) {
      const b = level.bodies[bi];
      const bodySeed = seed + bi * 3.19;
      if (b.type === 'blackhole') {
        this._buildBlackHole(b, true);
      } else if (b.type === 'pulsar') {
        this._buildPulsar(b);
      } else if (b.type === 'sun') {
        this._buildWobblySun(b, true);
      } else {
        this._buildWebbRomanWorld(b, localSun, bodySeed);
      }
    }

    if (level.moonlets > 0 && level.bodies.length > 0) {
      this._buildDecorativeMoonlets(level.bodies[0], level.moonlets);
    }
    if (level.obstacles) for (const o of level.obstacles) this._buildObstacle(o);
    if (level.boosters) for (let i = 0; i < level.boosters.length; i++) this._buildBooster(level.boosters[i], i);
    if (level.portals) for (const p of level.portals) this._buildPortalPair(p);
    for (let i = 0; i < level.gates.length; i++) this._buildGate(level.gates[i], i, !!level.ordered);
    this._buildLaunchNode(level.launch);

    // Dynamically frame the camera so 100% of every planet, gate, portal, booster,
    // and slingshot pull-back zone fits comfortably inside the viewport on any screen size!
    this._computeLevelBounds(level);
    this._fitCameraToBounds();
  }

  _computeLevelBounds(level) {
    let minX = -5.0, maxX = 5.0, minZ = -5.0, maxZ = 5.0;
    const expand = (x, z, pad = 1.2) => {
      minX = Math.min(minX, x - pad);
      maxX = Math.max(maxX, x + pad);
      minZ = Math.min(minZ, z - pad);
      maxZ = Math.max(maxZ, z + pad);
    };

    // Launch node needs extra margin for comfortable pull-back aiming
    expand(level.launch.x, level.launch.z, 2.0);
    for (const b of level.bodies) expand(b.x, b.z, b.r + 1.5);
    for (const g of level.gates) expand(g.x, g.z, (g.r || 0.96) + 0.9);
    if (level.portals) {
      for (const p of level.portals) {
        expand(p.ax, p.az, (p.r || 0.8) + 0.9);
        expand(p.bx, p.bz, (p.r || 0.8) + 0.9);
      }
    }
    if (level.boosters) {
      for (const b of level.boosters) expand(b.x, b.z, (b.r || 0.9) + 0.9);
    }
    if (level.obstacles) {
      for (const o of level.obstacles) expand(o.x, o.z, o.r + 0.8);
    }
    this.levelBounds = { minX, maxX, minZ, maxZ };
  }

  _fitCameraToBounds() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    const b = this.levelBounds || { minX: -5.5, maxX: 5.5, minZ: -5.5, maxZ: 5.5 };
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    this.camTarget.set(cx * 0.72, 0, cz * 0.72 + 0.15);

    // Direction vector keeping the exact graceful ~57° deep-space viewing angle
    const dir = new THREE.Vector3(0, 16.5, 10.6).normalize();
    const corners = [
      new THREE.Vector3(b.minX, 0, b.minZ),
      new THREE.Vector3(b.maxX, 0, b.minZ),
      new THREE.Vector3(b.minX, 0, b.maxZ),
      new THREE.Vector3(b.maxX, 0, b.maxZ),
      new THREE.Vector3(cx, 0, b.minZ),
      new THREE.Vector3(cx, 0, b.maxZ),
      new THREE.Vector3(b.minX, 0, cz),
      new THREE.Vector3(b.maxX, 0, cz),
    ];

    // Binary search exact minimum camera distance where all 8 boundary points stay well inside HUD safe bounds!
    let lo = 19.6;
    let hi = 46.0;
    const tmp = new THREE.Vector3();
    for (let iter = 0; iter < 16; iter++) {
      const mid = (lo + hi) * 0.5;
      this.camera.position.copy(this.camTarget).addScaledVector(dir, mid);
      this.camera.lookAt(this.camTarget);
      this.camera.updateMatrixWorld();

      let fits = true;
      for (const c of corners) {
        tmp.copy(c).project(this.camera);
        if (Math.abs(tmp.x) > 0.86 || tmp.y > 0.76 || tmp.y < -0.78) {
          fits = false;
          break;
        }
      }
      if (fits) hi = mid;
      else lo = mid;
    }

    this.baseCamPos.copy(this.camTarget).addScaledVector(dir, hi);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.camTarget);
  }

  _buildHorizonVista(level, sp) {
    const vista = level.horizonVista || ((level.index ?? 0) % 5);
    const signX = sp[0] >= 0 ? 1 : -1;
    const xPos = signX * (6.6 + (Math.abs(sp[0]) % 2.4) * 0.7);
    const zPos = -9.1 - (Math.abs(sp[2]) % 3.0) * 0.4;

    if (vista === 'looming_giant') {
      const g = new THREE.Group();
      g.position.set(signX * 9.5, -5.2, -13.5);
      const mat = new THREE.ShaderMaterial({
        vertexShader: PLANET_VERT, fragmentShader: WEBB_PLANET_FRAG,
        uniforms: {
          uTime: { value: 0 }, uMode: { value: 6.0 }, uSeed: { value: (level.index ?? 0) + 7.1 },
          uSunDir: { value: new THREE.Vector3(-signX, 0.35, 0.4).normalize() },
        },
      });
      this.shaderMaterials.push(mat);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(4.2, 40, 32), mat));
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(5.1, 7.6, 72),
        new THREE.MeshBasicMaterial({ color: this.palette.accent, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = Math.PI * 0.38;
      ring.rotation.y = signX * 0.3;
      g.add(ring);
      this.levelGroup.add(g);
      return;
    }

    if (vista === 'spiral_galaxy') {
      const gal = this._createSpiralGalaxyPoints(360, 4.6, this.palette.accent, this.palette.gateLit, 2);
      gal.position.set(xPos * 1.1, -4.4, zPos * 1.15);
      gal.rotation.set(0.65, 0.25, signX * 0.4);
      this.levelGroup.add(gal);
      this.exoticSpinners.push({ obj: gal, rx: 0, ry: 0.04, rz: 0 });
      return;
    }

    if (vista === 'distant_quasar') {
      const q = new THREE.Group();
      q.position.set(xPos, -3.6, zPos);
      const core = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.jwstSpikeTex, color: '#e8f6ff', transparent: true, opacity: 0.85,
          blending: THREE.AdditiveBlending, depthWrite: false,
        })
      );
      core.scale.set(4.5, 4.5, 1);
      q.add(core);
      const beamMat = new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
        transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
        uniforms: { uTime: { value: 0 }, uColorA: { value: new THREE.Color('#eef7ff') }, uColorB: { value: new THREE.Color(this.palette.gateLit) } },
      });
      this.shaderMaterials.push(beamMat);
      for (const s of [1, -1]) {
        const bGeo = new THREE.ConeGeometry(0.42, 9.5, 16, 1, true);
        bGeo.translate(0, 4.75, 0);
        const bm = new THREE.Mesh(bGeo, beamMat);
        if (s < 0) bm.rotation.x = Math.PI;
        q.add(bm);
      }
      q.rotation.z = signX * 0.68;
      q.rotation.x = 0.35;
      this.levelGroup.add(q);
      return;
    }

    if (vista === 'dark_web') {
      const webGroup = new THREE.Group();
      webGroup.position.set(0, -5.5, -10.5);
      const mat = new THREE.LineBasicMaterial({
        color: this.palette.nebula1, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const nodes = [];
      for (let i = 0; i < 16; i++) {
        nodes.push(new THREE.Vector3(Math.sin(i * 2.1 + (level.index ?? 0)) * 12, Math.cos(i * 1.4) * 3.5, Math.cos(i * 2.7) * 5.0));
      }
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          if (nodes[i].distanceTo(nodes[j]) < 7.2) {
            webGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([nodes[i], nodes[j]]), mat));
          }
        }
      }
      this.levelGroup.add(webGroup);
      return;
    }

    // Default: Distant Parent Star with iconic JWST 6-Pointed Diffraction Spike!
    const pos = new THREE.Vector3(xPos, -2.4, zPos);
    const group = new THREE.Group();
    group.position.copy(pos);

    const sunMat = new THREE.ShaderMaterial({
      vertexShader: SUN_VERT, fragmentShader: SUN_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uCore: { value: new THREE.Color(this.palette.sunCore) },
        uMid: { value: new THREE.Color(this.palette.sunMid) },
        uIsPulsar: { value: 0.0 },
      },
    });
    this.shaderMaterials.push(sunMat);
    group.add(new THREE.Mesh(new THREE.SphereGeometry(1.05, 32, 24), sunMat));

    const spike = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.jwstSpikeTex, color: this.palette.sunCore, transparent: true, opacity: 0.72,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    spike.scale.set(9.2, 9.2, 1);
    group.add(spike);

    const dist = Math.hypot(pos.x, pos.z);
    const orbitArc = new THREE.Mesh(
      new THREE.RingGeometry(dist - 0.028, dist + 0.028, 128),
      new THREE.MeshBasicMaterial({ color: this.palette.sunMid, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false })
    );
    orbitArc.rotation.x = -Math.PI / 2;
    orbitArc.position.set(pos.x, -1.35, pos.z);
    this.levelGroup.add(orbitArc);
    this.levelGroup.add(group);
  }

  // ── Dispatcher for Authentic JWST & Roman Planetary Structures + Unknown Deep Space ──
  _buildWebbRomanWorld(b, localSun, seed) {
    const kind = b.planetStyle || 'jwst_neptune';
    const sDir = localSun
      ? new THREE.Vector3(localSun.x - b.x, 0.45, localSun.z - b.z).normalize()
      : this.sunDir.clone();

    switch (kind) {
      case 'jwst_neptune':      return this._buildJWSTNeptune(b, sDir, seed);
      case 'jwst_uranus':       return this._buildJWSTUranus(b, sDir, seed);
      case 'jwst_saturn':       return this._buildJWSTSaturn(b, sDir, seed);
      case 'jwst_jupiter':      return this._buildJWSTJupiter(b, sDir, seed);
      case 'vhs_1256b':         return this._buildVHS1256b(b, sDir, seed);
      case 'wasp_39b':          return this._buildWASP39b(b, sDir, seed);
      case 'k2_18b':            return this._buildK218b(b, sDir, seed);
      case 'lhs_1140b':         return this._buildLHS1140b(b, sDir, seed);
      case 'cancri_55e':        return this._build55CancriE(b, sDir, seed);
      case 'trappist_1e':       return this._buildTRAPPIST1e(b, sDir, seed);
      case 'roman_rogue':       return this._buildRomanRogue(b, sDir, seed);
      case 'roman_coronagraph': return this._buildRomanCoronagraph(b, sDir);
      case 'jwst_cartwheel':    return this._buildJWSTCartwheel(b);
      case 'jwst_southern_ring':return this._buildJWSTSouthernRing(b);
      case 'hydro_spout':       return this._buildHydroSpoutWorld(b, sDir, seed);
      case 'wobbly_sun':        return this._buildWobblySun(b, true);
      case 'quasar':            return this._buildQuasar(b);
      case 'dark_matter':       return this._buildDarkMatterAnomaly(b, seed);
      case 'torn_world':        return this._buildTornWorld(b, sDir, seed);
      case 'magnetar':          return this._buildMagnetar(b);
      default:                  return this._buildJWSTNeptune(b, sDir, seed);
    }
  }

  _makeWebbMat(mode, seed, sDir) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERT, fragmentShader: WEBB_PLANET_FRAG,
      uniforms: { uTime: { value: 0 }, uMode: { value: mode }, uSeed: { value: seed }, uSunDir: { value: sDir } },
    });
    this.shaderMaterials.push(mat);
    return mat;
  }

  // 1. JWST NIRCam NEPTUNE — Ghostly cyan/charcoal orb + 5 razor-crisp glowing infrared rings + Triton w/ 6-point spike!
  _buildJWSTNeptune(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const tilt = new THREE.Group();
    tilt.rotation.z = 0.48;
    tilt.rotation.x = 0.24;
    g.add(tilt);

    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(0.0, seed, sDir));
    tilt.add(sphere);
    this.planetSpinners.push({ mesh: sphere, speed: 0.14 });

    // 5 iconic crisp narrow JWST infrared Neptune dust rings!
    this._buildWebbRing(tilt, b, 1.0, '#dff7ff', '#6ca4bd', sDir, 5.2, -Math.PI / 2, 0);

    // Famous bright icy moon Triton with signature JWST 6-pointed cyan diffraction spike!
    const tritonWrap = new THREE.Group();
    const triton = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.jwstSpikeTex, color: '#a8f0ff', transparent: true, opacity: 0.92,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    triton.scale.set(1.65, 1.65, 1);
    triton.position.set(b.r * 2.55, b.r * 0.5, -b.r * 1.1);
    tritonWrap.add(triton);
    g.add(tritonWrap);
    this.exoticSpinners.push({ obj: tritonWrap, rx: 0, ry: -0.18, rz: 0 });
    this.levelGroup.add(g);
  }

  // 2. JWST NIRCam URANUS — Translucent ice-cyan orb + glowing bright North Polar Cap + 11 ultra-crisp VERTICAL rings!
  _buildJWSTUranus(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const tilt = new THREE.Group();
    tilt.rotation.z = 0.18;
    g.add(tilt);

    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(1.0, seed, sDir));
    tilt.add(sphere);
    this.planetSpinners.push({ mesh: sphere, speed: 0.12 });

    // Iconic near-vertical 82° JWST Uranus concentric bright Epsilon & dust rings!
    this._buildWebbRing(tilt, b, 2.0, '#ecfbff', '#67b3cc', sDir, 5.3, 0.16, 0.34);

    // Pinpoint inner moons orbiting inside the vertical ring plane
    const moons = this._createDustHalo(14, b.r * 1.5, b.r * 2.6, '#d9f8ff', 0.12);
    moons.rotation.x = Math.PI / 2 + 0.16;
    moons.rotation.y = 0.34;
    tilt.add(moons);
    this.levelGroup.add(g);
  }

  // 3. JWST NIRCam SATURN — Velvety dark methane-absorbed bronze orb + BLAZING bright icy Cassini/Encke rings!
  _buildJWSTSaturn(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const tilt = new THREE.Group();
    tilt.rotation.z = 0.42;
    tilt.rotation.x = 0.22;
    g.add(tilt);

    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(7.0, seed, sDir));
    tilt.add(sphere);
    this.planetSpinners.push({ mesh: sphere, speed: 0.12 });

    this._buildWebbRing(tilt, b, 0.0, '#fff4dc', '#c9a46d', sDir, 5.8, -Math.PI / 2, 0);

    // Pinpoint bright icy moons (Enceladus, Dione, Tethys) with tiny JWST sparkles!
    const moonWrap = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.jwstSpikeTex, color: '#fff3d6', transparent: true, opacity: 0.78,
          blending: THREE.AdditiveBlending, depthWrite: false,
        })
      );
      sp.scale.set(0.75, 0.75, 1);
      const a = k * 2.1 + 0.5;
      const rad = b.r * (2.6 + k * 0.45);
      sp.position.set(Math.cos(a) * rad, 0.1, Math.sin(a) * rad);
      moonWrap.add(sp);
    }
    tilt.add(moonWrap);
    this.exoticSpinners.push({ obj: moonWrap, rx: 0, ry: 0.22, rz: 0 });
    this.levelGroup.add(g);
  }

  // 4. JWST NIRCam JUPITER — Domain-warped turbulent belts + bright white Great Red Spot + Polar Auroras + faint Jovian ring!
  _buildJWSTJupiter(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const tilt = new THREE.Group();
    tilt.rotation.z = 0.22;
    g.add(tilt);

    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(6.0, seed, sDir));
    tilt.add(sphere);
    this.planetSpinners.push({ mesh: sphere, speed: 0.18 });

    // Subtle gossamer Jovian infrared ring!
    this._buildWebbRing(tilt, b, 1.0, '#d9c4a8', '#5e5046', sDir, 4.1, -Math.PI / 2, 0);
    this.levelGroup.add(g);
  }

  // 5. JWST DIRECT-IMAGED VHS 1256 b — Blazing turbulent silicate sandstorm brown-dwarf super-Jupiter!
  _buildVHS1256b(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(2.0, seed, sDir));
    g.add(sphere);
    this.planetSpinners.push({ mesh: sphere, speed: 0.20 });

    // Swirling outer coarse silicate dust storm veil!
    const dust = this._createDustHalo(110, b.r * 1.15, b.r * 2.15, '#e89554', 0.45);
    g.add(dust);
    this.ringDustGroups.push(dust);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.warmGlowTex, color: '#e07a3b', transparent: true, opacity: 0.42,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    halo.scale.set(b.r * 3.8, b.r * 3.8, 1);
    g.add(halo);
    this.levelGroup.add(g);
  }

  // 6. JWST WASP-39 b — Puffy Hot Saturn with glowing evening side, lavender sulfur morning clouds, & escaping hazy envelope!
  _buildWASP39b(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(3.0, seed, sDir));
    g.add(sphere);
    this.planetSpinners.push({ mesh: sphere, speed: 0.14 });

    // Puffy translucent escaping upper photochemical haze shell!
    const puffMat = new THREE.MeshBasicMaterial({
      color: '#cfa8eb', transparent: true, opacity: 0.14, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    g.add(new THREE.Mesh(new THREE.SphereGeometry(b.r * 1.24, 32, 24), puffMat));

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.warmGlowTex, color: '#e89c68', transparent: true, opacity: 0.36,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    halo.scale.set(b.r * 4.0, b.r * 4.0, 1);
    g.add(halo);
    this.levelGroup.add(g);
  }

  // 7. JWST K2-18 b — Hycean Sub-Neptune! Deep ocean world inside a thick glowing hydrogen-methane scattering shell!
  _buildK218b(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(8.0, seed, sDir));
    g.add(sphere);
    this.planetSpinners.push({ mesh: sphere, speed: 0.15 });

    // Thick luminous Hycean hydrogen-methane outer Rayleigh scattering shell!
    const hShell = new THREE.Mesh(
      new THREE.SphereGeometry(b.r * 1.15, 36, 28),
      new THREE.MeshBasicMaterial({
        color: '#52d6e8', transparent: true, opacity: 0.16, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    g.add(hShell);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.coolGlowTex, color: '#58dce8', transparent: true, opacity: 0.34,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    halo.scale.set(b.r * 3.5, b.r * 3.5, 1);
    g.add(halo);
    this.levelGroup.add(g);
  }

  // 8. JWST LHS 1140 b — Iconic "EYEBALL" Frozen Ice World with a Single Circular Open Liquid Ocean Iris!
  _buildLHS1140b(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    // Orient eyeball iris slightly toward the camera/sun so players clearly see the dramatic frozen shell + blue liquid eye!
    const eyeSun = sDir.clone().lerp(new THREE.Vector3(0.2, 0.75, 0.5), 0.55).normalize();
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(4.0, seed, eyeSun));
    g.add(sphere);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.coolGlowTex, color: '#9ee6ff', transparent: true, opacity: 0.30,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    halo.scale.set(b.r * 3.2, b.r * 3.2, 1);
    g.add(halo);
    this.levelGroup.add(g);
  }

  // 9. JWST 55 CANCRI e — Tidally Locked Molten Lava Ocean Super-Earth + Silicate Vapor Plume!
  _build55CancriE(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const lavaSun = sDir.clone().lerp(new THREE.Vector3(-0.3, 0.55, 0.4), 0.45).normalize();
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(5.0, seed, lavaSun));
    g.add(sphere);

    // Faint glowing evaporated silicate dust coma trailing off the lava day-side!
    const embers = this._createDustHalo(80, b.r * 1.15, b.r * 2.0, '#ff8844', 0.5);
    g.add(embers);
    this.ringDustGroups.push(embers);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.warmGlowTex, color: '#f06a32', transparent: true, opacity: 0.40,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    halo.scale.set(b.r * 3.6, b.r * 3.6, 1);
    g.add(halo);
    this.levelGroup.add(g);
  }

  // 10. JWST TRAPPIST-1 e — Habitable Rocky World Under Crimson M-Dwarf Twilight + Sibling Crescent Planets!
  _buildTRAPPIST1e(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(9.0, seed, sDir));
    g.add(sphere);
    this.planetSpinners.push({ mesh: sphere, speed: 0.14 });

    // Two sister TRAPPIST planets (d & f) visible nearby as tiny glowing crimson-lit crescent orbs!
    const sibWrap = new THREE.Group();
    for (let k = 0; k < 2; k++) {
      const sib = new THREE.Mesh(
        new THREE.SphereGeometry(b.r * (0.20 + k * 0.06), 20, 16),
        this._makeWebbMat(9.0, seed + (k + 1) * 4.5, sDir)
      );
      sib.position.set((k === 0 ? 1 : -1) * b.r * 2.25, (k === 0 ? 0.65 : -0.55), (k === 0 ? -1.4 : 1.3));
      sibWrap.add(sib);
    }
    g.add(sibWrap);
    this.exoticSpinners.push({ obj: sibWrap, rx: 0, ry: 0.14, rz: 0 });
    this.levelGroup.add(g);
  }

  // 11. NANCY GRACE ROMAN MICROLENSING ROGUE PLANET — Cold Dark Nomad + Razor-Sharp Golden Einstein Lensing Ring!
  _buildRomanRogue(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);

    // Cold dark orphan planet drifting alone through interstellar space
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.92, 48, 36), this._makeWebbMat(10.0, seed, sDir));
    g.add(sphere);
    this.planetSpinners.push({ mesh: sphere, speed: 0.09 });

    // Signature ROMAN GRAVITATIONAL MICROLENSING EINSTEIN RING bending background starlight around the nomad!
    const lensMat = new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT, fragmentShader: EINSTEIN_FRAG,
      transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color('#cce4ff') } },
    });
    this.shaderMaterials.push(lensMat);
    const lensDisc = new THREE.Mesh(new THREE.PlaneGeometry(b.r * 4.4, b.r * 4.4), lensMat);
    lensDisc.rotation.x = -Math.PI * 0.34;
    g.add(lensDisc);

    // Secondary perpendicular subtle spacetime lensing shimmer
    const lens2 = new THREE.Mesh(new THREE.PlaneGeometry(b.r * 3.8, b.r * 3.8), lensMat);
    lens2.rotation.x = -Math.PI * 0.5;
    g.add(lens2);
    this.levelGroup.add(g);
  }

  // 12. NANCY GRACE ROMAN CORONAGRAPH DEBRIS-DISK SYSTEM — Masked Central Star + Sculpted Dusty Debris Rings + Baby Exoplanet!
  _buildRomanCoronagraph(b, sDir) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);

    // Dark obsidian coronagraphic occulter mask suppressing the glare of the host star (with glowing diffraction rim!)
    g.add(new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.72, 36, 28), new THREE.MeshBasicMaterial({ color: '#03040a' })));
    const maskRim = new THREE.Mesh(
      new THREE.TorusGeometry(b.r * 0.76, 0.024, 14, 64),
      new THREE.MeshBasicMaterial({ color: '#9cd8ff', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending })
    );
    maskRim.rotation.x = Math.PI / 2;
    g.add(maskRim);

    // Sculpted circumstellar debris dust disk with a planet-carved dark gap!
    this._buildWebbRing(g, b, 3.0, '#f2cfa0', '#8c5a46', sDir, 6.0, -Math.PI / 2, 0);

    // Directly imaged self-luminous young amber exoplanet carving the gap in the dust disk!
    const exoWrap = new THREE.Group();
    const exo = new THREE.Mesh(
      new THREE.SphereGeometry(b.r * 0.22, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#ffdfaa' })
    );
    exo.position.set(b.r * 2.15, 0.05, 0);
    const exoSpike = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.jwstSpikeTex, color: '#ffdfaa', transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    exoSpike.scale.set(1.2, 1.2, 1);
    exoSpike.position.copy(exo.position);
    exoWrap.add(exo, exoSpike);
    g.add(exoWrap);
    this.exoticSpinners.push({ obj: exoWrap, rx: 0, ry: 0.32, rz: 0 });
    this.levelGroup.add(g);
  }

  // 13. JWST CARTWHEEL GALAXY — Dual Concentric Star-Forming Rings Connected by Luminous Spokes!
  _buildJWSTCartwheel(b) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.26;
    tilt.rotation.z = 0.18;
    g.add(tilt);

    // Blazing golden-ivory galactic core
    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.jwstSpikeTex, color: '#fff2d2', transparent: true, opacity: 0.92,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    core.scale.set(b.r * 3.4, b.r * 3.4, 1);
    tilt.add(core);

    // Outer luminous star-forming blue-gold Cartwheel ring + inner ring
    const outerRing = this._createDustHalo(180, b.r * 1.9, b.r * 2.45, '#9ce2ff', 0.14);
    const innerRing = this._createDustHalo(90, b.r * 0.65, b.r * 0.95, '#ffdfb0', 0.10);
    tilt.add(outerRing, innerRing);

    // Iconic JWST Cartwheel dusty spokes radiating between inner & outer rings!
    const spokeMat = new THREE.LineBasicMaterial({
      color: '#e8a87c', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(Math.cos(a) * b.r * 0.7, 0, Math.sin(a) * b.r * 0.7),
        new THREE.Vector3(Math.cos(a + 0.38) * b.r * 1.45, 0.05, Math.sin(a + 0.38) * b.r * 1.45),
        new THREE.Vector3(Math.cos(a + 0.62) * b.r * 2.15, 0, Math.sin(a + 0.62) * b.r * 2.15)
      );
      tilt.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(18)), spokeMat));
    }
    this.exoticSpinners.push({ obj: tilt, rx: 0, ry: 0.18, rz: 0 });
    this.levelGroup.add(g);
  }

  // 14. JWST SOUTHERN RING PLANETARY NEBULA — Nested Foamy Teal & Burnt-Amber Expelled Star Shells!
  _buildJWSTSouthernRing(b) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);

    // Tiny dazzling white-dwarf central star with 6-point JWST spike!
    const wd = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.jwstSpikeTex, color: '#e8f6ff', transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    wd.scale.set(b.r * 2.6, b.r * 2.6, 1);
    g.add(wd);

    const nebMat = new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT, fragmentShader: SOUTHERN_RING_FRAG,
      transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uColorInner: { value: new THREE.Color('#64d6e8') },
        uColorOuter: { value: new THREE.Color('#e08448') },
      },
    });
    this.shaderMaterials.push(nebMat);
    const shell = new THREE.Mesh(new THREE.PlaneGeometry(b.r * 5.2, b.r * 5.2), nebMat);
    shell.rotation.x = -Math.PI * 0.44;
    shell.rotation.z = 0.25;
    g.add(shell);
    this.levelGroup.add(g);
  }

  // 15. BLUE HYDRO-SPOUT WORLD — Arcing 3D Liquid Water Spouts Erupting Into Orbit!
  _buildHydroSpoutWorld(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(b.r, 56, 40), this._makeWebbMat(11.0, seed, sDir));
    g.add(sphere);
    this.planetSpinners.push({ mesh: sphere, speed: 0.16 });

    const spoutMat = new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT, fragmentShader: WATER_SPOUT_FRAG,
      transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uColorA: { value: new THREE.Color('#4dbdff') }, uColorB: { value: new THREE.Color('#dffaff') } },
    });
    this.shaderMaterials.push(spoutMat);
    const spoutWrap = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + 0.3;
      const nextA = ang + 1.15;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * b.r * 0.9, k % 2 === 0 ? 0.15 : -0.15, Math.sin(ang) * b.r * 0.9),
        new THREE.Vector3(Math.cos(ang) * b.r * 1.95, k % 2 === 0 ? 0.85 : -0.75, Math.sin(ang) * b.r * 1.95),
        new THREE.Vector3(Math.cos(nextA) * b.r * 2.15, k % 2 === 0 ? 0.45 : -0.45, Math.sin(nextA) * b.r * 2.15),
        new THREE.Vector3(Math.cos(nextA + 0.6) * b.r * 1.4, 0, Math.sin(nextA + 0.6) * b.r * 1.4),
      ]);
      spoutWrap.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, b.r * 0.095, 10, false), spoutMat));
    }
    g.add(spoutWrap);
    this.exoticSpinners.push({ obj: spoutWrap, rx: 0.02, ry: 0.28, rz: 0.03 });
    const mist = this._createDustHalo(90, b.r * 1.35, b.r * 2.25, '#8ee8ff', 0.35);
    g.add(mist);
    this.ringDustGroups.push(mist);
    this.levelGroup.add(g);
  }

  // 16. WOBBLY SUPERGIANT SUN (Betelgeuse Convection Cell Wobble!)
  _buildWobblySun(b, withProminences = true) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const sunMat = new THREE.ShaderMaterial({
      vertexShader: WOBBLE_VERT, fragmentShader: SUN_FRAG,
      uniforms: {
        uTime: { value: 0 }, uWobbleAmp: { value: b.r * 0.13 }, uWobbleFreq: { value: 3.6 },
        uCore: { value: new THREE.Color(this.palette.sunCore) },
        uMid: { value: new THREE.Color(this.palette.sunMid) }, uIsPulsar: { value: 0.0 },
      },
    });
    this.shaderMaterials.push(sunMat);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.96, 48, 36), sunMat));

    if (withProminences) {
      const promWrap = new THREE.Group();
      const promMat = new THREE.MeshBasicMaterial({
        color: this.palette.sunMid, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      for (let k = 0; k < 4; k++) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(b.r * 0.52, 0.028, 10, 32, Math.PI), promMat);
        const ang = (k / 4) * Math.PI * 2 + 0.35;
        loop.position.set(Math.cos(ang) * b.r * 0.82, ((k % 2) * 2 - 1) * b.r * 0.22, Math.sin(ang) * b.r * 0.82);
        loop.rotation.y = -ang + Math.PI / 2;
        loop.rotation.z = -Math.PI / 2;
        promWrap.add(loop);
      }
      g.add(promWrap);
      this.exoticSpinners.push({ obj: promWrap, rx: 0.05, ry: 0.22, rz: 0.04 });
    }
    const spike = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.jwstSpikeTex, color: this.palette.sunCore, transparent: true, opacity: 0.42,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    spike.scale.set(b.r * 5.8, b.r * 5.8, 1);
    g.add(spike);
    g.add(new THREE.PointLight(this.palette.sunMid, 2.2, 18, 1.5));
    this.levelGroup.add(g);
  }

  // 17. BLAZING JWST QUASAR (6-Point Spike + Twin Relativistic Beams + Spiral Arms!)
  _buildQuasar(b) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.54, 32, 24), new THREE.MeshBasicMaterial({ color: '#f4faff' })));

    const spike = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.jwstSpikeTex, color: '#bfe4ff', transparent: true, opacity: 0.86,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    spike.scale.set(b.r * 6.4, b.r * 6.4, 1);
    g.add(spike);

    const spiral = this._createSpiralGalaxyPoints(240, b.r * 2.9, '#ffffff', '#82c8ff', 2);
    g.add(spiral);
    this.exoticSpinners.push({ obj: spiral, rx: 0, ry: 0.52, rz: 0 });

    const beamMat = new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
      transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uColorA: { value: new THREE.Color('#ffffff') }, uColorB: { value: new THREE.Color('#78c6ff') } },
    });
    this.shaderMaterials.push(beamMat);
    const beamWrap = new THREE.Group();
    beamWrap.rotation.z = 0.55;
    beamWrap.rotation.x = 0.25;
    for (const side of [1, -1]) {
      const bGeo = new THREE.ConeGeometry(b.r * 0.42, b.r * 7.2, 24, 1, true);
      bGeo.translate(0, b.r * 3.6, 0);
      const beam = new THREE.Mesh(bGeo, beamMat);
      if (side < 0) beam.rotation.x = Math.PI;
      beamWrap.add(beam);
    }
    g.add(beamWrap);
    this.exoticSpinners.push({ obj: beamWrap, rx: 0, ry: 0.16, rz: 0 });
    g.add(new THREE.PointLight('#94d4ff', 2.0, 18, 1.5));
    this.levelGroup.add(g);
  }

  // 18. DARK MATTER ANOMALY (Cosmic Web + Gravitational Lensing Void!)
  _buildDarkMatterAnomaly(b, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const dmMat = new THREE.ShaderMaterial({
      vertexShader: WOBBLE_VERT, fragmentShader: DARK_MATTER_FRAG,
      transparent: true, depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uWobbleAmp: { value: b.r * 0.08 }, uWobbleFreq: { value: 3.0 },
        uColorA: { value: new THREE.Color('#5a3094') }, uColorB: { value: new THREE.Color('#b594ff') },
      },
    });
    this.shaderMaterials.push(dmMat);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(b.r * 1.05, 42, 32), dmMat));

    const webWrap = new THREE.Group();
    const lineMat = new THREE.LineBasicMaterial({
      color: '#9e7ce8', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    for (let k = 0; k < 12; k++) {
      const a1 = (k / 12) * Math.PI * 2 + seed;
      const a2 = a1 + 0.9;
      const yOff = ((k % 3) - 1) * b.r * 0.85;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a1) * b.r * 0.6, yOff * 0.3, Math.sin(a1) * b.r * 0.6),
        new THREE.Vector3(Math.cos(a1 + 0.35) * b.r * 1.65, yOff, Math.sin(a1 + 0.35) * b.r * 1.65),
        new THREE.Vector3(Math.cos(a2) * b.r * 2.15, -yOff * 0.5, Math.sin(a2) * b.r * 2.15),
      ]);
      webWrap.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(20)), lineMat));
    }
    g.add(webWrap);
    this.exoticSpinners.push({ obj: webWrap, rx: 0.08, ry: -0.18, rz: 0.06 });
    const mist = this._createDustHalo(110, b.r * 1.1, b.r * 2.4, '#a78bfa', 0.85);
    g.add(mist);
    this.ringDustGroups.push(mist);
    this.levelGroup.add(g);
  }

  // 19. TORN HEMISPHERE WORLD (Split Planet + Exposed Molten Core!)
  _buildTornWorld(b, sDir, seed) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    const mat = this._makeWebbMat(5.0, seed, sDir);
    const wrap = new THREE.Group();
    wrap.rotation.z = 0.42;
    const leftHemi = new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.92, 40, 28, 0, Math.PI), mat);
    leftHemi.position.z = -b.r * 0.28;
    const rightHemi = new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.92, 40, 28, Math.PI, Math.PI), mat);
    rightHemi.position.z = b.r * 0.28;
    wrap.add(leftHemi, rightHemi);
    const innerCore = new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.42, 24, 20), new THREE.MeshBasicMaterial({ color: '#ffad5c' }));
    wrap.add(innerCore);
    this.pulseAnimators.push({ obj: innerCore, base: 1.0, amp: 0.14, speed: 2.6 });
    const bridgeMat = new THREE.MeshBasicMaterial({ color: '#ff8a47', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending });
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, b.r * 0.72, 6), bridgeMat);
      cyl.rotation.x = Math.PI / 2;
      cyl.position.set(Math.cos(ang) * b.r * 0.55, Math.sin(ang) * b.r * 0.55, 0);
      wrap.add(cyl);
    }
    g.add(wrap);
    this.exoticSpinners.push({ obj: wrap, rx: 0.04, ry: 0.18, rz: 0.02 });
    this.levelGroup.add(g);
  }

  // 20. MAGNETAR (Dipole Magnetic Field Cage!)
  _buildMagnetar(b) {
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.52, 32, 24), new THREE.MeshBasicMaterial({ color: '#e6f5ff' })));
    const cageWrap = new THREE.Group();
    cageWrap.rotation.z = 0.35;
    const loopMat = new THREE.MeshBasicMaterial({ color: '#6ecaff', transparent: true, opacity: 0.46, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const loop = new THREE.Mesh(new THREE.TorusGeometry(b.r * 0.92, 0.02, 10, 48), loopMat);
      loop.position.set(Math.cos(ang) * b.r * 0.92, 0, Math.sin(ang) * b.r * 0.92);
      loop.rotation.y = -ang;
      cageWrap.add(loop);
    }
    g.add(cageWrap);
    this.exoticSpinners.push({ obj: cageWrap, rx: 0.05, ry: 0.36, rz: 0.02 });
    const spike = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.jwstSpikeTex, color: '#8ad4ff', transparent: true, opacity: 0.65,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    spike.scale.set(b.r * 4.5, b.r * 4.5, 1);
    g.add(spike);
    this.levelGroup.add(g);
  }

  // ── Shared Ring, Galaxy & Dust Helpers ──
  _buildWebbRing(parent, b, ringStyle, colorA, colorB, sDir, scaleMult = 5.2, tiltX = -Math.PI / 2, tiltY = 0) {
    const ringMat = new THREE.ShaderMaterial({
      vertexShader: RING_VERT, fragmentShader: WEBB_RING_FRAG,
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
      uniforms: {
        uRingStyle: { value: ringStyle },
        uColorA: { value: new THREE.Color(colorA) },
        uColorB: { value: new THREE.Color(colorB) },
        uPlanetPos: { value: new THREE.Vector3(b.x, 0, b.z) },
        uPlanetR: { value: b.r },
        uSunDir: { value: sDir },
      },
    });
    const ringPlane = new THREE.Mesh(new THREE.PlaneGeometry(b.r * scaleMult, b.r * scaleMult), ringMat);
    ringPlane.rotation.x = tiltX;
    ringPlane.rotation.y = tiltY;
    parent.add(ringPlane);

    const dustWrap = new THREE.Group();
    dustWrap.rotation.x = tiltX + Math.PI / 2;
    dustWrap.rotation.y = tiltY;
    const dustPts = this._createDustHalo(68, b.r * 1.25, b.r * (scaleMult * 0.45), colorA, 0.05);
    dustWrap.add(dustPts);
    parent.add(dustWrap);
    this.ringDustGroups.push(dustPts);
  }

  _createSpiralGalaxyPoints(count, maxR, colCoreHex, colArmHex, arms = 2) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    const cA = new THREE.Color(colCoreHex);
    const cB = new THREE.Color(colArmHex);
    for (let i = 0; i < count; i++) {
      const frac = Math.pow(Math.random(), 0.72);
      const r = frac * maxR;
      const arm = i % Math.max(2, Math.floor(arms));
      const ang = (arm / Math.max(2, Math.floor(arms))) * Math.PI * 2 + r * 1.55 + (Math.random() - 0.5) * 0.55;
      pos[i * 3] = Math.cos(ang) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * (0.28 * (1 - frac * 0.6));
      pos[i * 3 + 2] = Math.sin(ang) * r;
      size[i] = (1.1 + Math.random() * 1.9) * (1.2 - frac * 0.5);
      phase[i] = Math.random();
      const mixC = cA.clone().lerp(cB, frac);
      col[i * 3] = mixC.r; col[i * 3 + 1] = mixC.g; col[i * 3 + 2] = mixC.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
    });
    this.shaderMaterials.push(mat);
    return new THREE.Points(geo, mat);
  }

  _createDustHalo(count, minR, maxR, colorHex, heightSpread = 0.2) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    const rc = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = minR + Math.random() * (maxR - minR);
      pos[i * 3] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = (Math.random() - 0.5) * heightSpread;
      pos[i * 3 + 2] = Math.sin(ang) * rad;
      size[i] = 1.1 + Math.random() * 1.6;
      phase[i] = Math.random();
      col[i * 3] = rc.r * 0.85; col[i * 3 + 1] = rc.g * 0.85; col[i * 3 + 2] = rc.b * 0.85;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
    });
    this.shaderMaterials.push(mat);
    return new THREE.Points(geo, mat);
  }

  _buildDecorativeMoonlets(primary, count) {
    for (let i = 0; i < count; i++) {
      const rad = primary.r * (1.85 + i * 0.58);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.095 + i * 0.025, 16, 14),
        new THREE.MeshStandardMaterial({ color: i === 0 ? '#d8d2c6' : '#b7c7d9', emissive: '#383d52', emissiveIntensity: 0.45, roughness: 0.78 })
      );
      this.levelGroup.add(mesh);
      this.decorMoonlets.push({
        mesh, cx: primary.x, cz: primary.z, rad,
        inclination: i === 0 ? 0.52 : -0.62, speed: 0.48 - i * 0.14, phase: i * 2.4 + 0.7,
      });
    }
  }

  _buildBooster(b, idx) {
    const r = b.r || 0.88;
    const group = new THREE.Group();
    group.position.set(b.x, 0, b.z);
    const outerMat = new THREE.MeshBasicMaterial({ color: '#f5cc86', transparent: true, opacity: 0.74, blending: THREE.AdditiveBlending });
    const outer = new THREE.Mesh(new THREE.TorusGeometry(r * 0.68, 0.036, 14, 48), outerMat);
    outer.rotation.x = Math.PI / 2;
    group.add(outer);
    const innerMat = new THREE.MeshBasicMaterial({ color: '#8ee8e0', transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending });
    const inner = new THREE.Mesh(new THREE.TorusGeometry(r * 0.44, 0.024, 12, 40), innerMat);
    inner.rotation.x = Math.PI / 2;
    group.add(inner);
    const chevWrap = new THREE.Group();
    const chevGeo = new THREE.ConeGeometry(0.085, 0.22, 4);
    chevGeo.rotateX(Math.PI / 2);
    const chevMat = new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending });
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2;
      const c = new THREE.Mesh(chevGeo, chevMat);
      c.position.set(Math.cos(ang) * r * 0.56, 0.02, Math.sin(ang) * r * 0.56);
      c.rotation.y = -ang;
      chevWrap.add(c);
    }
    group.add(chevWrap);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.warmGlowTex, color: '#f5cb82', transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.set(r * 2.6, r * 2.6, 1);
    group.add(halo);
    this.levelGroup.add(group);
    this.boosterVisuals.push({ group, outer, outerMat, inner, innerMat, chevWrap, halo, idx });
  }

  _buildSpacetimeGrid(level) {
    const gridGeo = new THREE.PlaneGeometry(24, 24, 48, 48);
    gridGeo.rotateX(-Math.PI / 2);
    const pos = gridGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      let dip = -0.68;
      for (const b of level.bodies) {
        const d = Math.hypot(vx - b.x, vz - b.z);
        const sign = b.type === 'pulsar' ? 0.55 : -1.0;
        dip += sign * ((b.mass / 38) * 1.12 / (d * 0.65 + 0.9));
      }
      pos.setY(i, Math.max(-3.6, Math.min(0.05, dip)));
    }
    gridGeo.computeVertexNormals();
    this.levelGroup.add(
      new THREE.Mesh(gridGeo, new THREE.MeshBasicMaterial({ color: this.palette.accent, wireframe: true, transparent: true, opacity: 0.044, depthWrite: false }))
    );
    for (const b of level.bodies) {
      if (b.type === 'pulsar') continue;
      [b.r * 2.6, b.r * 4.6, b.r * 6.5].forEach((rad, idx) => {
        const rGeo = new THREE.RingGeometry(rad - 0.013, rad + 0.013, 96);
        rGeo.rotateX(-Math.PI / 2);
        const rMesh = new THREE.Mesh(
          rGeo,
          new THREE.MeshBasicMaterial({ color: this.palette.accent, transparent: true, opacity: 0.088 - idx * 0.02, side: THREE.DoubleSide, depthWrite: false })
        );
        rMesh.position.set(b.x, -0.06, b.z);
        this.levelGroup.add(rMesh);
      });
    }
  }

  _buildBlackHole(b, withJets = true) {
    const group = new THREE.Group();
    group.position.set(b.x, 0, b.z);
    group.add(new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.94, 48, 36), new THREE.MeshBasicMaterial({ color: '#020206' })));
    const photonRing = new THREE.Mesh(
      new THREE.TorusGeometry(b.r * 0.99, 0.028, 16, 72),
      new THREE.MeshBasicMaterial({ color: this.palette.sunCore, transparent: true, opacity: 0.84, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    photonRing.rotation.x = Math.PI * 0.16;
    group.add(photonRing);
    const diskMat = new THREE.ShaderMaterial({
      vertexShader: ACCRETION_VERT, fragmentShader: ACCRETION_FRAG,
      transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uColorA: { value: new THREE.Color(this.palette.sunCore) }, uColorB: { value: new THREE.Color(this.palette.sunMid) } },
    });
    this.shaderMaterials.push(diskMat);
    const disk = new THREE.Mesh(new THREE.PlaneGeometry(b.r * 5.8, b.r * 5.8), diskMat);
    disk.rotation.x = -Math.PI * 0.42;
    disk.rotation.z = 0.22;
    group.add(disk);
    if (withJets) {
      const jetMat = new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
        transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
        uniforms: { uTime: { value: 0 }, uColorA: { value: new THREE.Color(this.palette.sunCore) }, uColorB: { value: new THREE.Color(this.palette.gateLit) } },
      });
      this.shaderMaterials.push(jetMat);
      const jetWrap = new THREE.Group();
      jetWrap.rotation.z = 0.22;
      for (const side of [1, -1]) {
        const jGeo = new THREE.ConeGeometry(b.r * 0.36, b.r * 4.4, 20, 1, true);
        jGeo.translate(0, b.r * 2.2, 0);
        const jet = new THREE.Mesh(jGeo, jetMat);
        if (side < 0) jet.rotation.x = Math.PI;
        jetWrap.add(jet);
      }
      group.add(jetWrap);
    }
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.warmGlowTex, color: this.palette.sunMid, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.set(b.r * 5.4, b.r * 5.4, 1);
    group.add(halo);
    group.add(new THREE.PointLight(this.palette.sunMid, 1.7, 16, 1.6));
    this.levelGroup.add(group);
  }

  _buildPulsar(b) {
    const group = new THREE.Group();
    group.position.set(b.x, 0, b.z);
    const pulsarMat = new THREE.ShaderMaterial({
      vertexShader: SUN_VERT, fragmentShader: SUN_FRAG,
      uniforms: { uTime: { value: 0 }, uCore: { value: new THREE.Color('#ebf7ff') }, uMid: { value: new THREE.Color('#5daee8') }, uIsPulsar: { value: 1.0 } },
    });
    this.shaderMaterials.push(pulsarMat);
    group.add(new THREE.Mesh(new THREE.SphereGeometry(b.r, 36, 28), pulsarMat));
    const spike = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.jwstSpikeTex, color: '#9ad6ff', transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    spike.scale.set(b.r * 5.2, b.r * 5.2, 1);
    group.add(spike);
    const jetGeo = new THREE.ConeGeometry(b.r * 0.24, b.r * 2.2, 16, 1, true);
    const jetMat = new THREE.MeshBasicMaterial({ color: '#9ad6ff', transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const jetTop = new THREE.Mesh(jetGeo, jetMat); jetTop.position.y = b.r * 1.1; jetTop.rotation.x = Math.PI;
    const jetBot = new THREE.Mesh(jetGeo, jetMat); jetBot.position.y = -b.r * 1.1;
    const jetWrap = new THREE.Group(); jetWrap.rotation.z = 0.42; jetWrap.add(jetTop, jetBot);
    group.add(jetWrap);
    const ringGeo = new THREE.RingGeometry(b.r * 0.96, b.r * 1.06, 48);
    ringGeo.rotateX(-Math.PI / 2);
    for (let k = 0; k < 2; k++) {
      const rMat = new THREE.MeshBasicMaterial({ color: '#82d0ff', transparent: true, opacity: 0.4, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const rMesh = new THREE.Mesh(ringGeo, rMat);
      rMesh.position.y = 0.02;
      group.add(rMesh);
      this.pulsarRings.push({ mesh: rMesh, mat: rMat, phase: k * 0.5, jetWrap });
    }
    group.add(new THREE.PointLight('#6ab8f0', 1.4, 12, 1.8));
    this.levelGroup.add(group);
  }

  _buildObstacle(o) {
    const geo = new THREE.IcosahedronGeometry(o.r, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const bump = 1.0 + 0.12 * Math.sin(vx * 5.2 + vy * 3.7) * Math.cos(vz * 4.8);
      pos.setXYZ(i, vx * bump, vy * bump, vz * bump);
    }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#25283a', emissive: '#171928', emissiveIntensity: 0.65, roughness: 0.88, metalness: 0.2, flatShading: true }));
    rock.position.set(o.x, 0, o.z);
    this.levelGroup.add(rock);
    this.obstacleMeshes.push(rock);
    const ringGeo = new THREE.RingGeometry(o.r * 1.06, o.r * 1.16, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#d48d72', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }));
    ring.position.set(o.x, -0.02, o.z);
    this.levelGroup.add(ring);
  }

  _buildPortalPair(p) {
    const r = p.r || 0.78;
    const makeEndpoint = (x, z, colorA, colorB) => {
      const g = new THREE.Group(); g.position.set(x, 0, z);
      const discMat = new THREE.ShaderMaterial({
        vertexShader: ACCRETION_VERT, fragmentShader: WORMHOLE_FRAG,
        transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
        uniforms: { uTime: { value: 0 }, uColorA: { value: new THREE.Color(colorA) }, uColorB: { value: new THREE.Color(colorB) } },
      });
      this.shaderMaterials.push(discMat);
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.1, r * 2.1), discMat);
      disc.rotation.x = -Math.PI / 2; g.add(disc);
      const outer = new THREE.Mesh(new THREE.TorusGeometry(r * 0.88, 0.032, 12, 48), new THREE.MeshBasicMaterial({ color: colorB, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending }));
      outer.rotation.x = Math.PI / 2; g.add(outer);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(r * 0.62, 0.02, 12, 40), new THREE.MeshBasicMaterial({ color: '#f2d8ff', transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending }));
      inner.rotation.x = Math.PI * 0.35; g.add(inner);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.violetGlowTex, color: colorB, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.scale.set(r * 3.4, r * 3.4, 1); g.add(halo);
      this.levelGroup.add(g);
      return { g, outer, inner };
    };
    const a = makeEndpoint(p.ax, p.az, '#6b3fa0', '#c89ef8');
    const b = makeEndpoint(p.bx, p.bz, '#6b3fa0', '#f0cf9e');
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(p.ax, -0.05, p.az), new THREE.Vector3((p.ax + p.bx) * 0.5, -2.2, (p.az + p.bz) * 0.5), new THREE.Vector3(p.bx, -0.05, p.bz));
    const tether = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(36)), new THREE.LineBasicMaterial({ color: '#b894eb', transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.levelGroup.add(tether);
    this.portalPairs.push({ a, b, tether });
  }

  _buildGate(g, idx, ordered = false) {
    const group = new THREE.Group(); group.position.set(g.x, 0, g.z);
    const ringMat = new THREE.MeshStandardMaterial({ color: '#c9bcab', emissive: '#7d7263', emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.45 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(g.r * 0.48, 0.038, 16, 48), ringMat);
    ring.rotation.x = Math.PI / 2; group.add(ring);
    const outerMat = new THREE.MeshBasicMaterial({ color: this.palette.accent, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false });
    const outer = new THREE.Mesh(new THREE.TorusGeometry(g.r * 0.66, 0.012, 12, 48), outerMat);
    outer.rotation.x = Math.PI / 2; group.add(outer);
    const gemMat = new THREE.MeshStandardMaterial({ color: '#e8dccb', emissive: '#8f8272', emissiveIntensity: 0.65, roughness: 0.2, metalness: 0.2 });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.145, 0), gemMat); group.add(gem);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.moonGlowTex, color: this.palette.accent, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(g.r * 1.9, g.r * 1.9, 1); group.add(halo);
    const pipMats = [];
    if (ordered) {
      const count = idx + 1; const pipGeo = new THREE.SphereGeometry(0.052, 10, 10); const spacing = 0.17; const startX = -((count - 1) * spacing) * 0.5;
      for (let p = 0; p < count; p++) {
        const pm = new THREE.MeshBasicMaterial({ color: '#f5dfb8', transparent: true, opacity: 0.85 });
        const pip = new THREE.Mesh(pipGeo, pm); pip.position.set(startX + p * spacing, 0.34, -g.r * 0.54);
        group.add(pip); pipMats.push(pm);
      }
    }
    this.levelGroup.add(group);
    this.gateVisuals.push({ group, ring, ringMat, outer, outerMat, gem, gemMat, halo, pipMats, idx, lit: false });
  }

  _buildLaunchNode(launch) {
    const group = new THREE.Group(); group.position.set(launch.x, 0, launch.z);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 12, 48), new THREE.MeshBasicMaterial({ color: '#f5e2c2', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending }));
    innerRing.rotation.x = Math.PI / 2; group.add(innerRing);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.011, 12, 48), new THREE.MeshBasicMaterial({ color: this.palette.accent, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending }));
    outerRing.rotation.x = Math.PI / 2; group.add(outerRing);
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 16), new THREE.MeshBasicMaterial({ color: '#fff7e6', transparent: true, opacity: 0.9 }));
    group.add(pearl);
    this.levelGroup.add(group);
    this.launchGroup = { group, innerRing, outerRing, pearl };
  }

  screenToPlane(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const out = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, out)) return { x: out.x, z: out.z };
    return null;
  }

  setAimPreview(pts, pullPt, lockedAll = false, crashed = false) {
    if (!pts || pts.length < 2 || !this.level) { this.clearAim(); return; }
    const col = lockedAll ? new THREE.Color(this.palette.gateLit) : crashed ? new THREE.Color('#d98476') : new THREE.Color('#f2dec0');
    let segIdx = 0; const maxSegs = Math.floor(this.previewPositions.length / 6);
    for (let i = 0; i < pts.length - 1 && segIdx < maxSegs; i++) {
      const a = pts[i], b = pts[i + 1]; if (b.jump) continue;
      const fade = Math.pow(1.0 - i / pts.length, 0.72) * (lockedAll ? 0.95 : 0.78);
      const base = segIdx * 6;
      this.previewPositions[base] = a.x; this.previewPositions[base + 1] = 0.05; this.previewPositions[base + 2] = a.z;
      this.previewPositions[base + 3] = b.x; this.previewPositions[base + 4] = 0.05; this.previewPositions[base + 5] = b.z;
      this.previewColors[base] = col.r * fade; this.previewColors[base + 1] = col.g * fade; this.previewColors[base + 2] = col.b * fade;
      this.previewColors[base + 3] = col.r * fade; this.previewColors[base + 4] = col.g * fade; this.previewColors[base + 5] = col.b * fade;
      segIdx++;
    }
    this.previewGeo.setDrawRange(0, segIdx * 2);
    this.previewGeo.attributes.position.needsUpdate = true;
    this.previewGeo.attributes.color.needsUpdate = true;
    this.previewLine.visible = segIdx > 0;
    if (pullPt) {
      const bp = this.bowLine.geometry.attributes.position.array;
      bp[0] = this.level.launch.x; bp[1] = 0.06; bp[2] = this.level.launch.z;
      bp[3] = pullPt.x; bp[4] = 0.06; bp[5] = pullPt.z;
      this.bowLine.geometry.attributes.position.needsUpdate = true;
      this.bowLine.material.color.copy(col); this.bowLine.visible = true;
      this.pullBead.position.set(pullPt.x, 0.08, pullPt.z); this.pullBead.material.color.copy(col); this.pullBead.visible = true;
    }
  }

  clearAim() { this.previewLine.visible = false; this.bowLine.visible = false; this.pullBead.visible = false; }

  setHintPreview(pts) {
    if (!pts || pts.length < 2) { this.clearHint(); return; }
    this.hintPts = pts; let segIdx = 0; const maxSegs = Math.floor(this.hintPositions.length / 6);
    for (let i = 0; i < pts.length - 1 && segIdx < maxSegs; i += 2) {
      const a = pts[i], b = pts[i + 1]; if (b.jump) continue;
      const base = segIdx * 6;
      this.hintPositions[base] = a.x; this.hintPositions[base + 1] = 0.04; this.hintPositions[base + 2] = a.z;
      this.hintPositions[base + 3] = b.x; this.hintPositions[base + 4] = 0.04; this.hintPositions[base + 5] = b.z;
      segIdx++;
    }
    this.hintGeo.setDrawRange(0, segIdx * 2);
    this.hintGeo.attributes.position.needsUpdate = true;
    this.hintLine.visible = segIdx > 0; this.hintGhost.visible = segIdx > 0;
  }

  clearHint() { this.hintPts = null; this.hintLine.visible = false; this.hintGhost.visible = false; }

  syncPhysics(physics, dt) {
    this.time += dt;
    const t = this.time;

    let warpZoom = 1.0;
    if (this.warpProgress > 0) {
      this.warpProgress = Math.max(0, this.warpProgress - dt * 1.48);
      const ease = this.warpProgress * this.warpProgress * (3 - 2 * this.warpProgress);
      warpZoom = 1.0 + ease * 0.28;
      this.starField.position.z = ease * 7.5;
    } else {
      this.starField.position.z = 0;
    }

    this.camera.position.x = this.camTarget.x + (this.baseCamPos.x - this.camTarget.x) * warpZoom + Math.sin(t * 0.18) * 0.32;
    this.camera.position.y = this.camTarget.y + (this.baseCamPos.y - this.camTarget.y) * warpZoom + Math.cos(t * 0.14) * 0.18;
    this.camera.position.z = this.camTarget.z + (this.baseCamPos.z - this.camTarget.z) * warpZoom;
    this.camera.lookAt(this.camTarget);

    this.nebulaMat.uniforms.uTime.value = t;
    this.starMat.uniforms.uTime.value = t;
    this.pMat.uniforms.uTime.value = t;
    this.starField.rotation.y = t * 0.004;
    this.jwstStars.rotation.y = t * 0.0025;
    for (const mat of this.shaderMaterials) mat.uniforms.uTime.value = t;

    for (const ps of this.planetSpinners) ps.mesh.rotation.y += dt * ps.speed;
    for (const ex of this.exoticSpinners) { ex.obj.rotation.x += dt * ex.rx; ex.obj.rotation.y += dt * ex.ry; ex.obj.rotation.z += dt * ex.rz; }
    for (const pa of this.pulseAnimators) pa.obj.scale.setScalar(pa.base + Math.sin(t * pa.speed) * pa.amp);
    for (const rd of this.ringDustGroups) rd.rotation.y += dt * 0.14;

    for (const dm of this.decorMoonlets) {
      const a = t * dm.speed + dm.phase;
      dm.mesh.position.set(dm.cx + Math.cos(a) * dm.rad, Math.sin(a) * dm.rad * Math.sin(dm.inclination), dm.cz + Math.sin(a) * dm.rad * Math.cos(dm.inclination));
    }

    for (let i = 0; i < this.boosterVisuals.length && i < physics.boosters.length; i++) {
      const bv = this.boosterVisuals[i], pb = physics.boosters[i];
      bv.chevWrap.rotation.y = t * (2.4 + pb.pulse * 4.0);
      const sc = 1.0 + Math.sin(t * 2.8 + i) * 0.05 + pb.pulse * 0.34;
      bv.outer.scale.set(sc, sc, 1); bv.inner.scale.set(1.0 + pb.pulse * 0.4, 1.0 + pb.pulse * 0.4, 1);
      bv.halo.material.opacity = 0.28 + pb.pulse * 0.45;
    }

    for (const pr of this.pulsarRings) {
      const cyc = (t * 0.52 + pr.phase) % 1.0;
      const sc = 1.0 + cyc * 1.95;
      pr.mesh.scale.set(sc, 1, sc); pr.mat.opacity = (1.0 - cyc) * (1.0 - cyc) * 0.42; pr.jetWrap.rotation.y = t * 0.85;
    }

    for (let i = 0; i < this.obstacleMeshes.length; i++) {
      const m = this.obstacleMeshes[i]; m.rotation.x += dt * (0.22 + i * 0.06); m.rotation.y += dt * (0.31 - i * 0.04);
    }

    for (const pair of this.portalPairs) {
      pair.a.outer.rotation.z = t * 0.55; pair.a.inner.rotation.y = -t * 1.1;
      pair.b.outer.rotation.z = -t * 0.55; pair.b.inner.rotation.y = t * 1.1;
    }

    if (this.launchGroup) {
      const pulse = 1.0 + Math.sin(t * 2.2) * 0.08;
      this.launchGroup.innerRing.scale.set(pulse, pulse, 1);
      this.launchGroup.outerRing.rotation.z = t * 0.35;
      this.launchGroup.pearl.scale.setScalar(0.92 + Math.sin(t * 3.1) * 0.14);
    }

    if (this.hintPts && this.hintPts.length > 4 && this.hintGhost.visible) {
      const hp = this.hintPts[Math.floor((t * 48) % this.hintPts.length)];
      this.hintGhost.position.set(hp.x, 0.08, hp.z);
    }

    const litColor = new THREE.Color(this.palette.gateLit);
    const dimColor = new THREE.Color('#8e8274');
    const nextSeqIdx = physics.nextRequiredGateIdx();
    for (let i = 0; i < this.gateVisuals.length && i < physics.gates.length; i++) {
      const gv = this.gateVisuals[i], pg = physics.gates[i];
      const isNextSeq = nextSeqIdx === i && !pg.lit;
      gv.gem.position.y = Math.sin(t * 1.6 + i * 1.3) * 0.06;
      gv.gem.rotation.y = t * (pg.lit ? 1.6 : isNextSeq ? 1.3 : 0.65);
      gv.outer.rotation.z = t * (pg.lit ? 0.8 : 0.25);
      const scaleBoost = 1.0 + pg.pulse * 0.28 + (isNextSeq ? 0.10 * Math.sin(t * 4.2) : 0);
      gv.ring.scale.set(scaleBoost, scaleBoost, 1);

      if (pg.lit) {
        gv.ringMat.color.lerp(litColor, Math.min(1, dt * 8)); gv.ringMat.emissive.lerp(litColor, Math.min(1, dt * 8)); gv.ringMat.emissiveIntensity = 0.9 + pg.pulse;
        gv.gemMat.color.lerp(new THREE.Color('#f4fffd'), Math.min(1, dt * 8)); gv.gemMat.emissive.lerp(litColor, Math.min(1, dt * 8)); gv.gemMat.emissiveIntensity = 1.05 + pg.pulse * 1.2;
        gv.outerMat.color.copy(litColor); gv.outerMat.opacity = 0.44 + pg.pulse * 0.36;
        gv.halo.material.color.copy(litColor); gv.halo.material.opacity = 0.36 + pg.pulse * 0.28;
        for (const pm of gv.pipMats) { pm.color.copy(litColor); pm.opacity = 0.95; }
      } else if (isNextSeq) {
        const seqCol = new THREE.Color('#f7dfad');
        gv.ringMat.color.lerp(seqCol, Math.min(1, dt * 6)); gv.ringMat.emissive.lerp(seqCol, Math.min(1, dt * 6)); gv.ringMat.emissiveIntensity = 0.72 + Math.sin(t * 4.2) * 0.22;
        gv.gemMat.emissive.lerp(seqCol, Math.min(1, dt * 6)); gv.gemMat.emissiveIntensity = 0.85;
        gv.outerMat.color.copy(seqCol); gv.outerMat.opacity = 0.38 + Math.sin(t * 4.2) * 0.14;
        gv.halo.material.color.copy(seqCol); gv.halo.material.opacity = 0.28;
        for (const pm of gv.pipMats) { pm.color.copy(seqCol); pm.opacity = 0.95; }
      } else {
        gv.ringMat.color.lerp(new THREE.Color('#c2b5a3'), Math.min(1, dt * 5)); gv.ringMat.emissive.lerp(dimColor, Math.min(1, dt * 5)); gv.ringMat.emissiveIntensity = 0.45;
        gv.gemMat.emissive.lerp(dimColor, Math.min(1, dt * 5)); gv.gemMat.emissiveIntensity = 0.55;
        gv.outerMat.opacity = 0.2; gv.halo.material.opacity = 0.14;
        for (const pm of gv.pipMats) { pm.color.set('#b8aa98'); pm.opacity = 0.45; }
      }
    }

    const trailColHead = new THREE.Color('#fff4dd');
    const trailColTail = new THREE.Color(this.palette.accent);
    for (let i = 0; i < this.moonSlots.length; i++) {
      const slot = this.moonSlots[i], m = physics.moons[i];
      if (!m || !m.alive) { slot.mesh.visible = false; slot.trail.visible = false; continue; }
      slot.mesh.visible = true; slot.mesh.position.set(m.x, 0.04, m.z);
      const n = Math.min(m.trail.length, slot.maxTrail);
      if (n >= 2) {
        const start = m.trail.length - n;
        for (let k = 0; k < n; k++) {
          const pt = m.trail[start + k], frac = k / (n - 1), intensity = Math.pow(frac, 1.85);
          slot.tPos[k * 3] = pt.x; slot.tPos[k * 3 + 1] = 0.03; slot.tPos[k * 3 + 2] = pt.z;
          slot.tCol[k * 3] = THREE.MathUtils.lerp(trailColTail.r, trailColHead.r, frac) * intensity;
          slot.tCol[k * 3 + 1] = THREE.MathUtils.lerp(trailColTail.g, trailColHead.g, frac) * intensity;
          slot.tCol[k * 3 + 2] = THREE.MathUtils.lerp(trailColTail.b, trailColHead.b, frac) * intensity;
        }
        slot.tGeo.setDrawRange(0, n); slot.tGeo.attributes.position.needsUpdate = true; slot.tGeo.attributes.color.needsUpdate = true;
        slot.trail.visible = true;
      } else slot.trail.visible = false;
    }

    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.age += dt; const u = sw.age / sw.life;
      if (u >= 1) { sw.active = false; sw.mesh.visible = false; }
      else { const sc = 0.45 + Math.pow(u, 0.65) * sw.maxScale; sw.mesh.scale.set(sc, 1, sc); sw.mat.opacity = Math.pow(1 - u, 1.6) * 0.68; }
    }

    const pPos = this.pGeo.attributes.position.array, pSize = this.pGeo.attributes.aSize.array, pCol = this.pGeo.attributes.aColor.array;
    let pDirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]; if (!p.active) continue;
      pDirty = true; p.age += dt; const u = p.age / p.life;
      if (u >= 1) { p.active = false; pSize[i] = 0; pPos[i * 3 + 1] = -99; }
      else {
        p.vx *= 1 - dt * 1.4; p.vy *= 1 - dt * 1.4; p.vz *= 1 - dt * 1.4;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const fade = Math.pow(1 - u, 1.35);
        pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;
        pSize[i] = p.baseSize * fade;
        pCol[i * 3] = p.color.r * fade; pCol[i * 3 + 1] = p.color.g * fade; pCol[i * 3 + 2] = p.color.b * fade;
      }
    }
    if (pDirty) { this.pGeo.attributes.position.needsUpdate = true; this.pGeo.attributes.aSize.needsUpdate = true; this.pGeo.attributes.aColor.needsUpdate = true; }

    for (const ss of this.shootingStars) {
      if (!ss.active) {
        ss.timer -= dt;
        if (ss.timer <= 0) {
          ss.active = true; ss.age = 0; ss.life = 0.75 + Math.random() * 0.45;
          const ang = Math.random() * Math.PI * 2;
          ss.start.set(Math.cos(ang) * 16, -10 - Math.random() * 8, Math.sin(ang) * 14);
          const dir = ang + Math.PI * (0.65 + Math.random() * 0.55);
          ss.vel.set(Math.cos(dir) * 22, (Math.random() - 0.5) * 3, Math.sin(dir) * 22);
        }
      } else {
        ss.age += dt; const u = ss.age / ss.life;
        if (u >= 1) { ss.active = false; ss.mat.opacity = 0; ss.timer = 6.0 + Math.random() * 9.0; }
        else {
          const tailAge = Math.max(0, ss.age - 0.16);
          const arr = ss.line.geometry.attributes.position.array;
          arr[0] = ss.start.x + ss.vel.x * tailAge; arr[1] = ss.start.y + ss.vel.y * tailAge; arr[2] = ss.start.z + ss.vel.z * tailAge;
          arr[3] = ss.start.x + ss.vel.x * ss.age; arr[4] = ss.start.y + ss.vel.y * ss.age; arr[5] = ss.start.z + ss.vel.z * ss.age;
          ss.line.geometry.attributes.position.needsUpdate = true;
          ss.mat.opacity = Math.sin(u * Math.PI) * 0.52;
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this._fitCameraToBounds();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.starMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    this.pMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
  }
}
