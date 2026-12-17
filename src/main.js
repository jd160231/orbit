import { UNIVERSES, CONSTELLATIONS, PALETTES } from './levels/constellations.js';
import { getWorldNote } from './levels/worldNotes.js';
import { OrbitPhysics, computePullVelocity, findBestOrbitHint } from './game/physics.js';
import { OrbitScene } from './render/scene.js';
import { OrbitSynth, VOICES } from './audio/synth.js';
import { store } from './game/store.js';
import { progress } from './game/progress.js';
import { initDeviceUI, hapticLight, hapticMedium, hapticSuccess } from './game/haptics.js';

// DOM references
const canvas = document.getElementById('canvas');
const titleScreen = document.getElementById('title-screen');
const btnPlay = document.getElementById('btn-play');
const hud = document.getElementById('hud');
const btnMap = document.getElementById('btn-map');
const hudStageLabel = document.getElementById('hud-stage-label');
const gateGemsEl = document.getElementById('gate-gems');
const btnRetry = document.getElementById('btn-retry');
const btnHint = document.getElementById('btn-hint');
const btnMusic = document.getElementById('btn-music');
const musicPopover = document.getElementById('music-popover');
const voiceListEl = document.getElementById('voice-list');
const btnMute = document.getElementById('btn-mute');
const btnClear = document.getElementById('btn-clear');
const btnRestoreMenu = document.getElementById('btn-restore-menu');
const whisperEl = document.getElementById('whisper');
const whisperTitleEl = document.getElementById('whisper-title');
const whisperNoteEl = document.getElementById('whisper-note');
const nextWrap = document.getElementById('next-wrap');
const earnedStarsEl = document.getElementById('earned-stars');
const btnRetryPerfect = document.getElementById('btn-retry-perfect');
const btnNext = document.getElementById('btn-next');
const nextLabel = document.getElementById('next-label');

// Universe Map Modal
const universeMapModal = document.getElementById('universe-map');
const btnMapClose = document.getElementById('btn-map-close');
const mapTotalStarsEl = document.getElementById('map-total-stars');
const universeTabsEl = document.getElementById('universe-tabs');
const uTitleEl = document.getElementById('u-title');
const uSubtitleEl = document.getElementById('u-subtitle');
const uStarsEl = document.getElementById('u-stars');
const mapFieldNoteEl = document.getElementById('map-field-note');
const planetGridEl = document.getElementById('planet-grid');

// Paywall Modal
const paywallModal = document.getElementById('paywall-modal');
const btnUnlock = document.getElementById('btn-unlock');
const btnRestore = document.getElementById('btn-restore');
const btnPwClose = document.getElementById('btn-pw-close');
const pwStatus = document.getElementById('pw-status');

// Core systems
const physics = new OrbitPhysics();
const scene = new OrbitScene(canvas);
const synth = new OrbitSynth();

let started = false;
let currentIdx = progress.getCurrentIdx(CONSTELLATIONS.length - 1);
if (store.isLevelLocked(currentIdx)) currentIdx = 0;

let activeMapUniverseIdx = Math.floor(currentIdx / 18);
let pendingLockedIdx = null;
let dragging = false;
let dragStart = null;
let activeVel = null;
let lastLockedPreview = false;
let hintVisible = false;
let whisperTimer = null;

// ── Setup Voice Selector UI ──
function renderVoiceMenu() {
  voiceListEl.innerHTML = '';
  for (const v of VOICES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `voice-btn${synth.voice === v.id ? ' active' : ''}`;
    btn.textContent = v.name;
    btn.addEventListener('click', () => {
      synth.setVoice(v.id);
      renderVoiceMenu();
    });
    voiceListEl.appendChild(btn);
  }
  btnMute.textContent = synth.muted ? 'Unmute Sound' : 'Mute Sound';
  btnRestoreMenu.classList.toggle('hidden', store.unlocked || !store.isNative);
}

function renderGateGems() {
  gateGemsEl.innerHTML = '';
  const nextSeq = physics.nextRequiredGateIdx();
  for (const g of physics.gates) {
    const span = document.createElement('span');
    const isNext = nextSeq === g.idx && !g.lit;
    span.className = `gem${g.lit ? ' lit' : isNext ? ' next-seq' : ''}`;
    if (physics.level?.ordered) {
      span.textContent = g.lit ? '✦' : String(g.idx + 1);
    } else {
      span.textContent = g.lit ? '✦' : '◇';
    }
    gateGemsEl.appendChild(span);
  }
}

function renderEarnedStars(count) {
  earnedStarsEl.innerHTML = '';
  for (let i = 1; i <= 3; i++) {
    const s = document.createElement('span');
    s.className = `star-pip${i <= count ? ' lit' : ''}`;
    s.textContent = i <= count ? '✦' : '◇';
    earnedStarsEl.appendChild(s);
  }
}

function showWhisper(title, note) {
  clearTimeout(whisperTimer);
  if (!title && !note) {
    whisperEl.classList.add('hidden');
    return;
  }
  whisperTitleEl.textContent = title || '';
  whisperTitleEl.classList.toggle('hidden', !title);
  whisperNoteEl.textContent = note || '';
  whisperEl.classList.remove('hidden', 'fade');
  whisperTimer = setTimeout(() => {
    whisperEl.classList.add('fade');
  }, 6800);
}

function hideWhisper() {
  clearTimeout(whisperTimer);
  whisperEl.classList.add('fade');
}

function loadConstellation(idx, { save = true, warp = false } = {}) {
  const safeIdx = Math.max(0, Math.min(CONSTELLATIONS.length - 1, idx));
  currentIdx = safeIdx;
  if (save) progress.setCurrentIdx(currentIdx);

  const level = CONSTELLATIONS[currentIdx];
  const pal = PALETTES[level.palette] || PALETTES.terra_dawn;
  const uni = UNIVERSES[level.stageNum - 1] || UNIVERSES[0];

  physics.loadLevel(level);
  scene.loadLevel(level);
  if (warp) {
    scene.triggerWarpTransition();
    synth.playWarp();
  }
  synth.setScale(pal.scale);

  hudStageLabel.textContent = `${uni.num} · ${level.levelInStage}/18`;

  hintVisible = false;
  btnHint.classList.remove('active');
  nextWrap.classList.add('hidden');
  renderGateGems();

  if (started) {
    const note = level.whisper || getWorldNote(level);
    showWhisper(level.name, note);
  }
}

function resetCurrentPlanet() {
  hapticLight();
  physics.clearMoons();
  nextWrap.classList.add('hidden');
  renderGateGems();
}

// Live serene showcase orbit behind Title Screen
function startTitleShowcase() {
  const demo = CONSTELLATIONS[0];
  physics.loadLevel(demo);
  scene.loadLevel(demo);
  physics.spawnMoon(demo.hintVel.vx, demo.hintVel.vz, false);
}

// ── Scenic 4-Universe Star Map ──
function renderUniverseMap() {
  mapTotalStarsEl.textContent = `✦ ${progress.getTotalStars()} / ${CONSTELLATIONS.length * 3}`;

  universeTabsEl.innerHTML = '';
  UNIVERSES.forEach((u, ui) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = `u-tab${ui === activeMapUniverseIdx ? ' active' : ''}`;
    tab.innerHTML = `<span class="u-tab-num">${u.num}</span><span class="u-tab-label">${u.name}</span>`;
    tab.addEventListener('click', () => {
      activeMapUniverseIdx = ui;
      renderUniverseMap();
    });
    universeTabsEl.appendChild(tab);
  });

  const uni = UNIVERSES[activeMapUniverseIdx];
  const levels = CONSTELLATIONS.slice(activeMapUniverseIdx * 18, (activeMapUniverseIdx + 1) * 18);
  const stats = progress.getUniverseStats(levels);
  uTitleEl.textContent = `${uni.num} · ${uni.name}`;
  uSubtitleEl.textContent = uni.subtitle;
  uStarsEl.textContent = `✦ ${stats.earned} / ${stats.maxStars}`;

  const curLv = CONSTELLATIONS[currentIdx];
  mapFieldNoteEl.innerHTML = `<strong>${curLv.name}:</strong> ${getWorldNote(curLv)}`;

  planetGridEl.innerHTML = '';
  for (const lv of levels) {
    const locked = store.isLevelLocked(lv.index);
    const stars = progress.getStars(lv.id);
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `planet-tile${lv.index === currentIdx ? ' current' : ''}${locked ? ' locked' : ''}`;

    const starHtml = locked
      ? '🔒'
      : [1, 2, 3]
          .map((n) => (n <= stars ? '✦' : '<span class="dim">◇</span>'))
          .join('');

    tile.innerHTML = `
      <div class="pt-top">
        <span>${String(lv.levelInStage).padStart(2, '0')}</span>
        <span class="pt-stars">${starHtml}</span>
      </div>
      <div class="pt-name">${lv.name}</div>
    `;

    if (!locked) {
      tile.addEventListener('mouseenter', () => {
        mapFieldNoteEl.innerHTML = `<strong>${lv.name}:</strong> ${getWorldNote(lv)}`;
      });
    }

    tile.addEventListener('click', () => {
      hapticLight();
      if (locked) {
        closeUniverseMap();
        openPaywall(lv.index);
        return;
      }
      closeUniverseMap();
      loadConstellation(lv.index, { save: true, warp: true });
    });

    planetGridEl.appendChild(tile);
  }
}

function openUniverseMap() {
  activeMapUniverseIdx = Math.floor(currentIdx / 18);
  renderUniverseMap();
  universeMapModal.classList.remove('hidden');
}

function closeUniverseMap() {
  universeMapModal.classList.add('hidden');
}

btnMap.addEventListener('click', () => {
  synth.unlock();
  hapticLight();
  musicPopover.classList.add('hidden');
  btnMusic.classList.remove('active');
  openUniverseMap();
});
btnMapClose.addEventListener('click', closeUniverseMap);
universeMapModal.addEventListener('click', (e) => {
  if (e.target === universeMapModal) closeUniverseMap();
});

// ── Paywall Modal ──
function openPaywall(targetIdx) {
  pendingLockedIdx = targetIdx;
  btnUnlock.textContent = `Unlock All 72 Planets · ${store.priceDisplay}`;
  pwStatus.textContent = '';
  paywallModal.classList.remove('hidden');
}

function closePaywall() {
  paywallModal.classList.add('hidden');
  pendingLockedIdx = null;
}

btnUnlock.addEventListener('click', async () => {
  btnUnlock.disabled = true;
  pwStatus.textContent = `Connecting to ${store.storeName()}…`;
  const res = await store.purchaseFullUnlock();
  btnUnlock.disabled = false;
  if (res.ok) {
    pwStatus.textContent = 'All 4 Universes unlocked!';
    renderVoiceMenu();
    const goIdx = pendingLockedIdx ?? Math.min(CONSTELLATIONS.length - 1, currentIdx + 1);
    setTimeout(() => {
      closePaywall();
      loadConstellation(goIdx, { save: true, warp: true });
    }, 550);
  } else if (!res.cancelled) {
    pwStatus.textContent = res.message || 'Purchase could not be completed.';
  } else {
    pwStatus.textContent = '';
  }
});

async function handleRestore(statusEl) {
  if (statusEl) statusEl.textContent = 'Restoring…';
  const res = await store.restorePurchases();
  if (res.ok) {
    if (statusEl) statusEl.textContent = 'Purchase restored!';
    renderVoiceMenu();
    if (!paywallModal.classList.contains('hidden')) {
      const goIdx = pendingLockedIdx ?? Math.min(CONSTELLATIONS.length - 1, currentIdx + 1);
      setTimeout(() => {
        closePaywall();
        loadConstellation(goIdx, { save: true, warp: true });
      }, 550);
    }
  } else if (statusEl) {
    statusEl.textContent = res.message || 'No previous purchase found.';
  }
}

btnRestore.addEventListener('click', () => handleRestore(pwStatus));
btnRestoreMenu.addEventListener('click', () => handleRestore(null));
btnPwClose.addEventListener('click', closePaywall);

// ── UI Button Handlers ──
btnPlay.addEventListener('click', () => {
  synth.unlock();
  hapticLight();
  started = true;
  titleScreen.classList.add('fade-out');
  setTimeout(() => titleScreen.classList.add('hidden'), 660);
  hud.classList.remove('hidden');
  loadConstellation(currentIdx, { save: true, warp: true });
});

btnRetry.addEventListener('click', resetCurrentPlanet);
btnRetryPerfect.addEventListener('click', resetCurrentPlanet);

btnHint.addEventListener('click', () => {
  synth.unlock();
  hapticLight();
  if (hintVisible) {
    hintVisible = false;
    btnHint.classList.remove('active');
    scene.clearHint();
    return;
  }
  const hint = findBestOrbitHint(physics);
  if (hint && hint.pts) {
    hintVisible = true;
    btnHint.classList.add('active');
    scene.setHintPreview(hint.pts);
  }
});

btnMusic.addEventListener('click', (e) => {
  e.stopPropagation();
  synth.unlock();
  musicPopover.classList.toggle('hidden');
  btnMusic.classList.toggle('active', !musicPopover.classList.contains('hidden'));
});

btnMute.addEventListener('click', () => {
  synth.toggleMute();
  renderVoiceMenu();
});

btnClear.addEventListener('click', () => {
  resetCurrentPlanet();
  musicPopover.classList.add('hidden');
  btnMusic.classList.remove('active');
});

btnNext.addEventListener('click', () => {
  synth.unlock();
  hapticLight();
  const nextIdx = currentIdx + 1;
  if (nextIdx >= CONSTELLATIONS.length) {
    loadConstellation(0, { save: true, warp: true });
    return;
  }
  if (store.isLevelLocked(nextIdx)) {
    openPaywall(nextIdx);
    return;
  }
  loadConstellation(nextIdx, { save: true, warp: true });
});

// Close popover on outside tap
window.addEventListener('pointerdown', (e) => {
  if (!musicPopover.classList.contains('hidden')) {
    if (!musicPopover.contains(e.target) && e.target !== btnMusic) {
      musicPopover.classList.add('hidden');
      btnMusic.classList.remove('active');
    }
  }
});

// ── Pull-Back Slingshot Aiming Controls ──
canvas.addEventListener('pointerdown', (e) => {
  if (!started) return;
  if (!paywallModal.classList.contains('hidden')) return;
  if (!universeMapModal.classList.contains('hidden')) return;
  if (!musicPopover.classList.contains('hidden')) return;

  synth.unlock();
  const pt = scene.screenToPlane(e.clientX, e.clientY);
  if (!pt) return;

  dragging = true;
  dragStart = pt;
  activeVel = null;
  lastLockedPreview = false;
  canvas.setPointerCapture?.(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragging || !dragStart) return;
  const curr = scene.screenToPlane(e.clientX, e.clientY);
  if (!curr) return;

  const pull = computePullVelocity(dragStart, curr);
  if (!pull) {
    activeVel = null;
    scene.clearAim();
    return;
  }
  activeVel = pull;

  const pr = physics.predict(pull.vx, pull.vz, 340, 0.03);
  const unlit = physics.gates.filter((g) => !g.lit);
  const locksAll = !pr.crashed && unlit.length > 0 && unlit.every((g) => pr.hitGates.has(g.idx));

  if (locksAll && !lastLockedPreview) {
    hapticLight();
  }
  lastLockedPreview = locksAll;

  const pullLen = Math.min(3.2, Math.hypot(pull.pullVec.x, pull.pullVec.z));
  const pNorm = Math.hypot(pull.pullVec.x, pull.pullVec.z) || 1;
  const pullVisPt = {
    x: physics.level.launch.x + (pull.pullVec.x / pNorm) * pullLen,
    z: physics.level.launch.z + (pull.pullVec.z / pNorm) * pullLen,
  };
  scene.setAimPreview(pr.pts, pullVisPt, locksAll, pr.crashed);
});

function releaseSlingshot(e) {
  if (!dragging) return;
  dragging = false;
  dragStart = null;
  scene.clearAim();

  if (e?.pointerId !== undefined) {
    try {
      canvas.releasePointerCapture?.(e.pointerId);
    } catch (_) {}
  }

  if (activeVel) {
    const v = activeVel;
    activeVel = null;
    physics.spawnMoon(v.vx, v.vz, true);
    synth.playLaunch(v.power);
    hapticMedium();
    hideWhisper();
  }
}

canvas.addEventListener('pointerup', releaseSlingshot);
canvas.addEventListener('pointercancel', releaseSlingshot);

// Keyboard convenience for desktop testing
window.addEventListener('keydown', (e) => {
  if (!started) return;
  if (e.key === 'r' || e.key === 'R') {
    resetCurrentPlanet();
  } else if (e.key === 'h' || e.key === 'H') {
    btnHint.click();
  } else if (e.key === 'm' || e.key === 'M') {
    if (universeMapModal.classList.contains('hidden')) openUniverseMap();
    else closeUniverseMap();
  }
});

window.addEventListener('resize', () => scene.resize());

// ── Physics Event Callbacks ──
const physicsCallbacks = {
  onGateHit(moon, gate, newlyLit) {
    if (!started) return;
    const pal = PALETTES[physics.level.palette] || PALETTES.terra_dawn;
    // After harmonization, orbiting moons keep softly singing as a serene living music box!
    const vol = newlyLit ? 0.78 : physics.harmonized ? 0.34 : 0.44;
    synth.playChime(gate.note, vol);
    scene.spawnShockwave(gate.x, gate.z, pal.gateLit, newlyLit ? 3.5 : 2.0, newlyLit ? 0.9 : 0.6);
    scene.spawnBurst(gate.x, gate.z, pal.gateLit, newlyLit ? 26 : 9, newlyLit ? 2.5 : 1.3);
    if (newlyLit) {
      hapticLight();
      renderGateGems();
    }
  },
  onOutOfOrder(moon, gate) {
    if (!started) return;
    synth.playSoftSkip();
    scene.spawnShockwave(gate.x, gate.z, '#d4b48a', 1.6, 0.45);
  },
  onBoost(moon, booster) {
    if (!started) return;
    synth.playBoost();
    hapticLight();
    scene.spawnShockwave(booster.x, booster.z, '#f5cc86', 2.6, 0.65);
    scene.spawnBurst(booster.x, booster.z, '#9ce8de', 20, 2.6);
  },
  onPortal(moon, portal, aToB) {
    if (!started) return;
    synth.playPortal();
    hapticLight();
    const tx = aToB ? portal.bx : portal.ax;
    const tz = aToB ? portal.bz : portal.az;
    scene.spawnShockwave(tx, tz, '#c89ef8', 2.4, 0.7);
    scene.spawnBurst(tx, tz, '#c89ef8', 18, 2.0);
  },
  onCrash(moon) {
    if (!started) return;
    synth.playDissolve();
    scene.spawnBurst(moon.x, moon.z, '#e8a882', 18, 1.8);
  },
  onHarmonized(starsEarned) {
    if (!started) return;
    const pal = PALETTES[physics.level.palette] || PALETTES.terra_dawn;
    progress.recordCompletion(physics.level.id, starsEarned);

    synth.playHarmonizedChord();
    hapticSuccess();
    scene.clearHint();
    hintVisible = false;
    btnHint.classList.remove('active');

    for (const g of physics.gates) {
      scene.spawnShockwave(g.x, g.z, pal.gateLit, 4.4, 1.25);
      scene.spawnBurst(g.x, g.z, pal.accent, 22, 2.8);
    }

    renderEarnedStars(starsEarned);
    btnRetryPerfect.classList.toggle('hidden', starsEarned >= 3);

    const isFinal = currentIdx >= CONSTELLATIONS.length - 1;
    const isUniverseEnd = !isFinal && (currentIdx + 1) % 18 === 0;
    if (isFinal) {
      nextLabel.textContent = 'Cosmos Harmonized';
      btnNext.querySelector('.next-arrow').textContent = 'Play Again ↻';
    } else if (isUniverseEnd) {
      const nextUni = UNIVERSES[Math.floor((currentIdx + 1) / 18)];
      nextLabel.textContent = `Enter ${nextUni.name}`;
      btnNext.querySelector('.next-arrow').textContent = 'Warp →';
    } else {
      nextLabel.textContent = starsEarned === 3 ? 'Perfect Orbit' : 'Harmonized';
      btnNext.querySelector('.next-arrow').textContent = 'Next →';
    }
    nextWrap.classList.remove('hidden');
  },
};

// ── Main Loop ──
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  physics.step(dt, physicsCallbacks);
  scene.syncPhysics(physics, dt);
}

// ── Boot ──
(async () => {
  await initDeviceUI();
  await store.init();

  // Optional dev-only web-preview jump params (?universe=2 or ?level=19, ?unlock=1)
  if (!store.isNative && import.meta.env.DEV) {
    const params = new URLSearchParams(window.location.search);
    if (params.get('unlock') === '1') {
      await store.purchaseFullUnlock();
    }
    const uParam = parseInt(params.get('universe') || '', 10);
    const lParam = parseInt(params.get('level') || '', 10);
    let jumpIdx = null;
    if (!Number.isNaN(lParam) && lParam >= 1 && lParam <= CONSTELLATIONS.length) {
      jumpIdx = lParam - 1;
    } else if (!Number.isNaN(uParam) && uParam >= 1 && uParam <= UNIVERSES.length) {
      jumpIdx = (uParam - 1) * 18;
    }
    if (jumpIdx !== null && !store.isLevelLocked(jumpIdx)) {
      renderVoiceMenu();
      started = true;
      titleScreen.classList.add('hidden');
      hud.classList.remove('hidden');
      loadConstellation(jumpIdx, { save: true, warp: false });
      if (params.get('demo') === '1') {
        const hv = CONSTELLATIONS[jumpIdx].hintVel;
        if (hv) {
          physics.spawnMoon(hv.vx, hv.vz, true);
          for (let s = 0; s < 175; s++) physics.step(1 / 60, null);
          renderGateGems();
        }
      }
      if (params.get('map') === '1') {
        openUniverseMap();
      }
      requestAnimationFrame(animate);
      return;
    }
  }

  renderVoiceMenu();
  startTitleShowcase();
  requestAnimationFrame(animate);
})();
