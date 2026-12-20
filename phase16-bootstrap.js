/**
 * phase16-bootstrap.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 16 bootstrap
 *
 * Wires window.Phase16HUD to the existing game modules and drives its update
 * loop via requestAnimationFrame. All host getters are wrapped in try/catch so
 * a missing or renamed method in any module degrades gracefully instead of
 * breaking the HUD.
 *
 * Load order (must be last):
 *   levels.js → wind.js → marble.js → bridge.js → micrometer.js
 *   → switches.js → mirrors.js → script.js → phase13.js
 *   → phase16.js → phase16-bootstrap.js
 *
 * Exposes: window.Phase16Bootstrap
 */

(function initializePhase16Bootstrap(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. State
  // ---------------------------------------------------------------------------
  const state = {
    hudReady: false,
    lastTime: 0,
    running: false,
    hooked: false,
    // Transition detection
    lastCheckpointIds: {},
    lastMarbleDead: false,
    lastLevelCode: null
  };

  // ---------------------------------------------------------------------------
  // 2. Safe helpers
  // ---------------------------------------------------------------------------
  function safeCall(fn, fallback) {
    if (typeof fn !== "function") return fallback;
    try {
      const v = fn();
      return v == null ? fallback : v;
    } catch (_e) {
      return fallback;
    }
  }

  function safeCallArgs(fn, args, fallback) {
    if (typeof fn !== "function") return fallback;
    try {
      const v = fn.apply(null, args || []);
      return v == null ? fallback : v;
    } catch (_e) {
      return fallback;
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Host getters — each wrapped defensively
  // ---------------------------------------------------------------------------
  function getLevelIndex() {
    if (globalScope.GameState && typeof globalScope.GameState.levelIndex === "number") {
      return globalScope.GameState.levelIndex;
    }
    if (globalScope.Levels && typeof globalScope.Levels.getCurrentIndex === "function") {
      return safeCall(globalScope.Levels.getCurrentIndex, 0);
    }
    if (globalScope.Levels && typeof globalScope.Levels.currentIndex === "number") {
      return globalScope.Levels.currentIndex;
    }
    return 0;
  }

  function getCurrentLevel() {
    if (globalScope.Levels) {
      if (typeof globalScope.Levels.getCurrentLevel === "function") {
        const l = safeCall(globalScope.Levels.getCurrentLevel, null);
        if (l) return l;
      }
      if (typeof globalScope.Levels.getLevel === "function") {
        const l = safeCallArgs(
          globalScope.Levels.getLevel,
          [getLevelIndex()],
          null
        );
        if (l) return l;
      }
      if (Array.isArray(globalScope.Levels.levels)) {
        const l = globalScope.Levels.levels[getLevelIndex()];
        if (l) return l;
      }
      if (Array.isArray(globalScope.Levels.all)) {
        const l = globalScope.Levels.all[getLevelIndex()];
        if (l) return l;
      }
    }
    if (globalScope.currentLevel) return globalScope.currentLevel;
    if (globalScope.GameState && globalScope.GameState.level) return globalScope.GameState.level;
    return null;
  }

  function getMarbleSnapshot() {
    if (globalScope.Marble && typeof globalScope.Marble.getSnapshot === "function") {
      return safeCall(globalScope.Marble.getSnapshot, null);
    }
    if (globalScope.marble && typeof globalScope.marble.getSnapshot === "function") {
      return safeCall(globalScope.marble.getSnapshot, null);
    }
    return null;
  }

  function getBridges() {
    if (globalScope.AdjustableBridge && typeof globalScope.AdjustableBridge.getBridges === "function") {
      return safeCall(globalScope.AdjustableBridge.getBridges, []);
    }
    if (globalScope.AdjustableBridge && typeof globalScope.AdjustableBridge.getBridgeList === "function") {
      return safeCall(globalScope.AdjustableBridge.getBridgeList, []);
    }
    return [];
  }

  function getSelectedBridgeIndex() {
    if (globalScope.AdjustableBridge && typeof globalScope.AdjustableBridge.getSelectedIndex === "function") {
      return safeCall(globalScope.AdjustableBridge.getSelectedIndex, 0);
    }
    if (globalScope.AdjustableBridge && typeof globalScope.AdjustableBridge.getSelected === "function") {
      const sel = safeCall(globalScope.AdjustableBridge.getSelected, null);
      if (sel && typeof sel.index === "number") return sel.index;
    }
    return 0;
  }

  function getMirrors() {
    if (globalScope.Mirrors) {
      if (typeof globalScope.Mirrors.getMirrors === "function") {
        const m = safeCall(globalScope.Mirrors.getMirrors, []);
        if (Array.isArray(m)) return m;
      }
      if (typeof globalScope.Mirrors.getState === "function") {
        const s = safeCall(globalScope.Mirrors.getState, null);
        if (s && Array.isArray(s.mirrors)) return s.mirrors;
      }
      if (typeof globalScope.Mirrors.getAll === "function") {
        const m = safeCall(globalScope.Mirrors.getAll, []);
        if (Array.isArray(m)) return m;
      }
    }
    return [];
  }

  function getSwitches() {
    if (globalScope.Switches && typeof globalScope.Switches.getSwitches === "function") {
      return safeCall(globalScope.Switches.getSwitches, []);
    }
    if (globalScope.Switches && typeof globalScope.Switches.getAll === "function") {
      return safeCall(globalScope.Switches.getAll, []);
    }
    return [];
  }

  function getWind() {
    if (globalScope.Wind) {
      if (typeof globalScope.Wind.getState === "function") {
        return safeCall(globalScope.Wind.getState, null);
      }
      if (typeof globalScope.Wind.getWind === "function") {
        return safeCall(globalScope.Wind.getWind, null);
      }
      if (typeof globalScope.Wind.getCurrent === "function") {
        return safeCall(globalScope.Wind.getCurrent, null);
      }
      if (typeof globalScope.Wind.getWindAt === "function") {
        return safeCallArgs(globalScope.Wind.getWindAt, [0, 0], null);
      }
    }
    return null;
  }

  function getMicrometer() {
    const m1 = globalScope.Micrometer;
    if (!m1) return null;
    return {
      getReading: function () {
        if (typeof m1.getReading === "function") return safeCall(m1.getReading, 0);
        if (typeof m1.readingMM === "number") return m1.readingMM;
        if (typeof m1.reading === "number") return m1.reading;
        return 0;
      },
      getTarget: function () {
        if (typeof m1.getTarget === "function") return safeCall(m1.getTarget, 0);
        if (typeof m1.targetMM === "number") return m1.targetMM;
        if (typeof m1.target === "number") return m1.target;
        return 0;
      },
      status: m1.status || "OK"
    };
  }

  function getCheckpoints() {
    const level = getCurrentLevel();
    return level && Array.isArray(level.checkpoints) ? level.checkpoints : [];
  }

  function getGameState() {
    return globalScope.GameState || null;
  }

  function isPaused() {
    if (typeof globalScope.isPaused === "boolean") return globalScope.isPaused;
    if (globalScope.GameState) {
      if (typeof globalScope.GameState.paused === "boolean") return globalScope.GameState.paused;
      if (typeof globalScope.GameState.isPaused === "boolean") return globalScope.GameState.isPaused;
    }
    if (globalScope.Game && typeof globalScope.Game.isPaused === "function") {
      return safeCall(globalScope.Game.isPaused, false);
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // 4. Host object
  // ---------------------------------------------------------------------------
  function buildHost() {
    return {
      getLevel: getCurrentLevel,
      getLevelIndex: getLevelIndex,
      getMarble: getMarbleSnapshot,
      getBridges: getBridges,
      getSelectedBridgeIndex: getSelectedBridgeIndex,
      getMirrors: getMirrors,
      getSwitches: getSwitches,
      getWind: getWind,
      getMicrometer: getMicrometer,
      getCheckpoints: getCheckpoints,
      getGameState: getGameState,
      isPaused: isPaused
    };
  }

  // ---------------------------------------------------------------------------
  // 5. Event hooks — non-destructive wrapping
  // ---------------------------------------------------------------------------
  function wrapMethod(obj, methodName, onAfter) {
    if (!obj || typeof obj[methodName] !== "function") return false;
    const original = obj[methodName];
    obj[methodName] = function () {
      const result = original.apply(this, arguments);
      try {
        onAfter(result, arguments);
      } catch (_e) { /* ignore */ }
      return result;
    };
    return true;
  }

  function hookGameEvents() {
    if (state.hooked) return;
    state.hooked = true;

    // ── Levels: level transitions ────────────────────────────────────────
    if (globalScope.Levels) {
      ["onLevelLoaded", "loadLevel", "startLevel", "load", "goto"].forEach(function (fnName) {
        wrapMethod(globalScope.Levels, fnName, function () {
          const level = getCurrentLevel();
          if (level && globalScope.Phase16HUD) {
            globalScope.Phase16HUD.onLevelStart(level, getLevelIndex());
          }
        });
      });
    }

    // ── AdjustableBridge: commit notifications ───────────────────────────
    if (globalScope.AdjustableBridge) {
      ["commitManualCalibration", "commitCalibration"].forEach(function (fnName) {
        wrapMethod(globalScope.AdjustableBridge, fnName, function (result) {
          if (result && globalScope.Phase16HUD) {
            globalScope.Phase16HUD.onBridgeCommitted(result);
          }
        });
      });
    }

    // ── Marble: release / loss ───────────────────────────────────────────
    if (globalScope.Marble) {
      wrapMethod(globalScope.Marble, "releaseLaunch", function () {
        if (globalScope.Phase16HUD) globalScope.Phase16HUD.onMarbleReleased();
      });
      wrapMethod(globalScope.Marble, "reset", function () {
        // Reset can mean respawn or new attempt; don't toast here — detection
        // loop handles death via isDead flag.
      });
    }

    // ── Mirrors: alignment ───────────────────────────────────────────────
    if (globalScope.Mirrors) {
      ["setAngle", "setMirrorAngle", "rotate", "setMirror"].forEach(function (fnName) {
        wrapMethod(globalScope.Mirrors, fnName, function (_result, args) {
          if (!globalScope.Phase16HUD) return;
          const mirrors = getMirrors();
          // Try to identify which mirror changed
          let changedIdx = -1;
          if (args && typeof args[0] === "number") changedIdx = args[0];
          if (changedIdx >= 0 && mirrors[changedIdx]) {
            const m = mirrors[changedIdx];
            if (m.aligned === true) {
              globalScope.Phase16HUD.onMirrorAligned(m);
            }
          }
          // Check if all are aligned now
          if (mirrors.length > 0 &&
              mirrors.every(function (mm) { return mm && mm.aligned === true; })) {
            globalScope.Phase16HUD.onAllMirrorsAligned();
          }
        });
      });
    }

    // ── Marble goal capture ──────────────────────────────────────────────
    if (globalScope.Marble) {
      wrapMethod(globalScope.Marble, "captureAtGoal", function () {
        if (globalScope.Phase16HUD) {
          const snapshot = getMarbleSnapshot();
          globalScope.Phase16HUD.onCheckpointReached({
            id: "goal",
            name: "Summit Gate"
          });
          void snapshot;
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Transition detection (checkpoint + marble death + level change)
  // ---------------------------------------------------------------------------
  function detectTransitions() {
    // ── Checkpoint diff ──────────────────────────────────────────────────
    const marble = getMarbleSnapshot();
    if (marble && marble.checkpointsReached) {
      const reached = marble.checkpointsReached;
      let keys = [];
      if (typeof reached.forEach === "function") {
        reached.forEach(function (_v, k) { keys.push(k); });
      } else if (typeof reached === "object") {
        keys = Object.keys(reached);
      }
      keys.forEach(function (k) {
        if (!state.lastCheckpointIds[k]) {
          state.lastCheckpointIds[k] = true;
          if (globalScope.Phase16HUD) {
            // Look up the checkpoint name from level
            const level = getCurrentLevel();
            let cpName = k;
            if (level && Array.isArray(level.checkpoints)) {
              const cp = level.checkpoints.find(function (c) { return c.id === k; });
              if (cp && (cp.name || cp.label)) cpName = cp.name || cp.label;
            }
            globalScope.Phase16HUD.onCheckpointReached({ id: k, name: cpName });
          }
        }
      });
    }

    // ── Marble death detection ───────────────────────────────────────────
    const isDead = marble && marble.isDead === true;
    if (isDead && !state.lastMarbleDead) {
      if (globalScope.Phase16HUD) globalScope.Phase16HUD.onMarbleLost();
    }
    state.lastMarbleDead = Boolean(isDead);

    // ── Level change detection ───────────────────────────────────────────
    const level = getCurrentLevel();
    const code = level && level.code ? level.code : null;
    if (code && code !== state.lastLevelCode) {
      state.lastLevelCode = code;
      // Reset checkpoint tracking for new level
      state.lastCheckpointIds = {};
      state.lastMarbleDead = false;
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Update loop
  // ---------------------------------------------------------------------------
  function loop(now) {
    if (!state.running) return;
    const dt = Math.min(0.05, Math.max(0, (now - state.lastTime) / 1000));
    state.lastTime = now;

    if (globalScope.Phase16HUD) {
      try {
        globalScope.Phase16HUD.update(dt);
      } catch (err) {
        console.error("[Phase16Bootstrap] HUD update error:", err);
      }
    }
    try {
      detectTransitions();
    } catch (_e) { /* ignore */ }

    globalScope.requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------------------
  // 8. Start / stop
  // ---------------------------------------------------------------------------
  function start() {
    if (!globalScope.Phase16HUD) {
      console.warn("[Phase16Bootstrap] Phase16HUD not loaded. Load phase16.js before phase16-bootstrap.js.");
      return false;
    }
    if (state.running) return true;

    const ok = globalScope.Phase16HUD.init(buildHost());
    state.hudReady = ok;
    if (!ok) {
      console.warn("[Phase16Bootstrap] Phase16HUD.init() failed.");
      return false;
    }

    hookGameEvents();

    // Seed level info so the HUD reflects the current level immediately
    const level = getCurrentLevel();
    if (level) {
      state.lastLevelCode = level.code || null;
      globalScope.Phase16HUD.onLevelStart(level, getLevelIndex());
    } else {
      // Level may not be loaded yet; the Levels hook will fire onLevelStart later
      globalScope.Phase16HUD.showHint(
        "Welcome \u2014 calibrate bridges, align mirrors, and guide the marble.",
        6000
      );
    }

    state.running = true;
    state.lastTime = globalScope.performance ? globalScope.performance.now() : Date.now();
    globalScope.requestAnimationFrame(loop);
    return true;
  }

  function stop() {
    state.running = false;
  }

  // ---------------------------------------------------------------------------
  // 9. Public notification helpers (for script.js to call directly)
  // ---------------------------------------------------------------------------
  function notifyLevelComplete(stats) {
    if (globalScope.Phase16HUD) {
      globalScope.Phase16HUD.onLevelComplete(stats || {});
    }
  }

  function notifyLevelFailed(reason) {
    if (globalScope.Phase16HUD) {
      globalScope.Phase16HUD.onLevelFailed(reason || "Calibration failed");
    }
  }

  function notifyToast(message, type, durationMs) {
    if (globalScope.Phase16HUD) {
      globalScope.Phase16HUD.showToast(message, type || "info", durationMs);
    }
  }

  function notifyHint(text, durationMs) {
    if (globalScope.Phase16HUD) {
      globalScope.Phase16HUD.showHint(text, durationMs);
    }
  }

  // ---------------------------------------------------------------------------
  // 10. Auto-start
  // ---------------------------------------------------------------------------
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    // DOM already ready (defer or late-loaded script)
    // Wait one tick so any synchronous module init finishes first
    setTimeout(start, 0);
  }

  // ---------------------------------------------------------------------------
  // 11. Export
  // ---------------------------------------------------------------------------
  globalScope.Phase16Bootstrap = {
    start: start,
    stop: stop,
    notifyLevelComplete: notifyLevelComplete,
    notifyLevelFailed: notifyLevelFailed,
    notifyToast: notifyToast,
    notifyHint: notifyHint
  };
})(window);