// Automated Physics, Mechanic & 3-Star Perfection Verification Suite for ALL 72 ORBIT Planets
import { UNIVERSES, CONSTELLATIONS } from '../src/levels/constellations.js';
import { OrbitPhysics, findBestOrbitHint, computePullVelocity } from '../src/game/physics.js';
import { FREE_LEVEL_COUNT } from '../src/game/store.js';

let passed = 0;
let failed = 0;

// 1. Structure assertions: 4 Universes × 18 Planets = 72 Planets, First 8 Free
if (UNIVERSES.length !== 4 || CONSTELLATIONS.length !== 72 || FREE_LEVEL_COUNT !== 8) {
  console.error('❌ Structure check FAILED:', {
    universes: UNIVERSES.length,
    planets: CONSTELLATIONS.length,
    freeCount: FREE_LEVEL_COUNT,
  });
  process.exit(1);
}

// 2. Pull-back slingshot sanity check
const pullCheck = computePullVelocity({ x: 0, z: 4 }, { x: -2, z: 4 });
if (!pullCheck || pullCheck.vx <= 0 || Math.abs(pullCheck.vz) > 0.001) {
  console.error('❌ Pull-back slingshot test FAILED:', pullCheck);
  process.exit(1);
}

// 3. Verify every single planet (1..72) for 3-Star single-moon solvability!
for (let i = 0; i < CONSTELLATIONS.length; i++) {
  const lv = CONSTELLATIONS[i];
  const phys = new OrbitPhysics();
  phys.loadLevel(lv);

  const hv = lv.hintVel;
  const pred = phys.predict(hv.vx, hv.vz, 420, 0.03);
  const allPredicted = pred.hitGates.size === lv.gates.length && !pred.crashed && !pred.escaped;

  let crashedInSim = false;
  let earnedStars = 0;
  phys.spawnMoon(hv.vx, hv.vz, true);
  for (let s = 0; s < 840; s++) {
    phys.step(1 / 60, {
      onCrash() { crashedInSim = true; },
      onHarmonized(stars) { earnedStars = stars; },
    });
  }
  const simPerfect = phys.harmonized && earnedStars === 3 && !crashedInSim && phys.moons.length > 0;

  phys.clearMoons();
  const hint = findBestOrbitHint(phys);
  const hintOk = !!hint && hint.hits === lv.gates.length;

  if (allPredicted && simPerfect && hintOk) {
    passed++;
  } else {
    failed++;
    console.log(
      `❌ ${String(i + 1).padStart(2, '0')} [U${lv.stageNum}] ${lv.name.padEnd(20)} — pred:${pred.hitGates.size}/${lv.gates.length} crash:${pred.crashed} esc:${pred.escaped} sim3Star:${simPerfect} hint:${hintOk}`
    );
  }
}

console.log(`✅ 4 Universes × 18 Planets verified: ${passed}/${CONSTELLATIONS.length} 3-Star solvable (First ${FREE_LEVEL_COUNT} Free).`);
if (failed > 0) process.exit(1);
