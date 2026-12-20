/**
 * script.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Engine (Phase 1–15)
 */

(function initializeGame(globalScope) {
  "use strict";

  // ===========================================================================
  // 1. Constants & config
  // ===========================================================================
  const CFG = Object.freeze({
    CANVAS_W: 1280,
    CANVAS_H: 720,
    FIXED_DT: 1 / 60,
    MAX_FRAME_DT: 0.05,
    SAVE_KEY: "csc_progress_v1",
    DEFAULT_LEVEL_CODE: "LVL-01"
  });

  // ===========================================================================
  // 2. Global state
  // ===========================================================================
  const game = {
    canvas: null,
    ctx: null,
    running: false,
    paused: false,
    screen: "MAIN_MENU",
    levelIndex: 0,
    level: null,
    runtime: null,
    elapsed: 0,
    lastFrameTime: 0,
    accumulator: 0,
    rafId: 0,

    keys: Object.create(null),
    pointer: { x: 0, y: 0, down: false, dragging: false },
    hoverTarget: null,
    activeDrag: null,

    marbleReleased: false,
    levelTimer: 0,
    livesLeft: 3,
    completed: false,
    failed: false,
    finishWarned: false,

    hudVisible: true,
    tutorialVisible: false,
    tutorialStep: 0,

    progress: {
      unlocked: ["LVL-01"],
      completed: {},
      lastLevel: "LVL-01"
    },

    _windDamperSync: null
  };

  // ===========================================================================
  // 3. Utility helpers
  // ===========================================================================
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function nowMs() { return performance.now(); }

  function $(id) { return document.getElementById(id); }
  function show(el, visible) {
    if (!el) return;
    if (visible) el.classList.remove("is-hidden");
    else el.classList.add("is-hidden");
  }
  function setHidden(el, hidden) {
    if (!el) return;
    el.hidden = Boolean(hidden);
  }

  function showToast(msg, durationMs) {
    /* Phase 16: all game messages flow through the HUD notification stack
       (typed success / warning / danger styling). The legacy banner is only
       used if the HUD module is unavailable. */
    if (globalScope.Hud && globalScope.Hud.isReady && globalScope.Hud.isReady()) {
      globalScope.Hud.notify(msg, null, durationMs);
      return;
    }
    const el = $("toast-banner");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => { el.hidden = true; }, durationMs || 2200);
  }

  function playTone(freq, dur, type) {
    try {
      if (globalScope.AudioEngine && globalScope.AudioEngine.playTone) {
        globalScope.AudioEngine.playTone(freq, dur, type);
      }
    } catch (_e) { /* ignore */ }
  }

  // ===========================================================================
  // 4. Progression persistence
  // ===========================================================================
  function loadProgress() {
    try {
      const raw = localStorage.getItem(CFG.SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.unlocked)) {
        game.progress.unlocked = parsed.unlocked;
        game.progress.completed = parsed.completed || {};
        game.progress.lastLevel = parsed.lastLevel || CFG.DEFAULT_LEVEL_CODE;
      }
    } catch (_e) { /* ignore */ }
  }
  function saveProgress() {
    try {
      localStorage.setItem(CFG.SAVE_KEY, JSON.stringify(game.progress));
    } catch (_e) { /* ignore */ }
  }
  function unlockNextLevel(code) {
    const level = LEVELS[code];
    if (!level || !level.completion || !level.completion.unlockNext) return;
    const next = level.completion.unlockNext;
    if (!game.progress.unlocked.includes(next)) {
      game.progress.unlocked.push(next);
      saveProgress();
    }
  }
  function markCompleted(code, stats) {
    game.progress.completed[code] = Object.assign({ at: Date.now() }, stats || {});
    saveProgress();
  }

  // ===========================================================================
  // 5. Level resolution
  // ===========================================================================
  function resolveLevel(input) {
    if (input && typeof input === "object" && input.code) return input;

    if (typeof input === "number") {
      if (typeof LEVEL_ORDER !== "undefined" && LEVEL_ORDER[input]) {
        return LEVELS[LEVEL_ORDER[input]];
      }
      if (Array.isArray(LEVELS)) return LEVELS[input];
      if (typeof GAME_LEVELS !== "undefined" && Array.isArray(GAME_LEVELS)) {
        return GAME_LEVELS[input];
      }
      return LEVELS[CFG.DEFAULT_LEVEL_CODE];
    }

    if (typeof input === "string") {
      return LEVELS[input] || LEVELS[CFG.DEFAULT_LEVEL_CODE];
    }

    return LEVELS[CFG.DEFAULT_LEVEL_CODE];
  }

  function normalizeLevel(level) {
    if (!level || typeof level !== "object") {
      console.error("[normalizeLevel] Invalid level, falling back to LVL-01");
      level = LEVELS[CFG.DEFAULT_LEVEL_CODE];
    }
    level.code = level.code || CFG.DEFAULT_LEVEL_CODE;
    level.name = level.name || level.code;
    level.subtitle = level.subtitle || "";
    level.bridges = Array.isArray(level.bridges) ? level.bridges : [];
    level.towers = Array.isArray(level.towers) ? level.towers : [];
    level.platforms = Array.isArray(level.platforms) ? level.platforms : [];
    level.hazards = Array.isArray(level.hazards) ? level.hazards : [];
    level.checkpoints = Array.isArray(level.checkpoints) ? level.checkpoints : [];
    level.mirrors = Array.isArray(level.mirrors) ? level.mirrors : [];
    level.movingSections = Array.isArray(level.movingSections) ? level.movingSections : [];
    level.windZones = Array.isArray(level.windZones) ? level.windZones : [];
    level.micrometerTargets = Array.isArray(level.micrometerTargets) ? level.micrometerTargets : [];
    level.stations = level.stations || {
      base: { x: 120, width: 96, height: 46, groundY: 540 },
      summit: { x: 1160, width: 96, height: 46, groundY: 320 }
    };
    level.terrain = level.terrain || {
      type: "alpine",
      points: [{ x: 0, y: 560 }, { x: 1280, y: 320 }]
    };
    level.completion = level.completion || {
      requireAllBridgesSafe: true,
      requireAllMirrorsAligned: false,
      requireAllCheckpoints: false,
      maxLives: 3,
      timeLimitSec: 180,
      goalX: level.stations.summit.x,
      goalY: level.stations.summit.groundY,
      title: "Level Complete!",
      unlockNext: null
    };
    return level;
  }

  // ===========================================================================
  // 6. Terrain / bridge sampling
  // ===========================================================================
  function getTerrainYAt(x) {
    if (globalScope.LevelUtils && globalScope.LevelUtils.getTerrainYAt) {
      return globalScope.LevelUtils.getTerrainYAt(game.level, x);
    }
    return 560;
  }
  function getBridgeYAt(bridge, x) {
    if (globalScope.LevelUtils && globalScope.LevelUtils.getBridgeYAt) {
      return globalScope.LevelUtils.getBridgeYAt(bridge, x);
    }
    return 560;
  }
  function getWindMotionFallback(bridge, idx) {
    const level = game.level;
    if (!level || !level.windZones || level.windZones.length === 0) {
      return { swayX: 0, swayY: 0, windLoadMm: 0 };
    }
    const cx = (bridge.anchorA.x + bridge.anchorB.x) * 0.5;
    let force = 0;
    for (const z of level.windZones) {
      if (cx >= z.x1 && cx <= z.x2) {
        const gust = Math.sin((game.elapsed / (z.periodSec || 4)) * Math.PI * 2) * (z.gustAmp || 0);
        force += (z.baseForce || 0) + gust;
      }
    }
    const damper = globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn
      ? globalScope.InteractiveSwitches.isDamperOn() : false;
    const damp = damper ? 0.15 : 1.0;
    return {
      swayX: (force / 1000) * 2.2 * damp,
      swayY: 0,
      windLoadMm: (force / 1000) * 0.4 * damp
    };
  }

  // ===========================================================================
  // 7. Mirror-system facade (Phase 14)
  // ===========================================================================
  function getMirrorModule() {
    if (globalScope.Mirrors) return globalScope.Mirrors;
    if (globalScope.MirrorSystem) return globalScope.MirrorSystem;
    if (globalScope.MirrorPanels) return globalScope.MirrorPanels;
    return null;
  }

  function mirrorsAllAligned() {
    const level = game.level;
    if (!level || !level.mirrors || level.mirrors.length === 0) return true;
    const M = getMirrorModule();
    if (!M) return true;
    if (typeof M.isAllAligned === "function") return M.isAllAligned();
    if (typeof M.allMirrorsAligned === "function") return M.allMirrorsAligned();
    if (typeof M.allAligned === "function") return M.allAligned();
    return true;
  }

  function mirrorsAlignedCount() {
    const M = getMirrorModule();
    if (!M) return 0;
    if (typeof M.getAlignedCount === "function") return M.getAlignedCount();
    if (typeof M.countAligned === "function") return M.countAligned();
    if (typeof M.alignedCount === "function") return M.alignedCount();
    return 0;
  }

  function mirrorsTotalCount() {
    const level = game.level;
    return level && Array.isArray(level.mirrors) ? level.mirrors.length : 0;
  }

  function mirrorSelected() {
    const M = getMirrorModule();
    if (!M) return null;
    if (typeof M.getSelected === "function") return M.getSelected();
    return null;
  }

  function mirrorRotateSelected(steps) {
    const M = getMirrorModule();
    if (!M) return false;
    const sel = mirrorSelected();
    if (!sel) return false;
    if (typeof M.rotateMirror === "function") {
      M.rotateMirror(sel.id, steps);
      return true;
    }
    if (typeof M.toggleMirror === "function") {
      M.toggleMirror(sel.id);
      return true;
    }
    return false;
  }

  function mirrorSelectDelta(delta) {
    const M = getMirrorModule();
    if (!M || typeof M.selectMirror !== "function") return;
    M.selectMirror(delta);
  }

  function mirrorHandleClick(x, y) {
    const M = getMirrorModule();
    if (!M) return false;
    if (typeof M.handleClick === "function") return M.handleClick(x, y);
    if (typeof M.hitTestMirror === "function") {
      const hit = M.hitTestMirror(x, y);
      if (hit && hit.mirror) {
        if (typeof M.toggleMirror === "function") M.toggleMirror(hit.mirror.id);
        return true;
      }
    }
    return false;
  }

  function mirrorHitTest(x, y) {
    const M = getMirrorModule();
    if (!M || typeof M.hitTestMirror !== "function") return null;
    return M.hitTestMirror(x, y);
  }

  function mirrorAttach(host) {
    const M = getMirrorModule();
    if (!M) return;
    if (typeof M.attach === "function") M.attach(host);
  }

  function mirrorRebuild(options) {
    const M = getMirrorModule();
    if (!M) return;
    if (typeof M.rebuild === "function") M.rebuild(options);
    else if (typeof M.attach === "function") M.attach(makeHost());
  }

  function mirrorUpdate(dt) {
    const M = getMirrorModule();
    if (M && typeof M.update === "function") M.update(dt, { pollSwitches: false });
  }

  function mirrorRender(ctx, isGameplay, interaction) {
    const M = getMirrorModule();
    if (M && typeof M.render === "function") {
      M.render(ctx, isGameplay, interaction);
    }
  }

  // ===========================================================================
  // 8. createLevelRuntime
  // ===========================================================================
  function createLevelRuntime(input) {
    const level = normalizeLevel(resolveLevel(input));

    const runtime = {
      level,
      code: level.code,
      goalX: level.completion.goalX,
      goalY: level.completion.goalY,
      timeLimitSec: level.completion.timeLimitSec || 180,
      maxLives: level.completion.maxLives || 3,
      elapsed: 0,
      windPhase: 0,
      bridges: [],
      moving: (level.movingSections || []).map((ms) => ({
        id: ms.id,
        bridgeId: ms.bridgeId,
        amplitudePx: ms.amplitudePx || 20,
        periodSec: ms.periodSec || 5,
        phase: ms.phase || 0
      }))
    };
    return runtime;
  }

  // ===========================================================================
  // 9. Game state initialization
  // ===========================================================================
  function createInitialGameState() {
    const idx = 0;
    const level = resolveLevel(idx);
    const runtime = createLevelRuntime(level);
    game.levelIndex = idx;
    game.level = runtime.level;
    game.runtime = runtime;
    return runtime;
  }

  // ===========================================================================
  // 10. Subsystem wiring
  // ===========================================================================
  function makeHost() {
    return {
      getLevel: () => game.level,
      getTerrainYAt,
      getBridgeYAt,
      /* Phase 15: delegate bridge motion to the Wind module. */
      getWindMotion: (bridge, idx) => {
        if (globalScope.Wind && globalScope.Wind.getWindMotion) {
          return globalScope.Wind.getWindMotion(bridge, idx);
        }
        return getWindMotionFallback(bridge, idx);
      },
      getSwitchState: (switchId) => {
        if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.getSwitchState) {
          return globalScope.InteractiveSwitches.getSwitchState(switchId);
        }
        if (globalScope.Switches && globalScope.Switches.getSwitchState) {
          return globalScope.Switches.getSwitchState(switchId);
        }
        return null;
      },
      onWindWarning: (warn) => {
        updateWindHud(warn);
        if (warn && warn.level === "DANGER") {
          showToast("⚠ GALE FORCE — brace the bridges");
        } else if (warn && warn.level === "WARN") {
          showToast("Strong crosswind — hold steady");
        }
      },
      onToggle: (sw) => {
        if (sw && sw.kind === "mirror") {
          showToast(`Mirror relay ${sw.code} toggled`);
        }
      },
      onMirrorRotated: (mirror, newAngleDeg) => {
        playTone(420, 0.05, "triangle");
        updateMirrorHud();
      },
      onMirrorAligned: (mirror) => {
        showToast(`${mirror.code} aligned at ${Math.round(mirror.angleDeg)}°`);
        updateMirrorHud();
      },
      onMirrorMisaligned: () => {
        updateMirrorHud();
      },
      onAllAligned: () => {
        showToast("All mirrors aligned — barrier released");
        updateMirrorHud();
      },
      onBarrierRelease: () => {
        const Sw = globalScope.InteractiveSwitches || globalScope.Switches;
        if (Sw && typeof Sw.releaseBarrier === "function") Sw.releaseBarrier();
      }
    };
  }

  function attachSubsystems() {
    const host = makeHost();

    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.attach) {
      globalScope.AdjustableBridge.attach(host);
    }
    /* Phase 15: attach the wind system with the same host. */
    if (globalScope.Wind && globalScope.Wind.attach) {
      globalScope.Wind.attach(host);
    }
    if (globalScope.Marble && globalScope.Marble.attach) {
      globalScope.Marble.attach({
        getLevel: () => game.level,
        getColliders: () => ({}),
        getTerrainYAt,
        getBridgeYAt,
        getCatchNetYAt: () => null,
        getActiveBarrier: () => null,
        getWindForce: () => 0,
        getWindForceAt: (x, t) => {
          /* Phase 15: delegate to the wind module. */
          if (globalScope.Wind && globalScope.Wind.getForceForMarble) {
            return globalScope.Wind.getForceForMarble(x, t);
          }
          if (!game.level || !game.level.windZones) return 0;
          let force = 0;
          for (const z of game.level.windZones) {
            if (x >= z.x1 && x <= z.x2) {
              const gust = Math.sin((t / (z.periodSec || 4)) * Math.PI * 2) * (z.gustAmp || 0);
              force += (z.baseForce || 0) + gust;
            }
          }
          return force;
        },
        onLand: () => {},
        onFall: () => {
          if (game.level && game.level.code === "LVL-05") {
            onMarbleFall();
          } else if (globalScope.Marble) {
            globalScope.Marble.reset();
          }
        },
        onHop: () => {},
        onCatchNetBounce: () => {},
        onRespawn: () => {},
        onCheckpoint: () => {},
        onGoal: () => {}
      });
    }
    if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.attach) {
      globalScope.InteractiveSwitches.attach(host);
    }
    mirrorAttach(host);
    if (globalScope.Micrometer && globalScope.Micrometer.attach) {
      globalScope.Micrometer.attach(host);
    }

    /* Phase 14: hook switch toggles → mirror rotations. */
    const Sw = globalScope.InteractiveSwitches || globalScope.Switches;
    if (Sw && typeof Sw.onToggle === "function" && !Sw.__mirrorHooked) {
      const prev = Sw.onToggle;
      Sw.onToggle = function (switchId, isOn) {
        if (typeof prev === "function") prev.call(this, switchId, isOn);
        const M = getMirrorModule();
        if (M && typeof M.handleSwitchToggle === "function") {
          M.handleSwitchToggle(switchId, isOn);
        }
      };
      Sw.__mirrorHooked = true;
    }

    /* Phase 15: keep the Wind module's damper flag in sync with the switch. */
    if (Sw && typeof Sw.isDamperOn === "function" && globalScope.Wind && globalScope.Wind.setDamper) {
      game._windDamperSync = () => {
        try { globalScope.Wind.setDamper(Boolean(Sw.isDamperOn())); } catch (_e) {}
      };
      game._windDamperSync();
    }
  }

  // ===========================================================================
  // 11. Level loading
  // ===========================================================================
  function loadLevel(input) {
    const level = normalizeLevel(resolveLevel(input));
    const idx = (typeof LEVEL_ORDER !== "undefined")
      ? LEVEL_ORDER.indexOf(level.code)
      : 0;

    game.levelIndex = idx >= 0 ? idx : 0;
    game.level = level;
    game.runtime = createLevelRuntime(level);
    game.elapsed = 0;
    game.levelTimer = 0;
    game.livesLeft = level.completion.maxLives || 3;
    game.marbleReleased = false;
    game.completed = false;
    game.failed = false;
    game.finishWarned = false;

    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.rebuild) {
      globalScope.AdjustableBridge.rebuild();
    }
    if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.rebuild) {
      globalScope.InteractiveSwitches.rebuild();
    }
    if (globalScope.Marble && globalScope.Marble.reset) {
      globalScope.Marble.reset();
    }
    mirrorRebuild();

    /* Phase 15: rebuild the wind profile for the new level. */
    if (globalScope.Wind && globalScope.Wind.rebuild) {
      globalScope.Wind.rebuild();
    }
    updateWindHud(null);

    const caption = $("hud-level-caption");
    if (caption) caption.textContent = `${level.code} · ${level.name}`;

    document.querySelectorAll(".level-pill").forEach((pill) => {
      const i = Number(pill.dataset.level);
      pill.classList.toggle("is-active", i === game.levelIndex);
    });

    updateHUD();
    updateMirrorHud();
  }

  // ===========================================================================
  // 12. Screen navigation
  // ===========================================================================
  function setScreen(name) {
    game.screen = name;
    const screens = [
      "MAIN_MENU", "LEVEL_SELECT", "INSTRUCTIONS", "SETTINGS",
      "PAUSED", "LEVEL_COMPLETE", "LEVEL_FAILED", "EXIT"
    ];
    screens.forEach((s) => {
      const el = document.querySelector(`[data-screen="${s}"]`);
      if (!el) return;
      const active = (s === name);
      el.hidden = !active;
      el.classList.toggle("is-active", active);
    });

    const hud = $("hud-overlay");
    const bar = $("bottom-gameplay-bar");
    const inGame = (name === "PLAYING" || name === "PAUSED");
    if (hud) hud.classList.toggle("is-hidden", !inGame);
    if (bar) bar.classList.toggle("is-hidden", !inGame);

    if (name === "MAIN_MENU") updateMainMenu();
    if (name === "LEVEL_SELECT") renderLevelCards();
    if (name === "PAUSED") updatePauseSummary();
    if (name === "LEVEL_COMPLETE") updateCompleteSummary();
    if (name === "LEVEL_FAILED") updateFailedSummary();
  }

  // ===========================================================================
  // 13. Main loop
  // ===========================================================================
  function startLoop() {
    if (game.running) return;
    game.running = true;
    game.lastFrameTime = nowMs();
    game.rafId = requestAnimationFrame(frame);
  }
  function stopLoop() {
    game.running = false;
    if (game.rafId) cancelAnimationFrame(game.rafId);
    game.rafId = 0;
  }

  function frame(ts) {
    if (!game.running) return;
    game.rafId = requestAnimationFrame(frame);

    let dt = (ts - game.lastFrameTime) / 1000;
    game.lastFrameTime = ts;
    if (!isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, CFG.MAX_FRAME_DT);

    if (!game.paused && game.screen === "PLAYING") {
      update(dt);
    }
    render();
  }

  // ===========================================================================
  // 14. Update
  // ===========================================================================
  function update(dt) {
    game.elapsed += dt;
    if (game.runtime) game.runtime.elapsed += dt;

    updateMovingSections(game.elapsed);

    /* Phase 15: advance the wind field and mirror the damper state. */
    if (game._windDamperSync) game._windDamperSync();
    if (globalScope.Wind && globalScope.Wind.update) {
      globalScope.Wind.update(dt, game.elapsed);
    }

    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.update) {
      const damperOn = globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn
        ? globalScope.InteractiveSwitches.isDamperOn() : false;
      globalScope.AdjustableBridge.update(dt, {
        dragActive: game.pointer.dragging,
        holdUp: Boolean(game.keys["ArrowUp"] || game.keys["w"]),
        holdDown: Boolean(game.keys["ArrowDown"] || game.keys["s"]),
        damperActive: damperOn
      });

      /* Phase 15: apply per-bridge wind stabilization. */
      if (globalScope.Wind && globalScope.Wind.applyStabilization &&
          globalScope.AdjustableBridge.getBridges) {
        const bridges = globalScope.AdjustableBridge.getBridges();
        for (let i = 0; i < bridges.length; i += 1) {
          const b = bridges[i];
          const delta = globalScope.Wind.applyStabilization(b, dt);
          if (delta !== 0) {
            b.stability = clamp(b.stability + delta, 0, 100);
          }
        }
      }
    }

    if (globalScope.Marble && globalScope.Marble.update) {
      globalScope.Marble.update(dt);
    }

    if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.update) {
      globalScope.InteractiveSwitches.update(dt, {
        marbleReleased: game.marbleReleased
      });
    }

    mirrorUpdate(dt);

    if (globalScope.Micrometer && globalScope.Micrometer.update) {
      globalScope.Micrometer.update(dt);
    }

    if (globalScope.Phase13 && globalScope.Phase13.phase13Update) {
      globalScope.Phase13.phase13Update(dt, game.elapsed);
    }

    if (game.level && game.level.code === "LVL-05" && !game.completed && !game.failed) {
      game.levelTimer += dt;
      if (game.levelTimer >= (game.level.completion.timeLimitSec || 210)) {
        onLevelFailed("Calibration timer expired");
      }
    }

    updateCheckpoints();
    updateHUD();
    updateMirrorHud();
    updateWindHud(globalScope.Wind && globalScope.Wind.getWarningState
      ? globalScope.Wind.getWarningState() : null);
  }

  function updateMovingSections(t) {
    if (!game.level || !game.level.movingSections || !globalScope.AdjustableBridge) return;
    for (const ms of game.level.movingSections) {
      const b = globalScope.AdjustableBridge.findBridge(ms.bridgeId);
      if (!b) continue;
      const osc = Math.sin((t / (ms.periodSec || 5)) * Math.PI * 2 + (ms.phase || 0)) * (ms.amplitudePx || 20);
      b.movingOffsetPx = osc;
    }
  }

  function updateCheckpoints() {
    if (!game.level || !globalScope.Marble) return;
    const snap = globalScope.Marble.getSnapshot ? globalScope.Marble.getSnapshot() : null;
    if (!snap) return;

    (game.level.checkpoints || []).forEach((cp) => {
      if (!snap.checkpointsReached) return;
      if (snap.checkpointsReached.has(cp.id)) return;
      const dx = snap.x - cp.x;
      const dy = snap.y - cp.y;
      if (Math.hypot(dx, dy) <= (cp.r || 26)) {
        snap.checkpointsReached.add(cp.id);
        showToast(`Checkpoint ${cp.id} reached`);
      }
    });

    const dest = game.level.finalDestination || {
      x: game.level.completion.goalX,
      y: game.level.completion.goalY,
      r: 34
    };
    if (dest) {
      const dx = snap.x - dest.x;
      const dy = snap.y - dest.y;
      const atGoal = Math.hypot(dx, dy) <= (dest.r || 34);
      if (atGoal) {
        tryFinishLevel();
      } else {
        game.finishWarned = false;
      }
    }
  }

  function tryFinishLevel() {
    if (game.completed || game.failed) return;
    const AB = globalScope.AdjustableBridge;

    const calibrationOk = AB ? AB.isCalibrationSafe() : true;
    const mirrorsOk = mirrorsAllAligned();

    if (calibrationOk && mirrorsOk) {
      onLevelComplete();
    } else if (!game.finishWarned) {
      game.finishWarned = true;
      showToast("Calibration or mirrors incomplete — cannot finish");
    }
  }

  function onLevelComplete() {
    if (game.completed) return;
    game.completed = true;
    game.paused = false;

    const level = game.level;
    const AB = globalScope.AdjustableBridge;

    const titleEl = $("complete-level-title");
    if (titleEl) titleEl.textContent = level.completion.title || `${level.name} Complete!`;
    const badgeEl = $("complete-level-badge");
    if (badgeEl) badgeEl.textContent = level.code === "LVL-05" ? "MASTER CHALLENGE COMPLETE" : "SECTOR CALIBRATED";

    const accEl = $("complete-accuracy");
    if (accEl && AB) accEl.textContent = `${AB.getOverallAccuracyPct()}%`;
    const timeEl = $("complete-time");
    if (timeEl) timeEl.textContent = `${game.levelTimer.toFixed(1)}s`;
    const bridgesEl = $("complete-bridges");
    if (bridgesEl && AB) {
      const m = AB.computeMetrics();
      bridgesEl.textContent = `${m.calibratedCount} / ${m.total}`;
    }
    const towersEl = $("complete-towers");
    if (towersEl) towersEl.textContent = "1 / 1";
    const micEl = $("complete-micrometer");
    if (micEl) micEl.textContent = "±5 µm";

    const extraBox = $("complete-extra-box");
    if (extraBox) {
      const hasMirrors = mirrorsTotalCount() > 0;
      extraBox.hidden = !hasMirrors;
      if (hasMirrors) {
        const labelEl = $("complete-extra-label");
        if (labelEl) labelEl.textContent = "Mirrors Aligned";
        const valEl = $("complete-extra-value");
        if (valEl) valEl.textContent = `${mirrorsAlignedCount()} / ${mirrorsTotalCount()}`;
      }
    }

    const unlockNotice = $("complete-unlock-notice");
    if (unlockNotice) {
      const next = level.completion.unlockNext;
      if (next && LEVELS[next]) {
        unlockNotice.textContent = `Next sector unlocked: ${next} · ${LEVELS[next].name}`;
      } else {
        unlockNotice.textContent = "All sectors calibrated — Master Challenge complete!";
      }
    }

    const nextBtn = $("complete-btn-next");
    if (nextBtn) {
      nextBtn.disabled = !(level.completion.unlockNext && LEVELS[level.completion.unlockNext]);
    }

    markCompleted(level.code, {
      timeSec: Number(game.levelTimer.toFixed(1)),
      accuracyPct: AB ? AB.getOverallAccuracyPct() : 100
    });
    unlockNextLevel(level.code);
    updateMainMenu();
    setScreen("LEVEL_COMPLETE");
  }

  function onLevelFailed(reason) {
    if (game.failed) return;
    game.failed = true;
    game.paused = false;

    const reasonEl = $("failed-level-reason");
    if (reasonEl) reasonEl.textContent = reason || "Calibration failed";

    const livesEl = $("failed-lives");
    if (livesEl) livesEl.textContent = `0 / ${game.level.completion.maxLives || 3}`;

    const bridgesEl = $("failed-bridges");
    if (bridgesEl && globalScope.AdjustableBridge) {
      const m = globalScope.AdjustableBridge.computeMetrics();
      bridgesEl.textContent = `${m.calibratedCount} / ${m.total}`;
    }

    const mirrorsEl = $("failed-mirrors");
    if (mirrorsEl) {
      mirrorsEl.textContent = `${mirrorsAlignedCount()} / ${mirrorsTotalCount()}`;
    }

    setScreen("LEVEL_FAILED");
  }

  function onMarbleFall() {
    if (game.completed || game.failed) return;
    game.livesLeft -= 1;
    if (game.livesLeft <= 0) {
      onLevelFailed("All marble attempts were lost");
    } else {
      showToast(`${game.livesLeft} attempts remaining`);
    }
    if (globalScope.Marble && globalScope.Marble.reset) globalScope.Marble.reset();
  }

  // ===========================================================================
  // 15. Render
  // ===========================================================================
  function render() {
    const ctx = game.ctx;
    if (!ctx) return;

    ctx.clearRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);

    const skyGrad = ctx.createLinearGradient(0, 0, 0, CFG.CANVAS_H);
    skyGrad.addColorStop(0, "#0b1420");
    skyGrad.addColorStop(1, "#1e293b");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);

    if (!game.level) return;

    renderTerrain(ctx, game.level);
    renderStations(ctx, game.level);
    renderCheckpoints(ctx, game.level);
    renderFinalDestination(ctx, game.level);

    /* Phase 15: wind streaks + warning ring + sway arrows behind bridges. */
    if (globalScope.Wind && globalScope.Wind.render) {
      globalScope.Wind.render(ctx, true, {
        hoverTarget: game.hoverTarget,
        activeDrag: game.activeDrag,
        elapsed: game.elapsed,
        tutorialHighlight: ""
      });
    }

    mirrorRender(ctx, true, {
      hoverTarget: game.hoverTarget,
      activeDrag: game.activeDrag,
      elapsed: game.elapsed,
      tutorialHighlight: ""
    });

    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.render) {
      const damperOn = globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn
        ? globalScope.InteractiveSwitches.isDamperOn() : false;
      const laserOn = globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isLaserGuideOn
        ? globalScope.InteractiveSwitches.isLaserGuideOn() : false;
      globalScope.AdjustableBridge.render(ctx, true, {
        hoverTarget: game.hoverTarget,
        activeDrag: game.activeDrag,
        damperOn,
        laserGuideOn: laserOn,
        tutorialHighlight: "",
        elapsed: game.elapsed
      });
    }

    if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.render) {
      globalScope.InteractiveSwitches.render(ctx, true, {
        hoverTarget: game.hoverTarget,
        activeDrag: game.activeDrag,
        canRelease: canReleaseMarble(),
        calibrationReady: isCalibrationReady(),
        marbleReleased: game.marbleReleased,
        tutorialHighlight: ""
      });
    }

    renderMarble(ctx);
    renderHUDOverlay(ctx);
  }

  function renderTerrain(ctx, level) {
    const pts = level.terrain && level.terrain.points ? level.terrain.points : [];
    if (pts.length < 2) return;
    ctx.save();
    ctx.fillStyle = "#1e3a2f";
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.lineTo(CFG.CANVAS_W, CFG.CANVAS_H);
    ctx.lineTo(0, CFG.CANVAS_H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
  }

  function renderStations(ctx, level) {
    if (!level.stations) return;
    ["base", "summit"].forEach((key) => {
      const s = level.stations[key];
      if (!s) return;
      const x = s.x - s.width * 0.5;
      const y = s.groundY - s.height;
      ctx.save();
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, s.width, s.height);
      ctx.strokeRect(x, y, s.width, s.height);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(key === "base" ? "BASE" : "SUMMIT", s.x, y + 18);
      ctx.restore();
    });
  }

  function renderCheckpoints(ctx, level) {
    (level.checkpoints || []).forEach((cp) => {
      const reached = globalScope.Marble && globalScope.Marble.getSnapshot
        ? globalScope.Marble.getSnapshot().checkpointsReached.has(cp.id) : false;
      ctx.save();
      ctx.strokeStyle = reached ? "#10b981" : "#38bdf8";
      ctx.lineWidth = reached ? 3 : 2;
      ctx.setLineDash(reached ? [] : [5, 4]);
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, cp.r || 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = reached ? "#10b981" : "#38bdf8";
      ctx.font = "700 10px 'Consolas', monospace";
      ctx.textAlign = "center";
      ctx.fillText(cp.id, cp.x, cp.y - (cp.r || 26) - 6);
      ctx.restore();
    });
  }

  function renderFinalDestination(ctx, level) {
    const dest = level.finalDestination || {
      x: level.completion.goalX,
      y: level.completion.goalY,
      r: 34
    };
    if (!dest) return;
    const ready = isCalibrationReady() && mirrorsAllAligned();
    ctx.save();
    ctx.strokeStyle = ready ? "#10b981" : "#f59e0b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dest.x, dest.y, dest.r || 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ready ? "rgba(16,185,129,0.18)" : "rgba(245,158,11,0.18)";
    ctx.fill();
    ctx.fillStyle = ready ? "#10b981" : "#f59e0b";
    ctx.font = "700 11px 'Consolas', monospace";
    ctx.textAlign = "center";
    ctx.fillText("DESTINATION", dest.x, dest.y - (dest.r || 34) - 8);
    ctx.restore();
  }

  function renderMarble(ctx) {
    if (!globalScope.Marble || !globalScope.Marble.getSnapshot) return;
    const s = globalScope.Marble.getSnapshot();
    if (!s) return;
    ctx.save();
    ctx.fillStyle = "#e2e8f0";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius || 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#0f1e30";
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function renderHUDOverlay(ctx) {
    if (game.screen === "PLAYING" && game.pointer.x && game.pointer.y) {
      ctx.save();
      ctx.strokeStyle = "rgba(56,189,248,0.4)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(game.pointer.x - 8, game.pointer.y);
      ctx.lineTo(game.pointer.x + 8, game.pointer.y);
      ctx.moveTo(game.pointer.x, game.pointer.y - 8);
      ctx.lineTo(game.pointer.x, game.pointer.y + 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ===========================================================================
  // 16. HUD updates
  // ===========================================================================
  function isCalibrationReady() {
    if (!globalScope.AdjustableBridge) return true;
    return globalScope.AdjustableBridge.isCalibrationSafe();
  }
  function canReleaseMarble() {
    return isCalibrationReady() && mirrorsAllAligned() && !game.marbleReleased;
  }

  function updateHUD() {
    const level = game.level;
    if (!level) return;

    const widthEl = $("target-width-readout");
    const heightEl = $("target-height-readout");
    const nodeEl = $("target-node-readout");
    const mirrorsEl = $("target-mirrors-readout");
    const mirrorsBox = $("target-metric-mirrors");
    const windowEl = $("target-window-readout");
    const windowBox = $("target-metric-window");
    const goalEl = $("target-goal-readout");
    const vitalsEl = $("target-vitals-readout");
    const vitalsBox = $("target-metric-vitals");

    const sel = globalScope.AdjustableBridge && globalScope.AdjustableBridge.getSelected
      ? globalScope.AdjustableBridge.getSelected() : null;

    if (widthEl && sel && sel.calibration) {
      widthEl.textContent = `${Math.round(sel.current.widthPx)} / ${sel.calibration.targetWidthPx} px`;
    }
    if (heightEl && sel) {
      heightEl.textContent = `${(sel.deckOffset).toFixed(3)} / ${sel.targetDeckOffset.toFixed(3)} mm`;
    }
    if (nodeEl && sel && sel.calibration) {
      nodeEl.textContent = sel.calibration.status;
    }

    const hasMirrors = mirrorsTotalCount() > 0;
    if (mirrorsBox) mirrorsBox.classList.toggle("is-hidden", !hasMirrors);
    if (hasMirrors && mirrorsEl) {
      mirrorsEl.textContent = `${mirrorsAlignedCount()} / ${mirrorsTotalCount()}`;
    }

    const hasWindow = Boolean(level.wind && level.wind.safeWindow);
    if (windowBox) windowBox.classList.toggle("is-hidden", !hasWindow);
    if (hasWindow && windowEl) {
      windowEl.textContent = `SAFE ${(level.wind.safeWindow.duration || 4).toFixed(1)}s`;
    }

    if (goalEl) {
      goalEl.textContent = canReleaseMarble() ? "READY" : (game.marbleReleased ? "ROLLING" : "AT GATE");
    }

    const isLVL05 = level.code === "LVL-05";
    if (vitalsBox) vitalsBox.classList.toggle("is-hidden", !isLVL05);
    if (isLVL05 && vitalsEl) {
      const remaining = Math.max(0, (level.completion.timeLimitSec || 210) - game.levelTimer);
      vitalsEl.textContent = `${game.livesLeft} · ${remaining.toFixed(0)}s`;
    }

    updateBridgeDock();
    updateSwitchDock();
    updateMarbleDock();
    updateMirrorHud();
  }

  function updateBridgeDock() {
    const sel = globalScope.AdjustableBridge && globalScope.AdjustableBridge.getSelected
      ? globalScope.AdjustableBridge.getSelected() : null;
    const badge = $("dock-bridge-badge");
    const offset = $("dock-bridge-offset");
    const stab = $("dock-bridge-stability");
    const stateEl = $("dock-bridge-state");
    const nodeReading = $("dock-node-reading");
    const nodeTarget = $("dock-node-target");
    const nodeStatus = $("dock-node-status");
    const nodeAcc = $("dock-node-accuracy");
    const commitBtn = $("btn-node-commit");

    if (!sel) return;
    if (badge) badge.textContent = sel.code;
    if (offset) offset.textContent = `Deck: ${sel.deckOffset.toFixed(1)} px`;
    if (stab) stab.textContent = `Stability: ${Math.round(sel.stability)}%`;
    if (stateEl && sel.calibration) stateEl.textContent = `NODE: ${sel.calibration.status}`;

    if (sel.calibration) {
      const c = sel.calibration;
      if (nodeReading) {
        nodeReading.textContent = `W: ${Math.round(c.measuredWidthPx || 0)} · H: ${(c.measuredOffsetPx || 0).toFixed(3)}`;
      }
      if (nodeTarget) {
        nodeTarget.textContent = `Target W: ${c.targetWidthPx} H: ${c.targetDeckOffsetPx.toFixed(3)}`;
      }
      if (nodeStatus) {
        nodeStatus.textContent = `STATE: ${c.status}${c.chainLocked ? " (LOCKED)" : ""}`;
      }
      if (nodeAcc) nodeAcc.textContent = `${c.accuracyPct || 0}%`;
      if (commitBtn) commitBtn.disabled = c.status === "SAFE" || c.chainLocked;
    }
  }

  function updateSwitchDock() {
    if (!globalScope.InteractiveSwitches) return;
    const sw = globalScope.InteractiveSwitches.getSelected
      ? globalScope.InteractiveSwitches.getSelected() : null;
    const badge = $("dock-switch-badge");
    const name = $("dock-switch-name");
    const stateEl = $("dock-switch-state");
    const toggleBtn = $("btn-switch-toggle");
    if (!sw) return;
    if (badge) badge.textContent = sw.code;
    if (name) name.textContent = sw.name;
    if (stateEl) stateEl.textContent = sw.isOn ? "ON" : "OFF";
    if (toggleBtn) toggleBtn.textContent = sw.isOn ? "ON [F]" : "OFF [F]";
  }

  function updateMarbleDock() {
    const snap = globalScope.Marble && globalScope.Marble.getSnapshot
      ? globalScope.Marble.getSnapshot() : null;
    const speedEl = $("dock-marble-speed");
    const surfaceEl = $("dock-marble-surface");
    const releaseBtn = $("btn-marble-release");
    if (snap) {
      if (speedEl) speedEl.textContent = `${Math.round(Math.hypot(snap.vx, snap.vy))} px/s`;
      if (surfaceEl) surfaceEl.textContent = snap.surfaceKind || "Terrain";
    }
    if (releaseBtn) {
      const ready = canReleaseMarble();
      releaseBtn.disabled = !ready;
      releaseBtn.classList.toggle("is-ready", ready);
      releaseBtn.textContent = game.marbleReleased ? "Rolling…"
        : ready ? "Release Marble [G]"
        : "Calibration Unsafe";
    }
  }

  function updateMirrorHud() {
    const alignedEl = $("dock-mirror-aligned");
    const targetEl = $("target-mirrors-readout");
    const pauseEl = $("pause-mirror-summary");
    const extraEl = $("complete-extra-value");
    const failedEl = $("failed-mirrors");

    const aligned = mirrorsAlignedCount();
    const total = mirrorsTotalCount();

    if (alignedEl) alignedEl.textContent = `${aligned} / ${total} ALIGNED`;
    if (targetEl) targetEl.textContent = `${aligned} / ${total}`;
    if (pauseEl) pauseEl.textContent = `Mirrors: ${aligned} / ${total} Aligned`;
    if (extraEl && total > 0) extraEl.textContent = `${aligned} / ${total}`;
    if (failedEl) failedEl.textContent = `${aligned} / ${total}`;

    const sel = mirrorSelected();
    if (sel) {
      const badge = $("dock-mirror-badge");
      const angle = $("dock-mirror-angle");
      const stateEl = $("dock-mirror-state");
      const tgt = $("dock-mirror-target");
      if (badge) badge.textContent = sel.code || "M";
      if (angle) angle.textContent = `Angle: ${Math.round(sel.angleDeg || 0)}°`;
      if (stateEl) stateEl.textContent = `STATE: ${sel.state || "IDLE"}`;
      if (tgt) tgt.textContent = `Target: ${Math.round(sel.targetAngleDeg || 0)}°`;
    }
  }

  /* Phase 15: wind readout + HUD pill. */
  function updateWindHud(warnState) {
    const box = $("target-metric-wind");
    const el = $("target-wind-readout");
    const pill = $("hud-wind-pill");

    const W = globalScope.Wind;
    if (!W || !W.getWindStrength) {
      if (box) box.classList.add("is-hidden");
      if (pill) pill.textContent = "WIND: N/A";
      return;
    }

    const level = game.level;
    const profile = W.getLevelProfile ? W.getLevelProfile(level ? level.code : "LVL-01") : null;
    if (!profile || profile.strength <= 0.01) {
      if (box) box.classList.add("is-hidden");
      if (pill) pill.textContent = "WIND: CALM";
      return;
    }

    const strength = W.getWindStrength();
    const dir = W.getWindDirectionDeg();
    const dirArrow = Math.abs(dir) < 45 ? "→"
      : Math.abs(dir) > 135 ? "←"
      : dir > 0 ? "↘" : "↗";
    const mps = (strength * 12).toFixed(1);
    const tag = strength >= 0.78 ? "GALE"
      : strength >= 0.45 ? "GUST"
      : strength <= 0.2 ? "CALM" : "BREEZE";

    if (box) box.classList.remove("is-hidden");
    if (el) {
      el.textContent = `${dirArrow} ${mps} m/s · ${tag}`;
      if (strength >= 0.78) el.style.color = "#ef4444";
      else if (strength >= 0.45) el.style.color = "#f59e0b";
      else el.style.color = "";
    }
    if (pill) {
      pill.textContent = `WIND: ${tag}`;
      pill.style.color = strength >= 0.78 ? "#ef4444"
        : strength >= 0.45 ? "#f59e0b"
        : "#7dd3fc";
    }
  }

  function updateMainMenu() {
    const progressEl = $("menu-progress-pill");
    const nextEl = $("menu-next-sector-pill");
    const playSub = $("menu-play-sublabel");
    const scenery = $("menu-scenery-caption");

    const completedCount = Object.keys(game.progress.completed || {}).length;
    if (progressEl) progressEl.textContent = `${completedCount} / 5 Sectors Completed`;

    const nextCode = (() => {
      for (const code of (LEVEL_ORDER || ["LVL-01"])) {
        if (game.progress.unlocked.includes(code) && !game.progress.completed[code]) {
          return code;
        }
      }
      return "LVL-05";
    })();
    const nextLevel = LEVELS[nextCode] || LEVELS["LVL-01"];
    if (nextEl) nextEl.textContent = `Next: ${nextLevel.code} · ${nextLevel.name}`;
    if (playSub) playSub.textContent = `Launch ${nextLevel.code} · ${nextLevel.name}`;
    if (scenery) scenery.textContent = `${nextLevel.code} · ${nextLevel.name}`;
  }

  function renderLevelCards() {
    const grid = $("level-cards-grid");
    if (!grid) return;
    grid.innerHTML = "";
    (LEVEL_ORDER || ["LVL-01", "LVL-02", "LVL-03", "LVL-04", "LVL-05"]).forEach((code) => {
      const level = LEVELS[code];
      if (!level) return;
      const unlocked = game.progress.unlocked.includes(code);
      const completed = Boolean(game.progress.completed[code]);

      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card" + (unlocked ? "" : " is-locked") + (completed ? " is-completed" : "");
      card.dataset.levelCode = code;
      card.disabled = !unlocked;
      card.innerHTML = `
        <div class="level-card-badge">${level.code}</div>
        <strong class="level-card-title">${level.name}</strong>
        <small class="level-card-sub">${level.subtitle || ""}</small>
        <span class="level-card-status">${completed ? "✓ Completed" : (unlocked ? "Play" : "Locked")}</span>
      `;
      if (unlocked) {
        card.addEventListener("click", () => {
          loadLevel(code);
          startPlaying();
        });
      }
      grid.appendChild(card);
    });
  }

  function updatePauseSummary() {
    const level = game.level;
    if (!level) return;
    const sub = $("pause-level-subtitle");
    if (sub) sub.textContent = `${level.code} · ${level.name}`;
    const bridgeSummary = $("pause-bridge-summary");
    if (bridgeSummary && globalScope.AdjustableBridge) {
      const m = globalScope.AdjustableBridge.computeMetrics();
      bridgeSummary.textContent = `${m.calibratedCount} / ${m.total} Nodes SAFE`;
    }
    const mirrorSummary = $("pause-mirror-summary");
    if (mirrorSummary) {
      mirrorSummary.textContent = `Mirrors: ${mirrorsAlignedCount()} / ${mirrorsTotalCount()} Aligned`;
    }
  }

  function updateCompleteSummary() { /* populated in onLevelComplete */ }
  function updateFailedSummary() { /* populated in onLevelFailed */ }

  // ===========================================================================
  // 17. Input handlers
  // ===========================================================================
  function onKeyDown(e) {
    const key = e.key;
    game.keys[key] = true;

    if (game.screen === "PLAYING") {
      handleGameplayKey(e);
    } else if (game.screen === "PAUSED") {
      if (key === "Escape" || key === "p" || key === "P") togglePause();
    } else if (game.screen === "MAIN_MENU") {
      /* handled by buttons */
    } else if (game.screen === "LEVEL_COMPLETE" || game.screen === "LEVEL_FAILED") {
      if (key === "Escape") setScreen("MAIN_MENU");
    }

    if (key === "Escape" && game.screen === "PLAYING") togglePause();
  }

  function handleGameplayKey(e) {
    const key = e.key;
    const AB = globalScope.AdjustableBridge;
    const Sw = globalScope.InteractiveSwitches;
    const M = globalScope.Marble;

    if (key === "[") {
      if (mirrorSelected()) mirrorSelectDelta(-1);
      else AB && AB.selectBridge(-1);
      updateHUD();
      return;
    }
    if (key === "]") {
      if (mirrorSelected()) mirrorSelectDelta(1);
      else AB && AB.selectBridge(1);
      updateHUD();
      return;
    }

    if (key === "=" || key === "+") { AB && AB.raiseDeck(); updateHUD(); }
    if (key === "-" || key === "_") { AB && AB.lowerDeck(); updateHUD(); }

    if (key === "q" || key === "Q") { AB && AB.narrowSpan(); updateHUD(); }
    if (key === "e" || key === "E") { AB && AB.widenSpan(); updateHUD(); }
    if (key === "t" || key === "T") { AB && AB.stiffen(); updateHUD(); }
    if (key === "y" || key === "Y") { AB && AB.loosen(); updateHUD(); }

    if (key === "k" || key === "K") {
      if (AB && AB.getSelected) {
        const sel = AB.getSelected();
        if (sel) {
          AB.commitManualCalibration(sel.id);
          updateHUD();
        }
      }
    }
    if (key === "c" || key === "C") {
      if (AB && AB.getSelected) {
        const sel = AB.getSelected();
        if (sel) AB.clearCalibration(sel.id);
      }
    }

    if (key === "g" || key === "G") {
      if (canReleaseMarble()) {
        game.marbleReleased = true;
        if (M && M.releaseLaunch) M.releaseLaunch(1);
        showToast("Marble released");
      } else {
        if (Sw && Sw.triggerGateDenied) Sw.triggerGateDenied();
        showToast("Calibration unsafe — commit all nodes first");
      }
    }

    if (key === "x" || key === "X") { Sw && Sw.cycleSwitch(); updateHUD(); }
    if (key === "f" || key === "F") { Sw && Sw.toggleSelected(); updateHUD(); }

    if (key === "j" || key === "J") { M && M.setInput("left", true, "key"); }
    if (key === "l" || key === "L") { M && M.setInput("right", true, "key"); }
    if (key === "i" || key === "I") { M && M.hopOnce(); }
    if (key === "b" || key === "B") { M && M.reset(); }

    if (key === "m" || key === "M") {
      if (mirrorSelected() && !e.shiftKey) {
        if (mirrorRotateSelected(1)) { updateMirrorHud(); return; }
      }
      if (M) {
        const next = !M.isDriveMode();
        M.setDriveMode(next);
        showToast(`Drive mode ${next ? "ON" : "OFF"}`);
      }
    }
    if (key === "n" || key === "N") {
      if (mirrorSelected()) {
        mirrorRotateSelected(-1);
        updateMirrorHud();
        return;
      }
    }

    if (key === "r" || key === "R") { restartLevel(); }
  }

  function onKeyUp(e) {
    game.keys[e.key] = false;
    const M = globalScope.Marble;
    if (!M) return;
    if (e.key === "j" || e.key === "J") M.setInput("left", false, "key");
    if (e.key === "l" || e.key === "L") M.setInput("right", false, "key");
  }

  function onPointerMove(e) {
    const rect = game.canvas.getBoundingClientRect();
    const scaleX = CFG.CANVAS_W / rect.width;
    const scaleY = CFG.CANVAS_H / rect.height;
    game.pointer.x = (e.clientX - rect.left) * scaleX;
    game.pointer.y = (e.clientY - rect.top) * scaleY;

    if (game.screen !== "PLAYING") return;

    game.hoverTarget = computeHoverTarget(game.pointer.x, game.pointer.y);

    if (game.pointer.down && game.activeDrag) {
      if (game.activeDrag.type === "bridge-deck" && globalScope.AdjustableBridge) {
        const idx = game.activeDrag.index;
        const b = globalScope.AdjustableBridge.getBridges()[idx];
        if (b) {
          const dy = game.pointer.y - game.activeDrag.lastY;
          globalScope.AdjustableBridge.setDeckOffset(idx, b.deckOffset - dy);
          game.activeDrag.lastY = game.pointer.y;
        }
      } else if (game.activeDrag.type === "bridge-span-left" && globalScope.AdjustableBridge) {
        const idx = game.activeDrag.index;
        const b = globalScope.AdjustableBridge.getBridges()[idx];
        if (b) {
          const dx = game.pointer.x - game.activeDrag.lastX;
          globalScope.AdjustableBridge.setSpanExtra(idx, b.spanExtra + dx);
          game.activeDrag.lastX = game.pointer.x;
        }
      } else if (game.activeDrag.type === "bridge-span-right" && globalScope.AdjustableBridge) {
        const idx = game.activeDrag.index;
        const b = globalScope.AdjustableBridge.getBridges()[idx];
        if (b) {
          const dx = game.pointer.x - game.activeDrag.lastX;
          globalScope.AdjustableBridge.setSpanExtra(idx, b.spanExtra + dx);
          game.activeDrag.lastX = game.pointer.x;
        }
      } else if (game.activeDrag.type === "switch" && globalScope.InteractiveSwitches) {
        globalScope.InteractiveSwitches.dragMove(game.pointer.x);
      }
    }
  }

  function onPointerDown(e) {
    if (game.screen !== "PLAYING") return;
    const rect = game.canvas.getBoundingClientRect();
    const scaleX = CFG.CANVAS_W / rect.width;
    const scaleY = CFG.CANVAS_H / rect.height;
    game.pointer.x = (e.clientX - rect.left) * scaleX;
    game.pointer.y = (e.clientY - rect.top) * scaleY;
    game.pointer.down = true;

    if (mirrorHandleClick(game.pointer.x, game.pointer.y)) {
      updateMirrorHud();
      return;
    }

    const target = computeHoverTarget(game.pointer.x, game.pointer.y);
    if (!target) return;

    if (target.type === "release-gate") {
      if (canReleaseMarble()) {
        game.marbleReleased = true;
        if (globalScope.Marble && globalScope.Marble.releaseLaunch) {
          globalScope.Marble.releaseLaunch(1);
        }
        showToast("Marble released");
      } else {
        if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.triggerGateDenied) {
          globalScope.InteractiveSwitches.triggerGateDenied();
        }
        showToast("Calibration unsafe");
      }
      return;
    }

    if (target.type === "switch") {
      const idx = target.index;
      if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.beginDrag) {
        globalScope.InteractiveSwitches.beginDrag(idx, game.pointer.x);
        game.pointer.dragging = true;
        game.activeDrag = { type: "switch", index: idx, lastX: game.pointer.x, lastY: game.pointer.y };
      }
      return;
    }

    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.hitTest) {
      const hit = globalScope.AdjustableBridge.hitTest(game.pointer.x, game.pointer.y);
      if (hit) {
        if (hit.type === "bridge-node-chip") {
          globalScope.AdjustableBridge.commitManualCalibration(hit.index);
          updateHUD();
          return;
        }
        if (hit.type === "bridge-deck" || hit.type === "bridge-span-left" || hit.type === "bridge-span-right") {
          game.pointer.dragging = true;
          game.activeDrag = {
            type: hit.type,
            index: hit.index,
            lastX: game.pointer.x,
            lastY: game.pointer.y
          };
          return;
        }
      }
    }
  }

  function onPointerUp(e) {
    game.pointer.down = false;
    game.pointer.dragging = false;

    if (game.activeDrag && game.activeDrag.type === "switch" && globalScope.InteractiveSwitches) {
      globalScope.InteractiveSwitches.endDrag();
    }
    game.activeDrag = null;
  }

  function computeHoverTarget(x, y) {
    const mirrorHit = mirrorHitTest(x, y);
    if (mirrorHit) return { type: "mirror-panel", index: mirrorHit.index, mirror: mirrorHit.mirror };

    if (globalScope.InteractiveSwitches) {
      const gateHit = globalScope.InteractiveSwitches.hitTestReleaseGate
        ? globalScope.InteractiveSwitches.hitTestReleaseGate(x, y) : false;
      if (gateHit) return { type: "release-gate" };

      const swIdx = globalScope.InteractiveSwitches.hitTest(x, y);
      if (swIdx >= 0) return { type: "switch", index: swIdx };
    }
    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.hitTest) {
      const hit = globalScope.AdjustableBridge.hitTest(x, y);
      if (hit) return hit;
    }
    return null;
  }

  // ===========================================================================
  // 18. Play / pause / restart
  // ===========================================================================
  function startPlaying() {
    game.paused = false;
    setScreen("PLAYING");
    startLoop();
    updateHUD();
  }
  function togglePause() {
    if (game.screen === "PLAYING") {
      game.paused = true;
      setScreen("PAUSED");
    } else if (game.screen === "PAUSED") {
      game.paused = false;
      setScreen("PLAYING");
    }
  }
  function restartLevel() {
    loadLevel(game.levelIndex);
    game.paused = false;
    setScreen("PLAYING");
    showToast("Level restarted");
  }

  // ===========================================================================
  // 19. UI wiring
  // ===========================================================================
  function wireUI() {
    $("menu-btn-play")?.addEventListener("click", () => {
      const nextCode = (() => {
        for (const code of (LEVEL_ORDER || ["LVL-01"])) {
          if (game.progress.unlocked.includes(code) && !game.progress.completed[code]) return code;
        }
        return "LVL-01";
      })();
      loadLevel(nextCode);
      startPlaying();
    });
    $("menu-btn-levels")?.addEventListener("click", () => setScreen("LEVEL_SELECT"));
    $("menu-btn-instructions")?.addEventListener("click", () => setScreen("INSTRUCTIONS"));
    $("menu-btn-settings")?.addEventListener("click", () => setScreen("SETTINGS"));
    $("menu-btn-exit")?.addEventListener("click", () => setScreen("EXIT"));

    $("levels-btn-back")?.addEventListener("click", () => setScreen("MAIN_MENU"));

    $("instructions-btn-back")?.addEventListener("click", () => setScreen("MAIN_MENU"));
    $("instructions-btn-play")?.addEventListener("click", () => {
      loadLevel(game.progress.lastLevel || "LVL-01");
      startPlaying();
    });

    $("settings-btn-back")?.addEventListener("click", () => setScreen("MAIN_MENU"));

    $("pause-btn-resume")?.addEventListener("click", () => togglePause());
    $("pause-btn-restart")?.addEventListener("click", () => restartLevel());
    $("pause-btn-levels")?.addEventListener("click", () => { game.paused = false; setScreen("LEVEL_SELECT"); });
    $("pause-btn-instructions")?.addEventListener("click", () => { game.paused = false; setScreen("INSTRUCTIONS"); });
    $("pause-btn-settings")?.addEventListener("click", () => { game.paused = false; setScreen("SETTINGS"); });
    $("pause-btn-main-menu")?.addEventListener("click", () => { game.paused = false; setScreen("MAIN_MENU"); });

    $("complete-btn-next")?.addEventListener("click", () => {
      const next = game.level.completion.unlockNext;
      if (next && LEVELS[next]) {
        loadLevel(next);
        startPlaying();
      }
    });
    $("complete-btn-replay")?.addEventListener("click", () => restartLevel());
    $("complete-btn-levels")?.addEventListener("click", () => setScreen("LEVEL_SELECT"));
    $("complete-btn-main-menu")?.addEventListener("click", () => setScreen("MAIN_MENU"));

    $("failed-btn-retry")?.addEventListener("click", () => restartLevel());
    $("failed-btn-levels")?.addEventListener("click", () => setScreen("LEVEL_SELECT"));
    $("failed-btn-main-menu")?.addEventListener("click", () => setScreen("MAIN_MENU"));

    $("exit-btn-return")?.addEventListener("click", () => setScreen("MAIN_MENU"));
    $("exit-btn-close-tab")?.addEventListener("click", () => {
      window.close();
      const note = $("exit-status-note");
      if (note) { note.hidden = false; note.textContent = "You may now close this tab."; }
    });

    document.querySelectorAll(".level-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        const idx = Number(pill.dataset.level);
        const code = LEVEL_ORDER ? LEVEL_ORDER[idx] : "LVL-01";
        if (game.progress.unlocked.includes(code)) {
          loadLevel(code);
          if (game.screen !== "PLAYING") startPlaying();
        } else {
          showToast(`${code} is locked — complete the previous sector`);
        }
      });
    });

    $("btn-pause")?.addEventListener("click", togglePause);
    $("btn-reset")?.addEventListener("click", restartLevel);
    $("btn-hud")?.addEventListener("click", () => {
      game.hudVisible = !game.hudVisible;
      const el = $("target-calibration-hud");
      if (el) el.classList.toggle("is-hidden", !game.hudVisible);
    });
    $("btn-menu")?.addEventListener("click", () => setScreen("PAUSED"));
    $("btn-controls-help")?.addEventListener("click", () => {
      const modal = $("controls-quick-modal");
      if (modal) modal.hidden = false;
    });
    $("btn-controls-close")?.addEventListener("click", () => {
      const modal = $("controls-quick-modal");
      if (modal) modal.hidden = true;
    });

    $("btn-bridge-prev")?.addEventListener("click", () => { globalScope.AdjustableBridge?.selectBridge(-1); updateHUD(); });
    $("btn-bridge-next")?.addEventListener("click", () => { globalScope.AdjustableBridge?.selectBridge(1); updateHUD(); });
    $("btn-bridge-up")?.addEventListener("click", () => { globalScope.AdjustableBridge?.raiseDeck(); updateHUD(); });
    $("btn-bridge-down")?.addEventListener("click", () => { globalScope.AdjustableBridge?.lowerDeck(); updateHUD(); });
    $("btn-bridge-narrower")?.addEventListener("click", () => { globalScope.AdjustableBridge?.narrowSpan(); updateHUD(); });
    $("btn-bridge-wider")?.addEventListener("click", () => { globalScope.AdjustableBridge?.widenSpan(); updateHUD(); });
    $("btn-bridge-stiffer")?.addEventListener("click", () => { globalScope.AdjustableBridge?.stiffen(); updateHUD(); });
    $("btn-bridge-loosen")?.addEventListener("click", () => { globalScope.AdjustableBridge?.loosen(); updateHUD(); });

    $("btn-node-commit")?.addEventListener("click", () => {
      const sel = globalScope.AdjustableBridge?.getSelected?.();
      if (sel) { globalScope.AdjustableBridge.commitManualCalibration(sel.id); updateHUD(); }
    });
    $("btn-node-clear")?.addEventListener("click", () => {
      const sel = globalScope.AdjustableBridge?.getSelected?.();
      if (sel) { globalScope.AdjustableBridge.clearCalibration(sel.id); updateHUD(); }
    });

    $("btn-switch-prev")?.addEventListener("click", () => { globalScope.InteractiveSwitches?.selectSwitch(-1); updateHUD(); });
    $("btn-switch-next")?.addEventListener("click", () => { globalScope.InteractiveSwitches?.selectSwitch(1); updateHUD(); });
    $("btn-switch-toggle")?.addEventListener("click", () => { globalScope.InteractiveSwitches?.toggleSelected(); updateHUD(); });
    document.querySelectorAll(".switch-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        const idx = Number(pill.dataset.switchIndex);
        globalScope.InteractiveSwitches?.selectSwitchByIndex(idx);
        updateHUD();
      });
    });

    $("btn-mirror-prev")?.addEventListener("click", () => { mirrorSelectDelta(-1); updateMirrorHud(); });
    $("btn-mirror-next")?.addEventListener("click", () => { mirrorSelectDelta(1); updateMirrorHud(); });
    $("btn-mirror-cw")?.addEventListener("click", () => { mirrorRotateSelected(1); updateMirrorHud(); });
    $("btn-mirror-ccw")?.addEventListener("click", () => { mirrorRotateSelected(-1); updateMirrorHud(); });

    $("btn-marble-left")?.addEventListener("pointerdown", () => globalScope.Marble?.setInput("left", true, "btn"));
    $("btn-marble-left")?.addEventListener("pointerup", () => globalScope.Marble?.setInput("left", false, "btn"));
    $("btn-marble-right")?.addEventListener("pointerdown", () => globalScope.Marble?.setInput("right", true, "btn"));
    $("btn-marble-right")?.addEventListener("pointerup", () => globalScope.Marble?.setInput("right", false, "btn"));
    $("btn-marble-jump")?.addEventListener("click", () => globalScope.Marble?.hopOnce());
    $("btn-marble-reset")?.addEventListener("click", () => globalScope.Marble?.reset());
    $("btn-marble-mode")?.addEventListener("click", () => {
      if (!globalScope.Marble) return;
      const next = !globalScope.Marble.isDriveMode();
      globalScope.Marble.setDriveMode(next);
      showToast(`Drive mode ${next ? "ON" : "OFF"}`);
    });
    $("btn-marble-release")?.addEventListener("click", () => {
      if (canReleaseMarble()) {
        game.marbleReleased = true;
        globalScope.Marble?.releaseLaunch(1);
        showToast("Marble released");
      } else {
        globalScope.InteractiveSwitches?.triggerGateDenied();
        showToast("Calibration unsafe — commit all nodes first");
      }
    });

    if (game.canvas) {
      game.canvas.addEventListener("pointermove", onPointerMove);
      game.canvas.addEventListener("pointerdown", onPointerDown);
      game.canvas.addEventListener("pointerup", onPointerUp);
      game.canvas.addEventListener("pointerleave", onPointerUp);
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    $("setting-volume")?.addEventListener("input", (e) => {
      const val = e.target.value;
      const out = $("setting-volume-value");
      if (out) out.textContent = `${val}%`;
    });
    $("setting-reset-progress")?.addEventListener("click", () => {
      game.progress = { unlocked: ["LVL-01"], completed: {}, lastLevel: "LVL-01" };
      saveProgress();
      updateMainMenu();
      showToast("Progression reset");
    });
  }

  // ===========================================================================
  // 20. Bootstrap
  // ===========================================================================
  function initializeGame() {
    game.canvas = $("game-canvas");
    game.ctx = game.canvas ? game.canvas.getContext("2d") : null;

    loadProgress();
    wireUI();

    createInitialGameState();
    attachSubsystems();

    globalScope.getLevel = () => game.level;
    globalScope.setScreen = setScreen;
    globalScope.showToast = showToast;
    globalScope.playTone = playTone;
    globalScope.unlockNextLevel = unlockNextLevel;
    globalScope.loadLevel = loadLevel;
    globalScope.restartLevel = restartLevel;
    globalScope.togglePause = togglePause;
    globalScope.updateMirrorHud = updateMirrorHud;
    globalScope.updateWindHud = updateWindHud;

    globalScope.Game = {
      state: game,
      CFG,
      loadLevel,
      setScreen,
      restartLevel,
      togglePause,
      showToast,
      getLevel: () => game.level,
      mirrors: {
        allAligned: mirrorsAllAligned,
        alignedCount: mirrorsAlignedCount,
        totalCount: mirrorsTotalCount,
        selected: mirrorSelected,
        rotateSelected: mirrorRotateSelected,
        selectDelta: mirrorSelectDelta,
        handleClick: mirrorHandleClick,
        hitTest: mirrorHitTest,
        rebuild: mirrorRebuild,
        update: mirrorUpdate,
        render: mirrorRender
      },
      wind: {
        strength: () => globalScope.Wind ? globalScope.Wind.getWindStrength() : 0,
        directionDeg: () => globalScope.Wind ? globalScope.Wind.getWindDirectionDeg() : 0,
        warning: () => globalScope.Wind ? globalScope.Wind.getWarningState() : null,
        setDamper: (on) => globalScope.Wind && globalScope.Wind.setDamper(on)
      },
      updateMirrorHud,
      updateWindHud
    };

    setScreen("MAIN_MENU");
    startLoop();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeGame);
  } else {
    initializeGame();
  }
})(window);