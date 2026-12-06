/**
 * script.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phases 1 + 2 + 3 + 4 Core Engine
 * Phase 4 adds Rolling Marble Physics via the `RollingMarble` module.
 */

(function initializeGame(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Engine Configuration, Screen States & Storage Keys
  // ---------------------------------------------------------------------------
  const CONFIG = {
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    MAX_DELTA_SECONDS: 0.05,
    TOWER_HIT_RADIUS: 44,
    TOWER_ADJUST_SPEED: 48,
    MIN_LEVEL_ARCHITECTURE: 5,
    DISPATCH_SPEED: 0.42,
    MENU_TRAM_SPEED: 0.055,
    MAX_WEATHER_PARTICLES: 90,
    STORAGE_PROGRESS_KEY: "csc_challenge_progress_v1",
    STORAGE_SETTINGS_KEY: "csc_challenge_settings_v1"
  };

  const SCREENS = Object.freeze({
    MAIN_MENU: "MAIN_MENU",
    LEVEL_SELECT: "LEVEL_SELECT",
    INSTRUCTIONS: "INSTRUCTIONS",
    SETTINGS: "SETTINGS",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    EXIT: "EXIT"
  });

  const DEFAULT_SETTINGS = Object.freeze({
    sfxEnabled: true,
    volume: 0.6,
    showTelemetryDefault: true,
    showCrosshair: true,
    showColliders: false,
    reducedMotion: false
  });

  // DOM References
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

  // Gameplay Calibration Dock DOM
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

  // Marble Dock DOM
  const marbleDock = document.getElementById("marble-dock");
  const dockMarbleBadge = document.getElementById("dock-marble-badge");
  const dockMarbleSpeed = document.getElementById("dock-marble-speed");
  const dockMarbleSurface = document.getElementById("dock-marble-surface");
  const btnMarbleLeft = document.getElementById("btn-marble-left");
  const btnMarbleRight = document.getElementById("btn-marble-right");
  const btnMarbleJump = document.getElementById("btn-marble-jump");
  const btnMarbleReset = document.getElementById("btn-marble-reset");
  const btnMarbleMode = document.getElementById("btn-marble-mode");

  // Screen Overlay DOM
  const screenOverlays = {
    [SCREENS.MAIN_MENU]: document.getElementById("screen-main-menu"),
    [SCREENS.LEVEL_SELECT]: document.getElementById("screen-level-select"),
    [SCREENS.INSTRUCTIONS]: document.getElementById("screen-instructions"),
    [SCREENS.SETTINGS]: document.getElementById("screen-settings"),
    [SCREENS.PAUSED]: document.getElementById("screen-pause-menu"),
    [SCREENS.LEVEL_COMPLETE]: document.getElementById("screen-level-complete"),
    [SCREENS.EXIT]: document.getElementById("screen-exit")
  };

  // Main Menu & Subscreen Controls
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

  // Pause Menu Controls
  const pauseLevelSubtitle = document.getElementById("pause-level-subtitle");
  const pauseCalibrationSummary = document.getElementById("pause-calibration-summary");
  const pauseBtnResume = document.getElementById("pause-btn-resume");
  const pauseBtnRestart = document.getElementById("pause-btn-restart");
  const pauseBtnLevels = document.getElementById("pause-btn-levels");
  const pauseBtnInstructions = document.getElementById("pause-btn-instructions");
  const pauseBtnSettings = document.getElementById("pause-btn-settings");
  const pauseBtnMainMenu = document.getElementById("pause-btn-main-menu");

  // Level Complete Controls
  const completeLevelBadge = document.getElementById("complete-level-badge");
  const completeLevelTitle = document.getElementById("complete-level-title");
  const completeUnlockNotice = document.getElementById("complete-unlock-notice");
  const completeAccuracy = document.getElementById("complete-accuracy");
  const completeTime = document.getElementById("complete-time");
  const completeTowers = document.getElementById("complete-towers");
  const completeBtnNext = document.getElementById("complete-btn-next");
  const completeBtnReplay = document.getElementById("complete-btn-replay");
  const completeBtnLevels = document.getElementById("complete-btn-levels");
  const completeBtnMainMenu = document.getElementById("complete-btn-main-menu");

  // Exit Screen Controls
  const exitBtnReturn = document.getElementById("exit-btn-return");
  const exitBtnCloseTab = document.getElementById("exit-btn-close-tab");
  const exitStatusNote = document.getElementById("exit-status-note");

  const toastBanner = document.getElementById("toast-banner");

  if (!gameContainer || !canvas || !ctx) {
    return;
  }

  const LEVEL_CATALOG = Array.isArray(globalScope.GAME_LEVELS)
    ? globalScope.GAME_LEVELS
    : [];

  const LevelUtils = globalScope.LevelUtils || {};
  const getTerrainYAt =
    typeof LevelUtils.getTerrainYAt === "function"
      ? LevelUtils.getTerrainYAt
      : function fallbackTerrainY() {
          return 540;
        };
  const getTerrainNormalAt =
    typeof LevelUtils.getTerrainNormalAt === "function"
      ? LevelUtils.getTerrainNormalAt
      : function fallbackNormal() {
          return { nx: 0, ny: -1, slopeAngle: 0 };
        };
  const getBridgeYAt =
    typeof LevelUtils.getBridgeYAt === "function"
      ? LevelUtils.getBridgeYAt
      : function fallbackBridgeY() {
          return null;
        };

  // ---------------------------------------------------------------------------
  // 2. Web Audio Interface Synthesizer
  // ---------------------------------------------------------------------------
  const AudioFX = (function createAudioFx() {
    let audioCtx = null;
    let lastHoverTime = 0;

    function getContext() {
      const AudioCtor = globalScope.AudioContext || globalScope.webkitAudioContext;
      if (!AudioCtor) {
        return null;
      }
      if (!audioCtx) {
        audioCtx = new AudioCtor();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }

    function playTone(freq, duration, type, gainPeak, delay) {
      const settings = gameState.settings;
      if (!settings || !settings.sfxEnabled || settings.volume <= 0) {
        return;
      }
      const ac = getContext();
      if (!ac) {
        return;
      }

      const startAt = ac.currentTime + (delay || 0);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const vol = clamp(settings.volume, 0, 1) * gainPeak;

      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), startAt + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(startAt);
      osc.stop(startAt + duration + 0.02);
    }

    function play(kind) {
      const now = globalScope.performance ? globalScope.performance.now() : Date.now();
      if (kind === "hover") {
        if (now - lastHoverTime < 65) {
          return;
        }
        lastHoverTime = now;
        playTone(620, 0.045, "triangle", 0.045, 0);
      } else if (kind === "click") {
        playTone(520, 0.06, "sine", 0.1, 0);
        playTone(760, 0.05, "triangle", 0.06, 0.02);
      } else if (kind === "locked") {
        playTone(210, 0.09, "sawtooth", 0.08, 0);
        playTone(165, 0.12, "sawtooth", 0.08, 0.07);
      } else if (kind === "pause") {
        playTone(440, 0.08, "triangle", 0.09, 0);
        playTone(330, 0.1, "triangle", 0.08, 0.06);
      } else if (kind === "aligned") {
        playTone(587.33, 0.09, "sine", 0.1, 0);
        playTone(880, 0.14, "sine", 0.11, 0.06);
      } else if (kind === "complete") {
        playTone(523.25, 0.12, "triangle", 0.12, 0);
        playTone(659.25, 0.12, "triangle", 0.12, 0.09);
        playTone(783.99, 0.14, "triangle", 0.13, 0.18);
        playTone(1046.5, 0.25, "sine", 0.14, 0.27);
      } else if (kind === "marbleHop") {
        playTone(880, 0.08, "sine", 0.08, 0);
        playTone(1320, 0.06, "sine", 0.05, 0.04);
      } else if (kind === "marbleLand") {
        playTone(220, 0.06, "sine", 0.06, 0);
      } else if (kind === "marbleFall") {
        playTone(330, 0.15, "sawtooth", 0.07, 0);
        playTone(180, 0.25, "sawtooth", 0.07, 0.1);
      } else if (kind === "marbleReset") {
        playTone(600, 0.06, "sine", 0.08, 0);
        playTone(900, 0.08, "sine", 0.06, 0.05);
      }
    }

    return { play };
  })();

  // ---------------------------------------------------------------------------
  // 3. Persistence & Game State Initialization
  // ---------------------------------------------------------------------------

  function readStorageJson(key) {
    try {
      if (!globalScope.localStorage) {
        return null;
      }
      const raw = globalScope.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function writeStorageJson(key, value) {
    try {
      if (globalScope.localStorage) {
        globalScope.localStorage.setItem(key, JSON.stringify(value));
      }
    } catch (_err) {
      /* ignore */
    }
  }

  function buildLevelProgress(savedEntries) {
    const entries = Array.isArray(savedEntries) ? savedEntries : [];
    const progress = LEVEL_CATALOG.map((lvl, idx) => {
      const saved = entries.find((item) => item && item.levelId === lvl.id) || {};
      return {
        levelId: lvl.id,
        unlocked: idx === 0,
        completed: Boolean(saved.completed),
        bestAccuracyPct:
          typeof saved.bestAccuracyPct === "number"
            ? clamp(saved.bestAccuracyPct, 0, 100)
            : 0,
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
    if (!saved || typeof saved !== "object") {
      return { ...DEFAULT_SETTINGS };
    }
    return {
      sfxEnabled:
        typeof saved.sfxEnabled === "boolean"
          ? saved.sfxEnabled
          : DEFAULT_SETTINGS.sfxEnabled,
      volume:
        typeof saved.volume === "number"
          ? clamp(saved.volume, 0, 1)
          : DEFAULT_SETTINGS.volume,
      showTelemetryDefault:
        typeof saved.showTelemetryDefault === "boolean"
          ? saved.showTelemetryDefault
          : DEFAULT_SETTINGS.showTelemetryDefault,
      showCrosshair:
        typeof saved.showCrosshair === "boolean"
          ? saved.showCrosshair
          : DEFAULT_SETTINGS.showCrosshair,
      showColliders:
        typeof saved.showColliders === "boolean"
          ? saved.showColliders
          : DEFAULT_SETTINGS.showColliders,
      reducedMotion:
        typeof saved.reducedMotion === "boolean"
          ? saved.reducedMotion
          : DEFAULT_SETTINGS.reducedMotion
    };
  }

  function saveSettings() {
    writeStorageJson(CONFIG.STORAGE_SETTINGS_KEY, gameState.settings);
  }

  function saveProgress() {
    writeStorageJson(CONFIG.STORAGE_PROGRESS_KEY, gameState.levelProgress);
  }

  function createInitialClouds(count) {
    const presets = [
      { x: 140, y: 112, scale: 1.05, speed: 9.5, alpha: 0.72 },
      { x: 470, y: 84, scale: 0.82, speed: 6.5, alpha: 0.58 },
      { x: 820, y: 138, scale: 1.2, speed: 11.0, alpha: 0.68 },
      { x: 1130, y: 95, scale: 0.9, speed: 7.8, alpha: 0.62 },
      { x: 310, y: 165, scale: 0.74, speed: 8.2, alpha: 0.5 },
      { x: 960, y: 74, scale: 0.96, speed: 10.4, alpha: 0.56 }
    ];
    const targetCount = clamp(count || 4, 1, presets.length);
    return presets.slice(0, targetCount).map((c) => ({ ...c }));
  }

  function createWeatherParticlePool() {
    const pool = new Array(CONFIG.MAX_WEATHER_PARTICLES);
    for (let i = 0; i < CONFIG.MAX_WEATHER_PARTICLES; i += 1) {
      pool[i] = {
        x: ((i * 197) % CONFIG.LOGICAL_WIDTH),
        y: ((i * 113) % CONFIG.LOGICAL_HEIGHT),
        speedScale: 0.75 + ((i * 31) % 50) / 100,
        size: 1.4 + ((i * 17) % 24) / 10,
        alpha: 0.28 + ((i * 23) % 45) / 100
      };
    }
    return pool;
  }

  function createLevelRuntime(levelIndex) {
    const blueprint = LEVEL_CATALOG[levelIndex] || LEVEL_CATALOG[0];
    const terrain = blueprint.terrainPoints.map((pt) => ({ ...pt }));
    const baseTerrainY = getTerrainYAt(terrain, blueprint.stations.base.x);
    const summitTerrainY = getTerrainYAt(terrain, blueprint.stations.summit.x);

    const towers = blueprint.towers.map((tower) => {
      const groundY = getTerrainYAt(terrain, tower.x);
      return {
        id: tower.id,
        x: tower.x,
        groundY,
        baseTopY: groundY - tower.height,
        height: tower.height,
        sheaveCount: tower.sheaveCount,
        sheaveRadius: tower.sheaveRadius,
        offsetY: tower.initialOffsetY,
        initialOffsetY: tower.initialOffsetY,
        targetOffsetY: tower.targetOffsetY,
        minOffsetY: tower.minOffsetY,
        maxOffsetY: tower.maxOffsetY,
        toleranceY: tower.toleranceY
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
        ...b,
        groundY1,
        groundY2,
        y1,
        y2,
        swayY: 0,
        collider: {
          id: b.id,
          kind: "narrow-bridge",
          x: b.x1,
          y: minY,
          width: b.x2 - b.x1,
          height: Math.max(10, maxY - minY + 10),
          collidable: b.collidable !== false
        }
      };
    });

    const platforms = (blueprint.platforms || []).map((p) => {
      const terrainAnchorY = getTerrainYAt(terrain, p.anchorX || p.x);
      return {
        ...p,
        baseX: p.x,
        baseY: p.y,
        currentX: p.x,
        currentY: p.y,
        swayY: 0,
        resolvedAnchorY: typeof p.anchorY === "number" ? p.anchorY : terrainAnchorY,
        collider: {
          id: p.id,
          kind: "suspended-platform",
          x: p.x - p.width * 0.5,
          y: p.y,
          width: p.width,
          height: p.height,
          collidable: p.collidable !== false
        }
      };
    });

    const sceneryProps = (blueprint.sceneryProps || []).map((prop) => {
      const groundY = getTerrainYAt(terrain, prop.x);
      const normal = getTerrainNormalAt(terrain, prop.x);
      return {
        ...prop,
        y: groundY,
        slopeAngle: normal.slopeAngle
      };
    });

    const runtimeLevel = {
      id: blueprint.id,
      code: blueprint.code,
      name: blueprint.name,
      subtitle: blueprint.subtitle,
      difficulty: blueprint.difficulty,
      parTimeSeconds: blueprint.parTimeSeconds,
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
      towers,
      bridges,
      platforms,
      sceneryProps,
      cable: {
        ...blueprint.cable,
        currentTensionKN: blueprint.cable.baseTensionKN
      },
      objectives: { ...blueprint.objectives },
      colliders: {
        terrain: null,
        stations: [],
        towers: [],
        sheaves: [],
        bridges: [],
        platforms: [],
        cables: [],
        props: [],
        tram: null
      }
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
      phase: "PHASE_4_MARBLE",
      screen: SCREENS.MAIN_MENU,
      returnScreen: SCREENS.MAIN_MENU,
      status: "MENU",
      isPaused: false,

      currentLevelIndex: 0,
      previewLevelIndex: null,
      totalLevels,
      architectureValid: totalLevels >= CONFIG.MIN_LEVEL_ARCHITECTURE,
      levelProgress,
      activeLevel: initialLevel,
      previewLevel: null,
      levelTimerSeconds: 0,
      lastCompletionStats: null,

      selectedTowerIndex: 0,
      wasAllAligned: false,
      tram: {
        spanProgress: 0.42,
        menuProgress: 0.72,
        menuDirection: 1,
        isDispatching: false,
        dispatchProgress: 0,
        swayAngle: 0,
        worldX: 0,
        worldY: 0,
        cableAngle: 0
      },

      time: {
        elapsed: 0,
        delta: 0,
        lastTimestamp: 0,
        fps: 60,
        frameCount: 0,
        fpsTimer: 0,
        fpsFrames: 0
      },

      viewport: {
        cssWidth: CONFIG.LOGICAL_WIDTH,
        cssHeight: CONFIG.LOGICAL_HEIGHT,
        dpr: 1,
        scaleX: 1,
        scaleY: 1
      },

      input: {
        keys: Object.create(null),
        lastKeyPressed: "None",
        dockNudgeDir: 0,
        drag: {
          active: false,
          towerIndex: -1,
          startY: 0,
          startOffsetY: 0,
          moved: false
        },
        mouse: {
          x: CONFIG.LOGICAL_WIDTH * 0.5,
          y: CONFIG.LOGICAL_HEIGHT * 0.5,
          isInside: false,
          isDown: false,
          button: null,
          lastClick: null,
          clickPulse: 0
        }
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
        resetArmed: false,
        toastTimerId: null
      },

      rafId: null
    };
  }

  const gameState = createInitialGameState();

  // ---------------------------------------------------------------------------
  // 4. Collision Compatibility System
  // ---------------------------------------------------------------------------
  function syncLevelColliders(level, tramState) {
    if (!level) {
      return;
    }

    const col = level.colliders;
    const pts = level.terrainPoints;
    let minTerrainY = CONFIG.LOGICAL_HEIGHT;
    for (let i = 0; i < pts.length; i += 1) {
      if (pts[i].y < minTerrainY) {
        minTerrainY = pts[i].y;
      }
    }

    col.terrain = {
      id: "terrain-surface",
      kind: "terrain-polyline",
      points: pts,
      bounds: {
        x: 0,
        y: minTerrainY,
        width: CONFIG.LOGICAL_WIDTH,
        height: CONFIG.LOGICAL_HEIGHT - minTerrainY
      }
    };

    const base = level.stations.base;
    const summit = level.stations.summit;
    col.stations = [
      {
        id: "station-base",
        kind: "station",
        x: base.x - base.width * 0.5 - 8,
        y: base.groundY - base.height,
        width: base.width + 16,
        height: base.height + 6,
        bullwheel: { x: base.bullwheelX, y: base.bullwheelY, radius: base.bullwheelRadius }
      },
      {
        id: "station-summit",
        kind: "station",
        x: summit.x - summit.width * 0.5 - 8,
        y: summit.groundY - summit.height,
        width: summit.width + 16,
        height: summit.height + 6,
        bullwheel: { x: summit.bullwheelX, y: summit.bullwheelY, radius: summit.bullwheelRadius }
      }
    ];

    col.towers = [];
    col.sheaves = [];
    level.towers.forEach((tower) => {
      const saddleY = tower.baseTopY + tower.offsetY;
      const beamSpan = (tower.sheaveCount - 1) * (tower.sheaveRadius * 2.15);
      const beamWidth = Math.max(34, beamSpan + 18);

      col.towers.push({
        id: `${tower.id}-structure`,
        towerId: tower.id,
        kind: "tower-structure",
        x: tower.x - 24,
        y: tower.baseTopY,
        width: 48,
        height: tower.height + 6
      });

      col.sheaves.push({
        id: `${tower.id}-saddle`,
        towerId: tower.id,
        kind: "sheave-saddle",
        x: tower.x - beamWidth * 0.5,
        y: saddleY - tower.sheaveRadius * 2,
        width: beamWidth,
        height: tower.sheaveRadius * 2 + 6
      });
    });

    col.bridges = (level.bridges || []).map((bridge) => {
      const minY = Math.min(bridge.y1, bridge.y2) + bridge.swayY;
      const maxY = Math.max(bridge.y1, bridge.y2) + (bridge.sag || 0) + bridge.swayY;
      bridge.collider.x = bridge.x1;
      bridge.collider.y = minY - 4;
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
      if (!prop.collidable) {
        return;
      }
      if (prop.kind === "boulder") {
        const r = prop.radius || 12;
        col.props.push({
          id: prop.id,
          kind: "obstacle-boulder",
          shape: "circle",
          x: prop.x - r,
          y: prop.y - r * 1.3,
          width: r * 2,
          height: r * 1.4,
          cx: prop.x,
          cy: prop.y - r * 0.55,
          radius: r
        });
      } else if (prop.kind === "beacon") {
        const h = prop.height || 26;
        col.props.push({
          id: prop.id,
          kind: "obstacle-beacon",
          shape: "aabb",
          x: prop.x - 6,
          y: prop.y - h,
          width: 12,
          height: h
        });
      }
    });

    const anchors = getCableAnchors(level);
    col.cables = buildCableSpans(anchors, level.cable.sagFactor).map((span, idx) => ({
      id: `cable-span-${idx}`,
      kind: "cable-span",
      spanIndex: idx,
      p0: span.p0,
      ctrl: span.ctrl,
      p2: span.p2
    }));

    if (tramState && tramState.worldX > 0) {
      col.tram = {
        id: "tram-cabin",
        kind: "tram",
        x: tramState.worldX - 24,
        y: tramState.worldY - 6,
        width: 48,
        height: 64,
        cx: tramState.worldX,
        cy: tramState.worldY + 36,
        radius: 25
      };
    }
  }

  const CollisionSystem = {
    aabbIntersects(a, b) {
      return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
      );
    },
    pointInAabb(px, py, box) {
      return (
        px >= box.x &&
        px <= box.x + box.width &&
        py >= box.y &&
        py <= box.y + box.height
      );
    },
    circleIntersectsAabb(circle, box) {
      const closestX = clamp(circle.cx, box.x, box.x + box.width);
      const closestY = clamp(circle.cy, box.y, box.y + box.height);
      const dx = circle.cx - closestX;
      const dy = circle.cy - closestY;
      return dx * dx + dy * dy <= circle.radius * circle.radius;
    },
    circleIntersectsCircle(c1, c2) {
      const dx = c1.cx - c2.cx;
      const dy = c1.cy - c2.cy;
      const rSum = c1.radius + c2.radius;
      return dx * dx + dy * dy <= rSum * rSum;
    },
    getTerrainYAt(x) {
      const level = gameState.activeLevel;
      return level ? getTerrainYAt(level.terrainPoints, x) : 600;
    },
    getTerrainNormalAt(x) {
      const level = gameState.activeLevel;
      return level ? getTerrainNormalAt(level.terrainPoints, x) : { nx: 0, ny: -1, slopeAngle: 0 };
    },
    getBridgeYAt(bridge, x) {
      return getBridgeYAt(bridge, x, bridge ? bridge.swayY : 0);
    },
    getWorldColliders(targetLevel) {
      const level = targetLevel || gameState.activeLevel;
      if (!level) {
        return [];
      }
      const c = level.colliders;
      const list = [
        ...c.stations,
        ...c.towers,
        ...c.sheaves,
        ...c.platforms,
        ...c.bridges,
        ...c.props
      ];
      if (c.tram) {
        list.push(c.tram);
      }
      return list;
    },
    queryPoint(x, y, targetLevel) {
      const level = targetLevel || gameState.activeLevel;
      if (!level) {
        return [];
      }
      const hits = [];
      const terrainY = getTerrainYAt(level.terrainPoints, x);
      if (y >= terrainY) {
        hits.push(level.colliders.terrain);
      }
      CollisionSystem.getWorldColliders(level).forEach((item) => {
        if (item.kind === "narrow-bridge" && item.bridgeRef) {
          const deckY = getBridgeYAt(item.bridgeRef, x, item.swayY || 0);
          if (deckY !== null && Math.abs(y - deckY) <= 8) {
            hits.push(item);
          }
        } else if (CollisionSystem.pointInAabb(x, y, item)) {
          hits.push(item);
        }
      });
      return hits;
    },
    checkBoxCollision(box, targetLevel) {
      const level = targetLevel || gameState.activeLevel;
      if (!level) {
        return [];
      }
      const hits = [];
      const samples = [box.x, box.x + box.width * 0.5, box.x + box.width];
      for (let i = 0; i < samples.length; i += 1) {
        const ty = getTerrainYAt(level.terrainPoints, samples[i]);
        if (box.y + box.height >= ty) {
          hits.push(level.colliders.terrain);
          break;
        }
      }
      CollisionSystem.getWorldColliders(level).forEach((item) => {
        if (item.kind === "narrow-bridge" && item.bridgeRef) {
          const centerX = clamp(
            box.x + box.width * 0.5,
            item.bridgeRef.x1,
            item.bridgeRef.x2
          );
          if (box.x + box.width >= item.bridgeRef.x1 && box.x <= item.bridgeRef.x2) {
            const deckY = getBridgeYAt(item.bridgeRef, centerX, item.swayY || 0);
            if (deckY !== null && box.y + box.height >= deckY - 3 && box.y <= deckY + 8) {
              hits.push(item);
            }
          }
        } else if (CollisionSystem.aabbIntersects(box, item)) {
          hits.push(item);
        }
      });
      return hits;
    }
  };

  // ---------------------------------------------------------------------------
  // 5. Offscreen Multi-Layer Rendering Cache
  // ---------------------------------------------------------------------------
  const LayerCache = (function createLayerCache() {
    let farCanvas = null;
    let farCtx = null;
    let midGroundCanvas = null;
    let midGroundCtx = null;
    let lastKey = "";

    function createOffscreenBuffer(w, h) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    }

    function ensureBuffers(w, h) {
      if (!farCanvas) {
        farCanvas = createOffscreenBuffer(w, h);
        farCtx = farCanvas.getContext("2d");
      } else if (farCanvas.width !== w || farCanvas.height !== h) {
        farCanvas.width = w;
        farCanvas.height = h;
      }

      if (!midGroundCanvas) {
        midGroundCanvas = createOffscreenBuffer(w, h);
        midGroundCtx = midGroundCanvas.getContext("2d");
      } else if (midGroundCanvas.width !== w || midGroundCanvas.height !== h) {
        midGroundCanvas.width = w;
        midGroundCanvas.height = h;
      }

      return Boolean(farCtx && midGroundCtx);
    }

    function invalidate() {
      lastKey = "";
    }

    function ensureBaked(level) {
      if (!level) {
        return false;
      }
      const w = canvas.width;
      const h = canvas.height;
      const key = `${level.id}:${w}x${h}`;
      if (key === lastKey && farCanvas && midGroundCanvas) {
        return true;
      }

      if (!ensureBuffers(w, h)) {
        return false;
      }

      const sx = gameState.viewport.scaleX || 1;
      const sy = gameState.viewport.scaleY || 1;

      farCtx.setTransform(sx, 0, 0, sy, 0, 0);
      farCtx.clearRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
      paintSkyAndSun(farCtx, level);
      paintDistantPeaks(farCtx, level);
      paintMidFarRidge(farCtx, level);

      midGroundCtx.setTransform(sx, 0, 0, sy, 0, 0);
      midGroundCtx.clearRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
      paintMidgroundRidge(midGroundCtx, level);
      paintAtmosphericMist(midGroundCtx, level);
      paintForegroundTerrain(midGroundCtx, level);
      paintStaticSceneryProps(midGroundCtx, level);

      lastKey = key;
      return true;
    }

    function getFarCanvas() {
      return farCanvas;
    }

    function getMidGroundCanvas() {
      return midGroundCanvas;
    }

    return {
      ensureBaked,
      invalidate,
      getFarCanvas,
      getMidGroundCanvas
    };
  })();

  // ---------------------------------------------------------------------------
  // 6. Level Progression, Alignment & Screen Navigation State Machine
  // ---------------------------------------------------------------------------
  function isLevelUnlocked(levelIndex) {
    const entry = gameState.levelProgress[levelIndex];
    return Boolean(entry && entry.unlocked);
  }

  function getContinueLevelIndex() {
    const nextUnfinished = gameState.levelProgress.findIndex(
      (entry) => entry.unlocked && !entry.completed
    );
    if (nextUnfinished !== -1) {
      return nextUnfinished;
    }
    for (let i = gameState.levelProgress.length - 1; i >= 0; i -= 1) {
      if (gameState.levelProgress[i].unlocked) {
        return i;
      }
    }
    return 0;
  }

  function isTowerAligned(tower) {
    if (!tower) {
      return false;
    }
    return Math.abs(tower.offsetY - tower.targetOffsetY) <= tower.toleranceY;
  }

  function computeCalibrationMetrics(level) {
    if (!level || !Array.isArray(level.towers) || level.towers.length === 0) {
      return { alignedCount: 0, totalCount: 0, allAligned: false, accuracyPct: 0 };
    }

    let alignedCount = 0;
    let accuracySum = 0;

    level.towers.forEach((tower) => {
      const error = Math.abs(tower.offsetY - tower.targetOffsetY);
      if (error <= tower.toleranceY) {
        alignedCount += 1;
      }
      const scaleRef = Math.max(tower.toleranceY * 3.2, 12);
      const towerAcc = clamp(100 - (error / scaleRef) * 55, 0, 100);
      accuracySum += towerAcc;
    });

    const totalCount = level.towers.length;
    return {
      alignedCount,
      totalCount,
      allAligned: alignedCount === totalCount,
      accuracyPct: Math.round(accuracySum / totalCount)
    };
  }

  function showToast(message, variant) {
    if (!toastBanner) {
      return;
    }
    if (gameState.ui.toastTimerId) {
      globalScope.clearTimeout(gameState.ui.toastTimerId);
    }

    toastBanner.textContent = message;
    toastBanner.classList.remove("is-warning", "is-success");
    if (variant === "warning") {
      toastBanner.classList.add("is-warning");
    } else if (variant === "success") {
      toastBanner.classList.add("is-success");
    }
    toastBanner.hidden = false;

    gameState.ui.toastTimerId = globalScope.setTimeout(() => {
      toastBanner.hidden = true;
      gameState.ui.toastTimerId = null;
    }, 2600);
  }

  function navigateTo(targetScreen, options = {}) {
    if (!Object.prototype.hasOwnProperty.call(SCREENS, targetScreen)) {
      return;
    }

    const previousScreen = gameState.screen;
    if (
      (targetScreen === SCREENS.INSTRUCTIONS || targetScreen === SCREENS.SETTINGS) &&
      previousScreen !== SCREENS.INSTRUCTIONS &&
      previousScreen !== SCREENS.SETTINGS
    ) {
      gameState.returnScreen =
        previousScreen === SCREENS.PAUSED ? SCREENS.PAUSED : SCREENS.MAIN_MENU;
    }

    gameState.screen = targetScreen;
    gameState.previewLevelIndex = null;
    gameState.previewLevel = null;
    gameState.input.keys = Object.create(null);
    gameState.input.dockNudgeDir = 0;

    if (targetScreen !== SCREENS.SETTINGS) {
      disarmResetProgressButton();
    }

    if (targetScreen === SCREENS.EXIT && exitStatusNote) {
      exitStatusNote.hidden = true;
    }

    if (targetScreen === SCREENS.PLAYING) {
      gameState.isPaused = false;
      gameState.status = "ACTIVE";
    } else if (targetScreen === SCREENS.PAUSED) {
      gameState.isPaused = true;
      gameState.status = "PAUSED";
    } else {
      gameState.isPaused = false;
      gameState.status = "MENU";
    }

    if (options.playSound) {
      AudioFX.play(options.playSound);
    }

    syncScreenUi();
    syncDomHud();
    syncCalibrationDock();
    syncMarbleDock();
  }

  function syncSceneryForLevel(level) {
    if (!level) {
      return;
    }
    const env = level.environment || {};
    gameState.scenery.clouds = createInitialClouds(env.cloudCount || 4);
    gameState.scenery.activeWeatherCount = clamp(
      env.particleCount || 0,
      0,
      CONFIG.MAX_WEATHER_PARTICLES
    );
    LayerCache.invalidate();
  }

  function loadLevel(levelIndex, options = {}) {
    if (levelIndex < 0 || levelIndex >= LEVEL_CATALOG.length) {
      return false;
    }

    if (!options.bypassLock && !isLevelUnlocked(levelIndex)) {
      const prevCode = LEVEL_CATALOG[levelIndex - 1]
        ? LEVEL_CATALOG[levelIndex - 1].code
        : "previous level";
      const targetCode = LEVEL_CATALOG[levelIndex].code;
      AudioFX.play("locked");
      showToast(`${targetCode} locked — complete ${prevCode} first`, "warning");
      return false;
    }

    gameState.currentLevelIndex = levelIndex;
    gameState.activeLevel = createLevelRuntime(levelIndex);
    gameState.selectedTowerIndex = 0;
    gameState.ui.hoveredTowerIndex = -1;
    gameState.wasAllAligned = false;
    gameState.levelTimerSeconds = 0;
    gameState.tram.spanProgress = 0.42;
    gameState.tram.isDispatching = false;
    gameState.tram.dispatchProgress = 0;
    gameState.tram.swayAngle = 0;

    syncSceneryForLevel(gameState.activeLevel);

    if (options.countAttempt && gameState.levelProgress[levelIndex]) {
      gameState.levelProgress[levelIndex].attempts += 1;
      saveProgress();
    }

    // Reset the marble to the new level's spawn
    if (globalScope.RollingMarble && globalScope.RollingMarble.reset) {
      globalScope.RollingMarble.reset();
    }

    syncDomHud();
    syncCalibrationDock();
    syncMarbleDock();
    return true;
  }

  function startLevel(levelIndex) {
    const loaded = loadLevel(levelIndex, { countAttempt: true });
    if (!loaded) {
      return false;
    }
    navigateTo(SCREENS.PLAYING);
    return true;
  }

  function resetCurrentLevel() {
    loadLevel(gameState.currentLevelIndex, { bypassLock: true });
    if (
      gameState.screen === SCREENS.PAUSED ||
      gameState.screen === SCREENS.LEVEL_COMPLETE
    ) {
      navigateTo(SCREENS.PLAYING);
    }
  }

  function togglePause() {
    if (gameState.screen === SCREENS.PLAYING) {
      AudioFX.play("pause");
      navigateTo(SCREENS.PAUSED);
      return;
    }
    if (gameState.screen === SCREENS.PAUSED) {
      AudioFX.play("click");
      navigateTo(SCREENS.PLAYING);
      return;
    }
    gameState.isPaused = !gameState.isPaused;
    gameState.status = gameState.isPaused ? "PAUSED" : "ACTIVE";
    syncDomHud();
  }

  function toggleTelemetry() {
    gameState.ui.showTelemetry = !gameState.ui.showTelemetry;
    syncDomHud();
  }

  function dispatchTram() {
    const level = gameState.activeLevel;
    if (!level || gameState.screen !== SCREENS.PLAYING || gameState.tram.isDispatching) {
      return;
    }

    const metrics = computeCalibrationMetrics(level);
    if (!metrics.allAligned) {
      AudioFX.play("locked");
      showToast("Align every tower within tolerance before dispatching", "warning");
      return;
    }

    const spanCount = Math.max(1, level.towers.length + 1);
    gameState.tram.isDispatching = true;
    gameState.tram.dispatchProgress = gameState.tram.spanProgress / spanCount;
    AudioFX.play("aligned");
    syncCalibrationDock();
  }

  function completeCurrentLevel() {
    const idx = gameState.currentLevelIndex;
    const level = gameState.activeLevel;
    if (!level) {
      return;
    }

    const metrics = computeCalibrationMetrics(level);
    const entry = gameState.levelProgress[idx];
    if (entry) {
      entry.completed = true;
      entry.bestAccuracyPct = Math.max(entry.bestAccuracyPct, metrics.accuracyPct);
    }

    let unlockedNextLevel = null;
    if (idx + 1 < gameState.levelProgress.length) {
      gameState.levelProgress[idx + 1].unlocked = true;
      unlockedNextLevel = LEVEL_CATALOG[idx + 1];
    }

    saveProgress();

    gameState.lastCompletionStats = {
      levelCode: level.code,
      levelName: level.name,
      accuracyPct: metrics.accuracyPct,
      timeSeconds: gameState.levelTimerSeconds,
      alignedCount: metrics.alignedCount,
      totalTowers: metrics.totalCount,
      unlockedNextLevel
    };

    AudioFX.play("complete");
    navigateTo(SCREENS.LEVEL_COMPLETE);
  }

  function updateSetting(key, value) {
    if (!Object.prototype.hasOwnProperty.call(gameState.settings, key)) {
      return;
    }
    gameState.settings[key] = value;
    if (key === "showTelemetryDefault") {
      gameState.ui.showTelemetry = Boolean(value);
    }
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

  // ---------------------------------------------------------------------------
  // 7. DOM UI Synchronization & Screen Renderers
  // ---------------------------------------------------------------------------
  function syncScreenUi() {
    Object.entries(screenOverlays).forEach(([screenName, el]) => {
      if (!el) {
        return;
      }
      const isActive = gameState.screen === screenName;
      el.hidden = !isActive;
      el.classList.toggle("is-active", isActive);
    });

    const showGameplayHud =
      gameState.screen === SCREENS.PLAYING || gameState.screen === SCREENS.PAUSED;
    if (hudOverlay) {
      hudOverlay.classList.toggle("is-hidden", !showGameplayHud);
    }

    if (calibrationDock) {
      calibrationDock.classList.toggle("is-hidden", gameState.screen !== SCREENS.PLAYING);
    }

    if (bottomGameplayBar) {
      bottomGameplayBar.classList.toggle("is-hidden", gameState.screen !== SCREENS.PLAYING);
    }

    if (gameState.screen === SCREENS.MAIN_MENU) {
      syncMainMenuUi();
    } else if (gameState.screen === SCREENS.LEVEL_SELECT) {
      renderLevelSelectCards();
    } else if (gameState.screen === SCREENS.SETTINGS) {
      syncSettingsUi();
    } else if (gameState.screen === SCREENS.PAUSED) {
      syncPauseMenuUi();
    } else if (gameState.screen === SCREENS.LEVEL_COMPLETE) {
      syncLevelCompleteUi();
    }

    document.body.classList.toggle("reduced-motion", Boolean(gameState.settings.reducedMotion));
  }

  function syncMainMenuUi() {
    const completedCount = gameState.levelProgress.filter((p) => p.completed).length;
    const continueIdx = getContinueLevelIndex();
    const targetLevel = LEVEL_CATALOG[continueIdx] || LEVEL_CATALOG[0];

    if (menuProgressPill) {
      menuProgressPill.textContent = `${completedCount} / ${gameState.totalLevels} Sectors Completed`;
    }
    if (menuNextSectorPill && targetLevel) {
      menuNextSectorPill.textContent =
        completedCount >= gameState.totalLevels
          ? "All 5 Sectors Mastered!"
          : `Next: ${targetLevel.code} · ${targetLevel.name}`;
    }
    if (menuPlaySublabel && targetLevel) {
      menuPlaySublabel.textContent =
        completedCount > 0
          ? `Continue ${targetLevel.code} · ${targetLevel.name}`
          : `Launch ${targetLevel.code} · ${targetLevel.name}`;
    }
    if (menuSceneryCaption && gameState.activeLevel) {
      menuSceneryCaption.textContent = `${gameState.activeLevel.code} · ${gameState.activeLevel.name}`;
    }
  }

  function createLockSvg(isCompleted) {
    if (isCompleted) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
  }

  function createUnlockSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 9.9-1"></path></svg>';
  }

  function renderLevelSelectCards() {
    if (!levelCardsGrid) {
      return;
    }

    const unlockedCount = gameState.levelProgress.filter((p) => p.unlocked).length;
    const completedCount = gameState.levelProgress.filter((p) => p.completed).length;

    if (levelsProgressSummary) {
      levelsProgressSummary.textContent = `${unlockedCount} / ${gameState.totalLevels} Unlocked · ${completedCount} Completed`;
    }

    levelCardsGrid.innerHTML = "";

    LEVEL_CATALOG.forEach((level, idx) => {
      const prog = gameState.levelProgress[idx] || {
        unlocked: idx === 0,
        completed: false,
        bestAccuracyPct: 0
      };
      const isUnlocked = Boolean(prog.unlocked);
      const isCompleted = Boolean(prog.completed);

      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card";
      card.dataset.levelIndex = String(idx);
      card.setAttribute("role", "listitem");

      if (!isUnlocked) {
        card.classList.add("is-locked");
        card.setAttribute("aria-disabled", "true");
      } else if (isCompleted) {
        card.classList.add("is-completed");
      }

      const stateClass = isCompleted
        ? "level-state-pill--completed"
        : isUnlocked
          ? "level-state-pill--unlocked"
          : "level-state-pill--locked";
      const stateIcon = isCompleted
        ? createLockSvg(true)
        : isUnlocked
          ? createUnlockSvg()
          : createLockSvg(false);
      const stateText = isCompleted ? "COMPLETED" : isUnlocked ? "UNLOCKED" : "LOCKED";
      const prevCode = idx > 0 && LEVEL_CATALOG[idx - 1] ? LEVEL_CATALOG[idx - 1].code : "";

      const footerLeft = isCompleted
        ? `Best: ${prog.bestAccuracyPct}%`
        : isUnlocked
          ? level.difficulty
          : `Requires ${prevCode}`;

      const footerCta = isUnlocked
        ? isCompleted
          ? "Replay Sector →"
          : "Launch Sector →"
        : "Locked";

      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-code-badge">${level.code}</span>
          <span class="level-state-pill ${stateClass}">
            ${stateIcon}
            <span>${stateText}</span>
          </span>
        </div>
        <div class="level-card-body">
          <h3>${level.name}</h3>
          <p>${level.subtitle}</p>
        </div>
        <div class="level-specs">
          <span>${level.towers.length} ${level.towers.length === 1 ? "Pylon" : "Pylons"}</span>
          <span>Wind ${level.environment.windSpeedMs.toFixed(1)} m/s</span>
          <span>${level.environment.themeName || level.difficulty}</span>
        </div>
        <div class="level-card-footer">
          <span>${footerLeft}</span>
          <span class="level-launch-cta">${footerCta}</span>
        </div>
      `;

      card.addEventListener("mouseenter", () => {
        if (isUnlocked) {
          AudioFX.play("hover");
          gameState.previewLevelIndex = idx;
          gameState.previewLevel = createLevelRuntime(idx);
          syncSceneryForLevel(gameState.previewLevel);
        }
      });

      card.addEventListener("mouseleave", () => {
        if (gameState.previewLevelIndex === idx) {
          gameState.previewLevelIndex = null;
          gameState.previewLevel = null;
          syncSceneryForLevel(gameState.activeLevel);
        }
      });

      card.addEventListener("click", (event) => {
        if (!isUnlocked) {
          AudioFX.play("locked");
          card.classList.remove("is-denied");
          void card.offsetWidth;
          card.classList.add("is-denied");
          showToast(
            `${level.code} is locked. Complete ${prevCode} first!`,
            "warning"
          );
          return;
        }

        spawnClickRipple(card, event);
        AudioFX.play("click");
        startLevel(idx);
      });

      levelCardsGrid.appendChild(card);
    });

    const guideCard = document.createElement("div");
    guideCard.className = "level-guide-card";
    guideCard.innerHTML = `
      <div>
        <div class="guide-eyebrow">SECTOR UNLOCK PROTOCOL</div>
        <h3>Sequential Progression</h3>
      </div>
      <p>
        Calibrate every pylon&rsquo;s sheave saddle inside the sector&rsquo;s tolerance band
        and dispatch the tram to unlock the next alpine elevation.
      </p>
      <div class="level-guide-stats">
        <span>Completed: ${completedCount}/${gameState.totalLevels}</span>
        <span>Unlocked: ${unlockedCount}/${gameState.totalLevels}</span>
      </div>
    `;
    levelCardsGrid.appendChild(guideCard);
  }

  function syncSettingsUi() {
    const s = gameState.settings;
    if (settingSfx) {
      settingSfx.checked = s.sfxEnabled;
    }
    if (settingVolume) {
      settingVolume.value = String(Math.round(s.volume * 100));
      settingVolume.disabled = !s.sfxEnabled;
    }
    if (settingVolumeValue) {
      settingVolumeValue.textContent = `${Math.round(s.volume * 100)}%`;
    }
    if (settingTelemetry) {
      settingTelemetry.checked = s.showTelemetryDefault;
    }
    if (settingCrosshair) {
      settingCrosshair.checked = s.showCrosshair;
    }
    if (settingColliders) {
      settingColliders.checked = s.showColliders;
    }
    if (settingReducedMotion) {
      settingReducedMotion.checked = s.reducedMotion;
    }
  }

  function syncPauseMenuUi() {
    const level = gameState.activeLevel;
    if (!level) {
      return;
    }
    const metrics = computeCalibrationMetrics(level);
    if (pauseLevelSubtitle) {
      pauseLevelSubtitle.textContent = `${level.code} · ${level.name} (${level.difficulty})`;
    }
    if (pauseCalibrationSummary) {
      pauseCalibrationSummary.textContent = metrics.allAligned
        ? `${metrics.alignedCount} / ${metrics.totalCount} Towers Aligned · Ready to Dispatch`
        : `${metrics.alignedCount} / ${metrics.totalCount} Towers Within Tolerance`;
    }
  }

  function syncLevelCompleteUi() {
    const stats = gameState.lastCompletionStats;
    if (!stats) {
      return;
    }
    if (completeLevelBadge) {
      completeLevelBadge.textContent = `${stats.levelCode} CALIBRATED`;
    }
    if (completeLevelTitle) {
      completeLevelTitle.textContent = `${stats.levelName} Complete!`;
    }
    if (completeUnlockNotice) {
      completeUnlockNotice.textContent = stats.unlockedNextLevel
        ? `Unlocked: ${stats.unlockedNextLevel.code} · ${stats.unlockedNextLevel.name}`
        : "Congratulations! All 5 Alpine Sectors have been calibrated!";
    }
    if (completeAccuracy) {
      completeAccuracy.textContent = `${stats.accuracyPct}%`;
    }
    if (completeTime) {
      completeTime.textContent = `${stats.timeSeconds.toFixed(1)}s`;
    }
    if (completeTowers) {
      completeTowers.textContent = `${stats.alignedCount} / ${stats.totalTowers}`;
    }
    if (completeBtnNext) {
      completeBtnNext.hidden = !stats.unlockedNextLevel;
    }
  }

  function syncCalibrationDock() {
    const level = gameState.activeLevel;
    if (!level) {
      return;
    }
    const tower = level.towers[gameState.selectedTowerIndex];
    const metrics = computeCalibrationMetrics(level);

    if (dockTowerBadge && tower) {
      dockTowerBadge.textContent = tower.id;
      dockTowerBadge.classList.toggle("is-aligned", isTowerAligned(tower));
    }
    if (dockTowerOffset && tower) {
      const sign = tower.offsetY >= 0 ? "+" : "";
      dockTowerOffset.textContent = `Saddle: ${sign}${tower.offsetY.toFixed(1)} px (Tol ±${tower.toleranceY})`;
    }
    if (dockAlignmentSummary) {
      dockAlignmentSummary.textContent = metrics.allAligned
        ? `All ${metrics.totalCount} Towers Aligned!`
        : `${metrics.alignedCount} / ${metrics.totalCount} Towers Aligned`;
      dockAlignmentSummary.classList.toggle("is-aligned", metrics.allAligned);
    }
    if (btnDispatchTram) {
      const canDispatch = metrics.allAligned && !gameState.tram.isDispatching;
      btnDispatchTram.disabled = !canDispatch;
      btnDispatchTram.classList.toggle("is-ready", canDispatch);
      btnDispatchTram.textContent = gameState.tram.isDispatching
        ? "Dispatching Tram to Summit..."
        : metrics.allAligned
          ? "Dispatch Tram (Enter)"
          : "Align All Towers to Dispatch";
    }
  }

  function syncMarbleDock() {
    const marble =
      globalScope.RollingMarble && globalScope.RollingMarble.getSnapshot
        ? globalScope.RollingMarble.getSnapshot()
        : null;
    if (!marble) {
      return;
    }

    if (dockMarbleBadge) {
      dockMarbleBadge.classList.toggle("is-aligned", marble.grounded);
    }

    if (dockMarbleSpeed) {
      const speed = Math.round(marble.speed);
      dockMarbleSpeed.textContent = marble.isDead
        ? "Respawn…"
        : `${speed} px/s`;
    }

    if (dockMarbleSurface) {
      let label = "Airborne";
      if (marble.isDead) {
        label = "Fell off bridge";
      } else if (marble.grounded) {
        if (marble.surfaceKind === "terrain") label = "Terrain";
        else if (marble.surfaceKind === "bridge") label = `Bridge ${marble.surfaceId || ""}`.trim();
        else if (marble.surfaceKind === "platform") label = "Suspended Platform";
        else if (marble.surfaceKind === "station") label = "Station Roof";
        else label = "Surface";
      }
      dockMarbleSurface.textContent = label;
      dockMarbleSurface.classList.toggle("is-aligned", marble.grounded && !marble.isDead);
    }

    if (btnMarbleMode) {
      const drive = globalScope.RollingMarble && globalScope.RollingMarble.isDriveMode
        ? globalScope.RollingMarble.isDriveMode()
        : false;
      btnMarbleMode.textContent = drive ? "Drive: ON" : "Drive";
      btnMarbleMode.classList.toggle("is-toggled", drive);
    }
  }

  function syncDomHud() {
    const level = gameState.activeLevel;
    if (hudLevelCaption && level) {
      hudLevelCaption.textContent = `${level.code} · ${level.name}`;
    }

    levelPills.forEach((pill, index) => {
      const prog = gameState.levelProgress[index];
      const unlocked = Boolean(prog && prog.unlocked);
      const completed = Boolean(prog && prog.completed);
      const titleName = LEVEL_CATALOG[index]
        ? LEVEL_CATALOG[index].name
        : `Level ${index + 1}`;

      pill.classList.toggle("is-active", index === gameState.currentLevelIndex);
      pill.classList.toggle("is-locked", !unlocked);
      pill.classList.toggle("is-completed", completed);
      pill.setAttribute("aria-disabled", unlocked ? "false" : "true");
      pill.title = unlocked
        ? `${titleName} (Key ${index + 1})`
        : `Locked — Complete Level ${index} first`;
    });

    if (btnPause) {
      btnPause.textContent = gameState.isPaused ? "Resume" : "Pause";
      btnPause.classList.toggle("is-toggled", gameState.isPaused);
    }

    if (btnHud) {
      btnHud.classList.toggle("is-toggled", gameState.ui.showTelemetry);
    }
  }

  function disarmResetProgressButton() {
    gameState.ui.resetArmed = false;
    if (settingResetProgress) {
      settingResetProgress.textContent = "Reset Progress";
      settingResetProgress.classList.remove("is-armed");
    }
  }

  function spawnClickRipple(button, event) {
    if (!button || gameState.settings.reducedMotion) {
      return;
    }
    const rect = button.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const size = Math.max(rect.width, rect.height);
    const x =
      event && typeof event.clientX === "number" && event.clientX > 0
        ? event.clientX - rect.left - size * 0.5
        : rect.width * 0.5 - size * 0.5;
    const y =
      event && typeof event.clientY === "number" && event.clientY > 0
        ? event.clientY - rect.top - size * 0.5
        : rect.height * 0.5 - size * 0.5;

    const ripple = document.createElement("span");
    ripple.className = "click-ripple";
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    button.appendChild(ripple);
    globalScope.setTimeout(() => {
      if (ripple.parentNode) {
        ripple.parentNode.removeChild(ripple);
      }
    }, 520);
  }

  function bindInteractiveButtonEffects(button, onClickHandler) {
    if (!button) {
      return;
    }
    button.addEventListener("mouseenter", () => {
      AudioFX.play("hover");
    });
    button.addEventListener("click", (event) => {
      spawnClickRipple(button, event);
      AudioFX.play("click");
      onClickHandler(event);
      button.blur();
    });
  }

  // ---------------------------------------------------------------------------
  // 8. Responsive Canvas Sizing & Coordinate Conversion
  // ---------------------------------------------------------------------------
  function resizeCanvas() {
    const rect = gameContainer.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const dpr = Math.min(globalScope.devicePixelRatio || 1, 2);
    const backingWidth = Math.max(1, Math.round(rect.width * dpr));
    const backingHeight = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth;
      canvas.height = backingHeight;
      LayerCache.invalidate();
    }

    gameState.viewport.cssWidth = rect.width;
    gameState.viewport.cssHeight = rect.height;
    gameState.viewport.dpr = dpr;
    gameState.viewport.scaleX = backingWidth / CONFIG.LOGICAL_WIDTH;
    gameState.viewport.scaleY = backingHeight / CONFIG.LOGICAL_HEIGHT;
  }

  function clientToLogicalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const normX = (clientX - rect.left) / (rect.width || 1);
    const normY = (clientY - rect.top) / (rect.height || 1);

    return {
      x: clamp(normX * CONFIG.LOGICAL_WIDTH, 0, CONFIG.LOGICAL_WIDTH),
      y: clamp(normY * CONFIG.LOGICAL_HEIGHT, 0, CONFIG.LOGICAL_HEIGHT)
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function findHoveredTower(x, y) {
    const level = gameState.activeLevel;
    if (!level) {
      return -1;
    }

    let closestIdx = -1;
    let closestDist = CONFIG.TOWER_HIT_RADIUS;

    level.towers.forEach((tower, idx) => {
      const saddleY = tower.baseTopY + tower.offsetY;
      const dx = x - tower.x;
      const dy = y - saddleY;
      const dist = Math.hypot(dx, dy);
      if (dist <= closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });

    return closestIdx;
  }

  function cycleSelectedTower(delta) {
    const level = gameState.activeLevel;
    if (!level || level.towers.length === 0) {
      return;
    }
    gameState.selectedTowerIndex =
      (gameState.selectedTowerIndex + delta + level.towers.length) %
      level.towers.length;
    syncCalibrationDock();
  }

  function nudgeSelectedTower(deltaPx) {
    const level = gameState.activeLevel;
    if (!level || gameState.screen !== SCREENS.PLAYING || gameState.tram.isDispatching) {
      return;
    }
    const tower = level.towers[gameState.selectedTowerIndex];
    if (!tower) {
      return;
    }
    tower.offsetY = clamp(
      tower.offsetY + deltaPx,
      tower.minOffsetY,
      tower.maxOffsetY
    );
    checkAlignmentStateChange(level);
    syncCalibrationDock();
  }

  function checkAlignmentStateChange(level) {
    const metrics = computeCalibrationMetrics(level);
    if (metrics.allAligned && !gameState.wasAllAligned) {
      AudioFX.play("aligned");
    }
    gameState.wasAllAligned = metrics.allAligned;
  }

  // ---------------------------------------------------------------------------
  // 9. Keyboard, Mouse & Menu Event Listeners
  // ---------------------------------------------------------------------------
  function setupEventListeners() {
    canvas.addEventListener("mousemove", (event) => {
      const pos = clientToLogicalCoords(event.clientX, event.clientY);
      const mouse = gameState.input.mouse;
      mouse.x = pos.x;
      mouse.y = pos.y;
      mouse.isInside = true;

      if (gameState.screen !== SCREENS.PLAYING) {
        gameState.ui.hoveredTowerIndex = -1;
        canvas.classList.remove("is-hovering-tower");
        return;
      }

      const drag = gameState.input.drag;
      if (drag.active && !gameState.tram.isDispatching && gameState.activeLevel) {
        const dy = pos.y - drag.startY;
        if (Math.abs(dy) > 3) {
          drag.moved = true;
        }
        const tower = gameState.activeLevel.towers[drag.towerIndex];
        if (tower && drag.moved) {
          tower.offsetY = clamp(
            drag.startOffsetY + dy,
            tower.minOffsetY,
            tower.maxOffsetY
          );
          checkAlignmentStateChange(gameState.activeLevel);
          syncCalibrationDock();
        }
      }

      const hovered = findHoveredTower(pos.x, pos.y);
      gameState.ui.hoveredTowerIndex = hovered;
      canvas.classList.toggle("is-hovering-tower", hovered !== -1);
    });

    canvas.addEventListener("mousedown", (event) => {
      const pos = clientToLogicalCoords(event.clientX, event.clientY);
      const mouse = gameState.input.mouse;
      mouse.x = pos.x;
      mouse.y = pos.y;
      mouse.isInside = true;
      mouse.isDown = true;
      mouse.button = event.button;
      mouse.lastClick = { x: pos.x, y: pos.y };
      mouse.clickPulse = 1;

      if (gameState.screen !== SCREENS.PLAYING) {
        return;
      }

      const hitTower = findHoveredTower(pos.x, pos.y);
      if (hitTower !== -1 && gameState.activeLevel) {
        gameState.selectedTowerIndex = hitTower;
        AudioFX.play("click");
        const tower = gameState.activeLevel.towers[hitTower];
        gameState.input.drag = {
          active: true,
          towerIndex: hitTower,
          startY: pos.y,
          startOffsetY: tower.offsetY,
          moved: false
        };
        syncCalibrationDock();
      }
    });

    canvas.addEventListener("mouseup", () => {
      gameState.input.mouse.isDown = false;
      gameState.input.drag.active = false;
    });

    canvas.addEventListener("mouseleave", () => {
      gameState.input.mouse.isInside = false;
      gameState.input.mouse.isDown = false;
      gameState.input.drag.active = false;
      gameState.ui.hoveredTowerIndex = -1;
      canvas.classList.remove("is-hovering-tower");
    });

    globalScope.addEventListener("keydown", (event) => {
      const activeEl = document.activeElement;
      const isFocusedControl =
        activeEl &&
        activeEl !== document.body &&
        activeEl !== canvas &&
        ["BUTTON", "INPUT", "SELECT", "TEXTAREA", "A"].includes(activeEl.tagName);

      const inGameplay =
        gameState.screen === SCREENS.PLAYING || gameState.screen === SCREENS.PAUSED;
      const preventKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
      if (inGameplay && !isFocusedControl) {
        preventKeys.push("Space");
      }
      if (preventKeys.includes(event.code)) {
        event.preventDefault();
      }

      gameState.input.keys[event.code] = true;
      gameState.input.lastKeyPressed = event.key === " " ? "Space" : event.key;

      // Route continuous marble drive keys
      if (globalScope.RollingMarble && globalScope.RollingMarble.isDriveMode()) {
        if (event.code === "KeyA" || event.code === "ArrowLeft") {
          globalScope.RollingMarble.setInput("left", true);
        } else if (event.code === "KeyD" || event.code === "ArrowRight") {
          globalScope.RollingMarble.setInput("right", true);
        } else if (event.code === "KeyS" || event.code === "ArrowDown") {
          globalScope.RollingMarble.setInput("brake", true);
        } else if (event.code === "KeyW" || event.code === "ArrowUp") {
          globalScope.RollingMarble.setInput("hop", true);
        }
      }

      if (event.repeat) {
        return;
      }

      handleDiscreteKeyAction(event.code, isFocusedControl);
    });

    globalScope.addEventListener("keyup", (event) => {
      gameState.input.keys[event.code] = false;

      if (globalScope.RollingMarble) {
        if (event.code === "KeyA" || event.code === "ArrowLeft") {
          globalScope.RollingMarble.setInput("left", false);
        } else if (event.code === "KeyD" || event.code === "ArrowRight") {
          globalScope.RollingMarble.setInput("right", false);
        } else if (event.code === "KeyS" || event.code === "ArrowDown") {
          globalScope.RollingMarble.setInput("brake", false);
        } else if (event.code === "KeyW" || event.code === "ArrowUp") {
          globalScope.RollingMarble.setInput("hop", false);
        }
      }
    });

    globalScope.addEventListener("blur", () => {
      gameState.input.keys = Object.create(null);
      gameState.input.mouse.isDown = false;
      gameState.input.drag.active = false;
      gameState.input.dockNudgeDir = 0;
      if (globalScope.RollingMarble) {
        globalScope.RollingMarble.setInput("left", false);
        globalScope.RollingMarble.setInput("right", false);
        globalScope.RollingMarble.setInput("hop", false);
        globalScope.RollingMarble.setInput("brake", false);
      }
    });

    levelPills.forEach((pill) => {
      pill.addEventListener("mouseenter", () => {
        const levelIdx = Number(pill.dataset.level);
        if (!Number.isNaN(levelIdx) && isLevelUnlocked(levelIdx)) {
          AudioFX.play("hover");
        }
      });
      pill.addEventListener("click", (event) => {
        const levelIdx = Number(pill.dataset.level);
        if (!Number.isNaN(levelIdx)) {
          if (loadLevel(levelIdx, { countAttempt: true })) {
            spawnClickRipple(pill, event);
            AudioFX.play("click");
            if (gameState.screen === SCREENS.PAUSED) {
              navigateTo(SCREENS.PLAYING);
            }
          }
        }
        pill.blur();
      });
    });

    bindInteractiveButtonEffects(btnPause, () => togglePause());
    bindInteractiveButtonEffects(btnReset, () => resetCurrentLevel());
    bindInteractiveButtonEffects(btnHud, () => toggleTelemetry());
    bindInteractiveButtonEffects(btnMenu, () => {
      if (gameState.screen === SCREENS.PLAYING) {
        navigateTo(SCREENS.PAUSED, { playSound: "pause" });
      } else {
        navigateTo(SCREENS.MAIN_MENU);
      }
    });

    bindInteractiveButtonEffects(btnPrevTower, () => cycleSelectedTower(-1));
    bindInteractiveButtonEffects(btnNextTower, () => cycleSelectedTower(1));
    bindHoldNudgeButton(btnSheaveUp, -1);
    bindHoldNudgeButton(btnSheaveDown, 1);
    bindInteractiveButtonEffects(btnDispatchTram, () => dispatchTram());

    // Marble dock buttons
    bindHoldMarbleButton(btnMarbleLeft, "left");
    bindHoldMarbleButton(btnMarbleRight, "right");
    bindInteractiveButtonEffects(btnMarbleJump, () => {
      if (globalScope.RollingMarble) {
        globalScope.RollingMarble.hopOnce();
      }
    });
    bindInteractiveButtonEffects(btnMarbleReset, () => {
      if (globalScope.RollingMarble) {
        globalScope.RollingMarble.reset();
        AudioFX.play("marbleReset");
        showToast("Marble reset to spawn point", "success");
      }
    });
    bindInteractiveButtonEffects(btnMarbleMode, () => {
      if (globalScope.RollingMarble) {
        const next = !globalScope.RollingMarble.isDriveMode();
        globalScope.RollingMarble.setDriveMode(next);
        syncMarbleDock();
        showToast(next ? "Drive Mode ON — WASD rolls marble" : "Drive Mode OFF — WASD adjusts towers", "success");
      }
    });

    bindInteractiveButtonEffects(menuBtnPlay, () => startLevel(getContinueLevelIndex()));
    bindInteractiveButtonEffects(menuBtnLevels, () => navigateTo(SCREENS.LEVEL_SELECT));
    bindInteractiveButtonEffects(menuBtnInstructions, () => navigateTo(SCREENS.INSTRUCTIONS));
    bindInteractiveButtonEffects(menuBtnSettings, () => navigateTo(SCREENS.SETTINGS));
    bindInteractiveButtonEffects(menuBtnExit, () => navigateTo(SCREENS.EXIT));

    bindInteractiveButtonEffects(levelsBtnBack, () => navigateTo(SCREENS.MAIN_MENU));

    bindInteractiveButtonEffects(instructionsBtnBack, () => {
      navigateTo(gameState.returnScreen || SCREENS.MAIN_MENU);
    });
    bindInteractiveButtonEffects(instructionsBtnPlay, () => {
      if (gameState.returnScreen === SCREENS.PAUSED) {
        navigateTo(SCREENS.PLAYING);
      } else {
        startLevel(getContinueLevelIndex());
      }
    });

    bindInteractiveButtonEffects(settingsBtnBack, () => {
      navigateTo(gameState.returnScreen || SCREENS.MAIN_MENU);
    });

    if (settingSfx) {
      settingSfx.addEventListener("change", () => {
        updateSetting("sfxEnabled", settingSfx.checked);
        if (settingSfx.checked) {
          AudioFX.play("click");
        }
      });
    }
    if (settingVolume) {
      settingVolume.addEventListener("input", () => {
        const vol = clamp(Number(settingVolume.value) / 100, 0, 1);
        updateSetting("volume", vol);
      });
    }
    if (settingTelemetry) {
      settingTelemetry.addEventListener("change", () => {
        AudioFX.play("click");
        updateSetting("showTelemetryDefault", settingTelemetry.checked);
      });
    }
    if (settingCrosshair) {
      settingCrosshair.addEventListener("change", () => {
        AudioFX.play("click");
        updateSetting("showCrosshair", settingCrosshair.checked);
      });
    }
    if (settingColliders) {
      settingColliders.addEventListener("change", () => {
        AudioFX.play("click");
        updateSetting("showColliders", settingColliders.checked);
      });
    }
    if (settingReducedMotion) {
      settingReducedMotion.addEventListener("change", () => {
        AudioFX.play("click");
        updateSetting("reducedMotion", settingReducedMotion.checked);
      });
    }
    if (settingResetProgress) {
      settingResetProgress.addEventListener("click", (event) => {
        spawnClickRipple(settingResetProgress, event);
        if (!gameState.ui.resetArmed) {
          gameState.ui.resetArmed = true;
          settingResetProgress.textContent = "Confirm Reset?";
          settingResetProgress.classList.add("is-armed");
          AudioFX.play("pause");
        } else {
          AudioFX.play("click");
          disarmResetProgressButton();
          resetProgress();
        }
        settingResetProgress.blur();
      });
    }

    bindInteractiveButtonEffects(pauseBtnResume, () => navigateTo(SCREENS.PLAYING));
    bindInteractiveButtonEffects(pauseBtnRestart, () => resetCurrentLevel());
    bindInteractiveButtonEffects(pauseBtnLevels, () => navigateTo(SCREENS.LEVEL_SELECT));
    bindInteractiveButtonEffects(pauseBtnInstructions, () => navigateTo(SCREENS.INSTRUCTIONS));
    bindInteractiveButtonEffects(pauseBtnSettings, () => navigateTo(SCREENS.SETTINGS));
    bindInteractiveButtonEffects(pauseBtnMainMenu, () => navigateTo(SCREENS.MAIN_MENU));

    bindInteractiveButtonEffects(completeBtnNext, () => {
      const nextIdx = gameState.currentLevelIndex + 1;
      if (nextIdx < LEVEL_CATALOG.length) {
        startLevel(nextIdx);
      } else {
        navigateTo(SCREENS.LEVEL_SELECT);
      }
    });
    bindInteractiveButtonEffects(completeBtnReplay, () => resetCurrentLevel());
    bindInteractiveButtonEffects(completeBtnLevels, () => navigateTo(SCREENS.LEVEL_SELECT));
    bindInteractiveButtonEffects(completeBtnMainMenu, () => navigateTo(SCREENS.MAIN_MENU));

    bindInteractiveButtonEffects(exitBtnReturn, () => navigateTo(SCREENS.MAIN_MENU));
    bindInteractiveButtonEffects(exitBtnCloseTab, () => {
      try {
        globalScope.close();
      } catch (_err) {
        /* ignored */
      }
      if (exitStatusNote) {
        exitStatusNote.textContent =
          "Browser security keeps user-opened tabs active — you may safely close this tab or return to the Main Menu.";
        exitStatusNote.hidden = false;
      }
    });

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(() => resizeCanvas());
      observer.observe(gameContainer);
    }
    globalScope.addEventListener("resize", resizeCanvas);
  }

  function bindHoldNudgeButton(button, dir) {
    if (!button) {
      return;
    }
    button.addEventListener("mouseenter", () => AudioFX.play("hover"));
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      spawnClickRipple(button, event);
      AudioFX.play("click");
      nudgeSelectedTower(dir * 2.5);
      gameState.input.dockNudgeDir = dir;
    });
    const clearDir = () => {
      if (gameState.input.dockNudgeDir === dir) {
        gameState.input.dockNudgeDir = 0;
      }
    };
    button.addEventListener("pointerup", clearDir);
    button.addEventListener("pointerleave", clearDir);
    button.addEventListener("pointercancel", clearDir);
    button.addEventListener("click", () => button.blur());
  }

  function bindHoldMarbleButton(button, action) {
    if (!button) {
      return;
    }
    button.addEventListener("mouseenter", () => AudioFX.play("hover"));
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      spawnClickRipple(button, event);
      AudioFX.play("click");
      if (globalScope.RollingMarble) {
        globalScope.RollingMarble.setInput(action, true);
      }
    });
    const clear = () => {
      if (globalScope.RollingMarble) {
        globalScope.RollingMarble.setInput(action, false);
      }
    };
    button.addEventListener("pointerup", clear);
    button.addEventListener("pointerleave", clear);
    button.addEventListener("pointercancel", clear);
    button.addEventListener("click", () => button.blur());
  }

  function handleDiscreteKeyAction(code, isFocusedControl) {
    if (code === "Escape") {
      if (gameState.screen === SCREENS.PLAYING) {
        AudioFX.play("pause");
        navigateTo(SCREENS.PAUSED);
      } else if (gameState.screen === SCREENS.PAUSED) {
        AudioFX.play("click");
        navigateTo(SCREENS.PLAYING);
      } else if (
        gameState.screen === SCREENS.INSTRUCTIONS ||
        gameState.screen === SCREENS.SETTINGS
      ) {
        AudioFX.play("click");
        navigateTo(gameState.returnScreen || SCREENS.MAIN_MENU);
      } else if (
        gameState.screen === SCREENS.LEVEL_SELECT ||
        gameState.screen === SCREENS.EXIT
      ) {
        AudioFX.play("click");
        navigateTo(SCREENS.MAIN_MENU);
      }
      return;
    }

    if (code === "KeyP" || (code === "Space" && !isFocusedControl)) {
      if (
        gameState.screen === SCREENS.PLAYING ||
        gameState.screen === SCREENS.PAUSED
      ) {
        togglePause();
      }
      return;
    }

    if (gameState.screen !== SCREENS.PLAYING) {
      return;
    }

    // --- Marble direct controls (always available, regardless of drive mode) ---
    if (code === "KeyJ") {
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput("left", true);
      return;
    }
    if (code === "KeyL") {
      if (globalScope.RollingMarble) globalScope.RollingMarble.setInput("right", true);
      return;
    }
    if (code === "KeyI") {
      if (globalScope.RollingMarble) globalScope.RollingMarble.hopOnce();
      return;
    }
    if (code === "KeyB") {
      if (globalScope.RollingMarble) {
        globalScope.RollingMarble.reset();
        AudioFX.play("marbleReset");
        showToast("Marble reset to spawn point", "success");
      }
      return;
    }
    if (code === "KeyM") {
      if (globalScope.RollingMarble) {
        const next = !globalScope.RollingMarble.isDriveMode();
        globalScope.RollingMarble.setDriveMode(next);
        syncMarbleDock();
        showToast(next ? "Drive Mode ON — WASD rolls marble" : "Drive Mode OFF — WASD adjusts towers", "success");
      }
      return;
    }

    if (code === "Enter" && !isFocusedControl) {
      dispatchTram();
      return;
    }

    if (code === "KeyR") {
      resetCurrentLevel();
      return;
    }

    if (code === "KeyH") {
      toggleTelemetry();
      return;
    }

    if (code === "KeyC") {
      const nextVal = !gameState.settings.showColliders;
      updateSetting("showColliders", nextVal);
      showToast(
        nextVal ? "Collision bounds overlay enabled" : "Collision bounds overlay hidden",
        "success"
      );
      return;
    }

    // If drive mode is active, skip tower cycling to avoid conflicts
    if (globalScope.RollingMarble && globalScope.RollingMarble.isDriveMode()) {
      return;
    }

    const level = gameState.activeLevel;
    if (level && level.towers.length > 0) {
      if (code === "ArrowRight" || code === "KeyD") {
        cycleSelectedTower(1);
        return;
      }
      if (code === "ArrowLeft" || code === "KeyA") {
        cycleSelectedTower(-1);
        return;
      }
    }

    const levelKeyMap = {
      Digit1: 0,
      Numpad1: 0,
      Digit2: 1,
      Numpad2: 1,
      Digit3: 2,
      Numpad3: 2,
      Digit4: 3,
      Numpad4: 3,
      Digit5: 4,
      Numpad5: 4
    };
    if (Object.prototype.hasOwnProperty.call(levelKeyMap, code)) {
      loadLevel(levelKeyMap[code], { countAttempt: true });
    }
  }

  // ---------------------------------------------------------------------------
  // 10. Update Step (Framerate-Independent)
  // ---------------------------------------------------------------------------
  function getDisplayLevel() {
    if (gameState.screen === SCREENS.LEVEL_SELECT && gameState.previewLevel) {
      return gameState.previewLevel;
    }
    return gameState.activeLevel;
  }

  function updateWeatherParticles(level, dt) {
    const env = level.environment;
    const count = gameState.scenery.activeWeatherCount;
    if (count <= 0 || gameState.settings.reducedMotion) {
      return;
    }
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

      if (p.x > CONFIG.LOGICAL_WIDTH + 20) {
        p.x = -20;
      } else if (p.x < -20) {
        p.x = CONFIG.LOGICAL_WIDTH + 20;
      }

      if (p.y > CONFIG.LOGICAL_HEIGHT + 12) {
        p.y = -12;
      } else if (p.y < -12) {
        p.y = CONFIG.LOGICAL_HEIGHT + 12;
      }
    }
  }

  function updateStructuresSway(level) {
    const t = gameState.time.elapsed;
    const reduced = gameState.settings.reducedMotion;
    const windFactor = 1 + (level.environment.windSpeedMs || 2) * 0.08;

    (level.platforms || []).forEach((plat) => {
      const sway = reduced
        ? 0
        : Math.sin(t * 1.7 + (plat.swayPhase || 0)) * (plat.swayAmplitude || 1) * windFactor * 0.55;
      plat.swayY = sway;
      plat.currentY = plat.baseY + sway;
    });

    (level.bridges || []).forEach((bridge) => {
      bridge.swayY = reduced
        ? 0
        : Math.sin(t * 2.1 + (bridge.swayPhase || 0)) * (bridge.swayAmplitude || 1.2) * windFactor * 0.5;
    });
  }

  function getActiveTramProgress(spanCount) {
    if (gameState.screen === SCREENS.PLAYING || gameState.screen === SCREENS.PAUSED) {
      return gameState.tram.isDispatching
        ? gameState.tram.dispatchProgress
        : gameState.tram.spanProgress / spanCount;
    }
    if (gameState.screen === SCREENS.LEVEL_COMPLETE) {
      return 0.94;
    }
    return gameState.tram.menuProgress;
  }

  function updateTramWorldPose(level) {
    const anchors = getCableAnchors(level);
    const spans = buildCableSpans(anchors, level.cable.sagFactor);
    if (spans.length === 0) {
      return spans;
    }
    const totalProgress = getActiveTramProgress(spans.length);
    const cabinPoint = evalCablePathPoint(spans, totalProgress);
    gameState.tram.worldX = cabinPoint.x;
    gameState.tram.worldY = cabinPoint.y;
    gameState.tram.cableAngle = cabinPoint.angle;
    return spans;
  }

  function update(dt) {
    const level = getDisplayLevel();
    if (!level) {
      return;
    }

    if (gameState.input.mouse.clickPulse > 0) {
      gameState.input.mouse.clickPulse = Math.max(
        0,
        gameState.input.mouse.clickPulse - dt * 2.4
      );
    }

    if (gameState.isPaused || gameState.screen === SCREENS.PAUSED) {
      return;
    }

    gameState.time.elapsed += dt;

    const wheelSpeed = gameState.tram.isDispatching ? 2.1 : 0.7;
    gameState.scenery.wheelAngle =
      (gameState.scenery.wheelAngle + dt * wheelSpeed) % (Math.PI * 2);

    const windFactor = level.environment.windSpeedMs * 0.0045;
    gameState.tram.swayAngle = gameState.settings.reducedMotion
      ? 0
      : Math.sin(gameState.time.elapsed * 1.9) * (0.018 + windFactor);

    const windDir = level.environment.windDirection || 1;
    const windBoost = 1 + level.environment.windSpeedMs * 0.14;
    if (!gameState.settings.reducedMotion) {
      gameState.scenery.clouds.forEach((cloud) => {
        cloud.x += cloud.speed * windBoost * windDir * dt;
        if (cloud.x > CONFIG.LOGICAL_WIDTH + 140) {
          cloud.x = -140;
        } else if (cloud.x < -140) {
          cloud.x = CONFIG.LOGICAL_WIDTH + 140;
        }
      });
    }

    updateWeatherParticles(level, dt);
    updateStructuresSway(level);

    if (gameState.screen !== SCREENS.PLAYING && gameState.screen !== SCREENS.LEVEL_COMPLETE) {
      if (!gameState.settings.reducedMotion) {
        const minMenuX = gameState.screen === SCREENS.MAIN_MENU ? 0.54 : 0.08;
        gameState.tram.menuProgress +=
          gameState.tram.menuDirection * CONFIG.MENU_TRAM_SPEED * dt;
        if (gameState.tram.menuProgress >= 0.92) {
          gameState.tram.menuProgress = 0.92;
          gameState.tram.menuDirection = -1;
        } else if (gameState.tram.menuProgress <= minMenuX) {
          gameState.tram.menuProgress = minMenuX;
          gameState.tram.menuDirection = 1;
        }
      }
      updateTramWorldPose(level);
      syncLevelColliders(level, gameState.tram);
      return;
    }

    if (gameState.screen !== SCREENS.PLAYING) {
      updateTramWorldPose(level);
      syncLevelColliders(level, gameState.tram);
      return;
    }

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

    // --- Tower adjustment (only when NOT in marble drive mode) ---
    const inDriveMode = globalScope.RollingMarble && globalScope.RollingMarble.isDriveMode();
    if (!inDriveMode) {
      const selectedTower = level.towers[gameState.selectedTowerIndex];
      if (selectedTower) {
        const keys = gameState.input.keys;
        let moveY = gameState.input.dockNudgeDir || 0;
        if (keys.ArrowUp || keys.KeyW) {
          moveY -= 1;
        }
        if (keys.ArrowDown || keys.KeyS) {
          moveY += 1;
        }
        if (moveY !== 0) {
          selectedTower.offsetY = clamp(
            selectedTower.offsetY + clamp(moveY, -1, 1) * CONFIG.TOWER_ADJUST_SPEED * dt,
            selectedTower.minOffsetY,
            selectedTower.maxOffsetY
          );
          checkAlignmentStateChange(level);
          syncCalibrationDock();
        }
      }
    }

    // --- Marble physics ---
    if (globalScope.RollingMarble && globalScope.RollingMarble.update) {
      // Auto-hop from W/Up in drive mode if grounded
      const mb = globalScope.RollingMarble.getSnapshot();
      if (inDriveMode && mb.grounded) {
        const keys = gameState.input.keys;
        if (keys.KeyW || keys.ArrowUp) {
          globalScope.RollingMarble.hopOnce();
        }
      }
      globalScope.RollingMarble.update(dt);
      syncMarbleDock();
    }

    updateTramWorldPose(level);
    syncLevelColliders(level, gameState.tram);
  }

  // ---------------------------------------------------------------------------
  // 11. Multi-Layer Rendering Pipeline
  // ---------------------------------------------------------------------------
  function render() {
    ctx.setTransform(
      gameState.viewport.scaleX,
      0,
      0,
      gameState.viewport.scaleY,
      0,
      0
    );
    ctx.clearRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

    const level = getDisplayLevel();
    if (!level) {
      renderMissingLevelsFallback();
      return;
    }

    const isGameplayView =
      gameState.screen === SCREENS.PLAYING || gameState.screen === SCREENS.PAUSED;

    const cacheReady = LayerCache.ensureBaked(level);
    if (cacheReady) {
      ctx.drawImage(
        LayerCache.getFarCanvas(),
        0,
        0,
        CONFIG.LOGICAL_WIDTH,
        CONFIG.LOGICAL_HEIGHT
      );
      renderDriftingClouds(ctx, level);
      ctx.drawImage(
        LayerCache.getMidGroundCanvas(),
        0,
        0,
        CONFIG.LOGICAL_WIDTH,
        CONFIG.LOGICAL_HEIGHT
      );
    } else {
      paintSkyAndSun(ctx, level);
      paintDistantPeaks(ctx, level);
      paintMidFarRidge(ctx, level);
      renderDriftingClouds(ctx, level);
      paintMidgroundRidge(ctx, level);
      paintAtmosphericMist(ctx, level);
      paintForegroundTerrain(ctx, level);
      paintStaticSceneryProps(ctx, level);
    }

    renderDynamicSceneryProps(level);
    renderBridges(level);
    renderPlatforms(level);
    renderTramwayStations(level);
    renderSupportTowers(level, isGameplayView);
    renderCablesAndCabin(level);
    renderWeatherParticles(level);

    // Render the rolling marble on top of world geometry (gameplay only)
    if (isGameplayView && globalScope.RollingMarble && globalScope.RollingMarble.render) {
      globalScope.RollingMarble.render(ctx);
    }

    if (isGameplayView && gameState.settings.showColliders) {
      renderColliderOverlay(level);
    }

    if (gameState.screen === SCREENS.PLAYING) {
      renderInteractiveOverlay();
    }

    if (isGameplayView && gameState.ui.showTelemetry) {
      renderTelemetryCard(level);
    }

    if (gameState.isPaused && !screenOverlays[SCREENS.PAUSED]) {
      renderPausedBanner();
    }
  }

  function renderMissingLevelsFallback() {
    ctx.fillStyle = "#122133";
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 22px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      "Unable to load level definitions (levels/levels.js).",
      CONFIG.LOGICAL_WIDTH / 2,
      CONFIG.LOGICAL_HEIGHT / 2
    );
  }

  // --- Cached Background Painters ---
  function paintSkyAndSun(c, level) {
    const env = level.environment;
    const skyGrad = c.createLinearGradient(0, 0, 0, CONFIG.LOGICAL_HEIGHT * 0.8);
    skyGrad.addColorStop(0, env.skyTop);
    skyGrad.addColorStop(0.56, env.skyMid);
    skyGrad.addColorStop(1, env.skyBottom);
    c.fillStyle = skyGrad;
    c.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

    if (env.horizonGlowColor) {
      const hGlow = c.createLinearGradient(0, CONFIG.LOGICAL_HEIGHT * 0.35, 0, CONFIG.LOGICAL_HEIGHT * 0.78);
      hGlow.addColorStop(0, "rgba(255,255,255,0)");
      hGlow.addColorStop(0.65, env.horizonGlowColor);
      hGlow.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = hGlow;
      c.fillRect(0, CONFIG.LOGICAL_HEIGHT * 0.35, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT * 0.43);
    }

    const sunX = env.sunX || 240;
    const sunY = env.sunY || 148;
    const sunR = env.sunRadius || 170;
    const glow = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, sunR);
    glow.addColorStop(0, env.sunColor);
    glow.addColorStop(0.28, "rgba(255, 230, 185, 0.28)");
    glow.addColorStop(1, "rgba(255, 230, 185, 0)");
    c.fillStyle = glow;
    c.beginPath();
    c.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    c.fill();
  }

  function paintDistantPeaks(c, level) {
    const env = level.environment;
    const peaks = env.farPeaks || [
      { x: -40, y: 490 }, { x: 135, y: 245 }, { x: 295, y: 375 }, { x: 470, y: 205 },
      { x: 645, y: 345 }, { x: 830, y: 185 }, { x: 1005, y: 325 }, { x: 1185, y: 155 }, { x: 1330, y: 310 }
    ];

    c.fillStyle = env.farPeakColor;
    c.beginPath();
    c.moveTo(0, CONFIG.LOGICAL_HEIGHT);
    peaks.forEach((p) => c.lineTo(p.x, p.y));
    c.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    c.closePath();
    c.fill();

    if (env.farPeakShadeColor) {
      c.fillStyle = env.farPeakShadeColor;
      for (let i = 1; i < peaks.length - 1; i += 2) {
        const apex = peaks[i];
        const next = peaks[i + 1];
        c.beginPath();
        c.moveTo(apex.x, apex.y);
        c.lineTo(next.x, next.y);
        c.lineTo(apex.x + 12, CONFIG.LOGICAL_HEIGHT);
        c.closePath();
        c.fill();
      }
    }

    const snowSummits = env.snowSummits || [];
    c.fillStyle = env.snowCapColor;
    snowSummits.forEach((cap) => {
      c.beginPath();
      c.moveTo(cap.apexX, cap.apexY);
      c.lineTo(cap.leftX, cap.leftY);
      c.lineTo(cap.apexX - 10, cap.leftY - 12);
      c.lineTo(cap.apexX + 12, cap.rightY + 8);
      c.lineTo(cap.rightX, cap.rightY);
      c.closePath();
      c.fill();
    });
  }

  function paintMidFarRidge(c, level) {
    const env = level.environment;
    if (!env.midFarRidge || env.midFarRidge.length === 0) {
      return;
    }
    c.fillStyle = env.midFarRidgeColor || env.midRidgeColor;
    c.beginPath();
    c.moveTo(0, CONFIG.LOGICAL_HEIGHT);
    env.midFarRidge.forEach((p) => c.lineTo(p.x, p.y));
    c.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    c.closePath();
    c.fill();
  }

  function paintMidgroundRidge(c, level) {
    const env = level.environment;
    const ridge = env.midRidge || [
      { x: 0, y: 470 }, { x: 190, y: 405 }, { x: 375, y: 455 }, { x: 560, y: 365 },
      { x: 760, y: 420 }, { x: 965, y: 315 }, { x: 1140, y: 270 }, { x: 1280, y: 245 }
    ];

    c.fillStyle = env.midRidgeColor;
    c.beginPath();
    c.moveTo(0, CONFIG.LOGICAL_HEIGHT);
    ridge.forEach((p) => c.lineTo(p.x, p.y));
    c.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    c.closePath();
    c.fill();

    const step = env.treeDensity || 26;
    c.fillStyle = env.treeColor || env.midRidgeColor;
    for (let x = 24; x < CONFIG.LOGICAL_WIDTH; x += step) {
      const y = getTerrainYAt(ridge, x);
      const treeHeight = 14 + ((x * 17) % 14);
      drawPineSilhouette(c, x, y + 3, treeHeight);
    }
  }

  function drawPineSilhouette(c, x, baseY, height) {
    const halfWidth = height * 0.36;
    c.beginPath();
    c.moveTo(x, baseY - height);
    c.lineTo(x - halfWidth, baseY);
    c.lineTo(x + halfWidth, baseY);
    c.closePath();
    c.fill();
  }

  function paintAtmosphericMist(c, level) {
    const env = level.environment;
    if (!env.mistColor) {
      return;
    }
    const mistY = env.mistY || 490;
    const mistH = env.mistHeight || 120;
    const mistGrad = c.createLinearGradient(0, mistY, 0, mistY + mistH);
    mistGrad.addColorStop(0, "rgba(255,255,255,0)");
    mistGrad.addColorStop(0.5, env.mistColor);
    mistGrad.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = mistGrad;
    c.fillRect(0, mistY, CONFIG.LOGICAL_WIDTH, mistH);
  }

  function paintForegroundTerrain(c, level) {
    const env = level.environment;
    const pts = level.terrainPoints;

    const grad = c.createLinearGradient(0, 170, 0, CONFIG.LOGICAL_HEIGHT);
    grad.addColorStop(0, env.terrainTopColor);
    grad.addColorStop(1, env.terrainBottomColor);

    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(0, CONFIG.LOGICAL_HEIGHT);
    pts.forEach((p) => c.lineTo(p.x, p.y));
    c.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    c.closePath();
    c.fill();

    if (env.rockAccentColor) {
      c.fillStyle = env.rockAccentColor;
      for (let i = 0; i < pts.length - 1; i += 1) {
        const p1 = pts[i];
        const p2 = pts[i + 1];
        if (Math.abs(p2.y - p1.y) > 22) {
          c.beginPath();
          c.moveTo(p1.x, p1.y);
          c.lineTo(p2.x, p2.y);
          c.lineTo(p2.x, CONFIG.LOGICAL_HEIGHT);
          c.lineTo((p1.x + p2.x) * 0.5, CONFIG.LOGICAL_HEIGHT);
          c.closePath();
          c.fill();
        }
      }
    }

    c.strokeStyle = env.terrainRimColor || "rgba(226, 240, 250, 0.38)";
    c.lineWidth = env.snowRimThickness || 3;
    c.lineJoin = "round";
    c.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) {
        c.moveTo(p.x, p.y);
      } else {
        c.lineTo(p.x, p.y);
      }
    });
    c.stroke();
  }

  function paintStaticSceneryProps(c, level) {
    (level.sceneryProps || []).forEach((prop) => {
      if (prop.kind === "stream") {
        const w = prop.width || 90;
        const grad = c.createLinearGradient(prop.x - w * 0.5, prop.y, prop.x + w * 0.5, prop.y + 12);
        grad.addColorStop(0, "rgba(56, 189, 248, 0.15)");
        grad.addColorStop(0.5, "rgba(125, 211, 252, 0.52)");
        grad.addColorStop(1, "rgba(56, 189, 248, 0.15)");
        c.fillStyle = grad;
        c.beginPath();
        c.ellipse(prop.x, prop.y + 4, w * 0.5, 6, 0, 0, Math.PI * 2);
        c.fill();
      } else if (prop.kind === "pine-cluster") {
        const count = prop.count || 3;
        const scale = prop.scale || 1;
        c.fillStyle = level.environment.treeColor || "#162c3a";
        for (let i = 0; i < count; i += 1) {
          const offsetX = (i - (count - 1) * 0.5) * 16 * scale;
          const px = prop.x + offsetX;
          const py = getTerrainYAt(level.terrainPoints, px) + 2;
          const h = (24 + (i % 2) * 8) * scale;
          drawPineSilhouette(c, px, py, h);
          drawPineSilhouette(c, px, py - h * 0.35, h * 0.72);
        }
      } else if (prop.kind === "chalet") {
        const s = prop.scale || 1;
        c.fillStyle = prop.wallColor || "#8b5a2b";
        c.fillRect(prop.x - 18 * s, prop.y - 24 * s, 36 * s, 24 * s);
        c.fillStyle = prop.roofColor || "#c0392b";
        c.beginPath();
        c.moveTo(prop.x - 24 * s, prop.y - 24 * s);
        c.lineTo(prop.x, prop.y - 40 * s);
        c.lineTo(prop.x + 24 * s, prop.y - 24 * s);
        c.closePath();
        c.fill();
        c.fillStyle = "#ffe08a";
        c.fillRect(prop.x - 6 * s, prop.y - 18 * s, 10 * s, 10 * s);
      } else if (prop.kind === "boulder") {
        const r = prop.radius || 12;
        c.fillStyle = prop.color || "#5b6670";
        c.beginPath();
        c.ellipse(prop.x, prop.y - r * 0.55, r, r * 0.7, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "rgba(20,30,40,0.45)";
        c.lineWidth = 1;
        c.stroke();
      } else if (prop.kind === "beacon") {
        const h = prop.height || 26;
        c.fillStyle = "#f59e0b";
        c.fillRect(prop.x - 6, prop.y - h, 12, h);
        c.fillStyle = "#ef4444";
        c.beginPath();
        c.arc(prop.x, prop.y - h - 4, 4, 0, Math.PI * 2);
        c.fill();
      }
    });
  }

  function renderDynamicSceneryProps(level) {
    // Reserved for animated props (weather vanes, flags) in later phases.
  }

  function renderDriftingClouds(c, level) {
    const clouds = gameState.scenery.clouds;
    const windDir = level.environment.windDirection || 1;
    clouds.forEach((cloud) => {
      c.save();
      c.globalAlpha = cloud.alpha;
      const px = cloud.x;
      const py = cloud.y;
      const s = cloud.scale;
      c.fillStyle = "rgba(255,255,255,0.85)";
      c.beginPath();
      c.ellipse(px, py, 42 * s, 16 * s, 0, 0, Math.PI * 2);
      c.ellipse(px + 30 * s, py + 4 * s, 30 * s, 12 * s, 0, 0, Math.PI * 2);
      c.ellipse(px - 28 * s, py + 6 * s, 26 * s, 11 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });
  }

  function renderBridges(level) {
    (level.bridges || []).forEach((bridge) => {
      const y1 = bridge.y1 + bridge.swayY;
      const y2 = bridge.y2 + bridge.swayY;
      const sag = bridge.sag || 0;
      const midX = (bridge.x1 + bridge.x2) * 0.5;
      const midY = (y1 + y2) * 0.5 + sag;

      // Cable rails
      ctx.strokeStyle = bridge.railColor || "#94a3b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bridge.x1, y1 - 18);
      ctx.quadraticCurveTo(midX, midY - 18, bridge.x2, y2 - 18);
      ctx.moveTo(bridge.x1, y1 - 10);
      ctx.quadraticCurveTo(midX, midY - 10, bridge.x2, y2 - 10);
      ctx.stroke();

      // Planks
      const steps = Math.max(6, Math.floor((bridge.x2 - bridge.x1) / 14));
      ctx.fillStyle = bridge.plankColor || "#8b5e34";
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const px = bridge.x1 + (bridge.x2 - bridge.x1) * t;
        const py = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2;
        ctx.fillRect(px - 5, py - 2, 10, 4);
      }

      // Vertical hangers
      ctx.strokeStyle = "rgba(148,163,184,0.6)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= steps; i += 2) {
        const t = i / steps;
        const px = bridge.x1 + (bridge.x2 - bridge.x1) * t;
        const py = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2;
        const railY = (1 - t) * (1 - t) * (y1 - 18) + 2 * (1 - t) * t * (midY - 18) + t * t * (y2 - 18);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, railY);
        ctx.stroke();
      }
    });
  }

  function renderPlatforms(level) {
    (level.platforms || []).forEach((plat) => {
      const x = plat.currentX - plat.width * 0.5;
      const y = plat.currentY;
      ctx.fillStyle = plat.color || "rgba(40,60,80,0.85)";
      ctx.fillRect(x, y, plat.width, plat.height);
      ctx.strokeStyle = "rgba(148,163,184,0.8)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, plat.width, plat.height);
    });
  }

  function renderTramwayStations(level) {
    const drawStation = (station, isBase) => {
      const x = station.x - station.width * 0.5;
      const y = station.groundY - station.height;
      ctx.fillStyle = "#2c3e50";
      ctx.fillRect(x, y, station.width, station.height);
      ctx.fillStyle = "#1a252f";
      ctx.fillRect(x - 4, y - 8, station.width + 8, 8);
      // Bullwheel
      ctx.save();
      ctx.translate(station.bullwheelX, station.bullwheelY);
      ctx.rotate(gameState.scenery.wheelAngle * (isBase ? 1 : -1));
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, station.bullwheelRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-station.bullwheelRadius, 0);
      ctx.lineTo(station.bullwheelRadius, 0);
      ctx.moveTo(0, -station.bullwheelRadius);
      ctx.lineTo(0, station.bullwheelRadius);
      ctx.stroke();
      ctx.restore();
      // Windows
      ctx.fillStyle = "#7dd3fc";
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(x + 10 + i * 20, y + 14, 12, 10);
      }
    };
    drawStation(level.stations.base, true);
    drawStation(level.stations.summit, false);
  }

  function renderSupportTowers(level, isGameplay) {
    level.towers.forEach((tower, idx) => {
      const saddleY = tower.baseTopY + tower.offsetY;

      // Legs
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(tower.x - 14, tower.groundY);
      ctx.lineTo(tower.x - 6, saddleY);
      ctx.moveTo(tower.x + 14, tower.groundY);
      ctx.lineTo(tower.x + 6, saddleY);
      ctx.stroke();

      // Cross braces
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 2;
      for (let i = 1; i <= 3; i += 1) {
        const t = i / 4;
        const yL = tower.groundY + (saddleY - tower.groundY) * t;
        const halfW = 14 - (14 - 6) * t;
        ctx.beginPath();
        ctx.moveTo(tower.x - halfW, yL);
        ctx.lineTo(tower.x + halfW, yL);
        ctx.stroke();
      }

      // Sheave battery
      const count = tower.sheaveCount;
      const radius = tower.sheaveRadius;
      const spacing = radius * 2.15;
      const startX = tower.x - ((count - 1) * spacing) * 0.5;

      // Beam
      ctx.fillStyle = "#334155";
      ctx.fillRect(tower.x - (count * spacing) * 0.5, saddleY - 4, count * spacing, 8);

      // Sheaves
      for (let i = 0; i < count; i += 1) {
        const sx = startX + i * spacing;
        ctx.save();
        ctx.translate(sx, saddleY - radius - 2);
        ctx.rotate(gameState.scenery.wheelAngle);
        ctx.fillStyle = "#64748b";
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Target guide line + tolerance band (gameplay only)
      if (isGameplay) {
        const targetY = tower.baseTopY + tower.targetOffsetY - radius - 2;
        const aligned = isTowerAligned(tower);
        const bandColor = aligned ? "rgba(16,185,129,0.22)" : "rgba(245,158,11,0.14)";
        const lineColor = aligned ? "#10b981" : "#f59e0b";

        ctx.fillStyle = bandColor;
        ctx.fillRect(tower.x - 40, targetY - tower.toleranceY, 80, tower.toleranceY * 2);

        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(tower.x - 50, targetY);
        ctx.lineTo(tower.x + 50, targetY);
        ctx.stroke();
        ctx.setLineDash([]);

        if (idx === gameState.selectedTowerIndex) {
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(tower.x, saddleY - radius, 32, 0, Math.PI * 2);
          ctx.stroke();
        } else if (idx === gameState.ui.hoveredTowerIndex) {
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tower.x, saddleY - radius, 30, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    });
  }

  function renderCablesAndCabin(level) {
    const anchors = getCableAnchors(level);
    const spans = buildCableSpans(anchors, level.cable.sagFactor);

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    spans.forEach((span) => {
      ctx.beginPath();
      ctx.moveTo(span.p0.x, span.p0.y);
      ctx.quadraticCurveTo(span.ctrl.x, span.ctrl.y, span.p2.x, span.p2.y);
      ctx.stroke();
    });

    // Cabin
    const tx = gameState.tram.worldX;
    const ty = gameState.tram.worldY;
    if (tx > 0) {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(gameState.tram.swayAngle);
      // Hanger
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 10);
      ctx.stroke();
      // Cabin body
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-18, 10, 36, 30);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-18, 10, 36, 6);
      // Windows
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(-12, 20, 10, 10);
      ctx.fillRect(2, 20, 10, 10);
      ctx.restore();
    }
  }

  function renderWeatherParticles(level) {
    const count = gameState.scenery.activeWeatherCount;
    if (count <= 0 || gameState.settings.reducedMotion) {
      return;
    }
    const pool = gameState.scenery.weatherPool;
    const isStorm = level.environment.weatherType === "storm";
    ctx.fillStyle = isStorm ? "rgba(200,225,255,0.7)" : "rgba(255,255,255,0.85)";
    for (let i = 0; i < count; i += 1) {
      const p = pool[i];
      ctx.globalAlpha = p.alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function renderColliderOverlay(level) {
    ctx.save();
    ctx.strokeStyle = "rgba(56,189,248,0.85)";
    ctx.lineWidth = 1;
    const colliders = CollisionSystem.getWorldColliders(level);
    colliders.forEach((c) => {
      if (c.shape === "circle") {
        ctx.beginPath();
        ctx.arc(c.cx, c.cy, c.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (typeof c.x === "number") {
        ctx.strokeRect(c.x, c.y, c.width, c.height);
      }
    });
    ctx.restore();
  }

  function renderInteractiveOverlay() {
    const mouse = gameState.input.mouse;
    if (!mouse.isInside || !gameState.settings.showCrosshair) {
      return;
    }
    ctx.save();
    ctx.strokeStyle = "rgba(56,189,248,0.6)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mouse.x - 8, mouse.y);
    ctx.lineTo(mouse.x + 8, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 8);
    ctx.lineTo(mouse.x, mouse.y + 8);
    ctx.stroke();
    ctx.restore();
  }

  function renderTelemetryCard(level) {
    const x = 16;
    const y = 16;
    const w = 210;
    const h = 110;
    ctx.save();
    ctx.fillStyle = "rgba(15,30,48,0.82)";
    ctx.strokeStyle = "rgba(56,189,248,0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 12px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`FPS: ${gameState.time.fps.toFixed(0)}`, x + 12, y + 22);
    ctx.fillText(`Tension: ${level.cable.currentTensionKN.toFixed(1)} kN`, x + 12, y + 40);
    ctx.fillText(`Pointer: ${gameState.input.mouse.x.toFixed(0)}, ${gameState.input.mouse.y.toFixed(0)}`, x + 12, y + 58);

    const marble = globalScope.RollingMarble ? globalScope.RollingMarble.getSnapshot() : null;
    if (marble) {
      ctx.fillText(`Marble v: ${marble.speed.toFixed(0)} px/s`, x + 12, y + 76);
      ctx.fillText(`Surface: ${marble.surfaceKind || "air"}`, x + 12, y + 94);
    }
    ctx.restore();
  }

  function renderPausedBanner() {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    ctx.fillStyle = "#fff";
    ctx.font = "700 36px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", CONFIG.LOGICAL_WIDTH / 2, CONFIG.LOGICAL_HEIGHT / 2);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 12. Cable Geometry Helpers
  // ---------------------------------------------------------------------------
  function getCableAnchors(level) {
    const anchors = [];
    anchors.push({
      x: level.stations.base.bullwheelX,
      y: level.stations.base.bullwheelY
    });
    level.towers.forEach((tower) => {
      anchors.push({
        x: tower.x,
        y: tower.baseTopY + tower.offsetY - tower.sheaveRadius
      });
    });
    anchors.push({
      x: level.stations.summit.bullwheelX,
      y: level.stations.summit.bullwheelY
    });
    return anchors;
  }

  function buildCableSpans(anchors, sagFactor) {
    const spans = [];
    for (let i = 0; i < anchors.length - 1; i += 1) {
      const p0 = anchors[i];
      const p2 = anchors[i + 1];
      const midX = (p0.x + p2.x) * 0.5;
      const midY = (p0.y + p2.y) * 0.5 + (sagFactor || 0.12) * Math.abs(p2.x - p0.x) * 0.5;
      spans.push({
        p0,
        p2,
        ctrl: { x: midX, y: midY }
      });
    }
    return spans;
  }

  function evalCablePathPoint(spans, totalProgress) {
    if (spans.length === 0) {
      return { x: 0, y: 0, angle: 0 };
    }
    const t = clamp(totalProgress, 0, 1) * spans.length;
    const idx = Math.min(spans.length - 1, Math.floor(t));
    const localT = t - idx;
    const span = spans[idx];
    const x =
      (1 - localT) * (1 - localT) * span.p0.x +
      2 * (1 - localT) * localT * span.ctrl.x +
      localT * localT * span.p2.x;
    const y =
      (1 - localT) * (1 - localT) * span.p0.y +
      2 * (1 - localT) * localT * span.ctrl.y +
      localT * localT * span.p2.y;
    const dx =
      2 * (1 - localT) * (span.ctrl.x - span.p0.x) +
      2 * localT * (span.p2.x - span.ctrl.x);
    const dy =
      2 * (1 - localT) * (span.ctrl.y - span.p0.y) +
      2 * localT * (span.p2.y - span.ctrl.y);
    return { x, y, angle: Math.atan2(dy, dx) };
  }

  // ---------------------------------------------------------------------------
  // 13. Main Loop
  // ---------------------------------------------------------------------------
  function frame(timestamp) {
    const state = gameState;
    if (!state.time.lastTimestamp) {
      state.time.lastTimestamp = timestamp;
    }
    const rawDelta = (timestamp - state.time.lastTimestamp) / 1000;
    state.time.lastTimestamp = timestamp;
    const dt = Math.min(rawDelta, CONFIG.MAX_DELTA_SECONDS);
    state.time.delta = dt;
    state.time.frameCount += 1;

    // FPS
    state.time.fpsTimer += rawDelta;
    state.time.fpsFrames += 1;
    if (state.time.fpsTimer >= 0.5) {
      state.time.fps = state.time.fpsFrames / state.time.fpsTimer;
      state.time.fpsTimer = 0;
      state.time.fpsFrames = 0;
    }

    update(dt);
    render();

    state.rafId = globalScope.requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------------------
  // 14. Bootstrap
  // ---------------------------------------------------------------------------
  function bootstrap() {
    resizeCanvas();
    setupEventListeners();

    // Attach the Rolling Marble physics module to the engine
    if (globalScope.RollingMarble && globalScope.RollingMarble.attach) {
      globalScope.RollingMarble.attach({
        getLevel: () => gameState.activeLevel,
        getColliders: () => (gameState.activeLevel ? gameState.activeLevel.colliders : null),
        getTerrainYAt: (x) => {
          const level = gameState.activeLevel;
          return level ? getTerrainYAt(level.terrainPoints, x) : 600;
        },
        getBridgeYAt: (bridge, x) => {
          return getBridgeYAt(bridge, x, bridge ? bridge.swayY : 0);
        },
        onLand: (surfaceKind) => {
          AudioFX.play("marbleLand");
        },
        onFall: () => {
          AudioFX.play("marbleFall");
          showToast("Marble fell from the bridge — respawning…", "warning");
        },
        onHop: () => {
          AudioFX.play("marbleHop");
        }
      });
    }

    syncScreenUi();
    syncDomHud();
    syncCalibrationDock();
    syncMarbleDock();
    syncMainMenuUi();
    syncSettingsUi();

    gameState.rafId = globalScope.requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(window);