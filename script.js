/**
 * script.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Phase 1 + Phase 2 + Phase 3 Core Engine
 *
 * Responsibilities:
 *  1. Responsive single-screen 1280x720 HTML5 Canvas with HiDPI scaling
 *  2. JS state-driven screen navigation (Main Menu, Level Selection,
 *     Instructions, Settings, Gameplay, Pause Menu, Level Complete, Exit)
 *  3. Sequential level locking & saved progression across 5 mountain sectors
 *  4. Multi-layer cached Mountain Tramway Environment (offscreen layer buffers,
 *     5 unique level themes, clouds, weather particles, suspended platforms,
 *     narrow bridges, supporting towers, and aerial tramway cables)
 *  5. Standardized 2D collision descriptors & query utilities for all objects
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
  const dockTowerBadge = document.getElementById("dock-tower-badge");
  const dockTowerOffset = document.getElementById("dock-tower-offset");
  const dockAlignmentSummary = document.getElementById("dock-alignment-summary");
  const btnPrevTower = document.getElementById("btn-prev-tower");
  const btnNextTower = document.getElementById("btn-next-tower");
  const btnSheaveUp = document.getElementById("btn-sheave-up");
  const btnSheaveDown = document.getElementById("btn-sheave-down");
  const btnDispatchTram = document.getElementById("btn-dispatch-tram");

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
  // 2. Web Audio Interface Synthesizer (Zero External Asset Dependencies)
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
      // Ignore storage quota or sandboxed file:// restrictions gracefully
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

  /**
   * Builds a mutable runtime copy of a level blueprint including grounded
   * towers, suspended platforms, narrow bridges, environmental props, and
   * collision descriptors.
   *
   * @param {number} levelIndex
   * @returns {object}
   */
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

  /**
   * Creates the central gameState object for Phase 1, 2 & 3.
   */
  function createInitialGameState() {
    const totalLevels = LEVEL_CATALOG.length;
    const settings = loadSavedSettings();
    const savedProgress = readStorageJson(CONFIG.STORAGE_PROGRESS_KEY);
    const levelProgress = buildLevelProgress(savedProgress);
    const initialLevel = totalLevels > 0 ? createLevelRuntime(0) : null;
    const cloudCount = initialLevel ? initialLevel.environment.cloudCount : 4;

    return {
      phase: "PHASE_3_ENVIRONMENT",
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
  // 4. Collision Compatibility System (All Environment & Tramway Objects)
  // ---------------------------------------------------------------------------

  /**
   * Updates standardized collision geometry across all world objects in a level.
   * Ensures terrain, stations, towers, sheave saddles, suspended platforms,
   * narrow bridges, cables, boulders/beacons, and the tram cabin stay synced.
   */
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
  // 5. Offscreen Multi-Layer Rendering Cache (Phase 3 Canvas Optimization)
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

      // Bake Layer 1: Sky + Sun/Moon + Distant Peaks + Snow Caps + Mid-Far Ridge
      farCtx.setTransform(sx, 0, 0, sy, 0, 0);
      farCtx.clearRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
      paintSkyAndSun(farCtx, level);
      paintDistantPeaks(farCtx, level);
      paintMidFarRidge(farCtx, level);

      // Bake Layer 2: Midground Pine Ridge + Mist + Foreground Terrain + Static Props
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

  /**
   * Loads a level by zero-based index and resets level-specific state.
   * Respects sequential level locking unless options.bypassLock is true.
   */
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

    syncDomHud();
    syncCalibrationDock();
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

      if (event.repeat) {
        return;
      }

      handleDiscreteKeyAction(event.code, isFocusedControl);
    });

    globalScope.addEventListener("keyup", (event) => {
      gameState.input.keys[event.code] = false;
    });

    globalScope.addEventListener("blur", () => {
      gameState.input.keys = Object.create(null);
      gameState.input.mouse.isDown = false;
      gameState.input.drag.active = false;
      gameState.input.dockNudgeDir = 0;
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
        // Ignored when browser blocks script tab closure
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

    updateTramWorldPose(level);
    syncLevelColliders(level, gameState.tram);
  }

  // ---------------------------------------------------------------------------
  // 11. Multi-Layer Rendering Pipeline (Cached Static Layers + Dynamic Scene)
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

    // Blit Layer 1 (Sky + Sun + Far Peaks + Mid-Far Ridge) -> Drifting Clouds -> Blit Layer 2 (Pine Ridge + Mist + Foreground Terrain)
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

  // --- Cached Background Painters (run only when level or size changes) ---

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
      { x: -40, y: 490 },
      { x: 135, y: 245 },
      { x: 295, y: 375 },
      { x: 470, y: 205 },
      { x: 645, y: 345 },
      { x: 830, y: 185 },
      { x: 1005, y: 325 },
      { x: 1185, y: 155 },
      { x: 1330, y: 310 }
    ];

    c.fillStyle = env.farPeakColor;
    c.beginPath();
    c.moveTo(0, CONFIG.LOGICAL_HEIGHT);
    peaks.forEach((p) => c.lineTo(p.x, p.y));
    c.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    c.closePath();
    c.fill();

    // Subtle shaded western/eastern ridge facets for 3D alpine relief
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
      { x: 0, y: 470 },
      { x: 190, y: 405 },
      { x: 375, y: 455 },
      { x: 560, y: 365 },
      { x: 760, y: 420 },
      { x: 965, y: 315 },
      { x: 1140, y: 270 },
      { x: 1280, y: 245 }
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

    // Subtle diagonal geological cliff strata inside terrain slope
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
        const cx = prop.x;
        const cy = prop.y;
        c.save();
        c.translate(cx, cy);
        c.scale(s, s);
        c.fillStyle = "#33261d";
        c.fillRect(-16, -20, 32, 20);
        c.fillStyle = "#7c2d12";
        c.beginPath();
        c.moveTo(-21, -18);
        c.lineTo(0, -32);
        c.lineTo(21, -18);
        c.closePath();
        c.fill();
        c.fillStyle = "#fde68a";
        c.fillRect(-9, -13, 6, 6);
        c.fillRect(3, -13, 6, 6);
        c.restore();
      } else if (prop.kind === "boulder") {
        const r = prop.radius || 12;
        c.save();
        c.translate(prop.x, prop.y);
        c.fillStyle = "#475569";
        c.beginPath();
        c.moveTo(-r, 2);
        c.lineTo(-r * 0.72, -r * 0.9);
        c.lineTo(r * 0.25, -r * 1.15);
        c.lineTo(r * 0.95, -r * 0.45);
        c.lineTo(r, 2);
        c.closePath();
        c.fill();
        c.strokeStyle = "rgba(226, 232, 240, 0.28)";
        c.lineWidth = 1.2;
        c.stroke();
        c.restore();
      }
    });
  }

  // --- Dynamic Per-Frame Scene Renderers ---

  function renderDriftingClouds(c, level) {
    const env = level.environment;
    gameState.scenery.clouds.forEach((cloud) => {
      c.save();
      c.translate(cloud.x, cloud.y);
      c.scale(cloud.scale, cloud.scale);
      c.globalAlpha = cloud.alpha;

      // Subtle underside shadow puff
      if (env.cloudShadowTint) {
        c.fillStyle = env.cloudShadowTint;
        c.beginPath();
        c.arc(2, 6, 24, 0, Math.PI * 2);
        c.arc(28, 2, 29, 0, Math.PI * 2);
        c.arc(58, 5, 22, 0, Math.PI * 2);
        c.fill();
      }

      c.fillStyle = env.cloudTint;
      c.beginPath();
      c.arc(0, 0, 26, 0, Math.PI * 2);
      c.arc(28, -8, 32, 0, Math.PI * 2);
      c.arc(62, -2, 24, 0, Math.PI * 2);
      c.arc(-28, 4, 20, 0, Math.PI * 2);
      c.arc(26, 10, 24, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });
  }

  function renderDynamicSceneryProps(level) {
    const pulse = (Math.sin(gameState.time.elapsed * 4.2) + 1) * 0.5;
    (level.sceneryProps || []).forEach((prop) => {
      if (prop.kind !== "beacon") {
        return;
      }
      const h = prop.height || 26;
      ctx.save();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(prop.x, prop.y);
      ctx.lineTo(prop.x, prop.y - h);
      ctx.stroke();

      ctx.fillStyle = "#475569";
      ctx.fillRect(prop.x - 5, prop.y - 4, 10, 5);

      ctx.fillStyle = `rgba(245, 158, 11, ${(0.45 + pulse * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - h - 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function renderBridges(level) {
    (level.bridges || []).forEach((bridge) => {
      const x1 = bridge.x1;
      const x2 = bridge.x2;
      const y1 = bridge.y1;
      const y2 = bridge.y2;
      const sag = bridge.sag || 12;
      const swayY = bridge.swayY || 0;
      const postH = bridge.postHeight || 19;
      const ctrlX = (x1 + x2) * 0.5;
      const ctrlY = (y1 + y2) * 0.5 + sag + swayY;

      ctx.save();

      // Anchor stone abutments & steel support posts at both ends
      [
        { x: x1, y: y1, groundY: bridge.groundY1 },
        { x: x2, y: y2, groundY: bridge.groundY2 }
      ].forEach((end) => {
        if (end.groundY > end.y) {
          ctx.fillStyle = "#334155";
          ctx.fillRect(end.x - 6, end.y, 12, end.groundY - end.y + 4);
        }
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(end.x, end.y + 2);
        ctx.lineTo(end.x, end.y - postH);
        ctx.stroke();
      });

      // Upper suspension handrail cable
      ctx.strokeStyle = bridge.cableColor || "#cbd5e1";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - postH);
      ctx.quadraticCurveTo(ctrlX, ctrlY - postH * 0.72, x2, y2 - postH);
      ctx.stroke();

      // Lower deck carrier cable
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
      ctx.stroke();

      // Vertical suspender ropes and individual narrow bridge planks
      const plankCount = bridge.plankCount || 14;
      const deckColor = bridge.deckColor || "#92623a";
      for (let i = 0; i <= plankCount; i += 1) {
        const t = i / plankCount;
        const px = x1 + (x2 - x1) * t;
        const deckY = getBridgeYAt(bridge, px, swayY);
        const railCtrl = ctrlY - postH * 0.72;
        const inv = 1 - t;
        const railY =
          inv * inv * (y1 - postH) +
          2 * inv * t * railCtrl +
          t * t * (y2 - postH);

        if (i % 2 === 0) {
          ctx.strokeStyle = "rgba(148, 163, 184, 0.65)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, railY);
          ctx.lineTo(px, deckY);
          ctx.stroke();
        }

        if (i < plankCount) {
          ctx.fillStyle = deckColor;
          ctx.fillRect(px - 4, deckY - 2, 8, 4.5);
          ctx.strokeStyle = "rgba(15, 23, 42, 0.5)";
          ctx.lineWidth = 0.8;
          ctx.strokeRect(px - 4, deckY - 2, 8, 4.5);
        }
      }

      ctx.restore();
    });
  }

  function renderPlatforms(level) {
    const pulse = (Math.sin(gameState.time.elapsed * 3.4) + 1) * 0.5;
    (level.platforms || []).forEach((plat) => {
      const px = plat.currentX;
      const py = plat.currentY;
      const halfW = plat.width * 0.5;
      const leftX = px - halfW;
      const rightX = px + halfW;

      ctx.save();

      // Structural support: cliffside truss struts, tower bracket, or overhead suspension cables
      if (plat.anchorMode === "cliff") {
        const ax = plat.anchorX || rightX + 35;
        const ay = plat.resolvedAnchorY || py + 8;
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(px < ax ? rightX - 6 : leftX + 6, py + 4);
        ctx.moveTo(ax, ay + 16);
        ctx.lineTo(px, py + plat.height);
        ctx.stroke();
      } else if (plat.anchorMode === "tower") {
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(px - 16, py + plat.height + 16);
        ctx.lineTo(leftX + 10, py + plat.height);
        ctx.moveTo(px + 16, py + plat.height + 16);
        ctx.lineTo(rightX - 10, py + plat.height);
        ctx.stroke();
      } else {
        const anchorY = plat.anchorY || py - 70;
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(leftX + 10, anchorY);
        ctx.lineTo(leftX + 10, py);
        ctx.moveTo(rightX - 10, anchorY);
        ctx.lineTo(rightX - 10, py);
        ctx.stroke();
      }

      // Safety guardrail stanchions & top rail
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(leftX + 4, py);
      ctx.lineTo(leftX + 4, py - 14);
      ctx.lineTo(rightX - 4, py - 14);
      ctx.lineTo(rightX - 4, py);
      ctx.moveTo(px, py);
      ctx.lineTo(px, py - 14);
      ctx.stroke();

      // Main platform steel deck beam
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(leftX, py, plat.width, plat.height);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(leftX, py, plat.width, plat.height);

      // High-visibility safety amber trim stripe
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(leftX + 2, py + 2, plat.width - 4, 3);

      // Corner safety marker LED
      ctx.fillStyle = `rgba(56, 189, 248, ${(0.5 + pulse * 0.5).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(leftX + 4, py - 15, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  function renderWeatherParticles(level) {
    const env = level.environment;
    const count = gameState.scenery.activeWeatherCount;
    if (count <= 0) {
      return;
    }

    const pool = gameState.scenery.weatherPool;
    const isStorm = env.weatherType === "storm";
    const isMist = env.weatherType === "mist";
    const windDir = env.windDirection || 1;

    ctx.save();
    ctx.fillStyle = env.particleColor || "rgba(255, 255, 255, 0.55)";
    ctx.strokeStyle = env.particleColor || "rgba(235, 246, 255, 0.72)";

    for (let i = 0; i < count; i += 1) {
      const p = pool[i];
      ctx.globalAlpha = p.alpha;
      if (isStorm) {
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - windDir * 9, p.y + 8);
        ctx.stroke();
      } else if (isMist) {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 6.5, p.size * 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function renderTramwayStations(level) {
    drawStation(level.stations.base, false);
    drawStation(level.stations.summit, true);
  }

  function drawStation(station, isSummit) {
    const leftX = station.x - station.width * 0.5;
    const topY = station.groundY - station.height;

    ctx.save();

    ctx.fillStyle = "#3b4754";
    ctx.fillRect(leftX - 8, station.groundY - 12, station.width + 16, 18);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(leftX - 8, station.groundY - 12, station.width + 16, 18);

    ctx.fillStyle = "#1f2d3d";
    ctx.fillRect(leftX, topY, station.width, station.height - 10);
    ctx.strokeStyle = "#7c94ad";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(leftX, topY, station.width, station.height - 10);

    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.moveTo(leftX - 6, topY);
    ctx.lineTo(leftX + station.width * 0.5, topY - 14);
    ctx.lineTo(leftX + station.width + 6, topY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#fde68a";
    const winStartX = isSummit ? leftX + 34 : leftX + 14;
    for (let i = 0; i < 3; i += 1) {
      ctx.fillRect(winStartX + i * 20, topY + 12, 12, 12);
    }

    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(station.x, topY + 14);
    ctx.lineTo(station.bullwheelX, station.bullwheelY);
    ctx.stroke();

    drawSpokedWheel(
      station.bullwheelX,
      station.bullwheelY,
      station.bullwheelRadius,
      gameState.scenery.wheelAngle * (isSummit ? 1 : -1),
      "#cbd5e1",
      "#f59e0b"
    );

    ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
    ctx.font = "700 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(station.label, station.x, station.groundY + 19);

    ctx.restore();
  }

  function drawSpokedWheel(cx, cy, radius, angle, rimColor, hubColor) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rimColor;
    ctx.lineWidth = radius > 10 ? 3 : 2;
    ctx.stroke();

    ctx.strokeStyle = "rgba(148, 163, 184, 0.7)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i += 1) {
      const theta = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(theta) * -radius, Math.sin(theta) * -radius);
      ctx.lineTo(Math.cos(theta) * radius, Math.sin(theta) * radius);
      ctx.stroke();
    }

    ctx.fillStyle = hubColor;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.5, radius * 0.25), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function renderSupportTowers(level, showCalibrationGuides) {
    level.towers.forEach((tower, idx) => {
      const isSelected = showCalibrationGuides && idx === gameState.selectedTowerIndex;
      const isHovered = showCalibrationGuides && idx === gameState.ui.hoveredTowerIndex;
      const aligned = isTowerAligned(tower);
      const saddleY = tower.baseTopY + tower.offsetY;
      const targetSaddleY = tower.baseTopY + tower.targetOffsetY;

      ctx.save();

      ctx.fillStyle = "#475569";
      ctx.fillRect(tower.x - 24, tower.groundY - 6, 14, 12);
      ctx.fillRect(tower.x + 10, tower.groundY - 6, 14, 12);

      ctx.strokeStyle = isSelected ? "#e2e8f0" : "#94a3b8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tower.x - 17, tower.groundY - 4);
      ctx.lineTo(tower.x - 7, tower.baseTopY);
      ctx.moveTo(tower.x + 17, tower.groundY - 4);
      ctx.lineTo(tower.x + 7, tower.baseTopY);
      ctx.stroke();

      const segments = Math.max(3, Math.floor(tower.height / 36));
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.7)";
      for (let s = 0; s < segments; s += 1) {
        const t1 = s / segments;
        const t2 = (s + 1) / segments;
        const y1 = lerp(tower.groundY - 6, tower.baseTopY + 4, t1);
        const y2 = lerp(tower.groundY - 6, tower.baseTopY + 4, t2);
        const hw1 = lerp(16, 7, t1);
        const hw2 = lerp(16, 7, t2);

        ctx.beginPath();
        ctx.moveTo(tower.x - hw1, y1);
        ctx.lineTo(tower.x + hw2, y2);
        ctx.moveTo(tower.x + hw1, y1);
        ctx.lineTo(tower.x - hw2, y2);
        ctx.stroke();
      }

      if (showCalibrationGuides) {
        const bandTop = targetSaddleY - tower.toleranceY;
        const bandHeight = tower.toleranceY * 2;
        ctx.fillStyle = aligned
          ? "rgba(16, 185, 129, 0.22)"
          : "rgba(56, 189, 248, 0.14)";
        ctx.fillRect(tower.x - 32, bandTop, 64, bandHeight);

        ctx.strokeStyle = aligned
          ? "rgba(52, 211, 153, 0.9)"
          : "rgba(56, 189, 248, 0.75)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(tower.x - 36, targetSaddleY);
        ctx.lineTo(tower.x + 36, targetSaddleY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tower.x, tower.baseTopY + 18);
      ctx.lineTo(tower.x, saddleY);
      ctx.stroke();

      ctx.fillStyle = "#334155";
      ctx.fillRect(tower.x - 18, tower.baseTopY - 3, 36, 5);

      const beamSpan = (tower.sheaveCount - 1) * (tower.sheaveRadius * 2.15);
      const beamWidth = Math.max(34, beamSpan + 18);
      ctx.fillStyle =
        showCalibrationGuides && aligned
          ? "#10b981"
          : isSelected
            ? "#f59e0b"
            : "#64748b";
      ctx.fillRect(tower.x - beamWidth * 0.5, saddleY - 3, beamWidth, 6);

      const startX = tower.x - beamSpan * 0.5;
      for (let w = 0; w < tower.sheaveCount; w += 1) {
        const sx =
          tower.sheaveCount === 1
            ? tower.x
            : startX + w * (beamSpan / (tower.sheaveCount - 1));
        drawSpokedWheel(
          sx,
          saddleY - tower.sheaveRadius,
          tower.sheaveRadius,
          gameState.scenery.wheelAngle * 1.8,
          isSelected ? "#fde68a" : "#cbd5e1",
          showCalibrationGuides && aligned ? "#10b981" : "#38bdf8"
        );
      }

      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected
          ? aligned
            ? "rgba(52, 211, 153, 0.95)"
            : "rgba(245, 158, 11, 0.9)"
          : "rgba(56, 189, 248, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(tower.x, saddleY - tower.sheaveRadius, 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle =
        showCalibrationGuides && aligned
          ? "#6ee7b7"
          : isSelected
            ? "#fbbf24"
            : "#cbd5e1";
      ctx.font = "700 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(tower.id, tower.x, saddleY - tower.sheaveRadius * 2 - 14);

      ctx.restore();
    });
  }

  function getCableAnchors(level) {
    const anchors = [
      {
        x: level.stations.base.bullwheelX,
        y: level.stations.base.bullwheelY - level.stations.base.bullwheelRadius
      }
    ];

    level.towers.forEach((tower) => {
      const saddleY = tower.baseTopY + tower.offsetY;
      anchors.push({
        x: tower.x,
        y: saddleY - tower.sheaveRadius * 2
      });
    });

    anchors.push({
      x: level.stations.summit.bullwheelX,
      y: level.stations.summit.bullwheelY - level.stations.summit.bullwheelRadius
    });

    return anchors;
  }

  function buildCableSpans(anchors, sag) {
    const spans = [];
    for (let i = 0; i < anchors.length - 1; i += 1) {
      const p0 = anchors[i];
      const p2 = anchors[i + 1];
      spans.push({
        p0,
        ctrl: {
          x: (p0.x + p2.x) * 0.5,
          y: (p0.y + p2.y) * 0.5 + sag
        },
        p2
      });
    }
    return spans;
  }

  function evalQuadraticPoint(p0, ctrl, p2, t) {
    const inv = 1 - t;
    const x = inv * inv * p0.x + 2 * inv * t * ctrl.x + t * t * p2.x;
    const y = inv * inv * p0.y + 2 * inv * t * ctrl.y + t * t * p2.y;
    const dx = 2 * inv * (ctrl.x - p0.x) + 2 * t * (p2.x - ctrl.x);
    const dy = 2 * inv * (ctrl.y - p0.y) + 2 * t * (p2.y - ctrl.y);
    return { x, y, angle: Math.atan2(dy, dx) };
  }

  function evalCablePathPoint(spans, totalProgress) {
    if (spans.length === 0) {
      return { x: 0, y: 0, angle: 0 };
    }
    const clamped = clamp(totalProgress, 0, 0.999999);
    const scaled = clamped * spans.length;
    const spanIndex = Math.min(spans.length - 1, Math.floor(scaled));
    const localT = scaled - spanIndex;
    const span = spans[spanIndex];
    return evalQuadraticPoint(span.p0, span.ctrl, span.p2, localT);
  }

  function renderCablesAndCabin(level) {
    const spans = updateTramWorldPose(level);

    ctx.strokeStyle = "rgba(15, 23, 42, 0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    spans.forEach((span, idx) => {
      const returnOffset = 18;
      if (idx === 0) {
        ctx.moveTo(span.p0.x, span.p0.y + returnOffset);
      }
      ctx.quadraticCurveTo(
        span.ctrl.x,
        span.ctrl.y + returnOffset,
        span.p2.x,
        span.p2.y + returnOffset
      );
    });
    ctx.stroke();

    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    spans.forEach((span, idx) => {
      if (idx === 0) {
        ctx.moveTo(span.p0.x, span.p0.y);
      }
      ctx.quadraticCurveTo(span.ctrl.x, span.ctrl.y, span.p2.x, span.p2.y);
    });
    ctx.stroke();

    ctx.strokeStyle = "rgba(203, 213, 225, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    spans.forEach((span, idx) => {
      if (idx === 0) {
        ctx.moveTo(span.p0.x, span.p0.y - 1);
      }
      ctx.quadraticCurveTo(
        span.ctrl.x,
        span.ctrl.y - 1,
        span.p2.x,
        span.p2.y - 1
      );
    });
    ctx.stroke();

    if (spans.length > 0) {
      drawTramCabin(
        gameState.tram.worldX,
        gameState.tram.worldY,
        gameState.tram.cableAngle
      );
    }
  }

  function drawTramCabin(cableX, cableY, cableAngle) {
    ctx.save();
    ctx.translate(cableX, cableY);

    ctx.save();
    ctx.rotate(cableAngle);
    ctx.fillStyle = "#334155";
    ctx.fillRect(-14, -6, 28, 6);
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(-8, -3, 3, 0, Math.PI * 2);
    ctx.arc(8, -3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.rotate(gameState.tram.swayAngle);

    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 22);
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    drawRoundedRect(ctx, -22, 22, 44, 10, 4);
    ctx.fill();

    ctx.fillStyle = "#dc2626";
    drawRoundedRect(ctx, -24, 30, 48, 28, 6);
    ctx.fill();

    ctx.fillStyle = "#991b1b";
    ctx.fillRect(-24, 48, 48, 5);

    ctx.fillStyle = "#bae6fd";
    drawRoundedRect(ctx, -18, 34, 10, 11, 2);
    ctx.fill();
    drawRoundedRect(ctx, -5, 34, 10, 11, 2);
    ctx.fill();
    drawRoundedRect(ctx, 8, 34, 10, 11, 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Optional developer/educational overlay visualizing standardized collision
   * bounds across platforms, bridges, towers, sheaves, stations, and tram.
   */
  function renderColliderOverlay(level) {
    const colliders = CollisionSystem.getWorldColliders(level);
    ctx.save();
    ctx.lineWidth = 1.25;
    ctx.font = "600 9px Consolas, monospace";
    ctx.textAlign = "left";

    colliders.forEach((box) => {
      const color =
        box.kind === "suspended-platform" || box.kind === "narrow-bridge"
          ? "rgba(52, 211, 153, 0.85)"
          : box.kind === "sheave-saddle" || box.kind === "tram"
            ? "rgba(251, 191, 36, 0.88)"
            : "rgba(56, 189, 248, 0.72)";
      ctx.strokeStyle = color;
      ctx.strokeRect(box.x, box.y, box.width, box.height);
      ctx.fillStyle = color;
      ctx.fillText(box.id, box.x + 2, box.y - 3);
    });

    ctx.restore();
  }

  function renderInteractiveOverlay() {
    const mouse = gameState.input.mouse;

    if (mouse.clickPulse > 0 && mouse.lastClick) {
      const radius = (1 - mouse.clickPulse) * 34 + 6;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${mouse.clickPulse.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mouse.lastClick.x, mouse.lastClick.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (mouse.isInside && gameState.settings.showCrosshair) {
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.72)";
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      ctx.moveTo(mouse.x - 10, mouse.y);
      ctx.lineTo(mouse.x - 3, mouse.y);
      ctx.moveTo(mouse.x + 3, mouse.y);
      ctx.lineTo(mouse.x + 10, mouse.y);
      ctx.moveTo(mouse.x, mouse.y - 10);
      ctx.lineTo(mouse.x, mouse.y - 3);
      ctx.moveTo(mouse.x, mouse.y + 3);
      ctx.lineTo(mouse.x, mouse.y + 10);
      ctx.stroke();

      const coordText = `${Math.round(mouse.x)}, ${Math.round(mouse.y)}`;
      const labelX =
        mouse.x > CONFIG.LOGICAL_WIDTH - 92 ? mouse.x - 74 : mouse.x + 12;
      const labelY = mouse.y < 84 ? mouse.y + 18 : mouse.y - 8;

      ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
      drawRoundedRect(ctx, labelX - 4, labelY - 12, 66, 16, 4);
      ctx.fill();

      ctx.fillStyle = "#bae6fd";
      ctx.font = "600 10px Consolas, monospace";
      ctx.textAlign = "left";
      ctx.fillText(coordText, labelX, labelY);
      ctx.restore();
    }
  }

  function renderTelemetryCard(level) {
    const cardW = 384;
    const cardH = 154;
    const cardX = CONFIG.LOGICAL_WIDTH - cardW - 14;
    const cardY = CONFIG.LOGICAL_HEIGHT - cardH - 14;

    const selectedTower = level.towers[gameState.selectedTowerIndex];
    const mouse = gameState.input.mouse;
    const offsetStr = selectedTower
      ? `${selectedTower.id} (${selectedTower.offsetY >= 0 ? "+" : ""}${selectedTower.offsetY.toFixed(1)} px)`
      : "None";

    ctx.save();

    ctx.fillStyle = "rgba(10, 18, 28, 0.78)";
    ctx.strokeStyle = "rgba(148, 184, 218, 0.28)";
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fbbf24";
    ctx.font = "700 11px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText(
      `SYSTEM TELEMETRY  [${gameState.status}]  ${gameState.time.fps} FPS`,
      cardX + 12,
      cardY + 20
    );

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 11px Consolas, monospace";
    const lines = [
      `Level:    ${level.id}/${gameState.totalLevels} · ${level.environment.themeName || level.difficulty} (${level.environment.windSpeedMs.toFixed(1)} m/s)`,
      `World:    ${level.towers.length} pylons · ${(level.platforms || []).length} plat · ${(level.bridges || []).length} bridges · ${level.cable.currentTensionKN} kN`,
      `Selected: ${offsetStr}`,
      `Pointer:  (${Math.round(mouse.x)}, ${Math.round(mouse.y)}) · Last Key: ${gameState.input.lastKeyPressed}`
    ];

    lines.forEach((line, idx) => {
      ctx.fillText(line, cardX + 12, cardY + 42 + idx * 18);
    });

    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 10px Consolas, monospace";
    ctx.fillText(
      "Keys: [1-5] Levels  [A/D] Tower  [W/S or ↑/↓] Sheave",
      cardX + 12,
      cardY + 123
    );
    ctx.fillText(
      "      [Space/Esc] Pause  [Enter] Dispatch  [C] Colliders  [H] HUD",
      cardX + 12,
      cardY + 139
    );

    ctx.restore();
  }

  function renderPausedBanner() {
    ctx.save();
    ctx.fillStyle = "rgba(8, 15, 25, 0.45)";
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

    const boxW = 300;
    const boxH = 82;
    const boxX = (CONFIG.LOGICAL_WIDTH - boxW) * 0.5;
    const boxY = (CONFIG.LOGICAL_HEIGHT - boxH) * 0.5;

    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = "rgba(245, 158, 11, 0.7)";
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fde68a";
    ctx.font = "700 20px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SIMULATION PAUSED", CONFIG.LOGICAL_WIDTH * 0.5, boxY + 36);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 12px Consolas, monospace";
    ctx.fillText("Press Space or click Resume", CONFIG.LOGICAL_WIDTH * 0.5, boxY + 60);
    ctx.restore();
  }

  function drawRoundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width * 0.5, height * 0.5);
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + width - r, y);
    context.quadraticCurveTo(x + width, y, x + width, y + r);
    context.lineTo(x + width, y + height - r);
    context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    context.lineTo(x + r, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // ---------------------------------------------------------------------------
  // 12. Main Game Loop (requestAnimationFrame)
  // ---------------------------------------------------------------------------

  function gameLoop(timestamp) {
    const time = gameState.time;
    if (time.lastTimestamp === 0) {
      time.lastTimestamp = timestamp;
    }

    const rawDelta = (timestamp - time.lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDelta, 0), CONFIG.MAX_DELTA_SECONDS);
    time.lastTimestamp = timestamp;
    time.delta = dt;
    time.frameCount += 1;

    time.fpsTimer += rawDelta;
    time.fpsFrames += 1;
    if (time.fpsTimer >= 0.5) {
      time.fps = Math.round(time.fpsFrames / time.fpsTimer);
      time.fpsTimer = 0;
      time.fpsFrames = 0;
    }

    update(dt);
    render();

    gameState.rafId = globalScope.requestAnimationFrame(gameLoop);
  }

  // ---------------------------------------------------------------------------
  // 13. Boot Sequence
  // ---------------------------------------------------------------------------

  function boot() {
    resizeCanvas();
    setupEventListeners();
    renderLevelSelectCards();
    syncSettingsUi();
    navigateTo(SCREENS.MAIN_MENU);

    globalScope.CableSheaveApp = {
      SCREENS,
      getState: () => gameState,
      collision: CollisionSystem,
      invalidateRenderCache: LayerCache.invalidate,
      navigateTo,
      startLevel,
      loadLevel,
      resetCurrentLevel,
      togglePause,
      toggleTelemetry,
      dispatchTram,
      completeCurrentLevel,
      updateSetting,
      resetProgress
    };

    gameState.rafId = globalScope.requestAnimationFrame(gameLoop);
  }

  boot();
})(window);
