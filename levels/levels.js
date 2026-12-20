/**
 * levels/levels.js
 * -----------------------------------------------------------------------------
 * Cable-Sheave Calibration Challenge — Level Definitions
 * Phase 12: LVL-04 Multi-Node Calibration.
 * Phase 13: LVL-05 Master Calibration Challenge (5 chained bridges, changing
 *           crosswinds, moving sections, 3 rotating mirrors, checkpoints,
 *           final destination, timer & lives).
 *
 * SINGLE IIFE. Exports:
 *   LEVELS      — object keyed by "LVL-01" … "LVL-05" (primary API)
 *   LEVEL_ORDER — ["LVL-01", …, "LVL-05"]
 *   GAME_LEVELS — array view of LEVELS in LEVEL_ORDER
 *   LevelUtils  — { getLevel, getTerrainYAt, getTerrainNormalAt, getBridgeYAt }
 */
(function initializeLevels(globalScope) {
  "use strict";

  const LEVELS = {
    /* ====================================================================== */
    "LVL-01": {
      code: "LVL-01",
      name: "Alpine Valley Crossing",
      subtitle: "Single bridge · introductory calibration",
      biome: "alpine",
      difficulty: 1,
      timeLimitSec: 180,
      lives: 3,
      windProfile: "calm",
      initialMicrometers: 1,
      stations: {
        base:   { x: 120,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1120, width: 96, height: 46, groundY: 340 }
      },
      terrain: {
        type: "alpine",
        points: [
          { x: 0, y: 560 }, { x: 120, y: 540 }, { x: 320, y: 545 },
          { x: 640, y: 545 }, { x: 960, y: 520 }, { x: 1120, y: 340 },
          { x: 1280, y: 320 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 320, x2: 540, y1: 520, y2: 520, sag: 14,
          initialDeckOffset: 38, initialSpanExtra: 0, initialStiffness: 0.65,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0 }
      ],
      towers: [
        { id: "T1", x: 260, height: 140, groundY: 560, passableBase: true, archClearance: 64 }
      ],
      platforms: [],
      hazards: [],
      checkpoints: [{ id: "CP1", x: 640, y: 500, r: 26, label: "Valley Midpoint" }],
      mirrors: [],
      movingSections: [],
      finalDestination: { x: 1120, y: 300, r: 34 },
      windZones: [],
      micrometerTargets: [
        { bridgeId: "B1", axis: "width", targetPx: 220, tolerancePx: 4 }
      ],
      completion: {
        requireAllBridgesSafe: true,
        requireAllMirrorsAligned: false,
        requireAllCheckpoints: false,
        maxLives: 3, timeLimitSec: 180,
        goalX: 1120, goalY: 300,
        title: "Alpine Valley Crossing Calibrated!",
        unlockNext: "LVL-02"
      },
      tutorial: {
        badge: "BEGINNER GUIDE",
        steps: [
          { title: "Widen the Narrow Bridge", text: "Adjust Bridge B1 to match the target width (220 px)." },
          { title: "Set Deck Height", text: "Raise or lower the deck to the target micrometer height." },
          { title: "Commit the Node", text: "Press K or click the node chip to commit." },
          { title: "Release the Marble", text: "Press G to release the marble onto the bridge." },
          { title: "Reach the Summit", text: "Guide the marble to the summit station." }
        ]
      }
    },

    /* ====================================================================== */
    "LVL-02": {
      code: "LVL-02",
      name: "Twin Ridge Ascent",
      subtitle: "Two bridges · dual calibration",
      biome: "alpine",
      difficulty: 2,
      timeLimitSec: 200,
      lives: 3,
      windProfile: "breeze",
      initialMicrometers: 1,
      stations: {
        base:   { x: 110,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 320 }
      },
      terrain: {
        type: "alpine",
        points: [
          { x: 0, y: 560 }, { x: 110, y: 540 }, { x: 300, y: 545 },
          { x: 520, y: 560 }, { x: 760, y: 560 }, { x: 980, y: 520 },
          { x: 1160, y: 320 }, { x: 1280, y: 300 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 300, x2: 500, y1: 520, y2: 520, sag: 14,
          initialDeckOffset: 36, initialSpanExtra: 0, initialStiffness: 0.65,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0 },
        { id: "B2", code: "B2", x1: 760, x2: 990, y1: 500, y2: 500, sag: 16,
          initialDeckOffset: 42, initialSpanExtra: 0, initialStiffness: 0.58,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.2 }
      ],
      towers: [
        { id: "T1", x: 260, height: 140, groundY: 560, passableBase: true, archClearance: 64 },
        { id: "T2", x: 720, height: 150, groundY: 560, passableBase: true, archClearance: 64 }
      ],
      platforms: [
        { id: "P1", currentX: 620, currentY: 470, width: 80 }
      ],
      hazards: [],
      checkpoints: [
        { id: "CP1", x: 410, y: 470, r: 26, label: "West Ridge" },
        { id: "CP2", x: 720, y: 450, r: 26, label: "East Ridge" }
      ],
      mirrors: [],
      movingSections: [],
      finalDestination: { x: 1160, y: 280, r: 34 },
      windZones: [
        { x1: 380, x2: 560, baseForce: 40, gustAmp: 25, periodSec: 6.0 }
      ],
      micrometerTargets: [
        { bridgeId: "B1", axis: "width", targetPx: 200, tolerancePx: 4 },
        { bridgeId: "B2", axis: "width", targetPx: 230, tolerancePx: 4 }
      ],
      completion: {
        requireAllBridgesSafe: true,
        requireAllMirrorsAligned: false,
        requireAllCheckpoints: false,
        maxLives: 3, timeLimitSec: 200,
        goalX: 1160, goalY: 280,
        title: "Twin Ridge Ascent Calibrated!",
        unlockNext: "LVL-03"
      }
    },

    /* ====================================================================== */
    "LVL-03": {
      code: "LVL-03",
      name: "Windy Pass",
      subtitle: "Two bridges · crosswind",
      biome: "windy",
      difficulty: 3,
      timeLimitSec: 220,
      lives: 3,
      windProfile: "windy",
      initialMicrometers: 2,
      stations: {
        base:   { x: 130,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 320 }
      },
      terrain: {
        type: "alpine",
        points: [
          { x: 0, y: 560 }, { x: 130, y: 540 }, { x: 320, y: 545 },
          { x: 560, y: 560 }, { x: 800, y: 560 }, { x: 1000, y: 520 },
          { x: 1160, y: 320 }, { x: 1280, y: 300 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 320, x2: 544, y1: 520, y2: 520, sag: 15,
          initialDeckOffset: 40, initialSpanExtra: 0, initialStiffness: 0.45,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0 },
        { id: "B2", code: "B2", x1: 780, x2: 1010, y1: 500, y2: 500, sag: 17,
          initialDeckOffset: 44, initialSpanExtra: 0, initialStiffness: 0.45,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.4 }
      ],
      towers: [
        { id: "T1", x: 280, height: 140, groundY: 560, passableBase: true, archClearance: 64 },
        { id: "T2", x: 740, height: 150, groundY: 560, passableBase: true, archClearance: 64 }
      ],
      platforms: [
        { id: "P1", currentX: 650, currentY: 470, width: 90 }
      ],
      hazards: [],
      checkpoints: [
        { id: "CP1", x: 420, y: 460, r: 26, label: "Windward Gate 1" },
        { id: "CP2", x: 730, y: 440, r: 26, label: "Windward Gate 2" }
      ],
      mirrors: [],
      movingSections: [],
      finalDestination: { x: 1160, y: 280, r: 34 },
      wind: {
        enabled: true, baseSpeed: 3.4, gustAmplitude: 1.6, gustPeriod: 6.0,
        accelX: -110,
        zones: [{ x1: 300, x2: 1000, accelX: -140, label: "Windy Pass" }],
        safeWindow: { period: 13, duration: 5.0, phase: 2.0 }
      },
      windZones: [
        { x1: 300, x2: 520, baseForce: 70, gustAmp: 45, periodSec: 5.0 },
        { x1: 600, x2: 820, baseForce: -80, gustAmp: 50, periodSec: 4.4 }
      ],
      micrometerTargets: [
        { bridgeId: "B1", axis: "width", targetPx: 224, tolerancePx: 5 },
        { bridgeId: "B2", axis: "width", targetPx: 230, tolerancePx: 5 }
      ],
      completion: {
        requireAllBridgesSafe: true,
        requireAllMirrorsAligned: false,
        requireAllCheckpoints: false,
        maxLives: 3, timeLimitSec: 220,
        goalX: 1160, goalY: 280,
        title: "Windy Pass Calibrated!",
        unlockNext: "LVL-04"
      }
    },

    /* ====================================================================== */
    "LVL-04": {
      code: "LVL-04",
      name: "Deep Canyon Catwalk",
      subtitle: "Multi-Node Calibration · 4 Bridges · 2 Micrometers · 3 Mirrors",
      biome: "canyon",
      difficulty: 4,
      phase: 12,
      timeLimitSec: 240,
      lives: 3,
      windProfile: "gusty",
      initialMicrometers: 2,

      stations: {
        base:   { x: 120,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 300 }
      },

      terrain: {
        type: "canyon",
        points: [
          { x: 0,    y: 560 }, { x: 120,  y: 540 }, { x: 220,  y: 545 },
          { x: 300,  y: 600 }, { x: 380,  y: 660 }, { x: 470,  y: 690 },
          { x: 560,  y: 660 }, { x: 620,  y: 590 }, { x: 660,  y: 540 },
          { x: 700,  y: 590 }, { x: 760,  y: 660 }, { x: 850,  y: 690 },
          { x: 940,  y: 640 }, { x: 1020, y: 540 }, { x: 1100, y: 420 },
          { x: 1160, y: 300 }, { x: 1280, y: 280 }
        ]
      },

      bridges: [
        { id: "B1", code: "B1", x1: 210, x2: 430, y1: 520, y2: 520, sag: 14,
          initialDeckOffset: 32, initialSpanExtra: 0, initialStiffness: 0.62,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0,
          chainGroup: "WEST", chainOrder: 1 },
        { id: "B2", code: "B2", x1: 470, x2: 640, y1: 530, y2: 530, sag: 16,
          initialDeckOffset: 40, initialSpanExtra: 0, initialStiffness: 0.55,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.1,
          chainGroup: "WEST", chainOrder: 2 },
        { id: "B3", code: "B3", x1: 700, x2: 880, y1: 520, y2: 520, sag: 15,
          initialDeckOffset: 36, initialSpanExtra: 0, initialStiffness: 0.58,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 2.2,
          chainGroup: "EAST", chainOrder: 1 },
        { id: "B4", code: "B4", x1: 920, x2: 1100, y1: 480, y2: 480, sag: 18,
          initialDeckOffset: 44, initialSpanExtra: 0, initialStiffness: 0.50,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 3.3,
          chainGroup: "EAST", chainOrder: 2 }
      ],

      towers: [
        { id: "T1", x: 300, height: 150, groundY: 600, passableBase: true, archClearance: 70 },
        { id: "T2", x: 690, height: 170, groundY: 590, passableBase: true, archClearance: 70 },
        { id: "T3", x: 1000, height: 200, groundY: 520, passableBase: true, archClearance: 70 }
      ],

      checkpoints: [
        { id: "CP1", x: 440, y: 470, r: 26, label: "West Ridge Gate" },
        { id: "CP2", x: 670, y: 470, r: 26, label: "Central Spire Gate" },
        { id: "CP3", x: 900, y: 430, r: 26, label: "East Span Gate" }
      ],

      micrometers: [
        { id: "M1", label: "West Chain Micrometer", chainGroup: "WEST", bridgeIds: ["B1", "B2"], stepMm: 0.005 },
        { id: "M2", label: "East Chain Micrometer", chainGroup: "EAST", bridgeIds: ["B3", "B4"], stepMm: 0.005 }
      ],

      mirrors: [
        { id: "MP1", x: 520, y: 360, baseAngle: 0, stepDeg: 45, targetDeg: 45,  switchId: "SW2", switchIndex: 1 },
        { id: "MP2", x: 780, y: 340, baseAngle: 0, stepDeg: 45, targetDeg: 90,  switchId: "SW2", switchIndex: 1 },
        { id: "MP3", x: 1040, y: 300, baseAngle: 0, stepDeg: 45, targetDeg: 135, switchId: "SW2", switchIndex: 1 }
      ],

      barrier: {
        id: "OPT-BARRIER",
        x: 640, topY: 200, bottomY: 560,
        requiredMirrors: 3,
        label: "Optical Barrier — align MP1–MP3 (45°/90°/135°)"
      },

      wind: {
        enabled: true, baseSpeed: 3.6, gustAmplitude: 1.8, gustPeriod: 6.5,
        accelX: -145,
        zones: [
          { x1: 430, x2: 660, accelX: -185, label: "Central Canyon Gale" },
          { x1: 880, x2: 1080, accelX: -120, label: "East Ridge Crosswind" }
        ],
        safeWindow: { period: 14, duration: 5.2, phase: 3.0 }
      },
      windZones: [
        { x1: 430, x2: 660, baseForce: 60, gustAmp: 40, periodSec: 5.0 },
        { x1: 880, x2: 1080, baseForce: -70, gustAmp: 50, periodSec: 4.2 }
      ],

      hazards: [
        { id: "HZ1", x1: 560, x2: 620, killY: 660, label: "Canyon Chasm" },
        { id: "HZ2", x1: 820, x2: 880, killY: 670, label: "Spire Drop" }
      ],

      platforms: [
        { id: "P1", currentX: 660, currentY: 470, width: 70 },
        { id: "P2", currentX: 900, currentY: 430, width: 60 }
      ],

      movingSections: [],
      finalDestination: { x: 1160, y: 260, r: 34 },
      micrometerTargets: [
        { bridgeId: "B1", axis: "width", targetPx: 280, tolerancePx: 3 },
        { bridgeId: "B2", axis: "width", targetPx: 250, tolerancePx: 3 },
        { bridgeId: "B3", axis: "width", targetPx: 300, tolerancePx: 3 },
        { bridgeId: "B4", axis: "width", targetPx: 270, tolerancePx: 3 }
      ],

      completion: {
        requireAllBridgesSafe: true,
        requireAllMirrorsAligned: true,
        requireAllCheckpoints: true,
        maxLives: 3, timeLimitSec: 240,
        goalX: 1160, goalY: 260,
        title: "Deep Canyon Catwalk Calibrated!",
        unlockNext: "LVL-05"
      },

      tutorial: {
        badge: "PHASE 12 · MULTI-NODE",
        steps: [
          { title: "Calibrate Bridge B1", text: "Match B1 width and deck height to its target." },
          { title: "Calibrate Bridge B2", text: "B2 unlocks only after B1 is SAFE (WEST chain)." },
          { title: "Calibrate Bridge B3", text: "Match B3 to its target using Micrometer 2." },
          { title: "Calibrate Bridge B4", text: "B4 unlocks after B3 is SAFE (EAST chain)." },
          { title: "Align Mirrors", text: "Rotate MP1–MP3 to 45°/90°/135° to drop the Optical Barrier." },
          { title: "Release the Marble", text: "All 4 nodes SAFE + 3 mirrors aligned → release and reach the summit." }
        ]
      }
    },

    /* ====================================================================== */
    /* PHASE 13 · LVL-05 · MASTER CALIBRATION CHALLENGE                       */
    /* ====================================================================== */
    "LVL-05": {
      code: "LVL-05",
      name: "Master Calibration Challenge",
      subtitle: "High-Altitude Summit Spire · 5 Bridges · 2 Micrometers · 3 Mirrors",
      biome: "storm-summit",
      difficulty: 5,
      phase: 13,
      timeLimitSec: 210,
      lives: 3,
      windProfile: "gale",
      initialMicrometers: 2,

      stations: {
        base:   { x: 120,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 250 }
      },

      terrain: {
        type: "storm-summit",
        points: [
          { x: 0,    y: 560 }, { x: 120,  y: 540 }, { x: 210,  y: 545 },
          { x: 300,  y: 610 }, { x: 400,  y: 680 }, { x: 500,  y: 720 },
          { x: 600,  y: 690 }, { x: 680,  y: 620 }, { x: 730,  y: 560 },
          { x: 780,  y: 620 }, { x: 860,  y: 690 }, { x: 950,  y: 660 },
          { x: 1030, y: 560 }, { x: 1100, y: 380 }, { x: 1160, y: 250 },
          { x: 1280, y: 230 }
        ]
      },

      /* Five chained bridge nodes: WEST 1→2→3, EAST 1→2 */
      bridges: [
        { id: "B1", code: "B1", x1: 150,  x2: 330,  y1: 470, y2: 470, sag: 10,
          initialDeckOffset: 0, initialSpanExtra: 0, initialStiffness: 0.60,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0,
          chainGroup: "WEST", chainOrder: 1 },
        { id: "B2", code: "B2", x1: 360,  x2: 520,  y1: 400, y2: 400, sag: 14,
          initialDeckOffset: 12, initialSpanExtra: 0, initialStiffness: 0.50,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.0,
          chainGroup: "WEST", chainOrder: 2 },
        { id: "B3", code: "B3", x1: 550,  x2: 720,  y1: 330, y2: 330, sag: 18,
          initialDeckOffset: -8, initialSpanExtra: 0, initialStiffness: 0.45,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 2.0,
          chainGroup: "WEST", chainOrder: 3 },
        { id: "B4", code: "B4", x1: 760,  x2: 930,  y1: 300, y2: 300, sag: 12,
          initialDeckOffset: 4, initialSpanExtra: 0, initialStiffness: 0.70,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 3.0,
          chainGroup: "EAST", chainOrder: 1 },
        { id: "B5", code: "B5", x1: 970,  x2: 1130, y1: 270, y2: 270, sag: 8,
          initialDeckOffset: -2, initialSpanExtra: 0, initialStiffness: 0.75,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 4.0,
          chainGroup: "EAST", chainOrder: 2 }
      ],

      towers: [
        { id: "T1", x: 340,  height: 160, groundY: 620, passableBase: true, archClearance: 70 },
        { id: "T2", x: 735,  height: 180, groundY: 590, passableBase: true, archClearance: 70 },
        { id: "T3", x: 1145, height: 210, groundY: 470, passableBase: true, archClearance: 70 }
      ],

      platforms: [
        { id: "P1", currentX: 540, currentY: 300, width: 64 },
        { id: "P2", currentX: 945, currentY: 250, width: 56 }
      ],

      hazards: [
        { id: "HZ1", x1: 520, x2: 600, killY: 700, label: "West Chasm" },
        { id: "HZ2", x1: 840, x2: 920, killY: 700, label: "East Spire Drop" }
      ],

      checkpoints: [
        { id: "CP1", x: 340, y: 440, r: 28, label: "West Gate" },
        { id: "CP2", x: 640, y: 300, r: 28, label: "Central Spire" },
        { id: "CP3", x: 900, y: 260, r: 28, label: "East Gate" }
      ],

      mirrors: [
        { id: "MP1", x: 640,  y: 250, baseAngle: 0, stepDeg: 45, targetDeg: 45,  switchId: "SW1", switchIndex: 0 },
        { id: "MP2", x: 840,  y: 210, baseAngle: 0, stepDeg: 45, targetDeg: 90,  switchId: "SW2", switchIndex: 1 },
        { id: "MP3", x: 1040, y: 190, baseAngle: 0, stepDeg: 45, targetDeg: 135, switchId: "SW3", switchIndex: 2 }
      ],

      movingSections: [
        { id: "MS1", bridgeId: "B3", amplitudePx: 26, periodSec: 5.5, phase: 0.0 },
        { id: "MS2", bridgeId: "B5", amplitudePx: 20, periodSec: 4.2, phase: 1.3 }
      ],

      micrometers: [
        { id: "M1", label: "West Chain Micrometer", chainGroup: "WEST", bridgeIds: ["B1", "B2", "B3"], stepMm: 0.005 },
        { id: "M2", label: "East Chain Micrometer", chainGroup: "EAST", bridgeIds: ["B4", "B5"], stepMm: 0.005 }
      ],

      wind: {
        enabled: true, baseSpeed: 4.2, gustAmplitude: 2.4, gustPeriod: 5.0,
        accelX: -160,
        zones: [
          { x1: 300, x2: 560,  accelX: 120,  label: "West Summit Gust" },
          { x1: 600, x2: 860,  accelX: -150, label: "Central Summit Gale" },
          { x1: 900, x2: 1140, accelX: 170,  label: "East Summit Gale" }
        ],
        safeWindow: { period: 12, duration: 4.0, phase: 1.5 }
      },

      /* Changing crosswinds — base + sinusoidal gust per zone */
      windZones: [
        { x1: 300, x2: 560,  baseForce: 120,  gustAmp: 90,  periodSec: 4.0 },
        { x1: 600, x2: 860,  baseForce: -150, gustAmp: 110, periodSec: 3.2 },
        { x1: 900, x2: 1140, baseForce: 170,  gustAmp: 130, periodSec: 2.6 }
      ],

      micrometerTargets: [
        { bridgeId: "B1", axis: "width",  targetPx: 180, tolerancePx: 3 },
        { bridgeId: "B3", axis: "offset", targetPx: 0,   tolerancePx: 0.08 },
        { bridgeId: "B5", axis: "width",  targetPx: 160, tolerancePx: 3 }
      ],

      finalDestination: { x: 1160, y: 220, r: 34 },

      completion: {
        requireAllBridgesSafe: true,
        requireAllMirrorsAligned: true,
        requireAllCheckpoints: true,
        maxLives: 3, timeLimitSec: 210,
        goalX: 1160, goalY: 220,
        title: "Master Calibration Challenge Complete!",
        unlockNext: null
      },

      tutorial: {
        badge: "PHASE 13 · MASTER CHALLENGE",
        steps: [
          { title: "Calibrate the WEST Chain", text: "B1 → B2 → B3 unlock in order as each predecessor is SAFE." },
          { title: "Calibrate the EAST Chain", text: "B4 → B5 unlock in order as each predecessor is SAFE." },
          { title: "Align Three Mirrors", text: "Toggle SW1/SW2/SW3 — each rotates its mirror exactly 45°." },
          { title: "Time the Crosswinds", text: "Three changing wind zones push the marble; wait for lulls." },
          { title: "Mind the Moving Sections", text: "B3 and B5 oscillate vertically — cross during safe phases." },
          { title: "Reach the Final Destination", text: "All 5 nodes SAFE + 3 mirrors aligned → cross all checkpoints and reach the summit gate before the 210s timer expires." }
        ]
      }
    }
  };

  const ORDER = ["LVL-01", "LVL-02", "LVL-03", "LVL-04", "LVL-05"];

  /* -------------------------------------------------------------------------- */
  /* LevelUtils — defensive, dual-signature helpers                             */
  /* -------------------------------------------------------------------------- */
  function resolveTerrainPoints(arg1) {
    if (!arg1) return null;
    if (Array.isArray(arg1)) return arg1;
    if (typeof arg1 === "string") {
      const lvl = LEVELS[arg1];
      return lvl && lvl.terrain && Array.isArray(lvl.terrain.points) ? lvl.terrain.points : null;
    }
    if (arg1.terrain && Array.isArray(arg1.terrain.points)) return arg1.terrain.points;
    if (Array.isArray(arg1.terrainPoints)) return arg1.terrainPoints;
    return null;
  }

  function getTerrainYAt(arg1, x) {
    const pts = resolveTerrainPoints(arg1);
    if (!pts || pts.length === 0) return 560;
    if (x <= pts[0].x) return pts[0].y;
    const last = pts.length - 1;
    if (x >= pts[last].x) return pts[last].y;
    for (let i = 0; i < last; i += 1) {
      const a = pts[i], b = pts[i + 1];
      if (x >= a.x && x <= b.x) {
        const t = (x - a.x) / Math.max(1, b.x - a.x);
        return a.y + (b.y - a.y) * t;
      }
    }
    return pts[last].y;
  }

  function getBridgeYAt(bridge, x, swayOffsetY) {
    if (!bridge) return 560;
    const sway = typeof swayOffsetY === "number" ? swayOffsetY : 0;
    const x1 = bridge.x1;
    const x2 = bridge.x2;
    if (typeof x1 !== "number" || typeof x2 !== "number") return 560;
    const y1 = typeof bridge.y1 === "number" ? bridge.y1
             : (typeof bridge.fixedY1 === "number" ? bridge.fixedY1 : 560);
    const y2 = typeof bridge.y2 === "number" ? bridge.y2
             : (typeof bridge.fixedY2 === "number" ? bridge.fixedY2 : y1);
    if (x < x1 || x > x2) return Math.min(y1, y2);
    const t = Math.max(0, Math.min(1, (x - x1) / Math.max(1, x2 - x1)));
    const midY = (y1 + y2) * 0.5 + (bridge.sag || 0);
    return (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2 + sway;
  }

  function getTerrainNormalAt(arg1, x) {
    const pts = resolveTerrainPoints(arg1);
    if (!pts || pts.length < 2) return { nx: 0, ny: -1, slopeAngle: 0 };
    const last = pts.length - 1;
    let p1 = pts[0], p2 = pts[1];
    if (x >= pts[last].x) { p1 = pts[last - 1]; p2 = pts[last]; }
    else {
      for (let i = 0; i < last; i += 1) {
        if (x >= pts[i].x && x <= pts[i + 1].x) { p1 = pts[i]; p2 = pts[i + 1]; break; }
      }
    }
    const dx = p2.x - p1.x || 1;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    return { nx: dy / len, ny: -dx / len, slopeAngle: Math.atan2(dy, dx) };
  }

  /* -------------------------------------------------------------------------- */
  /* Exports — SINGLE IIFE, object-keyed LEVELS + array view                    */
  /* -------------------------------------------------------------------------- */
  globalScope.LEVELS = LEVELS;
  globalScope.LEVEL_ORDER = ORDER;
  globalScope.LevelUtils = {
    getLevel(code) { return LEVELS[code] || LEVELS["LVL-01"]; },
    getTerrainYAt,
    getTerrainNormalAt,
    getBridgeYAt
  };
  globalScope.GAME_LEVELS = ORDER.map((code) => LEVELS[code]);

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      LEVELS, LEVEL_ORDER: ORDER,
      GAME_LEVELS: globalScope.GAME_LEVELS,
      LevelUtils: globalScope.LevelUtils
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
/**
 * levels/levels.js
 * Single IIFE. Exports:
 *   LEVELS      — object keyed by "LVL-01" … "LVL-05" (primary API)
 *   LEVEL_ORDER — ordered array of codes
 *   GAME_LEVELS — array view of LEVELS
 *   LevelUtils  — getLevel / getTerrainYAt / getTerrainNormalAt / getBridgeYAt
 */
(function initializeLevels(globalScope) {
  "use strict";

  const LEVELS = {
    "LVL-01": {
      code: "LVL-01",
      name: "Alpine Valley Crossing",
      subtitle: "Single bridge · introductory calibration",
      biome: "alpine",
      difficulty: 1,
      timeLimitSec: 180,
      lives: 3,
      windProfile: "calm",
      initialMicrometers: 1,
      stations: {
        base:   { x: 120,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1120, width: 96, height: 46, groundY: 340 }
      },
      terrain: {
        type: "alpine",
        points: [
          { x: 0, y: 560 }, { x: 120, y: 540 }, { x: 320, y: 545 },
          { x: 640, y: 545 }, { x: 960, y: 520 }, { x: 1120, y: 340 },
          { x: 1280, y: 320 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 320, x2: 540, y1: 520, y2: 520, sag: 14,
          initialDeckOffset: 38, initialSpanExtra: 0, initialStiffness: 0.65,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0 }
      ],
      towers: [
        { id: "T1", x: 260, height: 140, groundY: 560, passableBase: true, archClearance: 64 }
      ],
      platforms: [],
      hazards: [],
      checkpoints: [{ id: "CP1", x: 640, y: 500, r: 26, label: "Valley Midpoint" }],
      mirrors: [],
      movingSections: [],
      finalDestination: { x: 1120, y: 300, r: 34 },
      windZones: [],
      micrometerTargets: [{ bridgeId: "B1", axis: "width", targetPx: 220, tolerancePx: 4 }],
      completion: {
        requireAllBridgesSafe: true, requireAllMirrorsAligned: false, requireAllCheckpoints: false,
        maxLives: 3, timeLimitSec: 180, goalX: 1120, goalY: 300,
        title: "Alpine Valley Crossing Calibrated!", unlockNext: "LVL-02"
      },
      tutorial: {
        badge: "BEGINNER GUIDE",
        steps: [
          { title: "Widen the Narrow Bridge", text: "Adjust Bridge B1 to match target width 220 px." },
          { title: "Set Deck Height", text: "Raise or lower the deck to the target micrometer height." },
          { title: "Commit the Node", text: "Press K or click the node chip to commit." },
          { title: "Release the Marble", text: "Press G to release the marble onto the bridge." },
          { title: "Reach the Summit", text: "Guide the marble to the summit station." }
        ]
      }
    },

    "LVL-02": {
      code: "LVL-02",
      name: "Twin Ridge Ascent",
      subtitle: "Two bridges · dual calibration",
      biome: "alpine",
      difficulty: 2,
      timeLimitSec: 200,
      lives: 3,
      windProfile: "breeze",
      initialMicrometers: 1,
      stations: {
        base:   { x: 110,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 320 }
      },
      terrain: {
        type: "alpine",
        points: [
          { x: 0, y: 560 }, { x: 110, y: 540 }, { x: 300, y: 545 },
          { x: 520, y: 560 }, { x: 760, y: 560 }, { x: 980, y: 520 },
          { x: 1160, y: 320 }, { x: 1280, y: 300 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 300, x2: 500, y1: 520, y2: 520, sag: 14,
          initialDeckOffset: 36, initialSpanExtra: 0, initialStiffness: 0.65,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0 },
        { id: "B2", code: "B2", x1: 760, x2: 990, y1: 500, y2: 500, sag: 16,
          initialDeckOffset: 42, initialSpanExtra: 0, initialStiffness: 0.58,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.2 }
      ],
      towers: [
        { id: "T1", x: 260, height: 140, groundY: 560, passableBase: true, archClearance: 64 },
        { id: "T2", x: 720, height: 150, groundY: 560, passableBase: true, archClearance: 64 }
      ],
      platforms: [{ id: "P1", currentX: 620, currentY: 470, width: 80 }],
      hazards: [],
      checkpoints: [
        { id: "CP1", x: 410, y: 470, r: 26, label: "West Ridge" },
        { id: "CP2", x: 720, y: 450, r: 26, label: "East Ridge" }
      ],
      mirrors: [],
      movingSections: [],
      finalDestination: { x: 1160, y: 280, r: 34 },
      windZones: [{ x1: 380, x2: 560, baseForce: 40, gustAmp: 25, periodSec: 6.0 }],
      micrometerTargets: [
        { bridgeId: "B1", axis: "width", targetPx: 200, tolerancePx: 4 },
        { bridgeId: "B2", axis: "width", targetPx: 230, tolerancePx: 4 }
      ],
      completion: {
        requireAllBridgesSafe: true, requireAllMirrorsAligned: false, requireAllCheckpoints: false,
        maxLives: 3, timeLimitSec: 200, goalX: 1160, goalY: 280,
        title: "Twin Ridge Ascent Calibrated!", unlockNext: "LVL-03"
      }
    },

    "LVL-03": {
      code: "LVL-03",
      name: "Windy Pass",
      subtitle: "Two bridges · crosswind",
      biome: "windy",
      difficulty: 3,
      timeLimitSec: 220,
      lives: 3,
      windProfile: "windy",
      initialMicrometers: 2,
      stations: {
        base:   { x: 130,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 320 }
      },
      terrain: {
        type: "alpine",
        points: [
          { x: 0, y: 560 }, { x: 130, y: 540 }, { x: 320, y: 545 },
          { x: 560, y: 560 }, { x: 800, y: 560 }, { x: 1000, y: 520 },
          { x: 1160, y: 320 }, { x: 1280, y: 300 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 320, x2: 544, y1: 520, y2: 520, sag: 15,
          initialDeckOffset: 40, initialSpanExtra: 0, initialStiffness: 0.45,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0 },
        { id: "B2", code: "B2", x1: 780, x2: 1010, y1: 500, y2: 500, sag: 17,
          initialDeckOffset: 44, initialSpanExtra: 0, initialStiffness: 0.45,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.4 }
      ],
      towers: [
        { id: "T1", x: 280, height: 140, groundY: 560, passableBase: true, archClearance: 64 },
        { id: "T2", x: 740, height: 150, groundY: 560, passableBase: true, archClearance: 64 }
      ],
      platforms: [{ id: "P1", currentX: 650, currentY: 470, width: 90 }],
      hazards: [],
      checkpoints: [
        { id: "CP1", x: 420, y: 460, r: 26, label: "Windward Gate 1" },
        { id: "CP2", x: 730, y: 440, r: 26, label: "Windward Gate 2" }
      ],
      mirrors: [],
      movingSections: [],
      finalDestination: { x: 1160, y: 280, r: 34 },
      windZones: [
        { x1: 300, x2: 520, baseForce: 70, gustAmp: 45, periodSec: 5.0 },
        { x1: 600, x2: 820, baseForce: -80, gustAmp: 50, periodSec: 4.4 }
      ],
      micrometerTargets: [
        { bridgeId: "B1", axis: "width", targetPx: 224, tolerancePx: 5 },
        { bridgeId: "B2", axis: "width", targetPx: 230, tolerancePx: 5 }
      ],
      completion: {
        requireAllBridgesSafe: true, requireAllMirrorsAligned: false, requireAllCheckpoints: false,
        maxLives: 3, timeLimitSec: 220, goalX: 1160, goalY: 280,
        title: "Windy Pass Calibrated!", unlockNext: "LVL-04"
      }
    },

    "LVL-04": {
      code: "LVL-04",
      name: "Deep Canyon Catwalk",
      subtitle: "Multi-Node Calibration · 4 Bridges · 2 Micrometers · 3 Mirrors",
      biome: "canyon",
      difficulty: 4,
      phase: 12,
      timeLimitSec: 240,
      lives: 3,
      windProfile: "gusty",
      initialMicrometers: 2,
      stations: {
        base:   { x: 120,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 300 }
      },
      terrain: {
        type: "canyon",
        points: [
          { x: 0, y: 560 }, { x: 120, y: 540 }, { x: 220, y: 545 },
          { x: 300, y: 600 }, { x: 380, y: 660 }, { x: 470, y: 690 },
          { x: 560, y: 660 }, { x: 620, y: 590 }, { x: 660, y: 540 },
          { x: 700, y: 590 }, { x: 760, y: 660 }, { x: 850, y: 690 },
          { x: 940, y: 640 }, { x: 1020, y: 540 }, { x: 1100, y: 420 },
          { x: 1160, y: 300 }, { x: 1280, y: 280 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 210, x2: 430, y1: 520, y2: 520, sag: 14,
          initialDeckOffset: 32, initialSpanExtra: 0, initialStiffness: 0.62,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0,
          chainGroup: "WEST", chainOrder: 1 },
        { id: "B2", code: "B2", x1: 470, x2: 640, y1: 530, y2: 530, sag: 16,
          initialDeckOffset: 40, initialSpanExtra: 0, initialStiffness: 0.55,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.1,
          chainGroup: "WEST", chainOrder: 2 },
        { id: "B3", code: "B3", x1: 700, x2: 880, y1: 520, y2: 520, sag: 15,
          initialDeckOffset: 36, initialSpanExtra: 0, initialStiffness: 0.58,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 2.2,
          chainGroup: "EAST", chainOrder: 1 },
        { id: "B4", code: "B4", x1: 920, x2: 1100, y1: 480, y2: 480, sag: 18,
          initialDeckOffset: 44, initialSpanExtra: 0, initialStiffness: 0.50,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 3.3,
          chainGroup: "EAST", chainOrder: 2 }
      ],
      towers: [
        { id: "T1", x: 300, height: 150, groundY: 600, passableBase: true, archClearance: 70 },
        { id: "T2", x: 690, height: 170, groundY: 590, passableBase: true, archClearance: 70 },
        { id: "T3", x: 1000, height: 200, groundY: 520, passableBase: true, archClearance: 70 }
      ],
      checkpoints: [
        { id: "CP1", x: 440, y: 470, r: 26, label: "West Ridge Gate" },
        { id: "CP2", x: 670, y: 470, r: 26, label: "Central Spire Gate" },
        { id: "CP3", x: 900, y: 430, r: 26, label: "East Span Gate" }
      ],
      micrometers: [
        { id: "M1", label: "West Chain Micrometer", chainGroup: "WEST", bridgeIds: ["B1", "B2"], stepMm: 0.005 },
        { id: "M2", label: "East Chain Micrometer", chainGroup: "EAST", bridgeIds: ["B3", "B4"], stepMm: 0.005 }
      ],
      mirrors: [
        { id: "MP1", x: 520, y: 360, baseAngle: 0, stepDeg: 45, targetDeg: 45,  switchId: "SW2", switchIndex: 1 },
        { id: "MP2", x: 780, y: 340, baseAngle: 0, stepDeg: 45, targetDeg: 90,  switchId: "SW2", switchIndex: 1 },
        { id: "MP3", x: 1040, y: 300, baseAngle: 0, stepDeg: 45, targetDeg: 135, switchId: "SW2", switchIndex: 1 }
      ],
      barrier: {
        id: "OPT-BARRIER", x: 640, topY: 200, bottomY: 560, requiredMirrors: 3,
        label: "Optical Barrier — align MP1–MP3 (45°/90°/135°)"
      },
      windZones: [
        { x1: 430, x2: 660, baseForce: 60, gustAmp: 40, periodSec: 5.0 },
        { x1: 880, x2: 1080, baseForce: -70, gustAmp: 50, periodSec: 4.2 }
      ],
      hazards: [
        { id: "HZ1", x1: 560, x2: 620, killY: 660, label: "Canyon Chasm" },
        { id: "HZ2", x1: 820, x2: 880, killY: 670, label: "Spire Drop" }
      ],
      platforms: [
        { id: "P1", currentX: 660, currentY: 470, width: 70 },
        { id: "P2", currentX: 900, currentY: 430, width: 60 }
      ],
      movingSections: [],
      finalDestination: { x: 1160, y: 260, r: 34 },
      micrometerTargets: [
        { bridgeId: "B1", axis: "width", targetPx: 280, tolerancePx: 3 },
        { bridgeId: "B2", axis: "width", targetPx: 250, tolerancePx: 3 },
        { bridgeId: "B3", axis: "width", targetPx: 300, tolerancePx: 3 },
        { bridgeId: "B4", axis: "width", targetPx: 270, tolerancePx: 3 }
      ],
      completion: {
        requireAllBridgesSafe: true, requireAllMirrorsAligned: true, requireAllCheckpoints: true,
        maxLives: 3, timeLimitSec: 240, goalX: 1160, goalY: 260,
        title: "Deep Canyon Catwalk Calibrated!", unlockNext: "LVL-05"
      },
      tutorial: {
        badge: "PHASE 12 · MULTI-NODE",
        steps: [
          { title: "Calibrate Bridge B1", text: "Match B1 width and deck height to its target." },
          { title: "Calibrate Bridge B2", text: "B2 unlocks only after B1 is SAFE (WEST chain)." },
          { title: "Calibrate Bridge B3", text: "Match B3 to its target using Micrometer 2." },
          { title: "Calibrate Bridge B4", text: "B4 unlocks after B3 is SAFE (EAST chain)." },
          { title: "Align Mirrors", text: "Rotate MP1–MP3 to 45°/90°/135° to drop the Optical Barrier." },
          { title: "Release the Marble", text: "All 4 nodes SAFE + 3 mirrors aligned → release and reach the summit." }
        ]
      }
    },

    "LVL-05": {
      code: "LVL-05",
      name: "Master Calibration Challenge",
      subtitle: "High-Altitude Summit Spire · 5 Bridges · 2 Micrometers · 3 Mirrors",
      biome: "storm-summit",
      difficulty: 5,
      phase: 13,
      timeLimitSec: 210,
      lives: 3,
      windProfile: "gale",
      initialMicrometers: 2,
      stations: {
        base:   { x: 120,  width: 96, height: 46, groundY: 540 },
        summit: { x: 1160, width: 96, height: 46, groundY: 250 }
      },
      terrain: {
        type: "storm-summit",
        points: [
          { x: 0, y: 560 }, { x: 120, y: 540 }, { x: 210, y: 545 },
          { x: 300, y: 610 }, { x: 400, y: 680 }, { x: 500, y: 720 },
          { x: 600, y: 690 }, { x: 680, y: 620 }, { x: 730, y: 560 },
          { x: 780, y: 620 }, { x: 860, y: 690 }, { x: 950, y: 660 },
          { x: 1030, y: 560 }, { x: 1100, y: 380 }, { x: 1160, y: 250 },
          { x: 1280, y: 230 }
        ]
      },
      bridges: [
        { id: "B1", code: "B1", x1: 150,  x2: 330,  y1: 470, y2: 470, sag: 10,
          initialDeckOffset: 0, initialSpanExtra: 0, initialStiffness: 0.60,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 0.0,
          chainGroup: "WEST", chainOrder: 1 },
        { id: "B2", code: "B2", x1: 360,  x2: 520,  y1: 400, y2: 400, sag: 14,
          initialDeckOffset: 12, initialSpanExtra: 0, initialStiffness: 0.50,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 1.0,
          chainGroup: "WEST", chainOrder: 2 },
        { id: "B3", code: "B3", x1: 550,  x2: 720,  y1: 330, y2: 330, sag: 18,
          initialDeckOffset: -8, initialSpanExtra: 0, initialStiffness: 0.45,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 2.0,
          chainGroup: "WEST", chainOrder: 3 },
        { id: "B4", code: "B4", x1: 760,  x2: 930,  y1: 300, y2: 300, sag: 12,
          initialDeckOffset: 4, initialSpanExtra: 0, initialStiffness: 0.70,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 3.0,
          chainGroup: "EAST", chainOrder: 1 },
        { id: "B5", code: "B5", x1: 970,  x2: 1130, y1: 270, y2: 270, sag: 8,
          initialDeckOffset: -2, initialSpanExtra: 0, initialStiffness: 0.75,
          plankColor: "#8b5e34", railColor: "#94a3b8", swayPhase: 4.0,
          chainGroup: "EAST", chainOrder: 2 }
      ],
      towers: [
        { id: "T1", x: 340,  height: 160, groundY: 620, passableBase: true, archClearance: 70 },
        { id: "T2", x: 735,  height: 180, groundY: 590, passableBase: true, archClearance: 70 },
        { id: "T3", x: 1145, height: 210, groundY: 470, passableBase: true, archClearance: 70 }
      ],
      platforms: [
        { id: "P1", currentX: 540, currentY: 300, width: 64 },
        { id: "P2", currentX: 945, currentY: 250, width: 56 }
      ],
      hazards: [
        { id: "HZ1", x1: 520, x2: 600, killY: 700, label: "West Chasm" },
        { id: "HZ2", x1: 840, x2: 920, killY: 700, label: "East Spire Drop" }
      ],
      checkpoints: [
        { id: "CP1", x: 340, y: 440, r: 28, label: "West Gate" },
        { id: "CP2", x: 640, y: 300, r: 28, label: "Central Spire" },
        { id: "CP3", x: 900, y: 260, r: 28, label: "East Gate" }
      ],
      mirrors: [
        { id: "MP1", x: 640,  y: 250, baseAngle: 0, stepDeg: 45, targetDeg: 45,  switchId: "SW1", switchIndex: 0 },
        { id: "MP2", x: 840,  y: 210, baseAngle: 0, stepDeg: 45, targetDeg: 90,  switchId: "SW2", switchIndex: 1 },
        { id: "MP3", x: 1040, y: 190, baseAngle: 0, stepDeg: 45, targetDeg: 135, switchId: "SW3", switchIndex: 2 }
      ],
      movingSections: [
        { id: "MS1", bridgeId: "B3", amplitudePx: 26, periodSec: 5.5, phase: 0.0 },
        { id: "MS2", bridgeId: "B5", amplitudePx: 20, periodSec: 4.2, phase: 1.3 }
      ],
      micrometers: [
        { id: "M1", label: "West Chain Micrometer", chainGroup: "WEST", bridgeIds: ["B1", "B2", "B3"], stepMm: 0.005 },
        { id: "M2", label: "East Chain Micrometer", chainGroup: "EAST", bridgeIds: ["B4", "B5"], stepMm: 0.005 }
      ],
      windZones: [
        { x1: 300, x2: 560,  baseForce: 120,  gustAmp: 90,  periodSec: 4.0 },
        { x1: 600, x2: 860,  baseForce: -150, gustAmp: 110, periodSec: 3.2 },
        { x1: 900, x2: 1140, baseForce: 170,  gustAmp: 130, periodSec: 2.6 }
      ],
      micrometerTargets: [
        { bridgeId: "B1", axis: "width",  targetPx: 180, tolerancePx: 3 },
        { bridgeId: "B3", axis: "offset", targetPx: 0,   tolerancePx: 0.08 },
        { bridgeId: "B5", axis: "width",  targetPx: 160, tolerancePx: 3 }
      ],
      finalDestination: { x: 1160, y: 220, r: 34 },
      completion: {
        requireAllBridgesSafe: true, requireAllMirrorsAligned: true, requireAllCheckpoints: true,
        maxLives: 3, timeLimitSec: 210, goalX: 1160, goalY: 220,
        title: "Master Calibration Challenge Complete!", unlockNext: null
      },
      tutorial: {
        badge: "PHASE 13 · MASTER CHALLENGE",
        steps: [
          { title: "Calibrate the WEST Chain", text: "B1 → B2 → B3 unlock in order as each predecessor is SAFE." },
          { title: "Calibrate the EAST Chain", text: "B4 → B5 unlock in order as each predecessor is SAFE." },
          { title: "Align Three Mirrors", text: "Toggle SW1/SW2/SW3 — each rotates its mirror exactly 45°." },
          { title: "Time the Crosswinds", text: "Three changing wind zones push the marble; wait for lulls." },
          { title: "Mind the Moving Sections", text: "B3 and B5 oscillate vertically — cross during safe phases." },
          { title: "Reach the Final Destination", text: "All 5 nodes SAFE + 3 mirrors aligned → cross all checkpoints and reach the summit gate before the 210s timer expires." }
        ]
      }
    }
  };

  const ORDER = ["LVL-01", "LVL-02", "LVL-03", "LVL-04", "LVL-05"];

  function resolveTerrainPoints(arg1) {
    if (!arg1) return null;
    if (Array.isArray(arg1)) return arg1;
    if (typeof arg1 === "string") {
      const lvl = LEVELS[arg1];
      return lvl && lvl.terrain && Array.isArray(lvl.terrain.points) ? lvl.terrain.points : null;
    }
    if (arg1.terrain && Array.isArray(arg1.terrain.points)) return arg1.terrain.points;
    if (Array.isArray(arg1.terrainPoints)) return arg1.terrainPoints;
    return null;
  }

  function getTerrainYAt(arg1, x) {
    const pts = resolveTerrainPoints(arg1);
    if (!pts || pts.length === 0) return 560;
    if (x <= pts[0].x) return pts[0].y;
    const last = pts.length - 1;
    if (x >= pts[last].x) return pts[last].y;
    for (let i = 0; i < last; i += 1) {
      const a = pts[i], b = pts[i + 1];
      if (x >= a.x && x <= b.x) {
        const t = (x - a.x) / Math.max(1, b.x - a.x);
        return a.y + (b.y - a.y) * t;
      }
    }
    return pts[last].y;
  }

  function getBridgeYAt(bridge, x, swayOffsetY) {
    if (!bridge) return 560;
    const sway = typeof swayOffsetY === "number" ? swayOffsetY : 0;
    const x1 = bridge.x1, x2 = bridge.x2;
    if (typeof x1 !== "number" || typeof x2 !== "number") return 560;
    const y1 = typeof bridge.y1 === "number" ? bridge.y1
             : (typeof bridge.fixedY1 === "number" ? bridge.fixedY1 : 560);
    const y2 = typeof bridge.y2 === "number" ? bridge.y2
             : (typeof bridge.fixedY2 === "number" ? bridge.fixedY2 : y1);
    if (x < x1 || x > x2) return Math.min(y1, y2);
    const t = Math.max(0, Math.min(1, (x - x1) / Math.max(1, x2 - x1)));
    const midY = (y1 + y2) * 0.5 + (bridge.sag || 0);
    return (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2 + sway;
  }

  function getTerrainNormalAt(arg1, x) {
    const pts = resolveTerrainPoints(arg1);
    if (!pts || pts.length < 2) return { nx: 0, ny: -1, slopeAngle: 0 };
    const last = pts.length - 1;
    let p1 = pts[0], p2 = pts[1];
    if (x >= pts[last].x) { p1 = pts[last - 1]; p2 = pts[last]; }
    else {
      for (let i = 0; i < last; i += 1) {
        if (x >= pts[i].x && x <= pts[i + 1].x) { p1 = pts[i]; p2 = pts[i + 1]; break; }
      }
    }
    const dx = p2.x - p1.x || 1;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    return { nx: dy / len, ny: -dx / len, slopeAngle: Math.atan2(dy, dx) };
  }

  globalScope.LEVELS = LEVELS;
  globalScope.LEVEL_ORDER = ORDER;
  globalScope.LevelUtils = {
    getLevel(code) { return LEVELS[code] || LEVELS["LVL-01"]; },
    getTerrainYAt,
    getTerrainNormalAt,
    getBridgeYAt
  };
  globalScope.GAME_LEVELS = ORDER.map((code) => LEVELS[code]);
})(typeof window !== "undefined" ? window : globalThis);