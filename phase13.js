/**
 * phase13.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 13 + Phase 15 compatibility
 *
 * Phase 13 responsibilities:
 *   - Live lives / respawn accounting for LVL-05
 *   - Level timer with safe-window tracking
 *   - Final-destination capture (goal ring hit detection)
 *   - Wind-force query hook (`Phase13.getWindForceAt`) used by the HUD
 *     and by marble.js via the host
 *   - Completion / failure notification helpers
 *
 * Phase 15 compatibility:
 *   - `getWindForceAt` delegates to `Wind.getForceForMarble` when available
 *   - Falls back to the legacy `level.windZones` math when `Wind` is absent
 *   - Reads the current wind warning state for HUD / toast hooks
 *   - Does NOT own the wind field — `Wind.update` drives it
 *
 * Public API:
 *   Phase13.attach(host)
 *   Phase13.phase13Update(dt, elapsed)
 *   Phase13.getWindForceAt(x, t)
 *   Phase13.getWindWarning()
 *   Phase13.getLivesLeft()
 *   Phase13.getTimeRemaining()
 *   Phase13.isFinalDestinationReached()
 *   Phase13.reset()
 *   Phase13.CFG
 */

(function initializePhase13(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Configuration
  // ---------------------------------------------------------------------------
  const CFG = Object.freeze({
    MAX_LIVES: 3,
    DEFAULT_TIME_LIMIT_SEC: 210,
    FINAL_DEST_RADIUS: 34,
    RESPAWN_DELAY_SEC: 0.35,
    SAFE_WINDOW_FALLBACK_SEC: 1.6,
    WIND_HUD_THROTTLE_SEC: 0.15,
    GOAL_COOLDOWN_SEC: 0.6,
    FALL_KILL_Y: 900,
    WIND_FORCE_FALLBACK_MAX: 120
  });

  // ---------------------------------------------------------------------------
  // 2. State
  // ---------------------------------------------------------------------------
  const state = {
    host: null,
    initialized: false,

    // Host hooks
    getLevel: null,
    getTerrainYAt: null,
    onRespawn: null,
    onLevelFailed: null,
    onGoalReached: null,

    // Lives / timer
    livesLeft: CFG.MAX_LIVES,
    timeRemainingSec: CFG.DEFAULT_TIME_LIMIT_SEC,
    elapsedSec: 0,
    timerActive: false,
    timerExpired: false,

    // Respawn
    respawnTimer: 0,
    respawnPending: false,

    // Goal
    goalReached: false,
    goalCooldown: 0,
    lastGoalX: null,
    lastGoalY: null,
    lastGoalR: CFG.FINAL_DEST_RADIUS,

    // Wind HUD throttling
    windHudAccum: 0,
    lastWindForceX: 0,
    lastWindForceAt: 0,

    // Cached snapshot for cheap reads
    lastMarbleX: 0,
    lastMarbleY: 0,
    lastMarbleValid: false
  };

  // ---------------------------------------------------------------------------
  // 3. Helpers
  // ---------------------------------------------------------------------------
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function nowSec() { return performance.now() / 1000; }

  function getMarbleSnapshot() {
    const M = globalScope.Marble;
    if (!M || typeof M.getSnapshot !== "function") return null;
    try { return M.getSnapshot(); } catch (_e) { return null; }
  }

  function getLevel() {
    if (state.getLevel) {
      try { return state.getLevel(); } catch (_e) { /* fall through */ }
    }
    if (globalScope.Game && typeof globalScope.Game.getLevel === "function") {
      try { return globalScope.Game.getLevel(); } catch (_e) { /* ignore */ }
    }
    if (typeof globalScope.getLevel === "function") {
      try { return globalScope.getLevel(); } catch (_e) { /* ignore */ }
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 4. Host wiring
  // ---------------------------------------------------------------------------
  function attach(host) {
    state.host = host || null;
    state.getLevel = host && host.getLevel ? host.getLevel : null;
    state.getTerrainYAt = host && host.getTerrainYAt ? host.getTerrainYAt : null;
    state.onRespawn = host && host.onRespawn ? host.onRespawn : null;
    state.onLevelFailed = host && host.onLevelFailed ? host.onLevelFailed : null;
    state.onGoalReached = host && host.onGoalReached ? host.onGoalReached : null;
    state.initialized = true;
    reset();
  }

  // ---------------------------------------------------------------------------
  // 5. Reset (per-level)
  // ---------------------------------------------------------------------------
  function reset() {
    const level = getLevel();
    const completion = level && level.completion ? level.completion : null;

    state.livesLeft = completion && typeof completion.maxLives === "number"
      ? completion.maxLives : CFG.MAX_LIVES;
    state.timeRemainingSec = completion && typeof completion.timeLimitSec === "number"
      ? completion.timeLimitSec : CFG.DEFAULT_TIME_LIMIT_SEC;
    state.elapsedSec = 0;
    state.timerActive = Boolean(level && level.code === "LVL-05");
    state.timerExpired = false;

    state.respawnTimer = 0;
    state.respawnPending = false;

    state.goalReached = false;
    state.goalCooldown = 0;
    state.lastGoalX = null;
    state.lastGoalY = null;
    state.lastGoalR = CFG.FINAL_DEST_RADIUS;

    state.windHudAccum = 0;
    state.lastWindForceX = 0;
    state.lastWindForceAt = 0;

    state.lastMarbleX = 0;
    state.lastMarbleY = 0;
    state.lastMarbleValid = false;
  }

  // ---------------------------------------------------------------------------
  // 6. Wind force query (Phase 15 aware)
  // ---------------------------------------------------------------------------
  /**
   * Returns the horizontal wind force (px/s²) to apply to the marble at (x, t).
   * Delegates to `Wind.getForceForMarble` when available; otherwise falls back
   * to the legacy `level.windZones` math.
   */
  function getWindForceAt(x, t) {
    // Phase 15 path
    const W = globalScope.Wind;
    if (W && typeof W.getForceForMarble === "function") {
      try {
        const f = W.getForceForMarble(x, t);
        if (isFinite(f)) {
          state.lastWindForceX = f;
          state.lastWindForceAt = nowSec();
          return f;
        }
      } catch (_e) { /* fall through */ }
    }

    // Legacy fallback
    const level = getLevel();
    if (!level || !Array.isArray(level.windZones)) return 0;

    let force = 0;
    for (let i = 0; i < level.windZones.length; i += 1) {
      const z = level.windZones[i];
      if (!z) continue;
      if (x >= z.x1 && x <= z.x2) {
        const period = z.periodSec || 4;
        const gust = Math.sin((t / period) * Math.PI * 2) * (z.gustAmp || 0);
        force += (z.baseForce || 0) + gust;
      }
    }

    // Cap so the player can always counter-steer
    const capped = clamp(force, -CFG.WIND_FORCE_FALLBACK_MAX, CFG.WIND_FORCE_FALLBACK_MAX);
    state.lastWindForceX = capped;
    state.lastWindForceAt = nowSec();
    return capped;
  }

  /**
   * Returns the current wind warning state for HUD / toast consumption.
   * Prefers the Phase 15 `Wind.getWarningState()` result.
   */
  function getWindWarning() {
    const W = globalScope.Wind;
    if (W && typeof W.getWarningState === "function") {
      try { return W.getWarningState(); } catch (_e) { /* fall through */ }
    }
    return {
      level: "CALM",
      text: "WIND CALM",
      severity: 0,
      color: "#38bdf8",
      strength: 0,
      directionDeg: 0,
      inLull: false
    };
  }

  // ---------------------------------------------------------------------------
  // 7. Lives / timer accounting
  // ---------------------------------------------------------------------------
  function getLivesLeft() { return state.livesLeft; }
  function getTimeRemaining() { return state.timeRemainingSec; }

  function loseLife() {
    if (state.livesLeft <= 0) return;
    state.livesLeft -= 1;
    if (state.livesLeft <= 0) {
      failLevel("All marble attempts were lost");
    } else {
      state.respawnPending = true;
      state.respawnTimer = CFG.RESPAWN_DELAY_SEC;
      if (typeof globalScope.showToast === "function") {
        globalScope.showToast(`${state.livesLeft} attempts remaining`);
      }
    }
  }

  function failLevel(reason) {
    if (typeof state.onLevelFailed === "function") {
      try { state.onLevelFailed(reason); return; } catch (_e) { /* fall through */ }
    }
    const G = globalScope.Game;
    if (G && G.state && typeof G.setScreen === "function") {
      G.state.failed = true;
      try { G.setScreen("LEVEL_FAILED"); } catch (_e) { /* ignore */ }
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Final-destination capture
  // ---------------------------------------------------------------------------
  function resolveFinalDestination(level) {
    if (level && level.finalDestination) {
      const fd = level.finalDestination;
      return {
        x: typeof fd.x === "number" ? fd.x : 0,
        y: typeof fd.y === "number" ? fd.y : 0,
        r: typeof fd.r === "number" ? fd.r : CFG.FINAL_DEST_RADIUS
      };
    }
    if (level && level.completion) {
      return {
        x: typeof level.completion.goalX === "number" ? level.completion.goalX : 0,
        y: typeof level.completion.goalY === "number" ? level.completion.goalY : 0,
        r: CFG.FINAL_DEST_RADIUS
      };
    }
    return { x: 0, y: 0, r: CFG.FINAL_DEST_RADIUS };
  }

  function isFinalDestinationReached() {
    return state.goalReached;
  }

  function checkGoal(snap, level, dt) {
    if (state.goalReached) return;
    if (state.goalCooldown > 0) {
      state.goalCooldown = Math.max(0, state.goalCooldown - dt);
      return;
    }

    const dest = resolveFinalDestination(level);
    state.lastGoalX = dest.x;
    state.lastGoalY = dest.y;
    state.lastGoalR = dest.r;

    const dx = snap.x - dest.x;
    const dy = snap.y - dest.y;
    const dist = Math.hypot(dx, dy);
    if (dist > dest.r) return;

    // Goal reached — check calibration + mirror gates via the host
    if (!isCalibrationAndMirrorsReady()) {
      // Warn once, then re-arm the cooldown so we don't spam
      if (typeof globalScope.showToast === "function") {
        globalScope.showToast("Calibration or mirrors incomplete — cannot finish");
      }
      state.goalCooldown = CFG.GOAL_COOLDOWN_SEC;
      return;
    }

    state.goalReached = true;
    if (typeof state.onGoalReached === "function") {
      try { state.onGoalReached(); return; } catch (_e) { /* fall through */ }
    }
    const G = globalScope.Game;
    if (G && G.state && typeof G.setScreen === "function") {
      G.state.completed = true;
      try { G.setScreen("LEVEL_COMPLETE"); } catch (_e) { /* ignore */ }
    }
  }

  function isCalibrationAndMirrorsReady() {
    // Bridge calibration
    const AB = globalScope.AdjustableBridge;
    if (AB && typeof AB.isCalibrationSafe === "function") {
      try { if (!AB.isCalibrationSafe()) return false; } catch (_e) { /* ignore */ }
    }
    // Mirrors (Phase 14)
    const level = getLevel();
    if (level && Array.isArray(level.mirrors) && level.mirrors.length > 0) {
      const M = globalScope.Mirrors || globalScope.MirrorSystem || globalScope.MirrorPanels;
      if (M) {
        if (typeof M.isAllAligned === "function") {
          try { if (!M.isAllAligned()) return false; } catch (_e) { /* ignore */ }
        } else if (typeof M.allAligned === "function") {
          try { if (!M.allAligned()) return false; } catch (_e) { /* ignore */ }
        }
      }
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // 9. Fall / respawn handling
  // ---------------------------------------------------------------------------
  function checkFall(snap, level) {
    if (!snap) return;
    const killY = CFG.FALL_KILL_Y;
    if (snap.y <= killY) return;

    // Only consume a life on LVL-05 (the master challenge); other levels
    // simply reset the marble in place (Phase 13 preserves Phase 1–12 behavior).
    if (level && level.code === "LVL-05") {
      loseLife();
    } else {
      const M = globalScope.Marble;
      if (M && typeof M.reset === "function") {
        try { M.reset(); } catch (_e) { /* ignore */ }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 10. Per-frame update (called from script.js)
  // ---------------------------------------------------------------------------
  function phase13Update(dt, elapsed) {
    if (!state.initialized) return;
    if (!isFinite(dt) || dt <= 0) return;

    const level = getLevel();
    if (!level) return;

    // Elapsed clock
    state.elapsedSec = typeof elapsed === "number" ? elapsed : state.elapsedSec + dt;

    // --- LVL-05 timer ---------------------------------------------------
    if (state.timerActive && !state.timerExpired) {
      state.timeRemainingSec = Math.max(0, state.timeRemainingSec - dt);
      if (state.timeRemainingSec <= 0) {
        state.timerExpired = true;
        failLevel("Calibration timer expired");
        return;
      }
    }

    // --- Respawn delay --------------------------------------------------
    if (state.respawnPending) {
      state.respawnTimer -= dt;
      if (state.respawnTimer <= 0) {
        state.respawnPending = false;
        state.respawnTimer = 0;
        if (typeof state.onRespawn === "function") {
          try { state.onRespawn(); } catch (_e) { /* ignore */ }
        }
        const M = globalScope.Marble;
        if (M && typeof M.reset === "function") {
          try { M.reset(); } catch (_e) { /* ignore */ }
        }
      }
    }

    // --- Marble snapshot ------------------------------------------------
    const snap = getMarbleSnapshot();
    if (!snap) {
      state.lastMarbleValid = false;
      return;
    }
    state.lastMarbleX = snap.x;
    state.lastMarbleY = snap.y;
    state.lastMarbleValid = true;

    // --- Fall kill plane ------------------------------------------------
    checkFall(snap, level);

    // --- Final destination ----------------------------------------------
    checkGoal(snap, level, dt);

    // --- Wind HUD throttle ----------------------------------------------
    state.windHudAccum += dt;
    if (state.windHudAccum >= CFG.WIND_HUD_THROTTLE_SEC) {
      state.windHudAccum = 0;
      const W = globalScope.Wind;
      if (W && typeof W.update === "function") {
        // Wind.update is driven by script.js; nothing to do here.
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 11. Exports
  // ---------------------------------------------------------------------------
  globalScope.Phase13 = {
    attach,
    reset,
    phase13Update,
    getWindForceAt,
    getWindWarning,
    getLivesLeft,
    getTimeRemaining,
    isFinalDestinationReached,
    loseLife,
    CFG
  };
})(window);7