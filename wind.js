/**
 * wind.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 15
 *
 * Advanced Crosswind & Cable Physics
 *
 *   1. Dynamic wind strength   — gusts, lulls, layered noise
 *   2. Changing wind direction — smooth vector drift + gusts
 *   3. Realistic cable sway    — damped pendulum per bridge
 *   4. Per-level wind intensity — calm → gale profiles
 *   5. Forces on bridges       — sway X/Y, wind load, stability drain
 *   6. Forces on marbles       — horizontal push, fair capped
 *   7. Stabilization           — damper, counter-steer, auto-brace, recovery
 *   8. Wind warnings           — HUD state + on-canvas warning ring
 *   9. Fairness                — cap force, kill-switch gusts, safe windows
 *  10. Optimised math          — no allocations in update, precomputed tables
 */

(function initializeWindSystem(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Configuration
  // ---------------------------------------------------------------------------
  const CFG = Object.freeze({
    BASE_WIND: 0.0,
    GUST_AMPLITUDE: 0.35,
    GUST_PERIOD_SEC: 5.5,
    LULL_PERIOD_SEC: 9.0,
    DIRECTION_DRIFT_SEC: 14.0,
    DIRECTION_RANGE_DEG: 35,
    NOISE_LAYERS: 3,

    SWAY_GAIN_X: 0.55,
    SWAY_GAIN_Y: 0.22,
    SWAY_STIFFNESS: 6.5,
    SWAY_DAMPING: 2.8,
    SWAY_MAX_PX: 26,
    LOAD_GAIN: 0.004,
    LOAD_MAX_MM: 0.65,
    STABILITY_DRAIN: 0.9,
    STABILITY_DRAIN_MAX: 4.5,

    MARBLE_FORCE_SCALE: 0.55,
    MARBLE_FORCE_MAX: 120,
    MARBLE_AIR_DRAG: 0.18,
    MARBLE_SAFE_WINDOW: 1.6,
    MARBLE_PUSH_SMOOTH: 0.35,

    DAMPER_FACTOR: 0.25,
    AUTO_BRACE_SPEED: 0.9,
    AUTO_BRACE_THRESHOLD: 0.55,
    RECOVERY_RATE: 3.5,
    COUNTER_STEER_BOOST: 1.35,

    WARN_THRESHOLD: 0.45,
    DANGER_THRESHOLD: 0.78,
    WARNING_DEBOUNCE_SEC: 0.6,

    LEVEL_PROFILES: Object.freeze({
      "LVL-01": { strength: 0.18, directionDeg: 0,   gustPeriodMul: 1.4,  maxLoadMm: 0.35, label: "Valley Breeze" },
      "LVL-02": { strength: 0.34, directionDeg: 12,  gustPeriodMul: 1.2,  maxLoadMm: 0.45, label: "Gorge Crosswind" },
      "LVL-03": { strength: 0.55, directionDeg: -8,  gustPeriodMul: 1.0,  maxLoadMm: 0.55, label: "Wind Span" },
      "LVL-04": { strength: 0.42, directionDeg: 18,  gustPeriodMul: 1.1,  maxLoadMm: 0.50, label: "Ridge Gusts" },
      "LVL-05": { strength: 0.72, directionDeg: -22, gustPeriodMul: 0.85, maxLoadMm: 0.65, label: "Summit Gale" }
    }),
    DEFAULT_PROFILE: Object.freeze({ strength: 0.25, directionDeg: 0, gustPeriodMul: 1.2, maxLoadMm: 0.40, label: "Calm" }),

    COLOR_CALM: "#38bdf8",
    COLOR_WARN: "#f59e0b",
    COLOR_DANGER: "#ef4444",
    COLOR_WIND_LINE: "rgba(148, 197, 255, 0.55)",
    COLOR_WIND_STRONG: "rgba(255, 196, 120, 0.85)",

    MAX_GUST_RUN_SEC: 2.2,
    MIN_LULL_SEC: 0.8
  });

  // ---------------------------------------------------------------------------
  // 2. State
  // ---------------------------------------------------------------------------
  const state = {
    host: null,
    initialized: false,

    getLevel: null,
    getTerrainYAt: null,
    onWindWarning: null,

    elapsed: 0,
    paused: false,

    baseStrength: 0.25,
    baseDirectionDeg: 0,
    gustPeriod: 5.5,
    profile: CFG.DEFAULT_PROFILE,
    levelCode: "LVL-01",

    windX: 0,
    windY: 0,
    strength: 0,
    directionDeg: 0,
    gustPhase: 0,
    lullPhase: 0,
    dirPhase: 0,
    lastGustPeakAt: -999,

    gustRunSec: 0,
    lullRunSec: 0,
    inLull: false,

    damperOn: false,

    pendulums: Object.create(null),

    warnLevel: "CALM",
    warnText: "",
    warnSeverity: 0,
    warnColor: CFG.COLOR_CALM,
    warnPulse: 0,
    warnHoldSec: 0,

    marblePushSmooth: 0,

    harmonics: [],

    cachedBridges: [],
    cachedBridgesLevel: null,

    _scratch: { x: 0, y: 0, s: 0, d: 0 }
  };

  // ---------------------------------------------------------------------------
  // 3. Helpers
  // ---------------------------------------------------------------------------
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function degToRad(d) { return (d * Math.PI) / 180; }
  function radToDeg(r) { return (r * 180) / Math.PI; }

  function getProfile(levelCode) {
    return CFG.LEVEL_PROFILES[levelCode] || CFG.DEFAULT_PROFILE;
  }

  // ---------------------------------------------------------------------------
  // 4. Host wiring
  // ---------------------------------------------------------------------------
  function attach(host) {
    state.host = host || null;
    state.getLevel = host && host.getLevel ? host.getLevel : null;
    state.getTerrainYAt = host && host.getTerrainYAt ? host.getTerrainYAt : null;
    state.onWindWarning = host && host.onWindWarning ? host.onWindWarning : null;
    state.initialized = true;
    rebuild();
  }

  function rebuild() {
    const level = state.getLevel ? state.getLevel() : null;
    const code = level && level.code ? level.code : "LVL-01";
    state.levelCode = code;
    state.profile = getProfile(code);
    state.baseStrength = state.profile.strength;
    state.baseDirectionDeg = state.profile.directionDeg;
    state.gustPeriod = CFG.GUST_PERIOD_SEC * state.profile.gustPeriodMul;

    state.elapsed = 0;
    state.gustPhase = 0;
    state.lullPhase = 0;
    state.dirPhase = 0;
    state.gustRunSec = 0;
    state.lullRunSec = 0;
    state.inLull = false;
    state.lastGustPeakAt = -999;
    state.warnLevel = "CALM";
    state.warnText = "";
    state.warnSeverity = 0;
    state.warnColor = CFG.COLOR_CALM;
    state.warnPulse = 0;
    state.warnHoldSec = 0;
    state.marblePushSmooth = 0;

    state.harmonics = [];
    for (let i = 1; i <= CFG.NOISE_LAYERS; i += 1) {
      state.harmonics.push({
        mul: i + 1,
        weight: 1 / (i + 1),
        phase: i * 1.7
      });
    }

    state.pendulums = Object.create(null);
    state.cachedBridges = [];
    state.cachedBridgesLevel = null;

    computeField(0);
  }

  // ---------------------------------------------------------------------------
  // 5. Wind field computation
  // ---------------------------------------------------------------------------
  function computeField(dt) {
    const t = state.elapsed;
    const base = state.baseStrength;
    const gustPeriod = state.gustPeriod || CFG.GUST_PERIOD_SEC;

    let gust = 0;
    for (let i = 0; i < state.harmonics.length; i += 1) {
      const h = state.harmonics[i];
      gust += Math.sin((t / gustPeriod) * Math.PI * 2 * h.mul + h.phase) * h.weight;
    }
    gust = clamp(gust / 0.78, -1, 1);

    const lull = 0.5 + 0.5 * Math.sin((t / CFG.LULL_PERIOD_SEC) * Math.PI * 2);
    const lullStrength = 0.35 + 0.65 * lull;

    const dirOsc = Math.sin((t / CFG.DIRECTION_DRIFT_SEC) * Math.PI * 2);
    const dir = state.baseDirectionDeg + dirOsc * CFG.DIRECTION_RANGE_DEG;

    let strength = base * (1 + gust * CFG.GUST_AMPLITUDE) * lullStrength;
    strength = clamp(strength, 0, 1);

    if (strength > CFG.WARN_THRESHOLD) {
      state.gustRunSec += dt;
      state.lullRunSec = 0;
      state.inLull = false;
      if (state.gustRunSec > CFG.MAX_GUST_RUN_SEC) {
        strength *= 0.45;
        state.inLull = true;
        state.lullRunSec += dt;
        if (state.lullRunSec > CFG.MIN_LULL_SEC) {
          state.gustRunSec = 0;
          state.lullRunSec = 0;
          state.inLull = false;
        }
      }
    } else {
      state.gustRunSec = 0;
      state.lullRunSec += dt;
      if (state.lullRunSec > CFG.MIN_LULL_SEC) state.inLull = true;
    }

    const damperMul = state.damperOn ? CFG.DAMPER_FACTOR : 1.0;
    const effective = strength * damperMul;

    const rad = degToRad(dir);
    const fx = Math.cos(rad) * effective;
    const fy = Math.sin(rad) * effective * 0.35;

    state.windX = fx;
    state.windY = fy;
    state.strength = effective;
    state.directionDeg = dir;

    if (effective > CFG.WARN_THRESHOLD) {
      state.lastGustPeakAt = t;
    }

    state._scratch.x = fx;
    state._scratch.y = fy;
    state._scratch.s = effective;
    state._scratch.d = dir;
    return state._scratch;
  }

  // ---------------------------------------------------------------------------
  // 6. Update
  // ---------------------------------------------------------------------------
  function update(dt, elapsed) {
    if (!state.initialized) return;
    if (!isFinite(dt) || dt <= 0) return;

    state.elapsed = typeof elapsed === "number" ? elapsed : state.elapsed + dt;

    const level = state.getLevel ? state.getLevel() : null;
    if (level !== state.cachedBridgesLevel) {
      state.cachedBridgesLevel = level;
      state.cachedBridges = (level && Array.isArray(level.bridges)) ? level.bridges.slice() : [];
      state.pendulums = Object.create(null);
    }

    computeField(dt);
    updatePendulums(dt);
    updateWarning(dt);

    const targetPush = state.strength * CFG.MARBLE_FORCE_SCALE;
    state.marblePushSmooth = lerp(state.marblePushSmooth, targetPush, CFG.MARBLE_PUSH_SMOOTH);
  }

  function updatePendulums(dt) {
    const bridges = state.cachedBridges;
    if (!bridges || bridges.length === 0) return;

    const fx = state.windX;
    const fy = state.windY;
    const stiffness = CFG.SWAY_STIFFNESS;
    const damping = CFG.SWAY_DAMPING;
    const maxSway = CFG.SWAY_MAX_PX;
    const gainX = CFG.SWAY_GAIN_X;
    const gainY = CFG.SWAY_GAIN_Y;

    for (let i = 0; i < bridges.length; i += 1) {
      const b = bridges[i];
      if (!b || !b.id) continue;
      let p = state.pendulums[b.id];
      if (!p) {
        p = { x: 0, y: 0, vx: 0, vy: 0, phase: i * 0.7 };
        state.pendulums[b.id] = p;
      }

      const phaseMul = 0.85 + 0.3 * Math.sin(state.elapsed * 0.7 + p.phase);
      const targetX = fx * gainX * 100 * phaseMul;
      const targetY = fy * gainY * 100 * phaseMul;

      const ax = (targetX - p.x) * stiffness - p.vx * damping;
      const ay = (targetY - p.y) * stiffness - p.vy * damping;
      p.vx += ax * dt;
      p.vy += ay * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      p.x = clamp(p.x, -maxSway, maxSway);
      p.y = clamp(p.y, -maxSway * 0.5, maxSway * 0.5);
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Warning state
  // ---------------------------------------------------------------------------
  function updateWarning(dt) {
    const s = state.strength;
    let level = "CALM";
    let severity = 0;
    let color = CFG.COLOR_CALM;

    if (s >= CFG.DANGER_THRESHOLD) {
      level = "DANGER";
      severity = 2;
      color = CFG.COLOR_DANGER;
    } else if (s >= CFG.WARN_THRESHOLD) {
      level = "WARN";
      severity = 1;
      color = CFG.COLOR_WARN;
    }

    if (level !== state.warnLevel) {
      state.warnHoldSec += dt;
      if (state.warnHoldSec >= CFG.WARNING_DEBOUNCE_SEC) {
        state.warnLevel = level;
        state.warnSeverity = severity;
        state.warnColor = color;
        state.warnHoldSec = 0;
        if (state.onWindWarning) {
          try { state.onWindWarning(getWarningState()); } catch (_e) {}
        }
      }
    } else {
      state.warnHoldSec = 0;
    }

    state.warnPulse = 0.5 + 0.5 * Math.sin(state.elapsed * 6.0);

    let text = "";
    if (state.warnLevel === "DANGER") text = "DANGER — GALE FORCE";
    else if (state.warnLevel === "WARN") text = "WARNING — STRONG GUST";
    else if (state.inLull) text = "LULL — SAFE WINDOW";
    else text = "WIND CALM";
    state.warnText = text;
  }

  function getWarningState() {
    return {
      level: state.warnLevel,
      text: state.warnText,
      severity: state.warnSeverity,
      color: state.warnColor,
      strength: state.strength,
      directionDeg: state.directionDeg,
      inLull: state.inLull
    };
  }

  // ---------------------------------------------------------------------------
  // 8. Public queries
  // ---------------------------------------------------------------------------
  function getWindAt(x) {
    return {
      vx: state.windX,
      vy: state.windY,
      magnitude: state.strength,
      angleDeg: state.directionDeg
    };
  }

  function getWindMotion(bridge, idx) {
    if (!bridge || !bridge.id) {
      return { swayX: 0, swayY: 0, windLoadMm: 0, load: 0, angle: 0 };
    }
    const p = state.pendulums[bridge.id];
    if (!p) {
      return { swayX: 0, swayY: 0, windLoadMm: 0, load: 0, angle: 0 };
    }

    const maxLoad = state.profile.maxLoadMm || CFG.LOAD_MAX_MM;
    const load = clamp(state.strength * CFG.LOAD_GAIN * 100, 0, maxLoad);
    const damperMul = state.damperOn ? CFG.DAMPER_FACTOR : 1.0;

    return {
      swayX: p.x,
      swayY: p.y,
      windLoadMm: load * damperMul,
      load: load * damperMul,
      angle: radToDeg(Math.atan2(state.windY, state.windX))
    };
  }

  function getForceForMarble(x, t) {
    const sincePeak = state.elapsed - state.lastGustPeakAt;
    let scale = state.marblePushSmooth;
    if (sincePeak < CFG.MARBLE_SAFE_WINDOW && state.lastGustPeakAt > 0) {
      scale *= 0.35 + 0.65 * (sincePeak / CFG.MARBLE_SAFE_WINDOW);
    }

    const forceX = state.windX * 100 * scale;
    return clamp(forceX, -CFG.MARBLE_FORCE_MAX, CFG.MARBLE_FORCE_MAX);
  }

  function getWindStrength() { return state.strength; }
  function getWindDirectionDeg() { return state.directionDeg; }
  function getLevelProfile(code) { return getProfile(code); }

  // ---------------------------------------------------------------------------
  // 9. Damper / stabilization
  // ---------------------------------------------------------------------------
  function setDamper(on) { state.damperOn = Boolean(on); }
  function isDamperOn() { return state.damperOn; }

  function applyStabilization(bridge, dt) {
    if (!bridge || !isFinite(dt) || dt <= 0) return 0;

    const s = state.strength;
    let delta = 0;

    if (s >= CFG.AUTO_BRACE_THRESHOLD) {
      const excess = s - CFG.AUTO_BRACE_THRESHOLD;
      delta -= excess * CFG.STABILITY_DRAIN * dt * 10;
    } else {
      delta += CFG.RECOVERY_RATE * dt * (1 - s);
    }

    if (state.damperOn) {
      delta = delta < 0 ? delta * 0.35 : delta * 1.6;
    }

    delta = clamp(delta, -CFG.STABILITY_DRAIN_MAX * dt * 4, CFG.RECOVERY_RATE * dt * 2);
    return delta;
  }

  function getCounterSteerBonus(marbleVx, inputDir) {
    if (!inputDir) return 0;
    const windDir = Math.sign(state.windX);
    if (windDir === 0) return 0;
    if (Math.sign(inputDir) !== -windDir) return 0;
    return CFG.COUNTER_STEER_BOOST * state.strength * 60;
  }

  // ---------------------------------------------------------------------------
  // 10. Render
  // ---------------------------------------------------------------------------
  function render(ctx, isGameplay, interactionState) {
    if (!state.initialized || !ctx) return;
    if (!isGameplay) return;

    const elapsed = interactionState && typeof interactionState.elapsed === "number"
      ? interactionState.elapsed : state.elapsed;

    drawWindStreaks(ctx, elapsed);

    if (state.warnLevel !== "CALM") {
      drawWarningRing(ctx, elapsed);
    }

    drawBridgeSwayIndicators(ctx, elapsed);
  }

  function drawWindStreaks(ctx, elapsed) {
    const s = state.strength;
    if (s < 0.08) return;

    const dirRad = degToRad(state.directionDeg);
    const cos = Math.cos(dirRad);
    const sin = Math.sin(dirRad);

    ctx.save();
    ctx.globalAlpha = clamp(0.12 + s * 0.55, 0, 0.8);
    ctx.strokeStyle = s > CFG.WARN_THRESHOLD ? CFG.COLOR_WIND_STRONG : CFG.COLOR_WIND_LINE;
    ctx.lineWidth = 1 + s * 1.2;
    ctx.lineCap = "round";

    const W = 1280, H = 720;
    const count = 10 + Math.floor(s * 26);
    for (let i = 0; i < count; i += 1) {
      const seed = i * 9301 + 49297;
      const rx = ((seed * 3) % 1000) / 1000;
      const ry = ((seed * 7) % 1000) / 1000;
      const speed = 90 + s * 260;
      const len = 26 + s * 70;
      const drift = (elapsed * speed + i * 37) % (W + 200);

      let x = (rx * W + drift * cos) % W;
      let y = (ry * H + drift * sin) % H;
      if (x < 0) x += W;
      if (y < 0) y += H;

      const x2 = x + cos * len;
      const y2 = y + sin * len;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWarningRing(ctx, elapsed) {
    const W = 1280, H = 720;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 6.0);
    const alpha = state.warnLevel === "DANGER"
      ? 0.18 + pulse * 0.28
      : 0.10 + pulse * 0.16;

    ctx.save();
    ctx.strokeStyle = state.warnColor;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = state.warnLevel === "DANGER" ? 8 : 4;

    const inset = 6;
    ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);

    if (state.warnLevel === "DANGER") {
      const cornerLen = 48;
      ctx.lineWidth = 10;
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      ctx.moveTo(inset, inset + cornerLen);
      ctx.lineTo(inset, inset);
      ctx.lineTo(inset + cornerLen, inset);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(W - inset - cornerLen, inset);
      ctx.lineTo(W - inset, inset);
      ctx.lineTo(W - inset, inset + cornerLen);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(inset, H - inset - cornerLen);
      ctx.lineTo(inset, H - inset);
      ctx.lineTo(inset + cornerLen, H - inset);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(W - inset - cornerLen, H - inset);
      ctx.lineTo(W - inset, H - inset);
      ctx.lineTo(W - inset, H - inset - cornerLen);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.92;
    ctx.font = "700 13px 'Segoe UI', sans-serif";
    const text = state.warnText;
    const tw = ctx.measureText(text).width;
    const pad = 14;
    const bw = tw + pad * 2;
    const bh = 26;
    const bx = W * 0.5 - bw * 0.5;
    const by = 18;

    ctx.fillStyle = "rgba(15,23,42,0.85)";
    roundRect(ctx, bx, by, bw, bh, 6);
    ctx.fill();
    ctx.strokeStyle = state.warnColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = state.warnColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, W * 0.5, by + bh * 0.5 + 0.5);

    const arrowX = bx - 18;
    const arrowY = by + bh * 0.5;
    const ang = degToRad(state.directionDeg);
    ctx.save();
    ctx.translate(arrowX, arrowY);
    ctx.rotate(ang);
    ctx.fillStyle = state.warnColor;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawBridgeSwayIndicators(ctx, elapsed) {
    if (!state.cachedBridges || state.cachedBridges.length === 0) return;
    const s = state.strength;
    if (s < 0.15) return;

    ctx.save();
    ctx.globalAlpha = clamp(0.25 + s * 0.4, 0, 0.7);
    ctx.strokeStyle = state.warnColor;
    ctx.lineWidth = 1.4;

    for (let i = 0; i < state.cachedBridges.length; i += 1) {
      const b = state.cachedBridges[i];
      if (!b) continue;
      const p = state.pendulums[b.id];
      if (!p) continue;
      const cx = (b.x1 + b.x2) * 0.5;
      const cy = b.y1 - 32;
      const sway = p.x;
      if (Math.abs(sway) < 1.5) continue;
      const dir = Math.sign(sway);
      const len = Math.min(18, Math.abs(sway));
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dir * len, cy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + dir * len, cy);
      ctx.lineTo(cx + dir * (len - 4), cy - 3);
      ctx.moveTo(cx + dir * len, cy);
      ctx.lineTo(cx + dir * (len - 4), cy + 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  // ---------------------------------------------------------------------------
  // 11. Exports
  // ---------------------------------------------------------------------------
  globalScope.Wind = {
    attach, rebuild, update, render,
    getWindAt, getWindMotion, getForceForMarble,
    getWindStrength, getWindDirectionDeg, getLevelProfile,
    getWarningState,
    setDamper, isDamperOn,
    applyStabilization, getCounterSteerBonus,
    CFG
  };
})(window);