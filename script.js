/**
 * script.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phases 1–12 Core Engine.
 *
 * SINGLE IIFE. The previous file was truncated mid-expression (unclosed IIFE →
 * SyntaxError → nothing ran). This file restores the complete engine:
 *   • Phase-12 compatibility shim (LEVELS → GAME_LEVELS, Wind→WindSystem, …)
 *   • Phase-12 Switches → Phase-11 InteractiveSwitches adapter
 *   • Full update(dt) / render() / input / events / game loop / bootstrap
 *   • All Phase 1–12 mechanics: towers, bridges, calibration nodes, micrometers,
 *     mirrors, switches, wind, marble physics, checkpoints, completion, failure.
 */

(function initializeGame(globalScope) {
  "use strict";

  // ===========================================================================
  // 0. PHASE-12 COMPATIBILITY SHIM (runs before anything else)
  // ===========================================================================
  (function installPhase12Shim() {
    // 0a. Alias subsystem globals.
    if (!globalScope.WindSystem && globalScope.Wind) {
      globalScope.WindSystem = globalScope.Wind;
    }
    if (!globalScope.MirrorSystem && globalScope.Mirrors) {
      globalScope.MirrorSystem = globalScope.Mirrors;
    }

    // 0b. WindSystem needs getState() / isActive() for the Phase-11 engine.
    //     Our fixed wind.js exposes getWindForce() / getWindForceAt() but not
    //     getState()/isActive(). Add thin wrappers if missing.
    if (globalScope.WindSystem) {
      const WS = globalScope.WindSystem;
      if (typeof WS.isActive !== "function") {
        WS.isActive = function isActive() {
          const lvl = globalScope.Game && globalScope.Game.getActiveLevel
            ? globalScope.Game.getActiveLevel() : null;
          if (!lvl || !lvl.wind || !lvl.wind.enabled) return false;
          return true;
        };
      }
      if (typeof WS.getState !== "function") {
        WS.getState = function getState() {
          const f = WS.getWindForce ? WS.getWindForce() : null;
          if (!f) return null;
          const safe = Boolean(f.isSafeWindow);
          const speed = typeof f.speedMs === "number" ? f.speedMs : 0;
          return {
            speedMs: speed,
            direction: f.accelX >= 0 ? 1 : -1,
            isSafeWindow: safe,
            phaseKind: safe ? "SAFE" : (speed > 10 ? "GALE" : "SHIFT"),
            phaseLabel: safe ? "Safe Window" : (speed > 10 ? "Gale" : "Crosswind Shift"),
            windowRemaining: safe ? 3.0 : 0
          };
        };
      }
    }

    // 0c. MirrorSystem needs getAlignedCount / isAligned / isReceiverLit
    //     — our fixed mirrors.js already exports these. Nothing to do.

    // 0d. Convert LEVELS (object) → GAME_LEVELS (array) in the Phase-3 shape
    //     the Phase-11 engine expects (terrainPoints, fixedY1/fixedY2, etc.).
    if (!Array.isArray(globalScope.GAME_LEVELS)) {
      const LEVELS = globalScope.LEVELS || {};
      const ORDER = Array.isArray(globalScope.LEVEL_ORDER)
        ? globalScope.LEVEL_ORDER
        : Object.keys(LEVELS);

      function terrainYOf(points, x) {
        if (!points || points.length === 0) return 560;
        if (x <= points[0].x) return points[0].y;
        const last = points.length - 1;
        if (x >= points[last].x) return points[last].y;
        for (let i = 0; i < last; i += 1) {
          const a = points[i], b = points[i + 1];
          if (x >= a.x && x <= b.x) {
            const t = (x - a.x) / Math.max(1, b.x - a.x);
            return a.y + (b.y - a.y) * t;
          }
        }
        return points[last].y;
      }

      function toPhase3Level(lvl, idx) {
        if (!lvl) return null;
        const terrainPoints = (lvl.terrain && Array.isArray(lvl.terrain.points))
          ? lvl.terrain.points.map((p) => ({ x: p.x, y: p.y }))
          : (Array.isArray(lvl.terrainPoints)
              ? lvl.terrainPoints.map((p) => ({ x: p.x, y: p.y }))
              : []);

        const stations = lvl.stations || {};
        const baseStation = stations.base || { x: 105, width: 112, height: 54 };
        const summitStation = stations.summit || { x: 1170, width: 108, height: 50 };

        const towers = (Array.isArray(lvl.towers) ? lvl.towers : []).map((t, ti) => ({
          id: t.id || `T${ti + 1}`,
          x: t.x,
          height: t.height || 140,
          sheaveCount: t.sheaveCount || 4,
          sheaveRadius: t.sheaveRadius || 8,
          initialOffsetY: t.initialOffsetY != null ? t.initialOffsetY
            : (t.initialOffset != null ? t.initialOffset : 0),
          targetOffsetY: t.targetOffsetY != null ? t.targetOffsetY : 0,
          minOffsetY: t.minOffsetY != null ? t.minOffsetY : -36,
          maxOffsetY: t.maxOffsetY != null ? t.maxOffsetY : 36,
          toleranceY: t.toleranceY != null ? t.toleranceY : 5,
          passableBase: t.passableBase !== false,
          archClearance: t.archClearance || 64
        }));

        const bridges = (Array.isArray(lvl.bridges) ? lvl.bridges : []).map((b, bi) => {
          const x1 = b.x1;
          const x2 = b.x2;
          const y1 = typeof b.fixedY1 === "number" ? b.fixedY1
            : (typeof b.y1 === "number" ? b.y1 : terrainYOf(terrainPoints, x1) - 16);
          const y2 = typeof b.fixedY2 === "number" ? b.fixedY2
            : (typeof b.y2 === "number" ? b.y2 : terrainYOf(terrainPoints, x2) - 16);
          return {
            id: b.id || `B${bi + 1}`,
            code: b.code || b.id || `B${bi + 1}`,
            kind: b.kind || "narrow-bridge",
            x1, x2,
            fixedY1: y1, fixedY2: y2,
            y1, y2,
            sag: b.sag || 14,
            initialDeckOffset: b.initialDeckOffset != null ? b.initialDeckOffset : 38,
            initialSpanExtra: b.initialSpanExtra != null ? b.initialSpanExtra : 0,
            initialStiffness: b.initialStiffness != null ? b.initialStiffness : 0.65,
            plankCount: b.plankCount || 14,
            postHeight: b.postHeight || 18,
            swayAmplitude: b.swayAmplitude != null ? b.swayAmplitude : 1.2,
            swayPhase: b.swayPhase != null ? b.swayPhase : bi * 1.1,
            deckColor: b.plankColor || b.deckColor || "#8b5e34",
            cableColor: b.railColor || b.cableColor || "#94a3b8",
            plankColor: b.plankColor || b.deckColor || "#8b5e34",
            railColor: b.railColor || b.cableColor || "#94a3b8",
            collidable: b.collidable !== false,
            chainGroup: b.chainGroup || null,
            chainOrder: b.chainOrder || 0
          };
        });

        const platforms = (Array.isArray(lvl.platforms) ? lvl.platforms : []).map((p, pi) => ({
          id: p.id || `P${pi + 1}`,
          kind: p.kind || "suspended-platform",
          x: p.currentX != null ? p.currentX : (p.x != null ? p.x : 640),
          y: p.currentY != null ? p.currentY : (p.y != null ? p.y : 470),
          width: p.width || 80,
          height: p.height || 12,
          swayAmplitude: p.swayAmplitude != null ? p.swayAmplitude : 0.6,
          swayPhase: p.swayPhase != null ? p.swayPhase : 0,
          anchorX: p.anchorX,
          anchorY: p.anchorY,
          collidable: p.collidable !== false
        }));

        const hazards = (Array.isArray(lvl.hazards) ? lvl.hazards : []).map((h, hi) => ({
          id: h.id || `HZ${hi + 1}`,
          kind: h.kind || "gorge-stream",
          x1: h.x1, x2: h.x2,
          killY: h.killY,
          label: h.label || "Hazard"
        }));

        const completion = lvl.completion || {};
        const goalX = completion.goalX != null ? completion.goalX
          : (lvl.destination && lvl.destination.x != null ? lvl.destination.x : 1120);
        const goalY = completion.goalY != null ? completion.goalY
          : (lvl.destination && lvl.destination.y != null ? lvl.destination.y : 300);
        const destination = lvl.destination
          ? { ...lvl.destination, x: goalX, y: goalY }
          : {
              id: `GOAL-${idx + 1}`,
              x: goalX,
              x1: goalX - 42,
              x2: goalX + 42,
              y: goalY,
              radius: 34,
              label: "SUMMIT GOAL"
            };

        const tutorial = Array.isArray(lvl.tutorial)
          ? lvl.tutorial.map((step, si) => ({
              id: step.id || `step-${si + 1}`,
              stepNumber: step.stepNumber || si + 1,
              title: step.title || `Step ${si + 1}`,
              text: step.text || "",
              highlight: step.highlight || ""
            }))
          : (lvl.tutorial && Array.isArray(lvl.tutorial.steps)
              ? lvl.tutorial.steps.map((step, si) => ({
                  id: step.id || `step-${si + 1}`,
                  stepNumber: si + 1,
                  title: step.title || `Step ${si + 1}`,
                  text: step.text || "",
                  highlight: step.highlight || ""
                }))
              : []);

        const objectives = {
          maxDeflectionDeg: 8,
          requireMarbleGoal: completion.requireAllBridgesSafe !== false,
          requireMirrorAlignment: Boolean(completion.requireAllMirrorsAligned),
          requireAllCheckpoints: Boolean(completion.requireAllCheckpoints),
          maxLives: completion.maxLives != null ? completion.maxLives : 3,
          timeLimitSeconds: completion.timeLimitSec != null ? completion.timeLimitSec : 180,
          description: completion.title || (lvl.subtitle || "")
        };

        const env = lvl.environment || {
          themeName: lvl.name || "Alpine Sector",
          skyTop: "#143052", skyMid: "#3c72a3", skyBottom: "#cde3f0",
          horizonGlowColor: "rgba(255, 240, 210, 0.32)",
          sunX: 250, sunY: 145, sunRadius: 175,
          sunColor: "rgba(255, 236, 188, 0.94)",
          farPeakColor: "#537494", farPeakShadeColor: "#405c78",
          snowCapColor: "#f0f7fc",
          farPeaks: [
            { x: -40, y: 495 }, { x: 135, y: 245 }, { x: 295, y: 375 },
            { x: 470, y: 205 }, { x: 645, y: 345 }, { x: 830, y: 185 },
            { x: 1005, y: 325 }, { x: 1185, y: 155 }, { x: 1330, y: 310 }
          ],
          snowSummits: [
            { apexX: 135, apexY: 245, leftX: 82, leftY: 318, rightX: 185, rightY: 300 },
            { apexX: 470, apexY: 205, leftX: 405, leftY: 288, rightX: 525, rightY: 272 },
            { apexX: 830, apexY: 185, leftX: 760, leftY: 274, rightX: 890, rightY: 256 },
            { apexX: 1185, apexY: 155, leftX: 1110, leftY: 245, rightX: 1245, rightY: 230 }
          ],
          midFarRidgeColor: "#33526e",
          midFarRidge: [
            { x: 0, y: 465 }, { x: 210, y: 355 }, { x: 420, y: 410 },
            { x: 650, y: 330 }, { x: 890, y: 385 }, { x: 1110, y: 265 }, { x: 1280, y: 280 }
          ],
          midRidgeColor: "#243e54",
          treeColor: "#1d3347", treeDensity: 26,
          midRidge: [
            { x: 0, y: 475 }, { x: 190, y: 410 }, { x: 375, y: 455 },
            { x: 560, y: 370 }, { x: 760, y: 420 }, { x: 965, y: 318 },
            { x: 1140, y: 272 }, { x: 1280, y: 250 }
          ],
          terrainTopColor: "#4b6173", terrainBottomColor: "#1c2834",
          terrainRimColor: "rgba(232, 244, 252, 0.55)",
          rockAccentColor: "rgba(24, 37, 50, 0.45)",
          snowRimThickness: 3.5,
          mistColor: "rgba(218, 238, 250, 0.25)",
          mistY: 495, mistHeight: 115,
          weatherType: "clear", particleCount: 14,
          particleColor: "rgba(255, 255, 255, 0.45)",
          windSpeedMs: 1.8, windDirection: 1,
          cloudTint: "rgba(255, 255, 255, 0.78)",
          cloudShadowTint: "rgba(186, 210, 230, 0.45)",
          cloudCount: 4
        };

        return {
          id: idx + 1,
          code: lvl.code || `LVL-${String(idx + 1).padStart(2, "0")}`,
          name: lvl.name || `Sector ${idx + 1}`,
          subtitle: lvl.subtitle || "",
          difficulty: typeof lvl.difficulty === "number"
            ? (lvl.difficulty <= 1 ? "Beginner"
              : lvl.difficulty <= 2 ? "Technician"
              : lvl.difficulty <= 3 ? "Engineer"
              : lvl.difficulty <= 4 ? "Senior Engineer" : "Master Calibrator")
            : (lvl.difficulty || "Engineer"),
          parTimeSeconds: 90,
          maxLives: completion.maxLives != null ? completion.maxLives : 3,
          timeLimitSeconds: completion.timeLimitSec != null ? completion.timeLimitSec : 180,
          tutorialBadge: (lvl.tutorial && lvl.tutorial.badge) || null,
          environment: env,
          stations: {
            base: { ...baseStation, groundY: terrainYOf(terrainPoints, baseStation.x) },
            summit: { ...summitStation, groundY: terrainYOf(terrainPoints, summitStation.x) }
          },
          terrainPoints,
          towers,
          bridges,
          platforms,
          hazards,
          routeHints: [],
          destination,
          sceneryProps: [],
          cable: {
            baseTensionKN: 48, minTensionKN: 30, maxTensionKN: 75,
            targetTensionKN: 50, sagFactor: 10, cabinMassKg: 1400
          },
          wind: lvl.wind || null,
          mirrors: Array.isArray(lvl.mirrors) ? lvl.mirrors.map((m, mi) => ({
            id: m.id || `MP${mi + 1}`,
            switchId: m.switchId || `SW${mi + 1}`,
            label: m.label || `Mirror ${mi + 1}`,
            x: m.x, y: m.y,
            initialAngleDeg: m.initialAngleDeg != null ? m.initialAngleDeg
              : (m.baseAngle != null ? m.baseAngle : 0),
            targetAngleDeg: m.targetAngleDeg != null ? m.targetAngleDeg
              : (m.targetDeg != null ? m.targetDeg : 45)
          })) : [],
          switches: Array.isArray(lvl.switches) ? lvl.switches.map((s, si) => ({
            id: s.id || `SW${si + 1}`,
            code: s.code || s.id || `SW${si + 1}`,
            kind: s.kind || (s.switchId ? "mirror" : "toggle"),
            mirrorId: s.mirrorId || null,
            name: s.name || `Switch ${si + 1}`,
            shortLabel: s.shortLabel || `SW${si + 1}`,
            preferredX: s.preferredX || (200 + si * 180),
            description: s.description || "",
            onColor: s.onColor || "#38bdf8",
            offColor: s.offColor || "#64748b"
          })) : [],
          laserEmitter: lvl.laserEmitter || null,
          opticalReceiver: lvl.opticalReceiver || null,
          opticalBarrier: lvl.opticalBarrier || null,
          checkpoints: Array.isArray(lvl.checkpoints) ? lvl.checkpoints : [],
          micrometers: Array.isArray(lvl.micrometers) ? lvl.micrometers : [],
          tutorial,
          objectives
        };
      }

      const converted = [];
      ORDER.forEach((code, idx) => {
        const lvl = LEVELS[code];
        if (!lvl) return;
        const p3 = toPhase3Level(lvl, idx);
        if (p3) converted.push(p3);
      });
      globalScope.GAME_LEVELS = converted;
    }

    // 0e. InteractiveSwitches adapter — maps the Phase-12 `Switches` API onto
    //     the Phase-11 `InteractiveSwitches` API the engine expects.
    if (!globalScope.InteractiveSwitches && globalScope.Switches) {
      const Sw = globalScope.Switches;
      const M = globalScope.Mirrors;
      const adapter = {
        _bound: false,
        _level: null,
        attach(host) { if (Sw.attach) Sw.attach(host); this._bound = true; },
        rebuild() {
          if (Sw.rebuild) Sw.rebuild();
          const lvl = this._level;
          if (lvl && Array.isArray(lvl.switches) && lvl.switches.length > 0 && Sw.setSwitches) {
            Sw.setSwitches(lvl.switches);
          }
        },
        reset() { if (Sw.reset) Sw.reset(); },
        getSwitches() { return Sw.getAll ? Sw.getAll() : []; },
        getSelectedSwitch() { return Sw.getSelected ? Sw.getSelected() : null; },
        getSelectedIndex() { return Sw.getSelectedIndex ? Sw.getSelectedIndex() : 0; },
        selectSwitch(delta) { if (Sw.cycle) Sw.cycle(delta); },
        cycleSwitch() { if (Sw.cycle) Sw.cycle(1); },
        toggleSelected() {
          const sw = this.getSelectedSwitch();
          if (Sw.toggleSelected) Sw.toggleSelected();
          if (sw && sw.kind === "mirror" && M && M.rotateAll) {
            M.rotateAll(sw.id);
          }
        },
        toggleSwitch(idx) {
          const list = this.getSwitches();
          const sw = list[idx];
          if (Sw.toggleByIndex) Sw.toggleByIndex(idx);
          if (sw && sw.kind === "mirror" && M && M.rotateAll) {
            M.rotateAll(sw.id);
          }
        },
        isDamperOn() { return Sw.isOn ? Sw.isOn("SW1") : false; },
        isLaserGuideOn() { return Sw.isOn ? Sw.isOn("SW2") : false; },
        isCatchNetOn() { return Sw.isOn ? Sw.isOn("SW3") : false; },
        hitTest(x, y) {
          const list = this.getSwitches();
          for (let i = 0; i < list.length; i += 1) {
            const sw = list[i];
            const sx = sw.preferredX != null ? sw.preferredX : (200 + i * 180);
            if (Math.abs(x - sx) <= 22 && Math.abs(y - (540 - 30)) <= 22) return i;
          }
          return -1;
        },
        hitTestReleaseGate(x, y) {
          return Math.abs(x - 180) <= 30 && Math.abs(y - 520) <= 30;
        },
        dragMove() {},
        cancelDrag() {},
        triggerGateDenied() { /* no-op */ },
        getGatePulse() { return 0; },
        getGate() { return { x: 180, y: 520, open: false }; },
        render() { /* switches drawn by engine */ },
        update() {}
      };
      globalScope.InteractiveSwitches = adapter;
    }
  })();

  // ===========================================================================
  // 1. CONFIG
  // ===========================================================================
  const CONFIG = {
    LOGICAL_WIDTH: 1280, LOGICAL_HEIGHT: 720,
    MAX_DELTA_SECONDS: 0.05, TOWER_HIT_RADIUS: 44, TOWER_ADJUST_SPEED: 48,
    MIN_LEVEL_ARCHITECTURE: 5, DISPATCH_SPEED: 0.42, MENU_TRAM_SPEED: 0.055,
    MAX_WEATHER_PARTICLES: 90,
    STORAGE_PROGRESS_KEY: "csc_challenge_progress_v1",
    STORAGE_SETTINGS_KEY: "csc_challenge_settings_v1"
  };

  const SCREENS = Object.freeze({
    MAIN_MENU: "MAIN_MENU", LEVEL_SELECT: "LEVEL_SELECT", INSTRUCTIONS: "INSTRUCTIONS",
    SETTINGS: "SETTINGS", PLAYING: "PLAYING", PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL_COMPLETE", LEVEL_FAILED: "LEVEL_FAILED", EXIT: "EXIT"
  });

  const DEFAULT_SETTINGS = Object.freeze({
    sfxEnabled: true, volume: 0.6, showTelemetryDefault: true,
    showCrosshair: true, showColliders: false, reducedMotion: false
  });

  // ===========================================================================
  // 2. DOM REFS (kept minimal — only what the engine reads/writes)
  // ===========================================================================
  const $ = (id) => document.getElementById(id);
  const gameContainer = $("game-container");
  const canvas = $("game-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const hudOverlay = $("hud-overlay");
  const hudLevelCaption = $("hud-level-caption");
  const btnPause = $("btn-pause");
  const btnReset = $("btn-reset");
  const btnHud = $("btn-hud");
  const btnMenu = $("btn-menu");
  const levelPills = Array.from(document.querySelectorAll(".level-pill"));

  const bottomGameplayBar = $("bottom-gameplay-bar");
  const calibrationDock = $("calibration-dock");
  const dockTowerBadge = $("dock-tower-badge");
  const dockTowerOffset = $("dock-tower-offset");
  const dockAlignmentSummary = $("dock-alignment-summary");
  const btnPrevTower = $("btn-prev-tower");
  const btnNextTower = $("btn-next-tower");
  const btnSheaveUp = $("btn-sheave-up");
  const btnSheaveDown = $("btn-sheave-down");
  const btnDispatchTram = $("btn-dispatch-tram");

  const marbleDock = $("marble-dock");
  const dockMarbleBadge = $("dock-marble-badge");
  const dockMarbleSpeed = $("dock-marble-speed");
  const dockMarbleSurface = $("dock-marble-surface");
  const btnMarbleLeft = $("btn-marble-left");
  const btnMarbleRight = $("btn-marble-right");
  const btnMarbleJump = $("btn-marble-jump");
  const btnMarbleReset = $("btn-marble-reset");
  const btnMarbleMode = $("btn-marble-mode");
  const btnMarbleRelease = $("btn-marble-release");

  const bridgeDock = $("bridge-dock");
  const dockBridgeBadge = $("dock-bridge-badge");
  const dockBridgeOffset = $("dock-bridge-offset");
  const dockBridgeStability = $("dock-bridge-stability");
  const dockBridgeState = $("dock-bridge-state");
  const dockBridgeHint = $("dock-bridge-hint");
  const btnBridgePrev = $("btn-bridge-prev");
  const btnBridgeNext = $("btn-bridge-next");
  const btnBridgeUp = $("btn-bridge-up");
  const btnBridgeDown = $("btn-bridge-down");
  const btnBridgeNarrower = $("btn-bridge-narrower");
  const btnBridgeWider = $("btn-bridge-wider");
  const btnBridgeStiffer = $("btn-bridge-stiffer");
  const btnBridgeLoosen = $("btn-bridge-loosen");

  const dockNodeBadge = $("dock-node-badge");
  const dockNodeReading = $("dock-node-reading");
  const dockNodeTarget = $("dock-node-target");
  const dockNodeStatus = $("dock-node-status");
  const dockNodeAccuracy = $("dock-node-accuracy");
  const btnNodeCommit = $("btn-node-commit");
  const btnNodeClear = $("btn-node-clear");

  const switchesDock = $("switches-dock");
  const dockSwitchBadge = $("dock-switch-badge");
  const dockSwitchName = $("dock-switch-name");
  const dockSwitchState = $("dock-switch-state");
  const btnSwitchPrev = $("btn-switch-prev");
  const btnSwitchNext = $("btn-switch-next");
  const btnSwitchToggle = $("btn-switch-toggle");
  const switchPills = Array.from(document.querySelectorAll(".switch-pill"));

  const targetCalibrationHud = $("target-calibration-hud");
  const targetWidthReadout = $("target-width-readout");
  const targetHeightReadout = $("target-height-readout");
  const targetNodeReadout = $("target-node-readout");
  const targetMirrorsReadout = $("target-mirrors-readout");
  const targetWindReadout = $("target-wind-readout");
  const targetWindowReadout = $("target-window-readout");
  const targetVitalsReadout = $("target-vitals-readout");
  const targetGoalReadout = $("target-goal-readout");

  const tutorialPanel = $("tutorial-panel");
  const tutorialBadge = $("tutorial-badge");
  const tutorialStepCounter = $("tutorial-step-counter");
  const tutorialTitle = $("tutorial-title");
  const tutorialText = $("tutorial-text");
  const tutorialBtnPrev = $("tutorial-btn-prev");
  const tutorialBtnNext = $("tutorial-btn-next");
  const tutorialBtnClose = $("tutorial-btn-close");

  const micrometerDock = $("micrometer-dock");
  const micrometerCanvas = $("micrometer-canvas");
  const dockMicrometerBadge = $("dock-micrometer-badge");
  const dockMicrometerReading = $("dock-micrometer-reading");
  const dockMicrometerTarget = $("dock-micrometer-target");
  const dockMicrometerState = $("dock-micrometer-state");
  const btnMicrometerCoarseDown = $("btn-micrometer-coarse-down");
  const btnMicrometerFineDown = $("btn-micrometer-fine-down");
  const btnMicrometerFineUp = $("btn-micrometer-fine-up");
  const btnMicrometerCoarseUp = $("btn-micrometer-coarse-up");

  const micrometerChannel2 = $("micrometer-channel-2");
  const micrometerCanvas2 = $("micrometer-canvas-2");
  const dockMicrometer2Badge = $("dock-micrometer2-badge");
  const dockMicrometer2Reading = $("dock-micrometer2-reading");
  const dockMicrometer2Target = $("dock-micrometer2-target");
  const dockMicrometer2State = $("dock-micrometer2-state");
  const btnMicrometer2CoarseDown = $("btn-micrometer2-coarse-down");
  const btnMicrometer2FineDown = $("btn-micrometer2-fine-down");
  const btnMicrometer2FineUp = $("btn-micrometer2-fine-up");
  const btnMicrometer2CoarseUp = $("btn-micrometer2-coarse-up");

  const screenOverlays = {
    [SCREENS.MAIN_MENU]: $("screen-main-menu"),
    [SCREENS.LEVEL_SELECT]: $("screen-level-select"),
    [SCREENS.INSTRUCTIONS]: $("screen-instructions"),
    [SCREENS.SETTINGS]: $("screen-settings"),
    [SCREENS.PAUSED]: $("screen-pause-menu"),
    [SCREENS.LEVEL_COMPLETE]: $("screen-level-complete"),
    [SCREENS.LEVEL_FAILED]: $("screen-level-failed"),
    [SCREENS.EXIT]: $("screen-exit")
  };

  const menuProgressPill = $("menu-progress-pill");
  const menuNextSectorPill = $("menu-next-sector-pill");
  const menuPlaySublabel = $("menu-play-sublabel");
  const menuBtnPlay = $("menu-btn-play");
  const menuBtnLevels = $("menu-btn-levels");
  const menuBtnInstructions = $("menu-btn-instructions");
  const menuBtnSettings = $("menu-btn-settings");
  const menuBtnExit = $("menu-btn-exit");

  const levelCardsGrid = $("level-cards-grid");
  const levelsProgressSummary = $("levels-progress-summary");
  const levelsBtnBack = $("levels-btn-back");
  const instructionsBtnBack = $("instructions-btn-back");
  const instructionsBtnPlay = $("instructions-btn-play");
  const settingsBtnBack = $("settings-btn-back");
  const settingSfx = $("setting-sfx");
  const settingVolume = $("setting-volume");
  const settingVolumeValue = $("setting-volume-value");
  const settingTelemetry = $("setting-telemetry");
  const settingCrosshair = $("setting-crosshair");
  const settingColliders = $("setting-colliders");
  const settingReducedMotion = $("setting-reduced-motion");
  const settingResetProgress = $("setting-reset-progress");

  const pauseLevelSubtitle = $("pause-level-subtitle");
  const pauseCalibrationSummary = $("pause-calibration-summary");
  const pauseBridgeSummary = $("pause-bridge-summary");
  const pauseMicrometerSummary = $("pause-micrometer-summary");
  const pauseBtnResume = $("pause-btn-resume");
  const pauseBtnRestart = $("pause-btn-restart");
  const pauseBtnLevels = $("pause-btn-levels");
  const pauseBtnInstructions = $("pause-btn-instructions");
  const pauseBtnSettings = $("pause-btn-settings");
  const pauseBtnMainMenu = $("pause-btn-main-menu");

  const completeLevelBadge = $("complete-level-badge");
  const completeLevelTitle = $("complete-level-title");
  const completeUnlockNotice = $("complete-unlock-notice");
  const completeAccuracy = $("complete-accuracy");
  const completeTime = $("complete-time");
  const completeTowers = $("complete-towers");
  const completeBridges = $("complete-bridges");
  const completeMicrometer = $("complete-micrometer");
  const completeExtraBox = $("complete-extra-box");
  const completeExtraLabel = $("complete-extra-label");
  const completeExtraValue = $("complete-extra-value");
  const completeBtnNext = $("complete-btn-next");
  const completeBtnReplay = $("complete-btn-replay");
  const completeBtnLevels = $("complete-btn-levels");
  const completeBtnMainMenu = $("complete-btn-main-menu");

  const failedLevelBadge = $("failed-level-badge");
  const failedLevelTitle = $("failed-level-title");
  const failedLevelReason = $("failed-level-reason");
  const failedBridges = $("failed-bridges");
  const failedExtraLabel = $("failed-extra-label");
  const failedMirrors = $("failed-mirrors");
  const failedLives = $("failed-lives");
  const failedBtnRetry = $("failed-btn-retry");
  const failedBtnLevels = $("failed-btn-levels");
  const failedBtnMainMenu = $("failed-btn-main-menu");

  const exitBtnReturn = $("exit-btn-return");
  const exitBtnCloseTab = $("exit-btn-close-tab");
  const exitStatusNote = $("exit-status-note");
  const toastBanner = $("toast-banner");

  if (!gameContainer || !canvas || !ctx) return;

  // ===========================================================================
  // 3. LEVEL CATALOG + LEVEL UTILS
  // ===========================================================================
  const LEVEL_CATALOG = Array.isArray(globalScope.GAME_LEVELS) ? globalScope.GAME_LEVELS : [];
  const LevelUtils = globalScope.LevelUtils || {};
  const getTerrainYAt = typeof LevelUtils.getTerrainYAt === "function"
    ? LevelUtils.getTerrainYAt
    : function fallbackTerrainY() { return 540; };
  const getTerrainNormalAt = typeof LevelUtils.getTerrainNormalAt === "function"
    ? LevelUtils.getTerrainNormalAt
    : function fallbackNormal() { return { nx: 0, ny: -1, slopeAngle: 0 }; };
  const getBridgeYAt = typeof LevelUtils.getBridgeYAt === "function"
    ? LevelUtils.getBridgeYAt
    : function fallbackBridgeY() { return null; };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // ===========================================================================
  // 4. AUDIO
  // ===========================================================================
  const AudioFX = (function createAudioFx() {
    let audioCtx = null, lastHoverTime = 0;
    function getContext() {
      const Ctor = globalScope.AudioContext || globalScope.webkitAudioContext;
      if (!Ctor) return null;
      if (!audioCtx) audioCtx = new Ctor();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    }
    function playTone(freq, duration, type, gainPeak, delay) {
      const s = gameState.settings;
      if (!s || !s.sfxEnabled || s.volume <= 0) return;
      const ac = getContext(); if (!ac) return;
      const startAt = ac.currentTime + (delay || 0);
      const osc = ac.createOscillator(), gain = ac.createGain();
      const vol = clamp(s.volume, 0, 1) * gainPeak;
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), startAt + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(startAt); osc.stop(startAt + duration + 0.02);
    }
    function play(kind) {
      const now = globalScope.performance ? globalScope.performance.now() : Date.now();
      if (kind === "hover") { if (now - lastHoverTime < 65) return; lastHoverTime = now; playTone(620, 0.045, "triangle", 0.045, 0); }
      else if (kind === "click") { playTone(520, 0.06, "sine", 0.1, 0); playTone(760, 0.05, "triangle", 0.06, 0.02); }
      else if (kind === "locked") { playTone(210, 0.09, "sawtooth", 0.08, 0); playTone(165, 0.12, "sawtooth", 0.08, 0.07); }
      else if (kind === "pause") { playTone(440, 0.08, "triangle", 0.09, 0); playTone(330, 0.1, "triangle", 0.08, 0.06); }
      else if (kind === "aligned") { playTone(587.33, 0.09, "sine", 0.1, 0); playTone(880, 0.14, "sine", 0.11, 0.06); }
      else if (kind === "complete") {
        playTone(523.25, 0.12, "triangle", 0.12, 0);
        playTone(659.25, 0.12, "triangle", 0.12, 0.09);
        playTone(783.99, 0.14, "triangle", 0.13, 0.18);
        playTone(1046.5, 0.25, "sine", 0.14, 0.27);
      }
      else if (kind === "marbleHop") { playTone(880, 0.08, "sine", 0.08, 0); playTone(1320, 0.06, "sine", 0.05, 0.04); }
      else if (kind === "marbleLand") { playTone(220, 0.06, "sine", 0.06, 0); }
      else if (kind === "marbleFall") { playTone(330, 0.15, "sawtooth", 0.07, 0); playTone(180, 0.25, "sawtooth", 0.07, 0.1); }
      else if (kind === "marbleReset") { playTone(600, 0.06, "sine", 0.08, 0); playTone(900, 0.08, "sine", 0.06, 0.05); }
      else if (kind === "bridgeSafe") { playTone(660, 0.08, "sine", 0.08, 0); playTone(990, 0.1, "sine", 0.06, 0.05); }
      else if (kind === "bridgeWarn") { playTone(400, 0.12, "triangle", 0.06, 0); }
      else if (kind === "bridgeUnsafe") { playTone(220, 0.18, "sawtooth", 0.07, 0); }
      else if (kind === "micrometerTick") { playTone(1400, 0.012, "square", 0.028, 0); }
      else if (kind === "micrometerStop") { playTone(320, 0.16, "triangle", 0.09, 0); playTone(220, 0.2, "sawtooth", 0.06, 0.05); }
      else if (kind === "micrometerOk") { playTone(1200, 0.06, "sine", 0.08, 0); playTone(1800, 0.08, "sine", 0.06, 0.04); }
      else if (kind === "nodeSafe") { playTone(740, 0.07, "sine", 0.09, 0); playTone(1480, 0.09, "sine", 0.06, 0.05); }
      else if (kind === "nodeUnsafe") { playTone(300, 0.12, "sawtooth", 0.07, 0); }
      else if (kind === "switchOn") { playTone(520, 0.04, "triangle", 0.08, 0); playTone(980, 0.06, "sine", 0.08, 0.03); }
      else if (kind === "switchOff") { playTone(640, 0.04, "triangle", 0.07, 0); playTone(380, 0.06, "sine", 0.07, 0.03); }
      else if (kind === "catchBounce") { playTone(340, 0.07, "sine", 0.09, 0); playTone(680, 0.08, "triangle", 0.07, 0.04); }
    }
    return { play };
  })();

  // ===========================================================================
  // 5. PERSISTENCE
  // ===========================================================================
  function readStorageJson(key) {
    try {
      if (!globalScope.localStorage) return null;
      const raw = globalScope.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_e) { return null; }
  }
  function writeStorageJson(key, value) {
    try {
      if (globalScope.localStorage) globalScope.localStorage.setItem(key, JSON.stringify(value));
    } catch (_e) {}
  }
  function buildLevelProgress(savedEntries) {
    const entries = Array.isArray(savedEntries) ? savedEntries : [];
    const progress = LEVEL_CATALOG.map((lvl, idx) => {
      const saved = entries.find((item) => item && item.levelId === lvl.id) || {};
      return {
        levelId: lvl.id, unlocked: idx === 0, completed: Boolean(saved.completed),
        bestAccuracyPct: typeof saved.bestAccuracyPct === "number" ? clamp(saved.bestAccuracyPct, 0, 100) : 0,
        attempts: typeof saved.attempts === "number" ? Math.max(0, saved.attempts) : 0
      };
    });
    for (let i = 1; i < progress.length; i += 1) {
      progress[i].unlocked = Boolean(progress[i - 1].completed);
    }
    return progress;
  }
  function loadSavedSettings() {
    const saved = readStorageJson(CONFIG.STORAGE_SETTINGS_KEY);
    if (!saved || typeof saved !== "object") return { ...DEFAULT_SETTINGS };
    return {
      sfxEnabled: typeof saved.sfxEnabled === "boolean" ? saved.sfxEnabled : DEFAULT_SETTINGS.sfxEnabled,
      volume: typeof saved.volume === "number" ? clamp(saved.volume, 0, 1) : DEFAULT_SETTINGS.volume,
      showTelemetryDefault: typeof saved.showTelemetryDefault === "boolean" ? saved.showTelemetryDefault : DEFAULT_SETTINGS.showTelemetryDefault,
      showCrosshair: typeof saved.showCrosshair === "boolean" ? saved.showCrosshair : DEFAULT_SETTINGS.showCrosshair,
      showColliders: typeof saved.showColliders === "boolean" ? saved.showColliders : DEFAULT_SETTINGS.showColliders,
      reducedMotion: typeof saved.reducedMotion === "boolean" ? saved.reducedMotion : DEFAULT_SETTINGS.reducedMotion
    };
  }
  function saveSettings() { writeStorageJson(CONFIG.STORAGE_SETTINGS_KEY, gameState.settings); }
  function saveProgress() { writeStorageJson(CONFIG.STORAGE_PROGRESS_KEY, gameState.levelProgress); }

  // ===========================================================================
  // 6. LEVEL RUNTIME
  // ===========================================================================
  function createLevelRuntime(levelIndex) {
    const blueprint = LEVEL_CATALOG[levelIndex] || LEVEL_CATALOG[0];
    if (!blueprint) return null;
    const terrain = (blueprint.terrainPoints || []).map((pt) => ({ ...pt }));
    const baseTerrainY = getTerrainYAt(terrain, blueprint.stations.base.x);
    const summitTerrainY = getTerrainYAt(terrain, blueprint.stations.summit.x);

    const towers = (blueprint.towers || []).map((tower) => {
      const groundY = getTerrainYAt(terrain, tower.x);
      return {
        id: tower.id, x: tower.x, groundY,
        baseTopY: groundY - tower.height, height: tower.height,
        sheaveCount: tower.sheaveCount, sheaveRadius: tower.sheaveRadius,
        offsetY: tower.initialOffsetY, initialOffsetY: tower.initialOffsetY,
        targetOffsetY: tower.targetOffsetY,
        minOffsetY: tower.minOffsetY, maxOffsetY: tower.maxOffsetY,
        toleranceY: tower.toleranceY,
        passableBase: Boolean(tower.passableBase),
        archClearance: tower.archClearance || 48
      };
    });

    const bridges = (blueprint.bridges || []).map((b) => {
      const groundY1 = getTerrainYAt(terrain, b.x1);
      const groundY2 = getTerrainYAt(terrain, b.x2);
      const y1 = typeof b.fixedY1 === "number" ? b.fixedY1 : groundY1 + (b.y1Offset || -16);
      const y2 = typeof b.fixedY2 === "number" ? b.fixedY2 : groundY2 + (b.y2Offset || -16);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2) + (b.sag || 0);
      return {
        ...b, groundY1, groundY2, y1, y2, swayY: 0,
        collider: {
          id: b.id, kind: "narrow-bridge", x: b.x1, y: minY,
          width: b.x2 - b.x1, height: Math.max(10, maxY - minY + 10),
          collidable: b.collidable !== false
        }
      };
    });

    const platforms = (blueprint.platforms || []).map((p) => {
      const terrainAnchorY = getTerrainYAt(terrain, p.anchorX || p.x);
      return {
        ...p, baseX: p.x, baseY: p.y, currentX: p.x, currentY: p.y, swayY: 0,
        resolvedAnchorY: typeof p.anchorY === "number" ? p.anchorY : terrainAnchorY,
        collider: {
          id: p.id, kind: "suspended-platform",
          x: p.x - p.width * 0.5, y: p.y, width: p.width, height: p.height,
          collidable: p.collidable !== false
        }
      };
    });

    const sceneryProps = (blueprint.sceneryProps || []).map((prop) => {
      const groundY = getTerrainYAt(terrain, prop.x);
      const normal = getTerrainNormalAt(terrain, prop.x);
      return { ...prop, y: groundY, slopeAngle: normal.slopeAngle };
    });

    const hazards = (blueprint.hazards || []).map((h) => ({ ...h }));
    const routeHints = (blueprint.routeHints || []).map((h) => ({ ...h }));
    const mirrors = (blueprint.mirrors || []).map((m) => ({ ...m }));
    const switches = (blueprint.switches || []).map((s) => ({ ...s }));
    const checkpoints = (blueprint.checkpoints || []).map((c) => ({ ...c }));
    const destination = blueprint.destination
      ? { ...blueprint.destination, y: getTerrainYAt(terrain, blueprint.destination.x) }
      : null;
    const tutorial = Array.isArray(blueprint.tutorial)
      ? blueprint.tutorial.map((step) => ({ ...step }))
      : [];

    const runtimeLevel = {
      id: blueprint.id, code: blueprint.code, name: blueprint.name,
      subtitle: blueprint.subtitle, difficulty: blueprint.difficulty,
      parTimeSeconds: blueprint.parTimeSeconds,
      maxLives: blueprint.maxLives != null ? blueprint.maxLives
        : (blueprint.objectives && blueprint.objectives.maxLives != null
            ? blueprint.objectives.maxLives : null),
      timeLimitSeconds: blueprint.timeLimitSeconds != null ? blueprint.timeLimitSeconds
        : (blueprint.objectives && blueprint.objectives.timeLimitSeconds != null
            ? blueprint.objectives.timeLimitSeconds : null),
      tutorialBadge: blueprint.tutorialBadge || null,
      environment: { ...blueprint.environment },
      terrainPoints: terrain,
      stations: {
        base: {
          ...blueprint.stations.base,
          groundY: baseTerrainY,
          bullwheelX: blueprint.stations.base.x + 18,
          bullwheelY: baseTerrainY - blueprint.stations.base.height + 10
        },
        summit: {
          ...blueprint.stations.summit,
          groundY: summitTerrainY,
          bullwheelX: blueprint.stations.summit.x - 18,
          bullwheelY: summitTerrainY - blueprint.stations.summit.height + 10
        }
      },
      towers, bridges, platforms, hazards, routeHints, checkpoints,
      laserEmitter: blueprint.laserEmitter ? { ...blueprint.laserEmitter } : null,
      opticalReceiver: blueprint.opticalReceiver ? { ...blueprint.opticalReceiver } : null,
      opticalBarrier: blueprint.opticalBarrier ? { ...blueprint.opticalBarrier } : null,
      wind: blueprint.wind ? { ...blueprint.wind } : null,
      mirrors, switches,
      destination, tutorial, sceneryProps,
      cable: { ...blueprint.cable, currentTensionKN: blueprint.cable.baseTensionKN },
      objectives: { ...blueprint.objectives }
    };
    return runtimeLevel;
  }

  // ===========================================================================
  // 7. INITIAL GAME STATE
  // ===========================================================================
  function createInitialGameState() {
    const totalLevels = LEVEL_CATALOG.length;
    const settings = loadSavedSettings();
    const savedProgress = readStorageJson(CONFIG.STORAGE_PROGRESS_KEY);
    const levelProgress = buildLevelProgress(savedProgress);
    const initialLevel = totalLevels > 0 ? createLevelRuntime(0) : null;
    return {
      screen: SCREENS.MAIN_MENU, returnScreen: SCREENS.MAIN_MENU,
      status: "MENU", isPaused: false,
      currentLevelIndex: 0, previewLevelIndex: null, totalLevels,
      levelProgress, activeLevel: initialLevel, previewLevel: null,
      levelTimerSeconds: 0,
      lives: initialLevel && initialLevel.maxLives != null ? initialLevel.maxLives : 3,
      maxLives: initialLevel ? initialLevel.maxLives : null,
      timeRemainingSeconds: initialLevel ? initialLevel.timeLimitSeconds : null,
      lastCompletionStats: null, lastFailStats: null,
      selectedTowerIndex: 0, wasAllAligned: false,
      marbleReleased: false, destinationReached: false,
      destinationCompleteTimer: 0,
      tram: {
        spanProgress: 0.42, menuProgress: 0.72, menuDirection: 1,
        isDispatching: false, dispatchProgress: 0,
        swayAngle: 0, worldX: 0, worldY: 0, cableAngle: 0
      },
      time: { elapsed: 0, delta: 0, lastTimestamp: 0 },
      viewport: {
        cssWidth: CONFIG.LOGICAL_WIDTH, cssHeight: CONFIG.LOGICAL_HEIGHT,
        dpr: 1, scaleX: 1, scaleY: 1
      },
      input: {
        keys: Object.create(null),
        dockNudgeDir: 0, deckHoldDelay: 0,
        drag: { active: false, kind: "none", index: -1, towerIndex: -1, startX: 0, startY: 0, startOffsetY: 0, startSpanExtra: 0, moved: false },
        mouse: { x: CONFIG.LOGICAL_WIDTH * 0.5, y: CONFIG.LOGICAL_HEIGHT * 0.5, isInside: false, isDown: false, button: null }
      },
      settings,
      ui: {
        showTelemetry: settings.showTelemetryDefault,
        hoveredTowerIndex: -1,
        hoverTarget: null,
        showControlsQuick: false,
        tutorialVisible: true,
        tutorialDismissed: false,
        tutorialStepIndex: 0,
        tutorialHighlight: "",
        toastTimerId: null
      },
      rafId: null
    };
  }

  const gameState = createInitialGameState();

  // ===========================================================================
  // 8. METRICS HELPERS
  // ===========================================================================
  function isLevelUnlocked(i) { const e = gameState.levelProgress[i]; return Boolean(e && e.unlocked); }
  function getContinueLevelIndex() {
    const next = gameState.levelProgress.findIndex((e) => e.unlocked && !e.completed);
    if (next !== -1) return next;
    for (let i = gameState.levelProgress.length - 1; i >= 0; i -= 1) {
      if (gameState.levelProgress[i].unlocked) return i;
    }
    return 0;
  }
  function isTowerAligned(t) {
    if (!t) return false;
    return Math.abs(t.offsetY - t.targetOffsetY) <= t.toleranceY;
  }
  function computeCalibrationMetrics(level) {
    if (!level || !Array.isArray(level.towers) || level.towers.length === 0) {
      return { alignedCount: 0, totalCount: 0, allAligned: false, accuracyPct: 0 };
    }
    let alignedCount = 0, accuracySum = 0;
    level.towers.forEach((tower) => {
      const err = Math.abs(tower.offsetY - tower.targetOffsetY);
      if (err <= tower.toleranceY) alignedCount += 1;
      const scaleRef = Math.max(tower.toleranceY * 3.2, 12);
      accuracySum += clamp(100 - (err / scaleRef) * 55, 0, 100);
    });
    const totalCount = level.towers.length;
    return {
      alignedCount, totalCount,
      allAligned: alignedCount === totalCount,
      accuracyPct: Math.round(accuracySum / totalCount)
    };
  }
  function computeBridgeMetrics() {
    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.computeMetrics) {
      return globalScope.AdjustableBridge.computeMetrics();
    }
    return { total: 0, safe: 0, warn: 0, unsafe: 0, unknown: 0, allSafe: false, allCalibrated: false, calibratedCount: 0, accuracyPct: 0 };
  }
  function computeMicrometerMetrics() {
    if (!globalScope.Micrometer) return { errorMicrons: 0, readingMM: 0, status: "OK", precisionMicrons: 999 };
    const err = Math.abs(globalScope.Micrometer.getErrorMicrons());
    return {
      errorMicrons: err,
      readingMM: globalScope.Micrometer.getReadingMM(),
      status: globalScope.Micrometer.getStatus(),
      precisionMicrons: err
    };
  }

  // ===========================================================================
  // 9. TOAST
  // ===========================================================================
  function showToast(message, variant) {
    if (!toastBanner) return;
    if (gameState.ui.toastTimerId) globalScope.clearTimeout(gameState.ui.toastTimerId);
    toastBanner.textContent = message;
    toastBanner.classList.remove("is-warning", "is-success");
    if (variant === "warning") toastBanner.classList.add("is-warning");
    else if (variant === "success") toastBanner.classList.add("is-success");
    toastBanner.hidden = false;
    gameState.ui.toastTimerId = globalScope.setTimeout(() => {
      toastBanner.hidden = true;
      gameState.ui.toastTimerId = null;
    }, 2600);
  }

  // ===========================================================================
  // 10. INPUT CLEANUP
  // ===========================================================================
  function clearAllActiveInputs() {
    gameState.input.keys = Object.create(null);
    gameState.input.dockNudgeDir = 0;
    gameState.input.mouse.isDown = false;
    gameState.input.drag = {
      active: false, kind: "none", index: -1, towerIndex: -1,
      startX: 0, startY: 0, startOffsetY: 0, startSpanExtra: 0, moved: false
    };
    gameState.input.deckHoldDelay = 0;
    if (globalScope.Micrometer && globalScope.Micrometer.cancelDrag) globalScope.Micrometer.cancelDrag();
    if (globalScope.Micrometer2 && globalScope.Micrometer2.cancelDrag) globalScope.Micrometer2.cancelDrag();
    if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.cancelDrag) globalScope.InteractiveSwitches.cancelDrag();
    if (globalScope.RollingMarble && globalScope.RollingMarble.clearAllInputs) globalScope.RollingMarble.clearAllInputs();
  }

  // ===========================================================================
  // 11. SCREEN NAVIGATION
  // ===========================================================================
  function navigateTo(targetScreen, options = {}) {
    if (!Object.prototype.hasOwnProperty.call(SCREENS, targetScreen)) return;
    const previous = gameState.screen;
    if ((targetScreen === SCREENS.INSTRUCTIONS || targetScreen === SCREENS.SETTINGS) &&
        previous !== SCREENS.INSTRUCTIONS && previous !== SCREENS.SETTINGS) {
      gameState.returnScreen = previous === SCREENS.PAUSED ? SCREENS.PAUSED : SCREENS.MAIN_MENU;
    }
    gameState.screen = targetScreen;
    gameState.previewLevelIndex = null;
    gameState.previewLevel = null;
    clearAllActiveInputs();
    if (targetScreen === SCREENS.PLAYING) { gameState.isPaused = false; gameState.status = "ACTIVE"; }
    else if (targetScreen === SCREENS.PAUSED) { gameState.isPaused = true; gameState.status = "PAUSED"; }
    else { gameState.isPaused = false; gameState.status = "MENU"; }
    if (options.playSound) AudioFX.play(options.playSound);
    syncScreenUi();
    syncDomHud();
    syncGameplayCalibrationUi();
    syncSwitchesDock();
  }

  // ===========================================================================
  // 12. LEVEL LOAD / START / RESET / PAUSE
  // ===========================================================================
  function loadLevel(levelIndex, options = {}) {
    if (levelIndex < 0 || levelIndex >= LEVEL_CATALOG.length) return false;
    if (!options.bypassLock && !isLevelUnlocked(levelIndex)) {
      const prevCode = LEVEL_CATALOG[levelIndex - 1]
        ? LEVEL_CATALOG[levelIndex - 1].code : "previous level";
      AudioFX.play("locked");
      showToast(`${LEVEL_CATALOG[levelIndex].code} locked — complete ${prevCode} first`, "warning");
      return false;
    }
    gameState.currentLevelIndex = levelIndex;
    gameState.activeLevel = createLevelRuntime(levelIndex);
    gameState.selectedTowerIndex = 0;
    gameState.ui.hoveredTowerIndex = -1;
    gameState.wasAllAligned = false;
    gameState.levelTimerSeconds = 0;
    gameState.maxLives = gameState.activeLevel.maxLives != null
      ? gameState.activeLevel.maxLives : null;
    gameState.lives = gameState.maxLives != null ? gameState.maxLives : 3;
    gameState.timeRemainingSeconds = gameState.activeLevel.timeLimitSeconds != null
      ? gameState.activeLevel.timeLimitSeconds : null;
    gameState.lastFailStats = null;
    gameState.marbleReleased = false;
    gameState.destinationReached = false;
    gameState.destinationCompleteTimer = 0;
    gameState.ui.tutorialStepIndex = 0;
    gameState.ui.tutorialDismissed = false;
    gameState.ui.tutorialVisible = Array.isArray(gameState.activeLevel.tutorial)
      && gameState.activeLevel.tutorial.length > 0;
    gameState.tram.spanProgress = 0.28;
    gameState.tram.isDispatching = false;
    gameState.tram.dispatchProgress = 0;
    gameState.tram.swayAngle = 0;
    if (options.countAttempt && gameState.levelProgress[levelIndex]) {
      gameState.levelProgress[levelIndex].attempts += 1;
      saveProgress();
    }
    clearAllActiveInputs();

    // Rebuild subsystems for the new level
    if (globalScope.WindSystem && globalScope.WindSystem.rebuild) globalScope.WindSystem.rebuild();
    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.rebuild) globalScope.AdjustableBridge.rebuild();
    if (globalScope.MirrorSystem && globalScope.MirrorSystem.rebuild) globalScope.MirrorSystem.rebuild();
    if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.rebuild) {
      // Feed the adapter's level reference before rebuild so it can pick up
      // level.switches when present.
      if (globalScope.InteractiveSwitches._level !== undefined) {
        globalScope.InteractiveSwitches._level = gameState.activeLevel;
      }
      globalScope.InteractiveSwitches.rebuild();
    }

    const hasDualMic = Boolean(gameState.activeLevel &&
      Array.isArray(gameState.activeLevel.bridges) &&
      gameState.activeLevel.bridges.length >= 2);
    if (globalScope.Micrometer && globalScope.Micrometer.setBridgeIndex) {
      globalScope.Micrometer.setBridgeIndex(hasDualMic ? 0 : null);
    }
    if (globalScope.Micrometer2 && globalScope.Micrometer2.setBridgeIndex) {
      globalScope.Micrometer2.setBridgeIndex(1);
    }
    if (globalScope.RollingMarble && globalScope.RollingMarble.reset) globalScope.RollingMarble.reset();

    syncScreenUi();
    syncDomHud();
    syncGameplayCalibrationUi();
    syncSwitchesDock();
    return true;
  }

  function startLevel(i) {
    if (!loadLevel(i, { countAttempt: true })) return false;
    navigateTo(SCREENS.PLAYING);
    return true;
  }

  function resetCurrentLevel() {
    loadLevel(gameState.currentLevelIndex, { bypassLock: true });
    if (gameState.screen === SCREENS.PAUSED ||
        gameState.screen === SCREENS.LEVEL_COMPLETE ||
        gameState.screen === SCREENS.LEVEL_FAILED) {
      navigateTo(SCREENS.PLAYING);
    }
    AudioFX.play("marbleReset");
    showToast("Level restarted (R)", "success");
  }

  function togglePause() {
    if (gameState.screen === SCREENS.PLAYING) { AudioFX.play("pause"); navigateTo(SCREENS.PAUSED); return; }
    if (gameState.screen === SCREENS.PAUSED) { AudioFX.play("click"); navigateTo(SCREENS.PLAYING); return; }
    gameState.isPaused = !gameState.isPaused;
    gameState.status = gameState.isPaused ? "PAUSED" : "ACTIVE";
    syncDomHud();
  }

  // ===========================================================================
  // 13. MARBLE RELEASE / RESET / NODE COMMIT
  // ===========================================================================
  function canReleaseMarble() {
    const bridge = globalScope.AdjustableBridge;
    if (!bridge || !bridge.isCalibrationSafe) return true;
    return bridge.isCalibrationSafe();
  }
  function isCalibrationLiveReady() {
    const bridge = globalScope.AdjustableBridge;
    if (!bridge || !bridge.getBridges) return false;
    const list = bridge.getBridges();
    return list.length > 0 && list.every((b) => b.calibration && b.calibration.liveReady);
  }
  function commitBridgeCalibration(bridgeIndex) {
    if (!globalScope.AdjustableBridge) return null;
    const b = bridgeIndex != null
      ? globalScope.AdjustableBridge.selectBridgeByIndex(bridgeIndex)
      : globalScope.AdjustableBridge.getSelected();
    if (!b) return null;
    const c = globalScope.AdjustableBridge.commitManualCalibration(b.id);
    if (c) {
      if (c.status === "SAFE") {
        AudioFX.play("nodeSafe");
        showToast(`Node ${c.id}: SAFE (${c.accuracyPct}%) — Release Marble [G]!`, "success");
      } else {
        AudioFX.play("nodeUnsafe");
        const wOk = Math.abs(b.current.widthPx - c.targetWidthPx) <= c.widthTolerancePx;
        const hOk = Math.abs(b.deckOffset - c.targetDeckOffsetPx) <= c.offsetTolerancePx;
        const reason = !wOk && !hOk
          ? `Adjust Width (${Math.round(b.current.widthPx)}/${c.targetWidthPx} px) & Micrometer (${b.deckOffset.toFixed(3)}/${c.targetDeckOffsetPx.toFixed(3)} mm)`
          : !wOk
          ? `Adjust Bridge Width to ${c.targetWidthPx} px (±${c.widthTolerancePx})`
          : `Dial Micrometer to ${c.targetDeckOffsetPx.toFixed(3)} mm (±${c.offsetTolerancePx.toFixed(3)})`;
        showToast(`Node ${c.id}: ${c.status} — ${reason}`, "warning");
      }
    }
    syncGameplayCalibrationUi();
    return c;
  }
  function releaseMarble() {
    if (gameState.screen !== SCREENS.PLAYING) return;
    if (!canReleaseMarble()) {
      AudioFX.play("locked");
      if (isCalibrationLiveReady()) {
        showToast("Target matched! Press [K] or click Commit to lock Node to SAFE first", "warning");
      } else {
        showToast("Bridge calibration UNSAFE — calibrate width & micrometer to SAFE first", "warning");
      }
      return;
    }
    if (gameState.marbleReleased) {
      showToast("Marble already released — press B to reset", "warning");
      return;
    }
    gameState.marbleReleased = true;
    gameState.destinationReached = false;
    gameState.destinationCompleteTimer = 0;
    if (globalScope.RollingMarble && globalScope.RollingMarble.releaseLaunch) {
      globalScope.RollingMarble.releaseLaunch();
    }
    AudioFX.play("nodeSafe");
    const multiBridge = gameState.activeLevel &&
      Array.isArray(gameState.activeLevel.bridges) &&
      gameState.activeLevel.bridges.length > 1;
    showToast(multiBridge
      ? "Marble released — clear the barrier, bridges & checkpoints!"
      : "Marble released — rolling across Bridge B1!", "success");
    syncGameplayCalibrationUi();
  }
  function resetMarble() {
    gameState.marbleReleased = false;
    gameState.destinationReached = false;
    gameState.destinationCompleteTimer = 0;
    if (globalScope.RollingMarble && globalScope.RollingMarble.reset) globalScope.RollingMarble.reset();
    AudioFX.play("marbleReset");
    syncGameplayCalibrationUi();
  }

  // ===========================================================================
  // 14. DISPATCH / COMPLETE / FAIL
  // ===========================================================================
  function dispatchTram() {
    const level = gameState.activeLevel;
    if (!level || gameState.screen !== SCREENS.PLAYING || gameState.tram.isDispatching) return;
    const towerMetrics = computeCalibrationMetrics(level);
    const bridgeMetrics = computeBridgeMetrics();
    if (!towerMetrics.allAligned) {
      AudioFX.play("locked");
      showToast("Align every tower within tolerance before dispatching", "warning");
      return;
    }
    if (bridgeMetrics.total > 0 && !bridgeMetrics.allCalibrated) {
      AudioFX.play("locked");
      showToast("Bridge calibration nodes not SAFE — commit readings first [K]", "warning");
      return;
    }
    if (level.objectives && level.objectives.requireMarbleGoal && !gameState.destinationReached) {
      AudioFX.play("locked");
      showToast("Release the marble [G] and guide it to the Summit Goal first!", "warning");
      return;
    }
    clearAllActiveInputs();
    gameState.tram.isDispatching = true;
    gameState.tram.dispatchProgress = gameState.tram.spanProgress / Math.max(1, level.towers.length + 1);
    AudioFX.play("aligned");
    syncCalibrationDock();
  }

  function completeCurrentLevel() {
    const idx = gameState.currentLevelIndex;
    const level = gameState.activeLevel;
    if (!level) return;
    const t = computeCalibrationMetrics(level);
    const b = computeBridgeMetrics();
    const overallAccuracy = globalScope.AdjustableBridge && globalScope.AdjustableBridge.getOverallAccuracyPct
      ? globalScope.AdjustableBridge.getOverallAccuracyPct()
      : b.accuracyPct;
    const combinedAcc = Math.round((t.accuracyPct + overallAccuracy) / 2);
    const entry = gameState.levelProgress[idx];
    if (entry) {
      entry.completed = true;
      entry.bestAccuracyPct = Math.max(entry.bestAccuracyPct, combinedAcc);
    }
    let unlockedNext = null;
    if (idx + 1 < gameState.levelProgress.length) {
      gameState.levelProgress[idx + 1].unlocked = true;
      unlockedNext = LEVEL_CATALOG[idx + 1];
    }
    saveProgress();
    const mirrorsTotal = Array.isArray(level.mirrors) ? level.mirrors.length : 0;
    const mirrorsAligned = mirrorsTotal > 0 && globalScope.MirrorSystem && globalScope.MirrorSystem.getAlignedCount
      ? globalScope.MirrorSystem.getAlignedCount() : 0;
    const windEnabled = Boolean(level.wind && level.wind.enabled && globalScope.WindSystem);
    const damperUsed = Boolean(globalScope.InteractiveSwitches &&
      globalScope.InteractiveSwitches.isDamperOn && globalScope.InteractiveSwitches.isDamperOn());
    gameState.lastCompletionStats = {
      levelCode: level.code, levelName: level.name,
      accuracyPct: combinedAcc, timeSeconds: gameState.levelTimerSeconds,
      alignedCount: t.alignedCount, totalTowers: t.totalCount,
      bridgesAligned: b.safe, bridgesTotal: b.total,
      nodesSafe: b.calibratedCount,
      micrometerPrecision: computeMicrometerMetrics().precisionMicrons,
      mirrorsAligned, mirrorsTotal, windEnabled, damperUsed,
      livesLeft: gameState.lives,
      maxLives: gameState.maxLives != null ? gameState.maxLives : 3,
      unlockedNextLevel: unlockedNext
    };
    AudioFX.play("complete");
    navigateTo(SCREENS.LEVEL_COMPLETE);
  }

  function failCurrentLevel(title, reason) {
    const level = gameState.activeLevel;
    if (!level || gameState.screen === SCREENS.LEVEL_FAILED) return;
    const b = computeBridgeMetrics();
    const mirrorsTotal = Array.isArray(level.mirrors) ? level.mirrors.length : 0;
    const mirrorsAligned = mirrorsTotal > 0 && globalScope.MirrorSystem && globalScope.MirrorSystem.getAlignedCount
      ? globalScope.MirrorSystem.getAlignedCount() : 0;
    const windEnabled = Boolean(level.wind && level.wind.enabled && globalScope.WindSystem);
    const wState = windEnabled ? globalScope.WindSystem.getState() : null;
    gameState.lastFailStats = {
      levelCode: level.code,
      badgeText: `${level.code} FAILED`,
      title: title || "Crossing Failed",
      reason: reason || "All crossing lives expended or time limit reached.",
      nodesSafe: b.calibratedCount, bridgesTotal: b.total,
      mirrorsAligned, mirrorsTotal, windEnabled,
      windSummary: wState
        ? `${wState.direction >= 0 ? "→" : "←"} ${wState.speedMs.toFixed(1)} m/s (${wState.phaseKind})`
        : "",
      livesLeft: Math.max(0, gameState.lives || 0),
      maxLives: gameState.maxLives
    };
    clearAllActiveInputs();
    AudioFX.play("nodeUnsafe");
    navigateTo(SCREENS.LEVEL_FAILED);
  }

  function loseLife(reasonKind, detail) {
    if (gameState.screen !== SCREENS.PLAYING || gameState.destinationReached) return;
    let reasonMsg = "Marble fell off the route!";
    if (reasonKind === "barrier") {
      reasonMsg = "Marble struck the closed Optical Barrier! Align mirrors first.";
    } else if (reasonKind === "wind") {
      reasonMsg = `Headwind gale blew the marble off into ${detail || "a chasm"}!`;
    } else if (reasonKind === "hazard") {
      reasonMsg = `Marble fell into ${detail || "a hazard"}!`;
    }
    if (gameState.maxLives != null) {
      gameState.lives = Math.max(0, gameState.lives - 1);
      syncTargetHud();
      if (gameState.lives <= 0) {
        failCurrentLevel("Out of Lives", reasonMsg);
        return;
      }
      showToast(`${reasonMsg} (${gameState.lives}/${gameState.maxLives} lives left)`, "warning");
    } else {
      showToast("Marble fell — resetting to gate…", "warning");
    }
  }

  // ===========================================================================
  // 15. SETTINGS / PROGRESS RESET
  // ===========================================================================
  function updateSetting(key, value) {
    if (!Object.prototype.hasOwnProperty.call(gameState.settings, key)) return;
    gameState.settings[key] = value;
    if (key === "showTelemetryDefault") gameState.ui.showTelemetry = Boolean(value);
    saveSettings();
    syncSettingsUi();
    syncDomHud();
  }
  function resetProgress() {
    gameState.levelProgress = buildLevelProgress(null);
    saveProgress();
    loadLevel(0, { bypassLock: true });
    renderLevelSelectCards();
    syncMainMenuUi();
    syncDomHud();
    showToast("Progress reset — Levels 2–5 are locked again", "success");
  }

  // ===========================================================================
  // 16. UI SYNC
  // ===========================================================================
  function syncScreenUi() {
    Object.entries(screenOverlays).forEach(([name, el]) => {
      if (!el) return;
      const active = gameState.screen === name;
      el.hidden = !active;
      el.classList.toggle("is-active", active);
    });
    const showHud = gameState.screen === SCREENS.PLAYING || gameState.screen === SCREENS.PAUSED;
    const isPlaying = gameState.screen === SCREENS.PLAYING;
    if (hudOverlay) hudOverlay.classList.toggle("is-hidden", !showHud);
    if (calibrationDock) calibrationDock.classList.toggle("is-hidden", !isPlaying);
    if (bottomGameplayBar) bottomGameplayBar.classList.toggle("is-hidden", !isPlaying);
    if (bridgeDock) bridgeDock.classList.toggle("is-hidden", !isPlaying);
    if (micrometerDock) micrometerDock.classList.toggle("is-hidden", !isPlaying);
    if (switchesDock) switchesDock.classList.toggle("is-hidden", !isPlaying);
    if (targetCalibrationHud) {
      const hasBridges = Boolean(gameState.activeLevel &&
        Array.isArray(gameState.activeLevel.bridges) &&
        gameState.activeLevel.bridges.length > 0);
      targetCalibrationHud.classList.toggle("is-hidden", !isPlaying || !hasBridges);
    }
    syncTutorialUi();
    if (gameState.screen === SCREENS.MAIN_MENU) syncMainMenuUi();
    else if (gameState.screen === SCREENS.LEVEL_SELECT) renderLevelSelectCards();
    else if (gameState.screen === SCREENS.SETTINGS) syncSettingsUi();
    else if (gameState.screen === SCREENS.PAUSED) syncPauseMenuUi();
    else if (gameState.screen === SCREENS.LEVEL_COMPLETE) syncLevelCompleteUi();
    else if (gameState.screen === SCREENS.LEVEL_FAILED) syncLevelFailedUi();
    document.body.classList.toggle("reduced-motion", Boolean(gameState.settings.reducedMotion));
  }

  function syncMainMenuUi() {
    const completed = gameState.levelProgress.filter((p) => p.completed).length;
    const idx = getContinueLevelIndex();
    const target = LEVEL_CATALOG[idx] || LEVEL_CATALOG[0];
    if (menuProgressPill) menuProgressPill.textContent = `${completed} / ${gameState.totalLevels} Sectors Completed`;
    if (menuNextSectorPill && target) {
      menuNextSectorPill.textContent = completed >= gameState.totalLevels
        ? "All Sectors Mastered!"
        : `Next: ${target.code} · ${target.name}`;
    }
    if (menuPlaySublabel && target) {
      menuPlaySublabel.textContent = completed > 0
        ? `Continue ${target.code} · ${target.name}`
        : `Launch ${target.code} · ${target.name}`;
    }
  }

  function renderLevelSelectCards() {
    if (!levelCardsGrid) return;
    const unlocked = gameState.levelProgress.filter((p) => p.unlocked).length;
    const completed = gameState.levelProgress.filter((p) => p.completed).length;
    if (levelsProgressSummary) {
      levelsProgressSummary.textContent = `${unlocked} / ${gameState.totalLevels} Unlocked · ${completed} Completed`;
    }
    levelCardsGrid.innerHTML = "";
    LEVEL_CATALOG.forEach((level, idx) => {
      const prog = gameState.levelProgress[idx] || { unlocked: idx === 0, completed: false, bestAccuracyPct: 0 };
      const isUnlocked = Boolean(prog.unlocked);
      const isCompleted = Boolean(prog.completed);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card";
      card.dataset.levelIndex = String(idx);
      if (!isUnlocked) { card.classList.add("is-locked"); card.setAttribute("aria-disabled", "true"); }
      else if (isCompleted) card.classList.add("is-completed");
      card.innerHTML = `
        <div class="level-card-top"><span class="level-code-badge">${level.code}</span><span class="level-state-pill">${isCompleted ? "COMPLETED" : isUnlocked ? "UNLOCKED" : "LOCKED"}</span></div>
        <div class="level-card-body"><h3>${level.name}</h3><p>${level.subtitle}</p></div>
        <div class="level-specs"><span>${level.towers.length} Pylons</span><span>${level.difficulty}</span></div>
      `;
      card.addEventListener("click", () => {
        if (!isUnlocked) {
          AudioFX.play("locked");
          showToast(`${level.code} is locked.`, "warning");
          return;
        }
        AudioFX.play("click");
        startLevel(idx);
      });
      levelCardsGrid.appendChild(card);
    });
  }

  function syncSettingsUi() {
    const s = gameState.settings;
    if (settingSfx) settingSfx.checked = s.sfxEnabled;
    if (settingVolume) { settingVolume.value = String(Math.round(s.volume * 100)); settingVolume.disabled = !s.sfxEnabled; }
    if (settingVolumeValue) settingVolumeValue.textContent = `${Math.round(s.volume * 100)}%`;
    if (settingTelemetry) settingTelemetry.checked = s.showTelemetryDefault;
    if (settingCrosshair) settingCrosshair.checked = s.showCrosshair;
    if (settingColliders) settingColliders.checked = s.showColliders;
    if (settingReducedMotion) settingReducedMotion.checked = s.reducedMotion;
  }

  function syncPauseMenuUi() {
    const level = gameState.activeLevel;
    if (!level) return;
    const t = computeCalibrationMetrics(level);
    const b = computeBridgeMetrics();
    const m = computeMicrometerMetrics();
    if (pauseLevelSubtitle) pauseLevelSubtitle.textContent = `${level.code} · ${level.name} (${level.difficulty})`;
    if (pauseCalibrationSummary) pauseCalibrationSummary.textContent = `${t.alignedCount} / ${t.totalCount} Towers Within Tolerance`;
    if (pauseBridgeSummary) pauseBridgeSummary.textContent = b.total > 0 ? `${b.calibratedCount} / ${b.total} Calibration Nodes SAFE` : "No bridges in this sector";
    if (pauseMicrometerSummary) pauseMicrometerSummary.textContent = `Micrometer: ${m.readingMM.toFixed(3)} mm · Δ ${m.errorMicrons} µm (${m.status})`;
  }

  function syncLevelCompleteUi() {
    const s = gameState.lastCompletionStats;
    if (!s) return;
    if (completeLevelBadge) completeLevelBadge.textContent = `${s.levelCode} CALIBRATED`;
    if (completeLevelTitle) completeLevelTitle.textContent = `${s.levelName} Complete!`;
    if (completeUnlockNotice) completeUnlockNotice.textContent = s.unlockedNextLevel
      ? `Unlocked: ${s.unlockedNextLevel.code} · ${s.unlockedNextLevel.name}`
      : "All sectors calibrated!";
    if (completeAccuracy) completeAccuracy.textContent = `${s.accuracyPct}%`;
    if (completeTime) completeTime.textContent = `${s.timeSeconds.toFixed(1)}s`;
    if (completeTowers) completeTowers.textContent = `${s.alignedCount} / ${s.totalTowers}`;
    if (completeBridges) completeBridges.textContent = `${s.nodesSafe} / ${s.bridgesTotal} nodes`;
    if (completeMicrometer) completeMicrometer.textContent = `±${s.micrometerPrecision} µm`;
    if (completeExtraBox) {
      const showExtra = s.mirrorsTotal > 0 || s.windEnabled;
      completeExtraBox.hidden = !showExtra;
      if (s.mirrorsTotal > 0) {
        if (completeExtraLabel) completeExtraLabel.textContent = "Mirrors & Lives";
        if (completeExtraValue) completeExtraValue.textContent = `${s.mirrorsAligned}/${s.mirrorsTotal} · ♥ ${s.livesLeft}/${s.maxLives}`;
      } else if (s.windEnabled) {
        if (completeExtraLabel) completeExtraLabel.textContent = "Shield & Lives";
        if (completeExtraValue) completeExtraValue.textContent = `${s.damperUsed ? "Damper ON" : "Manual"} · ♥ ${s.livesLeft}/${s.maxLives}`;
      }
    }
    if (completeBtnNext) completeBtnNext.hidden = !s.unlockedNextLevel;
  }

  function syncLevelFailedUi() {
    const f = gameState.lastFailStats;
    if (!f) return;
    if (failedLevelBadge) failedLevelBadge.textContent = f.badgeText;
    if (failedLevelTitle) failedLevelTitle.textContent = f.title;
    if (failedLevelReason) failedLevelReason.textContent = f.reason;
    if (failedBridges) failedBridges.textContent = `${f.nodesSafe} / ${f.bridgesTotal} nodes`;
    if (failedExtraLabel) failedExtraLabel.textContent = f.windEnabled ? "Wind State" : "Mirrors Aligned";
    if (failedMirrors) failedMirrors.textContent = f.windEnabled
      ? (f.windSummary || "GALE")
      : `${f.mirrorsAligned} / ${f.mirrorsTotal} aligned`;
    if (failedLives) failedLives.textContent = f.maxLives != null ? `${f.livesLeft} / ${f.maxLives}` : "∞";
  }

  // ===========================================================================
  // 17. GAMEPLAY HUD SYNC
  // ===========================================================================
  function syncGameplayCalibrationUi() {
    syncBridgeDock();
    syncMicrometerDock();
    syncNodeDock();
    syncMarbleDock();
    syncCalibrationDock();
    syncTargetHud();
    syncTutorialState();
  }

  function syncCalibrationDock() {
    const level = gameState.activeLevel;
    if (!level) return;
    const tower = level.towers[gameState.selectedTowerIndex];
    const m = computeCalibrationMetrics(level);
    if (dockTowerBadge && tower) {
      dockTowerBadge.textContent = tower.id;
      dockTowerBadge.classList.toggle("is-aligned", isTowerAligned(tower));
    }
    if (dockTowerOffset && tower) {
      const sign = tower.offsetY >= 0 ? "+" : "";
      dockTowerOffset.textContent = `Saddle: ${sign}${tower.offsetY.toFixed(1)} px (Tol ±${tower.toleranceY})`;
    }
    if (dockAlignmentSummary) {
      dockAlignmentSummary.textContent = m.allAligned
        ? `All ${m.totalCount} Towers Aligned!`
        : `${m.alignedCount} / ${m.totalCount} Towers Aligned`;
      dockAlignmentSummary.classList.toggle("is-aligned", m.allAligned);
    }
    if (btnDispatchTram) {
      const bm = computeBridgeMetrics();
      const needsMarbleGoal = Boolean(level.objectives && level.objectives.requireMarbleGoal && !gameState.destinationReached);
      const canDispatch = m.allAligned && !gameState.tram.isDispatching &&
        (bm.total === 0 || bm.allCalibrated) && !needsMarbleGoal;
      btnDispatchTram.disabled = !canDispatch;
      btnDispatchTram.classList.toggle("is-ready", canDispatch);
      btnDispatchTram.textContent = gameState.tram.isDispatching
        ? "Dispatching Tram..."
        : needsMarbleGoal && (bm.total === 0 || bm.allCalibrated)
        ? "Roll Marble to Goal [G]"
        : canDispatch
        ? "Dispatch Tram (Enter)"
        : "Align Towers & Calibrate Bridges";
    }
  }

  function syncMarbleDock() {
    const m = globalScope.RollingMarble && globalScope.RollingMarble.getSnapshot
      ? globalScope.RollingMarble.getSnapshot() : null;
    if (!m) return;
    if (dockMarbleBadge) dockMarbleBadge.classList.toggle("is-aligned", m.grounded);
    if (dockMarbleSpeed) dockMarbleSpeed.textContent = m.isDead ? "Respawn…" : `${Math.round(m.speed)} px/s`;
    if (dockMarbleSurface) {
      let label = "Airborne";
      if (m.isDead) label = "Fell off bridge";
      else if (m.grounded) {
        if (m.surfaceKind === "terrain") label = "Terrain";
        else if (m.surfaceKind === "bridge") label = `Bridge ${m.surfaceId || ""}`.trim();
        else if (m.surfaceKind === "platform") label = "Suspended Platform";
        else if (m.surfaceKind === "station") label = "Station Roof";
        else label = "Surface";
      }
      dockMarbleSurface.textContent = label;
      dockMarbleSurface.classList.toggle("is-aligned", m.grounded && !m.isDead);
    }
    if (btnMarbleMode) {
      const drive = globalScope.RollingMarble && globalScope.RollingMarble.isDriveMode
        ? globalScope.RollingMarble.isDriveMode() : false;
      btnMarbleMode.textContent = drive ? "Drive: ON" : "Drive";
      btnMarbleMode.classList.toggle("is-toggled", drive);
    }
    if (btnMarbleRelease) {
      const safe = canReleaseMarble();
      btnMarbleRelease.disabled = !safe || gameState.marbleReleased;
      btnMarbleRelease.classList.toggle("is-ready", safe && !gameState.marbleReleased);
      btnMarbleRelease.textContent = gameState.marbleReleased
        ? "Marble Released"
        : safe ? "Release Marble (G)" : "Calibration Unsafe";
    }
  }

  function syncSwitchesDock() {
    const mod = globalScope.InteractiveSwitches;
    if (!mod) return;
    const list = mod.getSwitches ? mod.getSwitches() : [];
    const sel = mod.getSelectedSwitch ? mod.getSelectedSwitch() : null;
    const ms = globalScope.MirrorSystem;
    const isMirror = Boolean(sel && sel.kind === "mirror" && ms && ms.findBySwitch);
    const selMirror = isMirror ? ms.findBySwitch(sel.id) : null;
    const selMirrorAligned = Boolean(selMirror && ms.isMirrorPlaneAligned && ms.isMirrorPlaneAligned(selMirror));
    if (dockSwitchBadge && sel) {
      dockSwitchBadge.textContent = sel.code || sel.id;
      dockSwitchBadge.classList.toggle("is-aligned", isMirror ? selMirrorAligned : sel.isOn);
    }
    if (dockSwitchName && sel) dockSwitchName.textContent = sel.name;
    if (dockSwitchState && sel) {
      if (isMirror && selMirror) {
        dockSwitchState.textContent = `${selMirror.angleDeg}° / ${selMirror.targetAngleDeg}°`;
        dockSwitchState.classList.toggle("is-aligned", selMirrorAligned);
      } else {
        dockSwitchState.textContent = sel.isOn ? "ACTIVE (ON)" : "STANDBY (OFF)";
        dockSwitchState.classList.toggle("is-aligned", sel.isOn);
      }
    }
    if (btnSwitchToggle && sel) {
      if (isMirror && selMirror) {
        btnSwitchToggle.textContent = `+45° (${selMirror.angleDeg}°) [F]`;
        btnSwitchToggle.classList.toggle("is-toggled", selMirrorAligned);
      } else {
        btnSwitchToggle.textContent = sel.isOn ? "ON [F]" : "OFF [F]";
        btnSwitchToggle.classList.toggle("is-toggled", sel.isOn);
      }
    }
    switchPills.forEach((pill) => {
      const idx = Number(pill.dataset.switchIndex);
      const sw = list[idx];
      if (!sw) return;
      const mp = sw.kind === "mirror" && ms && ms.findBySwitch ? ms.findBySwitch(sw.id) : null;
      const mpAligned = Boolean(mp && ms.isMirrorPlaneAligned && ms.isMirrorPlaneAligned(mp));
      pill.classList.toggle("is-on", mp ? mpAligned : sw.isOn);
      pill.textContent = mp ? `${sw.code || sw.id} ${mp.angleDeg}°` : `${sw.code || sw.id} ${sw.shortLabel || sw.name}`;
    });
  }

  function syncBridgeDock() {
    const mod = globalScope.AdjustableBridge;
    if (!mod) return;
    const b = mod.getSelected ? mod.getSelected() : null;
    const metrics = mod.computeMetrics ? mod.computeMetrics() : { total: 0, safe: 0, calibratedCount: 0 };
    if (dockBridgeBadge && b) dockBridgeBadge.textContent = b.code || `B${b.index + 1}`;
    if (dockBridgeOffset && b) {
      const sign = b.deckOffset >= 0 ? "+" : "";
      const err = b.errorPx != null ? b.errorPx : Math.abs(b.deckOffset - b.targetDeckOffset);
      dockBridgeOffset.textContent = `Deck: ${sign}${b.deckOffset.toFixed(1)} (Δ${err.toFixed(1)})`;
    }
    if (dockBridgeStability && b) dockBridgeStability.textContent = `Stability: ${Math.round(b.stability)}%`;
    if (dockBridgeState && b) {
      const st = b.calibration ? b.calibration.status : b.state;
      dockBridgeState.textContent = `NODE: ${st}`;
      dockBridgeState.classList.toggle("is-aligned", st === "SAFE");
      dockBridgeState.classList.toggle("is-ready", st === "READY");
      dockBridgeState.classList.toggle("is-warning", st === "WARN");
      dockBridgeState.classList.toggle("is-danger", st === "UNSAFE");
    }
    if (dockBridgeHint) {
      dockBridgeHint.textContent = b
        ? (b.calibration && b.calibration.status === "SAFE"
            ? "Node SAFE — release marble [G]"
            : b.calibration && b.calibration.status === "READY"
            ? "In target range! Press [K] to lock"
            : `Commit readings: ${metrics.calibratedCount}/${metrics.total} nodes safe`)
        : "No bridges in this sector";
    }
  }

  function syncNodeDock() {
    const mod = globalScope.AdjustableBridge;
    if (!mod) return;
    const b = mod.getSelected ? mod.getSelected() : null;
    const c = b && b.calibration ? b.calibration : null;
    if (!c) return;
    if (dockNodeBadge) {
      dockNodeBadge.textContent = c.id;
      dockNodeBadge.classList.toggle("is-aligned", c.status === "SAFE");
    }
    if (dockNodeReading) {
      const w = isFinite(c.measuredWidthPx) ? `${Math.round(c.measuredWidthPx)}px` : "—";
      const o = isFinite(c.measuredOffsetPx) ? `${c.measuredOffsetPx.toFixed(3)}mm` : "—";
      dockNodeReading.textContent = `W:${w} · H:${o}`;
    }
    if (dockNodeTarget) {
      dockNodeTarget.textContent = `Target W:${c.targetWidthPx} H:${c.targetDeckOffsetPx} · ±${c.widthTolerancePx}/±${c.offsetTolerancePx}`;
    }
    if (dockNodeStatus) {
      dockNodeStatus.textContent = c.status === "READY" ? "STATE: READY [K]" : `STATE: ${c.status}`;
      dockNodeStatus.classList.toggle("is-aligned", c.status === "SAFE");
      dockNodeStatus.classList.toggle("is-ready", c.status === "READY");
      dockNodeStatus.classList.toggle("is-warning", c.status === "WARN");
      dockNodeStatus.classList.toggle("is-danger", c.status === "UNSAFE");
    }
    if (dockNodeAccuracy) dockNodeAccuracy.textContent = `Accuracy: ${c.accuracyPct}%`;
    if (btnNodeCommit) {
      btnNodeCommit.disabled = !b;
      btnNodeCommit.classList.toggle("is-ready", c.status === "SAFE" || c.status === "READY");
    }
    if (btnNodeClear) btnNodeClear.disabled = !b;
  }

  let micrometer2Bound = false;
  function ensureMicrometer2Bound() {
    if (micrometer2Bound || !globalScope.Micrometer2 || !micrometerCanvas2) return;
    if (micrometerCanvas2.clientWidth > 0) {
      globalScope.Micrometer2.bindCanvas(micrometerCanvas2);
      micrometer2Bound = true;
    }
  }

  function syncSingleMicrometerChannel(mod, els, channelLabel) {
    if (!mod || !els.reading) return;
    const reading = mod.getReadingMM();
    const bridgeOffset = mod.getBridgeOffsetMM ? mod.getBridgeOffsetMM() : reading;
    const target = mod.getTargetMM();
    const status = mod.getStatus();
    const errMicrons = mod.getErrorMicrons();
    if (els.badge) els.badge.classList.toggle("is-aligned", status === "OK");
    if (els.reading) {
      els.reading.textContent = bridgeOffset > 25.0005
        ? `${reading.toFixed(3)}+ mm` : `${reading.toFixed(3)} mm`;
    }
    if (els.target) {
      els.target.textContent = `Target: ${target.toFixed(3)} mm (Δ ${errMicrons >= 0 ? "+" : ""}${errMicrons} µm)`;
    }
    if (els.state) {
      els.state.textContent = `STATE: ${status}`;
      els.state.classList.toggle("is-aligned", status === "OK");
      els.state.classList.toggle("is-warning", status === "WARN");
      els.state.classList.toggle("is-danger", status === "BAD" || status === "LIMIT");
    }
    if (els.hint) {
      els.hint.textContent = bridgeOffset > 25.0005
        ? "Deck >25 mm — drag deck or press - / ▼"
        : status === "OK" ? `${channelLabel} within tolerance`
        : status === "WARN" ? "Approaching tolerance limit"
        : status === "LIMIT" ? "Thimble at measurement limit"
        : "Drag dial / Shift+WASD · Z zero";
    }
  }

  function syncMicrometerDock() {
    const level = gameState.activeLevel;
    const hasDual = Boolean(level && Array.isArray(level.bridges) &&
      level.bridges.length >= 2 && globalScope.Micrometer2);
    if (micrometerDock) micrometerDock.classList.toggle("is-dual", hasDual);
    if (micrometerChannel2) {
      micrometerChannel2.hidden = !hasDual;
      micrometerChannel2.classList.toggle("is-hidden", !hasDual);
    }
    if (hasDual) ensureMicrometer2Bound();
    syncSingleMicrometerChannel(globalScope.Micrometer, {
      badge: dockMicrometerBadge,
      reading: dockMicrometerReading,
      target: dockMicrometerTarget,
      state: dockMicrometerState
    }, hasDual ? "M1" : "Deck");
    if (hasDual) {
      syncSingleMicrometerChannel(globalScope.Micrometer2, {
        badge: dockMicrometer2Badge,
        reading: dockMicrometer2Reading,
        target: dockMicrometer2Target,
        state: dockMicrometer2State
      }, "M2");
    }
  }

  function syncTargetHud() {
    const level = gameState.activeLevel;
    const mod = globalScope.AdjustableBridge;
    if (!level || !mod || !targetCalibrationHud) return;
    const bridges = mod.getBridges ? mod.getBridges() : [];
    const multiBridge = bridges.length > 1;
    const b = mod.getSelected ? mod.getSelected() : null;
    const c = b && b.calibration ? b.calibration : null;
    if (!b || !c) return;

    const wCur = b.current ? b.current.widthPx : 0;
    const wOk = Math.abs(wCur - c.targetWidthPx) <= c.widthTolerancePx;
    const hCur = typeof b.effectiveDeckOffset === "number" && !c.committed
      ? b.effectiveDeckOffset : b.deckOffset;
    const hErr = Math.abs(hCur - c.targetDeckOffsetPx);
    const hOk = hErr <= c.offsetTolerancePx;
    const prefix = multiBridge ? `${b.code} ` : "";

    if (targetWidthReadout) {
      targetWidthReadout.textContent = `${prefix}${Math.round(wCur)} / ${c.targetWidthPx} px${wOk ? " ✓" : ""}`;
    }
    if (targetHeightReadout) {
      targetHeightReadout.textContent = `${prefix}${hCur.toFixed(3)} / ${c.targetDeckOffsetPx.toFixed(3)} mm${hOk ? " ✓" : ""}`;
    }

    const metrics = mod.computeMetrics ? mod.computeMetrics() : { total: 1, calibratedCount: c.status === "SAFE" ? 1 : 0 };
    const allSafe = canReleaseMarble();
    if (targetNodeReadout) {
      targetNodeReadout.textContent = multiBridge
        ? (allSafe ? `${metrics.calibratedCount}/${metrics.total} SAFE ✓`
            : c.status === "READY" ? `${b.code} READY [K]`
            : `${metrics.calibratedCount}/${metrics.total} SAFE`)
        : (c.status === "READY" ? "READY · PRESS [K]" : c.status === "SAFE" ? "SAFE ✓" : c.status);
    }

    const mirrors = Array.isArray(level.mirrors) ? level.mirrors : [];
    const hasMirrors = mirrors.length > 0 && globalScope.MirrorSystem;
    let mirrorsOpen = true;
    if (hasMirrors) {
      const ms = globalScope.MirrorSystem;
      const alignedCount = ms.getAlignedCount ? ms.getAlignedCount() : 0;
      const lit = Boolean(ms.isReceiverLit && ms.isReceiverLit());
      mirrorsOpen = lit;
      if (targetMirrorsReadout) {
        targetMirrorsReadout.textContent = lit
          ? `${alignedCount}/${mirrors.length} · OPEN ✓`
          : `${alignedCount}/${mirrors.length} · LOCKED`;
      }
    }

    const hasWind = Boolean(level.wind && level.wind.enabled && globalScope.WindSystem && globalScope.WindSystem.isActive());
    const windState = hasWind ? globalScope.WindSystem.getState() : null;
    if (windState) {
      const arrow = windState.direction >= 0 ? "→" : "←";
      if (targetWindReadout) targetWindReadout.textContent = `${arrow} ${windState.speedMs.toFixed(1)} m/s`;
      if (targetWindowReadout) {
        const tag = windState.isSafeWindow ? "SAFE" : windState.phaseKind === "GALE" ? "GALE" : "SHIFT";
        targetWindowReadout.textContent = `${tag} ${windState.windowRemaining.toFixed(1)}s`;
      }
    }

    if (targetVitalsReadout) {
      const rem = gameState.timeRemainingSeconds != null ? Math.max(0, Math.ceil(gameState.timeRemainingSeconds)) : null;
      const timeStr = rem != null ? `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, "0")}` : "∞";
      const lifeStr = gameState.maxLives != null ? `♥ ${gameState.lives}/${gameState.maxLives}` : "♥ ∞";
      targetVitalsReadout.textContent = `${lifeStr} · ${timeStr}`;
    }

    const goalStatus = gameState.destinationReached
      ? "ARRIVED ✓"
      : gameState.marbleReleased
      ? "ROLLING → GOAL"
      : allSafe && !mirrorsOpen
      ? "ALIGN MIRRORS"
      : allSafe && hasWind && windState && !windState.isSafeWindow
      ? "WAIT SAFE WIND"
      : allSafe
      ? "READY · PRESS [G]"
      : "LOCKED";
    if (targetGoalReadout) targetGoalReadout.textContent = goalStatus;
  }

  function syncTutorialState() {
    const level = gameState.activeLevel;
    const steps = level && Array.isArray(level.tutorial) ? level.tutorial : [];
    if (steps.length === 0) {
      gameState.ui.tutorialHighlight = "";
      syncTutorialUi();
      return;
    }
    const idx = clamp(gameState.ui.tutorialStepIndex, 0, steps.length - 1);
    const step = steps[idx];
    gameState.ui.tutorialHighlight = step ? step.highlight || "" : "";
    syncTutorialUi();
  }

  function syncTutorialUi() {
    const level = gameState.activeLevel;
    const steps = level && Array.isArray(level.tutorial) ? level.tutorial : [];
    const hasTutorial = steps.length > 0;
    const isPlaying = gameState.screen === SCREENS.PLAYING;
    if (!tutorialPanel) return;
    const show = hasTutorial && isPlaying && gameState.ui.tutorialVisible && !gameState.ui.tutorialDismissed;
    tutorialPanel.classList.toggle("is-hidden", !show);
    if (!show) return;
    const idx = clamp(gameState.ui.tutorialStepIndex, 0, steps.length - 1);
    const step = steps[idx];
    if (tutorialBadge) tutorialBadge.textContent = level.tutorialBadge || "GUIDE";
    if (tutorialStepCounter) tutorialStepCounter.textContent = `Step ${idx + 1} / ${steps.length}`;
    if (tutorialTitle) tutorialTitle.textContent = step.title;
    if (tutorialText) tutorialText.textContent = step.text;
    if (tutorialBtnPrev) tutorialBtnPrev.disabled = idx <= 0;
    if (tutorialBtnNext) tutorialBtnNext.disabled = idx >= steps.length - 1;
  }

  function syncDomHud() {
    const level = gameState.activeLevel;
    if (hudLevelCaption && level) hudLevelCaption.textContent = `${level.code} · ${level.name}`;
    levelPills.forEach((pill, index) => {
      const prog = gameState.levelProgress[index];
      const unlocked = Boolean(prog && prog.unlocked);
      const completed = Boolean(prog && prog.completed);
      pill.classList.toggle("is-active", index === gameState.currentLevelIndex);
      pill.classList.toggle("is-locked", !unlocked);
      pill.classList.toggle("is-completed", completed);
    });
    if (btnPause) {
      btnPause.textContent = gameState.isPaused ? "Resume" : "Pause";
      btnPause.classList.toggle("is-toggled", gameState.isPaused);
    }
    if (btnHud) btnHud.classList.toggle("is-toggled", gameState.ui.showTelemetry);
  }

  // ===========================================================================
  // 18. CANVAS SIZING
  // ===========================================================================
  function resizeCanvas() {
    const rect = gameContainer.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(globalScope.devicePixelRatio || 1, 2);
    const bw = Math.max(1, Math.round(rect.width * dpr));
    const bh = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    gameState.viewport.cssWidth = rect.width;
    gameState.viewport.cssHeight = rect.height;
    gameState.viewport.dpr = dpr;
    gameState.viewport.scaleX = bw / CONFIG.LOGICAL_WIDTH;
    gameState.viewport.scaleY = bh / CONFIG.LOGICAL_HEIGHT;
  }

  function clientToLogicalCoords(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const nx = (cx - r.left) / (r.width || 1);
    const ny = (cy - r.top) / (r.height || 1);
    return {
      x: clamp(nx * CONFIG.LOGICAL_WIDTH, 0, CONFIG.LOGICAL_WIDTH),
      y: clamp(ny * CONFIG.LOGICAL_HEIGHT, 0, CONFIG.LOGICAL_HEIGHT)
    };
  }

  // ===========================================================================
  // 19. HIT TESTING + DRAG
  // ===========================================================================
  function findHoveredTower(x, y) {
    const level = gameState.activeLevel;
    if (!level) return -1;
    let idx = -1, dist = CONFIG.TOWER_HIT_RADIUS;
    level.towers.forEach((tower, i) => {
      const sy = tower.baseTopY + tower.offsetY;
      const d = Math.hypot(x - tower.x, y - sy);
      if (d <= dist) { dist = d; idx = i; }
    });
    return idx;
  }

  function hitTestInteractiveCanvas(x, y) {
    if (globalScope.InteractiveSwitches) {
      const swIdx = globalScope.InteractiveSwitches.hitTest(x, y);
      if (swIdx !== -1) {
        const sw = globalScope.InteractiveSwitches.getSwitches()[swIdx];
        return { type: "switch", index: swIdx, label: sw ? sw.name : "Switch" };
      }
    }
    const towerIdx = findHoveredTower(x, y);
    if (towerIdx !== -1 && gameState.activeLevel) {
      const tower = gameState.activeLevel.towers[towerIdx];
      return { type: "tower", index: towerIdx, label: `${tower.id} Saddle` };
    }
    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.hitTest) {
      const bHit = globalScope.AdjustableBridge.hitTest(x, y);
      if (bHit) {
        const b = bHit.bridge;
        if (bHit.type === "bridge-span-left" || bHit.type === "bridge-span-right") {
          return { type: bHit.type, index: bHit.index, label: `${b.code} Span` };
        }
        if (bHit.type === "bridge-node-chip") {
          return { type: "bridge-node-chip", index: bHit.index, label: `${b.code} Node` };
        }
        return { type: "bridge-deck", index: bHit.index, label: `${b.code} Deck` };
      }
    }
    return null;
  }

  function applyCanvasDrag(pos) {
    const drag = gameState.input.drag;
    if (!drag.active || gameState.tram.isDispatching || !gameState.activeLevel) return;
    if (drag.kind === "tower") {
      const dy = pos.y - drag.startY;
      if (Math.abs(dy) > 3) drag.moved = true;
      const tower = gameState.activeLevel.towers[drag.index];
      if (tower && drag.moved) {
        tower.offsetY = clamp(drag.startOffsetY + dy, tower.minOffsetY, tower.maxOffsetY);
        syncCalibrationDock();
      }
    } else if (drag.kind === "bridge-deck" || drag.kind === "bridge-node-chip") {
      const dy = pos.y - drag.startY;
      if (Math.abs(dy) > 3) drag.moved = true;
      if (drag.moved && globalScope.AdjustableBridge) {
        const b = globalScope.AdjustableBridge.getBridges()[drag.index];
        if (b) {
          globalScope.AdjustableBridge.setDeckOffset(drag.index, drag.startOffsetY - dy * 0.5);
        }
      }
    } else if (drag.kind === "bridge-span-left" || drag.kind === "bridge-span-right") {
      const dx = pos.x - drag.startX;
      if (Math.abs(dx) > 3) drag.moved = true;
      if (drag.moved && globalScope.AdjustableBridge) {
        const sign = drag.kind === "bridge-span-left" ? -1 : 1;
        globalScope.AdjustableBridge.setSpanExtra(drag.index, drag.startSpanExtra + dx * sign * 0.5);
      }
    }
  }

  // ===========================================================================
  // 20. POINTER EVENTS
  // ===========================================================================
  function handlePointerDown(e) {
    if (gameState.screen !== SCREENS.PLAYING) return;
    const pos = clientToLogicalCoords(e.clientX, e.clientY);
    gameState.input.mouse.x = pos.x;
    gameState.input.mouse.y = pos.y;
    gameState.input.mouse.isDown = true;

    const target = hitTestInteractiveCanvas(pos.x, pos.y);
    if (!target) return;

    if (target.type === "switch") {
      if (globalScope.InteractiveSwitches) {
        globalScope.InteractiveSwitches.selectSwitchByIndex
          ? globalScope.InteractiveSwitches.selectSwitchByIndex(target.index)
          : null;
        globalScope.InteractiveSwitches.toggleSwitch(target.index);
        syncSwitchesDock();
      }
      return;
    }
    if (target.type === "bridge-node-chip") {
      commitBridgeCalibration(target.index);
      return;
    }
    if (target.type === "tower") {
      const tower = gameState.activeLevel.towers[target.index];
      gameState.input.drag = {
        active: true, kind: "tower", index: target.index, towerIndex: target.index,
        startX: pos.x, startY: pos.y,
        startOffsetY: tower.offsetY, startSpanExtra: 0, moved: false
      };
    } else if (target.type === "bridge-deck" || target.type === "bridge-node-chip") {
      if (globalScope.AdjustableBridge) {
        const b = globalScope.AdjustableBridge.getBridges()[target.index];
        if (b) {
          globalScope.AdjustableBridge.selectBridgeByIndex(target.index);
          gameState.input.drag = {
            active: true, kind: "bridge-deck", index: target.index, towerIndex: -1,
            startX: pos.x, startY: pos.y,
            startOffsetY: b.deckOffset, startSpanExtra: 0, moved: false
          };
        }
      }
    } else if (target.type === "bridge-span-left" || target.type === "bridge-span-right") {
      if (globalScope.AdjustableBridge) {
        const b = globalScope.AdjustableBridge.getBridges()[target.index];
        if (b) {
          globalScope.AdjustableBridge.selectBridgeByIndex(target.index);
          gameState.input.drag = {
            active: true, kind: target.type, index: target.index, towerIndex: -1,
            startX: pos.x, startY: pos.y,
            startOffsetY: b.deckOffset, startSpanExtra: b.spanExtra, moved: false
          };
        }
      }
    }
    syncBridgeDock();
  }

  function handlePointerMove(e) {
    const pos = clientToLogicalCoords(e.clientX, e.clientY);
    gameState.input.mouse.x = pos.x;
    gameState.input.mouse.y = pos.y;
    gameState.input.mouse.isInside = true;
    if (gameState.input.drag.active) {
      applyCanvasDrag(pos);
      return;
    }
    gameState.ui.hoverTarget = hitTestInteractiveCanvas(pos.x, pos.y);
  }

  function handlePointerUp() {
    gameState.input.mouse.isDown = false;
    gameState.input.drag = {
      active: false, kind: "none", index: -1, towerIndex: -1,
      startX: 0, startY: 0, startOffsetY: 0, startSpanExtra: 0, moved: false
    };
  }

  // ===========================================================================
  // 21. KEYBOARD
  // ===========================================================================
  function handleKeyDown(e) {
    const key = e.key;
    gameState.input.keys[key] = true;
    if (gameState.screen !== SCREENS.PLAYING) {
      if (key === "Escape") navigateTo(SCREENS.MAIN_MENU);
      return;
    }
    if (e.shiftKey) {
      if (key === "a" || key === "A" || key === "ArrowLeft") {
        if (globalScope.Micrometer) globalScope.Micrometer.nudge(0, -50);
        e.preventDefault(); return;
      }
      if (key === "d" || key === "D" || key === "ArrowRight") {
        if (globalScope.Micrometer) globalScope.Micrometer.nudge(0, 50);
        e.preventDefault(); return;
      }
      if (key === "w" || key === "W" || key === "ArrowUp") {
        if (globalScope.Micrometer) globalScope.Micrometer.nudge(0, 5);
        e.preventDefault(); return;
      }
      if (key === "s" || key === "S" || key === "ArrowDown") {
        if (globalScope.Micrometer) globalScope.Micrometer.nudge(0, -5);
        e.preventDefault(); return;
      }
    }
    if (key === "j" || key === "J") {
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput("left", "key", true);
    }
    if (key === "l" || key === "L") {
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput("right", "key", true);
    }
    if (key === "i" || key === "I") {
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput("hop", "key", true);
    }
    if (key === "b" || key === "B") {
      if (globalScope.RollingMarble) globalScope.RollingMarble.reset();
    }
    if (key === "k" || key === "K") {
      commitBridgeCalibration(null);
    }
    if (key === "g" || key === "G") {
      releaseMarble();
    }
    if (key === "[") {
      if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.selectBridge(-1);
      syncBridgeDock();
    }
    if (key === "]") {
      if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.selectBridge(1);
      syncBridgeDock();
    }
    if (key === "x" || key === "X") {
      if (globalScope.InteractiveSwitches) globalScope.InteractiveSwitches.cycleSwitch();
      syncSwitchesDock();
    }
    if (key === "f" || key === "F") {
      if (globalScope.InteractiveSwitches) globalScope.InteractiveSwitches.toggleSelected();
      syncSwitchesDock();
    }
    if (key === "p" || key === "P" || key === "Escape") {
      togglePause();
    }
    if (key === "r" || key === "R") {
      resetCurrentLevel();
    }
    if (key === "Enter") {
      dispatchTram();
    }
  }

  function handleKeyUp(e) {
    const key = e.key;
    gameState.input.keys[key] = false;
    if (key === "j" || key === "J") {
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput("left", "key", false);
    }
    if (key === "l" || key === "L") {
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput("right", "key", false);
    }
    if (key === "i" || key === "I") {
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput("hop", "key", false);
    }
  }

  // ===========================================================================
  // 22. BUTTON BINDINGS
  // ===========================================================================
  function bindButton(id, handler) {
    const el = $(id);
    if (!el) return;
    el.addEventListener("click", (e) => {
      AudioFX.play("click");
      handler(e);
    });
  }

  function bindEvents() {
    // Canvas pointer events
    canvas.addEventListener("mousedown", handlePointerDown);
    canvas.addEventListener("mousemove", handlePointerMove);
    canvas.addEventListener("mouseup", handlePointerUp);
    canvas.addEventListener("mouseleave", () => { gameState.ui.hoverTarget = null; });

    // Window events
    globalScope.addEventListener("keydown", handleKeyDown);
    globalScope.addEventListener("keyup", handleKeyUp);
    globalScope.addEventListener("resize", resizeCanvas);
    globalScope.addEventListener("blur", clearAllActiveInputs);

    // Menu buttons
    bindButton("menu-btn-play", () => {
      const idx = getContinueLevelIndex();
      startLevel(idx);
    });
    bindButton("menu-btn-levels", () => navigateTo(SCREENS.LEVEL_SELECT));
    bindButton("menu-btn-instructions", () => navigateTo(SCREENS.INSTRUCTIONS));
    bindButton("menu-btn-settings", () => navigateTo(SCREENS.SETTINGS));
    bindButton("menu-btn-exit", () => navigateTo(SCREENS.EXIT));

    // HUD
    bindButton("btn-pause", togglePause);
    bindButton("btn-reset", resetCurrentLevel);
    bindButton("btn-hud", () => { gameState.ui.showTelemetry = !gameState.ui.showTelemetry; syncDomHud(); });
    bindButton("btn-menu", () => navigateTo(SCREENS.PAUSED));

    // Level pills
    levelPills.forEach((pill, idx) => {
      pill.addEventListener("click", () => {
        if (!isLevelUnlocked(idx)) { AudioFX.play("locked"); showToast("Level locked", "warning"); return; }
        startLevel(idx);
      });
    });

    // Tower dock
    bindButton("btn-prev-tower", () => {
      const lvl = gameState.activeLevel;
      if (lvl && lvl.towers.length > 0) {
        gameState.selectedTowerIndex = (gameState.selectedTowerIndex - 1 + lvl.towers.length) % lvl.towers.length;
        syncCalibrationDock();
      }
    });
    bindButton("btn-next-tower", () => {
      const lvl = gameState.activeLevel;
      if (lvl && lvl.towers.length > 0) {
        gameState.selectedTowerIndex = (gameState.selectedTowerIndex + 1) % lvl.towers.length;
        syncCalibrationDock();
      }
    });
    bindButton("btn-sheave-up", () => {
      const lvl = gameState.activeLevel;
      const t = lvl && lvl.towers[gameState.selectedTowerIndex];
      if (t) { t.offsetY = clamp(t.offsetY + 4, t.minOffsetY, t.maxOffsetY); syncCalibrationDock(); }
    });
    bindButton("btn-sheave-down", () => {
      const lvl = gameState.activeLevel;
      const t = lvl && lvl.towers[gameState.selectedTowerIndex];
      if (t) { t.offsetY = clamp(t.offsetY - 4, t.minOffsetY, t.maxOffsetY); syncCalibrationDock(); }
    });
    bindButton("btn-dispatch-tram", dispatchTram);

    // Marble dock
    bindButton("btn-marble-left", () => {
      if (globalScope.RollingMarble) {
        globalScope.RollingMarble.setInput("left", "btn", true);
        setTimeout(() => globalScope.RollingMarble.setInput("left", "btn", false), 150);
      }
    });
    bindButton("btn-marble-right", () => {
      if (globalScope.RollingMarble) {
        globalScope.RollingMarble.setInput("right", "btn", true);
        setTimeout(() => globalScope.RollingMarble.setInput("right", "btn", false), 150);
      }
    });
    bindButton("btn-marble-jump", () => {
      if (globalScope.RollingMarble) globalScope.RollingMarble.hopOnce();
    });
    bindButton("btn-marble-reset", resetMarble);
    bindButton("btn-marble-mode", () => {
      if (globalScope.RollingMarble) {
        globalScope.RollingMarble.setDriveMode(!globalScope.RollingMarble.isDriveMode());
        syncMarbleDock();
      }
    });
    bindButton("btn-marble-release", releaseMarble);

    // Bridge dock
    bindButton("btn-bridge-prev", () => {
      if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.selectBridge(-1);
      syncBridgeDock();
    });
    bindButton("btn-bridge-next", () => {
      if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.selectBridge(1);
      syncBridgeDock();
    });
    bindButton("btn-bridge-up", () => {
      if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.raiseDeck();
    });
    bindButton("btn-bridge-down", () => {
      if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.lowerDeck();
    });
    bindButton("btn-bridge-narrower", () => {
      if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.narrowSpan();
    });
    bindButton("btn-bridge-wider", () => {
      if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.widenSpan();
    });
    bindButton("btn-bridge-stiffer", () => {
      if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.stiffen();
    });
    bindButton("btn-bridge-loosen", () => {
      if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.loosen();
    });
    bindButton("btn-node-commit", () => commitBridgeCalibration(null));
    bindButton("btn-node-clear", () => {
      if (globalScope.AdjustableBridge) {
        const b = globalScope.AdjustableBridge.getSelected();
        if (b) globalScope.AdjustableBridge.clearCalibration(b.id);
      }
    });

    // Switches dock
    bindButton("btn-switch-prev", () => {
      if (globalScope.InteractiveSwitches) globalScope.InteractiveSwitches.cycleSwitch();
      syncSwitchesDock();
    });
    bindButton("btn-switch-next", () => {
      if (globalScope.InteractiveSwitches) globalScope.InteractiveSwitches.cycleSwitch();
      syncSwitchesDock();
    });
    bindButton("btn-switch-toggle", () => {
      if (globalScope.InteractiveSwitches) globalScope.InteractiveSwitches.toggleSelected();
      syncSwitchesDock();
    });
    switchPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        const idx = Number(pill.dataset.switchIndex);
        if (globalScope.InteractiveSwitches) globalScope.InteractiveSwitches.toggleSwitch(idx);
        syncSwitchesDock();
      });
    });

    // Micrometer channel 1
    bindButton("btn-micrometer-coarse-down", () => { if (globalScope.Micrometer) globalScope.Micrometer.nudge(0, -50); });
    bindButton("btn-micrometer-fine-down", () => { if (globalScope.Micrometer) globalScope.Micrometer.nudge(0, -5); });
    bindButton("btn-micrometer-fine-up", () => { if (globalScope.Micrometer) globalScope.Micrometer.nudge(0, 5); });
    bindButton("btn-micrometer-coarse-up", () => { if (globalScope.Micrometer) globalScope.Micrometer.nudge(0, 50); });

    // Micrometer channel 2
    bindButton("btn-micrometer2-coarse-down", () => { if (globalScope.Micrometer2) globalScope.Micrometer2.nudge(1, -50); });
    bindButton("btn-micrometer2-fine-down", () => { if (globalScope.Micrometer2) globalScope.Micrometer2.nudge(1, -5); });
    bindButton("btn-micrometer2-fine-up", () => { if (globalScope.Micrometer2) globalScope.Micrometer2.nudge(1, 5); });
    bindButton("btn-micrometer2-coarse-up", () => { if (globalScope.Micrometer2) globalScope.Micrometer2.nudge(1, 50); });

    // Tutorial
    bindButton("tutorial-btn-prev", () => {
      gameState.ui.tutorialStepIndex = Math.max(0, gameState.ui.tutorialStepIndex - 1);
      syncTutorialUi();
    });
    bindButton("tutorial-btn-next", () => {
      const lvl = gameState.activeLevel;
      const max = lvl && Array.isArray(lvl.tutorial) ? lvl.tutorial.length - 1 : 0;
      gameState.ui.tutorialStepIndex = Math.min(max, gameState.ui.tutorialStepIndex + 1);
      syncTutorialUi();
    });
    bindButton("tutorial-btn-close", () => {
      gameState.ui.tutorialDismissed = true;
      syncTutorialUi();
    });

    // Level select back
    bindButton("levels-btn-back", () => navigateTo(SCREENS.MAIN_MENU));
    bindButton("instructions-btn-back", () => navigateTo(gameState.returnScreen || SCREENS.MAIN_MENU));
    bindButton("instructions-btn-play", () => startLevel(getContinueLevelIndex()));
    bindButton("settings-btn-back", () => navigateTo(gameState.returnScreen || SCREENS.MAIN_MENU));

    // Settings
    if (settingSfx) settingSfx.addEventListener("change", () => updateSetting("sfxEnabled", settingSfx.checked));
    if (settingVolume) settingVolume.addEventListener("input", () => updateSetting("volume", Number(settingVolume.value) / 100));
    if (settingTelemetry) settingTelemetry.addEventListener("change", () => updateSetting("showTelemetryDefault", settingTelemetry.checked));
    if (settingCrosshair) settingCrosshair.addEventListener("change", () => updateSetting("showCrosshair", settingCrosshair.checked));
    if (settingColliders) settingColliders.addEventListener("change", () => updateSetting("showColliders", settingColliders.checked));
    if (settingReducedMotion) settingReducedMotion.addEventListener("change", () => updateSetting("reducedMotion", settingReducedMotion.checked));
    bindButton("setting-reset-progress", resetProgress);

    // Pause menu
    bindButton("pause-btn-resume", () => navigateTo(SCREENS.PLAYING));
    bindButton("pause-btn-restart", resetCurrentLevel);
    bindButton("pause-btn-levels", () => navigateTo(SCREENS.LEVEL_SELECT));
    bindButton("pause-btn-instructions", () => navigateTo(SCREENS.INSTRUCTIONS));
    bindButton("pause-btn-settings", () => navigateTo(SCREENS.SETTINGS));
    bindButton("pause-btn-main-menu", () => navigateTo(SCREENS.MAIN_MENU));

    // Level complete
    bindButton("complete-btn-next", () => {
      const next = gameState.lastCompletionStats && gameState.lastCompletionStats.unlockedNextLevel;
      const idx = next ? LEVEL_CATALOG.indexOf(next) : -1;
      if (idx >= 0) startLevel(idx); else navigateTo(SCREENS.LEVEL_SELECT);
    });
    bindButton("complete-btn-replay", resetCurrentLevel);
    bindButton("complete-btn-levels", () => navigateTo(SCREENS.LEVEL_SELECT));
    bindButton("complete-btn-main-menu", () => navigateTo(SCREENS.MAIN_MENU));

    // Level failed
    bindButton("failed-btn-retry", resetCurrentLevel);
    bindButton("failed-btn-levels", () => navigateTo(SCREENS.LEVEL_SELECT));
    bindButton("failed-btn-main-menu", () => navigateTo(SCREENS.MAIN_MENU));

    // Exit
    bindButton("exit-btn-return", () => navigateTo(SCREENS.MAIN_MENU));
    bindButton("exit-btn-close-tab", () => { globalScope.close(); });
  }

  // ===========================================================================
  // 23. UPDATE LOOP
  // ===========================================================================
  function update(dt) {
    if (gameState.screen !== SCREENS.PLAYING || gameState.isPaused) return;

    gameState.time.elapsed += dt;
    gameState.levelTimerSeconds += dt;
    if (gameState.timeRemainingSeconds != null) {
      gameState.timeRemainingSeconds = Math.max(0, gameState.timeRemainingSeconds - dt);
      if (gameState.timeRemainingSeconds <= 0) {
        failCurrentLevel("Time Expired", "The sector time limit was reached.");
        return;
      }
    }

    // Wind
    if (globalScope.WindSystem && globalScope.WindSystem.update) {
      globalScope.WindSystem.update(dt);
    }

    // Bridges
    if (globalScope.AdjustableBridge) {
      globalScope.AdjustableBridge.update(dt, {
        damperActive: globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn
          ? globalScope.InteractiveSwitches.isDamperOn() : false,
        dragActive: Boolean(gameState.input.drag.active),
        holdUp: gameState.input.keys["="] || gameState.input.keys["ArrowUp"] || gameState.input.keys["w"],
        holdDown: gameState.input.keys["-"] || gameState.input.keys["ArrowDown"] || gameState.input.keys["s"]
      });
    }

    // Mirrors
    if (globalScope.MirrorSystem && globalScope.MirrorSystem.update) {
      globalScope.MirrorSystem.update(dt);
    }

    // Micrometers
    if (globalScope.Micrometer && globalScope.Micrometer.update) {
      globalScope.Micrometer.update(dt, {
        coarseUp: gameState.input.keys["Shift"] && gameState.input.keys["d"],
        coarseDown: gameState.input.keys["Shift"] && gameState.input.keys["a"],
        fineUp: gameState.input.keys["Shift"] && gameState.input.keys["w"],
        fineDown: gameState.input.keys["Shift"] && gameState.input.keys["s"]
      });
    }
    if (globalScope.Micrometer2 && globalScope.Micrometer2.update) {
      globalScope.Micrometer2.update(dt, {
        coarseUp: gameState.input.keys["Shift"] && gameState.input.keys["l"],
        coarseDown: gameState.input.keys["Shift"] && gameState.input.keys["j"],
        fineUp: gameState.input.keys["Shift"] && gameState.input.keys["i"],
        fineDown: gameState.input.keys["Shift"] && gameState.input.keys["k"]
      });
    }

    // Marble
    if (globalScope.RollingMarble) {
      globalScope.RollingMarble.update(dt);
    }

    // Check goal reached (marble.js fires onGoal → completeCurrentLevel)
    if (gameState.marbleReleased && !gameState.destinationReached) {
      const level = gameState.activeLevel;
      if (level && level.destination) {
        const marble = globalScope.RollingMarble.getSnapshot();
        if (marble && Math.abs(marble.x - level.destination.x) <= 40 &&
            Math.abs(marble.y - level.destination.y) <= 80) {
          gameState.destinationReached = true;
          gameState.destinationCompleteTimer = 0;
          completeCurrentLevel();
        }
      }
    }

    syncGameplayCalibrationUi();
  }

  // ===========================================================================
  // 24. RENDER
  // ===========================================================================
  function render() {
    if (!ctx || !canvas) return;
    const sx = gameState.viewport.scaleX || 1;
    const sy = gameState.viewport.scaleY || 1;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.clearRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

    // Background
    const level = gameState.activeLevel;
    if (level) {
      const env = level.environment || {};
      const sky = ctx.createLinearGradient(0, 0, 0, CONFIG.LOGICAL_HEIGHT);
      sky.addColorStop(0, env.skyTop || "#143052");
      sky.addColorStop(0.5, env.skyMid || "#3c72a3");
      sky.addColorStop(1, env.skyBottom || "#cde3f0");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

      // Sun
      if (env.sunX != null && env.sunY != null) {
        const g = ctx.createRadialGradient(env.sunX, env.sunY, 10, env.sunX, env.sunY, env.sunRadius || 150);
        g.addColorStop(0, env.sunColor || "rgba(255,236,188,0.94)");
        g.addColorStop(1, "rgba(255,236,188,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(env.sunX, env.sunY, env.sunRadius || 150, 0, Math.PI * 2);
        ctx.fill();
      }

      // Terrain
      const pts = level.terrainPoints;
      if (pts && pts.length > 0) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, CONFIG.LOGICAL_HEIGHT);
        pts.forEach((p) => ctx.lineTo(p.x, p.y));
        ctx.lineTo(pts[pts.length - 1].x, CONFIG.LOGICAL_HEIGHT);
        ctx.closePath();
        const tg = ctx.createLinearGradient(0, 300, 0, CONFIG.LOGICAL_HEIGHT);
        tg.addColorStop(0, env.terrainTopColor || "#4b6173");
        tg.addColorStop(1, env.terrainBottomColor || "#1c2834");
        ctx.fillStyle = tg;
        ctx.fill();
        ctx.strokeStyle = env.terrainRimColor || "rgba(232,244,252,0.55)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Stations
      if (level.stations) {
        [level.stations.base, level.stations.summit].forEach((st, idx) => {
          const x = st.x - st.width * 0.5;
          const y = st.groundY - st.height;
          ctx.fillStyle = idx === 0 ? "#1d4ed8" : "#059669";
          ctx.fillRect(x, y, st.width, st.height);
          ctx.fillStyle = "#e2e8f0";
          ctx.font = "700 10px 'Segoe UI', sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(idx === 0 ? "BASE" : "SUMMIT", st.x, y - 8);
        });
      }

      // Platforms
      (level.platforms || []).forEach((p) => {
        ctx.fillStyle = "#475569";
        ctx.fillRect(p.currentX - p.width * 0.5, p.currentY, p.width, p.height || 8);
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        ctx.strokeRect(p.currentX - p.width * 0.5, p.currentY, p.width, p.height || 8);
      });

      // Checkpoints
      if (Array.isArray(level.checkpoints)) {
        level.checkpoints.forEach((cp) => {
          const reached = gameState.marbleReleased &&
            globalScope.RollingMarble &&
            globalScope.RollingMarble.getCheckpointsReached &&
            globalScope.RollingMarble.getCheckpointsReached().includes(cp.id);
          ctx.strokeStyle = reached ? "#10b981" : "#38bdf8";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cp.x, cp.y, 24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = reached ? "rgba(16,185,129,0.15)" : "rgba(56,189,248,0.12)";
          ctx.fill();
          ctx.fillStyle = reached ? "#10b981" : "#bae6fd";
          ctx.font = "700 9px 'Consolas', monospace";
          ctx.textAlign = "center";
          ctx.fillText(cp.id, cp.x, cp.y - 30);
        });
      }

      // Towers
      (level.towers || []).forEach((tower, i) => {
        const x = tower.x;
        const top = tower.baseTopY + tower.offsetY;
        ctx.fillStyle = i === gameState.selectedTowerIndex ? "#38bdf8" : "#64748b";
        ctx.fillRect(x - 10, top, 20, tower.groundY - top);
        ctx.fillStyle = "#475569";
        ctx.fillRect(x - 22, top - 6, 44, 6);
        if (tower.passableBase) {
          ctx.fillStyle = "rgba(15,30,48,0.6)";
          ctx.fillRect(x - 14, tower.groundY - (tower.archClearance || 48), 28, tower.archClearance || 48);
        }
      });

      // Hazards
      (level.hazards || []).forEach((hz) => {
        ctx.fillStyle = "rgba(239,68,68,0.18)";
        ctx.fillRect(hz.x1, hz.killY - 40, hz.x2 - hz.x1, 40);
        ctx.fillStyle = "#ef4444";
        ctx.font = "600 9px 'Consolas', monospace";
        ctx.textAlign = "center";
        ctx.fillText(hz.label || "HAZARD", (hz.x1 + hz.x2) * 0.5, hz.killY - 46);
      });

      // Destination
      if (level.destination) {
        const d = level.destination;
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius || 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(245,158,11,0.15)";
        ctx.fill();
      }

      // Bridges
      if (globalScope.AdjustableBridge) {
        globalScope.AdjustableBridge.render(ctx, true, {
          hoverTarget: gameState.ui.hoverTarget,
          activeDrag: gameState.input.drag.active ? gameState.input.drag : null,
          damperOn: globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn
            ? globalScope.InteractiveSwitches.isDamperOn() : false,
          laserGuideOn: globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isLaserGuideOn
            ? globalScope.InteractiveSwitches.isLaserGuideOn() : false,
          elapsed: gameState.time.elapsed
        });
      }

      // Mirrors
      if (globalScope.MirrorSystem && globalScope.MirrorSystem.render) {
        globalScope.MirrorSystem.render(ctx, true, {
          hoverTarget: gameState.ui.hoverTarget,
          elapsed: gameState.time.elapsed
        });
      }

      // Switches
      renderSwitches(ctx, level);

      // Marble
      if (globalScope.RollingMarble && globalScope.RollingMarble.render) {
        globalScope.RollingMarble.render(ctx);
      }
    }
  }

  function renderSwitches(ctx, level) {
    const list = globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.getSwitches
      ? globalScope.InteractiveSwitches.getSwitches() : [];
    list.forEach((sw, i) => {
      const sx = sw.preferredX != null ? sw.preferredX : (200 + i * 180);
      const sy = 540;
      ctx.save();
      ctx.fillStyle = sw.isOn ? (sw.onColor || "#38bdf8") : (sw.offColor || "#64748b");
      ctx.strokeStyle = "#0f1e30";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 9px 'Consolas', monospace";
      ctx.textAlign = "center";
      ctx.fillText(sw.code || sw.id || `SW${i + 1}`, sx, sy - 26);
      ctx.restore();
    });
  }

  // ===========================================================================
  // 25. GAME LOOP
  // ===========================================================================
  let lastTimestamp = 0;
  function loop(timestamp) {
    gameState.rafId = globalScope.requestAnimationFrame(loop);
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min(CONFIG.MAX_DELTA_SECONDS, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;
    gameState.time.delta = dt;

    if (gameState.screen === SCREENS.PLAYING && !gameState.isPaused) {
      update(dt);
    }
    render();
  }

  // ===========================================================================
  // 26. SUBSYSTEM ATTACH + BOOTSTRAP
  // ===========================================================================
  function buildHost() {
    return {
      getLevel: () => gameState.activeLevel,
      getSelectedBridge: () => globalScope.AdjustableBridge
        ? globalScope.AdjustableBridge.getSelected() : null,
      getSelectedBridgeIndex: () => globalScope.AdjustableBridge
        ? globalScope.AdjustableBridge.getSelectedIndex() : 0,
      getBridge: (index) => {
        if (!globalScope.AdjustableBridge) return null;
        if (index == null) return globalScope.AdjustableBridge.getSelected();
        return globalScope.AdjustableBridge.getBridges()[index] || null;
      },
      nudgeBridgeMicrons: (microns, index) => {
        if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.nudgeDeckMicrons(microns, index);
      },
      reportCalibration: (bridgeId, reading) => {
        if (globalScope.AdjustableBridge) globalScope.AdjustableBridge.reportCalibrationReading(bridgeId, reading);
      },
      onInteract: () => {},
      getTerrainYAt: (x) => {
        const lvl = gameState.activeLevel;
        if (!lvl) return 560;
        return getTerrainYAt(lvl.terrainPoints, x);
      },
      getBridgeYAt: (bridge, x) => getBridgeYAt(bridge, x, bridge ? bridge.swayY : 0),
      getCatchNetYAt: (x) => {
        if (!globalScope.InteractiveSwitches || !globalScope.InteractiveSwitches.isCatchNetOn) return null;
        if (!globalScope.InteractiveSwitches.isCatchNetOn()) return null;
        const lvl = gameState.activeLevel;
        if (!lvl) return null;
        const span = lvl.terrainPoints.length > 0
          ? [lvl.terrainPoints[0].x, lvl.terrainPoints[lvl.terrainPoints.length - 1].x]
          : [0, 1280];
        return null;
      },
      getActiveBarrier: () => {
        if (globalScope.MirrorSystem && globalScope.MirrorSystem.getActiveBarrier) {
          return globalScope.MirrorSystem.getActiveBarrier();
        }
        return null;
      },
      getWindForce: () => {
        if (globalScope.WindSystem && globalScope.WindSystem.getWindForce) {
          return globalScope.WindSystem.getWindForce();
        }
        return { enabled: false, accelX: 0, isSafeWindow: true };
      },
      getWindForceAt: (x) => {
        if (globalScope.WindSystem && globalScope.WindSystem.getWindForceAt) {
          return globalScope.WindSystem.getWindForceAt(x);
        }
        return 0;
      },
      getWindMotion: (bridge, idx) => {
        if (globalScope.WindSystem && globalScope.WindSystem.getWindMotion) {
          return globalScope.WindSystem.getWindMotion(bridge, idx);
        }
        return { swayX: 0, swayY: 0, windLoadMm: 0 };
      },
      onLand: () => {},
      onFall: (reason, detail) => loseLife(reason, detail),
      onHop: () => AudioFX.play("marbleHop"),
      onCatchNetBounce: () => AudioFX.play("catchBounce"),
      onRespawn: () => {},
      onCheckpoint: (id, label) => { showToast(`Checkpoint: ${label || id}`, "success"); },
      onGoal: () => {
        gameState.destinationReached = true;
        completeCurrentLevel();
      }
    };
  }

  function attachSubsystems() {
    const host = buildHost();
    if (globalScope.WindSystem && globalScope.WindSystem.attach) globalScope.WindSystem.attach(host);
    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.attach) globalScope.AdjustableBridge.attach(host);
    if (globalScope.MirrorSystem && globalScope.MirrorSystem.attach) globalScope.MirrorSystem.attach(host);
    if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.attach) {
      if (globalScope.InteractiveSwitches._level !== undefined) {
        globalScope.InteractiveSwitches._level = gameState.activeLevel;
      }
      globalScope.InteractiveSwitches.attach(host);
    }
    if (globalScope.Micrometer && globalScope.Micrometer.attach) globalScope.Micrometer.attach(host);
    if (globalScope.Micrometer2 && globalScope.Micrometer2.attach) globalScope.Micrometer2.attach(host);
    if (globalScope.RollingMarble && globalScope.RollingMarble.attach) globalScope.RollingMarble.attach(host);
  }

  function bootstrap() {
    resizeCanvas();
    attachSubsystems();
    bindEvents();
    if (globalScope.Micrometer && globalScope.Micrometer.bindCanvas && micrometerCanvas) {
      globalScope.Micrometer.bindCanvas(micrometerCanvas);
    }
    if (globalScope.Micrometer2 && globalScope.Micrometer2.bindCanvas && micrometerCanvas2) {
      globalScope.Micrometer2.bindCanvas(micrometerCanvas2);
      micrometer2Bound = true;
    }
    navigateTo(SCREENS.MAIN_MENU);
    globalScope.requestAnimationFrame(loop);
  }

  // Expose for debugging
  globalScope.Game = {
    getActiveLevel: () => gameState.activeLevel,
    getState: () => gameState,
    startLevel, resetCurrentLevel, releaseMarble, commitBridgeCalibration,
    dispatchTram, completeCurrentLevel, failCurrentLevel
  };

  // Boot
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(window);