/**
 * script.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phases 1–7 Core Engine.
 * Phase 7: bridge calibration logic (micrometer → target width + alignment).
 */

(function initializeGame(globalScope) {
  "use strict";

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

  // --- DOM refs -----------------------------------------------------------
  const gameContainer = document.getElementById("game-container");
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const hudOverlay = document.getElementById("hud-overlay");
  const hudLevelCaption = document.getElementById("hud-level-caption");
  const btnPause = document.getElementById("btn-pause");
  const btnReset = document.getElementById("btn-reset");
  const btnHud = document.getElementById("btn-hud");
  const btnMenu = document.getElementById("btn-menu");
  const levelPills = Array.from(document.querySelectorAll(".level-pill"));

  const calibrationDock = document.getElementById("calibration-dock");
  const bottomGameplayBar = document.getElementById("bottom-gameplay-bar");
  const dockTowerBadge = document.getElementById("dock-tower-badge");
  const dockTowerOffset = document.getElementById("dock-tower-offset");
  const dockAlignmentSummary = document.getElementById("dock-alignment-summary");
  const btnPrevTower = document.getElementById("btn-prev-tower");
  const btnNextTower = document.getElementById("btn-next-tower");
  const btnSheaveUp = document.getElementById("btn-sheave-up");
  const btnSheaveDown = document.getElementById("btn-sheave-down");
  const btnDispatchTram = document.getElementById("btn-dispatch-tram");

  const marbleDock = document.getElementById("marble-dock");
  const dockMarbleBadge = document.getElementById("dock-marble-badge");
  const dockMarbleSpeed = document.getElementById("dock-marble-speed");
  const dockMarbleSurface = document.getElementById("dock-marble-surface");
  const btnMarbleLeft = document.getElementById("btn-marble-left");
  const btnMarbleRight = document.getElementById("btn-marble-right");
  const btnMarbleJump = document.getElementById("btn-marble-jump");
  const btnMarbleReset = document.getElementById("btn-marble-reset");
  const btnMarbleMode = document.getElementById("btn-marble-mode");
  // Phase 7: marble release button
  const btnMarbleRelease = document.getElementById("btn-marble-release");

  const bridgeDock = document.getElementById("bridge-dock");
  const dockBridgeBadge = document.getElementById("dock-bridge-badge");
  const dockBridgeOffset = document.getElementById("dock-bridge-offset");
  const dockBridgeStability = document.getElementById("dock-bridge-stability");
  const dockBridgeState = document.getElementById("dock-bridge-state");
  const dockBridgeHint = document.getElementById("dock-bridge-hint");
  const btnBridgePrev = document.getElementById("btn-bridge-prev");
  const btnBridgeNext = document.getElementById("btn-bridge-next");
  const btnBridgeUp = document.getElementById("btn-bridge-up");
  const btnBridgeDown = document.getElementById("btn-bridge-down");
  const btnBridgeNarrower = document.getElementById("btn-bridge-narrower");
  const btnBridgeWider = document.getElementById("btn-bridge-wider");
  const btnBridgeStiffer = document.getElementById("btn-bridge-stiffer");
  const btnBridgeLoosen = document.getElementById("btn-bridge-loosen");

  // Phase 7 Calibration node HUD (inside bridge dock)
  const dockNodeBadge = document.getElementById("dock-node-badge");
  const dockNodeReading = document.getElementById("dock-node-reading");
  const dockNodeTarget = document.getElementById("dock-node-target");
  const dockNodeStatus = document.getElementById("dock-node-status");
  const dockNodeAccuracy = document.getElementById("dock-node-accuracy");
  const btnNodeCommit = document.getElementById("btn-node-commit");
  const btnNodeClear = document.getElementById("btn-node-clear");

  // Phase 8: Switches dock & quick controls help
  const switchesDock = document.getElementById("switches-dock");
  const dockSwitchBadge = document.getElementById("dock-switch-badge");
  const dockSwitchName = document.getElementById("dock-switch-name");
  const dockSwitchState = document.getElementById("dock-switch-state");
  const btnSwitchPrev = document.getElementById("btn-switch-prev");
  const btnSwitchNext = document.getElementById("btn-switch-next");
  const btnSwitchToggle = document.getElementById("btn-switch-toggle");
  const switchPills = Array.from(document.querySelectorAll(".switch-pill"));
  const btnControlsHelp = document.getElementById("btn-controls-help");
  const btnTutorialToggle = document.getElementById("btn-tutorial-toggle");
  const controlsQuickModal = document.getElementById("controls-quick-modal");
  const btnControlsClose = document.getElementById("btn-controls-close");

  const targetCalibrationHud = document.getElementById("target-calibration-hud");
  const targetMetricWidth = document.getElementById("target-metric-width");
  const targetWidthReadout = document.getElementById("target-width-readout");
  const targetMetricHeight = document.getElementById("target-metric-height");
  const targetHeightReadout = document.getElementById("target-height-readout");
  const targetMetricNode = document.getElementById("target-metric-node");
  const targetNodeReadout = document.getElementById("target-node-readout");
  const targetMetricMirrors = document.getElementById("target-metric-mirrors");
  const targetMirrorsReadout = document.getElementById("target-mirrors-readout");
  const targetMetricWind = document.getElementById("target-metric-wind");
  const targetWindReadout = document.getElementById("target-wind-readout");
  const targetMetricWindow = document.getElementById("target-metric-window");
  const targetWindowReadout = document.getElementById("target-window-readout");
  const targetMetricVitals = document.getElementById("target-metric-vitals");
  const targetVitalsReadout = document.getElementById("target-vitals-readout");
  const targetMetricGoal = document.getElementById("target-metric-goal");
  const targetGoalReadout = document.getElementById("target-goal-readout");

  const tutorialPanel = document.getElementById("tutorial-panel");
  const tutorialBadge = document.getElementById("tutorial-badge");
  const tutorialStepCounter = document.getElementById("tutorial-step-counter");
  const tutorialDots = document.getElementById("tutorial-dots");
  const tutorialTitle = document.getElementById("tutorial-title");
  const tutorialText = document.getElementById("tutorial-text");
  const tutorialStatusChip = document.getElementById("tutorial-status-chip");
  const tutorialBtnPrev = document.getElementById("tutorial-btn-prev");
  const tutorialBtnNext = document.getElementById("tutorial-btn-next");
  const tutorialBtnClose = document.getElementById("tutorial-btn-close");

  const micrometerDock = document.getElementById("micrometer-dock");
  const micrometerCanvas = document.getElementById("micrometer-canvas");
  const dockMicrometerBadge = document.getElementById("dock-micrometer-badge");
  const dockMicrometerReading = document.getElementById("dock-micrometer-reading");
  const dockMicrometerTarget = document.getElementById("dock-micrometer-target");
  const dockMicrometerState = document.getElementById("dock-micrometer-state");
  const dockMicrometerHint = document.getElementById("dock-micrometer-hint");
  const btnMicrometerCoarseDown = document.getElementById("btn-micrometer-coarse-down");
  const btnMicrometerFineDown = document.getElementById("btn-micrometer-fine-down");
  const btnMicrometerFineUp = document.getElementById("btn-micrometer-fine-up");
  const btnMicrometerCoarseUp = document.getElementById("btn-micrometer-coarse-up");

  const micrometerChannel2 = document.getElementById("micrometer-channel-2");
  const micrometerCanvas2 = document.getElementById("micrometer-canvas-2");
  const dockMicrometer2Badge = document.getElementById("dock-micrometer2-badge");
  const dockMicrometer2Reading = document.getElementById("dock-micrometer2-reading");
  const dockMicrometer2Target = document.getElementById("dock-micrometer2-target");
  const dockMicrometer2State = document.getElementById("dock-micrometer2-state");
  const dockMicrometer2Hint = document.getElementById("dock-micrometer2-hint");
  const btnMicrometer2CoarseDown = document.getElementById("btn-micrometer2-coarse-down");
  const btnMicrometer2FineDown = document.getElementById("btn-micrometer2-fine-down");
  const btnMicrometer2FineUp = document.getElementById("btn-micrometer2-fine-up");
  const btnMicrometer2CoarseUp = document.getElementById("btn-micrometer2-coarse-up");

  const screenOverlays = {
    [SCREENS.MAIN_MENU]: document.getElementById("screen-main-menu"),
    [SCREENS.LEVEL_SELECT]: document.getElementById("screen-level-select"),
    [SCREENS.INSTRUCTIONS]: document.getElementById("screen-instructions"),
    [SCREENS.SETTINGS]: document.getElementById("screen-settings"),
    [SCREENS.PAUSED]: document.getElementById("screen-pause-menu"),
    [SCREENS.LEVEL_COMPLETE]: document.getElementById("screen-level-complete"),
    [SCREENS.LEVEL_FAILED]: document.getElementById("screen-level-failed"),
    [SCREENS.EXIT]: document.getElementById("screen-exit")
  };

  const menuProgressPill = document.getElementById("menu-progress-pill");
  const menuNextSectorPill = document.getElementById("menu-next-sector-pill");
  const menuPlaySublabel = document.getElementById("menu-play-sublabel");
  const menuSceneryCaption = document.getElementById("menu-scenery-caption");
  const menuBtnPlay = document.getElementById("menu-btn-play");
  const menuBtnLevels = document.getElementById("menu-btn-levels");
  const menuBtnInstructions = document.getElementById("menu-btn-instructions");
  const menuBtnSettings = document.getElementById("menu-btn-settings");
  const menuBtnExit = document.getElementById("menu-btn-exit");

  const levelCardsGrid = document.getElementById("level-cards-grid");
  const levelsProgressSummary = document.getElementById("levels-progress-summary");
  const levelsBtnBack = document.getElementById("levels-btn-back");
  const instructionsBtnBack = document.getElementById("instructions-btn-back");
  const instructionsBtnPlay = document.getElementById("instructions-btn-play");
  const settingsBtnBack = document.getElementById("settings-btn-back");
  const settingSfx = document.getElementById("setting-sfx");
  const settingVolume = document.getElementById("setting-volume");
  const settingVolumeValue = document.getElementById("setting-volume-value");
  const settingTelemetry = document.getElementById("setting-telemetry");
  const settingCrosshair = document.getElementById("setting-crosshair");
  const settingColliders = document.getElementById("setting-colliders");
  const settingReducedMotion = document.getElementById("setting-reduced-motion");
  const settingResetProgress = document.getElementById("setting-reset-progress");

  const pauseLevelSubtitle = document.getElementById("pause-level-subtitle");
  const pauseCalibrationSummary = document.getElementById("pause-calibration-summary");
  const pauseBridgeSummary = document.getElementById("pause-bridge-summary");
  const pauseMicrometerSummary = document.getElementById("pause-micrometer-summary");
  const pauseBtnResume = document.getElementById("pause-btn-resume");
  const pauseBtnRestart = document.getElementById("pause-btn-restart");
  const pauseBtnLevels = document.getElementById("pause-btn-levels");
  const pauseBtnInstructions = document.getElementById("pause-btn-instructions");
  const pauseBtnSettings = document.getElementById("pause-btn-settings");
  const pauseBtnMainMenu = document.getElementById("pause-btn-main-menu");

  const completeLevelBadge = document.getElementById("complete-level-badge");
  const completeLevelTitle = document.getElementById("complete-level-title");
  const completeUnlockNotice = document.getElementById("complete-unlock-notice");
  const completeAccuracy = document.getElementById("complete-accuracy");
  const completeTime = document.getElementById("complete-time");
  const completeTowers = document.getElementById("complete-towers");
  const completeBridges = document.getElementById("complete-bridges");
  const completeMicrometer = document.getElementById("complete-micrometer");
  const completeExtraBox = document.getElementById("complete-extra-box");
  const completeExtraLabel = document.getElementById("complete-extra-label");
  const completeExtraValue = document.getElementById("complete-extra-value");
  const completeBtnNext = document.getElementById("complete-btn-next");
  const completeBtnReplay = document.getElementById("complete-btn-replay");
  const completeBtnLevels = document.getElementById("complete-btn-levels");
  const completeBtnMainMenu = document.getElementById("complete-btn-main-menu");

  const failedLevelBadge = document.getElementById("failed-level-badge");
  const failedLevelTitle = document.getElementById("failed-level-title");
  const failedLevelReason = document.getElementById("failed-level-reason");
  const failedBridges = document.getElementById("failed-bridges");
  const failedExtraLabel = document.getElementById("failed-extra-label");
  const failedMirrors = document.getElementById("failed-mirrors");
  const failedLives = document.getElementById("failed-lives");
  const failedBtnRetry = document.getElementById("failed-btn-retry");
  const failedBtnLevels = document.getElementById("failed-btn-levels");
  const failedBtnMainMenu = document.getElementById("failed-btn-main-menu");

  const exitBtnReturn = document.getElementById("exit-btn-return");
  const exitBtnCloseTab = document.getElementById("exit-btn-close-tab");
  const exitStatusNote = document.getElementById("exit-status-note");
  const toastBanner = document.getElementById("toast-banner");

  if (!gameContainer || !canvas || !ctx) return;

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

  // --- Audio -------------------------------------------------------------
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
      // Phase 7
      else if (kind === "nodeSafe") { playTone(740, 0.07, "sine", 0.09, 0); playTone(1480, 0.09, "sine", 0.06, 0.05); }
      else if (kind === "nodeUnsafe") { playTone(300, 0.12, "sawtooth", 0.07, 0); }
      // Phase 8
      else if (kind === "switchOn") { playTone(520, 0.04, "triangle", 0.08, 0); playTone(980, 0.06, "sine", 0.08, 0.03); }
      else if (kind === "switchOff") { playTone(640, 0.04, "triangle", 0.07, 0); playTone(380, 0.06, "sine", 0.07, 0.03); }
      else if (kind === "catchBounce") { playTone(340, 0.07, "sine", 0.09, 0); playTone(680, 0.08, "triangle", 0.07, 0.04); }
    }
    return { play };
  })();

  // --- Persistence helpers ----------------------------------------------
  function readStorageJson(key) {
    try { if (!globalScope.localStorage) return null; const raw = globalScope.localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (_e) { return null; }
  }
  function writeStorageJson(key, value) {
    try { if (globalScope.localStorage) globalScope.localStorage.setItem(key, JSON.stringify(value)); } catch (_e) {}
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
    for (let i = 1; i < progress.length; i += 1) progress[i].unlocked = Boolean(progress[i - 1].completed);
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
  function createInitialClouds(count) {
    const presets = [
      { x: 140, y: 112, scale: 1.05, speed: 9.5, alpha: 0.72 },
      { x: 470, y: 84, scale: 0.82, speed: 6.5, alpha: 0.58 },
      { x: 820, y: 138, scale: 1.2, speed: 11.0, alpha: 0.68 },
      { x: 1130, y: 95, scale: 0.9, speed: 7.8, alpha: 0.62 },
      { x: 310, y: 165, scale: 0.74, speed: 8.2, alpha: 0.5 },
      { x: 960, y: 74, scale: 0.96, speed: 10.4, alpha: 0.56 }
    ];
    return presets.slice(0, clamp(count || 4, 1, presets.length)).map((c) => ({ ...c }));
  }
  function createWeatherParticlePool() {
    const pool = new Array(CONFIG.MAX_WEATHER_PARTICLES);
    for (let i = 0; i < CONFIG.MAX_WEATHER_PARTICLES; i += 1) {
      pool[i] = {
        x: (i * 197) % CONFIG.LOGICAL_WIDTH,
        y: (i * 113) % CONFIG.LOGICAL_HEIGHT,
        speedScale: 0.75 + ((i * 31) % 50) / 100,
        size: 1.4 + ((i * 17) % 24) / 10,
        alpha: 0.28 + ((i * 23) % 45) / 100
      };
    }
    return pool;
  }

  // --- Level runtime -----------------------------------------------------
  function createLevelRuntime(levelIndex) {
    const blueprint = LEVEL_CATALOG[levelIndex] || LEVEL_CATALOG[0];
    const terrain = blueprint.terrainPoints.map((pt) => ({ ...pt }));
    const baseTerrainY = getTerrainYAt(terrain, blueprint.stations.base.x);
    const summitTerrainY = getTerrainYAt(terrain, blueprint.stations.summit.x);
    const towers = blueprint.towers.map((tower) => {
      const groundY = getTerrainYAt(terrain, tower.x);
      return {
        id: tower.id, x: tower.x, groundY, baseTopY: groundY - tower.height, height: tower.height,
        sheaveCount: tower.sheaveCount, sheaveRadius: tower.sheaveRadius,
        offsetY: tower.initialOffsetY, initialOffsetY: tower.initialOffsetY,
        targetOffsetY: tower.targetOffsetY, minOffsetY: tower.minOffsetY, maxOffsetY: tower.maxOffsetY, toleranceY: tower.toleranceY,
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
        collider: { id: b.id, kind: "narrow-bridge", x: b.x1, y: minY, width: b.x2 - b.x1, height: Math.max(10, maxY - minY + 10), collidable: b.collidable !== false }
      };
    });
    const platforms = (blueprint.platforms || []).map((p) => {
      const terrainAnchorY = getTerrainYAt(terrain, p.anchorX || p.x);
      return {
        ...p, baseX: p.x, baseY: p.y, currentX: p.x, currentY: p.y, swayY: 0,
        resolvedAnchorY: typeof p.anchorY === "number" ? p.anchorY : terrainAnchorY,
        collider: { id: p.id, kind: "suspended-platform", x: p.x - p.width * 0.5, y: p.y, width: p.width, height: p.height, collidable: p.collidable !== false }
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
    const destination = blueprint.destination
      ? {
          ...blueprint.destination,
          y: getTerrainYAt(terrain, blueprint.destination.x)
        }
      : null;
    const tutorial = Array.isArray(blueprint.tutorial)
      ? blueprint.tutorial.map((step) => ({ ...step }))
      : [];
    const runtimeLevel = {
      id: blueprint.id, code: blueprint.code, name: blueprint.name,
      subtitle: blueprint.subtitle, difficulty: blueprint.difficulty, parTimeSeconds: blueprint.parTimeSeconds,
      maxLives: blueprint.maxLives != null
        ? blueprint.maxLives
        : (blueprint.objectives && blueprint.objectives.maxLives != null ? blueprint.objectives.maxLives : null),
      timeLimitSeconds: blueprint.timeLimitSeconds != null
        ? blueprint.timeLimitSeconds
        : (blueprint.objectives && blueprint.objectives.timeLimitSeconds != null ? blueprint.objectives.timeLimitSeconds : null),
      tutorialBadge: blueprint.tutorialBadge || null,
      environment: { ...blueprint.environment }, terrainPoints: terrain,
      stations: {
        base: { ...blueprint.stations.base, groundY: baseTerrainY, bullwheelX: blueprint.stations.base.x + 18, bullwheelY: baseTerrainY - blueprint.stations.base.height + 10 },
        summit: { ...blueprint.stations.summit, groundY: summitTerrainY, bullwheelX: blueprint.stations.summit.x - 18, bullwheelY: summitTerrainY - blueprint.stations.summit.height + 10 }
      },
      towers, bridges, platforms, hazards, routeHints,
      laserEmitter: blueprint.laserEmitter ? { ...blueprint.laserEmitter } : null,
      opticalReceiver: blueprint.opticalReceiver ? { ...blueprint.opticalReceiver } : null,
      opticalBarrier: blueprint.opticalBarrier ? { ...blueprint.opticalBarrier } : null,
      wind: blueprint.wind ? { ...blueprint.wind } : null,
      mirrors, switches,
      destination, tutorial, sceneryProps,
      cable: { ...blueprint.cable, currentTensionKN: blueprint.cable.baseTensionKN },
      objectives: { ...blueprint.objectives },
      colliders: { terrain: null, stations: [], towers: [], sheaves: [], bridges: [], platforms: [], cables: [], props: [], tram: null, destination: null }
    };
    syncLevelColliders(runtimeLevel, null);
    return runtimeLevel;
  }

  function createInitialGameState() {
    const totalLevels = LEVEL_CATALOG.length;
    const settings = loadSavedSettings();
    const savedProgress = readStorageJson(CONFIG.STORAGE_PROGRESS_KEY);
    const levelProgress = buildLevelProgress(savedProgress);
    const initialLevel = totalLevels > 0 ? createLevelRuntime(0) : null;
    const cloudCount = initialLevel ? initialLevel.environment.cloudCount : 4;
    return {
      phase: "PHASE_11_LEVEL_3_CROSSWIND_CHALLENGE",
      screen: SCREENS.MAIN_MENU, returnScreen: SCREENS.MAIN_MENU, status: "MENU", isPaused: false,
      currentLevelIndex: 0, previewLevelIndex: null, totalLevels,
      architectureValid: totalLevels >= CONFIG.MIN_LEVEL_ARCHITECTURE,
      levelProgress, activeLevel: initialLevel, previewLevel: null,
      levelTimerSeconds: 0,
      lives: initialLevel && initialLevel.maxLives != null ? initialLevel.maxLives : 3,
      maxLives: initialLevel ? initialLevel.maxLives : null,
      timeRemainingSeconds: initialLevel ? initialLevel.timeLimitSeconds : null,
      lastCompletionStats: null,
      lastFailStats: null,
      selectedTowerIndex: 0, wasAllAligned: false,
      // Phase 7 + 9 + 10: marble release, destination & win/lose state
      marbleReleased: false,
      destinationReached: false,
      destinationCompleteTimer: 0,
      celebrationParticles: [],
      tram: {
        spanProgress: 0.42, menuProgress: 0.72, menuDirection: 1,
        isDispatching: false, dispatchProgress: 0,
        swayAngle: 0, worldX: 0, worldY: 0, cableAngle: 0
      },
      time: { elapsed: 0, delta: 0, lastTimestamp: 0, fps: 60, frameCount: 0, fpsTimer: 0, fpsFrames: 0 },
      viewport: { cssWidth: CONFIG.LOGICAL_WIDTH, cssHeight: CONFIG.LOGICAL_HEIGHT, dpr: 1, scaleX: 1, scaleY: 1 },
      input: {
        keys: Object.create(null), lastKeyPressed: "None", dockNudgeDir: 0, deckHoldDelay: 0,
        drag: { active: false, kind: "none", index: -1, towerIndex: -1, startX: 0, startY: 0, startOffsetY: 0, startSpanExtra: 0, moved: false },
        mouse: { x: CONFIG.LOGICAL_WIDTH * 0.5, y: CONFIG.LOGICAL_HEIGHT * 0.5, isInside: false, isDown: false, button: null, lastClick: null, clickPulse: 0 }
      },
      scenery: {
        clouds: createInitialClouds(cloudCount),
        weatherPool: createWeatherParticlePool(),
        activeWeatherCount: initialLevel ? initialLevel.environment.particleCount || 0 : 0,
        wheelAngle: 0
      },
      settings,
      ui: {
        showTelemetry: settings.showTelemetryDefault,
        hoveredTowerIndex: -1,
        hoverTarget: null,
        activeDock: null,
        showControlsQuick: false,
        tutorialVisible: true,
        tutorialDismissed: false,
        tutorialStepIndex: 0,
        tutorialManualOverride: false,
        tutorialHighlight: "",
        resetArmed: false,
        toastTimerId: null
      },
      rafId: null
    };
  }

  const gameState = createInitialGameState();

  // --- Colliders ---------------------------------------------------------
  function syncLevelColliders(level, tramState) {
    if (!level) return;
    const col = level.colliders;
    const pts = level.terrainPoints;
    let minTerrainY = CONFIG.LOGICAL_HEIGHT;
    for (let i = 0; i < pts.length; i += 1) if (pts[i].y < minTerrainY) minTerrainY = pts[i].y;
    col.terrain = { id: "terrain-surface", kind: "terrain-polyline", points: pts, bounds: { x: 0, y: minTerrainY, width: CONFIG.LOGICAL_WIDTH, height: CONFIG.LOGICAL_HEIGHT - minTerrainY } };
    const base = level.stations.base, summit = level.stations.summit;
    col.stations = [
      { id: "station-base", kind: "station", x: base.x - base.width * 0.5 - 8, y: base.groundY - base.height, width: base.width + 16, height: base.height + 6, bullwheel: { x: base.bullwheelX, y: base.bullwheelY, radius: base.bullwheelRadius } },
      { id: "station-summit", kind: "station", x: summit.x - summit.width * 0.5 - 8, y: summit.groundY - summit.height, width: summit.width + 16, height: summit.height + 6, bullwheel: { x: summit.bullwheelX, y: summit.bullwheelY, radius: summit.bullwheelRadius } }
    ];
    col.towers = []; col.sheaves = [];
    level.towers.forEach((tower) => {
      const saddleY = tower.baseTopY + tower.offsetY;
      const beamSpan = (tower.sheaveCount - 1) * (tower.sheaveRadius * 2.15);
      const beamWidth = Math.max(34, beamSpan + 18);
      col.towers.push({ id: `${tower.id}-structure`, towerId: tower.id, kind: "tower-structure", x: tower.x - 24, y: tower.baseTopY, width: 48, height: tower.height + 6 });
      col.sheaves.push({ id: `${tower.id}-saddle`, towerId: tower.id, kind: "sheave-saddle", x: tower.x - beamWidth * 0.5, y: saddleY - tower.sheaveRadius * 2, width: beamWidth, height: tower.sheaveRadius * 2 + 6 });
    });
    col.bridges = (level.bridges || []).map((bridge) => {
      const minY = Math.min(bridge.y1, bridge.y2) + bridge.swayY;
      const maxY = Math.max(bridge.y1, bridge.y2) + (bridge.sag || 0) + bridge.swayY;
      bridge.collider.x = bridge.x1; bridge.collider.y = minY - 4;
      bridge.collider.width = bridge.x2 - bridge.x1;
      bridge.collider.height = Math.max(12, maxY - minY + 12);
      bridge.collider.swayY = bridge.swayY;
      bridge.collider.bridgeRef = bridge;
      return bridge.collider;
    });
    col.platforms = (level.platforms || []).map((plat) => {
      plat.collider.x = plat.currentX - plat.width * 0.5;
      plat.collider.y = plat.currentY;
      plat.collider.width = plat.width;
      plat.collider.height = plat.height;
      return plat.collider;
    });
    col.props = [];
    (level.sceneryProps || []).forEach((prop) => {
      if (!prop.collidable) return;
      if (prop.kind === "boulder") { const r = prop.radius || 12; col.props.push({ id: prop.id, kind: "obstacle-boulder", shape: "circle", x: prop.x - r, y: prop.y - r * 1.3, width: r * 2, height: r * 1.4, cx: prop.x, cy: prop.y - r * 0.55, radius: r }); }
      else if (prop.kind === "beacon") { const h = prop.height || 26; col.props.push({ id: prop.id, kind: "obstacle-beacon", shape: "aabb", x: prop.x - 6, y: prop.y - h, width: 12, height: h }); }
    });
    const anchors = getCableAnchors(level);
    col.cables = buildCableSpans(anchors, level.cable.sagFactor).map((span, idx) => ({ id: `cable-span-${idx}`, kind: "cable-span", spanIndex: idx, p0: span.p0, ctrl: span.ctrl, p2: span.p2 }));
    if (tramState && tramState.worldX > 0) {
      col.tram = { id: "tram-cabin", kind: "tram", x: tramState.worldX - 24, y: tramState.worldY - 6, width: 48, height: 64, cx: tramState.worldX, cy: tramState.worldY + 36, radius: 25 };
    }
    if (level.destination) {
      const d = level.destination;
      col.destination = {
        id: d.id || "GOAL-1", kind: "destination-goal",
        x: d.x1 != null ? d.x1 : d.x - d.radius,
        y: (d.y || 468) - 42,
        width: (d.x1 != null && d.x2 != null) ? (d.x2 - d.x1) : d.radius * 2,
        height: 44
      };
    } else {
      col.destination = null;
    }
  }

  const CollisionSystem = {
    aabbIntersects(a, b) { return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y; },
    pointInAabb(px, py, box) { return px >= box.x && px <= box.x + box.width && py >= box.y && py <= box.y + box.height; },
    getTerrainYAt(x) { const l = gameState.activeLevel; return l ? getTerrainYAt(l.terrainPoints, x) : 600; },
    getTerrainNormalAt(x) { const l = gameState.activeLevel; return l ? getTerrainNormalAt(l.terrainPoints, x) : { nx: 0, ny: -1, slopeAngle: 0 }; },
    getBridgeYAt(bridge, x) { return getBridgeYAt(bridge, x, bridge ? bridge.swayY : 0); },
    getWorldColliders(targetLevel) {
      const level = targetLevel || gameState.activeLevel;
      if (!level) return [];
      const c = level.colliders;
      const list = [...c.stations, ...c.towers, ...c.sheaves, ...c.platforms, ...c.bridges, ...c.props];
      if (c.destination) list.push(c.destination);
      if (c.tram) list.push(c.tram);
      return list;
    }
  };

  // --- Layer cache -------------------------------------------------------
  const LayerCache = (function createLayerCache() {
    let farCanvas = null, farCtx = null, midCanvas = null, midCtx = null, lastKey = "";
    function createBuffer(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function ensureBuffers(w, h) {
      if (!farCanvas) { farCanvas = createBuffer(w, h); farCtx = farCanvas.getContext("2d"); }
      else if (farCanvas.width !== w || farCanvas.height !== h) { farCanvas.width = w; farCanvas.height = h; }
      if (!midCanvas) { midCanvas = createBuffer(w, h); midCtx = midCanvas.getContext("2d"); }
      else if (midCanvas.width !== w || midCanvas.height !== h) { midCanvas.width = w; midCanvas.height = h; }
      return Boolean(farCtx && midCtx);
    }
    function invalidate() { lastKey = ""; }
    function ensureBaked(level) {
      if (!level) return false;
      const w = canvas.width, h = canvas.height;
      const key = `${level.id}:${w}x${h}`;
      if (key === lastKey && farCanvas && midCanvas) return true;
      if (!ensureBuffers(w, h)) return false;
      const sx = gameState.viewport.scaleX || 1, sy = gameState.viewport.scaleY || 1;
      farCtx.setTransform(sx, 0, 0, sy, 0, 0);
      farCtx.clearRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
      paintSkyAndSun(farCtx, level); paintDistantPeaks(farCtx, level); paintMidFarRidge(farCtx, level);
      midCtx.setTransform(sx, 0, 0, sy, 0, 0);
      midCtx.clearRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
      paintMidgroundRidge(midCtx, level); paintAtmosphericMist(midCtx, level);
      paintForegroundTerrain(midCtx, level); paintStaticSceneryProps(midCtx, level);
      lastKey = key; return true;
    }
    return { ensureBaked, invalidate, getFarCanvas: () => farCanvas, getMidGroundCanvas: () => midCanvas };
  })();

  // --- Progression -------------------------------------------------------
  function isLevelUnlocked(i) { const e = gameState.levelProgress[i]; return Boolean(e && e.unlocked); }
  function getContinueLevelIndex() {
    const next = gameState.levelProgress.findIndex((e) => e.unlocked && !e.completed);
    if (next !== -1) return next;
    for (let i = gameState.levelProgress.length - 1; i >= 0; i -= 1) if (gameState.levelProgress[i].unlocked) return i;
    return 0;
  }
  function isTowerAligned(t) { if (!t) return false; return Math.abs(t.offsetY - t.targetOffsetY) <= t.toleranceY; }
  function computeCalibrationMetrics(level) {
    if (!level || !Array.isArray(level.towers) || level.towers.length === 0) return { alignedCount: 0, totalCount: 0, allAligned: false, accuracyPct: 0 };
    let alignedCount = 0, accuracySum = 0;
    level.towers.forEach((tower) => {
      const err = Math.abs(tower.offsetY - tower.targetOffsetY);
      if (err <= tower.toleranceY) alignedCount += 1;
      const scaleRef = Math.max(tower.toleranceY * 3.2, 12);
      accuracySum += clamp(100 - (err / scaleRef) * 55, 0, 100);
    });
    const totalCount = level.towers.length;
    return { alignedCount, totalCount, allAligned: alignedCount === totalCount, accuracyPct: Math.round(accuracySum / totalCount) };
  }
  function computeBridgeMetrics() {
    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.computeMetrics) return globalScope.AdjustableBridge.computeMetrics();
    return { total: 0, safe: 0, warn: 0, unsafe: 0, unknown: 0, allSafe: false, allCalibrated: false, calibratedCount: 0, accuracyPct: 0 };
  }
  function computeMicrometerMetrics() {
    if (!globalScope.Micrometer) return { errorMicrons: 0, readingMM: 0, status: "OK", precisionMicrons: 999 };
    const err = Math.abs(globalScope.Micrometer.getErrorMicrons());
    return { errorMicrons: err, readingMM: globalScope.Micrometer.getReadingMM(), status: globalScope.Micrometer.getStatus(), precisionMicrons: err };
  }
  function showToast(message, variant) {
    if (!toastBanner) return;
    if (gameState.ui.toastTimerId) globalScope.clearTimeout(gameState.ui.toastTimerId);
    toastBanner.textContent = message;
    toastBanner.classList.remove("is-warning", "is-success");
    if (variant === "warning") toastBanner.classList.add("is-warning");
    else if (variant === "success") toastBanner.classList.add("is-success");
    toastBanner.hidden = false;
    gameState.ui.toastTimerId = globalScope.setTimeout(() => { toastBanner.hidden = true; gameState.ui.toastTimerId = null; }, 2600);
  }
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
    updateCanvasCursor(null, false);
  }
  function navigateTo(targetScreen, options = {}) {
    if (!Object.prototype.hasOwnProperty.call(SCREENS, targetScreen)) return;
    const previous = gameState.screen;
    if ((targetScreen === SCREENS.INSTRUCTIONS || targetScreen === SCREENS.SETTINGS) && previous !== SCREENS.INSTRUCTIONS && previous !== SCREENS.SETTINGS) {
      gameState.returnScreen = previous === SCREENS.PAUSED ? SCREENS.PAUSED : SCREENS.MAIN_MENU;
    }
    gameState.screen = targetScreen;
    gameState.previewLevelIndex = null; gameState.previewLevel = null;
    if (targetScreen !== SCREENS.PLAYING) gameState.ui.showControlsQuick = false;
    clearAllActiveInputs();
    if (targetScreen !== SCREENS.SETTINGS) disarmResetProgressButton();
    if (targetScreen === SCREENS.EXIT && exitStatusNote) exitStatusNote.hidden = true;
    if (targetScreen === SCREENS.PLAYING) { gameState.isPaused = false; gameState.status = "ACTIVE"; }
    else if (targetScreen === SCREENS.PAUSED) { gameState.isPaused = true; gameState.status = "PAUSED"; }
    else { gameState.isPaused = false; gameState.status = "MENU"; }
    if (options.playSound) AudioFX.play(options.playSound);
    syncScreenUi(); syncDomHud(); syncGameplayCalibrationUi(); syncSwitchesDock(); syncControlsQuickModal();
  }
  function syncSceneryForLevel(level) {
    if (!level) return;
    const env = level.environment || {};
    gameState.scenery.clouds = createInitialClouds(env.cloudCount || 4);
    gameState.scenery.activeWeatherCount = clamp(env.particleCount || 0, 0, CONFIG.MAX_WEATHER_PARTICLES);
    LayerCache.invalidate();
  }
  function loadLevel(levelIndex, options = {}) {
    if (levelIndex < 0 || levelIndex >= LEVEL_CATALOG.length) return false;
    if (!options.bypassLock && !isLevelUnlocked(levelIndex)) {
      const prevCode = LEVEL_CATALOG[levelIndex - 1] ? LEVEL_CATALOG[levelIndex - 1].code : "previous level";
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
    gameState.maxLives = gameState.activeLevel.maxLives != null ? gameState.activeLevel.maxLives : null;
    gameState.lives = gameState.maxLives != null ? gameState.maxLives : 3;
    gameState.timeRemainingSeconds = gameState.activeLevel.timeLimitSeconds != null ? gameState.activeLevel.timeLimitSeconds : null;
    gameState.lastFailStats = null;
    gameState.marbleReleased = false;
    gameState.destinationReached = false;
    gameState.destinationCompleteTimer = 0;
    gameState.celebrationParticles = [];
    gameState.ui.tutorialStepIndex = 0;
    gameState.ui.tutorialDismissed = false;
    gameState.ui.tutorialManualOverride = false;
    gameState.ui.tutorialVisible = Array.isArray(gameState.activeLevel.tutorial) && gameState.activeLevel.tutorial.length > 0;
    gameState.tram.spanProgress = 0.28;
    gameState.tram.isDispatching = false;
    gameState.tram.dispatchProgress = 0;
    gameState.tram.swayAngle = 0;
    syncSceneryForLevel(gameState.activeLevel);
    if (options.countAttempt && gameState.levelProgress[levelIndex]) {
      gameState.levelProgress[levelIndex].attempts += 1;
      saveProgress();
    }
    clearAllActiveInputs();
    if (globalScope.WindSystem && globalScope.WindSystem.rebuild) globalScope.WindSystem.rebuild();
    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.rebuild) globalScope.AdjustableBridge.rebuild();
    if (globalScope.MirrorSystem && globalScope.MirrorSystem.rebuild) globalScope.MirrorSystem.rebuild();
    if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.rebuild) globalScope.InteractiveSwitches.rebuild();
    const hasDualMic = Boolean(gameState.activeLevel && Array.isArray(gameState.activeLevel.bridges) && gameState.activeLevel.bridges.length >= 2);
    if (globalScope.Micrometer && globalScope.Micrometer.setBridgeIndex) {
      globalScope.Micrometer.setBridgeIndex(hasDualMic ? 0 : null);
    }
    if (globalScope.Micrometer2 && globalScope.Micrometer2.setBridgeIndex) {
      globalScope.Micrometer2.setBridgeIndex(1);
    }
    if (globalScope.RollingMarble && globalScope.RollingMarble.reset) globalScope.RollingMarble.reset();
    syncScreenUi(); syncDomHud(); syncGameplayCalibrationUi(); syncSwitchesDock();
    return true;
  }
  function startLevel(i) { if (!loadLevel(i, { countAttempt: true })) return false; navigateTo(SCREENS.PLAYING); return true; }
  function resetCurrentLevel() {
    loadLevel(gameState.currentLevelIndex, { bypassLock: true });
    if (
      gameState.screen === SCREENS.PAUSED ||
      gameState.screen === SCREENS.LEVEL_COMPLETE ||
      gameState.screen === SCREENS.LEVEL_FAILED
    ) {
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
  function toggleTelemetry() { gameState.ui.showTelemetry = !gameState.ui.showTelemetry; syncDomHud(); }

  // --- Phase 7 + 9: Marble release gating & node commit -----------------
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
    if (gameState.screen !== SCREENS.PLAYING || gameState.tram.isDispatching) return;
    if (!canReleaseMarble()) {
      AudioFX.play("locked");
      if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.triggerGateDenied) {
        globalScope.InteractiveSwitches.triggerGateDenied();
      }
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
    const multiBridge = gameState.activeLevel && Array.isArray(gameState.activeLevel.bridges) && gameState.activeLevel.bridges.length > 1;
    const windState = globalScope.WindSystem && globalScope.WindSystem.isActive && globalScope.WindSystem.isActive()
      ? globalScope.WindSystem.getState()
      : null;
    if (windState && !windState.isSafeWindow) {
      showToast(`⚠ Launched during ${windState.phaseLabel}! Watch the Wind Chasm!`, "warning");
    } else if (windState && windState.isSafeWindow) {
      showToast(`Launched in Safe Wind Window (${windState.windowRemaining.toFixed(1)}s)! Hop [I] at Chasm!`, "success");
    } else {
      showToast(multiBridge ? "Marble released — clear the barrier, bridges & trench!" : "Marble released — rolling across Bridge B1!", "success");
    }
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

  // --- Dispatch ---------------------------------------------------------
  function dispatchTram() {
    const level = gameState.activeLevel;
    if (!level || gameState.screen !== SCREENS.PLAYING || gameState.tram.isDispatching) return;
    const towerMetrics = computeCalibrationMetrics(level);
    const bridgeMetrics = computeBridgeMetrics();
    if (!towerMetrics.allAligned) { AudioFX.play("locked"); showToast("Align every tower within tolerance before dispatching", "warning"); return; }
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
    if (entry) { entry.completed = true; entry.bestAccuracyPct = Math.max(entry.bestAccuracyPct, combinedAcc); }
    let unlockedNext = null;
    if (idx + 1 < gameState.levelProgress.length) { gameState.levelProgress[idx + 1].unlocked = true; unlockedNext = LEVEL_CATALOG[idx + 1]; }
    saveProgress();
    const mirrorsTotal = Array.isArray(level.mirrors) ? level.mirrors.length : 0;
    const mirrorsAligned = mirrorsTotal > 0 && globalScope.MirrorSystem && globalScope.MirrorSystem.getAlignedCount
      ? globalScope.MirrorSystem.getAlignedCount()
      : 0;
    const windEnabled = Boolean(level.wind && level.wind.enabled && globalScope.WindSystem);
    const damperUsed = Boolean(globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn && globalScope.InteractiveSwitches.isDamperOn());
    gameState.lastCompletionStats = {
      levelCode: level.code, levelName: level.name,
      accuracyPct: combinedAcc, timeSeconds: gameState.levelTimerSeconds,
      alignedCount: t.alignedCount, totalTowers: t.totalCount,
      bridgesAligned: b.safe, bridgesTotal: b.total,
      nodesSafe: b.calibratedCount,
      micrometerPrecision: computeMicrometerMetrics().precisionMicrons,
      mirrorsAligned,
      mirrorsTotal,
      windEnabled,
      damperUsed,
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
      ? globalScope.MirrorSystem.getAlignedCount()
      : 0;
    const windEnabled = Boolean(level.wind && level.wind.enabled && globalScope.WindSystem);
    const wState = windEnabled ? globalScope.WindSystem.getState() : null;
    gameState.lastFailStats = {
      levelCode: level.code,
      badgeText: `${level.code} FAILED`,
      title: title || "Crossing Failed",
      reason: reason || "All crossing lives expended or time limit reached.",
      nodesSafe: b.calibratedCount,
      bridgesTotal: b.total,
      mirrorsAligned,
      mirrorsTotal,
      windEnabled,
      windSummary: wState ? `${wState.direction >= 0 ? "→" : "←"} ${wState.speedMs.toFixed(1)} m/s (${wState.phaseKind})` : "",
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
      reasonMsg = "Marble struck the closed Optical Barrier! Align MP1–MP3 with SW1–SW3 first.";
    } else if (reasonKind === "wind") {
      reasonMsg = `Headwind gale blew the marble off into ${detail || "a chasm"}! Launch in SAFE WINDOW.`;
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
      showToast("Marble fell from the bridge — resetting to gate…", "warning");
    }
  }
  function updateSetting(key, value) {
    if (!Object.prototype.hasOwnProperty.call(gameState.settings, key)) return;
    gameState.settings[key] = value;
    if (key === "showTelemetryDefault") gameState.ui.showTelemetry = Boolean(value);
    saveSettings(); syncSettingsUi(); syncDomHud();
  }
  function resetProgress() {
    gameState.levelProgress = buildLevelProgress(null);
    saveProgress();
    loadLevel(0, { bypassLock: true });
    renderLevelSelectCards(); syncMainMenuUi(); syncDomHud();
    showToast("Progress reset — Levels 2–5 are locked again", "success");
  }

  // --- UI sync ----------------------------------------------------------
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
      const hasBridges = Boolean(gameState.activeLevel && Array.isArray(gameState.activeLevel.bridges) && gameState.activeLevel.bridges.length > 0);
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
    if (menuNextSectorPill && target) menuNextSectorPill.textContent = completed >= gameState.totalLevels ? "All 5 Sectors Mastered!" : `Next: ${target.code} · ${target.name}`;
    if (menuPlaySublabel && target) menuPlaySublabel.textContent = completed > 0 ? `Continue ${target.code} · ${target.name}` : `Launch ${target.code} · ${target.name}`;
    if (menuSceneryCaption && gameState.activeLevel) menuSceneryCaption.textContent = `${gameState.activeLevel.code} · ${gameState.activeLevel.name}`;
  }
  function createLockSvg(done) {
    if (done) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
  }
  function createUnlockSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 9.9-1"></path></svg>';
  }
  function renderLevelSelectCards() {
    if (!levelCardsGrid) return;
    const unlocked = gameState.levelProgress.filter((p) => p.unlocked).length;
    const completed = gameState.levelProgress.filter((p) => p.completed).length;
    if (levelsProgressSummary) levelsProgressSummary.textContent = `${unlocked} / ${gameState.totalLevels} Unlocked · ${completed} Completed`;
    levelCardsGrid.innerHTML = "";
    LEVEL_CATALOG.forEach((level, idx) => {
      const prog = gameState.levelProgress[idx] || { unlocked: idx === 0, completed: false, bestAccuracyPct: 0 };
      const isUnlocked = Boolean(prog.unlocked);
      const isCompleted = Boolean(prog.completed);
      const card = document.createElement("button");
      card.type = "button"; card.className = "level-card";
      card.dataset.levelIndex = String(idx); card.setAttribute("role", "listitem");
      if (!isUnlocked) { card.classList.add("is-locked"); card.setAttribute("aria-disabled", "true"); }
      else if (isCompleted) card.classList.add("is-completed");
      const stateClass = isCompleted ? "level-state-pill--completed" : isUnlocked ? "level-state-pill--unlocked" : "level-state-pill--locked";
      const stateIcon = isCompleted ? createLockSvg(true) : isUnlocked ? createUnlockSvg() : createLockSvg(false);
      const stateText = isCompleted ? "COMPLETED" : isUnlocked ? "UNLOCKED" : "LOCKED";
      const prevCode = idx > 0 && LEVEL_CATALOG[idx - 1] ? LEVEL_CATALOG[idx - 1].code : "";
      const footerLeft = isCompleted ? `Best: ${prog.bestAccuracyPct}%` : isUnlocked ? level.difficulty : `Requires ${prevCode}`;
      const footerCta = isUnlocked ? (isCompleted ? "Replay Sector →" : "Launch Sector →") : "Locked";
      card.innerHTML = `
        <div class="level-card-top"><span class="level-code-badge">${level.code}</span><span class="level-state-pill ${stateClass}">${stateIcon}<span>${stateText}</span></span></div>
        <div class="level-card-body"><h3>${level.name}</h3><p>${level.subtitle}</p></div>
        <div class="level-specs"><span>${level.towers.length} Pylons</span><span>Wind ${level.environment.windSpeedMs.toFixed(1)} m/s</span><span>${level.environment.themeName || level.difficulty}</span></div>
        <div class="level-card-footer"><span>${footerLeft}</span><span class="level-launch-cta">${footerCta}</span></div>
      `;
      card.addEventListener("mouseenter", () => { if (isUnlocked) { AudioFX.play("hover"); gameState.previewLevelIndex = idx; gameState.previewLevel = createLevelRuntime(idx); syncSceneryForLevel(gameState.previewLevel); } });
      card.addEventListener("mouseleave", () => { if (gameState.previewLevelIndex === idx) { gameState.previewLevelIndex = null; gameState.previewLevel = null; syncSceneryForLevel(gameState.activeLevel); } });
      card.addEventListener("click", (event) => {
        if (!isUnlocked) { AudioFX.play("locked"); card.classList.remove("is-denied"); void card.offsetWidth; card.classList.add("is-denied"); showToast(`${level.code} is locked. Complete ${prevCode} first!`, "warning"); return; }
        spawnClickRipple(card, event); AudioFX.play("click"); startLevel(idx);
      });
      levelCardsGrid.appendChild(card);
    });
    const guide = document.createElement("div");
    guide.className = "level-guide-card";
    guide.innerHTML = `<div><div class="guide-eyebrow">SECTOR UNLOCK PROTOCOL</div><h3>Sequential Progression</h3></div>
      <p>Calibrate every pylon saddle, align every bridge deck, and commit each calibration NODE to SAFE before releasing the marble and dispatching the tram.</p>
      <div class="level-guide-stats"><span>Completed: ${completed}/${gameState.totalLevels}</span><span>Unlocked: ${unlocked}/${gameState.totalLevels}</span></div>`;
    levelCardsGrid.appendChild(guide);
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
    if (pauseCalibrationSummary) pauseCalibrationSummary.textContent = t.allAligned ? `${t.alignedCount} / ${t.totalCount} Towers Aligned` : `${t.alignedCount} / ${t.totalCount} Towers Within Tolerance`;
    if (pauseBridgeSummary) pauseBridgeSummary.textContent = b.total > 0 ? `${b.calibratedCount} / ${b.total} Calibration Nodes SAFE` : "No bridges in this sector";
    if (pauseMicrometerSummary) pauseMicrometerSummary.textContent = `Micrometer: ${m.readingMM.toFixed(3)} mm · Δ ${m.errorMicrons} µm (${m.status})`;
  }
  function syncLevelCompleteUi() {
    const s = gameState.lastCompletionStats;
    if (!s) return;
    if (completeLevelBadge) completeLevelBadge.textContent = `${s.levelCode} CALIBRATED`;
    if (completeLevelTitle) completeLevelTitle.textContent = `${s.levelName} Complete!`;
    if (completeUnlockNotice) completeUnlockNotice.textContent = s.unlockedNextLevel ? `Unlocked: ${s.unlockedNextLevel.code} · ${s.unlockedNextLevel.name}` : "Congratulations! All 5 Alpine Sectors have been calibrated!";
    if (completeAccuracy) completeAccuracy.textContent = `${s.accuracyPct}%`;
    if (completeTime) completeTime.textContent = `${s.timeSeconds.toFixed(1)}s`;
    if (completeTowers) completeTowers.textContent = `${s.alignedCount} / ${s.totalTowers}`;
    if (completeBridges) completeBridges.textContent = `${s.nodesSafe} / ${s.bridgesTotal} nodes`;
    if (completeMicrometer) completeMicrometer.textContent = `±${s.micrometerPrecision} µm`;
    if (completeExtraBox) {
      const showExtra = s.mirrorsTotal > 0 || s.windEnabled;
      completeExtraBox.hidden = !showExtra;
      completeExtraBox.classList.toggle("is-hidden", !showExtra);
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
    if (failedLevelBadge) failedLevelBadge.textContent = f.badgeText || `${f.levelCode} FAILED`;
    if (failedLevelTitle) failedLevelTitle.textContent = f.title || "Crossing Failed";
    if (failedLevelReason) failedLevelReason.textContent = f.reason || "Verify bridges, mirror angles, and jump timing.";
    if (failedBridges) failedBridges.textContent = `${f.nodesSafe} / ${f.bridgesTotal} nodes`;
    if (failedExtraLabel) failedExtraLabel.textContent = f.windEnabled ? "Wind State" : "Mirrors Aligned";
    if (failedMirrors) failedMirrors.textContent = f.windEnabled ? (f.windSummary || "GALE") : `${f.mirrorsAligned} / ${f.mirrorsTotal} aligned`;
    if (failedLives) failedLives.textContent = f.maxLives != null ? `${f.livesLeft} / ${f.maxLives}` : "∞";
  }
  function syncCalibrationDock() {
    const level = gameState.activeLevel;
    if (!level) return;
    const tower = level.towers[gameState.selectedTowerIndex];
    const m = computeCalibrationMetrics(level);
    if (dockTowerBadge && tower) { dockTowerBadge.textContent = tower.id; dockTowerBadge.classList.toggle("is-aligned", isTowerAligned(tower)); }
    if (dockTowerOffset && tower) { const sign = tower.offsetY >= 0 ? "+" : ""; dockTowerOffset.textContent = `Saddle: ${sign}${tower.offsetY.toFixed(1)} px (Tol ±${tower.toleranceY})`; }
    if (dockAlignmentSummary) { dockAlignmentSummary.textContent = m.allAligned ? `All ${m.totalCount} Towers Aligned!` : `${m.alignedCount} / ${m.totalCount} Towers Aligned`; dockAlignmentSummary.classList.toggle("is-aligned", m.allAligned); }
    if (btnDispatchTram) {
      const bm = computeBridgeMetrics();
      const needsMarbleGoal = Boolean(level.objectives && level.objectives.requireMarbleGoal && !gameState.destinationReached);
      const canDispatch = m.allAligned && !gameState.tram.isDispatching && (bm.total === 0 || bm.allCalibrated) && !needsMarbleGoal;
      btnDispatchTram.disabled = !canDispatch;
      btnDispatchTram.classList.toggle("is-ready", canDispatch);
      btnDispatchTram.textContent = gameState.tram.isDispatching
        ? "Dispatching Tram to Summit..."
        : needsMarbleGoal && (bm.total === 0 || bm.allCalibrated)
        ? "Roll Marble to Goal [G]"
        : canDispatch
        ? "Dispatch Tram (Enter)"
        : "Align Towers & Calibrate Bridges";
    }
  }
  function syncMarbleDock() {
    const m = globalScope.RollingMarble && globalScope.RollingMarble.getSnapshot ? globalScope.RollingMarble.getSnapshot() : null;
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
      const drive = globalScope.RollingMarble && globalScope.RollingMarble.isDriveMode ? globalScope.RollingMarble.isDriveMode() : false;
      btnMarbleMode.textContent = drive ? "Drive: ON" : "Drive";
      btnMarbleMode.classList.toggle("is-toggled", drive);
    }
    // Phase 7: marble release button
    if (btnMarbleRelease) {
      const safe = canReleaseMarble();
      btnMarbleRelease.disabled = !safe || gameState.marbleReleased;
      btnMarbleRelease.classList.toggle("is-ready", safe && !gameState.marbleReleased);
      btnMarbleRelease.classList.toggle("is-danger", !safe);
      btnMarbleRelease.textContent = gameState.marbleReleased ? "Marble Released" : safe ? "Release Marble (G)" : "Calibration Unsafe";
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
      dockSwitchBadge.textContent = sel.code;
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
      pill.classList.toggle("is-selected", idx === mod.getSelectedIndex());
      pill.textContent = mp ? `${sw.code} ${mp.angleDeg}°` : `${sw.code} ${sw.shortLabel}`;
      pill.title = mp
        ? `${sw.name}: Rotates ${mp.id} +45° (${mp.angleDeg}° / target ${mp.targetAngleDeg}° — Click or X/F)`
        : `${sw.name}: ${sw.description} (${sw.isOn ? "ON" : "OFF"} — Click or X/F)`;
    });
  }
  function syncControlsQuickModal() {
    const open = Boolean(gameState.ui.showControlsQuick && gameState.screen === SCREENS.PLAYING);
    if (controlsQuickModal) {
      controlsQuickModal.hidden = !open;
      controlsQuickModal.classList.toggle("is-active", open);
    }
    if (btnControlsHelp) btnControlsHelp.classList.toggle("is-toggled", open);
  }
  function toggleControlsQuickModal() {
    if (gameState.screen !== SCREENS.PLAYING) return;
    gameState.ui.showControlsQuick = !gameState.ui.showControlsQuick;
    syncControlsQuickModal();
  }
  function syncActiveDockHighlight() {
    const dragKind = gameState.input.drag.active ? gameState.input.drag.kind : "";
    const hoverType = gameState.ui.hoverTarget ? gameState.ui.hoverTarget.type : "";
    const mic1Active = Boolean(globalScope.Micrometer && globalScope.Micrometer.isActive && globalScope.Micrometer.isActive());
    const mic2Active = Boolean(globalScope.Micrometer2 && globalScope.Micrometer2.isActive && globalScope.Micrometer2.isActive());
    const driveActive = Boolean(globalScope.RollingMarble && globalScope.RollingMarble.isDriveMode && globalScope.RollingMarble.isDriveMode());
    const swActive = dragKind === "switch" || hoverType === "switch";
    const towerActive = dragKind === "tower" || hoverType === "tower";
    const bridgeActive = dragKind.startsWith("bridge-") || hoverType.startsWith("bridge-");
    const tutHighlight = gameState.screen === SCREENS.PLAYING && gameState.ui.tutorialVisible ? gameState.ui.tutorialHighlight : "";

    if (calibrationDock) calibrationDock.classList.toggle("is-interacting", towerActive);
    if (bridgeDock) {
      bridgeDock.classList.toggle("is-interacting", bridgeActive);
      bridgeDock.classList.toggle("is-tutorial-focus", tutHighlight === "bridge-span" || tutHighlight === "bridge-deck" || tutHighlight === "b1" || tutHighlight === "b2");
    }
    if (micrometerDock) {
      micrometerDock.classList.toggle("is-interacting", mic1Active || mic2Active);
      micrometerDock.classList.toggle("is-tutorial-focus", tutHighlight === "micrometer" || tutHighlight === "b1" || tutHighlight === "b2");
    }
    if (switchesDock) {
      switchesDock.classList.toggle("is-interacting", swActive);
      switchesDock.classList.toggle("is-tutorial-focus", tutHighlight === "mirrors");
    }
    if (marbleDock) {
      marbleDock.classList.toggle("is-interacting", driveActive || hoverType === "release-gate");
      marbleDock.classList.toggle("is-tutorial-focus", tutHighlight === "marble" || tutHighlight === "release");
    }
    if (btnNodeCommit) btnNodeCommit.classList.toggle("is-tutorial-focus", tutHighlight === "commit");
    if (btnMarbleRelease) btnMarbleRelease.classList.toggle("is-tutorial-focus", (tutHighlight === "marble" || tutHighlight === "release") && canReleaseMarble() && !gameState.marbleReleased);
    if (globalScope.Micrometer && globalScope.Micrometer.setTutorialHighlight) {
      globalScope.Micrometer.setTutorialHighlight(tutHighlight === "micrometer" || tutHighlight === "b1");
    }
    if (globalScope.Micrometer2 && globalScope.Micrometer2.setTutorialHighlight) {
      globalScope.Micrometer2.setTutorialHighlight(tutHighlight === "b2");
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
    const hCur = typeof b.effectiveDeckOffset === "number" && !c.committed ? b.effectiveDeckOffset : b.deckOffset;
    const hErr = Math.abs(hCur - c.targetDeckOffsetPx);
    const hOk = hErr <= c.offsetTolerancePx;
    const hClose = hErr <= Math.max(c.offsetTolerancePx * 6, 1.0);
    const prefix = multiBridge ? `${b.code} ` : "";

    if (targetWidthReadout) {
      targetWidthReadout.textContent = `${prefix}${Math.round(wCur)} / ${c.targetWidthPx} px${wOk ? " ✓" : ""}`;
    }
    if (targetMetricWidth) {
      targetMetricWidth.classList.toggle("is-met", wOk);
      targetMetricWidth.classList.toggle("is-warn", !wOk && Math.abs(wCur - c.targetWidthPx) <= c.widthTolerancePx * 3);
      targetMetricWidth.classList.remove("is-ready");
    }

    if (targetHeightReadout) {
      targetHeightReadout.textContent = `${prefix}${hCur.toFixed(3)} / ${c.targetDeckOffsetPx.toFixed(3)} mm${hOk ? " ✓" : ""}`;
    }
    if (targetMetricHeight) {
      targetMetricHeight.classList.toggle("is-met", hOk);
      targetMetricHeight.classList.toggle("is-warn", !hOk && hClose);
      targetMetricHeight.classList.remove("is-ready");
    }

    const metrics = mod.computeMetrics ? mod.computeMetrics() : { total: 1, calibratedCount: c.status === "SAFE" ? 1 : 0 };
    const allSafe = canReleaseMarble();
    if (targetNodeReadout) {
      if (multiBridge) {
        targetNodeReadout.textContent = allSafe
          ? `${metrics.calibratedCount}/${metrics.total} SAFE ✓`
          : c.status === "READY"
          ? `${b.code} READY [K]`
          : `${metrics.calibratedCount}/${metrics.total} SAFE`;
      } else {
        targetNodeReadout.textContent = c.status === "READY" ? "READY · PRESS [K]" : c.status === "SAFE" ? "SAFE ✓" : c.status;
      }
    }
    if (targetMetricNode) {
      targetMetricNode.classList.toggle("is-met", allSafe);
      targetMetricNode.classList.toggle("is-ready", !allSafe && c.status === "READY");
      targetMetricNode.classList.toggle("is-warn", !allSafe && (metrics.calibratedCount > 0 || c.status === "WARN"));
    }

    const mirrors = Array.isArray(level.mirrors) ? level.mirrors : [];
    const hasMirrors = mirrors.length > 0 && globalScope.MirrorSystem;
    let mirrorsOpen = true;
    if (targetMetricMirrors) {
      targetMetricMirrors.hidden = !hasMirrors;
      targetMetricMirrors.classList.toggle("is-hidden", !hasMirrors);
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
        targetMetricMirrors.classList.toggle("is-met", lit);
        targetMetricMirrors.classList.toggle("is-ready", !lit && alignedCount > 0);
        targetMetricMirrors.classList.toggle("is-warn", !lit && alignedCount === 0);
      }
    }

    const hasWind = Boolean(level.wind && level.wind.enabled && globalScope.WindSystem && globalScope.WindSystem.isActive());
    const windState = hasWind ? globalScope.WindSystem.getState() : null;
    if (targetMetricWind) {
      targetMetricWind.hidden = !hasWind;
      targetMetricWind.classList.toggle("is-hidden", !hasWind);
      if (windState) {
        const arrow = windState.direction >= 0 ? "→" : "←";
        if (targetWindReadout) targetWindReadout.textContent = `${arrow} ${windState.speedMs.toFixed(1)} m/s`;
        targetMetricWind.classList.toggle("is-met", windState.isSafeWindow);
        targetMetricWind.classList.toggle("is-warn", !windState.isSafeWindow && windState.phaseKind !== "GALE");
        targetMetricWind.classList.toggle("is-danger", windState.phaseKind === "GALE");
      }
    }
    if (targetMetricWindow) {
      targetMetricWindow.hidden = !hasWind;
      targetMetricWindow.classList.toggle("is-hidden", !hasWind);
      if (windState) {
        const shortTag = windState.isSafeWindow ? "SAFE" : windState.phaseKind === "GALE" ? "GALE" : "SHIFT";
        if (targetWindowReadout) targetWindowReadout.textContent = `${shortTag} ${windState.windowRemaining.toFixed(1)}s`;
        targetMetricWindow.classList.toggle("is-met", windState.isSafeWindow);
        targetMetricWindow.classList.toggle("is-warn", !windState.isSafeWindow && windState.phaseKind !== "GALE");
        targetMetricWindow.classList.toggle("is-danger", windState.phaseKind === "GALE");
      }
    }

    const hasVitals = gameState.maxLives != null || gameState.timeRemainingSeconds != null;
    if (targetMetricVitals) {
      targetMetricVitals.hidden = !hasVitals;
      targetMetricVitals.classList.toggle("is-hidden", !hasVitals);
      if (hasVitals) {
        const rem = gameState.timeRemainingSeconds != null ? Math.max(0, Math.ceil(gameState.timeRemainingSeconds)) : null;
        const timeStr = rem != null
          ? `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, "0")}`
          : "∞";
        const lifeStr = gameState.maxLives != null ? `♥ ${gameState.lives}/${gameState.maxLives}` : "♥ ∞";
        if (targetVitalsReadout) targetVitalsReadout.textContent = `${lifeStr} · ${timeStr}`;
        const danger = (gameState.maxLives != null && gameState.lives <= 1) || (rem != null && rem <= 30);
        targetMetricVitals.classList.toggle("is-warn", danger);
        targetMetricVitals.classList.toggle("is-met", !danger);
      }
    }

    const metricCount = 4 + (hasMirrors ? 1 : 0) + (hasWind ? 2 : 0) + (hasVitals ? 1 : 0);
    targetCalibrationHud.classList.toggle("has-extra-metrics", metricCount > 4);
    targetCalibrationHud.classList.toggle("has-7-metrics", metricCount >= 7);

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
    if (targetMetricGoal) {
      targetMetricGoal.classList.toggle("is-met", gameState.destinationReached);
      targetMetricGoal.classList.toggle("is-ready", !gameState.destinationReached && (gameState.marbleReleased || (allSafe && mirrorsOpen && (!windState || windState.isSafeWindow))));
      targetMetricGoal.classList.toggle("is-warn", !gameState.destinationReached && allSafe && mirrorsOpen && Boolean(windState && !windState.isSafeWindow));
    }
  }
  function getTutorialStepDoneMap(level) {
    const mod = globalScope.AdjustableBridge;
    const bridges = mod && mod.getBridges ? mod.getBridges() : [];
    const b = mod && mod.getSelected ? mod.getSelected() : null;
    const c = b && b.calibration ? b.calibration : null;
    if (!level || !b || !c) return {};
    const wOk = Math.abs(b.current.widthPx - c.targetWidthPx) <= c.widthTolerancePx;
    const hCur = typeof b.effectiveDeckOffset === "number" && !c.committed ? b.effectiveDeckOffset : b.deckOffset;
    const hRough = Math.abs(hCur - c.targetDeckOffsetPx) <= 1.2;
    const hFine = Math.abs(hCur - c.targetDeckOffsetPx) <= c.offsetTolerancePx;
    const nodeSafe = Boolean(mod.isCalibrationSafe && mod.isCalibrationSafe());
    const b0Safe = Boolean(bridges[0] && bridges[0].calibration && bridges[0].calibration.status === "SAFE");
    const b1Safe = Boolean(bridges[1] && bridges[1].calibration && bridges[1].calibration.status === "SAFE");
    const mirrorsReady = Boolean(globalScope.MirrorSystem && globalScope.MirrorSystem.isAligned && globalScope.MirrorSystem.isAligned());
    const damperOn = Boolean(globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn && globalScope.InteractiveSwitches.isDamperOn());
    return {
      span: wOk,
      height: hRough,
      micrometer: hFine,
      commit: nodeSafe,
      release: Boolean(gameState.destinationReached),
      "l2-mirrors": mirrorsReady,
      "l2-b1": b0Safe,
      "l2-b2": b1Safe,
      "l2-route": Boolean(gameState.destinationReached),
      "l3-wind": damperOn || (b0Safe && b1Safe),
      "l3-b1": b0Safe,
      "l3-b2": b1Safe,
      "l3-window": Boolean(gameState.destinationReached)
    };
  }
  function syncTutorialState() {
    const level = gameState.activeLevel;
    const steps = level && Array.isArray(level.tutorial) ? level.tutorial : [];
    if (steps.length === 0) {
      gameState.ui.tutorialHighlight = "";
      syncTutorialUi();
      return;
    }
    const doneMap = getTutorialStepDoneMap(level);
    if (!gameState.ui.tutorialManualOverride) {
      let nextIdx = steps.length - 1;
      for (let i = 0; i < steps.length; i += 1) {
        if (!doneMap[steps[i].id]) {
          nextIdx = i;
          break;
        }
      }
      if (nextIdx !== gameState.ui.tutorialStepIndex) {
        gameState.ui.tutorialStepIndex = nextIdx;
        if (tutorialPanel) {
          tutorialPanel.classList.remove("is-fresh");
          void tutorialPanel.offsetWidth;
          tutorialPanel.classList.add("is-fresh");
        }
      }
    }
    const curStep = steps[clamp(gameState.ui.tutorialStepIndex, 0, steps.length - 1)];
    gameState.ui.tutorialHighlight = curStep ? curStep.highlight : "";
    syncTutorialUi();
  }
  function syncTutorialUi() {
    const level = gameState.activeLevel;
    const steps = level && Array.isArray(level.tutorial) ? level.tutorial : [];
    const hasTutorial = steps.length > 0;
    const isPlaying = gameState.screen === SCREENS.PLAYING;
    if (btnTutorialToggle) {
      btnTutorialToggle.hidden = !hasTutorial || !isPlaying;
      btnTutorialToggle.classList.toggle("is-toggled", Boolean(gameState.ui.tutorialVisible && !gameState.ui.tutorialDismissed));
    }
    if (!tutorialPanel) return;
    const show = hasTutorial && isPlaying && gameState.ui.tutorialVisible && !gameState.ui.tutorialDismissed;
    tutorialPanel.classList.toggle("is-hidden", !show);
    if (!hasTutorial) return;

    const idx = clamp(gameState.ui.tutorialStepIndex, 0, steps.length - 1);
    const step = steps[idx];
    const doneMap = getTutorialStepDoneMap(level);

    if (tutorialBadge) {
      tutorialBadge.textContent = level.tutorialBadge || (level.id === 3 ? "CROSSWIND CHALLENGE" : level.id === 2 ? "LVL-02 CHALLENGE" : "BEGINNER GUIDE");
    }
    if (tutorialStepCounter) tutorialStepCounter.textContent = `Step ${idx + 1} / ${steps.length}`;
    if (tutorialDots) {
      tutorialDots.innerHTML = steps
        .map((s, i) => `<span class="tutorial-dot${doneMap[s.id] ? " is-done" : ""}${i === idx ? " is-active" : ""}"></span>`)
        .join("");
    }
    if (tutorialTitle) tutorialTitle.textContent = step.title;
    if (tutorialText) {
      const isRouteStep = step.id === "release" || step.id === "l2-route" || step.id === "l3-window";
      if (isRouteStep && gameState.marbleReleased && !gameState.destinationReached) {
        tutorialText.textContent = step.id === "l3-window"
          ? "Marble rolling! Keep an eye on the Crosswind Gauge & hop [I] across the Wind Chasm into Summit Goal!"
          : step.id === "l2-route"
          ? "Marble rolling! Hop [I] across the East Trench around x=942 to land safely before the Summit Goal!"
          : "Marble released! Watch it roll across Bridge B1 into the Summit Goal (or steer/hop with J/L/I).";
      } else if (isRouteStep && gameState.destinationReached) {
        tutorialText.textContent = "Destination reached! Calibration & crossing complete!";
      } else {
        tutorialText.textContent = step.text;
      }
    }
    if (tutorialStatusChip) {
      tutorialStatusChip.textContent = doneMap[step.id]
        ? "Step complete ✓"
        : gameState.ui.tutorialManualOverride
        ? "Manual step view"
        : "Auto-advances on completion";
    }
    if (tutorialBtnPrev) tutorialBtnPrev.disabled = idx <= 0;
    if (tutorialBtnNext) tutorialBtnNext.disabled = idx >= steps.length - 1;
  }
  function syncGameplayCalibrationUi() {
    syncBridgeDock();
    syncMicrometerDock();
    syncNodeDock();
    syncMarbleDock();
    syncCalibrationDock();
    syncTargetHud();
    syncTutorialState();
    syncActiveDockHighlight();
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
  // Phase 7: calibration node HUD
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
    if (dockNodeTarget) dockNodeTarget.textContent = `Target W:${c.targetWidthPx} H:${c.targetDeckOffsetPx} · ±${c.widthTolerancePx}/±${c.offsetTolerancePx}`;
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
    } else if (gameState.screen === SCREENS.PLAYING && micrometerChannel2 && !micrometerChannel2.hidden) {
      globalScope.requestAnimationFrame(() => {
        if (!micrometer2Bound && globalScope.Micrometer2 && micrometerCanvas2 && micrometerCanvas2.clientWidth > 0) {
          globalScope.Micrometer2.bindCanvas(micrometerCanvas2);
          micrometer2Bound = true;
          syncMicrometerDock();
        }
      });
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
        ? `${reading.toFixed(3)}+ mm`
        : `${reading.toFixed(3)} mm`;
    }
    if (els.target) els.target.textContent = `Target: ${target.toFixed(3)} mm (Δ ${errMicrons >= 0 ? "+" : ""}${errMicrons} µm)`;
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
    const hasDual = Boolean(level && Array.isArray(level.bridges) && level.bridges.length >= 2 && globalScope.Micrometer2);
    if (micrometerDock) micrometerDock.classList.toggle("is-dual", hasDual);
    if (bottomGameplayBar) bottomGameplayBar.classList.toggle("has-dual-micrometers", hasDual);
    if (micrometerChannel2) {
      micrometerChannel2.hidden = !hasDual;
      micrometerChannel2.classList.toggle("is-hidden", !hasDual);
    }
    if (hasDual) ensureMicrometer2Bound();

    syncSingleMicrometerChannel(globalScope.Micrometer, {
      badge: dockMicrometerBadge,
      reading: dockMicrometerReading,
      target: dockMicrometerTarget,
      state: dockMicrometerState,
      hint: dockMicrometerHint
    }, hasDual ? "M1 (B1)" : "Deck");

    if (hasDual) {
      syncSingleMicrometerChannel(globalScope.Micrometer2, {
        badge: dockMicrometer2Badge,
        reading: dockMicrometer2Reading,
        target: dockMicrometer2Target,
        state: dockMicrometer2State,
        hint: dockMicrometer2Hint
      }, "M2 (B2)");
    }
  }
  function syncDomHud() {
    const level = gameState.activeLevel;
    if (hudLevelCaption && level) hudLevelCaption.textContent = `${level.code} · ${level.name}`;
    levelPills.forEach((pill, index) => {
      const prog = gameState.levelProgress[index];
      const unlocked = Boolean(prog && prog.unlocked);
      const completed = Boolean(prog && prog.completed);
      const name = LEVEL_CATALOG[index] ? LEVEL_CATALOG[index].name : `Level ${index + 1}`;
      pill.classList.toggle("is-active", index === gameState.currentLevelIndex);
      pill.classList.toggle("is-locked", !unlocked);
      pill.classList.toggle("is-completed", completed);
      pill.setAttribute("aria-disabled", unlocked ? "false" : "true");
      pill.title = unlocked ? `${name} (Key ${index + 1})` : `Locked — Complete Level ${index} first`;
    });
    if (btnPause) { btnPause.textContent = gameState.isPaused ? "Resume" : "Pause"; btnPause.classList.toggle("is-toggled", gameState.isPaused); }
    if (btnHud) btnHud.classList.toggle("is-toggled", gameState.ui.showTelemetry);
  }
  function disarmResetProgressButton() {
    gameState.ui.resetArmed = false;
    if (settingResetProgress) { settingResetProgress.textContent = "Reset Progress"; settingResetProgress.classList.remove("is-armed"); }
  }
  function spawnClickRipple(button, event) {
    if (!button || gameState.settings.reducedMotion) return;
    const rect = button.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const size = Math.max(rect.width, rect.height);
    const x = event && typeof event.clientX === "number" && event.clientX > 0 ? event.clientX - rect.left - size * 0.5 : rect.width * 0.5 - size * 0.5;
    const y = event && typeof event.clientY === "number" && event.clientY > 0 ? event.clientY - rect.top - size * 0.5 : rect.height * 0.5 - size * 0.5;
    const ripple = document.createElement("span");
    ripple.className = "click-ripple";
    ripple.style.width = `${size}px`; ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`; ripple.style.top = `${y}px`;
    button.appendChild(ripple);
    globalScope.setTimeout(() => { if (ripple.parentNode) ripple.parentNode.removeChild(ripple); }, 520);
  }
  function bindInteractiveButtonEffects(button, handler) {
    if (!button) return;
    button.addEventListener("mouseenter", () => AudioFX.play("hover"));
    button.addEventListener("click", (event) => { spawnClickRipple(button, event); AudioFX.play("click"); handler(event); button.blur(); });
  }

  // --- Canvas sizing ----------------------------------------------------
  function resizeCanvas() {
    const rect = gameContainer.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(globalScope.devicePixelRatio || 1, 2);
    const bw = Math.max(1, Math.round(rect.width * dpr));
    const bh = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; LayerCache.invalidate(); }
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
    return { x: clamp(nx * CONFIG.LOGICAL_WIDTH, 0, CONFIG.LOGICAL_WIDTH), y: clamp(ny * CONFIG.LOGICAL_HEIGHT, 0, CONFIG.LOGICAL_HEIGHT) };
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function findHoveredTower(x, y) {
    const level = gameState.activeLevel; if (!level) return -1;
    let idx = -1, dist = CONFIG.TOWER_HIT_RADIUS;
    level.towers.forEach((tower, i) => {
      const sy = tower.baseTopY + tower.offsetY;
      const d = Math.hypot(x - tower.x, y - sy);
      if (d <= dist) { dist = d; idx = i; }
    });
    return idx;
  }
  function cycleSelectedTower(delta) {
    const level = gameState.activeLevel;
    if (!level || level.towers.length === 0) return;
    gameState.selectedTowerIndex = (gameState.selectedTowerIndex + delta + level.towers.length) % level.towers.length;
    syncCalibrationDock();
  }
  function checkAlignmentStateChange(level) {
    const m = computeCalibrationMetrics(level);
    if (m.allAligned && !gameState.wasAllAligned) AudioFX.play("aligned");
    gameState.wasAllAligned = m.allAligned;
  }

  function hitTestInteractiveCanvas(x, y) {
    if (globalScope.InteractiveSwitches) {
      const swIdx = globalScope.InteractiveSwitches.hitTest(x, y);
      if (swIdx !== -1) {
        const sw = globalScope.InteractiveSwitches.getSwitches()[swIdx];
        const ms = globalScope.MirrorSystem;
        const mp = sw.kind === "mirror" && ms && ms.findBySwitch ? ms.findBySwitch(sw.id) : null;
        return {
          type: "switch",
          index: swIdx,
          label: mp
            ? `${sw.code} ${sw.name} · ${mp.angleDeg}° (Click/+45° or F)`
            : `${sw.code} ${sw.name} · ${sw.isOn ? "ON" : "OFF"} (Click/Drag or F)`
        };
      }
      if (globalScope.InteractiveSwitches.hitTestReleaseGate(x, y)) {
        const safe = canReleaseMarble();
        return {
          type: "release-gate",
          index: 0,
          label: gameState.marbleReleased
            ? "Release Gate OPEN (B to reset)"
            : safe
            ? "Release Gate READY · Click or [G]"
            : "Gate LOCKED · Calibrate Nodes SAFE"
        };
      }
    }

    const towerIdx = findHoveredTower(x, y);
    if (towerIdx !== -1 && gameState.activeLevel) {
      const tower = gameState.activeLevel.towers[towerIdx];
      return {
        type: "tower",
        index: towerIdx,
        label: `${tower.id} Saddle (${tower.offsetY >= 0 ? "+" : ""}${tower.offsetY.toFixed(1)} px) · Drag ↕`
      };
    }

    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.hitTest) {
      const bHit = globalScope.AdjustableBridge.hitTest(x, y);
      if (bHit) {
        const b = bHit.bridge;
        if (bHit.type === "bridge-span-left" || bHit.type === "bridge-span-right") {
          return {
            type: bHit.type,
            index: bHit.index,
            label: `${b.code} Span (${Math.round(b.current.widthPx)} px) · Drag ↔`
          };
        }
        if (bHit.type === "bridge-node-chip") {
          const st = b.calibration ? b.calibration.status : "UNKNOWN";
          return {
            type: "bridge-node-chip",
            index: bHit.index,
            label: st === "READY"
              ? `${b.calibration.id} · Click to Commit SAFE [K]`
              : `${b.code} Deck (${b.deckOffset.toFixed(1)} mm) · Drag ↕ or Click Commit`
          };
        }
        return {
          type: "bridge-deck",
          index: bHit.index,
          label: `${b.code} Deck (${b.deckOffset >= 0 ? "+" : ""}${b.deckOffset.toFixed(1)} px) · Drag ↕`
        };
      }
    }

    return null;
  }

  function updateCanvasCursor(target, isDragging) {
    canvas.classList.remove("is-hovering-tower", "is-cursor-ns", "is-cursor-ew", "is-cursor-grabbing", "is-cursor-not-allowed");
    if (isDragging) {
      canvas.classList.add("is-cursor-grabbing");
      return;
    }
    if (!target) return;
    if (target.type === "tower" || target.type === "bridge-deck") canvas.classList.add("is-cursor-ns");
    else if (target.type === "bridge-span-left" || target.type === "bridge-span-right") canvas.classList.add("is-cursor-ew");
    else if (target.type === "release-gate" && !canReleaseMarble() && !gameState.marbleReleased) canvas.classList.add("is-cursor-not-allowed");
    else canvas.classList.add("is-hovering-tower");
  }

  function applyCanvasDrag(pos) {
    const drag = gameState.input.drag;
    if (!drag.active || gameState.tram.isDispatching || !gameState.activeLevel) return;

    if (drag.kind === "switch") {
      if (Math.abs(pos.x - drag.startX) > 4) drag.moved = true;
      if (globalScope.InteractiveSwitches) globalScope.InteractiveSwitches.dragMove(pos.x);
      return;
    }

    if (drag.kind === "tower") {
      const dy = pos.y - drag.startY;
      if (Math.abs(dy) > 3) drag.moved = true;
      const tower = gameState.activeLevel.towers[drag.index];
      if (tower && drag.moved) {
        tower.offsetY = clamp(drag.startOffsetY + dy, tower.minOffsetY, tower.maxOffsetY);
        checkAlignmentStateChange(gameState.activeLevel);
        syncCalibrationDock();
      }
      return;
    }

    if ((drag.kind === "bridge-deck" || drag.kind === "bridge-node-chip") && globalScope.AdjustableBridge) {
      const dy = pos.y - drag.startY;
      if (Math.abs(dy) > 2) drag.moved = true;
      if (drag.moved) {
        globalScope.AdjustableBridge.setDeckOffset(drag.index, drag.startOffsetY - dy);
        if (globalScope.Micrometer && globalScope.Micrometer.setBridgeIndex) {
          globalScope.Micrometer.setBridgeIndex(drag.index);
        }
        syncGameplayCalibrationUi();
      }
      return;
    }

    if ((drag.kind === "bridge-span-left" || drag.kind === "bridge-span-right") && globalScope.AdjustableBridge) {
      const dx = pos.x - drag.startX;
      if (Math.abs(dx) > 2) drag.moved = true;
      if (drag.moved) {
        const deltaSpan = drag.kind === "bridge-span-right" ? dx : -dx;
        globalScope.AdjustableBridge.setSpanExtra(drag.index, drag.startSpanExtra + deltaSpan);
        if (globalScope.Micrometer && globalScope.Micrometer.setBridgeIndex) {
          globalScope.Micrometer.setBridgeIndex(drag.index);
        }
        syncGameplayCalibrationUi();
      }
    }
  }

  // --- Input handlers ----------------------------------------------------
  function setupEventListeners() {
    canvas.addEventListener("mousemove", (event) => {
      const pos = clientToLogicalCoords(event.clientX, event.clientY);
      const mouse = gameState.input.mouse;
      mouse.x = pos.x; mouse.y = pos.y; mouse.isInside = true;
      if (gameState.screen !== SCREENS.PLAYING) {
        gameState.ui.hoveredTowerIndex = -1;
        gameState.ui.hoverTarget = null;
        if (globalScope.InteractiveSwitches) globalScope.InteractiveSwitches.setHoveredIndex(-1);
        updateCanvasCursor(null, false);
        syncActiveDockHighlight();
        return;
      }

      if (gameState.input.drag.active) {
        applyCanvasDrag(pos);
      }

      const target = hitTestInteractiveCanvas(pos.x, pos.y);
      gameState.ui.hoverTarget = target;
      gameState.ui.hoveredTowerIndex = target && target.type === "tower" ? target.index : -1;
      if (globalScope.InteractiveSwitches) {
        globalScope.InteractiveSwitches.setHoveredIndex(target && target.type === "switch" ? target.index : -1);
      }
      updateCanvasCursor(target, gameState.input.drag.active);
      syncActiveDockHighlight();
    });

    globalScope.addEventListener("mousemove", (event) => {
      if (!gameState.input.drag.active || gameState.screen !== SCREENS.PLAYING) return;
      const pos = clientToLogicalCoords(event.clientX, event.clientY);
      gameState.input.mouse.x = pos.x; gameState.input.mouse.y = pos.y;
      applyCanvasDrag(pos);
      syncActiveDockHighlight();
    });

    canvas.addEventListener("mousedown", (event) => {
      if (event.button !== 0) return;
      const pos = clientToLogicalCoords(event.clientX, event.clientY);
      const mouse = gameState.input.mouse;
      mouse.x = pos.x; mouse.y = pos.y; mouse.isInside = true;
      mouse.isDown = true; mouse.button = event.button;
      mouse.lastClick = { x: pos.x, y: pos.y }; mouse.clickPulse = 1;
      if (gameState.screen !== SCREENS.PLAYING || gameState.tram.isDispatching) return;

      const hit = hitTestInteractiveCanvas(pos.x, pos.y);
      if (!hit) return;

      if (hit.type === "switch" && globalScope.InteractiveSwitches) {
        globalScope.InteractiveSwitches.beginDrag(hit.index, pos.x);
        gameState.input.drag = {
          active: true, kind: "switch", index: hit.index, towerIndex: -1,
          startX: pos.x, startY: pos.y, startOffsetY: 0, startSpanExtra: 0, moved: false
        };
        syncSwitchesDock();
        updateCanvasCursor(hit, true);
        syncActiveDockHighlight();
        return;
      }

      if (hit.type === "release-gate") {
        releaseMarble();
        return;
      }

      if (hit.type === "tower" && gameState.activeLevel) {
        gameState.selectedTowerIndex = hit.index;
        AudioFX.play("click");
        const tower = gameState.activeLevel.towers[hit.index];
        gameState.input.drag = {
          active: true, kind: "tower", index: hit.index, towerIndex: hit.index,
          startX: pos.x, startY: pos.y, startOffsetY: tower.offsetY, startSpanExtra: 0, moved: false
        };
        syncCalibrationDock();
        updateCanvasCursor(hit, true);
        syncActiveDockHighlight();
        return;
      }

      if ((hit.type === "bridge-deck" || hit.type === "bridge-node-chip" || hit.type === "bridge-span-left" || hit.type === "bridge-span-right") && globalScope.AdjustableBridge) {
        const b = globalScope.AdjustableBridge.selectBridgeByIndex(hit.index);
        if (globalScope.Micrometer && globalScope.Micrometer.setBridgeIndex) {
          globalScope.Micrometer.setBridgeIndex(hit.index);
        }
        AudioFX.play("click");
        if (b) {
          gameState.input.drag = {
            active: true, kind: hit.type, index: hit.index, towerIndex: -1,
            startX: pos.x, startY: pos.y, startOffsetY: b.deckOffset, startSpanExtra: b.spanExtra, moved: false
          };
        }
        syncGameplayCalibrationUi();
        updateCanvasCursor(hit, true);
      }
    });

    globalScope.addEventListener("mouseup", () => {
      gameState.input.mouse.isDown = false;
      if (!gameState.input.drag.active) return;
      const dragSnapshot = { ...gameState.input.drag };
      if (dragSnapshot.kind === "switch" && globalScope.InteractiveSwitches) {
        globalScope.InteractiveSwitches.endDrag();
        syncSwitchesDock();
      }
      gameState.input.drag.active = false;
      gameState.input.drag.kind = "none";
      if (dragSnapshot.kind === "bridge-node-chip" && !dragSnapshot.moved) {
        commitBridgeCalibration(dragSnapshot.index);
      }
      updateCanvasCursor(gameState.ui.hoverTarget, false);
      syncActiveDockHighlight();
    });

    canvas.addEventListener("mouseleave", () => {
      gameState.input.mouse.isInside = false;
      gameState.ui.hoveredTowerIndex = -1;
      gameState.ui.hoverTarget = null;
      if (globalScope.InteractiveSwitches) globalScope.InteractiveSwitches.setHoveredIndex(-1);
      if (!gameState.input.drag.active) {
        updateCanvasCursor(null, false);
      }
      syncActiveDockHighlight();
    });

    globalScope.addEventListener("keydown", (event) => {
      const activeEl = document.activeElement;
      const isInputField = activeEl && ["INPUT", "SELECT", "TEXTAREA"].includes(activeEl.tagName);
      const isFocusedControl = activeEl && activeEl !== document.body && activeEl !== canvas && ["BUTTON", "INPUT", "SELECT", "TEXTAREA", "A"].includes(activeEl.tagName);

      // Never intercept browser shortcuts (Ctrl+R, Ctrl+C, Cmd+R, Alt+...)
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const inGameplay = gameState.screen === SCREENS.PLAYING || gameState.screen === SCREENS.PAUSED;
      const preventKeys = [];
      if (inGameplay && !isInputField) {
        preventKeys.push("ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight");
      }
      if (inGameplay && !isFocusedControl) preventKeys.push("Space");
      if (preventKeys.includes(event.code)) event.preventDefault();

      if (isInputField) return;

      gameState.input.keys[event.code] = true;
      gameState.input.lastKeyPressed = event.key === " " ? "Space" : event.key;

      if (gameState.screen === SCREENS.PLAYING && !gameState.tram.isDispatching && globalScope.RollingMarble && globalScope.RollingMarble.isDriveMode()) {
        const shiftHeld = event.shiftKey || gameState.input.keys.ShiftLeft || gameState.input.keys.ShiftRight;
        if (!shiftHeld) {
          if (event.code === "KeyA" || event.code === "ArrowLeft") globalScope.RollingMarble.setInput("left", true, "drive");
          else if (event.code === "KeyD" || event.code === "ArrowRight") globalScope.RollingMarble.setInput("right", true, "drive");
          else if (event.code === "KeyS" || event.code === "ArrowDown") globalScope.RollingMarble.setInput("brake", true, "drive");
          else if (event.code === "KeyW" || event.code === "ArrowUp") globalScope.RollingMarble.setInput("hop", true, "drive");
        }
      }
      if (event.repeat) return;
      handleDiscreteKeyAction(event.code, isFocusedControl, event.shiftKey);
    });

    globalScope.addEventListener("keyup", (event) => {
      gameState.input.keys[event.code] = false;
      if (globalScope.RollingMarble) {
        if (event.code === "KeyA" || event.code === "ArrowLeft") globalScope.RollingMarble.setInput("left", false, "drive");
        else if (event.code === "KeyD" || event.code === "ArrowRight") globalScope.RollingMarble.setInput("right", false, "drive");
        else if (event.code === "KeyS" || event.code === "ArrowDown") globalScope.RollingMarble.setInput("brake", false, "drive");
        else if (event.code === "KeyW" || event.code === "ArrowUp") globalScope.RollingMarble.setInput("hop", false, "drive");
        else if (event.code === "KeyJ") globalScope.RollingMarble.setInput("left", false, "keyJ");
        else if (event.code === "KeyL") globalScope.RollingMarble.setInput("right", false, "keyL");
      }
      if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
        // Release drive inputs if Shift toggled mid-hold? Keep clean.
      }
    });

    globalScope.addEventListener("blur", () => {
      clearAllActiveInputs();
    });

    levelPills.forEach((pill) => {
      pill.addEventListener("mouseenter", () => {
        const i = Number(pill.dataset.level);
        if (!Number.isNaN(i) && isLevelUnlocked(i)) AudioFX.play("hover");
      });
      pill.addEventListener("click", (event) => {
        const i = Number(pill.dataset.level);
        if (!Number.isNaN(i) && loadLevel(i, { countAttempt: true })) {
          spawnClickRipple(pill, event); AudioFX.play("click");
          if (gameState.screen === SCREENS.PAUSED) navigateTo(SCREENS.PLAYING);
        }
        pill.blur();
      });
    });

    bindInteractiveButtonEffects(btnPause, () => togglePause());
    bindInteractiveButtonEffects(btnReset, () => resetCurrentLevel());
    bindInteractiveButtonEffects(btnHud, () => toggleTelemetry());
    bindInteractiveButtonEffects(btnMenu, () => { if (gameState.screen === SCREENS.PLAYING) navigateTo(SCREENS.PAUSED, { playSound: "pause" }); else navigateTo(SCREENS.MAIN_MENU); });
    bindInteractiveButtonEffects(btnPrevTower, () => cycleSelectedTower(-1));
    bindInteractiveButtonEffects(btnNextTower, () => cycleSelectedTower(1));
    bindHoldNudgeButton(btnSheaveUp, -1);
    bindHoldNudgeButton(btnSheaveDown, 1);
    bindInteractiveButtonEffects(btnDispatchTram, () => dispatchTram());

    // Phase 4 marble controls
    bindHoldMarbleButton(btnMarbleLeft, "left");
    bindHoldMarbleButton(btnMarbleRight, "right");
    bindInteractiveButtonEffects(btnMarbleJump, () => {
      if (!gameState.marbleReleased) { showToast("Release marble first [G]", "warning"); return; }
      if (globalScope.RollingMarble) globalScope.RollingMarble.hopOnce();
    });
    bindInteractiveButtonEffects(btnMarbleReset, () => resetMarble());
    bindInteractiveButtonEffects(btnMarbleMode, () => {
      if (globalScope.RollingMarble) {
        const next = !globalScope.RollingMarble.isDriveMode();
        globalScope.RollingMarble.setDriveMode(next);
        if (!next && globalScope.RollingMarble.setInput) {
          globalScope.RollingMarble.setInput("left", false, "drive");
          globalScope.RollingMarble.setInput("right", false, "drive");
          globalScope.RollingMarble.setInput("hop", false, "drive");
          globalScope.RollingMarble.setInput("brake", false, "drive");
        }
        syncMarbleDock();
        syncActiveDockHighlight();
        showToast(next ? "Drive Mode ON — WASD rolls marble" : "Drive Mode OFF — WASD adjusts towers", "success");
      }
    });
    // Phase 7 release button
    if (btnMarbleRelease) bindInteractiveButtonEffects(btnMarbleRelease, () => releaseMarble());

    // Phase 8 switches dock & quick controls help
    if (btnSwitchPrev) bindInteractiveButtonEffects(btnSwitchPrev, () => {
      if (globalScope.InteractiveSwitches) { globalScope.InteractiveSwitches.selectSwitch(-1); syncSwitchesDock(); }
    });
    if (btnSwitchNext) bindInteractiveButtonEffects(btnSwitchNext, () => {
      if (globalScope.InteractiveSwitches) { globalScope.InteractiveSwitches.selectSwitch(1); syncSwitchesDock(); }
    });
    if (btnSwitchToggle) bindInteractiveButtonEffects(btnSwitchToggle, () => {
      if (globalScope.InteractiveSwitches) { globalScope.InteractiveSwitches.toggleSelected(); syncSwitchesDock(); }
    });
    switchPills.forEach((pill) => {
      bindInteractiveButtonEffects(pill, () => {
        const idx = Number(pill.dataset.switchIndex);
        if (globalScope.InteractiveSwitches && !Number.isNaN(idx)) {
          globalScope.InteractiveSwitches.toggleSwitch(idx);
          syncSwitchesDock();
        }
      });
    });
    if (btnControlsHelp) bindInteractiveButtonEffects(btnControlsHelp, () => toggleControlsQuickModal());
    if (btnControlsClose) bindInteractiveButtonEffects(btnControlsClose, () => { gameState.ui.showControlsQuick = false; syncControlsQuickModal(); });

    if (btnTutorialToggle) bindInteractiveButtonEffects(btnTutorialToggle, () => {
      gameState.ui.tutorialDismissed = !gameState.ui.tutorialDismissed;
      gameState.ui.tutorialVisible = !gameState.ui.tutorialDismissed;
      syncTutorialUi();
      syncActiveDockHighlight();
    });
    if (tutorialBtnClose) bindInteractiveButtonEffects(tutorialBtnClose, () => {
      gameState.ui.tutorialDismissed = true;
      gameState.ui.tutorialVisible = false;
      syncTutorialUi();
      syncActiveDockHighlight();
    });
    if (tutorialBtnPrev) bindInteractiveButtonEffects(tutorialBtnPrev, () => {
      const steps = gameState.activeLevel && Array.isArray(gameState.activeLevel.tutorial) ? gameState.activeLevel.tutorial : [];
      if (steps.length === 0) return;
      gameState.ui.tutorialManualOverride = true;
      gameState.ui.tutorialStepIndex = clamp(gameState.ui.tutorialStepIndex - 1, 0, steps.length - 1);
      syncTutorialState();
      syncActiveDockHighlight();
    });
    if (tutorialBtnNext) bindInteractiveButtonEffects(tutorialBtnNext, () => {
      const steps = gameState.activeLevel && Array.isArray(gameState.activeLevel.tutorial) ? gameState.activeLevel.tutorial : [];
      if (steps.length === 0) return;
      gameState.ui.tutorialManualOverride = true;
      gameState.ui.tutorialStepIndex = clamp(gameState.ui.tutorialStepIndex + 1, 0, steps.length - 1);
      syncTutorialState();
      syncActiveDockHighlight();
    });

    // Phase 5 bridge controls
    const hasDualMicFn = () => Boolean(gameState.activeLevel && Array.isArray(gameState.activeLevel.bridges) && gameState.activeLevel.bridges.length >= 2 && globalScope.Micrometer2);
    bindInteractiveButtonEffects(btnBridgePrev, () => { if (globalScope.AdjustableBridge) { globalScope.AdjustableBridge.selectBridge(-1); if (globalScope.Micrometer) globalScope.Micrometer.setBridgeIndex(hasDualMicFn() ? 0 : null); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnBridgeNext, () => { if (globalScope.AdjustableBridge) { globalScope.AdjustableBridge.selectBridge(1); if (globalScope.Micrometer) globalScope.Micrometer.setBridgeIndex(hasDualMicFn() ? 0 : null); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnBridgeUp, () => { if (globalScope.AdjustableBridge) { globalScope.AdjustableBridge.raiseDeck(); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnBridgeDown, () => { if (globalScope.AdjustableBridge) { globalScope.AdjustableBridge.lowerDeck(); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnBridgeNarrower, () => { if (globalScope.AdjustableBridge) { globalScope.AdjustableBridge.narrowSpan(); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnBridgeWider, () => { if (globalScope.AdjustableBridge) { globalScope.AdjustableBridge.widenSpan(); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnBridgeStiffer, () => { if (globalScope.AdjustableBridge) { globalScope.AdjustableBridge.stiffen(); syncBridgeDock(); } });
    bindInteractiveButtonEffects(btnBridgeLoosen, () => { if (globalScope.AdjustableBridge) { globalScope.AdjustableBridge.loosen(); syncBridgeDock(); } });

    // Phase 7 node commit / clear
    if (btnNodeCommit) bindInteractiveButtonEffects(btnNodeCommit, () => {
      commitBridgeCalibration();
    });
    if (btnNodeClear) bindInteractiveButtonEffects(btnNodeClear, () => {
      if (!globalScope.AdjustableBridge) return;
      const b = globalScope.AdjustableBridge.getSelected();
      if (!b) return;
      globalScope.AdjustableBridge.clearCalibration(b.id);
      syncGameplayCalibrationUi();
    });

    // Phase 6 + 10 micrometer buttons
    bindInteractiveButtonEffects(btnMicrometerCoarseDown, () => { if (globalScope.Micrometer) { globalScope.Micrometer.coarseDecrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnMicrometerCoarseUp, () => { if (globalScope.Micrometer) { globalScope.Micrometer.coarseIncrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnMicrometerFineDown, () => { if (globalScope.Micrometer) { globalScope.Micrometer.fineDecrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnMicrometerFineUp, () => { if (globalScope.Micrometer) { globalScope.Micrometer.fineIncrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); } });

    bindInteractiveButtonEffects(btnMicrometer2CoarseDown, () => { if (globalScope.Micrometer2) { globalScope.Micrometer2.coarseDecrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnMicrometer2CoarseUp, () => { if (globalScope.Micrometer2) { globalScope.Micrometer2.coarseIncrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnMicrometer2FineDown, () => { if (globalScope.Micrometer2) { globalScope.Micrometer2.fineDecrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); } });
    bindInteractiveButtonEffects(btnMicrometer2FineUp, () => { if (globalScope.Micrometer2) { globalScope.Micrometer2.fineIncrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); } });

    // Phase 10 level failed overlay buttons
    bindInteractiveButtonEffects(failedBtnRetry, () => resetCurrentLevel());
    bindInteractiveButtonEffects(failedBtnLevels, () => navigateTo(SCREENS.LEVEL_SELECT));
    bindInteractiveButtonEffects(failedBtnMainMenu, () => navigateTo(SCREENS.MAIN_MENU));

    bindInteractiveButtonEffects(menuBtnPlay, () => startLevel(getContinueLevelIndex()));
    bindInteractiveButtonEffects(menuBtnLevels, () => navigateTo(SCREENS.LEVEL_SELECT));
    bindInteractiveButtonEffects(menuBtnInstructions, () => navigateTo(SCREENS.INSTRUCTIONS));
    bindInteractiveButtonEffects(menuBtnSettings, () => navigateTo(SCREENS.SETTINGS));
    bindInteractiveButtonEffects(menuBtnExit, () => navigateTo(SCREENS.EXIT));
    bindInteractiveButtonEffects(levelsBtnBack, () => navigateTo(SCREENS.MAIN_MENU));
    bindInteractiveButtonEffects(instructionsBtnBack, () => navigateTo(gameState.returnScreen || SCREENS.MAIN_MENU));
    bindInteractiveButtonEffects(instructionsBtnPlay, () => { if (gameState.returnScreen === SCREENS.PAUSED) navigateTo(SCREENS.PLAYING); else startLevel(getContinueLevelIndex()); });
    bindInteractiveButtonEffects(settingsBtnBack, () => navigateTo(gameState.returnScreen || SCREENS.MAIN_MENU));

    if (settingSfx) settingSfx.addEventListener("change", () => { updateSetting("sfxEnabled", settingSfx.checked); if (settingSfx.checked) AudioFX.play("click"); });
    if (settingVolume) settingVolume.addEventListener("input", () => updateSetting("volume", clamp(Number(settingVolume.value) / 100, 0, 1)));
    if (settingTelemetry) settingTelemetry.addEventListener("change", () => { AudioFX.play("click"); updateSetting("showTelemetryDefault", settingTelemetry.checked); });
    if (settingCrosshair) settingCrosshair.addEventListener("change", () => { AudioFX.play("click"); updateSetting("showCrosshair", settingCrosshair.checked); });
    if (settingColliders) settingColliders.addEventListener("change", () => { AudioFX.play("click"); updateSetting("showColliders", settingColliders.checked); });
    if (settingReducedMotion) settingReducedMotion.addEventListener("change", () => { AudioFX.play("click"); updateSetting("reducedMotion", settingReducedMotion.checked); });
    if (settingResetProgress) settingResetProgress.addEventListener("click", (event) => {
      spawnClickRipple(settingResetProgress, event);
      if (!gameState.ui.resetArmed) {
        gameState.ui.resetArmed = true;
        settingResetProgress.textContent = "Confirm Reset?";
        settingResetProgress.classList.add("is-armed");
        AudioFX.play("pause");
      } else { AudioFX.play("click"); disarmResetProgressButton(); resetProgress(); }
      settingResetProgress.blur();
    });

    bindInteractiveButtonEffects(pauseBtnResume, () => navigateTo(SCREENS.PLAYING));
    bindInteractiveButtonEffects(pauseBtnRestart, () => resetCurrentLevel());
    bindInteractiveButtonEffects(pauseBtnLevels, () => navigateTo(SCREENS.LEVEL_SELECT));
    bindInteractiveButtonEffects(pauseBtnInstructions, () => navigateTo(SCREENS.INSTRUCTIONS));
    bindInteractiveButtonEffects(pauseBtnSettings, () => navigateTo(SCREENS.SETTINGS));
    bindInteractiveButtonEffects(pauseBtnMainMenu, () => navigateTo(SCREENS.MAIN_MENU));

    bindInteractiveButtonEffects(completeBtnNext, () => { const n = gameState.currentLevelIndex + 1; if (n < LEVEL_CATALOG.length) startLevel(n); else navigateTo(SCREENS.LEVEL_SELECT); });
    bindInteractiveButtonEffects(completeBtnReplay, () => resetCurrentLevel());
    bindInteractiveButtonEffects(completeBtnLevels, () => navigateTo(SCREENS.LEVEL_SELECT));
    bindInteractiveButtonEffects(completeBtnMainMenu, () => navigateTo(SCREENS.MAIN_MENU));

    bindInteractiveButtonEffects(exitBtnReturn, () => navigateTo(SCREENS.MAIN_MENU));
    bindInteractiveButtonEffects(exitBtnCloseTab, () => {
      try { globalScope.close(); } catch (_e) {}
      if (exitStatusNote) { exitStatusNote.textContent = "Browser security keeps user-opened tabs active — you may safely close this tab or return to the Main Menu."; exitStatusNote.hidden = false; }
    });

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(() => resizeCanvas());
      observer.observe(gameContainer);
    }
    globalScope.addEventListener("resize", resizeCanvas);
  }

  function bindHoldNudgeButton(button, dir) {
    if (!button) return;
    button.addEventListener("mouseenter", () => AudioFX.play("hover"));
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault(); spawnClickRipple(button, event); AudioFX.play("click");
      const level = gameState.activeLevel;
      if (level && gameState.screen === SCREENS.PLAYING && !gameState.tram.isDispatching) {
        const tower = level.towers[gameState.selectedTowerIndex];
        if (tower) {
          tower.offsetY = clamp(tower.offsetY + dir * 2.5, tower.minOffsetY, tower.maxOffsetY);
          checkAlignmentStateChange(level); syncCalibrationDock();
        }
      }
      gameState.input.dockNudgeDir = dir;
    });
    const clear = () => { if (gameState.input.dockNudgeDir === dir) gameState.input.dockNudgeDir = 0; };
    button.addEventListener("pointerup", clear);
    button.addEventListener("pointerleave", clear);
    button.addEventListener("pointercancel", clear);
    button.addEventListener("click", () => button.blur());
  }
  function bindHoldMarbleButton(button, action) {
    if (!button) return;
    button.addEventListener("mouseenter", () => AudioFX.play("hover"));
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault(); spawnClickRipple(button, event); AudioFX.play("click");
      if (!gameState.marbleReleased) { showToast("Release marble first [G]", "warning"); return; }
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput(action, true, "dock");
    });
    const clear = () => { if (globalScope.RollingMarble) globalScope.RollingMarble.setInput(action, false, "dock"); };
    button.addEventListener("pointerup", clear);
    button.addEventListener("pointerleave", clear);
    button.addEventListener("pointercancel", clear);
    button.addEventListener("click", () => button.blur());
  }

  function handleDiscreteKeyAction(code, isFocusedControl, shiftEvent) {
    if (code === "Escape") {
      if (gameState.ui.showControlsQuick) {
        gameState.ui.showControlsQuick = false;
        syncControlsQuickModal();
        AudioFX.play("click");
        return;
      }
      if (gameState.screen === SCREENS.PLAYING) { AudioFX.play("pause"); navigateTo(SCREENS.PAUSED); }
      else if (gameState.screen === SCREENS.PAUSED) { AudioFX.play("click"); navigateTo(SCREENS.PLAYING); }
      else if (gameState.screen === SCREENS.INSTRUCTIONS || gameState.screen === SCREENS.SETTINGS) { AudioFX.play("click"); navigateTo(gameState.returnScreen || SCREENS.MAIN_MENU); }
      else if (gameState.screen === SCREENS.LEVEL_SELECT || gameState.screen === SCREENS.EXIT) { AudioFX.play("click"); navigateTo(SCREENS.MAIN_MENU); }
      return;
    }

    // Phase 8 Requirement 9 + Phase 10: Support restarting with R across gameplay, pause, complete & failed screens
    if (code === "KeyR") {
      if (
        gameState.screen === SCREENS.PLAYING ||
        gameState.screen === SCREENS.PAUSED ||
        gameState.screen === SCREENS.LEVEL_COMPLETE ||
        gameState.screen === SCREENS.LEVEL_FAILED
      ) {
        resetCurrentLevel();
        return;
      }
    }

    if (code === "KeyP" || (code === "Space" && !isFocusedControl)) {
      if (gameState.screen === SCREENS.PLAYING || gameState.screen === SCREENS.PAUSED) togglePause();
      return;
    }

    if (code === "Slash" || code === "F1") {
      if (gameState.screen === SCREENS.PLAYING) {
        toggleControlsQuickModal();
        AudioFX.play("click");
      }
      return;
    }

    if (gameState.screen !== SCREENS.PLAYING) return;

    if (code === "KeyH") { toggleTelemetry(); return; }
    if (code === "KeyC") { const next = !gameState.settings.showColliders; updateSetting("showColliders", next); showToast(next ? "Collision bounds overlay enabled" : "Collision bounds overlay hidden", "success"); return; }

    const levelKeyMap = { Digit1: 0, Numpad1: 0, Digit2: 1, Numpad2: 1, Digit3: 2, Numpad3: 2, Digit4: 3, Numpad4: 3, Digit5: 4, Numpad5: 4 };
    if (Object.prototype.hasOwnProperty.call(levelKeyMap, code)) { loadLevel(levelKeyMap[code], { countAttempt: true }); return; }

    if (gameState.tram.isDispatching) return;

    const shift = Boolean(shiftEvent || gameState.input.keys.ShiftLeft || gameState.input.keys.ShiftRight);
    const hasDualMic = Boolean(gameState.activeLevel && Array.isArray(gameState.activeLevel.bridges) && gameState.activeLevel.bridges.length >= 2 && globalScope.Micrometer2);
    const selectedBridgeIdx = globalScope.AdjustableBridge && globalScope.AdjustableBridge.getSelectedIndex
      ? globalScope.AdjustableBridge.getSelectedIndex()
      : 0;
    const activeMic = (hasDualMic && selectedBridgeIdx === 1) ? globalScope.Micrometer2 : globalScope.Micrometer;
    const micDragging = Boolean(
      (globalScope.Micrometer && globalScope.Micrometer.isDragging && globalScope.Micrometer.isDragging()) ||
      (globalScope.Micrometer2 && globalScope.Micrometer2.isDragging && globalScope.Micrometer2.isDragging())
    );

    // Micrometer Shift+WASD / Arrows (blocked while mouse-dragging micrometer to prevent conflict)
    if (activeMic && shift && !micDragging) {
      if (code === "KeyA" || code === "ArrowLeft") { activeMic.coarseDecrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); return; }
      if (code === "KeyD" || code === "ArrowRight") { activeMic.coarseIncrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); return; }
      if (code === "KeyW" || code === "ArrowUp") { activeMic.fineIncrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); return; }
      if (code === "KeyS" || code === "ArrowDown") { activeMic.fineDecrease(); AudioFX.play("micrometerTick"); syncGameplayCalibrationUi(); return; }
    }

    // Conflict-free Bridge Controls: [ / ] cycle, - / = deck down/up, Q / E span, T / Y stiffness
    if (globalScope.AdjustableBridge && !shift && !(gameState.input.drag.active && gameState.input.drag.kind.startsWith("bridge-"))) {
      if (code === "BracketLeft") { globalScope.AdjustableBridge.selectBridge(-1); if (globalScope.Micrometer) globalScope.Micrometer.setBridgeIndex(hasDualMic ? 0 : null); syncGameplayCalibrationUi(); return; }
      if (code === "BracketRight") { globalScope.AdjustableBridge.selectBridge(1); if (globalScope.Micrometer) globalScope.Micrometer.setBridgeIndex(hasDualMic ? 0 : null); syncGameplayCalibrationUi(); return; }
      if (code === "Minus") { gameState.input.deckHoldDelay = 0.22; globalScope.AdjustableBridge.lowerDeck(); syncGameplayCalibrationUi(); return; }
      if (code === "Equal") { gameState.input.deckHoldDelay = 0.22; globalScope.AdjustableBridge.raiseDeck(); syncGameplayCalibrationUi(); return; }
      if (code === "KeyQ") { globalScope.AdjustableBridge.narrowSpan(); syncGameplayCalibrationUi(); return; }
      if (code === "KeyE") { globalScope.AdjustableBridge.widenSpan(); syncGameplayCalibrationUi(); return; }
      if (code === "KeyT") { globalScope.AdjustableBridge.stiffen(); syncBridgeDock(); return; }
      if (code === "KeyY") { globalScope.AdjustableBridge.loosen(); syncBridgeDock(); return; }
    }

    if (code === "KeyZ" && activeMic && !micDragging) {
      activeMic.resetToZero(); AudioFX.play("micrometerStop");
      syncGameplayCalibrationUi();
      showToast(hasDualMic ? `Micrometer M${selectedBridgeIdx === 1 ? 2 : 1} zeroed` : "Micrometer zeroed", "success"); return;
    }

    // Phase 8 Interactive Switches: X cycles switch, F toggles switch
    if (code === "KeyX" && globalScope.InteractiveSwitches) {
      const sw = globalScope.InteractiveSwitches.selectSwitch(1);
      if (sw) showToast(`Selected ${sw.code}: ${sw.name}`, "success");
      AudioFX.play("click");
      syncSwitchesDock();
      return;
    }
    if (code === "KeyF" && globalScope.InteractiveSwitches) {
      globalScope.InteractiveSwitches.toggleSelected();
      syncSwitchesDock();
      return;
    }

    // Marble Direct Controls: J/L roll, I hop, G release, B reset, M Drive Mode
    if (code === "KeyG" && !shift) { releaseMarble(); return; }
    if (code === "KeyB") { resetMarble(); return; }
    if (code === "KeyJ") {
      if (!gameState.marbleReleased) { showToast("Release marble first [G]", "warning"); return; }
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput("left", true, "keyJ");
      return;
    }
    if (code === "KeyL") {
      if (!gameState.marbleReleased) { showToast("Release marble first [G]", "warning"); return; }
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput("right", true, "keyL");
      return;
    }
    if (code === "KeyI") {
      if (!gameState.marbleReleased) { showToast("Release marble first [G]", "warning"); return; }
      if (globalScope.RollingMarble) globalScope.RollingMarble.hopOnce();
      return;
    }
    if (code === "KeyM") {
      if (globalScope.RollingMarble) {
        const next = !globalScope.RollingMarble.isDriveMode();
        globalScope.RollingMarble.setDriveMode(next);
        if (!next) {
          globalScope.RollingMarble.setInput("left", false, "drive");
          globalScope.RollingMarble.setInput("right", false, "drive");
          globalScope.RollingMarble.setInput("hop", false, "drive");
          globalScope.RollingMarble.setInput("brake", false, "drive");
        }
        syncMarbleDock();
        syncActiveDockHighlight();
        showToast(next ? "Drive Mode ON — WASD rolls marble" : "Drive Mode OFF — WASD adjusts towers", "success");
      }
      return;
    }

    if (code === "Enter" && !isFocusedControl) { dispatchTram(); return; }
    if (code === "KeyK" && !shift) {
      commitBridgeCalibration();
      return;
    }

    const inDriveMode = globalScope.RollingMarble && globalScope.RollingMarble.isDriveMode();
    if (inDriveMode) return;

    const level = gameState.activeLevel;
    if (level && level.towers.length > 0 && !shift && !(gameState.input.drag.active && gameState.input.drag.kind === "tower")) {
      if (code === "ArrowRight" || code === "KeyD") { cycleSelectedTower(1); return; }
      if (code === "ArrowLeft" || code === "KeyA") { cycleSelectedTower(-1); return; }
    }
  }

  // --- Update ----------------------------------------------------------
  function getDisplayLevel() {
    if (gameState.screen === SCREENS.LEVEL_SELECT && gameState.previewLevel) return gameState.previewLevel;
    return gameState.activeLevel;
  }
  function updateWeatherParticles(level, dt) {
    const env = level.environment;
    const count = gameState.scenery.activeWeatherCount;
    if (count <= 0 || gameState.settings.reducedMotion) return;
    const pool = gameState.scenery.weatherPool;
    const windDir = env.windDirection || 1;
    const windSpeed = env.windSpeedMs || 2;
    const isStorm = env.weatherType === "storm";
    const isFlurries = env.weatherType === "flurries";
    const isMist = env.weatherType === "mist";
    const baseVx = windDir * (14 + windSpeed * (isStorm ? 15 : 5));
    const baseVy = isStorm ? 145 : isFlurries ? 42 : isMist ? 6 : 12;
    for (let i = 0; i < count; i += 1) {
      const p = pool[i];
      p.x += baseVx * p.speedScale * dt;
      p.y += baseVy * p.speedScale * dt;
      if (p.x > CONFIG.LOGICAL_WIDTH + 20) p.x = -20; else if (p.x < -20) p.x = CONFIG.LOGICAL_WIDTH + 20;
      if (p.y > CONFIG.LOGICAL_HEIGHT + 12) p.y = -12; else if (p.y < -12) p.y = CONFIG.LOGICAL_HEIGHT + 12;
    }
  }
  function updateStructuresSway(level) {
    const t = gameState.time.elapsed;
    const reduced = gameState.settings.reducedMotion;
    const damperFactor = globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn() ? 0.15 : 1.0;
    const windFactor = (1 + (level.environment.windSpeedMs || 2) * 0.08) * damperFactor;
    (level.platforms || []).forEach((plat) => {
      const sway = reduced ? 0 : Math.sin(t * 1.7 + (plat.swayPhase || 0)) * (plat.swayAmplitude || 1) * windFactor * 0.55;
      plat.swayY = sway; plat.currentY = plat.baseY + sway;
    });
    (level.bridges || []).forEach((bridge) => {
      if (globalScope.WindSystem && globalScope.WindSystem.isActive && globalScope.WindSystem.isActive()) {
        return;
      }
      bridge.swayY = reduced ? 0 : Math.sin(t * 2.1 + (bridge.swayPhase || 0)) * (bridge.swayAmplitude || 1.2) * windFactor * 0.5;
    });
  }
  function getActiveTramProgress(spanCount) {
    if (gameState.screen === SCREENS.PLAYING || gameState.screen === SCREENS.PAUSED) return gameState.tram.isDispatching ? gameState.tram.dispatchProgress : gameState.tram.spanProgress / spanCount;
    if (gameState.screen === SCREENS.LEVEL_COMPLETE) return 0.94;
    return gameState.tram.menuProgress;
  }
  function updateTramWorldPose(level) {
    const anchors = getCableAnchors(level);
    const spans = buildCableSpans(anchors, level.cable.sagFactor);
    if (spans.length === 0) return spans;
    const totalProgress = getActiveTramProgress(spans.length);
    const point = evalCablePathPoint(spans, totalProgress);
    gameState.tram.worldX = point.x; gameState.tram.worldY = point.y; gameState.tram.cableAngle = point.angle;
    return spans;
  }
  function update(dt) {
    const level = getDisplayLevel();
    if (!level) return;
    if (gameState.input.mouse.clickPulse > 0) gameState.input.mouse.clickPulse = Math.max(0, gameState.input.mouse.clickPulse - dt * 2.4);
    if (gameState.isPaused || gameState.screen === SCREENS.PAUSED) return;

    gameState.time.elapsed += dt;
    const wheelSpeed = gameState.tram.isDispatching ? 2.1 : 0.7;
    gameState.scenery.wheelAngle = (gameState.scenery.wheelAngle + dt * wheelSpeed) % (Math.PI * 2);
    const windSwayBias = globalScope.WindSystem && globalScope.WindSystem.isActive && globalScope.WindSystem.isActive()
      ? (globalScope.WindSystem.getState().signedSpeedMs / 17.5) * 0.14
      : 0;
    const windFactor = level.environment.windSpeedMs * 0.0045;
    gameState.tram.swayAngle = gameState.settings.reducedMotion ? 0 : windSwayBias + Math.sin(gameState.time.elapsed * 1.9) * (0.018 + windFactor);
    const windDir = globalScope.WindSystem && globalScope.WindSystem.isActive && globalScope.WindSystem.isActive()
      ? globalScope.WindSystem.getState().direction
      : (level.environment.windDirection || 1);
    const liveWindSpeed = globalScope.WindSystem && globalScope.WindSystem.isActive && globalScope.WindSystem.isActive()
      ? globalScope.WindSystem.getState().speedMs
      : (level.environment.windSpeedMs || 2);
    const windBoost = 1 + liveWindSpeed * 0.14;
    if (!gameState.settings.reducedMotion) {
      gameState.scenery.clouds.forEach((cloud) => {
        cloud.x += cloud.speed * windBoost * windDir * dt;
        if (cloud.x > CONFIG.LOGICAL_WIDTH + 140) cloud.x = -140;
        else if (cloud.x < -140) cloud.x = CONFIG.LOGICAL_WIDTH + 140;
      });
    }
    updateWeatherParticles(level, dt);
    updateStructuresSway(level);

    const damperOn = Boolean(globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn());
    const bridgeDragging = Boolean(gameState.input.drag.active && gameState.input.drag.kind.startsWith("bridge-"));
    const towerDragging = Boolean(gameState.input.drag.active && gameState.input.drag.kind === "tower");
    const mic1Dragging = Boolean(globalScope.Micrometer && globalScope.Micrometer.isDragging && globalScope.Micrometer.isDragging());
    const mic2Dragging = Boolean(globalScope.Micrometer2 && globalScope.Micrometer2.isDragging && globalScope.Micrometer2.isDragging());

    if (gameState.input.deckHoldDelay > 0) {
      gameState.input.deckHoldDelay = Math.max(0, gameState.input.deckHoldDelay - dt);
    }

    if (globalScope.WindSystem && gameState.screen === SCREENS.PLAYING) {
      globalScope.WindSystem.update(dt);
    }

    if (globalScope.MirrorSystem && gameState.screen === SCREENS.PLAYING) {
      globalScope.MirrorSystem.update(dt);
    }

    if (globalScope.InteractiveSwitches && gameState.screen === SCREENS.PLAYING) {
      globalScope.InteractiveSwitches.update(dt, { marbleReleased: gameState.marbleReleased });
    }

    if (globalScope.AdjustableBridge && gameState.screen === SCREENS.PLAYING) {
      const shift = gameState.input.keys.ShiftLeft || gameState.input.keys.ShiftRight;
      const deckHoldReady = gameState.input.deckHoldDelay <= 0;
      globalScope.AdjustableBridge.update(dt, {
        holdUp: !shift && !bridgeDragging && deckHoldReady && gameState.input.keys.Equal,
        holdDown: !shift && !bridgeDragging && deckHoldReady && gameState.input.keys.Minus,
        dragActive: bridgeDragging,
        damperActive: damperOn
      });
      syncBridgeDock();
    }
    if (globalScope.Micrometer && gameState.screen === SCREENS.PLAYING) {
      const shift = gameState.input.keys.ShiftLeft || gameState.input.keys.ShiftRight;
      const hasDualMic = Boolean(level && Array.isArray(level.bridges) && level.bridges.length >= 2 && globalScope.Micrometer2);
      const selBridgeIdx = globalScope.AdjustableBridge && globalScope.AdjustableBridge.getSelectedIndex
        ? globalScope.AdjustableBridge.getSelectedIndex()
        : 0;
      const keysToMic1 = !hasDualMic || selBridgeIdx !== 1;
      globalScope.Micrometer.update(dt, {
        coarseUp: keysToMic1 && !mic1Dragging && shift && (gameState.input.keys.KeyD || gameState.input.keys.ArrowRight),
        coarseDown: keysToMic1 && !mic1Dragging && shift && (gameState.input.keys.KeyA || gameState.input.keys.ArrowLeft),
        fineUp: keysToMic1 && !mic1Dragging && shift && (gameState.input.keys.KeyW || gameState.input.keys.ArrowUp),
        fineDown: keysToMic1 && !mic1Dragging && shift && (gameState.input.keys.KeyS || gameState.input.keys.ArrowDown)
      });
      if (hasDualMic && globalScope.Micrometer2) {
        const keysToMic2 = selBridgeIdx === 1;
        globalScope.Micrometer2.update(dt, {
          coarseUp: keysToMic2 && !mic2Dragging && shift && (gameState.input.keys.KeyD || gameState.input.keys.ArrowRight),
          coarseDown: keysToMic2 && !mic2Dragging && shift && (gameState.input.keys.KeyA || gameState.input.keys.ArrowLeft),
          fineUp: keysToMic2 && !mic2Dragging && shift && (gameState.input.keys.KeyW || gameState.input.keys.ArrowUp),
          fineDown: keysToMic2 && !mic2Dragging && shift && (gameState.input.keys.KeyS || gameState.input.keys.ArrowDown)
        });
      }
      syncGameplayCalibrationUi();
    }

    if (gameState.screen !== SCREENS.PLAYING && gameState.screen !== SCREENS.LEVEL_COMPLETE) {
      if (!gameState.settings.reducedMotion) {
        const minMenuX = gameState.screen === SCREENS.MAIN_MENU ? 0.54 : 0.08;
        gameState.tram.menuProgress += gameState.tram.menuDirection * CONFIG.MENU_TRAM_SPEED * dt;
        if (gameState.tram.menuProgress >= 0.92) { gameState.tram.menuProgress = 0.92; gameState.tram.menuDirection = -1; }
        else if (gameState.tram.menuProgress <= minMenuX) { gameState.tram.menuProgress = minMenuX; gameState.tram.menuDirection = 1; }
      }
      updateTramWorldPose(level);
      syncLevelColliders(level, gameState.tram);
      return;
    }

    if (gameState.screen !== SCREENS.PLAYING) { updateTramWorldPose(level); syncLevelColliders(level, gameState.tram); return; }

    if (gameState.tram.isDispatching) {
      gameState.tram.dispatchProgress += CONFIG.DISPATCH_SPEED * dt;
      if (gameState.tram.dispatchProgress >= 0.95) {
        gameState.tram.dispatchProgress = 0.95;
        gameState.tram.isDispatching = false;
        completeCurrentLevel();
      }
      updateTramWorldPose(level);
      syncLevelColliders(level, gameState.tram);
      return;
    }

    gameState.levelTimerSeconds += dt;
    if (
      gameState.timeRemainingSeconds != null &&
      !gameState.destinationReached &&
      !gameState.tram.isDispatching
    ) {
      gameState.timeRemainingSeconds = Math.max(0, gameState.timeRemainingSeconds - dt);
      if (gameState.timeRemainingSeconds <= 0) {
        failCurrentLevel("Time Expired", "180-second Sector timer expired before reaching Summit Goal.");
        return;
      }
    }
    const inDriveMode = globalScope.RollingMarble && globalScope.RollingMarble.isDriveMode();
    const shiftHeld = gameState.input.keys.ShiftLeft || gameState.input.keys.ShiftRight;
    if (!inDriveMode && !shiftHeld && !towerDragging) {
      const tower = level.towers[gameState.selectedTowerIndex];
      if (tower) {
        const keys = gameState.input.keys;
        let moveY = gameState.input.dockNudgeDir || 0;
        if (keys.ArrowUp || keys.KeyW) moveY -= 1;
        if (keys.ArrowDown || keys.KeyS) moveY += 1;
        if (moveY !== 0) {
          tower.offsetY = clamp(tower.offsetY + clamp(moveY, -1, 1) * CONFIG.TOWER_ADJUST_SPEED * dt, tower.minOffsetY, tower.maxOffsetY);
          checkAlignmentStateChange(level);
          syncCalibrationDock();
        }
      }
    }

    if (globalScope.RollingMarble && globalScope.RollingMarble.update && gameState.marbleReleased) {
      const mb = globalScope.RollingMarble.getSnapshot();
      if (!gameState.destinationReached && inDriveMode && mb.grounded && !shiftHeld) {
        const keys = gameState.input.keys;
        if (keys.KeyW || keys.ArrowUp) globalScope.RollingMarble.hopOnce();
      }
      globalScope.RollingMarble.update(dt);
      syncMarbleDock();
    }

    // Phase 9: Update celebration particles & evaluate Destination completion
    updateCelebrationParticles(dt);
    if (gameState.destinationReached) {
      gameState.destinationCompleteTimer -= dt;
      if (gameState.destinationCompleteTimer <= 0) {
        gameState.destinationReached = false;
        completeCurrentLevel();
        return;
      }
    } else if (
      gameState.marbleReleased &&
      level.destination &&
      globalScope.RollingMarble &&
      canReleaseMarble() &&
      (!level.mirrors || level.mirrors.length === 0 || !globalScope.MirrorSystem || globalScope.MirrorSystem.isAligned())
    ) {
      const mb = globalScope.RollingMarble.getSnapshot();
      const dest = level.destination;
      const dxMin = dest.x1 != null ? dest.x1 + 6 : dest.x - dest.radius;
      const dxMax = dest.x2 != null ? dest.x2 + 12 : dest.x + dest.radius;
      if (mb && !mb.isDead && mb.x >= dxMin && mb.x <= dxMax && Math.abs(mb.y + mb.radius - dest.y) <= 32) {
        gameState.destinationReached = true;
        gameState.destinationCompleteTimer = 0.85;
        if (globalScope.RollingMarble.captureAtGoal) {
          globalScope.RollingMarble.captureAtGoal(dest.x);
        }
        spawnDestinationBurst(dest.x, dest.y - 16);
        AudioFX.play("complete");
        showToast("Destination reached! Calibration Complete!", "success");
        syncGameplayCalibrationUi();
      }
    }

    updateTramWorldPose(level);
    syncLevelColliders(level, gameState.tram);
  }

  function spawnDestinationBurst(cx, cy) {
    if (gameState.settings.reducedMotion) return;
    const colors = ["#10b981", "#38bdf8", "#fbbf24", "#a7f3d0"];
    for (let i = 0; i < 32; i += 1) {
      const ang = (i / 32) * Math.PI * 2 + (i % 3) * 0.14;
      const spd = 75 + ((i * 37) % 130);
      gameState.celebrationParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        life: 0.9,
        maxLife: 0.9,
        size: 2.5 + (i % 3),
        color: colors[i % colors.length]
      });
    }
  }
  function updateCelebrationParticles(dt) {
    const list = gameState.celebrationParticles;
    if (!list || list.length === 0) return;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  // --- Render ----------------------------------------------------------
  function render() {
    ctx.setTransform(gameState.viewport.scaleX, 0, 0, gameState.viewport.scaleY, 0, 0);
    ctx.clearRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    const level = getDisplayLevel();
    if (!level) { renderMissingLevelsFallback(); return; }
    const isGameplay = gameState.screen === SCREENS.PLAYING || gameState.screen === SCREENS.PAUSED;
    if (LayerCache.ensureBaked(level)) {
      ctx.drawImage(LayerCache.getFarCanvas(), 0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
      renderDriftingClouds(ctx, level);
      ctx.drawImage(LayerCache.getMidGroundCanvas(), 0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    } else {
      paintSkyAndSun(ctx, level); paintDistantPeaks(ctx, level); paintMidFarRidge(ctx, level);
      renderDriftingClouds(ctx, level);
      paintMidgroundRidge(ctx, level); paintAtmosphericMist(ctx, level);
      paintForegroundTerrain(ctx, level); paintStaticSceneryProps(ctx, level);
    }
    renderDynamicSceneryProps(level);

    const interactionState = {
      hoverTarget: gameState.ui.hoverTarget,
      activeDrag: gameState.input.drag.active ? gameState.input.drag : null,
      damperOn: Boolean(globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn()),
      laserGuideOn: Boolean(globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isLaserGuideOn()),
      canRelease: canReleaseMarble(),
      calibrationReady: isCalibrationLiveReady(),
      marbleReleased: gameState.marbleReleased,
      tutorialHighlight: isGameplay && gameState.ui.tutorialVisible ? gameState.ui.tutorialHighlight : "",
      elapsed: gameState.time.elapsed
    };

    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.render) {
      globalScope.AdjustableBridge.render(ctx, isGameplay, interactionState);
    } else {
      renderBridges(level);
    }
    renderPlatforms(level);
    renderDestination(level, isGameplay, interactionState);
    renderTramwayStations(level);
    renderSupportTowers(level, isGameplay, interactionState);
    renderCablesAndCabin(level);
    if (globalScope.MirrorSystem && globalScope.MirrorSystem.render) {
      globalScope.MirrorSystem.render(ctx, isGameplay, interactionState);
    }
    if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.render) {
      globalScope.InteractiveSwitches.render(ctx, isGameplay, interactionState);
    }
    renderWeatherParticles(level);
    if (globalScope.WindSystem && globalScope.WindSystem.render) {
      globalScope.WindSystem.render(ctx, isGameplay);
    }
    if (isGameplay) renderRouteHints(level);
    if (isGameplay && globalScope.RollingMarble && globalScope.RollingMarble.render) globalScope.RollingMarble.render(ctx);
    renderCelebrationParticles();
    if (isGameplay && gameState.settings.showColliders) renderColliderOverlay(level);
    if (gameState.screen === SCREENS.PLAYING) renderInteractiveOverlay();
    if (isGameplay && gameState.ui.showTelemetry) renderTelemetryCard(level);
  }
  function renderMissingLevelsFallback() {
    ctx.fillStyle = "#122133"; ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    ctx.fillStyle = "#f8fafc"; ctx.font = "600 22px Segoe UI, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Unable to load level definitions (levels/levels.js).", CONFIG.LOGICAL_WIDTH / 2, CONFIG.LOGICAL_HEIGHT / 2);
  }
  // --- Background painters (unchanged from Phase 6) ---
  function paintSkyAndSun(c, level) {
    const env = level.environment;
    const g = c.createLinearGradient(0, 0, 0, CONFIG.LOGICAL_HEIGHT * 0.8);
    g.addColorStop(0, env.skyTop); g.addColorStop(0.56, env.skyMid); g.addColorStop(1, env.skyBottom);
    c.fillStyle = g; c.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    if (env.horizonGlowColor) {
      const hg = c.createLinearGradient(0, CONFIG.LOGICAL_HEIGHT * 0.35, 0, CONFIG.LOGICAL_HEIGHT * 0.78);
      hg.addColorStop(0, "rgba(255,255,255,0)"); hg.addColorStop(0.65, env.horizonGlowColor); hg.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = hg; c.fillRect(0, CONFIG.LOGICAL_HEIGHT * 0.35, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT * 0.43);
    }
    const sunX = env.sunX || 240, sunY = env.sunY || 148, sunR = env.sunRadius || 170;
    const glow = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, sunR);
    glow.addColorStop(0, env.sunColor); glow.addColorStop(0.28, "rgba(255, 230, 185, 0.28)"); glow.addColorStop(1, "rgba(255, 230, 185, 0)");
    c.fillStyle = glow; c.beginPath(); c.arc(sunX, sunY, sunR, 0, Math.PI * 2); c.fill();
  }
  function paintDistantPeaks(c, level) {
    const env = level.environment;
    const peaks = env.farPeaks || [
      { x: -40, y: 490 }, { x: 135, y: 245 }, { x: 295, y: 375 }, { x: 470, y: 205 },
      { x: 645, y: 345 }, { x: 830, y: 185 }, { x: 1005, y: 325 }, { x: 1185, y: 155 }, { x: 1330, y: 310 }
    ];
    c.fillStyle = env.farPeakColor;
    c.beginPath(); c.moveTo(0, CONFIG.LOGICAL_HEIGHT); peaks.forEach((p) => c.lineTo(p.x, p.y)); c.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT); c.closePath(); c.fill();
    if (env.farPeakShadeColor) {
      c.fillStyle = env.farPeakShadeColor;
      for (let i = 1; i < peaks.length - 1; i += 2) {
        const a = peaks[i], n = peaks[i + 1];
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(n.x, n.y); c.lineTo(a.x + 12, CONFIG.LOGICAL_HEIGHT); c.closePath(); c.fill();
      }
    }
    const caps = env.snowSummits || [];
    c.fillStyle = env.snowCapColor;
    caps.forEach((cap) => {
      c.beginPath(); c.moveTo(cap.apexX, cap.apexY); c.lineTo(cap.leftX, cap.leftY);
      c.lineTo(cap.apexX - 10, cap.leftY - 12); c.lineTo(cap.apexX + 12, cap.rightY + 8);
      c.lineTo(cap.rightX, cap.rightY); c.closePath(); c.fill();
    });
  }
  function paintMidFarRidge(c, level) {
    const env = level.environment;
    if (!env.midFarRidge || env.midFarRidge.length === 0) return;
    c.fillStyle = env.midFarRidgeColor || env.midRidgeColor;
    c.beginPath(); c.moveTo(0, CONFIG.LOGICAL_HEIGHT);
    env.midFarRidge.forEach((p) => c.lineTo(p.x, p.y));
    c.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT); c.closePath(); c.fill();
  }
  function paintMidgroundRidge(c, level) {
    const env = level.environment;
    const ridge = env.midRidge || [
      { x: 0, y: 470 }, { x: 190, y: 405 }, { x: 375, y: 455 }, { x: 560, y: 365 },
      { x: 760, y: 420 }, { x: 965, y: 315 }, { x: 1140, y: 270 }, { x: 1280, y: 245 }
    ];
    c.fillStyle = env.midRidgeColor;
    c.beginPath(); c.moveTo(0, CONFIG.LOGICAL_HEIGHT); ridge.forEach((p) => c.lineTo(p.x, p.y)); c.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT); c.closePath(); c.fill();
    const step = env.treeDensity || 26;
    c.fillStyle = env.treeColor || env.midRidgeColor;
    for (let x = 24; x < CONFIG.LOGICAL_WIDTH; x += step) {
      const y = getTerrainYAt(ridge, x);
      drawPineSilhouette(c, x, y + 3, 14 + ((x * 17) % 14));
    }
  }
  function drawPineSilhouette(c, x, baseY, h) {
    const hw = h * 0.36;
    c.beginPath(); c.moveTo(x, baseY - h); c.lineTo(x - hw, baseY); c.lineTo(x + hw, baseY); c.closePath(); c.fill();
  }
  function paintAtmosphericMist(c, level) {
    const env = level.environment;
    if (!env.mistColor) return;
    const my = env.mistY || 490, mh = env.mistHeight || 120;
    const g = c.createLinearGradient(0, my, 0, my + mh);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, env.mistColor); g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, my, CONFIG.LOGICAL_WIDTH, mh);
  }
  function paintForegroundTerrain(c, level) {
    const env = level.environment, pts = level.terrainPoints;
    const g = c.createLinearGradient(0, 170, 0, CONFIG.LOGICAL_HEIGHT);
    g.addColorStop(0, env.terrainTopColor); g.addColorStop(1, env.terrainBottomColor);
    c.fillStyle = g; c.beginPath(); c.moveTo(0, CONFIG.LOGICAL_HEIGHT);
    pts.forEach((p) => c.lineTo(p.x, p.y)); c.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT); c.closePath(); c.fill();
    if (env.rockAccentColor) {
      c.fillStyle = env.rockAccentColor;
      for (let i = 0; i < pts.length - 1; i += 1) {
        const p1 = pts[i], p2 = pts[i + 1];
        if (Math.abs(p2.y - p1.y) > 22) {
          c.beginPath(); c.moveTo(p1.x, p1.y); c.lineTo(p2.x, p2.y);
          c.lineTo(p2.x, CONFIG.LOGICAL_HEIGHT); c.lineTo((p1.x + p2.x) * 0.5, CONFIG.LOGICAL_HEIGHT); c.closePath(); c.fill();
        }
      }
    }
    c.strokeStyle = env.terrainRimColor || "rgba(226, 240, 250, 0.38)";
    c.lineWidth = env.snowRimThickness || 3; c.lineJoin = "round";
    c.beginPath();
    pts.forEach((p, i) => { if (i === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y); });
    c.stroke();
  }
  function paintStaticSceneryProps(c, level) {
    (level.sceneryProps || []).forEach((prop) => {
      if (prop.kind === "stream") {
        const w = prop.width || 90;
        const g = c.createLinearGradient(prop.x - w * 0.5, prop.y, prop.x + w * 0.5, prop.y + 12);
        g.addColorStop(0, "rgba(56, 189, 248, 0.15)"); g.addColorStop(0.5, "rgba(125, 211, 252, 0.52)"); g.addColorStop(1, "rgba(56, 189, 248, 0.15)");
        c.fillStyle = g; c.beginPath(); c.ellipse(prop.x, prop.y + 4, w * 0.5, 6, 0, 0, Math.PI * 2); c.fill();
      } else if (prop.kind === "pine-cluster") {
        const count = prop.count || 3, scale = prop.scale || 1;
        c.fillStyle = level.environment.treeColor || "#162c3a";
        for (let i = 0; i < count; i += 1) {
          const offX = (i - (count - 1) * 0.5) * 16 * scale;
          const px = prop.x + offX, py = getTerrainYAt(level.terrainPoints, px) + 2;
          const h = (24 + (i % 2) * 8) * scale;
          drawPineSilhouette(c, px, py, h);
          drawPineSilhouette(c, px, py - h * 0.35, h * 0.72);
        }
      } else if (prop.kind === "chalet") {
        const s = prop.scale || 1;
        c.fillStyle = prop.wallColor || "#8b5a2b"; c.fillRect(prop.x - 18 * s, prop.y - 24 * s, 36 * s, 24 * s);
        c.fillStyle = prop.roofColor || "#c0392b";
        c.beginPath(); c.moveTo(prop.x - 24 * s, prop.y - 24 * s); c.lineTo(prop.x, prop.y - 40 * s); c.lineTo(prop.x + 24 * s, prop.y - 24 * s); c.closePath(); c.fill();
        c.fillStyle = "#ffe08a"; c.fillRect(prop.x - 6 * s, prop.y - 18 * s, 10 * s, 10 * s);
      } else if (prop.kind === "boulder") {
        const r = prop.radius || 12;
        c.fillStyle = prop.color || "#5b6670";
        c.beginPath(); c.ellipse(prop.x, prop.y - r * 0.55, r, r * 0.7, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "rgba(20,30,40,0.45)"; c.lineWidth = 1; c.stroke();
      } else if (prop.kind === "beacon") {
        const h = prop.height || 26;
        c.fillStyle = "#f59e0b"; c.fillRect(prop.x - 6, prop.y - h, 12, h);
        c.fillStyle = "#ef4444"; c.beginPath(); c.arc(prop.x, prop.y - h - 4, 4, 0, Math.PI * 2); c.fill();
      }
    });
  }
  function renderDynamicSceneryProps(level) {
    if (!level || !Array.isArray(level.sceneryProps)) return;
    const t = gameState.time.elapsed;
    level.sceneryProps.forEach((prop) => {
      if (prop.kind !== "stream") return;
      const w = prop.width || 110;
      ctx.save();
      ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i += 1) {
        const phase = (t * 0.9 + i * 0.33) % 1;
        const rx = prop.x - w * 0.32 + phase * w * 0.64;
        const ry = prop.y + 3 + (i - 1) * 2.5;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.65;
        ctx.beginPath();
        ctx.moveTo(rx - 10, ry);
        ctx.lineTo(rx + 10, ry);
        ctx.stroke();
      }
      ctx.restore();
    });
  }
  function renderDestination(level, isGameplay, interactionState) {
    const dest = level && level.destination;
    if (!dest) return;
    const x1 = dest.x1 != null ? dest.x1 : dest.x - dest.radius;
    const x2 = dest.x2 != null ? dest.x2 : dest.x + dest.radius;
    const padW = x2 - x1;
    const y = dest.y;
    const t = gameState.time.elapsed;
    const ready = Boolean(interactionState && (interactionState.canRelease || interactionState.marbleReleased));
    const arrived = Boolean(gameState.destinationReached);
    const accent = arrived ? "#10b981" : ready ? "#10b981" : "#f59e0b";

    ctx.save();
    // Receiving pad base deck
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x1, y - 5, padW, 8);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(x1, y - 5, padW, 8);

    // Checkered target zone inlays
    const cells = 6;
    const cellW = (padW - 14) / cells;
    for (let i = 0; i < cells; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? accent : "rgba(226, 232, 240, 0.25)";
      ctx.globalAlpha = arrived ? 0.9 : 0.62;
      ctx.fillRect(x1 + 4 + i * cellW, y - 4, cellW, 4);
    }
    ctx.globalAlpha = 1;

    // Cushioned end-stop bumper on the right side
    ctx.fillStyle = "#334155";
    ctx.fillRect(x2 - 8, y - 22, 8, 22);
    ctx.fillStyle = accent;
    ctx.fillRect(x2 - 11, y - 19, 3, 15);

    // Goal archway & pennant flag
    const flagX = x2 - 4;
    const flagTopY = y - 58;
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(flagX, y - 22);
    ctx.lineTo(flagX, flagTopY);
    ctx.stroke();

    const wave = gameState.settings.reducedMotion ? 0 : Math.sin(t * 4.2) * 3;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(flagX, flagTopY);
    ctx.lineTo(flagX - 28, flagTopY + 8 + wave);
    ctx.lineTo(flagX, flagTopY + 17);
    ctx.closePath();
    ctx.fill();

    // Pulsing beacon ring during gameplay
    if (isGameplay) {
      const pulse = gameState.settings.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 4.5);
      ctx.strokeStyle = accent;
      ctx.lineWidth = arrived ? 2.6 : 1.6;
      ctx.globalAlpha = arrived ? 0.9 : 0.35 + pulse * 0.45;
      ctx.beginPath();
      ctx.arc(dest.x, y - 14, 20 + pulse * 5, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      const label = arrived ? "GOAL REACHED ✓" : dest.label || "SUMMIT GOAL";
      ctx.font = "700 9.5px 'Consolas', monospace";
      const tw = ctx.measureText(label).width + 12;
      ctx.fillStyle = "rgba(10, 19, 31, 0.88)";
      ctx.beginPath();
      ctx.roundRect(dest.x - tw * 0.5, y - 48, tw, 16, 4);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = arrived ? "#a7f3d0" : "#e2e8f0";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, dest.x, y - 40);
    }
    ctx.restore();
  }
  function renderRouteHints(level) {
    if (!level || !Array.isArray(level.routeHints) || level.routeHints.length === 0) return;
    ctx.save();
    level.routeHints.forEach((hint) => {
      const hx = hint.x;
      const hy = hint.y != null ? hint.y - 42 : getTerrainYAt(level.terrainPoints, hx) - 42;
      const text = hint.text || "HOP [I] !";
      ctx.font = "800 10px 'Consolas', monospace";
      const tw = ctx.measureText(text).width + 14;
      ctx.fillStyle = "rgba(12, 24, 38, 0.9)";
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(hx - tw * 0.5, hy - 10, tw, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fde68a";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, hx, hy - 1);
      // Downward pointer arrow toward jump zone
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(hx, hy + 10);
      ctx.lineTo(hx, hy + 20);
      ctx.moveTo(hx - 4, hy + 16);
      ctx.lineTo(hx, hy + 21);
      ctx.lineTo(hx + 4, hy + 16);
      ctx.stroke();
    });
    ctx.restore();
  }
  function renderCelebrationParticles() {
    const list = gameState.celebrationParticles;
    if (!list || list.length === 0) return;
    ctx.save();
    list.forEach((p) => {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
  function renderDriftingClouds(c, level) {
    const clouds = gameState.scenery.clouds;
    const windDir = level.environment.windDirection || 1;
    clouds.forEach((cloud) => {
      c.save(); c.globalAlpha = cloud.alpha;
      const px = cloud.x, py = cloud.y, s = cloud.scale;
      c.fillStyle = "rgba(255,255,255,0.85)";
      c.beginPath();
      c.ellipse(px, py, 42 * s, 16 * s, 0, 0, Math.PI * 2);
      c.ellipse(px + 30 * s, py + 4 * s, 30 * s, 12 * s, 0, 0, Math.PI * 2);
      c.ellipse(px - 28 * s, py + 6 * s, 26 * s, 11 * s, 0, 0, Math.PI * 2);
      c.fill(); c.restore();
    });
  }
  function renderBridges(level) {
    (level.bridges || []).forEach((bridge) => {
      const y1 = bridge.y1 + bridge.swayY, y2 = bridge.y2 + bridge.swayY;
      const sag = bridge.sag || 0;
      const midX = (bridge.x1 + bridge.x2) * 0.5;
      const midY = (y1 + y2) * 0.5 + sag;
      ctx.strokeStyle = bridge.railColor || "#94a3b8"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bridge.x1, y1 - 18); ctx.quadraticCurveTo(midX, midY - 18, bridge.x2, y2 - 18); ctx.moveTo(bridge.x1, y1 - 10); ctx.quadraticCurveTo(midX, midY - 10, bridge.x2, y2 - 10); ctx.stroke();
      const steps = Math.max(6, Math.floor((bridge.x2 - bridge.x1) / 14));
      ctx.fillStyle = bridge.plankColor || "#8b5e34";
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const px = bridge.x1 + (bridge.x2 - bridge.x1) * t;
        const py = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2;
        ctx.fillRect(px - 5, py - 2, 10, 4);
      }
    });
  }
  function renderPlatforms(level) {
    (level.platforms || []).forEach((plat) => {
      const x = plat.currentX - plat.width * 0.5, y = plat.currentY;
      ctx.fillStyle = plat.color || "rgba(40,60,80,0.85)"; ctx.fillRect(x, y, plat.width, plat.height);
      ctx.strokeStyle = "rgba(148,163,184,0.8)"; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, plat.width, plat.height);
    });
  }
  function renderTramwayStations(level) {
    const draw = (station, isBase) => {
      const x = station.x - station.width * 0.5, y = station.groundY - station.height;
      ctx.fillStyle = "#2c3e50"; ctx.fillRect(x, y, station.width, station.height);
      ctx.fillStyle = "#1a252f"; ctx.fillRect(x - 4, y - 8, station.width + 8, 8);
      ctx.save(); ctx.translate(station.bullwheelX, station.bullwheelY); ctx.rotate(gameState.scenery.wheelAngle * (isBase ? 1 : -1));
      ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, station.bullwheelRadius, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-station.bullwheelRadius, 0); ctx.lineTo(station.bullwheelRadius, 0);
      ctx.moveTo(0, -station.bullwheelRadius); ctx.lineTo(0, station.bullwheelRadius); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#7dd3fc";
      for (let i = 0; i < 3; i += 1) ctx.fillRect(x + 10 + i * 20, y + 14, 12, 10);
    };
    draw(level.stations.base, true); draw(level.stations.summit, false);
  }
  function renderSupportTowers(level, isGameplay, interactionState) {
    const hoverTarget = interactionState && interactionState.hoverTarget ? interactionState.hoverTarget : null;
    const activeDrag = interactionState && interactionState.activeDrag ? interactionState.activeDrag : null;
    const laserOn = Boolean(interactionState && interactionState.laserGuideOn);

    level.towers.forEach((tower, idx) => {
      const saddleY = tower.baseTopY + tower.offsetY;
      ctx.strokeStyle = "#b45309"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(tower.x - 14, tower.groundY); ctx.lineTo(tower.x - 6, saddleY);
      ctx.moveTo(tower.x + 14, tower.groundY); ctx.lineTo(tower.x + 6, saddleY); ctx.stroke();
      ctx.strokeStyle = "#92400e"; ctx.lineWidth = 2;
      for (let i = 1; i <= 3; i += 1) {
        const t = i / 4;
        const yL = tower.groundY + (saddleY - tower.groundY) * t;
        const hw = 14 - (14 - 6) * t;
        if (tower.passableBase && yL > tower.groundY - (tower.archClearance || 48)) continue;
        ctx.beginPath(); ctx.moveTo(tower.x - hw, yL); ctx.lineTo(tower.x + hw, yL); ctx.stroke();
      }
      if (tower.passableBase) {
        const archY = tower.groundY - (tower.archClearance || 48) + 8;
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(tower.x, archY + 12, 11, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      const count = tower.sheaveCount, radius = tower.sheaveRadius, spacing = radius * 2.15;
      const startX = tower.x - (count - 1) * spacing * 0.5;
      ctx.fillStyle = "#334155";
      ctx.fillRect(tower.x - (count * spacing) * 0.5, saddleY - 4, count * spacing, 8);
      for (let i = 0; i < count; i += 1) {
        const sx = startX + i * spacing;
        ctx.save(); ctx.translate(sx, saddleY - radius - 2); ctx.rotate(gameState.scenery.wheelAngle);
        ctx.fillStyle = "#64748b"; ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, radius * 0.55, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (isGameplay) {
        const targetY = tower.baseTopY + tower.targetOffsetY - radius - 2;
        const aligned = isTowerAligned(tower);
        const isDraggingThis = Boolean(activeDrag && activeDrag.kind === "tower" && activeDrag.index === idx);
        const isHoveredThis = Boolean((hoverTarget && hoverTarget.type === "tower" && hoverTarget.index === idx) || idx === gameState.ui.hoveredTowerIndex);

        ctx.fillStyle = aligned ? "rgba(16,185,129,0.22)" : "rgba(245,158,11,0.14)";
        ctx.fillRect(tower.x - 40, targetY - tower.toleranceY, 80, tower.toleranceY * 2);
        ctx.strokeStyle = aligned ? "#10b981" : "#f59e0b";
        ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(tower.x - 50, targetY); ctx.lineTo(tower.x + 50, targetY); ctx.stroke(); ctx.setLineDash([]);

        if (laserOn) {
          ctx.save();
          ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
          ctx.lineWidth = 1.25;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(tower.x - 64, saddleY - radius - 2);
          ctx.lineTo(tower.x + 64, saddleY - radius - 2);
          ctx.stroke();
          ctx.setLineDash([]);
          const delta = tower.offsetY - tower.targetOffsetY;
          const tag = `${tower.id} Δ${delta >= 0 ? "+" : ""}${delta.toFixed(1)}px`;
          ctx.font = "700 9.5px 'Consolas', monospace";
          const tw = ctx.measureText(tag).width + 10;
          ctx.fillStyle = "rgba(10, 19, 31, 0.88)";
          ctx.beginPath(); ctx.roundRect(tower.x - tw * 0.5, saddleY - radius - 52, tw, 15, 4); ctx.fill();
          ctx.strokeStyle = aligned ? "#10b981" : "#38bdf8"; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = aligned ? "#6ee7b7" : "#bae6fd";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(tag, tower.x, saddleY - radius - 44.5);
          ctx.restore();
        }

        if (isDraggingThis) {
          ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(tower.x, saddleY - radius, 34, 0, Math.PI * 2); ctx.stroke();
        } else if (isHoveredThis) {
          ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(tower.x, saddleY - radius, 33, 0, Math.PI * 2); ctx.stroke();
        }
        if (idx === gameState.selectedTowerIndex) {
          ctx.strokeStyle = aligned ? "#10b981" : "#f59e0b"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(tower.x, saddleY - radius, 29, 0, Math.PI * 2); ctx.stroke();
        }
      }
    });
  }
  function renderCablesAndCabin(level) {
    const anchors = getCableAnchors(level);
    const spans = buildCableSpans(anchors, level.cable.sagFactor);
    ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 2;
    spans.forEach((s) => { ctx.beginPath(); ctx.moveTo(s.p0.x, s.p0.y); ctx.quadraticCurveTo(s.ctrl.x, s.ctrl.y, s.p2.x, s.p2.y); ctx.stroke(); });
    const tx = gameState.tram.worldX, ty = gameState.tram.worldY;
    if (tx > 0) {
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(gameState.tram.swayAngle);
      ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 10); ctx.stroke();
      ctx.fillStyle = "#dc2626"; ctx.fillRect(-18, 10, 36, 30);
      ctx.fillStyle = "#1e293b"; ctx.fillRect(-18, 10, 36, 6);
      ctx.fillStyle = "#7dd3fc"; ctx.fillRect(-12, 20, 10, 10); ctx.fillRect(2, 20, 10, 10);
      ctx.restore();
    }
  }
  function renderWeatherParticles(level) {
    const count = gameState.scenery.activeWeatherCount;
    if (count <= 0 || gameState.settings.reducedMotion) return;
    const pool = gameState.scenery.weatherPool;
    const isStorm = level.environment.weatherType === "storm";
    ctx.fillStyle = isStorm ? "rgba(200,225,255,0.7)" : "rgba(255,255,255,0.85)";
    for (let i = 0; i < count; i += 1) { const p = pool[i]; ctx.globalAlpha = p.alpha; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  function renderColliderOverlay(level) {
    ctx.save(); ctx.strokeStyle = "rgba(56,189,248,0.85)"; ctx.lineWidth = 1;
    CollisionSystem.getWorldColliders(level).forEach((c) => {
      if (c.shape === "circle") { ctx.beginPath(); ctx.arc(c.cx, c.cy, c.radius, 0, Math.PI * 2); ctx.stroke(); }
      else if (typeof c.x === "number") ctx.strokeRect(c.x, c.y, c.width, c.height);
    });
    ctx.restore();
  }
  function renderInteractiveOverlay() {
    const m = gameState.input.mouse;
    if (!m.isInside) return;
    if (gameState.settings.showCrosshair) {
      ctx.save();
      ctx.strokeStyle = gameState.ui.hoverTarget ? "rgba(56,189,248,0.85)" : "rgba(56,189,248,0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(m.x - 8, m.y); ctx.lineTo(m.x + 8, m.y);
      ctx.moveTo(m.x, m.y - 8); ctx.lineTo(m.x, m.y + 8); ctx.stroke();
      ctx.restore();
    }

    const activeLabel = gameState.ui.hoverTarget && gameState.ui.hoverTarget.label
      ? gameState.ui.hoverTarget.label
      : null;
    if (activeLabel && !gameState.input.drag.active) {
      ctx.save();
      ctx.font = "600 11px 'Consolas', monospace";
      const padX = 8;
      const w = ctx.measureText(activeLabel).width + padX * 2;
      const h = 22;
      const tx = clamp(m.x + 14, 12, CONFIG.LOGICAL_WIDTH - w - 12);
      const ty = clamp(m.y - 30, 58, CONFIG.LOGICAL_HEIGHT - h - 140);
      ctx.fillStyle = "rgba(9, 17, 28, 0.92)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.72)";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(tx, ty, w, h, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e0f2fe";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(activeLabel, tx + padX, ty + h * 0.5);
      ctx.restore();
    }
  }
  function renderTelemetryCard(level) {
    const x = 14, y = 62, w = 246, h = 154;
    ctx.save();
    ctx.fillStyle = "rgba(15,30,48,0.82)"; ctx.strokeStyle = "rgba(56,189,248,0.4)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e2e8f0"; ctx.font = "600 11.5px 'Segoe UI', sans-serif"; ctx.textAlign = "left";
    ctx.fillText(`FPS: ${gameState.time.fps.toFixed(0)} · Key: ${gameState.input.lastKeyPressed}`, x + 10, y + 20);
    ctx.fillText(`Tension: ${level.cable.currentTensionKN.toFixed(1)} kN`, x + 10, y + 38);
    ctx.fillText(`Pointer: ${gameState.input.mouse.x.toFixed(0)}, ${gameState.input.mouse.y.toFixed(0)}`, x + 10, y + 56);
    const m = globalScope.RollingMarble && globalScope.RollingMarble.getSnapshot ? globalScope.RollingMarble.getSnapshot() : null;
    if (m) {
      ctx.fillText(`Marble: ${gameState.marbleReleased ? `${m.speed.toFixed(0)} px/s` : "At Gate"} (${m.surfaceKind || "air"})`, x + 10, y + 74);
    }
    if (globalScope.AdjustableBridge) {
      const b = globalScope.AdjustableBridge.getSelected ? globalScope.AdjustableBridge.getSelected() : null;
      if (b) ctx.fillText(`Bridge ${b.code}: ${b.calibration ? b.calibration.status : b.state} (${b.calibration ? b.calibration.accuracyPct : 0}%)`, x + 10, y + 92);
    }
    if (globalScope.Micrometer) {
      const m2Text = level && Array.isArray(level.bridges) && level.bridges.length >= 2 && globalScope.Micrometer2
        ? ` | M2: ${globalScope.Micrometer2.getReadingMM().toFixed(2)}`
        : "";
      ctx.fillText(`M1: ${globalScope.Micrometer.getReadingMM().toFixed(3)} mm${m2Text}`, x + 10, y + 110);
    }
    if (level && Array.isArray(level.mirrors) && level.mirrors.length > 0 && globalScope.MirrorSystem) {
      const ms = globalScope.MirrorSystem;
      ctx.fillText(`Mirrors: ${ms.getAlignedCount()}/${level.mirrors.length} (${ms.isReceiverLit() ? "OPEN" : "LOCKED"})`, x + 10, y + 128);
    } else if (globalScope.InteractiveSwitches) {
      const sws = globalScope.InteractiveSwitches.getSwitches();
      const summary = sws.map((s) => `${s.code}:${s.isOn ? "ON" : "OFF"}`).join(" ");
      ctx.fillText(`Switches: ${summary}`, x + 10, y + 128);
    }
    ctx.fillStyle = "#7dd3fc";
    ctx.fillText("R: Restart · G: Release · ?: Keys", x + 10, y + 145);
    ctx.restore();
  }

  // --- Cable helpers ---
  function getCableAnchors(level) {
    const anchors = [];
    anchors.push({ x: level.stations.base.bullwheelX, y: level.stations.base.bullwheelY });
    level.towers.forEach((tower) => anchors.push({ x: tower.x, y: tower.baseTopY + tower.offsetY - tower.sheaveRadius }));
    anchors.push({ x: level.stations.summit.bullwheelX, y: level.stations.summit.bullwheelY });
    return anchors;
  }
  function buildCableSpans(anchors, sagFactor) {
    const spans = [];
    const ratio = sagFactor > 1 ? sagFactor * 0.01 : (sagFactor || 0.12);
    const windActive = Boolean(globalScope.WindSystem && globalScope.WindSystem.isActive && globalScope.WindSystem.isActive());
    for (let i = 0; i < anchors.length - 1; i += 1) {
      const p0 = anchors[i], p2 = anchors[i + 1];
      let midX = (p0.x + p2.x) * 0.5;
      let midY = (p0.y + p2.y) * 0.5 + ratio * Math.abs(p2.x - p0.x) * 0.5;
      if (windActive && globalScope.WindSystem.getCableSwayOffset) {
        const sway = globalScope.WindSystem.getCableSwayOffset(i);
        midX += sway.dx;
        midY += sway.dy;
      }
      spans.push({ p0, p2, ctrl: { x: midX, y: midY } });
    }
    return spans;
  }
  function evalCablePathPoint(spans, totalProgress) {
    if (spans.length === 0) return { x: 0, y: 0, angle: 0 };
    const t = clamp(totalProgress, 0, 1) * spans.length;
    const idx = Math.min(spans.length - 1, Math.floor(t));
    const lt = t - idx;
    const s = spans[idx];
    const x = (1 - lt) * (1 - lt) * s.p0.x + 2 * (1 - lt) * lt * s.ctrl.x + lt * lt * s.p2.x;
    const y = (1 - lt) * (1 - lt) * s.p0.y + 2 * (1 - lt) * lt * s.ctrl.y + lt * lt * s.p2.y;
    const dx = 2 * (1 - lt) * (s.ctrl.x - s.p0.x) + 2 * lt * (s.p2.x - s.ctrl.x);
    const dy = 2 * (1 - lt) * (s.ctrl.y - s.p0.y) + 2 * lt * (s.p2.y - s.ctrl.y);
    return { x, y, angle: Math.atan2(dy, dx) };
  }

  // --- Main loop -------------------------------------------------------
  function frame(timestamp) {
    if (!gameState.time.lastTimestamp) gameState.time.lastTimestamp = timestamp;
    const rawDelta = (timestamp - gameState.time.lastTimestamp) / 1000;
    gameState.time.lastTimestamp = timestamp;
    const dt = Math.min(rawDelta, CONFIG.MAX_DELTA_SECONDS);
    gameState.time.delta = dt;
    gameState.time.frameCount += 1;
    gameState.time.fpsTimer += rawDelta;
    gameState.time.fpsFrames += 1;
    if (gameState.time.fpsTimer >= 0.5) {
      gameState.time.fps = gameState.time.fpsFrames / gameState.time.fpsTimer;
      gameState.time.fpsTimer = 0; gameState.time.fpsFrames = 0;
    }
    update(dt);
    render();
    gameState.rafId = globalScope.requestAnimationFrame(frame);
  }

  // --- Bootstrap -------------------------------------------------------
  function bootstrap() {
    resizeCanvas();
    setupEventListeners();

    if (globalScope.RollingMarble && globalScope.RollingMarble.attach) {
      globalScope.RollingMarble.attach({
        getLevel: () => gameState.activeLevel,
        getColliders: () => (gameState.activeLevel ? gameState.activeLevel.colliders : null),
        getTerrainYAt: (x) => { const l = gameState.activeLevel; return l ? getTerrainYAt(l.terrainPoints, x) : 600; },
        getBridgeYAt: (bridge, x) => getBridgeYAt(bridge, x, bridge ? bridge.swayY : 0),
        getCatchNetYAt: (x) => {
          if (!globalScope.InteractiveSwitches || !globalScope.InteractiveSwitches.isCatchNetOn()) return null;
          const l = gameState.activeLevel;
          if (!l || !Array.isArray(l.bridges)) return null;
          let best = null;
          for (let i = 0; i < l.bridges.length; i += 1) {
            const b = l.bridges[i];
            if (x < b.x1 - 8 || x > b.x2 + 8) continue;
            const span = Math.max(1, b.x2 - b.x1 + 16);
            const t = clamp((x - (b.x1 - 8)) / span, 0, 1);
            const y1 = b.y1 + (b.swayY || 0) + 34;
            const y2 = b.y2 + (b.swayY || 0) + 34;
            const midY = (y1 + y2) * 0.5 + (b.sag || 0) + 12;
            const ny = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2;
            if (best === null || ny < best) best = ny;
          }
          return best;
        },
        getActiveBarrier: () => {
          if (!globalScope.MirrorSystem || !globalScope.MirrorSystem.isBarrierActive) return null;
          return globalScope.MirrorSystem.isBarrierActive() ? globalScope.MirrorSystem.getBarrier() : null;
        },
        getWindForce: () => {
          if (!gameState.marbleReleased || !globalScope.WindSystem || !globalScope.WindSystem.isActive || !globalScope.WindSystem.isActive()) {
            return null;
          }
          return globalScope.WindSystem.getWindForce();
        },
        onLand: () => AudioFX.play("marbleLand"),
        onFall: (reason, detail) => {
          AudioFX.play("marbleFall");
          loseLife(reason, detail);
        },
        onRespawn: () => {
          gameState.marbleReleased = false;
          gameState.destinationReached = false;
          syncGameplayCalibrationUi();
        },
        onHop: () => AudioFX.play("marbleHop"),
        onCatchNetBounce: () => AudioFX.play("catchBounce")
      });
    }

    if (globalScope.WindSystem && globalScope.WindSystem.attach) {
      globalScope.WindSystem.attach({
        getLevel: () => gameState.activeLevel,
        getTerrainYAt: (x) => { const l = gameState.activeLevel; return l ? getTerrainYAt(l.terrainPoints, x) : 600; },
        isDamperOn: () => Boolean(globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.isDamperOn())
      });
    }

    if (globalScope.AdjustableBridge && globalScope.AdjustableBridge.attach) {
      globalScope.AdjustableBridge.attach({
        getLevel: () => gameState.activeLevel,
        getBridgeYAt: (bridge, x) => getBridgeYAt(bridge, x, 0),
        getTerrainYAt: (x) => { const l = gameState.activeLevel; return l ? getTerrainYAt(l.terrainPoints, x) : 600; },
        getWindMotion: (bridge, idx) => (globalScope.WindSystem && globalScope.WindSystem.isActive() ? globalScope.WindSystem.getBridgeMotion(bridge, idx) : null)
      });
    }

    if (globalScope.MirrorSystem && globalScope.MirrorSystem.attach) {
      globalScope.MirrorSystem.attach({
        getLevel: () => gameState.activeLevel,
        getTerrainYAt: (x) => { const l = gameState.activeLevel; return l ? getTerrainYAt(l.terrainPoints, x) : 600; }
      });
    }

    if (globalScope.InteractiveSwitches && globalScope.InteractiveSwitches.attach) {
      globalScope.InteractiveSwitches.attach({
        getLevel: () => gameState.activeLevel,
        getTerrainYAt: (x) => { const l = gameState.activeLevel; return l ? getTerrainYAt(l.terrainPoints, x) : 600; },
        onToggle: (sw) => {
          if (sw.kind === "mirror" && globalScope.MirrorSystem && globalScope.MirrorSystem.rotateBySwitch) {
            const mp = globalScope.MirrorSystem.rotateBySwitch(sw.id, sw.rotateStepDeg || 45);
            AudioFX.play("switchOn");
            if (mp) {
              const aligned = globalScope.MirrorSystem.isMirrorPlaneAligned
                ? globalScope.MirrorSystem.isMirrorPlaneAligned(mp)
                : mp.isAligned;
              showToast(`${sw.code} rotated ${mp.id} +45° → ${mp.angleDeg}°${aligned ? " ✓" : ""}`, aligned ? "success" : "info");
            }
            syncGameplayCalibrationUi();
          } else {
            AudioFX.play(sw.isOn ? "switchOn" : "switchOff");
            showToast(`${sw.code} ${sw.name}: ${sw.isOn ? "ON" : "OFF"}`, sw.isOn ? "success" : "info");
          }
          syncSwitchesDock();
        }
      });
    }

    // Phase 6 + 7 + 8 + 10: dual micrometer attach & canvas binding
    const attachMicrometerModule = (mod, isPrimary) => {
      if (!mod) return;
      let lastMicTick = 0;
      mod.attach({
        getBridge: (index) => {
          if (!globalScope.AdjustableBridge) return null;
          if (index == null) return globalScope.AdjustableBridge.getSelected();
          return globalScope.AdjustableBridge.findBridge(index);
        },
        nudgeBridgeMicrons: (microns, index) => {
          if (!globalScope.AdjustableBridge) return;
          globalScope.AdjustableBridge.nudgeDeckMicrons(microns, index);
        },
        getSelectedBridgeIndex: () => (globalScope.AdjustableBridge ? globalScope.AdjustableBridge.getSelectedIndex() : 0),
        reportCalibration: (bridgeId, reading) => {
          if (!globalScope.AdjustableBridge) return;
          globalScope.AdjustableBridge.reportCalibrationReading(bridgeId, reading);
        },
        onInteract: () => {
          if (!isPrimary && globalScope.AdjustableBridge && globalScope.AdjustableBridge.selectBridgeByIndex) {
            globalScope.AdjustableBridge.selectBridgeByIndex(1);
          } else if (isPrimary && hasDualMicrometersRef() && globalScope.AdjustableBridge && globalScope.AdjustableBridge.selectBridgeByIndex) {
            globalScope.AdjustableBridge.selectBridgeByIndex(0);
          }
          const now = globalScope.performance ? globalScope.performance.now() : Date.now();
          if (now - lastMicTick > 45) {
            lastMicTick = now;
            AudioFX.play("micrometerTick");
          }
          syncGameplayCalibrationUi();
        }
      });
    };
    const hasDualMicrometersRef = () => Boolean(gameState.activeLevel && Array.isArray(gameState.activeLevel.bridges) && gameState.activeLevel.bridges.length >= 2 && globalScope.Micrometer2);
    attachMicrometerModule(globalScope.Micrometer, true);
    attachMicrometerModule(globalScope.Micrometer2, false);
    if (globalScope.Micrometer) {
      const tryBindMicrometer = () => {
        if (!micrometerCanvas) return;
        if (micrometerCanvas.clientWidth > 0) {
          globalScope.Micrometer.bindCanvas(micrometerCanvas);
          syncGameplayCalibrationUi();
        } else {
          globalScope.requestAnimationFrame(tryBindMicrometer);
        }
      };
      globalScope.requestAnimationFrame(tryBindMicrometer);
    }

    syncScreenUi(); syncDomHud(); syncGameplayCalibrationUi(); syncSwitchesDock(); syncControlsQuickModal();
    syncMainMenuUi(); syncSettingsUi();

    gameState.rafId = globalScope.requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootstrap);
  else bootstrap();
})(window);