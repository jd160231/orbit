// Casual, poetic 1-line James Webb (JWST) & Nancy Grace Roman Observatory field notes
// Shown softly on arrival (auto-fades on touch/launch) and inside the Cosmos Atlas — never clutters gameplay.

const STYLE_NOTES = {
  jwst_neptune:
    'In Webb infrared light, methane darkens Neptune so five ghostly dust rings and icy moon Triton shine.',
  jwst_uranus:
    'Tilted on its side, Uranus reveals a glowing seasonal polar cap framed by crisp vertical ice rings.',
  jwst_saturn:
    'Methane absorbs infrared across Saturn’s globe, leaving its icy Cassini rings blazing against deep space.',
  jwst_jupiter:
    'Turbulent cloud belts, a bright infrared Great Red Spot, and polar auroras crown the giant.',
  vhs_1256b:
    'Directly imaged by Webb — billowing silicate sandstorm clouds glowing with deep amber heat below.',
  wasp_39b:
    'A puffy hot Saturn with a blazing copper evening sky and cool lavender sulfur clouds at dawn.',
  k2_18b:
    'A candidate Hycean world: a vast twilight ocean hidden beneath a luminous hydrogen-methane sky.',
  lhs_1140b:
    'An “Eyeball” super-Earth — a frozen ice shell broken by a single open dark-blue ocean facing its star.',
  cancri_55e:
    'Tidally locked close to its star: a churning molten lava ocean on day-side, black volcanic night behind.',
  trappist_1e:
    'A rocky temperate world bathed in warm crimson M-dwarf twilight alongside its sibling planets.',
  roman_rogue:
    'A starless nomad planet revealed by Roman microlensing — bending distant starlight into an Einstein ring.',
  roman_coronagraph:
    'A coronagraph masks the host star’s glare, unveiling a dusty debris disk and a young gap-carving exoplanet.',
  jwst_cartwheel:
    'Born from a cosmic collision — concentric star-forming rings linked by luminous spokes of dust.',
  jwst_southern_ring:
    'A dying star shedding nested, foamy shells of glowing teal and amber gas into the void.',
  hydro_spout:
    'A pelagic ocean world where tidal forces loft towering liquid water plumes gracefully into orbit.',
  wobbly_sun:
    'An unstable supergiant star whose massive convection cells visibly heave, pulse, and loop plasma.',
  quasar:
    'An active galactic heart blasting twin relativistic plasma beams across light-years of deep space.',
  dark_matter:
    'Unseen mass inferred only by its gravity — weaving ghostly cosmic-web filaments through dark space.',
  torn_world:
    'A world fractured past its Roche limit, hovering in twin halves bridged by glowing molten tides.',
  magnetar:
    'A hyper-dense neutron star wrapped in immense dipole magnetic arches humming across the void.',
};

const BLACKHOLE_NOTES = [
  'An Event Horizon where light itself bends around a swirling disk of superheated cosmic dust.',
  'Twin relativistic jets and a razor-thin golden photon ring trace the edge of no return.',
  'Extreme spacetime curvature folds distant starlight into a luminous gravitational lens.',
];

export function getWorldNote(level) {
  if (!level) return '';
  const planet = level.bodies.find((b) => b.type === 'planet');
  if (planet && STYLE_NOTES[planet.planetStyle]) {
    return STYLE_NOTES[planet.planetStyle];
  }
  const hasBH = level.bodies.some((b) => b.type === 'blackhole');
  if (hasBH) {
    return BLACKHOLE_NOTES[(level.index || 0) % BLACKHOLE_NOTES.length];
  }
  const hasSun = level.bodies.some((b) => b.type === 'sun');
  if (hasSun) {
    return STYLE_NOTES.wobbly_sun;
  }
  return 'A distant system drifting quietly through the deep-space cosmos.';
}
