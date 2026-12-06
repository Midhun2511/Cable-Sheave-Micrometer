/**
 * script.js
 * -----------------------------------------------------------------------------
 * Phase 1: Project Setup — Core Engine for Cable-Sheave Calibration Challenge
 *
 * Responsibilities:
 *  1. Responsive HTML5 Canvas setup (fixed 1280 x 720 logical space, HiDPI aware)
 *  2. Initialized game state variables & multi-level progression stubs (Levels 1-5)
 *  3. Keyboard and mouse event listeners with accurate logical coordinate mapping
 *  4. Framerate-independent game loop driven by requestAnimationFrame
 *  5. Layered mountain tramway background, towers, sheaves, cable, and HUD telemetry
 */

(function initializeGame(globalScope) {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Engine Configuration & Logical Coordinate System
  // ---------------------------------------------------------------------------
  const CONFIG = {
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    MAX_DELTA_SECONDS: 0.05,
    TOWER_HIT_RADIUS: 44,
    TOWER_ADJUST_SPEED: 48, // logical px per second when testing keyboard input
    MIN_LEVEL_ARCHITECTURE: 5
  };

  // DOM References
  const gameContainer = document.getElementById("game-container");
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const hudLevelCaption = document.getElementById("hud-level-caption");
  const btnPause = document.getElementById("btn-pause");
  const btnReset = document.getElementById("btn-reset");
  const btnHud = document.getElementById("btn-hud");
  const levelPills = Array.from(document.querySelectorAll(".level-pill"));

  if (!gameContainer || !canvas || !ctx) {
    return;
  }

  const LEVEL_CATALOG = Array.isArray(globalScope.GAME_LEVELS)
    ? globalScope.GAME_LEVELS
    : [];

  const getTerrainYAt =
    globalScope.LevelUtils && typeof globalScope.LevelUtils.getTerrainYAt === "function"
      ? globalScope.LevelUtils.getTerrainYAt
      : function fallbackTerrainY() {
          return 540;
        };

  // ---------------------------------------------------------------------------
  // 2. Game State Initialization
  // ---------------------------------------------------------------------------

  /**
   * Generates initial drifting clouds for the mountain sky.
   * @returns {Array<{x: number, y: number, scale: number, speed: number, alpha: number}>}
   */
  function createInitialClouds() {
    return [
      { x: 140, y: 112, scale: 1.05, speed: 9.5, alpha: 0.72 },
      { x: 470, y: 84, scale: 0.8, speed: 6.5, alpha: 0.58 },
      { x: 820, y: 138, scale: 1.2, speed: 11.0, alpha: 0.68 },
      { x: 1130, y: 95, scale: 0.9, speed: 7.8, alpha: 0.62 }
    ];
  }

  /**
   * Builds a mutable runtime copy of a level blueprint so resets never mutate
   * the static data inside levels/levels.js.
   *
   * @param {number} levelIndex
   * @returns {object}
   */
  function createLevelRuntime(levelIndex) {
    const blueprint = LEVEL_CATALOG[levelIndex] || LEVEL_CATALOG[0];
    const baseTerrainY = getTerrainYAt(blueprint.terrainPoints, blueprint.stations.base.x);
    const summitTerrainY = getTerrainYAt(blueprint.terrainPoints, blueprint.stations.summit.x);

    const towers = blueprint.towers.map((tower) => {
      const groundY = getTerrainYAt(blueprint.terrainPoints, tower.x);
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

    return {
      id: blueprint.id,
      code: blueprint.code,
      name: blueprint.name,
      subtitle: blueprint.subtitle,
      difficulty: blueprint.difficulty,
      parTimeSeconds: blueprint.parTimeSeconds,
      environment: { ...blueprint.environment },
      terrainPoints: blueprint.terrainPoints.map((pt) => ({ ...pt })),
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
      cable: {
        ...blueprint.cable,
        currentTensionKN: blueprint.cable.baseTensionKN
      },
      objectives: { ...blueprint.objectives }
    };
  }

  /**
   * Creates the central gameState object for Phase 1 and future phases.
   */
  function createInitialGameState() {
    const totalLevels = LEVEL_CATALOG.length;

    return {
      phase: "PHASE_1_SETUP",
      status: "ACTIVE", // "ACTIVE" | "PAUSED"
      isPaused: false,

      // Level progression architecture (preserved for 5+ playable levels)
      currentLevelIndex: 0,
      totalLevels,
      architectureValid: totalLevels >= CONFIG.MIN_LEVEL_ARCHITECTURE,
      levelProgress: LEVEL_CATALOG.map((lvl, idx) => ({
        levelId: lvl.id,
        unlocked: idx === 0,
        completed: false,
        bestAccuracyPct: 0,
        attempts: 0
      })),
      activeLevel: totalLevels > 0 ? createLevelRuntime(0) : null,

      // Calibration & simulation placeholders for Phase 2+
      selectedTowerIndex: 0,
      tram: {
        spanProgress: 0.42, // Positioned cleanly on the lower span in Phase 1
        swayAngle: 0
      },

      // Timing & loop telemetry
      time: {
        elapsed: 0,
        delta: 0,
        lastTimestamp: 0,
        fps: 60,
        frameCount: 0,
        fpsTimer: 0,
        fpsFrames: 0
      },

      // Responsive canvas scaling info
      viewport: {
        cssWidth: CONFIG.LOGICAL_WIDTH,
        cssHeight: CONFIG.LOGICAL_HEIGHT,
        dpr: 1,
        scaleX: 1,
        scaleY: 1
      },

      // Keyboard & mouse input state
      input: {
        keys: Object.create(null),
        lastKeyPressed: "None",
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

      // Ambient scenery state
      scenery: {
        clouds: createInitialClouds(),
        wheelAngle: 0
      },

      // UI / HUD flags
      ui: {
        showTelemetry: true,
        hoveredTowerIndex: -1
      },

      rafId: null
    };
  }

  const gameState = createInitialGameState();

  // ---------------------------------------------------------------------------
  // 3. Level Switching & HUD Synchronization
  // ---------------------------------------------------------------------------

  /**
   * Loads a level by zero-based index and resets level-specific state.
   * @param {number} levelIndex
   */
  function loadLevel(levelIndex) {
    if (levelIndex < 0 || levelIndex >= LEVEL_CATALOG.length) {
      return;
    }

    gameState.currentLevelIndex = levelIndex;
    gameState.activeLevel = createLevelRuntime(levelIndex);
    gameState.selectedTowerIndex = 0;
    gameState.ui.hoveredTowerIndex = -1;
    gameState.tram.swayAngle = 0;

    syncDomHud();
  }

  /**
   * Resets the current level to its initial blueprint values.
   */
  function resetCurrentLevel() {
    loadLevel(gameState.currentLevelIndex);
  }

  /**
   * Toggles the simulation pause state.
   */
  function togglePause() {
    gameState.isPaused = !gameState.isPaused;
    gameState.status = gameState.isPaused ? "PAUSED" : "ACTIVE";
    syncDomHud();
  }

  /**
   * Toggles the on-canvas Phase 1 telemetry panel.
   */
  function toggleTelemetry() {
    gameState.ui.showTelemetry = !gameState.ui.showTelemetry;
    syncDomHud();
  }

  /**
   * Synchronizes the lightweight HTML HUD bar with current gameState.
   */
  function syncDomHud() {
    const level = gameState.activeLevel;
    if (hudLevelCaption && level) {
      hudLevelCaption.textContent = `${level.code} · ${level.name}`;
    }

    levelPills.forEach((pill, index) => {
      pill.classList.toggle("is-active", index === gameState.currentLevelIndex);
    });

    if (btnPause) {
      btnPause.textContent = gameState.isPaused ? "Resume" : "Pause";
      btnPause.classList.toggle("is-toggled", gameState.isPaused);
    }

    if (btnHud) {
      btnHud.classList.toggle("is-toggled", gameState.ui.showTelemetry);
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Responsive Canvas Sizing & Coordinate Conversion
  // ---------------------------------------------------------------------------

  /**
   * Resizes the HTML5 canvas backing store to match the responsive container
   * and devicePixelRatio while keeping drawing logic in 1280 x 720 space.
   */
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
    }

    gameState.viewport.cssWidth = rect.width;
    gameState.viewport.cssHeight = rect.height;
    gameState.viewport.dpr = dpr;
    gameState.viewport.scaleX = backingWidth / CONFIG.LOGICAL_WIDTH;
    gameState.viewport.scaleY = backingHeight / CONFIG.LOGICAL_HEIGHT;
  }

  /**
   * Maps browser client coordinates (mouse events) to logical 1280 x 720 space.
   *
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{x: number, y: number}}
   */
  function clientToLogicalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const normX = (clientX - rect.left) / (rect.width || 1);
    const normY = (clientY - rect.top) / (rect.height || 1);

    return {
      x: clamp(normX * CONFIG.LOGICAL_WIDTH, 0, CONFIG.LOGICAL_WIDTH),
      y: clamp(normY * CONFIG.LOGICAL_HEIGHT, 0, CONFIG.LOGICAL_HEIGHT)
    };
  }

  /**
   * Clamps a numeric value between min and max.
   * @param {number} value
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /**
   * Finds which tower sheave head is closest to the logical pointer coordinates.
   * @param {number} x
   * @param {number} y
   * @returns {number} Tower index, or -1 if none within hit radius
   */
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

  // ---------------------------------------------------------------------------
  // 5. Keyboard & Mouse Event Listeners
  // ---------------------------------------------------------------------------

  function setupEventListeners() {
    // Mouse listeners on the game canvas
    canvas.addEventListener("mousemove", (event) => {
      const pos = clientToLogicalCoords(event.clientX, event.clientY);
      gameState.input.mouse.x = pos.x;
      gameState.input.mouse.y = pos.y;
      gameState.input.mouse.isInside = true;
      gameState.ui.hoveredTowerIndex = findHoveredTower(pos.x, pos.y);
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

      const hitTower = findHoveredTower(pos.x, pos.y);
      if (hitTower !== -1) {
        gameState.selectedTowerIndex = hitTower;
      }
    });

    canvas.addEventListener("mouseup", () => {
      gameState.input.mouse.isDown = false;
    });

    canvas.addEventListener("mouseleave", () => {
      gameState.input.mouse.isInside = false;
      gameState.input.mouse.isDown = false;
      gameState.ui.hoveredTowerIndex = -1;
    });

    // Keyboard listeners on window
    globalScope.addEventListener("keydown", (event) => {
      const preventKeys = [
        "Space",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight"
      ];
      if (preventKeys.includes(event.code)) {
        event.preventDefault();
      }

      gameState.input.keys[event.code] = true;
      gameState.input.lastKeyPressed = event.key === " " ? "Space" : event.key;

      if (event.repeat) {
        return;
      }

      handleDiscreteKeyAction(event.code);
    });

    globalScope.addEventListener("keyup", (event) => {
      gameState.input.keys[event.code] = false;
    });

    // Reset held keys/mouse if user leaves the browser tab
    globalScope.addEventListener("blur", () => {
      gameState.input.keys = Object.create(null);
      gameState.input.mouse.isDown = false;
    });

    // HUD button interactions (blur after click so Space doesn't double-trigger)
    levelPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        const levelIdx = Number(pill.dataset.level);
        if (!Number.isNaN(levelIdx)) {
          loadLevel(levelIdx);
        }
        pill.blur();
      });
    });

    if (btnPause) {
      btnPause.addEventListener("click", () => {
        togglePause();
        btnPause.blur();
      });
    }

    if (btnReset) {
      btnReset.addEventListener("click", () => {
        resetCurrentLevel();
        btnReset.blur();
      });
    }

    if (btnHud) {
      btnHud.addEventListener("click", () => {
        toggleTelemetry();
        btnHud.blur();
      });
    }

    // Responsive container resize observation
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(() => resizeCanvas());
      observer.observe(gameContainer);
    }
    globalScope.addEventListener("resize", resizeCanvas);
  }

  /**
   * Handles single-press keyboard shortcuts (pause, reset, level switching).
   * @param {string} code
   */
  function handleDiscreteKeyAction(code) {
    if (code === "Space" || code === "KeyP") {
      togglePause();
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

    // Select towers with Left / Right or A / D
    const level = gameState.activeLevel;
    if (level && level.towers.length > 0) {
      if (code === "ArrowRight" || code === "KeyD") {
        gameState.selectedTowerIndex =
          (gameState.selectedTowerIndex + 1) % level.towers.length;
        return;
      }
      if (code === "ArrowLeft" || code === "KeyA") {
        gameState.selectedTowerIndex =
          (gameState.selectedTowerIndex - 1 + level.towers.length) %
          level.towers.length;
        return;
      }
    }

    // Quick-switch Levels 1-5 via number row or numpad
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
      loadLevel(levelKeyMap[code]);
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Update Step (Framerate-Independent)
  // ---------------------------------------------------------------------------

  /**
   * Advances ambient mountain atmosphere, input test adjustments, and timers.
   * @param {number} dt Delta time in seconds
   */
  function update(dt) {
    const level = gameState.activeLevel;
    if (!level) {
      return;
    }

    // Fade mouse click pulse even when paused or active
    if (gameState.input.mouse.clickPulse > 0) {
      gameState.input.mouse.clickPulse = Math.max(
        0,
        gameState.input.mouse.clickPulse - dt * 2.4
      );
    }

    if (gameState.isPaused) {
      return;
    }

    gameState.time.elapsed += dt;

    // Gentle bullwheel & sheave idle rotation
    gameState.scenery.wheelAngle =
      (gameState.scenery.wheelAngle + dt * 0.7) % (Math.PI * 2);

    // Subtle wind-driven cabin sway
    const windFactor = level.environment.windSpeedMs * 0.0045;
    gameState.tram.swayAngle =
      Math.sin(gameState.time.elapsed * 1.9) * (0.018 + windFactor);

    // Drift clouds across the mountain sky
    const windDir = level.environment.windDirection || 1;
    const windBoost = 1 + level.environment.windSpeedMs * 0.14;
    gameState.scenery.clouds.forEach((cloud) => {
      cloud.x += cloud.speed * windBoost * windDir * dt;
      if (cloud.x > CONFIG.LOGICAL_WIDTH + 140) {
        cloud.x = -140;
      } else if (cloud.x < -140) {
        cloud.x = CONFIG.LOGICAL_WIDTH + 140;
      }
    });

    // Live keyboard calibration preview for selected tower sheave saddle
    const selectedTower = level.towers[gameState.selectedTowerIndex];
    if (selectedTower) {
      const keys = gameState.input.keys;
      let moveY = 0;
      if (keys.ArrowUp || keys.KeyW) {
        moveY -= 1;
      }
      if (keys.ArrowDown || keys.KeyS) {
        moveY += 1;
      }
      if (moveY !== 0) {
        selectedTower.offsetY = clamp(
          selectedTower.offsetY + moveY * CONFIG.TOWER_ADJUST_SPEED * dt,
          selectedTower.minOffsetY,
          selectedTower.maxOffsetY
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Rendering Pipeline (Mountain Tramway Scene + Phase 1 Feedback)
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

    const level = gameState.activeLevel;
    if (!level) {
      renderMissingLevelsFallback();
      return;
    }

    renderSkyAndClouds(level);
    renderDistantPeaks(level);
    renderMidgroundRidge(level);
    renderForegroundTerrain(level);
    renderTramwayStations(level);
    renderSupportTowers(level);
    renderCablesAndCabin(level);
    renderInteractiveOverlay(level);

    if (gameState.ui.showTelemetry) {
      renderTelemetryCard(level);
    }

    if (gameState.isPaused) {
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

  function renderSkyAndClouds(level) {
    const env = level.environment;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, CONFIG.LOGICAL_HEIGHT * 0.78);
    skyGrad.addColorStop(0, env.skyTop);
    skyGrad.addColorStop(0.55, env.skyMid);
    skyGrad.addColorStop(1, env.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

    // Soft alpine sun glow
    const sunX = 240;
    const sunY = 148;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 170);
    glow.addColorStop(0, env.sunColor);
    glow.addColorStop(0.35, "rgba(255, 230, 185, 0.25)");
    glow.addColorStop(1, "rgba(255, 230, 185, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 170, 0, Math.PI * 2);
    ctx.fill();

    // Layered drifting clouds
    gameState.scenery.clouds.forEach((cloud) => {
      ctx.save();
      ctx.translate(cloud.x, cloud.y);
      ctx.scale(cloud.scale, cloud.scale);
      ctx.fillStyle = env.cloudTint;
      ctx.globalAlpha = cloud.alpha;

      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(28, -8, 32, 0, Math.PI * 2);
      ctx.arc(62, -2, 24, 0, Math.PI * 2);
      ctx.arc(-28, 4, 20, 0, Math.PI * 2);
      ctx.arc(26, 10, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function renderDistantPeaks(level) {
    const env = level.environment;
    const peaks = [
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

    ctx.fillStyle = env.farPeakColor;
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.LOGICAL_HEIGHT);
    peaks.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Crisp sunlit snow caps on highest background summits
    const snowSummits = [
      { apexX: 135, apexY: 245, leftX: 82, leftY: 318, rightX: 185, rightY: 300 },
      { apexX: 470, apexY: 205, leftX: 405, leftY: 288, rightX: 525, rightY: 272 },
      { apexX: 830, apexY: 185, leftX: 760, leftY: 274, rightX: 890, rightY: 256 },
      { apexX: 1185, apexY: 155, leftX: 1110, leftY: 245, rightX: 1245, rightY: 230 }
    ];

    ctx.fillStyle = env.snowCapColor;
    snowSummits.forEach((cap) => {
      ctx.beginPath();
      ctx.moveTo(cap.apexX, cap.apexY);
      ctx.lineTo(cap.leftX, cap.leftY);
      ctx.lineTo(cap.apexX - 10, cap.leftY - 12);
      ctx.lineTo(cap.apexX + 12, cap.rightY + 8);
      ctx.lineTo(cap.rightX, cap.rightY);
      ctx.closePath();
      ctx.fill();
    });
  }

  function renderMidgroundRidge(level) {
    const env = level.environment;
    const ridge = [
      { x: 0, y: 470 },
      { x: 190, y: 405 },
      { x: 375, y: 455 },
      { x: 560, y: 365 },
      { x: 760, y: 420 },
      { x: 965, y: 315 },
      { x: 1140, y: 270 },
      { x: 1280, y: 245 }
    ];

    ctx.fillStyle = env.midRidgeColor;
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.LOGICAL_HEIGHT);
    ridge.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Deterministic pine silhouettes along the mid-ground ridge
    ctx.fillStyle = env.midRidgeColor;
    for (let x = 28; x < CONFIG.LOGICAL_WIDTH; x += 26) {
      const y = getTerrainYAt(ridge, x);
      const treeHeight = 14 + ((x * 17) % 13);
      drawPineSilhouette(x, y + 3, treeHeight);
    }
  }

  function drawPineSilhouette(x, baseY, height) {
    const halfWidth = height * 0.36;
    ctx.beginPath();
    ctx.moveTo(x, baseY - height);
    ctx.lineTo(x - halfWidth, baseY);
    ctx.lineTo(x + halfWidth, baseY);
    ctx.closePath();
    ctx.fill();
  }

  function renderForegroundTerrain(level) {
    const env = level.environment;
    const pts = level.terrainPoints;

    const grad = ctx.createLinearGradient(0, 180, 0, CONFIG.LOGICAL_HEIGHT);
    grad.addColorStop(0, env.terrainTopColor);
    grad.addColorStop(1, env.terrainBottomColor);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.LOGICAL_HEIGHT);
    pts.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Subtle snow/granite rim along the active slope
    ctx.strokeStyle = "rgba(226, 240, 250, 0.38)";
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) {
        ctx.moveTo(p.x, p.y);
      } else {
        ctx.lineTo(p.x, p.y);
      }
    });
    ctx.stroke();
  }

  function renderTramwayStations(level) {
    drawStation(level.stations.base, false);
    drawStation(level.stations.summit, true);
  }

  /**
   * Draws either the Base or Summit tramway terminal station with bullwheel.
   * @param {object} station
   * @param {boolean} isSummit
   */
  function drawStation(station, isSummit) {
    const leftX = station.x - station.width * 0.5;
    const topY = station.groundY - station.height;

    ctx.save();

    // Concrete foundation deck
    ctx.fillStyle = "#3b4754";
    ctx.fillRect(leftX - 8, station.groundY - 12, station.width + 16, 18);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(leftX - 8, station.groundY - 12, station.width + 16, 18);

    // Station main structural housing
    ctx.fillStyle = "#1f2d3d";
    ctx.fillRect(leftX, topY, station.width, station.height - 10);
    ctx.strokeStyle = "#7c94ad";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(leftX, topY, station.width, station.height - 10);

    // Slanted alpine roof overhang
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.moveTo(leftX - 6, topY);
    ctx.lineTo(leftX + station.width * 0.5, topY - 14);
    ctx.lineTo(leftX + station.width + 6, topY);
    ctx.closePath();
    ctx.fill();

    // Warm station control windows
    ctx.fillStyle = "#fde68a";
    const winStartX = isSummit ? leftX + 34 : leftX + 14;
    for (let i = 0; i < 3; i += 1) {
      ctx.fillRect(winStartX + i * 20, topY + 12, 12, 12);
    }

    // Bullwheel support bracket & spinning bullwheel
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

    // Compact station label
    ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
    ctx.font = "700 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(station.label, station.x, station.groundY + 19);

    ctx.restore();
  }

  /**
   * Draws a spoked pulley wheel (used for station bullwheels and tower sheaves).
   */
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

    // Spokes
    ctx.strokeStyle = "rgba(148, 163, 184, 0.7)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i += 1) {
      const theta = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(theta) * -radius, Math.sin(theta) * -radius);
      ctx.lineTo(Math.cos(theta) * radius, Math.sin(theta) * radius);
      ctx.stroke();
    }

    // Center hub
    ctx.fillStyle = hubColor;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.5, radius * 0.25), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function renderSupportTowers(level) {
    level.towers.forEach((tower, idx) => {
      const isSelected = idx === gameState.selectedTowerIndex;
      const isHovered = idx === gameState.ui.hoveredTowerIndex;
      const saddleY = tower.baseTopY + tower.offsetY;

      ctx.save();

      // Concrete footings anchored in mountain terrain
      ctx.fillStyle = "#475569";
      ctx.fillRect(tower.x - 24, tower.groundY - 6, 14, 12);
      ctx.fillRect(tower.x + 10, tower.groundY - 6, 14, 12);

      // Tapered steel lattice legs
      ctx.strokeStyle = isSelected ? "#e2e8f0" : "#94a3b8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tower.x - 17, tower.groundY - 4);
      ctx.lineTo(tower.x - 7, tower.baseTopY);
      ctx.moveTo(tower.x + 17, tower.groundY - 4);
      ctx.lineTo(tower.x + 7, tower.baseTopY);
      ctx.stroke();

      // Lattice cross-bracing segments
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

      // Vertical calibration mast extension inside top of pylon
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tower.x, tower.baseTopY + 18);
      ctx.lineTo(tower.x, saddleY);
      ctx.stroke();

      // Maintenance catwalk crossbar
      ctx.fillStyle = "#334155";
      ctx.fillRect(tower.x - 18, tower.baseTopY - 3, 36, 5);

      // Sheave battery beam & grooved roller wheels
      const beamSpan = (tower.sheaveCount - 1) * (tower.sheaveRadius * 2.15);
      const beamWidth = Math.max(34, beamSpan + 18);
      ctx.fillStyle = isSelected ? "#f59e0b" : "#64748b";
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
          "#38bdf8"
        );
      }

      // Hover / selection engineering indicator ring
      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected
          ? "rgba(245, 158, 11, 0.9)"
          : "rgba(56, 189, 248, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(tower.x, saddleY - tower.sheaveRadius, 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Tower ID tag above saddle
      ctx.fillStyle = isSelected ? "#fbbf24" : "#cbd5e1";
      ctx.font = "700 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(tower.id, tower.x, saddleY - tower.sheaveRadius * 2 - 14);

      ctx.restore();
    });
  }

  /**
   * Builds the sequence of cable anchor nodes from Base -> Towers -> Summit.
   */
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

  /**
   * Evaluates a quadratic Bezier span at t in [0, 1].
   */
  function evalQuadraticPoint(p0, ctrl, p2, t) {
    const inv = 1 - t;
    const x = inv * inv * p0.x + 2 * inv * t * ctrl.x + t * t * p2.x;
    const y = inv * inv * p0.y + 2 * inv * t * ctrl.y + t * t * p2.y;
    const dx = 2 * inv * (ctrl.x - p0.x) + 2 * t * (p2.x - ctrl.x);
    const dy = 2 * inv * (ctrl.y - p0.y) + 2 * t * (p2.y - ctrl.y);
    return { x, y, angle: Math.atan2(dy, dx) };
  }

  function renderCablesAndCabin(level) {
    const anchors = getCableAnchors(level);
    const sag = level.cable.sagFactor;
    const spans = [];

    for (let i = 0; i < anchors.length - 1; i += 1) {
      const p0 = anchors[i];
      const p2 = anchors[i + 1];
      const ctrl = {
        x: (p0.x + p2.x) * 0.5,
        y: (p0.y + p2.y) * 0.5 + sag
      };
      spans.push({ p0, ctrl, p2 });
    }

    // Lower return cable (subtle background depth)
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

    // Primary track / haul cable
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

    // Specular metallic highlight on upper cable edge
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

    // Render alpine tram cabin hanging cleanly on the first span
    if (spans.length > 0) {
      const cabinPoint = evalQuadraticPoint(
        spans[0].p0,
        spans[0].ctrl,
        spans[0].p2,
        gameState.tram.spanProgress
      );
      drawTramCabin(cabinPoint.x, cabinPoint.y, cabinPoint.angle);
    }
  }

  function drawTramCabin(cableX, cableY, cableAngle) {
    ctx.save();
    ctx.translate(cableX, cableY);

    // Roller carriage aligned to cable tangent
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

    // Hanging cabin body with subtle wind sway
    ctx.rotate(gameState.tram.swayAngle);

    // Hanger arm
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 22);
    ctx.stroke();

    // Cabin roof & lower shell
    ctx.fillStyle = "#e2e8f0";
    drawRoundedRect(ctx, -22, 22, 44, 10, 4);
    ctx.fill();

    ctx.fillStyle = "#dc2626";
    drawRoundedRect(ctx, -24, 30, 48, 28, 6);
    ctx.fill();

    // Cabin stripe & panoramic windows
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

  function renderInteractiveOverlay() {
    const mouse = gameState.input.mouse;

    // Expanding click ripple feedback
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

    // Engineering crosshair reticle when cursor is inside canvas
    if (mouse.isInside) {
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
      `Level:    ${level.id}/${gameState.totalLevels} · ${level.difficulty} (Wind ${level.environment.windSpeedMs.toFixed(1)} m/s)`,
      `Towers:   ${level.towers.length} pylons · Tension ${level.cable.currentTensionKN} kN`,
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
      "      [Space] Pause  [R] Reset   [H] Toggle HUD",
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

  /**
   * Draws a rounded rectangle path without relying on newer ctx.roundRect support.
   */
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
  // 8. Main Game Loop (requestAnimationFrame)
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

    // Smoothed FPS readout updated twice per second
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
  // 9. Boot Sequence
  // ---------------------------------------------------------------------------

  function boot() {
    resizeCanvas();
    setupEventListeners();
    syncDomHud();

    // Expose read-only inspection hooks for debugging in browser DevTools
    globalScope.CableSheaveApp = {
      getState: () => gameState,
      loadLevel,
      resetCurrentLevel,
      togglePause
    };

    gameState.rafId = globalScope.requestAnimationFrame(gameLoop);
  }

  boot();
})(window);
