/**
 * wind.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 11 + 12
 *
 * Dynamic horizontal crosswind system. Activates only when `level.wind.enabled`.
 * Levels without wind stay calm.
 *
 * Phase 12 fixes:
 *   • getWindMotion(bridge, idx)  — alias for getBridgeMotion (bridge.js hook)
 *   • getWindForceAt(x)           — per-zone wind accel (marble.js hook)
 *   • damper fallback             — reads InteractiveSwitches.isDamperOn() when
 *                                    the host didn't provide one
 *   • roundRect polyfill          — avoids ctx.roundRect crashes on older browsers
 *   • safeWindow {period,duration,phase} support — LVL-04/05 wind configs
 */

(function initializeWindSystem(globalScope) {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * clamp(t, 0, 1); }
  function smoothstep(t) {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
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

  const DEFAULT_CFG = Object.freeze({
    cycleDuration: 14.0,
    safeWindowStart: 0.0,
    safeWindowEnd: 5.2,
    warningEnd: 6.8,
    galeEnd: 11.6,
    safeSpeedMs: 3.4,
    galePeakSpeedMs: 17.5,
    safeAccelX: 44,
    galeAccelX: -365,
    cableSwayAmplitude: 24,
    bridgeSwayXAmplitude: 6.5,
    bridgeSwayYAmplitude: 5.0
  });

  const state = {
    initialized: false,
    enabled: false,
    cfg: { ...DEFAULT_CFG },
    cycleTime: 0.3,
    elapsed: 0,
    safeWindowPhase: 0,
    speedMs: 0,
    signedSpeedMs: 0,
    direction: 1,
    accelX: 0,
    phaseKind: "CALM",
    phaseLabel: "CALM",
    isSafeWindow: true,
    windowRemaining: 0,
    windowProgress: 0,
    intensity: 0,
    streaks: [],
    getLevel: null,
    getTerrainYAt: null,
    isDamperOn: null
  };

  function initStreaks() {
    state.streaks = [];
    for (let i = 0; i < 28; i += 1) {
      state.streaks.push({
        x: (i * 47) % 1280,
        y: 84 + ((i * 53) % 340),
        len: 36 + (i % 5) * 16,
        speedMul: 0.78 + (i % 4) * 0.16,
        alpha: 0.18 + (i % 3) * 0.11
      });
    }
  }

  function attach(host) {
    state.getLevel = host && host.getLevel ? host.getLevel : null;
    state.getTerrainYAt = host && host.getTerrainYAt ? host.getTerrainYAt : null;
    state.isDamperOn = host && host.isDamperOn ? host.isDamperOn : null;
    state.initialized = true;
    initStreaks();
    rebuild();
  }

  /**
   * Damper state resolver — checks the host hook first, then falls back to
   * InteractiveSwitches.isDamperOn() so SW1 works even if the host didn't wire
   * isDamperOn.
   */
  function damperIsOn() {
    try {
      if (state.isDamperOn) return Boolean(state.isDamperOn());
      if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn) {
        return Boolean(globalScope.InteractiveSwitches.isDamperOn());
      }
    } catch (_e) { /* ignore */ }
    return false;
  }

  function rebuild() {
    const level = state.getLevel ? state.getLevel() : null;
    const w = level && level.wind ? level.wind : null;
    state.enabled = Boolean(w && w.enabled);

    // Merge defaults with level config
    const merged = w ? { ...DEFAULT_CFG, ...w } : { ...DEFAULT_CFG };

    // Phase 12: support safeWindow: { period, duration, phase }
    if (w && w.safeWindow && typeof w.safeWindow === "object") {
      if (typeof w.safeWindow.period === "number") {
        merged.cycleDuration = w.safeWindow.period;
      }
      if (typeof w.safeWindow.duration === "number") {
        merged.safeWindowEnd = w.safeWindow.duration;
      }
      state.safeWindowPhase = typeof w.safeWindow.phase === "number" ? w.safeWindow.phase : 0;
    } else {
      state.safeWindowPhase = 0;
    }

    // Recompute derived timeline boundaries if not explicitly provided
    const dur = Math.max(4, merged.cycleDuration || 14.0);
    const safeEnd = clamp(merged.safeWindowEnd, 0.5, dur - 1);
    if (typeof w === "object" && w) {
      if (w.warningEnd == null) merged.warningEnd = safeEnd + 1.6;
      if (w.galeEnd == null) merged.galeEnd = Math.min(dur - 1.0, merged.warningEnd + 4.8);
    }

    state.cfg = merged;
    reset();
  }

  function reset() {
    // Start inside the opening SAFE WINDOW so the player sees a clear timing window.
    state.cycleTime = (state.safeWindowPhase + 0.25) % Math.max(4, state.cfg.cycleDuration || 14.0);
    state.elapsed = 0;
    if (!state.enabled) {
      state.speedMs = 0;
      state.signedSpeedMs = 0;
      state.direction = 1;
      state.accelX = 0;
      state.phaseKind = "CALM";
      state.phaseLabel = "CALM";
      state.isSafeWindow = true;
      state.windowRemaining = 0;
      state.windowProgress = 0;
      state.intensity = 0;
      return;
    }
    evaluateCycle();
  }

  function evaluateCycle() {
    if (!state.enabled) return;
    const c = state.cfg;
    const dur = Math.max(4, c.cycleDuration || 14.0);
    const t = ((state.cycleTime % dur) + dur) % dur;

    const safeEnd = c.safeWindowEnd;
    const warnEnd = c.warningEnd;
    const galeEnd = c.galeEnd;

    let signedSpeed = c.safeSpeedMs;
    let accelX = c.safeAccelX;
    let kind = "SAFE";
    let label = "SAFE WINDOW";
    let isSafe = true;
    let remaining = 0;
    let progress = 0;

    if (t < safeEnd) {
      const p = t / Math.max(0.1, safeEnd);
      const pulse = Math.sin(p * Math.PI);
      signedSpeed = c.safeSpeedMs + pulse * 0.9;
      accelX = c.safeAccelX;
      kind = "SAFE";
      label = "SAFE WINDOW";
      isSafe = true;
      remaining = safeEnd - t;
      progress = p;
    } else if (t < warnEnd) {
      const p = (t - safeEnd) / Math.max(0.1, warnEnd - safeEnd);
      const s = smoothstep(p);
      signedSpeed = lerp(c.safeSpeedMs, -c.galePeakSpeedMs * 0.58, s);
      accelX = lerp(c.safeAccelX, c.galeAccelX * 0.45, s);
      kind = "WARNING";
      label = "GUST WARNING";
      isSafe = false;
      remaining = warnEnd - t;
      progress = p;
    } else if (t < galeEnd) {
      const p = (t - warnEnd) / Math.max(0.1, galeEnd - warnEnd);
      const wave = Math.sin(p * Math.PI);
      const gustRipple = 0.88 + 0.12 * Math.sin(state.elapsed * 5.2);
      signedSpeed = -lerp(c.galePeakSpeedMs * 0.72, c.galePeakSpeedMs, wave) * gustRipple;
      accelX = lerp(c.galeAccelX * 0.74, c.galeAccelX, wave) * gustRipple;
      kind = "GALE";
      label = "HEADWIND GALE";
      isSafe = false;
      remaining = galeEnd - t;
      progress = p;
    } else {
      const p = (t - galeEnd) / Math.max(0.1, dur - galeEnd);
      const s = smoothstep(p);
      signedSpeed = lerp(-c.galePeakSpeedMs * 0.62, c.safeSpeedMs, s);
      accelX = lerp(c.galeAccelX * 0.52, c.safeAccelX, s);
      kind = "SUBSIDING";
      label = "SHIFTING -> SAFE";
      isSafe = false;
      remaining = dur - t;
      progress = p;
    }

    state.signedSpeedMs = signedSpeed;
    state.direction = signedSpeed >= 0 ? 1 : -1;
    state.speedMs = Math.abs(signedSpeed);
    state.accelX = accelX;
    state.phaseKind = kind;
    state.phaseLabel = label;
    state.isSafeWindow = isSafe;
    state.windowRemaining = Math.max(0, remaining);
    state.windowProgress = clamp(progress, 0, 1);
    state.intensity = clamp(state.speedMs / Math.max(1, c.galePeakSpeedMs), 0, 1);
  }

  function update(dt) {
    if (!state.initialized || !state.enabled) return;
    if (!isFinite(dt) || dt <= 0) return;

    state.elapsed += dt;
    state.cycleTime = (state.cycleTime + dt) % Math.max(4, state.cfg.cycleDuration || 14.0);
    evaluateCycle();

    const streakSpeed = 90 + state.intensity * 620;
    const dir = state.direction;
    for (let i = 0; i < state.streaks.length; i += 1) {
      const s = state.streaks[i];
      s.x += dir * streakSpeed * s.speedMul * dt;
      if (s.x > 1360) s.x = -100;
      else if (s.x < -100) s.x = 1360;
    }
  }

  function getCableSwayOffset(spanIndex) {
    if (!state.enabled) return { dx: 0, dy: 0 };
    const damperMul = damperIsOn() ? 0.22 : 1.0;
    const amp = (state.cfg.cableSwayAmplitude || 24) * state.intensity * damperMul;
    const flutter = Math.sin(state.elapsed * 3.1 + (spanIndex || 0) * 1.15);
    const bounce = Math.cos(state.elapsed * 4.4 + (spanIndex || 0) * 0.9);
    const dx = state.direction * amp * (0.68 + 0.32 * flutter);
    const dy = amp * 0.34 * bounce;
    return { dx, dy };
  }

  function getBridgeMotion(bridge, index) {
    if (!state.enabled) {
      return { swayX: 0, swayY: 0, windLoadMm: 0 };
    }
    const damperMul = damperIsOn() ? 0.16 : 1.0;
    const stiff = bridge && typeof bridge.stiffness === "number" ? bridge.stiffness : 0.45;
    const stiffResist = clamp(1.28 - stiff * 0.72, 0.38, 1.1);
    const scale = state.intensity * damperMul * stiffResist;
    const phase = (index || 0) * 1.35 + (bridge && bridge.swayPhase ? bridge.swayPhase : 0);

    const ampX = (state.cfg.bridgeSwayXAmplitude || 6.5) * scale;
    const ampY = (state.cfg.bridgeSwayYAmplitude || 5.0) * scale;

    const swayX = state.direction * ampX * (0.55 + 0.45 * Math.sin(state.elapsed * 2.8 + phase));
    const swayY = ampY * Math.sin(state.elapsed * 3.3 + phase);

    let windLoadMm = 0;
    if (!state.isSafeWindow) {
      const loadMag = clamp((state.intensity - 0.25) / 0.75, 0, 1) * 0.42 * damperMul * stiffResist;
      windLoadMm = loadMag * Math.sin(state.elapsed * 2.1 + phase);
    } else {
      windLoadMm = 0.025 * damperMul * Math.sin(state.elapsed * 1.6 + phase);
    }

    return { swayX, swayY, windLoadMm };
  }

  // ---------------------------------------------------------------------------
  // Phase 12: getWindMotion — alias for getBridgeMotion
  // bridge.js calls `host.getWindMotion(b, idx)` and the host hook delegates to
  // `WindSystem.getWindMotion`. Without this alias, bridges never sway.
  // ---------------------------------------------------------------------------
  function getWindMotion(bridge, index) {
    return getBridgeMotion(bridge, index);
  }

  // ---------------------------------------------------------------------------
  // Phase 12: getWindForceAt(x) — per-zone wind acceleration for marble.js.
  // Reads `level.wind.zones` (array of { x1, x2, accelX }) and returns the
  // zone's accelX (scaled by safe-window and damper), or the global accelX
  // when no zone matches.
  // ---------------------------------------------------------------------------
  function getWindForceAt(x) {
    if (!state.enabled) return 0;
    const level = state.getLevel ? state.getLevel() : null;
    const w = level && level.wind ? level.wind : null;
    const damperMul = damperIsOn() ? 0.35 : 1.0;
    const safeMul = state.isSafeWindow ? 0.25 : 1.0;

    if (w && Array.isArray(w.zones)) {
      for (let i = 0; i < w.zones.length; i += 1) {
        const z = w.zones[i];
        if (typeof x === "number" && x >= z.x1 && x <= z.x2) {
          const zoneAccel = typeof z.accelX === "number" ? z.accelX : state.accelX;
          return zoneAccel * safeMul * damperMul;
        }
      }
    }
    return state.accelX * safeMul * damperMul;
  }

  function getWindForce() {
    if (!state.enabled) {
      return {
        enabled: false, accelX: 0, speedMs: 0, signedSpeedMs: 0,
        direction: 1, isSafeWindow: true
      };
    }
    return {
      enabled: true,
      accelX: state.accelX,
      speedMs: state.speedMs,
      signedSpeedMs: state.signedSpeedMs,
      direction: state.direction,
      isSafeWindow: state.isSafeWindow,
      phaseKind: state.phaseKind,
      intensity: state.intensity
    };
  }

  function isActive() { return state.enabled; }

  function getState() {
    return {
      enabled: state.enabled,
      cycleTime: state.cycleTime,
      elapsed: state.elapsed,
      speedMs: state.speedMs,
      signedSpeedMs: state.signedSpeedMs,
      direction: state.direction,
      accelX: state.accelX,
      phaseKind: state.phaseKind,
      phaseLabel: state.phaseLabel,
      isSafeWindow: state.isSafeWindow,
      windowRemaining: state.windowRemaining,
      windowProgress: state.windowProgress,
      intensity: state.intensity
    };
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  function renderWindStreaks(ctx) {
    if (!state.enabled) return;
    const vis = clamp(0.18 + state.intensity * 0.82, 0.18, 1);
    const lenScale = 0.45 + state.intensity * 1.05;
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 0; i < state.streaks.length; i += 1) {
      const s = state.streaks[i];
      const len = s.len * lenScale;
      const x1 = s.x;
      const x2 = s.x + state.direction * len;
      const waveY = Math.sin(state.elapsed * 5 + i) * 3.5;
      ctx.strokeStyle = state.isSafeWindow
        ? `rgba(110, 231, 183, ${(s.alpha * vis).toFixed(2)})`
        : state.phaseKind === "GALE"
        ? `rgba(248, 113, 113, ${(s.alpha * vis).toFixed(2)})`
        : `rgba(251, 191, 36, ${(s.alpha * vis).toFixed(2)})`;
      ctx.lineWidth = 1.2 + state.intensity * 1.4;
      ctx.beginPath();
      ctx.moveTo(x1, s.y);
      ctx.quadraticCurveTo((x1 + x2) * 0.5, s.y + waveY, x2, s.y + waveY * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderWindVaneMast(ctx) {
    if (!state.enabled) return;
    const x = 62;
    const groundY = state.getTerrainYAt ? state.getTerrainYAt(x) : 422;
    const topY = groundY - 88;
    const accent = state.isSafeWindow ? "#10b981"
      : state.phaseKind === "GALE" ? "#ef4444" : "#f59e0b";

    ctx.save();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x, topY);
    ctx.stroke();

    const dir = state.direction;
    const droop = lerp(18, 2, state.intensity);
    const sockLen = 28 + state.intensity * 16;
    const flutter = Math.sin(state.elapsed * (6 + state.intensity * 10)) * (1.8 + state.intensity * 3);

    ctx.fillStyle = accent;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, topY + 6);
    ctx.lineTo(x + dir * sockLen, topY + 6 + droop + flutter);
    ctx.lineTo(x + dir * sockLen, topY + 13 + droop + flutter);
    ctx.lineTo(x, topY + 17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.translate(x, topY);
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-dir * 12, 0);
    ctx.lineTo(dir * 16, 0);
    ctx.lineTo(dir * 10, -5);
    ctx.moveTo(dir * 16, 0);
    ctx.lineTo(dir * 10, 5);
    ctx.stroke();
    ctx.restore();
  }

  function renderCanvasWindBanner(ctx) {
    if (!state.enabled) return;
    const accent = state.isSafeWindow ? "#10b981"
      : state.phaseKind === "GALE" ? "#ef4444" : "#f59e0b";
    const bgTint = state.isSafeWindow
      ? "rgba(16, 185, 129, 0.16)"
      : state.phaseKind === "GALE"
      ? "rgba(239, 68, 68, 0.2)"
      : "rgba(245, 158, 11, 0.16)";

    const bx = 264, by = 112, bw = 278, bh = 44;

    ctx.save();
    ctx.fillStyle = "rgba(9, 17, 29, 0.90)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    // Phase 12: roundRect polyfill (ctx.roundRect is missing on older browsers)
    roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.fillStyle = bgTint;
    ctx.fill();
    ctx.stroke();

    const cx = bx + 24, cy = by + 22;
    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const dir = state.direction;
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - dir * 9, cy);
    ctx.lineTo(cx + dir * 9, cy);
    ctx.lineTo(cx + dir * 3, cy - 5);
    ctx.moveTo(cx + dir * 9, cy);
    ctx.lineTo(cx + dir * 3, cy + 5);
    ctx.stroke();

    const dirName = dir >= 0 ? "EAST TAILWIND →" : "← WEST HEADWIND";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 10.5px 'Consolas', monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`${dirName} · ${state.speedMs.toFixed(1)} m/s`, bx + 46, by + 13);

    ctx.fillStyle = accent;
    ctx.font = "800 10px 'Consolas', monospace";
    const timingStr = state.isSafeWindow
      ? `SAFE LAUNCH WINDOW (${state.windowRemaining.toFixed(1)}s)`
      : `${state.phaseLabel} (${state.windowRemaining.toFixed(1)}s)`;
    ctx.fillText(timingStr, bx + 46, by + 28);

    const barsX = bx + bw - 48;
    const barsY = by + 30;
    const filledBars = Math.max(1, Math.round(state.intensity * 5));
    for (let i = 0; i < 5; i += 1) {
      const h = 5 + i * 3;
      ctx.fillStyle = i < filledBars ? accent : "rgba(148, 163, 184, 0.25)";
      ctx.fillRect(barsX + i * 7.5, barsY - h, 5, h);
    }

    const barW = (bw - 12) * clamp(1 - state.windowProgress, 0, 1);
    ctx.fillStyle = "rgba(148, 163, 184, 0.2)";
    ctx.fillRect(bx + 6, by + bh - 5, bw - 12, 2.5);
    ctx.fillStyle = accent;
    ctx.fillRect(bx + 6, by + bh - 5, barW, 2.5);

    ctx.restore();
  }

  function render(ctx, isGameplay) {
    if (!state.initialized || !state.enabled) return;
    renderWindStreaks(ctx);
    renderWindVaneMast(ctx);
    if (isGameplay) renderCanvasWindBanner(ctx);
  }

  // ---------------------------------------------------------------------------
  // Export — all Phase-11 + Phase-12 hooks
  // ---------------------------------------------------------------------------
  globalScope.WindSystem = {
    attach,
    rebuild,
    reset,
    update,
    render,
    isActive,
    getState,
    getWindForce,
    getWindForceAt,
    getWindMotion,
    getBridgeMotion,
    getCableSwayOffset
  };

  // Alias for any Phase-12 consumer that reads `window.Wind`
  if (!globalScope.Wind) globalScope.Wind = globalScope.WindSystem;
})(window);