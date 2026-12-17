// Persistent 4-Universe Progress & 1–3 Celestial Star Tracker for ORBIT
const PROGRESS_KEY = 'orbit_progress_v2';

class OrbitProgress {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            currentIdx: Number.isInteger(parsed.currentIdx) ? parsed.currentIdx : 0,
            stars: parsed.stars && typeof parsed.stars === 'object' ? parsed.stars : {},
          };
        }
      }
    } catch (_) {}
    return { currentIdx: 0, stars: {} };
  }

  _save() {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.data));
    } catch (_) {}
  }

  getCurrentIdx(maxIdx) {
    return Math.max(0, Math.min(maxIdx, this.data.currentIdx || 0));
  }

  setCurrentIdx(idx) {
    this.data.currentIdx = idx;
    this._save();
  }

  getStars(levelId) {
    return this.data.stars[levelId] || 0;
  }

  recordCompletion(levelId, earnedStars) {
    const prev = this.data.stars[levelId] || 0;
    if (earnedStars > prev) {
      this.data.stars[levelId] = earnedStars;
      this._save();
    }
    return this.data.stars[levelId];
  }

  getUniverseStats(levelsInUniverse) {
    let earned = 0;
    let completed = 0;
    for (const lv of levelsInUniverse) {
      const s = this.data.stars[lv.id] || 0;
      earned += s;
      if (s > 0) completed++;
    }
    return {
      earned,
      maxStars: levelsInUniverse.length * 3,
      completed,
      total: levelsInUniverse.length,
    };
  }

  getTotalStars() {
    return Object.values(this.data.stars).reduce((a, b) => a + b, 0);
  }
}

export const progress = new OrbitProgress();
