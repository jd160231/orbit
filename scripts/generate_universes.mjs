// Generates src/levels/constellations.js with 4 Universes × 18 Planets = 72 handcrafted,
// dual-verified deep-space planetary constellations (every single level 3-star solvable!).
import fs from 'node:fs';
import path from 'node:path';
import { OrbitPhysics } from '../src/game/physics.js';

const UNIVERSES = [
  {
    id: 'solar-cradle',
    num: 'I',
    name: 'Solar Cradle',
    subtitle: 'Sunlit Worlds & Pure Gravity',
    accent: '#f0cfa0',
    glow: 'rgba(240, 207, 160, 0.22)',
  },
  {
    id: 'sapphire-expanse',
    num: 'II',
    name: 'Sapphire Expanse',
    subtitle: 'Pulsars & Comet Boost Rings',
    accent: '#8cd6f0',
    glow: 'rgba(140, 214, 240, 0.22)',
  },
  {
    id: 'violet-rift',
    num: 'III',
    name: 'Violet Rift',
    subtitle: 'Wormholes & Harmonic Sequences',
    accent: '#cfaef7',
    glow: 'rgba(207, 174, 247, 0.22)',
  },
  {
    id: 'event-horizon',
    num: 'IV',
    name: 'Event Horizon',
    subtitle: 'Singularities & Deep Symphonies',
    accent: '#f5c782',
    glow: 'rgba(245, 199, 130, 0.22)',
  },
];

const PALETTES = {
  terra_dawn: {
    spaceA: '#040814', spaceB: '#10203a', nebula1: '#284c70', nebula2: '#6b483b',
    sunCore: '#fff3d6', sunMid: '#e8aa63', accent: '#f0cfa0', gateLit: '#9ce6d8',
    sunPos: [-22, 7, -28], scale: 'd_lydian',
  },
  saturn_dusk: {
    spaceA: '#070612', spaceB: '#1b1429', nebula1: '#5c3c52', nebula2: '#78553d',
    sunCore: '#ffefd4', sunMid: '#e5a467', accent: '#f2d4a7', gateLit: '#a3e2dc',
    sunPos: [24, 9, -25], scale: 'f_maj9',
  },
  mars_ember: {
    spaceA: '#09060d', spaceB: '#1f131c', nebula1: '#6e342d', nebula2: '#3d2b4f',
    sunCore: '#ffe9cf', sunMid: '#e0895c', accent: '#f0baa0', gateLit: '#9adce8',
    sunPos: [-25, 6, -18], scale: 'a_dorian',
  },
  europa_frost: {
    spaceA: '#040a14', spaceB: '#0d2236', nebula1: '#1e526e', nebula2: '#2e3e6b',
    sunCore: '#eef7ff', sunMid: '#8ec4e8', accent: '#b8e0f5', gateLit: '#f2d59b',
    sunPos: [20, 10, -29], scale: 'eb_lydian',
  },
  jupiter_ochre: {
    spaceA: '#08060f', spaceB: '#1c1524', nebula1: '#694635', nebula2: '#3c3461',
    sunCore: '#fff0d6', sunMid: '#e39e5d', accent: '#f0caa0', gateLit: '#9ae0d2',
    sunPos: [-18, 11, -30], scale: 'c_maj9',
  },
  rose_nebula: {
    spaceA: '#070612', spaceB: '#1c122b', nebula1: '#6b3354', nebula2: '#3f3d73',
    sunCore: '#ffe8d8', sunMid: '#e38878', accent: '#f2c1aa', gateLit: '#9ed9e8',
    sunPos: [26, 8, -22], scale: 'f_maj9',
  },
  emerald_aurora: {
    spaceA: '#040b11', spaceB: '#0c2329', nebula1: '#1f5e59', nebula2: '#2c3863',
    sunCore: '#eafff5', sunMid: '#7bc9b4', accent: '#b2e8d6', gateLit: '#f5d49a',
    sunPos: [-24, 9, -24], scale: 'd_lydian',
  },
  volcanic_ash: {
    spaceA: '#09050b', spaceB: '#1c1018', nebula1: '#662b26', nebula2: '#4a2b3d',
    sunCore: '#ffe2c2', sunMid: '#de784b', accent: '#f0b28e', gateLit: '#96e0de',
    sunPos: [22, 6, -26], scale: 'a_dorian',
  },
  dune_gold: {
    spaceA: '#080710', spaceB: '#1c1724', nebula1: '#6e5233', nebula2: '#383d63',
    sunCore: '#fff4d6', sunMid: '#e8b366', accent: '#f5d9a4', gateLit: '#9ce2e0',
    sunPos: [-26, 8, -20], scale: 'c_maj9',
  },
  sapphire_deep: {
    spaceA: '#040914', spaceB: '#0f1f36', nebula1: '#234a66', nebula2: '#383063',
    sunCore: '#e8f4ff', sunMid: '#7cb8e8', accent: '#a3d9e8', gateLit: '#f2d39b',
    sunPos: [25, 11, -24], scale: 'a_dorian',
  },
  amethyst_ring: {
    spaceA: '#060514', spaceB: '#1a1233', nebula1: '#55347d', nebula2: '#2d526b',
    sunCore: '#f2e8ff', sunMid: '#b58be8', accent: '#d6bcf7', gateLit: '#f2cf94',
    sunPos: [-21, 9, -27], scale: 'eb_lydian',
  },
  violet_rift: {
    spaceA: '#060514', spaceB: '#191130', nebula1: '#4f3275', nebula2: '#285269',
    sunCore: '#f0e6ff', sunMid: '#ab82e3', accent: '#d4b8f5', gateLit: '#f2cf94',
    sunPos: [23, 7, -27], scale: 'eb_lydian',
  },
  teal_abyss: {
    spaceA: '#030a12', spaceB: '#0c2130', nebula1: '#1c5969', nebula2: '#3c2e5e',
    sunCore: '#e6faff', sunMid: '#6fc3d9', accent: '#a8e2f0', gateLit: '#f5d396',
    sunPos: [-23, 10, -25], scale: 'd_lydian',
  },
  crimson_eclipse: {
    spaceA: '#08040c', spaceB: '#1d0f1e', nebula1: '#69293f', nebula2: '#2d2d59',
    sunCore: '#ffe6dc', sunMid: '#d97268', accent: '#f0b4a8', gateLit: '#9ce6d8',
    sunPos: [20, 8, -28], scale: 'f_maj9',
  },
  solstice_black: {
    spaceA: '#04040c', spaceB: '#141022', nebula1: '#59373a', nebula2: '#263459',
    sunCore: '#fff0d4', sunMid: '#e3a55b', accent: '#f5d293', gateLit: '#9ce8dc',
    sunPos: [-25, 8, -26], scale: 'c_maj9',
  },
  cobalt_veil: {
    spaceA: '#040714', spaceB: '#0e1938', nebula1: '#25427a', nebula2: '#4f326b',
    sunCore: '#eaf2ff', sunMid: '#86b0f0', accent: '#b8d2f8', gateLit: '#f5d49a',
    sunPos: [21, 9, -23], scale: 'a_dorian',
  },
};

// ── 72 Handcrafted Blueprints across 4 Distinct Universes ──
const BLUEPRINTS = [
  // ═══════════════════════════════════════════════════════════════
  // UNIVERSE I — SOLAR CRADLE (1–18, FIRST 8 FREE FOREVER!)
  // ═══════════════════════════════════════════════════════════════
  {
    name: 'Dawn Over Terra', universe: 'solar-cradle', palette: 'terra_dawn',
    whisper: 'Pull back gently and release to send a moon around Terra',
    launch: { x: 0, z: 4.5 }, gateCount: 3, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'terra', x: 0, z: 0, mass: 36, r: 1.04, tilt: 0.36, spin: 0.14 }],
    fixed: { vx: 2.83, vz: 0, gates: [{ x: 4.5, z: 0 }, { x: 0, z: -4.5 }, { x: -4.5, z: 0 }] },
  },
  {
    name: 'Rings of Cronus', universe: 'solar-cradle', palette: 'saturn_dusk',
    whisper: 'A softer pull weaves a graceful ellipse around a ringed giant',
    launch: { x: 0, z: 5.4 }, gateCount: 3, moonlets: 2,
    bodies: [{ type: 'planet', planetStyle: 'saturn', rings: true, x: 0, z: 0, mass: 34, r: 0.96, tilt: 0.44, spin: 0.11 }],
    fixed: { vx: 2.15, vz: 0, gates: [{ x: 4.0, z: 0.8 }, { x: 0, z: -2.8 }, { x: -4.0, z: 0.8 }] },
  },
  {
    name: 'Crimson Canyon', universe: 'solar-cradle', palette: 'mars_ember',
    launch: { x: 0, z: 5.2 }, gateCount: 4, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'mars', x: 0, z: 0, mass: 42, r: 0.98, tilt: 0.28, spin: 0.16 }],
    fixed: { vx: 2.84, vz: 0, gates: [{ x: 5.2, z: 0 }, { x: 0, z: -5.2 }, { x: -5.2, z: 0 }, { x: 0, z: 5.2 }] },
  },
  {
    name: 'Europa Apogee', universe: 'solar-cradle', palette: 'europa_frost',
    launch: { x: 0, z: 3.1 }, gateCount: 3, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'europa', x: 0, z: 0, mass: 34, r: 0.92, tilt: 0.22, spin: 0.13 }],
    fixed: { vx: 3.82, vz: 0, gates: [{ x: 4.2, z: -1.1 }, { x: 0, z: -6.3 }, { x: -4.2, z: -1.1 }] },
  },
  {
    name: 'Sun & Storm Giant', universe: 'solar-cradle', palette: 'jupiter_ochre',
    whisper: 'A warm sun and a banded giant weave a wider tide',
    launch: { x: 0, z: 5.6 }, gateCount: 3, moonlets: 2,
    bodies: [
      { type: 'sun', x: -1.8, z: 0, mass: 20, r: 0.78 },
      { type: 'planet', planetStyle: 'jupiter', x: 1.8, z: 0, mass: 20, r: 0.86, tilt: 0.18, spin: 0.18 },
    ],
    fixed: { vx: 2.68, vz: 0, gates: [{ x: 6.15, z: 0 }, { x: 0, z: -6.35 }, { x: -6.3, z: 0 }] },
  },
  {
    name: 'Golden Dune', universe: 'solar-cradle', palette: 'dune_gold',
    launch: { x: -4.8, z: 1.2 }, gateCount: 3, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'dune', x: 0, z: 0, mass: 38, r: 0.96, tilt: 0.3, spin: 0.15 }],
    obstacles: [{ x: 2.6, z: -2.2, r: 0.54 }],
  },
  {
    name: 'Emerald Cradle', universe: 'solar-cradle', palette: 'emerald_aurora',
    launch: { x: 0, z: 4.9 }, gateCount: 3, moonlets: 1,
    bodies: [
      { type: 'planet', planetStyle: 'terra', x: -2.0, z: 0, mass: 22, r: 0.8, tilt: 0.34, spin: 0.14 },
      { type: 'planet', planetStyle: 'aurora', x: 2.0, z: 0, mass: 22, r: 0.8, tilt: -0.28, spin: 0.15 },
    ],
  },
  {
    name: 'Rose Solstice', universe: 'solar-cradle', palette: 'rose_nebula',
    launch: { x: 0, z: 5.8 }, gateCount: 4, moonlets: 2,
    bodies: [
      { type: 'planet', planetStyle: 'pearl', rings: true, x: 0, z: -1.8, mass: 22, r: 0.76, tilt: 0.36, spin: 0.12 },
      { type: 'planet', planetStyle: 'mars', x: 0, z: 1.8, mass: 22, r: 0.76, tilt: -0.3, spin: 0.16 },
    ],
  },
  // ── Universe I Paid Worlds (9–18) ──
  {
    name: 'Ember & Dune', universe: 'solar-cradle', palette: 'volcanic_ash',
    launch: { x: 0, z: 5.2 }, gateCount: 3, moonlets: 1,
    bodies: [
      { type: 'planet', planetStyle: 'volcanic', x: -1.3, z: -0.4, mass: 30, r: 0.88, tilt: 0.24, spin: 0.12 },
      { type: 'planet', planetStyle: 'dune', x: 2.4, z: 0.6, mass: 12, r: 0.62, tilt: -0.3, spin: 0.18 },
    ],
  },
  {
    name: 'Obsidian Belt', universe: 'solar-cradle', palette: 'mars_ember',
    launch: { x: 0, z: 5.4 }, gateCount: 3,
    bodies: [{ type: 'planet', planetStyle: 'jupiter', rings: true, x: 0, z: 0, mass: 44, r: 0.94, tilt: 0.38, spin: 0.14 }],
    obstacles: [{ x: -3.1, z: -2.4, r: 0.56 }, { x: 3.1, z: -2.4, r: 0.56 }],
  },
  {
    name: 'Amber Crescent', universe: 'solar-cradle', palette: 'saturn_dusk',
    launch: { x: 4.9, z: 2.0 }, gateCount: 4, moonlets: 2,
    bodies: [{ type: 'planet', planetStyle: 'saturn', rings: true, x: -0.5, z: -0.3, mass: 40, r: 0.95, tilt: -0.4, spin: 0.12 }],
    obstacles: [{ x: -3.2, z: 2.8, r: 0.52 }],
  },
  {
    name: 'Cobalt Perihelion', universe: 'solar-cradle', palette: 'cobalt_veil',
    launch: { x: -4.4, z: -2.2 }, gateCount: 3, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'neptune', x: 0.4, z: 0.2, mass: 39, r: 0.94, tilt: 0.32, spin: 0.15 }],
  },
  {
    name: 'Helios & Terra', universe: 'solar-cradle', palette: 'terra_dawn',
    launch: { x: -4.6, z: 3.1 }, gateCount: 3, moonlets: 1,
    bodies: [
      { type: 'sun', x: -1.5, z: -1.3, mass: 22, r: 0.76 },
      { type: 'planet', planetStyle: 'terra', x: 1.6, z: 1.2, mass: 20, r: 0.78, tilt: 0.3, spin: 0.14 },
    ],
  },
  {
    name: 'Shepherd Stones', universe: 'solar-cradle', palette: 'dune_gold',
    launch: { x: 0, z: 5.3 }, gateCount: 4,
    bodies: [{ type: 'planet', planetStyle: 'pearl', x: 0, z: 0, mass: 43, r: 0.92, tilt: 0.26, spin: 0.14 }],
    obstacles: [{ x: 3.3, z: 2.2, r: 0.54 }, { x: -3.3, z: -2.2, r: 0.54 }],
  },
  {
    name: 'Glacier Twins', universe: 'solar-cradle', palette: 'europa_frost',
    launch: { x: 0, z: 5.5 }, gateCount: 3, moonlets: 2,
    bodies: [
      { type: 'planet', planetStyle: 'europa', rings: true, x: -1.9, z: 0.4, mass: 21, r: 0.75, tilt: 0.4, spin: 0.13 },
      { type: 'planet', planetStyle: 'neptune', x: 1.9, z: -0.4, mass: 21, r: 0.75, tilt: -0.34, spin: 0.15 },
    ],
  },
  {
    name: 'Cinder Ring', universe: 'solar-cradle', palette: 'volcanic_ash',
    launch: { x: 4.7, z: -2.4 }, gateCount: 4,
    bodies: [{ type: 'planet', planetStyle: 'volcanic', rings: true, x: 0, z: 0, mass: 45, r: 0.94, tilt: 0.35, spin: 0.13 }],
    obstacles: [{ x: -2.8, z: -3.1, r: 0.52 }],
  },
  {
    name: 'Triple Crown', universe: 'solar-cradle', palette: 'jupiter_ochre',
    launch: { x: 0, z: 5.9 }, gateCount: 4, moonlets: 1,
    bodies: [
      { type: 'sun', x: 0, z: -1.6, mass: 22, r: 0.74 },
      { type: 'planet', planetStyle: 'mars', x: -1.8, z: 1.2, mass: 13, r: 0.62, tilt: 0.25, spin: 0.16 },
      { type: 'planet', planetStyle: 'dune', x: 1.8, z: 1.2, mass: 13, r: 0.62, tilt: -0.25, spin: 0.17 },
    ],
  },
  {
    name: 'Cradle Finale', universe: 'solar-cradle', palette: 'terra_dawn',
    launch: { x: 0, z: 5.7 }, gateCount: 4, moonlets: 2,
    bodies: [
      { type: 'planet', planetStyle: 'saturn', rings: true, x: -1.6, z: 0, mass: 24, r: 0.80, tilt: 0.42, spin: 0.12 },
      { type: 'sun', x: 1.8, z: 0, mass: 22, r: 0.76 },
    ],
    obstacles: [{ x: 0, z: -3.2, r: 0.50 }],
  },

  // ═══════════════════════════════════════════════════════════════
  // UNIVERSE II — SAPPHIRE EXPANSE (19–36: PULSARS & COMET BOOSTS)
  // ═══════════════════════════════════════════════════════════════
  {
    name: 'Neptune & Pulsar', universe: 'sapphire-expanse', palette: 'sapphire_deep',
    whisper: 'Sapphire pulsars push moons gently outward',
    launch: { x: 0, z: 4.9 }, gateCount: 3, binaryHorizon: true, moonlets: 1,
    bodies: [
      { type: 'planet', planetStyle: 'neptune', rings: true, x: 0, z: 0, mass: 42, r: 0.94, tilt: 0.38, spin: 0.14 },
      { type: 'pulsar', x: 3.6, z: -3.2, mass: 7.5, r: 0.52 },
    ],
  },
  {
    name: 'Comet Accelerator', universe: 'sapphire-expanse', palette: 'teal_abyss',
    whisper: 'Comet boost rings accelerate your moon into wider orbits',
    launch: { x: 0, z: 3.8 }, gateCount: 3, binaryHorizon: true, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'aurora', x: 0, z: 0, mass: 42, r: 0.92, tilt: 0.3, spin: 0.15 }],
    boosters: [{ x: 3.8, z: 0, r: 0.92, mult: 1.24 }],
  },
  {
    name: 'Aurora Shepherds', universe: 'sapphire-expanse', palette: 'emerald_aurora',
    launch: { x: 0, z: 5.1 }, gateCount: 3, binaryHorizon: true,
    bodies: [
      { type: 'planet', planetStyle: 'aurora', x: 0, z: 0, mass: 46, r: 0.95, tilt: 0.32, spin: 0.15 },
      { type: 'pulsar', x: -3.6, z: -3.4, mass: 6.5, r: 0.48 },
      { type: 'pulsar', x: 3.6, z: -3.4, mass: 6.5, r: 0.48 },
    ],
  },
  {
    name: 'Glacier Slingshot', universe: 'sapphire-expanse', palette: 'europa_frost',
    launch: { x: -3.8, z: 0 }, gateCount: 3, binaryHorizon: true, moonlets: 2,
    bodies: [{ type: 'planet', planetStyle: 'europa', rings: true, x: 0, z: 0, mass: 40, r: 0.92, tilt: -0.38, spin: 0.13 }],
    boosters: [{ x: 0, z: -3.9, r: 0.92, mult: 1.22 }],
  },
  {
    name: 'Pelagic Drift', universe: 'sapphire-expanse', palette: 'cobalt_veil',
    launch: { x: -4.8, z: 2.4 }, gateCount: 3, binaryHorizon: true,
    bodies: [
      { type: 'planet', planetStyle: 'terra', x: 0, z: 0, mass: 46, r: 0.94, tilt: 0.34, spin: 0.14 },
      { type: 'pulsar', x: 0, z: 3.2, mass: 6.0, r: 0.48 },
    ],
  },
  {
    name: 'Ice Current', universe: 'sapphire-expanse', palette: 'sapphire_deep',
    launch: { x: 0, z: 4.1 }, gateCount: 4, binaryHorizon: true, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'neptune', x: 0, z: 0, mass: 44, r: 0.92, tilt: 0.28, spin: 0.16 }],
    boosters: [{ x: -4.0, z: 0.2, r: 0.92, mult: 1.20 }],
  },
  {
    name: 'Sapphire Binary', universe: 'sapphire-expanse', palette: 'teal_abyss',
    launch: { x: 0, z: 5.5 }, gateCount: 3, binaryHorizon: true,
    bodies: [
      { type: 'planet', planetStyle: 'neptune', x: -1.8, z: 0, mass: 24, r: 0.76, tilt: 0.32, spin: 0.14 },
      { type: 'planet', planetStyle: 'europa', x: 1.8, z: 0, mass: 24, r: 0.76, tilt: -0.28, spin: 0.15 },
      { type: 'pulsar', x: 0, z: -3.6, mass: 6.0, r: 0.48 },
    ],
  },
  {
    name: 'Mist & Meteor', universe: 'sapphire-expanse', palette: 'emerald_aurora',
    launch: { x: 4.4, z: 1.6 }, gateCount: 3, binaryHorizon: true, moonlets: 1,
    bodies: [
      { type: 'planet', planetStyle: 'pearl', rings: true, x: 0, z: 0, mass: 42, r: 0.92, tilt: 0.4, spin: 0.12 },
      { type: 'pulsar', x: -3.5, z: 2.8, mass: 6.5, r: 0.48 },
    ],
    obstacles: [{ x: 2.5, z: -2.9, r: 0.50 }],
  },
  {
    name: 'Twin Boosts', universe: 'sapphire-expanse', palette: 'cobalt_veil',
    launch: { x: 0, z: 3.7 }, gateCount: 4, binaryHorizon: true,
    bodies: [{ type: 'planet', planetStyle: 'saturn', rings: true, x: 0, z: 0, mass: 48, r: 0.94, tilt: 0.42, spin: 0.12 }],
    boosters: [{ x: 3.6, z: 0, r: 0.9, mult: 1.18 }, { x: -4.4, z: 0, r: 0.9, mult: 1.15 }],
  },
  {
    name: 'Polar Repulsion', universe: 'sapphire-expanse', palette: 'europa_frost',
    launch: { x: 0, z: 5.2 }, gateCount: 4, binaryHorizon: true, moonlets: 2,
    bodies: [
      { type: 'planet', planetStyle: 'europa', x: 0, z: 0, mass: 48, r: 0.94, tilt: 0.2, spin: 0.15 },
      { type: 'pulsar', x: 3.4, z: 2.6, mass: 6.5, r: 0.48 },
      { type: 'pulsar', x: -3.4, z: -2.6, mass: 6.5, r: 0.48 },
    ],
  },
  {
    name: 'Cerulean Sun', universe: 'sapphire-expanse', palette: 'sapphire_deep',
    launch: { x: -4.2, z: 2.6 }, gateCount: 3, binaryHorizon: true,
    bodies: [
      { type: 'sun', x: -1.4, z: -0.6, mass: 23, r: 0.74 },
      { type: 'planet', planetStyle: 'aurora', x: 1.8, z: 0.6, mass: 23, r: 0.80, tilt: 0.34, spin: 0.15 },
      { type: 'pulsar', x: 3.8, z: -3.0, mass: 6.0, r: 0.48 },
    ],
  },
  {
    name: 'Tidal Velocity', universe: 'sapphire-expanse', palette: 'teal_abyss',
    launch: { x: 0, z: 4.0 }, gateCount: 4, binaryHorizon: true, moonlets: 1,
    bodies: [
      { type: 'planet', planetStyle: 'jupiter', x: 0, z: 0, mass: 46, r: 0.94, tilt: 0.24, spin: 0.17 },
      { type: 'pulsar', x: -3.5, z: -3.0, mass: 6.5, r: 0.48 },
    ],
    boosters: [{ x: 3.9, z: -0.4, r: 0.92, mult: 1.22 }],
  },
  {
    name: 'Crystal Reef', universe: 'sapphire-expanse', palette: 'emerald_aurora',
    launch: { x: 4.8, z: -1.8 }, gateCount: 3, binaryHorizon: true,
    bodies: [
      { type: 'planet', planetStyle: 'amethyst', rings: true, x: 0, z: 0, mass: 44, r: 0.92, tilt: 0.44, spin: 0.14 },
      { type: 'pulsar', x: -3.4, z: -3.2, mass: 7.0, r: 0.5 },
    ],
    obstacles: [{ x: 2.6, z: 3.0, r: 0.52 }],
  },
  {
    name: 'Boreal Surge', universe: 'sapphire-expanse', palette: 'cobalt_veil',
    launch: { x: 0, z: 3.9 }, gateCount: 4, binaryHorizon: true, moonlets: 2,
    bodies: [
      { type: 'planet', planetStyle: 'aurora', rings: true, x: 0, z: 0, mass: 45, r: 0.92, tilt: -0.36, spin: 0.14 },
      { type: 'pulsar', x: 3.6, z: 2.8, mass: 6.0, r: 0.48 },
    ],
    boosters: [{ x: -3.8, z: -0.8, r: 0.92, mult: 1.20 }],
  },
  {
    name: 'Neptune Reef', universe: 'sapphire-expanse', palette: 'sapphire_deep',
    launch: { x: -4.9, z: -1.5 }, gateCount: 4, binaryHorizon: true,
    bodies: [
      { type: 'planet', planetStyle: 'neptune', x: -1.5, z: 0.5, mass: 25, r: 0.78, tilt: 0.32, spin: 0.14 },
      { type: 'planet', planetStyle: 'terra', x: 1.7, z: -0.5, mass: 23, r: 0.78, tilt: -0.26, spin: 0.14 },
    ],
    boosters: [{ x: 0, z: -4.4, r: 0.92, mult: 1.18 }],
  },
  {
    name: 'Glacier Compass', universe: 'sapphire-expanse', palette: 'europa_frost',
    launch: { x: 0, z: 5.3 }, gateCount: 4, binaryHorizon: true, moonlets: 1,
    bodies: [
      { type: 'planet', planetStyle: 'europa', rings: true, x: 0, z: 0, mass: 50, r: 0.94, tilt: 0.35, spin: 0.13 },
      { type: 'pulsar', x: 0, z: -3.5, mass: 7.0, r: 0.5 },
    ],
    obstacles: [{ x: 3.4, z: 2.2, r: 0.50 }, { x: -3.4, z: 2.2, r: 0.50 }],
  },
  {
    name: 'Blue Supernova', universe: 'sapphire-expanse', palette: 'teal_abyss',
    launch: { x: 4.0, z: 2.6 }, gateCount: 4, binaryHorizon: true,
    bodies: [
      { type: 'sun', x: 0, z: 0, mass: 48, r: 0.90 },
      { type: 'pulsar', x: -3.8, z: -2.8, mass: 7.5, r: 0.5 },
    ],
    boosters: [{ x: -3.6, z: 2.4, r: 0.92, mult: 1.20 }],
  },
  {
    name: 'Expanse Finale', universe: 'sapphire-expanse', palette: 'cobalt_veil',
    launch: { x: 0, z: 4.5 }, gateCount: 4, binaryHorizon: true, moonlets: 2,
    bodies: [
      { type: 'planet', planetStyle: 'neptune', rings: true, x: -1.6, z: 0, mass: 26, r: 0.78, tilt: 0.38, spin: 0.14 },
      { type: 'planet', planetStyle: 'aurora', x: 1.6, z: 0, mass: 26, r: 0.78, tilt: -0.34, spin: 0.15 },
      { type: 'pulsar', x: 3.8, z: -3.4, mass: 7.0, r: 0.48 },
    ],
    boosters: [{ x: 3.8, z: 1.2, r: 0.96, mult: 1.14 }],
  },

  // ═══════════════════════════════════════════════════════════════
  // UNIVERSE III — VIOLET RIFT (37–54: WORMHOLES & SEQUENCE GATES)
  // ═══════════════════════════════════════════════════════════════
  {
    name: 'Amethyst Bridge', universe: 'violet-rift', palette: 'violet_rift',
    whisper: 'Linked wormholes fold space across a ringed world',
    launch: { x: 0, z: 5.0 }, gateCount: 3, binaryHorizon: true, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'amethyst', rings: true, x: 0, z: 0, mass: 38, r: 0.94, tilt: 0.46, spin: 0.13 }],
    portals: [{ ax: 5.0, az: 0, bx: -5.0, bz: 0, r: 0.80 }],
    fixed: { vx: 2.75, vz: 0, gates: [{ x: 3.6, z: 3.4 }, { x: -3.6, z: -3.4 }, { x: 0, z: -5.0 }] },
  },
  {
    name: 'First Sequence', universe: 'violet-rift', palette: 'amethyst_ring',
    whisper: 'Awaken numbered gates in rising harmonic order',
    launch: { x: 0, z: 4.8 }, gateCount: 3, ordered: true, binaryHorizon: true, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'pearl', rings: true, x: 0, z: 0, mass: 38, r: 0.92, tilt: 0.36, spin: 0.13 }],
  },
  {
    name: 'Obsidian Mirror', universe: 'violet-rift', palette: 'volcanic_ash',
    launch: { x: -4.6, z: 0 }, gateCount: 3, binaryHorizon: true,
    bodies: [{ type: 'planet', planetStyle: 'volcanic', x: 0, z: 0, mass: 36, r: 0.92, tilt: 0.25, spin: 0.16 }],
    portals: [{ ax: 0, az: -4.6, bx: 0, bz: 4.6, r: 0.80 }],
    fixed: { vx: 0, vz: -2.80, gates: [{ x: -3.2, z: -3.2 }, { x: 3.2, z: 3.2 }, { x: 4.6, z: 0 }] },
  },
  {
    name: 'Choir of Three', universe: 'violet-rift', palette: 'rose_nebula',
    launch: { x: 4.6, z: 1.6 }, gateCount: 3, ordered: true, binaryHorizon: true, moonlets: 2,
    bodies: [{ type: 'planet', planetStyle: 'mars', rings: true, x: 0, z: 0, mass: 40, r: 0.92, tilt: 0.32, spin: 0.14 }],
  },
  {
    name: 'Emerald Rift', universe: 'violet-rift', palette: 'emerald_aurora',
    launch: { x: 0, z: 5.2 }, gateCount: 3, binaryHorizon: true,
    bodies: [
      { type: 'planet', planetStyle: 'terra', x: 0, z: 0, mass: 42, r: 0.92, tilt: 0.34, spin: 0.14 },
      { type: 'pulsar', x: -3.2, z: 2.8, mass: 6.0, r: 0.48 },
    ],
    portals: [{ ax: 5.2, az: 0, bx: -5.2, bz: 0, r: 0.82 }],
  },
  {
    name: 'Ordered Cascade', universe: 'violet-rift', palette: 'violet_rift',
    launch: { x: 0, z: 5.0 }, gateCount: 3, ordered: true, binaryHorizon: true, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'amethyst', x: 0, z: 0, mass: 40, r: 0.92, tilt: 0.4, spin: 0.14 }],
    portals: [{ ax: 5.0, az: 0, bx: -5.0, bz: 0, r: 0.82 }],
  },
  {
    name: 'Pearl Threshold', universe: 'violet-rift', palette: 'saturn_dusk',
    launch: { x: 0, z: 5.0 }, gateCount: 3, binaryHorizon: true, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'pearl', rings: true, x: 0, z: 0, mass: 40, r: 0.86, tilt: 0.38, spin: 0.12 }],
    portals: [{ ax: 5.0, az: 0, bx: 0, bz: -5.0, r: 0.80 }],
  },
  {
    name: 'Binary Cadence', universe: 'violet-rift', palette: 'crimson_eclipse',
    launch: { x: 0, z: 5.6 }, gateCount: 4, ordered: true, binaryHorizon: true,
    bodies: [
      { type: 'planet', planetStyle: 'volcanic', x: -1.7, z: 0, mass: 21, r: 0.74, tilt: 0.28, spin: 0.15 },
      { type: 'planet', planetStyle: 'amethyst', rings: true, x: 1.7, z: 0, mass: 21, r: 0.74, tilt: -0.38, spin: 0.13 },
    ],
  },
  {
    name: 'Folded Rings', universe: 'violet-rift', palette: 'amethyst_ring',
    launch: { x: 0, z: 5.5 }, gateCount: 3, binaryHorizon: true, moonlets: 2,
    bodies: [
      { type: 'planet', planetStyle: 'saturn', rings: true, x: -1.7, z: 0, mass: 20, r: 0.74, tilt: 0.4, spin: 0.13 },
      { type: 'planet', planetStyle: 'neptune', x: 1.7, z: 0, mass: 20, r: 0.74, tilt: -0.3, spin: 0.16 },
    ],
    portals: [{ ax: 5.9, az: 0, bx: -5.9, bz: 0, r: 0.84 }],
  },
  {
    name: 'Magma Chord', universe: 'violet-rift', palette: 'volcanic_ash',
    launch: { x: -4.6, z: 2.2 }, gateCount: 4, ordered: true, binaryHorizon: true,
    bodies: [
      { type: 'planet', planetStyle: 'volcanic', rings: true, x: 0, z: 0, mass: 44, r: 0.92, tilt: 0.3, spin: 0.14 },
    ],
    obstacles: [{ x: 3.1, z: -2.4, r: 0.52 }],
  },
  {
    name: 'Boosted Warp', universe: 'violet-rift', palette: 'violet_rift',
    launch: { x: 0, z: 4.3 }, gateCount: 3, binaryHorizon: true, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'europa', rings: true, x: 0, z: 0, mass: 42, r: 0.90, tilt: 0.36, spin: 0.13 }],
    boosters: [{ x: 4.0, z: 1.2, r: 0.92, mult: 1.18 }],
    portals: [{ ax: 4.6, az: -2.4, bx: -4.6, bz: 2.4, r: 0.84 }],
  },
  {
    name: 'Twilight Octet', universe: 'violet-rift', palette: 'rose_nebula',
    launch: { x: 0, z: 5.2 }, gateCount: 4, ordered: true, binaryHorizon: true,
    bodies: [
      { type: 'planet', planetStyle: 'aurora', x: 0, z: 0, mass: 44, r: 0.92, tilt: 0.32, spin: 0.14 },
      { type: 'pulsar', x: 3.6, z: -3.2, mass: 6.5, r: 0.48 },
    ],
  },
  {
    name: 'Lavender Twin', universe: 'violet-rift', palette: 'amethyst_ring',
    launch: { x: -4.8, z: -1.2 }, gateCount: 3, ordered: true, binaryHorizon: true, moonlets: 1,
    bodies: [
      { type: 'sun', x: -1.4, z: 0.6, mass: 22, r: 0.74 },
      { type: 'planet', planetStyle: 'amethyst', x: 1.7, z: -0.6, mass: 22, r: 0.78, tilt: 0.34, spin: 0.15 },
    ],
  },
  {
    name: 'Rift Labyrinth', universe: 'violet-rift', palette: 'crimson_eclipse',
    launch: { x: 0, z: 5.1 }, gateCount: 4, binaryHorizon: true,
    bodies: [{ type: 'planet', planetStyle: 'jupiter', rings: true, x: 0, z: 0, mass: 43, r: 0.92, tilt: -0.35, spin: 0.14 }],
    portals: [{ ax: 5.1, az: 0, bx: -5.1, bz: 0, r: 0.82 }],
    obstacles: [{ x: 0, z: -3.2, r: 0.50 }],
  },
  {
    name: 'Harmonic Stairs', universe: 'violet-rift', palette: 'dune_gold',
    launch: { x: 0, z: 3.9 }, gateCount: 4, ordered: true, binaryHorizon: true, moonlets: 1,
    bodies: [{ type: 'planet', planetStyle: 'dune', rings: true, x: 0, z: 0, mass: 43, r: 0.90, tilt: 0.3, spin: 0.13 }],
    boosters: [{ x: 3.8, z: 0, r: 0.92, mult: 1.22 }],
  },
  {
    name: 'Pulsar Wormhole', universe: 'violet-rift', palette: 'violet_rift',
    launch: { x: 0, z: 5.2 }, gateCount: 3, ordered: true, binaryHorizon: true,
    bodies: [
      { type: 'planet', planetStyle: 'neptune', x: 0, z: 0, mass: 44, r: 0.90, tilt: 0.34, spin: 0.15 },
      { type: 'pulsar', x: 3.5, z: 3.0, mass: 6.0, r: 0.48 },
    ],
    portals: [{ ax: -5.2, az: 0, bx: 5.2, bz: 0, r: 0.84 }],
  },
  {
    name: 'Opal Horizon', universe: 'violet-rift', palette: 'rose_nebula',
    launch: { x: 4.9, z: -1.8 }, gateCount: 4, ordered: true, binaryHorizon: true, moonlets: 2,
    bodies: [
      { type: 'planet', planetStyle: 'pearl', x: -1.6, z: -0.5, mass: 23, r: 0.76, tilt: 0.3, spin: 0.14 },
      { type: 'planet', planetStyle: 'volcanic', x: 1.6, z: 0.5, mass: 23, r: 0.76, tilt: -0.28, spin: 0.15 },
    ],
  },
  {
    name: 'Rift Finale', universe: 'violet-rift', palette: 'amethyst_ring',
    launch: { x: 0, z: 5.2 }, gateCount: 4, ordered: true, binaryHorizon: true, moonlets: 2,
    bodies: [
      { type: 'planet', planetStyle: 'amethyst', rings: true, x: 0, z: 0, mass: 45, r: 0.92, tilt: 0.44, spin: 0.13 },
      { type: 'pulsar', x: -3.5, z: -3.2, mass: 6.5, r: 0.48 },
    ],
    portals: [{ ax: 5.2, az: 0, bx: -5.2, bz: 0, r: 0.84 }],
  },

  // ═══════════════════════════════════════════════════════════════
  // UNIVERSE IV — EVENT HORIZON (55–72: BLACK HOLES & SYMPHONIES)
  // ═══════════════════════════════════════════════════════════════
  {
    name: 'Singularity', universe: 'event-horizon', palette: 'solstice_black',
    whisper: 'An Event Horizon bends space with immense cosmic gravity',
    launch: { x: 0, z: 5.4 }, gateCount: 4, binaryHorizon: true,
    bodies: [{ type: 'blackhole', x: 0, z: 0, mass: 58, r: 0.98 }],
    fixed: { vx: 3.28, vz: 0, gates: [{ x: 5.4, z: 0 }, { x: 0, z: -5.4 }, { x: -5.4, z: 0 }, { x: 0, z: 5.4 }] },
  },
  {
    name: 'Accretion Waltz', universe: 'event-horizon', palette: 'crimson_eclipse',
    launch: { x: 0, z: 5.8 }, gateCount: 3, binaryHorizon: true,
    bodies: [{ type: 'blackhole', x: 0, z: 0, mass: 54, r: 0.96 }],
    fixed: { vx: 2.58, vz: 0, gates: [{ x: 4.6, z: 1.0 }, { x: 0, z: -3.2 }, { x: -4.6, z: 1.0 }] },
  },
  {
    name: 'Horizon & Terra', universe: 'event-horizon', palette: 'terra_dawn',
    launch: { x: 0, z: 5.8 }, gateCount: 4, binaryHorizon: true, moonlets: 1,
    bodies: [
      { type: 'blackhole', x: -1.9, z: 0, mass: 32, r: 0.82 },
      { type: 'planet', planetStyle: 'terra', x: 1.9, z: 0, mass: 26, r: 0.82, tilt: 0.3, spin: 0.15 },
    ],
    fixed: { vx: 3.16, vz: 0, gates: [{ x: 6.2, z: 0.2 }, { x: 0, z: -6.4 }, { x: -6.2, z: 0.2 }, { x: 0, z: 5.8 }] },
  },
  {
    name: 'Photon Slingshot', universe: 'event-horizon', palette: 'solstice_black',
    launch: { x: 0, z: 4.3 }, gateCount: 4, binaryHorizon: true,
    bodies: [{ type: 'blackhole', x: 0, z: 0, mass: 56, r: 0.94 }],
    boosters: [{ x: 4.2, z: 0, r: 0.92, mult: 1.20 }],
  },
  {
    name: 'Horizon & Pulsar', universe: 'event-horizon', palette: 'teal_abyss',
    launch: { x: 0, z: 5.5 }, gateCount: 3, binaryHorizon: true,
    bodies: [
      { type: 'blackhole', x: 0, z: 0, mass: 60, r: 0.96 },
      { type: 'pulsar', x: 3.8, z: -3.6, mass: 9.0, r: 0.54 },
    ],
  },
  {
    name: 'Gravity Lens', universe: 'event-horizon', palette: 'violet_rift',
    launch: { x: 0, z: 5.4 }, gateCount: 3, binaryHorizon: true,
    bodies: [{ type: 'blackhole', x: 0, z: 0, mass: 58, r: 0.96 }],
    portals: [{ ax: 5.4, az: 0, bx: -5.4, bz: 0, r: 0.84 }],
    fixed: { vx: 3.28, vz: 0, gates: [{ x: 3.9, z: 3.7 }, { x: -3.9, z: -3.7 }, { x: 0, z: -5.4 }] },
  },
  {
    name: 'Ringed Singularity', universe: 'event-horizon', palette: 'saturn_dusk',
    launch: { x: 0, z: 5.9 }, gateCount: 4, binaryHorizon: true, moonlets: 2,
    bodies: [
      { type: 'blackhole', x: -1.8, z: 0, mass: 34, r: 0.84 },
      { type: 'planet', planetStyle: 'saturn', rings: true, x: 1.9, z: 0, mass: 24, r: 0.80, tilt: 0.42, spin: 0.12 },
    ],
  },
  {
    name: 'Obsidian Horizon', universe: 'event-horizon', palette: 'volcanic_ash',
    launch: { x: -5.0, z: 2.0 }, gateCount: 4, ordered: true, binaryHorizon: true,
    bodies: [{ type: 'blackhole', x: 0, z: 0, mass: 58, r: 0.96 }],
    obstacles: [{ x: 3.4, z: -2.6, r: 0.54 }],
  },
  {
    name: 'Binary Black Holes', universe: 'event-horizon', palette: 'solstice_black',
    launch: { x: 0, z: 6.0 }, gateCount: 4, binaryHorizon: true,
    bodies: [
      { type: 'blackhole', x: -1.7, z: 0, mass: 30, r: 0.80 },
      { type: 'blackhole', x: 1.7, z: 0, mass: 30, r: 0.80 },
    ],
  },
  {
    name: 'Frozen Event', universe: 'event-horizon', palette: 'europa_frost',
    launch: { x: 0, z: 5.6 }, gateCount: 4, ordered: true, binaryHorizon: true, moonlets: 1,
    bodies: [
      { type: 'blackhole', x: 0, z: -1.6, mass: 34, r: 0.84 },
      { type: 'planet', planetStyle: 'europa', rings: true, x: 0, z: 1.8, mass: 22, r: 0.76, tilt: 0.36, spin: 0.14 },
    ],
  },
  {
    name: 'Dying Crimson Star', universe: 'event-horizon', palette: 'crimson_eclipse',
    launch: { x: 4.8, z: 2.2 }, gateCount: 4, binaryHorizon: true,
    bodies: [
      { type: 'blackhole', x: -1.5, z: -0.6, mass: 34, r: 0.82 },
      { type: 'sun', x: 1.7, z: 0.6, mass: 24, r: 0.78 },
    ],
    boosters: [{ x: -4.2, z: 2.2, r: 0.92, mult: 1.18 }],
  },
  {
    name: 'Shepherd Singularity', universe: 'event-horizon', palette: 'sapphire_deep',
    launch: { x: -5.0, z: 2.5 }, gateCount: 4, binaryHorizon: true,
    bodies: [
      { type: 'blackhole', x: 0, z: 0, mass: 62, r: 0.98 },
      { type: 'pulsar', x: -3.5, z: -3.8, mass: 7.0, r: 0.5 },
      { type: 'pulsar', x: 3.5, z: 3.8, mass: 7.0, r: 0.5 },
    ],
  },
  {
    name: 'Folded Abyss', universe: 'event-horizon', palette: 'violet_rift',
    launch: { x: 0, z: 5.5 }, gateCount: 4, ordered: true, binaryHorizon: true,
    bodies: [{ type: 'blackhole', x: 0, z: 0, mass: 58, r: 0.96 }],
    portals: [{ ax: 5.5, az: 0, bx: -5.5, bz: 0, r: 0.84 }],
  },
  {
    name: 'Emerald Eclipse', universe: 'event-horizon', palette: 'emerald_aurora',
    launch: { x: 0, z: 4.6 }, gateCount: 4, ordered: true, binaryHorizon: true, moonlets: 1,
    bodies: [
      { type: 'blackhole', x: 0, z: 0, mass: 58, r: 0.96 },
      { type: 'pulsar', x: -3.6, z: 3.0, mass: 7.5, r: 0.50 },
    ],
    boosters: [{ x: 4.5, z: 0.4, r: 0.92, mult: 1.20 }],
  },
  {
    name: 'Amethyst Singularity', universe: 'event-horizon', palette: 'amethyst_ring',
    launch: { x: 0, z: 5.8 }, gateCount: 4, binaryHorizon: true, moonlets: 2,
    bodies: [
      { type: 'blackhole', x: -1.7, z: 0, mass: 32, r: 0.82 },
      { type: 'planet', planetStyle: 'amethyst', rings: true, x: 1.8, z: 0, mass: 26, r: 0.80, tilt: 0.42, spin: 0.14 },
    ],
    portals: [{ ax: 6.0, az: 0, bx: -6.0, bz: 0, r: 0.86 }],
  },
  {
    name: 'Twin Horizon Rift', universe: 'event-horizon', palette: 'cobalt_veil',
    launch: { x: 0, z: 5.9 }, gateCount: 4, ordered: true, binaryHorizon: true,
    bodies: [
      { type: 'blackhole', x: -1.6, z: -0.4, mass: 31, r: 0.80 },
      { type: 'blackhole', x: 1.6, z: 0.4, mass: 31, r: 0.80 },
      { type: 'pulsar', x: 0, z: -4.2, mass: 7.0, r: 0.48 },
    ],
  },
  {
    name: 'Celestial Crown', universe: 'event-horizon', palette: 'crimson_eclipse',
    launch: { x: 0, z: 5.6 }, gateCount: 4, ordered: true, binaryHorizon: true,
    bodies: [
      { type: 'blackhole', x: 0, z: 0, mass: 60, r: 0.96 },
      { type: 'pulsar', x: 3.8, z: -3.4, mass: 8.0, r: 0.50 },
    ],
    obstacles: [{ x: -3.4, z: -2.8, r: 0.50 }],
    boosters: [{ x: -4.6, z: 2.2, r: 0.92, mult: 1.18 }],
  },
  {
    name: 'Eternal Chorus', universe: 'event-horizon', palette: 'solstice_black',
    whisper: 'Every world, every orbit, harmonized into one eternal song',
    launch: { x: 0, z: 5.8 }, gateCount: 5, ordered: true, binaryHorizon: true, moonlets: 2,
    bodies: [
      { type: 'blackhole', x: -1.6, z: 0, mass: 33, r: 0.82 },
      { type: 'planet', planetStyle: 'terra', rings: true, x: 1.8, z: 0, mass: 26, r: 0.82, tilt: 0.34, spin: 0.14 },
    ],
    portals: [{ ax: 6.0, az: 0, bx: -6.0, bz: 0, r: 0.86 }],
  },
];

const NOTE_SEQUENCES = {
  3: [0, 2, 4],
  4: [0, 2, 4, 7],
  5: [0, 2, 4, 7, 9],
};

function solveBlueprint(bp, idx) {
  const phys = new OrbitPhysics();
  const baseLevel = {
    id: `c${idx + 1}`,
    index: idx,
    stageNum: Math.floor(idx / 18) + 1,
    levelInStage: (idx % 18) + 1,
    name: bp.name,
    universe: bp.universe,
    palette: bp.palette,
    whisper: bp.whisper || null,
    ordered: !!bp.ordered,
    moonlets: bp.moonlets || 0,
    binaryHorizon: !!bp.binaryHorizon,
    launch: bp.launch,
    bodies: bp.bodies,
    obstacles: bp.obstacles || undefined,
    portals: bp.portals || undefined,
    boosters: bp.boosters || undefined,
    gates: [],
    hintVel: null,
  };

  // If fixed handcrafted coordinates provided, verify them first!
  if (bp.fixed) {
    const notes = NOTE_SEQUENCES[bp.fixed.gates.length] || [0, 2, 4, 7];
    baseLevel.gates = bp.fixed.gates.map((g, gi) => ({ x: g.x, z: g.z, r: 0.96, note: notes[gi % notes.length] }));
    baseLevel.hintVel = { vx: bp.fixed.vx, vz: bp.fixed.vz };
    phys.loadLevel(baseLevel);
    const pr = phys.predict(bp.fixed.vx, bp.fixed.vz, 420, 0.03);
    let simCrash = false;
    phys.spawnMoon(bp.fixed.vx, bp.fixed.vz);
    for (let s = 0; s < 840; s++) phys.step(1 / 60, { onCrash() { simCrash = true; } });
    if (!pr.crashed && !pr.escaped && pr.hitGates.size === baseLevel.gates.length && phys.harmonized && !simCrash) {
      return baseLevel;
    }
  }

  // Otherwise discover the widest, cleanest, dual-verified single-moon 3-star orbit!
  let best = null;
  const needPortal = !!(bp.portals && bp.portals.length > 0);
  const needBoost = !!(bp.boosters && bp.boosters.length > 0);
  const n = bp.gateCount || 3;
  const notes = NOTE_SEQUENCES[n] || [0, 2, 4, 7];

  for (let ai = 0; ai < 72; ai++) {
    const a = (ai / 72) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let spd = 1.7; spd <= 4.6; spd += 0.12) {
      const vx = +(ca * spd).toFixed(2);
      const vz = +(sa * spd).toFixed(2);

      // Quick predict filter
      baseLevel.gates = [];
      phys.loadLevel(baseLevel);
      const pr = phys.predict(vx, vz, 390, 0.03);
      if (pr.crashed || pr.escaped) continue;
      if (needPortal && !pr.pts.some((p) => p.jump)) continue;

      // Full 14s real 60fps simulation check
      let simCrash = false;
      let usedPortal = !needPortal;
      let usedBoost = !needBoost;
      const simPts = [];
      const m = phys.spawnMoon(vx, vz);
      for (let s = 0; s < 840; s++) {
        phys.step(1 / 60, {
          onCrash() { simCrash = true; },
          onPortal() { usedPortal = true; },
          onBoost() { usedBoost = true; },
        });
        if (m.alive && s % 3 === 0) simPts.push({ x: m.x, z: m.z });
      }
      if (simCrash || phys.moons.length === 0 || !usedPortal || !usedBoost) continue;

      const maxR = Math.max(...simPts.map((p) => Math.hypot(p.x, p.z)));
      if (maxR > (needBoost ? 9.5 : 8.2)) continue;

      // Sample n well-separated gate positions in true chronological order along first ~250 points
      const span = Math.min(245, simPts.length - 8);
      const samples = [];
      for (let k = 1; k <= n; k++) {
        const si = Math.floor((span * k) / (n + 0.35));
        samples.push(simPts[si]);
      }

      // Compute minimum separation between gates, launch, portals, boosters, and bodies
      let minSep = 99;
      for (let i = 0; i < samples.length; i++) {
        const g = samples[i];
        // Don't sit directly on top of launch node (except optional final return gate)
        if (i < samples.length - 1) {
          minSep = Math.min(minSep, Math.hypot(g.x - bp.launch.x, g.z - bp.launch.z));
        }
        for (let j = i + 1; j < samples.length; j++) {
          minSep = Math.min(minSep, Math.hypot(g.x - samples[j].x, g.z - samples[j].z));
        }
        for (const b of bp.bodies) {
          minSep = Math.min(minSep, Math.hypot(g.x - b.x, g.z - b.z) - b.r - 0.6);
        }
        if (bp.portals) {
          for (const p of bp.portals) {
            minSep = Math.min(minSep, Math.hypot(g.x - p.ax, g.z - p.az) - 0.5, Math.hypot(g.x - p.bx, g.z - p.bz) - 0.5);
          }
        }
        if (bp.boosters) {
          for (const b of bp.boosters) {
            minSep = Math.min(minSep, Math.hypot(g.x - b.x, g.z - b.z) - 0.5);
          }
        }
      }
      if (minSep < 0.95) continue;

      // Verify candidate gates pass BOTH predict AND step() (including ordered sequence!)
      const candGates = samples.map((p, gi) => ({
        x: +p.x.toFixed(2),
        z: +p.z.toFixed(2),
        r: 0.98,
        note: notes[gi % notes.length],
      }));
      baseLevel.gates = candGates;
      phys.loadLevel(baseLevel);
      const pr2 = phys.predict(vx, vz, 420, 0.03);
      if (pr2.crashed || pr2.escaped || pr2.hitGates.size !== n) continue;

      let simCrash2 = false;
      phys.spawnMoon(vx, vz);
      for (let s = 0; s < 840; s++) phys.step(1 / 60, { onCrash() { simCrash2 = true; } });
      if (simCrash2 || !phys.harmonized) continue;

      // Prefer wide multi-quadrant orbits
      const xs = samples.map((p) => p.x);
      const zs = samples.map((p) => p.z);
      const spread = (Math.max(...xs) - Math.min(...xs)) + (Math.max(...zs) - Math.min(...zs));
      const score = minSep * 2.2 + spread * 0.45;
      if (score > (best?.score || -1)) {
        best = { score, vx, vz, gates: candGates };
      }
    }
  }

  if (!best) {
    return { failed: true, idx: idx + 1, name: bp.name };
  }
  baseLevel.gates = best.gates;
  baseLevel.hintVel = { vx: best.vx, vz: best.vz };
  return baseLevel;
}

const solved = [];
const failed = [];
for (let i = 0; i < BLUEPRINTS.length; i++) {
  const res = solveBlueprint(BLUEPRINTS[i], i);
  if (res.failed) {
    failed.push(res);
    process.stdout.write(`✗ ${String(i + 1).padStart(2, '0')}/72 ${res.name}\n`);
  } else {
    solved.push(res);
    process.stdout.write(`✓ ${String(i + 1).padStart(2, '0')}/72 [U${res.stageNum}] ${res.name}\n`);
  }
}

if (failed.length > 0) {
  console.error('\nFailed blueprints:', failed);
  process.exit(1);
}

const outSrc = `// 72 Handcrafted, Dual-Verified Planetary Constellations across 4 Distinct Universes for ORBIT
// 4 Universes × 18 Planets = 72 Worlds. First 8 Planets of Universe I are Free Forever!
// Generated & verified with Precision Velocity-Verlet N-body orbital physics (scripts/verify.mjs).

export const UNIVERSES = ${JSON.stringify(UNIVERSES, null, 2)};

export const PALETTES = ${JSON.stringify(PALETTES, null, 2)};

export const CONSTELLATIONS = ${JSON.stringify(solved, null, 2)};
`;

const outPath = path.resolve('src/levels/constellations.js');
fs.writeFileSync(outPath, outSrc, 'utf8');
console.log(`\nWrote ${solved.length} verified planets to ${outPath}`);
