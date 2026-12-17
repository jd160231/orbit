// 4-Voice Deep-Space Chime Synthesizer for ORBIT
// Built with iOS WKWebView playback audio reliability + lush cosmic reverb.
// Pure serene silence between chimes — every orbiting moon turns gravity into music.

const SCALES = {
  d_lydian:  [293.66, 329.63, 369.99, 415.30, 440.00, 493.88, 554.37, 587.33, 659.25, 739.99],
  f_maj9:    [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 523.25, 587.33, 659.25, 698.46],
  a_dorian:  [220.00, 246.94, 261.63, 293.66, 329.63, 369.99, 392.00, 440.00, 493.88, 523.25],
  eb_lydian: [311.13, 349.23, 392.00, 440.00, 466.16, 523.25, 587.33, 622.25, 698.46, 783.99],
  c_maj9:    [261.63, 293.66, 329.63, 392.00, 440.00, 493.88, 523.25, 587.33, 659.25, 783.99],
};

export const VOICES = [
  { id: 'celesta', name: 'Celesta' },
  { id: 'glass',   name: 'Glass Harp' },
  { id: 'bowl',    name: 'Tibetan Bowl' },
  { id: 'pad',     name: 'Warm Pad' },
];

// Minimal 1-sample silent WAV data URI for promoting iOS WKWebView audio session to playback
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export class OrbitSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.reverbSend = null;
    this.delaySend = null;
    this.muted = localStorage.getItem('orbit_muted') === '1';
    this.voice = localStorage.getItem('orbit_voice') || 'celesta';
    this.scaleName = 'd_lydian';
    this.silentAudio = null;
    this._setupVisibilityHandlers();
  }

  _setupVisibilityHandlers() {
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      } else if (!this.muted) {
        this.ctx.resume().catch(() => {});
      }
    });
  }

  _promoteAudioSession() {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
        navigator.audioSession.type = 'playback';
      }
    } catch (_) {}

    if (!this.silentAudio) {
      try {
        const el = document.createElement('audio');
        el.src = SILENT_WAV;
        el.loop = true;
        el.playsInline = true;
        el.setAttribute('playsinline', '');
        el.volume = 0.001;
        this.silentAudio = el;
      } catch (_) {}
    }
    if (this.silentAudio && this.silentAudio.paused) {
      this.silentAudio.play().catch(() => {});
    }
  }

  unlock() {
    this._promoteAudioSession();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;

      // Soft master limiter/compressor so chords never clip
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.01;
      comp.release.value = 0.25;

      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      // Lush cathedral deep-space stereo reverb
      const convolver = this.ctx.createConvolver();
      convolver.buffer = this._makeImpulseResponse(3.8, 2.4);
      const revGain = this.ctx.createGain();
      revGain.gain.value = 0.44;
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.connect(convolver);
      convolver.connect(revGain);
      revGain.connect(this.master);

      // Subtle warm cosmic delay echo
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.42;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.28;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1800;
      const delOut = this.ctx.createGain();
      delOut.gain.value = 0.22;

      this.delaySend = this.ctx.createGain();
      this.delaySend.connect(delay);
      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(delOut);
      delOut.connect(this.master);
    }

    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
  }

  _makeImpulseResponse(duration, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28; // warm velvet tail
        data[i] = lp * env;
      }
    }
    return buf;
  }

  setScale(scaleName) {
    if (SCALES[scaleName]) this.scaleName = scaleName;
  }

  setVoice(voiceId) {
    if (!VOICES.some((v) => v.id === voiceId)) return;
    this.voice = voiceId;
    localStorage.setItem('orbit_voice', voiceId);
    this.unlock();
    this.playChime(2, 0.55);
  }

  setMuted(muted) {
    this.muted = !!muted;
    localStorage.setItem('orbit_muted', this.muted ? '1' : '0');
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    if (!this.muted) this.unlock();
    return this.muted;
  }

  _freq(noteIdx) {
    const sc = SCALES[this.scaleName] || SCALES.d_lydian;
    const idx = ((noteIdx % sc.length) + sc.length) % sc.length;
    return sc[idx];
  }

  playLaunch(power = 0.5) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 155 + power * 95;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g);
    g.connect(this.master);
    g.connect(this.reverbSend);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  playPortal() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(340, t);
    osc1.frequency.exponentialRampToValueAtTime(680, t + 0.28);
    osc2.frequency.setValueAtTime(510, t);
    osc2.frequency.exponentialRampToValueAtTime(340, t + 0.34);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.1, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.reverbSend);
    g.connect(this.master);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.46);
    osc2.stop(t + 0.46);
  }

  playDissolve() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(68, t + 0.28);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.08, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  playBoost() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.24);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    osc.connect(g);
    g.connect(this.master);
    g.connect(this.reverbSend);
    osc.start(t);
    osc.stop(t + 0.42);
  }

  playSoftSkip() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(185, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  playWarp() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.48);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.56);
    osc.connect(g);
    g.connect(this.reverbSend);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  playChime(noteIdx, gainScale = 0.65) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const freq = this._freq(noteIdx);
    const t = this.ctx.currentTime;

    if (this.voice === 'glass') {
      this._playGlassHarp(freq, t, gainScale);
    } else if (this.voice === 'bowl') {
      this._playTibetanBowl(freq, t, gainScale);
    } else if (this.voice === 'pad') {
      this._playWarmPad(freq, t, gainScale);
    } else {
      this._playCelesta(freq, t, gainScale);
    }
  }

  _playCelesta(freq, t, vol) {
    const partials = [
      { mult: 1.0, amp: 0.22 * vol, dur: 2.3 },
      { mult: 2.0, amp: 0.085 * vol, dur: 1.45 },
      { mult: 3.01, amp: 0.028 * vol, dur: 0.85 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p.mult, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p.amp, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);
      osc.connect(g);
      g.connect(this.master);
      g.connect(this.reverbSend);
      g.connect(this.delaySend);
      osc.start(t);
      osc.stop(t + p.dur + 0.06);
    }
  }

  _playGlassHarp(freq, t, vol) {
    const partials = [
      { mult: 1.0, amp: 0.19 * vol, dur: 2.9 },
      { mult: 2.0, amp: 0.055 * vol, dur: 2.1 },
      { mult: 4.02, amp: 0.018 * vol, dur: 1.1 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p.mult, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p.amp, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);
      osc.connect(g);
      g.connect(this.master);
      g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + p.dur + 0.08);
    }
  }

  _playTibetanBowl(freq, t, vol) {
    const f = freq * 0.5;
    const partials = [
      { mult: 1.0, amp: 0.22 * vol, dur: 4.2 },
      { mult: 1.004, amp: 0.11 * vol, dur: 3.8 }, // serene binaural beat shimmer
      { mult: 2.756, amp: 0.045 * vol, dur: 2.6 },
    ];
    for (const p of partials) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * p.mult, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p.amp, t + 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);
      osc.connect(g);
      g.connect(this.master);
      g.connect(this.reverbSend);
      osc.start(t);
      osc.stop(t + p.dur + 0.08);
    }
  }

  _playWarmPad(freq, t, vol) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + 3.2);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16 * vol, t + 0.32);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);

    filter.connect(g);
    g.connect(this.master);
    g.connect(this.reverbSend);

    for (const det of [-5, 5]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.5, t);
      osc.detune.setValueAtTime(det, t);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + 3.5);
    }
  }

  playHarmonizedChord() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    // Gentle ascending cosmic arpeggio swell
    const chordNotes = [0, 2, 4, 7, 9];
    chordNotes.forEach((n, idx) => {
      setTimeout(() => {
        this.playChime(n, 0.56);
      }, idx * 145);
    });
  }
}
