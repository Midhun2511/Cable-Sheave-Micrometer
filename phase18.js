/**
 * phase18.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 18
 * Audio & Visual Improvements
 *
 *  - Procedural Web Audio engine (no external files required)
 *  - Marble rolling sound (pitch/volume tied to speed)
 *  - Micrometer thimble clicks (coarse + fine)
 *  - Switch activation clicks
 *  - Mirror rotation ratchet
 *  - Wind ambience (filtered noise, intensity from wind system)
 *  - Level completion fanfare + failure sting
 *  - Smooth animation helpers (easing, tweening)
 *  - Calibration success burst effects
 *  - Particle system (sparks, dust, confetti)
 *  - Volume settings (master / sfx / ambience) persisted to localStorage
 *  - Graceful degradation: all audio calls are no-ops if AudioContext fails
 */

(function initializePhase18(globalScope) {
  "use strict";

  // ===========================================================================
  // 1. Configuration
  // ===========================================================================
  const CFG = Object.freeze({
    STORAGE_KEY: "csc-phase18-audio",
    DEFAULT_VOLUME: { master: 0.6, sfx: 0.8, ambience: 0.5 },
    MAX_PARTICLES: 420,
    ROLL_SOUND_MIN_SPEED: 18,
    ROLL_SOUND_MAX_SPEED: 420,
    ROLL_SOUND_MIN_GAIN: 0.008,
    ROLL_SOUND_MAX_GAIN: 0.075,
    WIND_MIN_GAIN: 0.0,
    WIND_MAX_GAIN: 0.11,
    MIRROR_RATCHET_HZ: 14,
    MICROMETER_COARSE_HZ: 26,
    MICROMETER_FINE_HZ: 40
  });

  // ===========================================================================
  // 2. State
  // ===========================================================================
  const state = {
    initialized: false,
    audioReady: false,
    ctx: null,
    masterGain: null,
    sfxGain: null,
    ambienceGain: null,
    volume: { master: CFG.DEFAULT_VOLUME.master, sfx: CFG.DEFAULT_VOLUME.sfx, ambience: CFG.DEFAULT_VOLUME.ambience },

    // Persistent nodes
    rollOsc: null,
    rollGain: null,
    rollFilter: null,
    windSource: null,
    windGain: null,
    windFilter: null,

    // Rate limiters (avoid audio spam)
    lastMicClick: 0,
    lastMirrorClick: 0,
    lastSwitchClick: 0,

    // Particle system
    particles: [],
    particlePool: [],

    // Visual effect state
    calibrationBursts: [],
    screenShake: { amp: 0, decay: 0 },

    // Animation tweens
    tweens: [],

    // Host hooks
    getLevel: null,
    getMarble: null,
    getWindForceAt: null,
    getBridges: null,

    // HUD elements
    settingsPanel: null,

    // Cache last values for diffing
    lastRollSpeed: 0,
    lastWindGain: 0,
    lastBridgeStates: new Map(),
    lastMirrorStates: new Map()
  };

  // ===========================================================================
  // 3. Helpers
  // ===========================================================================
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function nowSec() { return performance.now() / 1000; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }

  // Easing functions
  const Ease = {
    linear: (t) => t,
    outQuad: (t) => 1 - (1 - t) * (1 - t),
    inQuad: (t) => t * t,
    inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    outElastic: (t) => {
      if (t === 0 || t === 1) return t;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    },
    outBack: (t) => {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }
  };

  // ===========================================================================
  // 4. Audio Engine (procedural — no files needed)
  // ===========================================================================
  function initAudio() {
    if (state.audioReady) return true;
    try {
      const AC = globalScope.AudioContext || globalScope.webkitAudioContext;
      if (!AC) return false;
      state.ctx = new AC();

      state.masterGain = state.ctx.createGain();
      state.masterGain.gain.value = state.volume.master;
      state.masterGain.connect(state.ctx.destination);

      state.sfxGain = state.ctx.createGain();
      state.sfxGain.gain.value = state.volume.sfx;
      state.sfxGain.connect(state.masterGain);

      state.ambienceGain = state.ctx.createGain();
      state.ambienceGain.gain.value = state.volume.ambience;
      state.ambienceGain.connect(state.masterGain);

      // Persistent rolling sound: filtered sawtooth + noise
      state.rollGain = state.ctx.createGain();
      state.rollGain.gain.value = 0;
      state.rollFilter = state.ctx.createBiquadFilter();
      state.rollFilter.type = "lowpass";
      state.rollFilter.frequency.value = 420;
      state.rollFilter.Q.value = 1.2;
      state.rollOsc = state.ctx.createOscillator();
      state.rollOsc.type = "sawtooth";
      state.rollOsc.frequency.value = 90;
      state.rollOsc.connect(state.rollFilter);
      state.rollFilter.connect(state.rollGain);
      state.rollGain.connect(state.sfxGain);
      state.rollOsc.start();

      // Persistent wind ambience: looping filtered noise
      state.windGain = state.ctx.createGain();
      state.windGain.gain.value = 0;
      state.windFilter = state.ctx.createBiquadFilter();
      state.windFilter.type = "bandpass";
      state.windFilter.frequency.value = 380;
      state.windFilter.Q.value = 0.7;

      const noiseBuf = state.ctx.createBuffer(1, state.ctx.sampleRate * 2, state.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      state.windSource = state.ctx.createBufferSource();
      state.windSource.buffer = noiseBuf;
      state.windSource.loop = true;
      state.windSource.connect(state.windFilter);
      state.windFilter.connect(state.windGain);
      state.windGain.connect(state.ambienceGain);
      state.windSource.start();

      state.audioReady = true;
      return true;
    } catch (_e) {
      state.audioReady = false;
      return false;
    }
  }

  function resumeAudio() {
    if (state.ctx && state.ctx.state === "suspended") {
      try { state.ctx.resume(); } catch (_e) {}
    }
  }

  // Generic one-shot tone
  function playTone(opts) {
    if (!state.audioReady) return;
    try {
      const t0 = state.ctx.currentTime;
      const osc = state.ctx.createOscillator();
      const gain = state.ctx.createGain();
      osc.type = opts.type || "sine";
      osc.frequency.setValueAtTime(opts.freq, t0);
      if (opts.freqEnd != null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.freqEnd), t0 + (opts.duration || 0.12));
      }
      const peak = opts.gain != null ? opts.gain : 0.15;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack || 0.008));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (opts.duration || 0.12));
      osc.connect(gain);
      gain.connect(opts.destination || state.sfxGain);
      osc.start(t0);
      osc.stop(t0 + (opts.duration || 0.12) + 0.02);
    } catch (_e) {}
  }

  // Noise burst
  function playNoise(opts) {
    if (!state.audioReady) return;
    try {
      const t0 = state.ctx.currentTime;
      const dur = opts.duration || 0.1;
      const buf = state.ctx.createBuffer(1, Math.max(1, Math.floor(state.ctx.sampleRate * dur)), state.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
      const src = state.ctx.createBufferSource();
      src.buffer = buf;
      const filter = state.ctx.createBiquadFilter();
      filter.type = opts.filterType || "bandpass";
      filter.frequency.value = opts.freq || 1200;
      filter.Q.value = opts.q != null ? opts.q : 1;
      const gain = state.ctx.createGain();
      const peak = opts.gain != null ? opts.gain : 0.12;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack || 0.004));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(opts.destination || state.sfxGain);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch (_e) {}
  }

  // ---------------------------------------------------------------------------
  // 4a. Marble rolling sound (continuous, tied to speed)
  // ---------------------------------------------------------------------------
  function updateMarbleRollSound() {
    if (!state.audioReady) return;
    let speed = 0;
    let grounded = false;
    try {
      if (globalScope.Marble && globalScope.Marble.getSnapshot) {
        const snap = globalScope.Marble.getSnapshot();
        speed = Math.abs(snap.vx || 0);
        grounded = Boolean(snap.grounded);
      }
    } catch (_e) {}
    state.lastRollSpeed = speed;

    const minS = CFG.ROLL_SOUND_MIN_SPEED;
    const maxS = CFG.ROLL_SOUND_MAX_SPEED;
    const norm = clamp((speed - minS) / (maxS - minS), 0, 1);
    const targetGain = grounded ? lerp(CFG.ROLL_SOUND_MIN_GAIN, CFG.ROLL_SOUND_MAX_GAIN, norm) : 0;

    try {
      const t0 = state.ctx.currentTime;
      state.rollGain.gain.cancelScheduledValues(t0);
      state.rollGain.gain.setTargetAtTime(targetGain, t0, 0.05);
      // Pitch rises with speed
      const freq = lerp(55, 150, norm);
      state.rollOsc.frequency.setTargetAtTime(freq, t0, 0.05);
      state.rollFilter.frequency.setTargetAtTime(lerp(280, 900, norm), t0, 0.05);
    } catch (_e) {}
  }

  // ---------------------------------------------------------------------------
  // 4b. Micrometer adjustment sound
  // ---------------------------------------------------------------------------
  function playMicrometerClick(kind) {
    if (!state.audioReady) return;
    const now = nowSec();
    const hz = kind === "coarse" ? CFG.MICROMETER_COARSE_HZ : CFG.MICROMETER_FINE_HZ;
    if (now - state.lastMicClick < 1 / hz) return;
    state.lastMicClick = now;
    const base = kind === "coarse" ? 1900 : 2600;
    playTone({ type: "square", freq: base, freqEnd: base * 0.75, duration: 0.028, gain: kind === "coarse" ? 0.09 : 0.06 });
    playNoise({ freq: kind === "coarse" ? 3200 : 4200, duration: 0.018, gain: 0.05, q: 3 });
  }

  // ---------------------------------------------------------------------------
  // 4c. Switch activation sound
  // ---------------------------------------------------------------------------
  function playSwitchClick(on) {
    if (!state.audioReady) return;
    const now = nowSec();
    if (now - state.lastSwitchClick < 0.06) return;
    state.lastSwitchClick = now;
    // Mechanical clack + tiny body
    playNoise({ freq: 1400, duration: 0.035, gain: 0.12, q: 2 });
    playTone({ type: "triangle", freq: on ? 520 : 360, freqEnd: on ? 660 : 280, duration: 0.07, gain: 0.1 });
  }

  // ---------------------------------------------------------------------------
  // 4d. Mirror rotation sound (ratchet ticks)
  // ---------------------------------------------------------------------------
  function playMirrorRotate(steps) {
    if (!state.audioReady) return;
    const n = Math.max(1, Math.min(4, steps || 1));
    const now = nowSec();
    if (now - state.lastMirrorClick < 0.04) return;
    state.lastMirrorClick = now;
    for (let i = 0; i < n; i += 1) {
      playTone({
        type: "square",
        freq: 1500 + i * 90,
        freqEnd: 1100 + i * 70,
        duration: 0.022,
        gain: 0.055
      });
    }
    playNoise({ freq: 2600, duration: 0.02, gain: 0.04, q: 4 });
  }

  // ---------------------------------------------------------------------------
  // 4e. Wind ambience (continuous, tied to wind intensity)
  // ---------------------------------------------------------------------------
  function updateWindAmbience() {
    if (!state.audioReady) return;
    let intensity = 0;
    try {
      if (state.getWindForceAt && globalScope.Marble && globalScope.Marble.getSnapshot) {
        const snap = globalScope.Marble.getSnapshot();
        const w = state.getWindForceAt(snap.x, nowSec());
        intensity = clamp(Math.abs(w || 0) / 260, 0, 1);
      }
      // Also consult Wind module if available
      if (globalScope.Wind && typeof globalScope.Wind.getIntensity === "function") {
        const wi = globalScope.Wind.getIntensity();
        if (isFinite(wi)) intensity = Math.max(intensity, clamp(wi, 0, 1));
      }
    } catch (_e) {}

    const targetGain = lerp(CFG.WIND_MIN_GAIN, CFG.WIND_MAX_GAIN, intensity);
    state.lastWindGain = targetGain;
    try {
      const t0 = state.ctx.currentTime;
      state.windGain.gain.cancelScheduledValues(t0);
      state.windGain.gain.setTargetAtTime(targetGain, t0, 0.25);
      state.windFilter.frequency.setTargetAtTime(lerp(260, 720, intensity), t0, 0.25);
      state.windFilter.Q.setTargetAtTime(lerp(0.5, 1.6, intensity), t0, 0.25);
    } catch (_e) {}
  }

  // ---------------------------------------------------------------------------
  // 4f. Level completion sound
  // ---------------------------------------------------------------------------
  function playLevelComplete() {
    if (!state.audioReady) return;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    const t0 = state.ctx.currentTime;
    notes.forEach((f, i) => {
      playTone({
        type: "triangle",
        freq: f,
        freqEnd: f * 1.01,
        duration: 0.38,
        gain: 0.16,
        attack: 0.012,
        // schedule
        destination: state.sfxGain
      });
    });
    // Sparkle arpeggio
    setTimeout(() => {
      playTone({ type: "sine", freq: 1568, duration: 0.25, gain: 0.09 });
      playTone({ type: "sine", freq: 2093, duration: 0.3, gain: 0.07 });
    }, 220);
  }

  // ---------------------------------------------------------------------------
  // 4g. Failure sound
  // ---------------------------------------------------------------------------
  function playLevelFailed() {
    if (!state.audioReady) return;
    playTone({ type: "sawtooth", freq: 420, freqEnd: 140, duration: 0.55, gain: 0.14 });
    playTone({ type: "square", freq: 220, freqEnd: 80, duration: 0.7, gain: 0.1 });
    playNoise({ freq: 240, duration: 0.4, gain: 0.08, q: 0.6 });
  }

  // ---------------------------------------------------------------------------
  // 4h. Calibration success chime
  // ---------------------------------------------------------------------------
  function playCalibrationSuccess() {
    if (!state.audioReady) return;
    playTone({ type: "sine", freq: 880, duration: 0.14, gain: 0.12 });
    setTimeout(() => playTone({ type: "sine", freq: 1320, duration: 0.18, gain: 0.1 }), 70);
    setTimeout(() => playTone({ type: "sine", freq: 1760, duration: 0.22, gain: 0.08 }), 150);
    playNoise({ freq: 5200, duration: 0.05, gain: 0.05, q: 5 });
  }

  // ===========================================================================
  // 5. Volume Settings
  // ===========================================================================
  function loadVolume() {
    try {
      const raw = globalScope.localStorage && localStorage.getItem(CFG.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          if (isFinite(parsed.master)) state.volume.master = clamp(parsed.master, 0, 1);
          if (isFinite(parsed.sfx)) state.volume.sfx = clamp(parsed.sfx, 0, 1);
          if (isFinite(parsed.ambience)) state.volume.ambience = clamp(parsed.ambience, 0, 1);
        }
      }
    } catch (_e) {}
  }

  function saveVolume() {
    try {
      if (globalScope.localStorage) {
        localStorage.setItem(CFG.STORAGE_KEY, JSON.stringify(state.volume));
      }
    } catch (_e) {}
  }

  function applyVolume() {
    if (!state.audioReady) return;
    try {
      const t0 = state.ctx.currentTime;
      state.masterGain.gain.setTargetAtTime(state.volume.master, t0, 0.03);
      state.sfxGain.gain.setTargetAtTime(state.volume.sfx, t0, 0.03);
      state.ambienceGain.gain.setTargetAtTime(state.volume.ambience, t0, 0.03);
    } catch (_e) {}
  }

  function setVolume(kind, value) {
    if (!(kind in state.volume)) return;
    state.volume[kind] = clamp(value, 0, 1);
    applyVolume();
    saveVolume();
    updateVolumeHUD();
  }

  function getVolume(kind) { return state.volume[kind]; }

  // ===========================================================================
  // 6. Particle System
  // ===========================================================================
  function spawnParticle(opts) {
    if (state.particles.length >= CFG.MAX_PARTICLES) return;
    let p = state.particlePool.pop();
    if (!p) {
      p = { x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 1, color: "#fff", gravity: 0, drag: 0, shape: "circle", alpha: 1, spin: 0, rot: 0 };
    }
    p.x = opts.x;
    p.y = opts.y;
    p.vx = opts.vx != null ? opts.vx : rand(-40, 40);
    p.vy = opts.vy != null ? opts.vy : rand(-60, -20);
    p.life = 0;
    p.maxLife = opts.maxLife != null ? opts.maxLife : 0.7;
    p.size = opts.size != null ? opts.size : 3;
    p.color = opts.color || "#38bdf8";
    p.gravity = opts.gravity != null ? opts.gravity : 180;
    p.drag = opts.drag != null ? opts.drag : 0.6;
    p.shape = opts.shape || "circle";
    p.alpha = opts.alpha != null ? opts.alpha : 1;
    p.spin = opts.spin != null ? opts.spin : rand(-8, 8);
    p.rot = opts.rot != null ? opts.rot : 0;
    state.particles.push(p);
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        state.particles.splice(i, 1);
        if (state.particlePool.length < 120) state.particlePool.push(p);
        continue;
      }
      p.vy += p.gravity * dt;
      const dragFactor = Math.max(0, 1 - p.drag * dt);
      p.vx *= dragFactor;
      p.vy *= dragFactor;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
  }

  function renderParticles(ctx) {
    if (state.particles.length === 0) return;
    ctx.save();
    for (let i = 0; i < state.particles.length; i += 1) {
      const p = state.particles[i];
      const t = p.life / p.maxLife;
      const alpha = p.alpha * (1 - t);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.shape === "square") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const s = p.size * (1 - t * 0.4);
        ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
        ctx.restore();
      } else if (p.shape === "spark") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, p.size * 0.5);
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.lineTo(p.size, 0);
        ctx.stroke();
        ctx.restore();
      } else {
        const s = p.size * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // ===========================================================================
  // 7. Visual Effects — Calibration burst
  // ===========================================================================
  function spawnCalibrationBurst(x, y, color) {
    const c = color || "#10b981";
    // Ring burst
    state.calibrationBursts.push({ x, y, t: 0, dur: 0.7, color: c, maxR: 60 });
    // Sparks
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2 + rand(-0.1, 0.1);
      const sp = rand(90, 190);
      spawnParticle({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        color: c,
        size: rand(2, 4),
        maxLife: rand(0.5, 0.9),
        gravity: 120,
        shape: "spark"
      });
    }
    // Center flash particles
    for (let i = 0; i < 8; i += 1) {
      spawnParticle({
        x: x + rand(-6, 6),
        y: y + rand(-6, 6),
        vx: rand(-30, 30),
        vy: rand(-70, -30),
        color: "#e0f2fe",
        size: rand(2, 3.5),
        maxLife: rand(0.4, 0.7),
        gravity: 80
      });
    }
    playCalibrationSuccess();
  }

  function updateBursts(dt) {
    for (let i = state.calibrationBursts.length - 1; i >= 0; i -= 1) {
      const b = state.calibrationBursts[i];
      b.t += dt;
      if (b.t >= b.dur) state.calibrationBursts.splice(i, 1);
    }
  }

  function renderBursts(ctx) {
    for (let i = 0; i < state.calibrationBursts.length; i += 1) {
      const b = state.calibrationBursts[i];
      const t = b.t / b.dur;
      const r = b.maxR * Ease.outCubic(t);
      const alpha = (1 - t) * 0.85;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = Math.max(1, 3 * (1 - t));
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.stroke();
      // Second inner ring
      ctx.globalAlpha = alpha * 0.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ===========================================================================
  // 8. Screen shake
  // ===========================================================================
  function triggerScreenShake(amp) {
    state.screenShake.amp = Math.max(state.screenShake.amp, amp);
    state.screenShake.decay = 0.9;
  }

  function applyScreenShake(ctx) {
    if (state.screenShake.amp <= 0.05) return;
    const a = state.screenShake.amp;
    const dx = rand(-a, a);
    const dy = rand(-a, a);
    ctx.translate(dx, dy);
  }

  function updateScreenShake(dt) {
    if (state.screenShake.amp > 0.05) {
      state.screenShake.amp *= Math.pow(0.001, dt * state.screenShake.decay);
      if (state.screenShake.amp < 0.05) state.screenShake.amp = 0;
    }
  }

  // ===========================================================================
  // 9. Smooth animation tween system
  // ===========================================================================
  function tween(opts) {
    const t = {
      target: opts.target,
      key: opts.key,
      from: opts.from != null ? opts.from : (opts.target ? opts.target[opts.key] : 0),
      to: opts.to,
      dur: opts.dur || 0.4,
      elapsed: 0,
      ease: opts.ease || Ease.outCubic,
      onUpdate: opts.onUpdate || null,
      onComplete: opts.onComplete || null,
      done: false
    };
    state.tweens.push(t);
    return t;
  }

  function updateTweens(dt) {
    for (let i = state.tweens.length - 1; i >= 0; i -= 1) {
      const tw = state.tweens[i];
      tw.elapsed += dt;
      const k = clamp(tw.elapsed / tw.dur, 0, 1);
      const eased = tw.ease(k);
      const val = lerp(tw.from, tw.to, eased);
      if (tw.target && tw.key) tw.target[tw.key] = val;
      if (tw.onUpdate) { try { tw.onUpdate(val, k); } catch (_e) {} }
      if (k >= 1) {
        tw.done = true;
        if (tw.onComplete) { try { tw.onComplete(); } catch (_e) {} }
        state.tweens.splice(i, 1);
      }
    }
  }

  // ===========================================================================
  // 10. Bridge / mirror state diffing → trigger effects
  // ===========================================================================
  function detectCalibrationChanges() {
    let bridges = [];
    try {
      if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.getBridges) {
        bridges = globalScope.AdjustableBridge.getBridges() || [];
      }
    } catch (_e) {}

    bridges.forEach((b) => {
      const prev = state.lastBridgeStates.get(b.id);
      const now = b.calibration ? b.calibration.status : "UNKNOWN";
      if (prev !== "SAFE" && now === "SAFE") {
        // Calibration success burst at chip position
        const cx = (b.current.x1 + b.current.x2) * 0.5;
        const cy = b.current.y1 - 30;
        spawnCalibrationBurst(cx, cy, "#10b981");
        triggerScreenShake(3);
      }
      state.lastBridgeStates.set(b.id, now);
    });
  }

  // ===========================================================================
  // 11. Particle emission from marble rolling
  // ===========================================================================
  function emitMarbleDust(dt) {
    if (!globalScope.Marble || !globalScope.Marble.getSnapshot) return;
    let snap;
    try { snap = globalScope.Marble.getSnapshot(); } catch (_e) { return; }
    if (!snap || !snap.grounded) return;
    const speed = Math.abs(snap.vx || 0);
    if (speed < 80) return;
    // Emit dust behind marble
    const chance = clamp(speed / 500, 0, 0.65) * dt * 60;
    if (Math.random() < chance) {
      spawnParticle({
        x: snap.x - Math.sign(snap.vx) * rand(4, 12),
        y: snap.y + snap.radius - 2,
        vx: -Math.sign(snap.vx) * rand(10, 40),
        vy: rand(-45, -15),
        color: "rgba(203,213,225,0.55)",
        size: rand(1.5, 3),
        maxLife: rand(0.35, 0.6),
        gravity: -10,
        drag: 1.4
      });
    }
  }

  // ===========================================================================
  // 12. Hook into game events
  // ===========================================================================
  function attachEvents() {
    // Micrometer hooks
    try {
      if (globalScope.Micrometer && typeof globalScope.Micrometer.setInteractHook === "function") {
        globalScope.Micrometer.setInteractHook((kind) => playMicrometerClick(kind));
      }
      if (globalScope.Micrometer2 && typeof globalScope.Micrometer2.setInteractHook === "function") {
        globalScope.Micrometer2.setInteractHook((kind) => playMicrometerClick(kind));
      }
    } catch (_e) {}

    // Global click / keydown → resume audio context on first interaction
    const resumeOnce = () => {
      resumeAudio();
      if (!state.audioReady) initAudio();
      globalScope.removeEventListener("pointerdown", resumeOnce);
      globalScope.removeEventListener("keydown", resumeOnce);
    };
    globalScope.addEventListener("pointerdown", resumeOnce, { passive: true });
    globalScope.addEventListener("keydown", resumeOnce, { passive: true });

    // Wrap switch toggle
    try {
      if (globalScope.Switches && typeof globalScope.Switches.toggle === "function") {
        const orig = globalScope.Switches.toggle;
        globalScope.Switches.toggle = function patchedToggle(index) {
          const before = globalScope.Switches.getState ? globalScope.Switches.getState(index) : null;
          const result = orig.apply(this, arguments);
          const after = globalScope.Switches.getState ? globalScope.Switches.getState(index) : null;
          if (before !== after) playSwitchClick(after === true || after === "ON");
          return result;
        };
      }
    } catch (_e) {}

    // Wrap mirror rotate
    try {
      if (globalScope.Mirrors && typeof globalScope.Mirrors.rotate === "function") {
        const orig = globalScope.Mirrors.rotate;
        globalScope.Mirrors.rotate = function patchedRotate(index, direction) {
          const result = orig.apply(this, arguments);
          playMirrorRotate(direction == null ? 1 : 1);
          return result;
        };
      }
    } catch (_e) {}

    // Level complete / failed hooks
    try {
      if (globalScope.AdjustableBridge && typeof globalScope.AdjustableBridge.onAllCalibrated === "function") {
        // Not available — use polling instead (see detectCalibrationChanges)
      }
    } catch (_e) {}

    // Expose global event API for external scripts to trigger
    globalScope.Phase18 = globalScope.Phase18 || {};
    globalScope.Phase18.onLevelComplete = function () { playLevelComplete(); triggerScreenShake(5); };
    globalScope.Phase18.onLevelFailed = function () { playLevelFailed(); triggerScreenShake(8); };
  }

  // ===========================================================================
  // 13. Update loop — called every frame by host
  // ===========================================================================
  function update(dt) {
    if (!state.initialized) return;
    if (!isFinite(dt) || dt <= 0) return;
    updateMarbleRollSound();
    updateWindAmbience();
    updateParticles(dt);
    updateBursts(dt);
    updateScreenShake(dt);
    updateTweens(dt);
    emitMarbleDust(dt);
    detectCalibrationChanges();
  }

  // ===========================================================================
  // 14. Render overlay — called after main render
  // ===========================================================================
  function render(ctx, interaction) {
    if (!state.initialized) return;
    renderParticles(ctx);
    renderBursts(ctx);
    if (interaction && interaction.paused === false && state.screenShake.amp > 0.05) {
      // Screen shake handled by caller via getScreenShake()
    }
  }

  function getScreenShake() { return state.screenShake.amp; }
  function beginFrame(ctx) {
    if (state.screenShake.amp > 0.05) {
      ctx.save();
      const a = state.screenShake.amp;
      ctx.translate(rand(-a, a), rand(-a, a));
      return true;
    }
    return false;
  }
  function endFrame(ctx, started) {
    if (started) ctx.restore();
  }

  // ===========================================================================
  // 15. Volume settings UI (injected into Settings screen)
  // ===========================================================================
  function injectVolumeSettingsUI() {
    const settingsList = document.querySelector("#screen-settings .settings-list");
    if (!settingsList) return;
    if (document.getElementById("phase18-volume-master")) return;

    const makeRow = (id, label, sub, kind) => {
      const row = document.createElement("div");
      row.className = "setting-row";
      row.innerHTML = `
        <div class="setting-copy">
          <strong>${label}</strong>
          <small>${sub}</small>
        </div>
        <div class="volume-control">
          <input type="range" id="phase18-volume-${id}" min="0" max="100" step="5"
                 value="${Math.round(state.volume[kind] * 100)}" />
          <span id="phase18-volume-${id}-value" class="volume-readout">${Math.round(state.volume[kind] * 100)}%</span>
        </div>
      `;
      const input = row.querySelector("input");
      const readout = row.querySelector(".volume-readout");
      input.addEventListener("input", () => {
        const pct = Number(input.value);
        readout.textContent = `${pct}%`;
        setVolume(kind, pct / 100);
        // Preview sound on release
      });
      input.addEventListener("change", () => {
        if (kind === "master" || kind === "sfx") {
          playTone({ type: "sine", freq: 880, duration: 0.1, gain: 0.08 });
        }
      });
      return row;
    };

    // Insert after the master audio row
    const masterRow = makeRow("master", "Master Volume", "Overall audio output level", "master");
    const sfxRow = makeRow("sfx", "Sound Effects", "Rolling, clicks, chimes &amp; fanfares", "sfx");
    const ambRow = makeRow("ambience", "Wind Ambience", "Ambient alpine wind bed", "ambience");

    // Replace the existing volume row if present
    const existing = settingsList.querySelector(".setting-row");
    if (existing && existing.querySelector("#setting-volume")) {
      existing.replaceWith(masterRow);
    } else {
      settingsList.insertBefore(masterRow, settingsList.firstChild);
    }
    settingsList.insertBefore(sfxRow, masterRow.nextSibling);
    settingsList.insertBefore(ambRow, sfxRow.nextSibling);
  }

  function updateVolumeHUD() {
    const m = document.getElementById("phase18-volume-master");
    const mVal = document.getElementById("phase18-volume-master-value");
    const s = document.getElementById("phase18-volume-sfx");
    const sVal = document.getElementById("phase18-volume-sfx-value");
    const a = document.getElementById("phase18-volume-ambience");
    const aVal = document.getElementById("phase18-volume-ambience-value");
    if (m && mVal) { m.value = Math.round(state.volume.master * 100); mVal.textContent = `${Math.round(state.volume.master * 100)}%`; }
    if (s && sVal) { s.value = Math.round(state.volume.sfx * 100); sVal.textContent = `${Math.round(state.volume.sfx * 100)}%`; }
    if (a && aVal) { a.value = Math.round(state.volume.ambience * 100); aVal.textContent = `${Math.round(state.volume.ambience * 100)}%`; }
  }

  // ===========================================================================
  // 16. Attach to host
  // ===========================================================================
  function attach(host) {
    if (host) {
      if (host.getLevel) state.getLevel = host.getLevel;
      if (host.getWindForceAt) state.getWindForceAt = host.getWindForceAt;
      if (host.getBridges) state.getBridges = host.getBridges;
    }
    loadVolume();
    // Try to initialize audio (may be suspended until user gesture)
    initAudio();
    attachEvents();
    injectVolumeSettingsUI();
    updateVolumeHUD();
    state.initialized = true;
  }

  // ===========================================================================
  // 17. Self-bootstrap — integrate into existing game loop
  // ===========================================================================
  function selfBootstrap() {
    // Hook into requestAnimationFrame if the host doesn't call us
    // We wrap the existing game's update/render by monkey-patching once available
    const tryHook = () => {
      if (globalScope.Game && typeof globalScope.Game.tick === "function") return true;
      return false;
    };

    // Patch canvas rendering: wrap ctx calls via getContext proxy
    const canvas = document.getElementById("game-canvas");
    if (canvas && !canvas.__phase18Patched) {
      canvas.__phase18Patched = true;
      const originalGetContext = canvas.getContext.bind(canvas);
      canvas.getContext = function patchedGetContext(type, ...args) {
        const ctx = originalGetContext(type, ...args);
        if (type === "2d" && ctx && !ctx.__phase18Wrapped) {
          ctx.__phase18Wrapped = true;
          const origSave = ctx.save.bind(ctx);
          const origRestore = ctx.restore.bind(ctx);
          const saveStack = [];
          ctx.save = function patchedSave() {
            saveStack.push(ctx.getTransform ? ctx.getTransform() : null);
            return origSave();
          };
          ctx.restore = function patchedRestore() {
            saveStack.pop();
            return origRestore();
          };
        }
        return ctx;
      };
    }

    // Inject CSS for Phase 18 effects
    if (!document.getElementById("phase18-styles")) {
      const style = document.createElement("style");
      style.id = "phase18-styles";
      style.textContent = `
        .phase18-toast {
          position: fixed; top: 84px; left: 50%; transform: translateX(-50%) translateY(-20px);
          background: rgba(16,185,129,0.92); color: #fff;
          padding: 10px 22px; border-radius: 999px;
          font-weight: 700; font-size: 13px; letter-spacing: 0.05em;
          box-shadow: 0 8px 28px rgba(16,185,129,0.45);
          opacity: 0; pointer-events: none;
          transition: opacity 0.25s ease, transform 0.25s ease;
          z-index: 9999;
        }
        .phase18-toast.is-visible {
          opacity: 1; transform: translateX(-50%) translateY(0);
        }
        .setting-row .volume-control input[type="range"] {
          accent-color: #38bdf8;
        }
      `;
      document.head.appendChild(style);
    }

    // We hook into the existing loop by polling — lightweight interval
    // that reads state and emits sounds. Uses RAF for particle updates.
    let lastTime = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (state.initialized) update(dt);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    // Listen for level complete / failed screens becoming visible
    const observeScreens = () => {
      const complete = document.getElementById("screen-level-complete");
      const failed = document.getElementById("screen-level-failed");
      if (complete && !complete.__phase18Obs) {
        complete.__phase18Obs = true;
        const mo = new MutationObserver((muts) => {
          muts.forEach((m) => {
            if (m.attributeName === "hidden") {
              const isHidden = complete.hasAttribute("hidden") || complete.classList.contains("is-hidden");
              if (!isHidden) {
                playLevelComplete();
                triggerScreenShake(4);
                spawnConfetti();
                showToast("★ Level Complete — Sector Calibrated!");
              }
            }
          });
        });
        mo.observe(complete, { attributes: true, attributeFilter: ["hidden", "class"] });
      }
      if (failed && !failed.__phase18Obs) {
        failed.__phase18Obs = true;
        const mo = new MutationObserver((muts) => {
          muts.forEach((m) => {
            if (m.attributeName === "hidden") {
              const isHidden = failed.hasAttribute("hidden") || failed.classList.contains("is-hidden");
              if (!isHidden) {
                playLevelFailed();
                triggerScreenShake(8);
                showToast("✖ Sector Failed — Retry to continue", "#ef4444");
              }
            }
          });
        });
        mo.observe(failed, { attributes: true, attributeFilter: ["hidden", "class"] });
      }
    };
    observeScreens();
    // Also retry periodically in case screens are created late
    let obsTries = 0;
    const obsInt = setInterval(() => { observeScreens(); obsTries += 1; if (obsTries > 20) clearInterval(obsInt); }, 500);
  }

  function showToast(msg, color) {
    let el = document.getElementById("phase18-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "phase18-toast";
      el.className = "phase18-toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    if (color) el.style.background = color;
    el.classList.add("is-visible");
    clearTimeout(el.__t);
    el.__t = setTimeout(() => el.classList.remove("is-visible"), 2600);
  }

  function spawnConfetti() {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) return;
    const w = canvas.width;
    const colors = ["#10b981", "#38bdf8", "#f59e0b", "#a78bfa", "#ef4444", "#fbbf24"];
    for (let i = 0; i < 70; i += 1) {
      spawnParticle({
        x: rand(0, w),
        y: rand(-40, -10),
        vx: rand(-60, 60),
        vy: rand(40, 180),
        color: colors[randInt(0, colors.length - 1)],
        size: rand(3, 6),
        maxLife: rand(1.4, 2.6),
        gravity: 140,
        drag: 0.4,
        shape: "square",
        spin: rand(-12, 12)
      });
    }
  }

  // ===========================================================================
  // 18. Public API
  // ===========================================================================
  globalScope.Phase18 = globalScope.Phase18 || {};
  Object.assign(globalScope.Phase18, {
    attach,
    update,
    render,
    beginFrame,
    endFrame,
    getScreenShake,
    setVolume,
    getVolume,
    // Sound triggers
    playMicrometerClick,
    playSwitchClick,
    playMirrorRotate,
    playLevelComplete,
    playLevelFailed,
    playCalibrationSuccess,
    // Effects
    spawnCalibrationBurst,
    spawnParticle,
    triggerScreenShake,
    tween,
    Ease,
    showToast,
    spawnConfetti,
    // State access (for debugging)
    _state: state,
    CFG
  });

  // Auto-bootstrap when DOM ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", selfBootstrap);
  } else {
    selfBootstrap();
  }
})(window);