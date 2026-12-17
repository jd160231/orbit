// Precision Velocity-Verlet N-Body Orbital Physics & Smart Hint Solver for ORBIT
// Supports: Planets, Suns, Black Holes, Sapphire Pulsars (Repulsors), Obsidian Asteroids,
// Paired Wormhole Portals, Comet Boost Rings, and Ordered Harmonic Sequence Gates!

const MOON_RADIUS = 0.22;
const MAX_ESCAPE_R = 16.0;
const MAX_LAUNCH_SPEED = 6.5;

export function computePullVelocity(startPt, currPt) {
  if (!startPt || !currPt) return null;
  // Tactile pull-back slingshot (pull opposite desired launch direction)
  const dx = startPt.x - currPt.x;
  const dz = startPt.z - currPt.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.28) return null;
  const speed = Math.min(MAX_LAUNCH_SPEED, len * 0.85);
  return {
    vx: (dx / len) * speed,
    vz: (dz / len) * speed,
    power: speed / MAX_LAUNCH_SPEED,
    pullVec: { x: -dx, z: -dz },
  };
}

export class OrbitPhysics {
  constructor() {
    this.level = null;
    this.moons = [];
    this.gates = [];
    this.portals = [];
    this.boosters = [];
    this.harmonized = false;
    this.shotsFired = 0;
  }

  loadLevel(level) {
    this.level = level;
    this.moons = [];
    this.gates = level.gates.map((g, idx) => ({
      ...g,
      idx,
      order: level.ordered ? idx + 1 : null,
      lit: false,
      pulse: 0,
    }));
    this.portals = (level.portals || []).map((p, idx) => ({ ...p, idx, pulse: 0 }));
    this.boosters = (level.boosters || []).map((b, idx) => ({ ...b, idx, pulse: 0 }));
    this.harmonized = false;
    this.shotsFired = 0;
  }

  nextRequiredGateIdx() {
    if (!this.level?.ordered) return -1;
    for (const g of this.gates) {
      if (!g.lit) return g.idx;
    }
    return -1;
  }

  computeEarnedStars() {
    if (this.shotsFired <= 1) return 3;
    if (this.shotsFired <= 2) return 2;
    return 1;
  }

  accelAt(x, z) {
    let ax = 0;
    let az = 0;
    for (const body of this.level.bodies) {
      const dx = body.x - x;
      const dz = body.z - z;
      const soft = body.type === 'pulsar' ? 0.35 : 0.14;
      const rSq = dx * dx + dz * dz + soft;
      const r = Math.sqrt(rSq);
      const sign = body.type === 'pulsar' ? -1 : 1;
      const a = (sign * body.mass) / rSq;
      ax += (dx / r) * a;
      az += (dz / r) * a;
    }
    return { ax, az };
  }

  predict(vx, vz, steps = 380, dt = 0.03) {
    const lv = this.level;
    let x = lv.launch.x;
    let z = lv.launch.z;
    let cvx = vx;
    let cvz = vz;
    let portalCd = 0;
    const boosterCds = (lv.boosters || []).map(() => 0);

    const pts = [{ x, z }];
    const hitGates = new Set();
    let nextSeq = lv.ordered ? this.gates.findIndex((g) => !g.lit) : -1;
    if (lv.ordered && nextSeq < 0) nextSeq = this.gates.length;

    let crashed = false;
    let escaped = false;

    for (let i = 0; i < steps; i++) {
      if (portalCd > 0) portalCd -= dt;
      for (let bi = 0; bi < boosterCds.length; bi++) {
        if (boosterCds[bi] > 0) boosterCds[bi] -= dt;
      }

      const a1 = this.accelAt(x, z);
      x += cvx * dt + 0.5 * a1.ax * dt * dt;
      z += cvz * dt + 0.5 * a1.az * dt * dt;
      const a2 = this.accelAt(x, z);
      cvx += 0.5 * (a1.ax + a2.ax) * dt;
      cvz += 0.5 * (a1.az + a2.az) * dt;

      // Comet Boost Rings
      if (lv.boosters) {
        for (let bi = 0; bi < lv.boosters.length; bi++) {
          if (boosterCds[bi] > 0) continue;
          const b = lv.boosters[bi];
          if (Math.hypot(x - b.x, z - b.z) < (b.r || 0.88)) {
            const mult = b.mult || 1.28;
            cvx *= mult;
            cvz *= mult;
            const spd = Math.hypot(cvx, cvz);
            if (spd > 7.4) {
              cvx = (cvx / spd) * 7.4;
              cvz = (cvz / spd) * 7.4;
            }
            boosterCds[bi] = 1.6;
          }
        }
      }

      // Wormhole teleportation
      if (portalCd <= 0 && lv.portals) {
        for (const p of lv.portals) {
          const pr = p.r || 0.78;
          if (Math.hypot(x - p.ax, z - p.az) < pr) {
            x = p.bx; z = p.bz; portalCd = 0.55;
            pts.push({ x, z, jump: true });
            break;
          } else if (Math.hypot(x - p.bx, z - p.bz) < pr) {
            x = p.ax; z = p.az; portalCd = 0.55;
            pts.push({ x, z, jump: true });
            break;
          }
        }
      }

      pts.push({ x, z });

      // Collisions
      for (const b of lv.bodies) {
        if (Math.hypot(x - b.x, z - b.z) < b.r + MOON_RADIUS * 0.72) {
          crashed = true;
          break;
        }
      }
      if (!crashed && lv.obstacles) {
        for (const o of lv.obstacles) {
          if (Math.hypot(x - o.x, z - o.z) < o.r + MOON_RADIUS * 0.78) {
            crashed = true;
            break;
          }
        }
      }
      if (crashed) break;
      if (Math.hypot(x, z) > MAX_ESCAPE_R) {
        escaped = true;
        break;
      }

      // Harmonic Gates (ordered or unordered)
      for (const g of this.gates) {
        if (Math.hypot(x - g.x, z - g.z) < g.r) {
          if (lv.ordered) {
            if (g.idx === nextSeq) {
              hitGates.add(g.idx);
              nextSeq++;
            }
          } else {
            hitGates.add(g.idx);
          }
        }
      }
    }

    return { pts, hitGates, crashed, escaped };
  }

  spawnMoon(vx, vz, countShot = true) {
    if (countShot) this.shotsFired++;
    if (this.moons.length >= 6) this.moons.shift();
    const m = {
      x: this.level.launch.x,
      z: this.level.launch.z,
      vx,
      vz,
      alive: true,
      portalCd: 0,
      boosterCooldowns: new Map(),
      trail: [{ x: this.level.launch.x, z: this.level.launch.z }],
      gateCooldowns: new Map(),
    };
    this.moons.push(m);
    return m;
  }

  clearMoons() {
    this.moons = [];
    for (const g of this.gates) {
      g.lit = false;
      g.pulse = 0;
    }
    for (const b of this.boosters) {
      b.pulse = 0;
    }
    this.harmonized = false;
    this.shotsFired = 0;
  }

  step(dt, cb = null) {
    if (!this.level) return;
    const cdt = Math.min(dt, 0.033);
    const sub = 6;
    const sdt = cdt / sub;

    for (const g of this.gates) {
      if (g.pulse > 0) g.pulse = Math.max(0, g.pulse - cdt * 1.9);
    }
    for (const p of this.portals) {
      if (p.pulse > 0) p.pulse = Math.max(0, p.pulse - cdt * 2.2);
    }
    for (const b of this.boosters) {
      if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - cdt * 2.1);
    }

    for (const m of this.moons) {
      if (!m.alive) continue;
      if (m.portalCd > 0) m.portalCd = Math.max(0, m.portalCd - cdt);
      for (const [k, v] of m.gateCooldowns) {
        if (v > 0) m.gateCooldowns.set(k, v - cdt);
      }
      for (const [k, v] of m.boosterCooldowns) {
        if (v > 0) m.boosterCooldowns.set(k, v - cdt);
      }

      for (let i = 0; i < sub; i++) {
        const a1 = this.accelAt(m.x, m.z);
        m.x += m.vx * sdt + 0.5 * a1.ax * sdt * sdt;
        m.z += m.vz * sdt + 0.5 * a1.az * sdt * sdt;
        const a2 = this.accelAt(m.x, m.z);
        m.vx += 0.5 * (a1.ax + a2.ax) * sdt;
        m.vz += 0.5 * (a1.az + a2.az) * sdt;

        // Comet Boost Rings
        if (this.boosters.length > 0) {
          for (const b of this.boosters) {
            if ((m.boosterCooldowns.get(b.idx) || 0) <= 0 && Math.hypot(m.x - b.x, m.z - b.z) < (b.r || 0.88)) {
              const mult = b.mult || 1.28;
              m.vx *= mult;
              m.vz *= mult;
              const spd = Math.hypot(m.vx, m.vz);
              if (spd > 7.4) {
                m.vx = (m.vx / spd) * 7.4;
                m.vz = (m.vz / spd) * 7.4;
              }
              m.boosterCooldowns.set(b.idx, 1.6);
              b.pulse = 1.0;
              cb?.onBoost?.(m, b);
            }
          }
        }

        // Wormhole warp
        if (m.portalCd <= 0 && this.portals.length > 0) {
          for (const p of this.portals) {
            const pr = p.r || 0.78;
            if (Math.hypot(m.x - p.ax, m.z - p.az) < pr) {
              m.x = p.bx; m.z = p.bz; m.portalCd = 0.55;
              p.pulse = 1.0;
              m.trail = [{ x: m.x, z: m.z }];
              cb?.onPortal?.(m, p, true);
              break;
            } else if (Math.hypot(m.x - p.bx, m.z - p.bz) < pr) {
              m.x = p.ax; m.z = p.az; m.portalCd = 0.55;
              p.pulse = 1.0;
              m.trail = [{ x: m.x, z: m.z }];
              cb?.onPortal?.(m, p, false);
              break;
            }
          }
        }

        // Collisions
        for (const b of this.level.bodies) {
          if (Math.hypot(m.x - b.x, m.z - b.z) < b.r + MOON_RADIUS * 0.72) {
            m.alive = false;
            cb?.onCrash?.(m, b);
            break;
          }
        }
        if (m.alive && this.level.obstacles) {
          for (const o of this.level.obstacles) {
            if (Math.hypot(m.x - o.x, m.z - o.z) < o.r + MOON_RADIUS * 0.78) {
              m.alive = false;
              cb?.onCrash?.(m, o);
              break;
            }
          }
        }
        if (!m.alive) break;
        if (Math.hypot(m.x, m.z) > MAX_ESCAPE_R + 1.5) {
          m.alive = false;
          break;
        }

        // Harmonic Gates
        for (const g of this.gates) {
          if ((m.gateCooldowns.get(g.idx) || 0) <= 0 && Math.hypot(m.x - g.x, m.z - g.z) < g.r) {
            m.gateCooldowns.set(g.idx, 1.35);

            if (this.level.ordered && !g.lit) {
              const req = this.nextRequiredGateIdx();
              if (g.idx !== req) {
                g.pulse = 0.35;
                cb?.onOutOfOrder?.(m, g);
                continue;
              }
            }

            const newlyLit = !g.lit;
            g.lit = true;
            g.pulse = 1.0;
            cb?.onGateHit?.(m, g, newlyLit);

            if (!this.harmonized && this.gates.every((x) => x.lit)) {
              this.harmonized = true;
              cb?.onHarmonized?.(this.computeEarnedStars());
            }
          }
        }
      }

      if (m.alive) {
        m.trail.push({ x: m.x, z: m.z });
        if (m.trail.length > 105) m.trail.shift();
      }
    }

    this.moons = this.moons.filter((m) => m.alive);
  }
}

export function findBestOrbitHint(physics) {
  const unlit = new Set(physics.gates.filter((g) => !g.lit).map((g) => g.idx));
  if (unlit.size === 0) return null;

  if (physics.level.hintVel) {
    const hv = physics.level.hintVel;
    const pr = physics.predict(hv.vx, hv.vz, 420, 0.03);
    let hits = 0;
    for (const id of unlit) if (pr.hitGates.has(id)) hits++;
    if (!pr.crashed && hits === unlit.size) {
      return { vx: hv.vx, vz: hv.vz, pts: pr.pts, hits };
    }
  }

  let best = null;
  let bestScore = -1;
  for (let ai = 0; ai < 72; ai++) {
    const a = (ai / 72) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let spd = 1.8; spd <= 5.4; spd += 0.3) {
      const vx = ca * spd;
      const vz = sa * spd;
      const pr = physics.predict(vx, vz, 380, 0.03);
      let hits = 0;
      for (const id of unlit) if (pr.hitGates.has(id)) hits++;
      if (hits === 0) continue;
      const score = hits * 100 + (pr.crashed ? -30 : 25) + (pr.escaped ? -10 : 15);
      if (score > bestScore) {
        bestScore = score;
        best = { vx, vz, pts: pr.pts, hits };
        if (hits === unlit.size && !pr.crashed && !pr.escaped) return best;
      }
    }
  }
  return best;
}
